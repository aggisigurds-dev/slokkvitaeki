// Próf: Morgunskýrsla (565, 16.12.2026). Keyrsla: node --test test/morgunskyrsla.test.cjs
//
// Agnar 16.12.2026: „sett það sem er inní [Checklista 3] í popup box á þjónustuborðinu … daily report sem á að fara inn í
// factcheck scheduler". Það sem má ALDREI bila:
//   1. listinn er lesinn úr AppSettings `morgunskyrsla.atridi` — sér lykill sem morgunkeyrsla getur lesið beint;
//   2. ónýtar raðir (án id eða texta) teljast ekki og brjóta ekki gluggann;
//   3. færsla upp/niður breytir aðeins röðinni — ekkert atriði tapast eða tvöfaldast, og jaðrarnir eru óhreyfðir;
//   4. „Afrita lista" skilar númeruðum texta í réttri röð;
//   5. index.html hleður 565 Á UNDAN 553, annars sést hnappurinn ekki við fyrstu teikningu.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SKRA = path.join(__dirname, '..', 'js', 'patches', '565-morgunskyrsla.js');
const KODI = fs.readFileSync(SKRA, 'utf8');

function hlada(stillingar) {
  const geymt = stillingar || {};
  const AppSettings = { path: (k) => k.split('.').reduce((o, x) => (o == null ? undefined : o[x]), geymt), save: async () => true };
  const ctx = { AppSettings, console, document: { getElementById: () => null } };
  ctx.window = ctx;
  vm.runInNewContext(KODI, ctx, { filename: SKRA });
  return ctx.Morgunskyrsla;
}
const L = (...t) => t.map((x, i) => ({ id: 'a' + i, t: x }));

test('fjöldinn kemur úr AppSettings morgunskyrsla.atridi og ónýtar raðir teljast ekki', () => {
  assert.equal(hlada().fjoldi(), 0, 'enginn lykill → 0, ekkert hrun');
  const M = hlada({ morgunskyrsla: { atridi: [{ id: 'x', t: 'Kl 9. Sækja úr öllum pósthólfum' }, null, { t: 'án id' }, { id: 'y' }, { id: 7, t: 'Teya' }] } });
  assert.equal(M.fjoldi(), 2);
  assert.deepEqual(JSON.parse(JSON.stringify(M._prof.hreinsa([{ id: 7, t: 'Teya', star: 3 }]))), [{ id: '7', t: 'Teya' }], 'id verður strengur, aukareitir fara');
  assert.deepEqual(JSON.parse(JSON.stringify(M._prof.hreinsa('ekki fylki'))), []);
});

test('færsla upp og niður: röðin breytist, ekkert tapast, jaðrar standa', () => {
  const { faera } = hlada()._prof;
  const l = L('a', 'b', 'c');
  assert.deepEqual(faera(l, 'a1', -1).map((x) => x.t), ['b', 'a', 'c']);
  assert.deepEqual(faera(l, 'a1', 1).map((x) => x.t), ['a', 'c', 'b']);
  assert.equal(faera(l, 'a0', -1), l, 'efsta upp → óbreytt (sama fylki)');
  assert.equal(faera(l, 'a2', 1), l, 'neðsta niður → óbreytt');
  assert.equal(faera(l, 'nei', 1), l, 'óþekkt id → óbreytt');
  assert.deepEqual(l.map((x) => x.t), ['a', 'b', 'c'], 'upprunalega fylkinu er aldrei breytt');
});

test('Afrita lista: númeraður texti í réttri röð', () => {
  const { semTexti } = hlada()._prof;
  assert.equal(semTexti(L('  Sækja teya ', 'Ath tímaveru')), '1. Sækja teya\n2. Ath tímaveru');
  assert.equal(semTexti([]), '');
});

test('index.html hleður 565 á undan 553', () => {
  const index = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const a = index.indexOf('/js/patches/565-morgunskyrsla.js?v='), b = index.indexOf('/js/patches/553-stjornstod.js?v=');
  assert.ok(a > 0, '565 er í index.html');
  assert.ok(a < b, '565 kemur á undan 553');
});

// Agnar 16.12.2026 um fyrstu útgáfuna: „Þetta er ömurlegt" — ritill með stórum tökkum í stað skýrslu. Sjálfgefið er nú
// skýrslan: stutt heiti og svar, mæld fyrst, ómæld samanbrotin, engin innri auðkenni í textanum.
test('stutt heiti: tímaforskeyti og „Ath hvort" falla, hlutinn fram að tvípunkti, aldrei lengra en ein lína', () => {
  const { stuttHeiti } = hlada()._prof;
  assert.equal(stuttHeiti('Kl 9. Sækja úr öllum pósthólfum. Flokka burtu rusl.'), 'Sækja úr öllum pósthólfum');
  assert.equal(stuttHeiti('Drög-stöð: hvaða reikningsdrög eru tilbúin?'), 'Drög-stöð');
  assert.equal(stuttHeiti('Ath verk i vinnslu og senda reikninga, ath vinnublod'), 'Verk i vinnslu og senda reikninga');
  assert.equal(stuttHeiti('Uppdate um nýja skrada kostnadarrrikninga, og hvort linkad'), 'Nýja skrada kostnadarrrikninga');
  const langt = stuttHeiti('Eitthvađ létt function check á nýlegum breitingum i kerfinu og meira til');
  assert.ok(langt.length <= 47 && langt.endsWith('…'), langt);
  assert.equal(stuttHeiti(''), '');
});

test('skýrslan: mæld og ómæld aðskilin, auðkenni tekin út, atriði án svars bíður næstu keyrslu', () => {
  const { skipta, hreinsaAudkenni, skyrslaTexti } = hlada()._prof;
  assert.equal(hreinsaAudkenni('Brýnast eru Melissa (C1) og Alexey (C3).'), 'Brýnast eru Melissa og Alexey.');
  assert.equal(hreinsaAudkenni('Teya stemmir (TY, P1); 56 staðir (16 ný).'), 'Teya stemmir; 56 staðir (16 ný).');
  const svor = new Map([['a0', { stada: 'mælt', heiti: 'Teya á móti búð', texti: '−16.000 kr. (TY)' }], ['a1', { stada: 'ómælt', heiti: '', texti: 'Vantar: dagskrá.' }]]);
  const h = JSON.parse(JSON.stringify(skipta(L('Sækja teya', 'Staðir fyrir driver', 'Nýtt atriði'), svor)));
  assert.deepEqual(h.maeld, [{ heiti: 'Teya á móti búð', texti: '−16.000 kr.' }]);
  assert.deepEqual(h.omaeld.map((r) => r.heiti), ['Staðir fyrir driver', 'Nýtt atriði']);
  assert.match(h.omaeld[1].texti, /næstu morgunkeyrslu/);
  const t = skyrslaTexti('16.12 kl. 21:34', h);
  assert.match(t, /^Morgunskýrsla 16\.12 kl\. 21:34\n\n• Teya á móti búð: −16\.000 kr\.\n\nÓmælt: Staðir fyrir driver · Nýtt atriði$/);
});
