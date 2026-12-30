// Þjónustugátt, Kostnaðaryfirlit: 2023-dálkur þar sem gögn eru til (verk e8914fbe, 17.12.2026). Keyrsla: node --test test/gatt-kostnadur-ar.test.cjs
//
// AF HVERJU: taflan sýndi aðeins [í ár − 2 … í ár], svo reikningar frá 2023 voru í gáttinni en ekki í yfirlitinu. Nú bætast eldri ár (aftur til
// 2023) við AÐEINS þegar færslur eru á því ári, og aldrei fleiri en fjórir ársdálkar. Prófið keyrir gatt/vidbot.js sjálft (engin afrit af rökunum)
// með tilbúinni gátt og föstum degi; öll gögn eru tilbúin (engin raunveruleg nöfn, kennitölur eða upphæðir).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const KODI = fs.readFileSync(path.join(__dirname, '..', 'gatt', 'vidbot.js'), 'utf8');

// Gátt með gefnum gögnum; `nu` er „í dag" (fastur dagur svo prófið ráðist ekki af klukkunni).
function gatt(nu, gogn) {
  const eignir = [{ id: 1, nafn: 'Prufuhús A' }, { id: 2, nafn: 'Prufuhús B' }];
  const reitir = {};
  const FastDate = class extends Date { constructor(...a) { if (a.length) super(...a); else super(nu + 'T12:00:00Z'); } static now() { return new Date().getTime(); } };
  const G = {
    state: { data: Object.assign({ buildings: eignir, eignir_utan: [], invoices: [], skrar: [], account: {} }, gogn), demo: false, open: false },
    synOf: () => ({ kostnadur: true }), eignAfId: (id) => eignir.filter((e) => e.id === id)[0] || null,
    svgIc: () => '', toast() {}, SLUG: () => '', vistaBlob() {},
  };
  const ctx = {
    window: { Gatt: G }, document: { addEventListener() {}, querySelector: (s) => (reitir[s] = reitir[s] || { innerHTML: '', classList: { contains: () => true } }) },
    Date: FastDate, console, Math, JSON, String, Number, Object, Array, isFinite, parseInt, encodeURIComponent, Promise, Blob: function () {}, URL: {}, Image: function () {}, fetch: async () => ({}),
  };
  vm.createContext(ctx);
  vm.runInContext(KODI, ctx);
  return {
    // Taflan á vinnusvæðinu (allar eignir) og taflan á eignasíðu b.
    yfirlit() { ctx.window.GattVidbot.render((id) => id === 'vs-kostnadur'); return reitir['#vs-kostnadur'].innerHTML; },
    eign(b) { return ctx.window.GattVidbot.eignHtml(b); },
  };
}
const haus = (html) => [...html.matchAll(/<th>(\d{4})<\/th>/g)].map((m) => +m[1]);
const reikn = (nr, bygging, dags, upphaed) => ({ nr, bygging, dags, ar: +dags.slice(0, 4), upphaed });

test('2023 birtist þegar til eru reikningar frá 2023 — og er á undan 2024', () => {
  const g = gatt('2026-12-17', { invoices: [reikn('R-1', 'Prufuhús A', '2023-04-02', 12345), reikn('R-2', 'Prufuhús B', '2023-09-10', 54321), reikn('R-3', 'Prufuhús A', '2024-03-01', 1000), reikn('R-4', 'Prufuhús A', '2025-03-01', 2000), reikn('R-5', 'Prufuhús A', '2026-03-01', 3000)] });
  const h = g.yfirlit();
  assert.deepEqual(haus(h), [2023, 2024, 2025, 2026]);
  assert.match(h, /<td>Prufuhús A<\/td><td>12\.345 kr<\/td><td>1\.000 kr<\/td><td>2\.000 kr<\/td><td><b>3\.000 kr<\/b><\/td>/);
  assert.match(h, /<td>Prufuhús B<\/td><td>54\.321 kr<\/td><td>—<\/td><td>—<\/td><td><b>—<\/b><\/td>/);
  assert.match(h, /Samtals<\/td><td>66\.666 kr<\/td>/, 'samtala 2023 er summa beggja eigna');
  assert.match(h, /2 eignir · 3\.000 kr á þessu ári/, 'yfirskriftin telur enn þetta ár');
});

test('án gagna frá 2023 er taflan eins og áður (þrjú ár)', () => {
  const h = gatt('2026-12-17', { invoices: [reikn('R-4', 'Prufuhús A', '2025-03-01', 2000), reikn('R-5', 'Prufuhús A', '2026-03-01', 3000)] }).yfirlit();
  assert.deepEqual(haus(h), [2024, 2025, 2026]);
});

test('ár fyrir 2023 koma aldrei fram', () => {
  const h = gatt('2026-12-17', { invoices: [reikn('R-0', 'Prufuhús A', '2022-12-31', 5000), reikn('R-5', 'Prufuhús A', '2026-03-01', 3000)] }).yfirlit();
  assert.deepEqual(haus(h), [2024, 2025, 2026]);
});

test('eigin kostnaður á 2023 telst líka', () => {
  const h = gatt('2026-12-17', { skrar: [{ id: 9, tegund: 'kostnadur', fid: 1, gogn: { dags: '2023-06-01', upphaed: 70000, lysing: 'Viðgerð' } }], invoices: [reikn('R-5', 'Prufuhús A', '2026-03-01', 3000)] }).yfirlit();
  assert.deepEqual(haus(h), [2023, 2024, 2025, 2026]);
  assert.match(h, /<td>70\.000 kr<\/td>/);
});

test('aldrei fleiri en fjórir ársdálkar: árið eftir fellur 2023 út', () => {
  const inv = [2023, 2024, 2025, 2026, 2027].map((a, i) => reikn('R-' + i, 'Prufuhús A', a + '-03-01', 1000 * (i + 1)));
  assert.deepEqual(haus(gatt('2026-12-17', { invoices: inv }).yfirlit()), [2023, 2024, 2025, 2026]);
  assert.deepEqual(haus(gatt('2027-01-05', { invoices: inv }).yfirlit()), [2024, 2025, 2026, 2027]);
});

test('eignasíða: 2023 sést aðeins hjá eign sem á færslur á því ári', () => {
  const g = gatt('2026-12-17', { invoices: [reikn('R-1', 'Prufuhús A', '2023-04-02', 12345), reikn('R-5', 'Prufuhús B', '2026-03-01', 3000)] });
  const a = g.eign({ id: 1, nafn: 'Prufuhús A' }), b = g.eign({ id: 2, nafn: 'Prufuhús B' });
  assert.deepEqual(haus(a), [2023, 2024, 2025, 2026]);
  assert.deepEqual(haus(b), [2024, 2025, 2026]);
  assert.ok(!/Prufuhús B<\/td>/.test(a) && !/12\.345/.test(b), 'eign sér ekki tölur annarrar eignar');
});

test('upphæð með vsk fer óbreytt í dálkinn og reikningur án árs/dagsetningar er sleppt', () => {
  const h = gatt('2026-12-17', { invoices: [{ nr: 'R-7', bygging: 'Prufuhús A', dags: null, ar: null, upphaed: 999 }, reikn('R-5', 'Prufuhús A', '2026-03-01', 3000)] }).yfirlit();
  assert.ok(!/999 kr/.test(h));
  assert.deepEqual(haus(h), [2024, 2025, 2026]);
});
