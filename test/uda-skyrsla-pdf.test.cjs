// Próf á úðakerfisskýrslunni sem PDF (29.11.2026): 541 smíðar, 539 tengir, gáttin sýnir. Keyrsla:
//   node --test test/uda-skyrsla-pdf.test.cjs
//
// AF HVERJU: Agnar 29.11.2026: „Myndi kannski teljast vera ársfjórðungsskýrslur" · „Jubb prófaðu að setja upp slíkt". Kúnninn sér
// skýrsluna í opinni gátt, svo það sem má aldrei bila:
//   1. ómetinn liður prentast „Ekki metið" — aldrei sem í lagi; samantektin telur rétt;
//   2. hver strengur í PDF-inu er Latin-1 (Helvetica) — annars gallað letur hjá kúnnanum (17.11.2026);
//   3. 539 skrifar storage_path ALLTAF berum orðum (null bregðist PDF-ið), smíðar PDF-ið fyrir röðina og eyðir eldra PDF-i
//      AÐEINS eftir að röðin vísar á nýja — og aðeins undir eigin forskeyti staðarins;
//   4. slóðin ber slembihluta (fatið er opið, repóið opið — fid + tímabil mega ekki duga);
//   5. gatt.cjs skilar úðakerfisskýrslu sem skýrslu kúnnans (tegund vatnsudakerfi, einingar, PDF-hlekkur aðeins þegar skrá er til),
//      skoðanasagan þekkir hana (t 'ud'), og nóta/skoðunarmaður fara EKKI út í svari gáttarinnar nema í PDF-inu;
//   6. gátt-vafrinn (portal.js) merkir hana „Úðaslökkvikerfi" með ljósbláu pillunni.
// Patcharnir eru keyrðir eins og þeir fara í loftið; gatt.cjs er keyrt sem fall með gervi-_portal (engin tenging). Öll gögn tilbúin.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROT = path.join(__dirname, '..');
const les = (p) => fs.readFileSync(path.join(ROT, p), 'utf8');
const SRC539 = les('js/patches/539-vatnsudakerfi-vinnuform.js');
const SRC541 = les('js/patches/541-uda-skyrsla-pdf.js');
const GATT = les('netlify/functions/gatt.cjs');
const PORTAL = les('gatt/portal.js');

function vafri() {
  const noop = () => {};
  const el = () => ({ id: '', textContent: '', innerHTML: '', style: {}, dataset: {}, appendChild: noop, insertBefore: noop, addEventListener: noop, setAttribute: noop, querySelector: () => null, querySelectorAll: () => [], remove: noop, contains: () => false, firstChild: null, parentNode: null });
  const document = { readyState: 'complete', addEventListener: noop, dispatchEvent: noop, getElementById: () => null, createElement: el, head: el(), documentElement: el(), body: el(), activeElement: null };
  const w = { document, console, setTimeout: () => 0, setInterval: () => 0, clearTimeout: noop, Date, Math, JSON, Object, Array, String, Number, RegExp, Map, Set, WeakSet, Promise, Uint8Array, parseInt, parseFloat, isFinite, Error, CustomEvent: function () {}, MutationObserver: function () { this.observe = noop; }, SUPABASE_URL: 'https://x.supabase.co' };
  w.window = w;
  vm.createContext(w);
  vm.runInContext(SRC539, w, { filename: '539.js' });
  vm.runInContext(SRC541, w, { filename: '541.js' });
  assert.ok(w.UdaVinnuform && w.UdaSkyrslaPdf, 'patcharnir skráðu sig');
  return w;
}
const W = vafri();
const UV = W.UdaVinnuform, UP = W.UdaSkyrslaPdf;
const P = (x) => JSON.parse(JSON.stringify(x));

const CO = { id: 1404, nafn: 'Test fyrirtæki', customer_base_id: 921, heimilisfang: 'Prófgata 1', postnumer: '101 Reykjavík' };
function rodin(tidni, einingar, nota) {
  const vf = UV.vfUr({ tidni, einingar, fra: '2026-01-01' }, null);
  const atridi = {}; UV.ATRIDI.forEach((a, i) => { atridi[a[0]] = i < 7 ? 'ok' : (i === 7 ? 'ath' : ''); });
  const k = tidni === 4 ? '2026-Q4' : '2026-H2';
  const r = UV.skjalRod(1404, CO, vf, k, { dags: '2026-11-15', madur: 'Prófari Prófsson', atridi, nota: nota == null ? 'Dæla ræst — allt í lagi. Þrýstingur 6,2 bar.' : nota });
  const tb = UV.timabil(2026, tidni).find((t) => t.k === k);
  return { rod: r, ctx: { co: CO, k, tb, atridi: UV.ATRIDI, kerfi: 'Sprinkler í lager og verslun' } };
}

