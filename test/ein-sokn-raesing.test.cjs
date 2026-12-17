// Próf: ein sókn per töflu við ræsingu (verk 4a578011, 17.12.2026). Keyrsla: node --test test/ein-sokn-raesing.test.cjs
//
// Sex litlar sóknir á sömu töflu eru nú ein: staðir rekstrarfélaga (175) og VIP-merkin (513) lesa úr leitarlista Sölu (114) í stað
// þess að spyrja fyrirtaeki aftur, og hliðarstikan (15) og Drög (143) telja verkbeiðnir úr minni þegar heildarsókn db.js er ný.
// Það sem má aldrei bresta er RÉTTLEIKINN, ekki fjöldi kalla: (1) sameiginlega svarið er sömu raðir og sérkallið hefði skilað,
// (2) ekkert sameiginlegt eða tómt/mjótt → sama sókn og áður, (3) minnið er aðeins notað þegar það er ferskt (<8 s) og aldrei úr
// ræsi-skyndiminni (360), (4) raðir án stöðu telja hvorki í NOT IN né IN, (5) Drög lesa nótur í sömu röð (id) og áður.
// Gögnin eru tilbúin — repóið er opið.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROT = path.join(__dirname, '..');
const les = (f) => fs.readFileSync(path.join(ROT, f), 'utf8').replace(/\r\n/g, '\n');
function blokk(s, fra, til) { const i = s.indexOf(fra), j = s.indexOf(til, i); assert.ok(i >= 0 && j > i, 'fann ekki ' + fra); return s.slice(i, j); }
const J = (x) => JSON.parse(JSON.stringify(x));
const lotu = async () => { for (let i = 0; i < 25; i++) await new Promise((r) => setImmediate(r)); };

// Raðir leitarlistans eins og 114 sækir þær (allar 16 súlurnar), óraðaðar eftir id.
const RADIR = [
  { id: 30, nafn: 'Ö-staður', kennitala: '5555555559', customer_base_id: 7, bokunarnumer: null, vip: false, vip_svartimi_min: null, netfang: 'o@x.example', simi: '', heimilisfang: 'A 1', stadur_nr: 1, plan_note: '', er_i_thjonustu: true },
  { id: 10, nafn: 'A-staður', kennitala: '555555-5559', customer_base_id: 7, bokunarnumer: 'B1', vip: true, vip_svartimi_min: 30, netfang: '', simi: '5', heimilisfang: 'A 2', stadur_nr: 2, plan_note: 'n', er_i_thjonustu: false },
  { id: 20, nafn: 'B-staður', kennitala: '666666-6669', customer_base_id: null, bokunarnumer: null, vip: true, vip_svartimi_min: null, netfang: '', simi: '', heimilisfang: 'B 1', stadur_nr: null, plan_note: '', er_i_thjonustu: true },
  { id: 40, nafn: 'C-staður', kennitala: '777777-7779', customer_base_id: 9, bokunarnumer: null, vip: null, vip_svartimi_min: null, netfang: '', simi: '', heimilisfang: 'C 1', stadur_nr: 3, plan_note: '', er_i_thjonustu: true },
];

// ── 114: sameiginlegi listinn ──────────────────────────────────────────────────────────────────────────────────────────────
function umhverfi114(radir = RADIR) {
  const sokn = [];
  const bidja = (tafla) => {
    const q = { tafla, sel: '' };
    const k = {
      select(s) { q.sel = s; return k; }, is() { return k; }, order() { return k; }, limit() { return k; },
      range() { sokn.push(q); return Promise.resolve({ data: tafla === 'fyrirtaeki' ? radir.map((r) => ({ ...r })) : [], error: null }); },
      then(ok, nei) { sokn.push(q); return Promise.resolve({ data: [], error: null }).then(ok, nei); },
    };
    return k;
  };
  const DB = { sb: null, async fetchAll(gera) { const r = await gera(0, 999); if (r.error) throw r.error; return r.data; }, cache: {} };
  const el = () => ({ style: {}, appendChild() {}, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], setAttribute() {}, classList: { add() {}, remove() {}, contains: () => false } });
  const window = { DB, addEventListener() {}, performance: { now: () => 1000 } };
  window.window = window;
  const timar = [];
  const ctx = {
    window, DB, Date, performance: window.performance, console: { log() {}, warn() {}, error() {} }, location: { hash: '' },
    document: { readyState: 'complete', head: el(), body: el(), documentElement: el(), getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], createElement: el, addEventListener() {} },
    setTimeout: (f, ms) => { timar.push({ f, ms }); return timar.length; }, clearTimeout() {}, setInterval() {}, clearInterval() {},
    MutationObserver: function () { this.observe = () => {}; this.disconnect = () => {}; }, localStorage: { getItem: () => null, setItem() {} },
  };
  vm.createContext(ctx);
  vm.runInContext(les('js/patches/114-unified-pos-search.js'), ctx, { filename: '114.js' });
  return { window, DB, sokn, tengja: () => { DB.sb = { from: bidja }; }, fyrirtaeki: () => sokn.filter((q) => q.tafla === 'fyrirtaeki') };
}

