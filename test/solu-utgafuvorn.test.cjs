// Útgáfuvörn sölu (142 ritillinn og 121 Sótt ✓): önnur vél má ekki verða yfirskrifuð. Keyrsla:
//   node --test test/solu-utgafuvorn.test.cjs
//
// AF HVERJU (8d0cbdfa): báðar leiðir skrifuðu línur, upphæðir og athugasemd eins og salan var þegar glugginn opnaðist,
// svo breyting sem var gerð á annarri vél í millitíðinni hvarf án þess að nokkur sæi það.
// Gögnin eru tilbúin (repóið er opið).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const les = (f) => fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', f), 'utf8').replace(/\r\n/g, '\n');
const S142 = les('142-sale-editor.js');
const SRC121 = les('121-pickup-checkout.js');

// Raunverulegu föllin úr 142
const SE = (() => {
  const fra = S142.indexOf('  function erIPayday(sale)');
  const til = S142.indexOf('  function breyttirReitir(a, b)');
  const lok = S142.indexOf('\n', til);
  assert.ok(fra > 0 && til > fra, '142 skilgreinir erIPayday, utgafa og breyttirReitir');
  const c = {};
  vm.runInNewContext(S142.slice(fra, lok) + '; this.erIPayday = erIPayday; this.utgafa = utgafa; this.breyttir = breyttirReitir;', c);
  return { erIPayday: c.erIPayday, _utgafa: c.utgafa, _breyttirReitir: c.breyttir };
})();

const SALA = { id: 41, num: 'R-000041', status: 'drog', customer_nafn: 'Prófun ehf', customer_id: 7, customer_kt: '000000-0000',
  linur: [{ desc: 'Yfirferð', qty: 2, unit_price_ex_vat: 1000, vsk_pct: 24 }], samtals: '2480', afslattur: 0, athugasemdir: 'upphafleg', greitt_med: 'reikningur', paid_at: null };

test('sama sala í annarri framsetningu telst óbreytt', () => {
  const sama = { ...SALA, samtals: 2480, customer_kt: '0000000000', linur: [{ vsk_pct: 24, unit_price_ex_vat: 1000, qty: 2, desc: 'Yfirferð' }], krafa_note: 'x', updated_at: 'seinna' };
  assert.equal(SE._breyttirReitir(SE._utgafa(SALA), SE._utgafa(sama)).length, 0);
});

test('breyttar línur, athugasemd, greiðsla og send krafa greinast', () => {
  const b = (x) => Array.from(SE._breyttirReitir(SE._utgafa(SALA), SE._utgafa({ ...SALA, ...x })));
  assert.deepEqual(b({ linur: [] }), ['línur']);
  assert.deepEqual(b({ athugasemdir: 'önnur' }), ['athugasemd']);
  assert.deepEqual(b({ paid_at: '2026-01-01T00:00:00Z' }), ['greiðsla']);
  assert.deepEqual(b({ krafa_sent_at: '2026-01-01T00:00:00Z' }), ['krafa']);
});

test('142 ber fersku röðina saman áður en skrifað er', () => {
  const i = S142.indexOf('async function commitEinu');
  const skrif = S142.indexOf("SB.from('solur').update({ ...update", i);
  const vorn = S142.indexOf('breyttirReitir(_utgafa, utgafa(fersk.data))', i);
  assert.ok(vorn > i && vorn < skrif, 'vörnin stendur á undan skrifunum');
});

test('Sótt ✓ á sölu sem breyttist annars staðar: stöðvar og skrifar ekkert', async () => {
  const kollud = [];
  let fersk = null;
  const SB = { from(tafla) {
    const k = { tafla, adgerd: null };
    kollud.push(k);
    const q = { update() { k.adgerd = 'update'; return q; }, insert() { k.adgerd = 'insert'; return q; }, select() { if (!k.adgerd) k.adgerd = 'select'; return q; },
      eq() { return q; }, in() { return q; }, single() { return q; }, maybeSingle() { return q; },
      then(res, rej) { return Promise.resolve({ error: null, data: k.adgerd === 'select' && tafla === 'solur' ? fersk : null }).then(res, rej); } };
    return q;
  } };
  const win = { DB: { sb: SB, cache: { jobs: [] } }, SaleEditor: SE };
  win.window = win;
  vm.runInNewContext(SRC121, { window: win, DB: win.DB, SaleEditor: SE, document: { querySelector() { return null; }, getElementById() { return null; }, addEventListener() {} },
    console: { log() {}, warn() {}, error() {} }, setTimeout() {}, clearTimeout() {}, alert() {} }, { filename: '121-pickup-checkout.js' });
  const opnud = { ...SALA, _utgafa: SE._utgafa(SALA) };
  fersk = { ...SALA, athugasemdir: 'bætt við á annarri vél' };
  const UNITS = [{ checked: true, unit: { id: 1, serial: 'A1' } }];
  await assert.rejects(() => win.PickupCheckout._sendSala.finalizePickup({ num: 'R-000041-V1', customer: 'Prófun ehf' }, opnud, UNITS, [], 'kort', null, null, 0, 0, '', false),
    /breyttist annars staðar.*athugasemd/);
  assert.equal(kollud.filter((k) => k.adgerd === 'update' || k.adgerd === 'insert').length, 0);
});
