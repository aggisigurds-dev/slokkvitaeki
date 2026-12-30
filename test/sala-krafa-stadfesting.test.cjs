// „Setja í reikning" í söluborðinu: kúnni, upphæð og netfang eru staðfest ÁÐUR en salan vistast, og krafan bíður í Kröfu yfirliti (07).
// Keyrsla: node --test test/sala-krafa-stadfesting.test.cjs
//
// AF HVERJU: 23.12.2026 fóru tveir reikningar út í Payday þegar ætlunin var að búa til drög, því söluborðið sendi kröfuna sjálft. Frá 30.12.2026
// sendir hvorki söluborðið né afhendingin (Agnar: „fari bara frekar í kröfuyfirlit"). Krafan bíður þar og fer þegar hann sendir hana.
// Keyrir raunverulega 07 í hermdu DOM. Ekkert net, engin skrif. Gervigögn.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const les = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const SRC = les('js/patches/07-sala-checkout-dialog.js');
const bida = (ms) => new Promise((r) => setTimeout(r, ms));
const KT = '111111-1119';

// Hermt DOM: aðeins það sem 07 snertir. `svor` = svörin við Confirm.show í röð (fall → kallað, annars gildið).
function hlada({ kunni = {}, listi = [], upphaed = 12345, svor = [] } = {}) {
  const ut = { spurt: [], rpc: [], smellt: 0, toast: [], modal: null };
  const hlutur = (auka) => {
    const h = { _h: {}, dataset: {}, style: {}, checked: false, value: '', addEventListener(t, f) { (this._h[t] = this._h[t] || []).push(f); },
      smella() { return Promise.all((this._h.click || []).map((f) => f({ currentTarget: this }))); } };
    return Object.assign(h, auka);
  };
  const lina = { innerText: '🔧 Yfirferð Duft 1 × 9.956 kr − 1 + 12.345 kr ×' };
  const takkar = ['kort', 'pening', 'reikningur', 'greitt_sidar'].map((m) => hlutur({ dataset: { method: m } }));
  const smidaModal = () => {
    const hlutar = {};
    return hlutur({ isConnected: false, innerHTML: '',
      querySelector(s) { return hlutar[s] || (hlutar[s] = hlutur()); },
      querySelectorAll(s) { return s === '.scd-method' ? takkar : []; },
      remove() { this.isConnected = false; if (ut.modal === this) ut.modal = null; } });
  };
  const aframTakki = hlutur({ click() { ut.smellt++; ut.flagg = this.dataset.scdProceed; } });
  const document = {
    head: { appendChild() {} }, body: { appendChild(m) { m.isConnected = true; ut.modal = m; } },
    createElement: (t) => (t === 'div' ? smidaModal() : hlutur()), addEventListener() {}, removeEventListener() {},
    getElementById: (id) => (id === 'sala-pay-modal' ? ut.modal : id === 'pos-checkout' ? aframTakki : null),
    querySelectorAll: (s) => (s === '#pos-lines > div' ? [lina] : []),
  };
  const win = {
    POS: { getState: () => ({ customer: kunni, discount: 0, discount_pct: 0 }), totals: () => ({ total: upphaed }) },
    Companies: { list: listi },
    DB: { sb: { rpc: async (n) => { ut.rpc.push(n); return { data: 'R-009100' }; } } },
    Confirm: { show: async (texti, o) => { ut.spurt.push({ texti, o }); const s = svor.shift(); return typeof s === 'function' ? s(ut) : s; } },
    Toast: { show: (t) => ut.toast.push(t) },
  };
  Object.assign(win, { window: win, document, console, setTimeout, alert: (t) => assert.fail('alert: ' + t), confirm: () => assert.fail('native confirm') });
  vm.runInNewContext(SRC, win, { filename: '07-sala-checkout-dialog.js' });
  win.SalaCheckout.show();
  return { ut, win, takki: (m) => takkar.find((t) => t.dataset.method === m) };
}
const osnert = ({ ut, win }) => {
  assert.deepStrictEqual(ut.rpc, [], 'ekkert R-númer tekið');
  assert.strictEqual(ut.smellt, 0, 'ÁFRAM ekki endursmellt — engin sala');
  for (const k of ['_pendingPaymentMethod', '_pendingReikningurNum', '_pendingSkipVerk']) assert.strictEqual(win[k], undefined, k);
};

