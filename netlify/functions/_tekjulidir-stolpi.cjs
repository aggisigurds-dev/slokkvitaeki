// _tekjulidir-stolpi.cjs — Stólpa-reikningar fyrir mánuðina ÁÐUR en `solur`-lesturinn byrjar (T.SL_FRA = '2026-05',
// sjá _tekjur.cjs: „Eldri mánuðir eru í stolpi_reikningar … og teljast hér ÓMÆLDIR"). Agnar 13.12.2026: „tól sem
// getur lesið fyrri hluta ársins 2026 frá stólpa reikningunum til að fá skiptinguna á hvaðan tekjurnar komu".
//
// Býr til „sýndar-sölur" (sama lögun og raðir úr `solur`) úr reikningslinur (þegar lesnar beint af Stólpa-PDF-um af
// hleðsluáætlun-vélinni, brunaholf/hledsluaaetlun.html — sjá brunaholf/sql/2026-09-12_hledsluaaetlun.sql) svo þær
// geti runnið GEGNUM ÓBREYTT flokkaLinu()/tekjulidir() í _tekjulidir.cjs — sama flokkunarfall, engin tvöföld regla.
//
// HVERNIG: hver lína fær „desc" með sama forskeyti og appið sjálft notar (Yfirferð · / Hleðsla · / Nýtt ·), svo
// flokkaLinu þekkir hana af texta einum saman — ekkert öðruvísi en að lesa alvöru sölulínu. Upphæðin er ALDREI
// áætluð: hún er `reikningslinur.upphaed`, þegar sannreynt af hleðsluáætlun (fjöldi × verð × afsláttur = upphæð,
// summa með vsk = „Til greiðslu" á PDF-inu — reikningur sem stemmir ekki er ekki notaður sem heimild, sjá view-ið).
//
// 19.12.2026 (Agnar: „farðu yfir ótengt og reyndu setja allt á réttan stað, eða sirka réttan stað" + „fylla
// sundurliðunina svo hún passi við heildarsölu" — skjáskot af Rekstrarskýrslunni sýndi „04 Ný slökkvitæki (án
// vörutengingar)" með aðeins 44 stk fyrir ALLT árið, þótt Stólpi einn og sér seldi 340 ný tæki jan.–maí; og
// „Eftir söluflokkun" sýndi nær alla Stólpa-krónuna í „Annað"): TVÆR lagfæringar ofan á upprunalegu útgáfuna —
//   (1) vidskiptategund á reiknings-stigi er núna mæld á sama hátt og brunaholf/netlify/functions/bokhald-
//       stolpi.cjs gerir (sama regla, tvö repó — ekki hægt að deila kóða milli þeirra): staðgreitt kt (9999999999)
//       → 'bud'; lína með orðinu "brunakerfi" → 'brunakerfi' (ÖLL salan, sama og vt='brunakerfi' gerir nú þegar í
//       flokkaLinu); annars lína með Akstur/Skýrslugerð → 'uttekt' (staðfest regla Agnars: úttektarreikningur ber
//       ALLTAF eina af þessum línum); annars null (óflokkað — engin þvinguð gisk). Áður var þetta alltaf 'annad'
//       því tegund_solu-dálkurinn í mv_tekjulidir_stolpi_linur er núna alltaf 'oflokkad' (join sem gaf 'kerfi'/
//       'uttekt' var fjarlægt 13.12.2026 vegna statement timeout, aldrei endurvakið).
//   (2) „nýtt"-línur (ný tæki) fá núna týpuna sína greinda af texta — stolpiVara() — og send sem SAMSETT vara-
//       hlutur (flokkur+nafn) í gegnum flokkaLinu(l, vt, vara), nákvæmlega eins og alvöru sölulína með
//       vörutengingu. Slökkvitæki-týpur (Duft/Léttvatn/CO₂/ABF) lenda því í „03 Ný slökkvitæki (vörulisti)" en
//       ekki „04 (án vörutengingar)"; reykskynjarar (10), skilti (11) og eldvarnarteppi/skyndihjálp (13) sleppa
//       úr 04 á sama hátt þótt þau beri líka thjonusta='nytt'. Fyrirvari stendur: hrein textaleit á Stólpa-
//       orðalagi þessa tímabils (sama regla og bokhald-stolpi.cjs notar) — týpa sem finnst ekki fellur áfram í
//       04, sem er áfram rétt heimkynni fyrir raunverulega ótengjanlegt nýtt tæki (t.d. Kolsýrukútur, stakt).
//       Mælt í grunni 19.12.2026: Eldvarnarteppi/Skilti/Skyndihjálparpúði bera thjonusta='annad', EKKI 'nytt'
//       (aðeins slökkvitæki og reykskynjarar fá 'nytt') — stolpiVara() er því reynt á ÖLLUM línum, ekki bara
//       þeim sem bera 'nytt'.
//   (3) STÆRRI GALLI, fannst við að sannreyna (1)+(2) á lifandi síðu: lesturinn notaði EITT `sb()`-kall með
//       `limit=20000` í slóðinni — en PostgREST hunsar hátt `limit` í slóð og þakar samt við sjálfgefið max-rows
//       (1000), nákvæmlega sama gildra og bokhald-stolpi.cjs rakst á (sjá þess skjal). mv_tekjulidir_stolpi_linur
//       ber núna ~1.550 línur — því vantaði allt frá línu 1.001 og restin af tímabilinu (sannreynt: 03 hækkaði
//       aðeins um 134 stk í stað réttra ~269 eftir fyrstu útgáfu þessarar lagfæringar). `sbOll()` (sama og
//       `_sl-lestur.cjs` notar fyrir `solur`) síðuskiptir núna lesturinn — óhætt hér því viðið er MATERIALIZED
//       (frosinn snapshot, breytist ekki milli síðna innan einnar HTTP-beiðni), ólíkt lifandi view-i.
//   Einnig: STYKKJAFJÖLDI (stk) var alls ekki talinn fyrir Stólpa-línur áður (aðeins krónur) — tekjulidirStolpi()
//   skilar núna líka `flokkarStk` (heildarfjöldi stk per flokkur, taekjaflokkar einir) og sameinaStolpa() leggur
//   hann við `f.stk` sem tekjulidir() reiknaði úr `solur`.
//
// AF HVERJU EKKI BARA SKEYTT VIÐ g.solur (reynt fyrst, 13.12.2026): hvert ógreint "fyrir maí" í _unnid-sl.cjs
// er hart sett í fötuna "fyrir_yfirtoku" óháð heimild (lína 243: `if (m < T.SL_FRA) { annad.fyrir_yfirtoku_kr…}`)
// — rétt fyrir ALVÖRU sölur (appið var ekki í notkun, engin mánaðarvissa), en það gleypti líka Stólpa-mánuðina sem
// VIÐ VITUM nákvæmlega hvenær gerðust. `tekjulidirStolpi()` hér fer því FRAM HJÁ _unnid-sl.cjs með öllu — engin
// verkstæðisskipting, engin ágiskun á mánuð: öll upphæð línu fer beint í mánuð reikningsins sjálfs (sama einfalda
// regla og kreditnóta á dag frumsölu annars staðar) — og `tekjulidir.cjs` leggur niðurstöðuna OFAN Á appsins, sjá
// `sameinaStolpa()`.
'use strict';
const TL = require('./_tekjulidir.cjs');
// sb/timeoutInit endurnotuð úr _sl-lestur.cjs (kóðayfirferð 13.12.2026): eigin afrit þessara falla skorti
// 7s-tímamörkin sem allir aðrir lestrar hér fá — endurnotkun fær þau sjálfkrafa, engin tvöföld útfærsla.
const { sb, sbOll, timeoutInit } = require('./_sl-lestur.cjs');

