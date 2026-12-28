// Próf: rýni 17.12.2026 (CUTS-A-WIRE) á branch claude/b55-hradi — þrjú atriði.
// Keyrsla: node --test test/rynd-b55-hradi.test.cjs
//   1. 85-app-settings.js: AppSettings.serverRead() er true AÐEINS þegar þjónninn skilaði stillingum (isLoaded() er líka true eftir
//      misheppnaðan lestur, og yfirlitið er þá skyndiminni). Hegðun 238 og 103 gagnvart því er í vistun-milli-taekja.test.cjs.
//   2. 175-rekstrarfelog.js: „↻ Uppfæra" sækir fyrirtaeki beint — fyrirtaekiIn sleppir sameiginlega leitarlistanum (114, allt að 30 sek.
//      gamall) meðan beðið er um ferska sókn.
//   3. 153-arsskodun.js: minnisgreinin í loadActiveUnitsByFid telur virk tæki án fyrirtaeki_id og skráir uttaeki_null_fid eins og
//      netskönnunin (ORYGGISNET.md röð 65).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROT = path.join(__dirname, '..');
const les = (f) => fs.readFileSync(path.join(ROT, f), 'utf8').replace(/\r\n/g, '\n');
function blokk(s, fra, til) { const i = s.indexOf(fra), j = s.indexOf(til, i); assert.ok(i >= 0 && j > i, 'fann ekki ' + fra); return s.slice(i, j); }
const lotu = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r)); };

// ── 1. AppSettings.serverRead() ──────────────────────────────────────────────────────────────────────────────────────────
function appSettings(svar, ls = {}) {
  const geymsla = new Map(Object.entries(ls));
  const ctx = {
    console: { log() {}, warn() {}, error() {} }, Date, JSON, Object, Array, String, Number, Math, Promise, setTimeout, setInterval: () => 0, clearInterval() {},
    localStorage: { getItem: (k) => (geymsla.has(k) ? geymsla.get(k) : null), setItem: (k, v) => { geymsla.set(k, String(v)); }, removeItem: (k) => { geymsla.delete(k); } },
    document: { readyState: 'complete', visibilityState: 'visible', querySelectorAll: () => [], addEventListener() {}, getElementById: () => null, documentElement: { style: { setProperty() {} } }, title: '' },
    addEventListener() {},
  };
  ctx.window = ctx;
  ctx.DB = { sb: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => svar() }) }) }), rpc: async () => ({ error: null }) } };
  vm.createContext(ctx);
  vm.runInContext(les('js/patches/85-app-settings.js'), ctx, { filename: '85-app-settings.js' });
  return ctx.AppSettings;
}
const SKYNDIMINNI = JSON.stringify({ s: { adstod_watchlist: { w1: { id: 'w1', title: 'gamall texti úr skyndiminni', ts: 1000 } } }, at: Date.now() });

test('85: lestur sem skilar stillingum → serverRead() true og yfirlitið er það sem þjónninn á', async () => {
  const AS = appSettings(async () => ({ data: { settings: { adstod_watchlist: { w1: null } } }, error: null }), { slokk_app_settings_v1: SKYNDIMINNI });
  assert.equal(AS.serverRead(), false, 'fyrir lestur');
  await AS.load();
  assert.equal(AS.isLoaded(), true);
  assert.equal(AS.serverRead(), true);
  assert.equal(AS.path('adstod_watchlist').w1, null);
});
test('85: misheppnaður lestur (villa) → isLoaded() true en serverRead() false, og yfirlitið er skyndiminnið', async () => {
  const AS = appSettings(async () => ({ data: null, error: { message: 'JWT expired' } }), { slokk_app_settings_v1: SKYNDIMINNI });
  await AS.load();
  assert.equal(AS.isLoaded(), true, 'isLoaded() lýgur: það er true líka núna');
  assert.equal(AS.serverRead(), false);
  assert.equal(AS.path('adstod_watchlist').w1.title, 'gamall texti úr skyndiminni', 'yfirlitið er gamla skyndiminnið — engin heimild til að bera saman við');
});
test('85: lestur sem kastar → serverRead() false', async () => {
  const AS = appSettings(async () => { throw new Error('net niðri'); });
  await AS.load();
  assert.equal(AS.isLoaded(), true);
  assert.equal(AS.serverRead(), false);
});
test('85: engin röð í app_settings (data null án villu) → serverRead() false', async () => {
  const AS = appSettings(async () => ({ data: null, error: null }));
  await AS.load();
  assert.equal(AS.serverRead(), false);
});

