// Fjöldasending: hak sem er tekið af á meðan afhendingin er athuguð má aldrei fara út (166, 24.12.2026).
// Keyrsla: node --test test/krofusending-val-breyttist.test.cjs
//
// Forathugunin tekur allt að 15 s og listinn var bundinn áður en hún hófst, svo afhökuð krafa fór samt í Payday.
// Raunverulega sendSelectedQueue er keyrt með hermdu DOM; ekkert net.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '166-krofu-yfirlit.js'), 'utf8').replace(/\r\n/g, '\n');
const m = /  async function sendSelectedQueue\(mode\) \{\n[\s\S]*?\n  \}\n/.exec(SRC);

function hlada(aMedan) {
  const spurt = [], sagt = [];
  let val = [{ id: 1, num: 'R-1', customer_kt: 'a' }, { id: 2, num: 'R-2', customer_kt: 'b' }, { id: 3, num: 'R-3', customer_kt: 'c' }];
  const ctx = { _state: { sending: false }, spurt, sagt, console, setTimeout, Set, Promise,
    selectedSales: () => val.slice(), updateBulkBar: () => {}, document: { getElementById: () => null },
    adeinsKrafaTexti: async () => { if (aMedan) val = aMedan(val); return ''; },
    confirm: (t) => { spurt.push(t); return false; }, alert: (t) => { sagt.push(t); } };
  return { spurt, sagt, raw: ctx };
}
async function keyra(aMedan) {
  const h = hlada(aMedan);
  vm.createContext(h.raw);
  // Hjálparföll sem fallið nefnir á undan staðfestingunni eru stubbuð eftir þörfum.
  for (let i = 0; i < 12; i++) {
    try { vm.runInContext(m[0] + '\nthis.F = sendSelectedQueue;', h.raw); await h.raw.F('send'); return h; }
    catch (e) { const v = /^(\w+) is not defined$/.exec(e.message); if (!v) throw e; h.raw[v[1]] = () => null; h.raw._state.sending = false; }
  }
  throw new Error('fallið nefnir of margt óþekkt');
}

test('óbreytt val: staðfestingin kemur með öllum þremur', async () => {
  const h = await keyra(null);
  assert.equal(h.sagt.length, 0);
  assert.match(h.spurt[0], /Senda 3 kröfur/);
});
test('ein afhökuð á meðan: engin staðfesting, ekkert sent, sagt frá því', async () => {
  const h = await keyra((v) => v.filter((s) => s.id !== 2));
  assert.equal(h.spurt.length, 0, 'aldrei spurt með gamla listanum');
  assert.match(h.sagt[0], /Valið breyttist.*Ekkert var sent/);
  assert.equal(h.raw._state.sending, false, 'læsingin er laus');
});
test('„Hreinsa“ á meðan, eða jafnmargar en aðrar: sama', async () => {
  for (const f of [() => [], (v) => v.map((s) => (s.id === 3 ? { id: 9, num: 'R-9' } : s))]) {
    const h = await keyra(f);
    assert.equal(h.spurt.length, 0); assert.equal(h.sagt.length, 1);
  }
});
