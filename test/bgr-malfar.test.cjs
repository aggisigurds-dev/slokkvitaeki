// Orðfar Búnaðargreininga (verk/malfar.cjs): vinnuorð og þekktar villur eiga að sjást áður en greining er vistuð.
// Dæmin eru tilbúin.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { ordfar, LENGD } = require('../.claude/skills/arnold/scripts/bunadargreining/verk/malfar.cjs');

test('skýr texti fær enga aðvörun', () => {
  assert.deepStrictEqual(ordfar({
    athugasemdir: ['Táknin eru talin og borin saman við teikninguna.'],
    items: [{ stadur: 'Gangur við stigahús, við útgang', tegund: 'Léttvatn 9 l' }],
  }), []);
});

test('vinnuorð lotunnar og stafsetningarvillur eru nefnd', () => {
  const ut = ordfar({
    athugasemdir: ['Yfirlag staðfest, hnit ±20 dílar (skrad_taeki 0).'],
    items: [{ stadur: 'Þverar gangur framan við andyri' }],
    heimildir: [{ titill: 'Blað 1', athugasemd: 'Lesið úr textalagi.' }],
  }).join('\n');
  for (const ord of ['Yfirlag', 'dílar', 'skrad_taeki', 'Þverar gang', 'andyri', 'textalag']) assert.ok(ut.includes(ord), ord);
});

test('veggur af texta í athugasemd er nefndur', () => {
  const ut = ordfar({ athugasemdir: ['a'.repeat(LENGD + 1)] });
  assert.strictEqual(ut.length, 1);
  assert.match(ut[0], /skiptu í fleiri stutt atriði/);
});
