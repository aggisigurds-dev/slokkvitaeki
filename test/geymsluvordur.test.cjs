// Geymsluvörðurinn (461) hreinsar skyndiminni teikningasafnsins og lætur gögn vera.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const vm = require('node:vm');
const kodi = fs.readFileSync(require('node:path').join(__dirname, '..', 'js', 'patches', '461-geymsluvordur.js'), 'utf8');
function geymsla(thak) {
  const m = new Map();
  const staerd = () => [...m].reduce((s, [k, v]) => s + (k.length + v.length) * 2, 0);
  return { m, get length() { return m.size; }, key: (i) => [...m.keys()][i], getItem: (k) => (m.has(k) ? m.get(k) : null), removeItem: (k) => m.delete(k),
    setItem(k, v) { const fyrir = m.has(k) ? (k.length + m.get(k).length) * 2 : 0; if (staerd() - fyrir + (k.length + String(v).length) * 2 > thak) { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; } m.set(k, String(v)); } };
}
test('full geymsla: skyndiminni safnsins víkur fyrir gögnum, gögn standa', () => {
  const LS = geymsla(5000);
  LS.setItem('slokk_trip_1', 'x'.repeat(200));
  for (let i = 0; i < 4; i++) LS.setItem('bupp_skrar_v2_' + i, 'y'.repeat(500));
  const sent = [];
  const window = { localStorage: LS, logProblem: (k, t) => sent.push([k, t]) };
  vm.runInNewContext(kodi, { window, console: { log() {}, warn() {} }, setInterval: () => 0, clearInterval() {} });
  LS.setItem('slokk_trip_2', 'z'.repeat(600));
  assert.equal(LS.getItem('slokk_trip_2').length, 600);
  assert.equal(LS.getItem('slokk_trip_1').length, 200);
  assert.equal([...LS.m.keys()].filter((k) => k.startsWith('bupp_skrar_')).length, 0);
  assert.ok(sent.some(([k]) => k === 'localstorage_hopar'));
});
