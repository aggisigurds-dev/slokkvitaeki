#!/usr/bin/env node
/* Regression net — rekstrarfélög identity is kennitala + stadur_nr (2026-08-25).
 *
 * Agnar: use the numbering system WITH the kennitala. stadur_nr alone is
 * not unique (Plaza nr. 2 at Center Hótel ≠ Máni nr. 2 at Heimaleiga).
 *
 * Proves:
 *   (1) SOURCE: payday-push selects stadur_nr and only writes
 *       "kt nr. N" when _siteTrusted; Vegna (nr. N) sits behind _siteOk.
 *       POS does not .limit(1) a kt onto the first hotel. 114 prefetch
 *       keeps stadur_nr. 175 companyForBld may match kt+nr, never hits[0].
 *   (2) DATA: Center Hótel numbers 1–11 are unique on that kt; Heimaleiga
 *       also has an nr. 2 on a different kt.
 *   (3) SOURCE (30.12.2026): Bílstjóri 444 velur staðinn af spjaldinu (219 data-bs-stadur = fyrirtaeki.id), aldrei
 *       fyrsta félagið sem ber kennitöluna — annars lenda „Síðast farið“ og „Í vinnslu“ á systurstað.
 *   (4) DATA (30.12.2026), öll taflan: enginn lifandi staður með kennitölu er án staðarnúmers og ekkert par
 *       (kennitala, númer) er tvítekið. Númerið eitt er aldrei lykill; staðir án kennitölu eru ekki taldir hér.
 *
 * Tómt svar er ÓMÆLT, ekki niðurstaða: án innskráningar skilar RLS engri röð (sjá docs/MAELINGAR.md).
 * Keyrsla: node --require ./tools/_sb-preload.cjs tools/audit-stadur-nr.cjs   (audit-all gerir þetta sjálft)
 *
 * Read-only, publishable key.
 */
const fs = require('fs');
const path = require('path');

const SUPA = 'https://osfdzskyvisifcwyjkuk.supabase.co';
const KEY  = 'sb_publishable_YVpznM5EK01qOdevQwOcIg_rMjTkT7f';

function fail(msg) {
  console.log('RED: ' + msg);
  process.exit(1);
}

const push = fs.readFileSync(path.join(__dirname, '..', 'netlify/functions/payday-push.cjs'), 'utf8');
const pos = fs.readFileSync(path.join(__dirname, '..', 'js/pos.js'), 'utf8');
const ups = fs.readFileSync(path.join(__dirname, '..', 'js/patches/114-unified-pos-search.js'), 'utf8');
const rf = fs.readFileSync(path.join(__dirname, '..', 'js/patches/175-rekstrarfelog.js'), 'utf8');
const ed = fs.readFileSync(path.join(__dirname, '..', 'js/patches/14-companies-openedit.js'), 'utf8');

