// Áramót 2026/2027 (Agnar 28.12.2026): næsta ár sést í árskössunum í desember, janúar 2027 telst ekki liðinn í desember 2026, og
// skýrslan fylgir skoðuninni en ekki deginum í dag. Keyrsla: node --test test/aramot-2027.test.cjs. Öll gögn tilbúin; ekkert net.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const ROT = path.join(__dirname, '..');
const les = (f) => fs.readFileSync(path.join(ROT, f), 'utf8').replace(/\r\n/g, '\n');
const brot = (s, fra, til) => { const i = s.indexOf(fra); assert.ok(i >= 0, 'fannst ekki: ' + fra); const j = s.indexOf(til, i + fra.length); assert.ok(j > i, 'endir fannst ekki: ' + til); return s.slice(i, j); };
const klukka = (iso) => class extends Date { constructor(...a) { if (a.length) super(...a); else super(iso); } static now() { return Date.parse(iso); } };
const hrein = (x) => JSON.parse(JSON.stringify(x));
const NOV = '2026-11-30T10:00:00Z', DES = '2026-12-28T10:00:00Z', JAN = '2027-01-05T10:00:00Z', DES27 = '2027-12-05T10:00:00Z';

/* ── kassarnir ── */
test('Ar.kassar: næsta ár bætist við í desember, líðandi ár er óbreytt', () => {
  const ar = (iso) => { const c = vm.createContext({ Date: klukka(iso), window: {}, console }); vm.runInContext(les('js/is-snid.js'), c); return { k: hrein(c.window.Ar.kassar()), nu: c.window.Ar.nu() }; };
  assert.deepEqual(ar(NOV), { k: [2023, 2024, 2025, 2026], nu: 2026 });
  assert.deepEqual(ar(DES), { k: [2024, 2025, 2026, 2027], nu: 2026 });
  assert.deepEqual(ar(JAN), { k: [2024, 2025, 2026, 2027], nu: 2027 });
  assert.deepEqual(ar(DES27), { k: [2025, 2026, 2027, 2028], nu: 2027 });
});

/* ── ár skýrslunnar (129 SlokkVisitDate, með 476 óbreyttu) ── */
const K129 = les('js/patches/129-company-total-cost.js');
function dagar(iso, a, ferd, skyrsla) {
  const w = { Date: klukka(iso), console: { log() {}, warn() {} }, setTimeout() {}, addEventListener() {}, document: { getElementById: () => null },
    localStorage: { getItem: (k) => (k === 'slokk_trip_1' ? JSON.stringify(ferd || {}) : null) }, AppSettings: { path: (k) => (k === 'arsskodun_customers' ? { 1: a } : null) } };
  w.window = w; vm.createContext(w);
  vm.runInContext(les('js/patches/476-i-vinnslu-kjarni.js'), w);
  vm.runInContext(brot(K129, '  const MAN_STUTT = [', '  function tripStateKey(') + '\nwindow.fyllaSkyrslu = (k, v) => _skyrslaMan.set(k, v);\n' + brot(K129, '  function _plusOneYearKeepDay(', '\n  }\n') + '\n  }\n', w);
  if (skyrsla) w.fyllaSkyrslu('1', { ar: skyrsla[0], man: skyrsla[1] });
  const V = w.SlokkVisitDate, idag = iso.slice(0, 10);
  const u = (o) => { const g = V.get(1, idag, o), s = V.skodun(1, idag, o); return { m: g.manudur, ar: g.year, sjalf: g.sjalf, sidast: s.sidast, naesta: s.naesta }; };
  return { opna: u(), klara: u({ nyHeimsokn: true }) };
}
const LOKID = { last_year_inspected: 2026, field_inspected_year: 0, inspect_month: 12 };
const OPIN = { last_year_inspected: 2025, field_inspected_year: 2026, inspect_month: 5, steps_meta_2026: { uttekt: { at: '2026-12-15T09:45:14Z' } } };
const IDAG = (d) => ({ m: '', ar: d.slice(0, 4), sjalf: '', sidast: d.slice(0, 10), naesta: (+d.slice(0, 4) + 1) + d.slice(4, 10) });

