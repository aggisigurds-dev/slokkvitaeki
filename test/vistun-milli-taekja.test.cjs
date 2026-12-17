// Próf: það sem notandi vistar helst á ÞJÓNINUM og sést í öðru tæki (verk 840ed3ce, 17.12.2026).
// Keyrsla: node --test test/vistun-milli-taekja.test.cjs
//
// Tvö „tæki" = tvö vm-samhengi með sitt eigið localStorage og sitt eigið eintak af AppSettings; þjónninn (app_settings.settings) er EITT
// hlutur sem hvort tæki sameinar inn í með sömu reglu og app_settings_merge (hlutir reit fyrir reit, null skrifast en eyðir engu).
//   1. Vaktlisti aðstoðarmanns (238): punktur úr einu tæki sést í hinu, eyðing fylgir (og lifnar ekki við), ónettengt tæki sendir upp
//      þegar það kemst á net, og gamall staðbundinn listi flyst á þjóninn einu sinni.
//   2. Athugasemdir á verkbeiðnar-tæki utan uttaeki (103): sama athugasemd í báðum tækjum, ósend texti tapast ekki, gömul staðbundin
//      athugasemd flyst upp.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROT = path.join(__dirname, '..');
const les = (f) => fs.readFileSync(path.join(ROT, f), 'utf8').replace(/\r\n/g, '\n');
function blokk(s, fra, til) { const i = s.indexOf(fra), j = s.indexOf(til, i); assert.ok(i >= 0 && j > i, 'fann ekki ' + fra); return s.slice(i, j); }
const J = (x) => JSON.parse(JSON.stringify(x));
const lotu = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r)); };

// ── hermdur þjónn og tæki ─────────────────────────────────────────────────────────────────────────────────────────────────
function deepMerge(a, b) {
  if (b === null || typeof b !== 'object' || Array.isArray(b)) return b;
  const ut = Object.assign({}, a && typeof a === 'object' && !Array.isArray(a) ? a : {});
  Object.keys(b).forEach((k) => { ut[k] = deepMerge(ut[k], b[k]); });
  return ut;
}
function thjonn() { return { settings: {} }; }
function taeki(srv, { nettengt = true, ls = {} } = {}) {
  const geymsla = new Map(Object.entries(ls));
  const localStorage = {
    getItem: (k) => (geymsla.has(k) ? geymsla.get(k) : null), setItem: (k, v) => { geymsla.set(k, String(v)); }, removeItem: (k) => { geymsla.delete(k); },
    key: (i) => Array.from(geymsla.keys())[i] || null, get length() { return geymsla.size; },
  };
  const hlustendur = [];
  const T = { view: J(srv.settings), nettengt, geymsla, localStorage, vistanir: 0 };
  T.AppSettings = {
    isLoaded: () => true,
    path: (k) => T.view[k],
    onChange: (f) => { hlustendur.push(f); },
    save: async (patch) => {
      T.vistanir++;
      if (!T.nettengt) return false;
      srv.settings = deepMerge(srv.settings, J(patch));
      T.view = deepMerge(T.view, J(patch));
      hlustendur.forEach((f) => f());
      return true;
    },
  };
  // önnur tæki hafa breytt þjóninum → þetta tæki les hann (eins og við opnun eða endurnýjun)
  T.saekja = () => { T.view = J(srv.settings); hlustendur.forEach((f) => f()); };
  return T;
}

