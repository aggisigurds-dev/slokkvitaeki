// Hopp í ársskoðun meðan unnið er í úttekt og reikningi (16.12.2026). Þrjár mældar orsakir, hver með sitt próf:
//   153  bakkið af fyrirtækjaspjaldinu skipti um síu á listanum (fyrsta teikningin las valið áður en það barst)
//   404  hausreitir teknir úr tækjalistanum áður en skrunstaðan var geymd → prófíllinn færðist 50 px
//   421  prófíllinn byggður frá grunni eftir vistun sölu → skruntalan stóð en efnið hentist til
//   153  á síma kom listinn aftur undir stærð fyrirtækjaspjaldsins (333) → „Til baka" lenti 739 px neðar (390 px)
// Kóðinn er lesinn úr pöppunum sjálfum og keyrður með lágmarks-DOM. Öll gögn eru tilbúin.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const lesa = (s) => fs.readFileSync(path.join(__dirname, '..', s), 'utf8').replace(/\r\n/g, '\n');
const bid = () => new Promise((r) => setImmediate(r));
function bitur(src, fra, til) {
  const a = src.indexOf(fra); assert.ok(a >= 0, 'fann ekki: ' + fra);
  const b = src.indexOf(til, a); assert.ok(b > a, 'fann ekki endann á: ' + fra);
  return src.slice(a, b);
}

// ── 153 ──────────────────────────────────────────────────────────────────
function arsHermir() {
  const src = lesa('js/patches/153-arsskodun.js');
  const stillingar = src.indexOf('  function stillingarKomnar(') >= 0 ? bitur(src, '  function stillingarKomnar(', '  async function show(') : '';
  const kodi = [
    'let _rendered = false, _einuSinni = false, _lastDataSig = "";',
    bitur(src, '  function patchSwitchView()', '  // ── Filters / sort state'),
    bitur(src, '  function lesaValIState()', '  // „Númer"-glugginn'),
    stillingar,
    bitur(src, '  async function show(', '\n  }\n') + '\n  }\n',
    'globalThis.__ars = { patch: patchSwitchView, show, state };',
  ].join('\n');
  const synir = {};
  const syn = (id) => synir[id] || (synir[id] = { id, synilegt: false, style: {}, classList: { add() { this.e.synilegt = true; }, remove() { this.e.synilegt = false; } }, getClientRects() { return this.synilegt ? [1] : []; } });
  ['view-arsskodun', 'view-companies', 'view-sala', 'view-krofu-yfirlit'].forEach((id) => { const s = syn(id); s.classList.e = s; });
  const vistad = { months: [12] };
  let komnar = false;   // þjónsstillingarnar berast ekki fyrr en beðið er um þær
  const teiknad = [];
  const state = { months: [], search: '' };
  const hlustarar = {}, bidur = [];   // skrun-hlustun skjalsins; rammar og tímamælar sem keyrðir eru með keyra()
  const snap = { list: [{ id: 1 }] };
  const ctx = {
    console, setTimeout: (f) => { bidur.push(f); return 0; }, requestAnimationFrame: (f) => bidur.push(f), Math, Promise, JSON, Object, Set,
    VIEW_ID: 'view-arsskodun', NAV_KEY: 'arsskodun', state,
    _cache: { list: [], byId: {} },
    lesaVal: () => JSON.parse(JSON.stringify(komnar ? vistad : { months: [] })),
    readSnapshot: () => snap,
    ensureView: () => {}, fyrstaBordHledsla: () => {}, loadAll: async () => {}, arsSynVirk: () => true, dataSig: () => '',
    render: () => teiknad.push(state.months.slice()),
    performance: { getEntriesByType: () => [{ domContentLoadedEventStart: 1 }] },
    localStorage: { setItem() {} },
    document: {
      getElementById: (id) => (id === 'ars-main' ? { innerHTML: '', querySelector: () => null } : id === '_ars-search' ? (teiknad.length ? {} : null) : synir[id] || null),
      querySelectorAll: (val) => (val === '.vnav-btn' ? [] : Object.values(synir)),
      addEventListener: (nafn, f) => { hlustarar[nafn] = f; },
    },
    window: { App: { switchView(v) { Object.values(synir).forEach((s) => { s.synilegt = s.id === 'view-' + v; }); } }, AppSettings: { isLoaded: () => komnar, load: async () => { komnar = true; } },
      addEventListener() {}, removeEventListener() {} },
  };
  vm.createContext(ctx);
  vm.runInContext(kodi, ctx);
  ctx.__ars.patch();
  const keyra = () => { bidur.splice(0).forEach((f) => f()); };
  const skruna = (y) => { const v = synir['view-arsskodun']; v.scrollTop = y; if (hlustarar.scroll) hlustarar.scroll({ target: v }); };
  return { App: ctx.window.App, vistad, teiknad, synir, state, keyra, skruna };
}

test('153: fyrsta teikningin notar vistaða síuvalið, ekki það sem lesið var áður en það barst', async () => {
  const h = arsHermir();
  h.App.switchView('arsskodun');
  await bid(); await bid();
  assert.deepEqual(h.teiknad.at(-1), [12]);
});

