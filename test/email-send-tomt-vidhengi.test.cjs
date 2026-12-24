// Próf: email-send stöðvar aðeins viðhengi sem er ÖRUGGLEGA tómt og nefnir skjalið (24.12.2026, verk b364f595).
// Keyrsla: node --test test/email-send-tomt-vidhengi.test.cjs
//
// AF HVERJU: 02.11.2026 fékk kúnni samning sem var auð síða. gmail-send (brunaholf) fékk vörnina 16.12.2026; þetta fall hafði hana
// ekki, og féll auk þess þegjandi á viðhengi án innihalds. Jafn mikilvægt: ALLT sem vafi leikur á fer óhindrað (lítil mynd,
// stutt textaskrá, tengill, PDF frá öðrum, smátt PDF). Fyrsta vörnin, með lágmarksstærð í bætum, var tekin til baka af því
// hún stöðvaði lögmætar sendingar. EKKERT er sent: Resend, Drive og notendaskráin eru hermd í fetch.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const zlib = require('node:zlib');
const { pathToFileURL } = require('node:url');

const FN = path.join(__dirname, '..', 'netlify', 'functions');
process.env.SUPABASE_URL = 'https://gervi.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'gervi';
process.env.RESEND_API_KEY = 're_gervi';
delete process.env.EDGE_SHARED_KEY; delete process.env.DRIVE_DOWNLOAD_URL;
const hp = require.resolve(path.join(FN, 'hub-adgangar.cjs'));
require.cache[hp] = { id: hp, filename: hp, loaded: true, exports: { INNRI_HAUS: 'x-sl-toki', erInnriToki: async () => true,
  handler: async () => ({ statusCode: 200, body: JSON.stringify({ authed: true, user: { nafn: 'Próf' } }) }) } };

const SENT = [];
let DRIVE = {};
const svar = (status, j) => ({ status, ok: status < 300, json: async () => j, text: async () => JSON.stringify(j) });
global.fetch = async (url, o = {}) => {
  const u = new URL(url);
  if (u.hostname === 'api.resend.com') { SENT.push(JSON.parse(o.body)); return svar(200, { id: 'gervi' }); }
  if (u.pathname === '/api/drive-download') return svar(DRIVE.stada || 200, DRIVE);
  if (u.hostname === 'gervi.supabase.co') return svar(200, null);
  throw new Error('óvænt net: ' + url);
};

const b64 = (x) => Buffer.from(x, 'latin1').toString('base64');
function pdf(innihald, framleidandi = 'jsPDF 4.2.1', thjappa = true) {
  const g = thjappa ? zlib.deflateSync(Buffer.from(innihald, 'latin1')) : Buffer.from(innihald, 'latin1');
  return Buffer.concat([Buffer.from('%PDF-1.3\n3 0 obj\n<</Type /Page /Contents 4 0 R>>\nendobj\n4 0 obj\n<<' + (thjappa ? '/Filter /FlateDecode ' : '') + '/Length ' + g.length + '>>\nstream\n', 'latin1'),
    g, Buffer.from('\nendstream\nendobj\n8 0 obj\n<<\n/Producer (' + framleidandi + ')\n>>\nendobj\ntrailer\n<<>>\n%%EOF\n', 'latin1')]).toString('base64');
}
const TEXTI = 'BT /F1 12 Tf 40 700 Td (Reikningur) Tj ET', AUTT = '0.57 w\n0 G\n';
const senda = async (attachments) => {
  SENT.length = 0;
  const ES = await import(pathToFileURL(path.join(FN, 'email-send.js')).href);
  const r = await ES.default(new Request('https://slokkvitaeki.netlify.app/api/email-send', { method: 'POST',
    headers: { 'content-type': 'application/json', host: 'slokkvitaeki.netlify.app', 'x-sl-toki': 'gervi' },
    body: JSON.stringify({ from: 'a@example.is', to: ['b@example.is'], subject: 'Próf', html: '<p>x</p>', attachments }) }));
  return { s: r.status, j: JSON.parse(await r.text()), sent: SENT.slice() };
};

