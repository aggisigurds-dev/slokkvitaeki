/* SIMI BOARDS + ÖPP SHELL — hub boards, launcher, app chrome (bord-flettur).
 *
 * Joker’s shared compact (314, when present) owns density / 50px scoping /
 * Verkborð+Afgreiðsla stacks. This file is routing + app-shell + the boards
 * 314 does not cover. All rules are additive; 261 is not edited so a parallel
 * session cannot wipe the shell compact by reverting app-profiles.
 *
 * Covers:
 *   • Banner Sími (html[data-viewmode=mobile]) + hamburger (html.slokk-phone-nav)
 *   • Öpp: ?app= and /app/<key>/ → body.appmode[data-app] + viewmode=mobile
 *   • Compact launcher (#view-opp) and bottom nav (#_app-nav) — 261 still
 *     ships min-height:120px tabs; we shrink them here for EVERY app
 *   • Stack: Bakendi · Aksturslisti · Verkdagbók · Skipulagsborð · Bílstjóri hub
 *
 * Out of scope: Plaza ._yr look-A, theme-scoped.css, deploy.js, 261 forms.
 */
(() => {
  if (window.__simiBoardsInstalled) return;
  window.__simiBoardsInstalled = true;

  const STYLE_ID = 'simi-boards-css';
  const M = 'html[data-viewmode="mobile"] ';
  const P = 'html.slokk-phone-nav ';
  const A = 'body.appmode ';

  function trio(sel) { return M + sel + ',' + P + sel + ',' + A + sel; }

  const css = [
    // ── Öpp launcher: full-bleed stacked cards (☰ already pads .view 60px) ─
    trio('#view-opp') + '{min-height:0}',
    trio('#view-opp .op-main') + '{max-width:none;padding:80px 12px 28px;box-sizing:border-box}',
    trio('#view-opp .op-h1') + '{font-size:22px}',
    trio('#view-opp .op-sub') + '{margin:0 0 12px;font-size:12.5px}',
    trio('#view-opp .op-card') + '{padding:12px;margin:0 0 10px;border-radius:14px}',
    trio('#view-opp .op-ic') + '{width:40px;height:40px;font-size:22px;border-radius:11px}',
    trio('#view-opp .op-nm') + '{font-size:16px}',
    trio('#view-opp .op-acts') + '{gap:6px;margin:10px 0 0;flex-wrap:wrap}',
    trio('#view-opp .op-btn') +
      '{padding:10px 12px;min-height:44px!important;font-size:14px!important}',
    trio('#view-opp .op-pg') + '{padding:10px 8px;min-height:44px;font-size:14px}',
    trio('#view-opp .op-pgsum') + '{min-height:44px;padding:10px 4px}',

    // ── Öpp chrome: 261 header is 50px + two fat labels; nav was 120px ────
    // "⚙ Þjónustuborð" / "⤓ Setja upp" do not fit 390px next to the name.
    // Icon-only 44×44 (title= already on the buttons); first glyph is the emoji.
    // Mælt 29.08 á 390px: 36×36 / 28×36 — undir 44 HIG og 48 Material.
    // 2026-08-29 (síðar): reiturinn + text-align:center sýndi MIÐJU strengsins,
    // ekki táknið — hausinn las „⚙ Þ" og „⤓ Se" í hverju einasta appi. 261 vefur
    // orðin nú í <i class="_applbl">; með hann falinn stendur táknið eitt eftir,
    // miðjað, sem er það sem þessi blokk hefur alltaf meint.
    A + '#_app-hdr{height:48px;padding:0 6px;gap:3px}',
    A + '#_app-hdr .nm{font-size:15px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    A + '#_app-hdr button{height:36px;min-height:36px;min-width:32px;padding:0 6px;font-size:13px}',
    A + '#_app-hdr ._applbl{display:none}',
    A + '#_app-hdr #_app-pages,' + A + '#_app-hdr #_app-inst2,' +
    A + '#_app-hdr #_app-style,' + A + '#_app-hdr #_app-exit' +
      '{width:34px;min-width:34px;max-width:34px;padding:0;font-size:16px;line-height:36px;' +
       'overflow:hidden;white-space:nowrap;text-align:center}',
    // .view padding-top/bottom: 353 mælir (Öpp-villa 19). Ekki festa 52/94 px hér.

    // ── Öpp bottom nav: 261 still paints min-height:120px ──────────────────
    // 13.10.2026 (Agnar: „botn bannerinn er allt of lítill“): 52 → 74 px hnappar, 18 → 28 px tákn, 12 → 14 px texti.
    A + '#_app-nav{padding:6px 8px calc(6px + env(safe-area-inset-bottom,0px))!important;gap:6px}',
    A + '#_app-nav button{flex:1 0 84px;min-width:84px;min-height:74px!important;padding:6px 4px!important;font-size:14px!important;gap:4px!important;border-radius:12px;line-height:1.15!important}',
    A + '#_app-nav button .e{font-size:28px!important}',
    A + '#_app-frame{top:48px!important;bottom:88px!important}',

    // Fljótandi chrome sem EKKI er hluti af appinu — mælt ofan á Kröfur:
    // #pat-launch 139×39 @ y=787 sat OFAN Á #_app-nav (y=783). 📐 er lyft
    // yfir dokkann; póst/CG/síðu-linkar eru faldir (sama ástæða og 327 á Sölu).
    A + '#pat-launch,' + M + '#pat-launch,' +
    A + '#cg-sk-trigger,' + M + '#cg-sk-trigger,' +
    A + '#pe-pagelinks,' + A + '#pe-pagelinks-doc,' +
    M + '#pe-pagelinks,' + M + '#pe-pagelinks-doc' +
      '{display:none!important}',
    A + '#_dst-btn._float{bottom:calc(76px + env(safe-area-inset-bottom,0px))!important}',
    // Banner-🎨 er 28×28. Á síma þarf hit-area ≥44 án þess að blása borðann.
    M + '#_pe-btn{width:44px!important;height:44px!important;min-width:44px!important;min-height:44px!important}',

    // ── Bakendi ────────────────────────────────────────────────────────────
    trio('#view-bakendi .bk-wrap') + '{padding:12px 10px 72px;max-width:none}',
    trio('#view-bakendi .bk-tabs') +
      '{flex-wrap:nowrap;overflow-x:auto;-webkit-overflow-scrolling:touch;gap:2px}',
    trio('#view-bakendi .bk-tab') + '{flex:none;white-space:nowrap;min-height:44px}',
    trio('#view-bakendi .bk-health') + '{grid-template-columns:1fr!important}',
    trio('#view-bakendi .bk-grid') + '{grid-template-columns:1fr 1fr!important;gap:8px}',
    trio('#view-bakendi .bk-top') + '{flex-wrap:wrap;gap:8px}',

    // ── Aksturslisti ───────────────────────────────────────────────────────
    trio('#view-aksturslisti [style*="max-width:1400px"]') +
      '{max-width:none!important;padding:12px 10px 48px!important}',
    trio('#view-aksturslisti [style*="flex:1 1 220px"]') +
      '{flex:1 1 100%!important;min-width:0!important;max-width:100%!important}',
    trio('#view-aksturslisti [style*="flex:1 1 160px"]') +
      '{flex:1 1 100%!important;min-width:0!important}',
    trio('#view-aksturslisti #_al-map') + '{height:220px!important}',

    // ── Verkdagbók (media-query stacks miss Sími-on-wide-window) ───────────
    trio('#view-verkdagbok') + '{overflow-x:hidden!important}',
    trio('#view-verkdagbok .vd-toolbar') + '{flex-wrap:wrap!important;max-width:100%}',
    trio('#view-verkdagbok .vd-search') + '{min-width:0!important;flex:1 1 100%!important}',
    trio('#view-verkdagbok .vd-stats') + '{flex-wrap:wrap;max-width:100%;flex-shrink:1}',
    trio('#view-verkdagbok .vd-meta-row') + '{grid-template-columns:1fr!important}',
    trio('#view-verkdagbok .vd-card') + '{grid-template-columns:auto minmax(0,1fr)!important;max-width:100%;box-sizing:border-box}',
    trio('#view-verkdagbok .vd-actions') +
      '{grid-column:1/-1;flex-direction:row;flex-wrap:wrap;gap:6px;padding-top:8px}',
    trio('#view-verkdagbok .vd-actions button') + '{flex:1 1 auto;min-height:40px}',
    trio('#view-verkdagbok .vd-eq-row') + ',' + trio('#view-verkdagbok .vd-eq-head') +
      '{grid-template-columns:minmax(0,1fr) minmax(0,1.4fr) 36px 36px!important}',
    trio('#view-verkdagbok .vd-tbl-wrap') + '{overflow-x:auto;-webkit-overflow-scrolling:touch;max-width:100%}',
    trio('#view-verkdagbok .vd-tbl .ath-cell') + ',' + trio('#view-verkdagbok .vd-tbl .fyr-cell') +
      '{min-width:0!important}',

    // ── Skipulagsborð — 4 desktop cells clip on 390px ──────────────────────
    trio('#vb-skipulag .sb-grid') + '{grid-template-columns:1fr 1fr!important;gap:6px}',
    trio('#vb-skipulag .sb-slot') + '{min-height:72px}',

    // ── Bílstjóri hub overlay ──────────────────────────────────────────────
    trio('#view-bilstjori') +
      '{margin-left:0!important;width:100%!important;max-width:100%!important;left:0!important}',
    'body.bs-active #_mnav_btn,body.bs-active #_mnav_bd{display:none!important}',

    // ── Brunakerfi yfirlit (Öpp home): 261 50px hammer on filter chips ─────
    // 25.11.2026: :not(...) heldur thessari toflu-reglu fra simakortunum i 272
    // (_bky-schip 40 px, _bky-sman1 38 px) - annars kippti hun theim i 36 px.
    trio('#view-brunakerfi-yfirlit ._bky-filter:not(._bky-schip)') + ',' +
    trio('#view-brunakerfi-yfirlit ._bky-month:not(._bky-sman1)') + ',' +
    trio('#view-brunakerfi-yfirlit ._bky-viewbtn') +
      '{min-height:36px!important;padding-top:6px!important;padding-bottom:6px!important;font-size:13px!important}',
    trio('#view-brunakerfi-yfirlit [style*="max-width:1280px"]') +
      '{max-width:none!important;padding:12px 10px 48px!important}',
    trio('#view-brunakerfi-yfirlit [style*="display:flex;gap:12px;flex-wrap:wrap"]') +
      '{display:grid!important;grid-template-columns:1fr 1fr!important;gap:8px!important}',

    // ── Samræmt letur á síma og í öppum (enga örsmáa <11px texta eða risastóra 48px) ──
    trio('#bstal-banner .bb-eyebrow') + ',' + trio('#bstal-banner .bb-date') + ',' +
    trio('.bw-tile-parts') + ',' + trio('.stat-card__label') + ',' +
    trio('.ky-kraflbl') + ',' + trio('.ky-abtn-lbl') + ',' + trio('.yr-ym span') +
      '{font-size:11px!important;line-height:1.25!important}',
    trio('.h1') + '{font-size:clamp(22px,6vw,28px)!important;line-height:1.2!important}',
    trio('.b403-talning .tala') + '{font-size:clamp(24px,6.5vw,30px)!important}',
    trio('#bstal-banner .bb-clock') + '{font-size:20px!important}',
    trio('#bstal-banner .bb-mini') + '{min-width:36px!important;min-height:28px!important;font-size:13px!important;display:inline-flex!important;align-items:center!important;justify-content:center!important}',

    // ── Hreinsa botnstiku og flokka-pillur á Sölu ───────────────────────────
    A + '#_simi-dock{display:none!important}',
    M + '#_simi-dock:empty{display:none!important}',
    M + '#_simi-dock{height:48px!important;min-height:48px!important}',
    trio('#view-field') + '{overflow-x:hidden!important}',
    trio('#view-field .pos-cats') + ',' + trio('#view-field .filter-pills') +
      '{flex-wrap:wrap!important;max-width:100%!important;overflow:visible!important;gap:6px!important}',

    // ── Mjór gluggi (≤900px, óháð Sími/Tafla/Skjár): hreinsa ☰, toppbil og neðri fljótandi bólur ──
    '@media (max-width:900px){',
    '  html body.has-mobnav:not(.appmode) #bstal-banner{top:0!important;left:0!important;right:0!important}',
    '  html body.has-mobnav:not(.appmode):not(.bs-active):not(.ks-active) #_mnav_btn{top:10px!important;left:10px!important;width:40px!important;height:40px!important;background:rgba(255,255,255,.08)!important;border:1px solid rgba(255,255,255,.22)!important;color:#eef1f5!important;border-radius:10px!important;box-shadow:none!important}',
    '  html body.has-mobnav:not(.appmode) #bstal-banner .bb-face{padding-left:56px!important}',
    '  html body.has-mobnav:not(.appmode) #bstal-banner .bb-logo,html body.has-mobnav:not(.appmode) #bstal-banner .bb-logo *{background:transparent!important}',
    '  html body.has-mobnav:not(.appmode):not(.bs-active):not(.ks-active) .view.active{padding-top:84px!important}',
    '  html body.has-mobnav #_simi-dock,html body.has-mobnav #_simi-dock *,html body.has-mobnav #pat-launch,html body.has-mobnav #cg-sk-trigger,html body.has-mobnav .sa494,html body.has-mobnav #_dst-btn._float{display:none!important;visibility:hidden!important;pointer-events:none!important}',
    '}'
  ].join('\n');

  function mountCss() {
    let s = document.getElementById(STYLE_ID);
    if (!s) {
      s = document.createElement('style');
      s.id = STYLE_ID;
      (document.head || document.documentElement).appendChild(s);
    }
    s.textContent = css;
    if (s.parentNode && s.parentNode.lastElementChild !== s) s.parentNode.appendChild(s);
  }
  mountCss();

  // ?app=<key> (legacy) and /app/<key>/ (PWA) — same ACTIVE as patch 261.
  // Lyklar koma úr AppProfiles (261 APPS), ekki föstum lista. /app/<key>/ gildir
  // líka fyrir ný innbyggð öpp og notenda-búin áður en listinn er til.
  function activeAppKey() {
    try {
      const pm = (location.pathname || '').match(/^\/app\/([a-z]+)\/?/);
      const v = pm ? pm[1] : new URLSearchParams(location.search).get('app');
      if (!v) return null;
      if (pm) return v;
      if (window.AppProfiles && typeof AppProfiles.isApp === 'function' && AppProfiles.isApp(v)) return v;
      return null;
    } catch (_) { return null; }
  }
  function markAppMode() {
    const key = activeAppKey();
    if (!key) return;
    try {
      document.body.classList.add('appmode');
      document.body.setAttribute('data-app', key);
      document.documentElement.dataset.viewmode = 'mobile';
      document.dispatchEvent(new CustomEvent('slokk-viewmode', { detail: 'mobile' }));
    } catch (_) {}
  }
  if (document.body) markAppMode();
  else document.addEventListener('DOMContentLoaded', markAppMode);
  // 261 buildShell adds .appmode later — stamp data-app when it lands.
  const mo = new MutationObserver(function () {
    if (document.body && document.body.classList.contains('appmode')) {
      const key = activeAppKey();
      if (key && document.body.getAttribute('data-app') !== key) document.body.setAttribute('data-app', key);
    }
  });
  // Aðeins class á <body> (appmode). subtree á documentElement hljóp við hverja klasabreytingu í skjalinu.
  try {
    const watchBody = function () {
      if (document.body) mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    };
    if (document.body) watchBody();
    else document.addEventListener('DOMContentLoaded', watchBody, { once: true });
  } catch (_) {}
  document.addEventListener('slokk-viewmode', mountCss);

  // #opp: 261 creates #view-opp lazily in viewEl(). 218 applyHash bails when
  // the node is missing (~1.9s window), then sala.js / 154 land on #sala.
  // Stub the view immediately so 218 can switchView, and re-assert the
  // launcher for 12s (same window as 261's app-home lock). No pushState —
  // 277 already turns replaceState into back entries after user gestures.
  function stubOppView() {
    if (document.getElementById('view-opp')) return;
    const v = document.createElement('div');
    v.id = 'view-opp';
    v.className = 'view';
    const anchor = document.getElementById('view-counter') || document.querySelector('.view');
    if (anchor && anchor.parentNode) anchor.parentNode.appendChild(v);
    else (document.body || document.documentElement).appendChild(v);
  }
  function hashIsOpp() {
    try { return (location.hash || '').replace(/^#/, '') === 'opp'; } catch (_) { return false; }
  }
  const wantOpp = hashIsOpp();
  let oppUser = false;
  ['mousedown', 'keydown', 'touchstart', 'pointerdown'].forEach(function (evt) {
    window.addEventListener(evt, function () { oppUser = true; }, { capture: true, passive: true });
  });
  function openOpp() {
    stubOppView();
    try {
      if (window.AppProfiles && typeof AppProfiles.open === 'function') AppProfiles.open();
      else if (window.App && typeof App.switchView === 'function') App.switchView('opp');
      if (!hashIsOpp()) history.replaceState(null, '', '#opp');
    } catch (_) {}
  }
  function oppIsActive() {
    const v = document.getElementById('view-opp');
    return !!(v && v.classList.contains('active') && hashIsOpp());
  }
  function holdOpp() {
    if (!wantOpp) return;
    stubOppView();
    const until = Date.now() + 12000;
    (function tick() {
      if (oppUser) return;
      if (Date.now() > until) return;
      if (!oppIsActive()) openOpp();
      setTimeout(tick, 200);
    })();
  }
  window.addEventListener('hashchange', function () {
    if (hashIsOpp()) openOpp();
  });
  stubOppView();
  if (document.body) holdOpp();
  else document.addEventListener('DOMContentLoaded', holdOpp);

  window.SimiBoards = { installed: true, activeAppKey: activeAppKey, mountCss: mountCss, openOpp: openOpp };
})();
