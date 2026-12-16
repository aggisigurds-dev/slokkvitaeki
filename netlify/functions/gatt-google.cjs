// gatt-google.cjs — „Skrá inn með Google“ á Þjónustuvefinn (/gatt/). Lykilorðaleiðin (gatt-login) stendur óbreytt.
//
//   GET /api/gatt-google?start=1          → vísar á Google (authorization code flow, state + nonce í undirrituðum cookie)
//   GET /api/gatt-google?code=…&state=…   → Google vísar hingað; fallið sækir id_token beint af token-endapunkti Google
//                                           (TLS, ekki gegnum vafra), athugar það og vísar á /gatt/ með session-cookie
//
// Reglurnar (Agnar 16.11.2026): netfangið verður að vera STAÐFEST af Google (email_verified) og passa við netfang sem þegar
// er skráð á virkan gáttaraðgang (portal_notendur / portal_users). ALDREI sjálfvirk ný aðgangsstofnun. Sé netfangið á
// aðgöngum tveggja félaga (tvö ólík base_id) er því HAFNAÐ — ekki giskað á félag, svo enginn komist í gögn annars félags.
// Villur eru alltaf almennar (?gerr=<kóði>) og ljóstra ekki upp hvort netfang er til eða á tveimur félögum.
//
// Env (Netlify): GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET (+ PORTAL_JWT_SECRET o.fl. sem _portal þarf). GOOGLE_REDIRECT_URI er
// valfrjálst (sjálfgefið https://brunaholf.netlify.app/api/gatt-google) og verður að vera skráð óbreytt í Google Cloud Console.
// Vanti lyklana er fallið LOKAÐ (gerr=ekki_uppsett). Redirect-slóðin kemur aldrei úr beiðni (Host-haus).

const crypto = require('crypto');
const P = require('./_portal.cjs');

const CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';
const CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || '';
const REDIRECT_URI = process.env.GOOGLE_REDIRECT_URI || 'https://brunaholf.netlify.app/api/gatt-google';
const OAUTH_COOKIE = 'gatt_oauth';
const OAUTH_TTL = 600; // 10 mín til að ljúka innskráningu hjá Google

