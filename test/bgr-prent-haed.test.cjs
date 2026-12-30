// Prentun búnaðargreiningar: ein hæð á blaði (474) og rétt síða úr teikningasetti (456, &sida=N).
//   node --test test/bgr-prent-haed.test.cjs
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const les = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const P474 = les('js/patches/474-bunadargreining.js'), P456 = les('js/patches/456-teikning-forskodun.js');

test('hvert kall 456 á rasterPdf ber síðunúmer slóðarinnar', () => {
  const koll = P456.match(/TeiknGaedi\.rasterPdf\([^;]*;/g) || [];
  assert.ok(koll.length >= 2);
  koll.forEach((k) => assert.match(k, /sidaNr\(url\)/));
  const w = { URL, parseInt, location: { href: 'https://x.test/' } };
  vm.runInNewContext(P456.match(/  function sidaNr\(url\) .*\n/)[0] + 'this.f = sidaNr;', w);
  assert.equal(w.f('/teikn-mynd?url=https%3A%2F%2Fa.is%2Fb.pdf&sida=2'), 2);
  assert.equal(w.f('/teikn-mynd?url=https%3A%2F%2Fa.is%2Fb.pdf'), 1);
});

test('teikning og tafla komast fyrir á A4 þversum hvert sem hlutfall hæðarinnar er', () => {
  const fra = P474.indexOf('  var BL = {'), til = P474.indexOf('\n  }\n', fra) + 5;
  assert.ok(fra > 0 && til > fra);
  const w = { Math };
  vm.runInNewContext(P474.slice(fra, til) + 'this.f = uppsetning; this.BL = BL;', w);
  [0.1, 0.28, 0.5, 0.71, 0.9, 1.4, 3].forEach((ar) => {
    const u = w.f(ar);
    assert.ok(u.b <= w.BL.b + 0.01 && u.h <= w.BL.h + 0.01, 'mynd of stór ' + ar);
    assert.ok(Math.abs(u.h / u.b - ar) < 0.001, 'teygð ' + ar);
    if (u.hlid) assert.ok(u.b + w.BL.bil + u.taflaB <= w.BL.b + 0.01 && u.taflaB >= w.BL.hlid - 0.01);
    else assert.ok(u.h + u.taflaH <= w.BL.h + 0.01 && u.taflaH >= w.BL.undir - 3);
  });
  assert.equal(w.f(0.28).hlid, false);   // hótelgangur: taflan undir
  assert.equal(w.f(0.88).hlid, true);    // jarðhæð: taflan við hliðina
});

test('takkinn „ein hæð á blaði" er til og tengdur', () => {
  assert.match(P474, /data-a="prenta-1"/);
  assert.match(P474, /a === 'prenta-1' && S\.rod\) prentaVinnublad\(cid, birt\(S\.rod\), 1\)/);
});
