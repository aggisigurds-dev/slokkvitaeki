// payday-frestur.cjs — greiðslufrestur á sendri kröfu Slökkvitækja í Payday (31.12.2026).
//
//   POST /api/payday-frestur  { action:'athuga', nr | num | id, eindagi:'ÁÁÁÁ-MM-DD' }
//        → les aðeins: reikningurinn, núverandi eindagi, hvað myndi breytast, hvað stöðvar. Breytir engu.
//   POST /api/payday-frestur  { action:'veita', nr | num | id, eindagi, stadfest_nr, stadfest_upphaed, astaeda? }
//        → færir eindaga kröfunnar í bankanum. stadfest_nr og stadfest_upphaed eru númer og upphæð úr forskoðuninni.
//
// Til þess að Agnar geti beðið lotu um frest þegar hann er ekki við tölvu: lotan kemst ekki inn á Payday-vefinn
// (lykilorð), en þessi leið notar API-lykla félagsins sem þegar eru í Netlify. Reglurnar eru í _payday-frestur.cjs.
// AÐEINS STJÓRNANDI: fresturinn breytir kröfu í banka viðskiptavinar. Hver tilraun er skráð í agent_logs.
'use strict';

const H = require('./_starfshlid.cjs');
const F = require('./_payday-frestur.cjs');

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const CLIENT_ID = process.env.PAYDAY_CLIENT_ID;
const CLIENT_SECRET = process.env.PAYDAY_CLIENT_SECRET;
const API_BASE = (process.env.PAYDAY_API_BASE || 'https://api.payday.is').replace(/\/+$/, '');
const TOKEN_PATH = process.env.PAYDAY_TOKEN_PATH || '/auth/token';
const API_VERSION = process.env.PAYDAY_API_VERSION || 'alpha';

const cors = () => ({ 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'POST,OPTIONS' });
const json = (code, obj) => ({ statusCode: code, headers: { ...cors(), 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, body: JSON.stringify(obj) });
const sbH = () => ({ apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` });

// Sami geymdi tóki og payday-push, payday-pull-slokk og payday-reikningur-pdf deila (app_kv 'payday_oauth_slokk').
async function token() {
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/app_kv?key=eq.payday_oauth_slokk&select=value`, { headers: sbH(), signal: AbortSignal.timeout(8000) });
    const [kv] = r.ok ? await r.json() : [];
    const v = kv && kv.value;
    if (v && v.access_token && v.exp_ts > Date.now() + 30000) return v.access_token;
  } catch (_) { /* enginn geymdur tóki: sækjum nýjan */ }
  const r = await fetch(API_BASE + TOKEN_PATH, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'Api-Version': API_VERSION },
    body: JSON.stringify({ clientId: CLIENT_ID, clientSecret: CLIENT_SECRET }),
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) throw new F.Villa(502, `Payday hleypti okkur ekki inn (${r.status}). Ekkert var breytt.`, 'payday');
  const t = await r.json();
  const access = t.accessToken || t.access_token || t.token;
  if (!access) throw new F.Villa(502, 'Payday skilaði ekki aðgangstóka. Ekkert var breytt.', 'payday');
  const exp_ts = Date.now() + Number(t.expiresIn || t.expires_in || 86400) * 1000 - 60000;
  await fetch(`${SUPABASE_URL}/rest/v1/app_kv?on_conflict=key`, {
    method: 'POST',
    headers: { ...sbH(), 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ key: 'payday_oauth_slokk', value: { access_token: access, exp_ts }, updated_at: new Date().toISOString() }),
  }).catch(() => {});
  return access;
}

async function payday(slod, opts = {}) {
  const haus = { Accept: 'application/json', Authorization: `Bearer ${await token()}`, 'Api-Version': API_VERSION };
  if (opts.body) haus['Content-Type'] = 'application/json';
  return fetch(API_BASE + slod, { method: opts.method || 'GET', headers: haus, body: opts.body ? JSON.stringify(opts.body) : undefined, signal: AbortSignal.timeout(20000) });
}

async function skra(rod) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/agent_logs`, {
    method: 'POST', headers: { ...sbH(), 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify({ agent: 'payday-frestur', ...rod }), signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error('agent_logs ' + r.status);
}

const { keyra } = F.smida({ felag: 'slokkvitaeki', payday, skra });

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: cors(), body: '' };
  if (event.httpMethod !== 'POST') return json(405, { error: 'POST aðeins' });
  const s = await H.stjornandi(event);
  if (s.villa) return { ...s.villa, headers: { ...cors(), ...(s.villa.headers || {}) } };
  if (!SUPABASE_URL || !SUPABASE_KEY) return json(500, { error: 'Supabase env vantar' });
  if (!CLIENT_ID || !CLIENT_SECRET) return json(500, { error: 'Payday-lyklar vantar' });
  let body; try { body = JSON.parse(event.body || '{}'); } catch (_) { return json(400, { error: 'Ógilt JSON' }); }
  try { return json(200, await keyra(body, s.nafn)); }
  catch (e) { return json(e.status || 502, { error: String((e && e.message) || e).slice(0, 500), gate: (e && e.gate) || null }); }
};
