// Próf: síða sem er ekki smíðuð enn er ekki óþekkt síða (24.12.2026, systkinaleit).
//   node --test test/osmidud-sida.test.cjs
// Mælt á lifandi vef: #samskiptabord, #kerfi og #minar-sidur breyttu slóðinni en ekki síðunni, og App.switchView á
// ósmíðaða eða óþekkta síðu skildi skjáinn eftir auðan („Sjá reikning" eftir sölu, Kerfisskoðun í aðalappinu).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const les = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const bida = () => new Promise((r) => setTimeout(r, 15));

// Lítið app: grunn-switchView eins og í js/modal.js (slekkur á öllu, leitar svo).
function heimur({ sidur = ['sala'], hnappar = {}, sofa = [] } = {}) {
  const til = {}, smellir = [], svaef = [], hlust = [];
  const buaTil = (v) => (til['view-' + v] = { id: 'view-' + v, virk: false });
  sidur.forEach(buaTil);
  const virk = () => Object.values(til).find((e) => e.virk) || null;
  const syna = (v) => { Object.values(til).forEach((e) => { e.virk = false; }); if (til['view-' + v]) til['view-' + v].virk = true; };
  const App = { switchView: (v) => { if (sofa.includes(v)) { svaef.push(v); syna('bord'); return; } syna(v); } };
  const takkar = Object.entries(hnappar).map(([v, f]) => ({
    getAttribute: () => v, classList: { toggle() {} }, click() { smellir.push(v); f({ buaTil, syna, App: window.App }); },
  }));
  const location = { _h: '#sala', get hash() { return this._h; }, set hash(h) { this._h = h; } };
  const window = { App, addEventListener: (n, f, o) => hlust.push({ n, f, fyrst: o === true || !!(o && o.capture) }) };
  const vandi = [];
  window.logProblem = (k, t) => vandi.push([k, t]);
  window.Djupdvali = { sofandi: (v) => sofa.includes(v) };
  const document = {
    readyState: 'complete', addEventListener() {}, querySelectorAll: () => takkar,
    getElementById: (id) => til[id] || null,
    querySelector: (s) => { const m = s.match(/^\.vnav-btn\[data-view="(.+)"\]$/); return m ? takkar.find((t) => t.getAttribute() === m[1]) || null : virk(); },
  };
  const history = { replaceState: (a, b, u) => { location._h = u; } };
  vm.runInNewContext(les('js/patches/218-url-routing.js'), { window, App, Djupdvali: window.Djupdvali, location, history, document, setTimeout, console: { log() {}, warn() {} } });
  const kveikja = (n) => hlust.filter((h) => h.n === n).sort((a, b) => b.fyrst - a.fyrst).forEach((h) => h.f({}));
  syna('sala');
  return { App, smellir, svaef, vandi, virk: () => (virk() || { id: '' }).id, hlust, buaTil, syna,
    snerta: () => kveikja('mousedown'), slod: (s) => { location.hash = '#' + s; kveikja('hashchange'); } };
}
const smidar = (v) => ({ buaTil, syna }) => { buaTil(v); syna(v); };

test('slóð á ósmíðaða síðu opnar hana með hnappnum, einu sinni', async () => {
  const h = heimur({ hnappar: { 'minar-sidur': smidar('minar-sidur') } });
  h.snerta(); h.slod('minar-sidur'); await bida();
  assert.equal(h.virk(), 'view-minar-sidur');
  assert.deepEqual(h.smellir, ['minar-sidur']);
});

test('slóð sem annar pappi opnaði undir öðru id er látin í friði', async () => {
  const h = heimur({ hnappar: { brunayfirlit: smidar('brunakerfi-yfirlit') } });
  h.hlust.push({ n: 'hashchange', fyrst: false, f: () => { h.buaTil('brunakerfi-yfirlit'); h.syna('brunakerfi-yfirlit'); } });
  h.snerta(); h.slod('brunayfirlit'); await bida();
  assert.equal(h.virk(), 'view-brunakerfi-yfirlit');
  assert.deepEqual(h.smellir, []);
});

test('svæft borð svarar líka þegar slóðin breytist í opnu appi', async () => {
  const h = heimur({ sidur: ['sala', 'bord'], sofa: ['verkdagbok'] });
  h.snerta(); h.slod('verkdagbok'); await bida();
  assert.deepEqual(h.svaef, ['verkdagbok']);
  assert.equal(h.virk(), 'view-bord');
});

test('switchView á ósmíðaða síðu skilur aldrei eftir auðan skjá', async () => {
  const h = heimur({ hnappar: { kerfi: smidar('kerfi') } });
  h.snerta(); h.App.switchView('kerfi'); await bida();
  assert.equal(h.virk(), 'view-kerfi');
});

test('switchView á síðu sem er ekki til: fyrri síðan stendur áfram', async () => {
  const h = heimur({ sidur: ['sala', 'vorur'] });
  h.snerta(); h.App.switchView('vorur'); h.App.switchView('reikningar'); await bida();
  assert.equal(h.virk(), 'view-vorur');
});

test('hnappur sem kallar switchView á sömu ósmíðuðu síðu fer ekki í hring', async () => {
  const h = heimur({ hnappar: { x: ({ App }) => App.switchView('x') } });
  h.snerta(); h.App.switchView('x'); await bida();
  assert.deepEqual(h.smellir, ['x']);
  assert.equal(h.virk(), 'view-sala');
});

test('engin síða til að fara aftur á: enginn hringur', async () => {
  const h = heimur({ sidur: ['sala'] });
  let koll = 0; const f = h.App.switchView; h.App.switchView = (v) => { koll++; return f(v); };
  h.snerta(); h.syna('ekkert'); h.App.switchView('reikningar'); await bida(); await bida();
  assert.ok(koll <= 3, koll + ' köll');
});

test('kallari sem slökkti sjálfur á sinni síðu: farið á síðuna sem slóðin nefndi', async () => {
  const h = heimur({ sidur: ['sala', 'vorur', 'bord'] });
  h.snerta(); h.App.switchView('vorur'); h.syna('ekkert'); h.App.switchView('reikningar'); await bida();
  assert.equal(h.virk(), 'view-vorur');
});

test('óþekkt síða fer á villuborðið', async () => {
  const h = heimur({ sidur: ['sala'] });
  h.snerta(); h.App.switchView('reikningar'); await bida();
  assert.deepEqual(h.vandi, [['sida_ekki_til', 'reikningar (fór aftur á sala)']]);
});

test('ræsingin er undanskilin: fyrir fyrstu snertingu er engu svissað til baka', async () => {
  const h = heimur({ hnappar: { kerfi: smidar('kerfi') } });
  h.App.switchView('kerfi'); await bida();
  assert.deepEqual(h.smellir, []);
});

test('„Sjá reikning" eftir sölu opnar reikninginn, ekki síðu sem er ekki til', () => {
  const pos = les('js/pos.js');
  const i = pos.indexOf("document.getElementById('_ps-view').onclick");
  const bol = pos.slice(i, pos.indexOf('};', i));
  assert.match(bol, /_routes\.sale/);
  assert.doesNotMatch(bol, /switchView\('reikningar'\)/);
});
