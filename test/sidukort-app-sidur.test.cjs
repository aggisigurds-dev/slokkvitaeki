// Próf: hver síða í öppunum (PAGES í 261) á færslu í .claude/sidukort.json með eiganda sem er til.
// 24.12.2026 (verk ee9b8699): tíu af 65 síðum vantaði og ekkert próf sá það, svo enginn agent átti þær.
// Keyrsla: node --test test/sidukort-app-sidur.test.cjs
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROT = path.join(__dirname, '..');
const kort = JSON.parse(fs.readFileSync(path.join(ROT, '.claude', 'sidukort.json'), 'utf8'));
const kodi = fs.readFileSync(path.join(ROT, 'js', 'patches', '261-app-profiles.js'), 'utf8');

function sidurAppa() {
  const a = kodi.search(/PAGES\s*=\s*\[/);
  assert.ok(a > 0, 'PAGES-listinn fannst ekki í 261');
  const blokk = kodi.slice(a, kodi.indexOf('\n  ];', a));
  return [...blokk.matchAll(/^\s*\{\s*k:\s*['"]([^'"]+)['"]/gm)].map((m) => m[1]);
}

test('hver app-síða í 261 á færslu í síðukortinu', () => {
  const sidur = sidurAppa();
  assert.ok(sidur.length >= 60, 'aðeins ' + sidur.length + ' síður lesnar úr 261, lesturinn er brotinn');
  const ids = new Set(kort.sidur.map((s) => s.id));
  const vantar = sidur.filter((k) => !ids.has(k));
  assert.deepStrictEqual(vantar, [], 'Bættu við .claude/sidukort.json með eiganda: ' + vantar.join(', '));
});

test('engin síða er tvískráð og hver á eiganda og skrár sem eru til', () => {
  const sed = new Set();
  for (const s of kort.sidur) {
    assert.ok(!sed.has(s.id), 'tvískráð: ' + s.id); sed.add(s.id);
    assert.ok(s.eigandi, 'eiganda vantar: ' + s.id);
    for (const f of s.skilgreind || []) assert.ok(fs.existsSync(path.join(ROT, f)), s.id + ' vísar á skrá sem er ekki til: ' + f);
  }
});
