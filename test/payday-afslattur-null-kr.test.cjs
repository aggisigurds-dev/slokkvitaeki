// 100% heildarafsláttur má ekki detta út á leiðinni í Payday (24.12.2026). Keyrsla: node --test test/payday-afslattur-null-kr.test.cjs
//
// R-001360: samtals 0, afsláttur = öll upphæðin, en Payday-reikningurinn bar fullt línuverð, því afsláttur á heildina var aðeins
// afleiddur þegar upphæðin var hærri en 0. Nú stöðvast 0 kr sala með skýringu, og línurnar bera 100% færi hún samt í gegn.
// Það sem má EKKI breytast: venjulegur heildarafsláttur, línuafsláttur (aldrei dreginn frá tvisvar), kreditnóta og neikvæð
// upphæð. Allt net hermt, gervigögn, ekkert fer til Payday.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');

const ROT = path.join(__dirname, '..');
const SKRA = path.join(ROT, 'netlify/functions/payday-push.cjs');
const API = 'https://payday.gervi', SB = 'https://gervi.supabase.co';
Object.assign(process.env, { SUPABASE_URL: SB, SUPABASE_SERVICE_ROLE_KEY: 'gervi', PAYDAY_CLIENT_ID: 'gervi', PAYDAY_CLIENT_SECRET: 'gervi', PAYDAY_API_BASE: API });
delete process.env.EDGE_SHARED_KEY;
require(path.join(ROT, 'netlify/functions/hub-adgangar.cjs')).handler = async () => ({ statusCode: 200, body: JSON.stringify({ authed: true, user: { nafn: 'Prufa', rola: 'Starfsmaður' } }) });
const buildPayload = new Function('require', 'module', 'exports', fs.readFileSync(SKRA, 'utf8') + '\n;return buildPayload;')(createRequire(SKRA), { exports: {} }, {});

const sala = (o) => Object.assign({ id: 1, num: 'R-009001', customer_kt: '691299-0079', customer_nafn: 'Gervifélag ehf', customer_id: 9, customer_base_id: 5, source: 'pos', status: 'final',
  is_credit: false, samtals: 2976, upphaed_an_vsk: 2400, afslattur: 0, linur: [{ desc: 'A', qty: 1, unit_price_ex_vat: 1400 }, { desc: 'B', qty: 2, unit_price_ex_vat: 500 }] }, o || {});
const HUNDRAD = () => sala({ samtals: 0, upphaed_an_vsk: 0, afslattur: 2976 });
// Upphæðin sem Payday reiknar úr línunum (án VSK).
const netto = (s) => buildPayload(s, null, {}).lines.reduce((t, l) => t + l.quantity * l.unitPriceExcludingVat * (1 - l.discountPercentage / 100), 0);

async function push(s, body, bilar) {
  const log = [];
  const svar = (st, j) => ({ ok: st < 300, status: st, json: async () => j, text: async () => JSON.stringify(j) });
  const upp = globalThis.fetch;
  globalThis.fetch = async (url, opt) => {
    url = String(url); const m = ((opt || {}).method || 'GET').toUpperCase(); log.push({ url, m, body: opt && opt.body });
    if (bilar && bilar(url, m)) throw new Error('net niðri (hermt)');
    if (url.startsWith(API)) {
      if (url.includes('/customers?ssn=')) return svar(200, []);
      return svar(200, { id: 'pd-1', number: 777 });
    }
    if (url.includes('/rest/v1/app_kv')) return svar(200, [{ value: { access_token: 'gervi', exp_ts: Date.now() + 1e8 } }]);
    if (url.includes('/rest/v1/solur') && m === 'PATCH') return svar(200, [{ id: s.id }]);
    if (url.includes('/rest/v1/solur?id=eq.')) return svar(200, [s]);
    if (url.includes('/rest/v1/customers_base') || url.includes('/rest/v1/fyrirtaeki')) return svar(200, [{ id: 9, nafn: 'Gervifélag ehf', kennitala: '691299-0079', netfang: 'a@example.is' }]);
    return svar(200, []);
  };
  try {
    const r = await require(SKRA).handler({ httpMethod: 'POST', headers: { cookie: 'hub_user=prufa' }, body: JSON.stringify(Object.assign({ sale_id: s.id }, body)) });
    const reikn = log.filter((x) => x.url.startsWith(API) && x.m === 'POST' && x.url.includes('/invoices'));
    return { s: r.statusCode, j: JSON.parse(r.body), reikn, utfl: log.filter((x) => x.url.startsWith(API)), frataka: log.filter((x) => x.m === 'PATCH' && x.url.includes('/solur')) };
  } finally { globalThis.fetch = upp; }
}

