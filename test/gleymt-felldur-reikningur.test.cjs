// „Gleymst að rukka?“: felldur reikningur og hrein vörusala teljast ekki rukkun (24.12.2026, verk 96437b1b).
//   node --test test/gleymt-felldur-reikningur.test.cjs
// AF HVERJU: tvær úttektir sáust ekki á listanum, önnur vegna fellds reiknings og hin vegna sölu á nýjum tækjum.
// Reglan sjálf býr í grunninum (sql/2026-12-24_felldur_reikningur_er_ekki_rukkun.sql). Hér er það sem vafrinn á:
// ástæðan sést á línunni, falin lína er ekki kröfumál, og vörusala er aldrei verðviðmið. Gögnin eru TILBÚIN.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const les = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const S368 = les('js/patches/368-thjonustubord5.js'), S369 = les('js/patches/369-krofu-vinnugluggi.js');
const SQL = les('sql/2026-12-24_felldur_reikningur_er_ekki_rukkun.sql');

const i = S369.indexOf('  function vidmid('), j = S369.indexOf('\n  }\n', i);
const vidmid = vm.runInNewContext('(' + S369.slice(i, j + 4) + ')', { Object, String, tStamp: d => Date.parse(d) || 0 });
const G = { fyrirtaeki_id: 1, customer_base_id: 2, stolpi_sidast_upphaed: 15000, stolpi_sidast_nr: '9', stolpi_sidast_dags: '2025-06-01' };
const D = { fyrirtaeki_id: 1, customer_base_id: 2, amount: 27000, year: 2026, doc_date: '2026-06-15', invoice_number: 'R-2' };

test('vörusala er ekki verðviðmið, felldur úttektarreikningur er það', () => {
  assert.equal(vidmid({ ...G, ekki_rukkun: 'R-2 aðeins vörusala' }, [D]).amount, 15000, 'fellur á fyrri úttektarreikning');
  assert.equal(vidmid({ ...G, ekki_rukkun: 'R-2 felldur · R-3 aðeins vörusala' }, [D]).amount, 27000);
  assert.equal(vidmid(G, [D]).amount, 27000, 'óbreytt þegar engin skýring fylgir');
});

const a = S369.indexOf('  function nySalaUttektar('), b = S369.indexOf('\n  }\n', a);
const nySala = vm.runInNewContext('(' + S369.slice(a, b + 4) + ')', { String });
test('felldur reikningur eða vörusala merkir málið aldrei búið, ný úttektarsala gerir það', () => {
  const g = { ekki_rukkun: 'R-2 felldur · R-3 aðeins vörusala' };
  assert.equal(nySala([{ num: 'R-3' }, { num: 'R-2' }], g), null);
  assert.equal(nySala([{ num: 'R-9' }, { num: 'R-2' }], g).num, 'R-9');
  assert.equal(nySala([{ num: 'R-2' }], null).num, 'R-2', 'engin skýring: eins og áður');
  assert.equal(nySala(null, g), null);
});

test('ástæðan er sótt og sýnd á báðum stöðum', () => {
  for (const s of [S368, S369]) assert.match(s, /from\('v_gleymt_ad_rukka_uttekt'\)\.select\('[^']*,ekki_rukkun'\)/);
  assert.match(S368, /esc\(x\.ekki_rukkun\)/);
  assert.match(S369, /Telst ekki rukkun: ' \+ m\.gleymt\.ekki_rukkun/);
});

test('falin lína á borðinu er ekki kröfumál, og bilun í þeim lestri er sögð', () => {
  assert.match(S369, /filter\(g => !faldar\.has\('gleymt:uttekt:fyr:' \+ g\.fyrirtaeki_id \+ ':' \+ AR\(\)\)\)/);
  assert.match(S369, /\['faldar úttektir', rf\]/);
  assert.match(S368, /'gleymt:uttekt:fyr:' \+ x\.fyrirtaeki_id \+ ':' \+ AR/, 'sami lykill og borðið felur undir');
});

test('grunnreglan: hlutakredit, kortasala og ólesin sala halda sér sem rukkun', () => {
  assert.match(SQL, /k\.upph >= \(s\.samtals - 2\)/, 'aðeins full kreditfærsla fellir reikning');
  assert.match(SQL, /COALESCE\(s\.greitt_med, 'reikningur'\) = 'reikningur'/, 'kortasala með fellda kröfu er greidd');
  assert.match(SQL, /jsonb_array_length\(s\.linur\) > 0/, 'sala án lína er ekki vörusala');
  const th = new RegExp(SQL.match(/!~\* '([^']+)'/)[1], 'i');
  for (const l of ['CO₂ 5 kg. yfirferd', 'Hleðsla · Duft 6 kg.', 'Skýrslugerð', 'Yfirferð Brunaslanga']) assert.ok(th.test(l), l);
  for (const l of ['Duft 6 kg. ABC Slökkvitæki', 'Eldvarnateppi 1,2m x 1,2m', 'Slanga fyrir 5 kg. Kolsýrutæki']) assert.ok(!th.test(l), l);
});
