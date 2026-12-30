// 374: smellur á „Sæki teikninguna…“ leitar aldrei hjá sveitarfélaginu eigi hæðin teikningu þegar.
//   node --test test/teikning-smellur-i-bid.test.cjs
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const K = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '374-teikning-saekja.js'), 'utf8').replace(/\r\n/g, '\n');
const kafli = K.slice(K.indexOf('  function haedarSlod() {'), K.indexOf('  function skreyta() {'));

function smella(plan, bgImage) {
  let f = null; const ut = { leit: 0, hlada: 0 };
  const dm = { dataset: {}, style: {}, querySelector: () => ({}), addEventListener: (t, g) => { f = g; } };
  const w = { document: { getElementById: () => dm }, saekja: () => { ut.leit++; }, TeiknBord: { virk: () => 0 },
    FloorPlan: { companyId: 7, plans: { 7: plan }, bgImage, load: () => { ut.hlada++; } } };
  w.window = w; vm.runInNewContext(kafli + '\nundirbuaDrop();', w); f(); return ut;
}
test('teikning til, mynd á leiðinni: sótt aftur, engin leit', () => assert.deepEqual(smella({ haedir: [{ image_url: 'm1' }] }, null), { leit: 0, hlada: 1 }));
test('teikning sést: smellur gerir ekkert', () => assert.deepEqual(smella({ haedir: [{ image_url: 'm1' }] }, {}), { leit: 0, hlada: 0 }));
test('engin teikning til: leitin virkar áfram', () => {
  assert.deepEqual(smella({ haedir: [{ image_url: null }] }, null), { leit: 1, hlada: 0 });
  assert.deepEqual(smella(undefined, null), { leit: 1, hlada: 0 });
});
