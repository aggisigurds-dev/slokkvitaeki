// Próf: ársspjald fyrirtækis (199-doc-year-grid) og reikningur sem parið þekkir en staðurinn ekki (24.12.2026).
//   node --test test/reikningur-ur-pari-spjald.test.cjs
//
// AF HVERJU: reikningur sem fór á aðra kennitölu, eða liggur á öðrum stað sama félags, fannst ekki á spjaldinu þótt klárað par benti á
// hann — spjaldið sagði „vantar reikning" og næsti maður hefði getað rukkað aftur. Samreikningur margra staða stóð á móti tvisvar.
// Það sem má ALDREI gerast:
//   1. reikningur annars staðar komi á spjald sem á ekki klárað par á hann;
//   2. sama R-númer standi tvisvar á spjaldi staðar (og teljist tvisvar í Hreyfingum);
//   3. misheppnuð sókn líti út eins og „enginn reikningur";
//   4. reikningur úr pari ýti út reikningi staðarins sjálfs, eða ✕ á honum eyði skjali annars staðar;
//   5. það eitt að opna spjald visti NÝTT par á reikning úr pari: þá lítur órukkuð skoðun út fyrir að vera rukkuð.
// Öll gögn eru tilbúin (repóið er opinbert).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'js/patches/199-doc-year-grid.js'), 'utf8').replace(/\r\n/g, '\n');

function hlada(svar) {
  const taka = (re) => { const m = re.exec(SRC); assert.ok(m, 'fannst ekki í 199: ' + re); return m[0]; };
  const kall = [], villur = [];
  const sb = { from: (t) => ({ select: () => ({ in: (k, v) => ({ eq: async (k2, v2) => { kall.push({ t, k, v: [...v], k2, v2 }); return svar(); } }) }) }) };
  const ctx = { SB: () => sb, soknVilla: (h, e) => { villur.push(h + ': ' + (e && e.message)); return []; }, Promise };
  // Bútur render() milli parsóknar og flokkunar, keyrður eins og hann stendur.
  const butur = taka(/    var _vantarPar = [\s\S]*?docs = eittEintakANumer\(docs, coId, pairs\);\n/);
  vm.runInNewContext([
    taka(/  function numKey\(v\)\{.*\}\n/), taka(/  function isVoidInvoiceDoc\(d\)\{[\s\S]*?\n  \}\n/), taka(/  function eittEintakANumer\([\s\S]*?\n  \}\n/),
    taka(/  function parReikningarSemVantar\([\s\S]*?\n  \}\n/), taka(/  function urPariSemFylla\([\s\S]*?\n  \}\n/), taka(/  async function fetchParReikninga\([\s\S]*?\n  \}\n/),
    'this.keyra = async function(docs, pairs, coId){\n' + butur + '\nreturn docs; };'
  ].join('\n'), ctx);
  return { keyra: async (d, p, c) => [...await ctx.keyra(d, p, c)], kall, villur };
}
const reikn = (id, stadur, nr, auka) => ({ id, doc_type: 'reikningur', year: 2026, fyrirtaeki_id: stadur, invoice_number: nr, ...auka });
const par = (stadur, doc, status) => ({ fyrirtaeki_id: stadur, invoice_doc_id: doc, status: status || 'klarad', year: 2026 });

test('klárað par á reikning annars staðar: hann er sóttur og merktur svo hann teljist ekki í Hreyfingum', async () => {
  const f = hlada(() => ({ data: [reikn(90, 7, 'R-000090')] }));
  const ut = await f.keyra([{ id: 1, doc_type: 'uttektarskyrsla', year: 2026, fyrirtaeki_id: 3 }], [par(3, 90)], 3);
  assert.deepEqual(ut.map((d) => d.id), [1, 90]);
  assert.equal(ut[1]._ur_pari, 1);
  assert.deepEqual(f.kall, [{ t: 'customer_documents', k: 'id', v: [90], k2: 'doc_type', v2: 'reikningur' }]);
  assert.match(SRC, /d\.doc_type==='reikningur' && !d\._ur_pari && !isVoidInvoiceDoc\(d\)/, 'Hreyfingar sleppa reikningi úr pari');
});

test('par annars staðar, óklárað par og par án staðar sækja ekkert', async () => {
  const f = hlada(() => { throw new Error('mátti ekki spyrja'); });
  const ut = await f.keyra([], [par(4, 90), par(3, 91, 'vantar_skyrslu'), par(null, 92)], 3);
  assert.equal(ut.length, 0);
  assert.equal(f.kall.length, 0);
});

