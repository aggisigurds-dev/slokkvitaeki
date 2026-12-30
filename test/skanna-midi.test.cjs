'use strict';
// Skannaður miði → viðskiptavinurinn, úr sölu (R-NNN af R-NNN-Vn) og úr úttekt. Keyrsla: node --test test/skanna-midi.test.cjs
// Öll nöfn og númer hér eru tilbúin (repóið er opið).
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const lesa = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

function hlada(t, bilun) {
  const from = n => {
    const sia = [], q = { select: () => q, order: () => q, limit: () => q, or: () => q,
      in(a, b) { sia.push(x => b.includes(x[a])); return q; }, eq(a, b) { sia.push(x => x[a] === b); return q; }, is(a, b) { sia.push(x => (x[a] == null ? null : x[a]) === b); return q; },
      then: (ok, nei) => Promise.resolve(bilun === n ? { data: null, error: new Error('bilun') } : { data: (t[n] || []).filter(x => sia.every(f => f(x))), error: null }).then(ok, nei) };
    return q;
  };
  const DB = { sb: { from } }, Field = { openScan() { Field.gamla = true; }, doLookup() {} };
  const w = { DB, Field, openQRScanner(cb) { w.skanni = cb; } };
  const ctx = { window: w, DB, Field, document: { readyState: 'complete', body: {}, getElementById: () => null }, MutationObserver: function () { this.observe = () => {}; }, console, setTimeout };
  vm.runInNewContext(lesa('js/patches/459-skanna-taeki-kunni.js'), ctx);
  return w;
}
const F = (id, kennitala) => ({ id, nafn: 'Félag ' + id, kennitala, deleted_at: null });
const T = { solur: [{ num: 'R-9', customer_id: 5, customer_kt: '010101-2039' }, { num: 'R-8', customer_id: null, customer_kt: '0202022049' }, { num: 'R-7', customer_id: null, customer_kt: '999999-9999' }],
  fyrirtaeki: [F(5, '010101-2039'), F(6, '020202-2049'), F(7, '030303-2059')] };
const lidur = (id, serial, num, status) => ({ id, serial, created_at: '2026-12-0' + id, verkbeidnir: { id: id * 10, num, customer: 'Nafn', status } });