test('153: bakkið af spjaldi eða úr sölu skiptir ekki um lista, opnun annars staðar frá gerir það', async () => {
  const h = arsHermir();
  h.App.switchView('arsskodun');
  await bid(); await bid();
  const fjoldi = h.teiknad.length;
  for (const ur of ['companies', 'sala']) {
    h.App.switchView(ur);
    h.vistad.months = [3];                       // önnur vél breytir valinu á meðan unnið er
    h.App.switchView('arsskodun');
    await bid();
    assert.equal(h.teiknad.length, fjoldi, 'engin endurteikning úr ' + ur);
    assert.deepEqual([...h.state.months], [12]);
  }
  h.App.switchView('krofu-yfirlit');
  h.App.switchView('arsskodun');
  await bid();
  assert.deepEqual(h.teiknad.at(-1), [3]);
});

test('153: bakkið skilar listanum á sama stað þótt vafrinn setji hann í stærð spjaldsins', async () => {
  const h = arsHermir();
  h.App.switchView('arsskodun');
  await bid(); await bid();
  const v = h.synir['view-arsskodun'];
  h.skruna(1725);
  h.App.switchView('companies');
  v.classList.add = () => { v.synilegt = true; v.scrollTop = 2464; };   // Chrome: geymda staðan / 0,7 meðan stærðin er enn spjaldsins
  h.App.switchView('arsskodun');
  h.keyra();
  assert.equal(v.scrollTop, 1725);
});

// ── 404 ──────────────────────────────────────────────────────────────────
test('404: endurteikning tækjalistans færir ekki skrunið þótt hausinn styttist á meðan', () => {
  const src = lesa('js/patches/404-taeki-spjald.js');
  const kodi = bitur(src, '  (function wrapRerender() {', '  (function watch() {');
  const main = { scrollTop: 1277, parentElement: null, isConnected: true };
  const hnutur = () => { const n = { closest: () => ({}), parentNode: { removeChild() { main.scrollTop -= 50; } } }; return n; };   // scroll anchoring
  const hausreitir = [hnutur(), hnutur()];
  let i = 0;
  main.querySelector = (s) => (s.startsWith('._pm_') ? (i < 2 ? hausreitir[i++] : null) : { appendChild() {} });
  const U = { rerender() { const y = main.scrollTop; main.scrollTop = 0; main.scrollTop = y; } };   // 224: geymir og skilar
  vm.runInNewContext(kodi, { window: { UttektTaeki: U }, document: { getElementById: () => main, scrollingElement: null }, tick: () => {}, setTimeout: () => 0, console });
  U.rerender(1);
  assert.equal(main.scrollTop, 1277);
});

// ── 421 ──────────────────────────────────────────────────────────────────
function profilHermir() {
  const src = lesa('js/patches/421-profill-lifandi.js');
  const kodi = bitur(src, '  function teikna(id)', '  window.ProfillLifandi') + '\nglobalThis.__teikna = teikna;';
  const L = { yfir: 900, rod: 420 };             // hæð efnis ofan við listann og staða raðarinnar í honum
  const rammar = [], hlustarar = {}, milli = [];
  const main = {
    scrollTop: 1000, clientHeight: 900, isConnected: true, style: {}, children: [],
    get scrollHeight() { return L.yfir + 2000; },
    getBoundingClientRect: () => ({ top: 100 }),
    appendChild(e) { e.isConnected = true; this.children.push(e); },
  };
  const rod = { id: '', dataset: { uid: '7' }, parentElement: main, getClientRects: () => [1], getBoundingClientRect: () => ({ top: 100 + L.yfir + L.rod - main.scrollTop, height: 40 }) };
  main.querySelectorAll = (s) => (s.startsWith('.ut-chk') ? [rod] : []);
  main.querySelector = () => rod;
  let nu = 0;
  const ctx = {
    console, Math, Array, CSS: { escape: (s) => s }, Date: { now: () => nu },
    KYRRD_MS: 2500, _kyrrdTil: 0, skrunarar: () => [main], erProfill: () => true, opidId: () => 7,
    Companies: { openDetail() { L.yfir = 0; } },   // prófíllinn tæmdur, sectionirnar koma síðar
    getComputedStyle: () => ({ position: 'static' }),
    requestAnimationFrame: (f) => rammar.push(f),
    setTimeout: () => 0, setInterval: (f) => milli.push(f), clearInterval: () => {},
    document: { getElementById: () => main, createElement: () => ({ setAttribute() {}, style: {}, remove() { this.isConnected = false; } }) },
    window: { addEventListener: (n, f) => { hlustarar[n] = f; }, removeEventListener: (n) => { delete hlustarar[n]; } },
  };
  vm.createContext(ctx);
  vm.runInContext(kodi, ctx);
  const rammi = (ms) => { nu += ms; rammar.splice(0).forEach((f) => f()); milli.forEach((f) => f()); };
  return { teikna: ctx.__teikna, L, rammi, hlustarar, rodY: () => rod.getBoundingClientRect().top };
}

test('421: tækjaröðin stendur kyrr á skjánum meðan prófíllinn fyllist aftur', () => {
  const h = profilHermir();
  const fyrir = h.rodY();
  h.teikna(7);
  for (const yfir of [200, 700, 1100, 1140]) { h.L.yfir = yfir; h.rammi(100); assert.equal(h.rodY(), fyrir, 'efni ofan við: ' + yfir + ' px'); }
});

test('421: skruni notandinn sjálfur á meðan er ekki togað á móti honum', () => {
  const h = profilHermir();
  const fyrir = h.rodY();
  h.teikna(7);
  h.hlustarar.wheel();
  h.L.yfir = 1140; h.rammi(100); h.rammi(100);
  assert.notEqual(h.rodY(), fyrir);
});
