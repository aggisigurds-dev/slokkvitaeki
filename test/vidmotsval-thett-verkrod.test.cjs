// Tvö viðmótsval sem lifðu aðeins í einu tæki, 24.12.2026: „Þétt spjöld" (385) og dálkurinn Verk | Samningshafar (78).
// Hér eru tveir vafrar með sinn hvorn localStorage og einn sameiginlegan þjón; Vidmot (472) er keyrt óbreytt.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const lesa = (s) => fs.readFileSync(path.join(__dirname, '..', 'js/patches', s), 'utf8').replace(/\r\n/g, '\n');
function bitur(src, fra, til) {
  const a = src.indexOf(fra); assert.ok(a >= 0, 'fann ekki: ' + fra);
  const b = src.indexOf(til, a); assert.ok(b > a, 'fann ekki endann á: ' + fra);
  return src.slice(a, b);
}
const thjonn = () => ({ gogn: {}, skrif: 0 });

function vafri(server, gamalt) {
  const ls = new Map(Object.entries(gamalt || {}));
  const hlust = [], ctx = {
    console: { log() {}, warn() {} }, Date, JSON, Object, Array, Promise, Math, String,
    localStorage: { getItem: (k) => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => ls.set(k, String(v)), removeItem: (k) => ls.delete(k) },
    document: { documentElement: { classList: { contains: () => false } }, dispatchEvent() {}, addEventListener() {}, getElementById: () => null },
    CustomEvent: class {}, addEventListener() {}, setTimeout: () => 0, innerWidth: 1600,
  };
  ctx.window = ctx;
  ctx.AppSettings = {
    isLoaded: () => true, path: (k) => server.gogn[k], onChange: (f) => hlust.push(f),
    save: async (p) => { server.skrif++; for (const k in p) server.gogn[k] = Object.assign({}, server.gogn[k], JSON.parse(JSON.stringify(p[k]))); return true; },
  };
  vm.createContext(ctx);
  // 78 hleðst á undan 472, 385 á eftir
  vm.runInContext('var Workshop = {};\n' + bitur(lesa('78-counter-workshop-redesign.js'), '    // Samningshafar-flettari', '    Workshop.toggleCo '), ctx);
  vm.runInContext(lesa('472-vidmot.js'), ctx);
  const s = lesa('385-slokkvikerfi.js');
  vm.runInContext("const FLOKKUR = { key: 'slokkvi' }; const state = {}; function render() {}\n" + bitur(s, '  const THETT_VAL', '  try { if (window.Vidmot && Vidmot.flytja)') +
    bitur(s, '  delete state.utlit;', '  let _rows = null') + bitur(s, '  function utlit()', '\n') +
    '\nfunction smella(gildi) { const ub = { dataset: { utlit: gildi } };\n' + bitur(s, '      if (ub) {', '      if (t.id ===') + '}', ctx);
  return {
    utlit: () => vm.runInContext('utlit()', ctx), velja: (v) => vm.runInContext('smella(' + JSON.stringify(v) + ')', ctx),
    dalkur: () => vm.runInContext('(Workshop.lesaShTab ? Workshop.lesaShTab() : Workshop.shTab)', ctx), flipi: (v) => vm.runInContext('Workshop.setShTab(' + JSON.stringify(v) + ')', ctx),
    skola: () => ctx.Vidmot._skola(), ls,
  };
}

test('þétt spjöld valin í einum vafra sjást í öðrum, og aftur af', async () => {
  const t = thjonn(), a = vafri(t);
  assert.equal(a.utlit(), 'tafla');
  a.velja('thett'); await a.skola();
  assert.equal(vafri(t).utlit(), 'thett');
  await new Promise((r) => setTimeout(r, 3));
  const c = vafri(t); c.velja('tafla'); await c.skola();
  assert.equal(vafri(t).utlit(), 'tafla');
});

test('flipinn í Verkröð fylgir notandanum milli tækja', async () => {
  const t = thjonn(), a = vafri(t);
  assert.equal(a.dalkur(), 'verk');
  a.flipi('sh'); await a.skola();
  assert.equal(vafri(t).dalkur(), 'sh');
});

test('gamla valið í vafranum er upphafsgildi og ekkert er skrifað fyrr en smellt er', async () => {
  const t = thjonn(), a = vafri(t, { 'skodun.slokkvi.thett': '1', slokk_workshop_shtab: 'sh' });
  assert.deepEqual([a.utlit(), a.dalkur()], ['thett', 'sh']);
  await a.skola(); assert.equal(t.skrif, 0, 'engin skrif við hleðslu eða lestur');
  a.velja('spjold'); a.velja('tafla'); await a.skola();
  assert.equal(t.skrif, 1);
  assert.equal(vafri(t, { 'skodun.slokkvi.thett': '1' }).utlit(), 'tafla', 'val á þjóni gengur framar gamla lyklinum');
});

test('tafla og venjuleg spjöld eru áfram ekki vistuð', async () => {
  const t = thjonn(), a = vafri(t);
  a.velja('spjold'); assert.equal(a.utlit(), 'spjold'); await a.skola();
  assert.equal(t.skrif, 0);
  assert.equal(vafri(t).utlit(), 'tafla');
});
