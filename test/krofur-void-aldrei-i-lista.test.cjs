// Ógild sala (status 'void') er aldrei krafa — í ENGRI sýn Kröfu yfirlits (166, 24.12.2026).
// Tilefni: „📚 Allt" hafði enga void-síu og sýndi R-001076 (void drög Arnarhvolls, sömu skýrslu og R-001082) með virkum
// „Senda kröfu"-takka. Kóðabúturinn sem byggir fyrirspurnina er sóttur ÚR patch-skránni sjálfri og keyrður gegn
// þykjustu-fyrirspurnasmið sem skráir hverja síu; hvert yfirlit verður að útiloka void.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '166-krofu-yfirlit.js'), 'utf8');
const m = /let q = SB\.from\('solur'\)\s*\.select\('id,num,customer_nafn,customer_id,customer_base_id,customer_kt,krafa_netfang,samtals,greitt_med,athugasemdir,krafa_note,created_at,updated_at,paid_at[\s\S]*?return q\.order\([^;]*;/.exec(src);

function keyra(vf) {
  const kall = [];
  const smidur = {};
  ['select', 'eq', 'is', 'neq', 'not', 'or', 'order', 'range'].forEach(n => { smidur[n] = (...a) => { kall.push([n, ...a]); return smidur; }; });
  const SB = { from: () => smidur };
  new Function('SB', 'vf', 'from', 'to', m[0])(SB, vf, 0, 999);
  return kall;
}
// útilokar void? (neq status void, eða null-örugga .or-síuna)
const utilokarVoid = (kall) => kall.some(k =>
  (k[0] === 'neq' && k[1] === 'status' && k[2] === 'void') ||
  (k[0] === 'or' && /status\.is\.null,status\.neq\.void/.test(String(k[1]))));

test('fyrirspurnabúturinn finnst í patch-skránni', () => { assert.ok(m, 'fyrirspurnin í 166 fannst ekki'); });

for (const vf of ['krofur', 'osendar', 'ogreiddar', 'greiddar', 'allt']) {
  test('yfirlitið „' + vf + '" útilokar void-sölu', () => {
    assert.ok(utilokarVoid(keyra(vf)), 'yfirlitið ' + vf + ' hleypir void í gegn');
  });
}

test('„allt" heldur báðum: engin paid_at-sía (greitt og ógreitt)', () => {
  const kall = keyra('allt');
  assert.ok(!kall.some(k => k[1] === 'paid_at'), 'allt má ekki síar á paid_at');
});
test('„greiddar" heldur paid_at-síunni', () => {
  assert.ok(keyra('greiddar').some(k => k[0] === 'not' && k[1] === 'paid_at'));
});
