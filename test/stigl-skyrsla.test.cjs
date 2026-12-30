// Próf á skýrsluformi stigleiðslu (30.11.2026): 543 formið, 544 PDF-ið, gáttin sýnir. Keyrsla:
//   node --test test/stigl-skyrsla.test.cjs
//
// AF HVERJU: Agnar 30.11.2026: „síðan vantar eitthvað skýrsluform líka". Kúnninn sér skýrsluna í opinni gátt, svo það sem má
// aldrei bila:
//   1. yfirferð án skoðunardags er undirbúningur — engin skýrsluröð; með degi → doc_type 'stigleidsla', ein röð per ár;
//   2. ómetinn liður prentast „Ekki metið" — aldrei sem í lagi; „Á ekki við" er eigin niðurstaða;
//   3. þrýstiprófun fylgir AÐEINS 5 ára yfirferð og aðeins skráð gildi prentast (engin tala fastsett í kóðanum);
//   4. hver strengur í PDF-inu er Latin-1 (Helvetica);
//   5. slóðin ber slembihluta og er undir eigin forskeyti staðarins; eyðing snertir ekkert annað;
//   6. gáttin telur ÚTTÖK í stigleiðsluskýrslu — aldrei tækjafjölda staðarins — og merkir hana „Stigleiðsla";
//   7. prófíllinn (500) á flipann 'st' og kaflann '#_st543'; grunnurinn leyfir tegundina og kveikjan gerir hana að atburði.
// Patcharnir eru keyrðir eins og þeir fara í loftið. Öll gögn tilbúin.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROT = path.join(__dirname, '..');
const les = (p) => fs.readFileSync(path.join(ROT, p), 'utf8');
const SRC541 = les('js/patches/541-uda-skyrsla-pdf.js');
const SRC543 = les('js/patches/543-stigleidsla-vinnuform.js');
const SRC544 = les('js/patches/544-stigl-skyrsla-pdf.js');
const GATT = les('netlify/functions/gatt.cjs');
const PORTAL = les('gatt/portal.js');
const P500 = les('js/patches/500-profill-i.js');
const INDEX = les('index.html');
const SQL = les('sql/2026-11-30_skyrsla_atburdur_ur_kerfi.sql');

function vafri() {
  const noop = () => {};
  const el = () => ({ id: '', textContent: '', innerHTML: '', style: {}, dataset: {}, appendChild: noop, insertBefore: noop, addEventListener: noop, setAttribute: noop, querySelector: () => null, querySelectorAll: () => [], remove: noop, contains: () => false, firstChild: null, parentNode: null });
  const document = { readyState: 'complete', addEventListener: noop, dispatchEvent: noop, getElementById: () => null, createElement: el, head: el(), documentElement: el(), body: el(), activeElement: null };
  const w = { document, console: { log: noop, warn: noop, error: noop }, setTimeout: () => 0, setInterval: () => 0, clearTimeout: noop, Date, Math, JSON, Object, Array, String, Number, RegExp, Map, Set, WeakSet, Promise, Uint8Array, parseInt, parseFloat, isFinite, Error, CustomEvent: function () {}, MutationObserver: function () { this.observe = noop; }, SUPABASE_URL: 'https://x.supabase.co' };
  w.window = w;
  vm.createContext(w);
  vm.runInContext(SRC541, w, { filename: '541.js' });
  vm.runInContext(SRC543, w, { filename: '543.js' });
  vm.runInContext(SRC544, w, { filename: '544.js' });
  assert.ok(w.StiglVinnuform && w.StiglSkyrslaPdf && w.UdaSkyrslaPdf.tol, 'patcharnir skráðu sig og 541 ber verkfærin');
  return w;
}
const W = vafri();
const SV = W.StiglVinnuform, SP = W.StiglSkyrslaPdf;
const P = (x) => JSON.parse(JSON.stringify(x));