test('114: leitarlistinn ber súlurnar sem 175 og 513 þurfa — og breikkar hann ekki í skilningi 431', () => {
  const u = umhverfi114(); u.tengja();
  return u.window.LeitarFyrirtaeki().then(() => {
    const sel = u.fyrirtaeki()[0].sel.split(',');
    for (const s of ['customer_base_id', 'bokunarnumer', 'vip', 'vip_svartimi_min', 'plan_note', 'stadur_nr', 'er_i_thjonustu', 'simi', 'netfang']) assert.ok(sel.includes(s), s);
    // breidurListi (431) leitar að þessum tveimur — þær mega EKKI bætast við, annars hættir listinn að breikka og súlurnar vantar
    assert.ok(!sel.includes('discount_tier_id') && !sel.includes('status'));
  });
});

test('114 Sia: engin sókn og ekki beðið um hana → null (kallandinn sækir sjálfur)', async () => {
  const u = umhverfi114(); u.tengja();
  assert.equal(await u.window.LeitarFyrirtaekiSia(() => true), null);
  assert.equal(u.fyrirtaeki().length, 0, 'Sia ræsir ekki sókn nema beðið sé um það');
});

test('114 Sia: raðir sem standast skilyrðið, raðaðar eftir id; beðið um sókn → ein sókn sem aðrir deila', async () => {
  const u = umhverfi114(); u.tengja();
  const a = await u.window.LeitarFyrirtaekiSia((r) => r.customer_base_id === 7, { saekja: true, sulur: ['customer_base_id'] });
  assert.deepEqual(a.map((r) => r.id), [10, 30]);
  const b = await u.window.LeitarFyrirtaekiSia((r) => r.vip === true, { sulur: ['vip'] });
  assert.deepEqual(b.map((r) => r.id), [10, 20]);
  assert.equal(u.fyrirtaeki().length, 1, 'báðir lesa sömu sókn');
});

test('114 Sia: tómur listi er ekki staðreynd, og röð sem vantar súlu stendur ekki undir sókninni → null', async () => {
  const t = umhverfi114([]); t.tengja();
  assert.equal(await t.window.LeitarFyrirtaekiSia(() => true, { saekja: true }), null);
  const m = umhverfi114([{ id: 1, nafn: 'x' }]); m.tengja();
  assert.equal(await m.window.LeitarFyrirtaekiSia(() => true, { saekja: true, sulur: ['customer_base_id'] }), null);
});

test('114 Sia: sókn sem brást → null og engin sókn er föst (næsta kall sækir aftur)', async () => {
  const u = umhverfi114(); u.tengja();
  let fyrsta = true;
  u.DB.fetchAll = async () => { if (fyrsta) { fyrsta = false; throw new Error('504'); } return RADIR.map((r) => ({ ...r })); };
  assert.equal(await u.window.LeitarFyrirtaekiSia(() => true, { saekja: true }), null);
  await lotu();
  assert.equal(u.window.LeitarFyrirtaekiDeilt(), null, 'misheppnuð sókn er ekki deilt áfram');
  const aftur = await u.window.LeitarFyrirtaekiSia(() => true, { saekja: true });
  assert.equal(aftur.length, 4);
});

test('114 Sia: eftir 25 sek. ræsir enginn nýja sókn (aðeins ræsing deilir) — og gömul sókn (>30 sek.) er ekki deilt', async () => {
  const u = umhverfi114(); u.tengja();
  u.window.performance.now = () => 30000;
  assert.equal(await u.window.LeitarFyrirtaekiSia(() => true, { saekja: true }), null);
  assert.equal(u.fyrirtaeki().length, 0);
  u.window.performance.now = () => 1000;
  await u.window.LeitarFyrirtaekiSia(() => true, { saekja: true });
  const realNow = Date.now; try { Date.now = () => realNow() + 31000; assert.equal(u.window.LeitarFyrirtaekiDeilt(), null); } finally { Date.now = realNow; }
});

