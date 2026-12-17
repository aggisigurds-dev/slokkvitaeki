// Próf: skoðunarsagan sem sótt er við ræsingu inniheldur aðeins raunverulegar skoðanir — ekki vélrænu `_gk_audit`
// færslurnar (17.12.2026: allar 20 nýjustu voru þannig, um 150 KB við hverja ræsingu).
//   node --test test/saga-an-vardarfaerslna.test.cjs
// Gögnin eru tilbúin (repóið er opið).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const les = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

// Hermd fyrirspurn sem BEITIR neq/order/limit, svo prófið mælir hvaða raðir koma til baka en ekki hvernig sían er skrifuð.
function hermdurSB(toflur) {
  return { from(nafn) {
    let ut = (toflur[nafn] || []).slice();
    const q = {
      select() { return q; }, eq() { return q; }, in() { return q; }, not() { return q; }, is() { return q; }, or() { return q; },
      range() { return q; },
      neq(k, v) { ut = ut.filter((r) => r[k] != null && r[k] !== v); return q; },
      order(k, o) { const s = o && o.ascending === false ? -1 : 1; ut.sort((a, b) => (a[k] > b[k] ? s : a[k] < b[k] ? -s : 0)); return q; },
      limit(n) { ut = ut.slice(0, n); return q; },
      then(res, rej) { return Promise.resolve({ data: ut, error: null }).then(res, rej); },
    };
    return q;
  } };
}

test('ræsingin sækir skoðunarsögu án _gk_audit færslna', async () => {
  const el = () => null;
  const hnutur = () => ({ className: '', textContent: '', innerHTML: '', title: '', style: {}, classList: { add() {}, remove() {}, toggle() {} } });
  const ctx = { document: { addEventListener() {}, getElementById: hnutur, querySelector: hnutur }, location: { hash: '', search: '', pathname: '/' },
    console: { log() {}, warn() {}, error() {} }, setTimeout() {}, localStorage: { getItem: el, setItem() {} }, App: { refreshAll() {} } };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(les('js/db.js'), ctx, { filename: 'db.js' });
  // 25 nýrri vörður-færslur á undan 3 eldri skoðunum: án síunnar kæmist engin skoðun í 20 nýjustu.
  const saga = [];
  for (let i = 0; i < 25; i++) saga.push({ id: 100 + i, result: '_gk_audit', created_at: '2026-05-07T10:' + String(i).padStart(2, '0') });
  for (let i = 0; i < 3; i++) saga.push({ id: i + 1, result: 'pass', created_at: '2026-04-29T10:0' + i });
  ctx.DB.sb = hermdurSB({ skodunar_saga: saga });
  await ctx.DB.loadAll();
  assert.deepEqual(Array.from(ctx.DB.cache.history, (r) => r.id), [3, 2, 1]);
});
