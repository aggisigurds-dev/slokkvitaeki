// „Senda" í árayfirlitinu (199) hengir reikninginn eftir SÖLUNNI, eins og aðrar sendileiðir (16.12.2026, d79997c1).
// Keyrsla: node --test test/aryfirlit-senda-reikning.test.cjs
//
// Áður var vistað PDF hengt beint við án samanburðar, svo breytt sala gat farið út með gömlu upphæðinni. Gervigögn.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '199-doc-year-grid.js'), 'utf8').replace(/\r\n/g, '\n');
const fra = SRC.indexOf("        var hasFile=function(x){");
const til = SRC.indexOf("        if(!choices.length){ alert('Engin skjöl til að senda", fra);
const numKey = /function numKey\(v\)\{[^\n]*\}/.exec(SRC)[0];
const chip = /function chipInvNum\(x\)\{[\s\S]*?\n  \}/.exec(SRC)[0];

async function vidhengi(inv, saleIdByNum) {
  assert.ok(fra > 0 && til > fra, 'fann ekki valkostasmíðina');
  const kall = [];
  const ctx = {
    window: {}, inv, rep: null, bru: null, y: '2026', section: { _saleIdByNum: saleIdByNum || {} },
    entryAttachment: async (x) => { kall.push('skra'); return { filename: 'vistad.pdf', url: 'x' }; },
    ReceiptSender: { invoiceAttachment: async (id) => { kall.push('sala:' + id); return { filename: 'ur-solu.pdf', content: 'y' }; } },
  };
  ctx.window.ReceiptSender = ctx.ReceiptSender;
  vm.createContext(ctx);
  vm.runInContext(numKey + '\n' + chip + '\nvar UT = (function(){\n' + SRC.slice(fra, til) + '\n return choices; })();', ctx);
  for (const c of ctx.UT) await c.build();
  return kall;
}

test('vistað skjal sem á sölu fer um invoiceAttachment (samanburður við söluna), ekki beint', async () => {
  const doc = { invoice_number: 'R-009100', storage_path: 'samningar/x.pdf' };
  assert.deepStrictEqual(await vidhengi(doc, { '9100': 55 }), ['sala:55']);
  assert.deepStrictEqual(await vidhengi(Object.assign({ _saleId: 56 }, doc)), ['sala:56']);
  assert.deepStrictEqual(await vidhengi({ _att: { name: 'X - R-009100 - #7.pdf', path: 'p' } }, { '9100': 55 }), ['sala:55']);
});

test('reikningur án sölu (Stólpi) fylgir áfram sem vistaða skráin', async () => {
  assert.deepStrictEqual(await vidhengi({ invoice_number: 'R-100123', drive_file_id: 'd1' }, { '9100': 55 }), ['skra']);
});
