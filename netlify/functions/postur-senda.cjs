// postur-senda.cjs — öll póstsending Slökkvitæki-appsins fer hér um (15.11.2026).
//
// HVERS VEGNA: póstþjónninn er brunaholf /api/gmail-send (sendir gegnum tengda Gmail-pósthólfið). Hann svaraði
// ÖLLUM án innskráningar, svo hver sem er gat sent póst sem eldklar@/bokhald@ og látið senda sér skrár úr Drive-inu.
// Agnar 15.11.2026: „Já, smíða" við „Ég loka fyrst póstsendingunni (gmail-send) svo aðeins innskráðir geti sent".
// gmail-send hleypir nú aðeins inn innskráðum á Brunahólfi eða þjóni með tíma-tóka. Vafrinn hér getur ekki sent
// Brunahólfs-kökuna (annar vefur), svo hann kallar á ÞETTA fall á sama vef:
//   1. innskráning appsins er krafin (_starfshlid.cjs — sama hlið og gatt-admin o.fl.; 401 án hennar);
//   2. beiðnin fer ÓBREYTT til gmail-send með tókanum x-postur-toki (HUB.posturToki(): HMAC-SHA256 af session_secret
//      úr hub_adgangar_stilling, sameiginlegum báðum vefjum; gildir 10 mín). 16.11.2026: fyrsta útgáfan notaði
//      SUPABASE_SERVICE_ROLE_KEY, en hann er ólíkur á vefjunum — tókanum var hafnað í loftinu og lokunin afturkölluð;
//   3. svar gmail-send skilast óbreytt (staða + JSON), svo 254-receipt-sender.js og allir AppMail-kallendur
//      sjá sömu villuboð og áður (422 ATTACHMENTS_FAILED, NOT_CONNECTED, SCOPE_MISSING …).
//
//   GET  /api/postur-senda?status=1  → hvaða pósthólf geta sent (gmail-send GET)
//   POST /api/postur-senda           → sama meginmál og gmail-send POST; { prufa:true } sendir EKKERT (prófar leiðina)
//        og svarar líka toki_gildur_hja_brunaholf (brunaholf /api/hub-adgangar?postur_prufa=1) — heilsupróf milli vefja.
//
// Innfelldar Brunahólfs-síður í appinu (iframe) senda líka hingað um postMessage-brú í 254-receipt-sender.js.

const crypto = require('crypto');
const P = require('./_portal.cjs');
const H = require('./_starfshlid.cjs');   // starfsmannahliðið (15.11.2026)
const HUB = require('./hub-adgangar.cjs'); // póst-tókinn (sameiginlegur lykill beggja vefja)
const DAGBOK = require('./_dagbok.cjs');   // Dagbókin (18.12.2026): hver sendi hvað — gleypir allar villur

const MARK = 'https://brunaholf.netlify.app/api/gmail-send';
const PRUFA_MARK = 'https://brunaholf.netlify.app/api/hub-adgangar?postur_prufa=1';
const HAUS = HUB.POSTUR_HAUS;

// Netlify drepur fallið eftir ~10 s og vafrinn fengi þá 502 án JSON — meðan gmail-send gæti enn verið að senda.
// Við hættum því sjálf að bíða 9 s frá upphafi og segjum hreint út að pósturinn GÆTI hafa farið (netvörður 15.11.2026).
const FRESTUR_MS = 9000;

// ── TVÍSENDING (16.12.2026, verk 95ee6b8f) ───────────────────────────────────────────────────────────────────────
// Gmail á engan idempotency-lykil, svo fallið tekur frá lykil úr efni póstsins í app_kv ('postur_einu_sinni:<sha>')
// ÁÐUR en nokkuð fer. Nákvæmlega sami póstur (sendandi, viðtakendur, efni, texti, þráður, viðhengi) innan 10 mín →
// 409 TVISENDING; vafrinn spyr „Senda aftur samt?" og sendir þá með senda_aftur:true. Hafni póstþjónninn (4xx) losnar
// lykillinn strax; óvíst (5xx/tímamörk) heldur honum. Náist grunnurinn ekki fer pósturinn samt (maður bíður við
// takkann) og það er skráð í logg fallsins. Engu er eytt: laus lykill fær bara gamla dagsetningu.
const TVI_GLUGGI_MS = 10 * 60 * 1000;

