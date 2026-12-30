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

const les = (f) => fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', f), 'utf8').replace(/\r\n/g, '\n');

// Hermdur vafri: skrárnar hlaðast án DOM; `reitir` svara querySelector og `ferdir` eru slokk_trip_<co> í localStorage.
const blokkin = (s, fra, til) => { const i = s.indexOf(fra), j = s.indexOf(til, i); assert.ok(i >= 0 && j > i, 'fann ekki ' + fra); return s.slice(i, j); };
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
// Ferð: ym = skodun_ym, at = HVENÆR mánuður/dagsetning voru valin (mánaðarreiturinn skráir bæði við val).
const ferd = (manudur, dags, ym, at, auka) => ({ 'slokk_trip_7': JSON.stringify(Object.assign({ skodun_manudur: manudur, skodun_dagsetning: dags || '', skodun_ym: ym || '',
  skodun_manudur_at: at || null, skodun_dagsetning_at: at || null }, auka || {})) });
const svd = (geymsla) => vafri(['129-company-total-cost.js'], { geymsla }).win.SlokkVisitDate;
// sjálfgefið: valið þennan sama dag
const skodun = (manudur, idag, dags, ym, at) => svd(ferd(manudur, dags, ym, at === undefined ? idag + 'T08:00:00Z' : at)).skodun(7, idag);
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
  const V = svd(ferd('Desember', '', '2026-12', '2027-01-04T08:00:00Z'));
  assert.strictEqual(V.get(7, '2027-01-05').year, '2026');
  const r = V.skodun(7, '2027-01-05');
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
  // ekkert skráð hvenær valið var (eldri ferðir) → ekkert bakdagsett
  const an = skodun('Ágúst', '2026-12-16', '', '2026-08', null);
  assert.strictEqual(an.hafnad, 'fyrri');
  assert.strictEqual(an.sidast, '2026-12-16');
});

// Óháður yfirlestur 16.12: „Október" valinn 2026, „Klára heimsókn" 10.06.2027 → tækin fengu 01.10.2026 án viðvörunar og
// 2026-skýrslan taldist skýrsla 2027-heimsóknarinnar.
test('129: mánuður og dagsetning úr fyrri heimsókn ráða hvorki tækjadegi né skýrsluári', () => {
  const reikn = { _invoice: { at: '2026-10-06T10:00:00Z' } };
  for (const at of ['2026-10-05T10:00:00Z', null]) {   // skráð hvenær (gamalt) og ekkert skráð (eldri ferðir)
    const V = svd(ferd('Október', '05/10/2026', '2026-10', at, reikn));
    const r = V.skodun(7, '2027-06-10', { nyHeimsokn: true });
    assert.deepStrictEqual(slett([r.sidast, r.naesta, r.hafnad]), ['2027-06-10', '2028-06-10', 'fyrri']);
    const g = V.get(7, '2027-06-10');
    assert.deepStrictEqual(slett([g.manudur, g.dags, g.year, g.phrase]), ['', '', '2027', '']);
    assert.strictEqual(g.manudurFyrri, 'Október');
  }
});

test('129: valið á undan síðasta reikningi gildir á skýrslu þeirrar heimsóknar, ekki á nýrri „Klára heimsókn"', () => {
  const V = svd(ferd('Ágúst', '', '2026-08', '2026-12-01T10:00:00Z', { _invoice: { at: '2026-12-02T10:00:00Z' } }));
  assert.strictEqual(V.get(7, '2026-12-16').manudur, 'Ágúst');
  assert.strictEqual(V.skodun(7, '2026-12-16').sidast, '2026-08-01');
  assert.strictEqual(V.skodun(7, '2026-12-16', { nyHeimsokn: true }).hafnad, 'fyrri');
  const s = les('129-company-total-cost.js');
  assert.match(s, /const _valid = !!ev && ev\.type !== 'blur';\s*if \(_valid\) st\.skodun_manudur_at/, 'aðeins innsláttur eða val skráir hvenær — ekki blur');
  assert.match(les('00-legacy.js'), /skodun_manudur: MONTHS_IS\[\+mo - 1\], skodun_manudur_at:/);
  assert.match(les('165-visit-workflow.js'), /if \(vd && vd\.manudurFyrri\) _fin\.skodun_manudur_at = null;/);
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
  const V = vafri(['129-company-total-cost.js'], { geymsla: ferd('Ágúst', '', '2026-08', '2026-12-10T08:00:00Z'), win: { DB: { sb } } });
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
    const k = { select: () => k, eq: () => k, or: () => k, limit: () => k, maybeSingle: () => k, then: (res) => Promise.resolve({ data: gogn[t], error: null }).then(res) };
    return k;
  } };
  const win = {
    DB: { sb }, Toast: { show() {} }, logProblem: (a) => kallad.push('log:' + a),
    SlokkVisitDate: svd(ferd(o.manudur, o.dags, '', o.at === undefined ? new Date().toISOString() : o.at)),
    AfslattarVordur: { saekja: async () => o.kjor || { viss: true, tier: null, coPct: 0 } },
    UttektTaeki: { stadfestaHeimsokn: (co, ids) => kallad.push('stadfest:' + co + ':' + ids.join(',')) },
    CompanyAttachments: { list: () => o.vidhengi || [] },
    CompanyInspectionReport: { open: async (co) => { kallad.push('skyrsla:' + co); } },
    SkyrslaSolu: { eftirBreytingu: async (id) => { kallad.push('516:' + id); } },
  };
  // SlokkVisitDate les localStorage úr eigin hermi — sami búkur og reitirnir
  return { V: vafri(['165-visit-workflow.js'], { geymsla: ferd(o.manudur, o.dags), win, alert: (m) => kallad.push('alert:' + m) }), kallad };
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
  for (const o of [{ gogn: { customer_documents: [{ id: 1 }] } }, { vidhengi: [{ kind: 'skyrsla', year: '2026', path: 'company_attachments/7/x.pdf', name: 'x - úttektarskýrsla - #7.pdf' }] }]) {
    const H = heimsokn(o);
    await H.V.win.VisitWorkflowBord.klaraSkyrsluBord({ coId: 7, visit, vd: { year: '2026' } }, 99);
    assert.deepStrictEqual(H.kallad, ['stadfest:7:11,12', '516:99']);
  }
  const G = heimsokn({ vidhengi: [{ kind: 'skyrsla', year: '2026', name: 'gömul.pdf', leyst_af: 'ný' }] });
  await G.V.win.VisitWorkflowBord.klaraSkyrsluBord({ coId: 7, visit, vd: { year: '2026' } }, 99);
  assert.ok(G.kallad.includes('skyrsla:7'), 'leyst-af-hólmi skýrsla telst ekki');
});

