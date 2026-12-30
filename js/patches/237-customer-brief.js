/* === CUSTOMER BRIEF — quick "Síðasta úttekt X · Y tæki · Z útrunnin · greitt upp" v1 (237)
 *
 * Þetta er Fasi 1A af „Aðstoðarmaður"-vísíón Agnars (2026-06-29):
 *   - Customer-brief á hover/tap → reglu-byggt fyrst (engin AI-kostnaður)
 *   - Síðar (Fasi 2): AI-augmented summary með Claude
 *
 * Hver brief inniheldur:
 *   - Síðasta úttekt (mánuðir frá last_insp)
 *   - Heildar úttækjafjöldi
 *   - Útrunnin (next_insp <= í dag)
 *   - Greiðslustaða (síðasta sala — paid/unpaid/none)
 *   - 🚨 Áríðandi skilaboð frá AppSettings.arsskodun_customers
 *   - 📍 Margar staðsettningar flagg ef rekstrarfélag á 2+ fyrirtæki
 *
 * Aðgengi:
 *   - Bilstjóri/Companies/Verkborð raða allir [data-co-id="..."]
 *   - MutationObserver decorerar þá með ℹ️ takka (32×32 tap-target)
 *   - Smella → brief popup birtist nálægt
 *   - Long-press á alla röðina virkar líka (mobile shortcut)
 *
 * Reglu-byggt → engin Claude-call → engin kostnaður → keyrir á S26 án nets ef gögnin
 * eru í minninu. Cache 5 mín per coId.
 *
 * Banner-toggle 👁/🙈 í topbar fær öll briefar til að birtast eða fela (sá hluti
 * fer í patch 238 Aðstoðarmiðstöð).
 *
 * Public API: window.CustomerBrief = { compute(coId), show(coId, anchor), invalidate(coId) }
 * ========================================================================== */