// Sama Stólpa-tímabil og mv_tekjulidir_stolpi_linur er afmarkað við (brunaholf/sql/2026-12-14_mv_tekjulidir_stolpi_linur.sql)
// — notað hér aðeins til að sækja kt10 á sömu reikninga, ekki til að endursíu línulesturinn. Breyta báðum saman.
// 22.12.2026 (Agnar: „Mátt reyna samræma allt“): ALLT Stólpa-árið 2026, líka maí (Stólpi gaf út reikninga til 27.05) — sama
// mengi og Rekstrarskýrslan, Tekjur ársins og Yfirsýnin telja. mv-ið var víkkað sama dag (dags >= 2026-01-01).
// 24.12.2026 (Agnar: „sett allt 2025 tekjuliðina líka“): árið er nú breyta (GET /api/tekjulidir?ar=2025); mv-ið nær frá 2025-01-01.
const STOLPI_AR = Number(require('./_tekjur.cjs').SL_FRA.slice(0, 4));   // árið sem appið tók við — sjálfgefið ár
const VSK = 1.24;
// Sömu mynstur og brunaholf/netlify/functions/bokhald-stolpi.cjs notar (flokka()) — tvö repó, ein regla, enginn
// sameiginlegur kóði mögulegur milli þeirra. Haldast í hendur: breytist annað skjalið breytist hitt.
const BRUNAKERFI_MYNSTUR = /brunakerfi/i;
const UTTEKT_MYNSTUR = /akstur|sk[yý]rslugerð|sk[yý]rslugerd/i;

