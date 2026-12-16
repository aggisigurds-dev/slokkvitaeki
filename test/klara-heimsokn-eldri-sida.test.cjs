// „Klára heimsókn" á eldri kúnnasíðunni (158) notar valinn framkvæmdarmánuð og sýnir dagsetninguna (16.12.2026, 9c190ea1).
// Keyrsla: node --test test/klara-heimsokn-eldri-sida.test.cjs
//
// Áður fengu tækin alltaf daginn í dag og +1 ár, án þess að það sæist fyrirfram. Gervigögn.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const les = (f) => fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', f), 'utf8').replace(/\r\n/g, '\n');
const SRC = les('158-vidsk-detail.js');
const fall = (nafn) => (new RegExp('(?:async )?function ' + nafn + '\\([^)]*\\) \\{[\\s\\S]*?\\n  \\}\\n').exec(SRC) || [''])[0];
const IDAG = '2026-12-16T10:00:00.000Z';
class Dagur extends Date { constructor(...a) { if (a.length) super(...a); else super(IDAG); } static now() { return Date.parse(IDAG); } }

// Raunverulega dagsetningarreglan úr 129, með ferðina í gervi-localStorage.
function regla(ferd) {
  const tomt = { querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, appendChild() {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, style: {}, dataset: {} };
  const localStorage = { getItem: (k) => (k === 'slokk_trip_7' ? JSON.stringify(ferd) : null), setItem() {}, removeItem() {} };
  const document = { querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, addEventListener() {}, createElement: () => Object.assign({}, tomt), head: tomt, body: tomt, documentElement: tomt, readyState: 'loading' };
  const window = { document, localStorage, addEventListener() {}, dispatchEvent() {} };
  window.window = window;
  vm.runInNewContext(les('129-company-total-cost.js'), { window, document, localStorage, Date: Dagur, console: { log() {}, warn() {}, error() {} },
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, requestAnimationFrame: () => 0, MutationObserver: class { observe() {} disconnect() {} }, CustomEvent: class {} });
  return window.SlokkVisitDate;
}

async function klara(ferd, { taeki, sidastaAr = 2025 } = {}) {
  const ut = { confirm: [], skrif: [], saga: [], ars: [] };
  const sb = { from: (t) => ({
    update: (g) => ({ in: async (_, ids) => { ut.skrif.push({ g, ids }); return { error: null }; } }),
    insert: async (rows) => { ut.saga.push(...rows); return { error: null }; },
  }) };
  const ctx = {
    Date: Dagur, console: { log() {}, warn() {}, error() {} }, ut,
    LS_TECH: 'visit_tech_name', _currentId: 7,
    getCompany: () => ({ id: 7, nafn: 'Prufufélagið' }),
    getUnitsFor: () => taeki || [{ id: 'a', status: 'active' }, { id: 'b' }],
    localStorage: { getItem: () => 'Tæknimaður', setItem() {} },
    prompt: () => 'Tæknimaður', alert() {}, confirm: (m) => { ut.confirm.push(m); return true; },
    render() {}, openReport() {},
    window: { DB: { sb }, SlokkVisitDate: regla(ferd), Toast: { show() {} },
      AppSettings: { path: () => ({ 7: { last_year_inspected: sidastaAr } }), save: async (o) => { ut.ars.push(o.arsskodun_customers['7'].last_year_inspected); return true; } } },
  };
  ctx.SlokkVisitDate = ctx.window.SlokkVisitDate;
  vm.createContext(ctx);
  vm.runInContext([fall('skodunardagar'), fall('completeVisit'), fall('markCompanyVisited')].join('\n') + '\nthis.klara = completeVisit;', ctx);
  await ctx.klara();
  return ut;
}
const valid = (manudur, ym, at) => ({ skodun_manudur: manudur, skodun_ym: ym, skodun_manudur_at: at || IDAG });

test('valinn framkvæmdarmánuður ræður: tæki, saga og næsta skoðun — og dagsetningin sést áður en staðfest er', async () => {
  const u = await klara(valid('Ágúst', '2026-08'));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(u.skrif[0].g)), { last_insp: '2026-08-01', next_insp: '2027-08-01' });
  assert.deepStrictEqual(u.saga.map((r) => r.date), ['2026-08-01', '2026-08-01']);
  assert.match(u.confirm[0], /Tækin fá dags\. 01\/08\/2026[\s\S]*næsta skoðun 01\/08\/2027/);
  assert.doesNotMatch(u.confirm[0], /skoðuð í dag/);
  assert.deepStrictEqual(u.ars, [2026]);
});

