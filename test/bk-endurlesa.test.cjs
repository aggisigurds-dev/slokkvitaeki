// Brunakerfisþjónusta skráð á OPNUM prófíl → vinnusíðan (🚨, „Ný skoðunarskýrsla") verður að birtast án endurhleðslu. Keyrsla:
//   node --test test/bk-endurlesa.test.cjs
//
// AF HVERJU: Agnar 30.11.2026 (Hótel Laxnes – Völuteig): „af hverju get ég aldrei stofnað í brunakerfisþjónustu … bara opnað
// bölvuðu skýrsluna". Mælt í vafra sama dag: fersk hleðsla á stað í þjónustu sýndi vinnusíðuna; staður skráður með takkanum
// (534) á opnum prófíl sýndi aðeins „Kerfi og þjónusta" þar til síðan var endurhlaðin. Rótin: 386 las aðildina (S.bru) einu
// sinni per fyrirtæki og enginn sagði því frá skráningunni. Agnar skráði með „+ Skrá í brunakerfisþjónustu" í 450, ekki 534. Þetta próf festir tengingarnar þrjár; hegðunin sjálf er prófuð í vafra.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const les = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const P386 = les('js/patches/386-slokkvikerfi-skyrsla.js'), P534 = les('js/patches/534-thjonustu-takkar.js'), P500 = les('js/patches/500-profill-i.js');

test('386 á endurlesa(fid) sem les aðildina aftur og endurbyggir; hún og veljaFlipa eru opinber', () => {
  assert.match(P386, /async function endurlesa\(fid, thvinga\)/);
  assert.match(P386, /const tv = await Promise\.all\(\[saekjaKerfi\(fid\), erIBrunakerfi\(fid\)\]\);\s+if \(S\.fid !== fid\) return false;/, 'les aðildina upp á nýtt og hættir ef skipt var um fyrirtæki');
  assert.match(P386, /if \(vil\) S\.flipi = 'bru';/, 'standi prófílflipinn á Brunakerfisþjónustu opnast vinnusíðan strax');
  assert.match(P386, /if \(S\.flipi === 'bru' && !tv\[1\]\) setjaFlipa\('ars'\);/, 'tekið úr þjónustu → ársskoðunarhlutarnir koma aftur fram');
  assert.match(P386, /if \(!thvinga && Date\.now\(\) - _endurT < 3000\) return false;/, 'smellir verða ekki að runu fyrirspurna');
  assert.match(P386, /window\.SlokkvikerfiSkyrsla = \{[^}]*\bendurlesa\b[^}]*veljaFlipa: setjaFlipa[^}]*\}/);
});

test('386 hlustar á gögnin sjálf: hver skráningarleið (534, 450, yfirlitin, önnur vél) skrifar brunakerfi_customers um AppSettings', () => {
  assert.match(P386, /AppSettings\.onChange\(vidStillingar\)/);
  assert.match(P386, /if \(_bkSed\.v === v\) return;/, 'aðeins viðsnúningur aðildar kallar á endurlestur — stillingar breytast oft');
  assert.match(P386, /_bkSed = \{ fid, v: bkAskrift\(fid\) \};/, 'grunnstaðan er tekin þegar fyrirtækið opnast');
  const P450 = les('js/patches/450-kerfi-thjonusta.js');
  assert.match(P450, /AS\.save\(\{ brunakerfi_customers: \{ \[String\(fid\)\]:/, '450 („+ Skrá í brunakerfisþjónustu") skrifar um AppSettings.save');
  assert.match(P534, /const KEY = svc === 'ars' \? 'arsskodun_customers' : 'brunakerfi_customers';/, '534 skrifar sama lykil um AppSettings.save');
  assert.ok(!/SK\.endurlesa/.test(P534), '534 kallar ekki sjálft — ein leið, ekki tvær');
});

test('500: flipinn kallar beint á 386 og biður um endurlestur þegar 🚨-flísina vantar', () => {
  assert.match(P500, /if \(SK && SK\.veljaFlipa\) SK\.veljaFlipa\(vil\);/);
  assert.match(P500, /else if \(vil === 'bru' && SK && SK\.endurlesa && window\._currentCompanyId\) \{ try \{ SK\.endurlesa\(window\._currentCompanyId\)/);
});
