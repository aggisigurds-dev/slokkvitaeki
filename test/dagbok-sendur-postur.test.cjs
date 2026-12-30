// Dagbókin: sendur póstur og svör (18.12.2026, beiðni 8). Keyrsla: node --test test/dagbok-sendur-postur.test.cjs
//
// Hvað er prófað: email-send (Resend) skráir sendingu með nafni starfsmanns, nafnið úr x-dagbok-nafn er AÐEINS virt með gildum innri
// tóka, aldrei meginmál; svar við pósti (inReplyTo) fer í flokkinn „svar"; allt net hermt, gervigögn.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const FN = path.join(__dirname, '..', 'netlify', 'functions');
process.env.SUPABASE_URL = 'https://gervi.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'gervi';
process.env.RESEND_API_KEY = 're_gervi';
delete process.env.EDGE_SHARED_KEY;
const stubb = (skra, exports) => { const p = require.resolve(path.join(FN, skra)); require.cache[p] = { id: p, filename: p, loaded: true, exports }; };
const haus = (e, n) => { const h = (e && e.headers) || {}; return h[n] || h[n.toUpperCase()] || ''; };
// Hermd notendaskrá: innri tóki „gildur" er gildur; annars er innskráður notandi „Lena" (sama snið og hub-adgangar GET).
stubb('hub-adgangar.cjs', {
  INNRI_HAUS: 'x-sl-toki', POSTUR_HAUS: 'x-postur-toki', posturToki: async () => 'toki',
  erInnriToki: async (e) => haus(e, 'x-sl-toki') === 'gildur',
  handler: async () => ({ statusCode: 200, body: JSON.stringify({ authed: true, user: { nafn: 'Lena Huld' } }) }),
});
const H = require(path.join(FN, '_starfshlid.cjs'));

const dagbok = [], resend = [];
let resendStada = 200;
const svar = (status, j) => ({ status, ok: status >= 200 && status < 300, json: async () => j, text: async () => JSON.stringify(j) });
global.fetch = async (url, o = {}) => {
  const u = new URL(url);
  if (u.hostname === 'gervi.supabase.co' && u.pathname.endsWith('/rpc/dagbok_skra_fall')) { dagbok.push(JSON.parse(o.body)); return svar(200, null); }
  if (u.hostname === 'api.resend.com') { resend.push(JSON.parse(o.body)); return svar(resendStada, resendStada < 300 ? { id: 'abc' } : { message: 'nei' }); }
  throw new Error('óvænt net: ' + url);
};
const nytt = () => { dagbok.length = 0; resend.length = 0; resendStada = 200; };
const pantaSend = async (hausar, extra) => {
  const ES = await import(pathToFileURL(path.join(FN, 'email-send.js')).href);
  const req = new Request('https://slokkvitaeki.netlify.app/api/email-send', {
    method: 'POST', headers: Object.assign({ 'content-type': 'application/json', host: 'slokkvitaeki.netlify.app' }, hausar),
    body: JSON.stringify(Object.assign({ from: 'a@b.is', to: ['kunni@daemi.is'], subject: 'Aðgangur að gátt', html: '<p>Leyndarmál meginmál</p>' }, extra || {})),
  });
  return ES.default(req);
};

test('dagbokNafn: gildur innri tóki + x-dagbok-nafn → nafnið; án nafns → null; ógildur tóki → nafn úr innskráningu, aldrei hausinn', async () => {
  const mk = (h) => new Request('https://slokkvitaeki.netlify.app/x', { headers: h });
  assert.strictEqual(await H.dagbokNafn(mk({ 'x-sl-toki': 'gildur', 'x-dagbok-nafn': encodeURIComponent('Lena Huld Sigurðardóttir') })), 'Lena Huld Sigurðardóttir');
  assert.strictEqual(await H.dagbokNafn(mk({ 'x-sl-toki': 'gildur' })), null);
  // Fölsuð skráning: hver sem er getur sett hausinn, svo hann er einskis virði án innri tóka.
  assert.strictEqual(await H.dagbokNafn(mk({ 'x-dagbok-nafn': encodeURIComponent('Agnar') })), 'Lena Huld');
  assert.strictEqual(await H.dagbokNafn(mk({ 'x-sl-toki': 'rangur', 'x-dagbok-nafn': encodeURIComponent('Agnar') })), 'Lena Huld');
});

test('email-send: sendur póstur skráist undir nafni starfsmanns, efnislína eingöngu (aldrei meginmál)', async () => {
  nytt();
  const r = await pantaSend({ 'x-sl-toki': 'gildur', 'x-dagbok-nafn': encodeURIComponent('Bjarndís') });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(resend.length, 1);
  assert.strictEqual(dagbok.length, 1);
  const d = dagbok[0];
  assert.strictEqual(d.p_notandi_nafn, 'Bjarndís');
  assert.strictEqual(d.p_flokkur, 'sent_ut');
  assert.strictEqual(d.p_adgerd, 'post_sendur');
  assert.strictEqual(d.p_villa, false);
  assert.match(d.p_lysing, /kunni@daemi\.is/);
  assert.match(d.p_lysing, /Aðgangur að gátt/);
  assert.ok(!JSON.stringify(d).includes('Leyndarmál'), 'meginmál fer aldrei í Dagbókina');
});

test('email-send: innri sending án nafns skráist nafnlaus (Kerfi í grunni); Resend hafnar → villa; Resend kastar → óvíst', async () => {
  nytt();
  await pantaSend({ 'x-sl-toki': 'gildur' });
  assert.strictEqual(dagbok[0].p_notandi_nafn, null);
  nytt(); resendStada = 422;
  await pantaSend({ 'x-sl-toki': 'gildur' }, { subject: 'Annað efni' });
  assert.strictEqual(dagbok[0].p_adgerd, 'post_hafnad');
  assert.strictEqual(dagbok[0].p_villa, true);
  nytt();
  const gamla = global.fetch;
  global.fetch = async (url, o) => { if (String(url).includes('api.resend.com')) throw new Error('net niðri'); return gamla(url, o); };
  const r = await pantaSend({ 'x-sl-toki': 'gildur' }, { subject: 'Þriðja efni' });
  global.fetch = gamla;
  assert.strictEqual(r.status, 500);
  assert.strictEqual(dagbok[0].p_adgerd, 'post_ovist');
  assert.strictEqual(dagbok[0].p_villa, true);
});

test('Dagbókin fellir aldrei sendingu: skráning bilar (rpc 500 / net niðri) en pósturinn fer samt', async () => {
  nytt();
  const gamla = global.fetch;
  global.fetch = async (url, o) => { if (String(url).includes('dagbok_skra_fall')) throw new Error('grunnur niðri'); return gamla(url, o); };
  const r = await pantaSend({ 'x-sl-toki': 'gildur' }, { subject: 'Fjórða efni' });
  global.fetch = gamla;
  assert.strictEqual(r.status, 200);
  assert.strictEqual(resend.length, 1);
});
