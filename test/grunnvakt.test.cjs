'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const G = require('../tools/grunnvakt.cjs');
const C = require('../netlify/functions/grunnvakt-cron.cjs');
test('svar úr grunninum sjálfum er líf, líka „aðgangi hafnað"', () => {
  assert.equal(G.grunnurSvarar(200, '[]'), true);
  assert.equal(G.grunnurSvarar(401, '{"code":"42501","message":"permission denied for table kerfi"}'), true);
});
test('höfnun í gátt, tímamörk og 5xx eru ekki líf', () => {
  assert.equal(G.grunnurSvarar(401, '{"message":"No API key found in request"}'), false);
  assert.equal(G.grunnurSvarar(0, 'TimeoutError'), false);
  assert.equal(G.grunnurSvarar(503, '{"code":"PGRST002"}'), false);
  assert.equal(G.grunnurSvarar(522, ''), false);
});
test('eitt hikst er ekki útfall; sami hluti þarf að falla tvisvar', () => {
  const a = (g, s) => [{ hvad: 'Gagnagrunnurinn', ok: g }, { hvad: 'Vefur Slökkvitækis', ok: s }];
  assert.deepEqual(G.nidriBaedi(a(false, true), a(true, true)), []);
  assert.deepEqual(G.nidriBaedi(a(false, true), a(true, false)), []);
  assert.deepEqual(G.nidriBaedi(a(false, true), a(false, true)), ['Gagnagrunnurinn']);
});
test('lykillinn er lesinn úr js/config.js', () => {
  const s = G.stillingar(require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'js', 'config.js'), 'utf8'));
  assert.match(s.url, /^https:\/\/[a-z]+\.supabase\.co$/); assert.ok(s.lykill.length > 20);
});

// Áætlaða fallið á Netlify: póstur aðeins þegar sami hluti fellur tvisvar, og hann má hvergi þurfa grunninn.
const ENV = { SUPABASE_URL: 'https://x.test', SUPABASE_SERVICE_ROLE_KEY: 'prof', RESEND_API_KEY: 'prof' };
const stada = (g, s, b) => [{ hvad: 'Gagnagrunnurinn', ok: g }, { hvad: 'Vefur Slökkvitækis', ok: s }, { hvad: 'Vefur Brunahólfs', ok: b }];
async function keyra(rod, auka) {
  const ut = { sent: [], skrad: 0, maelt: 0 };
  ut.svar = await C.vakta(Object.assign({ env: ENV, nu: Date.UTC(2026, 11, 24, 3, 3), sofa: async () => {}, segja: () => {},
    maelir: async () => rod[ut.maelt++], sendir: async (p) => { ut.sent.push(p); return true; }, skrair: async () => { ut.skrad++; } }, auka));
  return ut;
}
test('cron: allt svarar eða eitt hikst = enginn póstur', async () => {
  const a = await keyra([stada(true, true, true)]); assert.equal(a.maelt, 1); assert.equal(a.sent.length, 0); assert.equal(a.skrad, 1);
  const b = await keyra([stada(false, true, true), stada(true, true, true)]); assert.equal(b.maelt, 2); assert.equal(b.sent.length, 0);
});
test('cron: grunnur niðri í báðum mælingum = einn póstur og engin skrif í grunninn', async () => {
  const a = await keyra([stada(false, true, true), stada(false, true, true)]);
  assert.equal(a.sent.length, 1); assert.equal(a.sent[0].efni.subject, 'Gagnagrunnurinn svarar ekki'); assert.equal(a.skrad, 0); assert.equal(a.svar.sent, true);
});
test('cron: sama útfall gefur sama lykil og sama póst innan þriggja tíma, nýjan á eftir', () => {
  const t = Date.UTC(2026, 11, 24, 3, 3), a = C.postur(['Gagnagrunnurinn'], t), b = C.postur(['Gagnagrunnurinn'], t + 2 * 3600000);
  assert.deepEqual(a, b); assert.notEqual(C.postur(['Gagnagrunnurinn'], t + 3 * 3600000).lykill, a.lykill);
  assert.notEqual(C.postur(['Gagnagrunnurinn', 'Vefur Brunahólfs'], t).lykill, a.lykill); assert.match(a.lykill, /^[\x20-\x7e]{1,256}$/);
});
test('cron: vanti póstlykilinn er sagt að pósturinn fór ekki', async () => {
  const a = await keyra([stada(false, true, true), stada(false, true, true)], { env: Object.assign({}, ENV, { RESEND_API_KEY: '' }) });
  assert.equal(a.sent.length, 0); assert.equal(a.svar.sent, false);
});
test('cron: sendingin fer beint á Resend með einnota lykli; 409 telst farinn, 500 ekki', async (t) => {
  const gamla = global.fetch, koll = []; t.after(() => { global.fetch = gamla; });
  for (const [status, vaent] of [[200, true], [409, true], [500, false]]) {
    global.fetch = async (u, o) => { koll.push([u, o]); return { ok: status < 300, status }; };
    let n = 0; const m = [stada(false, true, true), stada(false, true, true)];
    const ut = await C.vakta({ env: ENV, sofa: async () => {}, segja: () => {}, maelir: async () => m[n++], skrair: async () => {} });
    assert.equal(ut.sent, vaent, String(status));
  }
  assert.equal(koll.length, 3); assert.equal(koll[0][0], 'https://api.resend.com/emails'); assert.match(koll[0][1].headers['Idempotency-Key'], /^grunnvakt-Gagnagrunnurinn-\d+$/);
});
