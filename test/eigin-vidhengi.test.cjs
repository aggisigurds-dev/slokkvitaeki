// „+ Bæta við viðhengi" í sendigluggunum (601, 254, 309, 176, 240 · 30.12.2026). Gervigögn, ekkert net, ekkert sent.
// Keyrsla: node --test test/eigin-vidhengi.test.cjs
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const les = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n').replace(/^﻿/, '');
const flet = (n) => JSON.parse(JSON.stringify(n));   // hlutir úr vm-samhengi bera annan prótótýpu

// Hermt DOM: hver hnútur man klasa/id-leitir sínar, svo gluggarnir geta fest hlustara og prófið smellt.
function hnutur(auka) {
  const born = {};
  const h = {
    _h: {}, dataset: {}, style: {}, value: '', innerHTML: '', textContent: '', hidden: false, disabled: false, isConnected: true, files: [], checked: false,
    addEventListener(t, f) { (this._h[t] = this._h[t] || []).push(f); }, removeEventListener() {},
    querySelector(s) { return born[s] || (born[s] = hnutur()); },
    querySelectorAll(s) { return (this._allt && this._allt[s]) || []; },
    setAttribute() {}, focus() {}, select() {}, remove() { this.isConnected = false; }, appendChild() {}, click() { return h.skjota('click'); },
    async skjota(t, e) { for (const f of (h._h[t] || [])) await f(Object.assign({ target: h, preventDefault() {}, stopPropagation() {} }, e || {})); },
  };
  return Object.assign(h, auka || {});
}
const skra = (nafn, staerd, tegund, bila) => {
  const f = new File([new Uint8Array(staerd).fill(65)], nafn, { type: tegund === undefined ? 'application/pdf' : tegund });
  if (bila) f.arrayBuffer = async () => { throw new Error('NotReadableError'); };
  return f;
};

function hlada({ svarid = () => ({ status: 200, j: { ok: true } }) } = {}) {
  const send = [], vandi = []; let gluggi = null;
  const document = {
    addEventListener() {}, removeEventListener() {}, getElementById: () => null, querySelectorAll: () => [],
    createElement: () => hnutur(), body: { appendChild(n) { gluggi = n; } }, head: { appendChild() {} },
  };
  const win = { addEventListener() {}, confirm: () => true, logProblem: (k) => vandi.push(k), Toast: { show() {} } };
  Object.assign(win, { window: win, document, console: { log() {}, warn() {}, error() {} }, localStorage: { getItem: () => null }, setTimeout, btoa, URL,
    fetch: async (u, o) => { send.push({ u, b: JSON.parse(o.body) }); const s = svarid(); return { ok: s.status < 300, status: s.status, json: async () => s.j }; } });
  vm.createContext(win);
  vm.runInContext(les('js/patches/601-eigin-vidhengi.js'), win);
  vm.runInContext(les('js/patches/254-receipt-sender.js'), win);
  return { win, send, vandi, gluggi: () => gluggi };
}
const VAL = '._ev-inn', STAD = '#_rs-eigin';
async function velja(gl, stad, skrar) { const inn = gl.querySelector(stad).querySelector(VAL); inn.files = skrar; await inn.skjota('change'); }
async function opna(o, skrar, stillingar) {
  const S = hlada(stillingar);
  const lofad = S.win.ReceiptSender.compose(o), gl = S.gluggi();
  gl.querySelector('#_rs-to').value = 'kunni@daemi.is';
  gl._allt = { '._rs-att-choice:checked': (o.attachmentChoices || []).map((c, i) => ({ dataset: { i: String(i) }, checked: c.checked })).filter(c => c.checked) };
  if (skrar) await velja(gl, STAD, skrar);
  return { S, gl, lofad, senda: () => gl.querySelector('#_rs-go').skjota('click') };
}

test('nýr póstur án viðhengis: skráin sem er valin fer með, með nafni, tegund og réttu innihaldi', async () => {
  const { S, senda, lofad } = await opna({ kodi: 'SV-10', to: 'kunni@daemi.is' }, [skra('verkbeidni.pdf', 9)]);
  await senda();
  assert.equal(await lofad, true);
  assert.deepEqual(flet(S.send[0].b.attachments), [{ filename: 'verkbeidni.pdf', content: Buffer.alloc(9, 65).toString('base64'), contentType: 'application/pdf', eigin: true }]);
});

test('gluggi með vali: hakaða skjalið OG eigin skrá fara bæði', async () => {
  const { S, senda } = await opna({ attachmentChoices: [{ label: 'Reikningur', checked: true, build: async () => ({ filename: 'r.pdf', content: 'A'.repeat(400) }) }] }, [skra('auka.pdf', 5)]);
  await senda();
  assert.deepEqual(flet(S.send[0].b.attachments).map(a => a.filename), ['r.pdf', 'auka.pdf']);
});

