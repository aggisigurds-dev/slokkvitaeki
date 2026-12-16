// Próf: birgðabreytingar skráðar (verk ed8d1469, 16.12.2026) — /api/birgdir (birgdir.cjs) og vafrahjálparinn 571.
//   node --test test/birgdahreyfingar.test.cjs
'use strict';
const { heimur, kallari } = require('./_birgda-gervi.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const F = require('../netlify/functions/birgdir.cjs');

const VORUR = () => [
  { id: 1, nafn: 'Vara A', flokkur: 'Slökkvitæki', birgdir: 10, kostnadarverd: 100 },
  { id: 2, nafn: 'Vara B', flokkur: 'Slökkvitæki', birgdir: -18, kostnadarverd: null },
  { id: 3, nafn: 'Vara C', flokkur: 'Varahlutir', birgdir: null, kostnadarverd: null },
  { id: 4, nafn: 'Þjónusta', flokkur: 'Þjónusta', birgdir: null },
];
const nyr = () => heimur({ vorur: VORUR(), vorur_hreyfingar: [] });

test('lokað án innskráningar: ekkert lesið eða skrifað af vörum', async () => {
  const h = nyr();
  const r = await kallari(F).post({ action: 'magn', vara_id: 1, breyting: -1 }, {});
  assert.equal(r.status, 401);
  assert.ok(!h.kall.some((k) => k.tafla === 'vorur' || k.tafla === 'vorur_hreyfingar'));
});

test('innslegin tala: skilyrt skrift, hreyfing skráð með fyrir/eftir, hver og skýring', async () => {
  const h = nyr();
  const r = await kallari(F).post({ action: 'magn', vara_id: 1, nytt: 7, fyrir: 10, skyring: 'Magn slegið inn' });
  assert.equal(r.status, 200);
  assert.equal(r.d.birgdir, 7);
  const p = h.kall.find((k) => k.method === 'PATCH');
  assert.match(p.qs, /^vorur\?id=eq\.1&birgdir=eq\.10$/);
  assert.equal(p.headers['x-birgdir-skrad'], '1', 'kveikjan má ekki tvískrá');
  const [hr] = h.db.vorur_hreyfingar;
  assert.deepEqual([hr.vara_id, hr.tegund, hr.magn, hr.birgdir_fyrir, hr.birgdir_eftir, hr.athugasemd, hr.skrad_af],
    [1, 'leidretting', -3, 10, 7, 'Magn slegið inn', 'Starfsmaður']);
});

test('± Nota á neikvæða stöðu vinnur upp hallann í stað þess að núlla hann', async () => {
  const h = nyr();
  const api = kallari(F);
  assert.equal((await api.post({ action: 'magn', vara_id: 2, breyting: 5 })).d.birgdir, -13);
  assert.equal((await api.post({ action: 'magn', vara_id: 1, breyting: -25 })).d.birgdir, 0, 'frádráttur af jákvæðri stöðu stöðvast við 0');
  assert.equal(h.db.vorur_hreyfingar.length, 2);
});

test('árekstur: innslegin tala á gamla stöðu skrifar ekkert', async () => {
  const h = nyr();
  const r = await kallari(F).post({ action: 'magn', vara_id: 1, nytt: 3, fyrir: 12 });
  assert.equal(r.status, 409);
  assert.equal(r.d.birgdir, 10);
  assert.equal(h.db.vorur[0].birgdir, 10);
  assert.equal(h.db.vorur_hreyfingar.length, 0);
});

test('talning sem staðfestir sömu tölu er skráð; óbreytt leiðrétting ekki', async () => {
  const h = nyr();
  const api = kallari(F);
  await api.post({ action: 'magn', vara_id: 1, nytt: 10, fyrir: 10, tegund: 'talning' });
  await api.post({ action: 'magn', vara_id: 1, nytt: 10, fyrir: 10 });
  assert.equal(h.db.vorur_hreyfingar.length, 1);
  assert.equal(h.db.vorur_hreyfingar[0].magn, 0);
  assert.ok(!h.kall.some((k) => k.method === 'PATCH'), 'ekkert skrifað á vöruna');
});

test('ótalið → talið: skrifar á is.null og magn (mismunur) er óþekktur', async () => {
  const h = nyr();
  const r = await kallari(F).post({ action: 'magn', vara_id: 3, nytt: 4, fyrir: null, tegund: 'talning' });
  assert.equal(r.status, 200);
  assert.match(h.kall.find((k) => k.method === 'PATCH').qs, /birgdir=is\.null/);
  assert.deepEqual([h.db.vorur_hreyfingar[0].magn, h.db.vorur_hreyfingar[0].birgdir_fyrir, h.db.vorur_hreyfingar[0].birgdir_eftir], [null, null, 4]);
});

test('hafnað: þjónusta, neikvæð innslegin tala, óþekkt tegund, talning án tölu', async () => {
  nyr();
  const api = kallari(F);
  for (const b of [{ vara_id: 4, nytt: 1 }, { vara_id: 1, nytt: -2 }, { vara_id: 1, nytt: 1.5 }, { vara_id: 1, nytt: 1, tegund: 'sala' }, { vara_id: 1, nytt: null, tegund: 'talning' }]) {
    assert.equal((await api.post({ action: 'magn', ...b })).status, 400, JSON.stringify(b));
  }
});

test('Innflutningur sendir sama haus og kveikjan slepur þá við hann', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'netlify/functions/innflutningur.cjs'), 'utf8');
  assert.equal((src.match(/method: 'PATCH', headers: skrad,/g) || []).length, 2);
  const sql = fs.readFileSync(path.join(__dirname, '..', 'sql/birgdahreyfingar-sjalfvirkar.sql'), 'utf8');
  assert.match(sql, /x-birgdir-skrad/);
  assert.match(sql, /exception when others/, 'kveikjan kastar aldrei — sala má ekki falla');
});

