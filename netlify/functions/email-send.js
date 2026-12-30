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
 *
 * Staða 30.12.2026 (verk 810f6484): ENGINN kallandi sendir lengur hingað. Síðustu þrír (gatt-admin, gatt-vikupostur,
 *   payday-sync-cron) fóru yfir á Gmail (_postur-ut.cjs → brunaholf /api/gmail-send). Eftir stendur GET-stöðukallið úr
 *   js/patches/29-email-invoice.js. Skráin stendur óbreytt þar til fyrsta Gmail-sendingin hefur sést í Dagbókinni
 *   (tafla „postur-ut“); þá má eyða henni ásamt prófunum sem nefna hana. grunnvakt-cron.cjs notar Resend BEINT og er óháð þessari skrá.
 */
import { createHash } from 'node:crypto';
import './_bh-toki.cjs'; // lota 13: köll á föll Brunahólfs fá tíma-tóka (x-hub-toki)
import H from './_starfshlid.cjs'; // lota 13 (17.11.2026): starfsmannahliðið
import DAGBOK from './_dagbok.cjs'; // Dagbókin (18.12.2026): hver sendi hvað — gleypir allar villur
import TOMT from './_vidhengi-tomt.cjs'; // sama regla og í gmail-send (brunaholf): aðeins það sem er ÖRUGGLEGA tómt stöðvast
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
  //   { filename, url }       → sama og path (sniðið sem 254/gmail-send nota; féll áður þegjandi úr póstinum)
  if (Array.isArray(payload.attachments) && payload.attachments.length) {
    const DRIVE_DL = (process && process.env && process.env.DRIVE_DOWNLOAD_URL) || 'https://brunaholf.netlify.app/api/drive-download';
    const out = [];
    const warnings = [];
    const tom = [];
    for (const a of payload.attachments) {
      if (a && a.driveId) {
        try {
          const dr = await fetch(DRIVE_DL + '?id=' + encodeURIComponent(a.driveId));
          const dj = await dr.json().catch(() => ({}));
          if (dr.ok && dj && dj.base64) {
            out.push({ filename: a.filename || dj.name || 'skjal', content: dj.base64 });
          } else if (dr.ok && dj && dj.base64 === '') {
            tom.push((a.filename || dj.name || a.driveId) + ': skráin er 0 bæti');
          } else {
            warnings.push((a.filename || a.driveId) + ': ' + ((dj && dj.error) || ('HTTP ' + dr.status)));
          }
        } catch (e) { warnings.push((a.filename || a.driveId) + ': ' + String((e && e.message) || e)); }
      } else if (a && (a.content || a.path)) {
        out.push(a);
      } else if (a && a.url) {
        const { url, ...rest } = a;
        out.push({ ...rest, path: url });
      } else if (a) {
        tom.push((a.filename || 'skjal') + ': ekkert innihald');
      }
    }
    // Örugglega tómt skjal (0 bæti, auð síða úr okkar teikningu, villusíða sem .pdf) stöðvar póstinn og er nefnt. Leiki vafi
    // á fer hann. Tengla (path) sækir Resend sjálft, svo innihald þeirra er ekki metið hér.
    for (const a of out) {
      const astaeda = a.content ? TOMT.tomtVidhengi(a.filename, a.content) : null;
      if (astaeda) tom.push((a.filename || 'skjal') + ': ' + astaeda);
    }
    if (tom.length) {
      await dagbokaPost(req, payload, 422);
      return new Response(JSON.stringify({ error: 'ATTACHMENT_EMPTY', message: 'Tómt viðhengi. Pósturinn var EKKI sendur (' + tom.join('; ') + ')' }), {
        status: 422, headers: { 'Content-Type': 'application/json', ...cors() },
      });
    }
    payload.attachments = out;
    // Náist EITT skjal ekki fer pósturinn ekki. Áður fór hann án þess þegar önnur náðust og enginn frétti af því (24.12.2026).
    if (warnings.length) {
      await dagbokaPost(req, payload, 424);   // „hafnað“ í Dagbókinni: 5xx þar þýðir ÓVÍST hvort fór, en hér fór ekkert
      return new Response(JSON.stringify({ error: 'ATTACHMENT_FAILED', message: 'Viðhengi náðist ekki. Pósturinn var EKKI sendur (' + warnings.join('; ') + ')' }), {
        status: 502, headers: { 'Content-Type': 'application/json', ...cors() },
      });
    }
  }
  try {
    const meginmal = JSON.stringify(payload);
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + apiKey,
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyLykill(meginmal),
      },
      body: meginmal,
    });
    const text = await r.text();
    await dagbokaPost(req, payload, r.status);
    return new Response(text, {
      status: r.status,
      headers: { 'Content-Type': 'application/json', ...cors() },
    });
  } catch (e) {
    await dagbokaPost(req, payload, 0);
    return new Response(JSON.stringify({ error: String((e && e.message) || e) }), {
      status: 500,
      headers: cors(),
    });
  }
};

// Dagbókin (18.12.2026): efnislínan eingöngu — viðtakandi, efni, fjöldi viðhengja; aldrei meginmál, viðhengi né lykill.
// Staða 0 = beiðnin til Resend kastaði (ÓVÍST hvort pósturinn fór). Skráningin fellir aldrei sendinguna.
async function dagbokaPost(req, payload, status) {
  try {
    const sendur = status >= 200 && status < 300, hafnad = status >= 400 && status < 500;
    const til = [].concat(payload.to || []).map((x) => String(x).trim()).filter(Boolean);
    const nafn = await H.dagbokNafn(req);
    await DAGBOK.skra({
      notandi: nafn, flokkur: 'sent_ut', adgerd: sendur ? 'post_sendur' : (hafnad ? 'post_hafnad' : 'post_ovist'), tafla: 'email-send', villa: !sendur,
      lysing: 'Póstur ' + (sendur ? 'sendur' : hafnad ? 'HAFNAÐ (' + status + ')' : 'ÓVÍST hvort fór' + (status ? ' (' + status + ')' : '')) + ' til ' + (til[0] || '?') +
        (til.length > 1 ? ' +' + (til.length - 1) : '') + ': „' + String(payload.subject || '').slice(0, 90) + '“' +
        ((payload.attachments || []).length ? ' · ' + payload.attachments.length + ' viðhengi' : '') + ' (Resend)',
    });
  } catch (_) { /* Dagbókin má aldrei fella sendingu */ }
}

// 16.12.2026 (verk 95ee6b8f): sami póstur tvisvar innan sama 10 mín glugga fer einu sinni (Resend geymir lykilinn og
// skilar fyrra svarinu). Glugginn er í lyklinum, svo viljandi endursending seinna er aldrei þögguð.
export function idempotencyLykill(meginmal, nu = Date.now()) {
  return 'sl-' + createHash('sha256').update(meginmal).digest('hex') + '-' + Math.floor(nu / 600000);
}

function cors() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, x-eldklar-key',
  };
}

export const config = { path: '/api/email-send' };