// ── 175: staðir rekstrarfélaga ─────────────────────────────────────────────────────────────────────────────────────────────
function umhverfi175(sia) {
  const kall = [];
  const ctx = { window: { LeitarFyrirtaekiSia: sia }, console: { log() {}, warn() {} }, String, Object, Array };
  ctx.fetchAllIn = async (SB, tafla, cols, dalkur, ids) => { kall.push({ tafla, dalkur, ids }); return [{ id: 999, uppruni: 'netid' }]; };
  vm.createContext(ctx);
  vm.runInContext(blokk(les('js/patches/175-rekstrarfelog.js'), '  async function fyrirtaekiIn(', '  // ---- inline SVG icons') + ';this.fyrirtaekiIn=fyrirtaekiIn;', ctx);
  return { ctx, kall };
}
const SITECOLS = 'id,nafn,kennitala,heimilisfang,netfang,simi,customer_base_id,bokunarnumer,stadur_nr,plan_note,er_i_thjonustu';
const siaUrRodum = (radir) => async (pred, o) => { for (const s of (o && o.sulur) || []) if (!(s in radir[0])) return null; return radir.filter(pred).sort((a, b) => a.id - b.id); };

test('175: customer_base_id IN … → sömu raðir og sérkallið (kennitölur nákvæmlega eins), ekkert kall á töfluna', async () => {
  const u = umhverfi175(siaUrRodum(RADIR));
  const r = await u.ctx.fyrirtaekiIn({}, SITECOLS, 'customer_base_id', [7, 9], null);
  assert.deepEqual(r.map((x) => x.id), [10, 30, 40]);
  assert.equal(u.kall.length, 0);
  const k = await u.ctx.fyrirtaekiIn({}, SITECOLS, 'kennitala', ['555555-5559', '6666666669'], null);
  assert.deepEqual(k.map((x) => x.id), [10], 'kennitala er borin saman orðrétt (strik og án striks eru ólík gildi, eins og í IN)');
});

test('175: ekkert sameiginlegt (null), villa eða enginn listi → sama sókn og áður', async () => {
  for (const sia of [async () => null, async () => { throw new Error('x'); }, undefined]) {
    const u = umhverfi175(sia);
    const r = await u.ctx.fyrirtaekiIn({}, SITECOLS, 'customer_base_id', [7], null);
    assert.equal(u.kall.length, 1);
    assert.equal(u.kall[0].tafla, 'fyrirtaeki');
    assert.equal(r[0].uppruni, 'netid');
  }
});

test('175: engin auðkenni → sérkallið (það skilar tómu eins og áður), ekki sameiginlegi listinn', async () => {
  let spurt = false;
  const u = umhverfi175(async () => { spurt = true; return []; });
  await u.ctx.fyrirtaekiIn({}, SITECOLS, 'customer_base_id', [], null);
  assert.equal(spurt, false);
});