// ── vidskiptategund á reiknings-stigi (= bokhald-stolpi.cjs flokka(), útvíkkað 19.12.2026 — sjá neðar) ─────────
// Skilar 'bud'/'brunakerfi'/'uttekt' — ALDREI null og ALDREI 'annad' hér (það er TEGUND_UR_VT-fallback, ekki þessi regla).
//
// 19.12.2026 (Agnar: „skoða annað, reyna láta þetta allt passa fullkomlega"): mælt í grunni að 222 af 560 Stólpa-
// reikningum jan.–maí lentu í „Annað" með upprunalegu regluna (null hér) — EN langflestir þeirra (310 af þeim 222+
// restinni) bera línu með thjonusta='yfirferd' eða 'hledsla' (þjónusta á tæki sem þegar er til — jafn afgerandi
// merki um úttekt og Akstur/Skýrslugerð, bara á hreinum, uppbyggðum reit í stað textaleitar). Með því bættu við
// standa aðeins 84 eftir, og ÖLL þeirra eru hrein ný-tæki-sala (thjonusta í {nytt,annad}, engin yfirferð/hleðsla/
// akstur/skýrslugerð/brunakerfi) — nákvæmlega sú staða sem Agnar sjálfur skilgreindi 13.12.2026 (#58): „Þetta eru
// allt búðarsölur... það á alltaf að standa akstur eða skýrslugerð á ársskoðunarreikningum" — þ.e. REGLAN ER TVÍÁTTA:
// akstur/skýrslugerð (eða yfirferð/hleðsla) til staðar → úttekt; EKKI til staðar → búðarsala, hvort sem kt er
// staðgreitt eða ekki (fyrirtæki kaupir líka slökkvitæki á reikning án þess að fá úttekt). Fallbakkinn hér er því
// 'bud', ekki null — mælt beint: 310 uttekt + 248 bud + 2 brunakerfi = öll 560 reikningar tímabilsins, kr-summa
// upp á krónu á móti heildarsölu Stólpa jan.–maí (sjá sameinaStolpa-prófið „stemmir").
function reikningsTegund(kt10, linur) {
  if (String(kt10 || '').replace(/\D/g, '') === '9999999999') return 'bud';
  const ls = linur || [];
  if (ls.some((l) => BRUNAKERFI_MYNSTUR.test(String(l.lysing || '')))) return 'brunakerfi';
  if (ls.some((l) => UTTEKT_MYNSTUR.test(String(l.lysing || '')) || l.thjonusta === 'yfirferd' || l.thjonusta === 'hledsla')) return 'uttekt';
  return 'bud';
}

