// Staðarkóði (599): kennitala + staðarnúmer er auðkenni staðar, og leit eftir kóðanum finnur nákvæmlega þann stað (30.12.2026).
// Keyrsla: node --test test/stadarkodi.test.cjs
//
// AF HVERJU: kennitalan ein greinir ekki staði í sundur (ein kennitala nær oft yfir marga staði). Kóðinn stendur á
// kröfum í Payday sem „<kt> nr. <N>“, en leit að honum fann ekkert: ellefu tölustafir passa við enga kennitölu.
// Það sem má ALDREI bila:
//   · númerið eitt er ekki lykill (nr. 2 er til á mörgum kennitölum);
//   · staður án kennitölu á engan kóða þótt hann beri númer, og staðgreiðslukennitalan 999999-9999 ekki heldur;
//   · kennitala ein og sér er ekki kóði, svo venjuleg kennitöluleit heldur áfram að sýna ALLA staði hennar.
// Gögnin eru tilbúin (repóið er opið).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const lesa = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8').replace(/\r\n/g, '\n');
const SRC599 = lesa('js/patches/599-stadarkodi.js');
const SRC157 = lesa('js/patches/157-allir-vidskiptavinir.js');
const INDEX = lesa('index.html');

function hlada() {
  const window = {};
  vm.runInNewContext(SRC599, { window });
  return window.Stadarkodi;
}

const LISTI = [
  { id: 11, nafn: 'Prufufélag - Aðalgata', kennitala: '410101-0010', stadur_nr: 1, heimilisfang: 'Aðalgata 1, 999 Prufubær', simi: '5550001' },
  { id: 12, nafn: 'Prufufélag - Hafnargata', kennitala: '410101-0010', stadur_nr: 2, heimilisfang: 'Hafnargata 2, 999 Prufubær' },
  { id: 13, nafn: 'Prufufélag - Hafnargata (kjallari)', kennitala: '4101010010', stadur_nr: 3, heimilisfang: 'Hafnargata 2, 999 Prufubær' },
  { id: 20, nafn: 'Annað félag - Útibú', kennitala: '420202-0020', stadur_nr: 2, heimilisfang: 'Brekkugata 5' },
  { id: 30, nafn: 'Án kennitölu', kennitala: null, stadur_nr: 2, heimilisfang: 'Hvergi 2' },
  { id: 40, nafn: 'Staðgreitt', kennitala: '999999-9999', stadur_nr: 1 },
];

test('kodi: kennitala með bandstriki + númer; ekkert án gildrar kennitölu eða númers', () => {
  const S = hlada();
  assert.equal(S.kodi(LISTI[0]), '410101-0010-1');
  assert.equal(S.kodi(LISTI[2]), '410101-0010-3', 'kennitala án bandstriks í grunni fær það í kóðanum');
  assert.equal(S.paydaySnid(LISTI[2]), '410101-0010 nr. 3');
  assert.equal(S.kodi(LISTI[4]), '', 'staður án kennitölu á engan kóða þótt hann beri númer');
  assert.equal(S.kodi(LISTI[5]), '', 'staðgreiðslukennitalan er aldrei staður');
  assert.equal(S.kodi({ kennitala: '410101-0010', stadur_nr: null }), '');
  assert.equal(S.kodi({ kennitala: '410101-0010', stadur_nr: 0 }), '');
  assert.equal(S.kodi({ kennitala: '410101-001', stadur_nr: 1 }), '', 'níu stafa kennitala er ógild');
  assert.equal(S.kodi(null), '');
});

test('thatta: öll snið sem kóðinn er skrifaður á', () => {
  const S = hlada();
  const rett = { kt: '4101010010', nr: 3 };
  for (const t of ['410101-0010-3', '4101010010-3', '410101-0010 nr. 3', '410101-0010 nr 3', '410101-0010 NR.3',
    'kt. 410101-0010 nr. 3', '410101-0010/3', '410101-0010 #3', '410101-0010 3', '  410101-0010-3  ', '410101-0010 - nr. 3']) {
    assert.deepEqual({ ...S.thatta(t) }, rett, 'þáttaði ekki: ' + t);
  }
  assert.deepEqual({ ...S.thatta('410101-0010-12') }, { kt: '4101010010', nr: 12 });
});

