// teya-pickup.cjs — kveikir á sjálfvirkri Teya CSV-sókn (20.12.2026).
//
//   POST /api/teya-pickup  →  { ok: true }
//   Aðeins innskráður starfsmaður (H.starfsmadur). Vafrinn sér aldrei webhook-slóð né leyndarmál.
//   Þjónninn les TEYA_PICKUP_WEBHOOK_URL og TEYA_PICKUP_WEBHOOK_SECRET og sendir:
//     POST TEYA_PICKUP_WEBHOOK_URL
//     Content-Type: application/json
//     Authorization: Bearer <TEYA_PICKUP_WEBHOOK_SECRET>
//     { source: 'slokkvitaeki', triggered_by, requested_at }
'use strict';
const P = require('./_portal.cjs');
const H = require('./_starfshlid.cjs');

function vantarEnv() {
  const url = String(process.env.TEYA_PICKUP_WEBHOOK_URL || '').trim();
  const secret = String(process.env.TEYA_PICKUP_WEBHOOK_SECRET || '').trim();
  return { url, secret, vant: !url || !secret };
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: P.secHeaders(), body: '' };
  if (event.httpMethod !== 'POST') return P.json(405, { ok: false, error: 'Aðeins POST' });
  const hver = await H.starfsmadur(event);
  if (hver.villa) return hver.villa;

  const { url, secret, vant } = vantarEnv();
  if (vant) {
    return P.json(503, { ok: false, error: 'Teya-sókn er ekki stillt á þjóninum (vantar TEYA_PICKUP_WEBHOOK_URL eða TEYA_PICKUP_WEBHOOK_SECRET)' });
  }

  const payload = {
    source: 'slokkvitaeki',
    triggered_by: hver.nafn || 'Starfsmaður',
    requested_at: new Date().toISOString()
  };

  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + secret
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000)
    });
    if (r.status >= 200 && r.status < 300) return P.json(200, { ok: true });
    return P.json(502, { ok: false, error: 'Teya-sókn hafnaði (' + r.status + ')' });
  } catch (e) {
    const m = String((e && e.message) || e).slice(0, 160);
    return P.json(502, { ok: false, error: 'Náði ekki sambandi við Teya-sókn: ' + m });
  }
};

exports._vantarEnv = vantarEnv;
