// Tvísendingarvörn póstsins (16.12.2026, verk 95ee6b8f). Keyrsla: node --test test/postur-tvisending.test.cjs
//
// Sami póstur (sendandi, viðtakandi, efni, texti, viðhengi) innan 10 mín fer EKKI aftur nema beðið sé um það. Hafni
// póstþjónninn losnar lykillinn; óvíst heldur honum; bili grunnurinn fer pósturinn samt. Allt net hermt, gervigögn.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { pathToFileURL } = require('node:url');

const FN = path.join(__dirname, '..', 'netlify', 'functions');
process.env.SUPABASE_URL = 'https://gervi.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'gervi';
const stubb = (skra, exports) => { const p = require.resolve(path.join(FN, skra)); require.cache[p] = { id: p, filename: p, loaded: true, exports }; };
stubb('_starfshlid.cjs', { krefjastStarfsmanns: async () => null });
stubb('hub-adgangar.cjs', { POSTUR_HAUS: 'x-postur-toki', posturToki: async () => 'toki' });
const PS = require(path.join(FN, 'postur-senda.cjs'));

// Hermdur grunnur (app_kv með einkvæmum lykli og updated_at-síu) og hermdur póstþjónn.
const kv = new Map(), sent = [], dagbok = [];
let gmail = () => ({ status: 200, json: { ok: true } }), kvNidri = false;
const svar = (status, j) => ({ status, ok: status >= 200 && status < 300, json: async () => j, text: async () => JSON.stringify(j) });
global.fetch = async (url, o = {}) => {
  const u = new URL(url);
  if (u.hostname === 'gervi.supabase.co') {
    // Dagbókin (18.12.2026): rpc dagbok_skra_fall — skráð til athugunar, aldrei sem app_kv-röð.
    if (u.pathname.endsWith('/rpc/dagbok_skra_fall')) { dagbok.push(JSON.parse(o.body)); return svar(200, null); }
    if (kvNidri) throw new Error('grunnur niðri');
    const key = (u.searchParams.get('key') || '').replace(/^eq\./, '');
    const body = o.body ? JSON.parse(o.body) : null;
    if (o.method === 'POST') { if (kv.has(body.key)) return svar(409, {}); kv.set(body.key, body); return svar(201, []); }
    const rod = kv.get(key);
    if (o.method === 'PATCH') {
      const mork = (u.searchParams.get('updated_at') || '').replace(/^lt\./, '');
      if (!rod || (mork && !(Date.parse(rod.updated_at) < Date.parse(mork)))) return svar(200, []);
      Object.assign(rod, body); return svar(200, [rod]);
    }
    return svar(200, rod ? [rod] : []);
  }
  const b = JSON.parse(o.body); sent.push(b);
  const g = await gmail(b);
  return svar(g.status, g.json);
};
const nytt = () => { kv.clear(); sent.length = 0; dagbok.length = 0; kvNidri = false; gmail = () => ({ status: 200, json: { ok: true } }); };
const postur = { account: 'bokhald@daemi.is', to: ['kunni@daemi.is'], subject: 'Reikningur R-009001', html: '<p>Góðan daginn</p>',
  attachments: [{ filename: 'Reikningur R-009001.pdf', content: 'A'.repeat(400) }] };
const senda = async (b) => { const r = await PS.handler({ httpMethod: 'POST', headers: {}, body: JSON.stringify(b) }); return { s: r.statusCode, j: JSON.parse(r.body) }; };

test('sami póstur tvisvar: seinni fer ekki; senda_aftur sendir hann (og merkið fer ekki til póstþjónsins)', async () => {
  nytt();
  assert.strictEqual((await senda(postur)).s, 200);
  const t = await senda(postur);
  assert.strictEqual(t.s, 409);
  assert.strictEqual(t.j.error, 'TVISENDING');
  assert.match(t.j.message, /sami póstur fór fyrir/i);
  assert.strictEqual(sent.length, 1);
  assert.strictEqual((await senda({ ...postur, senda_aftur: true })).s, 200);
  assert.strictEqual(sent.length, 2);
  assert.ok(!('senda_aftur' in sent[1]));
  assert.strictEqual((await senda(postur)).s, 409, 'eftir endursendingu gildir vörnin áfram');
});

