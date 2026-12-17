#!/usr/bin/env node
'use strict';
/* VILLUSKRÁ — EITT KERFI FYRIR ÓMEÐHÖNDLAÐAR VILLUR, OG VIÐSKIPTAATVIK MÁ ALDREI ÞAGGA
 *
 * Tvö kerfi: `/js/villuvakt.js` grípur það sem vafrinn kastar (→ taflan `villur`), og
 * `window.logProblem` (309) skráir það sem kóðinn VELUR að skrá (→ `app_problems`).
 *
 * 16.12.2026 (verk 883d9fbb): 309 bar líka window-hlustara, svo hver ómeðhöndluð villa
 * skráðist tvisvar með ósambærilegum fingraförum. Þeir eru farnir.
 *
 * Fyrri lærdómurinn (05.10.2026) stendur: sía á TÆKI henti raunverulegu viðskiptaatviki
 * (X11-vafrinn bar payday_xml_hafnad ×2). logProblem má því hvorki líta á user-agent né
 * sleppa neinu nema í þróun á localhost.
 *
 * Rautt þegar: 309 grípur window-villur aftur, villuvakt er ekki fyrsta vöktunin á
 * aðalsíðunni, einhver síða appsins hleður enga villuvakt, eða logProblem síar á tæki.
 *
 * Keyrsla: node tools/audit-villuskra-sia.cjs
 * Static — þarf hvorki net né lykla.
 */
const fs = require('fs');
const path = require('path');

const rot = path.join(__dirname, '..');
const les = (p) => { try { return fs.readFileSync(path.join(rot, p), 'utf8'); } catch (_) { return ''; } };
const SKRA = 'js/patches/309-problem-registry.js';
const s = les(SKRA);

const villur = [];
if (!s) villur.push(SKRA + ': skráin fannst ekki — vörðurinn getur ekki dæmt');
if (/addEventListener\(\s*['"](error|unhandledrejection)['"]/.test(s)) {
  villur.push(SKRA + ': grípur window-villur — /js/villuvakt.js gerir það, svo hver villa yrði skráð tvisvar.');
}
if (s && /userAgent/.test((s.match(/function logProblem\([\s\S]*?\n  }\n/) || [''])[0])) {
  villur.push(SKRA + ': logProblem síar á user-agent — sía á tæki hendir viðskiptaatvikum.');
}

const index = les('index.html');
const iVakt = index.indexOf('src="/js/villuvakt.js');
const i309 = index.indexOf('src="/js/patches/309-problem-registry.js');
if (iVakt < 0) villur.push('index.html hleður ekki /js/villuvakt.js');
else if (i309 >= 0 && iVakt > i309) villur.push('index.html: villuvakt.js verður að standa á undan 309');

const sidur = fs.readdirSync(rot).filter((f) => /\.html$/.test(f) && !f.startsWith('_') && les(f).includes('<head'));
const APP = ['index.html', 'kunnaskra.html', 'postsvorun.html', 'hreyfingaryfirlit.html', 'innskraning.html', '404.html'];
APP.filter((f) => sidur.includes(f) && !/src="\/js\/villuvakt\.js/.test(les(f)))
  .forEach((f) => villur.push(f + ': engin villuvöktun'));

if (!villur.length) {
  console.log('✅ GRÆNT villuskrá: villuvakt ein um ómeðhöndlaðar villur, logProblem óháð tæki, ' + APP.length + ' síður vaktaðar.');
  process.exit(0);
}
villur.forEach((v) => console.log('  ❌ ' + v));
console.log('\nRED: ' + villur.length + ' atriði í villuskráningunni.');
process.exit(1);
