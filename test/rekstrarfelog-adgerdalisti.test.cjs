const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const les = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const src = les('js/patches/175-rekstrarfelog.js');
const a = src.indexOf('function adgerdalistiRadir('), b = src.indexOf('async function saekjaAdgerdalista(');
const { radir, csv } = new Function('fmtKt', src.slice(a, b) + ';return {radir:adgerdalistiRadir,csv:adgerdalistiCsv};')((k) => String(k || ''));
const r = (firm, nafn, cls, x) => ({ firm, b: { nafn, kt: '0000000000' }, s: Object.assign({ cls, units: 0, ar: {}, next: null, overdue: false }, x) });

test('brýnast fyrst: vantar, liðin, engin gögn, í lagi', () => {
  const ut = radir([r('B', 'Í lagi', 'done', { units: 3, ar: { 2026: { done: true } } }), r('A', 'Tóm', 'none'), r('A', 'Liðin', 'done', { overdue: true }), r('C', 'Vantar', 'need')], ['2023', '2024', '2025', '2026']);
  assert.deepStrictEqual(ut.slice(1).map((x) => x[1]), ['Vantar', 'Liðin', 'Tóm', 'Í lagi']);
  assert.ok(ut.every((x) => x.length === ut[0].length));
  assert.strictEqual(ut[4][9], 'x');
  assert.strictEqual(ut[1][3], 'Vantar úttekt 2026');
});
test('csv opnast rétt í íslensku Excel og les aldrei nafn sem formúlu', () => {
  const t = csv([['a"b', '=1+1', 5]]);
  assert.strictEqual(t, '\ufeff"a""b";"\'=1+1";"5"');
});
test('gamla Excel-skráin er ekki birt og engin síða vísar á hana', () => {
  assert.match(les('build-dist.js'), /'rekstrarfelog-uttektir\.xlsx'/);
  assert.ok(!src.includes('rekstrarfelog-uttektir.xlsx'));
});
