// Það eitt að OPNA fyrirtækjaprófíl má ekkert skrifa í heimsóknina (24.12.2026).
// Keyrsla: node --test test/profill-opnun-skrifar-ekki.test.cjs. Gervigögn eingöngu, ekkert fer á netið.
//
// Áður: 165 vistaði sjálfgefna undirritandann um leið og stikan teiknaðist og 129 endurreiknaði samtöluna, líka á heimsókn
// sem bar reikning (_invoice). 227 sendi svo alla ferðina í skýið. Nafnið á áfram að SJÁST (ósk Agnars 19.11.2026) og fara
// á skýrsluna, en vistast fyrst þegar notandi velur það, vistar eða klárar.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const les = (f) => fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', f), 'utf8').replace(/\r\n/g, '\n');
const LISTI = ['Agnar Sigurðsson', 'Bjarndís Helenudóttir', 'Brynjar'];
const canon = (n) => (n === 'Bjarndís' ? 'Bjarndís Helenudóttir' : n);

// ── 165 í hermdum prófíl: _ctc-section með stikunni, alvöru localStorage-talning ──
function prefill(o = {}) {
  const co = { id: o.id || 7 };
  const geymsla = new Map(Object.entries(o.geymsla || {})), skrif = [], vidvaranir = [], vakt = [];
  const localStorage = { getItem: (k) => (geymsla.has(k) ? geymsla.get(k) : null), setItem: (k, v) => { skrif.push(k); geymsla.set(k, String(v)); }, removeItem: (k) => { skrif.push(k); geymsla.delete(k); } };
  const takki = () => { const h = {}; return { dataset: {}, style: {}, textContent: '', addEventListener: (t, f) => { h[t] = f; }, smella: () => h.click && h.click({ currentTarget: takkar.v }), h }; };
  const takkar = {};
  let bar = null, sel = null;
  const smidaVal = (html) => {
    const options = [...html.matchAll(/<option value="([^"]*)"( selected)?>/g)].map((m) => ({ value: m[1], sel: !!m[2] }));
    const h = {}; let gildi = (options.find((x) => x.sel) || options[0]).value;
    return { options, dataset: {}, h, addEventListener: (t, f) => { h[t] = f; }, get value() { return gildi; }, set value(v) { gildi = options.some((x) => x.value === v) ? v : ''; },
      velja(v) { this.value = v; h.change({ target: this }); } };
  };
  const section = {
    querySelector: (s) => (s === '._vw-bar' ? bar : s === '#_vw-undirritun' ? sel : s === '#_vw-finish' ? takkar.f : s === '#_vw-invinnsla' ? takkar.v : null),
    appendChild: (b) => { bar = b; sel = smidaVal(b.innerHTML); takkar.f = takki(); takkar.v = takki(); },
  };
  const main = { querySelector: (s) => (/data-co-id/.test(s) ? { getAttribute: () => String(co.id) } : null), querySelectorAll: () => [] };
  const document = {
    activeElement: null, documentElement: { getAttribute: () => null, classList: { contains: () => false } }, body: {}, head: { appendChild() {} }, addEventListener() {},
    getElementById: (id) => (id === '_ctc-section' ? section : id === 'companies-main' ? main : id === '_vw-undirritun' ? sel : id === 'view-companies' ? { classList: { contains: () => true } } : null),
    querySelector: () => null, querySelectorAll: () => [], createElement: () => ({ style: {}, dataset: {}, innerHTML: '' }),
  };
  const svar = { data: [{ id: 1, type: 'Léttvatn', size: '6 L', status: 'active' }], error: null };
  const fyrirspurn = { select: () => fyrirspurn, eq: () => fyrirspurn, is: () => Promise.resolve({ data: [], error: null }), then: (f, g) => Promise.resolve(svar).then(f, g) };
  const win = {
    document, localStorage, Companies: { list: [{ id: co.id, nafn: 'Gervifélag' }] }, DB: { sb: { from: () => fyrirspurn } },
    UttektUndirritun: { listi: LISTI, canon }, CtcSyndTala: o.syndTala,
    Vidvaranir: { spyrja: async (k, vv) => { vidvaranir.push(vv.map((x) => x.t)); return false; } },   // stöðvar rétt eftir undirskriftarvörnina
    ArsWorkflow: { markInVinnsla: async () => true }, taekiUrNotkun: () => false,
  };
  win.window = win;
  const alert = []; const ctx = Object.assign({ console: { log() {}, warn() {}, error() {} }, setTimeout: () => 0, clearTimeout() {}, setInterval: (f) => { vakt.push(f); return 0; }, clearInterval() {},
    MutationObserver: class { observe() {} disconnect() {} }, alert: (m) => alert.push(m), confirm: () => true }, win);
  vm.createContext(ctx);
  vm.runInContext(les('165-visit-workflow.js'), ctx, { filename: '165-visit-workflow.js' });
  return { win, skrif, alert, vidvaranir, co, takkar, val: () => sel, puls: () => vakt.forEach((f) => f()), ferd: () => JSON.parse(geymsla.get('slokk_trip_' + co.id) || '{}'),
    setja: (f) => geymsla.set('slokk_trip_' + co.id, JSON.stringify(f)) };
}
const RUKKUD = { units: { 1: 'yfirferd' }, _locked: true, _invoice: { num: 'R-000001', id: 1, year: 2026, samtals: 73241 }, computed: { ex: 59065, total: 73241 } };
const ferd = (f, id) => ({ ['slokk_trip_' + (id || 7)]: JSON.stringify(f) });
const bida = () => new Promise((r) => setImmediate(() => setImmediate(() => setImmediate(r))));