function postLykill(b) {
  const listi = (v) => [].concat(v || []).map((x) => String(x).trim().toLowerCase()).filter(Boolean).sort();
  const vidhengi = [].concat(b.attachments || []).map((a) => [a && a.filename, a && a.driveId, a && a.url, a && a.path,
    a && a.content ? String(a.content).length : 0]);   // lengd, ekki bæti: endurteiknað PDF ber nýja tímastimpla
  const kjarni = [String(b.account || '').toLowerCase(), listi(b.to), listi(b.cc), listi(b.bcc), String(b.subject || ''),
    String(b.html || b.text || ''), String(b.inReplyTo || ''), vidhengi];
  return 'postur_einu_sinni:' + crypto.createHash('sha256').update(JSON.stringify(kjarni)).digest('hex');
}

// Stuttir frestir: allt fallið hefur ~10 s og sendingin sjálf á þær að mestu (merkja kemur á eftir 9 s frestinum).
async function kv(q, opts, ms = 1000) {
  if (!P.SUPABASE_URL || !P.SUPABASE_KEY) throw new Error('SUPABASE env vantar');
  return fetch(P.SUPABASE_URL + '/rest/v1/app_kv' + q, { ...opts, signal: AbortSignal.timeout(ms),
    headers: { apikey: P.SUPABASE_KEY, authorization: 'Bearer ' + P.SUPABASE_KEY, 'content-type': 'application/json', ...((opts && opts.headers) || {}) } });
}

// → { lykill } frátekið · { tvi: { sek, stada } } sami póstur nýlega · { lykill: null } grunnurinn svaraði ekki
async function takaFra(lykill) {
  const value = { stada: 'sendir' };
  const nuna = () => new Date().toISOString();
  try {
    let r = await kv('', { method: 'POST', headers: { prefer: 'return=minimal' }, body: JSON.stringify({ key: lykill, value, updated_at: nuna() }) });
    if (r.ok) return { lykill };
    if (r.status !== 409) throw new Error('app_kv ' + r.status);
    // lykillinn er til: laus ef hann er eldri en glugginn — skilyrt uppfærsla svo tvær sendingar fái ekki báðar
    const mork = new Date(Date.now() - TVI_GLUGGI_MS).toISOString();
    r = await kv('?key=eq.' + encodeURIComponent(lykill) + '&updated_at=lt.' + encodeURIComponent(mork),
      { method: 'PATCH', headers: { prefer: 'return=representation' }, body: JSON.stringify({ value, updated_at: nuna() }) });
    if (!r.ok) throw new Error('app_kv ' + r.status);
    if ((await r.json()).length) return { lykill };
    r = await kv('?select=value,updated_at&key=eq.' + encodeURIComponent(lykill));
    if (!r.ok) throw new Error('app_kv ' + r.status);
    const g = (await r.json())[0] || {};
    return { tvi: { sek: Math.max(0, Math.round((Date.now() - Date.parse(g.updated_at || nuna())) / 1000)), stada: (g.value && g.value.stada) || 'sendir' } };
  } catch (e) {
    console.warn('[postur-senda] tvísendingarvörnin náðist ekki:', String((e && e.message) || e).slice(0, 160));
    return { lykill: null };
  }
}

async function merkja(lykill, stada, laus) {
  if (!lykill) return;
  try {
    await kv('?key=eq.' + encodeURIComponent(lykill), { method: 'PATCH', headers: { prefer: 'return=minimal' },
      body: JSON.stringify({ value: { stada }, updated_at: new Date(laus ? 0 : Date.now()).toISOString() }) }, 700);
  } catch (_) { /* merkingin má aldrei fella svarið */ }
}

