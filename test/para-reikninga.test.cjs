// Próf: 577 Para reikninga. Keyrsla: node --test test/para-reikninga.test.cjs
// Það sem má ekki bila: (1) tvísmellur vistar aldrei án þess að frávikin hafi sést, heldur ekki yfir staðfest par;
// (2) innslegið númer á skjali án staðar og kreditfærður reikningur fá viðvörun. Pappinn keyrir óbreyttur gegn
// gervi-DOM og gervi-gagnagrunni í minni. Öll gögn tilbúin.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const K = fs.readFileSync(path.join(__dirname, '..', 'js/patches/577-para-reikninga.js'), 'utf8');

function gervigrunnur(toflur) {
  const skrif = [];
  const sia = (rod, [op, d, v]) => (op === 'eq' ? String(rod[d]) === String(v) && rod[d] != null
    : op === 'neq' ? String(rod[d]) !== String(v)
      : op === 'in' ? v.map(String).includes(String(rod[d])) && rod[d] != null
        : v.split(',').some((h) => { const [c, o, ...rest] = h.split('.'); const g = rest.join('.'); return o === 'eq' ? rod[c] != null && String(rod[c]) === g : new RegExp(g.replace(/%/g, '.*'), 'i').test(String(rod[c] || '')); }));
  function from(tafla) {
    const s = [];
    let gerd = 'select', gildi = null, einn = false, sneid = null;
    const q = {
      select: () => q, order: () => q, limit: (n) => { sneid = [0, n - 1]; return q; }, range: (a, b) => { sneid = [a, b]; return q; },
      eq: (d, v) => { s.push(['eq', d, v]); return q; }, neq: (d, v) => { s.push(['neq', d, v]); return q; },
      in: (d, v) => { s.push(['in', d, v]); return q; }, or: (v) => { s.push(['or', null, v]); return q; },
      maybeSingle: () => { einn = true; return q; },
      update: (g) => { gerd = 'update'; gildi = g; return q; }, insert: (g) => { gerd = 'insert'; gildi = g; return q; },
      then: (ok, nei) => {
        let radir = (toflur[tafla] || []).filter((r) => s.every((x) => sia(r, x)));
        if (gerd !== 'select') {
          skrif.push({ tafla, gerd, gildi });
          if (gerd === 'insert') { radir = [Object.assign({ id: 999 }, gildi)]; (toflur[tafla] = toflur[tafla] || []).push(radir[0]); }
          else radir.forEach((r) => Object.assign(r, gildi));
        }
        if (sneid) radir = radir.slice(sneid[0], sneid[1] + 1);
        return Promise.resolve({ data: einn ? (radir[0] || null) : radir.map((r) => Object.assign({}, r)), error: null }).then(ok, nei);
      },
    };
    return q;
  }
  return { sb: { from }, skrif };
}

function element() {
  const born = {}, hlustarar = {};
  return { innerHTML: '', style: {}, classList: { add() {}, remove() {}, contains: () => false }, hlustarar,
    addEventListener(t, f) { hlustarar[t] = f; }, querySelector(s) { return born[s] || (born[s] = element()); } };
}

const bida = async () => { for (let i = 0; i < 30; i++) await new Promise((r) => setImmediate(r)); };

async function hlada(toflur) {
  const { sb, skrif } = gervigrunnur(toflur);
  let syn = null;
  const document = { readyState: 'complete', getElementById: () => syn, createElement: element, querySelector: () => null, querySelectorAll: () => [], addEventListener() {},
    body: { appendChild: (v) => { syn = v; }, classList: { contains: () => false } } };
  const w = { console, document, DB: { sb }, SUPABASE_URL: 'https://example.is', location: { hash: '' }, history: { replaceState() {} }, localStorage: { setItem() {} },
    setTimeout: () => 0, addEventListener() {} };
  w.window = w;
  vm.runInNewContext(K, w);
  w.ParaReikninga.open();
  await bida();
  const takki = (attr, gildi, meira) => Object.assign({ hasAttribute: (a) => a === attr, getAttribute: () => gildi, disabled: false, textContent: '', parentNode: { appendChild() {} } }, meira);
  const smella = async (t, detail = 1) => { syn.hlustarar.click({ detail, target: { closest: () => t } }); await bida(); };
  const lina = 'brunakerfi|10|2024';
  const nidur = () => syn.querySelector('.pr-lina[data-lina="' + lina + '"] .pr-breytilegt').querySelector('.pr-nidur').innerHTML;
  return {
    skrif, nidur,
    opna: () => smella(takki('data-opna', lina)),
    stadfesta: (detail) => smella(takki('data-stadfesta'), detail),
    finna: (numer) => smella(takki('data-finna', null, { parentNode: { querySelector: () => ({ value: numer, placeholder: '' }), appendChild() {} } })),
    sia: (s) => smella(takki('data-stada', s)),
  };
}

