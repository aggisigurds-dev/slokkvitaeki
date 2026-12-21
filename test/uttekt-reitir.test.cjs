// Próf: úttektarskýrsla og -reikningur fá ALLTAF vegna-línu með mánuði og ári skýrslunnar, rétt stafsett heiti, Hákon sem sjálfgefinn
// skoðunarmann og Agnar á „Fyrir hönd" — og viðvörun þegar reitirnir eru tómir (Agnar 17.12.2026, Geysir R-001658 og Pallett R-001659).
// Keyrsla: node --test test/uttekt-reitir.test.cjs. Gögnin eru tilbúin; ekkert fer á netið.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const les = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

// ── 129: mánaðarheiti án broddstafa ──────────────────────────────────────────────────────
const k129 = les('js/patches/129-company-total-cost.js');
const brot = k129.slice(k129.indexOf("const MAN_STUTT = ["), k129.indexOf('const _manadarheiti = heiti =>') + 140);
const kassi = {};
vm.runInNewContext(brot.slice(0, brot.indexOf('\n', brot.indexOf('const _manadarheiti')) ) + '\nthis.nr = _manNr; this.heiti = _manadarheiti;', kassi);

test('„mai“ skilst sem maí og skrifast rétt (Pallett: „í mai 2026“)', () => {
  assert.strictEqual(kassi.heiti('mai'), 'maí');
  assert.strictEqual(kassi.heiti('Maí'), 'maí');
  assert.strictEqual(kassi.heiti(' MAÍ '), 'maí');
  assert.strictEqual(kassi.heiti('jun'), 'júní');
  assert.strictEqual(kassi.heiti('Júlí'), 'júlí');
  assert.strictEqual(kassi.heiti('des'), 'desember');
  assert.strictEqual(kassi.heiti('mars'), 'mars');
  assert.strictEqual(kassi.heiti('xyz'), '');
  assert.strictEqual(kassi.heiti(''), '');
  assert.strictEqual(kassi.nr('mai'), 4); assert.strictEqual(kassi.nr('mars'), 2); assert.strictEqual(kassi.nr('apr'), 3);
});

// ── 165: vegna-línan ─────────────────────────────────────────────────────────────────────
const k165 = les('js/patches/165-visit-workflow.js');
const fn = k165.slice(k165.indexOf('const _MAN_LAG = ['), k165.indexOf('  function visitInvoiceOpts'));
// 21.12.2026: manudurUrDags er sótt úr 129 sjálfu (ekki afrit) — sama fall og appið notar.
const dagsBrot = k129.slice(k129.indexOf('function _manudurUrDags'), k129.indexOf('window.SlokkVisitDate = {'));
const kassiDags = { MAN_HEITI: ['janúar', 'febrúar', 'mars', 'apríl', 'maí', 'júní', 'júlí', 'ágúst', 'september', 'október', 'nóvember', 'desember'] };
vm.runInNewContext('const MAN_HEITI = this.MAN_HEITI;\n' + dagsBrot + '\nthis.f = _manudurUrDags;', kassiDags);
const kassi165 = { window: { SlokkVisitDate: { manadarheiti: (h) => kassi.heiti(h), manudurUrDags: (d) => kassiDags.f(d) } }, todayIso: () => '2026-12-19' };
vm.runInNewContext(fn + '\nthis.vegna = vegnaSkodunar;', kassi165);
const vegna = (vd, idag) => kassi165.vegna(vd, idag);

