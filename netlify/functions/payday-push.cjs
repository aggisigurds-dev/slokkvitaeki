// payday-push.cjs — push krafnir til Payday API
//
// Twin af brunaholf/payday-pull.js auth-pattern (OAuth2 client_credentials),
// en hér í slokkvitaeki repo með SLOKKVITAEKI Payday-account creds.
//
// Modes:
//   GET  /api/payday-push?probe=1
//     → auth-test eingöngu. Engin gögn send. Notið ÞETTA fyrst.
//
//   POST /api/payday-push                    (body: { sale_id, dry?, sendEmail? })
//     → byggir payload úr `solur` + `fyrirtaeki` og sendir til Payday.
//     → dry:true  → skilar payload, sendir EKKI.
//     → sendEmail: true | false (default false; ef true og netfang er til,
//       biður Payday um að senda kúnna PDF reikninginn í pósti).
//
// Env vars (settu í slokkvitaeki Netlify, ekki commit):
//   PAYDAY_CLIENT_ID
//   PAYDAY_CLIENT_SECRET
//   SUPABASE_URL
//   SUPABASE_SERVICE_ROLE_KEY
//
// Optional:
//   PAYDAY_API_BASE     — default 'https://api.payday.is'
//   PAYDAY_TOKEN_PATH   — default '/auth/token'
//   PAYDAY_INVOICES_PATH — default '/invoices'
//   PAYDAY_API_VERSION  — default 'alpha'

