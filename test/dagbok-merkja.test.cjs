// _dagbok.cjs merkja(): föll merkja röð með nafni starfsmanns áður en þau skrifa (Dagbók, 18.12.2026). node --test test/dagbok-merkja.test.cjs
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const FN = path.join(__dirname, '..', 'netlify', 'functions');
process.env.SUPABASE_URL = 'https://gervi.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'gervi';
const stubb = (skra, exports) => { const p = require.resolve(path.join(FN, skra)); require.cache[p] = { id: p, filename: p, loaded: true, exports }; };
let nafn = 'Lena Huld Sigurðardóttir';
stubb('_starfshlid.cjs', { starfsmadur: async () => ({ villa: null, nafn }) });
const D = require(path.join(FN, '_dagbok.cjs'));

const kall = [];
global.fetch = async (url, o = {}) => { kall.push({ url, body: JSON.parse(o.body) }); return { ok: true }; };

test('merkja sendir nafn starfsmanns og röðina á rpc dagbok_hver_setja', async () => {
  kall.length = 0;
  assert.strictEqual(await D.merkja('solur', 1648, {}), true);
  assert.strictEqual(kall.length, 1);
  assert.match(kall[0].url, /\/rpc\/dagbok_hver_setja$/);
  assert.deepStrictEqual(kall[0].body, { p_tafla: 'solur', p_rod_id: '1648', p_notandi_id: null, p_notandi_nafn: 'Lena Huld Sigurðardóttir', p_sek: 180 });
});
test('vanti nafn, röð eða lykil: ekkert fer og ekkert kastast', async () => {
  kall.length = 0;
  nafn = null;
  assert.strictEqual(await D.merkja('solur', 5, {}), false);
  nafn = 'Binni';
  assert.strictEqual(await D.merkja('solur', null, {}), false);
  assert.strictEqual(await D.merkja('', 5, {}), false);
  assert.strictEqual(kall.length, 0);
});
test('grunnur niðri: merkja skilar false og kastar aldrei (aðgerðin sjálf heldur áfram)', async () => {
  global.fetch = async () => { throw new Error('grunnur niðri'); };
  assert.strictEqual(await D.merkja('solur', 7, {}), false);
  assert.strictEqual(await D.skra({ lysing: 'x', flokkur: 'sent_ut' }), false);
});
