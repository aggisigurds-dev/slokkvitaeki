#!/usr/bin/env node
/*
 * audit-uttekt-afslattarhopur-gogn.cjs — úttektarreikningar félaga í afsláttarhópi bera afsláttinn (gagnahlutinn).
 *
 * 14.10.2026: systurvörður audit-uttekt-afslattarhopur.cjs (kóðinn í vm). Hér er útkoman lesin:
 * hver `solur` með source='uttekt', status='final', frá 17.08.2026 (fyrsta úttekt eftir að hópar
 * komu inn), á félagi (`customer_id` = fyrirtaeki.id) sem ber VIRKAN `discount_tier_id`, verður að
 * hafa „afsl." í hverri Hleðslu-, Yfirferðar- og Nýtt-línu.
 * GRUNNLÍNA 0: R-000800/803/804/849/852 bera allar „afsl." í 23 af 23 slíkum línum (mælt 14.10.2026).
 *
 * Gildran „tómt svar úr RLS" (MAELINGAR.md): fáist engin félög með hóp er það RAUTT, ekki grænt —
 * 10 félög bera hópinn í dag (192, 193, 195–201, 1627).
 * Read-only. Notar publishable-lykilinn (sama og audit-eyddar-vorur).
 *
 * B-HLUTI (31.10.2026, allsherjar úttekt): vörðurinn þagði um þrjá nýja staði sem fóru á fullu verði af því hann las
 * AÐEINS discount_tier_id (10 félög) — en afsláttur flestra fjölstaða-félaga býr í fyrirtaeki.afslattur_pct (81 félag).
 * Nýr staður var stofnaður með afslattur_pct=0 meðan eldri staðir á sömu kennitölu voru með 15–25 %; rótin var lagfærð
 * 26.10 (19 staðir hækkaðir í einni færslu) en reikningarnir á undan stóðu. B-hlutinn les afslattur_pct og ber hvern
 * stað saman við systurstaði á SÖMU kennitölu:
 *   B1  lifandi staður með 0 % þar sem lifandi systurstaður hefur > 0 %  → RAUTT (stillingin sjálf er röng, grunnlína 0)
 *   B2  úttektarsala (source=uttekt, final, ekki kredit) án afsláttar (afslattur=0 og engin „afsl."-lína) á kt þar sem
 *       systurstaður fékk afslátt á reikningi (hvaða source sem er) sama dag eða fyrr → RAUTT ef ekki á grunnlínu.
 * GRUNNLÍNA B2 = þekktu tilvikin 31.10.2026. Hún má AÐEINS lækka (þegar Agnar hefur leyst tilvik með kredit/úrskurði) —
 * aldrei bæta númeri á hana til að fá grænt.
 *
 * 24.12.2026 — VÖRÐURINN LAS EINN STAF AF FJÓRUM. Hann sagði 44 línur á 11 reikningum rangar; 38 þeirra voru réttar.
 * „afsl." í línutexta er aðeins EIN leiðin sem afsláttur berst á reikning. Hinar þrjár eru lesnar núna:
 *   solur.afslattur > 0            afslátturinn tekinn af heildinni (R-000754, 903, 1070, 1224, 1398)
 *   lína.discount_pct > 0          prósenta á línunni sjálfri (R-001334)
 *   einingarverð ≤ fast verð hóps  Heimaleiga greiðir 2.000 fyrir yfirferð; þar er engin prósenta til (R-001334, 1587)
 * Að auki:
 *   • Hópurinn gildir ekki aftur í tímann: A-hlutinn dæmir sölu aðeins hafi hún orðið til EFTIR að hópurinn var stofnaður.
 *     Fimm hópanna urðu til 09.12.2026 upp úr afslattur_pct. Það sem þeir hefðu átt að grípa fyrr grípur B2, sem telur
 *     nú systurstaði í SAMA HÓPI með og ekki aðeins á sömu kt — annars hyrfi R-001125 (Steypustöðin, önnur kt).
 *   • Kreditfærð sala er felld niður og er ekki dæmd.
 *   • B1 les hópinn líka: staður í hópi er ekki „0 %" þótt afslattur_pct sé 0, og staður utan hóps er það þótt systirin
 *     beri hóp í stað prósentu.
 *   • B2 ber saman EFTIR TEGUND (vara · hleðsla · yfirferð): systurreikningur sannar aðeins afslátt í þeirri tegund þar
 *     sem HVER lína hans ber hann. Stök lína á −50 % (R-001463) eða úttekt á inneign (−100 %, R-001360) er ekki kjör.
 *     Beri staðurinn sjálfur kjör í tegundinni (afslattur_pct eða hóp) nægir afsláttur systur í HVAÐA tegund sem er —
 *     annars hyrfu R-001071 og R-000996, þar sem 15 % eru skráð á staðinn og fóru ekki á reikninginn.
 * Dómurinn er í daema() og er prófaður á tilbúnum gögnum: test/vordur-afslattarhopur.test.cjs.
 */
