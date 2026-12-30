/* === APP SETTINGS v1 ===
 *
 * Loads app-wide config from the `app_settings` Supabase table on boot, caches
 * it on window.AppSettings, and applies the parts that are visible from the
 * very first frame (banner text, logo, primary color).
 *
 * Other patches read settings via:
 *   const s = window.AppSettings.get();           // whole object
 *   const co = window.AppSettings.get('branding'); // section
 *   const phone = window.AppSettings.path('branding.phone'); // dotted path
 *
 * Saving is via Settings UI (patch 86) which calls AppSettings.save(patch).
 *
 * Schema lives in sql/app_settings.sql — run that file once in Supabase before
 * this patch is useful. Until the table exists, patch falls back to DEFAULTS
 * so the app keeps working.
 */
(() => {
  if (window.__appSettingsInstalled) return;
  window.__appSettingsInstalled = true;

  const DEFAULTS = {
    branding: {
      // company_name = LEGAL entity name. Used on invoices, reports, signatures, VAT.
      // For the visual logo/banner identity, use banner_text (drops the "ehf").
      company_name: 'Slökkvitæki ehf',
      tagline: 'Brunahólf',
      kennitala: '600508-0400',
      vsk_nr: '98107',
      address1: 'Helluhrauni 10',
      address2: '220 Hafnarfirði',
      phone: '565-4080',
      email: 'slokkvitaeki@brunaholf.is',
      logo_url: '/img/logo.png',
      primary_color: '#C93C1D',
      banner_text: 'Slökkvitæki',
      banner_subtitle: 'Slökkvitækjaþjónusta',
      banner_style: 'litrikt',
      banner_image_url: '/img/banner-1x.png',
      banner_image_2x_url: '/img/banner-2x.png',
      banner_image_mobile_url: '/img/banner-mobile.png'
    },
    sala: {
      sort_order: 'alphabetical',
      pinned_product_ids: [],
      hidden_product_ids: [],
      show_aux_categories: true,
      position_orders: {},           // { "<product_id>": <position_number>, ... } — manual line-up
      deleted_product_names: []      // names the user explicitly deleted; re-seed patches must skip these
    },
    shortcuts: [
      { label: 'ABC duft hleðsla 6kg', price: 5200, icon: '🔥' },
      { label: 'Yfirferð',             price: 4200, icon: '✓' },
      { label: 'CO2 hleðsla 5kg',      price: 5300, icon: '💨' },
      { label: 'Akstur',               price: 3500, icon: '🚚' }
    ],
    prentun: {
      default_print_kvittun: false,
      default_print_strikamerki: true,
      // 2026-05-19: re-enabled QR-miði 24x100 default. Aggi confirmed the
      // post-sale QR-label dialog (with calibration test print) should
      // still open after each sale. The 2026-05-18 disable was for the
      // *green* test-button (patch 84) only — got conflated with this.
      default_print_qr_label: true,
      // 2026-05-18: skip the "Skrá tæki fyrir verkbeiðni" prompt by default.
      // Read by patch 106; re-enable in Stillingar -> Prentun if needed.
      skip_unit_prompt: true,
      label_size: '54x17',
      dpi_compensation: 2
    },
    almennt: {
      default_vsk_pct: 24,
      default_due_days: 10,
      default_pickup_offset_days: 7,
      date_format: 'dd/mm/yyyy',   // 17.09.2026: eitt snið alls staðar (Agnar)
      time_format: '24h',
      currency: 'kr',
      starting_view: 'sala'
    },
    utlit: {
      hidden_nav_views: [],          // list of view names to hide from sidebar (e.g., ['birgdir','akstur'])
      sidebar_default_collapsed: false,
      compact_mode: false             // tighter spacing across the app
    },
    starfsmenn: [],                  // [{name, initials, color}, ...] — list of staff who appear on receipts
    kvittun: {
      footer_text: 'Takk fyrir viðskiptin!',
      reikningur_message: 'Greiðsla óskast innan 10 daga. Vinsamlegast tilgreinið reikningsnúmer við greiðslu.',
      show_logo: true,
      show_qr_for_pay: false           // future — QR for payment link
    },
    tilkynningar: {
      ogreitt_after_days: 14,         // alert when invoice unpaid for X days
      taeki_skodun_days_warn: 30,     // warn X days before next_insp
      taeki_skodun_days_overdue: 0,   // immediate red alert when overdue
      sala_card_lokid_warn: true,
      enable_sounds: false
    },
    email: {
      from_name: 'Slökkvitæki ehf',
      from_email: 'eldklar@eldklar.is',
      reply_to: '',
      reikningur_subject: 'Reikningur frá Slökkvitæki ehf — {invoiceNum}',
      reikningur_body: 'Góðan daginn,\n\nMeðfylgjandi er reikningur {invoiceNum} að upphæð {amount}.\n\nGreiðslukröfur birtast í heimabankanum þínum innan örfárra daga.\n\nKveðja,\n{companyName}',
      reminder_subject: 'Áminning — reikningur {invoiceNum} ógreidd',
      reminder_body: 'Góðan daginn,\n\nReikningur {invoiceNum} að upphæð {amount} er enn ógreiddur.\n\nVinsamlegast greiðið við fyrsta tækifæri.\n\nKveðja,\n{companyName}',
      signature: 'Slökkvitæki ehf · 565-4080 · slokkvitaeki@brunaholf.is'
    },
    backup: {
      auto_export_enabled: false,
      last_export_at: null,
      include_attachments: false
    },
    tenglar: {
      google_sheet_url: '',
      google_drive_url: '',
      custom_links: []                 // [{label, url, icon}, ...] — extra side-nav links
    },
    dashboard: {
      hidden_widgets: []                // names of widgets to hide on dashboard
    }
  };

  // 2026-05-09: localStorage cache to eliminate banner/topbar flicker on
  // page load. Without this, the page renders with DEFAULTS for ~300-500ms
  // (until Supabase fetch completes), then visibly re-renders with the
  // user's banner image / company colors. With cache: initial paint uses
  // last-known-good settings → no flicker on repeat visits. Fresh DB load
  // still happens after; if it differs, that's one re-render — but only
  // when settings actually changed, not every visit.
  const CACHE_KEY = 'slokk_app_settings_v1';
  function readCache() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const o = JSON.parse(raw);
      if (!o || !o.s || typeof o.s !== 'object') return null;
      // Drop cache older than 30 days — defensive against stale schemas.
      if (o.at && (Date.now() - o.at) > 30 * 86400000) return null;
      return o.s;
    } catch (_) { return null; }
  }
  function writeCache(s) {
    // 14.12.2026: slokk_app_settings_v1 át 3–5 MB (company_attachments, arsskodun_customers, …)
    // og fyllti 10 MB kvótann — AppSettings.save skilaði false og 461 hreinsaði svo
    // skyndiminnið sem var skrifað aftur næsta ræsingu. Fyrsta málun þarf aðeins
    // branding/útlit; stóru blobbarnir koma úr DB.
    try {
      const slim = {};
      Object.keys(s || {}).forEach((k) => {
        let n = 0;
        try { n = JSON.stringify(s[k]).length; } catch (_) { return; }
        if (n > 16384) return;
        slim[k] = s[k];
      });
      localStorage.setItem(CACHE_KEY, JSON.stringify({ s: slim, at: Date.now() }));
    } catch (_) {}
  }
  function clearCache() { try { localStorage.removeItem(CACHE_KEY); } catch (_) {} }

  let _settings = JSON.parse(JSON.stringify(DEFAULTS));
  // Hydrate from cache synchronously so the very first paint can use real
  // settings instead of defaults. deepMerge ensures any new keys added to
  // DEFAULTS since the cache was written still get filled in.
  const _cached = readCache();
  if (_cached) {
    _settings = deepMerge(JSON.parse(JSON.stringify(DEFAULTS)), _cached);
  }
  let _loaded = false;
  // 17.12.2026 (rýni b55-hradi): `_loaded` er líka true eftir MISHEPPNAÐAN lestur (villa, RLS, DB ekki tilbúið) og þá er `_settings`
  // bara skyndiminni/DEFAULTS. `_serverRead` verður aðeins true í greininni þar sem þjónninn SKILAÐI stillingum. Sá sem ber
  // staðbundin gögn saman við þetta minni og sendir upp það sem „vantar" (238, 103) verður að spyrja um þetta, ekki isLoaded().
  let _serverRead = false;
  const _listeners = [];

  function deepMerge(target, src) {
    if (!src || typeof src !== 'object') return target;
    for (const key of Object.keys(src)) {
      if (src[key] && typeof src[key] === 'object' && !Array.isArray(src[key])) {
        // If target[key] is not a plain object (e.g. a leftover scalar/string a
        // different writer stored under the same key), setting properties on the
        // primitive is a silent no-op → the save is lost. Replace it so the merge
        // actually takes effect (last-writer-wins) instead of vanishing silently.
        // This is the root failure mode behind "text/value does not save".
        const t = target[key];
        const base = (t && typeof t === 'object' && !Array.isArray(t)) ? t : {};
        target[key] = deepMerge(base, src[key]);
      } else {
        target[key] = src[key];
      }
    }
    return target;
  }

  function get(section) {
    if (!section) return _settings;
    return _settings[section];
  }

  function path(dotted) {
    return String(dotted).split('.').reduce((acc, k) => (acc == null ? acc : acc[k]), _settings);
  }

  function notify() {
    for (const fn of _listeners) {
      try { fn(_settings); } catch (e) { console.warn('[app-settings] listener error:', e); }
    }
  }

  function onChange(fn) {
    if (typeof fn === 'function') _listeners.push(fn);
  }

  /* 21.09.2026 (afköst, mælt á lifandi síðu): `settings` er EINN 1,4 MB blob og var sóttur ÞRISVAR á fyrstu 1,4 sek.
   * hverrar síðuhleðslu (0,9 · 1,0 · 1,4 s) því þrír patchar kalla á load() hver fyrir sig á sama augnabliki — 2,8 MB
   * af hreinni sóun per hleðslu per vél. Nú deila samtíma kallarar EINNI sókn.
   *
   * Öryggið (þess vegna er þetta ekki bara `if (_loadP) return _loadP`): sókn sem hófst FYRIR vistun ber gamla stöðu.
   * Kallari sem vistar og biður svo um load() — eða les ferskt rétt fyrir fylkjavistun (sjá 172/350/27/273) — má ALDREI
   * fá þá sókn í hendurnar. `_kynslod` hækkar við hverja vel heppnaða vistun; sókn er aðeins samnýtt ef engin vistun
   * hefur orðið síðan hún hófst. Af sömu ástæðu hendir sókn svari sínu ef vistun lenti á meðan hún var á lofti (áður
   * gat hún yfirskrifað nývistað gildi í minni með eldri stöðu þjónsins) og sækir einu sinni aftur.
   */
  let _loadP = null, _loadKynslod = -1, _kynslod = 0, _sidastSott = 0, _sottKynslod = -1;
  const NYSOTT_MS = 2000;   // sókn sem LAUK fyrir < 2 s (og engin vistun síðan) telst fersk — mælt: 2. load() kom 190 ms eftir að 1. lauk
  function load() {
    if (_loadP && _loadKynslod === _kynslod) return _loadP;
    if (_sottKynslod === _kynslod && (Date.now() - _sidastSott) < NYSOTT_MS) return Promise.resolve(_settings);
    const mitt = _kynslod;
    _loadKynslod = mitt;
    const p = _loadInner(mitt).finally(() => { if (_loadP === p) _loadP = null; });
    _loadP = p;
    return p;
  }

  /* 25.12.2026 (verk 1d802af5): skráin er 3 MB (um 620 kB þjöppuð) og var sótt öll aftur þegar Ársskoðun og prófíll opnuðust, þótt
   * ekkert hefði breyst. Nú er fyrst spurt um ÚTGÁFU raðarinnar (~1 kB); sé hún nákvæmlega sú sama er frumritið úr síðustu fullu
   * sókn notað, annars er öll skráin sótt eins og áður.
   *
   * Útgáfan er xmin + ctid (raðarútgáfa Postgres), EKKI updated_at eitt og sér: thjonusta_setja, skodun_samraema (cron) og SQL úr
   * lotum skrifa í settings án þess að hreyfa updated_at. xmin og ctid breytast við HVERJA uppfærslu, sama hver skrifar.
   *
   * Reglurnar sem halda þessu öruggu (test/app-settings-utgafa.test.cjs):
   *   · „óbreytt" þarf jákvætt svar með ÖLLUM gildum. Villa, tómt svar, vantar gildi eða ólík gildi → full sókn.
   *   · Eigin vistun síðan frumritið var sótt (_kynslod) → full sókn, og ekki spurt um útgáfu.
   *   · Frumritið er STRENGUR: deepMerge deilir fylkjum með þeim sem lesa, svo hlutur í minni væri ekki lengur það sem þjónninn á.
   *     Óvistuð breyting í minni fellur því út við load(), nákvæmlega eins og við fulla sókn. */
  const UTGAFU_DALKAR = 'v:xmin::text,c:ctid::text,updated_at';
  let _frumrit = null;            // { json, utgafa, kynslod }
  let _utgafaStudd = true;        // false = þjónninn hafnaði útgáfudálkunum → full sókn án þeirra það sem eftir er lotunnar
  function utgafa(d) {
    if (!d || typeof d.v !== 'string' || !d.v || typeof d.c !== 'string' || !d.c || !d.updated_at) return '';
    return d.v + '|' + d.c + '|' + d.updated_at;
  }
  function saekjaRod(dalkar) {
    return window.DB.sb.from('app_settings').select(dalkar).eq('id', 1).maybeSingle();
  }
  async function obreyttFrumrit(kynslod) {
    const f = _frumrit;
    if (!f || f.kynslod !== kynslod) return null;
    try {
      const r = await saekjaRod(UTGAFU_DALKAR);
      if (r.error || utgafa(r.data) !== f.utgafa || kynslod !== _kynslod || f !== _frumrit) return null;
      return JSON.parse(f.json);
    } catch (_) { return null; }
  }
  async function saekjaHeilt() {
    if (!_utgafaStudd) return saekjaRod('settings');
    const r = await saekjaRod('settings,' + UTGAFU_DALKAR);
    // net-, innskráningar- og þjónsvilla koma dálkunum ekki við: sama svar og áður, engin aukasókn á þjón sem er þegar í vanda
    if (!r.error || r.status === 0 || r.status === 401 || r.status >= 500) return r;
    const an = await saekjaRod('settings');
    if (!an.error) _utgafaStudd = false;
    return an;
  }
  async function _loadInner(kynslodVidUpphaf, endurtekid) {
    if (!window.DB || !window.DB.sb) {
      console.warn('[app-settings] DB not ready; using defaults');
      _loaded = true;
      notify();
      return _settings;
    }
    try {
      const frumrit = await obreyttFrumrit(kynslodVidUpphaf);
      if (!frumrit) kynslodVidUpphaf = _kynslod;   // fulla sóknin hefst NÚNA — vistun sem lenti á meðan spurt var er þegar í henni
      const r = frumrit ? { data: { settings: frumrit } } : await saekjaHeilt();
      if (r.error) {
        // Table missing or RLS denied — fall back silently.
        console.warn('[app-settings] load skipped:', r.error.message);
      } else if (r.data && r.data.settings) {
        // vistun lenti á meðan sóknin var á lofti → svarið gæti verið eldra en minnið. Sækja einu sinni aftur.
        if (kynslodVidUpphaf !== _kynslod && !endurtekid) return _loadInner(_kynslod, true);
        if (!frumrit) {
          // strengurinn er tekinn ÁÐUR en neinn fær hlutinn í hendurnar
          const u = utgafa(r.data);
          _frumrit = u ? { json: JSON.stringify(r.data.settings), utgafa: u, kynslod: kynslodVidUpphaf } : null;
          // Cache the freshly-loaded settings so the next page load can paint
          // with real values immediately instead of defaults.
          writeCache(r.data.settings);
        }
        _settings = deepMerge(JSON.parse(JSON.stringify(DEFAULTS)), r.data.settings);
        _serverRead = true;
        _sidastSott = Date.now(); _sottKynslod = _kynslod;
      }
    } catch (e) {
      console.warn('[app-settings] load exception:', e);
    }
    _loaded = true;
    notify();
    return _settings;
  }

  async function save(patch) {
    if (!patch || typeof patch !== 'object') return false;
    if (!window.DB || !window.DB.sb) {
      _settings = deepMerge(JSON.parse(JSON.stringify(_settings)), patch);
      notify();
      return false;
    }
    // ── 2026-08-05: ATÓMÍSK VISTUN Á SERVERNUM (rót „étur vinnu af hinum
    // vélunum"-gallans) ──────────────────────────────────────────────────────
    // Gamla leiðin: lesa allan 1,4 MB blobbinn → sameina í vafranum → skrifa
    // hann allan til baka. Milli lesturs og skrifar er GLUGGI: vél B les sama
    // grunn og vél A, og sú sem skrifar seinna eyðir breytingu hinnar — þögult.
    // Ekkert varúðar-endurlestur lokar þeim glugga, hann bara styttir hann.
    //
    // Nýja leiðin: serverinn sameinar sjálfur í EINNI setningu
    // (`app_settings_merge`, sjá sql/2026-08-05_app_settings_atomisk_vistun.sql).
    // Aðeins lyklarnir í `patch` fara á línuna og aðeins þeir snertast — tvær
    // vélar geta vistað ólíka lykla samtímis án þess að trufla hvor aðra.
    try {
      const rpc = await window.DB.sb.rpc('app_settings_merge', { p_patch: patch });
      if (!rpc.error) {
        _kynslod++;
        _settings = deepMerge(JSON.parse(JSON.stringify(_settings)), patch);
        writeCache(_settings);
        notify();
        return true;
      }
      // Fallið ekki til (gamalt build / ókeyrt SQL) → gamla leiðin að neðan.
      if (!/function|does not exist|PGRST202|404/i.test(rpc.error.message || '')) {
        console.warn('[app-settings] app_settings_merge villa:', rpc.error.message);
        return false;
      }
      console.warn('[app-settings] app_settings_merge ekki til — nota eldri leið');
    } catch (e) {
      console.warn('[app-settings] rpc undantekning, nota eldri leið:', e);
    }

    try {
      // 2026-07-20: RE-SÆKJA nýjustu server-stillingar áður en við merge-um. Áður
      // merge-uðum við ofan á staðbundnu (hugsanlega gömlu) `_settings` og upsert-uðum
      // ALLAN blobbinn → breytingar frá öðru tæki (eða server-megin, t.d. SQL-lagfæringar
      // á company_attachments / brunakerfi_customers) töpuðust þögult. Nú merge-um við
      // ofan á FERSKA server-útgáfu svo lítill patch yfirskrifar ekki óskylt.
      // 2026-07-30: HÆTTA VIÐ frekar en að falla aftur á staðbundna afritið.
      // supabase-js KASTAR EKKI við misheppnaðan lestur — það skilar
      // `{data:null, error}`. Gamla útgáfan skoðaði aldrei `cur.error`, svo við
      // HVERJA tímabundna lestrarbilun (500, tímaút, RLS-hnökri, token-endurnýjun)
      // sat `base` eftir sem `_settings` og næsta lína upsert-aði ÞAÐ yfir
      // serverinn — allan 560 KB blobbinn. Hefði `load()` líka fallið við ræsingu
      // væri `_settings` bara DEFAULTS, svo eitt sakleysislegt skrif (bílstjóri
      // ýtir á chip) gæti skrifað sjálfgefin gildi yfir 808 fyrirtæki, öll
      // viðhengi og allar verðskrár — og skilað `true`, svo viðmótið segði ✓.
      // 2026-08-30 — GLATAÐ SKRIF LAGAÐ (sannleikskoðun 30.08, liður #1).
      //
      // Hér stóð áður: lesa settings → sameina í minni → `upsert` SKILYRÐISLAUST.
      // Skrifaði önnur vél á milli lestrar og skrifs var hún YFIRSKRIFUÐ ÞEGJANDI
      // og fallið skilaði samt `true`, svo viðmótið sagði ✓. Röðin er ein og hún
      // er 1,4 MB (arsskodun_customers 531 kB, company_attachments 470 kB), svo
      // hvert einasta skrif — bílstjóri sem ýtir á chip í símanum — endurskrifar
      // allt saman. Fjórar vélar vinna samtímis. Þetta er vélin á bak við
      // „þetta breyttist af sjálfu sér" og „nótan mín hvarf".
      //
      // Núna: bjartsýn samhliðavörn á updated_at. Skrifið gildir AÐEINS ef
      // stimpillinn er sá sami og við lásum. Hafi einhver annar skrifað á milli
      // snertir uppfærslan enga röð → við lesum upp á nýtt, sameinum ofan á
      // NÝJASTA ástandið og reynum aftur. deepMerge er viðbætandi, svo
      // endurtekning er örugg: hvorugt skrifið tapast, þau leggjast saman.
      //
      // Mistakist það þrisvar er skilað `false` — ALDREI þögult „tókst".
      const MAX = 4;
      for (let attempt = 1; attempt <= MAX; attempt++) {
        let base = _settings, stamp = null, rowExists = false;
        try {
          const cur = await window.DB.sb.from('app_settings')
            .select('settings,updated_at').eq('id', 1).maybeSingle();
          if (cur && cur.error) {
            console.warn('[app-settings] save hætt við — náði ekki í núverandi stillingar:', cur.error.message);
            return false;
          }
          if (cur && cur.data) {
            rowExists = true;
            if (cur.data.settings) base = cur.data.settings;
            stamp = cur.data.updated_at;
          } else if (!_loaded) {
            // Engin röð OG aldrei hlaðið = við vitum ekkert. Fyrsta skrif á
            // glænýrri uppsetningu (hlaðið, engin röð) sleppur hér í gegn.
            console.warn('[app-settings] save hætt við — stillingar aldrei hlaðnar');
            return false;
          }
        } catch (e) {
          console.warn('[app-settings] save hætt við — lestrarvilla:', e);
          return false;
        }

        const next = deepMerge(JSON.parse(JSON.stringify(base)), patch);
        const nowIso = new Date().toISOString();

        if (!rowExists) {                       // glæný uppsetning — engin röð til
          const ins = await window.DB.sb.from('app_settings')
            .upsert({ id: 1, settings: next, updated_at: nowIso }, { onConflict: 'id' });
          if (ins.error) { console.warn('[app-settings] save error:', ins.error.message); return false; }
        } else {
          // Skilyrt uppfærsla: aðeins ef enginn hefur skrifað síðan við lásum.
          // .select() skilar röðunum sem BREYTTUST — tóm útkoma = árekstur.
          const upd = await window.DB.sb.from('app_settings')
            .update({ settings: next, updated_at: nowIso })
            .eq('id', 1).eq('updated_at', stamp)
            .select('id');
          if (upd.error) { console.warn('[app-settings] save error:', upd.error.message); return false; }
          if (!upd.data || !upd.data.length) {
            // Árekstur — önnur vél skrifaði á milli. Lesa aftur og sameina ofan
            // á hennar útgáfu í stað þess að henda henni.
            if (attempt < MAX) {
              await new Promise(r => setTimeout(r, 120 * attempt));
              continue;
            }
            console.warn('[app-settings] save gafst upp eftir ' + MAX + ' tilraunir — önnur vél skrifar samtímis');
            return false;
          }
        }

        _kynslod++;
        _settings = next;
        // Update cache so the next page load reflects the change immediately.
        writeCache(next);
        notify();
        return true;
      }
      return false;
    } catch (e) {
      console.warn('[app-settings] save exception:', e);
      return false;
    }
  }

  // ── Format helpers driven by Stillingar → Almennt ────────────────────────
  function fmtPrice(n, opts) {
    const a = (_settings && _settings.almennt) || {};
    const cur = (a.currency || 'kr').trim();
    const v = Math.round(Number(n) || 0);
    const formatted = v.toLocaleString('is-IS').replace(/,/g, '.');
    if (opts && opts.symbolBefore) return cur + ' ' + formatted;
    return formatted + ' ' + cur;
  }
  function fmtDate(iso, opts) {
    if (!iso) return '';
    const d = (iso instanceof Date) ? iso : new Date(iso);
    if (isNaN(d)) return '';
    const a = (_settings && _settings.almennt) || {};
    const fmt = a.date_format || 'dd/mm/yyyy';
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    if (fmt === 'yyyy-mm-dd') return yyyy + '-' + mm + '-' + dd;
    if (fmt === 'dd/mm/yyyy') return dd + '/' + mm + '/' + yyyy;
    if (fmt === 'dd.mm.yyyy') return dd + '.' + mm + '.' + yyyy;
    return dd + '/' + mm + '/' + yyyy; // sjálfgefið: dd/mm/yyyy
  }

  /* ── MISTEKIN VISTUN MÁ EKKI ÞEGJA (09.09.2026) ──────────────────────────
   * `save()` hér að ofan er vandað: það skilar `false` heiðarlega þegar það
   * gefst upp eftir fjórar tilraunir, og skráir ástæðuna í console.
   *
   * Vandinn er að ENGINN HLUSTAR. Yfirferð 09.09.2026 fann átta kallstaði sem
   * `await`-a ekki eða henda niðurstöðunni — þar á meðal nótur á fyrirtækjum
   * (274:248) og skoðunarstöðu (224:236). Notandinn sá ekkert. Skrifin voru
   * farin. Þetta er sama mynstrið og allt annað sem Agnar hefur kvartað yfir:
   * „vistun segir ✓ en vistaði ekki".
   *
   * Þessi hjúpur gerir tvennt sem enginn kallstaður getur kyngt:
   *   1. Segir notandanum frá — sýnilega, ekki bara í console.
   *   2. Geymir skrifið í biðröð og reynir aftur. Fjögurra tilrauna uppgjöf
   *      þýðir oftast að önnur vél var að skrifa á sama augnabliki; sekúndu
   *      síðar gengur það. Vinnan á ekki að tapast við tímasetningaróheppni.
   *
   * Biðröðin er tæmd við sýnileika, á 20 s fresti, og við lokun síðunnar.
   */
  const _bidrod = [];
  let _bidTimer = null;

  function _segjaFra(skilabod) {
    try {
      // ⚠️ `window.toast` er OBJECT í þessu appi, ekki fall (mælt 09.09.2026).
      // Papp 305 kallaði á það sem fall og villuboðin birtust því ALDREI — sú
      // villa er skráð í textatap-sópinu. Þess vegna er typeof-tékkið hér, og
      // þess vegna er `Toast.show` reynt næst (staðfest sýnilegt: position
      // fixed, z-index 100100). Borðinn neðar er neyðarútgangur ef hvorugt er til.
      if (typeof window.toast === 'function') { window.toast(skilabod); return; }
      if (window.Toast && typeof Toast.show === 'function') { Toast.show(skilabod); return; }
    } catch (_) {}
    // Enginn toast til — þá má þetta ekki hverfa í console. Sjálfstæð borði.
    try {
      let b = document.getElementById('_as-vistvilla');
      if (!b) {
        b = document.createElement('div');
        b.id = '_as-vistvilla';
        b.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:18px;' +
          'z-index:2147483000;background:#7f1d1d;color:#fff;padding:10px 16px;border-radius:8px;' +
          'font:600 13px/1.4 system-ui,sans-serif;box-shadow:0 8px 28px rgba(0,0,0,.35);max-width:min(560px,92vw)';
        b.addEventListener('click', () => b.remove());
        document.body.appendChild(b);
      }
      b.textContent = skilabod + '  (smelltu til að loka)';
    } catch (_) { console.error(skilabod); }
  }

  /* ── VISTUN SEM LIFIR AF LOKUN (21.09.2026 (úttekt)) ─────────────────────
   * supabase-js notar venjulegt fetch ÁN keepalive — beiðnin deyr með síðunni
   * (mælt 09.09.2026, sjá 361). Útskolun við pagehide um `save()` fór því af
   * stað en náði sjaldnast upp. Hér er SAMA kallið og `save()` reynir fyrst —
   * `app_settings_merge`, ein atómísk sameining á þjóninum — sent beint á
   * PostgREST með keepalive, sama mynstur og 361/368.
   *
   * Vísvitandi ENGIN eldri leið (lesa → sameina → skrifa) hér: hún er ekki
   * örugg í einu kalli og gæti yfirskrifað stillingar annarrar vélar með gömlu
   * afriti. Sé RPC-fallið ekki til eða svari þjónninn villu er skilað `false`
   * og kallarinn notar venjulegu leiðina.
   *
   * Skilar `null` SAMSTUNDIS ef ekkert var sent (vantar slóð/lykil, eða body
   * yfir ~60 KB — vafrinn hafnar stærra keepalive-body); annars loforði um
   * true/false. `save()` og `saveVordud()` eru ósnert.
   */
  const LOKUN_HAMARK = 60000;   // bæti; keepalive-kvóti vafrans er ~64 KB SAMTALS
  function saveVidLokun(patch) {
    if (!patch || typeof patch !== 'object') return null;
    const url = window.SUPABASE_URL, key = window.SUPABASE_KEY;
    if (!url || !key || typeof fetch !== 'function') return null;
    let body;
    try { body = JSON.stringify({ p_patch: patch }); } catch (_) { return null; }
    let baeti = body.length * 3;                       // varfærið þak ef Blob vantar
    try { baeti = new Blob([body]).size; } catch (_) {}
    if (baeti > LOKUN_HAMARK) return null;
    let bidur;
    try {
      bidur = fetch(url + '/rest/v1/rpc/app_settings_merge', {
        method: 'POST', keepalive: true,
        headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
        body
      });
    } catch (_) { return null; }
    return bidur.then(r => {
      if (!r || !r.ok) return false;
      _kynslod++;
      // Sama eftirvinnsla og í save(): minnið og skyndiminnið fylgja þjóninum.
      _settings = deepMerge(JSON.parse(JSON.stringify(_settings)), patch);
      writeCache(_settings);
      notify();
      return true;
    }).catch(() => false);
  }

  // 21.09.2026 (úttekt): `vidLokun` = síðan er að hverfa → hvert skrif fer fyrst
  // með keepalive (saveVidLokun), annars venjulega leiðin. Röðin er áfram tæmd
  // EITT Í EINU og í réttri röð; `_tomir` ver gegn því að tvær tæmingar
  // (visibilitychange + pagehide koma saman við lokun) fléttist og sendi
  // plástra á sama lykil í rangri röð.
  let _tomir = false;
  async function _tomaBidrod(vidLokun) {
    if (!_bidrod.length || _tomir) return;
    _tomir = true;
    try {
      const eftir = [];
      while (_bidrod.length) {
        const p = _bidrod.shift();
        let ok = false;
        try {
          const lok = vidLokun ? saveVidLokun(p.patch) : null;
          ok = lok ? await lok : await save(p.patch);
        } catch (_) { ok = false; }
        // Lokunartilraun telst ekki upp í 12-þakið — annars æti flipaflakk án
        // nets tilraunirnar upp og skrifið félli úr röðinni.
        if (!ok) { if (!vidLokun) p.tilraunir++; if (p.tilraunir < 12) eftir.push(p); }
      }
      _bidrod.push(...eftir);
      if (!_bidrod.length) _segjaFra('✓ Vistun tókst — biðröðin er tóm.');
    } finally { _tomir = false; }
  }

  async function saveVordud(patch) {
    const ok = await save(patch);
    if (ok) return true;
    _bidrod.push({ patch, tilraunir: 0 });
    _segjaFra('⚠️ Vistun mistókst — geymt og reynt aftur. Ekki loka vafranum strax.');
    if (!_bidTimer) {
      _bidTimer = setInterval(() => {
        if (document.visibilityState === 'visible') _tomaBidrod();
      }, 20000);
    }
    return false;
  }

  // 21.09.2026 (úttekt): `hidden` bætt við — á síma (læstur skjár, skipt um app)
  // kemur pagehide oft ALDREI; visibilitychange er eini áreiðanlegi atburðurinn.
  // Við lokun fer röðin með keepalive (sjá saveVidLokun).
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') _tomaBidrod();
    else if (document.visibilityState === 'hidden') { try { _tomaBidrod(true); } catch (_) {} }
  });
  // Síðasta tilraun áður en síðan hverfur — sama regla og papp 365.
  window.addEventListener('pagehide', () => { try { _tomaBidrod(true); } catch (_) {} });

  window.AppSettings = {
    get, path, save: saveVordud, saveHrátt: save, saveVidLokun, bidrod: () => _bidrod.length, load, onChange,
    fmtPrice, fmtDate,
    defaults: DEFAULTS,
    isLoaded: () => _loaded,
    serverRead: () => _serverRead,   // true = þjónninn skilaði stillingum í þessari síðuhleðslu (isLoaded() segir það EKKI)
    version: 'v2'
  };

  // Apply branding to the topbar/banner as soon as DOM is ready, even before
  // load() returns — uses defaults until DB hydrates, then re-applies.
  function applyBranding(s) {
    const b = (s && s.branding) || _settings.branding;
    document.documentElement.style.setProperty('--app-primary', b.primary_color || '#C93C1D');
    // Banner text in topbar
    const titles = document.querySelectorAll('[data-banner-title]');
    titles.forEach(el => { el.textContent = b.banner_text || b.company_name || ''; });
    const subs = document.querySelectorAll('[data-banner-subtitle]');
    subs.forEach(el => { el.textContent = b.banner_subtitle || ''; });
    // Document title
    if (b.company_name) document.title = b.company_name;
    // Refresh the Sala banner so banner_style takes effect live.
    if (window.POS && typeof window.POS.refreshBanner === 'function') {
      try { window.POS.refreshBanner(); } catch (e) { /* ignore */ }
    }
  }
  onChange(applyBranding);

  // Wait for DB.sb to exist, then load. Poll cheaply.
  function waitAndLoad(tries) {
    if (window.DB && window.DB.sb) { load(); return; }
    if ((tries || 0) > 50) { _loaded = true; notify(); return; }
    setTimeout(() => waitAndLoad((tries || 0) + 1), 200);
  }
  waitAndLoad();

  // Initial paint with defaults so nothing flashes.
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => applyBranding());
  } else {
    applyBranding();
  }

  console.log('[app-settings] installed');
})();
/* === END APP SETTINGS v1 === */
