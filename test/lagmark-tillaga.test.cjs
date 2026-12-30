// Próf: lágmark söluvara (verk d2c4430b, 16.12.2026) — salan 30/90 daga og tillagan (574), og ★-reglan í 36.
//   node --test test/lagmark-tillaga.test.cjs
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const window = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'js/patches/574-lagmark-tillaga.js'), 'utf8'), { window });
const T = window.LagmarkTillaga;
const SRC = fs.readFileSync(path.join(__dirname, '..', 'js/patches/36-stock-management.js'), 'utf8');

const NU = Date.parse('2026-12-31T00:00:00Z');
const dags = (d) => new Date(NU - d * 864e5).toISOString();
const VORUR = [{ id: 1, nafn: 'Vara A', sala: true }, { id: 2, nafn: 'Vara B', sala: true }];

test('salan: product_id og nafn úr úttektarlínu (án forskeytis og afsláttar), kredit dregst frá, >90 d. ekki með', () => {
  const solur = [
    { created_at: dags(5), linur: [{ product_id: 1, qty: 3 }, { desc: 'Nýtt · Vara B · −20% afsl.', qty: '2' }, { desc: 'Hleðsla · Vara B', qty: 9 }] },
    { created_at: dags(60), linur: [{ product_id: '1', qty: 9 }, { desc: 'Vara · vara b', qty: 1 }] },
    { created_at: dags(10), linur: [{ product_id: 1, qty: -1 }] },
    { created_at: dags(200), linur: [{ product_id: 1, qty: 50 }] },
  ];
  const s = T.seltSidan(solur, VORUR, NU);
  assert.deepEqual({ ...s.get(1) }, { s30: 2, s90: 11 });
  assert.deepEqual({ ...s.get(2) }, { s30: 2, s90: 3 });
});

test('tillaga: um mánuður af sölu, námundað upp; engin sala → 0', () => {
  assert.equal(T.tillaga(2, 11), 4);
  assert.equal(T.tillaga(10, 12), 10);
  assert.equal(T.tillaga(0, 0), 0);
  assert.equal(T.tillaga(-1, -2), 0);
});

test('★ kviknar við eða undir lágmarki, ekki á hugmyndum („Nýjar vörur") né ótöldum', () => {
  const erLagt = vm.runInNewContext('const NYJAR = "Nýjar vörur"; ' + SRC.match(/const erLagt = i => [^\n]+/)[0] + ' erLagt');
  assert.equal(erLagt({ flokkur: 'X', lagmark: 5, magn: 5 }), true);
  assert.equal(erLagt({ flokkur: 'X', lagmark: 5, magn: -2 }), true);
  assert.equal(erLagt({ flokkur: 'X', lagmark: 5, magn: 6 }), false);
  assert.equal(erLagt({ flokkur: 'X', lagmark: 5, magn: null }), false);
  assert.equal(erLagt({ flokkur: 'X', lagmark: null, magn: 0 }), false);
  assert.equal(erLagt({ flokkur: 'Nýjar vörur', lagmark: 0, magn: 0 }), false);
  assert.match(SRC, /const erPanta = i => !!meta\(i\.k\)\.panta \|\| erLagt\(i\);/);
});
