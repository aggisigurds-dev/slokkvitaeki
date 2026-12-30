// Confirm.show({ varlega: true }): Enter þýðir ekki „já" og fókusinn er á „Hætta við" (24.12.2026). Notað þar sem krafa fer út (07, 121).
// Keyrsla: node --test test/confirm-varlega.test.cjs
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'js/utils.js'), 'utf8').replace(/\r\n/g, '\n');
const KAFLI = SRC.slice(SRC.lastIndexOf('\n', SRC.search(/Confirm\s*=\s*\{/)) + 1, SRC.indexOf('var QR='));

async function spyrja(opts, lykill) {
  let hlust = null, fokus = null;
  const hnappar = {};
  const hn = (s) => hnappar[s] || (hnappar[s] = { h: {}, addEventListener(t, f) { this.h[t] = f; }, focus() { fokus = s; } });
  const document = { getElementById: () => null, body: { appendChild() {} }, addEventListener(t, f) { hlust = f; }, removeEventListener() {},
    createElement: () => ({ style: {}, querySelector: hn, addEventListener() {}, remove() {} }) };
  const ctx = { document, setTimeout: (f) => f(), Promise, String };
  ctx.window = ctx;
  vm.runInNewContext(KAFLI + '\n;this.C = typeof Confirm !== "undefined" ? Confirm : window.Confirm;', ctx);
  let svar = 'ósvarað';
  ctx.C.show('Senda?', opts).then((v) => { svar = v; });
  hlust({ key: lykill, preventDefault() {} });
  await new Promise((r) => setImmediate(r));
  return { svar, fokus };
}

test('venjuleg spurning er óbreytt: Enter er já og fókusinn á já-takkanum', async () => {
  assert.deepEqual(await spyrja({}, 'Enter'), { svar: true, fokus: '#_cfm-ok' });
  assert.equal((await spyrja({}, 'Escape')).svar, false);
});

test('varlega: Enter svarar ekki já, fókusinn er á „Hætta við" og Esc hættir við', async () => {
  assert.deepEqual(await spyrja({ varlega: true }, 'Enter'), { svar: 'ósvarað', fokus: '#_cfm-no' });
  assert.equal((await spyrja({ varlega: true }, 'Escape')).svar, false);
});

test('báðar kröfuspurningarnar nota varlega', () => {
  for (const f of ['07-sala-checkout-dialog.js', '121-pickup-checkout.js']) {
    const s = fs.readFileSync(path.join(__dirname, '..', 'js/patches', f), 'utf8');
    assert.match(s, /Confirm\.show\([^\n]*varlega: true/, f);
  }
});

// 30.12.2026: opnaðist ný spurning ofan í eldri svaraði eitt Enter „já" við BÁÐUM og eldra loforðið hékk.
test('ný spurning víkur þeirri eldri án svars; Enter svarar aðeins þeirri sem sést', async () => {
  const hlust = new Set(); let opinn = null;
  const document = { getElementById: () => opinn, body: { appendChild(d) { opinn = d; d.isConnected = true; } },
    addEventListener(t, f) { hlust.add(f); }, removeEventListener(t, f) { hlust.delete(f); },
    createElement: () => ({ style: {}, isConnected: false, querySelector: () => ({ addEventListener() {}, focus() {} }), addEventListener() {}, remove() { this.isConnected = false; if (opinn === this) opinn = null; } }) };
  const ctx = { document, setTimeout: (f) => f(), Promise, String }; ctx.window = ctx;
  vm.runInNewContext(KAFLI + '\n;this.C = typeof Confirm !== "undefined" ? Confirm : window.Confirm;', ctx);
  let a = 'ósvarað', b = 'ósvarað';
  ctx.C.show('Eyða?').then((v) => { a = v; }); ctx.C.show('Vista?').then((v) => { b = v; });
  [...hlust].forEach((f) => f({ key: 'Enter', preventDefault() {} }));
  await new Promise((r) => setImmediate(r));
  assert.deepEqual([a, b, hlust.size], ['ósvarað', true, 0]);
});
