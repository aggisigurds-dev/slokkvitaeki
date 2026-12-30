// _teikn-spegill.cjs — spegill teikningasafna sem hleypa ekki erlendum netþjónum að (02.12.2026).
//
// MÆLT 02.12.2026 (Móberg 8, Hafnarfirði — „Myndin fékkst ekki (PDF fékkst ekki (502))"):
//   teikningar.hafnarfjordur.is/data/Moberg_6_8_1_0023.pdf
//     frá íslenskri tengingu (skrifstofa) ........ https 200 á 64 ms, http 200 á 34 ms (sami User-Agent og föllin)
//     frá Netlify-falli (AWS) .................... https: ekkert svar → 9 s þakið í teikn-pdf rann út → 502
//                                                  http: 403 á 1,9 s (fasteign-opin ?vefur=)
//     frá Vercel (Kjarni fetch-plan) ............. 502 „Gat ekki sótt af slóðinni" eftir 11 s
//   hafnarfjordur.is og map.is svara Netlify eðlilega; hin sjö söfnin (Kópavogur, Garðabær, Seltjarnarnes, Mosfellsbær,
//   Reykjanesbær, Borgarbyggð, Hveragerði) opnast öll um teikn-pdf. Þetta er því IP-lokun teikningasafns Hafnarfjarðar á
//   erlenda netþjóna — vafri á Íslandi nær í skrána, en hann les hana ekki (safnið sendir enga CORS-hausa).
//
// Lausnin: skrárnar eru speglaðar af íslenskri vél (tools/spegla-teikningar.cjs) í opinberu geymsluna
// turbopaint/teikn-spegill/<hýsill>/<lykill> og teikn-pdf / teikn-blad sækja þær þaðan. Blað sem er ekki í speglinum fær
// skýr skilaboð og beina slóð á safnið (vafri á Íslandi opnar hana) í stað „PDF fékkst ekki (502)".
// Lykillinn er reiknaður eins á báðum endum — hér — svo tólið og föllin geti aldrei misst hvort af öðru.
'use strict';
const crypto = require('node:crypto');

const GEYMSLA = 'https://osfdzskyvisifcwyjkuk.supabase.co';
const FATA = 'turbopaint';
const MAPPA = 'teikn-spegill';
// Söfn sem loka á erlenda netþjóna: spegillinn er spurður FYRST (svarar á ~0,1 s) og beina leiðin fær stutt þak.
const LOKAR_ERLENDUM = new Set(['teikningar.hafnarfjordur.is']);
const SAFN_NAFN = {
  'teikningar.hafnarfjordur.is': 'Hafnarfjarðar',
  'teikningar.gardabaer.is': 'Garðabæjar',
  'gagnasja.kopavogur.is': 'Kópavogs',
  'luks.seltjarnarnes.is': 'Seltjarnarness',
  'luks.mos.is': 'Mosfellsbæjar',
  'teikningar.rnb.is': 'Reykjanesbæjar',
  'snorri.borgarbyggd.is': 'Borgarbyggðar',
  'skrar.gagnaland.is': 'Gagnalands',
  'loftmyndir.arborg.is': 'Árborgar',
};