if (!/stadur_nr/.test(push)) fail('payday-push no longer mentions stadur_nr.');
if (!/bokunarnumer,stadur_nr/.test(push) && !/bokunarnumer,stadur_nr/.test(push.replace(/\s/g, ''))) {
  if (!/skyrsla_med_krofu,bokunarnumer,stadur_nr/.test(push)) {
    fail('fetchFyrirtaeki dropped stadur_nr from the select.');
  }
}
if (!/_siteTrusted && site\.stadur_nr/.test(push)) {
  fail('accountingCost nr. is not gated on _siteTrusted — Plaza nr.2 could leak onto Máni.');
}
if (!/_ktDash \+ ' nr\. '/.test(push) && !/_ktDash \+ " nr. "/.test(push)) {
  fail('accountingCost is not "kennitala nr. N".');
}
if (!/_nrBit = \(_siteOk && _site\.stadur_nr/.test(push)) {
  fail('Vegna (nr. N) is not gated on _siteOk.');
}

const attachChunk = pos.slice(pos.indexOf('UttektInvoicePdf.saveForSale'), pos.indexOf('UttektInvoicePdf.saveForSale') + 1800);
if (!attachChunk || attachChunk.length < 100) fail('invoice auto-save chunk not found.');
if (/\.limit\(1\)\.maybeSingle\(\)/.test(attachChunk)) {
  fail('POS still .limit(1).maybeSingle() on kt when attaching an invoice — would hit the first Center hotel.');
}
if (!/_rows\.length === 1/.test(attachChunk)) {
  fail('invoice attach no longer requires a unique-kt match when co_id is missing.');
}

// 2026-09-09: auto-link block var endurskrifað í kanónísku leiðina (customers_base
// + fyrirtaeki). Reglan stendur óbreytt: POS setur solur.customer_id AÐEINS þegar
// nákvæmlega eitt fyrirtæki ber kt-ina; fjölstaða (rekstrarfélag) fær
// customer_base_id (entity) en ALDREI giskaðan customer_id á fyrsta hótelið.
// 2026-09-10: sneiðin er AFMÖRKUÐ AF BLOKKINNI (athugasemd -> catch), ekki föstum
// 3700 stöfum. Netvörður bætti logProblem-vír inn í blokkina (~570 stafir) og
// if(custId!=null)_u.customer_id lenti utan gluggans -> falskt RAUTT, þótt hegðunin
// væri óbreytt. Blokkarmörk eru strangari: missa ekki mynstur sem færist innan
// blokkarinnar og lesa ekki óskyldan kóða fyrir utan hana.
const _alA = pos.indexOf('Auto-stofna kúnna fyrir nýja kennitölu');
const _alB = _alA >= 0 ? pos.indexOf("'[POS] Auto-create customer:'", _alA) : -1;
if (_alA >= 0 && _alB < 0) fail('POS auto-create block end marker ("[POS] Auto-create customer:") not found after the anchor.');
const autoLink = (_alA >= 0 && _alB > _alA) ? pos.slice(_alA, _alB) : '';
if (!autoLink || autoLink.length < 200) {
  fail('POS auto-create block not found (anchor "Auto-stofna kúnna fyrir nýja kennitölu").');
}
if (/from\('fyrirtaeki'\)[\s\S]{0,280}\.limit\(1\)\.maybeSingle\(\)/.test(autoLink)) {
  fail('POS auto-link still .limit(1).maybeSingle() a shared kt onto solur.customer_id.');
}
if (!/fyRows\.length===1/.test(autoLink) && !/fyRows.length === 1/.test(autoLink)) {
  fail('POS auto-link no longer sets customer_id only for a unique (length===1) kt.');
}
if (!/else if\(fyRows\.length>1\)/.test(autoLink) && !/else if \(fyRows\.length > 1\)/.test(autoLink)) {
  fail('POS auto-link lost the multi-site branch — a rekstrarfélag kt must set base_id only.');
}
if (!/if\(custId!=null\)_u\.customer_id/.test(autoLink) && !/if \(custId != null\) _u\.customer_id/.test(autoLink)) {
  fail('POS auto-link no longer writes customer_id conditionally on a resolved unique id — could guess a site.');
}

if (!/pickBest/.test(pos) || !/arr\.length === 1/.test(pos.slice(pos.indexOf('function pickBest'), pos.indexOf('function pickBest') + 900))) {
  fail('lookupKt pickBest still guesses arr[0] on a multi-site kt.');
}

// 24.12.2026: súlurnar fóru í fastann LEITARSULUR (34ed5ac6, 16.12.) sem stendur FRAMAN við from('fyrirtaeki'), og vörðurinn
// las aðeins textann á eftir. Nú er select-ið í forsókninni (leitarListi) lesið og sé þar fasti er gildið hans sótt.
const forsokn = (ups.match(/from\('fyrirtaeki'\)\s*\.select\(([^)]*)\)/) || [])[1] || '';
const fasti = /^[A-Za-z_$][\w$]*$/.test(forsokn.trim())
  ? (ups.match(new RegExp('const ' + forsokn.trim() + '\\s*=\\s*([^;]+);')) || [])[1] || '' : forsokn;
if (!/stadur_nr/.test(fasti)) {
  fail('114 prefetch select dropped stadur_nr — Companies.list overwrite would strip site numbers.');
}
if (!/nr\. /.test(ups)) fail('114 search results no longer show nr.');

if (/if\s*\(hits\.length\s*>\s*1\)[\s\S]{0,400}return hits\[0\]/.test(rf)) {
  fail('175 companyForBld still returns hits[0] on ambiguous names.');
}
if (!/ktHits\.length > 1/.test(rf) || !/stadur_nr/.test(rf.slice(rf.indexOf('function companyForBld'), rf.indexOf('function companyForBld') + 2500))) {
  fail('175 companyForBld lost kt+stadur_nr matching.');
}
if (!/row\.stadur_nr = maxN \+ 1/.test(rf)) {
  fail('175 createServiceCompany no longer assigns the next stadur_nr for that kt.');
}
if (!/nf-stadur-nr/.test(ed) || !/stadur_nr:/.test(ed)) {
  fail('14 company editor no longer saves stadur_nr.');
}

