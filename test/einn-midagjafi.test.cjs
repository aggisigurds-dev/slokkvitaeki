// 30.12.2026 (Agnar: „hittir ekki á pappírinn … fullt af ónýtum generaturum"): miði á tæki er aðeins teiknaður á einum stað,
// js/patches/08-qr-label-customer.js (Brother, 18 mm borði). Annar miðagjafi með aðra síðustærð hittir ekki á borðann.
const { test } = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const ROT = path.join(__dirname, '..'), les = f => fs.readFileSync(path.join(ROT, f), 'utf8');
const skrar = ['js', 'js/patches'].flatMap(d => fs.readdirSync(path.join(ROT, d)).filter(f => f.endsWith('.js')).map(f => d + '/' + f));

test('engin önnur skrá skilgreinir miðastærð í mm', () => {
  // 07: ónotuð QL-strikamerki (aðeins prufuspjaldið 84) · qrbulkprint: auðir miðar á rúllu · pos: kvittun 80 mm
  const leyft = new Set(['js/patches/08-qr-label-customer.js', 'js/patches/07-sala-checkout-dialog.js', 'js/qrbulkprint.js', 'js/pos.js']);
  const brot = skrar.filter(f => !leyft.has(f) && /@page\s*\{\s*size:\s*(\$\{\w+\}\s*mm|'\s*\+\s*\w+\s*\+\s*'mm|\d+mm|\$\{pageSize\})/.test(les(f)));
  assert.deepEqual(brot, []);
});

test('miðatakkarnir fara allir um QrLabelCustomer.prentaTaeki', () => {
  for (const f of ['js/qrprint.js', 'js/newfeatures.js', 'js/patches/90-unit-row-actions.js', 'js/patches/95-barcode-manager.js', 'js/patches/224-uttekt-taeki.js'])
    assert.match(les(f), /QrLabelCustomer\.prentaTaeki\(/, f);
});
