// 25.12.2026: hvar flögurnar, borðinn um úrelta mynd og síuröðin setjast í Teikning-glugganum (445, 478, 564) og hvað stendur
// við hliðina á „Vista". Föllin sjálf eru keyrð; aðeins stærðir glugga og hnappa eru gefnar.
//   node --test test/teikning-rodun.test.cjs
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const lesa = (s) => fs.readFileSync(path.join(__dirname, '..', 'js/patches', s), 'utf8').replace(/\r\n/g, '\n');
function bitur(src, fra, til) {
  const a = src.indexOf(fra); assert.ok(a >= 0, 'fann ekki: ' + fra);
  const b = src.indexOf(til, a); assert.ok(b > a, 'fann ekki endann á: ' + fra);
  return src.slice(a, b);
}
const klasar = (...k) => { const s = new Set(k); return { contains: (x) => s.has(x), add: (x) => s.add(x), remove: (x) => s.delete(x), toggle: (x, v) => { const a = v === undefined ? !s.has(x) : !!v; if (a) s.add(x); else s.delete(x); return a; } }; };
const kassi = (x, y, b, h) => ({ left: x, top: y, right: x + b, bottom: y + h, width: b, height: h });
const ekkert = { getClientRects: () => [], getBoundingClientRect: () => kassi(0, 0, 0, 0), offsetWidth: 0, offsetHeight: 0, childElementCount: 0, children: [], textContent: '', offsetParent: null };
// Hæðaflipar: [x, y, breidd] per flipa, 30 px háir, í ramma #fp-main
const flipar = (...f) => { const h = Math.max(...f.map((q) => q[1] + 30)); return { offsetParent: {}, childElementCount: f.length, textContent: 'x'.repeat(f.length), offsetHeight: h - 10, children: f.map((q) => ({ getBoundingClientRect: () => kassi(q[0], q[1], q[2], 30) })), getBoundingClientRect: () => kassi(10, 10, Math.max(...f.map((q) => q[0] + q[2])) - 10, h - 10) }; };
const EIN_LINA = flipar([10, 10, 125], [142, 10, 125]), TVAER_LINUR = flipar([10, 10, 125], [142, 10, 125], [800, 10, 80], [10, 46, 125], [142, 46, 560]);

/* ── síuröðin (478) ── */
function sia({ breidd = 1225, efst = 95, haedir = EIN_LINA, flogur = [40, 112, 90, 84, 92, 102], bordi = '' } = {}) {
  const ur = { style: { display: bordi ? 'flex' : 'none' }, offsetWidth: 340 }, vs = { className: bordi === 'samei' ? 'fp-ur-samei' : bordi === 'vinstri' ? 'fp-ur-vinstri' : '', querySelector: () => ur };
  const el = { style: {}, children: flogur.map((b) => ({ offsetWidth: b })), parentNode: { offsetWidth: breidd, getBoundingClientRect: () => kassi(0, 0, breidd, 767), querySelector: (s) => (s === '#fp-haedir' ? haedir : null) } };
  const w = { document: { getElementById: (id) => (id === 'fp-vinnusyn' ? vs : null) }, TeiknVinnumynd: { bond: () => (efst == null ? null : { efst, nedst: 95, vinstri: 10, haed: 767, thysjad: false }) } };
  w.window = w; vm.createContext(w);
  vm.runInContext(bitur(lesa('478-teikning-sia.js'), '  function rada(el) {', '  function tikk() {'), w);
  w.rada(el); return el.style;
}
test('síuröðin fer í auða bandið ofan við liggjandi mynd', () => {
  const s = sia(); assert.equal(s.flexDirection, 'row'); assert.ok(parseInt(s.top) >= 52 && parseInt(s.top) + 26 <= 95, s.top);
});
test('ekkert band: síurnar standa í dálkinum eins og áður', () => { assert.equal(sia({ efst: 37 }).flexDirection, 'column'); assert.equal(sia({ efst: null }).flexDirection, 'column'); });
test('hæðaflipar í tveimur línum: síuröðin fer niður fyrir þá, eða í dálkinn sé það ekki hægt', () => {
  assert.equal(sia({ haedir: TVAER_LINUR, efst: 95 }).flexDirection, 'column', 'band niður í 95 en flipar niður í 76: röðin kæmist ekki fyrir');
  const s = sia({ haedir: TVAER_LINUR, efst: 140 }); assert.equal(s.flexDirection, 'row'); assert.ok(parseInt(s.top) >= 76, 'efst ' + s.top + ' en fliparnir ná niður í 76'); assert.ok(parseInt(s.top) + 26 <= 140);
});
test('flipar í tveimur línum sem ná ekki undir síuröðina hnika henni ekki', () => {
  const s = sia({ haedir: flipar([10, 10, 125], [10, 46, 125]) }); assert.equal(s.flexDirection, 'row');
});
test('fleiri flögur en komast í eina línu: dálkurinn, ekki tvær línur ofan á myndinni', () => { assert.equal(sia({ breidd: 800, flogur: Array(9).fill(100) }).flexDirection, 'column'); });
test('borðinn um úrelta mynd í miðju bandinu: síurnar víkja; sé hann í efstu línunni eða til vinstri fara þær í bandið', () => {
  assert.equal(sia({ bordi: 'midja' }).flexDirection, 'column'); assert.equal(sia({ bordi: 'samei' }).flexDirection, 'row'); assert.equal(sia({ bordi: 'vinstri' }).flexDirection, 'row');
});
test('borðinn vinstra megin og margar flögur: síuröðin fer ekki ofan á borðann', () => {
  const f = Array(7).fill(90); assert.equal(sia({ breidd: 965, flogur: f }).flexDirection, 'row'); assert.equal(sia({ breidd: 965, flogur: f, bordi: 'vinstri' }).flexDirection, 'column');
});

