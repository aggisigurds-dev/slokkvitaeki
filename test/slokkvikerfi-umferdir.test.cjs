// Slökkvikerfi: tvær skoðanir á ári (30.12.2026). Skýrsluformið (386) opnar þá umferð sem v_slokkvikerfi_yfirlit segir að unnið sé í.
// Keyrsla: node --test test/slokkvikerfi-umferdir.test.cjs. Raunverulegur kóði úr 386 á gervigrunni, ekkert fer á netið.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const K = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '386-slokkvikerfi-skyrsla.js'), 'utf8').replace(/\r\n/g, '\n');
const brot = (fra, til) => { const i = K.indexOf(fra), j = K.indexOf(til, i); assert.ok(i >= 0 && j > i, 'fann ekki ' + fra); return K.slice(i, j); };
const KODI = brot('  const _umf = {};', '  function notandi()') + brot('  async function saekjaSkodun(k)', '  // ── vistun');
const NU = new Date().getFullYear();

function form(skodanir, syn) {
  const svar = (g) => { const f = { select: () => f, eq: () => f, in: () => f, order: () => f, limit: () => f, then: (a, b) => Promise.resolve(g).then(a, b) }; return f; };
  const rod = skodanir.slice().sort((a, b) => b.ar - a.ar || b.umferd - a.umferd);
  const c = { console: { warn() {} }, S: { k: { id: 5 }, rod: null }, SB: () => ({ from: (t) => svar(t === 'v_slokkvikerfi_yfirlit' ? syn : { data: rod, error: null }) }) };
  vm.createContext(c);
  vm.runInContext(KODI + '\nthis.opna = async () => { S.rod = await saekjaSkodun(S.k); return { id: S.rod && S.rod.id, nr: umfNr(), ar: arNu(), heiti: umf() }; };', c);
  return c.opna();
}
const s = (id, ar, umferd, status) => ({ id, ar, umferd, status, dags_skodunar: ar + '-03-10', updated_at: new Date().toISOString() });
const syn = (skodun_id, umferd) => ({ data: [{ skodun_id, umferd }], error: null });

test('fyrri skoðun ársins stendur þar til sýnin opnar þá næstu', async () => {
  assert.deepStrictEqual({ ...await form([s(1, NU, 1, 'final')], syn(1, 1)) }, { id: 1, nr: 1, ar: NU, heiti: '' });
});
test('sýnin opnar 2. umferð: autt blað sem vistast sem 2. skoðun', async () => {
  assert.deepStrictEqual({ ...await form([s(1, NU, 1, 'final')], syn(null, 2)) }, { id: null, nr: 2, ar: NU, heiti: ' · 2. skoðun' });
});
test('2. skoðun í vinnslu opnast, ekki sú fyrri', async () => {
  assert.deepStrictEqual({ ...await form([s(1, NU, 1, 'final'), s(2, NU, 2, 'draft')], syn(2, 2)) }, { id: 2, nr: 2, ar: NU, heiti: ' · 2. skoðun' });
});
test('bregðist sýnin opnast nýjasta skoðun ársins, aldrei autt blað', async () => {
  assert.strictEqual((await form([s(1, NU, 1, 'final')], { data: null, error: { message: 'x' } })).id, 1);
});
test('nýtt ár: lokin skoðun fyrra árs opnast ekki, ólokin heldur árinu sínu', async () => {
  assert.deepStrictEqual({ ...await form([s(1, NU - 1, 1, 'final')], syn(null, 1)) }, { id: null, nr: 1, ar: NU, heiti: '' });
  const d = Object.assign(s(3, NU - 1, 2, 'draft'), { dags_skodunar: new Date(Date.now() - 20 * 864e5).toISOString().slice(0, 10) });
  assert.deepStrictEqual({ ...await form([d], syn(null, 1)) }, { id: 3, nr: 2, ar: NU - 1, heiti: ' · 2. skoðun' });
});
