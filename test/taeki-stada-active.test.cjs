// Próf: skrifleiðir tækjaskrár setja status 'active' — aldrei 'ok' (verkefni 074f0228).
//   node --test test/taeki-stada-active.test.cjs
// Agnar: „SÆ-leiðin setur tæki á status ok í stað active“. Engum gögnum breytt; aðeins kóðaleiðin.
// Það sem má ALDREI bila:
//   · Bílstjórinn (219) merkir „✓ Yfirfarið“ með 'active' + dagsetningu og sér það áfram sem yfirfarið;
//   · eldri skráningar með 'ok' / 'Í lagi' lesast eins og áður;
//   · eldri skoðunardagsetning þurrkast ekki út með einu tappi án staðfestingar.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const les = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

function bilstjori() {
  const window = { addEventListener() {} };
  const document = { readyState: 'loading', addEventListener() {} };
  vm.runInNewContext(les('js/patches/219-bilstjori.js'), { window, document, location: { pathname: '/', search: '', hash: '' },
    addEventListener() {}, setTimeout() {}, clearTimeout() {}, setInterval() {}, clearInterval() {}, console: { log() {}, warn() {} } });
  return window.Bilstjori._stadaTaekis;
}

const i_dag = new Date().toISOString().slice(0, 10);
const AR = new Date().getFullYear();
const FYRR = AR + '-01-02' === i_dag ? AR + '-01-01' : AR + '-01-02';

test('„✓ Yfirfarið“ skrifar active og dagsetningar', () => {
  const upd = bilstjori().updateForState('yfirfarid');
  assert.strictEqual(upd.status, 'active');
  assert.strictEqual(upd.last_insp, i_dag);
});

test('tæki sem var rétt merkt sést sem yfirfarið (lesarinn fylgir skrifaranum)', () => {
  const B = bilstjori();
  assert.strictEqual(B.unitState(B.updateForState('yfirfarid')), 'yfirfarid');
  assert.strictEqual(B.unitState(B.updateForState('oskodad')), 'oskodad');
  assert.strictEqual(B.unitState(B.updateForState('verkstaedi')), 'verkstaedi');
});

test('eldri gildi lesast eins; úrelt og fyrri ár eru óskoðuð', () => {
  const B = bilstjori();
  for (const status of ['active', 'ok', 'Í lagi', null]) assert.strictEqual(B.unitState({ status, last_insp: FYRR }), 'yfirfarid', String(status));
  for (const status of ['urelt', 'onytt', 'geymsla']) assert.strictEqual(B.unitState({ status, last_insp: FYRR }), 'oskodad', status);
  assert.strictEqual(B.unitState({ status: 'active', last_insp: (AR - 1) + '-12-31' }), 'oskodad');
  assert.strictEqual(B.unitState({ status: 'active', last_insp: null }), 'oskodad');
});

test('eldri skoðun er ekki hreinsuð án staðfestingar; skoðun dagsins er það (eins og áður)', () => {
  const B = bilstjori();
  assert.match(B.hreinsaSpurning({ last_insp: FYRR }, 'yfirfarid', 'oskodad'), /Hreinsa þá skoðunardagsetningu/);
  assert.strictEqual(B.hreinsaSpurning({ last_insp: i_dag }, 'yfirfarid', 'oskodad'), '');
  assert.strictEqual(B.hreinsaSpurning({ last_insp: FYRR }, 'oskodad', 'yfirfarid'), '');
});

test('engin skrifleið tækja skrifar status ok', () => {
  for (const f of ['index.html', 'js/patches/179-mottaka-arrival.js', 'js/patches/219-bilstjori.js', 'js/patches/269-verkstaedi-loaned.js']) {
    assert.doesNotMatch(les(f), /status\s*:\s*['"]ok['"]/, f);
  }
  assert.doesNotMatch(les('js/patches/00-legacy.js'), /<option value="ok"/, '00-legacy: fellilistinn má ekki bjóða ok');
});
