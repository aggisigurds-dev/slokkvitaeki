// 24.12.2026: Reikningur og Staða á skoðunarborðunum fjórum (385 · 392 · 418) sáust ekki í 1440 px skjá — dálkarnir voru taldir
// með nth-child í 392 með 1398 px lágmarki og ársmerkin (4 × 46 + 3 × 4 = 196 px) fylltu 196 px dálk upp á brún.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const les = (f) => fs.readFileSync(path.join(__dirname, '..', 'js/patches', f), 'utf8').replace(/\r\n/g, '\n');
const s385 = les('385-slokkvikerfi.js'), s392 = les('392-skodun-midar.js'), s418 = les('418-skodun-efri.js'), s157 = les('157-allir-vidskiptavinir.js');

const INNI = 1170;      // innanmál töflunnar í 1440 px glugga með hliðarstiku
const ARSMERKI = 196;   // fjögur 46 px merki með 4 px bili

// Þéttu breiddirnar úr stílblaði 385, reiknaðar fyrir gefinn fjölda skrefa
function thettar(skref, einingar) {
  const til = s385.indexOf("'@container sktbl (min-width:1450px)");
  assert.ok(til > 0, 'dálkabreiddirnar eiga að búa í 385, þéttar undir 1450 px');
  const kafli = s385.slice(s385.lastIndexOf('col._sk-c-nafn', til), til);
  const b = {};
  for (const m of kafli.matchAll(/col\._sk-c-(\w+)\{width:(?:([\d.]+)(px|%)|' \+ \(SKREF\.length \* (\d+) \+ (\d+)\))/g)) {
    b[m[1]] = m[2] ? (m[3] === '%' ? INNI * m[2] / 100 : +m[2]) : skref * m[4] + +m[5];
  }
  if (!einingar) delete b.ein;
  return b;
}

test('allir dálkar rúmast í 1440 px og nótan heldur eftir lesanlegu plássi', () => {
  for (const [skref, ein] of [[3, true], [3, false], [4, false]]) {
    const b = thettar(skref, ein);
    assert.deepEqual(Object.keys(b).sort(), ['ar', 'heim', 'man', 'nafn', 'skref', 'stada', 'verd'].concat(ein ? ['ein'] : []).sort());
    const nota = INNI - Object.values(b).reduce((a, x) => a + x, 0);
    assert.ok(nota >= 90, skref + ' skref, einingar ' + ein + ': nótan fær ' + Math.round(nota) + ' px');
    assert.ok(b.ar >= ARSMERKI + 8, 'ársmerkin þurfa loft í dálknum sínum');
    assert.ok(b.stada >= 180, 'stöðuplatan með hakinu er 163 px + innra bil');
  }
});

test('lágmarksbreidd töflunnar þvingar ekki skrun í 1440 px', () => {
  const m = s385.match(/table\._sk-tbl\{[^}]*min-width:(\d+)px/);
  assert.ok(+m[1] <= INNI, 'lágmark ' + m[1]);
  assert.doesNotMatch(s392, /table\._sk-tbl'[^\n]*min-width/, '392 á ekki að setja annað lágmark ofan á');
  assert.doesNotMatch(s392, /R\('table\._sk-tbl colgroup col:nth-child/, 'dálkar taldir eftir röð hitta á rangan dálk þegar Einingar bætast við');
});

test('dálkarnir bera klasa í sömu röð og hausarnir, og röðun er áfram á hverjum haus', () => {
  const cols = s385.match(/<colgroup>' \+ \[([^\]]+)\]\.concat\(FLOKKUR\.einingar \? \[([^\]]+)\] : \[\], \[([^\]]+)\]\)/);
  assert.ok(cols, 'colgroup með klösum vantar');
  const rod = (cols[1] + ',' + cols[2] + ',' + cols[3]).match(/\w+/g);
  const haus = s385.slice(s385.indexOf("'<thead><tr>' + th("), s385.indexOf('</tr></thead><tbody>'));
  assert.deepEqual([...haus.matchAll(/\bth\('(\w+)'/g)].map((m) => m[1]), rod);
});

test('ársdálkurinn heldur bili við mánuðinn í þétta laginu', () => {
  assert.match(s418, /tbody td:nth-child\(4\)', 'padding-left:4px!important;padding-right:4px!important'/);
  assert.match(s418, /@container sktbl \(max-width:1449\.9px\)/);
});

test('Allir viðskiptavinir: þéttu dálkarnir skilja Athugasemd eftir ≥ 110 px í 1190 px', () => {
  assert.match(s157, /\.data-table-scroll\{[^}]*container:avtbl\/inline-size/);
  const m = s157.match(/@container avtbl \(max-width:[\d.]+px\)\{'\s*\+ \[([\d,]+)\]/);
  assert.ok(m, 'þéttu breiddirnar vantar');
  const b = m[1].split(',').map(Number);
  assert.equal(b.length, 9);
  assert.ok(1188 - b.reduce((a, x) => a + x, 0) >= 110);
});
