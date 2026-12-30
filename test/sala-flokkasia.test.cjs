// Próf: flokkasía söluborðsins (497, 30.12.2026). Keyrsla: node --test test/sala-flokkasia.test.cjs
// Vistaður flokkur sem er aðeins til undir „Sjá aðrar vörur" má ekki stökkva fram og fela forsíðuna þegar listinn er opnaður.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const s = fs.readFileSync(path.join(__dirname, '..', 'js/patches/497-sala-malmhausar.js'), 'utf8');

test('497: „Allt" helst þegar „Sjá aðrar vörur" er opnað', () => {
  const m = s.match(/closest\('#pos-adrar-toggle'\)[\s\S]*?\}, true\);/);
  assert.ok(m, 'hlustarinn vantar eða er ekki á fangstigi (verður að keyra á undan pos.js)');
  assert.match(m[0], /eff !== 'allt'\) return;\s*val = 'allt';/);
});
test('497: vöruflokkur felur líka þjónustuflísar undir „Aðrar vörur"', () => {
  assert.match(s, /#pos-adrar-grid > :not\(\.pos-prod\)' \+ K/);
});
