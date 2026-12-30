/* === GEOCODE PRE-WARM v1 ===
 *
 * Background pre-warm of the geocode cache (_slokk_gc) at page load.
 * Resolves the "map is slow on first open" problem reported on
 * 2026-05-17: opening the embedded Ársskoðun map for the first time
 * triggers an in-foreground queue at 1.1s/customer — for 21+ customers
 * that's ≥24 seconds of progress-banner wait.
 *
 * Strategy:
 *   • Wait until Arsskodun._cache.list is populated (poll 500ms).
 *   • Filter to Ársskoðun customers (those with _ars.equipment) — the
 *     only set the embedded map shows.
 *   • Drop customers already in _slokk_gc by name OR address.
 *   • Geocode the rest silently in background at 1500ms throttle
 *     (a bit slower than patch 155's visible queue to be polite when
 *     both run concurrently).
 *   • Pause/stop when patch 155 starts a visible queue (which means
 *     the user opened the map — its queue takes over).
 *   • Resume after the visible queue finishes for any addresses still
 *     missing.
 *   • Silent — no UI surface. Just fills the cache so when the user
 *     toggles the map the first time, most pins drop instantly.
 *
 * Cap: 200 customers per session. Beyond that, the visible queue still
 *      handles the rest on demand. This bounds the background work
 *      and keeps Nominatim happy.
 */
