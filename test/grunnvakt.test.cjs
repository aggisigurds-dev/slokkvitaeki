'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const G = require('../tools/grunnvakt.cjs');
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
