#!/usr/bin/env node
'use strict';
/* „BREYTA REIKNINGI" (580, 17.12.2026) — röðin sem afturkallar, kreditfærir og klárar má ALDREI missa þessar varnir
 *
 * Agnar: „… þegar staðfest, þá komi ný skýrsla, reikningur sem yfirskrifar hið fyrra, afturkallar úr payday ef þarf, og sé tilbúið í
 * kröfuyfirliti strax." Ein staðfesting keyrir: klára nýjan → afturkalla gamla í Payday → kreditfæra → skýrsla → lestur til baka.
 * Hún snertir peninga og kröfur í heimabanka kúnna, svo þetta er EKKI háð því að einhver muni eftir því:
 *
 *  1. Eina Payday-aðgerðin í 580 er `cancel` — aldrei send/push/credit. Kerfið sendir ekkert.
 *  2. AFTURKÖLLUN Á UNDAN KREDITFÆRSLU (kredit á lifandi kröfu má aldrei verða til).
 *  3. FAIL-CLOSED: hindranir fyrir Payday-drög (DRAFT), GREITT, óþekkta stöðu og hlutakredit eru til.
 *  4. 580 skrifar ekkert beint í grunninn (aðeins 26 og payday-push gera það); lestur til baka á undan „búið".
 *  5. 26 flytur út `kreditFullt` sem kallar á SAMA createCreditNote og kreditglugginn.
 *  6. 142: „✔ Staðfesta breytingu" forskoðar ÁÐUR en nokkuð er klárað, spyr, og sendir ekki 'sale-edited' (580 gerir það); ný skýrsla
 *     án spurningar AÐEINS á staðfestingarleiðinni (`stadfesta`), aldrei á „Vista drög".
 *  7. 166 „Breyta" fer í BreytaReikningi.opna og 580 er hlaðið í index.html.
 * Keyrsla: node tools/audit-breyta-reikningi.cjs — static, ekkert net.
 */
const fs = require('fs');
const path = require('path');
const { anAthugasemdaJs } = require('./_athugasemdir.cjs');
const rot = path.join(__dirname, '..');
const les = (p, hrá) => { try { const t = fs.readFileSync(path.join(rot, p), 'utf8'); return hrá ? t : anAthugasemdaJs(t); } catch (_) { return ''; } };
const villur = [];
const krefst = (skilyrdi, texti) => { if (!skilyrdi) villur.push(texti); };

const b = les('js/patches/580-breyta-reikningi.js');
krefst(b.length > 1000, '580-breyta-reikningi.js vantar');
const adgerdir = [...b.matchAll(/action:\s*'([a-z_]+)'/g)].map((m) => m[1]);
krefst(adgerdir.length > 0 && adgerdir.every((a) => a === 'cancel'), '580 notar Payday-aðgerð annað en cancel: ' + [...new Set(adgerdir)].join(','));
const keyraKodi = b.slice(b.indexOf('async function keyra('), b.indexOf('function framvindugluggi'));
const iCancel = keyraKodi.indexOf("action: 'cancel'"), iKredit = keyraKodi.indexOf('await kf(st.gamall');
krefst(iCancel > 0 && iKredit > 0 && iCancel < iKredit, '580: afturköllun í Payday verður að koma Á UNDAN kreditfærslu');
krefst(/'DRAFT'[\s\S]{0,120}blockers\.push/.test(b) && /'PAID'[\s\S]{0,120}blockers\.push/.test(b) && /óþekkt/.test(b) && /kf\.hluta/.test(b), '580: hindranir fyrir DRAFT / PAID / óþekkta stöðu / hlutakredit vantar (fail-closed)');
krefst(!/from\([^)]*\)[\s\S]{0,40}\.(update|insert|delete|upsert)\(/.test(b), '580 skrifar beint í grunninn');
krefst(/Lestur til baka stemmir ekki/.test(b) && /fram\('lesa', 'ok'/.test(b), '580: lestur til baka vantar');
krefst(/if \(!svar\.ok\) return stoppa\('afturkalla'/.test(b) && /return stoppa\('afturkalla'[^;]*EKKI gerð/.test(b), '580: bili afturköllun má kreditfærslan ekki fylgja');

const k26 = les('js/patches/26-credit-invoice.js');
krefst(/window\.CreditInvoice\s*=\s*\{[^}]*kreditFullt/.test(k26), '26: kreditFullt ekki flutt út');
krefst(/async function kreditFullt[\s\S]{0,1200}createCreditNote\(/.test(k26), '26: kreditFullt notar ekki sama createCreditNote og glugginn');

const k142 = les('js/patches/142-sale-editor.js');
const sf = k142.slice(k142.indexOf('async function stadfestaBreytingu'), k142.indexOf('function renderFooter'));
krefst(sf.indexOf('BR.forskoda(') > 0 && sf.indexOf('BR.forskoda(') < sf.indexOf('commit({') && sf.indexOf('Confirm.show') < sf.indexOf('commit({') && sf.indexOf('commit({') < sf.indexOf('BR.keyraMedGlugga('),
  '142: Staðfesta breytingu verður að forskoða → spyrja → klára → keyra röðina, í þessari röð');
krefst(/if \(!breyting\) \{ try \{ document\.dispatchEvent\(new CustomEvent\('sale-edited'/.test(k142), '142: staðfestingarleiðin má ekki senda sale-edited (580 sendir hann eftir röðina)');
krefst(/const _hamur = !!\(stadfesta && _sale && breytingaHamur\(_sale\)\)/.test(k142), '142: sjálfvirk skýrsla án spurningar má aðeins gilda á staðfestingarleiðinni');
krefst(/commit\(\{ finalize: false, stadfesta: isUnsentFinal\(_sale\)/.test(k142), '142: „Vista drög" má ekki bera stadfesta');

// 30.12.2026 — breytt innan gluggans: forskoða → spyrja → læsa → endurlesa → insert → commit → röðin.
const ig = k142.slice(k142.indexOf('async function bakfaeraOgGeraNyjan'));
const rod = ['BR.forskodaNyjan(', "okText: 'Bakfæra og gera nýjan'", 'kort.inert = true', 'til2 = await leidrettingSemErTil(', '.insert(rod)', 'commit({', 'BR.keyraMedGlugga(nyId)'].map((x) => ig.indexOf(x));
krefst(rod.every((x, i) => x > 0 && (!i || x > rod[i - 1])), '142: bakfæra og gera nýjan verður að forskoða → spyrja → læsa → endurlesa → skrifa → keyra, í þessari röð');
krefst(/adrar \|\| \[\]/.test(b) && /onnur\) blockers\.push/.test(b), '580: önnur kláruð leiðrétting á sama reikningi verður að stöðva röðina');

krefst(/opts && opts\.anSpurningar/.test(les('js/patches/516-skyrsla-solu.js')), '516: anSpurningar vantar');
krefst(/BreytaReikningi\.opna\(num\)/.test(les('js/patches/166-krofu-yfirlit.js')), '166: „Breyta" kallar ekki á BreytaReikningi.opna');
krefst(/patches\/580-breyta-reikningi\.js/.test(les('index.html', true)), 'index.html hleður ekki 580');

if (villur.length) { console.log('❌ RAUTT breyta-reikningi (' + villur.length + '):'); villur.forEach((v) => console.log('   • ' + v)); process.exit(1); }
console.log('✅ GRÆNT breyta-reikningi: aðeins cancel í Payday og á undan kreditfærslu · fail-closed hindranir · lestur til baka · engin bein skrif · ný skýrsla án spurningar aðeins á staðfestingarleiðinni');
