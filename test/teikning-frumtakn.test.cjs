'use strict';
// Merkingar á teikningunni (Agnar 26.12.2026: „Þá hjálpar þetta ekkert. Geturðu sett einhverjar merkingar einhvers staðar“): hringur utan um
// táknin sem ERU á upprunalega blaðinu, íkon á hæðaflipann og texti á mynd hússins. Heimildin er teikning_takn, aldrei okkar eigin merki.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const lesa = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const fa = (auka) => { const w = Object.assign({}, auka); w.window = w; const c = vm.createContext(w); vm.runInContext(lesa('js/patches/567-teikning-frumtakn.js'), c); return w.TeiknFrumtakn; };
const j = (x) => JSON.parse(JSON.stringify(x));
const r = (id, u, s, b, st) => ({ haed_id: id, image_url: u, slokkvitaeki: !!s, slanga: !!b, stadir: st || null });

test('lesturinn gildir aðeins um hæðina og myndina sem var lesin', () => {
  const F = fa(), radir = [r('a', 'u1', 1, 1, [['sl', 5000, 2500], ['sg', 100, 200]])];
  assert.deepEqual(j(F.fyrirHaed(radir, { id: 'a', image_url: 'u1' })), { sl: true, sg: true, stadir: [['sl', 5000, 2500], ['sg', 100, 200]] });
  assert.equal(F.fyrirHaed(radir, { id: 'a', image_url: 'nytt-blad' }), null);
  assert.equal(F.fyrirHaed(radir, { id: 'b', image_url: 'u1' }), null);
  assert.equal(F.fyrirHaed([r('a', 'u1', 0, 0)], { id: 'a', image_url: 'u1' }), null, 'ekkert tákn á blaðinu: ekkert merkt');
});
test('tvær hæðir á sama blaði: aðeins það sem er innan skurðar hæðarinnar telst með', () => {
  const F = fa(), radir = [r('a', 'u1', 1, 0, [['sl', 2000, 1000], ['sl', 8000, 1000], ['sl', 2000, 9000]])], h = (x) => Object.assign({ id: 'a', image_url: 'u1' }, x);
  assert.deepEqual(j(F.fyrirHaed(radir, h({ frum: { b: 6000, h: 4000 }, skurdur: { x: 0, y: 0, w: 3000, h: 2000 } })).stadir), [['sl', 2000, 1000]]);
  assert.equal(F.fyrirHaed(radir, h({ frum: { b: 6000, h: 4000 }, skurdur: null })).stadir.length, 3); assert.equal(F.fyrirHaed(radir, h({ skurdur: { x: 0, y: 0, w: 10, h: 10 } })).stadir.length, 3, 'stærð blaðsins óþekkt: engu sleppt');
});
test('staðirnir eru tíuþúsundustu af breidd og hæð blaðsins', () => {
  assert.deepEqual(j(fa().hringir([['sg', 5000, 2500]], 6000, 4000, 1, 30)), [{ x: 3000, y: 1000, t: ['sg'], n: 1 }]);
});
test('tákn sem liggja saman á skjánum fá einn hring með báðum merkjum, en skiljast að þegar þysjað er inn', () => {
  const F = fa(), st = [['sl', 5000, 5000], ['sg', 5050, 5000], ['sl', 9000, 5000]];   // 30 px á milli þeirra fyrstu á 6000 px blaði
  const ut = j(F.hringir(st, 6000, 4000, 0.2, 20)); assert.equal(ut.length, 2);
  assert.deepEqual(ut[0], { x: 3015, y: 2000, t: ['sl', 'sg'], n: 2 }); assert.equal(ut[1].x, 5400);
  assert.equal(F.hringir(st, 6000, 4000, 2, 20).length, 3);
});
test('íkonið á hringnum færist inn þegar hringurinn er við brún blaðsins', () => {
  const F = fa(), m = { v: 0, e: 0, h: 1000, n: 800 };
  assert.deepEqual(j(F.ikonstadir(500, 400, 100, 20, 2, m)), [[572, 328], [428, 328]]);
  assert.deepEqual(j(F.ikonstadir(990, 10, 100, 20, 1, m)), [[980, 20]]); assert.deepEqual(j(F.ikonstadir(20, 400, 100, 20, 2, m)), [[92, 328], [20, 328]]);
});
test('línan undir flipunum víkur niður fyrir það sem liggur í sama bandi', () => {
  const F = fa(), h = [{ left: 283, right: 697, top: 269, bottom: 338 }];   // „1 merki er utan teikningar“ á Álfaborg í síma
  assert.equal(F.laust(32, 470, 274, 56, h, 12), 350); assert.equal(F.laust(32, 270, 274, 56, h, 12), 274); assert.equal(F.laust(32, 470, 400, 56, h, 12), 400);
});
test('textinn telur það sem er merkt og segir frá því sem er á blaðinu en ekki merkt', () => {
  const F = fa(), t = (sl, sg, st) => F.texti({ sl, sg, stadir: st });
  assert.equal(t(true, true, [['sl', 1, 1], ['sg', 1, 1], ['sg', 2, 2]]), 'Merkt: 1 slökkvitæki · 2 slöngur');
  assert.equal(t(false, true, [['sg', 1, 1]]), 'Merkt: 1 slanga');
  assert.equal(t(true, true, [['sl', 1, 1]]), 'Merkt: 1 slökkvitæki · slanga er á blaðinu');
  assert.equal(t(true, false, []), 'Slökkvitæki er á blaðinu'); assert.equal(t(true, true, []), 'Slökkvitæki og slanga eru á blaðinu');
});
test('flipinn fær íkon fyrir hvora tegund sem er á blaðinu, án title (564 felur span[title] í síma)', () => {
  const F = fa(); F.setja(7, [r('a', 'u1', 1, 1), r('b', 'u2', 0, 1), r('c', 'u3', 0, 0)]);
  const m = (id, u) => F.merki({ id, image_url: u }, 7), teg = (h) => [...h.matchAll(/data-t="(\w+)"/g)].map((x) => x[1]);
  assert.deepEqual(teg(m('a', 'u1')), ['sl', 'sg']); assert.deepEqual(teg(m('b', 'u2')), ['sg']); assert.equal(m('c', 'u3'), '');
  assert.doesNotMatch(m('a', 'u1'), /title=/); assert.match(m('a', 'u1'), /aria-label="Slökkvitæki og slanga á blaðinu"/);
  assert.equal(F.merki({ id: 'a', image_url: 'u1' }, 8), '', 'gögn annars fyrirtækis eiga ekki við');
});
// Mælt 26.12.2026 á Álfaborg, sem opnast í Vinnumynd: stíllinn kom aðeins með línunni undir flipunum og hún er falin þar, svo íkonin urðu 300 px.
test('stíll íkonsins fylgir íkoninu, líka þegar línan undir flipunum birtist ekki', () => {
  const still = [], document = { getElementById: (id) => still.find((x) => x.id === id) || null, createElement: () => ({}), head: { appendChild: (x) => still.push(x) } };
  const F = fa({ document }); F.setja(7, [r('a', 'u1', 1, 0)]); F.merki({ id: 'a', image_url: 'u1' }, 7); F.merki({ id: 'a', image_url: 'u1' }, 7);
  assert.equal(still.length, 1); assert.match(still[0].textContent, /\.frumtakn svg\{width:14px;height:14px/);
  const z = +still[0].textContent.match(/#fp-frumtakn\{[^}]*z-index:(\d+)/)[1], flipar = +lesa('js/patches/383-teikning-hreinsa-3d.js').match(/#fp-haedir\{z-index:(\d+)!important/)[1];
  assert.equal(z, flipar, 'línan er í sama lagi og flipinn, annars hverfur hún á bak við Vinnumyndina');
});
test('prófíllinn afhendir glugganum lesturinn: ekkert er sótt aftur og flipinn breikkar ekki eftir að glugginn opnast', async () => {
  let kall = 0; const q = { select: () => q, eq: async () => { kall++; return { data: [r('b', 'u2', 0, 1)] }; } }, F = fa({ DB: { sb: { from: () => q } } });
  F.setja(7, [r('a', 'u1', 1, 0)]); await F.saekja(7); assert.equal(kall, 0); assert.ok(F.merki({ id: 'a', image_url: 'u1' }, 7));
  await F.saekja(8); assert.equal(kall, 1); assert.ok(F.merki({ id: 'b', image_url: 'u2' }, 8)); assert.equal(F.merki({ id: 'a', image_url: 'u1' }, 7), '');
  assert.match(S534, /select\('haed_id,image_url,slokkvitaeki,slanga,stadir'\)/); assert.match(S534, /TeiknFrumtakn\.setja\(fid, radir\(rs\[3\]\)\)/);
});
const strigi = () => { const bogar = []; return { bogar, x: new Proxy({}, { get: (t, k) => (k === 'arc' ? (...a) => bogar.push(a.slice(0, 3)) : k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } }) }; };
test('hringurinn lendir þar sem glugginn varpar staðnum, í 2D og í Vinnumynd', () => {
  const VM = { synirTaeki: () => false }, F = fa({ Path2D: function () {}, FloorPlan: { companyId: 7 }, TeiknVinnumynd: VM, document: { getElementById: () => null } }), h = { id: 'a', image_url: 'u1' }, st = strigi();
  F.setja(7, [r('a', 'u1', 0, 1, [['sg', 5000, 2000]])]);
  const o = { h, W: 1000, H: 1000, k: 0.5, lagm: 16, skja: (X, Y) => [X / 2 + 10, Y / 2 + Y / 10], mork: { v: 0, e: 0, h: 900, n: 900 } };
  F.teikna(st.x, o); assert.deepEqual(j(F.stada().hringir), [{ x: 260, y: 120, r: 16, t: 'sg' }]); assert.deepEqual(st.bogar[0], [260, 120, 16]); assert.notEqual(F.lykill(h), '');
  VM.synirTaeki = () => true; const st2 = strigi(); F.teikna(st2.x, o); assert.equal(st2.bogar.length, 0, 'búnaðargreiningin sýnir tækin: ekki tvær merkingar ofan á sama tækinu'); assert.equal(F.lykill(h), '');
});
test('hringurinn er stærri í síma en tölvu, því blaðið er smátt þar', () => {
  const F = fa(); assert.equal(F.lagmark(1220, 1), 16); assert.ok(F.lagmark(916, 1.55) >= 36);
});
test('hringirnir eru aðeins á skjánum: hver sýn teiknar þá á einum stað, aldrei í strigann sem er vistaður og prentaður', () => {
  const S = lesa('js/patches/383-teikning-hreinsa-3d.js'), a = S.indexOf('  function yfirlag() {'), b = S.indexOf('// Skjáhnit → frummyndarhnit', a);
  assert.ok(a > 0 && b > a); const Y = S.slice(a, b), kall = (s) => (s.match(/TeiknFrumtakn\.teikna\(/g) || []).length;
  assert.equal(kall(Y), 1); assert.equal(kall(S), 1); assert.match(Y, /TeiknFrumtakn\.lykill\(h\)/);
  assert.ok(Y.indexOf('TeiknFrumtakn.teikna(') < Y.indexOf("m.kind !== 'sign') return"), 'okkar eigin merki liggja ofan á hringjunum');
  const V = lesa('js/patches/445-teikning-vinnumynd.js'), c = V.indexOf('  function teikna('), d = V.indexOf('  function thysja(', c); assert.ok(c > 0 && d > c); const T = V.slice(c, d);
  assert.equal(kall(T), 1); assert.equal(kall(V), 1); assert.match(T, /TeiknFrumtakn\.lykill\(/); assert.ok(T.indexOf('TeiknFrumtakn.teikna(') < T.indexOf('teiknaMerkin(x, M'));
});
test('skriftan er í index.html á eftir teikningaglugganum og Vidmot', () => {
  const H = lesa('index.html'), i = (s) => H.indexOf(s); assert.ok(i('567-teikning-frumtakn.js') > i('383-teikning-hreinsa-3d.js')); assert.ok(i('383-teikning-hreinsa-3d.js') > 0);
});

// ── Mynd hússins á prófílnum (534) ──
const S534 = lesa('js/patches/534-thjonustu-takkar.js');
const bitur = (fra, til) => { const a = S534.indexOf(fra), b = S534.indexOf(til, a); assert.ok(a >= 0 && b > a, 'fann ekki ' + fra); return S534.slice(a, b); };
test('prófíllinn segir hvaða tákn og á hvaða hæð, líka þegar aðeins slanga er á blaðinu', () => {
  const w = vm.createContext({}); vm.runInContext(bitur('  function taknStada(', '  function greiningFyllt('), w);
  const h = (id, nafn) => ({ id, nafn, image_url: 'u' + id }), rr = (id, s, b) => r(id, 'u' + id, s, b);
  const t = (rad, hs) => j(w.taknStada(rad, hs).textar).map((x) => x.t + '|' + x.texti);
  assert.deepEqual(t([rr('a', 1, 1), rr('b', 1, 0)], [h('a', '1. hæð'), h('b', '2. hæð')]), ['sl|Slökkvitæki á teikningu: 1. og 2. hæð', 'sg|Brunaslanga á teikningu: 1. hæð']);
  assert.deepEqual(t([rr('a', 0, 1)], [h('a', 'Kjallari')]), ['sg|Brunaslanga á teikningu: Kjallari']);
  assert.deepEqual(t([rr('a', 1, 0), rr('b', 1, 0)], [h('a', 'Kjallari'), h('b', '1. hæð')]), ['sl|Slökkvitæki á teikningu: Kjallari og 1. hæð']);
  const m = ['a', 'b', 'c', 'd'].map((x, i) => h(x, (i + 1) + '. hæð')); assert.deepEqual(t(m.map((x) => rr(x.id, 1, 0)), m), ['sl|Slökkvitæki á teikningu: 4 hæðir']);
  assert.deepEqual(t([rr('a', 0, 0)], [h('a', '1. hæð')]), []);
});
test('textinn fer á myndina án þess að bætast við aftur og aftur, og fer af þegar táknin eru ekki til', () => {
  const hnutur = (tag) => ({ tag, className: '', a: {}, born: [], textContent: '', innerHTML: '', setAttribute(k, v) { this.a[k] = v; }, getAttribute(k) { return this.a[k]; }, appendChild(b) { b.foreldri = this; this.born.push(b); return b; }, remove() { this.foreldri.born = this.foreldri.born.filter((x) => x !== this); } });
  const v = vm.createContext({ document: { createElement: hnutur }, window: {} }); vm.runInContext(bitur('  function merkiMynd(', '  function giltMyndarslod('), v);
  const allt = (n) => n.born.flatMap((b) => [b, ...allt(b)]), ram = hnutur('div');
  ram.querySelector = (s) => allt(ram).find((x) => s === '.chips' && x.className === 'chips') || null; ram.querySelectorAll = () => allt(ram).filter((x) => x.a['data-534t']);
  const main = { querySelectorAll: () => [ram] }, takn = { textar: [{ t: 'sg', texti: 'Brunaslanga á teikningu: 1. hæð' }] };
  v.merkiMynd(main, takn); v.merkiMynd(main, takn); assert.equal(allt(ram).filter((x) => x.a['data-534t']).length, 1); assert.match(ram.querySelectorAll()[0].innerHTML, /Brunaslanga á teikningu: 1\. hæð/);
  v.merkiMynd(main, { textar: [] }); assert.equal(ram.querySelectorAll().length, 0);
});
