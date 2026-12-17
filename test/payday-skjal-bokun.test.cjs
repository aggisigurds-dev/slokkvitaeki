// Skjalið sala-reikningar og kóðinn í payday-push verða að segja það sama um accountingCost (16.12.2026, verk cc780ed7).
// Skjalið sagði að reiturinn væri ekki sendur; payday-push hefur sent hann frá 14.08.2026.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const lesa = (s) => fs.readFileSync(path.join(__dirname, '..', s), 'utf8').replace(/\r\n/g, '\n');

test('payday-push sendir accountingCost og skjalið segir það', () => {
  assert.match(lesa('netlify/functions/payday-push.cjs'), /payload\.accountingCost = accountingCost/);
  const skjal = lesa('.claude/agents/sala-reikningar.md').replace(/\s+/g, ' ');
  assert.doesNotMatch(skjal, /ekki heldur `accountingCost`/);
  assert.match(skjal, /`accountingCost`\*\* \([^)]*\) SENDIR `payday-push` frá 14\.08\.2026/);
});
