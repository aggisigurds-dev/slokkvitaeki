'use strict';
const { test } = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const K = fs.readFileSync(path.join(__dirname, '..', 'js/patches/564-teikning-simasyn.js'), 'utf8');

test('564: á mjóum síma fá hæðirnar alla línuna, þysjunin fer undir og „+ Hæð“ er læsileg', () => {
  const m = K.match(/@media \(max-width:600px\)\{(html body #modal-floorplan[^\n]*?)\}\}'/);
  assert.ok(m, 'reglan er til og ber „html body“ (442 er annars jafnsterk og vinnur)');
  assert.match(m[1], /#fp-haedir\{max-width:100%!important\}/);
  assert.match(m[1], /html body #modal-floorplan\.fp-simi #fp-main > #fp-zoom,html body [^{]*#fp-vm-zoom\{top:62px!important/);
  assert.match(K, /button\[data-h="ny"\]\{position:sticky!important;[^}]*background:#14120f!important;color:#fff!important/);
});