const SUPA = 'https://osfdzskyvisifcwyjkuk.supabase.co';
const KEY = 'sb_publishable_YVpznM5EK01qOdevQwOcIg_rMjTkT7f';
const FRA_B = '2026-06-01';
// B2-grunnlína (31.10.2026). Hver lína: númer → hvers vegna það stendur. Má aðeins styttast.
const GRUNNLINA_B2 = {
  'R-001132': 'Steypustöðin Selfossi, 25 % (19.156 kr) — greiddur 22.10 (Payday 404). Agnar hafnaði kreditfærslu 08.11.2026 (mál #1543); stendur',
  'R-001071': 'Hertz Flugvellir 11, 15 % (17.108 kr) — greiddur 20.11 (Payday 369), bíður úrskurðar Agnars',
  'R-000996': 'Pitstop Suðurhella, 15 % (6.843 kr) — greiddur 30.09 (Payday 334), bíður úrskurðar Agnars',
  'R-000670': 'Center Hótel Skjaldbreið 03.08 — systurreikningur R-000668 sama dag bar „afsl."; ómetið (fannst 31.10)',
  // R-001264 fór af listanum 24.12.2026: kreditfærður (R-001366) og endurgerður, svo hann er ekki lengur dæmdur.
};

const tala = v => Number(v) || 0;
const kt10 = x => { const d = String(x || '').replace(/\D/g, ''); return d.length === 10 && d !== '9999999999' ? d : null; };

// Hvaða flokkur línu er: 'hledsla' | 'yfirferd' | 'vara', eða null (akstur, skýrslugerð, vinna, uppsetning — bera ekki kjör).
function tegund(d) {
  const forskeyti = /^(Hleðsla|Yfirferð|Nýtt) ·/.exec(d);   // úttektin merkir línuna; í búðarsölu er tegundin í heitinu
  if (forskeyti) return { 'Hleðsla': 'hledsla', 'Yfirferð': 'yfirferd', 'Nýtt': 'vara' }[forskeyti[1]];
  if (/hleðsla/i.test(d)) return 'hledsla';
  if (/yfirfer[ðd]/i.test(d)) return 'yfirferd';
  if (/^(Akstur|Skýrslugerð|Uppsetning|Vinna|Útkall|Förgun|Afsláttur)/i.test(d)) return null;
  return 'vara';
}
// Kjör hópsins á línuna: { pct, verd }. Textinn ræður flokknum, eins og í verðskránni.
function kjor(h, d) {
  const k = (a) => ({ pct: tala(h[a + '_pct']) || (a === 'hardware_purchase' ? 0 : tala(h.general_service_pct)), verd: tala(h[a + '_verd']) });
  const t = tegund(d);
  if (t === 'hledsla') return k('ext_refill');
  if (t === 'yfirferd') return k(/slang|kefl/i.test(d) ? 'hose_service' : /skynjar/i.test(d) ? 'detector_service' : 'ext_service');
  return t === 'vara' ? k('hardware_purchase') : { pct: 0, verd: 0 };
}
// Ber línan afslátt? Fjórar leiðir, sjá hausinn.
function berAfslatt(l, sala, hopur) {
  const d = String((l && l.desc) || ''), verd = tala(l && l.unit_price_ex_vat);
  if (/afsl\./.test(d) || tala(l && l.discount_pct) > 0 || tala(sala.afslattur) > 0) return true;
  const fast = hopur ? kjor(hopur, d).verd : 0;
  return fast > 0 && verd <= fast + 1;
}
const linur = s => (Array.isArray(s.linur) ? s.linur : []);

