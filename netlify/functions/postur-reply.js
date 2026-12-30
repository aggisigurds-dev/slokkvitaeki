import Hlid from './_starfshlid.cjs';
import Svar from './_svar-reikningur.cjs';
/**
 * Reikninga-póstur — AI-drafted reply for an incoming invoice email.
 *
 *   POST /api/postur-reply
 *   Body: {
 *     email:    { sender_name, sender_email, subject, body },
 *     customer: { name, kt } | null,
 *     invoices: [{ num, date, samtals, paid }],   // recent, optional
 *     instruction: "…"                             // optional steering from Agnar
 *   }
 *   → { subject, body }   (Icelandic reply draft — NOT sent, just drafted)
 *
 * Server-side so ANTHROPIC_API_KEY stays off the client. Haiku (cheap, plenty
 * for short Icelandic service replies). The office ALWAYS reviews before send.
 */
export default async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors() });
  // innri:true — innskráður starfsmaður EÐA gildur innri tóki (x-sl-toki). Jafnóðum-bakgrunnsfallið (postur-jafnodum) kallar
  // héðan án köku með innriHausar(); sami réttur og starfsmaður, aldrei meira (sjá _starfshlid.krefjastStarfsmannsEdaInnri).
  const _hlid = await Hlid.vefHlid(req, { innri: true }); if (_hlid) return _hlid;
  if (req.method !== 'POST') return j(405, { error: 'POST only' });

  // Default-open shared-secret gate: enforced AÐEINS þegar EDGE_SHARED_KEY er sett.
  const KEY = (process.env.EDGE_SHARED_KEY || '').trim();
  if (KEY) {
    const got = String(req.headers.get('x-eldklar-key') || '').trim();
    if (got !== KEY) return j(401, { error: 'unauthorized' });
  }

  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return j(400, { error: 'ANTHROPIC_API_KEY_MISSING' });

  let body;
  try { body = await req.json(); } catch (_) { return j(400, { error: 'Invalid JSON' }); }

  const em = body.email || {};
  const cust = body.customer || null;
  const invoices = Array.isArray(body.invoices) ? body.invoices.slice(0, 12) : [];
  const instruction = String(body.instruction || '').slice(0, 400);
  // 12.12.2026 (Anastasia): reglur sem Agnar hefur kennt fyrir flokk póstsins, og uppsetning svarsins í þeim flokki.
  const kennsla = String(body.kennsla || '').slice(0, 2000);
  const svarsnid = String(body.svarsnid || '').slice(0, 900);
  const brunaholf = body.felag === 'brunaholf';

  const fmtKr = (n) => (Math.round(Number(n) || 0)).toLocaleString('is-IS') + ' kr';
  const invLines = invoices.map(v =>
    `  • ${v.num || '—'}${v.nafn ? ' ' + v.nafn : ''}${v.date ? ' (' + v.date + ')' : ''} — ${fmtKr(v.samtals)}${v.paid ? ' · GREITT' : ' · ógreitt'}${v.sent ? ' · krafa send í banka ' + v.sent : ''}`
  ).join('\n');

  const ctx =
    (cust ? `Viðskiptavinur: ${cust.name || '—'}${cust.kt ? ' (kt ' + cust.kt + ')' : ''}\n` : 'Viðskiptavinur: óþekktur (fannst ekki í kerfinu)\n') +
    (invLines ? `Nýlegir reikningar þessa viðskiptavinar:\n${invLines}\n` : '') +
    `\nPÓSTUR SEM Á AÐ SVARA:\n` +
    `Frá: ${em.sender_name || ''} <${em.sender_email || ''}>\n` +
    `Efni: ${em.subject || ''}\n` +
    `Texti:\n${String(em.body || '').replace(/\s+\n/g, '\n').slice(0, 2500)}\n` +
    (instruction ? `\nLEIÐBEINING FRÁ SKRIFSTOFU (hafðu þetta að leiðarljósi): ${instruction}\n` : '') +
    (svarsnid ? `\nUPPSETNING SVARS Í ÞESSUM FLOKKI: ${svarsnid}\n` : '') +
    (kennsla ? `\nREGLUR SEM AGNAR HEFUR KENNT (fylgdu þeim nákvæmlega; stangist þær á ræður sú neðsta):\n${kennsla}\n` : '');

  const prompt =
    (brunaholf
      ? 'Þú ert kurteis þjónustufulltrúi hjá Brunahólfi ehf (íslenskt fyrirtæki í brunaþéttingum og brunavörnum í byggingum). Netfang okkar er brunaholf@brunaholf.is. '
      : 'Þú ert kurteis þjónustufulltrúi hjá Slökkvitæki ehf (íslenskt fyrirtæki sem selur og ' +
        'þjónustar slökkvitæki og brunakerfi). Netfang okkar er slokkvitaeki@brunaholf.is, kt 600508-0400. ') +
    'Semdu STUTT, hlýlegt og fagmannlegt SVAR á íslensku við póstinum hér að neðan. ' +
    'Reglur:\n' +
    '- Byrjaðu ALLTAF á „Góðan daginn,“ — aldrei „Sæl/l“ eða „Sæl(l)“ — og ekki á nafni viðtakanda.\n' +
    '- Svaraðu beint því sem spurt er um. Ef beðið er um reikning/afrit, staðfestu að við sendum hann.\n' +
    '- EKKI finna upp upphæðir, reikningsnúmer eða dagsetningar — notaðu aðeins það sem kemur fram í samhenginu. Ef upplýsingar vantar, biddu kurteislega um þær.\n' +
    '- Ekki lofa neinu sem þú veist ekki (t.d. nákvæmri dagsetningu leiðréttingar).\n' +
    // Agnar 12.12.2026 („Aldrei"): drög sögðu kúnnanum að reikningurinn fyndist ekki hjá okkur og gæti verið frá öðrum.
    '- ALDREI segja að við finnum ekki reikning, að hann gæti verið frá öðrum aðila, eða biðja kúnnann um greiðsluseðil, kvittun eða afrit. ' +
    'Sé reikningurinn ekki á listanum hér að neðan skrifarðu aðeins að við sendum honum reikninginn.\n' +
    (brunaholf ? '- Undirskrift: „Kveðja,\\nBrunahólf ehf\\nbrunaholf@brunaholf.is".\n' : '- Undirskrift: „Kveðja,\\nSlökkvitæki ehf\\nslokkvitaeki@brunaholf.is".\n') +
    '- Haltu því undir ~120 orðum.\n' +
    '- Settu svarið skýrt upp: stuttar málsgreinar með auðri línu á milli; séu atriðin fleiri en tvö, punktalisti með „• ".\n' +
    '- ÍSLENSKAN VERÐUR AÐ VERA RÉTT — réttar beygingar og engin orð sem eru ekki til. Þetta fer beint á viðskiptavin.\n' +
    'Auk svarsins skaltu greina póstinn:\n' +
    '- "summary": EIN stutt íslensk setning (hámark 16 orð) sem segir hvað sendandinn vill.\n' +
    '- "requested": hlutur sem lýsir hvaða SKJAL (ef eitthvað) er beðið um: ' +
    '{"kind":"reikningur"|"skyrsla"|"annad"|"ekkert","invoice_ref": "R-000123" eða null, "note":"stutt"}. ' +
    'Ef beðið er um afrit/reikning → kind "reikningur". Ef beðið er um úttektarskýrslu → "skyrsla". Ef ekkert skjal → "ekkert".\n' +
    // 02.12.2026 (Agnar, um drög sem staðfestu móttöku á reikningi frá Stólpa: „henda burtu einhverjum bölvuðum svörum
    // við ekki andskotans neinu sem þarf að svara"). Póstur sem þarf EKKERT svar fær SVARA: nei og fer ekki á spjald.
    '- "SVARA": já EÐA nei. „nei" þegar pósturinn krefst ekki svars frá okkur: reikningur, kvittun eða greiðsluseðill TIL okkar ' +
    'frá birgja, sjálfvirk staðfesting/málsnúmer/tilkynning (sending, tollur, þjónustumál móttekið), fréttabréf, auglýsing, ' +
    'áframsending innanhúss, „takk"/„móttekið"/staðfesting sem lokar máli, eða afrit sem við vorum aðeins í. ' +
    '„já" aðeins þegar sendandinn spyr, biður um eitthvað eða bíður eftir viðbrögðum frá okkur. Í vafa: já.\n' +
    // 21.09.2026: AFMARKAÐ SNIÐ, EKKI JSON. Svarið á að bera gæsalappir, og
    // ein óescape-uð gæsalöpp inni í JSON-streng felldi parse-ið — sjá haus
    // skriftunnar. Hér er meginmálið einfaldlega allt á eftir ---SVAR---, svo
    // engin escape-un er til staðar sem getur brotnað.
    'SNIÐ SVARSINS — nákvæmlega þetta, engir bakgrunnstextar og engin kóðagirðing:\n' +
    'EFNI: Re: <upprunalegt efni>\n' +
    'YFIRLIT: <ein setning, hámark 16 orð>\n' +
    'SVARA: já|nei\n' +
    'BEÐIÐ: reikningur|skyrsla|annad|ekkert\n' +
    'TILVISUN: <R-000123 eða ->\n' +
    'ATHUGASEMD: <stutt eða ->\n' +
    '---SVAR---\n' +
    '<sjálft svarið, venjulegur texti með línubilum>\n\n' +
    ctx;

  let data;
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        // 21.09.2026: Haiku skrifaði ótrausta íslensku — „Við bídlum þinna
        // svarboða" og „hvað þú vilt kom fram". Þetta fer BEINT á viðskiptavin,
        // svo málfarið er ekki aukaatriði. ~200 token og fjórir póstar á dag:
        // kostnaðurinn er hverfandi við hliðina á því að endurskrifa hvert svar.
        model: 'claude-sonnet-5',
        // 26.12.2026: Sonnet 5 hugsar sjálfgefið og hugsunin telst í max_tokens. Hún át plássið og 270 af 801 uppkasti á viku
        // kom tómt (502). Slökkt á henni: stutt svar þarf hana ekki og það kemur fyrr. Sonnet 5.5 og nýrri hafna 'disabled'.
        thinking: { type: 'disabled' },
        max_tokens: 1500,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    data = await r.json();
    if (!r.ok) return j(r.status, { error: (data && data.error && data.error.message) || 'anthropic error' });
  } catch (e) { return j(502, { error: String((e && e.message) || e) }); }

  // 21.09.2026: content er FYLKI af blokkum og fyrsta blokkin þarf ekki að vera
  // texti. `content[0].text` var ágiskun sem hélt meðan eitt módel var notað og
  // datt um leið og skipt var — svarið varð tómt og vörðurinn hafnaði því réttilega.
  // Allar text-blokkir límdar saman: virkar fyrir bæði hátternin.
  const text = Array.isArray(data && data.content)
    ? data.content.filter(b => b && b.type === 'text' && typeof b.text === 'string').map(b => b.text).join('\n').trim()
    : '';
  let out = lesaAfmarkad(text) || lesaJson(text);
  // ALDREI hrátt módelsvar í meginmálið. Það er einum smelli frá kúnna, og
  // kóðagirðing með JSON lítur út eins og tilbúið svar. Tómur reitur og skýr
  // villa er alltaf skárra — viðmótið skilur reitinn eftir ósnertan.
  if (!out || !String(out.body || '').trim()) {
    // Segja HVAÐ kom — annars kostar næsta bilun annan hring af ágiskunum.
    return j(502, { error: 'Svarið kom á sniði sem ekki tókst að lesa. Reyndu aftur.',
      detail: text ? text.slice(0, 300) : ('tómt svar · blokkir: ' + JSON.stringify((data && data.content || []).map(b => b && b.type)).slice(0, 120)) });
  }
  // Vörður á niðurstöðunni, óháð því hvort módelið hlýddi: slík drög fara aldrei á skjá.
  if (Svar.afneitar(out.body)) {
    return j(422, { error: 'Uppkastinu var hafnað: það sagði reikninginn ekki finnast. Veldu reikninginn undir „Reikningar kúnnans" og svaraðu með honum.', afneitun: true });
  }
  const reqDoc = (out && out.requested) || {};
  return j(200, {
    subject: String(out.subject || ('Re: ' + (em.subject || ''))).slice(0, 200),
    body: String(out.body || '').slice(0, 4000),
    summary: out.summary ? String(out.summary).slice(0, 240) : '',
    // false AÐEINS þegar módelið sagði berum orðum „nei"; vanti reitinn eða sé hann óljós telst svar þurfa (óbreytt hegðun).
    svara_tharf: !/^nei\b/i.test(String(out.svara || '').trim()),
    requested: {
      kind: String(reqDoc.kind || 'ekkert').slice(0, 20),
      invoice_ref: reqDoc.invoice_ref ? String(reqDoc.invoice_ref).slice(0, 20) : null,
      note: reqDoc.note ? String(reqDoc.note).slice(0, 160) : '',
    },
  });
};

