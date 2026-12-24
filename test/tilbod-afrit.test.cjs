// Afrit tilboða, vörn gegn yfirskrift og „Gera að sérverði" (579). Keyrsla:
//   node --test test/tilbod-afrit.test.cjs
//
// AF HVERJU: Agnar 16.12.2026: „Tilboðið var gert í kerfinu undir Tilboð … þar ætti að vera skjölin fyrir öll tilboð sem við gerum".
// Brunakerfistilboðið til Center (02.11.) fannst hvergi: formin vistuðu bara línur (ekkert PDF) og vistun skrifaði yfir færslu með
// sama id þótt kúnninn væri breyttur (færslan geymir nú „Papco" með 10 %). Það sem má aldrei bila: (1) tilboð til EINS kúnna er
// aldrei skrifað yfir með tilboði til ANNARS, (2) sama innihald býr ekki til nýtt afrit, (3) afrit lendir á Skjölum rétts félags,
// (4) bilun í vörn/afriti stöðvar aldrei vistunina, (5) „Gera að sérverði" skráir aðeins línur sem eru frábrugðnar því sem gildir
// og sleppir línum sem sérverð getur ekki lýst (hærra en listaverð, ekki á skrá).
// Gögnin hér eru TILBÚIN — engin raunveruleg kjör viðskiptavinar eiga heima í opinberu repói.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ROT = path.join(__dirname, '..');
const les = (p) => fs.readFileSync(path.join(ROT, p), 'utf8');

function hlada(extra) {
  const w = Object.assign({ console: { log() {}, warn() {} }, File, setTimeout: () => 0, document: { addEventListener() {}, getElementById: () => null } }, extra || {});
  w.window = w; w.self = w;
  vm.createContext(w);
  vm.runInContext(les('js/patches/579-tilbod-afrit.js'), w, { filename: '579.js' });
  return w;
}
const W = hlada(), T = W.TilbodAfrit;

const A = { id: 'T1', date: '2026-11-02', customer: { nafn: 'Félag A ehf', kennitala: '111111-1119' }, lines: [{ n: 'Skoðun á handboðum', verd: 1000, afsl: 20, magn: 5 }], total_disc: 0, updated_at: 'a' };

test('annarKunni: annað nafn og önnur kennitala = annar kúnni; sama kennitala eða sama nafn = sami', () => {
  assert.equal(T.annarKunni({ nafn: 'Center Hótel', kennitala: '450905-1430' }, { nafn: 'Papco', kennitala: '' }), true);
  assert.equal(T.annarKunni({ nafn: 'Center Hótel', kennitala: '450905-1430' }, { nafn: 'Papco ehf', kennitala: '581200-3340' }), true);
  assert.equal(T.annarKunni({ nafn: 'Center Hótel', kennitala: '450905-1430' }, { nafn: 'Center Hotels ehf.', kennitala: '4509051430' }), false, 'sama kennitala');
  assert.equal(T.annarKunni({ nafn: 'Félag  A EHF' }, { nafn: 'félag a ehf' }), false);
  assert.equal(T.annarKunni({ nafn: '' }, { nafn: 'X' }), false, 'vantar nafn → engin ályktun');
  assert.equal(T.annarKunni(null, { nafn: 'X' }), false);
});

test('vernda: nýtt tilboð og óbreytt tilboð fara beint í gegn, breytt tilboð sama kúnna skrifast yfir', () => {
  const nytt = { id: 'T2', date: '2026-12-01', customer: { nafn: 'Félag B' }, lines: [] };
  let v = T.vernda([A], [nytt, A]);
  assert.equal(v.arr.length, 2); assert.deepEqual(Array.from(v.breytt.map((x) => x.id)), ['T2']); assert.equal(v.forkad.length, 0);
  const a2 = Object.assign({}, A, { total_disc: 5, updated_at: 'b' });
  v = T.vernda([A], [a2]);
  assert.equal(v.arr.length, 1); assert.equal(v.arr[0].total_disc, 5); assert.equal(v.breytt.length, 1);
  const bara = Object.assign({}, A, { updated_at: 'c' });
  v = T.vernda([A], [bara]);
  assert.equal(v.breytt.length, 0, 'aðeins updated_at breyttist → ekkert afrit');
});