const SUPABASE_URL = process.env.SUPABASE_URL;
// 17.11.2026: EIN heimild um hvaða úttektarskýrsla fylgir sölu og hvort hún stemmir (sama fall í verði og sendiskjá).
const SS = require('./_skyrsla-solu.cjs');
const RS = require('./_reikningur-solu.cjs');   // 517: leiðréttingar-dómurinn (sama og viðmótið)
const H = require('./_starfshlid.cjs');   // lota 13: starfsmannahliðið
const _starfshlid = (event) => H.krefjastStarfsmanns(event);
const DAGBOK = require('./_dagbok.cjs');   // Dagbókin (18.12.2026): merkir söluna með nafni starfsmanns áður en skrifað er — aldrei fellt
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const CLIENT_ID = process.env.PAYDAY_CLIENT_ID;
const CLIENT_SECRET = process.env.PAYDAY_CLIENT_SECRET;
const API_BASE = (process.env.PAYDAY_API_BASE || 'https://api.payday.is').replace(/\/+$/, '');
const TOKEN_PATH = process.env.PAYDAY_TOKEN_PATH || '/auth/token';
const INVOICES_PATH = process.env.PAYDAY_INVOICES_PATH || '/invoices';
const API_VERSION = process.env.PAYDAY_API_VERSION || 'alpha';

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: cors(), body: '' };

  // Default-open shared-secret gate: enforced AÐEINS þegar EDGE_SHARED_KEY er sett.
  const KEY = (process.env.EDGE_SHARED_KEY || '').trim();
  if (KEY) {
    const got = String((event.headers && event.headers['x-eldklar-key']) || '').trim();
    if (got !== KEY) return json(401, { error: 'unauthorized' });
  }

  // STARFSMANNAHLIÐ (lota 13, 17.11.2026): fallið sendir reikninga og kröfur í Payday og svaraði óinnskráðum (söluauðkenni
  // eru hlaupandi tölur, repóið er opið). Nú: innskráður starfsmaður appsins — vafrinn (sami uppruni, kakan fylgir) og
  // afgreidsla.cjs (kallar í ferli með hausum vafrans) — annars 401; notendaskráin niðri → 503. Enginn þjónn kallar hingað
  // án köku, svo innri tóki er EKKI tekinn gildur (minnstu réttindi).
  const _hlid = await _starfshlid(event);
  if (_hlid) return { ..._hlid, headers: { ...cors(), ...(_hlid.headers || {}) } };

  if (!CLIENT_ID || !CLIENT_SECRET) {
    return json(500, { error: 'PAYDAY_CLIENT_ID / PAYDAY_CLIENT_SECRET vantar í Netlify env vars.' });
  }
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    return json(500, { error: 'Supabase env vantar.' });
  }

  // GET = probe-only path
  if (event.httpMethod === 'GET') {
    const p = event.queryStringParameters || {};
    if (p.probe === '1' || p.probe === 'true') {
      try {
        const token = await getAccessToken();
        return json(200, {
          ok: true, probe: true, token_obtained: true,
          token_base: API_BASE, token_path: TOKEN_PATH,
          invoices_path: INVOICES_PATH, api_version: API_VERSION,
          note: 'Auth virkar. Næst: POST /api/payday-push body {sale_id, dry:true}.',
        });
      } catch (e) {
        return json(502, { error: 'Auth-bilun: ' + String(e.message || e) });
      }
    }
    return json(400, { error: 'GET með ?probe=1 fyrir auth-test, POST fyrir push.' });
  }

  if (event.httpMethod !== 'POST') return json(405, { error: 'POST eða GET only' });

  let body = {};
  try { body = JSON.parse(event.body || '{}'); } catch (_) { return json(400, { error: 'Ógilt JSON' }); }

  // Cancel-mode: cancels the claim + invoice in Payday (PUT). Accepts either an
  // explicit payday_invoice_id or a sale_id (whose dk_invoice_id is looked up).
  // On success the sale's idempotency markers are cleared so it can be re-sent.
  if (body.action === 'cancel') {
    try {
      let paydayId = body.payday_invoice_id || null;
      if (body.sale_id) await DAGBOK.merkja('solur', body.sale_id, event);
      if (!paydayId && body.sale_id) {
        const saleRow = await fetchSale(body.sale_id);
        paydayId = saleRow && saleRow.dk_invoice_id;
        if (!paydayId) return json(409, { error: 'Salan er ekki með Payday-reikning (dk_invoice_id) — ekkert að afturkalla.' });
      }
      if (!paydayId) return json(400, { error: 'payday_invoice_id eða sale_id vantar' });
      const token = await getAccessToken();
      const result = await cancelInvoice(token, paydayId);
      if (body.sale_id) await clearSaleInvoiced(body.sale_id).catch(() => {});
      return json(200, { ok: true, cancelled: paydayId, result });
    } catch (e) { return json(500, { error: String(e.message || e) }); }
  }

  const saleId = body.sale_id;
  const dry = !!body.dry;
  const mode = body.mode === 'draft' ? 'draft' : 'send'; // 'draft' = aðeins drög í Payday (engin sjálfvirk afhending)
  if (!saleId) return json(400, { error: 'sale_id vantar' });
  if (!dry && !body.skyrsla_athugun) await DAGBOK.merkja('solur', saleId, event);

  let tekid = false;   // tók ÞETTA kall frátektina? Aðeins þá má það losa hana (24.12.2026)
  let ovist = false;   // gæti krafan þegar verið til í Payday? Þá er frátektin EKKI losuð fyrr en búið er að gá (24.12.2026)
  try {
    const sale = await fetchSale(saleId);
    if (!sale) return json(404, { error: 'Sala fannst ekki: ' + saleId });

    // ── LEIÐRÉTTING á sendum reikningi (verkefni 2aa4ef23): nýja salan ber skoðunarár þeirrar gömlu, svo skýrsla ÞESS árs
    // fylgi (líka leiðrétting yfir áramót). Gáttin sjálf er neðar, með hinum rukkunar-gáttunum.
    const leidr = await leidrettingSolu(sale);
    if (leidr && leidr.ar) sale.uttektar_ar = leidr.ar;

    // ── skyrsla_athugun (17.11.2026): „hvaða skýrsla fylgir þessari sölu og stemmir hún?" ─────────────────────────
    // Sendiskjárinn (166) og breytingaleiðirnar (516: ritill, endurgerð, viðbót …) spyrja HÉR, svo svarið er sama
    // val og sama dómur og sendingin sjálf notar. Engar gáttir, ekkert niðurhal, ekkert til Payday — aðeins lestur.
    if (body.skyrsla_athugun) {
      let aSite = null, aBase = null;
      if (sale.customer_id) { try { aSite = await fetchFyrirtaeki(sale.customer_id); } catch (_) {} }
      if (sale.customer_base_id) { try { aBase = await fetchCustomerBase(sale.customer_base_id); } catch (_) {} }
      const erUttekt = sale.source === 'uttekt' || sale.source === 'vinnublad';
      const v = erUttekt ? await skyrslaFyrirSolu(sale, aSite, aBase, await erVidbotSala(sale)) : null;
      return json(200, {
        ok: true, athugun: true, sale_id: sale.id, num: sale.num || null, source: sale.source || null, customer_id: sale.customer_id || null,
        fylgir: !!(erUttekt && !(aSite && aSite.skyrsla_med_krofu === false)),
        send: !!(sale.dk_invoice_id || sale.invoiced_at),
        skyrsla: v ? Object.assign({}, v.r, { path: (v.sk && (v.sk.path || v.sk.storage_path)) || null }) : null,
        skilabod: v ? SS.skilabod(v.r) : '',
      });
    }
    if (sale.dk_invoice_id || sale.invoiced_at) {
      return json(409, { error: 'Sala þegar í reikningi (' + (sale.dk_invoice_id || sale.invoiced_at) + ')' });
    }

    // 21.09.2026 (úttekt): krafa þessarar sölu varð þegar til í Payday en merkingin brást (sjá skraWritebackBrast).
    // Endursending væri tvírukkun — engin yfirskrift; leyst með því að merkja söluna senda og loka villunni.
    if (!dry) {
      const brast = await writebackBrast(saleId);
      if (brast) return json(409, { gate: 'writeback', error: 'Þessi sala fór ÞEGAR í Payday en merktist ekki send: ' + String(brast.detail || '').slice(0, 300) + ' — ekki senda aftur.' });
    }
    // ═══ RUKKUNAR-GÁTTIR (2026-08-13 — sjá docs/RUKKUNARKEDJAN.md) ═══════════
    // Allar sendingarleiðir (stök sending, bulk, endursending — patch 166 öll
    // þrjú köllin) fara um ÞETTA eina fall, svo gáttirnar hér gilda alls staðar.
    // UI má yfirskrifa hverja gátt með skýru force-flaggi — meðvituð ákvörðun,
    // aldrei sjálfgefin. Vistun sölu er ALDREI stöðvuð (ALLTAF LEYFA VISTUN);
    // gáttirnar gilda aðeins um að senda kröfu í banka.
    // 1) void = afturkölluð sala. Hún má aldrei rukkast — engin yfirskrift.
    if (String(sale.status || '') === 'void') {
      return json(409, { gate: 'void', error: 'Salan er void (afturkölluð) — void sala fer aldrei í kröfu. Endurvektu hana fyrst („gild") ef þetta er rangt.' });
    }
    // 1b) 0 kr sala: ekkert að rukka (24.12.2026, R-001360: 100% heildarafsláttur féll út og fullt verð fór í banka). Engin yfirskrift;
    //     hvorki sending, drög né forskoðun. Kreditnótur og neikvæðar upphæðir fara óbreyttar framhjá.
    if (ekkertAdRukka(sale)) {
      return json(422, { gate: 'ekkert_ad_rukka', error: 'Ekkert að rukka: salan er 0 kr' + (num(sale.afslattur) > 0 ? ' eftir afslátt' : '') + '. Engin krafa var stofnuð. Sé upphæðin röng þarf að laga söluna fyrst.' });
    }
    // 2) Krafa án customer_base_id er órekjanleg á kúnna (15 slíkar fundust 13.08).
    if (!sale.customer_base_id && !body.force_no_base) {
      return json(422, { gate: 'base_id', error: 'Söluna vantar customer_base_id — krafan yrði órekjanleg á kúnna. Tengdu söluna við kúnna fyrst, eða sendu aftur með force_no_base:true ef þetta er meðvitað.' });
    }
    // 2b) Leiðrétting á sendum reikningi: ALDREI í Payday (hvorki sending né drög) fyrr en sá gamli er að FULLU
    //     kreditfærður — annars fær kúnninn tvo reikninga. Engin yfirskrift; kreditreikninginn gerir Agnar sjálfur.
    //     dry (forskoðun) sendir ekkert og fær dóminn með í svarinu.
    if (!dry && leidr && leidr.stodvar) {
      return json(409, { gate: 'leidretting_kredit', error: leidr.texti, leidretting: leidr });
    }
    // 3) Tvítakavörn (Vélrás-mynstrið R-000259/276): önnur sala á sömu kennitölu
    //    með nákvæmlega sömu línur og sömu upphæð sem er ÞEGAR komin í kröfu.
    //    Gamla „vörnin" var handvirk yfirferð (patch 197 flaggar tvítök eftir á)
    //    — hún greip Véltindar af því einhver yfirfór, en ekkert stöðvaði
    //    sendinguna sjálfa. Þessi gátt gerir það, á einum stað.
    if (!body.force_duplicate && !sale.is_credit) {
      const twin = await findBilledTwin(sale);
      if (twin) {
        return json(409, {
          gate: 'duplicate',
          error: 'Möguleg tvírukkun: ' + (twin.num || twin.id) + ' (send ' + String(twin.krafa_sent_at || '').slice(0, 10) + ') er á sömu kennitölu með nákvæmlega sömu línur og sömu upphæð. Ef þetta eru raunverulega tvö aðskilin verk: sendu aftur með force_duplicate:true.',
          twin: { id: twin.id, num: twin.num, samtals: twin.samtals, krafa_sent_at: twin.krafa_sent_at },
        });
      }
    }
    // Customer enrichment — try in order: customer_base_id → customer_id (fyrirtaeki).
    // sale.customer_kt + sale.customer_nafn are authoritative if present (POS writes them).
    let customer = null;
    if (sale.customer_base_id) customer = await fetchCustomerBase(sale.customer_base_id);
    if (!customer && sale.customer_id) customer = await fetchFyrirtaeki(sale.customer_id);
    // Staður (starfsstöð) fyrir „Vegna:" á kröfunni — customer_id bendir á fyrirtaeki-staðinn.
    let site = null;
    if (sale.customer_id) { try { site = await fetchFyrirtaeki(sale.customer_id); } catch (_) {} }

    const payload = buildPayload(sale, customer, { mode, site });
    // 30.12.2026 (Agnar): netfang sem slegið var inn á ÞENNAN reikning (söluborð, Sókn, ritill) gengur framar skráðu netfangi.
    const netfangSolu = pickBillingEmail(sale.krafa_netfang);
    const serslegid = !!netfangSolu && !body.email_override && netfangSolu.toLowerCase() !== String(payload.customer.email || '').toLowerCase();
    if (body.email_override) payload.customer.email = String(body.email_override).trim();
    else if (netfangSolu) payload.customer.email = netfangSolu;

    // ── Bókunarupplýsingar → Payday accountingCost (2026-08-14) ────────────
    // Kostnaðarstöð kúnnans — ferðast í rafræna XML-inu, ólíkt „Vegna:"
    // frítextanum. fyrirtaeki.bokunarnumer þegar fyllt; annars (2026-08-25,
    // Agnar): kennitala + staðurinnúmer — „450905-1430 nr. 8". stadur_nr EITT
    // dugar ekki (Plaza er nr. 2 hjá Center OG Máni nr. 2 hjá Heimaleigu);
    // með kt sölunnar er parið einkvæmt. Staðurinn er AÐEINS notaður þegar
    // kennitala hans passar við söluna (sama PK-skörunarvörn og „Vegna:" /
    // netfangs-fallbackið í buildPayload).
    const _d10 = x => String(x || '').replace(/\D/g, '');
    const _siteTrusted = !!(site && _d10(site.kennitala) && _d10(site.kennitala) === _d10(sale.customer_kt || (customer && customer.kennitala)));
    const _ktDash = (d => d.length === 10 ? d.slice(0, 6) + '-' + d.slice(6) : '')(_d10(sale.customer_kt || (customer && customer.kennitala) || (site && site.kennitala)));
    let accountingCost = (_siteTrusted && site.bokunarnumer && String(site.bokunarnumer).trim()) || '';
    if (!accountingCost && _siteTrusted && site.stadur_nr != null && String(site.stadur_nr).trim() !== '' && _ktDash) {
      accountingCost = _ktDash + ' nr. ' + String(site.stadur_nr).trim();
    }
    if (!accountingCost && _siteTrusted && sale.customer_base_id) {
      try {
        const sr = await fetch(`${SUPABASE_URL}/rest/v1/fyrirtaeki?customer_base_id=eq.${encodeURIComponent(sale.customer_base_id)}&deleted_at=is.null&select=id&limit=3`, {
          headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
        });
        const siteRows = await sr.json().catch(() => []);
        if (Array.isArray(siteRows) && siteRows.length > 1) {
          const street = String(site.heimilisfang || '').split(',')[0].trim();
          accountingCost = [String(site.nafn || '').trim(), street].filter(Boolean).join(' – ');
        }
      } catch (_) { /* sjálfgefna gildið er best-effort — fellir aldrei sendingu */ }
    }
    if (accountingCost) payload.accountingCost = accountingCost.slice(0, 100);

    // ── Úttektarskýrsla fylgiskjal — ONLY for inspection invoices ──────────
    // HARD SAFETY GATE: attach the report ONLY when the sale really is an
    // úttekt (source==='uttekt'). A regular POS sale (source 'pos'/'sott'/null)
    // can NEVER carry the report, even if the client asks for it.
    // 05.10.2026 (Agnar: slökkvikerfisreikningurinn „fari í kröfuyfirlit með skýrslunni og sendir hana með"):
    // source 'slokkvikerfi' (386) er líka skoðunarreikningur — en HANS skýrsla er aðeins slökkvikerfisskýrslan sem
    // skoðunin vísar á (findSlokkvikerfiPdf), aldrei slökkvitækjaskýrsla staðarins og aldrei slóð frá vafranum.
    const attachReport = body.attach_report !== false; // default on
    let attachment = null, attachSkipReason = null, _skVal = null, _skNidurhalVilla = null;
    // 03.12.2026 (prófun á lifandi síðu, Agnar: „já" við að krafa úðakerfis og stigleiðslu fari með skýrslu): sala úr vinnuformi
    // þjónustukerfis (546 „Skýrsla og reikningur") ber source = kóða kerfisins og lykilinn „[kóði:tímabil]" í krafa_note. Hún fær
    // AÐEINS skýrslu SÍNS kerfis, staðar og tímabils (findKerfisPdf) — aldrei slökkvitækjaskýrslu, aldrei slóð frá vafranum.
    let _kerfisSala = null, _kerfisNidurhalVilla = null;
    if (attachReport) { try { _kerfisSala = await kerfisSala(sale); } catch (_) { _kerfisSala = null; } }
    if (attachReport) {
      // 05.10.2026 (Agnar: „skýrslurnar haldast við reikningana úr sínu kerfi"): source 'brunakerfi' (273/291) fær
      // AÐEINS brunakerfisskýrsluna sem úttektin vísar á (findBrunakerfiPdf) — áður fór hann án skýrslu.
      // 20.10.2026 (Agnar: „vantaði skýrslurnar við einhverjar“): sala úr samþykktu vinnublaði (source 'vinnublad', SARA-drög,
      // vidskiptategund 'uttekt') ER úttektarreikningur — hún fór til Payday ÁN skýrslu þótt skýrslan væri til og Kröfu yfirlit segði
      // „fylgir kröfunni“. Fær nú úttektarskýrsluna eins og 'uttekt' (skyrslaFyrirSolu: viðhengi staðar og árs). 'pos' fær hana enn aldrei.
      if (sale.source !== 'uttekt' && sale.source !== 'slokkvikerfi' && sale.source !== 'brunakerfi' && sale.source !== 'vinnublad' && !_kerfisSala) {
        attachSkipReason = 'sale.source er ekki uttekt (' + (sale.source || 'null') + ') — engin skýrsla fest';
      } else if (site && site.skyrsla_med_krofu === false) {
        // Per-fyrirtæki hak í prófílnum (patch 14): sum félög vilja EKKI
        // skýrsluna með reikningnum.
        attachSkipReason = 'fyrirtækið er stillt á að fá EKKI úttektarskýrslu með kröfu';
      } else {
        try {
          attachment = _kerfisSala
            ? await findKerfisPdf(sale, _kerfisSala)
            : sale.source === 'slokkvikerfi'
            ? await findSlokkvikerfiPdf(sale)
            : sale.source === 'brunakerfi'
              ? await findBrunakerfiPdf(sale)
              : await (async function () {
                // 17.11.2026 (Agnar: „svo það sé ekki alltaf vesen“): SALAN ræður á sendistund — kt, nafn, staður, ár, tæki.
                // Slóð sem vafrinn sendir (report_storage_path, geymd þegar glugginn opnaðist) er HUNSUÐ fyrir úttektarsölur:
                // hún var „gamla tengingin" sem varð eftir þegar sölunni var breytt. Sjá _skyrsla-solu.cjs.
                _skVal = await skyrslaFyrirSolu(sale, site, customer, await erVidbotSala(sale));
                const v = _skVal.sk;
                if (!v) return null;
                // Óháð rýni 17.11.2026: mistakist niðurhal VALINNAR skýrslu má krafan ALDREI fara þegjandi án hennar —
                // villan er geymd og hliðið skyrsla_nidurhal (hér að neðan) stöðvar sendinguna með skýrum skilaboðum.
                try { return await downloadReport(v.path || v.storage_path); }
                catch (e) { _skNidurhalVilla = String((e && e.message) || e); return null; }
              })();
          if (!attachment) attachSkipReason = _kerfisSala
            ? 'engin skýrsla úr kerfinu „' + _kerfisSala.heiti + '" fannst fyrir ' + (_kerfisSala.k ? 'tímabilið ' + _kerfisSala.k : 'árið (lykil vantar í nótu sölunnar)')
            : sale.source === 'slokkvikerfi'
            ? 'engin slökkvikerfisskýrsla fannst fyrir þennan reikning/ár'
            : sale.source === 'brunakerfi'
              ? 'engin brunakerfisskýrsla fannst fyrir þennan reikning/ár'
              : 'engin úttektarskýrsla fannst fyrir þennan reikning/ár';
        } catch (e) {
          attachSkipReason = 'skýrslu-sókn brást: ' + String(e.message || e);
          if (_kerfisSala && e && e.nidurhal) _kerfisNidurhalVilla = String(e.message || e);
        }
      }
    } else {
      attachSkipReason = 'attach_report=false';
    }

    // Skýrsla þjónustukerfis FANNST en náðist ekki úr geymslu: krafan fer ekki þegjandi án hennar (sama regla og úttektarskýrslan
    // hér að neðan). Leiðir áfram: reyna aftur, vista skýrsluna aftur í vinnuforminu, eða senda „án skýrslu" (attach_report:false).
    if (!attachment && _kerfisSala && _kerfisNidurhalVilla) {
      return json(409, {
        gate: 'skyrsla_nidurhal', villa: _kerfisNidurhalVilla.slice(0, 300),
        error: 'Skýrslan sem á að fylgja kröfunni (' + [_kerfisSala.heiti, _kerfisSala.k].filter(Boolean).join(', ') + ') náðist ekki úr geymslunni (' + _kerfisNidurhalVilla.slice(0, 120) + '). ' +
          'Krafan var EKKI send. Reyndu aftur eftir smá stund, vistaðu skýrsluna aftur í vinnuforminu, eða sendu kröfuna án skýrslu.',
      });
    }

    // ── Valin skýrsla náðist ekki úr geymslu (óháð rýni 17.11.2026) ───────────────────────────────
    // Áður fór krafan þá ÞEGJANDI án skýrslu (villan varð attachSkipReason). Nú stöðvast hún, líka í dry-run, og segir
    // hvaða skýrsla náðist ekki. Leiðir áfram: reyna aftur, búa til nýja skýrslu, eða senda „án skýrslu" (attach_report:false).
    if (!attachment && _skVal && _skVal.sk && _skNidurhalVilla) {
      const _nm = (_skVal.r && _skVal.r.lysing && _skVal.r.lysing.nafn) || _skVal.sk.name || _skVal.sk.path || _skVal.sk.storage_path;
      return json(409, {
        gate: 'skyrsla_nidurhal', skyrsla: _skVal.r && _skVal.r.lysing, villa: _skNidurhalVilla.slice(0, 300),
        error: 'Úttektarskýrslan sem á að fylgja kröfunni („' + _nm + '") náðist ekki úr geymslunni (' + _skNidurhalVilla.slice(0, 120) + '). ' +
          'Krafan var EKKI send. Reyndu aftur eftir smá stund, búðu til nýja skýrslu á staðnum („Búa til úttektarskýrslu"), eða sendu kröfuna án skýrslu.',
      });
    }

    // ── Viðbótarúttekt (patch 488, 28.10.2026) ──────────────────────────────
    // Viðbótarreikningur (krafa_note „Viðbótarúttekt við R-…") á að fara út með NÝRRI aðalskýrslu — þeirri sem var
    // búin til eftir að viðbótin varð til og telur ÖLL tæki. Finnist engin skýrsla, eða sú nýjasta er eldri en salan,
    // er sendingin stöðvuð (409) í stað þess að senda gömlu skýrsluna með nýrri kröfu. Slóðin ber tímastimpil
    // (company_attachments/<id>/<ms>_nafn.pdf) — sá er upphleðslutíminn. Hak fyrirtækis „án skýrslu með kröfu" er virt.
    // 17.11.2026: hvort salan sé viðbót og hvort skýrslan sé nýrri en hún kemur úr sama dómi og skýrsluvalið (_skyrsla-solu bera(): 'vidbot').
    const _vbSala = await erVidbotSala(sale);
    if (sale.source === 'uttekt' && _vbSala &&
        !(site && site.skyrsla_med_krofu === false)) {
      if (!attachReport) return json(409, { gate: 'vidbot_skyrsla', error: 'Viðbótarreikningur fer aðeins út með nýrri úttektarskýrslu — „án skýrslu" er læst fyrir hann. Hakaðu við „fylgir skýrsla" og sendu aftur.' });
      if (!attachment || !_skVal || _skVal.r.misraemi.some((m) => m.svid === 'vidbot')) {
        return json(409, { gate: 'vidbot_skyrsla', error: 'Viðbótarreikningur má ekki fara út fyrr en NÝ úttektarskýrsla ársins (með öllum tækjum) er vistuð — nýjasta skýrslan er eldri en viðbótin eða finnst ekki. Opnaðu fyrirtækið, ýttu á Skýrsla og Vista, og sendu svo aftur.' });
      }
    }

    // ── Skýrslan verður að STEMMA við söluna (17.11.2026) ───────────────────────────────────────────
    // Tveir raunreikningar 16.–17.11: reikningur endurgerður á NÝJA kennitölu eftir kredit, en eina úttektarskýrsla ársins
    // var sú gamla (gamalt nafn, gömul kt). Dómurinn (kt · nafn · staður) er úr _skyrsla-solu.cjs — sama fall og sendiskjárinn
    // og gagnavörðurinn nota. Stöðvað líka í dry-run, svo glugginn segir frá því strax. „Án skýrslu" er áfram í boði.
    // force_skyrsla: sá sem sendir hefur SÉÐ viðvörunina í sendiglugganum og staðfest að skýrslan sé rétt (stjórnlotan
    // 17.11.2026: „skýr leið fram hjá fyrir þann sem veit betur"). Sama mynstur og force_duplicate — meðvituð ákvörðun,
    // aldrei sjálfgefin. Skráð í svarinu (skyrsla_yfirskrifud) og í logg fallsins.
    const _skyrslaSamt = !!body.force_skyrsla;
    if (attachment && _skVal && _skVal.r.stodvar && _skyrslaSamt) {
      console.warn('[payday-push] skyrsla_stemmir YFIRSKRIFAÐ af notanda — sala ' + sale.id + ' (' + (sale.num || '') + '): ' + _skVal.r.misraemi.filter((m) => m.stodvar).map((m) => m.svid).join('+'));
    }
    if (attachment && _skVal && _skVal.r.stodvar && !_skyrslaSamt) {
      const _sk = _skVal.r.lysing || {};
      const _kt = _skVal.r.misraemi.find((m) => m.svid === 'kt');
      return json(409, {
        gate: 'skyrsla_stemmir', skyrsla: _sk, misraemi: _skVal.r.misraemi,
        kt_skyrslu: _kt ? _kt.skyrsla : null, kt_reiknings: _kt ? _kt.sala : null,
        error: 'Úttektarskýrslan sem myndi fylgja kröfunni („' + (_sk.nafn || attachment.name) + '") stemmir ekki við söluna. ' + SS.skilabod(_skVal.r),
      });
    }

    // ── Delivery method ────────────────────────────────────────────────────
    // Priority: explicit body.delivery (tests) > the customer's saved preference
    // (fyrirtaeki.payday_delivery: 'electronic' | 'email' | 'both') > buildPayload's
    // auto default: rafrænt (real kt) OG póstafrit þegar netfang er til — „both"
    // í reynd. Úttektarskýrslan þvingar EKKI lengur póst-leið (breytt 13.08.2026,
    // Agnar): hún er viðhengi á reikningnum sjálfum í Payday og fylgir því
    // sendingunni — rafrænni jafnt sem pósti. Whichever electronic path runs
    // still falls back to e-mail if the customer rejects e-invoices (retry below).
    const custPref = (customer && customer.payday_delivery) || (site && site.payday_delivery) || null;
    // 2026-08-18 (ákvörðun Agnars, tvö skref): „á alltaf að fara í rafrænt" —
    // RAFRÆNA KRAFAN FER ALLTAF (með úttektarskýrsluna sem viðhengi á
    // reikningnum, sjá attachReport að ofan). Eina valið per kúnna er hvort
    // TÖLVUPÓSTAFRIT (reikningur+skýrsla) fylgi að auki: sjálfgefið JÁ þegar
    // netfang er skráð; payday_delivery='electronic' slekkur á póstinum
    // (rofinn á fyrirtækjaprófílnum, patch 199). Gamla 422-afhendingargáttin
    // er úrelt — rafræn krafa á kennitöluna berst alltaf; hafni kúnni rafrænu
    // grípur retry-fallbackið að neðan póstleiðina.
    const delivery = body.delivery || custPref || 'both';
    const hasEmail = !!(payload.customer.email && /@/.test(payload.customer.email));
    payload.createElectronicInvoice = true;
    // Sérslegið netfang er beiðni um póst: „aðeins rafrænt" á kúnnanum stöðvar hann ekki, en val á sendiskjánum (body.delivery) gerir það.
    payload.sendEmail = hasEmail && (delivery !== 'electronic' || (serslegid && !body.delivery));

    const custEmail = payload.customer.email || '';   // buildPayload hefur valið netfangið og borið kennitöluna saman

    // 17.11.2026 (lota 9, Óðins regla #10): MINNI á höfnun rafræns reiknings per kennitölu. Línan að ofan þvingar XML
    // á hverja sendingu, svo kúnni sem Payday hefur sagt „does not accept electronic invoices" um fékk nýja höfnun og
    // nýtt borðmál í HVERT sinn. Nú: sé kt í payday_rafraent_hafnad (virkt) er XML-tilrauninni sleppt og reikningurinn
    // fer eins og varaleiðin hér að neðan hefði sent hann — krafa í banka + póstur ef netfang er til. Ekkert nýtt mál.
    // force_electronic:true reynir XML samt (kúnni skráður í skeytamiðlun síðan); ný höfnun endurnýjar minnið.
    const ktSolu = digits(sale.customer_kt || (customer && customer.kennitala) || '');
    const rafraentHafnad = body.force_electronic ? null : await lesaRafraentHafnad(ktSolu);
    if (rafraentHafnad) {
      payload.createElectronicInvoice = false;
      payload.sendEmail = !!custEmail;
    }

    const deliveryLabel = () => payload.createElectronicInvoice
      ? (payload.sendEmail ? 'both' : 'electronic')
      : (payload.sendEmail ? 'email' : 'none');
    const rafraentSleppt = rafraentHafnad
      ? { hafnad_fyrst: rafraentHafnad.fyrst_hafnad_at || null, hafnad_sidast: rafraentHafnad.sidast_hafnad_at || null, fjoldi: rafraentHafnad.fjoldi || 1 }
      : null;
    // 17.11.2026 (lota 9): netfang vantar → TILLAGA að varanetfangi bokhald@<lén kúnnans> fyrir sendiskjáinn (166).
    // Aðeins sýnd sem ágiskun; notandinn staðfestir og sendir hana þá sem email_override. Aldrei notuð sjálfkrafa hér.
    const netfangTillaga = (dry && !hasEmail && !body.email_override) ? await finnaNetfangsTillogu(ktSolu) : null;
    if (dry) return json(200, {
      ok: true, dry: true, mode, payload, sale, customer,
      attachment: attachment ? { name: attachment.name, bytes: attachment.bytes.length, path: attachment.path } : null,
      skyrsla: _skVal ? _skVal.r : null,
      leidretting: leidr,
      would_attach: !!attachment,
      attach_skip_reason: attachSkipReason,
      delivery: deliveryLabel(),
      delivery_source: body.delivery ? 'explicit' : (custPref ? 'customer-pref:' + custPref : 'auto'),
      has_email: hasEmail,
      rafraent_sleppt: rafraentSleppt,
      netfang_tillaga: netfangTillaga,
    });

    // 21.09.2026 (úttekt): FRÁTEKT. Gáttin efst les „þegar send?" en merkið er skrifað mörgum sekúndum síðar — tvær vélar
    // (eða fjöldasending + stakur smellur) gátu báðar komist hingað og BÁÐAR stofnað reikning í Payday fyrir sömu sölu.
    // Skilyrt uppfærsla á solur.krafa_sendir_at hleypir aðeins EINNI í gegn; hin fær 409. Frátektin rennur út eftir
    // 3 mín (deyi fallið) og er losuð á öllum villuleiðum hér fyrir neðan. Engin yfirskrift — bíða og reyna aftur.
    const fratekt = await takaFra(sale.id);
    if (!fratekt.ok) return json(409, { gate: 'sending', error: fratekt.villa });
    tekid = true;

    // 24.12.2026: ÓVISS SENDING. Slitni tengingin, svari Payday 5xx eða deyi fallið í miðju kafi getur reikningurinn samt orðið til,
    // og næsti smellur stofnaði þá annan. Frátektin stendur því eftir óvissa sendingu, og standi gömul frátekt á sölunni er fyrst gáð
    // í Payday að R-númeri hennar (reference): finnist reikningurinn er salan merkt send, annars er sent. Náist ekki að gá fer ekkert.
    ovist = !!sale.krafa_sendir_at;
    const token = await getAccessToken();
    let created = null, fellBackToNonElectronic = false, xmlVilla = '', varIPayday = false;
    if (ovist) {
      created = await finnaIPayday(token, sale);
      varIPayday = !!created;
      ovist = false;
    }
    const stofna = async () => {
      try { return await createInvoice(token, payload, attachment); }
      catch (e) {
        if (!e.ovist) throw e;
        ovist = true;
        const til = await finnaIPayday(token, sale).catch(() => null);
        if (!til) throw e;
        ovist = false; varIPayday = true;
        return til;
      }
    };
    const ovistSvar = (villa) => json(502, { gate: 'ovist', error: 'Óvíst hvort krafan fór: Payday svaraði ekki rétt (' + String(villa).slice(0, 200) + '). Reyndu aftur eftir 3 mínútur. Kerfið gáir þá fyrst í Payday og sendir ekki aftur sé hún þegar komin.' });
    // Payday requires customer to exist first — find by ssn or create.
    const custResult = created ? {} : await findOrCreateCustomer(token, payload.customer);
    const customerId = custResult.customerId;
    // Payday wants customer object with guid id (docs verified 2026-06-30).
    if (!created) payload.customer = { id: customerId };
    try {
      if (!created) created = await stofna();
    } catch (invErr) {
      const msg = String(invErr.message || invErr);
      if (ovist) return ovistSvar(msg);
      // Kúnni tekur EKKI við rafrænum reikningum (Payday 400) → reyna aftur án
      // rafræns svo reikningurinn lendi samt í Payday (senda frekar í tölvupósti
      // ef netfang er til). Þetta lagar „Customer does not accept electronic invoices".
      if (payload.createElectronicInvoice && /electronic invoice/i.test(msg)) {
        // 2026-09-14 (Agnar): höfnunin má aldrei vera þögul. Sendingin heldur áfram eins og
        // áður (ekkert tapast), en hún skráist í app_problems: hér ef endurtilraun án XML
        // mistekst, og á eftir markSaleInvoiced ef hún tekst — skráningin má aldrei standa á
        // milli þess að Payday býr reikninginn til og salan er merkt send (netvörður 14.09.).
        // Plaza R-000852 og Austurberg 20 R-000769 fóru 31.08. í Payday án XML og enginn vissi
        // fyrr en 14.09. Vörður: tools/audit-payday-xml-skraning.cjs.
        payload.createElectronicInvoice = false;
        payload.sendEmail = !!custEmail;
        fellBackToNonElectronic = true;
        xmlVilla = msg;
        // 17.11.2026 (lota 9): muna höfnunina á kennitöluna svo næsta sending sleppi XML (ekkert nýtt mál þá).
        if (/does not accept/i.test(msg)) await munaRafraentHafnad(ktSolu, sale.id, msg);
        try {
          created = await stofna();
        } catch (invErr2) {
          const msg2 = String(invErr2.message || invErr2);
          if (ovist) return ovistSvar(msg2);
          const bord_mal_id = await skraXmlHofnun(event, sale, msg,
            'endurtilraun án XML mistókst líka — salan er EKKI merkt send; athugaðu í Payday hvort reikningur varð samt til. Payday (án XML): ' + msg2.slice(0, 400),
            { created: null, fyrirtaeki_id: _siteTrusted ? site.id : null });
          await losaFratekt(sale.id);
          return json(502, { error: msg2, retriedWithoutElectronic: true, xml_villa: msg.slice(0, 500), bord_mal_id, customerId, payload });
        }
      } else {
        await losaFratekt(sale.id);
        return json(502, {
          error: msg,
          customer_lookup: custResult.lookup,
          customer_created: custResult.created,
          customerId,
          payload,
        });
      }
    }

    // Writeback: merkja söluna sem invoiced
    // 21.09.2026 (úttekt): svarið var ALDREI lesið. Mistækist þessi eina skrift (500/tímaút) var reikningurinn
    // kominn í Payday og krafan í heimabanka kúnnans, en salan sat áfram í „Ósendar" með ✓ á skjánum — og fór
    // AFTUR daginn eftir = tvírukkun. Nú: allt að 3 tilraunir; bregðist þær er það skráð (app_problems, án kt)
    // og svarið segir skýrt að EKKI megi senda aftur. Gáttin efst (writebackBrast) stöðvar endursendingu.
    const merkt = await markSaleInvoiced(sale.id, created);
    if (!merkt.ok) {
      const nr = (created && (created.number || created.invoiceNumber || created.id)) || '?';
      await skraWritebackBrast(sale, nr, merkt.villa);
      return json(502, {
        gate: 'writeback',
        payday_created: true, created,
        error: 'KRAFAN FÓR Í PAYDAY (nr. ' + nr + ') en salan merktist EKKI send í kerfinu (' + merkt.villa + '). EKKI senda hana aftur — merktu hana „Krafa send" handvirkt eða láttu Claude laga.',
      });
    }

    // XML-höfnun sem endaði með reikningi án XML — skráð EFTIR að salan er merkt send.
    // Agnar 14.09.: villan sprettur líka upp á skjánum (166 les xml_villa + bord_mal_id) og
    // fer á Þjónustuborðið (skraXmlHofnun stofnar málið).
    let bord_mal_id = null;
    // Agnar 02.12.2026: „Payday hafnaði aðeins XML … vill þetta ekki lengur á borðið hjá mér.“
    const bord_sleppt = !!(fellBackToNonElectronic && erBaraXmlHofnun(xmlVilla, { created, drog: mode === 'draft' }));
    if (fellBackToNonElectronic) {
      bord_mal_id = await skraXmlHofnun(event, sale, xmlVilla,
        'reikningur' + ((created && (created.number || created.invoiceNumber)) ? ' ' + (created.number || created.invoiceNumber) : '') + ' búinn til ÁN XML'
        + (mode === 'draft' ? ' sem drög (ekkert afhent).'
          : payload.sendEmail ? ' og sendur í pósti.' : ' og EKKI sendur í pósti (ekkert netfang) — aðeins krafa í netbanka.'),
        { created, fyrirtaeki_id: _siteTrusted ? site.id : null, postur: !!payload.sendEmail, drog: mode === 'draft' });
    }

    const annad = varIPayday && annadIPayday(created, sale, mode);
    if (annad) return json(409, annad);
    return json(200, {
      ok: true, mode, fellBackToNonElectronic, payload, created, customerId, var_i_payday: varIPayday,
      xml_villa: fellBackToNonElectronic ? xmlVilla.slice(0, 500) : null,
      bord_mal_id,
      bord_sleppt,
      rafraent_sleppt: rafraentSleppt,
      // Hvað var raunverulega afhent + á hvaða netfang — svo UI og log sýni það.
      delivery: deliveryLabel(),
      email_used: payload.sendEmail ? (custEmail || null) : null,
      email_synced: custResult.email_synced || null,
      attached_report: attachment ? { name: attachment.name, bytes: attachment.bytes.length } : null,
      skyrsla_yfirskrifud: !!(attachment && _skVal && _skVal.r.stodvar && body.force_skyrsla),
      attach_skip_reason: attachment ? null : attachSkipReason,
    });
  } catch (e) {
    // 21.09.2026 (úttekt): óvænt villa EFTIR frátekt (t.d. Payday-innskráning brást) má ekki skilja söluna eftir
    // „í sendingu" í 3 mín — þá fengi notandinn „þegar í sendingu" við næstu tilraun þótt ekkert hefði farið.
    // losaFratekt snertir aðeins krafa_sendir_at; hafi merkingin þegar tekist er dálkurinn hvort eð er null.
    // 24.12.2026: forskoðun (dry) sem féll losaði áður frátekt ANNARRAR sendingar á sömu sölu → tveir reikningar í Payday.
    if (tekid && !ovist) { try { await losaFratekt(saleId); } catch (_) {} }
    return json(500, { error: String(e.message || e) });
  }
};

