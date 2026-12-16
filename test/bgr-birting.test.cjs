// Birting Búnaðargreininga (js/bgr-malfar.js): vinnulínur, innri heiti og þekktar villur mega ekki sjást í appinu né
// Þjónustugáttinni, efnið á að standa og vistaða röðin á að vera ósnert. Dæmin eru tilbúin.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const rot = path.join(__dirname, '..');
const lesa = (f) => fs.readFileSync(path.join(rot, f), 'utf8');
const sb = {};
vm.runInNewContext(lesa('js/bgr-malfar.js'), { globalThis: sb, Object, Array, RegExp });
const M = sb.BgrMal;

const INNRI = /fyrirtaeki_id|uttaeki|teikning_bord|teikn-listi|skrad_taeki|nytt:|urelt|veggjagrein|annað verk|innra:|yfirlag|sniðmát|textalag|vigur|díla|teikningaborð|borðsins|Nýtt-merk|Arnold|andyri/i;

test('vinnulínur og innri heiti falla út en efnið stendur', () => {
  assert.strictEqual(M.athugasemd('Merki á Teikningu (2) ekki snert. Veggjagreining (annað verk) ekki snert.'), '');
  const a = M.athugasemd('innra: Samanburður við tækjaskrá (uttaeki, fyrirtaeki_id 99): 3 tæki skráð. Blöð borðsins (teikning_bord, 2 blöð) eru skönnuð — veggjagreining ekki snert.');
  assert.doesNotMatch(a, INNRI);
  assert.match(a, /Samanburður við tækjaskrá: 3 tæki skráð/);
  assert.match(a, /Blöðin á Teikningu \(2 blöð\) eru skönnuð/);
});

test('aðferð lestursins á mannamáli, engu efni sleppt', () => {
  const a = M.athugasemd('ÚT lesin af skönnun og staðfest með yfirlagi: 2 á hæð (urelt:false í teikn-listi).');
  assert.strictEqual(a, 'ÚT lesin af skönnun og borið saman við teikninguna: 2 á hæð.');
  assert.strictEqual(M.ord('Aðaluppdráttur (2. hæð), textalag PDF — „ÚT"'), 'Aðaluppdráttur (2. hæð), merkt „ÚT“');
});

test('stafsetning í staðarlýsingum, óbreyttur texti stendur nákvæmlega', () => {
  assert.strictEqual(M.ord('Andyri 4 m² — við andyri'), 'Anddyri 4 m² — við anddyri');
  assert.strictEqual(M.ord('Þverar gangur við stiga'), 'Þvergangur við stiga');
  assert.strictEqual(M.ord('Grunnmynd 1. hæðar ,1:100'), 'Grunnmynd 1. hæðar ,1:100');
});

test('rod() og gatt() skila hreinsuðu afriti og breyta ekki frumritinu', () => {
  const r = { athugasemdir: ['Teikningu ekki snert.', 'Skoða andyri.'], tki: [{ stadur: 'andyri', x: 1 }], texti: [{ kaflar: [{ texti: '3 hæðir á teikningaborði.' }] }], heimildir: [{ titill: 'Blað (vigurblað)' }] };
  const fyrir = JSON.stringify(r);
  const b = M.rod(r);
  assert.strictEqual(JSON.stringify(r), fyrir);
  assert.strictEqual(JSON.stringify([b.athugasemdir, b.tki[0].stadur, b.texti[0].kaflar[0].texti, b.heimildir[0].titill]),
    JSON.stringify([['Skoða anddyri.'], 'anddyri', '3 hæðir á teikningum.', 'Blað']));
  const g = M.gatt({ haedir: [{ nafn: '1. hæð', merki: [[1, 2, '#000', 'S1', 'sl', 'andyri']] }], texti: [], heimildir: [] });
  assert.strictEqual(g.haedir[0].merki[0][5], 'anddyri');
});

test('appið og gáttin hlaða orðfarinu og 474 birtir aðeins hreinsaða afritið', () => {
  assert.match(lesa('index.html'), /js\/bgr-malfar\.js\?v=/);
  const gatt = lesa('gatt/index.html');
  assert.ok(gatt.indexOf('/js/bgr-malfar.js') > 0 && gatt.indexOf('/js/bgr-malfar.js') < gatt.indexOf('/gatt/bunadargreining.js'));
  const p = lesa('js/patches/474-bunadargreining.js');
  assert.doesNotMatch(p, /prenta3?\(cid, S\.rod|blodin\(S\.rod|title="' \+ esc\(r\.af/);
});
