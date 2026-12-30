// Hvaða Payday-röð gildir fyrir R-númer (netvörður 17.12.2026: kreditreikningur má aldrei koma í stað reiknings).
const test = require('node:test');
const assert = require('node:assert');
const { _veljaRod: velja } = require('../netlify/functions/payday-reikningur-pdf.cjs');

const r = (payday_id, status) => ({ payday_id, status, number: payday_id });

test('kreditreikningur er aldrei valinn', () => {
  assert.strictEqual(velja([r('k', 'CREDIT'), r('f', 'CANCELLED')], 'f').payday_id, 'f');
  assert.strictEqual(velja([r('k', 'CREDIT')], null), null);
});
test('endurútgefinn reikningur gengur fyrir felldum', () => {
  assert.strictEqual(velja([r('n', 'PAID'), r('f', 'CANCELLED')], 'f').payday_id, 'n');
  assert.strictEqual(velja([r('f', 'CANCELLED'), r('n', 'SENT')], null).payday_id, 'n');
});
test('kenni sölunnar ræður þegar spegillinn er á eftir', () => {
  assert.strictEqual(velja([r('g', 'PAID')], 'nytt').payday_id, 'nytt');
  assert.strictEqual(velja([], 'nytt').payday_id, 'nytt');
});
test('ekkert til: null', () => {
  assert.strictEqual(velja([], null), null);
});
