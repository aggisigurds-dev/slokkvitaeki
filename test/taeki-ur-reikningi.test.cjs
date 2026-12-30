// Próf: „Samræma tæki við reikninginn" (226 + 73, verk e91cb4d9). Gögnin eru tilbúin; ekkert fer á netið.
// Keyrsla: node --test test/taeki-ur-reikningi.test.cjs
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const K = fs.readFileSync(path.join(__dirname, '..', 'js/patches/226-uttekt-reader.js'), 'utf8');

// Lítill Supabase-staðgengill: síar á eq/neq/in/gt eins og 226 notar þau.
function grunnur(toflur, villa) {
  const skrif = [];
  const from = (tafla) => {
    let r = (toflur[tafla] || []).slice(), ins = null;
    const q = {
      select: () => q, order: () => q, limit: () => q, or: () => q, is: () => q, not: () => q,
      eq: (d, v) => { r = r.filter((x) => x[d] === v); return q; },
      neq: (d, v) => { r = r.filter((x) => x[d] != null && x[d] !== v); return q; },
      in: (d, v) => { r = r.filter((x) => v.includes(x[d])); return q; },
      gt: (d, v) => { r = r.filter((x) => Number(x[d]) > v); return q; },
      insert: (rows) => { ins = rows; skrif.push({ tafla, rows }); return q; },
      then: (a, b) => Promise.resolve(villa && villa[tafla] && !ins ? { data: null, error: { message: 'brast' } } : { data: ins || r, error: null }).then(a, b),
    };
    return q;
  };
  return { from, skrif };
}
function hlada(toflur, val = {}) {
  const sb = grunnur(toflur, val.villa), spurt = [], sagt = [], vistad = [];
  const el = () => ({ style: {}, appendChild() {}, setAttribute() {}, classList: { add() {}, remove() {} } });
  const w = {
    DB: { sb, cache: { units: val.minni || [] } }, Companies: { list: [] },
    AppSettings: { save: (o) => { vistad.push(o); return Promise.resolve(); } },
    console: { log() {}, warn() {} }, setTimeout: () => 0, setInterval: () => 0, clearTimeout() {}, clearInterval() {}, addEventListener() {},
    confirm: (t) => { spurt.push(t); return val.svar !== false; }, alert: (t) => sagt.push(t),
    MutationObserver: class { observe() {} disconnect() {} }, localStorage: { getItem: () => null, setItem() {} }, location: { hash: '' },
    document: { readyState: 'complete', body: el(), head: el(), documentElement: el(), addEventListener() {}, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], createElement: el },
  };
  w.window = w;
  vm.runInNewContext(K, w);
  return { UR: w.UttektReader, sb, spurt, sagt, vistad };
}
const j = (x) => JSON.parse(JSON.stringify(x));

test('kíló, varahlutir og akstur eru ekki tæki', () => {
  const { descToCat } = hlada({}).UR._prof;
  for (const t of ['Hleðsla Co2 pr. Kg.', 'Hleðsla Co2 pr. Kg. Byrjunargjald', 'O-hringur', 'Akstur', 'Skýrslugerð og vottun.']) assert.strictEqual(descToCat(t), null, t);
  assert.strictEqual(descToCat('Yfirferð Co2 5 kg.'), 'co2_5');
  assert.strictEqual(descToCat('Hleðsla Duft 6-12 kg.'), 'duft6');
  assert.strictEqual(descToCat('Yfirferð Léttvatn 6-9 ltr.'), 'lettvatn');
});

test('yfirferð og hleðsla á sama reikningi: neðri mörk ráða, efri mörk aðeins sýnd', () => {
  const { stolpaLinur } = hlada({}).UR._prof;
  assert.deepStrictEqual(j(stolpaLinur([{ lysing: 'Yfirferð Léttvatn 6-9 ltr.', magn: '13' }, { lysing: 'Hleðsla Léttvatn 6-9 ltr.', magn: 11 }, { lysing: 'Yfirferð Brunaslanga', magn: 2 }], 2026)),
    [{ category: 'lettvatn', cnt: 13, year: 2026, cntMax: 24 }, { category: 'slanga', cnt: 2, year: 2026 }]);
});

const LINUR = [{ reikningur_nr: 'R-1', lysing: 'Yfirferð Léttvatn 6-9 ltr.', magn: 3 }, { reikningur_nr: 'R-2', lysing: 'Yfirferð Léttvatn 6-9 ltr.', magn: 21 }];
test('aðeins reikningur sem er skráður á staðinn sjálfan; samreikningi og fluttu skjali er sleppt', async () => {
  const co = { id: 5, kennitala: '' };
  const grunn = { reikningslinur: LINUR, reikningslestur: [{ reikningur_nr: 'R-1', dags: '2026-04-08', doc_id: 11, fyrirtaeki_id: 5 }, { reikningur_nr: 'R-2', dags: '2026-04-09', doc_id: 12, fyrirtaeki_id: 5 }] };
  const nr = async (t, villa) => j((await hlada(Object.assign({}, grunn, t), { villa }).UR.fetchInvoices(co)).own.map((x) => x.num));
  const skjal = (id, f) => ({ id, fyrirtaeki_id: f, doc_type: 'reikningur' });
  assert.deepStrictEqual(await nr({ customer_documents: [skjal(11, 5), skjal(12, null)] }), ['R-1'], 'lesturinn segir 5 en skjalið er ekki á staðnum');
  assert.deepStrictEqual(await nr({ customer_documents: [skjal(11, 5), skjal(12, 5)], document_pairs: [{ invoice_doc_id: 12, fyrirtaeki_id: 6 }] }), ['R-1'], 'samreikningur');
  assert.deepStrictEqual(await nr({ customer_documents: [skjal(11, 5)] }, { document_pairs: true }), [], 'pörin náðust ekki → engin tillaga');
});

