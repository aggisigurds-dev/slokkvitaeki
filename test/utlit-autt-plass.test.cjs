// Autt pláss á borðunum (24.12.2026, reglan „EKKERT STÓRT TÓMT PLÁSS"): tómur dálkur á Afgreiðslu og Verkstæði er mjó
// lína, hinir dálkarnir fylla breiddina og opnast aftur um leið og verk kemur. Öll gögn eru tilbúin.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const lesa = (s) => fs.readFileSync(path.join(__dirname, '..', s), 'utf8').replace(/\r\n/g, '\n');
const biti = (src, fra, til) => {
  const a = src.indexOf(fra); assert.ok(a >= 0, 'fann ekki: ' + fra);
  const b = src.indexOf(til, a); assert.ok(b > a, 'fann ekki: ' + til);
  return src.slice(a, b);
};

function dalkaskipting() {
  const src = lesa('js/patches/78-counter-workshop-redesign.js');
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext('const COL_OLD={received:1,inprogress:1,ready:1};' +
    biti(src, 'function statusKindOf', 'function statusColHtml') + ';this.f=dalkaskipting;', ctx);
  return (jobs, lina) => { const r = ctx.f(jobs, lina); return [Array.from(r.fullir).join(), Array.from(r.tomir).join()]; };
}
const verk = (...st) => st.map((status, i) => ({ id: i + 1, status }));

test('78: tómir dálkar verða línur, hinir halda röðinni', () => {
  const f = dalkaskipting();
  assert.deepEqual(f(verk('ready', 'ready'), true), ['ready', 'received,inprogress']);
  assert.deepEqual(f(verk('ready', 'received'), true), ['received,ready', 'inprogress']);
  assert.deepEqual(f([], true), ['', 'received,inprogress,ready']);
});

test('78: dálkurinn opnast um leið og verk kemur, og in_progress telst Í vinnslu', () => {
  const f = dalkaskipting();
  assert.deepEqual(f(verk('ready', 'in_progress'), true), ['inprogress,ready', 'received']);
  assert.deepEqual(f(verk('ready', 'in_progress', 'received'), true), ['received,inprogress,ready', '']);
});

test('78: án línunnar í 389 standa allir þrír dálkarnir (ekkert borð hverfur)', () => {
  assert.deepEqual(dalkaskipting()([], false), ['received,inprogress,ready', '']);
});

test('78: skiptingin les öll virk verk, ekki leitarsíuna, svo borðið hoppi ekki við leit', () => {
  assert.match(lesa('js/patches/78-counter-workshop-redesign.js'), /dalkaskipting\(allActive,/);
});

// 30.12.2026 (Agnar um 2–3 dálka kortin: „mér finnst afgreiðslan ljót svona … eina línu per verk").
test('389: ein lína á hvert verk í Afgreiðslu, aldrei kort hlið við hlið', () => {
  const s = lesa('js/patches/389-tilbuin-midar.js');
  assert.doesNotMatch(s, /\.tbm-scroll\{display:grid/);
  assert.match(s, /\.tbm-body\{grid-area:body;min-width:0;display:grid;grid-template-columns:minmax\(0,1\.35fr\) minmax\(0,1fr\)/);
  assert.match(s, /column, lina,/);
});

test('78: Samningshafar fá fulla breidd á spjaldtölvu (voru 2 px)', () => {
  assert.match(lesa('js/patches/78-counter-workshop-redesign.js'), /\.bw-sh-col\{width:auto;align-self:stretch;/);
});

test('190: verkin í vinnslu raðast í 2–3 dálka á tölvu og spjaldtölvu, sími þarf 460 px á spjald', () => {
  const s = lesa('js/patches/190-thjonustu-verkstaedi.js');
  assert.match(s, /' \.sv-list\{display:grid;grid-template-columns:repeat\(auto-fit,minmax\(min\(100%,360px\),1fr\)\)/);
  assert.doesNotMatch(s, /\.sv-list\{[^}]*max-width:640px/);
  assert.match(s, /r\('\.sv-list', 'grid-template-columns:repeat\(auto-fit,minmax\(min\(100%,460px\),1fr\)\)!important'\)/);
});

test('268 og 316: Aksturslisti fyllir breiddina og símareglan í 316 finnur sama hólf', () => {
  const s = lesa('js/patches/268-aksturslisti-vakt.js');
  assert.match(s, /max-width:1400px;margin:0 auto/);
  assert.match(lesa('js/patches/316-simi-boards.js'), /#view-aksturslisti \[style\*="max-width:1400px"\]/);
  assert.match(s, /repeat\(auto-fit,minmax\(min\(100%,430px\),1fr\)\)/);   // tækin á verkstæði
});