test('175: þrjú köll á fyrirtaeki í ensureLiveRF fara um fyrirtaekiIn, með sömu síu (alive)', () => {
  const s = les('js/patches/175-rekstrarfelog.js');
  const ensure = blokk(s, 'async function ensureLiveRF(', 'function derivedInfo(');
  assert.equal((ensure.match(/fyrirtaekiIn\(SB, siteCols,/g) || []).length, 3);
  assert.ok(!/fetchAllIn\(SB, 'fyrirtaeki'/.test(ensure), 'ekkert beint kall á fyrirtaeki eftir');
  assert.ok(/fetchAllIn\(SB, 'customers_base'/.test(ensure), 'customers_base er óbreytt');
});

// ── 513: VIP-merkin ───────────────────────────────────────────────────────────────────────────────────────────────────────
function umhverfi513(sia) {
  const kall = [];
  const sb = { from(t) {
    const q = { t, f: [] };
    const k = { select() { return k; }, eq(a, b) { q.f.push([a, b]); return k; }, is() { return k; }, limit() { kall.push(q); return Promise.resolve({ data: [{ id: 77, vip: true, vip_svartimi_min: 15 }], error: null }); } };
    return k;
  } };
  const win = {
    console, setTimeout: () => 0, setInterval: () => 0, Date, JSON, Math, Map, Set, Promise, Number, String, Array, Object, isFinite,
    navigator: {}, document: { visibilityState: 'visible', addEventListener() {}, createElement: () => ({}) }, DB: { sb }, LeitarFyrirtaekiSia: sia,
    fetch: async () => ({ ok: true, status: 200, json: async () => ({}) }),
  };
  win.window = win; win.location = { pathname: '/', hash: '#bord' };
  vm.createContext(win);
  vm.runInContext(les('js/patches/513-vip-vakt.js'), win, { filename: '513.js' });
  return { win, kall };
}

test('513: VIP-merkin úr sameiginlega listanum — sama mengi og eq(vip,true), ekkert kall á töfluna', async () => {
  const u = umhverfi513(siaUrRodum(RADIR));
  await u.win.VipVakt.hladaCo();
  assert.equal(u.kall.length, 0);
  assert.equal(u.win.VipVakt.coHladid(), true);
  assert.deepEqual(J(u.win.VipVakt.erVipCo(10)), { id: 10, vip: true, vip_svartimi_min: 30 });
  assert.deepEqual(J(u.win.VipVakt.erVipCo(20)), { id: 20, vip: true, vip_svartimi_min: null });
  assert.equal(u.win.VipVakt.erVipCo(30), null, 'vip=false er ekki VIP');
  assert.equal(u.win.VipVakt.erVipCo(40), null, 'vip=null er ekki VIP');
});

test('513: enginn VIP í listanum → tómt mengi sem er staðreynd (ekki fallið aftur á sérkallið)', async () => {
  const u = umhverfi513(siaUrRodum(RADIR.map((r) => ({ ...r, vip: false }))));
  await u.win.VipVakt.hladaCo();
  assert.equal(u.kall.length, 0);
  assert.equal(u.win.VipVakt.coHladid(), true);
  assert.equal(u.win.VipVakt.erVipCo(10), null);
});

test('513: ekkert sameiginlegt → sama sókn og áður', async () => {
  const u = umhverfi513(async () => null);
  await u.win.VipVakt.hladaCo();
  assert.equal(u.kall.length, 1);
  assert.deepEqual(J(u.kall[0].f), [['vip', true]]);
  assert.deepEqual(J(u.win.VipVakt.erVipCo(77)), { id: 77, vip: true, vip_svartimi_min: 15 });
});

// ── db.js: ferskt() ────────────────────────────────────────────────────────────────────────────────────────────────────────
function grunnur() {
  const ctx = { document: { addEventListener() {}, getElementById: () => null, dispatchEvent() {} }, console: { log() {}, warn() {}, error() {} }, setTimeout, clearTimeout, localStorage: { getItem: () => null, setItem() {} }, CustomEvent: function () {} };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(les('js/db.js'), ctx, { filename: 'db.js' });
  return ctx;
}

test('db.js ferskt(): aldrei fersk → false strax; sókn í gangi → bíður og segir satt þegar hún lýkur; ný stimpill gildir 8 sek.', async () => {
  const c = grunnur(), DB = c.DB;
  assert.equal(await DB.ferskt(50), false, 'engin sókn og enginn stimpill');
  let ljuka; DB._saekirNuna = new Promise((r) => { ljuka = r; });
  const bid = DB.ferskt(2000);
  DB._ferskurAt = Date.now(); ljuka();
  assert.equal(await bid, true);
  DB._ferskurAt = Date.now() - 9000; DB._saekirNuna = null;
  assert.equal(await DB.ferskt(50), false, 'eldra en 8 sek. er ekki ferskt');
});

test('db.js ferskt(): á ræsingu (engin sókn farin af stað enn) er beðið eftir atburðinum; eftir 12 sek. er ekki beðið', async () => {
  const c = grunnur(), DB = c.DB;
  const hlustendur = [];
  c.document.addEventListener = (n, f) => { if (n === 'db-ferskt') hlustendur.push(f); };
  c.document.removeEventListener = () => {};
  c.performance = { now: () => 2100 };
  const bid = DB.ferskt(2000);
  assert.equal(hlustendur.length, 1, 'hlustar eftir db-ferskt');
  DB._ferskurAt = Date.now(); hlustendur[0]();
  assert.equal(await bid, true);
  const d = grunnur();
  d.document.addEventListener = () => { throw new Error('á ekki að hlusta'); };
  d.performance = { now: () => 20000 };
  assert.equal(await d.DB.ferskt(50), false, 'síðan er orðin gömul → spurt strax');
  const e = grunnur(); e.document.addEventListener = () => {}; e.performance = { now: () => 500 };
  assert.equal(await e.DB.ferskt(30), false, 'sóknin kom aldrei → tímamörk, svo spurt er eins og áður');
});

test('db.js ferskt(): sókn sem lýkur ekki innan tímamarka → false (kallandinn spyr þjóninn)', async () => {
  const c = grunnur(), DB = c.DB;
  DB._saekirNuna = new Promise(() => {});
  assert.equal(await DB.ferskt(30), false);
});

test('db.js loadAll: stimpill og atburður eru sett EFTIR að minnið er sett, og bilun skilur engan stimpil eftir', () => {
  const s = les('js/db.js');
  const i = s.indexOf('this._ferskurAt = Date.now()');
  assert.ok(i > s.indexOf('this.cache.jobs = (j.data||[])'), 'stimpillinn kemur á eftir minninu');
  assert.ok(i < s.indexOf("console.error('Load villa:', e)"), 'og á undan catch (bilun nær ekki hingað)');
  assert.ok(/finally \{\s*_klar\(\);/.test(s));
});

// ── 15: hliðarstikan ─────────────────────────────────────────────────────────────────────────────────────────────────────────
function umhverfi15(DB) {
  const hnappar = {};
  const badge = () => { const b = { textContent: '', className: 'sb-badge', classList: { contains: (c) => b.className.split(' ').includes(c), remove() {}, add() {} } }; return b; };
  const hnappur = (v) => { const h = { v, b: null, querySelector: () => h.b, appendChild(x) { h.b = x; } }; return h; };
  ['field', 'counter', 'workshop', 'lanstaeki', 'geymsla', 'sala'].forEach((v) => { hnappar[v] = hnappur(v); hnappar[v].b = badge(); });
  const timar = [];
  const ctx = {
    console: { log() {}, warn() {} }, setTimeout: (f, ms) => { timar.push({ f, ms }); return timar.length; }, setInterval: () => 0, Date, Math, String, Array, Object, Promise, Number,
    taekiUrNotkun: (st) => ['urelt', 'onytt'].includes(String(st || '').toLowerCase()),
    document: { readyState: 'complete', hidden: false, addEventListener() {}, head: { appendChild() {} }, createElement: badge, getElementById: () => ({}),
      querySelector: (sel) => { const m = /data-view="(\w+)"/.exec(sel); return m ? hnappar[m[1]] || null : null; }, querySelectorAll: () => [] },
    DB,
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(les('js/patches/15-sidebar-counts.js'), ctx, { filename: '15.js' });
  const merki = new Proxy({}, { get: (_, v) => (hnappar[v] && hnappar[v].b.textContent !== '' ? +hnappar[v].b.textContent : 0) });
  return { merki, keyra: async () => { timar.filter((t) => t.ms === 1500).forEach((t) => t.f()); await lotu(); } };
}
function hermdurSB15() {
  const kall = [];
  return { kall, from(t) {
    const q = { t, f: [] };
    const k = { select(c, o) { q.head = o && o.head; return k; }, not(...a) { q.f.push(['not', ...a]); return k; }, in(...a) { q.f.push(['in', ...a]); return k; }, lt() { return k; }, gte() { return k; }, lte() { return k; }, ilike() { return k; },
      then(ok, nei) { kall.push(q); return Promise.resolve({ count: 0, data: [], error: null }).then(ok, nei); } };
    return k;
  } };
}

test('15: verkbeiðnir taldar úr minni þegar heildarsókn er ný — NULL-staða telst hvorki opin né á verkstæði', async () => {
  const sb = hermdurSB15();
  const DB = { sb, _ferskurAt: Date.now(), _unitsComplete: true, _unitsFromSnapshot: false, cache: { units: [], jobs: [
    { id: 1, status: 'received' }, { id: 2, status: 'inprogress' }, { id: 3, status: 'collected' }, { id: 4, status: 'eytt' },
    { id: 5, status: 'cancelled' }, { id: 6, status: 'ready' }, { id: 7, status: null }, { id: 8 },
  ] } };
  const u = umhverfi15(DB);
  await u.keyra();
  assert.equal(u.merki.counter, 3, 'received, inprogress og ready eru opin; collected/eytt/cancelled og röð án stöðu ekki');
  assert.equal(u.merki.workshop, 2);
  assert.equal(sb.kall.filter((q) => q.t === 'verkbeidnir').length, 0, 'engin HEAD-köll á verkbeidnir');
});

test('15: ekkert ferskt (eða stimpill eldri en 8 sek.) → HEAD-köllin eins og áður', async () => {
  for (const at of [0, Date.now() - 9000]) {
    const sb = hermdurSB15();
    const DB = { sb, _ferskurAt: at, cache: { units: [], jobs: [{ id: 1, status: 'received' }] } };
    const u = umhverfi15(DB);
    await u.keyra();
    assert.equal(sb.kall.filter((q) => q.t === 'verkbeidnir' && q.head).length, 2);
  }
});

// ── 143: Drög ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
test('143: staðsetning og nótur Draga úr minni — í id-röð eins og sérkallið (nóturnar sameinast í þeirri röð)', () => {
  const s = les('js/patches/143-drog-list.js');
  const f = blokk(s, '  async function attachLocations(', '  // Ein dauf lína');
  assert.ok(/\.sort\(\(x, y\) => \(x\.id > y\.id\) - \(x\.id < y\.id\)\)/.test(f), 'raðað eftir id');
  assert.ok(/DB\.ferskt\(4000\)/.test(f) && /DB\.fetchAll\(\(from, to\) => SB\.from\('verkbeidnir'\)\.select\('num,status,notes'\)\.order\('id'\)/.test(f), 'ferskt minni eða sama sókn og áður');
  assert.ok(/updateBadge\(\);\s*\/\/ 17\.12\.2026[^\n]*\n\s*await attachLocations/.test(s), 'merkið bíður ekki eftir staðsetningum');
});

// ── 153: Ársskoðun bíður eftir heildarsókninni í stað tveggja netskannana á uttaeki ──────────────────────────────────────────
function umhverfi153(DB) {
  const ctx = { window: { DB }, DB, console: { log() {}, warn() {} } };
  vm.createContext(ctx);
  vm.runInContext(blokk(les('js/patches/153-arsskodun.js'), '  function heilTaekiIMinni(', '  async function loadActiveUnitsByFid(') + ';this.urMinni=urMinni;', ctx);
  return ctx;
}
const EINING = [{ id: 1, status: 'active', fyrirtaeki_id: 5 }];

test('153 urMinni: minnið heilt og ferskt → strax; ræsing og sókn lýkur með heilu mengi → minnið; annars null (netskönnun eins og áður)', async () => {
  const heilt = umhverfi153({ _unitsComplete: true, _unitsFromSnapshot: false, cache: { units: EINING }, ferskt: async () => { throw new Error('á ekki að bíða'); } });
  assert.equal(await heilt.urMinni(), EINING);

  const DB = { _unitsComplete: false, _unitsFromSnapshot: true, cache: { units: [] }, ferskt: async () => { DB._unitsComplete = true; DB._unitsFromSnapshot = false; DB.cache.units = EINING; return true; } };
  assert.equal(await umhverfi153(DB).urMinni(), EINING, 'beðið eftir sókninni og hún skilaði heilu mengi');

  const sneid = { _unitsComplete: false, _unitsFromSnapshot: false, cache: { units: [] }, ferskt: async () => true };
  assert.equal(await umhverfi153(sneid).urMinni(), null, 'sókn lauk án heildar tækja (prófíl-sneið) → netskönnun');
  const timeout = { _unitsComplete: false, cache: { units: [] }, ferskt: async () => false };
  assert.equal(await umhverfi153(timeout).urMinni(), null, 'engin fersk sókn → netskönnun');
});

test('153 urMinni: ræst á fyrirtækjaprófíl → ekki beðið (heildarsókn sleppt þar) og ekki spurt um ferskleika', async () => {
  const DB = { _bootCompanyId: () => 192, _unitsComplete: false, cache: { units: [] }, ferskt: async () => { throw new Error('á ekki að bíða'); } };
  assert.equal(await umhverfi153(DB).urMinni(), null);
});

test('153 urMinni: villa í ferskt() → null (aldrei hrun)', async () => {
  const DB = { _unitsComplete: false, cache: { units: [] }, ferskt: async () => { throw new Error('x'); } };
  assert.equal(await umhverfi153(DB).urMinni(), null);
});