test('nefni reikningurinn annan stað er engin tillaga, nema hann sé paraður hér', async () => {
  const co = { id: 5, nafn: 'Pítsan - Strandgata', heimilisfang: 'Strandgata 1, 220 Hafnarfjörður', kennitala: '' };
  const ut = async (vegna, por) => (await hlada({ reikningslinur: LINUR.concat([{ reikningur_nr: 'R-1', lysing: 'Skýrslugerð og vottun.', magn: 7 }]), reikningslestur: [{ reikningur_nr: 'R-1', dags: '2026-04-08', doc_id: 11, vegna }], customer_documents: [{ id: 11, fyrirtaeki_id: 5, doc_type: 'reikningur' }], document_pairs: por || [] }).UR.fetchInvoices(co)).own;
  assert.strictEqual((await ut('sölustaða: Núpalind 1, Nýbýlavegi 6-8')).length, 0);
  assert.strictEqual((await ut('sölustaða: Núpalind 1', [{ invoice_doc_id: 11, fyrirtaeki_id: 5 }])).length, 1, 'parað hér → gildir');
  const [iv] = await ut('Strandgötu 1'); assert.ok(iv); assert.match(iv.ath, /7 skýrslugerðir/);
  assert.strictEqual((await ut(null)).length, 1);
});

const taeki = (n, status, f = 5) => Array.from({ length: n }, (_, i) => ({ id: status + i + f, type: 'Léttvatn', size: '6 L', status, client: 'A', fyrirtaeki_id: f }));
const lina = (cnt, cntMax) => [{ category: 'lettvatn', cnt, cntMax, year: 2026 }];
test('bætir aðeins við því sem vantar, talið úr grunninum þótt skyndiminnið sé tómt', async () => {
  const h = hlada({ uttaeki: taeki(2, 'active').concat(taeki(4, 'active', 6)) });
  await h.UR.createFromLines(5, 'A', lina(3), { name: 'Reikningur R-1' });
  assert.match(h.spurt[0], /reikningur 3 · skráð 2 → bæti við 1/);
  assert.strictEqual(h.sb.skrif.length, 1); assert.strictEqual(h.sb.skrif[0].rows.length, 1);
  assert.strictEqual(h.sb.skrif[0].rows[0].fyrirtaeki_id, 5); assert.strictEqual(h.sb.skrif[0].rows[0].type, 'Léttvatn');
});
test('„Hætta við" skrifar ekkert, hvorki tæki né heimild', async () => {
  const h = hlada({ uttaeki: [] }, { svar: false });
  await h.UR.createFromLines(5, 'A', lina(3), { name: 'Reikningur R-1' });
  assert.strictEqual(h.spurt.length, 1); assert.strictEqual(h.sb.skrif.length, 0); assert.strictEqual(h.vistad.length, 0);
});
test('tæki sem voru tekin úr skránni koma ekki aftur, umframtækjum er ekki eytt', async () => {
  let h = hlada({ uttaeki: taeki(1, 'active').concat(taeki(2, 'urelt')) });
  await h.UR.createFromLines(5, 'A', lina(3), { name: 'Reikningur R-1' });
  assert.strictEqual(h.sb.skrif.length, 0); assert.match(h.sagt[0], /þar af 2 merkt úrelt eða ónýtt\) → ekkert bætt við/);
  h = hlada({ uttaeki: taeki(5, 'active') });
  await h.UR.createFromLines(5, 'A', lina(3), { name: 'Reikningur R-1' });
  assert.strictEqual(h.sb.skrif.length, 0); assert.match(h.sagt[0], /2 umfram — ekkert eytt/);
  h = hlada({ uttaeki: taeki(15, 'active') });
  await h.UR.createFromLines(5, 'A', lina(13, 24), { name: 'Reikningur R-1' });
  assert.strictEqual(h.sb.skrif.length, 0); assert.match(h.sagt[0], /reikningur 13–24 · skráð 15 → fullt/);
});
test('náist tækjaskráin ekki er engu bætt við', async () => {
  const h = hlada({ uttaeki: [] }, { villa: { uttaeki: true } });
  await h.UR.createFromLines(5, 'A', lina(3), { name: 'Reikningur R-1' });
  assert.strictEqual(h.sb.skrif.length, 0); assert.strictEqual(h.spurt.length, 0); assert.match(h.sagt[0], /náðist ekki/);
});
