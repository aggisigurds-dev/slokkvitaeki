// Staður á tvær gildar skýrslur sama ár og sömu tegund: hvor fylgir kröfunni, og veit notandinn af valinu?
// Keyrsla: node --test test/skyrsla-tvaer-sama-ar.test.cjs
//
// AF HVERJU (24.12.2026): valið réðst af röðinni sem grunnurinn skilaði. Það sem má aldrei bila:
//   1. reglan (517 veljaSkyrslu): par við ÞENNAN reikning → nýjasta skoðun → hæsta id, sama svar hver sem röðin er;
//   2. Kröfu yfirlit (166) velur sama skjal og segir í sendiglugganum hve margar komu til greina, hver varð fyrir valinu og hvers vegna;
//   3. lestur yfir 1000 raðir klippist ekki og villa lítur ekki út eins og „engin skýrsla til";
//   4. fjöldasendingin segir frá hverri kröfu sem fór án skýrslu.
// Þjónsmegin (payday-push): test/skyrsla-ein-heimild-sala.test.cjs. Gervigögn, ekkert net.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ROT = path.join(__dirname, '..');
const les = (f) => fs.readFileSync(path.join(ROT, f), 'utf8').replace(/\r\n/g, '\n');
const RS = require(path.join(ROT, 'netlify/functions/_reikningur-solu.cjs'));
const AR = new Date().getFullYear();

const d = (id, o) => Object.assign({ id, fyrirtaeki_id: 7, customer_base_id: 70, year: AR, doc_type: 'uttektarskyrsla', storage_path: 's/' + id + '.pdf', drive_file_id: null, doc_date: null, skodun_ar_man: null }, o || {});
const par = (report_doc_id, o) => Object.assign({ report_doc_id, solur_id: null, status: 'klarad', reikn: null }, o || {});
const SALA = { id: 501, num: 'R-900001', source: 'uttekt', customer_id: 7, customer_kt: '', customer_nafn: 'Gervi ehf', created_at: AR + '-11-02T10:00:00Z', samtals: 1000 };

// Öll tilvik reglunnar: [heiti, skjöl, pör, valið id, ástæða]
const TILVIK = [
  ['parað um solur_id gengur fyrir nýrri skoðun og hærra id', [d(10), d(20, { skodun_ar_man: AR + '-10' })], [par(10, { solur_id: 501 })], 10, 'par'],
  ['parað um R-númer reikningsins', [d(10), d(20)], [par(10, { reikn: { invoice_number: 'R-900001' } })], 10, 'par'],
  ['par við ANNAN reikning ræður engu', [d(10), d(20)], [par(10, { solur_id: 502, reikn: { invoice_number: 'R-900002' } })], 20, 'id'],
  ['úrelt par ræður engu', [d(10), d(20)], [par(10, { solur_id: 501, status: 'urelt_endurgerd' })], 20, 'id'],
  ['nýjasta skoðunin, þótt id sé lægra', [d(10, { doc_date: AR + '-09-01' }), d(20, { doc_date: AR + '-02-01' })], [], 10, 'dagsetning'],
  ['dagsett skýrsla gengur fyrir ódagsettri', [d(10, { doc_date: AR + '-02-01' }), d(20)], [], 10, 'dagsetning'],
  ['eldri dagsett skýrsla fellir ekki nýrri ódagsetta: skráningardagurinn telur', [d(10, { doc_date: AR + '-02-01' }), d(20, { created_at: AR + '-06-01T10:00:00Z' })], [], 20, 'id'],
  ['… en skráningardagur annars árs en skýrslunnar segir ekkert um röðina', [d(10, { doc_date: AR + '-02-01' }), d(20, { created_at: (AR + 1) + '-06-01T10:00:00Z' })], [], 10, 'dagsetning'],
  ['skoðunarmánuður gengur fyrir doc_date (vistunardegi)', [d(10, { skodun_ar_man: AR + '-08', doc_date: AR + '-08-03' }), d(20, { skodun_ar_man: AR + '-05', doc_date: AR + '-12-19' })], [], 10, 'dagsetning'],
  ['engin dagsetning: hæsta id', [d(9), d(100), d(20)], [], 100, 'id'],
  ['skýrsla aðeins á Drive víkur', [d(10), d(20, { storage_path: null, drive_file_id: 'x', doc_date: AR + '-10-01' })], [], 10, 'geymsla'],
];
const radir = (l) => [l, l.slice().reverse()];

