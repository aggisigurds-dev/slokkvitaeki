// Merkið „Drög" í valmyndinni (143), 24.12.2026: fyrsta sóknin er á 600 ms en Supabase-tengingin verður til 2–3 s eftir ræsingu.
// Sóknin hætti þá þegjandi og merkið stóð á 0. Hér er loadDrog keyrt með tengingu sem kemur seint.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'js/patches/143-drog-list.js'), 'utf8').replace(/\r\n/g, '\n');
function bitur(fra, til) {
  const a = SRC.indexOf(fra); assert.ok(a >= 0, 'fann ekki: ' + fra);
  const b = SRC.indexOf(til, a); assert.ok(b > a, 'fann ekki endann á: ' + fra);
  return SRC.slice(a, b);
}
function umhverfi(radir) {
  const klukka = [], merki = { textContent: '0', style: { display: 'none' } };
  const q = { select: () => q, eq: () => q, neq: () => q, order: () => q, limit: async () => ({ data: radir, error: null }) };
  const ctx = {
    console, VIEW_ID: 'view-drog', attachLocations: async () => {}, renderList() {},
    setTimeout: (f, ms) => { klukka.push(f); return klukka.length; },
    document: { querySelector: (v) => (v === '._drog-badge' ? merki : null), getElementById: () => null },
    DB: { sb: null }, sb: { from: () => q },
  };
  ctx.window = ctx; vm.createContext(ctx);
  const byrjun = SRC.indexOf('  let _bidSB') >= 0 ? '  let _bidSB' : '  async function loadDrog()';
  vm.runInContext('let _count = 0, _items = [], _showDeleted = false; async function loadGeymd() {}\n' + bitur('  function getSB()', '\n') + '\n' +
    bitur(byrjun, '  // ── Sidebar entry') + bitur('  function updateBadge()', '\n  }\n') + '\n  }\nglobalThis.loadDrog = loadDrog;', ctx);
  return { ctx, klukka, merki };
}

test('tenging sem kemur seint: merkið fær töluna án þess að sala sé vistuð', async () => {
  const u = umhverfi([{ hidden: false }, { hidden: false }, { hidden: true }]);
  await u.ctx.loadDrog();
  assert.equal(u.merki.textContent, '0');
  assert.equal(u.klukka.length, 1, 'ný tilraun er sett á klukkuna');
  await u.klukka.shift()();                       // enn engin tenging
  u.ctx.DB.sb = u.ctx.sb;
  await u.klukka.shift()();
  await new Promise((r) => setImmediate(r));
  assert.equal(u.merki.textContent, '2');
  assert.equal(u.merki.style.display, 'inline-block');
  assert.equal(u.klukka.length, 0, 'biðinni lýkur þegar tengingin er komin');
});

test('margar beiðnir áður en tengingin kemur setja aðeins eina klukku', async () => {
  const u = umhverfi([]);
  await u.ctx.loadDrog(); await u.ctx.loadDrog(); await u.ctx.loadDrog();
  assert.equal(u.klukka.length, 1);
});
