// Kerfisskoðun í síma (553): listinn sér ÖLL fyrirtækin, líka þau sem eru aftan við röð 1000 (24.12.2026).
// Fyrirtækin voru sótt í einu kalli; PostgREST sker í 1000 án villu og brunakerfi á fyrirtæki utan við datt af listanum.
// Keyrsla: node --test test/kerfisskodun-listi.test.cjs. Kóðinn sjálfur úr 553 og db.js á gervigrunni.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const les = (...f) => fs.readFileSync(path.join(__dirname, '..', ...f), 'utf8').replace(/\r\n/g, '\n');
const brot = (s, fra, til) => { const i = s.indexOf(fra), j = s.indexOf(til, i); assert.ok(i >= 0 && j > i, 'fann ekki ' + fra); return s.slice(i, j); };

const LISTI = brot(les('js', 'patches', '553-kerfisskodun-app.js'), '  async function loadAllItems()', '  /* ── YFIRLITSSKJÁR');
const FLETT = brot(les('js', 'db.js'), '  fetchAll: async function', '\n  },\n') + '\n  }';

function keyra({ fjoldi, bruna, villa, eytt = [] }) {
  const fyrirtaeki = Array.from({ length: fjoldi }, (_, i) => ({ id: i + 1, nafn: 'Félag ' + (i + 1), heimilisfang: 'Gata ' + (i + 1) }));
  const sb = { from: (t) => {
    let bil = [0, 999], lifandi = false; const f = {};
    const svar = () => {
      if (t === 'fyrirtaeki') return villa ? { data: null, error: { message: 'Failed to fetch' } } : { data: fyrirtaeki.filter((x) => !lifandi || !eytt.includes(x.id)).slice(bil[0], Math.min(bil[1], bil[0] + 999) + 1), error: null };
      if (t === 'app_settings') return { data: { settings: { brunakerfi_customers: bruna } }, error: null };
      return { data: [], error: null };
    };
    Object.assign(f, { select: () => f, eq: () => f, in: () => f, is: (d, g) => { if (t === 'fyrirtaeki' && d === 'deleted_at' && g === null) lifandi = true; return f; }, order: () => f, maybeSingle: () => f, range: (a, b) => { bil = [a, b]; return f; }, then: (a, b) => Promise.resolve(svar()).then(a, b) });
    return f;
  } };
  const DB = vm.runInNewContext('({' + FLETT + '})'); DB.sb = sb;
  const ctx = { DB, waitForSb: async () => sb, arNu: () => 2026, asPath: (k) => (k === 'brunakerfi_customers' ? bruna : {}), _asCache: {}, _asLesid: false, Promise, Map, Object, Number, String };
  vm.createContext(ctx);
  return vm.runInContext('(async () => {\n' + LISTI + '\nreturn loadAllItems(); })()', ctx);
}

test('brunakerfi á fyrirtæki aftan við röð 1000 er á listanum', async () => {
  const items = await keyra({ fjoldi: 1462, bruna: { 7: { inspect_month: 3 }, 1000: {}, 1001: {}, 1462: { inspect_month: 12 } } });
  assert.deepEqual(Array.from(items, (i) => i.fid).sort((a, b) => a - b), [7, 1000, 1001, 1462]);
  assert.equal(items.find((i) => i.fid === 1462).co.heimilisfang, 'Gata 1462');
});

test('lesvilla á fyrirtækjum er villa, ekki tómur listi', async () => {
  await assert.rejects(keyra({ fjoldi: 5, bruna: { 1: {} }, villa: true }), (e) => /Failed to fetch/.test(e && e.message));
});

test('fjarlægt fyrirtæki er ekki á listanum þótt áskriftin standi enn', async () => {
  const items = await keyra({ fjoldi: 200, bruna: { 194: { inspect_month: 10 }, 195: { inspect_month: 9 } }, eytt: [194] });
  assert.deepEqual(Array.from(items, (i) => i.fid), [195]);
});
