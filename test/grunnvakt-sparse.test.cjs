// Grunnvaktin á GitHub sækir aðeins skrárnar sem eru taldar upp í sparse-checkout. Vanti eina fellur hver keyrsla á „Cannot find module“
// og GitHub sendir Agnari póst um bilun sem er engin (24.12.2026: _grunnvakt.cjs vantaði, báðar keyrslur dagsins féllu).
// Keyrsla: node --test test/grunnvakt-sparse.test.cjs
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ROT = path.join(__dirname, '..');
test('sparse-checkout nær yfir allt sem tools/grunnvakt.cjs hleður og les', () => {
  const yml = fs.readFileSync(path.join(ROT, '.github/workflows/grunnvakt.yml'), 'utf8').replace(/\r\n/g, '\n');
  const listi = /sparse-checkout: \|\n((?: {12}\S.*\n)+)/.exec(yml)[1].trim().split(/\s*\n\s*/);
  const sed = new Set(), bid = ['tools/grunnvakt.cjs'];
  while (bid.length) {
    const f = bid.pop(); if (sed.has(f)) continue; sed.add(f);
    const s = fs.readFileSync(path.join(ROT, f), 'utf8');
    for (const m of s.matchAll(/require\('(\.[^']+)'\)/g)) bid.push(path.posix.join(path.posix.dirname(f), m[1]));
    if (/js['"], *['"]config\.js|js\/config\.js/.test(s)) sed.add('js/config.js');
  }
  assert.ok(sed.size >= 2);
  assert.deepEqual([...sed].filter((f) => !listi.includes(f)), []);
});
