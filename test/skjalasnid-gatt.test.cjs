// Skjöl Þjónustugáttarinnar í Skjalasniði (604) — 30.12.2026.
// Kúnninn prentar sjö skjöl sjálfur úr gáttinni (/gatt, sjálfstæð síða): Eignarskýrslu, Safnskýrslu, Skjalfestingu 10. gr., Mánaðarskýrslu,
// Reikningayfirlit eftir greiðendum, Eldvarnabók og Þjónustubók brunakerfis. Þau fóru út með window.print() á skjánum sjálfum. Nú eru þau
// smíðuð úr sömu gögnum í nýja útlitinu og prentuð þaðan. Keyrsla: node --test test/skjalasnid-gatt.test.cjs
// Öll nöfn, kennitölur og tölur hér eru tilbúin; ekkert fer á netið né í grunn.
//
// Það sem prófin verja:
//   1. Nýja skjalið ber SAMA efni og gamla prentið: sömu línur í sömu töflum, sömu reitir, sömu tölur og sömu skilyrði.
//   2. Skjárinn er smíðaður af sömu föllum og áður (gamla smiðjan stendur óbreytt og er varaleiðin).
//   3. Varaleiðin: vanti hleðsluskriftuna, svari hún null, sé sniðið óvirkt, kasti smíðin eða kasti prentunin, þá prentar gamla leiðin
//      nákvæmlega eins og áður og bilunin er skráð. Prentun stoppar aldrei á útlitinu.
//   4. Ekkert sem prentstílarnir fela í dag (hnappar, „Spyrja", dálkurinn Þjónusta) fer á nýja prentið.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROT = path.join(__dirname, '..');
const les = p => fs.readFileSync(path.join(ROT, p), 'utf8');
const EIGNAGATT = les('gatt/eignagatt.js'), PORTAL = les('gatt/portal.js'), YFIRSYN = les('gatt/yfirsyn.js'), SKODANIR = les('gatt/skodanir.js'), INDEX = les('gatt/index.html');

// ───────── sniðið sjálft (602 + 604), eins og hleðsluskriftan skilar því á gáttinni ─────────
function snid() {
  const hnutur = () => ({ style: {}, appendChild() {}, setAttribute() {}, remove() {} });
  const document = { getElementById: () => null, createElement: hnutur, addEventListener() {}, head: hnutur(), documentElement: { dataset: {}, appendChild() {} }, body: { classList: { contains: () => false }, appendChild() {} } };
  const window = { addEventListener() {}, location: { origin: 'https://example.is' } };
  const ctx = { window, document, console: { log() {}, warn() {}, error() {} }, setTimeout: () => 0, clearTimeout() {}, Promise, Date, URL, Blob, atob, btoa };
  vm.createContext(ctx);
  vm.runInContext(les('js/patches/602-brunavarnasamningur.js'), ctx);
  vm.runInContext(les('js/patches/604-skjalasnid.js'), ctx);
  return window.Skjalasnid;
}
const S0 = snid();

