// Próf: /api/teya-pickup — innskráning, vantandi env, webhook 2xx/villa. Engin raunveruleg sókn.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const P = require('../netlify/functions/_portal.cjs');
const H = require('../netlify/functions/_starfshlid.cjs');

const F = require('../netlify/functions/teya-pickup.cjs');

function atburdur(method) {
  return { httpMethod: method || 'POST', headers: {}, body: '{}' };
}

test('GET er hafnað', async () => {
  const r = await F.handler(atburdur('GET'));
  assert.equal(r.statusCode, 405);
  assert.match(r.body, /Aðeins POST/);
});

test('óinnskráður fær 401 og kallar ekki á webhook', async () => {
  const gamla = H.starfsmadur;
  const gamlaFetch = global.fetch;
  let kall = 0;
  H.starfsmadur = async () => ({ villa: P.json(401, { error: 'Innskráning starfsmanns vantar' }), nafn: null });
  global.fetch = async () => { kall++; return { status: 200 }; };
  try {
    const r = await F.handler(atburdur('POST'));
    assert.equal(r.statusCode, 401);
    assert.equal(kall, 0);
  } finally {
    H.starfsmadur = gamla;
    global.fetch = gamlaFetch;
  }
});

test('vantandi env skilar 503 án þess að leka leyndarmáli', async () => {
  const gamla = H.starfsmadur;
  const url = process.env.TEYA_PICKUP_WEBHOOK_URL;
  const secret = process.env.TEYA_PICKUP_WEBHOOK_SECRET;
  H.starfsmadur = async () => ({ villa: null, nafn: 'Lota (Claude)' });
  delete process.env.TEYA_PICKUP_WEBHOOK_URL;
  delete process.env.TEYA_PICKUP_WEBHOOK_SECRET;
  try {
    const r = await F.handler(atburdur('POST'));
    assert.equal(r.statusCode, 503);
    const j = JSON.parse(r.body);
    assert.equal(j.ok, false);
    assert.match(j.error, /TEYA_PICKUP_WEBHOOK_URL/);
    assert.doesNotMatch(r.body, /Bearer /);
  } finally {
    H.starfsmadur = gamla;
    if (url != null) process.env.TEYA_PICKUP_WEBHOOK_URL = url; else delete process.env.TEYA_PICKUP_WEBHOOK_URL;
    if (secret != null) process.env.TEYA_PICKUP_WEBHOOK_SECRET = secret; else delete process.env.TEYA_PICKUP_WEBHOOK_SECRET;
  }
});

test('2xx frá webhook skilar { ok: true } og sendir Bearer + JSON-bol', async () => {
  const gamla = H.starfsmadur;
  const gamlaFetch = global.fetch;
  const url = process.env.TEYA_PICKUP_WEBHOOK_URL;
  const secret = process.env.TEYA_PICKUP_WEBHOOK_SECRET;
  H.starfsmadur = async () => ({ villa: null, nafn: 'Lota (Claude)' });
  process.env.TEYA_PICKUP_WEBHOOK_URL = 'https://example.test/teya-pickup';
  process.env.TEYA_PICKUP_WEBHOOK_SECRET = 'leyndarmal-prof';
  let sent = null;
  global.fetch = async (u, init) => {
    sent = { u, init };
    return { status: 202 };
  };
  try {
    const r = await F.handler(atburdur('POST'));
    assert.equal(r.statusCode, 200);
    assert.deepEqual(JSON.parse(r.body), { ok: true });
    assert.equal(sent.u, 'https://example.test/teya-pickup');
    assert.equal(sent.init.method, 'POST');
    assert.equal(sent.init.headers['Content-Type'], 'application/json');
    assert.equal(sent.init.headers.Authorization, 'Bearer leyndarmal-prof');
    const bol = JSON.parse(sent.init.body);
    assert.equal(bol.source, 'slokkvitaeki');
    assert.equal(bol.triggered_by, 'Lota (Claude)');
    assert.ok(bol.requested_at);
    assert.doesNotMatch(r.body, /leyndarmal-prof/);
  } finally {
    H.starfsmadur = gamla;
    global.fetch = gamlaFetch;
    if (url != null) process.env.TEYA_PICKUP_WEBHOOK_URL = url; else delete process.env.TEYA_PICKUP_WEBHOOK_URL;
    if (secret != null) process.env.TEYA_PICKUP_WEBHOOK_SECRET = secret; else delete process.env.TEYA_PICKUP_WEBHOOK_SECRET;
  }
});

test('webhook utan 2xx skilar 502', async () => {
  const gamla = H.starfsmadur;
  const gamlaFetch = global.fetch;
  const url = process.env.TEYA_PICKUP_WEBHOOK_URL;
  const secret = process.env.TEYA_PICKUP_WEBHOOK_SECRET;
  H.starfsmadur = async () => ({ villa: null, nafn: 'Lota (Claude)' });
  process.env.TEYA_PICKUP_WEBHOOK_URL = 'https://example.test/teya-pickup';
  process.env.TEYA_PICKUP_WEBHOOK_SECRET = 'leyndarmal-prof';
  global.fetch = async () => ({ status: 500 });
  try {
    const r = await F.handler(atburdur('POST'));
    assert.equal(r.statusCode, 502);
    const j = JSON.parse(r.body);
    assert.equal(j.ok, false);
    assert.match(j.error, /500/);
  } finally {
    H.starfsmadur = gamla;
    global.fetch = gamlaFetch;
    if (url != null) process.env.TEYA_PICKUP_WEBHOOK_URL = url; else delete process.env.TEYA_PICKUP_WEBHOOK_URL;
    if (secret != null) process.env.TEYA_PICKUP_WEBHOOK_SECRET = secret; else delete process.env.TEYA_PICKUP_WEBHOOK_SECRET;
  }
});
