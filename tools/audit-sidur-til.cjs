#!/usr/bin/env node
/**
 * VÖRÐUR: VÍSUN Á SÍÐU SEM ER EKKI TIL · LEITIN LES SÍÐUSKRÁNA
 *
 * 24.12.2026: takkinn „Sjá reikning" eftir sölu kallaði App.switchView('reikningar'). Sú síða er ekki til, grunnurinn slekkur
 * á öllum síðum áður en hann leitar, og skjárinn varð auður. Sama mynstur: switchView('bokhald-yfirlit') í 120 og hlekkurinn
 * #krofuyfirlit í þjónustusögunni (það er slóð Brunahólfs). Ekkert féll, því streng vantar engin þýðandi.
 *
 * Þekkt síða = einhver vakandi skrá SMÍÐAR `view-<nafn>`, eða nafnið er samheiti í 218, lykill í síðuskrá 261, hnappur í
 * stikunni, eða svæft borð (465). Les aðeins kóðann. AUDIT_ROT=<mappa> keyrir hann á öðru vinnutré.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const rot = process.env.AUDIT_ROT || path.join(__dirname, '..');
const les = (p) => { try { return fs.readFileSync(path.join(rot, p), 'utf8').replace(/\r/g, ''); } catch (_) { return ''; } };

const index = les('index.html').replace(/<!--[\s\S]*?-->/g, '');
const skrar = [...new Set([...index.matchAll(/src="\/?(js\/[^"?]+\.js)/g)].map((m) => m[1]))];
const efni = skrar.map((f) => [f, les(f)]).concat([['index.html', index]]);
const thekkt = new Set();
const baeta = (texti, re) => { for (const m of texti.matchAll(re)) thekkt.add(m[1]); };
for (const [, t] of efni) {
  // Aðeins þar sem síðan er SMÍÐUÐ. getElementById('view-x') telst ekki með: 92 leitar að view-bokhald-yfirlit sem er hvergi til,
  // og sú uppfletting faldi villuna í 120 fyrir fyrstu gerð þessa varðar.
  baeta(t, /\bid=\\?["']view-([a-z0-9-]+)/g);
  baeta(t, /\.id\s*=\s*["']view-([a-z0-9-]+)["']/g);
  baeta(t, /\b(?:VIEW_ID|VIEW)\s*=\s*["']view-([a-z0-9-]+)["']/g);
  baeta(t, /data-view=\\?["']([a-z0-9-]+)/g);
  baeta(t, /dataset\.view\s*=\s*["']([a-z0-9-]+)/g);
  baeta(t, /\bNAV_KEY\s*=\s*["']([a-z0-9-]+)/g);
}
const ur = (f, a, b) => { const t = les(f), i = t.indexOf(a); return i < 0 ? '' : t.slice(i, t.indexOf(b, i)); };
baeta(ur('js/patches/218-url-routing.js', 'var ALIAS = {', '\n  };'), /(?:^|[\s,{])'?([a-z0-9-]+)'?\s*:\s*'/g);
baeta(ur('js/patches/465-djupdvali.js', 'var SVEFN = {', '};'), /'([a-z0-9-]+)'\s*:/g);
const skra261 = [...ur('js/patches/261-app-profiles.js', 'var PAGES = [', '\n  ];').matchAll(/\{ k: '([a-z0-9-]+)'/g)].map((m) => m[1]);
skra261.forEach((k) => thekkt.add(k));

const villur = [];
if (skrar.length < 200 || thekkt.size < 60 || skra261.length < 40) villur.push('mælitækið fann of lítið (' + skrar.length + ' skrár, ' + thekkt.size + ' síður, ' + skra261.length + ' í síðuskrá) — sniðið breyttist?');
let visanir = 0;
for (const [f, t] of efni) t.split('\n').forEach((lina, i) => {
  if (/^\s*(\/\/|\*|\/\*)/.test(lina)) return;
  for (const re of [/\bswitchView\(\s*["']([a-z0-9-]+)["']/g, /href=\\?["']#([a-z][a-z0-9-]{2,})\\?["']/g, /location\.hash\s*=\s*["']#([a-z][a-z0-9-]{2,})["']/g])
    for (const m of lina.matchAll(re)) { visanir++; if (!thekkt.has(m[1])) villur.push(f + ':' + (i + 1) + ' vísar á „' + m[1] + '" — engin slík síða er til'); }
});
if (!/AppProfiles[\s\S]{0,200}allPages/.test(les('js/patches/56-global-search.js'))) villur.push('56-global-search.js les ekki síðuskrána (AppProfiles.allPages) — síður sem eru aðeins í öppunum finnast þá ekki í leitinni');

if (villur.length) { console.log('RED: ' + villur.length + ' — ' + villur.join('\n     ')); process.exitCode = 1; }
else console.log('GREEN: ' + visanir + ' vísanir á síður, allar til (' + thekkt.size + ' þekkt heiti); leitin les síðuskrána');
