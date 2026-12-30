// Sérverð-flipinn á prófíl rekstrarfélags (578): hver lína sýnir listaverð → afslátt hópsins → verð félagsins. Keyrsla:
//   node --test test/rekstrarfelag-serverd.test.cjs
//
// AF HVERJU: Agnar 16.12.2026 (Center Hótel): „þú þarft bara að gera sér flipa með sérverðum, gengur ekki að sjá ekki andskotans
// neitt". Prófíllinn sýndi aðeins prósentur og einn texta. Það sem má aldrei bila: (1) talan í töflunni er sú sem reikningavélin
// myndi reikna (sama DiscountEngine), (2) akstur og vinna bera aldrei hópafslátt, (3) brunakerfi fær sérflokk hópsins en
// vörur og varahlutir ekki, (4) texti úr gagnagrunni er alltaf escape-aður, (5) enginn hópur → sagt hreint út, ekki tóm tafla,
// (6) flipinn er tengdur í 175 og skriftan í index.html.
// Hópurinn hér er TILBÚINN — engin raunveruleg kjör viðskiptavinar eiga heima í opinberu repói.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ROT = path.join(__dirname, '..');
const les = (p) => fs.readFileSync(path.join(ROT, p), 'utf8');

function hlada() {
  const noop = () => {};
  const w = { console: { log: noop, warn: noop } };
  w.window = w; w.self = w;
  vm.createContext(w);
  vm.runInContext(les('js/discount-engine.js'), w, { filename: 'discount-engine.js' });
  vm.runInContext(les('js/patches/578-rekstrarfelag-serverd.js'), w, { filename: '578-rekstrarfelag-serverd.js' });
  w.DiscountEngine.setExtraCategories([
    { key: 'brunakerfi', label: 'Brunakerfisþjónusta', kw: 'brunakerf|viðvörunarkerf|vidvorunarkerf', sort: 1 },
    { key: 'akstur_vinna', label: 'Akstur og vinna', kw: 'akstur|vinna|rafvirkjavinn|tímavinn|timavinn|dagvinn|yfirvinn', sort: 9 },
  ]);
  return w;
}
const W = hlada(), S = W.RekfServerd, E = W.DiscountEngine;

const HOPUR = { id: 99, tier_name: 'Prófhópur', virkt: true, athugasemd: 'Greiðslufrestur 30 dagar <b>& meira</b>',
  ext_service_pct: '20.00', ext_refill_pct: '25.00', hose_service_pct: '35.00', detector_service_pct: '20.00',
  general_service_pct: '20.00', hardware_purchase_pct: '20.00', extra: { brunakerfi: { pct: 20, verd: null } } };
const VORUR = [
  { id: 1, nafn: '6L léttvatn yfirferð', flokkur: 'Þjónusta', verd_an_vsk: 4000, virkt: true },
  { id: 2, nafn: '6L léttvatn hleðsla', flokkur: 'Þjónusta', verd_an_vsk: 6000, virkt: true },
  { id: 3, nafn: 'Yfirferð Brunaslanga', flokkur: 'Þjónusta', verd_an_vsk: 2000, virkt: true },
  { id: 4, nafn: 'Akstur', flokkur: 'Vinna og akstur', verd_an_vsk: 3000, virkt: true },
  { id: 5, nafn: 'Óvirk vara', flokkur: 'Þjónusta', verd_an_vsk: 1000, virkt: false },
  { id: 6, nafn: 'Vara án verðs', flokkur: 'Þjónusta', verd_an_vsk: 0, virkt: true },
];
const BR = [
  { name: 'Samantekt og gerð skoðunarskýrslu', price: 10000, teg: 'thjonusta' },
  { name: 'Skoðun á bjöllum / sírenum', price: 1000, teg: 'thjonusta' },
  { name: 'Akstur', price: 3000, teg: 'thjonusta' },
  { name: 'Vinna rafvirkja', price: 14500, teg: 'thjonusta' },
  { name: 'Reykskynjari, nýr', price: 7000, teg: 'vara' },
];
const r = () => S.reikna({ tier: HOPUR, vorur: VORUR, brunakerfi: BR, E });
const finna = (res, n) => { for (const g of res.hopar) { const l = g.linur.find((x) => x.nafn === n); if (l) return l; } return null; };

test('verð í töflunni = það sem reikningavélin reiknar (yfirferð −20, hleðsla −25, slanga −35)', () => {
  const x = r();
  assert.equal(finna(x, '6L léttvatn yfirferð').verd, 3200);
  assert.equal(finna(x, '6L léttvatn hleðsla').verd, 4500);
  assert.equal(finna(x, 'Yfirferð Brunaslanga').verd, 1300);
  const eng = E.calculateLineItemPrice({}, { nafn: '6L léttvatn hleðsla', flokkur: 'Þjónusta' }, 6000, { tier: HOPUR });
  assert.equal(finna(x, '6L léttvatn hleðsla').verd, eng.final_price);
});

test('akstur fær engan hópafslátt og óvirkar vörur og línur án verðs eru ekki með', () => {
  const x = r();
  const ak = finna(x, 'Akstur');
  assert.equal(ak.verd, 3000);
  assert.equal(ak.pct, 0);
  assert.equal(finna(x, 'Óvirk vara'), null);
  assert.equal(finna(x, 'Vara án verðs'), null);
});