function cors() {
  return { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, x-eldklar-key' };
}
function j(status, obj) {
  return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', ...cors() } });
}

export const config = { path: '/api/postur-reply' };

// ── Lestur svarsins ────────────────────────────────────────────────────────
// Afmarkaða sniðið: hausalínur og svo allt á eftir ---SVAR--- sem meginmál.
// Engin escape-un, svo gæsalappir og línubil geta ekki brotið neitt.
function lesaAfmarkad(text) {
  const hlutar = String(text || '').split(/^\s*-{2,}\s*SVAR\s*-{2,}\s*$/mi);
  if (hlutar.length < 2) return null;
  const haus = hlutar[0];
  const body = hlutar.slice(1).join('\n').replace(/^```[a-z]*\s*/i, '').replace(/```\s*$/, '').trim();
  if (!body) return null;
  const reitur = (nafn) => {
    const m = haus.match(new RegExp('^\\s*' + nafn + '\\s*:\\s*(.+)$', 'mi'));
    const v = m ? m[1].trim() : '';
    return (v === '-' || v === '—') ? '' : v;
  };
  return {
    subject: reitur('EFNI'),
    body: body,
    summary: reitur('YFIRLIT'),
    svara: reitur('SVARA'),
    requested: { kind: reitur('BEÐIÐ') || reitur('BEDID'), invoice_ref: reitur('TILVISUN') || null, note: reitur('ATHUGASEMD') },
  };
}

// Varaleið fyrir eldri/óvænt svör: JSON, með kóðagirðingu strokinni fyrst.
// Girðingin var einmitt það sem sást í reitnum hjá Agnari 21.09.
function lesaJson(text) {
  const hreint = String(text || '').replace(/^\s*```[a-z]*\s*/i, '').replace(/```\s*$/, '');
  const m = hreint.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try { const o = JSON.parse(m[0]); return (o && o.body) ? o : null; } catch (_) { return null; }
}