const CO = { id: 195, nafn: 'Prófhótel – Norðurhús', customer_base_id: 146, heimilisfang: 'Prófstræti 1', postnumer: '101 Reykjavík' };
const VF = () => SV.vfUr({ kerfi: { tegund: 'thurr', fjoldi: 2, inntak: 'Við aðalinngang, tæming í kjallara', tengi: 'DN 80 / Storz B', thrystingur: '10', sidasta_prof: '2022-05-10' } });
function yfirferd(teg) {
  const atridi = {}; SV.ATRIDI.forEach((a, i) => { atridi[a[0]] = i < 8 ? 'ok' : (i === 8 ? 'ath' : (i === 9 ? 'na' : '')); });   // 8 ok · 1 ath · 1 á ekki við · 2 ómetin
  return { dags: '2026-12-03', madur: 'Prófari Prófsson', teg, atridi,
    uttok: [{ st: 'Jarðhæð', v: 'ok', nota: '' }, { st: '2. hæð', v: 'ath', nota: 'Lok vantar' }, { st: '3. hæð', v: '', nota: '' }],
    prof: { thr: '12,5', timi: '2', upphaf: '12,5', lok: '12,4', leki: 'nei', hvar: '', pipari: 'Pípari Pípuson' },
    nid: 'ath', urbot: '2027-01-15', afrit: true, nota: 'Skipta um lok á 2. hæð.' };
}
const rodin = (teg) => SV.skjalRod(195, CO, VF(), 2026, yfirferd(teg));
const ctx = () => ({ co: CO, k: '2026', atridi: SV.ATRIDI, manudur: 12, br: { felag: 'Prófþjónustan ehf.', heimili: 'Þjónustugata 2', simi: '555 0000', netfang: 'prof@example.is' } });

function gerviDoc() {
  const d = { texts: [], pages: 1 };
  ['setFont', 'setFontSize', 'setTextColor', 'setDrawColor', 'setLineWidth', 'setFillColor', 'rect', 'line', 'addImage'].forEach((m) => { d[m] = () => {}; });
  d.text = (s) => { (Array.isArray(s) ? s : [s]).forEach((x) => d.texts.push(String(x))); };
  d.addPage = () => { d.pages++; };
  d.getTextWidth = (s) => String(s).length * 4.2;
  d.splitTextToSize = (s, w) => { const n = Math.max(8, Math.floor(w / 4.2)); const out = []; String(s).split('\n').forEach((l) => { for (let i = 0; i < Math.max(1, l.length); i += n) out.push(l.slice(i, i + n)); }); return out; };
  d.output = () => 'blob';
  return d;
}

test('1 · skjalRod: án skoðunardags engin röð; með degi doc_type stigleidsla, ár og mánuður úr deginum, eigin found_by', () => {
  const an = Object.assign(yfirferd('arleg'), { dags: '' });
  assert.equal(SV.skjalRod(195, CO, VF(), 2026, an), null, 'undirbúningur á enga skýrsluröð');
  const r = rodin('arleg');
  assert.equal(r.doc_type, 'stigleidsla'); assert.equal(r.year, 2026); assert.equal(r.doc_date, '2026-12-03'); assert.equal(r.skodun_ar_man, '2026-12');
  assert.equal(r.fyrirtaeki_id, 195); assert.equal(r.customer_base_id, 146); assert.equal(r.customer_name, CO.nafn);
  assert.equal(r.source, 'app'); assert.equal(r.found_by, 'vinnuform-543'); assert.equal(r.is_duplicate, false);
  assert.equal(r.skyrsla_vidbot.k, '2026'); assert.equal(r.skyrsla_vidbot.uttok.length, 3);
  assert.match(r.notes, /8\/12 í lagi · 1 með athugasemd · 3 úttök \(1 með athugasemd\) · niðurstaða: Athugasemdir/);
});

test('2 · þrýstiprófun fylgir aðeins 5 ára yfirferð — í röðinni og í efninu', () => {
  assert.equal(rodin('arleg').skyrsla_vidbot.prof, undefined, 'árleg yfirferð ber enga þrýstiprófun þótt reitir hafi verið fylltir');
  const r5 = rodin('5ara');
  assert.equal(r5.skyrsla_vidbot.prof.thr, '12,5');
  assert.equal(SP.efni(rodin('arleg'), ctx()).prof, null);
  const e5 = SP.efni(r5, ctx());
  assert.equal(e5.undir, '5 ÁRA YFIRFERÐ MEÐ ÞRÝSTIPRÓFUN');
  assert.deepEqual(P(e5.prof.map((x) => x[1])), ['12,5 bör', '2 klst.', '12,5 bör', '12,4 bör', 'Nei', 'Pípari Pípuson']);
  // auðir reitir prentast „—": engin tala er fastsett í kóðanum
  const tomt = SV.skjalRod(195, CO, VF(), 2026, Object.assign(yfirferd('5ara'), { prof: {} }));
  assert.deepEqual(P(SP.efni(tomt, ctx()).prof.map((x) => x[1])), ['—', '—', '—', '—', '—', '—']);
  assert.ok(!/\b(10|12[.,]5|25)\s*(bar|bör)/.test(SRC543 + SRC544), 'enginn fastsettur prófunarþrýstingur í kóðanum');
});

