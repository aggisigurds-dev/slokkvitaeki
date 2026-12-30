#!/usr/bin/env node
'use strict';
/* KREDITFÆRT OG ALDREI ENDURGERT — reikningur felldur niður en réttur reikningur kom aldrei í staðinn.
 * Búinn til: 07.11.2026. Mæling: sýnan `v_kredit_an_endurgerdar` — úr leitinni 07.11.2026 þar sem um milljón lá úti og
 *   133 staðir biðu skoðunar. Leitin var handvirk; nú er hún vörður.
 * Ver gegn gildrunni: viðskiptavinur er kreditfærður (til leiðréttingar) en ný sala er aldrei gerð, svo upphæðin er hvorki rukkuð né afskrifuð af ásetningi.
 * Hönnun: BASELINE, EKKI ALGILD TALA. Rauður AÐEINS ef NÝ tilvik bætast við umfram grunnlínuna; gamla skuldin er
 *   nafngreindur listi í tools/_grunnlina-syn.json (kjarni: _grunnlina-syn.cjs). Read-only — skrifar aldrei í gögn.
 * Endurstilla grunnlínu: uppfæra fastana hér og keyra  node tools/audit-kredit-an-endurgerdar.cjs --skra-grunnlinu
 */
// ── GRUNNLÍNA (mæld 08.11.2026) ─────────────────────────────────────────────────
/* 22 → 27 og 992.163 → 1.087.220 kr. Talan HÆKKAÐI af því að sýnin var LEIÐRÉTT, ekki af því
 * að ný kredit hafi orðið til. Hún útilokaði `status = 'draft'` en það gildi er EKKI til í
 * `solur` (final 1022 · drog 69 · void 56). DRAG taldist því gild endurgerð og FALDI fimm
 * raðir þar sem reikningurinn var aldrei endurgerður í raun.
 *
 * LESTU `endurgerd_greidd` ÁÐUR EN ÞÚ SEGIR AÐ FÉ SÉ ÚTI: 8 af 27 bera endurgerð sem var
 * greidd. Hinar 19 (625.370 kr) eru heldur ekki allar útistandandi — Þangbakki (190.987) má
 * EKKI rukka (verkið var aldrei unnið) og Strandasel (39.638) er afgreitt: Agnar 20.09.2026
 * „leyfa þessu að vera … Ekki spyrja aftur." Talan hér er mælikvarði, ekki krafa. */
/* 27 → 28 og 1.087.220 → 1.098.080 kr (09.11.2026): R-001273 Bílaþvottur Íslands (pos-sala 10.860 kr, 13:44) var felld niður með
 * kredit R-001274 (13:46) — Agnar 09.11.2026: „felldur niður, varð ekki sala". ÚRSKURÐUR: ekkert verður rukkað og ekkert er útistandandi;
 * röðin er skráð í grunnlínuna (tools/_grunnlina-syn.json) og er því ekki ný næst. */
/* 24.12.2026 — grunnlínan er ÓBREYTT, en tilvik sem gögnin sanna að sé frágengið fellir ekki. Sýnin leitar að nýrri sölu á
 * SÖMU kt sem varð til EFTIR kreditið. Hún sér því ekki verk sem fluttist á nýjan greiðanda, reikning sem var endurgerður
 * nokkrum mínútum á UNDAN kreditinu, né ógilta kreditnótu. Allar sjö raðirnar sem felldu vörðinn voru af þeirri gerð:
 *   ógilt nóta        R-001341 (nótan R-001373 er void; reikningurinn stendur og er greiddur)
 *   sama verk annars staðar   R-001286 og R-001450 → R-001370 · R-001340 → R-001341 · R-001390 → R-001583
 *   prófunarreikningar        R-001434, R-001435 (heiti „PRÓFUN …", báðar hliðar faldar)
 * Sönnunin er lesin í hverri keyrslu: sé R-001370 kreditfærður á morgun verða R-001286 og R-001450 rauðir aftur. */
const BASELINE_DAGS = '09.11.2026';
const BASELINE_TALA = 28;
const BASELINE_UPPHAED = 1098080;   // kr (null = sýnan geymir enga fjárhæð)

const { keyra, kr } = require('./_grunnlina-syn.cjs');
const lykill = r => r.num + '|' + r.kredit_num;

