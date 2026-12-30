// Áramót (24.12.2026): ársdálkar, árssíur og ártalsreitir fylgja líðandi ári. Keyrsla: node --test test/aramot.test.cjs
//
// AF HVERJU: 2023–2026 var talið upp á mörgum stöðum. 1. janúar 2027 hefðu Rekstrarfélög sýnt „með úttekt 2026" sem stöðu
// dagsins, tekjur 2027 lent í reit merktum 2026, síur gleymt nýju ári og gáttin sýnt kúnnanum rangt ár. Föllin eru dregin
// beint úr skránum og keyrð með klukku á 5. janúar 2027 og 24. desember 2026; öll gögn tilbúin (example).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROT = path.join(__dirname, '..');
const les = (f) => fs.readFileSync(path.join(ROT, f), 'utf8').replace(/\r\n/g, '\n');
const brot = (s, fra, til) => { const i = s.indexOf(fra); assert.ok(i >= 0, 'fannst ekki: ' + fra.trim()); const j = s.indexOf(til, i + fra.length); assert.ok(j > i, 'endir fannst ekki: ' + til.trim()); return s.slice(i, j); };
const klukka = (iso) => class extends Date { constructor(...a) { if (a.length) super(...a); else super(iso); } static now() { return new Date(iso).getTime(); } };
const NYAR = '2027-01-05T10:00:00Z', NU = '2026-12-24T10:00:00Z';
function heimur(iso, vidbot) {
  const ctx = vm.createContext(Object.assign({ Date: klukka(iso), window: {}, console }, vidbot));
  vm.runInContext(les('js/is-snid.js') + ';var Ar = window.Ar, isTala = window.isTala;', ctx);
  return ctx;
}
const hrein = (x) => JSON.parse(JSON.stringify(x));

test('Ar: líðandi ár skiptir á miðnætti á íslenskum tíma, óháð tímabelti', () => {
  assert.equal(heimur('2026-12-31T23:59:59Z').Ar.nu(), 2026);
  assert.equal(heimur('2027-01-01T00:00:00Z').Ar.nu(), 2027);
  assert.deepEqual(hrein(heimur(NU).Ar.sidustu(4)), [2023, 2024, 2025, 2026]);
  assert.deepEqual(hrein(heimur(NYAR).Ar.sidustu(4)), [2024, 2025, 2026, 2027]);
});

test('isTala: punktur í þúsundum, komma í aukastöfum, aldrei enskt snið', () => {
  const { isTala } = heimur(NU);
  for (const [inn, ut] of [[12298, '12.298'], [2001.2, '2.001,2'], [1234567.891, '1.234.567,89'], [2.999, '3'], [-5000, '-5.000'], [999, '999'], [0, '0'], ['x', '']]) assert.equal(isTala(inn), ut);
});

/* ── Rekstrarfélög (175) ── */
const S175 = les('js/patches/175-rekstrarfelog.js');
function stada(iso, g) {
  const ctx = heimur(iso, { companyForBld: () => ({ id: 1 }), bldEquipSt: () => g.st || null, digits: (x) => String(x || ''), bldLinkKey: () => 'b', bldAttachKey: () => 'b',
    fileForYearBld: (_m, _k, y) => (g.skrar || {})[y] || null });
  vm.runInContext(S175.includes('function arsStada(') ? brot(S175, '  function arsStada(', '\n  // ---- view rendering') : '', ctx);
  vm.runInContext(brot(S175, '  function computeBldStatus(', '\n  // shared link renderer'), ctx);
  return ctx.computeBldStatus({ kt: '1' }, {}, g.att ? { 1: g.att } : {}, { b: g.hlekkir || {} }, iso.slice(0, 10), {}, {});
}
test('175: „með úttekt" og „vantar" miðast við líðandi ár', () => {
  assert.equal(stada(NU, { hlekkir: { 2026: 'u' } }).cls, 'done');
  assert.equal(stada(NYAR, { hlekkir: { 2026: 'u' } }).cls, 'need', 'skýrsla 2026 er ekki úttekt 2027');
  assert.equal(stada(NYAR, { hlekkir: { 2027: 'u' } }).cls, 'done');
  assert.equal(stada(NYAR, { skrar: { 2027: { name: 's' } } }).cls, 'done');
  assert.equal(stada(NYAR, { hlekkir: { 2024: 'u' } }).cls, 'other');
  assert.equal(stada(NYAR, { skrar: { 2023: { name: 's' } } }).cls, 'other', 'eldri skjöl teljast áfram til gagna');
  assert.equal(stada(NYAR, {}).cls, 'none');
});
test('175: viðhengjafylkið [2024,2025,2026] og last_insp-talningin færast aldrei á nýtt ár', () => {
  const s = stada(NYAR, { att: [1, 1, 1], st: { units: 5, y2024: 5, y2025: 5, y2026: 5, y2027: 5, next: null } });
  assert.equal(s.cls, 'need');
  assert.deepEqual(['2024', '2025', '2026', '2027'].map((y) => s.ar[y].done), [true, true, true, false]);
  assert.equal(s.ar['2026'].rep, true); assert.equal(s.ar['2027'].rep, false);
});
test('175: ekkert ártal er lengur fast í dálkum, síum eða textum', () => {
  for (const t of ["'2023','2024','2025','2026'", 'með úttekt 2026', 'Með úttekt 2026', 'antar 2026', 'Skoðunarár 2023–2026']) assert.ok(!S175.includes(t), t);
});

