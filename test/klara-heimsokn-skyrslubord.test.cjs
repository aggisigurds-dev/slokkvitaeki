// „Klára heimsókn — búa til reikning" klárar það sem skýrsluborðið þarf (16.12.2026, verk affd7ea8).
// Keyrsla: node --test test/klara-heimsokn-skyrslubord.test.cjs
//
// Agnar: tækin staðfest, listinn staðfestur, úttektarskýrslan vistuð, viðvörun vanti dagsetningu eða mánuð, viðvörun um
// misræmi sérafsláttar og afsláttarhóps, næsta ársskoðun 12 mánuðum frá völdum framkvæmdarmánuði. Gervigögn eingöngu.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const les = (f) => fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', f), 'utf8');

// Hermdur vafri: skrárnar hlaðast án DOM; `reitir` svara querySelector og `ferdir` eru slokk_trip_<co> í localStorage.
function vafri(skrar, o = {}) {
  const geymsla = new Map(Object.entries(o.geymsla || {}));
  const localStorage = { getItem: (k) => geymsla.has(k) ? geymsla.get(k) : null, setItem: (k, v) => geymsla.set(k, String(v)), removeItem: (k) => geymsla.delete(k) };
  const reitir = o.reitir || {};
  const tomt = { querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, appendChild() {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, style: {}, dataset: {} };
  const document = {
    querySelector: (s) => reitir[s] || null, querySelectorAll: () => [], getElementById: () => null, addEventListener() {}, dispatchEvent() {},
    createElement: () => Object.assign({}, tomt), head: tomt, body: tomt, documentElement: tomt, readyState: 'loading',
  };
  const win = Object.assign({ document, localStorage, addEventListener() {}, dispatchEvent() {} }, o.win || {});
  win.window = win;
  const ctx = {
    window: win, document, localStorage, console: { log() {}, warn() {}, error() {} },
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, requestAnimationFrame: () => 0,
    MutationObserver: class { observe() {} disconnect() {} }, CustomEvent: class {}, alert: (m) => (o.alert || (() => {}))(m), confirm: () => true,
  };
  vm.createContext(ctx);
  for (const f of skrar) {
    // hnattrænu nöfnin (Companies, DB …) verða að sjást berum eins og í vafra
    for (const k of Object.keys(win)) if (!(k in ctx)) ctx[k] = win[k];
    vm.runInContext(les(f), ctx, { filename: f });
  }
  for (const k of Object.keys(win)) if (!(k in ctx)) ctx[k] = win[k];
  return { win, geymsla };
}
// ym = skodun_ym, sett af mánaðarreitnum þegar mánuður er valinn
const ferd = (manudur, dags, ym) => ({ 'slokk_trip_7': JSON.stringify({ skodun_manudur: manudur, skodun_dagsetning: dags || '', skodun_ym: ym || '' }) });
const skodun = (manudur, idag, dags, ym) => vafri(['129-company-total-cost.js'], { geymsla: ferd(manudur, dags, ym) }).win.SlokkVisitDate.skodun(7, idag);
const slett = (x) => JSON.parse(JSON.stringify(x));

test('129 skodun: liðinn mánuður → 1. dagur hans og næsta skoðun 12 mánuðum síðar', () => {
  const r = skodun('Ágúst', '2026-12-16', '', '2026-08');
  assert.strictEqual(r.sidast, '2026-08-01');
  assert.strictEqual(r.naesta, '2027-08-01');
  assert.strictEqual(r.valinn, true);
});

test('129 skodun: yfirstandandi eða enginn mánuður → í dag, eins og áður', () => {
  assert.deepStrictEqual(slett(skodun('Desember', '2026-12-16')), { sidast: '2026-12-16', naesta: '2027-12-16', valinn: false, hafnad: '', manudur: 11 });
  assert.strictEqual(skodun('', '2026-12-16').sidast, '2026-12-16');
  assert.strictEqual(skodun('einhvern tímann', '2026-12-16').naesta, '2027-12-16');
});

test('129 skodun: desember valinn í janúar er desember í fyrra — líka á skýrslunni', () => {
  const V = vafri(['129-company-total-cost.js'], { geymsla: ferd('Desember', '', '2026-12') });
  assert.strictEqual(V.win.SlokkVisitDate.get(7, '2027-01-05').year, '2026');
  const r = V.win.SlokkVisitDate.skodun(7, '2027-01-05');
  assert.strictEqual(r.sidast, '2026-12-01');
  assert.strictEqual(r.naesta, '2027-12-01');
});

test('129 skodun: mánuður fram í tímann eða gamall (leif frá fyrri heimsókn) ræður EKKI dagsetningunni', () => {
  const fram = skodun('Mars', '2027-02-10', '3.1.2027');
  assert.strictEqual(fram.hafnad, 'framtid');
  assert.strictEqual(fram.sidast, '2027-02-10');
  const gamall = skodun('Ágúst', '2027-12-10', '09.08.2026');
  assert.strictEqual(gamall.hafnad, 'gamall');
  assert.strictEqual(gamall.sidast, '2027-12-10');
  // ekkert sannar árið (ferð án skodun_ym) → ekkert bakdagsett
  const ovist = skodun('Ágúst', '2026-12-16');
  assert.strictEqual(ovist.hafnad, 'ovist');
  assert.strictEqual(ovist.sidast, '2026-12-16');
  assert.match(les('129-company-total-cost.js'), /if \(_ix >= 0 && _breytt\) \{/, 'blur án breytingar má ekki setja árið');
});

test('129 skodun: mánuður sem stendur eftir frá í fyrra (skodun_ym) bakdagsetur ekki', () => {
  const geymsla = { slokk_trip_7: JSON.stringify({ skodun_manudur: 'Maí', skodun_ym: '2025-05', skodun_dagsetning: '10/06' }) };
  const SVD = vafri(['129-company-total-cost.js'], { geymsla }).win.SlokkVisitDate;
  const r = SVD.skodun(7, '2026-06-10');
  assert.strictEqual(r.hafnad, 'gamall');
  assert.strictEqual(r.sidast, '2026-06-10');
  // sami mánuður og er núna er alltaf í lagi
  assert.strictEqual(SVD.skodun(7, '2026-05-20').hafnad, '');
});

test('129 skýrslutakkinn: valinn mánuður ræður dagsetningum tækja; nýrri skoðun stendur', async () => {
  const skrif = [];
  const taeki = [
    { id: 1, last_insp: '2025-08-10', next_insp: '2026-08-10', status: 'active' },
    { id: 2, last_insp: '2026-10-02', next_insp: '2027-10-02', status: 'active' },   // skoðað eftir ágúst → ósnert
    { id: 3, last_insp: '2026-08-01', next_insp: '2027-08-01', status: 'active' },   // þegar rétt → ekkert skrif
  ];
  const sb = { from: () => {
    let upd = null;
    const k = { select: () => k, is: () => k, eq: (a, b) => { if (upd) { skrif.push({ id: b, ...upd }); } return k; }, update: (g) => { upd = g; return k; },
      then: (res) => Promise.resolve({ data: upd ? null : taeki, error: null }).then(res) };
    return k;
  } };
  const V = vafri(['129-company-total-cost.js'], { geymsla: ferd('Ágúst', '', '2026-08'), win: { DB: { sb } } });
  const RD = Date;
  const r = await V.win._faeraSkodunardaga(null, 7, '2026-12-16');
  assert.strictEqual(r.n, 1);
  assert.deepStrictEqual(slett(skrif), [{ id: 1, last_insp: '2026-08-01', next_insp: '2027-08-01', status: 'active' }]);
  assert.strictEqual(Date, RD);
});

// ── 165 ──────────────────────────────────────────────────────────────────────────────────────────────────────
function heimsokn(o = {}) {
  const kallad = [];
  const gogn = Object.assign({ fyrirtaeki: { kennitala: '0101010190', customer_base_id: 3 }, customer_documents: [] }, o.gogn || {});
  const sb = { from: (t) => {
    const k = { select: () => k, eq: () => k, limit: () => k, maybeSingle: () => k, then: (res) => Promise.resolve({ data: gogn[t], error: null }).then(res) };
    return k;
  } };
  const win = {
    DB: { sb }, Toast: { show() {} }, logProblem: (a) => kallad.push('log:' + a),
    SlokkVisitDate: vafri(['129-company-total-cost.js'], { geymsla: ferd(o.manudur, o.dags) }).win.SlokkVisitDate,
    AfslattarVordur: { saekja: async () => o.kjor || { viss: true, tier: null, coPct: 0 } },
    UttektTaeki: { stadfestaHeimsokn: (co, ids) => kallad.push('stadfest:' + co + ':' + ids.join(',')) },
    CompanyAttachments: { list: () => o.vidhengi || [] },
    CompanyInspectionReport: { open: async (co) => { kallad.push('skyrsla:' + co); } },
    SkyrslaSolu: { eftirBreytingu: async (id) => { kallad.push('516:' + id); } },
  };
  const geymd = ferd(o.manudur, o.dags);
  // SlokkVisitDate les localStorage úr eigin hermi — sami búkur og reitirnir
  return { V: vafri(['165-visit-workflow.js'], { geymsla: geymd, win }), kallad };
}
const titlar = async (o, ferdPct = 0) => (await heimsokn(o).V.win.VisitWorkflowBord.vidvaranirHeimsoknar(7, { discount_pct: ferdPct })).map((x) => x.t);

test('165 viðvaranir: vanti dagsetningu og framkvæmdarmánuð er sagt frá báðum', async () => {
  const t = await titlar({});
  assert.ok(t.includes('Dagsetningu skoðunar vantar'), t.join(' | '));
  assert.ok(t.includes('Framkvæmdarmánuð vantar'), t.join(' | '));
});

test('165 viðvaranir: sérafsláttur og hópur saman, og annar afsláttur en skráður', async () => {
  const kjor = { viss: true, coPct: 10, tier: { id: 2, tier_name: 'Prufuhópur', virkt: true } };
  const t = await titlar({ kjor }, 15);
  assert.ok(t.some((x) => /bæði með sérafslátt 10 % og í afsláttarhópnum „Prufuhópur“/.test(x)), t.join(' | '));
  assert.ok(t.some((x) => /\(15 %\) er annar en skráður sérafsláttur félagsins \(10 %\)/.test(x)), t.join(' | '));
  const rett = await titlar({ kjor: { viss: true, coPct: 10, tier: null } }, 10);
  assert.ok(!rett.some((x) => /sérafsl/i.test(x)), 'réttur sérafsláttur án hóps er ekki misræmi: ' + rett.join(' | '));
  const ovist = await titlar({ kjor: { viss: false, coPct: 0, tier: null } });
  assert.ok(ovist.includes('Afsláttarkjör félagsins náðust ekki úr grunninum'));
});

test('165 viðvaranir: félag án kennitölu eða greiðanda — krafan stöðvast', async () => {
  const t = await titlar({ gogn: { fyrirtaeki: { kennitala: null, customer_base_id: null } } });
  assert.ok(t.includes('Félagið vantar kennitölu og greiðanda í grunnskrá'), t.join(' | '));
});

const visit = { servicedIds: [11, 12] };
test('165 eftir reikning: listinn staðfestur og skýrsla búin til sé hún ekki til', async () => {
  const H = heimsokn({});
  await H.V.win.VisitWorkflowBord.klaraSkyrsluBord({ coId: 7, visit, vd: { year: '2026' } }, 99);
  assert.deepStrictEqual(H.kallad, ['stadfest:7:11,12', 'skyrsla:7']);
});

test('165 eftir reikning: skýrsla ársins til → engin ný, 516 spyr um þá sem er', async () => {
  for (const o of [{ gogn: { customer_documents: [{ id: 1 }] } }, { vidhengi: [{ kind: 'skyrsla', year: '2026', name: 'x - úttektarskýrsla - #7.pdf' }] }]) {
    const H = heimsokn(o);
    await H.V.win.VisitWorkflowBord.klaraSkyrsluBord({ coId: 7, visit, vd: { year: '2026' } }, 99);
    assert.deepStrictEqual(H.kallad, ['stadfest:7:11,12', '516:99']);
  }
  const G = heimsokn({ vidhengi: [{ kind: 'skyrsla', year: '2026', name: 'gömul.pdf', leyst_af: 'ný' }] });
  await G.V.win.VisitWorkflowBord.klaraSkyrsluBord({ coId: 7, visit, vd: { year: '2026' } }, 99);
  assert.ok(G.kallad.includes('skyrsla:7'), 'leyst-af-hólmi skýrsla telst ekki');
});

test('165 án reiknings gerist ekkert, og reikningsleiðin notar framkvæmdarmánuðinn', async () => {
  const H = heimsokn({});
  await H.V.win.VisitWorkflowBord.klaraSkyrsluBord({ coId: 7, visit, vd: null }, null);
  assert.deepStrictEqual(H.kallad, []);
  const s = les('165-visit-workflow.js');
  assert.match(s, /\.update\(\{ last_insp: skodad, next_insp: next \}\)\s*\.in\('id', visit\.servicedIds\.filter\(\(id\) => !nyrri\.has\(id\)\)\)/);
  assert.match(s, /klaraSkyrsluBord\(ctx, _fv && _fv\.saleId\)/);
});

test('224: staðfesta heimsókn læsir listanum, merkir tækin og skrifar þrepið', () => {
  const vistad = [];
  const V = vafri(['224-uttekt-taeki.js'], { win: {
    AppSettings: { path: () => ({}), save: async (p) => { vistad.push(p); return true; } },
    Companies: { list: [{ id: 7, nafn: 'Prufa' }] }, DB: { cache: { units: [] } },
  } });
  V.win.UttektTaeki.stadfestaHeimsokn(7, [11, 12]);
  assert.strictEqual(V.geymsla.get('sk_ut_lock_7'), '1');
  assert.deepStrictEqual(JSON.parse(V.geymsla.get('sk_ut_done_7')), [11, 12]);
  const ar = new Date().getFullYear();
  assert.strictEqual(vistad[0].arsskodun_customers['7']['steps_' + ar].taekjalisti, true);
  assert.strictEqual(vistad[0].arsskodun_customers['7'].listi_stadfest_ar, ar);
});