test('í desember 2026 breytist ekkert: ekkert valið → dagurinn í dag', () => {
  for (const a of [LOKID, OPIN, {}]) { const r = dagar(DES, a); assert.deepEqual(r.opna, IDAG(DES)); assert.deepEqual(r.klara, IDAG(DES)); }
});
test('desemberskoðun 2026 opnuð í janúar: áfram desember 2026, næst desember 2027, aldrei 2028', () => {
  assert.deepEqual(dagar(JAN, LOKID).opna, { m: 'desember', ar: '2026', sjalf: 'skodud', sidast: '2026-12-01', naesta: '2027-12-01' });
});
test('úttekt sem hófst í desember og er kláruð í janúar: desember 2026 á skýrslu og reikningi', () => {
  const v = { m: 'desember', ar: '2026', sjalf: 'opin', sidast: '2026-12-01', naesta: '2027-12-01' };
  const r = dagar(JAN, OPIN); assert.deepEqual(r.opna, v); assert.deepEqual(r.klara, v);
  assert.equal(dagar(JAN, { field_inspected_year: 2026, inspect_month: 11 }).klara.m, 'desember', 'enginn stimpill, staðurinn ekki kominn á tíma 2027 → desember');
});
test('opin úttekt án stimpils: mánuður skýrslunnar ræður; staður sem er kominn á tíma á nýja árinu fær daginn í dag', () => {
  const o = (im) => ({ field_inspected_year: 2026, inspect_month: im }), MARS = '2027-03-10T10:00:00Z';
  const r = dagar(JAN, o(9), null, [2026, 9]); assert.equal(r.opna.m, 'september'); assert.equal(r.klara.sidast, '2026-09-01');
  assert.deepEqual(dagar(JAN, o(1)).klara, IDAG(JAN), 'skoðunarmánuður janúar → ný skoðun 2027');
  assert.deepEqual(dagar(MARS, o(3)).klara, IDAG(MARS)); assert.deepEqual(dagar(MARS, o(8)).klara, IDAG(MARS));
});
test('lokið félag: mánuður skýrslunnar gengur fyrir áætlaða mánuðinum, og skýrsla frá 2025 ræður engu', () => {
  const l = (im) => ({ last_year_inspected: 2026, inspect_month: im });
  assert.equal(dagar(JAN, l(1), null, [2026, 10]).opna.m, 'október'); assert.equal(dagar(JAN, l(11), null, [2026, 12]).opna.m, 'desember');
  assert.equal(dagar(JAN, l(4)).opna.m, 'apríl'); assert.deepEqual(dagar(JAN, l(12), null, [2026, 2]).opna, IDAG(JAN), 'yfir 9 mánuðir → ný skoðun');
  assert.equal(dagar(JAN, l(12), null, [2025, 6]).opna.m, 'desember');
});
test('valinn desember í desember, opnað aftur í janúar: valið ræður', () => {
  const ferd = { skodun_manudur: 'Desember', skodun_manudur_at: '2026-12-20T10:00:00Z', skodun_ym: '2026-12' };
  const r = dagar(JAN, LOKID, ferd).opna; assert.equal(r.ar, '2026'); assert.equal(r.sjalf, ''); assert.equal(r.naesta, '2027-12-01');
});
test('desember valinn í janúar er desember 2026', () => {
  const r = dagar(JAN, {}, { skodun_manudur: 'Desember', skodun_manudur_at: JAN }).klara; assert.equal(r.ar, '2026'); assert.equal(r.naesta, '2027-12-01');
});
test('janúarskoðun 2027: 2027 og næst janúar 2028', () => {
  const val = { skodun_manudur: 'Janúar', skodun_manudur_at: JAN, skodun_ym: '2027-01' };
  for (const a of [{}, LOKID, OPIN]) { const r = dagar(JAN, a, val); assert.equal(r.opna.ar, '2027'); assert.equal(r.klara.naesta, '2028-01-05'); }
  assert.deepEqual(dagar(JAN, { last_year_inspected: 2026, field_inspected_year: 2027, inspect_month: 12 }).opna, IDAG(JAN), 'ný úttekt hafin → dagurinn í dag');
  assert.deepEqual(dagar(JAN, { last_year_inspected: 2026, inspect_month: 1 }).opna, IDAG(JAN), 'síðast í janúar 2026 → ný skoðun');
  assert.deepEqual(dagar(JAN, LOKID).klara, IDAG(JAN), '„Klára heimsókn" á lokuðu ári er ný skoðun');
});
test('dagsetning án ártals úr desember, slegin inn í janúar, er frá síðasta ári; „3.1." er á nýja árinu', () => {
  const f = (d) => dagar(JAN, {}, { skodun_dagsetning: d, skodun_dagsetning_at: JAN }).klara;
  assert.equal(f('28.12.').ar, '2026'); assert.equal(f('28.12.').m, 'desember');
  assert.equal(f('3.1.').ar, '2027'); assert.equal(f('3.1.').sjalf, '');
});
test('gömul opin úttekt (yfir 9 mánaða) ræður ekki lengur', () => assert.deepEqual(dagar(DES27, OPIN).opna, IDAG(DES27)));

