// Próf: tæki með stöðuna 'onytt' (dæmt ónýtt) telst ekki með í Ársskoðun né á fyrirtækjaprófílnum (16.12.2026).
//   node --test test/taeki-onytt-talning.test.cjs
// Gögnin eru tilbúin (repóið er opið).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const les = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

// Sker eitt nafngreint fall út úr skrá (svigatalning).
function fall(src, haus) {
  const i = src.indexOf(haus);
  assert.ok(i >= 0, 'fann ekki ' + haus);
  let d = 0;
  for (let j = src.indexOf('{', i); j < src.length; j++) {
    if (src[j] === '{') d++;
    else if (src[j] === '}' && --d === 0) return src.slice(i, j + 1);
  }
  throw new Error('óloka: ' + haus);
}

// db.js eins og vafrinn keyrir hana: DB og taekiUrNotkun verða víðvær.
function grunnur(units) {
  const ctx = { document: { addEventListener() {}, getElementById: () => null }, console: { log() {}, warn() {}, error() {} }, setTimeout() {}, localStorage: { getItem: () => null, setItem() {} } };
  ctx.window = ctx;   // eins og í vafranum: window.DB er sama DB
  vm.createContext(ctx);
  vm.runInContext(les('js/db.js'), ctx, { filename: 'db.js' });
  ctx.DB.cache.units = units;
  return ctx;
}

const TAEKI = [
  { id: 1, fyrirtaeki_id: 7, client: 'Prófun ehf', status: 'active', next_insp: '2020-01-01' },
  { id: 2, fyrirtaeki_id: 7, client: 'Prófun ehf', status: 'Í lagi', next_insp: '2020-01-01' },
  { id: 3, fyrirtaeki_id: 7, client: 'Prófun ehf', status: 'loaned', next_insp: null },
  { id: 4, fyrirtaeki_id: 7, client: 'Prófun ehf', status: 'onytt', next_insp: '2019-01-01' },
  { id: 5, fyrirtaeki_id: 7, client: 'Prófun ehf', status: 'urelt', next_insp: '2019-01-01' },
];
const IDS = (a) => a.map((u) => u.id).sort();

// Hermd fyrirspurn sem BEITIR síunum, svo prófið mælir hvaða raðir koma til baka en ekki hvernig sían er skrifuð.
function hermdurSB(radir) {
  return { from() {
    let ut = radir.slice();
    const q = {
      select() { return q; }, order() { return q; }, range() { return q; }, eq() { return q; },
      neq(k, v) { ut = ut.filter((r) => r[k] != null && r[k] !== v); return q; },
      not(k, op, v) { if (op === 'is') { ut = ut.filter((r) => r[k] != null); return q; } assert.equal(op, 'in'); const l = v.replace(/^\(|\)$/g, '').split(','); ut = ut.filter((r) => r[k] != null && !l.includes(r[k])); return q; },
      then(res, rej) { return Promise.resolve({ data: ut, error: null }).then(res, rej); },
    };
    return q;
  } };
}

test('taekiUrNotkun: úrelt og ónýtt eru úr notkun, allt annað telst', () => {
  const g = grunnur([]);
  for (const s of ['urelt', 'onytt', 'ónýtt']) assert.equal(g.taekiUrNotkun(s), true, s);
  for (const s of ['active', 'ok', 'Í lagi', 'loaned', null, undefined]) assert.equal(g.taekiUrNotkun(s), false, String(s));
});

test('DB.getOverdue telur ekki ónýt tæki', () => {
  const g = grunnur(TAEKI);
  assert.deepEqual(Array.from(IDS(g.DB.getOverdue())), [1, 2]);
});

for (const [heiti, minni] of [['úr skyndiminni', TAEKI], ['úr grunni', null]]) {
  test('Ársskoðun (153) ' + heiti + ': TÆKI telur ekki ónýt og ónýtt ræður ekki næstu skoðun', async () => {
    const src = les('js/patches/153-arsskodun.js');
    const g = grunnur([]);
    g.urMinni = async () => minni;
    vm.runInContext(fall(src, 'async function loadActiveUnitsByFid(') + '\n' + fall(src, 'async function loadNextInspByFid('), g);
    const byFid = await g.loadActiveUnitsByFid(hermdurSB(TAEKI));
    assert.deepEqual(Array.from(IDS(byFid[7])), [1, 2, 3]);
    const next = await g.loadNextInspByFid(hermdurSB(TAEKI));
    assert.equal(next[7], '2020-01-01');
  });
}

test('Prófíllinn: tækjalistinn (224) og systurlistinn í features.js sleppa ónýtum', () => {
  const g = grunnur(TAEKI);
  g.Companies = { list: [{ id: 7, nafn: 'Prófun ehf' }] };
  vm.runInContext(fall(les('js/patches/224-uttekt-taeki.js'), 'function unitsFor('), g);
  assert.deepEqual(Array.from(IDS(g.unitsFor(7))), [1, 2, 3]);
  const m = fall(les('js/features.js'), '_taekiAProfill: function(');
  vm.runInContext('var P = { currentId: 0, ' + m + ' };', g);
  assert.deepEqual(Array.from(IDS(g.P._taekiAProfill({ id: 7, nafn: 'Prófun ehf' }))), [1, 2, 3]);
});

test('Prófíllinn segir hve mörg ónýt tæki voru ekki talin', () => {
  const g = grunnur(TAEKI);
  g.Companies = { list: [{ id: 7, nafn: 'Prófun ehf' }] };
  vm.runInContext(fall(les('js/patches/224-uttekt-taeki.js'), 'function onytNota('), g);
  assert.match(g.onytNota(7), />1 ónýtt tæki, ekki talið með\.</);
  g.DB.cache.units = TAEKI.filter((u) => u.status !== 'onytt');
  assert.equal(g.onytNota(7), '');
});
