// Fjarlægð félög (deleted_at) á brunakerfislistunum (29.12.2026, Agnar: Three sisters „eru horfin og standa þarna ennþá").
// Áskriftarkortið (brunakerfi_customers) og skjölin lifa eyðinguna, svo hver listi verður að sía félögin sjálf.
// Keyrsla: node --test test/brunakerfi-fjarlaegd.test.cjs. Kóðinn sjálfur úr 388 á gervigrunni + sían í hinum listunum.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const les = (f) => fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', f), 'utf8');

test('388: fjarlægt félag er hvorki í röðunum né í virðinu', async () => {
  const felog = [{ id: 194, nafn: 'Fjarlægt', deleted_at: '2026-11-12' }, { id: 195, nafn: 'Virkt', deleted_at: null }];
  const reikn = [194, 195].map((id, i) => ({ id: i + 1, fyrirtaeki_id: id, year: 2024, doc_date: '2024-10-25', amount: 100000, invoice_number: 'R-' + id }));
  const from = (t) => {
    const s = []; const f = {};
    const svar = () => {
      let d = t === 'fyrirtaeki' ? felog : t === 'customer_documents' && s.some((x) => x === 'reikningur') ? reikn : [];
      if (s.includes('lifandi')) d = d.filter((x) => !x.deleted_at);
      return { data: d, error: null };
    };
    Object.assign(f, { select: () => f, eq: (a, b) => { s.push(b); return f; }, not: () => f, in: () => f, order: () => f, range: () => f,
      is: (a, b) => { if (a === 'deleted_at' && b === null) s.push('lifandi'); return f; }, catch: (g) => Promise.resolve(svar()).catch(g), then: (a, b) => Promise.resolve(svar()).then(a, b) });
    return f;
  };
  const window = { DB: { sb: { from } }, AppSettings: { path: () => ({ 194: { inspect_month: 10 }, 195: { inspect_month: 9 } }) } };
  const ctx = { window, DB: window.DB, document: { readyState: 'loading', addEventListener() {} }, console: { log() {}, warn() {} }, setTimeout };
  vm.runInNewContext(les('388-brunakerfi-skra.js'), ctx);
  const rows = await window.BrunakerfiSkraGogn.endurreikna();
  assert.deepEqual(Array.from(rows, (r) => r.fyrirtaeki_id), [195]);
  assert.equal(window.BrunakerfiSkraGogn.virdi().kerfi, 1);
  assert.equal(window.BrunakerfiSkraGogn.virdi().total, 100000);
});

for (const [skra, bita] of [['147-brunakerfi.js', ".in('id', ids)"], ['272-brunakerfi-yfirlit.js', ".in('id', ch)"], ['368-thjonustubord5.js', "farsimi,\"tengiliður\"').in('id', ids)"]]) {
  test(skra + ': félagalestur brunakerfislistans síar fjarlægð félög', () => {
    assert.ok(les(skra).includes(bita + ".is('deleted_at', null)"));
  });
}

require('node:test')('listinn bíður eftir gagnagrunnstengingu í stað þess að sýna 0 kerfi', async () => {
  const s = require('node:fs').readFileSync(require('node:path').join(__dirname, '../js/patches/385-slokkvikerfi.js'), 'utf8');
  const kodi = s.slice(s.indexOf('  async function bidaTengingar'), s.indexOf('    const sb = SB(); if (!sb) throw', s.indexOf('async function bidaTengingar'))) + '}';
  let sb = null; setTimeout(() => { sb = {}; }, 250);
  const load = new Function('SB', 'FLOKKUR', kodi + ';return load;')(() => sb, { saekja: async () => (sb ? 'gögn' : 'of snemmt') });
  require('node:assert').equal(await load(), 'gögn');
});