const GOGN = ({ ktReiknings = '1111111111', par = [] } = {}) => ({
  thjonusta: [{ id: 1, fyrirtaeki_id: 10, kerfi: 'brunavidvorunarkerfi', i_thjonustu: true }],
  app_settings: [{ id: 1, bk: {} }],
  fyrirtaeki: [{ id: 10, nafn: 'Dæmi ehf', kennitala: '111111-1111', heimilisfang: 'Gata 1', customer_base_id: 5 },
    { id: 11, nafn: 'Annað félag ehf', kennitala: '222222-2222', heimilisfang: 'Gata 2', customer_base_id: 6 }],
  customer_documents: [
    { id: 100, doc_type: 'brunakerfi', year: 2024, doc_date: '2024-04-01', fyrirtaeki_id: 10, is_duplicate: false, storage_path: 'samningar/a.pdf' },
    { id: 200, doc_type: 'reikningur', year: 2024, fyrirtaeki_id: 10, invoice_number: 'R-100001', amount: 1000, vidskiptategund: 'brunakerfi', is_duplicate: false },
    { id: 300, doc_type: 'reikningur', year: 2024, fyrirtaeki_id: null, invoice_number: 'R-100002', amount: 500, vidskiptategund: 'ovisst', is_duplicate: false, customer_name: 'Allt annað hús ehf' },
    { id: 400, doc_type: 'reikningur', year: 2024, fyrirtaeki_id: 11, invoice_number: 'R-100003', amount: 700, vidskiptategund: 'ovisst', is_duplicate: false },
  ],
  reikningslestur: [{ reikningur_nr: 'R-100001', kennitala: ktReiknings, dags: '2024-05-01', kredit: false }],
  stolpi_reikningar: [{ reikn_nr: '100003', tegund: 'reikningur', stada: 'kreditfaert', kredit_tengsl: null }],
  solur: [], slokkvikerfi: [], brunakerfi_skyrslur: [], slokkvikerfi_skodanir: [], reikningslinur: [], document_pairs: par,
});

test('tvísmellur vistar ekki þegar frávik eru; næsti staki smellur vistar', async () => {
  const p = await hlada(GOGN({ ktReiknings: '2222222222' }));
  await p.opna();
  await p.stadfesta(1);
  await p.stadfesta(2);
  assert.equal(p.skrif.length, 0, 'seinni smellur tvísmells má ekki vista');
  await p.stadfesta(1);
  assert.equal(p.skrif.length, 1);
  assert.equal(p.skrif[0].tafla, 'document_pairs');
});

test('tvísmellur skrifar ekki yfir staðfest par', async () => {
  const p = await hlada(GOGN({ par: [{ id: 7, fyrirtaeki_id: 10, year: 2024, service_type: 'brunakerfi', status: 'klarad', report_doc_id: 100, invoice_doc_id: 200, solur_id: null }] }));
  await p.sia('stadfest');
  await p.opna();
  await p.stadfesta(1);
  await p.stadfesta(2);
  assert.equal(p.skrif.length, 0);
});

test('innslegið númer á skjali án staðar fær viðvörun með nafninu á skjalinu', async () => {
  const p = await hlada(GOGN());
  await p.opna();
  await p.finna('R-100002');
  assert.match(p.nidur(), /ekki skráður á neinn stað/);
  assert.match(p.nidur(), /Allt annað hús ehf/);
});

test('kreditfærður reikningur fær viðvörun, líka innslegið Stólpa-númer', async () => {
  const p = await hlada(GOGN());
  await p.opna();
  assert.doesNotMatch(p.nidur(), /kreditfærður/);
  await p.finna('R-100003');
  assert.match(p.nidur(), /kreditfærður/);
  assert.match(p.nidur(), /skráður á annan stað/);
});

test('kreditfærð sala úr kerfinu fær viðvörun', async () => {
  const g = GOGN();
  g.solur = [{ id: 50, num: 'R-001234', status: 'final', source: 'brunakerfi', customer_id: 10, customer_kt: '1111111111', samtals: 100, linur: [], created_at: '2024-06-01' },
    { id: 51, num: 'R-001235', status: 'final', source: 'brunakerfi', customer_id: 10, is_credit: true, credit_of: 50, samtals: -100, linur: [], created_at: '2024-06-02' }];
  const p = await hlada(g);
  await p.opna();
  await p.finna('R-001234');
  assert.match(p.nidur(), /kreditfærður/);
});
