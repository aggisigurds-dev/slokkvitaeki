import Hlid from './_starfshlid.cjs';
import Leidretting from './_heimilisfang-leidretting.cjs';
/**
 * Landnúmer lookup — server-side proxy (2026-08-28, ósk Agnars).
 *
 * Tvívirka leitin: HEIMILISFANG → LANDNÚMER → TEIKNINGAR.
 * Skref 1 er hér. HMS/Fasteignaskrá (geo.fasteignaskra.is) skilar hreinu JSON
 * en sendir ENGIN CORS-haus (staðfest 28.08: svarið hefur ekkert
 * `access-control-allow-origin`), svo vafrinn getur ekki kallað beint. Sama
 * ástæða og kt-lookup er til fyrir — og sama lausn.
 *
 * Endapunktur:
 *   GET /.netlify/functions/landnr?leit=Skútuvogur%204
 *   →  { results: [ { landnr, label, heinum, x, y } ] }
 *
 * Upprunasvarið lítur svona út:
 *   [{"Heinum":1016256,"X":361362.5,"Y":407183.5,
 *     "Vef_Birting":"Skútuvogur 4  (104) - L 105166","Landnr":105166}]
 *
 * Skref 2 þarf ENGA þjónustu — landnúmerið fer beint í slóð:
 *   https://skjalasafn.reykjavik.is/fotoweb/archives/5000-Aðaluppdrættir/?q=<landnr>
 *   https://geo.fasteignaskra.is/landeignaskra/<landnr>
 */
const SRC = 'https://geo.fasteignaskra.is/landeignaskra/search';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export default async (req) => {
  // 204 MÁ EKKI hafa meginmál — `new Response('', {status:204})` kastar og
  // Netlify skilar þá 502 (staðfest á lifandi falli 28.08). Verður að vera null.
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  const _hlid = await Hlid.vefHlid(req); if (_hlid) return _hlid;

  const url = new URL(req.url);
  const leit = (url.searchParams.get('leit') || url.searchParams.get('term') || '').trim();
  if (leit.length < 2) {
    return json({ results: [], error: 'Sláðu inn a.m.k. tvo stafi.' }, 400);
  }

  try {
    let results = await leitaHMS(leit);
    // Lausleit sem fann aðra götu („Ármúla 32, 108 Reykjavík" → Reykjavíkurvegur 32) telst ekkert.
    if (results.length && !Leidretting.rettGata(results.map((x) => x.label), leit)) results = [];
    // 02.12.2026: ekkert fannst → leiðrétta götuheitið (broddstafir, þágufall, „…, 108 Reykjavík" án kommu,
    // innsláttarvillur) og leita aftur. Jöfn leiðrétting á fleiri götur (Mosberg → Móberg / Móaberg) → allar sýndar.
    let leidrett = null;
    if (!results.length) {
      const h = Leidretting.thatta(leit);
      for (const t of Leidretting.leidrettingar(leit, 3)) {
        let r2 = await leitaHMS(t.texti);
        if (t.postnr) { const iPn = r2.filter((x) => x.label.includes('(' + t.postnr + ')')); if (iPn.length) r2 = iPn; }
        if (r2.length) { results.push(...r2); if (!leidrett) leidrett = t.texti; }
      }
      const sed = new Set();
      results = results.filter((x) => { const k = x.landnr + '|' + x.label; return sed.has(k) ? false : sed.add(k); });
      // Nákvæmt húsnúmer fremst („Ármúli 32" á undan „Ármúli 32A")
      if (h && h.husnr != null) results.sort((a, b) => (nrPassar(b.label, h) ? 1 : 0) - (nrPassar(a.label, h) ? 1 : 0));
    }
    // ?greina=1 (533/500: ✓/⚠ við heimilisfang): hvernig götuheitið er skrifað miðað við Staðfangaskrá.
    const greining = url.searchParams.get('greina') ? Leidretting.greina(leit) : undefined;
    // 02.12.2026: Landeignaskrá skráir LÓÐIR („Laugavegur 116-120"), ekki staðföng — „Laugavegur 120" leit út fyrir
    // að vanta. Staðfangaskrá (WFS) gefur nákvæm staðföng: gata + húsnúmer (+ bil) → póstnúmer og landnúmer.
    if (greining && greining.nf && greining.husnr != null) {
      try { greining.stadfong = await stadfongWFS(greining); } catch (_) { greining.stadfong = null; }
    }
    return json(Object.assign({ results }, leidrett ? { leidrett } : {}, greining ? { greining } : {}));
  } catch (e) {
    return json({ results: [], error: String((e && e.message) || e) }, 502);
  }
};