test('eigin skrá felur ekki tóman reikning: vörnin stöðvar sendinguna eins og áður', async () => {
  const { S, gl, senda } = await opna({ attachmentChoices: [{ label: 'Reikningur', checked: true, build: async () => null }] }, [skra('auka.pdf', 5)]);
  await senda();
  assert.equal(S.send.length, 0);
  assert.match(gl.querySelector('#_rs-err').textContent, /Sendi EKKI á kúnna/);
  assert.deepEqual(S.vandi, ['blank_invoice_blocked']);
});

test('án eigin skráa er pósturinn óbreyttur', async () => {
  const { S, senda } = await opna({ attachments: [{ filename: 'fast.pdf', driveId: 'x' }] });
  await senda();
  assert.deepEqual(flet(S.send[0].b.attachments), [{ filename: 'fast.pdf', driveId: 'x' }]);
});

test('teiknað viðhengi og eigin skrár saman yfir hámarki: ekkert sent og ástæðan sést', async () => {
  const { S, gl, senda } = await opna({ attachmentName: 'Stór.pdf', buildAttachments: async () => [{ filename: 'Stór.pdf', content: 'A'.repeat(3 * 1048576) }] }, [skra('auka.pdf', 3 * 1048576)]);
  await senda();
  assert.equal(S.send.length, 0);
  assert.match(gl.querySelector('#_rs-err').textContent, /Viðhengin eru of stór/);
});

test('of stór, tóm og ólæsileg skrá: hafnað með nafni skrárinnar, hinar standa', async () => {
  const { win } = hlada(); const S = win.EiginVidhengi.safn();
  await S.baeta([skra('risi.pdf', 5 * 1048576), skra('tom.pdf', 0), skra('laest.pdf', 5, undefined, true), skra('god.pdf', 5)]);
  assert.deepEqual(flet(S.listi()).map(x => x.nafn), ['god.pdf']);
  assert.match(S.villa(), /risi\.pdf[\s\S]*of stór[\s\S]*tom\.pdf[\s\S]*tóm[\s\S]*laest\.pdf[\s\S]*ekki að lesa/);
});

test('hámarkið gildir um skrárnar samanlagt', async () => {
  const { win } = hlada(); const S = win.EiginVidhengi.safn();
  await S.baeta([skra('a.pdf', 2.5 * 1048576)]); await S.baeta([skra('b.pdf', 2.5 * 1048576)]);
  assert.deepEqual(flet(S.listi()).map(x => x.nafn), ['a.pdf']);
  assert.match(S.villa(), /b\.pdf/);
});

test('sama skrá valin tvisvar fer einu sinni; skrá sem er tekin út fer ekki', async () => {
  const { win } = hlada(); const S = win.EiginVidhengi.safn();
  await S.baeta([skra('a.pdf', 5)]); await S.baeta([skra('a.pdf', 5), skra('b.pdf', 5)]);
  assert.deepEqual(flet(S.listi()).map(x => x.nafn), ['a.pdf', 'b.pdf']);
  S.eyda(0);
  assert.deepEqual(flet(await S.tilbuin()).map(a => a.filename), ['b.pdf']);
});

test('sent á meðan skrá er enn að lesast: beðið er eftir henni, hún dettur ekki út', async () => {
  const { win } = hlada(); const S = win.EiginVidhengi.safn();
  let losa; const hae = skra('hae.pdf', 5); const bud = await hae.arrayBuffer(); hae.arrayBuffer = () => new Promise(r => { losa = () => r(bud); });
  S.baeta([hae]);
  const b = S.tilbuin(); setTimeout(() => losa(), 20);
  assert.deepEqual(flet(await b).map(a => a.filename), ['hae.pdf']);
});

// Skrá sem les þar til prófið sleppir henni, svo hægt sé að smella á meðan.
function haeg(nafn, brestur) {
  const f = skra(nafn, 5); let losa; const bud = f.arrayBuffer();
  f.arrayBuffer = () => new Promise((ja, nei) => { losa = () => (brestur ? nei(new Error('NotReadableError')) : ja(bud)); });
  return { f, losa: () => losa() };
}
const augnablik = (ms) => new Promise(r => setTimeout(r, ms || 10));

test('skrá sem bregst í lestri eftir smell á Senda: pósturinn fer EKKI án hennar', async () => {
  const { S, gl, senda } = await opna({ to: 'kunni@daemi.is' });
  const h = haeg('ur-skyi.pdf', true); velja(gl, STAD, [h.f]);
  const b = senda(); await augnablik(); h.losa(); await b;
  assert.equal(S.send.length, 0);
  assert.match(gl.querySelector('#_rs-err').textContent, /ur-skyi\.pdf[\s\S]*Ekkert var sent/);
});

