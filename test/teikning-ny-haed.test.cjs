// 25.12.2026: „Bæta við hæð" á teikningu (383, 384, 484, 564). Föllin sjálf eru keyrð; glugginn og þjónninn eru hermdir.
//   node --test test/teikning-ny-haed.test.cjs
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const lesa = (s) => fs.readFileSync(path.join(__dirname, '..', 'js/patches', s), 'utf8').replace(/\r\n/g, '\n');
function bitur(src, fra, til) {
  const a = src.indexOf(fra); assert.ok(a >= 0, 'fann ekki: ' + fra);
  const b = src.indexOf(til, a); assert.ok(b > a, 'fann ekki endann á: ' + fra);
  return src.slice(a, b);
}
const S383 = lesa('383-teikning-hreinsa-3d.js');

/* ── hæðirnar (383) ── */
function bord(nofn, virk = 0) {
  let n = 0; const vistad = [], sagt = [];
  const hs = nofn.map((nafn, i) => ({ id: 'a' + i, nafn, image_url: 'm' + i, markers: [{ unitId: i + 1, x: 5, y: 5 }], veggir: [] }));
  const w = { G: { virk, nyjarHer: null }, haedir: () => hs, nyttId: () => 'ny' + (++n), segja: (t) => sagt.push(t), flipar() {}, samstillt: 0,
    samstillaVirka() { w.samstillt++; }, virkHaed: () => hs[w.G.virk], vistaHaedaskipan: async (h) => { vistad.push(h); return true; },
    virkja(i) { if (i === w.G.virk) return; w.fraHaed = hs[w.G.virk] && hs[w.G.virk].id; w.G.virk = i; } };
  w.nyHer = (id) => { (w.G.nyjarHer = w.G.nyjarHer || new Set()).add(id); };
  vm.createContext(w);
  vm.runInContext(bitur(S383, '  const fahLykill = ', '  const fahNafn = ') + bitur(S383, '  const fahRod = ', '  const fahUrl = ') + bitur(S383, '  // „+ Hæð“: ', '  /* ── HÆÐABREYTINGAR TAPAST'), w);
  return { w, hs, vistad, sagt, nofn: () => hs.map((h) => h.nafn) };
}
test('„Tóm hæð" án heitis: aftast, virk, og fær næsta lausa númer þótt kjallari sé í húsinu', () => {
  const b = bord(['Kjallari', '1. hæð', '2. hæð']); const h = b.w.nyHaed();
  assert.deepEqual(b.nofn(), ['Kjallari', '1. hæð', '2. hæð', '3. hæð']); assert.equal(b.w.G.virk, 3); assert.equal(h, b.hs[3]);
  assert.ok(b.w.G.nyjarHer.has(h.id)); assert.equal(h.image_url, null); assert.deepEqual(JSON.parse(JSON.stringify(h.markers)), []);
  assert.deepEqual(bord(['1. hæð', '2.–7. hæð 2–6']).w.nyHaed().nafn, '8. hæð', 'bil í heiti: hæsta númerið gildir');
  assert.equal(bord(['Lager']).w.nyHaed().nafn, '1. hæð');
});
test('hæð með heiti fer í rétta röð í húsinu og hinar hreyfast ekki innbyrðis', () => {
  const setja = (til, nafn, virk) => { const b = bord(til, virk); b.w.nyHaed(nafn); return b; };
  assert.deepEqual(setja(['1. hæð', '2. hæð'], 'Kjallari').nofn(), ['Kjallari', '1. hæð', '2. hæð']);
  assert.deepEqual(setja(['Kjallari', '1. hæð', '3. hæð', 'Ris'], '2. hæð').nofn(), ['Kjallari', '1. hæð', '2. hæð', '3. hæð', 'Ris']);
  assert.deepEqual(setja(['1. hæð', '2. hæð'], 'Ris').nofn(), ['1. hæð', '2. hæð', 'Ris']);
  assert.deepEqual(setja(['Kjallari', '1. hæð'], 'Jarðhæð').nofn(), ['Kjallari', 'Jarðhæð', '1. hæð']);
  assert.deepEqual(setja(['1. hæð', '2. hæð'], 'Milliloft').nofn(), ['1. hæð', 'Milliloft', '2. hæð']);
  assert.deepEqual(setja(['2. hæð', '1. hæð'], 'Verkstæði').nofn(), ['2. hæð', '1. hæð', 'Verkstæði'], 'óþekkt heiti aftast, röð Agnars óbreytt');
});
test('ný hæð á undan þeirri virku: sú nýja verður virk og merki hinna standa á sínum hæðum', () => {
  const b = bord(['1. hæð', '2. hæð'], 1), fyrir = b.hs.map((h) => [h.id, JSON.stringify(h)]); const h = b.w.nyHaed('  Kjallari  ');
  assert.equal(b.w.G.virk, 0); assert.equal(b.hs[0], h); assert.equal(h.nafn, 'Kjallari');
  assert.equal(b.w.fraHaed, 'a1', 'skipt var frá 2. hæð, ekki frá hæð sem færðist í sætið hennar'); assert.equal(b.w.samstillt, 1);
  fyrir.forEach(([id, j]) => assert.equal(JSON.stringify(b.hs.find((q) => q.id === id)), j));
});
test('heiti hæðar er í mesta lagi 24 stafir, eins og þegar hæð er endurnefnd', () => assert.equal(bord(['1. hæð']).w.nyHaed('x'.repeat(60)).nafn.length, 24));
test('virka hæðin færist um eitt sæti, vistast og fer ekki út fyrir endana', () => {
  const b = bord(['1. hæð', '2. hæð', 'Kjallari'], 2);
  assert.equal(b.w.faeraHaed(-1), true); assert.equal(b.w.faeraHaed(-1), true);
  assert.deepEqual(b.nofn(), ['Kjallari', '1. hæð', '2. hæð']); assert.equal(b.w.G.virk, 0); assert.equal(b.vistad.length, 2);
  assert.equal(b.w.faeraHaed(-1), false); assert.equal(b.vistad.length, 2);
  assert.equal(b.w.faeraHaed(1), true); assert.deepEqual(b.nofn(), ['1. hæð', 'Kjallari', '2. hæð']); assert.equal(b.w.G.virk, 1);
});
test('hæð án teikningar fer ekki fremst með „Færa framar" og sagt er hvers vegna', () => {
  const b = bord(['1. hæð', 'Kjallari'], 1); b.hs[1].image_url = null;
  assert.equal(b.w.faeraHaed(-1), false); assert.deepEqual(b.nofn(), ['1. hæð', 'Kjallari']); assert.equal(b.w.G.virk, 1); assert.equal(b.vistad.length, 0); assert.match(b.sagt.join(), /án teikningar/);
});

