import Hlid from './_starfshlid.cjs';
import Leidretting from './_heimilisfang-leidretting.cjs';
import Smamynd from './_rvk-smamynd.cjs';
/**
 * Húsupplýsingar úr opinberum skrám — fyrir fyrirtækjabannerinn (patch 363).
 *
 * Agnar 14.09.2026: „Can you [get] some details of the buildings that could
 * benefit us here as well" — hæðir, kjallari, jarðhæð o.fl. eiga ekki að
 * þurfa að slást inn ef skrárnar vita það.
 *
 *   GET /.netlify/functions/hus-upplysingar?heimilisfang=Dalshrauni 1b, 220 Hafnarfirði
 *   → { eign:      { landnr, heitinr, postnr, label, gata, husnr, svf, heimildNafn },
 *       tillogur:  { haedir: '4', kjallari: 'yes', jardhaed: 'yes', ris: 'yes' }  (aðeins það sem fannst)
 *       teikningar:{ fjoldi, gildandi, grunnmyndir, haedir: [1,2,3,4], stig: ['Kjallari'] },
 *       heimild:   'Kortasjá Hafnarfjarðar · 25 grunnmyndir',
 *       turbopaint:'https://slokkvitaeki.vercel.app/kjarni/turbopaint?leit=Dalshraun%201B' }
 *
 * ÞREP 1 — heimilisfang → lóð. Staðfangaskrá HMS (WFS á geo.fasteignaskra.is,
 *   fasteignaskra:VSTADF_ALLT) flett upp NÁKVÆMLEGA á götuheiti + húsnúmeri
 *   (+ bókstaf, + póstnúmeri). Götuheitið er borið saman bæði í nefnifalli og
 *   ÞÁGUFALLI (HEITI_NF / HEITI_TGF) af því heimilisföngin í `fyrirtaeki` eru
 *   ýmist „Dalshraun 1b" eða „Dalshrauni 1b". Staðfest 14.09.2026:
 *   „Dalshrauni 1b" → Dalshraun 1B, L 212944 / H 1128776 / 220. Bil („9-11") →
 *   fyrsta númerið (Bríetartún 9 og 11 deila landnúmeri 199350).
 *   Fallvörn: lausa leitin í Landeignaskrá (sama og /landnr) ef ekkert finnst —
 *   en hún er ÓVISS („Borgartún 12" → lóðin „Borgartún 8-16A") og gefur því
 *   aðeins teikningatengilinn, ALDREI hæða-tillögur (eign.oviss = true).
 *
 *   SVÆÐISVÖRÐUR: þegar bókstaf/póstnúmeri er sleppt í leitinni má svarið aðeins
 *   koma úr sama sveitarfélagi (210 og 212 eru bæði Garðabær) — „Borgartún 12,
 *   105" fann annars Borgartún 12 á Djúpavogi (785) af því 12-14 í Reykjavík er
 *   ekki skráð sem húsnúmer 12. Sveitarfélagið er lesið úr SVFNR-reit
 *   Staðfangaskrár (0000 = Reykjavík, 1000/1300/1400 = map.is-bæirnir) og
 *   póstnúmeralistinn er aðeins varaleið.
 *
 * ÞREP 2 — lóð → teikningar. FotoWeb-safn Reykjavíkur á landnúmeri (kjarni).
 *   Kópavogur, Garðabær, Hafnarfjörður, Seltjarnarnes og Mosfellsbær eru sama
 *   map.is-kallið queryTeiknigrunn (landnúmer + heitinúmer + sveitarfélag). Kjarni
 *   skilar þeim bæjum aðeins djúptengli, svo listinn er sóttur beint. Skrárnar liggja á
 *   gagnasja.kopavogur.is, teikningar.gardabaer.is, teikningar.hafnarfjordur.is,
 *   luks.seltjarnarnes.is, luks.mos.is (Mosfellsbær: nær allt .tif) og teikningar.rnb.is (Reykjanesbær).
 *
 * ÞREP 3 — teikningar → tillögur. Hæsta hæðarnúmer grunnmyndanna = hæðir ofan
 *   jarðar; „kjallari"/„jarðhæð"/„ris" í lýsingum = já. Þetta eru TILLÖGUR
 *   (bannerinn sýnir þær sem flísar, aldrei vistað sjálfkrafa) — teikningasöfn
 *   ná ekki alltaf yfir nýjustu breytingar á húsi.
 *   SAMEIGINLEG LÓÐ: eitt landnúmer getur átt mörg hús (Höfðatorg: Bríetartún
 *   9-11 deilir L 199350 með 19 hæða turninum á Katrínartúni 2 og Borgartúni
 *   8-16A). Reykjavíkur-safnið merkir hverja teikningu heimilisfangi (`gata`);
 *   sé það til staðar eru AÐEINS teikningar sem nefna götuna+númerið sem leitað
 *   var að notaðar í tillögurnar — finnist engin slík eru engar hæðir stungnar
 *   upp á (teikningafjöldinn og tengillinn í TurboPaint sýnast samt). Söfn
 *   map.is merkja ekki götu; þar er lóðin tekin sem heild.
 *
 * TÍMAFRESTUR: Netlify sker samstillt fall við 10 s. Fyrsta kall fyrir stóra lóð
 * (kalt kjarni-API + ný map.is-seta + 1000 raðir) mældist 10,7 s í heild 14.09.2026.
 * Því fær hvert kall sameiginlegan 8,5 s frest (FRESTUR_MS): renni hann út skilar
 * fallið eigninni + tenglinum með `error` og 200 — bannerinn sýnir tengilinn og
 * reynir aftur eftir smástund (þá er allt orðið heitt og svarið kemur á <1 s).
 *
 * Fjöldi íbúða/stigaganga/herbergja er EKKI opinber: Fasteignaskrá HMS selur
 * þær upplýsingar í áskrift (api.hms.is svarar 403) og hms.is er læst á bak við
 * botvörn. Þeir reitir standa því áfram handvirkir.
 */
