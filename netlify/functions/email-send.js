/**
 * Email send proxy — server-side wrapper around Resend.
 *
 * Why a proxy:
 *   Resend's REST API (api.resend.com/emails) doesn't send CORS headers,
 *   so the browser blocks direct calls.
 *
 * Endpoints:
 *   GET  /api/email-send   → { stillt: bool }  — aðeins HVORT RESEND_API_KEY sé til í env, aldrei gildið
 *   POST /api/email-send   Body: { from, to: [...], subject, html, attachments? }
 *
 * Auth (19.10.2026):
 *   RESEND_API_KEY er lesinn EINGÖNGU úr Netlify env. Gamla varaleiðin — `apiKey` í body,
 *   lesinn úr localStorage vafrans — er HORFIN: leyndarmál búa á þjóninum, ekki í vafra
 *   (regla Agnars 15.10.2026). Berist `apiKey` samt í body er honum hent, aldrei notaður.
 */
import './_bh-toki.cjs'; // lota 13: köll á föll Brunahólfs fá tíma-tóka (x-hub-toki)
import H from './_starfshlid.cjs'; // lota 13 (17.11.2026): starfsmannahliðið
export default async (req) => {
  // 204 má ekki hafa meginmál — `new Response('', {status:204})` kastar
  // "Invalid response status code 204" og Netlify skilar 502. Sjá landnr.js.
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors() });
  if (req.method !== 'POST' && req.method !== 'GET') {
    return new Response(JSON.stringify({ error: 'GET or POST only' }), {
      status: 405,
      headers: cors(),
    });
  }
  // Default-open shared-secret gate: enforced AÐEINS þegar EDGE_SHARED_KEY er sett.
  const KEY = (process.env.EDGE_SHARED_KEY || '').trim();
  if (KEY) {
    const got = String(req.headers.get('x-eldklar-key') || '').trim();
    if (got !== KEY) {
      return new Response(JSON.stringify({ error: 'unauthorized' }), {
        status: 401,
        headers: cors(),
      });
    }
  }
  // STARFSMANNAHLIÐ (lota 13, 17.11.2026): fallið sendir póst í nafni fyrirtækisins og svaraði óinnskráðum. Nú: innskráður
  // starfsmaður (vafrinn, sami uppruni) EÐA innri tóki x-sl-toki frá þjóni á sama vef (gatt-admin, gatt-vikupostur,
  // payday-sync-cron). Annars 401; notendaskráin niðri → 503.
  const hlid = await H.vefHlid(req, { innri: true, hausar: cors() });
  if (hlid) return hlid;
  const apiKey = String((process && process.env && process.env.RESEND_API_KEY) || '').trim();
  if (req.method === 'GET') {
    // Staða fyrir Stillingar-síðuna (29): „stillt á þjóni: já/nei".
    return new Response(JSON.stringify({ stillt: !!apiKey }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', ...cors() },
    });
  }
  let body;
  try {
    body = await req.json();
  } catch (_) {
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
      status: 400,
      headers: cors(),
    });
  }
  if (!apiKey) {
    return new Response(JSON.stringify({ error: 'API_KEY_MISSING', message: 'Resend API lykill ekki stilltur á þjóni (RESEND_API_KEY í Netlify env)' }), {
      status: 400,
      headers: cors(),
    });
  }
  // Legacy `apiKey` úr vafra er hent — aldrei notaður, aldrei sendur áfram.
  const { apiKey: _stripped, ...payload } = body;
  if (!payload.from || !payload.to || !payload.subject) {
    return new Response(JSON.stringify({ error: 'Missing from/to/subject' }), {
      status: 400,
      headers: cors(),
    });
  }
  // Resolve Drive attachments server-side → base64. Restricted Drive PDFs can't
  // be fetched by Resend (a plain URL) or by the browser, so we reuse the
  // brunaholf drive-download endpoint, which already holds the Google OAuth
  // token for aggisigurds@gmail.com's Drive. Attachment shapes accepted:
  //   { filename, driveId }   → resolved here to { filename, content(base64) }
  //   { filename, content }   → passed through (already base64)
  //   { filename, path }      → passed through (Resend fetches the URL)
  if (Array.isArray(payload.attachments) && payload.attachments.length) {
    const DRIVE_DL = (process && process.env && process.env.DRIVE_DOWNLOAD_URL) || 'https://brunaholf.netlify.app/api/drive-download';
    const out = [];
    const warnings = [];
    for (const a of payload.attachments) {
      if (a && a.driveId) {
        try {
          const dr = await fetch(DRIVE_DL + '?id=' + encodeURIComponent(a.driveId));
          const dj = await dr.json().catch(() => ({}));
          if (dr.ok && dj && dj.base64) {
            out.push({ filename: a.filename || dj.name || 'skjal', content: dj.base64 });
          } else {
            warnings.push((a.filename || a.driveId) + ': ' + ((dj && dj.error) || ('HTTP ' + dr.status)));
          }
        } catch (e) { warnings.push((a.filename || a.driveId) + ': ' + String((e && e.message) || e)); }
      } else if (a && (a.content || a.path)) {
        out.push(a);
      }
    }
    // VÖRN gegn tómum skjölum (16.11.2026, „einhver einn sendi tóm skjöl úr svörum"): viðhengi með base64 sem er tómt eða
    // undir lágmarksstærð er neitað og skjalið nefnt — betra að póstur fari ekki en að kúnninn fái skjal án innihalds.
    // Lágmark á afkóðaða stærð: PDF 1000 bæti (tómt jsPDF-blað er ~700), önnur skjöl 10 bæti. `path`-viðhengi (vefslóð) sjást ekki hér.
    const tom = [];
    for (const a of out) {
      if (typeof a.content !== 'string') continue;
      a.content = a.content.replace(/^data:[^,]*,/, '').replace(/\s+/g, '');
      const nafn = String(a.filename || 'skjal');
      const bait = Math.floor(a.content.replace(/=+$/, '').length * 3 / 4);
      if (bait < (/\.pdf$/i.test(nafn) ? 1000 : 10)) tom.push(nafn + ' (' + bait + ' bæti)');
    }
    // Viðhengi með tómu `content` og án `path`/`driveId` féll áður þegjandi úr — nú er það nefnt.
    for (const a of payload.attachments) {
      if (a && !a.driveId && !a.path && !a.url && !a.content) tom.push(String(a.filename || 'skjal') + ' (tómt)');
    }
    if (tom.length) {
      return new Response(JSON.stringify({ error: 'ATTACHMENT_EMPTY', message: 'Tómt viðhengi — póstur ekki sendur: ' + tom.join('; ') }), {
        status: 422, headers: { 'Content-Type': 'application/json', ...cors() },
      });
    }
    payload.attachments = out;
    // If the caller asked for attachments but NONE resolved, fail loudly rather
    // than silently sending a doc-less email.
    if (!out.length && warnings.length) {
      return new Response(JSON.stringify({ error: 'ATTACHMENT_FAILED', message: 'Viðhengi náðist ekki: ' + warnings.join('; ') }), {
        status: 502, headers: { 'Content-Type': 'application/json', ...cors() },
      });
    }
  }
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const text = await r.text();
    return new Response(text, {
      status: r.status,
      headers: { 'Content-Type': 'application/json', ...cors() },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String((e && e.message) || e) }), {
      status: 500,
      headers: cors(),
    });
  }
};

function cors() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, x-eldklar-key',
  };
}

export const config = { path: '/api/email-send' };