test('tvær samhliða sendingar: aðeins önnur fer', async () => {
  nytt();
  const [a, b] = await Promise.all([senda(postur), senda(postur)]);
  assert.deepStrictEqual([a.s, b.s].sort(), [200, 409]);
  assert.strictEqual(sent.length, 1);
});

test('annað efni, viðtakandi eða viðhengi er nýr póstur; sama PDF endurteiknað (sama lengd) er það ekki', async () => {
  nytt();
  await senda(postur);
  for (const breytt of [{ subject: 'Reikningur R-009002' }, { to: ['annar@daemi.is'] }, { attachments: [{ filename: 'Reikningur R-009001.pdf', content: 'A'.repeat(900) }] }]) {
    assert.strictEqual((await senda({ ...postur, ...breytt })).s, 200);
  }
  assert.strictEqual((await senda({ ...postur, attachments: [{ filename: 'Reikningur R-009001.pdf', content: 'B'.repeat(400) }] })).s, 409);
});

test('eftir 10 mínútur má senda sama póstinn án spurningar', async () => {
  nytt();
  await senda(postur);
  for (const r of kv.values()) r.updated_at = new Date(Date.now() - 11 * 60000).toISOString();
  assert.strictEqual((await senda(postur)).s, 200);
});

test('póstþjónninn hafnar (4xx) → lykillinn losnar; óvíst (5xx) → hann stendur og varað er við', async () => {
  nytt();
  gmail = () => ({ status: 422, json: { error: 'ATTACHMENTS_FAILED' } });
  assert.strictEqual((await senda(postur)).s, 422);
  gmail = () => ({ status: 200, json: { ok: true } });
  assert.strictEqual((await senda(postur)).s, 200, 'höfnun má ekki loka á aðra tilraun');
  nytt();
  gmail = () => ({ status: 503, json: { error: 'AUTH_UNAVAILABLE' } });   // „pósturinn var EKKI sendur"
  await senda(postur);
  gmail = () => ({ status: 200, json: { ok: true } });
  assert.strictEqual((await senda(postur)).s, 200);
  nytt();
  gmail = () => ({ status: 502, json: { error: 'X' } });
  assert.strictEqual((await senda(postur)).s, 502);
  const t = await senda(postur);
  assert.strictEqual(t.s, 409);
  assert.match(t.j.message, /ekki er víst hvort hann fór/);
});

test('grunnurinn niðri: pósturinn fer samt', async () => {
  nytt(); kvNidri = true;
  assert.strictEqual((await senda(postur)).s, 200);
  assert.strictEqual(sent.length, 1);
});

test('sendur reikningur skráist undir númerinu — aðeins þegar hann fór og út úr húsi (verk e2aa1b5b)', async () => {
  const merki = () => [...kv.keys()].filter((k) => k.startsWith('reikningur_sendur:'));
  nytt();
  await senda(postur);
  assert.deepStrictEqual(merki(), ['reikningur_sendur:R-009001']);
  const rod = kv.get('reikningur_sendur:R-009001');
  assert.deepStrictEqual(Object.keys(rod.value), ['at'], 'engin netföng geymd');
  for (const [hvad, b, g] of [
    ['aðeins innanhúss', { to: ['bokhald@eldklar.is', 'slokkvitaeki@brunaholf.is'] }],
    ['skýrsla, ekki reikningur', { attachments: [{ filename: 'Skýrsla 2026.pdf', content: 'A'.repeat(400) }] }],
    ['prufa', { prufa: true }],
    ['hafnað', {}, { status: 422, json: { error: 'ATTACHMENTS_FAILED' } }],
    ['viðhengi vantaði', {}, { status: 200, json: { ok: true, warnings: ['Reikningur R-009001.pdf'] } }],
  ]) {
    nytt(); if (g) gmail = () => g;
    await senda({ ...postur, ...b });
    assert.deepStrictEqual(merki(), [], hvad);
  }
  nytt();
  await senda({ ...postur, to: 'bokhald@eldklar.is, kunni@daemi.is' });
  assert.deepStrictEqual(merki(), ['reikningur_sendur:R-009001'], 'einn viðtakandi utan húss nægir');
});

