#!/usr/bin/env node
'use strict';
/* SLÖKKVIKERFISREIKNINGUR — kyrrstæður vörður (05.10.2026).
 *
 * Af hverju: Agnar (Hótel Varmaland): „getum ekki útbúið reikninginn, bara skýrsluna … láta þetta virka svipað og
 * ársskoðun … fari svo í kröfuyfirlit með skýrslunni og sendir hana með". 386 stofnar nú sölu með source
 * 'slokkvikerfi'. Sá staður á líka slökkvitækja-úttektarskýrslu sama árs, svo fjórar línur verða að halda:
 *   (1) payday-push festir skýrslu AÐEINS á 'uttekt' og 'slokkvikerfi', og slökkvikerfissala fær AÐEINS
 *       slökkvikerfisskýrslu (findSlokkvikerfiPdf: engin fyrirtækjaviðhengi, engin slóð frá vafranum).
 *   (2) 166 resolveSkyrsla velur aðeins doc_type 'slokkvikerfi' fyrir slíka sölu og sleppir viðhengjunum.
 *   (3) 187/190 telja slökkvikerfisreikning EKKI sem slökkvitækjaúttekt (falskt grænt á árinu).
 *   (4) 386 tekur skoðunina (reikningur_at, skilyrt á updated_at) ÁÐUR en salan verður til, losar takið og
 *       skráir vanda (logProblem) ef salan vistast ekki — tvær vélar geta ekki gert tvo reikninga.
 * Gagnagrunnshliðin (vidskiptategund + sjálfvirk pörun) er í sql/slokkvikerfi_reikningur.sql.
 */
const fs = require('fs');
const path = require('path');
const rot = path.join(__dirname, '..');
const lesa = (p) => fs.readFileSync(path.join(rot, p), 'utf8');
const brot = [];
// fall frá skilgreiningu að lokasviga á SAMA inndrætti (efsta stig í .cjs, tvö bil inni í IIFE-patch)
const fall = (src, nafn) => {
  const m = src.match(new RegExp('\\n( *)(?:async\\s+)?function ' + nafn + '\\('));
  if (!m) return null;
  const upph = m.index + 1, endir = src.indexOf('\n' + m[1] + '}', upph);
  return endir < 0 ? null : src.slice(upph, endir + m[1].length + 2);
};

