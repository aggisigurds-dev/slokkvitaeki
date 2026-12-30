// bokhald-stolpi.cjs — Stólpa-"sýndarsölur" fyrir Bókhald (#bokhalds-yfirlit), 18.12.2026 (Agnar: "setja inn en
// með samt aukalegum filter. Frá stolpa. Síðan frá okkur" — vill sjá Stólpa-úttektirnar í sama sölulistanum og
// appið, með sér uppruna-síu svo þær blandist ekki þegjandi saman, sama regla og "Eftir ári"-lagfæringin í
// Tekjuliðir Slökkvitækis sama dag).
//
//   Aðeins STJÓRNANDI (rola Admin): óinnskráður 401, önnur rola 403 (sama hlið og tekjulidir.cjs).
//   GET /api/bokhald-stolpi → { solur: [{ id, num, status:'final', isDraft:false, uppruni:'stolpi', date,
//                                customer, customer_id:null, staff:'', lines:[{desc,qty,unit_price_ex_vat,vsk_pct}],
//                                ex, vsk, total, payment, paid_at, vidskiptategund }], fra, til, maelt_at }
//
// Heimild: sama efnislega view og Tekjuliðir Slökkvitækis notar (mv_tekjulidir_stolpi_linur, [2026-01-01,2026-05-01) —
// sjá brunaholf/sql/2026-12-18_mv_tekjulidir_stolpi_linur_ar_2026_afmorkun.sql), ásamt haus-upplýsingum beint úr
// stolpi_reikningar (nafn, kt, stada, greitt_dags) sem viewið sjálft ber ekki. AÐEINS LESTUR — skrifar ekkert í
// stolpi_reikningar né reikningslinur. Sölurnar hér eru EKKI ritstýranlegar í Bókhaldi (ekkert id í `solur`-töflunni
// til að skrifa á) — framendinn merkir þær og felur breytingatakka fyrir þær, sjá 11-bokhalds-yfirlit.js.
//
// VSK: reikningslinur.vsk er EKKI króna-upphæð — mælt 18.12.2026 að það ber alltaf gildið "2" (VSK-flokksnúmer,
// ekki upphæð) á öllum 10.172 röðum í töflunni. rl.upphaed er án vsk (staðfest notkun annars staðar í þessari
// pípu); VSK er því reiknað á REIKNINGS-stigi: stolpi_reikningar.upphaed (með vsk, heimild) − Σ lína (án vsk).
//
// FLOKKUN (einfölduð, ekki sama regla og flokkaLinu í _tekjulidir.cjs): staðgreitt (kt 999999-9999) → 'bud';
// lína með orðinu "brunakerfi" í texta → 'brunakerfi' (sama "ÖLL salan" regla og vt='brunakerfi' í `solur` —
// sjá _tekjulidir.cjs línu 9); annars lína með Akstur/Skýrslugerð í texta → 'uttekt' (staðfest regla Agnars:
// úttektarreikningur ber alltaf eina af þessum línum); annars 'annad' (lendir í "Aðrar" í Bókhalds-síunni).
//
// Brunakerfi-greiningin HÉR ER SÉR REGLA — ekki sú sem _tekjulidir-stolpi.cjs lýsir sem óvirka (v_stolpi_tegund-
// taflan sem gaf tegund_solu='kerfi' var fjarlægð 13.12.2026 vegna statement timeout, aldrei endurvakin). Þetta
// er hrein textaleit í staðinn, mæld 18.12.2026: Stólpa-reikningar úr þessu tímabili (jan.–apríl 2026) báru enn
// gömlu, einföldu Stólpa-orðalagi ("Ársskoðun brunakerfis" sem EIN lína), ekki sundurliðuðu skoðunarliðina sem
// appið notar frá maí 2026 (Skoðun á aðalstöð/handboðum/bjöllum o.s.frv.) — því dugar einfalt /brunakerfi/i á
// línutexta. Fann 2 reikninga svona (107992, 108001); báðir bera líka Akstur+Skýrslugerð-línur og hefðu annars
// ranglega lent í 'uttekt' — því verður "brunakerfi" að athugast Á UNDAN UTTEKT_MYNSTUR. Fyrirvari: nái Stólpa-
// málið einhvern tíma aftur í eldra orðalag en þetta (t.d. "Skoðun brunaviðvörunarkerfis" eitt sér, enga línu
// með orðinu "brunakerfi"), missir þessi regla af því — ekki ágiskun, bara takmörkun textaleitar.
'use strict';
const P = require('./_portal.cjs');
const H = require('./_starfshlid.cjs');
const { sbOll, timeoutInit } = require('./_sl-lestur.cjs');

