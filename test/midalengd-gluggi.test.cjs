// Glugginn „Veldu miðalengd" (139), 24.12.2026: opnaður tvisvar skildi hann eftir lyklahlustara á skjalinu. Enter í leitarreit
// kastaði þá villu og innslátturinn var gleyptur (preventDefault). Fallið pickLength er keyrt hér með lágmarks-DOM.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'js/patches/139-print-brother-labels.js'), 'utf8').replace(/\r\n/g, '\n');
const a = SRC.indexOf('  function pickLength('), b = SRC.indexOf('  async function showJobBrother(');
assert.ok(a > 0 && b > a);

function skjal() {
  const hlustarar = new Set(), stak = [];
  const reitur = (v) => { const f = []; return { value: v, addEventListener: (t, g) => f.push(g), smella: () => f.forEach((g) => g()), focus() {} }; };
  const nyr = () => {
    const born = { '#_pbl-len': reitur('70'), '#_pbl-phone': reitur(' 555 0000 '), '#_pbl-cancel': reitur(''), '#_pbl-ok': reitur('') };
    const m = { id: '', style: {}, innerHTML: '', born, addEventListener() {}, querySelector: (s) => born[s] || null,
      get isConnected() { return stak.includes(m); }, remove() { const i = stak.indexOf(m); if (i >= 0) stak.splice(i, 1); } };
    return m;
  };
  const document = {
    createElement: nyr, body: { appendChild: (m) => stak.push(m) },
    getElementById: (id) => stak.find((m) => m.id === id) || (stak.map((m) => m.born['#' + id]).find(Boolean) || null),
    addEventListener: (t, f) => hlustarar.add(f), removeEventListener: (t, f) => hlustarar.delete(f),
  };
  const ctx = { document, setTimeout: () => 0, esc: String, Promise, String };
  vm.createContext(ctx);
  vm.runInContext(SRC.slice(a, b) + '\nglobalThis.pickLength = pickLength;', ctx);
  const lykill = (key) => { let gleypt = false; [...hlustarar].forEach((f) => f({ key, preventDefault() { gleypt = true; } })); return gleypt; };
  return { pickLength: ctx.pickLength, hlustarar, stak, lykill };
}
const leyst = (p) => Promise.race([p.then((v) => ({ v })), new Promise((r) => setImmediate(() => r('hangir')))]);

test('opnaður tvisvar: eldri glugginn leysist með null og aðeins einn hlustari er eftir', async () => {
  const s = skjal();
  const p1 = s.pickLength('1'), p2 = s.pickLength('2');
  assert.equal(s.stak.length, 1);
  assert.equal(s.hlustarar.size, 1);
  assert.deepEqual(await leyst(p1), { v: null });
  s.lykill('Enter');
  const { v } = await leyst(p2);
  assert.deepEqual([v.length, v.phone], [70, '555 0000']);
  assert.equal(s.hlustarar.size, 0);
});

test('Hætta við eftir tvær opnanir: Enter í leitarreit kastar engri villu og er ekki gleyptur', () => {
  const s = skjal();
  s.pickLength(''); s.pickLength('');
  s.stak[0].born['#_pbl-cancel'].smella();
  assert.equal(s.stak.length, 0);
  assert.equal(s.lykill('Enter'), false);
});

test('gluggi sem hvarf af síðunni gleypir ekki næsta Enter', async () => {
  const s = skjal();
  const p = s.pickLength('');
  s.stak[0].remove();
  assert.equal(s.lykill('Enter'), false);
  assert.deepEqual(await leyst(p), { v: null });
  assert.equal(s.hlustarar.size, 0);
});