test('vegna-línan er ALLTAF „ársskoðunar á slökkvitækjum í <mánuður> <ár>“ úr skýrslunni, ekki reikningsdeginum', () => {
  assert.strictEqual(vegna({ manudur: 'Júlí', year: 2026 }, '2026-12-19'), 'ársskoðunar á slökkvitækjum í júlí 2026');
  assert.strictEqual(vegna({ manudur: 'mai', year: 2026 }, '2026-12-19'), 'ársskoðunar á slökkvitækjum í maí 2026');
  assert.strictEqual(vegna({ manudur: 'Maí', year: 2025 }, '2026-12-19'), 'ársskoðunar á slökkvitækjum í maí 2025', 'árið kemur úr skýrslunni');
});
test('vegna-lína án vals eða með óskiljanlegum mánuði: mánuðurinn sem er núna, aldrei tóm lína og aldrei rangt skrifuð', () => {
  assert.strictEqual(vegna(null, '2026-12-19'), 'ársskoðunar á slökkvitækjum í desember 2026');
  assert.strictEqual(vegna({ manudur: 'xyz', year: 0 }, '2026-03-02'), 'ársskoðunar á slökkvitækjum í mars 2026');
});
test('eigin „Texti á reikning“ ræður (án forskeytisins „Vegna“ — prentarinn bætir því við)', () => {
  assert.strictEqual(vegna({ manudur: 'Júlí', year: 2026, invoice_text: 'Vegna viðbótarskoðunar á 3 tækjum' }, '2026-12-19'), 'viðbótarskoðunar á 3 tækjum');
});
test('165: söluröðin ber vegna-línuna, sjálfgefinn skoðunarmaður er Hákon og viðvaranir um tóma reiti eru til', () => {
  assert.match(k165, /athugasemdir: \(\(\) => \{[^\n]*vegnaSkodunar\(vd, today\)/, 'athugasemdir fær vegna-línuna');
  assert.match(k165, /vegnaRaw: 'Vegna ' \+ vegnaSkodunar\(vd, today\)/, 'forskoðunin sýnir sömu línu og er geymd');
  assert.match(k165, /const starfsmadur = visit\.skodunaradili \|\| \(\(window\.UttektUndirritun && UttektUndirritun\.skodunaradili\) \|\| 'Hákon'\)/);
  assert.ok(!/visit\.skodunaradili \|\| 'Kassi'/.test(k165), 'Kassi er ekki lengur sjálfgefinn skoðunarmaður');
  assert.match(k165, /Úttektartexta \(„Annað“\) vantar/); assert.match(k165, /„Fyrir hönd“ \(undirritun\) vantar/); assert.match(k165, /Skoðunaraðila vantar/);
});

// ── 168/129: skýrslan ────────────────────────────────────────────────────────────────────
test('168: sjálfgefinn skoðunarmaður er Hákon og „Fyrir hönd“ er Agnar; mánuður í gegnum manadarheiti; viðvörun þegar reitir eru tómir', () => {
  const k = les('js/patches/168-company-inspection-report.js');
  assert.match(k, /SKODUNARADILI_SJALFGEFINN = 'Hákon'/);
  assert.match(k, /UNDIRRITENDUR = \['Agnar Sigurðsson'/);
  assert.match(k, /if \(!undirritun\) undirritun = UNDIRRITENDUR\[0\]/);
  assert.match(k, /_canonMan\(vd\.manudur\)/, 'framkvæmdarmánuðurinn er leiðréttur');
  assert.match(k, /uttektarskyrsla_reitir_tomir/); assert.match(k, /úttektartexta \(„Annað“\)/);
  assert.ok(!/_cirSaveBtn\.disabled = true;[^\n]*\n[^]*?_vantar\.length\) \{[^]*?return;/.test(k.slice(k.indexOf('_vantar = []'), k.indexOf('_vantar = []') + 900)), 'viðvörunin læsir ekki vistun');
});
test('129: skýrsluhnappurinn varar við tómum úttektartexta og undirritun (aldrei læsing)', () => {
  assert.match(k129, /Úttektartexta \(„Annað“\) vantar/); assert.match(k129, /„Fyrir hönd“ \(undirritun\) vantar/);
  assert.match(k129, /manadarheiti: _manadarheiti/);
});


// ── 21.12.2026 (Stakkholt): reikningurinn er ALLTAF dagsettur í dag; mánuður verksins stendur í „vegna“-línunni ─────────────────
test('manudurUrDags: full dagsetning gefur mánuð og ár; frjáls texti án dagsetningar gefur null', () => {
  const f = (d) => { const r = kassiDags.f(d); return r && [r.manudur, r.ar]; };
  assert.deepStrictEqual(f('22/07/2026'), ['júlí', 2026]);
  assert.deepStrictEqual(f('22.7.2026'), ['júlí', 2026]);
  assert.deepStrictEqual(f('2026-07-22'), ['júlí', 2026]);
  assert.deepStrictEqual(f('Skoðað 3-8-2026 kl 14'), ['ágúst', 2026]);
  assert.strictEqual(f('kl 1400'), null);
  assert.strictEqual(f(''), null);
  assert.strictEqual(f('31/13/2026'), null, 'mánuður 13 er ekki til');
  assert.strictEqual(f('22/07/1999'), null, 'ár utan 20xx er ekki dagsetning þessa kerfis');
});
test('vegna-lína: enginn mánuður valinn en skoðunardagur sleginn inn → mánuður og ár dagsins (ekki mánuðurinn núna)', () => {
  assert.strictEqual(vegna({ manudur: '', dags: '22/07/2026', year: 2026 }, '2026-12-21'), 'ársskoðunar á slökkvitækjum í júlí 2026');
  assert.strictEqual(vegna({ manudur: '', dags: '22/07/2025', year: 2026 }, '2026-12-21'), 'ársskoðunar á slökkvitækjum í júlí 2025', 'árið kemur úr dagsetningunni');
  assert.strictEqual(vegna({ manudur: 'Ágúst', dags: '22/07/2026', year: 2026 }, '2026-12-21'), 'ársskoðunar á slökkvitækjum í ágúst 2026', 'valinn mánuður gengur framar dagsetningunni');
  assert.strictEqual(vegna({ manudur: '', dags: 'kl 1400', year: 2026 }, '2026-12-21'), 'ársskoðunar á slökkvitækjum í desember 2026', 'dagsetning sem skilst ekki → mánuðurinn núna');
});
test('165: dagsetning reiknings er ALLTAF í dag — skoðunardagurinn úr „Dags.“ fer aldrei í dateStr (Stakkholt, 22/07/2026)', () => {
  const upphaf = k165.indexOf('  function visitInvoiceOpts');
  const fall = k165.slice(upphaf, k165.indexOf('\n  }\n', upphaf) + 5);
  assert.ok(fall.includes('vegnaRaw'), 'vegna-línan fylgir enn');
  assert.ok(!/dateStr/.test(fall), 'visitInvoiceOpts setur ekki dateStr');
  assert.ok(!/vd\.dags/.test(fall), 'og les ekki vd.dags');
  const k = { window: { SlokkVisitDate: { manadarheiti: (h) => kassi.heiti(h), manudurUrDags: (d) => kassiDags.f(d) } }, todayIso: () => '2026-12-21' };
  vm.runInNewContext(k165.slice(k165.indexOf('const _MAN_LAG = ['), k165.indexOf('  function esc(s)')) + '\nthis.o = visitInvoiceOpts;', k);
  const o = k.o({ manudur: '', dags: '22/07/2026', year: 2026 }, '2026-12-21');
  assert.strictEqual(o.dateStr, undefined, 'engin dateStr → prentarinn notar daginn í dag');
  assert.strictEqual(o.vegnaRaw, 'Vegna ársskoðunar á slökkvitækjum í júlí 2026');
});
test('168: skýrslan fær mánuð og ár skoðunardagsins þegar enginn mánuður er valinn — sama og „vegna“-línan', () => {
  const k = les('js/patches/168-company-inspection-report.js');
  assert.match(k, /const _dagsMan = \(vd && !vd\.manudur && vd\.dags[^\n]*manudurUrDags\(vd\.dags\)/);
  assert.match(k, /\(_dagsMan \? _canonMan\(_dagsMan\.manudur\) : MONTHS_IS\[now\.getMonth\(\)\]\)/);
  assert.match(k, /\(_dagsMan \? _dagsMan\.ar : /);
});
