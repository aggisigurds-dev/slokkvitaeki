// Fastir þjónustuliðir — sér afsláttarflokkur sem fær ALDREI afslátt (Agnar 08.12.2026).
// Akstur, vinna, uppsetning, skýrslugerð/vottun → fullt verð, sama hvað hópur eða
// almennur afsláttur segir. Keyrsla:  node --test test/fastir-lidir.test.cjs
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ROT = path.join(__dirname, '..');
// package.json er "type":"module" → vélin er keyrð í vm eins og vafrinn hleður henni.
const E = (function () {
  const w = {}; w.window = w; w.self = w; vm.createContext(w);
  vm.runInContext(fs.readFileSync(path.join(ROT, 'js/discount-engine.js'), 'utf8'), w, { filename: 'discount-engine.js' });
  return w.DiscountEngine;
})();

// Hópur sem gefur afslátt í ÖLLUM flokkum + almennur afsláttur ofan á — til að sanna
// að fastir liðir sleppi við bæði.
const TIER = { tier_name: 'Prófhópur', virkt: true,
  ext_service_pct: 20, ext_refill_pct: 25, hose_service_pct: 35, detector_service_pct: 20,
  general_service_pct: 20, hardware_purchase_pct: 20 };
const CLIENT = { afslattur_pct: 15, discount_tier: TIER };

const FASTIR = ['Akstur', 'Vinna rafvirkja, klst.', 'Uppsetning', 'Skýrslugerð og vottun',
  'Dagvinna, klst.', 'Yfirvinna, klst.'];

test('fastir þjónustuliðir → flokkur fast_service og 0% (hvorki hóps- né almennur afsláttur)', () => {
  for (const nafn of FASTIR) {
    const r = E.calculateLineItemPrice(CLIENT, { nafn }, 10000);
    assert.equal(r.category, 'fast_service', nafn + ' á að flokkast sem fastur liður');
    assert.equal(r.discount_pct, 0, nafn + ' má ekki fá afslátt');
    assert.equal(r.discount_source, 'exempt', nafn);
    assert.equal(r.final_price, 10000, nafn + ' á að vera fullt verð');
    assert.equal(r.saved, 0, nafn);
  }
});

test('flokkur „vinna" / „akstur" / „vinna og akstur" → líka fastur liður', () => {
  for (const flokkur of ['vinna', 'akstur', 'vinna og akstur']) {
    const r = E.calculateLineItemPrice(CLIENT, { nafn: 'Eitthvað', flokkur }, 5000);
    assert.equal(r.category, 'fast_service', flokkur);
    assert.equal(r.final_price, 5000, flokkur + ' fullt verð');
  }
});

test('raunverulegar þjónustur og vörur fá ÁFRAM sinn afslátt', () => {
  const p = (nafn, base) => E.calculateLineItemPrice(CLIENT, { nafn }, base);
  assert.equal(p('Duft 6 kg yfirferð', 3387).category, 'ext_service');
  assert.equal(p('Duft 6 kg yfirferð', 3387).final_price, 2710);   // −20%
  assert.equal(p('Duft 9 kg hleðsla', 9113).final_price, 6835);    // −25%
  assert.equal(p('Yfirferð Brunaslanga', 4346).final_price, 2825); // −35%
  assert.equal(p('Reykskynjari yfirferð', 2346).final_price, 1877);// −20%
  // Brunakerfis-ÞJÓNUSTA (árleg skoðun) → general_service, fær hópsprósentuna.
  const bk = p('Árleg skoðun brunaviðvörunarkerfis', 10000);
  assert.equal(bk.category, 'general_service');
  assert.equal(bk.final_price, 8000); // −20%
  // Brunakerfis-BÚNAÐUR (vara) → hardware_purchase, fær −20% þar.
  const stod = p('Aðalstöð', 10080);
  assert.equal(stod.category, 'hardware_purchase');
  assert.equal(stod.final_price, 8064); // −20%
});

test('karfa: fastur liður dregst ekki inn í vigtaða körfu-afsláttinn', () => {
  // Viðskiptavinur með AÐEINS almennan afslátt (enginn hópur).
  const flatClient = { afslattur_pct: 20 };
  const cart = E.calculateCart(flatClient, [
    { nafn: 'Duft 6 kg yfirferð', unit_price_ex_vat: 3387, qty: 1 }, // fær almenna afsláttinn
    { nafn: 'Akstur', unit_price_ex_vat: 3500, qty: 1 }              // fastur → fullt verð
  ]);
  const akstur = cart.lines.find(l => l.category === 'fast_service');
  assert.equal(akstur.final_price, 3500, 'akstur fullt verð');
  assert.equal(akstur.discount_source, 'exempt');
  // Körfu-prósentan á aðeins við yfirferðar-línuna (3387), ekki aksturinn.
  // flat 20 * 3387 / (3387+3500) ≈ 9,8
  assert.ok(cart.cart_discount_pct > 9 && cart.cart_discount_pct < 10.5, 'cart_discount_pct=' + cart.cart_discount_pct);
});
