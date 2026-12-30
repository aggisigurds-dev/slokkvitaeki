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
const { STOLPI_AR, toppStolpa, stolpiSynduSolur, tekjulidirStolpi, sameinaStolpa } = require('./_tekjulidir-stolpi.cjs');

// Ár ÁÐUR en appið tók við (2025 og fyrr): engar `solur` — allt úr Stólpa. Bregðist lesturinn er svarið villa, aldrei tafla af núllum.
async function lesaEldraAr(nu, ar) {
  const sp = await stolpiSynduSolur(ar);
  if (!sp.length) throw new Error('Stólpa-lesturinn skilaði engu fyrir ' + ar);
  const nuIso = nu.toISOString();
  const tom = { solur: [], voidIds: [], skyrslur: [], verkbeidnir: [], verklidir: [], frumsolur: [], vorur: [] };
  const r = TL.tekjulidir(tom, nuIso), st = tekjulidirStolpi(sp);
  sameinaStolpa(r, st); toppStolpa(r, st);
  const fyrirvari = 'Stólpa-reikningar ' + ar + ' eru flokkaðir eftir línunum sem lesnar eru af PDF-unum; reikningur sem ekki er lesinn telst samt, óflokkaður (upphæð ÷ 1,24).';
  return { maelt_at: nuIso, ar, ...r, skilgreining: TL.SKILGREINING, hopar_heiti: TL.HOPAR, stolpi_villa: null, stolpi_fyrirvari: fyrirvari };
}

async function lesa(nu, ar) {
  if (ar && ar < STOLPI_AR) return lesaEldraAr(nu, ar);
  // GREINT 13.12.2026 (kóðayfirferð): Stólpa-sóknin (v_tekjulidir_stolpi_linur) tímist oft út (>7s) gegnum
  // PostgREST, bæði samhliða OG eftir að hafa fengið að keyra fyrst og eina — en sama fyrirspurn, sama
  // fyrirspurnarplan, keyrt AS service_role, tekur 49 ms í beinu SQL (sannreynt með `set role service_role`).
  // Þrjár skýringar útilokaðar með mælingu: ekki tengjasafns-mettun (brást líka eina og sér), ekki RLS
  // (service_role er bypassrls=true), ekki fjarlægð (Netlify "dub" og Supabase "eu-west-1" eru sama svæði).
  // Orsökin er því í Supabase-hliðinni á PostgREST/tengslasafninu sjálfu (Supavisor) undir álagi frá ÖLLU
  // kerfinu, ekki í þessari fyrirspurn — utan seilingar þessa falls að laga. Lesnir SAMHLIÐA (öruggara en röð:
  // versta tilfellið verður max(≈7s,≈7s), ekki summa þeirra sem hefði sprengt Netlify-fallsins 10s mörk).
  // Niðurstaðan er ÁFRAM rétt og skaðlaus þótt þetta gerist: `stolpi_villa` fyllist, restin af svarinu stendur.
  const [gRes, stolpiRes] = await Promise.allSettled([lesaSolugogn({ vorur: true }), stolpiSynduSolur()]);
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
  const stolpiFyrirvari = 'Stólpa-reikningar 2026 (jan.–maí) eru flokkaðir eftir línum sem hleðsluáætlun-vélin les af PDF-unum; reikningur sem ekki er lesinn enn telst samt, óflokkaður (upphæð ÷ 1,24). Heildin er sú sama og á Rekstrarskýrslu.';
  return { maelt_at: nuIso, ...r, skilgreining: TL.SKILGREINING, hopar_heiti: TL.HOPAR, stolpi_villa: stolpiVilla, stolpi_fyrirvari: stolpiVilla ? null : stolpiFyrirvari };
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: P.secHeaders(), body: '' };
  if (event.httpMethod !== 'GET') return P.json(405, { error: 'Aðeins GET' });
  if (!P.dbReady()) return P.json(503, { error: 'Supabase env vantar' });
  const hver = await H.stjornandi(event);
  if (hver.villa) return hver.villa;
  const q = String((event.queryStringParameters && event.queryStringParameters.ar) || '');
  // 25.12.2026: líðandi ár má biðja um líka eftir áramót (samanburðurinn á Heimdalli). Ár frá STOLPI_AR skila öllum mánuðum appsins; kallandinn velur árið úr mánaðalyklunum.
  const hamark = Math.max(STOLPI_AR, new Date().getFullYear());
  if (q && !(/^20\d\d$/.test(q) && +q >= 2023 && +q <= hamark)) return P.json(400, { error: 'ar verður að vera frá 2023 til ' + hamark });
  try {
    return P.json(200, await lesa(new Date(), q ? +q : null));
  } catch (e) {
    const m = String((e && e.message) || e);
    console.error('[tekjulidir]', m.slice(0, 200));
    // tómur lestur: ástæðan er örugg (engin gögn úr Supabase-svari); annað: almenn villa
    if (/skilaði engu/.test(m)) return P.json(503, { error: 'Tekjuliðir ómældir — ' + m });
    return P.json(503, { error: e && e.name === 'TimeoutError' ? 'Tekjuliðir svöruðu of seint — reyndu aftur' : 'Tekjuliðir náðust ekki — reyndu aftur eftir smá stund' });
  }
};
exports._lesa = lesa;