// ---- payload builder --------------------------------------------------------

// Greiðslufrestur kúnna (Center Hótel, 15.12.2026: samið um 22 daga). Skilmálinn „Krafa í banka 22 dagar" á staðnum eða félaginu ræður:
// eindagi = N dagar frá útgáfu, gjalddagi 3 dögum fyrr (sama 3 daga bil og áður). FYRSTI skilmálinn sem hefur texta ræður (staður á undan
// félagi, svo „Staðgreiðsla" á stað erfir ekki 22 daga félagsins). Enginn fjöldi („Staðgreiðsla"), N < 10 eða N > 90 = óbreytt 7 + 3 = 10 dagar,
// svo „Krafa í banka 10 dagar" (190 félög) og „Staðgreiðsla" (260) fá nákvæmlega sömu daga og áður. Vörður: tools/audit-payday-greidslufrestur.cjs.
function greidslufrestDagar(...skilmalar) {
  for (const t of skilmalar) {
    const s = String(t == null ? '' : t).trim();
    if (!s) continue;
    const m = /(\d{1,3})\s*dag/i.exec(s);
    const n = m ? +m[1] : 0;
    return n >= 10 && n <= 90 ? n : 10;
  }
  return 10;
}

// 0 kr sala: BÆÐI samtals og upphæð án VSK eru 0. Kreditnóta er það aldrei, og beri annar hvor dálkurinn upphæð er salan ekki dæmd hér.
function ekkertAdRukka(sale) {
  return !sale.is_credit && Math.round(num(sale.samtals)) === 0 && Math.round(num(sale.upphaed_an_vsk)) === 0;
}