const WFS = 'https://geo.fasteignaskra.is/ws/geoserver/wfs';
const LANDEIGN = 'https://geo.fasteignaskra.is/landeignaskra/search';
const KJARNI = process.env.KJARNI_TEIKNINGAR_API || 'https://slokkvitaeki.vercel.app/api/turbopaint/teikningar';
const TURBOPAINT = 'https://slokkvitaeki.vercel.app/kjarni/turbopaint';

const RVK_POSTNR = new Set([101, 102, 103, 104, 105, 107, 108, 109, 110, 111, 112, 113, 116, 121, 123, 124, 125, 127, 128, 129, 130, 132, 155, 161, 162]);
const MAPIS_BASE = 'https://www.map.is';
const MAPIS = [
  // Sama queryTeiknigrunn og Seltjarnarnes. Slug gefur PHP-setu; ein seta dugar
  // öllum, en hver bær notar sína kortasjá. Kjarni er ekki spurður.
  { svf: 1000, nafn: 'Kópavogur', kort: 'Kortasjá Kópavogs', postnr: [200, 201, 202, 203], slug: 'kopavogur', bein: true },
  { svf: 1300, nafn: 'Garðabær', kort: 'Kortasjá Garðabæjar', postnr: [210, 211, 212, 225], slug: 'gardabaer', bein: true },
  { svf: 1400, nafn: 'Hafnarfjörður', kort: 'Kortasjá Hafnarfjarðar', postnr: [220, 221], slug: 'hafnarfjordur', bein: true },
  // 170 er Seltjarnarnes (SVFNR 1100), ekki Reykjavík. Kortasjáin er opin á map.is.
  { svf: 1100, nafn: 'Seltjarnarnes', kort: 'Kortasjá Seltjarnarness', postnr: [170], slug: 'seltjarnarnes', bein: true },
  // 19.10.2026: Mosfellsbær (SVFNR 1604, 270/271). Sama queryTeiknigrunn; skrárnar á luks.mos.is (510 af 515 á
  // Sunnukrika 3 eru .tif). Húsateikningar krefjast heitinr hússins — heitinumer=0 skilar „Engar niðurstöður".
  { svf: 1604, nafn: 'Mosfellsbær', kort: 'Kortasjá Mosfellsbæjar', postnr: [270, 271], slug: 'moso', bein: true },
  // 19.10.2026: Reykjanesbær (SVFNR 2000; 230/232/233/260/262 — Keflavík, Hafnir, Njarðvík, Ásbrú). PDF á teikningar.rnb.is.
  { svf: 2000, nafn: 'Reykjanesbær', kort: 'Kortasjá Reykjanesbæjar', postnr: [230, 232, 233, 260, 262], slug: 'reykjanesbaer', bein: true },
  // 23.10.2026: Borgarbyggð (SVFNR 3609; 310 Borgarnes, 311 dreifbýli/Hvanneyri/Bifröst, 320 Reykholt).
  // Skrárnar á snorri.borgarbyggd.is. Sjá mælinguna í teikn-listi.js.
  { svf: 3609, nafn: 'Borgarbyggð', kort: 'Kortasjá Borgarbyggðar', postnr: [310, 311, 320], slug: 'borgarbyggd', bein: true },
];

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

// Sama heimilisfang er flett upp í hvert sinn sem bannerinn teiknast — skyndiminni
// í fallinu sjálfu (lifir meðan Netlify heldur tilvikinu vakandi).
const minni = new Map();

