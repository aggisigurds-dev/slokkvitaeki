// Próf: „Skrá inn með Google“ á Þjónustuvefinn (gatt-google.cjs, 16.12.2026).
//   node --test test/gatt-google.test.cjs
// Það sem má ALDREI bila:
//   · aðeins STAÐFEST netfang Google (email_verified) sem er skráð á virkan gáttaraðgang kemst inn — aldrei ný aðgangsstofnun;
//   · netfang á tveimur félögum (tvö ólík base_id) → hafnað, ekkert session;
//   · rangt state / nonce / aud / útrunnið id_token → hafnað; villur eru almennar (?gerr=…) og ljóstra engu upp;
//   · session-tokenið ber base_id úr aðgangnum — aldrei úr beiðni; útskráning (gatt-login logout) hreinsar cookie.
// Enginn gagnagrunnur og ekkert net: fetch er stubbað; engar raunverulegar persónuupplýsingar.
'use strict';
process.env.SUPABASE_URL = 'http://sb.test';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-test';
process.env.PORTAL_JWT_SECRET = 'jwt-test-secret-jwt-test-secret';
process.env.GOOGLE_CLIENT_ID = 'client-test';
process.env.GOOGLE_CLIENT_SECRET = 'secret-test';
const test = require('node:test');
const assert = require('node:assert');
const P = require('../netlify/functions/_portal.cjs');
const G = require('../netlify/functions/gatt-google.cjs');
const L = require('../netlify/functions/gatt-login.cjs');

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const idToken = (c) => b64({ alg: 'RS256' }) + '.' + b64(c) + '.sig';
const NU = () => Math.floor(Date.now() / 1000);

// DB: { notendur: [...], felog: [...] }; google: id_token-kröfur (eða null → token-endapunktur svarar 400)
function stubba(db, google, log) {
  global.fetch = async (url, opt) => {
    url = String(url);
    (log || []).push({ url, method: (opt && opt.method) || 'GET' });
    const svar = (code, body) => ({ ok: code < 300, status: code, json: async () => body });
    if (url.startsWith('https://oauth2.googleapis.com/token')) return google ? svar(200, { id_token: idToken(google) }) : svar(400, {});
    if (url.includes('/rest/v1/portal_notendur?email=')) return svar(200, db.notendur || []);
    if (url.includes('/rest/v1/portal_users?email=')) return svar(200, db.felog || []);
    if (url.includes('/rest/v1/portal_users?base_id=')) return svar(200, [{ theme: 'steel', display_name: 'Félag A' }]);
    if (opt && opt.method === 'PATCH') return svar(200, []);
    return svar(404, {});
  };
}
const clms = (o) => ({ iss: 'https://accounts.google.com', aud: 'client-test', exp: NU() + 600, email: 'prufa@example.test', email_verified: true, ...o });

// Fer „start“ og skilar { state, nonce, cookie } eins og vafrinn myndi geyma
async function byrja() {
  const r = await G.handler({ httpMethod: 'GET', queryStringParameters: { start: '1' }, headers: {} });
  assert.strictEqual(r.statusCode, 302);
  const u = new URL(r.headers.Location);
  assert.strictEqual(u.origin + u.pathname, 'https://accounts.google.com/o/oauth2/v2/auth');
  assert.strictEqual(u.searchParams.get('client_id'), 'client-test');
  const m = /^gatt_oauth=([^;]+);/.exec(r.headers['Set-Cookie']);
  assert.ok(m && /HttpOnly/.test(r.headers['Set-Cookie']) && /Secure/.test(r.headers['Set-Cookie']));
  return { state: u.searchParams.get('state'), nonce: u.searchParams.get('nonce'), cookie: 'gatt_oauth=' + m[1] };
}
async function til_baka(s, opt) {
  opt = opt || {};
  return G.handler({ httpMethod: 'GET', queryStringParameters: { code: 'kodi', state: opt.state || s.state }, headers: { cookie: opt.cookie === undefined ? s.cookie : opt.cookie } });
}
const sessionUr = (r) => {
  const sc = (r.multiValueHeaders && r.multiValueHeaders['Set-Cookie']) || [];
  const c = sc.find((x) => x.startsWith('gatt_session=') && !/Max-Age=0/.test(x));
  return c ? P.getSession({ headers: { cookie: c.split(';')[0] } }) : null;
};
const AFRAM = (r) => r.headers.Location;

test('rétt netfang: staðfest hjá Google + skráð á aðgang → session með base_id aðgangsins', async () => {
  const s = await byrja();
  stubba({ felog: [{ id: 1, base_id: 11, email: 'prufa@example.test', active: true, theme: 'steel', display_name: 'Félag A' }] }, clms({ nonce: s.nonce }));
  const r = await til_baka(s);
  assert.strictEqual(AFRAM(r), '/gatt/');
  const ses = sessionUr(r);
  assert.ok(ses); assert.strictEqual(ses.base_id, 11); assert.strictEqual(ses.hlutverk, 'stjornandi');
});

test('notandi félags (portal_notendur) fær hlutverk og eignir í tokenið', async () => {
  const s = await byrja();
  stubba({ notendur: [{ id: 5, base_id: 11, email: 'prufa@example.test', active: true, nafn: 'N', hlutverk: 'skodandi', eignir: [3, 4] }], felog: [{ id: 1, base_id: 11, email: 'x', active: true }] }, clms({ nonce: s.nonce }));
  const ses = sessionUr(await til_baka(s));
  assert.ok(ses); assert.strictEqual(ses.hlutverk, 'skodandi'); assert.deepStrictEqual(ses.eignir, [3, 4]); assert.strictEqual(ses.uid, 5);
});

