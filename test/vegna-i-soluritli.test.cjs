// „Vegna" á ósendri sölu í söluritlinum (142, 30.12.2026). Gervigögn, ekkert net.
// Keyrsla: node --test test/vegna-i-soluritli.test.cjs
//
// AF HVERJU: athugasemd sem bætt er við í ritlinum fær tímastimpil, og payday-push klippir allt frá fyrsta stimpli (hreinsaNotu). „Vegna" sem
// var sett eftir á þannig komst því aldrei á kröfuna. Reiturinn skrifar textann FREMST, á undan öllum innri færslum.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const les = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const S = les('js/patches/142-sale-editor.js'), P = les('netlify/functions/payday-push.cjs');
const kafli = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return s.slice(i, j); };
const V = vm.runInNewContext(kafli(S, '/* vegna:byrjun */', '/* vegna:endir */') + ';({ vegnaUr, vegnaI })');
const naKrofu = vm.runInNewContext(kafli(P, '/* hreinsaNotu:byrjun */', '/* hreinsaNotu:endir */') + ';hreinsaNotu');

test('„Vegna" sem er sett eftir á kemst á kröfuna, líka þegar innri færslur eru fyrir', () => {
  for (const fyrir of ['', '[2026-12-30 11:32] hringdi í kúnna', '\nKt: 111111-1119\n\n[Sótt 2026-07-17]\nGreiðsla: reikningur', 'gamalt [Sótt 2026-07-17]']) {
    const eftir = V.vegnaI(fyrir, 'verkbeiðni 123');
    assert.equal(naKrofu(eftir), 'verkbeiðni 123', JSON.stringify(fyrir));
    assert.equal(V.vegnaUr(eftir), 'verkbeiðni 123');
  }
});
test('innri færslur glatast ekki þegar „Vegna" er breytt eða tæmt', () => {
  const a = 'ársskoðunar í júlí\n[2026-12-30 11:32] innri nóta\n[Sótt 2026-07-17]\nGreiðsla: reikningur';
  assert.equal(V.vegnaI(a, 'ársskoðunar í júní'), a.replace('júlí', 'júní'));
  assert.equal(V.vegnaI(a, ''), a.split('\n').slice(1).join('\n'));
});
test('orðið „Vegna" er á reikningnum fyrir og tvítekst ekki', () => {
  assert.equal(V.vegnaI('', 'Vegna verkbeiðni 123'), 'verkbeiðni 123');
  assert.equal(V.vegnaI('', 'vegna: tjóns í Prófgötu'), 'tjóns í Prófgötu');
  assert.equal(V.vegnaI('', 'Vegnasvið, beiðni 4'), 'Vegnasvið, beiðni 4');
});
test('texti sem byrjar á orðinu „Afsláttur" er „Vegna", ekki innri færsla (hún ber tvípunkt)', () => {
  const a = V.vegnaI('Afsláttur við afhendingu: 10% (−500 kr)', 'Afsláttur samkvæmt samningi');
  assert.equal(V.vegnaUr(a), 'Afsláttur samkvæmt samningi');
  assert.equal(V.vegnaI(a, 'beiðni 4'), 'beiðni 4\nAfsláttur við afhendingu: 10% (−500 kr)');
});
test('reiturinn sýnir það sem er fyrir, og aðeins það', () => {
  assert.equal(V.vegnaUr('ársskoðunar í júlí\n[2026-12-30 11:32] innri nóta'), 'ársskoðunar í júlí');
  assert.equal(V.vegnaUr('Kt: 111111-1119\n[Sótt 2026-07-17]'), '');
  assert.equal(V.vegnaUr(null), '');
});
test('reiturinn er í ritlinum á opinni sölu og skrifar við innslátt', () => {
  assert.match(S, /\$\{!locked \? `[\s\S]{0,400}id="_se-vegna"/);
  assert.match(S, /_sale\.athugasemdir = vegnaI\(_sale\.athugasemdir, vegna\.value\)/);
});