test('opnun skrifar ekkert — hvorki á rukkaða, óklárað né tóma heimsókn — en nafnið SÉST', () => {
  for (const [heiti, g] of [['rukkuð', ferd(RUKKUD)], ['ókláruð', ferd({ units: { 1: 'yfirferd' } })], ['tóm', {}], ['eldra heiti', ferd({ undirritun: 'Bjarndís' })]]) {
    const p = prefill({ geymsla: g });
    p.puls(); p.puls();
    assert.deepStrictEqual(p.skrif, [], heiti + ' heimsókn: opnun skrifaði');
    assert.strictEqual(p.val().value, heiti === 'eldra heiti' ? 'Bjarndís Helenudóttir' : 'Agnar Sigurðsson', heiti + ': nafnið á að sjást');
  }
});

test('nafnið sem sést vistast þegar notandi klárar, og vörnin stöðvar ekki heimsóknina', async () => {
  const p = prefill({ geymsla: ferd({ units: { 1: 'yfirferd' } }) });
  p.takkar.f.smella(); await bida();
  assert.deepStrictEqual(p.alert, []);
  assert.strictEqual(p.ferd().undirritun, 'Agnar Sigurðsson');
  assert.strictEqual(p.vidvaranir.length, 1, 'komst fram hjá undirskriftarvörninni');
  assert.ok(!p.vidvaranir[0].some((t) => /undirritun/.test(t)), 'engin viðvörun um vantaða undirritun');
});

test('„Vista / í Vinnslu“ vistar nafnið sem sést', async () => {
  const p = prefill({ geymsla: ferd({ units: { 1: 'yfirferd' } }) });
  p.takkar.v.smella(); await bida();
  assert.strictEqual(p.ferd().undirritun, 'Agnar Sigurðsson');
});

test('val notandans vistast strax, og „— velja —“ stöðvar áfram frágang (skýrsla fer aldrei út óundirrituð)', async () => {
  const p = prefill({ geymsla: ferd({ units: { 1: 'yfirferd' } }) });
  p.val().velja('Brynjar');
  assert.strictEqual(p.ferd().undirritun, 'Brynjar');
  p.puls(); assert.strictEqual(p.val().value, 'Brynjar');
  p.val().velja('');
  p.puls(); assert.strictEqual(p.val().value, '', 'púlsinn má ekki endurvekja nafn sem notandi afvaldi');
  p.takkar.f.smella(); await bida();
  assert.strictEqual(p.vidvaranir.length, 0); assert.match(p.alert[0], /Veldu hver undirritar/);
});

test('nafn sem berst úr skýinu eftir opnun ræður — sjálfgefna nafnið yfirskrifar það aldrei', async () => {
  const p = prefill({ geymsla: ferd({ units: { 1: 'yfirferd' } }) });
  p.setja({ units: { 1: 'yfirferd' }, undirritun: 'Brynjar' });
  p.puls(); assert.strictEqual(p.val().value, 'Brynjar');
  p.takkar.f.smella(); await bida();
  assert.strictEqual(p.ferd().undirritun, 'Brynjar');
});

test('stika sem lifir af skipti á félagi vistar ekki nafn fyrra félagsins á það næsta', () => {
  const p = prefill({ geymsla: Object.assign(ferd({ undirritun: 'Brynjar' }), ferd({ units: { 1: 'x' } }, 8)) });
  assert.strictEqual(p.val().value, 'Brynjar');
  p.co.id = 8;
  assert.strictEqual(p.win.VisitWorkflowBord.syndUndirritun(8), '', 'valið á við félag 7 þar til það er stillt');
  p.puls(); assert.strictEqual(p.val().value, 'Agnar Sigurðsson');
  assert.deepStrictEqual(p.skrif, []);
});

