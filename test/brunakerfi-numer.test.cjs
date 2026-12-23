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
            limit: async () => {
              if (opts.villa) return { data: null, error: { message: 'permission denied' } };
              const re = new RegExp('^' + mynstur.replace('%', '.*') + '$');
              const l = raedir.filter(x => re.test(x)).sort(); if (o && o.ascending === false) l.reverse();
              return { data: l.slice(0, 1).map(x => ({ uttekt_nr: x })), error: null };
            }
          })
        })
      })
    })
  });
  const kassi = { SB: sb, Date: opts.Date || Date, String, parseInt, isNaN };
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

test('villa við lestur → varaleið (ekki hrun, rétt ársforskeyti)', async () => {
  const nr = await nextNrMed([ar + '-0007'], { villa: true });
  assert.match(nr, new RegExp('^' + ar + '-\\d{1,4}$'));
});

test('273: nextNr les EKKI lengur fjölda raða (count) til að búa til númer', () => {
  assert.ok(!/count:\s*'exact'/.test(fall), 'engin talning raða');
  assert.match(fall, /\.like\('uttekt_nr'/);
  assert.match(fall, /ascending: false/);
});
