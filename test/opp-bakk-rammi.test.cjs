// Próf: bakk í öppunum þegar iframe-síða er opin (Öpp-villa 3, 16.12.2026).
//   node --test test/opp-bakk-rammi.test.cjs
// Mælt í símahermi á lifandi appinu: sýnin undir iframe-ramma heldur .active, og 348 skrifaði hana yfir #f-<lykill>
// innan sekúndu — iframe-síðan fékk enga bakk-færslu.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const K348 = fs.readFileSync(path.join(__dirname, '..', 'js/patches/348-view-hash-sync.js'), 'utf8');

function hlada({ hash, rammi, syn = 'sala' }) {
  const hlustarar = {};
  const skrif = [];
  const leit = [];
  const location = { hash };
  const w = { console, Date, setTimeout: (f) => { leit.push(f); return 1; }, setInterval: () => 1, location };
  w.window = w;
  w.addEventListener = (ev, f) => { (hlustarar[ev] = hlustarar[ev] || []).push(f); };
  w.history = { replaceState: (a, b, u) => { skrif.push(u); location.hash = u; } };
  w.MutationObserver = function () { this.observe = () => {}; };
  w.document = {
    readyState: 'complete', body: {},
    querySelector: (s) => (s === '.view.active' ? { id: 'view-' + syn } : null),
    getElementById: (id) => (id === '_app-frame' && rammi ? { style: { display: rammi } } : null),
  };
  vm.runInNewContext(K348, w);
  const kveikja = (ev) => (hlustarar[ev] || []).forEach((f) => f({}));
  return { sync: w.ViewHashSync.sync, skrif, location, leit, kveikja };
}

test('348: meðan iframe-ramminn sést á 261 slóðina — #f-<lykill> stendur', () => {
  const s = hlada({ hash: '#f-br-maeting', rammi: 'block' });
  s.kveikja('pointerdown'); s.sync();
  assert.deepStrictEqual(s.skrif, []);
  assert.strictEqual(s.location.hash, '#f-br-maeting');
});

test('348: falinn rammi → slóðin leiðrétt á virku sýnina eins og áður', () => {
  const s = hlada({ hash: '#f-br-maeting', rammi: 'none', syn: 'vasinn' });
  s.kveikja('pointerdown'); s.sync();
  assert.deepStrictEqual(s.skrif, ['#vasinn']);
});

test('348: utan appa (enginn rammi) er hegðunin óbreytt', () => {
  const s = hlada({ hash: '#sala', rammi: null, syn: 'opp' });
  s.kveikja('pointerdown'); s.sync();
  assert.deepStrictEqual(s.skrif, ['#opp']);
});

test('348: popstate þaggar — hashchange kemur á eftir og rammann er enn ekki búið að opna', () => {
  const s = hlada({ hash: '#f-br-krofur', rammi: 'none', syn: 'arsskodun' });
  s.kveikja('pointerdown'); s.kveikja('popstate'); s.sync();
  assert.deepStrictEqual(s.skrif, []);
});

test('348: endurhleðsla á #f-<lykill> leitar ekki að sýn sem er ekki til', () => {
  const s = hlada({ hash: '#f-br-krofur', rammi: null });
  assert.strictEqual(s.leit.length, 0, 'restoreLateView á ekki að byrja fyrir iframe-slóð');
});

// ── Öpp-villa 1: sýnir sem vefja switchView ytra við 261 og skila án þess að kalla áfram ──────────────────────────────
const S261 = fs.readFileSync(path.join(__dirname, '..', 'js/patches/261-app-profiles.js'), 'utf8');
function skel({ bootLidid = true } = {}) {
  const i = S261.indexOf('  function merkjaFlipa(k) {');
  const j = S261.indexOf('  // Sýnin sem sést núna', i);
  assert.ok(i > 0 && j > i, 'ysti vafningurinn fannst ekki í 261');
  const ATH = { falinn: 0, flipi: '' };
  const PAGES = { bord: {}, sala: {}, vasinn: {}, 'br-maeting': { url: 'x' } };
  const w = { Date, ACTIVE: 'verkefni', _curPage: 'br-maeting', _bootAt: bootLidid ? Date.now() - 13000 : Date.now(), ATH };
  w.window = w;
  w.isStandalone = () => false;
  w.pageByKey = (k) => PAGES[k] || null;
  w.leyfdarSidur = () => Object.keys(PAGES);
  w.hideFrame = () => { ATH.falinn++; };
  w.document = { getElementById: () => ({ querySelectorAll: () => Object.keys(PAGES).map((k) => ({ dataset: { k }, classList: { toggle: (c, on) => { if (on) ATH.flipi = k; } } })) }) };
  w.kalladInnra = [];
  w.App = { switchView: (v) => { w.kalladInnra.push(v); } };   // styttir sér leið: grein 261 keyrir aldrei
  vm.createContext(w);
  vm.runInContext(S261.slice(i, j), w);
  return w;
}

test('261: sýn sem 261 sér ekki — ramminn víkur og flipaljósið fylgir', () => {
  const w = skel(); w.festaYsta(); w.App.switchView('vasinn');
  assert.strictEqual(w.ATH.falinn, 1); assert.strictEqual(w.ATH.flipi, 'vasinn'); assert.strictEqual(w._curPage, 'vasinn');
  assert.deepStrictEqual(w.kalladInnra, ['vasinn']);
});

