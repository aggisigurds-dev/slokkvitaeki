// Póstnúmer úr heimilisfangi í eyðublaðinu (patch 14) verður að haga sér eins og sync_postnumer í grunninum:
// húsnúmer eða einingarnúmer er aldrei póstnúmer (28.12.2026).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '14-companies-openedit.js'), 'utf8');
const fall = src.match(/function pcFromAddr\(addr\) \{[\s\S]*?\n  \}\n/)[0];
const pc = new Function(fall + 'return pcFromAddr;')();

test('póstnúmer á eftir kommu eða á undan staðarheiti', () => {
  assert.equal(pc('Suðurlandsbraut 108, 105 Reykjavík'), '105');
  assert.equal(pc('Álfhella 9 221 Hafnarfjörður'), '221');
  assert.equal(pc('Síðumúli 25 108'), '108');
  assert.equal(pc('Skipholt 50b, 2. hæð, 105'), '105');
});

test('húsnúmer og einingarnúmer eru ekki póstnúmer', () => {
  assert.equal(pc('Hraunbær 121'), null);
  assert.equal(pc('Suðurlandsbraut 108 , Reykjavík'), null);
  assert.equal(pc('Gylfaflöt 16, bil 105, 112 Reykjavík'), '112');
  assert.equal(pc('Ármúli 13a íbúð 203'), null);
  assert.equal(pc(''), null);
});
