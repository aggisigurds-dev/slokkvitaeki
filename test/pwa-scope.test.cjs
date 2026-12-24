// Próf: hvert app á sitt scope og aðalappið gleypir ekki /app/.
//   node --test test/pwa-scope.test.cjs
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

function read(rel) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

test('aðalmanifestið er /pwa/ og svart, ekki scope /', () => {
  const m = JSON.parse(read('manifest.json'));
  assert.equal(m.id, '/');
  assert.equal(m.scope, '/pwa/');
  assert.equal(m.start_url, '/pwa/');
  assert.equal(m.theme_color.toLowerCase(), '#000000');
  assert.equal(m.display, 'standalone');
  assert.equal(m.handle_links, 'not-preferred');
  assert.ok(m.scope.endsWith('/'));
  assert.ok(m.start_url.startsWith(m.scope));
});

test('innbyggð öpp hafa aðskilið scope og svartan ramma', () => {
  const main = JSON.parse(read('manifest.json'));
  const files = fs.readdirSync(root).filter((f) => /^manifest-[a-z]+\.json$/.test(f) && f !== 'manifest-tonlist.json');
  assert.ok(files.length >= 8);
  const ids = new Set();
  for (const f of files) {
    const m = JSON.parse(read(f));
    assert.equal(m.display, 'standalone', f);
    assert.ok(m.scope.startsWith('/app/') && m.scope.endsWith('/'), f + ' scope');
    assert.ok(m.start_url.startsWith(m.scope), f + ' start_url');
    assert.equal(m.id, m.scope, f + ' id');
    assert.equal(m.theme_color.toLowerCase(), '#000000', f);
    assert.notEqual(m.scope, main.scope);
    assert.ok(!m.scope.startsWith(main.scope), f + ' má ekki liggja innan aðalscopes');
    assert.ok(!ids.has(m.id), 'tvítekið id ' + m.id);
    ids.add(m.id);
    const png = (m.icons || []).filter((i) => i.type === 'image/png' && /192/.test(i.sizes) && i.purpose === 'any');
    assert.ok(png.length >= 1, f + ' vantar 192 png');
  }
});

test('uppsetning inni í aðalappi opnar Chrome með intent, ekki target=_blank', () => {
  const src = read('js/patches/261-app-profiles.js');
  assert.match(src, /function uppsetjaApp\(key\)/);
  assert.match(src, /package=com\.android\.chrome/);
  assert.match(src, /S\.browser_fallback_url=/);
  // Bannið á við UPPSETNINGUNA: target=_blank á henni helst inni í uppsetta appinu. „Opna“-hlekkirnir á Öpp-síðunni (09.12.2026,
  // /?driver, /?kerfi, /app/…) mega opnast í nýjum flipa — en aðeins þeir, og aldrei með uppsetningarslóð.
  const hlekkir = src.match(/<a (?:(?!<\/a>)[^\n])*?target="_blank"[^>]*>/g) || [];
  assert.ok(hlekkir.length >= 1, 'hlekkirnir á Öpp-síðunni fundust');
  const OPNA = /href="' \+ esc\((?:fullUrl|aliasUrl|org \+ '\/(?:\?driver|\?kerfi|app\/bilstjori\/|app\/kerfisskodun\/)')\) \+ '"/;
  for (const a of hlekkir) { assert.match(a, OPNA, 'óþekktur _blank-hlekkur í 261: ' + a.slice(0, 120)); assert.doesNotMatch(a, /data-chrome|chromeHlekkur|chromeSlod|chromeIntent|install=1/, a.slice(0, 120)); }
  assert.equal((src.match(/target="_blank"/g) || []).length, hlekkir.length, 'hvert target=_blank er á hlekk sem er skoðaður hér');
  const chrome = src.match(/<a href="' \+ esc\(chromeHlekkur\(a\)\) \+ '"[^>]*>/g) || [];
  assert.ok(chrome.length >= 2); for (const a of chrome) { assert.match(a, /data-chrome="1"/); assert.doesNotMatch(a, /target=/); }
  const leid = src.slice(src.indexOf('function opnaIChrome('), src.indexOf('window.SlokkUppsetning ='));
  assert.match(leid, /location\.href = chromeIntent\(httpsUrl\)/); assert.doesNotMatch(leid, /window\.open|_blank/, 'uppsetningin fer um location, aldrei nýjan glugga');
  assert.match(src, /a\[data-chrome\]/);
  assert.match(read('netlify.toml'), /from = "\/pwa"/);
  assert.match(read('index.html'), /theme-color" content="#000000"/);
  assert.match(read('js/patches/528-simi-rammi.js'), /slokk_stika_v1/);
  assert.match(read('netlify/functions/app-manifest.js'), /theme_color: '#000000'/);
});