const WFS = 'https://geo.fasteignaskra.is/ws/geoserver/wfs';
const cql = (s) => "'" + String(s).replace(/'/g, "''") + "'";
/** Staðföng á götunni með þessu húsnúmeri (eða innan bils). [{ gata, husnr, bokst, postnr, landnr }] */
async function stadfongWFS(g) {
  const nr = g.husnr2 && g.husnr2 > g.husnr ? `HUSNR BETWEEN ${g.husnr} AND ${g.husnr2}` : `HUSNR=${g.husnr}`;
  const f = `(HEITI_NF ILIKE ${cql(g.nf)} OR HEITI_TGF ILIKE ${cql(g.nf)}) AND ${nr}`;
  const u = `${WFS}?service=WFS&version=1.1.0&request=GetFeature&typename=fasteignaskra:VSTADF_ALLT&outputFormat=application/json&maxFeatures=40&propertyName=HEITI_NF,HUSNR,BOKST,POSTNR,LANDNR&CQL_FILTER=${encodeURIComponent(f)}`;
  const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0 (Slokkvitaeki/1.0)' }, signal: AbortSignal.timeout(7000) });
  if (!r.ok) return null;
  const d = await r.json();
  const sed = new Set();
  return (d.features || []).map((x) => x.properties || {}).filter((p) => p.LANDNR)
    .map((p) => ({ gata: p.HEITI_NF, husnr: p.HUSNR, bokst: String(p.BOKST || '').toUpperCase(), postnr: p.POSTNR, landnr: p.LANDNR }))
    .filter((p) => { const k = p.gata + p.husnr + p.bokst + p.postnr; return sed.has(k) ? false : sed.add(k); });
}

function nrPassar(label, h) {
  const m = /^\D+?\s(\d{1,4})\s*([A-Za-zÁÐÉÍÓÚÝÞÆÖáðéíóúýþæö])?\b/.exec(label);
  return !!m && Number(m[1]) === h.husnr && String(m[2] || '').toUpperCase() === String(h.bokst || '');
}

async function leitaHMS(term) {
  const r = await fetch(SRC + '?term=' + encodeURIComponent(term), {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Slokkvitaeki/1.0; +https://slokkvitaeki.netlify.app)',
      'Accept': 'application/json, text/javascript, */*',
    },
    signal: AbortSignal.timeout(9000),
  });
  if (!r.ok) throw new Error('Landeignaskrá svaraði ' + r.status);
  // Content-Type er 'application/javascript' þótt innihaldið sé JSON — því
  // er textinn lesinn og þáttaður sjálf, ekki r.json().
  const txt = await r.text();
  let raw;
  try { raw = JSON.parse(txt); } catch (_) { throw new Error('Óskiljanlegt svar frá Landeignaskrá'); }
  if (!Array.isArray(raw)) raw = [];
  return raw.map(x => ({
    landnr: x.Landnr != null ? Number(x.Landnr) : null,
    // „Skútuvogur 4  (104) - L 105166" — tvöfalt bil í upprunanum, hreinsað.
    label: String(x.Vef_Birting || '').replace(/\s+/g, ' ').trim(),
    heinum: x.Heinum != null ? Number(x.Heinum) : null,
    x: x.X != null ? Number(x.X) : null,
    y: x.Y != null ? Number(x.Y) : null,
  })).filter(x => x.landnr);
}

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, cors),
  });
}
