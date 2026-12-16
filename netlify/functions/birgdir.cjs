// birgdir.cjs — birgðabreytingar MEÐ skráðri sögu (16.12.2026, verk ed8d1469: „þess vegna er ekki hægt að rekja
// hvernig vörur fóru undir 0"). Birgðasíðan skrifaði vorur.birgdir beint úr vafranum og ekkert skráðist.
//
//   POST { action:'magn', vara_id, nytt, fyrir }     innslegin / talin tala; 409 ef staðan hefur breyst síðan
//   POST { action:'magn', vara_id, breyting }        ± Nota: lagt ofan á stöðuna eins og hún er á þjóninum
//        + tegund: 'leidretting' | 'talning' · skyring
//
// vorur.birgdir er skrifað skilyrt á lesnu stöðuna og hreyfingin skráð í vorur_hreyfingar (RLS án reglna: aðeins
// þjónustulykillinn). Hausinn x-birgdir-skrad segir gagnagrunns-kveikjunni (sql/birgdahreyfingar-sjalfvirkar.sql,
// þegar hún hefur verið keyrð) að skriftin sé þegar skráð. Starfsmannahlið eins og innflutningur.cjs.

const P = require('./_portal.cjs');
const H = require('./_starfshlid.cjs');

const ENGAR_BIRGDIR = ['Þjónusta', 'Vinna og akstur', 'Leiga'];
const TEGUNDIR = ['leidretting', 'talning'];

