const test = require('node:test'), assert = require('node:assert');
require('../js/patches/594-glosur.js');
const G = globalThis.Glosur, t = (c) => G.taflaUr({ c: Object.fromEntries(Object.entries(c).map(([k, v]) => [k, { v }])) });
test('tölur: íslenskt snið', () => {
  assert.equal(G.tala('1.234,5'), 1234.5); assert.equal(G.tala('1.234'), 1234); assert.equal(G.tala('12.5'), 12.5); assert.equal(G.tala('27.339 kr'), 27339);
  ['007', '450905-1430', 'abc', ''].forEach((x) => assert.equal(G.tala(x), null));
  assert.equal(G.snid(1234567.891), '1.234.567,89'); assert.equal(G.snid(-0.5), '-0,5');
});
test('formúlur', () => {
  const x = t({ A1: '10', A2: '1.000', A3: 'texti', B1: '=SUM(A1:A3)', B2: '=a1*2+(3-1)/4', B3: '=SUM(A1;A2)*1,5', C1: '=MEÐALTAL(A1:A2)', C2: '=B1', C3: '=-A1' });
  assert.equal(G.syna(x, 'B1'), '1.010'); assert.equal(G.syna(x, 'B2'), '20,5'); assert.equal(G.syna(x, 'B3'), '1.515'); assert.equal(G.syna(x, 'C1'), '505'); assert.equal(G.syna(x, 'C2'), '1.010'); assert.equal(G.syna(x, 'C3'), '-10');
});
test('villur stöðva ekki töfluna', () => {
  const x = t({ A1: '=A1', A2: '=1/0', A3: '=alert(1)', B1: '=B2', B2: '=B1', C1: '=SUM(', C2: '=ab+' , C3: 'venjulegt = ekki formúla' });
  assert.equal(G.syna(x, 'A1'), '#HRINGUR'); assert.equal(G.syna(x, 'B1'), '#HRINGUR'); assert.equal(G.syna(x, 'A2'), '#DEILT0');
  ['A3', 'C1', 'C2'].forEach((r) => assert.equal(G.syna(x, r), '#VILLA')); assert.equal(G.syna(x, 'C3'), 'venjulegt = ekki formúla');
});
test('tafla af þjóni: aðeins leyfð gildi', () => {
  const x = G.taflaUr({ r: 9999, k: 99, c: { A1: { v: 'a', l: 'red;background:url(x)', m: '../x.jpg', s: 900 }, '<b>': { v: 1 }, B2: { m: '193/0123456789abcdef.jpg', g: '#fff0a0' } }, b: { 0: 200, 1: 3 } });
  assert.deepEqual(x, { r: 300, k: 26, c: { A1: { v: 'a' }, B2: { m: '193/0123456789abcdef.jpg', g: '#fff0a0' } }, b: { 0: 200 } });
});
