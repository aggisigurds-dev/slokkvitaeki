#!/usr/bin/env node
'use strict';
/* SKÝRSLA TIL, ENGINN REIKNINGUR — verk unnið og skýrsla gerð en ekkert rukkað.
 * Búinn til: 07.11.2026. Mæling: sýnan `v_verk_an_reiknings` — úr leitinni 07.11.2026 þar sem um milljón lá úti og
 *   133 staðir biðu skoðunar. Leitin var handvirk; nú er hún vörður.
 * Ver gegn gildrunni: unnið verk sem aldrei er rukkað af því enginn reikningur er stofnaður eftir skýrslu.
 * Hönnun: BASELINE, EKKI ALGILD TALA. Rauður AÐEINS ef NÝ tilvik bætast við umfram grunnlínuna; gamla skuldin er
 *   nafngreindur listi í tools/_grunnlina-syn.json (kjarni: _grunnlina-syn.cjs). Read-only — skrifar aldrei í gögn.
 * Endurstilla grunnlínu: uppfæra fastana hér og keyra  node tools/audit-verk-an-reiknings.cjs --skra-grunnlinu
 */
// ── GRUNNLÍNA (mæld 07.11.2026) ─────────────────────────────────────────────────
/* 24.12.2026 — grunnlínan óbreytt. Sýnin finnur reikning á kt eða grunnfélagi staðarins; greiði ANNAR fyrir verkið sér hún hann
 * ekki. Eina nýja röðin var af þeirri gerð: verkið er rukkað og greitt á kt annars félags og parið tengt þeim reikningi að
 * fyrirmælum Agnars 21.12.2026. Skýrsluparið (document_pairs) ber tenginguna, svo hún er lesin: par sama staðar og árs sem er
 * „klarad" MEÐ sölu sem er endanleg og ekki kreditfærð. Par án sölu skýrir ekkert. */
const BASELINE_DAGS = '07.11.2026';
const BASELINE_TALA = 29;
const BASELINE_UPPHAED = null;   // kr (null = sýnan geymir enga fjárhæð)

const { keyra } = require('./_grunnlina-syn.cjs');
const lykill = r => r.fyrirtaeki_id + '|' + r.ar + '|' + r.manudur;

/* Hreint fall: nýjar raðir + pör + sölurnar sem pörin vísa á (og kredit á þær) → Map(lykill → skýring). */
function skyra(nyjar, por, solur) {
  const kreditadar = new Set(solur.filter(s => s.is_credit && s.status === 'final').map(s => s.credit_of));
  const gild = new Map(solur.filter(s => !s.is_credit && s.status === 'final' && !kreditadar.has(s.id)).map(s => [s.id, s]));
  const ut = new Map();
  for (const r of nyjar) {
    const p = por.find(p => p.fyrirtaeki_id === r.fyrirtaeki_id && Number(p.year) === Number(r.ar) && p.status === 'klarad' && gild.has(p.solur_id));
    if (p) ut.set(lykill(r), 'skýrslan er pöruð við ' + gild.get(p.solur_id).num + ' (annar greiðandi)');
  }
  return ut;
}
async function skyring(nyjar, saekja) {
  const por = await saekja('document_pairs?select=fyrirtaeki_id,year,status,solur_id&status=eq.klarad&solur_id=not.is.null&fyrirtaeki_id=in.(' + [...new Set(nyjar.map(r => r.fyrirtaeki_id))].join(',') + ')&limit=1000');
  const ids = [...new Set(por.map(p => p.solur_id))].join(',');
  const solur = ids ? await saekja('solur?select=id,num,status,is_credit,credit_of&or=(id.in.(' + ids + '),credit_of.in.(' + ids + '))&limit=1000') : [];
  return skyra(nyjar, por, solur);
}
module.exports = { skyra };

if (require.main === module) keyra({
  syn: 'v_verk_an_reiknings', merki: 'raðir',
  baselineTala: BASELINE_TALA, baselineUpphaed: BASELINE_UPPHAED, baselineDags: BASELINE_DAGS,
  lykill, skyring,
  upphaed: null,
  lysing: r => '#' + r.fyrirtaeki_id + '  ' + r.nafn + '  ' + r.ar + '-' + r.manudur + '  ' + r.taeki + ' tæki',
  gera: 'Stofna reikning fyrir hverja skýrslu, eða skrá hvers vegna enginn á að koma (gjafaverk, innanhúss).',
}).catch(e => { console.log('RED: audit sprakk: ' + e.message); process.exitCode = 1; });
