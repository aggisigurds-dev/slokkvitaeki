// Byrjunargjald á hvert leigt slökkvitæki (pos.js) — hrein föll, tilbúin gögn.
const { test } = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const les = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const pos = les('js/pos.js');
const kafli = pos.slice(pos.indexOf('  var LEIGA_RX'), pos.indexOf('  function leigaHTML('));
const LEIGA = 'Leiga — Léttvatn/froðuvatnstæki 6 L, á dag', CO2L = 'Leiga — Kolsýrutæki CO₂ 5 kg, á dag', GJALD = 'Leiga — byrjunargjald';
const hlada = (lines, products) => { const c = { state: { lines, products: products || [{ id: 9, nafn: GJALD, verd_an_vsk: 4024.19, vsk_prosenta: 24 }] }, window: {} }; vm.runInNewContext(kafli, c); return c; };
const ny = (o = {}) => Object.assign({ type: 'product', desc: LEIGA, qty: 1, unit_price_ex_vat: 597, gjald: true }, o);
const gj = c => c.state.lines.find(c.erLeigugjald);

test('eitt tæki fær eitt gjald, 4.990 kr m. vsk', () => { const c = hlada([ny()]); c.samstillaLeigugjald(); assert.equal(gj(c).qty, 1); assert.equal(Math.round(gj(c).unit_price_ex_vat * 1.24), 4990); });
test('gjaldið fylgir tækjum, ekki dögum', () => {
  const c = hlada([ny()]), l = c.state.lines[0]; c.samstillaLeigugjald();
  c.leigaSetja(l, 'dagar', 10); c.samstillaLeigugjald(); assert.equal(l.qty, 10); assert.equal(gj(c).qty, 1);
  c.leigaSetja(l, 'taeki', 3); c.samstillaLeigugjald(); assert.equal(l.qty, 30); assert.equal(gj(c).qty, 3);
});
test('tvær leigutegundir leggjast saman í eitt gjald', () => { const c = hlada([ny(), ny({ desc: CO2L })]); c.leigaSetja(c.state.lines[0], 'taeki', 2); c.samstillaLeigugjald(); assert.equal(c.state.lines.filter(c.erLeigugjald).length, 1); assert.equal(gj(c).qty, 3); });
test('gjald sem er tekið út kemur ekki sjálft aftur', () => { const c = hlada([ny()]); c.samstillaLeigugjald(); c.leigugjaldTekidUt(gj(c)); c.state.lines = c.state.lines.filter(l => !c.erLeigugjald(l)); c.samstillaLeigugjald(); assert.equal(gj(c), undefined); });
test('leigan tekin út tekur gjaldið með', () => { const c = hlada([ny()]); c.samstillaLeigugjald(); c.state.lines.shift(); c.samstillaLeigugjald(); assert.equal(c.state.lines.length, 0); });
test('handbreytt magn á gjaldinu stendur þar til tækjum er breytt', () => { const c = hlada([ny()]); c.samstillaLeigugjald(); gj(c).qty = 5; c.samstillaLeigugjald(); assert.equal(gj(c).qty, 5); });
test('gömul drög breytast ekki við opnun, og tæki × dagar lesast úr heitinu', () => { const c = hlada([ny({ gjald: undefined, qty: 6, desc: LEIGA + ' · 2 tæki × 3 dagar' })]); c.samstillaLeigugjald(); assert.equal(gj(c), undefined); assert.deepEqual({ ...c.leiga(c.state.lines[0]) }, { taeki: 2, dagar: 3 }); assert.equal(c.leigaHeiti(c.state.lines[0]), LEIGA + ' · 2 tæki × 3 dagar'); });
test('vistað heiti segir tæki og daga', () => { const c = hlada([ny()]); assert.equal(c.leigaHeiti(c.state.lines[0]), LEIGA + ' · 1 tæki × 1 dagur'); });
test('vinnulyfta og CO₂-gjald eru ekki leigutæki', () => { const c = hlada([]); assert.equal(c.erLeiga({ desc: 'Leiga á vinnulyftu' }), false); assert.equal(c.erLeigugjald({ desc: 'CO₂ byrjunargjald' }), false); assert.equal(c.erLeiga({ desc: GJALD }), false); });
test('CO₂-rofinn (138) sér ekki leigugjaldið', () => { const rx = eval(/PRODUCT_NAME_RX = (\/.*\/i);/.exec(les('js/patches/138-byrjunargjald-toggle.js'))[1]); assert.equal(rx.test('CO₂ byrjunargjald'), true); assert.equal(rx.test(GJALD), false); });
test('heiti með línuafslætti les tæki og daga rétt til baka', () => { const c = hlada([]), l = ny({ qty: 6, desc: LEIGA + ' · 2 tæki × 3 dagar · −20% afsl.' }); assert.deepEqual([c.leiga(l).taeki, c.leiga(l).dagar], [2, 3]); assert.equal(l.desc, LEIGA + ' · −20% afsl.'); });
test('óþekkt skipting fer ekki á reikninginn', () => { const c = hlada([]), l = ny({ qty: 10 }); assert.equal(c.leigaHeiti(l), LEIGA); c.leigaSetja(l, 'taeki', 2); assert.equal(c.leigaHeiti(l), LEIGA + ' · 2 tæki × 1 dagur'); });
test('Tæki og Dagar endurteikna ekki körfuna á meðan slegið er', () => { const i = pos.indexOf("closest('.pos-leiga-i')"), b = pos.slice(i, pos.indexOf('// Per-line price + discount editing', i)); assert.ok(i > 0 && !/rerenderDynamic|setTimeout/.test(b)); });
