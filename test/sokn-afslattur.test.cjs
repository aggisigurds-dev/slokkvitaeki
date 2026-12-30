// Próf: afsláttur í afhendingarglugganum (121 Sókn), 29.12.2026.
// Keyrsla: node --test test/sokn-afslattur.test.cjs
// AF HVERJU: afsláttur úr Sölu sást aðeins neðst; hver lína sýndi 0 %. Tvær sölur fengu hann tvisvar (á línum og heild).
// Gögnin eru tilbúin.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '121-pickup-checkout.js'), 'utf8');
const win = { DB: { cache: { jobs: [] } } }; win.window = win;
vm.runInNewContext(SRC, { window: win, DB: win.DB, document: { querySelector() { return null; }, getElementById() { return null; }, addEventListener() {} },
  console: { log() {}, warn() {}, error() {} }, setTimeout() {}, clearTimeout() {} });
const P = win.PickupCheckout.pricing;
const L = (qty, u, d) => ({ desc: 'Vara', qty, unit_price_ex_vat: u, vsk_pct: 24, ...(d == null ? {} : { discount_pct: d }) });
const summa = l => Math.round(l.reduce((a, x) => a + P.linuTot(x), 0));

test('heildarprósenta færð á línur: sama samtala og áður', () => {
  const l = [L(22, 150), L(24, 150), L(2, 1000)];
  const brutto = summa(l), adur = brutto - Math.round(brutto * 0.22);
  P.dreifaAfsl(l, 22);
  assert.deepEqual(l.map(x => x.discount_pct), [22, 22, 22]);
  assert.equal(summa(l), adur);
});

test('lína sem bar þegar afslátt heldur honum þegar heildin færist á línur', () => {
  const l = [L(1, 1000, 10), L(1, 1000)];
  P.dreifaAfsl(l, 20);
  assert.deepEqual(l.map(x => x.discount_pct), [28, 20]);
});

test('sama prósenta slegin aftur á línu tvöfaldast ekki', () => {
  const l = [L(1, 1000), L(1, 1000)];
  P.dreifaAfsl(l, 22);
  l[0].discount_pct = 22;
  assert.equal(summa(l), Math.round(2480 * 0.78));
});

test('spurt aðeins þegar afsláttur er bæði á línum og heild', () => {
  assert.equal(P.tvofaldurAfsl([L(1, 1000, 22)], 0), '');
  assert.equal(P.tvofaldurAfsl([L(1, 1000)], 500), '');
  assert.equal(P.tvofaldurAfsl([L(0, 1000, 22)], 500), '', 'lína sem fer ekki út telst ekki');
  assert.match(P.tvofaldurAfsl([L(1, 1000, 22)], 500), /22 % á línum og aftur 500 kr af heildinni/);
});

test('glugginn: borði efst, sami texti á línum og viðbót, spurt fyrir afhendingu', () => {
  assert.match(SRC, /id="_pkc-afsl-bordi"/);
  assert.equal((SRC.match(/class="_pkc-ur"/g) || []).length, 2, 'sölulínur og viðbót merkja uppruna afsláttar');
  const smellur = SRC.slice(SRC.indexOf("querySelector('#_pkc-finalize').addEventListener"), SRC.indexOf('await finalizePickup('));
  assert.match(smellur, /tvofaldurAfsl\(/);
});

test('ný vara fylgir því sem sölulínurnar bera núna, ekki eldri prósentu', () => {
  assert.equal(P.nyVaraPct([L(1, 1000, 10)], 22), 10, 'lína færð úr 22 í 10: ný vara fær 10');
  assert.equal(P.nyVaraPct([L(1, 1000, 0), L(1, 1000, 0)], 22), 0);
  assert.equal(P.nyVaraPct([L(1, 1000, 5), L(1, 1000, 22)], 22), 22, 'ólíkar línur: það sem var dreift');
  assert.equal(P.samanPct(22, 10), 29.8, 'dreift tvisvar leggst saman');
});

test('krafa fór á meðan: afsláttur sölunnar tekinn af viðbótinni; verk án sölulína dreifir ekki', () => {
  const g = SRC.slice(SRC.indexOf('if (e && e.sendIKrofu)'), SRC.indexOf('athEftirKrofu(unitState, pickupExtras);'));
  assert.match(g, /ex\.discount_pct = m\.adur/);
  assert.match(g, /dreiftPct = 0/);
  assert.match(SRC, /if \(h && \(erSend\(\) \|\| saleLinur\.length\)\)/);
});
