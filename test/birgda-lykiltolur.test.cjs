// Próf: lykiltölur efst í Birgðum (verk 0796545f, 16.12.2026) — reikningurinn í 573 á tilbúnum vörum.
//   node --test test/birgda-lykiltolur.test.cjs
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const window = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'js/patches/573-birgda-lykiltolur.js'), 'utf8'), { window });
const L = window.BirgdaLykiltolur;

const NU = Date.parse('2026-12-31T00:00:00Z');
const V = (o) => ({ uppruni: 'vorur', kvAaetlun: null, sidast: null, ...o });
const ITEMS = [
  V({ magn: 10, verd_an_vsk: 100, sv: 150, sidast: '2026-12-01' }),                    // selst
  V({ magn: 2, verd_an_vsk: 500, sv: 400, kvAaetlun: 'meðaltal', sidast: '2026-06-01' }),  // giskað yfir söluverði, bundið
  V({ magn: 4, verd_an_vsk: null, sv: 50 }),                                            // án kaupverðs, aldrei selt
  V({ magn: -3, verd_an_vsk: 10, sv: 20 }),                                             // neikvætt: ekkert virði
  V({ magn: null, verd_an_vsk: 10, sv: 20 }),                                           // ótalið
  { uppruni: 'birgdir', magn: 100, verd_an_vsk: 999 },                                  // verkstæði ekki með
];

test('lagervirði, álagning án giskaðra verða, án kaupverðs og bundið fé', () => {
  const r = L.reikna(ITEMS, NU);
  assert.equal(r.aLager, 3);
  assert.equal(r.virdiKv, 10 * 100 + 2 * 500);
  assert.equal(r.virdiGisk, 1000);
  assert.equal(r.nGisk, 1);
  assert.equal(r.virdiSv, 1500 + 800 + 200);
  assert.equal(r.alagning, 0.5, 'aðeins staðfest/handskráð kaupverð');
  assert.equal(r.nAlagning, 1);
  assert.equal(r.anKv, 1); assert.equal(r.anKvSv, 200);
  assert.equal(r.giskHaerra, 1);
  assert.equal(r.bundid, 2); assert.equal(r.bundidVirdi, 1000); assert.equal(r.bundidAnKv, 1);
  assert.equal(r.neikvaed, 1); assert.equal(r.otaldar, 1);
});

test('síurnar á bak við reitina passa við tölurnar', () => {
  const r = L.reikna(ITEMS, NU);
  for (const [lykill, n] of [['bundid', r.bundid], ['ankv', r.anKv], ['giskhaerra', r.giskHaerra]]) {
    assert.equal(ITEMS.filter((i) => L.passar(i, lykill, NU)).length, n, lykill);
  }
});

test('náist salan ekki er bundið fé sagt ómælt, ekki 0', () => {
  const h = L.html(L.reikna(ITEMS, NU), '', true);
  assert.match(h, /salan náðist ekki/);
  assert.doesNotMatch(h, /data-lyk="bundid"/);
});
