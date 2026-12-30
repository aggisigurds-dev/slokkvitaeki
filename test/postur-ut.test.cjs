// _postur-ut.cjs: póstur sem þjónninn sendir sjálfur fer um Gmail (30.12.2026, verk 810f6484). Keyrsla: node --test test/postur-ut.test.cjs
//
// Hvað er prófað: beiðnin til brunaholf /api/gmail-send er rétt mótuð (pósthólf, sendandi, viðtakandi, efni, meginmál, póst-tóki);
// sendur / hafnað / óvíst eru aðgreind; sami póstur fer ekki tvisvar innan 10 mín; Dagbókin fær efnislínuna en aldrei meginmálið;
// ekkert fer um email-send né Resend. Allt net er hermt og óþekkt slóð fellir prófið, svo enginn póstur getur farið.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');

const FN = path.join(__dirname, '..', 'netlify', 'functions');
process.env.SUPABASE_URL = 'https://gervi.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'gervi';
const stubb = (skra, exports) => { const p = require.resolve(path.join(FN, skra)); require.cache[p] = { id: p, filename: p, loaded: true, exports }; };
let toki = 'toki';
stubb('_starfshlid.cjs', { krefjastStarfsmanns: async () => null });
stubb('hub-adgangar.cjs', { POSTUR_HAUS: 'x-postur-toki', posturToki: async () => toki });
const PU = require(path.join(FN, '_postur-ut.cjs'));

// Hermdur grunnur (app_kv með einkvæmum lykli og updated_at-síu, sama og í postur-tvisending.test.cjs) og hermdur póstþjónn.
const kv = new Map(), sent = [], dagbok = [];
let gmail = () => ({ status: 200, json: { ok: true, id: 'gmail-1' } }), kvNidri = false;
const svar = (status, j) => ({ status, ok: status >= 200 && status < 300, json: async () => j, text: async () => JSON.stringify(j) });
global.fetch = async (url, o = {}) => {
  const u = new URL(url);
  if (u.hostname === 'gervi.supabase.co') {
    if (u.pathname.endsWith('/rpc/dagbok_skra_fall')) { dagbok.push(JSON.parse(o.body)); return svar(200, null); }
    if (!u.pathname.endsWith('/rest/v1/app_kv')) throw new Error('óvænt kall á grunninn: ' + url);
    if (kvNidri) throw new Error('grunnur niðri');
    const key = (u.searchParams.get('key') || '').replace(/^eq\./, '');
    const body = o.body ? JSON.parse(o.body) : null;
    if (o.method === 'POST') { if (kv.has(body.key)) return svar(409, {}); kv.set(body.key, body); return svar(201, []); }
    const rod = kv.get(key);
    if (o.method === 'PATCH') {
      const mork = (u.searchParams.get('updated_at') || '').replace(/^lt\./, '');
      if (!rod || (mork && !(Date.parse(rod.updated_at) < Date.parse(mork)))) return svar(200, []);
      Object.assign(rod, body); return svar(200, [rod]);
    }
    return svar(200, rod ? [rod] : []);
  }
  if (String(url) !== 'https://brunaholf.netlify.app/api/gmail-send') throw new Error('óvænt net (ekkert má fara annað en á gmail-send): ' + url);
  sent.push({ method: o.method, headers: o.headers, body: JSON.parse(o.body) });
  const g = await gmail(JSON.parse(o.body));
  if (g.kast) throw g.kast;
  return svar(g.status, g.json);
};
const nytt = () => { kv.clear(); sent.length = 0; dagbok.length = 0; toki = 'toki'; kvNidri = false; gmail = () => ({ status: 200, json: { ok: true, id: 'gmail-1' } }); };
const POSTUR = { to: [' kunni@daemi.is '], subject: ' Aðgangur að þjónustugátt ', html: '<p>Leyndarmál meginmál</p>' };