test('„Hætta við" á meðan skrá er lesin: ekkert fer út', async () => {
  const { S, gl, lofad, senda } = await opna({ to: 'kunni@daemi.is' });
  const h = haeg('rong.pdf'); velja(gl, STAD, [h.f]);
  const b = senda(); await augnablik(); await gl.querySelector('#_rs-cancel').skjota('click'); h.losa(); await b;
  assert.equal(await lofad, false);
  assert.equal(S.send.length, 0);
});

test('„Hætta við" á meðan reikningurinn er teiknaður: ekkert fer út', async () => {
  let losa; const { S, gl, senda } = await opna({ attachmentName: 'R.pdf', buildAttachments: () => new Promise(r => { losa = () => r([{ filename: 'R.pdf', content: 'A'.repeat(400) }]); }) });
  const b = senda(); await augnablik(); await gl.querySelector('#_rs-cancel').skjota('click'); losa(); await b;
  assert.equal(S.send.length, 0);
});

test('hinir gluggarnir athuga líka hvort þeir séu enn opnir áður en sent er', () => {
  assert.match(les('js/patches/309-thjonustuver-postar.js'), /if \(MODAL !== minn\) return;/);
  assert.match(les('js/patches/176-company-report-email.js'), /if \(ennOpinn && !ennOpinn\(\)\) return \{ haett: true \};/);
  assert.equal((les('js/patches/240-reikninga-postur.js').match(/if \(!ennOpid\((?:go|btn)\)\) return;/g) || []).length, 2);
});

test('póstskrá (.eml) fer sem venjuleg skrá, ekki sem innfelldur póstur á ógildu sniði', async () => {
  const { win } = hlada(); const S = win.EiginVidhengi.safn();
  await S.baeta([skra('gamall.eml', 5, 'message/rfc822')]);
  assert.equal((await S.tilbuin())[0].contentType, 'application/octet-stream');
});

test('heiti eigin skrár merkir aldrei reikning sem sendan', () => {
  const P = les('netlify/functions/postur-senda.cjs');
  const fall = /const INNANHUSS = [^\n]+\n/.exec(P)[0] + /function sendirReikningar\(b\) \{[\s\S]*?\n\}\n/.exec(P)[0];
  const f = vm.runInNewContext(fall + ';sendirReikningar'), nafn = 'Kvittun fyrir reikning R-001234.pdf';
  assert.deepEqual(flet(f({ to: ['kunni@daemi.is'], attachments: [{ filename: nafn, eigin: true }] })), []);
  assert.deepEqual(flet(f({ to: ['kunni@daemi.is'], attachments: [{ filename: nafn }] })), ['R-001234']);
});

test('skráarheiti er sýnt sem texti, aldrei sem HTML', async () => {
  const { win } = hlada(); const rot = hnutur(); const W = win.EiginVidhengi.setja(rot);
  await W.baeta([skra('<img src=x onerror=1>.pdf', 5)]);
  assert.doesNotMatch(rot.querySelector('._ev-listi').innerHTML, /<img/);
  assert.match(rot.querySelector('._ev-listi').innerHTML, /&lt;img/);
});

test('svarglugginn (309), skýrsluglugginn (176) og yfirferðin (240) bera sama reit og setja skrárnar í sendinguna', () => {
  for (const [f, senda] of [['309-thjonustuver-postar.js', /attachments/], ['176-company-report-email.js', /\{ filename, content: base64 \}\]?\.concat|\[\{ filename, content: base64 \}, \.\.\./], ['240-reikninga-postur.js', /attachments: \(payload\.attachments \|\| \[\]\)\.concat/]]) {
    const s = les('js/patches/' + f);
    assert.match(s, /EiginVidhengi\.setja\(/, f);
    assert.match(s, /\.tilbuin\(\)/, f);
    assert.match(s, senda, f);
  }
  assert.match(les('js/patches/240-reikninga-postur.js'), /payload\.attachments = minar/, 'svarglugginn SV-19');
  assert.match(les('index.html'), /patches\/601-eigin-vidhengi\.js\?v=/);
});

test('stika valinna krafna liggur undir gluggunum: „Senda valdar í Payday" lá ofan á vistunar- og kredittökkum', () => {
  const K = les('js/patches/166-krofu-yfirlit.js'), i = K.indexOf('function updateBulkBar()');
  const stika = +/bar\.style\.cssText = '[^']*z-index:(\d+)/.exec(K.slice(i))[1];
  const ritill = +/_dlg\.style\.cssText = '[^']*z-index:(\d+)/.exec(les('js/patches/142-sale-editor.js'))[1];
  assert.ok(stika < ritill, stika + ' < ' + ritill);
  assert.ok(stika < 99999, 'kreditglugginn (26) og skýringarglugginn (166) eru neðar en 100020');
});
