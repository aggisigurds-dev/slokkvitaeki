// „Vegna" á ósendri sölu í söluritlinum (142, 30.12.2026). Gervigögn, ekkert net.
// Keyrsla: node --test test/vegna-i-soluritli.test.cjs
//
// AF HVERJU: athugasemd sem bætt er við í ritlinum fær tímastimpil, og payday-push klippir allt frá fyrsta stimpli (hreinsaNotu). „Vegna" sem
// var sett eftir á þannig komst því aldrei á kröfuna. Reiturinn skrifar textann FREMST, á undan öllum innri færslum.
// Hann man hve marga stafi hann á (lengd). Fyrsta útgáfan giskaði eftir mynstri við hvern staf og margfaldaði þá texta sem líktist innri færslu.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const les = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const S = les('js/patches/142-sale-editor.js'), P = les('netlify/functions/payday-push.cjs');
const kafli = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return s.slice(i, j); };
const V = vm.runInNewContext(kafli(S, '/* vegna:byrjun */', '/* vegna:endir */') + ';({ vegnaLengd, vegnaI, eydaInnri })');
const naKrofu = vm.runInNewContext(kafli(P, '/* hreinsaNotu:byrjun */', '/* hreinsaNotu:endir */') + ';hreinsaNotu');

// Reiturinn eins og ritillinn notar hann: opnaður á textanum, svo slegið inn.
function reitur(aths) {
  const r = { aths, lengd: V.vegnaLengd(aths) };
  r.synir = () => String(r.aths || '').slice(0, r.lengd).trim();
  r.setja = (t) => { const u = V.vegnaI(r.aths, r.lengd, t); r.aths = u.aths; r.lengd = u.lengd; return r; };
  r.sla = (t) => { for (let i = 1; i <= t.length; i++) r.setja(t.slice(0, i)); return r; };
  return r;
}
const TAKN = '[2026-12-30 11:32] hringdi í kúnna', KT = '\nKt: 111111-1119\n\n[Sótt 2026-07-17]\nGreiðsla: reikningur';

