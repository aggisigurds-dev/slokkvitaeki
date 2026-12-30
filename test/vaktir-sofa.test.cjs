// Vaktir og klukkur (582, 502, 583, 564), 24.12.2026: hver vakt hlustar aðeins á sýnina sem takkinn hennar á heima í og klukkurnar
// gera ekkert meðan þeirra síða er ekki opin. Áður hlustuðu 582 og 502 á hverja breytingu á allri síðunni.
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
const klasar = (...k) => { const s = new Set(k); const c = { skrif: 0, contains: (x) => s.has(x), add: (x) => { c.skrif++; s.add(x); }, remove: (x) => { c.skrif++; s.delete(x); } }; return c; };
function heimur(hnutar) {
  const u = { vaktir: [], bid: [], klukkur: [], hnutar };
  const body = { id: 'body' };
  u.ctx = {
    console, Date, Math, String, Set, Map, Promise,
    MutationObserver: class { constructor(f) { this.f = f; } observe(t, o) { u.vaktir.push({ a: t, o, f: this.f }); } },
    setTimeout: (f) => { u.bid.push(f); return u.bid.length; }, clearTimeout() {},
    setInterval: (f, ms) => { u.klukkur.push({ f, ms }); return u.klukkur.length; },
    document: { body, documentElement: { classList: klasar() }, hidden: false, readyState: 'complete', getElementById: (id) => u.hnutar[id] || null, querySelector: () => null, addEventListener() {}, createElement: () => ({ style: {}, classList: klasar(), setAttribute() {} }), head: { appendChild() {} } },
  };
  u.ctx.window = u.ctx; vm.createContext(u.ctx);
  return u;
}

test('582 vaktar aðeins sýnina Hreyfingarlista, líka þegar hún verður til eftir á', () => {
  const src = lesa('582-stolpi-hratt-yfirlit.js');
  const u = heimur({});
  vm.runInContext('(() => { function setjaHnapp() { window.__n = (window.__n || 0) + 1; }\n' +
    bitur(src, src.includes('let _vaktad') ? '  let _vaktad' : '  new MutationObserver(setjaHnapp)', '  window.StolpiHratt') + '})();', u.ctx);
  assert.equal(u.vaktir.length, 0, 'engin vakt á allri síðunni');
  const syn = u.hnutar['view-hreyfingarlisti'] = { id: 'view-hreyfingarlisti' };
  u.bid.shift()();
  assert.equal(u.vaktir.length, 1);
  assert.equal(u.vaktir[0].a, syn);
  assert.equal(u.ctx.__n, 1, 'takkinn er settur um leið og sýnin finnst');
});

test('502 vaktar aðeins Vörur og klukkan sefur þegar þær eru ekki opnar', () => {
  const src = lesa('502-verdlistar.js');
  const syn = { id: 'view-vorur', classList: klasar() };
  const u = heimur({ 'view-vorur': syn });
  vm.runInContext('(() => { const P = "vl5"; function settaTakka() {} function schedule() { window.__n = (window.__n || 0) + 1; }\n' +
    bitur(src, '  (function vakta() {', '  // ── glugginn') + '})();', u.ctx);
  assert.deepEqual(u.vaktir.map((v) => v.a.id), ['view-vorur']);
  const adur = u.ctx.__n; const k = u.klukkur.find((x) => x.ms === 1500);
  k.f(); assert.equal(u.ctx.__n, adur, 'lokuð sýn: ekkert gert');
  syn.classList.add('active'); k.f(); assert.equal(u.ctx.__n, adur + 1, 'opin sýn: takkarnir tryggðir');
});

test('583 flettir ekki upp félagi þegar prófíllinn er ekki opinn', () => {
  const syn = { style: { display: 'none' }, classList: klasar() };
  const at = { closest: (s) => (s === '#view-companies' ? syn : null), querySelector: () => null, appendChild() {} };
  const u = heimur({ 'p2-athug': at });
  let lesid = 0;
  u.ctx._currentCompanyId = 7;
  u.ctx.Companies = { get list() { lesid++; return []; } };
  vm.runInContext(lesa('583-athugasemdir-pera.js'), u.ctx);
  const k = u.klukkur.find((x) => x.ms === 600);
  k.f(); assert.equal(lesid, 0);
  syn.style.display = 'block'; syn.classList.add('active');
  k.f(); assert.ok(lesid > 0, 'opinn prófíll: peran er uppfærð');
});

test('564 skrifar ekki class-eigindið í hverju tifi á lokuðum teikningaglugga', () => {
  const src = lesa('564-teikning-simasyn.js');
  const m = { classList: klasar() };
  const u = heimur({ 'modal-floorplan': m });
  vm.runInContext('function injectCss() {} function wrapMerking() {} function wrapTakn() {} let _siurVal = null, _siurK = "";\n' + bitur(src, '  function merkjaTolvu(', '  setInterval('), u.ctx);
  for (let i = 0; i < 10; i++) u.ctx.ensure();
  assert.equal(m.classList.skrif, 0); assert.equal(u.ctx.document.documentElement.classList.skrif, 0);
  m.classList.add('fp-s564-siur'); u.ctx.ensure();
  assert.equal(m.classList.contains('fp-s564-siur'), false, 'síuhólfið er enn lokað með glugganum');
});
