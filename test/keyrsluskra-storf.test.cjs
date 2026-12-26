// Áætluðu störfin skrá keyrslu í automation_runs, svo dagleg heilsa (brunaholf) sjái ef eitthvert þeirra stoppar.
// Skráningin má aldrei breyta svari starfsins né fella það.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');

process.env.SUPABASE_URL = 'https://supabase.test';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'prof';
const F = path.join(__dirname, '..', 'netlify', 'functions');
const stubba = (skra, exp) => { const p = require.resolve(path.join(F, skra)); require.cache[p] = { id: p, filename: p, loaded: true, exports: exp }; };

let maela, sms, tokar;
stubba('markmid.cjs', { maelaAllt: () => maela() });
stubba('_sms-sjalfvirkt.cjs', { keyra: () => sms() });
stubba('hub-adgangar.cjs', { innriHausar: async () => tokar });

let skrad, sidasta, skrainNidri, apiSvar;
const svar = (j, ok = true) => ({ ok, status: ok ? 200 : 500, json: async () => j, text: async () => JSON.stringify(j) });
global.fetch = async (url, init = {}) => {
  const u = new URL(url);
  if (u.pathname.endsWith('/automation_runs')) {
    if (skrainNidri) throw new Error('grunnurinn svarar ekki');
    if (init.method === 'POST') { skrad.push(JSON.parse(init.body)); return svar([]); }
    return svar(sidasta);
  }
  return apiSvar(u.pathname);
};
const keyra = async (starf) => { skrad = []; const r = await require(path.join(F, starf + '.cjs')).handler(); return { r, b: JSON.parse(r.body), rod: skrad[0], n: skrad.length }; };
test.beforeEach(() => {
  sidasta = []; skrainNidri = false; tokar = { 'x-prof': '1' };
  maela = async () => [1, 2, 3];
  sms = async () => ({ stillingar: { virkt: false }, aaetlad: [], sleppt: [], send: [], mistokst: [], sleppt2: [], stodvad: 'sjálfvirk sending er slökkt í stillingum' });
  apiSvar = (p) => (p === '/api/trio' ? svar({ profill_vs_skyrsla: 10, profill_vs_skyrsla_sammala: 9, vikja: 1, skrad: 0, alarm: [] }) : { ok: true, status: 202, json: async () => ({}), text: async () => '' });
});

const STORF = ['markmid-cron', 'sms-sjalfvirkt-cron', 'trio-cron', 'verkefnalisti-vision-cron'];
for (const s of STORF) {
  test(s + ': heppnuð keyrsla skráist undir eigin heiti', async () => {
    const u = await keyra(s);
    assert.strictEqual(u.r.statusCode, 200);
    assert.strictEqual(u.n, 1);
    assert.strictEqual(u.rod.job_name, s);
    assert.strictEqual(u.rod.status, 'success');
    assert.ok(u.rod.started_at && u.rod.finished_at);
  });
  test(s + ': bilun í skráningunni breytir ekki svarinu', async () => {
    skrainNidri = true;
    assert.strictEqual((await keyra(s)).r.statusCode, 200);
  });
}

test('villa í starfi skráist sem error og svarið er áfram 500', async () => {
  maela = sms = async () => { throw new Error('mæling féll'); };
  apiSvar = () => svar({ villa: 'sýnin svaraði ekki' }, false);
  for (const s of ['markmid-cron', 'sms-sjalfvirkt-cron', 'trio-cron']) {
    const u = await keyra(s);
    assert.strictEqual(u.r.statusCode, 500, s);
    assert.strictEqual(u.rod.status, 'error', s);
  }
  const v = await keyra('verkefnalisti-vision-cron');
  assert.strictEqual(v.rod.status, 'error');
});

test('SMS: slökkt sending er eðlileg, misheppnuð sending er „warn"', async () => {
  assert.match((await keyra('sms-sjalfvirkt-cron')).rod.detail, /slökkt í stillingum/);
  sms = async () => ({ stillingar: { virkt: true }, aaetlad: [1], sleppt: [], send: [1], mistokst: [1], sleppt2: [], stodvad: null });
  const u = await keyra('sms-sjalfvirkt-cron');
  assert.strictEqual(u.rod.status, 'warn');
  assert.match(u.rod.detail, /1 send, 1 mistókust/);
});

test('sópun án innri tóka er villa þótt bakgrunnsfallið svari 202', async () => {
  tokar = {};
  assert.strictEqual((await keyra('verkefnalisti-vision-cron')).rod.status, 'error');
});

test('sópunin (48 á dag) skráir árangur á 6 klst. fresti', async () => {
  sidasta = [{ status: 'success', finished_at: new Date(Date.now() - 1800e3).toISOString() }];
  assert.strictEqual((await keyra('verkefnalisti-vision-cron')).n, 0);
  sidasta = [{ status: 'success', finished_at: new Date(Date.now() - 6 * 3600e3).toISOString() }];
  assert.strictEqual((await keyra('verkefnalisti-vision-cron')).n, 1);
});
