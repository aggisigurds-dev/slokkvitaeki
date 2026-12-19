'use strict';
// Þjónustuverkstæði / „í vinnslu" (476): vistuð drög mega ekki halda félagi í vinnslu þegar árið er lokað MEÐ reikningi.
// Agnar 19.12.2026: „ef við erum búin að klára heimsókn og senda reikning, þá á það að detta úr Þjónustuverkstæði".
// Verkstæðið (tæki hjá okkur) og drög á félagi án reiknings halda áfram að halda því í vinnslu.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '476-i-vinnslu-kjarni.js'), 'utf8');
const AR = 2026;

function load(arsMap, drog) {
  // Samhengið ER window: skriftan nefnir AppSettings/ArsWorkflow/SavedReports bert, svo þau verða að vera global.
  const win = {
    AppSettings: { path: (k) => (k === 'arsskodun_customers' ? arsMap : null) },
    ArsWorkflow: { curYear: AR },
    SavedReports: { has: (id) => drog.has(String(id)) },
    addEventListener() {},
    document: { getElementById: () => null },
    console: { log() {}, warn() {} },
    setTimeout() {},
  };
  win.window = win;
  vm.createContext(win);
  vm.runInContext(SRC, win);
  return win.IVinnslu;
}
// Fylkið kemur úr vm-samhengi (annað Array-prótótýpa) — afrita í heimafylki svo deepStrictEqual beri saman gildin.
const lyklar = (iv, id) => Array.from(iv.astaedur(id), (x) => x.lykill);

test('drög + lokið ár + reikningsskref grænt → ekki í vinnslu', () => {
  const iv = load({ 165: { last_year_inspected: AR, field_inspected_year: 0, steps_2026: { uttekt: true, skyrsla: true, send: true, reikningur: true } } }, new Set(['165']));
  assert.deepStrictEqual(lyklar(iv, 165), []);
  assert.strictEqual(iv.er(165), false);
});

test('drög + lokið ár en ENGINN reikningur → heldur áfram í vinnslu', () => {
  const iv = load({ 7: { last_year_inspected: AR, steps_2026: { uttekt: true, skyrsla: true, send: true } } }, new Set(['7']));
  assert.deepStrictEqual(lyklar(iv, 7), ['drog']);
});

test('drög + árið ekki lokað (reikningur græn en lokaskref vantar) → heldur áfram í vinnslu', () => {
  const iv = load({ 8: { last_year_inspected: 0, field_inspected_year: AR, steps_2026: { uttekt: true, reikningur: true } } }, new Set(['8']));
  assert.deepStrictEqual(lyklar(iv, 8).sort(), ['drog', 'flagg']);
});

test('úttekt hafin án reiknings (flagg) → í vinnslu, óbreytt', () => {
  const iv = load({ 9: { last_year_inspected: 0, field_inspected_year: AR, steps_2026: { uttekt: true } } }, new Set());
  assert.deepStrictEqual(lyklar(iv, 9), ['flagg']);
});

test('lokið ár með reikningi og engin drög → ekki í vinnslu (óbreytt)', () => {
  const iv = load({ 10: { last_year_inspected: AR, steps_2026: { reikningur: true } } }, new Set());
  assert.strictEqual(iv.er(10), false);
});
