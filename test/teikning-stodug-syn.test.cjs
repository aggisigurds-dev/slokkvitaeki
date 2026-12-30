'use strict';
// Þysjuð vinnumynd (445) má ekki hoppa þegar tækjalistinn opnast í síma eða spjaldið á tölvu. 25.12.2026: 332 % í „Skoða“ → „Tæki“
// færði myndina um hálfan skjá, svo staðurinn sem verið var að skoða fór úr augsýn.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const kodi = fs.readFileSync(path.join(__dirname, '..', 'js/patches/445-teikning-vinnumynd.js'), 'utf8').replace(/\r\n/g, '\n');
const a = kodi.indexOf('  function grunnur() {'), b = kodi.indexOf('  // Auðu böndin ofan og neðan');
const heimur = () => {
  const w = { Math, vmLykill: (v) => v.l, V: { s: 1, x: 0, y: 0, rymi: { efst: 40, nedst: 40 }, mynd: { b: 900, h: 1000, vm: { l: 'm1' } }, gamur: { offsetWidth: 400, offsetHeight: 720 } } };
  vm.createContext(w); vm.runInContext(kodi.slice(a, b), w);
  w.skja = (px, py) => { const g = w.grunnur(); return [w.V.x + (g.ox + px * g.bs) * w.V.s, w.V.y + (g.oy + py * g.bs) * w.V.s]; };
  w.gamur = (cw, ch) => { w.V.gamur = { offsetWidth: cw, offsetHeight: ch }; };
  return w;
};
const jafnt = (p, q, m) => p.forEach((v, i) => assert.ok(Math.abs(v - q[i]) < 0.01, m + ': ' + p.map((n) => n.toFixed(1)) + ' ≠ ' + q.map((n) => n.toFixed(1))));

test('listinn opnast undir þysjaðri mynd: hver punktur stendur kyrr á skjánum, og líka þegar honum er lokað', () => {
  const w = heimur(); Object.assign(w.V, { s: 3.3, x: -460, y: -820 }); w.haldaSyn(80);
  const p1 = w.skja(450, 500), p2 = w.skja(600, 640);
  w.gamur(400, 480); w.haldaSyn(80); jafnt(w.skja(450, 500), p1, 'opnað'); jafnt(w.skja(600, 640), p2, 'opnað');
  w.gamur(400, 720); w.haldaSyn(80); jafnt(w.skja(450, 500), p1, 'lokað'); assert.ok(Math.abs(w.V.s - 3.3) < 1e-9);
});
test('verkfæraröð ýtir gámnum niður: myndin stendur samt á sama stað á skjánum', () => {
  const w = heimur(); Object.assign(w.V, { s: 2, x: -100, y: -300 }); w.haldaSyn(80); const p = w.skja(450, 500);
  w.gamur(400, 674); w.haldaSyn(126); jafnt(w.skja(450, 500), [p[0], p[1] - 46], 'hnit í gámnum');
});
test('breiddin breytist (spjald á tölvu, síma snúið): miðjan helst í miðju', () => {
  const w = heimur(); Object.assign(w.V, { s: 3, x: -400, y: -700 }); w.haldaSyn(0);
  const g = w.grunnur(), px = ((200 - w.V.x) / 3 - g.ox) / g.bs, py = ((360 - w.V.y) / 3 - g.oy) / g.bs;
  w.gamur(700, 500); w.haldaSyn(0); jafnt(w.skja(px, py), [350, 250], 'miðja');
});
test('óþysjuð mynd fellur áfram í gluggann og ný mynd erfir ekki stöðu þeirrar fyrri', () => {
  const w = heimur(); w.haldaSyn(0); w.gamur(400, 480); w.haldaSyn(0); assert.deepEqual([w.V.s, w.V.x, w.V.y], [1, 0, 0]);
  Object.assign(w.V, { s: 2, x: -10, y: -20, mynd: { b: 500, h: 900, vm: { l: 'm2' } } }); w.gamur(400, 720); w.haldaSyn(0); assert.deepEqual([w.V.s, w.V.x, w.V.y], [2, -10, -20]);
});
test('mynd sem yrði minni en glugginn við stækkun hans fellur í gluggann', () => {
  const w = heimur(); w.gamur(400, 480); Object.assign(w.V, { s: 1.05, x: -5, y: -5 }); w.haldaSyn(0); w.gamur(400, 720); w.haldaSyn(0); assert.deepEqual([w.V.s, w.V.x, w.V.y], [1, 0, 0]);
});