function buildPayload(sale, customer, opts) {
  const mode = (opts && opts.mode) || 'send'; // 'send' = SENT+afhent · 'draft' = aðeins drög í Payday
  const linur = Array.isArray(sale.linur) ? sale.linur : tryParseJson(sale.linur) || [];
  const today = new Date();
  const isoToday = today.toISOString().slice(0, 10);
  // Gjalddagi 7 dagar frá útgáfu; eindagi 3 dögum eftir gjalddaga (Agnar 2026-07-03).
  const due = new Date(today); due.setDate(due.getDate() + 7);
  const final = new Date(due); final.setDate(final.getDate() + 3);

  // sale.customer_kt / customer_nafn first (POS writes them); fall back to enriched customer row.
  const ktRaw = sale.customer_kt || (customer && customer.kennitala) || '';
  const name = sale.customer_nafn || (customer && customer.nafn) || '';
  const address = (customer && customer.heimilisfang) || '';
  const phone = (customer && customer.simi) || '';
  // „Vegna: <fyrirtæki – heimilisfang>" — staðurinn (starfsstöð) les-læsilega á
  // kröfunni svo kúnninn (og kerfið) sjái HVAÐA staður rekstrarfélags. Tenging á
  // réttan stað fer gegnum R-númer → sölu → fyrirtaeki_id (ekkert #id á kröfunni).
  const _site = (opts && opts.site) || null;
  // ÖRYGGI: sale.customer_id getur bent á vidskiptavinir-röð (ekki fyrirtaeki) og
  // PK-arnir skarast → fetchFyrirtaeki gæti skilað ÓTENGDU fyrirtæki. Notum staðinn
  // AÐEINS ef kennitala hans passar við kt sölunnar; annars nafn af sölunni.
  const _ktDigits = x => String(x || '').replace(/\D/g, '');
  const _siteOk = !!(_site && _ktDigits(_site.kennitala) && _ktDigits(_site.kennitala) === _ktDigits(ktRaw));
  // Greiðslufrestur úr skilmála staðarins (aðeins ef kt passar, sama vörn og _siteOk) eða félagsins; 10 dagar = óbreytt 7+3 hér að ofan.
  // Skilmáli félagsins gildir aðeins ef kt þess passar við söluna (customer getur verið fyrirtaeki-röð með PK-skörun, sbr. _siteOk).
  const _custOk = !!customer && (!_ktDigits(sale.customer_kt) || _ktDigits(customer.kennitala) === _ktDigits(sale.customer_kt));
  const _frDagar = greidslufrestDagar(_siteOk ? _site.greidsluskilmali : '', _custOk ? customer.greidsluskilmali : '');
  if (_frDagar !== 10) {
    due.setTime(today.getTime()); due.setDate(due.getDate() + _frDagar - 3);
    final.setTime(due.getTime()); final.setDate(final.getDate() + 3);
  }
  // Netfang getur verið margar tölvupóstföng aðskilin með kommu/semíkommu
  // (t.d. "reikningar@x.is, bokhald@x.is") — Payday hafnar því á kúnna-stofnun.
  // Bókhaldslegt netfang (reikning-/bokhald-/billing-) tekur forgang fram yfir
  // fyrsta netfangið. Vanti grunnfélagið netfang er netfang STAÐARINS notað —
  // en AÐEINS ef kennitala staðarins passar við söluna (_siteOk, sama vörn og
  // „Vegna:" hér að neðan — PK-skörun getur bent á ótengt fyrirtæki).
  // 30.12.2026: grunnfélagið situr eftir á sölunni þegar skipt er um kennitölu. Netfang þess gildir aðeins beri það sömu kennitölu og salan,
  // annars færi reikningurinn á fyrri viðskiptavin. Kennitala sem vantar öðrum megin breytir engu frá því sem var.
  const _saleKt = _ktDigits(sale.customer_kt), _custKt = _ktDigits(customer && customer.kennitala);
  const _custNetfangOk = !_saleKt || _saleKt === '9999999999' || !_custKt || _custKt === _saleKt;
  const email = pickBillingEmail((_custNetfangOk && customer && customer.netfang) || '')
             || (_siteOk ? pickBillingEmail(_site.netfang || '') : '');
  const _nrBit = (_siteOk && _site.stadur_nr != null && String(_site.stadur_nr).trim() !== '')
    ? ('nr. ' + String(_site.stadur_nr).trim()) : '';
  const _vegnaLabel = _siteOk
    ? [_site.nafn, _nrBit, _site.heimilisfang].filter(Boolean).join(' – ')
    : (sale.customer_nafn || '');
  const _vegna = _vegnaLabel ? ('Vegna: ' + _vegnaLabel) : '';
  // 2026-09-12 (Verkefnalisti c091f2ff): sölunótan bar innri bókhaldsmerki inn á Payday-kröfu kúnnans —
  // „Kt: … [Sótt …] Greiðsla: reikningur" (Sótt-slóð 121), líka „Payday #N PAID", „(leiðrétt …)", „Sótt ✓".
  // Reikningurinn (10) og Sótt-glugginn (121 extractSaleNote) klippa þau þegar; sama klipping hér. Nótan
  // sem var slegin í KÖRFU (t.d. „Beiðni nr: …") stendur á undan merkjunum og heldur sér. Mælt 12.09.:
  // 42 reikningar frá 01.06. báru merkin, 3 þeirra ósendir. Vörður: tools/audit-payday-lysing.cjs.
  /* hreinsaNotu:byrjun */
  const hreinsaNotu = (raw) => {
    let s = String(raw == null ? '' : raw).replace(/\r/g, '');
    const i = s.search(/\n\s*Kt:|\[Sótt|\nGreiðsla:|\nViðbót:|\nAfsláttur:|\nEkki afhent:|\n?\[20\d\d-\d\d-\d\d/);
    if (i >= 0) s = s.slice(0, i);
    return s
      .replace(/\bPayday\s*#?\s*\d+\s*(?:PAID|SENT|CREDIT|CANCELL?ED|DRAFT|greitt|ógreitt|kredit)?\.?/gi, '')
      .replace(/\((?:leiðrétt|leidrett)[^)]*\)\.?/gi, '')
      .replace(/\bSótt\s*✓/gi, '')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{2,}/g, '\n')
      .replace(/[ \t]{2,}/g, ' ')
      .trim();
  };
  /* hreinsaNotu:endir */
  const _notes = hreinsaNotu(sale.athugasemdir);
  // Viðbótarúttekt (488, 28.10.2026): kúnninn fær tvær kröfur með sömu skýrslu — stutt lína segir hvað seinni er. Aðeins númerið úr
  // krafa_note (innri texti) fer út, aldrei restin.
  const _vbM = /^Viðbótarúttekt við (R-\d+)/.exec(String(sale.krafa_note || ''));
  const _vbLina = _vbM ? ('Viðbót við ' + _vbM[1] + ' (ný tæki)') : '';
  // Afhending (sjálfgefið, 2026-08-13 — Center Hótel-lexían): rafræn krafa OG
  // póstafrit þegar hvort tveggja er hægt. Áður drap rafrænt póstafritið
  // (emailSend = !electronic && email) — rafræni reikningurinn „fór" en enginn
  // maður sá hann ef móttakandinn les ekki skeytamiðlarann sinn. Manneskja á
  // ALLTAF að fá PDF þegar netfang er til. Í 'draft' ham → ekkert afhent.
  // Rafrænt getur klikkað (kúnni tekur ekki við rafrænum) → handler reynir
  // aftur með pósti eingöngu svo reikningurinn lendi samt í Payday.
  const ssnDigits = digits(ktRaw);
  const realKt = ssnDigits.length === 10 && ssnDigits !== '9999999999';
  const electronic = mode === 'send' && realKt;
  const emailSend = mode === 'send' && !!email;
  return {
    invoiceDate: isoToday,
    dueDate: due.toISOString().slice(0, 10),
    finalDueDate: final.toISOString().slice(0, 10),
    customer: {
      ssn: digits(ktRaw),
      name,
      email,
      address,
      phone,
    },
    lines: (() => {
      // 22.10.2026 (verk 3dfd2867, Agnar 27.08: „font madness in some invoices made from úttektir"): Payday-letrið á
      // ekki U+2212 „−". Línan fellur þá í varaletur og stafabilin brenglast. Sannað á R-000644: eina brenglaða línan,
      // „Nýtt · Léttvatn 6 kg. AB Slökkvitæki · −15% afsl.", er eina línan sem ber „−"; hinar bera „·" og prentast rétt.
      // Sama orsök og ✎ í 4521c31. Skipt í venjulegt „-" HÉR, við landamærin, svo það nái líka ósendum sölum;
      // allir lesarar markersins (10, 142, 233, 430, afkost) taka [−-], svo ekkert annað breytist.
      const paydayTexti = (t) => String(t).replace(/\u2212/g, '-');
      const mapLine = (l, discPct) => ({
        description: paydayTexti(l.desc || l.nafn || l.lysing || l.text || l.description || 'Vara'),
        quantity: num(l.qty || l.fjoldi || l.quantity || 1),
        unitPriceExcludingVat: num(l.unit_price_ex_vat || l.verd_an_vsk || l.unit_price || l.price || 0),
        vatPercentage: num(l.vsk_pct || l.vsk_prosenta || l.vat || l.vatRate || 24),
        discountPercentage: discPct,
      });
      // 2026-08-19 (Slice 3): when the sale carries PER-LINE discounts
      // (linur[].discount_pct — the editor's Afsl.% column), bill each line at its
      // OWN %, so „15% á tækjalínunum, 0% á byrjunargjaldi" berst í bankakröfuna
      // NÁKVÆMLEGA eins og prentað er — í stað þess að jafna út í eina prósentu.
      const anyLinePct = linur.some(l => num(l.discount_pct) > 0);
      if (anyLinePct) {
        // Öryggisvörn: treystum per-line % AÐEINS ef það endurskapar geymt
        // upphaed_an_vsk. Ver gegn eldri „double-encoded" röðum þar sem verðið er
        // ÞEGAR lækkað OG discount_pct enn sett (t.d. R-000461) — þar myndi per-line
        // tvöfalda afsláttinn. Passar ekki → föllum í uniform-afleiðsluna að neðan.
        const perLineNet = linur.reduce((s, l) => s + num(l.qty || l.fjoldi || l.quantity || 1)
          * num(l.unit_price_ex_vat || l.verd_an_vsk || l.unit_price || l.price || 0)
          * (1 - Math.max(0, Math.min(100, num(l.discount_pct))) / 100), 0);
        const target = num(sale.upphaed_an_vsk);
        // 2026-08-19: treystum per-line % AÐEINS ef það endurskapar geymt upphaed_an_vsk.
        // Áður stytti `!(target > 0)` framhjá vörninni þegar target var 0/null/neikvætt —
        // en það er EINMITT þar sem tvíkóðun tvöfaldar afsláttinn: kreditnóta ber
        // neikvætt target og double-encoded eldri raðir bera 0/null. 100% afsláttur
        // stenst enn (perLineNet 0 === target 0). Passar ekki → uniform-afleiðslan að neðan.
        if (Math.abs(perLineNet - target) <= 2) {
          return linur.map(l => mapLine(l, Math.max(0, Math.min(100, num(l.discount_pct)))));
        }
      }
      // Enginn per-line afsláttur → afleiðum EINA prósentu úr line-verðum ex-VAT vs
      // solur.upphaed_an_vsk (final ex-VAT eftir afslátt). Handlar alla vistunar-
      // hætti: afslattur=0, ex-VAT afslattur, m.vsk afslattur (bakað í line-verð).
      // Baked per-line afslættir (verð þegar lækkað, discount_pct=0) lenda hér með
      // lineDiscountPct=0 og rukkast eins og prentað (afslátturinn er í verðinu).
      const lineTotalEx = linur.reduce((s, l) => s + num(l.qty || l.fjoldi || l.quantity || 1) * num(l.unit_price_ex_vat || l.verd_an_vsk || l.unit_price || l.price || 0), 0);
      const targetExVat = num(sale.upphaed_an_vsk);
      let lineDiscountPct = 0;
      if (lineTotalEx > 0 && targetExVat > 0 && targetExVat < lineTotalEx - 0.5) {
        lineDiscountPct = Math.max(0, Math.min(100, (1 - targetExVat / lineTotalEx) * 100));
      } else if (lineTotalEx > 0 && ekkertAdRukka(sale)) {
        lineDiscountPct = 100;   // 0 kr sala: aldrei fullt línuverð. Hliðið ofar (ekkert_ad_rukka) stöðvar hana; þetta er varnaglinn.
      }
      return linur.map(l => mapLine(l, lineDiscountPct));
    })(),
    currencyCode: 'ISK',
    // 'send' → SENT (Payday klárar + afhendir strax); 'draft' → DRAFT (aðeins drög
    // í Payday, þú sendir handvirkt þaðan).
    status: mode === 'draft' ? 'DRAFT' : 'SENT',
    reference: sale.num ? String(sale.num) : null,
    // Sölunótan (m.a. „Beiðni nr: …" sem beiðni-gate 264 skrifar fyrir Colas o.fl.)
    // fylgir á Payday-kröfuna svo kúnninn sjái sitt pöntunar-/beiðninúmer á
    // reikningnum eins og á kvittuninni (2026-07-13). Tómt → sleppt.
    description: [_vegna, _vbLina, _notes].filter(Boolean).join(' · ') || null,
    sendEmail: emailSend,
    createClaim: true,
    createElectronicInvoice: electronic,
  };
}

// ---- Supabase reads/writes --------------------------------------------------

async function fetchSale(id) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/solur?id=eq.${encodeURIComponent(id)}&select=*`, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
  });
  if (!r.ok) throw new Error('Supabase solur fetch ' + r.status);
  const rows = await r.json();
  return rows[0] || null;
}

// Tvítakavörn: finna aðra sölu á sömu kennitölu, með sömu samtölu og nákvæmlega
// sömu línur (jsonb er kanónískt raðað svo JSON.stringify ber saman byte-eins),
// sem er ÞEGAR farin í kröfu. Gengur fram hjá göngukúnna-kt (9999...) og
// kreditfærslum. Skilar fyrstu samsvörun eða null.
async function findBilledTwin(sale) {
  const kt = String(sale.customer_kt || '').trim();
  const ktDigits = kt.replace(/\D/g, '');
  if (!ktDigits || ktDigits === '9999999999') return null;
  const samtals = Number(sale.samtals);
  if (!Number.isFinite(samtals) || samtals === 0) return null;
  const url = `${SUPABASE_URL}/rest/v1/solur`
    + `?customer_kt=eq.${encodeURIComponent(kt)}`
    + `&samtals=eq.${encodeURIComponent(samtals)}`
    + `&id=neq.${encodeURIComponent(sale.id)}`
    + `&krafa_sent_at=not.is.null`
    + `&select=id,num,samtals,linur,krafa_sent_at,is_credit,status&limit=10`;
  try {
    const r = await fetch(url, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` } });
    if (!r.ok) return null;   // vörnin má aldrei fella löglega sendingu á netvillu
    const rows = await r.json();
    const mine = JSON.stringify(sale.linur || null);
    return rows.find(x => !x.is_credit && String(x.status || '') !== 'void' && JSON.stringify(x.linur || null) === mine) || null;
  } catch (_) { return null; }
}
async function fetchFyrirtaeki(id) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/fyrirtaeki?id=eq.${encodeURIComponent(id)}&select=id,nafn,kennitala,netfang,heimilisfang,payday_delivery,skyrsla_med_krofu,bokunarnumer,stadur_nr,greidsluskilmali`, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
  });
  if (!r.ok) return null;
  const rows = await r.json();
  return rows[0] || null;
}
async function fetchCustomerBase(id) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/customers_base?id=eq.${encodeURIComponent(id)}&select=id,nafn,kennitala,netfang,heimilisfang,simi,greidsluskilmali`, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
  });
  if (!r.ok) return null;
  const rows = await r.json();
  return rows[0] || null;
}
async function markSaleInvoiced(saleId, created) {
  const payloadId = created && (created.id || created.invoiceId || created.number) || null;
  const now = new Date().toISOString();
  // 2026-08-13 (Agnar): kröfusending LYFTIR stöðunni í 'final'. Áður sat salan
  // áfram sem 'drog' þótt hún væri rukkuð og greidd (6 slíkar, 264.302 kr) og
  // tekjuskýrslur sem sía á status='final' undirtöldu um þá upphæð. Sending er
  // frágangur — verkið er klárað um leið og krafan fer í banka.
  const body = { invoiced_at: now, krafa_sent_at: now, status: 'final', krafa_sendir_at: null };
  if (payloadId) body.dk_invoice_id = String(payloadId);
  // 21.09.2026 (úttekt): skilar { ok, villa } — áður var hráu fetch-loforði skilað og enginn las það.
  let villa = '';
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(`${SUPABASE_URL}/rest/v1/solur?id=eq.${encodeURIComponent(saleId)}`, {
        method: 'PATCH',
        headers: {
          apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`,
          'Content-Type': 'application/json', Prefer: 'return=representation',
        },
        body: JSON.stringify(body),
      });
      if (r.ok) {
        const rows = await r.json().catch(() => []);
        if (Array.isArray(rows) && rows.length) return { ok: true, villa: '' };
        villa = 'engin röð uppfærðist';
      } else villa = 'HTTP ' + r.status;
    } catch (e) { villa = String((e && e.message) || e).slice(0, 120); }
    await new Promise((res) => setTimeout(res, 400 * (i + 1)));
  }
  return { ok: false, villa };
}

// 21.09.2026 (úttekt): krafa varð til í Payday en salan merktist ekki send. Skráð svo (a) Agnar sjái það og
// (b) gáttin writebackBrast() geti stöðvað endursendingu sömu sölu. Engin kennitala í texta. Gleypir villur.
// 21.09.2026 (úttekt): frátekt sölu á meðan krafa er í sendingu — sjá athugasemd við kallið. Skilyrðin endurtaka
// gáttina (ekki þegar send) svo lestur→skrif-glugginn lokast: 0 raðir = einhver annar á hana eða hún er farin.
async function takaFra(saleId) {
  try {
    const utrunnid = new Date(Date.now() - 3 * 60 * 1000).toISOString();
    const r = await fetch(`${SUPABASE_URL}/rest/v1/solur?id=eq.${encodeURIComponent(saleId)}&dk_invoice_id=is.null&invoiced_at=is.null&or=(krafa_sendir_at.is.null,krafa_sendir_at.lt.${encodeURIComponent(utrunnid)})`, {
      method: 'PATCH',
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json', Prefer: 'return=representation' },
      body: JSON.stringify({ krafa_sendir_at: new Date().toISOString() }),
    });
    if (!r.ok) return { ok: false, villa: 'Gat ekki tekið söluna frá fyrir sendingu (HTTP ' + r.status + ') — ekkert var sent. Reyndu aftur.' };
    const rows = await r.json().catch(() => []);
    if (Array.isArray(rows) && rows.length) return { ok: true };
    return { ok: false, villa: 'Þessi krafa er þegar í sendingu (eða var send rétt í þessu) á annarri vél — ekkert var sent héðan. Endurhladdu listann.' };
  } catch (e) { return { ok: false, villa: 'Gat ekki tekið söluna frá fyrir sendingu (' + String((e && e.message) || e).slice(0, 100) + ') — ekkert var sent.' }; }
}
async function losaFratekt(saleId) {
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/solur?id=eq.${encodeURIComponent(saleId)}`, {
      method: 'PATCH',
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({ krafa_sendir_at: null }),
    });
  } catch (_) {}
}
async function skraWritebackBrast(sale, nr, villa) {
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/app_problems`, {
      method: 'POST',
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({
        source_app: 'slokkvitaeki', kind: 'payday_writeback_brast', severity: 'error',
        detail: ('Sala ' + ((sale && sale.num) || (sale && sale.id)) + ' — krafa varð til í Payday (nr. ' + nr + ') en salan merktist ekki send: ' + villa).slice(0, 500),
        page: 'payday-push', who: 'netlify:payday-push', fingerprint: 'payday_writeback_brast|' + (sale && sale.id),
      }),
    });
  } catch (_) {}
}
async function writebackBrast(saleId) {
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/app_problems?kind=eq.payday_writeback_brast&fingerprint=eq.${encodeURIComponent('payday_writeback_brast|' + saleId)}&or=(resolved.is.null,resolved.eq.false)&select=detail&limit=1`,
      { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` } });
    if (!r.ok) return null;
    const rows = await r.json();
    return (rows && rows[0]) || null;
  } catch (_) { return null; }
}

async function clearSaleInvoiced(saleId) {
  // Reverse markSaleInvoiced so a cancelled krafa can be re-created.
  return fetch(`${SUPABASE_URL}/rest/v1/solur?id=eq.${encodeURIComponent(saleId)}`, {
    method: 'PATCH',
    headers: {
      apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json', Prefer: 'return=minimal',
    },
    body: JSON.stringify({ invoiced_at: null, krafa_sent_at: null, dk_invoice_id: null }),
  });
}

// 2026-09-14 (Agnar): Payday-höfnun á rafrænum reikningi (XML) skráist í app_problems OG stofnar
// mál á Þjónustuborðinu (thjonustubeidni, merkt samthykki + spurning, á Agnar); 166 sýnir villuna strax í
// glugga. Áður fór hún AÐEINS í svar vafrans (smá-toast) og gleymdist (Plaza 31.08.).
// „Customer does not accept electronic invoices" er vænt (kúnni utan skeytamiðlunar) → 'warn';
// allar aðrar XML-hafnanir eru óvæntar → 'error'. Eitt mál per sölu (tagg payday-xml-sala:<id>;
// endurtekin tilraun stofnar ekki annað). Skráningin fellir ALDREI kröfusendinguna: villur
// gleyptar, bæði skrif samhliða undir sameiginlegu 3 s þaki. Engin kt (netvörður: aldrei
// persónu-kt í log) — kt-líkar tölur hreinsaðar úr öllum texta. Skilar id málsins, eða null.
// Agnar 02.12.2026: „Payday hafnaði aðeins XML,,, vill þetta ekki lengur á borðið hjá mér.“
// „Bara XML“ = Payday sagði „does not accept electronic invoices“ OG reikningurinn varð samt til og fór
// út (í pósti eða sem krafa í netbanka), ekki sem drög. Þá skráist höfnunin aðeins í app_problems; ekkert
// mál á Þjónustuborðið. Aðrar XML-villur, drög og „enginn reikningur“ fara á borðið eins og áður.
// Sama regla stendur í odin_reglur #10 (heimild sjalfur).
function erBaraXmlHofnun(villa, auka) {
  return !!(auka && auka.created && !auka.drog && /does not accept electronic invoices/i.test(String(villa || '')));
}

async function skraXmlHofnun(event, sale, paydayVilla, nidurstada, auka) {
  const fela_kt = s => String(s || '').replace(/(?<!\d)\d{6}[-\s_]?\d{4}(?!\d)/g, '[kt]');
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 3000);
  const hdr = { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' };
  const h = (event && event.headers) || {};
  const villa = String(paydayVilla || '').slice(0, 500);
  const vegna = [sale && sale.num, sale && sale.customer_nafn].filter(Boolean).join(' · ');
  const created = (auka && auka.created) || null;
  const nr = (created && (created.number || created.invoiceNumber)) || null;
  const paydayUrl = created && created.id ? 'https://app.payday.is/is/invoice/' + encodeURIComponent(created.id) + '/' : null;
  const upphaed = Number(sale && sale.samtals);
  const kr = Number.isFinite(upphaed) && upphaed ? String(Math.round(upphaed)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' kr' : '';
  const merki = 'payday-xml-sala:' + (sale && sale.id);
  // 2026-09-15 (Agnar): XML-höfnun þarf ALLTAF svar eða handtak frá Agnari — netfang sem vantar, XML handvirkt úr
  // Payday eða ákvörðun um að loka. Málið fer því undir „Þarf svar frá þér" í Samþykkja-hamnum (368aa, merkið spurning)
  // og samantektin segir hvað vantar. Án merkisins lenti #1057 (R-000929) undir „Tilbúið — bara samþykkja".
  const tilAgnars = 'Þarf frá þér: ' + (!created
    ? 'Payday hafnaði XML og endurtilraun án XML mistókst — salan er ekki merkt send; athugaðu í Payday hvort reikningur varð til.'
    : auka && auka.drog
      ? 'Payday tók ekki við XML — drögin eru án XML og ekkert fór út; veldu XML handvirkt eða póst þegar þú sendir þau úr Payday.'
      : auka && auka.postur
        ? 'Payday tók ekki við XML — pósturinn fór; sendu XML handvirkt ef viðskiptavinurinn þarf rafrænt, annars lokaðu.'
        : 'Vantar netfang á ' + ((sale && sale.customer_nafn) || 'viðskiptavininn') + ' — XML er hafnað, svo reikningurinn fór aðeins sem krafa í banka.');

  const skraVillu = async () => {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/app_problems`, {
      method: 'POST',
      signal: ctl.signal,
      headers: { ...hdr, Prefer: 'return=minimal' },
      body: JSON.stringify({
        source_app: 'slokkvitaeki',
        kind: 'payday_xml_hafnad',
        severity: /does not accept/i.test(villa) ? 'warn' : 'error',
        detail: fela_kt(vegna + ' — Payday hafnaði rafrænum reikningi (XML); ' + nidurstada + ' Payday: ' + villa).slice(0, 1500),
        page: 'payday-push',
        who: 'netlify:payday-push',
        ua: String(h['user-agent'] || h['User-Agent'] || '').slice(0, 300) || null,
        fingerprint: 'payday_xml_hafnad|' + (sale && sale.id),
      }),
    });
    if (!r.ok) throw new Error('app_problems HTTP ' + r.status);
  };

  const stofnaMal = async () => {
    const leit = `${SUPABASE_URL}/rest/v1/thjonustubeidni?deleted_at=is.null&tags=cs.${encodeURIComponent(JSON.stringify([merki]))}&select=id&limit=1`;
    const q = await fetch(leit, { headers: hdr, signal: ctl.signal });
    if (q.ok) {
      const til = await q.json();
      if (Array.isArray(til) && til.length) return til[0].id;   // eitt mál per sölu
    }
    const r = await fetch(`${SUPABASE_URL}/rest/v1/thjonustubeidni`, {
      method: 'POST',
      signal: ctl.signal,
      headers: { ...hdr, Prefer: 'return=representation' },
      body: JSON.stringify({
        title: fela_kt((nr ? 'Payday ' + nr : ((sale && sale.num) || 'Payday')) + ' · ' + ((sale && sale.customer_nafn) || '?')
          + (kr ? ' · ' + kr : '') + (created ? ' — XML hafnað' : ' — XML hafnað, enginn reikningur')).slice(0, 200),
        summary: fela_kt(tilAgnars).slice(0, 300),
        // Payday-tengillinn fer ÓHREINSAÐUR aftast: auðkenni reikningsins (uuid) getur innihaldið
        // talnarunu sem kt-hreinsunin myndi skemma (sást í app_problems 14.09.: „2c[kt]-49ef-…").
        notes: fela_kt([
          [nr ? 'Payday nr. ' + nr : null, sale && sale.num, kr || null].filter(Boolean).join(' · '),
          'Payday hafnaði rafrænum reikningi (XML): ' + nidurstada,
          'Villa frá Payday: ' + villa,
          'Tillaga: taki viðskiptavinurinn við rafrænum reikningum — sendu XML handvirkt úr Payday. Segi Payday að hann taki ekki við rafrænum: sjáðu hér fyrir ofan hvort pósturinn fór. Fór hann, lokaðu málinu. Fór hann ekki, þarf að skrá netfang og senda reikninginn aftur í pósti.',
          'Stofnað sjálfkrafa af payday-push ' + new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC.',
        ].join('\n')).slice(0, 3800)
          + '\n' + (paydayUrl ? 'Payday: ' + paydayUrl : 'Payday: enginn reikningur staðfestur — athugaðu reikningalistann í Payday.'),
        fyrirtaeki_id: (auka && auka.fyrirtaeki_id) || null,
        customer_base_id: (sale && sale.customer_base_id) || null,
        customer_nafn: (sale && sale.customer_nafn) || null,
        source: 'claude',
        created_by: 'payday-push',
        assigned_to: 'Agnar',
        type: 'annad',
        status: 'nytt',
        priority: 'venjulegur',
        important: true,
        tags: ['samthykki', 'spurning', 'payday-xml', merki].concat(nr ? ['payday:' + nr] : []),
      }),
    });
    if (!r.ok) throw new Error('thjonustubeidni HTTP ' + r.status);
    const rows = await r.json();
    return (Array.isArray(rows) && rows[0] && rows[0].id) || null;
  };

  try {
    const [v, m] = await Promise.allSettled([skraVillu(), erBaraXmlHofnun(villa, auka) ? Promise.resolve(null) : stofnaMal()]);
    if (v.status === 'rejected') console.error('[payday-push] XML-höfnun náðist ekki í app_problems:', String((v.reason && v.reason.message) || v.reason));
    if (m.status === 'rejected') console.error('[payday-push] mál á Þjónustuborði náðist ekki:', String((m.reason && m.reason.message) || m.reason));
    return m.status === 'fulfilled' ? m.value : null;
  } catch (e) {
    console.error('[payday-push] XML-skráning brást:', String((e && e.message) || e));
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// ---- Payday auth + create --------------------------------------------------

async function getAccessToken() {
  const cached = await readCachedToken();
  if (cached && cached.access_token && cached.exp_ts && cached.exp_ts > Date.now() + 30_000) {
    return cached.access_token;
  }
  const tokenUrl = API_BASE + TOKEN_PATH;
  const r = await fetch(tokenUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json', Accept: 'application/json',
      'Api-Version': API_VERSION,
    },
    body: JSON.stringify({ clientId: CLIENT_ID, clientSecret: CLIENT_SECRET }),
  });
  if (!r.ok) {
    const txt = (await r.text()).slice(0, 300);
    throw new Error(`Payday token ${r.status}: ${txt}`);
  }
  const tok = await r.json();
  const access = tok.accessToken || tok.access_token || tok.token;
  if (!access) throw new Error('Payday token vantar í svar');
  const expSec = Number(tok.expiresIn || tok.expires_in || 86400);
  const exp_ts = Date.now() + (expSec * 1000) - 60_000;
  await writeCachedToken({ access_token: access, exp_ts }).catch(()=>{});
  return access;
}

