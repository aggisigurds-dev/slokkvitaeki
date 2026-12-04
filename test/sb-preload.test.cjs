'use strict';
// _sb-preload.cjs + _innskraning.cjs — anon-Bearer víkur fyrir starfsmannatákni á *.supabase.co, annað ósnert.
const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const path = require('path');

const tomt = require('fs').mkdtempSync(path.join(os.tmpdir(), 'sbpre-'));
for (const k of ['SB_JWT', 'SB_APIKEY', 'SB_UPPRUNI', 'SUPABASE_SERVICE_ROLE_KEY', 'HUB_USER', 'ACTIONS_ID_TOKEN_REQUEST_URL', 'ACTIONS_ID_TOKEN_REQUEST_TOKEN', 'SB_INNSKRANING_REYND']) delete process.env[k];

test('_innskraning: röðin SB_JWT → þjónustulykill → ekkert', async () => {
  const I = require('../tools/_innskraning.cjs');
  const heima = process.env.HOME; process.env.HOME = tomt; process.env.USERPROFILE = tomt;
  try {
    process.env.SB_JWT = 'jwt-a';
    assert.strictEqual((await I.toki()).bearer, 'jwt-a');
    delete process.env.SB_JWT;
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'sr-b';
    const t = await I.toki();
    assert.deepStrictEqual([t.bearer, t.apikey], ['sr-b', 'sr-b']);
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    // luna-bridge undir ../ frá repóinu gæti verið til á skrifstofuvél — þá er null ekki rétt vænting þar.
    const fs = require('fs');
    if (!fs.existsSync(path.join(__dirname, '..', '..', 'luna-bridge', '.env'))) assert.strictEqual(await I.toki(), null);
  } finally { process.env.HOME = heima; }
});

test('_sb-preload: anon-Bearer á supabase.co verður starfsmannatákn; annað ósnert', async () => {
  const seen = [];
  globalThis.fetch = async (input, init) => { seen.push({ url: typeof input === 'string' ? input : input.url, h: new Headers((init && init.headers) || input.headers) }); return { ok: true }; };
  process.env.SB_JWT = 'STARFS';
  require('../tools/_sb-preload.cjs');
  assert.ok(globalThis.fetch.__sbInnskrad);

  await fetch('https://abc.supabase.co/rest/v1/x', { headers: { apikey: 'anon', Authorization: 'Bearer anon' } });
  await fetch('https://abc.supabase.co/rest/v1/y', { headers: { apikey: 'anon' } });
  await fetch('https://abc.supabase.co/rest/v1/z', { headers: { apikey: 'anon', Authorization: 'Bearer eigin-lykill' } });
  await fetch('https://slokkvitaeki.netlify.app/api/a', { headers: { apikey: 'anon', Authorization: 'Bearer anon' } });
  await fetch(new Request('https://abc.supabase.co/rest/v1/r', { headers: { apikey: 'anon', Authorization: 'Bearer anon' } }));

  assert.strictEqual(seen[0].h.get('authorization'), 'Bearer STARFS');
  assert.strictEqual(seen[0].h.get('apikey'), 'anon', 'apikey helst (publishable lykill verkefnisins)');
  assert.strictEqual(seen[1].h.get('authorization'), 'Bearer STARFS');
  assert.strictEqual(seen[2].h.get('authorization'), 'Bearer eigin-lykill', 'eigin lykill tólsins ræður');
  assert.strictEqual(seen[3].h.get('authorization'), 'Bearer anon', 'ekki supabase.co → ósnert');
  assert.strictEqual(seen[4].h.get('authorization'), 'Bearer STARFS', 'Request-hlutur líka');
});
