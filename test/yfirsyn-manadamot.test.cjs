// Mánaðamót: „Áunnið“ (CG-03) er skrifað af Kröfu yfirliti og stendur óbreytt þar til það er opnað. 1. janúar eru desemberdrögin komin í
// Ósent, svo gamla Áunnið má ekki leggjast við (þau teldust tvisvar). Uppdiktaðar tölur.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://x.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'x';
const { timiEftirBh } = require('../netlify/functions/yfirsyn.cjs');
const cg = (t) => ({ 'CG-03': { v: 800000, t } });

test('tala úr sama mánuði gildir, líka daginn sem mánuðurinn byrjar', () => {
  assert.strictEqual(timiEftirBh(cg('2026-12-24T22:35:18.751+00:00'), '2026-12-31').kr, 800000);
  assert.strictEqual(timiEftirBh(cg('2027-01-01T00:01:00+00:00'), '2027-01-01').kr, 800000);
});

test('tala úr fyrri mánuði er ómæld með ástæðu, aldrei 0 og aldrei lögð við', () => {
  for (const [t, nu] of [['2026-12-31T23:59:00+00:00', '2027-01-01'], ['2026-11-30T10:00:00+00:00', '2026-12-02']]) {
    const r = timiEftirBh(cg(t), nu);
    assert.strictEqual(r.kr, undefined);
    assert.match(r.omaelt, /fyrri mánuði/);
    assert.strictEqual(r.fyrri_manudur, true);
  }
});

test('vanti töluna er það áfram sagt', () => { assert.match(timiEftirBh({}, '2026-12-25').omaelt, /ekki skráð/); });

test('Ósent á borðinu er CG-02 með sér línu fyrir vinnu án draga, og listinn stemmir við töluna (verk ea2565bb)', () => {
  const { medCg02 } = require('../netlify/functions/yfirsyn.cjs');
  const kbh = { osent: { n: 1, kr: 350, reikn: [{ kr: 350 }] }, ogreitt: { kr: 5 } }, c = (v, t) => ({ 'CG-02': { v, t } });
  const m = medCg02(kbh, c(770, '2026-12-05'), '2026-12-25');
  assert.strictEqual(m.osent.kr, 770);
  assert.strictEqual(m.osent.reikn.reduce((a, x) => a + x.kr, 0), 770);
  for (const g of [c(770, '2026-11-30'), c(100, '2026-12-05'), c(351, '2026-12-05'), {}, null]) assert.strictEqual(medCg02(kbh, g, '2026-12-25').osent.kr, 350);
  assert.deepStrictEqual(medCg02({ omaelt: 'x' }, c(770, '2026-12-05'), '2026-12-25'), { omaelt: 'x' });
});
