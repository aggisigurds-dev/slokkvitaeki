'use strict';
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');

process.env.SUPABASE_JWT_SECRET = 'prufu-leyndarmal-' + crypto.randomBytes(8).toString('hex');
const F = require('../netlify/functions/ci-toki.cjs')._prof;
const SBJWT = require('../netlify/functions/_sb-jwt.cjs');

const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = Object.assign(publicKey.export({ format: 'jwk' }), { kid: 'k1', alg: 'RS256', use: 'sig' });
const falsaFetch = async (url) => ({ ok: true, json: async () => ({ keys: url.includes('/.well-known/jwks') ? [jwk] : [] }) });
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');

function oidc(yfir = {}, lykill = privateKey, haus = {}) {
  const nu = Math.floor(Date.now() / 1000);
  const efni = Object.assign({
    iss: 'https://token.actions.githubusercontent.com', aud: 'slokkvitaeki-ci', exp: nu + 300, nbf: nu - 5,
    repository: 'aggisigurds-dev/slokkvitaeki', ref: 'refs/heads/master', run_id: '1', event_name: 'push',
    job_workflow_ref: 'aggisigurds-dev/slokkvitaeki/.github/workflows/audit.yml@refs/heads/master',
  }, yfir);
  const h = b64(Object.assign({ alg: 'RS256', kid: 'k1', typ: 'JWT' }, haus));
  const p = b64(efni);
  const sig = crypto.sign('RSA-SHA256', Buffer.from(h + '.' + p), lykill).toString('base64url');
  return h + '.' + p + '.' + sig;
}
const kalla = (tokn) => F.handler({ httpMethod: 'POST', headers: tokn ? { authorization: 'Bearer ' + tokn } : {} }, falsaFetch);
const svar = (r) => JSON.parse(r.body);

test('rétt OIDC-tákn úr audit.yml fær 15 mín. starfsmannatákn', async () => {
  F.endurstilla();
  const r = await kalla(oidc());
  assert.strictEqual(r.statusCode, 200);
  const p = SBJWT.verifyStaffJwt(svar(r).sb_jwt);
  assert.ok(p, 'táknið stenst sannprófun');
  assert.strictEqual(p.rola, 'Starfsmaður');
  assert.strictEqual(p.sub, 'hub:ci-github');
  assert.ok(p.exp - p.iat <= 15 * 60 && p.exp - p.iat > 14 * 60);
});

test('brunaholf audit.yml er líka leyft', async () => {
  const r = await kalla(oidc({ repository: 'aggisigurds-dev/brunaholf', job_workflow_ref: 'aggisigurds-dev/brunaholf/.github/workflows/audit.yml@refs/heads/main' }));
  assert.strictEqual(r.statusCode, 200);
});

test('hafnað: ekkert tákn, rusl, rangur lykill, útrunnið, röng audience, rangur útgefandi', async () => {
  assert.strictEqual((await kalla(null)).statusCode, 401);
  assert.strictEqual((await kalla('abc.def')).statusCode, 401);
  const annar = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
  assert.strictEqual((await kalla(oidc({}, annar))).statusCode, 401);
  assert.strictEqual((await kalla(oidc({ exp: Math.floor(Date.now() / 1000) - 10 }))).statusCode, 401);
  assert.strictEqual((await kalla(oidc({ aud: 'eitthvad-annad' }))).statusCode, 401);
  assert.strictEqual((await kalla(oidc({ iss: 'https://evil.example' }))).statusCode, 401);
  assert.strictEqual((await kalla(oidc({}, privateKey, { alg: 'none' }))).statusCode, 401);
});

test('hafnað 403: annað repó eða annað vinnuflæði', async () => {
  assert.strictEqual((await kalla(oidc({ repository: 'boti/slokkvitaeki', job_workflow_ref: 'boti/slokkvitaeki/.github/workflows/audit.yml@refs/heads/x' }))).statusCode, 403);
  assert.strictEqual((await kalla(oidc({ job_workflow_ref: 'aggisigurds-dev/slokkvitaeki/.github/workflows/deploy.yml@refs/heads/master' }))).statusCode, 403);
  assert.strictEqual((await kalla(oidc({ job_workflow_ref: 'boti/annad/.github/workflows/audit.yml@x' }))).statusCode, 403);
});

test('GET og vantar leyndarmál', async () => {
  assert.strictEqual((await F.handler({ httpMethod: 'GET', headers: {} }, falsaFetch)).statusCode, 405);
  const s = process.env.SUPABASE_JWT_SECRET; delete process.env.SUPABASE_JWT_SECRET;
  assert.strictEqual((await kalla(oidc())).statusCode, 503);
  process.env.SUPABASE_JWT_SECRET = s;
});

test('staffJwt án lifitíma heldur 10 klst.', () => {
  const p = SBJWT.verifyStaffJwt(SBJWT.staffJwt({ id: 3, rola: 'Admin' }));
  assert.strictEqual(p.exp - p.iat, 10 * 60 * 60);
});
