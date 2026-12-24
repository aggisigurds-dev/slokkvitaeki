// Fall sem kallar á annað fall á sama vef á enga köku. Krefjist hitt fallið starfsmanns þarf BÆÐI innri tóka frá kallaranum
// (HUB.innriHausar) og { innri: true } hjá viðtakandanum — annars 401.
// AF HVERJU: hliðið 21.11.2026 lokaði á trio-cron (/api/trio). Keyrslan fékk 401 á hverri nóttu í mánuð og staðfestingar á
// fyrirtækjaspjöldum urðu mánaðargamlar. Sama gat var á fasteign-opin úr þjónustugáttinni, þar sem það þagði alveg.
// Keyrsla: node --test test/innri-koll-hlid.test.cjs
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const F = path.join(__dirname, '..', 'netlify', 'functions');

function gallar(skrar) {
  const an = (t) => t.replace(/^\s*(\/\/|\*).*$/gm, '');
  const hlid = {};
  for (const [n, t] of Object.entries(skrar)) {
    if (n.startsWith('_')) continue;
    const k = an(t);
    if (/vefHlid\(|krefjastStarfsmanns/.test(k)) hlid[n.replace(/\..*$/, '')] = /innri:\s*true|EdaInnri/.test(k);
  }
  const ut = [];
  for (const [n, t] of Object.entries(skrar)) an(t).split('\n').forEach((l) => {
    const i = l.indexOf('fetch('); if (i < 0 || /brunaholf|kjarni/i.test(l)) return;
    for (const m of l.slice(i).matchAll(/['"`}]\/(?:api|\.netlify\/functions)\/([a-z0-9-]+)/g)) {
      if (!(m[1] in hlid)) continue;
      if (!hlid[m[1]]) ut.push(n + ' → ' + m[1] + ': viðtakandinn hafnar innri tóka');
      else if (!/innriHausar\(/.test(t)) ut.push(n + ' → ' + m[1] + ': kallarinn sendir engan innri tóka');
    }
  });
  return ut;
}
const lesa = () => Object.fromEntries(fs.readdirSync(F).filter((f) => /\.[cm]?js$/.test(f)).map((f) => [f, fs.readFileSync(path.join(F, f), 'utf8')]));

test('ekkert fall kallar á lokað fall á sama vef án innri tóka', () => {
  const s = lesa();
  assert.ok(Object.keys(s).length > 50, 'föllin fundust');
  assert.deepEqual(gallar(s), []);
});

test('prófið sér gatið: gamla trio-cron og gamla trio falla', () => {
  const s = lesa();
  const g1 = gallar({ ...s, 'trio-cron.cjs': s['trio-cron.cjs'].replace(', ...(await HUB.innriHausar())', '') });
  assert.deepEqual(g1, ['trio-cron.cjs → trio: kallarinn sendir engan innri tóka']);
  const g2 = gallar({ ...s, 'trio.js': s['trio.js'].replace('(req, { innri: true })', '(req)') });
  assert.deepEqual(g2, ['trio-cron.cjs → trio: viðtakandinn hafnar innri tóka']);
});

// Keyrt í raun: áætlunin kallar, hliðið á trio og fasteign-opin svarar.
const LEYND = 'stub-leynd', SB = 'http://stub.invalid';
Object.assign(process.env, { SUPABASE_URL: SB, SUPABASE_SERVICE_ROLE_KEY: 'stub', URL: 'https://slokkvitaeki.netlify.app' });
delete process.env.HUB_STAFF_PASSWORD; delete process.env.EDGE_SHARED_KEY;
const svar = (j, st = 200) => ({ ok: st < 400, status: st, headers: new Headers({ 'content-type': 'application/json' }), json: async () => j, text: async () => JSON.stringify(j) });
test('trio-cron kemst í gegnum hliðið á trio; án tóka og með fölsuðum tóka → 401', async () => {
  const kall = [];
  global.fetch = async (url, o = {}) => {
    const u = String(url);
    if (u.startsWith(SB + '/rest/v1/hub_adgangar_stilling')) return svar([{ id: 1, pw_hash: 'x', session_secret: LEYND, pw_changed_at: '2026-11-01', krefjast_slokk: true, krefjast: true }]);
    if (u.includes('/api/trio')) { kall.push({ u, h: new Headers(o.headers) }); return svar({ profill_vs_skyrsla: 1, profill_vs_skyrsla_sammala: 1, vikja: 0, skrad: 0, alarm: [] }); }
    return svar([]);
  };
  const r = await require('../netlify/functions/trio-cron.cjs').handler();
  assert.equal(r.statusCode, 200);
  assert.equal(kall.length, 1);
  const toki = kall[0].h.get('x-sl-toki');
  assert.ok(toki, 'innri tókinn fylgdi');
  for (const fall of ['trio.js', 'fasteign-opin.js']) {
    const f = (await import(pathToFileURL(path.join(F, fall)).href)).default;
    const spyrja = (h) => f(new Request('https://slokkvitaeki.netlify.app/api/x', { headers: { host: 'slokkvitaeki.netlify.app', ...h } }));
    assert.equal((await spyrja({})).status, 401, fall + ' án auðkennis');
    assert.equal((await spyrja({ 'x-sl-toki': Math.floor(Date.now() / 60000) + '.' + 'a'.repeat(64) })).status, 401, fall + ' með fölsuðum tóka');
    assert.notEqual((await spyrja({ 'x-sl-toki': toki })).status, 401, fall + ' með gildum tóka');
  }
});
