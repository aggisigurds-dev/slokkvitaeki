// Próf: leitarlisti fyrirtækja er sóttur EINU SINNI við ræsingu — Sala-leitin (114) og kúnnaleit úr pósti (381) deila
// svarinu (16.12.2026, verk 4a578011). Keyrsla: node --test test/leitarlisti-ein-sokn.test.cjs
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const les = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const RADIR = [
  { id: 2, nafn: 'Alfa', kennitala: '1111111119', netfang: 'a@alfa.example', er_i_thjonustu: false },
  { id: 1, nafn: 'Beta', kennitala: '1111111119', netfang: 'a@alfa.example', er_i_thjonustu: false },
];

function umhverfi() {
  const sokn = [];
  const bidja = (tafla) => {
    const q = { tafla, sel: '' };
    const k = {
      select(s) { q.sel = s; return k; }, is() { return k; }, order() { return k; }, limit() { return k; },
      range() { sokn.push(q); return Promise.resolve({ data: tafla === 'fyrirtaeki' ? RADIR.map((r) => ({ ...r })) : [], error: null }); },
      then(ok, nei) { sokn.push(q); return Promise.resolve({ data: [], error: null }).then(ok, nei); },
    };
    return k;
  };
  const tengill = { from: bidja };
  const DB = {
    sb: null,   // eins og í appinu: tengillinn verður til eftir að allar defer-skriftur hafa keyrt
    async fetchAll(gera) { const r = await gera(0, 999); if (r.error) throw r.error; return r.data; },
    cache: {},
  };
  const el = () => ({ style: {}, appendChild() {}, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], setAttribute() {}, classList: { add() {}, remove() {}, contains: () => false } });
  const window = { DB, addEventListener() {} };
  window.window = window;
  const document = { readyState: 'complete', head: el(), body: el(), documentElement: el(), getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], createElement: el, addEventListener() {} };
  const timar = [];
  const ctx = {
    window, document, DB, console: { log() {}, warn() {}, error() {} }, location: { hash: '' },
    setTimeout: (f, ms) => { timar.push({ f, ms }); return timar.length; }, clearTimeout() {}, setInterval() {}, clearInterval() {},
    MutationObserver: function () { this.observe = () => {}; this.disconnect = () => {}; }, localStorage: { getItem: () => null, setItem() {} },
  };
  vm.createContext(ctx);
  const keyra = (f) => vm.runInContext(les(f), ctx, { filename: f });
  const sidan = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r)); };
  const tengja = () => { DB.sb = tengill; };
  return { window, sokn, timar, keyra, sidan, tengja, felagasoknir: () => sokn.filter((q) => q.tafla === 'fyrirtaeki') };
}

test('114 og 381 við ræsingu: ein sókn á fyrirtaeki, og 381 parar áfram á lægsta id', async () => {
  const u = umhverfi();
  u.keyra('js/patches/381-kunnaleit-ur-posti.js');      // sama röð og í index.html
  u.keyra('js/patches/114-unified-pos-search.js');
  u.tengja();
  u.timar.filter((t) => t.ms === 300).forEach((t) => t.f());   // bið 381 eftir DB fyrst, svo forsókn 114
  u.timar.filter((t) => t.ms === 800).forEach((t) => t.f());
  await u.window.KunnaLeit.hlada();
  await u.sidan();
  assert.equal(u.felagasoknir().length, 1, 'fyrirtaeki sótt: ' + u.felagasoknir().map((q) => q.sel).join(' | '));
  const f = u.window.KunnaLeit.finna({ sender_email: 'a@alfa.example', subject: '', snippet: '' }, []);
  assert.equal(f && f.coId, 1, 'fyrsti eftir id vinnur eins og áður (svarið kom raðað eftir nafni)');
});

test('endurnýjun sækir alltaf ferskt', async () => {
  const u = umhverfi();
  u.keyra('js/patches/114-unified-pos-search.js');
  u.tengja();
  u.timar.filter((t) => t.ms === 800).forEach((t) => t.f());
  await u.sidan();
  await u.window._upsRefreshCustomers();
  assert.equal(u.felagasoknir().length, 2);
});