// Supabase Storage tekur aðeins ASCII-lykla (ekki æ/ð/þ, ekki [ ]) — heiti skrárinnar er einfaldað og stuttri tætingu
// slóðarinnar bætt við svo tvö ólík skjöl með sama einfaldaða heiti rekist aldrei á.
function spegilLykill(slod) {
  const u = new URL(slod);
  let leid = u.pathname;
  try { leid = decodeURIComponent(leid); } catch (_) {}
  const nafn = leid.split('/').pop() || 'skjal';
  const m = /(\.[A-Za-z0-9]{2,5})$/.exec(nafn);
  const ending = m ? m[1].toLowerCase() : '';
  const stofn = (m ? nafn.slice(0, -m[1].length) : nafn)
    .replace(/[æÆ]/g, 'ae').replace(/[ðÐ]/g, 'd').replace(/[þÞ]/g, 'th').replace(/[öÖ]/g, 'o')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 80) || 'skjal';
  const taeting = crypto.createHash('sha1').update(u.hostname + u.pathname).digest('hex').slice(0, 10);
  return MAPPA + '/' + u.hostname + '/' + stofn + '-' + taeting + ending;
}
// 24.12.2026 (Agnar: „ég vil bara að teikningar séu geymdar á Supabase"): ÖLL blöð eru nú lesin þaðan fyrst, ekki aðeins úr söfnum
// sem loka. Það sem er ekki til er sótt í safnið og geymt um leið (geymaMed), svo hvert blað er sótt þangað mest einu sinni.
// Skjalasafn Reykjavíkur á tvær myndir af hverju blaði: frumritið (PDF/TIF, spegilLykill) og 6006 px JPEG-ið sem glugginn
// teiknar (myndLykill). Merki, skurður og veggir eru í pixlum JPEG-sins, svo það er geymt óbreytt.
const myndLykill = (slod) => {
  const l = spegilLykill(slod), i = l.lastIndexOf('/');
  return l.slice(0, i) + '/mynd/' + l.slice(i + 1).replace(/\.info$/, '') + '.jpg';
};
const lykilSlod = (lykill) => GEYMSLA + '/storage/v1/object/public/' + FATA + '/' + lykill;
const spegilSlod = (slod) => GEYMSLA + '/storage/v1/object/public/' + FATA + '/' + spegilLykill(slod);
const upphalSlod = (slod) => GEYMSLA + '/storage/v1/object/' + FATA + '/' + spegilLykill(slod);

// Svar spegilsins (200 með bætum) eða null.
// Þakið gildir þar til HAUSARNIR koma, ekki á lestur skrárinnar: 10 MB skönnun á hægu neti klipptist annars í miðju (sbr. teikn-pdf
// 04.10.2026). Aðeins teikningasnið: annað í geymslunni er ekki blað og fer aldrei áfram á okkar léni.
const TEIKNISNID = /^(image\/(jpeg|png|webp|tiff)|application\/(pdf|octet-stream))\b/i;
async function saekjaSpegil(slod, ms, lykill) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms || 8000);
  try {
    const r = await fetch(lykill ? lykilSlod(lykill) : spegilSlod(slod), { signal: ac.signal });
    if (r.status === 200 && r.body && TEIKNISNID.test(r.headers.get('content-type') || '')) return r;
    try { if (r.body) await r.body.cancel(); } catch (_) {}
  } catch (_) {} finally { clearTimeout(t); }
  return null;
}

// Er skjalið heilt? Klippt sókn eða villusíða má aldrei verða að eintakinu okkar.
function heilt(b, lengd) {
  if (!b || b.length < 2000 || (lengd && b.length !== lengd)) return '';
  if (b[0] === 0xFF && b[1] === 0xD8) return b.subarray(-64).includes(Buffer.from([0xFF, 0xD9])) ? 'image/jpeg' : '';
  if (b.subarray(0, 1024).includes('%PDF-')) return b.subarray(-2048).includes('%%EOF') ? 'application/pdf' : '';
  if ((b[0] === 0x49 && b[1] === 0x49 && b[2] === 42) || (b[0] === 0x4D && b[1] === 0x4D && b[3] === 42)) return lengd ? 'image/tiff' : '';
  return '';
}
async function vista(lykill, baeti, lengd) {
  const tegund = heilt(baeti, lengd), k = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!tegund || !k) return false;
  if (/\/mynd\//.test(lykill) && tegund !== 'image/jpeg') return false;   // glugginn teiknar þetta eintak í <img>; TIF eða PDF birtist þar ekki
  const r = await fetch(GEYMSLA + '/storage/v1/object/' + FATA + '/' + lykill, {
    method: 'POST',
    headers: { apikey: k, Authorization: 'Bearer ' + k, 'Content-Type': tegund, 'x-upsert': 'false', 'Cache-Control': 'max-age=31536000' },
    body: baeti,
    signal: AbortSignal.timeout(60000),
  });
  return r.ok || r.status === 409 || r.status === 400;   // 400/409: blaðið er þegar til
}
// Straumurinn fer óbreyttur til vafrans; sama eintak safnast til hliðar og fer í geymsluna eftir svarið. Bregst aldrei svarinu.
function geymaMed(r, lykill, context) {
  if (!r.body || !process.env.SUPABASE_SERVICE_ROLE_KEY) return r.body;
  const lengd = r.headers.get('content-encoding') ? 0 : Number(r.headers.get('content-length') || 0);
  if (lengd > 40 * 1024 * 1024) return r.body;
  const [ut, eintak] = r.body.tee();
  const verk = new Response(eintak).arrayBuffer().then((a) => vista(lykill, Buffer.from(a), lengd)).catch(() => false);
  if (context && typeof context.waitUntil === 'function') context.waitUntil(verk);
  return ut;
}