// ───────── bútar úr frumkóðanum (föllin eru dregin beint úr skránum og keyrð, ekkert afrit af rökunum hér) ─────────
function fall(src, nafn) {
  const i = src.indexOf('function ' + nafn + '(');
  assert.ok(i >= 0, 'fallið ' + nafn + ' fannst ekki');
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
// `var NAFN = …;` (ein eða fleiri línur): frá yfirlýsingunni að fyrstu línu sem lýkur á semíkommu með alla sviga lokaða.
function breyta(src, nafn) {
  const i = src.indexOf('\n  var ' + nafn + ' = ');
  assert.ok(i >= 0, 'breytan ' + nafn + ' fannst ekki');
  const linur = src.slice(i + 1).split('\n'); let ut = '', dypt = 0;
  for (const l of linur) {
    ut += l + '\n';
    for (const c of l) { if ('{[('.includes(c)) dypt++; if (')]}'.includes(c)) dypt--; }
    if (dypt === 0 && /;\s*(\/\/.*)?$/.test(l)) return ut;
  }
  throw new Error('endir á ' + nafn + ' fannst ekki');
}
function milli(src, fra, til) {
  const a = src.indexOf(fra), b = src.indexOf(til, a);
  assert.ok(a >= 0 && b > a, 'kaflinn „' + fra.slice(0, 40) + '“ fannst ekki');
  return src.slice(a, b);
}

// ───────── tilbúin gögn í sama formi og state.data (eftir normalize) ─────────
const tvo = n => (n < 10 ? '0' : '') + n;
function manudir() { const d = new Date(), ut = []; for (let i = 11; i >= 0; i--) { const x = new Date(d.getFullYear(), d.getMonth() - i, 1); ut.push(x.getFullYear() + '-' + tvo(x.getMonth() + 1)); } return ut; }
const dagarSidan = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
const SVOR = { 1: { n: 'ja', a: '' }, 2: { n: 'nei', a: 'Brunahurð í kjallara lokast ekki <fleygur>' }, 3: { n: 'ja', a: '' }, 4: { n: 'ja', a: '' }, 5: { n: 'ja', a: '' }, 6: { n: 'ja', a: '' }, 7: { n: 'ja', a: '' }, 8: { n: 'na', a: '' }, 9: { n: 'ja', a: '' }, 10: { n: 'ja', a: 'Rusl fjarlægt' }, 11: { n: 'ja', a: '' } };
function gogn() {
  const M = manudir(), nu = new Date().getFullYear();
  const A = { id: 11, nafn: 'Dæmihús A', heimilisfang: 'Dæmigata 1, 101 Reykjavík', base_id: 5, greidandi: 'Dæmi ehf. (Dæmi - Dæmigata 1)', greidandi_kt: '000000-0000', i_thjonustu: true, br: true,
    skodun_manudur: 12, bru_skodun_manudur: 6, ar_slokk: [nu - 3], ar_bru: [nu - 1, nu], sidasta_ar: nu - 3, services: [], plans: [], saga: [],
    eign: { landnr: '000000', heitinr: '0000000', staerd_m2: 1240, byggingarar: 1998, tegund: 'Atvinnuhúsnæði', hnit: { lat: 64.1, lng: -21.9 }, mynd: 'https://myndir.test/a.jpg' }, flokkun: { notkun: 'Gististaður & veitingar' },
    kerfi: [{ k: 'slokkvitaeki', skylt: 'ja', til: 'ja', adili: 'okkar', heimild: 'Úttektarskýrsla' }, { k: 'vatnsudakerfi', skylt: 'nei', til: 'nei', heimild: 'Aðaluppdráttur' }, { k: 'utljos', skylt: 'ja', til: 'nei' },
      { k: 'rymingaruppdrattur', skylt: 'skilyrt', til: 'ovitad' }, { k: 'neydarlysing', skylt: 'ja', til: 'ja', adili: 'annar' }, { k: 'serkerfi <x>', skylt: 'annad', til: 'ja', adili: 'Verktaki & synir' }],
    equipment: [{ tegund: 'Léttvatnstæki', staerd: '6 L' }, { tegund: 'Léttvatnstæki', staerd: '6 L' }, { tegund: 'Léttvatnstæki', staerd: '6 L' }, { tegund: 'CO₂-tæki', staerd: '2 kg' }, { tegund: 'Dufttæki', staerd: '6 kg' }, { tegund: 'Dufttæki', staerd: '6 kg' }, { tegund: 'Slöngukefli' }],
    eldvarnabok: [{ manudur: M[11], stada: 'undirritad', undirritad_af: 'Prófari <1>', undirritad_at: M[11] + '-20T10:00:00Z', erindi: true, svor: SVOR }, { manudur: M[10], stada: 'drog', svor: { 1: { n: 'ja', a: '' } } }, { manudur: M[8], stada: 'undirritad', undirritad_af: 'Prófari', undirritad_at: M[8] + '-03', svor: SVOR }],
    brunabok: [{ dags: '2026-12-02', lysing: 'Árleg skoðun brunaviðvörunarkerfis. Allir skynjarar prófaðir <í lagi>.', kvittun: 'Slökkvitæki ehf. · Prófari' }, { dags: '2026-11-14', lysing: 'Falsboð frá reykskynjara í eldhúsi.', kvittun: '' }, { dags: '2026-10-03', lysing: 'Mánaðarleg prófun handboða.', kvittun: 'Umsjónarmaður húss' }] };
  const B = { id: 12, nafn: 'Dæmihús B', heimilisfang: 'Dæmigata 3, 101 Reykjavík', base_id: 6, greidandi: 'Dæmi rekstur ehf.', greidandi_kt: '111111-1119', i_thjonustu: true, br: false, skodun_manudur: 3, ar_slokk: [nu], sidasta_ar: nu,
    taeki: 4, slo: 2, services: [], plans: [], saga: [], eign: null, flokkun: null, kerfi: [], equipment: null, eldvarnabok: null };
  const C = { id: 13, nafn: 'Dæmihús C', heimilisfang: '', base_id: 6, greidandi: 'Dæmi rekstur ehf.', greidandi_kt: '111111-1119', eign: { staerd_m2: 500 }, kerfi: [{ k: 'slokkvitaeki', skylt: 'ja', til: 'ovitad' }], flokkun: null };
  return {
    account: { name: 'Dæmi ehf.', base_id: 5, syn: {} },
    buildings: [A, B], eignir_utan: [C],
    erindi: [
      { id: 1, fid: 11, dags: dagarSidan(18), titill: 'Útljós vantar við neyðarútgang <2. hæð>', abyrgd: 'okkar', stada: 'i_vinnslu', frestur: '2099-01-15', tegund: 'eldvarnabok' },
      { id: 2, fid: 11, dags: dagarSidan(27), titill: 'Brunahurð í kjallara lokast ekki', abyrgd: 'eigandi', stada: 'mottekid', tegund: 'verkbeidni' },
      { id: 3, fid: 11, dags: dagarSidan(40), titill: 'Fyrirspurn um verð', abyrgd: 'ovist', stada: 'svarad', tegund: 'fyrirspurn' },
      { id: 4, fid: 11, dags: dagarSidan(120), titill: 'Slökkvitæki vantaði í eldhús', abyrgd: 'okkar', stada: 'lokid', lokid: dagarSidan(100), lokid_lysing: 'Nýtt CO₂-tæki sett upp & skráð', einkunn: 5, tegund: 'verkbeidni' },
      { id: 5, fid: 11, dags: '2019-01-05', titill: 'Gamalt erindi sem á ekki að sjást', abyrgd: 'okkar', stada: 'lokid', lokid: '2019-02-01', tegund: 'verkbeidni' },
      { id: 6, fid: 11, dags: dagarSidan(200), titill: 'Lokið án dagsetningar', abyrgd: 'annar', stada: 'lokid', tegund: 'annad' },
      { id: 7, fid: 12, dags: dagarSidan(5), titill: 'Erindi á annarri eign', abyrgd: 'okkar', stada: 'mottekid', tegund: 'verkbeidni' }],
    vidhald: [
      { fid: 11, heiti: 'Skoðun lyftu', tidni: 12, sidast: dagarSidan(60), naest: '2099-01-20', abyrgd: 'annar', skirteini: { heiti: 'Skoðunarvottorð' }, gildir_til: '2099-01-20' },
      { fid: 11, heiti: 'Hreinsun eldhúsháfs', tidni: 6, sidast: dagarSidan(200), naest: '2020-11-10', abyrgd: 'eigandi' },
      { fid: 11, heiti: 'Þrýstiprófun <60>', tidni: 60, sidast: '2019-03-14', naest: '2099-03-14', abyrgd: 'okkar', skirteini: { heiti: 'Vottorð & skrá' }, gildir_til: '2020-01-01' },
      { fid: 11, heiti: 'Liður án alls' },
      { fid: 12, heiti: 'Yfirferð brunahurða', tidni: 12, sidast: dagarSidan(30), naest: '2020-01-01', abyrgd: 'okkar' }],
    invoices: [
      { nr: 'R-000007', dags: '2026-12-02', bygging: 'Dæmihús A', fid: 11, lysing: 'Árleg skoðun slökkvitækja & brunaslangna', upphaed: 48360, tegund: 'Slökkvitæki', stada: 'ogreitt' },
      { nr: 'R-000004', dags: '2026-06-14', bygging: 'Dæmihús A', fid: 11, lysing: 'Skoðun brunaviðvörunarkerfis', upphaed: 1586800, tegund: 'Brunakerfi', stada: 'greitt' },
      { nr: 'R-000006', dags: '2026-11-18', bygging: 'Dæmihús B', fid: 12, lysing: 'Árleg skoðun slökkvitækja', upphaed: 27280, tegund: 'Slökkvitæki', stada: 'greitt' },
      { nr: '', dags: '2026-10-09', bygging: 'Dæmihús B', fid: 12, lysing: '', upphaed: null, tegund: '', stada: null },
      { nr: 'R-000005', dags: '2026-10-09', bygging: 'Dæmihús C', fid: 13, lysing: 'Hleðsla <6 tæki>', upphaed: -1200, tegund: 'Verslun', stada: 'greitt' },
      { nr: 'R-000001', dags: '2026-01-12', bygging: 'Óþekkt hús', fid: null, lysing: 'Reikningur án eignar', upphaed: 14900, tegund: 'Verslun', stada: 'greitt' }],
    reports: [], samningar: [], messages: [], postSaga: [], items: [], checklist: [],
  };
}

// ───────── gervisíða: gáttarskrárnar keyrðar á tilbúnum gögnum, DOM-ið er aðeins það sem prentleiðirnar snerta ─────────
function gatt(o) {
  o = o || {};
  const prent = [], timar = [], smellir = [], skrad = [], adal = { klasar: new Set(), buid: [] }, hnutar = {};
  const stakur = sel => hnutar[sel] || (hnutar[sel] = { sel, innerHTML: '', textContent: '', value: '', style: {}, _q: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    querySelector(s) { return this._q[s] || (this._q[s] = stakur(sel + ' ' + s)); }, querySelectorAll: () => [], setAttribute() {}, getAttribute: () => null, addEventListener() {}, append() {}, appendChild() {}, remove() {}, cloneNode() { return stakur(sel + '#afrit'); } });
  const buid = [];
  const document = {
    title: 'Þjónustugátt', querySelector: stakur, querySelectorAll: () => [], getElementById: () => null,
    addEventListener(t, f) { if (t === 'click') smellir.push(f); },
    createElement(t) { const h = { tag: t, innerHTML: '', _q: {}, children: [], style: {}, querySelector(s) { return this._q[s] || (this._q[s] = { value: o.manudur || '', reportValidity: () => true, onclick: null, remove() {} }); }, querySelectorAll: () => [],
      append() { this.children.push.apply(this.children, arguments); }, appendChild(x) { this.children.push(x); }, remove() { this.fjarlaegt = true; }, showModal() { this.opid = true; }, close() { if (this.opid) { this.opid = false; if (this.onclose) this.onclose(); } }, setAttribute() {} }; buid.push(h); return h; },
    body: { style: {}, classList: { add: k => adal.klasar.add(k), remove: k => adal.klasar.delete(k), contains: k => adal.klasar.has(k) }, appendChild(x) { adal.buid.push(x); } },
  };
  const window = { document, print() { prent.push([...adal.klasar].join(' ') || 'skjár'); }, addEventListener() {}, removeEventListener() {}, location: { search: '' } };
  if (o.logProblem) window.logProblem = (k, t) => skrad.push(k + ': ' + t);
  if (o.hlada !== undefined) window.SkjalasnidHlada = o.hlada;
  const ctx = { window, document, console: { log() {}, warn: t => skrad.push('warn ' + t), error() {} }, setTimeout: (f, ms) => { timar.push({ f, ms }); return timar.length; }, clearTimeout() {}, Promise, Date, JSON, Math, Number, String, Array, Object, Error, Set, Map, isTala: n => String(n) };
  ctx.globalThis = ctx; vm.createContext(ctx);
  vm.runInContext('var GattCalendar;' + SKODANIR, ctx, { filename: 'gatt/skodanir.js' });   // GattPlan
  vm.runInContext(YFIRSYN, ctx, { filename: 'gatt/yfirsyn.js' });     // GattOverview
  ctx.GattPlan = window.GattPlan; ctx.GattOverview = window.GattOverview;
  const data = o.data || gogn();
  // portal.js: aðeins það sem prentleiðirnar og reikningayfirlitið nota
  const P = ['esc', 'fmtKr', 'fmtDate', 'KERFI_HEITI', 'MAN_STUTT', 'EB_LIDIR', 'MAN_LANGT'].map(n => breyta(PORTAL, n)).join('') +
    ['eint', 'tala', 'lastDocYear', 'naestaSkodun', 'skodanirEignar', 'eignAfId', 'reEignAf', 'stadaPilla', 'renderReHopad', 'ebManudir', 'ebRod', 'ebB'].map(n => fall(PORTAL, n)).join('\n') +
    '\n' + milli(PORTAL, '/* ══ SKJÖL GÁTTARINNAR Í SKJALASNIÐI', '/* ══ /SKJÖL GÁTTARINNAR Í SKJALASNIÐI');
  vm.runInContext('(function(){ var state = { data: __data, reFilter: __filter }, drB = __drB, eb = __eb; var $ = function (s) { return document.querySelector(s); }; function tegundPilla(t) { return "[" + (t || "") + "]"; } function setReSyn() {}\n' + P +
    '\nwindow.Gatt = { state: state, synOf: function () { return { skyrsla: true }; }, eignAfId: eignAfId, skodanirEignar: skodanirEignar, ebManudir: ebManudir, ebRod: ebRod, MAN_STUTT: MAN_STUTT, MAN_LANGT: MAN_LANGT, KERFI_HEITI: KERFI_HEITI, svgIc: function () { return ""; } };' +
    '\nwindow.__p = { renderReHopad: renderReHopad, reSkjal: reSkjal, rePrenta: rePrenta, ebSkjal: ebSkjal, ebPrenta: ebPrenta, bokPrenta: bokPrenta, eb: eb, EB_LIDIR: EB_LIDIR, fmtKr: fmtKr, fmtDate: fmtDate, ebManudir: ebManudir }; })();',
    Object.assign(ctx, { __data: data, __filter: o.filter || '', __drB: o.drB === undefined ? data.buildings[0] : o.drB, __eb: o.eb || { fid: 11, man: manudir()[11], svor: JSON.parse(JSON.stringify(SVOR)), breytt: false } }), { filename: 'gatt/portal.js (bútar)' });
  // eignagatt.js: hjálparföllin efst og skýrslukaflinn allur (gamla smiðjan, nýja smiðjan, glugginn og smellirnir)
  const E = milli(EIGNAGATT, '  var G = function () { return window.Gatt; };', '  function api(body) {') + milli(EIGNAGATT, '  /* ═══ EIGNARSKÝRSLA · SAFNSKÝRSLA · SKJALFESTING 10. GR.', '  window.GattVinnusvaedi = ');
  vm.runInContext('(function(){ function lokaLikama() {}\n' + E + '\nwindow.__e = { skEign: skEign, skSafn: skSafn, sk10gr: sk10gr }; })();', ctx, { filename: 'gatt/eignagatt.js (bútar)' });
  const keyra = hamark => { for (let n = 0; n < 20; n++) { const t = timar.filter(x => !x.buid && x.ms <= (hamark || 3000)); if (!t.length) break; t.forEach(x => { x.buid = true; x.f(); }); } };
  const bida = async () => { for (let i = 0; i < 12; i++) await new Promise(ok => setImmediate(ok)); };
  const smella = sel => smellir.forEach(f => f({ target: { closest: s => (s === sel ? {} : null) }, preventDefault() {} }));
  return { window, ctx, data, prent, timar, skrad, adal, buid, hnutar, stakur, keyra, bida, smella, P: window.__p, E: window.__e };
}
// snið sem geymir það sem prenta() fær í stað þess að opna prentglugga
function gripa(o) { o = o || {}; const ut = []; const S = Object.assign({}, S0, { prenta: async h => { ut.push(h); if (o.kasta) throw new Error(o.kasta); return true; } }); if (o.ovirkt) S.virkt = () => false; return { S, ut }; }

// ───────── lestur á HTML ─────────
const af = h => h.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ');
const hreint = h => af(String(h).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const an = h => h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/data:[^"')]+/g, '');
const texti = h => hreint(an(h));
// allar töflulínur: [[reitur, …], …]
function linur(h) { const ut = []; const re = /<tr[^>]*>([\s\S]*?)<\/tr>/g; let m; while ((m = re.exec(an(h)))) { const c = []; const rc = /<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g; let x; while ((x = rc.exec(m[1]))) c.push(hreint(x[1])); ut.push(c); } return ut; }
const hefurLinu = (L, l) => L.some(x => JSON.stringify(x) === JSON.stringify(l));
// reitapör gamla skjásins (<small>heiti</small><b>gildi</b>) og nýja skjalsins (<span>heiti</span><b>gildi</b>)
const porGomul = h => { const ut = []; const re = /<div><small>([\s\S]*?)<\/small><b[^>]*>([\s\S]*?)<\/b><\/div>/g; let m; while ((m = re.exec(h))) ut.push([hreint(m[1]), hreint(m[2])]); return ut; };
const porNy = h => { const ut = []; const re = /<div><span>([\s\S]*?)<\/span><b>([\s\S]*?)<\/b><\/div>/g; let m; while ((m = re.exec(an(h)))) ut.push([hreint(m[1]), hreint(m[2])]); return ut; };
const allirBitar = h => an(h).split(/<[^>]+>/).map(x => af(x).replace(/\s+/g, ' ').trim()).filter(Boolean);

// Smellur á prenthnappinn með sniðið hlaðið: skilar gamla skjánum og nýja skjalinu.
async function skyrsla(ham, veljaEign, o) {
  const g = gatt(o), s = gripa();
  g.window.SkjalasnidHlada = async () => s.S;
  g.window.GattSkyrsla.opna(ham, veljaEign ? veljaEign(g.data) : null);
  const gamalt = g.stakur('#skr-body').innerHTML;
  g.smella('#skr-prenta'); await g.bida(); g.keyra();
  return { g, gamalt, nytt: s.ut[0], fjoldi: s.ut.length };
}

// ═════════════════════════ 0 · síðan sjálf ═════════════════════════
test('gáttin hleður hleðsluskriftu sniðsins og skrárnar fjórar bera nýtt útgáfumerki (klukkustundar skyndiminni)', () => {
  assert.match(INDEX, /<script src="\/js\/skjalasnid-hlada\.js\?v=[^"]+"><\/script>/);
  for (const f of ['eignagatt', 'skodanir', 'yfirsyn', 'portal']) {
    const m = new RegExp('<script src="/gatt/' + f + '[.]js[?]v=([0-9]{8})[^"]*"').exec(INDEX);
    assert.ok(m, f + '.js er hlaðin'); assert.ok(m[1] >= '20261230', f + '.js: útgáfumerkið er frá 30.12.2026 eða nýrra, var ' + m[1]);
  }
  assert.ok(INDEX.indexOf('/js/skjalasnid-hlada.js') < INDEX.indexOf('/gatt/portal.js'), 'hleðsluskriftan er komin áður en smellt er');
});

test('skrárnar hlaðast enn án vafra (föll á þjóni og önnur próf lesa skodanir.js og yfirsyn.js með module einu saman)', () => {
  for (const s of [SKODANIR, YFIRSYN]) { const m = {}; vm.runInNewContext(s, { module: m }); assert.ok(m.exports && typeof m.exports === 'object'); }
  const m = {}; vm.runInNewContext(YFIRSYN, { module: m }); assert.strictEqual(typeof m.exports.skjal.prenta, 'function'); assert.strictEqual(typeof m.exports.summary, 'function');
  const p = {}; vm.runInNewContext(SKODANIR, { module: p }); assert.strictEqual(typeof p.exports.bokSkjal, 'function'); assert.strictEqual(typeof p.exports.book, 'function');
});

test('bannorð í skjölum: ekkert toLocaleString og enginn eigin prentgluggi í nýju smiðjunum', () => {
  const nyttPortal = milli(PORTAL, '/* ══ SKJÖL GÁTTARINNAR Í SKJALASNIÐI', '/* ══ /SKJÖL GÁTTARINNAR Í SKJALASNIÐI');
  const nyttEign = milli(EIGNAGATT, '/* ═══ SÖMU ÞRJÚ SKJÖL Í SKJALASNIÐI', '  function opnaSk(');
  for (const k of [nyttPortal, nyttEign, YFIRSYN, SKODANIR]) { assert.ok(!/toLocale\w*String\(/.test(k.replace(/\/\/.*$/gm, ''))); assert.ok(!/window\.open\(/.test(k)); }
});

// ═════════════════════════ 1 · sameiginlega prentleiðin ═════════════════════════
test('prentleiðin: nýja skjalið fer í Skjalasnid.prenta og gamla leiðin er ekki snert', async () => {
  const g = gatt(), s = gripa(); g.window.SkjalasnidHlada = async () => s.S;
  let gamla = 0;
  const svar = await g.window.GattOverview.skjal.prenta('Prófskjal', S => { assert.strictEqual(S, s.S); return '<html>nýtt</html>'; }, () => gamla++);
  assert.strictEqual(svar, true); assert.deepStrictEqual(s.ut, ['<html>nýtt</html>']); assert.strictEqual(gamla, 0); assert.deepStrictEqual(g.skrad, []);
});

test('prentleiðin: í öllum bilunartilvikum prentar gamla leiðin einu sinni og kúnninn sér enga villu', async () => {
  const tilvik = [
    ['hleðsluskriftan er ekki á síðunni', undefined, null, false],
    ['hleðslan svarar null (602/604 náðust ekki)', async () => null, null, false],
    ['hleðslan kastar', async () => { throw new Error('net'); }, null, true],
    ['sniðið er óvirkt (neyðarrofi)', async () => gripa({ ovirkt: true }).S, null, false],
    ['smíðin kastar', async () => gripa().S, () => { throw new Error('gögn vantar'); }, true],
    ['prentunin kastar (kemst ekki á blað)', async () => gripa({ kasta: 'Efnið kemst ekki á blaðið' }).S, null, true],
  ];
  for (const [heiti, hlada, smida, aAdSkra] of tilvik) {
    for (const medLog of [true, false]) {
      const g = gatt({ hlada, logProblem: medLog }); let gamla = 0;
      const svar = await g.window.GattOverview.skjal.prenta('Prófskjal', smida || (() => '<html></html>'), () => gamla++);
      assert.strictEqual(svar, false, heiti); assert.strictEqual(gamla, 1, heiti + ': gamla leiðin prentar einu sinni');
      if (aAdSkra) { assert.strictEqual(g.skrad.length, 1, heiti + ': bilunin er skráð'); assert.match(g.skrad[0], medLog ? /^skjalasnid_smidi_brast: Prófskjal: / : /^warn \[skjalasnid_smidi_brast\] Prófskjal: /); }
      else assert.deepStrictEqual(g.skrad, [], heiti + ': ekkert að skrá, sniðið er einfaldlega ekki til staðar');
    }
  }
});

test('prentleiðin: annar smellur á meðan sniðið er sótt prentar ekki tvisvar, og næsti smellur eftir það virkar', async () => {
  const g = gatt(), s = gripa(); let sleppa; g.window.SkjalasnidHlada = () => new Promise(ok => { sleppa = () => ok(s.S); });
  const P = g.window.GattOverview.skjal; let gamla = 0;
  const a = P.prenta('A', () => 'a', () => gamla++), b = P.prenta('B', () => 'b', () => gamla++);
  assert.strictEqual(await b, false, 'seinni smellurinn gerir ekkert'); sleppa();
  assert.strictEqual(await a, true); assert.deepStrictEqual(s.ut, ['a']); assert.strictEqual(gamla, 0);
  g.window.SkjalasnidHlada = async () => s.S;
  assert.strictEqual(await P.prenta('C', () => 'c', () => gamla++), true); assert.deepStrictEqual(s.ut, ['a', 'c']);
});

// ═════════════════════════ 2 · Eignarskýrsla ═════════════════════════
test('Eignarskýrsla: nýja skjalið ber allar töflulínur, reiti og fyrirsagnir gamla prentsins', async () => {
  const { g, gamalt, nytt, fjoldi } = await skyrsla('eign', d => d.buildings[0]);
  assert.strictEqual(fjoldi, 1); assert.deepStrictEqual(g.prent, [], 'gamla prentið fór ekki af stað');
  assert.strictEqual(gamalt, g.E.skEign(g.data.buildings[0]), 'skjárinn er smíðaður af gömlu smiðjunni, óbreyttri');
  const N = linur(nytt), G = linur(gamalt);
  assert.ok(G.length >= 25, 'gamla skýrslan ber margar línur (' + G.length + ')');
  for (const l of G) assert.ok(hefurLinu(N, l), 'línan vantar í nýja skjalið: ' + JSON.stringify(l));
  assert.strictEqual(N.length, G.length, 'engri línu bætt við');
  const pn = porNy(nytt); for (const p of porGomul(gamalt)) assert.ok(hefurLinu(pn, p), 'reitinn vantar: ' + JSON.stringify(p));
  const t = texti(nytt);
  for (const b of ['BRUNAHÓLF · SLÖKKVITÆKI EHF. · ÞJÓNUSTUGÁTT', 'Eignarskýrsla', 'Dæmihús A', 'Dæmigata 1, 101 Reykjavík', 'Í þjónustu Slökkvitækja ehf.', 'Dæmi ehf.', 'Eignin', 'Kerfi og kröfur', '6 kerfi', 'Búnaður', '7 stk', 'Skoðanir',
    'Opin erindi og verkefni', 'Lokið síðustu 12 mánuði', 'Viðhaldsáætlun og skírteini', 'Eldvarnabók — eigið eftirlit, síðustu 12 mánuðir', '2 undirritað · 1 drög', 'Stærð 1240 m²', 'Hnit 64.1, -21.9', 'Notkun Gististaður & veitingar',
    'Útgefið úr þjónustugátt Brunahólf · Slökkvitæki ehf. ' + g.P.fmtDate(new Date().toISOString()) + ' · Gögn eins og þau stóðu á útgáfudegi — tækjaskrá, skýrslur og reikningar eru áfram frumheimildin.'])
    assert.ok(t.includes(b), 'vantar: ' + b);
  assert.ok(!t.includes('Gamalt erindi sem á ekki að sjást'), 'erindi lokið fyrir meira en ári er ekki á skýrslunni'); assert.ok(!t.includes('Erindi á annarri eign'));
  assert.match(nytt, /<span class="ek">á eftir<\/span>/, 'skoðun á eftir er rauð'); assert.match(nytt, /<span class="ek">Vantar<\/span>/); assert.match(nytt, /<i>Óvitað<\/i>/);
  assert.ok(nytt.includes('Útljós vantar við neyðarútgang &lt;2. hæð&gt;'), 'texti úr gögnum er alltaf öruggur'); assert.ok(!nytt.includes('<2. hæð>'));
  // mánaðarröndin: sömu 12 mánuðir í sömu röð og með sömu stöðu
  const rond = h => { const ut = []; const re = /<span(?: class="(ok|dr|)")?(?: title="[^"]*")?>([A-ZÁÍÓÚa-záíóúæö]{3})<\/span>/g; let m; while ((m = re.exec(h))) ut.push((m[1] || '') + ':' + m[2]); return ut; };
  assert.strictEqual(rond(gamalt).length, 12); assert.deepStrictEqual(rond(nytt.slice(nytt.indexOf('gt-eb"'))).slice(0, 12), rond(gamalt));
  assert.match(nytt, /^<!DOCTYPE html>/); assert.match(nytt, /<title>Eignarskýrsla Dæmihús A<\/title>/); assert.ok(nytt.includes('class="sida"'));
});

test('Eignarskýrsla: tóm eign fær sömu tómu textana og áður, og eign utan þjónustu er merkt þannig', async () => {
  const { gamalt, nytt } = await skyrsla('eign', d => d.eignir_utan[0]);
  const t = texti(nytt);
  assert.ok(t.includes('Utan þjónustu')); assert.ok(!t.includes('Í þjónustu Slökkvitækja'));
  assert.strictEqual((gamalt.match(/Ekkert skráð\./g) || []).length, 5); assert.strictEqual((nytt.match(/Ekkert skráð\./g) || []).length, 5, 'fimm tómar töflur, eins og á skjánum');
  assert.ok(!t.includes('Eldvarnabók — eigið eftirlit'), 'eign án eldvarnabókar fær ekki þann kafla'); assert.ok(!hreint(gamalt).includes('Eldvarnabók — eigið eftirlit'));
  const { nytt: nB, gamalt: gB } = await skyrsla('eign', d => d.buildings[1]);
  assert.ok(hreint(gB).includes('Engar fasteignaupplýsingar skráðar.')); assert.ok(texti(nB).includes('Engar fasteignaupplýsingar skráðar.'));
  for (const l of linur(gB)) assert.ok(hefurLinu(linur(nB), l), JSON.stringify(l));
});

// ═════════════════════════ 3 · Safnskýrsla ═════════════════════════
test('Safnskýrsla: langsnið, sama lína fyrir hverja eign og sömu samtölur', async () => {
  const { g, gamalt, nytt } = await skyrsla('safn');
  assert.strictEqual(gamalt, g.E.skSafn());
  assert.match(nytt, /class="sida ls"/, 'tíu dálkar: blaðið liggur á hlið');
  const N = linur(nytt), G = linur(gamalt);
  assert.strictEqual(G.length, 4, 'haus og þrjár eignir'); assert.deepStrictEqual(N, G);
  assert.deepStrictEqual(porNy(nytt), porGomul(gamalt), 'Eignir · Búnaður · Skoðanir á eftir · Opin erindi · Viðhald á eftir');
  const t = texti(nytt); for (const b of ['Safnskýrsla', '3 eignir · 2 í þjónustu', 'Dæmi ehf.', 'Útgefið úr þjónustugátt']) assert.ok(t.includes(b), b);
  assert.match(nytt, /<span>Viðhald á eftir<\/span><b><span class="ek">2<\/span><\/b>/); assert.match(nytt, /<title>Safnskýrsla Dæmi ehf\.<\/title>/);
});

// ═════════════════════════ 4 · Skjalfesting 10. gr. ═════════════════════════
test('Skjalfesting 10. gr.: hver eign með sömu reiti, töflur og skilyrði; undirskriftarlínur og fótur', async () => {
  const { g, gamalt, nytt } = await skyrsla('10gr');
  assert.strictEqual(gamalt, g.E.sk10gr(null));
  const N = linur(nytt), G = linur(gamalt);
  assert.ok(G.length >= 8); for (const l of G) assert.ok(hefurLinu(N, l), 'línan vantar: ' + JSON.stringify(l)); assert.strictEqual(N.length, G.length);
  const pn = porNy(nytt); for (const p of porGomul(gamalt)) assert.ok(hefurLinu(pn, p), 'reitinn vantar: ' + JSON.stringify(p));
  const t = texti(nytt);
  for (const b of ['Skjalfesting eigin eldvarnaeftirlits', '2 eignir · skv. 10. gr. reglugerðar 723/2017', 'framvísunar fyrir eldvarnaeftirlit', 'Fyrir hönd eiganda / forráðamanns', 'Dagsetning', 'Ekki í eldvarnabók', '2 af 12 undirritað', '— útrunnið',
    'Hér er tekið saman, fyrir hverja eign, mánaðarlegt eigið eftirlit (eldvarnabók), hver undirritaði, skoðanir þjónustuaðila, skírteini og viðhald sem framkvæmt var síðustu 12 mánuði, og opin frávik. Gögnin eru úr þjónustugátt Brunahólfs · Slökkvitækja ehf. á útgáfudegi.',
    'Dæmihús A', 'Dæmihús B', 'Dæmigata 3, 101 Reykjavík', 'Útgefið úr þjónustugátt']) assert.ok(t.includes(b), 'vantar: ' + b);
  assert.ok(!t.includes('Dæmihús C'), 'eign utan þjónustu er ekki á skjalfestingunni');
  assert.strictEqual((nytt.match(/class="gt-eb"/g) || []).length, 1, 'mánaðarröndin aðeins á eign sem er í eldvarnabók'); assert.strictEqual((gamalt.match(/class="sk-eb"/g) || []).length, 1);
  assert.match(nytt, /<div class="un"><div class="l"><div>Fyrir hönd eiganda \/ forráðamanns<\/div><div>Dagsetning<\/div><\/div><\/div>/);
});

test('Skjalfesting 10. gr. fyrir eina eign: aðeins hún, og nafnið í yfirskriftinni eins og áður', async () => {
  const { g, gamalt, nytt } = await skyrsla('10gr', d => d.buildings[0]);
  assert.strictEqual(gamalt, g.E.sk10gr(g.data.buildings[0]));
  const t = texti(nytt); assert.ok(t.includes('Dæmihús A · skv. 10. gr. reglugerðar 723/2017')); assert.ok(!t.includes('Dæmihús B')); assert.ok(!t.includes('2 eignir'));
  for (const l of linur(gamalt)) assert.ok(hefurLinu(linur(nytt), l), JSON.stringify(l));
});

test('skýrslurnar þrjár: bregðist sniðið prentar skjárinn eins og áður (body.sk-prent + window.print)', async () => {
  for (const [ham, velja] of [['eign', d => d.buildings[0]], ['safn', null], ['10gr', null]]) {
    for (const hlada of [undefined, async () => null, async () => gripa({ kasta: 'kemst ekki á blað' }).S]) {
      const g = gatt({ hlada });
      g.window.GattSkyrsla.opna(ham, velja ? velja(g.data) : null);
      const fyrir = g.stakur('#skr-body').innerHTML;
      g.smella('#skr-prenta'); await g.bida();
      assert.ok(g.adal.klasar.has('sk-prent'), ham + ': prentklasinn er settur á undan prentun'); g.keyra();
      assert.deepStrictEqual(g.prent, ['sk-prent'], ham + ': skjárinn prentaður einu sinni með prentstílunum'); assert.ok(!g.adal.klasar.has('sk-prent'), 'klasinn tekinn af á eftir');
      assert.strictEqual(g.stakur('#skr-body').innerHTML, fyrir, 'skjárinn er ósnertur');
    }
  }
});

// ═════════════════════════ 5 · Reikningayfirlit eftir greiðendum ═════════════════════════
// Gamla prentið: dálkurinn Þjónusta (4.) er falinn í prentstílunum, og hlekkirnir „Spyrja" / „Biðja um frestun" líka.
const falidAfPrenti = h => h.replace(/<a [^>]*class="frest"[\s\S]*?<\/a>/g, '').split('<th>Þjónusta</th>').join('').replace(/(<td class="dim">[\s\S]*?<\/td>)<td>[\s\S]*?<\/td>(<td class="num">)/g, '$1$2');
const gamlarReikningalinur = h => linur(h.replace(/<a [^>]*class="frest"[\s\S]*?<\/a>/g, '')).map(l => l.length === 6 ? l.slice(0, 3).concat(l.slice(4)) : l);
test('Reikningayfirlit: sömu greiðendur, eignir, reikningar og samtölur og á gamla prentinu', async () => {
  for (const filter of ['', 'Dæmihús B']) {
    const g = gatt({ filter }), s = gripa(); g.window.SkjalasnidHlada = async () => s.S;
    g.P.renderReHopad(filter); const gamalt = g.stakur('#re-hopad').innerHTML;
    g.P.rePrenta(); await g.bida(); g.keyra();
    assert.strictEqual(s.ut.length, 1); assert.deepStrictEqual(g.prent, []);
    const nytt = s.ut[0], N = linur(nytt), G = gamlarReikningalinur(gamalt), t = texti(nytt);
    assert.ok(G.length >= (filter ? 3 : 9), 'gamla yfirlitið ber línur (' + G.length + ')');
    for (const l of G) assert.ok(hefurLinu(N, l), 'línan vantar í nýja yfirlitið: ' + JSON.stringify(l));
    // hver bútur gamla prentsins (nöfn, kennitölur, fjöldi, upphæðir) stendur í nýja skjalinu
    // Hausinn („nafn · dagur · sía“ í einni línu) stendur í haus sniðsins: nafnið feitletrað og dagurinn og sían undir. Sömu hlutar, hver fyrir sig.
    const haus = (gamalt.match(/<div class="rh-haus">[\s\S]*?<\/div><\/div>/) || [''])[0], hlutar = hreint((haus.match(/<span>([\s\S]*?)<\/span>/) || ['', ''])[1]).split(' · ');
    assert.strictEqual(hlutar.length, filter ? 3 : 2, 'haus gamla prentsins: nafn, dagur og sía');
    for (const hl of hlutar) assert.ok(t.includes(hl), 'vantar úr haus gamla prentsins: „' + hl + '“');
    // Neðsta línan („Samtals allir greiðendur · N reikningar · M greiðendur · upphæð“) er þrjár samtölulínur í sniðinu, eins og á prufusíðunni. Sömu tölur.
    const sam = (gamalt.match(/<div class="rh-samtals">[\s\S]*?<\/div>/) || [''])[0];
    if (sam) { const [k, n, v] = allirBitar(sam), p = n.split(' · ');
      for (const x of ['Reikningar ' + p[0] + (p[2] ? ' · ' + p[2] : ''), 'Greiðendur ' + p[1], k + ' ' + v]) assert.ok(t.includes(x), 'samtalan neðst: „' + x + '“'); }
    const bitar = allirBitar(falidAfPrenti(gamalt.replace(haus, '<b>Reikningayfirlit eftir greiðendum</b>').replace(sam, ''))).filter(b => !/^\[.*\]$/.test(b) && b !== '·');
    for (const b of bitar) assert.ok(t.includes(b.replace(/^· /, '').replace(/ ·$/, '')), 'vantar af gamla prentinu: „' + b + '“');
    assert.ok(!t.includes('Spyrja') && !t.includes('Biðja um frestun'), 'hlekkir sem prentstílarnir fela fara ekki á blaðið');
    assert.ok(!/<th[^>]*>Þjónusta<\/th>/.test(nytt), 'dálkurinn Þjónusta er falinn á prenti í dag og er það áfram');
    assert.ok(t.includes('Reikningayfirlit eftir greiðendum')); assert.ok(t.includes('Dæmi ehf.'));
    if (filter) { assert.ok(t.includes('· Dæmihús B'), 'sían stendur í hausnum eins og áður'); assert.ok(!t.includes('R-000007')); }
    else { assert.ok(t.includes('1.676.140 kr.'), 'heildin'); assert.ok(t.includes('−1.200 kr.')); assert.match(nytt, /<span class="kr">Ógreitt<\/span>/); assert.ok(t.includes('Greiðandi · kt. 000000-0000')); assert.ok(t.includes('1 án upphæðar')); assert.ok(t.includes('Greiðandi óþekktur') || t.includes('Dæmi ehf.')); }
  }
});

test('Reikningayfirlit: enginn reikningur gefur sama tóma textann, og bilun prentar skjáinn með body.re-prent', async () => {
  const d = gogn(); d.invoices = [];
  const g = gatt({ data: d }), s = gripa(); g.window.SkjalasnidHlada = async () => s.S;
  g.P.rePrenta(); await g.bida();
  assert.ok(texti(s.ut[0]).includes('Engir reikningar skráðir')); assert.ok(!texti(s.ut[0]).includes('Samtals allir greiðendur'));
  for (const hlada of [undefined, async () => null, async () => gripa({ kasta: 'x' }).S]) {
    const v = gatt({ hlada }); v.P.rePrenta(); await v.bida();
    assert.ok(v.adal.klasar.has('re-prent')); v.keyra();
    assert.deepStrictEqual(v.prent, ['re-prent']); assert.ok(!v.adal.klasar.has('re-prent'));
  }
  assert.match(PORTAL, /closest\('#re-prenta'\)\) \{[\s\S]{0,260}setReSyn\('greidandi'\);\s*rePrenta\(\);/, 'smellurinn skiptir enn yfir á hópuðu sýnina og prentar svo');
});

// ═════════════════════════ 6 · Eldvarnabók ═════════════════════════
test('Eldvarnabók: allir ellefu liðir með niðurstöðu og athugasemd, og undirritunin', async () => {
  const g = gatt(), s = gripa(); g.window.SkjalasnidHlada = async () => s.S;
  g.P.ebPrenta(); await g.bida();
  assert.strictEqual(s.ut.length, 1); assert.deepStrictEqual(g.prent, []);
  const nytt = s.ut[0], N = linur(nytt), t = texti(nytt), M = g.P.ebManudir(), heiti = M[11].heiti;
  assert.deepStrictEqual(N[0], ['Nr', 'Liður', 'Niðurstaða', 'Athugasemd']); assert.strictEqual(N.length, 12);
  g.P.EB_LIDIR.forEach((l, i) => { const sv = SVOR[l[0]];
    assert.deepStrictEqual(N[i + 1], [String(l[0]), (l[1] + ' ' + l[2]).trim(), sv.n === 'ja' ? 'Já' : sv.n === 'nei' ? 'Nei' : 'Á ekki við', sv.a], 'liður ' + l[0]); });
  assert.match(nytt, /<td><span class="ek">Nei<\/span><\/td>/, 'frávik er rautt'); assert.match(nytt, /<svg class="hak"[^>]*>[\s\S]*?<\/svg>Já/);
  for (const b of ['Gátlisti · eigið eftirlit', 'Dæmihús A · ' + heiti, 'Undirritað', 'Undirritað af Prófari <1> · ' + g.P.fmtDate(M[11].key + '-20T10:00:00Z') + ' · frávik send sem erindi', 'Dæmigata 1, 101 Reykjavík']) assert.ok(t.includes(b), 'vantar: ' + b);
  assert.ok(nytt.includes('data-d="' + heiti.charAt(0).toUpperCase() + heiti.slice(1) + '"'), 'mánuðurinn stendur í pillunni');
  assert.ok(!t.includes('Prenta'), 'hnappurinn er ekki á blaðinu'); assert.ok(!t.includes('Vista drög'));
  // eldri undirritaður mánuður án erindis
  const g2 = gatt({ eb: { fid: 11, man: manudir()[8], svor: JSON.parse(JSON.stringify(SVOR)) } }), s2 = gripa(); g2.window.SkjalasnidHlada = async () => s2.S;
  g2.P.ebPrenta(); await g2.bida();
  assert.ok(texti(s2.ut[0]).includes('Undirritað af Prófari · ' + g2.P.fmtDate(manudir()[8] + '-03'))); assert.ok(!texti(s2.ut[0]).includes('frávik send sem erindi'));
});

test('Eldvarnabók: bilun, eða mánuður sem er ekki undirritaður, prentar skjáinn eins og áður', async () => {
  for (const hlada of [undefined, async () => null, async () => gripa({ kasta: 'x' }).S]) { const g = gatt({ hlada }); g.P.ebPrenta(); await g.bida(); g.keyra(); assert.deepStrictEqual(g.prent, ['skjár']); }
  const g = gatt({ eb: { fid: 11, man: manudir()[10], svor: {} } }), s = gripa(); g.window.SkjalasnidHlada = async () => s.S;
  g.P.ebPrenta(); await g.bida(); g.keyra();
  assert.deepStrictEqual(s.ut, []); assert.deepStrictEqual(g.prent, ['skjár']); assert.strictEqual(g.skrad.length, 1);
  assert.match(PORTAL, /closest\('#eb-prenta'\)\) \{ ebPrenta\(\); return; \}/);
});

// ═════════════════════════ 7 · Þjónustubók brunakerfis ═════════════════════════
test('Þjónustubók: hver færsla með dagsetningu, lýsingu og kvittun, í sömu röð og á skjánum', async () => {
  const g = gatt(), s = gripa(); g.window.SkjalasnidHlada = async () => s.S;
  const gamalt = g.window.GattPlan.book(g.data.buildings[0]);
  g.P.bokPrenta({ closest: () => g.stakur('.gs-log') }); await g.bida();
  assert.strictEqual(s.ut.length, 1); assert.deepStrictEqual(g.prent, []);
  const nytt = s.ut[0], t = texti(nytt), N = linur(nytt);
  const G = []; const re = /<div><time>([\s\S]*?)<\/time><p>([\s\S]*?)<\/p><\/div>/g; let m; while ((m = re.exec(gamalt))) G.push([hreint(m[1]), hreint(m[2])]);
  assert.strictEqual(G.length, 3); assert.deepStrictEqual(N, G);
  assert.deepStrictEqual(N[0], ['02.12.2026', 'Árleg skoðun brunaviðvörunarkerfis. Allir skynjarar prófaðir <í lagi>. Slökkvitæki ehf. · Prófari']);
  for (const b of ['Brunahólf / Þjónustubók brunakerfis', 'Dæmigata 1, 101 Reykjavík', 'Þjónustu- og atvikaskrá', 'lesaðgangur']) assert.ok(t.includes(b), b);
  assert.ok(!t.includes('Prenta / PDF'), 'hnappurinn er ekki á blaðinu'); assert.match(nytt, /<table class="tf gt-log">/, 'tafla, svo löng bók skiptist á línumörkum milli síðna');
  assert.strictEqual(typeof g.window.GattPlan.book, 'function'); assert.ok(gamalt.includes('data-gs-print'), 'skjárinn ber enn prenthnappinn');
});

test('Þjónustubók: bilun prentar afritið af skjánum eins og áður', async () => {
  for (const hlada of [undefined, async () => null, async () => gripa({ kasta: 'x' }).S]) {
    const g = gatt({ hlada });
    g.P.bokPrenta({ closest: () => g.stakur('.gs-log') }); await g.bida();
    assert.deepStrictEqual(g.prent, ['skjár']);
    const sida = g.adal.buid.find(x => x.id === 'gs-print'); assert.ok(sida, 'gamla prentsíðan var sett á skjalið'); assert.strictEqual(sida.fjarlaegt, true, 'og tekin burt eftir prentun');
    assert.strictEqual(sida.children[0].textContent, 'Brunahólf  /  Þjónustubók brunakerfis');
  }
  const g = gatt({ drB: null, hlada: async () => gripa().S }); g.P.bokPrenta({ closest: () => g.stakur('.gs-log') }); await g.bida();
  assert.deepStrictEqual(g.prent, ['skjár'], 'engin eign opin: gamla leiðin');
  assert.match(PORTAL, /closest\('\[data-gs-print\]'\)\)\{\s*bokPrenta\(t\);\s*return;\s*\}/);
});

// ═════════════════════════ 8 · Mánaðarskýrsla ═════════════════════════
function manadargogn() {
  const d = gogn(); d.account.notandi = { hlutverk: 'eigandi' };
  d.buildings[0].services = [{ k: 'slokkvitaeki', name: 'Slökkvitæki', state: 'ok', next: 2027 * 12 + 12, slots: [], interval: 12 }, { k: 'brunavidvorunarkerfi', name: 'Brunakerfi', state: 'late', next: 2026 * 12 + 2, slots: [], interval: 12 }];
  d.buildings[1].services = [{ k: 'vatnsudakerfi', name: 'Vatnsúðakerfi', state: 'start', next: null, slots: [], interval: 3 }];
  return d;
}
async function manadarskyrsla(o) {
  const d = manadargogn(), g = gatt(Object.assign({ data: d, manudur: '2026-11' }, o));
  g.ctx.GattCalendar = { schedule: () => ({ events: [{ id: 2026 * 12 + 11, state: 'done', i: 0, name: 'Slökkvitæki' }, { id: 2026 * 12 + 11, state: 'done', i: 1, name: 'Vatnsúðakerfi <1>' }, { id: 2026 * 12 + 11, state: 'plan', i: 1, name: 'Ógerð skoðun' }, { id: 2026 * 12 + 10, state: 'done', i: 0, name: 'Annar mánuður' }] }) };
  vm.runInContext('GattCalendar = globalThis.GattCalendar;', g.ctx);
  g.window.GattOverview.monthly(d, o && o.syn || {}, g.window.GattPlan, b => b.heimilisfang.split(',')[0], (u, w) => u + '?w=' + w);
  const gluggi = g.buid.find(x => x.tag === 'dialog'); assert.ok(gluggi && gluggi.opid, 'valglugginn er opinn eins og áður');
  gluggi.querySelector('.gbtn').onclick(); await g.bida(); g.keyra(); await g.bida();
  return { g, d, gluggi, gamalt: (g.buid.find(x => x.id === 'gs-print') || {}).innerHTML };
}
test('Mánaðarskýrsla: skráðar skoðanir mánaðarins, samtala reikninga og staða hverrar eignar', async () => {
  const s = gripa(), { g, gluggi, gamalt } = await manadarskyrsla({ hlada: async () => s.S });
  assert.strictEqual(s.ut.length, 1); assert.deepStrictEqual(g.prent, []); assert.strictEqual(gamalt, undefined, 'gamla prentsíðan var ekki smíðuð');
  assert.strictEqual(gluggi.opid, false, 'valglugganum er lokað eins og áður');
  const nytt = s.ut[0], t = texti(nytt), N = linur(nytt), idag = new Date().getDate() + '.' + (new Date().getMonth() + 1) + '.' + new Date().getFullYear();
  assert.deepStrictEqual(N.slice(0, 2), [['Dæmigata 1 · Slökkvitæki'], ['Dæmigata 3 · Vatnsúðakerfi <1>']]);
  assert.deepStrictEqual(N.slice(2), [['', 'Dæmigata 1 Slökkvitæki · Í skilum · desember 2027 Brunakerfi · Fram yfir tíma · febrúar 2026'], ['', 'Dæmigata 3 Vatnsúðakerfi · Í undirbúningi']]);
  for (const b of ['Mánaðarskýrsla · nóvember 2026', 'Dæmi ehf.', 'Brunahólf / Slökkvitæki ehf.', 'Skráðar skoðanir', 'Samtala skráðra reikningsfjárhæða í mánuðinum', '27.280 kr.', '(1)', 'Staða ' + idag + ' og næstu skoðanir', 'Áætlaðir mánuðir geta breyst. Hver þjónusta hefur sína eigin áætlun.'])
    assert.ok(t.includes(b), 'vantar: ' + b);
  assert.match(nytt, /<h2>Skráðar skoðanir<\/h2><span class="kx">2<\/span>/); assert.ok(nytt.includes('data-d="Nóvember 2026"'));
  assert.ok(nytt.includes('<img src="https://myndir.test/a.jpg?w=350" alt="">'), 'mynd eignar fylgir þar sem hún er til'); assert.strictEqual((nytt.match(/<img src="https/g) || []).length, 1, 'engin mynd, enginn staðgengill');
  assert.ok(!t.includes('Annar mánuður'), 'aðeins valinn mánuður'); assert.ok(!t.includes('Ógerð skoðun'), 'aðeins skráðar (loknar) skoðanir, eins og áður');
});

test('Mánaðarskýrsla: sömu skilyrði og áður (engin skoðun, kostnaður falinn) og bilun prentar gömlu síðuna', async () => {
  // notandi sem má ekki sjá kostnað: samtalan er hvorki á gamla prentinu né því nýja
  const s = gripa(), a = await manadarskyrsla({ hlada: async () => s.S, syn: { kostnadur: false } });
  assert.ok(!texti(s.ut[0]).includes('Samtala skráðra')); assert.ok(!texti(s.ut[0]).includes('27.280'));
  // bilun: gamla síðan smíðuð og prentuð, ber sama efni og nýja skjalið
  const s2 = gripa(), nyja = await manadarskyrsla({ hlada: async () => s2.S });
  for (const hlada of [undefined, async () => null, async () => gripa({ kasta: 'x' }).S]) {
    const { g, gamalt, gluggi } = await manadarskyrsla({ hlada });
    assert.deepStrictEqual(g.prent, ['skjár']); assert.ok(gamalt, 'gamla prentsíðan'); assert.strictEqual(gluggi.opid, false);
    const t = texti(s2.ut[0]);
    for (const b of allirBitar(gamalt)) for (const hluti of b.split(' · ')) assert.ok(t.includes(hluti.replace(/\s+/g, ' ').trim()), 'vantar af gamla prentinu: „' + hluti + '“');
  }
  assert.ok(a && nyja);
});
