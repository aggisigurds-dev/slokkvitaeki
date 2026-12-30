'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const les = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), kodi = les('js/patches/593-brunakerfi-teikningar.js');
function heimur(svar) {
  const kollud = [], takkar = [{ hidden: true }], el = () => ({ style: {}, set textContent(v) {}, appendChild() {} });
  const w = { console, Promise, Map, setTimeout: () => 0, fetch: u => { kollud.push(u); return svar(); }, history: {}, MutationObserver: function () { this.observe = () => {}; },
    document: { getElementById: () => null, createElement: el, head: el(), body: el(), addEventListener() {}, querySelectorAll: () => takkar }, addEventListener() {}, removeEventListener() {} };
  w.window = w; vm.createContext(w); vm.runInContext(kodi, w); return { w, kollud, takkar };
}
const J = o => Promise.resolve({ ok: true, json: () => Promise.resolve(o) });
test('takkinn er falinn þar til blöð finnast og listinn er sóttur einu sinni', async () => {
  const { w, kollud, takkar } = heimur(() => J({ blod: [{ haed: '1. hæð', mynd: '01.webp' }] }));
  assert.match(w.BrunakerfiTeikn.takki(193, 'x'), / hidden>/); await w.BrunakerfiTeikn.listi(193);
  assert.equal(takkar[0].hidden, false); assert.doesNotMatch(w.BrunakerfiTeikn.takki(193, 'x'), / hidden>/); assert.equal(kollud.length, 1);
});
test('enginn listi á staðnum: takkinn sést ekki og ekkert opnast', async () => {
  const { w, takkar } = heimur(() => Promise.resolve({ ok: false })); assert.equal(await w.BrunakerfiTeikn.opna(5), false); assert.equal(takkar[0].hidden, true);
});
test('sambandsleysi er ekki geymt sem „ekkert til“', async () => {
  let n = 0; const { w } = heimur(() => (n++ ? J({ blod: [{}] }) : Promise.reject(new Error('net')))); assert.equal(await w.BrunakerfiTeikn.listi(193), null); assert.ok(await w.BrunakerfiTeikn.listi(193));
});
test('skoðarinn skrifar ekkert og kallar ekki í teikningavélina', () => { assert.doesNotMatch(kodi, /method:\s*'(POST|PUT|PATCH|DELETE)'|TeiknVistun|TeiknVinnumynd|Teikn3D/); });
test('takkinn er tengdur á þremur stöðum', () => { assert.match(les('js/patches/273-brunakerfi-skyrsla.js'), /BrunakerfiTeikn\.takki\(S\.co\.id/); assert.match(les('js/patches/219-bilstjori.js'), /BrunakerfiTeikn\.takki\(coId/); assert.match(les('index.html'), /593-brunakerfi-teikningar\.js\?v=/); });
test('samsettar hæðir: form á hverja tegund, stöku blöðin áfram, eldri listi án hæða virkar', () => {
  const teg = [...kodi.matchAll(/\['(\w+)', '[^']+', '(#\w{6})', '(\w)'\]/g)]; assert.equal(teg.length, 7); assert.equal(new Set(teg.map(t => t[2])).size, 7);
  teg.forEach(t => assert.match(kodi, new RegExp('[{ ]' + t[3] + ": '<"))); assert.match(kodi, /L\.haedir && L\.haedir\.length \? 'h0' : 0/); assert.match(kodi, /L\.haedir \|\| \[\]/);
});
test('hökin: sér tafla, skýrslan ósnert, lota lifir af áramót', () => {
  assert.match(kodi, /TAFLA = 'brunakerfi_teikn_hak'/); assert.doesNotMatch(kodi, /from\('brunakerfi_skyrslur'\)/); assert.doesNotMatch(kodi, /\.delete\(\)/);
  const lota = new Function(kodi.match(/function lota\(.*/)[0] + ';return lota')(), d = x => Date.parse(x + 'T12:00:00Z');
  assert.equal(lota([], d('2026-12-27')), 2026); assert.equal(lota([{ skodad_kl: '2026-12-27T12:00:00Z' }], d('2027-01-05')), 2026); assert.equal(lota([{ skodad_kl: '2026-12-27T12:00:00Z' }], d('2027-11-01')), 2027);
});
test('skerpan: bútar aðeins sóttir þegar þysjað er inn, minnið takmarkað, eldri listi án búta virkar', () => {
  assert.match(kodi, /if \(!F \|\| V\.k \* d < 1\.1\) return/); assert.match(kodi, /butar\.size <= Math\.max\(24, n \+ 4\)/); assert.match(kodi, /heil && b\.flis \?/);
});
test('slökkvitækin varpast á púsluðu myndina, aðeins af réttu blaði, og eru aldrei skrifuð', () => {
  const { w } = heimur(() => J({})), H = [{ haed: '2. hæð', w: 1000, h: 1000, bord: [780, 1250, 1.4], grunnur: '2016-11-0136', takn: {} }];
  const M = [{ x: 880, y: 1350, tegund: 'Léttvatn', stada: 'bid', unitId: 'n:a' }, { x: 980, y: 1350, unitId: 77 }, { x: 880, y: 1450, kind: 'sign', sign: 'ut', unitId: 's:1' }, { x: 100, y: 1350, tegund: 'Duft', unitId: 'n:b' }];
  const u = w.BrunakerfiTeikn._varpa(H, [{ nafn: '2. hæð', image_url: '/x/2016-11-0136.tif.info', markers: M }], { 77: { type: 'Brunaslanga' } })['2. hæð'];
  assert.equal(u.utan, 1); assert.deepEqual(JSON.parse(JSON.stringify(u.map(k => [k[0], Math.round(k[1]), Math.round(k[2]), k[4]]))), [['slt', 140, 140, true], ['slg', 280, 140, false], ['ut', 140, 280, false]]);
  assert.equal(w.BrunakerfiTeikn._varpa(H, [{ nafn: '2. hæð', image_url: '/x/annad.tif', markers: M }], {})['2. hæð'], undefined); assert.doesNotMatch(kodi, /from\('(teikning_bord|uttaeki)'\)\.(upsert|update|insert)/);
});
