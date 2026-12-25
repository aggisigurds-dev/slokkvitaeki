import Hlid from './_starfshlid.cjs';
import Spegill from './_teikn-spegill.cjs';
// teikn-pdf — upprunalega PDF-skjalið á bak við FotoWeb-permalink, af SÖMU rót.
//
// 20.09.2026 (383): teikn-mynd skilar 6006 px JPEG af blaðinu. CAD-uppdrættir eru hins vegar VIGUR-PDF (Fiskislóð 41,
// 1. hæð: 0,4 MB, ~22.000 línuslóðir) og þar eru veggirnir sér línuflokkur (0,48 pt) — sjálfvirk veggjagreining á
// myndinni fann 0,3%, úr vigrinum fæst allt veggjanetið. Biðlarinn les slóðirnar með pdf.js; hér er aðeins skjalið sótt.
//
// FotoWeb afhendir ORIGINAL aðeins um „rendition request": POST /fotoweb/services/renditions → 202 + Location á
// bakgrunnsverk sem skilar skránni þegar hún er tilbúin (mælt: 1,5–3,5 sek). Sama flæði og fetch-plan í Kjarna notar.
// Skannaðir uppdrættir eru líka .pdf (Skútuvogur 4: 10 MB, ein mynd) — þeir eru sendir áfram óbreyttir og biðlarinn
// sér að þar er enginn vigur. Streymt, svo 6 MB svarþak Netlify stoppi þá ekki.

const LEYFDIR = new Set(['skjalasafn.reykjavik.is']);
// 21.09.2026: teikningasöfn Kópavogs, Hafnarfjarðar og Garðabæjar afhenda PDF-ið BEINT (engin .info / rendition).
// Þau senda enga CORS-hausa, svo forskoðunin (384) getur ekki lesið þau úr vafranum — hér eru þau streymd af sömu rót.
// 19.10.2026: luks.mos.is (Mosfellsbær) — 510 af 515 skrám Sunnukrika 3 eru .tif (1–1,5 MB, image/tiff). Vafrinn birtir
// ekki TIFF sjálfur, svo .tif af beinum hýsli er streymd hingað (image/tiff) og 384/451 afkóða hana með UTIF í vafranum;
// með ?nidurhal=1 fer hún sem niðurhal (attachment) með nafni skjalsins. .pdf fer áfram í forskoðun eins og áður.
const BEINIR = new Set(['gagnasja.kopavogur.is', 'teikningar.hafnarfjordur.is', 'teikningar.gardabaer.is', 'luks.seltjarnarnes.is', 'luks.mos.is', 'teikningar.rnb.is', 'snorri.borgarbyggd.is', 'skrar.gagnaland.is', 'loftmyndir.arborg.is']);
// 04.11.2026 (Skúlagata 26, HT-02.11): fjölsíðu-aðaluppdrættir (53 síður, >40 MB) komast ekki í gegn hér — stakar síður
// þeirra, klofnar úr frumritinu, liggja í opinberu Supabase-geymslunni (verkstadir/teikn/…) og eru sóttar sem beint PDF.
// Aðeins opinberir hlutir (/storage/v1/object/public/) — ekki opinn proxy á geymsluna.
const GEYMSLA = 'osfdzskyvisifcwyjkuk.supabase.co';
const beinn = t => BEINIR.has(t.hostname) || (t.hostname === GEYMSLA && t.pathname.startsWith('/storage/v1/object/public/'));
const HAMARK = 40 * 1024 * 1024;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

// 13.10.2026: rendition-flæðið tekur 1,5–8 s í hvert sinn og CDN-hnúturinn geymdi aðeins á sínum stað. Skjölin á bak við
// dagsettu skjalasafns-slóðirnar breytast ekki — varanlega skyndiminnið (durable, öllum hnútum sameiginlegt) geymir þau í ár.
// Villusvör (villa()) bera enga slíka hausa. ?nidurhal=1 er sér lykill (fyrirspurnin er hluti af lyklinum).
function geyma(headers) {
  headers.set('Cache-Control', 'public, max-age=604800');
  headers.set('Netlify-CDN-Cache-Control', 'public, durable, s-maxage=31536000, stale-while-revalidate=604800');
  // Ný birting tæmir skyndiminnið sjálfgefið — merkið heldur skjölunum yfir birtingar. Breytist ÚTTAK fallsins þarf að
  // hreinsa merkið (Netlify purge, cache_tags: ["teikn-pdf"]).
  headers.set('Netlify-Cache-ID', 'teikn-pdf');
}

