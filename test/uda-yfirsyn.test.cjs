// Próf á vinnuumhverfi vatnsúðakerfa (29.11.2026): 539 vinnuform → skýrsluröð, 540 yfirsýn, dagskrártegund. Keyrsla:
//   node --test test/uda-yfirsyn.test.cjs
//
// AF HVERJU: Agnar 29.11.2026: „það þarf eitthvað vinnuumhverfi í kringum þetta … 4× ári". Það sem má aldrei bila:
//   1. tímabil sem lauk ÁÐUR en kerfið kom í þjónustu er „fyrir þjónustu" — hvorki rautt né talið; líðandi tímabil er „á dagskrá";
//   2. liðið óskoðað tímabil gerir kerfið RAUTT og það raðast fyrst í yfirsýninni;
//   3. skoðun MEÐ degi verður að skýrsluröð með doc_type 'vatnsudakerfi', ár + skodun_ar_man af deginum, source 'app', found_by
//      'vinnuform-539' og k í skyrsla_vidbot (lykillinn sem finnur röðina aftur); skoðun ÁN dags verður ekki að röð;
//   4. prófíllinn (stada) og yfirsýnin (radir) lesa SAMA fall (yfirlit) — sama kerfi gefur sömu stöðu á báðum stöðum;
//   5. 'Úðakerfisskoðun' er til í öllum þremur tegundalistum dagskrár (303, 368, 420) með sama heiti.
// Patcharnir eru keyrðir eins og þeir fara í loftið, með lágmarks-gervi fyrir window/document. Öll gögn tilbúin (repóið er opið).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const les = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const SRC539 = les('js/patches/539-vatnsudakerfi-vinnuform.js');
const SRC540 = les('js/patches/540-uda-yfirsyn.js');

// Lágmarks-vafri: patcharnir skrá hlustara og leita að hýslum sem eru ekki til — allt fellur hljóðlega
function vafri() {
  const noop = () => {};
  const el = () => ({ id: '', textContent: '', innerHTML: '', style: {}, dataset: {}, appendChild: noop, insertBefore: noop, addEventListener: noop, setAttribute: noop, querySelector: () => null, querySelectorAll: () => [], remove: noop, contains: () => false, firstChild: null, parentNode: null, offsetParent: null });
  const document = { readyState: 'complete', addEventListener: noop, dispatchEvent: noop, getElementById: () => null, createElement: el, head: el(), documentElement: el(), body: el(), activeElement: null };
  const w = { document, console, setTimeout: () => 0, setInterval: () => 0, clearTimeout: noop, Date, Math, JSON, Object, Array, String, Number, RegExp, Map, Set, WeakSet, Promise, parseInt, parseFloat, isFinite, Error, CustomEvent: function () {}, MutationObserver: function () { this.observe = noop; } };
  w.window = w;
  vm.createContext(w);
  vm.runInContext(SRC539, w, { filename: '539.js' });
  vm.runInContext(SRC540, w, { filename: '540.js' });
  assert.ok(w.UdaVinnuform && w.UdaYfirlit, 'patcharnir skráðu sig');
  return w;
}
const W = vafri();
const UV = W.UdaVinnuform, UY = W.UdaYfirlit;
// Fylki/hlutir úr vm-samhenginu eiga aðra frumgerð en prófið — deepStrictEqual ber saman frumgerðir, svo gildin eru flött fyrst
const P = (x) => JSON.parse(JSON.stringify(x));

const rod = (fid, uppfaert, adili = 'okkar') => ({ fyrirtaeki_id: fid, kerfi: 'vatnsudakerfi', til_stadar: 'ja', thjonustuadili: adili, athugasemd: '', uppfaert });
const CO = { 1: { nafn: 'Prófstaður A', heimilisfang: 'Prófgata 1' }, 2: { nafn: 'Prófstaður B', heimilisfang: 'Prófgata 2' }, 3: { nafn: 'Prófstaður C', heimilisfang: '' } };

test('1 · kerfi sem kom í þjónustu 28.11.2026: 1.–3. ársfj. „fyrir þjónustu", 4. ársfj. „á dagskrá", staðan gul og næst = 4. ársfj.', () => {
  const vf = UV.vfUr({ tidni: 4, fra: '2026-11-28' }, null);
  const y = UV.yfirlit(vf, 2026, '2026-11-29');
  assert.deepEqual(P(y.tbs.map((t) => t.st)), ['fyrir', 'fyrir', 'fyrir', 'nuna']);
  assert.equal(y.st, 'y'); assert.equal(y.naest.k, '2026-Q4'); assert.equal(y.n, 0); assert.equal(y.telja, 1);
});