// (1) payday-push
const pp = lesa('netlify/functions/payday-push.cjs');
// 20.10.2026: gáttin hleypir líka 'vinnublad' í gegn (SARA-drög = úttektarreikningur) og vörðurinn KREFST þess núna — annars kæmi „skýrslu vantar á vinnublaðskröfur“ aftur án þess að nokkuð yrði rautt.
// 05.10.2026: gáttin hleypir líka 'brunakerfi' í gegn — sá fær AÐEINS findBrunakerfiPdf (skýrslan úr sínu kerfi)
// 03.12.2026: sala úr vinnuformi þjónustukerfis (546: úðakerfi, stigleiðsla) fer líka í gegn — en AÐEINS um kerfisSala() (kóði virks kerfis
// + lykill í krafa_note) og fær AÐEINS skýrslu síns kerfis (findKerfisPdf). Búðarsala ('pos') má aldrei komast þá leið.
if (!/if \(sale\.source !== 'uttekt' && sale\.source !== 'slokkvikerfi' && sale\.source !== 'brunakerfi' && sale\.source !== 'vinnublad' && !_kerfisSala\) \{\s*attachSkipReason/.test(pp)) brot.push('payday-push: skýrslugáttin hleypir öðru en uttekt/slokkvikerfi/brunakerfi/vinnublad/kerfissölu í gegn (eða finnst ekki)');
if (!/_kerfisSala = await kerfisSala\(sale\)/.test(pp) || !/attachment = _kerfisSala\s*\?\s*await findKerfisPdf\(sale, _kerfisSala\)\s*:\s*sale\.source === 'slokkvikerfi'/.test(pp)) brot.push('payday-push: kerfissala sækir ekki skýrslu um sitt eigið fall (kerfisSala → findKerfisPdf)');
{
  const ks = fall(pp, 'kerfisSala'), fk = fall(pp, 'findKerfisPdf');
  const ekki = (pp.match(/const EKKI_KERFISSALA = new Set\(\[([^\]]*)\]\)/) || [])[1] || '';
  for (const s of ['uttekt', 'vinnublad', 'slokkvikerfi', 'brunakerfi', 'pos', 'sala', 'bud', 'sott']) if (ekki.indexOf("'" + s + "'") < 0) brot.push("payday-push: EKKI_KERFISSALA sleppir '" + s + "' — sú sala gæti fengið skýrslu sem kerfissala");
  if (!ks) brot.push('payday-push: kerfisSala finnst ekki');
  else {
    if (!/EKKI_KERFISSALA\.has\(src\)\) return null/.test(ks)) brot.push('payday-push: kerfisSala hafnar ekki eldri leiðum og búðarsölu (EKKI_KERFISSALA)');
    if (!/const lyk = \(m && m\[1\]\.toLowerCase\(\) === src\) \? m\[2\]\.trim\(\) : '';\s*if \(!lyk && !KERFIS_SKRAARNOFN\[src\]\) return null;/.test(ks)) brot.push('payday-push: kerfisSala krefst ekki lykilsins [kóði:tímabil] með SAMA kóða og source (nema fyrir þekktu kerfin tvö, eins og 166)');
    if (!/rest\/v1\/kerfi\?kodi=eq\.\$\{encodeURIComponent\(src\)\}&virkt=is\.true/.test(ks)) brot.push('payday-push: kerfisSala staðfestir ekki að source sé kóði VIRKS kerfis í töflunni kerfi');
  }
  if (!fk) brot.push('payday-push: findKerfisPdf finnst ekki');
  else {
    if (/company_attachments|fetchAppSettings|report_storage_path|explicit/i.test(fk)) brot.push('payday-push: findKerfisPdf les fyrirtækjaviðhengi eða slóð frá vafranum — þar eru slökkvitækjaskýrslur');
    if (!/fyrirtaeki_id=eq\.\$\{encodeURIComponent\(sale\.customer_id\)\}&doc_type=eq\.\$\{encodeURIComponent\(ks\.kodi\)\}/.test(fk)) brot.push('payday-push: findKerfisPdf síar ekki á stað sölunnar og doc_type kerfisins');
    if (!/String\(x\.k \|\| ''\) === ks\.k/.test(fk)) brot.push('payday-push: findKerfisPdf velur ekki skýrslu eftir tímabilslykli sölunnar');
    if (!/sama\.length === 1 && \(!ks\.k \|\| !sama\[0\]\.k\) \? sama\[0\] : null/.test(fk)) brot.push('payday-push: varaleið findKerfisPdf er ekki bundin við EINA skýrslu ársins án lykils — skýrsla annars tímabils gæti farið með');
    if (/\|\|\s*d\[0\]/.test(fk)) brot.push('payday-push: findKerfisPdf grípur „nýjustu" skýrslu kerfisins án lykils (|| d[0])');
  }
  if (!/\n    if \(!attachment && _kerfisSala && _kerfisNidurhalVilla\) \{\s*return json\(409, \{\s*gate: 'skyrsla_nidurhal', villa: _kerfisNidurhalVilla/.test(pp)) brot.push('payday-push: kerfisskýrsla sem fannst en náðist ekki úr geymslu stöðvar ekki sendinguna');
  if (!/if \(attachReport\) \{ try \{ _kerfisSala = await kerfisSala\(sale\); \} catch \(_\) \{ _kerfisSala = null; \} \}/.test(pp)) brot.push('payday-push: kast úr kerfisSala er ekki gripið — uppflettivilla felldi þá sendingu sem áður fór');
}
// 17.11.2026: úttektar-/vinnublaðssala fer um skyrslaFyrirSolu (ein heimild, _skyrsla-solu.cjs) — slóð úr vafranum er ekki notuð.
if (!/sale\.source === 'slokkvikerfi'\s*\?\s*await findSlokkvikerfiPdf\(sale\)\s*:\s*sale\.source === 'brunakerfi'\s*\?\s*await findBrunakerfiPdf\(sale\)\s*:[\s\S]{0,600}?_skVal = await skyrslaFyrirSolu\(sale, site, customer,/.test(pp)) brot.push('payday-push: slökkvikerfis-/brunakerfissala sækir ekki skýrslu um sitt eigið fall (findSlokkvikerfiPdf / findBrunakerfiPdf)');
// 24.12.2026: varaleiðin (staður + ár, og ár nýju sölunnar við leiðréttingu yfir áramót) er eitt fall fyrir bæði kerfin; tegundin er færibreyta.
const fka = fall(pp, 'kerfisskyrslaArsins');
if (!fka || !/doc_type=eq\.\$\{teg\}&/.test(fka) || /doc_type=in|company_attachments|fetchAppSettings|report_storage_path/.test(fka)) brot.push('payday-push: kerfisskyrslaArsins síar ekki á tegund kerfisins — brunakerfis-/slökkvikerfissala getur fengið skýrslu úr öðru kerfi');
const fbk = fall(pp, 'findBrunakerfiPdf');
if (!fbk) brot.push('payday-push: findBrunakerfiPdf finnst ekki');
else {
  if (/company_attachments|fetchAppSettings|report_storage_path|explicit/i.test(fbk)) brot.push('payday-push: findBrunakerfiPdf les fyrirtækjaviðhengi eða slóð frá vafranum — þar eru slökkvitækjaskýrslur');
  if ((fbk.match(/doc_type=eq\.brunakerfi/g) || []).length < 1 || !/kerfisskyrslaArsins\(sale, 'brunakerfi', sok\)/.test(fbk) || /kerfisskyrslaArsins\(sale, '(?!brunakerfi')/.test(fbk)) brot.push('payday-push: findBrunakerfiPdf síar ekki báðar leitir á doc_type=brunakerfi');
  if (!/brunakerfi_skyrslur\?data->verd->>sale_id=eq\./.test(fbk)) brot.push('payday-push: findBrunakerfiPdf fer ekki fyrst um tengingu úttektarinnar (sale_id → doc_id)');
}
const fsk = fall(pp, 'findSlokkvikerfiPdf');
if (!fsk) brot.push('payday-push: findSlokkvikerfiPdf finnst ekki');
else {
  if (/company_attachments|fetchAppSettings|report_storage_path|explicit/i.test(fsk)) brot.push('payday-push: findSlokkvikerfiPdf les fyrirtækjaviðhengi eða slóð frá vafranum — þar eru slökkvitækjaskýrslur');
  if ((fsk.match(/doc_type=eq\.slokkvikerfi/g) || []).length < 1 || !/kerfisskyrslaArsins\(sale, 'slokkvikerfi', sok\)/.test(fsk) || /kerfisskyrslaArsins\(sale, '(?!slokkvikerfi')/.test(fsk)) brot.push('payday-push: findSlokkvikerfiPdf síar ekki báðar leitir á doc_type=slokkvikerfi');
  if (!/slokkvikerfi_skodanir\?sala_id=eq\./.test(fsk)) brot.push('payday-push: findSlokkvikerfiPdf fer ekki fyrst um tengingu skoðunarinnar (sala_id → doc_id)');
}

// (2) 166
const ky = lesa('js/patches/166-krofu-yfirlit.js');
const rs = fall(ky, 'resolveSkyrsla');
if (!rs) brot.push('166: resolveSkyrsla finnst ekki');
else {
  // 05.10.2026: brunakerfissala (source 'brunakerfi') fékk sömu vörn — skilyrðið er nú `!slokkvikerfi && !brunakerfi`
  if (!/if \(!slokkvikerfi(?: && !brunakerfi)?\) try \{[\s\S]{0,200}CompanyAttachments/.test(rs)) brot.push('166: slökkvikerfissala getur fengið fyrirtækjaviðhengi (slökkvitækjaskýrslu)');
  // 24.12.2026: tegundin ræðst af sölunni (teg) og `gild` ber aðeins hana; allt val, líka tengda skýrslan, er úr `gild`.
  // Síulínan er fest út á enda og óflokkaði listinn (docs) má ekki sjást eftir hana (netvordur 24.12: `v.skjal || docs[0]` slapp annars).
  const SIA = /const teg = slokkvikerfi \? 'slokkvikerfi' : brunakerfi \? 'brunakerfi' : 'uttektarskyrsla';\s*const arsins = y => docs\.filter\(d => d\.doc_type === teg && String\(d\.year \|\| ''\) === y && \(d\.drive_file_id \|\| d\.storage_path\)\);/;
  const eftirSiu = rs.split(SIA)[1];
  if (!eftirSiu) brot.push('166: skýrsla er ekki síuð á kerfi sölunnar — slökkvikerfis-/brunakerfissala getur fengið skýrslu úr öðru kerfi');
  else {
    if (/\bdocs\b|docsBy(?:Co|Base)/.test(eftirSiu)) brot.push('166: skýrsla er valin úr óflokkuðum lista (docs) á eftir tegundarsíunni — varaleið getur gripið skýrslu úr öðru kerfi');
    if ((eftirSiu.match(/\bgild = /g) || []).length !== (eftirSiu.match(/\bgild = arsins\(yr\);/g) || []).length || !/let gild = arsins\(yr\);/.test(eftirSiu)) brot.push('166: gild er sett úr öðru en síaða listanum');
  }
  if (!/const beint = tengd != null && gild\.find\(/.test(rs) || !/veljaSkyrslu\(s, gild, /.test(rs)) brot.push('166: skýrslan er ekki valin úr skýrslum kerfisins (gild)');
  // Brunakerfisreikningur (R-001081/R-001082, 05.10.2026): aldrei slökkvitækjaskýrsla — hvorki viðhengi né úttektarskýrsla
  if (!/if \(!slokkvikerfi && !brunakerfi\) try \{[\s\S]{0,200}CompanyAttachments/.test(rs)) brot.push('166: brunakerfissala getur fengið fyrirtækjaviðhengi (slökkvitækjaskýrslu)');
  // 05.10.2026: ársskoðunar-/söluborðsreikningur fær aldrei skýrslu úr öðru kerfi (enginn `|| gild[0]`)
  if (/\|\|\s*gild\[0\]/.test(rs)) brot.push('166: annar reikningur getur gripið hvaða skýrslu sem er (|| gild[0]) — líka brunakerfis-/slökkvikerfisskýrslu');
}

// (2b) 05.10.2026 (netvordur) — „skýrslurnar haldast við reikningana úr sínu kerfi": nafnasían á viðhengjum, hólfareglan
//      í Pör-bandinu (253/311 — Senda-pakkinn er OUT-leið) og varpið source→tegund í gagnagrunninum
// 17.11.2026: valið er í kjarnanum (_skyrsla-solu.cjs velja) — hann verður að sía annað kerfi, og payday-push verður að nota hann.
{
  const kjarni = lesa('netlify/functions/_skyrsla-solu.cjs');
  const velja = fall(kjarni, 'velja') || '';
  if (!/!annadKerfi\(a\)/.test(velja)) brot.push('_skyrsla-solu: velja síar ekki brunakerfis-/slökkvikerfisnefnd viðhengi frá slökkvitækjaskýrslu');
  if (!/SS\.velja\(sale,/.test(fall(pp, 'skyrslaFyrirSolu') || '')) brot.push('payday-push: skyrslaFyrirSolu velur ekki skýrslu um kjarnann (SS.velja) — síunin gildir þá ekki');
}
for (const f of ['js/patches/253-sala-customer-history.js', 'js/patches/311-doc-pairs-band.js']) {
  const src = lesa(f);
  if (!/const passarHolfi = /.test(src) || (src.match(/passarHolfi\(key, /g) || []).length < 2) brot.push(f.split('/').pop() + ': Pör-bandið setur skjal úr pari í hólf án þess að athuga kerfi þess (passarHolfi)');
}
if (!/elsif new\.source = 'brunakerfi' then\s+new\.vidskiptategund := 'brunakerfi'/.test(lesa('sql/2026-10-05_vidskiptategund_brunakerfi.sql'))) brot.push('sql: set_vidskiptategund varpar brunakerfi ekki í brunakerfi');

// (3) 187 / 190
for (const f of ['js/patches/187-inservice-row-reports.js', 'js/patches/190-thjonustu-verkstaedi.js']) {
  const src = lesa(f), u = fall(src, 'isUttektInvoiceTeg');
  if (!u || !/t !== 'slokkvikerfi'/.test(u)) brot.push(path.basename(f) + ': isUttektInvoiceTeg telur slökkvikerfisreikning sem slökkvitækjaúttekt');
}
const s187 = lesa('js/patches/187-inservice-row-reports.js');
if (!/teg === 'bud' \|\| teg === 'brunakerfi' \|\| teg === 'slokkvikerfi'\) \{ if \(n\) skipNums\.add\(n\)/.test(s187)) brot.push('187: skipNums sleppir ekki slökkvikerfisreikningum');

// (4) 386
const sk = lesa('js/patches/386-slokkvikerfi-skyrsla.js');
const st = fall(sk, 'stofnaReikning');
if (!st) brot.push('386: stofnaReikning finnst ekki');
else {
  const iTak = st.indexOf("update({ reikningur_at: nu"), iIns = st.indexOf("from('solur').insert(");
  if (iTak < 0) brot.push('386: skoðunin er ekki tekin (reikningur_at) fyrir reikningsgerð');
  if (iTak > -1 && !/update\(\{ reikningur_at: nu, updated_by: notandi\(\) \}\)\.eq\('id', fersk\.id\)\.eq\('updated_at', fersk\.updated_at\)/.test(st)) brot.push('386: takið er ekki skilyrt á updated_at');
  if (iTak > -1 && iIns > -1 && iTak > iIns) brot.push('386: salan verður til ÁÐUR en skoðunin er tekin');
  if (!/source: 'slokkvikerfi'/.test(st) || !/greitt_med: 'reikningur'/.test(st)) brot.push("386: salan fær ekki source 'slokkvikerfi' / greitt_med 'reikningur'");
  if (/status:\s*'drog'/.test(st)) brot.push('386: salan er drög — Kröfu yfirlit sér hana ekki');
  if (!/update\(\{ reikningur_at: null \}\)/.test(st)) brot.push('386: takinu er ekki sleppt þegar salan vistast ekki');
  if (!/logProblem/.test(st)) brot.push('386: mistök í reikningsgerð eru ekki skráð (logProblem)');
}

// gagnagrunnshliðin á sér skrá
const sql = lesa('sql/slokkvikerfi_reikningur.sql');
if (!/new\.vidskiptategund := 'slokkvikerfi'/.test(sql) || !/v_teg in \('bud','slokkvikerfi'\)/.test(sql)) brot.push('sql/slokkvikerfi_reikningur.sql: tegundar- eða pörunarreglan vantar');

if (brot.length) { brot.forEach((b) => console.log('  ✗ ' + b)); console.log('RED: ' + brot.length + ' brot — slökkvikerfisreikningurinn getur borið ranga skýrslu eða tvítekist.'); process.exit(1); }
console.log('✅ GRÆNT slökkvikerfisreikningur: Payday festir aðeins slökkvikerfisskýrsluna · 166 velur hana eina · 187/190 telja hann ekki sem úttekt · 386 tekur skoðunina á undan sölunni og losar við villu');