// auka: { beint, lokad } — slóð frumskjalsins svo biðlarinn geti boðið „Opna hjá safninu" (vafri á Íslandi nær í hana)
function villa(status, error, auka) {
  return new Response(JSON.stringify(Object.assign({ error }, auka || {})), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' },
  });
}

const bida = (ms) => new Promise((r) => setTimeout(r, ms));
// 04.10.2026: AbortSignal.timeout gildir líka um LESTUR svarsins — straumurinn var klipptur eftir 8 s og 10 MB skannaður
// uppdráttur (Skútuvogur 4, 2. hæð) kom 3,0 MB og ólæsilegur. Tímamörkin gilda nú aðeins þangað til hausarnir koma.
async function saekjaMedThaki(slod, ms, valkostir) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), ms);
  try { return await fetch(slod, Object.assign({}, valkostir, { signal: ac.signal })); }
  finally { clearTimeout(t); }
}

export default async (req, context) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  const _hlid = await Hlid.vefHlid(req); if (_hlid) return _hlid;

  const raw = new URL(req.url).searchParams.get('url') || '';
  let target;
  try { target = new URL(raw); } catch { return villa(400, 'Ógild slóð'); }
  if (target.protocol === 'https:' && beinn(target)) {
    const beinTif = /\.tiff?$/i.test(target.pathname);
    if (!beinTif && !/\.pdf$/i.test(target.pathname)) return villa(415, 'Skjalið er hvorki PDF né TIF');
    try {
      // 02.12.2026 (Móberg 8): teikningar.hafnarfjordur.is svarar ekki erlendum netþjónum (mælingin í _teikn-spegill.cjs).
      // Safn sem lokar: spegillinn fyrst, beina leiðin með stuttu þaki (opni safnið aftur nýtist það strax). Hin söfnin:
      // beint eins og áður, ein endurtilraun á snöggri netvillu, og spegillinn sem varaleið.
      const lokar = Spegill.LOKAR_ERLENDUM.has(target.hostname) && target.hostname !== GEYMSLA;
      // 24.12.2026: eintakið á Supabase fyrst fyrir ÖLL söfn (vantar það: ~0,1 s og svo beint)
      const okkar = target.hostname === GEYMSLA;
      let r = okkar ? null : await Spegill.saekjaSpegil(target.href, 6000), stada = 0, leid = r ? 'spegill' : '';
      for (let tilraun = 0; !r && tilraun < (lokar ? 1 : 2); tilraun++) {
        const t0 = Date.now();
        try {
          const b = await saekjaMedThaki(target.href, lokar ? 4000 : 9000, { redirect: 'follow' });
          // 24.12.2026: safnið svarar stundum 200 með VEFSÍÐU (lokunarsíðu) í stað blaðsins; hún fór áður út merkt sem PDF og opnaðist auð
          const vefsida = /text\/html/i.test(b.headers.get('content-type') || '');
          if (b.status === 200 && b.body && !vefsida) { r = b; leid = 'beint'; break; }
          stada = vefsida && b.status === 200 ? 403 : b.status; try { if (b.body) await b.body.cancel(); } catch (_) {}
          if (b.status < 500) break;                       // 403/404 lagast ekki við endurtilraun
        } catch (_) { stada = 0; }
        if (Date.now() - t0 > 3000) break;                 // tímaþakið rann út — engin tími í aðra umferð
      }
      if (!r) {
        const lokad = lokar && (!stada || stada === 403);
        // ekki í speglinum og safnið lokar → í biðröð fyrir vaktina á Skrifstofutölvunni; 451 reynir sjálfkrafa aftur
        const bidrod = lokad ? await Spegill.skraIBidrod(target.href) : false;
        return villa(502, Spegill.villaTexti(target.href, stada, bidrod), { beint: target.href, lokad, bidrod: bidrod === true });
      }
      const lengd = Number(r.headers.get('content-length') || 0);
      if (lengd > HAMARK) return villa(413, 'Skjalið er stærra en 40 MB');
      const headers = new Headers(cors);
      headers.set('X-Teikn-Leid', leid);   // prof-teikningar.cjs sýnir hvort blaðið kom beint eða úr speglinum
      headers.set('Content-Type', beinTif ? 'image/tiff' : 'application/pdf'); headers.set('X-Content-Type-Options', 'nosniff');
      // 19.10.2026 (síðar sama dag): .tif er ekki lengur sjálfkrafa niðurhal — 384/451 afkóða hana í vafranum (UTIF) og
      // birta sem mynd. ?nidurhal=1 gildir áfram fyrir ⬇ Sækja, með nafni skjalsins.
      if (new URL(req.url).searchParams.get('nidurhal')) {
        const nafn = decodeURIComponent(target.pathname.split('/').pop() || 'teikning.pdf').replace(/[^\w.\-]+/g, '_');
        headers.set('Content-Disposition', 'attachment; filename="' + nafn + '"');
      }
      if (lengd) headers.set('Content-Length', String(lengd));
      geyma(headers);
      return new Response(leid === 'beint' && !okkar ? Spegill.geymaMed(r, Spegill.spegilLykill(target.href), context) : r.body, { status: 200, headers });
    } catch (_) { return villa(502, Spegill.villaTexti(target.href, 0), { beint: target.href }); }
  }
  if (target.protocol !== 'https:' || !LEYFDIR.has(target.hostname)) return villa(403, 'Hýsillinn er ekki leyfður');
  // 05.10.2026 (438): skannaðar teikningar (.tif.info) — frumritið er taplaust og skarpara en 6006 px JPEG-ið.
  const tif = /\.tiff?\.info$/i.test(target.pathname);
  if (!tif && !/\.pdf\.info$/i.test(target.pathname)) return villa(415, 'Teikningin er ekki PDF — enginn vigur til að lesa.');

  // Svarið er eins hvort sem það kemur úr geymslunni okkar eða beint úr safninu
  const svara = (r, leid) => {
    const lengd = Number(r.headers.get('content-length') || 0);
    if (lengd > HAMARK) return villa(413, 'Skjalið er stærra en 40 MB');
    const headers = new Headers(cors);
    headers.set('X-Teikn-Leid', leid);
    headers.set('Content-Type', tif ? 'image/tiff' : 'application/pdf'); headers.set('X-Content-Type-Options', 'nosniff');
    // ?nidurhal=1 (384, „Sækja í fullum gæðum"): vista sem skrá með nafni skjalsins í stað þess að opna í flipa.
    if (new URL(req.url).searchParams.get('nidurhal')) {
      const nafn = decodeURIComponent(target.pathname.split('/').pop() || 'teikning.pdf.info').replace(/\.info$/i, '').replace(/[^\w.\-]+/g, '_');
      headers.set('Content-Disposition', 'attachment; filename="' + nafn + '"');
    }
    if (lengd) headers.set('Content-Length', String(lengd));
    geyma(headers);
    return new Response(leid === 'beint' ? Spegill.geymaMed(r, Spegill.spegilLykill(target.href), context) : r.body, { status: 200, headers });
  };
  const eintak = await Spegill.saekjaSpegil(target.href, 6000);
  if (eintak) return svara(eintak, 'spegill');

  const base = target.protocol + '//' + target.host;
  try {
    const bidja = await fetch(base + '/fotoweb/services/renditions', {
      method: 'POST',
      headers: {
        'content-type': 'application/vnd.fotoware.rendition-request+json',
        accept: 'application/vnd.fotoware.rendition-response+json',
      },
      body: JSON.stringify({ href: target.pathname + '/__renditions/ORIGINAL' }),
      signal: AbortSignal.timeout(8000),
    });
    if (bidja.status !== 202 && bidja.status !== 200) return villa(502, 'Skjalasafnið hafnaði beiðninni (' + bidja.status + ')');
    let stadur = bidja.headers.get('location');
    if (!stadur) { const b = await bidja.json().catch(() => null); stadur = b && b.href; }
    if (!stadur) return villa(502, 'Skjalasafnið gaf enga slóð á skjalið');
    const slod = stadur.startsWith('http') ? stadur : base + stadur;

    for (let i = 0; i < 9; i++) {
      if (i) await bida(800);
      const r = await saekjaMedThaki(slod, 8000, { redirect: 'follow' });
      if (r.status === 200) {
        const tegund = r.headers.get('content-type') || '';
        if (/text\/html|json/i.test(tegund)) continue;               // enn í vinnslu
        return svara(r, 'beint');
      }
      if (r.status >= 400 && r.status !== 404) return villa(502, 'Skjalasafnið svaraði ' + r.status);
    }
    return villa(504, 'Skjalið var ekki tilbúið í tæka tíð — reyndu aftur.');
  } catch (_) {
    return villa(502, 'Náði ekki í PDF-skjalið');
  }
};
