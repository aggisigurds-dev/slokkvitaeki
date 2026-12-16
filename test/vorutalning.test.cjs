// Próf: vörutalning (verk 6afa6df9, 16.12.2026) — samantekt og CSV (572) og GET /api/birgdir?talningar=.
//   node --test test/vorutalning.test.cjs
'use strict';
const { heimur, kallari } = require('./_birgda-gervi.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const F = require('../netlify/functions/birgdir.cjs');

const window = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'js/patches/572-vorutalning.js'), 'utf8'), { window });
const T = window.Vorutalning;

const VORUR = [
  { id: 1, nafn: 'Vara A', flokkur: 'X', birgdir: 12, kostnadarverd: 100 },
  { id: 2, nafn: 'Vara; B', flokkur: 'X', birgdir: 3, kostnadarverd: null },
  { id: 3, nafn: 'Vara C', flokkur: 'Y', birgdir: 5, kostnadarverd: 10 },
];
// Vara A talin tvisvar: fyrst 10→8, svo leiðrétt í 12. Mismunurinn miðast við stöðuna ÁÐUR en talið var (10).
const TALNINGAR = [
  { id: 3, vara_id: 1, birgdir_fyrir: 8, birgdir_eftir: 12, created_at: '2026-12-31T10:05:00Z', skrad_af: 'B' },
  { id: 1, vara_id: 1, birgdir_fyrir: 10, birgdir_eftir: 8, created_at: '2026-12-31T10:00:00Z', skrad_af: 'A' },
  { id: 2, vara_id: 2, birgdir_fyrir: 5, birgdir_eftir: 3, created_at: '2026-12-31T10:01:00Z', skrad_af: 'A' },
];

test('samantekt: nýjasta talning gildir, mismunur frá stöðunni fyrir talningu, án kaupverðs ekki í krónum', () => {
  const s = T._samantekt(VORUR, TALNINGAR);
  assert.equal(s.talid, 2);
  assert.equal(s.alls, 3);
  assert.equal(s.stk, (12 - 10) + (3 - 5));
  assert.equal(s.virdi, 200);
  assert.equal(s.anVerds, 1);
  assert.equal(s.eftirVoru.get(1).talid, 12);
  assert.equal(s.eftirVoru.get(1).hver, 'B');
});

test('CSV: BOM, semíkomma, ótaldar með, semíkomma í nafni brýtur ekki dálka', () => {
  const s = T._samantekt(VORUR, TALNINGAR);
  const l = T._csv(VORUR, s).split('\r\n');
  assert.equal(l[0].charCodeAt(0), 0xfeff);
  assert.equal(l.length, 4);
  assert.ok(l.every((x) => x.split(';').length === 10), 'allar línur 10 dálkar');
  assert.match(l[1], /^Vara A;X;10;12;2;100;1200;200;B;2026-12-31 10:05$/);
  assert.match(l[3], /;ótalið;/);
});

test('GET talningar: aðeins talningar frá degi, ekki afturkallaðar; aðgangur krafist', async () => {
  const h = heimur({ vorur: [], vorur_hreyfingar: [
    { id: 1, vara_id: 1, tegund: 'talning', dags: '2026-12-31', afturkallad_at: null, created_at: 'a' },
    { id: 2, vara_id: 1, tegund: 'talning', dags: '2026-12-01', afturkallad_at: null, created_at: 'b' },
    { id: 3, vara_id: 2, tegund: 'leidretting', dags: '2026-12-31', afturkallad_at: null, created_at: 'c' },
    { id: 4, vara_id: 3, tegund: 'talning', dags: '2026-12-31', afturkallad_at: '2026-12-31', created_at: 'd' },
  ] });
  const api = kallari(F);
  assert.equal((await api.get({ talningar: '2026-12-30' }, {})).status, 401);
  const r = await api.get({ talningar: '2026-12-30' });
  assert.equal(r.status, 200);
  assert.deepEqual(r.d.talningar.map((x) => x.id), [1]);
  assert.equal((await api.get({ talningar: "x'; drop" })).status, 400);
  assert.ok(h.kall.every((k) => k.method === 'GET'));
});
