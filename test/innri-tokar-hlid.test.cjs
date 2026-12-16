// Tvö köll sem þurfa auðkenni þótt enginn notandi sitji við:
//   1. verkefnalisti-vision: aðeins innskráður starfsmaður eða innri tóki; cron-fallið sendir tókann og kemst inn.
//   2. postholf (endurlestur): kallið á fall Brunahólfs ber x-hub-toki (brunaholf hafnar því annars).
// Keyrsla: node --test test/innri-tokar-hlid.test.cjs
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROT = path.join(__dirname, '..');
const SB = 'http://stub.invalid';
Object.assign(process.env, { SUPABASE_URL: SB, SUPABASE_SERVICE_ROLE_KEY: 'stub', ANTHROPIC_API_KEY: 'gervi', URL: 'https://slokkvitaeki.netlify.app' });
delete process.env.HUB_STAFF_PASSWORD;
delete process.env.EDGE_SHARED_KEY;

const LEYND = 'stub-leynd', V = '2026-11-01';
const STILLING = { id: 1, pw_hash: 'stub-hash', session_secret: LEYND, pw_changed_at: V, krefjast_slokk: true, krefjast: true };
const NOTANDI = { id: 7, virkur: true, notandanafn: 'PR', nafn: 'Prufa', rola: 'Starfsmaður' };
let UT = [];   // allt útflæði utan notendaskrár
const svar = (j, s = 200) => ({ ok: s < 400, status: s, headers: new Headers({ 'content-type': 'application/json' }), json: async () => j, text: async () => JSON.stringify(j), arrayBuffer: async () => new ArrayBuffer(0) });
global.fetch = async (url, o = {}) => {
  const u = String(typeof url === 'string' || url instanceof URL ? url : url.url);
  if (u.startsWith(SB + '/rest/v1/hub_adgangar_stilling')) return svar([STILLING]);
  if (u.startsWith(SB + '/rest/v1/hub_adgangar')) return svar([NOTANDI]);
  const h = {}; new Headers((o && o.headers) || {}).forEach((v, k) => { h[k] = v; });
  UT.push({ url: u, method: (o && o.method) || 'GET', headers: h, body: o && o.body });
  return svar(u.includes('brunaholf.netlify.app') ? { ok: true } : []);
};

const b64 = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function kaka() {
  const nu = Math.floor(Date.now() / 1000);
  const payload = b64(JSON.stringify({ uid: 7, nn: 'PR', v: V, iat: nu, exp: nu + 3600 }));
  return 'hub_user=' + encodeURIComponent(payload + '.' + b64(crypto.createHmac('sha256', LEYND).update(payload).digest()));
}
const HOST = 'slokkvitaeki.netlify.app';
const vision = async () => (await import(pathToFileURL(path.join(ROT, 'netlify/functions/verkefnalisti-vision-background.js')).href)).default;
const beidni = (h = {}) => new Request('https://' + HOST + '/api/verkefnalisti-vision', { method: 'POST', headers: { host: HOST, 'content-type': 'application/json', ...h }, body: JSON.stringify({ dry: true }) });

test('verkefnalisti-vision: án auðkenningar eða með fölsuðum tóka → 401 og ekkert fer út', async () => {
  const f = await vision();
  for (const h of [{}, { cookie: 'hub_user=rusl.rusl' }, { 'x-sl-toki': '1.' + 'a'.repeat(64) }]) {
    UT = [];
    assert.equal((await f(beidni(h))).status, 401);
    assert.equal(UT.length, 0);
  }
});

test('verkefnalisti-vision: innskráður starfsmaður → eins og áður (les verkin)', async () => {
  UT = [];
  const r = await (await vision())(beidni({ cookie: kaka() }));
  assert.equal(r.status, 200);
  assert.ok(UT.some((u) => u.url.includes('/rest/v1/verkefnalisti')));
});

test('verkefnalisti-vision-cron sendir innri tóka og kemst í gegn', async () => {
  UT = [];
  const cron = require('../netlify/functions/verkefnalisti-vision-cron.cjs');
  assert.equal((await cron.handler()).statusCode, 200);
  const kall = UT.find((u) => u.url.endsWith('/api/verkefnalisti-vision'));
  assert.ok(kall && kall.headers['x-sl-toki'], 'tóki á kallinu');
  UT = [];
  const r = await (await vision())(new Request(kall.url, { method: 'POST', headers: kall.headers, body: kall.body }));
  assert.equal(r.status, 200);
  assert.ok(UT.some((u) => u.url.includes('/rest/v1/verkefnalisti')));
});

test('postholf endurlestur: kallið á gmail-ingest hjá Brunahólfi ber gildan x-hub-toki', async () => {
  UT = [];
  const PH = require('../netlify/functions/postholf.cjs');
  const r = await PH.handler({ httpMethod: 'POST', headers: { host: HOST, cookie: kaka() }, body: JSON.stringify({ holf: 'eldklar@eldklar.is' }) });
  assert.equal(r.statusCode, 200, r.body);
  const koll = UT.filter((u) => u.url.startsWith('https://brunaholf.netlify.app/api/gmail-ingest'));
  assert.equal(koll.length, 2);
  for (const k of koll) {
    const [m, sig] = String(k.headers['x-hub-toki'] || '').split('.');
    assert.equal(sig, crypto.createHmac('sha256', LEYND).update('hub-api|' + m).digest('hex'), 'sama snið og brunaholf _vord.js sannreynir');
  }
});
