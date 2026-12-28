'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const les = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const w = { console, confirm: () => true }; w.window = w; vm.createContext(w); vm.runInContext(les('js/patches/595-brunakerfi-sjalfvirkt.js'), w); const S = w.BrunakerfiSjalf;
const rod = (label, iLagi = 0, o = {}) => ({ label, iLagi, ekki: 0, vantar: 0, nytt: 0, ...o });
const drog = o => ({ meta: { dags: '2026-12-18' }, customer: { heimili: 'Prufugata 4-6, 101 Reykjavík' }, bunadur: ['Stjórnstöð', 'Reykskynjarar', 'Handboðar', 'Bjöllur / Sírenur'].map(l => rod(l)), stod: { checks: [] }, hljod: [], raf: { pct: '100', ending: '12' }, aths: [], ...o });
const h = (fj, ar = 2026) => ({ ar, fj }), r = (d, l) => d.bunadur.find(x => x.label === l);
test('hökin fylla tóma línu, fylgja upp og niður og telja bilað með', () => {
  const d = drog(); assert.equal(S.beita(d, h({ ors: 5 })), true); assert.equal(r(d, 'Reykskynjarar').iLagi, 5); assert.equal(S.beita(d, h({ ors: 5 })), false);
  r(d, 'Reykskynjarar').ekki = 1; S.beita(d, h({ ors: 8 })); assert.equal(r(d, 'Reykskynjarar').iLagi, 7);
  r(d, 'Reykskynjarar').iLagi--; r(d, 'Reykskynjarar').ekki++; S.beita(d, h({ ors: 9 })); assert.equal(r(d, 'Reykskynjarar').iLagi, 7);
  S.beita(d, h({})); assert.equal(r(d, 'Reykskynjarar').iLagi, 0);
});
test('handslegin tala stendur, og „Nota“ setur hökin inn', () => {
  const d = drog(); r(d, 'Reykskynjarar').iLagi = 438; S.beita(d, h({ ors: 347 })); const x = r(d, 'Reykskynjarar'); assert.equal(x.iLagi, 438); assert.match(S.merki(x, 1), /347 hökuð á teikningu/);
  S.nota(x); assert.equal(x.iLagi, 347); assert.match(S.merki(x, 1), /fylgir teikningunni/); x.iLagi = 350; S.beita(d, h({ ors: 348 })); assert.equal(x.iLagi, 350);
});
test('hök annars árs fara ekki inn, falin lína ósnert, ný lína aðeins ef eitthvað er hakað', () => {
  const d = drog(); assert.equal(S.beita(d, h({ ors: 5 }, 2025)), false); r(d, 'Handboðar').hidden = true; S.beita(d, h({ hb: 3, seg: 2 })); assert.equal(r(d, 'Handboðar').iLagi, 0);
  assert.equal(d.bunadur.find(x => x.key === 'c_skodun_a_segullaesingu').iLagi, 2); assert.equal(r(d, 'Reyklokur'), undefined);
});
test('textinn segir aðeins það sem er skráð', () => {
  assert.equal(S.texti(drog()), ''); const d = drog({ hljod: [{ label: 'Hljóðst. í svefnherbergi', db: '73', st: 'ok' }, { label: 'Mesti umhverfishávaði', db: '', st: 'ok' }], reyklosun: 'ok' });
  r(d, 'Stjórnstöð').iLagi = 2; r(d, 'Reykskynjarar').iLagi = 21; r(d, 'Handboðar').iLagi = 11; d.stod.checks = [{ label: 'Spenna: 24V', st: 'ok' }, { label: 'Brunaboð frá öllum rásum', st: 'ok' }, { label: 'Lampaprófun', st: '' }];
  const t = S.texti(d); assert.match(t, /, Prufugata 4-6, fór fram 18\. desember 2026\. Skoðaður búnaður: 2 stjórnstöðvar, 21 reykskynjari og 11 handboðar\./); assert.match(t, /svefnherbergi 73 dB/); assert.match(t, /öllum rásum/); assert.match(t, /Engin frávik/);
  assert.doesNotMatch(t, /lampa|rafhlað|rýmd|uppfyllir|prófaðir|bjöllur/i);
});
test('frávik: hvorki „engin frávik“ með biluðu, athugasemd né föllnu prófi', () => {
  const g = f => { const d = drog(); r(d, 'Reykskynjarar').iLagi = 4; d.stod.checks = [{ label: 'Lampaprófun', st: 'ok' }]; f(d); return S.texti(d); };
  assert.match(g(() => {}), /Engin frávik/); assert.match(g(d => { r(d, 'Reykskynjarar').ekki = 1; }), /Ekki í lagi: 1 reykskynjari\./);
  [d => { r(d, 'Reykskynjarar').ekki = 1; }, d => { r(d, 'Handboðar').vantar = 1; }, d => { d.abend = 'x'; }, d => { d.stod.checks[0].st = 'fail'; }, d => { d.reyklosun = 'fail'; }, d => { d.hljod = [{ label: 'a', db: '', st: 'fail' }]; }].forEach(f => assert.doesNotMatch(g(f), /Engin frávik/));
});
test('textinn fylgir þar til honum er breytt eða hann tæmdur', () => {
  const d = drog(); r(d, 'Reykskynjarar').iLagi = 4; assert.equal(S.fylgja(d), true); r(d, 'Reykskynjarar').iLagi = 6; assert.equal(S.fylgja(d), true); assert.match(d.samantekt, /6 reykskynjarar/);
  d.samantekt += ' Viðbót.'; assert.equal(S.fylgja(d), false); d.samantekt = ''; assert.equal(S.fylgja(d), false); const e = drog({ samantekt: 'Mitt' }); r(e, 'Handboðar').iLagi = 1; assert.equal(S.fylgja(e), false); assert.equal(e.samantekt, 'Mitt');
});
test('viðmið HMS er ábending til starfsmanns, ekki texti á skýrslu', () => { const d = drog({ hljod: [{ label: 'Minnsti hljóðst. bjöllu í húsi', db: '62' }, { label: 'Hljóðst. í svefnherbergi', db: '75' }] }); assert.equal(S.undirVidmidi(d).length, 1); r(d, 'Handboðar').iLagi = 1; assert.doesNotMatch(S.texti(d), /HMS|viðmið/); });
test('lokin skýrsla er varin og reikningstexti fer aðeins inn með takka', () => {
  const a = les('js/patches/273-brunakerfi-skyrsla.js'), b = les('js/patches/274-brunakerfi-fyrirtaeki.js'), c = les('js/patches/553-kerfisskodun-app.js');
  assert.match(a, /s\.status === 'final' \|\| !window\.BrunakerfiSjalf/); assert.match(a, /S\.status === 'final' \|\| !window\.BrunakerfiSjalf/); assert.match(b, /rep\.status === 'final' \|\| !window\.BrunakerfiSjalf/); assert.match(c, /state\.row\.status === 'final'\) \|\| !window\.BrunakerfiSjalf/);
  assert.equal((a + b + c).split('reikningstexti(').length, 2); assert.equal(S.reikningstexti(drog()), 'ársskoðunar brunaviðvörunarkerfis í desember 2026');
});
test('haka-takkinn er á öllum fjórum stöðunum sem brunakerfi er skoðað', () => { ['273-brunakerfi-skyrsla', '274-brunakerfi-fyrirtaeki', '553-kerfisskodun-app', '219-bilstjori'].forEach(f => assert.match(les('js/patches/' + f + '.js'), /BrunakerfiTeikn\.takki\(/, f)); });