// ── „nýtt"-línur: greina týpu af texta svo þær fái vöru-flokk (vf) í stað þess að falla í 04 „án vörutengingar" ──
// Hvert mynstur: [regex á lysing, { flokkur, nafn }]. Fyrsta sem passar ræður. Heiti miðar við raunveruleg nöfn í
// `vorur` þegar til (sannreynt 19.12.2026) svo „topp"-listinn í 03 beri sömu nöfn og alvöru vörulistasölur.
const TAEKJA_MYNSTUR = [
  [/^slökkvitæki léttvatn 6 ?ltr/i, { flokkur: 'Slökkvitæki', nafn: 'Léttvatn 6 kg. AB Slökkvitæki' }],
  [/léttvatnsstæki 6ltr/i, { flokkur: 'Slökkvitæki', nafn: 'Léttvatn 6 kg. AB Slökkvitæki' }],
  [/^slökkvitæki abf/i, { flokkur: 'Slökkvitæki', nafn: 'ABF 6 l. Slökkvitæki' }],
  [/^slökkvitæki duft 6 ?kg/i, { flokkur: 'Slökkvitæki', nafn: 'Duft 6 kg. ABC Slökkvitæki' }],
  [/^slökkvitæki duft 2 ?kg/i, { flokkur: 'Slökkvitæki', nafn: 'Duft 2 kg. ABC Slökkvitæki' }],
  [/^slökkvitæki co2 2 ?kg/i, { flokkur: 'Slökkvitæki', nafn: 'CO₂ 2 kg. Slökkvitæki' }],
  [/^slökkvitæki co2 5 ?kg/i, { flokkur: 'Slökkvitæki', nafn: 'CO₂ 5 kg. Slökkvitæki' }],
  [/^reykskynjari mini/i, { flokkur: 'Skynjarar og rafhlöður', nafn: 'Reykskynjari MINI' }],
  [/^reykskynjarar? samtengd/i, { flokkur: 'Skynjarar og rafhlöður', nafn: 'Reykskynjari samtengdur' }],
  [/^reykskynjari/i, { flokkur: 'Skynjarar og rafhlöður', nafn: 'Reykskynjari optískur' }],
  [/^eldvarnarteppi/i, { flokkur: 'Eldvarnir', nafn: 'Eldvarnarteppi' }],
  [/^skilti/i, { flokkur: 'Skilti, ljós og miðar', nafn: null }],   // nafn:null → heitiLinu notar hreinsaðan línutexta sjálfan
  [/^skyndihjálparpúði/i, { flokkur: 'Sjúkratöskur', nafn: 'Skyndihjálparpúði' }],
];
function stolpiVara(lysing) {
  const d = String(lysing || '').trim();
  for (const [re, v] of TAEKJA_MYNSTUR) if (re.test(d)) return v.nafn ? v : { flokkur: v.flokkur, nafn: d };
  return null;   // óþekkt týpa — fellur í 04 „án vörutengingar" (sjá stolpiDesc), sem er rétt heimkynni fyrir hana
}

