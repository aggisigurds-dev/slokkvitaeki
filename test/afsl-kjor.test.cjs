// Sérkjör: taflan „Gildandi kjör" (307) segir með heitum hvað gildir í hverjum flokki — með SÖMU reglum og Sala. Keyrsla:
//   node --test test/afsl-kjor.test.cjs
//
// AF HVERJU: Agnar 30.11.2026 (skjámynd af Sérkjörum Center Hótels – Granda): „Afsláttarkjörin þurfa að vera skýrari, kannski sameina
// þessi box í betra skipulag". Boxin sögðu „4100 kr · 20% · 2500 kr · 2600 kr" án heita og hausinn „0 % sjálfvirkur afsláttur" þótt
// hópurinn réði. Það sem má aldrei bila: taflan má ekki segja annað en vélin (DiscountEngine) reiknar í Sölu.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ROT = path.join(__dirname, '..');
const les = (p) => fs.readFileSync(path.join(ROT, p), 'utf8');
// package.json er "type":"module", svo require() á .js-skrá skilar tómu — vélin er keyrð í vm eins og vafrinn hleður henni
const E = (function () { const w = {}; w.window = w; w.self = w; vm.createContext(w); vm.runInContext(les('js/discount-engine.js'), w, { filename: 'discount-engine.js' }); return w.DiscountEngine; })();
const P307 = les('js/patches/307-afslattarkassi.js'), P296 = les('js/patches/296-afslattarhopar.js'), P413 = les('js/patches/413-afslaettir-c.js');

function kassi() {
  const noop = () => {};
  const el = () => ({ id: '', textContent: '', innerHTML: '', style: {}, appendChild: noop, addEventListener: noop, querySelector: () => null });
  const w = { document: { getElementById: () => null, createElement: el, head: el() }, console: { log: noop, warn: noop }, setTimeout: () => 0, MutationObserver: function () { this.observe = noop; }, Date, Math, String, Array, Object };
  w.window = w; vm.createContext(w); vm.runInContext(P307, w, { filename: '307.js' });
  assert.ok(w.AfslattarKassi && w.AfslattarKassi.kjorLinur);
  return w.AfslattarKassi;
}
const K = kassi();
const P = (x) => JSON.parse(JSON.stringify(x));
// Center Hotels eins og hópurinn stendur í grunninum (föst verð úr pósti 30.03.2026): yfirferð 2.600, hleðsla 4.100, slöngur 2.500, vörur 20 %
const CENTER = { id: 2, tier_name: 'Center Hotels', virkt: true, ext_service_verd: 2600, ext_refill_verd: 4100, hose_service_verd: 2500, hardware_purchase_pct: 20 };
const lina = (rows, heiti) => rows.find((r) => r.flokkur === heiti);

test('hver flokkur ber sitt heiti, kjör og heimild — Center Hotels', () => {
  const r = P(K.kjorLinur(CENTER, 0, E));
  assert.equal(r.length, E.CATEGORIES.length, 'ein lína á flokk, enginn falinn');
  assert.deepEqual(lina(r, 'Yfirferð slökkvitækja'), { flokkur: 'Yfirferð slökkvitækja', teg: 'fast', kjor: '2.600 kr án vsk', skyring: 'fast verð', heimild: 'Afsláttarhópur · Center Hotels' });
  assert.equal(lina(r, 'Hleðsla slökkvitækja').kjor, '4.100 kr án vsk');
  assert.equal(lina(r, 'Yfirferð brunaslangna').kjor, '2.500 kr án vsk');
  assert.deepEqual(lina(r, 'Ný tæki og vörur'), { flokkur: 'Ný tæki og vörur', teg: 'pct', kjor: '20 % afsláttur', skyring: '', heimild: 'Afsláttarhópur · Center Hotels' });
  assert.deepEqual(lina(r, 'Aðrir þjónustuliðir'), { flokkur: 'Aðrir þjónustuliðir', teg: 'none', kjor: 'Listaverð', skyring: '', heimild: '' }, 'auður flokkur og enginn sjálfvirkur afsláttur → listaverð');
});