test('reglan: sama val hver sem röðin úr grunninum er', () => {
  for (const [heiti, skjol, por, id, astaeda] of TILVIK) for (const l of radir(skjol)) {
    const v = RS.veljaSkyrslu(SALA, l, por);
    assert.equal(v.skjal.id, id, heiti); assert.equal(v.astaeda, astaeda, heiti); assert.equal(v.fjoldi, skjol.length, heiti);
  }
  assert.equal(RS.veljaSkyrslu(SALA, [d(1)], []).astaeda, 'ein');
  assert.equal(RS.veljaSkyrslu(SALA, [], []).skjal, null);
});

// ── 166 ────────────────────────────────────────────────────────────────────────────────────────────────
const K = les('js/patches/166-krofu-yfirlit.js');
const sneid = (fra, til) => { const i = K.indexOf(fra), j = K.indexOf(til, i + 1); assert.ok(i >= 0 && j > i, 'fann ekki ' + fra); return K.slice(i, j); };
const fall = (n) => { const m = new RegExp('\\n  (?:async )?function ' + n + '\\([\\s\\S]*?\\n  \\}\\n').exec(K); assert.ok(m, 'fann ekki ' + n); return m[0]; };
const lausEda = (n) => { try { return fall(n); } catch (_) { return ''; } };   // föll sem gamla útgáfan á ekki
const VAL = sneid('  const KERFIS_NOFN = ', '  // Open the resolved report in a new tab');

function hlada(o) {
  const w = Object.assign({ console: { log() {}, warn() {} }, setTimeout: (f) => { f(); return 0; }, Set, Promise, alert() {}, ReikningurSolu: RS, keyName: (n) => String(n || '').toLowerCase(),
    esc: (x) => String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'), fmtKr: String,
    _state: { docsByCo: {}, docsByBase: {}, nameKt: {}, fyrirtIdsByKt: {}, baseIdByKt: {}, porSkyrslu: [], skDocBySala: {}, bkDocBySala: {}, bkDocByNum: {}, all: [] } }, o || {});
  w.window = w;
  vm.createContext(w);
  vm.runInContext(les('js/db.js') + '\nthis.DB = DB;', w);
  return w;
}
const keyra = (w, kodi, ut) => vm.runInContext('(function(){' + kodi + '\nreturn {' + ut + '};})()', w);