test('165 viðvaranir: annar dagur en í dag er sagður berum orðum, og leif úr fyrri heimsókn líka', async () => {
  const MAN = ['Janúar', 'Febrúar', 'Mars', 'Apríl', 'Maí', 'Júní', 'Júlí', 'Ágúst', 'September', 'Október', 'Nóvember', 'Desember'];
  const nu = new Date(), m = (nu.getUTCMonth() + 11) % 12, ar = m === 11 ? nu.getUTCFullYear() - 1 : nu.getUTCFullYear();
  const t = await titlar({ manudur: MAN[m] });
  assert.ok(t.includes('Tækin fá dags. 01/' + String(m + 1).padStart(2, '0') + '/' + ar + ', ekki daginn í dag'), t.join(' | '));
  const gamalt = await titlar({ manudur: MAN[m], at: null });
  assert.ok(gamalt.includes('Framkvæmdarmánuðurinn „' + MAN[m] + '“ er úr fyrri heimsókn'), gamalt.join(' | '));
  assert.ok(!gamalt.some((x) => /ekki daginn í dag/.test(x)));
});

test('165 sleppt eða ónýtt tæki: skýrslan er EKKI búin til sjálfkrafa og notandanum er sagt það', async () => {
  const H = heimsokn({});
  await H.V.win.VisitWorkflowBord.klaraSkyrsluBord({ coId: 7, visit: { servicedIds: [11], units: [{ id: 11 }, { id: 12 }] }, vd: { year: '2026' } }, 99);
  assert.ok(!H.kallad.includes('skyrsla:7'), H.kallad.join(' | '));
  assert.ok(H.kallad.some((k) => /^alert:.*EKKI búin til sjálfkrafa: 1 tæki/.test(k)), H.kallad.join(' | '));
});

test('168 sjálfvirk vistun: brunakerfisskýrsla eða leyst-af skýrsla ársins telst ekki úttektarskýrsla ársins', () => {
  const s = les('168-company-inspection-report.js');
  const bk = blokkin(s, "const _ktCo = String(co.kennitala", "if (_cirSaveBtn) { _cirSaveBtn.textContent = '✓ Vistuð sem '");
  const til = (have) => {
    const ctx = { co: { kennitala: '0101010190' }, ar: '2026', have, TIL: null };
    vm.createContext(ctx);
    vm.runInContext(bk.replace(/if \((have\.some\(.*\))\) \{\s*$/, 'TIL = $1;'), ctx);
    return ctx.TIL;
  };
  const sk = (name, auka) => Object.assign({ kind: 'skyrsla', year: '2026', path: 'company_attachments/7/x.pdf', name }, auka);
  assert.strictEqual(til([sk('X - 2026 - úttektarskýrsla - #7.pdf')]), true);
  assert.strictEqual(til([sk('X - 2026 - brunakerfisskýrsla - #7.pdf')]), false);
  assert.strictEqual(til([sk('X - 2026 - slökkvikerfisskýrsla.pdf')]), false);
  assert.strictEqual(til([sk('X - 2026 - úttektarskýrsla - #7.pdf', { leyst_af: 'ný.pdf' })]), false);
  // 30.12.2026 (Kirkjulundur): Drive-tengill án skrár í geymslu, á skýrslu annars félags, faldi að skýrsluna vantaði.
  assert.strictEqual(til([sk('Kirkjugarðar 2026.pdf', { path: undefined, drive_id: 'x', auto_matched: true })]), false);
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
