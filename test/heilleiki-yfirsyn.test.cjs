// Heilleiki kúnnaskrár: stikur opna lista, skyndiminni má ekki fylla kvótann.
//   node --test test/heilleiki-yfirsyn.test.cjs
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('556: stikur og gloppur eru smellanlegar og opna lista', () => {
  const src = read('js/patches/556-yfirsyn-log.js');
  assert.match(src, /data-t5="yr-hl"/);
  assert.match(src, /data-t5="yr-hl-loka"/);
  assert.match(src, /data-t5="yr-fyr"/);
  assert.match(src, /\/api\/kerfisyfirlit\?heilleiki=/);
  assert.match(src, /heilleikiListiHtml/);
  assert.match(src, /function opnaHeilleiki/);
});

test('523 sendir heilleika-smelli á 556', () => {
  const src = read('js/patches/523-yfirsyn-rond.js');
  assert.match(src, /yr-hl/);
  assert.match(src, /yr-hl-loka/);
  assert.match(src, /yr-fyr/);
});

test('HL_ATR í 556 og HL_SULUR í API eru sama mengi', () => {
  const ui = [...read('js/patches/556-yfirsyn-log.js').matchAll(/\['[^']+', '([a-z_]+)', '[tsfda]'\]/g)].map((m) => m[1]);
  const api = read('netlify/functions/kerfisyfirlit.cjs');
  const start = api.indexOf('const HL_SULUR');
  assert.ok(start >= 0);
  const block = api.slice(start, api.indexOf('};', start) + 2);
  const keys = [...block.matchAll(/\b([a-z_]+):\s*'/g)].map((m) => m[1]);
  assert.deepEqual(keys.sort(), ui.sort());
  assert.ok(ui.includes('samningur') && ui.includes('gatt') && ui.includes('landnr_tengt'));
});

test('API hafnar óþekktu atriði án þess að kalla á sýnina', () => {
  const src = read('netlify/functions/kerfisyfirlit.cjs');
  assert.match(src, /heilleikiLista/);
  assert.match(src, /Óþekkt atriði/);
  assert.match(src, /v_heilleiki_kunnaskra_radir/);
  assert.match(src, /queryStringParameters/);
});

test('85 skrifar ekki stóra blobbana í localStorage', () => {
  const src = read('js/patches/85-app-settings.js');
  assert.match(src, /n > 16384/);
  assert.match(src, /slim/);
});

test('153 setur ekki _units í ars_snapshot', () => {
  const src = read('js/patches/153-arsskodun.js');
  assert.match(src, /delete x\._ars\._units/);
  assert.match(src, /payload\.length > 900000/);
  assert.match(src, /_unit_count > 0/);
});

test('153 og 360 bera sama ?v= svo ræsi-skyndiminnið losnar með Ársskoðun', () => {
  const html = read('index.html');
  const a = /153-arsskodun\.js\?v=([A-Za-z0-9._-]+)/.exec(html);
  const b = /360-raesi-skyndiminni\.js\?v=([A-Za-z0-9._-]+)/.exec(html);
  assert.ok(a && b, 'vantar ?v= á 153 eða 360');
  assert.equal(a[1], b[1]);
});

test('/pwa/img/* rewrite kemur á undan /pwa/* svo myndir séu ekki HTML', () => {
  const toml = read('netlify.toml');
  const img = toml.indexOf('from = "/pwa/img/*"');
  const catchall = toml.indexOf('from = "/pwa/*"');
  assert.ok(img >= 0, 'pwa/img rewrite vantar');
  assert.ok(img < catchall, '/pwa/img/* verður að koma á undan /pwa/*');
  assert.match(toml, /to = "\/img\/:splat"/);
});

test('sýnin v_heilleiki_kunnaskra_radir er í sql/ og veitir lesaðgang', () => {
  const sql = read('sql/2026-12-14_v_heilleiki_kunnaskra_radir.sql');
  assert.match(sql, /create or replace view public\.v_heilleiki_kunnaskra_radir/i);
  assert.match(sql, /grant select on public\.v_heilleiki_kunnaskra_radir to anon, authenticated/i);
  assert.match(sql, /from v_heilleiki_kunnaskra_radir/i);
});

test('málfræði á breyttum skrám', () => {
  for (const f of [
    'js/patches/556-yfirsyn-log.js',
    'js/patches/523-yfirsyn-rond.js',
    'js/patches/85-app-settings.js',
    'js/patches/153-arsskodun.js',
    'netlify/functions/kerfisyfirlit.cjs',
  ]) {
    const r = spawnSync(process.execPath, ['--check', path.join(root, f)], { encoding: 'utf8' });
    assert.equal(r.status, 0, f + '\n' + (r.stderr || r.stdout));
  }
});