// Gervi-jsPDF: skráir strengi og síður — sama API og 541 kallar á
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

test('1 · efni: ómetinn liður = „Ekki metið", samantekt telur rétt, titill eftir tíðni, kúnnareitir og skoðunarmaður með', () => {
  const { rod, ctx } = rodin(4, 120);
  const e = UP.efni(rod, ctx);
  assert.equal(e.titill, 'ÁRSFJÓRÐUNGSSKÝRSLA'); assert.equal(e.undir, 'ÚÐASLÖKKVIKERFIS'); assert.equal(e.timabil, '4. ársfjórðungur 2026');
  assert.deepEqual(P(e.lidir.map((l) => l.texti)), ['Í lagi', 'Í lagi', 'Í lagi', 'Í lagi', 'Í lagi', 'Í lagi', 'Í lagi', 'Athugasemd', 'Ekki metið']);
  assert.equal(e.samantekt, '7 af 9 atriðum í lagi · 1 með athugasemd · 1 ekki metið');
  assert.deepEqual(P(e.ath), [UV.ATRIDI[7][1]]);
  assert.equal(e.vinstri[0][1], 'Test fyrirtæki'); assert.equal(e.vinstri[1][1], 'Prófgata 1'); assert.equal(e.vinstri[2][0], 'PÓSTNÚMER OG STAÐUR'); assert.equal(e.vinstri[2][1], '101 Reykjavík'); assert.equal(e.vinstri[3][1], 'Sprinkler í lager og verslun');
  assert.equal(e.haegri[0][1], '15/11/2026'); assert.equal(e.haegri[1][1], 'Prófari Prófsson'); assert.equal(e.haegri[2][1], 'ársfjórðungslega (4 × á ári)'); assert.equal(e.haegri[3][1], '120');
  // póstnúmer sem er þegar í heimilisfanginu er ekki endurtekið (mælt á 1404: „Langamýri 22a, 210 Garðabær" + „210")
  const eP = UP.efni(rod, Object.assign({}, ctx, { co: { nafn: 'X', heimilisfang: 'Langamýri 22a, 210 Garðabær', postnumer: '210' } }));
  assert.deepEqual(P(eP.vinstri.map((r) => r[0])), ['VIÐSKIPTAVINUR', 'HEIMILISFANG', 'KERFI']);
  assert.equal(e.felag, 'Brunahólf Slökkvitæki ehf.', 'varaheiti þegar AppSettings er ekki til — annars úr branding.company_name');
  assert.equal(e.haegri[4][1], e.felag);
  assert.match(e.nota, /^Dæla ræst/);
  // tvisvar á ári → almennur titill; einingar óskráðar → „óskráð", aldrei 0
  const h = rodin(2, null, ''); const e2 = UP.efni(h.rod, h.ctx);
  assert.equal(e2.titill, 'SKOÐUNARSKÝRSLA'); assert.equal(e2.timabil, '2. hálfár 2026'); assert.equal(e2.haegri[3][1], 'óskráð'); assert.equal(e2.nota, '');
  // allt ómetið → 0 af 9, engin athugasemd
  const vf = UV.vfUr({ tidni: 4 }, null); const r0 = UV.skjalRod(1, CO, vf, '2026-Q4', { dags: '2026-11-15', atridi: {} });
  assert.equal(UP.efni(r0, { atridi: UV.ATRIDI, tb: null }).samantekt, '0 af 9 atriðum í lagi · 9 ekki metið');
});

