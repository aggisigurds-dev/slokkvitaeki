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
// FYRIRVARI (ekki villa — engin fjárhæð tapast, aðeins fín-flokkunin er grófari): Stólpa-línur eru ALDREI paraðar
// við vörulista appsins (engin samsvörun til), svo „03 Ný slökkvitæki" og „10 Reykskynjarar" nást ekki úr þessum
// mánuðum — ný sala lendir í „04 Ný slökkvitæki (án vörutengingar)", ný reykskynjarasala og ótextagreind vara í
// „15 Smávörur og annað". Sama regla og gildir nú þegar fyrir ALLAR ótengdar línur í flokkaLinu().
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
const { sb, timeoutInit } = require('./_sl-lestur.cjs');

// Sama forskeyti-regla og flokkaLinu (_tekjulidir.cjs) þekkir nú þegar fyrir alvöru sölulínur — sjá þar.
function stolpiDesc(l) {
  const lysing = String(l.lysing || '').trim();
  if (l.thjonusta === 'yfirferd') return 'Yfirferð · ' + lysing.replace(/^yfirferð\s*/i, '');
  if (l.thjonusta === 'hledsla') return 'Hleðsla · ' + lysing.replace(/^hleðsla\s*/i, '');
  if (l.thjonusta === 'nytt') return 'Nýtt · ' + lysing.replace(/^slökkvitæki\s*/i, '');
  return lysing;   // Akstur, Skýrslugerð, Skilti, Leiga, O-hringur o.fl. — lysing sjálf passar núverandi reglur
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
async function stolpiSynduSolur() {
  const rows = await sb('mv_tekjulidir_stolpi_linur?select=reikn_nr,dags,lysing,magn,einingaverd,upphaed,vorunumer,thjonusta,tegund,tegund_solu&order=reikn_nr.asc&limit=20000', timeoutInit(7000));
  const perReikn = new Map();
  for (const r of rows) {
    if (!perReikn.has(r.reikn_nr)) perReikn.set(r.reikn_nr, { dags: r.dags, tegund_solu: r.tegund_solu, linur: [] });
    perReikn.get(r.reikn_nr).linur.push({
      desc: stolpiDesc(r), qty: Number(r.magn) || 1, unit_price_ex_vat: Number(r.einingaverd) || 0, product_id: null,
      upphaed: Number(r.upphaed) || 0,
    });
  }
  const ut = [];
  for (const [reikn_nr, g] of perReikn) {
    const upphaed_an_vsk = g.linur.reduce((a, l) => a + l.upphaed, 0);
    // Brunakerfi-þvingunin hér (vidskiptategund:'brunakerfi' → öll salan í 05) er ÓVIRK EINS OG STENDUR:
    // v_tekjulidir_stolpi_linur (brunaholf) var einfaldað 13.12.2026 (fjarlægði join á v_stolpi_tegund, sem
    // olli statement timeout) og skilar nú alltaf tegund_solu='oflokkad', svo greinin hér að neðan slær aldrei
    // til. Línurnar flokka sig því núna aðeins eftir eigin texta (stolpiDesc → flokkaLinu), sem er nákvæmt fyrir
    // heildartöluna en grófara fyrir þessa einu undirtegund — sjá fyrirvarann efst í skránni.
    ut.push({
      id: 'stolpi-' + reikn_nr, num: null, status: 'final', credit_of: null, is_credit: upphaed_an_vsk < 0,
      vidskiptategund: g.tegund_solu === 'kerfi' ? 'brunakerfi' : null,
      upphaed_an_vsk, created_at: g.dags + 'T00:00:00Z', paid_at: null, greitt_med: null,
      customer_base_id: null, customer_id: null, linur: g.linur,
    });
  }
  return ut;
}

// Flokkar Stólpa-sýndarsölurnar BEINT (ekki gegnum _unnid-sl.cjs — sjá skýringuna efst) og skilar kr. per flokkur
// og sölutegund, hvort tveggja eftir mánuði. Sama afsláttar-dreifing og flokkaLinu-forgangsröð og alvöru sölur
// (_tekjulidir.cjs: summa = Σ qty×verð, lína fær (qty×verð×san)/summa) — bara engin verkstæðis-/skoðunarmánaðar-
// tilfærsla, því Stólpa-reikningur er þegar lokaður reikningur á þekktum degi.
const TEGUND_UR_VT_STOLPI = { brunakerfi: 'brunakerfi' };    // aðeins kerfi-þvingunin hér; annars 'annad' eins og appið
function tekjulidirStolpi(stolpiSolur) {
  const flokkar = {}, tegundir = {};
  let heild = 0;
  for (const s of stolpiSolur || []) {
    const san = Number(s.upphaed_an_vsk) || 0;
    const man = String(s.created_at || '').slice(0, 7);
    if (!man) continue;
    heild += san;
    const vt = s.vidskiptategund;
    const linur = Array.isArray(s.linur) ? s.linur : [];
    const summa = linur.reduce((a, l) => a + (Number(l.qty != null ? l.qty : 1) || 0) * (Number(l.unit_price_ex_vat) || 0), 0);
    const leggja = (id, v) => { const f = flokkar[id] = flokkar[id] || {}; f[man] = (f[man] || 0) + v; };
    if (summa !== 0 && linur.length) {
      for (const l of linur) {
        const q = Number(l.qty != null ? l.qty : 1) || 0, p = Number(l.unit_price_ex_vat) || 0;
        leggja(TL.flokkaLinu(l, vt, null), (q * p * san) / summa);
      }
    } else if (san !== 0) {
      leggja(TL.flokkaLinu({}, vt, null), san);
    }
    const tg = TEGUND_UR_VT_STOLPI[vt] || 'annad';
    const t = tegundir[tg] = tegundir[tg] || {}; t[man] = (t[man] || 0) + san;
  }
  return { flokkar, tegundir, heild };
}

// Leggur tekjulidirStolpi()-niðurstöðu OFAN Á alvöru-útkomu TL.tekjulidir() — nýir mánuðir bætast við, flokkar/hópar/
// sölutegundir/samtals endurreiknaðir. Breytir `r` í stað (ekkert afrit — kallandinn á `r` hvort eð er).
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
  for (const f of r.flokkar) { for (const m of manudir) f.man[m] = f.man[m] || 0; f.samtals = manudir.reduce((a, m) => a + f.man[m], 0); }
  for (const h of r.hopar) {
    const medlimir = h.flokkar.map((id) => byId[id]).filter(Boolean);
    h.man = {}; for (const m of manudir) h.man[m] = medlimir.reduce((a, f) => a + f.man[m], 0);
    h.samtals = medlimir.reduce((a, f) => a + f.samtals, 0);
  }
  if (Array.isArray(r.solutegundir)) {
    const tgById = Object.fromEntries(r.solutegundir.map((t) => [t.id, t]));
    const TG_MAP = { brunakerfi: 'brunakerfi', annad: 'annad' };
    for (const stg of Object.keys(stolpi.tegundir)) {
      const t = tgById[TG_MAP[stg] || stg]; if (!t) continue;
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

module.exports = { stolpiSynduSolur, stolpiDesc, tekjulidirStolpi, sameinaStolpa };
