// „Setja í reikning" við afhendingu (121): spurt er með kúnna og upphæð ÁÐUR en salan vistast og krafan fer í Payday (24.12.2026).
// Keyrsla: node --test test/afhending-krafa-stadfesting.test.cjs
//
// AF HVERJU: afhending sendir kröfuna um leið og salan er kláruð (offerReceiptPrint → KrofuYfirlit.sendaIReit), jafn þegjandi og söluborðið
// gerði áður en 07 fékk sömu spurningu (test/sala-krafa-stadfesting.test.cjs). Ekkert net, engin skrif. Gervigögn.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'js/patches/121-pickup-checkout.js'), 'utf8').replace(/\r\n/g, '\n');

function hlada({ erIPayday = () => false, svar = true } = {}) {
  const spurt = [];
  const Confirm = { show: (texti, o) => { spurt.push({ texti, o }); return Promise.resolve(svar); } };
  const win = { DB: { sb: {}, cache: { jobs: [] } }, Confirm, SaleEditor: { erIPayday } };
  win.window = win;
  vm.runInNewContext(SRC, {
    window: win, DB: win.DB, Confirm, document: { querySelector() { return null; }, getElementById() { return null; }, addEventListener() {} },
    console: { log() {}, warn() {}, error() {} }, setTimeout() {}, clearTimeout() {}, alert() {},
  }, { filename: '121-pickup-checkout.js' });
  return { k: win.PickupCheckout._krafa, spurt };
}
const SALA = { id: 1, num: 'R-000001' };

test('spurt er aðeins þegar krafa fer út: á reikning já, kort og reiðufé nei', () => {
  const { k } = hlada();
  assert.equal(k.krafaFerUt(SALA, 'reikningur'), true);
  assert.equal(k.krafaFerUt(SALA, 'kort'), false);
  assert.equal(k.krafaFerUt(SALA, 'reidufe'), false);
});

test('sala sem er þegar komin í Payday: engin ný krafa fer út, svo ekki er spurt', () => {
  const { k } = hlada({ erIPayday: () => true });
  assert.equal(k.krafaFerUt(SALA, 'reikningur'), false);
});

test('spurningin nefnir kúnna, kennitölu og upphæð, og svarið ræður', async () => {
  const ja = hlada({ svar: true });
  assert.equal(await ja.k.spyrjaUmKrofu(12345, { nafn: 'Prófun ehf', kt: '1111111119' }), true);
  const { texti, o } = ja.spurt[0];
  assert.match(texti, /STRAX út í Payday/);
  assert.match(texti, /Viðskiptavinur: Prófun ehf/);
  assert.match(texti, /Kennitala: 111111-1119/);
  assert.match(texti, /12\.345/);
  assert.equal(o.okText, 'Afhenda og senda kröfu');
  const nei = hlada({ svar: false });
  assert.equal(await nei.k.spyrjaUmKrofu(12345, {}), false);
});

test('engin gild kennitala í glugganum: textinn segir það, líka fyrir 999999-9999', () => {
  const { k } = hlada();
  for (const kt of ['', '999999-9999', '123']) assert.match(k.krofuTexti(1, { nafn: 'X', kt }), /Kennitala: engin í glugganum/);
});

test('klára-takkinn: spurt er á undan finalizePickup, og „nei" og lokaður gluggi hætta við', () => {
  const byrjun = SRC.indexOf("dlg.querySelector('#_pkc-finalize').addEventListener('click'");
  const smellur = SRC.slice(byrjun, SRC.indexOf('await finalizePickup(', byrjun));
  assert.ok(byrjun > 0 && smellur.length > 100);
  assert.match(smellur, /krafaFerUt\(sale, payMethod\)/);
  assert.match(smellur, /await spyrjaUmKrofu\(/);
  assert.match(smellur, /if \(!ja\) return;/);
  assert.match(smellur, /if \(!dlg\.isConnected\)/);
  assert.match(smellur, /if \(!ja\) finalBtn\.disabled = false/);   // takkinn verður aftur virkur eftir „Hætta við"
});

test('tómur eða rangur kt-reitur: kennitala sölunnar er sýnd, því krafan fer á hana', () => {
  const K = hlada().k;
  const sala = { id: 1, customer_kt: '111111-1119' };
  assert.match(K.krofuTexti(1000, { nafn: 'A', kt: '' }, sala), /Kennitala: 111111-1119 \(skráð á söluna/);
  assert.match(K.krofuTexti(1000, { nafn: 'A', kt: '222222-2229' }, sala), /Kennitala: 222222-2229\n/);
  assert.match(K.krofuTexti(1000, { nafn: 'A', kt: '' }, { id: 1, customer_kt: '999999-9999' }), /engin í glugganum/);
  assert.match(K.krofuTexti(1000, { nafn: 'A', kt: '' }, null), /engin í glugganum/);
});