test('100% heildarafsláttur: sending, drög og forskoðun stöðvast með skýringu; ekkert til Payday', async () => {
  for (const body of [{}, { mode: 'draft' }, { dry: true }, { force_duplicate: true, force_no_base: true, force_skyrsla: true }]) {
    const r = await push(HUNDRAD(), body);
    assert.equal(r.s, 422, JSON.stringify(r.j).slice(0, 300));
    assert.equal(r.j.gate, 'ekkert_ad_rukka');
    assert.match(r.j.error, /Ekkert að rukka: salan er 0 kr eftir afslátt/);
    assert.equal(r.utfl.length, 0, 'Payday er ekki kallað');
    assert.equal(r.frataka.length, 0, 'salan er hvorki tekin frá né merkt');
  }
});

test('100% heildarafsláttur: línurnar bera 100%, aldrei fullt verð', () => {
  assert.equal(netto(HUNDRAD()), 0);
  assert.deepEqual(buildPayload(HUNDRAD(), null, {}).lines.map((l) => l.discountPercentage), [100, 100]);
});

test('venjulegur heildarafsláttur og enginn afsláttur: óbreytt, farið í gegn', async () => {
  const med = sala({ samtals: 2232, upphaed_an_vsk: 1800, afslattur: 600 });
  assert.ok(Math.abs(netto(med) - 1800) < 0.01);
  assert.equal(netto(sala()), 2400);
  const r = await push(med, {});
  assert.equal(r.s, 200, JSON.stringify(r.j).slice(0, 300));
  assert.equal(r.reikn.length, 1);
  assert.deepEqual(JSON.parse(r.reikn[0].body).lines.map((l) => Math.round(l.discountPercentage * 100) / 100), [25, 25]);
});

test('línuafsláttur: hver lína með sína prósentu, aldrei dregið frá tvisvar', () => {
  const l = [{ desc: 'A', qty: 1, unit_price_ex_vat: 1400, discount_pct: 15 }, { desc: 'B', qty: 2, unit_price_ex_vat: 500, discount_pct: 0 }];
  const s = sala({ samtals: 2715.6, upphaed_an_vsk: 2190, linur: l });
  assert.deepEqual(buildPayload(s, null, {}).lines.map((x) => x.discountPercentage), [15, 0]);
  assert.ok(Math.abs(netto(s) - 2190) < 0.01);
  // Verðið þegar lækkað OG prósentan enn á línunni: heildin ræður, afslátturinn telst einu sinni.
  const tvi = sala({ samtals: 2715.6, upphaed_an_vsk: 2190, linur: [{ desc: 'A', qty: 1, unit_price_ex_vat: 1190, discount_pct: 15 }, l[1]] });
  assert.equal(netto(tvi), 2190);
  // 100% á einni línu af tveimur er ekki 0 kr sala.
  const ein = sala({ samtals: 1240, upphaed_an_vsk: 1000, linur: [Object.assign({}, l[0], { discount_pct: 100 }), l[1]] });
  assert.equal(netto(ein), 1000);
});

test('kreditnóta og neikvæð upphæð: línurnar óbreyttar og hliðið snertir þær ekki', async () => {
  const kredit = sala({ num: 'K-000009', is_credit: true, samtals: -2976, upphaed_an_vsk: -2400, linur: [{ desc: 'A', qty: -1, unit_price_ex_vat: 1400 }, { desc: 'B', qty: -2, unit_price_ex_vat: 500 }] });
  assert.equal(netto(kredit), -2400);
  assert.deepEqual(buildPayload(kredit, null, {}).lines.map((l) => l.discountPercentage), [0, 0]);
  const kreditAfsl = sala({ is_credit: true, samtals: -2232, upphaed_an_vsk: -1800, afslattur: -600, linur: kredit.linur });
  assert.deepEqual(buildPayload(kreditAfsl, null, {}).lines.map((l) => l.discountPercentage), [0, 0], 'sama og fyrir breytingu');
  const kreditNull = sala({ is_credit: true, samtals: 0, upphaed_an_vsk: 0 });
  assert.equal(netto(kreditNull), 2400, 'kreditnóta er aldrei dæmd 0 kr sala');
  for (const s of [kredit, sala({ samtals: -500, upphaed_an_vsk: -403 })]) {
    const r = await push(s, { dry: true });
    assert.equal(r.s, 200, JSON.stringify(r.j).slice(0, 200));
  }
});

test('forskoðun sem fellur losar ALDREI frátekt annarrar sendingar; sending sem fellur losar sína eigin', async () => {
  const losad = (r) => r.frataka.filter((x) => JSON.parse(x.body).krafa_sendir_at === null).length;
  const salan = (url, m) => m === 'GET' && url.includes('/rest/v1/solur?id=eq.');
  for (const body of [{ dry: true, force_duplicate: true }, {}]) {
    const r = await push(sala(), body, salan);   // lestur sölunnar fellur, frátekt var aldrei tekin
    assert.equal(r.s, 500);
    assert.equal(losad(r), 0, 'annar sendandi getur átt frátektina: ' + JSON.stringify(body));
  }
  const r = await push(sala(), {}, (url) => url.startsWith(API));   // Payday fellur EFTIR frátekt
  assert.ok(r.s >= 500);
  assert.equal(losad(r), 1, 'eigin frátekt er losuð svo hægt sé að reyna aftur');
});