/* ── 2D-teikningin (383) fylgir sömu reglu: striginn er miðjaður í svæðinu og færðist um hálfan muninn þegar listinn var felldur ── */
const s383 = fs.readFileSync(path.join(__dirname, '..', 'js/patches/383-teikning-hreinsa-3d.js'), 'utf8').replace(/\r\n/g, '\n');
const tvividd = (Z) => {
  const w = { Math, Z: { gs: 1, sjalf: false, ...Z }, G: { virk: 0 }, FPx: () => ({ companyId: 7 }), zKv: () => 1, document: { getElementById: () => null }, kollud: [], grunn: 1 };
  w.main = { offsetWidth: 400, offsetHeight: 480, getBoundingClientRect: () => ({ top: 80 }) }; w.c = { offsetWidth: 380, offsetLeft: 10, offsetTop: 40, width: 1900, height: 2000 };
  w.fpEl = (id) => (id === 'fp-main' ? w.main : w.c); w.zBeita = () => w.kollud.push('beita'); w.zFylgjaRymi = () => w.kollud.push('fylgja'); w.zGrunnur = () => ({ s: w.grunn, x: 0, y: 0 });
  w.zNullstilla = () => { w.Z.sjalf = true; w.kollud.push('nullstillt'); };
  vm.createContext(w); const i = s383.indexOf('  let zFyrri = null;'); vm.runInContext(s383.slice(i, s383.indexOf('  // Vinnumyndin (445) liggur yfir', i)), w);
  w.stada = () => [80 + w.c.offsetTop + w.Z.y, 10 + w.Z.x, w.c.offsetWidth * w.Z.s]; return w;
};
test('2D þysjuð: listinn felldur og sýndur aftur, teikningin er á sama stað og jafnstór', () => {
  const w = tvividd({ s: 2.5, x: -300, y: -400 }); w.zHaldaSyn(); const a = w.stada();
  w.main.offsetHeight = 700; w.c.offsetTop = 150; w.zHaldaSyn(); jafnt(w.stada(), a, 'felldur'); assert.deepEqual(w.kollud, ['beita']);
  w.zHaldaSyn(); assert.equal(w.kollud.length, 1, 'óbreytt svæði: ekkert skrifað');
  w.main.offsetHeight = 480; w.c.offsetTop = 40; w.zHaldaSyn(); jafnt(w.stada(), a, 'sýndur');
});
test('2D: óþysjuð teikning fellur í svæðið, og önnur hæð erfir ekki stöðuna', () => {
  const w = tvividd({ s: 1, x: 0, y: 0, sjalf: true }); w.zHaldaSyn(); w.main.offsetHeight = 700; w.zHaldaSyn(); assert.deepEqual(w.kollud, ['fylgja']);
  const v = tvividd({ s: 2, x: -5, y: -9 }); v.zHaldaSyn(); v.G.virk = 1; v.c.offsetTop = 150; v.zHaldaSyn(); assert.deepEqual([v.Z.x, v.Z.y, v.kollud.length], [-5, -9, 0]);
});