/* ── Brunakerfi (147) ── */
const S147 = les('js/patches/147-brunakerfi.js');
const bruna = (iso) => { const c = heimur(iso); vm.runInContext(brot(S147, '  const tekjur = (bk, ar)', '\n  let _cache') + ';this.F = { tekjur, nyjustuTekjur, breyttarTekjur };', c); return c.F; };
const reitur = (ar, var_, nu) => ({ dataset: { ar: String(ar) }, defaultValue: var_, value: nu });
test('147: tekjur ársins eru lesnar úr revenue_<ár>, eldra ár sést þar til nýtt er skráð', () => {
  const bk = { revenue_2025: 100, revenue_2026: 200 };
  assert.deepEqual(hrein(bruna(NU).nyjustuTekjur(bk)), { ar: 2026, kr: 200 });
  assert.deepEqual(hrein(bruna(NYAR).nyjustuTekjur({ ...bk, revenue_2027: 300 })), { ar: 2027, kr: 300 });
  assert.deepEqual(hrein(bruna(NYAR).nyjustuTekjur({ ...bk, revenue_2027: 0 })), { ar: 2026, kr: 200 });
  assert.deepEqual(hrein(bruna(NU).nyjustuTekjur({ revenue_2026: 0 })), { ar: null, kr: 0 });
});
test('147: ósnertur reitur fer ekki í vistun; gamalt ár er aldrei skrifað með 0', () => {
  const { breyttarTekjur } = bruna(NYAR);
  assert.deepEqual(hrein(breyttarTekjur([reitur(2026, '200', '200'), reitur(2027, '', '')])), {});
  assert.deepEqual(hrein(breyttarTekjur([reitur(2026, '200', '200'), reitur(2027, '', '450000')])), { revenue_2027: 450000 });
  const vistun = brot(S147, '      const entry = {', '      };');
  assert.ok(vistun.includes("...breyttarTekjur(dlg.querySelectorAll('._bk-tekjur'))"));
  assert.doesNotMatch(S147, /revenue_20\d\d/, 'ekkert fast ár í lykli');
});

/* ── Allir viðskiptavinir (157) ── */
const S157 = les('js/patches/157-allir-vidskiptavinir.js');
function sia(iso, xfilter, listi) {
  const ctx = heimur(iso, { state: { xfilter }, result: listi });
  vm.runInContext(brot(S157, '  const arISiu = ', '\n') + ';this.arISiu = arISiu;', ctx);
  vm.runInContext(brot(S157, "    for (const [teg, svid] of [['uttekt'", '\n\n'), ctx);
  return ctx;
}
test('157: vistuð sía has-uttekt-2026 síar áfram á 2026 og heldur valkosti sínum', () => {
  const L = [{ id: 1, _uttektYears: new Set([2026]) }, { id: 2, _uttektYears: new Set([2027]) }, { id: 3 }];
  for (const iso of [NU, NYAR, '2029-01-05T10:00:00Z']) {
    const c = sia(iso, ['has-uttekt-2026', 'has-gps'], L);
    assert.deepEqual(c.result.map((x) => x.id), [1]);
    assert.ok(c.arISiu('uttekt', 2).includes(2026));
  }
  assert.deepEqual(sia(NYAR, ['has-uttekt-2027'], L).result.map((x) => x.id), [2]);
  assert.deepEqual(hrein(sia(NU, [], L).arISiu('uttekt', 2)), [2025, 2026]);
  assert.deepEqual(hrein(sia(NYAR, [], L).arISiu('docs', 4)), [2024, 2025, 2026, 2027]);
  assert.deepEqual(hrein(sia(NYAR, ['has-docs-2023'], L).arISiu('docs', 4)), [2023, 2024, 2025, 2026, 2027]);
});

