// Úttektarskýrslan sem opnast úr viðskiptavinaspjaldinu (102 VisitReport) í Skjalasniðinu (604) — 30.12.2026.
// Keyrsla: node --test test/skjalasnid-heimsoknarskyrsla.test.cjs. Öll nöfn og tölur eru tilbúin.
// Nýja skjalið ber sama efni og það gamla (alla flokka, „x" sem var slegið inn, Annað, Athugasemdir, undirritun) og prentar sig sjálft.
// Án sniðsins, með neyðarrofanum eða bregðist smíðin prentast gamla skjalið.
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const les = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
function skyrsla(co, counts, opts, o) {
  o = o || {};
  const skrifad = [], vandamal = [], hnutur = () => ({ style: {}, dataset: {}, appendChild() {}, setAttribute() {}, remove() {}, querySelector: () => null });
  const window = { addEventListener() {}, location: { origin: 'https://example.is' }, logProblem: (k, t) => vandamal.push(k + ': ' + t), AppSettings: { path: l => (o.stillingar || {})[l] },
    open: () => ({ document: { write: t => skrifad.push(t), close() {} } }) };
  const ctx = { window, document: { getElementById: () => null, createElement: hnutur, addEventListener() {}, querySelector: () => null, head: hnutur(), body: hnutur(), documentElement: { dataset: {}, appendChild() {} } },
    console: { log() {}, warn() {}, error() {} }, setTimeout: () => 0, clearTimeout() {}, MutationObserver: class { observe() {} }, Promise, Date, URL, Blob, atob, btoa, localStorage: { getItem: () => null, setItem() {} }, alert(t) { throw new Error(t); } };
  vm.createContext(ctx);
  if (!o.an602) vm.runInContext(les('js/patches/602-brunavarnasamningur.js'), ctx);
  if (!o.an604) vm.runInContext(les('js/patches/604-skjalasnid.js'), ctx);
  vm.runInContext(les('js/patches/102-visit-report.js'), ctx);
  if (o.kastar) window.Skjalasnid.sida = () => { throw new Error('próf'); };
  window.VisitReport.prenta(co, counts, opts);
  return { html: skrifad.join(''), fjoldi: skrifad.length, vandamal };
}
const an = h => h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/data:[^"')]+/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ');
const CO = { id: 1, nafn: 'Dæmi & synir ehf.', heimilisFang: 'Dæmigata 1, 101 Reykjavík', kennitala: '000000-0000' };
const N = { lettvatn: { total: '4', ok: '3' }, duft_2: { total: '1', ok: '1' }, slongur: { total: 'x', ok: 'x' } };
const O = { date: '2026-11-15', tech: 'Prófari Prófsson', annad: 'Tvö tæki endurhlaðin.\nSlanga prófuð.', notes: 'Vantar skilti <við> inngang.' };
const nytt = h => /class="sida/.test(h), titill = h => (/<title>([\s\S]*?)<\/title>/.exec(h) || [])[1];

test('Nýja skjalið ber sama efni, sama titil og prentar sig sjálft', () => {
  const g = skyrsla(CO, N, O, { an604: true }), y = skyrsla(CO, N, O), t = an(y.html);
  assert.ok(!nytt(g.html)); assert.ok(nytt(y.html)); assert.strictEqual(y.fjoldi, 1); assert.strictEqual(titill(y.html), titill(g.html)); assert.deepStrictEqual(y.vandamal, []);
  for (const x of ['Dæmi & synir ehf.', 'Dæmigata 1, 101 Reykjavík', '000000-0000', 'nóvember 2026', 'Tvö tæki endurhlaðin.', 'Slanga prófuð.', 'Vantar skilti <við> inngang.', 'Prófari Prófsson', 'Fyrir hönd Slökkvitæki ehf',
    'Helluhrauni 10, 220 Hafnarfjörður', '565-4080', '600508-0400']) { assert.ok(an(g.html).includes(x), 'gamla skjalið: ' + x); assert.ok(t.includes(x), 'vantar: ' + x); }
  const flokkar = [...g.html.matchAll(/cat-label">([^<]+)<\/span> <span class="cat-counts">Fjöldi: <strong>([^<]*)<\/strong> &nbsp;Í lagi: <strong>([^<]*)</g)].map(m => [m[1], m[2], m[3]]);
  const radir = [...y.html.matchAll(/<tr[^>]*>((?:<td[\s\S]*?<\/td>){3})<\/tr>/g)].map(m => [...m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(r => an(r[1]).trim()));
  assert.ok(flokkar.length >= 8); assert.deepStrictEqual(radir, flokkar);
  assert.match(y.html, /window\.print\(\)/); assert.match(y.html, /Prenta \/ Vista PDF/);
});
test('Tómir reitir: strikað út fyrir Annað og Athugasemdir, engin undirskrift fundin upp', () => {
  const t = an(skyrsla(CO, {}, { date: '2026-11-15', tech: '', annad: '', notes: '' }).html);
  assert.match(t, /Annað/); assert.match(t, /Athugasemdir/); assert.match(t, /Fyrir hönd Slökkvitæki ehf/); assert.doesNotMatch(t, /undefined|null/);
});
test('Án sniðsins, með neyðarrofanum eða bregðist smíðin prentast gamla skjalið', () => {
  for (const o of [{ an604: true }, { an602: true }, { stillingar: { skjalasnid: { gamalt: true } } }, { kastar: true }]) {
    const s = skyrsla(CO, N, O, o); assert.ok(!nytt(s.html) && /Dæmi/.test(s.html)); assert.strictEqual(s.fjoldi, 1); assert.strictEqual(s.vandamal.length, o.kastar ? 1 : 0);
  }
});
