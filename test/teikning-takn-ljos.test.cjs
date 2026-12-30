'use strict';
// Bláa ljósið á „Teikningar“ (Agnar 25.12.2026: „sett blátt lítið ljós ef það eru slökkvitækjamerki“ — „ekki sem við settum heldur bara
// í orginal teikningu“). Heimildin er taflan teikning_takn (lestur á upprunalegu blöðunum), ALDREI merkin sem við setjum á teikninguna.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const S = fs.readFileSync(path.join(__dirname, '..', 'js/patches/534-thjonustu-takkar.js'), 'utf8').replace(/\r\n/g, '\n');
const bitur = (fra, til) => { const a = S.indexOf(fra), b = S.indexOf(til, a); assert.ok(a >= 0 && b > a, 'fann ekki ' + fra); return S.slice(a, b); };
const w = vm.createContext({}); vm.runInContext(bitur('  function taknStada(', '  function greiningFyllt('), w);
const h = (id, u, m) => ({ id, nafn: id, image_url: u, markers: m || [] }), r = (id, u, s, b) => ({ haed_id: id, image_url: u, slokkvitaeki: !!s, slanga: !!b });

test('kviknar þegar upprunalega blaðið á einhverri hæð sýnir slökkvitæki, og segir á hve mörgum hæðum', () => {
  const s = w.taknStada([r('a', 'u1', 1, 1), r('b', 'u2', 1, 0), r('c', 'u3', 0, 0)], [h('a', 'u1'), h('b', 'u2'), h('c', 'u3')]);
  assert.equal(s.kveikt, true); assert.equal(s.texti, 'Upprunalega teikningin sýnir slökkvitæki á 2 hæðum og brunaslöngu á 1 hæð');
});
test('okkar eigin merki kveikja það ekki', () => {
  const m = [{ unitId: 'n:lettvatn:1', x: 1, y: 1 }, { unitId: 6765, x: 2, y: 2 }];
  assert.equal(w.taknStada([], [h('a', 'u1', m)]).kveikt, false); assert.equal(w.taknStada([r('a', 'u1', 0, 0)], [h('a', 'u1', m)]).kveikt, false);
});
test('skipt um teikningu á hæðinni eða hæðinni eytt: gamli lesturinn gildir ekki lengur', () => {
  assert.equal(w.taknStada([r('a', 'u1', 1)], [h('a', 'nytt-blad')]).kveikt, false);
  assert.equal(w.taknStada([r('a', 'u1', 1)], [h('b', 'u1')]).kveikt, false);
  assert.equal(w.taknStada([r('a', 'u1', 1)], []).kveikt, false);
});
test('ljósið er sett á Teikningar-takkann einan og tekið af þegar táknin eru ekki til', () => {
  const takki = () => { const a = {}; return { dataset: {}, title: '', setAttribute: (k, v) => { a[k] = v; }, removeAttribute: (k) => { delete a[k]; if (k === 'title') takkar[0].title = ''; }, a }; };
  const takkar = [takki(), takki(), takki()], sel = ['[data-p2="opna-teikn"]', '[data-p2="bgr"]', '._greining-takki'];
  const main = { querySelectorAll: () => [{ querySelector: (s) => takkar[sel.indexOf(s)] }] };
  const v = vm.createContext({}); vm.runInContext(bitur('  const ADGERDIR = [', '  function giltMyndarslod('), v);
  v.merkiVinnustodu(main, [true, true, true], { kveikt: true, texti: 'Upprunalega teikningin sýnir slökkvitæki á 1 hæð' });
  assert.deepEqual(takkar.map((t) => t.dataset.takn), ['1', undefined, undefined]); assert.match(takkar[0].title, /slökkvitæki á 1 hæð/); assert.equal(takkar[0].dataset.tilbuid, '1');
  v.merkiVinnustodu(main, [true, true, true], { kveikt: false, texti: '' });
  assert.equal(takkar[0].dataset.takn, undefined); assert.doesNotMatch(takkar[0].title, /slökkvitæki á/); assert.equal(takkar[0].dataset.tilbuid, '1');
});
// Mælt 25.12.2026 á 1366 og 1440 px: með ljós á öllum þremur tökkunum varð „Teikningar“ 65–88 px og ljósin lentu hálf út fyrir takkann.
// Ljósin koma þar að auki seinna en takkarnir, svo þau mega ekki breyta breidd þeirra: bil + breidd + spássíur = 0.
test('ljósin taka ekkert pláss frá textanum og takkinn verður aldrei mjórri en textinn', () => {
  const bil = +S.match(/\.tak \.svc-a\{[^}]*gap:(\d+)px/)[1];
  for (const p of ['\\[data-tilbuid="1"\\]::after', '\\[data-takn="1"\\]::before']) {
    const m = S.match(new RegExp('\\.tak ' + p + '\\{([^}]*)\\}')); assert.ok(m, 'fann ekki ' + p);
    const tala = (re) => { const x = m[1].match(re); return x ? +x[1] : 0; };
    const spassiur = tala(/margin-inline:(-?\d+)px/) + tala(/margin-inline:-?\d+px (-?\d+)px/);
    assert.equal(bil + tala(/width:(\d+)px/) + spassiur, 0, p);
  }
  assert.match(S, /\.tak > button\{[^}]*min-width:min-content/); assert.match(S, /\.p2-mynd \.tak\{[^}]*flex-wrap:wrap/);
});