test('mánuður úr fyrri heimsókn (gamall stimpill) ræður engu: dagurinn í dag, og það sagt', async () => {
  const u = await klara(valid('Ágúst', '2025-08', '2025-08-20T10:00:00Z'));
  assert.equal(u.skrif[0].g.last_insp, '2026-12-16');
  assert.match(u.confirm[0], /Tækin fá dags\. 16\/12\/2026 \(í dag\)/);
  assert.match(u.confirm[0], /úr fyrri heimsókn/);
});

test('tæki sem ber nýrri skoðun en valda mánuðinn heldur henni; skoðun dagsins í dag færist á valda mánuðinn', async () => {
  const u = await klara(valid('Ágúst', '2026-08'), { taeki: [
    { id: 'gamalt', last_insp: '2025-08-02' }, { id: 'nyrra', last_insp: '2026-10-05' }, { id: 'idag', last_insp: '2026-12-16' }, { id: 'autt' }] });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(u.skrif[0].ids)), ['gamalt', 'idag', 'autt']);
  assert.deepStrictEqual(u.saga.map((r) => r.unit_id), ['gamalt', 'idag', 'autt']);
  assert.match(u.confirm[0], /Skrá 3 tæki[\s\S]*1 tæki bera nýrri skoðun og halda henni/);
});

test('öll tækin bera nýrri skoðun: ekkert tæki er skrifað', async () => {
  const u = await klara(valid('Ágúst', '2026-08'), { taeki: [{ id: 'a', last_insp: '2026-10-05' }] });
  assert.equal(u.skrif.length, 0);
  assert.equal(u.saga.length, 0);
});

test('ársskoðunarárið er aldrei lækkað; ónýt tæki og tæki í geymslu fá enga dagsetningu', async () => {
  const u = await klara(valid('Ágúst', '2026-08'), { sidastaAr: 2027, taeki: [{ id: 'a' }, { id: 'x', status: 'onytt' }, { id: 'y', status: 'geymsla' }] });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(u.skrif[0].ids)), ['a']);
  assert.deepStrictEqual(u.ars, []);
});

// 16.12.2026 (Agnar, Suðurhlíð 35): drög vistuð áður en valið fékk tímastimpil
test('drög í vinnslu án tímastimpils (vistuð 15.12.) eiga valið sjálf: mánuðurinn og dagsetningin teljast ekki úr fyrri heimsókn', () => {
  const R = regla({ skodun_manudur: 'Desember', skodun_ym: '2026-12', skodun_dagsetning: '15/12/2026', computed: { at: '2026-12-15', total: 59601, units: 9 }, units: { a: 'yfirferd' } });
  const v = R.get(7, '2026-12-16', { nyHeimsokn: true });
  assert.equal(v.manudurFyrri, ''); assert.equal(v.dagsFyrri, '');
  assert.equal(v.manudur, 'Desember'); assert.equal(v.dags, '15/12/2026');
});

test('leif frá lokinni heimsókn (ekkert computed, eða reikningur til) er áfram úr fyrri heimsókn', () => {
  const ln = regla({ skodun_manudur: 'Ágúst', skodun_dagsetning: '20/08/2026', computed: null });
  const a = ln.get(7, '2026-12-16', { nyHeimsokn: true });
  assert.equal(a.manudurFyrri, 'Ágúst'); assert.equal(a.dagsFyrri, '20/08/2026');
  const mR = regla({ skodun_manudur: 'Ágúst', skodun_dagsetning: '20/08/2026', computed: { at: '2026-08-20' }, _invoice: { at: '2026-08-21T10:00:00Z' } });
  const b = mR.get(7, '2026-12-16', { nyHeimsokn: true });
  assert.equal(b.manudurFyrri, 'Ágúst'); assert.equal(b.dagsFyrri, '20/08/2026');
});

test('drög án tímastimpils en með útreikning eldri en 60 daga eru áfram úr fyrri heimsókn', () => {
  const R = regla({ skodun_manudur: 'Maí', skodun_dagsetning: '07/05/2026', computed: { at: '2026-05-07' } });
  const v = R.get(7, '2026-12-16', { nyHeimsokn: true });
  assert.equal(v.manudurFyrri, 'Maí'); assert.equal(v.dagsFyrri, '07/05/2026');
});