test('254: AppMail spyr við TVISENDING og sendir aðeins aftur þegar svarað er já', async () => {
  for (const ja of [false, true]) {
    const koll = [];
    const win = { addEventListener() {}, confirm: () => ja };
    win.window = win;
    const ctx = { window: win, document: { addEventListener() {} }, localStorage: { getItem: () => null }, console: { log() {}, warn() {}, error() {} }, setTimeout,
      fetch: async (u, o) => { const b = JSON.parse(o.body); koll.push(b); return b.senda_aftur ? svar(200, { ok: true }) : svar(409, { error: 'TVISENDING', message: 'Sami póstur' }); } };
    vm.createContext(ctx);
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '254-receipt-sender.js'), 'utf8').replace(/^﻿/, ''), ctx);
    const r = await win.AppMail.send({ to: 'kunni@daemi.is', subject: 's', html: 'h' });
    assert.strictEqual(koll.length, ja ? 2 : 1);
    assert.strictEqual(r.ok, ja);
    assert.strictEqual((await r.json()).error, ja ? undefined : 'TVISENDING');
  }
});

test('email-send (Resend) fær Idempotency-Key sem er stöðugur innan gluggans en ekki milli glugga', async () => {
  const { idempotencyLykill } = await import(pathToFileURL(path.join(FN, 'email-send.js')).href);
  assert.strictEqual(idempotencyLykill('{"a":1}', 1000), idempotencyLykill('{"a":1}', 2000));
  assert.notStrictEqual(idempotencyLykill('{"a":1}', 1000), idempotencyLykill('{"a":2}', 1000));
  assert.notStrictEqual(idempotencyLykill('{"a":1}', 1000), idempotencyLykill('{"a":1}', 1000 + 600000));
  assert.match(fs.readFileSync(path.join(FN, 'email-send.js'), 'utf8'), /'Idempotency-Key': idempotencyLykill\(meginmal\)/);
});

test('Dagbókin: sendur póstur skráist (efnislína, engin meginmál); hafnaður sem villa; Dagbókin fellir aldrei sendingu', async () => {
  nytt();
  assert.strictEqual((await senda(postur)).s, 200);
  assert.strictEqual(dagbok.length, 1);
  const d = dagbok[0];
  assert.strictEqual(d.p_flokkur, 'sent_ut');
  assert.strictEqual(d.p_adgerd, 'post_sendur');
  assert.strictEqual(d.p_villa, false);
  assert.match(d.p_lysing, /kunni@daemi\.is/);
  assert.match(d.p_lysing, /1 viðhengi/);
  assert.ok(!JSON.stringify(d).includes('Góðan daginn'), 'meginmál póstsins fer aldrei í Dagbókina');
  nytt();
  gmail = () => ({ status: 422, json: { error: 'ATTACHMENTS_FAILED' } });
  assert.strictEqual((await senda(postur)).s, 422);
  assert.strictEqual(dagbok.length, 1);
  assert.strictEqual(dagbok[0].p_adgerd, 'post_hafnad');
  assert.strictEqual(dagbok[0].p_villa, true);
});

test('Dagbókin: svar við pósti (inReplyTo) fer í flokkinn „svar"; hafnað svar helst „sent_ut" sem villa', async () => {
  nytt();
  assert.strictEqual((await senda({ ...postur, inReplyTo: '<abc@mail>', subject: 'Re: Beiðni' })).s, 200);
  assert.strictEqual(dagbok.length, 1);
  assert.strictEqual(dagbok[0].p_flokkur, 'svar');
  assert.strictEqual(dagbok[0].p_adgerd, 'post_svar');
  assert.match(dagbok[0].p_lysing, /^Svar sent til kunni@daemi\.is/);
  nytt();
  gmail = () => ({ status: 422, json: { error: 'ATTACHMENTS_FAILED' } });
  assert.strictEqual((await senda({ ...postur, inReplyTo: '<abc@mail>', subject: 'Re: Annað' })).s, 422);
  assert.strictEqual(dagbok[0].p_flokkur, 'sent_ut');
  assert.strictEqual(dagbok[0].p_adgerd, 'post_hafnad');
  assert.strictEqual(dagbok[0].p_villa, true);
});
