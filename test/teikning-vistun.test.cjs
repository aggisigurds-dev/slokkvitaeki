// 24.12.2026: vistun teikninga milli tækja (375). Tvö „tæki" = tvö vm-samhengi með sitt localStorage; þjónninn er EIN röð.
//   node --test test/teikning-vistun.test.cjs
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const KODI = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '375-teikning-vistun.js'), 'utf8');
const J = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const lota = async (n = 40) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
const CID = 7;

function thjonn(rod) {
  const T = { rod: J(rod) || null, lestrar: 0, skrif: 0, bilar: {}, aMilli: null, kl: 0 };
  T.breyta = (f) => { f(T.rod); T.rod.updated_at = new Date(Date.UTC(2026, 11, 24, 12, 0, ++T.kl)).toISOString(); };
  T.sb = { from: () => {
    const q = { teg: 'select', sia: {} };
    const keyra = async () => {
      if (T.bilar.net) throw new TypeError('Failed to fetch');
      if (q.teg === 'select') { T.lestrar++; if (T.bilar.lestur) return { data: null, error: { message: 'timeout' } }; const ut = { data: T.rod ? [J(T.rod)] : [], error: null }; if (T.aMilli) { const f = T.aMilli; T.aMilli = null; T.breyta(f); } return ut; }
      if (T.bilar.skrif) return { data: null, error: { message: 'skrif bila' } };
      if (q.teg === 'insert') { if (T.rod) return { data: null, error: { code: '23505', message: 'til' } }; T.rod = J(q.gogn); T.skrif++; return { data: [{ company_id: CID }], error: null }; }
      if ('updated_at' in q.sia && q.sia.updated_at !== T.rod.updated_at) return { data: [], error: null };
      Object.assign(T.rod, J(q.gogn)); T.skrif++; return { data: [{ company_id: CID }], error: null };
    };
    const b = { select: () => b, limit: () => b, eq: (k, v) => { q.sia[k] = v; return b; }, is: (k, v) => { q.sia[k] = v; return b; },
      insert: (g) => { q.teg = 'insert'; q.gogn = g; return b; }, update: (g) => { q.teg = 'update'; q.gogn = g; return b; }, then: (a, c) => keyra().then(a, c) };
    return b;
  } };
  return T;
}
function taeki(T, ls = new Map()) {
  const el = { textContent: '', style: {}, setAttribute() {}, appendChild() {}, addEventListener() {}, remove() { w.rond = null; } };
  const hlust = {};
  const w = { console: { info() {}, warn() {} }, setTimeout: (f, ms) => (ms > 5000 ? 0 : setTimeout(f, 0)), clearTimeout, setInterval, clearInterval, URL, JSON, Object, Array, String, Number, Math, Date, Promise, isNaN, Error, TypeError,
    location: { href: 'https://x.test/' }, navigator: { onLine: true }, CustomEvent: class { constructor(t) { this.type = t; } }, Image: class {},
    addEventListener: (t, f) => { hlust[t] = f; }, DB: { sb: T.sb },
    localStorage: { getItem: (k) => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => ls.set(k, String(v)), removeItem: (k) => ls.delete(k) } };
  const gluggi = { contains: () => true, querySelector: () => null, appendChild: (e) => { w.rond = e; } };
  w.document = { getElementById: (id) => (id === 'modal-floorplan' ? gluggi : id === 'fp-ovistad' ? w.rond || null : null), createElement: () => Object.assign({}, el, { style: {}, born: [], appendChild(b) { this.born.push(b); }, contains: () => true }), dispatchEvent() {} };
  w.FloorPlan = { plans: {}, companyId: null, _renderCanvas() {}, _renderPanel() {}, save() {}, load(cid) { let g = null; try { g = JSON.parse(w.localStorage.getItem('fp_' + cid)); } catch (_) {} this.plans[cid] = g || { markers: [] }; },
    __eftirSokn(cid, row) { this.plans[cid].haedir = J(row.haedir); } };
  w.window = w; vm.createContext(w); vm.runInContext(KODI, w);
  return {
    w, ls, V: w.TeiknVistun, hlust,
    opna: async () => { w.FloorPlan.companyId = CID; w.FloorPlan.load(CID); await lota(); },
    hs: () => w.FloorPlan.plans[CID].haedir,
    // sama og 433 vistaAdThjoni: hæðirnar eins og þær standa, í skyndiminni og á þjón
    vista: () => { const hs = w.FloorPlan.plans[CID].haedir; w.localStorage.setItem('fp_' + CID, JSON.stringify({ markers: hs[0].markers, imageUrl: hs[0].image_url, haedir: hs })); return w.TeiknVistun.skrifa(CID, { company_id: CID, markers: hs[0].markers, image_url: hs[0].image_url, haedir: hs, updated_at: new Date().toISOString() }); },
  };
}
const M = (id, x, y, a) => Object.assign({ unitId: id, x, y }, a);
const ROD = () => ({ company_id: CID, image_url: 'm1', markers: [], updated_at: '2026-12-24T08:00:00.123456+00:00', updated_by: 'x', haedir: [
  { id: 'a', nafn: '1. hæð', image_url: 'm1', markers: [M(1, 10, 10), M(2, 20, 20), M('n:duft:q', 30, 30, { nytt: true, tegund: 'Duft' })] },
  { id: 'b', nafn: '2. hæð', image_url: 'm2', markers: [M(5, 50, 50)] }] });
