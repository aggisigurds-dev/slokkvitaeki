// Próf: ný vörumynd fer í myndageymsluna og slóðin ein í vorur.mynd (16.12.2026, verk 708f5b69).
// Keyrsla: node --test test/vorur-mynd-i-geymslu.test.cjs
//
// AF HVERJU: myndirnar voru data:-slóðir í töflunni og hver ræsing sótti þær allar með vöruskránni (~2,9 MB).
// Vistun má aldrei stöðvast þótt geymslan náist ekki: þá stendur data:-slóðin eins og áður.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'vorur.js'), 'utf8').replace(/\r\n/g, '\n');
const DATA = 'data:image/jpeg;base64,AAAA';
const SLOD = 'https://geymsla.example/storage/v1/object/public/vefverslun/upp/x.jpg';

function fallid(fetch) {
  const i = src.indexOf('  async function myndIGeymslu(');
  const j = src.indexOf('  async function compressImage(');
  assert.ok(i > 0 && j > i, 'myndIGeymslu vantar í js/vorur.js');
  const box = { fetch, AbortController, setTimeout: () => 1, clearTimeout() {} };
  vm.runInNewContext(src.slice(i, j) + '\nthis.f = myndIGeymslu;', box);
  return box.f;
}

test('heppnuð upphleðsla: slóðin kemur til baka, um hleðsluleið vefverslunarinnar', async () => {
  const koll = [];
  const f = fallid(async (u, o) => { koll.push([u, o.method, JSON.parse(o.body)]); return { ok: true, json: async () => ({ url: SLOD }) }; });
  assert.equal(await f(DATA), SLOD);
  assert.deepEqual(koll, [['/api/vefverslun', 'POST', { adgerd: 'mynd', gogn: DATA }]]);
});

test('hafnað, netvilla eða óvænt svar: data:-slóðin stendur og vistun heldur áfram', async () => {
  assert.equal(await fallid(async () => ({ ok: false, json: async () => ({ error: 'nei' }) }))(DATA), DATA);
  assert.equal(await fallid(async () => { throw new Error('net'); })(DATA), DATA);
  assert.equal(await fallid(async () => ({ ok: true, json: async () => ({}) }))(DATA), DATA);
});

test('slóðir og SVG-tákn fara ekki í upphleðslu', async () => {
  const f = fallid(async () => { throw new Error('á ekki að kalla'); });
  assert.equal(await f(SLOD), SLOD);
  assert.equal(await f('data:image/svg+xml;base64,AAAA'), 'data:image/svg+xml;base64,AAAA');
});

test('vistun vörunnar sendir nýja mynd um geymsluna áður en skrifað er', () => {
  const vista = src.indexOf("btn.textContent = 'Vista...';");
  const geymsla = src.indexOf('data.mynd = await myndIGeymslu(data.mynd)', vista);
  const skrif = src.indexOf("DB.sb.from('vorur').insert(data)", vista);
  assert.ok(vista > 0 && geymsla > vista && skrif > geymsla);
});
