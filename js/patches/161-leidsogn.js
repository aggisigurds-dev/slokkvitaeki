/* === LEIÐSÖGN v1 ===
 *
 * Dedicated GPS-navigation page. Replaces Þjónustutæki's map-functionality
 * (which was getting fragile and freezing because the old view-field tries
 * to do too many things — unit management + map + everything).
 *
 * THIS PAGE DOES ONE THING: route planning for drivers.
 *   1. Map with pins for all contract customers
 *   2. Click pin → popup with name, addr, inspection date, "Bæta á leið"
 *   3. Route panel below map lists added stops in order
 *   4. "Keyra núna" → opens Google Maps with waypoints (from current GPS)
 *
 * Unit management + reports + Tilboðsverð all live on the Customer Detail
 * Page (patch 158). The Leiðsögn page ONLY navigates — that's it.
 *
 * Built 2026-05-18 at user's request after Þjónustutæki freezing reports.
 */
(() => {
  if (window.__leidsognInstalled) return;
  window.__leidsognInstalled = true;

  const VIEW_ID = 'view-leidsogn';
  const NAV_KEY = 'leidsogn';
  // 15.10.2026 (regla Agnars: engin stilling má gilda bara í einu tæki): leiðin ('leidsogn.leid', deilt með
  // navfix.js), ár/mánuðir/flokkur og „sleppa skoðuðum" búa í Vidmot (472) — eitt gildi fyrir allar vélar, nýjasta
  // ræður. Leið skipulögð á tölvu er þá ekin á símanum. Gömlu localStorage-lyklarnir (_slokk_route, leidsogn_year/
  // _months/_flokkur/_ak_opin) eru aðeins einskiptis upphafsgildi (Vidmot.flytja) og eru ekki skrifaðir framar.
  const VM_ROUTE  = 'leidsogn.leid';
  const GC_KEY    = '_slokk_gc';      // shared geocode cache (skyndiminni — má vera í localStorage)
  // 2026-06-12: status-chips skipt út fyrir ÁR-chips (Allt / 2024 / 2025 /
  // 2026 = hvenær síðast var skoðað) og mánuðirnir urðu FJÖLVAL — hægt að
  // haka við marga mánuði í einu. Gömlu lyklarnir (leidsogn_filter /
  // leidsogn_month) eru ekki lesnir lengur.
  const VM_YEAR   = 'leidsogn.year';    // 'all' eða ártal ('2026')
  const VM_MONTHS = 'leidsogn.months';  // fylki [2,3,5] — tómt = allir
  const VM_FLOKK  = 'leidsogn.flokkur'; // all | klarad | oklarad | aridandi
  const vmLesa = (k, d) => { try { return (window.Vidmot && Vidmot.lesa) ? Vidmot.lesa(k, d) : d; } catch (_) { return d; } };
  const vmSetja = (k, v) => { try { if (window.Vidmot && Vidmot.setja) Vidmot.setja(k, v); } catch (_) {} };
  const vmFlytja = (k, g, f) => { try { if (window.Vidmot && Vidmot.flytja) Vidmot.flytja(k, g, f); } catch (_) {} };

  // ── State ───────────────────────────────────────────────────────────────
  let _map = null;
  let _markers = {};
  let _leafletLP = null;
  let _state = { year: 'all', months: [], flokkur: 'all' };
  const _sidast = {};   // síðast lesin/skrifuð gildi — saveState skrifar aðeins það sem breyttist
  // Lesið úr Vidmot við ræsingu og hverja opnun: val frá annarri vél tekur gildi við næstu opnun.
  function lesaVal() {
    vmFlytja(VM_YEAR, 'leidsogn_year');
    vmFlytja(VM_MONTHS, 'leidsogn_months', v => String(v || '').split(',').map(n => +n).filter(n => n >= 1 && n <= 12));
    vmFlytja(VM_FLOKK, 'leidsogn_flokkur');
    _state.year = String(vmLesa(VM_YEAR, 'all') || 'all');
    const m = vmLesa(VM_MONTHS, []);
    _state.months = (Array.isArray(m) ? m : String(m || '').split(',')).map(n => +n).filter(n => n >= 1 && n <= 12);
    _state.flokkur = String(vmLesa(VM_FLOKK, 'all') || 'all');
    _sidast.year = _state.year; _sidast.months = _state.months.join(','); _sidast.flokkur = _state.flokkur;
  }
  lesaVal();
  // Kallað aðeins úr smell-höndlurum (ár-chips, mánaða-hök, flokkur).
  function saveState() {
    const m = _state.months.join(',');
    if (_state.year !== _sidast.year)       { _sidast.year = _state.year;       vmSetja(VM_YEAR, _state.year); }
    if (m !== _sidast.months)               { _sidast.months = m;               vmSetja(VM_MONTHS, _state.months.slice()); }
    if (_state.flokkur !== _sidast.flokkur) { _sidast.flokkur = _state.flokkur; vmSetja(VM_FLOKK, _state.flokkur); }
  }

  // ── Helpers ─────────────────────────────────────────────────────────────
  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({
      '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
    })[c]);
  }
  function fmtKt(kt) {
    const s = String(kt || '').replace(/\D/g, '');
    return s.length === 10 ? s.slice(0,6) + '-' + s.slice(6) : (kt || '');
  }
  const MONTHS_IS = ['Janúar','Febrúar','Mars','Apríl','Maí','Júní','Júlí','Ágúst','September','Október','Nóvember','Desember'];
  const MONTHS_IS_SHORT = ['Jan','Feb','Mar','Apr','Maí','Jún','Júl','Ágú','Sep','Okt','Nóv','Des'];

  function readGc() {
    try { return JSON.parse(localStorage.getItem(GC_KEY) || '{}'); } catch (_) { return {}; }
  }
  // Leiðin: Vidmot 'leidsogn.leid' (fylki stoppa {id,name,addr,lat,lng}) — sama lykil les navfix.js.
  function readRoute() {
    try {
      vmFlytja(VM_ROUTE, '_slokk_route', v => Array.isArray(v) ? v : undefined);
      const r = vmLesa(VM_ROUTE, []);
      return Array.isArray(r) ? r.slice() : [];
    } catch (_) { return []; }
  }
  // Kallað aðeins við raunverulega aðgerð (bæta við / fjarlægja / raða / hreinsa / Akstur-takki).
  function saveRoute(r) { vmSetja(VM_ROUTE, Array.isArray(r) ? r : []); }

  // ── Leaflet loader (on demand, shared with patch 155) ───────────────────
  function ensureLeaflet() {
    if (window.L && window.L.map) return Promise.resolve();
    if (_leafletLP) return _leafletLP;
    _leafletLP = new Promise(resolve => {
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(css);
      const sc = document.createElement('script');
      sc.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      sc.onload = () => resolve();
      document.head.appendChild(sc);
    });
    return _leafletLP;
  }

  // ── Status for a contract customer ──────────────────────────────────────
  function statusFor(c, ars) {
    const today = new Date();
    const curYear = today.getFullYear();
    const curMonth = today.getMonth() + 1;
    const m = +((ars||{}).inspect_month) || 0;
    const lastYr = +((ars||{}).last_year_inspected) || 0;
    const fieldYr = +((ars||{}).field_inspected_year) || 0;
    const isDone = lastYr === curYear;
    // 2026-05-25: "Tekið út" intermediate state — physical inspection done
    // but paperwork pending. Shows yellow on the map instead of red.
    const isFieldOnly = !isDone && fieldYr === curYear;
    const isOverdue = !isDone && !isFieldOnly && m > 0 && m < curMonth;
    const isDueNow = !isDone && !isFieldOnly && m === curMonth;
    if (isDone)        return { key:'done',        color:'#1a7f4b', label:'Í lagi ' + curYear };
    if (isFieldOnly)   return { key:'in_progress', color:'#f59e0b', label:'Tekið út — skjöl eftir' };
    if (isOverdue)     return { key:'overdue',     color:'#dc2626', label:'Útrunnið (' + (MONTHS_IS[m-1] || '?') + ')' };
    if (isDueNow)      return { key:'duenow',      color:'#b45309', label:'Þessi mánuður' };
    if (m > 0)         return { key:'scheduled',   color:'#475569', label:'Á dagskrá: ' + (MONTHS_IS[m-1] || '?') };
    return { key:'unknown', color:'#94a3b8', label:'Engin dagsetning' };
  }
  // Unified status pill (same colour system as Ársskoðun / Bílstjóri) — mapped
  // from the statusFor() key so the whole driver flow looks the same.
  const _LDS_PILL = {
    done:        ['#f0fdf4', '#bbf7d0', '#15803d'],
    overdue:     ['#fef2f2', '#fecaca', '#b91c1c'],
    duenow:      ['#fffbeb', '#fde68a', '#a16207'],
    in_progress: ['#eff6ff', '#bfdbfe', '#1d4ed8'],
    scheduled:   ['#f1f5f9', '#cbd5e1', '#475569'],
    unknown:     ['#f1f5f9', '#cbd5e1', '#475569']
  };
  function statusPill(st) {
    const c = _LDS_PILL[(st && st.key)] || _LDS_PILL.unknown;
    return '<span style="display:inline-flex;align-items:center;font-size:10.5px;font-weight:700;line-height:1;'
      + 'padding:4px 9px;border-radius:999px;white-space:nowrap;background:' + c[0] + ';border:1px solid ' + c[1] + ';color:' + c[2] + '">'
      + esc((st && st.label) || '') + '</span>';
  }

  // ── Resolve a geocode for a fyrirtæki, trying a few key variants ────────
  // 2026-05-25: the server-side geocode_cache uses short keys like
  // "Ármúla 23" but DB addresses include postcode + city ("Ármúla 23, 108
  // Reykjavík"). Without these fallbacks ~150 pins fail to drop.
  function lookupCoord(gc, c) {
    if (!gc || !c) return null;
    // 2026-06-02: a hand-placed exact coordinate (keyed by company id) always
    // wins — it survives address edits and never gets second-guessed by the
    // address-variant fallbacks below.
    if (gc['__co__:' + c.id]) return gc['__co__:' + c.id];
    const addr = c.heimilisfang || '';
    const nafn = c.nafn || '';
    if (gc[addr]) return gc[addr];
    if (gc[nafn]) return gc[nafn];
    // Strip ", NNN City" tail
    const stripped = addr.replace(/,?\s*\d{3}\s+.+$/, '').trim();
    if (stripped && gc[stripped]) return gc[stripped];
    // First "Street Number" chunk only
    const m = addr.match(/^([A-Za-zÁÉÍÓÚÝÆÖÞÐáéíóúýæöþð.]+\s+\d{1,3}[a-zA-Z]?)/);
    if (m && gc[m[1]]) return gc[m[1]];
    // Just the street word with first number (handles "Skipholti 50b, 105...")
    if (m) {
      const street = m[1].replace(/\s+\d.*$/, '').trim();
      for (const k in gc) {
        if (k.toLowerCase().startsWith(street.toLowerCase() + ' ') && gc[k]) {
          // Only return if the number prefix matches too
          const num = (m[1].match(/\d+/) || [''])[0];
          const kNum = (k.match(/\d+/) || [''])[0];
          if (num && num === kNum) return gc[k];
        }
      }
    }
    return null;
  }

  // ── Build the customer list for the map ─────────────────────────────────
  function getCustomers() {
    const cos = (window.Companies && Companies.list) || [];
    const arsMap = (window.AppSettings && window.AppSettings.path && window.AppSettings.path('arsskodun_customers')) || {};
    const bruMap = (window.AppSettings && window.AppSettings.path && window.AppSettings.path('brunakerfi_customers')) || {};
    const gc = readGc();
    return cos.map(c => {
      const ars = arsMap[String(c.id)];
      const bru = bruMap[String(c.id)];
      // In service via manual snapshot OR real active tæki in uttaeki
      // (patch 177 — matches the Fyrirtæki í Þjónustu list).
      const hasContract = !!bru || (!afskrad(c, ars) && ((ars && ars.equipment) ||
        (window.InServiceClients && window.InServiceClients.hasCo(c))));
      if (!hasContract) return null;
      const coord = lookupCoord(gc, c);
      if (!coord) return null;
      return { co: c, ars: ars || {}, bru: bru || {}, coord, status: statusFor(c, ars) };
    }).filter(Boolean);
  }

  // Skýrt afskráð félag (177) á ekki heima á leiðinni þótt tækjatalan standi enn á árskortinu.
  function afskrad(c, ars) { return !!(window.InServiceClients && InServiceClients.afskrad && InServiceClients.afskrad(c, ars)); }

  // Same as getCustomers but KEEPS rows without a geocode (coord:null) — used
  // by the "Eftir að skoða" box so a filtered selection lists every matching
  // customer, geocoded or not (un-geocoded ones get the 📍 Setja button).
  function buildAllWithStatus() {
    const cos = (window.Companies && Companies.list) || [];
    const arsMap = (window.AppSettings && window.AppSettings.path && window.AppSettings.path('arsskodun_customers')) || {};
    const bruMap = (window.AppSettings && window.AppSettings.path && window.AppSettings.path('brunakerfi_customers')) || {};
    const gc = readGc();
    return cos.map(c => {
      const ars = arsMap[String(c.id)];
      const bru = bruMap[String(c.id)];
      const hasContract = !!bru || (!afskrad(c, ars) && ((ars && ars.equipment) ||
        (window.InServiceClients && window.InServiceClients.hasCo(c))));
      if (!hasContract) return null;
      return { co: c, ars: ars || {}, bru: bru || {}, coord: lookupCoord(gc, c), status: statusFor(c, ars) };
    }).filter(Boolean);
  }

  // Ár-sía: 'all' sýnir allt; annars kúnnar sem voru síðast skoðaðir
  // (eða teknir út á staðnum) viðkomandi ár. Pinnaliturinn sýnir áfram
  // stöðuna (útrunnið/þessi mánuður/búið …).
  function yearOf(ars) {
    const a = ars || {};
    return Math.max(+a.last_year_inspected || 0, +a.field_inspected_year || 0);
  }
  // Árs-flögurnar: líðandi ár og tvö á undan (Ar, js/is-snid.js). Vistað val á eldra ári heldur sinni flögu, annars væri sían virk en falin.
  function flogurAr() {
    const ar = Ar.sidustu(3).map(String), v = String(_state.year || '');
    return /^\d{4}$/.test(v) && !ar.includes(v) ? [v].concat(ar) : ar;
  }
  function applyYear(list) {
    if (!_state.year || _state.year === 'all') return list;
    const y = +_state.year;
    return list.filter(x => yearOf(x.ars) === y);
  }
  // 2026-06-12 (Todoist): auka-flokkar — Klárað (búið í ár), Óklárað og
  // 🚩 Áríðandi (Forgangur-merkið úr Fyrirtæki í Þjónustu, patch 175:
  // arsskodun_customers[id].priority > 0).
  function applyFlokkur(list) {
    if (!_state.flokkur || _state.flokkur === 'all') return list;
    if (_state.flokkur === 'klarad')  return list.filter(x => x.status.key === 'done');
    if (_state.flokkur === 'oklarad') return list.filter(x => x.status.key !== 'done');
    if (_state.flokkur === 'aridandi') return list.filter(x => +((x.ars || {}).priority) > 0);
    return list;
  }

  // ── Leiðsögn row extras: tæki-fjöldi, skýrslu-merki, minnispunktar ────────
  // (2026-06-16, Aggi) Geymt í arsskodun_customers[id] gegnum AppSettings.save,
  // sem deep-merge-ar — að vista eina athugasemd yfirskrifar ekki aðra.
  function nowYear() { return new Date().getFullYear(); }
  function arsAll() { return (window.AppSettings && AppSettings.path && AppSettings.path('arsskodun_customers')) || {}; }
  async function arsSave(coId, patch) {
    if (!window.AppSettings || !AppSettings.save) return false;
    return await AppSettings.save({ arsskodun_customers: { [String(coId)]: patch } });
  }
  function unitCount(c) {
    const byClient = window.DB && DB.cache && DB.cache.unitsByClient;
    if (byClient && c && c.nafn && byClient[c.nafn]) return byClient[c.nafn].length;
    const eq = (arsAll()[String(c && c.id)] || {}).equipment;     // fallback: snapshot counts
    if (eq && typeof eq === 'object') return Object.values(eq).reduce((s, n) => s + (+n || 0), 0);
    return 0;
  }
  function openNote(coId) {
    const co = (window.Companies && Companies.list || []).find(c => String(c.id) === String(coId));
    const cur = arsAll()[String(coId)] || {};
    const ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:100070;display:flex;align-items:center;justify-content:center;padding:16px';
    ov.innerHTML =
      '<div style="background:#fff;border-radius:14px;width:440px;max-width:96vw;box-shadow:0 24px 70px rgba(0,0,0,.3);overflow:hidden">' +
        '<div style="padding:14px 16px;border-bottom:1px solid #eef2f7;font-weight:700;font-size:14px;color:#0f172a">📝 Minnispunktar — ' + esc(co ? co.nafn : '') + '</div>' +
        '<div style="padding:14px 16px">' +
          '<textarea id="_lds-note-ta" rows="6" placeholder="Áminningar, t.d.:&#10;• Hringja á undan&#10;• Lykill hjá húsverði&#10;• Bílastæði í bakgarði" style="width:100%;padding:10px 12px;border:1px solid #cbd5e1;border-radius:8px;font:inherit;font-size:13px;line-height:1.5;resize:vertical;box-sizing:border-box">' + esc(cur.notes || '') + '</textarea>' +
        '</div>' +
        '<div style="display:flex;gap:8px;justify-content:flex-end;padding:0 16px 14px">' +
          '<button id="_lds-note-x" type="button" style="padding:9px 16px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;cursor:pointer;font:inherit;font-size:13px;color:#475569">Hætta við</button>' +
          '<button id="_lds-note-save" type="button" style="padding:9px 18px;border:none;border-radius:8px;background:#16a34a;color:#fff;cursor:pointer;font:inherit;font-size:13px;font-weight:700">💾 Vista</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(ov);
    const closeOv = () => ov.remove();
    ov.addEventListener('click', e => { if (e.target === ov) closeOv(); });
    ov.querySelector('#_lds-note-x').addEventListener('click', closeOv);
    setTimeout(() => { try { ov.querySelector('#_lds-note-ta').focus(); } catch (_) {} }, 30);
    ov.querySelector('#_lds-note-save').addEventListener('click', async () => {
      const val = ov.querySelector('#_lds-note-ta').value;
      const btn = ov.querySelector('#_lds-note-save');
      btn.textContent = '… vista'; btn.disabled = true;
      const ok = await arsSave(coId, { notes: val });
      closeOv();
      renderDueList();
      if (window.Toast && Toast.show) Toast.show(ok ? '📝 Minnispunktar vistaðir' : 'Villa við vistun');
    });
  }

  // ── Map & pins ──────────────────────────────────────────────────────────
  function makeIcon(color) {
    return L.divIcon({
      className: '_lds-pin',
      html: '<div style="background:' + color + ';width:16px;height:16px;border-radius:50%;border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,0.4)"></div>',
      iconSize: [20, 20],
      iconAnchor: [10, 10]
    });
  }

  function makePopupHtml(item) {
    const c = item.co;
    const a = item.ars;
    const monthLabel = a.inspect_month ? MONTHS_IS[(+a.inspect_month) - 1] : '—';
    const inRoute = readRoute().some(r => String(r.id) === String(c.id));
    return (
      '<div style="font:13px system-ui,sans-serif;line-height:1.4;min-width:220px">' +
        '<div style="font-weight:700;font-size:14px;color:#0f172a">' + esc(c.nafn || '—') + '</div>' +
        (c.kennitala ? '<div style="font-size:11px;color:#94a3b8;font-family:monospace">kt. ' + esc(fmtKt(c.kennitala)) + '</div>' : '') +
        (c.heimilisfang ? '<div style="margin-top:5px;color:#475569">📍 ' + esc(c.heimilisfang) + '</div>' : '') +
        '<div style="margin-top:7px">' + statusPill(item.status) + '</div>' +
        '<div style="font-size:11px;color:#64748b;margin-top:4px">Skoðunarmánuður: ' + esc(monthLabel) + '</div>' +
        // Priority mark — same 4-state cycle button as Fyrirtæki í Þjónustu,
        // shared store (patch 175) so it syncs across both views.
        '<div style="display:flex;align-items:center;gap:7px;margin-top:9px">' +
          ((window.Priority && window.Priority.btnHtml(c.id, 20)) || '') +
          '<span style="font-size:11px;color:#64748b">Forgangur — smelltu til að breyta</span>' +
        '</div>' +
        '<div style="display:flex;gap:6px;margin-top:10px">' +
          (inRoute
            ? '<button class="_lds-route-remove" data-co-id="' + c.id + '" type="button" style="flex:1;padding:6px 10px;background:#fee2e2;color:#b91c1c;border:1px solid #fecaca;border-radius:6px;cursor:pointer;font:inherit;font-size:11.5px;font-weight:700">✕ Fjarlægja af leið</button>'
            : '<button class="_lds-route-add" data-co-id="' + c.id + '" data-lat="' + item.coord.lat + '" data-lng="' + item.coord.lng + '" type="button" style="flex:1;padding:6px 10px;background:#16a34a;color:#fff;border:1px solid #15803d;border-radius:6px;cursor:pointer;font:inherit;font-size:11.5px;font-weight:700">➕ Bæta á leið</button>') +
          '<button class="_lds-open-co" data-co-id="' + c.id + '" type="button" style="padding:6px 10px;background:#fff;color:#0f172a;border:1px solid #cbd5e1;border-radius:6px;cursor:pointer;font:inherit;font-size:11.5px;font-weight:600">🏢 Opna</button>' +
        '</div>' +
        '<button class="_lds-setloc" data-co-id="' + c.id + '" type="button" title="Setja nákvæm hnit (líma úr Google Maps eða draga pinna)" style="width:100%;margin-top:6px;padding:5px 10px;background:#fff;color:#92400e;border:1px solid #fde68a;border-radius:6px;cursor:pointer;font:inherit;font-size:11px;font-weight:600">📍 Laga nákvæma staðsetningu</button>' +
      '</div>'
    );
  }

  function clearMarkers() {
    Object.values(_markers).forEach(m => { try { _map.removeLayer(m); } catch (_) {} });
    _markers = {};
  }

  // ── Due-now / overdue list (below the map) ──────────────────────────────
  // 2026-05-19: driver wanted a tabular view of what needs work this month
  // sitting directly below the map. Map = where, list = who. Always shows
  // overdue first (most urgent), then this-month, regardless of the map
  // filter chip state.
  function renderDueList() {
    const panel = document.getElementById('_lds-due-panel');
    if (!panel) return;

    const route = readRoute();
    const inRoute = new Set(route.map(r => String(r.id)));

    function rowHtml(item) {
      const c = item.co;
      const a = item.ars || {};
      const m = +a.inspect_month || 0;
      const monthLabel = m >= 1 && m <= 12 ? MONTHS_IS[m-1] : '—';
      const isInRoute = inRoute.has(String(c.id));
      const canAddToRoute = !!item.coord && !isInRoute;
      const nUnits = unitCount(c);
      const insYear = yearOf(a);
      const curYear = nowYear();
      const reportDone = +a.report_year === curYear;
      const noteOne = (a.notes ? String(a.notes).split('\n').map(s => s.trim()).filter(Boolean)[0] : '');
      const yrBadge = insYear ? '<span title="Síðast skoðað" style="font-weight:700;color:' + (insYear >= curYear ? '#16a34a' : '#94a3b8') + '">’' + String(insYear).slice(-2) + '</span>' : '';
      return (
        '<div class="_lds-due-row" data-co-id="' + c.id + '" style="display:flex;align-items:flex-start;gap:10px;padding:9px 14px;border-bottom:1px solid #f1f5f9;font-size:12.5px;cursor:pointer;transition:background .1s" onmouseover="this.style.background=\'#f8fafc\'" onmouseout="this.style.background=\'transparent\'">' +
          '<span style="margin-top:1px">' + ((window.Priority && window.Priority.btnHtml(c.id, 18)) || '') + '</span>' +
          '<div style="flex:1;min-width:0">' +
            '<div style="font-weight:600;color:#0f172a;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(c.nafn || '—') + '</div>' +
            '<div style="font-size:11px;color:#64748b;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' +
              (c.heimilisfang ? '📍 ' + esc(c.heimilisfang) : '<span style="color:#dc2626">⚠ Ekkert heimilisfang</span>') +
            '</div>' +
            // meta: tæki-fjöldi · síðast skoðað ár · skýrslu-merki · minnispunktar
            '<div style="display:flex;align-items:center;gap:9px;margin-top:3px;font-size:10.5px;color:#94a3b8;flex-wrap:wrap">' +
              '<span title="Fjöldi tækja">🧯 ' + nUnits + '</span>' +
              (yrBadge || '') +
              '<button class="_lds-report" data-co-id="' + c.id + '" type="button" title="Skýrsla tilbúin í ár? — smelltu til að breyta" style="border:none;background:none;padding:0;cursor:pointer;font:inherit;font-size:10.5px;font-weight:700;color:' + (reportDone ? '#16a34a' : '#cbd5e1') + '">📄 Skýrsla ' + (reportDone ? '✓' : '–') + '</button>' +
              '<button class="_lds-note" data-co-id="' + c.id + '" type="button" title="Minnispunktar / áminningar" style="border:none;background:none;padding:0;cursor:pointer;font:inherit;font-size:11.5px;color:' + (noteOne ? '#f59e0b' : '#cbd5e1') + '">📝</button>' +
            '</div>' +
            (noteOne ? '<div style="font-size:10.5px;color:#b45309;background:#fffbeb;border:1px solid #fde68a;border-radius:5px;padding:2px 6px;margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(noteOne) + '</div>' : '') +
          '</div>' +
          '<div style="flex-shrink:0;margin-top:1px;display:flex;flex-direction:column;align-items:flex-end;gap:3px">' +
            statusPill(item.status) +
            '<div style="font-size:10.5px;color:#94a3b8">' + esc(monthLabel) + '</div>' +
          '</div>' +
          '<div style="display:flex;gap:4px;flex-shrink:0;margin-top:1px">' +
            (canAddToRoute
              ? '<button class="_lds-due-add" data-co-id="' + c.id + '" data-lat="' + item.coord.lat + '" data-lng="' + item.coord.lng + '" type="button" title="Bæta á leið" style="padding:5px 9px;background:#16a34a;color:#fff;border:1px solid #15803d;border-radius:6px;cursor:pointer;font:inherit;font-size:11px;font-weight:700">➕</button>'
              : isInRoute
                ? '<span title="Á leið" style="padding:5px 9px;background:#dcfce7;color:#15803d;border:1px solid #bbf7d0;border-radius:6px;font:inherit;font-size:11px;font-weight:700">✓</span>'
                : '<button class="_lds-due-setloc" data-co-id="' + c.id + '" type="button" title="Setja staðsetningu (t.d. líma hnit úr Google Maps)" style="padding:5px 9px;background:#fef3c7;color:#92400e;border:1px solid #fde68a;border-radius:6px;cursor:pointer;font:inherit;font-size:11px;font-weight:700">📍 Setja</button>') +
            '<button class="_lds-due-open" data-co-id="' + c.id + '" type="button" title="Opna kúnna" style="padding:5px 9px;background:#fff;color:#0f172a;border:1px solid #cbd5e1;border-radius:6px;cursor:pointer;font:inherit;font-size:11px;font-weight:600">🏢</button>' +
          '</div>' +
        '</div>'
      );
    }

    function groupHtml(title, rows, color, bg) {
      if (!rows.length) return '';
      return (
        '<div style="background:' + bg + ';padding:8px 14px;font-size:11px;font-weight:700;color:' + color + ';text-transform:uppercase;letter-spacing:.04em;border-bottom:1px solid #e2e8f0">' +
          esc(title) + ' <span style="opacity:.6;font-weight:600">(' + rows.length + ')</span>' +
        '</div>' +
        rows.map(rowHtml).join('')
      );
    }

    // 2026-06-12 (Todoist): when any filter chip is active (ár / flokkur /
    // mánuðir) the box mirrors that filtered selection — every matching
    // customer with a ➕ Bæta á leið takka — instead of only Útrunnið/Þessi
    // mánuður. No filter → the original due-now/overdue view.
    const hasFilter = _state.year !== 'all' || _state.flokkur !== 'all' || _state.months.length > 0;

    if (hasFilter) {
      const list = applyMonths(applyFlokkur(applyYear(buildAllWithStatus())));
      const ORD = { overdue: 0, duenow: 1, scheduled: 2, in_progress: 3, done: 4, unknown: 5 };
      list.sort((a, b) =>
        ((ORD[a.status.key] != null ? ORD[a.status.key] : 9) - (ORD[b.status.key] != null ? ORD[b.status.key] : 9))
        || ((+a.ars.inspect_month || 0) - (+b.ars.inspect_month || 0))
        || String(a.co.nafn).localeCompare(b.co.nafn, 'is'));
      const lblParts = [];
      if (_state.year !== 'all') lblParts.push(_state.year);
      if (_state.flokkur !== 'all') lblParts.push({ klarad: '✅ Klárað', oklarad: '⏳ Óklárað', aridandi: '🚩 Áríðandi' }[_state.flokkur]);
      if (_state.months.length) lblParts.push(_state.months.slice().sort((a, b) => a - b).map(m => MONTHS_IS_SHORT[m - 1]).join(', '));
      const filterLabel = lblParts.join(' · ') || 'Sía';
      const noCoord = list.filter(x => !x.coord).length;
      panel.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:11px 14px;background:#0f172a;color:#fff">' +
          '<div style="font-weight:700;font-size:13px;display:flex;align-items:center;gap:8px;min-width:0">' +
            '<span style="flex-shrink:0">🔎 Sía</span>' +
            '<span style="font-weight:600;color:#cbd5e1;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(filterLabel) + '</span>' +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:8px;flex-shrink:0">' +
            '<span style="font-size:11px;color:#cbd5e1;font-weight:600;white-space:nowrap">' + list.length + ' staðir' + (noCoord ? ' · ' + noCoord + ' án hnita' : '') + '</span>' +
            /* 07.10.2026 (Agnar: „frekar bara refresh takka"). Punktarnir koma nu sem FASTIR
             * punktar med app_settings og eru EKKI endursottir vid hverja hledslu. Baetist nytt
             * felag eda nytt heimilisfang vid vantar hnitid thar til einhver saekir — thessi
             * takki er su leid, og hann birtist adeins thegar eitthvad vantar i raun. */
            (noCoord
              ? '<button id="_lds-saekja-hnit" type="button" title="Sækja hnit sem aðrar vélar hafa fundið" style="padding:3px 9px;background:#166534;color:#fff;border:1px solid #15803d;border-radius:6px;cursor:pointer;font:inherit;font-size:11px;font-weight:700">↻ Sækja hnit</button>'
              : '') +
            '<button id="_lds-clearfilter" type="button" title="Hreinsa síu" style="padding:3px 9px;background:#1e293b;color:#fff;border:1px solid #334155;border-radius:6px;cursor:pointer;font:inherit;font-size:11px;font-weight:600">✕ Hreinsa</button>' +
          '</div>' +
        '</div>' +
        (list.length
          ? '<div style="max-height:420px;overflow-y:auto">' + list.map(rowHtml).join('') + '</div>'
          : '<div style="padding:18px;text-align:center;color:#94a3b8;font-size:13px">Engir staðir passa við síuna.</div>');
    } else {
      // Default (engin sía): Útrunnið + Þessi mánuður, eins og áður. Tekur líka
      // með kúnna án hnita svo útrunnin vinna feli sig ekki.
      const cos = (window.Companies && Companies.list) || [];
      const arsMap = (window.AppSettings && window.AppSettings.path && window.AppSettings.path('arsskodun_customers')) || {};
      const gc = readGc();
      const allDue = [];
      cos.forEach(c => {
        const ars = arsMap[String(c.id)];
        if (!ars || !ars.equipment) return;
        const status = statusFor(c, ars);
        if (status.key === 'overdue' || status.key === 'duenow') {
          const coord = gc['__co__:' + c.id] || gc[c.heimilisfang] || gc[c.nafn] || null;
          allDue.push({ co: c, ars, status, coord });
        }
      });
      const overdue = allDue.filter(x => x.status.key === 'overdue')
        .sort((a, b) => (+a.ars.inspect_month || 0) - (+b.ars.inspect_month || 0)
                      || String(a.co.nafn).localeCompare(b.co.nafn, 'is'));
      const duenow = allDue.filter(x => x.status.key === 'duenow')
        .sort((a, b) => String(a.co.nafn).localeCompare(b.co.nafn, 'is'));

      if (!overdue.length && !duenow.length) {
        panel.innerHTML =
          '<div style="padding:18px;text-align:center;color:#94a3b8;font-size:13px">' +
            '✅ Allir samningar í lagi þennan mánuðinn.' +
          '</div>';
        return;
      }

      panel.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;padding:11px 14px;background:#0f172a;color:#fff">' +
          '<div style="font-weight:700;font-size:13px">⏰ Eftir að skoða</div>' +
          '<div style="font-size:11px;color:#cbd5e1;font-weight:600">' +
            (overdue.length ? overdue.length + ' útrunnið' : '') +
            (overdue.length && duenow.length ? ' · ' : '') +
            (duenow.length ? duenow.length + ' þessi mánuður' : '') +
          '</div>' +
        '</div>' +
        '<div style="max-height:420px;overflow-y:auto">' +
          groupHtml('Útrunnið', overdue, '#b91c1c', '#fef2f2') +
          groupHtml('Þessi mánuður', duenow, '#92400e', '#fffbeb') +
        '</div>';
    }

    // Wire interactions
    const hnitBtn = document.getElementById('_lds-saekja-hnit');
    if (hnitBtn) hnitBtn.addEventListener('click', async () => {
      hnitBtn.disabled = true; const fyrri = hnitBtn.textContent; hnitBtn.textContent = '⏳ Sæki…';
      let r = null;
      try {
        if (window.GeocodePrewarm && GeocodePrewarm.saekjaPunkta) r = await GeocodePrewarm.saekjaPunkta();
      } catch (_) {}
      hnitBtn.textContent = fyrri; hnitBtn.disabled = false;
      /* 08.10.2026 (yfirferð, tvennt):
       *  · Hér stóð `renderPins() + renderDueList()` — handsmíðað afrit af `Leidsogn.refresh`
       *    MÍNUS `renderAksturRow()`. Það er einmitt röðin sem Agnar horfir á: hún reiknar
       *    „⚠ Án hnita" og hvort Akstur 1/2/3 takkarnir eru óvirkir. Takkinn hefði því sótt
       *    hnitin en Aksturslistinn staðið óbreyttur — nákvæmlega einkennið sem hann átti að
       *    laga. Köllum á eina fallið sem teiknar allt þrennt.
       *  · Og sleppum teikningu þegar EKKERT bættist við (algengasta tilvikið, því föstu
       *    punktarnir koma með app_settings): hún rífur ~750 Leaflet-markera út og byggir þá
       *    aftur, auk þriggja umferða yfir 1.289 fyrirtæki. */
      const baettist = !r || (r.added + r.updated) > 0;
      if (baettist) { try { if (window.Leidsogn && Leidsogn.refresh) Leidsogn.refresh(); } catch (_) {} }
    });
    const clearBtn = document.getElementById('_lds-clearfilter');
    if (clearBtn) clearBtn.addEventListener('click', () => {
      _state.year = 'all'; _state.flokkur = 'all'; _state.months = [];
      saveState();
      renderFilterChips();
      renderMonthRow();
      if (_map) renderPins({ fit: true });
      renderDueList();
    });
    panel.querySelectorAll('._lds-due-row').forEach(row => {
      row.addEventListener('click', e => {
        if (e.target.closest('button')) return;
        const id = +row.dataset.coId;
        if (window.VidskDetail && typeof window.VidskDetail.show === 'function') {
          window.VidskDetail.show(id);
        } else if (window._openCompanySafe) {
          window._openCompanySafe(id);
        }
      });
    });
    panel.querySelectorAll('._lds-due-add').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation();
      const coId = b.dataset.coId;
      const lat = parseFloat(b.dataset.lat);
      const lng = parseFloat(b.dataset.lng);
      const co = (window.Companies && Companies.list || []).find(c => String(c.id) === String(coId));
      if (co) addToRoute(coId, co.nafn, co.heimilisfang || '', lat, lng);
      renderDueList();
    }));
    panel.querySelectorAll('._lds-due-open').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation();
      const id = +b.dataset.coId;
      if (window.VidskDetail && typeof window.VidskDetail.show === 'function') {
        window.VidskDetail.show(id);
      } else if (window._openCompanySafe) {
        window._openCompanySafe(id);
      }
    }));
    panel.querySelectorAll('._lds-due-setloc').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation();
      const id = b.dataset.coId;
      const co = (window.Companies && Companies.list || []).find(c => String(c.id) === String(id));
      if (co && window.ManualGeocode) window.ManualGeocode.open(co, () => { renderPins({ fit: false }); renderDueList(); });
    }));
    // Skýrslu-merki: toggla report_year milli núverandi árs og 0.
    panel.querySelectorAll('._lds-report').forEach(b => b.addEventListener('click', async e => {
      e.stopPropagation();
      const id = b.dataset.coId;
      const cur = arsAll()[String(id)] || {};
      const curYear = nowYear();
      const newVal = (+cur.report_year === curYear) ? 0 : curYear;
      b.style.color = newVal ? '#16a34a' : '#cbd5e1';        // optimistic
      b.textContent = '📄 Skýrsla ' + (newVal ? '✓' : '–');
      await arsSave(id, { report_year: newVal });
      renderDueList();
    }));
    // Minnispunktar: opna nótu-glugga.
    panel.querySelectorAll('._lds-note').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation();
      openNote(b.dataset.coId);
    }));
  }

  function renderPins(opts) {
    if (!_map) return;
    // fit:false skips the auto-zoom — used by live background refreshes so a
    // newly-geocoded pin doesn't yank the viewport while the user is looking.
    const fit = !opts || opts.fit !== false;
    clearMarkers();
    // Ár-chips, flokkur og mánaðar-fjölval vinna saman: ár → flokkur →
    // valdir mánuðir. Tómt val = engin sía.
    const list = applyMonths(applyFlokkur(applyYear(getCustomers())));
    list.forEach(item => {
      const m = L.marker([item.coord.lat, item.coord.lng], { icon: makeIcon(item.status.color) }).addTo(_map);
      m.bindPopup(() => makePopupHtml(item));
      _markers[item.co.id] = m;
    });
    if (fit && list.length > 0) {
      const pts = list.map(x => [x.coord.lat, x.coord.lng]);
      // Fit to the greater-capital cluster (where ~all customers are) and
      // ignore far outliers (Akureyri / Selfoss / Vogar) so the view doesn't
      // zoom all the way out to cover Iceland. maxZoom keeps a lone pin from
      // over-zooming. Falls back to all points if none are in the capital box.
      const RVK = [64.13, -21.90];
      const near = pts.filter(p => Math.abs(p[0] - RVK[0]) < 0.18 && Math.abs(p[1] - RVK[1]) < 0.45);
      const usePts = near.length ? near : pts;
      try { _map.fitBounds(L.latLngBounds(usePts).pad(0.12), { maxZoom: 14 }); } catch (_) {}
    }
    // Update counts in chip row
    updateChipCounts();
  }

  // Public hook so the background geocode pre-warm (patch 156) can drop
  // newly-resolved pins live — without re-fitting the viewport each time.
  window.Leidsogn = {
    refresh: () => {
      try { if (_map) { renderPins({ fit: false }); renderDueList(); } } catch (_) {}
    }
  };

  // Keep priority in sync with Fyrirtæki í Þjónustu: when a mark changes in any
  // view, re-render the due list here so colours stay consistent. (The clicked
  // button itself updates optimistically via patch 175's delegate; this catches
  // changes made in the OTHER view while Leiðsögn is open.)
  document.addEventListener('priority-changed', () => {
    try { renderDueList(); } catch (_) {}
  });

  function updateChipCounts() {
    // 2026-05-26: chip counts should reflect ALL eligible customers, including
    // those without geocodes (otherwise the Leiðsögn count silently understates
    // workload — Aggi noticed Leiðsögn said 48 but Fyrirtæki í þjónustu said
    // 113 for the same filter). Map pins still only show geocoded ones, but
    // the chip-count header should match what's "real".
    const cos = (window.Companies && Companies.list) || [];
    const arsMap = (window.AppSettings && window.AppSettings.path && window.AppSettings.path('arsskodun_customers')) || {};
    const bruMap = (window.AppSettings && window.AppSettings.path && window.AppSettings.path('brunakerfi_customers')) || {};
    const cnt = { all: 0 }; flogurAr().forEach(y => { cnt[y] = 0; });
    const cnt2 = { klarad: 0, oklarad: 0, aridandi: 0 };
    cos.forEach(c => {
      const ars = arsMap[String(c.id)];
      const bru = bruMap[String(c.id)];
      const hasContract = !!bru || (!afskrad(c, ars) && ((ars && ars.equipment) ||
        (window.InServiceClients && window.InServiceClients.hasCo(c))));
      if (!hasContract) return;
      cnt.all++;
      const y = yearOf(ars);
      if (cnt[y] != null) cnt[y]++;
      const status = statusFor(c, ars);
      if (status.key === 'done') cnt2.klarad++; else cnt2.oklarad++;
      if (+((ars || {}).priority) > 0) cnt2.aridandi++;
    });
    Object.keys(cnt).forEach(k => {
      const el = document.querySelector('._lds-chip[data-year="' + k + '"] ._lds-count');
      if (el) el.textContent = cnt[k];
    });
    Object.keys(cnt2).forEach(k => {
      const el = document.querySelector('._lds-chip[data-flokk="' + k + '"] ._lds-count');
      if (el) el.textContent = cnt2[k];
    });
  }

  // ── Route panel ─────────────────────────────────────────────────────────
  function addToRoute(coId, name, addr, lat, lng) {
    const r = readRoute();
    if (r.find(x => String(x.id) === String(coId))) return;
    r.push({ id: coId, name, addr, lat, lng });
    saveRoute(r);
    renderRoutePanel();
    renderDueList();
    // Re-render pin's popup
    const m = _markers[coId];
    if (m) m.closePopup();
  }
  function removeFromRoute(coId) {
    const r = readRoute().filter(x => String(x.id) !== String(coId));
    saveRoute(r);
    renderRoutePanel();
    renderDueList();
    const m = _markers[coId];
    if (m) m.closePopup();
  }
  function moveRouteStop(coId, dir) {
    const r = readRoute();
    const i = r.findIndex(x => String(x.id) === String(coId));
    if (i < 0) return;
    const j = i + (dir === 'up' ? -1 : 1);
    if (j < 0 || j >= r.length) return;
    [r[i], r[j]] = [r[j], r[i]];
    saveRoute(r);
    renderRoutePanel();
  }
  function clearRoute() {
    saveRoute([]);
    renderRoutePanel();
  }
  // ── City pick + bulk route builder (2026-05-26) ─────────────────────────
  // Postcode → coarse region. Designed so most stops land in known capital-area
  // buckets; rare regions (Vestmannaeyjar, Akureyri, etc.) fall in 'Annað'.
  function regionFor(addr) {
    const s = String(addr || '');
    const m = s.match(/\b(\d{3})\b/);
    if (!m) return 'Annað';
    const p = +m[1];
    if (p >= 101 && p <= 132) return 'Reykjavík';
    if (p >= 200 && p <= 203) return 'Kópavogur';
    if (p >= 210 && p <= 212) return 'Garðabær';
    if (p >= 220 && p <= 225) return 'Hafnarfjörður';
    if (p === 270 || p === 271) return 'Mosfellsbær';
    if (p >= 800 && p <= 802) return 'Selfoss';
    if (p === 810) return 'Hveragerði';
    if (p === 816) return 'Þorlákshöfn';
    if (p === 311) return 'Borgarnes';
    if (p === 190) return 'Vogar';
    if (p === 820) return 'Eyrarbakki';
    return 'Annað';
  }

  // Nearest-neighbor TSP heuristic — start from first stop, repeatedly pick
  // the closest unvisited stop. Good enough for ≤30 stops; <5% worse than
  // optimal in practice for clustered city routes.
  function tspNearestNeighbor(stops) {
    if (stops.length <= 2) return stops.slice();
    const remaining = stops.slice();
    const route = [remaining.shift()];
    while (remaining.length) {
      const cur = route[route.length - 1];
      let bestI = 0, bestD = Infinity;
      for (let i = 0; i < remaining.length; i++) {
        const dx = remaining[i].lat - cur.lat;
        const dy = remaining[i].lng - cur.lng;
        const d2 = dx*dx + dy*dy;
        if (d2 < bestD) { bestD = d2; bestI = i; }
      }
      route.push(remaining.splice(bestI, 1)[0]);
    }
    return route;
  }

  // Filter a customer list down to the chosen inspection months (fjölval —
  // empty selection = all months).
  function applyMonths(list) {
    if (!_state.months.length) return list;
    return list.filter(x => _state.months.includes(+((x.ars || {}).inspect_month) || 0));
  }

  // MÁNUÐUR chip row — same look as Fyrirtæki í Þjónustu. Clicking a month
  // filters the map + due-list to that inspection month.
  function renderMonthRow() {
    const row = document.getElementById('_lds-month-row');
    if (!row) return;
    uppfaeraSiurTexta();
    const cos = (window.Companies && Companies.list) || [];
    const arsMap = (window.AppSettings && window.AppSettings.path && window.AppSettings.path('arsskodun_customers')) || {};
    // 2026-07-09 (audit): SAMA í-þjónustu regla og patch 153 — er_i_thjonustu
    // dálkurinn er source-of-truth; áður sáust áskrifendur án tækja-blobs ekki
    // í mánaðar-teljurunum þó þeir birtust á Fyrirtæki í þjónustu.
    const bruMap = (window.AppSettings && window.AppSettings.path && window.AppSettings.path('brunakerfi_customers')) || {};
    const inService = c => {
      if (c.er_i_thjonustu === true) return true;
      const ars = arsMap[String(c.id)];
      if (bruMap[String(c.id)]) return true;
      if (afskrad(c, ars)) return false;
      if (ars && (ars.subscribed === true || ars.equipment)) return true;
      return !!(window.InServiceClients && window.InServiceClients.hasCo(c));
    };
    const counts = {};
    cos.forEach(c => {
      if (!inService(c)) return;
      const m = +((arsMap[String(c.id)] || {}).inspect_month) || 0;
      if (m >= 1 && m <= 12) counts[m] = (counts[m] || 0) + 1;
    });
    // 2026-06-12: fjölval — smellur togglar mánuðinn án þess að afvelja hina;
    // „Allir" hreinsar valið. ✓ sýnir valda mánuði.
    // 2026-07-20 (#0592087b): hækka birtuskil — tómir (0 fyrirtæki) mánaðar-
    // chippar voru #cbd5e1 texti á hvítu (grár-á-gráu, ólæsilegt). Nú #64748b
    // texti + #cbd5e1 rammi svo þeir séu læsilegir en samt greinilega deyfðir.
    function moBtn(mn, label, cnt) {
      const sel = mn === 0 ? _state.months.length === 0 : _state.months.includes(mn);
      const has = cnt == null || cnt > 0;
      return '<button data-month="' + mn + '" class="_lds-mo" type="button" style="padding:5px 10px;border:1px solid ' +
        (sel ? '#0f172a' : (has ? '#94a3b8' : '#cbd5e1')) + ';background:' + (sel ? '#0f172a' : '#fff') +
        ';color:' + (sel ? '#fff' : (has ? '#0f172a' : '#64748b')) + ';border-radius:99px;cursor:pointer;font:inherit;font-size:11px;font-weight:600">' +
        (sel && mn !== 0 ? '✓ ' : '') + esc(label) + (cnt ? ' <span style="opacity:.75;font-weight:600">' + cnt + '</span>' : '') + '</button>';
    }
    row.innerHTML =
      '<span style="font-size:10.5px;font-weight:800;color:#475569;text-transform:uppercase;padding-right:3px">Mánuður:</span>' +
      moBtn(0, 'Allir', null) +
      MONTHS_IS_SHORT.map((m, i) => moBtn(i + 1, m, counts[i + 1] || 0)).join('');
    row.querySelectorAll('._lds-mo').forEach(b => b.addEventListener('click', () => {
      const mn = +b.dataset.month || 0;
      if (mn === 0) {
        _state.months = [];
      } else if (_state.months.includes(mn)) {
        _state.months = _state.months.filter(x => x !== mn);
      } else {
        _state.months.push(mn);
        _state.months.sort((a, b) => a - b);
      }
      saveState();
      renderMonthRow();
      if (_map) renderPins({ fit: true });
      renderDueList();
    }));
  }

  function renderCityRow() {
    const row = document.getElementById('_lds-city-row');
    if (!row) return;
    const cos = (window.Companies && Companies.list) || [];
    const arsMap = (window.AppSettings && window.AppSettings.path && window.AppSettings.path('arsskodun_customers')) || {};
    const gc = readGc();
    // Build region → [stops] for customers that are on dagskrá (overdue/duenow)
    // AND have coords. Drives the "Aka núna" experience.
    const byRegion = {};
    cos.forEach(c => {
      const ars = arsMap[String(c.id)];
      if (!ars || !ars.equipment) return;
      const status = statusFor(c, ars);
      if (status.key !== 'overdue' && status.key !== 'duenow') return;
      const coord = gc['__co__:' + c.id] || gc[c.heimilisfang] || gc[c.nafn];
      if (!coord) return;
      const reg = regionFor(c.heimilisfang);
      (byRegion[reg] = byRegion[reg] || []).push({
        id: c.id, name: c.nafn, addr: c.heimilisfang || '',
        lat: coord.lat, lng: coord.lng
      });
    });
    const regions = Object.keys(byRegion).sort((a, b) => byRegion[b].length - byRegion[a].length);
    if (!regions.length) {
      row.innerHTML = '<div style="font-size:12px;color:#94a3b8">Engir staðir á dagskrá þessa stundina</div>';
      return;
    }
    row.innerHTML =
      '<div style="font-size:12px;font-weight:600;color:#475569;margin-right:4px">🚙 Aka í borg →</div>' +
      regions.map(r =>
        '<button class="_lds-city-go" data-region="' + esc(r) + '" type="button" style="' +
          'padding:6px 11px;border:1px solid #cbd5e1;background:#fff;color:#0f172a;border-radius:99px;' +
          'cursor:pointer;font:inherit;font-size:12px;font-weight:600;' +
          'display:inline-flex;align-items:center;gap:5px">' +
          esc(r) + ' <span style="background:#0f172a;color:#fff;border-radius:99px;font-size:10px;padding:1px 6px">' + byRegion[r].length + '</span>' +
        '</button>'
      ).join('');
    row.querySelectorAll('._lds-city-go').forEach(b => b.addEventListener('click', () => {
      const reg = b.dataset.region;
      const stops = byRegion[reg];
      if (!stops || !stops.length) return;
      // Confirm if large
      if (stops.length > 5 && !confirm('Setja ' + stops.length + ' stoppistöðvar á leið og opna leiðsögn?')) return;
      // TSP order
      const ordered = tspNearestNeighbor(stops);
      // Replace existing route
      saveRoute(ordered.map(s => ({ id: s.id, name: s.name, addr: s.addr, lat: s.lat, lng: s.lng })));
      renderRoutePanel();
      renderDueList();
      launchNav();
    }));
  }

  // ── Aksturslistar (2026-09-12, Verkefnalisti 5e8af41e) ─────────────────
  // Listinn er arsskodun_customers[id].akstur (1–3), settur með 🚗-flögunni í
  // Ársskoðun (267) og lesinn líka af Bílstjóra (219). Einn smellur fyllir
  // leiðina með stöðum listans, raðað eftir nálægð. Staður á lista er tekinn
  // með þótt tækjaskrá vanti — hann var settur þar handvirkt. „Sleppa skoðuðum"
  // fylgir Bílstjóra (219): bæði „Í lagi <ár>" og „Tekið út — skjöl eftir"
  // teljast afgreidd heimsókn. Staðir án hnita eru nefndir með 📍 Setja.
  // „Sleppa skoðuðum í ár": Vidmot 'leidsogn.akOpin' (false = taka skoðaða með) — gamli 'leidsogn_ak_opin' aðeins upphafsgildi.
  const VM_AK_OPIN = 'leidsogn.akOpin';
  function lesaAkOpin() {
    vmFlytja(VM_AK_OPIN, 'leidsogn_ak_opin', v => !(v === 0 || v === '0' || v === false));
    return vmLesa(VM_AK_OPIN, true) !== false;
  }
  function aksturAf(c, ars) {
    let v = +((ars || {}).akstur) || 0;
    try { if (window.ArsAkstur && ArsAkstur.of) v = +ArsAkstur.of(c.id) || 0; } catch (_) {}
    return (v >= 1 && v <= 3) ? v : 0;
  }
  function aksturStops(n, sleppaSkodudum) {
    const cos = (window.Companies && Companies.list) || [];
    const arsMap = (window.AppSettings && window.AppSettings.path && window.AppSettings.path('arsskodun_customers')) || {};
    const bruMap = (window.AppSettings && window.AppSettings.path && window.AppSettings.path('brunakerfi_customers')) || {};
    const gc = readGc();
    const stops = [], anHnita = [];
    let skodadir = 0;
    cos.forEach(c => {
      const ars = arsMap[String(c.id)] || {};
      if (aksturAf(c, ars) !== n) return;
      if (afskrad(c, ars) && !bruMap[String(c.id)]) return;   // sama regla og hjá Bílstjóra (219): afskráð félag án brunakerfis fer ekki á leið
      const k = statusFor(c, ars).key;
      if (sleppaSkodudum && (k === 'done' || k === 'in_progress')) { skodadir++; return; }
      const p = lookupCoord(gc, c);
      if (p) stops.push({ id: c.id, name: c.nafn, addr: c.heimilisfang || '', lat: p.lat, lng: p.lng });
      else anHnita.push(c);
    });
    return { stops: tspNearestNeighbor(stops), anHnita, skodadir };
  }
  function renderAksturRow() {
    const row = document.getElementById('_lds-akstur-row');
    if (!row) return;
    let sleppa = true;
    try { sleppa = lesaAkOpin(); } catch (_) {}
    const listar = [1, 2, 3].map(n => aksturStops(n, sleppa));
    const anHnita = [];
    listar.forEach((x, i) => x.anHnita.forEach(c => anHnita.push({ c, n: i + 1 })));
    const skodadir = listar.reduce((s, x) => s + x.skodadir, 0);
    _anHnita = anHnita.length;
    uppfaeraSiurTexta();
    const takki = (x, i) => {
      const virkur = x.stops.length > 0;
      return '<button class="_lds-ak-go" data-ak="' + i + '" type="button"' + (virkur ? '' : ' disabled') +
        ' title="' + (virkur ? 'Setja ' + x.stops.length + ' stopp á leið, raðað eftir nálægð' : 'Enginn staður með hnit á þessum lista') + '" style="' +
        'padding:6px 11px;border:1px solid ' + (virkur ? '#0ea5e9' : '#cbd5e1') + ';background:' + (virkur ? '#f0f9ff' : '#fff') +
        ';color:' + (virkur ? '#0c4a6e' : '#94a3b8') + ';border-radius:99px;cursor:' + (virkur ? 'pointer' : 'default') +
        ';font:inherit;font-size:12px;font-weight:600;display:inline-flex;align-items:center;gap:5px">' +
        '🚗 Akstur ' + (i + 1) + ' <span style="background:' + (virkur ? '#0c4a6e' : '#94a3b8') + ';color:#fff;border-radius:99px;font-size:10px;padding:1px 6px">' +
        (x.stops.length + x.anHnita.length) + '</span></button>';
    };
    row.innerHTML =
      '<div style="font-size:12px;font-weight:600;color:#475569;margin-right:4px">🗂 Aksturslisti →</div>' +
      listar.map(takki).join('') +
      '<label style="display:inline-flex;align-items:center;gap:5px;font-size:11.5px;color:#475569;margin-left:6px;cursor:pointer" title="„Í lagi" og „Tekið út — skjöl eftir" teljast skoðaðir í ár">' +
        '<input type="checkbox" class="_lds-ak-opin"' + (sleppa ? ' checked' : '') + '> Sleppa skoðuðum í ár' +
        (sleppa && skodadir ? ' <span style="color:#94a3b8">(' + skodadir + ' sleppt)</span>' : '') +
      '</label>' +
      (anHnita.length
        ? '<div style="flex-basis:100%;font-size:11.5px;color:#92400e;display:flex;gap:8px;flex-wrap:wrap;align-items:center">⚠ Án hnita, fara ekki á leið: ' +
            anHnita.map(({ c, n }) => '<span style="display:inline-flex;align-items:center;gap:4px">' + esc(c.nafn || '—') + ' (🚗' + n + ')' +
              '<button class="_lds-setloc" data-co-id="' + c.id + '" type="button" style="padding:1px 7px;border:1px solid #fcd34d;background:#fffbeb;color:#92400e;border-radius:6px;cursor:pointer;font:inherit;font-size:11px;font-weight:600">📍 Setja</button></span>').join('') +
          '</div>'
        : '');
    row.querySelector('._lds-ak-opin').addEventListener('change', e => {
      vmSetja(VM_AK_OPIN, !!e.target.checked);   // raunverulegt hak
      renderAksturRow();
    });
    row.querySelectorAll('._lds-ak-go').forEach(b => b.addEventListener('click', () => {
      const i = +b.dataset.ak, x = listar[i];
      if (!x || !x.stops.length) return;
      const nuverandi = readRoute();
      if (nuverandi.length && !confirm('Skipta núverandi leið (' + nuverandi.length + ' stopp) út fyrir Akstur ' + (i + 1) + ' (' + x.stops.length + ' stopp)?')) return;
      saveRoute(x.stops);
      renderRoutePanel();
      renderDueList();
      if (_map && window.L) { try { _map.fitBounds(L.latLngBounds(x.stops.map(s => [s.lat, s.lng])).pad(0.15), { maxZoom: 14 }); } catch (_) {} }
      const panel = document.getElementById('_lds-route-panel');
      if (panel) { try { panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (_) {} }
    }));
  }

  // Google Maps-slóð tekur mest 9 millistopp + áfangastað (3 í símavafra án Maps-appsins).
  // Lengri leið skiptist í leggi; hver leggur byrjar þar sem bílstjórinn er staddur.
  const LEGGUR = 10;
  function launchNav(leggur) {
    const allt = readRoute();
    if (!allt.length) return;
    const li = Math.max(0, Math.floor(+leggur) || 0);
    const r = allt.slice(li * LEGGUR, (li + 1) * LEGGUR);
    if (!r.length) return;
    let url;
    if (r.length === 1) {
      url = 'https://www.google.com/maps/dir/?api=1&destination=' + r[0].lat + ',' + r[0].lng + '&travelmode=driving';
    } else {
      const dest = r[r.length - 1];
      const waypoints = r.slice(0, -1).map(s => s.lat + ',' + s.lng).join('|');
      url = 'https://www.google.com/maps/dir/?api=1&destination=' + dest.lat + ',' + dest.lng +
            '&waypoints=' + encodeURIComponent(waypoints) + '&travelmode=driving';
    }
    window.open(url, '_blank');
  }

  function renderRoutePanel() {
    const panel = document.getElementById('_lds-route-panel');
    if (!panel) return;
    const r = readRoute();
    if (!r.length) {
      panel.innerHTML =
        '<div style="padding:12px;text-align:center;color:#94a3b8;font-size:12.5px">' +
          'Smelltu á pinn og bætt við leið til að byrja.' +
        '</div>';
      return;
    }
    panel.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 14px;border-bottom:1px solid #e2e8f0;background:#f8fafc">' +
        '<div style="font-weight:700;color:#0f172a;font-size:13px">📋 Áætlaðar heimsóknir <span style="color:#94a3b8;font-weight:500">(' + r.length + ')</span></div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">' +
          '<button id="_lds-clear" type="button" style="padding:5px 10px;background:#fff;color:#dc2626;border:1px solid #fecaca;border-radius:6px;cursor:pointer;font:inherit;font-size:11px;font-weight:600">🗑 Hreinsa</button>' +
          (r.length <= LEGGUR
            ? '<button id="_lds-drive" type="button" style="padding:5px 14px;background:#16a34a;color:#fff;border:1px solid #15803d;border-radius:6px;cursor:pointer;font:inherit;font-size:12px;font-weight:700">🚗 Keyra núna</button>'
            : Array.from({ length: Math.ceil(r.length / LEGGUR) }, (_, li) =>
                '<button class="_lds-drive-leg" data-leg="' + li + '" type="button" title="Google Maps tekur ' + LEGGUR + ' stopp í einu" style="padding:5px 12px;background:#16a34a;color:#fff;border:1px solid #15803d;border-radius:6px;cursor:pointer;font:inherit;font-size:12px;font-weight:700">🚗 Leggur ' + (li + 1) + ' · ' + (li * LEGGUR + 1) + '–' + Math.min(r.length, (li + 1) * LEGGUR) + '</button>'
              ).join('')) +
        '</div>' +
      '</div>' +
      '<div style="max-height:' + (r.length > LEGGUR ? 320 : 200) + 'px;overflow-y:auto">' +
        r.map((s, i) => (
          (r.length > LEGGUR && i % LEGGUR === 0
            ? '<div style="padding:5px 14px;background:#f0fdf4;border-bottom:1px solid #dcfce7;font-size:10.5px;font-weight:800;color:#15803d;text-transform:uppercase;letter-spacing:.04em">Leggur ' + (i / LEGGUR + 1) + '</div>'
            : '') +
          '<div style="display:flex;align-items:center;gap:8px;padding:8px 14px;border-bottom:1px solid #f1f5f9;font-size:12.5px">' +
            '<span style="background:#0f172a;color:#fff;width:22px;height:22px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-weight:700;font-size:11px;flex-shrink:0">' + (i+1) + '</span>' +
            '<div style="flex:1;min-width:0">' +
              '<div style="font-weight:600;color:#0f172a;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(s.name) + '</div>' +
              '<div style="font-size:10.5px;color:#94a3b8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(s.addr || '') + '</div>' +
            '</div>' +
            '<div style="display:flex;gap:3px;flex-shrink:0">' +
              (i > 0 ? '<button class="_lds-move" data-co-id="' + s.id + '" data-dir="up" type="button" title="Færa upp" style="padding:2px 6px;background:#fff;border:1px solid #cbd5e1;border-radius:4px;cursor:pointer;font:inherit;font-size:11px">↑</button>' : '<span style="width:24px"></span>') +
              (i < r.length-1 ? '<button class="_lds-move" data-co-id="' + s.id + '" data-dir="down" type="button" title="Færa niður" style="padding:2px 6px;background:#fff;border:1px solid #cbd5e1;border-radius:4px;cursor:pointer;font:inherit;font-size:11px">↓</button>' : '<span style="width:24px"></span>') +
              '<button class="_lds-rm" data-co-id="' + s.id + '" type="button" title="Fjarlægja" style="padding:2px 6px;background:#fff;color:#dc2626;border:1px solid #fecaca;border-radius:4px;cursor:pointer;font:inherit;font-size:11px;font-weight:700">✕</button>' +
            '</div>' +
          '</div>'
        )).join('') +
      '</div>';

    panel.querySelector('#_lds-drive')?.addEventListener('click', () => launchNav(0));
    panel.querySelectorAll('._lds-drive-leg').forEach(b => b.addEventListener('click', () => launchNav(+b.dataset.leg)));
    panel.querySelector('#_lds-clear')?.addEventListener('click', () => { if (confirm('Hreinsa alla leið?')) clearRoute(); });
    panel.querySelectorAll('._lds-move').forEach(b => b.addEventListener('click', () => moveRouteStop(b.dataset.coId, b.dataset.dir)));
    panel.querySelectorAll('._lds-rm').forEach(b => b.addEventListener('click', () => removeFromRoute(b.dataset.coId)));
  }

  // ── Popup click delegate (route add/remove + open detail) ───────────────
  function hookPopupDelegate() {
    if (hookPopupDelegate._done) return;
    hookPopupDelegate._done = true;
    document.addEventListener('click', e => {
      const addBtn = e.target.closest && e.target.closest('._lds-route-add');
      if (addBtn) {
        e.preventDefault(); e.stopPropagation();
        const coId = addBtn.dataset.coId;
        const lat = parseFloat(addBtn.dataset.lat);
        const lng = parseFloat(addBtn.dataset.lng);
        const co = (window.Companies && Companies.list || []).find(c => String(c.id) === String(coId));
        if (co) addToRoute(coId, co.nafn, co.heimilisfang || '', lat, lng);
        return;
      }
      const rmBtn = e.target.closest && e.target.closest('._lds-route-remove');
      if (rmBtn) {
        e.preventDefault(); e.stopPropagation();
        removeFromRoute(rmBtn.dataset.coId);
        return;
      }
      const setBtn = e.target.closest && e.target.closest('._lds-setloc');
      if (setBtn) {
        e.preventDefault(); e.stopPropagation();
        const co = (window.Companies && Companies.list || []).find(c => String(c.id) === String(setBtn.dataset.coId));
        if (co && window.ManualGeocode) window.ManualGeocode.open(co, () => { try { renderPins({ fit: false }); renderDueList(); renderAksturRow(); } catch (_) {} });
        return;
      }
      const openBtn = e.target.closest && e.target.closest('._lds-open-co');
      if (openBtn) {
        e.preventDefault(); e.stopPropagation();
        const id = +openBtn.dataset.coId;
        if (window.VidskDetail && typeof window.VidskDetail.show === 'function') {
          window.VidskDetail.show(id);
        } else if (window._openCompanySafe) {
          window._openCompanySafe(id);
        }
      }
    });
  }

  // ── Sidebar ─────────────────────────────────────────────────────────────
  function injectSidebar() {
    const nav = document.querySelector('nav.view-nav, .view-nav');
    if (!nav) { setTimeout(injectSidebar, 500); return; }
    if (nav.querySelector('[data-view="' + NAV_KEY + '"]')) return;
    const allBtns = Array.from(nav.querySelectorAll('.vnav-btn'));
    // Insert near "Þjónustutæki" (field) if found, else near top
    const fieldBtn = allBtns.find(b => b.getAttribute('data-view') === 'field');
    const sampleClass = (fieldBtn && fieldBtn.className) || 'vnav-btn';
    const btn = document.createElement('button');
    btn.className = sampleClass;
    btn.setAttribute('data-view', NAV_KEY);
    btn.innerHTML = '<span style="display:inline-flex;align-items:center;gap:8px">' +
                    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18">' +
                      '<polygon points="3 11 22 2 13 21 11 13 3 11"/>' +
                    '</svg>' +
                    '<span>Leiðsögn</span></span>';
    btn.addEventListener('click', e => {
      e.preventDefault(); e.stopPropagation();
      if (window.App && App.switchView) App.switchView(NAV_KEY);
      else show();
    });
    if (fieldBtn && fieldBtn.parentNode) {
      fieldBtn.parentNode.insertBefore(btn, fieldBtn);
    } else {
      nav.insertBefore(btn, nav.firstChild);
    }
  }

  // ── View container ──────────────────────────────────────────────────────
  function ensureView() {
    if (document.getElementById(VIEW_ID)) return;
    const sample = document.getElementById('view-arsskodun') ||
                   document.getElementById('view-field') ||
                   document.getElementById('view-counter');
    if (!sample || !sample.parentElement) return;
    const v = document.createElement('div');
    v.id = VIEW_ID;
    v.className = sample.className.replace(/\bactive\b/g, '').trim();
    v.innerHTML = '<main id="_lds-main" class="main-panel"></main>';
    sample.parentElement.appendChild(v);
  }

  // ── Hook App.switchView ────────────────────────────────────────────────
  function patchSwitchView() {
    if (!window.App || window.App._leidsognPatched) return;
    const orig = window.App.switchView;
    window.App.switchView = function (view) {
      if (view === NAV_KEY) {
        ensureView();
        document.querySelectorAll('[id^="view-"]').forEach(v => {
          v.style.display = 'none'; v.classList.remove('active');
        });
        const v = document.getElementById(VIEW_ID);
        if (v) { v.style.display = 'block'; v.classList.add('active'); }
        document.querySelectorAll('.vnav-btn').forEach(b => {
          b.classList.toggle('active', b.getAttribute('data-view') === NAV_KEY);
        });
        try { localStorage.setItem('lastView', NAV_KEY); } catch (_) {}
        show();
        return;
      }
      if (orig) return orig.apply(this, arguments);
    };
    window.App._leidsognPatched = true;
  }

  // ── Show ────────────────────────────────────────────────────────────────
  // 24.12.2026: á síma falla síuraðirnar fjórar undir eina línu, „Síur · <það sem er valið>" (587), svo kortið og listinn
  // sjáist á fyrsta skjá; kortið byrjaði 957 px neðar en efsta brún. Valið og „án hnita" standa í línunni og felast því aldrei.
  let _anHnita = 0;
  function siurTexti() {
    const h = [_state.year === 'all' ? '' : _state.year,
      { klarad: 'Klárað', oklarad: 'Óklárað', aridandi: 'Áríðandi' }[_state.flokkur] || '',
      _state.months.slice().sort((a, b) => a - b).map(m => MONTHS_IS_SHORT[m - 1]).join(', ')].filter(Boolean);
    return (h.length ? h.join(' · ') : 'Allt') + (_anHnita ? ' · ' + _anHnita + ' án hnita' : '');
  }
  function uppfaeraSiurTexta() {
    const e = document.querySelector('#_lds-main .fl-takki .fl-u');
    if (e && e.textContent !== siurTexti()) e.textContent = siurTexti();
  }
  function simaStill() {
    if (document.getElementById('_s161-simi')) return;
    const st = document.createElement('style');
    st.id = '_s161-simi';
    st.textContent = '@media (max-width:760px){#view-leidsogn .lds-rammi{padding:10px 4px 32px!important}#view-leidsogn .lds-haus{margin-bottom:10px!important}' +
      '#view-leidsogn .lds-rammi .fl-takki:not(#_l1):not(#_l2):not(#_l3):not(#_l4):not(#_l5):not(#_l6):not(#_l7){display:flex!important;width:100%!important;margin:0 0 10px!important}' +
      '#view-leidsogn #_lds-mapcanvas:not(#_l1){height:380px!important;min-height:380px!important}}';
    document.head.appendChild(st);
  }
  async function show() {
    ensureView();
    simaStill();
    const main = document.getElementById('_lds-main');
    if (!main) { setTimeout(show, 200); return; }
    lesaVal();   // ár/mánuðir/flokkur frá annarri vél taka gildi við opnun (Vidmot)
    if (!main.querySelector('#_lds-mapcanvas')) {
      main.innerHTML =
        '<div class="lds-rammi"' + (window.SimiFleira ? ' ' + SimiFleira.rot('leidsogn') : '') + ' style="max-width:1200px;margin:0 auto;padding:18px 20px 40px">' +
          '<div class="lds-haus" style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:14px;gap:16px;flex-wrap:wrap">' +
            '<div>' +
              '<h1 style="margin:0 0 4px 0;font-size:23px;font-weight:800;color:#0f172a;display:flex;align-items:center;gap:9px">' +
                '<span>🗺️</span><span>Leiðsögn</span>' +
              '</h1>' +
              '<div style="font-size:12.5px;color:#64748b">Smelltu á pinn → bætt á leið → keyra. Engin önnur trufla.</div>' +
            '</div>' +
          '</div>' +
          (window.SimiFleira ? SimiFleira.takki('leidsogn', 'Síur', siurTexti()) : '') +
          // Filter chips (ár + flokkur) — populated/restyled by renderFilterChips()
          // on every show() so the selected chip lights up when clicked.
          '<div id="_lds-chip-row" class="fl-falid" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;align-items:center"></div>' +
          // Month-chip row (same format as Fyrirtæki í Þjónustu) — filters the
          // map by inspection month. Populated by renderMonthRow().
          '<div id="_lds-month-row" class="fl-falid" style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:12px;align-items:center"></div>' +
          // 2026-05-26: city-pick row — Aggi can fill the route with all
          // overdue customers in a single city, sorted nearest-neighbor.
          '<div id="_lds-city-row" class="fl-falid" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;align-items:center"></div>' +
          // 2026-09-12 (Verkefnalisti 5e8af41e): aksturslistar 1–3 úr Ársskoðun (267) → leiðin í einum smelli.
          '<div id="_lds-akstur-row" class="fl-falid" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;align-items:center"></div>' +
          '<div id="_lds-mapcanvas" style="width:100%;height:480px;background:#f1f5f9;border-radius:12px;border:1px solid #e2e8f0;overflow:hidden"></div>' +
          '<div id="_lds-due-panel" style="margin-top:12px;background:#fff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden"></div>' +
          '<div id="_lds-route-panel" style="margin-top:12px;background:#fff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden"></div>' +
        '</div>';
    }
    if (window.SimiFleira) SimiFleira.stilla('leidsogn');
    renderFilterChips();
    // 26.09.2026 (hopp-yfirferð): síuraðirnar biðu eftir Leaflet (+100 ms) og ýttu kortinu 131 px
    // niður þegar þær birtust. Þær þurfa ekki kortið — teiknaðar strax, í sömu teikningu og ramminn.
    try { renderMonthRow(); renderCityRow(); renderAksturRow(); } catch (e) { console.warn('[161] raðir', e); }
    // Build the Leaflet map (lazy)
    const canvas = document.getElementById('_lds-mapcanvas');
    if (canvas && !_map) {
      await ensureLeaflet();
      _map = L.map(canvas).setView([64.1355, -21.8954], 11);
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
        attribution: 'Flísar © Esri, HERE, Garmin, © OpenStreetMap contributors',
        maxZoom: 19
      }).addTo(_map);
    } else if (_map && !document.body.contains(_map.getContainer())) {
      // Stale map from a previous render (view re-mounted)
      try { _map.remove(); } catch (_) {}
      _map = null;
      _markers = {};
      await ensureLeaflet();
      _map = L.map(canvas).setView([64.1355, -21.8954], 11);
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
        attribution: 'Flísar © Esri, HERE, Garmin, © OpenStreetMap contributors',
        maxZoom: 19
      }).addTo(_map);
    }
    setTimeout(() => {
      try { _map && _map.invalidateSize(); } catch (_) {}
      renderFilterChips();
      renderPins();
      renderDueList();
      renderRoutePanel();
      renderCityRow();
      renderAksturRow();
      renderMonthRow();
    }, 100);
    hookPopupDelegate();
    // Aksturslistarnir (267) vistast í AppSettings — breyting í Ársskoðun eða á annarri vél telur upp á nýtt.
    if (!show._akAskrift && window.AppSettings && AppSettings.onChange) {
      show._akAskrift = true;
      AppSettings.onChange(() => { try { renderAksturRow(); } catch (_) {} });
    }
  }

  // ── Filter chip bar (ár + flokkur) — re-rendered each show() so the
  //    selected chip lights up immediately when clicked (Todoist fix). ──────
  function renderFilterChips() {
    const row = document.getElementById('_lds-chip-row');
    if (!row) return;
    const LITIR = ['#1a7f4b', '#b45309', '#dc2626'];   // líðandi ár grænt, í fyrra gult, eldra rautt
    const yearChips = [['all', 'Allt', '#0f172a']].concat(flogurAr().map(y => [y, y, LITIR[Ar.nu() - y] || '#dc2626'])).map(([k, lbl, color]) => {
      const sel = _state.year === k;
      return '<button data-year="' + k + '" class="_lds-chip" type="button" style="padding:6px 11px;border:1px solid ' + (sel?'#0f172a':'#cbd5e1') + ';background:' + (sel?'#0f172a':'#fff') + ';color:' + (sel?'#fff':'#475569') + ';border-radius:99px;cursor:pointer;font:inherit;font-size:12px;font-weight:600;display:flex;align-items:center;gap:6px"><span style="width:10px;height:10px;border-radius:50%;background:' + color + ';display:inline-block"></span>' + esc(lbl) + ' <span class="_lds-count" style="opacity:.7;font-weight:500">·</span></button>';
    }).join('');
    const flokkChips = [
      ['klarad',   '✅ Klárað'],
      ['oklarad',  '⏳ Óklárað'],
      ['aridandi', '🚩 Áríðandi']
    ].map(([k, lbl]) => {
      const sel = _state.flokkur === k;
      return '<button data-flokk="' + k + '" class="_lds-chip" type="button" title="Smelltu aftur til að hreinsa" style="padding:6px 11px;border:1px solid ' + (sel?'#0f172a':'#cbd5e1') + ';background:' + (sel?'#0f172a':'#fff') + ';color:' + (sel?'#fff':'#475569') + ';border-radius:99px;cursor:pointer;font:inherit;font-size:12px;font-weight:600;display:flex;align-items:center;gap:6px">' + esc(lbl) + ' <span class="_lds-count" style="opacity:.7;font-weight:500">·</span></button>';
    }).join('');
    row.innerHTML = yearChips +
      '<span style="width:1px;align-self:stretch;background:#e2e8f0;margin:0 4px"></span>' +
      flokkChips;
    row.querySelectorAll('._lds-chip').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.flokk) {
        // toggle: smellt aftur á valinn flokk hreinsar hann
        _state.flokkur = _state.flokkur === b.dataset.flokk ? 'all' : b.dataset.flokk;
      } else {
        _state.year = b.dataset.year || 'all';
      }
      saveState();
      renderFilterChips();          // restyle selected chip immediately
      if (_map) renderPins({ fit: true });
      renderDueList();              // box mirrors the active filter
    }));
    updateChipCounts();
    uppfaeraSiurTexta();
  }

  // ── Boot ────────────────────────────────────────────────────────────────
  function boot() {
    injectSidebar();
    ensureView();
    patchSwitchView();
    setTimeout(injectSidebar, 1200);
    setTimeout(injectSidebar, 2500);
    // When the uttaeki-based in-service set finishes loading (patch 177),
    // refresh pins + counts if the map is already on screen.
    if (window.InServiceClients && window.InServiceClients.onReady) {
      window.InServiceClients.onReady(() => {
        if (_map) { try { renderPins(); renderDueList(); renderAksturRow(); } catch (_) {} }
      });
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  // Expose
  window.Leidsogn = {
    show, addToRoute, removeFromRoute, clearRoute, launchNav,
    getCustomers, renderAksturRow,
    // 156, 178 og 219 kalla Leidsogn.refresh() — hún hvarf þegar þessi hlutur leysti þann í línu ~557 af hólmi.
    refresh: () => { try { if (_map) { renderPins({ fit: false }); renderDueList(); } renderAksturRow(); } catch (_) {} },
    version: 'v1'
  };
  console.log('[leidsogn v1] installed');
})();
/* === END LEIÐSÖGN === */