test("261: 'verkbord' er sama síða og 'bord'", () => {
  const w = skel(); w.festaYsta(); w.App.switchView('verkbord');
  assert.strictEqual(w._curPage, 'bord'); assert.strictEqual(w.ATH.flipi, 'bord');
});

test('261: keyrði grein 261 (innar í keðjunni) tekur ysti vafningurinn ekki við', () => {
  const w = skel(); w.App.switchView = () => { w._sedd++; }; w.festaYsta(); w.App.switchView('vasinn');
  assert.strictEqual(w.ATH.falinn, 0); assert.strictEqual(w._curPage, 'br-maeting');
});

test('261: ræsilásinn, síður utan appsins og iframe-síður eru ósnert', () => {
  const a = skel({ bootLidid: false }); a.festaYsta(); a.App.switchView('vasinn'); assert.strictEqual(a.ATH.falinn, 0);
  const b = skel(); b.festaYsta(); b.App.switchView('samningar'); b.App.switchView('br-maeting');
  assert.strictEqual(b.ATH.falinn, 0); assert.strictEqual(b._curPage, 'br-maeting');
});

test('261: annar vafningur sem keppir um ysta lagið staflast ekki endalaust (495)', () => {
  const w = skel();
  for (let n = 0; n < 20; n++) { w.festaYsta(); const inn = w.App.switchView; w.App.switchView = function (v) { return inn.apply(this, arguments); }; }
  assert.strictEqual(w._ystiTilraunir, 4);
});

// ── Öpp-villa 4: fyrirtæki opnast um _openCompanySafe á síðum sem öpp án 'companies' bera ─────────────────────────────
test('237 · 238 · 240 · 369: _openCompanySafe kemur á undan switchView(companies)', () => {
  for (const f of ['237-customer-brief', '238-adstod-banner', '240-reikninga-postur', '369-krofu-vinnugluggi']) {
    const s = fs.readFileSync(path.join(__dirname, '..', 'js/patches/' + f + '.js'), 'utf8');
    const ut = s.indexOf("switchView('companies')");
    const orugg = s.indexOf('window._openCompanySafe(');
    assert.ok(orugg > 0 && orugg < ut, f + ': switchView(companies) án öruggu leiðarinnar — fókuslásinn slær prófílinn til baka');
  }
});

test('219 Bílstjóri: „Opna fyrirtæki“ tekur yfirlagið niður og fer framhjá fókuslásnum', () => {
  const s = fs.readFileSync(path.join(__dirname, '..', 'js/patches/219-bilstjori.js'), 'utf8');
  const i = s.indexOf("openCoBtn.addEventListener('click'");
  const fall = s.slice(i, s.indexOf("sheet.querySelector('#_bs-add-route')", i));
  const orugg = fall.indexOf('hideOverlay(); window._openCompanySafe(+coId); return;');
  assert.ok(i > 0 && orugg > 0 && orugg < fall.indexOf("switchView('companies')"), 'í appi án companies opnast prófíllinn annars undir Bílstjóranum');
});

// ── Rekstrarfélög: sýnin smíðast líka við switchView og #rekstrarfelog, ekki aðeins af hliðarstikuhnappnum ────────────
function rekstrar({ til }) {
  const s = fs.readFileSync(path.join(__dirname, '..', 'js/patches/175-rekstrarfelog.js'), 'utf8');
  const i = s.indexOf('  function vefjaSwitchView(){');
  const j = s.indexOf('  vefjaSwitchView();', i);
  assert.ok(i > 0 && j > i, 'vafningurinn fannst ekki í 175');
  const ath = { smidad: 0, innri: [] };
  const w = { setTimeout: () => 0, injectTab: () => {}, showOurView: () => { ath.smidad++; } };
  w.window = w;
  w.viewEl = () => til;
  w.document = { querySelector: () => null };
  w.App = { switchView: (v) => { ath.innri.push(v); } };
  w.App.switchView._merki = true;
  vm.createContext(w);
  vm.runInContext(s.slice(i, j) + '  vefjaSwitchView();', w);
  return { w, ath };
}

test('175: switchView(rekstrarfelog) smíðar sýnina sem var ekki til og heldur merkjum innri vafninga', () => {
  const { w, ath } = rekstrar({ til: null });
  w.App.switchView('rekstrarfelog'); w.App.switchView('sala');
  assert.strictEqual(ath.smidad, 1); assert.deepStrictEqual(ath.innri, ['rekstrarfelog', 'sala']);
  assert.strictEqual(w.App._rfSwitchPatched, true); assert.strictEqual(w.App.switchView._merki, true);
});

test('175: sýnileg sýn er ekki teiknuð aftur; falin sýn er opnuð', () => {
  const synileg = rekstrar({ til: { firstChild: {}, style: { display: '' }, classList: { contains: () => true } } });
  synileg.w.App.switchView('rekstrarfelog'); assert.strictEqual(synileg.ath.smidad, 0);
  const falin = rekstrar({ til: { firstChild: {}, style: { display: 'none' }, classList: { contains: () => true } } });
  falin.w.App.switchView('rekstrarfelog'); assert.strictEqual(falin.ath.smidad, 1);
});

test('218: #rekstrarfelog er ekki „óþekkt slóð“ þótt sýnin sé ekki til enn', () => {
  const s = fs.readFileSync(path.join(__dirname, '..', 'js/patches/218-url-routing.js'), 'utf8');
  assert.match(s, /view === 'rekstrarfelog' && App\._rfSwitchPatched/);
});
