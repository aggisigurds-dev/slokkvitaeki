// Próf: bakk í öppunum þegar iframe-síða er opin (Öpp-villa 3, 16.12.2026).
//   node --test test/opp-bakk-rammi.test.cjs
// Mælt í símahermi á lifandi appinu: sýnin undir iframe-ramma heldur .active, og 348 skrifaði hana yfir #f-<lykill>
// innan sekúndu — iframe-síðan fékk enga bakk-færslu.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const K348 = fs.readFileSync(path.join(__dirname, '..', 'js/patches/348-view-hash-sync.js'), 'utf8');

function hlada({ hash, rammi, syn = 'sala' }) {
  const hlustarar = {};
  const skrif = [];
  const leit = [];
  const location = { hash };
  const w = { console, Date, setTimeout: (f) => { leit.push(f); return 1; }, setInterval: () => 1, location };
  w.window = w;
  w.addEventListener = (ev, f) => { (hlustarar[ev] = hlustarar[ev] || []).push(f); };
  w.history = { replaceState: (a, b, u) => { skrif.push(u); location.hash = u; } };
  w.MutationObserver = function () { this.observe = () => {}; };
  w.document = {
    readyState: 'complete', body: {},
    querySelector: (s) => (s === '.view.active' ? { id: 'view-' + syn } : null),
    getElementById: (id) => (id === '_app-frame' && rammi ? { style: { display: rammi } } : null),
  };
  vm.runInNewContext(K348, w);
  const kveikja = (ev) => (hlustarar[ev] || []).forEach((f) => f({}));
  return { sync: w.ViewHashSync.sync, skrif, location, leit, kveikja };
}

test('348: meðan iframe-ramminn sést á 261 slóðina — #f-<lykill> stendur', () => {
  const s = hlada({ hash: '#f-br-maeting', rammi: 'block' });
  s.kveikja('pointerdown'); s.sync();
  assert.deepStrictEqual(s.skrif, []);
  assert.strictEqual(s.location.hash, '#f-br-maeting');
});

test('348: falinn rammi → slóðin leiðrétt á virku sýnina eins og áður', () => {
  const s = hlada({ hash: '#f-br-maeting', rammi: 'none', syn: 'vasinn' });
  s.kveikja('pointerdown'); s.sync();
  assert.deepStrictEqual(s.skrif, ['#vasinn']);
});

test('348: utan appa (enginn rammi) er hegðunin óbreytt', () => {
  const s = hlada({ hash: '#sala', rammi: null, syn: 'opp' });
  s.kveikja('pointerdown'); s.sync();
  assert.deepStrictEqual(s.skrif, ['#opp']);
});

test('348: popstate þaggar — hashchange kemur á eftir og rammann er enn ekki búið að opna', () => {
  const s = hlada({ hash: '#f-br-krofur', rammi: 'none', syn: 'arsskodun' });
  s.kveikja('pointerdown'); s.kveikja('popstate'); s.sync();
  assert.deepStrictEqual(s.skrif, []);
});

test('348: endurhleðsla á #f-<lykill> leitar ekki að sýn sem er ekki til', () => {
  const s = hlada({ hash: '#f-br-krofur', rammi: null });
  assert.strictEqual(s.leit.length, 0, 'restoreLateView á ekki að byrja fyrir iframe-slóð');
});