test('thatta: það sem er EKKI kóði', () => {
  const S = hlada();
  for (const t of ['410101-0010', '4101010010', '41010100103', 'nr. 3', '3', 'prufufélag nr. 3', '410101-0010-0',
    '999999-9999-1', '555 1234', '5550001 2', 'hafnargata 2', '410101-0010 nr.', '', null, undefined]) {
    assert.equal(S.thatta(t), null, 'þáttaði ranglega: ' + t);
  }
});

test('finna: nákvæmlega sá staður, aldrei systurstaður og aldrei sama númer á annarri kennitölu', () => {
  const S = hlada();
  assert.deepEqual(S.finna('410101-0010-2', LISTI).map((c) => c.id), [12]);
  assert.deepEqual(S.finna('410101-0010 nr. 3', LISTI).map((c) => c.id), [13]);
  assert.deepEqual(S.finna('420202-0020 nr. 2', LISTI).map((c) => c.id), [20]);
  assert.deepEqual(S.finna('410101-0010-9', LISTI), [], 'númer sem er ekki til');
  assert.deepEqual(S.finna('410101-0010', LISTI), [], 'kennitala ein er ekki kóði');
  assert.deepEqual(S.finna('410101-0010-2', null), []);
});

// ── 157: leitin í „Allir viðskiptavinir“ ─────────────────────────────────────
function leitaTexta(medStadarkoda) {
  const a = SRC157.indexOf('/* leitaTexta:byrjun */'), b = SRC157.indexOf('/* leitaTexta:endir */');
  assert.ok(a > 0 && b > a, '157 ber ekki lengur leitaTexta (merkin byrjun/endir vantar)');
  const ctx = {};
  ctx.window = ctx;   // eins og í vafranum: window ER hnattræna rýmið, svo `Stadarkodi` og `window.Stadarkodi` eru sami hluturinn
  if (medStadarkoda) vm.runInNewContext(SRC599, ctx);
  vm.runInNewContext(SRC157.slice(a, b) + '\n;this.leitaTexta = leitaTexta;', ctx);
  return ctx.leitaTexta;
}

test('157: kóðinn finnur EINN stað (áður fannst ekkert)', () => {
  const f = leitaTexta(true);
  assert.deepEqual(f(LISTI, '410101-0010-3').map((c) => c.id), [13]);
  assert.deepEqual(f(LISTI, '410101-0010 nr. 2').map((c) => c.id), [12]);
  assert.deepEqual(f(LISTI, 'kt. 420202-0020 nr. 2').map((c) => c.id), [20]);
});

test('157: kennitala ein sýnir áfram ALLA staði hennar', () => {
  const f = leitaTexta(true);
  assert.deepEqual(f(LISTI, '410101-0010').map((c) => c.id), [11, 12, 13]);
  assert.deepEqual(f(LISTI, '4101010010').map((c) => c.id), [11, 12, 13]);
});

test('157: nafn, heimilisfang og sími leita eins og áður', () => {
  const f = leitaTexta(true);
  assert.deepEqual(f(LISTI, 'hafnargata').map((c) => c.id), [12, 13]);
  assert.deepEqual(f(LISTI, 'annað félag').map((c) => c.id), [20]);
  assert.deepEqual(f(LISTI, '5550001').map((c) => c.id), [11]);
  assert.deepEqual(f(LISTI, 'finnst hvergi'), []);
});

test('157: kóði sem er ekki í röðunum fellur í venjulegu leitina (og finnur ekkert rangt)', () => {
  const f = leitaTexta(true);
  assert.deepEqual(f(LISTI, '410101-0010-9'), []);
});

test('157: án 599 hagar leitin sér nákvæmlega eins og áður', () => {
  const f = leitaTexta(false);
  assert.deepEqual(f(LISTI, '410101-0010').map((c) => c.id), [11, 12, 13]);
  assert.deepEqual(f(LISTI, 'hafnargata').map((c) => c.id), [12, 13]);
  assert.deepEqual(f(LISTI, '410101-0010-3'), [], 'gamla hegðunin: kóðinn finnst ekki');
});

test('157 kallar á leitaTexta og 599 er hlaðin á undan báðum notendum sínum', () => {
  assert.match(SRC157, /if \(search\) result = leitaTexta\(result, search\);/);
  const i599 = INDEX.indexOf('/js/patches/599-stadarkodi.js');
  assert.ok(i599 > 0, '599 vantar í index.html');
  assert.ok(i599 < INDEX.indexOf('/js/patches/56-global-search.js'), '599 á að hlaðast á undan 56');
  assert.ok(i599 < INDEX.indexOf('/js/patches/157-allir-vidskiptavinir.js'), '599 á að hlaðast á undan 157');
});