test('brunakerfi: sérflokkur hópsins á skoðunarlínur, ekki á akstur, vinnu né vörur — líka skýrslusamantekt', () => {
  const b = r().brunakerfi;
  assert.equal(b.pct, 20);
  const f = (n) => b.linur.find((l) => l.nafn === n);
  assert.equal(f('Samantekt og gerð skoðunarskýrslu').verd, 8000);
  assert.equal(f('Skoðun á bjöllum / sírenum').verd, 800);
  assert.equal(f('Akstur').verd, 3000);
  assert.equal(f('Vinna rafvirkja').verd, 14500);
  assert.equal(f('Reykskynjari, nýr'), undefined);
});

test('flokkayfirlit hópsins kemur með prósentum', () => {
  const x = r();
  const k = (key) => x.flokkar.find((f) => f.key === key);
  assert.equal(k('ext_refill').pct, 25);
  assert.equal(k('hose_service').pct, 35);
  assert.equal(k('brunakerfi').pct, 20);
});

test('sérflokkur kemur sem merki líka þegar DiscountEngine hefur ekki hlaðið sérflokkana (brunakerfi úr tier.extra)', () => {
  const E2 = hlada().DiscountEngine; // engir sérflokkar skráðir hér
  const w2 = vm.createContext({ console: { log() {}, warn() {} } });
  w2.window = w2; w2.self = w2;
  vm.runInContext(les('js/discount-engine.js'), w2);
  vm.runInContext(les('js/patches/578-rekstrarfelag-serverd.js'), w2);
  const x = w2.RekfServerd.reikna({ tier: HOPUR, vorur: [], brunakerfi: BR, E: w2.DiscountEngine });
  const b = x.flokkar.find((f) => f.key === 'brunakerfi');
  assert.ok(b);
  assert.equal(b.pct, 20);
  assert.equal(x.brunakerfi.linur.find((l) => l.nafn === 'Skoðun á bjöllum / sírenum').verd, 800);
  assert.ok(E2);
});

// 28.12.2026 (Agnar: „svo sé ekki bara endalaust langur listi“): engin lína sést fyrr en beðið er um svið, og þá aðeins það svið
test('línur eru lokaðar í byrjun og aðeins eitt svið opnast í einu', () => {
  const margar = [];
  for (let i = 0; i < 30; i++) margar.push({ id: 100 + i, nafn: 'Vara ' + i, flokkur: 'Slökkvitæki', verd_an_vsk: 1000 + i, virkt: true });
  const x = S.reikna({ tier: HOPUR, vorur: margar.concat(VORUR), brunakerfi: [], E });
  const h = S.html(x, { felag: 'X' });
  assert.match(h, /Sjá 30 línur/);
  assert.doesNotMatch(h, /<table/);
  const o = S.html(x, { felag: 'X', opid: 'slokk' });
  assert.match(o, /6L léttvatn hleðsla/);
  assert.doesNotMatch(o, /Vara 7</);
});

test('taflan þvingar display:table með sérhæfni sem slær `.view table{display:block!important}`', () => {
  assert.match(les('js/patches/578-rekstrarfelag-serverd.js'), /table\._rfsv_tbl\{display:table!important/);
});

test('enginn hópur: skýr skilaboð, ekki tóm tafla', () => {
  const h = S.html(S.reikna({ tier: null, vorur: VORUR, brunakerfi: BR, E }), { felag: 'X' });
  assert.match(h, /Enginn afsláttarhópur/);
  assert.doesNotMatch(h, /<table/);
});

test('texti úr grunni er escape-aður í HTML (athugasemd og heiti)', () => {
  const t = Object.assign({}, HOPUR, { tier_name: '<img src=x onerror=alert(1)>' });
  const h = S.html(S.reikna({ tier: t, vorur: [{ id: 9, nafn: '<script>x</script> yfirferð', flokkur: 'Þjónusta', verd_an_vsk: 1000, virkt: true }], brunakerfi: [], E }), { felag: '<b>F</b>' });
  assert.doesNotMatch(h, /<img src=x/);
  assert.doesNotMatch(h, /<script>x/);
  assert.doesNotMatch(h, /<b>F<\/b>/);
  assert.match(h, /&lt;b&gt;&amp; meira&lt;\/b&gt;/);
});

test('óvirkur hópur er sagður óvirkur og enginn afsláttur reiknaður', () => {
  const t = Object.assign({}, HOPUR, { virkt: false });
  const x = S.reikna({ tier: t, vorur: VORUR, brunakerfi: BR, E });
  const h = S.html(x, { felag: 'X' });
  assert.match(h, /óvirkur/);
  assert.equal(finna(x, '6L léttvatn yfirferð').verd, 4000);
});

test('verð eru sniðin með punkti sem þúsundaskilum', () => {
  const h = S.html(r(), { felag: 'X', opid: 'bruna' });
  assert.match(h, /14\.500/);
  assert.match(h, /−20 %/);
});

test('flipinn er tengdur: hnappur, CSS-fela, rauf og kall í 175 + skriftan í index.html', () => {
  const s175 = les('js/patches/175-rekstrarfelog.js');
  assert.match(s175, /data-rft="serverd"/);
  assert.match(s175, /\[data-rftab\]:not\(\[data-rftab="serverd"\]\) \._rf_tab_serverd\{display:none!important\}/);
  assert.match(s175, /_rf_serverd_slot/);
  assert.match(s175, /RekfServerd\.opna\(card,name\)/);
  assert.match(les('index.html'), /js\/patches\/578-rekstrarfelag-serverd\.js\?v=/);
});