/* ── Leiðsögn (161) ── */
test('161: árs-flögur fylgja líðandi ári og vistað eldra ár heldur flögunni', () => {
  const flogur = (iso, year) => { const c = heimur(iso, { _state: { year } }); vm.runInContext(brot(les('js/patches/161-leidsogn.js'), '  function flogurAr() {', '\n  function applyYear('), c); return hrein(c.flogurAr()); };
  assert.deepEqual(flogur(NU, 'all'), ['2024', '2025', '2026']);
  assert.deepEqual(flogur(NYAR, 'all'), ['2025', '2026', '2027']);
  assert.deepEqual(flogur(NYAR, '2024'), ['2024', '2025', '2026', '2027']);
  assert.deepEqual(flogur(NYAR, '2026'), ['2025', '2026', '2027']);
});

/* ── Í vinnslu (228 og 476) ── */
test('228: kláruð ferð síðasta árs verður ekki aftur „Óklárað úttekt vistuð" 1. janúar', () => {
  const S = les('js/patches/228-saved-report-box.js');
  const lokid = (iso, t, lokudAr) => { const c = heimur(iso, { VisitYearLock: { isComplete: (_id, y) => lokudAr.includes(y) } }); c.window.VisitYearLock = c.VisitYearLock; vm.runInContext(brot(S, '  function finished(t, coId){', '\n  function openSummary('), c); return c.finished(t, 1); };
  const sumar = { _ts: Date.parse('2026-06-10T12:00:00Z') }, januar = { _ts: Date.parse('2027-01-03T12:00:00Z') };
  assert.equal(lokid(NU, sumar, [2026]), true);
  assert.equal(lokid(NYAR, sumar, [2026]), true);
  assert.equal(lokid(NYAR, sumar, []), false, 'óklárað verk ársins 2026 sést áfram');
  assert.equal(lokid(NYAR, januar, [2026]), false, 'ný ferð 2027 er opin þótt 2026 sé lokað');
  assert.equal(lokid(NYAR, {}, [2026]), false, 'án tímastimpils ræður líðandi ár eins og áður');
});
test('476: drög sem lokuðust með reikningi í fyrra halda félagi ekki í vinnslu eftir áramót', () => {
  const er = (iso, a, ts) => { const c = heimur(iso, { SavedReports: { has: () => true, summary: () => ({ ts: Date.parse(ts) }) }, AppSettings: { path: (k) => (k === 'arsskodun_customers' ? { 1: a } : null) }, document: { getElementById: () => null }, setTimeout() {}, addEventListener() {} });
    Object.assign(c.window, { SavedReports: c.SavedReports, AppSettings: c.AppSettings, addEventListener() {} }); vm.runInContext(les('js/patches/476-i-vinnslu-kjarni.js'), c); return c.window.IVinnslu.er(1); };
  const buid = { last_year_inspected: 2026, steps_2026: { reikningur: true } };
  assert.equal(er(NU, buid, '2026-06-10T12:00:00Z'), false);
  assert.equal(er(NYAR, buid, '2026-06-10T12:00:00Z'), false);
  assert.equal(er(NYAR, { last_year_inspected: 2026, steps_2026: {} }, '2026-06-10T12:00:00Z'), true, 'reikningur 2026 er eftir');
  assert.equal(er(NYAR, buid, '2027-01-03T12:00:00Z'), true, 'ný drög 2027');
});