test('1b · fra úr stadur_kerfi.uppfaert þegar stillingarnar eiga ekkert — og skoðun með degi gerir tímabilið „skoðað"', () => {
  const vf = UV.vfUr({ skodanir: { '2026-Q4': { dags: '2026-11-15', madur: 'P', doc_id: 77 } } }, { uppfaert: '2026-11-28T13:23:04+00:00' });
  assert.equal(vf.fra, '2026-11-28'); assert.equal(vf.tidni, 4);
  const y = UV.yfirlit(vf, 2026, '2026-11-29');
  assert.deepEqual(P(y.tbs.map((t) => t.st)), ['fyrir', 'fyrir', 'fyrir', 'skodad']);
  assert.equal(y.st, 'g'); assert.equal(y.n, 1); assert.equal(y.sidast, '2026-11-15'); assert.equal(y.tbs[3].doc_id, 77);
  assert.equal(y.naest.k, '2027-Q1', 'allt skoðað → næst er fyrsta tímabil næsta árs');
});

test('2 · kerfi í þjónustu frá ársbyrjun án skoðana: 1.–3. ársfj. liðnir óskoðaðir → RAUTT, næst = 1. ársfj. (elsta liðna)', () => {
  const y = UV.yfirlit(UV.vfUr({ fra: '2026-01-01' }, null), 2026, '2026-11-29');
  assert.deepEqual(P(y.tbs.map((t) => t.st)), ['lidid', 'lidid', 'lidid', 'nuna']);
  assert.equal(y.st, 'r'); assert.equal(y.naest.k, '2026-Q1'); assert.equal(y.telja, 4);
});

test('2b · yfirsýnin raðar rauðu fyrst, svo gulu, svo grænu; annar þjónustuaðili fer í „önnur"; tómt/ekki til staðar sleppt', () => {
  const blob = { 1: { fra: '2026-11-28' }, 2: { fra: '2026-01-01' }, 3: { fra: '2026-01-01', skodanir: { '2026-Q1': { dags: '2026-02-01' }, '2026-Q2': { dags: '2026-05-01' }, '2026-Q3': { dags: '2026-08-01' }, '2026-Q4': { dags: '2026-11-01' } } } };
  const g = UY.radir([rod(1, '2026-11-28T13:23:04Z'), rod(2, '2026-01-01T00:00:00Z'), rod(3, '2026-01-01T00:00:00Z'), rod(9, '2026-01-01T00:00:00Z', 'Annar aðili ehf.'),
    { fyrirtaeki_id: 8, kerfi: 'vatnsudakerfi', til_stadar: 'ovitad', thjonustuadili: null }, null], blob, CO, 2026, '2026-11-29');
  assert.deepEqual(P(g.okkar.map((r) => [r.fid, r.st])), [[2, 'r'], [1, 'y'], [3, 'g']]);
  assert.equal(g.okkar[0].nafn, 'Prófstaður B'); assert.equal(g.okkar[1].heimilisfang, 'Prófgata 1');
  assert.equal(g.okkar[2].n, 4); assert.equal(g.okkar[2].naest.k, '2027-Q1');
  assert.deepEqual(P(g.onnur.map((o) => [o.fid, o.adili])), [[9, 'Annar aðili ehf.']]);
  assert.equal(JSON.stringify(g).indexOf('"fid":8'), -1, 'ovitad-kerfi kemur hvergi fram');
});

test('2c · „okkar — í vinnslu" telst okkar (sama regla og 539/500) og merkist í vinnslu', () => {
  const g = UY.radir([rod(1, '2026-11-27T18:19:02Z', 'okkar — í vinnslu')], {}, CO, 2026, '2026-11-29');
  assert.equal(g.okkar.length, 1); assert.equal(g.okkar[0].vinnsla, true); assert.equal(g.okkar[0].fra, '2026-11-27');
});

