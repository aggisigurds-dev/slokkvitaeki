// Skipanaborðið innfellt í Þjónustuborðs-appinu (01.01.2027). Það sem má aldrei bila:
//   1. /api/skipanabord: aðeins stjórnandi, aðeins lestur, aðeins stada|postur, og kakan fer hvergi nema til Brunahólfs;
//   2. 514-bh-bru.js: aðeins skeyti frá Brunahólfi fá svar, svarið fer aðeins þangað, og annað en stada|postur er hunsað;
//   3. 261: síðan sést aðeins stjórnanda.
// Keyrsla: node --test test/skipanabord-app.test.cjs
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

process.env.SUPABASE_URL = 'http://stub.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'stub';
const H = require('../netlify/functions/_starfshlid.cjs');
const F = require('../netlify/functions/skipanabord.cjs');
const P = require('../netlify/functions/_portal.cjs');
const lesa = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

test('/api/skipanabord: hliðið ræður, og aðeins leyfðar leiðir komast áfram með kökunni', async () => {
  const hlid = H.stjornandi, net = global.fetch, kall = [];
  const ev = (o = {}) => ({ httpMethod: 'GET', headers: { cookie: 'a=1; hub_user=KAKA' }, queryStringParameters: { hvad: 'stada' }, ...o });
  let svar = () => new Response(JSON.stringify({ verk: {} }), { status: 200 });
  global.fetch = async (u, o) => { kall.push([String(u), o.headers]); return svar(); };
  try {
    for (const k of [401, 403, 503]) { H.stjornandi = async () => ({ villa: P.json(k, {}) }); assert.equal((await F.handler(ev())).statusCode, k); }
    assert.equal(kall.length, 0, 'óinnskráður nær aldrei í gegn');
    H.stjornandi = async () => ({ villa: null, nafn: 'Prufa' });
    assert.equal((await F.handler(ev({ httpMethod: 'POST' }))).statusCode, 405);
    for (const hvad of ['', 'annad', '../villur', 'stada?x=1']) assert.equal((await F.handler(ev({ queryStringParameters: { hvad } }))).statusCode, 400);
    assert.equal((await F.handler(ev({ headers: {} }))).statusCode, 401); assert.equal(kall.length, 0);
    const r = await F.handler(ev()); assert.equal(r.statusCode, 200); assert.deepEqual(JSON.parse(r.body), { verk: {} }); assert.equal(r.headers['Cache-Control'], 'no-store');
    assert.equal(kall[0][0], 'https://brunaholf.netlify.app/api/skipanabord-stada'); assert.equal(kall[0][1].cookie, 'hub_user=KAKA'); assert.equal(kall[0][1]['x-hub-toki'], '');
    svar = () => new Response('{"error":"x"}', { status: 403 }); assert.equal((await F.handler(ev())).statusCode, 403);
    svar = () => new Response('<html>', { status: 500 }); assert.equal((await F.handler(ev())).statusCode, 502);
    svar = () => { throw new Error('net'); }; assert.equal((await F.handler(ev())).statusCode, 502);
  } finally { H.stjornandi = hlid; global.fetch = net; }
});

test('514: aðeins Brunahólf fær svar, aðeins við stada og postur, og villusvar ber engin gögn', async () => {
  const hlust = [], kall = [], BH = 'https://brunaholf.netlify.app'; let status = 200;
  const window = { fetch: async (u) => { kall.push(String(u)); return new Response(JSON.stringify({ tala: 7 }), { status }); }, addEventListener: (t, f) => { if (t === 'message') hlust.push(f); } };
  vm.runInNewContext(lesa('js/patches/514-bh-bru.js'), { window, location: new URL('https://slokkvitaeki.netlify.app/app/verkefni/'), URL, Headers, Request, Response, Date, Promise, setTimeout, console });
  const senda = async (origin, data) => { const ut = []; hlust.forEach((f) => f({ origin, data, source: { postMessage: (m, o) => ut.push([m, o]) } })); await new Promise((r) => setTimeout(r, 15)); return JSON.parse(JSON.stringify(ut)); };
  const god = { type: 'skipanabord', id: 's1', hvad: 'stada' };
  assert.deepEqual(await senda(BH, god), [[{ type: 'skipanabord-svar', id: 's1', status: 200, json: { tala: 7 } }, BH]]);
  assert.deepEqual(kall, ['/api/skipanabord?hvad=stada']);
  for (const [o, d] of [['https://annad.is', god], ['https://brunaholf.netlify.app.annad.is', god], [BH, { ...god, hvad: 'eyda' }], [BH, { ...god, hvad: 'stada&x=1' }], [BH, { ...god, id: 5 }]]) assert.deepEqual(await senda(o, d), []);
  assert.equal(kall.length, 1);
  status = 403; assert.deepEqual((await senda(BH, { ...god, hvad: 'postur' }))[0][0], { type: 'skipanabord-svar', id: 's1', status: 403, json: null });
});

test('261: síðan er í Þjónustuborðs-appinu, innfelld, í símaútliti og aðeins fyrir stjórnanda', () => {
  const S = lesa('js/patches/261-app-profiles.js');
  assert.match(S, /k: 'br-skipanabord',[^\n]*url: 'https:\/\/brunaholf\.netlify\.app\/skipanabord\.html\?embed=1', touch: true/);
  assert.match(S, /stjornandaLika: \['tilbuin-verk', 'br-skipanabord'\]/);
  assert.match(S, /STJORNANDA_SIDUR = \{[^}]*'br-skipanabord': 1/);
  assert.doesNotMatch(S, /defaults: \[[^\]]*'br-skipanabord'/, 'sjálfgefni listinn er sameiginlegur öllum');
});

test('bein slóð opnar síðuna líka hjá stjórnanda; annars fremstu síðuna hans', () => {
  const kodi = fs.readFileSync(path.join(__dirname, '../js/patches/261-app-profiles.js'), 'utf8');
  const fall = /function opnunarsida\(.*\}\n/.exec(kodi.replace(/\r\n/g, '\n'))[0];
  const opna = new Function('pageByKey', fall + 'return opnunarsida;')((k) => ({ samthykkja: { k }, anastasia: { k }, 'br-skipanabord': { k, url: 'x' } })[k]);
  const leyfdar = ['anastasia', 'samthykkja', 'br-skipanabord'];
  assert.equal(opna('samthykkja', leyfdar, 'anastasia'), 'samthykkja');
  for (const slod of ['', 'sala', 'company/12', 'br-skipanabord']) assert.equal(opna(slod, leyfdar, 'anastasia'), 'anastasia', slod);
  assert.match(kodi, /erStjornandi\(\) && pageByKey\(_aR\.stjornandaFremst\)\) _curPage = opnunarsida\(_slodVidOpnun, leyfdarSidur\(ACTIVE\), _aR\.stjornandaFremst\);/);
});