// 22.12.2026 (Agnar: „Mátt reyna samræma allt“): allt Stólpa-árið 2026 (síðasti reikningur 27.05) og kreditnótur með —
// sama mengi og Rekstrarskýrslan, Tekjur ársins og Yfirsýnin. mv-ið var víkkað sama dag (dags >= 2026-01-01).
const FRA = '2026-01-01', TIL = '2027-01-01';   // sama bil og mv_tekjulidir_stolpi_linur (haldast í hendur — breyta báðum saman)
const BRUNAKERFI_MYNSTUR = /brunakerfi/i;
// Staðfest regla Agnars (lota fyrr sama dag): úttektar-/ársskoðunarreikningur ber ALLTAF línu Akstur eða
// Skýrslugerð — ekki yfirferð/hleðsla (þær línur koma líka fyrir á öðrum reikningum). Sama regla og notuð var
// til að mæla "168 Stólpa-úttektir jan.–03.05.2026" fyrr í þessari lotu — haldist í hendur, breyta ekki sér.
const UTTEKT_MYNSTUR = /akstur|sk[yý]rslugerð|sk[yý]rslugerd/i;

function flokka(kt10, linur) {
  if (String(kt10 || '').replace(/\D/g, '') === '9999999999') return 'bud';
  const ls = linur || [];
  if (ls.some((l) => BRUNAKERFI_MYNSTUR.test(String(l.lysing || '')))) return 'brunakerfi';
  if (ls.some((l) => UTTEKT_MYNSTUR.test(String(l.lysing || '')))) return 'uttekt';
  return 'annad';
}

async function lesa() {
  const init = timeoutInit(7000);
  // 18.12.2026 (kóðayfirferð): blaðsíðuflett eins og annars staðar í þessari pípu (sjá _sl-lestur.cjs) —
  // stök .select() með háu limit-i skilar samt aðeins 1000 röðum (PostgREST-þak, óháð umbeðnu limit-i); mv-ið
  // ber núna 1.550 línur, svo stakt kall missti af öllu eftir ~1000. sbOll() bætir sínu eigin &limit/&offset við.
  const [hausar, linur] = await Promise.all([
    sbOll(`stolpi_reikningar?select=reikn_nr,tegund,dags,nafn,kt10,upphaed,stada,greitt_dags&dags=gte.${FRA}&dags=lt.${TIL}&order=dags.asc,reikn_nr.asc`, init),
    sbOll('mv_tekjulidir_stolpi_linur?select=reikn_nr,lysing,magn,einingaverd,upphaed&order=reikn_nr.asc', init),
  ]);
  if (!Array.isArray(hausar) || !hausar.length) throw new Error('Stólpa-reikningalesturinn skilaði engu fyrir ' + FRA + '–' + TIL);
  const linurByKey = new Map();
  for (const l of linur || []) {
    const k = String(l.reikn_nr || '').replace(/\D/g, '');
    (linurByKey.get(k) || linurByKey.set(k, []).get(k)).push(l);
  }
  const solur = hausar.map((h) => {
    const k = String(h.reikn_nr || '').replace(/\D/g, '');
    const ls = linurByKey.get(k) || [];
    const total = Number(h.upphaed) || 0;   // stolpi_reikningar.upphaed er MEÐ vsk — heimildin fyrir heildinni
    const exRaw = ls.reduce((a, l) => a + (Number(l.upphaed) || 0), 0);   // reikningslinur.upphaed er ÁN vsk
    // engar línur lesnar enn: án vsk áætlað sem upphæð ÷ 1,24 (sama regla og Rekstrarskýrslan). Áður var ÖLL upphæðin
    // með vsk sett sem „án vsk“ og vsk 0 (22.12.2026). Kreditnóta (tegund kredit) ber neikvæða upphæð — vsk má þá vera neikvæður.
    const ex = ls.length ? exRaw : Math.round(total / 1.24);
    const vsk = ls.length ? (total < 0 ? total - exRaw : Math.max(0, total - exRaw)) : total - ex;
    return {
      id: 'stolpi-' + h.reikn_nr, num: h.reikn_nr, status: 'final', isDraft: false, uppruni: 'stolpi', is_credit: h.tegund === 'kredit',
      date: h.dags + 'T00:00:00', customer: h.nafn || '', customer_id: null, staff: '',
      lines: ls.map((l) => ({ desc: l.lysing || '', qty: Number(l.magn) || 1, unit_price_ex_vat: Number(l.einingaverd) || 0 })),
      ex, vsk, total: ex + vsk,
      stolpi_stada: h.stada || '',   // raunveruleg staða úr Stólpa (t.d. 'greitt') — EKKI giskað greiðslumáti
      payment: '', paid_at: h.greitt_dags || null, paid_method: '', notes: '',
      vidskiptategund: flokka(h.kt10, ls),
    };
  });
  return { solur, fra: FRA, til: TIL, maelt_at: new Date().toISOString() };
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: P.secHeaders(), body: '' };
  if (event.httpMethod !== 'GET') return P.json(405, { error: 'Aðeins GET' });
  if (!P.dbReady()) return P.json(503, { error: 'Supabase env vantar' });
  const hver = await H.stjornandi(event);
  if (hver.villa) return hver.villa;
  try {
    return P.json(200, await lesa());
  } catch (e) {
    const m = String((e && e.message) || e);
    console.error('[bokhald-stolpi]', m.slice(0, 200));
    return P.json(503, { error: e && e.name === 'TimeoutError' ? 'Stólpa-sölur svöruðu of seint — reyndu aftur' : 'Stólpa-sölur ómældar — ' + m });
  }
};
exports._lesa = lesa; exports._flokka = flokka;
