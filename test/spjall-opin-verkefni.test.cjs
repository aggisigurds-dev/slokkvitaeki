// Tólið opin_verkefni í forsíðuspjallinu (assistant.js) skilaði alltaf 0 verkum: /api/verkefnalisti svarar { tasks }, en leitað var að
// items/verkefni (25.12.2026). Blokkin er keyrð úr skránni sjálfri með hermdu svari.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const K = fs.readFileSync(path.join(__dirname, '..', 'netlify', 'functions', 'assistant.js'), 'utf8').replace(/\r\n/g, '\n');
const a = K.indexOf("  if (name === 'opin_verkefni') {"), b = K.indexOf('\n  }\n', a);
const verk = [
  { id: 1, title: 'Opið', status: 'beidni', priority: 'P1', category: 'almennt', description: 'x'.repeat(900), claude_notes: 'löng saga' },
  { id: 2, title: 'Í vinnu', status: 'i_vinnu' }, { id: 3, title: 'Búið', status: 'klarad' }, { id: 4, title: 'Bíður', status: 'i_yfirferd' }];
const keyra = (input, svar = { tasks: verk }) => vm.runInNewContext(`(async (name, input) => {${K.slice(a, b + 5)}})`, { fetch: async () => ({ ok: true, json: async () => svar }), String, Array })('opin_verkefni', input);

test('opin verk skila sér: beiðnir og verk í vinnu', async () => {
  const r = await keyra({});
  assert.equal(r.fjoldi, 2);
  assert.deepEqual([...r.verkefni].map((v) => v.titill), ['Opið', 'Í vinnu']);
});
test('sía eftir stöðu', async () => { assert.equal((await keyra({ stada: 'i_yfirferd' })).fjoldi, 1); });
test('svarið er stutt: lýsing klippt og sagan fylgir ekki', async () => {
  const [v] = (await keyra({})).verkefni;
  assert.equal(v.lysing.length, 240);
  assert.ok(!JSON.stringify(v).includes('löng saga'));
});