async function findOrCreateCustomer(token, custObj) {
  if (!custObj || !custObj.ssn) throw new Error('Customer ssn vantar í payload — get ekki stofnað kúnna í Payday');
  const out = { lookup: null, created: null, customerId: null };
  const targetSsn = String(custObj.ssn).replace(/\D/g, '');
  // Try lookup by ssn first — NB Payday's ?ssn= filter virkar EKKI sem útilokari
  // (skilar öllum kúnnum); þess vegna FILTRUM við niðurstöðurnar handvirkt eftir.
  const lookupUrl = API_BASE + '/customers?ssn=' + encodeURIComponent(custObj.ssn);
  const lookup = await fetch(lookupUrl, {
    headers: {
      Authorization: `Bearer ${token}`, Accept: 'application/json',
      'Api-Version': API_VERSION,
    },
  });
  const lookupTxt = await lookup.text();
  try { out.lookup = JSON.parse(lookupTxt); } catch(_) { out.lookup = { raw: lookupTxt }; }
  if (lookup.ok) {
    const items = Array.isArray(out.lookup) ? out.lookup : (out.lookup.data || out.lookup.items || out.lookup.customers || []);
    // CRITICAL: filter items by actual ssn match (Payday hunsar ?ssn= filter)
    const matched = items.filter(it => {
      const iSsn = String(it.ssn || it.SSN || it.ssNumber || '').replace(/\D/g, '');
      return iSsn === targetSsn;
    });
    if (matched.length) {
      const it = matched[0];
      out.customerId = it.id || it.customerId || it.ID || it.uuid || null;
      if (out.customerId) {
        // Netfangið í OKKAR skrá er sannleikurinn: Payday notar netfangið á
        // SÍNUM kúnna fyrir sendEmail, svo ef það er gamalt/tómt fer PDF-inn
        // á rangan stað þótt skráin okkar sé rétt. Best-effort samstilling —
        // má aldrei fella sendinguna sjálfa.
        const ourEmail = String(custObj.email || '').trim();
        const theirEmail = String(it.email || '').trim();
        if (ourEmail && ourEmail.toLowerCase() !== theirEmail.toLowerCase()) {
          try {
            const up = await fetch(API_BASE + '/customers/' + encodeURIComponent(out.customerId), {
              method: 'PUT',
              headers: {
                'Content-Type': 'application/json', Accept: 'application/json',
                Authorization: `Bearer ${token}`, 'Api-Version': API_VERSION,
              },
              body: JSON.stringify({
                name: custObj.name || it.name,
                ssn: custObj.ssn,
                email: ourEmail,
                address: custObj.address || undefined,
                phone: custObj.phone || undefined,
              }),
            });
            out.email_synced = up.ok ? ((theirEmail || '(tómt)') + ' → ' + ourEmail) : ('mistókst (HTTP ' + up.status + ')');
          } catch (e) { out.email_synced = 'mistókst: ' + String(e.message || e); }
        }
        return out;
      }
    }
  }
  // Engin match í lookup → stofna nýjan
  const createR = await fetch(API_BASE + '/customers', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json', Accept: 'application/json',
      Authorization: `Bearer ${token}`, 'Api-Version': API_VERSION,
    },
    body: JSON.stringify({
      name: custObj.name,
      ssn: custObj.ssn,
      email: custObj.email || undefined,
      address: custObj.address || undefined,
      phone: custObj.phone || undefined,
    }),
  });
  const txt = await createR.text();
  try { out.created = JSON.parse(txt); } catch(_) { out.created = { raw: txt }; }
  if (!createR.ok) throw new Error(`Payday customer create ${createR.status}: ${txt.slice(0,500)}`);
  const d = out.created;
  out.customerId = d.id || d.customerId || d.ID || d.uuid || (d.customer && (d.customer.id || d.customer.customerId)) || (d.data && (d.data.id || d.data.customerId)) || null;
  if (!out.customerId) throw new Error('Payday customer id vantar í svar: ' + txt.slice(0, 300));
  // SAFETY: verify the created customer has the right ssn (catch bug-like Agnar-leak)
  const createdSsn = String(d.ssn || d.SSN || '').replace(/\D/g, '');
  if (createdSsn && createdSsn !== targetSsn) {
    throw new Error('Payday skilaði kúnna með RANGA kennitölu (' + createdSsn + ' vs ' + targetSsn + ')');
  }
  return out;
}