test('reikningur sem er þegar á spjaldinu er ekki sóttur aftur', async () => {
  const f = hlada(() => { throw new Error('mátti ekki spyrja'); });
  const ut = await f.keyra([reikn(90, 3, 'R-000090')], [par(3, 90)], 3);
  assert.deepEqual(ut.map((d) => d.id), [90]);
});

test('samreikningur: eintak staðarins stendur eitt, óstaðsett frumrit víkur og kemur ekki inn um parið', async () => {
  const f = hlada(() => ({ data: [reikn(50, null, 'R-000500')] }));
  assert.deepEqual((await f.keyra([reikn(50, null, 'R-000500'), reikn(61, 3, 'R-000500')], [par(3, 50)], 3)).map((d) => d.id), [61]);
  assert.deepEqual((await f.keyra([reikn(61, 3, 'R-000500')], [par(3, 50)], 3)).map((d) => d.id), [61]);
});

test('óstaðsettur reikningur án eintaks á staðnum stendur áfram; afrit fellir ekki frumrit', async () => {
  const f = hlada(() => ({ data: [] }));
  assert.deepEqual((await f.keyra([reikn(50, null, 'R-000500')], [], 3)).map((d) => d.id), [50]);
  assert.deepEqual((await f.keyra([reikn(50, null, 'R-000500'), reikn(61, 3, 'R-000500', { is_duplicate: true })], [], 3)).map((d) => d.id), [50, 61]);
  assert.deepEqual((await f.keyra([reikn(50, null, null), reikn(61, 3, null)], [], 3)).map((d) => d.id), [50, 61], 'reikningar án númers bera ekkert saman');
});

test('staðurinn á sjálfur gildan reikning sömu þjónustu það ár: par á reikning annars staðar bætir engu við', async () => {
  const p = { ...par(3, 90), year: 2026, service_type: 'uttekt' };
  let f = hlada(() => ({ data: [reikn(90, 7, 'R-000090')] }));
  assert.deepEqual((await f.keyra([reikn(61, 3, 'R-000061', { vidskiptategund: 'uttekt' })], [p], 3)).map((d) => d.id), [61]);
  // Tveir eigin reikningar með ólíku númeri: klárað par ræður.
  f = hlada(() => ({ data: [reikn(90, 7, 'R-000090')] }));
  assert.deepEqual((await f.keyra([reikn(61, 3, 'R-000061'), reikn(62, 3, 'R-000062')], [{ ...p }], 3)).map((d) => d.id), [61, 62, 90]);
  // Önnur þjónusta, annað ár, ógilt, kreditfært, afrit, án númers eða annars staðar fyllir ekki eyðuna.
  for (const o of [{ vidskiptategund: 'brunakerfi' }, { year: 2025 }, { notes: '(CANCELLED)' }, { stolpi_stada: 'kreditfaert' }, { is_duplicate: true }, { invoice_number: null }, { fyrirtaeki_id: null }]) {
    f = hlada(() => ({ data: [reikn(90, 7, 'R-000090')] }));
    assert.deepEqual((await f.keyra([reikn(61, 3, 'R-000061', { vidskiptategund: 'uttekt', ...o })], [{ ...p }], 3)).map((d) => d.id), [61, 90], JSON.stringify(o));
  }
});

test('reikningur merktur öðru ári en parið fyllir ekkert ár', async () => {
  const f = hlada(() => ({ data: [reikn(90, 7, 'R-000090')] }));
  const ut = await f.keyra([{ id: 1, doc_type: 'uttektarskyrsla', year: 2026, fyrirtaeki_id: 3 }], [{ ...par(3, 90), year: 2025, service_type: 'uttekt' }], 3);
  assert.deepEqual(ut.map((d) => d.id), [1], 'annars yrði hann reikningur skoðunar 2026');
});

