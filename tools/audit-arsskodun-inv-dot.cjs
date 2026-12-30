#!/usr/bin/env node
/* Regression net — Ársskoðun blue invoice-dot is per site (2026-08-25).
 *
 * 187 used to group customer_documents reikningur by customer_base_id →
 * kennitala digits, then OR that into hasInvYear. One Center Hótel invoice
 * painted a blue under-dot on all 11 hotels (Hlaðvarpinn / Þverholt 14 /
 * Þingholt Apartments had no own invoice and no report).
 *
 * Proves:
 *   (1) SOURCE: loadReik selects fyrirtaeki_id; hasReikYear keys byCo +
 *       unique-kt orphan only; reikMap[kt] leak is gone; isKlaradYear stays
 *       pairMap[coId]; fetchAll still pages customer_documents.
 *   (2) DATA: Hlaðvarpinn (1750) has no 2024–2026 site invoice while a
 *       sibling (Grandi 197) does — the leak would still be visible if the
 *       source keyed on kt. Sites are never merged.
 *
 * Read-only, publishable key.
 */
const fs = require('fs');
const path = require('path');

const SUPA = 'https://osfdzskyvisifcwyjkuk.supabase.co';
const KEY  = 'sb_publishable_YVpznM5EK01qOdevQwOcIg_rMjTkT7f';
const SRC = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '187-inservice-row-reports.js'), 'utf8');

function fail(msg) {
  console.log('RED: ' + msg);
  process.exit(1);
}

const loadStart = SRC.indexOf('async function loadReik');
const loadEnd = SRC.indexOf('async function loadFc', loadStart);
const loadReik = loadStart >= 0 ? SRC.slice(loadStart, loadEnd > 0 ? loadEnd : loadStart + 4000) : '';
if (!loadReik) fail('187 loadReik not found.');
if (!/fyrirtaeki_id/.test(loadReik)) {
  fail('187 loadReik no longer selects fyrirtaeki_id — invoice dots would key on kennitala again.');
}
if (!/byCo/.test(loadReik) || !/byKtOrphan/.test(loadReik)) {
  fail('187 loadReik lost byCo / byKtOrphan split — multi-site kts would share invoice years.');
}
if (!/fetchAll/.test(loadReik)) {
  fail('187 loadReik dropped fetchAll — customer_documents would truncate at 1000.');
}
if (!/vidskiptategund/.test(loadReik) || !/isUttektInvoiceTeg/.test(SRC)) {
  fail('187 loadReik no longer excludes búð/brunakerfi via vidskiptategund.');
}
if (!/bySolurCo/.test(loadReik)) {
  fail('187 loadReik lost bySolurCo — POS site invoices would not confirm inv-only.');
}

if (!/function hasReikYear/.test(SRC)) {
  fail('187 hasReikYear missing — invoice-dot helper was the site-level gate.');
}
if (!/function hasConfirmedInvYear/.test(SRC)) {
  fail('187 hasConfirmedInvYear missing — Drive-only invoices would paint inv-only (Plaza R-107802).');
}
const helperStart = SRC.indexOf('function hasReikYear');
const helper = SRC.slice(helperStart, helperStart + 900);
if (!/reikMap\.byCo/.test(helper)) {
  fail('187 hasReikYear does not read reikMap.byCo[coId].');
}
if (!/ktCount\[kt\]/.test(helper) || !/byKtOrphan/.test(helper)) {
  fail('187 hasReikYear unique-kt orphan fallback missing (must match uttekt_files ktCount).');
}
if (/reikMap\[kt\]/.test(SRC)) {
  fail('187 still reads reikMap[kt] — that is the sibling-hotel invoice leak.');
}
if (!/hasInvYear = hasReikYear\(coId, kt, y, ktCount\)/.test(SRC)) {
  fail('187 hasInvYear is not hasReikYear(coId, kt, y, ktCount) — year pills may still OR a kt map.');
}
if (!/hasInvOnly = hasConfirmedInvYear\(coId, y\)/.test(SRC)) {
  fail('187 hasInvOnly is not hasConfirmedInvYear — Plaza Drive invoice would still paint inv-only.');
}
if (!/showInvLed/.test(SRC)) {
  fail('187 lost showInvLed — invoice LED would light from any site Drive row again.');
}
if (!/hasReikYear\(coId, kt, y, ktCount\)/.test(SRC) || !/hasConfirmedInvYear\(coId, y\)/.test(SRC)) {
  fail('187 yearInfo/process lost site-scoped hasReikYear / hasConfirmedInvYear.');
}
if (!/isUttektInvoiceTeg/.test(SRC) || !/vidskiptategund/.test(loadReik)) {
  fail('187 loadReik no longer filters by vidskiptategund — brunakerfi invoices would light úttekt 🧾.');
}
if (/k === 'brunakerfi'/.test(SRC)) {
  fail('187 isReportKind still treats brunakerfi as úttektarskýrsla.');
}
if (!/bruInvIds/.test(SRC) || !/invoice_doc_id/.test(SRC)) {
  fail('187 loadPairs no longer skips uttekt+klarad pairs whose invoice is brunakerfi.');
}