// ── Vafrahjálparinn (571) ─────────────────────────────────────────────────────────────────────────────────────────
function vafri(fetchImpl) {
  const skrif = [];
  const q = (t) => { const o = { t, f: {} }; const api = {
    update: (v) => { o.v = v; return api; }, eq: (k, v) => { o.f[k] = v; return api; }, select: () => api,
    maybeSingle: async () => { skrif.push(o); return { data: { id: o.f.id, birgdir: o.v.birgdir }, error: null }; } }; return api; };
  const window = { DB: { sb: { from: q } } };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'js/patches/571-birgdahreyfing.js'), 'utf8'), { window, fetch: fetchImpl });
  return { B: window.Birgdahreyfing, skrif };
}

test('571: fallið vantar → skrifað beint eins og áður, saga:false', async () => {
  const { B, skrif } = vafri(async () => ({ ok: false, status: 404, json: async () => { throw new Error('html'); } }));
  const r = await B.magn({ vara_id: 1, breyting: -2, stada: 10 });
  assert.deepEqual({ ...r }, { ok: true, birgdir: 8, saga: false });
  assert.equal(skrif.length, 1);
});

test('571: árekstur (409) skrifar aldrei beint', async () => {
  const { B, skrif } = vafri(async () => ({ ok: false, status: 409, json: async () => ({ error: 'breytt', birgdir: 9 }) }));
  const r = await B.magn({ vara_id: 1, nytt: 3, fyrir: 10 });
  assert.equal(r.ok, false);
  assert.equal(r.arekstur, true);
  assert.equal(r.birgdir, 9);
  assert.equal(skrif.length, 0);
});

test('571 og fallið reikna ± eins', () => {
  const { B } = vafri(async () => null);
  for (const [n, d] of [[10, -25], [-18, 5], [-1, -1], [null, 3], [3, -1]]) assert.equal(B.beita(n, d), F.beita(n, d), n + ' ' + d);
});