test('3 · skjalRod: skoðun með degi → skýrsluröð; án dags → null', () => {
  const co = { id: 1, nafn: 'Prófstaður A', customer_base_id: 55 };
  const vf = UV.vfUr({ tidni: 4, einingar: 120, fra: '2026-11-28' }, null);
  const atridi = {}; UV.ATRIDI.forEach((a, i) => { atridi[a[0]] = i < 7 ? 'ok' : (i === 7 ? 'ath' : ''); });
  const r = UV.skjalRod(1, co, vf, '2026-Q4', { dags: '2026-11-15', madur: 'Prófari', atridi, nota: 'allt í lagi' });
  assert.equal(r.doc_type, 'vatnsudakerfi'); assert.equal(r.year, 2026); assert.equal(r.doc_date, '2026-11-15'); assert.equal(r.skodun_ar_man, '2026-11');
  assert.equal(r.source, 'app'); assert.equal(r.found_by, 'vinnuform-539'); assert.equal(r.is_duplicate, false);
  assert.equal(r.fyrirtaeki_id, 1); assert.equal(r.customer_base_id, 55); assert.equal(r.customer_name, 'Prófstaður A');
  assert.equal(r.skyrsla_vidbot.k, '2026-Q4'); assert.equal(r.skyrsla_vidbot.einingar, 120); assert.equal(r.skyrsla_vidbot.atridi.stutar, 'ok');
  assert.match(r.notes, /^Úðakerfisskoðun · 4\. ársfjórðungur 2026 · 7\/9 í lagi · 1 með athugasemd · skoðunarmaður Prófari$/);
  assert.equal(UV.skjalRod(1, co, vf, '2026-Q4', { dags: '', madur: 'Prófari', atridi }), null, 'undirbúningur án dags er engin skýrsla');
  assert.equal(UV.skjalRod(1, null, vf, '2026-Q4', { dags: '2026-11-15' }).customer_base_id, null, 'félag óþekkt → base null, röðin verður samt til');
  assert.equal(UV.skjalRod(1, co, vf, '2026-Q4', { dags: '2027-01-05' }).year, 2027, 'árið kemur af skoðunardeginum');
});