test('166 velur sama skjal og reglan, hver sem röðin er, og segir hve margar komu til greina og hvers vegna', () => {
  const ASTAEDA = { par: /pöruð við R-900001/, dagsetning: /skoðunardagsetning hennar er nýjust/, id: /skráð síðast/, geymsla: /aðeins á Drive/ };
  for (const [heiti, skjol, por, id, astaeda] of TILVIK) for (const l of radir(skjol)) {
    const w = hlada(); w._state.docsByCo = { 7: l }; w._state.porSkyrslu = por;
    const F = keyra(w, VAL, 'resolveSkyrsla, valTexti: typeof valTexti === "function" ? valTexti : () => ""');
    const r = F.resolveSkyrsla(SALA);
    assert.equal(r.doc.id, id, heiti);
    const t = F.valTexti(SALA, r);
    assert.match(t, new RegExp('^' + skjol.length + ' skýrslur ' + AR + ' koma til greina\\. Valin: skjal ' + id + ' '), heiti);
    assert.match(t, ASTAEDA[astaeda], heiti);
    for (const x of skjol) if (x.id !== id) assert.match(t.split('Ekki valin:')[1], new RegExp('skjal ' + x.id + ' '), heiti);
  }
});
test('166: ein skýrsla → enginn texti; slökkvikerfi og brunakerfi: tengda skýrslan ræður, svo reglan, aldrei önnur tegund', () => {
  const w = hlada(), st = w._state, F = keyra(w, VAL, 'resolveSkyrsla, valTexti: typeof valTexti === "function" ? valTexti : () => ""');
  st.docsByCo = { 7: [d(1)] };
  assert.equal(F.valTexti(SALA, F.resolveSkyrsla(SALA)), '');
  for (const teg of ['brunakerfi', 'slokkvikerfi']) for (const l of radir([d(30, { doc_type: teg }), d(31, { doc_type: teg }), d(99)])) {
    const s = Object.assign({}, SALA, { source: teg }); st.docsByCo = { 7: l }; st.bkDocBySala = {}; st.skDocBySala = {}; st.porSkyrslu = [];
    assert.equal(F.resolveSkyrsla(s).doc.id, 31, teg);
    st.porSkyrslu = [par(30, { solur_id: 501 })];
    assert.equal(F.resolveSkyrsla(s).doc.id, 30, teg + ' parað');
    st.porSkyrslu = [par(31, { solur_id: 501 })]; st.bkDocBySala = st.skDocBySala = { 501: '30' };
    assert.equal(F.resolveSkyrsla(s).doc.id, 30, teg + ' tengt'); assert.match(F.valTexti(s, F.resolveSkyrsla(s)), /skoðunin sjálf vísar á hana/);
  }
});
test('166: leiðrétting yfir áramót sýnir skýrslu nýja ársins finnist engin á því gamla — aðeins kerfisskýrslur, eins og payday-push', () => {
  const w = hlada(), F = keyra(w, VAL, 'resolveSkyrsla, valTexti: typeof valTexti === "function" ? valTexti : () => ""');
  for (const teg of ['brunakerfi', 'slokkvikerfi']) {
    const s = Object.assign({}, SALA, { source: teg, uttektar_ar: String(AR - 1) });
    w._state.docsByCo = { 7: [d(30, { doc_type: teg })] };
    let r = F.resolveSkyrsla(s); assert.equal(r.doc.id, 30, teg); assert.equal(r.year, String(AR));
    w._state.docsByCo = { 7: [d(30, { doc_type: teg }), d(29, { doc_type: teg, year: AR - 1 })] };
    r = F.resolveSkyrsla(s); assert.equal(r.doc.id, 29, teg + ': ár gömlu sölunnar gengur fyrir'); assert.equal(r.year, String(AR - 1));
    w._state.docsByCo = { 7: [d(30, { doc_type: teg })] }; w._state.skjolVilla = true;
    assert.equal(F.resolveSkyrsla(s).found, false, teg + ': lesturinn brást'); w._state.skjolVilla = false;
  }
  w._state.docsByCo = { 7: [d(30)] };
  assert.equal(F.resolveSkyrsla(Object.assign({}, SALA, { uttektar_ar: String(AR - 1) })).found, false, 'úttekt: óbreytt');
});
test('166: viðhengi fyrirtækisins gengur áfram fyrir, og sagt er frá þegar skýrslur ársins eru fleiri en ein', () => {
  const att = (id, dags) => ({ id, kind: 'skyrsla', year: String(AR), name: id + '.pdf', path: 'c/' + id + '.pdf', uploaded_at: AR + '-' + dags });
  const w = hlada({ CompanyAttachments: { list: () => w.listi } }), F = keyra(w, VAL, 'resolveSkyrsla, valTexti: typeof valTexti === "function" ? valTexti : () => ""');
  w._state.docsByCo = { 7: [d(1)] };
  w.listi = [att('a', '03-01')];
  assert.equal(F.resolveSkyrsla(SALA).att.id, 'a'); assert.equal(F.valTexti(SALA, F.resolveSkyrsla(SALA)), '', 'viðhengi + skjalaröð sömu skýrslu er ekki tvær skýrslur');
  w.listi = [att('a', '03-01'), att('b', '09-01')];
  assert.equal(F.resolveSkyrsla(SALA).att.id, 'b'); assert.match(F.valTexti(SALA, F.resolveSkyrsla(SALA)), /^2 skýrslur .*„b\.pdf“, af því að hún er í skjölum fyrirtækisins/);
});

