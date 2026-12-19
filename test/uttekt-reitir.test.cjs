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
const kassi165 = { window: { SlokkVisitDate: { manadarheiti: (h) => kassi.heiti(h) } }, todayIso: () => '2026-12-19' };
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