const merki = (T, id) => Object.fromEntries((T.rod.haedir.find((h) => h.id === id) || { markers: [] }).markers.map((m) => [m.unitId, m.x + ',' + m.y]));

test('sími sem hefur legið opinn færir EKKI breytingar tölvunnar til baka', async () => {
  const T = thjonn(ROD()), simi = taeki(T); await simi.opna();
  // tölvan / TurboPaint: tæki 1 fært, tæki 2 eytt, Nýtt-merkið varð að tæki 9, 2. hæð eytt, heiti breytt
  T.breyta((r) => { const a = r.haedir[0]; a.markers = [M(1, 111, 111), M(9, 30, 30)]; a.nafn = 'Jarðhæð'; r.haedir.splice(1, 1); });
  simi.hs()[0].markers.push(M(3, 70, 70));   // eitt bank í símanum
  assert.equal((await simi.vista()).error, null);
  assert.deepEqual(merki(T, 'a'), { 1: '111,111', 9: '30,30', 3: '70,70' });
  assert.deepEqual(T.rod.haedir.map((h) => h.nafn), ['Jarðhæð']);
});
test('það sem var breytt HÉR stendur, líka eyðing', async () => {
  const T = thjonn(ROD()), simi = taeki(T); await simi.opna();
  T.breyta((r) => { r.haedir[0].markers[1].x = 222; r.haedir[1].nafn = 'Loft'; });
  const a = simi.hs()[0]; a.markers[0].x = 99; a.markers.splice(2, 1); simi.hs()[1].markers = [];
  await simi.vista();
  assert.deepEqual(merki(T, 'a'), { 1: '99,10', 2: '222,20' }); assert.deepEqual(merki(T, 'b'), {}); assert.equal(T.rod.haedir[1].nafn, 'Loft');
});
test('tæki sem var flutt á aðra hæð annars staðar hverfur ekki og tvítekst ekki', async () => {
  const T = thjonn(ROD()), simi = taeki(T); await simi.opna();
  T.breyta((r) => { r.haedir[1].markers.push(r.haedir[0].markers.shift()); });
  simi.hs()[0].markers.push(M(3, 70, 70)); await simi.vista();
  assert.deepEqual(Object.keys(merki(T, 'a')).sort(), ['2', '3', 'n:duft:q']); assert.deepEqual(merki(T, 'b'), { 1: '10,10', 5: '50,50' });
});
test('skipt um teikningu í tölvunni: gamla myndin í símanum fer ekki yfir þá nýju', async () => {
  const T = thjonn(ROD()), simi = taeki(T); await simi.opna();
  T.breyta((r) => { r.haedir[0].image_url = r.image_url = 'NY'; r.haedir[0].markers = [M(1, 1, 1)]; });
  simi.hs()[1].markers.push(M(6, 60, 60)); await simi.vista();
  assert.equal(T.rod.haedir[0].image_url, 'NY'); assert.equal(T.rod.image_url, 'NY'); assert.deepEqual(merki(T, 'a'), { 1: '1,1' }); assert.deepEqual(merki(T, 'b'), { 5: '50,50', 6: '60,60' });
});
test('bregðist lesturinn er ekkert skrifað', async () => {
  const T = thjonn(ROD()), simi = taeki(T); await simi.opna(); const fyrir = J(T.rod);
  T.bilar.lestur = true; simi.hs()[0].markers = []; const r = await simi.vista();
  assert.ok(r.error); assert.equal(T.skrif, 0); assert.deepEqual(T.rod, fyrir); assert.ok(simi.w.rond, 'rauð rönd sést');
});
test('önnur vél skrifar á milli lesturs og skrifa: lesið aftur, hvorug breytingin tapast', async () => {
  const T = thjonn(ROD()), simi = taeki(T); await simi.opna();
  T.aMilli = (r) => { r.haedir[0].markers[1].x = 222; };
  simi.hs()[0].markers[0].x = 99; const r = await simi.vista();
  assert.equal(r.error, null); assert.equal(r.sameinad, true); assert.deepEqual(merki(T, 'a'), { 1: '99,10', 2: '222,20', 'n:duft:q': '30,30' });
});
test('samband dettur út: óvistað merki lifir lokun flipans og fer á þjóninn við næstu opnun', async () => {
  const T = thjonn(ROD()), simi = taeki(T); await simi.opna();
  T.bilar.net = true; simi.hs()[0].markers[0].x = 99; assert.ok((await simi.vista()).error); assert.ok(simi.V.ovistad(CID));
  T.bilar.net = false; T.breyta((r) => { r.haedir[0].markers[1].x = 222; });
  const aftur = taeki(T, simi.ls); await aftur.opna(); await lota();
  assert.deepEqual(merki(T, 'a'), { 1: '99,10', 2: '222,20', 'n:duft:q': '30,30' }); assert.equal(aftur.V.ovistad(CID), false);
});
test('samband kemst á meðan glugginn er opinn: vistað án þess að notandinn geri neitt', async () => {
  const T = thjonn(ROD()), simi = taeki(T); await simi.opna();
  T.bilar.net = true; simi.hs()[0].markers[0].x = 99; await simi.vista();
  T.bilar.net = false; simi.hlust.online(); await lota();
  assert.equal(merki(T, 'a')[1], '99,10'); assert.equal(simi.V.ovistad(CID), false); assert.equal(simi.w.rond, null, 'röndin farin');
});
test('gömul óvistuð breyting (yfir sólarhring) víkur fyrir nýrri breytingu á SAMA merki', async () => {
  const T = thjonn(ROD()), simi = taeki(T); await simi.opna();
  T.bilar.net = true; simi.hs()[0].markers[0].x = 99; simi.hs()[0].markers[1].x = 98; await simi.vista(); T.bilar.net = false;
  const ov = JSON.parse(simi.ls.get('fp_ov_7')); ov.t -= 3 * 864e5; simi.ls.set('fp_ov_7', JSON.stringify(ov));
  T.breyta((r) => { r.haedir[0].markers[0].x = 555; });
  const aftur = taeki(T, simi.ls); await aftur.opna(); await lota();
  assert.equal(merki(T, 'a')[1], '555,10'); assert.equal(merki(T, 'a')[2], '98,20');
});
test('opnun án breytinga skrifar ekkert, og gamalt skyndiminni ræður engu', async () => {
  const T = thjonn(ROD()), simi = taeki(T); await simi.opna();
  T.breyta((r) => { r.haedir[0].markers = []; });
  const aftur = taeki(T, simi.ls); await aftur.opna();
  assert.equal(T.skrif, 0); assert.equal(aftur.hs()[0].markers.length, 0);
});
test('merki sett á meðan röð þjónsins er á leiðinni: hvorki tapast né færir annað til baka', async () => {
  const T = thjonn(ROD()), simi = taeki(T); await simi.opna();
  T.breyta((r) => { r.haedir[0].markers[1].x = 222; });
  const aftur = taeki(T, simi.ls); aftur.w.FloorPlan.companyId = CID; aftur.w.FloorPlan.load(CID);
  aftur.hs()[0].markers.push(M(3, 70, 70)); aftur.vista(); await lota(80);
  assert.deepEqual(merki(T, 'a'), { 1: '10,10', 2: '222,20', 'n:duft:q': '30,30', 3: '70,70' });
  assert.ok(aftur.hs()[0].markers.some((m) => m.unitId === 3), 'og sést áfram í glugganum');
});
test('þrjú hröð bönk í röð skila sér öll', async () => {
  const T = thjonn(ROD()), simi = taeki(T); await simi.opna();
  const p = [11, 12, 13].map((id) => { simi.hs()[0].markers.push(M(id, id, id)); return simi.vista(); });
  assert.ok((await Promise.all(p)).every((r) => !r.error)); assert.equal(Object.keys(merki(T, 'a')).length, 6);
});
test('merki sett og tekið aftur á meðan fyrri vistun er á leiðinni lifnar ekki við', async () => {
  const T = thjonn(ROD()), simi = taeki(T); await simi.opna();
  simi.hs()[0].markers.push(M(3, 70, 70)); const a = simi.vista(); simi.hs()[0].markers = simi.hs()[0].markers.slice(); const b0 = J(simi.hs());
  await a; assert.ok(merki(T, 'a')[3]);
  simi.hs()[0].markers.push(M(4, 1, 1)); const c = simi.vista(); await new Promise((r) => setImmediate(r));
  simi.hs()[0].markers = simi.hs()[0].markers.filter((m) => m.unitId !== 4); const d = simi.vista(); await Promise.all([c, d]);
  assert.equal(merki(T, 'a')[4], undefined); assert.equal(b0.length, 2);
});
test('nýtt félag: röð verður til; tóm gervihæð bætist aldrei framan við hæðir þjónsins', async () => {
  const T = thjonn(null), A = taeki(T); await A.opna(); A.w.FloorPlan.plans[CID].haedir = [{ id: 'x', nafn: '1. hæð', image_url: 'm9', markers: [M(1, 1, 1)] }];
  assert.equal((await A.vista()).error, null); assert.equal(T.rod.haedir.length, 1);
  const B = taeki(thjonn(ROD())), ut = B.V.sameinaVidFerska([{ id: 'gervi', nafn: '1. hæð', image_url: null, markers: [] }], ROD().haedir, null);
  assert.deepEqual(J(ut).map((h) => h.id), ['a', 'b']);
});
test('hæð þjónsins ræður myndinni þótt efsta slóðin sé önnur', async () => {
  const r = ROD(); r.image_url = 'RANGT HUS'; const T = thjonn(r), simi = taeki(T); await simi.opna();
  assert.equal(simi.w.FloorPlan.plans[CID].imageUrl, 'm1');
});
test('óbreytt teikning skrifar ekkert, en breyting eftir það gerir það', async () => {
  const T = thjonn(ROD()), simi = taeki(T); await simi.opna(); const t0 = T.rod.updated_at;
  const u = await simi.vista(); assert.equal(u.error, null); assert.equal(u.obreytt, true); assert.equal(T.rod.updated_at, t0);
  simi.hs()[0].markers[0].x += 30; assert.equal((await simi.vista()).obreytt, undefined); assert.notEqual(T.rod.updated_at, t0);
});