// Gervi-PostgREST fyrir lesturinn: klippir við 1000 án villu.
function sb(toflur, villur) {
  const koll = [];
  return { koll, from: (t) => { const q = { rod: null, fra: 0, til: 999, i: null };
    const k = { select: () => k, or: () => k, order: (x) => { q.rod = x; return k; }, range: (a, b) => { q.fra = a; q.til = b; return k; },
      in: (x, l) => { if (x !== 'doc_type') q.i = [x, l.map(String)]; return k; },
      then: (ok, nei) => { koll.push({ t, i: q.i }); const v = (villur || {})[t];
        let r = (toflur[t] || []).filter((x) => !q.i || q.i[1].includes(String(x[q.i[0]])));
        if (q.rod) r = r.slice().sort((a, b) => a[q.rod] - b[q.rod]);
        return Promise.resolve(v ? { data: null, error: new Error(v) } : { data: r.slice(q.fra, Math.min(q.til + 1, q.fra + 1000)), error: null }).then(ok, nei); } };
    return k; } };
}
const LESTUR = () => fall('saekjaSkyrsluskjol') + VAL;
const FOLL = 'saekjaSkyrsluskjol, resolveSkyrsla, valTexti, enginSkyrslaTexti';

test('166 lestur: skýrsla í röð 1001 og aftar finnst, og pörin eru aðeins sótt fyrir staði þar sem val þarf', async () => {
  const skjol = Array.from({ length: 1042 }, (_, i) => d(i + 1, { fyrirtaeki_id: 1000 + i })).concat([d(2001), d(2002)]);
  const w = hlada(), g = sb({ customer_documents: skjol, document_pairs: [par(2001, { solur_id: 501 })] }), F = keyra(w, LESTUR(), FOLL);
  await F.saekjaSkyrsluskjol(g, ['7'], []);
  const r = F.resolveSkyrsla(SALA);
  assert.equal(r.doc.id, 2001); assert.equal(r.val.astaeda, 'par');
  assert.deepEqual(Array.from(g.koll.find((k) => k.t === 'document_pairs').i[1]), ['2001', '2002']);
});
test('166 lestur: bregðist skjölin segir takkinn „náðist ekki", ekki „engin fundin"; bregðist pörin er það sagt í glugganum', async () => {
  let w = hlada(), F = keyra(w, LESTUR(), FOLL);
  await F.saekjaSkyrsluskjol(sb({}, { customer_documents: 'prófvilla' }), ['7'], []);
  assert.match(F.enginSkyrslaTexti(SALA, F.resolveSkyrsla(SALA)), /náðist ekki, svo ekki er vitað hvort skýrsla er til/);
  w = hlada(); F = keyra(w, LESTUR(), FOLL);
  await F.saekjaSkyrsluskjol(sb({ customer_documents: [d(1), d(2)] }, { document_pairs: 'prófvilla' }), ['7'], []);
  assert.match(F.valTexti(SALA, F.resolveSkyrsla(SALA)), /Pörun við reikninga náðist ekki/);
  await F.saekjaSkyrsluskjol(sb({}), ['7'], []);
  assert.match(F.enginSkyrslaTexti(SALA, F.resolveSkyrsla(SALA)), /^Engin úttektarskýrsla fundin fyrir/, 'lesturinn tókst: þá er hún ekki til');
});