// 02.12.2026 (síðar sama dag): blað sem er ekki í speglinum fer í biðröðina teikn_spegill_bidrod; vaktin á
// Skrifstofutölvunni (tools/teikn-spegill-vakt.cjs, á mínútu fresti, íslensk tenging) speglar það og skoðarinn (451)
// reynir sjálfkrafa aftur. Skilar true ef skráð. Kastar aldrei — biðröðin má aldrei fella svarið.
// 24.12.2026: 'lokad' ef vaktin fékk lokunarsíðu síðast (Hafnarfjarðarbær yfir jólin). Blaðið fer samt í biðröð, en kallarinn segir
// strax frá lokuninni í stað þess að lofa blaðinu „innan mínútu“ og reyna í 1,5 mín.
async function skraIBidrod(slod) {
  const lykill = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!lykill) return false;
  let host = ''; try { host = new URL(slod).hostname; } catch (_) { return false; }
  try {
    const r = await fetch(GEYMSLA + '/rest/v1/teikn_spegill_bidrod?on_conflict=slod&select=villa', {
      method: 'POST',
      headers: { apikey: lykill, Authorization: 'Bearer ' + lykill, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=representation' },
      // lokid_at: null → blað sem hvarf úr speglinum fer aftur í biðröð; tilraunir haldast (vaktin hættir eftir 5)
      body: JSON.stringify({ slod, hysill: host, bedid_at: new Date().toISOString(), lokid_at: null }),
      signal: AbortSignal.timeout(2000),
    });
    if (!r.ok) return false;
    const rod = await r.json().catch(() => null);
    return /lokaður/.test(String((rod && rod[0] && rod[0].villa) || '')) ? 'lokad' : true;
  } catch (_) { return false; }
}

// Villutexti sem segir hvað gerðist — ekki „PDF fékkst ekki (502)", og ekki „PDF" um TIF-skönnun.
function villaTexti(slod, stada, bidrod) {
  let host = ''; try { host = new URL(slod).hostname; } catch (_) {}
  const safn = SAFN_NAFN[host] ? 'Teikningasafn ' + SAFN_NAFN[host] : 'Teikningasafnið';
  if (bidrod === 'lokad') return 'Teikningavefur ' + (SAFN_NAFN[host] || 'sveitarfélagsins') + ' er lokaður hjá þeim núna og blaðið er ekki til í afritinu okkar. Reyndu aftur síðar.';
  if (bidrod) return 'Sæki blaðið af teikningasafni ' + (SAFN_NAFN[host] || '') + ' — tekur venjulega innan við mínútu. Reyni sjálfkrafa aftur…';
  // lokunin sést sem ekkert svar (https) eða 403 (http) — annað svar (404 o.s.frv.) er safnið sjálft að svara
  if (LOKAR_ERLENDUM.has(host) && (!stada || stada === 403)) return safn + ' hleypir ekki netþjóninum okkar að og blaðið er ekki komið í spegilinn — opnaðu það beint hjá safninu.';
  if (stada) return safn + ' svaraði ' + stada + '.';
  return safn + ' svaraði ekki í tæka tíð — reyndu aftur eða opnaðu blaðið beint hjá safninu.';
}

module.exports = { GEYMSLA, FATA, MAPPA, LOKAR_ERLENDUM, SAFN_NAFN, spegilLykill, myndLykill, lykilSlod, heilt, vista, geymaMed, spegilSlod, upphalSlod, saekjaSpegil, villaTexti, skraIBidrod };