async function sb(slod, init = {}) {
  const r = await fetch(`${P.SUPABASE_URL}/rest/v1/${slod}`, {
    ...init,
    headers: {
      apikey: P.SUPABASE_KEY,
      Authorization: `Bearer ${P.SUPABASE_KEY}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`${r.status} ${slod.split('?')[0]}: ${t.slice(0, 200)}`);
  return t ? JSON.parse(t) : null;
}
const skila = { Prefer: 'return=representation' };
const sia = (v) => (v == null ? 'is.null' : `eq.${v}`);
const idOk = (x) => Number.isInteger(Number(x)) && Number(x) > 0;
// null = ótalið (ekki núll). NaN = ógilt gildi.
const heil = (x) => (x === null || x === undefined || x === '' ? null : Number.isInteger(Number(x)) ? Number(x) : NaN);

// ± breyting ofan á stöðu: frádráttur stöðvast við 0 þegar staðan var ekki neikvæð fyrir; viðbót á neikvæða stöðu
// vinnur upp hallann (áður gerði Math.max(0, …) úr −18 + 5 núll og hallinn hvarf).
function beita(nu, d) {
  const b = nu == null ? 0 : Number(nu);
  let n = b + d;
  if (d < 0 && b >= 0) n = Math.max(0, n);
  return Math.round(n);
}

async function skraHreyfingu(rod) {
  try {
    const [ny] = await sb('vorur_hreyfingar', { method: 'POST', headers: skila, body: JSON.stringify(rod) });
    return { hreyfing: ny };
  } catch (e) {
    console.error('[birgdir] hreyfing', e);
    return { hreyfing: null, hreyfing_villa: e && e.message ? e.message : String(e) };
  }
}

// Skrifar vorur.birgdir skilyrt á `nu` (og segir kveikjunni að skráningin komi héðan).
async function skrifaBirgdir(varaId, nu, nytt) {
  const rows = await sb(`vorur?id=eq.${Number(varaId)}&birgdir=${sia(nu)}`, {
    method: 'PATCH', headers: { ...skila, 'x-birgdir-skrad': '1' }, body: JSON.stringify({ birgdir: nytt }) });
  return !!(rows && rows.length);
}

async function lesaVoru(id) {
  const rows = await sb(`vorur?id=eq.${Number(id)}&select=id,nafn,flokkur,birgdir,kostnadarverd`);
  return rows && rows[0];
}

async function magn(b, nafn) {
  if (!idOk(b.vara_id)) return P.json(400, { error: 'Ógilt vörunúmer' });
  const tegund = b.tegund || 'leidretting';
  if (!TEGUNDIR.includes(tegund)) return P.json(400, { error: 'Óþekkt tegund hreyfingar' });
  const v = await lesaVoru(b.vara_id);
  if (!v) return P.json(404, { error: 'Varan fannst ekki' });
  if (ENGAR_BIRGDIR.includes(v.flokkur || '')) return P.json(400, { error: 'Þessi vara er þjónusta og á engar birgðir' });
  const nu = v.birgdir == null ? null : Number(v.birgdir);

  let nytt;
  if (b.breyting != null) {
    const d = Number(b.breyting);
    if (!Number.isInteger(d) || !d) return P.json(400, { error: 'Breytingin þarf að vera heil tala, ekki 0' });
    nytt = beita(nu, d);
  } else {
    nytt = heil(b.nytt);
    if (Number.isNaN(nytt) || (nytt != null && nytt < 0)) return P.json(400, { error: 'Magnið þarf að vera heil tala, 0 eða hærri' });
    if (b.fyrir !== undefined && heil(b.fyrir) !== nu) {
      return P.json(409, { error: `Birgðastaðan hefur breyst á meðan (er nú ${nu == null ? 'ótalin' : nu}). Athugaðu töluna og staðfestu aftur.`, birgdir: nu });
    }
  }
  if (tegund === 'talning' && nytt == null) return P.json(400, { error: 'Talið magn vantar' });

  // Óbreytt: engin skrift. Talning sem staðfestir sömu tölu er samt skráð — hún er staðfesting á lagernum.
  if (nytt === nu && tegund !== 'talning') return P.json(200, { ok: true, fyrir: nu, birgdir: nu, hreyfing: null });
  if (nytt !== nu && !(await skrifaBirgdir(v.id, nu, nytt))) {
    return P.json(409, { error: 'Vörunni var breytt á meðan — ekkert skrifað. Reyndu aftur.' });
  }
  const skyring = b.skyring == null ? null : String(b.skyring).trim().slice(0, 300) || null;
  const s = await skraHreyfingu({
    vara_id: v.id, dags: new Date().toISOString().slice(0, 10), tegund,
    magn: nu != null && nytt != null ? nytt - nu : null,
    birgdir_fyrir: nu, birgdir_eftir: nytt, athugasemd: skyring, skrad_af: nafn || null,
  });
  return P.json(200, { ok: true, fyrir: nu, birgdir: nytt, ...s });
}

// Talningar frá og með degi (allar vélar sjá sama framvindu; CSV við áramótatalningu, 16. gr. laga 145/1994).
async function talningar(fra) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(fra || ''))) return P.json(400, { error: 'Ógild dagsetning' });
  const allar = [];
  for (let off = 0; off < 20000; off += 1000) {
    const s = await sb(`vorur_hreyfingar?tegund=eq.talning&dags=gte.${fra}&afturkallad_at=is.null&select=id,vara_id,birgdir_fyrir,birgdir_eftir,magn,skrad_af,created_at&order=created_at.desc,id.desc&limit=1000&offset=${off}`);
    allar.push(...(s || []));
    if (!s || s.length < 1000) break;
  }
  return P.json(200, { talningar: allar });
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: P.secHeaders(), body: '' };
  if (!P.dbReady()) return P.json(503, { error: 'Supabase env vantar' });
  const hver = await H.starfsmadur(event);
  if (hver.villa) return hver.villa;

  try {
    if (event.httpMethod === 'GET') {
      const q = event.queryStringParameters || {};
      if (q.talningar != null) return await talningar(q.talningar);
      return P.json(400, { error: 'Óþekkt fyrirspurn' });
    }
    if (event.httpMethod !== 'POST') return P.json(405, { error: 'Aðeins GET og POST' });
    let b;
    try { b = JSON.parse(event.body || '{}'); } catch (_) { return P.json(400, { error: 'Ógilt JSON' }); }
    if (b.action === 'magn') return await magn(b, hver.nafn);
    return P.json(400, { error: 'Óþekkt aðgerð' });
  } catch (e) {
    console.error('[birgdir]', e);
    return P.json(502, { error: 'Náði ekki í gögn: ' + (e && e.message ? e.message : String(e)) });
  }
};

exports.beita = beita;