/* Netið dettur út við vistun: breytingin bíður í vafranum og fer við næstu opnun, líka hafi önnur vél vistað á meðan. */
async function anNets(breyta, aMedan) {
  const T = thjonn(ROD()), ls = new Map(), simi = taeki(T, ls); await simi.opna();
  T.bilar.net = true; breyta(simi.hs());
  assert.ok((await simi.V.skrifa(CID, { company_id: CID, markers: simi.hs()[0].markers, image_url: simi.hs()[0].image_url, haedir: J(simi.hs()) })).error);
  T.bilar.net = false; if (aMedan) T.breyta(aMedan);
  const aftur = taeki(T, ls); await aftur.opna(); await lota();
  assert.equal(ls.has('fp_ov_' + CID), false, 'biðröðin tæmdist');
  assert.deepEqual(aftur.hs().map((h) => h.nafn), T.rod.haedir.map((h) => h.nafn), 'glugginn sýnir það sem er á þjóni');
  return T;
}
test('án nets: ný hæð, nýtt heiti og eydd hæð lifa næstu opnun', async () => {
  let T = await anNets((hs) => hs.push({ id: 'c', nafn: '3. hæð', image_url: 'm3', markers: [M(8, 5, 5)] }));
  assert.deepEqual(T.rod.haedir.map((h) => h.id), ['a', 'b', 'c']); assert.deepEqual(merki(T, 'c'), { 8: '5,5' });
  T = await anNets((hs) => { hs[0].nafn = 'Kjallari'; }); assert.equal(T.rod.haedir[0].nafn, 'Kjallari');
  T = await anNets((hs) => hs.splice(1, 1)); assert.deepEqual(T.rod.haedir.map((h) => h.id), ['a']);
});
test('án nets: tæki fært hér og myndinni skipt fyrir geymt eintak á annarri vél, hvort tveggja stendur', async () => {
  const T = await anNets((hs) => { hs[0].markers[0].x = 300; }, (r) => { r.haedir[0].source_image_url = 'm1'; r.haedir[0].image_url = 'eintak'; r.haedir[1].markers.push(M(6, 9, 9)); });
  assert.equal(merki(T, 'a')[1], '300,10'); assert.equal(T.rod.haedir[0].image_url, 'eintak'); assert.equal(merki(T, 'b')[6], '9,9');
});