/* ── janúar 2027 á borðum og gátt ── */
function gatt(iso, plans, saga) {
  const c = vm.createContext({ Date: klukka(iso), module: { exports: {} }, window: undefined }); vm.runInContext(les('gatt/skodanir.js'), c);
  return hrein(c.module.exports.services({ i_thjonustu: false, plans, saga: saga || [] }, iso.slice(0, 10)));
}
test('gátt: stigleiðsla og úði sem byrja í janúar 2027 eru „að hefjast", svo „komið að" í janúar', () => {
  const st = [{ k: 'stigleidsla', every: 12, month: 1, next: '2027-01-01' }], ud = [{ k: 'vatnsudakerfi', every: 3, month: 1, next: '2027-01-01' }];
  for (const p of [st, ud]) {
    const [s] = gatt(DES, p); assert.equal(s.state, 'start'); assert.equal(s.next, 2027 * 12 + 1);
    assert.equal(gatt(JAN, p)[0].state, 'due');
    assert.equal(gatt('2027-02-05T10:00:00Z', p)[0].state, 'late');
  }
});
test('gátt: gerð stigleiðsluskoðun (nóv. 2026, næst des. 2027) er áfram í skilum og slökkvitæki án sögu vantar áfram gögn', () => {
  assert.equal(gatt(DES, [{ k: 'stigleidsla', every: 12, month: 12, last: '2026-11-30', year: 2026, next: '2027-12-01' }], [{ t: 'st', m: '2026-11' }])[0].state, 'ok');
  assert.equal(gatt(DES, [{ k: 'slokkvitaeki', every: 12, month: 1, next: '2027-01-01' }])[0].state, 'unknown');
});
test('385/549: fyrsta skoðun janúar 2027 telst ekki liðin í desember 2026', () => {
  const S = les('js/patches/385-slokkvikerfi.js');
  const c = vm.createContext({ Date: klukka(DES) });
  vm.runInContext(brot(S, '  function skodunarAr(r)', '\n  function naest(r)') + '\n' + S.match(/  function kominnMan\(r\).*\n/)[0], c);
  assert.equal(c.kominnMan({ ar_nu: 2026, skodunarmanudur: 1, fyrsta_ar: 2027 }), false);
  assert.equal(c.skodunarAr({ ar_nu: 2026, skodunarmanudur: 1, fyrsta_ar: 2027 }), 2027);
  assert.equal(c.kominnMan({ ar_nu: 2026, skodunarmanudur: 11 }), true, 'aðrir óbreyttir');
  assert.equal(c.skodunarAr({ ar_nu: 2026, skodunarmanudur: 11 }), 2026);
});
test('386: ólokin slökkvikerfisskoðun 2026 heldur árinu í janúar, lokin gerir það ekki', async () => {
  const S = les('js/patches/386-slokkvikerfi-skyrsla.js');
  const f = async (rows) => {
    const q = { select: () => q, eq: () => q, in: () => q, order: () => q, limit: async () => ({ data: rows, error: null }) };
    const c = vm.createContext({ Date: klukka(JAN), console, S: {}, _umf: {}, SB: () => ({ from: () => q }) });
    vm.runInContext(S.match(/  function arNu\(\).*\n/)[0] + brot(S, '  async function saekjaSkodun(k)', '\n  }\n') + '\n  }\n', c);
    c.S.rod = await c.saekjaSkodun({ id: 1 }); return c.arNu();
  };
  assert.equal(await f([{ id: 9, ar: 2026, status: 'draft', dags_skodunar: '2026-12-10' }]), 2026);
  assert.equal(await f([{ id: 9, ar: 2026, status: 'draft', created_at: '2026-02-01T00:00:00Z' }]), 2027, 'drög eldri en 9 mánaða');
  assert.equal(await f([{ id: 9, ar: 2026, status: 'final' }]), 2027);
  assert.equal(await f([{ id: 10, ar: 2027, status: 'draft' }, { id: 9, ar: 2026, status: 'draft' }]), 2027);
});