const SRC153 = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '153-arsskodun.js'), 'utf8');
if (/if \(!bruna && d\.customer_base_id != null\) \(byBase/.test(SRC153)) {
  fail('153 still dumps every úttektarskýrsla into byBase — Plaza Sími would inherit sibling 2026 reports.');
}
if (!/fyrirtaeki_id == null && d\.customer_base_id != null/.test(SRC153) &&
    !/else if \(!bruna && d\.customer_base_id != null\)/.test(SRC153)) {
  fail('153 byBase is not orphan-only (docs without fyrirtaeki_id).');
}
if (!/_baseSiteCount\[String\(c\.customer_base_id\)\] \|\| 0\) <= 1/.test(SRC153) &&
    !/_baseSiteCount\[String\(c\.customer_base_id\)\] \|\| 0\) === 1/.test(SRC153)) {
  fail('153 _docYears lost the single-site guard — rekstrarfélög Sími year cells would share reports.');
}

const klarad = SRC.slice(SRC.indexOf('function isKlaradYear'), SRC.indexOf('function isKlaradYear') + 280);
if (!/pairMap && pairMap\[String\(coId\)\]/.test(klarad) && !/pairMap && pairMap\[String\(coId\)\]/.test(SRC)) {
  fail('187 isKlaradYear is no longer pairMap per fyrirtaeki_id.');
}

async function pageAll(pathAndQuery) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const r = await fetch(`${SUPA}/rest/v1/${pathAndQuery}`, {
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, Range: `${from}-${from + 999}` },
      signal: AbortSignal.timeout(10000)
    });
    const endpoint = pathAndQuery.split('?')[0];
    if (!r.ok) throw new Error(`${endpoint}: HTTP ${r.status} — úttekt stöðvuð`);
    const b = await r.json();
    if (!Array.isArray(b)) throw new Error(`${endpoint}: óvænt svar — úttekt stöðvuð`);
    if (!b.length) break;
    out.push(...b);
    if (b.length < 1000) break;
  }
  return out;
}

// Probe each site/year once, in bounded batches; keep the match per exact pair.
async function confirmedInvoicePairs(docs) {
  const sitesByYear = new Map();
  for (const d of docs) {
    const site = String(d.fyrirtaeki_id ?? '');
    const year = String(d.year ?? '');
    if (!/^\d+$/.test(site) || !/^\d{4}$/.test(year)) continue;
    if (!sitesByYear.has(year)) sitesByYear.set(year, new Set());
    sitesByYear.get(year).add(site);
  }

  const confirmed = new Set();
  for (const [year, sites] of sitesByYear) {
    const ids = [...sites];
    for (let from = 0; from < ids.length; from += 50) {
      const batch = ids.slice(from, from + 50);
      const rows = await pageAll('v_uttekt_ar?fyrirtaeki_id=in.(' + batch.join(',') + ')'
        + '&ar=eq.' + year + '&heimild=eq.reikningur&select=fyrirtaeki_id&order=fyrirtaeki_id');
      for (const row of rows) confirmed.add(`${row.fyrirtaeki_id}:${year}`);
    }
  }
  return confirmed;
}

