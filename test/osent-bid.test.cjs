// Krafa á bið er ekki „ósend“ á Þjónustuborðinu (25.12.2026, verk f6da76ab). Sama sýn og CG-S02, Rekstrarreikningur og Fjármála-yfirlit. Uppdiktuð gögn.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://x.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'x';
const { krofurSl } = require('../netlify/functions/yfirsyn.cjs');

const sala = (id, num, samtals) => ({ id, num, samtals, customer_nafn: 'Prufa', status: 'final', created_at: '2026-12-02T10:00:00Z' });
async function keyra(synin) {
  const rett = global.fetch;
  global.fetch = async (url) => {
    const u = String(url), b = u.includes('/solur?') ? [sala(1, 'R-1', 10000), sala(2, 'R-2', 7000)] : u.includes('/v_krafa_ekki_send_adgerd?') ? synin : [];
    if (b === null) return { ok: false, status: 500, headers: new Headers(), json: async () => ({}), text: async () => 'kaboom' };
    return { ok: true, status: 200, headers: new Headers({ 'content-range': '0-0/' + b.length }), json: async () => b, text: async () => JSON.stringify(b) };
  };
  try { return await krofurSl(); } finally { global.fetch = rett; }
}

test('á bið telst ekki í Ósent en fylgir með sér', async () => {
  const x = await keyra([{ num: 'R-1' }]);
  assert.deepStrictEqual([x.osent.n, x.osent.kr], [1, 10000]);
  assert.deepStrictEqual([x.osent_bid.n, x.osent_bid.kr, x.osent_bid.reikn[0].nr], [1, 7000, 'R-2']);
});

test('bregðist sýnin telst allt með, eins og áður', async () => {
  const x = await keyra(null);
  assert.deepStrictEqual([x.osent.n, x.osent.kr, x.osent_bid.n], [2, 17000, 0]);
});
