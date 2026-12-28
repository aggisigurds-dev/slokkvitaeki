// „Allir viðskiptavinir" (157) opnuð beint af slóð: hleðslurnar bíða eftir gagnatengingunni í stað þess að gefast upp (24.12.2026).
// Keyrsla: node --test test/allir-vidsk-bein-opnun.test.cjs
//
// AF HVERJU: show() keyrði á undan DB.sb. loadDocStatus, loadDocYears og loadBankOnly hættu þá þegjandi og „Vantar skjöl" sýndi 1.372 í stað 195.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'js/patches/157-allir-vidskiptavinir.js'), 'utf8').replace(/\r\n/g, '\n');
const KAFLI = SRC.slice(SRC.indexOf('  let _tengingP = null;'), SRC.indexOf('  function show() {'));
const bid = (ms) => new Promise((r) => setTimeout(r, ms));

function hlada() {
  const window = {};
  const ctx = { window, setInterval, clearInterval, Date, Promise };
  vm.runInNewContext(KAFLI + '\n;this.tenging = tenging;', ctx);
  return { window, tenging: ctx.tenging };
}

test('tenging sem kemur seint: beðið er eftir henni, ekki gefist upp', async () => {
  const { window, tenging } = hlada();
  let svar = null;
  tenging().then((v) => { svar = v; });
  await bid(200);
  assert.equal(svar, null);
  window.DB = { sb: null, fetchAll() {} };
  await bid(200);
  assert.equal(svar, null, 'DB án sb telst ekki tengt');
  window.DB.sb = {};
  await bid(250);
  assert.equal(svar, true);
});

test('tengingin er til: engin bið', async () => {
  const { window, tenging } = hlada();
  window.DB = { sb: {}, fetchAll() {} };
  let svar = null;
  tenging().then((v) => { svar = v; });
  await Promise.resolve(); await Promise.resolve();
  assert.equal(svar, true);
});

test('allar þrjár hleðslurnar fara gegnum tenging(), og talan er ekki sýnd fyrr en hún er sótt', () => {
  for (const f of ['loadDocStatus', 'loadDocYears', 'loadBankOnly']) assert.match(SRC, new RegExp('tenging\\(\\)\\.then\\(' + f + '\\)'));
  assert.match(SRC, /'missing-docs','Vantar skjöl',\s+_docLoaded \? cntMissingDocs : '…'/);
});