// Sama forskeyti-regla og flokkaLinu (_tekjulidir.cjs) þekkir nú þegar fyrir alvöru sölulínur — sjá þar. Fyrir
// 'nytt' reynir stolpiVara() fyrst að greina týpu (→ engin forskeyti, flokkaLinu notar vf-ið sem fylgir línunni í
// staðinn); aðeins óþekkt týpa fær gamla „Nýtt · " forskeytið og lendir í 04.
function stolpiDesc(l) {
  const lysing = String(l.lysing || '').trim();
  if (l.thjonusta === 'yfirferd') return 'Yfirferð · ' + lysing.replace(/^yfirferð\s*/i, '');
  if (l.thjonusta === 'hledsla') return 'Hleðsla · ' + lysing.replace(/^hleðsla\s*/i, '');
  if (l.thjonusta === 'nytt') {
    if (stolpiVara(lysing)) return lysing;   // vf-ið sem fylgir (sjá stolpiSynduSolur) ber flokkunina, enginn forskeyta-gríma
    return 'Nýtt · ' + lysing.replace(/^slökkvitæki\s*/i, '');
  }
  return lysing;   // Akstur, Skýrslugerð, Skilti (ekki 'nytt'), Leiga, O-hringur o.fl. — lysing sjálf passar núverandi reglur
}

// → [{ id, status, credit_of:null, vidskiptategund, upphaed_an_vsk, created_at, linur, … }] — sama snið og `solur`,
// tilbúið til að skeyta við g.solur ÁÐUR en tekjulidir(g, nuIso) er kölluð (ekkert annað í _tekjulidir.cjs breytist).
// EFNISLEGT VIEW (14.12.2026, Agnar: „það vantar ennþá fyrri mánuðina"): hið venjulega view
// v_tekjulidir_stolpi_linur mældist á 49-58 ms í beinu SQL en tímdi ÍTREKAÐ út (>7s) gegnum PostgREST í
// lifandi köllum — orsökin reyndist liggja í PostgREST/Supavisor-laginu sjálfu, ekki fyrirspurninni (sjá
// endurskodandi/tekjutengingar-kort-2026.md). mv_tekjulidir_stolpi_linur er sama fyrirspurn, FYRIRFRAM
// REIKNUÐ — lesturinn hér verður flöt röð-skönnun, engin sameining við lestur. Endurnýjast sjálfkrafa úr
// reikningslestur_skra() eftir hverja línuskrift á tímabilinu [—, 2026-05-01); má líka keyra handvirkt:
// `select public.refresh_tekjulidir_stolpi();`. EIN afmörkuð sókn, ekki síðuskipt: `reikn_nr` er EKKI
// einkvæmt (margar línur per reikningur) — limit/offset-síðuskipting á þeim dálki væri ótraust ef viewið
// breyttist milli síðna. Eitt, nógu stórt limit sneiðir þá áhættu af.
// kt10 (19.12.2026): sér, lítil sókn beint á stolpi_reikningar (612 raðir á tímabilinu, hröð) — mv-ið sjálft ber
// enga kennitölu. Samhliða lestur, ekki röð: sama ástæða og hin tvö samhliða köllin í tekjulidir.cjs lesa().
async function stolpiSynduSolur(ar = STOLPI_AR) {
  const bil = `dags=gte.${ar}-01-01&dags=lt.${ar + 1}-01-01`;
  const init = timeoutInit(7000);
  const [rows, hausar] = await Promise.all([
    sbOll(`mv_tekjulidir_stolpi_linur${ar < STOLPI_AR ? '_eldra' : ''}?select=reikn_nr,dags,lysing,magn,einingaverd,upphaed,vorunumer,thjonusta,tegund,tegund_solu&${bil}&order=rl_id.asc`, init),   // rl_id er einkvæmt: örugg síðuskipting
    // 22.12.2026: reikningar OG kreditnótur, með upphæð — hausinn ræður upphæðinni (sjá neðar)
    sbOll(`stolpi_reikningar?select=reikn_nr,kt10,dags,upphaed,tegund&${bil}&order=reikn_nr.asc`, init),
  ]);
  const lykill = (n) => String(n || '').replace(/\D/g, '');
  const kt10Map = new Map();
  for (const h of hausar || []) kt10Map.set(lykill(h.reikn_nr), h.kt10);
  const perReikn = new Map();
  for (const r of rows) {
    if (!perReikn.has(r.reikn_nr)) perReikn.set(r.reikn_nr, { dags: r.dags, linur: [] });
    // 19.12.2026 (kóðayfirferð — mælt í grunni): Eldvarnarteppi/Skilti/Skyndihjálparpúði bera thjonusta='annad'
    // í reikningslinur, EKKI 'nytt' (aðeins slökkvitæki og reykskynjarar fá 'nytt') — stolpiVara() er því reynt á
    // ÖLLUM línum, ekki bundið við thjonusta='nytt'. Mynstrin eru nógu sértæk (byrja á slökkvitæki/reykskynjari/
    // eldvarnarteppi/skilti/skyndihjálparpúði) til að geta aldrei ruglast við Akstur/Yfirferð/Hleðsla-línur.
    const vara = stolpiVara(r.lysing);
    perReikn.get(r.reikn_nr).linur.push({
      desc: stolpiDesc(r), qty: Number(r.magn) || 1, unit_price_ex_vat: Number(r.einingaverd) || 0, product_id: null,
      upphaed: Number(r.upphaed) || 0, lysing: r.lysing, thjonusta: r.thjonusta, vara,
    });
  }
  // 22.12.2026 (samræming við Rekstrarskýrsluna): reikningur eða kreditnóta sem ENGIN lína er lesin af enn telst samt,
  // í heild og óflokkuð, með upphæð ÷ 1,24 (sama regla og _rekstur.js). Áður datt hún út og Tekjuliðir voru lægri en
  // Rekstrarskýrslan. Mælt 22.12: þar sem línur eru lesnar stemmir línusumman við haus ÷ 1,24 upp á 12 kr alls (599 reikn.).
  const medLinum = new Set([...perReikn.keys()].map(lykill));
  for (const h of hausar || []) {
    if (!medLinum.has(lykill(h.reikn_nr))) perReikn.set(h.reikn_nr, { dags: h.dags, linur: [], hausAnVsk: (Number(h.upphaed) || 0) / VSK });
  }
  const ut = [];
  for (const [reikn_nr, g] of perReikn) {
    const upphaed_an_vsk = g.hausAnVsk != null ? g.hausAnVsk : g.linur.reduce((a, l) => a + l.upphaed, 0);
    const kt10 = kt10Map.get(lykill(reikn_nr));
    ut.push({
      id: 'stolpi-' + reikn_nr, num: null, status: 'final', credit_of: null, is_credit: upphaed_an_vsk < 0,
      vidskiptategund: reikningsTegund(kt10, g.linur),
      upphaed_an_vsk, created_at: g.dags + 'T00:00:00Z', paid_at: null, greitt_med: null,
      customer_base_id: null, customer_id: null, linur: g.linur,
    });
  }
  return ut;
}