test('414: „400þ" búið við hlið „2,0 m.kr" er 0,4 m.kr, ekki 400 m.kr (janúar)', () => {
  const S = les('js/patches/414-ars-efri-a.js'), c = heimur(NYAR);
  vm.runInContext(brot(S, '  function tala(s) {', '\n  function isk('), c);
  assert.equal(c.buidIEiningu('400þ', 'm.kr'), 0.4);
  assert.equal(c.buidIEiningu('2,5M', 'm.kr'), 2.5);
  assert.equal(c.buidIEiningu('12þ', 'þ.kr'), 12);
  assert.equal(c.buidIEiningu('1,6 ', 'm.kr'), 1.6);
  assert.ok(Number.isNaN(c.buidIEiningu('', 'm.kr')));
});

/* ── Vinnusamantekt (489) og kúnnaskrá ── */
test('489: nýir verkstaðir bera saman við árið á undan líka (annars er hver staður nýr í janúar)', () => {
  assert.match(les('js/patches/489-vinnusamantekt.js'), /nyirStadir: \(\) => bhGet\('\/api\/worksites\?year=combined'\)/);
});
test('kunnaskra.html: verkþrepin eru lesin úr steps_<líðandi ár>', () => {
  const s = les('kunnaskra.html');
  assert.doesNotMatch(s, /steps_20\d\d|Rukkað 20\d\d/);
  assert.match(s, /a\['steps_'\+Ar\.nu\(\)\]/);
});

/* ── Kúnnagáttin ── */
test('gátt: þjónninn og viðmótið sýna sama fjögurra ára glugga', () => {
  const gy = (iso, b) => { const c = heimur(iso, { module: { exports: {} } }); vm.runInContext(les('netlify/functions/_gatt-years.cjs'), c); return hrein(c.module.exports.yearsFromDocs(b)); };
  const PORTAL = les('gatt/portal.js');
  const vidmot = (iso, b) => { const c = heimur(iso, { esc: String }); vm.runInContext(brot(PORTAL, '  function yearsFromStatus(b) {', '\n  }\n') + '\n  }\n' + brot(PORTAL, '  function bareSlokkvitaeki(b)', '\n  /* 30.11.2026'), c); const y = c.yearsFromStatus(b); return { y: hrein(y), html: c.inspectionYears({ y, br: true }) }; };
  const b = { ar_slokk: ['2023', '2026', 2027], ar_bru: ['2024'] };
  // Frá 28.12.2026 er næsta ár síðasti kassinn í desember, svo glugginn er sá sami rétt fyrir og eftir áramót.
  assert.deepEqual(gy('2026-11-30T10:00:00Z', b), [['ok', 'no'], ['no', 'ok'], ['no', 'no'], ['ok', 'no']]);
  assert.deepEqual(gy(NU, b), gy(NYAR, b));
  assert.deepEqual(gy(NYAR, b), [['no', 'ok'], ['no', 'no'], ['ok', 'no'], ['ok', 'no']]);
  for (const [iso, arin] of [['2026-11-30T10:00:00Z', ['23', '24', '25', '26']], [NU, ['24', '25', '26', '27']], [NYAR, ['24', '25', '26', '27']]]) {
    const v = vidmot(iso, b);
    assert.deepEqual(v.y, gy(iso, b));
    assert.deepEqual([...v.html.matchAll(/class="yy">’(\d\d)</g)].map((m) => m[1]), arin);
  }
  assert.match(vidmot(NYAR, b).html, /Slökkvitæki 2027: Skýrsla á skrá/);
});

/* ── Talnasnið á sjálfstæðu síðunum ── */
test('gátt, gatt-admin, vefverslun, fenrir og kúnnaskrá: ekkert snið sem fellur í ensku', () => {
  const skrar = ['fenrir.html', 'kunnaskra.html'];
  for (const m of ['gatt', 'gatt-admin', 'vefverslun']) for (const f of fs.readdirSync(path.join(ROT, m))) if (/\.(js|html)$/.test(f)) skrar.push(m + '/' + f);
  for (const f of skrar) {
    const kodi = les(f).split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).map((l) => l.replace(/\/\/ .*$/, '')).join('\n')
      .replace("new Date(t).toLocaleString('is-IS',{day:", '');   // dagsetning í sýnidæminu fenrir.html, ekki tala
    assert.doesNotMatch(kodi, /\.toLocale(Date|Time)?String\(|Intl\.NumberFormat/, f);
  }
  for (const f of ['index.html', 'gatt/index.html', 'gatt-admin/index.html', 'kunnaskra.html', 'fenrir.html']) assert.match(les(f), /<script src="\/js\/is-snid\.js\?v=\d{8}/, f);
});