/* ── blað úr forskoðuninni (384) ── */
for (const seint of [0, 20]) test('„Nota í úttekt" setur blaðið á NÝJA hæð þegar sú virka á teikningu, aldrei ofan á hana' + (seint ? ' — þjónninn svarar seint' : ''), async () => {
  const plan = { imageUrl: seint ? undefined : 'gamla', markers: [{ unitId: 1 }] }, rod = []; let smellir = 0; const timar = [];
  const w = { S: { valin: { infoUrl: 'https://s/b.pdf', lysing: 'Kjallari' } }, segja() {}, loka() {}, MYND: '/m', encodeURIComponent, URL, String, beintPdf: () => false, beintTif: () => false, myndSlod: async () => 'u',
    setTimeout: (f) => { timar.push(f); }, setInterval: (f) => { w.f = f; return 1; }, clearInterval() { w.f = null; },
    FloorPlan: { open() {}, companyId: 7, __soknLokid: seint ? null : 7, plans: { 7: plan }, _renderCanvas() {}, _renderPanel() {} },
    // takkinn „+ Hæð" opnar valmyndina (484) og býr EKKI til hæð
    document: { querySelectorAll: () => [{ textContent: 'Teikning', getAttribute: () => 'FloorPlan.open()', click() {} }], getElementById: (id) => (id === 'fp-haedir' ? { querySelector: () => ({ click() { smellir++; } }) } : { style: {} }) },
    TeiknBord: { nyHaed() { rod.push(plan.imageUrl); plan.imageUrl = null; plan.markers = []; } },
    Image: class { set src(u) { this.u = u; this.onload(); } } };
  w.window = w; vm.createContext(w); vm.runInContext(bitur(lesa('384-teikninga-forskodun.js'), '  function notaIUttekt() {', '  let _opnun = 0;'), w);
  w.notaIUttekt(); for (let i = 0; i < seint; i++) w.f(); if (seint) { plan.imageUrl = 'gamla'; w.FloorPlan.__soknLokid = 7; }
  for (let i = 0; i < 8 && w.f; i++) w.f(); while (timar.length) timar.shift()(); await new Promise((r) => setImmediate(r));
  assert.deepEqual(rod, ['gamla'], 'ný hæð varð til á undan'); assert.equal(smellir, 0); assert.match(plan.imageUrl, /^\/m\?url=/);
});

