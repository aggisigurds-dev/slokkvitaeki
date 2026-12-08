// Fastir þjónustuliðir — sér flokkur (fast_service) sem fær ENGAN hóps-/flokka-
// afslátt, EN almennur „af öllu" afsláttur (afslattur_pct) gildir áfram á hann
// (Agnar 08.12.2026: „passa að allir fá afsláttinn sinn"). Akstur, vinna,
// uppsetning, skýrslugerð/vottun. Keyrsla:  node --test test/fastir-lidir.test.cjs
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ROT = path.join(__dirname, '..');
const E = (function () {
  const w = {}; w.window = w; w.self = w; vm.createContext(w);
  vm.runInContext(fs.readFileSync(path.join(ROT, 'js/discount-engine.js'), 'utf8'), w, { filename: 'discount-engine.js' });
  return w.DiscountEngine;
})();

// Hópur sem gefur afslátt í ÖLLUM flokkum (líka general_service 20 = brunakerfi).
const TIER = { tier_name: 'Center', virkt: true,
  ext_service_pct: 20, ext_refill_pct: 25, hose_service_pct: 35, detector_service_pct: 20,
  general_service_pct: 20, hardware_purchase_pct: 20 };
const FASTIR = ['Akstur', 'Vinna rafvirkja, klst.', 'Uppsetning', 'Skýrslugerð og vottun',
  'Dagvinna, klst.', 'Yfirvinna, klst.'];

test('fastir liðir flokkast sem fast_service', () => {
  for (const nafn of FASTIR) assert.equal(E.classifyItem({ nafn }), 'fast_service', nafn);
  for (const flokkur of ['vinna', 'akstur', 'vinna og akstur'])
    assert.equal(E.classifyItem({ nafn: 'Eitthvað', flokkur }), 'fast_service', 'flokkur ' + flokkur);
});

test('HÓPSAFSLÁTTUR nær ALDREI á fasta liði (t.d. ekki brunakerfi −20% á akstur)', () => {
  // Hópur með afslátt í öllum flokkum, enginn almennur afsláttur → fullt verð.
  const client = { afslattur_pct: 0, discount_tier: TIER };
  for (const nafn of FASTIR) {
    const r = E.calculateLineItemPrice(client, { nafn }, 10000);
    assert.equal(r.final_price, 10000, nafn + ' á að vera fullt verð (enginn hópsafsláttur)');
    assert.notEqual(r.discount_source, 'tier', nafn);
  }
});

test('ALMENNUR „af öllu" afsláttur GILDIR á fasta liði (enginn missir afsláttinn sinn)', () => {
  // Kúnni með 20% af öllu, enginn hópur → akstur fær 20%.
  const flat = { afslattur_pct: 20 };
  const r = E.calculateLineItemPrice(flat, { nafn: 'Akstur' }, 10000);
  assert.equal(r.discount_source, 'flat');
  assert.equal(r.discount_pct, 20);
  assert.equal(r.final_price, 8000, 'akstur fær almenna 20% afsláttinn');
  // Og með hópi SEM gefur general_service 20%: akstur fær samt almenna afsláttinn
  // (flat), EKKI hópsflokkinn — en talan getur verið sú sama. Lykilatriðið er að
  // hann fær afslátt, ekki fullt verð.
  const bæði = { afslattur_pct: 20, discount_tier: TIER };
  const r2 = E.calculateLineItemPrice(bæði, { nafn: 'Akstur' }, 10000);
  assert.notEqual(r2.final_price, 10000, 'akstur má ekki vera fullt verð þegar kúnni er með 20% af öllu');
});

test('raunverulegar þjónustur og vörur fá ÁFRAM sinn hópsafslátt', () => {
  const c = { afslattur_pct: 0, discount_tier: TIER };
  const p = (nafn, base) => E.calculateLineItemPrice(c, { nafn }, base);
  assert.equal(p('Duft 6 kg yfirferð', 3387).final_price, 2710);   // −20%
  assert.equal(p('Duft 9 kg hleðsla', 9113).final_price, 6835);    // −25%
  assert.equal(p('Yfirferð Brunaslanga', 4346).final_price, 2825); // −35%
  assert.equal(p('Reykskynjari yfirferð', 2346).final_price, 1877);// −20%
  const bk = p('Árleg skoðun brunaviðvörunarkerfis', 10000);
  assert.equal(bk.category, 'general_service');
  assert.equal(bk.final_price, 8000);                              // brunakerfi −20%
});

test('karfa: fastur liður er í flat-grunninum (fær almenna afsláttinn), hópslínur ekki', () => {
  const cart = E.calculateCart({ afslattur_pct: 20, discount_tier: TIER }, [
    { nafn: 'Duft 6 kg yfirferð', unit_price_ex_vat: 3387, qty: 1 }, // hóps −20% (tier)
    { nafn: 'Akstur', unit_price_ex_vat: 3500, qty: 1 }             // flat (almennur)
  ]);
  const akstur = cart.lines.find(l => l.category === 'fast_service');
  assert.equal(akstur.discount_source, 'cart_flat', 'akstur fær almenna körfu-afsláttinn');
  // Vigtaða körfu-prósentan er 20 * 3500 / (2710+3500) ≈ 11,3 — hún gefur 20% á
  // aksturinn einan þegar henni er beitt á körfuna (hópslínan er þegar bökuð).
  assert.ok(Math.abs(cart.cart_discount_pct - 11.3) < 0.2, 'cart_discount_pct=' + cart.cart_discount_pct);
});