// Flokkar Stólpa-sýndarsölurnar BEINT (ekki gegnum _unnid-sl.cjs — sjá skýringuna efst) og skilar kr. OG stk. per
// flokkur og sölutegund, hvort tveggja eftir mánuði (kr) eða samtals (stk — sama og tekjulidir() gerir fyrir alvöru
// sölur: stk er ekki sundurliðað eftir mánuði í úttakinu, aðeins krónur). Sama afsláttar-dreifing og flokkaLinu-
// forgangsröð og alvöru sölur (_tekjulidir.cjs: summa = Σ qty×verð, lína fær (qty×verð×san)/summa) — bara engin
// verkstæðis-/skoðunarmánaðar-tilfærsla, því Stólpa-reikningur er þegar lokaður reikningur á þekktum degi.
function tekjulidirStolpi(stolpiSolur) {
  const flokkar = {}, flokkarStk = {}, tegundir = {}, topp = {};
  let heild = 0;
  for (const s of stolpiSolur || []) {
    const san = Number(s.upphaed_an_vsk) || 0;
    const man = String(s.created_at || '').slice(0, 7);
    if (!man) continue;
    heild += san;
    const vt = s.vidskiptategund;
    const linur = Array.isArray(s.linur) ? s.linur : [];
    const summa = linur.reduce((a, l) => a + (Number(l.qty != null ? l.qty : 1) || 0) * (Number(l.unit_price_ex_vat) || 0), 0);
    const leggja = (id, v, q, l) => {
      if (l) {
        const heiti = TL.heitiLinu(l, l.vara || null), t = (topp[id] = topp[id] || new Map()), k = heiti.toLowerCase();
        const e = t.get(k) || { heiti, kr: 0, stk: 0, n: 0, vara: !!l.vara, man: {}, stk_man: {} };
        e.kr += v; e.stk += q; e.n++; e.man[man] = (e.man[man] || 0) + v; e.stk_man[man] = (e.stk_man[man] || 0) + q; t.set(k, e);
      }
      const f = flokkar[id] = flokkar[id] || {}; f[man] = (f[man] || 0) + v;
      if (TL.TAEKJAFLOKKAR.has(id)) flokkarStk[id] = (flokkarStk[id] || 0) + q;
    };
    if (summa !== 0 && linur.length) {
      for (const l of linur) {
        const q = Number(l.qty != null ? l.qty : 1) || 0, p = Number(l.unit_price_ex_vat) || 0;
        leggja(TL.flokkaLinu(l, vt, l.vara || null), (q * p * san) / summa, q, l);
      }
    } else if (san !== 0) {
      leggja(TL.flokkaLinu({}, vt, null), san, 0);
    }
    const tg = TL.TEGUND_UR_VT[vt] || 'annad';
    const t = tegundir[tg] = tegundir[tg] || {}; t[man] = (t[man] || 0) + san;
  }
  return { flokkar, flokkarStk, tegundir, topp, heild };
}