// ── SENDUR REIKNINGUR (verk e2aa1b5b) ─────────────────────────────────────────────────────────────────────────
// Fari reiknings-PDF út skráist tíminn undir númerinu, svo Kröfu yfirlit (166, /api/rafraent-stada) hætti að ráðleggja
// sendingu sem er þegar farin. Aðeins númer og tími (engin netföng), aðeins ef viðtakandi er utan fyrirtækjanna.
const INNANHUSS = /@(eldklar|brunaholf)\.is>?\s*$/i;
function sendirReikningar(b) {
  const til = [].concat(b.to || [], b.cc || [], b.bcc || []).flatMap((x) => String(x).split(/[,;]/)).map((x) => x.trim()).filter(Boolean);
  if (!til.some((x) => !INNANHUSS.test(x))) return [];
  // `eigin` = skrá sem notandinn valdi sjálfur (601): heiti hennar sannar ekki að reikningurinn sjálfur hafi farið.
  const m = [].concat(b.attachments || []).filter((a) => !(a && a.eigin)).map((a) => /reikning[^\\/]*?(R-\d{6})/i.exec(String((a && a.filename) || ''))).filter(Boolean);
  return [...new Set(m.map((x) => x[1].toUpperCase()))];
}
async function skraReikninga(numer) {
  const nuna = new Date().toISOString();
  await Promise.all(numer.map((n) => kv('', { method: 'POST', headers: { prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ key: 'reikningur_sendur:' + n, value: { at: nuna }, updated_at: nuna }) }, 700)
    .catch((e) => console.warn('[postur-senda] sendur reikningur skráðist ekki:', String((e && e.message) || e).slice(0, 120)))));
}

function tviSvar(t) {
  const lidid = t.sek < 90 ? t.sek + ' sek.' : Math.round(t.sek / 60) + ' mín.';
  const hvad = t.stada === 'sendur' ? 'fór fyrir ' + lidid
    : t.stada === 'ovist' ? 'var sendur fyrir ' + lidid + ' og ekki er víst hvort hann fór — athugaðu Sent-möppuna'
      : 'er í sendingu (byrjaði fyrir ' + lidid + ')';
  return P.json(409, { error: 'TVISENDING', message: 'Nákvæmlega sami póstur ' + hvad + '. Hann var EKKI sendur aftur.' });
}

// Nafn starfsmannsins fyrir Dagbókina — sótt EFTIR sendingu og aldrei látið fella neitt (hliðið sjálft er óbreytt hér að ofan).
async function nafnStarfsmanns(event) {
  try { return (H.starfsmadur && (await H.starfsmadur(event)).nafn) || null; } catch (_) { return null; }
}

