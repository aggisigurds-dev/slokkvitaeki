// Neyðarlýsing (591 form · 592 PDF): röðin, talningin, „ekki prófað“ er aldrei „í lagi“, gáttin og tengingarnar.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const les = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const noop = () => {};
const w = { document: { readyState: 'complete', addEventListener: noop, dispatchEvent: noop, getElementById: () => null }, console: { log: noop, warn: noop }, setTimeout: () => 0, clearTimeout: noop, CustomEvent: function () {}, URL, MutationObserver: function () { this.observe = noop; } };
w.window = w; vm.createContext(w);
['js/patches/541-uda-skyrsla-pdf.js', 'js/patches/591-neydarlysing-vinnuform.js', 'js/patches/592-neydar-skyrsla-pdf.js'].forEach((f) => vm.runInContext(les(f), w, { filename: f }));
const NV = w.NeydarVinnuform, NP = w.NeydarSkyrslaPdf, P = (x) => JSON.parse(JSON.stringify(x));
const CO = { nafn: 'Prófhótel', customer_base_id: 1, heimilisfang: 'Prófstræti 1', postnumer: '101' };
const VF = NV.vfUr({ kerfi: { tegund: 'stok', teikning: 'E-101' } });
const skodun = (o) => Object.assign({ dags: '2026-12-20', madur: 'Prófari', svaedi: [{ id: 'a', st: '1. hæð', fj: '12', v: 'ok', myndir: ['7/2026_ab.jpg'] }, { id: 'b', st: '2. hæð', fj: 8, v: 'ath' }, {}],
  fravik: [{ id: 'c', nr: 'L-16', st: 'stigahús', lys: 'Rafhlaða ónýt', myndir: ['7/2026_cd.jpg'] }, {}], myndir: ['7/2026_ef.jpg', 'data:image/png;base64,xx', '../x.jpg'], nid: 'ok', nota: 'Nóta' }, o);
const ctx = () => ({ co: CO, br: { felag: 'Félagið', heimili: '', simi: '', netfang: '' } });
function gerviDoc() {
  const d = { texts: [], myndir: 0, pages: 1 };
  ['setFont', 'setFontSize', 'setTextColor', 'setDrawColor', 'setLineWidth', 'setFillColor', 'rect', 'line', 'setPage'].forEach((m) => { d[m] = noop; });
  d.addImage = () => { d.myndir++; }; d.text = (s) => { [].concat(s).forEach((x) => d.texts.push(String(x))); }; d.addPage = () => { d.pages++; }; d.getNumberOfPages = () => d.pages;
  d.getTextWidth = (s) => String(s).length * 4.2; d.splitTextToSize = (s, br) => { const n = Math.max(6, Math.floor(br / 4.2)), ut = []; for (let i = 0; i < Math.max(1, s.length); i += n) ut.push(s.slice(i, i + n)); return ut; };
  return d;
}

test('röðin: án dags engin skýrsla; með degi rétt tegund, ljósafjöldi og tómar línur falla út', () => {
  assert.equal(NV.skjalRod(7, CO, VF, 2026, skodun({ dags: '' })), null);
  const r = NV.skjalRod(7, CO, VF, 2026, skodun());
  assert.equal(r.doc_type, 'neydarlysing'); assert.equal(r.year, 2026); assert.equal(r.found_by, 'vinnuform-591');
  assert.equal(r.skyrsla_vidbot.ljos_alls, 20); assert.equal(r.skyrsla_vidbot.svaedi.length, 2); assert.equal(r.skyrsla_vidbot.fravik.length, 1);
  assert.deepEqual(P(r.skyrsla_vidbot.myndir), ['7/2026_ef.jpg'], 'aðeins slóðir úr fötunni, aldrei base64');
});

test('það sem var ekki prófað er ekki sagt í lagi', () => {
  const an = NP.efni(NV.skjalRod(7, CO, VF, 2026, skodun()), ctx());
  assert.equal(an.nidTexti, 'ENGIN FRÁVIK VIÐ SJÓNSKOÐUN'); assert.equal(an.svaedi[0][2], 'ekki prófað'); assert.equal(an.svaedi[0][4], 'ekki mælt'); assert.match(an.undir, /Sjónræn/);
  const eitt = skodun(); eitt.svaedi[0].kv = 12;
  assert.equal(NP.efni(NV.skjalRod(7, CO, VF, 2026, eitt), ctx()).nidTexti, 'ENGIN FRÁVIK VIÐ SJÓNSKOÐUN', 'hlutapróf dugar ekki');
  const full = skodun(); full.svaedi = full.svaedi.slice(0, 2).map((x) => Object.assign({}, x, { kv: x.fj, m60: x.fj, lux: '1,2' }));
  const e = NP.efni(NV.skjalRod(7, CO, VF, 2026, full), ctx()); assert.equal(e.nidTexti, 'KERFI UPPFYLLIR KRÖFUR'); assert.equal(e.svaedi[0][2], '12 / 12');
  assert.equal(NP.efni(NV.skjalRod(7, CO, VF, 2026, Object.assign(full, { nid: 'ath' })), ctx()).nidTexti, 'ÞARFNAST ÚRBÓTA');
  const nul = skodun(); nul.svaedi[0].kv = 0; assert.equal(NP.efni(NV.skjalRod(7, CO, VF, 2026, nul), ctx()).svaedi[0][2], '0 / 12', '0 í lagi er mæling, ekki autt');
});