(() => {
  if (window.__geocodePrewarmInstalled) return;
  window.__geocodePrewarmInstalled = true;

  const GC_CACHE_KEY = '_slokk_gc';   // SHARED with mapfix.js + patch 155
  const THROTTLE_MS  = 1500;          // slower than visible queue (1100ms)
  const MAX_PREWARM  = 400;           // cap per session (≥ all ars customers)

  let _cancelled = false;
  let _done = 0;
  let _started = false;

  // 25.09.2026 (afköst): skyndiminnið er stórt JSON og var þáttað upp á nýtt tvisvar í hverri umferð (1,5 s).
  // Þáttað aðeins þegar strengurinn hefur breyst (mapfix/155 skrifa sama lykil) — sama útkoma.
  let _gcRaw = null, _gcObj = null;
  const readGc  = () => { try { const raw = localStorage.getItem(GC_CACHE_KEY) || '{}'; if (raw !== _gcRaw) { _gcObj = JSON.parse(raw); _gcRaw = raw; } return _gcObj; } catch(e) { return {}; } };
  const writeGc = c  => { try { const raw = JSON.stringify(c); localStorage.setItem(GC_CACHE_KEY, raw); _gcRaw = raw; _gcObj = c; } catch(e) {} };

  // Let any currently-open map drop newly-resolved pins live, throttled so we
  // don't re-render on every single geocode during the background warm.
  let _lastNotify = 0;
  function notifyMaps(force) {
    const now = Date.now();
    if (!force && now - _lastNotify < 2500) return;
    _lastNotify = now;
    try { window.ArsMapEmbed && window.ArsMapEmbed.refresh && window.ArsMapEmbed.refresh(); } catch (_) {}
    try { window.Leidsogn && window.Leidsogn.refresh && window.Leidsogn.refresh(); } catch (_) {}
  }

  // 2026-07-14: shared guard from mapfix.js — only geocode plausible street
  // addresses (never the company NAME or a "Pósthólf …" PO box → certain 404)
  // and honour/write the 7-day '__neg__:' failure tombstones in _slokk_gc so
  // dead lookups aren't retried on every page load.
  const geoGuard = () => window._slokkGeoGuard || null;
  function addrOk(gc, addr) {
    const g = geoGuard();
    if (!g) return !!addr;                       // mapfix.js not loaded — old behaviour
    return g.plausibleAddress(addr) && !g.negFresh(gc, addr);
  }
  function writeNeg(addr) {
    const g = geoGuard(); if (!g || !addr) return;
    const gc = readGc(); gc[g.NEG_PREFIX + addr] = { ts: Date.now() }; writeGc(gc);
  }

  async function geocodeOne(address) {
    if (!address || address.length < 3) return null;
    try {
      const r = await fetch('/api/geocode?q=' + encodeURIComponent(address));
      if (!r.ok) return null;
      const d = await r.json();
      if (d && typeof d.lat === 'number' && typeof d.lon === 'number') return { lat: d.lat, lng: d.lon };
    } catch(e) {}
    return null;
  }

  // Pull CONTRACT customers — fyrirtækjaþjónustu OR brunakerfi. These
  // are the addresses the team actually drives to. Non-contract companies
  // (~133 walk-in / sales records) don't need to be on the map and don't
  // need pre-geocoding. User's instruction 2026-05-18: "the map does not
  // need to read all the address only those that have contracts for us
  // to service at there location."
  function getArsCustomers() {
    const companies = (window.Companies && Companies.list) || null;
    const arsMap = (window.AppSettings && window.AppSettings.path && window.AppSettings.path('arsskodun_customers')) || null;
    const bruMap = (window.AppSettings && window.AppSettings.path && window.AppSettings.path('brunakerfi_customers')) || null;
    const ISC = window.InServiceClients;
    if (!companies) return null;
    // Proceed once we have ANY in-service signal: a manual snapshot OR the
    // uttaeki-based set (patch 177). Without this, uttaeki-only shops were
    // never geocoded → no pin in Leiðsögn.
    if (!arsMap && !bruMap && !(ISC && ISC.loaded())) return null;
    return companies.filter(c => {
      const ars = arsMap && arsMap[String(c.id)];
      const bru = bruMap && bruMap[String(c.id)];
      // Include if subscribed to either service (arsskodun needs equipment —
      // the legacy "is contract holder" flag; brunakerfi just needs a row) OR
      // the company has real active tæki in uttaeki (matches patch 153's list).
      // 2026-09-12: staður á aksturslista (267, akstur 1–3) er þangað sem á að keyra, líka nýr samningshafi
      // án tækjaskrár — án hnita datt hann af leiðinni í Leiðsögn (6 af 19 mældust án hnita).
      const aksturslisti = !!(ars && +ars.akstur >= 1 && +ars.akstur <= 3);
      if (ISC && ISC.afskrad && ISC.afskrad(c, ars)) return aksturslisti || bru;
      return (ars && ars.equipment) || aksturslisti || bru || (ISC && ISC.has(c.nafn));
    });
  }

  function getMissing() {
    const customers = getArsCustomers();
    if (!customers) return null;
    const gc = readGc();
    const arsMap = (window.AppSettings && window.AppSettings.path && window.AppSettings.path('arsskodun_customers')) || {};
    const currentMonth = (new Date()).getMonth() + 1; // 1..12
    return customers
      .filter(c => {
        // only a plausible street address is worth geocoding — the company
        // NAME / "Pósthólf …" always 404s (and burns the Nominatim budget).
        if (gc[c.nafn]) return false;
        if (c.heimilisfang && gc[c.heimilisfang]) return false;
        if (!addrOk(gc, c.heimilisfang)) return false;
        return true;
      })
      // Prioritize current-month customers — they're the ones the user is
      // most likely to filter to first thing in the morning.
      .sort((a, b) => {
        const am = +((arsMap[String(a.id)] || {}).inspect_month) || 99;
        const bm = +((arsMap[String(b.id)] || {}).inspect_month) || 99;
        const aPrio = (am === currentMonth) ? 0 : (am < currentMonth ? 2 : 1);
        const bPrio = (bm === currentMonth) ? 0 : (bm < currentMonth ? 2 : 1);
        if (aPrio !== bPrio) return aPrio - bPrio;
        return am - bm;
      });
  }

  // Pause pre-warm while the visible queue (patch 155's runGeocodeQueue) runs.
  // We detect it via window.__arsMapEmbedInstalled + the progress bar element,
  // OR by checking if patch 155 has set _queueState (it does, but it's in
  // closure scope — instead we look at the visible progress DOM).
  function isVisibleQueueActive() {
    return !!document.getElementById('_arsmap-progress');
  }

  async function runPrewarm() {
    if (_started) return;
    _started = true;
    // Make sure the uttaeki-based in-service set is loaded before we decide
    // who's missing — otherwise we'd skip every uttaeki-only shop.
    if (window.InServiceClients && window.InServiceClients.ready) {
      try { await window.InServiceClients.ready(); } catch (_) {}
    }
    const missing = getMissing();
    if (!missing || !missing.length) return;
    const work = missing.slice(0, MAX_PREWARM);
    console.log('[geocode-prewarm] starting silent pre-warm for', work.length, 'customers');
    for (let i = 0; i < work.length; i++) {
      if (_cancelled) break;
      // Yield to the visible queue if user opened the map
      // Prófíll sem er opinn má ekki kveikja landkóðun í bakgrunni.
      // Húsið færist ekki; Endurnýja á prófílnum sér um eitt kall ef hnit vantar.
      while ((isVisibleQueueActive() || /#(?:company|companies)\/\d+/.test(String(location.hash || ''))) && !_cancelled) {
        await new Promise(r => setTimeout(r, 1000));
      }
      if (_cancelled) break;
      const co = work[i];
      // Re-check cache — visible queue might have geocoded this in the meantime
      const gc = readGc();
      if (gc[co.nafn] || (co.heimilisfang && gc[co.heimilisfang])) {
        _done++;
        continue;
      }
      const addr = co.heimilisfang;
      const coord = await geocodeOne(addr);
      if (coord) {
        const gc2 = readGc();
        gc2[co.nafn] = coord;
        if (co.heimilisfang) gc2[co.heimilisfang] = coord;
        writeGc(gc2);
        notifyMaps();   // drop the new pin live (throttled)
      } else {
        writeNeg(addr);   // 7-daga tombstone — ekki reyna aftur í hverri opnun
      }
      _done++;
      if (i < work.length - 1) {
        await new Promise(r => setTimeout(r, THROTTLE_MS));
        // 30.09.2026: forhitunin hélt áfram í földum flipa. Hún vinnur aðeins
        // ÓFUNDIN heimilisföng og skrifar viku-legstein á þau sem bregðast, svo
        // þakið (400) er kaldræsing en ekki hver hleðsla — en hvert kall er samt
        // Netlify-keyrsla, og þær á ekki að brenna í glugga sem enginn horfir á.
        // Bíður hér þar til flipinn sést aftur; röðin heldur sér.
        while (document.hidden && !_cancelled) {
          await new Promise(r => setTimeout(r, 2000));
        }
      }
    }
    notifyMaps(true);   // final render to catch the last batch
    console.log('[geocode-prewarm] done — geocoded', _done, 'addresses (cap', MAX_PREWARM, ')');
  }

  function waitForData() {
    if (_cancelled) return;
    const customers = getArsCustomers();
    if (customers && customers.length) {
      // Fire-and-forget bulk upload of any existing localStorage entries
      // to the shared Supabase cache. Doesn't block the pre-warm.
      // First: bulk-download the shared Supabase cache into localStorage so
      // any address ANY pc has already resolved drops a pin instantly here.
      // Then sync our local entries up so other PCs benefit too.
      syncSharedToLocal().then(() => syncLocalToShared());
      // Wait a bit more for any concurrent UI to settle
      setTimeout(runPrewarm, 2000);
      return;
    }
    setTimeout(waitForData, 500);
  }

  // Bulk-download the SHARED Supabase cache into localStorage at boot.
  // Without this, each browser starts with an empty pin map and the
  // map shows ~0 pins until the user has been around the app for a while.
  // This single GET (paginated if large) fills the local cache with
  // everything other PCs have already geocoded — instant pins on map open.
  //
  // Idempotent: re-fetching always overlays the latest from server. Safe
  // to run on every page load. ~1 second for a few hundred rows.
  let _sidastSokn = { added: 0, updated: 0 };
  async function syncSharedToLocal() {
    _sidastSokn = { added: 0, updated: 0 };
    if (!window.SUPABASE_URL || !window.SUPABASE_KEY) return _sidastSokn;
    try {
      // 2026-09-12: PostgREST skilar mest 1.000 röðum í einu og geocode_cache er 1.566 raðir. Án síðuflettingar
      // náðu 566 hnit, sem aðrar vélar höfðu þegar fundið, aldrei inn í vafrann (t.d. Helluhraun 22 og
      // Hrísmýri 8 á aksturslistum) — staðirnir stóðu „án hnita" í Leiðsögn og voru geocode-aðir upp á nýtt.
      const rows = [];
      for (let from = 0; from < 50000; from += 1000) {
        const r = await fetch(window.SUPABASE_URL + '/rest/v1/geocode_cache?select=query,lat,lng,display_name&order=query&offset=' + from + '&limit=1000', {
          headers: {
            apikey: window.SUPABASE_KEY,
            Authorization: 'Bearer ' + window.SUPABASE_KEY
          }
        });
        if (!r.ok) {
          console.warn('[geocode-prewarm] shared->local sync HTTP', r.status, 'offset', from);
          if (!rows.length) return;
          break;
        }
        const page = await r.json();
        if (!Array.isArray(page) || !page.length) break;
        for (const row of page) rows.push(row);
        if (page.length < 1000) break;
      }
      if (!rows.length) return _sidastSokn;
      const gc = readGc();
      let added = 0;
      let updated = 0;
      for (const row of rows) {
        if (!row || !row.query || typeof row.lat !== 'number' || typeof row.lng !== 'number') continue;
        if (gc[row.query]) {
          // Already local — overwrite only if remote is more recent (we don't
          // track timestamps yet, so just merge fields silently).
          if (!gc[row.query].display_name && row.display_name) {
            gc[row.query].display_name = row.display_name;
            updated++;
          }
        } else {
          gc[row.query] = { lat: row.lat, lng: row.lng, display_name: row.display_name || null };
          added++;
        }
      }
      writeGc(gc);
      console.log('[geocode-prewarm] shared->local: pulled', rows.length, 'rows,', added, 'added,', updated, 'updated');
      _sidastSokn = { added, updated };   // 08.10: kallandinn (161) sleppir endurteikningu þegar ekkert bættist við
      // Trigger a map refresh if the embedded map is currently visible
      // (patch 155 reads from _slokk_gc on demand, so a fresh re-render
      // picks up the new pins).
      if (window.ArsMapEmbed && typeof window.ArsMapEmbed.refresh === 'function') {
        try { window.ArsMapEmbed.refresh(); } catch (_) {}
      }
    } catch (e) {
      console.warn('[geocode-prewarm] shared->local sync error', e);
    }
    return _sidastSokn;
  }

  // One-time bulk upload of existing localStorage cache to the shared
  // Supabase cache (table: geocode_cache). Without this, the 100+
  // addresses already resolved on this PC stay local — other PCs
  // would have to re-geocode them. This step makes the shared cache
  // benefit retroactive. Runs once per browser session, guarded by
  // localStorage flag. Bulk insert in one round-trip; upsert via
  // Prefer: resolution=merge-duplicates so concurrent uploads from
  // multiple PCs don't conflict.
  const SYNC_FLAG = '_slokk_gc_synced_v1';
  async function syncLocalToShared() {
    if (localStorage.getItem(SYNC_FLAG)) return;
    if (!window.SUPABASE_URL || !window.SUPABASE_KEY) return;
    const gc = readGc();
    const entries = Object.entries(gc).filter(([k, v]) =>
      typeof k === 'string' && k.length >= 3 &&
      v && typeof v.lat === 'number' && typeof v.lng === 'number'
    );
    if (!entries.length) {
      localStorage.setItem(SYNC_FLAG, '1');
      return;
    }
    const rows = entries.map(([query, c]) => ({
      query, lat: c.lat, lng: c.lng,
      display_name: c.display_name || null,
      source: 'local-sync',
    }));
    try {
      const r = await fetch(window.SUPABASE_URL + '/rest/v1/geocode_cache', {
        method: 'POST',
        headers: {
          apikey: window.SUPABASE_KEY,
          Authorization: 'Bearer ' + window.SUPABASE_KEY,
          'Content-Type': 'application/json',
          /* 23.11.2026: ignore-duplicates, EKKI merge-duplicates. Fyrir daginn í dag var verst að þessi umferð (vafri án _slokk_gc_synced_v1 — ný vél, kort á sjálfvirkum ham) yfirskrifaði töfluna með
           * gömlum staðbundnum hnitum; nú hækkar það updated_at og gamli pinninn dreifist á ALLAR vélar (saekjaBreytt). Tilgangur þessarar umferðar er að FYLLA UPP í eyður — aldrei að endurskrifa. */
          Prefer: 'resolution=ignore-duplicates',
        },
        body: JSON.stringify(rows),
      });
      if (r.ok) {
        console.log('[geocode-prewarm] synced', rows.length, 'local entries to shared cache');
        localStorage.setItem(SYNC_FLAG, '1');
      } else {
        console.warn('[geocode-prewarm] sync failed', r.status);
      }
    } catch (e) {
      console.warn('[geocode-prewarm] sync error', e);
    }
  }

  // Cancel on tab close to avoid orphan fetches (browsers handle this anyway,
  // but it's nice to be explicit).
  window.addEventListener('beforeunload', () => { _cancelled = true; });

  // 01.10.2026: sjálfvirk forhitun er slökkt. Hún kallaði /api/geocode á
  // 1,5 s fresti fyrir hundruð heimilisfanga þó enginn opnaði kort.
  // GeocodePrewarm.start() er til ef kortið biður um það síðar.
  function raesaSidar() {
    var byrja = function () { if (!document.hidden) waitForData(); else setTimeout(byrja, 3000); };
    if (typeof requestIdleCallback === 'function') requestIdleCallback(byrja, { timeout: 15000 });
    else setTimeout(byrja, 8000);
  }

  /* 23.11.2026 (Agnar: „svo þetta geti virkað og vistast allstaðar“) — BREYTT HNIT BERAST Á HINAR VÉLARNAR.
   * MÆLT: pinni sem er færður (431 „Uppfæra eftir heimilisfangi“, 178 „Laga staðsetningu“) fór í geocode_cache OG í localStorage þeirrar tölvu — en hver önnur
   * tölva og sími sem átti `__co__:<id>` fyrir hélt gamla staðnum: 173 (AppSettings-blobbinn) og `syncSharedToLocal` láta STAÐBUNDIÐ vinna og sækja aðeins lykla
   * sem VANTAR. Ný vél (tómt localStorage) fékk heldur gamla pinnann úr blobbnum.
   * Nú: `geocode_cache.updated_at` (kveikja sem hækkar hann aðeins þegar lat/lng breytast) + `_slokk_gc_stamp` á hverri vél. Við ræsingu (og þegar flipinn
   * birtist aftur eftir ≥ 5 mín.) sækjum við EINGÖNGU raðir nýrri en stimpillinn — oftast 0 raðir, ein beiðni — og breytt/ný hnit ERU YFIRSKRIFUÐ á staðnum.
   * Stimpillinn er miðaður við netþjónsklukkuna (engin skekkja milli véla) og dreginn 10 s til baka svo röð úr langri færslu sem lauk seint tapist ekki; endurtekin
   * röð er hnitaskipti án áhrifa. Bilun (HTTP/net) hreyfir ekki stimpilinn — næsta umferð reynir aftur. Óháð _cancelled (431 má ekki drepa þetta; sjá
   * tools/audit-geocache-hemill.cjs: lestur á okkar eigin töflu má hvorki hemjast né deyja með ytri uppflettingunni). */
  const STAMP_KEY = '_slokk_gc_stamp';
  const STAMP_UPPHAF = '2026-11-23T00:00:00+00:00';   // dagurinn sem updated_at varð til; eldri raðir bera created_at og voru þegar til staðar
  const BREYTT_BIL_MS = 5 * 60 * 1000;
  let _breyttFlug = null, _breyttSidast = 0;
  function saekjaBreytt() {
    if (_breyttFlug) return _breyttFlug;
    _breyttFlug = (async () => {
      const utkoma = { breytt: 0, lesid: 0, ok: false };
      if (!window.SUPABASE_URL || !window.SUPABASE_KEY) return utkoma;
      let stimpill = STAMP_UPPHAF;
      try { stimpill = localStorage.getItem(STAMP_KEY) || STAMP_UPPHAF; } catch (_) {}
      const lest = [];
      for (let sida = 0; sida < 5; sida++) {
        let r;
        try {
          r = await fetch(window.SUPABASE_URL + '/rest/v1/geocode_cache?select=query,lat,lng,display_name,updated_at&updated_at=gt.' + encodeURIComponent(stimpill) +
            '&order=updated_at.asc,query.asc&limit=1000&offset=' + (sida * 1000), {
            headers: { apikey: window.SUPABASE_KEY, Authorization: 'Bearer ' + window.SUPABASE_KEY }
          });
        } catch (e) { console.warn('[geocode-prewarm] breytt hnit: netvilla', e); return utkoma; }
        if (!r || !r.ok) { console.warn('[geocode-prewarm] breytt hnit: HTTP', r && r.status); return utkoma; }
        const page = await r.json();
        if (!Array.isArray(page) || !page.length) break;
        for (const row of page) lest.push(row);
        if (page.length < 1000) break;
      }
      utkoma.lesid = lest.length;
      const gc = readGc();
      let breytt = 0, nyjast = 0;
      for (const row of lest) {
        if (!row || !row.query || typeof row.lat !== 'number' || typeof row.lng !== 'number' || !isFinite(row.lat) || !isFinite(row.lng)) continue;
        const t = Date.parse(row.updated_at);
        if (t > nyjast) nyjast = t;
        const cur = gc[row.query];
        if (cur && Math.abs(cur.lat - row.lat) < 1e-7 && Math.abs(cur.lng - row.lng) < 1e-7) continue;
        gc[row.query] = { lat: row.lat, lng: row.lng, display_name: row.display_name || (cur && cur.display_name) || null };
        breytt++;
      }
      if (breytt) {
        writeGc(gc);
        try { if (window.Leidsogn && window.Leidsogn.refresh) window.Leidsogn.refresh(); } catch (_) {}
        try { if (window.ArsMapEmbed && window.ArsMapEmbed.refresh) window.ArsMapEmbed.refresh(); } catch (_) {}
        console.log('[geocode-prewarm] breytt/ný hnit úr sameiginlegu töflunni:', breytt);
      }
      if (nyjast > 0) { try { localStorage.setItem(STAMP_KEY, new Date(nyjast - 10000).toISOString()); } catch (_) {} }
      utkoma.breytt = breytt; utkoma.ok = true;
      return utkoma;
    })().catch((e) => { console.warn('[geocode-prewarm] breytt hnit', e); return { breytt: 0, lesid: 0, ok: false }; })
      .then((u) => { _breyttFlug = null; _breyttSidast = Date.now(); return u; });
    return _breyttFlug;
  }
  // Ræsing: stuttu eftir load (engin áhrif á ræsingu — oftast 0 raðir) og aftur þegar flipinn/síminn kemur fram eftir hlé.
  setTimeout(() => { if (!document.hidden) saekjaBreytt(); else _breyttSidast = 0; }, 4000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Date.now() - _breyttSidast > BREYTT_BIL_MS) saekjaBreytt();
  });

  /* 07.10.2026 (Agnar: „frekar bara refresh takka"). Niðurhalið er EKKI sjálfvirkt.
   * Punktarnir koma sem FASTIR PUNKTAR með `app_settings` (lyklar `__co__:<id>`, 741 félag í
   * þjónustu + brunakerfisþjónustu) sem appið sækir hvort eð er — engin aukabeiðni við ræsingu.
   * Mælt áður en þetta var ákveðið: sjálfvirka niðurhalið byrjaði á 8.304 ms, löngu eftir load
   * (1.122 ms), svo það snerti ekki ræsinguna — en 1.875 raðir í hverri hleðslu fyrir gögn sem
   * breytast varla er samt óþarfi. `runPrewarm` (Nominatim) er ÁFRAM slökkt og hvergi snert.
   */
  window.GeocodePrewarm = {
    status: () => ({ started: _started, done: _done, cancelled: _cancelled }),
    /* Handvirkt: sækir sameiginlegu hnitatöfluna niður í þennan vafra — eina leiðin núna.
     * 08.10.2026 (yfirferð): hér stóð vörn á `_farid` (sett við `beforeunload`). Hún gat ekki
     * gagnast — eftir `beforeunload` kemst enginn smellur að — en gat SKAÐAÐ: lifi síðan af
     * (bfcache, hætt við leiðsögn) sat flaggið fast í `true` og takkinn þagnaði þegjandi.
     * Skilar `{ added, updated }` svo kallandinn viti hvort nokkuð bættist við. */
    saekjaPunkta: () => syncSharedToLocal(),
    /* 23.11.2026: sækir aðeins HNIT SEM BREYTTUST síðan síðast og yfirskrifar staðbundin (sjá saekjaBreytt) — keyrir sjálfkrafa við ræsingu og þegar flipinn birtist. */
    saekjaBreytt: () => saekjaBreytt(),
    cancel: () => { _cancelled = true; },
    start: () => { _cancelled = false; if (!_started) raesaSidar(); }
  };

  console.log('[geocode-prewarm v1] installed');
})();
/* === END GEOCODE PRE-WARM === */
