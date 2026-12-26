// Ræsihulan lyftist líka þegar app opnast á síðu í ramma (Boss, Brunahólf, Fjármál …). Áður beið hún þar alltaf út hámarkið,
// 6,5 sek eftir load, því engin view-* er virk (verk 708f5b69, 25.12.2026).
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').replace(/\r\n/g, '\n');
const kodi = /  var rammiFra=0, rammiBuinn=false;\n  function rammiTilbuinn\(nu\)\{[\s\S]*?\n  \}\n/.exec(html)[0];
function smida(rammi) { return new Function('document', kodi + 'return rammiTilbuinn;')({ getElementById: (id) => (id === '_app-frame' ? rammi : null) }); }
const rammi = (display, src) => { const L = {}; const f = { getAttribute: (k) => (k === 'data-src' ? src : null), addEventListener: (n, g) => { L[n] = g; } }; return { r: { style: { display }, querySelector: () => f }, hladinn: () => L.load() }; };

test('enginn rammi, falinn rammi eða rammi án slóðar lyftir aldrei hulunni', () => {
  assert.strictEqual(smida(null)(1), false);
  assert.strictEqual(smida(rammi('none', 'https://x.invalid/').r)(9e9), false);
  assert.strictEqual(smida(rammi('block', null).r)(9e9), false);
});
test('ramminn telst tilbúinn þegar hann hefur hlaðist, annars eftir 2,5 sek', () => {
  const a = rammi('block', 'https://x.invalid/'), f = smida(a.r);
  assert.strictEqual(f(1000), false); a.hladinn(); assert.strictEqual(f(1100), true);
  const g = smida(rammi('block', 'https://x.invalid/').r);
  assert.strictEqual(g(1000), false); assert.strictEqual(g(3400), false); assert.strictEqual(g(3500), true);
});
test('hulan notar regluna, og load-atburðurinn er áfram skilyrði', () => assert.match(html, /var grunnur=\(\(a && efni\(a\)\) \|\| rammiTilbuinn\(nu\)\) && loadAt/));