// Leggur tekjulidirStolpi()-niðurstöðu OFAN Á alvöru-útkomu TL.tekjulidir() — nýir mánuðir bætast við, flokkar/hópar/
// sölutegundir/samtals/stk endurreiknaðir. Breytir `r` í stað (ekkert afrit — kallandinn á `r` hvort eð er).
function sameinaStolpa(r, stolpi) {
  if (!stolpi || !Object.keys(stolpi.flokkar).length) return r;
  const manSet = new Set(r.manudir);
  for (const id of Object.keys(stolpi.flokkar)) for (const m of Object.keys(stolpi.flokkar[id])) manSet.add(m);
  const manudir = [...manSet].sort();
  const byId = Object.fromEntries(r.flokkar.map((f) => [f.id, f]));
  for (const id of Object.keys(stolpi.flokkar)) {
    const f = byId[id]; if (!f) continue;
    for (const m of Object.keys(stolpi.flokkar[id])) f.man[m] = Math.round((f.man[m] || 0) + stolpi.flokkar[id][m]);
  }
  // 19.12.2026: stk vantaði alveg áður (aðeins kr var lagt saman) — Stólpi seldi 340 ný tæki jan.–maí 2026 sem
  // hvergi sáust í „03/04 … stk". TAEKJAFLOKKAR-reitirnir einir bera stk; hinir flokkarnir hafa enga stk-tölu.
  for (const id of Object.keys(stolpi.flokkarStk || {})) {
    const f = byId[id]; if (!f || f.stk === undefined) continue;
    f.stk = Math.round((f.stk || 0) + stolpi.flokkarStk[id]);
    const ar = Object.keys(stolpi.flokkar[id] || {})[0];   // Stólpa-lesturinn er eitt ár í senn
    if (ar) { f.stk_ar = f.stk_ar || {}; f.stk_ar[ar.slice(0, 4)] = (f.stk_ar[ar.slice(0, 4)] || 0) + stolpi.flokkarStk[id]; }
  }
  for (const f of r.flokkar) { for (const m of manudir) f.man[m] = f.man[m] || 0; f.samtals = manudir.reduce((a, m) => a + f.man[m], 0); }
  for (const h of r.hopar) {
    const medlimir = h.flokkar.map((id) => byId[id]).filter(Boolean);
    h.man = {}; for (const m of manudir) h.man[m] = medlimir.reduce((a, f) => a + f.man[m], 0);
    h.samtals = medlimir.reduce((a, f) => a + f.samtals, 0);
  }
  if (Array.isArray(r.solutegundir)) {
    const tgById = Object.fromEntries(r.solutegundir.map((t) => [t.id, t]));
    for (const stg of Object.keys(stolpi.tegundir)) {
      const t = tgById[stg]; if (!t) continue;
      for (const m of Object.keys(stolpi.tegundir[stg])) t.man[m] = Math.round((t.man[m] || 0) + stolpi.tegundir[stg][m]);
    }
    for (const t of r.solutegundir) { for (const m of manudir) t.man[m] = t.man[m] || 0; t.samtals = manudir.reduce((a, m) => a + t.man[m], 0); }
  }
  const samtals_man = {}; for (const m of manudir) samtals_man[m] = r.flokkar.reduce((a, f) => a + f.man[m], 0);
  const samtals = r.flokkar.reduce((a, f) => a + f.samtals, 0);
  const heild_solur = Math.round((r.heild_solur || 0) + stolpi.heild);
  const heild = samtals + (r.i_vinnslu || 0) + (r.fyrir_yfirtoku || 0);
  r.manudir = manudir; r.samtals_man = samtals_man; r.samtals = samtals; r.heild = heild; r.heild_solur = heild_solur;
  // sama fasti og _tekjulidir.cjs notar (30 kr, óháð fjölda mánaða — rúnun á hverjum reit er bundin, hún vex ekki
  // með mánaðafjöldanum). Kóðayfirferð 13.12.2026: fyrri útgáfan skalaði þennan fasta með mánaðafjölda, sem veikti
  // sjálfstjárnið fyrir ALLA mánuði í samrunanum, ekki bara Stólpa-mánuðina — leiðrétt aftur í fastann.
  r.stemmir = Math.abs(heild - heild_solur) <= 30;
  return r;
}