// ── 1. Vaktlisti aðstoðarmanns ───────────────────────────────────────────────────────────────────────────────────────────
function vaktlisti(T) {
  const ctx = {
    AppSettings: T.AppSettings, localStorage: T.localStorage, Date, JSON, Object, Array, String, Number, Math, Promise, setTimeout: () => 0, console: { log() {}, warn() {} },
    document: { getElementById: () => null }, PANEL_ID: '_ad-panel', WATCH_KEY: 'adstod_watchlist_v1',
    updateBadge() {}, renderPanel() {}, refreshMarkers() {},
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  const s = les('js/patches/238-adstod-banner.js');
  const kodi = "const WATCH_KEY = 'adstod_watchlist_v1', PANEL_ID = '_ad-panel';\n" +
    blokk(s, '  function newId()', '  // Detect what the user is currently looking at') +   // newId, nowISO, loadWatch, samstilling, saveWatch (í þessari röð)
    blokk(s, '  function addWatch(partial)', '  function exportJSON()') +
    ';this.api={ addWatch, removeWatch, loadWatch, samraema };';
  vm.runInContext(kodi, ctx, { filename: '238-blokk.js' });
  return ctx.api;
}
const ids = (a) => J(a).map((x) => x.title).sort();

test('238: punktur sem er skráður í einu tæki sést í hinu og er líka á þjóninum', async () => {
  const srv = thjonn();
  const sima = taeki(srv), tolva = taeki(srv);
  const A = vaktlisti(sima), B = vaktlisti(tolva);
  A.addWatch({ title: 'Athuga Ármúla 8', category: 'remind' });
  await lotu();
  assert.equal(Object.keys(srv.settings.adstod_watchlist).length, 1, 'kominn á þjóninn');
  tolva.saekja();
  assert.deepEqual(ids(B.loadWatch()), ['Athuga Ármúla 8']);
  assert.equal(B.loadWatch()[0].status, 'open');
});

test('238: eyðing í öðru tækinu fylgir — og punkturinn lifnar ekki við þegar fyrra tækið samræmir', async () => {
  const srv = thjonn();
  const sima = taeki(srv), tolva = taeki(srv);
  const A = vaktlisti(sima), B = vaktlisti(tolva);
  const p = A.addWatch({ title: 'Gamall punktur' });
  A.addWatch({ title: 'Annar punktur' });
  await lotu(); tolva.saekja();
  B.removeWatch(p.id);
  await lotu();
  sima.saekja();
  assert.deepEqual(ids(A.loadWatch()), ['Annar punktur']);
  assert.equal(srv.settings.adstod_watchlist[p.id], null, 'eyðing er null-gildi á þjóninum');
  A.samraema(); await lotu();
  assert.equal(srv.settings.adstod_watchlist[p.id], null, 'og er ekki skrifaður aftur upp');
  assert.deepEqual(ids(A.loadWatch()), ['Annar punktur']);
});

test('238: tæki án nets: punkturinn stendur í tækinu og fer upp þegar tengingin kemur — ekkert glatast hjá hinu tækinu', async () => {
  const srv = thjonn();
  const sima = taeki(srv, { nettengt: false }), tolva = taeki(srv);
  const A = vaktlisti(sima), B = vaktlisti(tolva);
  A.addWatch({ title: 'Skráð án nets' });
  B.addWatch({ title: 'Skráð í tölvu' });
  await lotu();
  assert.deepEqual(ids(A.loadWatch()), ['Skráð án nets'], 'sést strax í tækinu sjálfu');
  sima.nettengt = true; sima.saekja(); A.samraema(); await lotu();
  tolva.saekja();
  assert.deepEqual(ids(B.loadWatch()), ['Skráð án nets', 'Skráð í tölvu']);
  assert.deepEqual(ids(A.loadWatch()), ['Skráð án nets', 'Skráð í tölvu']);
});

test('238: gamall staðbundinn listi (frá því fyrir samstillingu) flyst á þjóninn og sést í hinu tækinu', async () => {
  const srv = thjonn();
  const gamall = [{ id: 'w_gamal1', created_at: '2026-10-01T10:00:00.000Z', status: 'open', category: 'rule', title: 'Frá því í október', severity: 'info' }];
  const sima = taeki(srv, { ls: { adstod_watchlist_v1: JSON.stringify(gamall) } }), tolva = taeki(srv);
  const A = vaktlisti(sima), B = vaktlisti(tolva);
  A.samraema(); await lotu();
  tolva.saekja();
  assert.deepEqual(ids(B.loadWatch()), ['Frá því í október']);
});

test('238: fylgir lestrinum í 237 og 239: skyndiminnið (adstod_watchlist_v1) uppfærist í hinu tækinu', async () => {
  const srv = thjonn();
  const sima = taeki(srv), tolva = taeki(srv);
  const A = vaktlisti(sima); vaktlisti(tolva);
  A.addWatch({ title: 'Til 237', target_kind: 'customer', target_value: '42' });
  await lotu(); tolva.saekja();
  const lesid = JSON.parse(tolva.localStorage.getItem('adstod_watchlist_v1'));   // nákvæmlega það sem 237 og 239 gera
  assert.equal(lesid.length, 1);
  assert.equal(lesid[0].target_value, '42');
});

test('238: samræming veldur ekki lykkju (vistun → onChange → samræming sendir ekki aftur það sem komið er upp)', async () => {
  const srv = thjonn();
  const sima = taeki(srv);
  const A = vaktlisti(sima);
  A.addWatch({ title: 'Eitt' });
  await lotu();
  const fyrir = sima.vistanir;
  A.samraema(); A.samraema(); await lotu();
  assert.equal(sima.vistanir, fyrir, 'ekkert nýtt til að senda');
});

// ── 2. Athugasemdir á verkbeiðnar-tæki sem eru ekki í uttaeki ────────────────────────────────────────────────────────────────
function linunotur(T) {
  const ctx = { AppSettings: T.AppSettings, localStorage: T.localStorage, Date, JSON, Object, Promise, String, setTimeout: () => 0 };
  ctx.window = ctx;
  vm.createContext(ctx);
  const s = les('js/patches/103-workshop-row-actions.js');
  vm.runInContext(blokk(s, "  const LINU_SRV = 'verkstaedi_linunotur';", '  (function linuTengja() {') + ';this.api={ linuNota, linuVista, linuFlytja };', ctx, { filename: '103-blokk.js' });
  return ctx.api;
}

test('103: athugasemd á verkbeiðnar-tæki vistast á þjóninum og sést í hinu tækinu', async () => {
  const srv = thjonn();
  const a = taeki(srv), b = taeki(srv);
  const A = linunotur(a), B = linunotur(b);
  assert.equal(await A.linuVista('SN-1', '[17.12. · Siggi] Vantar að endurhlaða'), true);
  b.saekja();
  assert.equal(B.linuNota('SN-1'), '[17.12. · Siggi] Vantar að endurhlaða');
  assert.equal(B.linuNota('SN-2'), '', 'önnur tæki eru ósnert');
  assert.equal(srv.settings.verkstaedi_linunotur['SN-1'].t, '[17.12. · Siggi] Vantar að endurhlaða');
});

test('103: viðbót frá hinu tækinu byggir ofan á það sem þjónninn á; athugasemdir á ólíkum tækjum glata aldrei hver annarri', async () => {
  const srv = thjonn();
  const a = taeki(srv), b = taeki(srv);
  const A = linunotur(a), B = linunotur(b);
  await A.linuVista('SN-1', 'fyrsta');
  await B.linuVista('SN-2', 'á öðru tæki');
  b.saekja(); a.saekja();
  const fyrri = B.linuNota('SN-1');
  await B.linuVista('SN-1', fyrri + '\n\nönnur');
  a.saekja();
  assert.equal(A.linuNota('SN-1'), 'fyrsta\n\nönnur');
  assert.equal(A.linuNota('SN-2'), 'á öðru tæki');
});

test('103: texti sem komst ekki upp (ekkert net) stendur í tækinu og er ekki yfirskrifaður af þjóninum; fer upp þegar net kemur', async () => {
  const srv = thjonn();
  await linunotur(taeki(srv)).linuVista('SN-1', 'eldri frá þjóninum');
  const a = taeki(srv, { nettengt: false }), b = taeki(srv);
  const A = linunotur(a), B = linunotur(b);
  a.saekja();
  assert.equal(await A.linuVista('SN-1', 'ný breyting án nets'), false);
  assert.equal(A.linuNota('SN-1'), 'ný breyting án nets', 'tækið sýnir það sem notandinn skrifaði');
  a.nettengt = true; a.saekja();
  assert.equal(A.linuNota('SN-1'), 'ný breyting án nets', 'þjónninn á eldri texta — hann yfirskrifar ekki bið');
  A.linuFlytja(); await lotu();
  b.saekja();
  assert.equal(B.linuNota('SN-1'), 'ný breyting án nets');
});

test('103: gömul staðbundin athugasemd (hreinn texti í localStorage) flyst á þjóninn og sést í hinu tækinu', async () => {
  const srv = thjonn();
  const a = taeki(srv, { ls: { '_wra_line_note_SN-9': 'gamalt: skipta um ventil' } }), b = taeki(srv);
  const A = linunotur(a), B = linunotur(b);
  assert.equal(A.linuNota('SN-9'), 'gamalt: skipta um ventil');
  A.linuFlytja(); await lotu();
  b.saekja();
  assert.equal(B.linuNota('SN-9'), 'gamalt: skipta um ventil');
  assert.equal(JSON.parse(a.localStorage.getItem('_wra_line_note_SN-9')).p, 0, 'merkt komin upp');
});

test('103: textinn „vistast staðbundið" er farinn úr viðmótinu', () => {
  const s = les('js/patches/103-workshop-row-actions.js').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');   // athugasemdir ekki taldar
  assert.ok(!/vistuð staðbundið|vistast staðbundið/.test(s));
  assert.ok(!/localStorage\.setItem\(lsKey/.test(s));
});