// 25.12.2026: staðan sem glugginn sýnir við hliðina á „Vista" (564) kemur héðan
test('staða vistunar: í gangi, vistað, óvistað og aftur vistað', async () => {
  const T = thjonn(ROD()), simi = taeki(T); await simi.opna();
  assert.deepEqual(J(simi.V.stada(CID)), { gengur: false, ovistad: false, vistad: 0 });
  simi.hs()[0].markers[0].x = 11; const p = simi.vista(); assert.equal(simi.V.stada(CID).gengur, true); await p;
  const a = simi.V.stada(CID); assert.equal(a.gengur || a.ovistad, false); assert.ok(Date.now() - a.vistad < 5000);
  T.bilar.skrif = true; simi.hs()[0].markers[0].x = 12; await simi.vista(); assert.equal(simi.V.stada(CID).ovistad, true);
  T.bilar.skrif = false; await simi.vista(); assert.equal(simi.V.stada(CID).ovistad, false);
});
test('vistun sem er hafnað (mynd aðeins til í þessum vafra) er óvistuð þar til næsta vistun tekst', async () => {
  const T = thjonn(ROD()), simi = taeki(T); await simi.opna(); await simi.vista();
  const gamla = simi.hs()[0].image_url; simi.hs()[0].image_url = 'blob:https://x.test/abc';
  assert.ok((await simi.vista()).error); assert.equal(simi.V.stada(CID).ovistad, true, 'glugginn sagði „Vistað" þótt vistuninni væri hafnað');
  simi.hs()[0].image_url = gamla; simi.hs()[0].markers[0].x = 13; await simi.vista(); assert.equal(simi.V.stada(CID).ovistad, false);
});
test('ný tóm hæð sem á heima fremst bíður aftan við teikninguna og fer fremst þegar hennar eigin er komin', async () => {
  const T = thjonn(ROD()), a = taeki(T); await a.opna();
  a.w.FloorPlan.plans[CID].haedir.unshift({ id: 'k', nafn: 'Kjallari', image_url: null, markers: [] });
  assert.equal((await a.vista()).error, null);
  assert.deepEqual(T.rod.haedir.map((h) => h.nafn), ['1. hæð', 'Kjallari', '2. hæð']); assert.equal(T.rod.image_url, 'm1'); assert.equal(T.rod.markers.length, 3);
  assert.deepEqual(a.hs().map((h) => h.nafn), ['Kjallari', '1. hæð', '2. hæð'], 'glugginn heldur sinni röð');
  a.hs()[0].image_url = 'mk'; assert.equal((await a.vista()).error, null);
  assert.deepEqual(T.rod.haedir.map((h) => h.nafn), ['Kjallari', '1. hæð', '2. hæð']); assert.equal(T.rod.image_url, 'mk'); assert.deepEqual(merki(T, 'a'), { 1: '10,10', 2: '20,20', 'n:duft:q': '30,30' });
});

test('hreint PDF: teikningin er sótt aftur þegar glugginn er opnaður öðru sinni, án biðar', async () => {
  const slod = 'https://x.test/.netlify/functions/teikn-mynd?url=https%3A%2F%2Fa.is%2Fb.pdf&sida=2';
  const T = thjonn(Object.assign(ROD(), { image_url: slod })); T.rod.haedir[0].image_url = slod;
  const t = taeki(T), F = t.w.FloorPlan, bundid = [];
  t.w.TeiknGaedi = { erHreintPdf: (u) => /\.pdf/.test(decodeURIComponent(u)), bindSrc: (img, u) => bundid.push([img, u]) };
  const open = async () => { F.companyId = CID; F.bgImage = null; F.load(CID); await lota(8); };   // sama röð og FloorPlan.open
  await open();
  assert.equal(bundid.length, 1);
  bundid[0][0].onload(); assert.equal(F.bgImage, bundid[0][0]);
  await open();                                            // skyndiminnið ber nú slóðina: hvorki bið né „þegar sótt"
  assert.equal(bundid.length, 2);
  bundid[1][0].onload(); assert.equal(F.bgImage, bundid[1][0]);
});
