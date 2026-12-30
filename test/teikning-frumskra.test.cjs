// Full gæði í Teikning (30.12.2026): upphlaðin mynd heldur eigin stærð, og skarpa lagið les PDF/TIF-frumskrána sem er geymd við hliðina.
//   node --test test/teikning-frumskra.test.cjs
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const les = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8').replace(/\r\n/g, '\n');

test('438: frumskrá í geymslu er notuð, en aðeins á meðan hún á við myndina á hæðinni', () => {
  const s = les('js/patches/438-teikning-skarpt.js'), fra = s.indexOf('  const sidaHluti = '), til = s.indexOf('\n  }\n', s.indexOf('  function tifSlod(h) {')) + 5;
  const w = { URL, location: { href: 'https://x.test/' }, Math, parseInt, encodeURIComponent }; vm.createContext(w);
  vm.runInContext(s.slice(fra, til) + '\nthis.pdf = pdfSlod; this.tif = tifSlod;', w);
  const h = { image_url: 'https://g/a.jpg', source_storage_image_url: 'https://g/a.jpg', source_pdf_url: 'https://g/a.pdf' };
  assert.equal(w.pdf(h), 'https://g/a.pdf');
  assert.equal(w.pdf({ ...h, image_url: 'https://g/onnur.jpg' }), '', 'ný mynd á hæðinni: gamla frumskráin á ekki við');
  assert.equal(w.tif({ ...h, source_pdf_url: null, source_tiff_url: 'https://g/a.tif' }), 'https://g/a.tif');
  assert.equal(w.pdf({ image_url: 'https://g/a.jpg' }) + w.tif({ image_url: 'https://g/a.jpg' }), '');
});

test('480: 8K-mynd er ekki minnkuð; þökin eru 12.000 dílar og 40 MP', () => {
  const s = les('js/patches/480-teikning-hladaupp.js'), w = { Math }; vm.createContext(w);
  vm.runInContext(s.slice(s.indexOf('  const MAX = '), s.indexOf('\n', s.indexOf('  const kvardi = '))) + '\nthis.k = kvardi;', w);
  assert.equal(w.k(7680, 4320, 1), 1);
  const k = w.k(9933, 7016, 1); assert.ok(9933 * 7016 * k * k <= 40e6 * 1.0001 && k > 0.74);
  assert.ok(20000 * w.k(20000, 1000, 1) <= 12000);
});

test('scanner.js: mynd úr geymslu er sótt með CORS áður en src er sett (annars mengast striginn eftir endurhleðslu)', () => {
  const s = les('js/scanner.js'); assert.match(s, /crossOrigin='anonymous';[^;]*?img\.src=p\.imageUrl/);
});