async function cancelInvoice(token, invoiceId) {
  // Payday cancels a SENT invoice via PUT /invoices/:id (verified against the
  // official API collection), NOT DELETE/PATCH. Two steps:
  //   1. Cancel the bank claim:  { status:'SENT', claimCancelledDate }
  //   2. Cancel the invoice:     { status:'CANCELLED', cancelledDate }
  // Step 1 is best-effort (an invoice with no claim still cancels in step 2).
  const today = new Date().toISOString().slice(0, 10);
  const put = async (bodyObj) => {
    const r = await fetch(API_BASE + '/invoices/' + encodeURIComponent(invoiceId), {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json', Accept: 'application/json',
        Authorization: `Bearer ${token}`, 'Api-Version': API_VERSION,
      },
      body: JSON.stringify(bodyObj),
    });
    const txt = await r.text();
    let data; try { data = JSON.parse(txt); } catch (_) { data = { raw: txt }; }
    return { ok: r.ok, status: r.status, data, txt };
  };
  const steps = [];
  // 1. Cancel the claim in the customer's bank (keeps the invoice SENT).
  const claim = await put({ status: 'SENT', claimCancelledDate: today });
  steps.push({ step: 'cancel-claim', status: claim.status, ok: claim.ok });
  // 2. Cancel the invoice itself.
  const inv = await put({ status: 'CANCELLED', cancelledDate: today });
  steps.push({ step: 'cancel-invoice', status: inv.status, ok: inv.ok });
  if (!inv.ok) {
    throw new Error('Payday cancel-invoice mistókst (' + inv.status + '): ' +
      inv.txt.slice(0, 300) + ' — skref: ' + JSON.stringify(steps));
  }
  return { method: 'PUT', steps, data: inv.data };
}