test('beidni: pósthólfið er sendandi, viðtakendur og efni snyrt, meginmál óbreytt', () => {
  assert.deepStrictEqual(PU.beidni(POSTUR), { account: 'eldklar@eldklar.is', from: 'Slökkvitæki ehf <eldklar@eldklar.is>', to: ['kunni@daemi.is'], subject: 'Aðgangur að þjónustugátt', html: '<p>Leyndarmál meginmál</p>' });
  assert.deepStrictEqual(PU.beidni({ to: 'a@b.is', subject: 's', html: 'h' }).to, ['a@b.is'], 'stakur viðtakandi verður fylki');
  assert.strictEqual(PU.MARK, 'https://brunaholf.netlify.app/api/gmail-send', 'fastur uppruni');
});

test('sendur: eitt POST á gmail-send með póst-tóka og réttu meginmáli; Dagbókin fær efnislínu, aldrei meginmál', async () => {
  nytt();
  const s = await PU.senda(POSTUR, { notandi: 'Prufa Starfsmaður' });
  assert.deepStrictEqual({ ok: s.ok, status: s.status, hafnad: s.hafnad, ovist: s.ovist, tvisending: s.tvisending, id: s.id }, { ok: true, status: 200, hafnad: false, ovist: false, tvisending: false, id: 'gmail-1' });
  assert.strictEqual(sent.length, 1);
  assert.strictEqual(sent[0].method, 'POST');
  assert.strictEqual(sent[0].headers['x-postur-toki'], 'toki');
  assert.deepStrictEqual(Object.keys(sent[0].headers).sort(), ['content-type', 'x-postur-toki'], 'engir aðrir hausar (hvorki innri tóki né þjónustulykill)');
  assert.deepStrictEqual(sent[0].body, PU.beidni(POSTUR));
  assert.strictEqual(dagbok.length, 1);
  const d = dagbok[0];
  assert.strictEqual(d.p_notandi_nafn, 'Prufa Starfsmaður');
  assert.strictEqual(d.p_flokkur, 'sent_ut'); assert.strictEqual(d.p_adgerd, 'post_sendur'); assert.strictEqual(d.p_tafla, 'postur-ut'); assert.strictEqual(d.p_villa, false);
  assert.match(d.p_lysing, /^Póstur sendur til kunni@daemi\.is: „Aðgangur að þjónustugátt“ \(Gmail\)$/);
  assert.ok(!JSON.stringify(d).includes('Leyndarmál'), 'meginmál fer aldrei í Dagbókina');
});

test('tvísending: nákvæmlega sami póstur innan 10 mín fer ekki aftur (telst farinn); annað efni fer', async () => {
  nytt();
  assert.strictEqual((await PU.senda(POSTUR)).ok, true);
  const aftur = await PU.senda(POSTUR);
  assert.deepStrictEqual({ ok: aftur.ok, tvisending: aftur.tvisending, status: aftur.status }, { ok: true, tvisending: true, status: 200 });
  assert.strictEqual(sent.length, 1, 'aðeins einn póstur fór');
  assert.strictEqual(dagbok.length, 1, 'tvítakið er ekki skráð sem ný sending');
  assert.strictEqual((await PU.senda(Object.assign({}, POSTUR, { subject: 'Annað efni' }))).tvisending, false);
  assert.strictEqual(sent.length, 2);
});

test('hafnað (4xx, pósthólf ótengt): ok=false, hafnad=true, lykillinn losnar svo næsta tilraun sendir', async () => {
  nytt();
  gmail = () => ({ status: 400, json: { error: 'NOT_CONNECTED', message: 'Pósthólfið er ekki tengt' } });
  const s = await PU.senda(POSTUR);
  assert.deepStrictEqual({ ok: s.ok, hafnad: s.hafnad, ovist: s.ovist, status: s.status }, { ok: false, hafnad: true, ovist: false, status: 400 });
  assert.match(s.detail, /ekki tengt/);
  assert.strictEqual(dagbok[0].p_adgerd, 'post_hafnad'); assert.strictEqual(dagbok[0].p_villa, true);
  gmail = () => ({ status: 200, json: { ok: true, id: 'gmail-2' } });
  const s2 = await PU.senda(POSTUR);
  assert.deepStrictEqual({ ok: s2.ok, tvisending: s2.tvisending }, { ok: true, tvisending: false });
  assert.strictEqual(sent.length, 2);
});