test('„Skanna tæki" á Verkstæði ræsir myndavélina, ekki textareitinn', () => {
  const w = hlada(T); w.Field.openScan();
  assert.equal(typeof w.skanni, 'function'); assert.ok(!w.Field.gamla);
});
test('miði af verkbeiðni finnur fyrirtækið í gegnum söluna', async () => {
  const L = await hlada(T).SkannaTaeki.eigendur('TMP-AAA', { verklidur: [lidur(1, 'TMP-AAA', 'R-9-V2', 'collected')], uttaeki: [] });
  assert.equal(L[0].f.id, 5); assert.equal(L[0].virkt, false);
});
test('sala án fyrirtækis en með kennitölu: fundið á kennitölu; gervikennitala finnur ekkert', async () => {
  const w = hlada(T);
  assert.equal((await w.SkannaTaeki.eigendur('A', { verklidur: [lidur(1, 'A', 'R-8-V1', 'ready')] }))[0].f.id, 6);
  assert.equal((await w.SkannaTaeki.eigendur('A', { verklidur: [lidur(1, 'A', 'R-7-V1', 'ready')] }))[0].f, null);
});
test('kennitala með tvo staði: ekki giskað', async () => {
  const w = hlada(Object.assign({}, T, { fyrirtaeki: [F(6, '020202-2049'), F(8, '0202022049')] }));
  assert.equal((await w.SkannaTaeki.eigendur('A', { verklidur: [lidur(1, 'A', 'R-8-V1', 'ready')] }))[0].f, null);
});
test('kennitala sölunnar ræður þegar customer_id vísar á annað félag', async () => {
  const w = hlada(Object.assign({}, T, { solur: [{ num: 'R-9', customer_id: 7, customer_kt: '010101-2039' }, { num: 'R-8', customer_id: 7, customer_kt: '040404-2069' }] }));
  assert.equal((await w.SkannaTaeki.eigendur('A', { verklidur: [lidur(1, 'A', 'R-9-V1', 'ready')] }))[0].f.id, 5);
  assert.equal((await w.SkannaTaeki.eigendur('A', { verklidur: [lidur(1, 'A', 'R-8-V1', 'ready')] }))[0].f, null);
});
test('kennitala með tvo staði: staðurinn sem salan ber er valinn', async () => {
  const w = hlada(Object.assign({}, T, { fyrirtaeki: [F(5, '010101-2039'), F(8, '010101-2039')] }));
  assert.equal((await w.SkannaTaeki.eigendur('A', { verklidur: [lidur(1, 'A', 'R-9-V1', 'ready')] }))[0].f.id, 5);
});
test('„Staðgreitt" og fjarlægt félag eru ekki viðskiptavinur tækisins', async () => {
  const w = hlada(Object.assign({}, T, { solur: [{ num: 'R-9', customer_id: 1, customer_kt: '999999-9999' }], fyrirtaeki: [F(1, '999999-9999'), Object.assign(F(7, '030303-2059'), { deleted_at: '2026-10-01' })] }));
  const L = await w.SkannaTaeki.eigendur('A', { verklidur: [lidur(1, 'A', 'R-9-V1', 'ready')], uttaeki: [{ id: 3, serial: 'A', fyrirtaeki_id: 7 }] });
  assert.ok(L.length === 2 && L.every(e => e.f === null));
});
test('kúnni án kennitölu fer um „Án kennitölu", sem hreinsar kennitölu og fyrirtæki fyrri kúnnans', () => {
  assert.match(lesa('js/patches/459-skanna-taeki-kunni.js'), /function veljaLausasolu[\s\S]{0,400}PosVeljaLausasolu\(nafn, simi\)/);
  assert.match(lesa('js/patches/114-unified-pos-search.js'), /PosVeljaLausasolu = [\s\S]{0,200}'_ups-walkin'\)[\s\S]{0,60}b\.click\(\)/);
});
test('skráð tæki úr úttekt ber sitt fyrirtæki', async () => {
  const L = await hlada(T).SkannaTaeki.eigendur('AE-1', { verklidur: [], uttaeki: [{ id: 3, serial: 'AE-1', fyrirtaeki_id: 7 }] });
  assert.equal(L[0].f.id, 7);
});
test('verk í gangi er fremst, eytt tæki sést ekki og hlutaleit víkur fyrir nákvæmu númeri', async () => {
  const L = await hlada(T).SkannaTaeki.eigendur('tmp-a', { verklidur: [lidur(3, 'TMP-A', 'R-9-V1', 'collected'), lidur(1, 'TMP-A', 'R-9-V2', 'received'), lidur(4, 'TMP-AB', 'R-9-V3', 'received'), Object.assign(lidur(5, 'TMP-A', 'R-9-V4', 'received'), { status: 'eytt' })] });
  assert.deepEqual(Array.from(L, e => e.x.id), [1, 3]);
});
test('náist ekki í söluna kastast villa í stað „enginn viðskiptavinur"', async () => {
  await assert.rejects(hlada(T, 'solur').SkannaTaeki.eigendur('A', { verklidur: [lidur(1, 'A', 'R-9-V1', 'ready')] }));
});
test('fókusinn er hvergi læstur á stystu fjarlægð', () => assert.doesNotMatch(lesa('js/qrscan.js'), /focusDistance\s*:/));
test('kúnnaspjaldið er búið til áður en skannaður kúnni er valinn', () => assert.match(lesa('js/patches/114-unified-pos-search.js'), /PosVeljaKunna = [^\n]*injectUnifiedSearch\(\); selectCustomer\(/));
