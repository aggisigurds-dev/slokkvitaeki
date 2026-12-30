// _innskraning.cjs — EIN leið fyrir öll tól hússins að auðkenna sig gagnvart Supabase (04.12.2026).
//
// Síðan RLS-lokunina 23.11.2026 hefur anon-lykillinn í js/config.js ekkert GRANT á 127 töflum. Tól sem lásu með
// honum fengu 401: gagnaverðir CI (blindir í 11 daga, keyrslan samt græn), minni.cjs (bókin óuppfærð 20.11.–03.12.)
// og hvert annað tól sem lotur keyra. Hér er röðin, fyrsta sem er til ræður:
//
//   1. SB_JWT                     tilbúið starfsmannatákn (t.d. erft frá audit-all)
//   2. SUPABASE_SERVICE_ROLE_KEY  þjónustulykill í umhverfinu
//   3. HUB_USER                   kaka lotunnar (uid 10, CLAUDE.md „Innskráning lotunnar") → /api/hub-adgangar
//   4. GitHub OIDC                í Actions með id-token: write → /api/ci-toki (ekkert geymt leyndarmál)
//   5. luna-bridge/.env           þjónustulykill á skrifstofuvélunum
//   annars null — kallarinn notar anon og fær 401 á lokuðum töflum.
//
// Tákn eru aldrei prentuð. Sem skipun (`node tools/_innskraning.cjs --toki`) skrifar skráin JSON á stdout handa
// foreldraferli sem fangar það (audit-all, _sb-preload) — aldrei keyra hana beint í skel sem birtir úttakið.
'use strict';
const fs = require('fs');
const path = require('path');

const APP = 'https://slokkvitaeki.netlify.app';
const rot = path.join(__dirname, '..');

function thjonustulykill() {
  const heima = process.env.USERPROFILE || process.env.HOME || '';
  for (const p of [path.join(heima, 'luna-bridge', '.env'), path.join(rot, '..', 'luna-bridge', '.env')]) {
    try {
      const m = fs.readFileSync(p, 'utf8').match(/^SUPABASE_SERVICE_ROLE_KEY\s*=\s*["']?([^"'\r\n]+)/m);
      if (m) return m[1].trim();
    } catch (_) { /* ekki á þessari vél */ }
  }
  return null;
}

async function medFresti(url, init, ms) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), ms || 15000);
  try { return await fetch(url, Object.assign({}, init, { signal: ac.signal, cache: 'no-store' })); } finally { clearTimeout(t); }
}

// { bearer, apikey|null, uppruni } eða null. apikey er aðeins sett þegar bearer er sjálfur lykill (þjónustulykill).
async function toki() {
  if (process.env.SB_JWT) return { bearer: process.env.SB_JWT, apikey: process.env.SB_APIKEY || null, uppruni: process.env.SB_UPPRUNI || 'SB_JWT' };
  if (process.env.SUPABASE_SERVICE_ROLE_KEY) return { bearer: process.env.SUPABASE_SERVICE_ROLE_KEY, apikey: process.env.SUPABASE_SERVICE_ROLE_KEY, uppruni: 'SUPABASE_SERVICE_ROLE_KEY' };
  if (process.env.HUB_USER) {
    const r = await medFresti(APP + '/api/hub-adgangar', { headers: { Cookie: 'hub_user=' + process.env.HUB_USER } });
    const j = r.ok ? await r.json().catch(() => null) : null;
    if (!j || !j.sb_jwt) throw new Error('HUB_USER-kakan skilaði engu tákni (HTTP ' + r.status + ') — er hún útrunnin? Myntaðu nýja (CLAUDE.md, „Innskráning lotunnar").');
    return { bearer: j.sb_jwt, apikey: null, uppruni: 'HUB_USER' };
  }
  if (process.env.ACTIONS_ID_TOKEN_REQUEST_URL && process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN) {
    const u = process.env.ACTIONS_ID_TOKEN_REQUEST_URL + '&audience=slokkvitaeki-ci';
    const r1 = await medFresti(u, { headers: { Authorization: 'Bearer ' + process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN } });
    const oidc = r1.ok ? (await r1.json().catch(() => ({}))).value : null;
    if (!oidc) throw new Error('GitHub gaf ekkert OIDC-tákn (HTTP ' + r1.status + ') — vantar id-token: write í vinnuflæðið?');
    const r2 = await medFresti(APP + '/api/ci-toki', { method: 'POST', headers: { Authorization: 'Bearer ' + oidc } });
    const j = await r2.json().catch(() => ({}));
    if (!r2.ok || !j.sb_jwt) throw new Error('/api/ci-toki svaraði ' + r2.status + ': ' + String(j.villa || '').slice(0, 120));
    return { bearer: j.sb_jwt, apikey: null, uppruni: 'GitHub OIDC' };
  }
  const sr = thjonustulykill();
  if (sr) return { bearer: sr, apikey: sr, uppruni: 'luna-bridge' };
  return null;
}

module.exports = { toki, APP };

if (require.main === module && process.argv.includes('--toki')) {
  toki().then((t) => { process.stdout.write(JSON.stringify(t || null)); }, (e) => {
    process.stdout.write(JSON.stringify({ villa: String(e.message || e) }));
  });
}