// 25.09.2026 — VARANLEGT skyndiminni ofan á Map-ið að ofan.
// Map-ið lifir aðeins meðan Netlify heldur tilvikinu vakandi: kalt tilvik þýddi fulla
// uppflettingu í Staðfangaskrá + teikningasöfn. Mælt á fyrirtækjasíðu: 1.668 ms, hægasta
// kallið á síðunni. Og hver vél borgaði sitt, því Map-ið er per tilvik.
// Nú les fallið `hus_upplysingar_cache` fyrst; fyrsta vélin skrifar, hinar fá frítt.
// Sama mynstur og geocode.js hefur notað fyrir geocode_cache.
// Bregðist taflan (vantar, RLS, net) er þagað og farið í upprunann — ekkert brotnar.
const SB_URL = 'https://osfdzskyvisifcwyjkuk.supabase.co';
const SB_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const SB_HAUS = { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` };
const UTGAFA = '2026-12-02';    // götuheitaleiðrétting (broddstafir/innsláttarvillur); eldri óviss svör endurmetin

function hefurBlod(svar) {
  if (!svar || typeof svar !== 'object') return false;
  if (Array.isArray(svar.results) && svar.results.length) return true;
  return !!(svar.teikningar && Number(svar.teikningar.fjoldi) > 0);
}

async function saekjaSvar(lykill, utgafa) {
  const u = `${SB_URL}/rest/v1/hus_upplysingar_cache?lykill=eq.${encodeURIComponent(lykill)}`
          + (utgafa ? `&utgafa=eq.${encodeURIComponent(utgafa)}` : '')
          + '&select=svar&limit=1';
  const r = await fetch(u, { headers: SB_HAUS, signal: AbortSignal.timeout(2500) });
  if (!r.ok) return null;
  const radir = await r.json();
  return (Array.isArray(radir) && radir.length && radir[0].svar) ? radir[0].svar : null;
}

async function lesaVaranlegt(lykill) {
  try {
    const nuna = await saekjaSvar(lykill, UTGAFA);
    if (hefurBlod(nuna)) return nuna;
    // Útgáfa sem segir „engin teikning" má ekki hylja eldri röð með raunverulegum blöðum.
    const eldri = await saekjaSvar(lykill, null);
    if (hefurBlod(eldri)) return eldri;
    return nuna;
  } catch (_) { return null; }
}

// NB: BEÐIÐ er eftir skrifinu. Í þjónalausu falli er tilvikið fryst eða drepið um leið
// og svarið fer út, svo „fire-and-forget" fetch nær aldrei að lenda — mælt 25.09: taflan
// stóð tóm eftir tvö köll. geocode.js awaitar sitt skrif af sömu ástæðu. Kostnaðurinn er
// ~100 ms EINU SINNI per lykil; sparnaðurinn er 1,7–8,7 s í hvert skipti eftir það.
async function skrifaVaranlegt(lykill, heimilisfang, svar) {
  try {
    // Tómt svar má ekki skrifa yfir eldri blöð. Sama lykill er einkvæmur.
    if (!hefurBlod(svar)) {
      const fyrri = await lesaVaranlegt(lykill);
      if (hefurBlod(fyrri)) return;
    }
    await fetch(`${SB_URL}/rest/v1/hus_upplysingar_cache?on_conflict=lykill`, {
      method: 'POST',
      headers: { ...SB_HAUS, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ lykill, heimilisfang, utgafa: UTGAFA, svar, uppfaert: new Date().toISOString() }),
      signal: AbortSignal.timeout(2500),
    });
  } catch (_) {}
}
/** Gömul óviss svör (landeignLeit án götuprófs) lágu varanlega í töflunni: ágiskuð lóð við ANNAN götu en spurt var um. Þau eru hunsuð. */
function ovissRong(svar, heimilisfang) {
  const h = thattaHeimilisfang(heimilisfang);
  return !!(svar && svar.eign && svar.eign.oviss && h && !samaGata(h.gata, svar.eign.gata));
}
const MINNI_MS = 10 * 60 * 1000;
const FRESTUR_MS = 8500;
/** Tímamerki sem virðir sameiginlega frestinn: minnst 800 ms, mest það sem eftir er. */
const frestur = (deadline, hamark) => AbortSignal.timeout(Math.max(800, Math.min(hamark, deadline - Date.now())));

/** „Dalshrauni 1b, 220 Hafnarfirði" → { gata:'Dalshrauni', husnr:1, bokst:'b', postnr:220, husnr2:null } */
export function thattaHeimilisfang(raw) {
  const t = String(raw || '').normalize('NFC').replace(/\s+/g, ' ').trim();
  if (!t) return null;
  const fyrsti = t.split(',')[0].trim();
  const m = /^(.+?)\s+(\d{1,4})\s*([a-zA-ZáðéíóúýþæöÁÐÉÍÓÚÝÞÆÖ])?(?:\s*[-–]\s*(\d{1,4})\s*([a-zA-ZáðéíóúýþæöÁÐÉÍÓÚÝÞÆÖ])?)?\b/.exec(fyrsti);
  if (!m) return null;
  const postnr = Number((/\b(\d{3})\b/.exec(t.slice(fyrsti.length)) || [])[1]) || Number((/\b(\d{3})\b/.exec(t) || [])[1]) || null;
  return {
    gata: m[1].trim(),
    husnr: Number(m[2]),
    bokst: (m[3] || '').toUpperCase() || null,
    husnr2: m[4] ? Number(m[4]) : null,
    postnr: postnr && postnr >= 100 && postnr <= 999 ? postnr : null,
  };
}

const cqlStr = (s) => "'" + String(s).replace(/'/g, "''") + "'";

async function wfsStadfang(h, medBokst, medPostnr, deadline) {
  const bitar = [`(HEITI_NF ILIKE ${cqlStr(h.gata)} OR HEITI_TGF ILIKE ${cqlStr(h.gata)})`, `HUSNR=${h.husnr}`];
  if (medBokst && h.bokst) bitar.push(`BOKST ILIKE ${cqlStr(h.bokst)}`);
  if (medPostnr && h.postnr) bitar.push(`POSTNR=${h.postnr}`);
  const url = `${WFS}?service=WFS&version=1.1.0&request=GetFeature&typename=fasteignaskra:VSTADF_ALLT&outputFormat=application/json&maxFeatures=10&CQL_FILTER=${encodeURIComponent(bitar.join(' AND '))}`;
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Slokkvitaeki/1.0)' }, signal: frestur(deadline, 6000) });
  if (!r.ok) throw new Error('Staðfangaskrá svaraði ' + r.status);
  const d = await r.json();
  const fs = Array.isArray(d.features) ? d.features : [];
  return fs.map((f) => f.properties || {}).filter((p) => p.LANDNR);
}

/**
 * Staðfangaskrá stafar sumar götur á -ahraun þó færslan segi -uhraun
 * (Skútuhraun → Skútahraun, Sléttuhraun → Sléttahraun). Aðeins þegar
 * nákvæma nafnið finnst ekki, og aðeins ein aukaleit.
 */
function gataAlias(gata) {
  const s = String(gata || '');
  if (!/uhraun/i.test(s)) return null;
  const next = s.replace(/uhraun/gi, (m) => (m[0] === 'U' ? 'A' : 'a') + m.slice(1));
  return next === s ? null : next;
}

/** Ein nákvæm leit: póstnúmer og bókstafur ef þau fylgja heimilisfanginu. */
async function naekvaemtStadfang(h, deadline) {
  const rows = (await wfsStadfang(h, !!h.bokst, !!h.postnr, deadline)).filter((r) => samaSvaedi(h, r));
  if (!rows.length) return null;
  rows.sort((x, y) => (x.BOKST ? 1 : 0) - (y.BOKST ? 1 : 0));
  return rows[0];
}

/** Nákvæm uppfletting; sleppir bókstaf, svo póstnúmeri, ef nákvæma leitin finnur ekkert. */
async function finnaStadfang(h, deadline) {
  const tilraunir = [[true, true], [true, false], [false, true], [false, false]];
  for (const [b, p] of tilraunir) {
    if (!b && !h.bokst && !p && !h.postnr) continue;
    const rows = (await wfsStadfang(h, b, p, deadline)).filter((r) => samaSvaedi(h, r));
    if (rows.length) {
      // Bókstafslaust heimilisfang: taka bókstafslausu röðina fram yfir 1A/1B.
      rows.sort((x, y) => (x.BOKST ? 1 : 0) - (y.BOKST ? 1 : 0));
      return rows[0];
    }
  }
  return null;
}

/** „Borgartún  8-16A (105) - L 199350" → { fra:8, til:16 } — húsnúmerabil lóðarmerkingar (null = ekkert númer). */
function husbil(label) {
  const m = /^\D+?\s+(\d{1,4})\s*[a-zA-ZáðéíóúýþæöÁÐÉÍÓÚÝÞÆÖ]?(?:\s*[-–]\s*(\d{1,4}))?/.exec(label);
  if (!m) return null;
  return { fra: Number(m[1]), til: m[2] ? Number(m[2]) : Number(m[1]) };
}

/**
 * Er þetta sama gata, óháð falli? „Nýbýlavegi" = „Nýbýlavegur", „Norðurhellu" = „Norðurhella", „Hverfisgötu" = „Hverfisgata",
 * „Laugavegs" = „Laugavegur" — en „Laugavegur" ≠ „Sundlaugavegur" og „Vesturberg" ≠ „Vesturbær".
 * Stofn: lágstafað, broddstafir og tölustafir burt, ö/ó → a (stofnbreyting í kvenkyni: gata/götu); beygingarendingin er
 * það sem er afgangs eftir sameiginlegan upphafsstreng og má vera mest 2 stafir hvoru megin (ur, i, u, ar, ir, s, a).
 * Landeignaskrá er lausleit: þegar Staðfangaskrá svarar ekki (eða fær bjagað heiti) skilar hún hvaða götu sem er með
 * sama húsnúmeri — „Nýbýlavegi 4" varð „Ástún 4" (16 slík svör lágu í hus_upplysingar_cache, 02.11.2026).
 */
export function samaGata(a, b) {
  const stofn = (s) => String(s || '').normalize('NFC').toLowerCase().replace(/[öó]/g, 'a').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/ð/g, 'd').replace(/þ/g, 'th').replace(/æ/g, 'ae').replace(/[^a-z]/g, '').replace(/(?<=[a-z]{5})(unni|inum|inni)$/, '');   // „Kringlunni"
  const x = stofn(a), y = stofn(b);
  if (!x || !y) return false;
  if (x === y) return true;
  let n = 0;
  while (n < x.length && n < y.length && x[n] === y[n]) n++;
  return n >= 4 && x.length - n <= 2 && y.length - n <= 2;
}

/** Fallvörn: lausa leitin (sama og /.netlify/functions/landnr). Tekur aðeins lóð sem ber
 *  húsnúmerið sem leitað var að (eða bil sem það lendir í) í sama sveitarfélagi OG sömu götu (beygingarlaust). */
async function landeignLeit(texti, postnr, husnr, deadline, gata) {
  const r = await fetch(`${LANDEIGN}?term=${encodeURIComponent(texti)}`, { headers: { 'User-Agent': 'Mozilla/5.0 (Slokkvitaeki/1.0)', Accept: 'application/json, */*' }, signal: frestur(deadline, 5000) });
  if (!r.ok) return null;
  let raw;
  try { raw = JSON.parse(await r.text()); } catch (_) { return null; }
  if (!Array.isArray(raw)) return null;
  const rows = raw.filter((x) => x.Landnr).map((x) => {
    const label = String(x.Vef_Birting || '').replace(/\s+/g, ' ').trim();
    return { LANDNR: Number(x.Landnr), HEINUM: x.Heinum ? Number(x.Heinum) : null, POSTNR: Number((label.match(/\((\d{3})\)/) || [])[1]) || null, SVFNR: null, VEF_BIRTING: label, HEITI_NF: label.replace(/\s*\d.*$/, ''), HUSNR: Number((label.match(/\s(\d{1,4})/) || [])[1]) || null, BOKST: null };
  }).filter((x) => samaSvaedi({ postnr }, x)).filter((x) => !gata || samaGata(gata, x.HEITI_NF)).filter((x) => {
    const b = husbil(x.VEF_BIRTING);
    return b && husnr >= b.fra && husnr <= b.til && (b.til === b.fra || (husnr - b.fra) % 2 === 0);
  });
  if (!rows.length) return null;
  const valin = rows.find((x) => postnr && x.POSTNR === postnr) || rows[0];
  valin.OVISS = true;
  return valin;
}

/** Svæði heimilisfangs: 'rvk', map.is-sveitarfélagsnúmer, eða 'p<postnr>' fyrir óþekkt svæði. */
function svaediFyrir(postnr, svfnr) {
  const sv = svfnr != null && String(svfnr).trim() !== '' ? Number(svfnr) : null;
  if (sv === 0) return 'rvk';
  if (sv && MAPIS.some((m) => m.svf === sv)) return sv;
  if (postnr && RVK_POSTNR.has(postnr)) return 'rvk';
  const m = postnr ? MAPIS.find((x) => x.postnr.includes(postnr)) : null;
  if (m) return m.svf;
  if (sv) return 's' + sv;
  return postnr ? 'p' + postnr : null;
}

/** Má nota þessa Staðfangaskrár-röð fyrir heimilisfangið? Sama póstnúmer, eða sama sveitarfélag. */
function samaSvaedi(h, row) {
  if (!h.postnr) return true;
  const rp = Number(row.POSTNR) || null;
  if (rp === h.postnr) return true;
  const a = svaediFyrir(h.postnr, null);
  const b = svaediFyrir(rp, row.SVFNR);
  return a != null && a === b;
}

function heimildFyrir(postnr, svfnr) {
  const sv = svaediFyrir(postnr, svfnr);
  if (sv === 'rvk') return { heimild: 'reykjavik', svf: null, nafn: 'Skjalasafn Reykjavíkur', slug: null, bein: false };
  const m = MAPIS.find((x) => x.svf === sv);
  if (m) return { heimild: 'map.is', svf: m.svf, nafn: m.kort, slug: m.slug || null, bein: !!m.bein };
  return { heimild: null, svf: null, nafn: null, slug: null, bein: false };
}

/** Raflagnir, lagnir og burðarþol út úr lýsingu kortasjárinnar. Annað er aðaluppdráttur. */
export function flokkurTeikningar(row) {
  const texti = `${row.tegund || ''} ${row.gerd || ''} ${row.lysing || ''}`;
  if (/raf(lagn|lögn|magn|tök)/i.test(texti)) return 'raflagnir';
  if (/burðarþol|burðarvirki|járnlögn/i.test(texti)) return 'burdarthol';
  if (/lagn|hital|vatnsl|sk[oó]lp|holræs|fráveit|fraveit/i.test(texti)) return 'lagnir';
  return 'adal';
}

function mapisRod(row) {
  const infoUrl = String(row.online_path || '');
  if (!/^https:\/\//i.test(infoUrl)) return null;
  const flokkur = flokkurTeikningar(row);
  const lysing = String(row.lysing || row.gerd || row.tegund || 'Teikning');
  const haedir = lesaHaedir(lysing);
  const kjallari = /kjall/i.test(lysing);
  const ris = /(?:^|[\s,.:])ris(?:$|[\s,.:])|rishæð/i.test(lysing);
  const stig = [];
  if (kjallari) stig.push('Kjallari');
  if (ris) stig.push('Ris');
  return {
    filename: decodeURIComponent(infoUrl.split('/').pop() || 'teikning.pdf'),
    infoUrl,
    thumb: null,
    lysing,
    tegund: row.tegund || null,
    gerd: row.gerd || null,
    dags: row.dagsetning || null,
    stada: row.status || null,
    urelt: row.status === 'Ó' || row.status === 'F',
    grunnmynd: flokkur === 'adal' && /grunnmynd/i.test(`${lysing} ${row.gerd || ''}`),
    flokkur,
    haed: haedir,
    stig,
    kjallari,
    ris,
    gata: null,
  };
}

/** „1. hæð", „1.hæð", „2 og 3.hæð", „1-3 hæð". Kjallari og ris eru sér. */
function lesaHaedir(texti) {
  const t = String(texti || '');
  const haedir = [];
  const baeta = (n) => {
    n = Number(n);
    if (n > 0 && n < 60 && !haedir.includes(n)) haedir.push(n);
  };
  for (const m of t.matchAll(/(\d{1,2})\s*\.\s*hæð/gi)) baeta(m[1]);
  for (const m of t.matchAll(/(\d{1,2})\s+og\s+(\d{1,2})\s*\.?\s*hæð/gi)) { baeta(m[1]); baeta(m[2]); }
  for (const m of t.matchAll(/(\d{1,2})\s*[-–]\s*(\d{1,2})\s*\.?\s*hæð/gi)) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    if (b >= a && b - a <= 12) for (let n = a; n <= b; n++) baeta(n);
  }
  return haedir.sort((a, b) => a - b);
}

function teljaFlokka(results) {
  const n = { adal: 0, raflagnir: 0, lagnir: 0, burdarthol: 0 };
  for (const t of results) if (n[t.flokkur] != null) n[t.flokkur] += 1;
  return n;
}

async function mapisSeta(slug) {
  const res = await fetch(`${MAPIS_BASE}/${slug}/`, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Slokkvitaeki/1.0)', Accept: 'text/html' },
    redirect: 'follow',
  });
  if (!res.ok) throw new Error('map.is svaraði ' + res.status);
  const html = await res.text();
  const token = (html.match(/config\.t\s*=\s*"([a-z0-9]{20,})"/) || [])[1];
  if (!token) throw new Error('Fann ekki lykil kortasjárinnar');
  const raw = typeof res.headers.getSetCookie === 'function'
    ? res.headers.getSetCookie()
    : [res.headers.get('set-cookie') || ''];
  const cookie = raw.map((c) => String(c).split(';')[0].trim()).filter(Boolean).join('; ');
  if (!/PHPSESSID=/.test(cookie)) throw new Error('Kortasjáin gaf enga setu');
  return { cookie, token };
}

/** Bein kortasjá (Seltjarnarnes, Mosfellsbær). Kjarni þekkir ekki SVFNR 1100 né 1604 — spurt er með heitinr hússins. */
async function mapisTeikningarBeint(landnr, heitinr, hm, deadline) {
  const s = await mapisSeta(hm.slug);
  const url = `${MAPIS_BASE}/webservice/queryTeiknigrunn.php?landnumer=${landnr}`
    + `&svfnr=${hm.svf}&heitinumer=${heitinr}&t=${s.token}`;
  const r = await fetch(url, {
    headers: {
      Cookie: s.cookie,
      Referer: `${MAPIS_BASE}/${hm.slug}/`,
      'User-Agent': 'Mozilla/5.0 (Slokkvitaeki/1.0)',
      'X-Requested-With': 'XMLHttpRequest',
      Accept: 'application/json, text/plain, */*',
    },
    signal: frestur(deadline, 8000),
  });
  const text = await r.text();
  if (!r.ok) throw new Error('Kortasjáin svaraði ' + r.status);
  const trim = text.trim();
  if (!trim.startsWith('[')) {
    if (/Engar niðurstöður/i.test(trim)) return [];
    throw new Error('Kortasjáin svaraði óvænt');
  }
  const rows = JSON.parse(trim);
  return (Array.isArray(rows) ? rows : []).map(mapisRod).filter(Boolean);
}

/** „Borgartún 8-16A" → { gata:'borgartun', fra:8, til:16 } — bókstafslaus lykill fyrir samanburð. */
function gotulykill(texti) {
  const h = thattaHeimilisfang(texti);
  if (!h) return null;
  const gata = h.gata.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/g, '');
  return { gata, fra: h.husnr, til: h.husnr2 || h.husnr };
}

/** Á teikning merkt „Borgartún 8-16A" við Borgartún 12? Sama gata og númerið innan bilsins (bilið tekur bara sléttar/oddatölur með sér eins og götunúmer gera). */
function somuGotu(merki, leit) {
  if (!merki || !leit || merki.gata !== leit.gata) return false;
  if (leit.til < merki.fra || leit.fra > merki.til) return false;
  const bil = merki.til > merki.fra;
  return !bil || (leit.fra - merki.fra) % 2 === 0;
}

/**
 * Hæðir/kjallari/jarðhæð/ris úr teikningalistanum sem TurboPaint-þjónustan þáttaði.
 * `heimilisfang` (t.d. „Bríetartún 9") síar lóð með mörgum húsum: þegar teikningarnar
 * bera götu-merki er aðeins það hús notað sem leitað var að.
 */
export function tillogurUrTeikningum(results, heimilisfang) {
  const allar = Array.isArray(results) ? results : [];
  const leit = heimilisfang ? gotulykill(heimilisfang) : null;
  const merktar = allar.filter((t) => t && t.gata);
  let rows = allar;
  let sia = null;                                   // 'hus' = síað á húsið, 'ekkert' = lóðin nefnir húsið hvergi
  if (leit && merktar.length) {
    const minar = merktar.filter((t) => somuGotu(gotulykill(t.gata), leit));
    if (minar.length) { rows = minar; sia = 'hus'; }
    else { rows = []; sia = 'ekkert'; }
  }
  const gild = rows.filter((t) => !t.urelt);
  const grunn = (gild.length ? gild : rows).filter((t) => t && (t.grunnmynd || (t.haed && t.haed.length) || (t.stig && t.stig.length)));
  const haedir = new Set();
  const stig = new Set();
  for (const t of grunn) {
    (t.haed || []).forEach((h) => { if (Number.isFinite(h) && h > 0 && h < 60) haedir.add(h); });
    (t.stig || []).forEach((s) => stig.add(s));
    if (t.kjallari) stig.add('Kjallari');
    if (t.ris) stig.add('Ris');
  }
  const ut = {};
  const max = haedir.size ? Math.max(...haedir) : 0;
  if (max > 0) ut.haedir = String(max);
  else if (stig.has('Jarðhæð')) ut.haedir = '1';
  if (stig.has('Kjallari')) ut.kjallari = 'yes';
  if (stig.has('Jarðhæð')) ut.jardhaed = 'yes';
  if (stig.has('Ris')) ut.ris = 'yes';
  return {
    tillogur: ut,
    teikningar: {
      fjoldi: allar.length,
      gildandi: allar.filter((t) => !t.urelt).length,
      husid: sia ? rows.length : null,               // teikningar merktar húsinu sjálfu (null = lóðin er ekki merkt eftir húsum)
      sia,
      grunnmyndir: grunn.length,
      haedir: [...haedir].sort((a, b) => a - b),
      stig: [...stig],
    },
  };
}

function lysaHeimild(nafn, teik, label) {
  const bitar = [];
  if (teik.haedir.length) bitar.push(teik.haedir.length === 1 ? `${teik.haedir[0]}. hæð` : `${teik.haedir[0]}.–${teik.haedir[teik.haedir.length - 1]}. hæð`);
  bitar.push(...teik.stig.map((s) => s.toLowerCase()));
  if (teik.sia === 'ekkert') return `${nafn} · ${teik.fjoldi} teikningar á lóðinni, engin merkt ${label} — engar tillögur`;
  const hus = teik.sia === 'hus' ? ` merktum ${label}` : '';
  return `${nafn} · ${teik.grunnmyndir} grunnmynd${teik.grunnmyndir === 1 ? '' : 'ir'}${bitar.length ? ' (' + bitar.join(', ') + ')' : ''} af ${teik.sia === 'hus' ? teik.husid : teik.fjoldi} teikningum${hus}${teik.sia === 'hus' && teik.husid !== teik.fjoldi ? ` (${teik.fjoldi} á lóðinni)` : ''}`;
}

export async function husUpplysingar(heimilisfang, frestMs = FRESTUR_MS) {
  const h = thattaHeimilisfang(heimilisfang);
  if (!h) return { error: 'Heimilisfangið er ekki á sniðinu „Gata 12, 220 Bær"', ogilt: true };
  const deadline = Date.now() + frestMs;

  let st = null;
  let stadfangVilla = false;
  const altGata = gataAlias(h.gata);
  const reynaStadfang = async (fn) => {
    if (st) return;
    try {
      const fundid = await fn();
      if (fundid) st = fundid;
    } catch (_) { stadfangVilla = true; }
  };
  await reynaStadfang(() => naekvaemtStadfang(h, deadline));
  if (altGata) await reynaStadfang(() => naekvaemtStadfang({ ...h, gata: altGata }, deadline));
  await reynaStadfang(() => finnaStadfang(h, deadline));
  if (altGata) await reynaStadfang(() => finnaStadfang({ ...h, gata: altGata }, deadline));
  // 02.12.2026: götuheitið leiðrétt á móti Staðfangaskrá áður en lausa (óvissa) leitin tekur við — broddstafir
  // („Raudararstigur"), innsláttarvillur og fall sem WFS-samanburðurinn (nákvæmt ILIKE) nær ekki.
  const leidr = !st ? Leidretting.finnaGotu(h.gata, h.postnr) : null;
  if (leidr && leidr.nf !== h.gata) await reynaStadfang(() => finnaStadfang({ ...h, gata: leidr.nf }, deadline));
  await reynaStadfang(() => landeignLeit(`${h.gata} ${h.husnr}${h.bokst ? h.bokst : ''}`, h.postnr, h.husnr, deadline, h.gata));
  if (altGata) await reynaStadfang(() => landeignLeit(`${altGata} ${h.husnr}${h.bokst ? h.bokst : ''}`, h.postnr, h.husnr, deadline, altGata));
  if (!st) {
    // Villa í skránni er ekki tómt safn. Næsta opnun má reyna aftur.
    if (stadfangVilla) {
      return { error: 'Staðfangaskrá svaraði ekki', eign: null, reynaAftur: true };
    }
    const mapis = MAPIS.some((m) => h.postnr && m.postnr.includes(h.postnr));
    return {
      error: 'Fann ekki heimilisfangið í Staðfangaskrá HMS',
      eign: null,
      ...(mapis ? { mapisBeint: true, athugasemd: 'engin teikning fannst', teikningar: { fjoldi: 0, flokkar: teljaFlokka([]) } } : {}),
    };
  }

  const postnr = Number(st.POSTNR) || h.postnr || null;
  const oviss = !!st.OVISS;
  // Óviss lóð: merking lóðarinnar sjálfrar („Borgartún 8-16A"), ekki húsnúmerið sem beðið var um.
  const label = oviss
    ? String(st.VEF_BIRTING || '').replace(/\s*\(.*$/, '').trim() || `${h.gata} ${h.husnr}`
    : `${st.HEITI_NF || h.gata} ${st.HUSNR || h.husnr}${st.BOKST ? String(st.BOKST).toUpperCase() : ''}`;
  const hm = heimildFyrir(postnr, st.SVFNR);
  const eign = {
    landnr: Number(st.LANDNR), heitinr: st.HEINUM ? Number(st.HEINUM) : null, postnr, label,
    gata: st.HEITI_NF || h.gata, husnr: st.HUSNR || h.husnr, svfnr: st.SVFNR != null ? String(st.SVFNR) : null, svf: hm.svf, heimildNafn: hm.nafn,
    oviss,
  };
  const turbopaint = `${TURBOPAINT}?leit=${encodeURIComponent(label)}`;

  if (!hm.heimild) {
    return { eign, tillogur: {}, teikningar: { fjoldi: 0, flokkar: teljaFlokka([]) }, heimild: null, turbopaint, athugasemd: 'engin teikning fannst' };
  }
  if (hm.bein) {
    const merkja = (svar) => { svar.mapisBeint = true; return svar; };
    if (!eign.heitinr) {
      return merkja({ eign, tillogur: {}, teikningar: { fjoldi: 0, flokkar: teljaFlokka([]) }, heimild: hm.nafn, turbopaint, athugasemd: 'engin teikning fannst' });
    }
    let results;
    try {
      results = await mapisTeikningarBeint(eign.landnr, eign.heitinr, hm, deadline);
    } catch (e) {
      const timi = e && (e.name === 'TimeoutError' || e.name === 'AbortError');
      // Tími eða bilun er ekki „engin teikning“. mapisBeint er sleppt svo næsta opnun sæki aftur.
      return { eign, tillogur: {}, teikningar: null, heimild: hm.nafn, turbopaint, error: timi ? 'Teikningaþjónustan svaraði ekki í tæka tíð' : ((e && e.message) || 'Náði ekki í teikningasafnið'), reynaAftur: true };
    }
    const flokkar = teljaFlokka(results);
    const { tillogur, teikningar } = tillogurUrTeikningum(results, oviss ? null : label);
    teikningar.flokkar = flokkar;
    const svar = {
      eign, tillogur, teikningar, flokkar, results,
      heimild: results.length ? lysaHeimild(hm.nafn, teikningar, label) : `${hm.nafn} · engar teikningar skráðar`,
      turbopaint,
      mapisBeint: true,
    };
    if (!results.length) svar.athugasemd = 'engin teikning fannst';
    return svar;
  }
  const q = hm.heimild === 'reykjavik'
    ? `landnr=${eign.landnr}`
    : `landnr=${eign.landnr}&heitinr=${eign.heitinr || 0}&svf=${hm.svf}`;
  let d;
  try {
    const r = await fetch(`${KJARNI}?${q}`, { headers: { 'User-Agent': 'Slokkvitaeki-banner/1.0' }, signal: frestur(deadline, 25000) });
    d = await r.json();
    if (!r.ok || d.error) return { eign, tillogur: {}, teikningar: null, heimild: hm.nafn, turbopaint, error: d.error || ('Teikningaþjónustan svaraði ' + r.status), reynaAftur: true };
  } catch (e) {
    const timi = e && (e.name === 'TimeoutError' || e.name === 'AbortError');
    return { eign, tillogur: {}, teikningar: null, heimild: hm.nafn, turbopaint, error: timi ? 'Teikningaþjónustan svaraði ekki í tæka tíð' : 'Náði ekki í teikningaþjónustuna', reynaAftur: true };
  }
  const { tillogur, teikningar } = tillogurUrTeikningum(d.results, oviss ? null : label);
  // Tómur listi frá map.is er tortryggilegur (Garðatorg 7 skilaði 0 í stað ~1050 einu
  // sinni 14.09.2026) — svarið er gefið en merkt reynaAftur og ekki geymt í minni,
  // svo bannerinn spyrji aftur (hann hættir eftir þrjár tilraunir).
  const tomt = hm.heimild === 'map.is' && teikningar.fjoldi === 0;
  if (oviss) {
    // Lóðin er ágiskun — teikningarnar má skoða, en engar tillögur í reitina.
    return { eign, tillogur: {}, teikningar, results: d.results || [], heimild: `${hm.nafn} · ${h.gata} ${h.husnr} er ekki í Staðfangaskrá; næsta lóð er ${label} (${teikningar.fjoldi} teikningar) — engar tillögur`, turbopaint };
  }
  return { eign, tillogur, teikningar, results: d.results || [], heimild: teikningar.fjoldi ? lysaHeimild(hm.nafn, teikningar, label) : `${hm.nafn} · engar teikningar skráðar`, turbopaint, ...(tomt ? { reynaAftur: true, tomt: true } : {}) };
}

export default async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  const _hlid = await Hlid.vefHlid(req); if (_hlid) return _hlid;
  const url = new URL(req.url);
  const heimilisfang = (url.searchParams.get('heimilisfang') || '').normalize('NFC').trim();
  if (heimilisfang.length < 4) return json({ error: 'heimilisfang vantar' }, 400);
  // Bjagað stafasett (U+FFFD): „N�b�lavegi 4" var geymt varanlega sem „Ástún 4" (02.11.2026). Slíkt heimilisfang er ógilt, ekki ágiskun.
  if (heimilisfang.includes('�')) return json({ error: 'Heimilisfangið barst með röngu stafasetti (UTF-8 vantar)', ogilt: true }, 400);
  const lykill = heimilisfang.toLowerCase();
  const gamalt = minni.get(lykill);
  if (gamalt && Date.now() - gamalt.t < MINNI_MS) return json(gamalt.v);
  // varanlega skyndiminnið: lifir kalt tilvik og er sameiginlegt öllum vélum
  const geymt = await lesaVaranlegt(lykill);
  if (geymt && !ovissRong(geymt, heimilisfang)) {
    const ut = Smamynd.svar(geymt);   // eldri raðir bera útrunnar FotoWeb-cache-slóðir
    minni.set(lykill, { t: Date.now(), v: ut }); return json(ut);
  }
  try {
    const v = Smamynd.svar(await husUpplysingar(heimilisfang));   // cache-slóðir eru aldrei geymdar
    v.utgafa = UTGAFA;
    if ((!v.error || v.eign) && !v.reynaAftur) {
      minni.set(lykill, { t: Date.now(), v });
      await skrifaVaranlegt(lykill, heimilisfang, v);   // aðeins raunveruleg svör eru geymd
    }
    return json(v, v.ogilt ? 400 : v.error && !v.eign ? 404 : 200);
  } catch (e) {
    return json({ error: 'Uppfletting mistókst: ' + (e && e.message ? e.message : e) }, 502);
  }
};