// ── 2. ↻ Uppfæra sækir beint ─────────────────────────────────────────────────────────────────────────────────────────────
function fyrirtaekiInProf() {
  const s = les('js/patches/175-rekstrarfelog.js');
  const ctx = { calls: { deilt: 0, beint: 0 }, nu: 1000000, console, Date: { now: () => ctx.nu }, String, Object, Promise };
  ctx.window = ctx;
  ctx.LeitarFyrirtaekiSia = async () => { ctx.calls.deilt++; return [{ id: 1, customer_base_id: 7 }]; };
  ctx.fetchAllIn = async () => { ctx.calls.beint++; return [{ id: 1, customer_base_id: 7, ferskt: true }]; };
  vm.createContext(ctx);
  vm.runInContext(blokk(s, '  var _frBeinSokn = 0;', '  // ---- inline SVG icons') + ';this.api={ fyrirtaekiIn, frKrefjastFersks };', ctx, { filename: '175-blokk.js' });
  return ctx;
}
test('175: fyrirtaekiIn les sameiginlega listann venjulega (ræsing)', async () => {
  const c = fyrirtaekiInProf();
  const r = await c.api.fyrirtaekiIn({}, 'id,customer_base_id', 'customer_base_id', [7], null);
  assert.deepEqual(c.calls, { deilt: 1, beint: 0 });
  assert.equal(r.length, 1);
});
test('175: eftir „↻ Uppfæra" fer fyrirtaekiIn beint í töfluna — ekki í lista sem getur verið 30 sek. gamall', async () => {
  const c = fyrirtaekiInProf();
  c.api.frKrefjastFersks();
  const r = await c.api.fyrirtaekiIn({}, 'id,customer_base_id', 'customer_base_id', [7], null);
  assert.deepEqual(c.calls, { deilt: 0, beint: 1 });
  assert.equal(r[0].ferskt, true);
  c.nu += 34000;                                      // endurtekning eftir bilun (≤ 7,5 s síðar) fær enn ferska sókn
  await c.api.fyrirtaekiIn({}, 'id,customer_base_id', 'customer_base_id', [7], null);
  assert.deepEqual(c.calls, { deilt: 0, beint: 2 });
  c.nu += 2000;                                       // 36 s liðnar: listinn sem var til við smell er löngu útrunninn
  await c.api.fyrirtaekiIn({}, 'id,customer_base_id', 'customer_base_id', [7], null);
  assert.deepEqual(c.calls, { deilt: 1, beint: 2 });
});
test('175: smellihlustarinn á „↻ Uppfæra" krefst ferskrar sóknar ÁÐUR en hann sækir', () => {
  const s = les('js/patches/175-rekstrarfelog.js');
  const h = blokk(s, "var refBtn=v.querySelector('#_rf_refresh');", "v.querySelector('#_rf_m_firms')");
  const a = h.indexOf('frKrefjastFersks()'), b = h.indexOf('await ensureLiveRF()');
  assert.ok(a > 0 && b > a, 'frKrefjastFersks() verður að koma á undan ensureLiveRF()');
  assert.ok(h.indexOf('Uppfært úr gagnagrunni') > b);
});

// ── 3. 153: null-FK merkið í minnisgreininni ─────────────────────────────────────────────────────────────────────────────
function unitsProf(minni, netRaðir) {
  const s = les('js/patches/153-arsskodun.js'), db = les('js/db.js');
  const skra = [];
  const ctx = { skra, console, String, Object, Promise, Array, minni };
  ctx.window = ctx;
  ctx.logProblem = (...a) => skra.push(a);
  ctx.urMinni = async () => ctx.minni;
  vm.createContext(ctx);
  vm.runInContext(db.split('\n').find((l) => l.indexOf('function taekiUrNotkun') === 0) + '\n' +
    blokk(s, '  async function loadActiveUnitsByFid(SB) {', '  // 2026-08-10: separate from loadActiveUnitsByFid') + ';this.api={ loadActiveUnitsByFid };', ctx, { filename: '153-blokk.js' });
  const SB = { from: () => { const q = { select: () => q, not: () => q, order: () => q, range: async () => ({ data: netRaðir || [], error: null }) }; return q; } };
  return { ctx, SB };
}
const TAEKI = [
  { id: 1, status: 'ok', fyrirtaeki_id: 10 },
  { id: 2, status: 'active', fyrirtaeki_id: null },
  { id: 3, status: 'Í lagi', fyrirtaeki_id: null },
  { id: 4, status: 'urelt', fyrirtaeki_id: null },      // úr notkun — telst ekki
  { id: 5, status: 'ok', fyrirtaeki_id: 11 },
];
test('153: minnisgreinin telur virk tæki án fyrirtaeki_id og skráir uttaeki_null_fid (úrelt ekki talin)', async () => {
  const { ctx, SB } = unitsProf(TAEKI);
  const byFid = await ctx.api.loadActiveUnitsByFid(SB);
  assert.deepEqual(Object.keys(byFid).sort(), ['10', '11']);
  assert.equal(ctx.skra.length, 1);
  assert.equal(ctx.skra[0][0], 'uttaeki_null_fid');
  assert.match(ctx.skra[0][1], /^2 virk tæki án starfsstöðvar-FK/);
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.skra[0][2])), { fingerprint: 'uttaeki_null_fid' });
});
test('153: minnisgreinin skráir ekkert þegar öll virk tæki hafa fyrirtaeki_id', async () => {
  const { ctx, SB } = unitsProf(TAEKI.filter((u) => u.fyrirtaeki_id != null || u.status === 'urelt'));
  await ctx.api.loadActiveUnitsByFid(SB);
  assert.equal(ctx.skra.length, 0);
});
test('153: minni og netskönnun gefa SAMA merki (sama heiti, sama fingrafar, sama texti) fyrir sömu gögn', async () => {
  const m = unitsProf(TAEKI);
  await m.ctx.api.loadActiveUnitsByFid(m.SB);
  const n = unitsProf(null, TAEKI.filter((u) => u.status !== 'urelt'));
  await n.ctx.api.loadActiveUnitsByFid(n.SB);
  assert.equal(n.ctx.skra.length, 1);
  assert.equal(JSON.stringify(m.ctx.skra), JSON.stringify(n.ctx.skra));
});
