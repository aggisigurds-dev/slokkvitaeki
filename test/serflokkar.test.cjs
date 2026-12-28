// Sérflokkar (gagnastýrðir afsláttarflokkar) — Agnar 08.12.2026: „leyfðu mér að
// bæta við flokkum". Vélin les þá úr app_settings.discount_cats (setExtraCategories) og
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

// 28.12.2026: listinn bjó í töflu sem starfsfólk má ekki lesa. Svarið var tómt án villu og taldist hlaðið; umsamið akstursverð týndist þegjandi.
test('sérflokkar: tómt svar telst aldrei hlaðið, er skráð sem vandamál og næsta tilraun nær þeim', async () => {
  const s = fs.readFileSync(path.join(ROT, 'js/patches/296-afslattarhopar.js'), 'utf8').replace(/\r\n/g, '\n');
  assert.doesNotMatch(s, /from\('app_kv'\)/);
  const kodi = s.slice(s.indexOf('  let _catsLoaded = false;'), s.indexOf('  const extraCats = () =>'));
  const eng = freshEngine(), skrad = []; let stillingar = {};
  const w = { AppSettings: { load: async () => {}, path: (k) => stillingar[k] }, logProblem: (k) => skrad.push(k) };
  const lada = new Function('window', 'AppSettings', 'E', kodi + 'return loadExtraCats;')(w, w.AppSettings, () => eng);
  assert.equal(await lada(), false); assert.deepEqual(skrad, ['afslattarflokkar_lestur_brast']);
  stillingar = { discount_cats: CATS };
  assert.equal(await lada(), true);
  assert.equal(eng.calculateLineItemPrice({}, { nafn: 'Akstur', flokkur: 'Vinna og akstur' }, 1000, { tier: { virkt: true, extra: { akstur_vinna: { verd: 700 } } } }).final_price, 700);
});

test('auður sérflokkur tekur engan afslátt af línu: innbyggði flokkurinn gildir; skráð gildi (líka 0) ræður', () => {
  const E = freshEngine(), lina = { id: 9, nafn: 'Ársskoðun brunakerfis', flokkur: 'Þjónusta' };
  const verd = (extra, l) => E.calculateLineItemPrice({}, l || lina, 1000, { tier: { virkt: true, general_service_pct: 20, extra } }).final_price;
  assert.equal(verd({}), 800); E.setExtraCategories(CATS);
  assert.equal(verd({}), 800, 'hópur án brunakerfisafsláttar heldur sínum 20 %');
  assert.equal(verd({ brunakerfi: { pct: 10, verd: null } }), 900);
  assert.equal(verd({ brunakerfi: { pct: 0, verd: null } }), 1000);
  assert.equal(verd({}, { nafn: 'Akstur', flokkur: 'Vinna og akstur' }), 1000, 'akstur fær aldrei afslátt annars flokks');
});

// Úr óháðum yfirlestri 28.12.2026 — hvert atriði hefði gefið rangt verð
test('akstur og vinna sem nefna kerfið bera aldrei kerfisafslátt; skýrslugerð kerfisins gerir það', () => {
  const E = freshEngine(); E.setExtraCategories(CATS.concat([{ key: 'vinna', label: 'Vinna', kw: 'vinna|dagvinn', sort: 10 }]).map(c => c.key === 'akstur_vinna' ? { ...c, kw: 'akstur' } : c));
  const v = (nafn, verd) => E.calculateLineItemPrice({}, { nafn }, verd, { tier: { virkt: true, general_service_pct: 20, extra: { brunakerfi: { pct: 20, verd: null } } } }).final_price;
  assert.equal(v('Akstur vegna brunakerfis', 1000), 1000);
  assert.equal(v('Vinna við brunakerfi', 5000), 5000);
  assert.equal(v('Skýrslugerð brunakerfis', 1000), 800);
});
test('prósenta á stakri línu gengur framar föstu verði flokksins', () => {
  const E = freshEngine();
  const p = E.calculateLineItemPrice({}, { id: 5, nafn: 'Duft 12 kg yfirferð', flokkur: 'Þjónusta' }, 4200, { tier: { virkt: true, ext_service_verd: 2000, extra: { _serverd: { 'v:5': { pct: 10 } } } } });
  assert.equal(p.final_price, 3780);
});
test('fast verð á „aðra þjónustuliði“ lendir ekki á kerfisskoðun', () => {
  const E = freshEngine(); E.setExtraCategories(CATS);
  assert.equal(E.calculateLineItemPrice({}, { nafn: 'Ársskoðun brunakerfis', flokkur: 'Þjónusta' }, 30000, { tier: { virkt: true, general_service_verd: 3000, extra: {} } }).final_price, 30000);
});
test('viðbótarreikningur (494) og úttekt (129) senda vélinni línuna sjálfa, ekki aðeins flokkinn', () => {
  assert.match(fs.readFileSync(path.join(ROT, 'js/patches/494-vidbotarreikningur-karfa.js'), 'utf8'), /tierPct\(ST\.tier, E\.classifyItem\(it\), it\)/);
});
