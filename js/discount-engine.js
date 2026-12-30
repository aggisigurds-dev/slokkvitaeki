/* ============================================================================
 * discount-engine.js — AFSLÁTTARHÓPAR (category discount tiers), 2026-08-05
 *
 * Hrein reiknivél, engin DOM- eða DB-snerting. Keyrir bæði í vafra og í Node
 * svo Sala, reikningagerð og bakendinn reikni ALLTAF sömu tölu.
 *
 *   Vafri:            <script src="/js/discount-engine.js">  → window.DiscountEngine
 *   Netlify-fall/ESM: import '../../js/discount-engine.js';
 *                     const DiscountEngine = globalThis.DiscountEngine;
 *   CommonJS:         const DiscountEngine = require('./discount-engine.js');
 *
 * (Skráin er venjulegt script — ekki ESM-modúla — því vafrinn hleður henni með
 * <script defer> eins og öllum öðrum js/ skrám í þessu appi.)
 *
 * Reglan (ósk Agnars 2026-08-05):
 *   „öll þessi afsláttarhópar ganga framar heldur en afsláttur af öllu"
 *
 *   • Á línu sem lendir í flokki þar sem hópurinn hefur prósentu skráða
 *     (líka 0) → sú prósenta gildir og almenni afslátturinn er hunsaður.
 *   • Sé reiturinn AUÐUR (null) í hópnum → almenni afslátturinn
 *     (fyrirtaeki.afslattur_pct) gildir á þá línu eins og áður.
 *   • Enginn hópur → allt óbreytt (almennur afsláttur eða ekkert).
 *
 * Flokkarnir sex (sbr. sql/2026-08-05_afslattarhopar.sql):
 *   ext_refill · ext_service · hose_service · detector_service ·
 *   general_service · hardware_purchase
 * ========================================================================== */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.DiscountEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this), function () {
  'use strict';

  // colVerd (2026-08-17): fast verð ISK ÁN VSK per línu í flokknum — sett var
  // fram af Center Hótel-málinu (samningsverð 2.600/2.500/4.100 án vsk).
  // Fast verð gengur framar prósentu hópsins; NULL = ekkert fast verð.
  var CATEGORIES = [
    { key: 'ext_refill',        col: 'ext_refill_pct',        colVerd: 'ext_refill_verd',        label: 'Hleðsla slökkvitækja',   stutt: 'Hleðsla',    icon: '🔥' },
    { key: 'ext_service',       col: 'ext_service_pct',       colVerd: 'ext_service_verd',       label: 'Yfirferð slökkvitækja',  stutt: 'Yfirferð',   icon: '🧯' },
    { key: 'hose_service',      col: 'hose_service_pct',      colVerd: 'hose_service_verd',      label: 'Yfirferð brunaslangna',  stutt: 'Brunaslöngur', icon: '💧' },
    { key: 'detector_service',  col: 'detector_service_pct',  colVerd: 'detector_service_verd',  label: 'Yfirferð og þjónusta reykskynjara', stutt: 'Reykskynjarar', icon: '🚨' },
    { key: 'general_service',   col: 'general_service_pct',   colVerd: 'general_service_verd',   label: 'Aðrir þjónustuliðir',    stutt: 'Þjónusta',   icon: '🛠️' },
    { key: 'hardware_purchase', col: 'hardware_purchase_pct', colVerd: 'hardware_purchase_verd', label: 'Ný tæki og vörur',       stutt: 'Ný tæki',    icon: '📦' }
  ];
  var BY_KEY = {};
  CATEGORIES.forEach(function (c) { BY_KEY[c.key] = c; });

  // Fastir þjónustuliðir (akstur, vinna, uppsetning, skýrslugerð/vottun) — sér-
  // flokkur UTAN hópanna sem fær ALDREI afslátt (Agnar 08.12.2026: „hafðu þetta
  // bara í sér afsláttarflokk … ekki inní centerhotels og heimaleigu og benna").
  // Ekki í CATEGORIES (enginn reitur í hópunum), en þekktur svo byKey/label virki.
  var FAST = 'fast_service';
  BY_KEY[FAST] = { key: FAST, col: null, colVerd: null, label: 'Fastir þjónustuliðir', stutt: 'Fastur liður', icon: '🚗', exempt: true };

  // ── Flokkun ───────────────────────────────────────────────────────────────
  // Vöruskráin (`vorur`) er ekki merkt þessum sex flokkum, svo við lesum úr
  // `flokkur` + `nafn`. Raunveruleg dæmi úr skránni eru í prófunum neðst í
  // skjalinu (docs) — „Duft 6 kg. ABC hleðsla" → ext_refill, „Yfirferð
  // Brunaslanga" → hose_service, „Reykskynjari" (vara) → hardware_purchase.
  var SERVICE_FLOKKAR = [
    'þjónusta', 'vinna', 'vinna og akstur', 'hleðsla slökkvitækja', 'yfirferð slökkvitækja'
  ];
  var RE_REFILL   = /(hleðsl|hledsl|hlesl|áfyll|afyll|byrjunargjald|\bhl\.)/;
  var RE_CHECK    = /(yfirfer|yfirferd|skoðun|skodun|ársskoð|arsskod|prófun|profun)/;
  var RE_HOSE     = /(brunaslang|brunaslöng|brunaslong|slöngu|slongu|slanga|slöngur)/;
  var RE_DETECTOR = /(skynjar)/;
  var RE_SERVICE  = /(þjónust|thjonust|vinna|akstur|uppsetning|skýrslu|skyrslu|vottun|förgun|forgun|þrif|hreinsun|viðger|vidger|viðhald|vidhald)/;
  var RE_SYSTEM   = /(brunakerf|viðvörunarkerf|vidvorunarkerf|kerfis)/;
  var RE_CO2      = /(co₂|co2|kolsýr|kolsyr)/;
  var RE_GRAMM    = /\d+\s*(gr|g)\b/;
  // Fastir þjónustuliðir — alltaf fullt verð, í öllum þjónustum.
  var RE_FAST     = /(akstur|uppsetning|rafvirkjavinn|tímavinn|timavinn|dagvinn|yfirvinn|skýrslugerð|skyrslugerd|vottun|\bvinna\b)/;

  function norm(s) {
    return String(s == null ? '' : s).toLowerCase().trim();
  }

  // Handvirk flokkun slær sjálfvirku regluna út. `overrides` er einfalt kort
  // { "<vöru-id>": "<flokkslykill>" } úr app_settings (sjá patch 296) — þar
  // getur Agnar dregið vöru í annan flokk eða tekið hana alveg út (NONE).
  var NONE = 'none';                      // „ekki með í neinum hópsflokki"

  function overrideFor(item, overrides) {
    if (!overrides || !item) return null;
    var id = item.id != null ? item.id : (item.product_id != null ? item.product_id : null);
    if (id == null) return null;
    var v = overrides[String(id)];
    if (!v) return null;                  // null/'' = engin handvirk stilling
    return (BY_KEY[v] || v === NONE) ? v : null;
  }

  // ── Sérflokkar (gagnastýrðir, Agnar 08.12.2026) ────────────────────────────
  // Agnar bætir við eigin flokkum í viðmótinu (geymt í app_settings.discount_cats);
  // appið kallar DiscountEngine.setExtraCategories() við ræsingu. Hver flokkur:
  // { key, label, stutt, icon, kw (leitarorð aðskilin með |), sort, hidden }.
  // Þeir standa UTAN innbyggðu CATEGORIES og fá gildi úr tier.extra[key]
  // ({pct, verd}) í stað dálks. Innbyggðu lyklana má ekki yfirskrifa.
  var EXTRA = [];
  function _reserved(k) {
    if (k === NONE || k === FAST) return true;
    for (var i = 0; i < CATEGORIES.length; i++) if (CATEGORIES[i].key === k) return true;
    return false;
  }
  function compileKw(s) {
    s = String(s == null ? '' : s).trim().toLowerCase();
    if (!s) return null;
    try { return new RegExp(s); } catch (e) { return null; }
  }
  function setExtraCategories(arr) {
    EXTRA.forEach(function (c) { if (BY_KEY[c.key] === c) delete BY_KEY[c.key]; });
    EXTRA = [];
    (Array.isArray(arr) ? arr : []).forEach(function (c) {
      if (!c || c.key == null) return;
      var key = String(c.key).trim();
      if (!key || _reserved(key)) return;
      var cat = {
        key: key, label: c.label || key, stutt: c.stutt || c.label || key,
        icon: c.icon || '🏷️', extra: true, kw: c.kw || '', _re: compileKw(c.kw),
        sort: (+c.sort || 0), hidden: !!c.hidden
      };
      EXTRA.push(cat); BY_KEY[key] = cat;
    });
    EXTRA.sort(function (a, b) { return a.sort - b.sort; });
    return EXTRA.slice();
  }
  function allCategories() {
    return CATEGORIES.concat(EXTRA.filter(function (c) { return !c.hidden; }));
  }

  /**
   * classifyItem({ id, nafn|desc, flokkur, type }[, overrides]) → category key
   * Handvirk stilling fyrst, svo sértækasti sjálfvirki flokkurinn; allt sem er
   * ekki þjónusta telst „ný tæki/vörur".
   */
  function classifyItem(item, overrides) {
    if (typeof item === 'string') item = { nafn: item };
    item = item || {};
    var ov = overrideFor(item, overrides);
    if (ov) return ov;
    var name = norm(item.nafn || item.desc || item.name);
    var flokkur = norm(item.flokkur);

    // Lína sem HEFST á akstri eða vinnu er akstur eða vinna, líka þegar kerfið er nefnt á eftir („Akstur vegna brunakerfis") —
    // annars fengi hún afslátt kerfisins (28.12.2026).
    if (/^(akstur|vinna|rafvirkjavinna|tímavinna|timavinna|dagvinna|yfirvinna)(\s|$|[.,:;(\/-])/.test(name)) {
      for (var _a = 0; _a < EXTRA.length; _a++) if ((EXTRA[_a].key === 'akstur_vinna' || EXTRA[_a].key === 'vinna') && EXTRA[_a]._re && EXTRA[_a]._re.test(name)) return EXTRA[_a].key;
      return FAST;
    }

    // Sérflokkar fyrst (gagnastýrðir): leitarorð flokksins finnst í heitinu.
    // Þeir ganga framar bæði innbyggðum flokkum og fasta-liða-varnarnetinu.
    for (var _x = 0; _x < EXTRA.length; _x++) {
      if (EXTRA[_x]._re && EXTRA[_x]._re.test(name)) return EXTRA[_x].key;
    }
    return innbyggdur(item, name, flokkur);
  }

  // Innbyggði flokkurinn, án sérflokka (líka notaður þegar sérflokkur línunnar er auður hjá hópnum, sjá grunnflokkur)
  function innbyggdur(item, name, flokkur) {
    // Fastir þjónustuliðir (akstur, vinna, uppsetning, skýrslugerð/vottun) — sér-
    // flokkur sem fær ALDREI afslátt, á undan öllu öðru (líka á undan vöru-/
    // þjónustugreiningu, svo t.d. flokkur „akstur" lendi hér þótt heitið þegi).
    if (RE_FAST.test(name) || flokkur === 'akstur' || flokkur === 'vinna' || flokkur === 'vinna og akstur') return FAST;
    if (/^leiga.*byrjunargjald/.test(name)) return 'hardware_purchase';   // sami flokkur og leigan sjálf, ekki áfylling

    var isService =
      SERVICE_FLOKKAR.indexOf(flokkur) >= 0 ||
      item.type === 'service' ||
      RE_REFILL.test(name) || RE_CHECK.test(name) || RE_SERVICE.test(name);

    if (!isService) return 'hardware_purchase';

    // Brunakerfi/viðvörunarkerfi eru sjálfstæð þjónusta — ekki „yfirferð
    // slökkvitækja" þótt orðið ársskoðun komi fyrir.
    if (RE_SYSTEM.test(name)) return 'general_service';
    if (RE_HOSE.test(name)) return 'hose_service';
    if (RE_DETECTOR.test(name)) return 'detector_service';
    if (RE_REFILL.test(name) || flokkur === 'hleðsla slökkvitækja') return 'ext_refill';
    if (RE_CO2.test(name) && RE_GRAMM.test(name)) return 'ext_refill'; // „CO₂ 100 gr."
    if (RE_CHECK.test(name) || flokkur === 'yfirferð slökkvitækja') return 'ext_service';
    return 'general_service';
  }

  // ── Tölur ─────────────────────────────────────────────────────────────────
  // Kommu-þolið (Agnar slær inn „12,5" jafnt sem „12.5"); tómt/NULL skilar null
  // — það er merkingarmunur á „ekkert sett" og „0%".
  function parsePct(v) {
    if (v === null || v === undefined) return null;
    var s = String(v).trim();
    if (!s) return null;
    var n = parseFloat(s.replace(/\s/g, '').replace(',', '.'));
    if (!isFinite(n)) return null;
    return Math.max(0, Math.min(100, n));
  }
  function fmtPct(p) {
    return (Math.round(p * 100) / 100).toString().replace('.', ',');
  }

  // ── Línusérverð (16.12.2026, Agnar: „kanski ættu fyrirtækin að lesa úr Sérverð-flipanum") ──────────────
  // Sérverð einnar línu hjá afsláttarhópi: tier.extra._serverd = { "<lykill>": { pct, verd, heimild, ts } }.
  //   lykill  v:<vöru-id>              — vara úr vöruskrá (Sala, úttektir)
  //           b:<heiti línu, lágstafir> — skoðunarlína brunakerfis (aðeins þegar item.kerfi === 'brunakerfi')
  // Sérverð línu gengur framar flokks-prósentu og flokks-fastaverði hópsins. Aðeins ritað úr Sérverð-flipa rekstrarfélagsins
  // (578), svo hópurinn og línurnar sem eru frábrugðnar honum búa á EINUM stað.
  function normName(s) { return String(s == null ? '' : s).toLowerCase().replace(/\s+/g, ' ').trim(); }
  function serverdKey(item) {
    if (typeof item === 'string') item = { nafn: item };
    if (!item) return null;
    if (item.id != null && item.id !== '') return 'v:' + item.id;
    if (item.kerfi === 'brunakerfi') { var n = normName(item.nafn || item.desc || item.name); return n ? 'b:' + n : null; }
    return null;
  }
  function lineOverride(tier, item) {
    if (!tier || tier.virkt === false) return null;
    var m = tier.extra && typeof tier.extra === 'object' ? tier.extra._serverd : null;
    if (!m || typeof m !== 'object') return null;
    var key = serverdKey(item); if (!key) return null;
    var e = m[key]; if (!e || typeof e !== 'object') return null;
    var p = parsePct(e.pct), v = parseVerd(e.verd);
    if (p === null && v === null) return null;
    return { key: key, pct: p, verd: v, heimild: e.heimild ? String(e.heimild) : '', ts: e.ts ? String(e.ts) : '' };
  }

  // 28.12.2026: sérflokkur sem hópurinn hefur EKKERT skráð á tekur ekki afsláttinn af línunni — innbyggði flokkurinn gildir þá áfram
  // („Ársskoðun brunakerfis" hélt −20 % „Aðrir þjónustuliðir" hjá félagi án brunakerfisafsláttar). Skráð gildi, líka 0, ræður alltaf.
  function grunnflokkur(tier, cat, item) {
    if (!cat.extra || !item) return cat;
    var e = tier.extra && tier.extra[cat.key];
    if (e && (parsePct(e.pct) !== null || parseVerd(e.verd) !== null)) return cat;
    var it = typeof item === 'string' ? { nafn: item } : item, nafn = norm(it.nafn || it.desc || it.name);
    return nafn ? (BY_KEY[innbyggdur(it, nafn, norm(it.flokkur))] || cat) : cat;
  }

  /** Prósenta hópsins fyrir tiltekinn flokk — null ef reiturinn er auður. Með `item` gengur sérverð línunnar framar. */
  function tierPct(tier, categoryKey, item) {
    if (!tier) return null;
    if (item) { var o = lineOverride(tier, item); if (o && o.pct !== null) return o.pct; }
    var cat = BY_KEY[categoryKey];
    if (!cat) return null;
    if (tier.virkt === false) return null;
    cat = grunnflokkur(tier, cat, item);
    if (cat.exempt) return null;
    if (cat.extra) { var ep = tier.extra && tier.extra[cat.key]; return ep ? parsePct(ep.pct) : null; }
    return parsePct(tier[cat.col]);
  }

  // Kommu-þolinn verð-lestur; tómt/NULL → null. Neikvætt telst ógilt.
  function parseVerd(v) {
    if (v === null || v === undefined) return null;
    var s = String(v).trim();
    if (!s) return null;
    var n = parseFloat(s.replace(/\s/g, '').replace(',', '.'));
    if (!isFinite(n) || n < 0) return null;
    return n;
  }

  /** Fast verð hópsins (ISK án vsk) fyrir flokkinn — null ef ekkert sett. Með `item` gengur sérverð línunnar framar. */
  function tierFast(tier, categoryKey, item) {
    if (!tier) return null;
    if (item) { var o = lineOverride(tier, item); if (o) return o.verd; }   // sérprósenta á línu (verd null) víkur föstu verði flokksins til hliðar
    var cat = BY_KEY[categoryKey];
    if (!cat) return null;
    if (tier.virkt === false) return null;
    // auður sérflokkur sækir PRÓSENTU innbyggða flokksins (tierPct) en aldrei fast verð hans: 3.000 kr á „aðra þjónustuliði" er ekki verð kerfisskoðunar
    if (cat.extra) { var ev = tier.extra && tier.extra[cat.key]; return ev ? parseVerd(ev.verd) : null; }
    if (!cat.colVerd) return null;
    return parseVerd(tier[cat.colVerd]);
  }

  /** Ber hópurinn yfirhöfuð einhverja prósentu eða fast verð? */
  function tierHasAny(tier) {
    var sv = tier && tier.extra && typeof tier.extra === 'object' ? tier.extra._serverd : null;
    if (sv && typeof sv === 'object') for (var sk in sv) { if (sv[sk] && (parsePct(sv[sk].pct) !== null || parseVerd(sv[sk].verd) !== null)) return true; }
    var builtin = CATEGORIES.some(function (c) {
      return parsePct(tier && tier[c.col]) !== null ||
             parseVerd(tier && tier[c.colVerd]) !== null;
    });
    if (builtin) return true;
    var ex = tier && tier.extra;
    if (ex) for (var k in ex) { if (ex[k] && (parsePct(ex[k].pct) !== null || parseVerd(ex[k].verd) !== null)) return true; }
    return false;
  }

  function tierOf(clientRow, opts) {
    return (clientRow && (clientRow.discount_tier || clientRow.afslattarhopur)) ||
           (opts && opts.tier) || null;
  }

  /**
   * calculateLineItemPrice(clientRow, itemCategory, basePrice[, opts])
   *
   * @param clientRow    { afslattur_pct, discount_tier|afslattarhopur }
   *                     — röðin úr fyrirtaeki/vidskiptavinir með hópinn tengdan.
   * @param itemCategory flokkslykill ('ext_refill' …) EÐA vöruhlutur
   *                     ({nafn, flokkur}) sem er þá flokkaður sjálfkrafa.
   * @param basePrice    grunnverð línunnar (ISK, án VSK í Sölu).
   * @param opts         { tier, qty } — tier ef hópurinn er ekki á clientRow.
   * @returns {{category, category_label, discount_pct, discount_source,
   *            discount_desc, base_price, final_price, saved}}
   */
  function calculateLineItemPrice(clientRow, itemCategory, basePrice, opts) {
    opts = opts || {};
    var baseNum = parseFloat(String(basePrice == null ? 0 : basePrice).replace(',', '.'));
    var base = (isFinite(baseNum) && baseNum > 0) ? baseNum : 0;

    var category = (typeof itemCategory === 'string' && (BY_KEY[itemCategory] || itemCategory === NONE))
      ? itemCategory
      : classifyItem(itemCategory, opts.overrides);
    var cat = BY_KEY[category] ||
      { key: NONE, col: null, label: 'Utan hópsflokka', stutt: 'Utan flokka', icon: '🚫' };

    // Fastir þjónustuliðir (fast_service) hafa col/colVerd = null, svo hvorki
    // hóps-prósenta né fast hópsverð næst á þá (tierPct/tierFast skila null) —
    // þeir fá því ENGAN hóps-/flokka-afslátt (t.d. ekki brunakerfi −20% á akstur).
    // EN almennur „af öllu" afsláttur (afslattur_pct) gengur framar og gildir
    // líka á þá, svo enginn missi afsláttinn sinn (Agnar 08.12.2026). Það gerist
    // sjálfkrafa hér fyrir neðan af því fromTier verður null → flat-leiðin tekur við.
    var tier = tierOf(clientRow, opts);

    // Fast verð hópsins gengur framar ÖLLU (líka prósentu hópsins) — en aðeins
    // niður á við: fast verð hærra en grunnverðið er hunsað (afsláttarhópur
    // hækkar aldrei verð).
    var itemObj = (itemCategory && typeof itemCategory === 'object') ? itemCategory : null;
    var lo = itemObj ? lineOverride(tier, itemObj) : null;
    var fast = tierFast(tier, category, itemObj);
    if (fast !== null && base > 0 && fast <= base) {
      var fpct = Math.round((1 - fast / base) * 10000) / 100;
      return {
        category: category,
        category_label: cat.label,
        discount_pct: fpct,
        discount_source: (lo && lo.verd !== null) ? 'tier_line' : 'tier_fast',
        discount_desc: 'Afsláttarhópur „' + (tier.tier_name || 'ónefndur') + '" · ' + cat.label + ' — fast verð ' + Math.round(fast) + ' kr',
        base_price: base,
        final_price: Math.round(fast),
        saved: Math.round(base) - Math.round(fast)
      };
    }

    var fromTier = tierPct(tier, category, itemObj);
    var flat = parsePct(clientRow && clientRow.afslattur_pct) || 0;

    var pct, source, desc;
    if (fromTier !== null) {
      // Hópurinn gengur framar — líka þegar hann segir 0%.
      pct = fromTier;
      source = (lo && lo.pct !== null) ? 'tier_line' : 'tier';
      desc = pct > 0
        ? 'Afsláttarhópur „' + (tier.tier_name || 'ónefndur') + '" · ' + cat.label + ' −' + fmtPct(pct) + '%'
        : 'Afsláttarhópur „' + (tier.tier_name || 'ónefndur') + '" · ' + cat.label + ' — enginn afsláttur';
    } else if (flat > 0) {
      pct = flat;
      source = 'flat';
      desc = 'Almennur afsláttur −' + fmtPct(flat) + '%';
    } else {
      pct = 0;
      source = 'none';
      desc = '';
    }

    var final_price = Math.round(base * (1 - pct / 100));
    return {
      category: category,
      category_label: cat.label,
      discount_pct: pct,
      discount_source: source,          // 'tier' | 'flat' | 'none'
      discount_desc: desc,
      base_price: base,
      final_price: final_price,
      saved: Math.round(base) - final_price
    };
  }

  /**
   * Heil karfa: skilar línunum með afslætti + vigtaðri prósentu fyrir
   * körfu-afsláttinn (línur sem fengu hóps-afslátt mega ekki fá hann aftur).
   */
  function calculateCart(clientRow, lines, opts) {
    lines = lines || [];
    var flat = parsePct(clientRow && clientRow.afslattur_pct) || 0;
    // Línurnar fá AÐEINS hóps-afsláttinn bakaðan inn (nákvæmlega eins og
    // `disc_pct` í Sölu, patch 296). Almenni afslátturinn er einn á körfuna og
    // skilar sér sem `cart_discount_pct` — annars væri hann talinn tvisvar.
    var out = lines.map(function (l) {
      var r = calculateLineItemPrice(clientRow, l.category || l, l.unit_price_ex_vat != null ? l.unit_price_ex_vat : l.basePrice, opts);
      if (r.discount_source === 'flat') {
        r.discount_pct = 0;
        r.final_price = Math.round(r.base_price);
        r.saved = 0;
        r.discount_source = 'cart_flat';   // fær afsláttinn á körfustigi
      }
      r.qty = Math.max(0, +l.qty || 0);
      return r;
    });
    var tot = 0, open = 0;
    out.forEach(function (r) {
      var s = r.qty * r.final_price;
      tot += s;
      // Línur með hóps-afslátt EÐA fast hópsverð fá ekki körfu-afsláttinn ofan á.
      if (r.discount_source !== 'tier' && r.discount_source !== 'tier_fast' && r.discount_source !== 'tier_line') open += s;
    });
    return {
      lines: out,
      // Prósentan sem má leggja á KÖRFUNA í heild eftir að hóps-afslættir eru
      // bakaðir í línurnar (0 ef hópurinn nær yfir allt).
      cart_discount_pct: tot > 0 ? Math.round(flat * open / tot * 10) / 10 : flat
    };
  }

  return {
    CATEGORIES: CATEGORIES,
    NONE: NONE,
    setExtraCategories: setExtraCategories,
    allCategories: allCategories,
    extraCategories: function () { return EXTRA.slice(); },
    byKey: function (k) { return BY_KEY[k] || null; },
    classifyItem: classifyItem,
    parsePct: parsePct,
    parseVerd: parseVerd,
    fmtPct: fmtPct,
    tierPct: tierPct,
    tierFast: tierFast,
    lineOverride: lineOverride,
    serverdKey: serverdKey,
    tierHasAny: tierHasAny,
    calculateLineItemPrice: calculateLineItemPrice,
    calculateCart: calculateCart
  };
});
