// 25.12.2026: „1. hæð" á BE cars sýndi byggingarlýsinguna í stað grunnmyndar (383, sjálfskurður). Tvær húsleitir voru
// ósammála og sú rétta var hent. Föllin sjálf eru keyrð; tölurnar eru mældar á blaðinu (Tangarhöfði 13, 6000 × 4238).
//   node --test test/teikning-sjalfskurdur.test.cjs
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const S = fs.readFileSync(path.join(__dirname, '..', 'js/patches/383-teikning-hreinsa-3d.js'), 'utf8').replace(/\r\n/g, '\n');
const bitur = (fra, til) => { const a = S.indexOf(fra), b = S.indexOf(til, a); assert.ok(a >= 0 && b > a, fra); return S.slice(a, b); };
const TEXTI = { x: 4733, y: 97, w: 1259, h: 2600 }, HUS = { x: 212, y: 310, w: 4330, h: 3226 };
function keyra(skurdur, hus, sjalfkrafa = true) {
  const h = { skurdur, sjalf: true, pdfVeggir: [] }, vistad = [];
  const w = { G: { frum: { width: 6000, height: 4238 }, rymi: { x: 0, y: 0 } }, virkHaed: () => h, husRammi: () => hus, plan: () => ({ markers: [] }), erPx: () => true,
    zNullstilla() {}, vistaSjalfkrafa: (a) => vistad.push(a), segja() {}, console, Math };
  vm.createContext(w); vm.runInContext(bitur('  function beraSkurdi(', '  const okkar = '), w);
  return { ut: w.skeraAdHusi(sjalfkrafa), h, vistad };
}
test('blekleitin lenti á texta: ekkert skorið, allt blaðið sést og það er vistað', () => {
  const r = keyra({ ...TEXTI }, HUS); assert.equal(r.h.skurdur, null); assert.equal(r.h.thett, true); assert.equal(r.ut, true); assert.equal(r.vistad.length, 1);
});
test('veggjanetið lenti á texta en blekleitin á húsinu: textinn vinnur aldrei', () => { assert.equal(keyra({ ...HUS }, TEXTI).h.skurdur, null); });
test('skurður sem er aðeins ræma af húsinu er víkkaður að öllu húsinu', () => {
  const s = keyra({ x: 212, y: 310, w: 4330, h: 700 }, HUS).h.skurdur; assert.deepEqual([s.x, s.y, s.w, s.h], [212, 310, 4330, 3226]);
});
test('sammála: laus skurður þéttist, nógu þéttur stendur', () => {
  assert.equal(keyra({ x: 0, y: 0, w: 5600, h: 4238 }, HUS).h.skurdur.w, 4330);
  const g = { x: 212, y: 310, w: 4300, h: 3200 }; assert.deepEqual(keyra({ ...g }, HUS).h.skurdur, g);
});
test('takkinn „Að húsinu" sker alltaf að veggjanetinu', () => { assert.equal(keyra({ ...TEXTI }, HUS, false).h.skurdur.w, 4330); });
test('ákvörðunin „allt blaðið" heldur við næstu opnun', () => { assert.match(S, /!\(h\.thett && !h\.skurdur\) && G\.sjalfReynt !== G\.frum/); });