// Reikningur í Payday sem ber R-númer sölunnar (reference), dagsettur eftir að salan varð til; ógiltur og kredit telst ekki.
// Miðað er við stofnun sölunnar, ekki síðustu tilraun: tilraun sem nær ekki í Payday endurnýjar frátektina og glugginn færðist þá fram hjá reikningnum.
// Mælt 24.12.2026: allir 221 reikningar frá október bera R-númerið. Kastar náist listinn ekki heill: „fannst ekki" má aldrei þýða „náði ekki að gá".
async function finnaIPayday(token, sale) {
  if (!sale.num) throw new Error('Salan ber ekkert númer, svo ekki er hægt að gá í Payday hvort krafan sé þegar til');
  const fra = new Date(Math.min(Date.parse(sale.created_at || '') || Date.now(), Date.parse(sale.krafa_sendir_at || '') || Date.now()));
  fra.setUTCDate(fra.getUTCDate() - 2);
  for (let page = 1; page <= 20; page++) {
    const r = await fetch(API_BASE + INVOICES_PATH + '?' + new URLSearchParams({ perpage: '100', page: String(page), dateFrom: fra.toISOString().slice(0, 10) }), {
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}`, 'Api-Version': API_VERSION },
    });
    const d = r.ok ? await r.json().catch(() => null) : null;
    const listi = Array.isArray(d) ? d : d && (d.data || d.items || d.invoices);
    if (!Array.isArray(listi)) throw new Error('Náði ekki að gá í Payday hvort krafan sé þegar til (' + r.status + '). Ekkert var sent. Reyndu aftur eftir 3 mínútur');
    const til = listi.find((x) => x && String(x.reference || '').trim() === String(sale.num) && !/^(cancel|credit)/i.test(String(x.status || '')));
    if (til) return til;
    if (listi.length < 100) return null;
  }
  throw new Error('Náði ekki að fara yfir allan reikningalistann í Payday. Ekkert var sent');
}

// Fannst reikningurinn í Payday en er ekki það sem beðið var um núna? Drög hafa ekki farið til kúnnans, og sölu getur hafa verið breytt á milli tilrauna.
function annadIPayday(til, sale, mode) {
  const nr = til.number || til.invoiceNumber || til.id;
  if (mode !== 'draft' && /^draft/i.test(String(til.status || ''))) return { gate: 'drog_i_payday', payday_created: true, created: til,
    error: 'Aðeins DRÖG að þessari kröfu eru í Payday (nr. ' + nr + '), frá fyrri tilraun. Ekkert fór til viðskiptavinarins. Sendu drögin úr Payday.' };
  if (til.amountIncludingVat != null && Math.abs(num(til.amountIncludingVat) - num(sale.samtals)) > 2) return { gate: 'onnur_upphaed', payday_created: true, created: til,
    error: 'Krafan fór þegar í Payday (nr. ' + nr + ') en á annarri upphæð: ' + Math.round(num(til.amountIncludingVat)) + ' kr, salan er nú ' + Math.round(num(sale.samtals)) + ' kr. Ekkert nýtt var sent. Sé nýja upphæðin rétt: endurhladdu Kröfu yfirlit, ýttu á Afturkalla á þessari sölu og sendu aftur.' };
  return null;
}

async function createInvoice(token, payload, attachment) {
  // ovist = svarið segir ekki hvort reikningurinn varð til: tengingin slitnaði, 408 eða 5xx. Önnur 4xx er skýr höfnun.
  const ovissVilla = (texti) => Object.assign(new Error(texti), { ovist: true });
  let r, txt;
  try {
    if (attachment && attachment.bytes) {
      // Multipart: Payday "Create invoice with attachment" — field `data` holds
      // the invoice JSON, `attachment1` the PDF. fetch sets the multipart
      // Content-Type + boundary itself (do NOT set it manually).
      const fd = new FormData();
      fd.append('data', JSON.stringify(payload));
      fd.append('attachment1', new Blob([attachment.bytes], { type: 'application/pdf' }), attachment.name || 'skyrsla.pdf');
      r = await fetch(API_BASE + INVOICES_PATH, {
        method: 'POST',
        headers: { Accept: 'application/json', Authorization: `Bearer ${token}`, 'Api-Version': API_VERSION },
        body: fd,
      });
    } else {
      r = await fetch(API_BASE + INVOICES_PATH, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json', Accept: 'application/json',
          Authorization: `Bearer ${token}`, 'Api-Version': API_VERSION,
        },
        body: JSON.stringify(payload),
      });
    }
    txt = await r.text();
  } catch (e) { throw ovissVilla('tengingin slitnaði: ' + String((e && e.message) || e)); }
  let data; try { data = JSON.parse(txt); } catch(_) { data = { raw: txt }; }
  const villa = `Payday invoice ${r.status}: ${txt.slice(0,500)}`;
  if (r.status >= 500 || r.status === 408) throw ovissVilla(villa);
  if (!r.ok) throw new Error(villa);
  return data;
}

// ── Report (úttektarskýrsla) PDF lookup + download ───────────────────────────
// Kallari HEFUR staðfest að sale.source sé 'uttekt' eða 'vinnublad' (öryggishlið). Valið (17.11.2026):
//   1. AppSettings.company_attachments[customer_id] — kind='skyrsla', valið af _skyrsla-solu.cjs (sölunni ræður)
//   2. customer_documents.storage_path (skjalaröð ársins) ef staðurinn á ekkert skýrsluviðhengi
// Slóð frá vafranum (report_storage_path) er EKKI lengur notuð fyrir úttektarsölur. Allt í `samningar`-fötunni.
// 17.11.2026: skýrsluval fyrir úttektar-/vinnublaðssölu — EIN heimild (_skyrsla-solu.cjs velja + bera). Viðhengi staðarins
// fyrst (skýrsla á kt sölunnar/staðarins, ekki leyst af hólmi, ár sölunnar, nýjust); annars skjalaröð ársins (customer_documents).
// Skilar { sk, r }: sk = valin skýrsla (name/path eða storage_path), r = dómurinn { stemmir, stodvar, misraemi, lysing }.
async function skyrslaFyrirSolu(sale, site, base, vidbot) {
  const year = String(sale.uttektar_ar || new Date(sale.created_at).getFullYear());   // uttektar_ar: leiðrétting (skoðunarárið)
  const coId = sale.customer_id;
  let sk = null;
  const semSkjal = (d) => ({ name: d.notes || '', storage_path: d.storage_path, year: String(d.year || year), doc_date: d.doc_date || null, uppruni: 'skjal' });
  // Skýrsla sem dómurinn stöðvar (gamalt nafn og kt, eða eldri en viðbótin) víkur fyrir annarri skýrslu ársins sem stemmir (24.12.2026).
  const faerAdFylgja = (d) => { const r = SS.bera(sale, semSkjal(d), { site, base, vidbot: !!vidbot }); return !r.stodvar && !r.misraemi.some((m) => m.svid === 'vidbot'); };
  if (coId) {
    // Óháð rýni 17.11.2026 (galli 1): skjalaröð ársins er sótt FYRIR valið — hún er varaleiðin þegar nýjasta viðhengi
    // ársins er Drive-tengill (ekki sækjanlegt), og skýrsla ársins gengur alltaf fyrir skýrslu annars árs.
    const [settings, cd] = await Promise.all([fetchAppSettings(), fetchReportDoc(sale, year, faerAdFylgja)]);
    const list = settings && settings.company_attachments && settings.company_attachments[String(coId)];
    const skjal = (cd && cd.storage_path) ? semSkjal(cd) : null;
    sk = SS.velja(sale, Array.isArray(list) ? list : [], site, skjal);
  }
  const facts = (sk && coId) ? await fetchReportFacts(coId, year) : null;
  return { sk, r: SS.bera(sale, sk, { site, base, facts, vidbot: !!vidbot }) };
}
// Leiðrétting á sendum reikningi? Merkið er krafa_note „Leiðrétting á R-…" (517 leidrettirNum) — nótan er ritanleg í
// Kröfu yfirliti, svo „Breyta úttektarreikningi" (369) geymir tenginguna líka í krofu_verkferli (gogn.ny_sala_id).
// Skilar dómi 517 { num, orig_id, kreditfaert, stodvar, ar, texti } eða null. Lestrarvilla á leiðréttingu → stöðvar.
async function leidrettingSolu(sale) {
  const lesa = async (q) => {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${q}`, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    return Array.isArray(j) ? j : [];
  };
  let num = RS.leidrettirNum(sale), origId = null;
  if (!sale.is_credit) {
    try {
      const v = (await lesa(`krofu_verkferli?gogn->>ny_sala_id=eq.${encodeURIComponent(sale.id)}&select=solur_id,gogn&limit=1`))[0];
      if (v && v.solur_id) { origId = v.solur_id; num = (v.gogn && v.gogn.upphaflegt && v.gogn.upphaflegt.num) || num; }
    } catch (_) { /* tengingin er aukavörn — nótan stendur áfram */ }
  }
  if (!num) return null;
  try {
    const cols = 'id,num,samtals,customer_id,customer_kt,created_at,is_credit,dk_invoice_id,paid_at';
    const kand = await lesa(origId ? `solur?id=eq.${encodeURIComponent(origId)}&select=${cols}` : `solur?num=eq.${encodeURIComponent(num)}&select=${cols}`);
    const orig = origId ? (kand[0] || null) : RS.upprunaleg(sale, num, kand);
    if (orig) num = String(orig.num || num);
    const kn = orig ? await lesa(`solur?is_credit=eq.true&or=(credit_of.eq.${encodeURIComponent(orig.id)},kredit_a.eq.${encodeURIComponent(num)})&select=num,credit_of,kredit_a,status,is_credit,samtals`) : [];
    // Gamla krafan: kredit hjá okkur fellir hana ekki í Payday — spegillinn þarf að segja CANCELLED (517).
    let stada = null;
    if (orig && orig.dk_invoice_id && !orig.paid_at) {
      const pd = (await lesa(`payday_invoices_slokk?payday_id=eq.${encodeURIComponent(orig.dk_invoice_id)}&select=status&limit=1`))[0];
      stada = (pd && pd.status) || null;
    }
    return RS.leidrettingDomur(num, orig, kn, stada);
  } catch (e) {
    return Object.assign(RS.leidrettingDomur(num, null, []), { texti: 'Ekki náðist að staðfesta að ' + num + ' sé kreditfærður og krafan felld niður (' + String((e && e.message) || e).slice(0, 80) + '). Ekkert var sent — reyndu aftur.' });
  }
}

// Er salan viðbótarreikningur (488)? krafa_note, eða númerið skráð í app_settings vidbot_uttekt.<staður>.sala_nums
// (krafa_note er ritanlegt í Kröfu yfirliti). Brestur hér fellir aldrei venjulega sendingu.
async function erVidbotSala(sale) {
  if (/^Viðbótarúttekt við /.test(String(sale.krafa_note || ''))) return true;
  if (sale.source !== 'uttekt' || !sale.customer_id) return false;
  try {
    const st = await fetchAppSettings();
    const lst = st && st.vidbot_uttekt && st.vidbot_uttekt[String(sale.customer_id)] && st.vidbot_uttekt[String(sale.customer_id)].sala_nums;
    return Array.isArray(lst) && lst.map(String).indexOf(String(sale.num)) >= 0;
  } catch (_) { return false; }
}
// Tölur skýrslunnar (patch 270 _rfSync skrifar þær þegar skýrslan er vistuð) — notaðar til að bera tækjafjölda saman.
async function fetchReportFacts(coId, year) {
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/arsskodun_report_facts?fyrirtaeki_id=eq.${encodeURIComponent(coId)}&report_year=eq.${encodeURIComponent(year)}&select=total_devices,report_year,parsed_at&limit=1`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
    });
    if (!r.ok) return null;
    const rows = await r.json();
    return (Array.isArray(rows) && rows[0]) || null;
  } catch (_) { return null; }
}

// Varaleið brunakerfis og slökkvikerfis: skýrsla SAMA staðar og árs. Leiðrétting ber ár gömlu sölunnar (uttektar_ar); sé engin skýrsla
// merkt því ári er ár nýju sölunnar reynt, svo leiðrétting yfir áramót fari ekki skýrslulaus (óháð rýni 24.12.2026). 166 gerir eins.
// Nýja árið er AÐEINS reynt þegar lesturinn tókst og ekkert skjal er til fyrir gamla árið, líka ekki á Drive: annars færi röng skýrsla með.
// Bregðist lesturinn er kastað villu: kallarinn segir þá „skýrslu-sókn brást“, ekki „engin skýrsla fannst“.
async function kerfisskyrslaArsins(sale, teg) {
  const nytt = String(new Date(sale.created_at).getFullYear()), gamalt = String(sale.uttektar_ar || nytt);
  for (const ar of gamalt === nytt ? [nytt] : [gamalt, nytt]) {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/customer_documents?fyrirtaeki_id=eq.${encodeURIComponent(sale.customer_id)}&doc_type=eq.${teg}&year=eq.${encodeURIComponent(ar)}&or=(is_duplicate.is.null,is_duplicate.eq.false)&select=id,storage_path,drive_file_id,year,doc_date,skodun_ar_man,created_at&order=id`, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` } });
    if (!r.ok) throw new Error('skýrslur ' + ar + ' HTTP ' + r.status);
    const l = await r.json();
    if (!Array.isArray(l)) throw new Error('skýrslur ' + ar + ' óvænt svar');
    const d = await veljaSkyrslu(sale, l.filter((x) => x.storage_path));
    if (d) return { storage_path: d.storage_path, ar };
    if (l.some((x) => x.drive_file_id)) return null;
  }
  return null;
}
// Slökkvikerfisreikningur (source 'slokkvikerfi', 386): skýrslan sem skoðunin sjálf vísar á —
// slokkvikerfi_skodanir.sala_id = sölunni → doc_id → customer_documents (doc_type 'slokkvikerfi').
// Varaleið: slökkvikerfisskýrsla SAMA staðar og árs. Engin slóð frá vafranum, engin fyrirtækjaviðhengi
// (þar eru slökkvitækjaskýrslur). Kallari hefur staðfest sale.source==='slokkvikerfi'.
async function findSlokkvikerfiPdf(sale) {
  const h = { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` };
  const sok = async url => { const r = await fetch(url, { headers: h }); if (!r.ok) return []; const j = await r.json().catch(() => []); return Array.isArray(j) ? j : []; };
  let path = null, ar = String(sale.uttektar_ar || new Date(sale.created_at).getFullYear());   // uttektar_ar: leiðrétting (skoðunarárið), eins og 166
  const sk = await sok(`${SUPABASE_URL}/rest/v1/slokkvikerfi_skodanir?sala_id=eq.${encodeURIComponent(sale.id)}&select=doc_id&limit=1`);
  const docId = sk[0] && sk[0].doc_id;
  if (docId != null) {
    const d = await sok(`${SUPABASE_URL}/rest/v1/customer_documents?id=eq.${encodeURIComponent(docId)}&doc_type=eq.slokkvikerfi&storage_path=not.is.null&select=storage_path&limit=1`);
    if (d[0] && d[0].storage_path) path = d[0].storage_path;
  }
  if (!path && sale.customer_id) {
    const d = await kerfisskyrslaArsins(sale, 'slokkvikerfi');
    if (d) { path = d.storage_path; ar = d.ar; }
  }
  if (!path) return null;
  const skjal = await downloadReport(path);
  // geymsluheitið (2026_2_1791207520678.pdf) segir viðtakandanum ekkert
  skjal.name = 'Slokkvikerfisskyrsla-' + ar + '.pdf';
  return skjal;
}

