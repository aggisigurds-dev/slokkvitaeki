/* Brunakerfis-skoðunarreikningurinn (patch 150) les sama verðlista og skýrslan og tilboðið (273 priceItems).
 *   node --test test/bk-verdskra-form.test.cjs
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const KODI = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '150-brunakerfi-pricelist.js'), 'utf8');

function hlada(BrunakerfiSkyrsla) {
  const window = { BrunakerfiSkyrsla };
  vm.runInNewContext(KODI, { window, console: { log() {} }, Set, Array, String, Number, Math, Date });
  return window.BrunakerfiPriceForm;
}

const LISTI = [
  { name: 'Skoðun á handboðum', price: 1500, teg: 'thjonusta' },
  { name: 'Akstur', price: 3000, teg: 'thjonusta' },
  { name: 'Reykskynjari (vara)', price: 9000, teg: 'vara' },
  { name: '   ', price: 1, teg: 'thjonusta' }
];

test('línurnar koma úr sameiginlega verðlistanum, þjónusta og vörur hvor í sínum hópi', () => {
  const l = hlada({ priceItems: () => LISTI }).linur();
  assert.deepStrictEqual(Array.from(l, x => [x.group, x.name, x.price, x.qty]), [
    ['Brunaviðvörunarkerfi — Skoðun', 'Skoðun á handboðum', 1500, 0],
    ['Brunaviðvörunarkerfi — Skoðun', 'Akstur', 3000, 0],
    ['Brunaviðvörunarkerfi — Vörur', 'Reykskynjari (vara)', 9000, 0]
  ]);
});

test('vistað magn og verð halda sér, og liður sem listinn ber ekki lengur fellur ekki af', () => {
  const vistad = [
    { group: 'Brunaviðvörunarkerfi — Skoðun', name: 'Skoðun á handboðum', qty: 4, price: 1210 },
    { group: 'Brunaviðvörunarkerfi — Skoðun', name: 'Skoðun á rakapéttum handboðum', qty: 2, price: 1480 }
  ];
  const l = hlada({ priceItems: () => LISTI }).linur(vistad);
  const m = new Map(l.map(x => [x.name, x]));
  assert.strictEqual(m.get('Skoðun á handboðum').qty, 4);
  assert.strictEqual(m.get('Skoðun á handboðum').price, 1210);
  assert.strictEqual(m.get('Skoðun á rakapéttum handboðum').qty, 2);
  assert.strictEqual(m.get('Skoðun á rakapéttum handboðum').price, 1480);
  // sami hópur stendur samfellt, svo fyrirsögnin prentast aðeins einu sinni
  const hopar = l.map(x => x.group);
  assert.strictEqual(hopar.filter((g, i) => g !== hopar[i - 1]).length, new Set(hopar).size);
  const summa = l.reduce((a, x) => a + x.qty * x.price, 0);
  assert.strictEqual(summa, 4 * 1210 + 2 * 1480);
});

test('sama heiti tvisvar í verðlistanum tvítelur ekki vistað magn', () => {
  const l = hlada({ priceItems: () => [LISTI[0], LISTI[0]] }).linur([{ name: 'Skoðun á handboðum', qty: 3, price: 1500 }]);
  assert.strictEqual(l.reduce((a, x) => a + x.qty, 0), 3);
});

test('án patch 273 (eða með tóman lista) stendur varalistinn', () => {
  for (const BK of [undefined, { priceItems: () => [] }, { priceItems: () => { throw new Error('x'); } }]) {
    const f = hlada(BK);
    assert.strictEqual(f.linur().length, f.PRICELIST[0].items.length);
  }
});
