// Kvittun fær aldrei kennitölu eða heimilisfang annars aðila (16.12.2026, K1).
// Keyrsla: node --test test/kvittun-sami-adili.test.cjs
//
// fyrirtaeki og vidskiptavinir hafa hvor sína númeraröð, svo uppfletting í vidskiptavinir eftir solur.customer_id
// skilar óskyldum aðila. Gervigögn: engin raunnöfn né raunkennitölur.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const les = (f) => fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', f), 'utf8');

function kvittun(sala, uppfletting, listi = []) {
  let html = '';
  const document = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, createElement: () => ({ style: {} }), head: { appendChild() {} }, body: { appendChild() {} } };
  const win = { document, Companies: { list: listi }, POS: { getState: () => null }, addEventListener() {}, location: { origin: 'https://gervi' } };
  win.window = win;
  const ctx = { window: win, document, Companies: win.Companies, POS: win.POS, location: win.location, console: { log() {}, warn() {}, error() {} }, setTimeout: () => 0, clearTimeout() {}, localStorage: { getItem: () => null, setItem() {} } };
  vm.createContext(ctx);
  vm.runInContext(les('10-sala-receipt-redesign.js'), ctx);
  const gluggi = { closed: false, document: { open() {}, close() {}, write(h) { html += h; } } };
  assert.strictEqual(win.SalaInvoice.renderFromSale(gluggi, sala, uppfletting), true);
  return html;
}
const SALA = { id: 1, num: 'R-009100', customer_id: 42, customer_nafn: 'Prufubúðin ehf.', customer_kt: '010101-0190', greitt_med: 'kort',
  created_at: '2026-12-01T10:00:00Z', samtals: 1240, linur: [{ desc: 'Yfirferð', qty: 1, unit_price_ex_vat: 1000, vsk_pct: 24 }] };
const ANNAR = { id: 42, nafn: 'Allt Annar Aðili', kennitala: '020202-0290', heimilisfang: 'Ókunnagata 9' };

test('færsla annars aðila (annað auðkennisrými) bætir engu á kvittunina', () => {
  const h = kvittun(SALA, ANNAR);
  assert.match(h, /010101-0190/);
  assert.doesNotMatch(h, /020202-0290/);
  assert.doesNotMatch(h, /Ókunnagata/);
});

test('sami aðili (sama kennitala): heimilisfangið fylgir', () => {
  const h = kvittun(SALA, { nafn: 'Prufubúðin ehf.', kennitala: '0101010190', heimilisfang: 'Prufugata 1' });
  assert.match(h, /Prufugata 1/);
});

test('greiðandi annar en staðurinn: kt sölunnar stendur og heimilisfang staðarins fylgir ekki', () => {
  const h = kvittun(SALA, { nafn: 'Staðurinn', kennitala: '020202-0290', heimilisfang: 'Staðargata 3' });
  assert.match(h, /010101-0190/);
  assert.doesNotMatch(h, /020202-0290|Staðargata/);
});

test('staðgreiðslusala (999999-9999) fær aldrei kennitölu eða heimilisfang annars', () => {
  const sala = Object.assign({}, SALA, { customer_nafn: 'Jón', customer_kt: '999999-9999', customer_id: null });
  const listi = [{ id: 7, nafn: 'Jónsson byggingar ehf.', kennitala: '030303-0390', heimilisfang: 'Byggingagata 2' }];
  const h = kvittun(sala, { nafn: 'Jón', kennitala: '020202-0290', heimilisfang: 'Ókunnagata 9' }, listi);
  assert.doesNotMatch(h, /020202-0290|Ókunnagata|030303-0390|Byggingagata|Jónsson/);
});

test('sala án kennitölu: færsla með nákvæmlega sama nafni fyllir hana, önnur ekki', () => {
  const sala = Object.assign({}, SALA, { customer_kt: null });
  const h = kvittun(sala, { nafn: 'Prufubúðin ehf.', kennitala: '010101-0190', heimilisfang: 'Prufugata 1' });
  assert.match(h, /010101-0190/);
  assert.match(h, /Prufugata 1/);
  assert.doesNotMatch(kvittun(sala, ANNAR), /020202-0290|Ókunnagata/);
});

test('121: kvittun eftir afhendingu flettir aðeins í fyrirtaeki — aldrei vidskiptavinir eftir auðkenni sölunnar', () => {
  const s = les('121-pickup-checkout.js');
  const k = s.slice(s.indexOf('async function doPrint()'), s.indexOf("querySelector('#_pkc-print-go').addEventListener"));
  assert.match(k, /from\('fyrirtaeki'\)[^;]*eq\('id', sale\.customer_id\)/);
  assert.doesNotMatch(k, /from\('vidskiptavinir'\)/);
});