// ── sendiglugginn ───────────────────────────────────────────────────────────────────────────────────────
async function gluggi(w, sala) {
  const el = () => ({ style: {}, dataset: {}, isConnected: true, innerHTML: '', textContent: '', h: {}, addEventListener(t, f) { this.h[t] = f; }, querySelector: () => null, remove() {} });
  const box = {}, wrap = Object.assign(el(), { querySelector: (s) => (/^#/.test(s) && wrap.innerHTML.includes('id="' + s.slice(1) + '"') ? (box[s] = box[s] || el()) : null) });
  const opnad = [];
  Object.assign(w, { document: { getElementById: () => null, createElement: () => wrap, body: { appendChild() {} } }, synaLeidrettingu() {}, synaReikning() {}, synaAfhendingu: async () => ({}), openSkyrsla: async (r) => { opnad.push((r.att && r.att.path) || (r.doc && r.doc.storage_path)); } });
  const F = keyra(w, VAL + lausEda('faerSkyrslu') + fall('synaSkyrslu') + fall('openKrafaSendDialog'), 'openKrafaSendDialog');
  F.openKrafaSendDialog(sala);
  for (let i = 0; i < 6; i++) await new Promise((r) => setImmediate(r));
  return { html: wrap.innerHTML, box, opna: () => { box['#_ky-send-open'].h.click(); return opnad.pop(); } };
}
test('sendiglugginn sýnir valið þegar tvær koma til greina og opnar þá skýrslu sem var valin', async () => {
  const w = hlada(); w._state.docsByCo = { 7: [d(20), d(10)] }; w._state.porSkyrslu = [par(10, { solur_id: 501 })];
  const g = await gluggi(w, SALA);
  assert.match(g.html, /2 skýrslur \d{4} koma til greina\. Valin: skjal 10 .*pöruð við R-900001.*Ekki valin: skjal 20/);
  assert.equal(g.opna(), 's/10.pdf');
});
test('festi payday-push aðra skýrslu en valin var hér opnar takkinn hana og reiturinn nefnir hana', async () => {
  const w = hlada({ CompanyAttachments: { list: () => [{ kind: 'skyrsla', year: String(AR), name: 'gomul 111111-1119.pdf', path: 'c/gomul.pdf', uploaded_at: AR + '-01-01' }, { kind: 'skyrsla', year: String(AR), name: 'ny 222222-2229.pdf', path: 'c/ny.pdf', uploaded_at: AR + '-09-01' }] },
    SkyrslaSolu: { athuga: async () => ({ customer_id: 7, skyrsla: { stemmir: true, misraemi: [], path: 'c/ny.pdf', lysing: { nafn: 'ny 222222-2229.pdf' } } }) } });
  const g = await gluggi(w, Object.assign({}, SALA, { customer_kt: '111111-1119' }));
  assert.equal(g.opna(), 'c/ny.pdf');
  assert.match(g.box['#_ky-send-val'].innerHTML, /„ny 222222-2229\.pdf“, af því að hún er sú sem Payday festir við kröfuna/);
});

// ── fjöldasendingin ───────────────────────────────────────────────────────────────────────────────────────
async function senda(solur, svor, docs) {
  const spurt = [], sagt = []; let syna = solur.slice();
  const w = hlada({ confirm: (t) => { spurt.push(t); return true; }, alert: (t) => sagt.push(t), document: { getElementById: () => null }, selectedSales: () => syna.slice(), updateBulkBar() {},
    adeinsKrafaTexti: async () => '', ensureKtForSale: async () => ({ ok: true }), markWorkflowSent() {}, synaXmlHofnun() {}, sleep: async () => {}, load: async () => {}, refreshBadge() {},
    fetch: async (u, o) => { const j = svor[JSON.parse(o.body).sale_id]; return { ok: true, status: 200, json: async () => Object.assign({ ok: true, delivery: 'electronic' }, j) }; } });
  w._state.docsByCo = docs || {}; w._state.selected = new Set();
  const F = keyra(w, VAL + ['faerSkyrslu', 'anSkyrsluTexti', 'skyrslaVantadi'].map(lausEda).join('') + fall('ekkertAfhent') + fall('deliveryNote') + fall('sendSelectedQueue'), 'sendSelectedQueue');
  await F.sendSelectedQueue('send');
  return { spurt: spurt.join('\n'), sagt: sagt.join('\n') };
}
const lina = (t, num) => t.split('\n').find((x) => x.includes(num)) || '';

test('fjöldasending: hver krafa sem fór án skýrslu er nefnd með ástæðu; hinar og búðarsala ekki', async () => {
  const s = (id, num, source, o) => Object.assign({}, SALA, { id, num, source }, o);
  const solur = [s(1, 'R-900001', 'uttekt'), s(2, 'R-900002', 'uttekt', { customer_id: 8 }), s(3, 'R-900003', 'pos', { customer_id: 8 }), s(4, 'R-900004', 'brunakerfi', { customer_id: 8 }), s(5, 'R-900005', 'vatnsudakerfi', { customer_id: 8 })];
  const an = (r) => ({ attached_report: null, attach_skip_reason: r });
  const r = await senda(solur, { 1: { attached_report: { name: 'x.pdf', bytes: 9 } }, 2: an('engin úttektarskýrsla fannst'), 3: an('sale.source er ekki uttekt'), 4: an('engin brunakerfisskýrsla fannst'), 5: an('engin skýrsla úr kerfinu') }, { 7: [d(1)] });
  assert.match(r.sagt, /Sendar: 5/);
  assert.match(lina(r.sagt, 'R-900002'), /ENGIN skýrsla fylgdi \(engin úttektarskýrsla fannst\)/);
  assert.match(lina(r.sagt, 'R-900004'), /ENGIN skýrsla fylgdi/); assert.match(lina(r.sagt, 'R-900005'), /ENGIN skýrsla fylgdi/);
  for (const n of ['R-900001', 'R-900003']) assert.doesNotMatch(lina(r.sagt, n), /skýrsla/, n);
  // og áður en sent er
  const fyrir = r.spurt.split('Engin skýrsla ársins fannst fyrir')[1] || '';
  for (const n of ['R-900002', 'R-900004', 'R-900005']) assert.ok(fyrir.includes(n), n);
  for (const n of ['R-900001', 'R-900003']) assert.ok(!fyrir.includes(n), n);
});
test('fjöldasending: allar með skýrslu → enginn aukatexti', async () => {
  const r = await senda([SALA], { 501: { attached_report: { name: 'x.pdf', bytes: 9 } } }, { 7: [d(1)] });
  assert.doesNotMatch(r.spurt + r.sagt, /skýrsla/i);
});

test('kerfisskyrslaArsins: nýja árið aðeins þegar gamla árið er sannanlega tómt; bregðist lesturinn er kastað villu', async () => {
  const vm = require('node:vm'), src = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'netlify/functions/payday-push.cjs'), 'utf8').replace(/\r\n/g, '\n');
  const m = /async function kerfisskyrslaArsins\([\s\S]*?\n\}\n/.exec(src); assert.ok(m);
  const keyra = (svar) => vm.runInNewContext(m[0] + ';kerfisskyrslaArsins(sale, "brunakerfi")', {
    SUPABASE_URL: 'x', SUPABASE_KEY: 'x', encodeURIComponent, Array, Date, String, Error,
    sale: { customer_id: 3, created_at: '2026-01-10T12:00:00Z', uttektar_ar: 2025 },
    fetch: async (u) => { const v = svar[/year=eq\.(\d+)/.exec(u)[1]]; if (v instanceof Error) throw v; return typeof v === 'number' ? { ok: false, status: v } : { ok: true, json: async () => v }; },
    veljaSkyrslu: async (s, l) => l[0] || null,
  });
  const a = { id: 1, storage_path: 'a.pdf' }, b = { id: 2, storage_path: 'b.pdf' }, drive = { id: 3, drive_file_id: 'd' };
  assert.equal((await keyra({ 2025: [a], 2026: [b] })).storage_path, 'a.pdf');
  assert.equal((await keyra({ 2025: [], 2026: [b] })).storage_path, 'b.pdf');
  assert.equal(await keyra({ 2025: [drive], 2026: [b] }), null, 'gamla skýrslan er aðeins á Drive: röng skýrsla fer ekki í staðinn');
  await assert.rejects(keyra({ 2025: 500, 2026: [b] }), /HTTP 500/);
  await assert.rejects(keyra({ 2025: new Error('net'), 2026: [b] }), /net/);
});
