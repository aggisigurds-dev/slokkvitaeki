// tekjulidir.cjs — TEKJULIÐIR SLÖKKVITÆKIS (fasi 3, Agnar 22.11.2026: „hafðu þetta aðgengilegt og vel tengt“).
//
//   Aðeins STJÓRNANDI (rola Admin): óinnskráður 401, önnur rola 403 (sama hlið og tekjur-beint / rekstur-yfirlit).
//   GET /api/tekjulidir → { maelt_at, manudir[], flokkar[15]{id,heiti,hopur,man{},samtals,stk?,i_vinnslu,fyrir_yfirtoku,topp[]}, hopar[6], solutegundir[4],
//                           samtals_man{}, samtals, i_vinnslu, fyrir_yfirtoku, heild, heild_solur, stemmir, skilgreining }
//
// Reglurnar (EITT flokkunarfall) búa í _tekjulidir.cjs; mánuðir fylgja „Unnið“ (_unnid-sl.cjs). Lesturinn er sá sami og hjá rekstur-yfirlit.cjs
// (_sl-lestur.cjs). Rekstrarskýrsla Brunahólfs (brunaholf /api/tekjulidir) kallar á þetta fall með köku kallandans (aðeins hub_user).
// Tómur lestur eða bilun = 503 með ástæðu (aldrei tölur sem líta út eins og 0). 7 s tímamörk. Engin nöfn kúnna: línuheiti úr vörulista eða
// textar sem koma fyrir oftar en einu sinni; stakar línur eru ekki sýndar hver fyrir sig.
const P = require('./_portal.cjs');
const H = require('./_starfshlid.cjs');
const TL = require('./_tekjulidir.cjs');
const { lesaSolugogn } = require('./_sl-lestur.cjs');
const { stolpiSynduSolur, tekjulidirStolpi, sameinaStolpa } = require('./_tekjulidir-stolpi.cjs');

async function lesa(nu) {
  // GREININGARSKREF 13.12.2026: Stólpa-sóknin tímist út (>7s) gegnum PostgREST í hvert sinn sem hún keyrir
  // SAMHLIÐA lesaSolugogn()-kallinu (sem sjálft gerir 6+ samhliða sóknir á sama Supabase-hýsil) — en sama
  // fyrirspurn keyrir á 58ms í beinu SQL. Grunur: tengjasafn/pípulagning Node-fetch á sama hýsil mettast af
  // solur-lestrinum. Prófað hér: Stólpi SÓTT FYRST, EINN OG SÉR, áður en lesaSolugogn fær að keyra — mælt
  // hvort það losar um tengingu og klárast innan markanna.
  const stolpiRes = await stolpiSynduSolur().then((v) => ({ status: 'fulfilled', value: v }), (e) => ({ status: 'rejected', reason: e }));
  const gRes = await lesaSolugogn({ vorur: true }).then((v) => ({ status: 'fulfilled', value: v }), (e) => ({ status: 'rejected', reason: e }));
  if (gRes.status === 'rejected') throw gRes.reason;
  const g = gRes.value;
  const nuIso = nu.toISOString();
  const r = TL.tekjulidir(g, nuIso);
  // Mánuðir FYRIR T.SL_FRA eiga enga línu í `solur` (appið var ekki í notkun) — lagt OFAN Á r úr Stólpa-
  // reikningum sem þegar eru lesnir (reikningslinur). Valkvætt: vantar lesturinn (t.d. net-villa eða tímamörk)
  // stendur r óbreytt, eins og fyrir þessa breytingu — aldrei fellt fyrir það, aldrei tölur sem líta út eins og 0.
  let stolpiVilla = null;
  if (stolpiRes.status === 'rejected') stolpiVilla = String((stolpiRes.reason && stolpiRes.reason.message) || stolpiRes.reason).slice(0, 200);
  else { try { sameinaStolpa(r, tekjulidirStolpi(stolpiRes.value)); } catch (e) { stolpiVilla = String((e && e.message) || e).slice(0, 200); } }
  // 13.12.2026: mánuðirnir FYRIR T.SL_FRA (öll ár, ekki bara 2026 — breikkað sama dag eftir að hleðsluáætlun-
  // lesturinn kláraði 2020-2026, 4.407/4.420 reikninga) koma úr Stólpa-reikningum, lesnir línu fyrir línu. Talan
  // getur hækkað lítillega eftir því sem lesturinn vinnur sig áfram (13 PDF eftir, lesast ekki sjálfvirkt) og má
  // um tíma vera LÆGRI en Rekstrarskýrsla Brunahólfs sýnir fyrir sömu mánuði (hún les alla stolpi_reikningar.upphaed
  // beint, óháð lestrarstöðu). Ekki villa — fyrirvari. Orðalagið nefnir ekki „þar til lesturinn er búinn": engin
  // leið að vita héðan hvort honum er lokið, og sú fullyrðing yrði úrelt (en skaðlaus) texti eftir að hann klárast.
  const stolpiFyrirvari = 'Mánuðir fyrir maí 2026 koma úr Stólpa-reikningum, lesnir línu fyrir línu af hleðsluáætlun-vélinni — talan getur hækkað lítillega eftir því sem lesturinn vinnur sig áfram og má um tíma vera lægri en á Rekstrarskýrslu.';
  return { maelt_at: nuIso, ...r, skilgreining: TL.SKILGREINING, hopar_heiti: TL.HOPAR, stolpi_villa: stolpiVilla, stolpi_fyrirvari: stolpiVilla ? null : stolpiFyrirvari };
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: P.secHeaders(), body: '' };
  if (event.httpMethod !== 'GET') return P.json(405, { error: 'Aðeins GET' });
  if (!P.dbReady()) return P.json(503, { error: 'Supabase env vantar' });
  const hver = await H.stjornandi(event);
  if (hver.villa) return hver.villa;
  try {
    return P.json(200, await lesa(new Date()));
  } catch (e) {
    const m = String((e && e.message) || e);
    console.error('[tekjulidir]', m.slice(0, 200));
    // tómur lestur: ástæðan er örugg (engin gögn úr Supabase-svari); annað: almenn villa
    if (/skilaði engu/.test(m)) return P.json(503, { error: 'Tekjuliðir ómældir — ' + m });
    return P.json(503, { error: e && e.name === 'TimeoutError' ? 'Tekjuliðir svöruðu of seint — reyndu aftur' : 'Tekjuliðir náðust ekki — reyndu aftur eftir smá stund' });
  }
};
exports._lesa = lesa;
