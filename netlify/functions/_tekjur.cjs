// _tekjur.cjs — EIN skilgreining á tekjum hvors félags (lota 4 „Fjármál í beinni", 17.11.2026).
// Notað af tekjur-beint.cjs (flísarnar á Tekjum og Bókhaldi) og _radgjafinn.cjs (markmiðsröndin). Hreinar reglur, ekkert net.
//
// SLÖKKVITÆKI — solur, status=final, upphaed_an_vsk (án VSK, eftir afslátt), eftir created_at-mánuði.
//   • Kreditnótur eru neikvæðar og DRAGAST FRÁ í sínum mánuði.
//   • Bakfærðar (void) sölur og drög teljast ALDREI.
//   • Kreditnóta sem vísar á BAKFÆRÐA sölu telst ekki heldur: upprunasalan er þegar úti, annars dregst sama salan frá
//     tvisvar. Mælt 17.11.2026: 4 slíkar nótur, −372.711 kr án VSK (gagnavilla — salan bæði bakfærð og kreditfærð).
//   • solur hefst 04.05.2026 (yfirtakan). Eldri mánuðir eru í stolpi_reikningar (fyrri eigandi) og teljast hér ÓMÆLDIR.
// BRUNAHÓLF — Payday-reikningar (invoices, source=payday), status PAID eða SENT, hofudstoll (án VSK), eftir ÚTGÁFUDEGI.
//   • CANCELLED og CREDIT jafnast út í Payday (jafnmargar raðir, sama upphæð) og teljast hvorugar.
//   • Útgáfudagur, ekki gjalddagi: septemberverk sem er reikningsfært 30.09 er septembertekja þótt gjalddaginn sé í október
//     (VSK-tímabil fylgir útgáfudegi). Gjalddagi er aðeins varaleið þar sem útgáfudag vantar (7 af 395 röðum, allar fyrir 2026).
//   • NLSH: Payday-reikningurinn er 95 % — 5 % öryggisfé er haldið eftir og telst ekki fyrr en það er reikningsfært.
// KREDITNÓTUR MIÐAST VIÐ DAGSETNINGU FRUMSÖLUNNAR (Agnar 22.11.2026: „0 fellur bara út“) í slokkvitaekiManudirFrumsala() hér að neðan —
//   nóta (credit_of → frumsala) telst í mánuði frumsölunnar, svo salan og nótan jafnast út í sama mánuði (tekjur og fjöldi tækja).
//   slokkvitaekiManudir() (nóta í sínum mánuði) er ÓBREYTT og enn notað af Ráðgjafanum (markmiðsröndin) — hún má ekki breytast fyrr en
//   Agnar og Tony Stark samþykkja nýja grunnlínu. Skjáir Tekjur í beinni nota nýju regluna.
// Félögin eru ALDREI lögð saman hér. Hvert þeirra er sér röð á skjánum.
'use strict';

const SL_FRA = '2026-05';
const kr = (n) => Math.round(Number(n) || 0);
const manudur = (s) => String(s || '').slice(0, 7);

function slokkvitaekiGildar(rows, voidIds) {
  const v = new Set((voidIds || []).map(String));
  return (rows || []).filter((r) => r && r.status === 'final' && !(r.credit_of != null && v.has(String(r.credit_of))));
}

// → { 'YYYY-MM': kr } án VSK
function slokkvitaekiManudir(rows, voidIds) {
  const ut = {};
  for (const r of slokkvitaekiGildar(rows, voidIds)) {
    const m = manudur(r.created_at);
    if (!m) continue;
    ut[m] = (ut[m] || 0) + (Number(r.upphaed_an_vsk) || 0);
  }
  return ut;
}

// → { man:{ 'YYYY-MM': kr }, kredit_an_frumsolu }  Kreditnóta (credit_of) á mánuð frumsölunnar: úr `rows` eða `frumsolur` ([{id, created_at}], sótt sér
// þegar frumsalan er eldri en lesturinn). Finnist hún ekki — eða röð er is_credit án credit_of — heldur nótan eigin mánuði og er TALIN
// í kredit_an_frumsolu (aldrei þögult). Kreditnóta á bakfærða sölu telst ekki (slokkvitaekiGildar), eins og áður.
function slokkvitaekiManudirFrumsala(rows, voidIds, frumsolur) {
  const dagur = new Map();
  for (const f of frumsolur || []) if (f && f.id != null) dagur.set(String(f.id), f.created_at);
  for (const r of rows || []) if (r && r.id != null) dagur.set(String(r.id), r.created_at);
  const ut = {};
  let an = 0;
  for (const r of slokkvitaekiGildar(rows, voidIds)) {
    let d = r.created_at;
    if (r.credit_of != null) { const f = dagur.get(String(r.credit_of)); if (f) d = f; else an++; }
    else if (r.is_credit === true) an++;
    const m = manudur(d);
    if (!m) continue;
    ut[m] = (ut[m] || 0) + (Number(r.upphaed_an_vsk) || 0);
  }
  return { man: ut, kredit_an_frumsolu: an };
}