test('3 · efni: ómetið = „Ekki metið", „Á ekki við" er eigin niðurstaða, samantekt telur rétt, úttök og niðurstaða með', () => {
  const e = SP.efni(rodin('arleg'), ctx());
  assert.equal(e.titill, 'YFIRFERÐ STIGLEIÐSLU'); assert.equal(e.undir, 'ÁRLEG YFIRFERÐ OG ÞJÓNUSTA'); assert.equal(e.ar, '2026');
  assert.deepEqual(P(e.lidir.map((l) => l.texti)), ['Í lagi', 'Í lagi', 'Í lagi', 'Í lagi', 'Í lagi', 'Í lagi', 'Í lagi', 'Í lagi', 'Athugasemd', 'Á ekki við', 'Ekki metið', 'Ekki metið']);
  assert.equal(e.samantekt, '8 af 12 atriðum í lagi · 1 með athugasemd · 1 á ekki við · 2 ekki metið · 3 úttök (1 með athugasemd)');
  assert.deepEqual(P(e.uttok.map((u) => [u.stadur, u.texti, u.nota])), [['Jarðhæð', 'Í lagi', ''], ['2. hæð', 'Athugasemd', 'Lok vantar'], ['3. hæð', 'Ekki metið', '']]);
  assert.deepEqual(P(e.ath), [SV.ATRIDI[8][2], 'Úttak 2. hæð: Lok vantar']);
  assert.equal(e.nid, 'ath'); assert.equal(e.urbot, '15/01/2027'); assert.equal(e.afrit, true);
  assert.equal(e.vinstri[0][1], CO.nafn); assert.equal(e.vinstri[1][1], 'Prófstræti 1, 101 Reykjavík'); assert.equal(e.vinstri[2][1], 'Þurr stigleiðsla · 2 stk · tengi DN 80 / Storz B');
  assert.equal(e.haegri[0][1], '03/12/2026'); assert.equal(e.haegri[1][1], 'Prófari Prófsson'); assert.equal(e.haegri[2][1], '10 bör'); assert.equal(e.haegri[3][1], '10/05/2022');
  assert.equal(e.haegri[4][1], 'desember 2027'); assert.equal(e.haegri[5][1], 'Prófþjónustan ehf.');
  // tómt form: ekkert verður „í lagi" af sjálfu sér
  const tom = SP.efni(SV.skjalRod(195, CO, SV.vfUr({}), 2026, { dags: '2026-12-03' }), ctx());
  assert.equal(tom.nOk, 0); assert.equal(tom.nEkki, 12); assert.equal(tom.nid, ''); assert.equal(tom.nidTexti, 'EKKI SKRÁÐ'); assert.equal(tom.haegri[2][1], 'óskráð');
});

test('4 · teikning: allir strengir Latin-1, lykiltextar með, löng skýrsla brotnar á nýja síðu', () => {
  const d = gerviDoc();
  SP.teikna(d, SP.efni(rodin('5ara'), ctx()), null);
  const allt = d.texts.join('\n');
  assert.ok(d.texts.length > 60, 'skýrslan teiknaðist');
  d.texts.forEach((t) => { for (const ch of t) assert.ok(ch === '\n' || ch.charCodeAt(0) <= 0xff, 'utan Latin-1: ' + JSON.stringify(ch) + ' í ' + JSON.stringify(t)); });
  ['YFIRFERÐ STIGLEIÐSLU', 'Prófari Prófsson', 'Ekki metið', 'Á ekki við', 'ATHUGASEMDIR - ÚRBÓTA ÞÖRF', 'Úrbótum lokið fyrir: 15/01/2027', 'Afrit sent slökkviliði', '12,4 bör', 'Móttekið af hálfu eiganda', 'F.h. Prófþjónustan ehf.']
    .forEach((s) => assert.ok(allt.includes(s), 'vantar í PDF: ' + s));
  assert.ok(/112\/2012/.test(allt), 'fyrirvarinn vísar í reglugerðina');
  // 60 úttök → fleiri en ein síða, ekkert tapast
  const morg = Object.assign(yfirferd('arleg'), { uttok: Array.from({ length: 60 }, (_, i) => ({ st: (i + 1) + '. hæð', v: 'ok', nota: '' })) });
  const d2 = gerviDoc();
  SP.teikna(d2, SP.efni(SV.skjalRod(195, CO, VF(), 2026, morg), ctx()), null);
  assert.ok(d2.pages >= 2, 'löng skýrsla fór á fleiri síður'); assert.ok(d2.texts.includes('60. hæð'));
});

