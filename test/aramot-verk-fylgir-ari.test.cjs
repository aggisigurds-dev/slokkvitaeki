'use strict';
// Áramót (24.12.2026): opin úttekt frá fyrra ári sem er rukkuð í janúar lokast á SITT ár. Áður fékk hún nýja árið, svo
// staðurinn taldist búinn allt árið og datt úr „eftir" án þess að nokkur hefði farið þangað.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const les = (f) => fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', f), 'utf8');

function heimur(iso, rod) {
  const map = { 1: rod }, t = Date.parse(iso);
  class D extends Date { constructor(...a) { if (a.length) super(...a); else super(t); } static now() { return t; } }
  const sameina = (a, b) => { for (const k of Object.keys(b)) a[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) ? sameina(a[k] || {}, b[k]) : b[k]; return a; };
  const w = {
    Date: D, console: { log() {}, warn() {} }, setTimeout() {}, addEventListener() {}, document: { getElementById: () => null },
    AppSettings: { path: (k) => (k === 'arsskodun_customers' ? map : null), save: async (p) => { sameina(map, p.arsskodun_customers); return true; } },
  };
  w.window = w; vm.createContext(w);
  vm.runInContext(les('476-i-vinnslu-kjarni.js'), w);
  vm.runInContext(les('266-arsskodun-workflow-sync.js'), w);
  const S = les('166-krofu-yfirlit.js'), i = S.indexOf('  function markWorkflowSent('), j = S.indexOf('\n  function monthBounds', i);
  vm.runInContext(S.slice(i, j) + '\n;window.markWorkflowSent = markWorkflowSent;', w);
  return { w, rod: map[1] };
}
const bid = () => new Promise((r) => setImmediate(r));
const DES = '2026-12-20T10:00:00Z', JAN = '2027-01-05T10:00:00Z';
const opin = () => ({ last_year_inspected: 2025, field_inspected_year: 2026, steps_2026: { uttekt: true, skyrsla: true, send: true } });

test('reikningur í janúar lokar úttekt fyrra árs á fyrra ári', async () => {
  const { w, rod } = heimur(JAN, opin());
  assert.equal(w.IVinnslu.er(1), true, 'opin úttekt 2026 sést í janúar');
  await w.ArsWorkflow.markInvoice(1);
  assert.equal(rod.last_year_inspected, 2026);
  assert.equal(rod.field_inspected_year, 0);
  assert.equal(rod.steps_2027, undefined);
  assert.equal(w.IVinnslu.er(1), false);
});
test('reikningur án skýrslu heldur úttekt fyrra árs opinni', async () => {
  const { w, rod } = heimur(JAN, { field_inspected_year: 2026, steps_2026: { uttekt: true } });
  await w.ArsWorkflow.markInvoice(1);
  assert.equal(rod.field_inspected_year, 2026);
  assert.equal(w.IVinnslu.er(1), true);
});
test('sama leið í desember: óbreytt', async () => {
  const { w, rod } = heimur(DES, opin());
  await w.ArsWorkflow.markInvoice(1);
  assert.equal(rod.last_year_inspected, 2026);
});
test('ný úttekt í janúar á lokuðu félagi fær nýja árið', async () => {
  const { w, rod } = heimur(JAN, { last_year_inspected: 2026, field_inspected_year: 0 });
  await w.ArsWorkflow.markInVinnsla(1);
  assert.equal(rod.field_inspected_year, 2027);
  await w.ArsWorkflow.markReport(1); await w.ArsWorkflow.markInvoice(1);
  assert.equal(rod.last_year_inspected, 2027);
});
test('desemberkrafa send í janúar kveikir ekki „í vinnslu" á nýja árinu hjá lokuðu félagi', async () => {
  const { w, rod } = heimur(JAN, { last_year_inspected: 2026, field_inspected_year: 0, steps_2026: { uttekt: true, skyrsla: true, send: true } });
  w.markWorkflowSent({ source: 'uttekt', customer_id: 1, created_at: '2026-12-18T09:00:00Z' }, {}); await bid();
  assert.equal(w.IVinnslu.er(1), false);
  assert.equal(rod.last_year_inspected, 2026);
  assert.equal(rod.steps_2027, undefined);
});
test('janúarkrafa á opna úttekt fyrra árs lokar fyrra ári', async () => {
  const { w, rod } = heimur(JAN, opin());
  w.markWorkflowSent({ source: 'uttekt', customer_id: 1, created_at: '2027-01-04T09:00:00Z' }, { attached_report: true }); await bid();
  assert.equal(rod.last_year_inspected, 2026);
});
test('desemberkrafa send í janúar snertir ekki verk sem er hafið á nýja árinu', async () => {
  const { w, rod } = heimur(JAN, { last_year_inspected: 2025, field_inspected_year: 2027, steps_2026: { uttekt: true, skyrsla: true, send: true } });
  w.markWorkflowSent({ source: 'uttekt', customer_id: 1, created_at: '2026-12-18T09:00:00Z' }, {}); await bid();
  assert.equal(rod.field_inspected_year, 2027);
  assert.equal(rod.last_year_inspected, 2026);
});
test('félag sem er lokað á árinu hreyfist ekki við nýja kröfu', async () => {
  const { w, rod } = heimur(DES, { last_year_inspected: 2026, field_inspected_year: 0 });
  w.markWorkflowSent({ source: 'uttekt', customer_id: 1, created_at: '2026-12-18T09:00:00Z' }, {}); await bid();
  assert.equal(rod.field_inspected_year, 0);
  assert.equal(w.IVinnslu.er(1), false);
});
test('168 merkir skýrslu fyrra árs á opna úttekt; 190, 191 og 122 spyrja sömu reglu', () => {
  assert.match(les('168-company-inspection-report.js'), /ArsWorkflow\.verkAr\(co\.id\)/);
  for (const f of ['190-thjonustu-verkstaedi.js', '191-unit-i-vinnslu.js', '122-samningshafar-receive.js']) assert.match(les(f), /IVinnslu\.verkAr\(/, f);
});
