// Sérflokkar (gagnastýrðir afsláttarflokkar) — Agnar 08.12.2026: „leyfðu mér að
// bæta við flokkum". Vélin les þá úr app_kv.discount_cats (setExtraCategories) og
// flokkar línur eftir leitarorðum; gildin koma úr tier.extra[key]. Innbyggðu
// flokkarnir sex og fast_service-varnarnetið haldast. Keyrsla:
//   node --test test/serflokkar.test.cjs
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ROT = path.join(__dirname, '..');
function freshEngine() {
  const w = {}; w.window = w; w.self = w; vm.createContext(w);
  vm.runInContext(fs.readFileSync(path.join(ROT, 'js/discount-engine.js'), 'utf8'), w, { filename: 'discount-engine.js' });
  return w.DiscountEngine;
}
const CATS = [
  { key: 'brunakerfi',   label: 'Brunakerfisþjónusta', icon: '🔔', kw: 'brunakerf|viðvörunarkerf', sort: 1 },
  { key: 'sprinkler',    label: 'Sprinklerkerfi',      icon: '💦', kw: 'sprinkl|úðakerf',           sort: 2 },
  { key: 'akstur_vinna', label: 'Akstur og vinna',     icon: '🚗', kw: 'akstur|vinna|dagvinn|yfirvinn', sort: 9 }
];

test('án sérflokka er allt óbreytt (6 flokkar, akstur → fast_service)', () => {
  const E = freshEngine();
  assert.equal(E.allCategories().length, 6);
  assert.equal(E.classifyItem({ nafn: 'Akstur' }), 'fast_service');
  assert.equal(E.classifyItem({ nafn: 'Skoðun brunaviðvörunarkerfis' }), 'general_service');
});

test('setExtraCategories bætir flokkum við og flokkar eftir leitarorðum', () => {
  const E = freshEngine();
  E.setExtraCategories(CATS);
  assert.equal(E.allCategories().length, 9, '6 innbyggðir + 3 sérflokkar');
  assert.equal(E.classifyItem({ nafn: 'Skoðun brunaviðvörunarkerfis' }), 'brunakerfi');
  assert.equal(E.classifyItem({ nafn: 'Sprinkler yfirferð' }), 'sprinkler');
  assert.equal(E.classifyItem({ nafn: 'Akstur' }), 'akstur_vinna', 'sérflokkur gengur framar fast_service');
  // sort: sérstakari flokkur (lægra sort) vinnur þegar línan passar í fleiri en einn
  assert.equal(E.classifyItem({ nafn: 'Sprinkler dagvinna' }), 'sprinkler');
});

test('gildi sérflokks koma úr tier.extra[key] (pct og fast verð)', () => {
  const E = freshEngine();
  E.setExtraCategories(CATS);
  const tier = { tier_name: 'T', virkt: true, extra: { brunakerfi: { pct: 20, verd: null }, akstur_vinna: { pct: null, verd: 14500 } } };
  const c = { afslattur_pct: 0, discount_tier: tier };
  assert.equal(E.calculateLineItemPrice(c, { nafn: 'Skoðun brunaviðvörunarkerfis' }, 10000).final_price, 8000); // -20%
  assert.equal(E.calculateLineItemPrice(c, { nafn: 'Akstur' }, 20000).final_price, 14500);                        // fast kr
  // tómur sérflokkur (engin extra-gildi) + enginn almennur → fullt verð
  assert.equal(E.calculateLineItemPrice(c, { nafn: 'Sprinkler yfirferð' }, 50000).final_price, 50000);
});

test('sérflokkur fær almenna „af öllu" afsláttinn þegar hann er tómur', () => {
  const E = freshEngine();
  E.setExtraCategories(CATS);
  const c = { afslattur_pct: 15, discount_tier: { tier_name: 'T', virkt: true, extra: {} } };
  const r = E.calculateLineItemPrice(c, { nafn: 'Akstur' }, 10000);
  assert.equal(r.discount_source, 'flat');
  assert.equal(r.final_price, 8500); // -15%
});

test('innbyggða lykla og frátekin heiti má ekki yfirskrifa', () => {
  const E = freshEngine();
  E.setExtraCategories([{ key: 'ext_refill', label: 'Reyna að yfirskrifa', kw: 'xxx' }, { key: 'none', kw: 'yyy' }, { key: 'góður', label: 'Gildur', kw: 'zzz' }]);
  assert.equal(E.allCategories().length, 7, 'aðeins gildi sérflokkurinn bættist við');
  assert.equal(E.byKey('ext_refill').label, 'Hleðsla slökkvitækja', 'innbyggði óbreyttur');
});
