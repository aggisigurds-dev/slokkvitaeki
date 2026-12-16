// Afhendingarstaða rafrænna reikninga (verk e2aa1b5b): /api/rafraent-stada les aðeins; „móttekið" er aldrei fullyrt.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert');

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'http://gervi.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'gervi';
const P = require('../netlify/functions/_portal.cjs');
const H = require('../netlify/functions/_starfshlid.cjs');
const F = require('../netlify/functions/rafraent-stada.cjs');

const sala = (o) => Object.assign({ id: 1, krafa_sent_at: '2026-12-10T10:00:00+00:00', dk_invoice_id: 'aaaaaaaa-0000-0000-0000-000000000001' }, o);
const hofnun = (texti, ts) => ({ ts: ts || '2026-12-10T10:00:05+00:00', detail: 'R-1 — Payday hafnaði rafrænum reikningi (XML); ' + texti });

test('flokkun: hafnað, sleppt, óstaðfest, drög, óþekkt — aldrei „móttekið"', () => {
  assert.strictEqual(F.meta(sala({ krafa_sent_at: null })), null);
  assert.deepStrictEqual(F.meta(sala()), { s: 'bidur', postur: null });
  assert.deepStrictEqual(F.meta(sala(), { hofnun: hofnun('reikningur 5 búinn til ÁN XML og sendur í pósti.') }), { s: 'hafnad', postur: true });
  assert.deepStrictEqual(F.meta(sala(), { hofnun: hofnun('búinn til ÁN XML og EKKI sendur í pósti (ekkert netfang)') }), { s: 'hafnad', postur: false });
  // höfnun frá FYRRI sendingu (salan send aftur síðar) á ekki við þessa
  assert.strictEqual(F.meta(sala(), { hofnun: hofnun('og sendur í pósti.', '2026-12-01T09:00:00+00:00') }).s, 'bidur');
  const minni = { fyrst_hafnad_at: '2026-11-20T00:00:00+00:00' };
  assert.strictEqual(F.meta(sala(), { minni }).s, 'sleppt');
  // sent áður en minnið hófst eða áður en kt hafnaði → XML var reynt
  assert.strictEqual(F.meta(sala({ krafa_sent_at: '2026-11-01T10:00:00+00:00' }), { minni: { fyrst_hafnad_at: '2026-09-14T00:00:00+00:00' } }).s, 'bidur');
  assert.strictEqual(F.meta(sala({ krafa_sent_at: '2026-11-18T10:00:00+00:00' }), { minni }).s, 'bidur');
  assert.strictEqual(F.meta(sala(), { drog: true }).s, 'drog');
  assert.strictEqual(F.meta(sala({ dk_invoice_id: null })).s, 'othekkt');
  assert.strictEqual(F.meta(sala({ krafa_sent_at: '2026-09-01T10:00:00+00:00' })).s, 'othekkt');
});

test('handler: aðeins starfsfólk, aðeins GET, aðeins lestur', async () => {
  const gamla = { krefjast: H.krefjastStarfsmanns, get: P.sbGet, post: P.sbPost, patch: P.sbPatch };
  const lesid = [];
  const svar = (rows) => Promise.resolve({ ok: true, json: () => Promise.resolve(rows) });
  P.sbPost = P.sbPatch = () => { throw new Error('skrif bönnuð'); };
  P.sbGet = (qs) => {
    lesid.push(qs);
    const tafla = qs.split('?')[0];
    if (tafla === 'solur') return svar([sala({ id: 1, customer_kt: '000000-0001' }), sala({ id: 2, customer_kt: null, customer_id: 9, dk_invoice_id: 'aaaaaaaa-0000-0000-0000-000000000002' }), sala({ id: 3, krafa_sent_at: null })]);
    if (tafla === 'fyrirtaeki') return svar([{ id: 9, kennitala: '000000-0002' }]);
    if (tafla === 'app_problems') return svar([{ fingerprint: 'payday_xml_hafnad|1', ...hofnun('búinn til ÁN XML og sendur í pósti.') }]);
    if (tafla === 'payday_rafraent_hafnad') return svar([{ kt: '0000000002', fyrst_hafnad_at: '2026-11-20T00:00:00+00:00' }]);
    if (tafla === 'payday_invoices_slokk') return svar([]);
    throw new Error('óvænt tafla ' + tafla);
  };
  try {
    H.krefjastStarfsmanns = async () => P.json(401, { error: 'nei' });
    assert.strictEqual((await F.handler({ httpMethod: 'GET', queryStringParameters: { ids: '1' } })).statusCode, 401);
    assert.strictEqual(lesid.length, 0, 'ekkert lesið án innskráningar');
    H.krefjastStarfsmanns = async () => null;
    assert.strictEqual((await F.handler({ httpMethod: 'POST', body: '{}' })).statusCode, 405);
    assert.strictEqual((await F.handler({ httpMethod: 'GET', queryStringParameters: { ids: 'x);drop' } })).statusCode, 400);
    assert.strictEqual((await F.handler({ httpMethod: 'GET', queryStringParameters: { ids: Array.from({ length: 101 }, (_, i) => i + 1).join(',') } })).statusCode, 400);
    const r = await F.handler({ httpMethod: 'GET', queryStringParameters: { ids: '1,2,3' } });
    assert.strictEqual(r.statusCode, 200);
    assert.deepStrictEqual(JSON.parse(r.body).stada, { 1: { s: 'hafnad', postur: true }, 2: { s: 'sleppt', postur: null } });
    assert.ok(!/[0-9]{6}-?[0-9]{4}/.test(r.body), 'engin kennitala í svarinu');
    P.sbGet = () => Promise.resolve({ ok: false, status: 500 });
    assert.strictEqual((await F.handler({ httpMethod: 'GET', queryStringParameters: { ids: '1' } })).statusCode, 502);
  } finally {
    H.krefjastStarfsmanns = gamla.krefjast; P.sbGet = gamla.get; P.sbPost = gamla.post; P.sbPatch = gamla.patch;
  }
});