/* ── „Fela tæki / Sýna tæki“ (564) ── */
const s564 = fs.readFileSync(path.join(__dirname, '..', 'js/patches/564-teikning-simasyn.js'), 'utf8').replace(/\r\n/g, '\n');
const listatakki = () => {
  const kl = new Set(['open', 'fp-simi']), m = { classList: { contains: (k) => kl.has(k), toggle: (k) => (kl.has(k) ? !kl.delete(k) : !!kl.add(k)) }, hlust: [], addEventListener(t, f) { this.hlust.push(f); } };
  let b = null; const fotur = { querySelector: () => b, prepend: (x) => { b = x; } };
  m.querySelector = (s) => (s === '#fp-panel' ? {} : fotur);
  const w = { Event: class {}, dispatchEvent() {}, requestAnimationFrame() {}, setTimeout: (f, ms) => { if (!ms) f(); }, document: { createElement: () => ({ dataset: {}, e: {}, textContent: '', setAttribute(k, v) { this.e[k] = v; }, getAttribute(k) { return this.e[k]; }, addEventListener(t, f) { this.smella = f; } }) } };
  w.window = w; vm.createContext(w); const i = s564.indexOf('  const LISTAR = {'); vm.runInContext(s564.slice(i, s564.indexOf('  let _wasOpen = false;', i)), w);
  return { ham(h) { ['taeki', 'merki', 'skoda', 'teikn'].forEach((x) => kl.delete('t442-h-' + x)); kl.add('t442-h-' + h); w.synaListatakka(m); return b.dataset.ham; }, smella() { b.smella(); return this.nu(); }, nu: () => [b.textContent, b.e['aria-expanded']], kl };
};
test('takkinn fellir listann og sýnir hann, hvor hamur með sína stöðu', () => {
  const t = listatakki(); assert.equal(t.ham('taeki'), 'taeki'); assert.deepEqual(t.nu(), ['▾ Fela tæki', 'true']);
  assert.deepEqual(t.smella(), ['▴ Sýna tæki', 'false']); assert.ok(t.kl.has('fp-s564-f-taeki'));
  t.ham('merki'); assert.deepEqual(t.nu(), ['▾ Fela merki', 'true'], 'merkin eru enn sýnileg');
  assert.equal(t.ham('skoda'), '', 'enginn listi í Skoða'); t.ham('taeki'); assert.deepEqual(t.nu(), ['▴ Sýna tæki', 'false']); assert.deepEqual(t.smella(), ['▾ Fela tæki', 'true']);
});
test('takkar valins merkis hverfa ekki með listanum og lokaður gluggi gleymir valinu', () => {
  assert.match(s564, /#fp-panel>\*:not\(#fp-merki-adgerd\)\{display:none!important\}/);
  const lokun = s564.slice(s564.indexOf('    if (!open) {'), s564.indexOf('    if (shouldForceSimi()')); assert.match(lokun, /for \(const h in LISTAR\)[^\n]*classList\.remove\('fp-s564-f-' \+ h\)/);
});
test('ræma valins merkis stendur ofan við Síur og sýnarvalið, og skrifar aðeins þegar bilið breytist', () => {
  const i = s564.indexOf('  function stillaRaemu(m) {'), w = { Math }; vm.createContext(w); vm.runInContext(s564.slice(i, s564.indexOf('  let _wasOpen = false;', i)), w);
  const el = (top, bottom) => ({ getClientRects: () => [1], getBoundingClientRect: () => ({ top, bottom, height: bottom - top }) });
  const hlutir = { '#fp-s564-bar': el(765, 787), '#fp-synval': el(763, 787), '#fp-sia': el(732, 763), '#fp-vm-gr': el(130, 160) };   // greiningarröndin er efst og telst ekki
  const main = { offsetHeight: 714, getBoundingClientRect: () => ({ top: 79, bottom: 793, height: 714 }), querySelector: (s) => hlutir[s] || null };
  const kl = new Set(['t442-h-taeki']), still = {}; let skrif = 0;
  const m = { classList: { contains: (k) => kl.has(k) }, querySelector: (s) => (s === '#fp-main' ? main : { getBoundingClientRect: () => ({ bottom: 803 }) }), style: { getPropertyValue: (k) => still[k] || '', setProperty(k, v) { still[k] = v; skrif++; } } };
  w.stillaRaemu(m); assert.equal(skrif, 0, 'listinn sýnilegur: ekkert gert');
  kl.add('fp-s564-f-taeki'); w.stillaRaemu(m); assert.equal(still['--s564-botn'], '77px'); assert.ok(803 - 77 < 732, 'ofan við síurnar');
  w.stillaRaemu(m); assert.equal(skrif, 1); hlutir['#fp-sia'] = null; w.stillaRaemu(m); assert.equal(still['--s564-botn'], '46px');
});
