// Tækjastikan (224): takkarnir í einum ramma og dagsetningarnar tvær í öðrum, í öllum hömum (24.12.2026, Agnar 18.12: „hlið við hlið").
// Keyrsla: node --test test/taekjastika-rammar.test.cjs
//
// AF HVERJU: ramminn var fyrst búinn til í 404, sem keyrir aðeins í tölvuham. Í síma og appi voru dagsetningarnar áfram lausar í skrunræmunni.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const les = (f) => fs.readFileSync(path.join(__dirname, '..', 'js/patches', f), 'utf8').replace(/\r\n/g, '\n');

function html(units) {
  const el = () => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, appendChild() {}, setAttribute() {}, addEventListener() {} });
  const document = { readyState: 'complete', head: el(), body: el(), documentElement: el(), createElement: el, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} };
  const win = { document, addEventListener() {}, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, DB: { cache: {} }, Companies: { list: [] } };
  win.window = win;
  vm.runInNewContext(les('224-uttekt-taeki.js'), Object.assign(win, { console: { log() {}, warn() {}, error() {} }, setTimeout() {}, clearTimeout() {}, setInterval() {}, clearInterval() {},
    MutationObserver: function () { this.observe = () => {}; this.disconnect = () => {}; }, requestAnimationFrame() {} }), { filename: '224' });
  return win.UttektTaeki.buildHtml(7, units);
}
const H = html([{ id: 1, type: 'Duft', size: '6 kg', serial: 'P1', status: 'ok', last_insp: '2026-03-01', next_insp: '2027-03-01' }]);
const stika = H.slice(H.indexOf('<div class="ut-bulk'), H.indexOf('</div>', H.indexOf('<div class="ut-bulk')));
const [takkar, dags] = stika.split('<span class="ut-bulk-dags">');

test('báðar dagsetningarnar eru í dagsetningarrammanum og enginn þeirra í takkaræmunni', () => {
  assert.equal((dags.match(/class="ut-bulk-datewrap"/g) || []).length, 2);
  assert.equal((takkar.match(/ut-bulk-datewrap/g) || []).length, 0);
  assert.match(dags, /ut-bulk-lastdate[\s\S]*ut-bulk-lastset[\s\S]*ut-bulk-date"[\s\S]*ut-bulk-dateset/);
});

test('allir hinir takkarnir eru í takkaræmunni', () => {
  assert.match(takkar, /<span class="ut-bulk-takkar">/);
  for (const k of ['ut-selall', 'data-bulk="yfirferd"', 'data-bulk="hledsla"', 'data-bulk="onytt"', 'ut-bulk-size', 'ut-bulk-qr', 'ut-bulk-del', 'ut-bulk-clear']) assert.ok(takkar.includes(k), k);
});

test('rammarnir lokast og ekkert valið þýðir óvirkir takkar og reitir, en „Velja allt" virkur', () => {
  assert.equal((stika.match(/<span/g) || []).length, (stika.match(/<\/span>/g) || []).length);
  const ovirk = (stika.match(/<(button|input) [^>]*>/g) || []).filter((x) => !/ disabled /.test(x));
  assert.equal(ovirk.length, 1);
  assert.match(ovirk[0], /ut-selall/);
});

test('404 býr rammann ekki til sjálft: hann á að koma úr 224 svo síminn fái hann líka', () => {
  assert.ok(!/b404-dags/.test(les('404-taeki-spjald.js')));
  assert.match(les('338-sala-ars-profil-simi.js'), /\.ut-bulk-takkar' \+ P\) \+ strip/);
});
