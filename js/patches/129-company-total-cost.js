/* Heildarkostnaður næstu þjónustu — neðst á fyrirtækisspjaldi.
 *
 * Aggregar per-unit val (Hleðsla / Yfirferð / Sleppa — frá patch 131)
 * í kostnaðarútlit:
 *   • Hver tegund+stærð er sýnd með fjölda í hverri þjónustu
 *     (t.d. "ABC Duft 2 kg — 10× Hleðsla + 4× Yfirferð")
 *   • Verðlisti úr `vorur` (Þjónusta-flokkur)
 *   • Tilboðsverð yfirstígur (patch 113)
 *   • Aksturskostnaður user-editable (vistast per fyrirtæki)
 *
 * Vistun: localStorage[`slokk_trip_<coId>`] = { units: {uid: 'hledsla'|...}, drive: kr }.
 */
(() => {
  if (window.__companyTotalCostInstalled) return;
  window.__companyTotalCostInstalled = true;

  // 2026-08-18: EIN heimild fyrir sjálfgildi Aksturs/Skýrslugerðar — bæði
  // kostnaðartaflan (þessi patch) OG reikningsleiðin (165 collectVisit) lesa
  // HÉÐAN. Áður voru tölurnar harðkóðaðar á báðum stöðum; ég breytti töflunni
  // (3600/5600) en gleymdi reikningnum (3000/3500) svo þeir sögðu sitt hvað og
  // misræmis-vörnin stöðvaði staðfestingu. Nú er aðeins EINN staður að breyta.
  // 17.11.2026 (álagspróf umferð 3): kóðasjálfgildið var 5.600 — gamla verðið. Agnar staðfesti 16.11 að Skýrslugerð sé 4.600 og það
  // stendur í app_settings.slokk_visit_defaults. En náist app_settings EKKI (2,3 MB röð; 85 fellur þá þegjandi á sjálfgildi) fór
  // 5.600 á reikninginn — endurgert í vafra. Sama tala er nú á ÖLLUM fimm stöðunum (129, 165, 410, 488, _gatt-serkjor);
  // test/skyrslugerd-ein-heimild.test.cjs fellur ef þær víkja hver frá annarri. Lifandi verðið býr áfram í app_settings.
  window.SlokkVisitDefaults = window.SlokkVisitDefaults || { akstur: 3600, driveQty: 1, skyrslugerd: 4600 };

  let _services = null;
  let _servicesPromise = null;

  // ── SKRÁÐ VERÐTENGING (thjonustu_tengingar, papp 410 — 24.09.2026) ───────
  // Agnar skráir í „🧯 Slökkvit. verð" hvaða þjónustulína á að rukkast fyrir
  // tiltekna tegund+stærð. Sú skráning gengur ALLTAF fyrir nafnaleitinni hér
  // fyrir neðan. Ástæðan er R-001011 (Línuborun): `SIZELESS_SVC` hendir
  // stærðinni fyrir léttvatn/froðu/ABF og `findMatchingServices` hefur engan
  // stærðarvörð, svo „Léttvatn 9 L" fékk þegjandi verð 6 L tækisins. Ágiskun
  // má ekki ráða verði þegar maðurinn hefur sagt hvað á að gerast.
  let _tengingar = null;
  let _tengingarPromise = null;
  function loadTengingar() {
    if (_tengingar) return Promise.resolve(_tengingar);
    if (_tengingarPromise) return _tengingarPromise;
    _tengingarPromise = (async () => {
      const sb = window.DB && window.DB.sb;
      if (!sb) return (_tengingar = {});
      // Þögn hér er RÉTT: vanti taflan (eldra afrit) á reikningsgerðin að halda
      // áfram á nafnaleitinni eins og áður, ekki stöðvast.
      const { data, error } = await sb.from('thjonustu_tengingar')
        .select('lykill,vara_id,ekki_rukka').eq('flokkur', 'slokkvitaeki');
      if (error) { _tengingar = {}; return _tengingar; }
      const m = {};
      (data || []).forEach(t => { m[t.lykill] = t; });
      _tengingar = m;
      return m;
    })();
    return _tengingarPromise;
  }
  // Grænn punktur við línu sem verðleggst af SKRÁÐRI tengingu (Agnar 24.09: „geturðu
  // sett punkt þar sem virkt í ársskoðunarútreikningunum"). Ágiskaðar línur bera hann ekki.
  const SKRAD_PUNKTUR = '<span title="Skráð verðtenging (Vörur og þjónusta → 🧯 Slökkvit. verð) — engin ágiskun" ' +
    'style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#16a34a;box-shadow:0 0 0 2px #dcfce7;margin-right:5px;vertical-align:middle"></span>';
  // 28.09.2026 (Agnar): textinn sem fylgir ónýtu tæki alla leið á reikninginn.
  // 165 skafar undirlínuna ORÐRÉTT í `desc`, svo þetta er eini staðurinn sem
  // þarf að breyta til að orða þetta öðruvísi.
  const ONYTT_SKYRING = ' — yfirfarið en útskurðað ónýtt';
  // 410 vistar tengingu → skyndiminnið hér er úrelt. Sé kostnaðartaflan á skjánum
  // teiknast hún strax með nýju tengingunni; annars næst þegar hún opnast.
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('._ctc-tengingar');
    if (!b) return;
    e.preventDefault();
    // Fyrsta línan í töflunni lýsist upp í glugganum — oftast sú sem var verið að skoða.
    const tr = document.querySelector('#_ctc-section tbody tr td');
    const m = tr ? String(tr.childNodes[0] && tr.childNodes[0].textContent || '').match(/^\s*(.+?)\s*\/\s*(.+?)\s*$/) : null;
    if (window.ThjonustuTengingar && ThjonustuTengingar.opna) ThjonustuTengingar.opna('slokkvitaeki', m ? { tegund: m[1], staerd: m[2] } : null);
    else location.hash = '#vorur';
  });
  // 14.10.2026 (Agnar: „takki/linkur til að komast alltaf í að breyta"): hver þjónustulína ber ✎ á tenginguna
  // (410, með línuna valda) og „Verð vantar"-lína ✎ beint á vöruna þar sem verðið er sett.
  document.addEventListener('click', (e) => {
    const t = e.target.closest && e.target.closest('[data-ctc-teng],[data-ctc-vara]');
    if (!t) return;
    e.preventDefault(); e.stopPropagation();
    if (t.hasAttribute('data-ctc-vara')) {
      if (window.VorurOgThjonusta && VorurOgThjonusta.opna) VorurOgThjonusta.opna(t.getAttribute('data-ctc-vara'));
      else location.hash = '#vorur';
      return;
    }
    const p = String(t.getAttribute('data-ctc-teng') || '').split('|');
    if (window.ThjonustuTengingar && ThjonustuTengingar.opna) ThjonustuTengingar.opna('slokkvitaeki', { tegund: p[0], staerd: p[1] || '' });
    else location.hash = '#vorur';
  });
  function tengHnappur(type, size) {
    return ' <a href="#" data-ctc-teng="' + esc(type + '|' + (size || '')) + '" title="Breyta hvaða þjónustulína rukkast fyrir ' + esc(type) + (size ? ' / ' + esc(size) : '') + ' (🧯 Slökkvit. verð)" ' +
      'style="color:#94a3b8;text-decoration:none;font-size:11px;margin-left:4px">✎</a>';
  }
  function verdVantar(product) {
    return ' <span style="color:#b91c1c;font-weight:600">⚠ Verð vantar</span> <a href="#" data-ctc-vara="' + esc(product.id) + '" ' +
      'title="Opna „' + esc(product.nafn) + '“ í Vörur og þjónusta og setja verðið" style="color:#b91c1c;font-size:11px;text-decoration:underline">✎ setja verð</a>';
  }
  window.addEventListener('thjonustu-tengingar-breytt', () => {
    _tengingar = null; _tengingarPromise = null;
    try { _lastKey = ''; if (document.getElementById('_ctc-section')) render(); } catch (_) {}
  });
  // Skilar vöru, 'ekki_rukka', eða null. Lykillinn er nákvæmlega sá sem 410 skrifar.
  function skradVara(type, size, kind, services) {
    if (!_tengingar) return null;
    // Sýnin v_taeki_tegundir (sem 410 skrifar lyklana úr) TRIM-ar stærðina; hér er
    // hún hrá úr uttaeki.size. „6 L " með bili á eftir má ekki missa tenginguna.
    const t = _tengingar[String(type || '') + '|' + String(size || '').trim() + '|' + kind];
    if (!t) return null;
    if (t.ekki_rukka) return 'ekki_rukka';
    if (!t.vara_id) return null;
    return (services || []).find(p => String(p.id) === String(t.vara_id)) || null;
  }

  function fmtKr(n) {
    return Math.round(Number(n) || 0).toLocaleString('is-IS') + ' kr';
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c =>
      ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }

  // 2026-05-19: collapse brand variants into a canonical family label.
  // "ABC Duft", "PFC Duft", "Duft" all bill the same — should bucket as
  // one "Duft" line in the cost table. Mirrors patch 131's typeBucket()
  // but returns a human-readable label instead of a slug.
  function normalizeTypeFamily(t) {
    const s = String(t || '').toLowerCase();
    if (!s.trim()) return '—';
    if (/\bduft\b|\babc\b|\bpfc\b/.test(s)) return 'Duft';
    if (/co2|co₂|co_?2|kolsyr|kolsýr/.test(s)) return 'CO₂';
    if (/léttv|lettv|abf|froð|frod/.test(s)) return 'Léttvatn';
    // brunaslang/brunaslöng singular+plural, but NOT 'slönguskápur' (separate fixture).
    if (/brunaslang|brunaslöng|brunaslong|hose/.test(s)) return 'Brunaslanga';
    if (/reykskynj|smoke/.test(s)) return 'Reykskynjari';
    if (/teppi|blanket/.test(s)) return 'Eldvarnateppi';
    // Unknown — keep original label so it still shows in the table.
    return t || '—';
  }
  // 28.10.2026: viðbótarúttekt (488) les verð nýrra tækja úr þessari töflu og þarf SAMA tegundarlykil og taflan.
  window.CtcPricing = Object.assign(window.CtcPricing || {}, { normalizeTypeFamily });

  // 2026-07-14 (verkefni 69b1ad35): sami tegundar-litur og á Vörur-spjöldunum
  // (js/vorur.js typeColor) — vinstri rammi á kostnaðarröðum svo tegundir
  // þekkist á augabragði. Tafla-frumur nota border-left (ekki absolute-bar).
  function typeBorder(t) {
    const n = String(t || '').toLowerCase();
    let c = '';
    if (/fro[ðd]|\babf\b/.test(n)) c = '#14b8a6';
    else if (/l[ée]ttv|\bab\b/.test(n)) c = '#38bdf8';
    else if (/co2|co₂|kols[ýy]r/.test(n)) c = '#dc2626';
    else if (/duft|\babc\b/.test(n)) c = '#2563eb';
    return c ? 'border-left:4px solid ' + c + ';' : '';
  }

  async function loadServices() {
    if (_services) return _services;
    if (_servicesPromise) return _servicesPromise;
    _servicesPromise = (async () => {
      const sb = window.DB && window.DB.sb;
      if (!sb) return [];
      const { data } = await sb.from('vorur')
        .select('id,nafn,flokkur,verd_an_vsk,vsk_prosenta,virkt')
        .eq('virkt', true);
      // 2026-05-11: Include ALL active vörur, not just Þjónusta. Items like
      // Eldvarnateppi live under flokkur='Eldvarnir' but still represent the
      // price the customer is charged when one needs replacing — we just
      // can't match them via hleðsla/yfirferð token, so they fall through
      // a secondary lookup path (see findReplacementProduct below).
      _services = (data || []);
      return _services;
    })();
    return _servicesPromise;
  }

  function norm(s) {
    return String(s || '').toLowerCase()
      .replace(/ð/g, 'd').replace(/þ/g, 'th')
      .replace(/æ/g, 'ae').replace(/[áàâ]/g, 'a').replace(/[éèê]/g, 'e')
      .replace(/[íìî]/g, 'i').replace(/[óòô]/g, 'o').replace(/[úùû]/g, 'u')
      .replace(/[ýỳ]/g, 'y').replace(/ö/g, 'o')
      // 2026-05-14: Normalize Unicode subscript digits (U+2080..U+2089) to
      // ASCII 0-9 so "CO₂" / "H₂O" etc. match against "CO2" / "H2O" tokens.
      // Same for superscript digits (U+2070..U+2079) just in case.
      .replace(/[₀-₉]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x2080 + 0x30))
      .replace(/[⁰¹²³⁴-⁹]/g, ch => {
        const map = { '⁰':'0','¹':'1','²':'2','³':'3','⁴':'4','⁵':'5','⁶':'6','⁷':'7','⁸':'8','⁹':'9' };
        return map[ch] || ch;
      })
      .replace(/[._,()]/g, ' ')
      // Split "5kg" → "5 kg" so number+unit tokenize separately.
      .replace(/(\d)([a-z])/g, '$1 $2')
      // 2026-05-19: DO NOT split letter+digit like "co2" → "co 2". That
      // breaks chemical-compound tokens (CO2, H2O) into 1-2-char fragments
      // which then fail the strongMatches >=3 check, so all CO2 services
      // get rejected. Chemical names are real distinguishing tokens and
      // should stay intact. "kg5"/"ltr5"-style anti-patterns don't exist
      // in the actual product names.
      .replace(/\s+/g, ' ')
      .trim();
  }

  // Stem-based token match: short tokens must match exactly, longer tokens
  // match if either is a prefix of the other (or one contains the other).
  // This is how we get "brunaslöngur" (query) to match "Yfirferð Brunaslanga"
  // (service name) without a full stemmer for Icelandic.
  function tokenMatches(qTok, nTok) {
    if (qTok === nTok) return true;
    if (qTok.length < 4 || nTok.length < 4) return false;
    const stemLen = Math.min(qTok.length, nTok.length, 5);
    const qs = qTok.slice(0, stemLen);
    const ns = nTok.slice(0, stemLen);
    if (qs === ns) return true;
    // Also accept substring containment for compound words.
    if (qTok.includes(nTok) || nTok.includes(qTok)) return true;
    return false;
  }

  // 2026-09-24 — STÆRÐARVÖRÐUR (Agnar: „Verðin eru öll komin í rugl").
  // `findReplacementProduct` fékk þennan vörð 16.06.2026 („never bill a 9 kg price
  // for a 6 kg unit"); aðalleitin sat eftir. Það beit tvisvar sama daginn:
  //   · R-001011 Línuborun — „Léttvatn 9 L" rukkað á 6 L verði.
  //   · Ný vara „Slökkvitæki 9L léttvatn yfirferð" (11:36) fór að keppa við
  //     „Léttvatnstæki 6L. yfirferð" um ÖLL léttvatnstæki, því SIZELESS_SVC hendir
  //     stærðinni úr fyrirspurninni fyrir léttvatn/froðu/ABF. Bæði heitin fengu
  //     fullt skor og sigurvegarinn réðst af röðinni sem PostgREST skilaði.
  // Vörðurinn ber saman RAUNSTÆRÐ tækisins (ekki `matchSize`, sem SIZELESS_SVC
  // gæti hafa tæmt) við stærðartóka vörunnar. Beri hvorugt stærð er ekkert að —
  // „Yfirferð Brunaslanga" á 30 m slöngu er rétt. Beri bæði stærð og þær stangist
  // á er varan ekki gild; línan fellur þá í ótengdu-listann og SÉST.
  function staerdArekstur(realSize, type, productName) {
    const erStaerd = t => /^\d/.test(t);
    const q = norm(String(type || '') + ' ' + String(realSize || '')).split(' ').filter(erStaerd);
    const n = norm(String(productName || '')).split(' ').filter(erStaerd);
    if (!q.length || !n.length) return false;
    return !q.some(t => n.indexOf(t) >= 0);
  }

  function findMatchingServices(type, size, services, realSize) {
    const qTokens = norm(type + ' ' + size).split(' ').filter(Boolean);
    // Boost: distinguishing tokens (non-generic, length>=4) carry more weight
    // than short / generic ones like "kg" or "l".
    const candidates = [];
    for (const p of services) {
      const n = norm(p.nafn);
      const isHledsla = /hledsla/.test(n);
      const isYfirferd = /yfirferd/.test(n);
      if (!isHledsla && !isYfirferd) continue;
      const nTokens = n.split(' ').filter(Boolean);
      let matched = 0;
      let strongMatches = 0;
      for (const q of qTokens) {
        if (nTokens.some(nt => tokenMatches(q, nt))) {
          matched++;
          // 2026-05-19: lowered from >=4 to >=3 so "co2" qualifies as a
          // strong token. Was rejecting all CO2 matches because the token
          // is only 3 chars long.
          if (q.length >= 3) strongMatches++;
        }
      }
      // Need at least one "strong" semantic token match (e.g. brunaslang,
      // duft, co2 — not just kg / 6). Pure size matches don't qualify.
      if (strongMatches === 0) continue;
      // stærðarvörður — sjá skýringu við staerdArekstur
      if (staerdArekstur(realSize != null ? realSize : size, type, p.nafn)) continue;
      const score = matched / Math.max(1, qTokens.length);
      if (score >= 0.5) candidates.push({ product: p, score, kind: isHledsla ? 'hledsla' : 'yfirferd' });
    }
    candidates.sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === 'hledsla' ? -1 : 1;
      return b.score - a.score;
    });
    return candidates.map(c => c.product);
  }

  function pickByKind(matching, kind) {
    for (const p of matching) {
      const n = norm(p.nafn);
      if (kind === 'hledsla' && /hledsla/.test(n)) return p;
      if (kind === 'yfirferd' && /yfirferd/.test(n)) return p;
    }
    return matching[0] || null;
  }

  // Fallback: when there's no hleðsla/yfirferð service for this type+size,
  // find a product whose name shares the same stem. Used for items like
  // Eldvarnateppi where the customer is charged the replacement price.
  function findReplacementProduct(type, size, services) {
    const qTokens = norm(type + ' ' + size).split(' ').filter(Boolean);
    // 2026-06-16: size-conflict guard. The customer is billed THIS product's
    // price, so the SIZE must agree. A "size token" is one starting with a
    // digit ("6", "9", "19", '3/4"') — NOT "co2"/"kg"/"ltr". If both the query
    // and a candidate carry size tokens and none of them agree, skip that
    // candidate so we never bill e.g. a 9 kg price for a 6 kg unit. Such lines
    // then fall through to the unmatched list (surfaced) instead of mis-billing.
    const isSize = t => /^\d/.test(t);
    const qHasSize = qTokens.some(isSize);
    let best = null;
    for (const p of services) {
      const n = norm(p.nafn);
      // Skip hleðsla/yfirferð — those go through the main matcher.
      if (/hledsla|yfirferd/.test(n)) continue;
      // 2026-09-24 (Agnar: „nýtt léttvatn skráist sem leiga"): LEIGA er dagverð,
      // aldrei verð á nýju tæki. „Leiga — Léttvatn/froðuvatnstæki 6 L, á dag" (597 kr)
      // vann yfir „Léttvatn 6 kg. AB Slökkvitæki" (11.677 kr) því heitið ber bæði
      // „lettvatn" og „6" og fékk fullt skor. Sama gildir um förgun og uppsetningu —
      // þjónustugjöld, ekki endurnýjunarverð.
      if (String(p.flokkur || '').toLowerCase() === 'leiga') continue;
      if (/^leiga|,\s*a dag$|forgun|uppsetning/.test(n)) continue;
      const nTokens = n.split(' ').filter(Boolean);
      let matched = 0;
      let strongMatches = 0;
      let sizeAgrees = false;
      for (const q of qTokens) {
        if (nTokens.some(nt => tokenMatches(q, nt))) {
          matched++;
          // 2026-05-19: lowered from >=4 to >=3 so "co2" qualifies as a
          // strong token. Was rejecting all CO2 matches because the token
          // is only 3 chars long.
          if (q.length >= 3) strongMatches++;
          if (isSize(q)) sizeAgrees = true;
        }
      }
      if (strongMatches === 0) continue;
      const pHasSize = nTokens.some(isSize);
      if (qHasSize && pHasSize && !sizeAgrees) continue; // size conflict → don't mis-bill
      const score = matched / Math.max(1, qTokens.length);
      if (score >= 0.5 && (!best || score > best.score)) {
        best = { product: p, score };
      }
    }
    return best ? best.product : null;
  }

  // 2026-07-31 (Agnar): reykskynjari-afbrigðin eru geymd í STÆRÐ-reitnum
  // (uttaeki.size — t.d. „samtengdir") og eiga að rukkast á tiltekinni Sölu-vöru:
  //   Batterís  → „Reykskynjari"   (grunn-varan, „1")
  //   Langlífis → „Reykskynjari 2"
  //   Samtengjanlegir → „Reykskynjari 3"
  // Kortlagt BEINT á vöruna (búðarverð) — token-matcher-inn réð ekki við tölu-
  // afbrigðin (1/2/3 lítur út eins og stærðar-tóki). Skilar null nema tegundin sé
  // reykskynjari OG stærðin beri þekkt afbrigði — þá heldur venjulega reykskynjari
  // (án afbrigðis) sinni fyrri hegðun (Yfirferð Reykskynjari).
  function reykVariantProduct(type, size, services) {
    if (!/reykskynj|smoke/.test(norm(type))) return null;
    const s = norm(size);
    let want = null;
    if (/batter/.test(s)) want = 'reykskynjari';
    else if (/langl[íi]f|langlif|langl/.test(s)) want = 'reykskynjari 2';
    else if (/samteng|samtengd/.test(s)) want = 'reykskynjari 3';
    if (!want) return null;
    return (services || []).find(p => norm(p.nafn) === want) || null;
  }

  function findOverride(coId, productName) {
    if (!coId || !productName) return null;
    if (!window.CompanyPricing || !window.CompanyPricing.list) return null;
    let list = window.CompanyPricing.list(coId);
    // 2026-07-29: kt-fallback (sama og Salan/113) — systurstöð á sömu kennitölu
    // með skráð tilboðsverð deilir þeim; annars misstu fjölstöðva-kt sérverðin hér.
    if (!list || !list.length) {
      try {
        const cos = (window.Companies && Companies.list) || [];
        const me = cos.find(c => +c.id === +coId);
        const kt = me ? String(me.kennitala || '').replace(/\D/g, '') : '';
        if (kt.length === 10 && kt !== '9999999999') {
          for (const c of cos) {
            if (+c.id !== +coId && String(c.kennitala || '').replace(/\D/g, '') === kt) {
              const l = window.CompanyPricing.list(c.id);
              if (l && l.length) { list = l; break; }
            }
          }
        }
      } catch (_) {}
    }
    if (!list || !list.length) return null;
    const n = String(productName).toLowerCase().trim();
    let best = null;
    for (const o of list) {
      const oName = String(o.name || '').toLowerCase().trim();
      if (!oName) continue;
      if (n.indexOf(oName) >= 0 || oName.indexOf(n) >= 0) {
        if (!best || oName.length > String(best.name).length) best = o;
      }
    }
    return best;
  }

  function getCompanyId() {
    const main = document.getElementById('companies-main');
    if (!main) return null;
    // 2026-06: read the stable data-co-id stamped on the company-detail action bar
    // (features.js) FIRST. Scraping a button onclick alone could match a leftover
    // button from a previously-open company → reports/uploads filed under the WRONG
    // fyrirtæki (mis-filed úttektarskýrslur bug, e.g. the 3 Heimaleiga lookalikes).
    const idEl = main.querySelector('[data-co-id]:not(._cat-section)');
    if (idEl) { const v = idEl.getAttribute('data-co-id'); if (v && /^\d+$/.test(v)) return +v; }
    const editBtn = main.querySelector('button._co-edit-anchor[onclick*="Companies.openEdit"]') || main.querySelector('button[onclick*="Companies.openEdit"]');
    if (!editBtn) return null;
    const m = editBtn.getAttribute('onclick').match(/openEdit\((\d+)/);
    return m ? +m[1] : null;
  }
  function getCompanyName() {
    if (!window.Companies || !Companies.list) return '';
    const id = getCompanyId();
    if (!id) return '';
    const c = (Companies.list || []).find(x => x.id === id);
    return c ? c.nafn : '';
  }

  // 2026-06-09: shared accessor for the custom inspection date so patches 165
  // (invoice) and 168 (úttektarskýrsla) build the exact same "Framkvæmd í Maí
  // 2026" phrase + exact date from the per-company trip state.
  // Mánaðarheiti → 0–11 (sama forskeytaregla og viðvaranirnar á skýrslutakkanum); -1 = skilst ekki.
  const MAN_STUTT = ['jan', 'feb', 'mar', 'apr', 'maí', 'jún', 'júl', 'ágú', 'sep', 'okt', 'nóv', 'des'];
  // 17.12.2026 (Pallett: skýrslan sagði „í mai 2026“): mánaðarheitið er borið saman án broddstafa, svo „mai“ og „jun“ þekkjast
  // eins og „maí“ og „jún“ — og fullt, rétt heiti (með broddstöfum, lágstöfum) fæst með manadarheiti().
  const _an = x => String(x || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const MAN_HEITI = ['janúar', 'febrúar', 'mars', 'apríl', 'maí', 'júní', 'júlí', 'ágúst', 'september', 'október', 'nóvember', 'desember'];
  function _manNr(heiti) {
    const s = _an(heiti);
    return s ? MAN_STUTT.findIndex(m => s.indexOf(_an(m)) === 0) : -1;
  }
  const _manadarheiti = heiti => { const i = _manNr(heiti); return i >= 0 ? MAN_HEITI[i] : ''; };
  // 16.12.2026: hve gamall má valinn framkvæmdarmánuður vera og samt ráða dagsetningum tækja. Mánuður og dagsetning
  // lifa í ferðinni milli ára (KEEP í 165/328), svo eldra en þetta er leif frá fyrri heimsókn, ekki þessi skoðun.
  const MAX_MANUDIR = 9;
  // 16.12.2026 (óháður yfirlestur): mánuðurinn og dagsetningin lifa í ferðinni milli heimsókna (KEEP í 165/328). Hvort
  // um sig ber því HVENÆR það var valið (<reitur>_at). Án þess, eldra en VAL_DAGAR, eða — við nýja „Klára heimsókn"
  // (nyHeimsokn) — valið á undan síðasta reikningi ferðarinnar, er það úr fyrri heimsókn og hunsað: dagurinn og árið í dag.
  const VAL_DAGAR = 60;
  function _urFyrri(st, reitur, idag, nyHeimsokn) {
    if (!String(st[reitur] || '').trim()) return false;
    let valid = Date.parse(st[reitur + '_at'] || '');
    if (!valid) {
      // 16.12.2026 (Agnar á Suðurhlíð 35: „afhverju get ég ekki gert reikning úr desember"): drög sem voru vistuð („Vista óklárað")
      // ÁÐUR en valið bar tímastimpil — mánuðurinn og dagsetningin voru slegin inn 15.12. — voru tekin sem leif frá fyrri heimsókn
      // og hunsuð, svo „Klára heimsókn" stoppaði á viðvörun sem ekki var hægt að hreinsa með því að velja sama mánuð aftur.
      // Ferð sem er í vinnslu (reiknuð, enginn reikningur til) á valið sjálf; dagsetning útreikningsins stendur þá fyrir tímann.
      // Leif frá lokinni heimsókn hefur ekkert „computed" (núllstillt í 328) og er áfram talin fyrri.
      const reiknad = Date.parse((st.computed && st.computed.at) || '');
      if (reiknad && !st._invoice) valid = reiknad; else return true;
    }
    if (Date.parse(idag) - valid > VAL_DAGAR * 86400000) return true;
    const inv = Date.parse((st._invoice && st._invoice.at) || '');
    return !!(nyHeimsokn && inv && inv >= valid);
  }
  // Ár framkvæmdarmánaðar: ártal úr dagsetningunni, annars skodun_ym (sett við valið), annars árið þegar valið var
  // (mánuður fram í tímann þá = árið á undan: desember valinn í janúar).
  function _skodunAr(st, ix, dags, idag) {
    const ty = +idag.slice(0, 4);
    const d = String(dags || '').match(/\b(20\d{2})\b/);
    if (d && +d[1] <= ty + 1) return +d[1];
    if (ix < 0) return ty;
    const ym = /^(\d{4})-(\d{2})$/.exec(String(st.skodun_ym || ''));
    if (ym && +ym[2] === ix + 1) return +ym[1];
    const at = new Date(st.skodun_manudur_at || idag);
    return ix > at.getUTCMonth() ? at.getUTCFullYear() - 1 : at.getUTCFullYear();
  }

  function _manudurUrDags(dags) {
    const s = String(dags || '');
    let d = null, m = null, y = null, r;
    if ((r = /(?:^|\D)(20\d{2})-(\d{1,2})-(\d{1,2})(?!\d)/.exec(s))) { y = +r[1]; m = +r[2]; d = +r[3]; }
    else if ((r = /(?:^|\D)(\d{1,2})[./-](\d{1,2})[./-](20\d{2})(?!\d)/.exec(s))) { d = +r[1]; m = +r[2]; y = +r[3]; }
    if (!y || m < 1 || m > 12 || d < 1 || d > 31) return null;
    return { manudur: MAN_HEITI[m - 1], ar: y };
  }
  /* 28.12.2026 (Agnar: „ekki kveikja samt alveg í skýrslugerðinni að uppfærist til 2028 alveg strax … bara binda við hvenær skoðunin var gerð,
   * ef hún er merkt í desember þá bara eins og það er núna þó það sé eftir áramót“): hafi enginn mánuður verið valinn fær skýrslan ekki
   * sjálfkrafa daginn í dag, heldur skoðunina sem hún tilheyrir:
   *   'opin'   úttekt sem hófst í fyrra og er ólokið (476 hafidAr) → mánuður skýrslunnar, annars mánuðurinn sem úttektin var merkt gerð.
   *            Hvorugt til (19 af 22 opnum 28.12.2026): desember, en aðeins í janúar og febrúar og sé staðurinn ekki kominn á skoðun á
   *            nýja árinu (skoðunarmánuður seinna á árinu). Annars er þetta ný skoðun → dagurinn í dag.
   *   'skodud' skoðun síðasta árs er lokið og engin ný úttekt hafin → sú skoðun er opnuð aftur, ekki ný búin til. Mánuður skýrslunnar
   *            ræður; áætlaði mánuðurinn (inspect_month) aðeins sé hún ekki til. Á ekki við „Klára heimsókn“ (nyHeimsokn).
   *   'dags'   dagur og mánuður slegnir inn án ártals („28.12.“) og mánuðurinn er ekki kominn á nýja árinu → árið á undan.
   * Eldra en MAX_MANUDIR (9) gildir aldrei. Valinn mánuður eða full dagsetning ræður alltaf. → { manudur, ar, hvadan } eða null (dagurinn í dag gildir). */
  // Mánuður síðustu skýrslu (arsskodun_report_facts, 270 skrifar). get() er samstillt fall, svo kallarar bíða fyrst eftir tilbuid(coId).
  const _skyrslaMan = new Map();
  async function _tilbuid(coId) {
    if (coId == null || !(window.DB && DB.sb)) return;
    try {
      const r = await DB.sb.from('arsskodun_report_facts').select('report_year,inspect_month').eq('fyrirtaeki_id', coId).maybeSingle();
      if (r && !r.error) _skyrslaMan.set(String(coId), r.data ? { ar: +r.data.report_year, man: +r.data.inspect_month } : null);
    } catch (_) { /* náist hún ekki gildir inspect_month */ }
  }
  function _skodunFyrraArs(coId, today, nyHeimsokn, dags) {
    const ty = +today.slice(0, 4), tm = +today.slice(5, 7);
    const ut = (m, hvadan) => (m >= 1 && m <= 12 && 12 + tm - m <= MAX_MANUDIR) ? { manudur: MAN_HEITI[m - 1], ar: ty - 1, hvadan } : null;
    if (String(dags || '').trim()) {
      const d = /^\s*(\d{1,2})[./-](\d{1,2})\.?\s*$/.exec(dags);
      return d && +d[2] > tm ? ut(+d[2], 'dags') : null;
    }
    try {
      const a = ((window.AppSettings && AppSettings.path && AppSettings.path('arsskodun_customers')) || {})[String(coId)] || {};
      const hafid = (window.IVinnslu && IVinnslu.hafidAr) ? +IVinnslu.hafidAr(coId) || 0 : 0;
      const f = _skyrslaMan.get(String(coId)), sk = f && f.ar === ty - 1 ? f.man : 0, im = +a.inspect_month || 0;
      if (hafid === ty - 1) {
        const at = ((a['steps_meta_' + hafid] || {}).uttekt || {}).at, t = at ? new Date(at) : null;
        const merkt = t && !isNaN(t) && t.getUTCFullYear() === hafid ? t.getUTCMonth() + 1 : 0;
        return ut(sk || merkt || (tm <= 2 && im > tm ? 12 : 0), 'opin');
      }
      if (!hafid && !nyHeimsokn && +a.last_year_inspected === ty - 1) return ut(sk || im, 'skodud');
    } catch (_) {}
    return null;
  }
  window.SlokkVisitDate = {
    tilbuid: _tilbuid,
    get(coId, idag, opts) {
      let st = {};
      try { st = JSON.parse(localStorage.getItem('slokk_trip_' + coId) || '{}'); }
      catch (_) {}
      // Year for the phrase: from the typed date if it carries one, else now.
      // 2026-08-31: árið var gripið úr FYRSTU fjórum tölustöfum hvar sem er í
      // þessum frjálsa textareit — „kl 1400 3.8.2026" hefði gefið árið 1400.
      // Stjörnu-Oddi (skjal 9257) fékk 2027 á skýrslu sem var unnin 2026-08-03;
      // reikningurinn fyrir SÖMU heimsókn fór rétt á 2026, svo staðurinn stóð á
      // „rukkað án skýrslu" með skýrsluna til. Nú þarf 20xx með orðamörkum, og
      // árið verður að vera raunhæft (næsta ár leyft — „byrja á 2027 skýrslunni").
      const today = String(idag || new Date().toISOString()).slice(0, 10);
      const ny = !!(opts && opts.nyHeimsokn);
      const manudurFyrri = _urFyrri(st, 'skodun_manudur', today, ny) ? String(st.skodun_manudur).trim() : '';
      const dagsFyrri = _urFyrri(st, 'skodun_dagsetning', today, ny) ? String(st.skodun_dagsetning).trim() : '';
      let manudur = manudurFyrri ? '' : String(st.skodun_manudur || '').trim();
      const dags    = dagsFyrri ? '' : String(st.skodun_dagsetning || '').trim();
      // Ekkert valið: skoðun fyrra árs sem skýrslan tilheyrir. `sjalf` segir viðvörununum hvaðan mánuðurinn kom.
      const fyrra = (!manudur && !_manudurUrDags(dags)) ? _skodunFyrraArs(coId, today, ny, dags) : null;
      if (fyrra) manudur = fyrra.manudur;
      const year = fyrra ? String(fyrra.ar) : String(_skodunAr(st, _manNr(manudur), dags, today));
      const phrase = manudur ? ('Framkvæmd í ' + manudur + ' ' + year) : '';
      // 2026-06-10: optional free-text invoice line ("Vegna…"). Kept separate
      // from `phrase` so the úttektarskýrsla keeps its Framkvæmd-í-… wording.
      const invoice_text = String(st.invoice_text || '').trim();
      return { manudur, dags, year, phrase, invoice_text, manudurFyrri, dagsFyrri, sjalf: fyrra ? fyrra.hvadan : '' };
    },
    // 16.12.2026 (verk affd7ea8 — Agnar: „næsta ársskoðun sé 12 mán frá völdum mánuði í úttektarskýrslu"):
    // skoðunardagurinn er valinn framkvæmdarmánuður — yfirstandandi mánuður → í dag, annar mánuður → 1. dagur hans
    // (sama regla og 270 ReportFactsSync). Enginn eða ólæsilegur mánuður → í dag, eins og áður. Mánuður úr fyrri
    // heimsókn, fram í tímann eða eldri en MAX_MANUDIR ræður EKKI (`hafnad` segir af hverju) — tækin fá þá daginn í dag.
    // → { sidast, naesta, valinn (annar en í dag), hafnad: ''|'fyrri'|'framtid'|'gamall', manudur: -1|0–11 }
    skodun(coId, idag, opts) {
      const today = String(idag || new Date().toISOString()).slice(0, 10);
      const v = this.get(coId, today, opts);
      const ix = _manNr(v.manudur);
      let sidast = today, hafnad = v.manudurFyrri ? 'fyrri' : '';
      const tm = +today.slice(5, 7) - 1, medAr = /\b20\d{2}\b/.test(v.dags);
      if (ix >= 0 && (ix !== tm || medAr)) {
        const bil = (+today.slice(0, 4) * 12 + tm) - (+v.year * 12 + ix);
        if (bil < 0) hafnad = 'framtid';
        else if (bil > MAX_MANUDIR) hafnad = 'gamall';
        else if (bil > 0) sidast = v.year + '-' + String(ix + 1).padStart(2, '0') + '-01';
      }
      return { sidast, naesta: _plusOneYearKeepDay(sidast), valinn: sidast !== today, hafnad, manudur: ix };
    },
    manadarnr: _manNr,
    manadarheiti: _manadarheiti,   // „mai“ → „maí“ (lágstafir, rétt stafsetning); tómt ef það skilst ekki
    // 21.12.2026 (Stakkholt: skoðunardagur 22/07/2026 sleginn inn, enginn mánuður valinn): mánuður og ár úr fullri dagsetningu
    // („22/07/2026“, „22.7.2026“, „2026-07-22“) → { manudur: 'júlí', ar: 2026 }. Frjáls texti án fullrar dagsetningar („kl 1400“) → null.
    manudurUrDags: _manudurUrDags
  };

  function tripStateKey(coId) { return 'slokk_trip_' + coId; }
  function loadTripState(coId) {
    try { return JSON.parse(localStorage.getItem(tripStateKey(coId)) || '{}'); }
    catch (_) { return {}; }
  }
  function saveTripState(coId, state) {
    try { localStorage.setItem(tripStateKey(coId), JSON.stringify(state)); } catch (_) {}
  }
  function getUnitChoice(coId, unitId, typeText) {
    if (window.UnitServicePicker && window.UnitServicePicker.getChoice) {
      return window.UnitServicePicker.getChoice(coId, unitId, typeText);
    }
    const st = loadTripState(coId);
    if (st.units && st.units[unitId]) return st.units[unitId];
    // 12.09.2026 (Agnar, Þjónustuborð #942): Yfirferð er sjálfgefin í úttekt —
    // líka á duft/ABC. Hleðsla er valin handvirkt á tækin sem þurfa áfyllingu.
    return 'yfirferd';
  }

  // 2026-09-08: sótti ÁÐUR aðeins á `client`-nafni. Staðnað nafn (endurnefnt
  // félag, eða tæki stofnað með gamla nafninu í minni — mælt á fid 1570) þýddi
  // að tækið datt ÚT ÚR REIKNINGNUM þegjandi. Auðkennið ræður núna; nafnið er
  // aðeins sótt til viðbótar fyrir raðir sem bera EKKERT auðkenni, svo
  // systkinastaður með sama nafni dragist aldrei inn (sbr. 175/239).
  // 01.10.2026: opnun gekk yfir alla ~6k töfluna tvisvar (félag + munaðarlausar).
  // Vísitala einu sinni þegar fylkið eða lengd þess breytist. NONBILL er lesin
  // af hlutnum við uppflettingu svo staðabreyting á hak/ónýtt sjáist án þess
  // að endurbyggja. Sama útkoma og gamla filter-ið.
  let _unitIdx = null;
  function unitIndex(cached) {
    const head = cached[0];
    const tail = cached[cached.length - 1];
    if (_unitIdx && _unitIdx.src === cached && _unitIdx.len === cached.length && _unitIdx.head === head && _unitIdx.tail === tail) {
      return _unitIdx;
    }
    const byCo = new Map();
    const orphans = new Map();
    const byName = new Map();
    for (let i = 0; i < cached.length; i++) {
      const u = cached[i];
      if (!u) continue;
      const name = u.client == null ? '' : String(u.client);
      const named = byName.get(name);
      if (named) named.push(u); else byName.set(name, [u]);
      if (u.fyrirtaeki_id != null) {
        const k = Number(u.fyrirtaeki_id);
        const owned = byCo.get(k);
        if (owned) owned.push(u); else byCo.set(k, [u]);
      } else {
        const loose = orphans.get(name);
        if (loose) loose.push(u); else orphans.set(name, [u]);
      }
    }
    _unitIdx = { src: cached, len: cached.length, head: head, tail: tail, byCo: byCo, orphans: orphans, byName: byName };
    return _unitIdx;
  }

  // 23.12.2026: ónýtt tæki sem var sótt af verkstæðinu er rukkað sem yfirferð — reglan stendur í 476 (onyttAfhent).
  const onyttAfhent = (u) => { try { return !!(window.IVinnslu && IVinnslu.onyttAfhent && IVinnslu.onyttAfhent(u)); } catch (_) { return false; } };
  async function fetchUnits(client, coId) {
    // Afhendingarnar eru sóttar einu sinni við ræsingu (476). Séu þær ekki komnar má kostnaðurinn ekki vanta tæki þegjandi:
    // beðið er eftir þeim, en aðeins eigi félagið ónýtt tæki — annars er þetta engin sókn.
    try {
      if (coId != null && window.IVinnslu && IVinnslu.skiladVitad && !IVinnslu.skiladVitad()) {
        const c = (window.DB && DB.cache && Array.isArray(DB.cache.units)) ? DB.cache.units : [];
        if (c.some(u => u && +u.fyrirtaeki_id === +coId && taekiUrNotkun(u.status) && String(u.status) !== 'urelt')) await IVinnslu.hlada();
      }
    } catch (_) {}
    const NONBILL_PRE = { onytt: 1, geymsla: 1, urelt: 1, i_vinnslu: 1 };
    const normStPre = (window.Companies && Companies._normStatus) ? Companies._normStatus : function (s) {
      const c = String(s == null ? '' : s).toLowerCase();
      if (c === 'onytt' || c === 'ónýtt') return 'onytt';
      if (/geymsl/.test(c)) return 'geymsla';
      if (c === 'urelt' || c === 'úrelt') return 'urelt';
      if (/vinnsl/.test(c)) return 'i_vinnslu';
      return 'active';
    };
    // 01.10.2026 (Agnar: hliðarspjaldið hægt eftir hak / Yfirferð): sótti ALLAR
    // uttaeki-raðir félagsins úr Supabase við hverja teikningu — og svo AFTUR
    // á nafni fyrir munaðarlausar. Listinn er þegar í DB.cache.units (~6k) og
    // NONBILL-sían er sú sama, svo engin ný tala á reikninginn. Net aðeins ef
    // skyndiminninu vantar. Opnunargangan les vísitöluna, ekki alla töfluna.
    const cached = window.DB && DB.cache && Array.isArray(DB.cache.units) ? DB.cache.units : null;
    if (cached && cached.length) {
      const idx = unitIndex(cached);
      const name = client == null ? '' : String(client);
      const rows = [];
      const seen = new Set();
      const take = (list) => {
        if (!list) return;
        for (let i = 0; i < list.length; i++) {
          const u = list[i];
          if (!u || seen.has(u.id) || (NONBILL_PRE[normStPre(u.status)] && !onyttAfhent(u))) continue;
          seen.add(u.id);
          rows.push(u);
        }
      };
      if (coId != null) {
        take(idx.byCo.get(Number(coId)));
        take(idx.orphans.get(name));
      } else {
        take(idx.byName.get(name));
      }
      rows._fromCache = true;
      return rows;
    }
    const sb = window.DB && window.DB.sb;
    if (!sb) return [];
    let all = [];
    let from = 0, pageSize = 1000;
    while (true) {
      const VELJA = 'id,serial,type,size,status,fyrirtaeki_id';
      const { data, error } = await (coId != null
        ? sb.from('uttaeki').select(VELJA).eq('fyrirtaeki_id', coId)
        : sb.from('uttaeki').select(VELJA).eq('client', client))
        .order('id')
        .range(from, from + pageSize - 1);
      if (error || !data) break;
      all = all.concat(data);
      if (data.length < pageSize) break;
      from += pageSize;
    }
    // 2026-06-16: bill the SAME units the company-detail table shows. Was a
    // server-side .eq('status','active'), which silently dropped any unit
    // whose RAW status wasn't exactly 'active' — e.g. 'fail' (Bilað, patch 90),
    // 'ok', or null — even though Companies._normStatus renders them as
    // "✓ Virkt" and the user sets Hleðsla/Yfirferð on them. That caused
    // "3 tæki í skrá en 2 í kostnaði". Only onytt/geymsla/úrelt/í-vinnslu fall
    // out of the bill (still excludes the in-workshop unit per the old IKEA
    // 72→71 fix); the per-unit Sleppa/Ónýtt choice handles the rest.
    const NONBILL = { onytt: 1, geymsla: 1, urelt: 1, i_vinnslu: 1 };
    const normSt = (window.Companies && Companies._normStatus) ? Companies._normStatus : function (s) {
      const c = String(s == null ? '' : s).toLowerCase();
      if (c === 'onytt' || c === 'ónýtt') return 'onytt';
      if (/geymsl/.test(c)) return 'geymsla';
      if (c === 'urelt' || c === 'úrelt') return 'urelt';
      if (/vinnsl/.test(c)) return 'i_vinnslu';
      return 'active';
    };
    return all.filter(u => !NONBILL[normSt(u.status)] || onyttAfhent(u));
  }

  // 2026-07-14 (ósk Agnars): þegar úttektarskýrsla er búin til á að færa næstu
  // skoðun 12 mánuði fram — MIÐAÐ VIÐ dagsetninguna á tækinu (afmælis-dagur
  // varðveittur), ekki „í dag + 1 ár". Dæmi: tæki sem átti að skoða 2026-07-15
  // fær næstu skoðun 2027-07-15. Sama áhrif og „Merkja skoðun" nema dagsetningin
  // heldur afmælinu. Uppfærir last_insp = í dag.
  //  • Sleppir tækjum á verkstæði / biluðum / úreltum (þau eru ekki „kláruð").
  //  • Hugmyndavörn: sleppir tæki sem er þegar stimplað í dag (last_insp===today)
  //    svo endur-smellur sama dag ýti því ekki annað ár fram.
  function _plusOneYearKeepDay(dstr) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(dstr == null ? '' : dstr));
    if (!m) return null;
    let mm = m[2], dd = m[3];
    if (mm === '02' && dd === '29') dd = '28'; // 2028-02-29 → 2029-02-28 (gilt dags.)
    return String(+m[1] + 1) + '-' + mm + '-' + dd;
  }
  // 03.12.2026 (Agnar: „einhverjir prófílar komnir með næst 2028 merki"): fallið hér að ofan lagði ár OFAN Á dagsetninguna
  // sem stóð á tækinu. „Klára heimsókn" (165) hafði þá þegar sett næstu skoðun = í dag + 12 mán, og skýrsluhnappurinn bætti
  // öðru ári við í hvert sinn sem hann var opnaður á ÖÐRUM degi (mælt í audit_vernd: 2027 → 2028 → 2029 á þremur dögum,
  // 143 tæki á 12 stöðum). Nú er næsta skoðun REIKNUÐ, ekki lögð ofan á: afmælisdagur tækisins (mánuður-dagur) í því ári sem
  // lendir næst „í dag + 12 mánuðir". Sama svar hversu oft og hvaða dag sem ýtt er → engin uppsöfnun, og tæki sem var
  // þegar komið of langt fram leiðréttist til baka við næstu opnun.
  function _naestaSkodunStodug(geymt, idag) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(geymt == null ? '' : geymt));
    const t = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(idag || ''));
    if (!m || !t) return null;
    let mm = m[2], dd = m[3];
    if (mm === '02' && dd === '29') dd = '28';
    const mark = Date.UTC(+t[1] + 1, +t[2] - 1, +t[3]);
    let best = null, bil = Infinity;
    for (let y = +t[1]; y <= +t[1] + 2; y++) {
      const d = Math.abs(Date.UTC(y, +mm - 1, +dd) - mark);
      if (d < bil) { bil = d; best = y; }
    }
    return best + '-' + mm + '-' + dd;
  }
  try { window._naestaSkodunStodug = _naestaSkodunStodug; } catch (_) {}
  // 2026-09-08: sama nafnagildra og í fetchUnits — og hér SKRIFAR fallið
  // (last_insp/next_insp). Tæki með staðnað nafn fékk aldrei nýja dagsetningu
  // og stóð eftir sem útrunnið þótt það hefði verið skoðað.
  // 17.09.2026: fallið skilaði AÐEINS fjölda tækja sem tókst að uppfæra og át
  // hverja villu (.update() kastar ekki — villan kom í .error sem var aldrei
  // lesin). Mistækist skrifið varð talan 0, kallandinn sýndi þá engan borða og
  // starfsmaðurinn hélt að skoðunin væri skráð: tækin stóðu áfram útrunnin og
  // úttektin taldist óunnin. Skilar núna { n, mistokst, villa } svo kallandinn
  // geti sagt frá. Árangursleiðin er óbreytt.
  async function advanceInspectionDates(coNafn, coId, idag) {
    const sb = window.DB && window.DB.sb;
    if (!sb || (!coNafn && coId == null)) return { n: 0, mistokst: 0, villa: null };
    const today = idag || new Date().toISOString().slice(0, 10);
    const todayPlus1 = String(+today.slice(0, 4) + 1) + today.slice(4);
    let rows = [];
    try {
      const velja = 'id,next_insp,last_insp,status,fyrirtaeki_id';
      const r = (coId != null)
        ? await sb.from('uttaeki').select(velja).eq('fyrirtaeki_id', coId)
        : await sb.from('uttaeki').select(velja).eq('client', coNafn);
      // Mistakist lesturinn er EKKERT tæki uppfært — það má ekki líta út eins
      // og „engin tæki þurftu færslu".
      if (r.error) return { n: 0, mistokst: 0, villa: (r.error.message || String(r.error)) };
      if (!r.data) return { n: 0, mistokst: 0, villa: 'engin svör úr tækjaskrá' };
      rows = r.data;
      if (coId != null && coNafn) {
        const m = await sb.from('uttaeki').select(velja).eq('client', coNafn).is('fyrirtaeki_id', null);
        if (!m.error && m.data) {
          const seen = new Set(rows.map(u => u.id));
          m.data.forEach(u => { if (!seen.has(u.id)) rows.push(u); });
        }
      }
    } catch (e) { return { n: 0, mistokst: 0, villa: (e && e.message) || String(e) }; }
    const SKIP = { loaned: 1, broken: 1, onytt: 1, geymsla: 1, urelt: 1 };
    let n = 0, mistokst = 0, villa = null;
    // 16.12.2026 (affd7ea8): valinn framkvæmdarmánuður (annar en sá sem er núna) ræður — síðast = sá mánuður,
    // næst = 12 mánuðum síðar. Sama regla og „Klára heimsókn" (165), svo leiðirnar tvær stangist ekki á.
    if (coId != null && window.SlokkVisitDate && SlokkVisitDate.tilbuid) await SlokkVisitDate.tilbuid(coId);
    const val = (coId != null && window.SlokkVisitDate && window.SlokkVisitDate.skodun) ? window.SlokkVisitDate.skodun(coId, today) : null;
    const mark = (val && val.valinn) ? val : null;
    for (const u of rows) {
      const st = String(u.status == null ? '' : u.status).toLowerCase();
      if (SKIP[st]) continue;
      let sidast = today, next;
      if (mark) {
        // nýrri skoðun (önnur en stimpill dagsins) stendur; þegar rétt → ekkert skrif
        if (u.last_insp && u.last_insp > mark.sidast && u.last_insp !== today) continue;
        if (u.last_insp === mark.sidast && u.next_insp === mark.naesta) continue;
        sidast = mark.sidast; next = mark.naesta;
      } else {
        if (u.last_insp === today) continue; // þegar stimplað í dag
        next = _naestaSkodunStodug(u.next_insp, today) || todayPlus1;
        // Endur-opnun skýrslu (tækið skoðað á síðustu 6 mánuðum og næsta skoðun þegar rétt): ekkert að gera — hvorki ár
        // bætist við né færist „síðast skoðað" yfir á daginn sem skýrslan var bara opnuð aftur.
        if (u.next_insp === next && u.last_insp && (Date.parse(today) - Date.parse(u.last_insp)) < 183 * 86400000) continue;
      }
      try {
        const upd = await sb.from('uttaeki').update({ last_insp: sidast, next_insp: next, status: 'active' }).eq('id', u.id);
        if (upd && upd.error) {
          mistokst++; villa = villa || (upd.error.message || String(upd.error));
          continue;   // ekkert staðbundið cache heldur — skjárinn má ekki ljúga
        }
        n++;
        // uppfæra staðbundið cache svo dagarnir birtist strax
        try {
          const c = (window.DB && DB.cache && Array.isArray(DB.cache.units)) ? DB.cache.units.find(x => x.id === u.id) : null;
          if (c) { c.last_insp = sidast; c.next_insp = next; c.status = 'active'; }
        } catch (_) {}
      } catch (e) { mistokst++; villa = villa || ((e && e.message) || String(e)); }
    }
    return { n: n, mistokst: mistokst, villa: villa };
  }
  window._faeraSkodunardaga = (coNafn, coId, idag) => advanceInspectionDates(coNafn, coId, idag);   // próf (affd7ea8)

  // 2026-08-17 (ósk Agnars: afslættir sjálfvirkir líka í úttektum): afsláttar-
  // hópur fyrirtækisins (discount_tiers, patch 296/engine) er sóttur einu sinni
  // per fyrirtæki og notaður í verðlykkjunni að neðan. Fast hópsverð (kr án
  // vsk) verður sjálfgefna línuverðið — handvirk yfirskrift á ferðinni trompar
  // áfram — og telst „endanlegt verð" eins og tilboðsverð: almenni afslátturinn
  // leggst ekki ofan á.
  //
  // 14.10.2026 (mælt í úttekt, CUTS-A-WIRE → SAFE hjá netverði): Companies.list gat verið MJÓR (12 leitarsúlur úr 114,
  // haldið mjóum af hand-ham 431) — þá var discount_tier_id `undefined`, tier=null var geymt, og úttektin fór út án
  // hópsafsláttar (Center Hótel 192: 160.878 kr í stað 145.931 kr). Nú: vanti lykilinn á röðina er hann sóttur beint;
  // bregðist sókn er kallað á logProblem, EKKERT sett í skyndiminnið, og taflan fær gráa viðvörunarlínu (_tierVilla).
  let _tierCache = { coId: null, tier: null };
  let _tierVilla = null;
  async function loadTierFor(coId) {
    if (_tierCache.coId === coId) return _tierCache.tier;
    let tier = null, viss = false;
    try {
      const c = ((window.Companies && Companies.list) || []).find(x => +x.id === +coId);
      let tid = null;
      if (c && ('discount_tier_id' in c)) { tid = c.discount_tier_id; viss = true; }
      else if (window.DB && DB.sb) {
        const r0 = await DB.sb.from('fyrirtaeki').select('discount_tier_id').eq('id', coId).maybeSingle();
        if (!r0.error) { tid = r0.data ? r0.data.discount_tier_id : null; viss = true; }
        else if (window.logProblem) window.logProblem('uttekt_tier_saekja_brast', 'fyrirtaeki ' + coId + ': discount_tier_id náðist ekki — ' + ((r0.error && r0.error.message) || ''));
      }
      if (viss && tid && window.DB && DB.sb) {
        const r = await DB.sb.from('discount_tiers').select('*').eq('id', tid).maybeSingle();
        if (!r.error) { if (r.data && r.data.virkt !== false) tier = r.data; }
        else { viss = false; if (window.logProblem) window.logProblem('uttekt_tier_saekja_brast', 'fyrirtaeki ' + coId + ': discount_tiers ' + tid + ' náðist ekki'); }
      }
    } catch (e) { viss = false; }
    if (viss) { _tierCache = { coId: coId, tier: tier }; if (_tierVilla === coId) _tierVilla = null; }
    else _tierVilla = coId;
    return tier;
  }

  let _lastKey = '';
  let _rendering = false;
  let _lastRender = 0;

  // 24.11.2026 (Agnar: AFSL.-reitur blikkar 7–10 s við innslátt): change+blur á
  // ._ctc-line-disc kölluðu render() sem rifur ALLA töfluna með innerHTML. Á meðan
  // Tab/smellur færist fókus á NÆSTA afsláttarreit — gamla vörnin náði aðeins yfir
  // nótu-/skoðunarreiti — svo teikningin drap reitinn undan bendlinum, Stodugt
  // endurheimti fókus, og púls/_lastKey='' endurteiknaði aftur. Sama mynstur og
  // 153 erAdSkrifa / teiknaEftirInnslatt: bíða með endurteikningu þar til fókus
  // er kominn ÚT úr kostnaðarreitunum; input-hlustarar vista áfram í trip-state.
  const KOSTNAD_REITIR = '._ctc-line-disc,._ctc-extra-disc,._ctc-line-price,._ctc-extra-qty,._ctc-extra-price,#_ctc-discount,#_ctc-drive,#_ctc-drive-qty,#_ctc-skyrslu,#_ctc-notes-ta,#_ctc-athskyrsla,#_ctc-skodun,#_ctc-manudur,#_ctc-dags,#_ctc-invtext';
  function erAdSkrifaKostnad() {
    const ae = document.activeElement;
    if (!ae || !ae.closest) return false;
    if (!ae.closest('#_ctc-section, #_ctc-notes')) return false;
    try { return !!(ae.matches && ae.matches(KOSTNAD_REITIR)); } catch (_) { return false; }
  }
  let _eftirInnslatt = false;
  function teiknaEftirInnslatt() {
    if (_eftirInnslatt) return;
    _eftirInnslatt = true;
    const kveikt = () => {
      if (erAdSkrifaKostnad()) return; // fór í annan kostnaðarreit — bíða áfram
      document.removeEventListener('focusout', seinna, true);
      _eftirInnslatt = false;
      _lastKey = '';
      render();
    };
    const seinna = () => setTimeout(kveikt, 60); // focusout kemur ÁÐUR en nýi reiturinn fær fókus
    document.addEventListener('focusout', seinna, true);
    setTimeout(kveikt, 60); // blur á síðasta reit: enginn næsti focusout innan section
  }

  // 24.09 kvöld (Agnar: „klikkað hopp og margar útgáfur að loadast á sama tíma … koma örugglega
  // 5 mismunandi layout á 1-2 sekúndum" — akstur 1 → 2). Mælt: ein breyting kveikti render() TVISVAR
  // (change OG blur á sama reit), hvert kall sótti tækin úr Supabase og skipti töflunni út með
  // innerHTML; þar á milli hnikaði 328-platan (#_uv-strip) nth-of-type-stílum 412 til og frá.
  // Hér: öll köll innan 60 ms renna saman í EITT, og kall sem kemur meðan teiknað er bíður
  // og keyrir einu sinni á eftir. renderImpl() er gamla fallið óbreytt.
  let _rTimer = 0, _rRunning = null, _rAgain = false, _rWaiters = [];
  function render() {
    return new Promise(resolve => {
      _rWaiters.push(resolve);
      clearTimeout(_rTimer);
      _rTimer = setTimeout(async () => {
        if (_rRunning) { _rAgain = true; return; }
        const waiters = _rWaiters; _rWaiters = [];
        _rRunning = (async () => {
          try { await renderImpl(); } catch (e) { console.error('[129] render', e); }
        })();
        await _rRunning;
        _rRunning = null;
        waiters.forEach(w => { try { w(); } catch (_) {} });
        if (_rAgain) { _rAgain = false; render(); }
      }, 60);
    });
  }
  async function renderImpl() {
    const main = document.getElementById('companies-main');
    if (!main) return;
    // Don't re-render while the user is typing in a cost / trip field — a
    // rebuild would wipe in-progress text and flash the AFSL./PER STK cells.
    // The field's own input listener keeps tripState current; render runs
    // again once they leave the cost fields (teiknaEftirInnslatt).
    if (erAdSkrifaKostnad()) { teiknaEftirInnslatt(); return; }
    const coId = getCompanyId();
    const coNafn = getCompanyName();
    if (!coId || !coNafn) return;

    const units = await fetchUnits(coNafn, coId);
    // Munaðarlausar raðir (fyrirtaeki_id NULL) bera aðeins nafnið — þær eiga
    // áfram heima hjá félaginu og mega ekki detta út við skiptin hér að ofan.
    // Skyndiminnið skilar þeim þegar í fyrstu tölu (_fromCache). Seinni gangan
    // er aðeins net-leiðin og má ekki fletta uttaeki aftur þegar cache er til.
    if (coId != null && !units._fromCache) {
      const munadarlaus = (await fetchUnits(coNafn, null)).filter(u => u.fyrirtaeki_id == null);
      const seen = new Set(units.map(u => u.id));
      munadarlaus.forEach(u => { if (!seen.has(u.id)) units.push(u); });
    }
    // 29.09.2026 (Agnar: rukka „aðeins á verkbeiðninni"): tæki sem fór á verkstæði í verkbeiðni (122 Sækja inn) —
    // eða var skilað úr henni nýlega — er rukkað á verkbeiðninni (R-…) og telst EKKI aftur hér. Áður las
    // _normStatus 'loaned' sem virkt: 5 hlaðin tæki á R-001050 (42.050 kr) stóðu líka hér sem yfirferð.
    // Taflan fær eina gráa skýringarlínu (einn reitur — 165 scrapeCostRows sleppir < 6 reitum).
    let _averk = [];
    if (window.VerkTenging && typeof VerkTenging.ensure === 'function') {
      try {
        await VerkTenging.ensure(units.map(u => u.id));
        _averk = units.filter(u => VerkTenging.rukkadA(u.id));
        if (_averk.length) {
          const ut = new Set(_averk.map(u => u.id));
          for (let i = units.length - 1; i >= 0; i--) if (ut.has(units[i].id)) units.splice(i, 1);
        }
      } catch (_) { _averk = []; }   // netvilla: taflan eins og áður frekar en engin
    }
    const _averkLina = () => {
      if (!_averk.length) return '';
      const per = {};
      _averk.forEach(u => { const s = VerkTenging.stada(u.id); const k = (s && s.num) || '?'; per[k] = (per[k] || 0) + 1; });
      const txt = Object.keys(per).map(k => per[k] + ' á ' + k).join(' · ');
      return '<tr><td colspan="7" style="padding:6px 10px;font-size:12px;color:#5b6472;font-style:italic;border-top:1px dashed #cbd5e1">' +
        'Á verkstæði: ' + _averk.length + ' tæki rukkuð á verkbeiðni (' + esc(txt) + ') — ekki talin hér</td></tr>';
    };
    const services = await loadServices();
    await loadTengingar();   // papp 410 — skráð tenging trompar nafnaleit
    const tier = await loadTierFor(coId);
    // 21.09.2026 (úttekt): á meðan beðið var eftir gögnunum gat notandinn opnað
    // ANNAÐ fyrirtæki — þá málaðist kostnaðartafla félags A inn á síðu félags B.
    // Sé fyrirtækið á skjánum ekki lengur það sem lesið var í upphafi er hætt
    // ÁÐUR en nokkuð er skrifað í DOM; _lastKey er núllað svo næsta maybeRender
    // teikni rétt félag.
    if (getCompanyId() !== coId) { _lastKey = ''; return; }
    const tripState = loadTripState(coId);
    const tierFastFor = (product) => {
      if (!tier || !window.DiscountEngine || !product) return null;
      try {
        const cat = DiscountEngine.classifyItem({ id: product.id, nafn: product.nafn, flokkur: product.flokkur });
        return DiscountEngine.tierFast(tier, cat, { id: product.id, nafn: product.nafn, flokkur: product.flokkur });   // 16.12.2026: sérverð línunnar (578) gengur framar flokknum
      } catch (_) { return null; }
    };
    // 2026-08-24 (Center Hótel — hóps-PRÓSENTUR skiluðu sér ekki í úttektina):
    // hópsverð per línu-flokk (t.d. Center: Hleðsla −20%, Yfirferð −10%, Brunaslöngur
    // −32%). Áður var AÐEINS hardware_purchase-prósentan (tierHwPct) fyllt í Afsl.-
    // reitinn — og bara á Ný tæki/Vöru-línur — svo þjónustulínurnar (Hleðsla/Yfirferð/
    // Brunaslöngur) sátu á 0% þótt hópurinn ætti prósentu á þeim. Núna fær hver lína
    // prósentu SÍNS eigin flokks (nákvæmlega eins og DiscountEngine gerir í Sölu).
    // Fast hópsverð trompar áfram (tierMark); handvirkur afsláttur/verð trompar líka.
    const tierPctFor = (product) => {
      if (!tier || !window.DiscountEngine || !product) return null;
      try {
        const cat = DiscountEngine.classifyItem({ id: product.id, nafn: product.nafn, flokkur: product.flokkur });
        const p = DiscountEngine.tierPct(tier, cat, { id: product.id, nafn: product.nafn, flokkur: product.flokkur });
        return (p != null && p > 0) ? p : null;
      } catch (_) { return null; }
    };
    const tierHwPct = (tier && window.DiscountEngine) ? DiscountEngine.tierPct(tier, 'hardware_purchase') : null;
    const tierBadgeObj = { notes: 'Afsláttarhópur „' + ((tier && tier.tier_name) || '') + '" — fast samningsverð án vsk (handvirk breyting hér trompar)' };
    // 2026-05-19: defaults for in-service Fyrirtækjaþjónustu customers —
    //   Akstur:      3600 kr ex VSK (× 1 — multiplier 2 = 7200) [3600 frá 2026-08-17, var 3000]
    //   Skýrslugerð: 5600 kr ex VSK [5600 frá 2026-08-17, var 3500]
    // Only seeded when the entry is brand new (=== undefined). User can
    // clear them to 0 in the inputs if not applicable for a given trip.
    const _D = window.SlokkVisitDefaults;
    const driveCost      = (tripState.drive      != null) ? Number(tripState.drive)      : _D.akstur;
    const driveQty       = (tripState.driveQty   != null) ? Math.max(0, Number(tripState.driveQty)) : _D.driveQty;
    const skyrslugerdEx  = (tripState.skyrslugerd != null) ? Number(tripState.skyrslugerd) : _D.skyrslugerd;
    // 2026-06: afsláttur (%) á heildina — dregst af án-vsk og vsk hlutfallslega.
    // 2026-07-29 (Agnar: „sjálfvirkur afsláttur kemur heldur ekki inn þar"):
    // fyrirtæki með fastan afslátt (fyrirtaeki.afslattur_pct — settur á
    // fyrirtækisspjaldinu, patch 255) fékk hann sjálfkrafa í Sölu EN ekki hér,
    // svo úttektarreikningurinn fór út á fullu verði. Nú er hann SJÁLFGEFINN
    // þegar ferðin hefur engan afslátt skráðan; handvirkt gildi (líka 0)
    // trompar áfram, svo hægt sé að fella hann niður fyrir eina heimsókn.
    // 2026-08-17 (afsláttur týndist á reikningi — Vélrás): EIN sameiginleg
    // skilgreining á virka heildarafslættinum. Taflan hér OG reikningsleiðin
    // (165 collectVisit) nota báðar window.CtcDiscount.effectivePct — áður
    // hafði BARA taflan fyrirtækja-fallbackið (sett 2026-07-29) svo hún sýndi
    // −20% en reikningurinn fór út á fullu verði nema % væri handslegin.
    window.CtcDiscount = window.CtcDiscount || {
      companyPct(cid) {
        try {
          const c = ((window.Companies && Companies.list) || []).find(x => +x.id === +cid);
          return c ? Math.max(0, Math.min(100, Number(c.afslattur_pct) || 0)) : 0;
        } catch (_) { return 0; }
      },
      // Handvirkt gildi í ferðinni (líka 0) trompar; annars fasti fyrirtækjaafslátturinn.
      effectivePct(cid, ts) {
        ts = ts || {};
        return (ts.discount_pct != null)
          ? Math.max(0, Math.min(100, Number(ts.discount_pct) || 0))
          : this.companyPct(cid);
      }
    };
    const discountPct    = window.CtcDiscount.effectivePct(coId, tripState);
    // 2026-05-21: manual line items added via "+ Bæta við vöru eða þjónustu".
    // Each: {id, name, qty, unit_price_ex_vat, vsk_pct, vorur_id?, disc_pct?}.
    const extras = Array.isArray(tripState.extras) ? tripState.extras : [];
    // 2026-07-08: afsláttur (%) á HVERN lið (ósk Agnars). Geymt í trip-state:
    // þjónustulínur í line_disc (lykill 'svc|<tegund>|<stærð>|<kind>'), extras
    // á extra-hlutnum sjálfum (disc_pct). Per-stk verðið sýnist ÓBREYTT; línu-
    // samtalan = fjöldi × round(verð × (1−afsl%)) — sama stærðfræði og reikningurinn
    // (165 scrapeCostRows/buildLinur) notar svo tölurnar stemma alls staðar.
    //
    // 24.11.2026 (Nesdekk 126.071 vs 126.068): verðlistinn geymir aura-float
    // (t.d. Léttvatn 6 kg = 11677.42). PER STK-reiturinn sýnir Math.round → 11677,
    // en útreikningurinn hér notaði floatið beint → round(11677.42×0,85)=9926 á meðan
    // reikningsleiðin (165) las 11677 úr reitnum → 9925. 2 stk = 2 kr + VSK = 3 kr
    // MISRÆMI. ISK eru heiltölur — námundum einingarverð ÁÐUR en afsláttur er reiknaður,
    // sama tala og notandinn sér í reitnum.
    const lineDisc = (tripState.line_disc && typeof tripState.line_disc === 'object') ? tripState.line_disc : {};
    const clampPct = v => Math.max(0, Math.min(100, parseFloat(String(v == null ? '' : v).replace(',', '.')) || 0));
    const discFor = key => clampPct(lineDisc[key]);
    const discUnitOf = (unitPrice, d) => {
      const u = Math.round(Number(unitPrice) || 0);
      return d > 0 ? Math.round(u * (1 - d / 100)) : u;
    };
    // Afsl.-reitur í línu (autt = enginn afsláttur).
    const discCell = (key, d) =>
      '<td style="padding:7px 6px;text-align:center;white-space:nowrap">' +
        '<input class="_ctc-line-disc" data-lk="' + esc(key) + '" type="number" min="0" max="100" step="1" inputmode="numeric" value="' + (d > 0 ? d : '') + '" placeholder="0" ' +
        'style="width:44px;padding:3px 5px;border:1px solid #cbd5e1;border-radius:5px;font:inherit;font-size:12px;text-align:right;background:#fff;-moz-appearance:textfield"><span style="font-size:11px;color:#94a3b8">%</span>' +
      '</td>';

    // 2026-07-31: PER STK verðið er RITANLEGT — bara fyrir ÞESSA úttekt/heimsókn
    // (Agnar: „breyta verðinu í skýrslunni … bara akkúrat þessi skýrsla"). Geymt
    // í trip-state `line_price` með SAMA lykli og line_disc (svc|<tegund>|<stærð>
    // |<kind>) svo það lifir endurhleðslu og samstillist gegnum 227 skýja-spegilinn.
    // BREYTIR ALDREI `vörur.verd_an_vsk` (búðar-verðinu) né fyrirtækja-yfirverði —
    // sjálfgefna gildið kemur þaðan en yfirskrift situr aðeins á ferðinni.
    // Afsláttur (%) leggst OFAN Á þetta verð, nákvæmlega eins og áður.
    const linePrice = (tripState.line_price && typeof tripState.line_price === 'object') ? tripState.line_price : {};
    const priceFor = (key, def) => {
      const v = linePrice[key];
      const raw = (v != null && v !== '' && isFinite(+v)) ? Math.max(0, +v) : def;
      return Math.round(Number(raw) || 0);
    };
    // Ritanlegur PER STK-reitur (forfylltur búðar-/yfir-verði). 💰 = fyrirtækja-yfirverð
    // var sjálfgefna gildið (uppruna-merki; hverfur ekki þótt notandinn breyti tölunni).
    const priceCell = (key, defUnit, override) =>
      '<td style="padding:7px 10px;text-align:right;white-space:nowrap">' +
        '<input class="_ctc-line-price" data-lk="' + esc(key) + '" data-def="' + Math.round(Math.max(0, +defUnit || 0)) + '" type="number" min="0" step="1" inputmode="numeric" value="' + Math.round(priceFor(key, defUnit)) + '" ' +
        'style="width:96px;padding:4px 8px;border:1px solid #cbd5e1;border-radius:5px;font:inherit;font-size:12px;text-align:right;background:#fff;font-variant-numeric:tabular-nums;-moz-appearance:textfield"><span style="font-size:11px;color:#94a3b8"> kr</span>' +
        (override ? ' <span title="' + esc(override.notes || '') + '" style="margin-left:2px;padding:1px 5px;background:#fef9c3;color:#854d0e;border:1px solid #fde047;border-radius:99px;font-size:9px;font-weight:700">💰</span>' : '') +
      '</td>';

    // Aggregate by type+size, AND split count by chosen kind.
    // 2026-05-19: normalize type-family so "ABC Duft", "PFC Duft", and "Duft"
    // all bucket together — they are billed identically (the brand prefix is
    // just a label, the service price is the same Hleðsla/Yfirferð Duft).
    // Same for CO₂ vs "CO2", Léttvatn vs "ABF Léttvatn", etc.
    const agg = {};
    units.forEach(u => {
      const typeNorm = normalizeTypeFamily(u.type);
      const key = typeNorm + '|' + (u.size || '');
      if (!agg[key]) agg[key] = { key, type: typeNorm, size: u.size || '', hledsla: 0, yfirferd: 0, nyitt: 0, onytt: 0, skip: 0 };
      const choice = onyttAfhent(u) ? 'onytt' : getUnitChoice(coId, u.id, u.type);
      if (choice === 'hledsla') agg[key].hledsla++;
      else if (choice === 'yfirferd') agg[key].yfirferd++;
      else if (choice === 'nyitt') agg[key].nyitt++;
      // 28.09.2026 (Agnar): ónýtt tæki var yfirfarið — vinnan var unnin og er
      // rukkuð á yfirferðarverði. Áður datt það í `skip` og hvarf af reikningnum.
      // 23.12.2026 (Agnar: „Já, rukka yfirferð"): gildir líka um tæki sem var dæmt ónýtt á
      // verkstæðinu og sótt þaðan (269 setur status='onytt') — sjá onyttAfhent í fetchUnits.
      else if (choice === 'onytt') agg[key].onytt++;
      else agg[key].skip++;
    });
    const groups = Object.values(agg)
      .filter(g => g.hledsla + g.yfirferd + g.nyitt + g.onytt + g.skip > 0)
      .sort((a, b) => (b.hledsla + b.yfirferd + b.nyitt + b.onytt) - (a.hledsla + a.yfirferd + a.nyitt + a.onytt));

    // 2026-05-20: blue notes box above the green cost section — free-text
    // for the visit (e.g. "Bára vill skipta öllum á neðri hæð"). Persisted in
    // the trip-state localStorage so it survives reload.
    let notesBox = main.querySelector('#_ctc-notes');
    if (!notesBox) {
      notesBox = document.createElement('div');
      notesBox.id = '_ctc-notes';
      // 2026-06-12 (Todoist): notes-boxið og Heildarkostnaður runnu áður sem
      // tvö aðskilin spjöld — nú efri helmingur af EINU samfelldu spjaldi
      // (engin neðri brún/radius hér; section tekur við fyrir neðan).
      notesBox.style.cssText =
        'margin:22px 0 0;padding:12px 16px 10px;background:var(--surface2);border:1px solid var(--brd);border-bottom:none;border-radius:12px 12px 0 0;box-shadow:0 1px 3px rgba(0,0,0,.04)';
      // Insert before the existing cost section if it already exists, so the
      // notes box always appears ABOVE Heildarkostnaður. Guard: patch 224 may
      // have relocated #_ctc-section into the right-column slot (#_ctc-slot), so
      // it's no longer a direct child of main — insertBefore would THROW
      // (NotFoundError) and abort render() before the total is set. Only use it
      // when the section really is a child of main; otherwise append.
      const existingSection = main.querySelector('#_ctc-section');
      if (existingSection && existingSection.parentNode === main) main.insertBefore(notesBox, existingSection);
      else main.appendChild(notesBox);
    }
    const tripNotes = (tripState.notes != null) ? String(tripState.notes) : '';
    const athSkyrslaBox = (tripState.athugasemdir_skyrsla != null) ? String(tripState.athugasemdir_skyrsla) : '';
    // 01.10.2026 (hopp): boxið var endurbyggt með innerHTML við HVERJA endurreiknun (hvert hak, hvert val) — tveir
    // nýir textareitir, hæðin flökti (mælt 362 → 304 → 354 → 352 → 362 px) og hægri dálkurinn hoppaði. Nú er það
    // byggt EINU SINNI; síðan eru aðeins gildin uppfærð, og aldrei í reit sem verið er að skrifa í.
    if (notesBox.dataset.byggt === '1') {
      [['#_ctc-notes-ta', tripNotes], ['#_ctc-athskyrsla', athSkyrslaBox]].forEach(([sel, v]) => {
        const ta = notesBox.querySelector(sel);
        if (ta && document.activeElement !== ta && ta.value !== v) ta.value = v;
      });
    } else {
    notesBox.dataset.byggt = '1';
    notesBox.innerHTML =
      '<div style="display:flex;align-items:center;gap:6px;margin-bottom:4px">' +
        '<div style="font-size:12.5px;color:var(--ink2);font-weight:700;text-transform:uppercase;letter-spacing:.05em">📝 Upplýsingar um úttekt</div>' +
      '</div>' +
      '<textarea id="_ctc-notes-ta" rows="4" placeholder="t.d. „Bára vill skipta öllum á neðri hæð" · „Hringja í Jón fyrir komu" · „Setja inn nýtt 6 kg ABC Duft"" ' +
        'style="width:100%;padding:8px 10px;border:1px solid #b4bcc8;border-radius:7px;font:inherit;font-size:13px;line-height:1.45;resize:vertical;box-sizing:border-box;background:#fff;color:#0f172a;box-shadow:inset 0 1px 2px rgba(15,23,42,.06);min-height:92px">' +
        esc(tripNotes) +
      '</textarea>' +
      // 2026-06-10: report-only Athugasemdir, grouped here with the notes.
      '<div style="font-size:12px;color:var(--ink2);font-weight:600;margin:8px 0 3px">✍ Athugasemdir á skýrslu <span style="font-weight:400;color:var(--ink3)">(sést í „Athugasemdir" á úttektarskýrslunni, ekki á reikningnum)</span></div>' +
      '<textarea id="_ctc-athskyrsla" rows="2" placeholder=" " ' +
        'style="width:100%;padding:8px 10px;border:1px solid #b4bcc8;border-radius:7px;font:inherit;font-size:13px;line-height:1.45;resize:vertical;box-sizing:border-box;background:#fff;color:#0f172a;box-shadow:inset 0 1px 2px rgba(15,23,42,.06)">' +
        esc(athSkyrslaBox) +
      '</textarea>';
    }

    let section = main.querySelector('#_ctc-section');
    if (!section) {
      section = document.createElement('div');
      section.id = '_ctc-section';
      // Neðri helmingur sama spjalds og _ctc-notes — dashed lína skilur að.
      section.style.cssText =
        'margin:0 0 26px;padding:14px 18px 18px;background:var(--surface2);border:1px solid var(--brd);border-top:1px dashed #bbf7d0;border-radius:0 0 12px 12px;box-shadow:0 1px 3px rgba(0,0,0,.04)';
      main.appendChild(section);
    }

    if (!groups.length) {
      section.innerHTML = '<div style="font-size:13px;color:var(--ink2);font-weight:700">💵 Heildarkostnaður næstu þjónustu</div>' +
        '<div style="padding:14px 0;color:#94a3b8;font-style:italic">' +
          (_averk.length ? 'Öll ' + _averk.length + ' tækin eru rukkuð á verkbeiðni — kostnaður ársskoðunar er 0 kr.' : 'Engin skráð tæki — kostnaður er 0 kr.') + '</div>';
      return;
    }

    let totalSubEx = 0;
    let totalVsk = 0;
    // 2026-07-29 (regla Agnars): sérverðslínur (💰 tilboðsverð) eru endanlegt
    // verð — heildar-afslátturinn leggst EKKI á þær. Söfnum grunni þeirra hér.
    let overrideSubEx = 0, overrideVsk = 0;
    let unmatched = [];
    const rows = [];

    // Sizeless service families (Brunaslanga, Reykskynjari, Eldvarnateppi…) have
    // a single "Yfirferð X" service with NO size. Matching with the unit's size
    // (e.g. "30 m") dilutes the token score below the 0.5 threshold, so the unit
    // wrongly falls through to the new-unit (Vara) price — i.e. it bills as a
    // brand-new tæki. Drop the size for these when looking up the service price.
    // 2026-06-22: Léttvatn / Froða / ABF are single-price in the verðlista — there
    // is ONE "Léttvatnstæki yfirferð/hleðsla" (no per-size variant), so a unit size
    // like "6-9 ltr" must NOT dilute the token-match below the 0.5 threshold (it was
    // landing on "⚠ Engin matchandi þjónusta"). Treat them as sizeless like Brunaslanga.
    const SIZELESS_SVC = /léttv|lettv|abf|froð|frod|brunaslang|brunaslöng|brunaslong|hose|reykskynj|hitaskynj|smoke|teppi|blanket/i;
    groups.forEach(g => {
      // 2026-07-31: reykskynjari-afbrigði (stærð = batterís/langlífis/samtengjanlegir)
      // → BEINT á Sölu-vöruna (Reykskynjari / Reykskynjari 2 / Reykskynjari 3), rukkað
      // á búðarverði × heildar-fjölda (hleðsla+yfirferð+nýtt). PER STK ritanlegt + afsl.
      // eins og aðrar línur. Venjulegt reykskynjari (án afbrigðis) fer óbreytt neðar.
      // 24.09: SKRÁÐ tenging (410) trompar afbrigðis-vörpunina — Agnar skráði
      // „Reykskynjari|Batterís|yfirferd" og sá enga breytingu, því þessi grein hljóp
      // fram fyrir. Sé tenging skráð fyrir hvora þjónustuna fer hópurinn venjulegu
      // leiðina (ein lína per þjónustu, punktur á skráðu); afbrigðið er þá varaleið.
      const reykSkrad = skradVara(g.type, g.size, 'yfirferd', services) || skradVara(g.type, g.size, 'hledsla', services);
      const reykP = reykSkrad ? null : reykVariantProduct(g.type, g.size, services);
      if (reykP) {
        const total = g.hledsla + g.yfirferd + g.nyitt;
        if (total > 0) {
          const override = findOverride(coId, reykP.nafn);
          let unitPrice = override ? +override.price_ex_vat : +reykP.verd_an_vsk;
          const vskPct = override ? (+override.vsk_pct || 24) : (+reykP.vsk_prosenta || 24);
          let tierMark = null;
          if (!override) { const tf = tierFastFor(reykP); if (tf != null && tf <= unitPrice) { unitPrice = tf; tierMark = tierBadgeObj; } }
          const dKey = 'svc|' + g.type + '|' + g.size + '|reyk';
          let dPct = discFor(dKey);
          let tierPctMark = false;
          if (!dPct && !tierMark && !override) { const tp = tierPctFor(reykP); if (tp != null) { dPct = tp; tierPctMark = true; } }
          const effUnit = priceFor(dKey, unitPrice);
          const subEx = discUnitOf(effUnit, dPct) * total;
          const vskKr = subEx * (vskPct / 100);
          totalSubEx += subEx;
          totalVsk += vskKr;
          if (override || tierMark || tierPctMark) { overrideSubEx += subEx; overrideVsk += vskKr; }
          rows.push('<tr>' +
            '<td style="padding:7px 10px;font-size:13px;color:#0f172a;' + typeBorder(g.type) + '">' + esc(g.type) + (g.size ? ' / ' + esc(g.size) : '') +
              '<div style="font-size:11px;color:#64748b">' + esc(reykP.nafn) + tengHnappur(g.type, g.size) + (!(effUnit > 0) ? verdVantar(reykP) : '') + '</div></td>' +
            '<td style="padding:7px 10px;text-align:center;font-weight:600;font-variant-numeric:tabular-nums">' + total + '</td>' +
            '<td style="padding:7px 10px"><span style="padding:2px 8px;border-radius:4px;font-size:11px;font-weight:600;background:#e0e7ff;color:#3730a3">Reykskynjari</span></td>' +
            priceCell(dKey, unitPrice, override || tierMark) +
            '<td style="padding:7px 10px;text-align:center;font-size:12px;color:#475569">' + vskPct + '%</td>' +
            discCell(dKey, dPct) +
            '<td style="padding:7px 10px;text-align:right;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap">' + fmtKr(subEx) + (dPct > 0 ? '<div style="font-size:10px;color:#b91c1c;font-weight:600">−' + dPct + '%</div>' : '') + '</td>' +
          '</tr>');
        }
        if (g.skip > 0) {
          rows.push('<tr style="opacity:.55">' +
            '<td style="padding:5px 10px;font-size:12px;color:#94a3b8;' + typeBorder(g.type) + '">' + esc(g.type) + (g.size ? ' / ' + esc(g.size) : '') + '</td>' +
            '<td style="padding:5px 10px;text-align:center;font-size:12px;color:#94a3b8">' + g.skip + '</td>' +
            '<td style="padding:5px 10px"><span style="padding:1px 6px;border-radius:4px;font-size:10px;font-weight:600;background:#f1f5f9;color:#64748b">Sleppt</span></td>' +
            '<td colspan="4" style="padding:5px 10px;color:#94a3b8;font-size:11px;font-style:italic">(Ekki í þessari ferð)</td>' +
          '</tr>');
        }
        return;
      }
      const matchSize = SIZELESS_SVC.test(g.type) ? '' : g.size;
      const matching = findMatchingServices(g.type, matchSize, services, g.size);
      // Skráð tenging (410) á að gilda LÍKA þegar nafnaleitin finnur ekkert —
      // annars hlypi endurnýjunar-varaleiðin fram fyrir hana.
      const skradH = skradVara(g.type, g.size, 'hledsla', services);
      const skradY = skradVara(g.type, g.size, 'yfirferd', services);
      const skradTil = (skradH && skradH !== 'ekki_rukka') || (skradY && skradY !== 'ekki_rukka');
      if (!matching.length && !skradTil && (g.hledsla > 0 || g.yfirferd > 0)) {
        // Fallback: try replacement product (Eldvarnateppi, Reykskynjari etc.)
        const replacement = findReplacementProduct(g.type, g.size, services);
        if (replacement) {
          const override = findOverride(coId, replacement.nafn);
          let unitPrice = override ? +override.price_ex_vat : +replacement.verd_an_vsk;
          const vskPct = override ? (+override.vsk_pct || 24) : (+replacement.vsk_prosenta || 24);
          let tierMark = null;
          if (!override) { const tf = tierFastFor(replacement); if (tf != null && tf <= unitPrice) { unitPrice = tf; tierMark = tierBadgeObj; } }
          const total = g.hledsla + g.yfirferd;
          const dKey = 'svc|' + g.type + '|' + g.size + '|vara';
          let dPct = discFor(dKey);
          let tierPctMark = false;
          if (!dPct && !tierMark && !override && tierHwPct != null && tierHwPct > 0) { dPct = tierHwPct; tierPctMark = true; }
          const effUnit = priceFor(dKey, unitPrice);
          const subEx = discUnitOf(effUnit, dPct) * total;
          const vskKr = subEx * (vskPct / 100);
          totalSubEx += subEx;
          totalVsk += vskKr;
          if (override || tierMark || tierPctMark) { overrideSubEx += subEx; overrideVsk += vskKr; }
          rows.push('<tr>' +
            '<td style="padding:7px 10px;font-size:13px;color:#0f172a;' + typeBorder(g.type) + '">' + esc(g.type) + ' / ' + esc(g.size) +
              '<div style="font-size:11px;color:#64748b">' + esc(replacement.nafn) + '</div></td>' +
            '<td style="padding:7px 10px;text-align:center;font-weight:600;font-variant-numeric:tabular-nums">' + total + '</td>' +
            '<td style="padding:7px 10px"><span style="padding:2px 8px;border-radius:4px;font-size:11px;font-weight:600;background:#f3e8ff;color:#6b21a8">Vara</span></td>' +
            priceCell(dKey, unitPrice, override || tierMark) +
            '<td style="padding:7px 10px;text-align:center;font-size:12px;color:#475569">' + vskPct + '%</td>' +
            discCell(dKey, dPct) +
            '<td style="padding:7px 10px;text-align:right;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap">' + fmtKr(subEx) + (dPct > 0 ? '<div style="font-size:10px;color:#b91c1c;font-weight:600">−' + dPct + '%</div>' : '') + '</td>' +
          '</tr>');
          return;
        }
        unmatched.push(g);
        rows.push('<tr><td style="padding:7px 10px;font-size:13px;color:#0f172a">' + esc(g.type) + ' / ' + esc(g.size) + '</td>' +
          '<td colspan="6" style="padding:7px 10px;color:#dc2626;font-size:12px;font-style:italic">⚠ Engin matchandi þjónusta í verðlista</td></tr>');
        return;
      }
      // Each kind that has count > 0 gets its own row.
      // 28.09.2026: „onytt" er ekki eigin þjónusta í verðlistanum — hún er YFIRFERÐ
      // á yfirferðarverði, með sínu eigin merki, sínum eigin afsláttarlykli og
      // skýringu á línunni. verdKind ræður öllu verð-uppflettinu; kindKey aðeins
      // merkinu og lyklinum.
      [['hledsla', 'Hleðsla'], ['yfirferd', 'Yfirferð'], ['onytt', 'Ónýtt']].forEach(([kindKey, kindLabel]) => {
        const n = g[kindKey];
        if (!n) return;
        const verdKind = kindKey === 'onytt' ? 'yfirferd' : kindKey;
        const skrad = verdKind === 'hledsla' ? skradH : skradY;
        if (skrad === 'ekki_rukka') {
          // Skráð sem ó-rukkanlegt (410). Sýnt fölt eins og „Sleppt" — lína sem
          // hverfur þegjandi lítur út eins og villa í útreikningnum.
          rows.push('<tr style="opacity:.6">' +
            '<td style="padding:5px 10px;font-size:12px;color:#64748b;' + typeBorder(g.type) + '">' + esc(g.type) + ' / ' + esc(g.size) + '</td>' +
            '<td style="padding:5px 10px;text-align:center;font-size:12px;color:#64748b">' + n + '</td>' +
            '<td style="padding:5px 10px"><span style="padding:1px 6px;border-radius:4px;font-size:10px;font-weight:600;background:#f1f5f9;color:#64748b">' + kindLabel + '</span></td>' +
            '<td colspan="4" style="padding:5px 10px;color:#64748b;font-size:11px;font-style:italic">' + SKRAD_PUNKTUR + ' Skráð: ekki rukkað</td>' +
          '</tr>');
          return;
        }
        // Afbrigðis-vörpun reykskynjara sem varaleið: sé aðeins hin þjónustan skráð
        // má þessi ekki detta þegjandi út (áður: `if (!product) return;`).
        const product = skrad || pickByKind(matching, verdKind) || reykVariantProduct(g.type, g.size, services);
        if (!product) return;
        const override = findOverride(coId, product.nafn);
        let unitPrice = override ? +override.price_ex_vat : +product.verd_an_vsk;
        const vskPct = override ? (+override.vsk_pct || 24) : (+product.vsk_prosenta || 24);
        let tierMark = null;
        if (!override) { const tf = tierFastFor(product); if (tf != null && tf <= unitPrice) { unitPrice = tf; tierMark = tierBadgeObj; } }
        const dKey = 'svc|' + g.type + '|' + g.size + '|' + kindKey;
        let dPct = discFor(dKey);
        let tierPctMark = false;
        // Tóm Afsl.-reit → prósenta hóps-flokksins (Hleðsla/Yfirferð/Brunaslöngur …).
        // Handslegin tala OG fast hópsverð (tierMark) OG sérverð (override) tromp'a.
        if (!dPct && !tierMark && !override) { const tp = tierPctFor(product); if (tp != null) { dPct = tp; tierPctMark = true; } }
        const effUnit = priceFor(dKey, unitPrice);
        const subEx = discUnitOf(effUnit, dPct) * n;
        const vskKr = subEx * (vskPct / 100);
        totalSubEx += subEx;
        totalVsk += vskKr;
        if (override || tierMark || tierPctMark) { overrideSubEx += subEx; overrideVsk += vskKr; }
        rows.push('<tr>' +
          '<td style="padding:7px 10px;font-size:13px;color:#0f172a;' + typeBorder(g.type) + '">' + esc(g.type) + ' / ' + esc(g.size) +
            '<div style="font-size:11px;color:#64748b">' + (skrad ? SKRAD_PUNKTUR : '') + esc(product.nafn) +
              (kindKey === 'onytt' ? esc(ONYTT_SKYRING) : '') + tengHnappur(g.type, g.size) +
              (!(effUnit > 0) ? verdVantar(product) : '') + '</div></td>' +
          '<td style="padding:7px 10px;text-align:center;font-weight:600;font-variant-numeric:tabular-nums">' + n + '</td>' +
          '<td style="padding:7px 10px"><span style="padding:2px 8px;border-radius:4px;font-size:11px;font-weight:600;' +
            (kindKey === 'hledsla' ? 'background:#dcfce7;color:#166534'
             : kindKey === 'onytt' ? 'background:#fee2e2;color:#991b1b'
             : 'background:#dbeafe;color:#1e40af') + '">' +
            kindLabel + '</span></td>' +
          priceCell(dKey, unitPrice, override || tierMark) +
          '<td style="padding:7px 10px;text-align:center;font-size:12px;color:#475569">' + vskPct + '%</td>' +
          discCell(dKey, dPct) +
          '<td style="padding:7px 10px;text-align:right;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap">' + fmtKr(subEx) + (dPct > 0 ? '<div style="font-size:10px;color:#b91c1c;font-weight:600">−' + dPct + '%</div>' : '') + '</td>' +
        '</tr>');
      });
      // 2026-05-20: "Nýtt" row — bill the store price of a brand-new unit.
      // Uses findReplacementProduct (same matcher used for Eldvarnateppi etc.)
      // which looks for non-hleðsla/yfirferð products by type+size tokens.
      if (g.nyitt > 0) {
        // 16.11.2026 (Agnar): skráð Nýtt-tenging (410, lykill tegund|stærð|nyitt) gengur fyrir
        // nafnaleitinni — sama regla og yfirferð/hleðsla. Áður fór nýtt tæki beint í
        // findReplacementProduct og nýr CO₂ 5kg lenti á „Notaðir 5kg CO₂ kútar".
        let newProduct = skradVara(g.type, g.size, 'nyitt', services);
        const nyEkkiRukka = newProduct === 'ekki_rukka';
        if (nyEkkiRukka) newProduct = null;
        else if (!newProduct) newProduct = findReplacementProduct(g.type, g.size, services);
        if (nyEkkiRukka) {
          // Skráð sem lína sem á ekki að rukkast — engin ný-lína (eins og yfirferð/hleðsla).
        } else if (newProduct) {
          const override = findOverride(coId, newProduct.nafn);
          let unitPrice = override ? +override.price_ex_vat : +newProduct.verd_an_vsk;
          const vskPct = override ? (+override.vsk_pct || 24) : (+newProduct.vsk_prosenta || 24);
          let tierMark = null;
          if (!override) { const tf = tierFastFor(newProduct); if (tf != null && tf <= unitPrice) { unitPrice = tf; tierMark = tierBadgeObj; } }
          const dKey = 'svc|' + g.type + '|' + g.size + '|nyitt';
          let dPct = discFor(dKey);
          let tierPctMark = false;
          // Ný tæki: hóps-prósentan á „Ný tæki og vörur" (t.d. Center −20%)
          // fyllir tóma afsláttarreitinn sjálfkrafa — handslegin tala trompar.
          if (!dPct && !tierMark && !override && tierHwPct != null && tierHwPct > 0) { dPct = tierHwPct; tierPctMark = true; }
          const effUnit = priceFor(dKey, unitPrice);
          const subEx = discUnitOf(effUnit, dPct) * g.nyitt;
          const vskKr = subEx * (vskPct / 100);
          totalSubEx += subEx;
          totalVsk += vskKr;
          if (override || tierMark || tierPctMark) { overrideSubEx += subEx; overrideVsk += vskKr; }
          rows.push('<tr>' +
            '<td style="padding:7px 10px;font-size:13px;color:#0f172a;' + typeBorder(g.type) + '">' + esc(g.type) + ' / ' + esc(g.size) +
              '<div style="font-size:11px;color:#64748b">' + esc(newProduct.nafn) + ' <a href="#" data-ctc-vara="' + esc(newProduct.id) + '" title="Opna vöruna í Vörur og þjónusta" style="color:#94a3b8;text-decoration:none;font-size:11px">✎</a>' + (!(effUnit > 0) ? verdVantar(newProduct) : '') + '</div></td>' +
            '<td style="padding:7px 10px;text-align:center;font-weight:600;font-variant-numeric:tabular-nums">' + g.nyitt + '</td>' +
            '<td style="padding:7px 10px"><span style="padding:2px 8px;border-radius:4px;font-size:11px;font-weight:600;background:#f3e8ff;color:#6b21a8">Nýtt</span></td>' +
            priceCell(dKey, unitPrice, override || tierMark) +
            '<td style="padding:7px 10px;text-align:center;font-size:12px;color:#475569">' + vskPct + '%</td>' +
            discCell(dKey, dPct) +
            '<td style="padding:7px 10px;text-align:right;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap">' + fmtKr(subEx) + (dPct > 0 ? '<div style="font-size:10px;color:#b91c1c;font-weight:600">−' + dPct + '%</div>' : '') + '</td>' +
          '</tr>');
        } else {
          rows.push('<tr><td style="padding:7px 10px;font-size:13px;color:#0f172a">' + esc(g.type) + ' / ' + esc(g.size) + '</td>' +
            '<td style="padding:7px 10px;text-align:center;font-weight:600">' + g.nyitt + '</td>' +
            '<td style="padding:7px 10px"><span style="padding:2px 8px;border-radius:4px;font-size:11px;font-weight:600;background:#f3e8ff;color:#6b21a8">Nýtt</span></td>' +
            '<td colspan="4" style="padding:7px 10px;color:#dc2626;font-size:12px;font-style:italic">⚠ Engin matchandi vara í verðlista — bæta við í Vörur og þjónusta</td></tr>');
        }
      }
      if (g.skip > 0) {
        rows.push('<tr style="opacity:.55">' +
          '<td style="padding:5px 10px;font-size:12px;color:#94a3b8;' + typeBorder(g.type) + '">' + esc(g.type) + ' / ' + esc(g.size) + '</td>' +
          '<td style="padding:5px 10px;text-align:center;font-size:12px;color:#94a3b8">' + g.skip + '</td>' +
          '<td style="padding:5px 10px"><span style="padding:1px 6px;border-radius:4px;font-size:10px;font-weight:600;background:#f1f5f9;color:#64748b">Sleppt</span></td>' +
          '<td colspan="4" style="padding:5px 10px;color:#94a3b8;font-size:11px;font-style:italic">(Ekki í þessari ferð)</td>' +
        '</tr>');
      }
    });

    // 2026-05-21: Manual extras rows — rendered above Skýrslugerð/Akstur.
    // Each has inline editable qty + price + a ✕ remove button. Total
    // contributes to subEx/vsk so the SAMTALS at the bottom stays accurate.
    extras.forEach((ex, exIdx) => {
      const exQty   = Math.max(0, Number(ex.qty) || 0);
      const exPrice = Math.max(0, Number(ex.unit_price_ex_vat) || 0);
      const exVskPct = Number(ex.vsk_pct) || 24;
      const exDisc  = clampPct(ex.disc_pct);
      const exSubEx = exQty * discUnitOf(exPrice, exDisc);
      const exVskKr = exSubEx * (exVskPct / 100);
      totalSubEx += exSubEx;
      totalVsk += exVskKr;
      rows.push('<tr style="border-top:1px dashed #bfdbfe;background:#eff6ff">' +
        '<td colspan="2" style="padding:7px 10px;font-size:13px;color:#0f172a">📦 ' + esc(ex.name) + '</td>' +
        '<td style="padding:7px 10px;text-align:center">' +
          '<input class="_ctc-extra-qty" data-i="' + exIdx + '" type="number" min="0" step="1" value="' + exQty + '" ' +
          'style="width:54px;padding:4px 8px;border:1px solid #cbd5e1;border-radius:5px;font:inherit;font-size:12px;text-align:center;background:#fff;font-variant-numeric:tabular-nums;font-weight:700">' +
        '</td>' +
        '<td style="padding:7px 10px;text-align:right">' +
          '<input class="_ctc-extra-price" data-i="' + exIdx + '" type="number" min="0" step="1" value="' + Math.round(exPrice) + '" ' +
          'style="width:90px;padding:4px 8px;border:1px solid #cbd5e1;border-radius:5px;font:inherit;font-size:12px;text-align:right;background:#fff;font-variant-numeric:tabular-nums"> kr' +
        '</td>' +
        '<td style="padding:7px 10px;text-align:center;font-size:12px;color:#475569">' + exVskPct + '%</td>' +
        '<td style="padding:7px 6px;text-align:center;white-space:nowrap">' +
          '<input class="_ctc-extra-disc" data-i="' + exIdx + '" type="number" min="0" max="100" step="1" inputmode="numeric" value="' + (exDisc > 0 ? exDisc : '') + '" placeholder="0" ' +
          'style="width:44px;padding:3px 5px;border:1px solid #cbd5e1;border-radius:5px;font:inherit;font-size:12px;text-align:right;background:#fff"><span style="font-size:11px;color:#94a3b8">%</span>' +
        '</td>' +
        '<td style="padding:7px 10px;text-align:right;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap">' + fmtKr(exSubEx) +
          ' <button class="_ctc-extra-rm" data-i="' + exIdx + '" type="button" title="Eyða línu" ' +
          'style="margin-left:6px;background:none;border:none;color:#94a3b8;cursor:pointer;font-size:15px;line-height:1;padding:0 2px;vertical-align:middle">×</button>' +
        '</td>' +
      '</tr>');
    });

    // 29.09.2026: skýringarlínan um tæki sem rukkast á verkbeiðni (sjá _averk efst í renderImpl).
    if (_averk.length) rows.push(_averkLina());
    // Ein reitur (colspan) — færri en 6 reitir, svo 165 scrapeCostRows sleppir línunni í reikningnum.
    if (_tierVilla === coId) rows.push('<tr><td colspan="7" style="padding:6px 10px;font-size:12px;color:#5b6472;font-style:italic;border-top:1px dashed #cbd5e1">' +
      'Afsláttarhópur náðist ekki — endurhlaða áður en reikningur er gerður</td></tr>');

    // Skýrslugerð + Akstur eru EKKI lengur línur í töflunni — þær eru færðar niður
    // í heildartölu-blokkina sem flex-raðir (reitirnir línast þá upp við Afslátt).
    // Reikningurinn sjálfur (patch 165) bætir þeim við úr trip-state, ekki töflunni.
    totalSubEx += skyrslugerdEx;
    totalVsk += skyrslugerdEx * 0.24;

    const driveSubEx = driveCost * driveQty;
    totalSubEx += driveSubEx;
    totalVsk += driveSubEx * 0.24;

    // Afsláttur dreginn hlutfallslega af án-vsk og vsk (totalSubEx/totalVsk eru
    // brúttó; netto fer í VSK-línu + SAMTALS).
    // Afsláttargrunnur = allt NEMA sérverðslínur (tilboðsverð er endanlegt).
    const discBaseEx  = Math.max(0, totalSubEx - overrideSubEx);
    const discBaseVsk = Math.max(0, totalVsk - overrideVsk);
    const discountEx = discBaseEx * (discountPct / 100);
    const netSubEx   = totalSubEx - discountEx;
    const netVsk     = totalVsk - discBaseVsk * (discountPct / 100);
    // Námunda SAMTALS — sama og fmtKr sýnir og 165 ber saman við (table_total).
    // Án námundunar sat 101670×1,24 = 126070,8 í computed.total; Math.round við
    // birtingu/samanburð gaf 126071, en reikningur með heiltölu-línusummu gat
    // lent á annarri krónu.
    const totalInc   = Math.round(netSubEx + netVsk);
    const activeUnits = units.length - groups.reduce((s, g) => s + g.skip, 0);
    // 2026-07-29 (ósk Agnars): geyma útreiknuðu samtöluna í trip-state svo
    // rekstrarfélags-yfirlitið (175) geti sýnt RAUNVERULEGA „Samtals m. vsk"
    // per byggingu í gullkassanum í stað almennrar áætlunar. Skrifum aðeins
    // þegar talan breytist (annars myndi hver render ýta á cloud-sync 227).
    // 24.12.2026: rukkuð heimsókn (_invoice) heldur þeirri tölu sem var rukkuð — opnun prófílsins má aldrei endurreikna hana.
    // Talan á skjánum fer í minnið svo 165 geti borið nýjan reikning saman við það sem taflan sýnir.
    const _synd = { ex: netSubEx, vsk: netVsk, total: totalInc, units: activeUnits, at: new Date().toISOString().slice(0, 10) };
    window.CtcSyndTala = { coId: String(coId), computed: _synd };
    try {
      const _c = tripState.computed || {};
      if (_c.total !== totalInc || _c.ex !== netSubEx) {
        const _st = loadTripState(coId);
        // 2026-08-17 (agent-villuleit, HIGH): computed-skrifið BJÓ TIL ferð í
        // skýinu við það eitt að OPNA fyrirtæki (tóm ferð ≠ totalInc alltaf) og
        // af-legsteinaði nýkláraðar heimsóknir (finalize → openDetail → render).
        // Vél sem bara horfði varð „nýjasti skrifari" og skyggði á alvöru
        // breytingar annarra véla. Núna skrifast computed AÐEINS þegar ferðin
        // hefur raunverulegt innihald frá notanda.
        // Aðeins heimsókn sem er rukkuð Á ÞESSU ÁRI er frosin; annars stæði samtala fyrra árs áfram eftir áramót.
        const _substance = !(_st._invoice && +_st._invoice.year === new Date().getFullYear()) && !!((_st.units && Object.keys(_st.units).length) ||
          (Array.isArray(_st.extras) && _st.extras.length) || _st._locked ||
          String(_st.notes || '').trim());
        if (_substance) {
          _st.computed = _synd;
          // 2026-08-18: computed er AFLEIDD tala — skrifuð HLJÓÐLÁTT (ekkert
          // _ts-bump, engin skýjaspeglun). Venjulega leiðin endursendi allan
          // ferðahlutinn ferskan við það eitt að opna fyrirtæki, svo stöðnuð
          // vél gekk aftur með gömul föst verð og skýja-hreinsanir héldust
          // aldrei (Center CO₂ 3270). Raunbreytingar notenda fara áfram
          // gegnum venjulegu leiðina og samstillast eðlilega.
          if (window.TripCloudSync && TripCloudSync.silentSet) TripCloudSync.silentSet(coId, _st);
          else saveTripState(coId, _st);
        }
      }
    } catch (_) {}

    // 10.11.2026 (Agnar: „Hákon sjálfgefinn skoðunaraðili alltaf, Elías er hættur"): tómur reitur = Hákon.
    const skodunaradili = (tripState.skodunaradili != null && String(tripState.skodunaradili).trim() !== '')
      ? String(tripState.skodunaradili) : ((window.UttektUndirritun && UttektUndirritun.skodunaradili) || 'Hákon');
    // 2026-06-09: custom inspection date — Agnar wants to bill/report for the
    // actual month the visit happened, not "today". Two free-text fields:
    //   • skodun_manudur  — month label (e.g. "Maí") → "Framkvæmd í Maí 2026"
    //   • skodun_dagsetning — exact date (e.g. "09.06.2026") → invoice right
    //     side "Dagsetning:" + the úttektarskýrsla "yfirfarin" line.
    const skodunManudur = (tripState.skodun_manudur != null) ? String(tripState.skodun_manudur) : '';
    const skodunDags    = (tripState.skodun_dagsetning != null) ? String(tripState.skodun_dagsetning) : '';
    // 2026-06-10: free-text line that prints on the reikningur (the "Vegna…"
    // line), e.g. "Vinna vegna skoðunar á Dalvegi 10". Overrides the default.
    const invoiceText   = (tripState.invoice_text != null) ? String(tripState.invoice_text) : '';
    const _td = new Date();
    const todayDDMM = String(_td.getDate()).padStart(2, '0') + '/' +
      String(_td.getMonth() + 1).padStart(2, '0') + '/' + _td.getFullYear();
    // 2026-08-17 (ósk Agnars): valmöguleikar á reitina þrjá í stað blinds
    // innsláttar — mánuðurinn býður líðandi + tvo síðustu, starfsmenn fasta
    // listann (+ AppSettings.starfsmenn), dagsetningin „í dag" og síðasta dag
    // skráða skoðunarmánaðarins. Native <datalist> — birtist við smell/fókus.
    const MONTHS_IS = ['Janúar','Febrúar','Mars','Apríl','Maí','Júní','Júlí','Ágúst','September','Október','Nóvember','Desember'];
    const _mNow = _td.getMonth(), _yNow = _td.getFullYear();
    let monthOpts = '';
    for (let k = 0; k < 3; k++) {
      const ix = (_mNow - k + 12) % 12;
      const yr = _mNow - k < 0 ? _yNow - 1 : _yNow;
      monthOpts += '<option value="' + MONTHS_IS[ix] + '" label="' + MONTHS_IS[ix] + ' ' + yr + '"></option>';
    }
    const STAFF = ['Hákon', 'Agnar', 'Binni']; // 28.12.2026: Andri og Elías eru hættir (Agnar)
    // 17.09.2026: þögnin hér er RÉTT — þetta eru aðeins TILLÖGUR í <datalist>.
    // Mistakist lesturinn stendur fasti listinn eftir og reiturinn er áfram
    // frjáls innsláttur; ekkert gildi tapast og engin staða verður ósönn.
    try {
      const extra = (window.AppSettings && AppSettings.path && AppSettings.path('starfsmenn')) || [];
      extra.forEach(s => { const n = s && String(s.name || '').trim(); if (n && STAFF.indexOf(n) < 0) STAFF.push(n); });
    } catch (_) {}
    const staffOpts = STAFF.map(n => '<option value="' + esc(n) + '"></option>').join('');
    // Dagsetningar-tillögur: í dag + síðasti dagur skráða mánaðarins (skodun_ym
    // er nákvæmast; annars mánaðarnafnið; sé hann líðandi mánuður er „í dag" nóg).
    let dagsOpts = '<option value="' + todayDDMM + '" label="í dag"></option>';
    (function () {
      let ym = /^(\d{4})-(\d{2})$/.exec(String(tripState.skodun_ym || ''));
      let y = ym ? +ym[1] : _yNow, mIx = ym ? (+ym[2] - 1) : -1;
      if (mIx < 0) {
        const lbl = String(skodunManudur || '').trim().toLowerCase();
        mIx = MONTHS_IS.findIndex(m => m.toLowerCase() === lbl);
        if (mIx > _mNow) y = _yNow - 1;   // t.d. „Desember" valinn í janúar
      }
      if (mIx >= 0 && !(y === _yNow && mIx === _mNow)) {
        const last = new Date(y, mIx + 1, 0).getDate();
        dagsOpts += '<option value="' + String(last).padStart(2, '0') + '/' + String(mIx + 1).padStart(2, '0') + '/' + y +
          '" label="síðasti dagur ' + MONTHS_IS[mIx].toLowerCase() + '"></option>';
      }
    })();
    // 24.09 kvöld (Agnar: „rosaleg hopp og vesen þarna ef maður slær eitthvað inn"):
    // change/blur á Per stk og Afsl. endurteiknar ALLA töfluna með innerHTML — reiturinn sem
    // fókusinn var á leiðinni í (Tab) dó með gamla trénu og skrunstaðan fór. CLAUDE.md
    // Stöðugt viðmót: Stodugt.vernda(section) geymir skrun, fókus (sami klasi + sæti) og
    // textaval og skilar þeim strax á eftir, í sama tifi — engin millistaða sést.
    const _aftur = (window.Stodugt && Stodugt.vernda) ? Stodugt.vernda(section) : null;
    // Stöðuplatan (#_uv-strip, papp 328) er AÐSKOTAHNÚTUR í þessu spjaldi: hún situr sem barn nr. 2
    // og 412 stílar spjaldið eftir nth-of-type barnanna. Dæi hún með innerHTML kæmi hún ~120 ms
    // síðar aftur og hnikaði öllum stílum í millitíðinni — það var eitt af „fimm útlitunum".
    // Hún er tekin til hliðar og sett strax aftur á sinn stað, með innihaldi (153/385-reglan:
    // aðskotahnútar standa).
    const _strip = section.querySelector('#_uv-strip');
    // Sama gildir um Vista/Klára-stikuna (._vw-bar, papp 165) sem hangir neðst: hún kom aftur
    // ~sekúndu síðar og var enn eitt „útlitið". Fer aftur neðst, samstundis.
    const _vwBar = section.querySelector(':scope > ._vw-bar');
    const _vwTop = section.querySelector('._vw-topbtn');   // B44: „Úttekt búin / í Vinnslu“ (165) situr í hausnum
    // 01.10.2026 (hopp): spjaldið heldur fyrri hæð sem lágmarki meðan nýja efnið er lagt í það og í tvo ramma á eftir —
    // það sem stendur fyrir neðan í dálkinum færist ekki þótt efnið sé augnablik styttra. Sleppt um leið og málað er.
    const _fyrriH = section.offsetHeight;
    if (_fyrriH > 0) { section.style.minHeight = _fyrriH + 'px'; requestAnimationFrame(() => requestAnimationFrame(() => { section.style.minHeight = ''; })); }
    section.innerHTML =
      '<div style="background:linear-gradient(145deg,#08080a 0%,#26262c 26%,#3a3a41 50%,#19191d 74%,#070709 100%);color:#fff;border-radius:12px;padding:12px 16px;display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px;box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 6px 16px -10px rgba(0,0,0,.6)">' +
        '<div style="font-size:13px;font-weight:800;letter-spacing:.06em;display:flex;align-items:center;gap:7px">🧾 REIKNINGUR</div>' +
        '<div style="font-size:11px;opacity:.78;font-weight:600">' + activeUnits + ' af ' + units.length + ' tæki í ferð</div>' +
      '</div>' +
      // 2026-05-20: Skoðunaraðili (inspector) input + Úttektarskýrsla button.
      // Persisted in tripState so the field stays filled across visits.
      // 2026-06-22: inspector fields as a 3-col grid (labels ABOVE inputs) so the
      // reitir línast upp — áður voru þetta inline-merki sem brotnuðu ósamræmt á
      // mjóa hægri-dálkinum ("boxes don't line up"). Takkar fá sína eigin röð.
      '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:10px">' +
        '<label style="display:flex;flex-direction:column;gap:3px;font-size:10px;font-weight:700;color:var(--ink3);text-transform:uppercase;letter-spacing:.04em">🧑 Skoðunaraðili' +
          '<input id="_ctc-skodun" type="text" list="_ctc-skodun-dl" value="' + esc(skodunaradili) + '" placeholder="t.d. Hákon"' +
            'style="width:100%;box-sizing:border-box;padding:7px 9px;border:1px solid var(--brd);border-radius:7px;font:inherit;font-size:13px;font-weight:400;text-transform:none;letter-spacing:normal;color:#0f172a;background:#fff">' +
        '</label>' +
        '<label style="display:flex;flex-direction:column;gap:3px;font-size:10px;font-weight:700;color:var(--ink3);text-transform:uppercase;letter-spacing:.04em">📅 Framkvæmd' +
          '<input id="_ctc-manudur" type="text" list="_ctc-manudur-dl" value="' + esc(skodunManudur) + '" placeholder="t.d. Maí" ' +
            'style="width:100%;box-sizing:border-box;padding:7px 9px;border:1px solid var(--brd);border-radius:7px;font:inherit;font-size:13px;font-weight:400;text-transform:none;letter-spacing:normal;color:#0f172a;background:#fff">' +
        '</label>' +
        '<label style="display:flex;flex-direction:column;gap:3px;font-size:10px;font-weight:700;color:var(--ink3);text-transform:uppercase;letter-spacing:.04em">Dags.' +
          '<input id="_ctc-dags" type="text" list="_ctc-dags-dl" value="' + esc(skodunDags) + '" placeholder="' + esc(todayDDMM) + '" ' +
            'style="width:100%;box-sizing:border-box;padding:7px 9px;border:1px solid var(--brd);border-radius:7px;font:inherit;font-size:13px;font-weight:400;text-transform:none;letter-spacing:normal;color:#0f172a;background:#fff">' +
        '</label>' +
      '</div>' +
      '<datalist id="_ctc-skodun-dl">' + staffOpts + '</datalist>' +
      '<datalist id="_ctc-manudur-dl">' + monthOpts + '</datalist>' +
      '<datalist id="_ctc-dags-dl">' + dagsOpts + '</datalist>' +
      // 2026-06-22: skipa takkana eins og á mockup-inu — stóri græni Úttektar-
      // skýrslu-takkinn LEFT (flex:1), Vista óklárað RIGHT (flex:0 0 auto, mjór).
      '<div style="display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap">' +
        '<button id="_ctc-skyrsla" type="button" ' +
          'style="flex:1;min-width:180px;padding:8px 14px;background:linear-gradient(145deg,#093a20 0%,#16613a 30%,#1f7a48 52%,#0d4226 76%,#062815 100%);color:#fff;border:1px solid #0a3a20;border-radius:7px;font:inherit;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 1px 2px rgba(0,0,0,.25)">' +
          '📄 Búa til úttektarskýrslu</button>' +
        '<button id="_ctc-vista" type="button" title="Vista óklárað — opnast sjálfkrafa næst, líka í síma" ' +
          'style="flex:0 0 auto;padding:8px 14px;background:#fff;color:var(--ink1);border:1px solid var(--brd);border-radius:7px;font:inherit;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap">' +
          '💾 Vista óklárað</button>' +
        // 2026-08-18 (ósk Agnars): endurreikna-takki sem núllstillir handvirk
        // línu-verð OG línu-afslætti á ferðinni svo ALLT reiknist upp á nýtt frá
        // afsláttarhópi/tilboðsverði/verðlista. Nauðsyn eftir Center-málið: gömul
        // föst verð sátu eftir og hunsuðu hópinn. Snertir EKKI tækjaval/nótur/mánuð.
        '<button id="_ctc-endurreikna" type="button" title="Núllstilla handvirk verð og afslætti á þessari heimsókn — allt reiknast upp á nýtt frá hóp/tilboðsverði/verðlista" ' +
          'style="flex:0 0 auto;padding:8px 14px;background:#fff;color:#1e40af;border:1px solid #bfdbfe;border-radius:7px;font:inherit;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap">' +
          '↻ Endurreikna verð</button>' +
      '</div>' +
      // 2026-06-10: free-text line printed on the reikningur.
      '<div style="margin-bottom:10px">' +
        '<label style="display:flex;align-items:center;gap:8px;font-size:12px;color:#0f172a">' +
          '<span style="font-weight:600;color:var(--ink2);white-space:nowrap">🧾 Texti á reikning</span>' +
          '<input id="_ctc-invtext" type="text" value="' + esc(invoiceText) + '" placeholder=" " ' +
            'style="flex:1;min-width:120px;padding:6px 10px;border:1px solid var(--brd);border-radius:6px;font:inherit;font-size:13px;background:#fff">' +
        '</label>' +
        '<div style="font-size:10.5px;color:var(--ink3);margin-top:3px;margin-left:2px">Sést sem „Vegna…" lína á reikningnum (yfirskrifar sjálfgefið).</div>' +
      '</div>' +
      // 2026-05-21: "+ Bæta við vöru eða þjónustu" button opens the shared
      // VorurPicker (patch 117) and appends the choice to tripState.extras.
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px">' +
        // 24.09.2026 (Agnar): tengill í verðlistann sem línurnar hér að neðan eru reiknaðar úr
        // (verð, VSK og afsláttarhópur koma öll þaðan). NÝR FLIPI viljandi — heimsóknin getur
        // borið óvistuð línu-verð og afslætti, og sama-flipa flakk hendir þeim.
        // 24.09 kvöld (Agnar, skjámynd): `#vorur` í nýjum flipa endaði á forsíðunni. Takkinn
        // opnar nú verð-tengingargluggann (410) OFAN Á síðuna — engin sigling, svo óvistuð
        // línu-verð og afslættir heimsóknarinnar haldast. Þar sést hvaða vara rukkast fyrir
        // hverja tegund+stærð og þar er henni breytt; 129 endurreiknar við vistun.
        '<button type="button" class="_ctc-tengingar" ' +
          'title="Opna verð-tengingarnar: hvaða þjónustulína rukkast fyrir hverja tegund og stærð í línunum hér að neðan" ' +
          'style="font-size:11.5px;font-weight:700;color:#1d4ed8;cursor:pointer;white-space:nowrap;font-family:inherit;' +
          'border:1px solid #bfdbfe;border-radius:999px;padding:4px 11px;background:#fff">📋 Verðtengingar ↗</button>' +
        '<button id="_ctc-add-extra" type="button" ' +
          'style="padding:6px 12px;background:#dbeafe;border:1px solid #93c5fd;color:#1e40af;border-radius:7px;font:inherit;font-size:12px;font-weight:700;cursor:pointer">' +
          '+ Bæta við vöru eða þjónustu</button>' +
      '</div>' +
      // Línur — láréttt skrunanlegt á mjóum skjá svo „Samtals"-dálkurinn klippist
      // aldrei af; heildartölurnar eru í fullbreiðu spjaldi fyrir neðan (sem
      // klippist aldrei — sjá #_ctc-sum-*).
      '<div style="background:#fff;border:1px solid var(--brd);border-bottom:none;border-radius:8px 8px 0 0;overflow-x:auto;overflow-y:hidden;-webkit-overflow-scrolling:touch">' +
        '<table style="width:100%;min-width:740px;border-collapse:collapse">' +
          '<thead style="background:var(--surface2)"><tr>' +
            '<th style="padding:8px 10px;text-align:left;font-size:10px;font-weight:700;color:var(--ink2);text-transform:uppercase;letter-spacing:.05em">Tegund / Stærð</th>' +
            '<th style="padding:8px 10px;text-align:center;font-size:10px;font-weight:700;color:var(--ink2);text-transform:uppercase;letter-spacing:.05em;width:60px">Fjöldi</th>' +
            '<th style="padding:8px 10px;text-align:left;font-size:10px;font-weight:700;color:var(--ink2);text-transform:uppercase;letter-spacing:.05em;width:90px">Þjónusta</th>' +
            '<th style="padding:8px 10px;text-align:right;font-size:10px;font-weight:700;color:var(--ink2);text-transform:uppercase;letter-spacing:.05em">Per stk</th>' +
            '<th style="padding:8px 10px;text-align:center;font-size:10px;font-weight:700;color:var(--ink2);text-transform:uppercase;letter-spacing:.05em;width:50px">VSK</th>' +
            '<th style="padding:8px 6px;text-align:center;font-size:10px;font-weight:700;color:var(--ink2);text-transform:uppercase;letter-spacing:.05em;width:56px">Afsl.</th>' +
            '<th style="padding:8px 10px;text-align:right;font-size:10px;font-weight:700;color:var(--ink2);text-transform:uppercase;letter-spacing:.05em">Samtals</th>' +
          '</tr></thead>' +
          '<tbody>' + rows.join('') + '</tbody>' +
        '</table>' +
      '</div>' +
      // Heildartölur — fullbreitt, alltaf sýnilegt (klippist ekki), texti vinstri / upphæð hægri.
      '<div style="background:#fff;border:1px solid var(--brd);border-top:none;border-radius:0 0 8px 8px;overflow:hidden">' +
        // Skýrslugerð — flex-röð svo reiturinn línist upp við Akstur + Afslátt.
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:7px 12px;border-top:1px dashed var(--brd)">' +
          '<span style="font-size:12px;color:#475569">📋 ' + esc((window.SlokkVisitDefaults && window.SlokkVisitDefaults.skyrslugerd_heiti) || 'Skýrslugerð') + '</span>' +
          '<span style="display:flex;align-items:center;gap:5px;white-space:nowrap">' +
            '<input id="_ctc-skyrslu" type="number" min="0" step="1" value="' + Math.round(skyrslugerdEx) + '" placeholder="0" ' +
              'style="width:84px;padding:4px 8px;border:1px solid #cbd5e1;border-radius:5px;font:inherit;font-size:12px;text-align:right;background:#fff;font-variant-numeric:tabular-nums">' +
            '<span style="font-size:12px;color:#475569">kr</span>' +
          '</span>' +
        '</div>' +
        // Akstur — fjöldi ferða × verð; báðir reitir hægra megin (línast upp).
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:7px 12px">' +
          '<span style="font-size:12px;color:#475569">🚗 ' + esc((window.SlokkVisitDefaults && window.SlokkVisitDefaults.akstur_heiti) || 'Akstur') + '</span>' +
          '<span style="display:flex;align-items:center;gap:5px;white-space:nowrap">' +
            '<input id="_ctc-drive-qty" type="number" min="0" step="1" value="' + driveQty + '" title="Fjöldi ferða" ' +
              'style="width:42px;padding:4px 6px;border:1px solid #cbd5e1;border-radius:5px;font:inherit;font-size:12px;text-align:center;background:#fff;font-variant-numeric:tabular-nums;font-weight:700">' +
            '<span style="font-size:12px;color:#94a3b8">×</span>' +
            '<input id="_ctc-drive" type="number" min="0" step="1" value="' + Math.round(driveCost) + '" placeholder="0" ' +
              'style="width:84px;padding:4px 8px;border:1px solid #cbd5e1;border-radius:5px;font:inherit;font-size:12px;text-align:right;background:#fff;font-variant-numeric:tabular-nums">' +
            '<span style="font-size:12px;color:#475569">kr</span>' +
          '</span>' +
        '</div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:9px 12px;border-top:2px solid var(--ink2)">' +
          '<span style="font-size:12px;color:#475569">Án vsk</span>' +
          '<span id="_ctc-sum-subex" style="font-weight:700;color:#0f172a;font-variant-numeric:tabular-nums;font-family:\'JetBrains Mono\',ui-monospace,monospace">' + fmtKr(totalSubEx) + '</span>' +
        '</div>' +
        // Afsláttur (%) — alltaf sýnilegt svo hægt sé að slá inn; upphæð birtist þegar > 0.
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:7px 12px">' +
          '<span style="font-size:12px;color:#475569">Afsláttur ' +
            '<input id="_ctc-discount" type="number" min="0" max="100" step="1" value="' + discountPct + '" ' +
            'style="width:48px;padding:3px 6px;border:1px solid #cbd5e1;border-radius:5px;font:inherit;font-size:12px;text-align:right;background:#fff;-moz-appearance:textfield"> %' +
            (discountPct > 0 && overrideSubEx > 0 ? ' <span style="font-size:10.5px;color:#854d0e">(nær ekki á 💰 sérverðslínur)</span>' : '') + '</span>' +
          '<span style="font-weight:600;color:#b91c1c;font-variant-numeric:tabular-nums;font-family:\'JetBrains Mono\',ui-monospace,monospace">' + (discountEx > 0 ? '−' + fmtKr(discountEx) : '—') + '</span>' +
        '</div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:7px 12px">' +
          '<span style="font-size:12px;color:#475569">VSK</span>' +
          '<span id="_ctc-sum-vsk" style="font-weight:600;color:#0f172a;font-variant-numeric:tabular-nums;font-family:\'JetBrains Mono\',ui-monospace,monospace">' + fmtKr(netVsk) + '</span>' +
        '</div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 14px;background:linear-gradient(110deg,#0c1018,#13203f 45%,#274a9e);color:#fff">' +
          '<span style="font-size:13px;font-weight:800;letter-spacing:.04em">SAMTALS M. VSK</span>' +
          '<span id="_ctc-sum-total" style="font-size:18px;font-weight:800;font-variant-numeric:tabular-nums;font-family:\'JetBrains Mono\',ui-monospace,monospace;white-space:nowrap">' + fmtKr(totalInc) + '</span>' +
        '</div>' +
      '</div>' +
      (unmatched.length ? '<div style="margin-top:8px;padding:8px 10px;background:#fef3c7;border:1px solid #fde68a;border-radius:6px;font-size:11px;color:#78350f">⚠ ' + unmatched.length + ' tegund(ir) fundu ekki matchandi þjónustu í verðlista. Bæta við í <a href="#vorur" target="_blank" rel="noopener" style="color:#1d4ed8;font-weight:700">Vörur og þjónustu ↗</a>.</div>' : '');
    if (_strip) { try { const _hd = section.firstElementChild; if (_hd) _hd.parentNode.insertBefore(_strip, _hd.nextSibling); } catch (_) {} }
    if (_vwBar) { try { section.appendChild(_vwBar); } catch (_) {} }
    if (_vwTop) { try { const _hd2 = section.firstElementChild; if (_hd2) _hd2.appendChild(_vwTop); } catch (_) {} }
    if (_aftur) { try { _aftur(); } catch (_) {} }

    // Wire Skoðunaraðili input.
    const skodunInp = section.querySelector('#_ctc-skodun');
    if (skodunInp) {
      const onSkodun = () => {
        const st = loadTripState(coId);
        st.skodunaradili = skodunInp.value;
        saveTripState(coId, st);
      };
      skodunInp.addEventListener('input', onSkodun);
      skodunInp.addEventListener('blur', onSkodun);
      skodunInp.addEventListener('change', onSkodun);
    }
    // Wire Skoðun framkvæmd (month) + Dagsetning inputs.
    const manudurInp = section.querySelector('#_ctc-manudur');
    if (manudurInp) {
      const onManudur = (ev) => {
        const st = loadTripState(coId);
        st.skodun_manudur = manudurInp.value;
        // 16.12.2026: HVENÆR mánuðurinn var valinn — aðeins við raunverulegan innslátt eða val, aldrei við blur (Tab í
        // gegnum reitinn má ekki gera mánuð úr fyrri heimsókn að vali dagsins).
        const _valid = !!ev && ev.type !== 'blur';
        if (_valid) st.skodun_manudur_at = new Date().toISOString();
        // Halda skodun_ym í takt — „Merkja skoðun"-mánaðarveljarinn (00-legacy)
        // les hann fram yfir nafnið, svo reitirnir tveir mega aldrei ósammælast.
        const _ix = _manNr(manudurInp.value);
        if (_ix >= 0 && _valid) {
          const _y = _ix > _mNow ? _yNow - 1 : _yNow;
          st.skodun_ym = _y + '-' + String(_ix + 1).padStart(2, '0');
        }
        saveTripState(coId, st);
      };
      manudurInp.addEventListener('input', onManudur);
      manudurInp.addEventListener('blur', onManudur);
      manudurInp.addEventListener('change', onManudur);
    }
    const dagsInp = section.querySelector('#_ctc-dags');
    if (dagsInp) {
      const onDags = (ev) => {
        const st = loadTripState(coId);
        st.skodun_dagsetning = dagsInp.value;
        if (ev && ev.type !== 'blur') st.skodun_dagsetning_at = new Date().toISOString();
        saveTripState(coId, st);
      };
      dagsInp.addEventListener('input', onDags);
      dagsInp.addEventListener('blur', onDags);
      dagsInp.addEventListener('change', onDags);
    }
    // Wire report-Athugasemdir textarea.
    const athInp = notesBox.querySelector('#_ctc-athskyrsla');
    if (athInp && !athInp.dataset.hlustad) {
      athInp.dataset.hlustad = '1';
      const onAth = () => { const st = loadTripState(coId); st.athugasemdir_skyrsla = athInp.value; saveTripState(coId, st); };
      athInp.addEventListener('input', onAth);
      athInp.addEventListener('blur', onAth);
      athInp.addEventListener('change', onAth);
    }
    // Wire invoice-text input.
    // 2026-09-24 (Agnar: „taka út leiðbeiningatextann og hafa bara dauf punktalínu"):
    // dæmatextinn las eins og raunverulegt efni í reitnum. Í staðinn kemur dauf
    // punktalína meðan reiturinn er tómur og ekki í fókus.
    // Hún VERÐUR að fara inn sem inline-stíll með forgangi: Brunastáls-lögin setja
    // `background:#fff!important` á alla innsláttarreiti, og !important í stílblaði
    // tapar fyrir þeim óháð sérhæfni (sama gildra og skráð er um __peBannerPad).
    // Inline !important er eina leiðin sem stendur.
    function punktalina(el, ofar) {
      if (!el) return;
      const syna = !el.value && document.activeElement !== el;
      if (syna) {
        el.style.setProperty('background-image',
          'repeating-linear-gradient(to right,rgba(15,23,42,.28) 0 3px,transparent 3px 7px)', 'important');
        el.style.setProperty('background-repeat', 'no-repeat', 'important');
        el.style.setProperty('background-size', 'calc(100% - 22px) 1px', 'important');
        // textareaið fær línuna á fyrstu textalínu, einnar línu reitur rétt undir miðju
        el.style.setProperty('background-position', ofar ? '11px 26px' : '11px calc(50% + 9px)', 'important');
      } else {
        ['background-image', 'background-repeat', 'background-size', 'background-position']
          .forEach(k => el.style.removeProperty(k));
      }
    }
    // athugasemdareiturinn býr í notesBox, ekki inni í section — leitað í skjalinu
    [[document.getElementById('_ctc-athskyrsla'), true],
     [section.querySelector('#_ctc-invtext'), false]].forEach(([el, ofar]) => {
      if (!el) return;
      punktalina(el, ofar);
      ['input', 'focus', 'blur', 'change'].forEach(ev =>
        el.addEventListener(ev, () => punktalina(el, ofar)));
    });

    const invTextInp = section.querySelector('#_ctc-invtext');
    if (invTextInp) {
      const onInv = () => { const st = loadTripState(coId); st.invoice_text = invTextInp.value; saveTripState(coId, st); };
      invTextInp.addEventListener('input', onInv);
      invTextInp.addEventListener('blur', onInv);
      invTextInp.addEventListener('change', onInv);
    }
    // Wire "💾 Vista óklárað" — the working state is already in localStorage
    // (saved on every edit); push it to the cloud now so it's safe + reopens on
    // any device. Patch 227 provides TripCloudSync.
    // Undirritandinn sem SÉST í vali 165 vistast með þegar notandi vistar eða gerir skýrslu (24.12.2026, ekki við opnun).
    const vistaUndirritun = () => { try { window.VisitWorkflowBord && VisitWorkflowBord.vistaSyndaUndirritun(coId); } catch (_) {} };
    const vistaBtn = section.querySelector('#_ctc-vista');
    if (vistaBtn) {
      vistaBtn.addEventListener('click', () => {
        // 17.09.2026: án patch 227 skilaði þetta Promise.resolve(true) og sagði
        // „✓ Vistað" þótt EKKERT færi í skýið — ferðin lá aðeins í localStorage
        // þessa tækis og hvarf við hreinsun. saveNow skilar true/false; nú ræður
        // sú niðurstaða því hvað takkinn segir. Þetta eru rukkanlegu línurnar.
        vistaUndirritun();
        const hefurSky = !!(window.TripCloudSync && window.TripCloudSync.saveNow);
        const p = hefurSky ? window.TripCloudSync.saveNow(coId) : Promise.resolve(false);
        vistaBtn.disabled = true; vistaBtn.textContent = '⏳ Vista…';
        Promise.resolve(p).catch(() => false).then((ok) => {
          vistaBtn.textContent = ok ? '✓ Vistað' : '⏳ Í biðröð';
          if (window.Toast && Toast.show) {
            // 17.09.2026 — LEIÐRÉTT: TripCloudSync.saveNow fer gegnum
            // AppSettings.save = saveVordud, sem geymir og reynir aftur sjálf.
            // Það má því ekki segja að vinnan sé týnd né biðja um endurtekningu.
            Toast.show(ok
              ? '💾 Óklárað vistað — opnast sjálfkrafa næst (líka í síma).'
              : '⏳ Ekki komið í skýið enn — geymt hér og reynt aftur sjálfkrafa. Hafðu flipann opinn.');
          }
          if (!ok) { try { if (window.logProblem) window.logProblem('trip_saveNow_failed', 'co:' + coId); } catch (_) {} }
          setTimeout(() => { vistaBtn.disabled = false; vistaBtn.textContent = '💾 Vista óklárað'; }, 1800);
        });
      });
    }
    // Wire "↻ Endurreikna verð" — núllstillir handvirk línu-verð/-afslætti svo
    // allt reiknist upp á nýtt frá hóp/tilboðsverði/verðlista. Snertir ekki
    // tækjaval, nótur, mánuð né heildar-afsláttinn. Vistar gegnum trip-state
    // (227 speglar í ský) svo hreinsunin fylgi milli véla.
    const endurBtn = section.querySelector('#_ctc-endurreikna');
    if (endurBtn) {
      endurBtn.addEventListener('click', () => {
        const st = loadTripState(coId);
        const hadPrice = st.line_price && Object.keys(st.line_price).length;
        const hadDisc = st.line_disc && Object.keys(st.line_disc).length;
        if (!hadPrice && !hadDisc) {
          if (window.Toast && Toast.show) Toast.show('↻ Engin handvirk verð að núllstilla — verðin koma þegar frá hóp/verðlista.');
          return;
        }
        // 27.11.2026 (Agnar, Hjálparsveit skáta 173.223 → 202.760): staðfestingin sagði
        // ekki HVAÐ hyrfi. Nú nefnir hún línuafsláttinn sem fer, svo 15 % hverfi ekki óvart.
        const afslGildi = Object.values(st.line_disc || {}).map(v => +v || 0).filter(v => v > 0);
        const afslLina = afslGildi.length
          ? '\n\n⚠ Línuafsláttur hverfur af ' + afslGildi.length + ' línum (' +
            Array.from(new Set(afslGildi)).sort((a, b) => b - a).map(v => v + ' %').join(', ') + ').'
          : '';
        if (!confirm('Núllstilla öll handvirk verð og afslætti á þessari heimsókn?' + afslLina + '\n\nAllt reiknast þá upp á nýtt frá afsláttarhóp / tilboðsverði / verðlista. Tækjaval, nótur og mánuður haldast óbreytt.')) return;
        // 27.11.2026: null, ekki {}. 227 sendir ferðina í app_settings_merge sem
        // DEEP-MERGE-ar: tómt {} eyddi engum lykli í skýinu, svo gamli 15 % afslátturinn
        // sat þar áfram og vél B sýndi aðra upphæð en vél A. Explicit null skrifast yfir
        // allan hlutinn (sama leið og clearTrip í 165); lesendur fara með null sem {}.
        st.line_price = null;
        st.line_disc = null;
        saveTripState(coId, st);
        try { if (window.TripCloudSync && TripCloudSync.saveNow) TripCloudSync.saveNow(coId); } catch (_) {}
        _tierCache = { coId: null, tier: null };
        if (window.Toast && Toast.show) Toast.show('↻ Verð endurreiknuð frá hóp/verðlista.');
        if (typeof window.recomputeCompanyTotalCost === 'function') window.recomputeCompanyTotalCost();
      });
    }
    // Wire úttektarskýrsla button → patch 168.
    const skyrsluBtn = section.querySelector('#_ctc-skyrsla');
    if (skyrsluBtn) {
      skyrsluBtn.addEventListener('click', async () => {
        if (skyrsluBtn.disabled) return;
        if (window.SlokkVisitDate && SlokkVisitDate.tilbuid) await SlokkVisitDate.tilbuid(coId);
        // 03.12.2026 (547): það sem óreyndur starfsmaður gæti gleymt áður en skýrslan verður til — rammi um reitina og
        // „Búa til skýrslu samt". Aldrei læsing.
        if (window.Vidvaranir) {
          const vv = [], S = () => document.getElementById('_ctc-section') || section;
          const q = (sel) => () => S().querySelector(sel);
          const MAN = ['jan', 'feb', 'mar', 'apr', 'maí', 'jún', 'júl', 'ágú', 'sep', 'okt', 'nóv', 'des'];
          const sk = String((skodunInp && skodunInp.value) || '').trim(), mn = String((manudurInp && manudurInp.value) || '').trim(), dg = String((dagsInp && dagsInp.value) || '').trim();
          if (!sk) vv.push({ t: 'Skoðunaraðila vantar', nanar: 'Annars fer sjálfgefið nafn (Hákon) á skýrsluna.', el: q('#_ctc-skodun') });
          // 17.12.2026 (Agnar: „viðvörun í gerð skýrslu og útgáfu reiknings ef þessir reitir eru tómir“): úttektartexti og „Fyrir hönd“.
          // 24.12.2026 (verk 00ac7e87): leitað var að reitnum INNI í #_ctc-section, en hann býr í systkininu #_ctc-notes, svo viðvörunin
          // kom alltaf. Lesið er það sem skýrslan (168) prentar undir „Annað“: `notes` í ferðinni.
          if (!String(loadTripState(coId).notes || '').trim()) vv.push({ t: 'Úttektartexta („Annað“) vantar', nanar: 'Skýrslan sýnir þá „—“ undir Annað. Skrifaðu hann, t.d. „Öll 4 slökkvitæki yfirfarin og vottuð í lagi.“', el: () => document.querySelector('#_ctc-notes-ta') });
          let _undir = ''; try { _undir = window.VisitWorkflowBord ? VisitWorkflowBord.syndUndirritun(coId) : String((JSON.parse(localStorage.getItem('slokk_trip_' + coId) || '{}')).undirritun || '').trim(); } catch (_) {}
          if (!_undir) vv.push({ t: '„Fyrir hönd“ (undirritun) vantar', nanar: 'Annars fer sjálfgefið nafn (Agnar Sigurðsson) á skýrsluna.' });
          const fyrri = (window.SlokkVisitDate && SlokkVisitDate.get) ? SlokkVisitDate.get(coId) : {};
          if (fyrri.manudurFyrri) vv.push({ t: 'Framkvæmdarmánuðurinn „' + fyrri.manudurFyrri + '“ er úr fyrri heimsókn', nanar: 'Skýrslan fær ' + (fyrri.sjalf ? fyrri.manudur + ' ' + fyrri.year : 'mánuðinn sem er núna') + '. Veldu mánuðinn aftur ef hann á við.', el: q('#_ctc-manudur') });
          if (fyrri.dagsFyrri) vv.push({ t: 'Dagsetningin „' + fyrri.dagsFyrri + '“ er úr fyrri heimsókn', nanar: 'Hún er ekki notuð. Skrifaðu hana aftur ef hún á við.', el: q('#_ctc-dags') });
          const mIx = mn ? MAN.findIndex((m) => mn.toLowerCase().indexOf(m) === 0) : -1;
          if (!mn && fyrri.sjalf) vv.push({ t: 'Skýrslan verður fyrir ' + fyrri.manudur + ' ' + fyrri.year, nanar: 'Enginn framkvæmdarmánuður er valinn og ' + (fyrri.sjalf === 'opin' ? 'úttektin hófst á síðasta ári' : fyrri.sjalf === 'dags' ? 'dagsetningin er frá síðasta ári' : 'skoðun síðasta árs er sú nýjasta') + '. Var skoðunin gerð á þessu ári? Veldu þá mánuðinn.', el: q('#_ctc-manudur') });
          else if (!mn) vv.push({ t: 'Framkvæmdarmánuð vantar', nanar: 'Annars fær skýrslan mánuðinn sem er núna.', el: q('#_ctc-manudur') });
          else if (mIx < 0) vv.push({ t: 'Framkvæmdarmánuðurinn „' + mn + '“ skilst ekki', nanar: 'Skrifaðu heiti mánaðar, t.d. Maí.', el: q('#_ctc-manudur') });
          const dm = /^(\d{1,2})[.\/-](\d{1,2})(?:[.\/-](\d{2,4}))?\.?$/.exec(dg);
          if (dg && (!dm || +dm[1] < 1 || +dm[1] > 31 || +dm[2] < 1 || +dm[2] > 12)) vv.push({ t: 'Dagsetningin „' + dg + '“ skilst ekki', nanar: 'Skrifaðu dag og mánuð, t.d. ' + todayDDMM + '.', el: q('#_ctc-dags') });
          else if (dm && mIx >= 0 && +dm[2] !== mIx + 1) vv.push({ t: 'Dagsetningin (' + dg + ') er ekki í framkvæmdarmánuðinum (' + mn + ')', el: () => [S().querySelector('#_ctc-dags'), S().querySelector('#_ctc-manudur')].filter(Boolean) });
          // 25.12.2026 (verk 00ac7e87): „Sleppa“ tekur tækið af reikningnum en skýrslan telur tækjaskrána (og 270 samræmir skrána
          // við hana), svo talan í skýrslunni má ekki lækka sjálfkrafa. Sagt er frá muninum í staðinn.
          const slepptu = units.length - activeUnits;
          if (activeUnits && slepptu > 0) vv.push({ t: slepptu === 1 ? 'Eitt tæki er merkt „Sleppa“' : slepptu + ' tæki eru merkt „Sleppa“', nanar: 'Þau eru ekki á reikningnum en teljast með í skýrslunni. Séu þau ekki lengur á staðnum þarf að merkja þau úrelt í tækjalistanum.', el: () => document.querySelector('.ut-list') });
          if (!activeUnits) vv.push({ t: 'Engin tæki eru í ferðinni', nanar: 'Skýrslan verður þá án tækja.', el: () => document.querySelector('.ut-list') });
          if (!(await Vidvaranir.spyrja('ctc-skyrsla:' + coId, vv, { titill: 'Áður en skýrslan er búin til', afram: 'Búa til skýrslu samt' }))) return;
        }
        // tvísmellur opnar skýrsluna ekki tvisvar (og dagsetningar tækjanna reiknast aðeins einu sinni)
        skyrsluBtn.disabled = true; setTimeout(() => { try { skyrsluBtn.disabled = false; } catch (_) {} }, 2500);
        // Save inspector + custom date first so the report picks them up.
        vistaUndirritun();
        if (skodunInp || manudurInp || dagsInp) {
          const st = loadTripState(coId);
          if (skodunInp)  st.skodunaradili     = skodunInp.value;
          if (manudurInp) st.skodun_manudur    = manudurInp.value;
          if (dagsInp)    st.skodun_dagsetning = dagsInp.value;
          saveTripState(coId, st);
        }
        // 2026-07-14: að búa til úttektarskýrsluna færir líka næstu skoðun
        // 12 mánuði fram (afmælis-dagur tækisins varðveittur) — sama og að
        // ýta á „Merkja skoðun". Keyrt í bakgrunni svo skýrslan opnist strax.
        advanceInspectionDates(coNafn, coId).then(r => {
          const n = (r && r.n) || 0, mistokst = (r && r.mistokst) || 0, villa = r && r.villa;
          if (n && window.Toast && Toast.show) Toast.show('✓ Næsta skoðun færð 12 mán fram á ' + n + ' tæki');
          // 17.09.2026: áður sást EKKERT þegar skrifið mistókst — skýrslan
          // opnaðist og tækin stóðu áfram útrunnin.
          if (mistokst || (villa && !n)) {
            const txt = mistokst
              ? ('⚠ Næsta skoðun FÆRÐIST EKKI á ' + mistokst + ' tæki — þau standa áfram sem útrunnin. ' + (villa || ''))
              : ('⚠ Náði ekki að færa skoðunardagsetningar fram (' + villa + ') — tækin standa óbreytt.');
            if (window.Toast && Toast.show) Toast.show(txt);
            try { if (window.logProblem) window.logProblem('next_insp_advance_failed', 'co:' + coId + ' mistókst:' + mistokst + ' ' + String(villa || '').slice(0, 140)); } catch (_) {}
          }
        }).catch(e => console.warn('[ctc] next_insp advance', e));
        if (window.CompanyInspectionReport && CompanyInspectionReport.open) {
          CompanyInspectionReport.open(coId);
        } else {
          alert('Úttektarskýrslu-mótið er ekki tiltækt.');
        }
      });
    }

    // Wire notes textarea — autosave on blur + change (debounced via blur).
    const notesTa = notesBox.querySelector('#_ctc-notes-ta');
    if (notesTa && !notesTa.dataset.hlustad) {
      notesTa.dataset.hlustad = '1';
      const onNotes = () => {
        const st = loadTripState(coId);
        st.notes = notesTa.value;
        saveTripState(coId, st);
      };
      notesTa.addEventListener('input', onNotes);
      notesTa.addEventListener('blur', onNotes);
      notesTa.addEventListener('change', onNotes);
    }

    // 2026-05-21: + Bæta við vöru eða þjónustu — opens VorurPicker, appends
    // the chosen product to tripState.extras with qty=1 + product's default
    // price + VSK%. The user can then edit qty/price inline.
    const addExtraBtn = section.querySelector('#_ctc-add-extra');
    if (addExtraBtn) {
      addExtraBtn.addEventListener('click', () => {
        if (!window.VorurPicker || typeof VorurPicker.open !== 'function') {
          alert('Vörulistinn er ekki tiltækur (patch 117).'); return;
        }
        VorurPicker.open(prod => {
          if (!prod) return;
          const st = loadTripState(coId);
          if (!Array.isArray(st.extras)) st.extras = [];
          st.extras.push({
            name: prod.nafn || 'Vara',
            qty: 1,
            unit_price_ex_vat: Number(prod.verd_an_vsk) || 0,
            vsk_pct: prod.vsk_prosenta == null ? 24 : Number(prod.vsk_prosenta),
            vorur_id: prod.id || null
          });
          saveTripState(coId, st);
          _lastKey = '';
          render();
          // Notandinn kemur aftur á sömu úttektarlínu og sér það sem var bætt við: línan er skrunuð í sjónmál (aðeins
          // ef hún er utan skjás) og lýst upp stutta stund. Engin breyting á hæð — aðeins bakgrunnslitur.
          const nyIdx = st.extras.length - 1;
          requestAnimationFrame(() => {
            const linan = document.querySelector('#_ctc-section ._ctc-extra-qty[data-i="' + nyIdx + '"]');
            const tr = linan && linan.closest('tr');
            if (!tr) return;
            const r = tr.getBoundingClientRect();
            if (r.top < 0 || r.bottom > window.innerHeight) tr.scrollIntoView({ block: 'center' });
            tr.style.transition = 'background-color .5s';
            tr.style.backgroundColor = '#fff3c4';
            setTimeout(() => { tr.style.backgroundColor = ''; }, 1800);
          });
          try { if (window.Toast && Toast.show) Toast.show((prod.nafn || 'Vara') + ' bætt við úttektina'); } catch (_) {}
        }, { context: 'inspection' });
      });
    }
    // Wire per-extra qty / price / remove controls.
    // 24.11.2026: input/change vista aðeins; EIN endurteikning eftir að fókus
    // fer út úr kostnaðarreitunum (teiknaEftirInnslatt) — annars blikkar taflan.
    section.querySelectorAll('._ctc-extra-qty').forEach(inp => {
      const persist = () => {
        const i = +inp.dataset.i;
        const st = loadTripState(coId);
        if (Array.isArray(st.extras) && st.extras[i]) {
          st.extras[i].qty = Math.max(0, parseInt(inp.value, 10) || 0);
          saveTripState(coId, st);
        }
      };
      inp.addEventListener('input', persist);
      inp.addEventListener('change', persist);
      inp.addEventListener('blur', () => { persist(); teiknaEftirInnslatt(); });
    });
    section.querySelectorAll('._ctc-extra-price').forEach(inp => {
      const persist = () => {
        const i = +inp.dataset.i;
        const st = loadTripState(coId);
        if (Array.isArray(st.extras) && st.extras[i]) {
          st.extras[i].unit_price_ex_vat = Math.max(0, parseFloat(inp.value) || 0);
          saveTripState(coId, st);
        }
      };
      inp.addEventListener('input', persist);
      inp.addEventListener('change', persist);
      inp.addEventListener('blur', () => { persist(); teiknaEftirInnslatt(); });
    });
    section.querySelectorAll('._ctc-extra-rm').forEach(btn => {
      btn.addEventListener('click', () => {
        const i = +btn.dataset.i;
        const st = loadTripState(coId);
        if (Array.isArray(st.extras) && st.extras[i]) {
          st.extras.splice(i, 1);
          saveTripState(coId, st);
        }
        _lastKey = '';
        render();
      });
    });

    // 2026-07-08: afsláttur (%) á hvern lið — þjónustulínur (line_disc) + extras (disc_pct).
    section.querySelectorAll("._ctc-line-disc").forEach(inp => {
      const persist = () => {
        const key = inp.dataset.lk;
        const v = Math.max(0, Math.min(100, parseFloat(String(inp.value).replace(",", ".")) || 0));
        const st = loadTripState(coId);
        if (!st.line_disc || typeof st.line_disc !== "object") st.line_disc = {};
        // 2026-07-08 (afsláttar-úttekt): 0 er geymt í stað þess að eyða
        // lyklinum — 227 deep-merge eyðir aldrei lyklum í skýinu, svo EYDDUR
        // afsláttur birtist aftur á hinu tækinu (og rukkaðist). 0 skrifast yfir.
        st.line_disc[key] = v > 0 ? v : 0;
        saveTripState(coId, st);
        return v;
      };
      inp.addEventListener("input", persist);
      inp.addEventListener("change", persist);
      inp.addEventListener("blur", () => { persist(); teiknaEftirInnslatt(); });
    });
    section.querySelectorAll("._ctc-extra-disc").forEach(inp => {
      const persist = () => {
        const i = +inp.dataset.i;
        const v = Math.max(0, Math.min(100, parseFloat(String(inp.value).replace(",", ".")) || 0));
        const st = loadTripState(coId);
        if (Array.isArray(st.extras) && st.extras[i]) { st.extras[i].disc_pct = v; saveTripState(coId, st); }
      };
      inp.addEventListener("input", persist);
      inp.addEventListener("change", persist);
      inp.addEventListener("blur", () => { persist(); teiknaEftirInnslatt(); });
    });
    // 2026-07-31: ritanlegt PER STK-verð (line_price) — bara fyrir þessa ferð.
    // input/change=vista (engin render → bendillinn hoppar ekki); blur=vista +
    // teiknaEftirInnslatt svo línu-samtalan + heildin uppfærist EINU sinni þegar
    // fókus fer út. Tómur reitur → SKRIFAR sjálfgefna verðið (data-def) í stað
    // þess að EYÐA lyklinum — 227 deep-merge eyðir aldrei lyklum í skýinu, svo
    // eyddur lykill léti gamalt yfirverð rísa upp aftur á hinu tækinu (sama
    // gildra og line_disc leysir með því að skrifa 0). 0 er geymt sem 0.
    section.querySelectorAll("._ctc-line-price").forEach(inp => {
      const persist = () => {
        const key = inp.dataset.lk;
        const raw = String(inp.value).replace(/[^0-9.,]/g, "").replace(",", ".").trim();
        const def = Math.max(0, parseFloat(inp.dataset.def) || 0);
        const st = loadTripState(coId);
        if (!st.line_price || typeof st.line_price !== "object") st.line_price = {};
        st.line_price[key] = raw === "" ? def : Math.max(0, parseFloat(raw) || 0);
        saveTripState(coId, st);
      };
      inp.addEventListener("input", persist);
      inp.addEventListener("change", persist);
      inp.addEventListener("blur", () => { persist(); teiknaEftirInnslatt(); });
    });

    // Wire driving input (per-trip price).
    const driveInp = section.querySelector('#_ctc-drive');
    if (driveInp) {
      const persist = () => {
        const st = loadTripState(coId);
        st.drive = parseFloat(driveInp.value) || 0;
        saveTripState(coId, st);
      };
      driveInp.addEventListener('input', persist);
      driveInp.addEventListener('change', persist);
      driveInp.addEventListener('blur', () => { persist(); teiknaEftirInnslatt(); });
    }
    // Wire driving quantity input (number of trips).
    const driveQtyInp = section.querySelector('#_ctc-drive-qty');
    if (driveQtyInp) {
      const persist = () => {
        const st = loadTripState(coId);
        st.driveQty = Math.max(0, parseInt(driveQtyInp.value, 10) || 0);
        saveTripState(coId, st);
      };
      driveQtyInp.addEventListener('input', persist);
      driveQtyInp.addEventListener('change', persist);
      driveQtyInp.addEventListener('blur', () => { persist(); teiknaEftirInnslatt(); });
    }
    // Wire Skýrslugerð input.
    const skyrsluInp = section.querySelector('#_ctc-skyrslu');
    if (skyrsluInp) {
      const persist = () => {
        const st = loadTripState(coId);
        st.skyrslugerd = parseFloat(skyrsluInp.value) || 0;
        saveTripState(coId, st);
      };
      skyrsluInp.addEventListener('input', persist);
      skyrsluInp.addEventListener('change', persist);
      skyrsluInp.addEventListener('blur', () => { persist(); teiknaEftirInnslatt(); });
    }
    // Wire Afsláttur (%) input (heildarafsláttur neðst).
    const discInp = section.querySelector('#_ctc-discount');
    if (discInp) {
      const persist = () => {
        const st = loadTripState(coId);
        st.discount_pct = Math.max(0, Math.min(100, Math.round(Number(discInp.value) || 0)));
        saveTripState(coId, st);
      };
      discInp.addEventListener('input', persist);
      discInp.addEventListener('change', persist);
      discInp.addEventListener('blur', () => { persist(); teiknaEftirInnslatt(); });
    }
  }

  let _retryT = 0;
  // 21.09.2026 (úttekt): `if (_rendering) return;` HENTI nýjustu beiðninni — ef
  // skipt var um fyrirtæki á meðan render() beið eftir gögnum kom engin ný
  // teikning fyrr en púlsinn (2,5 s) náði því. Nú er beiðnin geymd (_pending) og
  // keyrð aftur í finally.
  let _pending = false;
  // Fyrsta teikningin (áður en #_ctc-section er til) er færð út af rammanum
  // sem málast borðann og tækjalistann. Hak / Yfirferð koma þegar spjaldið
  // er til og keyra strax — listinn er ekki endurbyggður hér.
  let _yieldKey = '';
  let _yieldPending = false;
  async function maybeRender() {
    if (_rendering) { _pending = true; return; }
    // 2026-08-17 („invoice calculator keeps falling out"): þessir tveir
    // þöglu returnar átu SÍÐASTA kallið — endurteiknun eftir „Merkja skoðun"
    // lenti innan 800ms-gluggans (eða Companies.list var enn ólistaður) og
    // enginn mutation kom á eftir, svo blokkin kom aldrei aftur. Í stað þess
    // að gefast upp er alltaf bókað retry.
    if (Date.now() - _lastRender < 800) {
      clearTimeout(_retryT); _retryT = setTimeout(maybeRender, 900);
      return;
    }
    const coId = getCompanyId();
    const coNafn = getCompanyName();
    if (!coId || !coNafn) {
      if (coId && !coNafn) { clearTimeout(_retryT); _retryT = setTimeout(maybeRender, 900); }
      return;
    }
    const key = String(coId);
    if (key === _lastKey && document.getElementById('_ctc-section')) return;
    if (!document.getElementById('_ctc-section')) {
      if (_yieldPending && _yieldKey === key) return;
      if (_yieldKey !== key) {
        _yieldKey = key;
        _yieldPending = true;
        setTimeout(function () { _yieldPending = false; maybeRender(); }, 0);
        return;
      }
    }
    _lastKey = key;
    _rendering = true;
    try {
      await render();
      _lastRender = Date.now();
    } finally {
      _rendering = false;
      if (_pending) { _pending = false; clearTimeout(_retryT); _retryT = setTimeout(maybeRender, 0); }
    }
  }

  // 29.09.2026 (Agnar: „a few version of the calculations pops up .. so it is a
  // lot of raceing"). Mælt á lifandi síðu: EINN smellur á Yfirferð/Hleðsla
  // teiknaði spjaldið ÞRISVAR. Ellefu pappar kalla á þetta fall (128, 131, 132,
  // 165, 176, 191, 219, 224, 226, 227, features.js) og hvert kall hreinsaði
  // lykilvörnina og teiknaði SAMSTUNDIS — ein aðgerð sem snertir tvennt gaf því
  // tvær til þrjár heilar teikningar hverja ofan í aðra, og notandinn sá
  // upphæðina hoppa milli útgáfa.
  //
  // Ógildingin er áfram STRAX (lykillinn hreinsaður um leið, svo næsta teikning
  // sé örugglega ný), en teikningin sjálf er dregin saman í eina per tif.
  // setTimeout(0) en ekki rAF: rAF hleypur aldrei í földum flipa (sjá 252), og
  // þá stæði spjaldið eftir ósnert.
  //
  // Óhætt af því að ENGINN kallandi les DOM-ið samstundis á eftir — staðfest í
  // öllum ellefu. Sá sem þarf það kallar á recomputeCompanyTotalCostNow().
  let _samanT = null;
  function _ogilda() { _lastKey = ''; }
  window.recomputeCompanyTotalCost = () => {
    _ogilda();
    if (_samanT) return;
    _samanT = setTimeout(() => { _samanT = null; try { maybeRender(); } catch (_) {} }, 0);
  };
  // Samstundis-leiðin fyrir þann sem þarf teiknað spjald í sömu andrá.
  window.recomputeCompanyTotalCostNow = () => {
    if (_samanT) { clearTimeout(_samanT); _samanT = null; }
    _ogilda();
    return maybeRender();
  };

  // 2026-08-17: observerinn tengist companies-main AFTUR ef viewið endursmíðar
  // nóðuna — gamli hlustaði á aftengda nóðu og þagnaði (sama rót og hjá 165).
  function attach() {
    let observed = null, _t = 0, _nyttT = 0;
    const obs = new MutationObserver((muts) => {
      const view = document.getElementById('view-companies');
      if (!view || !view.classList.contains('active')) return;
      const allOurs = muts.every(m => {
        const t = m.target;
        if (!t || !t.closest) return false;
        if (t.id === '_ctc-section' || t.id === '_ctc-notes') return true;
        return !!(t.closest('#_ctc-section, #_ctc-notes, .co-banner, .ut-list'));
      });
      if (allOurs) return;
      // 12.10.2026 (afköst, „setja í eitt load"): 400 ms debounce beið eftir ÞÖGN — á meðan prófíll teiknast er aldrei
      // þögn, svo samantektin fór fyrst af stað ~1,8 s eftir opnun (mælt á Center Hótel; birtist 3,05 s). NÝTT fyrirtæki
      // (ekki enn teiknað) fær teikningu strax, í næsta tifi; endurteikning sama fyrirtækis heldur debounce-inu.
      const _nyttId = getCompanyId();
      if (_nyttId && (String(_nyttId) !== _lastKey || !document.getElementById('_ctc-section'))) {
        if (!_nyttT) _nyttT = setTimeout(() => { _nyttT = 0; maybeRender(); }, 0);
        return;
      }
      clearTimeout(_t);
      _t = setTimeout(maybeRender, 400);
    });
    function ensure() {
      const main = document.getElementById('companies-main');
      if (main && main !== observed) {
        try { obs.disconnect(); } catch (_) {}
        obs.observe(main, { childList: true, subtree: true });
        observed = main;
      }
    }
    ensure();
    setTimeout(maybeRender, 1500);
    // Öryggisventill: maybeRender er nær ókeypis þegar allt er á sínum stað
    // (key-samanburður + getElementById) — púlsinn tryggir að blokkin jafni
    // sig innan ~2,5s þótt allar kveikjur klikki (belti OG axlabönd).
    setInterval(function () {
      ensure();
      const v = document.getElementById('view-companies');
      if (v && v.classList.contains('active')) maybeRender();
    }, 2500);
  }
  attach();

  console.log('[company-total-cost] v4 installed — duft now defaults to hleðsla');
})();
