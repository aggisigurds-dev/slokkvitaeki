// Smápreview á prófíl: spjöld nota haedir.thumb/stor áður en 26 MP raster ræsir.
//   node --test test/teikning-forskodun-thumb.test.cjs
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'js/patches/456-teikning-forskodun.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

test('456 spjald notar thumb eða stor sem smápreview', () => {
  assert.match(src, /var forskSrc = h\.thumb \|\| h\.stor;/);
  assert.match(src, /if \(forsk\)/);
  assert.match(src, /Smápreview á spjaldi/);
});

test('index.html ber nýja útgáfu 456', () => {
  assert.match(html, /456-teikning-forskodun\.js\?v=20261228s/);
});

// 28.12.2026 (Drekavellir 18): hæð án frum á PDF-blaði — merkin lentu utan hússins af því að kvarðinn varð 1
test('hæð án frum: PDF-blað skalast af 6000 px langhlið, mynd heldur kvarðanum 1', () => {
  const segd = src.match(/var f = (h\.frum && h\.frum\.b > 0 \? .+?);/)[1];
  const f = new Function('h', 'nb', 'nh', 'hreintPdf', 'return ' + segd);
  const pdf = () => true, mynd = () => false;
  assert.equal(f({}, 2200, 1554, pdf), 2200 / 6000);
  assert.equal(f({}, 1554, 2200, pdf), 2200 / 6000);
  assert.equal(f({}, 6006, 4242, mynd), 1);
  assert.equal(f({ frum: { b: 6006, h: 4243 } }, 2200, 1554, pdf), 2200 / 6006);
});
