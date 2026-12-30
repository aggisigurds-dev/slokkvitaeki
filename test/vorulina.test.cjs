// Próf: sameiginlega vörulínan (603) og „Komið úr þjónustu" í Afgreiðslu (269 hopar). Öll gögn tilbúin.
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const les = f => fs.readFileSync(path.join(__dirname, '..', 'js/patches', f), 'utf8');

function lina() {
  const w = { POS: { linuLitur: () => '#dc2626', linuHeiti: (d, q) => d + ' × ' + q } }, hl = [];
  w.window = w; w.document = { createElement: () => ({}), head: { appendChild() {} }, addEventListener: (t, f) => hl.push(f) }; w.Event = class { constructor(t) { this.type = t; } };
  vm.createContext(w); vm.runInContext(les('603-vorulina.js'), w); return { L: w.VoruLina, smella: hl[0] };
}
test('stillirinn fer aldrei undir 1 og ræður við brot', () => {
  const { L } = lina();
  assert.equal(L.naesta('1', -1), 1); assert.equal(L.naesta('3', -1), 2); assert.equal(L.naesta('2.5', 1), 3.5); assert.equal(L.naesta('', 1), 1); assert.equal(L.naesta('0.5', -1), 0.5);
});
test('− / + skrifar í magnreitinn og sendir input; læstur reitur er ósnertur', () => {
  const { smella } = lina(); const sent = [];
  const i = { value: '4', disabled: false, dispatchEvent: e => sent.push(e.type) };
  const b = { classList: { contains: k => k === 'vl-up' }, parentElement: { querySelector: () => i } };
  smella({ target: { closest: () => b } }); assert.equal(i.value, 5); assert.deepEqual(sent, ['input']);
  i.disabled = true; smella({ target: { closest: () => b } }); assert.equal(i.value, 5);
});
test('línan sleppir HTML úr vöruheiti, sýnir ✕ aðeins þegar má eyða', () => {
  const { L } = lina(), h = L.lina({ desc: '<b>x</b>', magn: 2, tot: '10 kr' });
  assert.ok(!h.includes('<b>x</b>')); assert.ok(!h.includes('vl-eyda'));
  assert.ok(L.lina({ desc: 'a', magn: 1, tot: '', eyda: { attrs: 'data-i="0"', nafn: 'a' } }).includes('vl-eyda'));
});
test('gluggarnir þrír nota línuna, og verð í Breyta er slegið inn með vsk en geymt án', () => {
  ['121-pickup-checkout.js', '142-sale-editor.js', '430-verkspjald.js'].forEach(f => assert.match(les(f), /VoruLina\.lina\(/, f));
  assert.match(les('142-sale-editor.js'), /unit_price_ex_vat = v \/ \(1 \+ \(\+_sale\.linur\[i\]\.vsk_pct \|\| 24\) \/ 100\)/);
});

function hopar(units, jobs) {
  const s = les('269-verkstaedi-loaned.js'), a = s.indexOf('  const aVerkkorti ='), b = s.indexOf('  const synileg ='), c = s.indexOf('  function hopar()'), d = s.indexOf('  // Miðinn í Afgreiðslu opnar');
  const DB = { cache: { units }, getWorkshopJobs: () => jobs || [], getReadyJobs: () => [] };
  return new Function('window', 'DB', '_loadedAt', '_shop', s.slice(a, b) + s.slice(c, d) + '\nreturn hopar();')({ DB }, DB, 0, []);
}
const t = (id, client, custody_status) => ({ id, client, status: 'loaned', custody_status });
test('fyrirtæki með merkt tæki fær einn hóp; tæki í verki er ekki talið tvisvar', () => {
  const h = hopar([t(1, 'Próf A'), t(2, 'Próf A'), t(3, 'Próf B'), { id: 4, client: 'Próf C', status: 'active' }], [{ units: [{ uttaeki_id: 3, status: 'received' }] }]);
  assert.deepEqual(h.map(x => [x.customer, x.units.length, x.status]), [['Próf A', 2, 'received']]);
});
test('staða hópsins: öll tilbúin → Tilbúin, sum → Í vinnslu', () => {
  assert.equal(hopar([t(1, 'A', 'tilbuid'), t(2, 'A', 'tilbuid')])[0].status, 'ready');
  assert.equal(hopar([t(1, 'A', 'tilbuid'), t(2, 'A')])[0].status, 'inprogress');
});

function samtolur() {
  const s = les('430-verkspjald.js'), a = s.indexOf('  function samtolurSolu('), b = s.indexOf('  const iSendingu');
  return new Function(/const heilPrs = .*;/.exec(s)[0] + s.slice(a, b) + '\nreturn samtolurSolu;')();
}
const linur = q => [{ qty: q, unit_price_ex_vat: 1000, vsk_pct: 24 }];
test('Verkspjald: breytt magn heldur prósentunni á sölunni', () => {
  const u = samtolur()({ samtals: 1054, afslattur: 186 }, linur(3));
  assert.deepEqual([u.samtals, u.afslattur, u.upphaed_an_vsk + u.vsk_upphaed], [3162, 558, 3162]);
});
test('Verkspjald: ný prósenta á allt kemur í stað þeirrar gömlu, og 0 tekur hana af', () => {
  const s = { samtals: 1054, afslattur: 186 }, f = samtolur();
  assert.deepEqual([f(s, linur(1), 10).samtals, f(s, linur(1), 10).afslattur], [1116, 124]);
  assert.deepEqual([f(s, linur(1), 0).samtals, f(s, linur(1), 0).afslattur], [1240, 0]);
});
test('Verkspjald: magn, verð og afsláttur á allt eru reitir, og − / + ná inn í shadow DOM', () => {
  const s = les('430-verkspjald.js');
  ['sala-magn', 'sala-verd', 'sala-afsl', 'sala-allt'].forEach(k => assert.ok(s.includes(k), k));
  const { smella } = lina(), i = { value: '1', dispatchEvent() {} };
  const b = { classList: { contains: k => k === 'vl-up' }, parentElement: { querySelector: () => i }, closest() { return this; } };
  smella({ target: { closest: () => null }, composedPath: () => [b] }); assert.equal(i.value, 2);
});
test('Heil prósenta: sama regla í 121 og 430, og rúnnun á lítilli sölu festir hana ekki í krónum', () => {
  const na = f => /const heilPrs = .*;/.exec(les(f))[0];
  assert.equal(na('121-pickup-checkout.js'), na('430-verkspjald.js'));
  const f = new Function(na('430-verkspjald.js') + 'return heilPrs;')();
  assert.deepEqual([f(50, 496), f(186, 1240), f(0, 496), f(1000, 7777), f(155, 1240)], [10, 15, 0, 0, 0]);
});