// ── 129: samtalan sem er vistuð í ferðina við teikningu ──
const k129 = les('129-company-total-cost.js');
const dagur = (nu) => class extends Date { constructor(...x) { super(...(x.length ? x : [nu])); } static now() { return Date.parse(nu); } };
function teikna(st, tala, nu = '2026-12-24T10:00:00Z') {
  const a = k129.indexOf('const activeUnits = units.length - groups'), b = k129.indexOf('// 10.11.2026 (Agnar: „Hákon sjálfgefinn', a);
  assert.ok(a > 0 && b > a, 'fann ekki samtölukaflann í 129');
  const skrif = [];
  const win = { TripCloudSync: { silentSet: (co, s) => skrif.push(JSON.parse(JSON.stringify(s))) } };
  vm.runInNewContext(k129.slice(a, b), { window: win, TripCloudSync: win.TripCloudSync, units: [1], groups: [], totalInc: tala, netSubEx: tala / 1.24, netVsk: tala - tala / 1.24, coId: 7,
    tripState: st, loadTripState: () => JSON.parse(JSON.stringify(st)), saveTripState: () => skrif.push('ský'), Date: dagur(nu), JSON, Object, Array, String });
  return { skrif, win };
}
test('129: rukkuð heimsókn er aldrei endurreiknuð við teikningu, en talan á skjánum er til í minni', () => {
  const r = teikna(RUKKUD, 72001);
  assert.deepStrictEqual(r.skrif, []);
  assert.strictEqual(r.win.CtcSyndTala.coId, '7'); assert.strictEqual(r.win.CtcSyndTala.computed.total, 72001);
});
test('129: áramót — merki um reikning fyrra árs frystir ekki samtölu nýrrar heimsóknar, sama ár gerir það', () => {
  const med = (year) => ({ ...JSON.parse(JSON.stringify(RUKKUD)), units: { 1: 'yfirferd' }, _invoice: { ...RUKKUD._invoice, year } });
  assert.strictEqual(teikna(med(2026), 98000, '2027-03-05T10:00:00Z').skrif[0].computed.total, 98000);
  assert.deepStrictEqual(teikna(med(2027), 98000, '2027-03-05T10:00:00Z').skrif, []);
});
test('129: ókláruð heimsókn fær töluna áfram hljóðlátt, og læsing án reiknings líka', () => {
  assert.strictEqual(teikna({ units: { 1: 'yfirferd' } }, 5000).skrif[0].computed.total, 5000);
  assert.strictEqual(teikna({ _locked: true, _invoice: null }, 5000).skrif[0].computed.total, 5000);
  assert.deepStrictEqual(teikna({}, 5000).skrif, [], 'tóm ferð verður ekki til við opnun');
});
test('129: skýrsla og „Vista óklárað“ vista nafnið sem sést áður en skýrslan opnast eða ferðin fer í skýið', () => {
  const vista = k129.slice(k129.indexOf("vistaBtn.addEventListener('click'"), k129.indexOf('window.TripCloudSync.saveNow(coId)'));
  assert.match(vista, /vistaUndirritun\(\);/);
  const skyrsla = k129.slice(k129.indexOf("skyrsluBtn.addEventListener('click'"), k129.indexOf('CompanyInspectionReport.open(coId);'));
  assert.ok(skyrsla.indexOf('vistaUndirritun();') > skyrsla.indexOf('Vidvaranir.spyrja('), 'vistast eftir að notandi staðfestir viðvaranirnar');
});

// ── 165: ný rukkun á heimsókn sem er þegar rukkuð ber sig saman við skjáinn ──
const k165 = les('165-visit-workflow.js');
test('165: samanburðartalan er sú sem taflan sýnir, líka þegar gamla rukkunin geymir aðra', () => {
  const uttr = /table_total: ([\s\S]*?)\n    \};/.exec(k165)[1];
  const reikna = (trip, synd) => vm.runInNewContext('(' + uttr + ')', { trip, coId: 7, syndTala: () => synd, isFinite, Math });
  assert.strictEqual(reikna(RUKKUD, { total: 72001 }), 72001);
  assert.strictEqual(reikna(RUKKUD, null), 73241);
  assert.strictEqual(reikna({ computed: { total: 5000.4 } }, { total: 9 }), 5000, 'óbreytt fyrir venjulega heimsókn');
  assert.strictEqual(reikna({}, null), null);
  assert.strictEqual(reikna({}, { total: 33654 }), 33654, 'ný heimsókn þar sem engu var breytt: samanburðurinn á að vera til');
});
test('165: talan sem stóð í töflunni vistast við frágang, líka þegar engu var breytt', () => {
  assert.match(k165, /\n      if \(syndTala\(coId\)\) _fin\.computed = syndTala\(coId\);/);
});

// ── 168: skýrsla fer aldrei út án nafns ──
test('168: tóm, afvalin eða eldri undirritun endar alltaf á nafni af listanum', () => {
  const k = les('168-company-inspection-report.js');
  const a = k.indexOf('if (!undirritun) undirritun = UNDIRRITENDUR[0]'), b = k.indexOf('const undirskrift =', a);
  assert.ok(a > 0 && b > a);
  assert.ok(k.indexOf('const ctx = { co, counts', b) > b, 'nafnið er ákveðið áður en skýrslan er teiknuð');
  const nafn = (u) => vm.runInNewContext('(() => { let undirritun = String(u || "").trim();\n' + k.slice(a, b) + '\nreturn undirritun; })()', { u, UNDIRRITENDUR: LISTI, undirritunCanon: canon, String });
  for (const [inn, ut] of [[undefined, 'Agnar Sigurðsson'], [null, 'Agnar Sigurðsson'], ['', 'Agnar Sigurðsson'], ['Bjarndís', 'Bjarndís Helenudóttir'], ['Brynjar', 'Brynjar']]) assert.strictEqual(nafn(inn), ut);
});
