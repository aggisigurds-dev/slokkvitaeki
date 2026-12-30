// Bílstjóri, tækjahópar á spjaldtölvu (444): „Síðast farið“ og „Í vinnslu“ skrifast á STAÐINN sem spjaldið sýnir (30.12.2026).
// Keyrsla: node --test test/bilstjori-hopar-stadur.test.cjs
//
// AF HVERJU: felag() las kennitöluna úr haus spjaldsins og tók FYRSTA félagið sem bar hana. Hjá kennitölu með marga
// staði (rekstrarfélag) fór merkið þá á systurstað: arsskodun_customers[<rangt id>]. Nú ber spjaldið fyrirtaeki.id
// (219: data-bs-stadur) og kennitalan er aðeins varaleið þegar nákvæmlega einn staður ber hana.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const lesa = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8').replace(/\r\n/g, '\n');
const SRC444 = lesa('js/patches/444-bilstjori-taekjahopar.js');
const SRC219 = lesa('js/patches/219-bilstjori.js');

function veljaFelag() {
  const a = SRC444.indexOf('/* veljaFelag:byrjun */'), b = SRC444.indexOf('/* veljaFelag:endir */');
  assert.ok(a > 0 && b > a, '444 ber ekki lengur veljaFelag (merkin byrjun/endir vantar)');
  const ctx = {};
  vm.runInNewContext(SRC444.slice(a, b) + '\n;this.veljaFelag = veljaFelag;', ctx);
  return ctx.veljaFelag;
}

// Uppgerð gögn: ein kennitala á þremur stöðum og ein á einum.
const LISTI = [
  { id: 11, nafn: 'Prufufélag - Aðalgata', kennitala: '410101-0010', stadur_nr: 1 },
  { id: 12, nafn: 'Prufufélag - Hafnargata', kennitala: '410101-0010', stadur_nr: 2 },
  { id: 13, nafn: 'Prufufélag - Hafnargata (kjallari)', kennitala: '4101010010', stadur_nr: 3 },
  { id: 20, nafn: 'Stakt félag', kennitala: '420202-0020', stadur_nr: 1 },
  { id: 30, nafn: 'Án kennitölu', kennitala: null, stadur_nr: 4 },
];

test('staðurinn á spjaldinu ræður: þriðji staður á kennitölunni fær sitt eigið id, ekki þess fyrsta', () => {
  const f = veljaFelag();
  assert.equal(f(LISTI, '13', '410101-0010').id, 13);
  assert.equal(f(LISTI, 12, '410101-0010').id, 12);
  assert.equal(f(LISTI, '11', '').id, 11);
});

test('án auðkennis á spjaldinu: kennitala með marga staði skilar ENGU (gamla hegðunin skilaði fyrsta staðnum, id 11)', () => {
  const f = veljaFelag();
  assert.equal(f(LISTI, undefined, '410101-0010'), null);
  assert.equal(f(LISTI, '', '4101010010'), null);
});

test('án auðkennis á spjaldinu: kennitala með einn stað er ótvíræð', () => {
  const f = veljaFelag();
  assert.equal(f(LISTI, undefined, '420202-0020').id, 20);
  assert.equal(f(LISTI, null, '4202020020').id, 20);
});

test('auðkenni sem finnst ekki í listanum fellur EKKI yfir á kennitöluna', () => {
  const f = veljaFelag();
  assert.equal(f(LISTI, '999', '420202-0020'), null);
});

test('tóm eða ógild kennitala og tómur listi skila engu', () => {
  const f = veljaFelag();
  assert.equal(f(LISTI, undefined, ''), null);
  assert.equal(f(LISTI, undefined, '4101'), null);
  assert.equal(f(null, undefined, '420202-0020'), null);
  assert.equal(f([], '11', ''), null);
});

test('219 setur fyrirtaeki.id á spjaldið og 444 les það þaðan', () => {
  assert.match(SRC219, /sheet\.dataset\.bsStadur = String\(c\.id\);/);
  const a = SRC444.indexOf('function felag()'), b = SRC444.indexOf('function ars(c)');
  assert.ok(a > 0 && b > a);
  const felag = SRC444.slice(a, b);
  assert.match(felag, /veljaFelag\(/);
  assert.match(felag, /sheet\.dataset\.bsStadur/);
  assert.doesNotMatch(felag, /\.find\(/, 'felag() má ekki velja fyrsta félagið sem ber kennitöluna');
});