(() => {
  if (window.__customerBriefInstalled) return;
  window.__customerBriefInstalled = true;

  function getSB() { return (window.DB && window.DB.sb) || window.__vdaSB || null; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function todayISO() { return new Date().toISOString().slice(0, 10); }
  function monthsSince(iso) {
    if (!iso) return null;
    const d = new Date(iso); if (isNaN(d)) return null;
    return Math.floor((Date.now() - d.getTime()) / (1000 * 60 * 60 * 24 * 30.4375));
  }
  function nf(n) { return (Number(n) || 0).toLocaleString('is-IS'); }

  // 5-min cache per coId
  const CACHE = new Map(); // coId -> { ts, brief }
  const CACHE_TTL = 5 * 60 * 1000;

  async function compute(coId) {
    coId = String(coId);
    const cached = CACHE.get(coId);
    if (cached && (Date.now() - cached.ts) < CACHE_TTL) return cached.brief;

    const SB = getSB();
    if (!SB) return { line: '— gagnagrunnur ótengdur —', parts: {}, warnings: [] };

    // Step 1: resolve the fyrirtaeki row FIRST — we need its kennitala to
    // disambiguate solur (where customer_id is ambiguous between fyrirtaeki
    // and vidskiptavinir tables sharing low-numbered ids).
    const co = (await SB.from('fyrirtaeki')
      .select('id,nafn,kennitala,heimilisfang,customer_base_id,deleted_at')
      .eq('id', coId).maybeSingle()).data;
    if (!co) {
      const empty = { line: '(fannst ekki)', parts: {}, warnings: [] };
      CACHE.set(coId, { ts: Date.now(), brief: empty });
      return empty;
    }

    // Step 2: úttæki + solur filtered by customer_kt match so we don't pull a
    // sale that actually belongs to a vidskiptavinir row sharing the id.
    //
    // 2026-07-30: þessar þrjár úttækja-fyrirspurnir síuðu á `fyrirtaeki_id` og
    // `deleted_at` — HVORUGUR dálkurinn er til á `uttaeki` (dálkarnir eru id,
    // serial, type, size, client, location, last_insp, next_insp, status,
    // pressure, created_at, phone, notes, customer_base_id, worksite_id,
    // seasonal_job_id, custody_status, service_choice, received_at,
    // picked_up_at). Hver fyrirspurn skilaði því villu, `count` var alltaf null
    // og brief-ið sagði „0 tæki" á ÖLLUM — dótin á kúnnalistanum reiknuðust
    // aldrei. Tengingin við tæki er nafnið (`client`), sama og features.js:104
    // og 224 nota.
    const today = todayISO();
    let salesQ = SB.from('solur').select('id,num,created_at,samtals,status,greitt_med')
      .eq('customer_id', coId).order('created_at', { ascending: false }).limit(1);
    if (co.kennitala) salesQ = salesQ.eq('customer_kt', co.kennitala);
    // 21.09.2026 (úttekt): tækin voru talin á NAFNI (`client`) — endurnefnt félag
    // missti tækin sín og samnefndir staðir runnu saman í eina tölu. Dálkurinn
    // `uttaeki.fyrirtaeki_id` er til síðan 23.08.2026 (sbr. 129 fetchUnits), svo
    // auðkennið ræður núna; nafnið er aðeins varaleið ef ekkert tölulegt id fæst.
    const fid = (co.id != null && /^\d+$/.test(String(co.id))) ? co.id : null;
    const aFelag = (q) => (fid != null ? q.eq('fyrirtaeki_id', fid) : q.eq('client', co.nafn));
    const [ucountRes, ulastRes, uoverdueRes, salesRes] = await Promise.all([
      aFelag(SB.from('uttaeki').select('id', { count: 'exact', head: true }).not('status','in','(urelt,onytt)')),
      aFelag(SB.from('uttaeki').select('last_insp,next_insp').not('status','in','(urelt,onytt)')).order('last_insp', { ascending: false, nullsFirst: false }).limit(1),
      aFelag(SB.from('uttaeki').select('id', { count: 'exact', head: true }).not('status','in','(urelt,onytt)')).lte('next_insp', today),
      salesQ,
    ]);

    const total = ucountRes && ucountRes.count != null ? ucountRes.count : 0;
    const lastInspISO = ulastRes && ulastRes.data && ulastRes.data[0] && ulastRes.data[0].last_insp;
    const overdue = uoverdueRes && uoverdueRes.count != null ? uoverdueRes.count : 0;
    const lastSale = salesRes && salesRes.data && salesRes.data[0];

    // AppSettings — urgent + priority
    let urgent = '', priority = 0;
    // 2026-09-17: þögnin er RÉTT — hreinn lestur á stillingum með ''/0 sem fallbökkum.
    // Bregðist hann birtist samantektin án áherslumerkis; ekkert skrif, engin tala
    // fölsuð (tækjatölur og sala koma úr eigin fyrirspurnum hér að ofan).
    try {
      const ars = (window.AppSettings && AppSettings.path && AppSettings.path('arsskodun_customers')) || {};
      const a = ars[coId] || {};
      urgent = (a.urgent || '').trim();
      priority = +a.priority || 0;
    } catch (_) {}

    // Build parts
    const months = monthsSince(lastInspISO);
    const lastInspText = lastInspISO
      ? (months === 0 ? '< 1 mán' : months === 1 ? '1 mán' : months + ' mán')
      : 'engin';

    let paymentText = '';
    if (lastSale) {
      const s = (lastSale.status || '').toLowerCase();
      if (s.includes('paid') || s.includes('greitt')) paymentText = '✓ greitt upp';
      else if (lastSale.greitt_med === 'reikningur') paymentText = '🧾 reikningur';
      else if (s.includes('void')) paymentText = '— riftað';
      else paymentText = '💳 ' + (lastSale.greitt_med || 'staðgreitt');
    } else paymentText = '— engin sala';

    const warnings = [];
    if (overdue > 0) warnings.push(`${overdue} útrunnin tæki`);
    if (months !== null && months >= 13) warnings.push(`úttekt ${months} mán síðan`);
    if (priority >= 3) warnings.push('forgangur 🚩');
    if (urgent) warnings.push('🚨 áríðandi skilaboð');

    // Headline line
    const parts = [];
    parts.push(`Síðasta úttekt: ${lastInspText}`);
    parts.push(`${nf(total)} tæki`);
    if (overdue > 0) parts.push(`${overdue} útrunnin`);
    parts.push(paymentText);
    if (urgent) parts.push('🚨');

    const brief = {
      line: parts.join(' · '),
      parts: { co, lastInspISO, months, total, overdue, lastSale, urgent, priority },
      warnings,
    };
    CACHE.set(coId, { ts: Date.now(), brief });
    return brief;
  }

  function invalidate(coId) {
    if (coId == null) CACHE.clear();
    else CACHE.delete(String(coId));
  }

  // ── popup ───────────────────────────────────────────────────────────────
  let _activePopup = null;
  function closePopup() {
    if (_activePopup) { _activePopup.remove(); _activePopup = null; }
  }
  function styles() {
    const id = '_cb-styles';
    if (document.getElementById(id)) return;
    const css = `
.cb-popover{position:fixed;z-index:100050;background:var(--surface,#fff);border:1px solid var(--brd,#e6eaf0);border-radius:12px;box-shadow:0 12px 40px rgba(15,23,42,.18);min-width:260px;max-width:340px;padding:12px 14px;font-size:13px;color:var(--ink1,#0f172a);animation:cb-pop .12s ease-out}
@keyframes cb-pop{from{transform:translateY(4px);opacity:0}to{transform:translateY(0);opacity:1}}
.cb-popover h4{margin:0 0 6px;font-size:14px;font-weight:800;letter-spacing:-.01em;line-height:1.25;display:flex;justify-content:space-between;align-items:center;gap:8px}
.cb-popover h4 .cb-x{background:none;border:none;font-size:16px;cursor:pointer;color:var(--ink3,#94a3b8);line-height:1;padding:2px 4px}
.cb-popover .cb-line{font-family:var(--mono,monospace);font-size:12.5px;line-height:1.5;color:var(--ink2,#475569);margin-bottom:8px}
.cb-popover .cb-warn{font-size:12px;background:#fef3c7;border:1px solid #fde68a;color:#92400e;border-radius:7px;padding:5px 9px;margin-top:6px;font-weight:600}
.cb-popover .cb-urgent{background:#fee2e2;border-color:#fecaca;color:#991b1b}
.cb-popover .cb-foot{margin-top:10px;display:flex;gap:6px;justify-content:flex-end}
.cb-popover .cb-foot a{font-size:12px;color:var(--brand,#0d6efd);text-decoration:none;font-weight:600;padding:4px 10px;border-radius:99px;background:rgba(13,110,253,.08)}
.cb-popover .cb-foot a:hover{background:rgba(13,110,253,.15)}
.cb-dot{display:inline-flex;align-items:center;justify-content:center;width:14px;height:14px;border-radius:50%;border:2px solid #fff;cursor:pointer;margin-left:6px;vertical-align:middle;flex-shrink:0;line-height:0;padding:0;font-size:0;color:transparent;box-shadow:0 0 0 1px rgba(0,0,0,.1)}
.cb-dot.red{background:#dc2626}
.cb-dot.amber{background:#f59e0b}
.cb-dot.info{background:#2563eb}
.cb-dot:hover{transform:scale(1.25);transition:transform .12s}
@media (max-width:520px){.cb-dot{width:16px;height:16px}}
html[data-cb-hidden="1"] .cb-dot{display:none}
.cb-spin{display:inline-block;width:11px;height:11px;border:2px solid #cbd5e1;border-top-color:var(--brand,#0d6efd);border-radius:50%;animation:cb-rot .7s linear infinite;vertical-align:middle}
@keyframes cb-rot{to{transform:rotate(360deg)}}
`;
    const tag = document.createElement('style');
    tag.id = id; tag.textContent = css;
    document.head.appendChild(tag);
  }

  function placePopover(pop, anchor) {
    const ar = anchor.getBoundingClientRect();
    const pr = pop.getBoundingClientRect();
    const margin = 10;
    let top = ar.bottom + 6;
    let left = ar.left;
    // Off the right edge?
    if (left + pr.width > window.innerWidth - margin) left = window.innerWidth - pr.width - margin;
    if (left < margin) left = margin;
    // Off the bottom? Flip above.
    if (top + pr.height > window.innerHeight - margin) {
      top = Math.max(margin, ar.top - pr.height - 6);
    }
    pop.style.top = top + 'px';
    pop.style.left = left + 'px';
  }

  async function show(coId, anchor) {
    if (!coId) return;
    closePopup();
    styles();
    const pop = document.createElement('div');
    pop.className = 'cb-popover';
    pop.innerHTML = '<h4><span><span class="cb-spin"></span> Sæki brief…</span><button class="cb-x" type="button" aria-label="Loka">✕</button></h4>';
    document.body.appendChild(pop);
    _activePopup = pop;
    placePopover(pop, anchor || document.body);
    pop.querySelector('.cb-x').addEventListener('click', closePopup);
    setTimeout(() => {
      document.addEventListener('click', _outside, true);
      document.addEventListener('keydown', _esc, true);
    }, 30);

    let brief;
    try { brief = await compute(coId); }
    catch (e) { brief = { line: '⚠️ Villa: ' + ((e && e.message) || e), parts: {}, warnings: [] }; }
    if (pop !== _activePopup) return; // popup was closed during fetch

    const co = (brief.parts && brief.parts.co) || {};
    const warns = (brief.warnings || []).map(w => {
      const isUrg = w.indexOf('🚨') === 0;
      return '<div class="cb-warn' + (isUrg ? ' cb-urgent' : '') + '">' + esc(w) + '</div>';
    }).join('');
    const urgentMsg = (brief.parts && brief.parts.urgent)
      ? '<div class="cb-warn cb-urgent">🚨 ' + esc(brief.parts.urgent) + '</div>'
      : '';
    // Watchpoints linked to this customer (from patch 238)
    const wpts = watchpointsFor(coId);
    const CAT_ICO = { remind: '🔔', pattern: '🎯', rule: '⚖️', bug: '🐛' };
    const wptHTML = wpts.length
      ? '<div style="margin-top:8px;border-top:1px solid var(--brd,#eef1f5);padding-top:8px">' +
          '<div style="font-size:10.5px;text-transform:uppercase;letter-spacing:.06em;color:var(--ink3,#94a3b8);font-weight:700;margin-bottom:4px">🤖 Mínir punktar</div>' +
          wpts.map(w => '<div style="display:flex;gap:6px;font-size:12px;padding:3px 0">' +
            '<span style="flex-shrink:0">' + (CAT_ICO[w.category] || '📌') + '</span>' +
            '<span style="flex:1">' + esc(w.title) + '</span>' +
          '</div>').join('') +
        '</div>'
      : '';
    pop.innerHTML =
      '<h4><span>' + esc(co.nafn || '(fannst ekki)') + '</span><button class="cb-x" type="button" aria-label="Loka">✕</button></h4>' +
      '<div class="cb-line">' + esc(brief.line) + '</div>' +
      urgentMsg + warns + wptHTML +
      '<div class="cb-foot">' +
        '<a href="#" data-co-open="' + esc(String(coId)) + '">Opna fyrirtæki →</a>' +
      '</div>';
    pop.querySelector('.cb-x').addEventListener('click', closePopup);
    pop.querySelector('[data-co-open]').addEventListener('click', e => {
      e.preventDefault();
      closePopup();
      // Öpp-villa 4: í appi án 'companies' sló fókuslásinn switchView til baka.
      if (typeof window._openCompanySafe === 'function' && window.App && window.Companies) { window._openCompanySafe(+coId); return; }
      if (window.App && App.switchView) App.switchView('companies');
      setTimeout(() => { try { if (window.Companies && Companies.openDetail) Companies.openDetail(+coId); } catch (_) {} }, 60);
    });
    placePopover(pop, anchor || document.body);
  }

  function _outside(e) {
    if (!_activePopup) return;
    if (_activePopup.contains(e.target)) return;
    if (e.target.closest && e.target.closest('.cb-dot')) return;
    closePopup();
  }
  function _esc(e) {
    if (e.key === 'Escape') { closePopup(); }
  }
  document.addEventListener('click', e => {
    // Cleanup listeners when popup is gone
    if (!_activePopup) {
      document.removeEventListener('click', _outside, true);
      document.removeEventListener('keydown', _esc, true);
    }
  }, true);

  // ── quick warning flag (synchronous, AppSettings-only — no DB call) ──────
  // Returns null when row is fine, or { color, reason } when attention needed.
  function quickFlag(coId) {
    try {
      const ars = (window.AppSettings && AppSettings.path && AppSettings.path('arsskodun_customers')) || {};
      const a = ars[String(coId)] || {};
      const urgent = (a.urgent || '').trim();
      const priority = +a.priority || 0;
      if (urgent) return { color: 'red', reason: '🚨 áríðandi skilaboð' };
      if (priority >= 3) return { color: 'amber', reason: 'forgangur ' + priority };
      // Check for watchpoints from patch 238
      const watch = watchpointsFor(coId);
      if (watch.length) {
        const bug = watch.find(w => w.category === 'bug');
        return { color: bug ? 'red' : 'info', reason: watch.length + ' ' + (watch.length === 1 ? 'punktur' : 'punktar') };
      }
      return null;
    } catch (_) { return null; }
  }

  function watchpointsFor(coId) {
    try {
      const raw = localStorage.getItem('adstod_watchlist_v1');
      if (!raw) return [];
      const list = JSON.parse(raw) || [];
      return list.filter(w => w.status === 'open' && w.target_kind === 'customer' && String(w.target_value) === String(coId));
    } catch (_) { return []; }
  }

  // ── auto-decorate [data-co-id] elements with a colored dot — only if quickFlag
  function decorate(el) {
    if (!el || el.dataset.cbDecorated) return;
    const coId = el.getAttribute('data-co-id') || el.getAttribute('data-felag-id');   // data-felag-id: raðir fyrirtækjalistans (companieslist.js)
    if (!coId || !/^\d+$/.test(coId)) return;
    if (el.tagName === 'BUTTON' || el.tagName === 'A') return;
    el.dataset.cbDecorated = '1';
    // Einn punktur á stað: reitur inni í röð sama fyrirtækis fær engan eigin (lagðist ofan á kennitöluna í Þjónustu-töflunni, 30.12.2026).
    if (el.parentElement && el.parentElement.closest('[data-co-id="' + coId + '"],[data-felag-id="' + coId + '"]')) return;

    const flag = quickFlag(coId);
    if (!flag) return; // No dot for healthy rows — only highlight what needs attention.

    let host = el.querySelector('h1,h2,h3,h4,h5,strong,.nm,.title,._cb-host,td ._co');
    // <button> beint í <tr> lendir utan töflunnar: þá fer punkturinn í fyrsta reit með texta.
    if (!host) host = el.tagName === 'TR' ? Array.from(el.cells).find(c => c.textContent.trim()) : el;
    if (!host) return;
    if (host.querySelector(':scope > .cb-dot')) return;

    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'cb-dot ' + flag.color;
    dot.title = flag.reason + ' — smelltu fyrir brief';
    dot.setAttribute('aria-label', flag.reason);
    dot.addEventListener('click', e => {
      e.stopPropagation(); e.preventDefault();
      show(coId, dot);
    });
    host.appendChild(dot);
  }

  // Re-decorate when AppSettings changes (urgent message added/cleared elsewhere)
  function refreshFlags() {
    document.querySelectorAll('[data-co-id][data-cb-decorated],[data-felag-id][data-cb-decorated]').forEach(el => {
      const dot = el.querySelector(':scope > .cb-dot, :scope * > .cb-dot');
      if (dot) dot.remove();
      delete el.dataset.cbDecorated;
    });
    scan(document);
  }

  function scan(root) {
    (root || document).querySelectorAll('[data-co-id]:not([data-cb-decorated]),[data-felag-id]:not([data-cb-decorated])').forEach(decorate);
  }

  let _scanTimer = 0;
  function scheduleScans() {
    clearTimeout(_scanTimer);
    _scanTimer = setTimeout(() => scan(document), 100);
  }

  function bootMutationObserver() {
    styles();
    scan(document);
    const obs = new MutationObserver(muts => {
      for (const m of muts) {
        if (m.addedNodes && m.addedNodes.length) { scheduleScans(); return; }
      }
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }

  // Dot-visibility state — controlled by patch 238 Aðstoðar-spjald
  // 15.10.2026: valið býr í Vidmot ('adstod.punktarFaldir', 472) — eitt val fyrir allar vélar; gamli localStorage-lykillinn
  // `cb_hidden_v1` er fluttur einu sinni sem upphafsgildi. (adstod_watchlist_v1 er GÖGN og óbreytt.)
  const TOGGLE_KEY = 'adstod.punktarFaldir';
  try { if (window.Vidmot) Vidmot.flytja(TOGGLE_KEY, 'cb_hidden_v1', v => ((v === 1 || v === '1') ? true : (v === 0 || v === '0') ? false : undefined)); } catch (_) {}
  function getDotsHidden() {
    try { return !!(window.Vidmot && Vidmot.lesa(TOGGLE_KEY, false) === true); } catch (_) { return false; }
  }
  function applyToggleState() {
    const hidden = getDotsHidden();
    if (document.documentElement.getAttribute('data-cb-hidden') !== (hidden ? '1' : '0')) document.documentElement.setAttribute('data-cb-hidden', hidden ? '1' : '0');
  }
  function setDotsHidden(hidden) {
    try { if (window.Vidmot) Vidmot.setja(TOGGLE_KEY, !!hidden); } catch (_) {}
    applyToggleState();
  }
  // Val frá annarri vél: aðeins sýnileiki punktanna (CSS-eigind á <html>) — beitt strax, ekkert endurteiknað.
  document.addEventListener('vidmot-breytt', e => { try { if (e.detail && e.detail.lykill === TOGGLE_KEY && !e.detail.heima) applyToggleState(); } catch (_) {} });

  // boot
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { bootMutationObserver(); applyToggleState(); });
  } else {
    bootMutationObserver();
    applyToggleState();
  }

  // public API — patch 238 uses setDotsHidden/getDotsHidden to drive the toggle UI
  window.CustomerBrief = { compute, show, invalidate, close: closePopup, quickFlag, refreshFlags, setDotsHidden, getDotsHidden };
})();
