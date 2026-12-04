// ci-toki.cjs — stutt starfsmannatákn fyrir gagnaverði öryggisnetsins í GitHub Actions (04.12.2026).
//
//   POST /api/ci-toki   Authorization: Bearer <GitHub OIDC-tákn, audience "slokkvitaeki-ci">
//     200 { sb_jwt, exp }   tákn með role=authenticated, rola=Starfsmaður, sub=hub:ci-github, lifir 15 mín.
//     401 { villa }         ekkert, falsað, útrunnið eða rangt útgefið OIDC-tákn
//     403 { villa }         táknið er ósvikið en frá öðru repói eða öðru vinnuflæði en audit.yml
//     503 { villa }         SUPABASE_JWT_SECRET ekki sett
//
// TILEFNI: anon missti GRANT á 127 töflum 23.11.2026. Gagnaverðirnir í CI lesa með anon-lyklinum, fengu 401 á
// öllu og keyrslan sýndist græn (þrepið fellir hana ekki) — öryggisnetið var blint í 11 daga.
//
// ENGIN GEYMD LYKILORÐ: GitHub gefur hverri keyrslu undirritað OIDC-tákn (id-token: write) sem segir hvaða repó og
// hvaða vinnuflæði keyrir. Fallið sannreynir undirskriftina gegn opinberum lyklum GitHub og aðeins vinnuflæðið
// audit.yml í repóum aggisigurds-dev fær tákn. Tákn fara aldrei í log.
'use strict';
const crypto = require('crypto');
const P = require('./_portal.cjs');
const SBJWT = require('./_sb-jwt.cjs');

const UTGEFANDI = 'https://token.actions.githubusercontent.com';
const AUDIENCE = 'slokkvitaeki-ci';
const REPO = ['aggisigurds-dev/slokkvitaeki', 'aggisigurds-dev/brunaholf'];
const VINNUFLAEDI = '/.github/workflows/audit.yml@';
const LIFIR_SEK = 15 * 60;

let _lyklar = null, _lyklarTs = 0;
async function saekjaLykla(kid, fetchFn) {
  const ferskt = _lyklar && Date.now() - _lyklarTs < 60 * 60 * 1000;
  if (!ferskt || !_lyklar.some((k) => k.kid === kid)) {
    const r = await fetchFn(UTGEFANDI + '/.well-known/jwks', { headers: { accept: 'application/json' } });
    if (!r.ok) throw new Error('JWKS HTTP ' + r.status);
    const j = await r.json();
    _lyklar = Array.isArray(j.keys) ? j.keys : [];
    _lyklarTs = Date.now();
  }
  return _lyklar.find((k) => k.kid === kid) || null;
}

const lesa = (s) => JSON.parse(Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));

async function sannreyna(tokn, fetchFn) {
  const hlutar = String(tokn || '').split('.');
  if (hlutar.length !== 3) return { stada: 401, villa: 'ekki JWT' };
  let haus, efni;
  try { haus = lesa(hlutar[0]); efni = lesa(hlutar[1]); } catch (_) { return { stada: 401, villa: 'ólæsilegt tákn' }; }
  if (haus.alg !== 'RS256' || !haus.kid) return { stada: 401, villa: 'rangt alg' };
  const jwk = await saekjaLykla(haus.kid, fetchFn);
  if (!jwk) return { stada: 401, villa: 'óþekktur lykill' };
  const lykill = crypto.createPublicKey({ key: jwk, format: 'jwk' });
  const ok = crypto.verify('RSA-SHA256', Buffer.from(hlutar[0] + '.' + hlutar[1]), lykill,
    Buffer.from(hlutar[2].replace(/-/g, '+').replace(/_/g, '/'), 'base64'));
  if (!ok) return { stada: 401, villa: 'undirskrift stenst ekki' };
  const nu = Math.floor(Date.now() / 1000);
  if (efni.iss !== UTGEFANDI) return { stada: 401, villa: 'rangur útgefandi' };
  const aud = Array.isArray(efni.aud) ? efni.aud : [efni.aud];
  if (aud.indexOf(AUDIENCE) < 0) return { stada: 401, villa: 'röng audience' };
  if (typeof efni.exp !== 'number' || efni.exp < nu) return { stada: 401, villa: 'útrunnið' };
  if (typeof efni.nbf === 'number' && efni.nbf > nu + 60) return { stada: 401, villa: 'ekki gilt enn' };
  if (REPO.indexOf(efni.repository) < 0) return { stada: 403, villa: 'repó ekki leyft' };
  const wf = String(efni.job_workflow_ref || efni.workflow_ref || '');
  if (wf.indexOf(efni.repository + VINNUFLAEDI) !== 0) return { stada: 403, villa: 'vinnuflæði ekki leyft' };
  return { stada: 200, efni };
}

async function handler(event, fetchFn) {
  if (event.httpMethod === 'OPTIONS') return P.json(204, '');
  if (event.httpMethod !== 'POST') return P.json(405, { villa: 'POST' });
  if (!process.env.SUPABASE_JWT_SECRET) return P.json(503, { villa: 'SUPABASE_JWT_SECRET vantar' });
  const h = event.headers || {};
  const auth = String(h.authorization || h.Authorization || '');
  const m = auth.match(/^Bearer\s+(.+)$/i);
  if (!m) return P.json(401, { villa: 'OIDC-tákn vantar' });
  let nidurstada;
  try { nidurstada = await sannreyna(m[1].trim(), fetchFn || fetch); }
  catch (e) { return P.json(502, { villa: 'GitHub-lyklar náðust ekki: ' + String(e.message || e).slice(0, 80) }); }
  if (nidurstada.stada !== 200) return P.json(nidurstada.stada, { villa: nidurstada.villa });
  const e = nidurstada.efni;
  const sbJwt = SBJWT.staffJwt({ id: 'ci-github', rola: 'Starfsmaður' }, LIFIR_SEK);
  console.log('ci-toki: tákn gefið', JSON.stringify({ repo: e.repository, ref: e.ref, run: e.run_id, atburdur: e.event_name }));
  return P.json(200, { sb_jwt: sbJwt, exp: Math.floor(Date.now() / 1000) + LIFIR_SEK });
}

exports.handler = (event) => handler(event);
exports._prof = { handler, sannreyna, endurstilla: () => { _lyklar = null; _lyklarTs = 0; } };