exports.handler = async (event) => {
  const t0 = Date.now();
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: P.secHeaders(), body: '' };
  if (event.httpMethod !== 'GET' && event.httpMethod !== 'POST') return P.json(405, { error: 'GET eða POST' });

  const g = await H.krefjastStarfsmanns(event);
  if (g) return g;

  const toki = await HUB.posturToki();
  if (!toki) return P.json(503, { error: 'POSTUR_TOKI', message: 'Náði ekki í póstlykilinn — reyndu aftur eftir smá stund. Pósturinn var EKKI sendur.' });
  const hausar = { [HAUS]: toki, 'user-agent': 'slokkvitaeki-postur-senda' };
  let body = null, lykill = null, reikningar = [], dagbokPostur = null;
  if (event.httpMethod === 'POST') {
    body = event.isBase64Encoded ? Buffer.from(event.body || '', 'base64').toString('utf8') : (event.body || '{}');
    let b = null;
    try { b = JSON.parse(body); } catch (_) { /* ólæsilegt fer óbreytt áfram — gmail-send hafnar því sjálfur */ }
    if (b && !b.prufa) reikningar = sendirReikningar(b);
    // Dagbókin (18.12.2026): efnislínan eingöngu — viðtakandi og efni, aldrei meginmál né viðhengi.
    if (b && !b.prufa && b.to && b.subject != null) {
      const til = [].concat(b.to).map((x) => String(x).trim()).filter(Boolean);
      dagbokPostur = { til: til[0] || '?', fleiri: Math.max(0, til.length - 1), efni: String(b.subject).slice(0, 90), vidhengi: [].concat(b.attachments || []).length, svar: !!b.inReplyTo };
    }
    if (b && !b.prufa && b.to && b.subject != null) {
      const aftur = b.senda_aftur === true;
      if ('senda_aftur' in b) { delete b.senda_aftur; body = JSON.stringify(b); }
      const k = postLykill(b);
      if (aftur) { lykill = k; }
      else {
        const t = await takaFra(k);
        if (t.tvi) return tviSvar(t.tvi);
        lykill = t.lykill;
      }
    }
  }
  // Venjulegur (ref'd) teljari, ekki AbortSignal.timeout: sá er unref'd og heldur ekki ferlinu á lífi.
  const ac = new AbortController();
  const teljari = setTimeout(() => ac.abort(), Math.max(2000, FRESTUR_MS - (Date.now() - t0)));
  let r, texti;
  try {
    if (event.httpMethod === 'GET') {
      r = await fetch(MARK + '?status=1', { headers: hausar, signal: ac.signal });
    } else {
      r = await fetch(MARK, { method: 'POST', headers: { ...hausar, 'content-type': 'application/json' }, body, signal: ac.signal });
    }
    texti = await r.text();
  } catch (e) {
    await merkja(lykill, 'ovist');
    if (ac.signal.aborted) {
      return P.json(504, { error: 'POSTUR_TIMEOUT', message: 'Póstþjónninn svaraði ekki í tæka tíð. Pósturinn GÆTI hafa farið — athugaðu Sent-möppuna áður en þú sendir aftur.' });
    }
    // Beiðnin gæti hafa náð alla leið þótt svarið týndist — segjum það, svo enginn sendi kúnna tvisvar.
    return P.json(502, { error: 'POSTUR_OFFLINE', message: 'Náði ekki sambandi við póstþjóninn (' + String((e && e.message) || e).slice(0, 120) + '). Athugaðu Sent-möppuna áður en þú sendir aftur.' });
  } finally {
    clearTimeout(teljari);
  }
  let svar = texti, pj0 = null;
  try { pj0 = JSON.parse(texti); } catch (_) { svar = JSON.stringify({ error: 'POSTUR_BAD_RESPONSE', message: 'Póstþjónninn svaraði HTTP ' + r.status + ' án JSON.' }); }
  // sendur → lykillinn stendur; hafnað (4xx, eða gmail-send sem náði ekki að staðfesta innskráningu) → laus strax;
  // allt annað er óvíst og heldur lyklinum
  const sendur = r.status >= 200 && r.status < 300 && !!pj0 && !pj0.error;
  const hafnad = (r.status >= 400 && r.status < 500) || !!(pj0 && pj0.error === 'AUTH_UNAVAILABLE');
  await Promise.all([ // samhliða: bætir engu við tímann sem fallið hefur
    merkja(lykill, sendur ? 'sendur' : (hafnad ? 'hafnad' : 'ovist'), hafnad),
    sendur && !(pj0.warnings && pj0.warnings.length) ? skraReikninga(reikningar) : null,
    dagbokPostur ? nafnStarfsmanns(event).then((nafn) => DAGBOK.skra({
      // Svar við pósti (inReplyTo) fær eigin flokk „svar" svo hægt sé að sía svörin sér; ósvarað/misheppnað helst undir „Sent úr kerfi".
      notandi: nafn, flokkur: dagbokPostur.svar && sendur ? 'svar' : 'sent_ut', adgerd: sendur ? (dagbokPostur.svar ? 'post_svar' : 'post_sendur') : (hafnad ? 'post_hafnad' : 'post_ovist'), tafla: 'postur-senda', villa: !sendur,
      lysing: (dagbokPostur.svar && sendur ? 'Svar sent' : 'Póstur ' + (sendur ? 'sendur' : hafnad ? 'HAFNAÐ (' + r.status + ')' : 'ÓVÍST hvort fór (' + r.status + ')')) + ' til ' + dagbokPostur.til +
        (dagbokPostur.fleiri ? ' +' + dagbokPostur.fleiri : '') + ': „' + dagbokPostur.efni + '“' + (dagbokPostur.vidhengi ? ' · ' + dagbokPostur.vidhengi + ' viðhengi' : ''),
    })) : null,
  ]);
  // Heilsupróf: tekur brunaholf við tóka héðan? (sendir ekkert; svarið sést þótt gmail-send sé enn opið)
  if (event.httpMethod === 'POST' && /"prufa"\s*:\s*true/.test(String(event.body || ''))) {
    try {
      const pr = await fetch(PRUFA_MARK, { headers: hausar, signal: AbortSignal.timeout(4000) });
      const pj = await pr.json();
      svar = JSON.stringify({ ...JSON.parse(svar), toki_gildur_hja_brunaholf: pj.postur_toki === true });
    } catch (_) { /* heilsuprófið má aldrei fella svarið */ }
  }
  return { statusCode: r.status, headers: P.secHeaders(), body: svar };
};
// Tvísendingarvörnin er líka notuð af _postur-ut.cjs (póstur sem þjónninn sendir sjálfur, 30.12.2026): ein regla, einn lykill.
exports._tvi = { postLykill, takaFra, merkja };