test('hafnað: gmail-send nær ekki að staðfesta (503 AUTH_UNAVAILABLE) telst hafnað, ekki óvíst', async () => {
  nytt();
  gmail = () => ({ status: 503, json: { error: 'AUTH_UNAVAILABLE', message: 'Pósturinn var EKKI sendur.' } });
  const s = await PU.senda(POSTUR);
  assert.deepStrictEqual({ ok: s.ok, hafnad: s.hafnad, ovist: s.ovist }, { ok: false, hafnad: true, ovist: false });
});

test('óvíst (5xx, net dettur út, 200 án ok): ok=false, ovist=true, lykillinn stendur svo sami póstur fari ekki tvisvar', async () => {
  for (const [nafn, g] of [['500', () => ({ status: 500, json: { error: 'SEND_FAILED' } })], ['net', () => ({ kast: new Error('net niðri') })], ['200 án ok', () => ({ status: 200, json: {} })]]) {
    nytt(); gmail = g;
    const s = await PU.senda(POSTUR);
    assert.deepStrictEqual({ ok: s.ok, hafnad: s.hafnad, ovist: s.ovist }, { ok: false, hafnad: false, ovist: true }, nafn);
    assert.strictEqual(dagbok[0].p_adgerd, 'post_ovist', nafn);
    gmail = () => ({ status: 200, json: { ok: true } });
    const aftur = await PU.senda(POSTUR);
    assert.deepStrictEqual({ ok: aftur.ok, tvisending: aftur.tvisending, status: aftur.status }, { ok: false, tvisending: true, status: 409 }, nafn + ': ekki sent aftur');
    assert.strictEqual(sent.length, 1, nafn);
  }
});

test('póst-tóki næst ekki: 503 hafnað og ekkert fer á netið; viðtakanda eða efni vantar: 400 og ekkert net', async () => {
  nytt(); toki = '';
  const s = await PU.senda(POSTUR);
  assert.deepStrictEqual({ ok: s.ok, status: s.status, hafnad: s.hafnad }, { ok: false, status: 503, hafnad: true });
  assert.strictEqual(sent.length, 0);
  assert.strictEqual(dagbok[0].p_adgerd, 'post_hafnad');
  nytt();
  for (const p of [{ to: [], subject: 's', html: 'h' }, { to: ['a@b.is'], subject: '  ', html: 'h' }, null]) {
    const r = await PU.senda(p);
    assert.deepStrictEqual({ ok: r.ok, status: r.status, hafnad: r.hafnad }, { ok: false, status: 400, hafnad: true });
  }
  assert.strictEqual(sent.length, 0); assert.strictEqual(kv.size, 0); assert.strictEqual(dagbok.length, 0);
});

test('grunnurinn niðri (tvísendingarvörn og Dagbók nást ekki): pósturinn fer samt', async () => {
  nytt(); kvNidri = true;
  const s = await PU.senda(POSTUR);
  assert.strictEqual(s.ok, true);
  assert.strictEqual(sent.length, 1);
});

test('kallendurnir þrír nota _postur-ut og enginn þeirra nefnir email-send, Resend-slóð né noreply-sendandann í keyrslukóða', () => {
  const fs = require('node:fs');
  for (const f of ['gatt-admin.cjs', 'gatt-vikupostur.cjs', 'payday-sync-cron.cjs']) {
    const kodi = fs.readFileSync(path.join(FN, f), 'utf8').split(/\r?\n/).filter((l) => !/^\s*\/\//.test(l)).map((l) => l.replace(/\s\/\/.*$/, '')).join('\n');
    assert.match(kodi, /require\('\.\/_postur-ut\.cjs'\)/, f);
    assert.match(kodi, /PU\.senda\(/, f);
    assert.doesNotMatch(kodi, /\/api\/email-send|api\.resend\.com|resend\.dev|PORTAL_MAIL_FROM|noreply@/, f);
  }
});