test('spurningin nefnir kúnna, kennitölu, upphæð og að krafan bíði — og ekkert gerist fyrr en svarað er', async () => {
  let svara;
  const S = hlada({ kunni: { kt: KT, nafn: 'Prófun ehf.' }, svor: [() => new Promise((r) => { svara = r; })] });
  const smellur = S.takki('reikningur').smella();
  await bida(80);
  assert.strictEqual(S.ut.spurt.length, 1);
  const { texti, o } = S.ut.spurt[0];
  for (const m of [/Prófun ehf\./, /111111-1119/, /12\.345 kr m\. vsk/, /fer í Kröfu yfirlit og bíður þar/, /Ekkert er sent/]) assert.match(texti, m);
  assert.strictEqual(o.okText, 'Klára sölu');
  osnert(S);
  svara(true);
  await smellur; await bida(80);
  assert.deepStrictEqual(S.ut.rpc, ['next_reikningur_num']);
  assert.strictEqual(S.win._pendingPaymentMethod, 'reikningur');
  assert.strictEqual(S.ut.smellt, 1);
  assert.strictEqual(S.ut.flagg, '1');
  await S.takki('reikningur').smella(); await bida(80);
  assert.strictEqual(S.ut.spurt.length, 1, 'annar smellur eftir já spyr ekki aftur');
  assert.strictEqual(S.ut.smellt, 1);
});
test('„Hætta við": ekkert R-númer, engin sala, glugginn stendur og hægt er að velja aftur', async () => {
  const S = hlada({ kunni: { kt: KT, nafn: 'Prófun ehf.' }, svor: [false, true] });
  await S.takki('reikningur').smella(); await bida(80);
  osnert(S);
  assert.ok(S.ut.modal, 'greiðsluglugginn er enn opinn');
  await S.takki('reikningur').smella(); await bida(80);
  assert.strictEqual(S.ut.spurt.length, 2);
  assert.strictEqual(S.ut.smellt, 1);
});
test('kort, peningur og greitt síðar fara áfram án spurningar', async () => {
  for (const m of ['kort', 'pening', 'greitt_sidar']) {
    const S = hlada({ kunni: { kt: KT, nafn: 'Prófun ehf.' } });
    await S.takki(m).smella(); await bida(80);
    assert.strictEqual(S.ut.spurt.length, 0, m);
    assert.strictEqual(S.win._pendingPaymentMethod, m);
    assert.strictEqual(S.ut.smellt, 1, m);
  }
});
test('án kennitölu segir textinn að ekki sé hægt að senda kröfuna — salan er samt ekki stöðvuð', async () => {
  const listi = [{ id: 5, nafn: 'Prófun ehf.', kennitala: KT }];   // nafnið eitt og sér gefur sölunni enga kennitölu í pos.js
  for (const kunni of [{ nafn: 'Prófun ehf.' }, { kt: '999999-9999', nafn: 'Staðgreitt' }, {}]) {
    const S = hlada({ kunni, listi, svor: [true] });
    await S.takki('reikningur').smella(); await bida(80);
    assert.match(S.ut.spurt[0].texti, /Engin kennitala [\s\S]*Ekki er hægt að senda kröfuna/);
    assert.doesNotMatch(S.ut.spurt[0].texti, /111111-1119/);
    assert.strictEqual(S.ut.spurt[0].o.okText, 'Klára sölu');
    assert.strictEqual(S.ut.smellt, 1);
  }
});
test('kennitalan er sú sem salan fær: af völdu fyrirtæki eða slegin í nafnreitinn', () => {
  const listi = [{ id: 5, nafn: 'Prófun ehf.', kennitala: KT }];
  assert.match(hlada({ kunni: { co_id: 5, nafn: 'Prófun ehf.' }, listi }).win.SalaCheckout.krofuSpurning().texti, /Kennitala: 111111-1119/);
  assert.match(hlada({ kunni: { nafn: 'Jón Prófs 1111111119' } }).win.SalaCheckout.krofuSpurning().texti, /Kennitala: 111111-1119/);
  assert.match(hlada({ kunni: { co_id: 6, nafn: 'Ólesið' }, listi }).win.SalaCheckout.krofuSpurning().texti, /Kennitala: fannst ekki/);
});
test('lokist greiðsluglugginn á meðan spurt er (bakktakkinn) fer ekkert út þótt svarið sé já', async () => {
  const S = hlada({ kunni: { kt: KT, nafn: 'Prófun ehf.' }, svor: [(ut) => { ut.modal.remove(); return true; }] });
  await S.takki('reikningur').smella(); await bida(80);
  osnert(S);
  assert.match(S.ut.toast[0], /ekkert sent/);
});
test('hvorki söluborðið né afhendingin sendir kröfu sjálft: reiturinn segir að hún bíði og opnar hana í Kröfu yfirliti', () => {
  const S = hlada({ kunni: { kt: KT, nafn: 'Prófun ehf.' } });
  assert.match(S.ut.modal.innerHTML, /Setja í reikning<\/span>[\s\S]{0,300}Bíður í Kröfu yfirliti/);
  const [pos, sokn, kr] = ['js/pos.js', 'js/patches/121-pickup-checkout.js', 'js/patches/166-krofu-yfirlit.js'].map(les);
  for (const x of [pos, sokn]) { assert.match(x, /KrofuYfirlit\.bidurIReit\(/); assert.doesNotMatch(x, /payday-push['"`]|sendaIReit|sendaStrax/); }
  const a = kr.indexOf('  function bidurIReit('), b = kr.indexOf('\n  }\n', a) + 4, ut = [];
  let smellur; const reitur = { innerHTML: '', querySelector: () => ({ addEventListener: (_, f) => { smellur = f; } }) };
  const fetch = () => assert.fail('ekkert má senda');
  vm.runInNewContext(kr.slice(a, b) + ';bidurIReit(reitur, "R-009100", 7, () => ut.push("lokað"))',
    { reitur, ut, fetch, esc: String, refreshBadge() {}, opnaOsenda: (n, id) => ut.push([n, id]) });
  assert.match(kr, /async function opnaOsenda[\s\S]{0,200}_state\.enginPostur = false/);   // sían má ekki fela kröfuna
  assert.match(reitur.innerHTML, /R-009100 bíður ósend/);
  assert.match(reitur.innerHTML, /Ekkert hefur verið sent/);
  smellur();
  assert.deepStrictEqual(ut, ['lokað', ['R-009100', 7]]);
});