(async () => {
  const center = await pageAll('fyrirtaeki?kennitala=eq.450905-1430&deleted_at=is.null&select=id,nafn,er_i_thjonustu');
  if (center.length < 8) {
    fail('Center Hótel (450905-1430) has ' + center.length + ' sites — expected ≥8. Do not merge hotels.');
  }
  const grandi = center.find(c => +c.id === 197);
  const plaza = center.find(c => +c.id === 193);
  if (!grandi) fail('Center Hótel Grandi (id 197) missing — sibling invoice fixture gone.');
  if (!plaza) fail('Center Hótel Plaza (id 193) missing — 2026 Drive-invoice fixture gone.');

  const docs = await pageAll('customer_documents?doc_type=eq.reikningur&customer_base_id=eq.146&select=year,invoice_number,fyrirtaeki_id,vidskiptategund');
  const years = new Set(['2024', '2025', '2026']);
  // 30.12.2026: Hlaðvarpinn (1750) var föst fixtura og fékk eðlilegan reikning (R-001683), svo vörðurinn varð rauður af venjulegri vinnu.
  // Nú er prófað á þeim hótelum sem eiga engan eigin reikning hverju sinni; eigi þau öll reikning er sviðsmyndin ekki til (ekki villa).
  const medReikning = new Set(docs.filter(d => years.has(String(d.year))).map(d => +d.fyrirtaeki_id));
  const an = center.filter(c => !medReikning.has(+c.id));
  const grandiInv = docs.filter(d => +d.fyrirtaeki_id === 197 && years.has(String(d.year)));
  if (!an.length) console.log('  --  öll hótelin eiga eigin reikning 2024–2026 — engin sviðsmynd til að prófa leka milli staða (ekki villa)');
  else {
    const kveikt = await confirmedInvoicePairs(an.flatMap(c => [...years].map(y => ({ fyrirtaeki_id: c.id, year: y }))));
    const solur = new Set((await pageAll('solur?customer_id=in.(' + an.map(c => c.id).join(',') + ')&status=eq.final&select=customer_id,created_at&order=id')).map(s => s.customer_id + ':' + String(s.created_at).slice(0, 4)));
    const lekar = [...kveikt].filter(k => !solur.has(k));
    if (lekar.length) fail('v_uttekt_ar telur reikning á hóteli sem á engan: ' + lekar.join(', ') + ' — reikningur systurhótels lekur milli staða.');
    console.log('  OK  ' + an.length + ' hótel án eigin reiknings — enginn reikningur lekur frá systurhóteli');
  }
  if (!grandiInv.length) {
    fail('Grandi has no 2024–2026 site invoice — sibling leak would be untestable.');
  }
  // 2026-08-27 (Agnar: „ég var ekki búinn að klára Plaza"): fixturan var njörvuð
  // við EINA vinnu-röð (Plaza 2026 R-107802). Um leið og sú röð fór úr umferð —
  // eðlilegur hluti af óloknu verki — varð úttektin RAUÐ þótt tryggingin sjálf
  // stæði óhögguð. Rautt net sem stafar af venjulegri vinnu kennir fólki að hunsa
  // netið, sem er verra en engin úttekt. Prófum því trygginguna á ÖLLUM Drive-
  // einum reikningum sem til eru hverju sinni í stað einnar fastrar raðar:
  //   Drive-einn reikningur = skjal í customer_documents með reikningsnúmer EN
  //   enga solur-röð. Slíkur reikningur má ALDREI birtast í v_uttekt_ar sem
  //   heimild=reikningur — þá væri blái punkturinn kviknaður á óstaðfestum
  //   Drive-skjölum aftur (veilan sem 187 hasConfirmedInvYear lokar).
  const numbered = docs.filter(d => String(d.invoice_number || '').trim());
  const nums = [...new Set(numbered.map(d => String(d.invoice_number).trim()))];
  const sold = new Set();
  for (let i = 0; i < nums.length; i += 50) {
    const chunk = nums.slice(i, i + 50).map(n => '"' + n.replace(/"/g, '') + '"').join(',');
    const rows = await pageAll('solur?num=in.(' + encodeURIComponent(chunk) + ')&select=num');
    rows.forEach(r => sold.add(String(r.num)));
  }
  const driveOnly = numbered.filter(d => !sold.has(String(d.invoice_number).trim()));
  if (!driveOnly.length) {
    console.log('  --  engin Drive-ein reikningsröð í gögnunum núna — sviðsmyndin ekki til að prófa (ekki villa)');
  } else {
    const confirmed = await confirmedInvoicePairs(driveOnly);
    let leaked = 0;
    for (const d of driveOnly) {
      if (confirmed.has(`${d.fyrirtaeki_id}:${d.year}`)) {
        leaked++;
        fail('v_uttekt_ar telur Drive-eina reikninginn ' + d.invoice_number + ' (stad ' + d.fyrirtaeki_id
          + ', ' + d.year + ') sem stadfestan — inv-only bla punkturinn er kviknadur aftur.');
      }
    }
    if (!leaked) {
      console.log('  OK  ' + driveOnly.length + ' Drive-einir reikningar — enginn telst stadfestur í v_uttekt_ar');
    }
  }

  const grandiBru = docs.filter(d => +d.fyrirtaeki_id === 197 && String(d.year) === '2026' && String(d.vidskiptategund || '').toLowerCase() === 'brunakerfi');
  if (!grandiBru.length) {
    fail('Grandi 2026 brunakerfi invoice fixture missing (R-108001) — tegund filter untestable.');
  }
  console.log('GREEN: Ársskoðun invoice-dot is per fyrirtaeki_id + confirmed inv-only (' + driveOnly.length + ' Drive-only invoices, none confirmed in v_uttekt_ar; án eigin reiknings ' + an.length + ', Grandi ' + grandiInv.length + ' sibling; Center sites ' + center.length + ').');
})().catch(e => fail(e.message || String(e)));