const BH_STODUR = new Set(['PAID', 'SENT']);
const bhDags = (r) => r.utgafudagur || r.gjalddagi || null;
function brunaholfManudir(rows) {
  const ut = {};
  for (const r of rows || []) {
    if (!r || (r.source && r.source !== 'payday') || (r.status && !BH_STODUR.has(r.status))) continue;
    const m = manudur(bhDags(r));
    if (!m) continue;
    ut[m] = (ut[m] || 0) + (Number(r.hofudstoll) || 0);
  }
  return ut;
}

const summa = (man, fra, til) => Object.keys(man).filter((m) => m >= fra && m <= til).reduce((a, m) => a + man[m], 0);
function fyrriMan(m) {
  const [y, mm] = m.split('-').map(Number);
  const d = new Date(Date.UTC(y, mm - 2, 1));
  return d.toISOString().slice(0, 7);
}

// Mánuður til dags, ár til dags og síðasti heili mánuður. `fraMan` = fyrsti mælanlegi mánuður (Slökkvitæki: 2026-05).
function tolur(man, nuIso, fraMan) {
  const m = manudur(nuIso), ar = m.slice(0, 4), fm = fyrriMan(m);
  const arFra = fraMan && fraMan > ar + '-01' ? fraMan : ar + '-01';
  return {
    manudur: m,
    manudur_til_dags: kr(summa(man, m, m)),
    fyrri_manudur: fraMan && fm < fraMan ? null : kr(summa(man, fm, fm)),
    fyrri_man: fm,
    ar_til_dags: kr(summa(man, arFra, m)),
    ar_fra: arFra,
  };
}

// Framlegð vöru — aðeins línur sem bera product_id með skráðu kostnaðarverði (vorur.kostnadarverd > 0).
// Línuverð er fyrir söluafslátt (afsláttur á sölu liggur ekki í línum), svo talan er efri mörk. Kreditnótur sleppt.
function framlegdVoru(rows, kostnadarverd) {
  const k = kostnadarverd || {};
  let alls = 0, medK = 0, kostn = 0;
  for (const r of rows || []) {
    if (!r || r.status !== 'final' || r.credit_of != null) continue;
    for (const l of Array.isArray(r.linur) ? r.linur : []) {
      const q = l.qty != null ? Number(l.qty) || 0 : 1, p = Number(l.unit_price_ex_vat) || 0, v = q * p;
      alls += v;
      const kv = l.product_id != null ? Number(k[String(l.product_id)]) || 0 : 0;
      if (kv > 0) { medK += v; kostn += q * kv; }
    }
  }
  return {
    sala_alls: kr(alls), sala_med_kostnadarverd: kr(medK), kostnadarverd: kr(kostn),
    framlegd: kr(medK - kostn), thak_pct: alls > 0 ? Math.round((1000 * medK) / alls) / 10 : null,
  };
}

// Hagnaður = tekjur síðasta heila mánaðar − launakostnaður − annar kostnaður.
// Annar kostnaður: handslegin tala Agnars ef hún er til, annars INNKAUP án VSK úr Bókhaldi Brunahólfs (innkaup = { kr, skjol }).
// „Eftir innkaup" (framlegd_eftir_innkaup) = tekjur − innkaup; mælist án nokkurrar innsláttar. Vanti forsendu er talan
// ÓMÆLD (null) — aldrei 0 og aldrei giskuð.
const FORSENDUR = { laun: 'launakostnaður á mánuði (með launatengdum gjöldum)', annar: 'annar kostnaður á mánuði (innkaup, leiga, bílar, tryggingar …)' };
function hagnadur(tekjurMan, f, innkaup) {
  const fs = f || {};
  const gilt = (x) => x !== null && x !== undefined && x !== '' && Number.isFinite(Number(x)) && Number(x) >= 0;
  const ink = innkaup && innkaup.kr != null && Number.isFinite(Number(innkaup.kr)) ? { kr: kr(innkaup.kr), skjol: Number(innkaup.skjol) || 0 } : null;
  const annarHand = gilt(fs.annar);
  const annar = annarHand ? Number(fs.annar) : (ink ? ink.kr : null);
  const grunnur = {
    framlegd_eftir_innkaup: tekjurMan != null && ink ? kr(tekjurMan - ink.kr) : null,
    innkaup: ink,
    innkaup_omaelt: (innkaup && innkaup.omaelt) || null,
    annar_heimild: annarHand ? 'handskrad' : (ink ? 'bokhald' : null),
  };
  const vantar = [];
  if (tekjurMan == null) vantar.push('tekjur síðasta mánaðar');
  if (!gilt(fs.laun)) vantar.push(FORSENDUR.laun);
  if (annar == null) vantar.push(FORSENDUR.annar);
  // forsendur.annar ber AÐEINS handslegnu töluna — mælda talan má aldrei forfyllast í innsláttarreitinn (þá yrði hún fryst sem handslegin).
  const forsendur = { laun: gilt(fs.laun) ? kr(fs.laun) : null, annar: annarHand ? kr(fs.annar) : null };
  if (vantar.length) return Object.assign({ kr: null, vantar, forsendur }, grunnur);
  return Object.assign({ kr: kr(tekjurMan - Number(fs.laun) - annar), vantar: [], forsendur, skrad: fs.skrad || null }, grunnur);
}

module.exports = { SL_FRA, kr, manudur, slokkvitaekiGildar, slokkvitaekiManudir, slokkvitaekiManudirFrumsala, brunaholfManudir, tolur, fyrriMan, framlegdVoru, hagnadur, FORSENDUR };