test('vernda: tilboði breytt yfir á ANNAN kúnna → nýtt tilboð, fyrra stendur óbreytt (Center → Papco)', () => {
  const papco = Object.assign({}, A, { customer: { nafn: 'Papco', kennitala: '' }, total_disc: 10, updated_at: 'z' });
  const v = T.vernda([A], [papco], () => 'T999');
  assert.equal(v.arr.length, 2);
  assert.equal(v.arr[0].id, 'T999'); assert.equal(v.arr[0].customer.nafn, 'Papco');
  const gamla = v.arr.find((x) => x.id === 'T1');
  assert.equal(gamla.customer.nafn, 'Félag A ehf'); assert.equal(gamla.total_disc, 0, 'fyrra tilboðið er óbreytt');
  assert.equal(v.forkad.length, 1); assert.equal(v.forkad[0].fra.id, 'T1'); assert.equal(v.forkad[0].til.id, 'T999');
  assert.deepEqual(Array.from(v.breytt.map((x) => x.id)), ['T999']);
});

test('vernda: eyðing endurvekur ekki tilboð', () => {
  const v = T.vernda([A, { id: 'T5', customer: { nafn: 'Y' }, lines: [] }], [A]);
  assert.equal(v.arr.length, 1); assert.equal(v.breytt.length, 0);
});

// ── tilServerd ──────────────────────────────────────────────────────────────
const CTX = { brunakerfi: [
  { lykill: 'b:skoðun á handboðum', nafn: 'Skoðun á handboðum', list: 1210, verd: 968 },
  { lykill: 'b:skoðun á bjöllum / sírenum', nafn: 'Skoðun á bjöllum / sírenum', list: 1210, verd: 968 },
  { lykill: 'b:akstur', nafn: 'Akstur', list: 3000, verd: 3000 },
] , vorur: [{ id: 7, nafn: '6L léttvatn yfirferð', verd_an_vsk: 4000 }], nuVara: { 7: 3200 } };
const bk = (lines, td) => ({ type: 'brunakerfi', id: 'T1', date: '2026-11-02', total_disc: td || 0, lines });

test('tilServerd: aðeins línur sem eru ÖNNUR en gilda; prósenta þegar tilboðið byggir á listaverði, annars fast verð', () => {
  const r = T.tilServerd(bk([
    { n: 'Skoðun á handboðum', verd: 1210, afsl: 20, magn: 3 },            // = 968 sem gildir → sleppt
    { n: 'Skoðun á bjöllum / sírenum', verd: 1210, afsl: 35, magn: 3 },     // 786,5 → prósenta 35
    { n: 'Akstur', verd: 2500, afsl: 0, magn: 1, stakt: true },             // annað listaverð → fast verð 2.500
  ]), CTX);
  assert.equal(r.breytingar.length, 2);
  const bj = r.breytingar.find((b) => /bjöllum/.test(b.nafn)); assert.equal(bj.pct, 35); assert.equal(bj.lykill, 'b:skoðun á bjöllum / sírenum');
  const ak = r.breytingar.find((b) => b.nafn === 'Akstur'); assert.equal(ak.verd, 2500); assert.equal(ak.pct, undefined);
});

test('tilServerd: heildarafsláttur tilboðsins er tekinn með í verðið', () => {
  const r = T.tilServerd(bk([{ n: 'Skoðun á bjöllum / sírenum', verd: 1210, afsl: 0, magn: 3 }], 35), CTX);
  assert.equal(r.breytingar[0].pct, 35, '35 % heildarafsláttur á listaverð = 35 % sérverð');
  const eins = T.tilServerd(bk([{ n: 'Skoðun á bjöllum / sírenum', verd: 1210, afsl: 0, magn: 3 }], 20), CTX);
  assert.equal(eins.breytingar.length, 0, '20 % = 968 sem gildir nú → ekkert að skrá');
});

test('tilServerd: hærra en listaverð og línur utan skrár eru SLEPPT með ástæðu — ekkert skráð', () => {
  const r = T.tilServerd(bk([
    { n: 'Akstur', verd: 4000, afsl: 0, magn: 1 },
    { n: 'Lína sem er ekki til', verd: 100, afsl: 0, magn: 1 },
    { n: 'Skoðun á handboðum', verd: 0, afsl: 0, magn: 1 },
  ]), CTX);
  assert.equal(r.breytingar.length, 0);
  assert.equal(r.ospurt.length, 2);
  assert.match(r.ospurt[0].astaeda, /hærra en listaverð/);
  assert.match(r.ospurt[1].astaeda, /ekki á brunakerfisverðskránni/);
});