// Tækjalínur reiknings → „heiti án afsláttarmerkis" → fjöldi. Akstur og skýrslugerð greina ekki eitt verk frá öðru.
function taekjalinur(s) {
  const ut = new Map();
  for (const l of Array.isArray(s.linur) ? s.linur : []) {
    const d = String((l && l.desc) || '').replace(/\s*·\s*−?-?\d+([.,]\d+)?% afsl\..*$/, '').trim();
    if (!d || /^(Akstur|Skýrslugerð)/.test(d)) continue;
    ut.set(d, (ut.get(d) || 0) + Math.abs(Number(l.qty) || 0));
  }
  return ut;
}
/* Hreint fall: nýjar raðir sýnar + sölur sömu staða → Map(lykill → skýring). Aðeins það sem salan sjálf sannar. */
function skyra(nyjar, solur) {
  const eftirNum = new Map(solur.map(s => [s.num, s]));
  const kreditadar = new Set(solur.filter(s => s.is_credit && s.status === 'final').map(s => s.credit_of));
  const ut = new Map();
  for (const r of nyjar) {
    const s = eftirNum.get(r.num), k = eftirNum.get(r.kredit_num);
    if (!s || !k) continue;
    if (k.status === 'void') { ut.set(lykill(r), 'kreditnótan er ógilt, reikningurinn stendur'); continue; }
    if (/^PRÓFUN\b/.test(s.customer_nafn || '') && s.hidden && k.hidden) { ut.set(lykill(r), 'prófunarreikningur, falinn og bakfærður'); continue; }
    // 30.12.2026: Leiðréttingarglugginn (580) skráir sjálfur hvaða reikningur tók við. Hann verður til Á UNDAN kreditinu og línum getur
    // hafa fækkað (R-001638 → R-001701), svo hvorki sýnin né tækjalínurnar sjá hann. Standi hann er verkið rukkað.
    const nyr = (String(k.athugasemdir || '').match(/ný útgáfa (R-\d+)/) || [])[1], tok = nyr && eftirNum.get(nyr);
    if (tok && !tok.is_credit && tok.status === 'final' && !tok.hidden && !kreditadar.has(tok.id) && s.customer_kt && tok.customer_kt === s.customer_kt
      && Number(tok.samtals) >= 0.5 * Number(s.samtals)) { ut.set(lykill(r), 'endurgerður sem ' + nyr); continue; }
    const min = taekjalinur(s);
    if (!s.customer_id || !min.size) continue;
    const fjarl = x => Math.abs(Date.parse(x.created_at) - Date.parse(s.created_at));
    const n = solur.slice().sort((a, b) => fjarl(a) - fjarl(b)).find(n => n !== s && !n.is_credit && n.status === 'final' && !n.hidden && !kreditadar.has(n.id) && n.customer_id === s.customer_id
      && Math.abs(Date.parse(n.created_at) - Date.parse(s.created_at)) < 60 * 864e5
      && (l => [...min].every(([d, q]) => (l.get(d) || 0) >= q))(taekjalinur(n)));
    if (n) ut.set(lykill(r), 'sama verk stendur á ' + n.num);
  }
  return ut;
}
async function skyring(nyjar, saekja) {
  const SULUR = 'id,num,customer_id,customer_kt,customer_nafn,athugasemdir,linur,samtals,status,is_credit,credit_of,hidden,created_at';
  const num = [...new Set(nyjar.flatMap(r => [r.num, r.kredit_num]))];
  const a = await saekja('solur?select=' + SULUR + '&num=in.(' + num.join(',') + ')&limit=1000');
  const stadir = [...new Set(a.map(s => s.customer_id).filter(Boolean))];
  const b = stadir.length ? await saekja('solur?select=' + SULUR + '&created_at=gte.2026-09-01&customer_id=in.(' + stadir.join(',') + ')&order=id&limit=1000') : [];
  return skyra(nyjar, [...new Map(a.concat(b).map(s => [s.id, s])).values()]);
}
module.exports = { skyra };

if (require.main === module) keyra({
  syn: 'v_kredit_an_endurgerdar', merki: 'raðir',
  baselineTala: BASELINE_TALA, baselineUpphaed: BASELINE_UPPHAED, baselineDags: BASELINE_DAGS,
  lykill, skyring,
  upphaed: r => r.samtals,
  lysing: r => r.num + '  ' + r.customer_nafn + '  ' + kr(r.samtals) + '  kredit ' + r.kredit_num + ' ' + r.kredit_dags,
  gera: 'Endurgera söluna (réttan reikning) eða skrá úrskurð Agnars um að ekkert verði rukkað; athuga credit_of-tengingu.',
}).catch(e => { console.log('RED: audit sprakk: ' + e.message); process.exitCode = 1; });