test('2 · teikna: hver strengur er Latin-1, lykilefnið kemur fram, ein síða — löng nóta fer á næstu síðu', () => {
  const { rod, ctx } = rodin(4, 120);
  const e = UP.efni(rod, ctx);
  const d = gerviDoc(); UP.teikna(d, e, null);
  assert.equal(d.pages, 1);
  const latin1 = /^[\n\x20-\xff]*$/;
  d.texts.forEach((t) => assert.match(t, latin1, 'strengur utan Latin-1 fellir jsPDF í UTF-16: ' + JSON.stringify(t)));
  const allt = d.texts.join('\n');
  for (const s of ['ÁRSFJÓRÐUNGSSKÝRSLA', 'ÚÐASLÖKKVIKERFIS', 'Test fyrirtæki', 'Prófgata 1', 'Ekki metið', 'Athugasemd', 'Athugasemd við:', 'Nóta skoðunarmanns:', 'Dæla ræst', 'Prófari Prófsson', '7 af 9 atriðum í lagi', 'F.h. Brunahólf Slökkvitæki ehf.', 'Skoðunaratriði', '15/11/2026']) {
    assert.ok(allt.indexOf(s) >= 0, 'vantar í PDF: ' + s);
  }
  assert.equal(d.texts.filter((t) => t === 'Í lagi').length, 7); assert.equal(d.texts.filter((t) => t === 'Ekki metið').length, 1);
  assert.ok(allt.indexOf('921') < 0 && !/\d{6}-\d{4}/.test(allt), 'engin base-id eða kennitala í skýrslunni');
  // engin athugasemd og engin nóta → „Engar athugasemdir skráðar."
  const vf = UV.vfUr({ tidni: 4 }, null); const atr = {}; UV.ATRIDI.forEach((a) => { atr[a[0]] = 'ok'; });
  const d2 = gerviDoc(); UP.teikna(d2, UP.efni(UV.skjalRod(1, CO, vf, '2026-Q4', { dags: '2026-11-15', atridi: atr }), { atridi: UV.ATRIDI }), null);
  assert.ok(d2.texts.includes('Engar athugasemdir skráðar.')); assert.equal(d2.texts.filter((t) => t === 'Í lagi').length, 9);
  // mjög löng nóta → síðubrot, allt kemur samt
  const { rod: r3, ctx: c3 } = rodin(4, 120, 'Löng athugasemd. '.repeat(400));
  const d3 = gerviDoc(); UP.teikna(d3, UP.efni(r3, c3), null);
  assert.ok(d3.pages >= 2, 'löng nóta fer á næstu síðu'); assert.ok(d3.texts.join('').indexOf('F.h. Brunahólf') >= 0);
  // tákn utan Latin-1 í nótu (emoji, þankastrik) fellur ekki strenginn
  const { rod: r4, ctx: c4 } = rodin(4, 120, 'Stútur 3 — ryð 🔧 — skipt út ✓');
  const d4 = gerviDoc(); UP.teikna(d4, UP.efni(r4, c4), null);
  d4.texts.forEach((t) => assert.match(t, latin1));
  assert.ok(d4.texts.some((t) => /Stútur 3 - ryð/.test(t)), 'þankastrik → bandstrik, emoji fellt');
});