test('taflan segir það sama og vélin reiknar í Sölu, í öllum sex flokkum og fjórum stöðum', () => {
  const stodur = [[CENTER, 0], [CENTER, 7.5], [null, 12], [null, 0], [{ tier_name: 'Núll', ext_service_pct: 0, virkt: true }, 10], [Object.assign({}, CENTER, { virkt: false }), 5]];
  stodur.forEach(([tier, pct]) => {
    K.kjorLinur(tier, pct, E).forEach((row, i) => {
      const c = E.CATEGORIES[i];
      const v = E.calculateLineItemPrice({ afslattur_pct: pct, discount_tier: tier }, c.key, 10000);
      const vaent = { tier_fast: 'fast', tier: v.discount_pct > 0 ? 'pct' : 'none', flat: 'flat', none: 'none' }[v.discount_source];
      assert.equal(row.teg, vaent, c.key + ' · ' + JSON.stringify([tier && tier.tier_name, pct]) + ' — vélin segir ' + v.discount_source);
      if (v.discount_source === 'tier_fast') assert.equal(row.kjor, String(v.final_price).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' kr án vsk');
      if (v.discount_source === 'tier' && v.discount_pct > 0 || v.discount_source === 'flat') assert.equal(row.kjor, E.fmtPct(v.discount_pct) + ' % afsláttur');
    });
  });
});

test('hópur sem segir 0 % gengur framar sjálfvirkum afslætti (eins og í vélinni) og taflan segir það berum orðum', () => {
  const r = K.kjorLinur({ tier_name: 'Núll', ext_service_pct: 0, virkt: true }, 10, E);
  assert.deepEqual(P(lina(r, 'Yfirferð slökkvitækja')), { flokkur: 'Yfirferð slökkvitækja', teg: 'none', kjor: 'Listaverð', skyring: 'hópurinn gefur engan afslátt hér', heimild: 'Afsláttarhópur · Núll' });
  assert.equal(lina(r, 'Hleðsla slökkvitækja').kjor, '10 % afsláttur'); assert.equal(lina(r, 'Hleðsla slökkvitækja').heimild, 'Sjálfvirkur afsláttur');
});

test('HTML: heitin standa í texta (ekki í title), tilboðsverð og fyrirvari um fast verð með, ekkert óvarið', () => {
  const h = K.kjorHtml(K.kjorLinur(CENTER, 0, E), 3);
  ['Gildandi kjör', 'Yfirferð slökkvitækja', '2.600 kr án vsk', 'fast verð', '20 % afsláttur', 'Afsláttarhópur · Center Hotels', 'Tilboðsverð á 3 vörum', 'Fast verð gildir þegar það er lægra en listaverð vörunnar.'].forEach((s) => assert.ok(h.includes(s), 'vantar: ' + s));
  assert.ok(!/title="/.test(h), 'engin upplýsing aðeins í músarábendingu');
  assert.ok(K.kjorHtml(K.kjorLinur(null, 0, E), 0).includes('Engin tilboðsverð á stökum vörum.'));
  assert.ok(!K.kjorHtml(K.kjorLinur(null, 0, E), 0).includes('Fast verð gildir'), 'fyrirvarinn aðeins þegar fast verð er í töflunni');
  assert.ok(K.kjorHtml(K.kjorLinur({ tier_name: '<b>x</b>', ext_service_pct: 5, virkt: true }, 0, E), 0).includes('&lt;b&gt;x&lt;/b&gt;'), 'heiti hóps er varið');
});

test('tengingar: taflan í umgjörðinni, sama efni aldrei skrifað aftur, flísarnar með heitum, hausinn segir hvað ræður', () => {
  assert.match(P307, /'<div class="_afsl-kjor"><\/div>' \+/);
  assert.match(P307, /if \(el\.__afslHtml === html\) return;\s+\/\/ sama regla og hausinn/, 'engin endurteikningarlykkja (sbr. 18.09.2026: lykkja hér slökkti á peningavörn 271)');
  assert.match(P307, /if \(sel\.value && !tier\) return;/, 'engin röng tafla á meðan hóparnir hlaðast');
  assert.match(P296, /esc\(c\.stutt \|\| c\.label\) \+ ' ' \+ String\(Math\.round\(fv\)\)/, 'flísar bera heiti flokksins');
  assert.match(P413, /'afsláttarhópur ræður kjörunum'/); assert.match(P413, /'engin sérkjör skráð'/);
  assert.ok(!/<small>% sjálfvirkur afsláttur<\/small>/.test(P413), 'hausinn segir ekki lengur alltaf „N % sjálfvirkur afsláttur"');
  assert.match(P413, /r\('\._afsl-kjor', 'grid-column:1 \/ -1!important/);
  assert.match(P413, /r\(HOP \+ ' \._ahop-chips', 'display:none!important'\)/, 'ómerktu flísarnar hverfa líka í Brunastáli');
  assert.match(P413, /grid-column:3!important;grid-row:4!important;/, 'spjöldin færðust niður um tvær raðir (taflan og kaflaheitið)');
});