test('5 · geymslan: slóð undir eigin forskeyti staðarins með slembihluta; eyðing snertir ekkert annað', async () => {
  assert.equal(SP.BUCKET, 'samningar'); assert.equal(SP.FOLDER, 'stigleidsla-skyrslur');
  assert.ok(SP.erOkkarSlod('samningar/stigleidsla-skyrslur/195/2026_abcdef0123456789.pdf', 195));
  assert.ok(!SP.erOkkarSlod('samningar/stigleidsla-skyrslur/196/2026_abcdef0123456789.pdf', 195), 'annar staður');
  assert.ok(!SP.erOkkarSlod('samningar/udakerfi-skyrslur/195/2026-Q4_x.pdf', 195), 'önnur skýrslutegund');
  assert.ok(!SP.erOkkarSlod('samningar/stigleidsla-skyrslur/195/', 195), 'mappan sjálf');
  assert.equal(await SP.eyda('samningar/reikningar/R-1.pdf', 195), false, 'eyðir aldrei utan eigin forskeytis');
  assert.match(SRC544, /path = FOLDER \+ '\/' \+ \(\+fid\) \+ '\/' \+ k \+ '_' \+ t\.slembi\(\) \+ '\.pdf'/);
  assert.match(SRC544, /upsert: false/);
  assert.equal(SP.slod('samningar/stigleidsla-skyrslur/195/2026_ab.pdf'), 'https://x.supabase.co/storage/v1/object/public/samningar/stigleidsla-skyrslur/195/2026_ab.pdf');
});

test('6 · 543: röðin fer inn með berum storage_path, PDF fyrst, eldra PDF eytt eftir á; aðildin lesin úr viewinu, ekki blobbi', () => {
  assert.match(SRC543, /rod\.storage_path = null;\s+if \(PDF && PDF\.vista\)/);
  const iVista = SRC543.indexOf('rod.storage_path = await PDF.vista'), iInsert = SRC543.indexOf(".from('customer_documents').insert(rod)"), iEyda = SRC543.lastIndexOf('for (const sp of gomlu) { if (sp !== rod.storage_path)');
  assert.ok(iVista > 0 && iInsert > iVista && iEyda > iInsert, 'röð aðgerða: PDF → röð → eldra PDF burt');
  assert.match(SRC543, /from\('v_thjonusta_stada'\)/); assert.ok(!/from\('stadur_kerfi'\)/.test(SRC543), 'formið les ekki stadur_kerfi');
  assert.ok(!/\.from\('(thjonusta|stadur_atburdir)'\)/.test(SRC543), 'formið skrifar hvorki thjonusta né atburði beint (R7, kveikjan sér um atburðinn)');
  assert.match(SRC543, /\.delete\(\)\.in\('id', ids\)\.eq\('found_by', FOUND_BY\)/, 'eyðir aðeins röðum sem formið bjó til');
});

test('7 · gáttin: stigleiðsluskýrsla er skýrsla kúnnans, telur úttök (aldrei tæki staðarins), sagan þekkir hana', () => {
  assert.match(GATT, /const REPORT_TYPES = \['uttektarskyrsla', 'brunakerfi', 'vatnsudakerfi', 'stigleidsla', 'neydarlysing'\];/);
  assert.match(GATT, /stigleidsla: 'úttök'/); assert.match(GATT, /stigleidsla: 'st'/);
  const iSt = GATT.indexOf("if (d.doc_type === 'stigleidsla')"), iTaeki = GATT.indexOf('if (d.skyrsla_taeki_alls != null) return d.skyrsla_taeki_alls;'), iFact = GATT.indexOf('const ft = factTotById[d.fyrirtaeki_id]');
  assert.ok(iSt > 0 && iSt < iTaeki && iTaeki < iFact, 'stigleiðsla er afgreidd á undan tækjatalningunni');
  assert.match(PORTAL, /stigleidsla: 'Stigleiðsla'/); assert.match(PORTAL, /st: 'Stigleiðsla'/); assert.match(PORTAL, /class="tb st"/);
  assert.match(les('gatt/index.html'), /\.tb\.st\{/);
});

test('8 · prófíll, hleðsla og grunnur: flipinn st, kaflinn #_st543, skriftumerkin, tegundin leyfð og kveikjan til', () => {
  assert.match(P500, /\['st', 'Stigleiðsla'\]/); assert.match(P500, /\['#_st543', 'st'\]/);
  assert.match(P500, /\[data-p2tab="st"\] > \[data-p2t\]:not\(\[data-p2t~="st"\]\)/);
  assert.match(P500, /StiglVinnuform\.stada/); assert.match(P500, /st543:uppfaert/);
  assert.match(INDEX, /543-stigleidsla-vinnuform\.js\?v=/); assert.match(INDEX, /544-stigl-skyrsla-pdf\.js\?v=/);
  assert.match(SQL, /'vatnsudakerfi','stigleidsla'\]\)\)/, 'doc_type-skorðan leyfir stigleidsla');
  assert.match(SQL, /create trigger trg_cd_skyrsla_atburdur\b/); assert.match(SQL, /when \(new\.doc_type not in \('reikningur','samningur','uttektarskyrsla','brunakerfi'\)\)/, 'reikningaleiðin kallar fallið aldrei');
  assert.match(SQL, /exception when others then/, 'kveikjan stöðvar aldrei vistun');
});

