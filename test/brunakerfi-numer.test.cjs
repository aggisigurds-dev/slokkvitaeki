// Próf: brunakerfisskýrslur fá ALDREI endurnotað númer (Center Hótel Plaza, 21.12.2026: 26-0023 var á tveimur skýrslum eftir að drög var eytt).
// Keyrsla: node --test test/brunakerfi-numer.test.cjs. Gögnin eru tilbúin; ekkert fer á netið.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const k = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '273-brunakerfi-skyrsla.js'), 'utf8');
const upphaf = k.indexOf('  async function nextNr()');
const fall = k.slice(upphaf, k.indexOf('  async function fetchCo(', upphaf));

// Hermd tafla: sama svið og PostgREST skilar (like + order desc + limit 1 á uttekt_nr).
function nextNrMed(raedir, opts) {
  opts = opts || {};
  const sb = () => ({
    from: () => ({
      select: () => ({
        like: (_d, mynstur) => ({
          order: (_d2, o) => ({
            limit: async (hamark) => {
              if (opts.villa) return { data: null, error: { message: 'permission denied' } };
              const re = new RegExp('^' + mynstur.replace('%', '.*') + '$');
              const l = raedir.filter(x => re.test(x)).sort(); if (o && o.ascending === false) l.reverse();
              return { data: l.slice(0, hamark).map(x => ({ uttekt_nr: x })), error: null };
            }
          })
        })
      })
    })
  });
  const kassi = { SB: sb, Date: opts.Date || Date, String, Math, Error, console: { warn() {} } };
  vm.runInNewContext(fall + '\nthis.f = nextNr;', kassi);
  return kassi.f();
}
const ar = String(new Date().getFullYear()).slice(-2);

test('næsta númer = hæsta númer ársins + 1', async () => {
  assert.strictEqual(await nextNrMed([ar + '-0002', ar + '-0021', ar + '-0010']), ar + '-0022');
});

test('Plaza-tilvikið: raðir eytt (færri raðir en hæsta númer) → númer er EKKI endurnotað', async () => {
  // 22 raðir áttu að vera til en 2 hurfu; gamla reglan (1 + fjöldi) gaf ar-0021 sem var þegar í notkun.
  const raedir = [ar + '-0002', ar + '-0004', ar + '-0005', ar + '-0021', ar + '-0023'];
  assert.strictEqual(await nextNrMed(raedir), ar + '-0024');
  assert.ok(raedir.length + 1 !== 24, 'gamla reglan (fjöldi + 1) hefði gefið annað númer');
});

test('tvítekin númer í töflunni (26-0003 ×2) rugla ekki röðinni', async () => {
  assert.strictEqual(await nextNrMed([ar + '-0003', ar + '-0003', ar + '-0023', ar + '-0023']), ar + '-0024');
});

test('tóm tafla eða engin röð ársins → 0001; röð frá öðru ári telur ekki', async () => {
  assert.strictEqual(await nextNrMed([]), ar + '-0001');
  assert.strictEqual(await nextNrMed(['01-0099', '99-0500']), ar + '-0001');
});

test('villa við lestur → ekkert númer, aldrei skáldað númer sem yrði hæsta númer ársins', async () => {
  assert.strictEqual(await nextNrMed([ar + '-0007'], { villa: true }), '');
  assert.ok(!/Date\.now\(\)/.test(fall), 'ekkert númer úr klukkunni');
});

test('handslegið númer í öðru sniði endurræsir ekki röðina', async () => {
  assert.strictEqual(await nextNrMed([ar + '-A', ar + '-23', ar + '-0023', ar + '-0009']), ar + '-0024');
});

// saveDraft úr patch-skránni, keyrt gegn hermdri töflu
async function vista(meta, nr, id) {
  const u = k.indexOf('  async function saveDraft()');
  const f = k.slice(u, k.indexOf('  async function finalize(', u));
  const skrif = [], reitur = { value: '' };
  const sb = { from: () => ({
    insert: (r) => { skrif.push(['insert', JSON.parse(JSON.stringify(r))]); return { select: () => ({ single: async () => ({ data: { id: 'ny' }, error: null }) }) }; },
    update: (r) => { skrif.push(['update', JSON.parse(JSON.stringify(r))]); return { eq: async () => ({ error: null }) }; },
  }) };
  const S = { id: id || null, co: { id: 7 }, status: 'draft', data: { meta } };
  const kassi = { S, SB: () => sb, yearOf: () => 2026, nextNr: async () => { kassi.sott++; return nr; }, sott: 0, _dirty: true, _reports: 1,
    document: { querySelector: () => reitur }, localStorage: { removeItem() {} }, Date, Error };
  vm.runInNewContext(f + '\nthis.f = saveDraft;', kassi);
  await kassi.f();
  return { skrif, S, reitur, sott: kassi.sott };
}

test('vistun: vanti númer er það sótt og fer í röðina, gögnin og reitinn', async () => {
  const r = await vista({ nr: '' }, '26-0024');
  assert.strictEqual(r.skrif[0][1].uttekt_nr, '26-0024');
  assert.strictEqual(r.skrif[0][1].data.meta.nr, '26-0024');
  assert.strictEqual(r.reitur.value, '26-0024');
  assert.strictEqual(r.S.id, 'ny');
});

test('vistun: númer sem er til stendur óbreytt og ekkert er sótt', async () => {
  const r = await vista({ nr: '26-0005' }, '26-0024', 'gamalt');
  assert.deepStrictEqual([r.skrif[0][0], r.skrif[0][1].uttekt_nr, r.sott], ['update', '26-0005', 0]);
});

test('vistun: fáist númerið ekki vistast skýrslan samt, án númers', async () => {
  const r = await vista({ nr: '' }, '');
  assert.strictEqual(r.skrif[0][1].uttekt_nr, null);
});

test('273: nextNr les EKKI lengur fjölda raða (count) til að búa til númer', () => {
  assert.ok(!/count:\s*'exact'/.test(fall), 'engin talning raða');
  assert.match(fall, /\.like\('uttekt_nr'/);
  assert.match(fall, /ascending: false/);
});
