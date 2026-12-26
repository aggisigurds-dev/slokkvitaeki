// „Virði ársþjónustu" á Ársskoðun (24.12.2026): krónurnar eru allt árið en staðafjöldinn við hliðina kom úr grænu og
// rauðu spjöldunum, sem fylgja mánaðarsíunni („31,8 m.kr · 37 staðir" þegar staðirnir voru 537).
// Kóðinn er lesinn úr pöppunum og keyrður með lágmarks-DOM. Tölurnar eru tilbúnar.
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

// Hnútur: { t: texti, a: eigindir, k: börn, s: { veljari: hnútur | [hnútar] } }
function el(o) {
  o = o || {};
  const s = o.s || {}, a = Object.assign({}, o.a), born = o.k || [];
  const n = {
    children: born, className: o.c || '', style: { setProperty() {} }, dataset: {},
    get textContent() { return born.length ? born.map((b) => b.textContent).join(' ') : (n._t == null ? (o.t || '') : n._t); },
    set textContent(v) { n._t = v; born.length = 0; },
    set innerHTML(v) { n._html = v; }, get innerHTML() { return n._html || ''; },
    get firstElementChild() { return born[0] || null; }, get lastElementChild() { return born[born.length - 1] || null; },
    getAttribute: (k) => (k in a ? a[k] : null), setAttribute: (k, v) => { a[k] = String(v); },
    appendChild: (b) => { born.push(b); return b; }, insertBefore: (b) => { born.push(b); return b; },
    querySelector: (v) => (Array.isArray(s[v]) ? s[v][0] : s[v]) || null,
    querySelectorAll: (v) => [].concat(s[v] || []),
  };
  return n;
}

// Eigindirnar sem 153 setur á hetjuna — sniðið sjálft reiknað með borð-tölunum, ekki afritað hingað.
function hetjuEigindir(bord) {
  const src = lesa('js/patches/153-arsskodun.js');
  const merki = bitur(src, '<div class="bstal-hero"', '>');
  const ut = vm.runInNewContext('`' + merki + '`', bord);
  const a = {};
  for (const m of ut.matchAll(/(data-[a-z-]+)="([^"]*)"/g)) a[m[1]] = m[2];
  return a;
}

const BORD = { buidMedIVBord: 537, eftirAnIVBord: 72 };
// siad = tölur spjaldanna í valinni síu
function bordid(siad) {
  const hetja = el({
    a: hetjuEigindir(Object.assign({ sy: { done: siad.buid, pending2026: siad.eftir } }, BORD)),
    k: [el({ k: [el({ t: '≈ Virði ársþjónustu 2026' }), el({ t: '↻' })] }), el({ t: '35,4M' }), el({ t: 'þar af 31,8M búið · 400 raunreiknuð' })],
  });
  const spjold = {
    '._kpi--hlut ._kpi-n': el({ t: String(siad.buid + siad.eftir) }), '._kpi--graent ._kpi-n': el({ t: String(siad.buid) }), '._kpi--rautt ._kpi-n': el({ t: String(siad.eftir) }),
    '._kpi--hlut ._kpi-s': el({ t: 'raðir í töflunni · af 609 á borðinu' }),
  };
  const grind = el({ s: Object.assign({ '.bstal-hero': hetja }, spjold) });
  const rot = el({ s: Object.assign({ '._ars-statgrid': grind, '.bstal-hero': hetja }, spjold) });
  return { rot, hetja };
}

function virdi394(siad) {
  const src = lesa('js/patches/394-ars-vinnusvaedi.js');
  const ctx = { document: { createElement: () => el(), createTextNode: (t) => el({ t }) }, anTakna: (s) => s, isFinite, parseFloat, Math };
  vm.createContext(ctx);
  vm.runInContext(bitur(src, '  function hero(root) {', '  // ── 2d ·') + '\nglobalThis.hero = hero;', ctx);
  const { rot, hetja } = bordid(siad);
  ctx.hero(rot);
  const skyring = hetja.children.find((b) => b.className === 'arsm-heroleg');
  assert.ok(skyring, 'skýringarlínan varð til');
  return skyring.textContent.replace(/\s+/g, ' ');
}

function spjold414(siad) {
  const src = lesa('js/patches/414-ars-efri-a.js');
  const ctx = { Array, String, Math, parseInt, parseFloat, isFinite, NaN, Date, HN: '' };
  vm.createContext(ctx);
  vm.runInContext(bitur(src, '  function txt(e) {', "  var sidast = { grid: '', strim: '' };") + '\nglobalThis.ut = (r) => html(lesa(r)).grid;', ctx);
  const html = ctx.ut(bordid(siad).rot);
  const kort = (k) => bitur(html, 'b414-k ' + k, '</div></div>' + '<div class="b414-k').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  return { gull: kort('gull'), graent: kort('graent') };
}

for (const [heiti, siad] of [['desember', { buid: 37, eftir: 18 }], ['Allir', { buid: 537, eftir: 72 }], ['mars', { buid: 61, eftir: 2 }]]) {
  test('414: gullna spjaldið sýnir staði alls borðsins, sían er ' + heiti, () => {
    const { gull, graent } = spjold414(siad);
    assert.match(gull, /Búið 31,8 m\.kr 537 staðir/);
    assert.match(gull, /Eftir 3,6 m\.kr 72 staðir/);
    assert.match(graent, new RegExp(' ' + siad.buid + ' staðir'), 'græna spjaldið fylgir síunni áfram');
  });
  test('394: skýringarlínan ber staði alls borðsins, sían er ' + heiti, () => {
    const t = virdi394(siad);
    assert.match(t, /Búið\s+31,8 m\.kr\s+· 537 staðir/);
    assert.match(t, /Eftir\s+3,6 m\.kr\s+· 72 staðir/);
  });
}

// 24.12.2026 (netvörður): talan stóð á flögunni 'pending2026' (mánuðurinn kominn) og hefði fallið úr 600 í 50 í janúar.
test('153: „eftir" á borðinu er sama regla og rauða spjaldið, óháð því hvaða mánuður er núna', () => {
  const src = lesa('js/patches/153-arsskodun.js');
  const lina = src.split('\n').find((l) => l.includes('const eftirAnIVBord = '));
  const spjald = src.split('\n').find((l) => l.trim().startsWith('pending2026: filtered.filter('));
  const regla = (l) => l.slice(l.indexOf('.filter('), l.lastIndexOf('.length'));
  assert.equal(regla(lina), regla(spjald), 'borðtalan og rauða spjaldið telja eftir sömu síu');
  const bord = [
    ...Array.from({ length: 6 }, (_, i) => ({ id: i, _ars: { inspect_month: i * 2 + 1 } })),   // jan … nóv, allt óbúið
    { id: 10, _ars: { equipment: { co2: 2 } } },          // óbúið án mánaðar: krónurnar þess eru í virðinu
    { id: 11, buid: true, _ars: { inspect_month: 3 } }, { id: 12, _ars: {} }, { id: 13, iv: true, _ars: { inspect_month: 4 } },
  ];
  const n = vm.runInNewContext(lina.replace('const eftirAnIVBord =', 'globalThis.ut =') + '\nut', {
    curYear: 2027, listByStatus: (s) => { assert.equal(s, 'all'); return bord; }, isDoneYear: (c) => !!c.buid, _erIVopid: (c) => !!c.iv,
    _erOvist: (c) => !c._ars.inspect_month && !c._ars.equipment,
  });
  assert.equal(n, 7);
});
