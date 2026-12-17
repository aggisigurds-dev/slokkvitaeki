// Próf: Söluborðið teiknar vörulistann upp á nýtt þegar „Sjá allar vörur og þjónustu" berst með app_settings EFTIR að
// vörurnar voru teiknaðar (16.12.2026). Keyrsla: node --test test/sala-synaallar.test.cjs
//
// AF HVERJU: hakið býr í Vidmot (472). Á tæki án skyndiminnis og með hraða vörusókn var teiknað með sjálfgefna gildinu
// (stjörnusían) og aldrei aftur — mælt: 4 vörur af 128 flísum vantaði á Sölu þar til síðan var endurhlaðin.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'pos.js'), 'utf8');

function el(extra) {
  return Object.assign({ innerHTML: '', textContent: '', style: {}, checked: false, getAttribute: () => null, classList: { contains: () => false } }, extra || {});
}

async function hlada() {
  const hlustarar = {};
  const stillingar = { allar: false };
  const elm = {
    'view-sala': el({ getAttribute: (n) => (n === 'data-pos-v3' ? '1' : null) }),
    'pos-services': el(), 'pos-products': el(), 'pos-showall': el(),
  };
  const document = {
    readyState: 'complete', head: el({ appendChild() {} }),
    getElementById: (id) => elm[id] || null, querySelector: () => null, querySelectorAll: () => [],
    createElement: () => el(), dispatchEvent() {},
    addEventListener: (n, f) => { (hlustarar[n] = hlustarar[n] || []).push(f); },
  };
  const vorur = [
    { id: 1, nafn: 'Forsíðuvara', flokkur: 'Slökkvitæki', verd_an_vsk: 1000, virkt: true, forsida: true },
    { id: 2, nafn: 'Aukavara', flokkur: 'Slökkvitæki', verd_an_vsk: 1000, virkt: true, forsida: false },
  ];
  const window = {
    document,
    DB: { sb: {} },
    VorurLesa: { heild: () => Promise.resolve(vorur), ogilda() {} },
    Vidmot: { lesa: (k, s) => (k === 'sala.allarVorur' ? stillingar.allar : s), flytja() { return false; }, setja() {} },
    addEventListener() {},
  };
  window.window = window;
  vm.runInNewContext(src, {
    window, document, DB: window.DB, VorurLesa: window.VorurLesa, Vidmot: window.Vidmot,
    CustomEvent: function (n, o) { this.type = n; this.detail = o && o.detail; },
    localStorage: { getItem: () => null, setItem() {} }, setInterval() {}, setTimeout() {}, console: { log() {}, warn() {} },
  }, { filename: 'pos.js' });
  const skjota = async (nafn, detail) => {
    (hlustarar[nafn] || []).forEach((f) => f({ detail }));
    for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
  };
  await skjota('view-shown', { name: 'sala' });   // vörurnar koma fyrst
  return { stillingar, skjota, flisar: () => elm['pos-products'].innerHTML };
}

test('stillingin berst eftir fyrstu teikningu: listinn er teiknaður upp á nýtt með öllum vörum', async () => {
  const h = await hlada();
  assert.ok(h.flisar().includes('Forsíðuvara'));
  assert.ok(!h.flisar().includes('Aukavara'), 'fyrir stillinguna gildir sjálfgefna stjörnusían');
  h.stillingar.allar = true;
  await h.skjota('vidmot-breytt', { lykill: 'sala.allarVorur', gildi: true, heima: false });
  assert.ok(h.flisar().includes('Aukavara'), 'allar vörur eiga að sjást þegar hakið er komið');
});

test('aðrar stillingar og eigið hak vekja enga aukateikningu', async () => {
  const h = await hlada();
  h.stillingar.allar = true;
  await h.skjota('vidmot-breytt', { lykill: 'sala.flokkur', gildi: 'x', heima: false });
  await h.skjota('vidmot-breytt', { lykill: 'sala.allarVorur', gildi: true, heima: true });   // change-hlustarinn teiknar sjálfur
  assert.ok(!h.flisar().includes('Aukavara'));
});