test('tilServerd: tilboðsverð HÆRRA en það sem félagið fær nú er ekki skráð (eldra tilboð sem seinna var bætt)', () => {
  const r = T.tilServerd(bk([{ n: 'Skoðun á bjöllum / sírenum', verd: 1210, afsl: 10, magn: 3 }]), CTX);   // 1.089 > 968 sem gildir nú
  assert.equal(r.breytingar.length, 0);
  assert.equal(r.ospurt.length, 1);
  assert.match(r.ospurt[0].astaeda, /hærra en það sem félagið fær nú/);
});

test('tilServerd: slökkvitækjatilboð varpast á vöru eftir heiti (v:<id>), óþekkt vara er sleppt', () => {
  const r = T.tilServerd({ type: 'serverd', date: '2026-12-01', id: 'V1', lines: [
    { h: 'Slökkvitækjaþjónusta', heading: true },
    { n: '6L Léttvatn  yfirferð', full: 4000, afsl: 30, include: true },
    { n: 'Óþekkt vara', full: 1000, afsl: 10 },
  ] }, CTX);
  assert.equal(r.breytingar.length, 1);
  assert.equal(r.breytingar[0].lykill, 'v:7'); assert.equal(r.breytingar[0].pct, 30);
  assert.equal(r.ospurt.length, 1);
});

// ── afrit ───────────────────────────────────────────────────────────────────
function umhverfi(rf) {
  const uploads = [], lista = {};
  const sb = { from: (t) => ({ select: () => ({
    in: () => ({ limit: async () => ({ data: t === 'customers_base' ? (rf && rf.kt ? [{ id: 1, rekstrarfelag: rf.felag }] : []) : [], error: null }) }),
    not: () => ({ order: () => ({ range: async (fra, til) => ({ data: (t === 'customers_base' && rf ? [...Array.from({ length: 1000 }, (_, i) => ({ id: i, rekstrarfelag: 'Colas' })), { id: 1000, rekstrarfelag: rf.felag }] : []).slice(fra, til + 1), error: null }) }) }),
  }) }) };
  const CompanyAttachments = {
    list: (k) => lista[k] || [],
    upload: async (k, file, opts) => { const m = Object.assign({ name: file.name, kind: opts.kind }, opts.extra); (lista[k] = lista[k] || []).unshift(m); uploads.push({ k, file, opts }); return m; },
  };
  // sama fletting og DB.fetchAll (js/db.js): félagið í gögnunum er í röð 1001, svo eitt ópagað kall fyndi það ekki
  const fetchAll = async (f) => { let ut = []; for (let i = 0; ; i += 1000) { const r = await f(i, i + 999); if (r.error) throw r.error; ut = ut.concat(r.data); if (r.data.length < 1000) return ut; } };
  const w = hlada({ DB: { sb, fetchAll }, CompanyAttachments });
  return { w, uploads, lista };
}
const O = { id: 'T9', date: '2026-11-02', type: 'brunakerfi', customer: { nafn: 'Center Hótel', kennitala: '450905-1430' }, lines: [{ n: 'X', verd: 1, magn: 1 }] };

test('afrita: afrit fer á Skjöl rekstrarfélagsins, ber tilbod_id + hash og nafn sem endar á .tilbod.json', async () => {
  const { w, uploads } = umhverfi({ felag: 'Center Hótel', kt: true });
  const m = await w.TilbodAfrit.afrita('brunakerfi', O, '<html>TILBOÐ</html>');
  assert.ok(m);
  assert.equal(uploads.length, 1);
  assert.equal(uploads[0].k, 'rf:Center Hótel');
  assert.match(uploads[0].file.name, /^Tilboð - Center Hótel - Brunaviðvörunarkerfi - 2026-11-02 - v\d+\.tilbod\.json$/);
  assert.equal(uploads[0].opts.extra.tilbod_id, 'T9');
  const p = JSON.parse(await uploads[0].file.text());
  assert.equal(p.html, '<html>TILBOÐ</html>'); assert.equal(p.offer.id, 'T9');
});

test('afrita: sama innihald tvisvar býr ekki til nýtt afrit; breytt innihald gerir það', async () => {
  const { w, uploads } = umhverfi({ felag: 'Center Hótel', kt: true });
  await w.TilbodAfrit.afrita('brunakerfi', O, 'h');
  assert.equal(await w.TilbodAfrit.afrita('brunakerfi', Object.assign({}, O, { updated_at: 'annað' }), 'h'), null);
  await w.TilbodAfrit.afrita('brunakerfi', Object.assign({}, O, { total_disc: 5 }), 'h');
  assert.equal(uploads.length, 2);
});

