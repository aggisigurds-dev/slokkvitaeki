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
