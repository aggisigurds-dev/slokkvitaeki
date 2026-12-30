// Fyrirtækjalistinn (js/companieslist.js), 24.12.2026: tegundadálkarnir nota flokkun Ársskoðunar, tækin parast á númer
// félagsins en ekki nafn, og taflan teiknast í skömmtum á meðan leit og röðun ná yfir öll félögin.
// Skráin er keyrð í heild með lágmarks-DOM og innri föllin sótt út. Félögin og tækin eru tilbúin.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const lesa = (s) => fs.readFileSync(path.join(__dirname, '..', s), 'utf8').replace(/\r\n/g, '\n');
function bitur(src, fra, til) {
  const a = src.indexOf(fra); assert.ok(a >= 0, 'fann ekki: ' + fra);
  const b = src.indexOf(til, a); assert.ok(b > a, 'fann ekki endann á: ' + fra);
  return src.slice(a, b);
}

function hnutur(tag) {
  const n = {
    tag, children: [], style: {}, dataset: {}, attr: {}, textContent: '', classList: { add() {} }, _h: '',
    get innerHTML() { return n._h; }, set innerHTML(v) { n._h = v; n.children.length = 0; },
    get cells() { return [...n._h.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => ({ textContent: m[1].replace(/<[^>]+>/g, ''), classList: { add() {} } })); },
    setAttribute(k, v) { n.attr[k] = String(v); }, getAttribute: (k) => (k in n.attr ? n.attr[k] : null),
    appendChild(b) { if (b.tag === '#brot') n.children.push(...b.children); else n.children.push(b); return b; },
    querySelector: () => null, querySelectorAll: () => [], parentElement: null,
  };
  return n;
}

// Sama flokkun og í 153, lesin þaðan — ekki afrituð hingað.
function categoryOf() {
  const src = lesa('js/patches/153-arsskodun.js');
  const ctx = {}; vm.createContext(ctx);
  const fall = (n) => bitur(src, '  function ' + n + '(', '\n  }\n') + '\n  }\n';
  vm.runInContext(fall('foldName') + fall('foldTok') + bitur(src, '  function categoryOf(type, size) {', '\n  }\n') + '\n  }\nglobalThis.ut = categoryOf;', ctx);
  return ctx.ut;
}

function listinn(felog, taeki) {
  const tbody = hnutur('tbody'), sub = hnutur('div'), meira = hnutur('button');
  const spjold = felog.map((c) => ({ querySelector: () => ({ textContent: c.nafn }) }));
  const syn = hnutur('div');
  syn.querySelector = (v) => ({ '._cl_table tbody': tbody, '._cl_subtitle': sub, '._cl_meira': meira, '.company-grid': { querySelectorAll: () => spjold } })[v] || null;
  let tilbuin = false;
  const ctx = {
    console: { log() {}, warn() {} }, setTimeout: () => 0, Date, Math, String, Object, Array, Promise, isNaN, RegExp,
    MutationObserver: class { observe() {} },
    document: { getElementById: (id) => (tilbuin && id === 'view-companies' ? syn : null), createElement: hnutur, createDocumentFragment: () => hnutur('#brot') },
    taekiUrNotkun: (s) => /^(urelt|onytt|ónýtt)$/.test(String(s || '')),
    DB: { cache: { units: taeki } }, Companies: { list: felog }, Arsskodun: { categoryOf: categoryOf() },
  };
  ctx.window = ctx; vm.createContext(ctx);
  const src = lesa('js/companieslist.js');
  assert.ok(src.includes('\nsetupObserver();\n'));
  vm.runInContext(src.replace('\nsetupObserver();\n', '\nwindow.__p={loadData:loadData,renderTbody:renderTbody,setSort:setSort,state:_state,naesti:typeof naesti==="function"?naesti:null};\n'), ctx);
  tilbuin = true;
  const radir = () => tbody.children.map((r) => { const c = r.cells.map((x) => x.textContent); return { nafn: c[0], slt: +c[1], bsl: +c[2], rs: +c[3], alls: +c[4] }; });
  return { p: ctx.__p, radir, sub, meira, tbody, glugginn: ctx };
}

const FELOG = [
  { id: 1, nafn: 'Alfa ehf', heimilisfang: 'Dæmigata 1', kennitala: '' },
  { id: 2, nafn: 'Beta húsfélag', heimilisfang: '', kennitala: '' },
  { id: 3, nafn: 'Gamma hf', heimilisfang: 'Prófvegur 3', kennitala: '' },
  { id: 4, nafn: 'Gamma hf', heimilisfang: 'Prófvegur 9', kennitala: '' },
];
const tk = (n, fid, client, type, o) => Array.from({ length: n }, () => Object.assign({ fyrirtaeki_id: fid, client, type, status: 'active', next_insp: null }, o));

test('léttvatn, CO₂, duft og óþekkt eru slökkvitæki, brunaslanga og slönguskápur slöngur', async () => {
  const l = listinn(FELOG, [
    ...tk(18, 1, 'Alfa ehf', 'Léttvatn', { size: '6 L' }), ...tk(4, 1, 'Alfa ehf', 'CO₂', { size: '5 kg' }), ...tk(1, 1, 'Alfa ehf', 'CO2'),
    ...tk(2, 1, 'Alfa ehf', 'ABC Duft', { size: '6 kg' }), ...tk(1, 1, 'Alfa ehf', 'Óþekkt'), ...tk(3, 1, 'Alfa ehf', 'Brunaslanga'),
    ...tk(1, 1, 'Alfa ehf', 'Slönguskápur'), ...tk(5, 1, 'Alfa ehf', 'Reykskynjari'), ...tk(2, 1, 'Alfa ehf', 'Eldvarnarteppi'),
    ...tk(9, 1, 'Alfa ehf', 'Léttvatn', { status: 'urelt' }),
  ]);
  await l.p.loadData(); l.p.renderTbody();
  assert.deepEqual(l.radir()[0], { nafn: 'Alfa ehf', slt: 26, bsl: 4, rs: 5, alls: 37 });
});

