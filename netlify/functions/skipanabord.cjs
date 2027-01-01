// skipanabord.cjs — Skipanaborð Brunahólfs innfellt í Þjónustuborðs-appinu: ljósin og póstbeiðnirnar (01.01.2027). AÐEINS LESTUR.
//
//   GET /api/skipanabord?hvad=stada | postur → svar brunaholf /api/skipanabord-stada | -postur, óbreytt
//
// Síðan sjálf er á brunaholf.netlify.app. Innfelld hér (iframe) fylgir innskráningarkakan henni ekki (SameSite=Lax milli vefja) og
// þjónstókinn x-hub-toki dugar ekki: föllin krefjast STJÓRNANDA. Appið kallar því hingað með eigin köku (js/patches/514-bh-bru.js) og
// kakan er send áfram — sami notandi, sami réttur. Sama aðferð og bokhald() í kerfisyfirlit.cjs.
const P = require('./_portal.cjs');
const H = require('./_starfshlid.cjs');

const BH = (process.env.BRUNAHOLF_URL || 'https://brunaholf.netlify.app').replace(/\/$/, '');
const LEYFT = new Set(['stada', 'postur']);

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: P.secHeaders(), body: '' };
  if (event.httpMethod !== 'GET') return P.json(405, { error: 'GET' });
  const hvad = String((event.queryStringParameters || {}).hvad || '');
  if (!LEYFT.has(hvad)) return P.json(400, { error: 'hvad: stada eða postur' });
  const g = await H.stjornandi(event);
  if (g.villa) return g.villa;
  const m = /(?:^|;\s*)hub_user=([^;]+)/.exec(String((event.headers && (event.headers.cookie || event.headers.Cookie)) || ''));
  if (!m) return P.json(401, { error: 'Innskráning vantar' });
  try {
    const r = await fetch(`${BH}/api/skipanabord-${hvad}`, { headers: { accept: 'application/json', cookie: `hub_user=${m[1]}`, 'x-hub-toki': '' }, signal: AbortSignal.timeout(9500) });
    const j = await r.json().catch(() => null);
    if (r.status === 401 || r.status === 403) return P.json(r.status, { error: 'Brunahólf hafnaði innskráningunni' });
    if (!r.ok || !j) return P.json(502, { error: 'Brunahólf svaraði ekki (' + r.status + ')' });
    return P.json(200, j);
  } catch (_) {
    return P.json(502, { error: 'Brunahólf svaraði ekki' });
  }
};