/* ── borðinn og búnaðargreiningin (445) ── */
function vinnumynd({ breidd = 1225, haed = 767, mynd = [2000, 957], haedir = EIN_LINA, zoomBreidd = 305, urelt = true, simi = false } = {}) {
  const gr = { style: { display: 'flex' }, innerHTML: '' }, ur = { style: { display: urelt ? 'flex' : 'none' }, firstElementChild: { scrollWidth: 214 }, getBoundingClientRect: () => kassi(400, 55, 340, 42) };
  const eb = { offsetWidth: simi ? 0 : 105 }, zm = { offsetWidth: zoomBreidd, querySelector: () => eb, getBoundingClientRect: () => kassi(breidd - 10 - zoomBreidd, 10, zoomBreidd, 42) };
  const eigind = {}, main = { style: { setProperty: (k, v) => { eigind[k] = v; }, removeProperty: (k) => { delete eigind[k]; }, getPropertyValue: (k) => eigind[k] || '' }, offsetWidth: breidd, offsetHeight: haed, getBoundingClientRect: () => kassi(0, 0, breidd, haed), querySelector: (s) => (s === '#fp-haedir' ? haedir : null) };
  const gamur = { classList: klasar(), offsetWidth: breidd, offsetHeight: haed, parentNode: main, style: { setProperty: (k, v) => { eigind[k] = v; } }, querySelector: (s) => ({ '#fp-vm-gr': gr, '#fp-vm-urelt': ur, '#fp-vm-zoom': zm })[s] || null };
  const w = { V: { gamur, mynd: { b: mynd[0], h: mynd[1] }, s: 1, x: 0, y: 0, rymi: simi ? { efst: 60, nedst: 60 } : { efst: 0, nedst: 0 } }, synd: () => true };
  vm.createContext(w); const src = lesa('445-teikning-vinnumynd.js');
  vm.runInContext(bitur(src, '  function grunnur() {', '  const aSkja') + bitur(src, '  function grStada() {', '  const grFingur'), w);
  w.urStada(main, ur); w.grStada(); if (w.fliparVikja) { w.fliparVikja(main, true); eigind.opid = eigind['--zm-b']; w.fliparVikja(main, false); }
  return { klasi: ['fp-ur-samei', 'fp-ur-vinstri'].filter((k) => gamur.classList.contains(k)).join(), gr: gr.style, eigind, bond: w.bond() };
}
test('liggjandi mynd: búnaðargreiningin er ein röð undir myndinni og ofan við sýnarvalið', () => {
  const { gr, bond } = vinnumynd(); assert.equal(gr.flexDirection, 'row');
  assert.ok(parseInt(gr.top) >= 767 - bond.nedst, 'ekki ofan á myndinni'); assert.ok(parseInt(gr.top) + 30 <= 767 - 46, 'ekki ofan í sýnarvalinu');
});
test('upprétt mynd: búnaðargreiningin helst í bandinu vinstra megin við hana', () => {
  const { gr, bond } = vinnumynd({ mynd: [1000, 930] }); assert.equal(gr.flexDirection, 'column'); assert.ok(10 + parseInt(gr.maxWidth) <= bond.vinstri, gr.maxWidth + ' á móti ' + bond.vinstri);
});
test('skýringin sest við „Endurteikna" þegar hún kemst á milli hæðaflipa og þysjunar', () => { const r = vinnumynd(); assert.equal(r.klasi, 'fp-ur-samei'); assert.equal(r.eigind['--ur-h'], '323px'); });
test('þröngur gluggi: skýringin fer vinstra megin í bandið, en aldrei ofan á aðra línu hæðaflipa', () => {
  const throngt = { breidd: 965, haed: 660, mynd: [2000, 957] }, einLina = flipar([10, 10, 125], [142, 10, 319]);
  assert.equal(vinnumynd({ ...throngt, haedir: einLina }).klasi, 'fp-ur-vinstri');
  assert.equal(vinnumynd({ ...throngt, haedir: TVAER_LINUR }).klasi, '', 'flipar ná niður í 76, borðinn stæði í 52');
});
test('hæðafliparnir enda áður en „Endurteikna" og þysjunin byrja; í 2D fá þeir plássið aftur', () => {
  const r = vinnumynd({ zoomBreidd: 305 }); assert.ok(parseInt(r.eigind.opid) >= 10 + 305 + 8, 'fliparnir mega ná ' + r.eigind.opid + ' frá hægri brún en takkarnir byrja í 315'); assert.equal(r.eigind['--zm-b'], undefined);
  assert.match(lesa('445-teikning-vinnumynd.js'), /#fp-haedir\{max-width:calc\(100% - var\(--zm-b, ?215px\)\)!important\}/);
});
test('sími: takkinn „Endurteikna" er ekki í efstu línunni og borðinn heldur sínum', () => { assert.equal(vinnumynd({ simi: true }).klasi, ''); });

/* ── síminn (564): síur sem opnast sjálfar og staða vistunar ── */
const S564 = () => lesa('564-teikning-simasyn.js');
function simi({ bond, gr = [130, 190], siaEfst = 640, lokad = null } = {}) {
  const m = { classList: klasar('open', 'fp-simi') }, syn = () => m.classList.contains('fp-s564-siur');
  const hlutur = (a, b) => ({ innerHTML: 'x', style: { top: a + 'px' }, getClientRects: () => (syn() ? [1] : []), getBoundingClientRect: () => kassi(8, a, 500, b - a) });
  const main = { offsetWidth: 516, offsetHeight: 720, getBoundingClientRect: () => kassi(0, 0, 516, 720) }, q = { '#fp-main': main, '#fp-sia': hlutur(siaEfst, siaEfst + 40), '#fp-vm-gr': hlutur(gr[0], gr[1]) };
  m.querySelector = (s) => q[s] || null;
  const w = { TeiknVinnumynd: { bond: () => w.b }, Vidmot: { lesa: (k, s) => (lokad === null ? s : lokad) }, updateBarUi() {}, b: bond }; w.window = w; vm.createContext(w);
  vm.runInContext(bitur(S564(), "  let _siurVal = null, _siurK = '';", '  // STAÐA VISTUNAR'), w);
  return { keyra: (b) => { if (b) w.b = b; w.sjalfarSiur(m); return syn(); }, smella: (v) => vm.runInContext('_siurVal = ' + v, w) };
}
const BAND = { efst: 230, nedst: 200, haed: 720, vinstri: 10, thysjad: false };
test('sími: síurnar opnast sjálfar þegar þær komast fyrir utan myndarinnar', () => {
  assert.equal(simi({ bond: BAND }).keyra(), true);
  assert.equal(simi({ bond: { ...BAND, efst: 150 } }).keyra(), false, 'greiningin næði niður á myndina');
  assert.equal(simi({ bond: { ...BAND, nedst: 60 } }).keyra(), false, 'síurnar næðu upp á myndina');
  assert.equal(simi({ bond: null }).keyra(), false, 'engin vinnumynd');
});
test('sími: síurnar víkja í aðdrætti og koma aftur í 100 %', () => { const s = simi({ bond: BAND }); s.keyra(); assert.equal(s.keyra({ ...BAND, thysjad: true }), false); assert.equal(s.keyra(BAND), true); });
test('sími: lokaðar síur haldast lokaðar, og smellur ræður yfir sjálfvirkninni', () => {
  assert.equal(simi({ bond: BAND, lokad: false }).keyra(), false);
  const s = simi({ bond: BAND }); s.keyra(); s.smella('true'); assert.equal(s.keyra({ ...BAND, thysjad: true }), true);
});
function stodutexti(stada, skipt = []) {
  let e = null; const f = { querySelector: (s) => (s === '#fp-s564-stada' ? e : {}), insertBefore: (x) => { e = x; } };
  const w = { document: { createElement: () => ({ textContent: '', className: '', setAttribute() {} }) }, FloorPlan: { companyId: 7 }, TeiknVistun: { stada: () => stada }, TeiknBord: { ovistadarHaedir: () => ({ skipt, nyjar: [] }) }, String, Date }; w.window = w; vm.createContext(w);
  vm.runInContext(bitur(S564(), '  function synaStodu(m) {', '  function merkjaTolvu('), w);
  w.synaStodu({ querySelector: () => f }); return e.textContent;
}
test('við hliðina á „Vista" stendur aðeins það sem vistunin veit', () => {
  const kl = new Date(2026, 11, 25, 9, 5).getTime();
  assert.equal(stodutexti({ gengur: false, ovistad: false, vistad: 0 }), 'Tækin vistast sjálfkrafa');
  assert.equal(stodutexti({ gengur: false, ovistad: false, vistad: kl }), '✓ Vistað kl. 09:05');
  assert.equal(stodutexti({ gengur: true, ovistad: true, vistad: kl }), 'Vistar…');
  assert.match(stodutexti({ gengur: false, ovistad: true, vistad: kl }), /Óvistað/, 'eldri vistun felur ekki að breyting bíður');
  assert.match(stodutexti({ gengur: false, ovistad: false, vistad: kl }, [{ id: 'a' }]), /ýttu á Vista/);
});