test('tæki fylgja númeri félagsins: annað nafn á tækinu og tvö félög með sama nafni', async () => {
  const l = listinn(FELOG, [
    ...tk(6, 2, 'Beta gamla nafnið', 'Léttvatn'), ...tk(2, 3, 'Gamma hf', 'Léttvatn'), ...tk(5, 4, 'Gamma hf', 'Léttvatn'),
    ...tk(1, null, 'Alfa ehf', 'Léttvatn'),
  ]);
  await l.p.loadData(); l.p.renderTbody();
  const r = l.radir();
  assert.deepEqual(r.map((x) => x.alls).sort(), [1, 2, 5, 6]);
  assert.equal(r.reduce((s, x) => s + x.alls, 0), 14, 'samtalan er fjöldi tækjanna');
});

test('taflan er teiknuð í skömmtum en leit og röðun ná yfir öll félögin', async () => {
  const morg = Array.from({ length: 1000 }, (_, i) => ({ id: i + 1, nafn: 'Félag ' + String(i + 1).padStart(4, '0'), heimilisfang: 'Gata ' + (i + 1), kennitala: '' }));
  const l = listinn(morg, tk(7, 990, 'Félag 0990', 'Léttvatn'));
  await l.p.loadData(); l.p.renderTbody();
  assert.ok(l.tbody.children.length <= 200, 'fyrsta teikning ber ' + l.tbody.children.length + ' raðir');
  assert.match(l.sub.textContent, /1000 \/ 1000/);
  const adur = l.tbody.children[0];
  l.p.naesti();
  assert.equal(l.tbody.children.length, 200);
  assert.equal(l.tbody.children[0], adur, 'fyrri raðir eru ekki teiknaðar aftur');
  l.p.setSort('ext');
  assert.deepEqual([l.radir()[0].nafn, l.radir()[0].slt], ['Félag 0990', 7], 'röðun nær til félags utan fyrsta skammts');
  l.p.state.search = 'félag 0998'; l.p.renderTbody();
  assert.deepEqual(l.radir().map((x) => x.nafn), ['Félag 0998']);
  l.p.state.search = 'gata 777'; l.p.renderTbody();
  assert.deepEqual(l.radir().map((x) => x.nafn), ['Félag 0777'], 'leit í heimilisfangi');
});

test('raðirnar bera ekki data-co-id: það merkir opna félagið á prófílnum', async () => {
  const l = listinn(FELOG, tk(1, 1, 'Alfa ehf', 'Léttvatn'));
  await l.p.loadData(); l.p.renderTbody();
  assert.ok(l.tbody.children.every((r) => r.getAttribute('data-co-id') == null));
  assert.deepEqual(l.tbody.children.map((r) => +r.getAttribute('data-felag-id')).sort(), [1, 2, 3, 4]);
  assert.match(lesa('js/patches/146-companies-click-fix.js'), /openByName\(name, \+\(row\.dataset && row\.dataset\.felagId\) \|\| 0\)/);
  assert.match(lesa('js/patches/237-customer-brief.js'), /\[data-felag-id\]:not\(\[data-cb-decorated\]\)/);
});

test('falin spjöld undir töflunni eru aðeins örfá', () => {
  const src = lesa('js/features.js');
  const hluti = bitur(src, '<div class="company-grid">', '.map(function(c) {');
  const L = Array.from({ length: 1372 }, (_, i) => i);
  const val = vm.runInNewContext('(' + hluti.slice(hluti.indexOf("+ ") + 2) + ')', { L, window: { CompaniesListSpjold: 60 } });
  assert.equal(val.length, 60);
});

test('síurnar Virk / Óvirk / Allir ná yfir töfluna, leitin yfir öll félögin', async () => {
  const src = lesa('js/patches/174-fyrirtaeki-stada.js');
  const regla = vm.runInNewContext(bitur(src, '  function isOvirk(c) {', '\n  }\n') + '\n  }\nisOvirk');
  assert.match(src, /window\.FyrirtaekiStada = \{ isOvirk: isOvirk, sia: getFilter \}/);
  const l = listinn(FELOG.map((c) => Object.assign({}, c, { status: c.id === 2 ? 'óvirkur' : 'virkur' })), tk(1, 1, 'Alfa ehf', 'Léttvatn'));
  let sia = 'virk'; l.glugginn.FyrirtaekiStada = { isOvirk: regla, sia: () => sia };
  const nofn = () => { l.p.renderTbody(); return l.radir().map((r) => r.nafn).join(); };
  await l.p.loadData();
  assert.equal(nofn(), 'Alfa ehf,Gamma hf,Gamma hf'); assert.match(l.sub.textContent, /3 \/ 4/);
  sia = 'ovirk'; assert.equal(nofn(), 'Beta húsfélag');
  sia = 'all'; assert.equal(l.p.state.search, ''); assert.equal(nofn().split(',').length, 4);
  sia = 'virk'; l.p.state.search = 'beta'; assert.equal(nofn(), 'Beta húsfélag', 'óvirkt félag finnst í leit');
  assert.match(l.tbody.children[0].innerHTML, /^<td class="_cl-ovirkt"/);
});