/* ── valmyndin og takkinn í síma (484, 564) ── */
function tillogur(nofn) { const w = {}; vm.createContext(w); vm.runInContext(bitur(lesa('484-teikning-takkar.js'), '  function haedaTillogur(', '  function nyHaedGluggi('), w); return JSON.parse(JSON.stringify(w.haedaTillogur(nofn))); }
test('tillögur að heiti: það sem vantar í húsið, næsta hæð fremst, ekkert sem er til', () => {
  assert.deepEqual(tillogur(['1. hæð', '2. hæð']), ['3. hæð', 'Kjallari', 'Ris', 'Milliloft']);
  assert.deepEqual(tillogur(['Kjallari', '1. hæð', '3. hæð']), ['2. hæð', '4. hæð', 'Ris', 'Milliloft']);
  assert.deepEqual(tillogur([]), ['1. hæð', 'Kjallari', 'Ris', 'Milliloft']);
  assert.ok(!tillogur(['kjallari ', 'RIS']).some((x) => /kjallari|ris/i.test(x)));
});
test('„+ Hæð" sést í símanum í öllum hömum; endurnefna, eyða og ↻ aðeins í Verkfærum', () => {
  const css = lesa('564-teikning-simasyn.js').split('\n').find((l) => l.includes('button[data-h="eyda"]'));
  assert.ok(css.includes('data-h="nafn"') && css.includes('data-h="saekja"') && css.includes('display:none')); assert.ok(!css.includes('data-h="ny"'));
});
test('valmynd sem var lokað með vali gleypir ekki fyrsta smellinn þegar hún er opnuð aftur á sama takka', () => {
  const hlust = new Set(); let til = null; const bid = [];
  const w = { modal: () => ({ appendChild(p) { til = p; } }), window: { innerHeight: 900, innerWidth: 1400 }, setTimeout: (f) => bid.push(f),
    document: { getElementById: () => til, addEventListener: (t, f) => hlust.add(f), removeEventListener: (t, f) => hlust.delete(f),
      createElement: () => { const p = { style: {}, offsetWidth: 300, addEventListener() {}, contains: (x) => x && x.i === p, remove() { if (til === p) til = null; } }; return p; } } };
  vm.createContext(w); vm.runInContext(bitur(lesa('484-teikning-takkar.js'), '  let _popLok = ', '  function keyra('), w);
  const takki = { getBoundingClientRect: () => ({ bottom: 40, right: 400 }), contains: (x) => x === takki }, yta = (e) => [...hlust].forEach((f) => f({ target: e }));
  w.pop(takki, 'a'); bid.splice(0).forEach((f) => f()); w.lokaPop();           // valið úr fyrri valmyndinni
  const b = w.pop(takki, 'b'); bid.splice(0).forEach((f) => f());
  yta({ i: b }); assert.equal(til, b, 'smellur inni í opnu valmyndinni lokaði henni');
  yta({}); assert.equal(til, null, 'smellur utan við lokar'); assert.equal(hlust.size, 0);
});
test('farið á tóma hæð: „merki utan teikningar" frá fyrri hæð stendur ekki eftir', () => {
  const hs = [{ id: 'a', nafn: '1. hæð', image_url: 'm', markers: [] }, { id: 'b', nafn: 'Kjallari', image_url: null, markers: [] }], p = { markers: [] }; let stig1VidKall = 'ekki kallað';
  const w = { G: { virk: 0, stig1: {}, rymi: { x: 0, y: 0 } }, FPx: () => ({ _renderCanvas() {}, _renderPanel() {} }), plan: () => p, haedir: () => hs, fpEl: () => null, hreinsaStrigaStrax() {}, saekjaHaedMinni: () => false, samstillaVirka() {}, vistaHaedMinni() {}, loka3d() {}, zNullstilla() {}, flipar() {}, stika() {}, hnappar() {}, beita() {}, merkiUtiStika() { stig1VidKall = w.G.stig1; } };
  vm.createContext(w); vm.runInContext(bitur(S383, '  function virkja(i, anSamstillingar) {', '  /* ── yfirlag: handdregnir'), w);
  w.virkja(1); assert.equal(w.G.virk, 1); assert.equal(stig1VidKall, null, 'stikan er reiknuð eftir að myndin er farin');
});
for (const villa of [null, { message: 'x' }]) test('upphleðsla lætur 383 vita að hæðirnar séu vistaðar' + (villa ? ' — ekki ef vistunin brást' : ', svo þær vistist ekki og tilkynnist aftur'), async () => {
  let skrad = null; const hs = [{ id: 'a', nafn: '1. hæð', image_url: 'https://m', markers: [] }];
  const w = { TeiknBord: { samstilla() {}, haedir: () => hs, skraVistad: (c, h) => { skrad = [c, h.length]; } }, TeiknVistun: { skrifa: async () => ({ error: villa }) }, JSON, Date, String };
  w.window = w; vm.createContext(w); vm.runInContext(bitur(lesa('480-teikning-hladaupp.js'), '  async function vistaBord(cid) {', '  async function hladaUpp('), w);
  assert.equal(await w.vistaBord(7), !villa); assert.deepEqual(skrad && [...skrad], villa ? null : [7, 1]);
});
