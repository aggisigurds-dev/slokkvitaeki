/* === ÁRSSKOÐUN v1 ===
 *
 * New top-level sidebar tab "📋 Ársskoðun" — replaces the role that the
 * old Fyrirtækjaþjónustu page had for once-per-year fire-extinguisher
 * inspection customers. Old Fyrirtækjaþjónusta is left untouched.
 *
 * What it shows
 *   • 295 companies that appear in the úttektarskýrslur sheet
 *   • Per-company: kennitala, address, monthly inspection slot, latest
 *     inspection status (2026 done? 2025?), equipment counts, estimated
 *     yearly service revenue (computed from equipment × yfirferð prices,
 *     adjusted by Áminning discount), Áminning note from skuldunautaskrá.
 *
 * Views
 *   • Card view (default) — visual grid like Brunakerfisþjónusta
 *   • List view — dense table, sortable, searchable
 *   • Toggle preserved via localStorage
 *
 * Filters
 *   • Month chips — show only companies whose inspection slot is that month
 *   • Status chips — "Búið 2026" / "Eftir 2026" / "Allt"
 *   • Free-text search (matches name, kt, address)
 *
 * Sort
 *   • Alphabetical (default for card view)
 *   • By inspection month (Jan-Dec → current year roll-over)
 *   • By last-serviced date (oldest first — i.e. most overdue)
 *
 * Detail modal
 *   • Equipment counts in a small grid
 *   • Áminning note (special pricing)
 *   • Estimated yearly revenue
 *   • History list (last inspections by year)
 *   • Quick links to: Fyrirtæki detail · Þjónustutæki (map) · Brunakerfi
 *
 * Data source
 *   • AppSettings.arsskodun_customers — written by tmp_import_arsskodun.mjs
 *     and tmp_enrich_arsskodun.mjs. Schema:
 *       <co_id>: { co_id, equipment:{lettvatn,duft2,duft6_12,co2_2,co2_5,
 *                  brunaslongur,eldvarnarteppi,reykskynjarar},
 *                  inspect_month, last_year_inspected, last_skodun,
 *                  last_skra, annad, history:[…],
 *                  aminning, aminning_parsed, estimated_yearly }
 */
(() => {
  if (window.__arsskodunInstalled) return;
  window.__arsskodunInstalled = true;

  const VIEW_ID = 'view-arsskodun';
  const NAV_KEY = 'arsskodun';
  const STORAGE_KEY = 'arsskodun_customers';
  const LS_VIEW = 'arsskodun_view2';
  const LS_SORT = 'arsskodun_sort';
  const LS_SORTCOL = 'arsskodun_sortCol';
  const LS_SORTDIR = 'arsskodun_sortDir';
  const LS_MONTH = 'arsskodun_month';
  const LS_MONTHS = 'arsskodun_months'; // 2026-07-31: fjöl-val mánaða (fylki; 0 = án mánaðar)
  const LS_STATUS = 'arsskodun_status';
  const LS_SEARCH = 'arsskodun_search';
  // 2026-08-11 (ósk Agnars): fela „slepptir í fyrra" úr ÖLLUM öðrum sýnum og úr
  // talningunum. Þeir eru sofandi kúnnar (endurvirkjunar-listi), ekki vinna sem
  // stendur eftir á árinu — þeir blésu upp „Eftir"-tölurnar og duldu hvað er
  // raunverulega eftir hjá virku kúnnunum.
  const LS_SKIPHIDE = 'arsskodun_hideSkipped';
  const LS_SKIPRAW = 'arsskodun_skipRaw';
  // 2026-08-12 (ósk Agnars): póstnúmera-sían — 'all' = engin sía (öll númer),
  // annars JSON-fylki af völdum númerum ('' = fyrirtæki án skráðs póstnúmers).
  const LS_POSTNR = 'arsskodun_postnr';
  // 15.10.2026 (regla Agnars: „engin stilling má virka bara í einhverju ákveðnu tæki"): síðuvalið hér að ofan býr nú í
  // Vidmot (472) — EITT gildi fyrir allar fimm vélarnar, nýjasta ræður. LS_*-lyklarnir eru aðeins einskiptis upphafsgildi
  // (Vidmot.flytja) og eru fjarlægðir úr localStorage um leið; þeir eru aldrei skrifaðir framar.
  const V = {
    view: 'arsskodun.view', sort: 'arsskodun.sort', sortCol: 'arsskodun.sortCol', sortDir: 'arsskodun.sortDir',
    months: 'arsskodun.months', postnr: 'arsskodun.postnr', status: 'arsskodun.status',
    hideSkipped: 'arsskodun.hideSkipped', skipRaw: 'arsskodun.skipRaw'
  };
  const vLesa = (k, d) => { try { return window.Vidmot ? Vidmot.lesa(k, d) : d; } catch (_) { return d; } };
  const vSetja = (k, v) => { try { if (window.Vidmot) Vidmot.setja(k, v); } catch (_) {} };

  // 14.12.2026 (Agnar — „það sem ég andskotans var að biðja um“): 95 fyrirtæki sem áttu samfellda
  // úttektarsögu í Stólpa 2023–2026 (reikningur lesinn inn í reikningar_rename_log/customer_documents)
  // en bera í dag EKKI fyrirtaeki.er_i_thjonustu=true. Þau detta algjörlega út úr inService() og sjást
  // því HVERGI á þessari síðu í dag — hvorki á Allir-listanum né í Gleymt. Agnar vill GETA SÉÐ
  // þau HÉR (árskassar, skjöl, mánaðardálkur — sömu reitir og restin af borðinu), ekki á Allir viðskiptavinir
  // (sem sýnir hvorki úttektarskýrslur né reikninga né ársreiti — ónýtt fyrir þessa yfirferð).
  //
  // Mælt BEINT í Supabase 14.12.2026 (SQL til endurmælingar: öll reikningar_rename_log.ar milli 2023
  // og 2026 með flokkur in ('slokkvitaeki','brunakerfi'), pöruð við customer_documents.invoice_number →
  // fyrirtaeki_id, síuð á fyrirtaeki.er_i_thjonustu is not true).
  //
  // FÖST SNAPMYND, EKKI lifandi endurreikningur: joinið að ofan er þungt að endurgera í vafranum við
  // hverja opnun (margra-þrepa pörun, engin ein tafla/view ber svarið í dag) og á EKKI að hægja á venjulegu
  // loadAll()-hleðslunni sem öll síðan byggir á. Í staðinn er sjálft ID-settið (þessi 95) fast hér — en
  // HVERT FÉLAG er lesið LIFANDI úr `allCompanies`/`buildArs()` (sjá ensureExService neðar), svo tæki,
  // skjöl og mánuður uppfærast eins og hjá hverju öðru fyrirtæki. Talan sjálf (95) endurnýjast ekki
  // sjálfkrafa þegar fleiri Stólpa-reikningar bætast við — næsta endurmæling uppfærir þennan lista.
  const EXSERVICE_FIDS = new Set([
    133, 146, 150, 169, 194, 352, 504, 511, 518, 522, 526, 576, 579, 586, 588, 589, 591, 593, 595, 596,
    656, 683, 690, 691, 705, 749, 791, 796, 800, 804, 808, 809, 815, 820, 833, 853, 1054, 1057, 1105, 1107,
    1119, 1124, 1126, 1133, 1148, 1149, 1152, 1182, 1201, 1206, 1224, 1227, 1331, 1333, 1344, 1379, 1380, 1388,
    1549, 1573, 1634, 1649, 1650, 1682, 1703, 1736, 1750, 1849, 1933, 2003, 2004, 2005, 2006, 2007, 2008, 2009,
    2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026, 2027, 2028
  ]);

  function getSB() { return (window.DB && window.DB.sb) || null; }
  // 25.09.2026 (Agnar: „sami texti á báðum stöðum, samstillt, vistast alltaf"): ferðanótan ER athugasemd fyrirtækisins
  // (banner_note) — gagnagrunns-kveikjan trg_fyrirtaeki_nota_samstilling heldur plan_note = banner_note. Athugasemdin getur
  // verið í mörgum línum en reiturinn hér er einnar línu <input>, sem STRÝKUR línubil út. Línubil sýnd sem „ ↵ " og
  // breytt aftur í línubil við vistun, svo breyting hér fletji aldrei út texta sem var skrifaður á fyrirtækjasíðunni.
  function notaSyn(t) { return String(t == null ? '' : t).replace(/\r?\n/g, ' ↵ '); }
  function notaLesa(v) { return String(v == null ? '' : v).replace(/\s*↵\s*/g, '\n').trim(); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c =>
      ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }
  function fmtKr(n) {
    const v = Math.round(Number(n) || 0);
    if (!v) return '—';
    return v.toLocaleString('is-IS').replace(/,/g, '.') + ' kr';
  }
  function fmtKrShort(n) {
    const v = Math.round(Number(n) || 0);
    if (v === 0) return '—';
    if (v >= 1000000) return (v / 1000000).toFixed(1).replace('.0','').replace('.', ',') + 'M';
    if (v >= 10000) return Math.round(v / 1000) + 'þ';
    if (v >= 1000) return (v / 1000).toFixed(1).replace('.', ',') + 'þ';
    return String(v);
  }
  const MONTHS_IS = ['Janúar','Febrúar','Mars','Apríl','Maí','Júní','Júlí','Ágúst','September','Október','Nóvember','Desember'];
  const MONTHS_IS_SHORT = ['Jan','Feb','Mar','Apr','Maí','Jún','Júl','Ágú','Sep','Okt','Nóv','Des'];

  // `last_skodun` er FRJÁLS TEXTI úr innflutningnum, ekki ISO-dagsetning: hún
  // kemur langoftast sem „2026-febrúar“. Fyrsta atlagan hér sneri einfaldlega við
  // um bandstrikið eftir .slice(0,10) — sem klippti „febrúar“ í „febrú“ og skilaði
  // „febrú.2026“ í 78px dálkinn. Þáttum í staðinn og styttum með MONTHS_IS_SHORT.
  function stuttSkodun(v) {
    const t = String(v).trim();
    let m = /^(\d{4})-(\d{1,2})(?:-\d{1,2})?$/.exec(t);       // 2026-02 / 2026-02-15
    if (m) {
      const i = +m[2];
      return (i >= 1 && i <= 12 ? MONTHS_IS_SHORT[i - 1] + '. ' : '') + m[1];
    }
    if (/^\d{4}[-\s]*$/.test(t)) return t.slice(0, 4);           // „2025-“ — ártal án mánaðar
    m = /^(\d{4})[-\s]+(.+)$/.exec(t);                          // 2026-febrúar
    if (m) {
      // Upprunagögnin eru handslegin: „oktober“ kemur fyrir við hlið „október“.
      // Berum saman broddstafalaust og NFC-samræmt, sama og gert er í leitinni.
      const flat = x => x.normalize('NFD').replace(/[̀-ͯ]/g, '')
                         .replace(/ð/g, 'd').replace(/þ/g, 'th').replace(/æ/g, 'ae').toLowerCase();
      const leit = flat(m[2].trim());
      const i = MONTHS_IS.findIndex(n => flat(n) === leit);
      return (i >= 0 ? MONTHS_IS_SHORT[i] + '. ' : m[2].trim() + ' ') + m[1];
    }
    return t.length > 12 ? t.slice(0, 11) + '…' : t;             // óþekkt form — sýnum það óbrenglað
  }


  // 2026-06: yearly estimate = Σ(tæki × Yfirferð) + these per-company add-ons.
  // NO recharge (hleðsla) — Agnar's choice, recharge isn't a yearly cost.
  const SKYRSLUGERD = 4340;   // Skýrslugerð: 3500 + 24% VSK (once per year)
  const AKSTUR_UNIT = 3720;   // Akstur: 3000 + 24% VSK × akstur_multiplier
  // Filter out junk áminning entries — sometimes the sheet has "0 kr",
  // "FALSE", or short throwaway strings that aren't real notes.
  //
  // Some rows got polluted with a leading "FALSE" / "TRUE" / "0 kr" /
  // "FALSE\n" prefix during the earlier Viðskiptavinir-sheet enrichment
  // (the parser read one column too early — c[38]=Falinn? instead of
  // c[39]=Áminning). Cheaper to strip at read time than to re-import.
  // 2026-08-27 (Agnar: „can you get rid of this extra text, I cant delete it
  // anywhere"): innflutningurinn skeytti sömu áminningunni AFTUR aftan við þá
  // sem fyrir var, aðskilinni með „---". 19 af 35 áminningum voru þannig og 17
  // þeirra bókstaflega sama setningin tvisvar („20% afsláttur af efni og vinnu
  // --- 20% afsláttur af efni og vinnu"). ✕-takkinn á röðinni EYÐIR ALLRI
  // áminningunni — líka afslættinum sem á að halda sér — svo það var engin leið
  // að fjarlægja bara afritið. Þess vegna: klofið á „---", hlutar bornir saman
  // eftir að bil/hástafir/FALSE-rusl er normaliserað, og afritum hent.
  // Þetta er ÖRYGGISNET jafnt sem lagfæring: keyri innflutningurinn aftur og
  // tvöfaldi textann á ný, sést það samt ekki.
  const _aminJunk = /^(0\s*kr|false|true|—|-|0|null)$/i;
  const _aminNorm = s => String(s).toLowerCase().replace(/\s+/g, ' ').replace(/[.,;:]/g, '').trim();
  function cleanAminning(s) {
    const raw = String(s == null ? '' : s).trim();
    if (!raw) return '';
    let parts = raw.split(/\n*-{3,}\n*/)
      .map(p => p.replace(/^(false|true|null)\s*[\n,;.\s]*/i, '').trim())
      .filter(Boolean);
    if (parts.length > 1) parts = parts.filter(p => !_aminJunk.test(p));
    const keep = [];
    parts.forEach(p => {
      const n = _aminNorm(p);
      // Afrit = nákvæmlega eins EÐA annar hlutinn rúmast inni í hinum (t.d.
      // „15% afsláttur\nTengiliður…" vs „Tengiliður…"). Þá er LENGRI útgáfan
      // geymd, svo aukaupplýsingar tapist aldrei.
      const i = keep.findIndex(k => { const kn = _aminNorm(k); return kn === n || kn.includes(n) || n.includes(kn); });
      if (i < 0) keep.push(p);
      else if (p.length > keep[i].length) keep[i] = p;
    });
    let t = keep.join(' · ');
    // Gömlu heildar-síurnar óbreyttar (sjá skýringu að ofan um FALSE/TRUE-rusl).
    t = t.replace(/^(false|true|0\s*kr|null|—|-)\s*[\n,;.\s]*/i, '').trim();
    if (!t) return '';
    if (_aminJunk.test(t)) return '';
    // Stutt en tölulegt („10%") er RAUNVERULEG áminning — aðeins stuttir
    // orðaslumpar án tölu eru rusl. Áður féll „10%" hér út um leið og
    // „---0 kr"-halinn var hreinsaður af.
    if (t.length < 4 && !/[0-9%]/.test(t)) return '';
    if (/^h(æ|a)\s*h(ó|o)w*\s*$/i.test(t)) return ''; // "hæ hó" test entry
    return t;
  }

  function fmtKt(k) {
    const s = String(k || '').replace(/[^0-9]/g, '');
    if (s.length === 10) return s.slice(0, 6) + '-' + s.slice(6);
    return s || '';
  }

  // ── Data loader ──────────────────────────────────────────────────────────
  let _cache = { list: [], byId: {}, allCompanies: [] };
  // Stale-while-revalidate (verkefnalisti c881bcfa, 2026-07-09): síðasta
  // reiknaða listanum er haldið í localStorage svo kald opnun málar STRAX
  // (gamla eintakið) og ferskt hleðst hljóðlega í bakgrunni — í stað þess að
  // síminn horfi á „Hleður…" (eða, verra, tóma „0 fyrirtæki" síðu) í nokkrar
  // sekúndur meðan fjórar töflur eru sóttar.
  const SNAP_KEY = 'ars_snapshot_v1';
  let _loadingAll = false;   // satt meðan loadAll er í gangi — stýrir „Hleður"-tómastöðunni
  function readSnapshot() {
    try {
      const s = JSON.parse(localStorage.getItem(SNAP_KEY) || 'null');
      return (s && Array.isArray(s.list) && s.list.length) ? s : null;
    } catch (_) { return null; }
  }
  function listiMedTaeki(list) {
    var n = 0;
    (list || []).forEach(function (c) {
      var a = c && c._ars;
      if (!a) return;
      if ((a._units && a._units.length) || (+a._unit_count || 0) > 0) n++;
    });
    return n;
  }
  function writeSnapshot() {
    // tolur fylgir með svo talnakortin sýni síðustu þekktu tölu STRAX á
    // snapshot-málun (í stað „—" þar til ferska sóknin klárar).
    // 2026-09-08: fcCur + klaradCur FYLGJA MEÐ. Án þeirra dæmdi kalda málunin
    // `isDoneYear` eingöngu út frá blobbinu — gap-flögg og klarad-pör vantaði —
    // og „Búið 2026" birtist of hátt og hrapaði svo þegar ferska sóknin lenti.
    // Talan á að vera RÉTT strax, ekki leiðrétta sig fyrir augunum á notandanum.
    // 02.10.2026: tóm tækjatala má ekki yfirskrifa góðan snapshot. PR 879
    // tæmdi bakgrunns-sóknina; ef hleðsla las prófílsneið sem „öll tæki"
    // urðu allar SLT/BSL/RS-tölur 0 og næsta opnun málaði þær aftur.
    try {
      if (!listiMedTaeki(_cache.list)) {
        var fyrri = readSnapshot();
        if (fyrri && listiMedTaeki(fyrri.list)) return;
      }
      // 14.12.2026: _units per félag fyllti ars_snapshot_v1 (~5 MB) og kvótann —
      // 461 hreinsaði, loadAll skrifaði aftur, AppSettings.save skilaði false.
      // Talningin (_unit_count) dugar fyrstu málun; tækin koma með ferskri sókn.
      var list = (_cache.list || []).map(function (c) {
        if (!c || !c._ars || !c._ars._units) return c;
        var x = Object.assign({}, c);
        x._ars = Object.assign({}, c._ars);
        delete x._ars._units;
        return x;
      });
      var payload = JSON.stringify({
        t: Date.now(), list: list, tolur: _cache.tolur || null,
        fc: _cache.fcCur || null,
        kl: _cache.klaradCur ? Array.from(_cache.klaradCur) : null,
      });
      if (payload.length > 900000) return;   // ~1,8 MB UTF-16 — láta 461/kvóta um rest
      localStorage.setItem(SNAP_KEY, payload);
    }
    catch (_) {}   // t.d. QuotaExceeded — snapshot er bara hraðabót
  }

  // 23.09.2026 (Agnar: „reyna koma í veg fyrir multiloade"): fjórir kallarar (190 Þjónustuverkstæði, 304 Fjármál-LIVE,
  // show() og bakgrunns-endurnýjun) gátu ræst hleðsluna á sömu sekúndu — hver sótti ALLT mengið og síðasta svarið yfirskrifaði
  // hin. Nú deila samtíma kallarar EINNI sókn; sá sem kallar EFTIR að henni lauk fær ferska hleðslu eins og áður.
  let _loadP = null;
  let _loadGen = 0;
  let _exServiceLoading = null;   // 14.12.2026: löt-sótt (aðeins þegar flipinn opnast), sjá ensureExService
  function loadAll() {
    if (_loadP) return _loadP;
    const gen = ++_loadGen;
    _loadingAll = true;
    _loadP = (async () => {
      try {
        const r = await _loadAllInner();
        if (gen !== _loadGen) return null;
        return r;
      } finally {
        _loadingAll = false;
        _loadP = null;
      }
    })();
    return _loadP;
  }
  function arsSynVirk() {
    const v = document.getElementById(VIEW_ID);
    return !!(v && (v.classList.contains('active') || v.style.display === 'block'));
  }
  async function _loadAllInner() {
    // 08.09.2026: við ræsingu getur DB.sb verið óstofnað þegar fyrsta bakgrunns-sóknin
    // (show → backgroundRefresh) fer af stað — þá skilaði þetta STRAX og tómt, undirskriftin
    // stóð óbreytt („changed:false") og borðið sat á snapshot-tölunum („Búið 2026" 386 í
    // stað 338) þar til eitthvað annað teiknaði. Bíðum eftir clientinum (allt að 10 s).
    let SB = getSB();
    for (let i = 0; !SB && i < 40; i++) { await new Promise(r => setTimeout(r, 250)); SB = getSB(); }
    if (!SB) return;

    // 2026-06-21 (perf): kick off the INDEPENDENT loads CONCURRENTLY instead of
    // awaiting them one-by-one. The cold open spent ~3s here because AppSettings,
    // fyrirtaeki, uttaeki (6 pages) and vorur were fetched sequentially even
    // though none depends on another — running them in parallel collapses the
    // wall-clock to the slowest single chain. (Paging WITHIN each fetch is still
    // sequential, as it must be.)
    const appSettingsP = (window.AppSettings && window.AppSettings.load)
      ? Promise.resolve(window.AppSettings.load()).catch(() => {})
      : Promise.resolve();
    // Load ALL fyrirtaeki rows. Supabase caps each response at 1000 rows
    // (server-side "Max rows"), so .range() alone is not enough — page through.
    // 30.09.2026: þetta var ÞRIÐJA eintakið af sömu fyrirspurn. `Companies.load()`
    // er `_loadP`-varið og deilir EINNI sókn (CLAUDE.md: „samtíma hleðslur eiga
    // að deila EINNI sókn"), sækir `select('*')` með sömu síu og sömu röðun, og
    // ber því öll sextán sviðin hér að neðan OG `ovisst` sem `ovissP` þurfti.
    // Tvær sjálfstæðar sóknir í `fyrirtaeki` verða að núlli — og um leið hverfur
    // kapphlaupið um `Companies.list`, þar sem síðasta svarið yfirskrifaði hin.
    // Bein fyrirspurn er varaleið ef Companies er ekki til eða skilar tómu.
    const deiltP = (window.Companies && typeof Companies.load === 'function')
      ? Promise.resolve(Companies.load()).then(
          () => (Array.isArray(Companies.list) && Companies.list.length) ? Companies.list : null,
          () => null)
      : Promise.resolve(null);

    const companiesP = deiltP.then(rows => rows || DB.fetchAll((from, to) => SB.from('fyrirtaeki')
      .select('id,nafn,kennitala,simi,farsimi,heimilisfang,netfang,tengiliður,athugasemdir,vefsida,er_i_thjonustu,customer_base_id,created_at,postnumer,plan_note')
      .is('deleted_at', null)
      .order('nafn')
      .range(from, to))).catch(error => { console.error('[arsskodun] loadAll', error); return null; });
    // 2026-06-01: tæki count + estimated yearly revenue are DERIVED LIVE from the
    // real uttaeki table (status='active'); pricing from the vorur "yfirferð"
    // rates (single source of truth) with hardcoded fallbacks. Both run in
    // parallel with the company + settings loads.
    const unitsP = loadActiveUnitsByFid(SB).catch(() => ({}));
    const nextInspP = loadNextInspByFid(SB).catch(() => ({}));
    // 2026-09-08 (Agnar: „eða setja í Hide"): sama felu-merki og „🕶 Óvissir"
    // í patch 157 (fyrirtaeki.ovisst). Eitt merki fyrir báðar síður — félag sem
    // er falið í Allir viðskiptavinir á ekki að standa eftir á vinnulistanum í
    // Ársskoðun. DB.fetchAll pagar (audit-pagination krefst þess).
    // `ovisst` er dálkur á sömu röðum — hann þarf enga eigin ferð.
    const ovissP = deiltP.then(rows => {
      if (rows) return new Set(rows.filter(r => r && r.ovisst).map(r => +r.id));
      if (!(window.DB && DB.fetchAll)) return new Set();
      return DB.fetchAll((from, to) => SB.from('fyrirtaeki').select('id').eq('ovisst', true).order('id').range(from, to))
        .then(rs => new Set((rs || []).map(r => +r.id)));
    }).catch(() => new Set());
    const priceP = loadYfirferdPrices(SB).catch(() => ({}));
    // 2026-07-14: authoritative "last inspection" facts parsed from each
    // company's most-recent úttektarskýrsla PDF (inspection month + per-category
    // device counts). Table arsskodun_report_facts is populated by the report
    // extractor. When a company has a facts row it becomes the source of truth
    // for BOTH the Skoðun month and the Tæki count — overriding the name-matched
    // uttaeki guess (auto-generated placeholders) and any stale blob month.
    const factsP = DB.fetchAll((from, to) => SB.from('arsskodun_report_facts')
      .select('fyrirtaeki_id,inspect_month,equipment,report_year,total_devices,athugasemdir,annad,aths_ar')
      .order('fyrirtaeki_id').range(from, to))
      .then(d => d || [])
      .catch(() => []);
    // 08.09.2026: reikninga-staðreyndir (uttekt_reikningur_facts, heimild reikningur-060)
    // fyrir EFTIRLITIÐ „prófíll stemmir við skýrslu EÐA reikning" — nýjasti reikningur per
    // stað. Aðeins samanburður; yfirskrifar ALDREI TÆKI-töluna (sjá _misraemi að neðan).
    const invFactsP = DB.fetchAll((from, to) => SB.from('uttekt_reikningur_facts')   // 959 raðir 30.12.2026: þakið er 1000
      .select('fyrirtaeki_id,invoice_year,invoice_date,equipment,total_devices')
      .order('invoice_date', { ascending: false, nullsFirst: false }).order('id', { ascending: false }).range(from, to))
      .then(d => d || [])
      .catch(() => []);
    // 22.11.2026 — RAUNREIKNUNIN HANGIR Á EINUM REIT (Agnar: „raunreiknun ætti að miðast bara við þennan
    // reit í ársskoðun og leggjast saman fyrir mánuðinn og síðan árið" · „setur kanski bara tengingu við
    // alltaf bara þennann reit").
    // Reiturinn er SAMTALS M. VSK neðst í kostnaðartöflu úttektarinnar (patch 129). Meðan heimsóknin er
    // opin stendur hann í `inspection_trips[coId].computed.total`. Þegar heimsóknin er kláruð (165
    // finalizeVisit) er ferðin HREINSUÐ — og þar slitnaði tengingin: aðeins 213 af 612 stöðum báru raun-
    // tölu 21.11, hinir féllu aftur á áætlun og ↻ gat engu breytt (mælt í vafra: fetch keyrði, engin villa,
    // engin tala hreyfðist). Salan sem verður til úr NÁKVÆMLEGA sama reit geymir hann hins vegar varanlega:
    // `solur.samtals` er reiknað úr `linur` með sömu stærðfræði og taflan prentar (165 totalsFromLinur).
    // Tengingin við reitinn er því: kláruð úttekt → salan · opin heimsókn → reiknivélin · annars → áætlun.
    // Aðeins `vidskiptategund='uttekt'` — búðarsala og brunakerfi eru ekki ársþjónustan.
    //
    // KREDITNÓTUR (rýni 22.11.2026 — MÆLT BROT, lagað áður en þetta fór í loftið):
    // Þær eru geymdar NEIKVÆÐAR (26-credit-invoice.js:283 `const total = -(ex + vsk)`) og teljast með, svo
    // kreditfærður + endurgerður staður nettast rétt. EN kreditnóta sem vísar á BAKFÆRÐA (void) sölu má ekki
    // telja: upprunasalan er þegar úti og sama salan dregst þá frá TVISVAR. Sama vörn og eina tekjureglan
    // hefur (`netlify/functions/_tekjur.cjs:25`). Án hennar mældist einn staður með 6.468 kr þar sem
    // reikningurinn sem stendur á staðnum er 58.987 kr — og talan var MERKT raunreiknuð, svo hún trompaði
    // áætlunina þegjandi.
    //
    // NÚLL ER SVAR, EKKI ÞÖGN: staður sem var fullkreditfærður og ekkert endurgert nettast í 0. Það er RAUN-
    // talan hans (ekkert var rukkað) og má ekki falla þegjandi á áætlun — annars teljast tekjur fyrir verk sem
    // var bakfært. Þess vegna ræður `n` (fundust sölur) því hvort heimildin er salan, ekki `kr > 0`.
    const CUR_YEAR = new Date().getFullYear();
    const uttektSalurP = (async () => {
      const m = {}, utan = { n: 0, kr: 0 };
      try {
        const velja = (stada) => (from, to) => SB.from('solur')
          .select('id,customer_id,samtals,created_at,num,hidden,credit_of')
          .eq('status', stada).eq('vidskiptategund', 'uttekt')
          .gte('created_at', CUR_YEAR + '-01-01').lt('created_at', (CUR_YEAR + 1) + '-01-01')
          .order('id').range(from, to);
        const saekja = async (stada) => {
          const q = velja(stada);
          if (window.DB && DB.fetchAll) return await DB.fetchAll(q);
          // Varaleiðin pagar sjálf. Fastur 1000-gluggi hefði skorið ÞEGJANDI þegar úttektarsölum ársins
          // fjölgar yfir þúsund (~600 á ári núna) — og enginn vörður sér slíka klippingu (rýni 22.11).
          const allt = [];
          for (let from = 0; from < 20000; from += 1000) {
            const d = (((await q(from, from + 999)) || {}).data) || [];
            allt.push(...d);
            if (d.length < 1000) break;
          }
          return allt;
        };
        const [rows, voidRows] = await Promise.all([saekja('final'), saekja('void')]);
        const bakfaerdar = new Set((voidRows || []).map(s => String(s.id)));
        (rows || []).forEach(s => {
          if (s.hidden) return;
          // Kreditnóta á bakfærða sölu: upprunasalan er þegar úti.
          if (s.credit_of != null && bakfaerdar.has(String(s.credit_of))) return;
          // Sala sem hangir ekki á stað kemst ekki inn í töluna — hún er TALIN, ekki þögguð
          // (t.d. eftir `faera_kt`, sem færir `customer_id` á greiðandann, 369-krofu-vinnugluggi.js).
          if (s.customer_id == null) { utan.n++; utan.kr += (+s.samtals || 0); return; }
          const k = String(s.customer_id);
          const e = m[k] || (m[k] = { kr: 0, n: 0, sidast: '', num: '' });
          e.kr += (+s.samtals || 0);
          e.n++;
          if (!e.sidast || String(s.created_at) > e.sidast) { e.sidast = String(s.created_at); e.num = s.num || ''; }
        });
      } catch (_) {}
      m._utan = utan;
      return m;
    })();
    // 11.12.2026 (Agnar: „Já, merkta sér") — ÞRIÐJA HEIMILDIN: RUKKAÐ AF STÓLPA. Úttektir jan.–maí 2026 rukkaði Stólpi
    // (fyrri eigandi) fyrir yfirtökuna; fyrsta úttektarsala appsins er 11.06.2026, svo þær eignir báru enga raun-tölu
    // (mælt 11.12: 113 eignir með Stólpa-reikning sem stemmir upp á krónu við bókhald Stólpa). Talin hér AÐEINS þegar
    // reikningurinn er STAÐFESTUR (customer_documents.reviewed — Skýrslu-stöð) og PARAÐUR við eignina (document_pairs
    // klarad, úttekt, árið) og frá Stólpa (dagsettur fyrir STOLPI_TIL eða Stólpa-númer). Salan og opin heimsókn trompa hana alltaf, svo enginn
    // reikningur telst tvisvar. customer_documents.amount er m. vsk (545/562 stemma við solur.samtals) — sami grunnur
    // og reiturinn. Merkt sér ('stolpi') svo tekjur fyrri eiganda blandist aldrei þegjandi við okkar.
    const STOLPI_TIL = '2026-06-11';
    const stolpiRaunP = (async () => {
      const m = {};
      try {
        const pq = (from, to) => SB.from('document_pairs').select('id,fyrirtaeki_id,invoice_doc_id')
          .eq('year', CUR_YEAR).eq('service_type', 'uttekt').eq('status', 'klarad')
          .not('invoice_doc_id', 'is', null).not('fyrirtaeki_id', 'is', null)
          .order('id').range(from, to);
        const pairs = (window.DB && DB.fetchAll) ? (await DB.fetchAll(pq)) || []
          : ((((await pq(0, 4999)) || {}).data) || []);
        const docIds = Array.from(new Set(pairs.map(p => p.invoice_doc_id)));
        const docs = {};
        for (let i = 0; i < docIds.length; i += 200) {
          const r = await SB.from('customer_documents')
            .select('id,fyrirtaeki_id,amount,invoice_number,doc_date,reviewed,is_duplicate,doc_type,vidskiptategund')
            .in('id', docIds.slice(i, i + 200));
          ((r && r.data) || []).forEach(d => { docs[String(d.id)] = d; });
        }
        const seen = {};
        pairs.forEach(p => {
          const d = docs[String(p.invoice_doc_id)];
          if (!d || !d.reviewed || d.is_duplicate || d.amount == null) return;
          if (d.doc_type !== 'reikningur' || d.vidskiptategund !== 'uttekt') return;
          if (String(d.fyrirtaeki_id) !== String(p.fyrirtaeki_id)) return;
          // Stólpa-reikningur: dagsettur fyrir STOLPI_TIL, EÐA (48 af 113 bera enga dagsetningu, mælt 11.12) sex stafa Stólpa-
          // númer 1xxxxx. Appið og Payday nota R-000xxx/R-001xxx og K26xxxxx — engin skörun (mælt 11.12: 0 sölur á 100000–199999).
          const nrStolpi = /^1\d{5}$/.test(String(d.invoice_number || '').replace(/\D/g, ''));
          if (!nrStolpi && !(d.doc_date && String(d.doc_date) < STOLPI_TIL)) return;
          const k = String(p.fyrirtaeki_id);
          const nr = String(d.invoice_number || ('doc' + d.id));
          const sn = seen[k] || (seen[k] = new Set());
          if (sn.has(nr)) return;
          sn.add(nr);
          const e = m[k] || (m[k] = { kr: 0, n: 0, num: '' });
          e.kr += (+d.amount || 0);
          e.n++;
          if (!e.num) e.num = d.invoice_number || '';
        });
      } catch (_) {}
      return m;
    })();
    // 2026-08-17 (Agnar — Pizzan: „everything yellow but still Skoðað 2026 …
    // link that also to the 26 label color"): fact-check staða yfirstandandi
    // árs (year_factcheck, sama tafla og árs-merkin í 187/199) TROMPAR
    // „Skoðað <ár>"-stöðuna: 'gap' (gult) = EKKI búið · 'human' (grænt) = búið
    // · annars ræður blobbinn (last_year_inspected). Tvísmellur á '26-merkið
    // verður þannig rofinn fyrir stöðuna líka.
    const fcCurP = SB.from('year_factcheck').select('co_id,status').eq('year', new Date().getFullYear())
      .then(r => { const m = {}; ((r && r.data) || []).forEach(x => { m[String(x.co_id)] = x.status; }); return m; })
      .catch(() => ({}));
    // 2026-08-19 (Agnar #11 — „fyrirtæki í þjónustu are not syncing to ársskoðun …
    // Hamraborg 7"): document_pairs klarad úttektar-pör yfirstandandi árs (per
    // fyrirtaeki_id) er DVARANDI „úttekt ársins fullbúin"-merkið sem Agnar viðheldur
    // handvirkt þvert á öppin. Það TROMPAR staðnað `gap`-flagg í isDoneYear (gap var
    // oft skrifað ÁÐUR en verkið kláraðist). Sami lykill og '26-merkin í 187/199.
    const klaradCurP = (async () => {
      const r = await SB.from('document_pairs').select('fyrirtaeki_id,invoice_doc_id')
        .eq('year', new Date().getFullYear()).eq('service_type', 'uttekt').eq('status', 'klarad');
      const rows = (r && r.data) || [];
      // Sama sía og 187 loadPairs: uttekt+klarad par á brunakerfis-reikningi
      // (Grandi 2026 → R-108001) má ekki græn-mála slökkvitækja-árið. Fail-open
      // ef skip-sóknin klikkar — annars slokknar Hamraborg 7.
      // 28.11.2026: úðaslökkvikerfisreikningur (vatnsudakerfi, R-001236) er heldur ekki slökkvitækjaárið — sama sía og 187:239.
      const skip = new Set();
      try {
        for (let from = 0; ; from += 500) {
          const ir = await SB.from('customer_documents')
            .select('id')
            .eq('doc_type', 'reikningur')
            .in('vidskiptategund', ['brunakerfi', 'vatnsudakerfi', 'stigleidsla', 'neydarlysing'])   // 02.12.2026: + stigleiðsla (546)
            .range(from, from + 499);
          const invs = (ir && ir.data) || [];
          invs.forEach(d => { if (d && d.id != null) skip.add(d.id); });
          if (invs.length < 500) break;
        }
      } catch (e) {
        if (typeof window.logProblem === 'function') {
          window.logProblem('arsskodun', 'bru_invoice_skip_failed', { detail: String((e && e.message) || e).slice(0, 200) });
        }
      }
      const s = new Set();
      rows.forEach(x => {
        if (x.fyrirtaeki_id == null) return;
        if (x.invoice_doc_id && skip.has(x.invoice_doc_id)) return;
        s.add(String(x.fyrirtaeki_id));
      });
      return s;
    })().catch(() => new Set());
    // 2026-08-13 (Agnar): talnakortin þrjú efst (Fjöldi / Búið / Eftir) lesa
    // EINA sannleikstölu úr Supabase-viewinu v_thjonustu_tolur í stað
    // staðbundinna JS-útreikninga sem ráku í sundur við grunninn
    // (689/309/314 á kortunum vs 612/245/263 í grunninum). buid_2026 +
    // eftir_2026 = i_arsskodun alltaf. Á villu sýna kortin „—", aldrei
    // heimareiknaða tölu.
    const tolurP = SB.from('v_thjonustu_tolur').select('*').single()
      .then(r => (r && r.data) || null)
      .catch(() => null);
    // 2026-08-14: besti þekkti skoðunarmánuðurinn úr v_skodunar_manudur —
    // sameinar skýrslu- OG reikninga-mánuði (44 staðir eiga mánuð sem kemur
    // AÐEINS úr úttektar-reikningi, t.d. Norðurbrú 1 → maí). Fyllir aðeins í
    // eyðu, á undan next_insp-ágiskuninni.
    // 14.09.2026: .limit(3000) skilaði samt 1000 af 1.250 röðum (PostgREST-þakið).
    // Blaðsíðuflett; viewið ber enga id, fyrirtaeki_id er einkvæmt (ein röð á stað).
    const skManP = DB.fetchAll((from, to) => SB.from('v_skodunar_manudur').select('fyrirtaeki_id,inspect_month,heimild').order('fyrirtaeki_id').range(from, to))
      .catch(e => {
        if (typeof window.logProblem === 'function') {
          window.logProblem('arsskodun', 'skodunar_manudur_failed', { detail: String((e && e.message) || e).slice(0, 200) });
        }
        return [];
      });
    // 2026-07-17 (❓ Óvíst triage): skýrslu-ÁR hvers félags úr customer_documents
    // (Drive-hryggnum) — knýr sönnunar-merkin á Óvíst-flipanum. Síðuskipt (töflurnar
    // eru komnar yfir 1000-raða klippingu Supabase) og fail-safe (tómt map á villu).
    const docYearsP = (async () => {
      const byCo = {}, byBase = {}, bruByCo = {};
      try {
        for (let from = 0; ; from += 1000) {
          const r = await SB.from('customer_documents')
            .select('fyrirtaeki_id,customer_base_id,year,doc_type')
            .in('doc_type', ['uttektarskyrsla', 'brunakerfi'])
            .range(from, from + 999);
          const rows = (r && r.data) || [];
          rows.forEach(d => {
            const y = +d.year || 0; if (!y) return;
            // 2026-07-29 (Agnar): brunakerfis-skýrsla mátti EKKI lengur telja sem
            // slökkvitækja-skýrsla ársins — hún lét „📄 Skýrsla 2026 til" kvikna á
            // þessari síðu þótt engin úttektarskýrsla væri til. Ártölin eru því
            // aðskilin: `byCo/byBase` = AÐEINS úttektarskýrslur, `bruByCo` heldur
            // brunakerfinu til hliðar (það sannar áfram að kúnninn sé raunverulegur
            // í ❓ Óvíst-þríflokkuninni, en segir ekkert um slökkvitækin).
            const bruna = d.doc_type === 'brunakerfi';
            if (d.fyrirtaeki_id != null) {
              const m = bruna ? bruByCo : byCo;
              (m[String(d.fyrirtaeki_id)] = m[String(d.fyrirtaeki_id)] || new Set()).add(y);
            } else if (!bruna && d.customer_base_id != null) {
              // Aðeins munaðir (engin fyrirtaeki_id). Site-merktar skýrslur í
              // byBase máluðu 2026-grænt á Plaza frá Klöpp/Grandi (base 146).
              (byBase[String(d.customer_base_id)] = byBase[String(d.customer_base_id)] || new Set()).add(y);
            }
          });
          if (rows.length < 1000) break;
        }
      } catch (_) {}
      return { byCo, byBase, bruByCo };
    })();

    await appSettingsP;
    const arsMap = (window.AppSettings && window.AppSettings.path && window.AppSettings.path(STORAGE_KEY)) || {};
    // 2026-09-08 (Agnar: „láta reiknaðar upphæðir útfærast frá raun tölum"):
    // reiknivélin á fyrirtækjasíðunni (patch 129) geymir SAMTALS m/vsk í
    // `inspection_trips[coId].computed.total` — sama tala og stendur neðst á
    // úttektinni. Hún er RAUNTALAN: hún ber þjónustuval hvers tækis, tilboðsverð,
    // afslætti, aukalínur, skýrslugerð og réttan akstursfjölda. Áætlunin hér
    // (`estimated_yearly`) er aftur á móti flatt Σ(tæki × verð) + skýrslugerð +
    // einn akstur og skeikar því — Center Hótel Plaza: áætlun 371þ, raun 397þ.
    // Við notum raun þegar hún er til og merkjum hana; annars áætlun.
    const tripMap = (window.AppSettings && window.AppSettings.path && window.AppSettings.path('inspection_trips')) || {};
    const uttektSalur = await uttektSalurP;   // fyrirtaeki_id → { kr, n, sidast, num } úr sölum ársins
    const stolpiRaun = await stolpiRaunP;     // fyrirtaeki_id → { kr, n, num } staðfestir Stólpa-reikningar ársins
    _cache.salaUtan = uttektSalur._utan || { n: 0, kr: 0 };   // úttektarsölur ársins sem hanga ekki á stað
    const bruMap = (window.AppSettings && window.AppSettings.path && window.AppSettings.path('brunakerfi_customers')) || {};

    const _ovissSet = await ovissP;
    const allCompanies = await companiesP;
    // 22.11.2026 (rýni): þessi þögla afturkoma lét ↻ segja „óbreytt" þegar sóknin hafði MISTEKIST — einmitt
    // þögnin sem takkinn átti að drepa. Merkið er lesið í ↻-hlustaranum og sagt upphátt.
    if (!allCompanies) { _cache.sottVilla = true; return; }
    _cache.sottVilla = false;
    _cache.allCompanies = allCompanies;
    _cache.byId = Object.fromEntries(allCompanies.map(c => [c.id, c]));

    const unitsByFid = await unitsP;        // lyklað á uttaeki.fyrirtaeki_id (starfsstöð)
    const nextInspByFid = await nextInspP;  // sama — ekki lengur client-nafn
    const PRICE = await priceP;
    const factsList = await factsP;
    const factsById = Object.fromEntries((factsList || []).map(f => [String(f.fyrirtaeki_id), f]));
    const invFactsById = {};
    ((await invFactsP) || []).forEach(f => { const k = String(f.fyrirtaeki_id); if (!invFactsById[k]) invFactsById[k] = f; });   // nýjasti fyrst
    const docYears = await docYearsP;
    _cache.docYears = docYears;
    _cache.tolur = await tolurP;
    const skManById = Object.fromEntries((await skManP).map(r => [String(r.fyrirtaeki_id), r]));
    // 29.11.2026 EIN HEIMILD: v_stadur_stada gegnum 312 CanonStadur — sami mánuður og heimild og prófíllinn (199)
    // og gáttin (v_next_inspection). Tómt kort (view niðri) → keðjan hér að neðan stendur óbreytt sem varaleið.
    const canonMap = await ((window.CanonStadur && CanonStadur.ready) ? CanonStadur.ready().catch(() => null) : Promise.resolve(null));
    _cache.fcCur = await fcCurP;   // co_id → 'human'|'claude'|'gap' fyrir yfirstandandi ár
    _cache.klaradCur = await klaradCurP;   // Set<fyrirtaeki_id(str)> með klarad úttektar-par í ár

    // 2026-05-19: Only include companies that are ACTUALLY in service
    // (subscribed to ársskoðun, OR — new — they have
    // real active tæki in uttaeki). Companies without any service belong in
    // Allir Viðskiptavinir only.
    function inService(c) {
      const key = String(c.id);
      const a = arsMap[key];
      // 2026-08-20: explicit "⬇ Úr þjónustu" veto. A hand-removal stamps
      // removed_from_service_at + subscribed:false together (takeOutOfService
      // ~2165 / patch 280) AND clears er_i_thjonustu on the fyrirtaeki row — but
      // that alone did NOT make the company leave the list: the manual equipment
      // blob and live uttaeki rows below re-qualified it on every refresh, so a
      // deliberately-removed customer kept reappearing (Gullsmári 9 → went to a
      // competitor, still had 10+10 equipment + 20 units, would not go away).
      // The stamp lives on in the blob; its EFFECT is overridden the moment the
      // company is re-activated on the fyrirtaeki row (er_i_thjonustu=true —
      // patch 198/280) OR re-subscribed (subscribed=true — patch 158/280).
      if (a && a.removed_from_service_at && c.er_i_thjonustu !== true && a.subscribed !== true) return false;
      // A company qualifies if it has equipment with counts > 0 (legacy
      // migration data) OR was explicitly subscribed via the button (patch 158
      // stamps `subscribed: true`) OR has real active units in uttaeki.
      // 2026-06-02: the subscription flag now lives on the fyrirtaeki row
      // (er_i_thjonustu column) — per-row writes, immune to the settings-blob
      // last-write-wins race that was dropping companies. Legacy blob flags
      // are still honoured as a fallback during the transition.
      // 30.09.2026 (Agnar: „I cant tekið trs úr þjónustu"): SKÝR AFSKRÁNING VINNUR.
      // TRS ehf. (596) var tekið úr þjónustu og BÁÐAR skrifin tókust — er_i_thjonustu
      // false OG arsskodun_customers.subscribed false með removed_from_service_at.
      // Samt sat félagið áfram á borðinu, því þriðja greinin hér að neðan hélt því
      // inni: equipment-blobbið geymdi 5 CO2 og 6 léttvatn. Tækjatala trompaði þannig
      // ákvörðun sem einhver tók viljandi — sama kvörtun og 08.09 („næ ekki að losna
      // við þetta af borðinu"), sem var þá löguð fyrir uttaeki-raðir en ekki fyrir
      // þetta blobb. Mælt 30.09: 135 félög eru skýrt afskráð, 22 haldast inni á
      // tækjatölunni, 18 detta út við þessa lagfæringu.
      // Tækjatalan heldur áfram að gilda fyrir félög sem ENGINN hefur flokkað — það er
      // tilgangur hennar. Hún má bara ekki yfirtaka skýrt nei.
      const _afskrad = (a && (a.removed_from_service_at || a.subscribed === false));
      const hasArs = c.er_i_thjonustu === true || (!_afskrad && !!(a && (
        a.subscribed === true ||
        (a.equipment && Object.values(a.equipment).some(v => +v > 0))
      )));
      // 24.12.2026 (Agnar: „þegar fyrirtæki eru bara í brunakerfisþjónustu, þau eru alltaf föst inni í slökkvitækjaþjónustunni
      // þó ég sé búinn að haka úr þeirri þjónustu“): hér stóð `hasArs || hasBru`, svo brunakerfisaðild hélt stað á þessum lista
      // hvað sem hakið „Slökkvitæki“ sagði (Akrotiri 1830/1832 o.fl.). Listinn er slökkvitækjaþjónustan ein; brunakerfin eiga sinn
      // eigin lista (Brunakerfisþjónusta/Brunakerfis skoðun, 388). Staður í báðum er hér áfram með 🚨-merkið. Sama regla í 185 og 198.
      // Bílstjóri og Leiðsögn (219/161) telja brunakerfin ÁFRAM með — þangað þarf að keyra. Kortið hér (155) fylgir listanum.
      // 08.09.2026 (Agnar: „fyrirtæki að þvælast inn á Fyrirtæki í þjónustu sem eru ekkert í
      // þjónustu … stendur „Setja aftur í þjónustu" … næ ekki að losna við þetta af borðinu"):
      // lifandi tæki EIN OG SÉR setja fyrirtæki ekki lengur á borðið. 17 raðir sem tækjaskrár-
      // auditið 2026-06 stofnaði sjálfkrafa (Hótel Atlantic 32 tæki, Hlíðablóm 16, Eskihlíð 12,
      // Kaplahraun 1/13 …) sátu hér með er_i_thjonustu=false, ekkert í blobbinu og engan ⬇-hnapp
      // til að fjarlægja þær (hann krefst true). Flaggið á fyrirtaeki-röðinni ræður (STAÐREYNDIR:
      // „er_i_thjonustu ER þjónustuflokks-merkið"); tæki án flaggs = „á tæki, ekki í þjónustu" —
      // sést í Allir viðskiptavinir (🧯 Hefur tæki) og fer inn með „Setja í þjónustu". Sama regla
      // í 157 (_hasArs) svo síðurnar tvær flokki eins.
      return hasArs;
    }

    // 2026-07-17: fjöldi staða per base — notað í sönnunar-stöðunni að neðan
    // (rekstrarfélags-vörn: base-tengt skjal gildir aðeins fyrir eins-staðar base).
    const _baseSiteCount = {};
    allCompanies.forEach(c => {
      if (c.customer_base_id != null) {
        const k = String(c.customer_base_id);
        _baseSiteCount[k] = (_baseSiteCount[k] || 0) + 1;
      }
    });

    // 10.09.2026 (Agnar: „dettur alltaf aftur í rugl") — SYSTKINI-VÍSITALA.
    // Félag með NÚLL tæki hverfur af báðum listunum og er þá hvorki á aksturslista
    // né rukkað. Áður en það er kallað gat verður að svara: hvar eru tækin þá?
    // Systurstaður (sama rekstrarfélag / sama kennitala) sem BER tækin er gild
    // skýring — Agnar leiðrétti okkur um það sjálfur (Center Hótel Hlaðvarpinn,
    // Vélrás Gullhella/Klettagarðar). Vísitalan er byggð úr ÖLLUM fyrirtækjum,
    // ekki bara borðinu, svo systurstaður utan þjónustu teljist líka.
    const _sysByBase = {}, _sysByKt = {};
    allCompanies.forEach(c => {
      const rec = { id: c.id, nafn: c.nafn, u: (unitsByFid[c.id] || []).length };
      if (c.customer_base_id != null) {
        const k = String(c.customer_base_id);
        (_sysByBase[k] = _sysByBase[k] || []).push(rec);
      }
      const kt = String(c.kennitala || '').replace(/\D/g, '');
      if (kt.length >= 10) (_sysByKt[kt] = _sysByKt[kt] || []).push(rec);
    });
    // Systurstaðir MEÐ tæki, fyrir félag sem sjálft á engin. Skilar null annars.
    function systkiniMedTaeki(c) {
      const kt = String(c.kennitala || '').replace(/\D/g, '');
      const fundin = new Map();
      const skoda = arr => (arr || []).forEach(s => { if (s.id !== c.id && s.u > 0) fundin.set(s.id, s); });
      if (c.customer_base_id != null) skoda(_sysByBase[String(c.customer_base_id)]);
      if (kt.length >= 10) skoda(_sysByKt[kt]);
      if (!fundin.size) return null;
      const stadir = [...fundin.values()].sort((a, b) => b.u - a.u);
      return { taeki: stadir.reduce((s, x) => s + x.u, 0), stadir: stadir.map(x => x.nafn + ' (' + x.u + ')') };
    }

    // 14.12.2026: útdregið í nefnt fall svo „📥 Átti sögu, dottin úr þjónustu“ (EXSERVICE_FIDS, ensureExService
    // neðar) geti endurnýtt NÁKVÆMLEGA sömu auðgun (árskassar/._yr, eqGroups, mánuður, skjöl) á fyrirtæki sem
    // inService() hafnar — án þess að breyta inService() eða _cache.list sjálfu. Engin breyting á rökunum.
    function buildArs(c) {
        const manual = arsMap[String(c.id)] || {};
        const _ars = Object.assign({}, manual);
        // Sjálfvirkt „Í vinnslu": sett HÉR, á einum stað, svo allar tíu lestrarleiðir
        // (röðun, síur, spjöld, borð) sjái sömu stöðu. -1 er handvirkt SLÖKKT og er
        // virt; 0/ósett þýðir „aldrei snert" og má kvikna af ferðinni.
        {
          const _cy = new Date().getFullYear();
          const _handvirkt = +manual.field_inspected_year || 0;
          if (_handvirkt !== _cy && _handvirkt !== -1) {
            const _fv = ferdVinnsla(c.id);
            if (_fv && _fv.ar === _cy) { _ars.field_inspected_year = _cy; _ars._vinnsla_sjalfv = _fv; }
          }
        }
        const units = unitsByFid[c.id] || [];
        _ars._units = units;   // keep the raw uttaeki rows so the modal can list + delete individual tæki
        // 10.09.2026: félag með NÚLL tæki — hvar eru tækin þá? Systurstaður sem ber þau
        // er skýring, ekki gat (sjá systkiniMedTaeki). Merkið „⚠ Engin tæki skráð" les þetta.
        if (!units.length) {
          const _sys = systkiniMedTaeki(c);
          if (_sys) { _ars._sysTaeki = _sys.taeki; _ars._sysStadir = _sys.stadir; }
        }
        // Skýrslu-ár úr customer_documents (fyrir Óvíst-sönnunarmerkin)
        // Rekstrarfélags-vörn (sama og last_year_inspected hér að neðan):
        // base-munaðar skýrslur gilda AÐEINS þegar base á nákvæmlega EINN stað.
        // Án þessa fékk Plaza (193) 2026-grænt á Síma frá systurskýrslum.
        const dySet = new Set([...(docYears.byCo[String(c.id)] || [])]);
        if (c.customer_base_id != null && (_baseSiteCount[String(c.customer_base_id)] || 0) <= 1) {
          (docYears.byBase[String(c.customer_base_id)] || []).forEach(y => dySet.add(y));
        }
        _ars._docYears = Array.from(dySet).sort();          // AÐEINS úttektarskýrslur
        // Brunakerfis-ár til hliðar: sanna að kúnninn sé raunverulegur (❓ Óvíst)
        // en mega ALDREI látast vera slökkvitækjaskoðun ársins.
        _ars._bruYears = Array.from(new Set(docYears.bruByCo[String(c.id)] || [])).sort();
        // 2026-07-16 (Lagfæringar-hamur): equipment_manual = the owner overrode the
        // counts by hand — the manual blob equipment wins over BOTH the live
        // uttaeki derivation and the report facts (same pattern as inspect_month_manual).
        if (units.length && !manual.equipment_manual) {
          // 2026-06: estimate = Σ(tæki × Yfirferð × VSK) + Skýrslugerð + Akstur,
          // NO recharge. Same formula the detail uses (single source of truth).
          const equip = {};
          let est = 0;
          units.forEach(u => {
            const cat = categoryOf(u.type, u.size);
            equip[cat] = (equip[cat] || 0) + 1;
            est += (PRICE[cat] != null ? PRICE[cat] : PRICE.annad);
          });
          if (est > 0) est += SKYRSLUGERD + AKSTUR_UNIT * (+manual.akstur_multiplier || 1);
          _ars.equipment = equip;
          _ars.estimated_yearly = Math.round(est);
          _ars._unit_count = units.length;
          _ars._derived = true;
          // 23.09.2026 — SKAMMUR PRÓFÍLL SÁST HVERGI.
          // `_blobMisraemi` hér að neðan kviknaði AÐEINS á TÓMUM prófíl (units.length === 0).
          // Vanti 49 af 54 tækjum er prófíllinn ekki tómur — og þá sagði ekkert neitt: hvorki
          // ⚠-merkið, sían „Stemmir ekki" né talan í hausnum. Það er sama einkennið og Agnar
          // lýsti („tækjalistinn dettur út úr prófílnum en sýnir samt tölu á ársskoðunarsíðunni"),
          // aðeins að hluta í stað alls — og hlutinn reyndist algengari. Mælt 23.09.2026 á
          // LIFANDI félögum: ÞRÍR tómir (sáust) og NÍU skammir sem sáust hvergi, þar á meðal
          // Heimaleiga – Höfuðstöðvar með 5 tæki á prófíl á móti 54 í skýrslu-afritinu.
          //
          // Lifandi talan gildir ÁFRAM (T=S=I) og áætlunin er reiknuð af tækjunum sem ERU til —
          // þetta bætir engu við nema merkinu. Misræmið á að sjást, ekki hverfa.
          if (manual.equipment) {
            const _stuttTot = Object.values(manual.equipment).reduce((s, v) => s + (+v || 0), 0);
            if (_stuttTot > units.length) {
              _ars._blobEq = manual.equipment;
              _ars._blobTotal = _stuttTot;
              _ars._blobMisraemi = true;
              _ars._blobStutt = units.length;   // prófíllinn er EKKI tómur — hve mörg standa á honum
            }
          }
        } else if (!manual.equipment_manual && manual.equipment) {
          // 09.09.2026 — T=S=I (Agnar, orðrétt): „Tækin inn á prófíl er jafnt úttektarskýrslu
          // og jafnt við invoice. T=S=I. Það sé líka grunnurinn sem restin af síðunni á að
          // líta til." Einkennið sem hann lýsti: „tækjalistinn hefur oft verið að detta út úr
          // fyrirtækjaprófílunum en samt sýna tölu á ársskoðunarsíðunni."
          //
          // ÞETTA er gatið. Afleiðslan að ofan hljóp AÐEINS þegar `units.length` var > 0.
          // Væri prófíllinn tómur datt hún út og AFRITIÐ sem `Object.assign({}, manual)` bar
          // með sér — arsskodun_customers[fid].equipment, talið upp úr úttektarskýrslu og
          // uppfært af ENGUM — stóð eftir sem talan á borðinu. Færist tæki eða hverfur fylgir
          // afritið ekki. TÓMUR PRÓFÍLL ER LÍKA SVAR: lifandi talan (uttaeki á fyrirtaeki_id,
          // status ekki urelt/onytt — NÁKVÆMLEGA sami lykill og sama sía og loadActiveUnitsByFid
          // gefur prófílnum) gildir hér eins og annars staðar.
          //
          // AFRITINU ER ALDREI EYTT (mælt: arsskodun_customers er skrifað úr 12 skrám og
          // 862 færslur hanga í því, þar af 110 á fyrirtæki sem eru eytt eða ekki lengur til).
          // Það er geymt í _blobEq/_blobTotal og misræmið SÝNT með ⚠-merki (misraemiMark) +
          // síunni „⚠ Stemmir ekki" — stangist þau á á það að sjást, ekki þagga niður.
          // Vörður: tools/audit-t-s-i.cjs.
          const _blobTot = Object.values(manual.equipment).reduce((s, v) => s + (+v || 0), 0);
          _ars.equipment = {};
          _ars._unit_count = 0;
          _ars._derived = true;
          if (_blobTot > 0) {
            _ars._blobEq = manual.equipment;
            _ars._blobTotal = _blobTot;
            _ars._blobMisraemi = true;
            // 0 tæki mega aldrei bera áætlun — það væri sama tvítalning aftur, bara í krónum.
            // Gamla áætlunin geymd í _blobEst svo hún sjáist í skýringunni.
            _ars._blobEst = +manual.estimated_yearly || 0;
            _ars.estimated_yearly = 0;
          }
        }
        // 2026-07-14: report facts win over the name-matched uttaeki guess.
        // The úttektarskýrsla is the ground truth for what was actually inspected.
        // 2026-07-16 REGLA (stale-facts fix): facts-tækjatalan yfirskrifar lifandi
        // uttaeki-afleiðsluna AÐEINS þegar skýrslan er FERSK (report_year >= 2025).
        // Gömul skýrsla (2023/2024) má ekki fela tæki sem eru til í dag — t.d.
        // fyrirtaeki 1458 (4 RS úr 2023-skýrslu vs 12 í uttaeki) og 703 (2024-
        // skýrsla faldi 6 CO2). Gamalt facts-row má samt gefa inspect_month
        // þegar ekkert ferskara er til. Handvirku yfirskriftirnar
        // (equipment_manual / inspect_month_manual) vinna ÁFRAM yfir allt.
        const fact = factsById[String(c.id)];
        // 08.09.2026 (Agnar: „Tækjastaðan á forsíðunni verður að telja úr því sem inn á
        // company profile … og company profill verður að stemma við annaðhvort invoice
        // eða úttektarskýrslu"): TÆKI-dálkurinn telur AÐEINS prófílinn (uttaeki á
        // fyrirtaeki_id, `units` að ofan) — eða handvirku yfirskriftina. Skýrslu- og
        // reikninga-staðreyndir yfirskrifa töluna EKKI lengur (Hólabrú sýndi 5 SLT/1 BSL
        // úr skýrslu meðan prófíllinn var tómur — „Slökkvitæki (0)" á fyrirtækjasíðunni).
        // Þær eru í staðinn EFTIRLITIÐ: stemmi prófíllinn hvorki við skýrslu né reikning
        // (SLT/BSL/RS) fær röðin ⚠-merki og síuna „⚠ Stemmir ekki". Fyrri regla (14.07/
        // 08.09: skýrsla trompar, gömul skýrsla fyllir tóman lista) er þar með úr gildi.
        // Vörður: tools/audit-taeki-profill.cjs.
        const _profG = eqGroups(_ars.equipment || {});
        const _factSrc = [];
        const _addFact = (label, year, eqObj) => {
          const g = eqGroups(normFactEq(eqObj));
          if (!(g.slt || g.bsl || g.rs)) return;
          _factSrc.push({ label, year: +year || 0, slt: g.slt, bsl: g.bsl, rs: g.rs,
            ok: g.slt === _profG.slt && g.bsl === _profG.bsl && g.rs === _profG.rs });
        };
        if (fact) _addFact('skýrsla', fact.report_year, fact.equipment);
        const invFact = invFactsById[String(c.id)];
        if (invFact) _addFact('reikningur', invFact.invoice_year, invFact.equipment);
        if (_factSrc.length) {
          _factSrc.sort((a, b) => b.year - a.year);
          _ars._factEq = _factSrc;
          _ars._misraemi = !manual.equipment_manual && !_factSrc.some(f => f.ok);
        }
        // 23.09.2026 — AFRITIÐ ER VEIKASTA HEIMILDIN OG Á AÐEINS AÐ TALA ÞEGAR ENGIN ÖNNUR ER TIL.
        // `_blobStutt` (sett í afleiðslunni að ofan) ber prófílinn saman við GAMLA afritið í
        // stillingunum — sama afrit og enginn uppfærir. Fyrsta útgáfa þessa merkis, fyrr sama dag,
        // kveikti á átta félögum. Krossmæling við arsskodun_report_facts (véllesna skýrsluna sjálfa)
        // sýndi að í SJÖ þeirra stemmdi skýrslan við PRÓFÍLINN, ekki við afritið:
        //   Plaza 80 = skýrsla 80 (afrit 83) · Arnarhvoll 19 = 19 (afrit 20) · Sólbaðsstofan 2 = 2
        //   (afrit 4, og reikningur 107397 segir líka 2) · Fríða gull 1 = 1 (afrit 2) · o.s.frv.
        // Merki sem hefur rangt fyrir sér í sjö af níu er hávaði, og hávaði þaggar vörðinn —
        // sama lexía og skráð er í audit-vistun-utskolun. Sé skýrsla eða reikningur til um félagið
        // ræður ÞAÐ misræmið (`_misraemi`, rauða ⚠ ≠ merkið, betur heimildað). Afrits-merkið
        // stendur aðeins þegar hvorug heimildin er til — þá er afritið það eina sem til er.
        // TÓMI prófíllinn (else-greinin) er ósnertur: þar er ekkert að stemma við.
        if (_ars._blobStutt != null && _factSrc.length) {
          _ars._blobMisraemi = false;
          _ars._blobStutt = null;
        }
        // 16.12.2026 (verk 244bdb0f): „Athugasemdir:" og „Annað:" úr skýrslu-PDF-inu (tools/lesa-skyrslur-drive --vista).
        _ars._aths = fact && (fact.athugasemdir || fact.annad)
          ? { athugasemdir: fact.athugasemdir || '', annad: fact.annad || '', ar: fact.aths_ar || null } : null;
        if (fact) {
          // 2026-07-16 MÁNAÐAR-FORGANGSREGLA: inspect_month_manual > blob
          // inspect_month (hvaða gildi sem er, geymt af notanda) > fact.inspect_month
          // > afleiðsla. Skýrslu-mánuðurinn FYLLIR aðeins í eyðu — geymdur blob-
          // mánuður (t.d. fyrirtaeki 604, inspect_month=3) má aldrei tapa fyrir
          // giski úr skýrslu.
          const blobMonth = +manual.inspect_month >= 1 && +manual.inspect_month <= 12;
          if (!manual.inspect_month_manual && !blobMonth && fact.inspect_month != null && +fact.inspect_month >= 1 && +fact.inspect_month <= 12) {
            _ars.inspect_month = +fact.inspect_month;
            _ars._month_from_report = true;
          }
          if (fact.report_year) _ars._report_year = fact.report_year;
        }
        // 2026-08-14: mánuður úr v_skodunar_manudur — viewið sameinar skýrslu-
        // og reikninga-mánuði (heimild 'skyrsla'/'reikningur'). Fyllir aðeins í
        // eyðu: manual > blob > fact > VIEW > next_insp-ágiskun.
        if (!_ars.inspect_month) {
          const sm = skManById[String(c.id)];
          if (sm && +sm.inspect_month >= 1 && +sm.inspect_month <= 12) {
            _ars.inspect_month = +sm.inspect_month;
            if (sm.heimild === 'skyrsla') _ars._month_from_report = true;
            else _ars._month_from_reikningur = true;
          }
        }
        // 2026-08-10 (ósk Agnars, "Staða eftir ári" boxið á fyrirtækjasíðunni):
        // þegar HVORUGT blob né skýrsla gefa mánuð, notum elstu (næstu)
        // next_insp meðal tækjanna sem síðustu vörn — sama regla og "næsta
        // skoðun" annars staðar (companieslist.js, 185-inservice-yfirlit.js:
        // elsta dagsetning vinnur). Fyllir AÐEINS í eyðu, sama og skýrslu-
        // þrepið að ofan — vinnur aldrei yfir blob eða skýrslu-mánuð.
        // Samsvarandi þrep er í 199-doc-year-grid.js (skjalasíðan) svo báðar
        // síður sýni sama gildi — sótt úr nextInspByFid (loadNextInspByFid),
        // EKKI `units`/unitsByFid (sjá athugasemd við loadNextInspByFid).
        if (!_ars.inspect_month) {
          const nextInsp = nextInspByFid[c.id];
          if (nextInsp) {
            const mm = +String(nextInsp).slice(5, 7);
            if (mm >= 1 && mm <= 12) { _ars.inspect_month = mm; _ars._month_from_uttaeki = true; }
          }
        }
        // 29.11.2026 EIN HEIMILD (v_stadur_stada): þegar viewið svarar ræður það mánuðinum og heimildinni, svo
        // þessi listi, prófíllinn (199) og gáttin sýna SAMA gildið. Sama forgangsregla og keðjan að ofan
        // (handvirkt > blob > skýrsla > reikningur) — munurinn er að hún er nú reiknuð á EINUM stað.
        // Tæki (next_insp) eru ekki mánuður í viewinu; keðjan heldur ágiskuninni og _month_from_uttaeki stendur þá.
        // Vír V1 (netvörður 29.11.): blobbið í vafranum (manual) er ferskara en 60 s skyndiminni 312 — handvirkt val og „hreinsa"
        // ráða strax; canon yfirskrifar AÐEINS þegar hvorki geymt blob-gildi né handvirkt val er til, og heimildin er skýrsla/reikningur.
        const _cs = canonMap && canonMap[String(c.id)];
        const _blobM = +manual.inspect_month >= 1 && +manual.inspect_month <= 12;
        if (_cs && !_blobM && !manual.inspect_month_manual && (_cs.manudur_heimild === 'skyrsla' || _cs.manudur_heimild === 'reikningur')) {
          const _cm = +_cs.manudur || 0;
          if (_cm >= 1 && _cm <= 12) {
            if (_ars.inspect_month && _ars.inspect_month !== _cm && !_ars._month_from_uttaeki) _ars._month_canon_misraemi = _ars.inspect_month;
            _ars.inspect_month = _cm;
            _ars._month_heimild = _cs.manudur_heimild || null;
            _ars._month_from_report = _cs.manudur_heimild === 'skyrsla';
            _ars._month_from_reikningur = _cs.manudur_heimild === 'reikningur';
            _ars._month_from_uttaeki = false;
          }
        }
        if (_cs && Array.isArray(_cs.osamraemi) && _cs.osamraemi.length) _ars._osamraemi = _cs.osamraemi;
        // Handvirk tækja-yfirskrift: nota blob-tölurnar (þegar afritaðar inn í
        // _ars gegnum Object.assign) og telja heildina fyrir röðun/print.
        if (manual.equipment_manual && manual.equipment) {
          _ars._unit_count = Object.values(manual.equipment).reduce((s, v) => s + (+v || 0), 0);
        }
        // 2026-07-17 SÖNNUNAR-STAÐA: staðan reiknast úr sönnuninni sjálfri —
        // sé staðfest skýrsla til fyrir STAÐINN (customer_documents tengt á
        // fyrirtaeki_id, eða facts-röðin) með nýrra ár en blobbið segir, telst
        // staðurinn skoðaður það ár. Þá getur „skýrsla til en samt Á eftir"
        // aldrei gerst aftur. Rekstrarfélags-vörn: base-tengd skjöl (án
        // fyrirtaeki_id) gilda AÐEINS þegar base á nákvæmlega EINN stað —
        // annars gæti skýrsla eins útibús merkt öll hin skoðuð. Röng tenging
        // lagast í Skýrslu-stöð (Brunahólf) og staðan fylgir þá sjálfkrafa.
        {
          const nowYr = new Date().getFullYear();
          const siteYrs = Array.from(docYears.byCo[String(c.id)] || []);
          if (c.customer_base_id != null && (_baseSiteCount[String(c.customer_base_id)] || 0) === 1) {
            siteYrs.push(...(docYears.byBase[String(c.customer_base_id)] || []));
          }
          const evYr = Math.max(0,
            ...siteYrs.map(Number).filter(n => n > 2000 && n <= nowYr),
            (fact && +fact.report_year > 2000 && +fact.report_year <= nowYr) ? +fact.report_year : 0);
          if (evYr > (+_ars.last_year_inspected || 0)) {
            _ars.last_year_inspected = evYr;
            _ars._year_from_report = true;
          }
        }
        // Reiturinn (SAMTALS m. vsk neðst á úttektinni) — sjá skýringuna við `uttektSalurP`.
        // Salan TROMPAR opna ferð: hún er reiturinn eins og hann stóð þegar heimsóknin var kláruð.
        const _trip = tripMap[String(c.id)];
        const _ferd = (_trip && _trip.computed && +_trip.computed.total > 0)
          ? Math.round(+_trip.computed.total) : 0;
        // `n > 0` ræður, ekki `kr > 0`: fullkreditfærður staður nettast í 0 og NÚLL er raun-talan hans.
        const _sala = uttektSalur[String(c.id)];
        // 11.12.2026: þriðja heimildin, á eftir sölunni og opinni heimsókn — staðfestur Stólpa-reikningur (sjá stolpiRaunP).
        const _stolpi = stolpiRaun[String(c.id)];
        const _erStolpi = !(_sala && _sala.n > 0) && !(_ferd > 0) && !!(_stolpi && _stolpi.n > 0);
        const _raun = (_sala && _sala.n > 0) ? Math.max(0, Math.round(_sala.kr))
          : (_ferd > 0 ? _ferd : (_erStolpi ? Math.max(0, Math.round(_stolpi.kr)) : 0));
        const _raunHeim = (_sala && _sala.n > 0) ? 'sala' : (_ferd > 0 ? 'ferd' : (_erStolpi ? 'stolpi' : ''));
        return {
          ...c,
          _ars,
          _raun,
          _raunHeim,
          _ovisst: _ovissSet.has(+c.id),
          _bru: bruMap[String(c.id)] || null
        };
    }
    _cache.buildArs = buildArs;   // 14.12.2026: ensureExService() endurnýtir þetta á félögum utan inService()
    _cache.list = allCompanies.filter(inService).map(buildArs)
      .sort((a, b) => String(a.nafn || '').localeCompare(String(b.nafn || ''), 'is'));
    // 23.09.2026 (Agnar: „sumir vilja ekkert virkjast aftur eða óvirkjast") — RÓTIN.
    // `_cache.byId` var byggt ofar (:397) úr `allCompanies`, en línan hér að ofan skilar
    // NÝJUM hlut per fyrirtæki (`return { ...c, _ars, … }`). Taflan teiknar úr `_cache.list`
    // (nýju hlutirnir) en hver einasti raðar-hnappur les `_cache.byId[id]` — GAMLA hlutinn.
    // Afleiðing, MÆLD á lifandi borði: smellur á „↩ Virkja aftur" vistaðist rétt á þjóninum
    // (ekki_sleppt flakkaði true↔false við hvern smell) en merkið á röðinni breyttist ALDREI,
    // þótt taflan væri endurbyggð — og `cur` var lesið af skuggahlutnum, svo næsti smellur gat
    // skrifað sama gildið aftur. Nákvæmlega „vill ekki virkjast eða óvirkjast". Sama gat beið
    // hvers handlers sem les byId (ferðanóta :2760, ítarsýn :1760, :4406, :4849).
    // Kortið vísar nú á TEIKNUÐU hlutina; fyrirtæki utan borðsins halda sínum stað í kortinu
    // (ítarsýn af öðrum listum má enn fletta þeim upp). Engin breyting á gögnum né reglum.
    _cache.byId = Object.assign(
      Object.fromEntries(allCompanies.map(c => [c.id, c])),
      Object.fromEntries(_cache.list.map(c => [c.id, c]))
    );
    writeSnapshot();   // næsta kalda opnun málar strax úr þessu eintaki
    // 08.09.2026: HVER sem hleður (190/304 kalla líka Arsskodun.loadAll) — sé borðið uppi
    // og gögnin breytt, teiknum við. Áður teiknaði aðeins backgroundRefresh, og hleðsla sem
    // annar kveikti skildi spjöldin eftir á gamla eintakinu (386 ↔ 338).
    repaintIfChanged();
  }

  // 14.12.2026 — „📥 Átti sögu, dottin úr þjónustu“ (sjá EXSERVICE_FIDS að ofan). Lesið AÐEINS þegar
  // notandinn opnar flipann sjálfan (state.status==='exservice', sjá filteredSorted) — ekki við upphafshleðslu
  // síðunnar, svo þessi 95-félaga yfirferð bæti engu við þann tíma sem ALLIR aðrir notendur sjá á hverri opnun.
  // Krefst þess að loadAll() hafi klárað a.m.k. einu sinni (buildArs/byId til) — bíður eftir henni ef þörf er.
  async function ensureExService() {
    if (_cache.exServiceAll) return _cache.exServiceAll;
    if (_exServiceLoading) return _exServiceLoading;
    _exServiceLoading = (async () => {
      try {
        if (!_cache.buildArs) await loadAll();
        const build = _cache.buildArs;
        const byId = _cache.byId || {};
        if (!build) { return (_cache.exServiceAll = []); }
        const rows = [];
        EXSERVICE_FIDS.forEach(fid => {
          const raw = byId[fid] || (_cache.allCompanies || []).find(x => +x.id === fid);
          if (raw) rows.push(build(raw));
        });
        rows.sort((a, b) => String(a.nafn || '').localeCompare(String(b.nafn || ''), 'is'));
        _cache.exServiceAll = rows;
        return rows;
      } catch (e) {
        try { if (window.logProblem) window.logProblem('arsskodun', 'exservice_load_failed', { detail: String((e && e.message) || e).slice(0, 200) }); } catch (_) {}
        return (_cache.exServiceAll = _cache.exServiceAll || []);
      } finally {
        _exServiceLoading = null;
      }
    })();
    return _exServiceLoading;
  }

  // ── Live-equipment helpers (2026-06-01) ───────────────────────────────────
  // Diacritic/case-folded key for matching fyrirtaeki.nafn ↔ uttaeki.client.
  function foldName(s) {
    return String(s || '').toLowerCase().trim()
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/þ/g, 'th').replace(/ð/g, 'd').replace(/æ/g, 'ae').replace(/ö/g, 'o')
      .replace(/[.,]/g, '')          // 2026-06-02: ignore punctuation so a rename like
      .replace(/\s+/g, ' ').trim();  // "Dra ehf." → "Dra ehf" can't drop a company off the list
  }
  // Same, but also folds subscript digits so "CO₂" matches "CO2".
  function foldTok(s) {
    return foldName(s).replace(/[₀-₉]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x2080 + 48));
  }
  // Map a raw uttaeki.type to a canonical service category.
  // 08.09.2026: staðreynda-lyklar úr skýrslum (co2_5, duft6_12, brunaslongur, reykskynjarar…)
  // og reikningum (co2, duft, brunaslanga, reykskynjari…) felldir í sama lyklasett og
  // categoryOf() gefur — svo eqGroups() telji þá nákvæmlega eins og prófílinn.
  function normFactEq(obj) {
    const out = {};
    if (!obj || typeof obj !== 'object') return out;
    Object.entries(obj).forEach(([k0, v]) => {
      const n = +v || 0; if (!n) return;
      const k = foldTok(k0);
      let cat = 'annad';
      if (/lettv|abf|frod/.test(k)) cat = 'lettvatn';
      else if (/duft|abc|pfc/.test(k)) cat = (/2/.test(k) && !/6|12/.test(k)) ? 'duft2' : 'duft6_12';
      else if (/co2|kolsyr/.test(k)) cat = /_2$|2kg$/.test(k) ? 'co2_2' : 'co2_5';
      else if (/brunasl|hose/.test(k)) cat = 'brunaslongur';
      else if (/reyksk|smoke/.test(k)) cat = 'reykskynjarar';
      else if (/teppi|blanket|eldvarn/.test(k)) cat = 'eldvarnarteppi';
      out[cat] = (out[cat] || 0) + n;
    });
    return out;
  }
  function categoryOf(type, size) {
    const t = foldTok(type);
    const sizeNum = parseFloat(String(size || '').replace(',', '.')) || 0;
    if (/lettv|abf|frod/.test(t)) return 'lettvatn';
    if (/duft|abc|pfc/.test(t)) return sizeNum > 3 ? 'duft6_12' : 'duft2';
    if (/co2|kolsyr/.test(t)) return sizeNum > 3 ? 'co2_5' : 'co2_2';
    if (/brunaslang|brunaslong|hose/.test(t)) return 'brunaslongur';
    if (/reykskynj|smoke/.test(t)) return 'reykskynjarar';
    if (/teppi|blanket|eldvarn/.test(t)) return 'eldvarnarteppi';
    return 'annad'; // Slönguskápur, Óþekkt, unmatched
  }
  // 2026-07-02 (Agnar): roll the fine-grained categories up into the three
  // service groups the office lists per place —
  //   SLT = öll slökkvitæki (Duft + Léttvatn + CO₂)
  //   BSL = Brunaslöngur
  //   RS  = Reykskynjarar
  // (eldvarnarteppi / annað fall into `other`, kept out of the three columns
  // but still counted in `total`).
  function eqGroups(equipment) {
    const e = equipment || {};
    const n = k => +e[k] || 0;
    // 2026-08-29 (Agnar „sama source, vil ekki sjá misræmi"): taka líka við
    // FORFLOKKUÐU inntaki {slt,bsl,rs,other}. Rekstrarfélög (175) les hópana
    // beint úr v_uttaeki_fid_rollup — sami lykill (fyrirtaeki_id), sama
    // status-sía ('active') og sama flokkunarregla og categoryOf() hér að ofan —
    // og teiknar þá með eqTrioHtml. Þannig er EIN teikning og EIN formúla fyrir
    // bæði borðin í stað tveggja sem geta rekið í sundur.
    if (e.slt != null || e.bsl != null || e.rs != null) {
      const s = n('slt'), b = n('bsl'), r = n('rs'), o = n('other');
      return { slt: s, bsl: b, rs: r, other: o, total: s + b + r + o };
    }
    const slt = n('lettvatn') + n('duft2') + n('duft6_12') + n('co2_2') + n('co2_5');
    const bsl = n('brunaslongur');
    const rs  = n('reykskynjarar');
    const other = n('eldvarnarteppi') + n('annad');
    return { slt, bsl, rs, other, total: slt + bsl + rs + other };
  }
  // Compact SLT/BSL/RS trio for a table cell. `mode`:'screen' → stacked mini
  // stats w/ theme tokens; 'print' → plain inline text for the print sheet.
  // 08.09.2026: ⚠-merkið — prófíllinn (TÆKI-dálkurinn) stemmir hvorki við skýrslu né
  // reikning. Sýnir nýjustu staðreyndina (SLT/BSL/RS); allar í title-textanum.
  function misraemiMark(ars) {
    if (!ars) return '';
    // 09.09.2026 (T=S): prófíllinn er TÓMUR en gamla skýrslu-afritið í stillingunum
    // (arsskodun_customers[fid].equipment) segir tölu. Lifandi talan gildir — en afritið
    // er ekki þaggað niður, það stendur hér svo Agnar sjái NÁKVÆMLEGA hvað stangast á.
    if (ars._blobMisraemi) {
      // 23.09.2026: merkið nær nú yfir SKAMMAN prófíl líka (sjá loadAll). Textinn verður að segja
      // hvort tilvikið þetta er — „TÓMUR" á prófíl sem ber 80 af 83 tækjum var einfaldlega rangt.
      const tipT = (ars._blobStutt != null
          ? 'Prófíllinn ber ' + ars._blobStutt + ' tæki en skýrslu-afritið í stillingunum segir '
            + ars._blobTotal + '.\nÞað munar '
            + ((ars._blobTotal - ars._blobStutt) === 1 ? '1 tæki' : (ars._blobTotal - ars._blobStutt) + ' tækjum') + '.\n'
          : 'Prófíllinn er TÓMUR — engin tæki skráð á þennan stað í uttaeki.\n'
            + 'Gamalt skýrslu-afrit í stillingunum segir ' + ars._blobTotal + ' tæki'
            + (ars._blobEst ? ' (áætlun ' + ars._blobEst + ' kr)' : '') + '.\n')
        + 'Lifandi talan gildir (T=S=I). Annaðhvort vantar tækin á fyrirtækjasíðuna '
        + 'eða afritið er úrelt — afritinu er ekki eytt sjálfkrafa.';
      return '<span class="_ars-misr _ars-misr-afrit" title="' + esc(tipT) + '" style="display:inline-flex;align-items:center;gap:3px;margin-left:5px;padding:1px 6px;border-radius:6px;background:#fef3c7;color:#92400e;border:1px solid #fde68a;font-size:10px;font-weight:800;white-space:nowrap;vertical-align:top;line-height:1.5">⚠ afrit ' + ars._blobTotal + '</span>';
    }
    if (!ars._misraemi || !Array.isArray(ars._factEq) || !ars._factEq.length) return '';
    const tip = 'Prófíllinn stemmir hvorki við skýrslu né reikning (SLT/BSL/RS):\n' +
      ars._factEq.map(f => f.label + ' ' + (f.year || '') + ': ' + f.slt + '/' + f.bsl + '/' + f.rs).join('\n') +
      '\nLagaðu tækin á fyrirtækjasíðunni svo prófíllinn stemmi við annað hvort.';
    const f = ars._factEq[0];
    return '<span class="_ars-misr" title="' + esc(tip) + '" style="display:inline-flex;align-items:center;gap:3px;margin-left:5px;padding:1px 6px;border-radius:6px;background:#fee2e2;color:#b91c1c;border:1px solid #fecaca;font-size:10px;font-weight:800;white-space:nowrap;vertical-align:top;line-height:1.5">⚠ ≠ ' + f.slt + '/' + f.bsl + '/' + f.rs + '</span>';
  }
  // 10.09.2026 (Agnar: „félag án tækja á ekki að HVERFA") — merkið á RÖÐINNI sjálfri.
  // Núll í TÆKI-dálknum sagði ekkert um hvers vegna. Þrjú ólík svör fela sig á bak við
  // sömu núlluna og aðeins eitt þeirra er vandamál:
  //   🏢 systurstaður ber tækin  → talan 0 er RÉTT
  //   🚨 brunakerfi, engin slökkvitæki → talan 0 er RÉTT
  //   ⚠ engin tæki skráð        → staðurinn kemst hvorki á aksturslista né í rukkun
  // Sama flokkun og suspectVerdict/„⚠ Engin tæki"-flagan nota, svo merkið og listinn
  // geti ekki sagt sitt hvað. Þagnar þegar „⚠ afrit N" er þegar á röðinni (sama saga).
  function enginTaekiMark(ars, c) {
    if (!ars || ars._blobMisraemi) return '';
    if (((ars._units) || []).length || +ars._unit_count > 0) return '';
    if (Object.values(ars.equipment || {}).reduce((s, v) => s + (+v || 0), 0) !== 0) return '';
    const st = 'display:inline-flex;align-items:center;margin-left:5px;padding:1px 6px;border-radius:6px;font-size:10px;font-weight:800;white-space:nowrap;vertical-align:top;line-height:1.5;';
    const sysT = +(ars._sysTaeki || 0);
    if (sysT > 0) {
      const tip = 'Engin tæki á ÞESSUM stað — systurstaðir sama rekstrarfélags/kennitölu bera ' + sysT + ' tæki:\n'
        + ((ars._sysStadir || []).join('\n')) + '\nTalan 0 er rétt hér.';
      return '<span title="' + esc(tip) + '" style="' + st + 'background:#cffafe;color:#155e75;border:1px solid #a5f3fc">🏢 systur ' + sysT + '</span>';
    }
    const bYrs = ars._bruYears || [];
    if (bYrs.length || (c && c._bru)) {
      return '<span title="' + esc('Skráður í brunakerfisþjónustu' + (bYrs.length ? ' (skýrslur ' + bYrs.join(', ') + ')' : '') + ' en á engin slökkvitæki. Önnur þjónusta — talan 0 er rétt hér.') + '" style="' + st + 'background:#ffedd5;color:#9a3412;border:1px solid #fed7aa">🚨 brunakerfi</span>';
    }
    return '<span title="' + esc('Engin tæki skráð á prófílnum og engin skýring (enginn systurstaður með tæki, ekkert brunakerfisskjal). Staðurinn kemst hvorki á aksturslista né í rukkun fyrr en tækjaskráin er sett inn — eða hann tekinn úr þjónustu.') + '" style="' + st + 'background:#fee2e2;color:#b91c1c;border:1px solid #fecaca">⚠ engin tæki</span>';
  }
  function eqTrioHtml(equipment, mode) {
    const g = eqGroups(equipment);
    if (!g.total) return mode === 'print' ? '' : '—';
    const cell = (val, label, title) => {
      const dim = val ? '' : 'opacity:.35;';
      return '<span title="' + title + '" style="display:inline-flex;flex-direction:column;align-items:center;line-height:1.04;' + dim + '">' +
        '<span style="font-weight:800;color:var(--ink1);font-size:13px;font-variant-numeric:tabular-nums">' + val + '</span>' +
        '<span style="font-size:8px;font-weight:700;color:var(--ink3);letter-spacing:.04em">' + label + '</span>' +
      '</span>';
    };
    if (mode === 'print') {
      const parts = [];
      if (g.slt) parts.push('SLT ' + g.slt);
      if (g.bsl) parts.push('BSL ' + g.bsl);
      if (g.rs)  parts.push('RS ' + g.rs);
      if (g.other) parts.push('Annað ' + g.other);
      return parts.join(' · ');
    }
    return '<span class="_ars-eqtrio" style="display:inline-flex;gap:9px;align-items:center;justify-content:center">' +
      cell(g.slt, 'SLT', 'Slökkvitæki (Duft + Léttvatn + CO₂)') +
      cell(g.bsl, 'BSL', 'Brunaslöngur') +
      cell(g.rs,  'RS',  'Reykskynjarar') +
      (g.other ? cell(g.other, 'Annað', 'Eldvarnarteppi / annað') : '') +
    '</span>';
  }
  // 2026-08-23 (Factcheck-átak, borð-entry 2/13): para tæki á beina FK-inu
  // uttaeki.fyrirtaeki_id → fyrirtaeki.id, í stað fólduðu client-nafni. Gamli
  // nafna-joininn tvítaldi fjölstaða-rekstrarfélög — hver starfsstöð erfði ÖLL
  // tæki móðurfélagsins (Bílabúð Benna: 13 tæki á Krókhálsi sýndust líka á
  // Fiskislóð). 39 tæki eiga fyrirtaeki_id=null (óleyst tvítök, sjá entry 13):
  // þau falla sjálfkrafa út hér — birtast EKKI á neinum stað — uns Agnar
  // samþykkir sameiningarnar. location-textinn stendur óbreyttur (bakvörður).
  // 30.09.2026 (kortlagning ræsi-netkallanna): `DB.cache.units` er byggt með
  // `select('*')` í db.js og ber ÖLL þessi svið. Þessir tveir hleðslarar sóttu
  // samt töfluna enda í enda — TÓLF ferðir af þeim 22 sem uttaeki fékk í
  // kaldri hleðslu, og þeir keyrðu líka þegar Ársskoðun var aldrei opnuð.
  // Minnið fyrst, netið sem varaleið. Sían er ORÐRÉTT sú sama og að neðan;
  // víki þær í sundur stemma tölurnar ekki og audit-status-gildi grípur það.
  // 02.10.2026: lengd á `DB.cache.units` er EKKI heildin. Kalt #company/<id>
  // (og ræsi-skyndiminni 360 eftir prófílsneið) skilur eftir fáein tæki.
  // Þá taldi borðið aðeins þau og allar aðrar raðir urðu 0 SLT / 0 BSL / 0 RS
  // með ⚠ afrit / brunakerfi. Aðeins `DB._unitsComplete` (Hlaða eða heildar-
  // sókn) má lesa minnið. Annars fer netskönnunin af stað strax — einu sinni.
  /* 23.10.2026 — Agnar: „sérðu afhverju sum af nýju fyrirtækjunum sýna 0 í
   * tækjalista" … „ætlaði ég að bæta við til að laga, þá poppuðu upp tækin sem
   * áttu að vera þarna".
   *
   * `_unitsComplete` eitt dugði ekki. Ræsi-skyndiminnið (360) hýðir DB.cache.units
   * úr IndexedDB og setur `_unitsComplete = true` af því að myndin VAR heildarsókn
   * — en hún getur verið daga gömul. Fyrirtæki sem fékk tækin sín EFTIR að myndin
   * var tekin á engar raðir í henni, og borðið málar 0 SLT / 0 BSL / 0 RS með
   * „⚠ afrit N" þótt grunnurinn sé réttur.
   *
   * MÆLT á lifandi síðu 23.10.2026: DB.cache.units bar 6.466 raðir, hæsta
   * uttaeki-id 25840 — og NÚLL raðir fyrir Lýsi (1872, stofnað 19.10, 13 tæki í
   * grunni) og ProLan Suðurhellu 5 (1875, 20.10, 7 tæki), en réttar 10 fyrir
   * Nesdekk Dalshraun (1853, 09.10). Skilin liggja nákvæmlega við aldur myndarinnar.
   * Þess vegna „poppuðu tækin upp" þegar hann opnaði félagið: db.js sækir þá ÞAÐ
   * félag ferskt, einmitt út af `_unitsFromSnapshot`.
   *
   * Það merki var sett 12.10 af nákvæmlega þessari ástæðu — en aðeins db.js las
   * það. Hér er það lesið líka. Meðan myndin er úr IndexedDB keyrir netskönnunin
   * (ein umferð, blaðsíðuskipt); um leið og alvöru heildarsóknin lendir hreinsar
   * db.js merkið og minnið gildir aftur. Enginn aukakostnaður í kyrrstöðu. */
  function heilTaekiIMinni() {
    try {
      return !!(window.DB && DB._unitsComplete && !DB._unitsFromSnapshot
        && DB.cache && Array.isArray(DB.cache.units) && DB.cache.units.length);
    } catch (_) { return false; }
  }
  async function urMinni() {
    if (heilTaekiIMinni()) return DB.cache.units;
    // 17.12.2026 (verk 4a578011 / cc44fd5a): bein opnun á Ársskoðun (kalt) kom hingað á undan heildarsókn db.js og fór þá í tvær
    // netskannanir á alla töfluna — sjö síður í röð hvor (14 köll, mælt) — meðan DB.loadAll sótti sömu raðir samhliða. Nú er beðið
    // (hám. 8 s) eftir þeirri sókn og minnið notað ef hún skilaði HEILU, fersku mengi; annars sama netskönnun og áður. Ekki beðið
    // þegar ræst er á fyrirtækjaprófíl (heildarsókn sleppt þar) né þegar engin sókn er í gangi (DB.ferskt skilar þá strax false).
    try {
      if (window.DB && typeof DB.ferskt === 'function' && !(DB._bootCompanyId && DB._bootCompanyId())
          && await DB.ferskt(8000) && heilTaekiIMinni()) return DB.cache.units;
    } catch (_) {}
    return null;
  }

  async function loadActiveUnitsByFid(SB) {
    var minni = await urMinni();
    if (minni) {
      const byFid = {};
      let nullFkMinni = 0;   // sama yfirborð og netskönnunin hér að neðan: virk tæki án starfsstöðvar-FK
      minni.forEach(u => {
        if (taekiUrNotkun(u.status)) return;
        if (u.fyrirtaeki_id == null) { nullFkMinni++; return; }
        (byFid[u.fyrirtaeki_id] = byFid[u.fyrirtaeki_id] || []).push(u);
      });
      if (nullFkMinni > 0) { try { if (window.logProblem) window.logProblem('uttaeki_null_fid', nullFkMinni + ' virk tæki án starfsstöðvar-FK — teljast á engum stað (bíða tengingar)', { fingerprint: 'uttaeki_null_fid' }); } catch (_) {} }
      return byFid;
    }
    const byFid = {};
    let nullFk = 0;   // virk tæki án starfsstöðvar-FK (entry 13 bakstaða)
    try {
      let from = 0; const page = 1000;
      while (true) {
        // 2026-09-01: Í NOTKUN = allt NEMA 'urelt'. Áður .eq('status','active').
        // `uttaeki.status` ber FJÖGUR gildi — active 4891 · urelt 482 · „Í lagi“ 154 · ok 74
        // — svo sían á 'active' faldi 228 tæki á 17 fyrirtækjum. FJÓRTÁN þeirra eiga
        // ekkert 'active' og litu því út fyrir að vera ALVEG TÓM: Bríetartún (48),
        // Dalbrekka (48), bílskúrinn (16), Dra ehf (37), Iceland Comfort (15).
        // Mælt fyrir breytingu: hjá SEX þeirra fer afleidda talan að stemma við
        // arsskodun-blobbinn sem þegar var réttur — sterkasta vísbendingin um að sían
        // var villan, ekki gögnin. Vörður: tools/audit-status-gildi.cjs.
        const { data, error } = await SB.from('uttaeki')
          .select('id,serial,type,size,client,status,fyrirtaeki_id')
          .not('status','in','(urelt,onytt)')
          .order('id')
          .range(from, from + page - 1);
        if (error || !data) break;
        data.forEach(u => {
          if (u.fyrirtaeki_id == null) { nullFk++; return; }  // birtist á engum stað uns Cowork tengir
          (byFid[u.fyrirtaeki_id] = byFid[u.fyrirtaeki_id] || []).push(u);
        });
        if (data.length < page) break;
        from += page;
      }
      // Yfirborð (netvörður regla 3): virk null-FK tæki birtast hvergi. Auditið
      // tools/audit-fk-join.cjs ver að ENGINN lifandi kúnni detti út af joininu;
      // hér skráum við bakstöðuna svo hún sjáist á Kerfisheilsu uns Cowork tengir
      // hana (entry 13, → 0). Fingerprint dedup, ekkert kt.
      if (nullFk > 0) {
        try { if (window.logProblem) window.logProblem('uttaeki_null_fid', nullFk + ' virk tæki án starfsstöðvar-FK — teljast á engum stað (bíða tengingar)', { fingerprint: 'uttaeki_null_fid' }); } catch (_) {}
      }
    } catch (e) { console.warn('[arsskodun] units load', e); }
    return byFid;
  }
  // 2026-08-10: separate from loadActiveUnitsByFid on purpose — that one
  // doesn't select next_insp at all. The "next inspection" derivation used
  // everywhere else (companieslist.js, 185-inservice-yfirlit.js) is
  // status != 'urelt' + earliest next_insp wins — matching that here so a
  // company with real units sitting in status='ok' (the common case) isn't
  // silently skipped.
  // 2026-09-01: thessi athugasemd sagdi lika ad loadActiveUnitsByFid siadi a
  // 'active' — sa munur er horfinn. Systurfallid bar rettu regluna i meira en
  // ar an thess ad hun baerist yfir; thad var villan. Baedi sia nu eins.
  // 2026-08-23: lyklað á uttaeki.fyrirtaeki_id (starfsstöð) eins og hér að ofan.
  async function loadNextInspByFid(SB) {
    var minni2 = await urMinni();
    if (minni2) {
      const m = {};
      minni2.forEach(u => {
        if (taekiUrNotkun(u.status)) return;
        if (u.fyrirtaeki_id == null || u.next_insp == null) return;
        const k = u.fyrirtaeki_id;
        if (!m[k] || u.next_insp < m[k]) m[k] = u.next_insp;
      });
      return m;
    }
    const byFid = {};
    try {
      let from = 0; const page = 1000;
      while (true) {
        const { data, error } = await SB.from('uttaeki')
          .select('fyrirtaeki_id,next_insp')
          .not('status','in','(urelt,onytt)')
          .not('next_insp', 'is', null)
          .not('fyrirtaeki_id', 'is', null)
          .order('id')
          .range(from, from + page - 1);
        if (error || !data) break;
        data.forEach(u => {
          const k = u.fyrirtaeki_id;
          if (k == null) return;
          if (!byFid[k] || u.next_insp < byFid[k]) byFid[k] = u.next_insp;
        });
        if (data.length < page) break;
        from += page;
      }
    } catch (e) { console.warn('[arsskodun] next_insp load', e); }
    return byFid;
  }
  // Per-category ANNUAL revenue per unit, with VSK.
  // 2026-06-02: this used to return yfirferð only, án VSK — which understated
  // the yearly estimate badly (~17 m.kr. instead of ~28 m.kr.). A real service
  // year per unit is yfirferð (yearly inspection) + hleðsla (recharge), and the
  // figure the company cares about is what it invoices, i.e. með VSK. So each
  // category now = (yfirferð + hleðsla) × 1,24. Prices pull live from the vorur
  // list (single source of truth) with hardcoded fallbacks so it never zeroes.
  async function loadYfirferdPrices(SB) {
    const VAT = 1.24;
    const FB_Y = { lettvatn: 3150, duft: 3387.1, co2: 3270.16, brunaslanga: 4345.97, reykskynjari: 2345.97, skod: 2016.13 };
    const FB_H = { lettvatn: 6782.26, duft2: 4193.55, duft6_12: 6782.26, co2_2: 3400, co2_5: 6900 };
    let vorur = [];
    try {
      const { data } = await SB.from('vorur').select('nafn,verd_an_vsk,virkt').eq('virkt', true);
      vorur = data || [];
    } catch (_) {}
    const find = re => {
      const v = vorur.find(p => re.test(foldTok(p.nafn)));
      return v ? +v.verd_an_vsk : null;
    };
    // yfirferð (yearly inspection) per category
    const y = {
      lettvatn:     find(/yfirfer.*lettv|lettv.*yfirfer/) ?? FB_Y.lettvatn,
      duft:         find(/yfirfer.*duft|duft.*yfirfer/)   ?? FB_Y.duft,
      co2:          find(/yfirfer.*co2|co2.*yfirfer/)     ?? FB_Y.co2,
      brunaslanga:  find(/yfirfer.*brunaslang|brunaslang.*yfirfer/) ?? FB_Y.brunaslanga,
      reykskynjari: find(/yfirfer.*reykskynj|reykskynj.*yfirfer/)   ?? FB_Y.reykskynjari,
      skod:         find(/skodunargjald/) ?? FB_Y.skod,
    };
    // hleðsla (recharge) per category — 0 for items that aren't recharged.
    const h = {
      lettvatn: find(/lettv.*hled|hled.*lettv/) ?? FB_H.lettvatn,
      duft2:    find(/duft 2.*hled/)            ?? FB_H.duft2,
      duft6_12: find(/duft 6.*hled/)            ?? FB_H.duft6_12,
      co2_2:    find(/co2 2.*hled/)             ?? FB_H.co2_2,
      co2_5:    find(/co2 5.*hled/)             ?? FB_H.co2_5,
    };
    // 2026-06: Yfirferð only × VSK. Recharge (hleðsla) is NOT counted yearly;
    // Skýrslugerð + Akstur add-ons are applied per-company (loadAll / detail).
    const annual = (yf) => Math.round(yf * VAT);
    return {
      lettvatn:       annual(y.lettvatn, h.lettvatn),
      duft2:          annual(y.duft,     h.duft2),
      duft6_12:       annual(y.duft,     h.duft6_12),
      co2_2:          annual(y.co2,      h.co2_2),
      co2_5:          annual(y.co2,      h.co2_5),
      brunaslongur:   annual(y.brunaslanga, 0),
      reykskynjarar:  annual(y.reykskynjari, 0),
      eldvarnarteppi: annual(y.skod, 0),
      annad:          annual(y.skod, 0),
    };
  }

  // ── Sidebar entry ────────────────────────────────────────────────────────
  // Replace the OLD Fyrirtæki nav (data-view="companies") with our Ársskoðun
  // entry — same position, new label. The old view is still available via
  // direct URL (?view=companies) for the rare case a feature isn't here yet.
  function injectSidebar() {
    const nav = document.querySelector('nav.view-nav, .view-nav');
    if (!nav) { setTimeout(injectSidebar, 500); return; }
    if (nav.querySelector('[data-view="' + NAV_KEY + '"]')) {
      // Already injected — but make sure the old Fyrirtæki button is hidden.
      hideOldFyrirtaekiBtn(nav);
      return;
    }
    const allBtns = Array.from(nav.querySelectorAll('.vnav-btn'));
    // Find old companies nav (legacy "Fyrirtæki"). We'll insert RIGHT BEFORE
    // it and then hide it, so our new entry lands in the same sidebar slot.
    const oldFyrirtBtn = allBtns.find(b => b.getAttribute('data-view') === 'companies')
                     || allBtns.find(b => /^\s*(🏢)?\s*Fyrirtæki\s*$/i.test(b.textContent || ''));
    const after = oldFyrirtBtn
              || allBtns.find(b => /brunakerf/i.test(b.textContent || ''))
              || allBtns.find(b => /þjónustutæki/i.test(b.textContent || ''))
              || allBtns[0];
    const tpl = after || allBtns[0];
    if (!tpl) { setTimeout(injectSidebar, 500); return; }
    const btn = document.createElement('button');
    btn.className = (tpl.className || 'vnav-btn').replace(/\bactive\b/g, '').trim();
    btn.setAttribute('data-view', NAV_KEY);
    btn.innerHTML = '<span style="margin-right:6px">🏢</span>Fyrirtæki í Þjónustu';
    btn.addEventListener('click', e => {
      e.preventDefault(); e.stopPropagation();
      if (window.App && App.switchView) App.switchView(NAV_KEY);
      else show();
    });
    if (oldFyrirtBtn && oldFyrirtBtn.parentNode) {
      // Insert BEFORE the old button so we take its slot.
      oldFyrirtBtn.parentNode.insertBefore(btn, oldFyrirtBtn);
    } else if (after && after.parentNode) {
      after.parentNode.insertBefore(btn, after.nextSibling);
    } else {
      nav.appendChild(btn);
    }
    hideOldFyrirtaekiBtn(nav);
  }
  function hideOldFyrirtaekiBtn(nav) {
    nav.querySelectorAll('.vnav-btn[data-view="companies"]').forEach(b => {
      b.style.display = 'none';
    });
  }

  // ── View container ───────────────────────────────────────────────────────
  function ensureView() {
    if (document.getElementById(VIEW_ID)) return;
    const sample = document.getElementById('view-counter') || document.getElementById('view-companies');
    if (!sample || !sample.parentElement) return;
    const v = document.createElement('div');
    v.id = VIEW_ID;
    v.className = sample.className.replace(/\bactive\b/g, '').trim();
    v.innerHTML = '<main id="ars-main" class="main-panel"></main>';
    sample.parentElement.appendChild(v);
  }

  // ── Hook App.switchView ──────────────────────────────────────────────────
  function patchSwitchView() {
    if (!window.App || window.App._arsSwitchPatched) return;
    const orig = window.App.switchView;
    window.App.switchView = function (view) {
      if (view === NAV_KEY) {
        // Spjaldið eða salan á skjánum = notandinn er að koma úr úttekt/reikningi (lesið ÁÐUR en sýnirnar eru faldar).
        const urVinnu = ['view-companies', 'view-sala'].some(id => { const e = document.getElementById(id); return !!(e && e.getClientRects().length); });
        ensureView();
        document.querySelectorAll('[id^="view-"]').forEach(v => {
          v.style.display = 'none';
          v.classList.remove('active');
        });
        const v = document.getElementById(VIEW_ID);
        if (v) { v.style.display = 'block'; v.classList.add('active'); }
        document.querySelectorAll('.vnav-btn').forEach(b => {
          b.classList.toggle('active', b.getAttribute('data-view') === NAV_KEY);
        });
        try { localStorage.setItem('lastView', NAV_KEY); } catch (_) {}
        show(urVinnu);
        return;
      }
      if (orig) return orig.apply(this, arguments);
    };
    window.App._arsSwitchPatched = true;
  }

  // ── Filters / sort state ────────────────────────────────────────────────
  // 2026-05-29: search term is no longer persisted — always start blank.
  try { localStorage.removeItem(LS_SEARCH); } catch (_) {}
  // Einskiptis flutningur gömlu localStorage-lyklanna í Vidmot (aðeins ef ekkert er til í Vidmot fyrir lykilinn).
  // Sjálfgefin gildi eru ekki flutt — ekkert skrif fyrir „ekkert val".
  (function flytjaGomluLyklana() {
    if (!window.Vidmot || !Vidmot.flytja) return;
    const strNema = d => v => (v == null || String(v) === d) ? undefined : String(v);
    const kveikt = v => (v === 1 || v === '1' || v === true) ? true : undefined;
    try {
      Vidmot.flytja(V.view, LS_VIEW, strNema('list'));
      Vidmot.flytja(V.sort, LS_SORT, strNema('alpha'));
      Vidmot.flytja(V.sortCol, LS_SORTCOL, strNema(''));
      Vidmot.flytja(V.sortDir, LS_SORTDIR, strNema('asc'));
      // 2026-07-31: mánaðar-sían er FJÖL-VAL (fylki). 0 = „Án mánaðar". Tómt = allir. Gamla eins-mánaðar LS_MONTH flyst líka.
      if (!Vidmot.flytja(V.months, LS_MONTHS, v => (Array.isArray(v) && v.length) ? v : undefined))
        Vidmot.flytja(V.months, LS_MONTH, v => { const n = parseInt(v, 10); return (n >= 1 && n <= 12) ? [n] : undefined; });
      Vidmot.flytja(V.postnr, LS_POSTNR, v => Array.isArray(v) ? v.map(String) : undefined);   // 'all' = engin sía = sjálfgefið
      Vidmot.flytja(V.status, LS_STATUS, strNema('all'));
      Vidmot.flytja(V.hideSkipped, LS_SKIPHIDE, kveikt);
      Vidmot.flytja(V.skipRaw, LS_SKIPRAW, kveikt);
    } catch (_) {}
    [LS_VIEW, LS_SORT, LS_SORTCOL, LS_SORTDIR, LS_MONTH, LS_MONTHS, LS_POSTNR, LS_STATUS, LS_SKIPHIDE, LS_SKIPRAW]
      .forEach(k => { try { localStorage.removeItem(k); } catch (_) {} });
  })();
  // Síðuvalið eins og það stendur í Vidmot (allar vélar). Lesið við ræsingu og aftur við hverja opnun síðunnar (show).
  function lesaVal() {
    const months = vLesa(V.months, []);
    const postnr = vLesa(V.postnr, null);
    return {
      view: vLesa(V.view, 'list'),          // 'card' | 'list' (default list)
      sort: vLesa(V.sort, 'alpha'),         // 'alpha' | 'month' | 'oldest' (legacy)
      sortCol: vLesa(V.sortCol, ''),         // name|address|email|month|tools|estimate|priority|status|lastYr
      sortDir: vLesa(V.sortDir, 'asc'),      // asc | desc
      // 2026-07-31: mánaðar-sían er nú FJÖL-VAL (fylki). 0 = „Án mánaðar" (ekkert
      // skoðunarmánuður skráður). Tómt fylki = allir mánuðir.
      months: Array.isArray(months) ? months.slice() : [],
      // null = engin póstnúmera-sía (öll númer með). Fylki = AÐEINS þessi númer
      // sjást ('' stendur fyrir „án skráðs númers"). Sjálfgefið er allt með og
      // notandinn „tekur af" í Númer-glugganum — eða hreinsar allt og velur 1+.
      postnr: Array.isArray(postnr) ? postnr.map(String) : null,
      status: vLesa(V.status, 'all'),        // 'all' | 'done' | 'pending' | 'never'
      // Sjálfgefið AF (=sýna þá) svo ekkert hverfi óumbeðið hjá þeim sem þekkja
      // listann eins og hann var. Gátreiturinn í „🟡 Slepptir í fyrra" kveikir.
      hideSkipped: vLesa(V.hideSkipped, false) === true,
      // 23.09.2026: hrái stjórnborðs-hamurinn í 🟡 Slepptir (sýnir líka handvirkt
      // virkjaða aftur + afskráð félög). ÚTLITSVAL eins og hinar.
      skipRaw: vLesa(V.skipRaw, false) === true
    };
  }
  const state = Object.assign(lesaVal(), { search: '' });
  // Val sem barst frá annarri vél tekur gildi við NÆSTU opnun síðunnar — ekki í miðri vinnu. Skilar true ef eitthvað breyttist.
  function lesaValIState() {
    const n = lesaVal();
    let breytt = false;
    Object.keys(n).forEach(k => { if (JSON.stringify(n[k]) !== JSON.stringify(state[k])) { state[k] = n[k]; breytt = true; } });
    return breytt;
  }
  // „Númer"-glugginn opinn/lokaður — bara fyrir þessa setu, ekki vistað.
  let _pnrOpen = false;

  // Glugginn er `position:fixed` og fær hnitin sín hér. ÁSTÆÐAN (2026-09-01):
  // hann var `position:absolute;top:100%` inni í #_ars-pnr-row, en sú röð fær
  // `overflow-x:auto` í _ensureArsStrimlarCss() (svo strimillinn skrunist í
  // stað þess að brotna). CSS leyfir ekki að klippa annan ásinn og hafa hinn
  // sýnilegan — `overflow-x:auto` þvingar `overflow-y` líka í `auto` (mælt:
  // auto/auto). Röðin er 28px há, glugginn byrjar á neðri brún hennar og var
  // því klipptur í ekkert: hnappurinn virkaði, aria-expanded fór í true, en
  // ekkert sást. Reproduceraðist EINS á skjá og síma. `fixed` sleppur út úr
  // overflow-boxinu; engin forsíða í keðjunni býr til containing block
  // (transform/filter/contain) — mælt í sömu prófun.
  //
  // SAMA regla bítur tvisvar: `#_ars-pnr-row>*{white-space:nowrap}` á líka við
  // gluggann (hann VAR barn raðarinnar til 01.10.2026; nú í #_ars-pnr-pop) og ERFIST niður allt undirtréð. Þess
  // vegna gat hausinn hvorki brotnað né skroppið saman — hann þurfti 415px en
  // hafði 376px, svo „✓ Loka" lá 38px utan gluggans og mældist ÓSMELLANLEGUR á
  // síma (elementFromPoint skilaði ekki hnappnum). Þaðan koma `white-space:normal`
  // á glugganum og `flex-wrap:wrap` + `min-width:0` á hausnum. Ekki fjarlægja.
  function _pnrPlace() {
    const p = document.getElementById('_ars-pnr-panel');
    // Sýnilegi takkinn, ekki sá fyrsti í DOM: lifi falinn tvíburi í #_ars-pnr-row
    // (394 felur röðina) skilar hann 0×0 og glugginn lenti uppi í horni (01.10.2026).
    const btns = document.querySelectorAll('[id="_ars-pnr-btn"]');
    const btn = Array.from(btns).find(b => b.getClientRects().length) || btns[0];
    if (!p || !btn) return;
    const r = btn.getBoundingClientRect();
    const below = window.innerHeight - r.bottom - 12;
    const above = r.top - 12;
    const flip = below < 260 && above > below;   // ekkert pláss niðri → opna upp
    const w = Math.min(460, window.innerWidth - 12);
    p.style.width = w + 'px';
    p.style.left = Math.round(Math.max(6, Math.min(r.left, window.innerWidth - w - 6))) + 'px';
    p.style.maxHeight = Math.round(Math.min(window.innerHeight * 0.65, flip ? above : below)) + 'px';
    if (flip) {
      p.style.top = 'auto';
      p.style.bottom = Math.round(window.innerHeight - r.top + 6) + 'px';
    } else {
      p.style.top = Math.round(r.bottom + 6) + 'px';
      p.style.bottom = 'auto';
    }
  }
  // Hnappurinn hreyfist við skrun/stærðarbreytingu en fastur gluggi gerir það
  // ekki — elta hann. Skráð EINU SINNI, eins og mousedown hér að neðan.
  ['scroll', 'resize'].forEach(ev => window.addEventListener(ev, () => {
    if (_pnrOpen) _pnrPlace();
  }, true));
  // 23.09.2026: fyrirtækjaskrár-staðan (380) kemur í einni sókn og bakstaðan telur
  // afskráð félög EKKI með. Sé hún ekki komin þegar borðið teiknast, er talan hærri í
  // örskamma stund — svo við teiknum EINU SINNI aftur þegar hún lendir. Skráð einu sinni.
  window.addEventListener('skra-stada-ferskt', () => {
    try { if (document.getElementById('ars-main') && document.getElementById('_ars-search')) render(); } catch (_) {}
  });

  // Smellur utan gluggans lokar honum. Skráð EINU SINNI á document (ekki í
  // render()) svo hlustendur hlaðist ekki upp við hverja endurteikningu.
  // 01.10.2026: glugginn er ekki lengur barn #_ars-pnr-row (hann býr í #_ars-pnr-pop)
  // og 394 færir takkana upp í hlutahausinn — því eru þeir taldir upp hér sérstaklega.
  // Án takkans hér lokaði mousedown glugganum og smellurinn opnaði hann strax aftur.
  document.addEventListener('mousedown', e => {
    if (!_pnrOpen) return;
    if (e.target.closest && e.target.closest('#_ars-pnr-row,#_ars-pnr-pop,#_ars-pnr-btn,#_ars-pnr-clear')) return;
    _pnrOpen = false;
    if (document.getElementById('ars-main')) render();
  });
  // 2026-08-17: árs-merki breytt (tvísmellur í 187 eða á kúnnasíðunni 199) →
  // ferskt fact-check fyrir yfirstandandi ár + endurteikna, svo „Skoðað <ár>"-
  // staðan fylgi litnum á '26-merkinu samstundis (sjá isDoneYear).
  document.addEventListener('attachment-year-changed', async () => {
    try {
      const SB = getSB(); if (!SB) return;
      const r = await SB.from('year_factcheck').select('co_id,status').eq('year', new Date().getFullYear());
      const m = {}; ((r && r.data) || []).forEach(x => { m[String(x.co_id)] = x.status; });
      _cache.fcCur = m;
      const _en = document.activeElement && document.activeElement.classList
        && document.activeElement.classList.contains('_ars-plannote');
      if (document.getElementById('ars-main') && !_en) render();   // ekki sópa burt ferðanótu í ritun
    } catch (_) {}
  });
  // Sleppt í fyrra = síðast skoðað fyrir meira en ári síðan (en einhvern tíma).
  // EIN skilgreining — bæði sían sjálf, feluglerið og talningarnar lesa hana,
  // svo þær geta ekki rekið í sundur (sbr. 'skipped2025'-síuna hér að neðan).
  // 2026-08-17 (Agnar: „be able to unhide some of them"): handvirk yfirskrift
  // `ekki_sleppt` (vistuð í arsskodun_customers-blokkinni, sett með ↩ Virkja-
  // takkanum í 🟡 Slepptir-sýninni) trompar reikninguna — fyrirtækið telst þá
  // virkt aftur í öllum sýnum og tölum þótt síðasta skoðunarár sé gamalt.
  function isSkippedLastYear(c, curYear) {
    const a = c._ars || {};
    if (a.ekki_sleppt) return false;
    const last = +a.last_year_inspected || 0;
    return last > 0 && last < curYear - 1;
  }
  // 23.09.2026 (Agnar: „er verið að telja sem eru ekki virkir líka") — ⛔ AFSKRÁÐ FÉLAG.
  // Opinbera fyrirtækjaskrár-staðan (patch 380, taflan `fyrirtaekjaskra_stada`) er þegar
  // birt sem ⛔ fremst í nafninu. Fimm af 132 í 🟡 Slepptir voru afskráð félög (elsta frá
  // 2000) — þau verða aldrei skoðuð og bólgnuðu bara upp bakstöðuna. AÐEINS lesið hér:
  // engu er breytt í gögnum, fyrirtækið er hvorki falið annars staðar né tekið úr þjónustu.
  // Kortið hleðst seint (ein sókn per lotu); sé það ekki komið skilar fallið false og
  // talan er sú gamla þangað til 380 teiknar — aldrei skakkt í hina áttina.
  function erAfskrad(c) {
    try {
      const m = window.SkraStop && SkraStop.stada && SkraStop.stada();
      if (!m || !m.size) return false;
      const x = m.get(String(c.kennitala || '').replace(/\D/g, ''));
      return !!(x && Array.isArray(x.stada) && x.stada.some(s => /afskrá|gjaldþrot|slit/i.test(String(s))));
    } catch (_) { return false; }
  }
  // 2026-08-17 (Agnar — Pizzan: gult '26-merki en samt „Skoðað 2026" og „I
  // cant change that"): EIN skilgreining á „árið búið". Fact-check litur
  // yfirstandandi árs (year_factcheck — sami og '26-merkin í 187/199 hringa
  // með tvísmelli) TROMPAR blobbinn: gult (gap) = EKKI búið · grænt (human) =
  // búið · blátt/ekkert = last_year_inspected ræður. Tvísmellur á '26-merkið
  // er þar með rofinn fyrir Skoðað-stöðuna, síurnar og talnakortið.
  // 2026-09-08: skilgreiningin var lokal inni í filteredSorted. Spjöldin þurfa
  // hana líka (þau telja núna sömu raðir og taflan) og TVÖ afrit af sömu reglu
  // er nákvæmlega hvernig tölur reka í sundur. Ein skilgreining, tveir lesendur.
  function _erOvist(c, curYear) {
    const a = (c && c._ars) || {};
    if (+a.last_year_inspected || +a.inspect_month) return false;
    if (+(a.field_inspected_year || 0) === curYear) return false;
    const eqTot = Object.values(a.equipment || {}).reduce((s, v) => s + (+v || 0), 0);
    return eqTot === 0;
  }
  // 10.09.2026 (Agnar, verk a1105f3c): „félag án tækja á ekki að HVERFA".
  // EIN skilgreining á „engin tæki skráð" — flagan, teljarinn og merkið lesa hana
  // öll, svo þau geti ekki rekið í sundur (sama regla og _erOvist hér að ofan).
  // Talan sem sýnd er í TÆKI-dálknum er 0 OG prófíllinn (uttaeki) er tómur.
  function _enginTaeki(c) {
    const a = (c && c._ars) || {};
    if (((a._units) || []).length || +a._unit_count > 0) return false;
    return Object.values(a.equipment || {}).reduce((s, v) => s + (+v || 0), 0) === 0;
  }
  // ── SJÁLFVIRKT „Í vinnslu" (24.09.2026) ─────────────────────────────────
  // Agnar: „kannski hægt að tengja það innan í í vinnslu merkið."
  // Mælt sama dag: 41 fyrirtæki voru merkt Í vinnslu handvirkt, en 50 ferðir báru
  // raunverulega vinnu — og aðeins 5 voru hvort tveggja. Handvirka hakið náði einu
  // af hverjum tíu, því það krafðist þess að MUNA eftir að setja merkið ofan á að
  // muna eftir úttektinni sjálfri. Tvö minni í stað eins.
  // Nú kviknar það af verkinu: opinni ferð (inspection_trips, papp 227) sem ber hök.
  // Opnuð síða án haka telst ekki verk í bið — annars drukknar merkið í 148 línum.
  // `isDoneYear` slekkur áfram á öllu þegar skýrsla og reikningur eru pöruð, svo
  // merkið getur ekki logið um klárað verk.
  function ferdVinnsla(coId) {
    try {
      const m = (window.AppSettings && AppSettings.path && AppSettings.path('inspection_trips')) || {};
      const t = m[String(coId)];
      if (!t || t._deleted === true) return null;
      const hok = Array.isArray(t._doneIds) ? t._doneIds.length : 0;
      if (!hok) return null;
      const ts = +t._ts || 0;
      // `ar`: ferð frá fyrra ári kveikir ekki ljós nýja ársins (24.12.2026) — annars hefðu lokaðar ferðir logað 1. janúar og fyrsti smellur slökkt.
      return { hok: hok, ar: ts ? new Date(ts).getFullYear() : new Date().getFullYear(), dagar: ts ? Math.floor((Date.now() - ts) / 86400000) : null };
    } catch (_) { return null; }
  }

  function isDoneYear(c, curYear) {
    const fc = (_cache.fcCur || {})[String(c.id)];
    // 2026-08-19 (Agnar #11): klarad úttektar-par (skýrsla↔reikningur paruð, per
    // stað, Agnar-viðhaldið) TROMPAR staðnað gap — Hamraborg 7 o.fl. voru merkt
    // gap ÁÐUR en verkið kláraðist. klaradCur er yfirstandandi árs, svo aðeins
    // fyrir það ár (sama gildissvið og fc/gap sem það trompar).
    if (curYear === new Date().getFullYear() && _cache.klaradCur && _cache.klaradCur.has(String(c.id))) return true;
    if (fc === 'gap') return false;
    if (fc === 'human') return true;
    return (+((c._ars || {}).last_year_inspected) || 0) === curYear;
  }
  // Talan sem sýnd er: RAUN úr reiknivélinni þegar hún er til, annars áætlun.
  // Ein skilgreining — svo röðin, samantektin og spjaldið geti ekki sagt sitt hvað.
  // 22.11.2026: heimildin ræður, ekki hvort talan sé stærri en núll. Fullkreditfærður staður á RAUN-töluna 0
  // (ekkert var rukkað) og féll áður þegjandi á áætlun — þá töldust tekjur fyrir verk sem var bakfært.
  // ÁKVEÐIÐ (rýni 22.11): raun TROMPAR líka núllstillinguna „0 tæki mega aldrei bera áætlun" (:706–709).
  // Hún var sett til að tómur prófíll gæti ekki búið til áætlaðar krónur; raun-talan er hins vegar ekki
  // áætlun heldur reikningur sem var sannarlega gefinn út. Mælt 22.11: 2 staðir, 243.970 kr. Viljandi.
  // 11.12.2026 (Agnar: „gróf áætlun sem síðan hverfur um leið og reikningur er fundinn eða gerður, og reiknast þá líka inn í
  // virði"): handvirk áætlun (560, reiturinn við reikningsröðina á fyrirtækjasíðunni) kemur á eftir raun og á undan
  // reiknuðu áætluninni. Hún gildir líka á stað með 0 tæki (:706) — hún er tala sem manneskja sló inn, ekki reiknuð úr tómum prófíl.
  function virdiOf(c) {
    if (!c) return 0;
    if (c._raunHeim) return +c._raun || 0;
    const hv = window.VirdiAaetlun ? VirdiAaetlun.kr(c.id, new Date().getFullYear(), 'uttekt') : 0;
    if (hv > 0) return hv;
    return +((c._ars || {}).estimated_yearly) || 0;
  }
  function erRaun(c) { return !!(c && c._raunHeim); }

  // 2026-09-08 (Agnar: „geturðu haldið í dekkri litina… mátt bara láta Allir
  // viðskiptavinir líta eins út, með dekkri litunum"): talnaspjöldin voru með
  // harðkóðaða ljósa pastelliti (#f0fdf4 / #fef3c7) sem stungu í stúf við dökka
  // krómið. Ein palletta, skilgreind hér og notuð BÆÐI af 153 og 157 — svo
  // síðurnar tvær geti ekki rekið í sundur.
  window.KpiKort = window.KpiKort || {
    css() {
      if (document.getElementById('_kpi-kort-css')) return;
      const s = document.createElement('style');
      s.id = '_kpi-kort-css';
      s.textContent = [
        '._kpi{border-radius:10px;padding:11px 13px;border:1px solid rgba(255,255,255,.10);box-shadow:0 6px 18px -10px rgba(0,0,0,.55)}',
        '._kpi ._kpi-h{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;opacity:.85}',
        '._kpi ._kpi-n{font-size:22px;font-weight:800;line-height:1.1;margin-top:2px;font-variant-numeric:tabular-nums}',
        '._kpi ._kpi-s{font-size:10.5px;opacity:.8}',
        '._kpi--hlut{background:linear-gradient(160deg,#1b2334,#121826 60%,#0d121d);color:#e6ebf5}',
        '._kpi--hlut ._kpi-h,._kpi--hlut ._kpi-s{color:#9fb0cc}',
        '._kpi--graent{background:linear-gradient(160deg,#12492c,#0d3520 58%,#08251616);color:#d7ffe8;border-color:rgba(134,239,172,.28)}',
        '._kpi--graent ._kpi-h{color:#86efac}._kpi--graent ._kpi-n{color:#9df5c0}._kpi--graent ._kpi-s{color:#86efac}',
        '._kpi--rautt{background:linear-gradient(160deg,#5a1a16,#3f100d 58%,#2a0a08);color:#ffd9d5;border-color:rgba(252,165,165,.26)}',
        '._kpi--rautt ._kpi-h{color:#fca5a5}._kpi--rautt ._kpi-n{color:#ffb4ac}._kpi--rautt ._kpi-s{color:#fca5a5}',
        '._kpi--gult{background:linear-gradient(160deg,#5a4310,#3f2f0a 58%,#2a1f06);color:#ffeec2;border-color:rgba(253,230,138,.26)}',
        '._kpi--gult ._kpi-h{color:#fde68a}._kpi--gult ._kpi-n{color:#ffdf94}._kpi--gult ._kpi-s{color:#fde68a}',
      ].join('');
      document.head.appendChild(s);
    },
  };

  // Kallað AÐEINS úr smell-/change-hlustara (raunverulegt val notandans) — aldrei í teikningu, hleðslu eða leit.
  // Skrifar aðeins lyklana sem BREYTTUST frá því sem stendur í Vidmot: óbreytt val fær ekki nýjan tímastimpil og étur
  // því ekki nýrra val annarrar vélar á þeim lykli. `arsskodun.status` er útlitsval (hvaða sía er valin), ekki staða
  // gagna — staða ársskoðunar býr í arsskodun_customers á þjóninum. Leitin (state.search) er aldrei vistuð.
  function saveState() {
    const n = {
      view: state.view, sort: state.sort, sortCol: state.sortCol || '', sortDir: state.sortDir || 'asc',
      months: (state.months || []).slice(),
      postnr: state.postnr === null ? null : (state.postnr || []).map(String),
      status: state.status, hideSkipped: !!state.hideSkipped, skipRaw: !!state.skipRaw
    };
    const g = lesaVal();
    Object.keys(n).forEach(k => { if (JSON.stringify(n[k]) !== JSON.stringify(g[k])) vSetja(V[k], n[k]); });
  }
  // Póstnúmer fyrirtækis, samræmt: alltaf strengur, '' = ekkert skráð.
  const pnrOf = c => String(c.postnumer == null ? '' : c.postnumer).trim();
  // Label fyrir valin póstnúmer (samantektin + prentun lesa hann).
  function postnrFilterLabel() {
    if (state.postnr === null) return '';
    if (!state.postnr.length) return '📍 ekkert póstnúmer valið';
    const a = state.postnr.slice().sort((x, y) => (parseInt(x, 10) || 9999) - (parseInt(y, 10) || 9999));
    return '📍 ' + a.map(p => p === '' ? 'án númers' : p).join(', ');
  }
  // Label fyrir valda mánuði (fjöl-val + „Án mánaðar").
  function monthFilterLabel(curYear) {
    const ms = (state.months || []).slice().sort((a, b) => a - b);
    if (!ms.length) return '';
    const parts = ms.map(m => m === 0 ? 'Án mánaðar' : MONTHS_IS[m - 1]);
    return parts.join(', ') + (ms.some(m => m >= 1 && m <= 12) ? ' ' + curYear : '');
  }

  // Opið verk (í vinnslu og ekki búið í ár). Á efsta stigi: bæði filteredSorted() og render() nota regluna (28.12.2026 —
  // áður aðeins til inni í render(), svo „fela slepptu“ felldi listann með ReferenceError).
  function erIVopid(c, curYear) {
    return !!c && !isDoneYear(c, curYear) && ((window.IVinnslu && IVinnslu.er)
      ? !!IVinnslu.er(c.id)
      : (+((c._ars || {}).field_inspected_year || 0) === curYear));
  }

  // opts.ignorePostnr: sleppa póstnúmera-síunni en halda öllum hinum. Notað til
  // að telja hvað hvert póstnúmer myndi skila undir núverandi stöðu/mánuði —
  // þannig sýnir talan í „📍 Númer"-glugganum raunverulegan fjölda raða.
  function filteredSorted(opts) {
    const ignorePostnr = !!(opts && opts.ignorePostnr);
    // opts.ignoreMonths: sleppa MÁNAÐAR-síunni en halda öllum hinum — notað til
    // að telja hvað hver mánaðar-flaga myndi skila (sama hugsun og ignorePostnr).
    const ignoreMonths = !!(opts && opts.ignoreMonths);
    const today = new Date();
    const curYear = today.getFullYear();
    const curMonth = today.getMonth() + 1;
    // 14.12.2026: „📥 Átti sögu, dottin úr þjónustu“ er EKKI hluti af _cache.list (það er allCompanies.filter(inService)
    // — þessi 95 falla viljandi á þeirri síu). Sér-uppspretta, sama lögun (_ars þegar reiknað af buildArs), svo restin
    // af þessu falli (leit, röðun) virkar óbreytt ofan á hana. Sjá ensureExService.
    let arr = (state.status === 'exservice' ? (_cache.exServiceAll || []) : _cache.list).slice();

    // 2026-06-10: a free-text search always looks across the WHOLE customer
    // base — it ignores the month chips so you can find any company by name/kt/
    // address no matter which inspection month it sits in. The month filter
    // only applies when the search box is empty.
    const hasSearch = !!state.search.trim();
    if (!hasSearch && !ignoreMonths && state.months && state.months.length) {
      // Fjöl-val: sýna fyrirtæki hvers skoðunarmánuður er í valinu. 0 = „Án
      // mánaðar" (enginn mánuður skráður, m<1 eða >12).
      const set = new Set(state.months);
      const noMonth = set.has(0);
      arr = arr.filter(c => {
        const m = +c._ars.inspect_month || 0;
        const inRange = m >= 1 && m <= 12;
        return inRange ? set.has(m) : noMonth;
      });
    }
    // 2026-08-12 (ósk Agnars): póstnúmera-sían — „📍 Númer"-takkinn fyrir ofan
    // listann. null = allt með; fylki = aðeins valin númer ('' = án númers).
    // Víkur fyrir frjálsri leit, alveg eins og mánaðar- og stöðusíurnar.
    if (!hasSearch && !ignorePostnr && state.postnr !== null) {
      const pset = new Set(state.postnr);
      arr = arr.filter(c => pset.has(pnrOf(c)));
    }
    // 2026-07-17 (ósk Agnars): „líklega óvart í þjónustu" — fyrirtæki sem
    // lentu á listanum (t.d. gegnum afgreiðslu-sölu) en hafa ENGA þjónustusögu:
    // aldrei skoðað, enginn skoðunarmánuður og engin tæki. Þau eru sýnd í
    // „❓ Óvíst" flipanum og ÚTILOKUÐ úr báðum Eftir-listunum svo þeir sýni
    // bara alvöru þjónustukúnna. Tekin úr þjónustu inni á fyrirtækjasíðunni.
    const isSuspect = (c) => _erOvist(c, curYear);
    // 15.12.2026 (Agnar, skjáskot — „Í vinnslu"-flipinn sýndi raðir sem báru ALLT ANNAÐ staða-merki, t.d. „Á eftir"
    // eða „Sleppt"): hér notuðu pending/aeftir/pending2026 ÞRENGRI regluna (aðeins geymda flaggið,
    // field_inspected_year) til að ÚTILOKA í-vinnslu, á meðan „Í vinnslu"-sían sjálf (hér neðar) og KPI-talan
    // (_erIVopid, render()) nota VÍÐARI regluna (476 IVinnslu.er — telur líka tæki á verkstæðinu). Mismunur milli
    // tveggja heimilda fyrir sömu spurningu — nákvæmlega gildran sem MAELINGAR.md varar við. Ein regla, endurnýtt.
    const erIVinnslu = (c) => (window.IVinnslu && IVinnslu.er) ? !!IVinnslu.er(c.id) : (+(c._ars.field_inspected_year || 0) === curYear);
    // 2026-07-28 (ósk Agnars — „leitin virðist biluð"): mánaðarsían vék þegar
    // fyrir leit (sjá að ofan) EN stöðusían gerði það ekki. Stöðuflipinn geymist
    // milli heimsókna, svo t.d. „Eftir"-flipinn tæmdi leitarniðurstöðurnar og
    // það leit út eins og leitin fyndi ekkert. Nú hunsar frjáls leit ALLAR síur
    // — hún fer alltaf yfir allan viðskiptavinahópinn.
    if (hasSearch) {
      // engin stöðusía meðan leitað er
    } else if (state.status === 'done') {
      arr = arr.filter(c => isDoneYear(c, curYear));
    } else if (state.status === 'suspect') {
      arr = arr.filter(isSuspect);
    } else if (state.status === 'entaeki') {
      // 10.09.2026: ALLIR á borðinu sem sýna 0 tæki — víðari en ❓ Óvíst (sem krefst
      // þess LÍKA að hvorki saga né mánuður sé til). Félag með skráðan mánuð en engin
      // tæki fer á aksturslistann og er svo ekki hægt að rukka; það á að sjást hér.
      arr = arr.filter(_enginTaeki);
    } else if (state.status === 'misraemi') {
      // 08.09.2026: EFTIRLITIÐ — prófíll stemmir hvorki við skýrslu né reikning (SLT/BSL/RS).
      // 09.09.2026 (T=S): og LÍKA tómur prófíll á móti gömlu skýrslu-afriti í stillingunum
      // (_blobMisraemi) — sama tegund misræmis, tvær heimildir fyrir sömu tölu.
      arr = arr.filter(c => !!(c._ars && (c._ars._misraemi || c._ars._blobMisraemi)));
    } else if (state.status === 'pending') {
      // 2026-07-17 (ósk Agnars): „Eftir" = AÐEINS raunverulega á eftir — rauða
      // „Á eftir" pillan (mánuður kominn/liðinn) + „Sleppt '24" (sleppt í fyrra).
      // Sýnir EKKI „Á dagskrá" (mánuður seinna á árinu / enginn mánuður) og ekki
      // „Í vinnslu" — það á heima í nýja „Eftir 2026" flipanum.
      arr = arr.filter(c => {
        if (isDoneYear(c, curYear)) return false;
        if (erIVinnslu(c)) return false;   // Í vinnslu á sinn eigin flipa
        const skipped = isSkippedLastYear(c, curYear);
        const m = +c._ars.inspect_month || 0;
        return skipped || (m > 0 && m <= curMonth);
      });
    } else if (state.status === 'aeftir') {
      // 27.09.2026 (Agnar: „Á eftir áætlun — það sem við erum á eftir með. Ekki núverandi
      // mánuður, ekki á dagskrá, bara á eftir"): óbúið, úttekt EKKI hafin (Í vinnslu á sinn
      // flipa) og skoðunarmánuðurinn LIÐINN — strangt fyrir neðan núverandi mánuð.
      arr = arr.filter(c => {
        if (isDoneYear(c, curYear)) return false;
        if (erIVinnslu(c)) return false;   // Í vinnslu á sinn eigin flipa
        const m = +c._ars.inspect_month || 0;
        return m > 0 && m < curMonth;
      });
    } else if (state.status === 'pending2026') {
      // 15.12.2026 (Agnar, skjáskot: „eftir [á] ekki að sýna í vinnslu badges, bara eftir og
      // gleymt og líðandi mánuð" — flipinn bar áður ALLT óbúið á árinu, Í vinnslu og framtíðarmánuði
      // meðtalda, svo raðir birtust hér með merki sem ekkert átti skylt við „eftir"). Sama regla og
      // gamla „Á eftir + sleppt" (pending) — mánuðurinn kominn/liðinn EÐA sleppt í fyrra — en ÁN
      // „❓ Óvíst" (isSuspect) og ÁN Í vinnslu (sinn eigin flipi).
      arr = arr.filter(c => {
        if (isDoneYear(c, curYear)) return false;
        if (isSuspect(c)) return false;
        if (erIVinnslu(c)) return false;   // Í vinnslu á sinn eigin flipa
        const skipped = isSkippedLastYear(c, curYear);
        const m = +c._ars.inspect_month || 0;
        return skipped || (m > 0 && m <= curMonth);
      });
    } else if (state.status === 'nytt') {
      // Handvirkt merkt NÝTT á fyrirtækjaprófílnum (patch 281).
      // 29.10.2026 (Agnar): NÝTT hverfur þegar félagið er komið með skoðun á yfirstandandi ári.
      arr = arr.filter(c => !!(window.NyttBadge && NyttBadge.is(c.id)) && !isDoneYear(c, curYear));
    } else if (state.status === 'never') {
      arr = arr.filter(c => !c._ars.last_year_inspected);
    } else if (state.status === 'skipped2025') {
      // 2026-05-26: companies inspected 2024 but skipped 2025 — the "weird year"
      // hole. Detect by last_year_inspected === 2024 (or any year < curYear-1).
      // 2026-08-17: VILJANDI hráa reglan (án ekki_sleppt-yfirskriftar) — þessi
      // sýn var stjórnborðið: hún sýndi líka þá sem voru handvirkt virkjaðir
      // aftur (með ✓-merki + takka til að snúa við) svo yfirlitið tapist ekki.
      // 23.09.2026 (Agnar: „ennþá verið að sýna í gleymt sem ég hef tekið úr
      // þjónustu, og er verið að telja sem eru ekki virkir líka" + „sumir vilja
      // ekkert virkjast aftur eða óvirkjast"): hráa talan var 132 — MÆLT á
      // lifandi borði: 36 þeirra hafði hann sjálfur virkjað aftur (✓ virkur) og
      // 5 eru afskráð félög. ↩ Virkja aftur breytti hvorki listanum né tölunni,
      // svo takkinn leit út fyrir að vera bilaður. Sjálfgefið er sýnin nú HREIN
      // bakstaða: það sem raunverulega er eftir að fara í. Stjórnborðið er einum
      // smelli í burtu — „sýna líka"-rofinn í undirlínunni (state.skipRaw) skilar
      // hráu reglunni óbreyttri. Ein regla, ein tala: countByStatus keyrir þessa
      // sömu síu, svo flagan, súlan og listinn geta ekki rekið í sundur.
      arr = arr.filter(c => {
        const last = +c._ars.last_year_inspected || 0;
        if (!(last > 0 && last < curYear - 1)) return false;
        if (state.skipRaw) return true;
        if (c._ars.ekki_sleppt) return false;
        if (erAfskrad(c)) return false;
        return true;
      });
    } else if (state.status === 'priority') {
      // 2026-05-26: damage-control filter — show only flagged priority cases.
      arr = arr.filter(c => +(c._ars.priority || 0) > 0);
    } else if (state.status === 'ivinnslu') {
      /* 21.10.2026 — Agnar: „þetta á allt að fylgjast saman".
       *
       * Hér stóð þriðja eintakið af „í vinnslu"-reglunni og það var ÞRENGRA en
       * hin: það taldi aðeins geymda flaggið. Borðið og prófíllinn töldu líka
       * vistuð drög og tæki á verkstæðinu, svo félag gat borið blátt merki á
       * prófílnum en vantað í þessa síu. Nú les hún sama fall og þau — 476.
       * Flagan efst telur með countByStatus, sem keyrir ÞESSA síu, svo talan og
       * listinn geta ekki sagt sitt hvað. */
      arr = arr.filter(c => erIVinnslu(c) && !isDoneYear(c, curYear));
    } else if (state.status === 'akstur') {
      // Allir sem eru á akstursleið (1/2/3). Lesið gegnum ArsAkstur eins og
      // 🚗-chippinn í töflunni — ekki beint úr blobbinu, svo leiðin sem patch
      // 267 heldur utan um sé eina heimildin.
      // state._akOnly (1/2/3) = AÐEINS sá listi — svo prenta megi hvern aksturslista
      // fyrir sig (per bílstjóra) í póstnúmeraröð. 0/undefined = allir listar (óbreytt).
      const _AKof = c => ((window.ArsAkstur && ArsAkstur.of) ? (+ArsAkstur.of(c.id) || 0) : (+(c._ars || {}).akstur || 0));
      const _only = +state._akOnly || 0;
      arr = arr.filter(c => { const v = _AKof(c); return (_only >= 1 && _only <= 3) ? (v === _only) : (v > 0); });
    } else if (state.status === 'exservice') {
      // 14.12.2026: arr er þegar _cache.exServiceAll (sjá upphaf fallsins) — ekkert í viðbót að sía.
      // Sækir hana í bakgrunni ef hún er ekki þegar til (fyrsta opnun flipans / endurhlaðin síða með
      // geymdri stöðu); kallar render() þegar hún lendir svo taflan fyllist án þess að notandinn geri neitt.
      if (!_cache.exServiceAll && !_exServiceLoading) {
        ensureExService().then(() => { try { if (state.status === 'exservice' && arsSynVirk()) render(); } catch (_) {} });
      }
    }
    // 2026-09-08: faldir (🕶) hverfa úr ÖLLUM sýnum nema sinni eigin. Leitin sér
    // þá áfram — sama regla og gildir um slepptu: kúnni má aldrei „hverfa" úr
    // leit án skýringar, annars lítur leitin út fyrir að vera biluð.
    if (state.status === 'ovisst') {
      arr = arr.filter(c => c._ovisst);
    } else if (!hasSearch) {
      arr = arr.filter(c => !c._ovisst);
    }
    // 2026-08-11: fela slepptu. Gildir EKKI á „🟡 Slepptir í fyrra" sjálfri (þar
    // eru þeir efnið) og ekki meðan leitað er (leitin fer alltaf yfir allt, sbr.
    // hasSearch að ofan) — annars myndi kúnni „hverfa" úr leit án skýringar.
    if (state.hideSkipped && !hasSearch && state.status !== 'skipped2025' && state.status !== 'exservice') {
      arr = arr.filter(c => !isSkippedLastYear(c, curYear) || erIVopid(c, curYear));   // opið verk er aldrei falið
    }
    // Akstursleiðin röðuð 1 → 2 → 3 svo listinn lesist eins og keyrsludagurinn.
    if (state.status === 'akstur') {
      const AK = c => (window.ArsAkstur && ArsAkstur.of) ? (+ArsAkstur.of(c.id) || 0) : (+(c._ars || {}).akstur || 0);
      arr.sort((a, b) => AK(a) - AK(b) || String(a.nafn || '').localeCompare(String(b.nafn || ''), 'is'));
    }
    // Sort by priority (red > yellow > green > none) first, then by other criteria
    // — but only when filtering by priority (otherwise the existing sort flow wins)
    if (state.status === 'priority') {
      arr.sort((a, b) => (+(b._ars.priority || 0)) - (+(a._ars.priority || 0)));
    }
    const q = state.search.trim().toLowerCase();
    if (q) {
      // Diacritic-insensitive: normalise BOTH sides via NFD + strip combining
      // marks, then also fold the Icelandic-specific letters that don't have
      // an obvious ASCII equivalent (þ → th, ð → d, æ → ae, ö → o).
      const fold = s => String(s || '').toLowerCase()
        .normalize('NFD').replace(/\p{Diacritic}/gu, '')
        .replace(/þ/g, 'th').replace(/ð/g, 'd')
        .replace(/æ/g, 'ae').replace(/ö/g, 'o');
      const qn = fold(q);
      arr = arr.filter(c => {
        const hay = (c.nafn || '') + ' ' + (c.kennitala || '') + ' ' + (c.heimilisfang || '') + ' ' + (c.postnumer || '');
        return fold(hay).includes(qn);
      });
    }
    // 2026-05-26: column-based sort. state.sortCol drives, state.sortDir is asc|desc.
    // Falls back to legacy state.sort (alpha|month|oldest) for users with old
    // localStorage state.
    const SORT_COMPARATORS = {
      name: (a, b) => String(a.nafn || '').localeCompare(b.nafn || '', 'is'),
      postnumer: (a, b) => ((parseInt(a.postnumer, 10) || 99999) - (parseInt(b.postnumer, 10) || 99999))
                       || String(a.nafn || '').localeCompare(b.nafn || '', 'is'),
      address: (a, b) => String(a.heimilisfang || '').localeCompare(b.heimilisfang || '', 'is')
                       || String(a.nafn || '').localeCompare(b.nafn || '', 'is'),
      email: (a, b) => {
        const ea = (a.netfang || '').trim();
        const eb = (b.netfang || '').trim();
        // Empty emails always last regardless of asc/desc
        if (!ea && eb) return 1;
        if (ea && !eb) return -1;
        return ea.localeCompare(eb, 'is')
            || String(a.nafn || '').localeCompare(b.nafn || '', 'is');
      },
      month: (a, b) => {
        const ma = +a._ars.inspect_month || 13;
        const mb = +b._ars.inspect_month || 13;
        // Sort by closest-upcoming for month asc; raw 1-12 for explicit user click
        return ma - mb || String(a.nafn).localeCompare(b.nafn, 'is');
      },
      tools: (a, b) => {
        const ta = Object.values(a._ars.equipment || {}).reduce((s, v) => s + (+v || 0), 0);
        const tb = Object.values(b._ars.equipment || {}).reduce((s, v) => s + (+v || 0), 0);
        return ta - tb || String(a.nafn).localeCompare(b.nafn, 'is');
      },
      // 22.11.2026 (rýni): raðaði eftir ÁÆTLUN þótt dálkurinn sýni `virdiOf` — „Raða eftir virði" leit út
      // eins og hún virkaði ekki á hverri raun-raðri. Raðar nú eftir sömu tölu og stendur á skjánum.
      estimate: (a, b) => virdiOf(a) - virdiOf(b)
                        || String(a.nafn).localeCompare(b.nafn, 'is'),
      status: (a, b) => {
        // 0=done, 1=fieldOnly, 2=overdue, 3=skipped, 4=pending — relevance order
        const score = c => {
          const ars = c._ars || {};
          const lastYr = +ars.last_year_inspected || 0;
          const m = +ars.inspect_month || 0;
          if (isDoneYear(c, curYear)) return 0;
          // 15.12.2026: sama víðari Í vinnslu-regla og flipinn sjálfur (476 IVinnslu.er) — ekki aðeins geymda flaggið.
          if ((window.IVinnslu && IVinnslu.er) ? IVinnslu.er(c.id) : (+ars.field_inspected_year || 0) === curYear) return 1;
          if (isSkippedLastYear(c, curYear)) return 3;
          if (m > 0 && m <= curMonth) return 2;
          return 4;
        };
        return score(a) - score(b) || String(a.nafn).localeCompare(b.nafn, 'is');
      },
      // 2026-09-08: ♻️-dalkurinn. Rodun a hakinu EINU saman vaeri gagnslaus —
      // hokud felog eru falin i ollum synum nema ♻️-flipanum, svo dalkurinn
      // vaeri alltaf allur eins. Rodunin dregur thvi KANDIDATANA upp: fyrst
      // thau sem eru thegar hokud, svo elsta skodun fyrst (2023 efst, oskodud
      // sidast) — nakvaemlega listinn sem Agnar lysti („kannski haett, sidasta
      // skodun 2023").
      endurheimt: (a, b) => {
        const hak = (b._ovisst ? 1 : 0) - (a._ovisst ? 1 : 0);
        if (hak) return hak;
        const ya = +((a._ars || {}).last_year_inspected) || 9999;
        const yb = +((b._ars || {}).last_year_inspected) || 9999;
        return (ya - yb)
            || String(a.nafn || '').localeCompare(b.nafn || '', 'is');
      },
      priority: (a, b) => (+(b._ars.priority || 0)) - (+(a._ars.priority || 0)),  // higher first
      // GÓ: merkt efst (ósett = 0 aftast), annars í litaröðinni sjálfri.
      go: (a, b) => ((window.GoMerki ? GoMerki.of(b.id) : 0) - (window.GoMerki ? GoMerki.of(a.id) : 0))
                       || String(a.nafn).localeCompare(b.nafn, 'is'),
      akstur: (a, b) => {
        const V = c => (window.ArsAkstur && ArsAkstur.of) ? (+ArsAkstur.of(c.id) || 0) : (+((c._ars || {}).akstur) || 0);
        const R = v => v === 0 ? 99 : v;   // óáranslistaðir (0) neðst → listar 1/2/3 raðast saman fyrir prentun
        return R(V(a)) - R(V(b)) || String(a.nafn).localeCompare(b.nafn, 'is');
      },
      lastYr: (a, b) => (+a._ars.last_year_inspected || 0) - (+b._ars.last_year_inspected || 0)
                       || String(a.nafn).localeCompare(b.nafn, 'is'),
      // Póst-staða: beiðni/uppsögn (blátt) → ósvarað (rautt) → mikilvægt (gult)
      // → í sambandi (grænt) → eldri saga (grátt) → engin. Blátt fremst af því
      // það er LÍKA ósvarað, bara nánar merkt (beiðni um aukaþjónustu eða
      // uppsögn á samningi — ósk Agnars 09.09.2026).
      // Les stöðuna úr póst-merkinu (patch 295 /
      // CompanyMail.status); ef það er ekki hlaðið fellur allt í sama flokk og
      // röðin verður stafrófsröð (skaðlaust).
      poststada: (a, b) => {
        const rank = c => {
          const s = (window.CompanyMail && CompanyMail.status) ? CompanyMail.status(c.id) : null;
          return s === 'blue' ? 0 : s === 'red' ? 1 : s === 'yellow' ? 2 : s === 'green' ? 3 : s === 'hist' ? 4 : 5;
        };
        return rank(a) - rank(b) || String(a.nafn || '').localeCompare(b.nafn || '', 'is');
      },
      // Póstsaga til / engin — hrein „availability"-röðun: kúnnar sem við eigum
      // EINHVER póstsamskipti við (nýleg EÐA eldri) efst, hinir neðst. Nær yfir
      // öll ~200 félögin með sögu, ekki bara ~100 með nýlegt merki (CompanyMail.hasHistory).
      postavail: (a, b) => {
        const has = c => (window.CompanyMail && CompanyMail.hasHistory && CompanyMail.hasHistory(c.id)) ? 0 : 1;
        return has(a) - has(b) || String(a.nafn || '').localeCompare(b.nafn || '', 'is');
      },
    };
    // Legacy fallback
    if (!state.sortCol) {
      if (state.sort === 'alpha')  state.sortCol = 'name';
      else if (state.sort === 'month')  state.sortCol = 'month';
      else if (state.sort === 'oldest') state.sortCol = 'lastYr';
      else state.sortCol = 'month';
      state.sortDir = 'asc';
    }
    const cmp = SORT_COMPARATORS[state.sortCol] || SORT_COMPARATORS.name;
    arr.sort(cmp);
    if (state.sortDir === 'desc') arr.reverse();
    return arr;
  }

  // ── Render ───────────────────────────────────────────────────────────────
  // 2026-06-20 (perf): re-entry is INSTANT. This view's DOM survives while it is
  // hidden, so coming BACK to "Fyrirtæki í þjónustu" used to needlessly wipe the
  // table to "Hleður…", re-fetch from Supabase, and rebuild all ~743 rows
  // (~1.5–2s of main-thread work) every single time. Now we keep the already-
  // rendered table on screen and refresh in the BACKGROUND, re-rendering only if
  // the underlying data actually changed (cheap signature compare), throttled so
  // rapid back-and-forth doesn't hammer the DB.
  let _rendered = false;
  let _lastDataSig = '';
  let _einuSinni = false;

  // Cheap fingerprint of what the table draws — id + the few fields that change
  // (inspection status/month, derived unit count/estimate, priority). Far cheaper
  // than a re-render; lets a background refresh skip rebuilding when nothing
  // material changed.
  function dataSig() {
    const a = (_cache && _cache.list) || [];
    // tolur er hluti undirskriftarinnar: annars endurteiknaðist síðan EKKI
    // þegar view-talan kom inn eftir snapshot-málun (listinn óbreyttur →
    // sama sig → korpin sátu föst á „—"). Sást live 13.08.
    // 08.09.2026 (Agnar: „Búið 2026" hoppaði milli 339 og 388 eftir að fara inn og út úr
    // fyrirtæki): fcCur (year_factcheck) og klaradCur (klarad-pör) koma inn EFTIR
    // snapshot-málunina en voru ekki í undirskriftinni → bakgrunns-sóknin sá „ekkert
    // breyst" og teiknaði ekki aftur; talan sat á snapshot-gildinu (339 = án klarad/fc)
    // þar til eitthvað annað teiknaði (388 = með). Sama lexía og tolur 13.08.
    const _fc = (_cache && _cache.fcCur) || null;
    let _fcSig = '-';
    if (_fc) { let g = 0, cl = 0, h = 0; for (const k in _fc) { const v = _fc[k]; if (v === 'gap') g++; else if (v === 'human') h++; else cl++; } _fcSig = g + '/' + cl + '/' + h; }
    const _klSig = (_cache && _cache.klaradCur) ? String(_cache.klaradCur.size) : '-';
    let s = JSON.stringify((_cache && _cache.tolur) || 0) + '|fc' + _fcSig + '|kl' + _klSig + '|' + a.length + ':';
    for (let i = 0; i < a.length; i++) {
      const c = a[i], x = c._ars || {};
      s += c.id + ',' + (x.last_year_inspected || '') + ',' + (x.inspect_month || '')
         + ',' + (x._unit_count || '') + ',' + (x.estimated_yearly || '') + ',' + (x.priority || '') + ',' + (x._misraemi ? 1 : 0)
         + ',' + (c.plan_note || '') + ';';   // 25.09.2026: nótan líka — án hennar teiknaði bakgrunns-sóknin ALDREI nýjar nótur yfir gamla snapshot-ið (tómar Ferðanótur)
    }
    return s;
  }

  // 08.09.2026: ein regla um „teikna ef gögnin breyttust" — kölluð úr backgroundRefresh OG
  // í lok hverrar hleðslu (_loadAllInner). Snertir ekki ferðanótu í ritun.
  // 23.09.2026: teikning í bakgrunni má ALDREI kippa reitnum undan þeim sem er að skrifa. Áður var aðeins ferðanótan
  // varin; mánaðarval, leit og hakreitir duttu. Nú bíður teikningin þar til fókus fer úr reitnum — og keyrir þá strax.
  function erAdSkrifa() {
    try {
      const a = document.activeElement, m = document.getElementById('ars-main');
      return !!(a && m && m.contains(a) && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable));
    } catch (_) { return false; }
  }
  let _bidTeikning = false;
  function teiknaEftirInnslatt() {
    if (_bidTeikning) return;
    _bidTeikning = true;
    const kveikt = () => {
      if (erAdSkrifa()) return;                      // fór í annan reit — bíða áfram
      document.removeEventListener('focusout', seinna, true);
      _bidTeikning = false;
      try { repaintIfChanged(); } catch (_) {}
    };
    const seinna = () => setTimeout(kveikt, 60);     // focusout kemur ÁÐUR en nýi reiturinn fær fókus
    document.addEventListener('focusout', seinna, true);
  }
  function repaintIfChanged() {
    try {
      if (!_rendered || !document.getElementById('ars-main') || !document.getElementById('_ars-search')) return;
      const ns = dataSig();
      const _editingNote = erAdSkrifa();
      if (ns !== _lastDataSig && _editingNote) { teiknaEftirInnslatt(); return; }
      if (ns !== _lastDataSig && !_editingNote) { render(); _lastDataSig = ns; }
    } catch (e) { try { console.warn('[arsskodun] repaintIfChanged', e); } catch (_) {} }
  }
  // 01.10.2026: að koma aftur á sýnina sækir ekki lengur allt mengið.
  // backgroundRefresh() er tóm. Enginn 30 s púls.
  // 02.10.2026: fyrsta opnun borðsins (eða Hlaða) sækir tækjaskrána EINU SINNI
  // svo SLT/BSL/RS séu ekki 0. Næstu ferðir lesa minni / snapshot.
  async function backgroundRefresh() {
    // 01.10.2026: sjálfvirk endursókn er slökkt. Að koma aftur á sýnina sótti
    // allt mengið (fyrirtæki, tæki, skjöl) þó listinn væri þegar í minni.
  }
  function fyrstaBordHledsla() {
    if (_einuSinni || _loadP) return;
    _einuSinni = true;
    Promise.resolve(loadAll()).then(function () {
      if (!(_cache.list && _cache.list.length)) _einuSinni = false;
    }).catch(function (e) {
      _einuSinni = false;
      try { console.warn('[arsskodun] fyrsta hleðsla', e); } catch (_) {}
    });
  }

  // Ný nóta (héðan, af fyrirtækjasíðu, Verkstæði eða annarri vél um realtime): skyndiminnið og allir reitir sem ekki
  // er verið að skrifa í uppfærðir strax — ásamt þriggja-línu laginu (394) — svo enginn skjár sýni eldri texta.
  function nyNota(id, val, nema) {
    val = (val == null || val === '') ? null : String(val);
    const c1 = _cache.byId && _cache.byId[id]; if (c1) { c1.plan_note = val; c1.banner_note = val; }
    const c2 = _cache.list.find(x => x.id === id); if (c2 && c2 !== c1) { c2.plan_note = val; c2.banner_note = val; }
    const syn = notaSyn(val || '');
    document.querySelectorAll('#view-arsskodun ._ars-plannote[data-co-id="' + id + '"]').forEach(other => {
      if (other === nema || document.activeElement === other) return;
      if (other.value !== syn) other.value = syn;
      other.dataset.saved = syn;
      const td = other.closest('td'); const lag = td && td.querySelector('._ars-nota3');
      if (lag) { lag.textContent = syn; td.classList.toggle('_er-med', !!syn); }
    });
    try { _lastDataSig = dataSig(); } catch (_) {}
  }
  document.addEventListener('fyrirtaeki-nota', e => {
    const d = e.detail || {}; if (!d.id || d.uppruni === '153') return;
    try { nyNota(+d.id, d.texti); } catch (_) {}
  });

  // Vistaða síðuvalið býr á þjóninum (85/472) og er ekki komið þegar skráin hleðst. Fyrsta teikningin bíður þess, mest 2 s.
  function stillingarKomnar() {
    const AS = window.AppSettings;
    if (!AS || !AS.load || (AS.isLoaded && AS.isLoaded())) return Promise.resolve();
    return Promise.race([Promise.resolve(AS.load()).catch(() => {}), new Promise(r => setTimeout(r, 2000))]);
  }

  // 16.12.2026 (verk 7a3ee318, mælt á 390 px): vafrinn geymir skrun listans meðan hann er falinn en skilar því í stærð
  // síðunnar sem verið var á (333: spjaldið er í 0,7), svo „Til baka" lenti 739 px neðar. Staðan er því geymd meðan
  // listinn sést (spjaldið opnast líka framhjá switchView) og sett aftur þegar stærðin er komin.
  let _skrun = null;
  document.addEventListener('scroll', e => {
    const v = e.target;
    if (v && v.id === VIEW_ID && v.getClientRects().length) _skrun = v.scrollTop;
  }, { capture: true, passive: true });
  function skilaSkruni() {
    const y = _skrun;
    if (y == null) return;
    let notandi = false;
    const hlusta = () => { notandi = true; };
    const atburdir = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
    atburdir.forEach(a => window.addEventListener(a, hlusta, { passive: true, capture: true }));
    const rett = () => {
      const v = document.getElementById(VIEW_ID);
      if (!notandi && v && v.getClientRects().length && Math.abs(v.scrollTop - y) > 1) v.scrollTop = y;
    };
    requestAnimationFrame(rett);   // eftir alla vafninga switchView (333 setur stærðina) og fyrir málun
    setTimeout(rett, 150);
    setTimeout(() => { rett(); atburdir.forEach(a => window.removeEventListener(a, hlusta, { capture: true })); }, 600);
  }

  async function show(urVinnu) {
    ensureView();
    const main = document.getElementById('ars-main');
    if (!main) return;
    // 15.10.2026: síðuval sem barst frá annarri vél (Vidmot) tekur gildi HÉR, við opnun — teiknað einu sinni ef eitthvað
    // breyttist, aldrei í miðri vinnu.
    // 16.12.2026 (Agnar: „mikið hopp í ársskoðun þegar verið er að vinna úttekt og reikning"): bakkið af spjaldinu taldist
    // líka „opnun". Þá skipti listinn um síu undir honum (mælt: 654 raðir → 54, röðin sem smellt var á færðist 1.150 px),
    // af því fyrsta teikningin las valið áður en það barst. Úr miðju verki stendur listinn nú eins og hann var.
    const valBreytt = (urVinnu && _rendered) ? false : lesaValIState();
    // Fast path: already rendered (toolbar present) and DOM intact → show it
    // instantly and refresh in the background. No "Hleður…" flash, no blocking
    // rebuild of 743 rows.
    if (_rendered && document.getElementById('_ars-search')) {
      if (valBreytt) { try { render(); } catch (_) {} }
      else skilaSkruni();
      fyrstaBordHledsla();
      return;
    }
    // Kald opnun: mála STRAX úr localStorage-snapshotinu (síðasta heimsókn) og
    // sækja ferskt í bakgrunni — „Hleður…" sést bara í allra fyrstu heimsókn.
    // Biðin gildir um FYRSTU teikninguna hvor leiðin sem hún fer — snapshot EÐA gögn sem loadAll hafði þegar sótt (mælt: show()
    // var kallað 1,4 s eftir ræsingu með _cache.list fullt, löngu fyrir DOMContentLoaded).
    // NB: readyState er „interactive" á meðan defer-skrifturnar keyra (þáttun lokið, DCL ekki komið) — 'loading' segir ekkert
    // hér. Hvort DCL sé komið sést á navigation-tímamerkinu; öryggisþak 5 s ef hlustunin næði aldrei að vakna.
    const dclBuid = () => { try { const n = performance.getEntriesByType('navigation')[0]; return !n || n.domContentLoadedEventStart > 0; } catch (_) { return true; } };
    if (!dclBuid()) {
      main.innerHTML = '<div style="padding:24px;color:var(--ink4)">Hleður…</div>';
      await new Promise(r => { document.addEventListener('DOMContentLoaded', r, { once: true }); setTimeout(r, 5000); });
      if (_rendered && document.getElementById('_ars-search')) { fyrstaBordHledsla(); return; }   // annar show() kláraði á meðan
    }
    await stillingarKomnar();
    if (_rendered && document.getElementById('_ars-search')) { fyrstaBordHledsla(); return; }
    const snap = (!_cache.list.length) ? readSnapshot() : null;
    // 24.09.2026 (Agnar: „reyndu að ná öllu hoppi af ársskoðun síðunni"): kalda málunin úr snapshotinu kom ~1 s eftir ræsingu,
    // á meðan defer-skrifturnar voru enn að keyra — skreytipapparnir sem koma síðar í röðinni (393 málmur, 394 vinnusvæði,
    // 187 skjalareitir, 155 kortastika) voru ekki til og röðuðu töflunni upp á nýtt 1–4 s síðar: taflan færðist 556 → 492 px,
    // síuflísarnar brotnuðu um 3 línur og runnu svo saman í eina stiku (layout-shift 0,47). Snapshot-málunin bíður því
    // DOMContentLoaded (allar skrifturnar keyrðar; ~0,4 s á framleiðslu) og fyrsta teikningin fær allar skreytingarnar í
    // SAMA tifi (ars:render + ArsVinnusvaedi.bygg() hér að neðan). Gögnin, undirskriftin og bakgrunns-sóknin eru óbreytt.
    if (snap) {
      _cache.list = snap.list;
      _cache.byId = Object.fromEntries(snap.list.map(c => [c.id, c]));   // detail-smellir virka strax
      if (snap.tolur && !_cache.tolur) _cache.tolur = snap.tolur;        // talnakortin strax, ekki „—"
      // Sömu dómsgögn og ferska sóknin notar — annars sýnir kalda málunin aðra
      // „Búið"-tölu en sú sem stendur eftir tveimur sekúndum síðar.
      if (snap.fc && !_cache.fcCur) _cache.fcCur = snap.fc;
      if (snap.kl && !_cache.klaradCur) _cache.klaradCur = new Set(snap.kl);
      lesaValIState();
      render();
      _rendered = true;
      _lastDataSig = dataSig();
      fyrstaBordHledsla();
      return;
    }
    // 30.09.2026 (sama villa og lagfærð var í 199 daginn áður): við hverja
    // endurteikningu var taflan TÆMD niður í eina „Hleður…"-línu og þanin svo
    // út aftur — tvö umbrot og allt fyrir neðan kastast til. Á FYRSTU teikningu
    // er hún rétt, þá er ekkert að sýna; sé taflan þegar á skjánum á gamla
    // efnið að standa óhreyft þar til það nýja er tilbúið.
    if (!main.querySelector('#_ars-search')) {
      main.innerHTML = '<div style="padding:24px;color:var(--ink4)">Hleður…</div>';
    }
    await loadAll();
    _einuSinni = true;
    if (!arsSynVirk() && document.getElementById('_ars-search')) return;
    lesaValIState();
    render();
    _rendered = true;
    _lastDataSig = dataSig();
  }

  // ── ⚡ Lagfæringar-hamur (override mode, 2026-07-16) ──────────────────────
  // Kveikt/slökkt með ⚡-hnappnum í tólastikunni; geymt í Vidmot (472, eitt gildi
  // fyrir allar vélar — 15.10.2026) svo stillingin lifi milli heimsókna. Í hamnum
  // verða Mánuður/Tæki/Ár-reitirnir í listanum smellanlegir svo eigandinn geti
  // lagað augljóslega ranga tölu beint — án þess að opna fyrirtækið.
  const OVR_LS = 'ars_override_mode';   // gamall localStorage-lykill — aðeins einskiptis flutningur
  const OVR_V = 'arsskodun.override';
  try { if (window.Vidmot && Vidmot.flytja) { Vidmot.flytja(OVR_V, OVR_LS, v => (v === 1 || v === '1') ? true : undefined); localStorage.removeItem(OVR_LS); } } catch (_) {}
  function overrideOn() { return vLesa(OVR_V, false) === true; }
  // Breytingaskrá (2026-07-16, ósk Agnars): HVER handvirk yfirskrift skráist í
  // Supabase-töfluna override_log (co, reitur, gamalt→nýtt, hvenær) svo Claude
  // geti síðar lagað RÓTINA (ranga skýrslu/tengingu) og merkt resolved.
  // Best-effort — má aldrei stöðva vistunina sjálfa.
  function ovrLog(coId, field, oldV, newV) {
    try {
      const c = (_cache.byId && _cache.byId[coId]) || {};
      const sb = getSB();
      if (!sb) return;
      // 17.09.2026: rétt að ÞETTA stöðvi ekki vistunina — yfirskriftin sjálf er
      // vistuð annars staðar. Rangt var að þagga niður tapaða slóð: .insert()
      // kastar ekki, svo villan kom í .error og engin þeirra sást. Nú skráð í
      // app_problems svo hægt sé að sjá að breytingaskráin er götótt.
      const _ovrFail = e => { try { if (window.logProblem) window.logProblem('override_log_failed', 'arsskodun co ' + coId + ' reitur ' + field + ': ' + String((e && e.message) || e), { severity: 'warn' }); } catch (_) {} };
      sb.from('override_log').insert({
        co_id: coId, co_nafn: c.nafn || null, field: field,
        old_value: oldV == null ? null : String(oldV),
        new_value: newV == null ? null : String(newV),
        page: 'arsskodun'
      }).then(r => { if (r && r.error) _ovrFail(r.error); }, _ovrFail);
    } catch (e) { try { if (window.logProblem) window.logProblem('override_log_failed', 'arsskodun co ' + coId + ' reitur ' + field + ': ' + String((e && e.message) || e), { severity: 'warn' }); } catch (_) {} }
  }
  // Gildi sem ber handvirka yfirskrift fær gult strikamerki + punkt.
  function manualMark(html, isManual) {
    if (!isManual) return html;
    return '<span title="Handvirkt yfirskrifað" style="border-bottom:2px dotted #f59e0b;padding-bottom:1px">' + html + '</span>'
      + '<span title="Handvirkt yfirskrifað" style="display:inline-block;width:6px;height:6px;border-radius:50%;background:#f59e0b;margin-left:4px;vertical-align:middle"></span>';
  }

  // Inline mánaðar-val í listareit. Vistar í arsskodun_customers-blobið
  // (inspect_month + inspect_month_manual:true — vinnur yfir skýrslu-mánuðinn).
  // Esc/blur hættir við; „↺ Hreinsa yfirskrift" fellir handvirka gildið svo
  // skýrslu-gögnin flæði aftur.
  function ovrEditMonth(cell, coId) {
    if (cell.querySelector('select')) return;
    const c = _cache.list.find(x => x.id === coId);
    if (!c) return;
    const ars = c._ars || {};
    const cur = +ars.inspect_month || 0;
    const isManual = !!ars.inspect_month_manual;
    const prev = cell.innerHTML;
    const sel = document.createElement('select');
    sel.className = '_ars-ovr-pop';
    sel.style.cssText = 'min-height:40px;min-width:118px;max-width:100%;padding:6px 8px;border:2px solid #f59e0b;border-radius:8px;font:inherit;font-size:13px;background:var(--surface);color:var(--ink1);outline:none;cursor:pointer';
    sel.innerHTML = '<option value="0"' + (cur === 0 ? ' selected' : '') + '>— enginn</option>'
      + MONTHS_IS.map((n, i) => `<option value="${i + 1}" ${cur === i + 1 ? 'selected' : ''}>${n}</option>`).join('')
      + (isManual ? '<option value="clear">↺ Hreinsa yfirskrift</option>' : '');
    cell.innerHTML = '';
    cell.appendChild(sel);
    sel.focus();
    let done = false;
    const cancel = () => { if (done) return; done = true; cell.innerHTML = prev; };
    sel.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); cancel(); } });
    sel.addEventListener('blur', () => setTimeout(cancel, 150));
    sel.addEventListener('change', async () => {
      if (done) return;
      done = true;
      const v = sel.value;
      // ALLTAF LEYFA VISTUN — engin validering, valið vistast alltaf.
      const patch = v === 'clear'
        ? { inspect_month: 0, inspect_month_manual: false }
        : { inspect_month: parseInt(v, 10) || 0, inspect_month_manual: true };
      const ok = (window.AppSettings && AppSettings.save)
        ? await AppSettings.save({ [STORAGE_KEY]: { [String(coId)]: patch } })
        : false;
      if (!ok) { alert('Vista mistókst'); cell.innerHTML = prev; return; }
      ovrLog(coId, 'inspect_month', cur || '—', v === 'clear' ? '↺ hreinsað' : (MONTHS_IS[patch.inspect_month - 1] || '—'));
      Object.assign(ars, patch);
      if (v === 'clear') { try { await loadAll(); } catch (_) {} }  // skýrslu-mánuðurinn flæðir aftur
      render();
    });
  }

  // Inline ártals-innsláttur (Síðast skoðað). 4 tölustafir eða tómt (= hreinsa).
  // last_year_inspected er blob-only — engin skýrslu-yfirskrift, enginn vörður.
  function ovrEditYear(cell, coId) {
    if (cell.querySelector('input')) return;
    const c = _cache.list.find(x => x.id === coId);
    if (!c) return;
    const ars = c._ars || {};
    const cur = +ars.last_year_inspected || 0;
    const prev = cell.innerHTML;
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.inputMode = 'numeric';
    inp.maxLength = 4;
    inp.value = cur || '';
    inp.placeholder = 'áár';
    inp.className = '_ars-ovr-pop';
    inp.style.cssText = 'min-height:40px;width:74px;padding:6px 8px;border:2px solid #f59e0b;border-radius:8px;font:inherit;font-size:13px;font-weight:700;text-align:center;background:var(--surface);color:var(--ink1);outline:none';
    cell.innerHTML = '';
    cell.appendChild(inp);
    inp.focus();
    inp.select();
    let done = false;
    const cancel = () => { if (done) return; done = true; cell.innerHTML = prev; };
    const commit = async () => {
      if (done) return;
      const raw = String(inp.value || '').trim();
      // Tómt = hreinsa; annars 4 tölustafir. Rangt snið = hætta við (aldrei blokka).
      if (raw !== '' && !/^\d{4}$/.test(raw)) { cancel(); return; }
      const y = raw === '' ? 0 : parseInt(raw, 10);
      if (y === cur) { cancel(); return; }
      done = true;
      const ok = (window.AppSettings && AppSettings.save)
        ? await AppSettings.save({ [STORAGE_KEY]: { [String(coId)]: { last_year_inspected: y } } })
        : false;
      if (!ok) { alert('Vista mistókst'); cell.innerHTML = prev; return; }
      ovrLog(coId, 'last_year_inspected', cur || '—', y || '↺ hreinsað');
      ars.last_year_inspected = y;
      render();
    };
    inp.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.stopPropagation(); cancel(); }
      else if (e.key === 'Enter') { e.preventDefault(); commit(); }
    });
    inp.addEventListener('blur', () => setTimeout(commit, 150));
  }

  // ── sameinaMain: í stað main.innerHTML = … (24.09.2026, Agnar: „þegar ég ýti á filter-mánuðina hoppar allt út um allt")
  //   Hver smellur á síu þurrkaði út alla sýnina. Þá hurfu líka hlutir sem AÐRIR pappar setja inn í hana (155 kortið,
  //   394 vinnusvæðið, 409 titillinn, 331 síma-skjárinn …) og þeir settu þá inn aftur hver í sínu tifi — mælt á tölvu:
  //   taflan lenti á fjórum mismunandi stöðum á einni sekúndu (806 → 536 → 584 → 628 → 803 → 755 px).
  //   Nú er nýja HTML-ið borið saman við tréð sem er til: ílát (div/span/h1/table/tbody …) halda sér og þar með
  //   skreytingar hinna pappanna; aðskotahnútar (id/klasi sem kemur hvergi fyrir í nýja HTML-inu) fá að standa;
  //   allt sem 153 bindur smell-hlustun á (takkar, th, input, raðir, spjöld, _ars-ovr/_ars-goskip/_ars-skipraw) er
  //   sett inn FERSKT svo hlustanirnar tvöfaldist ekki — bindingarnar hér fyrir neðan sjá þá alltaf nýja hnúta.
  const S_HALDA_KLASA = /^(_s4\d\d-|b40\w+-|_pe-|_cc313|_b4|arsm-|_arsm-v)/;
  // data-arsm* er EKKI haldið: 394 merkir ._ars-morow með data-arsm=falid og sleppir þá að endursmíða strimilinn —
  // haldist merkið yfir samruna stendur strimillinn með gömlu tölunum (mælt: „0 með mánuð" eftir síusmell).
  const S_HALDA_EIGIND = /^(style|data-cc313|data-s4|data-b40|data-_pm-status-done)/;
  const S_FERSKT_TAG = /^(BUTTON|INPUT|SELECT|TEXTAREA|A|TH|LABEL|SUMMARY)$/;
  const S_FERSKT_KLASI = /^(_ars-row|_ars-card|_ars-skipraw|_ars-goskip|_ars-ovr-|_arsm-ak|_ars-plan)/;
  function sAnEmoji(t) { try { return String(t || '').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').replace(/\s+/g, ' ').trim(); } catch (_) { return String(t || '').trim(); } }
  function sFerskt(n) {
    if (n.nodeType !== 1) return false;
    if (S_FERSKT_TAG.test(n.tagName)) return true;
    if (n.id && /^_ars-/.test(n.id)) return true;
    for (const k of n.classList) if (S_FERSKT_KLASI.test(k)) return true;
    return false;
  }
  function sLykill(n) {
    if (n.nodeType !== 1) return n.nodeType === 3 ? '#t' : '#o';
    // Lykilklasinn er fyrsti klasi sem 153 á sjálft (kemur fyrir í nýja HTML-inu). Klasar sem aðrir pappar setja á
    // (409 _s409-titill, 405 b40x- …) mega ekki gera hnútinn að „öðrum" hnút — þá stæði hann eftir sem aðskotahnútur
    // og ferskur tvíburi kæmi við hliðina (mælt 24.09: tveir titlar á Ársskoðun).
    let kl = '';
    if (n.className && typeof n.className === 'string') {
      for (const k of n.className.split(/\s+/)) {
        if (!k) continue;
        let i = sKlasaMinni.get(k);
        if (i === undefined) { i = sHtml.indexOf(k) >= 0; sKlasaMinni.set(k, i); }
        if (i) { kl = k; break; }
      }
    }
    // 25.09.2026 (mælt): 341 setur id="arsskodun-wrap" á ._ars-tblscroll sem 153 á. Id sem kemur hvergi fyrir í nýja
    // HTML-inu gerði hnútinn að „öðrum" hnút (lykill DIV|arsskodun-wrap|…) — nýja hólfið fannst hvergi, ferskur tvíburi
    // var settur inn og sá gamli stóð sem aðskotahnútur: tvær töflur við hleðslu, þriðja eftir „Eftir", fjórða eftir
    // mánuð. Sama regla og um aðskota-klasa: id telur aðeins sé það í nýja HTML-inu.
    return n.tagName + '|' + (sIdOkkar(n.id) ? n.id : '') + '|' + (n.getAttribute('data-co-id') || n.getAttribute('data-month') || n.getAttribute('data-st') || n.getAttribute('data-sort') || n.getAttribute('data-pnr') || '') + '|' + kl;
  }
  function sIdOkkar(id) {
    if (!id) return false;
    const k = 'id:' + id;
    let i = sKlasaMinni.get(k);
    if (i === undefined) { i = sHtml.indexOf('id="' + id + '"') >= 0 || sHtml.indexOf("id='" + id + "'") >= 0; sKlasaMinni.set(k, i); }
    return i;
  }
  function sAdskota(n, html) {
    if (n.nodeType !== 1) return false;
    // id úr nýja HTML-inu → okkar; aðskota-id (341 arsskodun-wrap) ræður ekki eitt — 153-klasi á hnútnum gerir hann okkar
    if (n.id && sIdOkkar(n.id)) return false;
    if (n.id && !n.classList.length) return true;   // aðskota-id án klasa → hnútur annars pappa (155 kortið, 317/318 takkar) stendur
    const kl = [...n.classList];
    if (kl.length) return !kl.some(k => html.indexOf(k) >= 0);
    return false;
  }
  function sHnut(na, nb, html) {
    if (na.nodeType === 3) { if (na.nodeValue !== nb.nodeValue && sAnEmoji(na.nodeValue) !== sAnEmoji(nb.nodeValue)) na.nodeValue = nb.nodeValue; return; }
    if (na.nodeType !== 1) return;
    for (const at of [...nb.attributes]) { if (at.name !== 'class' && na.getAttribute(at.name) !== at.value) na.setAttribute(at.name, at.value); }
    for (const at of [...na.attributes]) { if (at.name !== 'class' && !(at.name === 'id' && !nb.id) && !nb.hasAttribute(at.name) && !S_HALDA_EIGIND.test(at.name)) na.removeAttribute(at.name); }
    const halda = [...na.classList].filter(k => S_HALDA_KLASA.test(k));
    const nyr = (nb.getAttribute('class') || '').trim();
    const vill = ((nyr ? nyr + ' ' : '') + halda.join(' ')).trim();
    if (na.className !== vill) na.className = vill;
    sBorn(na, nb, html);
  }
  function sBorn(a, b, html) {
    const A = [...a.childNodes], B = [...b.childNodes];
    let ai = 0;
    for (const nb of B) {
      const lk = sLykill(nb);
      let f = -1;
      for (let j = ai; j < A.length && j < ai + 60; j++) { if (A[j] && sLykill(A[j]) === lk) { f = j; break; } }
      if (f < 0) {
        const flutt = (nb.nodeType === 1 && (nb.id || !lk.endsWith('|'))) ? sFluttur(lk) : null;
        // 25.09.2026 (mælt á lifandi síðu, Agnar: „ýti á Eftir og september … allt hitt fyrir neðan, hrikalega hægt"):
        // skilyrðið var !a.contains(flutt). 394 setur hólfið sitt (.thm) INN Í 153-umgjörðina, svo flutta taflan er
        // afkomandi a þótt hún sé ekki beint barn — contains() sagði „til staðar" og ferskur tvíburi var settur inn
        // í hverri teikningu: tvær töflur við hleðslu, þriðja eftir Eftir, fjórða eftir mánuð (50+50+39 raðir, allar
        // skreyttar af 187/267). Rétta spurningin er hvort hnúturinn sé BEINT barn a — þá fann gluggaleitin hann þegar.
        if (flutt && flutt.parentNode !== a) { sNotad.add(flutt); if (sFerskt(nb)) flutt.replaceWith(nb.cloneNode(true)); else sHnut(flutt, nb, html); continue; }
        a.insertBefore(nb.cloneNode(true), A[ai] || null); continue;
      }
      for (let j = ai; j < f; j++) { if (A[j] && !sAdskota(A[j], html)) { a.removeChild(A[j]); A[j] = null; } }
      ai = f + 1;
      if (sNotad) sNotad.add(A[f]);
      if (sFerskt(nb)) { a.replaceChild(nb.cloneNode(true), A[f]); continue; }
      sHnut(A[f], nb, html);
    }
    for (let j = ai; j < A.length; j++) if (A[j] && A[j].parentNode === a && !sAdskota(A[j], html)) a.removeChild(A[j]);
  }
  let sHtml = '';
  // 25.09.2026 (mælt): sLykill hér fyrir neðan leitaði að HVERJUM klasa á HVERJUM hnút
  // með sHtml.indexOf() — línuleg leit í öllu nýja HTML-inu. Á Ársskoðun eru 17.329
  // hnútar og 16.540 klasa-uppflettingar, en aðeins 134 ÓLÍKIR klasar. Mælt á lifandi
  // síðu: 2.209 ms í leitirnar einar. Svarið er það sama fyrir sama klasa allan
  // samrunann, svo það er munað. Sömu indexOf-köll, bara ekki endurtekin:
  // 2.209 ms → 8,1 ms (×273), og niðurstaðan stafrétt óbreytt — engin merkingarbreyting.
  let sKlasaMinni = new Map();
  // Fluttir hnútar: 394 (og fleiri) færa hnúta sem 153 á — töfluhólfið ._ars-tblscroll, #_ars-pnr-btn, kortatakkann —
  // inn í sín eigin hólf. Þar finnur staðbundni samruninn þá ekki og setti FERSKAN tvíbura á upprunalega staðinn
  // (mælt 24.09: tvær töflur, 100 raðir, 2.687 px hopp eftir fyrsta síusmell). Vísitalan finnur þá hvar sem er í
  // trénu og sameinar þá ÞAR SEM ÞEIR STANDA — 394 heldur sinni uppröðun, 153 sínu innihaldi.
  let sIndex = null, sNotad = null;
  function sByggIndex(root) {
    sIndex = new Map(); sNotad = new Set();
    root.querySelectorAll('*').forEach(function (n) {
      const k = sLykill(n);
      if (!n.id && k.endsWith('|')) return;                 // hvorki id né 153-klasi → ekki lyklanlegt
      if (!sIndex.has(k)) sIndex.set(k, []);
      sIndex.get(k).push(n);
    });
  }
  function sFluttur(k) {
    const l = sIndex && sIndex.get(k); if (!l) return null;
    for (const n of l) { if (n.isConnected && !sNotad.has(n)) return n; }
    return null;
  }
  function sameinaMain(main, html) {
    sHtml = html;
    sKlasaMinni = new Map();   // nýtt HTML → nýtt svar; minnið má ekki lifa milli samruna
    const tpl = document.createElement('template'); tpl.innerHTML = html;
    // 153-umgjörðin er :scope > div[max-width:1720px]; aðrir pappar (394, 311, 383 …) setja systkini við hana beint í main — þau standa.
    const gamla = [...main.children].find(c => c.tagName === 'DIV' && (c.getAttribute('style') || '').indexOf('max-width:1720px') >= 0);
    const nyja = tpl.content.firstElementChild;
    if (!gamla || !nyja) { main.innerHTML = html; return; }
    const sx = window.scrollX, sy = window.scrollY;
    const skrun = [];
    try { main.querySelectorAll('*').forEach(e => { if (e.scrollTop || e.scrollLeft) skrun.push([e, e.scrollTop, e.scrollLeft]); }); } catch (_) {}
    try { sByggIndex(main); sHnut(gamla, nyja, html); } catch (e) { try { console.warn('[153] sameinaMain féll — innerHTML', e); } catch (_) {} main.innerHTML = html; return; }
    skrun.forEach(([e, t, l]) => { if (e.isConnected) { if (e.scrollTop !== t) e.scrollTop = t; if (e.scrollLeft !== l) e.scrollLeft = l; } });
    if (window.scrollY !== sy || window.scrollX !== sx) window.scrollTo(sx, sy);
    // Vaktarar hinna pappanna sáu áður „allt þurrkað“ (childList á main). 394 hunsar breytingar inni í sínum eigin
    // hlutum (og taflan/síurnar sitja þar) og 155 vaktar aðeins bein börn main — hvorugur sá samrunann. Ein saklaus
    // childList-breyting á main sjálfu (athugasemdarhnútur inn og út) vekur þá báða, eins og render gerði áður.
    try { const c = document.createComment('153 render'); main.appendChild(c); c.remove(); } catch (_) {}
  }
  function render() {
    const main = document.getElementById('ars-main');
    // Preserve search-box focus across re-renders: typing in #_ars-search
    // triggers a debounced render that calls main.innerHTML=... which
    // destroys the old input element. Without this, the user loses focus
    // after every keystroke once they pause for >200ms.
    const prevActive = document.activeElement;
    const keepSearchFocus = !!(prevActive && prevActive.id === '_ars-search');
    const selStart = keepSearchFocus ? prevActive.selectionStart : null;
    const selEnd = keepSearchFocus ? prevActive.selectionEnd : null;
    if (!main) return;
    // 23.09.2026 (Agnar: „hindra hopp þegar maður er að ýta á eitthvað eða stimpla inn"): render() skiptir út ÖLLU
    // innihaldi listans. Allt sem hékk í því hvarf — skrunstaðan (líka lárétta skrunið á símanum), fókus í reit sem
    // verið var að skrifa í og textavalið. AÐEINS leitarreiturinn var varinn. Staðan er nú tekin hér og sett aftur
    // strax á eftir innerHTML, í sama tifi, svo skjárinn sjái aldrei millistöðuna.
    const _skrunarar = [];
    try {
      let n = main;
      while (n && n !== document.body) {
        const st = getComputedStyle(n);
        if (/(auto|scroll)/.test(st.overflowY + ' ' + st.overflowX)) _skrunarar.push([n, n.scrollTop, n.scrollLeft]);
        n = n.parentElement;
      }
      const rot = document.scrollingElement || document.documentElement;
      if (rot) _skrunarar.push([rot, rot.scrollTop, rot.scrollLeft]);
    } catch (_) {}
    // Lárétta skrunið í töflunni sjálfri: hnúturinn er endurnýjaður, svo staðan er sett aftur eftir SELECTOR.
    let _tblSkrun = null;
    try { const t = main.querySelector('._ars-tblscroll'); if (t && (t.scrollLeft || t.scrollTop)) _tblSkrun = [t.scrollLeft, t.scrollTop]; } catch (_) {}
    // 23.09.2026 (Agnar: „getur þú eitthvað gert til að stoppa þetta hopp og skopp þegar maður ýtir á eitthvað
    // þarna, meðan það er að reloadast"): skrunstaðan var þegar varin — en hún dugði ekki. `main.innerHTML=…`
    // TÆMIR listann í eitt tif, svo skjalið styttist úr fullri hæð niður í hausinn einan. Vafrinn KLIPPIR þá
    // skrunstöðuna við nýju (styttri) hæðina áður en við náum að setja hana aftur, og eftir teikningu hoppar
    // síðan niður aftur — sami hnykkur báðar leiðir. Hæðin er því LÆST á fyrri hæð yfir skiptin og losuð aftur
    // í næsta tifi (og eftir 380 ms, því 187/267 sprauta inn dálkum eftir á). Ekkert í teikningunni breytist,
    // aðeins það að síðan má ekki skreppa saman á meðan.
    let _haedLas = 0;
    try {
      _haedLas = main.offsetHeight || 0;
      if (_haedLas > 120) {
        main.style.minHeight = _haedLas + 'px';
        const losa = () => { try { if (main.style.minHeight === _haedLas + 'px') main.style.minHeight = ''; } catch (_) {} };
        requestAnimationFrame(() => requestAnimationFrame(losa));
        setTimeout(losa, 380);
      }
    } catch (_) {}
    // Fókus í HVAÐA reit sem er (ferðanóta, mánuður, haki) — ekki bara leitin.
    let _fokus = null;
    try {
      if (prevActive && !keepSearchFocus && main.contains(prevActive) && /^(INPUT|TEXTAREA|SELECT)$/.test(prevActive.tagName)) {
        _fokus = {
          id: prevActive.id || '',
          kl: String(prevActive.className || '').split(' ').filter(Boolean)[0] || '',
          co: prevActive.getAttribute('data-co') || prevActive.getAttribute('data-co-id') || '',
          s: prevActive.selectionStart, e: prevActive.selectionEnd,
        };
      }
    } catch (_) {}
    const all = _cache.list;
    const filtered = filteredSorted();
    // 29.10.2026 (Krókur 77): fyrirtæki sem er ekki í þjónustu eða er falið af síu sást ekki og leitin sagði bara „ekkert". Kassinn
    // (patch 490) segir hvers vegna og gefur hnapp. Hluti af sniðmátinu (ekki sprautað á eftir) svo hann lifir sameiningu DOM í render().
    let nvKassi = '';
    if (window.NyskraningVorn && typeof NyskraningVorn.arsFelaKassi === 'function') {
      try { nvKassi = NyskraningVorn.arsFelaKassi({ query: state.search, visible: filtered, cacheList: _cache.list, all: _cache.allCompanies, state, loading: _loadingAll }); } catch (_) { nvKassi = ''; }
    }
    // 2026-07-06: the app-wide view-mode toggle (Sími / Tafla / Skjár,
    // lives in the Brunastál banner — patch 166) drives this page.
    // 2026-08-26: Sími/app notaði SÖMU skjáborðstöfluna og patch 314 kramdi
    // hana í 390px. 2026-08-29 mældist útkoman af því: taflan 1280px breið í
    // 430px glugga og raðirnar 326px HÁAR af því hver klefi braut sig niður.
    // Agnar bað um frosinn nafndálk + lárétt skrun í staðinn, svo síminn fer nú
    // á 'mrows' (renderMobileRows) sem var til en var ALDREI náð í — 'list' féll
    // í gegn á renderTable.
    // 2026-08-29 (Agnar): Skjár á síma sýndi gömlu renderCards-spjöldin
    // (Fyrirtæki / Á korti afklippt) af því `isPhone` (viewport ≤768)
    // trompaði data-viewmode. Útlitið ræðst af viewmode, EKKI gluggabreidd:
    //   mobile / appmode → renderMobileRows (mrows)
    //   desktop (Skjár) / table (Tafla) → renderTable, jafnvel á 390px —
    //     taflan skrunar lárétt (325). Aldrei isPhone→card.
    // Bílstjóri = patch 317, ósnert.
    try { window.KpiKort && KpiKort.css(); } catch (_) {}
    _ensureArsMobileCss();
    _ensureArsVmCss();
    _ensureArsStrimlarCss();
    const vm = arsViewMode();
    // Útlitið ræðst af viewMode, EKKI gluggabreidd og EKKI appmode.
    // Appmode þvingaði áður alltaf mrows, svo Skjár á raunsíma/í Fjármálum
    // opnaðist aldrei. arsskodun_viewmode (sími/tafla/skjár) gildir fyrst;
    // html[data-viewmode] er varaleið. Aldrei isPhone→card.
    // 25.09.2026 (Agnar, appið í Sími-ham: „Wtf with the bottom part · show everything in there"): Sími-hamurinn sýnir líka
    // FULLU töfluna (renderTable) — 417 gerir töfluhólfið að eina lárétta skrunaranum með pinch-zoom. renderMobileRows stendur
    // óbreytt (317 bílstjóraspjöld o.fl. nota arsPerur), en er ekki lengur sjálfgefið á Ársskoðun.
    const effView = 'list';
    // Stats restricted to companies that ARE in árskoðun (have equipment).
    // The full list still includes everyone — the user wanted the whole
    // fyrirtækjaregistur in one tab, but tiles only count the ones that
    // matter for yearly inspections.
    const today = new Date();
    const curYear = today.getFullYear();
    // 2026-08-11: þegar „fela slepptu" er á taka ÖLL spjöldin, mánaðar-teljararnir
    // og virðis-tölurnar mið af því — annars segði „Eftir 2026" áfram töluna sem
    // innihélt sofandi kúnnana og listinn fyrir neðan sýndi aðra. Feluglerið er
    // hunsað meðan leitað er, alveg eins og í filteredSorted().
    const skipHidden = state.hideSkipped && !state.search.trim();
    const arsAllRaw = all.filter(c => c._ars && c._ars.equipment);
    const arsAll = skipHidden ? arsAllRaw.filter(c => !isSkippedLastYear(c, curYear) || erIVopid(c, curYear)) : arsAllRaw;
    const skippedCount = arsAllRaw.filter(c => isSkippedLastYear(c, curYear)).length;
    // 2026-08-17 (Agnar: „sýndu frekar 303-309 töluna og síðan 245 töluna fyrir
    // neðan"): Búið-spjaldið sýnir nú SÖMU tölu og listinn/sían — fjölda merkta
    // „Skoðað <ár>" (last_year_inspected) — með skjalfestu grunntöluna
    // (v_thjonustu_tolur.buid_2026 = 2026-skýrsla skráð) sem undirlínu. Bilið
    // milli talnanna = skoðaðir staðir sem vantar skráða skýrslu.
    const buidTalin = all.filter(c => isDoneYear(c, curYear)).length;
    const allCount = skipHidden ? all.filter(c => !isSkippedLastYear(c, curYear) || erIVopid(c, curYear)).length : all.length;
    // 2026-09-08: fjöldi í endurheimt — talinn af ÖLLU borðinu, ekki undir síunni,
    // svo flagan segi „svona margir bíða", ekki „svona margir bíða í mars".
    const endurCount = all.filter(c => c._ovisst).length;
    // 08.09.2026 (Agnar: „þegar ég ýti á Eftir takkann þá kemur 157 en rauði kassinn segir
    // 236 … látið stóru kassana sýna hvað þeir eru að telja eða telja rétt"): spjöldin og
    // flögurnar telja nú ÚR SÖMU SÍU (filteredSorted) — mánaðar- og póstnúmera-síur teknar
    // út, feluglerið heldur — svo talan á spjaldinu er nákvæmlega fjöldinn sem smellur á
    // flöguna gefur (yfir allt árið). Undirlínan segir HVAÐ er talið. Rauða spjaldið las
    // áður v_thjonustu_tolur.eftir_2026 (= í ársskoðun − 2026-skýrsla skráð), allt önnur
    // skilgreining en ⏳ Eftir-flagan.
      // Verkstæðis-mengið (476) er forsenda þess að talan hér að neðan sé rétt.
    // Ein fyrirspurn, aðeins meðan hún er ófersk; svarið vekur endurteikningu.
    try { if (window.IVinnslu) IVinnslu.hlada(); } catch (_) {}
  /* 11.12.2026 — Agnar (skjáskot af græna Búið-spjaldinu, „vinnsl" krotað inn): „Teldu í vinnslu
   * status fyrirtækin og bættu þeim við sem búið". Spjöldin Búið/Eftir/Óvíst (og virðið í hetjunni)
   * telja nú félag sem er Í VINNSLU sem búið — sama regla og 🔧 Í vinnslu-flagan (476 IVinnslu.er),
   * aðeins þau sem eru EKKI þegar merkt Skoðað (annars teldust þau tvisvar). Síurnar sjálfar
   * (✅ Búið-flagan, 🗓️ Eftir-flagan, isDoneYear, árs-perurnar) eru ÓBREYTTAR: „X lokið" á spjaldinu
   * = ✅ Búið-flagan, „Y í vinnslu" = opna hluta 🔧-flögunnar. Búið + Eftir + Óvíst = Fjöldi stendur. */
  const _erIVopid = (c) => erIVopid(c, curYear);
  const listByStatus = (v) => {
      const keepS = state.status, keepQ = state.search;
      state.status = v; state.search = '';
      try { return filteredSorted({ ignoreMonths: true, ignorePostnr: true }); }
      catch (_) { return []; }
      finally { state.status = keepS; state.search = keepQ; }
    };
  const countByStatus = (v) => {
      const keepS = state.status, keepQ = state.search;
      state.status = v; state.search = '';
      try { return filteredSorted({ ignoreMonths: true, ignorePostnr: true }).length; }
      catch (_) { return 0; }
      finally { state.status = keepS; state.search = keepQ; }
    };
    // 10.09.2026: ❓ Óvíst og ⚠ Engin tæki fá LÍKA tölu. Óvíst-flagan var eina flagan án
    // tölu og hún geymdi nákvæmlega mismuninn sem lét Búið + Eftir ekki ná borðinu
    // (341 + 297 = 638 af 650). Ótalinn hópur er ósýnilegur hópur.
    const cnt = { all: countByStatus('all'), done: countByStatus('done'), pending: countByStatus('pending'), pending2026: countByStatus('pending2026'),
      suspect: countByStatus('suspect'), entaeki: countByStatus('entaeki'), aeftir: countByStatus('aeftir'),
      // 23.09.2026 (Agnar: „bæta við annarri súlu með þá sem var gleymt í fyrra og
      // síðustu 2025, 2024"): 🟡 Slepptir í fyrra var SÍÐASTA flagan án tölu — sama
      // rökvilla og lagfærð var 10.09: ótalinn hópur er ósýnilegur hópur. Talan er
      // AÐEINS BIRT; countByStatus keyrir sömu síu og flaggan sjálf, engin rök breytast.
      skipped2025: countByStatus('skipped2025'),
      /* 21.10.2026 — Agnar bað um töluna („can you put the number of how many is
       * in vinnsla í ársskoðun"), og hún vantaði: 🔧 Í vinnslu var eina flagan í
       * aðalröðinni án tölu meðan Búið/Eftir/Á eftir áætlun báru sína.
       * Sama rökvilla og skráð er hér fyrir ofan frá 23.09: ótalinn hópur er
       * ósýnilegur hópur. countByStatus keyrir SÖMU síu og flagan sjálf, svo
       * talan og listinn geta ekki sagt sitt hvað. */
      ivinnslu: countByStatus('ivinnslu') };
    // 11.12.2026: borð-tölurnar fyrir „af N á borðinu" á Búið/Eftir — sama regla og spjöldin (_erIVopid).
    const ivOpidBord = listByStatus('ivinnslu').filter(_erIVopid).length;
    const buidMedIVBord = cnt.done + ivOpidBord;
    // 24.12.2026 (netvörður): SAMA regla og rauða spjaldið (sy.pending2026), ekki flagan 'pending2026' — hún telur aðeins félög sem eiga
    // mánuðinn kominn, svo í janúar hefði borðið sagt 50 eftir í stað 600 við hlið króna alls ársins. Í desember er talan sú sama (72, mælt).
    const eftirAnIVBord = listByStatus('all').filter(c => !isDoneYear(c, curYear) && !_erOvist(c, curYear) && !_erIVopid(c)).length;
    /* 21.10.2026 — MÆLT: flagan sagði 31 og ÞjónustuVerkstæðið 32 á sama
     * augnabliki, og reglan var þó sú SAMA á báðum stöðum (476). Munurinn var
     * eitt falið félag: Rentur Fagraberg 18. Faldir (🕶) hverfa úr öllum sýnum
     * Ársskoðunar nema sinni eigin — það er viljandi og á að standa.
     *
     * En ósýnilegur munur er nákvæmlega það sem lét Agnar hætta að treysta
     * tölunum. Því er hann TALINN og sagður í titli flögunnar. Tvær tölur sem
     * skýra hvor aðra eru ekki ósamræmi; tvær tölur án skýringar eru það.
     */
    const ivinnsluFalid = (() => {
      try {
        if (!(window.IVinnslu && IVinnslu.er)) return 0;
        return (_cache.list || []).filter(c => c && c._ovisst && IVinnslu.er(c.id)).length;
      } catch (_) { return 0; }
    })();
    // 23.09.2026: hvað hreina bakstaðan SKILUR EFTIR — talan á „sýna líka"-rofanum,
    // svo undanskildi hópurinn sé sýnilegur en ekki talinn með. Sama regla og sían.
    const skipUndan = (() => {
      let virk = 0, afskr = 0;
      (all || []).forEach(c => {
        const a = c._ars || {};
        const last = +a.last_year_inspected || 0;
        if (!(last > 0 && last < curYear - 1)) return;
        if (a.ekki_sleppt) virk++;
        else if (erAfskrad(c)) afskr++;
      });
      return { virk, afskr, alls: virk + afskr };
    })();
    // 2026-09-08 (Agnar: „geturðu gert þessa grænu og rauðu samantektartakka bara
    // sýna það sem þeir eru að telja í töflunni fyrir neðan … eða sýna nánari
    // upplýsingar"): spjöldin töldu ALLTAF allt borðið, líka þegar taflan var síuð
    // niður í einn mánuð eða eitt póstnúmer — þá sagði spjaldið 337 yfir töflu með
    // sjö röðum. Nú telja þau RAÐIRNAR SEM SJÁST, og undirlínan heldur borð-tölunni
    // svo yfirsýnin tapist ekki. Sé engin sía virk eru tölurnar þær sömu.
    const _curMon = today.getMonth() + 1;   // curMonth er lokal í filteredSorted
    const sy = {
      all: filtered.length,
      // 11.12.2026: done = lokið (✅ Búið-flagan) + í vinnslu (opið, sjá _erIVopid). Eftir/Óvíst án þeirra.
      lokid: filtered.filter(c => isDoneYear(c, curYear)).length,
      iv: filtered.filter(_erIVopid).length,
      done: filtered.filter(c => isDoneYear(c, curYear) || _erIVopid(c)).length,
      pending2026: filtered.filter(c => !isDoneYear(c, curYear) && !_erOvist(c, curYear) && !_erIVopid(c)).length,
      // 10.09.2026 (Agnar: „dettur alltaf aftur í rugl"): ÞRIÐJI hópurinn. Búið + Eftir
      // ná ekki borðinu því pending2026 sigtar ❓ Óvíst burt — 12 félög sem voru hvorki
      // talin né sýnd neins staðar. Talan er hér svo reikningsdæmið gangi upp á skjánum.
      ovist: filtered.filter(c => !isDoneYear(c, curYear) && _erOvist(c, curYear) && !_erIVopid(c)).length,
      // 2026-09-08 (Agnar: „sýna líka fjöldann sem er svona kominn á tíma… eins og
      // núna í sept er um 110 eftir"): ⏳ Eftir-flagan telur LÍKA þá sem var sleppt
      // í fyrra, óháð mánuði — þess vegna bar hún 178 þótt aðeins 116 væru með
      // liðinn mánuð. Hér er talan hrein: óbúið OG skoðunarmánuðurinn kominn.
      aTima: filtered.filter(c => {
        if (isDoneYear(c, curYear)) return false;
        if (_erIVopid(c)) return false;
        if (+(c._ars.field_inspected_year || 0) === curYear) return false;
        const m = +c._ars.inspect_month || 0;
        return m > 0 && m <= _curMon;
      }).length,
      // Óbúið og ENGINN skráður mánuður — þau geta hvorki verið komin á tíma né
      // bíða seinni hluta árs; þau eru einfaldlega óskipulögð.
      anManadar: filtered.filter(c => {
        if (isDoneYear(c, curYear)) return false;
        if (_erIVopid(c)) return false;
        if (_erOvist(c, curYear)) return false;
        return !(+c._ars.inspect_month > 0);
      }).length,
    };
    const MAN_IS = ['janúar','febrúar','mars','apríl','maí','júní','júlí','ágúst','september','október','nóvember','desember'];
    // Er einhver sía virk? (staða, mánuður, póstnúmer eða leit)
    const siaVirk = state.status !== 'all' || !!(state.months && state.months.length)
      || (state.postnr !== null) || !!state.search.trim();
    const afBordi = (n) => siaVirk ? ` · af ${n} á borðinu` : '';
    const misrCount = all.filter(c => c._ars && (c._ars._misraemi || c._ars._blobMisraemi)).length;
    // Endurheimtu-kandídatar (ósk Agnars 08.09.2026): „síðasta skoðun 2023" — þeir
    // sem eru líklega hættir. Talið á öllu borðinu, þeir sem eru ÞEGAR í endurheimt
    // ekki taldir með svo talan sé „svona mörgum má bæta við".
    const endurKandidatar = all.filter(c => {
      if (c._ovisst) return false;
      const ly = +((c._ars || {}).last_year_inspected) || 0;
      return ly > 0 && ly <= curYear - 3;
    });
    const monthCounts = Array(13).fill(0);
    // index 0 = fjöldi án skráðs mánaðar („Án mánaðar"-chippurinn)
    // 2026-09-08 (Agnar: „án mánaðar þar stendur 38 en er í raun 95"): teljarinn las
    // ÁÐUR úr `arsAll` = aðeins þá sem eiga skráðan tækjabúnað (`_ars.equipment`).
    // Sjálf SÍAN (filteredSorted) keyrir hins vegar á ALLA í þjónustu, líka þá sem
    // eiga engin tæki skráð enn — svo flagan sagði 38 en smellurinn skilaði 95 röðum.
    // Talan er nú fengin úr NÁKVÆMLEGA sama úrvali og smellurinn gefur: allar hinar
    // síurnar (staða, póstnúmer, fela slepptu, leit) gilda, aðeins mánaðar-sían sjálf
    // er tekin út. Sama regla og „📍 Númer"-teljararnir nota (pnrPool).
    const moPool = filteredSorted({ ignoreMonths: true });
    moPool.forEach(c => { const m = +((c._ars || {}).inspect_month) || 0; if (m >= 1 && m <= 12) monthCounts[m]++; else monthCounts[0]++; });

    // Póstnúmerin í gögnunum + fjöldi á hvert (fyrir „📍 Númer"-gluggann).
    // Bæjarnafnið er lesið úr heimilisföngunum sjálfum (algengasti textinn
    // aftan við númerið) — ekkert hardkóðað póstnúmerakort að viðhalda.
    // Talan við hvert númer er fjöldinn undir NÚVERANDI stöðu/mánaðar-síu (án
    // póstnúmera-síunnar sjálfrar) — þannig segir hún „svona margar raðir fæ ég
    // ef ég vel þetta númer". Listi númeranna kemur samt úr öllum gögnunum svo
    // hann hoppi ekki til þegar stöðusíu er breytt.
    const pnrPool = filteredSorted({ ignorePostnr: true });
    const pnrCounts = new Map();   // '101' -> fjöldi ('' = án skráðs númers)
    const pnrTowns = new Map();    // '101' -> { 'Reykjavík': n, … }
    pnrPool.forEach(c => {
      const p = pnrOf(c);
      pnrCounts.set(p, (pnrCounts.get(p) || 0) + 1);
    });
    all.forEach(c => {
      const p = pnrOf(c);
      if (!pnrCounts.has(p)) pnrCounts.set(p, 0);
      if (!p) return;
      const m = String(c.heimilisfang || '').match(new RegExp('(?:^|[\\s,])' + p + '\\s+([^\\d,]+?)\\s*$'));
      if (m && m[1].trim()) {
        const tm = pnrTowns.get(p) || {};
        const t = m[1].trim();
        tm[t] = (tm[t] || 0) + 1;
        pnrTowns.set(p, tm);
      }
    });
    const pnrCodes = [...pnrCounts.keys()].filter(p => p !== '')
      .sort((a, b) => (parseInt(a, 10) || 9999) - (parseInt(b, 10) || 9999));
    // Allir mögulegu lyklarnir — notað þegar „tekið er af" úr fullu vali.
    const pnrAllKeys = pnrCodes.concat(pnrCounts.has('') ? [''] : []);
    const pnrTownOf = p => {
      const tm = pnrTowns.get(p);
      if (!tm) return '';
      return Object.entries(tm).sort((a, b) => b[1] - a[1])[0][0];
    };
    const pnrChecked = p => state.postnr === null || state.postnr.includes(p);
    const pnrActive = state.postnr !== null;
    // (22.11.2026: `doneThisYear` var dauður kóði sem las `last_year_inspected` beint — eina leifin af
    //  gömlu búið-reglunni á síðunni. Fjarlægt svo enginn taki hana upp aftur; notaðu `isDoneYear`.)
    // Talnakortin þrjú: AÐEINS viewið v_thjonustu_tolur (sjá athugasemd í
    // _loadAllInner) — engir staðbundnir útreikningar mega birtast þar.
    const T = _cache.tolur || {};
    const tv = k => (T[k] == null ? '—' : T[k]);
    const totalEstimate = arsAll.reduce((s, c) => s + virdiOf(c), 0);
    // Hve stór hluti tölunnar er RAUN (úr reiknivélinni) og hve stór áætlun —
    // svo kassinn geti sagt það hreint út í stað þess að láta líta út fyrir að
    // allt sé reiknað.
    const raunFjoldi = arsAll.filter(erRaun).length;
    // 22.11.2026: hvaðan raun-talan kemur — kláruð úttekt (salan) eða opin heimsókn (reiknivélin).
    const raunSala = arsAll.filter(c => c._raunHeim === 'sala').length;
    const raunFerd = arsAll.filter(c => c._raunHeim === 'ferd').length;
    const raunStolpi = arsAll.filter(c => c._raunHeim === 'stolpi').length;
    const raunStolpiKr = arsAll.reduce((s, c) => s + (c._raunHeim === 'stolpi' ? (+c._raun || 0) : 0), 0);
    const raunKr = arsAll.reduce((s, c) => s + (erRaun(c) ? virdiOf(c) : 0), 0);
    const bunirStadir = arsAll.filter(c => isDoneYear(c, curYear));
    const bunirAnRaunL = bunirStadir.filter(c => !erRaun(c));
    const bunirAnRaun = bunirAnRaunL.length;
    // 22.11.2026 (Agnar: „Erum við bara búnir með 294 úttektir í ár?"): textinn sagði ÁÐUR að staðir án
    // raun-tölu væru „m.a. skoðanir fyrri eiganda jan.–apr." — ÓMÆLD fullyrðing og hún stóðst ekki. Mælt:
    // af 179 slíkum eiga 164 úttektarskýrslu ársins, en 162 þeirra bera ENGA dagsetningu (hvorki doc_date
    // né skodun_ar_man), svo kerfið getur ekki sagt hvenær verkið var unnið né hver rukkaði. Textinn segir
    // nú það sem er mælt og ekkert umfram það.
    const bunirAnRaunMedSkyrslu = bunirAnRaunL
      .filter(c => ((c._ars || {})._docYears || []).map(Number).includes(curYear)).length;
    // 11.12.2026: „búið"-hluti virðisins telur í vinnslu með (sama regla og spjöldin, _erIVopid).
    // bunirStadir/bunirAnRaun hér að ofan standa óbreytt — þau lýsa merktum Skoðað-stöðum án sölu.
    const estDoneThisYear = bunirStadir.reduce((s, c) => s + virdiOf(c), 0)
      + arsAll.filter(_erIVopid).reduce((s, c) => s + virdiOf(c), 0);
    // 21.11.2026 — Yfirsýnarröndin efst á Þjónustuborði Agnars og Annþórs (523) sýnir virði ársþjónustunnar. EIN
    // skilgreining: sömu tölur og síðan sýnir — virðið úr hetjunni (arsAll) og staðafjöldinn úr spjöldunum Búið/Eftir
    // (sy: 459 búið + 162 eftir, 91 komin á tíma 21.11). Geymt AÐEINS þegar engin sía né leit er virk (siaVirk), því þá
    // eru spjöldin allt borðið (rýni 21.11: annars flakkaði geymda talan við hverja leit/síu). „Fela slepptu" er skráð
    // með. 523 geymir aðeins þegar tölurnar breytast.
    // 25.11.2026 (Agnar: „vill að þetta sé allt hárréttar tölur þarna og alltaf syncanlegar"): staðafjöldinn kemur úr cnt —
    // tölum ALLS BORÐSINS, sömu og flögurnar Búið/Eftir/Á eftir áætlun (countByStatus hunsar mánuð, póstnúmer og leit) — í stað
    // sy (síuðu raðanna). Þá má vista þótt sía sé virk: áður læsti siaVirk vistunina og röndin stóð á 24.11 (474 / „79 á eftir
    // áætlun") meðan Ársskoðun sýndi 475 / 59, af því síur eru samstilltar milli véla. Aðeins LEIT stöðvar enn vistun, því leit
    // breytir arsAll (feluglerið er hunsað meðan leitað er) og þar með virðinu. „aeftir" = 🔴-flagan (mánuðurinn liðinn, óbúið,
    // ekki hafið); „komin" (sy.aTima, ⏳ komin á tíma) hét ranglega „á eftir áætlun" á röndinni og fer því ekki lengur.
    try {
      if (window.YfirsynRond && YfirsynRond.geymaArs && !state.search.trim()) {
        YfirsynRond.geymaArs({
          fela_slepptu: !!state.hideSkipped,
          ar: curYear, total: Math.round(totalEstimate), buid: Math.round(estDoneThisYear),
          buidStadir: buidMedIVBord, eftirStadir: eftirAnIVBord, stadir: buidMedIVBord + eftirAnIVBord,
          aeftir: cnt.aeftir,
          raun: raunFjoldi,
        });
      }
    } catch (_) {}

    // 2026-05-17 (Luna): per-month / per-filter revenue summary shown below
    // the list. Lets the user see "if I do all of May's inspections, that's X kr".
    // 2026-09-08 (Agnar: „af hverju eru svona margar mismunandi tölur"): þetta
    // taldi AÐEINS félög með skráðan búnað meðan listinn fyrir ofan telur allar
    // raðir — svo fóturinn sagði 170 þar sem hausinn sagði 178, og 292 þar sem
    // hausinn sagði 301. Sama skekkja og var í mánaðar-flögunum fyrr í dag.
    // Samantektin á að lýsa ÞVÍ SEM SÉST; hún telur því sömu raðir og listinn.
    const filteredAars = filtered;
    const filteredTotal = filteredAars.reduce((s, c) => s + virdiOf(c), 0);
    // 22.11.2026 (Agnar: „leggjast saman fyrir mánuðinn og síðan árið"): samantektin notar NÚNA sömu
    // búið-reglu og hetjan (isDoneYear — fact-check og klarad-par trompa staðnað blobb). Áður las hún
    // `last_year_inspected` beint, svo mánaðar-samantektin gat sagt annað en spjöldin fyrir ofan hana.
    const filteredDone = filteredAars
      .filter(c => isDoneYear(c, curYear))
      .reduce((s, c) => s + virdiOf(c), 0);
    // 27.12.2026 (Agnar, skjáskot með hring um töluna): „Þar af búið" er raunreiknað + áætlun þeirra staða sem eru búnir en
    // bera engan úttektarreikning. Skiptingin stendur nú undir tölunni svo hún stangist ekki á við „raunreiknað" í textanum.
    const filteredDoneRaun = filteredAars
      .filter(c => isDoneYear(c, curYear) && erRaun(c))
      .reduce((s, c) => s + virdiOf(c), 0);
    const filteredDoneAaetl = Math.max(0, filteredDone - filteredDoneRaun);
    const filteredRemain = Math.max(0, filteredTotal - filteredDone);
    const filteredRaunN = filteredAars.filter(erRaun).length;
    const filteredStolpiL = filteredAars.filter(c => c._raunHeim === 'stolpi' && ((c._ars || {})._docYears || []).map(Number).includes(curYear));
    const filteredRaunKr = filteredAars.reduce((s, c) => s + (erRaun(c) ? virdiOf(c) : 0), 0);
    // 22.11.2026 (Agnar: „Ætti að vera jafnt fjölda skoðaðra eigna. Ekki kennitalna"):
    // viðmiðið er EIGNIN sem var skoðuð, ekki greiðandinn og ekki borðið. Skoðuð eign = á úttektarskýrslu
    // ársins (`_docYears`), sama heimild og „búið"-staðan byggir á. Salan hangir þegar á eigninni
    // (`solur.customer_id` → `fyrirtaeki.id`): mælt 22.11 voru 283 úttektarsölur á 268 EIGNUM en aðeins
    // 255 kennitölum, svo einingin er rétt — það sem vantar er bil milli skoðaðra eigna og þeirra sem
    // bera reikning, og það bil á að SJÁST í stað þess að liggja í mismun tveggja talna.
    const skodudIAr = c => ((c._ars || {})._docYears || []).map(Number).includes(curYear);
    const filteredSkodud = filteredAars.filter(skodudIAr).length;
    const filteredRaunAfSkodudum = filteredAars.filter(c => skodudIAr(c) && erRaun(c)).length;
    const filteredDonePct = filteredTotal > 0 ? Math.round(filteredDone / filteredTotal * 100) : 0;
    const filterLabel = (state.months && state.months.length)
      ? monthFilterLabel(curYear)
      : (state.status === 'done'    ? `Búið ${curYear} (allir mánuðir)`
       : state.status === 'pending' ? `Á eftir + sleppt (allir mánuðir)`
       : state.status === 'pending2026' ? `Eftir ${curYear} — allt óbúið (allir mánuðir)`
       : state.status === 'aeftir'  ? `Á eftir áætlun — skoðunarmánuður liðinn, óbúið og ekki hafið`
       : state.status === 'suspect' ? `Óvíst — líklega óvart í þjónustu (engin saga, enginn mánuður, engin tæki)`
       : state.status === 'entaeki' ? `Engin tæki skráð — 0 tæki á prófílnum (systurstaðir og brunakerfi merkt sér)`
       : state.status === 'misraemi' ? `Stemmir ekki — prófíll ≠ skýrsla/reikningur (SLT/BSL/RS)`
       : state.status === 'ivinnslu'? `Í vinnslu`
       : state.status === 'akstur'  ? `Aksturslisti`
       : state.status === 'never'   ? `Aldrei skoðað`
       : `Allir mánuðir ${curYear}`);
    // 2026-07-28: meðan leitað er gilda ENGAR síur (sjá filteredSorted), svo
    // merkimiðinn má ekki halda áfram að segja „Jún 2026" — það var einmitt það
    // sem lét leitina líta út fyrir að vera biluð.
    const searching = !!state.search.trim();
    const effFilterLabel = searching
      ? `Leit: „${esc(state.search.trim())}" — allir mánuðir og allar stöður`
      : filterLabel + (pnrActive ? ' · ' + postnrFilterLabel() : '');

    sameinaMain(main, `
      <div style="max-width:1720px;margin:0 auto;padding:10px 18px 60px">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:14px;margin-bottom:14px">
          <div style="display:flex;align-items:center;gap:11px;min-width:0">
            <div style="width:38px;height:38px;border-radius:10px;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:18px;background:linear-gradient(180deg,#4a4e57,#2b2e34);box-shadow:inset 0 1.5px 0 rgba(255,255,255,.18),inset 0 -3px 6px rgba(0,0,0,.4)">🏢</div>
            <div style="min-width:0">
              <h1 style="margin:0;font-size:20px;font-weight:700;color:#fff;letter-spacing:-.01em;line-height:1.15">Fyrirtæki í Þjónustu</h1>
              <div class="_ars-sub" style="font-size:12px;color:rgba(255,255,255,.6);margin-top:1px">${cnt.all} fyrirtæki á borðinu · ${arsAll.length} með skráð tæki${skipHidden ? ` · <span class="_ars-goskip" title="Opna listann yfir slepptu — þar má virkja einstaka aftur með ↩" style="color:#fcd34d;cursor:pointer;text-decoration:underline dotted">🟡 ${skippedCount} slepptir faldir</span>` : ''}${(state.status === 'skipped2025' && (skipUndan.alls || state.skipRaw)) ? ` · <span class="_ars-skipraw" title="${state.skipRaw
                ? 'Fela þá aftur — listinn sýnir þá bara það sem raunverulega er eftir að fara í'
                : 'Sýna líka' + (skipUndan.virk ? ' ' + skipUndan.virk + ' sem þú virkjaðir aftur' : '') + (skipUndan.afskr ? (skipUndan.virk ? ' og ' : ' ') + skipUndan.afskr + ' afskráð félög' : '') + ' — þau eru EKKI talin með í bakstöðunni'}" style="color:#fcd34d;cursor:pointer;text-decoration:underline dotted">${state.skipRaw
                ? '↩ fela ' + skipUndan.alls + ' undanskilda aftur'
                : '↩ sýna líka ' + skipUndan.alls + ' undanskilda'}</span>` : ''}</div>
            </div>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            <button id="_ars-new" type="button" style="padding:7px 14px;background:#dc2626;color:#fff;border:none;border-radius:8px;cursor:pointer;font:inherit;font-size:12px;font-weight:700">+ Nýtt fyrirtæki</button>
            <div style="display:flex;border:1px solid var(--brd2);border-radius:8px;overflow:hidden;background:var(--surface)">
              <button data-view-mode="card" class="_ars-vm" style="padding:7px 14px;border:none;background:${state.view==='card'?'var(--brand)':'var(--surface)'};color:${state.view==='card'?'#fff':'var(--ink2)'};cursor:pointer;font:inherit;font-size:12px;font-weight:600">🟦 Kort</button>
              <button data-view-mode="list" class="_ars-vm" style="padding:7px 14px;border:none;background:${state.view==='list'?'var(--brand)':'var(--surface)'};color:${state.view==='list'?'#fff':'var(--ink2)'};cursor:pointer;font:inherit;font-size:12px;font-weight:600;border-left:1px solid var(--brd2)">📋 Listi</button>
            </div>
            <select id="_ars-sort" aria-label="Raða eftir" title="Raða eftir" style="padding:7px 10px;border:1px solid var(--brd2);border-radius:8px;background:var(--surface);font:inherit;font-size:12px;color:var(--ink1);cursor:pointer">
              <option value="alpha" ${state.sort==='alpha'?'selected':''}>↕️ Stafrófsröð</option>
              <option value="postnumer" ${state.sort==='postnumer'?'selected':''}>📍 Póstnúmer</option>
              <option value="month" ${state.sort==='month'?'selected':''}>📅 Eftir skoðunarmánuði (næst fyrst)</option>
              <option value="oldest" ${state.sort==='oldest'?'selected':''}>⏳ Þeir elstu fyrst (lengst síðan skoðað)</option>
              <option value="poststada" ${state.sort==='poststada'?'selected':''}>🚦 Póst-staða (beiðni → ósvarað → saga)</option>
              <option value="postavail" ${state.sort==='postavail'?'selected':''}>📧 Póstsaga til (fyrst)</option>
            </select>
            <span id="_ars-print-wrap" style="position:relative;display:inline-flex;align-items:stretch">
              <button id="_ars-print" type="button" title="Prenta listann eins og hann er síaður núna" style="padding:7px 12px;border:1px solid var(--brd2);border-radius:8px 0 0 8px;background:var(--surface);font:inherit;font-size:12px;font-weight:600;color:var(--ink1);cursor:pointer">🖨 Prenta lista</button>
              <button id="_ars-print-caret" type="button" aria-haspopup="true" aria-expanded="false" title="Prenta aksturslista (per bílstjóra) í póstnúmeraröð" style="padding:7px 9px;border:1px solid var(--brd2);border-left:none;border-radius:0 8px 8px 0;background:var(--surface);font:inherit;font-size:11px;font-weight:700;color:var(--ink2);cursor:pointer;display:inline-flex;align-items:center;gap:2px">🚗<span style="font-size:9px">▾</span></button>
              <div id="_ars-print-menu" role="menu" style="display:none;position:absolute;top:calc(100% + 5px);right:0;z-index:60;min-width:236px;background:var(--surface);border:1px solid var(--brd2);border-radius:10px;box-shadow:0 10px 28px rgba(0,0,0,.20);padding:5px">
                <div style="font-size:10px;font-weight:800;color:var(--ink3);text-transform:uppercase;letter-spacing:.05em;padding:6px 9px 4px">Prenta aksturslista · póstnúmeraröð</div>
                <button data-ak="1" class="_ars-pak" type="button" style="display:block;width:100%;text-align:left;padding:8px 10px;border:none;background:none;border-radius:7px;font:inherit;font-size:12.5px;font-weight:600;color:var(--ink1);cursor:pointer">🚗 Aksturslisti 1</button>
                <button data-ak="2" class="_ars-pak" type="button" style="display:block;width:100%;text-align:left;padding:8px 10px;border:none;background:none;border-radius:7px;font:inherit;font-size:12.5px;font-weight:600;color:var(--ink1);cursor:pointer">🚗 Aksturslisti 2</button>
                <button data-ak="3" class="_ars-pak" type="button" style="display:block;width:100%;text-align:left;padding:8px 10px;border:none;background:none;border-radius:7px;font:inherit;font-size:12.5px;font-weight:600;color:var(--ink1);cursor:pointer">🚗 Aksturslisti 3</button>
                <button data-ak="0" class="_ars-pak" type="button" style="display:block;width:100%;text-align:left;padding:8px 10px;border:none;background:none;border-radius:7px;font:inherit;font-size:12px;font-weight:600;color:var(--ink2);cursor:pointer;border-top:1px solid var(--brd);margin-top:3px">🚗 Allir listar saman</button>
              </div>
            </span>
            <button id="_ars-ovr" type="button" aria-pressed="${overrideOn()}" title="" style="padding:6px 8px;border:none;border-radius:8px;background:${overrideOn() ? 'rgba(245,158,11,.18)' : 'transparent'};font:inherit;font-size:13px;cursor:pointer;opacity:${overrideOn() ? '1' : '.35'};min-width:36px;min-height:36px">⚡</button>
          </div>
        </div>

        <div class="_ars-statgrid" style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:14px">
          <div class="_kpi _kpi--hlut" title="Þrír hópar, ekki tveir: Búið + Eftir + Óvíst = allt borðið. ❓ Óvíst er sigtað út úr „Eftir ${curYear}“ (engin saga, enginn mánuður, engin tæki) — þess vegna nægðu Búið og Eftir aldrei til að ná tölunni.">
            <div class="_kpi-h">Fjöldi</div>
            <div class="_kpi-n">${sy.all}</div>
            <div class="_kpi-s">${siaVirk ? 'raðir í töflunni' : '= Allt-flagan'}${afBordi(cnt.all)}</div>
            <div class="_kpi-s" style="margin-top:1px;font-variant-numeric:tabular-nums">✅ ${sy.done} + 🗓️ ${sy.pending2026}${sy.ovist ? ` + ❓ ${sy.ovist}` : ''} = ${sy.done + sy.pending2026 + sy.ovist}</div>
          </div>
          <div class="_kpi _kpi--graent" title="Stóra talan = lokið (merkt Skoðað ${curYear}, sama tala og ✅ Búið-flagan) + í vinnslu (úttekt hafin, drög vistuð eða tæki á verkstæði — opni hluti 🔧-flögunnar). Skýrslutalan = ${curYear}-skýrsla skráð í skjalagrunninn.">
            <div class="_kpi-h">Búið ${curYear}</div>
            <div class="_kpi-n">${sy.done}</div>
            <div class="_kpi-s">${siaVirk ? 'búið í töflunni' : `lokið + í vinnslu · ${tv('buid_2026')} með ${curYear}-skýrslu skjalfesta`}${afBordi(buidMedIVBord)}</div>
            <div class="_kpi-s _kpi-iv">${sy.lokid} lokið · ${sy.iv} í vinnslu</div>
          </div>
          <div class="_kpi _kpi--rautt">
            <div class="_kpi-h">Eftir ${curYear}</div>
            <div class="_kpi-n">${sy.pending2026}</div>
            <div class="_kpi-s" title="⏳ Komið á tíma = óbúið og skoðunarmánuðurinn er kominn eða liðinn (t.o.m. ${MAN_IS[_curMon - 1]}). Án mánaðar = óbúið en enginn mánuður skráður. Það sem eftir stendur bíður seinni hluta ársins.">⏳ ${sy.aTima} komin á tíma${sy.anManadar ? ` · ${sy.anManadar} án mánaðar` : ''}${afBordi(eftirAnIVBord)}</div>
          </div>
          <!-- 24.12.2026: krónurnar hér eru allt árið, svo staðafjöldinn sem 394 og 414 setja við þær er líka allt
               borðið (sömu tölur og yfirsyn_ars) en ekki ._kpi-n spjaldanna, sem fylgir mánaðar- og póstnúmerasíunni. -->
          <div class="bstal-hero" data-buid-stadir="${buidMedIVBord}" data-eftir-stadir="${eftirAnIVBord}" style="background:var(--thm-sumh);color:#fff;border:1px solid var(--brand);border-radius:10px;padding:11px 13px">
            <!-- 2026-09-08 (Agnar): talan er nú í ÞÚSUNDUM og byggir á RAUN-tölum
                 reiknivélarinnar þar sem þær eru til (inspection_trips.computed.total,
                 sama tala og stendur neðst á úttektinni), annars á áætluninni.
                 ↻ sækir raun-tölurnar upp á nýtt — VILJANDI handvirkt, ekki við
                 hverja opnun síðunnar. -->
            <div style="display:flex;align-items:center;gap:6px">
              <div style="font-size:10px;font-weight:700;color:var(--brd2);text-transform:uppercase;letter-spacing:.05em;flex:1">≈ Virði ársþjónustu ${curYear}</div>
              <button id="_ars-virdi-refresh" type="button" title="Endurreikna út frá reiknivélinni inni í fyrirtækjunum (úttektarskýrslu/reikningi). Keyrist AÐEINS þegar ýtt er á hana." style="border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.12);color:#fff;border-radius:7px;width:24px;height:24px;line-height:1;cursor:pointer;font-size:13px;padding:0;flex:0 0 auto">↻</button>
            </div>
            <div style="font-size:22px;font-weight:800;color:#fff;line-height:1.1;margin-top:2px;font-variant-numeric:tabular-nums">${fmtKrShort(totalEstimate)}</div>
            <div style="font-size:10.5px;color:#86efac">þar af ${fmtKrShort(estDoneThisYear)} búið${raunFjoldi ? ` · <span title="Raunreiknuð = staðir sem bera töluna úr reitnum SAMTALS M. VSK neðst á úttektinni sjálfri: ${raunSala} úr sölunni sem varð til þegar heimsóknin var kláruð, ${raunFerd} úr reiknivélinni í opinni heimsókn${raunStolpi ? `, ${raunStolpi} rukkaðir af Stólpa (fyrri eiganda) fyrir yfirtökuna — staðfestur reikningur paraður við eignina` : ''}. Samtals ${fmtKr(raunKr)} raunreiknað, M. VSK (Tekju-flísarnar telja án vsk — tölurnar eiga ekki að stemma). Talan er öll úttekt ársins á staðnum, kreditnótur frádregnar; eigi staðurinn tvo úttektarreikninga á árinu telst árstalan hans öll á skoðunarmánuðinn sem er skráður á hann. Fullkreditfærður staður ber 0 — ekkert var rukkað. Hinir bera áætlun (Σ tæki × verð + skýrslugerð + einn akstur)${bunirAnRaun ? ` — þar af ${bunirAnRaun} merktir búnir ${curYear} sem eiga ENGA sölu merkta „úttekt“ hjá okkur, og ${bunirAnRaunMedSkyrslu} af þeim eiga samt úttektarskýrslu ársins. Kerfið veit ekki hver rukkaði þá: skýrslurnar eru nær allar ódagsettar, svo hvorki fyrri eigandi né við verðum staðfest. Þetta er óuppgerður hópur, ekki tala sem vantar` : ''}.${(_cache.salaUtan && _cache.salaUtan.n) ? ` ⚠ ${_cache.salaUtan.n} úttektarsölur ársins (${fmtKr(_cache.salaUtan.kr)}) hanga ekki á stað og eru hvergi taldar hér.` : ''}" style="border-bottom:1px dotted #86efac;cursor:help">${raunFjoldi} raunreiknuð</span>` : ''}<span class="_ars-stolpi" data-n="${raunStolpi}" data-kr="${Math.round(raunStolpiKr)}" hidden></span></div>
          </div>
        </div>

        <!-- Filter strip -->
        <div class="_ars-filterstrip" style="display:flex;gap:7px;align-items:center;flex-wrap:wrap;margin-bottom:8px">
          <input id="_ars-search" type="search" placeholder="🔎 Leita…" value="${esc(state.search)}" style="flex:1;min-width:120px;max-width:190px;padding:8px 11px;border:1px solid var(--brd2);border-radius:8px;font:inherit;font-size:13px;background:var(--surface);color:var(--ink1);outline:none"/>
          ${searching ? `<span id="_ars-searchall" title="Meðan leitað er gilda hvorki mánaðar- né stöðusía — leitin fer yfir alla viðskiptavini" style="display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border-radius:8px;background:#1d4ed8;color:#fff;font-size:11.5px;font-weight:700;white-space:nowrap">🔎 Leit yfir allt<span id="_ars-clearsearch" title="Hreinsa leit og setja síur aftur á" style="cursor:pointer;opacity:.85;font-weight:800">✕</span></span>` : ''}
          <div class="_ars-statusrow" style="display:flex;gap:5px;border:1px solid var(--brd2);border-radius:8px;overflow:hidden;background:var(--surface)">
            ${[
              { v: 'all', label: 'Allt' },
              { v: 'done', label: '✅ Búið ' + curYear + ' ' + cnt.done },
              { v: 'pending', label: '⏳ Eftir ' + cnt.pending },
              { v: 'pending2026', label: '🗓️ Eftir ' + curYear + ' ' + cnt.pending2026 },
              { v: 'aeftir', label: '🔴 Á eftir áætlun ' + cnt.aeftir },
              { v: 'skipped2025', label: '🟡 Slepptir í fyrra' + (cnt.skipped2025 ? ' ' + cnt.skipped2025 : '') },
              { v: 'priority', label: '❗ Forgangur' },
              { v: 'suspect', label: '❓ Óvíst' + (cnt.suspect ? ' ' + cnt.suspect : '') },
              // 10.09.2026 (Agnar: „félag án tækja á ekki að HVERFA"): allir sem sýna 0 tæki.
              // Listinn greinir systurstaði og brunakerfis-kúnna frá þeim sem raunverulega
              // vantar tækjaskrá (sjá suspectVerdict) — munurinn á að sjást, ekki spyrjast.
              { v: 'entaeki', label: '⚠ Engin tæki' + (cnt.entaeki ? ' ' + cnt.entaeki : '') },
              // 08.09.2026: eftirlitið — prófíll ≠ skýrsla/reikningur (sjá _misraemi í loadAll).
              { v: 'misraemi', label: '⚠ Stemmir ekki' + (misrCount ? ' ' + misrCount : '') },
              { v: 'never', label: '⛔ Aldrei' },
              // 2026-07-28: handvirka NÝTT-merkið (patch 281 — takki á
              // fyrirtækjaprófílnum). Sama merki og sía og í Brunakerfi yfirliti.
              { v: 'nytt', label: '🆕 Nýtt' },
              // 2026-07-30 (ósk Agnars): tvær síur í viðbót — vinnan sem er
              // hafin en óklárðuð, og allir sem eru á akstursleið.
              { v: 'ivinnslu', label: '🔧 Í vinnslu' + (cnt.ivinnslu ? ' ' + cnt.ivinnslu : ''),
                t: 'Úttekt hafin á árinu, óklárað drög vistuð, eða tæki félagsins á verkstæðinu hjá okkur.'
                 + ' Sama regla og ÞjónustuVerkstæðið og „Í vinnslu"-takkinn á fyrirtækjasíðunni nota.'
                 + (ivinnsluFalid ? ('\n\n' + ivinnsluFalid + (ivinnsluFalid === 1 ? ' falið félag er í vinnslu en ekki talið hér' : ' falin félög eru í vinnslu en ekki talin hér')
                     + ' (🕶 faldir sjást aðeins á ♻️ Endurheimt).'
                     + ' ÞjónustuVerkstæðið telur þau með, svo talan þar er ' + (cnt.ivinnslu + ivinnsluFalid) + '.') : '') },
              { v: 'akstur', label: '🚗 Aksturslisti' },
              // 2026-09-08: faldir — endurskoðunarhólfið. Sama merki og 157.
              { v: 'ovisst', label: '♻️ Endurheimt' + (endurCount ? ' ' + endurCount : '') },
              // 14.12.2026 (Agnar — „það sem ég andskotans var að biðja um“): 95 fyrirtæki með samfellda
              // úttektarsögu í Stólpa 2023–2026 sem detta út úr inService() og sjást því HVERGI á síðunni —
              // ekki á Allir-listanum, ekki í Gleymt. Sér-uppspretta (EXSERVICE_FIDS/ensureExService), löt-sótt
              // AÐEINS þegar flipinn opnast — hleður ekki fyrir neinn annan.
              { v: 'exservice', label: '📥 Átti sögu, hætt · ' + (_cache.exServiceAll ? _cache.exServiceAll.length : EXSERVICE_FIDS.size),
                t: 'Átti samfellda úttektarsögu í Stólpa 2023–2026 (reikningur á kennitöluna, lesinn inn í kerfið) en ber í dag ekki fyrirtaeki.er_i_thjonustu=true. Föst yfirferð frá 14.12.2026 — ekki hluti af neinum öðrum tölum á síðunni. Virkjaðu aftur (✚) eða staðfestu Utan þjónustu (⛔) beint héðan.' }
            ].map(s => `
              <button data-status="${s.v}" class="_ars-st"${s.t ? ` title="${esc(s.t)}"` : ''} style="padding:7px 11px;border:none;${s.v==='exservice' && state.status!==s.v ? 'border-left:3px solid #7c3aed;' : ''}background:${state.status===s.v?(s.v==='exservice'?'#7c3aed':'var(--brand)'):'var(--surface)'};color:${state.status===s.v?'#fff':'var(--ink2)'};cursor:pointer;font:inherit;font-size:11.5px;font-weight:600">${esc(s.label)}</button>
              ${s.v !== 'skipped2025' ? '' : `
              <span id="_ars-skiphide" role="checkbox" tabindex="0" aria-checked="${state.hideSkipped ? 'true' : 'false'}"
                title="${state.hideSkipped
                  ? `Slepptir (${skippedCount}) eru FALDIR úr öllum öðrum sýnum og tölum — smelltu til að sýna þá aftur`
                  : `Fela slepptu (${skippedCount}) úr öllum öðrum sýnum og tölum svo „Eftir“ sýni bara virku kúnnana`}"
                style="display:inline-flex;align-items:center;gap:4px;padding:7px 9px;cursor:pointer;font:inherit;font-size:11.5px;font-weight:700;user-select:none;white-space:nowrap;border-left:1px solid var(--brd2);background:${state.hideSkipped ? '#a16207' : 'var(--surface)'};color:${state.hideSkipped ? '#fff' : 'var(--ink3)'}">${state.hideSkipped ? '☑' : '☐'} fela</span>
              `}
            `).join('')}
          </div>
        </div>

        <!-- ♻️ Endurheimtu-stikan (2026-09-08, ósk Agnars): „smá endurheimtu
             vinnulisti fyrir okkur svo sé ekki verið að trufla bílstjórann á meðan
             það er verið að athuga". Birtist aðeins á flipanum sjálfum. -->
        ${state.status === 'ovisst' ? `
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:-4px 0 12px;padding:10px 12px;border:1px solid #99f6e4;background:#f0fdfa;border-radius:10px">
          <span style="font-size:12px;color:#115e59"><b>♻️ Endurheimt</b> — ${endurCount} félög eru tekin af vinnulista bílstjórans meðan staðan er könnuð. Taktu hakið aftast á röðinni af til að skila félagi í venjulega umferð.</span>
          ${endurKandidatar.length ? `<button id="_ars-endur-bulk" type="button" title="Setur öll félög sem voru síðast skoðuð ${curYear - 3} eða fyrr í endurheimt" style="margin-left:auto;padding:7px 12px;border:1px solid #0f766e;background:#0d9488;color:#fff;border-radius:8px;cursor:pointer;font:inherit;font-size:11.5px;font-weight:700;white-space:nowrap">➕ Bæta við ${endurKandidatar.length} með síðustu skoðun ${curYear - 3} eða fyrr</button>` : '<span style="margin-left:auto;font-size:11.5px;color:#0f766e">Engir ónotaðir kandídatar með síðustu skoðun ${curYear - 3} eða fyrr</span>'}
        </div>` : ''}

        <!-- Month chip row (fjöl-val: veldu nokkra mánuði saman; „Án mánaðar" aftast)
             2026-08-29 (Agnar: „hafðu bara scroll möguleika á öllu sem passar illa",
             + hönnun úr Claude Design sem sýnir strimlana skrunast): var flex-wrap:wrap
             og braut sig í FJÓRAR raðir á 390px — mælt 160px há. Ásamt hinum blokkunum
             ýtti það töflunni 824px niður í 732px sýn, svo maður varð að skruna heilan
             skjá áður en nokkurt gagn sást. Nú ein lína sem skrunast; á breiðum skjá
             fitur hún og engin skrunstika birtist. -->
        <div class="_ars-morow" style="display:flex;gap:5px;flex-wrap:nowrap;overflow-x:auto;overflow-y:hidden;margin-bottom:14px;align-items:center">
          <span style="font-size:10.5px;font-weight:700;color:var(--ink3);text-transform:uppercase;padding-right:3px">Mánuður:</span>
          ${(() => {
            const selSet = new Set(state.months || []);
            const allActive = selSet.size === 0;
            const chip = (dm, label, cnt, active, dim) =>
              `<button data-month="${dm}" class="_ars-mo" aria-pressed="${active}" style="padding:5px 11px;border:1px solid ${active?'var(--brand)':(dim?'var(--brd)':'var(--brd2)')};background:${active?'var(--brand)':'var(--surface)'};color:${active?'#fff':(dim?'#64748b':'var(--ink1)')};border-radius:99px;cursor:pointer;font:inherit;font-size:11px;font-weight:600">${label}${cnt?` <span style="opacity:.6;font-weight:500">${cnt}</span>`:''}</button>`;
            let out = chip('all', 'Allir', 0, allActive, false);
            out += MONTHS_IS_SHORT.map((m, i) => {
              const mn = i + 1, cnt = monthCounts[mn];
              return chip(mn, esc(m), cnt, selSet.has(mn), !cnt);
            }).join('');
            // „Án mánaðar" aftast (fyrirtæki án skráðs skoðunarmánaðar)
            out += chip(0, '🚫 Án mánaðar', monthCounts[0], selSet.has(0), !monthCounts[0]);
            return out;
          })()}
        </div>

        <!-- Póstnúmera-sía (2026-08-12, ósk Agnars): „Númer"-takki sem opnar
             langan glugga með ÖLLUM póstnúmerum — allt valið sjálfgefið, hægt
             að taka af, hreinsa allt, velja allt, eða velja bara 1+ númer.
             Fyrir keyrslur í bæi lengra í burtu. -->
        <div id="_ars-pnr-row" style="display:flex;gap:5px;flex-wrap:wrap;margin:-8px 0 14px;align-items:center;position:relative">
          <span style="font-size:10.5px;font-weight:700;color:var(--ink3);text-transform:uppercase;padding-right:3px">Númer:</span>
          <button id="_ars-pnr-btn" type="button" aria-expanded="${_pnrOpen}" title="Sía listann eftir póstnúmerum — fyrir keyrslur í bæi lengra í burtu" style="padding:5px 12px;border:1px solid ${pnrActive ? 'var(--brand)' : 'var(--brd2)'};background:${pnrActive ? 'var(--brand)' : 'var(--surface)'};color:${pnrActive ? '#fff' : 'var(--ink1)'};border-radius:99px;cursor:pointer;font:inherit;font-size:11px;font-weight:700">📍 Númer${pnrActive ? ` · ${state.postnr.length} valin` : ''} ${_pnrOpen ? '▴' : '▾'}</button>
          ${pnrActive ? `
            <span style="font-size:11px;color:var(--ink2);max-width:520px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(postnrFilterLabel())}</span>
            <button id="_ars-pnr-clear" type="button" title="Taka póstnúmera-síuna af — sýna öll númer aftur" style="padding:5px 11px;border:1px solid var(--brd2);background:var(--surface);color:var(--ink2);border-radius:99px;cursor:pointer;font:inherit;font-size:11px;font-weight:600">✕ Sýna öll</button>
          ` : ''}
        </div>
        <!-- 01.10.2026 (Agnar: „númer takkinn virkar ekki að opna"): glugginn stendur
             UTAN #_ars-pnr-row. 394 felur röðina á tölvu (takkinn situr í hlutahausnum)
             og gluggi inni í display:none röð mælist 0×0 hvað sem position:fixed segir.
             Hólfið er alltaf teiknað og _ars-auðkennið gerir það ferskt í samrunanum,
             svo lokaður gluggi hverfur með því — stakur gluggi stæði eftir sem aðskotahnútur. -->
        <div id="_ars-pnr-pop">
          ${_pnrOpen ? `
          <div id="_ars-pnr-panel" style="position:fixed;top:0;left:0;margin:0;z-index:9999;background:var(--surface);border:1px solid var(--brd2);border-radius:12px;box-shadow:0 18px 44px rgba(0,0,0,.30);width:min(460px,94vw);max-height:65vh;display:flex;flex-direction:column;overflow:hidden;white-space:normal">
            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding:9px 11px;border-bottom:1px solid var(--brd);background:var(--surface2)">
              <span style="font-size:11px;font-weight:800;color:var(--ink1);margin-right:auto;min-width:0;overflow:hidden;text-overflow:ellipsis">📍 Póstnúmer${pnrActive ? ` — ${state.postnr.length} af ${pnrAllKeys.length} valin` : ' — öll valin'}</span>
              <button id="_ars-pnr-selall" type="button" style="padding:4px 10px;border:1px solid var(--brd2);background:var(--surface);color:var(--ink1);border-radius:7px;cursor:pointer;font:inherit;font-size:10.5px;font-weight:700">☑ Velja allt</button>
              <button id="_ars-pnr-selnone" type="button" style="padding:4px 10px;border:1px solid var(--brd2);background:var(--surface);color:var(--ink1);border-radius:7px;cursor:pointer;font:inherit;font-size:10.5px;font-weight:700">☐ Hreinsa allt</button>
              <button id="_ars-pnr-close" type="button" style="padding:4px 10px;border:none;background:var(--brand);color:#fff;border-radius:7px;cursor:pointer;font:inherit;font-size:10.5px;font-weight:800">✓ Loka</button>
            </div>
            <div style="overflow-y:auto;padding:5px">
              ${pnrAllKeys.map(p => {
                const on = pnrChecked(p);
                const town = p === '' ? '' : pnrTownOf(p);
                const cnt = pnrCounts.get(p) || 0;
                return `<button type="button" class="_ars-pnr-opt" data-pnr="${esc(p)}" aria-pressed="${on}" title="${cnt ? cnt + ' fyrirtæki með núverandi síu' : 'Ekkert fyrirtæki með núverandi síu'}" style="display:flex;width:100%;gap:9px;align-items:center;padding:7px 10px;border:none;border-radius:8px;background:${on ? 'transparent' : 'var(--surface2)'};cursor:pointer;font:inherit;text-align:left;opacity:${cnt ? 1 : .55}">
                  <span style="font-size:14px;line-height:1;color:${on ? 'var(--brand)' : 'var(--ink4)'}">${on ? '☑' : '☐'}</span>
                  <span style="min-width:38px;text-align:center;padding:1px 6px;border-radius:6px;background:${on ? 'var(--surface2,#eef2ff)' : 'transparent'};color:${on ? '#3730a3' : 'var(--ink4)'};font-size:11px;font-weight:800;font-variant-numeric:tabular-nums">${p === '' ? '—' : esc(p)}</span>
                  <span style="flex:1;font-size:12px;color:${on ? 'var(--ink1)' : 'var(--ink4)'};font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${p === '' ? '🚫 Án skráðs númers' : esc(town)}</span>
                  <span style="font-size:11px;color:var(--ink3);font-variant-numeric:tabular-nums">${cnt}</span>
                </button>`;
              }).join('')}
            </div>
          </div>
          ` : ''}
        </div>

        ${filtered.length === 0 ? ((all.length === 0 && _loadingAll) || (state.status === 'exservice' && !_cache.exServiceAll) ? `
          <div style="background:var(--surface);border:2px dashed var(--brd2);border-radius:12px;padding:38px;text-align:center;color:var(--ink3)">
            <div style="font-size:30px;margin-bottom:8px">⏳</div>
            <div style="font-size:14px;font-weight:600;color:var(--ink1);margin-bottom:3px">Hleður gögnum…</div>
            <div style="font-size:12px">Fyrirtækin birtast eftir andartak.</div>
          </div>
        ` : `
          <div style="background:var(--surface);border:2px dashed var(--brd2);border-radius:12px;padding:38px;text-align:center;color:var(--ink3)">
            <div style="font-size:30px;margin-bottom:8px">🔍</div>
            <div style="font-size:14px;font-weight:600;color:var(--ink1);margin-bottom:3px">Engin fyrirtæki passa við þessa síu</div>
            <div style="font-size:12px">Reyndu að breyta sía eða leitarstreng.</div>
          </div>
        `) : ((state.status === 'suspect' || state.status === 'entaeki') ? renderSuspectList(filtered) : (effView === 'mrows' ? renderMobileRows(filtered) : renderTable(filtered)))}

        ${filteredAars.length > 0 ? `
        <div class="_ars-summary" style="margin-top:14px;padding:13px 16px;background:var(--surface2);border:1px solid var(--brd);border-radius:10px;display:flex;gap:24px;justify-content:space-between;flex-wrap:wrap;align-items:center">
          <div>
            <div style="font-size:10.5px;font-weight:700;color:var(--ink3);text-transform:uppercase;letter-spacing:.05em">Samantekt — ${esc(effFilterLabel)}</div>
            <div style="font-size:13px;color:var(--ink2);margin-top:3px" title="Virðið að neðan er summa þessara — þau í sýninni sem eiga skráð tæki. Fjöldinn í sýninni sjálfri stendur fyrir ofan listann („Sýni N af …").">${filteredAars.length} af ${filtered.length} í sýninni með skráð tæki</div>
            <div style="font-size:11.5px;color:var(--ink3);margin-top:2px" title="Viðmiðið er EIGNIN sem var skoðuð, ekki kennitalan: skoðuð eign = á úttektarskýrslu ${curYear}. Raunreiknað = reiturinn SAMTALS M. VSK neðst á úttektinni (salan þegar heimsóknin er kláruð, reiknivélin meðan hún er opin), m. vsk og kreditnótur frádregnar. Þetta er árstala hverrar eignar í sýninni — ekki það sem var reikningsfært í þessum mánuði. Eign sem var skoðuð en ber engan úttektarreikning hjá okkur er ÓUPPGERÐ, ekki núll: hún ber áætlun (Σ tæki × verð + skýrslugerð + einn akstur) þar til reikningur finnst.">${filteredSkodud ? `🧮 <b>${filteredRaunAfSkodudum} af ${filteredSkodud}</b> skoðuðum eignum raunreiknaðar${filteredStolpiL.length ? ` <span style="color:#c4b5fd" title="Rukkað af Stólpa (fyrri eiganda) jan.–maí ${curYear}, fyrir yfirtökuna: staðfestur úttektarreikningur paraður við eignina. Tekjur fyrri eiganda — ekki okkar sala.">(þar af <b>${filteredStolpiL.length}</b> rukkaðar af Stólpa · ${fmtKr(filteredStolpiL.reduce((t, c) => t + (+c._raun || 0), 0))})</span>` : ''}${filteredSkodud > filteredRaunAfSkodudum ? ` · <b>${filteredSkodud - filteredRaunAfSkodudum}</b> skoðaðar eignir bera engan úttektarreikning hjá okkur` : ''}` : '🧮 engin skoðuð eign í þessari sýn'}${filteredRaunKr ? ` · ${fmtKr(filteredRaunKr)} raunreiknað` : ''}</div>
          </div>
          <div style="display:flex;gap:22px;flex-wrap:wrap">
            <div style="text-align:right">
              <div style="font-size:10.5px;font-weight:700;color:var(--ink3);text-transform:uppercase;letter-spacing:.05em">≈ Áætlað virði</div>
              <div style="font-size:18px;font-weight:800;color:var(--ink1);font-variant-numeric:tabular-nums">${fmtKr(filteredTotal)}</div>
            </div>
            ${filteredDone > 0 ? `
            <div style="text-align:right">
              <div style="font-size:10.5px;font-weight:700;color:#166534;text-transform:uppercase;letter-spacing:.05em">Þar af búið</div>
              <div style="font-size:18px;font-weight:800;color:#15803d;font-variant-numeric:tabular-nums">${fmtKr(filteredDone)}</div>
              <div style="font-size:10.5px;color:#16a34a">${filteredDonePct}%</div>
              <div style="font-size:10.5px;color:var(--ink3);font-variant-numeric:tabular-nums">${fmtKr(filteredDoneRaun)} raunreiknað</div>
              ${filteredDoneAaetl > 0 ? `<div style="font-size:10.5px;color:var(--ink3);font-variant-numeric:tabular-nums">+ ${fmtKr(filteredDoneAaetl)} áætlað (enginn staðfestur reikningur)</div>` : ''}
            </div>` : ''}
            ${filteredRemain > 0 ? `
            <div style="text-align:right">
              <div style="font-size:10.5px;font-weight:700;color:#92400e;text-transform:uppercase;letter-spacing:.05em">Eftir</div>
              <div style="font-size:18px;font-weight:800;color:#b45309;font-variant-numeric:tabular-nums">${fmtKr(filteredRemain)}</div>
            </div>` : ''}
          </div>
        </div>
        ` : ''}

        <div style="margin-top:18px;font-size:11px;color:var(--ink4);text-align:center">
          Sýni <strong style="color:var(--ink2)">${filtered.length}</strong> af ${allCount} viðskiptavinum${skipHidden ? ` · <span class="_ars-goskip" title="Opna listann yfir slepptu" style="cursor:pointer;text-decoration:underline dotted">${skippedCount} slepptir faldir</span>` : ''}
        </div>

        <!-- 15.12.2026 (Agnar: „færa suggested fyrirtæki ekki í þjónustu fyrir neðan töfluna svo hún sjáist bara þegar
             lítið eða ekkert er að koma upp á aðaltöflunni"): kassinn (patch 490) stóð áður strax fyrir ofan töfluna og
             truflaði hverja leit sem átti marga treffi — hann sést núna fyrst eftir að taflan og samantektin eru búnar. -->
        <div style="margin-top:14px">${nvKassi}</div>
      </div>
    `);
    // 24.09.2026: 187 (árs-reitir) hlustar — setur reitina inn í sama tifi, fyrir málun (sjá 187).
    try { document.dispatchEvent(new CustomEvent('ars:render')); } catch (_) {}
    // 394 (strimill/síustika/haus): vaktarinn hans náði ekki alltaf samrunanum (mælt: strimillinn sat á gömlu flísinni) —
    // kallað beint, í sama tifi, fyrir málun. bygg() er sjálft varið með undirskrift og gerir ekkert sé allt óbreytt.
    try { if (window.ArsVinnusvaedi && typeof ArsVinnusvaedi.bygg === 'function') ArsVinnusvaedi.bygg(); } catch (_) {}

    // Re-stamp the póst-stöðumerki (patch 295) deterministically after every
    // render. Filter/month/sort re-renders rebuild the rows, and the badge's own
    // MutationObserver raced that — so the dots vanished. This runs right after
    // the rows are in the DOM. No-op if the badge patch isn't loaded.
    try { window.CompanyMail && CompanyMail.onListRender && CompanyMail.onListRender(); } catch (_) {}

    // Wire interactions
    main.querySelectorAll('._ars-vm').forEach(b => b.addEventListener('click', () => {
      state.view = b.dataset.viewMode; saveState(); render();
    }));
    main.querySelector('#_ars-new')?.addEventListener('click', openNewCompanyDialog);

    /* 2026-08-31 (Agnar: „færa kanski nýtt fyrirtæki við hliðina á leita").
       Í SÍMA einum: hnappurinn býr í verkfærastikunni með Kort/Listi og röðun,
       svo hann fær sína eigin línu fyrir ofan leitina — tvær hálftómar raðir í
       stað einnar. Hér er hann FÆRÐUR (ekki afritaður) inn í síustrimilinn.
       Skjáborðið er ósnert: markupið stendur óbreytt og færslan gerist aðeins
       þegar símaborðið (._arsm-row) er raunverulega teiknað. */
    try {
      const nyr = main.querySelector('#_ars-new');
      const strip = main.querySelector('._ars-filterstrip');
      if (nyr && strip && main.querySelector('._arsm-row') && nyr.parentElement !== strip) {
        nyr.style.flex = '0 0 auto';
        nyr.style.whiteSpace = 'nowrap';
        strip.insertBefore(nyr, strip.firstChild);
      }
    } catch (_) {}
    main.querySelector('#_ars-sort')?.addEventListener('change', e => {
      const v = e.target.value;
      // Drive the SAME sort path as the column headers (state.sortCol/Dir) so the
      // choice actually re-sorts the list — and so the print, which uses
      // filteredSorted(), matches exactly what is on screen.
      if (v === 'alpha')       { state.sortCol = 'name';      state.sortDir = 'asc'; }
      else if (v === 'postnumer') { state.sortCol = 'postnumer'; state.sortDir = 'asc'; }
      else if (v === 'month')  { state.sortCol = 'month';     state.sortDir = 'asc'; }
      else if (v === 'oldest') { state.sortCol = 'lastYr';    state.sortDir = 'asc'; }
      else if (v === 'poststada') { state.sortCol = 'poststada'; state.sortDir = 'asc'; }
      else if (v === 'postavail') { state.sortCol = 'postavail'; state.sortDir = 'asc'; }
      state.sort = v; saveState(); render();
    });
    // ↻ Endurreikna virðið. Sækir `inspection_trips` FERSKT úr Supabase (ekki úr
    // AppSettings-skyndiminninu) og keyrir loadAll svo raun-tölurnar rati inn.
    // Handvirkt að ósk Agnars — ekki við hverja opnun.
    // 22.11.2026: takkinn sagði ekkert og virtist dauður — hann sótti AÐEINS `inspection_trips`-blobbið
    // upp á nýtt, sem breytist ekki þegar heimsókn er kláruð (ferðin er hreinsuð). Nú sækir loadAll líka
    // sölur ársins (reiturinn, varanlega geymdur) og takkinn SEGIR hverju hann breytti. Tómt svar er sagt
    // hreint út — aldrei þögn sem lítur út eins og bilun.
    main.querySelector('#_ars-virdi-refresh')?.addEventListener('click', async (e) => {
      const b = e.currentTarget;
      const fyrra = b.textContent; b.textContent = '…'; b.disabled = true;
      const fTotal = totalEstimate, fRaun = raunFjoldi;
      try {
        if (window.AppSettings && AppSettings.load) await AppSettings.load();
        await loadAll();
        render();
        // Mistókst sóknin heldur `loadAll` gamla skyndiminninu og ALLT lítur út fyrir að vera óbreytt.
        // Það er bilun, ekki niðurstaða — og hún er sögð upphátt.
        if (_cache.sottVilla) {
          if (window.Toast && Toast.show) Toast.show('↻ Sóknin mistókst — tölurnar eru ÓUPPFÆRÐAR (netið?)');
          return;
        }
        // Sama úrval og hetjan telur (arsAll): skráð tæki, og „fela slepptu" virt.
        const eftirSokn = (_cache.list || []).filter(c => c && c._ars && c._ars.equipment
          && !(skipHidden && isSkippedLastYear(c, curYear) && !erIVopid(c, curYear)));
        const n = eftirSokn.filter(erRaun).length;
        const kr = eftirSokn.reduce((s, c) => s + virdiOf(c), 0);
        const dN = n - fRaun, dKr = Math.round(kr - fTotal);
        const breyting = (dN || Math.abs(dKr) >= 1000)
          ? ` (${dN >= 0 ? '+' : ''}${dN} raunreiknuð · ${dKr >= 0 ? '+' : '−'}${fmtKrShort(Math.abs(dKr))})`
          : ' — óbreytt';
        if (window.Toast && Toast.show) Toast.show('↻ ' + fmtKrShort(kr) + ' · ' + n + ' raunreiknuð' + breyting);
      } catch (err) {
        alert('Endurreikning mistókst: ' + ((err && err.message) || err));
      } finally { b.textContent = fyrra; b.disabled = false; }
    });
    main.querySelector('#_ars-print')?.addEventListener('click', printList);
    // 🚗▾ Prenta-aksturslista fellilisti (per bílstjóra, póstnúmeraröð). Gagnsæ bakgrunns-
    // hlíf lokar honum — engir document-hlustarar sem leka milli render-umferða.
    (() => {
      const caret = main.querySelector('#_ars-print-caret');
      const menu  = main.querySelector('#_ars-print-menu');
      if (!caret || !menu) return;
      const close = () => { menu.style.display = 'none'; caret.setAttribute('aria-expanded', 'false'); document.getElementById('_ars-print-back')?.remove(); };
      const open  = () => {
        menu.style.display = 'block'; caret.setAttribute('aria-expanded', 'true');
        const back = document.createElement('div');
        back.id = '_ars-print-back';
        back.style.cssText = 'position:fixed;inset:0;z-index:59;background:transparent';
        back.addEventListener('click', close);
        document.body.appendChild(back);
      };
      caret.addEventListener('click', (e) => { e.stopPropagation(); (menu.style.display === 'block') ? close() : open(); });
      menu.querySelectorAll('._ars-pak').forEach(btn => {
        btn.addEventListener('mouseenter', () => { btn.style.background = 'var(--surface2,#eef2ff)'; });
        btn.addEventListener('mouseleave', () => { btn.style.background = 'none'; });
        btn.addEventListener('click', (e) => { e.stopPropagation(); close(); printAksturList(+btn.dataset.ak || 0); });
      });
    })();
    main.querySelector('#_ars-ovr')?.addEventListener('click', () => {
      vSetja(OVR_V, !overrideOn());
      render();
    });
    // ⚡ Lagfæringar-hamur: smellanlegir reitir í listanum
    if (overrideOn()) {
      main.querySelectorAll('._ars-ovr-month').forEach(el => el.addEventListener('click', e => {
        e.stopPropagation(); ovrEditMonth(el, +el.dataset.coId);
      }));
      main.querySelectorAll('._ars-ovr-eq').forEach(el => el.addEventListener('click', e => {
        e.stopPropagation(); openDetail(+el.dataset.coId, { eqEdit: true });
      }));
      main.querySelectorAll('._ars-ovr-year').forEach(el => el.addEventListener('click', e => {
        e.stopPropagation(); ovrEditYear(el, +el.dataset.coId);
      }));
    }
    // 2026-09-08 (Agnar): ENDURHEIMT-hakið aftast á röðinni. ALLTAF virkt, ekki
    // bundið við ⚡ — félag á að fara af vinnulista bílstjórans í einum smelli
    // meðan staðan er könnuð. Skrifar dálkinn `ovisst` á fyrirtækjaröðina
    // (per-röð; settings-blobbið er last-write-wins með fjórum vélum).
    main.querySelector('#_ars-endur-bulk')?.addEventListener('click', async () => {
      const listi = endurKandidatar.slice();
      if (!listi.length) return;
      const spurt = 'Setja ' + listi.length + ' félög í endurheimt? Þau voru síðast skoðuð ' + (curYear - 3) + ' eða fyrr, hverfa af vinnulista bílstjórans og fara hingað. Ekkert er eytt og hvert og eitt má skila til baka með hakinu.';
      const ok = (window.Confirm && Confirm.show) ? await Confirm.show(spurt) : window.confirm(spurt);
      if (!ok) return;
      const sb = getSB(); if (!sb) { alert('Engin nettenging'); return; }
      // Skrifað í hollum svo ein löng beiðni geti ekki fallið á tíma.
      for (let i = 0; i < listi.length; i += 50) {
        const holl = listi.slice(i, i + 50).map(c => +c.id);
        const r = await sb.from('fyrirtaeki').update({ ovisst: true }).in('id', holl);
        if (r.error) { alert('Vista mistókst: ' + r.error.message); break; }
        holl.forEach(id => {
          ovrLog(id, 'ovisst', 'false', 'true');
          const row = (_cache.list || []).find(x => +x.id === id); if (row) row._ovisst = true;
        });
      }
      render();
    });
    main.querySelectorAll('._ars-endur-cb').forEach(el => el.addEventListener('change', async e => {
      e.stopPropagation();
      e.preventDefault();
      const coId = +el.dataset.coId; if (!coId) return;
      const nu = !!(_cache.list || []).find(x => +x.id === coId && x._ovisst);
      const sb = getSB();
      if (!sb) { alert('Engin nettenging'); el.checked = nu; return; }
      const r = await sb.from('fyrirtaeki').update({ ovisst: !nu }).eq('id', coId);
      if (r.error) { alert('Vista mistókst: ' + r.error.message); el.checked = nu; return; }
      ovrLog(coId, 'ovisst', String(nu), String(!nu));
      const row = (_cache.list || []).find(x => +x.id === coId); if (row) row._ovisst = !nu;
      try { if (window.__hakHopp && __hakHopp.bump) __hakHopp.bump('hak'); } catch (_) {}
      const lab = el.closest('._ars-endur');
      if (lab) {
        const on = !nu;
        lab.style.borderColor = on ? '#0f766e' : '';
        lab.style.background = on ? '#ccfbf1' : '';
        lab.title = on
          ? '♻️ Í endurheimt — tekið af vinnulista bílstjórans. Taktu hakið af til að setja aftur í venjulega umferð.'
          : 'Setja í endurheimt: fer af vinnulista bílstjórans og í ♻️-flipann þar til staðan skýrist.';
      }
    }));
    main.querySelectorAll('._ars-st').forEach(b => b.addEventListener('click', () => {
      state.status = b.dataset.status; saveState(); render();
    }));
    // Síðuskipting töflunnar (Fyrri/Næsta) — skruna efst á töfluna eftir flettingu.
    const pgPrev = main.querySelector('#_ars-pgprev');
    const pgNext = main.querySelector('#_ars-pgnext');
    const pgGo = d => { state._page = Math.max(1, (state._page || 1) + d); render();
      try { const t = document.querySelector('._ars-tblscroll'); if (t) t.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (_) {} };
    if (pgPrev && !pgPrev.disabled) pgPrev.addEventListener('click', () => pgGo(-1));
    if (pgNext && !pgNext.disabled) pgNext.addEventListener('click', () => pgGo(1));
    // 2026-08-17: „N slepptir faldir"-textinn (haus + fótur) er smellanlegur og
    // stekkur beint í 🟡 Slepptir-sýnina þar sem má yfirfara og virkja aftur.
    main.querySelectorAll('._ars-goskip').forEach(el => el.addEventListener('click', (e) => {
      e.stopPropagation(); state.status = 'skipped2025'; saveState(); render();
    }));
    // 23.09.2026: stjórnborðs-rofinn — sýnir/felur undanskilda hópinn (handvirkt
    // virkjaðir aftur + afskráð félög) í 🟡 Slepptir. Ein regla: sían og talan
    // lesa báðar state.skipRaw, svo listinn og flagan breytast í sama smelli.
    main.querySelectorAll('._ars-skipraw').forEach(el => el.addEventListener('click', (e) => {
      e.stopPropagation(); state.skipRaw = !state.skipRaw; saveState(); render();
    }));
    // 2026-08-29 (Agnar): áminningin er ekki lengur birt á röðinni né á
    // síma-kortinu — hún var fastur texti undir fyrirtækjanafninu sem truflaði
    // borðið. Hún lifir óbreytt í gögnunum og sést í ítarsýninni, þar sem
    // 🗑 Eyða virkar (og notar núna Confirm.show, ekki innbyggt confirm()).
    // ✕-hnappurinn á röðinni og handlerinn hans féllu því út.
    // ↩ Virkja aftur / aftur í sleppt — handvirk ekki_sleppt-yfirskrift per
    // fyrirtæki (vistast samstillt í arsskodun_customers + override_log).
    main.querySelectorAll('._ars-unskip').forEach(b => b.addEventListener('click', async (e) => {
      e.preventDefault(); e.stopPropagation();
      const coId = +b.dataset.coId; if (!coId) return;
      const c = (_cache.byId && _cache.byId[coId]) || (_cache.list || []).find(x => +x.id === coId);
      if (!c) return;
      const cur = !!((c._ars || {}).ekki_sleppt);
      const next = !cur;
      b.disabled = true;
      try {
        if (window.AppSettings && AppSettings.save) {
          const ok = await AppSettings.save({ [STORAGE_KEY]: { [String(coId)]: { ekki_sleppt: next } } });
          if (!ok) { alert('Vistun mistókst'); b.disabled = false; return; }
        }
        c._ars = c._ars || {}; c._ars.ekki_sleppt = next;
        ovrLog(coId, 'ekki_sleppt', String(cur), String(next));
        if (window.Toast && Toast.show) Toast.show(next
          ? '↩ ' + (c.nafn || '') + ' virkur aftur — telst ekki lengur sleppt'
          : '🟡 ' + (c.nafn || '') + ' aftur merkt sleppt');
      } catch (err) { alert('Vistun mistókst: ' + (err && err.message || err)); }
      render();
    }));
    // 🟡 „fela"-gátreiturinn — víxlar hvort slepptir sjáist í hinum sýnunum.
    // Stendur við hliðina á síunni sjálfri en kveikir hana EKKI (annars gætirðu
    // ekki falið þá án þess að hoppa í listann yfir þá).
    const skipBox = main.querySelector('#_ars-skiphide');
    if (skipBox) {
      const toggleSkip = (e) => {
        e.preventDefault(); e.stopPropagation();
        state.hideSkipped = !state.hideSkipped;
        saveState(); render();
      };
      skipBox.addEventListener('click', toggleSkip);
      skipBox.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') toggleSkip(e);
      });
    }
    main.querySelectorAll('._ars-mo').forEach(b => b.addEventListener('click', () => {
      // Fjöl-val: „Allir" hreinsar; annars víxlar (add/remove) mánuðinum (0 = án mánaðar).
      const raw = b.dataset.month;
      if (raw === 'all') {
        state.months = [];
      } else {
        const mn = parseInt(raw, 10);
        const set = new Set(state.months || []);
        if (set.has(mn)) set.delete(mn); else set.add(mn);
        state.months = [...set].sort((a, b) => a - b);
      }
      saveState(); render();
    }));
    // 📍 Númer — póstnúmera-glugginn. Opinn/lokaður lifir yfir render (module-
    // level _pnrOpen) svo glugginn haldist opinn meðan tekið er af/bætt við.
    main.querySelector('#_ars-pnr-btn')?.addEventListener('click', () => {
      _pnrOpen = !_pnrOpen; render();
    });
    main.querySelector('#_ars-pnr-clear')?.addEventListener('click', () => {
      state.postnr = null; saveState(); render();
    });
    main.querySelector('#_ars-pnr-selall')?.addEventListener('click', () => {
      state.postnr = null; saveState(); render();
    });
    main.querySelector('#_ars-pnr-selnone')?.addEventListener('click', () => {
      state.postnr = []; saveState(); render();
    });
    main.querySelector('#_ars-pnr-close')?.addEventListener('click', () => {
      _pnrOpen = false; render();
    });
    main.querySelectorAll('._ars-pnr-opt').forEach(b => b.addEventListener('click', () => {
      const p = b.dataset.pnr;
      if (state.postnr === null) {
        // Fullt val → fyrsta „taka af" smellinn breytir í fylki án þessa númers.
        state.postnr = pnrAllKeys.filter(k => k !== p);
      } else {
        const set = new Set(state.postnr);
        if (set.has(p)) set.delete(p); else set.add(p);
        // Ef ALLT er aftur valið → aftur í „engin sía" (null) svo ný númer í
        // gögnunum detti sjálfkrafa inn í framtíðinni.
        state.postnr = (pnrAllKeys.length && pnrAllKeys.every(k => set.has(k))) ? null : [...set];
      }
      saveState(); render();
    }));
    // 2026-05-26: column-header sort click — toggle dir if same col, else
    // switch to col with asc as default.
    main.querySelectorAll('._ars-sort').forEach(th => th.addEventListener('click', () => {
      const col = th.dataset.sort;
      if (state.sortCol === col) {
        state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
      } else {
        state.sortCol = col;
        // Sensible default direction per column: name/address/email ascending,
        // numeric/priority/status descending (so biggest/most-important on top)
        state.sortDir = (col === 'name' || col === 'address' || col === 'postnumer' || col === 'email' || col === 'month')
                        ? 'asc' : 'desc';
      }
      saveState(); render();
    }));
    // 🚦 Póst-staða röðun beint úr Fyrirtæki-hausnum (merkin birtast í þeim dálki).
    // Smellur hringar: ósvarað→saga→engin (poststada) → póstsaga til fyrst (postavail)
    // → til baka í stafrófsröð. stopPropagation svo nafn-röðun th-sins fari ekki í gang.
    main.querySelectorAll('._ars-mailsort').forEach(el => el.addEventListener('click', e => {
      e.stopPropagation();
      if (state.sortCol === 'poststada') {
        state.sortCol = 'postavail'; state.sortDir = 'asc'; state.sort = 'postavail';
      } else if (state.sortCol === 'postavail') {
        state.sortCol = 'name'; state.sortDir = 'asc'; state.sort = 'alpha';
      } else {
        state.sortCol = 'poststada'; state.sortDir = 'asc'; state.sort = 'poststada';
      }
      saveState(); render();
    }));
    let _searchTimer = null;
    main.querySelector('#_ars-search')?.addEventListener('input', e => {
      clearTimeout(_searchTimer);
      // Leitin er ekki vistuð og má EKKI skrifa á þjóninn (saveState → Vidmot/AppSettings) — aðeins teikna.
      _searchTimer = setTimeout(() => { state.search = e.target.value; render(); }, 200);
    });
    // ✕ á „Leit yfir allt"-merkinu: hreinsar leitina svo síurnar taki aftur gildi
    main.querySelector('#_ars-clearsearch')?.addEventListener('click', () => {
      clearTimeout(_searchTimer);
      state.search = ''; render();
    });
    // 📝 athugasemd úr skýrslu opnar gluggann (röðin sjálf fer á fyrirtækjasíðuna).
    main.querySelectorAll('._ars-aths-merki').forEach(el => el.addEventListener('click', e => {
      e.stopPropagation(); openDetail(+el.dataset.coId);
    }));
    main.querySelectorAll('._ars-row, ._ars-card').forEach(el => {
      el.addEventListener('click', e => {
        // input/select/textarea í varnarlistanum (2026-08-14): ferðanótu-reiturinn
        // opnaði annars fyrirtækið við smell — guard hér er öruggari en að
        // treysta á stopPropagation á reitnum sjálfum.
        if (e.target.closest('button, a, input, select, textarea, ._ars-ovr-month, ._ars-ovr-eq, ._ars-ovr-year, ._ars-ovr-pop')) return;
        const id = +el.dataset.coId;
        if (!id) return;
        // 2026-06-18: skip the intermediate quick-view modal — go straight to
        // the company page (same as the modal's "🏢 Opna fyrirtæki" button).
        // The modal (openDetail) is still reachable programmatically (deep
        // links / other patches) but a row tap no longer stops on it.
        if (window._openCompanySafe) window._openCompanySafe(id);
        else if (window.App && App.switchView) { App.switchView('companies'); setTimeout(() => { if (window.Companies && Companies.openDetail) Companies.openDetail(id); }, 200); }
        else openDetail(id);
      });
    });

    // 📱 app-ham: akstur-toggle í þéttu röðunum (0→1→2→3→0). Skrifar í
    // RAUNVERULEGU akstur-geymsluna (arsskodun_customers[id].akstur) gegnum
    // window.ArsAkstur.set — sama einingar-skrif og patch 267/Bílstjóri lesa
    // (deep-merge, eyðir aldrei öðrum lyklum). Endurlitar hnappinn STRAX; vistun
    // er debounce-uð svo hröð 0→1→2→3 smelling verður EIN vistun. stopPropagation
    // svo röð-smellur opni ekki fyrirtækið um leið.
    main.querySelectorAll('._arsm-ak').forEach(btn => btn.addEventListener('click', e => {
      e.preventDefault(); e.stopPropagation();
      const id = +btn.dataset.akco; if (!id) return;
      const now = btn.classList.contains('d1') ? 1 : btn.classList.contains('d2') ? 2 : btn.classList.contains('d3') ? 3 : 0;
      const next = (now + 1) % 4;
      btn.classList.remove('d1', 'd2', 'd3');
      if (next) btn.classList.add('d' + next);
      btn.textContent = next || '—';
      btn.title = next ? ('Akstur ' + next + ' — smelltu til að breyta') : 'Enginn aksturslisti — smelltu til að setja á lista';
      const c = (_cache.byId && _cache.byId[id]) || (_cache.list || []).find(x => +x.id === id);
      if (c) { c._ars = c._ars || {}; c._ars.akstur = next; }   // svo endurteikning haldi litnum
      clearTimeout(_mrowAkTimers[id]);
      _mrowAkTimers[id] = setTimeout(async () => {
        if (window.ArsAkstur && window.ArsAkstur.set) window.ArsAkstur.set(id, next);
        else if (window.AppSettings && AppSettings.save) {
          const ok = await AppSettings.save({ [STORAGE_KEY]: { [String(id)]: { akstur: next } } });
          if (!ok) alert('Vista mistókst');
        }
      }, 550);
    }));

    // ❓ Óvíst triage-listi: opna fyrirtæki + taka úr þjónustu
    main.querySelectorAll('._ars-open').forEach(a => a.addEventListener('click', e => {
      e.preventDefault(); e.stopPropagation();
      const id = +a.dataset.coId; if (!id) return;
      if (window._openCompanySafe) window._openCompanySafe(id);
      else if (window.App && App.switchView) App.switchView('companies');
    }));
    main.querySelectorAll('._ars-unsvc').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation();
      takeOutOfService(+b.dataset.coId, b);
    }));
    // 14.12.2026: ✚ Í þjónustu á „📥 Átti sögu, hætt“ — sjá setBackInService() við hlið takeOutOfService().
    main.querySelectorAll('._ars-insvc').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation();
      setBackInService(+b.dataset.coId, b);
    }));
    main.querySelectorAll('._ars-open-map').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation();
      const id = +b.dataset.coId;
      openOnMap(id);
    }));
    main.querySelectorAll('._ars-open-fyrirt').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation();
      const id = +b.dataset.coId;
      if (window._openCompanySafe) window._openCompanySafe(id);
      else if (window.App && App.switchView) App.switchView('companies');
    }));

    // ✈ Ferðanótan (2026-08-14, ósk Agnars): dauft innsláttarsvæði undir
    // fyrirtækjanafninu á listanum — tímabundnar nótur við ferðaskipulag.
    // Vistast debounced í fyrirtaeki.plan_note; skjá-cache uppfærður svo
    // endurteiknun sópi ekki gildinu burt. Smellur opnar EKKI fyrirtækið.
    main.querySelectorAll('._ars-plannote').forEach(inp => {
      inp.addEventListener('click', e => e.stopPropagation());
      inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') inp.blur(); });
      // Vistun ferðanótu — EITT fall svo bæði debounce OG blur noti sömu leið.
      // Blur vistar STRAX (fara úr reit) svo textinn tapist ekki þótt endurteikning
      // hafi ekki enn gripið hann; villa er sýnileg (rauð útlína + logProblem), ekki þögul.
      inp.dataset.saved = (inp.value.trim() || '');
      const savePlanNote = async () => {
        const id = +inp.dataset.coId;
        const skjar = inp.value.trim();
        if (inp.dataset.saved === skjar) return;   // óbreytt → sleppa
        const val = notaLesa(skjar) || null;
        const SB = getSB(); if (!SB || !id) { inp.style.outline = '2px solid #dc2626'; inp.title = 'Ferðanóta vistaðist EKKI — engin tenging. Reyndu aftur'; return; }
        try {
          // banner_note OG plan_note í sömu skrift (kveikjan heldur þeim eins hvort sem er)
          const r = await SB.from('fyrirtaeki').update({ banner_note: val, plan_note: val }).eq('id', id);
          if (r.error) throw r.error;
          inp.dataset.saved = skjar;
          inp.style.outline = '';
          nyNota(id, val, inp);
          try { document.dispatchEvent(new CustomEvent('fyrirtaeki-nota', { detail: { id, texti: val || '', uppruni: '153' } })); } catch (_) {}
        } catch (err) {
          console.warn('[arsskodun] plan_note', err);
          try { if (window.logProblem) window.logProblem('plan_note_save_failed', 'co ' + id); } catch (_) {}
          inp.style.outline = '2px solid #dc2626'; inp.title = 'Ferðanóta vistaðist EKKI — reyndu aftur';
        }
      };
      inp.addEventListener('input', () => { inp.style.outline = ''; clearTimeout(inp._t); inp._t = setTimeout(savePlanNote, 500); });
      inp.addEventListener('blur', () => { clearTimeout(inp._t); savePlanNote(); });
    });

    // "Tekið út" toggle (2026-05-25): operator can mark physical inspection done
    // without finishing the paperwork. Persists to arsskodun_customers[co].field_inspected_year.
    main.querySelectorAll('._ars-tu-toggle').forEach(btn => btn.addEventListener('click', async e => {
      e.stopPropagation();
      const coId = +btn.dataset.coId;
      if (!coId) return;
      if (!window.AppSettings || !window.AppSettings.save) { alert('Engar stillingar tiltækar'); return; }
      const curYear = new Date().getFullYear();
      const allMap = (window.AppSettings.path && window.AppSettings.path(STORAGE_KEY)) || {};
      const entry = allMap[String(coId)] || {};
      // Lesið af SÝNDU stöðunni (c._ars), ekki hráu stillingunni — annars gerði fyrsti
      // smellur á sjálfvirkt kveikt merki ekkert sýnilegt (hann setti bara handvirka gildið).
      const _cRow = (_cache.list || []).find(x => +x.id === coId);
      // 23.12.2026: félag sem er í vinnslu af því að tæki var sótt og reikningurinn er eftir (476 `skilad`) er líka kveikt —
      // annars setti fyrsti smellur bara handvirka merkið og sá annar slökkti.
      const isCurrentlyMarked = +(((_cRow && _cRow._ars) || entry).field_inspected_year) === curYear
        || !!(window.IVinnslu && IVinnslu.skilad && IVinnslu.skilad(coId) > 0)
        || !!(window.IVinnslu && IVinnslu.hafidAr && IVinnslu.hafidAr(coId) > 0);   // úttekt sem hófst í fyrra og er órukkuð er líka kveikt
      // -1 = handvirkt SLÖKKT. Áður 0, en 0 er ógreinanlegt frá „aldrei snert" og
      // sjálfvirka merkið hefði kveikt aftur við næstu hleðslu — notandinn hefði ekki
      // getað slökkt á því.
      const newVal = isCurrentlyMarked ? -1 : curYear;
      /* 21.10.2026 — Agnar: „ef maður ætlar að taka af í vinnslu … þá ætti að koma
       * viðvörun … að það séu ennþá tæki á verkstæði … og hlekkur á þann stað".
       * Sama fall og takkinn á prófílnum og ✕ Afmerkja á borðinu kalla — eitt
       * orðalag, einn hlekkur, ein leið til að merkja tækin sótt. */
      if (isCurrentlyMarked) {
        try { if (window.IVinnslu && !(await IVinnslu.spyrjaAdurEnTekidAf(coId))) return; } catch (_) {}
      }
      btn.disabled = true;
      // RACE-LAGFÆRING (2026-07-15): áður var ÖLL arsskodun_customers taflan skrifuð
      // úr gömlum lestri (`allMap`) → hak á einni röð gat yfirskrifað nýlega breytingu
      // á annarri röð. Nú er AÐEINS þessi færsla skrifuð (AppSettings.save djúp-merge-ar),
      // svo raðir stangast ekki á.
      const ok = await window.AppSettings.save({ [STORAGE_KEY]: { [String(coId)]: { field_inspected_year: newVal } } });
      if (!ok) { alert('Vista mistókst'); btn.disabled = false; return; }
      // Update local cache so re-render picks up the change without a full reload
      const c = _cache.list.find(x => x.id === coId);
      if (c) c._ars = Object.assign({}, c._ars || {}, { field_inspected_year: newVal });
      // 01.10.2026: render() ríf 700+ röðum og 187/267 sprauta svo ár-dálkum
      // sem hækka töfluna undir skruninu. Hak á „Í vinnslu" má aðeins snerta
      // þennan hnapp — sama regla og .ut-check á tækjaröð.
      try { if (window.__hakHopp && __hakHopp.bump) __hakHopp.bump('hak'); } catch (_) {}
      const marked = newVal === curYear;
      btn.disabled = false;
      btn.classList.toggle('on', marked);
      btn.title = marked
        ? 'Í vinnslu (skýrslugerð) — smelltu til að hreinsa'
        : 'Merkja sem Í vinnslu (skýrsla/reikningur eftir)';
      if (!btn.classList.contains('_chk') && !btn.querySelector('svg')) {
        btn.textContent = marked ? '✓ Í vinnslu' : '☐ Í vinnslu';
        btn.style.border = marked ? '1px solid #60a5fa' : '1px solid var(--brd2)';
        btn.style.background = marked ? '#dbeafe' : 'var(--surface)';
        btn.style.color = marked ? 'var(--brand)' : 'var(--ink2)';
      }
    }));

    // Skrun og fókus aftur á sinn stað — sama tifi og teikningin, svo ekkert hopp sjáist.
    try { _skrunarar.forEach(([el, t, l]) => { if (el && el.isConnected) { if (t) el.scrollTop = t; if (l) el.scrollLeft = l; } }); } catch (_) {}
    // 23.09.2026 (Agnar: „stoppa þetta hopp og skopp þegar maður ýtir á eitthvað … meðan það er að reloadast"):
    // ein endurstilling í sama tifi DUGÐI EKKI. MÆLT á lifandi borði: skrunstaðan fór 2.200 → 2.959 px (759 px
    // hopp) við eina endurteikningu, og innihaldshæðin datt úr 4.705 í 3.967 px á meðan. Ástæðan er ÁSYNKRÓN:
    // 187/267 sprauta ár-dálkum og akstur-merkjum inn EFTIR teikninguna og hæð raðanna breytist þá undir
    // skrunstöðunni. Hún er því sett aftur í nokkur skipti á meðan það sest — og HÆTT UM LEIÐ og notandinn
    // snertir skrunið sjálfur (wheel/touch/lykill), svo þetta togi aldrei á móti honum.
    try {
      let haetta = false;
      const haettaVid = () => { haetta = true; };
      ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(t => window.addEventListener(t, haettaVid, { once: true, passive: true }));
      const aftur = () => {
        if (haetta) return;
        try { _skrunarar.forEach(([el, t]) => { if (el && el.isConnected && t && Math.abs(el.scrollTop - t) > 2) el.scrollTop = t; }); } catch (_) {}
      };
      requestAnimationFrame(aftur);
      setTimeout(aftur, 180);
      setTimeout(() => { aftur(); ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(t => window.removeEventListener(t, haettaVid)); }, 420);
    } catch (_) {}
    if (_tblSkrun) { try { const t = main.querySelector('._ars-tblscroll'); if (t) { t.scrollLeft = _tblSkrun[0]; t.scrollTop = _tblSkrun[1]; } } catch (_) {} }
    if (_fokus) {
      try {
        let el = _fokus.id ? main.querySelector('#' + (window.CSS && CSS.escape ? CSS.escape(_fokus.id) : _fokus.id)) : null;
        if (!el && _fokus.kl) {
          const kl = '.' + (window.CSS && CSS.escape ? CSS.escape(_fokus.kl) : _fokus.kl);
          el = (_fokus.co && (main.querySelector(kl + '[data-co="' + _fokus.co + '"]') || main.querySelector(kl + '[data-co-id="' + _fokus.co + '"]'))) || null;
        }
        if (el && el.focus) {
          el.focus({ preventScroll: true });
          if (_fokus.s != null && el.setSelectionRange) { try { el.setSelectionRange(_fokus.s, _fokus.e); } catch (_) {} }
        }
      } catch (_) {}
    }
    if (keepSearchFocus) {
      const fresh = main.querySelector('#_ars-search');
      if (fresh) {
        fresh.focus();
        try {
          fresh.setSelectionRange(selStart ?? fresh.value.length, selEnd ?? fresh.value.length);
        } catch (_) { /* type=search may not allow setSelectionRange in some browsers */ }
      }
    }

    // Fasti Númer-glugginn fær hnitin sín eftir að hnappurinn er kominn í DOM.
    if (_pnrOpen) _pnrPlace();
  }

  // ── Print the currently-filtered list ─────────────────────────────────────
  // Prints exactly what filteredSorted() returns (same search + status + month
  // filters and sort the user sees), as a clean A4-landscape worklist.
  // Prenta EINN aksturslista (1/2/3) í póstnúmeraröð svo hver bílstjóri fái sitt blað.
  // n=0 → allir listar saman. Endurnýtir printList()/filteredSorted(): setur stöðuna
  // tímabundið (akstur-sía + póstnúmera-röðun, heill listi óháð völdum mánuði/leit/
  // póstnúmera-síu), prentar, og SKILAR stöðunni óbreyttri — skjárinn hreyfist ekki og
  // ekkert er vistað (OUT-hlið; brýtur ekki ALLTAF-LEYFA-VISTUN).
  function printAksturList(n) {
    n = +n || 0;
    const snap = {
      status: state.status, sortCol: state.sortCol, sortDir: state.sortDir, sort: state.sort,
      months: state.months, search: state.search, postnr: state.postnr, _akOnly: state._akOnly
    };
    try {
      state.status  = 'akstur';
      state._akOnly = (n >= 1 && n <= 3) ? n : 0;
      state.sortCol = 'postnumer'; state.sortDir = 'asc'; state.sort = 'postnumer';
      state.months  = [];            // heill aksturslisti — ekki bundinn við valinn mánuð
      state.search  = '';
      state.postnr  = null;          // engin póstnúmera-sía — öll númer í röð
      printList({ compact: true });  // þjappaða aksturslista-sniðið; filteredSorted() les stöðuna synchronous
    } finally {
      Object.assign(state, snap);    // skila nákvæmlega fyrri stöðu (skjár + localStorage óbreytt)
    }
  }

  // opts.compact = þjappaða aksturslista-sniðið (skoðanaár í einn reit, ✈ Ferðanóta-
  // dálkur, Tæki í skjá-sniðinu). Reglulega „Prenta lista" (smellur → Event, ekki
  // {compact:true}) heldur fulla blaðinu óbreyttu.
  function printList(opts) {
    const compact = !!(opts && opts.compact === true);
    const arr = filteredSorted();
    if (!arr.length) { alert('Engin fyrirtæki í listanum til að prenta.'); return; }
    const curYear = new Date().getFullYear();
    const curMonth = new Date().getMonth() + 1;
    const filterLabel = (state.months && state.months.length)
      ? monthFilterLabel(curYear)
      : (state.status === 'done'        ? `Búið ${curYear}`
       : state.status === 'pending'     ? 'Á eftir + sleppt'
       : state.status === 'pending2026' ? `Eftir ${curYear}`
       : state.status === 'aeftir'      ? 'Á eftir áætlun'
       : state.status === 'suspect'     ? 'Óvíst — líklega óvart í þjónustu'
       : state.status === 'entaeki'     ? 'Engin tæki skráð'
       : state.status === 'misraemi'    ? 'Stemmir ekki — prófíll ≠ skýrsla/reikningur'
       : state.status === 'ivinnslu'    ? 'Í vinnslu'
       : state.status === 'akstur'      ? ('Aksturslisti' + ((+state._akOnly >= 1 && +state._akOnly <= 3) ? (' ' + state._akOnly + ' · póstnúmeraröð') : ''))
       : state.status === 'never'       ? 'Aldrei skoðað'
       : state.status === 'skipped2025' ? 'Slepptir í fyrra'
       : state.status === 'priority'    ? 'Forgangur'
       : `Allir mánuðir ${curYear}`);
    const pnrNote = (!state.search.trim() && state.postnr !== null) ? ` · ${esc(postnrFilterLabel())}` : '';
    const searchNote = (state.search.trim() ? ` · leit: “${esc(state.search.trim())}”` : '') + pnrNote;

    // 01.10.2026 (Agnar prentaði október í skammsniði): prentið líkist skjánum — „nota frekar þessa liti", „það má
    // þétta vel ársgluggana 4", „taka burtu áætlaðar upphæðir", „taka burtu Akstur, Forg., GÓ … ferðanótu" og „minnka
    // Staða 2026 í helst bara litað merki". Ársflísar og stöðuplata eru LESNAR úr röðinni á skjánum (187/153 reikna
    // ástandið úr skýrslum, reikningum, gap-flöggum og klarad-pörum), svo prentið segir aldrei annað en skjárinn;
    // röð sem er ekki teiknuð fellur á yearInfo() og sömu stöðurök og áður. Skoðun-dálkurinn er falinn þegar allar
    // raðir eru í sama mánuði (sían segir mánuðinn í hausnum).
    const _manudir = new Set(arr.map(c => +((c._ars || {}).inspect_month) || 0));
    const synaSkodun = _manudir.size > 1;
    const AR = (window.InserviceRowReports && window.InserviceRowReports.YEARS) || Ar.kassar().map(String);
    const skjaRod = (id) => document.querySelector('tr._ars-row[data-co-id="' + id + '"]');
    const arFraSkja = (tr) => {
      const tds = tr ? tr.querySelectorAll('td[data-yrcell]') : [];
      if (!tds.length) return null;
      return Array.prototype.map.call(tds, (td) => {
        const a = td.querySelector('._yr'), k = a ? String(a.className) : '';
        return {
          st: /\bboth\b/.test(k) ? 'both' : /\binv-only\b/.test(k) ? 'inv' : /\bpenda\b/.test(k) ? 'penda' : /\bnow\b/.test(k) ? 'now' : /\bon\b/.test(k) ? 'on' : 'tomt',
          rep: !!td.querySelector('u > i.rep'), inv: !!td.querySelector('u > i.inv'),
          tit: (a && a.getAttribute('title')) || '',
        };
      });
    };
    const ST_LABEL = { late: 'Á eftir', skip: 'Sleppt', work: 'Í vinnslu', plan: 'Á dagskrá', done: 'Skoðað ' + curYear, off: 'Ekki í þjónustu', none: 'Óvíst' };
    const stNotad = new Set();
    // Brunastál-litir skjásins (393 / 153 ._yr, ._st) — sömu málmgljáar á pappír
    const LIT = {
      SILVER: 'linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%)',
      GREEN: 'linear-gradient(145deg,#010d05 0%,#06331a 20%,#0e5a2e 43%,#16783f 53%,#073a1d 74%,#010f06 100%)',
      RED: 'linear-gradient(145deg,#0d0102 0%,#380506 20%,#6c0d10 43%,#971515 53%,#420607 74%,#100102 100%)',
      GOLD: 'linear-gradient(145deg,#171001 0%,#3d2b05 20%,#8a6410 43%,#8f6a0c 53%,#5a3f07 74%,#171001 100%)',
      BLUE: 'linear-gradient(145deg,#040d18 0%,#0b2440 20%,#154a7d 43%,#2f7fc9 53%,#0d2b4c 74%,#040d18 100%)',
      INV: 'linear-gradient(145deg,#5a86e0 0%,#2f5fe0 42%,#1a3a8c 72%,#2d55c4 100%)',
      GRAPHITE: 'linear-gradient(180deg,#3d4048 0%,#1c1e23 100%)',
    };
    const rows = arr.map((c, i) => {
      const ars = c._ars || {};
      const m = +ars.inspect_month || 0;
      const lastYr = +ars.last_year_inspected || 0;
      const fieldYr = +ars.field_inspected_year || 0;
      // Mirror the on-screen "${curYear}" status dot exactly (same flags,
      // colours and meaning) so the printed list matches what's on screen.
      const isDone = isDoneYear(c, curYear);
      // 15.12.2026: sama víðari Í vinnslu-regla og flipinn sjálfur (476 IVinnslu.er) — ekki aðeins geymda flaggið.
      const isFieldOnly = !isDone && ((window.IVinnslu && IVinnslu.er) ? !!IVinnslu.er(c.id) : fieldYr === curYear);
      const isSkipped = !isDone && !isFieldOnly && isSkippedLastYear(c, curYear);
      const isOverdue = !isDone && !isFieldOnly && !isSkipped && (m > 0 && m <= curMonth);
      const statusLabel = isDone ? ('Skoðað ' + curYear)
        : (isFieldOnly ? 'Í skýrslugerð'
        : (isSkipped ? ('Sleppt · síðast ' + lastYr)
        : (isOverdue ? 'Útrunnið' : 'Á dagskrá')));
      const phone = [c.simi, c.farsimi].filter(Boolean).join(' / ');
      // '23–'26 úttektarskýrslu-staða — SAMA uppspretta og aðallistinn (patch 187),
      // svo prentaði listinn passar við það sem er á skjánum.
      const yi = (window.InserviceRowReports && window.InserviceRowReports.yearInfo) ? window.InserviceRowReports.yearInfo(c) : {};
      const tr = skjaRod(c.id), skjaAr = arFraSkja(tr);
      const arHtml = AR.map((y, j) => {
        const sk = skjaAr && skjaAr[j], info = yi[y] || {};
        const st = sk ? sk.st : (info.has ? 'both' : (info.due ? 'penda' : 'tomt'));
        const rep = sk ? sk.rep : !!info.has, inv = sk ? sk.inv : !!info.reik;
        return `<span class="pyw" title="${esc((sk && sk.tit) || y)}"><span class="py py-${st}">${y.slice(-2)}</span><span class="pyd"><i class="${rep ? 'rep' : ''}"></i><i class="${inv ? 'inv' : ''}"></i></span></span>`;
      }).join('');
      const stEl = tr && tr.querySelector('span._st');
      let stK = '';
      if (stEl) { const mm = String(stEl.className).match(/_st--(\w+)/); stK = mm ? mm[1] : ''; }
      if (!stK) stK = isDone ? 'done' : isFieldOnly ? 'work' : isSkipped ? 'skip' : isOverdue ? 'late' : 'plan';
      stNotad.add(stK);
      const stTitill = (stEl && stEl.textContent.trim()) || statusLabel;
      const nameCell = `<td><strong>${esc(c.nafn || '')}</strong>${c.kennitala ? `<div class="kt">kt. ${esc(fmtKt(c.kennitala))}</div>` : ''}</td>`;
      return compact ? `<tr>
        <td class="num">${i + 1}</td>
        ${nameCell}
        <td>${esc(c.heimilisfang || '')}</td>
        <td class="nowrap">${esc(phone)}</td>
        <td class="c taeki">${eqTrioHtml(ars.equipment, 'screen') || ''}</td>
        <td class="nota">${c.plan_note ? '✈ ' + esc(c.plan_note) : ''}</td>
        <td class="c">${esc(MONTHS_IS_SHORT[m - 1] || '—')}</td>
        <td class="chk"><span class="box"></span></td>
      </tr>` : `<tr>
        <td class="num">${i + 1}</td>
        <td class="nm"><div class="nmw"><strong>${esc(c.nafn || '')}</strong></div>${(c.kennitala || phone) ? `<div class="kt">${c.kennitala ? 'kt. ' + esc(fmtKt(c.kennitala)) : ''}${c.kennitala && phone ? ' · ' : ''}${esc(phone)}</div>` : ''}</td>
        <td class="yrs">${arHtml}</td>
        <td class="adr"><div class="adrw">${esc(c.heimilisfang || '')}</div></td>
        ${synaSkodun ? `<td class="c">${esc(MONTHS_IS_SHORT[m - 1] || '—')}</td>` : ''}
        <td class="c taeki">${eqTrioHtml(ars.equipment, 'screen') || ''}</td>
        <td class="c stm"><span class="pst pst-${stK}" title="${esc(stTitill)}"></span></td>
        <td class="fyll"></td>
      </tr>`;
    }).join('');

    const win = window.open('', '_blank');
    if (!win) { alert('Leyfðu sprettiglugga til að prenta.'); return; }
    const logo = (window.SlokkLogo && SlokkLogo.imgHtml) ? SlokkLogo.imgHtml({ heightPx: 46, alt: 'Slökkvitæki ehf' }) : '';
    const dateStr = new Date().toLocaleDateString('is-IS');
    win.document.write(`<!doctype html><html lang="is"><head><meta charset="utf-8"><title>Fyrirtæki í Þjónustu — ${esc(filterLabel)}</title>
<style>
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body.portrait table { font-size: 12px; }
  body.portrait th, body.portrait td { padding: 4px 5px; }
  body { font-family: 'IBM Plex Sans', system-ui, Arial, sans-serif; color:#0f172a; margin:0; padding:18px; }
  .hd { display:flex; justify-content:space-between; align-items:flex-start; border-bottom:2px solid #0f172a; padding-bottom:10px; margin-bottom:12px; }
  .hd h1 { margin:0; font-size:18px; }
  .hd .sub { font-size:12px; color:#475569; margin-top:3px; }
  .hd .meta { text-align:right; font-size:11px; color:#64748b; }
  table { width:100%; border-collapse:collapse; font-size:11px; }
  th, td { padding:5px 7px; border-bottom:1px solid #e2e8f0; text-align:left; vertical-align:top; }
  th { background:#f1f5f9; font-size:9.5px; text-transform:uppercase; letter-spacing:.04em; color:#475569; border-bottom:1.5px solid #cbd5e1; }
  td.num, td.c { text-align:center; color:#64748b; }
  td.r { text-align:right; font-variant-numeric:tabular-nums; }
  td.nowrap { white-space:nowrap; }
  .kt { font-size:9.5px; color:#94a3b8; font-family:monospace; }
  td.st { white-space:nowrap; }
  th.c { text-align:center; }
  :root { --ink1:#0f172a; --ink3:#94a3b8; }
  tbody tr { page-break-inside: avoid; }
  /* fóturinn aðeins í lokin — sem table-footer-group endurtók Chrome hann neðst á HVERRI síðu („Samtals 46" undir röð 42) */
  tfoot { display: table-row-group; }
  /* ársflísar — litir skjásins (393/153 ._yr), þjappaðar: 22 px í stað fjögurra dálka */
  td.yrs { white-space:nowrap; padding:4px 3px; text-align:center; }
  .pyw { display:inline-flex; flex-direction:column; align-items:center; gap:2px; margin:0 1px; vertical-align:middle; }
  .py { display:inline-flex; align-items:center; justify-content:center; width:22px; height:14px; border-radius:3px; font-family:"JetBrains Mono",ui-monospace,monospace; font-size:8.5px; font-weight:700; border:1px solid #d7dbe2; background:${LIT.SILVER}; color:#8a93a3; }
  .py-on { color:#3a4250; border-color:#cfd5de; }
  .py-both { background:${LIT.GREEN}; border-color:rgba(52,168,98,.45); color:#fff; }
  .py-now { background:${LIT.RED}; border-color:rgba(190,32,28,.55); color:#fff; }
  .py-penda { background:${LIT.GOLD}; border-color:rgba(190,150,60,.5); color:#fff; }
  .py-inv { background:${LIT.INV}; border-color:#12296b; color:#fff; }
  .pyd { display:flex; gap:2px; }
  .pyd i { width:3px; height:3px; border-radius:50%; background:#dde1e7; }
  .pyd i.rep { background:#1f9d57; }
  .pyd i.inv { background:#2f5fe0; }
  td.taeki { white-space:nowrap; }
  /* 01.10.2026 (Agnar: „geturðu þétt þetta betur — of mikið bil á milli"): taflan dreifði afgangsplássinu á ALLA
     dálka. Nú sitja dálkarnir þétt (width:1%) og afgangurinn fer í ósýnilega fyllidálkinn aftast. Nafn og
     heimilisfang hafa fasta hámarksbreidd og brotna í tvær línur — röðin er hvort eð er tvær línur (nafn + kt). */
  table.full th, table.full td { width:1%; padding-left:5px; padding-right:5px; }
  table.full th.fyll, table.full td.fyll { width:auto; padding:0; }
  table.full td.nm .nmw { width:15em; }
  table.full td.adr .adrw { width:16em; }
  table.full td.yrs, table.full td.taeki, table.full td.stm, table.full td.num { white-space:nowrap; }
  table.full td.taeki ._ars-eqtrio { gap:6px !important; }
  table.full .kt { white-space:nowrap; }
  /* staðan: aðeins litaða platan (Agnar), skýringin í hausnum */
  td.stm { text-align:center; width:30px; }
  .pst { display:inline-block; width:18px; height:11px; border-radius:3px; border:1px solid rgba(20,24,34,.16); background:${LIT.SILVER}; vertical-align:middle; }
  .pst-done { background:${LIT.GREEN}; border-color:rgba(52,168,98,.45); }
  .pst-work { background:${LIT.BLUE}; border-color:rgba(60,120,200,.45); }
  .pst-plan { background:${LIT.GRAPHITE}; border-color:#000; }
  .pst-skip { background:${LIT.GOLD}; border-color:rgba(190,150,60,.5); }
  .pst-late { background:${LIT.RED}; border-color:rgba(190,32,28,.55); }
  .leg { display:flex; flex-wrap:wrap; align-items:center; gap:4px 12px; margin-top:6px; font-size:10px; color:#475569; }
  .leg > span { display:inline-flex; align-items:center; gap:4px; }
  .leg .pyd { display:inline-flex; }
  tbody tr:nth-child(even) td { background:#fafbfc; }
  tfoot td { font-weight:700; border-top:2px solid #0f172a; background:#fff; }
  .toolbar { margin-bottom:12px; }
  .toolbar button { padding:8px 16px; font-size:13px; border:none; border-radius:7px; cursor:pointer; font-weight:600; margin-right:6px; }
  .toolbar .p { background:#dc2626; color:#fff; }
  .toolbar .x { background:#f1f5f9; color:#334155; }
  .toolbar .o { background:#e2e8f0; color:#334155; }
  .toolbar .o.act { background:#0f172a; color:#fff; }
  .toolbar .lbl { font-size:12px; color:#64748b; margin:0 4px 0 8px; align-self:center; }
  @media print { .toolbar { display:none; } body { padding:0; } }
  ${compact ? `
  table { font-size:12px; }
  th, td { padding:6px 8px; }
  tbody tr { page-break-inside: avoid; }
  td.taeki { text-align:center; font-weight:700; letter-spacing:.02em; }
  td.nota { font-size:10.5px; color:#334155; max-width:240px; line-height:1.2; white-space:normal; }
  th.chk, td.chk { text-align:center; width:70px; }
  td.chk .box { display:inline-block; width:16px; height:16px; border:1.5px solid #64748b; border-radius:4px; vertical-align:middle; }
  ` : ''}
</style>
<style id="pgstyle">@page { size: A4 landscape; margin: 12mm; }</style></head><body class="landscape">
  <div class="toolbar">
    <button class="p" onclick="window.print()">🖨 Prenta</button>
    <span class="lbl">Snið:</span>
    <button class="o" id="btn-ls" onclick="setOrient('landscape')">Langsnið</button>
    <button class="o" id="btn-pt" onclick="setOrient('portrait')">Skammsnið</button>
    <button class="x" onclick="window.close()">Loka</button>
  </div>
  <div class="hd">
    <div>
      <h1>${compact ? '🚗 Aksturslisti' : 'Fyrirtæki í Þjónustu'}</h1>
      <div class="sub">${compact
        ? `<strong>${esc(filterLabel)}</strong> · ${arr.length} stopp &nbsp;·&nbsp; Bílstjóri: ______________`
        : `Sía: <strong>${esc(filterLabel)}</strong>${searchNote} · ${arr.length} fyrirtæki`}</div>
      ${compact ? '' : `<div class="leg">${['late', 'skip', 'work', 'plan', 'done', 'off', 'none'].filter(k => stNotad.has(k)).map(k => `<span><span class="pst pst-${k}"></span>${esc(ST_LABEL[k])}</span>`).join('')}<span><span class="pyd"><i class="rep"></i></span>skýrsla</span><span><span class="pyd"><i class="inv"></i></span>reikningur</span></div>`}
    </div>
    <div class="meta">${logo}<div style="margin-top:4px">Slökkvitæki ehf · ${dateStr}</div></div>
  </div>
  <table class="${compact ? 'akl' : 'full'}">
    <thead><tr>${compact ? `
      <th class="num">#</th><th>Fyrirtæki</th>
      <th>Heimilisfang</th><th>Sími</th>
      <th class="c">Tæki (SLT·BSL·RS)</th>
      <th title="Sameiginlegur minnispunktur — sami texti og ✍ Athugasemd á fyrirtækjasíðunni og Minnispunktur á Verkstæði. Vistast á fyrirtækinu og fylgir öllum vélum.">✈ Nóta</th>
      <th class="c">Mán.</th>
      <th class="c chk">✓ Búið</th>` : `
      <th class="num">#</th><th>Fyrirtæki</th>
      <th class="c">'${AR[0].slice(-2)}–'${AR[AR.length - 1].slice(-2)}</th>
      <th>Heimilisfang</th>
      ${synaSkodun ? '<th class="c">Skoðun</th>' : ''}
      <th class="c">Tæki</th>
      <th class="c" title="Staða ${curYear}">${curYear}</th>
      <th class="fyll"></th>`}
    </tr></thead>
    <tbody>${rows}</tbody>
    <tfoot><tr>${compact
      ? `<td></td><td>Samtals ${arr.length} stopp</td><td colspan="6"></td>`
      : `<td></td><td colspan="${synaSkodun ? 7 : 6}">Samtals ${arr.length} fyrirtæki</td>`}</tr></tfoot>
  </table>
  <script>
    function setOrient(o){
      document.getElementById('pgstyle').textContent='@page{ size:A4 '+o+'; margin:12mm }';
      document.body.className=o;
      document.getElementById('btn-ls').classList.toggle('act', o==='landscape');
      document.getElementById('btn-pt').classList.toggle('act', o==='portrait');
    }
    setOrient('landscape');
  <\/script>
</body></html>`);
    win.document.close();
  }

  function attCount(coId) {
    const attsAll = (window.AppSettings && window.AppSettings.path && window.AppSettings.path('company_attachments')) || {};
    return (attsAll[String(coId)] || []).length;
  }

  // ── ❓ Óvíst — triage-listi (2026-07-17, ósk Agnars) ────────────────────────
  // Hvert fyrirtæki fær SÖNNUNAR-MERKI (skýrslu-ár úr Drive-hryggnum · 🆕 nýtt
  // á árinu · 🧯 bara tæki · ⬜ engin gögn) + „⬇ Úr þjónustu" takka sem færir
  // það niður í Allir viðskiptavinir (er_i_thjonustu=false + subscribed=false —
  // afturkræft á fyrirtækjasíðunni). Hjálpar við að fact-checka listann hægt
  // og örugglega, eitt í einu.
  function suspectVerdict(c) {
    const yrs = (c._ars && c._ars._docYears) || [];
    const maxYr = yrs.length ? Math.max(...yrs) : 0;
    const units = ((c._ars && c._ars._units) || []).length || +((c._ars && c._ars._unit_count) || 0);
    const isNew = c.created_at && String(c.created_at) >= Ar.nu() + '-01-01';
    // 10.09.2026 (Agnar: „dettur alltaf aftur í rugl") — SYSTURSTAÐUR FYRST.
    // Félag án tækja er ekki sjálfkrafa gat. Beri systurstaður (sama rekstrarfélag
    // eða sama kennitala) tækin er talan 0 RÉTT og skýrð. Þetta merki er það sem
    // greinir Center Hótel Hlaðvarpinn / Vélrás Gullhella / Klettagarðar frá þeim
    // sem raunverulega vantar tækjaskrá — Agnar á að sjá muninn, ekki spyrja.
    const sysT = +((c._ars && c._ars._sysTaeki) || 0);
    if (sysT > 0) {
      const stadir = (c._ars && c._ars._sysStadir) || [];
      return { key: 'systur', glabel: '🏢 Systurstaður — tækin á hinum stöðunum', badge: `🏢 Systurstaður — tækin á hinum stöðunum (${sysT})`, color: '#155e75', bg: '#cffafe',
        hint: 'Engin tæki á ÞESSUM stað, en systurstaðir sama rekstrarfélags/kennitölu bera ' + sysT + ' tæki: ' + stadir.join(' · ') + '. Talan 0 er rétt hér.' };
    }
    // 2026-07-29: brunakerfis-skýrsla sannar að kúnninn sé raunverulegur, en
    // hún er ÖNNUR þjónusta — merkið segir það hreint út í stað þess að láta
    // líta út fyrir að slökkvitækin hafi verið skoðuð.
    // 10.09.2026: LÍKA virk brunakerfis-áskrift (c._bru) þegar staðurinn á engin
    // slökkvitæki — „á kerfi, ekki slökkvitæki" er skýring, ekki gat.
    const bYrs = (c._ars && c._ars._bruYears) || [];
    if (bYrs.length || (!units && c._bru)) {
      const bMax = bYrs.length ? Math.max(...bYrs) : 0;
      return { key: 'brunakerfi', glabel: '🚨 Brunakerfi — engin slökkvitæki', badge: `🚨 Brunakerfi${bMax ? ' ' + bMax : ''} — engin slökkvitæki`, color: '#9a3412', bg: '#ffedd5',
        hint: bYrs.length
          ? 'Í brunakerfisþjónustu (skýrslur ' + bYrs.join(', ') + ') en ENGIN úttektarskýrsla fyrir slökkvitæki. Önnur þjónusta — ekki sönnun um slökkvitækjaskoðun.'
          : 'Skráður í brunakerfisþjónustu (brunakerfi_customers) en á engin slökkvitæki. Önnur þjónusta — ekki sönnun um slökkvitækjaskoðun.' };
    }
    if (maxYr >= Ar.nu() - 1) return { key: 'skyrsla', glabel: '📄 Skýrsla til — vantar bara tækjaskrá/merkingu', badge: `📄 Skýrsla ${maxYr} til`, color: '#166534', bg: '#dcfce7', hint: 'Alvöru þjónustukúnni — skýrsla ' + yrs.join(', ') + ' í skjalakerfinu. Vantar bara mánuð/merkingu.' };
    if (maxYr > 0) return { key: 'gomul', glabel: '📁 Gömul saga — ekkert nýlegt', badge: `📁 Gömul saga (síðast ${maxYr})`, color: '#92400e', bg: '#fef3c7', hint: 'Skýrslur ' + yrs.join(', ') + ' — ekkert síðan. Dottinn úr þjónustu eða gleymdur?' };
    if (units > 0) return { key: 'taeki', glabel: '🧯 Bara tæki — engin skýrsla', badge: `🧯 Bara tæki (${units})`, color: '#7c3aed', bg: '#ede9fe', hint: 'Engin skýrsla nokkru sinni — bara sjálfvirk tæki á nafninu. Óvíst hvort þau eru raunveruleg.' };
    // 10.09.2026 — ÞETTA ER GATIÐ. Engin tæki, engin skýrsla, enginn systurstaður,
    // ekkert brunakerfisskjal: staðurinn fer aldrei á aksturslista og verður ALDREI
    // RUKKAÐUR, því hann sést hvergi. Merkið segir hvað er að í stað þess að fela það.
    // „🆕 nýtt" (handvirk merking eða stofnað á árinu) er BÆTT VIÐ, ekki sett í staðinn —
    // áður át það merkið og öll félögin litu eins út, líka þau sem voru mánuðum gömul.
    // 2026-07-23 (ósk Agnars): handvirka „Nýtt"-merkingin (arsskodun_customers.nytt_manual)
    // opnar mánaðarval á fyrirtækjasíðunni.
    const nyttM = !!(c._ars && c._ars.nytt_manual);
    const nyttTxt = nyttM ? ' · 🆕 merkt nýtt' : (isNew ? ' · 🆕 stofnað ' + String(c.created_at).slice(0, 10) : '');
    return { key: 'entaeki', glabel: '⚠ Engin tæki skráð — kemst hvorki á aksturslista né í rukkun', badge: '⚠ Engin tæki skráð' + nyttTxt, color: '#b91c1c', bg: '#fee2e2',
      hint: 'Engin tæki á prófílnum, engin úttektarskýrsla, enginn systurstaður með tæki og ekkert brunakerfisskjal. '
        + 'Staðurinn kemst hvorki á aksturslista né í rukkun fyrr en tækjaskráin er sett inn — eða hann tekinn úr þjónustu.' };
  }
  function renderSuspectList(arr) {
    const groups = {};
    arr.forEach(c => { const v = suspectVerdict(c); (groups[v.key] = groups[v.key] || { v, list: [] }).list.push(c); });
    // 10.09.2026 — ORDER er AÐEINS RÖÐUN, aldrei sía. Hér stóð
    // `ORDER.filter(k => groups[k])` með ORDER = ['ekkert','taeki','gomul','nytt','skyrsla'];
    // lykillinn `brunakerfi` var aldrei í listanum, svo JM Veitingar ehf (585) hvarf
    // ÞÖGULT af Óvíst-listanum — nákvæmlega einkennið („sjást hvergi") sem verkið átti
    // að laga, í kóðanum sem átti að sýna það. Nú fer allt sem ORDER nefnir ekki aftast.
    const ORDER = ['entaeki', 'systur', 'brunakerfi', 'ekkert', 'taeki', 'gomul', 'nytt', 'skyrsla'];
    const KEYS = ORDER.filter(k => groups[k]).concat(Object.keys(groups).filter(k => !ORDER.includes(k)));
    const _alls = arr.length;
    return `
      <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:11px 14px;margin-bottom:12px;font-size:12.5px;color:#92400e">
        <b>${_alls}</b> fyrirtæki — hvert og eitt talið hér að neðan. Merkin sýna hvaða sönnunargögn fundust:
        <b>⚠ Engin tæki skráð</b> = raunverulegt gat (kemst hvorki á aksturslista né í rukkun) ·
        <b>🏢 Systurstaður</b> og <b>🚨 Brunakerfi</b> = talan 0 er rétt og skýrð.
        „⬇ Úr þjónustu" færir fyrirtæki niður í Allir viðskiptavinir (afturkræft — kveikt aftur á fyrirtækjasíðunni).
      </div>
      ${KEYS.map(k => {
        const g = groups[k];
        return `
        <div style="margin-bottom:16px">
          <div style="display:flex;align-items:center;gap:9px;margin-bottom:7px">
            <span style="background:${g.v.bg};color:${g.v.color};font-size:12px;font-weight:800;padding:4px 11px;border-radius:99px">${g.v.glabel || g.v.badge.replace(/ \d{4}.*$/, '')} · ${g.list.length}</span>
            <span style="font-size:11.5px;color:var(--ink3)">${esc(g.v.hint)}</span>
          </div>
          <div style="background:var(--surface);border:1px solid var(--brd);border-radius:10px;overflow:hidden">
            ${g.list.map(c => {
              const v = suspectVerdict(c);
              return `
              <div style="display:flex;align-items:center;gap:10px;padding:9px 13px;border-bottom:1px solid var(--brd);flex-wrap:wrap">
                <a href="#" class="_ars-open" data-co-id="${c.id}" style="font-size:13.5px;font-weight:700;color:var(--ink1);text-decoration:none;border-bottom:1px dotted var(--brd2)">${esc(c.nafn)}</a>
                <span style="font-size:11px;color:var(--ink3);font-family:ui-monospace,monospace">${esc(c.kennitala || 'kt vantar')}</span>
                <span style="background:${v.bg};color:${v.color};font-size:10.5px;font-weight:700;padding:2px 9px;border-radius:99px">${v.badge}</span>
                <span style="flex:1"></span>
                <button class="_ars-unsvc" data-co-id="${c.id}" type="button" style="font-size:11.5px;font-weight:700;padding:6px 11px;border-radius:8px;border:1px solid #fca5a5;background:#fff;color:#b91c1c;cursor:pointer">⬇ Úr þjónustu</button>
              </div>`;
            }).join('')}
          </div>
        </div>`;
      }).join('')}`;
  }
  async function takeOutOfService(coId, btn) {
    const c = (_cache.byId || {})[coId] || (_cache.list || []).find(x => String(x.id) === String(coId));
    const name = c ? c.nafn : ('#' + coId);
    if (!confirm('Taka „' + name + '" úr þjónustu?\n\nFyrirtækið helst í Allir viðskiptavinir og má kveikja aftur á fyrirtækjasíðunni.')) return;
    if (btn) { btn.disabled = true; btn.textContent = '…'; }
    try {
      const SB = window.DB && DB.sb;
      // 17.09.2026: .update() kastar ekki — villan kom í .error og var aldrei lesin.
      // Áður: fyrirtækið hvarf af Óvíst-listanum og „tekið úr þjónustu" birtist þótt
      // það væri enn í þjónustu í gagnagrunninum — og kom aftur við næstu hleðslu.
      const rUpd = await SB.from('fyrirtaeki').update({ er_i_thjonustu: false }).eq('id', coId);
      if (rUpd && rUpd.error) throw rUpd.error;
      if (window.AppSettings && AppSettings.save) {
        const ok = await AppSettings.save({ [STORAGE_KEY]: { [String(coId)]: { subscribed: false, removed_from_service_at: new Date().toISOString().slice(0, 10) } } });
        // 17.09.2026: „Vista mistókst" sagði ekki hvað stóð eftir — fyrirtækið er
        // þá þegar komið úr þjónustu í fyrirtaeki, aðeins áskriftarnótan vantar.
        if (!ok) { alert(name + ' var tekið úr þjónustu, EN áskriftarnótan (dagsetning + subscribed:false) vistaðist ekki.\n\nSmelltu aftur til að reyna, eða lagaðu stöðuna á fyrirtækjasíðunni.'); if (btn) { btn.disabled = false; btn.textContent = '⬇ Úr þjónustu'; } return; }
      }
      // audit-slóð: sama override_log og ⚡-hamurinn notar. Má EKKI stöðva aðgerðina
      // — breytingin sjálf er þegar komin inn. En 17.09.2026: hún þagði líka þegar
      // slóðin glataðist, svo breytingin leit út fyrir að koma úr engu. Nú skráð.
      try {
        const rLog = await SB.from('override_log').insert({ co_id: +coId, co_nafn: name, field: 'er_i_thjonustu', old_value: 'true', new_value: 'false', page: 'arsskodun-ovist' });
        if (rLog && rLog.error) throw rLog.error;
      } catch (e) {
        try { if (window.logProblem) window.logProblem('override_log_failed', 'arsskodun-ovist co ' + coId + ': ' + String((e && e.message) || e), { severity: 'warn' }); } catch (_) {}
      }
      _cache.list = (_cache.list || []).filter(x => String(x.id) !== String(coId));
      // 14.12.2026: sami smellur af „📥 Átti sögu, hætt“ fjarlægir röðina þaðan líka — hvort heldur hún var
      // í _cache.list (Gleymt/Óvíst o.fl.) eða í _cache.exServiceAll (nýi flokkurinn) er hún nú afgreidd.
      if (_cache.exServiceAll) _cache.exServiceAll = _cache.exServiceAll.filter(x => String(x.id) !== String(coId));
      render();
      if (window.Toast && Toast.show) Toast.show('⬇ ' + name + ' tekið úr þjónustu');
    } catch (e) {
      alert('Villa: ' + (e && e.message || e));
      if (btn) { btn.disabled = false; btn.textContent = '⬇ Úr þjónustu'; }
    }
  }
  // 14.12.2026 — andhverfa takeOutOfService(), fyrir „📥 Átti sögu, hætt“: skrifar fyrirtaeki.er_i_thjonustu=true
  // BEINT (sama leið og 157 „+ Fyrirtækjaþj.“ frá í dag, sjá 81af5f79 — fyrsta OR-greinin í inService() vinnur
  // óháð removed_from_service_at/_afskrad) + hreinsar blobbið (subscribed:true, removed_from_service_at:null) svo
  // hvorug heimildin togi í sitt hvora áttina. Birtir félagið STRAX í _cache.list (buildArs endurnýtt, engin ný
  // network-sókn) svo Agnar þarf ekki að endurhlaða síðuna til að sjá það aftur á venjulegu borði.
  async function setBackInService(coId, btn) {
    const c = (_cache.byId || {})[coId] || (_cache.exServiceAll || []).find(x => String(x.id) === String(coId));
    const name = c ? c.nafn : ('#' + coId);
    if (!confirm('Setja „' + name + '" aftur í fyrirtækjaþjónustu?\n\nFyrirtækið birtist þá eins og hvert annað virkt fyrirtæki á þessari síðu.')) return;
    if (btn) { btn.disabled = true; btn.textContent = '…'; }
    try {
      const SB = window.DB && DB.sb;
      const rUpd = await SB.from('fyrirtaeki').update({ er_i_thjonustu: true }).eq('id', coId);
      if (rUpd && rUpd.error) throw rUpd.error;
      if (window.AppSettings && AppSettings.save) {
        const ok = await AppSettings.save({ [STORAGE_KEY]: { [String(coId)]: { subscribed: true, removed_from_service_at: null } } });
        if (!ok) { try { if (window.logProblem) window.logProblem('arsskodun_exservice_blob_save_failed', 'co ' + coId); } catch (_) {} }
      }
      try {
        const rLog = await SB.from('override_log').insert({ co_id: +coId, co_nafn: name, field: 'er_i_thjonustu', old_value: 'false', new_value: 'true', page: 'arsskodun-exservice' });
        if (rLog && rLog.error) throw rLog.error;
      } catch (e) {
        try { if (window.logProblem) window.logProblem('override_log_failed', 'arsskodun-exservice co ' + coId + ': ' + String((e && e.message) || e), { severity: 'warn' }); } catch (_) {}
      }
      _cache.exServiceAll = (_cache.exServiceAll || []).filter(x => String(x.id) !== String(coId));
      if (c && _cache.buildArs) {
        c.er_i_thjonustu = true;
        const enriched = _cache.buildArs(c);
        _cache.list = (_cache.list || []).filter(x => String(x.id) !== String(coId)).concat([enriched])
          .sort((a, b) => String(a.nafn || '').localeCompare(String(b.nafn || ''), 'is'));
        _cache.byId = Object.assign({}, _cache.byId, { [coId]: enriched });
      }
      render();
      if (window.Toast && Toast.show) Toast.show('✚ ' + name + ' sett aftur í þjónustu');
    } catch (e) {
      alert('Villa: ' + (e && e.message || e));
      if (btn) { btn.disabled = false; btn.textContent = '✚ Í þjónustu'; }
    }
  }

  // ── 📱 Sími/app-ham — ÞÉTT raðir: EIN lína á fyrirtæki (samþykkt mockup v2) ──
  // Röð: [nafn · 4-ára reitir · mánuður · akstur · staða]. Hvítt spjald sem
  // poppar á steel-gráa app-bakgrunninum (patch 261). Endurnýtir NÁKVÆMLEGA sömu
  // gögn og skjáborðstaflan — engin ný gagnaleiðsla:
  //   • 4-ára reitir: grænt = úttektarskýrsla skráð það ár (_ars._docYears, reiknað
  //     úr customer_documents ~216-330); gult = skoðað en skýrslu vantar
  //     (last_year_inspected / arsskodun_report_facts._report_year); grátt = ekkert.
  //   • staða: sama stState (isDoneYear/field/skip/over/queue) og renderTable.
  //   • akstur: window.ArsAkstur (arsskodun_customers[id].akstur) — sama einingar-
  //     skrif og patch 267/Bílstjóri lesa.
  // Röð-smellur opnar fyrirtækið gegnum ._ars-row-handlerinn (~1786). Skjáborðið er
  // ósnert — þetta er sér render-grein sem kviknar aðeins í mobile/app-ham.
  const _mrowAkTimers = Object.create(null);   // debounce vistunar við hraðar 0→1→2→3 smellingar
  function arsAksturOf(c) {
    const v = +((c && c._ars && c._ars.akstur)) || 0;
    return (v >= 1 && v <= 3) ? v : 0;
  }
  function _ensureArsMrowCss() {
    if (document.getElementById('_ars-mrow-css')) return;
    const s = document.createElement('style');
    s.id = '_ars-mrow-css';
    const V = '#view-arsskodun ';
    const A = 'body.appmode #view-arsskodun ';   // app-ham yfirlög (beat patch 261 .view button)
    // 14.12.2026 (Agnar: árskassarnir líka á Allir viðskiptavinir — js/patches/157): ÁÐEINS þessi EINA
    // stílblokk (grunnkassi + i.rep + i.gap, 4 línur hér fyrir neðan) þarf að ná líka yfir
    // #view-allir-vidsk, því 157 endurnotar Arsskodun.arsPerur().yrHtml BEINT (reglan "Ekki afrita
    // þessa rökfærslu") í stað þess að endurgera pilluna. V2 er sér-breyta fyrir ÞESSAR fjórar línur
    // eingöngu — restin af fallinu (._arsm-row, ._arsm-st, ._arsm-ak o.fl.) heldur áfram að nota V og
    // er ósnert, eins og Agnars regla um þetta verk segir ("ekki annars staðar sem V er notað í öðrum
    // tilgangi"). ENGIN lit-/stærðar-/gradient-tala breytt — aðeins HVAR selectorinn á við, með :is()
    // svo bæði svæðin fái sama CSS-regluna án þess að tvöfalda hana.
    const V2 = ':is(#view-arsskodun, #view-allir-vidsk) ';
    s.textContent = [
      // hvítt spjald sem poppar á steel-gráa app-bakgrunninum
      V+'._arsm-tbl{background:#fff;border:1px solid var(--ars-rammi,#e3e1dc);border-radius:14px;overflow-x:auto;overflow-y:hidden;-webkit-overflow-scrolling:touch;box-shadow:0 1px 2px rgba(20,30,25,.05),0 14px 30px -24px rgba(20,30,25,.45);margin-top:4px;font-family:var(--ars-letur,\'IBM Plex Sans\',-apple-system,\'Segoe UI\',system-ui,sans-serif)}',
      /* Hönnun Agnars 29.08 (Claude Design, forskoðuð 430x860):
         190px FROSINN nafndálkur + 668px sem skrunast til hliðar.
         56+112+96+60+52+84+78+130 = 668 → röðin er 858px.
         Áður var þetta minmax(0,1fr)+66+34+34+26 án skruns, svo allt kramdist
         í símabreidd — mælt á 430px: taflan 1280px breið og raðirnar 326px HÁAR
         af því allt braut sig niður. Nú skrunast það í staðinn fyrir að brotna. */
      V+'._arsm-row{display:grid;grid-template-columns:var(--ars-nafn-dalkur,190px) var(--ars-col-ar,112px) var(--ars-col-akstur,60px) var(--ars-col-stada,52px) var(--ars-col-nota,130px);gap:0;align-items:center;width:max-content;min-width:100%;min-height:var(--ars-rad-haed,52px);height:auto;border-bottom:1px solid #eef1f5;cursor:pointer;background:#fff}',
      V+'._arsm-row>*{padding:0 6px;min-width:0}',
      /* Nafnið helst kyrrt þegar strokið er til hliðar — annars veit maður ekki
         hvaða fyrirtæki maður er að lesa um leið og fyrsti dálkur er farinn. */
      V+'._arsm-name{position:sticky;left:0;z-index:2;background:#fff;overflow:visible;min-width:var(--ars-nafn-dalkur,190px);max-width:var(--ars-nafn-dalkur,190px);padding:5px 8px !important;box-shadow:1px 0 0 #eef1f5}',
      V+'._arsm-head ._arsm-name{background:#eef1f5}',
      V+'._arsm-row:active ._arsm-name{background:#f3f5f8}',
      V+'._arsm-head{height:var(--ars-haus-haed,38px)}',
      /* Nýju dálkarnir: tæki, virði, síðasta skoðun, ferðanóta. */
      /* 2026-08-31 (Agnar): „mánuðinn fyrir ofan 4 ára checkið og tækja tótal
         undir". Mán · árs-pillur · tækjafjöldi voru ÞRÍR dálkar hlið við hlið;
         nú einn staflaður. Dálkunum fækkar úr 9 í 7 og breiddin sem losnar
         (--ars-col-man + --ars-col-taeki) fer aftur í nafnið og skrunið. */
      V+'._arsm-stack{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-width:0}',
      V+'._arsm-stack ._arsm-mo{font-size:10.5px;line-height:1.1}',
      V+'._arsm-stack ._arsm-yr{width:100%}',
      V+'._arsm-stack ._arsm-eq{font-size:11px;line-height:1.1}',
      V+'._arsm-eq{text-align:center;font-size:12px;color:var(--ars-texti-mjukur,#5d5a54);font-variant-numeric:tabular-nums}',
      V+'._arsm-val{text-align:right;font-size:11.5px;color:var(--ars-texti-mjukur,#5d5a54);font-variant-numeric:tabular-nums;white-space:nowrap}',
      V+'._arsm-last{text-align:center;font-size:11px;color:var(--ars-texti-mjukur,#5d5a54);white-space:nowrap}',
      V+'._arsm-note{font-size:11px;color:var(--ars-texti-mjukur,#5d5a54);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      V+'._arsm-note.tom{color:#b6c0cc}',
      /* 2026-08-29 (ákvörðun Agnars í HANDOFF v2): KPI-spjöldin fara ÚR
         símaútlitinu. 187px af skjáhæð fyrir þrjár tölur sem bílstjóri notar
         ekki á staðnum er ekki réttur díll — þau ýttu töflunni niður fyrir
         fyrsta skjá. Tölurnar tapast ekki: botnstrimillinn (._ars-summary)
         sýnir fjölda og samtölu áfram, á 34px í stað 187. Á SKJÁBORÐI standa
         spjöldin óhreyfð — þessi regla gildir aðeins í síma/appham. */
      V+'._ars-statgrid{display:none !important}',
      V+'._arsm-row:last-child{border-bottom:none}',
      V+'._arsm-row:active{background:#f3f5f8}',
      // haus-röð — árin sýnd einu sinni efst
      V+'._arsm-head{background:#eef1f5;cursor:default}',
      V+'._arsm-head:active{background:#eef1f5}',
      V+'._arsm-h{font-size:8.5px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--ars-texti-merki,#6f6b63)}',
      V+'._arsm-c{text-align:center}',
      V+'._arsm-yrhead{display:flex;gap:2px}',
      V+'._arsm-yrhead span{flex:1;text-align:center;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:8.5px;color:var(--ars-texti-merki,#6f6b63)}',
      // nafn + kt + heimili (umbrotslína, ekki staf-per-línu)
      V+'._arsm-name{min-width:var(--ars-nafn-dalkur,190px)}',
      V+'._arsm-nm{font-size:var(--ars-nafn-letur,12.5px);font-weight:600;color:var(--ars-texti,#16181c);white-space:normal;overflow:hidden;overflow-wrap:break-word;word-break:normal;letter-spacing:-.01em;line-height:1.15;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;max-height:29px}',
      V+'._arsm-sub{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:var(--ars-undirtexti,9.5px);color:var(--ars-texti-merki,#6f6b63);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px}',
      V+'._arsm-addr{font-size:11px;color:var(--ars-texti-mjukur,#5d5a54);white-space:normal;overflow-wrap:break-word;word-break:normal;hyphens:manual;line-height:1.25;margin-top:2px}',
      // 4-ára reitir — sömu málm-gljáar og skjáborð ._yr.both / .penda (Agnar viðmið)
      V2+'._arsm-yr{display:flex;gap:2px}',
V2+'._arsm-yr i{flex:1;height:17px;border-radius:3px;background:var(--ars-yr-empty-bg,#f4f6f9);border:1px solid var(--ars-yr-empty-bd,#e7eaf0);display:flex;align-items:center;justify-content:center;font-size:8px;color:var(--ars-yr-empty-fg,#aab3c0);font-style:normal;font-weight:700;line-height:1;box-sizing:border-box}',
      V2+'._arsm-yr i.rep{color:#fff;background:var(--ars-yr-both-bg,linear-gradient(145deg,#1c7a45 0%,#0f4f2b 42%,#062815 72%,#0c3f22 100%));border-color:var(--ars-yr-both-bd,#041c0e);box-shadow:inset 0 1px 0 rgba(255,255,255,.2),inset 0 -1px 2px rgba(0,0,0,.26)}',
      V2+'._arsm-yr i.gap{color:var(--ars-yr-penda-fg,#fff8e6);background:var(--ars-yr-penda-bg,linear-gradient(150deg,#8a6410,#8f6a0c 44%,#5a3f08));border-color:var(--ars-yr-penda-bd,rgba(255,220,130,.45));box-shadow:inset 0 1px 0 rgba(255,240,190,.28),inset 0 -1px 2px rgba(0,0,0,.25)}',
      // mánuður (rautt ef núverandi mánuður · grátt „—" ef enginn)
      V+'._arsm-mo{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;font-weight:700;color:var(--ars-texti,#16181c);text-align:center;line-height:1.1;white-space:nowrap}',
      V+'._arsm-mo.none{color:var(--ars-texti-merki,#6f6b63);font-weight:400}',
      V+'._arsm-mo.due{color:#c0392b}',
      // akstur-toggle (0=grár „—" · 1=blár · 2=grænn · 3=fjólublár) — sbr. mockup v2
      V+'._arsm-ak{width:30px;height:26px;margin:0 auto;border-radius:8px;border:1.5px solid var(--ars-rammi,#e3e1dc);background:#f4f6f9;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;font-weight:700;color:var(--ars-texti-merki,#6f6b63);cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;line-height:1}',
      V+'._arsm-ak.d1{background:#e8f0fe;border-color:#2563eb;color:#2563eb}',
      V+'._arsm-ak.d2{background:#e7f7ee;border-color:#1f9d57;color:#1f9d57}',
      V+'._arsm-ak.d3{background:#f1ecfe;border-color:#8b5cf6;color:#8b5cf6}',
// staða — málmhnappar eins og ._st--done/work/late (CSS vars úr ars-simi-vars)
      V+'._arsm-st{width:22px;height:22px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:11px;margin:0 auto;line-height:1;color:#fff;text-shadow:0 1px 1px rgba(0,0,0,.35);border:1px solid transparent;box-sizing:border-box}',
      V+'._arsm-st.done{background:var(--ars-st-done-bg,linear-gradient(145deg,#1c7a45 0%,#0f4f2b 42%,#062815 72%,#0c3f22 100%));border-color:var(--ars-st-done-bd,#041c0e)}',
      V+'._arsm-st.eftir{color:var(--ars-st-skip-fg,#fff8e6);background:var(--ars-st-skip-bg,linear-gradient(150deg,#8a6410,#8f6a0c 44%,#5a3f08));border-color:var(--ars-st-skip-bd,rgba(255,220,130,.45))}',
      V+'._arsm-st.til{background:var(--ars-st-work-bg,linear-gradient(145deg,#2a4c8f 0%,#183363 45%,#0a1a3a 75%,#122750 100%));border-color:var(--ars-st-work-bd,#060f24)}',
      V+'._arsm-st.vantar{background:var(--ars-st-late-bg,linear-gradient(145deg,#d84f4a 0%,#b0201b 42%,#6e100d 72%,#9c1d18 100%));border-color:var(--ars-st-late-bd,#4d0a08)}',
      // ── app-ham yfirlög: patch 261 þvingar .view button{min-height:50px;
      //    font-size:17px;padding:12px} + .view{font-size:17px}. #view-arsskodun-
      //    sértækni + !important heldur röðunum þéttum (sama vopn og 261 notar
      //    sjálft á töfluna, sjá 261:518-522). ──
      A+'._arsm-ak{min-height:0!important;height:26px!important;font-size:12px!important;padding:0!important;line-height:1!important}',
      A+'._arsm-nm{font-size:12.5px!important}',
      A+'._arsm-sub{font-size:9.5px!important}',
      A+'._arsm-mo{font-size:11px!important}',
      A+'._arsm-h,'+A+'._arsm-yrhead span{font-size:8.5px!important}',
      A+'._arsm-yr i{font-size:8px!important}',
      A+'._arsm-st{font-size:11px!important}'
    ].join('\n');
    document.head.appendChild(s);
  }
  /* Árs-perurnar og stöðuna á EINUM stað. renderMobileRows og patch 317
     (bílstjóraspjöldin) kalla bæði hingað; renderTable hefur sín eigin rök
     (~2618) og er ÓSNERT viljandi — audit-ars-column-shift ver þau. */
  function arsPerur(c, years, curYear, curMonth) {
    const ars = c._ars || {};
    const m = +ars.inspect_month || 0;
    const lastYr = +ars.last_year_inspected || 0;
    const fieldYr = +ars.field_inspected_year || 0;
    const repSet = new Set((ars._docYears || []).map(Number));
    const factYr = +ars._report_year || 0;
    const yrHtml = years.map(y => {
      if (repSet.has(y)) return `<i class="rep" title="Úttektarskýrsla ${y} á skrá">✓</i>`;
      if (y === lastYr || y === factYr) return `<i class="gap" title="Skoðað ${y} — skýrslu vantar">!</i>`;
      return `<i title="Engin skoðun skráð ${y}"></i>`;
    }).join('');
    const isDone = isDoneYear(c, curYear);
    // 15.12.2026: sama víðari Í vinnslu-regla og flipinn sjálfur (476 IVinnslu.er) — ekki aðeins geymda flaggið.
    const isFieldOnly = !isDone && ((window.IVinnslu && IVinnslu.er) ? !!IVinnslu.er(c.id) : fieldYr === curYear);
    const isSkipped = !isDone && !isFieldOnly && isSkippedLastYear(c, curYear);
    const isOverdue = !isDone && !isFieldOnly && !isSkipped && (m > 0 && m <= curMonth);
    const stState = isDone ? 'done' : isFieldOnly ? 'work' : isSkipped ? 'skip' : isOverdue ? 'over' : 'queue';
    // Hrá staða per ár LÍKA, svo aðrar sýnir teikni sitt eigið útlit úr SÖMU
    // rökum. Patch 317 (bílstjóraspjöld) notar sömu málm-gljáa og taflan
    // en getur ekki notað yrHtml — má ekki endurreikna rökin sjálfstætt.
    const arStada = years.map(y =>
      repSet.has(y) ? 'skyrsla' : (y === lastYr || y === factYr) ? 'skodad' : 'ekkert');
    return { yrHtml, arStada, stState, lastYr, fieldYr, manudur: m };
  }

  function renderMobileRows(arr) {
    _ensureArsMrowCss();
    const today = new Date();
    const curYear = today.getFullYear();
    const curMonth = today.getMonth() + 1;
    const ovr = overrideOn();
    const years = Ar.kassar();
    // done→grænt✓ · work(í skýrslugerð)→blátt📄 · over→rautt⚠ · skip/queue→amber⏳
    const rows = arr.map(c => {
      const ars = c._ars || {};
      const m = +ars.inspect_month || 0;
      const lastYr = +ars.last_year_inspected || 0;
      const fieldYr = +ars.field_inspected_year || 0;
      const totalEq = eqGroups(ars.equipment || {}).total;
      // 4-ára reitir + staða — DREGIÐ ÚT í arsPerur() svo bílstjóraspjöldin
      // (patch 317) reikni ÞETTA SAMA en afriti það ekki. Tvö eintök af þessari
      // rökfærslu myndu reka í sundur um leið og annað þeirra væri lagað.
      const _p = arsPerur(c, years, curYear, curMonth);
      const yrHtml = _p.yrHtml, stState = _p.stState;
      const stMap = {
        done:  ['done',   '✓', 'Skoðað ' + curYear],
        work:  ['til',    '📄', 'Í vinnslu — skýrsla/reikningur eftir'],
        over:  ['vantar', '⚠', 'Á eftir — skoðun ókláruð'],
        skip:  ['eftir',  '⏳', 'Sleppt í fyrra (síðast ' + (lastYr || '—') + ')'],
        queue: ['eftir',  '⏳', 'Á dagskrá']
      };
      const st = stMap[stState] || stMap.queue;
      // Mánuður
      const moLabel = (m >= 1 && m <= 12) ? MONTHS_IS_SHORT[m - 1] : '—';
      const moCls = (m >= 1 && m <= 12) ? (m === curMonth ? 'due' : '') : 'none';
      // í Lagfæringar-ham (overrideOn) heldur mánaðar-reiturinn _ars-ovr-month
      // handlernum (1626) — annars hreinn texti (smellur á röð opnar fyrirtæki).
      const moCell = ovr
        ? `<div class="_ars-ovr-month _arsm-mo ${moCls}" data-co-id="${c.id}" title="⚡ Smelltu til að breyta skoðunarmánuði">${esc(moLabel)}</div>`
        : `<div class="_arsm-mo ${moCls}">${esc(moLabel)}</div>`;
      // Akstur (0→1→2→3→0)
      const ak = arsAksturOf(c);
      // Undirlína: kt · póstnr · ✉ vantar. Heimilisfang er eigin umbrotslína.
      const pnr = pnrOf(c);
      const email = (c.netfang || '').trim();
      const ktLine = c.kennitala ? fmtKt(c.kennitala) : '';
      const addrLine = String(c.heimilisfang || '').replace(/\s+/g, ' ').trim();
      const subBits = [];
      if (ktLine) subBits.push(esc(ktLine));
      if (pnr) subBits.push(esc(pnr));
      if (!email) subBits.push('✉ vantar');
      const est = (typeof virdiOf === 'function' && typeof c !== 'undefined') ? virdiOf(c) : (+ars.estimated_yearly || 0);
      const virdi = est ? esc(fmtKr(est)) : '<span style="color:#b6c0cc">—</span>';
      const sidast = ars.last_skodun
        ? esc(stuttSkodun(ars.last_skodun))
        : '<span style="color:#b6c0cc">—</span>';
      const nota = (c.plan_note || '').trim();
      return `
        <div class="_ars-row _arsm-row" data-co-id="${c.id}" tabindex="0">
          <div class="_arsm-name">
            <div class="_arsm-nm" title="${esc(c.nafn || '')}">${esc(c.nafn || '—')}</div>
            <div class="_arsm-sub">${subBits.join(' · ')}</div>
            ${addrLine ? `<div class="_arsm-addr">${esc(addrLine)}</div>` : ''}
            ${window.ThjSamningur ? ThjSamningur.takki(c.id, 'slk') : ''}
          </div>
          <div class="_arsm-stack">
            ${moCell}
            <div class="_arsm-yr">${yrHtml}</div>
            <div class="_arsm-eq" title="Fjöldi tækja">${totalEq || '<span style="color:#b6c0cc">—</span>'}</div>
          </div>
          <button type="button" class="_arsm-ak${ak ? ' d' + ak : ''}" data-akco="${c.id}" title="${ak ? 'Akstur ' + ak + ' — smelltu til að breyta' : 'Enginn aksturslisti — smelltu til að setja á lista'}">${ak || '—'}</button>
          <span class="_arsm-st ${st[0]}" title="${esc(st[2])}">${st[1]}</span>
          <!-- Virði og Síðast tekin út úr símaborðinu 31.08 (Agnar: „bara hide
               á virði og síðast, svo það komi bara nótan við hlið græna checks").
               Gögnin eru ÓSNERT í _ars (estimated_yearly, last_skodun) og standa
               áfram í skjáborðstöflunni — þetta er aðeins þrengri sýn á síma. -->
          <div class="_arsm-note${nota ? '' : ' tom'}" title="${esc(nota || 'Engin ferðanóta')}">${esc(nota || '—')}</div>
        </div>`;
    }).join('');
    return `
      <div class="_arsm-tbl">
        <div class="_arsm-row _arsm-head">
          <!-- _arsm-name LÍKA á hausnum: án hans er hausreiturinn static meðan
               gagnareiturinn er sticky, svo „Fyrirtæki" skrunast burt og hausar
               hætta að standa yfir sínum dálki (mælt 29.08: 456px misgengi við
               fullt skrun). CSS-reglan ._arsm-head ._arsm-name var þegar til. -->
          <div class="_arsm-h _arsm-name">Fyrirtæki</div>
          <!-- Hausinn VERÐUR að stafla eins og gögnin. Færi hann áfram þrjá
               reiti hlið við hlið yrðu 9 haus-reitir í 7 rákum og allt eftir
               nafndálkinum lenti undir röngum haus (mælt 29.08: sama villa). -->
          <div class="_arsm-stack">
            <div class="_arsm-h _arsm-c">Mán</div>
            <div class="_arsm-yrhead">${years.map(y => `<span>'${String(y).slice(-2)}</span>`).join('')}</div>
            <div class="_arsm-h _arsm-c">Tæki</div>
          </div>
          <div class="_arsm-h _arsm-c">🚗</div>
          <div class="_arsm-h _arsm-c">St</div>
          <div class="_arsm-h">Nóta</div>
        </div>
        ${rows}
      </div>`;
  }

  function renderCards(arr) {
    const today = new Date();
    const curYear = today.getFullYear();
    const curMonth = today.getMonth() + 1;
    const ovr = overrideOn();
    return `
      <div class="_ars-cardgrid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(310px,1fr));gap:11px">
        ${arr.map(c => {
          const ars = c._ars || {};
          const eq = ars.equipment || {};
          const totalEq = Object.values(eq).reduce((s, v) => s + (+v || 0), 0);
          const m = +ars.inspect_month || 0;
          const monthLabel = m >= 1 && m <= 12 ? MONTHS_IS[m-1] : '—';
          const lastYr = +ars.last_year_inspected || 0;
          const fieldYr = +ars.field_inspected_year || 0;     // 2026-05-25: physical inspection done, paperwork pending
          const isDone = isDoneYear(c, curYear);
          // 15.12.2026: sama víðari Í vinnslu-regla og flipinn sjálfur (476 IVinnslu.er) — ekki aðeins geymda flaggið.
          const isFieldOnly = !isDone && ((window.IVinnslu && IVinnslu.er) ? !!IVinnslu.er(c.id) : fieldYr === curYear); // Tekið út — skjöl eftir
          // 2026-05-26: "skipped last year" — last inspection was 2024 (or older)
          // even though curYear-1 (2025) should have happened. Coworker reported
          // 2025 was a chaotic year and several locations never got visited.
          const isSkipped = !isDone && !isFieldOnly && isSkippedLastYear(c, curYear);
          const isOverdue = !isDone && !isFieldOnly && !isSkipped && (m > 0 && m <= curMonth);
          const est = (typeof virdiOf === 'function' && typeof c !== 'undefined') ? virdiOf(c) : (+ars.estimated_yearly || 0);

          const statusBadge = isDone
            ? '<span style="background:#dcfce7;color:#15803d;font-size:9.5px;font-weight:700;padding:2px 7px;border-radius:99px;border:1px solid #bbf7d0">✅ ' + curYear + '</span>'
            : isFieldOnly
            ? '<span style="background:#dbeafe;color:var(--brand);font-size:9.5px;font-weight:700;padding:2px 7px;border-radius:99px;border:1px solid #93c5fd">🔵 Í skýrslugerð</span>'
            : isSkipped
            ? `<span title="Síðast skoðað ${lastYr} — sleppt í fyrra" style="background:#fef3c7;color:#a16207;font-size:9.5px;font-weight:700;padding:2px 7px;border-radius:99px;border:1px solid #fde68a;display:inline-flex;align-items:center;gap:2px">⏰ '${String(lastYr).slice(-2)}</span>`
            : isOverdue
            ? '<span style="background:#fee2e2;color:#b91c1c;font-size:9.5px;font-weight:700;padding:2px 7px;border-radius:99px;border:1px solid #fecaca">⚠ Á eftir</span>'
            : '<span style="background:var(--brd);color:var(--ink2);font-size:9.5px;font-weight:700;padding:2px 7px;border-radius:99px;border:1px solid var(--brd2)">⏳ Í pípu</span>';
          // Toggle button: lets user mark "tekið út" without finishing paperwork.
          // Click cycles: nothing → Tekið út → cleared (back to nothing) ; once "skoðað"
          // (isDone) is set, the toggle is hidden because the work is fully done.
          const toggleBtn = !isDone
            ? `<button class="_ars-tu-toggle" data-co-id="${c.id}" type="button" title="${isFieldOnly ? 'Hreinsa — ekki í vinnslu' : 'Merkja sem Í vinnslu (skýrsla/reikningur eftir)'}" style="font-size:9.5px;padding:2px 7px;border-radius:99px;border:1px solid ${isFieldOnly ? '#60a5fa' : 'var(--brd2)'};background:${isFieldOnly ? '#dbeafe' : 'var(--surface)'};color:${isFieldOnly ? 'var(--brand)' : 'var(--ink2)'};cursor:pointer;font-weight:600;line-height:1.3">${isFieldOnly ? '✓ Í vinnslu' : '☐ Í vinnslu'}</button>`
            : '';

          return `
            <div class="_ars-card" data-co-id="${c.id}" style="background:var(--surface);border:1px solid var(--brd);border-radius:11px;padding:12px 14px;display:flex;flex-direction:column;gap:7px;box-shadow:0 1px 2px rgba(0,0,0,0.03);cursor:pointer;transition:all .15s" onmouseover="this.style.borderColor='var(--hairline)';this.style.boxShadow='0 2px 8px rgba(0,0,0,0.06)'" onmouseout="this.style.borderColor='var(--brd)';this.style.boxShadow='0 1px 2px rgba(0,0,0,0.03)'">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
                <div style="min-width:0;flex:1">
                  <div class="_ars-cn" style="font-weight:700;color:var(--ink1);font-size:13.5px;line-height:1.25;display:flex;align-items:center;gap:6px;flex-wrap:wrap">${esc(c.nafn || '—')}${(window.RekstrarfelagBadge && (c.customer_base_id != null || c.kennitala)) ? RekstrarfelagBadge.html(c.kennitala, c.customer_base_id) : ''}</div>
                  ${c.kennitala ? `<div style="font-size:10.5px;color:var(--ink4);font-family:monospace;margin-top:1px">kt. ${esc(fmtKt(c.kennitala))}</div>` : ''}
                  ${c.heimilisfang ? `<div class="_ars-ca" style="font-size:11px;color:var(--ink3);margin-top:2px">📍 ${c.postnumer ? `<span class="_ars-pc" style="display:inline-block;min-width:34px;text-align:center;margin-right:4px;padding:0 5px;border-radius:5px;background:var(--surface2,#eef2ff);color:#3730a3;font-size:10px;font-weight:800;font-variant-numeric:tabular-nums">${esc(c.postnumer)}</span>` : ''}${esc(c.heimilisfang)}</div>` : ''}
                  ${(() => {
                    // 2026-05-26: surface netfang on the card so the operator can
                    // see at a glance which companies are missing it for the month.
                    const email = (c.netfang || '').trim();
                    if (email) {
                      return `<div style="font-size:11px;color:#0369a1;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(email)}">✉ <a href="mailto:${esc(email)}" style="color:#0369a1;text-decoration:none" onclick="event.stopPropagation()">${esc(email)}</a></div>`;
                    }
                    return `<div style="font-size:11px;color:#dc2626;margin-top:2px;font-weight:600">✉ Netfang vantar</div>`;
                  })()}
                </div>
                <div style="display:flex;flex-direction:column;gap:3px;align-items:flex-end">
                  <div style="display:flex;gap:4px;align-items:center">${(window.Priority && window.Priority.btnHtml(c.id, 18)) || ''}${statusBadge}</div>
                  ${toggleBtn}
                  ${ovr ? `<span class="_ars-ovr-year" data-co-id="${c.id}" title="⚡ Síðast skoðað (ár) — smelltu til að breyta" style="display:inline-flex;align-items:center;min-height:26px;padding:3px 9px;border:1px dashed #d97706;background:#fffbeb;color:#92400e;border-radius:8px;font-size:10.5px;font-weight:700;cursor:pointer;white-space:nowrap">📅 ${lastYr || '—'}</span>` : ''}
                </div>
              </div>

              <div class="_ars-cgrid" style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:5px;font-size:11px;margin-top:2px">
                <div ${ovr ? `class="_ars-ovr-month" data-co-id="${c.id}" title="⚡ Smelltu til að breyta skoðunarmánuði"` : ''} style="background:${ovr ? '#fffbeb' : 'var(--bg)'};border:1px ${ovr ? 'dashed #d97706' : 'solid var(--brd)'};border-radius:6px;padding:4px 7px${ovr ? ';cursor:pointer;min-height:40px;box-sizing:border-box' : ''}">
                  <div style="font-size:9px;font-weight:700;color:var(--ink3);text-transform:uppercase">Skoðun</div>
                  <div style="font-size:12px;font-weight:700;color:${m===curMonth?'#dc2626':'var(--ink1)'}">${manualMark(esc(MONTHS_IS_SHORT[m-1] || '—'), !!ars.inspect_month_manual)}</div>
                </div>
                <div ${ovr ? `class="_ars-ovr-eq" data-co-id="${c.id}" title="⚡ Smelltu til að breyta tækjatölum"` : ''} style="background:${ovr ? '#fffbeb' : 'var(--bg)'};border:1px ${ovr ? 'dashed #d97706' : 'solid var(--brd)'};border-radius:6px;padding:4px 7px${ovr ? ';cursor:pointer;min-height:40px;box-sizing:border-box' : ''}">
                  <div style="font-size:9px;font-weight:700;color:var(--ink3);text-transform:uppercase">Tæki</div>
                  <div style="margin-top:1px">${manualMark(eqTrioHtml(eq, 'screen'), !!ars.equipment_manual)}${misraemiMark(ars)}${enginTaekiMark(ars, c)}</div>
                </div>
                <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:6px;padding:4px 7px">
                  <div style="font-size:9px;font-weight:700;color:#166534;text-transform:uppercase">Áætl.</div>
                  <div style="font-size:11.5px;font-weight:700;color:#15803d;font-variant-numeric:tabular-nums">${fmtKrShort(est)}</div>
                </div>
              </div>

              ${(() => {
                const ac = attCount(c.id);
                return ac > 0 ? `<div style="display:flex;align-items:center;gap:5px;font-size:10.5px;color:var(--ink3)"><span style="background:#dbeafe;color:var(--brand);font-weight:700;padding:1px 6px;border-radius:99px;border:1px solid #93c5fd">📎 ${ac} ${ac === 1 ? 'skjal' : 'skjöl'}</span></div>` : '';
              })()}

              ${window.ThjSamningur ? ThjSamningur.takki(c.id, 'slk') : ''}
              <div style="display:flex;gap:5px;margin-top:3px">
                <button class="_ars-open-fyrirt" data-co-id="${c.id}" type="button" style="flex:1;padding:5px 9px;background:var(--surface);color:var(--ink1);border:1px solid var(--brd2);border-radius:6px;cursor:pointer;font:inherit;font-size:10.5px;font-weight:600">🏢 Fyrirtæki</button>
                <button class="_ars-open-map" data-co-id="${c.id}" type="button" style="flex:1;padding:5px 9px;background:var(--surface);color:var(--ink1);border:1px solid var(--brd2);border-radius:6px;cursor:pointer;font:inherit;font-size:10.5px;font-weight:600">🗺️ Á korti</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  // ── Status pill (unified) ───────────────────────────────────────────────
  // 2026-06: the right side of the list used to be three loose bits — a
  // floating "⏰ '24" badge, a bare colour dot and a ☐ toggle — plus two
  // never-used action buttons (🏢 🗺️). Replaced by ONE cohesive status pill
  // (icon + text) + a quiet hover-only "Í vinnslu" button; the action buttons
  // are gone (the whole row is still clickable to open the company).
  const _PILL_ICON = {
    done:  '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
    work:  '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a4 4 0 0 0 5 5l-9 9a2.8 2.8 0 1 1-4-4l9-9z"/></svg>',
    skip:  '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>',
    over:  '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/></svg>',
    queue: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>'
  };
  // 2026-06-20: saturated glossy gradient pills (match FyrirtaekiiThjonustu
  // mockup) — was light tints which washed out on the metallic backdrop.
  const _PILL_C = {
    done:  ['linear-gradient(150deg,#1f9d57,#0a4a26)', '#0c5e31', '#fff'],
    work:  ['linear-gradient(150deg,#4f74dc,#16306f)', '#16306f', '#fff'],
    skip:  ['linear-gradient(150deg,#e0a93e,#9a6a14)', '#8a5e12', '#fff'],
    over:  ['linear-gradient(150deg,#e25555,#a01818)', '#7a1212', '#fff'],
    // 2026-07-15 (ósk Agnars): „Á dagskrá" var NÁKVÆMLEGA sami gulur og „Sleppt '24"
    // → ruglingslegt. Nú himinblátt (sky) — aðgreint bæði frá gula `skip` og frá
    // dökkbláa `work` („Í vinnslu"); sami sky-tónn og akstur-chippinn notar.
    queue: ['linear-gradient(150deg,#38bdf8,#0369a1)', '#0369a1', '#fff']
  };
  function statusPill(state, label, title) {
    const c = _PILL_C[state] || _PILL_C.queue;
    // Fast breidd (min-width + miðjað) svo allar pillur eru jafn stórar → aksturs-
    // chippinn + ✓ raðast í beina dálka niður töfluna (ósk Agnars 2026-07-14).
    return '<span title="' + esc(title || label) + '" style="display:inline-flex;align-items:center;justify-content:center;gap:5px;'
      + 'font-size:10.5px;font-weight:700;line-height:1;padding:4px 9px;border-radius:99px;white-space:nowrap;'
      + 'min-width:104px;box-sizing:border-box;'
      + 'background:' + c[0] + ';color:' + c[2] + ';border:1px solid ' + c[1] + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.4)">'
      + (_PILL_ICON[state] || '') + esc(label) + '</span>';
  }
  // One-time CSS for the hover-reveal "Í vinnslu" button (kept out of inline
  // styles since :hover can't be expressed inline).
  function _ensureStatusCss() {
    if (document.getElementById('_ars-status-css')) return;
    const s = document.createElement('style');
    s.id = '_ars-status-css';
    s.textContent =
      // 2026-06-20: compact checkmark toggle (grey → blue). 2026-06-23 (vefrýni):
      // always-visible grey ✓ (discoverable); click → blue ✓ + the status pill
      // flips to "Í vinnslu"; unchecking reverts to the normal status pill.
      '._ars-mark{opacity:.6;width:26px;height:26px;flex:none;display:inline-flex;align-items:center;justify-content:center;'
      + 'font:800 14px/1 inherit;color:#9aa3af;background:#fff;border:1.5px solid #cbd5e1;border-radius:50%;cursor:pointer;'
      + 'transition:opacity .15s,color .15s,background .15s,border-color .15s,box-shadow .15s}'
      + 'tr._ars-row:hover ._ars-mark,._ars-mark:focus-visible{opacity:1}'
      + '._ars-mark:hover{color:#2f5fe0;background:#eef3ff;border-color:#9bb0e6}'
      + '._ars-mark.on{opacity:1;color:#fff;background:linear-gradient(150deg,#4f74dc,#16306f);border-color:#16306f;box-shadow:inset 0 1px 0 rgba(255,255,255,.4),0 2px 6px -2px rgba(20,40,120,.5)}';
    document.head.appendChild(s);
  }

  // 2026-06-21: phone styling for this screen. The card grid is already single-
  // column at phone width; this makes the cards + toolbar genuinely thumb-usable
  // (readable text, ≥44px tap targets, 16px search input so the browser doesn't
  // zoom on focus). Scoped to #view-arsskodun + a max-width media query, so it
  // never touches desktop.
  function _ensureArsMobileCss() {
    if (document.getElementById('_ars-mobile-css')) return;
    const s = document.createElement('style');
    s.id = '_ars-mobile-css';
    s.textContent =
      '@media (max-width:768px){' +
        '#view-arsskodun ._ars-vm{display:none!important}' +
        '#view-arsskodun ._ars-cardgrid{grid-template-columns:1fr!important;gap:9px!important}' +
        '#view-arsskodun ._ars-card{padding:14px 15px!important;gap:10px!important;border-radius:13px!important}' +
        '#view-arsskodun ._ars-cn{font-size:16px!important;line-height:1.3!important}' +
        '#view-arsskodun ._ars-ca{font-size:13px!important}' +
        '#view-arsskodun ._ars-cgrid{gap:7px!important;font-size:12px!important}' +
        '#view-arsskodun ._ars-cgrid>div{padding:8px 9px!important}' +
        '#view-arsskodun ._ars-cgrid>div>div:last-child{font-size:15px!important}' +
        '#view-arsskodun ._ars-card ._ars-open-fyrirt,#view-arsskodun ._ars-card ._ars-open-map{min-height:44px!important;font-size:13px!important;border-radius:9px!important}' +
        '#view-arsskodun ._ars-card ._ars-tu-toggle{min-height:38px!important;font-size:12.5px!important;padding:7px 12px!important}' +
        '#view-arsskodun #_ars-search{font-size:16px!important;padding:12px 13px!important;border-radius:10px!important;width:100%!important;box-sizing:border-box!important}' +
        '#view-arsskodun #_ars-new,#view-arsskodun #_ars-print,#view-arsskodun #_ars-ovr{min-height:44px!important;font-size:13px!important}' +
        '#view-arsskodun ._ars-ovr-year{min-height:40px!important;font-size:12px!important}' +
        '#view-arsskodun #_ars-sort{min-height:44px!important;font-size:16px!important}' +
        '#view-arsskodun ._ars-st,#view-arsskodun ._ars-mo,#view-arsskodun #_ars-skiphide,#view-arsskodun .by-preset{min-height:38px!important;font-size:12.5px!important;padding:7px 11px!important}' +
        /* 2026-06-28: stat-card grid was repeat(4,1fr) — overflowed S26.
           Collapse to 2 columns on mobile so all 4 cards fit. */
        '#view-arsskodun ._ars-statgrid{grid-template-columns:1fr 1fr!important;gap:8px!important}' +
        /* Status-filter row was a fixed flex row inside an overflow:hidden
           wrapper — clipped on narrow screens. Let it scroll horizontally
           and snap each chip into the visible area. */
        '#view-arsskodun ._ars-statusrow{overflow-x:auto!important;overflow-y:hidden!important;-webkit-overflow-scrolling:touch;scroll-snap-type:x mandatory;max-width:100%}' +
        '#view-arsskodun ._ars-statusrow>button{scroll-snap-align:start;flex:0 0 auto!important;white-space:nowrap}' +
      '}';
    document.head.appendChild(s);
  }

  // Strimlarnir skrunast frekar en að brotna. Utan @media viljandi: reglan
  // gildir alls staðar, en `overflow-x:auto` sýnir aðeins skrunstiku þegar
  // innihaldið kemst raunverulega ekki fyrir — á breiðum skjá sést engin.
  function _ensureArsStrimlarCss() {
    if (document.getElementById('_ars-strimlar-css')) return;
    const s = document.createElement('style');
    s.id = '_ars-strimlar-css';
    const V = '#view-arsskodun#view-arsskodun ';
    s.textContent = [
      // display:flex verður að koma HÉÐAN: inline-stíllinn tapaði fyrir reglu inni
      // í @media (mælt: computed display=block þótt inline segði flex). Tvöfaldað
      // auðkenni er húsvenjan sem vinnur á þeim lögum.
      V + '._ars-morow{display:flex!important;flex-wrap:nowrap!important;overflow-x:auto!important;'
        + 'scrollbar-width:none;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain}',
      V + '._ars-morow::-webkit-scrollbar{display:none}',
      V + '._ars-morow>*{flex:0 0 auto;white-space:nowrap}',
      V + '._ars-statusrow{scrollbar-width:none}',
      V + '._ars-statusrow::-webkit-scrollbar{display:none}',
      V + '#_ars-pnr-row{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}',
      V + '#_ars-pnr-row::-webkit-scrollbar{display:none}',
      V + '#_ars-pnr-row>*{flex:0 0 auto;white-space:nowrap}'
    ].join('');
    document.head.appendChild(s);
  }

  // ── App-wide view-mode (📱 Sími / ▦ Tafla / 🖥 Skjár) ────────────────────
  // The toggle itself lives in the banner (patch 166); it writes
  // html[data-viewmode] and fires a `slokk-viewmode` event. Here we only READ
  // that attribute and restyle. Fallback 'desktop'.
  function arsViewMode() {
    // Page-local Sími/Tafla/Skjár (Vidmot 'arsskodun.viewmode', per tækjaflokk
    // sími|tölva — 331 skrifar) gildir fyrst — svo Skjár á raunsíma/í appmode
    // haldist eftir endurhleðslu og 166 geti ekki þvingað mrows til baka.
    // Bannerinn er varaleið. Gildi: sími|simi|mobile · tafla|table · skjár|skjar|desktop.
    try {
      if (window.ArsSjon && typeof window.ArsSjon.get === 'function') {
        const g = window.ArsSjon.get();
        if (g === 'mobile' || g === 'table' || g === 'desktop') return g;
      }
    } catch (_) {}
    try {
      const raw = String((window.Vidmot ? Vidmot.lesaTaeki('arsskodun.viewmode', '') : '') || '');
      const m = raw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      if (m === 'simi' || m === 'mobile') return 'mobile';
      if (m === 'tafla' || m === 'table') return 'table';
      if (m === 'skjar' || m === 'desktop') return 'desktop';
    } catch (_) {}
    const m = document.documentElement.dataset.viewmode;
    return (m === 'mobile' || m === 'table' || m === 'desktop') ? m : 'desktop';
  }
  // CSS keyed off html[data-viewmode] so it applies at ANY width (the toggle is
  // deliberate, not screen-size driven). Sími teiknar mrows; Skjár/Tafla
  // teikna renderTable. Þessar reglur eru þétting ofan á þá teikningu.
  function _ensureArsVmCss() {
    if (document.getElementById('_ars-vm-css')) return;
    const s = document.createElement('style');
    s.id = '_ars-vm-css';
    const M = 'html[data-viewmode="mobile"] #view-arsskodun ';
    // 2026-08-31: TVÖFALDAÐ AUÐKENNI. Reglurnar hér voru til en unnu ekki —
    // mælt við 1112x834: Tafla skilaði 13px klefaletri eins og skjáborðið
    // þótt hún bæði um 11px, og sýndi FÆRRI raðir (13 á móti 14). Eitthvað
    // sértækara sló einfalt #view-arsskodun. Sama húsvenja og í 314/319/323.
    const T = 'html[data-viewmode="table"] #view-arsskodun#view-arsskodun ';
    s.textContent =
      // ── 📱 Sími — ÞÉTT single-column spjöld (~3× lægri hæð per fyrirtæki) ──
      M + '._ars-cardgrid{grid-template-columns:1fr!important;gap:6px!important}' +
      M + '._ars-card{padding:8px 11px!important;gap:2px!important;border-radius:10px!important}' +
      M + '._ars-cn{font-size:13.5px!important;line-height:1.15!important;overflow:visible;white-space:normal;overflow-wrap:break-word;word-break:normal}' +
      M + '._ars-ca{font-size:11px!important;margin-top:0!important;overflow:visible;white-space:normal;overflow-wrap:break-word;word-break:normal}' +
      // fela kt-línu + netfangs-línu á spjaldinu (sést í ítarsýn/fyrirtæki) svo hæðin hrynur
      M + '._ars-card ._ars-cn+div{font-size:9px!important}' +
      // þrír stat-kassar → ein þjöppuð lína, engir rammar
      M + '._ars-cgrid{display:flex!important;gap:12px!important;margin-top:1px!important;font-size:11px!important}' +
      M + '._ars-cgrid>div{background:transparent!important;border:0!important;padding:0!important;display:flex!important;align-items:baseline;gap:4px}' +
      M + '._ars-cgrid>div>div:first-child{font-size:8.5px!important;color:var(--ink3)!important}' +
      M + '._ars-cgrid>div>div:last-child{font-size:12px!important;margin-top:0!important}' +
      M + '._ars-eqtrio>span{flex-direction:row!important;gap:2px!important;align-items:baseline!important}' +
      M + '._ars-eqtrio>span>span:last-child{font-size:8px!important}' +
      // fela aðgerða-hnappana (🏢/🗺️) — snerta spjaldið opnar ítarsýn með sömu aðgerðum
      M + '._ars-card ._ars-open-fyrirt,' + M + '._ars-card ._ars-open-map{display:none!important}' +
      M + '._ars-card ._ars-tu-toggle{min-height:0!important;font-size:11px!important;padding:2px 8px!important}' +
      // toolbar/filters made thumb-usable regardless of window width
      M + '._ars-vm{display:none!important}' +
      M + '#_ars-search{font-size:16px!important;padding:12px 13px!important;border-radius:10px!important;width:100%!important;box-sizing:border-box!important}' +
      M + '#_ars-new,' + M + '#_ars-print{min-height:44px!important;font-size:13px!important}' +
      M + '#_ars-sort{min-height:44px!important;font-size:16px!important}' +
      M + '._ars-st,' + M + '._ars-mo,' + M + '#_ars-skiphide{min-height:38px!important;font-size:12.5px!important;padding:7px 11px!important}' +
      M + '._ars-statgrid{grid-template-columns:1fr 1fr!important;gap:8px!important}' +
      M + '._ars-statusrow{overflow-x:auto!important;overflow-y:hidden!important;-webkit-overflow-scrolling:touch;max-width:100%}' +
      M + '._ars-statusrow>button{flex:0 0 auto!important;white-space:nowrap}' +
      // ── ▦ Tafla — ULTRA-dense rows: ~3× lægri hæð per fyrirtæki ──
      T + 'table{font-size:11px!important;min-width:1100px!important}' +
      T + 'table thead{position:sticky;top:0;z-index:2}' +
      T + 'table thead tr{background:#0f172a!important;border-bottom:0!important}' +
      T + 'table thead th{background:#0f172a!important;color:#fff!important;padding:4px 8px!important;font-size:9px!important;white-space:nowrap}' +
      // tight vertical padding + single-line cells (taflan skrunar lárétt hvort eð er)
      T + 'table tbody td{padding:2px 8px!important;font-size:11px!important;line-height:1.1!important;white-space:nowrap!important;vertical-align:middle!important}' +
      T + 'table tbody td div{line-height:1.1!important;margin-top:0!important}' +
      // kt-lína örsmá (bara í nafna-dálknum) — nafna-dálkurinn er nú 2. dálkur
      // (póst-dálkurinn fremstur), svo miðum við ._ars-namecell frekar en :first-child
      T + 'table tbody td._ars-namecell>div:nth-child(2){font-size:8.5px!important}' +
      // fletja SLT/BSL/RS-þrenninguna í EINA línu (var 2 línur = hæsta atriðið)
      T + '._ars-eqtrio{gap:7px!important}' +
      T + '._ars-eqtrio>span{flex-direction:row!important;gap:2px!important;align-items:baseline!important;line-height:1!important}' +
      T + '._ars-eqtrio>span>span:first-child{font-size:11px!important}' +
      T + '._ars-eqtrio>span>span:last-child{font-size:8px!important}' +
      // fela áminningar-línu í töflu (sést á spjaldinu/ítarlegri sýn)
      T + 'table tbody td._ars-namecell>div:nth-child(3){display:none!important}';
    document.head.appendChild(s);
  }

  // ── Design-eftirmynd töflunnar (2026-08-17): CSS beint úr Claude Design
  // verkefninu „Ground 0 - Fyrirtaeki i thjonustu v3.dc.html" (842ebdfe…),
  // skorðað við #view-arsskodun. Grunn-töfluklassarnir (.data-table o.fl.)
  // koma úr theme-scoped.css (.thm-vafið), þetta eru yfirlags-reglurnar +
  // sérklasar designsins (_yr/_dd/_devs/_st/_chk …). AÐEINS taflan — ekkert
  // annað á síðunni (ósk Agnars).
  function _ensureMockCss() {
    if (document.getElementById('_ars-mock-css')) return;
    const s = document.createElement('style');
    s.id = '_ars-mock-css';
    const V = '#view-arsskodun ';
    s.textContent = [
      // 245 (Brunastál content-skin) málar `.view table th` ljósgrá með
      // !important — dökka málm-bandið úr designinu þarf sama vopn hér.
      V+'.data-table thead tr{background:linear-gradient(180deg,#3a3d45 0%,#2a2d33 45%,#1b1d22 100%)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.12),inset 0 -1px 0 #000!important}',
      V+'.data-table th{background:transparent!important;color:#f0f2f5!important;text-shadow:0 1px 1px rgba(0,0,0,.4)!important;border:0!important;text-transform:uppercase!important;font-weight:700!important}',
      V+'.data-table .sort-ar{color:rgba(255,255,255,.5)!important}',
      V+'.data-table th{padding:11px 12px;font-size:10.5px;letter-spacing:.15em}',
      V+'.data-table tbody td{padding:7px 12px;border-top:1px solid #eceff4;line-height:1.25;height:44px;white-space:nowrap;font-size:13px}',
      V+'.data-table tbody tr:hover{background:#f7f9fd}',
      V+'.data-table{min-width:1300px;width:100%;table-layout:fixed}',
      // Súlubreiddirnar koma úr <colgroup> í renderTable (skothelt í fixed
      // layout, ónæmt fyrir colspan-hausnum) — design: 186/118/4×64/284/62/158/74/66/150.
      // árs-reitirnir fjórir (187 sprautar RUNTIME á eftir Heimilisfangi) — með
      // nýja póst-dálkinn fremst hliðrast þeir úr 4–7 í 5–8. FULL keyrslu-röð:
      // póstur(1) nafn(2) nóta(3) heimilisfang(4) ÁR×4(5–8) mánuður(9) tæki(10)
      // akstur(11) forg(12) staða(13). 187 festir sig á ._ars-notacell (ekki
      // children[1]) svo árin lenda rétt þrátt fyrir póst-dálkinn.
      V+'.data-table td:nth-child(5),'+V+'.data-table td:nth-child(6),'+V+'.data-table td:nth-child(7),'+V+'.data-table td:nth-child(8){padding-left:2px;padding-right:2px;text-align:center}',
      // póst-stöðu dálkurinn (nýr, fremstur) — mjór, miðjaður, merkið án hægri-spássíu
      V+'.data-table th._ars-mailhdr{padding-left:4px!important;padding-right:4px!important;text-align:center;font-size:12px;letter-spacing:0}',
      V+'.data-table td._ars-mailcol{padding-left:4px;padding-right:4px;text-align:center;white-space:nowrap}',
      V+'.data-table td._ars-mailcol ._mail-badge{margin:0!important}',
      V+'._co{display:block;font-size:13px;font-weight:600;color:var(--ink);white-space:normal;overflow:visible;overflow-wrap:break-word;word-break:normal}',
      V+'._kt{display:block;font-family:var(--mono);font-size:10px;color:var(--muted);letter-spacing:.02em;white-space:nowrap;line-height:1.2}',
      V+'._addr{white-space:normal;overflow:visible;overflow-wrap:break-word;word-break:normal;hyphens:manual;display:block}',
      V+'._ars-addrcell{min-width:180px}',
      V+'._post{font-family:var(--mono);font-size:11px;font-weight:700;color:var(--muted);margin-right:8px}',
      V+'._mo{font-family:var(--mono);font-size:12px;color:var(--ink-2)}',
      // Ein-lína ferðanóta: dökkgrá punktalína sem skreppur (min-width:0).
      V+'._note, '+V+'input._ars-plannote{display:block;width:100%;min-width:0;max-width:100%;height:22px!important;min-height:22px!important;max-height:22px!important;border:0!important;border-bottom:1px dotted #c3c9d3!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;color:#3a4250;font-family:var(--ui);font-size:12px!important;padding:0 2px!important;box-sizing:border-box;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      V+'._note::placeholder,'+V+'input._ars-plannote::placeholder{color:#c7ccd6;letter-spacing:.14em}',
      V+'._note:hover,'+V+'input._ars-plannote:hover{border-bottom-color:#9aa3b2;background:transparent}',
      V+'._note:focus,'+V+'input._ars-plannote:focus{outline:none;border-bottom-color:#2f5fe0;border-bottom-style:solid;background:#fff;color:#0f172a}',
      V+'._ars-notacell{min-width:0;overflow:hidden;vertical-align:middle}',
      V+'input._ars-note-under{display:none}',
      V+'._yrs{display:flex;gap:11px;justify-content:center}',
      // Agnar multi-action: LED (.lit)=staðfest · .rep=skýrsla · .inv=reik · grár=off.
      // Litir úr css/ars-simi-vars.css (--ars-led-* / --ars-dot-*).
      V+'._dd{display:inline-flex;flex-direction:column;align-items:center;gap:3px}',
      V+'._dd > u{display:flex;gap:3px;text-decoration:none}',
      V+'._dd > u > i{width:5px;height:5px;border-radius:50%;background:var(--ars-dot-off,#dfe3ea)}',
      V+'._dd > u > i.rep{background:var(--ars-dot-skyrsla,#1f9d57)}',
      V+'._dd > u > i.inv{background:var(--ars-dot-reik,#2f5fe0)}',
      V+'._yr{display:inline-flex;align-items:center;justify-content:center;gap:5px;width:52px;height:20px;border-radius:6px;font-family:var(--mono);font-size:11px;font-weight:700;color:#aab3c0;background:#f4f6f9;border:1px solid #e7eaf0;text-decoration:none;cursor:pointer}',
      V+'._yr::before{content:"";width:6px;height:6px;border-radius:50%;background:var(--ars-led-off,rgba(0,0,0,.14));flex:none}',
      V+'._yr.lit::before{background:var(--ars-led-on,#37c47e);box-shadow:0 0 5px rgba(55,196,126,.8)}',
      V+'._yr.now.lit::before,'+V+'._yr.both.lit::before{background:#7df0b4;box-shadow:0 0 5px rgba(125,240,180,.9)}',
      V+'._yr.inv-only.lit::before{background:#9fc3ff;box-shadow:0 0 5px rgba(159,195,255,.9)}',
      V+'._yr.on{color:#3a4250;background:#e7ebf2;border-color:#d8dde6}',
      // 2026-08-17 (Agnar: „should not be black"): --btn-grad rann í svart í
      // 20px hæð — vantar-merkin nota nú sama skýra rauða gradient og Á eftir-
      // pillan svo þau lesist RAUÐ, ekki svört.
      V+'._yr.now{color:#fff;background:linear-gradient(145deg,#d84f4a 0%,#b0201b 42%,#6e100d 72%,#9c1d18 100%);border-color:#4d0a08;box-shadow:inset 0 1.5px 0 rgba(255,255,255,.25),inset 0 -2px 4px rgba(0,0,0,.26)}',
      V+'._yr.both,'+V+'._yr.on.both,'+V+'._yr.now.both{color:#fff;background:linear-gradient(145deg,#1c7a45 0%,#0f4f2b 42%,#062815 72%,#0c3f22 100%);border-color:#041c0e;text-shadow:0 1px 1px rgba(0,0,0,.35);box-shadow:inset 0 1.5px 0 rgba(255,255,255,.2),inset 0 -2px 4px rgba(0,0,0,.26)}',
      V+'._yr.inv-only{color:#fff;background:linear-gradient(145deg,#5a86e0 0%,#2f5fe0 42%,#1a3a8c 72%,#2d55c4 100%);border-color:#12296b;text-shadow:0 1px 1px rgba(0,0,0,.3);box-shadow:inset 0 1.5px 0 rgba(255,255,255,.32),inset 0 -2px 4px rgba(0,0,0,.22)}',
      // 2026-08-17 (Agnar): GULL á yfirstandandi ár þegar skoðunarmánuðurinn er
      // EKKI kominn (t.d. Des-skoðun) — rautt er aðeins fyrir mánuð sem er
      // kominn/liðinn án skoðunar. Gull-tónninn er rf-gullið (árs-tekju-
      // kassinn á Rekstrarfélögum) að ósk Agnars — „use this golden color".
      // 25.12.2026 (Agnar: já): bjartasta stoppið dekkt í #8f6a0c svo talan nái 4,5:1 — gullið er ekki lengur það sama og .rf-gold (175).
      V+'._yr.penda{color:#fff8e6;background:linear-gradient(150deg,#8a6410,#8f6a0c 44%,#5a3f08);border-color:rgba(255,220,130,.45);text-shadow:0 1px 1px rgba(0,0,0,.35);box-shadow:inset 0 1px 0 rgba(255,240,190,.28),inset 0 -2px 4px rgba(0,0,0,.25)}',
      V+'._devs{display:flex;justify-content:flex-end;align-items:stretch}',
      V+'._devs div{padding:0 10px;text-align:right}',
      V+'._devs div + div{border-left:1px solid #e9ecf1}',
      V+'._devs b{display:block;font-family:var(--mono);font-size:13px;font-weight:700;color:var(--ink);line-height:1.15}',
      V+'._devs i{font-style:normal;font-size:8px;letter-spacing:.1em;color:var(--muted)}',
      V+'._devs div.off b{color:var(--empty)}',
      V+'._devs div.off i{color:#d8dde4}',
      V+'._estcell{padding:0 0 0 10px;border-left:1px solid #e9ecf1;text-align:right}',
      V+'._estcell b{display:block;font-family:var(--mono);font-size:13px;font-weight:700;color:var(--ink);line-height:1.15}',
      V+'._estcell i{font-style:normal;font-size:8px;letter-spacing:.1em;color:var(--muted)}',
      V+'.data-table tbody tr.overdue td:first-child{box-shadow:inset 2px 0 0 var(--accent)}',
      V+'.data-table tbody tr:focus-visible{outline:none;background:#eef3ff;box-shadow:inset 0 0 0 2px rgba(47,95,224,.35)}',
      // 2026-09-08 (Agnar: snyrtilegri linur nidur a vid, sama staerd a
      // stodukossunum): dalkurinn var osamstaedur af thvi pillurnar eru
      // mislangar (Skodad 2026 vs A dagskra) og hakid elti thaer. Nu fjorir
      // FASTIR dalkar: check-hnappur, pilla i fastri breidd, ars-merki (adeins
      // i lagfaeringarham) og hak — svo hvert stak standi i somu x-stodu i
      // hverri einustu rod.
      // 2026-09-08, seinni umferd (Agnar: „nu sest ekki takkinn" + „settum column
      // header yfir alla svona lidi, med sorter"): FÖST pixlabreidd dugdi ekki —
      // Stilstjora-regla pinnar tofluna i `width:1280px !important` og med
      // `table-layout:fixed` skalar vafrinn tha ALLAR sulur nidur hlutfallslega,
      // svo 206px colgroup vard 152px og hakid klipptist af haegri brun.
      // Tvennt lagad: (a) hakid er nu SINN EIGIN dalkur med haus og rodun, og
      // (b) pillan fær `1fr` i stad pixla — hun er tha jafn breid i hverri rod
      // (sulan er su sama) en adlagast hvada breidd sem taflan fær.
      V+'._stcell{display:grid;grid-template-columns:30px minmax(0,1fr) auto;align-items:center;justify-items:start;gap:5px;width:100%;min-width:0}',
      V+'._stcell>._st{width:100%;justify-content:center;padding-left:4px;padding-right:4px;min-width:0;overflow:hidden}',
      V+'._stcell>._ars-ovr-year{justify-self:start}',
      V+'._st{display:inline-flex;align-items:center;justify-content:center;gap:6px;font-size:11.5px;font-weight:600;padding:4px 10px;border-radius:7px;white-space:nowrap;min-height:26px;box-sizing:border-box}',
      V+'._st--work{color:#fff;background:linear-gradient(145deg,#2a4c8f 0%,#183363 45%,#0a1a3a 75%,#122750 100%);border:1px solid #060f24;text-shadow:0 1px 1px rgba(0,0,0,.35);box-shadow:inset 0 1.5px 0 rgba(255,255,255,.2)}',
      V+'._st--done{color:#fff;background:linear-gradient(145deg,#1c7a45 0%,#0f4f2b 42%,#062815 72%,#0c3f22 100%);border:1px solid #041c0e;text-shadow:0 1px 1px rgba(0,0,0,.35);box-shadow:inset 0 1.5px 0 rgba(255,255,255,.22),inset 0 -2px 4px rgba(0,0,0,.28),0 2px 5px -2px rgba(10,40,20,.5)}',
      V+'._st--plan{color:#fff;background:linear-gradient(145deg,#5a86e0 0%,#2f5fe0 42%,#1a3a8c 72%,#2d55c4 100%);border:1px solid #12296b;text-shadow:0 1px 1px rgba(0,0,0,.3);box-shadow:inset 0 1.5px 0 rgba(255,255,255,.35),inset 0 -2px 4px rgba(0,0,0,.22),0 2px 5px -2px rgba(20,40,90,.45)}',
      V+'._st--late{color:#fff;background:linear-gradient(145deg,#d84f4a 0%,#b0201b 42%,#6e100d 72%,#9c1d18 100%);border:1px solid #4d0a08;text-shadow:0 1px 1px rgba(0,0,0,.35);box-shadow:inset 0 1.5px 0 rgba(255,255,255,.28),inset 0 -2px 4px rgba(0,0,0,.26),0 2px 5px -2px rgba(90,15,10,.5)}',
      // Sleppt — sama rf-gull og .penda svo gullið er eitt í töflunni
      V+'._st--skip{color:#fff8e6;background:linear-gradient(150deg,#8a6410,#8f6a0c 44%,#5a3f08);border:1px solid rgba(255,220,130,.45);text-shadow:0 1px 1px rgba(0,0,0,.35);box-shadow:inset 0 1px 0 rgba(255,240,190,.28),inset 0 -2px 4px rgba(0,0,0,.25)}',
      V+'._chk{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:50%;border:1px solid #d8dde6;background:#fff;color:#c3cad6;cursor:pointer;padding:0}',
      V+'._chk:hover{border-color:#b9c1cd;color:#7d8794}',
      V+'._chk.on{border-color:#060f24;color:#fff;background:linear-gradient(145deg,#2a4c8f 0%,#183363 45%,#0a1a3a 75%,#122750 100%);box-shadow:inset 0 1.5px 0 rgba(255,255,255,.28),0 2px 6px -2px rgba(10,25,60,.6)}',
      V+'._tfoot{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:11px 14px;border-top:1px solid #eceff4;background:#fbfcfe}',
      V+'._tfoot > span{font-family:var(--mono);font-size:11px;letter-spacing:.08em;color:var(--body)}',
      V+'._pager{display:flex;gap:6px}',
      V+'._pager button{height:26px;padding:0 11px;border-radius:7px;border:1px solid #e2e6ed;background:#fff;color:#5b6472;font-family:var(--ui);font-size:12px;cursor:pointer}',
      V+'._pager button:hover{border-color:#c3cad6;color:#3a4250}',
      V+'._pager button[disabled]{opacity:.45;cursor:default}',
      // Leturgólf á síma/í appi (16.12.2026): ekkert undir 12 px. Tækja-hólfin fá minni fyllingu svo þau rúmist áfram.
      ...['html[data-viewmode="mobile"] ', 'html.ars-simi-phone ', 'body.appmode '].map((h) => {
        const v = (l) => l.split(',').map((x) => h + '#view-arsskodun#view-arsskodun ' + x).join(',');
        return v('._yr,._kt,._post,._st,._tfoot > span,._devs i,._estcell i,.data-table thead th') + '{font-size:12px!important}' +
          v('._devs i,._estcell i,.data-table thead th') + '{letter-spacing:.02em!important}' +
          v('._devs div') + '{padding:0 5px!important}' +
          v(['8px', '8.5px', '9px', '9.5px', '10px', '10.5px', '11px', '11.5px'].map((v) => '[style*="font-size:' + v + '"]:not(#_ars-skiphide):not(#_arsmap-toggle):not(#_ars-pnr-btn),[style*="font-size: ' + v + '"]:not(#_ars-skiphide):not(#_arsmap-toggle):not(#_ars-pnr-btn)').join(',')) + '{font-size:12px!important}' +
          'html[data-viewmode="mobile"] body:not(.appmode) #view-arsskodun #_ars-pnr-btn,html[data-viewmode="mobile"] body:not(.appmode) #view-arsskodun #_arsmap-toggle{font-size:12px!important}';
      })
    ].join('\n');
    document.head.appendChild(s);
  }

  function renderTable(arr) {
    _ensureStatusCss();
    _ensureMockCss();
    const today = new Date();
    const curYear = today.getFullYear();
    const curMonth = today.getMonth() + 1;
    const ovr = overrideOn();
    // Mockup-eftirmynd (2026-08-17): síðuskipting 50 í einu — „SÝNI 1–50 AF n"
    // + Fyrri/Næsta. state._page er setu-bundin (ekki vistuð) og klemmist við
    // hverja endurteiknun svo síu-/leitarbreytingar detta aldrei á tóma síðu.
    // Raðir á síðu — stillanlegt úr Stílstjóranum („Stilla töflu → ítarlegt",
    // patch 323). Sjálfgildið er óbreytt 50, svo ekkert færist til fyrr en
    // notandinn velur annað.
    const PER = (typeof window.__peTablePer === 'number' && window.__peTablePer > 0)
      ? window.__peTablePer : 50;
    const totalRows = arr.length;
    const pages = Math.max(1, Math.ceil(totalRows / PER));
    if (!state._page || state._page > pages) state._page = 1;
    const p0 = (state._page - 1) * PER;
    const pageArr = arr.slice(p0, p0 + PER);
    const pgBtn = 'padding:7px 16px;border:1px solid var(--brd2);border-radius:8px;background:var(--surface);font:inherit;font-size:12px;font-weight:600;color:var(--ink1);cursor:pointer';
    return `
      <div class="thm">
      <div class="data-table-wrap">
        <div class="_ars-tblscroll data-table-scroll">
        <table class="data-table">
          <colgroup>
            <col style="width:34px"><col style="width:186px"><col style="width:118px">
            <col style="width:284px">
            <col style="width:64px"><col style="width:64px"><col style="width:64px"><col style="width:64px">
            <col style="width:62px"><col style="width:158px">
            <col style="width:64px"><col style="width:56px"><col style="width:52px"><col style="width:184px"><col style="width:40px">
            <!-- 15.10.2026 (Agnar: jafna Akstur/Forg./GÓ/hak, bil við Staða): GÓ-dálkurinn átti enga <col> og stal breiddinni af Staða (150→111), svo 128 px platan flæddi út á ♻-reitinn og hakið sat 128 px frá GÓ. Nú: GÓ 52, Staða 176 (8+30+5+128+5). -->
          </colgroup>
          <thead>
            <tr>
              ${(() => {
                // Röðunarhausar — design v3 (842ebdfe): grunnstíllinn (málm-band,
                // hvítt uppercase, sticky) kemur úr theme-scoped .thm .data-table.
                const cur = state.sortCol;
                const dir = state.sortDir;
                const arrow = (col) => '<span class="sort-ar">' + (cur === col ? (dir === 'asc' ? '▲' : '▼') : '⇅') + '</span>';
                return `
                  <th class="_ars-mailhdr center _ars-mailsort" style="cursor:pointer" title="Póst-staða — raða eftir merkjunum í þessum dálki. 1× smellur: beiðni/uppsögn og ósvarað fyrst · 2×: póstsaga fyrst · 3×: til baka í stafrófsröð. Smelltu á merkið í röðinni sjálfri til að sjá póstinn.">✉${(cur === 'poststada' || cur === 'postavail') ? '<span class="sort-ar" style="color:#60a5fa">' + (dir === 'asc' ? '▲' : '▼') + '</span>' : '<span class="sort-ar">⇅</span>'}</th>
                  <th data-sort="name" class="_ars-sort">Fyrirtæki${arrow('name')}</th>
                  <th data-notacol="1" title="✈ Ferðanóta — tímabundnar nótur við ferðaskipulag">Ferðanóta</th>
                  <th data-addrcol="1" data-sort="postnumer" class="_ars-sort" title="Raða eftir póstnúmeri (fyrir akstursleiðir)">Heimilisfang${arrow('postnumer')}</th>
                  <th data-sort="month" class="_ars-sort center">Skoðun${arrow('month')}</th>
                  <th data-sort="tools" class="_ars-sort num">Tæki${arrow('tools')}</th>
                  <th data-sort="akstur" class="_ars-sort center" title="Aksturslisti (1/2/3) — raða til að prenta per bílstjóra">Akstur${arrow('akstur')}</th>
                  <th data-sort="priority" class="_ars-sort center">Forg.${arrow('priority')}</th>
                  <th data-sort="go" class="_ars-sort center" title="GÓ — eigið vinnumerki. Smelltu á punktinn til að fletta: ósett → grænn → blár → bleikur → gulur → rauður → ósett.">GÓ${arrow('go')}</th>
                  <th data-sort="status" class="_ars-sort center" title="Hringlaga hakið merkir Í vinnslu — skoðun hafin, skýrsla/reikningur eftir">Staða ${curYear}${arrow('status')}</th>
                  <th data-sort="endurheimt" class="_ars-sort center" title="♻️ Endurheimt — hakaðu við félag sem er kannski hætt. Það fer af vinnulista bílstjórans og í ♻️-flipann. Raða: hökuð efst.">♻️${arrow('endurheimt')}</th>
                `;
              })()}
            </tr>
          </thead>
          <tbody>
            ${pageArr.map(c => {
              const ars = c._ars || {};
              const eq = ars.equipment || {};
              const totalEq = Object.values(eq).reduce((s, v) => s + (+v || 0), 0);
              const m = +ars.inspect_month || 0;
              const lastYr = +ars.last_year_inspected || 0;
              const fieldYr = +ars.field_inspected_year || 0;
              const isDone = isDoneYear(c, curYear);
              // 15.12.2026 (Agnar, skjáskot — „Í vinnslu" síaði 24 félög en raðirnar báru önnur staða-merki): sama
              // víðari Í vinnslu-regla og flipinn sjálfur (476 IVinnslu.er — telur líka tæki á verkstæðinu), ekki
              // bara geymda flaggið. Áður gat félag lenda í „Í vinnslu"-síunni en bera merkið „Á eftir"/„Sleppt" hér.
              const isFieldOnly = !isDone && ((window.IVinnslu && IVinnslu.er) ? !!IVinnslu.er(c.id) : fieldYr === curYear);
              const isSkipped = !isDone && !isFieldOnly && isSkippedLastYear(c, curYear);
              const isOverdue = !isDone && !isFieldOnly && !isSkipped && (m > 0 && m <= curMonth);
              // 30.09.2026 (Agnar: „stendur rosalega oft virkja aftur … það er búið að fara víst í ágúst",
              // BGT ehf #1642, skoðað 01.08.2026). ↩-takkinn sat á HVERRI röð þegar 🟡 Slepptir-sían var
              // valin — en frjáls leit hunsar stöðusíuna (sjá hasSearch), svo leit með síuna virka sýndi
              // „Virkja aftur" á fyrirtækjum sem eru ekki sleppt. Takkinn birtist nú AÐEINS á röð sem
              // uppfyllir sömu hráu reglu og sían sjálf (síðast skoðað fyrir curYear-1). Engin gögn breytast.
              const rodSleppt = state.status === 'skipped2025' && lastYr > 0 && lastYr < curYear - 1;
              // 14.12.2026: „📥 Átti sögu, hætt“ sýnir ✚/⛔ á HVERRI röð (ekki skilyrt eins og rodSleppt — öll
              // 95 félögin eiga að fá valið, ekki bara undirmengi).
              const rodExSvc = state.status === 'exservice';
              const est = (typeof virdiOf === 'function' && typeof c !== 'undefined') ? virdiOf(c) : (+ars.estimated_yearly || 0);
              const stState = isDone ? 'done' : isFieldOnly ? 'work' : isSkipped ? 'skip' : isOverdue ? 'over' : 'queue';
              const stLabel = isDone ? ('Skoðað ' + curYear)
                : isFieldOnly ? 'Í vinnslu'
                : isSkipped ? ("Sleppt '" + String(lastYr).slice(-2))
                : isOverdue ? 'Á eftir'
                : 'Á dagskrá';
              const stTitle = isDone ? ('Skoðað ' + curYear)
                : isFieldOnly ? 'Í vinnslu — skoðun hafin, skýrsla/reikningur eftir'
                : isSkipped ? ('Síðast skoðað ' + lastYr)
                : isOverdue ? 'Útrunnið' : 'Á dagskrá';
              const markBtn = !isDone
                ? `<button class="_ars-tu-toggle _ars-mark${isFieldOnly ? ' on' : ''}" data-co-id="${c.id}" type="button" title="${isFieldOnly ? 'Í vinnslu (skýrslugerð) — smelltu til að hreinsa' : 'Merkja sem Í vinnslu (skýrsla/reikningur eftir)'}">✓</button>`
                : '';
              const g = eqGroups(ars.equipment || {});
              return `
                <tr class="_ars-row${stState === 'over' ? ' overdue' : ''}" data-co-id="${c.id}" tabindex="0" style="cursor:pointer">
                  <td class="center _ars-mailcol" data-co-id="${c.id}" onclick="event.stopPropagation()"></td>
                  <td class="_ars-namecell">
                    <span class="_co">${esc(c.nafn || '—')}</span>
                    ${c.kennitala ? `<span class="_kt">${esc(fmtKt(c.kennitala))}</span>` : ''}
                    ${window.EignaPerur ? EignaPerur.html(c.id) : ''}
                    ${window.ThjSamningur ? ThjSamningur.takki(c.id, 'slk') : ''}
                    ${ars._aths && ars._aths.athugasemdir ? `<button type="button" class="_ars-aths-merki" data-co-id="${c.id}" title="Athugasemd úr skýrslu ${ars._aths.ar || ''}: ${esc(ars._aths.athugasemdir)}" aria-label="Sýna athugasemd úr skýrslu" style="background:none;border:none;cursor:pointer;min-width:28px;min-height:28px;padding:0;font-size:14px;line-height:1;vertical-align:middle">📝</button>` : ''}
                    ${((window.NyttBadge && NyttBadge.is(c.id) && !isDoneYear(c, new Date().getFullYear())) || (window.RekstrarfelagBadge && (c.customer_base_id != null || c.kennitala) && RekstrarfelagBadge.html(c.kennitala, c.customer_base_id)) || rodSleppt || rodExSvc) ? `<span style="display:flex;gap:4px;flex-wrap:wrap;margin-top:2px;align-items:center">${(window.NyttBadge && NyttBadge.is(c.id) && !isDoneYear(c, new Date().getFullYear())) ? NyttBadge.badgeHtml() : ''}${(window.RekstrarfelagBadge && (c.customer_base_id != null || c.kennitala)) ? RekstrarfelagBadge.html(c.kennitala, c.customer_base_id) : ''}${rodSleppt ? ((ars.ekki_sleppt
                      ? `<button class="_ars-unskip" data-co-id="${c.id}" type="button" title="Handvirkt virkjaður aftur — smelltu til að merkja aftur sem sleppt" style="font-size:9.5px;padding:2px 8px;border-radius:99px;border:1px solid #86efac;background:#f0fdf4;color:#15803d;cursor:pointer;font-weight:700">✓ virkur · ↩ aftur í sleppt</button>`
                      : `<button class="_ars-unskip" data-co-id="${c.id}" type="button" title="Virkja aftur — telst þá ekki lengur sleppt og birtist í öllum sýnum og tölum" style="font-size:9.5px;padding:2px 8px;border-radius:99px;border:1px solid #fde68a;background:#fef3c7;color:#a16207;cursor:pointer;font-weight:700">↩ Virkja aftur</button>`) +
                      // 14.12.2026 (Agnar, skjáskot af Gleymt-flipanum: einhver fyrirtæki þarna eiga að vera
                      // skráð í þjónustu … skýrt utan þjónustu, svo ég geti séð öll skjölin … og geti fært
                      // aftur í þjónustu, en eiga ekki að teljast með í öðrum talningum): sami hnappur og
                      // Óvíst-listinn notar þegar (class _ars-unsvc -> takeOutOfService(), lína 3997) — EIN
                      // aðgerð, tveir staðir sem bjóða hana. Skrifar fyrirtaeki.er_i_thjonustu=false +
                      // arsskodun_customers.subscribed=false/removed_from_service_at (sama heimild og 157
                      // _utanThjonustu les, mælt 14.12.2026: ENGINN af 30 Gleymt-stöðum ber hana í dag —
                      // kerfið greinir ekki raunverulega hætta kúnna frá bara-seinum sjálft, Agnar merkir
                      // það hér) og fjarlægir röðina úr _cache.list samstundis (3997:4024) — hverfur þá úr
                      // ÖLLUM talningum á síðunni í sama smelli (cnt.*, allCount, skippedCount lesa allar
                      // sama _cache.list). Skjöl/ferðanóta ósnert — þau búa á prófílnum, ekki hér. Til baka:
                      // Allir viðskiptavinir -> Utan þjónustu, eða fyrirtækjasíðan (280).
                      `<button class="_ars-unsvc" data-co-id="${c.id}" type="button" title="Skýrt utan þjónustu — fer í Allir viðskiptavinir · Utan þjónustu, telst ekki með í tölum hér. Skjöl og ferðanóta haldast. Afturkræft á fyrirtækjasíðunni." style="font-size:9.5px;padding:2px 8px;border-radius:99px;border:1px solid #fca5a5;background:#fff;color:#b91c1c;cursor:pointer;font-weight:700;margin-left:4px">⛔ Utan þjónustu</button>`) : ''}${rodExSvc ? (
                      // 14.12.2026 — „📥 Átti sögu, hætt“: tvíátta. ✚ virkjar aftur (setBackInService, skrifar
                      // fyrirtaeki.er_i_thjonustu=true — sama leið og 157 „+ Fyrirtækjaþj.“ frá í dag) EÐA ⛔
                      // staðfestir þetta félag formlega Utan þjónustu (sama _ars-unsvc/takeOutOfService og Gleymt
                      // notar) — hvort heldur fjarlægir röðina úr þessum yfirferðarlista (_cache.exServiceAll).
                      `<button class="_ars-insvc" data-co-id="${c.id}" type="button" title="Setja aftur í fyrirtækjaþjónustu — fyrirtaeki.er_i_thjonustu=true, birtist strax í venjulegu Ársskoðunar-sýninni eins og hvert annað virkt fyrirtæki." style="font-size:9.5px;padding:2px 8px;border-radius:99px;border:1px solid #86efac;background:#f0fdf4;color:#15803d;cursor:pointer;font-weight:700">✚ Í þjónustu</button>` +
                      `<button class="_ars-unsvc" data-co-id="${c.id}" type="button" title="Skýrt utan þjónustu — fer í Allir viðskiptavinir · Utan þjónustu, telst ekki með í tölum hér. Skjöl og ferðanóta haldast. Afturkræft á fyrirtækjasíðunni." style="font-size:9.5px;padding:2px 8px;border-radius:99px;border:1px solid #fca5a5;background:#fff;color:#b91c1c;cursor:pointer;font-weight:700;margin-left:4px">⛔ Utan þjónustu</button>`
                      ) : ''}</span>` : ''}
                    <input class="_note _ars-plannote _ars-note-under" data-co-id="${c.id}" value="${esc(notaSyn(c.plan_note))}" placeholder="···" title="Sameiginlegur minnispunktur — sami texti og ✍ Athugasemd á fyrirtækjasíðunni og Minnispunktur á Verkstæði. Vistast á fyrirtækinu og fylgir öllum vélum." maxlength="2000">
                  </td>
                  <td class="_ars-notacell"><input class="_note _ars-plannote" data-co-id="${c.id}" value="${esc(notaSyn(c.plan_note))}" placeholder="···" title="Sameiginlegur minnispunktur — sami texti og ✍ Athugasemd á fyrirtækjasíðunni og Minnispunktur á Verkstæði. Vistast á fyrirtækinu og fylgir öllum vélum." maxlength="2000"></td>
                  <td class="_ars-addrcell"><span class="_addr">${c.postnumer ? `<span class="_post">${esc(c.postnumer)}</span>` : ''}${esc(c.heimilisfang || '—')}</span></td>
                  <td class="center${ovr ? ' _ars-ovr-month' : ''}"${ovr ? ` data-co-id="${c.id}" title="⚡ Smelltu til að breyta skoðunarmánuði" style="cursor:pointer;background:rgba(245,158,11,.07)"` : ''}><span class="_mo" style="${m===curMonth?'color:#c0241f;font-weight:700':''}">${manualMark(esc(MONTHS_IS_SHORT[m-1] || '—'), !!ars.inspect_month_manual)}</span></td>
                  <td ${ovr ? `class="_ars-ovr-eq" data-co-id="${c.id}" title="⚡ Smelltu til að breyta tækjatölum" style="cursor:pointer;background:rgba(245,158,11,.07)"` : ''}>
                    <div class="_devs">
                      <div class="${g.slt ? '' : 'off'}" title="Slökkvitæki"><b>${g.slt || 0}</b><i>SLT</i></div>
                      <div class="${g.bsl ? '' : 'off'}" title="Brunaslöngur"><b>${g.bsl || 0}</b><i>BSL</i></div>
                      <div class="${g.rs ? '' : 'off'}" title="Reykskynjarar"><b>${g.rs || 0}</b><i>RS</i></div>
                      <div class="_estcell" title="Áætlað virði ársþjónustu"><b>${fmtKrShort(est)}</b><i>ÁÆTL</i></div>
                    </div>${ars.equipment_manual ? '<span title="Handvirkt yfirskrifað" style="display:inline-block;width:6px;height:6px;border-radius:50%;background:#f59e0b;margin-left:4px;vertical-align:top"></span>' : ''}${misraemiMark(ars)}${enginTaekiMark(ars, c)}
                  </td>
                  <td class="center _arsak-cell" onclick="event.stopPropagation()"></td>
                  <td class="center" onclick="event.stopPropagation()">${(window.Priority && window.Priority.btnHtml(c.id, 18)) || ''}</td>
                  <td class="center" onclick="event.stopPropagation()">${(window.GoMerki && window.GoMerki.btnHtml(c.id, 16)) || ''}</td>
                  <td class="center">
                    <div class="_stcell">
                      ${!isDone
                        ? `<button class="_chk _ars-tu-toggle _ars-mark${isFieldOnly ? ' on' : ''}" data-co-id="${c.id}" type="button" title="${isFieldOnly ? 'Í vinnslu (skýrslugerð) — smelltu til að hreinsa' : 'Merkja sem Í vinnslu (skýrsla/reikningur eftir)'}"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 13 4 4L19 7"/></svg></button>`
                        : '<span></span>'}
                        <span class="_st ${stState === 'done' ? '_st--done' : stState === 'work' ? '_st--work' : stState === 'skip' ? '_st--skip' : stState === 'over' ? '_st--late' : '_st--plan'}" title="${esc(stTitle)}">${stState === 'over' ? '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m10.3 3.9-8.2 14.2a1.9 1.9 0 0 0 1.7 2.9h16.4a1.9 1.9 0 0 0 1.7-2.9L13.7 3.9a1.9 1.9 0 0 0-3.4 0Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>' : ''}${esc(stLabel)}</span>
                        ${ovr ? `<span class="_ars-ovr-year" data-co-id="${c.id}" title="⚡ Síðast skoðað (ár) — smelltu til að breyta" style="display:inline-flex;align-items:center;min-height:24px;padding:2px 8px;border:1px dashed #d97706;background:#fffbeb;color:#92400e;border-radius:8px;font-size:10px;font-weight:700;cursor:pointer;white-space:nowrap">📅 ${lastYr || '—'}</span>` : '<span></span>'}
                    </div>
                  </td>
                  <td class="center" onclick="event.stopPropagation()"><label class="_ars-endur" title="${c._ovisst ? '♻️ Í endurheimt — tekið af vinnulista bílstjórans. Taktu hakið af til að setja aftur í venjulega umferð.' : 'Setja í endurheimt: fer af vinnulista bílstjórans og í ♻️-flipann þar til staðan skýrist.'}" onclick="event.stopPropagation()" style="display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:7px;border:1px solid ${c._ovisst ? '#0f766e' : 'var(--brd2)'};background:${c._ovisst ? '#ccfbf1' : 'var(--surface)'};cursor:pointer;flex:0 0 auto"><input type="checkbox" class="_ars-endur-cb" data-co-id="${c.id}" ${c._ovisst ? 'checked' : ''} style="width:15px;height:15px;margin:0;cursor:pointer;accent-color:#0d9488"></label></td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
        </div>
        <div class="_tfoot">
          <span>SÝNI ${totalRows ? (p0 + 1) : 0}–${Math.min(p0 + PER, totalRows)} AF ${totalRows}</span>
          <div class="_pager">
            <button id="_ars-pgprev" type="button" ${state._page <= 1 ? 'disabled' : ''}>Fyrri</button>
            <button id="_ars-pgnext" type="button" ${state._page >= pages ? 'disabled' : ''}>Næsta</button>
          </div>
        </div>
      </div>
      </div>
    `;
  }

  // ── Detail modal ─────────────────────────────────────────────────────────
  let _arsModalId = 0;
  function openDetail(coId, opts) {
    opts = opts || {};
    const c = _cache.list.find(x => x.id === coId);
    if (!c) return;
    const opin = document.querySelector('._ars-modal-bg ._ars-modal');
    if (opin && _arsModalId === +coId && !opts.eqEdit && !opts.force) return;
    _arsModalId = +coId;
    const ars = c._ars || {};
    const eq = ars.equipment || {};
    const m = +ars.inspect_month || 0;
    const history = ars.history || [];
    const aminning = cleanAminning(ars.aminning);
    const est = (typeof virdiOf === 'function' && typeof c !== 'undefined') ? virdiOf(c) : (+ars.estimated_yearly || 0);
    // 2026-06: linked inspection report (úttektarskýrsla) from the Drive master.
    const skyrsla = ars._skyrsla || '';
    const skyrslaName = skyrsla ? skyrsla.split('/').pop().replace(/\.(pdf|docx)$/i, '') : '';
    // Prefer a resolved direct Drive file URL (_skyrsla_url); else search Drive by name.
    const skyrslaUrl = ars._skyrsla_url ? ars._skyrsla_url
      : (skyrsla ? 'https://drive.google.com/drive/search?q=' + encodeURIComponent(skyrslaName) : '');
    const eqRows = [
      ['lettvatn', 'Léttvatn 6 ltr.'],
      ['duft2', 'Duft 2 kg.'],
      ['duft6_12', 'Duft 6-12 kg.'],
      ['co2_2', 'CO₂ 2 kg.'],
      ['co2_5', 'CO₂ 5 kg.'],
      ['brunaslongur', 'Brunaslöngur'],
      ['eldvarnarteppi', 'Eldvarnarteppi'],
      ['reykskynjarar', 'Reykskynjarar'],
      ['annad', 'Annað / óþekkt']
    ];
    const eqTotal = Object.values(eq).reduce((s, v) => s + (+v || 0), 0);

    // Backdrop
    document.querySelectorAll('._ars-modal-bg').forEach(n => n.remove());
    const bg = document.createElement('div');
    bg.className = '_ars-modal-bg';
    bg.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,0.55);z-index:9999;display:flex;align-items:flex-start;justify-content:center;padding:40px 16px;overflow-y:auto';
    bg.innerHTML = `
      <div class="_ars-modal" style="background:var(--surface);border-radius:14px;max-width:780px;width:100%;box-shadow:0 25px 60px rgba(0,0,0,0.4);overflow:hidden">
        <div style="padding:16px 20px;border-bottom:1px solid var(--brd);display:flex;justify-content:space-between;align-items:flex-start;gap:10px">
          <div style="flex:1;min-width:0">
            <div class="_ars-info-view">
              <div style="font-size:18px;font-weight:700;color:var(--ink1)">${esc(c.nafn || '—')}</div>
              <div style="font-size:11.5px;color:var(--ink3);margin-top:3px">${esc(fmtKt(c.kennitala) || '—')}${c.heimilisfang ? ' · 📍 ' + esc(c.heimilisfang) : ''}</div>
              ${c.simi || c.farsimi ? `<div style="font-size:11px;color:var(--ink3);margin-top:1px">📞 ${esc([c.simi, c.farsimi].filter(Boolean).join(' / '))}</div>` : ''}
              ${c.netfang ? `<div style="font-size:11px;color:var(--ink3);margin-top:1px">✉️ ${esc(c.netfang)}</div>` : ''}
              ${c['tengiliður'] ? `<div style="font-size:11px;color:var(--ink3);margin-top:1px">👤 ${esc(c['tengiliður'])}</div>` : ''}
            </div>
            <div class="_ars-info-edit" style="display:none">
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px">
                <label style="display:flex;flex-direction:column;gap:2px;font-size:10px;color:var(--ink3);font-weight:700;text-transform:uppercase">Nafn<input data-field="nafn" value="${esc(c.nafn || '')}" style="padding:6px 9px;border:1px solid var(--brd2);border-radius:6px;font:inherit;font-size:13px;color:var(--ink1);background:var(--surface);outline:none"/></label>
                <label style="display:flex;flex-direction:column;gap:2px;font-size:10px;color:var(--ink3);font-weight:700;text-transform:uppercase">Kennitala<input data-field="kennitala" value="${esc(c.kennitala || '')}" style="padding:6px 9px;border:1px solid var(--brd2);border-radius:6px;font:inherit;font-size:13px;color:var(--ink1);background:var(--surface);outline:none;font-family:monospace"/></label>
                <label style="display:flex;flex-direction:column;gap:2px;font-size:10px;color:var(--ink3);font-weight:700;text-transform:uppercase;grid-column:1/-1">Heimilisfang<input data-field="heimilisfang" value="${esc(c.heimilisfang || '')}" style="padding:6px 9px;border:1px solid var(--brd2);border-radius:6px;font:inherit;font-size:13px;color:var(--ink1);background:var(--surface);outline:none"/></label>
                <label style="display:flex;flex-direction:column;gap:2px;font-size:10px;color:var(--ink3);font-weight:700;text-transform:uppercase">Sími<input data-field="simi" value="${esc(c.simi || '')}" style="padding:6px 9px;border:1px solid var(--brd2);border-radius:6px;font:inherit;font-size:13px;color:var(--ink1);background:var(--surface);outline:none"/></label>
                <label style="display:flex;flex-direction:column;gap:2px;font-size:10px;color:var(--ink3);font-weight:700;text-transform:uppercase">Farsími<input data-field="farsimi" value="${esc(c.farsimi || '')}" style="padding:6px 9px;border:1px solid var(--brd2);border-radius:6px;font:inherit;font-size:13px;color:var(--ink1);background:var(--surface);outline:none"/></label>
                <label style="display:flex;flex-direction:column;gap:2px;font-size:10px;color:var(--ink3);font-weight:700;text-transform:uppercase">Netfang<input data-field="netfang" type="email" value="${esc(c.netfang || '')}" style="padding:6px 9px;border:1px solid var(--brd2);border-radius:6px;font:inherit;font-size:13px;color:var(--ink1);background:var(--surface);outline:none"/></label>
                <label style="display:flex;flex-direction:column;gap:2px;font-size:10px;color:var(--ink3);font-weight:700;text-transform:uppercase">Tengiliður<input data-field="tengiliður" value="${esc(c['tengiliður'] || '')}" style="padding:6px 9px;border:1px solid var(--brd2);border-radius:6px;font:inherit;font-size:13px;color:var(--ink1);background:var(--surface);outline:none"/></label>
                <label style="display:flex;flex-direction:column;gap:2px;font-size:10px;color:var(--ink3);font-weight:700;text-transform:uppercase">Skoðunarmánuður<select class="_ars-month-edit" style="padding:6px 9px;border:1px solid var(--brd2);border-radius:6px;font:inherit;font-size:13px;color:var(--ink1);background:var(--surface);outline:none">
                  <option value="0">— enginn</option>
                  ${['janúar','febrúar','mars','apríl','maí','júní','júlí','ágúst','september','október','nóvember','desember'].map((n,i)=>`<option value="${i+1}" ${(+ars.inspect_month===i+1)?'selected':''}>${n}</option>`).join('')}
                </select></label>
              </div>
              <div style="display:flex;gap:6px;margin-top:8px">
                <button class="_ars-info-save" type="button" style="padding:6px 14px;background:#15803d;color:#fff;border:none;border-radius:6px;cursor:pointer;font:inherit;font-size:12px;font-weight:600">💾 Vista</button>
                <button class="_ars-info-cancel" type="button" style="padding:6px 14px;background:var(--surface);color:var(--ink2);border:1px solid var(--brd2);border-radius:6px;cursor:pointer;font:inherit;font-size:12px">Hætta við</button>
              </div>
            </div>
          </div>
          <div style="display:flex;gap:4px;flex-shrink:0;align-items:center">
            ${c.kennitala ? `<button class="_ars-add-site" type="button" title="Bæta við annarri staðsetningu á sömu kennitölu (sama rekstrarfélag)" style="background:#eff6ff;border:1px solid #bfdbfe;color:#1e40af;border-radius:6px;height:28px;padding:0 9px;cursor:pointer;font:inherit;font-size:11.5px;font-weight:700;white-space:nowrap">🏢 + Staðsetning</button>` : ''}
            <button class="_ars-info-toggle" type="button" title="Breyta upplýsingum" style="background:var(--brd);border:1px solid var(--brd);color:var(--ink2);border-radius:5px;width:28px;height:28px;cursor:pointer;font-size:13px;padding:0">✏️</button>
            <button class="_ars-close" type="button" style="background:transparent;border:none;font-size:24px;color:var(--ink4);cursor:pointer;line-height:1;padding:0 4px">×</button>
          </div>
        </div>

        <div style="padding:18px 20px;display:flex;flex-direction:column;gap:14px">

          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px">
            <div style="background:#fef3c7;border:1px solid #fde68a;border-radius:8px;padding:8px 11px">
              <div style="font-size:10px;font-weight:700;color:#92400e;text-transform:uppercase">Skoðunarmánuður</div>
              <div style="font-size:16px;font-weight:800;color:#b45309;margin-top:2px">${m>=1&&m<=12 ? esc(MONTHS_IS[m-1]) : '—'}</div>
            </div>
            <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:8px 11px">
              <div style="font-size:10px;font-weight:700;color:#166534;text-transform:uppercase">Síðasta skoðun</div>
              <div style="font-size:16px;font-weight:800;color:#15803d;margin-top:2px">${ars.last_year_inspected || '—'}</div>
              ${ars.last_skodun ? `<div style="font-size:10.5px;color:#16a34a">${esc(ars.last_skodun)}</div>` : ''}
              ${skyrsla ? `<a href="${skyrslaUrl}" target="_blank" rel="noopener" title="${esc(skyrsla)}" style="display:inline-block;margin-top:3px;font-size:10.5px;color:var(--brand);text-decoration:none;font-weight:700">📄 Skýrsla</a>` : ''}
            </div>
            <div style="background:var(--surface2);border:1px solid var(--brd);border-radius:8px;padding:8px 11px">
              <div style="font-size:10px;font-weight:700;color:var(--ink2);text-transform:uppercase">Áætluð árstekja</div>
              <div style="font-size:16px;font-weight:800;color:var(--ink1);margin-top:2px;font-variant-numeric:tabular-nums">${fmtKr(est)}</div>
              ${ars.aminning_parsed && ars.aminning_parsed.discount_pct ? `<div style="font-size:10.5px;color:#dc2626">−${ars.aminning_parsed.discount_pct}% afsl.</div>` : ''}
            </div>
          </div>

          ${ars._aths ? `
          <div class="_ars-aths" style="background:#fff7ed;border:1px solid #fed7aa;border-radius:9px;padding:10px 13px">
            <div style="font-size:10px;font-weight:700;color:#9a3412;text-transform:uppercase">📝 Úr úttektarskýrslu ${ars._aths.ar || ''}</div>
            ${ars._aths.athugasemdir ? `<div style="font-size:13px;color:#7c2d12;margin-top:4px;line-height:1.45"><strong>Athugasemdir:</strong> ${esc(ars._aths.athugasemdir)}</div>` : ''}
            ${ars._aths.annad ? `<div style="font-size:12px;color:#7c2d12;margin-top:4px;line-height:1.45"><strong>Annað:</strong> ${esc(ars._aths.annad)}</div>` : ''}
          </div>` : ''}

          ${(() => {
            // 2026-07-23 (ósk Agnars): þegar ENGIN skýrsla er til → grátt hak til að
            // merkja fyrirtækið „Nýtt" (fjólublátt) og velja skoðunarmánuð. Hvort
            // tveggja birtist á Fyrirtæki-í-þjónustu (verdict-merki + mánuður).
            const noReports = !(+ars.last_year_inspected) && !skyrsla && !((ars._docYears || []).length);
            if (!noReports && !ars.nytt_manual) return '';
            const on = !!ars.nytt_manual, mm = +ars.inspect_month || 0;
            return `
          <div style="background:${on ? '#ede9fe' : 'var(--surface2)'};border:1px solid ${on ? '#c4b5fd' : 'var(--brd)'};border-radius:9px;padding:11px 13px;display:flex;flex-wrap:wrap;align-items:center;gap:12px">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;font-weight:700;color:${on ? '#6d28d9' : 'var(--ink1)'}">
              <input type="checkbox" class="_ars-nytt-chk" ${on ? 'checked' : ''} style="width:17px;height:17px;accent-color:#7c3aed;cursor:pointer">
              🆕 Nýr í þjónustu — bíður fyrstu skoðunar
            </label>
            ${on ? '<span style="background:#ede9fe;color:#7c3aed;font-size:11px;font-weight:800;padding:3px 10px;border-radius:99px">🆕 Nýtt</span>' : ''}
            <span style="flex:1"></span>
            <label style="display:flex;align-items:center;gap:6px;font-size:10px;color:var(--ink3);font-weight:700;text-transform:uppercase${on ? '' : ';opacity:.45;pointer-events:none'}">Skoðunarmánuður
              <select class="_ars-nytt-month" style="padding:5px 9px;border:1px solid var(--brd2);border-radius:6px;font:inherit;font-size:13px;color:var(--ink1);background:var(--surface);outline:none">
                <option value="0">— velja —</option>
                ${MONTHS_IS.map((n, i) => `<option value="${i + 1}" ${mm === i + 1 ? 'selected' : ''}>${n}</option>`).join('')}
              </select>
            </label>
          </div>`;
          })()}

          <!-- 📧 Póstsamskipti (2026-07-18, ósk Agnars): síðustu tölvupóstsamskipti
               við kúnnann úr eldklar-pósthólfunum (email_digest) — brot af nýjasta
               skeyti + ✨ AI-samantekt, stækkanlegt í alla söguna. -->
          <div id="_ars-postur" style="background:#f0f9ff;border:1px solid #bae6fd;border-radius:9px;padding:10px 13px">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
              <div style="font-size:10px;font-weight:700;color:#0369a1;text-transform:uppercase">📧 Póstsamskipti (eldklar)</div>
              <div style="display:flex;gap:6px">
                <button class="_ars-post-ai" type="button" style="display:none;background:none;border:1px solid #bae6fd;color:#0369a1;border-radius:5px;padding:2px 8px;cursor:pointer;font:inherit;font-size:11px">✨ AI-samantekt</button>
                <button class="_ars-post-more" type="button" style="display:none;background:none;border:1px solid #bae6fd;color:#0369a1;border-radius:5px;padding:2px 8px;cursor:pointer;font:inherit;font-size:11px">▼ Öll sagan</button>
              </div>
            </div>
            <div class="_ars-post-body" style="font-size:12px;color:#0c4a6e;margin-top:6px">⏳ Sæki póstsögu…</div>
            <div class="_ars-post-list" style="display:none;margin-top:8px;max-height:340px;overflow-y:auto;display:none;flex-direction:column;gap:5px"></div>
          </div>

          ${aminning ? `
          <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:9px;padding:10px 13px">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
              <div style="font-size:10px;font-weight:700;color:#92400e;text-transform:uppercase">📌 Áminning (úr skuldunautaskrá)</div>
              <button class="_ars-amin-del" type="button" title="Eyða áminningunni" style="background:none;border:1px solid #fde68a;color:#92400e;border-radius:5px;padding:2px 8px;cursor:pointer;font:inherit;font-size:11px">🗑 Eyða</button>
            </div>
            <div style="font-size:12px;color:#78350f;line-height:1.5;white-space:pre-wrap">${esc(aminning)}</div>
            ${ars.aminning_parsed && (ars.aminning_parsed.yfirferd_price || ars.aminning_parsed.hledsla_price) ? `
              <div style="margin-top:6px;display:flex;gap:10px;flex-wrap:wrap;font-size:10.5px;color:#92400e">
                ${ars.aminning_parsed.yfirferd_price ? `<span style="background:var(--surface);border:1px solid #fde68a;border-radius:5px;padding:2px 7px"><strong>Yfirferð:</strong> ${fmtKr(ars.aminning_parsed.yfirferd_price)}</span>` : ''}
                ${ars.aminning_parsed.hledsla_price ? `<span style="background:var(--surface);border:1px solid #fde68a;border-radius:5px;padding:2px 7px"><strong>Hleðsla:</strong> ${fmtKr(ars.aminning_parsed.hledsla_price)}</span>` : ''}
              </div>` : ''}
          </div>` : ''}

          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
              <div style="font-size:11px;font-weight:700;color:var(--ink2);text-transform:uppercase">🧰 Þjónustutæki  <span class="_ars-eq-total" style="color:var(--ink4);font-weight:500">(${eqTotal} alls)</span></div>
              <button class="_ars-eq-toggle" type="button" title="Breyta tölum" style="background:var(--brd);border:1px solid var(--brd);color:var(--ink2);border-radius:5px;padding:3px 8px;cursor:pointer;font:inherit;font-size:11px">✏️ Breyta</button>
            </div>
            <div class="_ars-eq-grid" style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px">
              ${eqRows.map(([k, label]) => {
                const v = +eq[k] || 0;
                return `<div data-eq-cell="${k}" style="background:${v?'var(--bg)':'var(--surface)'};border:1px solid ${v?'var(--brd2)':'var(--brd)'};border-radius:7px;padding:7px 9px;text-align:center;position:relative">
                  <div style="font-size:9.5px;color:var(--ink3);font-weight:600;line-height:1.2">${esc(label)}</div>
                  <div class="_ars-eq-val" style="font-size:18px;font-weight:800;color:${v?'var(--ink1)':'var(--brd2)'};margin-top:2px">${v||'·'}</div>
                  <input class="_ars-eq-input" data-eq="${k}" type="number" min="0" step="1" value="${v}" style="display:none;width:100%;padding:4px 6px;border:1px solid var(--brd2);border-radius:5px;font:inherit;font-size:14px;font-weight:700;color:var(--ink1);background:var(--surface);outline:none;text-align:center;margin-top:2px;box-sizing:border-box;-moz-appearance:textfield"/>
                </div>`;
              }).join('')}
            </div>
            <div class="_ars-eq-actions" style="display:none;gap:6px;margin-top:8px">
              <button class="_ars-eq-save" type="button" style="padding:6px 14px;background:#15803d;color:#fff;border:none;border-radius:6px;cursor:pointer;font:inherit;font-size:12px;font-weight:600">💾 Vista breytingar</button>
              <button class="_ars-eq-cancel" type="button" style="padding:6px 14px;background:var(--surface);color:var(--ink2);border:1px solid var(--brd2);border-radius:6px;cursor:pointer;font:inherit;font-size:12px">Hætta við</button>
              ${ars.equipment_manual ? `<button class="_ars-eq-clearovr" type="button" title="Fella handvirku tölurnar niður svo skýrslu-/tækjagögn flæði aftur" style="padding:6px 14px;background:#fffbeb;color:#92400e;border:1px dashed #d97706;border-radius:6px;cursor:pointer;font:inherit;font-size:12px;font-weight:600">↺ Hreinsa yfirskrift</button>` : ''}
            </div>
          </div>

          ${(() => {
            // 2026-06-24: per-tæki list with delete. The aggregate count grid
            // above is DERIVED LIVE from uttaeki, so reducing a number there never
            // sticks (it's recomputed on every render). To really remove a tæki the
            // uttaeki row itself must go — so list the units and let the user
            // hard-delete each one (FK-safe: clears taeki_events + skodunar_saga
            // first). Permanent so the tæki is also gone from the invoice/úttekt flow.
            const units = (ars._units || []).slice().sort((a, b) => String(a.serial || '').localeCompare(String(b.serial || ''), 'is'));
            if (!units.length) return '';
            return `
              <div>
                <div class="_ars-units-toggle" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;cursor:pointer;user-select:none">
                  <div style="font-size:11px;font-weight:700;color:var(--ink2);text-transform:uppercase">🧯 Stök tæki <span class="_ars-units-count" style="color:var(--ink4);font-weight:500">(${units.length})</span></div>
                  <span class="_ars-units-caret" style="color:var(--ink3);font-size:11px;font-weight:600">▸ Sýna / eyða</span>
                </div>
                <div class="_ars-units-list" style="display:none;flex-direction:column;gap:4px;max-height:260px;overflow-y:auto">
                  ${units.map(u => {
                    const cat = categoryOf(u.type, u.size);
                    return `<div class="_ars-unit-row" data-unit-id="${esc(u.id)}" style="display:flex;align-items:center;gap:8px;background:var(--surface2);border:1px solid var(--brd);border-radius:6px;padding:6px 10px;font-size:11.5px">
                      <span style="font-family:monospace;color:var(--ink2);min-width:84px">${esc(u.serial || '—')}</span>
                      <span style="flex:1;min-width:0;color:var(--ink1)">${esc(u.type || '—')}${u.size ? ' · ' + esc(u.size) : ''}</span>
                      <button class="_ars-unit-del" data-unit-id="${esc(u.id)}" data-unit-serial="${esc(u.serial || '')}" data-unit-cat="${esc(cat)}" type="button" title="Eyða þessu tæki varanlega" style="padding:4px 9px;background:var(--surface);border:1px solid #fecaca;color:#dc2626;border-radius:6px;cursor:pointer;font:inherit;font-size:11px;font-weight:600">🗑</button>
                    </div>`;
                  }).join('')}
                </div>
              </div>`;
          })()}

          ${(() => {
            // Pull Drive-link attachments from AppSettings.company_attachments
            const attsAll = (window.AppSettings && window.AppSettings.path && window.AppSettings.path('company_attachments')) || {};
            const list = attsAll[String(coId)] || [];
            if (!list.length) return '';
            // Sort newest year first
            const sorted = list.slice().sort((a, b) => (+b.year || 0) - (+a.year || 0));
            return `
              <div>
                <div style="font-size:11px;font-weight:700;color:var(--ink2);text-transform:uppercase;margin-bottom:6px">📎 Skjöl <span style="color:var(--ink4);font-weight:500">(${list.length})</span></div>
                <div style="display:flex;flex-direction:column;gap:4px">
                  ${sorted.map((a, idx) => {
                    // Drive-link entries get a direct <a> opening Drive viewer.
                    // Storage entries (have `path` but no drive_url/drive_id)
                    // get a click handler that fetches a signed URL — patch 111
                    // before this fix rendered href="#" which reloaded the SPA
                    // back to the list view.
                    const isStorage = !a.drive_url && !a.drive_id && a.path;
                    const url = a.drive_url || (a.drive_id && String(a.drive_id).indexOf('sb:') !== 0 ? 'https://brunaholf.netlify.app/api/skjal?id=' + encodeURIComponent(a.drive_id) : null);
                    const icon = a.kind === 'samningur' ? '📜' : '🧾';
                    const yearTag = a.year ? `<span style="background:#f0fdf4;color:#15803d;font-size:10px;font-weight:700;padding:1px 6px;border-radius:99px;border:1px solid #bbf7d0;margin-left:6px">${a.year}</span>` : '';
                    const autoTag = a.auto_matched ? '<span style="color:var(--ink4);font-size:10px" title="Sjálfkrafa pörun">✦</span>' : '';
                    const inner = `
                      <span style="font-size:14px">${icon}</span>
                      <span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(a.name || 'Skjal')}</span>
                      ${yearTag}
                      ${autoTag}
                      <span style="color:var(--ink4);font-size:10px">↗</span>`;
                    const baseStyle = "display:flex;align-items:center;gap:8px;background:var(--surface2);border:1px solid var(--brd);border-radius:6px;padding:6px 10px;text-decoration:none;color:var(--ink1);font-size:11.5px;transition:background .1s;text-align:left;width:100%;font:inherit;cursor:pointer";
                    if (isStorage) {
                      return `<button type="button" data-ars-att-co="${coId}" data-ars-att-idx="${idx}" style="${baseStyle}" onmouseover="this.style.background='var(--surface)';this.style.borderColor='var(--brd2)'" onmouseout="this.style.background='var(--bg)';this.style.borderColor='var(--brd)'">${inner}</button>`;
                    }
                    if (!url) {
                      return `<span title="Engin skráð slóð" style="${baseStyle};opacity:.65;cursor:default">${inner}</span>`;
                    }
                    return `<a href="${esc(url)}" target="_blank" rel="noopener" style="${baseStyle}" onmouseover="this.style.background='var(--surface)';this.style.borderColor='var(--brd2)'" onmouseout="this.style.background='var(--bg)';this.style.borderColor='var(--brd)'">${inner}</a>`;
                  }).join('')}
                </div>
              </div>
            `;
          })()}

          ${(() => {
            if (!history.length) return '';
            // Dedupe: úttektir sometimes records the same kt twice for the
            // same inspection month (e.g. the customer had two work orders
            // that month). Collapse by year+skodun, keeping the entry with
            // a status if both exist.
            const seen = {};
            for (const h of history) {
              const key = String(h.year) + '|' + String(h.skodun || '');
              if (!seen[key] || (!seen[key].stada && h.stada)) seen[key] = h;
            }
            const rows = Object.values(seen).sort((a, b) => String(b.year).localeCompare(String(a.year)));
            return `
            <div>
              <div style="font-size:11px;font-weight:700;color:var(--ink2);text-transform:uppercase;margin-bottom:6px">📜 Saga <span style="color:var(--ink4);font-weight:500">(${rows.length})</span></div>
              <div style="display:flex;flex-direction:column;gap:4px">
                ${rows.map(h => `
                  <div style="background:var(--surface2);border:1px solid var(--brd);border-radius:6px;padding:6px 10px;display:flex;justify-content:space-between;gap:10px;align-items:center;font-size:11.5px">
                    <div><strong style="color:var(--ink1)">${esc(String(h.year))}</strong> <span style="color:var(--ink3)">${esc(h.skodun || '')}</span></div>
                    <div style="color:var(--ink2);font-size:11px">${esc((h.stada||'').replace(/_/g, ' ')) || ''}</div>
                  </div>
                `).join('')}
              </div>
            </div>`;
          })()}

          <div style="display:flex;gap:7px;flex-wrap:wrap;padding-top:8px;border-top:1px solid var(--brd)">
            <button class="_ars-go-fyrirt" type="button" style="flex:1;min-width:140px;padding:8px 12px;background:var(--brand);color:#fff;border:none;border-radius:8px;cursor:pointer;font:inherit;font-size:12px;font-weight:600">🏢 Opna fyrirtæki</button>
            <button class="_ars-go-map" data-co-id="${c.id}" type="button" style="flex:1;min-width:140px;padding:8px 12px;background:var(--surface);color:var(--ink1);border:1px solid var(--brd2);border-radius:8px;cursor:pointer;font:inherit;font-size:12px;font-weight:600">🗺️ Sjá á korti</button>
            <button class="_ars-go-brunakerfi" type="button" style="flex:1;min-width:140px;padding:8px 12px;background:var(--surface);color:#dc2626;border:1px solid #fca5a5;border-radius:8px;cursor:pointer;font:inherit;font-size:12px;font-weight:600">🚨 Brunakerfi</button>
            <button class="_ars-go-samningur" data-co-id="${c.id}" type="button" style="flex:1;min-width:140px;padding:8px 12px;background:var(--surface);color:var(--ink1);border:1px solid var(--brd2);border-radius:8px;cursor:pointer;font:inherit;font-size:12px;font-weight:600">📑 Þjónustusamningur</button>
          </div>
        </div>
      </div>
    `;
    bg.addEventListener('click', e => {
      if (e.target === bg) bg.remove();
    });
    bg.querySelector('._ars-close').addEventListener('click', () => bg.remove());

    // 2026-07-23 (ósk Agnars): „Nýtt"-hak (fjólublátt) + skoðunarmánuður fyrir
    // fyrirtæki án skýrslu. Vistast í arsskodun_customers (nytt_manual + inspect_month).
    bg.querySelector('._ars-nytt-chk')?.addEventListener('change', async (e) => {
      const on = !!e.target.checked;
      try { if (window.__hakHopp && __hakHopp.bump) __hakHopp.bump('hak'); } catch (_) {}
      let ok;
      try { ok = await window.AppSettings.save({ arsskodun_customers: { [String(coId)]: { nytt_manual: on } } }); }
      catch (err) { alert('Vista mistókst: ' + (err && err.message || err)); return; }
      if (!ok) { alert('Vista mistókst'); return; }
      if (ars) ars.nytt_manual = on;
      if (c && c._ars) c._ars.nytt_manual = on;
      try { ovrLog(coId, 'nytt_manual', on ? '—' : '🆕', on ? '🆕 Nýtt' : '↺ hreinsað'); } catch (_) {}
      // Hak á Nýtt má ekki rífa modalinu (bg.remove + openDetail) — það lokaði
      // hliðarspjaldinu og hoppaði skruni. Gildið er þegar á checkboxinu.
    });
    bg.querySelector('._ars-nytt-month')?.addEventListener('change', async (e) => {
      const mv = parseInt(e.target.value, 10) || 0;
      const old = MONTHS_IS[(+ (ars && ars.inspect_month) || 0) - 1] || '—';
      let ok;
      try {
        ok = await window.AppSettings.save({ arsskodun_customers: { [String(coId)]: mv ? { inspect_month: mv, inspect_month_manual: true } : { inspect_month: 0, inspect_month_manual: false } } });
      } catch (err) { alert('Vista mistókst: ' + (err && err.message || err)); return; }
      if (!ok) { alert('Vista mistókst'); return; }
      if (ars) { ars.inspect_month = mv; ars.inspect_month_manual = !!mv; }
      try { ovrLog(coId, 'inspect_month', old, MONTHS_IS[mv - 1] || '↺ hreinsað'); } catch (_) {}
    });
    // „🏢 + Staðsetning" — nýr staður á SÖMU kt (rekstrarfélag). Forfyllir kt+nafn
    // svo hann tengist sömu base sjálfkrafa (gegnum trigger) og geti ekki misritast.
    bg.querySelector('._ars-add-site')?.addEventListener('click', async () => {
      const baseNafn = String(c.nafn || '').replace(/\s*[-–—].*$/, '').trim() || c.nafn || '';
      bg.remove();
      // 29.10.2026: skýr leið fyrir nýjan stað (patch 490) — sýnir staðina sem eru til og varar við heimilisfangi sem er þegar skráð.
      // Vanti patch 490 helst gamli glugginn að neðan óbreyttur.
      if (window.NyskraningVorn && typeof NyskraningVorn.nyrStadur === 'function') {
        let nyr = null;
        try { nyr = await NyskraningVorn.nyrStadur({ kennitala: c.kennitala, felagsnafn: c.nafn, customer_base_id: c.customer_base_id, thjonusta: true }); } catch (_) { nyr = null; }
        if (nyr) {
          try { if (window.Companies && Array.isArray(Companies.list) && !Companies.list.some(x => x && x.id === nyr.id)) Companies.list.push(nyr); } catch (_) {}
          try { Companies._loadP = null; Companies._loadHofst = 0; } catch (_) {}
          try { await loadAll(); render(); } catch (_) {}
          setTimeout(() => {
            try { if (typeof window._openCompanySafe === 'function') { window._openCompanySafe(nyr.id); return; } } catch (_) {}
            openDetail(nyr.id);
          }, 100);
        }
        return;
      }
      openNewCompanyDialog({
        title: '🏢 Bæta við staðsetningu',
        hint: 'Nýr staður undir <b>' + esc(c.nafn || '') + '</b> (sama kennitala → sama rekstrarfélag). Sláðu bara inn heimilisfangið; kt+nafn eru forfyllt og staðurinn tengist sjálfkrafa.',
        nafn: baseNafn + ' - ',
        kennitala: c.kennitala || '',
        heimilisfang: '',
      });
    });

    // Delegated click for storage-backed attachments (those rendered as
    // <button data-ars-att-co data-ars-att-idx> because they have a `path`
    // but no drive_url/drive_id). Fetch signed URL via patch 111 and open
    // in a new tab — never let it bubble up to whatever was eating clicks
    // and reloading the SPA.
    bg.addEventListener('click', async e => {
      const btn = e.target.closest('button[data-ars-att-co][data-ars-att-idx]');
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      const coId = +btn.dataset.arsAttCo;
      const idx  = +btn.dataset.arsAttIdx;
      const attsAll = (window.AppSettings && window.AppSettings.path && window.AppSettings.path('company_attachments')) || {};
      const list = attsAll[String(coId)] || [];
      const sorted = list.slice().sort((a, b) => (+b.year || 0) - (+a.year || 0));
      const att = sorted[idx];
      if (!att || !att.path) return;
      const CA = window.CompanyAttachments;
      const url = CA && CA.getPublicUrl ? await CA.getPublicUrl(att.path) : null;
      if (!url) { alert('Gat ekki opnað skjalið.'); return; }
      window.open(url, '_blank', 'noopener');
    });

    // ── Contact info editing ────────────────────────────────────────────
    const infoView = bg.querySelector('._ars-info-view');
    const infoEdit = bg.querySelector('._ars-info-edit');
    const infoToggle = bg.querySelector('._ars-info-toggle');
    function setInfoMode(editing) {
      infoView.style.display = editing ? 'none' : '';
      infoEdit.style.display = editing ? '' : 'none';
      infoToggle.style.display = editing ? 'none' : '';
    }
    infoToggle.addEventListener('click', () => setInfoMode(true));
    bg.querySelector('._ars-info-cancel').addEventListener('click', () => setInfoMode(false));
    bg.querySelector('._ars-info-save').addEventListener('click', async () => {
      const patch = {};
      infoEdit.querySelectorAll('input[data-field]').forEach(i => {
        const f = i.dataset.field;
        const v = String(i.value || '').trim();
        // Only include fields that actually changed (null-vs-empty equivalence)
        if (v !== String(c[f] || '').trim()) patch[f] = v || null;
      });
      // Skoðunarmánuður — handvirkt val vistast í arsskodun_customers blobið
      // (AppSettings) og VINNUR yfir skýrslu-mánuðinn (inspect_month_manual).
      let monthChanged = false;
      const mSel = infoEdit.querySelector('._ars-month-edit');
      if (mSel) {
        const mv = parseInt(mSel.value, 10) || 0;
        if (mv !== (+ars.inspect_month || 0)) {
          monthChanged = true;
          try {
            // Vista AÐEINS þennan reit með 0/false sentinel við hreinsun. Áður var
            // `delete` keyrt á LIFANDI blob úr AppSettings.path(); deep-merge getur
            // ekki eytt lykli svo mánuðurinn kom aftur við endurhleðslu (fix
            // 2026-08-22, save-audit F3). Sama leið og hreinsun á línu ~1189.
            const patch = (mv >= 1 && mv <= 12)
              ? { inspect_month: mv, inspect_month_manual: true }
              : { inspect_month: 0, inspect_month_manual: false };
            let ok = true;
            if (window.AppSettings && AppSettings.save) ok = await AppSettings.save({ arsskodun_customers: { [String(coId)]: patch } });
            if (!ok) { alert('Mánuður vistaðist ekki'); return; }
            ovrLog(coId, 'inspect_month', MONTHS_IS[(+ars.inspect_month || 0) - 1] || '—', MONTHS_IS[mv - 1] || '↺ hreinsað');
            ars.inspect_month = mv || undefined;
          } catch (e) { alert('Mánuður vistaðist ekki: ' + (e.message || e)); }
        }
      }
      if (!Object.keys(patch).length) {
        if (monthChanged) { bg.remove(); loadAll().then(render); return; }
        setInfoMode(false); return;
      }
      const SB = getSB();
      if (!SB) { alert('Engin tenging við gagnagrunn'); return; }
      const _oldNafn = (c.nafn || '').trim();
      const { error } = await SB.from('fyrirtaeki').update(patch).eq('id', coId);
      if (error) { alert('Vista mistókst: ' + error.message); return; }
      // 527: viðvörun um það sem þarf mannshönd eftir nafn-/heimilisfangs-/kt-breytingu — stöðvar aldrei vistun
      try { if (window.AudkenniVidvorun) window.AudkenniVidvorun.eftirVistun(SB, coId, c, Object.assign({}, c, patch)); } catch (_) {}
      // 2026-08-13 — LÁTA NAFNBREYTINGU FYLGJA TÆKJUNUM (sama og 14-companies-
      // openedit.js:178). Þetta breytingarform getur breytt `nafn` og tækin
      // (uttaeki/lanstaeki) tengjast fyrirtækinu AÐEINS gegnum client-nafnið.
      if (patch.nafn && _oldNafn && patch.nafn !== _oldNafn) {
        for (const tafla of ['uttaeki', 'lanstaeki']) {
          try {
            const cc = await SB.from(tafla).update({ client: patch.nafn }).eq('client', _oldNafn);
            if (cc && cc.error) console.warn('[153] cascade ' + tafla + ':', cc.error.message);
          } catch (e) { console.warn('[153] cascade ' + tafla + ':', e && e.message); }
        }
        try { if (window.DB && DB.refresh) DB.refresh(); } catch (_) {}
      }
      // Update local cache + close modal & re-render
      Object.assign(c, patch);
      Object.assign(_cache.byId[coId] || {}, patch);
      const inList = _cache.list.find(x => x.id === coId);
      if (inList) Object.assign(inList, patch);
      bg.remove();
      render();
    });

    // ── Equipment editing ──────────────────────────────────────────────
    const eqGrid = bg.querySelector('._ars-eq-grid');
    const eqToggle = bg.querySelector('._ars-eq-toggle');
    const eqActions = bg.querySelector('._ars-eq-actions');
    function setEqMode(editing) {
      eqGrid.querySelectorAll('._ars-eq-val').forEach(el => el.style.display = editing ? 'none' : '');
      eqGrid.querySelectorAll('._ars-eq-input').forEach(el => el.style.display = editing ? '' : 'none');
      eqActions.style.display = editing ? 'flex' : 'none';
      eqToggle.style.display = editing ? 'none' : '';
    }
    // 📧 Póstsamskipti — sækja úr email_digest og teikna í _ars-postur boxið.
    (async () => {
      const box = bg.querySelector('#_ars-postur');
      if (!box) return;
      const bodyEl = box.querySelector('._ars-post-body');
      const listEl = box.querySelector('._ars-post-list');
      const aiBtn = box.querySelector('._ars-post-ai');
      const moreBtn = box.querySelector('._ars-post-more');
      const SB = (window.DB && DB.sb) || null;
      if (!SB) { bodyEl.textContent = 'Póstgrunnur ekki tiltækur'; return; }
      const nf = String(c.netfang || '').trim().toLowerCase();
      const ktDash = (() => { const d = String(c.kennitala || '').replace(/\D/g, ''); return d.length === 10 ? d.slice(0, 6) + '-' + d.slice(6) : ''; })();
      let msgs = [];
      try {
        const seen = new Set();
        const add = r => { (r && r.data || []).forEach(m => { if (!seen.has(m.id)) { seen.add(m.id); msgs.push(m); } }); };
        const COLS = 'id,account,folder,sender_name,sender_email,to_addresses,subject,snippet,body_preview,received_at';
        if (nf) {
          add(await SB.from('email_digest').select(COLS).or('sender_email.eq.' + nf + ',to_addresses.ilike.%' + nf + '%').order('received_at', { ascending: false }).limit(30));
        }
        if (ktDash) {
          add(await SB.from('email_digest').select(COLS).or('subject.ilike.%' + ktDash + '%,body_preview.ilike.%' + ktDash + '%').order('received_at', { ascending: false }).limit(15));
        }
        msgs.sort((a, b) => String(b.received_at).localeCompare(String(a.received_at)));
      } catch (e) { bodyEl.textContent = 'Villa við póstleit: ' + (e.message || e); return; }
      if (!msgs.length) {
        bodyEl.innerHTML = '<span style="color:#64748b;font-style:italic">Engin póstsamskipti fundust' + (nf ? '' : ' — ekkert netfang skráð á fyrirtækið') + '</span>';
        return;
      }
      const dirTag = m => (m.folder === 'SENT')
        ? '<span style="background:#dcfce7;color:#15803d;border-radius:99px;padding:0 7px;font-size:10px;font-weight:700">↗ Sent</span>'
        : '<span style="background:#e0f2fe;color:#0369a1;border-radius:99px;padding:0 7px;font-size:10px;font-weight:700">↘ Móttekið</span>';
      const dt = m => esc(String(m.received_at || '').slice(0, 10));
      const latest = msgs[0];
      bodyEl.innerHTML =
        '<div style="display:flex;gap:7px;align-items:center;flex-wrap:wrap">' + dirTag(latest) +
          '<span style="font-weight:700">' + esc(latest.subject || '(ekkert efni)') + '</span>' +
          '<span style="color:#64748b;font-size:11px">' + dt(latest) + ' · ' + esc(latest.sender_email || '') + '</span></div>' +
        '<div style="margin-top:4px;color:#334155;font-size:11.5px;line-height:1.5;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">' + esc(latest.snippet || latest.body_preview || '') + '</div>';
      moreBtn.style.display = ''; moreBtn.textContent = '▼ Öll sagan (' + msgs.length + ')';
      aiBtn.style.display = '';
      let open = false;
      moreBtn.addEventListener('click', () => {
        open = !open;
        listEl.style.display = open ? 'flex' : 'none';
        moreBtn.textContent = (open ? '▲ Fela' : '▼ Öll sagan (' + msgs.length + ')');
        if (open && !listEl.childElementCount) {
          listEl.innerHTML = msgs.map((m, i) =>
            '<div class="_ars-post-row" data-i="' + i + '" style="background:var(--surface,#fff);border:1px solid #bae6fd;border-radius:7px;padding:6px 9px;cursor:pointer">' +
              '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;font-size:11.5px">' + dirTag(m) +
                '<span style="font-weight:700;color:#0c4a6e">' + esc(m.subject || '(ekkert efni)') + '</span>' +
                '<span style="color:#64748b;font-size:10.5px">' + dt(m) + ' · ' + esc(m.sender_email || '') + '</span></div>' +
              '<div class="_ars-post-full" style="display:none;margin-top:4px;font-size:11.5px;color:#334155;white-space:pre-wrap;line-height:1.5"></div>' +
            '</div>').join('');
          listEl.querySelectorAll('._ars-post-row').forEach(row => row.addEventListener('click', () => {
            const full = row.querySelector('._ars-post-full');
            const m = msgs[+row.dataset.i];
            if (full.style.display === 'none') { full.textContent = m.body_preview || m.snippet || '(ekkert innihald í grunni)'; full.style.display = ''; }
            else full.style.display = 'none';
          }));
        }
      });
      aiBtn.addEventListener('click', async () => {
        aiBtn.disabled = true; aiBtn.textContent = '⏳…';
        try {
          const ctxt = msgs.slice(0, 6).map(m => dt(m) + ' ' + (m.folder === 'SENT' ? '[VIÐ SENDUM]' : '[ÞEIR SENDU]') + ' ' + (m.subject || '') + ': ' + String(m.snippet || m.body_preview || '').slice(0, 220)).join(' | ');
          const r = await fetch('/api/tv-summary', { method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ items: [{ id: 'p', customer_nafn: c.nafn, type: 'samskipti', title: 'Samantekt á póstsamskiptum — hver er staðan?', notes: ctxt }] }) });
          const d = await r.json();
          const s = d && d.summaries && d.summaries.p;
          if (s) bodyEl.insertAdjacentHTML('afterbegin', '<div style="background:#fef9c3;border:1px solid #fde047;border-radius:6px;padding:5px 9px;margin-bottom:6px;font-size:11.5px;color:#713f12"><b>✨ AI:</b> ' + esc(s) + '</div>');
          else throw new Error((d && d.error) || 'ekkert svar');
        } catch (e) { alert('AI-samantekt mistókst: ' + (e.message || e)); }
        finally { aiBtn.disabled = false; aiBtn.textContent = '✨ AI-samantekt'; }
      });
    })();

    // 2026-07-17: eyða gamalli áminningu (innfluttur texti úr skuldunautaskrá
    // sem enginn ritill náði til — „get ekki eytt af prófílnum").
    const aminDel = bg.querySelector('._ars-amin-del');
    if (aminDel) aminDel.addEventListener('click', async () => {
      // 2026-08-29: var innbyggt confirm(). Confirm.show er það sem appið notar
      // annars staðar og virkar líka þar sem innbyggði glugginn er bældur.
      const yes = (window.Confirm && Confirm.show)
        ? await Confirm.show('Eyða áminningunni af þessu fyrirtæki?', { danger: true, okText: 'Eyða' })
        : confirm('Eyða áminningunni af þessu fyrirtæki?');
      if (!yes) return;
      if (!(window.AppSettings && AppSettings.save)) {
        alert('Vistun ekki tiltæk — AppSettings hlóðst ekki. Endurhlaða síðuna.');
        return;
      }
      aminDel.disabled = true;
      let ok = false, err = '';
      try { ok = await AppSettings.save({ [STORAGE_KEY]: { [String(coId)]: { aminning: '' } } }); }
      catch (e) { err = (e && e.message) || String(e); }
      aminDel.disabled = false;
      if (!ok) { alert('Vistun mistókst' + (err ? ' — ' + err : ' — engin skýring frá vistun') + '.\nÁminningin er ÓBREYTT.'); return; }
      ovrLog(coId, 'aminning', 'texti', '');
      const c2 = (_cache.list || []).find(x => +x.id === coId);
      if (c2 && c2._ars) c2._ars.aminning = '';
      const box = aminDel.closest('div[style*="fffbeb"]');
      if (box) box.remove();
      render();
    });
    eqToggle.addEventListener('click', () => setEqMode(true));
    bg.querySelector('._ars-eq-cancel').addEventListener('click', () => setEqMode(false));
    // ⚡ Lagfæringar-hamur: opnað beint úr Tæki-reit listans → tækjahlutinn
    // strax í breytingaham og skrunað að honum (endurnýtir setEqMode — enginn
    // annar tækjaritill).
    if (opts.eqEdit) {
      setEqMode(true);
      setTimeout(() => { try { eqGrid.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (_) {} }, 60);
    }
    bg.querySelector('._ars-eq-save').addEventListener('click', async () => {
      const newEq = {};
      eqGrid.querySelectorAll('._ars-eq-input').forEach(i => {
        newEq[i.dataset.eq] = Math.max(0, parseInt(i.value, 10) || 0);
      });
      // Save to AppSettings.arsskodun_customers[coId].equipment
      if (!window.AppSettings || !window.AppSettings.save) {
        alert('Engar stillingar tiltækar'); return;
      }
      const allMap = (window.AppSettings.path && window.AppSettings.path(STORAGE_KEY)) || {};
      const entry = Object.assign({}, allMap[String(coId)] || {});
      entry.co_id = coId;
      entry.equipment = newEq;
      // 2026-07-16 (Lagfæringar-hamur): handvirk tala vinnur yfir uttaeki-
      // afleiðsluna OG skýrslu-facts í loadAll (sama mynstur og inspect_month_manual).
      entry.equipment_manual = true;
      // 2026-06: use the SAME canonical pricing as the list card
      // (loadYfirferdPrices — yfirferð + hleðsla × VSK per category) so the
      // detail estimate can never diverge from the card again. Single source
      // of truth — no separate yfirferð-only formula + add-ons.
      const PRICES = await loadYfirferdPrices(window.DB && window.DB.sb);
      let total = 0;
      for (const k in newEq) {
        const qty = +newEq[k] || 0;
        if (!qty) continue;
        total += qty * (PRICES[k] != null ? PRICES[k] : (PRICES.annad || 0));
      }
      if (total > 0) total += SKYRSLUGERD + AKSTUR_UNIT * (+entry.akstur_multiplier || 1);
      entry.estimated_yearly = Math.round(total);
      // RACE-vörn (sama og _ars-tu-toggle 2026-07-15): skrifa AÐEINS þessa
      // færslu — AppSettings.save djúp-merge-ar, svo aðrar raðir haldast.
      const ok = await window.AppSettings.save({ [STORAGE_KEY]: { [String(coId)]: entry } });
      if (!ok) { alert('Vista mistókst'); return; }
      ovrLog(coId, 'equipment', JSON.stringify((c._ars && c._ars.equipment) || {}), JSON.stringify(newEq));
      // Update local cache + redraw page so the card reflects new counts
      if (c._ars) { c._ars.equipment = newEq; c._ars.estimated_yearly = entry.estimated_yearly; c._ars.equipment_manual = true; }
      bg.remove();
      render();
    });
    // ↺ Hreinsa tækja-yfirskrift — skýrslu-/tækjagögnin flæða aftur.
    bg.querySelector('._ars-eq-clearovr')?.addEventListener('click', async () => {
      const ok = (window.AppSettings && AppSettings.save)
        ? await AppSettings.save({ [STORAGE_KEY]: { [String(coId)]: { equipment_manual: false } } })
        : false;
      if (!ok) { alert('Vista mistókst'); return; }
      bg.remove();
      try { await loadAll(); } catch (_) {}
      render();
    });

    // ── Stök tæki: expand/collapse + per-unit soft-delete (status='urelt') ──
    const unitsToggle = bg.querySelector('._ars-units-toggle');
    const unitsListEl = bg.querySelector('._ars-units-list');
    if (unitsToggle && unitsListEl) {
      unitsToggle.addEventListener('click', () => {
        const open = unitsListEl.style.display !== 'none';
        unitsListEl.style.display = open ? 'none' : 'flex';
        const caret = bg.querySelector('._ars-units-caret');
        if (caret) caret.textContent = open ? '▸ Sýna / eyða' : '▾ Fela';
      });
    }
    bg.addEventListener('click', async e => {
      const delBtn = e.target.closest('._ars-unit-del');
      if (!delBtn) return;
      e.preventDefault();
      e.stopPropagation();
      const unitId = delBtn.dataset.unitId;
      const serial = delBtn.dataset.unitSerial || ('tæki #' + unitId);
      const cat = delBtn.dataset.unitCat;
      let ok;
      if (window.Confirm && typeof Confirm.show === 'function') {
        ok = await Confirm.show(
          'Eyða tækinu „' + serial + '" varanlega?\n\nTækið og öll saga þess er fjarlægð úr kerfinu. Þetta er EKKI afturkræft.',
          { danger: true, okText: 'Eyða' }
        );
      } else {
        ok = confirm('Eyða tækinu "' + serial + '" varanlega? Þetta er EKKI afturkræft.');
      }
      if (!ok) return;
      const SB = window.DB && window.DB.sb;
      if (!SB) { alert('Engin gagnabankatenging'); return; }
      delBtn.disabled = true;
      const prevTxt = delBtn.textContent; delBtn.textContent = '…';
      try {
        // Hard delete. uttaeki.id is referenced by taeki_events.unit_id +
        // skodunar_saga.unit_id (FK, no cascade) — clear the children first or
        // the delete throws "violates foreign key constraint".
        const _ce = await Promise.all([
          SB.from('taeki_events').delete().eq('unit_id', unitId),
          SB.from('skodunar_saga').delete().eq('unit_id', unitId)
        ]);
        const _cerr = _ce.find(x => x && x.error);
        if (_cerr) throw _cerr.error;
        const r = await SB.from('uttaeki').delete().eq('id', unitId);
        if (r.error) throw r.error;
      } catch (err) {
        alert('Tókst ekki að eyða: ' + (err.message || err));
        delBtn.disabled = false; delBtn.textContent = prevTxt;
        return;
      }
      if (window.Toast && Toast.show) Toast.show('🗑 Tæki „' + serial + '" eytt');
      // Anti-flash: drop from the DB unit cache if present.
      try {
        if (window.DB && DB.cache && Array.isArray(DB.cache.units)) {
          const i = DB.cache.units.findIndex(u => String(u.id) === String(unitId));
          if (i >= 0) DB.cache.units.splice(i, 1);
        }
      } catch (_) {}
      // In-place modal update so the user can keep deleting without a flash.
      const row = delBtn.closest('._ars-unit-row');
      if (row) row.remove();
      const remaining = bg.querySelectorAll('._ars-unit-row').length;
      const cntEl = bg.querySelector('._ars-units-count');
      if (cntEl) cntEl.textContent = '(' + remaining + ')';
      const eqTotalEl = bg.querySelector('._ars-eq-total');
      if (eqTotalEl) {
        const n = Math.max(0, (parseInt((eqTotalEl.textContent.match(/\d+/) || ['0'])[0], 10) || 0) - 1);
        eqTotalEl.textContent = '(' + n + ' alls)';
      }
      if (cat) {
        const cell = bg.querySelector('[data-eq-cell="' + cat + '"]');
        if (cell) {
          const valEl = cell.querySelector('._ars-eq-val');
          const inp = cell.querySelector('._ars-eq-input');
          const nv = Math.max(0, (parseInt((valEl && valEl.textContent) || '0', 10) || 0) - 1);
          if (valEl) valEl.textContent = nv || '·';
          if (inp) inp.value = nv;
        }
      }
      // Refresh underlying data + background list. The modal lives on
      // document.body, so render() (which only rewrites #ars-main) keeps it open.
      try { await loadAll(); render(); } catch (_) {}
    });

    bg.querySelector('._ars-go-fyrirt').addEventListener('click', () => {
      bg.remove();
      if (window._openCompanySafe) window._openCompanySafe(coId);
      else if (window.App && App.switchView) App.switchView('companies');
    });
    bg.querySelector('._ars-go-map').addEventListener('click', () => {
      // Switch view FIRST, then remove modal — bg.remove() can trigger
      // MutationObservers that re-render Ársskoðun and steal focus back.
      openOnMap(coId);
      bg.remove();
    });
    bg.querySelector('._ars-go-brunakerfi').addEventListener('click', () => {
      bg.remove();
      if (window.App && App.switchView) App.switchView('brunakerfi');
    });
    // 2026-05-31: open the prefilled Þjónustusamningur (aðal) template for this
    // company, same as the company-detail page button.
    const _samnBtn = bg.querySelector('._ars-go-samningur');
    if (_samnBtn) _samnBtn.addEventListener('click', () => {
      bg.remove();
      if (window.DocTemplates && DocTemplates.openForCompany) DocTemplates.openForCompany(coId);
    });
    document.body.appendChild(bg);
  }

  // ── New-company dialog ───────────────────────────────────────────────────
  // Lightweight inline form: nafn + kennitala + heimilisfang + sími + netfang.
  // Saves directly into fyrirtaeki (no Ársskoðun data — they can edit it
  // afterwards from the detail modal). Reloads the list on success.
  // prefill (valfrjálst): { nafn, kennitala, heimilisfang, title, hint }
  // Notað af „+ Bæta við staðsetningu" til að forfylla kt+nafn svo nýr staður
  // tengist sömu base sjálfkrafa (gegnum trigger) og geti ekki mis-tengst.
  function openNewCompanyDialog(prefill) {
    prefill = prefill || {};
    document.querySelectorAll('._ars-modal-bg').forEach(n => n.remove());
    const bg = document.createElement('div');
    bg.className = '_ars-modal-bg';
    bg.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,0.55);z-index:9999;display:flex;align-items:flex-start;justify-content:center;padding:60px 16px;overflow-y:auto';
    bg.innerHTML = `
      <div style="background:var(--surface);border-radius:14px;max-width:520px;width:100%;box-shadow:0 25px 60px rgba(0,0,0,0.4);overflow:hidden">
        <div style="padding:14px 18px;border-bottom:1px solid var(--brd);display:flex;justify-content:space-between;align-items:center">
          <div style="font-size:16px;font-weight:700;color:var(--ink1)">${prefill.title || '+ Nýtt fyrirtæki'}</div>
          <button class="_ars-new-close" type="button" style="background:transparent;border:none;font-size:24px;color:var(--ink4);cursor:pointer;line-height:1;padding:0 4px">×</button>
        </div>
        <div style="padding:18px;display:flex;flex-direction:column;gap:10px">
          ${prefill.hint ? `<div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:8px 11px;font-size:12.5px;color:#1e40af">${prefill.hint}</div>` : ''}
          <div style="position:relative">
            <label style="display:flex;flex-direction:column;gap:3px;font-size:11px;color:var(--ink2);font-weight:700;text-transform:uppercase">🔍 Leita í fyrirtækjaskrá (RSK)
              <input class="_ars-rsk-q" placeholder="Nafn eða kennitala…" autocomplete="off" style="padding:8px 11px;border:1.5px solid #93c5fd;border-radius:7px;font:inherit;font-size:14px;color:var(--ink1);background:var(--surface);outline:none"/>
            </label>
            <div class="_ars-rsk-res" style="display:none;position:absolute;left:0;right:0;top:100%;z-index:10;background:var(--surface);border:1px solid var(--brd2);border-radius:8px;box-shadow:0 12px 30px rgba(0,0,0,.25);max-height:240px;overflow-y:auto"></div>
          </div>
          <label style="display:flex;flex-direction:column;gap:3px;font-size:11px;color:var(--ink2);font-weight:700;text-transform:uppercase">Nafn *<input data-f="nafn" required style="padding:8px 11px;border:1px solid var(--brd2);border-radius:7px;font:inherit;font-size:14px;color:var(--ink1);background:var(--surface);outline:none"/></label>
          <label style="display:flex;flex-direction:column;gap:3px;font-size:11px;color:var(--ink2);font-weight:700;text-transform:uppercase">Kennitala<input data-f="kennitala" placeholder="123456-7890" style="padding:8px 11px;border:1px solid var(--brd2);border-radius:7px;font:inherit;font-size:14px;color:var(--ink1);background:var(--surface);outline:none;font-family:monospace"/></label>
          <label style="display:flex;flex-direction:column;gap:3px;font-size:11px;color:var(--ink2);font-weight:700;text-transform:uppercase">Heimilisfang<input data-f="heimilisfang" style="padding:8px 11px;border:1px solid var(--brd2);border-radius:7px;font:inherit;font-size:14px;color:var(--ink1);background:var(--surface);outline:none"/></label>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
            <label style="display:flex;flex-direction:column;gap:3px;font-size:11px;color:var(--ink2);font-weight:700;text-transform:uppercase">Sími<input data-f="simi" style="padding:8px 11px;border:1px solid var(--brd2);border-radius:7px;font:inherit;font-size:14px;color:var(--ink1);background:var(--surface);outline:none"/></label>
            <label style="display:flex;flex-direction:column;gap:3px;font-size:11px;color:var(--ink2);font-weight:700;text-transform:uppercase">Netfang<input data-f="netfang" type="email" style="padding:8px 11px;border:1px solid var(--brd2);border-radius:7px;font:inherit;font-size:14px;color:var(--ink1);background:var(--surface);outline:none"/></label>
          </div>
          <label style="display:flex;flex-direction:column;gap:3px;font-size:11px;color:var(--ink2);font-weight:700;text-transform:uppercase">Tengiliður<input data-f="tengiliður" style="padding:8px 11px;border:1px solid var(--brd2);border-radius:7px;font:inherit;font-size:14px;color:var(--ink1);background:var(--surface);outline:none"/></label>
          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;padding:9px 11px;border:1px solid var(--brd2);border-radius:8px;background:var(--surface2,transparent)">
            <label style="display:flex;align-items:center;gap:6px;font-size:13px;color:var(--ink1);cursor:pointer"><input type="checkbox" class="_ars-new-nytt"/> 🆕 Nýtt í þjónustu</label>
            <label style="display:flex;align-items:center;gap:6px;font-size:13px;color:var(--ink1)">Skoðunarmánuður
              <select class="_ars-new-manudur" style="padding:5px 8px;border:1px solid var(--brd2);border-radius:6px;font:inherit;font-size:13px;color:var(--ink1);background:var(--surface)"><option value="0">— ekki valinn —</option>${MONTHS_IS.map((m, i) => '<option value="' + (i + 1) + '">' + esc(m) + '</option>').join('')}</select>
            </label>
          </div>
          <div class="_ars-new-err" style="color:#dc2626;font-size:12px;display:none"></div>
          <div style="display:flex;gap:8px;margin-top:6px">
            <button class="_ars-new-save" type="button" style="flex:1;padding:9px 14px;background:#15803d;color:#fff;border:none;border-radius:8px;cursor:pointer;font:inherit;font-size:13px;font-weight:700">💾 Vista</button>
            <button class="_ars-new-cancel" type="button" style="padding:9px 14px;background:var(--surface);color:var(--ink2);border:1px solid var(--brd2);border-radius:8px;cursor:pointer;font:inherit;font-size:13px">Hætta við</button>
          </div>
          ${prefill.hint ? `<div style="border-top:1px solid var(--brd);padding-top:10px;font-size:12px;line-height:1.55;color:var(--ink3)">
            <b style="color:var(--ink2)">Svona bætir þú við stað:</b>
            <ul style="margin:4px 0 0;padding-left:18px">
              <li>Nafnið er „félag - heimilisfang“, t.d. <i>ProLan ehf. - Suðurhella 5</i> — svo staðirnir þekkist í sundur.</li>
              <li><b>Láttu kennitöluna vera</b> óbreytta. Þá tengist staðurinn sama greiðanda og fær sjálfkrafa næsta staðarnúmer (nr. 2, 3 …).</li>
              <li>Ekki búa til nýtt fyrirtæki með aðra kennitölu — þá tvískráist staðurinn og tæki tvítelst.</li>
              <li>Eftir vistun opnast fyrirtækjaprófíll staðarins svo þú getir fyllt inn tæki, tengiliði og aðrar upplýsingar.</li>
              <li>„Nýtt í þjónustu“ og skoðunarmánuður eru valkvæð — hægt að setja síðar á staðnum.</li>
            </ul></div>` : ''}
        </div>
      </div>
    `;
    bg.addEventListener('click', e => { if (e.target === bg) bg.remove(); });
    bg.querySelector('._ars-new-close').addEventListener('click', () => bg.remove());
    bg.querySelector('._ars-new-cancel').addEventListener('click', () => bg.remove());
    // Forfylla úr prefill (t.d. „+ Bæta við staðsetningu" → kt+nafn frá sama félagi)
    ['nafn', 'kennitala', 'heimilisfang'].forEach(f => {
      if (prefill[f] != null) { const el = bg.querySelector('input[data-f="' + f + '"]'); if (el) el.value = prefill[f]; }
    });
    // Ef kt er forfyllt → fókusa á heimilisfang (það eina sem eftir er að slá inn)
    const focusF = prefill.kennitala ? 'heimilisfang' : 'nafn';
    setTimeout(() => { const el = bg.querySelector('input[data-f="' + focusF + '"]'); if (el) el.focus(); }, 50);

    // ── RSK-leit (verkefni 5bc7106c, 2026-07-14) ──────────────────────────
    // Nafn eða kt → /api/kt-lookup (?nafn= listar úr fyrirtækjaskrá, ?kt= flettir
    // upp einni). Smellur á niðurstöðu fyllir Nafn + Kennitala + Heimilisfang.
    (() => {
      const q = bg.querySelector('._ars-rsk-q');
      const res = bg.querySelector('._ars-rsk-res');
      if (!q || !res) return;
      let t = null, seq = 0;
      const fill = (r) => {
        const set = (f, v) => { const el = bg.querySelector('input[data-f="' + f + '"]'); if (el && v) el.value = v; };
        set('nafn', r.nafn);
        set('kennitala', r.kennitala ? r.kennitala.replace(/^(\d{6})(\d{4})$/, '$1-$2') : '');
        set('heimilisfang', r.heimilisfang_full || r.heimilisfang || '');
        res.style.display = 'none';
        q.value = r.nafn || q.value;
      };
      const show = (items, note) => {
        if (!items.length && !note) { res.style.display = 'none'; return; }
        res.innerHTML = (note ? '<div style="padding:8px 11px;font-size:12px;color:var(--ink4)">' + note + '</div>' : '') +
          items.map((r, i) =>
            '<button type="button" class="_ars-rsk-hit" data-i="' + i + '" style="display:block;width:100%;text-align:left;padding:8px 11px;background:transparent;border:none;border-bottom:1px solid var(--brd);cursor:pointer;font:inherit">' +
              '<div style="font-size:13px;font-weight:600;color:var(--ink1)">' + esc(r.nafn || '') + '</div>' +
              '<div style="font-size:11.5px;color:var(--ink4);font-family:monospace">' + esc(r.kennitala || '') + '</div>' +
              (r.heimilisfang_full ? '<div style="font-size:11.5px;color:var(--ink3)">' + esc(r.heimilisfang_full) + '</div>' : '') +
            '</button>').join('');
        res.style.display = 'block';
        res.querySelectorAll('._ars-rsk-hit').forEach(b => b.addEventListener('click', () => fill(items[+b.dataset.i])));
      };
      q.addEventListener('input', () => {
        clearTimeout(t);
        const val = q.value.trim();
        const digits = val.replace(/[^0-9]/g, '');
        if (val.length < 2) { res.style.display = 'none'; return; }
        t = setTimeout(async () => {
          const mySeq = ++seq;
          show([], '⏳ Leita í RSK…');
          try {
            let items = [];
            if (digits.length === 10) {
              const r = await fetch('/api/kt-lookup?kt=' + digits);
              if (r.ok) { const d = await r.json(); if (d && d.nafn) items = [d]; }
            } else {
              const r = await fetch('/api/kt-lookup?nafn=' + encodeURIComponent(val));
              if (r.ok) { const d = await r.json(); items = (d && d.results) || []; }
            }
            if (mySeq !== seq) return;
            show(items, items.length ? '' : 'Ekkert fannst í fyrirtækjaskrá');
          } catch (_) {
            if (mySeq === seq) show([], '⚠ Leit mistókst');
          }
        }, 450);
      });
      bg.addEventListener('click', e => { if (!e.target.closest('._ars-rsk-q') && !e.target.closest('._ars-rsk-res')) res.style.display = 'none'; });
    })();
    // 29.10.2026: lifandi athugasemd undir kennitölu-reitnum — fyrirtæki sem er til sést um leið og kennitalan er slegin inn
    // (ekki aðeins við vistun). Hnappurinn keyrir sömu spurningu og „Vista" (patch 490). „Bæta við staðsetningu" sleppir henni.
    if (!prefill.hint && window.NyskraningVorn && typeof NyskraningVorn.festaKtNote === 'function') {
      try { NyskraningVorn.festaKtNote(bg.querySelector('input[data-f="kennitala"]'), { onSkoda: () => bg.querySelector('._ars-new-save').click() }); } catch (_) {}
    }
    // 17.11.2026 (álagspróf lotu 6, „klaufskur starfsmaður"): þrír smellir á Vista hér settu inn ÞRJÚ eins fyrirtæki
    // (smellifallið er async og bíður eftir 490 + staðarnúmeri áður en það setur inn — engin læsing, engin einkvæmniskorða
    // á fyrirtaeki). Og röng vartala á kennitölu fór í gegn (patch 17 ver aðeins „+ Nýtt fyrirtæki"-formið). Nú: ein
    // vistun í einu, hnappurinn óvirkur á meðan, og sama vartöluregla og 17.
    const ktGild = (raw) => {
      const s = String(raw || '').replace(/\D/g, '');
      if (s.length !== 10) return false;
      const w = [3, 2, 7, 6, 5, 4, 3, 2];
      let sum = 0;
      for (let i = 0; i < 8; i++) sum += +s[i] * w[i];
      let c = 11 - (sum % 11);
      if (c === 11) c = 0;
      return c !== 10 && c === +s[8];
    };
    const vistaHnappur = bg.querySelector('._ars-new-save');
    let vistarUpptekid = false;
    vistaHnappur.addEventListener('click', async () => {
      if (vistarUpptekid) return;
      vistarUpptekid = true; vistaHnappur.disabled = true;
      try { await vistaNytt(); } finally { vistarUpptekid = false; if (bg.isConnected) vistaHnappur.disabled = false; }
    });
    const vistaNytt = async () => {
      const errEl = bg.querySelector('._ars-new-err');
      errEl.style.display = 'none';
      const data = {};
      bg.querySelectorAll('input[data-f]').forEach(i => {
        const v = String(i.value || '').trim();
        if (v) data[i.dataset.f] = v;
      });
      if (!data.nafn) {
        errEl.textContent = 'Nafn er nauðsynlegt.';
        errEl.style.display = 'block';
        return;
      }
      if (data.kennitala && !ktGild(data.kennitala)) {
        errEl.textContent = 'Ógild kennitala — vartalan stemmir ekki. Athugaðu töluna, eða skildu reitinn eftir auðan.';
        errEl.style.display = 'block';
        return;
      }
      const SB = getSB();
      if (!SB) { errEl.textContent = 'Engin tenging við gagnagrunn.'; errEl.style.display = 'block'; return; }
      // Fyrirtæki stofnað HÉR (á þjónustu-síðunni) er þjónustukúnni → birtist strax
      // í listanum. (customer_base_id tengist sjálfkrafa í gagnagrunni gegnum
      // trigger `fyrirtaeki_autolink_base` — eftir kt, býr til base ef vantar.)
      data.er_i_thjonustu = true;
      // 29.10.2026 (Krókur 77): kennitala sem er þegar til er NOTUÐ — hér var aðeins reiknað næsta staðarnúmer, svo röð sem
      // „Nýtt fyrirtæki" hafði stofnað (ekki í þjónustu, sést ekki hér) fékk tvífara á sama nafni og kennitölu. Patch 490 spyr:
      // nota röðina sem er til / bæta við nýjum stað á kt / hætta við. „Bæta við staðsetningu" (prefill.hint) er þegar skýr
      // ákvörðun um nýjan stað og sleppir spurningunni. Villa í vörninni stoppar aldrei vistun.
      let vornRes = null;
      if (!prefill.hint && window.NyskraningVorn && typeof NyskraningVorn.athuga === 'function') {
        try {
          vornRes = await NyskraningVorn.athuga({ kt: data.kennitala, nafn: data.nafn, heimilisfang: data.heimilisfang, simi: data.simi, netfang: data.netfang, tengilidur: data['tengiliður'], mode: 'thjonusta' });
        } catch (_) { vornRes = null; }
      }
      if (vornRes && vornRes.cancel) return;
      // 20.10.2026 (Agnar: ProLan Suðurhella 5): staður á kt sem er þegar til fær næsta staðarnúmer innan kennitölunnar
      // (hæsta nr + 1, sama regla og 175 við „nýr staður"). Án þess fékk hann ekkert númer (106 af 122 nýjum félögum eru
      // númerslaus) og birtist sem „nr. —" í Sölu og leit. Fyrsti staður á kt fær EKKERT númer — hann er ekki „annar" staður.
      // Villa í uppflettingu stoppar aldrei vistun. Einkvæmt (kt, nr) fellir tvöfalda tölu — þá kemur villan hér að neðan.
      try {
        const kd = (vornRes && vornRes.row) ? '' : String(data.kennitala || '').replace(/\D/g, '');
        if (kd.length === 10) {
          const dash = kd.slice(0, 6) + '-' + kd.slice(6);
          const q = await SB.from('fyrirtaeki').select('stadur_nr').or('kennitala.eq.' + dash + ',kennitala.eq.' + kd);
          const fyrri = (q && q.data) || [];
          if (fyrri.length) {
            let maxN = 0;
            fyrri.forEach(x => { const n = parseInt(x.stadur_nr, 10); if (Number.isFinite(n) && n > maxN) maxN = n; });
            data.stadur_nr = maxN + 1;
          }
        }
      } catch (_) {}
      let rows, error;
      if (vornRes && vornRes.row) {
        rows = [vornRes.row];   // röð sem var til (eða nýr staður) — þegar vistuð af patch 490, ekki setja inn aðra
      } else {
        const ins = await SB.from('fyrirtaeki').insert(data).select();
        rows = ins.data; error = ins.error;
      }
      if (error) {
        errEl.textContent = 'Vista mistókst: ' + error.message;
        errEl.style.display = 'block';
        return;
      }
      // 🆕 Nýtt og skoðunarmánuður — valkvæð, sama vistun og í upplýsingaglugga staðarins (nytt_manual / inspect_month).
      // Félagið er þegar stofnað hér að ofan: mistakist þetta er sagt frá því í stað þess að þegja.
      const nyttOn = !!(bg.querySelector('._ars-new-nytt') || {}).checked;
      const mv = parseInt((bg.querySelector('._ars-new-manudur') || {}).value, 10) || 0;
      let arsVilla = '';
      if ((nyttOn || mv) && rows && rows[0] && rows[0].id != null) {
        try {
          const patch = {};
          if (nyttOn) patch.nytt_manual = true;
          if (mv) { patch.inspect_month = mv; patch.inspect_month_manual = true; }
          const ok = await window.AppSettings.save({ arsskodun_customers: { [String(rows[0].id)]: patch } });
          if (!ok) arsVilla = 'vistun skilaði ósönnu';
        } catch (err) { arsVilla = (err && err.message) || String(err); }
      }
      bg.remove();
      // 20.10.2026 (Agnar: „þarf að forceresetta"): nýi staðurinn á að sjást STRAX í Ársskoðun. Tvær samnýtingar gátu skilað
      // sókn sem hófst FYRIR vistunina: `_loadP` hér (bakgrunnssókn í gangi) og `Companies.load()` (deilir sókn < 800 ms).
      // Bíðum eftir þeirri fyrri, losum hina og setjum röðina beint í listann — sækjum svo ferskt og athugum að hún sé komin.
      const nyttId = rows && rows[0] ? rows[0].id : null;
      try {
        if (window.Companies) {
          Companies._loadP = null; Companies._loadHofst = 0;
          if (nyttId != null && Array.isArray(Companies.list) && !Companies.list.some(x => x && x.id === nyttId)) Companies.list.push(rows[0]);
        }
      } catch (_) {}
      try { if (_loadP) await _loadP; } catch (_) {}
      await loadAll();
      if (nyttId != null && !(_cache && _cache.byId && _cache.byId[nyttId])) { await new Promise(r => setTimeout(r, 700)); try { Companies._loadP = null; Companies._loadHofst = 0; } catch (_) {} await loadAll(); }
      render();
      if (arsVilla) alert('Staðurinn var stofnaður, en „Nýtt“/skoðunarmánuður vistaðist ekki (' + arsVilla + '). Settu það á staðnum sjálfum.');
      // Open the newly-created row's detail modal so user can keep editing
      // 20.10.2026 (Agnar: „byrja inn í nýja company profilnum til að filla inn auka upplýsingar"): fyrirtækjaprófíllinn
      // opnast á nýja staðnum (ekki aðeins upplýsingagluggi Ársskoðunar). Fallbakkinn er sá gamli.
      if (rows && rows[0]) {
        const nyId = rows[0].id;
        setTimeout(() => {
          try { if (typeof window._openCompanySafe === 'function') { window._openCompanySafe(nyId); return; } } catch (_) {}
          openDetail(nyId);
        }, 100);
      }
    };
    document.body.appendChild(bg);
  }

  // ── Map deep-link ────────────────────────────────────────────────────────
  // Switch to view-field (Þjónustutæki / Leaflet map) and pan-zoom to the
  // company's marker. Uses the window.MapFix.focusCompany helper exposed
  // by mapfix.js, which polls until the map + markers are ready.
  //
  // Failure modes (the helper returns { ok:false, reason:... }):
  //   • no-map      — Leaflet hasn't initialised yet (rare; view never opened)
  //   • no-marker   — Company has no cached geocoordinate; we toast the user
  //                   and link them to "Uppfæra" (the geocoding button).
  async function openOnMap(coId) {
    const co = _cache.byId[coId];
    if (!co) return;
    if (!window.App || !window.App.switchView) return;
    // 2026-05-19: Þjónustutæki (view-field) nav retired. Send users to
    // Leiðsögn instead — same Leaflet map, plus the route planner.
    window.App.switchView('leidsogn');
    // Leiðsögn doesn't expose a focus-by-id API yet; the marker for this
    // customer will be on the map. Add it to the route stack for the user.
    if (window.Leidsogn && typeof window.Leidsogn.addToRoute === 'function') {
      try { window.Leidsogn.addToRoute(coId); } catch (_) {}
    }
  }

  // ── Boot ─────────────────────────────────────────────────────────────────
  function boot() {
    injectSidebar();
    ensureView();
    patchSwitchView();
    // Re-run injection if sidebar gets rebuilt later (patch 68 reorders)
    setTimeout(injectSidebar, 1200);
    setTimeout(injectSidebar, 2500);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  // Expose for debugging
  // loadAll exported 2026-06-12 so ÞjónustuVerkstæði (patch 190) can pull the
  // same live equipment counts + estimated yearly revenue per company.
  // cleanAminning er birt svo önnur borð (190 Verkstæði) noti SÖMU hreinsun —
  // annars sæist tvítekni „---"-textinn þar áfram þótt hann sé horfinn hér.
  // eqGroups/eqTrioHtml eru birt af sömu ástæðu og cleanAminning: önnur borð
  // (175 Rekstrarfélög) eiga að TEIKNA SLT/BSL/RS með nákvæmlega sömu formúlu,
  // ekki afriti af henni. Sjá athugasemd við eqGroups um forflokkað inntak.
  // categoryOf er deilt ÚT (23.09.2026) af sömu ástæðu: papp 224 skrifar skýrslu-afritið þegar
  // tækjalistinn er staðfestur og VERÐUR að nota nákvæmlega sömu körfur og afleiðslan hér.
  // Tvær útfærslur á sömu flokkun reka í sundur og byggju til misræmið sem þær áttu að loka.
  // 28.09.2026 (Stjórnstöð 420 — morgunyfirlitið): fjöldi og virði á hverri stöðu, reiknað með SÖMU síu og flögurnar
  // (filteredSorted, eins og countByStatus í render) svo Stjórnstöðin og Ársskoðun geta aldrei sagt sitt hvað.
  // Les aðeins — state er sett til baka í finally. null ef listinn er ekki hlaðinn (kallandi keyrir loadAll()).
  function talningar() {
    if (!_cache.list || !_cache.list.length) return null;
    const keepS = state.status, keepQ = state.search, out = {};
    try {
      for (const v of ['done', 'pending2026', 'aeftir', 'ivinnslu']) {
        state.status = v; state.search = '';
        const l = filteredSorted({ ignoreMonths: true, ignorePostnr: true });
        out[v] = { n: l.length, virdi: l.reduce((sum, c) => sum + virdiOf(c), 0) };
      }
    } finally { state.status = keepS; state.search = keepQ; }
    return out;
  }
  window.Arsskodun = { show, openDetail, openOnMap, _cache, render, loadAll, cleanAminning, eqGroups, eqTrioHtml, arsPerur, arsViewMode, talningar, state, saveState, openNewCompanyDialog, categoryOf, _ensureArsMrowCss, version: 'v1' };

  // Keep the cached priority in sync when the ❗ control is cycled (patch 175),
  // so sorting by ❗ stays correct. The ❗ button updates itself in place — no
  // re-render here (that reset scroll and made the list jump).
  // App-wide view-mode toggle (patch 166) → re-render THIS page live when it is
  // the active view, so flipping 📱/▦/🖥 in the banner switches the layout
  // instantly. Only re-renders when already rendered + visible (cheap no-op else).
  document.addEventListener('slokk-viewmode', () => {
    const v = document.getElementById(VIEW_ID);
    if (v && v.classList.contains('active') && _rendered) { try { render(); } catch (_) {} }
  });

  document.addEventListener('priority-changed', e => {
    const co = (_cache.list || []).find(x => String(x.id) === String(e.detail.coId));
    if (co) {
      co._ars = co._ars || {};
      if (e.detail.newPri > 0) co._ars.priority = e.detail.newPri;
      else delete co._ars.priority;
    }
  });
  console.log('[arsskodun] v1 ready');
})();
/* === END ÁRSSKOÐUN === */