test('tómt skjal: 422, skjalið nefnt, ekkert sent — líka þegar annað viðhengi er heilt', async () => {
  const heilt = { filename: 'Reikningur.pdf', content: pdf(TEXTI) };
  for (const [heiti, a] of [
    ['auð síða úr okkar teikningu', { filename: 'Samningur A.pdf', content: pdf(AUTT) }],
    ['content tómur strengur', { filename: 'Samningur B.pdf', content: '' }],
    ['aðeins skráarnafn', { filename: 'Samningur C.pdf' }],
    ['villusíða vistuð sem PDF', { filename: 'Samningur D.pdf', content: b64('<!DOCTYPE html><html>404</html>') }],
  ]) {
    const r = await senda([heilt, a]);
    assert.strictEqual(r.s, 422, heiti);
    assert.strictEqual(r.j.error, 'ATTACHMENT_EMPTY');
    assert.ok(r.j.message.includes(a.filename), heiti + ': ' + r.j.message);
    assert.ok(!r.j.message.includes('Reikningur.pdf'), 'heila skjalið er ekki nefnt');
    assert.strictEqual(r.sent.length, 0, heiti + ': ekkert má fara');
  }
  DRIVE = { base64: '', name: 'Skýrsla.pdf' };
  const d = await senda([heilt, { driveId: 'x' }]);
  assert.deepStrictEqual([d.s, d.sent.length], [422, 0]);
  assert.match(d.j.message, /Skýrsla\.pdf: skráin er 0 bæti/);
});

test('venjulegt viðhengi stöðvast aldrei: lítil mynd, texti, tengill, smátt PDF, PDF frá öðrum, óþekkt', async () => {
  DRIVE = { base64: pdf(TEXTI), name: 'Skýrsla.pdf' };
  const L = [
    { filename: 'Reikningur.pdf', content: pdf(TEXTI) },
    { filename: 'smatt.pdf', content: pdf(TEXTI, 'jsPDF 4.2.1', false) },                 // undir 1.000 bætum
    { filename: 'punktur.gif', content: 'R0lGODlhAQABAAAAACw=' },                         // 14 bæta mynd
    { filename: 'a.txt', content: b64('já') },                                            // 2 bæti
    { filename: 'Payday.pdf', content: pdf(AUTT, 'Annar framleiðandi') },                 // ekki okkar teikning: ekki metið
    { filename: 'tengill.pdf', path: 'https://skra.example/tengill.pdf' },
    { filename: 'Skýrsla.pdf', driveId: 'x' },
  ];
  assert.ok(Buffer.from(L[1].content, 'base64').length < 1000, 'prófskjalið á að vera undir gömlu stærðarmörkunum');
  for (const a of L) { const r = await senda([a]); assert.strictEqual(r.s, 200, a.filename + ': ' + JSON.stringify(r.j)); assert.strictEqual(r.sent.length, 1); }
  const r = await senda(L);
  assert.strictEqual(r.sent[0].attachments.length, L.length, 'öll viðhengin fylgja');
  assert.deepStrictEqual(r.sent[0].attachments[2], L[2], 'innihaldi er ekki breytt');
});

test('tengill sem `url` fer sem `path` (féll áður þegjandi úr póstinum); póstur án viðhengja óbreyttur', async () => {
  const r = await senda([{ filename: 'samningur.pdf', url: 'https://skra.example/s.pdf' }]);
  assert.deepStrictEqual(r.sent[0].attachments, [{ filename: 'samningur.pdf', path: 'https://skra.example/s.pdf' }]);
  assert.strictEqual((await senda(undefined)).s, 200);
  assert.strictEqual((await senda([])).s, 200);
  assert.strictEqual((await senda([null])).s, 200, 'null-færslu er sleppt eins og í gmail-send');
});

test('eitt skjal af tveimur næst ekki úr Drive: pósturinn fer EKKI án þess, skjalið er nefnt', async () => {
  DRIVE = { stada: 404, error: 'fannst ekki' };
  const r = await senda([{ filename: 'Reikningur.pdf', content: pdf(TEXTI) }, { filename: 'Skýrsla.pdf', driveId: 'x' }]);
  assert.deepStrictEqual([r.s, r.j.error, r.sent.length], [502, 'ATTACHMENT_FAILED', 0]);
  assert.match(r.j.message, /EKKI sendur \(Skýrsla\.pdf: fannst ekki\)/);
  DRIVE = {};
});