// ── gatt.cjs keyrt sem fall með gervi-_portal (sama beisli og test/uda-skyrsla-pdf.test.cjs): engin tenging, fast gagnamengi ──
async function gattSvar(fixtures) {
  const FN = path.join(ROT, 'netlify/functions');
  const portalPath = require.resolve(path.join(FN, '_portal.cjs'));
  const gattPath = require.resolve(path.join(FN, 'gatt.cjs'));
  const svar = (rows) => ({ ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(rows)), text: async () => JSON.stringify(rows) });
  const PP = {
    sbGet: async (q) => { const t = String(q).split('?')[0]; const f = fixtures[t]; return svar(typeof f === 'function' ? f(q) : (f || [])); },
    sbPatch: async () => ({ ok: false, status: 500, json: async () => [], text: async () => 'ekki í prófi' }),
    sbPost: async () => ({ ok: false, status: 500, json: async () => [], text: async () => 'ekki í prófi' }),
    json: (status, body) => ({ statusCode: status, headers: {}, body: JSON.stringify(body) }),
    secHeaders: () => ({}), dbReady: () => true, envReady: () => true,
    getSession: () => ({ base_id: 921, name: 'Prófari', hlutverk: 'stjornandi', eignir: [], theme: 'steel' }),
    baseHopur: async (id) => ({ ids: [Number(id)], kt: [], nofn: {}, ktById: {} }),
    SUPABASE_URL: 'https://x.supabase.co', SUPABASE_KEY: 'k', signQr: () => '', hashPassword: () => '', COOKIE: 'c',
  };
  require.cache[portalPath] = { id: portalPath, filename: portalPath, loaded: true, exports: PP, children: [] };
  delete require.cache[gattPath];
  const gatt = require(gattPath);
  const r = await gatt.handler({ httpMethod: 'GET', headers: {}, queryStringParameters: {} });
  return { status: r.statusCode, body: JSON.parse(r.body) };
}