test('afrita: kúnni án rekstrarfélags og án kennitölu → tilbod:<nafn> (ekki glatað)', async () => {
  const { w, uploads } = umhverfi(null);   // ekkert rekstrarfélag til
  await w.TilbodAfrit.afrita('slokkvitaeki', { id: 'S1', date: '2026-12-01', customer: { nafn: 'Nýr Kúnni' }, lines: [] }, '');
  assert.match(uploads[0].k, /^tilbod:nyrkunni$/);   // Nýr Kúnni → ASCII-lykill
});

test('lykill: tilboð án kennitölu finnur rekstrarfélag eftir nafni (án broddstafa), líka þegar nafnið hefst á félagsnafninu', async () => {
  const { w } = umhverfi({ felag: 'Center Hótel', kt: false });
  const k1 = await w.TilbodAfrit.lykill({ nafn: 'Center Hotel' });
  assert.equal(k1.key, 'rf:Center Hótel'); assert.equal(k1.felag, 'Center Hótel');
  const k2 = await w.TilbodAfrit.lykill({ nafn: 'Center Hótel - Miðgarður' });
  assert.equal(k2.felag, 'Center Hótel');
  const k3 = await w.TilbodAfrit.lykill({ nafn: 'Centerinn ehf' });
  assert.equal(k3.felag, null, 'orðamörk: „centerinn" er ekki „center hotel"');
  const k4 = await w.TilbodAfrit.lykill({ nafn: 'Colas Ísland' });
  assert.equal(k4.felag, 'Colas');
});
test('felagAfNafni: lengsta félagsnafn vinnur og hlutar úr orði teljast ekki', () => {
  assert.equal(T.felagAfNafni('Heimaleiga Bríetartún', ['Heimaleiga', 'Heim']), 'Heimaleiga');
  assert.equal(T.felagAfNafni('Heimaleigan', ['Heimaleiga']), null);
  assert.equal(T.felagAfNafni('', ['X']), null);
});

test('afrita: bilun kastar aldrei (vistun tilboðs má ekki stöðvast)', async () => {
  const { w } = umhverfi({ felag: 'X', kt: true });
  w.CompanyAttachments.upload = async () => { throw new Error('geymsla niðri'); };
  assert.equal(await w.TilbodAfrit.afrita('brunakerfi', O, 'h'), null);
});

test('eftirVistun: afrit í röð fyrir hverja breytta færslu og tilkynning þegar tilboð var vistað sem nýtt', async () => {
  const { w, uploads } = umhverfi({ felag: 'Center Hótel', kt: true });
  const raunv = [];
  w.TilbodAfrit.eftirVistun('brunakerfi', { breytt: [O, Object.assign({}, O, { id: 'T10' })], forkad: [] }, (t, o) => { raunv.push(o.id); return 'h'; });
  await new Promise((r) => setImmediate(r)); await new Promise((r) => setImmediate(r));
  assert.deepEqual(Array.from(raunv), ['T9', 'T10']);
  assert.equal(uploads.length, 2);
});

test('tengingar: 200 og 201 nota vörnina á skrifleiðunum, 111 tekur við auka-reitum, hubbinn hefur Afrit og Sérverð, skriftan er í index.html', () => {
  const s200 = les('js/patches/200-brunakerfi-tilbod.js'), s201 = les('js/patches/201-tilbod-hub.js');
  assert.match(s200, /TilbodAfrit\.vernda\(getOffers\(\), arr\)/);
  assert.match(s200, /eftirVistun\('brunakerfi', v/);
  assert.match(s200, /html: offerHtml/);
  assert.match(s201, /skrifaMedAfriti\(KEY, getHub\(\), arr, null\)/);
  assert.match(s201, /skrifaMedAfriti\(BK_KEY, getBk\(\), arr, 'brunakerfi'\)/);
  assert.match(s201, /data-act="afrit"/); assert.match(s201, /data-act="serverd"/);
  assert.match(s201, /TilbodHub = \{ open: go, render, skra, tol, htmlFor/);
  assert.match(les('js/patches/111-company-attachments.js'), /opts\.extra/);
  assert.match(les('index.html'), /js\/patches\/579-tilbod-afrit\.js\?v=/);
});
