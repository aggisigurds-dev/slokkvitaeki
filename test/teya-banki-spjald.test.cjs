// Próf: kortið „Teya: posinn á móti bankanum" (576) í Kröfu yfirliti (16.12.2026, Verkefnalisti 12ba9ff2). Tilbúin gögn.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const les = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

// Lágmarks-DOM: details-hnúturinn með tveimur innri reitum.
function hnutur() {
  const reitir = { '._teya-stutt': { textContent: '' }, '._teya-efni': { innerHTML: '' } };
  return { style: {}, reitir, addEventListener() {}, querySelector: (s) => reitir[s] };
}
async function keyra(svar) {
  const kort = [];
  const host = { querySelector: (s) => (s === '._teya-banki' ? kort[0] || null : null), appendChild: (e) => kort.push(e) };
  const main = { querySelector: (s) => (s === '.app-main' ? host : null) };
  const kollud = [];
  const window = {};
  vm.runInNewContext(les('js/patches/576-teya-banki.js'), { window, document: { createElement: hnutur, querySelectorAll: () => kort },
    fetch: async (u) => { kollud.push(u); return svar; }, Date, Promise, String, Math });
  window.TeyaBanki.setja(main);
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
  window.TeyaBanki.setja(main);   // endurteikning: ekkert annað kort, ekkert nýtt kall
  return { kort, kollud };
}

test('kortið sýnir hvað stemmir, hvað bíður og hvað vantar', async () => {
  const gogn = { yfirlit: { fra: '2026-12-01', til: '2026-12-08', bankTil: '2026-12-08', sala: 30000, thoknun: 300, posaleiga: 1000, endurgreitt: 0, lagt: 18800, umfram: 0, bidur: 9900, vantar: 0 },
    dagar: [{ d: '2026-12-08', sala: 10000, lagt: 0, stada: 'bidur', vantar: 9900 }, { d: '2026-12-01', sala: 20000, lagt: 18800, stada: 'greitt', greitt_dags: '2026-12-02', vantar: 0 }] };
  const { kort, kollud } = await keyra({ ok: true, json: async () => gogn });
  assert.equal(kort.length, 1);
  assert.deepEqual(kollud, ['https://brunaholf.netlify.app/api/teya-banki']);
  assert.match(kort[0].reitir['._teya-stutt'].textContent, /✓ stemmir, bankagögn til 08\.12 · 9\.900 kr bíða/);
  const h = kort[0].reitir['._teya-efni'].innerHTML;
  assert.match(h, /Posaleiga dregin af uppgjöri[\s\S]*−1\.000 kr/);
  assert.match(h, /bíður banka/);
  assert.match(h, /✓ 02\.12/);
});

test('mismunur sést í hausnum; villa er sögð en ekki sýnd sem „stemmir“', async () => {
  const gogn = { yfirlit: { bankTil: '2026-12-08', vantar: 2000, bidur: 0, sala: 0, thoknun: 0, posaleiga: 0, lagt: 0, umfram: 0 }, dagar: [] };
  assert.match((await keyra({ ok: true, json: async () => gogn })).kort[0].reitir['._teya-stutt'].textContent, /⚠ vantar 2\.000 kr/);
  const villa = await keyra({ ok: false, status: 401, json: async () => ({}) });
  assert.match(villa.kort[0].reitir['._teya-stutt'].textContent, /náðist ekki/);
});

test('Kröfu yfirlit (166) setur kortið eftir teikningu og index.html hleður 576', () => {
  assert.match(les('js/patches/166-krofu-yfirlit.js'), /TeyaBanki\.setja\(main\)/);
  assert.match(les('index.html'), /576-teya-banki\.js\?v=/);
});