test('9 · gatt.cjs keyrt: stigleiðsluskýrsla kemur sem skýrsla kúnnans með ÚTTÖKUM (ekki 12 tækjum staðarins); nóta og skoðunarmaður fara ekki út', async () => {
  const rod = Object.assign({ id: 9101, storage_path: 'samningar/stigleidsla-skyrslur/1404/2026_0a1b2c3d4e5f6a7b.pdf', drive_file_id: null, skyrsla_taeki_alls: null, skyrsla_texti: null },
    SV.skjalRod(1404, { nafn: 'Test fyrirtæki', customer_base_id: 921 }, VF(), 2026, Object.assign(yfirferd('arleg'), { madur: 'Leyndur Skoðunarmaður', nota: 'LEYNINÓTA um lokið' })));
  const anUttaka = Object.assign({}, rod, { id: 9102, doc_date: '2025-12-02', year: 2025, skodun_ar_man: '2025-12', storage_path: null, skyrsla_vidbot: Object.assign({}, rod.skyrsla_vidbot, { k: '2025', uttok: [] }) });
  const utt = { id: 9103, doc_type: 'uttektarskyrsla', year: 2026, doc_date: '2026-05-05', fyrirtaeki_id: 1404, customer_base_id: 921, is_duplicate: false, storage_path: 'samningar/uttekt/x.pdf', drive_file_id: null, skodun_ar_man: '2026-05', skyrsla_taeki_alls: 12, skyrsla_texti: null, skyrsla_vidbot: null, notes: null };
  const { status, body } = await gattSvar({
    portal_users: [{ base_id: 921, active: true, pass_hash: null, theme: 'steel', show_details: true, display_name: 'Próf', syn: null, stillingar: {} }],
    fyrirtaeki: [{ id: 1404, nafn: 'Test fyrirtæki', heimilisfang: 'Prófgata 1', customer_base_id: 921, er_i_thjonustu: true, status: 'virkur', stadur_nr: null, eign: null, kennitala: null }],
    customer_documents: [rod, anUttaka, utt],
    arsskodun_report_facts: [{ fyrirtaeki_id: 1404, report_year: 2025, equipment: null, total_devices: 12 }],   // sama ár og úttakalausa skýrslan: án varnarinnar fengi hún 12 „úttök"
    app_settings: [{ settings: { branding: {} } }],
  });
  assert.equal(status, 200, JSON.stringify(body).slice(0, 300));
  const st = (body.reports || []).filter((r) => r.tegund === 'stigleidsla');
  assert.equal(st.length, 2, JSON.stringify(body.reports));
  const nu = st.find((r) => r.skodun === '2026-12'), fyrra = st.find((r) => r.skodun === '2025-12');
  assert.equal(nu.docId, 9101); assert.equal(nu.magn, 3, 'þrjú úttök'); assert.equal(nu.eining, 'úttök'); assert.equal(nu.dags, '2026-12-03');
  assert.equal(fyrra.docId, null, 'engin skrá → enginn hlekkur'); assert.equal(fyrra.magn, null, 'engin úttök skráð → ekkert magn, ALDREI tækjafjöldi staðarins');
  const u = body.reports.find((r) => r.tegund === 'uttektarskyrsla'); assert.equal(u.magn, 12); assert.equal(u.eining, 'tæki');
  const ut = JSON.stringify(body);
  assert.ok(ut.indexOf('LEYNINÓTA') < 0 && ut.indexOf('Leyndur Skoðunarmaður') < 0, 'nóta og skoðunarmaður fara aðeins í PDF-ið');
  const b = (body.buildings || []).find((x) => x.id === 1404); assert.ok(b);
  assert.deepEqual(P(b.saga.map((s) => [s.t, s.m])), [['st', '2026-12'], ['slokk', '2026-05'], ['st', '2025-12']]);
});

test('10 · há hús: „Bæta við hæðum" býr til eina línu á hæð, tvítekur ekki, virðir 60 úttaka þakið; 17 hæðir skila sér í skýrsluna', () => {
  const u17 = SV.haedir([], 1, 17);
  assert.equal(u17.length, 17); assert.equal(u17[0].st, '1. hæð'); assert.equal(u17[16].st, '17. hæð'); assert.ok(u17.every((u) => u.v === '' && u.nota === ''), 'nýjar línur eru ómetnar, aldrei „í lagi"');
  assert.deepEqual(P(SV.haedir([{ st: '2. hæð', v: 'ath', nota: 'x' }], 1, 3).map((u) => u.st + '/' + u.v)), ['2. hæð/ath', '1. hæð/', '3. hæð/'], 'hæð sem er til er ekki tvítekin og heldur sínu mati');
  assert.deepEqual(P(SV.haedir([], -1, 1).map((u) => u.st)), ['Kjallari 1', 'Jarðhæð', '1. hæð']);
  assert.equal(SV.haedir([], 17, 13).length, 5, 'víxlað frá/til gengur');
  assert.equal(SV.haedir([], 1, 500).length, 60, 'þakið');
  assert.equal(SV.haedir([{ st: 'a' }], 'x', 3).length, 1, 'ógild tala breytir engu');
  const y = Object.assign(yfirferd('arleg'), { uttok: u17.map((u, i) => Object.assign({}, u, { v: i === 12 ? 'ath' : 'ok', nota: i === 12 ? 'Loki stífur' : '' })) });
  const r = SV.skjalRod(443, CO, VF(), 2026, y);
  assert.equal(r.skyrsla_vidbot.uttok.length, 17); assert.match(r.notes, /17 úttök \(1 með athugasemd\)/);
  const d = gerviDoc(); SP.teikna(d, SP.efni(r, ctx()), null);
  ['1. hæð', '13. hæð', '17. hæð', 'Loki stífur'].forEach((s) => assert.ok(d.texts.includes(s), 'vantar í PDF: ' + s));
});
