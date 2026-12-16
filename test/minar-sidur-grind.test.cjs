// Próf: grindin í „Mínar síður" (patch 302, verk 0731987b) — draga og teygja.
//   node --test test/minar-sidur-grind.test.cjs
//
// Það sem má aldrei bila: kubbar skarast aldrei, sá sem er færður fær staðinn sem honum var sleppt á, enginn kubbur
// hverfur, lesröðin (sími) fylgir hnitunum og síða án hnita heldur sinni röð.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const KODI = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '302-minar-sidur.js'), 'utf8');

function rada() {
  const w = { innerWidth: 1400 };
  const h = { window: w, document: { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null },
    location: { hash: '' }, setInterval() {}, setTimeout() {}, console: { log() {}, warn() {} } };
  vm.runInNewContext(KODI, h);
  return (kubbar, fyrstur) => JSON.parse(JSON.stringify(w.MinarSidur.rada(kubbar, fyrstur)));
}

const skarast = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
function engSkorun(k) {
  k.forEach((a, i) => k.slice(i + 1).forEach(b => assert.ok(!skarast(a, b), a.id + ' skarast við ' + b.id)));
  k.forEach(a => assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= 12, a.id + ' utan grindar'));
}
const stada = k => Object.fromEntries(k.map(a => [a.id, [a.x, a.y, a.w, a.h]]));
const sida = () => [
  { id: 'a', x: 0, y: 0, w: 6, h: 4 }, { id: 'b', x: 6, y: 0, w: 6, h: 4 }, { id: 'c', x: 0, y: 4, w: 12, h: 3 }
];

test('pökkuð síða breytist ekki', () => {
  const R = rada();
  assert.deepEqual(stada(R(sida())), stada(sida()));
});

test('breikka ýtir nágrannanum niður; enginn skarast', () => {
  const R = rada(), k = sida();
  k[0].w = 8;
  const ut = R(k, 'a');
  engSkorun(ut);
  assert.deepEqual(stada(ut).a, [0, 0, 8, 4]);
  assert.ok(stada(ut).b[1] >= 4, 'b víkur niður');
});

test('draga neðsta kubbinn efst: hinir víkja og lesröðin fylgir', () => {
  const R = rada(), k = sida();
  k[2].y = 0;
  const ut = R(k, 'c');
  engSkorun(ut);
  assert.equal(ut[0].id, 'c');
  assert.deepEqual(ut.map(x => x.id).sort(), ['a', 'b', 'c']);
});

test('skipta um sæti: draga efri niður fyrir þann neðri', () => {
  const R = rada();
  const k = [{ id: 'a', x: 0, y: 0, w: 6, h: 4 }, { id: 'b', x: 0, y: 4, w: 6, h: 4 }];
  k[0].y = 5;
  assert.deepEqual(stada(R(k, 'a')), { b: [0, 0, 6, 4], a: [0, 4, 6, 4] });
});

test('nýr kubbur án hnita fer neðst; laus kubbur flýtur upp; gildi utan marka klemmd', () => {
  const R = rada(), k = sida();
  k.push({ id: 'n', w: 6, h: 2 });
  assert.deepEqual(stada(R(k)).n, [0, 7, 6, 2]);
  assert.deepEqual(stada(R([{ id: 'a', x: 3, y: 9, w: 6, h: 2 }])).a, [3, 0, 6, 2]);
  const ut = R([{ id: 'a', x: 11, y: -3, w: 40, h: 0 }, { id: 'b', x: 9, y: 0, w: 1, h: 500 }]);
  engSkorun(ut);
  assert.equal(stada(ut).a[2], 12);
});

test('slembipróf: aldrei skörun og enginn týnist', () => {
  const R = rada();
  let fræ = 7;
  const tala = n => (fræ = (fræ * 48271) % 2147483647) % n;
  for (let t = 0; t < 300; t++) {
    const k = Array.from({ length: 2 + tala(8) }, (_, i) => ({ id: 'k' + i, x: tala(12), y: tala(20), w: 2 + tala(11), h: 1 + tala(8) }));
    const ut = R(k, 'k' + tala(k.length));
    engSkorun(ut);
    assert.equal(ut.length, k.length);
  }
});