test('óþekkt netfang → hafnað, ekkert session, enginn aðgangur stofnaður', async () => {
  const s = await byrja(); const log = [];
  stubba({}, clms({ nonce: s.nonce }), log);
  const r = await til_baka(s);
  assert.strictEqual(AFRAM(r), '/gatt/?gerr=ekki_skrad'); assert.strictEqual(sessionUr(r), null);
  assert.ok(!log.some((x) => x.method === 'POST' && x.url.includes('/rest/v1/')), 'ekkert POST í gagnagrunn');
});

test('netfang á tveimur félögum → hafnað (sama svar og óþekkt)', async () => {
  const s = await byrja();
  stubba({ felog: [{ id: 1, base_id: 11, active: true }, { id: 2, base_id: 22, active: true }] }, clms({ nonce: s.nonce }));
  const r = await til_baka(s);
  assert.strictEqual(AFRAM(r), '/gatt/?gerr=ekki_skrad'); assert.strictEqual(sessionUr(r), null);
  const s2 = await byrja();
  stubba({ notendur: [{ id: 5, base_id: 11, active: true }], felog: [{ id: 2, base_id: 22, active: true }] }, clms({ nonce: s2.nonce }));
  assert.strictEqual(AFRAM(await til_baka(s2)), '/gatt/?gerr=ekki_skrad');
});

test('ekki staðfest netfang hjá Google → hafnað', async () => {
  const s = await byrja();
  stubba({ felog: [{ id: 1, base_id: 11, active: true }] }, clms({ nonce: s.nonce, email_verified: false }));
  const r = await til_baka(s);
  assert.strictEqual(AFRAM(r), '/gatt/?gerr=ekki_skrad'); assert.strictEqual(sessionUr(r), null);
});

test('læstur aðgangur → hafnað', async () => {
  const s = await byrja();
  stubba({ felog: [{ id: 1, base_id: 11, active: true, locked_until: new Date(Date.now() + 600000).toISOString() }] }, clms({ nonce: s.nonce }));
  assert.strictEqual(sessionUr(await til_baka(s)), null);
});

test('rangt state, vantar cookie, rangt nonce, röng aud, útrunnið id_token → hafnað', async () => {
  const db = { felog: [{ id: 1, base_id: 11, active: true }] };
  let s = await byrja(); stubba(db, clms({ nonce: s.nonce }));
  assert.strictEqual(AFRAM(await til_baka(s, { state: 'annad' })), '/gatt/?gerr=utrunnid');
  assert.strictEqual(AFRAM(await til_baka(s, { cookie: '' })), '/gatt/?gerr=utrunnid');
  s = await byrja(); stubba(db, clms({ nonce: 'rangt' }));
  assert.strictEqual(sessionUr(await til_baka(s)), null);
  s = await byrja(); stubba(db, clms({ nonce: s.nonce, aud: 'annar-client' }));
  assert.strictEqual(sessionUr(await til_baka(s)), null);
  s = await byrja(); stubba(db, clms({ nonce: s.nonce, exp: NU() - 5 }));
  assert.strictEqual(sessionUr(await til_baka(s)), null);
  s = await byrja(); stubba(db, clms({ nonce: s.nonce, iss: 'https://evil.test' }));
  assert.strictEqual(sessionUr(await til_baka(s)), null);
  s = await byrja(); stubba(db, null);
  assert.strictEqual(AFRAM(await til_baka(s)), '/gatt/?gerr=villa');
});

test('útrunninn oauth-cookie (state) → hafnað; hætt við hjá Google → hafnað', async () => {
  const s = await byrja();
  const dauft = P.signToken({ st: 'x', nonce: 'y', gg: 1 }, -10);
  stubba({ felog: [{ id: 1, base_id: 11, active: true }] }, clms({ nonce: s.nonce }));
  assert.strictEqual(AFRAM(await til_baka(s, { cookie: 'gatt_oauth=' + encodeURIComponent(dauft) })), '/gatt/?gerr=utrunnid');
  const r = await G.handler({ httpMethod: 'GET', queryStringParameters: { error: 'access_denied' }, headers: {} });
  assert.strictEqual(AFRAM(r), '/gatt/?gerr=haett');
});

test('oauth-cookie er einnota í reynd: JWT úr öðru tilgangi (gatt_session) dugar ekki sem state', async () => {
  const s = await byrja();
  stubba({ felog: [{ id: 1, base_id: 11, active: true }] }, clms({ nonce: s.nonce }));
  const sess = P.signToken({ base_id: 11, email: 'a@b.test' });
  assert.strictEqual(AFRAM(await til_baka(s, { cookie: 'gatt_oauth=' + encodeURIComponent(sess) })), '/gatt/?gerr=utrunnid');
});

test('útskráning hreinsar session-cookie; session-token rennur út', async () => {
  const r = await L.handler({ httpMethod: 'POST', body: JSON.stringify({ action: 'logout' }), headers: {} });
  assert.strictEqual(r.statusCode, 200); assert.ok(/gatt_session=;.*Max-Age=0/.test(r.headers['Set-Cookie']));
  const dauft = P.signToken({ base_id: 11 }, -10);
  assert.strictEqual(P.getSession({ headers: { cookie: 'gatt_session=' + encodeURIComponent(dauft) } }), null);
});

test('aðeins GET leyft', async () => {
  assert.strictEqual((await G.handler({ httpMethod: 'POST', headers: {} })).statusCode, 405);
});