// Sala úr vinnuformi þjónustukerfis (546: úðakerfi 539, stigleiðsla 543, næsta kerfi) — 03.12.2026.
// Skilyrðin ÖLL: source er kóði VIRKS kerfis í töflunni `kerfi`, er ekki ein af eldri leiðunum (þær eiga sín föll) né búðarsala,
// og krafa_note ber lykilinn „[kóði:tímabil]" sem 546 skrifar. Skilar { kodi, k, heiti } eða null. Nýtt kerfi = röð í `kerfi`, engin kóðabreyting.
// Þekktu kerfin tvö (KERFIS_SKRAARNOFN) teljast kerfissala þótt lykillinn hafi verið strokaður úr nótunni (k = '') — sama regla og
// skjárinn notar (166 erKerfisSala), svo Kröfu yfirlit og sendingin segja það sama; þá fylgir aðeins EINA skýrsla kerfisins það ár.
const EKKI_KERFISSALA = new Set(['', 'uttekt', 'vinnublad', 'slokkvikerfi', 'brunakerfi', 'pos', 'sala', 'bud', 'sott']);
const KERFIS_SKRAARNOFN = { vatnsudakerfi: 'Vatnsudakerfisskyrsla', stigleidsla: 'Stigleidsluskyrsla', neydarlysing: 'Neydarlysingarskyrsla' };
async function kerfisSala(sale) {
  const src = String((sale && sale.source) || '').toLowerCase();
  if (!/^[a-z0-9_]{2,40}$/.test(src) || EKKI_KERFISSALA.has(src)) return null;
  const m = /\[([a-z0-9_]+):([^\]]{1,40})\]/i.exec(String(sale.krafa_note || ''));
  const lyk = (m && m[1].toLowerCase() === src) ? m[2].trim() : '';
  if (!lyk && !KERFIS_SKRAARNOFN[src]) return null;
  const r = await fetch(`${SUPABASE_URL}/rest/v1/kerfi?kodi=eq.${encodeURIComponent(src)}&virkt=is.true&select=kodi,heiti&limit=1`, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` } });
  if (!r.ok) return null;
  const j = await r.json().catch(() => []);
  if (!Array.isArray(j) || !j[0]) return null;
  return { kodi: src, k: lyk, heiti: String(j[0].heiti || src) };
}
// Skýrslan: customer_documents SAMA staðar með doc_type = kóði kerfisins og skyrsla_vidbot.k = tímabil sölunnar. Varaleið aðeins þegar
// kerfið á EINA skýrslu það ár og hún ber engan lykil — sama val og Kröfu yfirlit sýnir (166 resolveSkyrsla), svo skjárinn og sendingin
// segja það sama. Engin fyrirtækjaviðhengi (þar eru slökkvitækjaskýrslur) og engin slóð frá vafranum. Kallari hefur staðfest kerfisSala().
async function findKerfisPdf(sale, ks) {
  if (!sale.customer_id || !ks || !ks.kodi) return null;
  const h = { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` };
  const r = await fetch(`${SUPABASE_URL}/rest/v1/customer_documents?fyrirtaeki_id=eq.${encodeURIComponent(sale.customer_id)}&doc_type=eq.${encodeURIComponent(ks.kodi)}&storage_path=not.is.null&select=id,storage_path,year,k:skyrsla_vidbot->>k&order=id.desc&limit=100`, { headers: h });
  if (!r.ok) throw new Error('customer_documents ' + r.status);
  const d = await r.json().catch(() => []);
  if (!Array.isArray(d) || !d.length) return null;
  const year = String(new Date(sale.created_at).getFullYear());
  const sama = d.filter(x => String(x.year || '') === year);
  const hitt = (ks.k && d.find(x => String(x.k || '') === ks.k)) || (sama.length === 1 && (!ks.k || !sama[0].k) ? sama[0] : null);
  if (!hitt || !hitt.storage_path) return null;
  let skjal;
  try { skjal = await downloadReport(hitt.storage_path); }
  catch (e) { const v = new Error(String((e && e.message) || e)); v.nidurhal = true; throw v; }
  // geymsluheitið (2026-Q4_94438d21….pdf) segir viðtakandanum ekkert
  skjal.name = (KERFIS_SKRAARNOFN[ks.kodi] || 'Skodunarskyrsla') + '-' + (String(ks.k).replace(/[^0-9A-Za-z_-]+/g, '') || year) + '.pdf';
  return skjal;
}

// Brunakerfisreikningur (source 'brunakerfi', 273/291): skýrslan sem úttektin sjálf vísar á —
// brunakerfi_skyrslur.data.verd.sale_id (eða sale_num) = sölunni → doc_id → customer_documents (doc_type 'brunakerfi').
// Varaleið: brunakerfisskýrsla SAMA staðar og árs. Engin slóð frá vafranum, engin fyrirtækjaviðhengi
// (þar eru slökkvitækjaskýrslur). Kallari hefur staðfest sale.source==='brunakerfi'. (05.10.2026)
async function findBrunakerfiPdf(sale) {
  const h = { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` };
  const sok = async url => { const r = await fetch(url, { headers: h }); if (!r.ok) return []; const j = await r.json().catch(() => []); return Array.isArray(j) ? j : []; };
  let path = null, ar = String(sale.uttektar_ar || new Date(sale.created_at).getFullYear());   // uttektar_ar: leiðrétting (skoðunarárið), eins og 166
  let bk = await sok(`${SUPABASE_URL}/rest/v1/brunakerfi_skyrslur?data->verd->>sale_id=eq.${encodeURIComponent(sale.id)}&doc_id=not.is.null&select=doc_id&limit=1`);
  if (!bk.length && sale.num) bk = await sok(`${SUPABASE_URL}/rest/v1/brunakerfi_skyrslur?data->verd->>sale_num=eq.${encodeURIComponent(sale.num)}&doc_id=not.is.null&select=doc_id&limit=1`);
  const docId = bk[0] && bk[0].doc_id;
  if (docId != null) {
    const d = await sok(`${SUPABASE_URL}/rest/v1/customer_documents?id=eq.${encodeURIComponent(docId)}&doc_type=eq.brunakerfi&storage_path=not.is.null&select=storage_path&limit=1`);
    if (d[0] && d[0].storage_path) path = d[0].storage_path;
  }
  if (!path && sale.customer_id) {
    const d = await kerfisskyrslaArsins(sale, 'brunakerfi');
    if (d) { path = d.storage_path; ar = d.ar; }
  }
  if (!path) return null;
  const skjal = await downloadReport(path);
  skjal.name = 'Brunakerfisskyrsla-' + ar + '.pdf';
  return skjal;
}

async function downloadReport(path) {
  // Sumar vistaðar slóðir bera bucket-nafnið fremst („samningar/company_...")
  // — þá varð URL-ið samningar/samningar/... og storage svaraði 400, svo
  // skýrslan fylgdi aldrei hjá þeim félögum (fannst 13.08 á sölu R-000395).
  path = String(path).replace(/^\/?(?:samningar\/)+/, '');
  const objUrl = `${SUPABASE_URL}/storage/v1/object/samningar/` + path.split('/').map(encodeURIComponent).join('/');
  const r = await fetch(objUrl, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` } });
  if (!r.ok) throw new Error('storage download ' + r.status + ' fyrir ' + path);
  const buf = Buffer.from(await r.arrayBuffer());
  const name = (path.split('/').pop() || 'skyrsla.pdf').replace(/^\d+_/, '');
  return { bytes: buf, name, path };
}

async function fetchAppSettings() {
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/app_settings?id=eq.1&select=settings`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
    });
    if (!r.ok) return null;
    const rows = await r.json();
    return (rows[0] && rows[0].settings) || null;
  } catch (_) { return null; }
}
// Fleiri en ein gild skýrsla á staðnum sama ár og sömu tegund (24.12.2026): 517 velur, sama fall og Kröfu yfirlit, svo sendiglugginn
// nefni skjalið sem er fest. Pörin eru aðeins sótt þegar val þarf; náist þau ekki ræður skoðunardagsetningin og svo id.
// faerAdFylgja (valfrjálst): stemmi einhver skýrslanna við söluna er aðeins valið úr þeim.
async function veljaSkyrslu(sale, skjol, faerAdFylgja) {
  if (!Array.isArray(skjol) || !skjol.length) return null;
  if (faerAdFylgja && skjol.length > 1) { const g = skjol.filter(faerAdFylgja); if (g.length) skjol = g; }
  let por = [];
  if (skjol.length > 1) {
    try {
      const r = await fetch(`${SUPABASE_URL}/rest/v1/document_pairs?report_doc_id=in.(${skjol.map(d => d.id).join(',')})&select=report_doc_id,solur_id,status,reikn:customer_documents!invoice_doc_id(invoice_number)`, {
        headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
      });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      por = await r.json();
    } catch (e) { console.warn('[payday-push] document_pairs', e && e.message); }
  }
  return RS.veljaSkyrslu(sale, skjol, por).skjal;
}
// Tvítök (is_duplicate) eru síuð frá eins og hjá brunakerfi og slökkvikerfi hér að ofan (24.12.2026): þau vísa oft á skýrslu annars staðar.
async function fetchReportDoc(sale, year, faerAdFylgja) {
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/customer_documents?fyrirtaeki_id=eq.${encodeURIComponent(sale.customer_id)}&doc_type=in.(uttektarskyrsla,uttektarsk%C3%BDrsla)&year=eq.${encodeURIComponent(year)}&storage_path=not.is.null&or=(is_duplicate.is.null,is_duplicate.eq.false)&select=id,storage_path,notes,year,doc_date,skodun_ar_man,created_at&order=id`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
    });
    if (!r.ok) return null;
    return await veljaSkyrslu(sale, await r.json(), faerAdFylgja);
  } catch (_) { return null; }
}

async function readCachedToken() {
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/app_kv?key=eq.payday_oauth_slokk&select=value`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
    });
    if (!r.ok) return null;
    const rows = await r.json();
    if (!rows.length) return null;
    return rows[0].value || null;
  } catch (_) { return null; }
}
async function writeCachedToken(value) {
  return fetch(`${SUPABASE_URL}/rest/v1/app_kv?on_conflict=key`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify({ key: 'payday_oauth_slokk', value, updated_at: new Date().toISOString() }),
  });
}

// ---- Minni: kúnni hafnar rafrænum reikningi (lota 9, 17.11.2026) ------------
// payday_rafraent_hafnad (sql/payday_rafraent_hafnad.sql): kt → fyrsta/síðasta höfnun. Minnið er VIÐBÓT: bilun í
// lestri þýðir að XML er reynt eins og áður (varaleiðin grípur höfnunina); bilun í skrift fellir aldrei sendingu.
// Hvort tveggja með 3 s þaki. Taflan er lokuð vafranum — aðeins þjónustulykillinn hér les hana.
const _gildKt = kt => /^\d{10}$/.test(String(kt || '')) && kt !== '9999999999';
async function lesaRafraentHafnad(kt) {
  if (!_gildKt(kt)) return null;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 3000);
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/payday_rafraent_hafnad?kt=eq.${kt}&virkt=is.true&select=fyrst_hafnad_at,sidast_hafnad_at,fjoldi&limit=1`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }, signal: ctl.signal,
    });
    if (!r.ok) return null;
    const rows = await r.json();
    return (Array.isArray(rows) && rows[0]) || null;
  } catch (_) { return null; } finally { clearTimeout(timer); }
}
async function munaRafraentHafnad(kt, saleId, villa) {
  if (!_gildKt(kt)) return false;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 3000);
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/payday_muna_rafraent_hafnad`, {
      method: 'POST', signal: ctl.signal,
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        p_kt: kt,
        p_sala_id: Number.isFinite(Number(saleId)) ? Number(saleId) : null,
        p_villa: String(villa || '').replace(/(?<!\d)\d{6}[-\s_]?\d{4}(?!\d)/g, '[kt]').slice(0, 500),
      }),
    });
    return r.ok;
  } catch (_) { return false; } finally { clearTimeout(timer); }
}

// ---- Varanetfang: bokhald@<lén kúnnans> sem TILLAGA (lota 9, 17.11.2026) -----
// Hugmynd Agnars 16.11.: vanti netfang, stinga upp á bokhald@<lén>. Lénið kemur úr charlize_contacts (lén sem hafa
// sést í pósti við kennitöluna). Ekki stungið upp á: ókeypis póstþjónustum (gmail, simnet …) — þar er „bokhald@" ekki
// til — né léni sem er á 3+ kennitölum: það er umsjónar-/rekstrarfélag (eignaumsjon.is o.þ.h.), ekki kúnninn sjálfur.
// Skilar { netfang, len, heimild, agiskun:true } eða null. Fer AÐEINS í dry-svarið; sendiskjárinn lætur staðfesta.
const _ALMENN_LEN = /^(?:gmail|googlemail|hotmail|outlook|live|msn|yahoo|icloud|me|mac|aol|proton|protonmail|simnet|internet|visir|mi|isl|talnet|centrum|hive|vodafone|siminn|snerpa|eldklar|brunaholf)\.[a-z.]+$/i;
async function finnaNetfangsTillogu(kt) {
  if (!_gildKt(kt)) return null;
  const ktDash = kt.slice(0, 6) + '-' + kt.slice(6);
  const hdr = { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` };
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 3000);
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/charlize_contacts?kennitala=in.(${kt},${ktDash})&len=not.is.null&select=len,status,faerslur&limit=50`, { headers: hdr, signal: ctl.signal });
    if (!r.ok) return null;
    const rows = await r.json();
    const stig = new Map();
    for (const x of (Array.isArray(rows) ? rows : [])) {
      const len = String(x.len || '').trim().toLowerCase();
      if (!/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(len) || _ALMENN_LEN.test(len)) continue;
      const s = (x.status === 'approved' ? 1000 : 0) + (Number(x.faerslur) || 0);
      stig.set(len, Math.max(stig.get(len) || 0, s));
    }
    const rodun = [...stig.entries()].sort((a, b) => b[1] - a[1]).map(e => e[0]);
    for (const len of rodun.slice(0, 3)) {
      const q = await fetch(`${SUPABASE_URL}/rest/v1/charlize_contacts?len=eq.${encodeURIComponent(len)}&select=kennitala&limit=200`, { headers: hdr, signal: ctl.signal });
      if (!q.ok) return null;
      const kts = new Set((await q.json()).map(y => digits(y.kennitala)).filter(Boolean));
      if (kts.size >= 3) continue;   // umsjónarfélag — ekki lén kúnnans
      return { netfang: 'bokhald@' + len, len, heimild: 'charlize_contacts', agiskun: true };
    }
    return null;
  } catch (_) { return null; } finally { clearTimeout(timer); }
}

// ---- helpers ---------------------------------------------------------------

function digits(s) { return String(s || '').replace(/\D+/g, ''); }
// Netfang úr streng sem gæti innihaldið mörg (komma/semíkomma/bil):
// bókhaldslegt netfang (reikning-/bokhald-/billing-/invoice-) tekur forgang,
// annars fyrsta gilda netfangið.
function pickBillingEmail(s) {
  const parts = String(s || '').split(/[,;\s]+/).map(x => x.trim())
    .filter(x => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x));
  return parts.find(x => /reikning|bokhald|bókhald|billing|invoice|account/i.test(x)) || parts[0] || '';
}
function num(v) { const n = Number(v); return Number.isFinite(n) ? n : 0; }
function tryParseJson(s) { try { return JSON.parse(s); } catch(_) { return null; } }
function cors() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-eldklar-key',
  };
}
function json(code, obj) {
  return { statusCode: code, headers: { ...cors(), 'Content-Type': 'application/json' }, body: JSON.stringify(obj) };
}