// Stærstu línur hvers flokks fyrir ár sem kemur EINGÖNGU úr Stólpa (2025): sama regla og tekjulidir() — 8 stærstu sem koma
// fyrir ≥ 2 sinnum eða bera vöru, afgangurinn í „stakar línur“. Kallað EFTIR sameinaStolpa (r.manudir þarf að vera kominn).
function toppStolpa(r, stolpi) {
  const kr = (x) => Math.round(x || 0), einn = (x) => Math.round((x || 0) * 10) / 10;
  for (const f of r.flokkar) {
    const lista = [...((stolpi.topp && stolpi.topp[f.id]) || new Map()).values()];
    const sjanlegar = lista.filter((x) => x.n >= 2 || x.vara), stakar = lista.filter((x) => !(x.n >= 2 || x.vara));
    f.topp = sjanlegar.sort((a, b) => Math.abs(b.kr) - Math.abs(a.kr)).slice(0, 8).map((x) => {
      const man = {}, stkMan = {};
      for (const m of r.manudir) { man[m] = kr(x.man[m]); stkMan[m] = einn(x.stk_man[m]); }
      return { heiti: x.heiti, stk: einn(x.stk), kr: kr(x.kr), man, stk_man: stkMan, i_vinnslu: 0, fyrir_yfirtoku: 0 };
    });
    if (stakar.length) f.topp.push({ heiti: 'Stakar línur (ekki sýndar hver fyrir sig)', stk: einn(stakar.reduce((a, x) => a + x.stk, 0)), kr: kr(stakar.reduce((a, x) => a + x.kr, 0)), stakar: stakar.length });
  }
  return r;
}

module.exports = { STOLPI_AR, toppStolpa, stolpiSynduSolur, stolpiDesc, stolpiVara, reikningsTegund, tekjulidirStolpi, sameinaStolpa };