test('„Vegna" sem er sett eftir á kemst á kröfuna, líka þegar innri færslur eru fyrir', () => {
  for (const fyrir of ['', null, TAKN, KT, 'gamalt [Sótt 2026-07-17]']) {
    const r = reitur(fyrir).sla('verkbeiðni 123');
    assert.equal(naKrofu(r.aths), 'verkbeiðni 123', JSON.stringify(fyrir));
    assert.equal(reitur(r.aths).synir(), 'verkbeiðni 123');
  }
});
test('texti sem líkist innri færslu margfaldast ekki þegar hann er sleginn inn staf fyrir staf', () => {
  for (const t of ['Kt. 111111-1119 greiðir', 'Kt: 111111-1119', 'Athugasemd: sjá beiðni', 'Ógreitt frá janúar', 'Viðbót: tvö tæki', 'Afsláttur: samkvæmt samningi', 'Greiðsla: samkvæmt samningi', '[2026-01-02] beiðni', 'ein\ntvær\nKt: 1'])
    for (const fyrir of ['', TAKN, KT]) {
      const r = reitur(fyrir).sla(t);
      assert.equal(r.aths, t + (fyrir && !/^\s/.test(fyrir) ? '\n' : '') + fyrir, t);
    }
});
test('innri færslur glatast ekki, og tæmdur reitur skilar textanum eins og hann var', () => {
  for (const fyrir of ['', TAKN, KT, 'Kt: 111111-1119', '\n\n[Sótt 2026-07-17]\nGreiðsla: kort']) assert.equal(reitur(fyrir).sla('verkbeiðni 123').setja('').aths, fyrir);
  const a = 'ársskoðunar í júlí\n' + TAKN + '\n[Sótt 2026-07-17]\nGreiðsla: reikningur';
  assert.equal(reitur(a).setja('ársskoðunar í júní').aths, a.replace('júlí', 'júní'));
});
test('tæmdur reitur setur ekki kennitölulínuna á kröfuna', () => {
  assert.equal(naKrofu(KT), '');
  assert.equal(naKrofu(reitur(KT).sla('x').setja('').aths), '');
  assert.equal(naKrofu(reitur('ársskoðunar' + KT).setja('').aths), '');
});
test('innri nótu er eytt án þess að „Vegna" breytist', () => {
  const r = reitur(KT).sla('beiðni 4');
  let u = V.eydaInnri(r.aths, r.lengd, 0);
  assert.equal(u.aths, 'beiðni 4\n[Sótt 2026-07-17]\nGreiðsla: reikningur');
  assert.equal(u.aths.slice(0, u.lengd), 'beiðni 4');
  u = V.eydaInnri(KT, 0, 1);
  assert.equal(naKrofu(u.aths), '', 'kennitalan má ekki færast fremst í textann');
  assert.equal(V.eydaInnri(TAKN, 0, 0).aths, '');
});
test('orðið „Vegna" er á reikningnum fyrir og tvítekst ekki', () => {
  assert.equal(reitur('').sla('Vegna verkbeiðni 123').aths, 'verkbeiðni 123');
  assert.equal(reitur('').sla('vegna: tjóns í Prófgötu').aths, 'tjóns í Prófgötu');
  assert.equal(reitur('').sla('Vegnasvið, beiðni 4').aths, 'Vegnasvið, beiðni 4');
});
test('reiturinn sýnir það sem prentast, og aðeins það', () => {
  assert.equal(reitur('ársskoðunar í júlí\n' + TAKN).synir(), 'ársskoðunar í júlí');
  assert.equal(reitur('Afsláttur samkvæmt samningi').synir(), 'Afsláttur samkvæmt samningi');
  for (const innri of [null, KT, 'Kt: 111111-1119\n[Sótt 2026-07-17]', 'Afsláttur við afhendingu: 10% (−500 kr)', '⚠ ÓGREITT — verður greitt við afhendingu', 'Drög — bíður Sótt ✓']) assert.equal(reitur(innri).synir(), '', String(innri));
});
test('reiturinn er í ritlinum á opinni sölu og skrifar aðeins við innslátt', () => {
  assert.match(S, /\$\{!locked \? `[\s\S]{0,400}id="_se-vegna"/);
  assert.equal((S.match(/vegnaI\(_sale\.athugasemdir, _vegnaL, vegna\.value\)/g) || []).length, 1);
  assert.match(S, /vegna\.addEventListener\('input', \(\) => \{ const u = vegnaI\(/);
});

// PDF-ið okkar (233 og 10) prentaði tímastimplaðar innri nótur þótt Payday klippti þær.
const L = vm.runInNewContext('(' + /function vegnaLine\(athugasemdir\) \{[\s\S]*?\n  \}\n/.exec(les('js/patches/233-uttekt-pdf-autosave.js'))[0] + ')');
test('PDF: innri nóta með tímastimpli prentast ekki', () => {
  assert.equal(L('verkbeiðni 123\n[2026-12-30 11:32] kúnninn er ósáttur'), 'vegna verkbeiðni 123');
  assert.equal(L('heimsóknar í nóvember\n' + TAKN), 'vegna heimsóknar í nóvember');
  assert.equal(L('\n[2026-05-05] Greitt með korti (mál #1)'), '');
  assert.equal(L('Heimsókn 2026-06-23 — próf'), 'Vegna heimsókn 23/06/2026');
  assert.equal(L('beiðni 4\n\n[Sótt 2026-07-17]\nGreiðsla: kort'), 'vegna beiðni 4');
});
test('kvittunin (10) klippir sömu nótur en heldur „Sótt" og kennitölu', () => {
  const T = les('js/patches/10-sala-receipt-redesign.js'), i = T.indexOf("const ktMatch    = cleaned.match"), j = T.indexOf('if (ktMatch && !co.kennitala)', i);
  assert.ok(i > 0 && j > i);
  const f = vm.runInNewContext('(cleaned) => {' + T.slice(i, j) + ';return { remainder, sott: sottMatch && sottMatch[1], kt: ktMatch && ktMatch[1] }; }');
  assert.equal(f('verkbeiðni 123\n[2026-12-30 11:32] kúnninn er ósáttur').remainder, 'verkbeiðni 123');
  const r = f('[2026-05-05 10:00] innri\nKt: 111111-1119\n[Sótt 2026-07-17]\nGreiðsla: kort');
  assert.deepEqual([r.remainder, r.sott, r.kt], ['', '2026-07-17', '111111-1119']);
});
test('Vinnutölvu-merkið (378) liggur undir stiku valinna krafna (166): það huldi miðjuna á „Senda valdar í Payday"', () => {
  const m = +/#_vt-merki\{[^}]*z-index:(\d+)/.exec(les('js/patches/378-vinnutolva.js'))[1];
  const K = les('js/patches/166-krofu-yfirlit.js'), s = +/bar\.style\.cssText = '[^']*z-index:(\d+)/.exec(K.slice(K.indexOf('function updateBulkBar()')))[1];
  assert.ok(m < s, m + ' < ' + s);
});
