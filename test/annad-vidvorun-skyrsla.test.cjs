// Viðvörunin „Úttektartexta („Annað“) vantar" á skýrslutakkanum segir satt (24.12.2026, verk 00ac7e87).
// Keyrsla: node --test test/annad-vidvorun-skyrsla.test.cjs. Gervigögn eingöngu, ekkert fer á netið.
//
// Áður: 129 leitaði að #_ctc-notes-ta INNI í #_ctc-section, en reiturinn býr í systkininu #_ctc-notes. Hann fannst aldrei, svo
// viðvörunin kom alltaf, líka þegar textinn var skrifaður. Skýrslan (168) les `notes` úr ferðinni (slokk_trip_<co>).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const les = (f) => fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', f), 'utf8').replace(/\r\n/g, '\n');
const sneid = (s, fra, til) => { const i = s.indexOf(fra), j = s.indexOf(til, i + fra.length); assert.ok(i >= 0 && j > i, 'fann ekki ' + fra); return s.slice(i, j); };
const k129 = les('129-company-total-cost.js'), k168 = les('168-company-inspection-report.js');
const TITILL = 'Úttektartexta („Annað“) vantar';

// Lítið DOM-tré: aðeins #id-leit niður á við, eins og querySelector á staki.
const stak = (id, born, value) => ({ id, born: born || [], value: value || '',
  querySelector(s) { for (const b of this.born) { if ('#' + b.id === s) return b; const d = b.querySelector(s); if (d) return d; } return null; } });

// Smellurinn sjálfur úr 129 (viðvarnakaflinn, óbreyttur) keyrður á hermdum prófíl.
async function smella(ferd, iReit, taeki = 2) {
  const geymsla = new Map(ferd ? [['slokk_trip_7', JSON.stringify(ferd)]] : []);
  const localStorage = { getItem: (k) => (geymsla.has(k) ? geymsla.get(k) : null), setItem: (k, v) => geymsla.set(k, String(v)) };
  const section = stak('_ctc-section', [stak('_ctc-skodun'), stak('_ctc-manudur'), stak('_ctc-dags'), stak('_ctc-skyrsla')]);
  const reitur = stak('_ctc-notes-ta', [], iReit), main = stak('companies-main', [stak('_ctc-slot', [stak('_ctc-notes', [reitur, stak('_ctc-athskyrsla')]), section])]);
  let vv = null;
  const win = { Vidvaranir: { spyrja: async (_k, l) => { vv = l; return false; } }, VisitWorkflowBord: { syndUndirritun: () => 'Agnar Sigurðsson' } };
  const ctx = Object.assign({ window: win, localStorage, section, coId: 7, units: { length: taeki }, activeUnits: 2, todayDDMM: '24/12', skyrsluBtn: { disabled: false },
    skodunInp: { value: 'Hákon' }, manudurInp: { value: 'Desember' }, dagsInp: { value: '' },
    document: { getElementById: (id) => main.querySelector('#' + id), querySelector: (s) => main.querySelector(s) } }, win);
  vm.createContext(ctx);
  const ferdafoll = sneid(k129, 'function tripStateKey(coId)', 'function saveTripState(');
  const smellur = sneid(k129, "skyrsluBtn.addEventListener('click', async () => {", '// tvísmellur opnar skýrsluna ekki tvisvar').replace("skyrsluBtn.addEventListener('click', ", '');
  await vm.runInContext(ferdafoll + '\n(' + smellur + '})()', ctx);
  assert.ok(vv, 'viðvaranirnar voru metnar');
  // það sem 168 prentar undir „Annað" úr sömu geymslu
  vm.runInContext(sneid(k168, 'function loadTripState(coId) {', '\n  }\n') + '\n  }\nvar trip = loadTripState(coId);\n' + sneid(k168, "let annad = (trip.notes || '').trim();", '\n').replace('let ', 'var '), ctx);
  return { vv, annad: ctx.annad, vidvorun: vv.find((x) => x.t === TITILL) || null, reitur };
}

test('forsendan: textareiturinn er í #_ctc-notes, ekki í #_ctc-section', () => {
  assert.match(sneid(k129, 'notesBox.innerHTML =', "let section = main.querySelector('#_ctc-section');"), /<textarea id="_ctc-notes-ta"/);
  assert.strictEqual(k129.split('id="_ctc-notes-ta"').length, 2, 'aðeins einn slíkur reitur í 129');
  assert.match(k129, /notesBox\.id = '_ctc-notes';/);
});

test('texti skrifaður → engin viðvörun, og skýrslan prentar hann', async () => {
  const r = await smella({ notes: 'Öll 4 slökkvitæki yfirfarin og vottuð í lagi.' }, 'Öll 4 slökkvitæki yfirfarin og vottuð í lagi.');
  assert.strictEqual(r.annad, 'Öll 4 slökkvitæki yfirfarin og vottuð í lagi.');
  assert.strictEqual(r.vidvorun, null, 'fölsk viðvörun: ' + r.vv.map((x) => x.t).join(' | '));
  assert.strictEqual(r.vv.length, 0, 'ekkert annað vantar í þessari ferð');
});

test('texta vantar í alvöru → viðvörun kemur áfram, og ramminn fer á reitinn sjálfan', async () => {
  for (const [heiti, ferd] of [['engin ferð', null], ['ekkert skrifað', {}], ['tómt', { notes: '' }], ['aðeins bil', { notes: '  \n ' }], ['null eftir hreinsun', { notes: null }]]) {
    const r = await smella(ferd, '');
    assert.strictEqual(r.annad, '', heiti + ': skýrslan sýnir „—“');
    assert.ok(r.vidvorun, heiti + ': viðvörun vantar');
    assert.strictEqual(r.vidvorun.el(), r.reitur, heiti + ': „Laga fyrst“ á að finna reitinn');
  }
});

test('texti í reitnum sem komst ekki í ferðina → varað við, því skýrslan prentar hann ekki', async () => {
  const r = await smella({ undirritun: 'Brynjar' }, 'Óvistaður texti');
  assert.strictEqual(r.annad, '');
  assert.ok(r.vidvorun);
});

test('tæki merkt „Sleppa“ → sagt frá muninum á skýrslu og reikningi, en ekkert læst', async () => {
  const T = 'Öll 2 slökkvitæki yfirfarin og vottuð í lagi.';
  const eitt = await smella({ notes: T }, T, 3), fleiri = await smella({ notes: T }, T, 5);
  assert.strictEqual(eitt.vv.map((x) => x.t).join('|'), 'Eitt tæki er merkt „Sleppa“');
  assert.strictEqual(fleiri.vv.map((x) => x.t).join('|'), '3 tæki eru merkt „Sleppa“');
  assert.match(eitt.vv[0].nanar, /ekki á reikningnum en teljast með í skýrslunni/);
});