test('PDF: svæði, frávik, myndir og 30 hæðir skila sér', () => {
  const r = NV.skjalRod(7, CO, VF, 2026, skodun({ svaedi: NV.haedir([], 1, 30).map((x) => Object.assign(x, { fj: 4, v: 'ok' })) }));
  const L = NP.myndalisti(r); assert.deepEqual(P(L.map((x) => x[0])), ['7/2026_cd.jpg', '7/2026_ef.jpg']);
  const d = gerviDoc(); NP.teikna(d, NP.efni(r, Object.assign(ctx(), { myndir: L.map((x) => ({ url: 'data:x', w: 4, h: 3, texti: x[1] })) })), null);
  ['30. hæð', 'L-16', 'Ljós alls: 120', 'Prófari'].forEach((s) => assert.ok(d.texts.includes(s), 'vantar: ' + s)); assert.equal(d.myndir, 2); assert.ok(d.pages > 1);
});

test('slóðir: eyðir aðeins undir eigin forskeyti', () => {
  assert.ok(NP.erOkkarSlod('samningar/neydarlysing-skyrslur/7/2026_ab.pdf', 7)); assert.ok(!NP.erOkkarSlod('samningar/neydarlysing-skyrslur/70/2026_ab.pdf', 7)); assert.ok(!NP.erOkkarSlod('samningar/stigleidsla-skyrslur/7/x.pdf', 7));
});

test('tengingar: prófíll, þjónustuhak, gátt og grunnur', () => {
  const p5 = les('js/patches/500-profill-i.js'), p534 = les('js/patches/534-thjonustu-takkar.js'), g = les('netlify/functions/gatt.cjs'), sql = les('sql/2026-12-27_neydarlysing_skyrsla.sql');
  assert.ok(p5.indexOf("['st', 'Stigleiðsla']") < p5.indexOf("['ne', 'Neyðarlýsing']") && p5.indexOf("['ne', 'Neyðarlýsing']") < p5.indexOf("['teikn', 'Teikningar']"));
  assert.match(p5, /\['#_ne591', 'ne'\]/); assert.match(p5, /\[data-p2tab="ne"\] > \[data-p2t\]:not/); assert.match(p534, /neydarlysing: 'ne'/);
  assert.ok(g.indexOf("d.doc_type === 'neydarlysing'") > 0 && g.indexOf("d.doc_type === 'neydarlysing'") < g.indexOf('if (d.skyrsla_taeki_alls != null) return'));
  assert.match(sql, /'neydarlysing', 'neydarlysing', false/, 'myndafatan er lokuð');
});

test('reikningur: ljósafjöldinn × 1.500 + vsk úr verðlistanum, handbreytt magn stendur og tegundin telst aldrei slökkvitækjaúttekt', () => {
  vm.runInContext(les('js/patches/546-skyrsla-reikningur.js'), w); const SR = w.SkyrslaReikningur, sk = NV.hreinsa(NV.skUr(skodun()));
  assert.match(les('js/patches/502-verdlistar.js'), /V\(G\('ne-ljos', [^\n]+\), 1500\)/);
  const L = [{ id: 'ne-ljos', nafn: 'Skoðun neyðarljóss / útljóss', verd_an_vsk: 1500, eining: 'stk' }], v = { linur: [], sleppt: [] };
  SR.samraema(v, NV.sjalfLinur(sk), L); assert.equal(v.linur.length, 1, 'akstur og skýrslugerð án verðs fara ekki með');
  const r = SR.reikna(v, 0); assert.equal(r.se, 30000); assert.equal(r.to, 37200);
  // tímagjald: 0 kr. á ljósin en fjöldinn stendur á reikningnum; autt verð er áfram „verð vantar“
  const nul = { linur: [{ lid: 'ne-ljos', name: 'Skoðun neyðarljóss', qty: '20', price: '0' }, { name: 'Tímavinna', qty: '2', price: '14.500' }, { name: 'Akstur', qty: '1', price: '' }] }, n = SR.reikna(nul, 0);
  assert.equal(n.linur.length, 2); assert.equal(n.linur[0].qty, 20); assert.equal(n.linur[0].unit_price_ex_vat, 0); assert.equal(n.se, 29000); assert.equal(n.vantar, 1);
  SR.samraema(nul, NV.sjalfLinur(sk), L); assert.equal(nul.linur[0].price, '0', '0 er aldrei skrifað yfir af verðlistanum');
  v.linur[0].qty = '10'; SR.samraema(v, NV.sjalfLinur(sk), L); assert.equal(v.linur[0].qty, '10');
  for (const f of ['187-inservice-row-reports', '190-thjonustu-verkstaedi']) assert.match(les('js/patches/' + f + '.js'), /t !== 'stigleidsla' && t !== 'neydarlysing'/);
  assert.match(les('netlify/functions/payday-push.cjs'), /neydarlysing: 'Neydarlysingarskyrsla'/);
});

test('verðlínur einar eru ekki vistuð skoðun: undirbúin svæði haldast', () => {
  const s = NV.syna(99, 2026, NV.vfUr({ kerfi: { svaedi: [{ st: 'Allt húsið', fj: 20 }] }, skodanir: { 2026: { verd: { linur: [] } } } }));
  assert.equal(s.sk.svaedi[0].fj, 20);
});

test('ný skoðun: tilbúnu línurnar halda auðkenni milli lestra, annars týnist innslátturinn', () => {
  for (const kerfi of [{}, { svaedi: [{ st: '1. hæð', fj: 4 }, { st: '2. hæð', fj: 5 }] }]) {
    const ids = () => P(NV.syna(98, 2026, NV.vfUr({ kerfi })).sk.svaedi.map((x) => x.id));
    assert.deepEqual(ids(), ids()); assert.equal(new Set(ids()).size, ids().length);
  }
});
