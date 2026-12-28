// „Gleymst að rukka?“ á Þjónustuborðinu nær til brunakerfa (24.12.2026, verk 96437b1b).
//   node --test test/gleymt-brunakerfi.test.cjs
// AF HVERJU: brunakerfisskýrslur komust aldrei á listann og tvær biðu órukkaðar í sjö mánuði. Það sem má aldrei bila:
// órukkuð skýrsla sést eftir 30 daga, og rukkuð skýrsla sést ALDREI (annars yrði rukkað tvisvar). Gögnin eru TILBÚIN.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '368-thjonustubord5.js'), 'utf8').replace(/\r\n/g, '\n');
const i = SRC.indexOf('  function brunaAnReiknings('), j = SRC.indexOf('\n  }\n', i);
const regla = vm.runInNewContext('(' + SRC.slice(i, j + 4) + ')', { Date, Number, Math, String, Map, Set, isFinite, Object });

const NU = Date.parse('2026-12-24'), SK = { id: 1, fyrirtaeki_id: 10, year: 2026, doc_date: '2026-05-01', created_at: '2026-06-08', nafn: 'Aðili A' };
const SALA = { id: 5, num: 'R-1', status: 'final', samtals: 1000, created_at: '2026-05-20T10:00:00Z', customer_id: 10, is_credit: false, bruna: true };
const DOC = { id: 9, fyrirtaeki_id: 10, year: 2026, doc_date: '2026-05-20', invoice_number: 'R-9', bruna: true };
const keyra = (g = {}, sk = SK) => regla({ skyrslur: [sk], por: [], solur: [], kredit: [], reikningar: [], ...g }, NU);
const n = (g, sk) => keyra(g, sk).length;

test('skýrsla án reiknings sést eftir 30 daga, elst fyrst, með dagafjölda', () => {
  const r = keyra(); assert.equal(r.length, 1); assert.equal(r[0].dagar, 237);
  assert.equal(n({}, { ...SK, doc_date: '2026-12-01' }), 0, 'yngri en 30 daga bíður');
  assert.equal(n({}, { ...SK, doc_date: '2026-11-24' }), 1, 'nákvæmlega 30 dagar');
});

test('rukkuð skýrsla sést aldrei: sala, reikningsskjal eða par', () => {
  assert.equal(n({ solur: [SALA] }), 0); assert.equal(n({ reikningar: [DOC] }), 0);
  assert.equal(n({ reikningar: [{ ...DOC, doc_date: null }] }), 0, 'reikning vantar dagsetningu: árið ræður');
  const langt = { ...SALA, created_at: '2026-12-23T10:00:00Z', customer_id: 77, bruna: false };
  assert.equal(n({ solur: [langt] }), 1); assert.equal(n({ solur: [langt], por: [{ report_doc_id: 1, solur_id: 5, invoice_doc_id: null }] }), 0, 'par gildir óháð degi og stað');
  assert.equal(n({ reikningar: [{ ...DOC, fyrirtaeki_id: 77 }], por: [{ report_doc_id: 1, solur_id: null, invoice_doc_id: 9 }] }), 0);
});

test('reikningur annarrar skoðunar, annars staðar eða annarrar þjónustu telur ekki', () => {
  assert.equal(n({ solur: [{ ...SALA, created_at: '2026-10-05T10:00:00Z' }] }), 1, 'haustreikningur borgar ekki maískoðun');
  assert.equal(n({ solur: [{ ...SALA, customer_id: 11 }] }), 1); assert.equal(n({ solur: [{ ...SALA, bruna: false }] }), 1);
});

test('bakfært, kreditfært og drög eru ekki reikningur', () => {
  assert.equal(n({ solur: [{ ...SALA, status: 'void' }] }), 1);
  assert.equal(n({ solur: [SALA], kredit: [{ credit_of: 5, samtals: -1000, status: 'final' }] }), 1);
  assert.equal(n({ solur: [SALA], kredit: [{ credit_of: 5, samtals: -200, status: 'final' }] }), 0, 'hlutakredit: enn rukkað');
  assert.equal(n({ solur: [{ ...SALA, status: 'void' }], reikningar: [{ ...DOC, invoice_number: 'R-1' }] }), 1, 'skjal bakfærðrar sölu');
  const d = keyra({ solur: [{ ...SALA, status: 'drog' }] }); assert.equal(d.length, 1); assert.equal(d[0].drog, 'R-1');
});

test('skýrsla án staðar sést líka, og bilun er sögð en ekki sýnd sem 0', () => {
  assert.equal(n({}, { ...SK, fyrirtaeki_id: null }), 1);
  assert.match(SRC, /brunaVilla \? '<p class="err">Náði ekki í brunakerfi án reiknings/);
  assert.match(SRC, /brunaVilla \? 'brunakerfi ómæld · '/);
});