test('3b · 539 finnur röðina á found_by + k (ekki aðeins geymdu doc_id), eyðir aðeins eigin röðum, og vistar skoðunina þótt röðin bregðist', () => {
  assert.match(SRC539, /\.eq\('doc_type', KERFI\)\.eq\('found_by', FOUND_BY\)\.eq\('skyrsla_vidbot->>k', k\)/);
  assert.equal((SRC539.match(/from\('customer_documents'\)\.delete\(\)\.in\('id', ids(?:\.slice\(1\))?\)\.eq\('found_by', FOUND_BY\)/g) || []).length, 2, 'bæði eyðingarköllin takmarkast við found_by okkar');
  assert.equal((SRC539.match(/from\('customer_documents'\)\.delete\(/g) || []).length, 2, 'engin önnur eyðing á customer_documents í 539');
  assert.match(SRC539, /try \{ const s = await samstillaSkjal\([^)]*\); sk\.doc_id = s \? s\.id : null; sk\.pdf = s \? s\.pdf : null;[^\n]*\}\s*catch \(e\) \{ skjalVilla = /, 'skýrsluvilla stoppar ekki vistun skoðunarinnar');
  assert.match(SRC539, /_festFra\.add\(fid\);\s*Promise\.resolve\(AS\(\)\.load\(\)\)/, 'fra er fest við fyrstu sýn — einu sinni, eftir ferskan lestur');
});

test('4 · stada (prófíll) og radir (yfirsýn) gefa sömu heildarstöðu og næsta tímabil fyrir sama kerfi', () => {
  // stada les úr skyndiminni 539 (_m) sem er ekki fyllt hér → berum saman í gegnum yfirlit, sem stada kallar á
  const vf = UV.vfUr({ fra: '2026-01-01', skodanir: { '2026-Q1': { dags: '2026-03-01' } } }, null);
  const y = UV.yfirlit(vf, 2026, '2026-11-29');
  const g = UY.radir([rod(1, '2026-01-01T00:00:00Z')], { 1: { fra: '2026-01-01', skodanir: { '2026-Q1': { dags: '2026-03-01' } } } }, CO, 2026, '2026-11-29');
  assert.equal(g.okkar[0].st, y.st); assert.equal(g.okkar[0].naest.k, y.naest.k); assert.equal(g.okkar[0].n, y.n);
  assert.equal(y.st, 'r'); assert.equal(y.naest.k, '2026-Q2');
  assert.match(SRC539, /const y = yfirlit\(g\.vf, new Date\(\)\.getFullYear\(\)\);/, 'stada les yfirlit — ekki eigin afrit');
});

test('5 · Úðakerfisskoðun er í 303, 368 og 420 með sama heiti; 540 notar það', () => {
  for (const p of ['js/patches/303-vikudagskra.js', 'js/patches/368-thjonustubord5.js', 'js/patches/420-stjornstod-samstilling.js']) {
    assert.match(les(p), /\['Úðakerfisskoðun',\s*'#[0-9a-f]{6}'\]/, p + ' þekkir tegundina');
  }
  assert.equal(UY.TEG_DAGSKRA, 'Úðakerfisskoðun');
  assert.match(SRC540, /Vikudagskra\.open\(d, \{ date: d, name: r\.nafn, type: TEG_DAGSKRA/, 'forfyllt nýtt verk — hlutur án id');
});

test('7 · rýni 29.11: ein ræma per hýsil, endurlestur aðeins á _t, Opna 💦 les stöðuna fyrst; 539 vistar þröngan patch og festir fra aðeins eftir ferskan lestur', () => {
  assert.match(SRC540, /const _strips = new Map\(\)/); assert.match(SRC540, /strimill\(hid\)/);
  assert.equal(/!_g \|\|/.test(SRC540), false, 'tómt _g má ekki kveikja endurlestur á hverju tikki');
  assert.match(SRC540, /if \(synilegt\) \{ if \(Date\.now\(\) - _t > 60000\) reload\(\); else teikna\(\); \}/);
  assert.match(SRC540, /async function opna\(fid\) \{[\s\S]{0,200}await uv\.lesa\(fid\)/);
  assert.match(SRC539, /AS\(\)\.save\(\{ \[KEY\]: \{ \[String\(fid\)\]: patch \} \}\)/, 'aðeins breyttir reitir fara í vistun');
  assert.equal(/AS\(\)\.save\(\{ \[KEY\]: \{ \[String\(fid\)\]: vf \} \}\)/.test(SRC539), false, 'allt vinnuformið fer aldrei í vistun');
  assert.match(SRC539, /Promise\.resolve\(AS\(\)\.load\(\)\)\.then\(\(\) => \{ if \(!blobAf\(fid\)\.fra\) return vista\(fid, \{\}\); \}\)/, 'fra fest aðeins eftir ferskan lestur af þjóni');
});

test('6 · 540 les stadur_kerfi aðeins með select (audit-flokkun) og skrifar hvorki í stadur_kerfi né customer_documents', () => {
  assert.equal((SRC540.match(/from\('stadur_kerfi'\)/g) || []).length, 1);
  assert.match(SRC540, /from\('stadur_kerfi'\)\.select\(/);
  assert.equal(/from\('stadur_kerfi'\)\.(insert|update|upsert|delete)/.test(SRC540), false);
  assert.equal(/from\('customer_documents'\)/.test(SRC540), false);
  assert.doesNotMatch(JSON.stringify(UY.radir([rod(1, '2026-01-01T00:00:00Z')], {}, CO, 2026, '2026-11-29')), /kennitala|\d{6}-?\d{4}|netfang|simi/i, 'raðirnar bera hvorki kennitölu né tengiliðaupplýsingar');
});

test('fyrsta skoðun færð í janúar 2027: 4. ársfj. 2026 er hvorki á dagskrá né liðinn eftir áramót, „í þjónustu frá" óbreytt', () => {
  const vf = UV.vfUr({ fra: '2026-12-15', fyrsta: '2027-01-01' }, rod(1, '2026-12-15'));
  assert.equal(vf.fra, '2026-12-15');
  const y = UV.yfirlit(vf, 2026, '2026-12-28');
  assert.deepEqual(P(y.tbs.map((t) => t.st)), ['fyrir', 'fyrir', 'fyrir', 'fyrir']); assert.equal(y.naest.k, '2027-Q1'); assert.equal(y.st, 'g');
  assert.equal(UV.yfirlit(vf, 2026, '2027-01-05').st, 'g');
  assert.deepEqual(P(UV.yfirlit(vf, 2027, '2027-01-05').tbs.map((t) => t.st)), ['nuna', 'framundan', 'framundan', 'framundan']);
});