test('kredit er metið á númerið: ómerkt aukaeintak af kreditfærðum reikningi heldur parinu ekki úti', async () => {
  const p = { ...par(3, 90), service_type: 'uttekt' };
  let f = hlada(() => ({ data: [reikn(90, 7, 'R-000090')] }));
  assert.deepEqual((await f.keyra([reikn(61, 3, 'R-000061', { stolpi_stada: 'kreditfaert' }), reikn(62, 3, 'R-000061')], [p], 3)).map((d) => d.id), [61, 62, 90]);
  // Kredit á ÖÐRUM stað fellir ekki gildan reikning þessa staðar.
  f = hlada(() => ({ data: [reikn(90, 7, 'R-000090')] }));
  assert.deepEqual((await f.keyra([reikn(61, 4, 'R-000061', { stolpi_stada: 'kreditfaert' }), reikn(62, 3, 'R-000061')], [{ ...p }], 3)).map((d) => d.id), [61, 62]);
});

test('sjálfvirk pörun: eigin reikningur vistast, reikningur úr pari aldrei', async () => {
  const butur = /        if\(autoSave && baseId && !svc\.ekkiVista\)\{[\s\S]*?\n        \}\n(?=        \/\/ Óháð rýni 17\.11 \(2\))/.exec(SRC);
  assert.ok(butur, 'fannst ekki í 199: sjálfvirka pörunin');
  const vista = async (inv) => {
    const vistad = [];
    vm.runInNewContext(butur[0], { autoSave: true, baseId: 5, svc: { kind: 'uttekt' }, repArr: [{ id: 1 }], inv, y: 2026, coId: 3, console, baseErFersk: async () => true, savePair: (...a) => vistad.push(a) });
    await new Promise((r) => setImmediate(r)); return vistad.length;
  };
  assert.equal(await vista({ id: 61 }), 1, 'mælirinn sér skrif þegar þau verða');
  assert.equal(await vista({ id: 90, _ur_pari: 1 }), 0);
});

test('parið fylgir eintakinu sem stendur, svo fullbúið ár verði ekki að vali um reikning', async () => {
  const f = hlada(() => { throw new Error('mátti ekki spyrja'); }), p = par(3, 50), annars = par(4, 50);
  assert.deepEqual((await f.keyra([reikn(50, null, 'R-000500'), reikn(61, 3, 'R-000500')], [p, annars], 3)).map((d) => d.id), [61]);
  assert.equal(p.invoice_doc_id, 61);
  assert.equal(annars.invoice_doc_id, 50, 'par annars staðar er ósnert');
  // Óstaðsetta eintakið er falið á spjaldinu (kennitala með marga staði): parið færist samt.
  const g = hlada(() => ({ data: [reikn(50, null, 'R-000500')] })), q = { ...par(3, 50), year: 2026, service_type: 'uttekt' };
  assert.deepEqual((await g.keyra([reikn(61, 3, 'R-000500')], [q], 3)).map((d) => d.id), [61]);
  assert.equal(q.invoice_doc_id, 61);
});

test('ógilt eintak staðarins fellir ekki gilt frumrit', async () => {
  const f = hlada(() => ({ data: [] }));
  assert.deepEqual((await f.keyra([reikn(50, null, 'R-000500'), reikn(61, 3, 'R-000500', { notes: 'x (CANCELLED)' })], [], 3)).map((d) => d.id), [50, 61]);
});

test('reikningur úr pari: ekkert ✕ á flísinni og ekki hakaður í „Senda"', () => {
  const w = vm.runInNewContext('(function(){' + ['docWrapFc', 'kreditChip'].map((n) => new RegExp('  function ' + n + '\\([\\s\\S]*?\\n  \\}\\n').exec(SRC)[0]).join('') + 'return { docWrapFc, kreditChip }; })()',
    { dfcMark: () => '', esc: String, attWrap: (h) => h, FC: {}, isViewer: () => false });
  assert.match(w.docWrapFc('<a>x</a>', 90), /data-deldoc/);
  assert.doesNotMatch(w.docWrapFc('<a>x</a>', 90, 1), /data-deldoc/);
  assert.doesNotMatch(w.kreditChip('x', 'R-1', 90, false, 1), /data-deldoc/);
  assert.equal((SRC.match(/docWrapFc\([^;]*?d\.id, d\._ur_pari\)/g) || []).length >= 2, true, 'reikningaflísin segir docWrapFc frá parinu');
  assert.equal((SRC.match(/checked:!urPari/g) || []).length, 2);
});

test('misheppnuð sókn er tilkynnt, ekki þögul', async () => {
  const f = hlada(() => ({ error: { message: 'statement timeout' } }));
  const ut = await f.keyra([], [par(3, 90)], 3);
  assert.equal(ut.length, 0);
  assert.deepEqual(f.villur, ['paraðan reikning: statement timeout']);
});
