// payday-reikningur-pdf.cjs — frumrit EINS Slökkvitækis-reiknings (PDF) beint úr Payday (17.12.2026).
//
//   GET /api/payday-reikningur-pdf?num=R-000178      → PDF-ið eins og Payday geymir það
//
// Tilefni: bókari viðskiptavinar bað um Payday-númer og skjöl, og engin leið var að sækja PDF-ið nema handvirkt
// á Payday-vefnum (Verkefnalisti 1f2f08fe). Brunahólfs-reikningarnir eiga sína leið (payday-skjol).
//
// LES AÐEINS úr Payday (GET /invoices/:id/pdf) og úr Supabase. Eina skrifið er aðgangstóki Payday í
// app_kv['payday_oauth_slokk'], sem payday-push og payday-pull-slokk deila þegar.
// Aðeins innskráður starfsmaður: skjalið ber nafn, kennitölu og fjárhæðir viðskiptavinar.
'use strict';

const H = require('./_starfshlid.cjs');

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const CLIENT_ID = process.env.PAYDAY_CLIENT_ID;
const CLIENT_SECRET = process.env.PAYDAY_CLIENT_SECRET;
const API_BASE = (process.env.PAYDAY_API_BASE || 'https://api.payday.is').replace(/\/+$/, '');
const TOKEN_PATH = process.env.PAYDAY_TOKEN_PATH || '/auth/token';
const INVOICES_PATH = process.env.PAYDAY_INVOICES_PATH || '/invoices';
const API_VERSION = process.env.PAYDAY_API_VERSION || 'alpha';

const cors = () => ({
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Allow-Methods': 'GET,OPTIONS',
});
const json = (code, obj) => ({
  statusCode: code,
  headers: { ...cors(), 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  body: JSON.stringify(obj),
});
const sbH = () => ({ apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` });

async function sb(path) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: sbH(), signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error(`Supabase ${r.status}`);
  return r.json();
}

// Sama R-númer getur átt fleiri en eina Payday-röð: felldur og endurútgefinn reikningur, og KREDITREIKNINGURINN
// stendur undir númeri frumritsins með stöðuna CREDIT. Kreditið er aldrei valið sem reikningurinn (netvörður
// 17.12.2026: 29 R-númer hefðu annars skilað neikvæða skjalinu). Kenni sölunnar (dk_invoice_id) ræður á meðan
// það bendir ekki á felldan reikning, því spegillinn er aðeins sóttur tvisvar á dag.
function veljaRod(rows, dkId) {
  const reikn = rows.filter((r) => !/^credit$/i.test(String(r.status || '')));
  const felld = (r) => /cancel/i.test(String(r.status || ''));
  if (dkId) {
    if (!rows.some((r) => r.payday_id === dkId)) return { payday_id: dkId, number: null, status: null };
    const sala = reikn.find((r) => r.payday_id === dkId);
    if (sala && !felld(sala)) return sala;
  }
  return reikn.find((r) => !felld(r)) || reikn[0] || null;
}

async function finnaRod(num) {
  const [rows, solur] = await Promise.all([
    sb(`payday_invoices_slokk?select=payday_id,number,status,created_date&reference=eq.${encodeURIComponent(num)}&order=created_date.desc,number.desc&limit=20`),
    sb(`solur?select=dk_invoice_id&num=eq.${encodeURIComponent(num)}&dk_invoice_id=not.is.null&order=id.desc&limit=1`),
  ]);
  return veljaRod(rows, (solur[0] && solur[0].dk_invoice_id) || null);
}

async function token() {
  try {
    const [kv] = await sb('app_kv?key=eq.payday_oauth_slokk&select=value');
    const v = kv && kv.value;
    if (v && v.access_token && v.exp_ts > Date.now() + 30000) return v.access_token;
  } catch (_) { /* enginn geymdur tóki — sækjum nýjan */ }
  const r = await fetch(API_BASE + TOKEN_PATH, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'Api-Version': API_VERSION },
    body: JSON.stringify({ clientId: CLIENT_ID, clientSecret: CLIENT_SECRET }),
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) throw new Error(`Payday token ${r.status}`);
  const t = await r.json();
  const access = t.accessToken || t.access_token || t.token;
  if (!access) throw new Error('Payday token vantar í svar');
  const exp_ts = Date.now() + Number(t.expiresIn || t.expires_in || 86400) * 1000 - 60000;
  await fetch(`${SUPABASE_URL}/rest/v1/app_kv?on_conflict=key`, {
    method: 'POST',
    headers: { ...sbH(), 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ key: 'payday_oauth_slokk', value: { access_token: access, exp_ts }, updated_at: new Date().toISOString() }),
  }).catch(() => {});
  return access;
}

// Payday skilar ýmist PDF-bætum eða JSON með base64 (sbr. payday-invoice-pdf.js í brunaholf).
async function saekjaPdf(id) {
  const r = await fetch(`${API_BASE}${INVOICES_PATH}/${encodeURIComponent(id)}/pdf`, {
    headers: { Authorization: `Bearer ${await token()}`, 'Api-Version': API_VERSION, Accept: 'application/pdf, application/json' },
    signal: AbortSignal.timeout(20000),
  });
  if (!r.ok) throw new Error(`Payday PDF ${r.status}`);
  let buf;
  if (/json/i.test(r.headers.get('content-type') || '')) {
    const j = await r.json();
    const b64 = typeof j === 'string' ? j : (j.pdf || j.data || j.content || j.file || j.base64 || '');
    buf = Buffer.from(String(b64).replace(/^data:[^,]*,/, ''), 'base64');
  } else {
    buf = Buffer.from(await r.arrayBuffer());
  }
  if (buf.subarray(0, 4).toString('latin1') !== '%PDF') throw new Error('Svar Payday er ekki PDF');
  return buf;
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: cors(), body: '' };
  if (event.httpMethod !== 'GET') return json(405, { error: 'GET only' });

  const hlid = await H.krefjastStarfsmanns(event);
  if (hlid) return { ...hlid, headers: { ...cors(), ...(hlid.headers || {}) } };

  const num = String((event.queryStringParameters || {}).num || '').trim().toUpperCase();
  if (!/^R-\d{6}$/.test(num)) return json(400, { error: 'num=R-000000 vantar' });
  if (!SUPABASE_URL || !SUPABASE_KEY) return json(500, { error: 'Supabase env vantar' });
  if (!CLIENT_ID || !CLIENT_SECRET) return json(500, { error: 'Payday-lyklar vantar' });

  try {
    const rod = await finnaRod(num);
    if (!rod) return json(404, { error: `${num} fannst ekki í Payday` });
    const buf = await saekjaPdf(rod.payday_id);
    const nafn = `${num}${rod.number ? `-payday-${String(rod.number).replace(/\D/g, '')}` : ''}${/cancel/i.test(String(rod.status || '')) ? '-felldur' : ''}.pdf`;
    return {
      statusCode: 200,
      headers: {
        ...cors(),
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${nafn}"`,
        'Cache-Control': 'private, no-store',
      },
      body: buf.toString('base64'),
      isBase64Encoded: true,
    };
  } catch (e) {
    return json(502, { error: String((e && e.message) || e) });
  }
};

exports._veljaRod = veljaRod;
