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

// 16.12.2026: beinar hleðslur lentu oft á #sala án reiknings. Innskráningarathugunin tefur gagnagrunninn og
// ræsingar-lendingin switchView('sala') skrifaði á meðan yfir #sale/<num>.
const les = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('218: ræsingar-lending skrifar ekki yfir #sale/<num>; eftir snertingu fylgir slóðin sýninni', () => {
  const hlustarar = {};
  const location = { hash: '#sale/R-000901' };
  const history = { replaceState: (s, t, u) => { location.hash = u; } };
  const App = { switchView() {} };
  const window = { App, addEventListener: (n, f) => { (hlustarar[n] = hlustarar[n] || []).push(f); } };
  const document = { readyState: 'complete', getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} };
  vm.runInNewContext(les('js/patches/218-url-routing.js'), { window, App, location, history, document, setTimeout() {}, console: { log() {} } });
  App.switchView('sala');
  assert.equal(location.hash, '#sale/R-000901');
  hlustarar.mousedown.forEach((f) => f());
  App.switchView('vorur');
  assert.equal(location.hash, '#vorur');
});

test('235: gagnagrunnurinn kemur seint og slóðin er þá farin í #sala — salan opnast samt', async () => {
  const bid = [], opnad = [];
  let nu = 0;
  const location = { hash: '#sale/R-000901' };
  const history = { replaceState: (s, t, u) => { location.hash = u; } };
  const DB = {};
  const window = { DB, open: () => null, addEventListener() {}, SalaInvoice: { renderFromSale() {} }, SaleEditor: { openByNum: (n) => opnad.push(n) } };
  const document = { readyState: 'complete', querySelector: () => null, addEventListener() {} };
  vm.runInNewContext(les('js/patches/235-deeplink-subroutes.js'), {
    window, document, location, history, DB, SalaInvoice: window.SalaInvoice, SaleEditor: window.SaleEditor,
    setTimeout: (f, ms) => bid.push({ t: nu + (ms || 0), f }), console: { log() {}, warn() {} }, alert() {},
  });
  // Gerviklukka: tímamælar keyra í tímaröð, svo 0 ms endurritun slóðarinnar klárast á undan 250 ms tilrauninni.
  const keyraTil = async (t) => {
    for (;;) {
      await new Promise((r) => setImmediate(r));
      bid.sort((a, b) => a.t - b.t);
      if (!bid.length || bid[0].t > t) break;
      const x = bid.shift(); nu = x.t; x.f();
    }
    nu = t;
  };
  await keyraTil(600);                        // DB.sb er ekki til enn
  location.hash = '#sala';                    // eitthvað annað skrifar yfir slóðina
  DB.sb = {};
  await keyraTil(2000);
  assert.deepEqual(opnad, ['R-000901']);
});