// (3) 444 + 219: staðurinn er lesinn af spjaldinu, kennitalan er aðeins varaleið þegar EINN staður ber hana.
const bs = fs.readFileSync(path.join(__dirname, '..', 'js/patches/219-bilstjori.js'), 'utf8');
const hop = fs.readFileSync(path.join(__dirname, '..', 'js/patches/444-bilstjori-taekjahopar.js'), 'utf8');
if (!/sheet\.dataset\.bsStadur = String\(c\.id\)/.test(bs)) {
  fail('219 no longer stamps fyrirtaeki.id on the driver sheet (data-bs-stadur) — 444 would fall back to kennitala.');
}
const felagFall = hop.slice(hop.indexOf('function felag()'), hop.indexOf('function ars(c)'));
if (felagFall.length < 60 || !/sheet\.dataset\.bsStadur/.test(felagFall) || /\.find\(/.test(felagFall)) {
  fail('444 felag() no longer reads the site id from the sheet, or picks the first company on a kennitala.');
}
const veljaFall = hop.slice(hop.indexOf('/* veljaFelag:byrjun */'), hop.indexOf('/* veljaFelag:endir */'));
if (!/hitt\.length === 1 \? hitt\[0\] : null/.test(veljaFall)) {
  fail('444 veljaFelag no longer requires a UNIQUE kennitala match — a multi-site kt could resolve to a sibling.');
}

async function pageAll(q) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const r = await fetch(`${SUPA}/rest/v1/${q}`, {
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, Range: `${from}-${from + 999}` }
    });
    const b = await r.json();
    if (!Array.isArray(b) || !b.length) break;
    out.push(...b);
    if (b.length < 1000) break;
  }
  return out;
}

(async () => {
  const center = await pageAll('fyrirtaeki?kennitala=eq.450905-1430&deleted_at=is.null&select=id,nafn,stadur_nr');
  const heim = await pageAll('fyrirtaeki?kennitala=eq.510117-0690&deleted_at=is.null&select=id,nafn,stadur_nr');
  if (!center.length && !heim.length) {
    fail('ÓMÆLT — fyrirtaeki skilaði engri röð. Það er tómt svar (líklega engin innskráning: RLS), ekki sönnun um sameiningu. ' +
      'Keyrðu með --require ./tools/_sb-preload.cjs eða um audit-all.');
  }
  if (center.length < 8) fail('Center Hótel sites merged or missing.');
  const nums = center.map(c => String(c.stadur_nr)).filter(n => n && n !== 'null');
  const uniq = new Set(nums);
  if (nums.length < 8) fail('Center Hótel sites missing stadur_nr.');
  if (uniq.size !== nums.length) fail('Center Hótel stadur_nr is not unique on that kennitala.');
  const centerHas2 = center.some(c => String(c.stadur_nr) === '2');
  const heimHas2 = heim.some(c => String(c.stadur_nr) === '2');
  if (centerHas2 && heimHas2) {
    /* expected: nr. 2 exists on two kts — proves nr alone is not a key */
  } else if (!centerHas2) {
    fail('Center Hótel lost nr. 2 (Plaza).');
  }
  // (4) Öll taflan. Eyddar raðir eru með í tvítakaleitinni (einkvæma vísitalan nær yfir þær og númer er aldrei endurnýtt).
  const allir = await pageAll('fyrirtaeki?select=id,kennitala,stadur_nr,deleted_at&order=id.asc');
  if (allir.length < 500) fail('ÓMÆLT — fyrirtaeki skilaði ' + allir.length + ' röðum (átti von á yfir 1.000). Tómt eða hálft svar er ekki niðurstaða.');
  const d10 = (x) => String(x == null ? '' : x).replace(/\D/g, '');
  const anNr = allir.filter((r) => !r.deleted_at && d10(r.kennitala).length === 10 && (r.stadur_nr == null || String(r.stadur_nr).trim() === ''));
  if (anNr.length) {
    fail(anNr.length + ' lifandi staðir með kennitölu eru án staðarnúmers (fyrirtaeki.id: ' + anNr.slice(0, 15).map((r) => r.id).join(', ') +
      (anNr.length > 15 ? ' …' : '') + '). Kveikjan trg_stadur_nr_sjalfvirkt á að númera þá; aldrei endurnúmera aðra.');
  }
  const sed = new Map(); const tvitok = [];
  for (const r of allir) {
    const k = d10(r.kennitala);
    if (k.length !== 10 || r.stadur_nr == null) continue;
    const lykill = k + '|' + r.stadur_nr;
    if (sed.has(lykill)) tvitok.push(sed.get(lykill) + '+' + r.id); else sed.set(lykill, r.id);
  }
  if (tvitok.length) fail(tvitok.length + ' pör bera sömu kennitölu OG sama staðarnúmer (fyrirtaeki.id: ' + tvitok.slice(0, 10).join(', ') + ').');
  const lifandiMedKt = allir.filter((r) => !r.deleted_at && d10(r.kennitala).length === 10).length;
  console.log('GREEN: rekstrarfélög identity is kennitala + stadur_nr (Center ' + nums.length + ' unique nrs; nr. 2 exists on more than one kt; ' +
    lifandiMedKt + ' lifandi staðir með kennitölu bera allir númer, ' + sed.size + ' pör (kt, nr) einkvæm).');
})().catch(e => fail(e.message || String(e)));
