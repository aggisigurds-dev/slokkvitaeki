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
  assert.match(html, /456-teikning-forskodun\.js\?v=20261215thumb/);
});
