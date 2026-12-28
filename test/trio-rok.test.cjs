// Tríó-rökfræðin (netlify/functions/_trio-rok.cjs): tækjalína eða fylgihlutur, og hvaða reikningstala gildir. Keyrsla:
//   node --test test/trio-rok.test.cjs
//
// AF HVERJU (16.12.2026, K6): mælirinn las aðeins nýjasta reikninginn (tvær heimsóknir sama ár litu út sem misræmi)
// og taldi brunaslöngu-stút og slöngu fyrir slökkvitæki sem tæki.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../netlify/functions/_trio-rok.cjs');

test('tækjalínur teljast, fylgihlutir og gjöld ekki', () => {
  assert.equal(R.taekiAfLinu('Yfirferð · Yfirferð Brunaslanga'), 'brunaslongur');
  assert.equal(R.taekiAfLinu('Nýtt · Flúorlaust léttvatnstæki 6L'), 'lettvatn');
  assert.equal(R.taekiAfLinu('Hleðsla · Duft 6 kg. ABC hleðsla'), 'duft');
  assert.equal(R.taekiAfLinu('Yfirferð · CO₂ 2 kg. yfirferð'), 'co2');
  assert.equal(R.taekiAfLinu('Reykskynjari 2'), 'reykskynjarar');
  for (const l of ['Brunaslöngustútur 1"', 'Úðastútur brunaslanga 19 m.m.', 'Nýr stútur á brunaslöngu', 'Slanga fyrir 5 kg. Kolsýrutæki',
    'Slanga fyrir Duft / Léttvatn', 'Yfirferð inntaks og slöngutengja', 'V-merki Brunaslanga 15x15', 'Miði Brunaslönguhjól leiðb.miði',
    'CO₂ byrjunargjald', 'CO2 100 gr. áfylling', 'O-hringur duft', 'Ónýtt · Léttvatnstæki 6L. yfirferð — útskurðað ónýtt', 'Akstur', 'Skýrslugerð']) {
    assert.equal(R.taekiAfLinu(l), null, l);
  }
});

const sala = (id, dags, linur, x) => Object.assign({ id, customer_id: 1, created_at: dags + 'T10:00:00Z', status: 'final',
  linur: linur.map(([qty, desc]) => ({ qty, desc })) }, x);
const listi = (...s) => R.solurPerStad(s.sort((a, b) => b.created_at.localeCompare(a.created_at))).get('1');

test('tvær heimsóknir sama ár: summan gildir aðeins þegar hún stemmir við prófílinn', () => {
  const L = listi(sala(1, '2026-06-29', [[15, 'CO₂ 2 kg. yfirferð'], [10, 'Léttvatnstæki 6L. yfirferð']]),
    sala(2, '2026-09-09', [[28, 'Yfirferð Brunaslanga'], [17, 'Léttvatn 6 kg. AB'], [3, 'Úðastútur brunaslanga']]));
  assert.deepEqual(R.reikningstala(L, 70), { n: 70, dags: '2026-09-09', fjoldi: 2 });
  assert.deepEqual(R.reikningstala(L, 45), { n: 45, dags: '2026-09-09', fjoldi: 1 }, 'nýjasti stemmir → engin summa');
  assert.deepEqual(R.reikningstala(L, 60), { n: 45, dags: '2026-09-09', fjoldi: 1 }, 'hvorugt stemmir → nýjasti');
});

test('kredit, kreditfært, drög, ógilt og búðarsala eru ekki reikningur; viðbót er aldrei nýjust', () => {
  const L = listi(sala(1, '2026-03-01', [[5, 'Duft 6 kg']]),
    sala(2, '2026-04-01', [[9, 'Duft 6 kg']]), sala(3, '2026-04-02', [[9, 'Duft 6 kg']], { is_credit: true, credit_of: 2 }),
    sala(4, '2026-05-01', [[2, 'Duft 6 kg']], { vidskiptategund: 'bud' }),
    sala(5, '2026-05-02', [[2, 'Duft 6 kg']], { status: 'drog' }),
    sala(6, '2026-05-03', [[2, 'Duft 6 kg']], { status: 'void' }),
    sala(7, '2026-06-01', [[1, 'Reykskynjari']], { krafa_note: 'Viðbótarúttekt við R-000001' }));
  assert.deepEqual(R.reikningstala(L, 5), { n: 5, dags: '2026-03-01', fjoldi: 1 });
  assert.deepEqual(R.reikningstala(L, 6), { n: 6, dags: '2026-03-01', fjoldi: 2 });
  assert.equal(R.reikningstala(undefined, 3), null);
});

test('hlutakredit dregur aðeins kreditfærðu tækin frá; fullt kredit fellir söluna', () => {
  const L = listi(sala(1, '2026-04-01', [[1, 'Duft 6 kg'], [1, 'Léttvatnstæki 6L'], [3, 'CO₂ 5 kg']], { samtals: 29000 }),
    sala(2, '2026-04-02', [[-1, 'Duft 6 kg'], [-1, 'Léttvatnstæki 6L']], { is_credit: true, credit_of: 1, samtals: -16000 }));
  assert.deepEqual(R.reikningstala(L, 3), { n: 3, dags: '2026-04-01', fjoldi: 1 });
  assert.equal(listi(sala(1, '2026-04-01', [[2, 'Duft 6 kg']], { samtals: 5000 }),
    sala(2, '2026-04-02', [[-2, 'Duft 6 kg']], { is_credit: true, credit_of: 1, samtals: -5000 })), undefined);
});

test('minni sala eftir úttektina felur hana ekki; hæsti reikningur ársins gildir', () => {
  const L = listi(sala(1, '2026-08-30', [[19, 'Léttvatnstæki 6L. yfirferð']]), sala(2, '2026-10-05', [[1, 'Duft 6 kg']]));
  assert.deepEqual(R.reikningstala(L, 19), { n: 19, dags: '2026-08-30', fjoldi: 1 });
  assert.deepEqual(R.reikningstala(L, 18), { n: 1, dags: '2026-10-05', fjoldi: 1 }, 'stemmir ekki → nýjasti, ekki falið');
  const eldra = listi(sala(1, '2025-08-30', [[19, 'Léttvatnstæki 6L. yfirferð']]), sala(2, '2026-10-05', [[1, 'Duft 6 kg']]));
  assert.equal(R.reikningstala(eldra, 19).n, 1, 'reikningur fyrra árs gildir ekki');
});

test('reykskynjarar sem eru taldir í skýrslu en ekki rukkaðir eru ekki frávik', () => {
  assert.equal(R.reikningurStemmir(10, 4, 6), true);
  assert.equal(R.reikningurStemmir(10, 10, 6), true);
  assert.equal(R.reikningurStemmir(10, 5, 6), false);
  assert.equal(R.reikningurStemmir(10, 4, 0), false);
  assert.equal(R.reikningurStemmir(null, 4, 6), false);
});

test('dæmt ónýtt tæki er ekki lengur í notkun', () => {
  assert.deepEqual(R.UR_NOTKUN, ['urelt', 'onytt']);
});
