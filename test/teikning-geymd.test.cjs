// Teikningar eru sóttar einu sinni og eiga sér stað á Supabase (Agnar 28.12.2026).
//   node --test test/teikning-geymd.test.cjs
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const les = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const G = require('../netlify/functions/_teikn-listi-geymsla.cjs');

async function medFetch(f, verk) { const o = global.fetch, k = process.env.SUPABASE_SERVICE_ROLE_KEY; global.fetch = f; process.env.SUPABASE_SERVICE_ROLE_KEY = 'prof'; try { return await verk(); } finally { global.fetch = o; if (k === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY = k; } }

test('listi: blöð vistuð, tómt svar yfirskrifar aldrei, okkar eintak lesið þegar safnið er lokað', async () => {
  const til = {}; let skrif = 0;
  await medFetch(async (u, o) => {
    const l = String(u).split('/turbopaint/')[1];
    if (o && o.method === 'POST') { skrif++; til[l] = o.body; return new Response('{}'); }
    return til[l] ? new Response(til[l]) : new Response('', { status: 404 });
  }, async () => {
    assert.equal(await G.lesa(1400, 201771, 1115461, 'Hafnarfjörður'), null);
    assert.equal(await G.vista(1400, 201771, 1115461, { results: [{ infoUrl: 'a' }] }), true);
    assert.equal(await G.vista(1400, 201771, 1115461, { results: [] }), false);
    const d = await G.lesa(1400, 201771, 1115461, 'Hafnarfjörður');
    assert.equal(d.results.length, 1); assert.equal(d.geymt, true); assert.equal(d.safnLokad, 'Hafnarfjörður');
    assert.equal(await G.vista(1400, 201771, 1115461, d), false, 'geymt eintak er ekki endurvistað sem nýtt');
    assert.equal(skrif, 1);
  });
});

test('374: blöð staðarins sjálfs eru boðin fyrst þegar leitin finnur ekkert', async () => {
  const K = les('js/patches/374-teikning-saekja.js'), k = K.slice(K.indexOf('  function husLykill('), K.indexOf('  // Númerið er ekki í skránni'));
  const slod = (n) => '/.netlify/functions/teikn-mynd?url=' + encodeURIComponent('https://teikningar.hafnarfjordur.is/data/' + n + '.pdf');
  const w = { location: { href: 'https://x.is/' }, URL, Companies: { list: [{ id: 449, nafn: 'A', heimilisfang: 'Tjarnarvellir 3', postnumer: 221 }] } };
  let ids = null; w.DB = { sb: { from: () => ({ select: () => ({ in: async (_, i) => { ids = i; return { data: [{ company_id: 449, haedir: [{ nafn: '1. hæð', image_url: slod('a') }, { nafn: '2. hæð', image_url: slod('b') }] }] }; } }) }) } };
  w.window = w; vm.runInNewContext(k + '\nwindow.samaHus = samaHus;', w);
  const ut = await w.samaHus(449, 'Tjarnarvellir 3, 221 Hafnarfjörður');
  assert.deepEqual([...ids], [449]); assert.equal(ut.length, 2);
  assert.equal(ut[0].tegund, 'Vistað hjá okkur'); assert.equal(ut[0].eigin, true);
});

test('555: smámynd er aðeins gerð úr mynd sömu hæðar, aldrei úr mynd fyrri hæðar eða smækkaðri símamynd', () => {
  const K = les('js/patches/555-teikn-thumb.js'), k = K.slice(K.indexOf('  function erMyndHaedar('), K.indexOf('  function eftirNyMynd()'));
  const f = new Function(k + 'return erMyndHaedar;')(), h = { image_url: '/m?url=https%3A%2F%2Fa.is%2F2.pdf' };
  assert.equal(f({ _gaedi: 'pdf:' + h.image_url }, h), true);
  assert.equal(f({ _gaedi: 'pdf:/m?url=https%3A%2F%2Fa.is%2F1.pdf' }, h), false);
  assert.equal(f({ _gaedi: 'lett:' + h.image_url }, h), false);
  assert.equal(f({}, h), false);
});

test('456: spjöldin nota geymdu myndina og teikna PDF-ið aðeins sé hún ekki til', async () => {
  const K = les('js/patches/456-teikning-forskodun.js'), k = K.slice(K.indexOf('  function medanLokad() {'), K.indexOf('  // SKÝRARI FORSKOÐUN'));
  for (const til of [true, false]) {
    let raster = 0, sott = 0;
    const w = { location: { href: 'https://x.is/' }, URL, setTimeout, document: { getElementById: () => null }, createImageBitmap: async () => 'geymd',
      TeiknGaedi: { geymd: async () => (til ? 'https://s/1.jpg' : ''), rasterPdf: async () => { raster++; return 'pdf'; } },
      fetch: async () => { sott++; return { ok: true, blob: async () => ({}) }; } };
    w.window = w; vm.runInNewContext('var myndir = new Map(); function pdfSlod(u) { return u; } function hreintPdf() { return true; }' + k + '\nwindow.f = hladaMynd;', w);
    assert.equal(await w.f('/m?url=a.pdf'), til ? 'geymd' : 'pdf');
    assert.deepEqual([sott, raster], til ? [1, 0] : [0, 1]);
    assert.equal(await w.f('/m?url=a.pdf', 5200), 'pdf', 'prentun teiknar alltaf vigurblaðið');
  }
});

test('teikn-mynd: snið sem <img> sýnir ekki (TIF) fer aldrei í skyndiminni', () => {
  const K = les('netlify/functions/teikn-mynd.js'), i = K.indexOf("headers.set('Netlify-CDN-Cache-Control', 'public, durable"), v = K.indexOf("headers.delete('Netlify-CDN-Cache-Control')");
  assert.ok(i > 0 && v > i, 'undanþágan kemur á eftir árs-skyndiminninu');
  const re = new Function('return ' + K.match(/if \(!(\/\^image.*?\/i)\.test/)[1])();
  assert.ok(re.test('image/jpeg') && re.test('image/png') && !re.test('image/tiff') && !re.test('application/pdf'));
});