/* Hreinn dómur á gögnum: { fy, hopar, solur } → { a, b1, b2, thekkt, studlar, taldar, idHopi }. Sækir ekkert. */
function daema({ fy, hopar, solur }, grunnlina = GRUNNLINA_B2) {
  const H = new Map(hopar.filter(h => h.virkt !== false).map(h => [h.id, h]));
  const F = new Map(fy.map(f => [f.id, f]));
  const hopurF = f => (f && H.get(f.discount_tier_id)) || null;
  const gefur = h => !!h && Object.keys(h).some(k => /_(pct|verd)$/.test(k) && tala(h[k]) > 0);
  const nafn = f => '„' + String((f && f.nafn) || '').slice(0, 45) + '"';

  const kreditadar = new Set(solur.filter(s => s.is_credit && s.credit_of).map(s => s.credit_of));
  const gildar = solur.filter(s => !s.is_credit && !kreditadar.has(s.id));

  // A: félag í hópi, sala eftir að hópurinn varð til, lína í flokki sem hópurinn gefur kjör á.
  const a = []; let taldar = 0;
  for (const s of gildar) {
    const h = hopurF(F.get(s.customer_id));
    if (s.source !== 'uttekt' || !h || s.created_at < h.created_at) continue;
    for (const l of linur(s)) {
      const d = String((l && l.desc) || '');
      if (!/^(Hleðsla|Yfirferð|Nýtt) ·/.test(d)) continue;
      const k = kjor(h, d);
      if (!k.pct && !k.verd) continue;
      taldar++;
      if (!berAfslatt(l, s, h)) a.push(s.num + ' (fyrirtaeki ' + s.customer_id + '): „' + d.slice(0, 70) + '" á ' + tala(l.unit_price_ex_vat));
    }
  }

  // B1: lifandi staður án kjara þar sem lifandi systurstaður á sömu kt hefur þau (prósentu eða hóp).
  const hefurKjor = f => tala(f.afslattur_pct) > 0 || gefur(hopurF(f));
  const perKt = new Map();
  for (const f of fy) { const k = kt10(f.kennitala); if (k && !f.deleted_at) perKt.set(k, (perKt.get(k) || []).concat(f)); }
  const b1 = []; let studlar = 0;
  for (const [k, g] of perKt) {
    const med = g.filter(hefurKjor);
    if (g.length < 2 || !med.length) continue;
    studlar++;
    for (const f of g) if (!hefurKjor(f)) {
      const m = med[0], h = hopurF(m);
      b1.push('fyrirtaeki ' + f.id + ' ' + nafn(f) + ' án afsláttar — systurstaður á kt ' + k + ' hefur ' + (tala(m.afslattur_pct) > 0 ? tala(m.afslattur_pct) + ' %' : 'hópinn „' + h.tier_name + '"'));
    }
  }

  // B2: úttekt án nokkurs afsláttar þar sem systir (sama kt eða sami hópur) fékk hann áður í sömu tegund.
  const ktS = s => kt10((F.get(s.customer_id) || {}).kennitala) || kt10(s.customer_kt);
  const tegundir = s => { // tegund → bera ALLAR línur hennar afslátt undir 100 %?
    const h = hopurF(F.get(s.customer_id)), ut = {};
    for (const l of linur(s)) {
      const t = tegund(String((l && l.desc) || ''));
      if (!t) continue;
      const ok = berAfslatt(l, s, h) && tala(l.unit_price_ex_vat) > 0;
      ut[t] = t in ut ? ut[t] && ok : ok;
    }
    return ut;
  };
  const T = new Map(gildar.map(s => [s, tegundir(s)]));
  const b2 = [], thekkt = [];
  for (const x of gildar) {
    if (x.source !== 'uttekt') continue;
    const fx = F.get(x.customer_id), hx = hopurF(fx), k = ktS(x);
    if (linur(x).some(l => berAfslatt(l, x, hx))) continue;
    const vantar = new Set(); let eiginKjor = false;
    for (const l of linur(x)) {
      const d = String((l && l.desc) || ''), t = tegund(d);
      if (!t || !(tala(l.unit_price_ex_vat) > 0)) continue;
      vantar.add(t);
      const kj = hx ? kjor(hx, d) : { pct: 0, verd: 0 };
      if (tala(fx && fx.afslattur_pct) > 0 || kj.pct || kj.verd) eiginKjor = true;
    }
    if (!vantar.size) continue;
    const sys = gildar.filter(y => y !== x && y.customer_id !== x.customer_id && y.created_at <= x.created_at
      && ((k && ktS(y) === k) || (hx && hopurF(F.get(y.customer_id)) === hx)) && (eiginKjor ? Object.values(T.get(y)).some(Boolean) : [...vantar].some(t => T.get(y)[t])));
    if (!sys.length) continue;
    const lina = x.num + ' (fyrirtaeki ' + x.customer_id + ' ' + nafn(F.get(x.customer_id)) + ', ' + String(x.created_at).slice(0, 10)
      + ') án afsláttar — systurreikningur ' + sys.slice(0, 3).map(y => y.num).join(', ') + ' bar afslátt' + (eiginKjor ? ' og staðurinn ber sjálfur kjör' : ' í sömu tegund');
    (grunnlina[x.num] ? thekkt : b2).push(lina + (grunnlina[x.num] ? '. Skráð: ' + grunnlina[x.num] : ''));
  }
  return { a, b1, b2, thekkt, studlar, taldar, idHopi: fy.filter(f => hopurF(f)).length };
}