test('3 · 539: storage_path skrifað berum orðum, PDF fyrst, eldra PDF eytt eftir að röðin vísar á nýja, aðeins undir eigin forskeyti', () => {
  const i = (s) => { const n = SRC539.indexOf(s); assert.ok(n >= 0, 'vantar í 539: ' + s); return n; };
  assert.ok(i('rod.storage_path = null;') < i('rod.storage_path = await PDF.vista('), 'null fyrst — bregðist PDF stendur null, ekki gamla slóðin');
  assert.ok(i('rod.storage_path = await PDF.vista(') < i(".update(rod).eq('id', ids[0])"), 'PDF smíðað áður en röðin er skrifuð');
  assert.ok(i('if (sp !== rod.storage_path) await PDF.eyda(sp, fid)') > i(".insert(rod).select('id')"), 'eldra PDF fer EFTIR skrifin');
  assert.match(SRC539, /\.select\('id,storage_path'\)\.eq\('fyrirtaeki_id', fid\)\.eq\('doc_type', KERFI\)\.eq\('found_by', FOUND_BY\)/);
  assert.match(SRC539, /catch \(e\) \{ pdfVilla = /, 'PDF-villa stöðvar ekki röðina');
  assert.match(SRC539, /\} catch \(e\) \{\s*\/\/[^\n]*\n\s*if \(rod\.storage_path && PDF && PDF\.eyda\) await PDF\.eyda\(rod\.storage_path, fid\);\s*throw e;/, 'skrifist röðin ekki fer nýja PDF-ið strax — ekkert munaðarlaust skjal');
  assert.match(SRC539, /sk\.pdf = s \? s\.pdf : null/, 'slóðin fylgir skoðuninni í stillingarnar');
  assert.match(SRC539, /else if \(pdfVilla\) \{[^\n]*toast\('⚠ Skoðunin og skýrsluröðin vistuðust en PDF-skýrslan ekki/);
  assert.match(SRC539, /UdaSkyrslaPdf\.slod\(sk\.pdf\)[^\n]*📄 PDF/, 'PDF-hlekkur í fæti tímabilsins');
  assert.match(SRC539, /viðskiptavinurinn sér í Þjónustugáttinni/, 'formið segir að kúnninn sjái skýrsluna');
  // 541: upphal án yfirskriftar með slembihluta; eyðing aðeins undir eigin forskeyti
  assert.match(SRC541, /FOLDER \+ '\/' \+ \(\+fid\) \+ '\/' \+ k \+ '_' \+ slembi\(\) \+ '\.pdf'/);
  assert.match(SRC541, /upsert: false/);
  assert.match(SRC541, /async function eyda\(sp, fid\) \{\s*if \(!erOkkarSlod\(sp, fid\)\) return false;/);
  assert.equal(UP.erOkkarSlod('samningar/udakerfi-skyrslur/1404/2026-Q4_0a1b2c3d4e5f6a7b.pdf', 1404), true);
  assert.equal(UP.erOkkarSlod('samningar/udakerfi-skyrslur/1404/2026-Q4_x.pdf', 14), false, 'annar staður');
  assert.equal(UP.erOkkarSlod('samningar/udakerfi-skyrslur/14041/x.pdf', 1404), false, 'forskeyti sem er bara byrjun á öðru fid');
  assert.equal(UP.erOkkarSlod('samningar/slokkvikerfi-skyrslur/1404/x.pdf', 1404), false, 'önnur mappa');
  assert.equal(UP.erOkkarSlod('samningar/udakerfi-skyrslur/1404/', 1404), false); assert.equal(UP.erOkkarSlod('', 1404), false); assert.equal(UP.erOkkarSlod(null, null), false);
  assert.equal(UP.slod('samningar/udakerfi-skyrslur/1404/2026-Q4_ab.pdf'), 'https://x.supabase.co/storage/v1/object/public/samningar/udakerfi-skyrslur/1404/2026-Q4_ab.pdf');
  assert.equal(UP.slod(''), '');
});

// ── gatt.cjs keyrt sem fall með gervi-_portal: engin tenging, fast gagnamengi ──
async function gattSvar(fixtures) {
  const FN = path.join(ROT, 'netlify/functions');
  const portalPath = require.resolve(path.join(FN, '_portal.cjs'));
  const gattPath = require.resolve(path.join(FN, 'gatt.cjs'));
  const svar = (rows) => ({ ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(rows)), text: async () => JSON.stringify(rows) });
  const P = {
    sbGet: async (q) => { const t = String(q).split('?')[0]; const f = fixtures[t]; return svar(typeof f === 'function' ? f(q) : (f || [])); },
    sbPatch: async () => ({ ok: false, status: 500, json: async () => [], text: async () => 'ekki í prófi' }),
    sbPost: async () => ({ ok: false, status: 500, json: async () => [], text: async () => 'ekki í prófi' }),
    json: (status, body) => ({ statusCode: status, headers: {}, body: JSON.stringify(body) }),
    secHeaders: () => ({}), dbReady: () => true, envReady: () => true,
    getSession: () => ({ base_id: 921, name: 'Prófari', hlutverk: 'stjornandi', eignir: [], theme: 'steel' }),
    baseHopur: async (id) => ({ ids: [Number(id)], kt: [], nofn: {}, ktById: {} }),
    SUPABASE_URL: 'https://x.supabase.co', SUPABASE_KEY: 'k', signQr: () => '', hashPassword: () => '', COOKIE: 'c',
  };
  require.cache[portalPath] = { id: portalPath, filename: portalPath, loaded: true, exports: P, children: [] };
  delete require.cache[gattPath];
  const gatt = require(gattPath);
  const r = await gatt.handler({ httpMethod: 'GET', headers: {}, queryStringParameters: {} });
  return { status: r.statusCode, body: JSON.parse(r.body) };
}
const DOC_UD = { id: 9001, doc_type: 'vatnsudakerfi', year: 2026, doc_date: '2026-11-15', fyrirtaeki_id: 1404, customer_base_id: 921, is_duplicate: false,
  storage_path: 'samningar/udakerfi-skyrslur/1404/2026-Q4_0a1b2c3d4e5f6a7b.pdf', drive_file_id: null, skodun_ar_man: '2026-11', skyrsla_taeki_alls: null, skyrsla_texti: null,
  skyrsla_vidbot: { vinnuform: '539', k: '2026-Q4', tidni: 4, einingar: 120, madur: 'Leyndur Skoðunarmaður', nota: 'LEYNINÓTA um dæluna', atridi: { stutar: 'ok' } }, notes: 'Úðakerfisskoðun · 4. ársfjórðungur 2026 · skoðunarmaður Leyndur Skoðunarmaður' };
const DOC_UD_ANSKRAR = Object.assign({}, DOC_UD, { id: 9002, doc_date: '2026-08-10', skodun_ar_man: '2026-08', storage_path: null, skyrsla_vidbot: { vinnuform: '539', k: '2026-Q3', tidni: 4, einingar: null, madur: '', nota: '', atridi: {} }, notes: 'x' });
const DOC_UTT = { id: 9003, doc_type: 'uttektarskyrsla', year: 2026, doc_date: '2026-05-05', fyrirtaeki_id: 1404, customer_base_id: 921, is_duplicate: false, storage_path: 'samningar/uttekt/x.pdf', drive_file_id: null, skodun_ar_man: '2026-05', skyrsla_taeki_alls: 12, skyrsla_texti: null, skyrsla_vidbot: null, notes: null };
const FIX = {
  portal_users: [{ base_id: 921, active: true, pass_hash: null, theme: 'steel', show_details: true, display_name: 'Próf', syn: null, stillingar: {} }],
  fyrirtaeki: [{ id: 1404, nafn: 'Test fyrirtæki', heimilisfang: 'Prófgata 1', customer_base_id: 921, er_i_thjonustu: true, status: 'virkur', stadur_nr: null, eign: null, kennitala: null }],
  customer_documents: [DOC_UD, DOC_UD_ANSKRAR, DOC_UTT],
  app_settings: [{ settings: { branding: {} } }],
};

test('5 · gatt.cjs: úðakerfisskýrsla er skýrsla kúnnans — tegund, einingar, PDF-hlekkur aðeins með skrá; saga þekkir „ud"; nóta og skoðunarmaður fara ekki út', async () => {
  const { status, body } = await gattSvar(FIX);
  assert.equal(status, 200, JSON.stringify(body).slice(0, 300));
  const ud = (body.reports || []).filter((r) => r.tegund === 'vatnsudakerfi');
  assert.equal(ud.length, 2, 'báðar úðakerfisskýrslurnar (ólíkir mánuðir) koma, ' + JSON.stringify(body.reports));
  const q4 = ud.find((r) => r.skodun === '2026-11'), q3 = ud.find((r) => r.skodun === '2026-08');
  assert.ok(q4 && q3);
  assert.equal(q4.docId, 9001, 'PDF-hlekkur þegar skrá er til'); assert.equal(q4.magn, 120); assert.equal(q4.eining, 'einingar'); assert.equal(q4.bygging, 'Test fyrirtæki'); assert.equal(q4.heimilisfang, 'Prófgata 1'); assert.equal(q4.dags, '2026-11-15');
  assert.equal(q3.docId, null, 'engin skrá → enginn hlekkur („skjal vantar")'); assert.equal(q3.magn, null);
  const utt = body.reports.find((r) => r.tegund === 'uttektarskyrsla'); assert.ok(utt); assert.equal(utt.eining, 'tæki'); assert.equal(utt.magn, 12);
  assert.ok(body.reports.findIndex((r) => r.skodun === '2026-11') < body.reports.findIndex((r) => r.skodun === '2026-05'), 'nýjast fyrst');
  const ut = JSON.stringify(body);
  assert.ok(ut.indexOf('LEYNINÓTA') < 0 && ut.indexOf('Leyndur Skoðunarmaður') < 0, 'nóta og skoðunarmaður fara aðeins í PDF-ið, ekki í svar gáttarinnar');
  const b = (body.buildings || []).find((x) => x.id === 1404); assert.ok(b, 'eignin');
  assert.deepEqual(P(b.saga.map((s) => [s.t, s.m, s.docId])), [['ud', '2026-11', 9001], ['ud', '2026-08', 9002], ['slokk', '2026-05', 9003]]);
  assert.match(GATT, /const REPORT_TYPES = \['uttektarskyrsla', 'brunakerfi', 'vatnsudakerfi'(, '[a-z_]+')*\];/);   // 30.11.2026: + stigleidsla (543/544)
});

test('5b · gatt.cjs: tvítekin röð sama mánaðar → sú með skrá vinnur (sama regla og hinar skýrslurnar)', async () => {
  const tv = Object.assign({}, DOC_UD, { id: 9010, storage_path: null });
  const { body } = await gattSvar(Object.assign({}, FIX, { customer_documents: [tv, DOC_UD] }));
  const ud = body.reports.filter((r) => r.tegund === 'vatnsudakerfi');
  assert.equal(ud.length, 1); assert.equal(ud[0].docId, 9001);
});

// ── portal.js: fallið tegundPilla dregið út og keyrt ──
function fall(src, nafn) {
  const i = src.indexOf('function ' + nafn + '(');
  assert.ok(i >= 0, nafn + ' fannst ekki');
  let j = src.indexOf('{', i), d = 0, k = j;
  for (; k < src.length; k++) {
    const c = src[k];
    if (c === "'" || c === '"') { const q = c; k++; while (k < src.length && src[k] !== q) { if (src[k] === '\\') k++; k++; } continue; }
    if (c === '/' && src[k + 1] === '/') { k = src.indexOf('\n', k); continue; }
    if (c === '{') d++;
    if (c === '}' && --d === 0) break;
  }
  return src.slice(i, k + 1);
}
test('6 · portal.js: TYPE_LABEL þekkir vatnsudakerfi → „Úðaslökkvikerfi", pillan er ljósblá (tb ud); skoðanasagan þekkir t „ud"; gátt-skrárnar bera nýtt ?v=', () => {
  assert.match(PORTAL, /var TYPE_LABEL = \{ uttektarskyrsla: 'Slökkvitæki', brunakerfi: 'Brunakerfi', vatnsudakerfi: 'Úðaslökkvikerfi'[,}]/);
  assert.match(PORTAL, /var SAGA_LABEL = \{ bru: 'Brunakerfi', ud: 'Úðaslökkvikerfi'[,}]/);
  assert.match(PORTAL, /\(SAGA_LABEL\[e\.t\] \|\| 'Slökkvitæki'\)/);
  const ctx = { esc: (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), svgIc: () => '' };
  vm.createContext(ctx); vm.runInContext(fall(PORTAL, 'tegundPilla'), ctx);
  assert.match(ctx.tegundPilla('Úðaslökkvikerfi'), /^<span class="tb ud">Úðaslökkvikerfi<\/span>$/);
  assert.match(ctx.tegundPilla('Brunakerfi'), /class="tb br"/); assert.match(ctx.tegundPilla('Slökkvitæki'), /class="tb sl"/);
  const GI = les('gatt/index.html');
  // 30.11.2026: portal.js fékk nýtt ?v= með stigleiðslunni — krafan er að merkið sé til og dagsett frá 29.11.2026 eða síðar, ekki ein föst dagsetning.
  const pv = /\/gatt\/portal\.js\?v=(\d{8})/.exec(GI); assert.ok(pv && pv[1] >= '20261129', 'portal.js ber ?v= frá 29.11.2026 eða síðar');
  // eignagatt.js: sama regla (24.12.2026) — merkið er 20261223c í dag og hækkar við hverja breytingu
  const ev = /\/gatt\/eignagatt\.js\?v=(\d{8})/.exec(GI); assert.ok(ev && ev[1] >= '20261129', 'eignagatt.js ber ?v= frá 29.11.2026 eða síðar');
  assert.match(les('gatt/eignagatt.js'), /r\.magn \+ ' ' \+ \(r\.eining \|\| 'tæki'\)/);
});
