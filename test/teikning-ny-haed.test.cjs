// Bæta við hæð á teikningaborðinu (565 + valmynd 484 + sími 564 + nyHaed/faeraHaed í 383).
// Keyrsla: node --test test/teikning-ny-haed.test.cjs
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROT = path.join(__dirname, '..');
const lesa = f => fs.readFileSync(path.join(ROT, f), 'utf8');

function hala() {
  const ctx = {
    console,
    setTimeout,
    clearTimeout,
    Date,
    Math,
    JSON,
    Object,
    String,
    Array,
    Number,
    document: {
      getElementById: () => null,
      createElement: () => ({ id: '', style: {}, textContent: '', appendChild() {} }),
      addEventListener() {},
      removeEventListener() {},
      head: { appendChild() {} },
      documentElement: { appendChild() {} }
    }
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(lesa('js/patches/565-teikning-ny-haed.js'), ctx);
  return ctx;
}

test('tillaga: næsta tala eftir „2. hæð“, og lengd þegar engin tala er í heitinu', () => {
  const { TeiknNyHaed: N } = hala();
  assert.equal(N.tillagaNafns(['Kjallari', '1. hæð', '2. hæð']), '3. hæð');
  assert.equal(N.tillagaNafns(['Kjallari']), '2. hæð');
  assert.equal(N.tillagaNafns([]), '1. hæð');
  assert.equal(N.tillagaNafns(['1.hæð', 'Ris']), '2. hæð');
});

test('ný hæð bætist aftast og hinar hæðirnar eru sömu hlutirnir', () => {
  const { TeiknNyHaed: N } = hala();
  const a = { id: 'a', nafn: '1. hæð', image_url: '/a', markers: [{ unitId: 7, x: 3, y: 4 }], veggir: [[1, 2, 3, 4]], skurdur: { x: 1, y: 2, w: 3, h: 4 } };
  const b = { id: 'b', nafn: 'Kjallari', image_url: '/b', markers: [{ unitId: 8, x: 1, y: 1 }] };
  const merki = a.markers;
  const ny = N.nyHaedHluti('3. hæð', 'c');
  const ut = N.baetaVid([a, b], ny);
  assert.deepEqual(ut.map(h => h.id), ['a', 'b', 'c']);
  assert.equal(ut[0], a);
  assert.equal(ut[1], b);
  assert.equal(ut[0].markers, merki);
  assert.equal(ut[2].nafn, '3. hæð');
  assert.equal(ut[2].image_url, null);
  assert.equal(ut[2].markers.length, 0);
  assert.equal(ut[2].veggir.length, 0);
  assert.equal([a, b].length, 2);
});

test('færa upp/niður heldur sömu hæðum og færir vísinn með', () => {
  const { TeiknNyHaed: N } = hala();
  const hs = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const upp = N.faeraRod(hs, 2, -1);
  assert.deepEqual(upp.haedir.map(h => h.id), ['a', 'c', 'b']);
  assert.equal(upp.index, 1);
  assert.equal(upp.haedir[1], hs[2]);
  const nidur = N.faeraRod(hs, 0, 1);
  assert.deepEqual(nidur.haedir.map(h => h.id), ['b', 'a', 'c']);
  const stopp = N.faeraRod(hs, 0, -1);
  assert.deepEqual(stopp.haedir.map(h => h.id), ['a', 'b', 'c']);
  assert.equal(stopp.index, 0);
  assert.deepEqual(hs.map(h => h.id), ['a', 'b', 'c']);
});

test('vista skrifar nýju hæðina og setur hina hæðina aftur ef samstilling snerti hana', async () => {
  const ctx = hala();
  const a = { id: 'a', nafn: '1. hæð', image_url: '/teikn-mynd?url=a', markers: [{ unitId: 7, x: 10, y: 20 }], veggir: [[1, 2, 3, 4]], skurdur: { x: 1, y: 1, w: 8, h: 8 } };
  const b = { id: 'b', nafn: '3. hæð', image_url: null, markers: [], veggir: [], pdfVeggir: [] };
  const upphaf = JSON.parse(JSON.stringify(a));
  let sent = null;
  ctx.FloorPlan = { companyId: 42 };
  ctx.TeiknVistun = { skrifa: async (_cid, row) => { sent = JSON.parse(JSON.stringify(row)); return { error: null }; } };
  ctx.TeiknBord = {
    virk: () => 1,
    haedir: () => [a, b],
    samstilla() { a.markers = [{ unitId: 99 }]; a.nafn = 'eytt'; a.veggir = []; }
  };
  const r = await ctx.TeiknNyHaed.vista();
  assert.equal(r.error, null);
  assert.equal(a.nafn, upphaf.nafn);
  assert.deepEqual(a.markers, upphaf.markers);
  assert.deepEqual(a.veggir, upphaf.veggir);
  assert.equal(sent.company_id, 42);
  assert.equal(sent.haedir.length, 2);
  assert.equal(sent.haedir[1].id, 'b');
  assert.equal(sent.haedir[1].nafn, '3. hæð');
  assert.deepEqual(sent.haedir[0].markers, upphaf.markers);
  assert.equal(sent.haedir[0].image_url, upphaf.image_url);
  assert.deepEqual(sent.image_url, upphaf.image_url);
});

test('vista hafnar blob-slóð svo hæðin verði ekki auð hjá öðrum vélum', async () => {
  const ctx = hala();
  const a = { id: 'a', nafn: '1. hæð', image_url: 'blob:http://x/1', markers: [] };
  let kall = 0;
  ctx.FloorPlan = { companyId: 1 };
  ctx.TeiknVistun = { skrifa: async () => { kall++; return { error: null }; } };
  ctx.TeiknBord = { virk: () => 0, haedir: () => [a], samstilla() {} };
  const r = await ctx.TeiknNyHaed.vista();
  assert.ok(r.error);
  assert.equal(kall, 0);
  assert.equal(a.image_url, 'blob:http://x/1');
});

test('+ valmyndin býður „Bæta við hæð“, endurnefna og færa, og síminn felur ekki + takkann', () => {
  const takkar = lesa('js/patches/484-teikning-takkar.js');
  assert.match(takkar, /\['nyhaed', 'Bæta við hæð'/);
  assert.match(takkar, /\['endurnefna', 'Endurnefna þessa hæð'/);
  assert.match(takkar, /\['faera-upp', 'Færa þessa hæð upp'/);
  assert.match(takkar, /\['faera-nidur', 'Færa þessa hæð niður'/);
  assert.match(takkar, /NY\.opna\(\)/);
  assert.match(takkar, /e\.isTrusted === false/);
  const simi = lesa('js/patches/564-teikning-simasyn.js');
  assert.doesNotMatch(simi, /button\[data-h="ny"\]\{display:none/);
  const bord = lesa('js/patches/383-teikning-hreinsa-3d.js');
  assert.match(bord, /function nyHaed\(nafn\)/);
  assert.match(bord, /function faeraHaed\(delta\)/);
  assert.match(bord, /setjaNafn,\s*\n\s*faeraHaed/);
  const html = lesa('index.html');
  assert.match(html, /565-teikning-ny-haed\.js/);
});