async function allar(slod) {
  let out = [];
  for (let fra = 0; ; fra += 1000) {
    const r = await fetch(`${SUPA}/rest/v1/${slod}&offset=${fra}&limit=1000`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } });
    if (!r.ok) throw new Error(slod.split('?')[0] + ' HTTP ' + r.status);
    const d = await r.json();
    if (!Array.isArray(d)) throw new Error(slod.split('?')[0] + ' skilaði ekki fylki');
    out = out.concat(d);
    if (d.length < 1000) return out;
  }
}
async function saekja() {
  return {
    fy: await allar('fyrirtaeki?select=id,nafn,kennitala,afslattur_pct,discount_tier_id,deleted_at&order=id'),
    hopar: await allar('discount_tiers?select=*&order=id'),
    solur: await allar('solur?select=id,num,customer_id,customer_kt,afslattur,linur,is_credit,credit_of,source,created_at&status=eq.final&created_at=gte.' + FRA_B + '&order=num'),
  };
}
module.exports = { daema, saekja, GRUNNLINA_B2 };

if (require.main === module) (async () => {
  const gogn = await saekja();
  // Gildran „tómt svar úr RLS" (MAELINGAR.md): tómt er RAUTT, aldrei grænt.
  if (!gogn.fy.some(f => f.discount_tier_id) || !gogn.hopar.length || !gogn.solur.length) {
    console.log('RED: engin félög í afsláttarhópi, engir hópar eða engar sölur lásust — RLS eða lykill? Vörðurinn getur ekki dæmt.');
    process.exitCode = 1; return;
  }
  const D = daema(gogn);
  D.a.forEach(b => console.log('  ✗ A ' + b));
  D.b1.forEach(b => console.log('  ✗ B1 ' + b));
  D.b2.forEach(b => console.log('  ✗ B2 ' + b));
  D.thekkt.forEach(b => console.log('  · þekkt, óleiðrétt: ' + b));
  if (D.a.length) console.log('RED: ' + D.a.length + ' úttektarlína/-línur hjá félagi í afsláttarhópi á fullu verði.');
  if (D.b1.length) console.log('RED: ' + D.b1.length + ' lifandi staður/staðir án afsláttar þar sem systurstaður á sömu kt hefur hann — næsti reikningur fer á fullu verði.');
  if (D.b2.length) console.log('RED: ' + D.b2.length + ' NÝ úttektarsala/-sölur án afsláttar þar sem systurstaður fékk hann í sömu tegund.');
  if (D.a.length || D.b1.length || D.b2.length) { process.exitCode = 1; return; }
  console.log('✅ GRÆNT úttekt-afsláttarhópur (gögn): ' + D.idHopi + ' félög í hópi, ' + D.taldar + ' línur með kjörum · ' + D.studlar + ' fjölstaða-kt með afslátt, enginn staður útundan · '
    + D.thekkt.length + ' þekkt óleiðrétt.');
})().catch(e => { console.log('RED: vörðurinn hrundi — ' + (e && e.message || e)); process.exitCode = 1; });
