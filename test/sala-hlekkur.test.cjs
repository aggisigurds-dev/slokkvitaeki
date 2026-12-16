// Próf: #sale/<num> opnar söluna líka þegar sprettigluggavörnin stöðvar nýjan glugga (16.12.2026, verk e75441a1).
// VSK-yfirlit Brunahólfs tengir nú á reikninginn sjálfan; slíkur hlekkur opnast án smells.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('sprettigluggi stöðvaður → salan opnast inni í appinu (SaleEditor.openByNum)', async () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'js/patches/235-deeplink-subroutes.js'), 'utf8').replace(/\r\n/g, '\n');
  const i = src.indexOf("  SubRoutes.register('sale', {");
  const j = src.indexOf("\n  // Verkbeiðni", i);
  assert.ok(i > 0 && j > i);
  const opnad = [], vidvorun = [];
  let route = null;
  const window = { open: () => null, DB: { sb: {} }, SalaInvoice: { renderFromSale() {} }, SaleEditor: { openByNum: (n) => opnad.push(n) } };
  vm.runInNewContext(src.slice(i, j), { SubRoutes: { register: (n, r) => { route = r; }, apply() {} }, window, DB: window.DB, SalaInvoice: window.SalaInvoice, SaleEditor: window.SaleEditor, alert: (t) => vidvorun.push(t), setTimeout() {} });
  await route.open(' R-000901 ');
  assert.deepEqual(opnad, ['R-000901']);
  assert.equal(vidvorun.length, 0);
});