function oauthCookie(token) {
  return `${OAUTH_COOKIE}=${encodeURIComponent(token)}; HttpOnly; Secure; SameSite=Lax; Path=/api/gatt-google; Max-Age=${OAUTH_TTL}`;
}
function clearOauthCookie() {
  return `${OAUTH_COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/api/gatt-google; Max-Age=0`;
}
function heim(kodi, cookies) {
  const h = P.secHeaders({ Location: '/gatt/' + (kodi ? '?gerr=' + kodi : '') });
  const out = { statusCode: 302, headers: h, body: '' };
  if (cookies && cookies.length) out.multiValueHeaders = { 'Set-Cookie': cookies }; // fyrst og fremst clear-cookie + session
  return out;
}
function jafnt(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// Finnur EINN gáttaraðgang fyrir staðfest netfang, eða null (óþekkt, óvirkt, læst, tvítekið, tvö félög).
async function finnaAdgang(email) {
  const q = encodeURIComponent(email);
  const [nr, ur] = await Promise.all([
    P.sbGet(`portal_notendur?email=eq.${q}&active=eq.true&select=*&limit=5`),
    P.sbGet(`portal_users?email=eq.${q}&active=eq.true&select=*&limit=5`),
  ]);
  if (!nr.ok || !ur.ok) throw new Error('adgangur_leit');
  const notendur = await nr.json();
  const felog = await ur.json();
  const baseIds = new Set([...notendur, ...felog].map((u) => String(u.base_id)));
  if (baseIds.size !== 1) return null;                 // enginn aðgangur, eða netfangið er á tveimur félögum
  if (notendur.length > 1 || (!notendur.length && felog.length !== 1)) return null; // tvíræður notandi innan félags
  const user = notendur.length ? notendur[0] : felog[0];
  if (user.locked_until && new Date(user.locked_until) > new Date()) return null;
  return { user, notandi: notendur.length ? user : null, tafla: notendur.length ? 'portal_notendur' : 'portal_users' };
}

exports.handler = async (event) => {
  if (event.httpMethod !== 'GET') return P.json(405, { error: 'GET only' });
  if (!P.envReady() || !CLIENT_ID || !CLIENT_SECRET) return heim('ekki_uppsett');
  const qs = event.queryStringParameters || {};

  // ── 1. Byrja: state + nonce í undirrituðum cookie, vísa á Google ──
  if (qs.start) {
    const st = crypto.randomBytes(16).toString('hex');
    const nonce = crypto.randomBytes(16).toString('hex');
    const cookie = oauthCookie(P.signToken({ st, nonce, gg: 1 }, OAUTH_TTL));
    const url = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
      client_id: CLIENT_ID, redirect_uri: REDIRECT_URI, response_type: 'code', scope: 'openid email',
      state: st, nonce, prompt: 'select_account',
    }).toString();
    return { statusCode: 302, headers: P.secHeaders({ Location: url, 'Set-Cookie': cookie }), body: '' };
  }

  // ── 2. Til baka frá Google ──
  const clear = [clearOauthCookie()];
  if (qs.error) return heim('haett', clear);                                  // t.d. access_denied (notandi hætti við)
  if (!qs.code || !qs.state) return heim('utrunnid', clear);
  const lota = P.verifyToken(P.parseCookies(event)[OAUTH_COOKIE]);
  if (!lota || !lota.gg || !lota.st || !lota.nonce || !jafnt(lota.st, qs.state)) return heim('utrunnid', clear); // CSRF / útrunnið

  try {
    const tr = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code: String(qs.code), client_id: CLIENT_ID, client_secret: CLIENT_SECRET, redirect_uri: REDIRECT_URI, grant_type: 'authorization_code' }).toString(),
    });
    if (!tr.ok) return heim('villa', clear);
    const tj = await tr.json();
    // id_token kemur beint frá token-endapunkti Google yfir TLS (OIDC Core 3.1.3.7) — undirskrift þarf því ekki, en efnið er athugað.
    const parts = String(tj.id_token || '').split('.');
    if (parts.length !== 3) return heim('villa', clear);
    let c;
    try { c = JSON.parse(Buffer.from(parts[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')); }
    catch { return heim('villa', clear); }
    if (!c || typeof c !== 'object') return heim('villa', clear);
    const now = Math.floor(Date.now() / 1000);
    const audOk = Array.isArray(c.aud) ? c.aud.includes(CLIENT_ID) : c.aud === CLIENT_ID;
    const issOk = c.iss === 'https://accounts.google.com' || c.iss === 'accounts.google.com';
    if (!audOk || !issOk || typeof c.exp !== 'number' || c.exp < now || !c.nonce || !jafnt(c.nonce, lota.nonce)) return heim('villa', clear);
    const email = String(c.email || '').trim().toLowerCase();
    if (!email || !(c.email_verified === true || c.email_verified === 'true')) return heim('ekki_skrad', clear);

    const f = await finnaAdgang(email);
    if (!f) return heim('ekki_skrad', clear);
    const { user, notandi, tafla } = f;
    try { await P.sbPatch(`${tafla}?id=eq.${user.id}`, { last_login: new Date().toISOString() }); } catch (_) {} // failed_attempts/lás óbreytt

    let token;
    if (notandi) {
      let felag = null;
      try { const fr = await P.sbGet(`portal_users?base_id=eq.${notandi.base_id}&active=eq.true&select=theme,display_name&limit=1`); felag = fr.ok ? ((await fr.json())[0] || null) : null; } catch (_) {}
      token = P.signToken({ base_id: notandi.base_id, email: notandi.email, theme: (felag && felag.theme) || 'boss',
        name: notandi.nafn || (felag && felag.display_name) || '', uid: notandi.id, hlutverk: notandi.hlutverk,
        eignir: Array.isArray(notandi.eignir) && notandi.eignir.length ? notandi.eignir : null });
    } else {
      token = P.signToken({ base_id: user.base_id, email: user.email, theme: user.theme || 'boss', name: user.display_name || '', hlutverk: 'stjornandi' });
    }
    return heim('', [clearOauthCookie(), P.sessionCookie(token)]);
  } catch (e) {
    return heim('villa', clear);
  }
};
