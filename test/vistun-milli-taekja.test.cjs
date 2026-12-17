// Próf: það sem notandi vistar helst á ÞJÓNINUM og sést í öðru tæki (verk 840ed3ce, 17.12.2026).
// Keyrsla: node --test test/vistun-milli-taekja.test.cjs
//
// Tvö „tæki" = tvö vm-samhengi með sitt eigið localStorage og sitt eigið eintak af AppSettings; þjónninn (app_settings.settings) er EITT
// hlutur sem hvort tæki sameinar inn í með sömu reglu og app_settings_merge (hlutir reit fyrir reit, null skrifast en eyðir engu).
//   1. Vaktlisti aðstoðarmanns (238): punktur úr einu tæki sést í hinu, eyðing fylgir (og lifnar ekki við), ónettengt tæki sendir upp
//      þegar það kemst á net, og gamall staðbundinn listi flyst á þjóninn einu sinni.
//   2. Athugasemdir á verkbeiðnar-tæki utan uttaeki (103): sama athugasemd í báðum tækjum, ósend texti tapast ekki, gömul staðbundin
//      athugasemd flyst upp.
//   3. Rýni 17.12.2026 (CUTS-A-WIRE): tæki með MISHEPPNAÐAN lestur (isLoaded() true, yfirlit tómt) sendir ALDREI upp það sem „vantar" í
//      yfirlitið — aðeins það sem notandinn gerði hér og beið (238: varanlegt bíðandi-mengi; 103: p=1), og gamalt staðbundið aðeins eftir
//      STAÐFESTAN lestur (AppSettings.serverRead()). Sönnunarprófin tvö (proof2 rýnis) eru neðst.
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
// lesturStadfestur: lestur þjónsins tókst í þessari síðuhleðslu (AppSettings.serverRead()). Tæki sem byrjar ónettengt hefur engan staðfestan
// lestur; saekja() með neti er vel heppnaður lestur. Tæki með `lesturStadfestur:false` og `isLoaded()` true er „hikstandi ræsingin".
function taeki(srv, { nettengt = true, ls = {}, lesturStadfestur = nettengt } = {}) {
  const geymsla = new Map(Object.entries(ls));
  const localStorage = {
    getItem: (k) => (geymsla.has(k) ? geymsla.get(k) : null), setItem: (k, v) => { geymsla.set(k, String(v)); }, removeItem: (k) => { geymsla.delete(k); },
    key: (i) => Array.from(geymsla.keys())[i] || null, get length() { return geymsla.size; },
  };
  const hlustendur = [];
  const T = { view: J(srv.settings), nettengt, geymsla, localStorage, vistanir: 0, lesturStadfestur };
  T.AppSettings = {
    isLoaded: () => true,
    serverRead: () => T.lesturStadfestur,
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
  T.saekja = () => { T.view = J(srv.settings); if (T.nettengt) T.lesturStadfestur = true; hlustendur.forEach((f) => f()); };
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

// ── 3. Rýni 17.12.2026 (CUTS-A-WIRE): „vantar í mitt yfirlit" er ekki „þjóninn vantar" ────────────────────────────────────────
// Sönnunarprófin (proof2 rýnis) eins og þau voru skrifuð — og sama próf gegn AppSettings án serverRead() (gamalt build).
function hikstandiVaktlisti(srv, opt) {
  srv.settings.adstod_watchlist = {
    w1: { id: 'w1', created_at: '2026-12-01T10:00:00.000Z', title: 'NYR texti úr tölvu', ts: 2000 },
    w2: null,
  };
  const gamallLs = [
    { id: 'w1', created_at: '2026-12-01T10:00:00.000Z', title: 'gamall texti', ts: 1000 },
    { id: 'w2', created_at: '2026-12-01T09:00:00.000Z', title: 'eyddur punktur' },
  ];
  const sima = taeki(srv, { ls: { adstod_watchlist_v1: JSON.stringify(gamallLs) }, lesturStadfestur: false });
  sima.view = {};   // lesturinn brást: yfirlitið er tómt þótt isLoaded() sé true
  if (opt && opt.gamallAppSettings) delete sima.AppSettings.serverRead;
  return sima;
}
for (const gamall of [false, true]) {
  test('PROOF 238' + (gamall ? ' (AppSettings án serverRead)' : '') + ': tæki með misheppnaðan lestur sendir hvorki gamlan punkt yfir nýrri útgáfu né vekur eyddan upp', async () => {
    const srv = thjonn();
    const sima = hikstandiVaktlisti(srv, { gamallAppSettings: gamall });
    const A = vaktlisti(sima);
    A.samraema(); await lotu();
    assert.equal(sima.vistanir, 0, 'ekkert skrif — hvorki við hleðslu né í hlustara');
    assert.equal(srv.settings.adstod_watchlist.w1.title, 'NYR texti úr tölvu');
    assert.equal(srv.settings.adstod_watchlist.w2, null);
  });
}
test('238: eftir að lesturinn kemst í gegn fær tækið nýju útgáfuna og eyðinguna — og sendir samt ekkert gamalt upp', async () => {
  const srv = thjonn();
  const sima = hikstandiVaktlisti(srv);
  const A = vaktlisti(sima);
  A.samraema(); await lotu();
  sima.saekja(); await lotu();                       // staðfestur lestur
  assert.equal(sima.vistanir, 0, 'ekkert skrif í samræmingunni — þjónninn þekkir bæði id-in');
  assert.deepEqual(J(A.loadWatch()).map((x) => x.title), ['NYR texti úr tölvu'], 'w1 uppfært, w2 (eytt annars staðar) horfið');
  assert.equal(srv.settings.adstod_watchlist.w1.title, 'NYR texti úr tölvu');
  assert.equal(srv.settings.adstod_watchlist.w2, null);
});
test('238: gamall staðbundinn listi bíður þar til lesturinn er staðfestur — ekki fyrr', async () => {
  const srv = thjonn();
  const gamall = [{ id: 'w_gamal1', created_at: '2026-10-01T10:00:00.000Z', status: 'open', category: 'rule', title: 'Frá því í október', severity: 'info' }];
  const sima = taeki(srv, { ls: { adstod_watchlist_v1: JSON.stringify(gamall) }, lesturStadfestur: false });
  const A = vaktlisti(sima);
  A.samraema(); await lotu();
  assert.equal(sima.vistanir, 0);
  assert.equal(srv.settings.adstod_watchlist, undefined);
  sima.saekja(); await lotu();                       // lesturinn tókst: þjónninn á ekkert → flutt einu sinni
  assert.equal(srv.settings.adstod_watchlist.w_gamal1.title, 'Frá því í október');
  const fyrir = sima.vistanir;
  A.samraema(); A.samraema(); await lotu();
  assert.equal(sima.vistanir, fyrir, 'og ekki aftur');
});
test('238: notandi bætir við á hikstandi tæki: AÐEINS nýi punkturinn fer upp — gömlu staðbundnu eintökin ekki', async () => {
  const srv = thjonn();
  const sima = hikstandiVaktlisti(srv);
  const A = vaktlisti(sima);
  A.addWatch({ title: 'Nýr punktur núna' });
  await lotu();
  const lyklar = Object.keys(srv.settings.adstod_watchlist);
  assert.equal(lyklar.length, 3, 'w1, w2 og nýi');
  assert.equal(srv.settings.adstod_watchlist.w1.title, 'NYR texti úr tölvu', 'w1 ósnert');
  assert.equal(srv.settings.adstod_watchlist.w2, null, 'w2 ósnert');
  assert.equal(srv.settings.adstod_watchlist[lyklar.find((k) => k !== 'w1' && k !== 'w2')].title, 'Nýr punktur núna');
  assert.equal(sima.localStorage.getItem('adstod_watchlist_pending_v1'), null, 'kvittað út þegar þjónninn tók við');
});
test('238: bíðandi breyting lifir endurræsingu tækisins (varanlegt mengi) og fer upp þegar lesturinn er staðfestur', async () => {
  const srv = thjonn();
  const sima = taeki(srv, { nettengt: false });
  const A = vaktlisti(sima);
  const p = A.addWatch({ title: 'Skráð án nets' });
  await lotu();
  assert.ok(JSON.parse(sima.localStorage.getItem('adstod_watchlist_pending_v1'))[p.id], 'bíður í localStorage');
  assert.equal(sima.vistanir, 1, 'ein tilraun, mistókst');
  // „endurræsing": nýtt eintak af patchinum á sama localStorage; netið er komið en lesturinn er ekki staðfestur enn
  sima.nettengt = true;
  const A2 = vaktlisti(sima);
  A2.samraema(); await lotu();
  assert.equal(sima.vistanir, 1, 'óstaðfestur lestur → ekkert sent');
  sima.saekja(); await lotu();
  assert.equal(srv.settings.adstod_watchlist[p.id].title, 'Skráð án nets');
  assert.equal(sima.localStorage.getItem('adstod_watchlist_pending_v1'), null);
});
test('238: eyðing án nets lifnar ekki við þegar þjónninn á punktinn enn — hún fer upp sem null', async () => {
  const srv = thjonn();
  const tolva = taeki(srv), sima = taeki(srv);
  const B = vaktlisti(tolva), A = vaktlisti(sima);
  const p = B.addWatch({ title: 'Á að hverfa' });
  await lotu(); sima.saekja();
  assert.deepEqual(ids(A.loadWatch()), ['Á að hverfa']);
  sima.nettengt = false;
  A.removeWatch(p.id);
  await lotu();
  assert.deepEqual(ids(A.loadWatch()), []);
  assert.ok(srv.settings.adstod_watchlist[p.id] && srv.settings.adstod_watchlist[p.id].title, 'þjónninn á hann enn (eyðingin komst ekki upp)');
  sima.nettengt = true; sima.saekja(); await lotu();
  assert.deepEqual(ids(A.loadWatch()), [], 'lifnaði ekki við');
  assert.equal(srv.settings.adstod_watchlist[p.id], null, 'eyðingin fór upp');
});
test('238: nýrri útgáfa annars tækis vinnur bíðandi breytingu á sama punkti', async () => {
  const srv = thjonn();
  const sima = taeki(srv, { nettengt: false });
  const A = vaktlisti(sima);
  const p = A.addWatch({ title: 'Staðbundin útgáfa' });
  await lotu();
  srv.settings.adstod_watchlist = { [p.id]: Object.assign({}, J(p), { title: 'Nýrri útgáfa úr tölvu', ts: Date.now() + 60000 }) };
  sima.nettengt = true; sima.saekja(); await lotu();
  assert.equal(srv.settings.adstod_watchlist[p.id].title, 'Nýrri útgáfa úr tölvu', 'ekki yfirskrifað');
  assert.deepEqual(ids(A.loadWatch()), ['Nýrri útgáfa úr tölvu']);
  assert.equal(sima.localStorage.getItem('adstod_watchlist_pending_v1'), null, 'biðin féll');
});

test('238: bíðandi punktur sem þjónninn á þegar (sama ts, lyklar í annarri röð eins og jsonb skilar) er kvittaður út — ekki sendur aftur', async () => {
  const srv = thjonn();
  const sima = taeki(srv, { nettengt: false });
  const A = vaktlisti(sima);
  const p = A.addWatch({ title: 'Komst upp um biðröð vistunar' });
  await lotu();
  const ts = JSON.parse(sima.localStorage.getItem('adstod_watchlist_pending_v1'))[p.id];
  const endurrodud = {}; Object.keys(J(p)).reverse().forEach((k) => { endurrodud[k] = p[k]; }); endurrodud.ts = ts;
  srv.settings.adstod_watchlist = { [p.id]: endurrodud };   // biðröð AppSettings sendi það á meðan
  sima.nettengt = true; sima.saekja(); await lotu();
  assert.equal(sima.vistanir, 1, 'ekkert nýtt skrif');
  assert.equal(sima.localStorage.getItem('adstod_watchlist_pending_v1'), null);
});

test('PROOF 103: tæki með misheppnaðan lestur sendir ekki gamla athugasemd (p=0) yfir nýrri texta annars tækis', async () => {
  for (const gamall of [false, true]) {
    const srv = thjonn();
    srv.settings.verkstaedi_linunotur = { 'SN-1': { t: 'NYR texti úr tölvu', ts: 2000 } };
    const sima = taeki(srv, { ls: { '_wra_line_note_SN-1': JSON.stringify({ t: 'gamall texti', p: 0 }) }, lesturStadfestur: false });
    sima.view = {};
    if (gamall) delete sima.AppSettings.serverRead;
    const A = linunotur(sima);
    A.linuFlytja(); await lotu();
    assert.equal(sima.vistanir, 0, 'ekkert skrif');
    assert.equal(srv.settings.verkstaedi_linunotur['SN-1'].t, 'NYR texti úr tölvu');
  }
});
test('103: p=0 er aldrei sent aftur — jafnvel með staðfestum lestri og yfirliti sem hefur ekki raðnúmerið', async () => {
  const srv = thjonn();
  const sima = taeki(srv, { ls: { '_wra_line_note_SN-1': JSON.stringify({ t: 'komið upp áður', p: 0 }) } });
  const A = linunotur(sima);
  A.linuFlytja(); await lotu();
  assert.equal(sima.vistanir, 0);
  assert.equal(srv.settings.verkstaedi_linunotur, undefined);
});
test('103: gömul staðbundin athugasemd bíður staðfests lesturs og flyst svo', async () => {
  const srv = thjonn();
  const sima = taeki(srv, { ls: { '_wra_line_note_SN-9': 'gamalt: skipta um ventil' }, lesturStadfestur: false });
  const A = linunotur(sima);
  A.linuFlytja(); await lotu();
  assert.equal(sima.vistanir, 0, 'óstaðfestur lestur → ekkert sent');
  assert.equal(A.linuNota('SN-9'), 'gamalt: skipta um ventil', 'sést samt í tækinu');
  sima.saekja(); A.linuFlytja(); await lotu();
  assert.equal(srv.settings.verkstaedi_linunotur['SN-9'].t, 'gamalt: skipta um ventil');
});
test('103: gamall staðbundinn texti yfirskrifar ekki athugasemd sem þjónninn á — hún helst og gamli textinn bætist aftan við', async () => {
  const srv = thjonn();
  srv.settings.verkstaedi_linunotur = { 'SN-9': { t: 'frá tölvunni', ts: 5000 } };
  const sima = taeki(srv, { ls: { '_wra_line_note_SN-9': 'gamalt úr síma' } });
  const A = linunotur(sima);
  A.linuFlytja(); await lotu();
  assert.equal(srv.settings.verkstaedi_linunotur['SN-9'].t, 'frá tölvunni\n\ngamalt úr síma');
  assert.equal(A.linuNota('SN-9'), 'frá tölvunni\n\ngamalt úr síma');
  const fyrir = sima.vistanir;
  A.linuFlytja(); await lotu();
  assert.equal(sima.vistanir, fyrir, 'ekki aftur');
});
test('103: gamall texti sem þjónninn á þegar (eins eða innifalinn) er ekki sendur', async () => {
  const srv = thjonn();
  srv.settings.verkstaedi_linunotur = { 'SN-9': { t: 'a\n\nb', ts: 5000 } };
  const sima = taeki(srv, { ls: { '_wra_line_note_SN-9': 'b' } });
  const A = linunotur(sima);
  A.linuFlytja(); await lotu();
  assert.equal(sima.vistanir, 0);
  assert.equal(A.linuNota('SN-9'), 'a\n\nb');
});
test('103: texti sem komst ekki upp (p=1) bíður staðfests lesturs og fer svo upp með tímanum sem notandinn skrifaði hann', async () => {
  const srv = thjonn();
  const sima = taeki(srv, { nettengt: false });
  const A = linunotur(sima);
  const fyrir = Date.now();
  assert.equal(await A.linuVista('SN-1', 'skrifað án nets'), false);
  sima.nettengt = true;                              // net komið, lestur ekki staðfestur enn
  A.linuFlytja(); await lotu();
  assert.equal(sima.vistanir, 0, 'engin tilraun fyrr en lestur þjónsins er staðfestur (netvörður 17.12.2026)');
  assert.equal(srv.settings.verkstaedi_linunotur, undefined);
  sima.saekja(); A.linuFlytja(); await lotu();
  assert.equal(srv.settings.verkstaedi_linunotur['SN-1'].t, 'skrifað án nets');
  assert.ok(srv.settings.verkstaedi_linunotur['SN-1'].ts >= fyrir && srv.settings.verkstaedi_linunotur['SN-1'].ts <= Date.now(), 'ts = skrifað, ekki sent');
  assert.equal(JSON.parse(sima.localStorage.getItem('_wra_line_note_SN-1')).p, 0);
});
test('103: kvittun fyrir eldri texta yfirskrifar ekki nýrri texta sem notandinn skrifaði á meðan sending var á lofti', async () => {
  const srv = thjonn();
  const sima = taeki(srv);
  const upphaflegt = sima.AppSettings.save;
  let sleppa;
  sima.AppSettings.save = (patch) => new Promise((r) => { sleppa = () => r(upphaflegt(patch)); });
  const A = linunotur(sima);
  const fyrri = A.linuVista('SN-1', 'fyrri');        // á lofti
  sima.localStorage.setItem('_wra_line_note_SN-1', JSON.stringify({ t: 'nýrri', p: 1, ts: Date.now() + 5 }));   // notandinn skrifar aftur
  sleppa(); await fyrri; await lotu();
  const l = JSON.parse(sima.localStorage.getItem('_wra_line_note_SN-1'));
  assert.equal(l.t, 'nýrri');
  assert.equal(l.p, 1, 'og enn bíðandi — ekki merkt komið upp');
});
