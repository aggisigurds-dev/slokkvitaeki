/* === KRÖFU YFIRLIT v1 ===
 *
 * Mánaðar-yfirlit yfir ALLAR ógreiddar sölur með greitt_med='reikningur'
 * (Senda reikning / krafa í heimabanka 10 dagar). Aðskilið frá "Til að
 * rukka" sem inniheldur líka 'greitt_sidar'.
 *
 * Markmið: í lok mánaðar þarf Agnar að senda hverri fyrirtækjakröfu inn
 * í heimabankann. Þessi síða hjálpar honum að:
 *   1. Sjá alla útistandandi kröfu-sölu á einum stað
 *   2. Gruppera per fyrirtæki — heildartala per fyrirtæki er það sem fer
 *      í heimabankann
 *   3. Merkja allar sölur fyrirtækis sem greitt þegar krafan er búin
 *
 * Sidebar entry "📋 Kröfu yfirlit" rétt fyrir neðan "Til að rukka".
 */
(() => {
  if (window.__krofuYfirlitInstalled) return;
  window.__krofuYfirlitInstalled = true;

  // ── Brunastál-scoped skin ──────────────────────────────────────────────────
  // The page title/subtitle/month sit on the dark top band of the Brunastál
  // page gradient, where the default dark ink is invisible. Under that preset
  // only, flip the title band to white (per THEME-SPEC) and give figures the
  // Space Mono treatment. Scoped so the light themes are untouched.
  (function injectSkin() {
    const ID = 'ky-brunastal-skin';
    if (document.getElementById(ID)) return;
    if (!document.getElementById('ky-fonts')) {
      const l = document.createElement('link');
      l.id = 'ky-fonts'; l.rel = 'stylesheet';
      l.href = 'https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=Space+Mono:wght@400;700&display=swap';
      (document.head || document.documentElement).appendChild(l);
    }
    const s = document.createElement('style');
    s.id = ID;
    const V = '#view-krofu-yfirlit ';
    const B = 'html[data-thm-preset="brunastal"] #view-krofu-yfirlit ';
    // Sími-hamur (getViewMode()==='mobile' ⇒ html[data-viewmode="mobile"]). Notað
    // AÐEINS til að endur-flæða SAMEIGINLEG haus-element (KPI-spjöld + síu-borða) á
    // síma — breiða/tafla-sýnin (data-viewmode desktop/table) er ósnert. Ný ky-m*/
    // ky-co*/ky-acts kort-element eru eingöngu á síma svo þau þurfa ekki þennan skala.
    const M = 'html[data-viewmode="mobile"] #view-krofu-yfirlit ';
    // App-ham + sími (uppsett öpp): sama og M en AÐEINS í appi — notað til að gera
    // haus-texta dökkan því .view fær þvingaðan hvítan bakgrunn í appmode (patch 261).
    const MA = 'html[data-viewmode="mobile"] body.appmode #view-krofu-yfirlit ';
    s.textContent =
      // v3 handoff: light-metallic labelled action buttons (Krafa send / Greitt / …)
      V + '.ky-abtn{display:inline-flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;min-width:46px;height:42px;padding:0 7px;border-radius:9px;border:1px solid rgba(20,24,34,.2);background:linear-gradient(180deg,#ffffff,#dbe0e9);box-shadow:inset 0 1.5px 0 rgba(255,255,255,.95),0 3px 6px -3px rgba(20,30,60,.3);cursor:pointer;font:inherit;transition:transform .12s ease,box-shadow .12s ease}' +
      V + '.ky-abtn:hover{transform:translateY(-1px);box-shadow:inset 0 1.5px 0 rgba(255,255,255,.95),0 6px 12px -4px rgba(20,30,60,.42)}' +
      V + '.ky-abtn.on{background:linear-gradient(150deg,#2bbf6c,#0f6e3a);border-color:#156e3a;box-shadow:inset 0 1px 0 rgba(255,255,255,.3),0 3px 7px -3px rgba(15,110,58,.5)}' +
      V + '.ky-row:hover{background:#f7f9fd}' +
      // Brunahólf/Skjár: chips stay on one row; .ky-card-rows scrolls sideways
      // (same as brunaholf index.html .kyf-wrap .ky-card-rows). Wrap was clipping
      // into a 2-col tile stack on Sími.
      V + '.ky-card-rows{overflow-x:auto;-webkit-overflow-scrolling:touch}' +
      V + '.ky-card-rows>.ky-row, ' + V + '.ky-row{flex-wrap:nowrap}' +
      V + '.ky-row-end{display:flex;align-items:center;gap:12px;margin-left:auto;flex:0 0 auto;justify-content:flex-end}' +
      // Barely-visible per-krafa athugasemd/áminning reitur — svartur texti,
      // ósýnilegur rammi þar til hann er valinn.
      V + '._ky-note{color:#11141c !important;background:transparent !important;border:1px solid transparent !important;border-bottom:1px dashed #d7dce4 !important;border-radius:5px !important;box-shadow:none !important}' +
      V + '._ky-note::placeholder{color:#c8cfd9}' +
      /* 09.10.2026 (Agnar: „allllldreii setja svona texta á reikningana … settu frekar bara
       * skýringarglugga á kröfuyfirlitið"). Sagan á bak við kröfuna — hvaða vinnublað, hvaða
       * samþykkt, hvað var óvíst — á heima HÉR, ekki í `athugasemdir`, sem prentast sem
       * „Vegna"-lína á reikninginn og fer til viðskiptavinarins. */
      V + '._ky-sky{flex:none;width:26px;height:26px;margin-right:6px;border-radius:6px;border:1px solid #e2e6ec;background:#fff;color:#9aa3b2;font:700 13px system-ui;cursor:pointer;line-height:1}' +
      V + '._ky-sky.has{border-color:#93c5fd;background:#eff6ff;color:#1d4ed8}' +
      V + '._ky-sky:hover{border-color:#93c5fd;color:#1d4ed8}' +
      V + ' ._kysky-bak{position:fixed;inset:0;z-index:99999;background:rgba(10,14,22,.55);display:flex;align-items:center;justify-content:center;padding:18px}' +
      V + ' ._kysky-box{background:#fff;border-radius:12px;max-width:620px;width:100%;max-height:82vh;display:flex;flex-direction:column;box-shadow:0 20px 60px rgba(0,0,0,.35)}' +
      V + ' ._kysky-haus{padding:14px 18px;border-bottom:1px solid #e9edf3;font:700 14px system-ui;color:#11141c}' +
      V + ' ._kysky-haus small{display:block;margin-top:3px;font:500 11.5px ui-monospace,monospace;color:#6b7483;letter-spacing:.04em}' +
      V + ' ._kysky-txt{flex:1;min-height:180px;margin:14px 18px;padding:12px;border:1px solid #e2e6ec;border-radius:8px;font:400 13px/1.6 system-ui;color:#11141c;resize:vertical}' +
      V + ' ._kysky-fot{display:flex;gap:8px;justify-content:space-between;align-items:center;padding:0 18px 16px}' +
      V + ' ._kysky-fot .adv{font:500 11.5px system-ui;color:#6b7483}' +
      V + ' ._kysky-fot button{height:38px;padding:0 16px;border-radius:8px;border:1px solid #d7dce4;background:#fff;font:700 13px system-ui;cursor:pointer}' +
      V + ' ._kysky-fot button._v{background:#111827;border-color:#111827;color:#fff}' +
      V + '._ky-note:hover{border-bottom-color:#b6bec9 !important}' +
      V + '._ky-note:focus{background:#fff !important;border:1px solid #93c5fd !important}' +
      B + '.darkfield::placeholder{color:rgba(255,255,255,.55)}' +
      B + '.ky-navbtn option{background:#1a1a1f;color:#fff}' +
      // 2026-07-01 (Agnar): stretch the page to fill the content area and hug the
      // sidebar + top banner — was capped at 1200px centred (22px pad) which left
      // a wide right gutter + a top gap. Applies in every theme (not Brunastál-
      // scoped). The inner wrapper now contributes no padding; the view owns a
      // tight, uniform margin.
      // theme.css yfirfærsla (2026-07-09): .thm .app-page bandið á viewið flush —
      // viewið sjálft leggur ekkert pad/bakgrunn til (sama og Hreyfingarlisti 167).
      '#view-krofu-yfirlit{padding:0 !important;max-width:none !important;box-sizing:border-box}' +
      B + '.ky-h1{color:#fff !important;font-size:26px !important;font-weight:800 !important;text-shadow:0 2px 8px rgba(0,0,0,.55)}' +
      B + '.ky-sub{color:rgba(255,255,255,.62) !important}' +
      B + '.ky-month{color:#fff !important}' +
      B + '.ky-navbtn{background:linear-gradient(145deg,#0b0b0d,#2a2a30 30%,#3c3c44 52%,#1a1a1f 74%,#08080a) !important;color:#fff !important;border-color:#0a0b0d !important}' +
      '#view-krofu-yfirlit .ky-num{font-variant-numeric:tabular-nums}' +
      // ▦ Tafla (table) mode — dense data table
      V + '.ky-table{width:100%;border-collapse:collapse;font-size:12px}' +
      V + '.ky-table th{position:sticky;top:0;z-index:1;background:#0f172a;color:#fff;font-size:10px;text-transform:uppercase;letter-spacing:.05em;font-weight:700;text-align:left;padding:8px 10px;white-space:nowrap}' +
      V + '.ky-table td{padding:6px 10px;border-bottom:1px solid #f1f5f9;vertical-align:middle}' +
      V + '.ky-table tr.ky-tgrp td{background:#eef2f8;font-weight:700;border-top:2px solid #d7dee9}' +
      V + '.ky-table tr.ky-trow:hover td{background:#f7f9fd}' +
      B + '.ky-table td{color:#11141c}' +
      B + ".ky-num{font-family:'JetBrains Mono',ui-monospace,monospace !important}" +
      // 2026-08-25: Stílstjóri málaði síðuna (grár bakgrunnur, svartur titill,
      // hetjukortið hvítt). Læsum Brunastál-útlitinu aftur + jöfnum KPI-spjöldin
      // (flex-wrap lét Heildarkröfur blása út). Sími-2×2 kemur á eftir (M).
      V + '.page-title h1{color:#fff!important;text-shadow:0 2px 8px rgba(0,0,0,.55)!important}' +
      V + '.page-title p{color:rgba(255,255,255,.62)!important}' +
      V + '.ky-month{color:#fff!important}' +
      V + '.stat-row{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:13px;margin-bottom:16px}' +
      V + '.stat-card{min-width:0!important}' +
      V + '.stat-card__label{white-space:normal;line-height:1.35}' +
      V + '.stat-card.stat-card--hero{background:linear-gradient(160deg,#7ba0ff 0%,#3a6ae8 34%,#1c3d8c 68%,#0a1630 100%)!important;border:1px solid rgba(255,255,255,.18)!important}' +
      V + '.stat-card.stat-card--hero .stat-card__label{color:rgba(255,255,255,.72)!important}' +
      V + '.stat-card.stat-card--hero .stat-card__value{color:#fff!important}' +
      V + '.ky-exprow{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:14px}' +
      V + '.ky-exprow ._ky-exp{min-width:0}' +

      // ── 📱 Sími — hreinsað kort-útlit (2026-08, samþykkt mockup „kyf-clean") ──
      // Rein hvít fyrirtækjakort; aðgerða-hnappar BROTNA (flex-wrap) í stað
      // láréttrar skrunar svo ekkert klippist og líkaminn skrunar aldrei lárétt.
      // Þessir klasar eru EINGÖNGU á síma-kortinu (renderCompanyMobile) — breiða
      // borðið notar .ky-row með eigin inline-flex og er ósnert.
      V + '.ky-co{background:#fff;border:1px solid rgba(20,24,34,.08);border-radius:16px;margin-bottom:11px;overflow:hidden;box-shadow:0 1px 2px rgba(20,30,25,.05),0 12px 26px -20px rgba(20,30,25,.35)}' +
      V + '.ky-cohead{padding:13px 14px 12px}' +
      V + '.ky-cotop{display:flex;align-items:flex-start;gap:10px}' +
      V + '.ky-copick{display:flex;align-items:center;padding-top:2px;cursor:pointer;flex:none}' +
      V + '.ky-copick input{width:20px;height:20px;cursor:pointer;accent-color:#2f5fe0}' +
      V + '.ky-coid{flex:1;min-width:0}' +
      V + '.ky-coname{font-weight:800;color:#11141c;font-size:15.5px;line-height:1.25;overflow-wrap:anywhere}' +
      V + '.ky-coname a{color:#0f172a;text-decoration:none;border-bottom:1px dotted #94a3b8}' +
      V + '.ky-cometa{font-size:11.5px;color:#8a93a5;margin-top:3px;line-height:1.45;overflow-wrap:anywhere}' +
      V + '.ky-krafa{text-align:right;flex:none}' +
      V + '.ky-kraflbl{font-size:9px;font-weight:700;letter-spacing:.1em;color:#9aa1ab;text-transform:uppercase}' +
      V + '.ky-krafamt{font-size:18px;font-weight:800;color:#11141c;margin-top:2px;white-space:nowrap}' +
      V + '.ky-cobar{margin-top:11px}' +
      V + '.ky-cobar > div{width:100% !important;max-width:100% !important;margin-top:0 !important}' +
      V + '.ky-cosub{display:flex;align-items:center;gap:8px;margin-top:10px;font-size:11.5px;color:#8a93a5}' +
      V + '.ky-cosub .ky-eldra{color:#b45309}' +
      V + '.ky-mcopy{margin-left:auto;flex:none;width:40px;height:40px;background:#f1f5f9;color:#475569;border:1px solid rgba(20,24,34,.14);border-radius:10px;cursor:pointer;font:inherit;font-size:15px}' +
      V + '.ky-mcopy:active{background:#e2e8f0}' +
      V + '.ky-mrow{display:block;padding:11px 14px 12px;border-top:1px solid #eef1f6;background:#fafbfc}' +
      V + '.ky-saletop{display:flex;align-items:center;gap:8px;flex-wrap:wrap}' +
      V + '.ky-saletop input[type=checkbox]{width:20px;height:20px;cursor:pointer;accent-color:#2f5fe0;flex:none}' +
      V + '.ky-pick-sp{width:20px;flex:none}' +
      V + '.ky-mnum{color:#1d4ed8;font-weight:700;font-size:14px;white-space:nowrap}' +
      V + '.ky-mdate{color:#64748b;font-size:12px;white-space:nowrap}' +
      V + '.ky-mamt{margin-left:auto;font-weight:800;color:#11141c;font-size:15px;white-space:nowrap;flex:none}' +
      V + '.ky-mnote{display:block;width:100%;margin-top:9px;padding:8px 2px;font-size:16px;line-height:1.3}' +
      V + '.ky-acts{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;padding:0 14px 12px;pointer-events:auto}' +
      V + '.ky-acts .ky-abtn{display:inline-flex;flex:1 1 auto;min-width:76px;height:42px;white-space:nowrap;pointer-events:auto}' +

      // Sameiginlegur haus á síma: 2×2 KPI-spjöld (án táknmyndar) + síu-borði þar
      // sem leitin fær eigin línu. AÐEINS data-viewmode="mobile" — breiða/tafla ósnert.
      M + '.stat-row{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-bottom:12px}' +
      M + '.stat-card{min-width:0 !important;display:block !important;padding:12px 13px !important;border-radius:14px !important}' +
      M + '.stat-card__icon{display:none !important}' +
      M + '.stat-card__label{font-size:9.5px !important;letter-spacing:.06em !important;line-height:1.3}' +
      M + '.stat-card__value{font-size:16px !important;margin-top:5px !important}' +
      M + '.filter-chip{padding:9px 14px !important;font-size:13px !important}' +
      M + '.ky-filterbar ._ky-search{flex:1 1 100% !important;margin-left:0 !important;margin-top:2px}' +
      // Haus á síma: forskotið (📄 titill + undirtexti) STAFLAST ofan á verkfærin
      // (◀ mánuður ▶ + röðun) svo þau skarist ekki og röðunar-valið flæði ekki út af
      // hægri kanti á 390 px. Verkfærin fá eigin línu; röðun sín eigin. (Agnar 2026-08-22.)
      M + '.page-title{flex-direction:column;align-items:stretch;gap:10px;margin-bottom:13px}' +
      M + '.page-title__lead{align-items:flex-start;gap:11px}' +
      M + '.page-title__icon{width:38px !important;height:38px !important;flex:none}' +
      M + '.page-title h1{font-size:20px !important;line-height:1.15}' +
      M + '.page-title p{font-size:11.5px !important;line-height:1.4;margin-top:2px}' +
      M + '.page-title__tools{justify-content:flex-start !important;flex-wrap:wrap;gap:7px;width:100%}' +
      M + '.page-title__tools .ky-month{min-width:0 !important;padding:0 6px}' +
      M + '.page-title__tools ._ky-sort{margin-left:0 !important;flex:1 1 100%;min-width:0}' +
      // App-ham situr á LJÓSUM bakgrunni (patch 261 þvingar hvítt/stál á .view í appi) svo
      // hvíti titillinn/undirtextinn/mánuðurinn hverfur — gera þau dökk-læsileg. Hub-
      // síma-sýnin (án appmode) situr áfram á dökka Brunastál-borðanum og heldur hvítu.
      MA + '.page-title h1{color:#11141c !important;text-shadow:none !important;font-size:20px !important}' +
      MA + '.page-title p{color:#1e293b !important}' +
      // B52 (01.10.2026): 409 setur titilbandið dökkt alls staðar (hvítur titill) — mánuðurinn
      // fylgir því og er ljós, annars var hann dökkur á dökku í app-ham.
      MA + '.ky-month{color:#e9edf2 !important;-webkit-text-fill-color:#e9edf2 !important;text-shadow:0 1px 1px rgba(0,0,0,.5)}' +

      // ── 📱 Dense overview (2026-08-26 P0, restored actions P1) ──
      // Patch 261 `body.appmode .view button{min-height:50px;padding:12px}` +
      // `input{min-height:52px}` blew this list into 50px sausages. 263 skips
      // this view so it cannot save us. Compact sizes stay; the P0 collapse
      // (`display:none` on .ky-mdetail until .open) hid Senda kröfu / Greitt
      // entirely — expand never revealed them. Buttons + notes stay visible.
      M + '>.main-panel{padding-left:0!important;padding-right:0!important;max-width:none!important}' +
      // Beat patch 230's `>.main-panel{padding:8px 14px}` — those three
      // `:not(#id)` count as ID specificity, so a plain #view-… >.main-panel loses.
      'html[data-viewmode="mobile"] #view-krofu-yfirlit.view.active:not(#view-field):not(#view-counter):not(#view-workshop)>.main-panel{padding-left:0!important;padding-right:0!important;padding-top:4px!important;max-width:none!important}' +
      'html[data-bstal-banner="on"][data-thm-preset="brunastal"] body.appmode #view-krofu-yfirlit.view.active:not(#view-field):not(#view-counter):not(#view-workshop)>.main-panel{padding-left:0!important;padding-right:0!important;padding-top:4px!important}' +
      M + '.thm .app-main{padding:6px 0 16px!important}' +
      M + '.thm .app-page{background:transparent!important;min-height:0!important}' +
      M + '.page-title,' + M + '.stat-row,' + M + '.ky-exprow,' + M + '.ky-filterbar,' + M + '.ky-hint{padding-left:10px;padding-right:10px;box-sizing:border-box}' +
      M + '.page-title{margin-bottom:8px!important;gap:8px!important}' +
      M + '.page-title p{display:none!important}' +
      M + '.page-title__tools ._ky-prev,' + M + '.page-title__tools ._ky-next{min-width:44px;min-height:44px!important;height:44px!important;padding:0!important;font-size:16px!important;line-height:1}' +
      M + '.page-title__tools ._ky-sort{flex:1 1 160px!important;min-height:44px!important;font-size:16px!important;padding:8px 10px!important}' +
      M + '.ky-hint{display:none!important}' +
      M + '.stat-row{margin-bottom:6px!important;gap:6px!important}' +
      M + '.stat-card{padding:6px 8px!important;border-radius:10px!important}' +
      M + '.stat-card__value{font-size:14px!important;margin-top:1px!important}' +
      M + '.stat-card__label{font-size:9px!important}' +
      M + '.ky-exprow{gap:6px!important;margin-bottom:6px!important}' +
      M + '.ky-exprow ._ky-exp{min-height:0!important;height:auto!important;padding:6px 8px!important;gap:6px!important;border-radius:10px!important;align-items:center!important}' +
      M + '.ky-exprow ._ky-exp>span:first-child{display:none!important}' +
      M + '.ky-exprow ._ky-exp div>div:first-child{font-size:9px!important;letter-spacing:.03em}' +
      M + '.ky-exprow ._ky-exp div>div:last-child{font-size:14px!important}' +
      M + '.ky-filterbar{margin-bottom:6px!important;gap:6px!important}' +
      M + '.ky-filterbar .filter-chip,' + M + '._ky-sync{flex:1 1 auto;min-height:44px!important;height:auto!important;padding:8px 12px!important;font-size:13px!important}' +
      M + '.ky-filterbar ._ky-search{flex:1 1 100%!important;min-height:40px!important;font-size:16px!important;padding:8px 10px!important}' +
      M + '.ky-co{border-radius:0;border-left:none;border-right:none;margin-bottom:0;box-shadow:none}' +
      M + '.ky-cohead{padding:6px 10px 2px}' +
      M + '.ky-coname{font-size:14px;line-height:1.15}' +
      M + '.ky-cometa{font-size:11px;margin-top:0}' +
      M + '.ky-kraflbl{display:none}' +
      M + '.ky-krafamt{font-size:14px;margin-top:0}' +
      M + '.ky-cobar{margin-top:3px}' +
      M + '.ky-cobar>div{height:3px!important;width:100%!important;max-width:100%!important;margin-top:0!important}' +
      M + '.ky-cosub{margin-top:2px;font-size:10px}' +
      M + '.ky-mcopy{display:none!important}' +
      M + '.ky-mrow{padding:0;border-top:1px solid #e8ecf2}' +
      M + '.ky-saletop{min-height:0;padding:4px 10px;gap:6px;-webkit-tap-highlight-color:transparent}' +
      M + '.ky-mdetail{display:block!important;padding:0 10px 2px;height:auto!important;overflow:visible!important}' +
      M + '.ky-chev{margin-left:4px;flex:none;color:#334155;font-size:14px;line-height:1}' +
      M + '.ky-hasnote{flex:none;font-size:11px;opacity:.8}' +
      M + '.ky-mnote{display:block!important;margin-top:2px;min-height:28px!important;height:28px!important;font-size:16px!important;padding:2px 8px!important}' +
      // Two chip rows (~16px + 3px gap + 16px ≈ 35px). 18% basis ⇒ 5+3 or 5+4, never a 3rd row.
      M + '.ky-acts,' + M + '.ky-mrow .ky-acts,' + M + '.ky-mrow.open .ky-acts' +
        '{display:flex!important;flex-wrap:wrap!important;visibility:visible!important;height:auto!important;max-height:none!important;overflow:visible!important;pointer-events:auto!important;margin-top:3px;gap:3px;padding:2px 10px 8px}' +
      M + '.ky-acts .ky-abtn,' + M + '.ky-mrow .ky-acts .ky-abtn,' + M + '.ky-mrow.open .ky-acts .ky-abtn,' +
      M + '.ky-acts .ky-abtn:not(#_kyc0):not(#_kyc1):not(#_kyc2),' +
      M + 'button.ky-abtn:not(#_kyc0):not(#_kyc1):not(#_kyc2)' +
        '{display:inline-flex!important;flex-direction:row!important;align-items:center!important;justify-content:center!important;visibility:visible!important;pointer-events:auto!important;' +
         'flex:1 1 calc(18% - 3px)!important;min-width:calc(18% - 3px)!important;max-width:none!important;' +
         'min-height:0!important;height:16px!important;padding:0 4px!important;gap:2px!important;border-radius:5px!important;' +
         'font-size:9px!important;line-height:1!important;white-space:nowrap;overflow:hidden}' +
      M + '.ky-acts .ky-abtn span,' + M + '.ky-acts .ky-abtn .ky-abtn-ico,' + M + '.ky-acts .ky-abtn .ky-abtn-lbl' +
        '{font-size:9px!important;line-height:1!important;letter-spacing:0!important}' +
      M + '.ky-acts .ky-abtn .ky-abtn-ico{font-size:11px!important}' +
      // Beat 261's 50px hammer with ID-level !important (this view is skipped in 263).
      // Nav/month buttons stay 44px; claim chips stay 16px (do not re-inflate ky-abtn here).
      M + 'button.ky-navbtn{display:inline-flex!important;align-items:center!important;justify-content:center!important;min-height:44px!important;height:44px!important;padding-top:0!important;padding-bottom:0!important;overflow:visible!important;pointer-events:auto!important}' +
      M + 'button._ky-exp{min-height:0!important;padding:6px 8px!important}' +
      M + 'input._ky-note,' + M + 'input._ky-search,' + M + 'select._ky-sort{min-height:44px!important;font-size:16px!important}' +
      M + '{overflow-x:auto;-webkit-overflow-scrolling:touch}';
    (document.head || document.documentElement).appendChild(s);
  })();

  // ── View-mode toggle style (GLOBAL — the toggle lives in the banner, not the
  //    view, so it must NOT be scoped to #view-krofu-yfirlit) ──────────────────
  function injectVmStyle() {
    if (document.getElementById('ky-vm-style')) return;
    const s = document.createElement('style');
    s.id = 'ky-vm-style';
    s.textContent =
      '.ky-vm{display:inline-flex;align-items:center;gap:0;background:rgba(10,14,24,.5);border:1px solid rgba(255,255,255,.16);border-radius:10px;padding:2px;margin:0 8px 0 4px;flex-shrink:0;flex:none;z-index:7;position:relative;overflow:visible}' +
      '.ky-vm-seg,.ky-vm-seg[data-vm="mobile"],html[data-viewmode="desktop"] .ky-vm-seg[data-vm="mobile"],html[data-viewmode="table"] .ky-vm-seg[data-vm="mobile"]{display:inline-flex!important;visibility:visible!important;opacity:1!important;align-items:center;gap:5px;padding:6px 9px;border:none;background:transparent;color:rgba(255,255,255,.62);border-radius:8px;cursor:pointer;font:inherit;font-size:12px;font-weight:700;line-height:1;transition:background .12s,color .12s;flex:none}' +
      '.ky-vm-seg:hover{color:#fff}' +
      '.ky-vm-seg.on{background:linear-gradient(180deg,#3b82f6,#2563eb);color:#fff;box-shadow:0 1px 3px rgba(0,0,0,.3)}' +
      '.ky-vm-ico{font-size:14px;line-height:1}' +
      '@media (max-width:760px){.ky-vm-lbl{display:none}.ky-vm-seg{padding:7px 9px}}' +
      // Skjár on a phone: clock yields so 📱 Sími is never clipped by overflow:hidden.
      // Keyed á .slokk-phone-dev (VÉLBÚNAÐUR, sett hér að neðan) en ekki
      // .slokk-phone-nav — phone-nav hreinsast nú réttilega í Skjár/Tafla
      // (mobilenav v7) og þá mátti klippingin ekki koma aftur.
      'html.slokk-phone-dev #bstal-banner .bb-face{overflow:visible;gap:8px;padding:0 10px}' +
      'html.slokk-phone-dev #bstal-banner .bb-clockbox{display:none}' +
      'html.slokk-phone-dev .ky-vm-lbl{display:none}' +
      'html.slokk-phone-dev .ky-vm-seg{padding:7px 9px}' +
      // Síma-úttekt 2026-07-30 (mælt á 834 px): síðasti aðgerða-hnappurinn í
      // hverri röð (t.d. ._ky-nyjan) klipptist 42 px út fyrir kortið, sem er
      // með inline overflow:hidden. AÐEINS media-regla á umgjörðina — við
      // snertum ALDREI .ky-row flexið sjálft (sjá v5-gildruna í CLAUDE.md:
      // wrap/margin-left:auto/flex-basis þar brýtur línuröðunina).
      '@media (max-width:900px){#view-krofu-yfirlit .ky-row > div{overflow-x:auto;-webkit-overflow-scrolling:touch}}';
    (document.head || document.documentElement).appendChild(s);
  }

  const VIEW_ID = 'view-krofu-yfirlit';
  const NAV_KEY = 'krofu-yfirlit';

  function getSB() { return (window.DB && window.DB.sb) || null; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c =>
      ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }
  function fmtKr(n) {
    const v = Math.round(Number(n) || 0);
    return v.toLocaleString('is-IS').replace(/,/g, '.') + ' kr';
  }
  function fmtDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d)) return '—';
    return String(d.getDate()).padStart(2,'0') + '/' + String(d.getMonth()+1).padStart(2,'0') + '/' + d.getFullYear();
  }
  function daysAgo(iso) {
    if (!iso) return null;
    return Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  }
  function normName(s) { return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  // Aggressive name key for cross-table matching: lowercase, strip diacritics,
  // drop punctuation (so "hf" == "hf."), collapse spaces. Used to recover a kt
  // for sales that were saved name-only (no kt/customer_id) — but ONLY when the
  // match is unambiguous (a single distinct kt for that key).
  function keyName(s) {
    return String(s || '')
      .toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function ktDigits(s) { return String(s || '').replace(/\D+/g, ''); }

  // ── v3 handoff helpers ─────────────────────────────────────────────────────
  // Aging pill: green ≤30d · amber 31–60d · red >60d.
  function agingPill(days) {
    if (days == null) return '';
    const p = days > 60 ? { bg: '#fff1f2', tx: '#be123c', bd: '#fecdd3' }
            : days > 30 ? { bg: '#fffbeb', tx: '#b45309', bd: '#fde68a' }
            : { bg: '#ecfdf5', tx: '#047857', bd: '#a7f3d0' };
    return '<span class="ky-num" style="background:' + p.bg + ';color:' + p.tx + ';border:1px solid ' + p.bd + ';padding:2px 8px;border-radius:99px;font-size:10.5px;font-weight:700;white-space:nowrap">' + days + ' d.</span>';
  }
  // Light-metallic labelled action button (icon + tiny colored label).
  // filled=true → dark-metal green (used for a sent claim).
  function kyAbtn(cls, extra, glyph, label, color, title, filled) {
    return '<button class="' + cls + ' ky-abtn' + (filled ? ' on' : '') + '" ' + extra + ' type="button" title="' + esc(title) + '">' +
      '<span class="ky-abtn-ico" style="font-size:14px;line-height:1;color:' + (filled ? '#fff' : color) + '">' + glyph + '</span>' +
      '<span class="ky-abtn-lbl" style="font-size:8.5px;font-weight:700;letter-spacing:.02em;color:' + (filled ? '#fff' : color) + '">' + esc(label) + '</span>' +
    '</button>';
  }

  // ── View-mode (Sími / Tafla / Skjár) ───────────────────────────────────────
  // A 3-segment control in the banner switches the Kröfu-yfirlit layout between
  // 📱 mobile (stacked, big taps, no overlap) · ▦ table (dense) · 🖥 desktop
  // (the current card look). 15.10.2026 (regla Agnars): vistað í Vidmot (472) per
  // TÆKJAFLOKK — lesaTaeki/setjaTaeki('viewmode') → 'viewmode@simi' | 'viewmode@tolva';
  // Sími/Tafla/Skjár er eðlislægt ólíkt á síma og tölvu, en eitt gildi fyrir allar
  // vélar í sama flokki og nýjasta ræður. Speglað á html[data-viewmode] svo render()
  // og CSS lesi það. For now ONLY this page reacts; the toggle itself is app-wide.
  const VM_KEY = 'slokk_viewmode';   // gamall localStorage-lykill — aðeins einskiptis flutningur
  const VM_V = 'viewmode';
  const VM_ID = '_ky-vm-toggle';
  const VM_MODES = ['mobile', 'table', 'desktop'];
  (function flytjaGamla() {
    try {
      if (!window.Vidmot || !Vidmot.flytja) return;
      // Gamalt sjálfvistað 'mobile' á tölvu (án valmerkisins slokk_viewmode_valid_v1, sjá b5bb83da) er EKKI val
      // notandans og flyst ekki; allt sem Vidmot geymir hér eftir er raunverulegt val.
      let valid = false; try { valid = !!localStorage.getItem('slokk_viewmode_valid_v1'); } catch (_) {}
      Vidmot.flytja(VM_V + '@' + Vidmot.taeki(), VM_KEY, v => (VM_MODES.indexOf(v) >= 0 && (valid || v !== 'mobile' || isPhoneDevice())) ? v : undefined);
      ['slokk_viewmode', 'slokk_viewmode_valid_v1', 'slokk_viewmode_phone_v1'].forEach(k => localStorage.removeItem(k));
    } catch (_) {}
  })();
  // Phone vs viewport: Chrome "Request desktop site" on a Samsung makes
  // innerWidth ~980px so matchMedia(max-width:640px) lies. screen.width is
  // the real CSS-pixel short side (~412 on S26).
  function isPhoneDevice() {
    try {
      const short = Math.min(screen.width || 0, screen.height || 0);
      if (short > 0 && short <= 500) return true;
      if ((navigator.maxTouchPoints || 0) > 1 && short > 0 && short <= 700) return true;
    } catch (_) {}
    return false;
  }
  window.SlokkIsPhoneDevice = isPhoneDevice;
  // Uppsett öpp (body.appmode) = appið sjálft er síminn.
  function inAppMode() {
    try { return !!(document.body && document.body.classList.contains('appmode')); } catch (_) { return false; }
  }
  function getViewMode() {
    // Í uppsettu öpp-i er appið SJÁLFT síminn — haus/KPI þéttist (data-viewmode
    // = mobile) en listinn er SAMA Brunahólf/Skjár-röðin (renderCompany), ekki
    // 2-dálka flísar. (Ósk Agnars 2026-08-30: sama layout og Brunahólf.)
    if (inAppMode()) return 'mobile';
    const m = document.documentElement.dataset.viewmode;
    return VM_MODES.indexOf(m) >= 0 ? m : 'desktop';
  }
  // 23.09.2026 (Agnar: „Kröfuyfirlit er einhvernveginn allt önnur útgáfa en þín nýja.
  // Geturðu kannski bara gert nýja útgáfu af þinni síðu í öpp mode"): Miðakerfis-
  // sýnin var læst við Skjá, og getViewMode() skilar ALLTAF mobile í appinu — þess
  // vegna sá hann gömlu röðina þar. Nú ræður erMid() og appið fær sömu síðu og Skjár.
  // Markupið er þegar svarhæft: @container(max-width:1080px) brýtur kym-row í línur
  // og @media(max-width:760px) setur lykiltölurnar í einn dálk.
  function erMid() {
    try { if (inAppMode()) return true; } catch (_) {}
    return getViewMode() === 'desktop';
  }
  function loadViewMode() {
    // App-ham þvingar 'mobile' — en snertir EKKI vistaða valið (applyViewMode
    // sleppir vistun í app-ham) svo Sími/Tafla/Skjár í hubbinu helst óbreytt.
    if (inAppMode()) return 'mobile';
    let m = null;
    // 2026-09-11 (Verkefnalisti b5bb83da): sjálfvalin sýn var VISTUÐ við hverja ræsingu, svo gluggi sem var mjórri en
    // 640 px eitt augnablik festi Síma-ham á tölvunni. Nú vistast aðeins val notandans (applyViewMode(…, save)) — og
    // síðan 15.10.2026 í Vidmot per tækjaflokk, svo „desktop site" á síma (2026-08-25) og sjálfvistað 'mobile' á tölvu
    // geta ekki orðið til; endurstillingarnar sem voru hér eru því farnar. Lestur hér skrifar ALDREI.
    try { m = window.Vidmot ? Vidmot.lesaTaeki(VM_V, null) : null; } catch (_) {}
    if (VM_MODES.indexOf(m) < 0) {
      m = (isPhoneDevice() || (window.matchMedia && window.matchMedia('(max-width:640px)').matches)) ? 'mobile' : 'desktop';
    }
    return m;
  }
  function lockPhoneViewport(mode) {
    // Brunahólf Fjármála-yfirlit model: width=device-width so Android hard-zoom
    // and pinch reflow. Never lock width=390 / maximum-scale=1 / user-scalable=no
    // — that froze the layout while Brunahólf followed. Phone chrome still uses
    // slokk-phone-dev + data-viewmode, not a numeric viewport width.
    void mode;
    if (!isPhoneDevice()) return;
    // 336 er eini ritarinn. open er __HUB_VP (breitt útlit) — skrifað ekki hér.
    const open = window.__HUB_VP || 'width=device-width, initial-scale=1, user-scalable=yes, viewport-fit=cover';  // window.__HUB_VP: breitt útlit á síma, ákveðið í <head> (index.html, 05.10.2026)
    try { if (open && window.SlokkViewportUnlock && SlokkViewportUnlock.sync) SlokkViewportUnlock.sync(); } catch (_) {}
  }
  // save=true AÐEINS þegar notandinn velur sjálfur (rofinn / setViewMode) — sjá b5bb83da í loadViewMode.
  function applyViewMode(mode, rerender, save) {
    if (VM_MODES.indexOf(mode) < 0) mode = 'desktop';
    document.documentElement.dataset.viewmode = mode;
    // Vélbúnaðar-flagg (óháð valinni sýn) — banner-reglurnar í injectVmStyle
    // klippa aldrei rofann/klukkuna á alvöru síma, líka í Skjár/Tafla.
    try { document.documentElement.classList.toggle('slokk-phone-dev', isPhoneDevice()); } catch (_) {}
    lockPhoneViewport(mode);
    // Broadcast an app-wide signal so ANY page (not just Kröfu yfirlit) can
    // listen and re-render its own layout for the chosen mode. Kröfu yfirlit's
    // own re-render below stays intact — this is purely additive.
    // valNotanda = true AÐEINS þegar notandinn valdi sjálfur (save) — hlustendur (331) mega þá vista sitt, aldrei annars.
    try { const ev = new CustomEvent('slokk-viewmode', { detail: mode }); ev.valNotanda = !!save; document.dispatchEvent(ev); } catch (_) {}
    // Í app-ham vistum við EKKI — annars skrifaði þvingaða 'mobile' yfir raunverulegt
    // Sími/Tafla/Skjár val notandans í vafranum/hubbinu.
    if (save && !inAppMode()) { try { if (window.Vidmot) Vidmot.setjaTaeki(VM_V, mode); } catch (_) {} }
    const wrap = document.getElementById(VM_ID);
    if (wrap) wrap.querySelectorAll('[data-vm]').forEach(b => b.classList.toggle('on', b.dataset.vm === mode));
    if (rerender) {
      const v = document.getElementById(VIEW_ID);
      if (v && v.classList.contains('active')) { try { render(); } catch (_) {} }
    }
  }
  function buildToggle() {
    injectVmStyle();
    const wrap = document.createElement('div');
    wrap.id = VM_ID;
    wrap.className = 'ky-vm';
    wrap.setAttribute('role', 'group');
    wrap.title = 'Sýn: Sími / Tafla / Skjár';
    const mode = getViewMode();
    const seg = [['mobile', '📱', 'Sími'], ['table', '▦', 'Tafla'], ['desktop', '🖥', 'Skjár']];
    wrap.innerHTML = seg.map(([k, ico, lbl]) =>
      '<button type="button" class="ky-vm-seg' + (k === mode ? ' on' : '') + '" data-vm="' + k + '" title="' + lbl + '">' +
        '<span class="ky-vm-ico">' + ico + '</span><span class="ky-vm-lbl">' + lbl + '</span></button>'
    ).join('');
    wrap.querySelectorAll('[data-vm]').forEach(b => b.addEventListener('click', e => {
      e.preventDefault(); e.stopPropagation(); applyViewMode(b.dataset.vm, true, true);
    }));
    return wrap;
  }
  // Insert the toggle right before the banner clock (.bb-clockbox — same anchor as
  // patch 238). If the Brunastál banner is off, drop a small floating fallback.
  function ensureToggle() {
    injectVmStyle();
    const existing = document.getElementById(VM_ID);
    // Sit in .bb-face, NOT inside .bb-rightwrap: 314 hides the clock wrap in
    // Sími-ham, and Skjár-on-phone overflow used to clip 📱 Sími.
    const face = document.querySelector('#bstal-banner .bb-face');
    const rightwrap = document.querySelector('#bstal-banner .bb-rightwrap');
    if (face) {
      const t = existing || buildToggle();
      if (t.className !== 'ky-vm') t.className = 'ky-vm';
      if (t.getAttribute('style')) t.style.cssText = '';   // 26.09: aðeins ef breytt (endurskrif vakti vaktir ~3×/s)
      // Anchor BEFORE the paint-palette (#_pe-btn, 262) when it is already in
      // the face, else before the clock wrap. Both patches insertBefore the
      // same node; last-writer used to swap them and the amber palette sat
      // under the flames with no z-index (invisible, covering Sími/Tafla/Skjár).
      const pe = document.getElementById('_pe-btn');
      const anchor = (pe && pe.parentNode === face && pe.dataset.spot === 'banner')
        ? pe
        : (rightwrap || null);
      if (anchor) {
        if (t.parentNode !== face || t.nextElementSibling !== anchor) {
          face.insertBefore(t, anchor);
        }
      } else if (t.parentNode !== face) {
        face.appendChild(t);
      }
      return;
    }
    if (existing) return;   // floating already present, banner absent
    const t = buildToggle();
    t.style.cssText += ';position:fixed;top:12px;right:112px;z-index:9997';
    document.body.appendChild(t);
  }
  // Endur-beita geymdri sýn (2026-07-16): eftir flakk/síma-back datt síðan í
  // breiða sýn af því data-viewmode týndist (bfcache/endurteiknun) — lesum
  // localStorage aftur og setjum attribute-ið + endurteiknum ef það vantar.
  function reapplyViewMode() {
    const m = loadViewMode();
    if (document.documentElement.dataset.viewmode !== m) applyViewMode(m, true);
    ensureToggle();
  }
  function bootViewModeToggle() {
    applyViewMode(loadViewMode(), false);
    ensureToggle();
    let t = null;
    new MutationObserver(() => { clearTimeout(t); t = setTimeout(ensureToggle, 200); })
      .observe(document.body, { childList: true, subtree: true });
    [400, 1200, 3000, 6000].forEach(ms => setTimeout(ensureToggle, ms));
    // Sýnin á að HALDAST: endur-beita við hvert flakk, síma-back, bfcache-
    // endurkomu (pageshow) og þegar flipi vaknar aftur.
    ['hashchange', 'popstate', 'pageshow'].forEach(ev =>
      window.addEventListener(ev, () => setTimeout(reapplyViewMode, 0)));
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) reapplyViewMode();
    });
    // Öryggisnet: ef eitthvað þurrkar attribute-ið af <html> kemur það aftur.
    new MutationObserver(reapplyViewMode)
      .observe(document.documentElement, { attributes: true, attributeFilter: ['data-viewmode'] });
    window.SlokkViewMode = { get: getViewMode, apply: applyViewMode, reapply: reapplyViewMode };
  }

  // ── Sidebar entry ────────────────────────────────────────────────────────
  function injectNav() {
    const nav = document.querySelector('nav.view-nav, .view-nav');
    if (!nav) { setTimeout(injectNav, 500); return; }
    if (nav.querySelector('[data-view="' + NAV_KEY + '"]')) return;
    const rukkBtn = Array.from(nav.querySelectorAll('.vnav-btn'))
      .find(b => /Til að rukka|Til ad rukka/.test(b.textContent || ''));
    const tpl = rukkBtn || nav.querySelector('.vnav-btn');
    if (!tpl) { setTimeout(injectNav, 500); return; }
    const btn = document.createElement('button');
    btn.className = (tpl.className || 'vnav-btn').replace(/\bactive\b/g, '').trim();
    btn.setAttribute('data-view', NAV_KEY);
    btn.innerHTML = '<span style="margin-right:6px">📋</span>Kröfu yfirlit <span class="ky-badge" style="margin-left:auto;background:#1d4ed8;color:#fff;font-size:10px;font-weight:700;padding:1px 7px;border-radius:99px;display:none"></span>';
    btn.style.display = 'flex';
    btn.style.alignItems = 'center';
    btn.addEventListener('click', e => {
      e.preventDefault(); e.stopPropagation();
      show();
    });
    if (rukkBtn && rukkBtn.parentNode) rukkBtn.parentNode.insertBefore(btn, rukkBtn.nextSibling);
    else nav.appendChild(btn);
  }

  // ── View container ───────────────────────────────────────────────────────
  function ensureView() {
    if (document.getElementById(VIEW_ID)) return;
    const sample = document.getElementById('view-counter') || document.getElementById('view-sala');
    if (!sample || !sample.parentElement) return;
    const v = document.createElement('div');
    v.id = VIEW_ID;
    v.className = sample.className.replace(/\bactive\b/g, '').trim();
    v.innerHTML = '<main id="ky-main" class="main-panel"></main>';
    sample.parentElement.appendChild(v);
  }

  function patchSwitchView() {
    if (!window.App || window.App._kySwitchPatched) return;
    const orig = window.App.switchView;
    window.App.switchView = function (view) {
      if (view === NAV_KEY) {
        ensureView();
        // 2026-06-13: class-based like the core (.view.active{display:block}).
        // Clear any stale inline display so switching AWAY later (core toggles
        // the class only) doesn't leave other views stranded as display:none.
        document.querySelectorAll('[id^="view-"]').forEach(v => {
          v.classList.remove('active');
          v.style.display = '';
        });
        const v = document.getElementById(VIEW_ID);
        if (v) { v.classList.add('active'); v.style.display = 'block'; }
        document.querySelectorAll('.vnav-btn').forEach(b => b.classList.toggle('active', b.dataset.view === NAV_KEY));
        load();
        return;
      }
      return orig.apply(this, arguments);
    };
    window.App._kySwitchPatched = true;
  }

  // ── Data load ────────────────────────────────────────────────────────────
  // 2026-05-21: _state.sort persists the current sort across reloads so the choice
  // survives view-switches — 15.10.2026 í Vidmot (472): eitt val fyrir allar vélar.
  const SORT_KEY = '_ky_sort_v1';   // gamall localStorage-lykill — aðeins einskiptis flutningur
  const SORT_V = 'krofur.sort';
  try { if (window.Vidmot && Vidmot.flytja) { Vidmot.flytja(SORT_V, SORT_KEY, v => (v && v !== 'updated_desc') ? String(v) : undefined); localStorage.removeItem(SORT_KEY); } } catch (_) {}
  function loadSort() {
    try { return (window.Vidmot && Vidmot.lesa(SORT_V, null)) || 'updated_desc'; } catch (_) { return 'updated_desc'; }
  }
  function saveSort(v) { try { if (window.Vidmot) Vidmot.setja(SORT_V, v); } catch (_) {} }   // aðeins úr change-hlustara
  // 21.12.2026 (Agnar: „hverjir fengu engan póst eða rafræn skjöl … sía"): valið „✉ Enginn póstur" vistast á þjóninn (eins á öllum vélum).
  const EP_V = 'krofur.enginpostur';
  function loadEP() { try { return !!(window.Vidmot && Vidmot.lesa(EP_V, false)); } catch (_) { return false; } }
  function saveEP(v) { try { if (window.Vidmot) Vidmot.setja(EP_V, v ? true : null); } catch (_) {} }   // aðeins úr smellihlustara

  // Sýnarsíu-flipar. Fyrstu FJÓRIR eru óbreyttir og keyra allir undir hörðu
  // síunni `greitt_med = 'reikningur'` í load(). FIMMTI — 'sesthvergi'
  // (2026-09-09) — er nákvæmlega hitt: allt sem sú sía getur ALDREI sýnt.
  // Hann fer sína eigin leið (loadHvergi neðst í skránni) og snertir hvorki
  // fyrirspurnina, bunkasendinguna né Payday-flæðið.
  const VF_TABS = [
    ['krofur',     '📋 Kröfur'],
    ['osendar',    '📤 Ósendar'],
    ['ogreiddar',  '⏳ Ógreiddar'],   // 15.10.2026 (Agnar): sendar í banka/Payday en ógreiddar — hitt hvolfið af Ósendar
    ['greiddar',   '✅ Greiddar'],
    ['allt',       '📚 Allt'],
    ['sesthvergi', '🔍 Sést hvergi'],
    // 18.12.2026 (Agnar: flipi sem sýnir það sem er í vinnslu þvert á þjónustur): sjálfstæð leið
    // eins og 'sesthvergi' — les hvorki `solur` né snertir kröfu/Payday-flæðið, sjá loadIVinnslu.
    ['ivinnslu',   '🔧 Í vinnslu'],
  ];
  // Sami flipa-borði fyrir allar sýnir — ein uppspretta svo þeir reki ekki í
  // sundur. Skilar NÁKVÆMLEGA sama HTML og áður fyrir flipana fjóra.
  function filterChipsHtml() {
    return VF_TABS.map(([k, label]) => {
      const on = (_state.viewFilter || 'krofur') === k;
      return `<button class="_ky-vf filter-chip${on ? ' is-active' : ''}" data-vf="${k}" type="button" style="padding:6px 10px;font-size:12px">${label}</button>`;
    }).join('');
  }

  let _state = { month: null, all: [], vbByParent: {}, sort: loadSort(),
                 selected: new Set(), sending: false, stop: false, search: '',
                 // Sýnarsía: 'krofur' (útistandandi, eins og áður) · 'osendar' ·
                 // 'greiddar' · 'allt' (bæði ógreiddar OG greiddar).
                 viewFilter: 'krofur',
                 // „✉ Enginn póstur": aðeins sendar kröfur sem hvorki fóru rafrænt né í pósti (afhendingarstaða úr /api/rafraent-stada).
                 enginPostur: loadEP(), epN: null, afhAlltSott: false, afhAlltIGangi: false, afhAlltVilla: false,
                 // Síma/app: hvaða kröfu-raðir eru opnar (aðgerðir + minnispunktur).
                 openSales: new Set() };

  // A sale is "sendanleg" (queueable) if it hasn't already been pushed to
  // Payday. krafa_sent_at / invoiced_at / dk_invoice_id all mark a sent claim —
  // re-sending would 409 in payday-push, so those rows get no checkbox.
  function isSendable(s) {
    return !s.paid_at && !s.krafa_sent_at && !s.invoiced_at && !s.dk_invoice_id;
  }

  // 2026-07-14: when an INSPECTION krafa (source='uttekt') is sent to Payday,
  // advance the ÞjónustuVerkstæði workflow (patch 266 ArsWorkflow): the invoice
  // went → „Reikningur sendur"; if the úttektarskýrsla rode along as a fylgiskjal
  // (payday-push returns attached_report) → „Skýrsla send" too.
  function markWorkflowSent(sale, resp) {
    try {
      if (!sale || sale.source !== 'uttekt' || !sale.customer_id) return;
      if (window.VidbotUttekt && VidbotUttekt.erVidbot(sale.num, sale.krafa_note)) return;   // viðbót (488) merkir hvorki „reikningur sendur“ né „skýrsla send“ á meðan aðalreikningur er ósendur
      if (!window.ArsWorkflow || !ArsWorkflow._write) return;
      const patch = { uttekt: true, reikningur: true };
      if (resp && resp.attached_report) patch.send = true;
      // 21.09.2026 (úttekt): setti „í vinnslu"-árið skilyrðislaust → eftirá-reikningur á félagi sem var LOKIÐ stökk
      // aftur í blátt. Sama vörn og 266 markReport/markInvoice: ári sem er lokið er ekki hreyft.
      // 24.12.2026 (áramót): krafa sem varð til í fyrra tilheyrir úttekt þess árs þótt hún sé send í janúar; annars ræður opna úttektin
      // (266 verkAr). Án þessa kveikti desemberkrafa send í janúar „í vinnslu" á nýja árinu hjá félagi sem var lokið.
      const nu = +ArsWorkflow.curYear, soluAr = +String(sale.created_at || '').slice(0, 4) || nu;
      let a = {};
      try { a = ((window.AppSettings && AppSettings.path && AppSettings.path('arsskodun_customers')) || {})[String(sale.customer_id)] || {}; } catch (_) {}
      // Reikningur gerður í janúar á opna úttekt fyrra árs lokaði henni um leið (266); sending kröfunnar tilheyrir þá líka fyrra ári.
      const lokadIFyrra = +a.last_year_inspected === nu - 1 && +a.field_inspected_year !== nu && (a['steps_' + (nu - 1)] || {}).reikningur === true;
      const arid = lokadIFyrra ? nu - 1 : soluAr < nu ? soluAr : (ArsWorkflow.verkAr ? ArsWorkflow.verkAr(sale.customer_id) : nu);
      const lokid = +a.last_year_inspected >= arid || +a.field_inspected_year > arid;
      ArsWorkflow._write(sale.customer_id, patch, lokid ? {} : { field_inspected_year: arid }, arid);
    } catch (_) {}
  }

  function monthBounds(d) {
    const start = new Date(d.getFullYear(), d.getMonth(), 1);
    const end = new Date(d.getFullYear(), d.getMonth() + 1, 1);
    return { start, end };
  }

  // Skýrsluskjöl staðanna (customer_documents) og, þar sem staður á fleiri en eina ársins, pör þeirra við reikninga.
  // 24.12.2026: flett, því „Allt" var komið í 1.042 raðir og PostgREST klippir þegjandi við 1.000. Villa er merkt (skjolVilla,
  // porVilla) svo „náðist ekki" líti hvergi út eins og „engin skýrsla til".
  async function saekjaSkyrsluskjol(SB, coIds, bIds) {
    _state.docsByCo = {}; _state.docsByBase = {}; _state.porSkyrslu = []; _state.skjolVilla = false; _state.porVilla = false;
    const segja = (hvad, e) => { console.warn('[166] ' + hvad, e); try { window.logProblem && logProblem('ky_fylgigogn_failed', hvad + ': ' + ((e && e.message) || e)); } catch (_) {} };
    const ors = [];
    if (coIds.length) ors.push('fyrirtaeki_id.in.(' + coIds.join(',') + ')');
    if (bIds.length) ors.push('customer_base_id.in.(' + bIds.join(',') + ')');
    if (!ors.length) return;
    let skjol;
    try {
      skjol = await DB.fetchAll((from, to) => SB.from('customer_documents')
        .select('id,customer_base_id,fyrirtaeki_id,year,doc_type,drive_file_id,storage_path,doc_date,skodun_ar_man,created_at,k:skyrsla_vidbot->>k')
        // 30.09.2026 (Agnar, R-001009 Akrotiri ehf.: „þetta er reikningur fyrir
        // brunakerfisúttektinni"): leitin tók AÐEINS doc_type='uttektarskyrsla', svo
        // 📄 Skýrsla sagði „Engin úttektarskýrsla fundin fyrir 2026" þótt skýrslan væri
        // til — hún var doc_type='brunakerfi'. Úttekt á brunakerfi eða slökkvikerfi er
        // úttekt; skýrslan hennar er úttektarskýrslan. Öll þrjú eru skoðunarskýrslur og
        // eiga öll að geta fylgt reikningnum.
        // 03.12.2026 (prófun á lifandi síðu, R-001432 / R-001433): skýrsla úr vinnuformi úðakerfis (539) og stigleiðslu (543)
        // ber doc_type = kóða kerfisins og fannst því aldrei — „Engin úttektarskýrsla fundin“ þótt hún væri vistuð sama dag.
        // Tegundirnar koma úr sölunum sjálfum (source), svo næsta þjónustukerfi þarf enga breytingu hér.
        .in('doc_type', ['uttektarskyrsla', 'brunakerfi', 'slokkvikerfi'].concat(kerfisTegundir()))
        .or('is_duplicate.is.null,is_duplicate.eq.false')
        .or(ors.join(',')).order('id').range(from, to));
    } catch (e) { _state.skjolVilla = true; segja('skýrsluskjöl', e); return; }
    const hopar = {};
    skjol.forEach(d => {
      if (d.fyrirtaeki_id != null) (_state.docsByCo[String(d.fyrirtaeki_id)] = _state.docsByCo[String(d.fyrirtaeki_id)] || []).push(d);
      if (d.customer_base_id != null) (_state.docsByBase[String(d.customer_base_id)] = _state.docsByBase[String(d.customer_base_id)] || []).push(d);
      const h = [d.fyrirtaeki_id != null ? d.fyrirtaeki_id : 'b' + d.customer_base_id, d.year, d.doc_type].join('|');
      (hopar[h] = hopar[h] || []).push(d.id);
    });
    const iVali = Object.values(hopar).filter(h => h.length > 1).flat();
    try {
      for (let i = 0; i < iVali.length; i += 200) {
        const r = await SB.from('document_pairs').select('report_doc_id,solur_id,status,reikn:customer_documents!invoice_doc_id(invoice_number)').in('report_doc_id', iVali.slice(i, i + 200));
        if (r.error) throw r.error;
        _state.porSkyrslu.push(...(r.data || []));
      }
    } catch (e) { _state.porVilla = true; segja('pör skýrslna', e); }
  }

  async function load(filterMonth, retry) {
    const main = document.getElementById('ky-main');
    if (!main) return;
    const thmWrap = (inner) => '<div class="thm"><div class="app-page"><main class="app-main">' + inner + '</main></div></div>';
    // 23.09.2026 (Agnar: „hálfgert blikk glitz"): load() er kölluð eftir HVERJA aðgerð (krafa send, merkt greidd,
    // mánuður valinn — tíu staðir) og setti þá ALLA síðuna í „Hleður kröfum…" á meðan sótt var. Listinn hvarf, skrunið
    // fór á núll og allt kom svo aftur: eitt stórt blikk eftir hvern smell. Nú er efnið sem er á skjánum LÁTIÐ STANDA
    // og aðeins mjó staða sýnd efst; tóm síða (fyrsta opnun) fær „Hleður" eins og áður.
    const _erEfni = !!main.querySelector('.app-main');
    if (!_erEfni) main.innerHTML = thmWrap('<div style="padding:32px;text-align:center;color:#cbd5e1">Hleður kröfum…</div>');
    else {
      let b = main.querySelector('#_ky-sekja');
      if (!b) {
        b = document.createElement('div');
        b.id = '_ky-sekja';
        b.style.cssText = 'position:sticky;top:0;z-index:40;background:#0f172a;color:#fff;font-size:12px;font-weight:700;padding:4px 10px;text-align:center;opacity:.92';
        b.textContent = '⏳ Sæki nýjustu kröfurnar…';
        main.insertBefore(b, main.firstChild);
      }
    }
    const SB = getSB();
    if (!SB) {
      // DB-biðlarinn (window.DB.sb) er oft ekki tilbúinn þegar Kröfuyfirlit er
      // UPPHAFSSÍÐA appsins (kalt start) — þá birtist „Engin gagnabankatenging"
      // ranglega. Það lagast við að fara á aðra síðu og til baka því biðlarinn
      // er þá tilbúinn. Bíð + reyni aftur í ~10s (eins og patch 240) og held
      // „Hleður…"-stöðunni á meðan, í stað þess að sýna falska villu strax.
      if ((retry || 0) < 20) { setTimeout(() => load(filterMonth, (retry || 0) + 1), 500); return; }
      main.innerHTML = thmWrap('<div style="padding:32px;color:#fca5a5">Engin gagnabankatenging.</div>'); return;
    }

    const m = filterMonth || new Date();
    _state.month = m;
    // 21.09.2026 (úttekt): ekkert „nýjasta vinnur". Smellt á „Ósendar" og strax „Kröfur": hægara svarið lenti síðast,
    // listinn sýndi annað en sían sagði — og „Senda valdar" vann þá á RÖNGU mengi. Hver sókn fær númer; eldri
    // sókn sem klárast á eftir nýrri skrifar hvorki gögn né teiknar.
    const rid = (_state.req = (_state.req || 0) + 1);
    _state.afh = null; // ný sókn → afhendingarstaðan lesin upp á nýtt
    _state.afhAlltSott = false; _state.afhAlltVilla = false; _state.epN = null;   // „Enginn póstur"-sían les allt upp á nýtt

    // ── 🔍 Sést hvergi (2026-09-09) — FIMMTA sýnin, sjálfstæð leið ───────────
    // Hún les allt ANNAÐ en `greitt_med='reikningur'` og má því ALDREI fara í
    // gegnum fyrirspurnina hér að neðan. Greinin er tekin ÁÐUR en `q` er smíðuð
    // svo hin fjögur sjónarhornin — og allt sem hangir á þeim (bunkaval,
    // payday-push, Krafa send / Greitt / Afturkalla) — séu bókstaflega ósnert.
    if ((_state.viewFilter || 'krofur') === 'sesthvergi') {
      await loadHvergi(SB, main, thmWrap);
      return;
    }
    // ── 🔧 Í vinnslu (18.12.2026) — SJÖTTA sýnin, sjálfstæð leið eins og sesthvergi ──
    // Les EKKERT úr `solur` — dregur saman "í vinnslu" þvert á fyrirtæki-í-þjónustu og
    // kerfin fjögur (sjá loadIVinnslu), svo hin flæðin (kröfur/Payday) eru ósnert.
    if ((_state.viewFilter || 'krofur') === 'ivinnslu') {
      await loadIVinnslu(SB, main, thmWrap);
      return;
    }

    // ONLY reikningur — that's the "krafa í heimabanka 10 dagar" choice.
    // 'greitt_sidar' is excluded — it has its own page (Til að rukka).
    // 2026-05-21: pull updated_at too so the sort options can use it.
    const vf = _state.viewFilter || 'krofur';
    const r = await DB.fetchAll((from, to) => {
      let q = SB.from('solur')
        .select('id,num,customer_nafn,customer_id,customer_base_id,customer_kt,krafa_netfang,samtals,greitt_med,athugasemdir,krafa_note,created_at,updated_at,paid_at,invoiced_at,krafa_sent_at,dk_invoice_id,is_credit,credit_of,source')
        .eq('greitt_med', 'reikningur');
      if (vf === 'krofur')        q = q.is('paid_at', null).neq('status', 'void'); // útistandandi — void telst ALDREI skuld (2026-08-14, R-000232)
      else if (vf === 'osendar')  q = q.is('paid_at', null).is('krafa_sent_at', null).is('invoiced_at', null).is('dk_invoice_id', null).neq('status', 'void'); // ósendar — ógild sala er aldrei krafa (13.09.2026: prufan R-000597 sat hér)
      // 15.10.2026 (Agnar: „bæta við í filter ógreiddar"): SENDAR kröfur sem bíða greiðslu — krafa_sent_at, invoiced_at eða
      // dk_invoice_id sett, paid_at autt. „Kröfur" = allt útistandandi (sendar + ósendar); „Ósendar" + „Ógreiddar" skipta því í tvennt.
      else if (vf === 'ogreiddar') q = q.is('paid_at', null).neq('status', 'void').or('krafa_sent_at.not.is.null,invoiced_at.not.is.null,dk_invoice_id.not.is.null');
      else if (vf === 'greiddar') q = q.not('paid_at', 'is', null).or('status.is.null,status.neq.void'); // greiddar kröfur
      // 'allt' → engin paid_at-sía (bæði ógreiddar OG greiddar) — en ógild sala (void) er aldrei krafa, hvorki greidd né ógreidd.
      // 24.12.2026: „Allt" sýndi R-001076 (void drög Arnarhvolls) með virkum „Senda kröfu"-takka við hliðina á greidda R-001082.
      else if (vf === 'allt')     q = q.or('status.is.null,status.neq.void');
      return q.order('updated_at', { ascending: false }).order('id').range(from, to);
    }).then(data => ({ data, error: null }), error => ({ data: null, error }));
    if (rid !== _state.req) return;   // nýrri sókn er farin af stað — þessi er úrelt
    if (r.error) { main.innerHTML = thmWrap('<div style="padding:32px;color:#fca5a5">Villa: ' + esc(r.error.message) + '</div>'); return; }
    _state.all = r.data || [];

    // Fela BAKFÆRÐAR kröfur: kreditreikninga sjálfa (is_credit) OG upprunalega
    // reikninginn sem þeir bakfæra (credit_of → id). Þeir eru uppgerðir (nettó 0)
    // — röng reikningur + bakfærsla eiga ekki heima í útistandandi kröfum. Nýi
    // (réttur) reikningurinn stendur eftir. (Agnar 2026-07-03)
    {
      const creditedIds = new Set((_state.all || [])
        .filter(s => s.is_credit && s.credit_of != null)
        .map(s => String(s.credit_of)));
      if (creditedIds.size || (_state.all || []).some(s => s.is_credit)) {
        _state.all = (_state.all || []).filter(s => !s.is_credit && !creditedIds.has(String(s.id)));
      }
    }

    // Reconcile any pending selection against the freshly-loaded rows: drop ids
    // that are gone or no longer sendable (e.g. just pushed), so the bulk bar
    // count never counts a stale/sent claim.
    if (_state.selected.size) {
      const sendableIds = new Set((_state.all || []).filter(isSendable).map(s => String(s.id)));
      _state.selected.forEach(id => { if (!sendableIds.has(String(id))) _state.selected.delete(id); });
    }

    // 2026-06-30: pull kt + netfang fyrir hvern customer_id svo Payday-vinnan
    // sjái strax hvort gögn vanti. Birtist undir nafni fyrirtækisins.
    // 21.09.2026 (úttekt): fylgigögnin voru sótt með EINNI `.in(…)`-fyrirspurn án blaðsíðna. Í „Allt"/„Greiddar" fer
    // fjöldi auðkenna yfir 1.000 → PostgREST klippir svarið þegjandi og kröfur sýna „vantar netfang/kt" sem er ÓSATT
    // (einhver eltir gögn sem eru til). Nú sótt í 200 auðkenna bunkum og lagt saman; villa í bunka er skráð, ekki gleypt.
    const iBunkum = async (tafla, velja, dalkur, audkenni) => {
      const ut = [];
      for (let i = 0; i < audkenni.length; i += 200) {
        const r = await SB.from(tafla).select(velja).in(dalkur, audkenni.slice(i, i + 200));
        if (r.error) { console.warn('[166] fylgigögn ' + tafla, r.error.message); try { window.logProblem && logProblem('ky_fylgigogn_failed', tafla + ': ' + r.error.message); } catch (_) {} continue; }
        ut.push.apply(ut, r.data || []);
      }
      return { data: ut };
    };
    const cidSet = Array.from(new Set((_state.all || []).map(s => s.customer_id).filter(Boolean)));
    _state.fyrirtMap = {};
    if (cidSet.length) {
      const fy = await iBunkum('fyrirtaeki', 'id,kennitala,netfang,customer_base_id', 'id', cidSet);
      (fy.data || []).forEach(f => { _state.fyrirtMap[f.id] = f; });
    }
    // 2026-06-30: líka pull úr customers_base ef customer_base_id er sett —
    // einstaklingskúnnar (eins og Agnar 425) eru ekki í fyrirtaeki, bara í base.
    const baseSet = Array.from(new Set((_state.all || []).map(s => s.customer_base_id).filter(Boolean)));
    _state.baseMap = {};
    if (baseSet.length) {
      const bb = await iBunkum('customers_base', 'id,kennitala,netfang', 'id', baseSet);
      (bb.data || []).forEach(b => { _state.baseMap[b.id] = b; });
    }
    // 16.12.2026 (2aa4ef23): leiðrétting á sendum reikningi — skýrslan fylgir SKOÐUNARÁRI gamla reikningsins (517).
    const RSl = window.ReikningurSolu;
    if (RSl && RSl.leidrettirNum) {
      const nums = Array.from(new Set((_state.all || []).map(s => RSl.leidrettirNum(s)).filter(Boolean)));
      if (nums.length) {
        const o = await iBunkum('solur', 'id,num,customer_id,customer_kt,created_at,is_credit', 'num', nums);
        (_state.all || []).forEach(s => {
          const n = RSl.leidrettirNum(s), orig = n && RSl.upprunaleg(s, n, o.data);
          if (orig && orig.created_at) s.uttektar_ar = String(new Date(orig.created_at).getFullYear());
        });
      }
    }
    // 2026-06-30: byggja kt → fyrirtaeki[] map fyrir úttektarskýrslu-lookup.
    // CompanyAttachments er per-fyrirtaeki, en sölur hafa oft bara customer_kt
    // (engan customer_id). Þá þurfum við að finna öll fyrirtaeki með sama kt
    // og spyrja CompanyAttachments fyrir hvert.
    const ktSet = Array.from(new Set((_state.all || []).map(s => (s.customer_kt || '').trim()).filter(Boolean)));
    _state.fyrirtIdsByKt = {};
    _state.baseIdByKt = {};   // kt → customer_base_id (fyrir customer_documents-uppflettingu)
    if (ktSet.length) {
      const fy2 = await iBunkum('fyrirtaeki', 'id,kennitala,customer_base_id', 'kennitala', ktSet);
      (fy2.data || []).forEach(f => {
        const k = (f.kennitala || '').trim();
        if (!k) return;
        (_state.fyrirtIdsByKt[k] = _state.fyrirtIdsByKt[k] || []).push(f.id);
        if (f.customer_base_id != null && _state.baseIdByKt[k] == null) _state.baseIdByKt[k] = f.customer_base_id;
      });
      // Líka með customer_base_id — finna öll fyrirtaeki undir sama base
      const baseIds = (_state.all || []).map(s => s.customer_base_id).filter(Boolean);
      if (baseIds.length) {
        const fy3 = await iBunkum('fyrirtaeki', 'id,kennitala,customer_base_id', 'customer_base_id', Array.from(new Set(baseIds)));
        (fy3.data || []).forEach(f => {
          const k = (f.kennitala || '').trim();
          if (!k) return;
          (_state.fyrirtIdsByKt[k] = _state.fyrirtIdsByKt[k] || []);
          if (!_state.fyrirtIdsByKt[k].includes(f.id)) _state.fyrirtIdsByKt[k].push(f.id);
          if (f.customer_base_id != null && _state.baseIdByKt[k] == null) _state.baseIdByKt[k] = f.customer_base_id;
        });
      }
    }

    // ── Recover kt for sales saved name-only ────────────────────────────────
    // Some reikningur sales arrive with no customer_kt AND no usable id/base
    // link (the company name was typed free-hand in the POS "Án kennitölu" box).
    // Look the name up in fyrirtaeki / customers_base and remember the kt IF the
    // match is unambiguous (one distinct kt). This drives the display and, at
    // send time, a write-back so the Payday push has a kt to work with.
    _state.nameKt = {};   // keyName -> { kt, coId, baseId }
    {
      const hasKt = (s) => {
        if (s.customer_kt) return true;
        const fy = s.customer_id ? (_state.fyrirtMap || {})[s.customer_id] : null;
        if (fy && fy.kennitala) return true;
        const bb = s.customer_base_id ? (_state.baseMap || {})[s.customer_base_id] : null;
        return !!(bb && bb.kennitala);
      };
      const needKeys = new Set((_state.all || []).filter(s => !hasKt(s)).map(s => keyName(s.customer_nafn)).filter(Boolean));
      if (needKeys.size) {
        const acc = {};   // key -> { kts:Set, coId, baseId, netfang }
        // 2026-08-05 (Agnar: "Húsfélagið Engjasel 31" ⚠️ vantar netfang þrátt
        // fyrir að fyrirtaeki.netfang væri rétt til staðar): kt-endurheimtin
        // hér fann kt-ið og hlekkjaði nafnið, en aldrei netfangið — svo bara
        // sölur sem BÁRU customer_id/customer_base_id þegar fengu tölvupóst.
        // Sama endurheimt, bara líka geymt netfang svo companyIdentity() eigi
        // fallback fyrir sölur sem koma nafn-eingöngu úr POS.
        const add = (nafn, kt, coId, baseId, netfang) => {
          const k = keyName(nafn); if (!k || !needKeys.has(k)) return;
          const d = ktDigits(kt); if (d.length !== 10) return;
          const e = acc[k] || (acc[k] = { kts: new Set(), coId: null, baseId: null, netfang: null });
          e.kts.add(d);
          if (coId != null && e.coId == null) e.coId = coId;
          if (baseId != null && e.baseId == null) e.baseId = baseId;
          if (netfang && !e.netfang) e.netfang = netfang;
        };
        // NB síðuskipting (2026-07-17): báðar töflur eru komnar yfir 1000 raðir
        // og Supabase klippir ósíðuskipt select við 1000 — þá „týndust" félög
        // (Sjúkraþjálfun Afl) úr endurheimtinni og skýrslu/hlekkja-tengingin brást.
        const pageAll = async (table, cols) => {
          const out = [];
          for (let from = 0; ; from += 1000) {
            const r = await SB.from(table).select(cols).range(from, from + 999);
            const rows = r.data || [];
            out.push(...rows);
            if (rows.length < 1000) break;
          }
          return out;
        };
        const [fyAll, baseAll] = await Promise.all([
          pageAll('fyrirtaeki', 'id,nafn,kennitala,customer_base_id,netfang'),
          pageAll('customers_base', 'id,nafn,kennitala,netfang'),
        ]);
        fyAll.forEach(r => add(r.nafn, r.kennitala, r.id, r.customer_base_id, r.netfang));
        baseAll.forEach(r => add(r.nafn, r.kennitala, null, r.id, r.netfang));
        Object.keys(acc).forEach(k => {
          const e = acc[k];
          if (e.kts.size === 1) {   // unambiguous only — never guess a kt onto a bill
            const d = Array.from(e.kts)[0];
            _state.nameKt[k] = { kt: d.slice(0, 6) + '-' + d.slice(6), coId: e.coId, baseId: e.baseId, netfang: e.netfang };
          }
        });
      }
    }

    // 2026-07-16 (fært aftur fyrir nameKt 2026-07-17): sækja úttektarskýrslur
    // líka úr customer_documents (Drive-hryggnum, sameiginlegur með Brunahólf) —
    // svo 📄 Skýrsla-takkinn og Senda-glugginn sjái skýrslur sem eru EKKI
    // vistaðar sem fyrirtækjaviðhengi. Keyrir EFTIR nafna-endurheimtina svo
    // úttektar-sölur án customer_id/kt (bara nafn) fái sínar skýrslur líka.
    // Villa hér (t.d. RLS) fellir ekki listann: viðhengja-leiðin (CompanyAttachments) virkar áfram og _state.skjolVilla segir frá.
    {
      const coIds = new Set(cidSet.map(String));
      Object.values(_state.fyrirtIdsByKt || {}).forEach(arr => arr.forEach(id => coIds.add(String(id))));
      const bIds = new Set(baseSet.map(String));
      Object.values(_state.fyrirtMap || {}).forEach(f => { if (f && f.customer_base_id != null) bIds.add(String(f.customer_base_id)); });
      Object.values(_state.baseIdByKt || {}).forEach(id => bIds.add(String(id)));
      Object.values(_state.nameKt || {}).forEach(r => {
        if (r.coId != null) coIds.add(String(r.coId));
        if (r.baseId != null) bIds.add(String(r.baseId));
      });
      await saekjaSkyrsluskjol(SB, Array.from(coIds), Array.from(bIds));
    }
    // 05.10.2026: slökkvikerfisreikningur (386) → NÁKVÆMLEGA skýrslan sem skoðunin vísar á (sala_id → doc_id), svo staður
    // með fleiri en eitt eldhúskerfi sendi rétta skýrslu með hverjum reikningi. Lítil tafla; villa skilur eftir tómt kort.
    _state.skDocBySala = {};
    try {
      const sk = await DB.fetchAll((from, to) => SB.from('slokkvikerfi_skodanir').select('sala_id,doc_id').not('sala_id', 'is', null).order('id').range(from, to));
      (sk || []).forEach(r => { if (r.doc_id != null) _state.skDocBySala[String(r.sala_id)] = String(r.doc_id); });
    } catch (_) {}
    // 05.10.2026 (Agnar: „báðar þessar brunakerfisúttektir vilja senda slökkvitækjaskýrsluna í staðinn fyrir
    // brunakerfisskýrsluna"): brunakerfisreikningur (291/273, source 'brunakerfi') → skýrslan sem úttektin sjálf vísar
    // á (brunakerfi_skyrslur.data.verd.sale_id/sale_num → doc_id). Sama mynstur og slökkvikerfið hér að ofan.
    _state.bkDocBySala = {}; _state.bkDocByNum = {};
    try {
      const bk = await DB.fetchAll((from, to) => SB.from('brunakerfi_skyrslur').select('doc_id,sale_id:data->verd->>sale_id,sale_num:data->verd->>sale_num').not('doc_id', 'is', null).order('id').range(from, to));
      (bk || []).forEach(r => {
        if (r.sale_id) _state.bkDocBySala[String(r.sale_id)] = String(r.doc_id);
        if (r.sale_num) _state.bkDocByNum[String(r.sale_num)] = String(r.doc_id);
      });
    } catch (_) {}

    // Verkbeidnir for pickup status (same approach as patch 152).
    // 21.09.2026 (úttekt): blaðsíðuflett — án þess datt sóttarstaða út aftan við 1.000. röð.
    const vb = await DB.fetchAll((from, to) => SB.from('verkbeidnir').select('id,num,status').like('num', 'R-%-V%').order('id').range(from, to))
      .then(data => ({ data }), e => { console.warn('[166] verkbeidnir', e && e.message); return { data: [] }; });
    _state.vbByParent = {};
    (vb.data || []).forEach(v => {
      const parent = String(v.num || '').replace(/-V\d+$/, '');
      (_state.vbByParent[parent] = _state.vbByParent[parent] || []).push(v.status);
    });

    // ── Samantektar-gögn fyrir stækkanlegu spjöldin ────────────────────────────
    // ÓHÁÐ view-síunni + mánuði svo „Ógreiddar í Payday" og „Ósendar kröfur" séu
    // ALLTAF réttar heildartölur (sama regla og payday-sync-paid: ógreitt reikn.
    // með dk_invoice_id = sent í Payday en óuppgert; ósendar = engin send-merki).
    try {
      const sr = await DB.fetchAll((from, to) => SB.from('solur')
        .select('id,num,customer_nafn,customer_kt,samtals,upphaed_an_vsk,status,created_at,paid_at,krafa_sent_at,invoiced_at,dk_invoice_id,is_credit,credit_of')
        .eq('greitt_med', 'reikningur').is('paid_at', null)
        .order('created_at', { ascending: true }).order('id').range(from, to))
        .then(data => ({ data, error: null }), error => ({ data: null, error }));
      let rows = (sr.data || []);
      const cids = new Set(rows.filter(s => s.is_credit && s.credit_of != null).map(s => String(s.credit_of)));
      rows = rows.filter(s => !s.is_credit && !cids.has(String(s.id)));
      // 2026-09-11 (Agnar: „afhverju fóru allar kröfur þennan dag bara í drög en ekki sent"): 10 kröfur
      // 07.09 fóru með „📤 Í Payday sem drög" og payday-push merkir drög eins og senda kröfu (krafa_sent_at),
      // svo þær sátu hér sem „Ógreiddar í Payday" og „sendar" — enginn sá að þær höfðu aldrei farið.
      // Payday-spegillinn (payday_invoices_slokk, parað á payday_id = dk_invoice_id) segir DRAFT: þær fá
      // sér spjald „📝 Drög í Payday — ósend" og teljast ekki sendar. Klikki spegillinn → gamla hegðunin.
      const medPayday = rows.filter(s => s.dk_invoice_id);
      let drogIds = new Set();
      let spegillOk = true;   // 664205fc: CG-S01/S03 skráð aðeins ef spegillinn las
      const anVskPayday = new Map();   // 13.09.2026: Payday sýnir „Ógreiddir reikningar" ÁN VSK — sama tala á spjaldinu hér
      try {
        const ids = medPayday.map(s => String(s.dk_invoice_id));
        for (let i = 0; i < ids.length; i += 150) {
          const pr = await SB.from('payday_invoices_slokk').select('payday_id,status,amount_ex').in('payday_id', ids.slice(i, i + 150));
          if (pr.error) throw pr.error;
          (pr.data || []).forEach(p => { if (String(p.status || '').toUpperCase() === 'DRAFT') drogIds.add(String(p.payday_id)); anVskPayday.set(String(p.payday_id), parseFloat(p.amount_ex) || 0); });
        }
      } catch (_) { drogIds = new Set(); spegillOk = false; }
      _state.paydayDraftIds = drogIds;
      _state.paydayDrog   = medPayday.filter(s => drogIds.has(String(s.dk_invoice_id)));              // aðeins drög í Payday — ósend
      _state.paydayUnpaid = medPayday.filter(s => !drogIds.has(String(s.dk_invoice_id)));             // sent í Payday, ógreitt
      // Án VSK: upphæð Payday-spegilsins þar sem hann las, annars upphaed_an_vsk sölunnar.
      _state.paydayUnpaidAnVsk = _state.paydayUnpaid.reduce((a, s) => a + (spegillOk && anVskPayday.has(String(s.dk_invoice_id)) ? anVskPayday.get(String(s.dk_invoice_id)) : (parseFloat(s.upphaed_an_vsk) || 0)), 0);
      _state.osendar      = rows.filter(s => s.status !== 'void' && !s.krafa_sent_at && !s.invoiced_at && !s.dk_invoice_id); // aldrei send · ógild sala telst aldrei krafa (13.09.2026)
      // 25.12.2026 (verk f6da76ab): krafa á bið er ekki „ósend“. Sama sýn og 489, Þjónustuborðið, Rekstrarreikningur og Fjármála-yfirlit lesa.
      // Hún sést áfram undir síunni „Ósendar“ og fjöldinn stendur á spjaldinu. Bregðist sýnin telst allt með og CG-S02 er ekki skráð.
      _state.osendarBid = [];
      let bidLas = false;
      try {
        const ma = await SB.from('v_krafa_ekki_send_adgerd').select('num');
        if (ma.error) throw ma.error;
        const leyfd = new Set((ma.data || []).map(x => String(x.num)));
        _state.osendarBid = _state.osendar.filter(s => !leyfd.has(String(s.num)));
        _state.osendar = _state.osendar.filter(s => leyfd.has(String(s.num)));
        bidLas = true;
      } catch (e) { try { if (window.logProblem) window.logProblem('krofu-bid', String((e && e.message) || e).slice(0, 200)); } catch (_) {} }
      // 2026-09-12 (Verkefnalisti 9037f691 — „Agnar þorir ekki að senda kröfur af ótta við villur"): forskoðun
      // úr v_krofu_forskodun (sama skilgreining á ósendri kröfu og hér að ofan). ⛔ = kemst ekki rétt til skila
      // (void, 999999-9999, ógild eða óþekkt kt, ótengd sala, tvíýtt úttekt); ⚠ = skoða fyrst (bíður á
      // Þjónustuborði, ekkert netfang, önnur kt staðar, gömul); ✓ = í lagi. Bili sóknin sést listinn án merkja.
      try {
        const fr = await SB.from('v_krofu_forskodun').select('id,litur,rautt,gult,bord_mal,source');
        if (fr.error) throw fr.error;
        _state.forskodun = new Map((fr.data || []).map(x => [String(x.id), x]));
      } catch (e) {
        _state.forskodun = null;
        try { if (window.logProblem) window.logProblem('krofu-forskodun', String((e && e.message) || e).slice(0, 200)); } catch (_) {}
      }
      // 664205fc: gildin fara í sameiginlega CG-safnið sem Skýrslur í Brunahólfi lesa.
      const summa = a => a.reduce((s, x) => s + (parseFloat(x.samtals) || 0), 0);
      if (bidLas) cgSkra('CG-S02', summa(_state.osendar));
      if (spegillOk) { cgSkra('CG-S01', summa(_state.paydayUnpaid)); cgSkra('CG-S03', summa(_state.paydayDrog)); }
      if (_state.forskodun) cgSkra('CG-S04', summa(_state.osendar.filter(s => (_state.forskodun.get(String(s.id)) || {}).source === 'uttekt')));
    } catch (_) { _state.paydayUnpaid = _state.paydayUnpaid || []; _state.osendar = _state.osendar || []; _state.paydayDrog = _state.paydayDrog || []; _state.paydayUnpaidAnVsk = null; }

    if (rid !== _state.req) return;   // úrelt sókn teiknar ekki yfir nýrri
    render();
    maybeAutoSync();   // athuga greiðslur í Payday sjálfkrafa (throttlað) → Greitt kviknar sjálft
  }

  // Sjálfvirk greiðslu-athugun: keyrir /api/payday-sync-paid í bakgrunni þegar
  // síðan er opnuð (mest einu sinni á 30 mín per vafra), án modal. Ef eitthvað er
  // merkt greitt → endur-render svo „Greitt" kvikni sjálft. Handvirki 🔄-takkinn
  // er áfram til staðar fyrir strax-athugun.
  let _autoSyncing = false;
  async function maybeAutoSync() {
    if (_autoSyncing) return;
    // Óinnskráður vafrar fékk 401 á báðum POST-unum við opnun. Skrifað er ekkert
    // fyrr en notandi er skráður inn; handvirki 🔄-takkinn er óbreyttur.
    var inn = null;
    try { inn = window.__hubNotandiP ? await window.__hubNotandiP : null; } catch (_) { inn = null; }
    if (!inn || !inn.authed) return;
    let last = 0; try { last = +localStorage.getItem('_ky_paysync_at') || 0; } catch (_) {}
    if (Date.now() - last < 30 * 60 * 1000) return;   // throttle: 30 mín
    _autoSyncing = true;
    try { localStorage.setItem('_ky_paysync_at', String(Date.now())); } catch (_) {}
    try {
      // 11.09.2026: spegillinn (drög / send / greitt) uppfærist samhliða — sjá runPaydaySync og 372.
      const [res, spegill] = await Promise.all([
        fetch('/api/payday-sync-paid', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }),
        window.PaydaySpegill ? PaydaySpegill.uppfaera() : Promise.resolve(null)
      ]);
      const data = await res.json().catch(() => ({}));
      // 17.09.2026: fetch kastar ekki á 500 og `res.ok` var aðeins notað til að
      // slökkva á toastinu. Áður: Payday-fallið gat verið dautt dögum saman,
      // kröfur sem VORU greiddar stóðu áfram sem ógreiddar og ekkert sagði frá.
      // Engin toast-tilkynning hér viljandi — þetta keyrir án þess að nokkur hafi
      // beðið um það, og sýnilega staðan (ógreitt) er sú sem var fyrir. En
      // 30-mín-bremsan er losuð svo næsta opnun reyni aftur í stað þess að þegja.
      if (!res.ok) throw new Error('payday-sync-paid ' + res.status + ': ' + String(data.error || '').slice(0, 160));
      const greiddar = !!(res.ok && data.marked_count);
      if (greiddar && window.Toast && Toast.show) Toast.show('✓ ' + data.marked_count + ' greiddar (Payday)');
      // Endurteiknað aðeins ef enginn er að skrifa í reit á síðunni (t.d. minnispunkt kröfu) — annars týnist textinn.
      const a = document.activeElement;
      const iRitun = !!(a && a.closest && a.closest('#ky-main') && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
      if ((greiddar || (spegill && spegill.ok && !spegill.nylegt)) && !iRitun) {
        _autoSyncing = false;          // leyfa endur-render án þess að læsa
        await load(_state.month); refreshBadge();
        return;
      }
    } catch (e) {
      console.warn('[patch-166] sjálfvirk greiðslu-athugun mistókst:', e);
      try { localStorage.removeItem('_ky_paysync_at'); } catch (_) {}   // reyna aftur við næstu opnun
      try { if (window.logProblem) window.logProblem('ky_autosync_failed', String((e && e.message) || e).slice(0, 200)); } catch (_) {}
    }
    _autoSyncing = false;
  }

  function pickupStatus(saleNum) {
    const statuses = _state.vbByParent[saleNum] || [];
    if (!statuses.length) return { label: '—', icon: '·', color: '#94a3b8' };
    const allCollected = statuses.every(s => s === 'collected' || s === 'done');
    const anyAtShop = statuses.some(s => s === 'received' || s === 'ready' || s === 'inprogress');
    if (allCollected) return { label: 'Sótt', icon: '✅', color: '#16a34a' };
    if (anyAtShop) return { label: 'Hjá þér', icon: '🏪', color: '#f59e0b' };
    return { label: '—', icon: '·', color: '#94a3b8' };
  }

  // ── Payday greiðslu-samstilling (summary popup) ──────────────────────────
  function showSyncSummary(data) {
    const old = document.getElementById('_ky-sync-modal'); if (old) old.remove();
    const wrap = document.createElement('div');
    wrap.id = '_ky-sync-modal';
    wrap.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.5);z-index:100000;display:flex;align-items:center;justify-content:center;padding:20px;font-family:\'IBM Plex Sans\',-apple-system,\'Segoe UI\',sans-serif';
    let inner;
    if (data.error) {
      inner = '<div style="font-size:16px;font-weight:800;color:#dc2626;margin-bottom:8px">⚠️ Villa við samstillingu</div>' +
              '<div style="font-size:13px;color:#334155;white-space:pre-wrap;word-break:break-word">' + esc(String(data.error)) + '</div>';
    } else {
      const list = (data.marked || []).map(m =>
        '<div style="display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-bottom:1px solid #f1f5f9;font-size:13px">' +
          '<span style="font-weight:600;color:#11141c">' + esc(m.customer || '—') + ' <span style="color:#94a3b8;font-family:monospace;font-weight:400">' + esc(m.num || '') + '</span></span>' +
          '<span style="white-space:nowrap"><span style="font-family:monospace;color:#0f7a43;font-weight:700">' + fmtKr(m.amount) + '</span> <span style="color:#94a3b8;font-size:11px">' + esc(m.paidDate || '') + '</span></span>' +
        '</div>').join('');
      inner = '<div style="font-size:17px;font-weight:800;color:#0f7a43;margin-bottom:4px">✅ Samstillingu lokið</div>' +
        '<div style="font-size:12.5px;color:#64748b;margin-bottom:12px">Athugaði <b>' + (data.checked || 0) + '</b> reikninga í Payday · <b>' + (data.candidates || 0) + '</b> ógreiddar kröfur skoðaðar.' + (data.dry ? ' <b style="color:#b45309">(prufa — engu breytt)</b>' : '') + '</div>' +
        (data.candidates
          ? '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;background:#fff7ed;border:1px solid #fed7aa;border-radius:10px;padding:11px 14px;margin-bottom:14px">' +
              '<span style="font-size:12.5px;color:#9a3412;font-weight:600">⏳ Útistandandi kröfur í Payday (' + (data.candidates || 0) + ')</span>' +
              '<span style="font-size:17px;font-weight:800;color:#b45309;font-family:monospace">' + fmtKr(data.candidates_total || 0) + '</span>' +
            '</div>'
          : '') +
        (data.marked_count
          ? '<div style="font-weight:700;color:#11141c;margin-bottom:4px">' + data.marked_count + ' krafa merkt greidd' + (data.marked_total ? ' · ' + fmtKr(data.marked_total) : '') + ':</div><div style="max-height:320px;overflow:auto">' + list + '</div>'
          : '<div style="padding:16px;text-align:center;color:#64748b;background:#f8fafc;border-radius:10px">Engin ný greiðsla fannst — allt þegar uppfært. 👍</div>');
    }
    wrap.innerHTML = '<div style="background:#fff;border-radius:16px;padding:22px 24px;max-width:540px;width:100%;box-shadow:0 24px 60px rgba(0,0,0,.35)">' + inner +
      '<div style="text-align:right;margin-top:18px"><button id="_ky-sync-close" type="button" style="padding:9px 20px;border:none;border-radius:9px;background:#1d4ed8;color:#fff;font-weight:700;cursor:pointer;font:inherit">Loka</button></div></div>';
    document.body.appendChild(wrap);
    const close = () => wrap.remove();
    wrap.addEventListener('click', e => { if (e.target === wrap) close(); });
    wrap.querySelector('#_ky-sync-close').addEventListener('click', close);
  }

  async function runPaydaySync(btn) {
    if (!btn || btn.disabled) return;
    const orig = btn.textContent;
    btn.disabled = true; btn.style.opacity = '.6'; btn.textContent = '⏳ Sæki úr Payday…';
    try {
      // 11.09.2026: tvennt samhliða — greiðslur (merkir greiddar) og spegillinn (drög / send / greitt), sem
      // „Drög í Payday"-spjaldið og borðin lesa. Áður uppfærðist spegillinn aðeins kl. 10 og 15 (payday-sync-cron).
      const [res, spegill] = await Promise.all([
        fetch('/api/payday-sync-paid', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }),
        window.PaydaySpegill ? PaydaySpegill.uppfaera({ afl: true }) : Promise.resolve({ ok: false, villa: 'Payday-spegillinn (372) hlóðst ekki — endurhlaðið síðuna' })
      ]);
      const data = await res.json().catch(() => ({ error: 'Ógilt svar frá þjóni (HTTP ' + res.status + ')' }));
      if (!res.ok && !data.error) data.error = 'HTTP ' + res.status;
      showSyncSummary(data);
      const kassi = document.querySelector('#_ky-sync-modal > div');
      if (kassi && kassi.lastElementChild) kassi.lastElementChild.insertAdjacentHTML('beforebegin', spegill.ok
        ? '<div style="margin-top:12px;font-size:12.5px;color:#0f7a43">✓ Staða reikninga uppfærð úr Payday (drög / send / greitt) — ' + (spegill.upserted || 0) + ' reikningar lesnir</div>'
        : '<div style="margin-top:12px;font-size:12.5px;color:#b45309">⚠ Staða reikninga (drög / send) uppfærðist ekki: ' + esc(String(spegill.villa || 'óþekkt villa')) + '</div>');
      if ((!data.error && data.marked_count) || spegill.ok) await load(_state.month || new Date()); // ný render → nýr takki
    } catch (e) {
      showSyncSummary({ error: String(e.message || e) });
    } finally {
      try { saekjaGreidslur(true); } catch (_) {}   // nýjar greiðslur eftir samstillingu
      const b = document.querySelector('#ky-main ._ky-sync');
      if (b) { b.disabled = false; b.style.opacity = ''; b.textContent = orig; }
    }
  }

  // ── CG-auðkenni (Verkefnalisti 664205fc, Agnar 02.08.2026) ──────────────────────────────────────────────
  // Samantektargluggar sem gilda fyrir ALLA mánuði fá fast CG-auðkenni, og gildið fer beint í sameiginlega
  // CG-safnið (cg_entries) sem Skýrslur í Brunahólfi lesa. Áður stóðu CG-S01/S02 þar handskráð 07.08.2026
  // (2.960.843 / 86.791 kr) eins og þau væru ný. Mánaðarháðu spjöldin fá ekki CG, því gildi þeirra fer eftir
  // völdum mánuði á hverri vél. Skrifað aðeins þegar gildið breytist eða 30 mín eru liðnar (skyndiminni á tæki).
  const CG_KY = {
    'CG-S01': { label: '⏳ Ógreiddar kröfur í Payday', formula: 'Σ samtals: reikningar í Payday (dk_invoice_id) sem spegillinn telur ekki drög, ógreiddir, ekki kredit — Kröfuyfirlit Slökkvitækja' },
    'CG-S02': { label: '📤 Ósendar kröfur', formula: 'Σ samtals: reikningar án krafa_sent_at, invoiced_at og dk_invoice_id, ógreiddir, ekki kredit og ekki á bið (v_krafa_ekki_send_adgerd) — Kröfuyfirlit Slökkvitækja' },
    'CG-S03': { label: '📝 Drög í Payday — ósend', formula: 'Σ samtals: reikningar í Payday sem spegillinn telur DRAFT — Kröfuyfirlit Slökkvitækja' },
    'CG-S04': { label: '📤 Ósendar úttektarkröfur', formula: 'Σ samtals: ósendar kröfur með source=uttekt (v_krofu_forskodun) — Kröfuyfirlit Slökkvitækja' },
  };
  async function cgSkra(id, value) {
    const meta = CG_KY[id], c = window.DB && DB.sb;
    if (!meta || !c) return;
    const v = Math.round(Number(value) || 0);
    let sidast = {};
    try { sidast = JSON.parse(localStorage.getItem('cg_ky_skrad') || '{}'); } catch (_) {}
    if (sidast[id] && sidast[id].v === v && Date.now() - sidast[id].t < 30 * 60e3) return;
    const nuna = new Date().toISOString();
    const patch = { label: meta.label, value: v, source_app: 'slokkvitaeki', tab: 'krofu-yfirlit', url: 'https://slokkvitaeki.netlify.app/#krofu-yfirlit', formula: meta.formula, manual: false, updated_at: nuna };
    try {
      const u = await c.from('cg_entries').update(patch).eq('id', id).select('id');
      if (u.error) throw u.error;
      if (!(u.data || []).length) {
        const ins = await c.from('cg_entries').insert(Object.assign({ id: id, captured_at: nuna }, patch)).select('id');
        if (ins.error) throw ins.error;
      }
      // Lesið aftur rétt fyrir skrif: fjögur köll keyra samhliða og hefðu annars skrifað yfir skráningu hvers annars.
      try { const nyjast = JSON.parse(localStorage.getItem('cg_ky_skrad') || '{}'); nyjast[id] = { v: v, t: Date.now() }; localStorage.setItem('cg_ky_skrad', JSON.stringify(nyjast)); } catch (_) {}
    } catch (e) {
      try { if (window.logProblem) window.logProblem('cg-skra', id + ': ' + String((e && e.message) || e).slice(0, 160)); } catch (_) {}
    }
  }

  // Stækkanleg samantektarspjöld (Payday-ógreitt / Ósendar) — smellur víxlar
  // _state.expandCard og endurteiknar → listinn birtist undir.
  function expCardHtml(key, icon, label, count, total, color, bg, border, sub, cgId) {
    const open = _state.expandCard === key;
    return '<button type="button" class="_ky-exp" data-exp="' + key + '" title="Smelltu til að sjá listann" style="position:relative;text-align:left;cursor:pointer;background:' + bg + ';border:1px solid ' + border + ';border-radius:12px;padding:13px 15px;display:flex;align-items:center;gap:12px;font:inherit;box-shadow:' + (open ? 'inset 0 0 0 2px ' + color : '0 1px 3px rgba(0,0,0,.04)') + '">' +
      (cgId ? '<span class="_ky-cg" title="' + cgId + ' — reikni-auðkenni. Talan fer sjálfkrafa í Brunahólf → Skýrslur." style="position:absolute;top:6px;right:8px;font:700 9.5px/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.05em;color:' + color + ';opacity:.65;border:1px solid ' + border + ';border-radius:6px;padding:2px 4px;background:rgba(255,255,255,.7)">' + cgId + '</span>' : '') +
      '<span style="font-size:22px">' + icon + '</span>' +
      '<div style="flex:1;min-width:0">' +
        '<div style="font-size:11px;color:' + color + ';font-weight:700;text-transform:uppercase;letter-spacing:.04em">' + esc(label) + ' · ' + count + '</div>' +
        '<div style="font-size:20px;font-weight:800;color:' + color + ';font-family:monospace">' + fmtKr(total) + '</div>' +
        (sub ? '<div style="font-size:10px;font-weight:600;color:' + color + ';opacity:.8;margin-top:2px">' + esc(sub) + '</div>' : '') +
      '</div>' +
      '<span style="font-size:14px;color:' + color + ';font-weight:800">' + (open ? '▾' : '▸') + '</span>' +
    '</button>';
  }
  function expDetailHtml(key, title, rows, total, color) {
    const fmtD = iso => { const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; };
    // Forskoðun (9037f691): aðeins á „Ósendar kröfur". Rautt efst, svo gult, svo grænt — innan hvers eftir upphæð.
    const forsk = key === 'osendar' && _state.forskodun ? _state.forskodun : null;
    const LITIR = { rautt: ['#fef2f2', '#fecaca', '#b91c1c', '⛔ Stöðva'], gult: ['#fffbeb', '#fde68a', '#92400e', '⚠ Athuga'], graent: ['#f0fdf4', '#bbf7d0', '#15803d', '✓ Í lagi að senda'] };
    const rodLitar = s => { const f = forsk && forsk.get(String(s.id)); return !f ? 3 : f.litur === 'rautt' ? 0 : f.litur === 'gult' ? 1 : 2; };
    const forskMerki = s => {
      const f = forsk && forsk.get(String(s.id));
      if (!f) return '';
      const c = LITIR[f.litur] || LITIR.gult;
      const astaedur = [].concat(f.rautt || [], f.gult || []);
      return '<span style="display:block;margin-top:4px;font-size:11.5px;line-height:1.35;color:' + c[2] + '">' +
        '<span style="display:inline-block;font-weight:800;padding:1px 7px;margin-right:6px;border-radius:999px;background:' + c[0] + ';border:1px solid ' + c[1] + '">' + c[3] + '</span>' +
        esc(astaedur.join(' · ')) + '</span>';
    };
    const body = rows.length
      ? rows.slice().sort((a, b) => (rodLitar(a) - rodLitar(b)) || ((parseFloat(b.samtals) || 0) - (parseFloat(a.samtals) || 0))).map(s =>
          '<div style="display:flex;justify-content:space-between;gap:10px;padding:7px 0;border-bottom:1px solid #eef1f6;font-size:13px">' +
            '<span style="min-width:0"><b style="color:#11141c">' + esc(s.customer_nafn || '—') + '</b> <span style="font-family:monospace;color:#94a3b8;font-size:11px">' + esc(s.num || '') + '</span>' +
              (fmtD(s.created_at) ? ' <span style="color:#94a3b8;font-size:11px">· ' + fmtD(s.created_at) + '</span>' : '') + forskMerki(s) + '</span>' +
            '<span style="font-family:monospace;font-weight:700;color:' + color + ';white-space:nowrap">' + fmtKr(parseFloat(s.samtals) || 0) + '</span>' +
          '</div>').join('')
      : '<div style="padding:14px;text-align:center;color:#94a3b8;font-style:italic">Ekkert í þessum flokki 🎉</div>';
    return '<div style="background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:14px 16px;margin-bottom:14px">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:8px">' +
        '<span style="font-weight:800;font-size:13.5px;color:#11141c">' + esc(title) + ' · ' + rows.length +
          (forsk ? (() => { const t = { rautt: 0, gult: 0, graent: 0 }; rows.forEach(s => { const f = forsk.get(String(s.id)); if (f && t[f.litur] != null) t[f.litur]++; });
            return ' <span style="font-weight:700;font-size:12px;margin-left:6px"><span style="color:#b91c1c">⛔ ' + t.rautt + '</span> · <span style="color:#92400e">⚠ ' + t.gult + '</span> · <span style="color:#15803d">✓ ' + t.graent + '</span></span>'; })() : '') +
        '</span>' +
        '<span style="font-family:monospace;font-weight:800;font-size:15px;color:' + color + '">' + fmtKr(total) + '</span>' +
      '</div>' +
      '<div style="max-height:340px;overflow:auto">' + body + '</div>' +
    '</div>';
  }

  // ══ MIÐAKERFI — Skjár-sýnin (22.09.2026) ══════════════════════════════════
  // Agnar („Great love it … otherwise you can just put this through"): hönnunin
  // https://claude.ai/artifact/5CojrbMEcML7ZpkhkV6ruj — ferkantaðir gluggar með
  // litaðri brún efst, Playfair-upphæðir, Heildarkröfur sem málmspjald með
  // skiptingu mánuður/eldra (Sendar kröfur og Eldri ógreitt féllu út — sama tala
  // og „Ógreiddar í Payday" / hluti Heildarkrafna), og færri takkar á línu:
  // Krafa send · Greitt · ⋯ (Breyta · Ný sala · Afturkalla · Bakfæra).
  //
  // AÐEINS markup + CSS. Allir takkar bera SÖMU _ky-* klasana og data-* og áður,
  // svo tengingin neðst í render() bindur þá óbreytt (payday-push, greitt,
  // kredit, afturkalla …). ⋯-valmyndin er teiknuð strax (falin) inni í línunni
  // svo hlustararnir festist á hana eins og hina. Sími og Tafla eru óbreytt.
  const MID_MONTHS = ['janúar','febrúar','mars','apríl','maí','júní','júlí','ágúst','september','október','nóvember','desember'];
  const midarNum = n => fmtKr(n).replace(/\s*kr$/, '');
  const MSV = (w, body, sw) => '<svg width="' + w + '" height="' + w + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (sw || 2) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
  const MIC = {
    prev: MSV(14, '<path d="M15 18l-6-6 6-6"/>', 2.6),
    next: MSV(14, '<path d="M9 18l6-6-6-6"/>', 2.6),
    sync: MSV(15, '<path d="M21 12a9 9 0 0 1-15.4 6.4L3 16M3 12a9 9 0 0 1 15.4-6.4L21 8M21 3v5h-5M3 21v-5h5"/>', 2.2),
    search: MSV(15, '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>', 2.2),
    info: MSV(15, '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>', 2.2),
    mail: MSV(14, '<path d="M4 4h16v16H4z"/><path d="M4 7l8 6 8-6"/>'),
    print: MSV(14, '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>'),
    clip: MSV(14, '<path d="M21.4 11.1l-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>'),
    check: MSV(13, '<path d="M5 12.5l4.5 4.5L19 7.5"/>', 3),
    bank: MSV(13, '<path d="M3 21h18M4 10h16M6 10v8M10 10v8M14 10v8M18 10v8M12 3l9 5H3z"/>', 2.2),
    copy: MSV(15, '<rect x="9" y="9" width="12" height="12" rx="1"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>'),
    dots: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
    edit: MSV(16, '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
    plus: MSV(16, '<path d="M12 5v14M5 12h14"/>'),
    ban: MSV(16, '<circle cx="12" cy="12" r="9"/><path d="M5.7 5.7l12.6 12.6"/>'),
    undo: MSV(16, '<path d="M9 14L4 9l5-5"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/>'),
    chevron: MSV(13, '<path d="M9 18l6-6-6-6"/>', 2.6),
    chevronDown: MSV(13, '<path d="M6 9l6 6 6-6"/>', 2.6),
  };
  function midarNowStr() {
    const d = new Date();
    return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear() +
      ', ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  // Aldursflokkar krafna — sömu mörk og agingPill (≤30 · 31–60 · >60 d.).
  const midarAgeKind = d => (d > 60 ? 'r' : d > 30 ? 'a' : 'g');
  function midarAging(sales) {
    let g = 0, a = 0, r = 0, oldest = 0;
    sales.forEach(s => { const d = daysAgo(s.created_at) || 0; const amt = parseFloat(s.samtals) || 0; if (d > oldest) oldest = d; if (d > 60) r += amt; else if (d > 30) a += amt; else g += amt; });
    const bar = '<span class="kym-agebar" aria-hidden="true">' +
      (g ? '<i class="kym-seg-g" style="flex-grow:' + Math.round(g) + '"></i>' : '') +
      (a ? '<i class="kym-seg-a" style="flex-grow:' + Math.round(a) + '"></i>' : '') +
      (r ? '<i class="kym-seg-r" style="flex-grow:' + Math.round(r) + '"></i>' : '') + '</span>';
    return { bar, oldest, kind: midarAgeKind(oldest), label: oldest > 60 ? '60+ d.' : (oldest ? oldest + ' d.' : 'í dag') };
  }
  // Haus: rautt yfirheiti · Playfair-titill · mono-undirlína · verkfæri hægra megin.
  // NB: hvorki `ky-navbtn` né `page-title` hér — 166/313/315 stíla þá klasa
  // (málmfylling á leitarreitinn, þvingaður litur) og myndu brjóta hausinn.
  function midarHead(kicker, title, subHtml, toolsHtml) {
    return `
        <div class="kym-head">
          <div class="kym-head-left">
            <div class="kym-kicker"><i aria-hidden="true"></i>${kicker}</div>
            <h1 class="kym-title">${title}</h1>
            <div class="kym-sub">${subHtml}</div>
          </div>
          ${toolsHtml ? '<div class="kym-head-tools">' + toolsHtml + '</div>' : ''}
        </div>`;
  }
  const midarMonthName = m => { const n = MID_MONTHS[m.getMonth()]; return n.charAt(0).toUpperCase() + n.slice(1); };
  function midarHeadHtml(allLen, coLen) {
    const m = _state.month || new Date();
    const SORTS = [['updated_desc', 'Nýlega breytt fyrst'], ['created_desc', 'Nýjast stofnað'], ['created_asc', 'Elst stofnað'], ['amount_desc', 'Hæsta upphæð'], ['amount_asc', 'Lægsta upphæð']];
    const tools = `
            <div class="kym-stepper">
              <button class="_ky-prev" type="button" aria-label="Fyrri mánuður" title="Fyrri mánuður">${MIC.prev}</button>
              <div class="ky-month kym-month">${esc(midarMonthName(m))} ${m.getFullYear()}</div>
              <button class="_ky-next" type="button" aria-label="Næsti mánuður" title="Næsti mánuður">${MIC.next}</button>
            </div>
            <select class="_ky-sort kym-select" title="Raða" aria-label="Raða">
              ${SORTS.map(([v, t]) => '<option value="' + v + '"' + (_state.sort === v ? ' selected' : '') + '>' + t + '</option>').join('')}
            </select>`;
    return midarHead('Innheimta · ' + esc(midarMonthName(m)) + ' ' + m.getFullYear(), 'Kröfu yfirlit',
      '<b>' + allLen + '</b> sölur · <b>' + coLen + '</b> fyrirtæki · ' + esc(midarNowStr()) + ' — krafa í heimabanka, safnað saman í lok mánaðar', tools);
  }
  // „ · á bið 1 (27.424 kr)“ — ósent sem er á bið er ekki í tölunni en hverfur ekki heldur (25.12.2026)
  function osentBidTexti() {
    const b = _state.osendarBid || [];
    return b.length ? ' · á bið ' + b.length + ' (' + fmtKr(b.reduce((a, s) => a + (parseFloat(s.samtals) || 0), 0)) + '), ekki með í tölunni' : '';
  }
  function midarExpCard(key, label, count, total, tone, sub, cgId) {
    const open = _state.expandCard === key;
    return '<button type="button" class="_ky-exp kym-exp kym-tone-' + tone + (open ? ' is-open' : '') + '" data-exp="' + key + '" aria-expanded="' + open + '" title="Smelltu til að sjá listann">' +
      '<span class="kym-exp-top"><span class="kym-lbl">' + esc(label) + ' · ' + count + '</span>' +
        (cgId ? '<span class="_ky-cg kym-cg" title="' + cgId + ' — reikni-auðkenni. Talan fer sjálfkrafa í Brunahólf → Skýrslur.">' + cgId + '</span>' : '') + '</span>' +
      '<span class="kym-mid">' + midarNum(total) + ' <small>kr</small></span>' +
      (sub ? '<span class="kym-exp-sub">' + esc(sub) + '</span>' : '') +
      '<span class="kym-exp-go">' + (open ? 'Fela listann' + MIC.chevronDown : 'Sýna kröfurnar' + MIC.chevron) + '</span>' +
    '</button>';
  }
  function midarKpiHtml(o) {
    const m = _state.month || new Date();
    const mName = MID_MONTHS[m.getMonth()];
    const cards = [
      midarExpCard('payday', 'Ógreiddar í Payday', o.paydayUnpaid.length, o.paydayUnpaidTotal, 'amber',
        'Með VSK' + (_state.paydayUnpaidAnVsk != null ? ' · án VSK ' + fmtKr(_state.paydayUnpaidAnVsk) : '') + ' · allir mánuðir', 'CG-S01'),
      o.paydayDrog.length ? midarExpCard('drog', 'Drög í Payday — ósend', o.paydayDrog.length, o.paydayDrogTotal, 'violet', 'Aðeins drög — sendu þau úr Payday', 'CG-S03') : '',
      midarExpCard('osendar', 'Ósendar kröfur', o.osendarRows.length, o.osendarTotal, 'blue',
        'Allir mánuðir' + (_state.forskodun ? ' · þar af úttektir ' + fmtKr(o.osendarRows.filter(s => (_state.forskodun.get(String(s.id)) || {}).source === 'uttekt').reduce((a, s) => a + (parseFloat(s.samtals) || 0), 0)) + ' (CG-S04)' : '') + osentBidTexti(), 'CG-S02'),
    ].filter(Boolean);
    return `
        <div class="kym-kpis kym-kpis--${cards.length + 1}">
          <section class="kym-hero" aria-label="Heildarkröfur í þessari sýn">
            <div class="kym-lbl">Heildarkröfur í sýn · ${o.allLen} sölur · ${o.coLen} fyrirtæki</div>
            <div class="kym-big">${midarNum(o.grandTotal)} <small>kr</small></div>
            <div class="kym-split" role="img" aria-label="Skipting: ${esc(mName)} ${esc(fmtKr(o.thisMonthTotal))}, eldra ${esc(fmtKr(o.olderTotal))}">
              ${o.thisMonthTotal > 0 ? '<i class="kym-seg-m" style="flex-grow:' + Math.round(o.thisMonthTotal) + '"></i>' : ''}${o.olderTotal > 0 ? '<i class="kym-seg-o" style="flex-grow:' + Math.round(o.olderTotal) + '"></i>' : ''}${(o.thisMonthTotal + o.olderTotal) > 0 ? '' : '<i class="kym-seg-none"></i>'}
            </div>
            <div class="kym-legend">
              <span><i class="kym-seg-m" aria-hidden="true"></i>${esc(mName.charAt(0).toUpperCase() + mName.slice(1))} <b>${esc(fmtKr(o.thisMonthTotal))}</b> · ${o.thisMonthLen} ${o.thisMonthLen === 1 ? 'krafa' : 'kröfur'}</span>
              <span><i class="kym-seg-o" aria-hidden="true"></i>Eldra ógreitt <b>${esc(fmtKr(o.olderTotal))}</b> · ${o.olderLen} ${o.olderLen === 1 ? 'krafa' : 'kröfur'}</span>
            </div>
          </section>
          ${cards.join('')}
          <aside class="kym-greidslur" aria-label="Síðustu greiðslur í Payday">${greidslurHtml()}</aside>
        </div>`;
  }
  // Sýnar-flipar sem samfelldur hnappaborði (sömu _ky-vf / data-vf og áður).
  function midarTabsHtml() {
    const tabs = VF_TABS.map(([k, label]) => {
      const on = (_state.viewFilter || 'krofur') === k;
      const txt = String(label).replace(/^[^A-Za-zÁÉÍÓÚÝÞÆÖÐáéíóúýþæöð]+/, '').trim();   // emoji-forskeytið burt
      return '<button class="_ky-vf kym-tab' + (on ? ' is-active' : '') + '" data-vf="' + k + '" type="button" role="tab" aria-selected="' + on + '">' + esc(txt) + '</button>';
    }).join('');
    return '<div class="kym-tabs" role="tablist" aria-label="Sýn">' + tabs + '</div>';
  }
  // „✉ Enginn póstur" — sía ofan á flipann: aðeins sendar kröfur sem hvorki fóru rafrænt né í pósti (sjá enginPosturSala).
  const EP_SKYRING = 'Sýnir aðeins sendar kröfur þar sem rafræna reikningnum var hafnað og enginn póstur fór („⚠ Fór ekki" / „⚠ Hafnað"), drög sem fóru aldrei og „⚠ Ekki rafrænt" án netfangs. Óstaðfest (Payday tók við) og kröfur frá því fyrir 14.09.2026 teljast ekki með.';
  function epChipHtml(klasi, stillt) {
    const on = !!_state.enginPostur;
    return '<button type="button" class="_ky-engpostur ' + klasi + (on ? ' is-on is-active' : '') + '" aria-pressed="' + on + '" title="' + esc(EP_SKYRING) + '"' + (stillt || '') + '>✉ Enginn póstur' + (_state.epN != null ? ' · ' + _state.epN : '') + '</button>';
  }
  function midarToolbarHtml() {
    return `
        <div class="kym-toolbar">
          ${midarTabsHtml()}
          <button class="_ky-sync kym-sync" type="button" title="Uppfæra úr Payday: sækja stöðu reikninga (drög / send / greitt) og merkja greiddar kröfur sjálfkrafa">${MIC.sync}<span>Sækja stöðu úr Payday</span></button>
          ${epChipHtml('kym-ep')}
          <label class="kym-search">${MIC.search}<input class="_ky-search" type="search" aria-label="Leita" placeholder="Leita (nafn · kt · R-nr)…" value="${esc(_state.search)}"></label>
        </div>
        <div class="kym-hint">${MIC.info}<span>Útistandandi kröfur per fyrirtæki sem þarf að setja í heimabankann. Merktu greitt með „Greitt" — eða „Sækja stöðu úr Payday" merkir greiddar sjálfkrafa.</span></div>`;
  }
  // 20.10.2026 (Agnar: „sýnir síðustu greiddu payday kröfur — eins og Brunahólf gerir"): fimm fastar raðir (sama hæð fyrir
  // og eftir sókn, ekkert hopp). 21.10.2026 (Agnar: „rosalega ljótt stórt bil þarna"): dálkurinn stóð hægra megin við
  // skýringarlínuna og ýtti „Per fyrirtæki" niður um sína hæð — nú er hann fjórða spjaldið í KPI-röðinni (midarKpiHtml),
  // sama hvíta spjald og Ógreiddar/Ósendar með grænni toppbrún, og skýringarlínan stendur ein í fullri breidd. Heimild: payday_invoices_slokk (spegill Payday, 372) með status PAID
  // og paid_date — nýjasta fyrst. Kreditreikningar eru ekki greiðslur og koma ekki hingað. Aðeins lestur; bilar hljóðlega (dálkurinn helst).
  const _gr = { rows: [], ts: 0, seq: 0 };
  function greidslurHtml() {
    const raðir = [0, 1, 2, 3, 4].map(i => {
      const x = _gr.rows[i];
      if (!x) return '<div class="kg-r"><span class="kg-d">—</span><span class="kg-n">&nbsp;</span><span class="kg-a">—</span></div>';
      const nafn = x.customer_name || '';
      const tit = (x.number ? 'Payday nr. ' + x.number + ' · ' : '') + nafn + ' · greitt ' + fmtDate(x.paid_date) + ' · ' + fmtKr(x.amount_total);
      return '<div class="kg-r" title="' + esc(tit) + '"><span class="kg-d">' + esc(fmtDate(x.paid_date)) + '</span><span class="kg-n">' + esc(nafn) + '</span><span class="kg-a">' + esc(fmtKr(x.amount_total)) + '</span></div>';
    }).join('');
    return '<div class="kg-h">Síðustu greiðslur · Payday</div>' + raðir;
  }
  async function saekjaGreidslur(force) {
    const SB = getSB(); if (!SB) return;
    if (!document.querySelector('#ky-main .kym-greidslur')) return;
    if (!force && Date.now() - _gr.ts < 20000) return;
    _gr.ts = Date.now();
    const seq = ++_gr.seq;
    try {
      const r = await SB.from('payday_invoices_slokk').select('number,customer_name,amount_total,paid_date')
        .eq('status', 'PAID').not('paid_date', 'is', null).not('amount_total', 'is', null)
        .order('paid_date', { ascending: false }).limit(40);
      if (seq !== _gr.seq) return;
      if (r.error) throw r.error;
      _gr.rows = (r.data || []).slice().sort((a, b) => String(b.paid_date).localeCompare(String(a.paid_date)) || (parseInt(b.number, 10) || 0) - (parseInt(a.number, 10) || 0)).slice(0, 5);
      const live = document.querySelector('#ky-main .kym-greidslur'); if (!live) return;
      const html = greidslurHtml();
      if (live.dataset.sig === html) return;       // ekkert breyttist → engin DOM-skrif
      live.dataset.sig = html; live.innerHTML = html;
    } catch (_) { _gr.ts = 0; }
  }
  const MID_SORT_LBL = { updated_desc: 'nýlega breytt efst', created_desc: 'nýjast stofnað efst', created_asc: 'elst stofnað efst', amount_desc: 'hæsta upphæð efst', amount_asc: 'lægsta upphæð efst' };
  function midarSectionHtml(shownLen, coLen, q, shownTotal) {
    const sub = _state.enginPostur
      ? shownLen + ' af ' + coLen + ' fyrirtækjum · aðeins kröfur sem hvorki fóru rafrænt né í pósti'
      : q
      ? shownLen + ' af ' + coLen + ' fyrirtækjum passa við „' + esc(_state.search) + '"'
      : coLen + ' fyrirtæki · ' + (MID_SORT_LBL[_state.sort] || MID_SORT_LBL.updated_desc);
    return '<div class="kym-section"><div><h2>Per fyrirtæki</h2><span>' + sub + '</span></div><b>' + midarNum(shownTotal) + ' <small>kr</small></b></div>';
  }
  const midarEmpty = txt => '<div class="kym-empty">' + txt + '</div>';
  function midarSkyrslaBtn(s) {
    const res = resolveSkyrsla(s);
    return res.found
      ? '<button type="button" class="_ky-skyrsla kym-doc is-found" data-id="' + s.id + '" title="' + skyrslaNafn(s) + ' ' + esc(res.year) + ' — opna og yfirfara áður en krafan er send (fylgir kröfunni sem viðhengi)">' + MIC.clip + '<span>Skýrsla</span></button>'
      : '<button type="button" class="_ky-skyrsla kym-doc is-missing" data-id="' + s.id + '" data-missing="1" title="' + esc(enginSkyrslaTexti(s, res)) + '">' + MIC.clip + '<span>Skýrsla</span></button>';
  }
  // ── Afhendingarstaða rafræna reikningsins (verk e2aa1b5b) — AÐEINS LESTUR, /api/rafraent-stada ──
  // Merki á senda kröfu: sent í pósti / hafnað / ekki rafrænt / óstaðfest, með því sem hægt er að gera. „Móttekið" er ekki til: engin
  // kvittun frá miðlara berst kerfinu. Bregðist sóknin stendur listinn óbreyttur (engin merki).
  const AFH_BUNKI = 100;
  function afhReitur(s) {
    return s.krafa_sent_at ? '<button type="button" class="_ky-afh" data-id="' + esc(s.id) + '" hidden></button>' : '';
  }
  function afhNetfang(s) {
    const f = s.customer_id ? (_state.fyrirtMap || {})[s.customer_id] : null;
    const b = s.customer_base_id ? (_state.baseMap || {})[s.customer_base_id] : null;
    return String(s.krafa_netfang || (f && f.netfang) || (b && b.netfang) || '').trim();
  }
  function afhMerki(v, s) {
    if (!v) return null;
    if (v.s === 'sent') {
      const d = new Date(v.at), t2 = n => String(n).padStart(2, '0'), dags = t2(d.getDate()) + '.' + t2(d.getMonth() + 1);
      return { texti: '✉ Sent ' + dags, litur: ['#0b6b3a', '#e3f4ea'], skyring: 'Reikningurinn var sendur í tölvupósti ' + dags + '.' + d.getFullYear() + '.\n\nEkki senda hann aftur nema viðskiptavinurinn biðji um það.' };
    }
    const netfang = afhNetfang(s);
    const senda = netfang
      ? 'Netfang er skráð (' + netfang + '): sendu reikninginn með „Senda".'
      : 'Finnist ekkert netfang: biddu um það, skráðu það á viðskiptavininn og sendu reikninginn með „Senda".';
    if (v.s === 'hafnad' && v.postur === true) return { texti: '✉ Fór í pósti', litur: ['#845400', '#fbf0d9'], skyring: 'Rafræna reikningnum var hafnað. Reikningurinn fór í tölvupósti.\n\nÞurfi viðskiptavinurinn rafrænt: sendu það handvirkt úr Payday.' };
    if (v.s === 'hafnad') return { texti: v.postur === false ? '⚠ Fór ekki' : '⚠ Hafnað', litur: ['#b42318', '#fbe4e1'], skyring: 'Rafræna reikningnum var hafnað' + (v.postur === false ? ' og enginn póstur fór — aðeins krafan er í bankanum.' : '.') + '\n\n' + senda };
    if (v.s === 'sleppt') return { texti: '⚠ Ekki rafrænt', litur: ['#845400', '#fbf0d9'], skyring: 'Viðskiptavinurinn hefur áður hafnað rafrænum reikningi, svo hann var ekki reyndur. Með skráðu netfangi fór reikningurinn í pósti, annars aðeins krafan.\n\n' + (netfang ? 'Netfang er nú skráð (' + netfang + '). Leiki vafi á að hann hafi borist: sendu hann með „Senda".' : senda) };
    if (v.s === 'bidur') return { texti: '⏳ Óstaðfest', litur: ['#3a4250', '#e8ecf2'], skyring: 'Payday tók við rafræna reikningnum, en kvittun um móttöku berst ekki til kerfisins.\n\nSjáðu „Saga" á reikningnum í Payday.' };
    return null; // drög hafa eigið merki; óþekkt fær ekkert
  }
  function teiknaAfhendingu(main) {
    const cache = _state.afh;
    if (!cache) return;
    main.querySelectorAll('._ky-afh[data-id]').forEach(el => {
      const s = (_state.all || []).find(x => String(x.id) === el.dataset.id);
      const m = s && afhMerki(cache.get(el.dataset.id), s);
      if (!m) return;
      el.textContent = m.texti;
      el.title = m.skyring;
      el.setAttribute('aria-label', 'Afhending ' + (s.num || '') + ': ' + m.texti.replace(/^\S+\s/, '') + ' — skýring');
      el.style.cssText = 'display:inline-block;align-self:flex-start;margin-top:3px;padding:2px 6px;border:0;border-radius:3px;min-height:24px!important;height:auto!important;min-width:0!important;width:auto!important;font:700 12px "IBM Plex Sans",system-ui,sans-serif;line-height:1.3;text-align:left;white-space:nowrap;cursor:pointer;color:' + m.litur[0] + ';background:' + m.litur[1];
      el.hidden = false;
      el.onclick = () => alert((s.num || '') + ' — afhending\n\n' + m.skyring);
    });
  }
  // Strax eftir „Senda": merkið víkur (ráðleggingin gæti verið orðin röng) og staðan er lesin upp á nýtt.
  function afhEftirSendingu(id) {
    const main = document.getElementById('ky-main');
    if (!main) return;
    main.querySelectorAll('._ky-afh[data-id="' + id + '"]').forEach(el => { el.hidden = true; el.style.display = 'none'; el.onclick = null; });
    _state.afh = null;
    _state.afhAlltSott = false;
    fyllaAfhendingu(main);
    if (_state.enginPostur) render();   // sían les stöðuna upp á nýtt og sendi reikningurinn dettur út af listanum
  }
  // „✉ Enginn póstur" (21.12.2026): kröfunni var HVORKI skilað rafrænt NÉ í pósti. Sömu merki og hér að ofan:
  // „⚠ Fór ekki" / „⚠ Hafnað" (rafræna reikningnum hafnað, enginn póstur), drög sem fóru aldrei, og „⚠ Ekki rafrænt" án netfangs.
  // „✉ Fór í pósti", „✉ Sent", „⏳ Óstaðfest" (Payday tók við) og eldra en 14.09.2026 (staða óþekkt) teljast EKKI með.
  function enginPosturSala(s) {
    if (!s || !s.krafa_sent_at) return false;
    const v = _state.afh && _state.afh.get(String(s.id));
    if (!v) return false;
    if (v.s === 'hafnad') return v.postur !== true;
    if (v.s === 'drog') return true;
    if (v.s === 'sleppt') return !afhNetfang(s);
    return false;
  }
  // Sækir afhendingarstöðuna fyrir ALLAR sendar kröfur sýnarinnar (ekki bara þær sem eru teiknaðar) og teiknar svo aftur.
  async function afhSaekjaAllt() {
    if (_state.afhAlltSott || _state.afhAlltIGangi) return;
    const rid = _state.req;
    _state.afhAlltIGangi = true;
    // Aldrei samstillt: er skyndiminnið þegar fullt klárast sóknin strax og render() kallaði á okkur inni í sér — innri teikningin
    // sýndi þá réttan lista og ytri teikningin skrifaði „Sæki…" yfir hann (mælt á lifandi síðu 21.12.2026).
    await Promise.resolve();
    const cache = _state.afh || (_state.afh = new Map());
    const ids = Array.from(new Set((_state.all || []).filter(s => s.krafa_sent_at).map(s => String(s.id)))).filter(id => !cache.get(id));
    let villa = false;
    try {
      for (let i = 0; i < ids.length; i += AFH_BUNKI) {
        const bunki = ids.slice(i, i + AFH_BUNKI);
        const r = await fetch('/api/rafraent-stada?ids=' + bunki.join(','), { credentials: 'same-origin' });
        const j = await r.json();
        if (!r.ok || !j.ok) throw new Error(j.error || ('HTTP ' + r.status));
        bunki.forEach(id => cache.set(id, (j.stada || {})[id] || null));
      }
    } catch (_) { villa = true; }
    _state.afhAlltIGangi = false;
    if (rid !== _state.req) return;   // ný sókn tók við — þessi á ekkert erindi lengur
    _state.afhAlltSott = !villa; _state.afhAlltVilla = villa;
    render();
  }
  async function fyllaAfhendingu(main) {
    const cache = _state.afh || (_state.afh = new Map());
    teiknaAfhendingu(main);
    const vantar = Array.from(new Set(Array.from(main.querySelectorAll('._ky-afh[data-id]'), el => el.dataset.id))).filter(id => !cache.has(id));
    vantar.forEach(id => cache.set(id, null)); // í sókn — næsta teikning spyr ekki aftur
    for (let i = 0; i < vantar.length; i += AFH_BUNKI) {
      const bunki = vantar.slice(i, i + AFH_BUNKI);
      try {
        const r = await fetch('/api/rafraent-stada?ids=' + bunki.join(','), { credentials: 'same-origin' });
        const j = await r.json();
        if (!r.ok || !j.ok) throw new Error(j.error || ('HTTP ' + r.status));
        bunki.forEach(id => cache.set(id, (j.stada || {})[id] || null));
        teiknaAfhendingu(main);
      } catch (e) {
        vantar.slice(i).forEach(id => cache.delete(id));
        console.warn('[166] afhendingarstaða', e && e.message);
        return;
      }
    }
  }

  function renderCompanyMidar(grp) {
    const sales = grp.sales.slice().sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''));
    const totalStr = String(Math.round(grp.sum));
    const sendableIds = sales.filter(isSendable).map(s => s.id);
    // 16.12.2026 (Agnar: „Center Hótel reikningarnir 2 eru báðir undir Klöpp"): kröfur eru flokkaðar á KENNITÖLU greiðanda, svo allir staðir
    // Center Hótel lenda í EINU spjaldi — en haus spjaldsins bar nafn fyrstu kröfunnar („… - Klöpp") og línurnar sýndu aðeins R-númer, svo
    // R-001636 (Miðgarður) leit út fyrir að vera Klapparreikningur. Nú ber spjald með fleiri en einum stað nafn greiðanda (sameiginlegt
    // forskeyti staðanna) og hver lína sýnir staðinn sem hún er fyrir.
    const stadaNofn = Array.from(new Set(sales.map(s => String(s.customer_nafn || '').trim()).filter(Boolean)));
    const fleiriStadir = stadaNofn.length > 1;
    let hausNafn = grp.display;
    if (fleiriStadir) {
      const forskeyti = Array.from(new Set(stadaNofn.map(n => n.split(' - ')[0].trim())));
      hausNafn = forskeyti.length === 1 ? forskeyti[0] : (((_state.baseMap || {})[(sales[0] || {}).customer_base_id] || {}).nafn || grp.display);
    }
    const ident = companyIdentity(fleiriStadir ? Object.assign({}, grp, { display: hausNafn }) : grp);
    const ag = midarAging(sales);
    const rows = sales.map(s => {
      const da = daysAgo(s.created_at);
      const k = midarAgeKind(da || 0);
      const isDraft = !!(_state.paydayDraftIds && s.dk_invoice_id && _state.paydayDraftIds.has(String(s.dk_invoice_id)));
      const sent = !!s.krafa_sent_at;
      const paid = !!s.paid_at;
      return `
            <div class="kym-row">
              ${isSendable(s)
                ? `<input type="checkbox" class="_ky-pick kym-pick" data-id="${s.id}" data-amount="${Math.round(parseFloat(s.samtals) || 0)}" aria-label="Velja kröfu ${esc(s.num || '')} í Payday-sendingu" title="Velja kröfu í Payday-sendingu">`
                : '<span class="kym-pick-sp" aria-hidden="true"></span>'}
              <div class="kym-num"><b>${esc(s.num || '')}</b><time datetime="${esc(String(s.created_at || '').slice(0, 10))}">${fmtDate(s.created_at)}</time>${fleiriStadir ? '<small class="kym-stadur" title="' + esc(s.customer_nafn || '') + '">' + esc(String(s.customer_nafn || '').replace(/^.*? - /, '')) + '</small>' : ''}${afhReitur(s)}</div>
              <span class="kym-age kym-age-${k}">${da == null ? '—' : (da === 0 ? 'í dag' : da + ' d.')}</span>
              <div class="kym-docs">
                <button type="button" class="_ky-email kym-doc" data-id="${s.id}" title="Senda reikning og/eða úttektarskýrslu í tölvupósti">${MIC.mail}<span>Senda</span></button>
                <button type="button" class="_ky-view-invoice kym-doc" data-id="${s.id}" title="Skoða / prenta reikning">${MIC.print}<span>Reikningur</span></button>
                ${midarSkyrslaBtn(s)}
              </div>
              <button type="button" class="_ky-sky kym-sky${(s.krafa_note || '').trim() ? ' has' : ''}" data-id="${s.id}" title="${(s.krafa_note || '').trim() ? 'Skýring — öll sagan á bak við þessa kröfu' : 'Engin skýring skráð — smelltu til að skrifa'}" aria-label="Skýring ${esc(s.num || '')}">ℹ</button>
              <input class="_ky-note kym-note" data-id="${s.id}" value="${esc(s.krafa_note || '')}" placeholder="minnispunktur (t.d. senda í tölvupósti · finna netfang)…" title="Minnispunktur fyrir þessa kröfu — eigin reitur (ekki athugasemd reikningsins). Vistast sjálfkrafa." aria-label="Minnispunktur ${esc(s.num || '')}">
              <span class="kym-amt">${fmtKr(s.samtals)}</span>
              ${isDraft ? '<span class="ky-drog-pill kym-drog" title="Aðeins drög í Payday — krafan hefur ekki farið til kúnna. Sendu hana úr Payday.">Drög í Payday</span>' : ''}
              <button type="button" class="_ky-krafa-toggle kym-krafa${sent ? ' is-on' : ''}" data-id="${s.id}"${sent ? ' data-on="1"' : ''} aria-pressed="${sent}" title="${esc(sent ? ('Krafa send ' + fmtDate(s.krafa_sent_at) + ' — smelltu til að afhaka') : 'Senda kröfu í Payday (drag)')}">${sent ? MIC.check : MIC.bank}<span>${sent ? 'Krafa send' : 'Senda kröfu'}</span></button>
              <button type="button" class="_ky-mark-paid kym-paid${paid ? ' is-on' : ''}" data-id="${s.id}"${paid ? ' data-on="1"' : ''} aria-pressed="${paid}" title="${esc(paid ? ('Greitt ' + fmtDate(s.paid_at) + ' — smelltu til að afhaka') : 'Merkja sem greitt')}">${MIC.check}<span>${paid ? 'Greitt ' + fmtDate(s.paid_at) : 'Greitt'}</span></button>
              <div class="kym-more">
                <button type="button" class="kym-more-btn" aria-haspopup="menu" aria-expanded="false" aria-label="Fleiri aðgerðir — ${esc(s.num || '')}" title="Breyta · Ný sala · Afturkalla · Bakfæra" onclick="window.KyMidar&&KyMidar.more(event)">${MIC.dots}</button>
                <div class="kym-menu" role="menu" aria-label="Aðgerðir fyrir ${esc(s.num || '')}" hidden>
                  <button type="button" role="menuitem" class="_ky-open-editor kym-mi" data-num="${esc(s.num)}" title="Breyta reikningnum — sendur reikningur fer í breytingaham (afturkallað í Payday og kreditfært við staðfestingu)">${MIC.edit}Breyta sölu</button>
                  <button type="button" role="menuitem" class="_ky-nyjan kym-mi" data-kt="${esc(s.customer_kt || '')}" data-nafn="${esc(s.customer_nafn || '')}" title="Ný sala fyrir þennan viðskiptavin (opnar Sölu með kt tilbúið)">${MIC.plus}Ný sala fyrir viðskiptavin</button>
                  <div class="kym-mi-sep" role="separator"></div>
                  ${s.dk_invoice_id ? `<button type="button" role="menuitem" class="_ky-afturkalla kym-mi kym-mi--warn" data-id="${s.id}" title="Afturkalla kröfuna í Payday (fella niður kröfu + reikning)">${MIC.ban}Afturkalla í Payday</button>` : ''}
                  <button type="button" role="menuitem" class="_ky-kredit kym-mi kym-mi--danger" data-id="${s.id}" title="Bakfæra (kreditfæra) reikninginn">${MIC.undo}Bakfæra (kreditreikningur)</button>
                </div>
              </div>
            </div>`;
    }).join('');
    return `
      <section class="kym-co kym-co-${ag.kind}">
        <div class="kym-co-head">
          ${sendableIds.length
            ? `<input type="checkbox" class="_ky-pick-co kym-pick" data-ids="${sendableIds.join(',')}" aria-label="Velja allar ósendar kröfur hjá ${esc(grp.display)}" title="Velja allar ósendar kröfur hjá ${esc(grp.display)}">`
            : ''}
          <div class="kym-co-info">
            <div class="kym-co-name"><strong class="kym-co-nm">${ident.nameHtml}</strong><small class="kym-co-meta">${ident.metaHtml}</small></div>
            <div class="kym-co-age">${ag.bar}<span>${sales.length} ${sales.length === 1 ? 'krafa' : 'kröfur'}${fleiriStadir ? ' · ' + stadaNofn.length + ' staðir' : ''}${grp.olderSum > 0 ? ' · <span class="kym-older">eldra: ' + fmtKr(grp.olderSum) + '</span>' : ''} · elsta <b class="kym-ink-${ag.kind}">${esc(ag.label)}</b></span></div>
          </div>
          <div class="kym-co-sum"><span>Krafa</span><b>${midarNum(grp.sum)} <small>kr</small></b></div>
          <button class="_ky-copy-total kym-icon" data-value="${esc(totalStr)}" type="button" aria-label="Afrita upphæð" title="Afrita upphæð">${MIC.copy}</button>
        </div>
        <div class="kym-rows">${rows}</div>
      </section>`;
  }
  // „Sést hvergi" (renderHvergi) fær sama haus og flipaborða, svo flipaskipti
  // skipti ekki um útlit. Hlutirnir sem hún teiknar sjálf (_hv-row) eru óbreyttir.
  function midarHvergiTopHtml(felog, nofn, felogKr, nofnKr, sottN) {
    const n = felog.length + nofn.length;
    const stat = (tone, label, val, sub) =>
      '<section class="kym-stat kym-tone-' + tone + '"><span class="kym-lbl">' + label + '</span><span class="kym-mid">' + val + '</span>' +
      (sub ? '<span class="kym-exp-sub">' + sub + '</span>' : '') + '</section>';
    return midarHead('Innheimta · Allir mánuðir', 'Sést hvergi',
        'Ógreidd, ósend vinna sem hinar fjórar sýnirnar geta aldrei sýnt — þær sía hart á greitt_med = „reikningur"', '') + `
        <div class="kym-kpis kym-kpis--3">
          <section class="kym-hero" aria-label="Samtals ósýnilegt">
            <div class="kym-lbl">Samtals ósýnilegt · ${n} sölur · allir mánuðir</div>
            <div class="kym-big">${midarNum(felogKr + nofnKr)} <small>kr</small></div>
            <div class="kym-split" aria-hidden="true">${felogKr > 0 ? '<i class="kym-seg-o" style="flex-grow:' + Math.round(felogKr) + '"></i>' : ''}${nofnKr > 0 ? '<i class="kym-seg-m" style="flex-grow:' + Math.round(nofnKr) + '"></i>' : ''}${(felogKr + nofnKr) > 0 ? '' : '<i class="kym-seg-none"></i>'}</div>
            <div class="kym-legend">
              <span><i class="kym-seg-o" aria-hidden="true"></i>Félög <b>${esc(fmtKr(felogKr))}</b> · ${felog.length} sölur</span>
              <span><i class="kym-seg-m" aria-hidden="true"></i>Nöfn / staðgreitt <b>${esc(fmtKr(nofnKr))}</b> · ${nofn.length} sölur</span>
            </div>
          </section>
          ${stat('amber', 'Félög · ' + felog.length, midarNum(felogKr) + ' <small>kr</small>', 'Eiga erindi í kröfu')}
          ${stat('steel', 'Nöfn / staðgreitt · ' + nofn.length, midarNum(nofnKr) + ' <small>kr</small>', 'Líklega afgreitt yfir borðið')}
          ${stat('green', 'Merkt „Sótt" í texta', sottN + ' <small>af ' + n + '</small>', 'Frjáls texti — lesið, aldrei skrifað')}
        </div>
        <div class="kym-toolbar">
          ${midarTabsHtml()}
          <button class="_hv-reload kym-btn" type="button" title="Endurhlaða listann">${MIC.sync}<span>Endurhlaða</span></button>
        </div>`;
  }

  // ⋯ valmyndin — sama mynstur og afhendingarmiðarnir (389): ein opin í einu,
  // lokast við smell utan hennar, Escape eða þegar liður er valinn.
  (function () {
    let openWrap = null;
    function close(focusBack) {
      if (!openWrap) return;
      const w = openWrap; openWrap = null;
      const m = w.querySelector('.kym-menu'); const b = w.querySelector('.kym-more-btn');
      if (m) m.hidden = true;
      w.classList.remove('is-open', 'is-up');
      const co = w.closest('.kym-co'); if (co) co.classList.remove('kym-lift');
      if (b) { b.setAttribute('aria-expanded', 'false'); if (focusBack) try { b.focus({ preventScroll: true }); } catch (_) {} }
    }
    document.addEventListener('pointerdown', e => { if (openWrap && !openWrap.contains(e.target)) close(false); }, true);
    document.addEventListener('keydown', e => {
      if (!openWrap) return;
      if (e.key === 'Escape') { e.preventDefault(); close(true); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const items = Array.from(openWrap.querySelectorAll('.kym-menu button'));
        if (!items.length) return;
        let i = items.indexOf(document.activeElement);
        i = e.key === 'ArrowDown' ? (i + 1) % items.length : (i <= 0 ? items.length - 1 : i - 1);
        items[i].focus(); e.preventDefault();
      }
    }, true);
    document.addEventListener('click', e => {
      const it = e.target && e.target.closest ? e.target.closest('.kym-menu button') : null;
      if (it && openWrap && openWrap.contains(it)) setTimeout(() => close(false), 0);   // handler liðarins keyrir fyrst
    });
    window.KyMidar = {
      more(ev) {
        const btn = ev && ev.currentTarget;
        const wrap = btn && btn.closest('.kym-more');
        if (!wrap) return;
        if (openWrap === wrap) { close(true); return; }
        close(false);
        const m = wrap.querySelector('.kym-menu');
        if (!m) return;
        m.hidden = false;
        wrap.classList.add('is-open');
        btn.setAttribute('aria-expanded', 'true');
        // .kym-co er container-query-ílát → eigið stöflunarsamhengi; án lyftingar
        // málaði NÆSTA fyrirtækjaspjald yfir valmynd neðstu línunnar.
        const co = wrap.closest('.kym-co'); if (co) co.classList.add('kym-lift');
        // Opnast upp ef ekki er pláss niður (neðst á skjánum eða undir bunkastikunni).
        const r = btn.getBoundingClientRect();
        const bb = document.getElementById('ky-bulkbar');
        const reserve = (bb && bb.offsetHeight) || 0;
        if (r.bottom + m.offsetHeight + 12 + reserve > window.innerHeight) wrap.classList.add('is-up');
        openWrap = wrap;
        const first = m.querySelector('button');
        if (first) try { first.focus({ preventScroll: true }); } catch (_) {}
      },
      close: () => close(false),
    };
  })();
  function injectMidarStyle() {
    if (document.getElementById('ky-midar-css')) return;
    if (!document.getElementById('ky-midar-font')) {
      const lf = document.createElement('link');
      lf.id = 'ky-midar-font'; lf.rel = 'stylesheet';
      lf.href = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@600;700&family=JetBrains+Mono:wght@500;700&family=Playfair+Display:wght@700;800&display=swap';
      (document.head || document.documentElement).appendChild(lf);
    }
    const V = 'html body #view-krofu-yfirlit ';
    const MONO = '"JetBrains Mono",ui-monospace,monospace';
    const DISPLAY = '"Playfair Display",Georgia,serif';
    const METAL = 'radial-gradient(90% 80% at 12% 0%,rgba(148,163,184,.16) 0%,rgba(15,23,42,0) 60%),radial-gradient(70% 70% at 92% 100%,rgba(59,130,246,.08) 0%,transparent 65%),linear-gradient(180deg,#121621 0%,#0b0e15 58%,#080a0f 100%)';
    const METAL_BTN = 'linear-gradient(180deg,#3d4048 0%,#1c1e23 100%)';
    const SILVER = 'linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%)';
    const GREEN = 'linear-gradient(145deg,#010d05 0%,#06331a 20%,#0e5a2e 43%,#16783f 53%,#073a1d 74%,#010f06 100%)';
    const SEG = {
      m: 'linear-gradient(180deg,#e2e6ec 0%,#8f98a8 40%,#555d6b 60%,#737c8b 100%)',
      o: 'linear-gradient(180deg,#ffe0a0 0%,#e0a93e 40%,#935f0d 60%,#b27b1c 100%)',
      g: 'linear-gradient(180deg,#7fe0a8 0%,#23a35a 40%,#0b5a2e 60%,#137a41 100%)',
      a: 'linear-gradient(180deg,#ffe0a0 0%,#e0a93e 40%,#935f0d 60%,#b27b1c 100%)',
      r: 'linear-gradient(180deg,#ff9d95 0%,#e25555 40%,#971515 60%,#b52020 100%)',
    };
    const css = [
      // haus. 25.12.2026 (bb05f981): á eigin málmplötu. Titillinn treysti á dökka hallann efst á síðunni, en greiðsluröndin fyrir ofan ýtir
      // honum niður á ljósa stálið (mælt í 1440 px: „Innheimta“ 1,6:1, undirlínan 2,1:1). Í ≤ 1100 px ræður 399.
      V + '.kym-head{display:flex;align-items:flex-end;justify-content:space-between;gap:24px;flex-wrap:wrap;margin:6px 0 14px;padding:12px 16px;background:' + METAL + ';border:1px solid rgba(255,255,255,.10);border-radius:4px;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 14px 30px -14px rgba(0,0,0,.8);-webkit-font-smoothing:antialiased}',
      V + '.kym-head-left{display:flex;flex-direction:column;gap:6px;min-width:0}',
      V + '.kym-kicker{display:flex;align-items:center;gap:10px;font-family:' + MONO + ';font-size:11px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:#f0584c}',
      V + '.kym-kicker i{width:26px;height:2px;background:#f0584c}',
      V + '.kym-title{margin:0!important;font-family:' + DISPLAY + '!important;font-size:44px!important;font-weight:800!important;line-height:1!important;letter-spacing:-.02em!important;color:#fff!important;text-shadow:0 2px 8px rgba(0,0,0,.45)!important}',
      V + '.kym-sub{font-family:' + MONO + ';font-size:12.5px;color:#d5dbe6}',
      V + '.kym-sub b{color:#fff}',
      V + '.kym-head-tools{display:flex;align-items:center;gap:10px}',
      V + '.kym-stepper{display:flex;align-items:stretch;height:40px;border:1px solid #000;border-radius:3px;overflow:hidden;background:' + METAL_BTN + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 2px 6px rgba(0,0,0,.45)}',
      V + '.kym-stepper button{width:40px!important;height:auto!important;display:flex;align-items:center;justify-content:center;padding:0!important;border:0!important;border-radius:0!important;background:transparent!important;color:#eef1f4!important;cursor:pointer;box-shadow:none!important}',
      V + '.kym-stepper button:first-child{border-right:1px solid #000!important}' + V + '.kym-stepper button:last-child{border-left:1px solid #000!important}',
      V + '.kym-stepper button:hover{background:rgba(255,255,255,.08)!important}',
      V + '.kym-month{display:flex;align-items:center;padding:0 16px!important;min-width:0!important;font-family:' + MONO + '!important;font-size:12px!important;font-weight:700!important;letter-spacing:.12em;text-transform:uppercase;color:#fff!important}',
      V + '.kym-select{height:40px!important;padding:0 12px!important;border:1px solid #000!important;border-radius:3px!important;background:' + METAL_BTN + '!important;color:#eef1f4!important;font:600 13px "IBM Plex Sans",system-ui,sans-serif!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 2px 6px rgba(0,0,0,.45)!important;cursor:pointer}',
      V + '.kym-select option{color:#11141c;background:#fff}',
      // lykiltölur
      V + '.kym-kpis{display:grid;grid-template-columns:minmax(0,2fr) repeat(2,minmax(0,1fr));gap:12px;margin-bottom:14px}',
      V + '.kym-kpis--3{grid-template-columns:minmax(0,2fr) repeat(3,minmax(0,1fr))}',
      V + '.kym-hero{display:flex;flex-direction:column;gap:12px;padding:18px 22px;background:' + METAL + ';border:1px solid rgba(255,255,255,.10);border-top:3px solid #f0584c;border-radius:4px;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 14px 30px -14px rgba(0,0,0,.8);-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;text-rendering:optimizeLegibility}',
      V + '.kym-lbl{font-family:' + MONO + ';font-size:10.5px;font-weight:700;letter-spacing:.14em;text-transform:uppercase}',
      V + '.kym-hero .kym-lbl{color:#f0584c}',
      V + '.kym-big{font-family:' + DISPLAY + ';font-size:46px;font-weight:800;line-height:1;letter-spacing:-.02em;color:#fff;text-shadow:0 1px 0 rgba(0,0,0,.6)}',
      V + '.kym-big small{font-size:18px;font-weight:700;color:#aeb6c4}',
      V + '.kym-split{display:flex;gap:3px;height:8px}' + V + '.kym-split i{flex-basis:0;min-width:4px;border-radius:2px}',
      V + '.kym-legend{display:flex;flex-wrap:wrap;gap:6px 26px;font-family:' + MONO + ';font-size:12px;color:#d5dbe6}',
      V + '.kym-legend span{display:inline-flex;align-items:center;gap:8px;color:#d5dbe6}' + V + '.kym-legend b{color:#fff}',
      V + '.kym-legend i{width:9px;height:9px;border-radius:1px}',
      V + '.kym-seg-m{background:' + SEG.m + '}' + V + '.kym-seg-o{background:' + SEG.o + '}' + V + '.kym-seg-none{flex-grow:1;background:rgba(255,255,255,.12)}',
      V + '.kym-exp{position:relative;display:flex;flex-direction:column;align-items:stretch;gap:8px;padding:16px 18px!important;text-align:left;background:#fff!important;border:0!important;border-top:3px solid var(--kym-tone)!important;border-radius:2px!important;box-shadow:0 10px 24px -16px rgba(0,0,0,.5)!important;font:inherit;color:#11141c;cursor:pointer}',
      V + '.kym-exp:hover{box-shadow:0 0 0 1px var(--kym-tone),0 10px 24px -16px rgba(0,0,0,.5)!important}',
      V + '.kym-exp.is-open{box-shadow:inset 0 0 0 2px var(--kym-tone),0 10px 24px -16px rgba(0,0,0,.5)!important}',
      V + '.kym-tone-amber{--kym-tone:#e0a93e;--kym-ink:#845400}' + V + '.kym-tone-blue{--kym-tone:#2563eb;--kym-ink:#1d4ed8}' + V + '.kym-tone-violet{--kym-tone:#7c3aed;--kym-ink:#5b21b6}',
      V + '.kym-exp-top{display:flex;align-items:center;justify-content:space-between;gap:10px}',
      V + '.kym-exp .kym-lbl{color:var(--kym-ink)}',
      V + '.kym-cg{font-family:' + MONO + ';font-size:10px;color:#6b7483;border:1px solid #d7dbe2;border-radius:2px;padding:0 4px}',
      V + '.kym-mid{font-family:' + DISPLAY + ';font-size:30px;font-weight:800;line-height:1.05;letter-spacing:-.02em;color:#11141c}',
      V + '.kym-mid small{font-size:14px;color:#6b7483}',
      V + '.kym-exp-sub{font-size:12px;color:#5b6472;line-height:1.4}',
      V + '.kym-exp-go{margin-top:auto;align-self:flex-start;display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 12px;border:1px solid rgba(20,24,34,.16);border-radius:3px;background:' + SILVER + ';color:#3a4250;font-size:12.5px;font-weight:600}',
      // síur + leit
      V + '.kym-toolbar{display:flex!important;align-items:center;gap:10px!important;flex-wrap:wrap;margin-bottom:8px!important}',
      V + '.kym-tabs{display:flex;align-items:stretch;height:40px;border:1px solid rgba(20,24,34,.22);border-radius:3px;overflow:hidden;background:' + SILVER + ';box-shadow:0 6px 16px -12px rgba(0,0,0,.5)}',
      V + '.kym-tab{padding:0 16px!important;border:0!important;border-radius:0!important;background:transparent!important;color:#3a4250!important;font:600 13px "IBM Plex Sans",system-ui,sans-serif!important;cursor:pointer;box-shadow:none!important}',
      V + '.kym-tab+.kym-tab{border-left:1px solid rgba(20,24,34,.14)!important}',
      V + '.kym-tab.is-active{background:' + METAL + '!important;color:#fff!important}',
      V + '.kym-tab:not(.is-active):hover{background:rgba(255,255,255,.6)!important}',
      V + '.kym-sync{height:40px;display:inline-flex;align-items:center;gap:8px;padding:0 14px;border:1px solid rgba(52,168,98,.55);border-radius:3px;background:' + GREEN + ';color:#fff;font:700 13px "IBM Plex Sans",system-ui,sans-serif;text-shadow:0 1px 1px rgba(0,0,0,.55);box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 0 14px -5px rgba(22,140,72,.65);cursor:pointer}',
      V + '.kym-sync:hover{filter:brightness(1.2)}',
      V + '.kym-ep{height:40px;display:inline-flex;align-items:center;gap:6px;padding:0 14px;border:1px solid #b42318;border-radius:3px;background:#fff;color:#b42318;font:700 13px "IBM Plex Sans",system-ui,sans-serif;cursor:pointer;white-space:nowrap}',
      V + '.kym-ep:hover{background:#fbe4e1}',
      V + '.kym-ep.is-on{background:#b42318;color:#fff}',
      V + '.kym-search{flex:1 1 220px;display:flex;align-items:center;gap:9px;height:40px;padding:0 12px;background:#eef1f6;border:1px solid rgba(20,24,34,.18);border-radius:3px;box-shadow:inset 0 2px 5px rgba(0,0,0,.14);color:#5b6472}',
      V + '.kym-search input{flex:1;min-width:0;height:auto!important;padding:0!important;border:0!important;background:transparent!important;box-shadow:none!important;font:400 13px "IBM Plex Sans",system-ui,sans-serif!important;color:#11141c!important;outline:none}',
      V + '.kym-hint{display:flex!important;align-items:center;gap:8px;margin:0 2px 16px!important;padding:0!important;background:transparent!important;border:0!important;box-shadow:none!important;font-size:12.5px!important;color:#1f2530!important}',
      V + '.kym-hint svg{flex:none;color:#3a4250}',
      // síðustu greiðslur úr Payday — dálkur hægra megin við skýringarlínuna (20.10.2026)
      // síðustu greiðslur úr Payday — fjórða spjaldið í KPI-röðinni (21.10.2026), sama umgjörð og .kym-exp með grænni toppbrún
      V + '.kym-kpis--4{grid-template-columns:minmax(0,2fr) repeat(4,minmax(0,1fr))}',
      V + '.kym-greidslur{display:flex;flex-direction:column;min-width:0;box-sizing:border-box;overflow:hidden;padding:16px 18px 10px;background:#fff;border-top:3px solid #16783f;border-radius:2px;box-shadow:0 10px 24px -16px rgba(0,0,0,.5)}',
      V + '.kym-greidslur .kg-h{margin:0 0 8px;font:700 10.5px/1.2 ' + MONO + ';letter-spacing:.14em;text-transform:uppercase;color:#0b6b3a}',
      V + '.kym-greidslur .kg-r{display:grid;grid-template-columns:72px minmax(0,1fr) auto;gap:8px;align-items:baseline;padding:4px 0;min-height:22px;box-sizing:border-box;border-top:1px solid rgba(20,24,34,.08);font-size:12px;line-height:14px;color:#2b313c}',
      V + '.kym-greidslur .kg-r:first-of-type{border-top:0}',
      V + '.kym-greidslur .kg-d{font-family:' + MONO + ';font-size:11px;color:#525b6b;white-space:nowrap}',
      V + '.kym-greidslur .kg-n{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      V + '.kym-greidslur .kg-a{font-family:' + MONO + ';font-weight:600;color:#0b6b3a;text-align:right;white-space:nowrap}',
      // fyrirtækin
      V + '.kym-co{margin-bottom:10px;background:#fff;border-top:3px solid var(--kym-rule,#8a93a3);border-radius:2px;box-shadow:0 1px 1px rgba(15,20,30,.2),0 10px 22px -14px rgba(15,20,30,.45);container-type:inline-size}',
      // Græn rönd tekin af (Agnar 02.10.2026) — nýjar kröfur fá hlutlausa stálrönd; gult/rautt eru einu merkin.
      V + '.kym-co-a{--kym-rule:#e0a93e}' + V + '.kym-co-r{--kym-rule:#c92a2a}',
      V + '.kym-co-head{display:flex;align-items:center;gap:16px;padding:14px 18px 12px;border-bottom:1px solid #edf0f4}',
      V + '.kym-co-info{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:5px}',
      V + '.kym-co-name{display:flex;align-items:baseline;gap:12px;min-width:0;flex-wrap:wrap}',
      V + '.kym-co-nm{font-size:16px;font-weight:600;color:#11141c}',
      // Playfair ber gamaldags tölustafi (3/5/7 niður fyrir línu) — upphæðir í línutölum.
      V + '.kym-big,' + V + '.kym-mid,' + V + '.kym-co-sum b,' + V + '.kym-section b,' + V + '.kym-hvsec-h b{font-variant-numeric:lining-nums tabular-nums}',
      V + '.kym-co-nm a{color:#11141c!important;text-decoration:none!important;border-bottom:1px dotted #8a93a3!important}',
      V + '.kym-co-meta{font-family:' + MONO + ';font-size:11.5px;color:#5b6472}',
      V + '.kym-co-age{display:flex;align-items:center;gap:12px;font-size:12px;color:#5b6472}',
      V + '.kym-agebar{display:flex;gap:2px;width:180px;height:5px}' + V + '.kym-agebar i{flex-basis:0;min-width:3px;border-radius:1px}',
      V + '.kym-seg-g{background:' + SEG.g + '}' + V + '.kym-seg-a{background:' + SEG.a + '}' + V + '.kym-seg-r{background:' + SEG.r + '}',
      V + '.kym-older{color:#845400}',
      V + '.kym-ink-g{color:#0b6b3a}' + V + '.kym-ink-a{color:#845400}' + V + '.kym-ink-r{color:#b42318}',
      V + '.kym-co-sum{display:flex;flex-direction:column;align-items:flex-end;text-align:right}',
      V + '.kym-co-sum span{font-family:' + MONO + ';font-size:10px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:#6b7483}',
      V + '.kym-co-sum b{font-family:' + DISPLAY + ';font-size:26px;font-weight:800;line-height:1.05;color:#11141c}',
      V + '.kym-co-sum small{font-size:13px;color:#6b7483}',
      V + '.kym-icon{flex:none;width:38px;height:38px;display:flex;align-items:center;justify-content:center;padding:0;border:1px solid rgba(20,24,34,.16);border-radius:3px;background:' + SILVER + ';color:#3a4250;cursor:pointer}',
      V + '.kym-pick{flex:none;width:17px!important;height:17px!important;margin:0;accent-color:#c92a2a;cursor:pointer}',
      V + '.kym-pick-sp{flex:none;width:17px}',
      V + '.kym-row{display:flex;align-items:center;gap:12px;padding:10px 18px;border-top:1px solid #f3f5f8}',
      V + '.kym-row:first-child{border-top:0}',
      V + '.kym-num{flex:none;width:100px;display:flex;flex-direction:column;line-height:1.25}',
      V + '.kym-num b{font-family:' + MONO + ';font-size:13px;font-weight:700;color:#11141c}',
      V + '.kym-num time{font-family:' + MONO + ';font-size:11px;color:#5b6472}',
      V + '.kym-num .kym-stadur{font-size:11px;font-weight:600;color:#1f3a5f;max-width:100px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      V + '.kym-age{flex:none;min-width:52px;text-align:center;font-family:' + MONO + ';font-size:11px;font-weight:700;padding:3px 6px;border-radius:2px}',
      V + '.kym-age-g{background:#e3f4ea;color:#0b6b3a}' + V + '.kym-age-a{background:#fbf0d9;color:#845400}' + V + '.kym-age-r{background:#fbe4e1;color:#b42318}',
      V + '.kym-docs{flex:none;display:flex;align-items:stretch;height:34px;border:1px solid rgba(20,24,34,.16);border-radius:3px;overflow:hidden;background:linear-gradient(180deg,#fdfdfe 0%,#e8ebf1 100%)}',
      V + '.kym-doc{display:inline-flex;align-items:center;gap:6px;padding:0 11px;border:0;border-radius:0;background:transparent;color:#3a4250;font:600 12px "IBM Plex Sans",system-ui,sans-serif;cursor:pointer;white-space:nowrap}',
      V + '.kym-doc+.kym-doc{border-left:1px solid rgba(20,24,34,.12)}',
      V + '.kym-doc:hover{background:rgba(255,255,255,.7)}',
      V + '.kym-doc.is-found{color:#0b6b3a}' + V + '.kym-doc.is-missing{color:#5b6472}' + V + '.kym-doc.is-missing svg{opacity:.5}',
      V + '.kym-note{flex:1 1 140px;min-width:80px;height:auto!important;padding:2px 4px 3px!important;border:0!important;border-bottom:1px dashed #cfd5de!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;font:400 12.5px "IBM Plex Sans",system-ui,sans-serif!important;color:#2b313c!important;outline:none}',
      V + '.kym-note:focus,' + V + '.kym-note:hover:focus{border:0!important;border-bottom:1px solid #c92a2a!important;background:#fbfcfe!important}',
      V + '.kym-note::placeholder{color:#8a93a3}',
      V + '.kym-amt{flex:none;width:104px;text-align:right;font-family:' + MONO + ';font-size:13.5px;font-weight:700;color:#11141c;white-space:nowrap}',
      V + '.kym-drog{flex:none;display:inline-flex;align-items:center;height:24px;padding:0 8px;border-radius:2px;background:#f1ecfb;border:1px solid #d9cdf5;color:#5b21b6;font-family:' + MONO + ';font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;white-space:nowrap}',
      V + '.kym-krafa,' + V + '.kym-paid{flex:none;height:34px;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:0 12px;border-radius:3px;font:700 12px "IBM Plex Sans",system-ui,sans-serif;white-space:nowrap;cursor:pointer}',
      V + '.kym-krafa{min-width:126px;border:1px solid #000;background:' + METAL_BTN + ';color:#eef1f4}',
      V + '.kym-paid{border:1px solid rgba(20,24,34,.16);background:' + SILVER + ';color:#0b6b3a}',
      V + '.kym-krafa.is-on,' + V + '.kym-paid.is-on{border-color:rgba(52,168,98,.55);background:' + GREEN + ';color:#fff;text-shadow:0 1px 1px rgba(0,0,0,.5)}',
      V + '.kym-krafa:hover,' + V + '.kym-paid:hover{filter:brightness(1.12)}',
      V + '.kym-krafa:disabled{opacity:.6;cursor:wait}',
      V + '.kym-more{position:relative;flex:none}',
      V + '.kym-more-btn{width:34px;height:34px;display:flex;align-items:center;justify-content:center;padding:0;border:1px solid rgba(20,24,34,.16);border-radius:3px;background:' + SILVER + ';color:#3a4250;cursor:pointer}',
      V + '.kym-more.is-open .kym-more-btn{border-color:#000;background:' + METAL_BTN + ';color:#fff}',
      V + '.kym-menu{position:absolute;top:40px;right:0;z-index:60;width:248px;box-sizing:border-box;display:flex;flex-direction:column;gap:2px;padding:6px;background:#fff;border:1px solid rgba(20,24,34,.14);border-radius:3px;box-shadow:0 18px 40px -12px rgba(10,14,22,.55),0 2px 6px rgba(10,14,22,.14)}',
      V + '.kym-menu[hidden]{display:none}',
      V + '.kym-more.is-up .kym-menu{top:auto;bottom:40px}',
      V + '.kym-mi{height:38px;display:flex;align-items:center;gap:10px;padding:0 10px;border:0;border-radius:2px;background:transparent;color:#1f2530;font:500 13.5px "IBM Plex Sans",system-ui,sans-serif;text-align:left;cursor:pointer}',
      V + '.kym-mi svg{flex:none;color:#5b6472}',
      V + '.kym-mi:hover,' + V + '.kym-mi:focus-visible{background:#f1f4f8;outline:none}',
      V + '.kym-mi--warn{color:#845400;font-weight:600}' + V + '.kym-mi--warn svg{color:#845400}',
      V + '.kym-mi--danger{color:#b42318;font-weight:600}' + V + '.kym-mi--danger svg{color:#b42318}',
      V + '.kym-mi-sep{height:1px;margin:4px 6px;background:#eceff3}',
      V + '.kym-detail>div{border-radius:2px!important;border:0!important;border-top:3px solid var(--kym-tone,#8a93a3)!important;box-shadow:0 10px 24px -16px rgba(0,0,0,.5)!important}',
      V + '.kym-co.kym-lift{position:relative;z-index:30}',
      V + '.kym-empty{padding:40px;text-align:center;background:#fff;border-top:3px solid #8a93a3;border-radius:2px;box-shadow:0 10px 22px -14px rgba(15,20,30,.45);color:#5b6472;font-size:13.5px}',
      // „Sést hvergi": spjöld, endurhlaða-takki og hlutarnir (hvSectionHtml)
      V + '.kym-stat{display:flex;flex-direction:column;gap:8px;padding:16px 18px;background:#fff;border-top:3px solid var(--kym-tone);border-radius:2px;box-shadow:0 10px 24px -16px rgba(0,0,0,.5)}',
      V + '.kym-stat .kym-lbl{color:var(--kym-ink)}',
      V + '.kym-tone-steel{--kym-tone:#8f98a8;--kym-ink:#3a4250}' + V + '.kym-tone-green{--kym-tone:#16783f;--kym-ink:#0b6b3a}',
      V + '.kym-btn{height:40px;display:inline-flex;align-items:center;gap:8px;padding:0 14px;border:1px solid rgba(20,24,34,.2);border-radius:3px;background:' + SILVER + ';color:#1f2530;font:700 13px "IBM Plex Sans",system-ui,sans-serif;cursor:pointer}',
      V + '.kym-btn:hover{filter:brightness(1.04)}',
      V + '.kym-hvbox{margin:0 0 14px;padding:13px 16px;background:#fff;border-top:3px solid #8f98a8;border-radius:2px;box-shadow:0 10px 22px -14px rgba(15,20,30,.45);font-size:12.5px;line-height:1.55;color:#1f2530}',
      V + '.kym-hvsec{margin-bottom:12px;background:#fff;border-top:3px solid var(--kym-tone);border-radius:2px;box-shadow:0 1px 1px rgba(15,20,30,.2),0 10px 22px -14px rgba(15,20,30,.45)}',
      V + '.kym-hvsec-h{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:14px 18px 12px;border-bottom:1px solid #edf0f4}',
      V + '.kym-hvsec-h h3{margin:0!important;font:600 16px "IBM Plex Sans",system-ui,sans-serif!important;color:#11141c!important}',
      V + '.kym-hvsec-h p{margin:2px 0 0!important;font-size:12px!important;color:#5b6472!important}',
      V + '.kym-hvsec-h b{font-family:' + DISPLAY + ';font-size:24px;font-weight:800;color:#11141c;white-space:nowrap}',
      V + '.kym-hvsec-h b small{font-size:13px;color:#6b7483}',
      // Bunkastikan (updateBulkBar) — málmur með rauðri brún, Senda í grænum málmi
      // updateBulkBar setur style.display='' á eftir cssText → stikan varð display:block og
      // takkarnir féllu í aðra línu. Hér flex ÁN !important svo inline 'none' feli hana enn.
      'html body #ky-bulkbar.kym-bulk{display:flex}',
      'html body #ky-bulkbar.kym-bulk{background:' + METAL + '!important;border-top:3px solid #c92a2a!important;box-shadow:0 -10px 28px rgba(0,0,0,.45)!important;font-family:"IBM Plex Sans",system-ui,sans-serif!important;-webkit-font-smoothing:antialiased}',
      'html body #ky-bulkbar.kym-bulk button{border-radius:3px!important;font-family:"IBM Plex Sans",system-ui,sans-serif!important}',
      'html body #ky-bulkbar.kym-bulk #_ky-bulk-clear{border:1px solid #3a3d44!important;background:transparent!important;color:#d5dbe6!important}',
      'html body #ky-bulkbar.kym-bulk #_ky-bulk-draft{border:1px solid #000!important;background:' + METAL_BTN + '!important;color:#eef1f4!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.12)!important}',
      'html body #ky-bulkbar.kym-bulk #_ky-bulk-send{border:1px solid rgba(52,168,98,.55)!important;background:' + GREEN + '!important;color:#fff!important;text-shadow:0 1px 1px rgba(0,0,0,.5);box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 0 14px -5px rgba(22,140,72,.65)!important}',
      V + '.kym-section{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin:14px 2px 10px}',
      V + '.kym-section h2{margin:0!important;font-family:' + DISPLAY + '!important;font-size:24px!important;font-weight:800!important;color:#11141c!important}',
      V + '.kym-section span{font-family:' + MONO + ';font-size:11.5px;color:#2b313c}',
      V + '.kym-section b{font-family:' + DISPLAY + ';font-size:22px;font-weight:800;color:#11141c}',
      V + '.kym-section b small{font-size:13px;color:#3a4250}',
      // mjórra: minnispunkturinn í eigin línu; lykiltölur í tvær/eina röð
      '@container (max-width: 1080px){' + V + '.kym-row{flex-wrap:wrap}' + V + '.kym-note{order:9;flex:1 1 100%;margin-left:29px}' + V + '.kym-amt{margin-left:auto}}',
      '@media (max-width: 1280px){' + V + '.kym-kpis,' + V + '.kym-kpis--3,' + V + '.kym-kpis--4{grid-template-columns:repeat(2,minmax(0,1fr))}' + V + '.kym-hero,' + V + '.kym-greidslur{grid-column:1/-1}}',
      '@media (max-width: 760px){' + V + '.kym-kpis,' + V + '.kym-kpis--3,' + V + '.kym-kpis--4{grid-template-columns:minmax(0,1fr)}}',
      // Leturgólf á síma/í appi (16.12.2026): miðarnir standa þar líka — ekkert undir 12 px
      ...['html[data-viewmode="mobile"] body ', 'html body.appmode '].map((h) => ['.kym-kicker', '.kym-lbl', '.kym-cg', '.kym-greidslur .kg-h', '.kym-greidslur .kg-d', '.kym-co-meta', '.kym-co-sum span', '.kym-num time', '.kym-age', '.kym-section span']
        .map((x) => h + '#view-krofu-yfirlit ' + x).join(',') + '{font-size:12px!important;letter-spacing:.04em!important}' +
        h + '#view-krofu-yfirlit .kym-greidslur .kg-d{letter-spacing:0!important}' + h + '#view-krofu-yfirlit .kym-greidslur .kg-r{grid-template-columns:80px minmax(0,1fr) auto!important}'),
    ].join('\n');
    const st = document.createElement('style');
    st.id = 'ky-midar-css';
    st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }

  // ── Render ───────────────────────────────────────────────────────────────
  function render() {
    const main = document.getElementById('ky-main');
    if (!main) return;
    // 23.09.2026: skrun (líka í innri töflum) og fókus lifa teikninguna — sjá patch 388.
    const _aftur = (window.Stodugt && Stodugt.vernda) ? Stodugt.vernda(main) : null;
    try { const _s = main.querySelector("#_ky-sekja"); if (_s) _s.remove(); } catch (_) {}   // sækju-borðinn víkur um leið og nýja myndin kemur
    // App-ham: tryggja að <html data-viewmode="mobile"> sé sett ÁÐUR en við teiknum,
    // svo M-scoped síma-CSS (KPI 2×2, haus, síu-borði) virkist — ekki bara render-
    // greinin. applyViewMode vistar ekki í app-ham svo vafra-valið helst. (Agnar 2026-08-22.)
    if (inAppMode() && document.documentElement.dataset.viewmode !== 'mobile') {
      try { applyViewMode('mobile', false); } catch (_) {}
    }
    const all = _state.all;
    const { start, end } = monthBounds(_state.month);

    const thisMonth = [];
    const older = [];
    all.forEach(s => {
      const t = new Date(s.created_at).getTime();
      if (t >= start.getTime() && t < end.getTime()) thisMonth.push(s);
      else older.push(s);
    });

    function sum(arr) { return arr.reduce((s, x) => s + (parseFloat(x.samtals) || 0), 0); }
    const thisMonthTotal = sum(thisMonth);
    const olderTotal = sum(older);
    const grandTotal = thisMonthTotal + olderTotal;
    // 2026-06-30: telja sendar kröfur (úr Payday eða manual toggle á krafa_sent_at)
    // 2026-09-11: drög í Payday (DRAFT í speglinum) eru EKKI sendar þótt payday-push hafi sett krafa_sent_at.
    const _drogIds = _state.paydayDraftIds || new Set();
    const sent = (all || []).filter(s => s.krafa_sent_at && !_drogIds.has(String(s.dk_invoice_id || '')));
    const sentTotal = sum(sent);
    const sentCompanies = new Set(sent.map(s => normName(s.customer_nafn) || '(ekkert)')).size;

    // Stækkanleg samantektarspjöld (óháð view-síunni) — smelltu til að sjá listann.
    const paydayUnpaid = _state.paydayUnpaid || [];
    const paydayDrog   = _state.paydayDrog || [];
    const osendarRows  = _state.osendar || [];
    const paydayUnpaidTotal = sum(paydayUnpaid);
    const paydayDrogTotal = sum(paydayDrog);
    const osendarTotal = sum(osendarRows);

    // Group by company across the whole dataset for the per-company section.
    const grouped = {};
    all.forEach(s => {
      // Group key prefers kennitala, then customer_id, then the normalized name —
      // so two distinct entities that share a name (different kt) don't merge into
      // one company. The human name stays as the display label below.
      const key = ktDigits(s.customer_kt)
                || (s.customer_id != null ? 'id:' + s.customer_id : '')
                || normName(s.customer_nafn) || '(ekkert nafn)';
      const display = s.customer_nafn || '(ekkert nafn)';
      if (!grouped[key]) grouped[key] = { display, id: s.customer_id || null, sales: [], sum: 0, thisMonthSum: 0, olderSum: 0, latestUpdated: '', latestCreated: '' };
      // 2026-08-05: don't get stuck on null forever just because the FIRST sale
      // seen for this company happened to be an older name-only entry with no
      // customer_id — any later sale that does carry one should still link the
      // whole group to fyrirtaeki (fixes "vantar netfang" for companies whose
      // email/kt is right there in the profile, verkefnalisti f1db7352).
      if (!grouped[key].id && s.customer_id) grouped[key].id = s.customer_id;
      grouped[key].sales.push(s);
      grouped[key].sum += parseFloat(s.samtals) || 0;
      const t = new Date(s.created_at).getTime();
      if (t >= start.getTime() && t < end.getTime()) grouped[key].thisMonthSum += parseFloat(s.samtals) || 0;
      else grouped[key].olderSum += parseFloat(s.samtals) || 0;
      // Track latest timestamps so sort modes work at company-card level too.
      const u = s.updated_at || s.created_at || '';
      if (u > grouped[key].latestUpdated) grouped[key].latestUpdated = u;
      const c = s.created_at || '';
      if (c > grouped[key].latestCreated) grouped[key].latestCreated = c;
    });
    // 2026-05-21: sort companies AND the sales within each company by the
    // chosen order. Default = nýlega breytt → claims you just touched
    // (mark paid, switch method, save edits) jump to the top instead of
    // staying buried by their original created_at.
    const sortMode = _state.sort;
    function cmpUpdated(a, b) { return (b.updated_at || b.created_at || '').localeCompare(a.updated_at || a.created_at || ''); }
    function cmpCreatedDesc(a, b) { return (b.created_at || '').localeCompare(a.created_at || ''); }
    function cmpCreatedAsc(a, b) { return (a.created_at || '').localeCompare(b.created_at || ''); }
    function cmpAmtDesc(a, b) { return (+b.samtals || 0) - (+a.samtals || 0); }
    function cmpAmtAsc(a, b)  { return (+a.samtals || 0) - (+b.samtals || 0); }
    const saleCmp = sortMode === 'created_desc' ? cmpCreatedDesc
                  : sortMode === 'created_asc'  ? cmpCreatedAsc
                  : sortMode === 'amount_desc'  ? cmpAmtDesc
                  : sortMode === 'amount_asc'   ? cmpAmtAsc
                  : cmpUpdated; // updated_desc default
    Object.values(grouped).forEach(g => g.sales.sort(saleCmp));
    const companies = Object.values(grouped).sort((a, b) => {
      if (sortMode === 'amount_asc')   return a.sum - b.sum;
      if (sortMode === 'amount_desc')  return b.sum - a.sum;
      if (sortMode === 'created_asc')  return (a.latestCreated || '').localeCompare(b.latestCreated || '');
      if (sortMode === 'created_desc') return (b.latestCreated || '').localeCompare(a.latestCreated || '');
      // updated_desc: company with the most-recently-touched sale floats up
      return (b.latestUpdated || '').localeCompare(a.latestUpdated || '');
    });

    // ── Search filter — matches company name, kt (any source incl. recovered),
    //    or a sale/reikningur number. Numeric query also matches kt digits. ──
    const q = (_state.search || '').trim().toLowerCase();
    const qDigits = q.replace(/\D/g, '');
    function coKt(g) {
      const s0 = g.sales[0] || {};
      const fy = g.id ? (_state.fyrirtMap || {})[g.id] : null;
      const baseRow = s0.customer_base_id ? (_state.baseMap || {})[s0.customer_base_id] : null;
      const rec = (_state.nameKt || {})[keyName(g.display)];
      return (s0.customer_kt) || (fy && fy.kennitala) || (baseRow && baseRow.kennitala) || (rec && rec.kt) || '';
    }
    let shown = !q ? companies : companies.filter(g => {
      if (normName(g.display).indexOf(q) !== -1) return true;
      if (qDigits.length >= 3 && ktDigits(coKt(g)).indexOf(qDigits) !== -1) return true;
      if (g.sales.some(s => String(s.num || '').toLowerCase().indexOf(q) !== -1)) return true;
      return false;
    });
    // ── „✉ Enginn póstur" (21.12.2026): ofan á flipann/leitina — aðeins kröfurnar sem hvorki fóru rafrænt né í pósti.
    let epTxt = '';
    _state.epN = _state.afhAlltSott ? all.filter(enginPosturSala).length : null;
    if (_state.enginPostur) {
      if (_state.afhAlltVilla) { shown = []; epTxt = 'Náði ekki að sækja afhendingarstöðuna. Smelltu á „Enginn póstur" tvisvar til að reyna aftur.'; }
      else if (!_state.afhAlltSott) { shown = []; epTxt = 'Sæki afhendingarstöðu sendra krafna…'; afhSaekjaAllt(); }
      else {
        shown = shown.map(g => {
          const ss = g.sales.filter(enginPosturSala);
          return ss.length ? Object.assign({}, g, { sales: ss, sum: ss.reduce((a, x) => a + (parseFloat(x.samtals) || 0), 0) }) : null;
        }).filter(Boolean);
        if (!shown.length) epTxt = 'Engin send krafa í þessari sýn fór án pósts og rafræns reiknings.';
      }
    }

    const monthLabel = _state.month.getFullYear() + ' · ' +
      ['Janúar','Febrúar','Mars','Apríl','Maí','Júní','Júlí','Ágúst','September','Október','Nóvember','Desember'][_state.month.getMonth()];

    // 22.09.2026: Skjár-sýnin (desktop) í Miðakerfinu — sjá renderCompanyMidar.
    // Sími (renderCompany) og Tafla (renderTable) eru óbreytt; allir takkar bera
    // sömu _ky-* klasa svo tengingin hér fyrir neðan á við allar þrjár.
    const MID = erMid();
    if (MID) {
      injectMidarStyle();
      const shownTotal = shown.reduce((a, g) => a + (g.sum || 0), 0);
      const detail = _state.expandCard === 'payday' ? expDetailHtml('payday', 'Ógreiddar kröfur í Payday', paydayUnpaid, paydayUnpaidTotal, '#845400')
        : _state.expandCard === 'drog' ? expDetailHtml('drog', 'Drög í Payday — ósend (aldrei farin til kúnna; sendu úr Payday)', paydayDrog, paydayDrogTotal, '#5b21b6')
        : _state.expandCard === 'osendar' ? expDetailHtml('osendar', 'Ósendar kröfur (aldrei sendar í banka/Payday)', osendarRows, osendarTotal, '#1d4ed8')
        : '';
      const tone = { payday: 'amber', drog: 'violet', osendar: 'blue' }[_state.expandCard] || 'steel';
      main.innerHTML = `
      <div class="thm"><div class="app-page"><main class="app-main kym-page">
        ${midarHeadHtml(all.length, companies.length)}
        ${midarKpiHtml({ allLen: all.length, coLen: companies.length, grandTotal, thisMonthTotal, olderTotal,
                         thisMonthLen: thisMonth.length, olderLen: older.length,
                         paydayUnpaid, paydayUnpaidTotal, paydayDrog, paydayDrogTotal, osendarRows, osendarTotal })}
        ${detail ? '<div class="kym-detail kym-tone-' + tone + '">' + detail + '</div>' : ''}
        ${midarToolbarHtml()}
        ${shown.length
          ? midarSectionHtml(shown.length, companies.length, q, shownTotal) + shown.map(renderCompanyMidar).join('')
          : midarEmpty(epTxt ? esc(epTxt) : q ? 'Ekkert fyrirtæki passar við „' + esc(_state.search) + '"' : 'Engar útistandandi kröfur')}
      </main></div></div>
      <div id="ky-bulkbar" class="kym-bulk"></div>`;
    } else
    main.innerHTML = `
      <div class="thm"><div class="app-page"><main class="app-main">

        <div class="page-title">
          <div class="page-title__lead">
            <span class="page-title__icon">📄</span>
            <div>
              <h1>Kröfu yfirlit</h1>
              <p>Krafa í heimabanka — sölur með greitt_med = "Senda reikning" sem þarf að safna saman í lok mánaðar</p>
            </div>
          </div>
          <div class="page-title__tools" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            <button class="_ky-prev ky-navbtn" type="button" style="padding:7px 11px;border:1px solid #cbd5e1;border-radius:7px;background:#fff;cursor:pointer;font:inherit;font-size:13px">◀</button>
            <div class="ky-month" style="font-size:13px;font-weight:700;color:#fff;padding:0 8px;min-width:140px;text-align:center">${esc(monthLabel)}</div>
            <button class="_ky-next ky-navbtn" type="button" style="padding:7px 11px;border:1px solid #cbd5e1;border-radius:7px;background:#fff;cursor:pointer;font:inherit;font-size:13px">▶</button>
            <select class="_ky-sort ky-navbtn" title="Raða" style="margin-left:6px;padding:7px 9px;border:1px solid #cbd5e1;border-radius:7px;background:#fff;font:inherit;font-size:12.5px;font-weight:600;color:#475569;cursor:pointer">
              <option value="updated_desc"${_state.sort === 'updated_desc' ? ' selected' : ''}>🕐 Nýlega breytt fyrst</option>
              <option value="created_desc"${_state.sort === 'created_desc' ? ' selected' : ''}>📅 Nýjast stofnað</option>
              <option value="created_asc"${_state.sort === 'created_asc' ? ' selected' : ''}>📅 Elst stofnað</option>
              <option value="amount_desc"${_state.sort === 'amount_desc' ? ' selected' : ''}>💰 Hæsta upphæð</option>
              <option value="amount_asc"${_state.sort === 'amount_asc' ? ' selected' : ''}>💰 Lægsta upphæð</option>
            </select>
          </div>
        </div>

        <div class="stat-row">
          <div class="stat-card"><span class="stat-card__icon">📄</span><div><div class="stat-card__label">Þessi mánuður · ${thisMonth.length} kröfur</div><div class="stat-card__value ky-num">${fmtKr(thisMonthTotal)}</div></div></div>
          <div class="stat-card stat-card--amber"><span class="stat-card__icon">⏳</span><div><div class="stat-card__label">Eldri ógreitt · ${older.length} kröfur</div><div class="stat-card__value ky-num">${fmtKr(olderTotal)}</div></div></div>
          <div class="stat-card stat-card--hero"><span class="stat-card__icon">💰</span><div><div class="stat-card__label">Heildarkröfur í þessari sýn · ${all.length} sölur · ${companies.length} fyrirtæki</div><div class="stat-card__value ky-num">${fmtKr(grandTotal)}</div></div></div>
          <div class="stat-card stat-card--green"><span class="stat-card__icon">🏦</span><div><div class="stat-card__label">Sendar kröfur · ${sent.length} sölur · ${sentCompanies} fyrirtæki</div><div class="stat-card__value ky-num">${fmtKr(sentTotal)}</div></div></div>
        </div>

        <div class="ky-exprow">
          ${expCardHtml('payday', '⏳', 'Ógreiddar í Payday', paydayUnpaid.length, paydayUnpaidTotal, '#b45309', '#fff7ed', '#fed7aa', 'Með VSK' + (_state.paydayUnpaidAnVsk != null ? ' · í Payday án VSK: ' + fmtKr(_state.paydayUnpaidAnVsk) : '') + ' · allir mánuðir, ekki hluti af Heildarkröfum', 'CG-S01')}
          ${paydayDrog.length ? expCardHtml('drog', '📝', 'Drög í Payday — ósend', paydayDrog.length, paydayDrogTotal, '#7c3aed', '#f5f3ff', '#ddd6fe', 'Aðeins drög — sendu þau úr Payday', 'CG-S03') : ''}
          ${expCardHtml('osendar', '📤', 'Ósendar kröfur', osendarRows.length, osendarTotal, '#1d4ed8', '#eff6ff', '#bfdbfe', 'Allir mánuðir — ekki hluti af Heildarkröfum' + (_state.forskodun ? ' · þar af úttektir ' + fmtKr(osendarRows.filter(s => (_state.forskodun.get(String(s.id)) || {}).source === 'uttekt').reduce((a, s) => a + (parseFloat(s.samtals) || 0), 0)) + ' (CG-S04)' : '') + osentBidTexti(), 'CG-S02')}
        </div>
        ${_state.expandCard === 'payday' ? expDetailHtml('payday', '⏳ Ógreiddar kröfur í Payday', paydayUnpaid, paydayUnpaidTotal, '#b45309')
          : _state.expandCard === 'drog' ? expDetailHtml('drog', '📝 Drög í Payday — ósend (aldrei farin til kúnna; sendu úr Payday)', paydayDrog, paydayDrogTotal, '#7c3aed')
          : _state.expandCard === 'osendar' ? expDetailHtml('osendar', '📤 Ósendar kröfur (aldrei sendar í banka/Payday)', osendarRows, osendarTotal, '#1d4ed8')
          : ''}

        <div class="ky-filterbar" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:14px">
          ${filterChipsHtml()}
          <button class="_ky-sync" type="button" title="Uppfæra úr Payday: sækja stöðu reikninga (drög / send / greitt) og merkja greiddar kröfur sjálfkrafa" style="padding:6px 10px;border-radius:8px;cursor:pointer;font:inherit;font-size:12px;font-weight:700;border:1px solid #0f7a43;background:linear-gradient(180deg,#17945a,#0f6e3a);color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.2),0 3px 8px -4px rgba(0,0,0,.4)">🔄 Payday</button>
          ${epChipHtml('filter-chip', ' style="padding:6px 10px;font-size:12px"')}
          <input class="_ky-search ky-navbtn darkfield" type="search" placeholder="🔍 Leita (nafn · kt · R-nr)…" value="${esc(_state.search)}" style="flex:1 1 160px;min-width:130px;margin-left:auto;padding:7px 11px;border:1px solid #cbd5e1;border-radius:7px;background:#fff;font:inherit;font-size:13px">
        </div>

        <div class="ky-hint" style="font-size:12.5px;color:#1e293b;margin-bottom:14px;padding:11px 15px;background:#fff;border:1px solid rgba(20,24,34,.08);border-radius:14px;box-shadow:0 8px 22px -16px rgba(25,35,60,.18);line-height:1.5">
          💡 Útistandandi kröfur per fyrirtæki sem þarf að setja í heimabankann.
          Þegar krafan er greidd, merktu hverja sölu greidda með <b style="color:#0f7a43">✓</b> — eða „🔄 Payday" sækir greiðslustöðuna sjálfkrafa.
        </div>

        ${q && companies.length ? `<div style="font-size:12px;color:#e2e6ee;margin-bottom:10px;text-shadow:0 1px 2px rgba(0,0,0,.4)">🔍 ${shown.length} af ${companies.length} fyrirtækjum passa við „${esc(_state.search)}"</div>` : ''}

        ${shown.length
          ? (getViewMode() === 'table' ? renderTable(shown)
             : shown.map(renderCompany).join(''))
          : (epTxt
              ? '<div style="background:#fff;border:1px solid #e2e8f0;border-radius:9px;padding:40px;text-align:center;color:#475569;font-style:italic">' + esc(epTxt) + '</div>'
            : q
              ? '<div style="background:#fff;border:1px solid #e2e8f0;border-radius:9px;padding:40px;text-align:center;color:#94a3b8;font-style:italic">Ekkert fyrirtæki passar við „' + esc(_state.search) + '"</div>'
              : '<div style="background:#fff;border:1px solid #e2e8f0;border-radius:9px;padding:40px;text-align:center;color:#94a3b8;font-style:italic">Engar útistandandi kröfur 🎉</div>')}

      </main></div></div>
      <div id="ky-bulkbar"></div>`;

    if (window.TeyaBanki) TeyaBanki.setja(main);   // 16.12.2026 (12ba9ff2): posinn á móti bankanum (576)
    if (_aftur) _aftur();   // skrun + fókus aftur á sinn stað, í sama tifi og teikningin
    saekjaGreidslur(false); // síðustu greiðslur úr Payday (20 s þak; aðeins dálkurinn uppfærist)
    fyllaAfhendingu(main);  // afhendingarstaða rafrænna reikninga á sendum kröfum (verk e2aa1b5b)

    main.querySelector('._ky-sort')?.addEventListener('change', e => {
      _state.sort = e.target.value;
      saveSort(_state.sort);
      render();
    });
    main.querySelector('._ky-search')?.addEventListener('input', e => {
      _state.search = e.target.value;
      render();
      // render() rebuilds innerHTML → the input is replaced; restore focus+caret.
      const el = document.querySelector('#ky-main ._ky-search');
      if (el) { el.focus(); try { const n = el.value.length; el.setSelectionRange(n, n); } catch (_) {} }
    });
    main.querySelector('._ky-prev')?.addEventListener('click', () => {
      const m = new Date(_state.month);
      m.setMonth(m.getMonth() - 1);
      load(m);
    });
    main.querySelector('._ky-next')?.addEventListener('click', () => {
      const m = new Date(_state.month);
      m.setMonth(m.getMonth() + 1);
      load(m);
    });
    // Sýnarsía: kröfur / ósendar / greiddar / allt
    main.querySelectorAll('._ky-vf').forEach(b => b.addEventListener('click', () => {
      if (_state.viewFilter === b.dataset.vf) return;
      _state.viewFilter = b.dataset.vf;
      _state.selected.clear();
      load(_state.month || new Date());
    }));
    // „✉ Enginn póstur": kveikt/slökkt (vistast á þjón); smellt aftur eftir villu reynir upp á nýtt
    main.querySelectorAll('._ky-engpostur').forEach(b => b.addEventListener('click', () => {
      _state.enginPostur = !_state.enginPostur;
      saveEP(_state.enginPostur);
      _state.afhAlltVilla = false;
      _state.selected.clear();
      render();
    }));
    // Stækkanleg samantektarspjöld — víxla opnun/lokun á listanum
    main.querySelectorAll('._ky-exp').forEach(b => b.addEventListener('click', () => {
      const k = b.dataset.exp;
      _state.expandCard = _state.expandCard === k ? null : k;
      render();
    }));
    // 🔄 Athuga greiðslur í Payday → merkja greiddar sjálfkrafa + summary popup
    main.querySelector('._ky-sync')?.addEventListener('click', (e) => runPaydaySync(e.currentTarget));
    // Per-krafa minnispunktur → EIGIN reitur solur.krafa_note (EKKI athugasemd
    // reikningsins). Uppfærir líka _state svo texti helst við endur-render.
    //
    // 2026-09-09 (Agnar: „enginn texti má nokkurntíma tínast"): áður var
    // vistað AÐEINS á `change`. `change` kemur ekki fyrr en reiturinn missir
    // fókus — sá sem skrifaði minnispunkt og endurhlóð (eða lokaði flipanum)
    // með bendilinn enn í reitnum tapaði honum þegjandi. Nú er EITT
    // vistunarfall sem debounce (600 ms), `change` OG `blur` kalla öll í —
    // sama fyrirmynd og `savePlanNote` í 153-arsskodun.js:
    //   • `dataset.vistad` sleppir óbreyttu gildi (engin óþörf skrif)
    //   • _state er EKKI uppfært fyrr en skrifin heppnast (áður sagði skjá-
    //     cache-inn „vistað" eftir misheppnaða skrif og næsta tilraun slapp)
    //   • villan SÉST (rauð undirlína + rauður texti + logProblem)
    /* ℹ Skýringargluggi — sama reitur (`krafa_note`), bara læsilegur.
     * Innri línan er of mjó fyrir sögu sem skiptir máli (hvaða vinnublað, hvaða
     * samþykkt, hvað var óstaðfest). Hér sést hún öll og má laga. Vistast á SÖMU
     * leið og línan; `athugasemdir` er ALDREI snert héðan — sá reitur prentast. */
    main.querySelectorAll('._ky-sky').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.id;
        const sala = (_state.all || []).find(x => String(x.id) === String(id)) || {};
        const lina = main.querySelector('._ky-note[data-id="' + id + '"]');
        const bak = document.createElement('div');
        bak.className = '_kysky-bak';
        bak.innerHTML =
          '<div class="_kysky-box" role="dialog" aria-modal="true" aria-label="Skýring">' +
            '<div class="_kysky-haus">Skýring — ' + esc(sala.customer_nafn || '') +
              '<small>' + esc(sala.num || '') + ' · ' + fmtKr(sala.samtals || 0) +
              ' · innri nóta, fer ALDREI á reikninginn</small></div>' +
            '<textarea class="_kysky-txt" placeholder="Hvaðan kemur krafan? Hvaða vinnublað, hvaða samþykkt, hvað er óstaðfest?"></textarea>' +
            '<div class="_kysky-fot"><span class="adv"></span><span>' +
              '<button type="button" class="_x">Loka</button> ' +
              '<button type="button" class="_v">Vista</button></span></div>' +
          '</div>';
        const txt = bak.querySelector('._kysky-txt');
        const adv = bak.querySelector('.adv');
        txt.value = (lina ? lina.value : (sala.krafa_note || '')) || '';
        const loka = () => bak.remove();
        bak.addEventListener('click', e => { if (e.target === bak) loka(); });
        bak.querySelector('._x').addEventListener('click', loka);
        bak.querySelector('._v').addEventListener('click', async () => {
          const val = medLeidrettingu(sala.krafa_note, (txt.value || '').trim());
          const SB = getSB();
          if (!SB) { adv.textContent = '⚠ Engin gagnabankatenging — ekki vistað'; return; }
          adv.textContent = 'Vista…';
          let w = null;
          try { w = await SB.from('solur').update({ krafa_note: val || null }).eq('id', id); }
          catch (e) { w = { error: e }; }
          if (w && w.error) { adv.textContent = '⚠ Vistaðist EKKI: ' + (w.error.message || w.error); return; }
          // Fyrst þegar skrifin heppnuðust má skjárinn segja „vistað" (sama regla og línan).
          if (lina) { lina.value = val; lina.dataset.vistad = val; }
          if (sala) sala.krafa_note = val || null;
          btn.classList.toggle('has', !!val);
          loka();
        });
        document.body.appendChild(bak);
        txt.focus();
      });
    });
    main.querySelectorAll('._ky-note').forEach(inp => {
      inp.dataset.vistad = (inp.value || '').trim();
      const vistaNote = async () => {
        let val = (inp.value || '').trim();
        if (inp.dataset.vistad === val) return;             // óbreytt → sleppa
        const medM = medLeidrettingu(((_state.all || []).find(x => String(x.id) === String(inp.dataset.id)) || {}).krafa_note, val);
        if (medM !== val) { val = medM; inp.value = val; }
        const SB = getSB();
        if (!SB) {
          inp.style.borderBottomColor = '#fca5a5';
          inp.style.color = '#b91c1c';
          inp.title = 'Minnispunktur vistaðist EKKI — engin gagnabankatenging';
          return;
        }
        let w = null;
        try { w = await SB.from('solur').update({ krafa_note: val || null }).eq('id', inp.dataset.id); }
        catch (e) { w = { error: e }; }
        if (w && w.error) {
          inp.style.borderBottomColor = '#fca5a5';
          inp.style.color = '#b91c1c';
          inp.title = 'Minnispunktur vistaðist EKKI: ' + ((w.error && w.error.message) || w.error);
          try { if (window.logProblem) window.logProblem('krafa_note_save_failed', 'sala ' + inp.dataset.id); } catch (_) {}
          return;
        }
        inp.dataset.vistad = val;
        inp.style.borderBottomColor = '#a7f3d0';
        inp.style.color = '';
        inp.title = 'Minnispunktur fyrir þessa kröfu — vistaður ✓';
        const row = (_state.all || []).find(x => String(x.id) === String(inp.dataset.id));
        if (row) row.krafa_note = val;
      };
      inp.addEventListener('input', () => {
        inp.style.borderBottomColor = '';
        clearTimeout(inp._noteT);
        inp._noteT = setTimeout(vistaNote, 600);
      });
      inp.addEventListener('change', () => { clearTimeout(inp._noteT); vistaNote(); });
      inp.addEventListener('blur',   () => { clearTimeout(inp._noteT); vistaNote(); });
      inp._vistaNote = vistaNote;
    });
    // Öryggisnet (2026-09-09): flipi lokaður / falinn meðan bendillinn er ENN
    // í reitnum — þá kemur hvorki `blur` né `change`. Þessir tveir atburðir
    // koma áreiðanlega, svo hér er sópað inn öllu sem er óvistað. Skráð EINU
    // sinni (window-flagg) svo endur-render stafli ekki upp hlusturum.
    if (!window.__kyNoteFlushHooked) {
      window.__kyNoteFlushHooked = true;
      const sopa = () => {
        document.querySelectorAll('._ky-note').forEach(i => {
          if (typeof i._vistaNote !== 'function') return;
          if (i.dataset.vistad === (i.value || '').trim()) return;
          clearTimeout(i._noteT);
          try { i._vistaNote(); } catch (_) {}
        });
      };
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') sopa(); });
      window.addEventListener('pagehide', sopa);
      window.addEventListener('beforeunload', sopa);
    }

    // 2026-06-30: smella á nafn fyrirtækisins → opna fyrirtækjasíðu
    main.querySelectorAll('._ky-co-link').forEach(a => {
      a.addEventListener('click', (ev) => {
        ev.preventDefault();
        const id = a.dataset.coId;
        if (id && typeof window._openCompanySafe === 'function') {
          window._openCompanySafe(id);
        }
      });
    });

    // 📄 Skýrsla hnappur (2026-07-16) — grænn opnar úttektarskýrslu ársins í
    // nýjum flipa (viðhengi eða customer_documents/Drive); grár = vantar (toast).
    main.querySelectorAll('._ky-skyrsla').forEach(b => {
      b.addEventListener('click', async () => {
        const s = (_state.all || []).find(x => String(x.id) === String(b.dataset.id));
        if (!s) return;
        const res = resolveSkyrsla(s);
        if (!res.found) {
          const msg = enginSkyrslaTexti(s, res);
          if (window.Toast && Toast.show) Toast.show('📄 ' + msg); else alert(msg);
          return;
        }
        try { await openSkyrsla(res); } catch (e) { alert('Villa: ' + (e.message || e)); }
      });
    });

    // 2026-06-30: „Krafa send" hnappur sendir núna kröfuna í Payday gegnum
    // /api/payday-push (sem setur invoiced_at + krafa_sent_at + dk_invoice_id).
    // Afhökun (going from on → off) er ennþá bara local toggle á krafa_sent_at —
    // hún dregur EKKI til baka Payday-drögin.
    main.querySelectorAll('._ky-krafa-toggle').forEach(b => {
      b.addEventListener('click', async () => {
        const id = b.dataset.id;
        const isOn = b.dataset.on === '1';
        if (isOn) {
          if (!confirm('Afhaka „Krafa send"? (NB Payday-dragið helst óbreytt)')) return;
          const SB = getSB();
          const r = await SB.from('solur').update({ krafa_sent_at: null }).eq('id', id);
          if (r.error) { alert('Villa: ' + r.error.message); return; }
          if (window.Toast && Toast.show) Toast.show('Krafa send — afhakað');
          await load(_state.month);
          return;
        }
        // 2026-07-16: confirm() → eiginn Senda-gluggi með skýrslu-stöðunni —
        // skrifstofan opnar og yfirfer úttektarskýrsluna ÁÐUR en krafan fer.
        const sale = (_state.all || []).find(s => String(s.id) === String(id));
        // 21.09.2026 (úttekt): takkinn var virkur á meðan glugginn var opinn — tvísmellur (algengt á snertiskjá) opnaði
        // TVO sendiglugga og tvær payday-push-beiðnir gátu farið af stað. Nú óvirkur strax; virkjaður aftur ef hætt er við.
        if (b.disabled) return;
        b.disabled = true;
        const choice = await openKrafaSendDialog(sale);
        if (!choice) { b.disabled = false; return; }
        b.textContent = '⏳ Sendir…';
        try {
          if (sale) {
            const ke = await ensureKtForSale(sale);
            if (!ke.ok) throw new Error('Vantar kennitölu — fannst ekki út frá nafni. Skráðu kt á kúnnann fyrst.');
          }
          // 20.09.2026 (Agnar, Ölfusborgir suður/norður: „er að senda eins reikning … næ ekki að haka við neitt til að
          // override viðvörunina. En á að senda þessa líka"). payday-push hefur frá 13.08 tekið `force_duplicate:true` sem
          // meðvitaða yfirskrift á tvítakagáttinni — en viðmótið bauð hana aldrei; villan kom sem alert() með tæknitexta.
          // Nú spyr gluggi (hak + „Senda samt") og sendir aftur með flagginu. Þjónshliðin er ÓSNERT.
          const senda = (auka) => fetch('/api/payday-push', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(Object.assign({
              sale_id: id,
              attach_report: choice.attach,
              // 17.11.2026: engin slóð úr vafranum — payday-push velur skýrsluna út frá SÖLUNNI á sendistund (_skyrsla-solu.cjs).
              force_skyrsla: choice.force_skyrsla || undefined,   // aðeins ef notandinn hakaði sjálfur við „senda samt"
              email_override: choice.email_override || undefined,   // aðeins ef notandinn staðfesti tillöguna
            }, auka || {})),
          });
          let r = await senda();
          let j = await r.json().catch(() => ({}));
          if (r.status === 409 && j && j.gate === 'duplicate') {
            const samt = await spyrjaTvirukkun(sale, j);
            if (!samt) { b.disabled = false; b.textContent = 'Krafa send'; await load(_state.month); return; }
            b.textContent = '⏳ Sendir…';
            r = await senda({ force_duplicate: true });
            j = await r.json().catch(() => ({}));
          }
          // 17.11.2026 (óháð rýni): valin skýrsla náðist ekki úr geymslu — krafan fer ALDREI þegjandi án hennar. Spurt hvort
          // senda eigi án skýrslu; „Hætta við" sendir ekkert.
          if (r.status === 409 && j && j.gate === 'skyrsla_nidurhal') {
            const msg = '⚠ Skýrslan fylgdi EKKI.\n\n' + String(j.error || '') + '\n\nSenda kröfuna ÁN skýrslu? (Veldu „Hætta við" til að reyna aftur síðar eða búa til nýja skýrslu.)';
            const an = (window.Confirm && Confirm.show) ? await Confirm.show(msg, { okText: 'Senda án skýrslu', cancelText: 'Hætta við' }) : confirm(msg);
            if (!an) { b.disabled = false; b.textContent = 'Krafa send'; await load(_state.month); return; }
            b.textContent = '⏳ Sendir…';
            r = await senda({ attach_report: false });
            j = await r.json().catch(() => ({}));
          }
          // 17.11.2026: skýrslan stemmir ekki við söluna (staðurinn sjálfur skipti um kt OG nafn). Sá sem veit betur
          // staðfestir og sendir samt — hann festist aldrei. „Hætta við" sendir ekkert.
          if (r.status === 409 && j && j.gate === 'skyrsla_stemmir') {
            const msg = '⚠ Úttektarskýrslan stemmir ekki við söluna.\n\n' + String(j.error || '') +
              '\n\nSenda kröfuna SAMT með þessari skýrslu? (Veldu „Hætta við" til að búa fyrst til nýja skýrslu eða senda án skýrslu.)';
            const samt = (window.Confirm && Confirm.show) ? await Confirm.show(msg, { okText: 'Senda samt', cancelText: 'Hætta við' }) : confirm(msg);
            if (!samt) { b.disabled = false; b.textContent = 'Krafa send'; await load(_state.month); return; }
            b.textContent = '⏳ Sendir…';
            r = await senda({ force_skyrsla: true });
            j = await r.json().catch(() => ({}));
          }
          if (!r.ok || !j.ok) {
            // XML hafnað og endurtilraun án XML mistókst líka → glugginn strax (málið er á borðinu).
            if (j && j.retriedWithoutElectronic) { synaXmlHofnun(sale, j); b.disabled = false; return; }
            throw new Error(j.error || ('HTTP ' + r.status));
          }
          markWorkflowSent(sale, j);
          if (j.fellBackToNonElectronic) synaXmlHofnun(sale, j);
          tilkynnaSendingu(sale, j);
          await load(_state.month);
        } catch (e) {
          alert('Payday push villa: ' + (e.message || e));
          b.disabled = false;
        }
      });
    });
    main.querySelectorAll('._ky-mark-paid').forEach(b => {
      b.addEventListener('click', async () => {
        const id = b.dataset.id;
        const isOn = b.dataset.on === '1';   // þegar greitt → afhaka
        if (isOn && !confirm('Afhaka „greitt"? (paid_at hreinsað)')) return;
        const SB = getSB();
        const r = await SB.from('solur').update({ paid_at: isOn ? null : new Date().toISOString() }).eq('id', id);
        if (r.error) { alert('Villa: ' + r.error.message); return; }
        if (window.Toast && Toast.show) Toast.show(isOn ? '↩ Afhakað' : '✓ Merkt sem greitt');
        await load(_state.month);
        refreshBadge();
      });
    });
    main.querySelectorAll('._ky-open-editor').forEach(b => {
      b.addEventListener('click', () => {
        const num = b.dataset.num;
        // 17.12.2026 (580): „Breyta" á SENDUM reikningi fer beint í breytingaham (leiðrétting → Staðfesta breytingu); ósendur opnast eins og áður.
        if (window.BreytaReikningi && BreytaReikningi.opna) BreytaReikningi.opna(num);
        else if (window.SaleEditor && SaleEditor.openByNum) SaleEditor.openByNum(num);
      });
    });
    main.querySelectorAll('._ky-view-invoice').forEach(b => {
      b.addEventListener('click', () => openInvoice(b.dataset.id));
    });
    // 📧 Senda — opnar póst-ritilinn (patch 254) með hökum fyrir reikning og/eða
    // úttektarskýrslu + breytanlegan staðlaðan texta. Sent gegnum Gmail.
    main.querySelectorAll('._ky-email').forEach(b => {
      b.addEventListener('click', async () => {
        const s = (_state.all || []).find(x => String(x.id) === String(b.dataset.id));
        if (!s) return;
        if (!window.ReceiptSender || !ReceiptSender.compose) {
          if (window.Toast && Toast.show) Toast.show('Póst-ritillinn hlóðst ekki — endurhladdu síðuna.');
          return;
        }
        const res = resolveSkyrsla(s);
        const nr = s.num || '';
        const email = await emailForSale(s);
        const sendi = await ReceiptSender.compose({ kodi: 'SV-02',
          title: 'Senda — ' + (s.customer_nafn || ''),
          to: email,
          subject: 'Reikningur ' + nr + ' — Slökkvitæki ehf',
          bodyText: ReceiptSender.standardText('reikningur', { nafn: s.customer_nafn || '', nr: nr }),
          attachmentChoices: [
            { label: 'Reikningur ' + nr + ' (PDF)', checked: true,
              build: () => ReceiptSender.invoiceAttachment(s.id) },
            { label: skyrslaNafn(s) + (res.year ? ' ' + res.year : ''),
              checked: res.found, disabled: !res.found,
              build: () => skyrslaAttachment(res) },
          ],
        });
        if (sendi) afhEftirSendingu(s.id);
      });
    });
    main.querySelectorAll('._ky-nyjan').forEach(b => {
      b.addEventListener('click', () => openNewSaleFor(b.dataset.kt, b.dataset.nafn));
    });
    main.querySelectorAll('._ky-kredit').forEach(b => {
      b.addEventListener('click', async () => {
        if (!window.CreditInvoice || !CreditInvoice.open) {
          alert('Kreditfærslueining ekki tiltæk.'); return;
        }
        const SB = getSB(); if (!SB) return;
        const r = await SB.from('solur')
          .select('id,num,customer_nafn,customer_id,samtals,upphaed_an_vsk,vsk_upphaed,linur,greitt_med')
          .eq('id', b.dataset.id).single();
        if (r.error || !r.data) { alert('Salan fannst ekki.'); return; }
        const d = r.data;
        CreditInvoice.open({
          id: d.id, num: d.num, customer: d.customer_nafn, customer_id: d.customer_id,
          total: +(d.samtals || 0), ex: +(d.upphaed_an_vsk || 0), vsk: +(d.vsk_upphaed || 0),
          lines: Array.isArray(d.linur) ? d.linur : [], payment: d.greitt_med
        });
        // Patch 26 hides the modal on confirm/cancel — refresh on close.
        setTimeout(() => {
          const modal = document.getElementById('ci-modal');
          if (!modal) return;
          const obs = new MutationObserver(() => {
            if (modal.style.display === 'none') {
              obs.disconnect();
              setTimeout(() => load(_state.month), 250);
            }
          });
          obs.observe(modal, { attributes: true, attributeFilter: ['style'] });
        }, 250);
      });
    });
    // ── ⊘ Afturkalla kröfu í Payday — cancels claim + invoice, frees the sale ──
    main.querySelectorAll('._ky-afturkalla').forEach(b => {
      b.addEventListener('click', async () => {
        const id = b.dataset.id;
        const sale = (_state.all || []).find(s => String(s.id) === String(id));
        const label = sale ? ((sale.num || '') + ' · ' + (sale.customer_nafn || '')) : ('#' + id);
        if (!confirm('Afturkalla kröfuna í Payday?\n\n' + label + '\n\nÞetta fellir niður bæði bankakröfuna og reikninginn í Payday, og losar söluna svo hægt sé að senda hana aftur. Ekki hægt að afturkalla ef kúnninn er þegar búinn að greiða.')) return;
        b.disabled = true; b.style.opacity = '.5';
        try {
          const r = await fetch('/api/payday-push', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'cancel', sale_id: id }),
          });
          const j = await r.json().catch(() => ({}));
          if (!r.ok || !j.ok) throw new Error(j.error || ('HTTP ' + r.status));
          if (window.Toast && Toast.show) Toast.show('⊘ ✓ Krafa afturkölluð í Payday');
          await load(_state.month);
        } catch (e) {
          alert('Afturköllun mistókst: ' + (e.message || e));
          b.disabled = false; b.style.opacity = '';
        }
      });
    });
    main.querySelectorAll('._ky-copy-total').forEach(b => {
      b.addEventListener('click', async () => {
        const v = b.dataset.value;
        try {
          await navigator.clipboard.writeText(v);
          if (window.Toast && Toast.show) Toast.show('✓ Afritað: ' + v + ' kr');
        } catch (_) {}
      });
    });

    // Síma/app: stutt yfirlit — smellur á röð opnar minnispunkt + aðgerðir.
    if (!_state.openSales) _state.openSales = new Set();
    main.querySelectorAll('.ky-mrow .ky-saletop').forEach(top => {
      const row = top.closest('.ky-mrow');
      if (!row) return;
      const toggle = (ev) => {
        if (ev.target.closest('input,button,a,select,textarea,.ky-acts,._ky-note')) return;
        ev.preventDefault();
        const id = String(row.dataset.saleId || '');
        const on = !row.classList.contains('open');
        row.classList.toggle('open', on);
        top.setAttribute('aria-expanded', on ? 'true' : 'false');
        if (id) {
          if (on) _state.openSales.add(id); else _state.openSales.delete(id);
        }
      };
      top.addEventListener('click', toggle);
      top.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') toggle(ev);
      });
    });

    // ── Bulk-select checkboxes → selection set + sticky send bar ─────────────
    main.querySelectorAll('._ky-pick').forEach(cb => {
      cb.checked = _state.selected.has(String(cb.dataset.id));
      cb.addEventListener('change', () => {
        const id = String(cb.dataset.id);
        if (cb.checked) _state.selected.add(id); else _state.selected.delete(id);
        syncCoChecks(); updateBulkBar();
      });
    });
    main.querySelectorAll('._ky-pick-co').forEach(cb => {
      cb.addEventListener('change', () => {
        const ids = String(cb.dataset.ids || '').split(',').filter(Boolean);
        if (cb.checked) ids.forEach(id => _state.selected.add(String(id)));
        else ids.forEach(id => _state.selected.delete(String(id)));
        syncRowChecks(); syncCoChecks(); updateBulkBar();
      });
    });
    syncCoChecks();
    updateBulkBar();

    refreshBadge();
  }

  // ── Bulk Payday send helpers ───────────────────────────────────────────────
  function kyMain() { return document.getElementById('ky-main'); }
  function syncRowChecks() {
    const main = kyMain(); if (!main) return;
    main.querySelectorAll('._ky-pick').forEach(rc => { rc.checked = _state.selected.has(String(rc.dataset.id)); });
  }
  function syncCoChecks() {
    const main = kyMain(); if (!main) return;
    main.querySelectorAll('._ky-pick-co').forEach(cb => {
      const ids = String(cb.dataset.ids || '').split(',').filter(Boolean);
      const sel = ids.filter(id => _state.selected.has(String(id)));
      cb.checked = ids.length > 0 && sel.length === ids.length;
      cb.indeterminate = sel.length > 0 && sel.length < ids.length;
    });
  }
  function selectedSales() {
    return (_state.all || []).filter(s => _state.selected.has(String(s.id)) && isSendable(s));
  }

  // Make sure the sale row carries a kt before we push to Payday. If the sale
  // was saved name-only, write back the unambiguous name-matched kt (+ links)
  // first — that's the fix for POS "Án kennitölu" claims losing their kt.
  async function ensureKtForSale(sale) {
    if (sale.customer_kt) return { ok: true };
    const fy = sale.customer_id ? (_state.fyrirtMap || {})[sale.customer_id] : null;
    if (fy && fy.kennitala) return { ok: true };
    const bb = sale.customer_base_id ? (_state.baseMap || {})[sale.customer_base_id] : null;
    if (bb && bb.kennitala) return { ok: true };
    const rec = (_state.nameKt || {})[keyName(sale.customer_nafn)];
    if (!rec || !rec.kt) return { ok: false };
    const SB = getSB(); if (!SB) return { ok: false };
    const patch = { customer_kt: rec.kt };
    if (rec.coId != null && sale.customer_id == null) patch.customer_id = rec.coId;
    if (rec.baseId != null && sale.customer_base_id == null) patch.customer_base_id = rec.baseId;
    const r = await SB.from('solur').update(patch).eq('id', sale.id);
    if (r.error) return { ok: false, error: r.error.message };
    Object.assign(sale, patch);   // reflect locally so the UI updates on reload
    return { ok: true, linked: true, kt: rec.kt };
  }

  // Cancellable delay — resolves early if the user hits ⏹ Stöðva.
  function sleep(ms) {
    return new Promise(resolve => {
      let done = false;
      const finish = () => { if (done) return; done = true; clearInterval(iv); clearTimeout(t); resolve(); };
      const t = setTimeout(finish, ms);
      const iv = setInterval(() => { if (_state.stop) finish(); }, 120);
    });
  }

  function updateBulkBar() {
    const bar = document.getElementById('ky-bulkbar');
    if (!bar || _state.sending) return;   // the queue owns the bar while sending
    const sel = selectedSales();
    if (!sel.length) { bar.style.display = 'none'; bar.innerHTML = ''; return; }
    const total = sel.reduce((s, x) => s + (parseFloat(x.samtals) || 0), 0);
    // How many of the selected still need a kt recovered / are unresolvable.
    const noKt = sel.filter(s => {
      if (s.customer_kt) return false;
      const fy = s.customer_id ? (_state.fyrirtMap || {})[s.customer_id] : null;
      if (fy && fy.kennitala) return false;
      const bb = s.customer_base_id ? (_state.baseMap || {})[s.customer_base_id] : null;
      if (bb && bb.kennitala) return false;
      return !((_state.nameKt || {})[keyName(s.customer_nafn)]);
    }).length;
    bar.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:100060;background:#0f172a;color:#fff;box-shadow:0 -8px 24px rgba(0,0,0,.28);padding:12px 18px;display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap';
    bar.innerHTML =
      '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">'
      + '<span style="font-weight:800;font-size:15px">🏦 ' + sel.length + ' ' + (sel.length === 1 ? 'krafa valin' : 'kröfur valdar') + '</span>'
      + '<span style="font-family:ui-monospace,monospace;font-size:14px;color:#bae6fd">' + fmtKr(total) + '</span>'
      + (noKt ? '<span style="font-size:11.5px;color:#fca5a5;background:#450a0a;border:1px solid #7f1d1d;padding:2px 8px;border-radius:99px">⚠️ ' + noKt + ' án kt</span>' : '')
      + '</div>'
      + '<div style="display:flex;align-items:center;gap:8px">'
      + '<button id="_ky-bulk-clear" type="button" style="padding:8px 12px;border:1px solid #334155;background:transparent;color:#cbd5e1;border-radius:8px;cursor:pointer;font:inherit;font-size:13px">Hreinsa</button>'
      + '<button id="_ky-bulk-draft" type="button" title="Stofna aðeins drög í Payday — þú sendir handvirkt þaðan (líka fyrir kúnna sem taka ekki við rafrænum)" style="padding:9px 16px;border:1px solid #64748b;background:#334155;color:#fff;border-radius:8px;cursor:pointer;font:inherit;font-size:13.5px;font-weight:700">📤 Í Payday sem drög</button>'
      + '<button id="_ky-bulk-send" type="button" title="Senda sjálfkrafa (rafrænt ef hægt, annars tölvupóstur)" style="padding:9px 16px;border:none;background:linear-gradient(135deg,#2563eb,#1d4ed8);color:#fff;border-radius:8px;cursor:pointer;font:inherit;font-size:13.5px;font-weight:700">🏦 Senda valdar í Payday</button>'
      + '</div>';
    bar.style.display = '';
    bar.querySelector('#_ky-bulk-clear').addEventListener('click', () => {
      _state.selected.clear(); syncRowChecks(); syncCoChecks(); updateBulkBar();
    });
    bar.querySelector('#_ky-bulk-draft').addEventListener('click', () => sendSelectedQueue('draft'));
    bar.querySelector('#_ky-bulk-send').addEventListener('click', () => sendSelectedQueue('send'));
  }

  // Fjöldasending: hvaða völdu kröfur skila kúnnanum AÐEINS kröfu (ekkert netfang og rafrænu hafnað)? Forskoðun hjá payday-push, þrjár í einu,
  // mest 15 s. Skilar texta í staðfestinguna, eða '' ef engin er. Svari athugunin ekki um allar er það sagt.
  async function adeinsKrafaTexti(sel) {
    const bid = sel.slice(), adeins = []; let svorud = 0, runnid = false;
    const lina = async () => {
      while (bid.length && !runnid) {
        const s = bid.shift(), a = await synaAfhendingu(null, s);
        if (a) svorud++;
        if (a && a.adeinsKrafa) adeins.push(s);
      }
    };
    await Promise.race([Promise.all([lina(), lina(), lina()]), new Promise(r => setTimeout(r, 15000)).then(() => { runnid = true; })]);
    return (adeins.length ? '\n\nEkkert netfang og rafrænum reikningi hafnað: kúnninn fær aðeins kröfu (' + adeins.length + '):\n' +
        adeins.map(s => '• ' + (s.num || '?') + ' ' + (s.customer_nafn || '')).join('\n') + '\nHættu við og sendu þær stakar til að velja netfang.' : '') +
      (svorud < sel.length ? '\n\nEkki tókst að athuga afhendingu á ' + (sel.length - svorud) + ' af ' + sel.length + '.' : '');
  }

  // Sölur sem payday-push festir skýrslu á; búðarsala fær hana aldrei.
  function faerSkyrslu(s) { return ['uttekt', 'vinnublad', 'slokkvikerfi', 'brunakerfi'].includes(String((s && s.source) || '')) || erKerfisSala(s); }
  // Fjöldasending (24.12.2026): sagt fyrir sendingu hvaða kröfur finna enga skýrslu ársins, og eftir á, úr svari payday-push,
  // hvaða kröfur fóru án hennar og hvers vegna. Áður fóru þær þegjandi.
  function anSkyrsluTexti(sel) {
    const an = sel.filter(s => faerSkyrslu(s) && !resolveSkyrsla(s).found);
    return !an.length ? '' : '\n\n' + (_state.skjolVilla ? 'Skýrslulistinn náðist ekki, svo óvíst er hvort skýrsla fylgir' : 'Engin skýrsla ársins fannst fyrir') + ' (' + an.length + '):\n' +
      an.map(s => '• ' + (s.num || '?') + ' ' + (s.customer_nafn || '')).join('\n');
  }
  function skyrslaVantadi(s, j) {
    return !faerSkyrslu(s) || (j && j.attached_report) ? '' : ' — ⚠ ENGIN skýrsla fylgdi' + (j && j.attach_skip_reason ? ' (' + j.attach_skip_reason + ')' : '');
  }

  async function sendSelectedQueue(mode) {
    if (_state.sending) return;
    mode = mode === 'draft' ? 'draft' : 'send';
    const sel = selectedSales();
    if (!sel.length) return;
    // 2026-08-13 (rukkunarkeðju-rannsókn, liður 5): bunkinn sendi 7 kröfur á
    // sömu kennitölu á 78 sekúndum (Vélrás 02.07) — sprengja, ekki afhending.
    // Hópum valið á kennitölu og krefjumst sérstakrar staðfestingar þegar sami
    // kúnni fengi fleiri en eina kröfu í sömu keyrslu, með ábendingu um að
    // sameina frekar (🔗 Sameina flæðið) eða dreifa yfir daga.
    const _byKt = {};
    sel.forEach(s => { const k = String(s.customer_kt || s.customer_nafn || '?'); (_byKt[k] = _byKt[k] || []).push(s); });
    const _multi = Object.entries(_byKt).filter(([, arr]) => arr.length > 1);
    if (mode !== 'draft' && _multi.length) {
      const lines = _multi.map(([kt, arr]) => '• ' + (arr[0].customer_nafn || kt) + ': ' + arr.length + ' kröfur (' +
        arr.reduce((t, s) => t + (Number(s.samtals) || 0), 0).toLocaleString('is-IS') + ' kr)').join('\n');
      if (!confirm('⚠ Sami kúnni fengi FLEIRI EN EINA kröfu í þessari keyrslu:\n\n' + lines +
        '\n\nÍhugaðu að sameina sölurnar í einn reikning (🔗 Sameina) eða dreifa sendingum yfir daga.\n\nSenda samt allar núna?')) return;
    }
    const note = mode === 'draft'
      ? 'Aðeins DRÖG verða stofnuð í Payday — þú sendir þau handvirkt þaðan.'
      : 'Reikningar SENDAST sjálfkrafa (rafrænt ef kúnni tekur við því, annars í tölvupósti).';
    const bar = document.getElementById('ky-bulkbar');
    let adeins = '';
    if (mode !== 'draft') {
      _state.sending = true;   // stikan stendur kyrr og tvísmellur gerir ekkert á meðan athugað er
      const sendTakki = bar && bar.querySelector('#_ky-bulk-send');
      if (sendTakki) { sendTakki.disabled = true; sendTakki.textContent = 'Athuga afhendingu…'; }
      try { adeins = await adeinsKrafaTexti(sel); } catch (_) {}
      _state.sending = false;
      // Hak sem var tekið af (eða „Hreinsa“) á meðan athugað var má aldrei fara út: listinn er bundinn í `sel` áður en biðin hófst.
      const nu = new Set(selectedSales().map(s => String(s.id)));
      if (nu.size !== sel.length || sel.some(s => !nu.has(String(s.id)))) { updateBulkBar(); alert('Valið breyttist á meðan afhendingin var athuguð. Ekkert var sent. Ýttu aftur á „Senda“.'); return; }
    }
    if (!confirm((mode === 'draft' ? 'Stofna drög fyrir ' : 'Senda ') + sel.length + ' ' + (sel.length === 1 ? 'kröfu' : 'kröfur') + ' í Payday?\n\nEin og ein, ~6 sek á milli. ' + note + adeins + anSkyrsluTexti(sel))) { updateBulkBar(); return; }
    _state.sending = true; _state.stop = false;
    const DELAY = 6000;
    const results = [];
    function renderProgress(done, statusText) {
      const bar = document.getElementById('ky-bulkbar');   // sótt í hvert sinn: endurteiknist listinn er gamla stikan horfin og „Stöðva“ með
      if (!bar) return;
      const pct = Math.round((done / sel.length) * 100);
      bar.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:100060;background:#0f172a;color:#fff;box-shadow:0 -8px 24px rgba(0,0,0,.28);padding:12px 18px;display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap';
      bar.style.display = '';
      bar.innerHTML =
        '<div style="flex:1;min-width:220px">'
        + '<div style="font-weight:700;font-size:14px;margin-bottom:6px">🏦 Sendi kröfur í Payday… ' + done + '/' + sel.length + '</div>'
        + '<div style="height:6px;background:#1e293b;border-radius:99px;overflow:hidden"><div style="height:100%;width:' + pct + '%;background:linear-gradient(90deg,#2563eb,#38bdf8);transition:width .3s"></div></div>'
        + '<div style="font-size:11.5px;color:#94a3b8;margin-top:5px">' + esc(statusText || '') + '</div>'
        + '</div>'
        + '<button id="_ky-bulk-stop" type="button" style="padding:9px 14px;border:1px solid #7f1d1d;background:#450a0a;color:#fecaca;border-radius:8px;cursor:pointer;font:inherit;font-size:13px;font-weight:700">⏹ Stöðva</button>';
      const sb = bar.querySelector('#_ky-bulk-stop');
      if (sb) sb.addEventListener('click', () => { _state.stop = true; sb.textContent = '⏹ Stöðva… (klára núverandi)'; sb.disabled = true; });
    }
    renderProgress(0, 'Undirbý…');
    let sent = 0, failed = 0, skipped = 0;
    for (let i = 0; i < sel.length; i++) {
      if (_state.stop) { skipped = sel.length - i; break; }
      const sale = sel[i];
      renderProgress(i, (sale.num || '') + ' · ' + (sale.customer_nafn || ''));
      try {
        const ke = await ensureKtForSale(sale);
        if (!ke.ok) { failed++; results.push({ num: sale.num, ok: false, error: 'vantar kt' }); }
        else {
          const r = await fetch('/api/payday-push', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sale_id: sale.id, mode }),
          });
          const j = await r.json().catch(() => ({}));
          if (!r.ok || !j.ok) {
            if (j && j.retriedWithoutElectronic) synaXmlHofnun(sale, j);   // glugginn strax; sendingin heldur áfram
            if (j && j.gate === 'duplicate') throw new Error('möguleg tvírukkun við ' + ((j.twin && j.twin.num) || '?') + ' — sendu þessa STAKA („Krafa send") og hakaðu við „tvö aðskilin verk"');
            throw new Error(j.error || ('HTTP ' + r.status));
          }
          markWorkflowSent(sale, j);
          if (j.fellBackToNonElectronic) synaXmlHofnun(sale, j);
          sent++; results.push({ num: sale.num, ok: true, dlv: deliveryNote(j) + skyrslaVantadi(sale, j) });
          _state.selected.delete(String(sale.id));
        }
      } catch (e) {
        failed++; results.push({ num: sale.num, ok: false, error: (e.message || String(e)) });
      }
      renderProgress(i + 1, '✓ Sendar: ' + sent + ' · ✗ Villur: ' + failed);
      if (i < sel.length - 1 && !_state.stop) await sleep(DELAY);
    }
    _state.sending = false; _state.stop = false;
    const failLines = results.filter(r => !r.ok).map(r => '• ' + (r.num || '?') + ': ' + (r.error || 'villa')).join('\n');
    const okLines = results.filter(r => r.ok && r.dlv).map(r => '• ' + (r.num || '?') + r.dlv).join('\n');
    alert('🏦 Payday sendingar\n\n✓ Sendar: ' + sent + '\n✗ Villur: ' + failed +
      (skipped ? ('\n⏸ Sleppt (stöðvað): ' + skipped) : '') +
      (okLines ? ('\n\n' + okLines) : '') +
      (failLines ? ('\n\n' + failLines) : ''));
    await load(_state.month);
    refreshBadge();
  }

  // Hvernig var afhent — lesið úr payday-push svarinu (delivery/email_used/
  // fellBackToNonElectronic) svo notandinn sjái strax hvert reikningurinn fór.
  // Barst kúnnanum ekkert? Rafrænu hafnað eða sleppt (eða engin leið) OG enginn póstur. Drög eru ekki sending.
  function ekkertAfhent(j) { return !!(j && j.mode !== 'draft' && !j.email_used && (j.fellBackToNonElectronic || j.rafraent_sleppt || j.delivery === 'none')); }
  function oafhentTexti(sale, j) {
    return '⚠ ' + ((sale && sale.num) || 'Salan') + ': aðeins krafan var stofnuð í banka.\n\nReikningurinn fór EKKI til viðskiptavinarins' +
      (j && (j.fellBackToNonElectronic || j.rafraent_sleppt) ? ' (rafrænum reikningi er hafnað og ekkert netfang er skráð)' : ' (ekkert netfang er skráð)') +
      '.\n\nBiddu um netfang, skráðu það á viðskiptavininn og sendu honum reikninginn.';
  }
  // Tilkynning eftir staka sendingu. Barst ekkert kúnnanum er sagt það með glugga sem þarf að loka; XML-glugginn
  // (synaXmlHofnun) sér um það sjálfur nema payday-push hafi sleppt málinu (bord_sleppt → enginn gluggi).
  function tilkynnaSendingu(sale, j) {
    if (j.fellBackToNonElectronic && !j.bord_sleppt) return;
    if (ekkertAfhent(j)) return alert(oafhentTexti(sale, j));
    if (window.Toast && Toast.show) Toast.show('🏦 ✓ Krafa send í Payday' + deliveryNote(j));
  }

  function deliveryNote(j) {
    if (!j) return '';
    if (ekkertAfhent(j)) return ' — ⚠ aðeins krafa stofnuð, reikningurinn fór EKKI til viðskiptavinar. Biddu um netfang og sendu hann';
    if (j.fellBackToNonElectronic) return j.mode === 'draft' ? ' — rafrænt hafnað, stofnað sem drög (ekkert sent)' : ' — rafrænt hafnað, sent í pósti á ' + j.email_used;
    if (j.rafraent_sleppt) return ' — rafrænt sleppt (kúnni hafnar rafrænu)' + (j.email_used ? ', ✉ ' + j.email_used : '');
    if (j.delivery === 'both') return ' — ⚡ rafrænt + ✉ ' + (j.email_used || 'póstafrit');
    if (j.delivery === 'electronic') return ' — ⚡ rafrænt (ekkert póstafrit)';
    if (j.delivery === 'email') return ' — ✉ ' + (j.email_used || 'tölvupóstur');
    if (j.delivery === 'none' && j.mode !== 'draft') return ' — ⚠ engin afhending';
    return '';
  }

  // 2026-09-14 (Agnar): „það mætti poppa upp villa strax upp á skjáinn og setja á þjónustuborð".
  // Tvítakagáttin í payday-push (gate:'duplicate'): sama kt, sömu línur, sama upphæð, þegar send. Oftast mistök —
  // en stundum tvö aðskilin verk (tvö hús sama félags). Meðvituð ákvörðun: hak + „Senda samt". Skilar true/false.
  function spyrjaTvirukkun(sale, j) {
    return new Promise(resolve => {
      const t = (j && j.twin) || {};
      const dags = String(t.krafa_sent_at || '').slice(0, 10).split('-').reverse().join('/');
      const ov = document.createElement('div');
      ov.id = '_ky-tvirukkun';
      ov.style.cssText = 'position:fixed;inset:0;z-index:100095;background:rgba(15,23,42,.62);display:flex;align-items:center;justify-content:center;padding:16px;font-family:inherit';
      ov.innerHTML =
        '<div role="dialog" aria-modal="true" style="background:#fff;border-radius:14px;border-top:5px solid #d97706;box-shadow:0 24px 64px rgba(0,0,0,.4);width:min(520px,calc(100vw - 24px));padding:18px 20px;color:#0f172a">' +
          '<div style="font-size:16px;font-weight:800;color:#92400e;margin-bottom:6px">⚠ Möguleg tvírukkun</div>' +
          '<div style="font-size:13.5px;line-height:1.55;color:#334155">' +
            '<b>' + esc((sale && sale.num) || '') + '</b> · ' + esc((sale && sale.customer_nafn) || '') + '<br>' +
            'er með nákvæmlega sömu línur og sömu upphæð og <b>' + esc(t.num || ('#' + (t.id || '?'))) + '</b>' +
            (dags ? ', sem var send ' + esc(dags) : '') + (t.samtals != null ? ' (' + esc(Number(t.samtals).toLocaleString('is-IS')) + ' kr)' : '') + ', á sömu kennitölu.' +
          '</div>' +
          '<label style="display:flex;gap:10px;align-items:flex-start;margin:14px 0 4px;padding:11px 12px;border:1.5px solid #fde68a;background:#fffbeb;border-radius:10px;cursor:pointer;font-size:13.5px;font-weight:600;color:#78350f">' +
            '<input type="checkbox" id="_ky-tvi-hak" style="width:20px;height:20px;margin-top:1px;flex:0 0 auto">' +
            '<span>Þetta eru tvö aðskilin verk (t.d. tvö hús sama félags) — senda þessa kröfu líka.</span></label>' +
          '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px;flex-wrap:wrap">' +
            '<button type="button" id="_ky-tvi-nei" style="padding:10px 16px;min-height:44px;border:1px solid #cbd5e1;background:#fff;border-radius:9px;cursor:pointer;font:inherit;font-size:14px;color:#475569">Hætta við</button>' +
            '<button type="button" id="_ky-tvi-ja" disabled style="padding:10px 18px;min-height:44px;border:0;background:#b45309;color:#fff;border-radius:9px;cursor:pointer;font:inherit;font-size:14px;font-weight:800;opacity:.45">🏦 Senda samt</button>' +
          '</div></div>';
      document.body.appendChild(ov);
      const hak = ov.querySelector('#_ky-tvi-hak'), ja = ov.querySelector('#_ky-tvi-ja');
      const loka = v => { ov.remove(); resolve(v); };
      hak.addEventListener('change', () => { ja.disabled = !hak.checked; ja.style.opacity = hak.checked ? '1' : '.45'; });
      ja.addEventListener('click', () => { if (hak.checked) loka(true); });
      ov.querySelector('#_ky-tvi-nei').addEventListener('click', () => loka(false));
      ov.addEventListener('click', e => { if (e.target === ov) loka(false); });
    });
  }

  // Þegar payday-push segir að Payday hafi hafnað rafrænum reikningi (XML) — fellBackToNonElectronic
  // (reikningur fór án XML) eða retriedWithoutElectronic (enginn reikningur) — opnast þessi gluggi
  // STRAX, í stað smá-toasts sem hvarf (Plaza 31.08.). Málið á Þjónustuborðinu stofnar payday-push
  // sjálft og skilar bord_mal_id. Í fjöldasendingu bætast færslur í sama glugga meðan sendingin
  // heldur áfram. Vörður: tools/audit-payday-xml-skraning.cjs.
  function synaXmlHofnun(sale, j) {
    j = j || {};
    // Agnar 02.12.2026: „Payday hafnaði aðeins XML … vill þetta ekki lengur á borðið hjá mér.“ Reikningurinn
    // fór (póstur eða krafa í netbanka) og payday-push stofnaði ekkert mál → enginn gluggi heldur.
    if (j.bord_sleppt) return;
    let box = document.getElementById('_ky-xml-hofnun');
    if (!box) {
      box = document.createElement('div');
      box.id = '_ky-xml-hofnun';
      box.setAttribute('role', 'alertdialog');
      box.setAttribute('aria-modal', 'true');
      box.setAttribute('aria-labelledby', '_ky-xml-hofnun-titill');
      box.style.cssText = 'position:fixed;inset:0;z-index:100080;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:16px';
      box.innerHTML =
        '<div style="background:#fff;color:#0f172a;max-width:560px;width:100%;max-height:85vh;overflow:auto;border-radius:12px;box-shadow:0 20px 50px rgba(0,0,0,.35);border-top:6px solid #dc2626">'
        + '<div style="padding:16px 18px 6px">'
        + '<div id="_ky-xml-hofnun-titill" style="font-size:17px;font-weight:800;color:#b91c1c">⚠ Payday hafnaði rafrænum reikningi (XML)</div>'
        + '<div style="font-size:12.5px;color:#475569;margin-top:4px">Mál er stofnað á Þjónustuborðinu. Taki viðskiptavinurinn við rafrænum reikningum: sendu XML handvirkt úr Payday.</div>'
        + '</div>'
        + '<div class="_ky-xml-listi" style="padding:6px 18px"></div>'
        + '<div style="padding:10px 18px 16px;display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap">'
        + '<a href="#bord" class="_ky-xml-bord" style="padding:9px 14px;border:1px solid #cbd5e1;border-radius:8px;color:#0f172a;text-decoration:none;font-size:13px;font-weight:700">Opna Þjónustuborð</a>'
        + '<button type="button" class="_ky-xml-loka" style="padding:9px 16px;border:0;background:#b91c1c;color:#fff;border-radius:8px;cursor:pointer;font:inherit;font-size:13.5px;font-weight:700">Ég skil</button>'
        + '</div></div>';
      document.body.appendChild(box);
      const loka = () => box.remove();
      box.querySelector('._ky-xml-loka').addEventListener('click', loka);
      box.querySelector('._ky-xml-bord').addEventListener('click', loka);
      try { box.querySelector('._ky-xml-loka').focus(); } catch (_) {}
    }
    const created = j.created || null;
    const nr = created && (created.number || created.invoiceNumber);
    const paydayUrl = created && created.id ? 'https://app.payday.is/is/invoice/' + encodeURIComponent(created.id) + '/' : null;
    const hvad = j.retriedWithoutElectronic
      ? 'Enginn reikningur var búinn til — salan er EKKI merkt send. Athugaðu í Payday.'
      : (j.mode !== 'draft' && !j.email_used)
        ? 'Aðeins krafan fór í netbanka. Reikningur' + (nr ? ' ' + nr : '') + ' fór EKKI til viðskiptavinarins (ekkert netfang skráð). Biddu um netfang og sendu hann.'
        : 'Reikningur' + (nr ? ' ' + nr : '') + ' fór ÁN XML' + (j.mode === 'draft' ? ' — sem drög.' : ' — sendur í pósti á ' + j.email_used + '.');
    const rad = document.createElement('div');
    rad.className = '_ky-xml-rad';
    rad.style.cssText = 'border:1px solid #fecaca;background:#fef2f2;border-radius:8px;padding:10px 12px;margin:8px 0;font-size:13px;line-height:1.45';
    rad.innerHTML =
      '<div style="font-weight:700">' + esc([(sale && sale.num) || '', (sale && sale.customer_nafn) || ''].filter(Boolean).join(' · ') || 'Krafa') + '</div>'
      + '<div>' + esc(hvad) + '</div>'
      + ((j.xml_villa || j.error) ? '<div style="color:#7f1d1d;font-size:12px;margin-top:4px;word-break:break-word">Villa frá Payday: ' + esc(String(j.xml_villa || j.error).slice(0, 300)) + '</div>' : '')
      + '<div style="margin-top:6px;display:flex;gap:12px;flex-wrap:wrap;font-size:12.5px">'
      + (paydayUrl ? '<a href="' + esc(paydayUrl) + '" target="_blank" rel="noopener" style="color:#1d4ed8;font-weight:700">Opna í Payday ↗</a>' : '')
      + (j.bord_mal_id ? '<span style="color:#334155">Mál #' + esc(String(j.bord_mal_id)) + ' á Þjónustuborði</span>' : '<span style="color:#b45309">Mál náðist ekki á Þjónustuborðið — láttu vita</span>')
      + '</div>';
    box.querySelector('._ky-xml-listi').appendChild(rad);
  }

  // ── Shared per-company / per-row builders (used by all three view modes) ────
  // Identity block: kt (direct or 🔗 name-recovered) + email + clickable name.
  function companyIdentity(grp) {
    const sales = grp.sales;
    const fy = grp.id ? (_state.fyrirtMap || {})[grp.id] : null;
    const firstSale = sales[0] || {};
    const baseRow = firstSale.customer_base_id ? (_state.baseMap || {})[firstSale.customer_base_id] : null;
    const directKt = (firstSale.customer_kt) || (fy && fy.kennitala) || (baseRow && baseRow.kennitala) || null;
    // 2026-08-05: recovered (nameKt) is looked up regardless of directKt now —
    // a sale can carry a real customer_kt yet still miss customer_id/base_id
    // (exactly the Engjasel 31 case: kt WAS null too here, but the general
    // fix is the same either way) — email fallback shouldn't depend on kt
    // already being present.
    const recovered = (_state.nameKt || {})[keyName(grp.display)] || null;
    const email = firstSale.krafa_netfang || (fy && fy.netfang) || (baseRow && baseRow.netfang) || (recovered && recovered.netfang) || null;
    const ktHtml = directKt
      ? '<span style="color:#475569;font-family:ui-monospace,Menlo,monospace;font-size:11px">' + esc(directKt) + '</span>'
      : recovered
        ? '<span title="kt fannst sjálfkrafa út frá nafni — vistast við sendingu í Payday" style="color:#b45309;font-family:ui-monospace,Menlo,monospace;font-size:11px">🔗 ' + esc(recovered.kt) + '</span>'
        : '<span style="color:#dc2626;font-weight:700">⚠️ vantar kt</span>';
    const metaHtml = [
      ktHtml,
      email ? '<span style="color:#0369a1">📧 ' + esc(email) + '</span>'
            : '<span style="color:#b45309">⚠️ vantar netfang</span>',
    ].join(' · ');
    // Hlekkjanlegt nafn: beint customer_id, annars fyrirtaeki fundið eftir kt,
    // annars nafna-endurheimtin (rec.coId) — úttektar-sölur bera oft ekkert id.
    const ktSites = (directKt && _state.fyrirtIdsByKt && _state.fyrirtIdsByKt[directKt]) || [];
    const linkId = grp.id
      || (ktSites.length === 1 ? ktSites[0] : null)
      || (recovered && recovered.coId)
      || null;
    const nameHtml = linkId
      ? `<a href="#" class="_ky-co-link" data-co-id="${linkId}" style="color:#0f172a;text-decoration:none;border-bottom:1px dotted #94a3b8;cursor:pointer">${esc(grp.display)}</a>`
      : esc(grp.display);
    return { fy, firstSale, baseRow, directKt, recovered, email, metaHtml, nameHtml };
  }
  // Aging distribution → mini stacked bar + "elstu N d." label.
  function agingBarFor(sales) {
    let agG = 0, agA = 0, agR = 0, oldestD = 0;
    sales.forEach(s => { const d = daysAgo(s.created_at) || 0; const amt = parseFloat(s.samtals) || 0; if (d > oldestD) oldestD = d; if (d > 60) agR += amt; else if (d > 30) agA += amt; else agG += amt; });
    const agTot = agG + agA + agR || 1;
    const agBar = '<div style="height:6px;border-radius:99px;overflow:hidden;display:flex;background:#eef1f6;width:180px;max-width:44vw;margin-top:6px">' +
      (agG ? '<div style="width:' + (agG / agTot * 100) + '%;background:#22c55e"></div>' : '') +
      (agA ? '<div style="width:' + (agA / agTot * 100) + '%;background:#f59e0b"></div>' : '') +
      (agR ? '<div style="width:' + (agR / agTot * 100) + '%;background:#ef4444"></div>' : '') +
    '</div>';
    const oldestLbl = oldestD > 60 ? 'elstu 60+ d.' : ('elstu ' + oldestD + ' d.');
    return { agBar, oldestLbl };
  }
  // ── 📄 Úttektarskýrsla per krafa (2026-07-16) ──────────────────────────────
  // Resolve the inspection report for the sale's YEAR: (1) fyrirtækjaviðhengi
  // (CompanyAttachments, kind='skyrsla', sama ár — sama og payday-push notar),
  // (2) customer_documents (doc_type='uttektarskyrsla', sama ár) á ÞESSUM stað
  // (solur.customer_id). Kennitala / customer_base_id er EKKI einkvæm — 19 kt
  // ná yfir 78 staði (Center Hótel, Pizzan, Heimaleiga). Fyrsta systkini-skýrsla
  // málaði Arnarhvoll með Skjaldbreið. Skilar {found, ...} — aldrei giskað.
  // 03.12.2026: reikningur úr sameiginlega spjaldinu „Skýrsla og reikningur“ (546) ber source = kóða kerfisins og lykilinn
  // „[kóði:tímabil]“ í krafa_note. Slík sala fær AÐEINS skýrslu síns kerfis — aldrei slökkvitækjaskýrslu staðarins.
  const KERFIS_NOFN = { vatnsudakerfi: 'Vatnsúðakerfisskýrsla', stigleidsla: 'Stigleiðsluskýrsla', neydarlysing: 'Neyðarlýsingarskýrsla' };
  const EKKI_KERFI = { '': 1, uttekt: 1, slokkvikerfi: 1, brunakerfi: 1, vinnublad: 1, pos: 1, sala: 1, bud: 1 };
  function kerfisLykill(s) { const src = String((s && s.source) || '').toLowerCase(); const m = /\[([a-z0-9_]+):([^\]]+)\]/i.exec(String((s && s.krafa_note) || '')); return m && m[1].toLowerCase() === src ? m[2] : ''; }
  function erKerfisSala(s) { const src = String((s && s.source) || '').toLowerCase(); return !EKKI_KERFI[src] && !!(KERFIS_NOFN[src] || kerfisLykill(s)); }
  function kerfisTegundir() { const t = new Set(Object.keys(KERFIS_NOFN)); (_state.all || []).forEach(s => { if (erKerfisSala(s)) t.add(String(s.source).toLowerCase()); }); return Array.from(t); }
  // 03.12.2026 (prófun 2): tvær ársfjórðungsskýrslur sama árs hétu báðar „Vatnsúðakerfisskýrsla 2026" í sendiglugga og sem viðhengi.
  // Lykill „2026-Q3" → „ Q3"; ársskýrsla (lykill „2026") fær ekkert viðskeyti.
  function kerfisTimabil(s) { const m = /^\d{4}-(.+)$/.exec(kerfisLykill(s)); return m ? ' ' + m[1] : ''; }
  function skyrslaNafn(s) { const src = String((s && s.source) || '').toLowerCase(); return src === 'slokkvikerfi' ? 'Slökkvikerfisskýrsla' : src === 'brunakerfi' ? 'Brunakerfisskýrsla' : erKerfisSala(s) ? (KERFIS_NOFN[src] || 'Skoðunarskýrsla') + kerfisTimabil(s) : 'Úttektarskýrsla'; }
  // 16.12.2026 (2aa4ef23): „Leiðrétting á R-…" stöðvar tvírukkun (517) — nótan má breytast, merkið helst fremst.
  function medLeidrettingu(fyrri, ny) {
    const RS = window.ReikningurSolu;
    const num = RS && RS.leidrettirNum ? RS.leidrettirNum({ krafa_note: fyrri }) : '';
    return num && RS.leidrettirNum({ krafa_note: ny }) !== num ? 'Leiðrétting á ' + num + (ny ? ' · ' + ny : '') : ny;
  }
  function resolveSkyrsla(s) {
    let yr = String(s.uttektar_ar || new Date(s.created_at || Date.now()).getFullYear());
    const candidateIds = [];
    if (s.customer_id) candidateIds.push(s.customer_id);
    const rec = (_state.nameKt || {})[keyName(s.customer_nafn)] || null;
    const kt = (s.customer_kt || (rec && rec.kt) || '').trim();
    const ktSites = (kt && _state.fyrirtIdsByKt && _state.fyrirtIdsByKt[kt]) || [];
    // Án customer_id: nafn-endurheimt eða kt AÐEINS þegar kt-in á einn stað.
    if (!candidateIds.length && rec && rec.coId != null) candidateIds.push(rec.coId);
    if (!candidateIds.length && ktSites.length === 1) candidateIds.push(ktSites[0]);
    // 05.10.2026 (Agnar: slökkvikerfisreikningur „fari í kröfuyfirlit með skýrslunni og sendir hana með"): reikningur
    // úr slökkvikerfisskoðun (386, source 'slokkvikerfi') fær AÐEINS slökkvikerfisskýrslu sama staðar og árs. Hótel
    // Varmaland á bæði slökkvitækja-úttektarskýrslu og slökkvikerfisskýrslu 2026 — gamla röðunin (úttektarskýrsla
    // fyrst, viðhengi fyrst) hefði sent slökkvitækjaskýrsluna með eldhúskerfisreikningnum. Annað óbreytt.
    const slokkvikerfi = String(s.source || '').toLowerCase() === 'slokkvikerfi';
    // 05.10.2026: brunakerfisreikningur fær AÐEINS brunakerfisskýrslu (R-001081 / R-001082 fengu slökkvitækjaskýrsluna)
    const brunakerfi = String(s.source || '').toLowerCase() === 'brunakerfi';
    // 03.12.2026: sala úr vinnuformi þjónustukerfis (úðakerfi, stigleiðsla …) er afgreidd HÉR, á undan fyrirtækjaviðhengjunum
    // (þar eru slökkvitækjaskýrslur): skýrsla SAMA kerfis, staðar og tímabils (lykillinn í krafa_note = skyrsla_vidbot.k);
    // án lykils aðeins þegar kerfið á eina skýrslu það ár. Aldrei skýrsla úr öðru kerfi.
    if (erKerfisSala(s)) {
      const kerfisTeg = String(s.source || '').toLowerCase(), lyk = kerfisLykill(s), minar = [];
      candidateIds.forEach(id => ((_state.docsByCo || {})[String(id)] || []).forEach(d => { if (d.doc_type === kerfisTeg && d.storage_path && !minar.includes(d)) minar.push(d); }));
      const sama = minar.filter(d => String(d.year || '') === yr);
      const hitt = (lyk && minar.find(d => String(d.k || '') === lyk)) || (sama.length === 1 && (!lyk || !sama[0].k) ? sama[0] : null);
      return hitt ? { found: true, kind: 'doc', doc: hitt, year: yr, nafn: skyrslaNafn(s) } : { found: false, year: yr, villa: !!_state.skjolVilla };
    }
    // 1) customer_documents — AÐEINS þessi staður. Base/kt-víðar raðir eru
    // notaðar aðeins þegar kt-in á einn stað (ótvírætt). Annars: engin skýrsla.
    const docs = [];
    candidateIds.forEach(id => ((_state.docsByCo || {})[String(id)] || []).forEach(d => { if (!docs.includes(d)) docs.push(d); }));
    if (!docs.length && !candidateIds.length && ktSites.length <= 1) {
      const baseIds = [];
      if (s.customer_base_id) baseIds.push(s.customer_base_id);
      if (kt && _state.baseIdByKt && _state.baseIdByKt[kt] != null) baseIds.push(_state.baseIdByKt[kt]);
      if (rec && rec.baseId != null && !baseIds.includes(rec.baseId)) baseIds.push(rec.baseId);
      baseIds.forEach(id => ((_state.docsByBase || {})[String(id)] || []).forEach(d => { if (!docs.includes(d)) docs.push(d); }));
    }
    // 05.10.2026 (Agnar: „skýrslurnar haldast við reikningana úr sínu kerfi"): hver reikningur fær AÐEINS skýrslu úr sínu
    // kerfi. Annar reikningur (ársskoðun, söluborð) fær aðeins úttektarskýrslu.
    const teg = slokkvikerfi ? 'slokkvikerfi' : brunakerfi ? 'brunakerfi' : 'uttektarskyrsla';
    const arsins = y => docs.filter(d => d.doc_type === teg && String(d.year || '') === y && (d.drive_file_id || d.storage_path));
    let gild = arsins(yr);
    // Leiðrétting yfir áramót: skýrsla kerfisins getur verið merkt ári nýju sölunnar, ekki þeirrar gömlu — sama varaleið og payday-push,
    // og aðeins þegar lesturinn tókst og ekkert skjal er til fyrir gamla árið (heldur ekki á Drive).
    const arNyju = String(new Date(s.created_at || Date.now()).getFullYear());
    if ((slokkvikerfi || brunakerfi) && arNyju !== yr && !gild.length && !_state.skjolVilla && arsins(arNyju).some(d => d.storage_path)) { yr = arNyju; gild = arsins(yr); }
    // 2) fyrirtækjaviðhengi (Supabase samningar-bucket) — slökkvitækjaskýrslur; slökkvikerfis- og brunakerfisskýrslur eru aldrei þar
    if (!slokkvikerfi && !brunakerfi) try {
      if (window.CompanyAttachments && CompanyAttachments.list) {
        for (const coId of candidateIds) {
          const atts = CompanyAttachments.list(coId) || [];
          // 05.10.2026: viðhengi með brunakerfis-/slökkvikerfisnafni er aldrei slökkvitækjaskýrsla (gömul kind 'skyrsla')
          // 17.11.2026 (tveir raunreikningar): reikningur endurgerður á NÝJA kt eftir kredit tók gömlu skýrsluna (gamalt nafn,
          // gömul kt) af því hún var sú eina/fyrsta. Nú: skýrsla á sömu kt og reikningurinn gengur fyrir, svo nýjasta; stemmi
          // kt skýrslunnar ekki er það merkt (ktMisraemi) og sendiglugginn segir frá — payday-push stöðvar þá sendinguna.
          const ktS = String(kt || '').replace(/\D/g, '');
          const ktN = a => { const m = /(\d{6})-(\d{4})/.exec(String((a && a.name) || '')); return m ? m[1] + m[2] : ''; };
          const cand = atts.filter(a => a && a.kind === 'skyrsla' && !a.leyst_af && String(a.year || '') === yr && !/brunakerfi|brunavi[ðd]v[öo]run|sl[öo]kkvikerfi/i.test(String(a.name || '')))
            .sort((a, b) => String((b && b.uploaded_at) || '').localeCompare(String((a && a.uploaded_at) || '')));
          const hit = cand.find(a => ktS.length === 10 && ktN(a) === ktS) || cand[0];
          if (hit) return { found: true, kind: 'att', coId, att: hit, year: yr, val: { fjoldi: Math.max(cand.length, gild.length), astaeda: 'vidhengi' },
            ktMisraemi: (ktS.length === 10 && ktN(hit) && ktN(hit) !== ktS) ? { skyrsla: ktN(hit), reikningur: ktS } : null };
        }
      }
    } catch (_) {}
    // 3) skýrsluskjal ársins. Vísi skoðunin sjálf á skýrslu ræður hún; annars velur 517 (par við reikninginn → nýjasta skoðun →
    // hæsta id), sama fall og payday-push notar. `val` segir sendiglugganum hve margar komu til greina og hvað réð.
    const tengd = slokkvikerfi ? (_state.skDocBySala || {})[String(s.id)]
      : brunakerfi ? ((_state.bkDocBySala || {})[String(s.id)] || (_state.bkDocByNum || {})[String(s.num)]) : null;
    const beint = tengd != null && gild.find(d => String(d.id) === tengd);
    const v = beint ? { skjal: beint, fjoldi: gild.length, astaeda: 'tengd' } : window.ReikningurSolu ? ReikningurSolu.veljaSkyrslu(s, gild, _state.porSkyrslu) : { skjal: gild[0] };
    if (v.skjal) return { found: true, kind: 'doc', doc: v.skjal, year: yr, nafn: skyrslaNafn(s), val: { fjoldi: v.fjoldi, astaeda: v.astaeda, hinar: gild.filter(d => d !== v.skjal) } };
    return { found: false, year: yr, villa: !!_state.skjolVilla };
  }
  function enginSkyrslaTexti(s, res) {
    return res.villa ? 'Skýrslulistinn náðist ekki, svo ekki er vitað hvort skýrsla er til. Endurhladdu síðuna.' : 'Engin ' + skyrslaNafn(s).toLowerCase() + ' fundin fyrir ' + res.year;
  }
  // Fleiri en ein gild skýrsla ársins → hver var valin og hvers vegna (sendiglugginn). '' þegar ekkert val þurfti.
  function valTexti(s, res) {
    const v = res && res.val; if (!v || !(v.fjoldi > 1)) return '';
    const heiti = d => 'skjal ' + d.id + (d.skodun_ar_man || d.doc_date ? ' (' + String(d.skodun_ar_man || d.doc_date).split('-').reverse().join('.') + ')' : ' (engin dagsetning)');
    const af = { tengd: 'skoðunin sjálf vísar á hana', par: 'hún er pöruð við ' + (s.num || 'þennan reikning'), dagsetning: 'skoðunardagsetning hennar er nýjust af þeim sem eru skráðar',
      id: 'hún var skráð síðast (skoðunardagsetning sker ekki úr)', geymsla: 'hinar eru aðeins á Drive og verða ekki festar við kröfu', vidhengi: 'hún er í skjölum fyrirtækisins', thjonn: 'hún er sú sem Payday festir við kröfuna' }[v.astaeda];
    return v.fjoldi + ' skýrslur ' + res.year + ' koma til greina. Valin: ' + (res.kind === 'att' ? '„' + (res.att.name || '') + '“' : heiti(res.doc)) + ', af því að ' + af + '.' +
      (v.hinar && v.hinar.length ? ' Ekki valin: ' + v.hinar.map(heiti).join(', ') + '.' : '') +
      (_state.porVilla && (v.astaeda === 'dagsetning' || v.astaeda === 'id') ? ' Pörun við reikninga náðist ekki og réð því engu.' : '');
  }
  // Open the resolved report in a new tab (attachment → public storage URL /
  // preview; customer_documents → storage URL else Drive viewer).
  async function openSkyrsla(res) {
    if (res.kind === 'att' && res.att) {
      if (res.att.path && window.CompanyAttachments && CompanyAttachments.getPublicUrl) {
        const url = await CompanyAttachments.getPublicUrl(res.att.path);
        if (url) { window.open(url, '_blank', 'noopener'); return; }
      }
      if (window.CompanyAttachments && CompanyAttachments.openPreview) { CompanyAttachments.openPreview(res.att); return; }
      throw new Error('Gat ekki opnað skýrsluna.');
    }
    if (res.kind === 'doc' && res.doc) {
      if (res.doc.storage_path && window.CompanyAttachments && CompanyAttachments.getPublicUrl) {
        const url = await CompanyAttachments.getPublicUrl(res.doc.storage_path);
        if (url) { window.open(url, '_blank', 'noopener'); return; }
      }
      if (res.doc.drive_file_id && String(res.doc.drive_file_id).indexOf('sb:') !== 0) {
        window.open('https://brunaholf.netlify.app/api/skjal?id=' + encodeURIComponent(res.doc.drive_file_id), '_blank', 'noopener');
        return;
      }
    }
    throw new Error('Skjalið fannst ekki.');
  }
  // Úttektarskýrsla sölu → viðhengi ({url} eða {driveId}) fyrir 📧 Senda-gluggann.
  async function skyrslaAttachment(res) {
    if (!res || !res.found) return null;
    const fn = (res.nafn || 'Úttektarskýrsla') + (res.year ? ' ' + res.year : '') + '.pdf';   // 05.10.2026: Brunakerfis-/Slökkvikerfisskýrsla heitir sínu nafni
    const getUrl = window.CompanyAttachments && CompanyAttachments.getPublicUrl;
    if (res.kind === 'att' && res.att && res.att.path && getUrl) {
      const url = await CompanyAttachments.getPublicUrl(res.att.path);
      return url ? { filename: fn, url: url } : null;
    }
    if (res.kind === 'doc' && res.doc) {
      if (res.doc.storage_path && getUrl) {
        const url = await CompanyAttachments.getPublicUrl(res.doc.storage_path);
        if (url) return { filename: fn, url: url };
      }
      if (res.doc.drive_file_id) return { filename: fn, driveId: res.doc.drive_file_id };
    }
    return null;
  }

  // Netfang kúnnans til að forfylla Senda-gluggann (má alltaf breyta þar).
  async function emailForSale(s) {
    const SB = getSB(); if (!SB) return '';
    const kt = String((s && s.customer_kt) || '').replace(/\D/g, '');
    if (kt.length === 10 && kt !== '9999999999') {
      const d = kt.slice(0, 6) + '-' + kt.slice(6);
      for (const t of ['fyrirtaeki', 'vidskiptavinir']) {
        try {
          const r = await SB.from(t).select('netfang').or('kennitala.eq.' + kt + ',kennitala.eq.' + d)
            .not('netfang', 'is', null).limit(1).maybeSingle();
          if (r && r.data && r.data.netfang) return String(r.data.netfang).trim();
        } catch (_) {}
      }
    }
    if (s && s.customer_id) {
      try {
        const r = await SB.from('fyrirtaeki').select('netfang').eq('id', s.customer_id).maybeSingle();
        if (r && r.data && r.data.netfang) return String(r.data.netfang).trim();
      } catch (_) {}
    }
    return '';
  }

  // 📄 Skýrsla takki í kyAbtn-röðinni: GRÆNN (filled) þegar skýrsla ársins er
  // til → opnar hana; grár „vantar" annars (smellur = toast, ekkert meira).
  function skyrslaBtnFor(s, compact) {
    const res = resolveSkyrsla(s);
    const lab = compact ? 'Skýr.' : 'Skýrsla';
    return res.found
      ? kyAbtn('_ky-skyrsla', 'data-id="' + s.id + '"', '📄', lab, '#0f7a43', skyrslaNafn(s) + ' ' + res.year + ' — opna og yfirfara áður en krafan er send (fylgir kröfunni sem viðhengi)', true)
      : kyAbtn('_ky-skyrsla', 'data-id="' + s.id + '" data-missing="1"', '📄', lab, '#a6adbb', enginSkyrslaTexti(s, res), false);
  }
  function skyrslaIconFor(s) {
    const res = resolveSkyrsla(s);
    return res.found
      ? kyIcon('_ky-skyrsla', 'data-id="' + s.id + '"', '📄', '#0f7a43', skyrslaNafn(s) + ' ' + res.year + ' — opna og yfirfara', true)
      : kyIcon('_ky-skyrsla', 'data-id="' + s.id + '" data-missing="1"', '📄', '#a6adbb', enginSkyrslaTexti(s, res), false);
  }
  // 🏦 Senda-gluggi (kemur í stað confirm): sýnir kröfuna + skýrslu-stöðuna.
  // Skýrsla til → hak „fylgir sem viðhengi" (sjálfgefið á, má afhaka) + 👁 opna.
  // Engin skýrsla → heiðarleg lína; sending samt leyfð (ALLTAF LEYFA VISTUN).
  function openKrafaSendDialog(sale) {
    return new Promise(resolve => {
      let res = resolveSkyrsla(sale || {});
      const old = document.getElementById('_ky-send-modal'); if (old) old.remove();
      const wrap = document.createElement('div');
      wrap.id = '_ky-send-modal';
      wrap.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:100070;display:flex;align-items:center;justify-content:center;padding:20px;font-family:\'IBM Plex Sans\',-apple-system,\'Segoe UI\',sans-serif';
      const skNafn = skyrslaNafn(sale);
      const valReitur = () => { const t = valTexti(sale || {}, res); return t && '<div style="margin-top:8px;padding:8px 10px;background:#fffbeb;border:1px solid #fde68a;border-radius:8px;font-size:12px;color:#78350f;line-height:1.45;overflow-wrap:anywhere">⚠ ' + esc(t) + '</div>'; };
      let reportHtml;
      if (res.found) {
        reportHtml =
          '<div style="margin:14px 0;padding:12px 14px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:10px">' +
            '<label style="display:flex;align-items:center;gap:9px;cursor:pointer;font-size:13.5px;color:#065f46;font-weight:700">' +
              '<input type="checkbox" id="_ky-send-attach" checked style="width:17px;height:17px;accent-color:#0f7a43;cursor:pointer;flex-shrink:0">' +
              '<span>📄 ' + skNafn + ' ' + esc(res.year) + ' fylgir kröfunni sem viðhengi</span>' +
            '</label>' +
            '<div id="_ky-send-val">' + valReitur() + '</div>' +
            '<div style="margin-top:9px;display:flex;align-items:center;gap:10px;flex-wrap:wrap">' +
              '<button type="button" id="_ky-send-open" style="padding:7px 12px;border:1px solid #0f7a43;background:#fff;color:#0f7a43;border-radius:8px;cursor:pointer;font:inherit;font-size:12.5px;font-weight:700">👁 Opna og yfirfara skýrsluna</button>' +
              (!faerSkyrslu(sale) ? '<span style="font-size:11.5px;color:#b45309">NB: Payday festir skýrsluna aðeins á úttektar- og slökkvikerfiskröfur.</span>' : '') +
            '</div>' +
          '</div>';
      } else {
        reportHtml = '<div style="margin:14px 0;padding:12px 14px;background:#f8fafc;border:1px dashed #cbd5e1;border-radius:10px;font-size:13px;color:#64748b">📄 ' + esc(enginSkyrslaTexti(sale, res)) + ' — sending er samt leyfð.</div>';
      }
      wrap.innerHTML =
        '<div style="background:#fff;border-radius:16px;padding:22px 24px;max-width:520px;width:100%;max-height:calc(100dvh - 40px);overflow-y:auto;box-shadow:0 24px 60px rgba(0,0,0,.35)">' +
          '<div style="font-size:17px;font-weight:800;color:#11141c;margin-bottom:4px">🏦 Senda kröfu í Payday</div>' +
          '<div style="font-size:13px;color:#334155">' + esc((sale && sale.num) || '') + ' · ' + esc((sale && sale.customer_nafn) || '') + ' · <b class="ky-num">' + fmtKr(sale && sale.samtals) + '</b></div>' +
          reportHtml +
          '<div id="_ky-send-leidr"></div>' +
          '<div id="_ky-send-reikn"></div>' +
          '<div id="_ky-send-skyrsla"></div>' +
          '<div id="_ky-send-afh"></div>' +
          '<div style="font-size:12px;color:#64748b;margin-bottom:16px">Sendist sjálfkrafa (rafrænt ef kúnni tekur við því, annars í tölvupósti). Viltu bara DRÖG? Hakaðu við kröfuna og notaðu „📤 Í Payday sem drög".</div>' +
          '<div style="display:flex;justify-content:flex-end;gap:8px">' +
            '<button type="button" id="_ky-send-cancel" style="padding:9px 16px;border:1px solid #cbd5e1;background:#fff;color:#475569;border-radius:9px;cursor:pointer;font:inherit;font-size:13px;font-weight:600">Hætta við</button>' +
            '<button type="button" id="_ky-send-go" style="padding:9px 18px;border:none;background:linear-gradient(135deg,#2563eb,#1d4ed8);color:#fff;border-radius:9px;cursor:pointer;font:inherit;font-size:13.5px;font-weight:700">🏦 Senda kröfu</button>' +
          '</div>' +
        '</div>';
      document.body.appendChild(wrap);
      const done = (v) => { wrap.remove(); resolve(v); };
      wrap.addEventListener('click', e => { if (e.target === wrap) done(null); });
      wrap.querySelector('#_ky-send-cancel').addEventListener('click', () => done(null));
      const go = wrap.querySelector('#_ky-send-go');
      let afh = null;   // svar afhendingarathugunar (synaAfhendingu); null = ókomið
      go.addEventListener('click', async () => {
        // 24.12.2026: ýtt áður en svarið kom → beðið eftir því (mest 8 s). Fái kúnninn aðeins kröfu birtist viðvörunin og þarf að ýta aftur.
        if (!afh) {
          const texti = go.textContent;
          go.disabled = true; go.textContent = 'Athuga afhendingu…';
          await Promise.race([afhP, new Promise(r => setTimeout(r, 8000))]);
          if (!wrap.isConnected) return;
          go.disabled = !!(afh && afh.ekkertAdRukka); go.textContent = texti;
          const nytt = afh; afh = afh || {};
          if (nytt && (nytt.adeinsKrafa || nytt.ekkertAdRukka)) return;
        }
        const cb = wrap.querySelector('#_ky-send-attach');
        // Varanetfangið fer AÐEINS með ef notandinn hakaði sjálfur við það (ágiskun, aldrei sjálfgefið).
        const tOk = wrap.querySelector('#_ky-send-tillaga-ok');
        const tIn = wrap.querySelector('#_ky-send-tillaga');
        const annar = wrap.querySelector('._ky-nf-val:checked');   // netfang af öðrum stað sömu kennitölu, hakað af notanda
        const tNf = annar ? annar.value : (tOk && tOk.checked && tIn) ? String(tIn.value || '').trim() : '';
        const gilt = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(tNf);
        if (tOk && tOk.checked && !annar && !gilt) { tIn.focus(); tIn.style.borderColor = '#b91c1c'; return; }   // hakað en ógilt: áður fór krafan þegjandi án netfangs
        done({
          attach: cb ? !!cb.checked : true,
          path: (res.att && res.att.path) || (res.doc && res.doc.storage_path) || null,
          email_override: gilt ? tNf : null,
          force_skyrsla: !!(wrap.querySelector('#_ky-sk-samt') && wrap.querySelector('#_ky-sk-samt').checked),   // aðeins hak notandans
        });
      });
      const ob = wrap.querySelector('#_ky-send-open');
      if (ob) ob.addEventListener('click', () => { openSkyrsla(res).catch(e => alert('Villa: ' + (e.message || e))); });
      if (sale && sale.id) synaLeidrettingu(wrap.querySelector('#_ky-send-leidr'), wrap.querySelector('#_ky-send-go'), sale);
      const afhP = (sale && sale.id ? synaAfhendingu(wrap.querySelector('#_ky-send-afh'), sale) : Promise.resolve(null)).then(a => { afh = a || {}; if (afh.ekkertAdRukka) { go.dataset.nullkr = '1'; go.disabled = true; } });
      if (sale && sale.id) synaReikning(wrap.querySelector('#_ky-send-reikn'), sale);
      if (sale && sale.id && (sale.source === 'uttekt' || sale.source === 'vinnublad')) synaSkyrslu(wrap.querySelector('#_ky-send-skyrsla'), sale).then(v => {
        // Festi þjónninn aðra skýrslu en hér var valin (t.d. nýrra viðhengi á annarri kennitölu) opnar takkinn HANA og reiturinn nefnir hana.
        const slod = res.found && ((res.att && res.att.path) || (res.doc && res.doc.storage_path)), box = wrap.querySelector('#_ky-send-val');
        if (!v || !v.path || !v.lysing || !box || v.path === slod) return;
        res = Object.assign({}, res, { kind: 'att', att: { path: v.path, name: v.lysing.nafn }, val: { fjoldi: res.val && res.val.fjoldi, astaeda: 'thjonn' } });
        box.innerHTML = valReitur();
      });
    });
  }

  // 16.12.2026 (verkefni 2aa4ef23): leiðrétting á sendum reikningi — takkinn læstur þar til sá gamli er kreditfærður.
  // Sami dómur og payday-push (517), sem hafnar sendingunni hvort sem er; hér sést ástæðan ÁÐUR en ýtt er.
  async function synaLeidrettingu(box, takki, sale) {
    const RS = window.ReikningurSolu, sb = getSB();
    if (!box || !takki || !sb || !RS || !RS.saekjaLeidrettingu || !RS.leidrettirNum(sale)) return;
    takki.disabled = true;
    const d = await RS.saekjaLeidrettingu(sb, sale);
    if (!box.isConnected) return;
    if (d && d.stodvar) {
      takki.style.opacity = '.45'; takki.style.cursor = 'not-allowed'; takki.textContent = '🔒 Sending læst';
      box.innerHTML = '<div class="_ky-leidr-las" style="margin:0 0 12px;padding:11px 14px;background:#fef2f2;border:1px solid #fecaca;border-radius:10px;font-size:12.5px;color:#991b1b;line-height:1.45">🔒 <b>' + esc(d.texti) + '</b></div>';
      return;
    }
    takki.disabled = takki.dataset.nullkr === '1';   // 0 kr lásinn stendur þótt þetta svar komi á eftir
    if (d) box.innerHTML = '<div class="_ky-leidr-ok" style="margin:0 0 12px;padding:9px 12px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;font-size:12.5px;color:#14532d">✓ ' + esc(d.num) + ' er kreditfærður — nýi reikningurinn má fara.' +
      (d.greiddur ? ' <b>⚠ ' + esc(d.num) + ' er þegar greiddur: endurgreiðsla eða inneign er þín ákvörðun.</b>' : '') + '</div>';
  }

  // 17.11.2026 (Agnar: „svo það sé ekki alltaf vesen“): sendiskjárinn sýnir HVAÐA skýrsla fylgir (nafn, kt, dagsetning,
  // tæki) og hvort hún stemmir við söluna — svarið kemur frá payday-push (skyrsla_athugun, _skyrsla-solu.cjs), sama val og
  // sami dómur og sendingin sjálf notar. Stemmi hún ekki: rauður reitur, ástæðurnar og takki „Búa til nýja skýrslu"
  // (516 SkyrslaSolu.endurnyja). Sendingin stöðvast þá með þessari skýrslu; „án skýrslu" er áfram í boði. Bilun í
  // athuguninni breytir engu öðru í glugganum.
  // 17.11.2026 (517 — Agnar: „ennþá vitlaus kennitala á bölv reikningnum"): reikningurinn sem fer út. Payday býr hann til
  // úr SÖLUNNI (R-númer · kt · nafn · upphæð — sýnt hér svo það sjáist fyrir sendingu). PDF-afritið sem appið geymir (opnast
  // á fyrirtækjaspjaldinu, fer í tölvupóst) er borið við söluna með sömu reglu og alls staðar (ReikningurSolu): rautt ef það
  // er á annarri kt / öðru R-númeri eða salan er kreditfærð, gult ef upphæð eða nafn víkur. „Endurgera PDF" = 233 (nýtt afrit,
  // það gamla merkt „leyst af hólmi", engu eytt). Payday-sendingin sjálf notar ekki PDF-afritið og er því ekki stöðvuð hér.
  async function synaReikning(box, sale) {
    if (!box || !window.ReikningurSolu) return;
    const RS = window.ReikningurSolu;
    const sb = getSB();
    if (!sb) return;
    let s = null, docs = [], km = {};
    try {
      const r = await sb.from('solur').select('*').eq('id', sale.id).single();
      s = r && r.data;
      if (!s || !s.num) return;
      const out = await Promise.all([
        sb.from('customer_documents').select('id,invoice_number,storage_path,amount,is_duplicate,doc_type').eq('invoice_number', s.num).then(x => (x && x.data) || [], () => []),
        RS.saekjaKredit(sb, [s.num]),
      ]);
      docs = out[0]; km = out[1] || {};
    } catch (_) { return; }
    if (!box.isConnected) return;
    const vid = (s.customer_id && window.CompanyAttachments && CompanyAttachments.list) ? (CompanyAttachments.list(s.customer_id) || []) : [];
    const pdf = RS.velja(s, vid, docs);
    const dom = RS.bera(s, pdf, { kredit: km[s.num] || null });
    const ktd = RS.ktTolur(s.customer_kt);
    const hvad = '<b>' + esc(s.num) + '</b> · ' + esc(s.customer_nafn || '') + (ktd.length === 10 ? ' · kt ' + ktd.slice(0, 6) + '-' + ktd.slice(6) : '') +
      ' · ' + esc(Math.round(Number(s.samtals) || 0).toLocaleString('de-DE')) + ' kr';
    const stodva = dom.misraemi.filter(m => m.stodvar), vara = dom.misraemi.filter(m => !m.stodvar && m.svid !== 'vantar');
    let h;
    if (!stodva.length && !vara.length) {
      h = '<div class="_ky-rk-ok" style="margin:-6px 0 12px;padding:9px 12px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;font-size:12.5px;color:#14532d">' +
        '🧾 Reikningurinn: ' + hvad + ' — Payday býr hann til úr sölunni.' + (pdf ? ' <b>✓ PDF-afritið stemmir.</b>' : ' Ekkert PDF-afrit vistað í appinu.') + '</div>';
    } else {
      const lit = stodva.length ? { bg: '#fef2f2', bd: '#fecaca', c: '#991b1b', t: '⚠ PDF-afrit reikningsins stemmir EKKI við söluna' } : { bg: '#fffbeb', bd: '#fde68a', c: '#78350f', t: '⚠ Athugaðu PDF-afrit reikningsins' };
      const kredit = dom.misraemi.some(m => m.svid === 'kredit');
      const mega = !kredit && RS.urelt(dom) && s.customer_id && !s.krafa_sent_at && window.UttektInvoicePdf && UttektInvoicePdf.saveForSale;
      h = '<div class="_ky-rk-villa" style="margin:-6px 0 12px;padding:11px 14px;background:' + lit.bg + ';border:1px solid ' + lit.bd + ';border-radius:10px;font-size:12.5px;color:' + lit.c + ';line-height:1.45">' +
        '<b>' + (kredit ? '⚠ Þessi reikningur var kreditfærður' : lit.t) + '.</b><div style="margin:4px 0 2px">🧾 ' + hvad + '</div>' +
        '<ul style="margin:6px 0 8px 18px;padding:0">' + stodva.concat(vara).map(m => '<li>' + esc(m.texti) + '</li>').join('') + '</ul>' +
        (kredit ? '<div>Ekki senda — búðu til nýjan reikning í staðinn.</div>'
          : '<div style="margin-bottom:8px">Payday býr reikninginn til úr sölunni sjálfri (hér að ofan), svo krafan fer á rétta kennitölu — en PDF-afritið sem opnast á fyrirtækjaspjaldinu og fer í tölvupósti er rangt.</div>') +
        (mega ? '<button type="button" class="_ky-rk-ny" style="padding:7px 12px;border:1px solid currentColor;background:#fff;color:inherit;border-radius:8px;cursor:pointer;font:inherit;font-size:12.5px;font-weight:700">🧾 Endurgera PDF-afrit úr sölunni</button>' : '') +
      '</div>';
    }
    box.innerHTML = h;
    const nb = box.querySelector('._ky-rk-ny');
    if (nb) nb.addEventListener('click', async () => {
      nb.disabled = true; nb.textContent = '⏳ Teikna nýtt PDF…';
      try { await UttektInvoicePdf.saveForSale(s.customer_id, s, { adeinsEfTil: true }); } catch (e) { alert('PDF-afritið vistaðist ekki: ' + ((e && e.message) || e)); }
      synaReikning(box, sale);
    });
  }

  async function synaSkyrslu(box, sale) {
    if (!box) return;
    let j = null;
    try {
      j = window.SkyrslaSolu ? await SkyrslaSolu.athuga(sale.id) : null;
    } catch (_) { j = null; }
    if (!box.isConnected) return;
    if (!j || !j.skyrsla) { box.innerHTML = ''; return; }
    const r = j.skyrsla, L = r.lysing;
    const dags = x => { const d = String(x || '').slice(0, 10).split('-'); return d.length === 3 ? d[2] + '.' + d[1] + '.' + d[0] : ''; };
    if (!L) { box.innerHTML = ''; return; }   // engin skýrsla — reiturinn að ofan segir það þegar
    const hvad = '<b>' + esc(L.fyrirtaeki || L.nafn || 'Úttektarskýrsla') + '</b>' + (L.kt ? ' · kt ' + esc(L.kt) : '') +
      (L.dags ? ' · vistuð ' + esc(dags(L.dags)) : '') + (L.taeki != null ? ' · ' + esc(String(L.taeki)) + ' tæki' : '');
    const stodva = (r.misraemi || []).filter(m => m.stodvar), vara = (r.misraemi || []).filter(m => !m.stodvar && m.svid !== 'engin');
    let h;
    if (r.stemmir) {
      h = '<div class="_ky-sk-ok" style="margin:-6px 0 12px;padding:9px 12px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;font-size:12.5px;color:#14532d">' +
        '📄 Fylgir: ' + hvad + ' — <b>✓ stemmir við söluna</b> (kennitala, nafn, staður).</div>';
    } else {
      const lit = stodva.length ? { bg: '#fef2f2', bd: '#fecaca', c: '#991b1b', t: '⚠ Skýrslan stemmir EKKI við söluna' } : { bg: '#fffbeb', bd: '#fde68a', c: '#78350f', t: '⚠ Athugaðu skýrsluna' };
      h = '<div class="_ky-sk-villa" style="margin:-6px 0 12px;padding:11px 14px;background:' + lit.bg + ';border:1px solid ' + lit.bd + ';border-radius:10px;font-size:12.5px;color:' + lit.c + ';line-height:1.45">' +
        '<b>' + lit.t + '.</b><div style="margin:4px 0 2px">📄 ' + hvad + '</div>' +
        '<ul style="margin:6px 0 8px 18px;padding:0">' + stodva.concat(vara).map(m => '<li>' + esc(m.texti) + '</li>').join('') + '</ul>' +
        (stodva.length ? '<div style="margin-bottom:8px">Sending með þessari skýrslu stöðvast. Búðu til nýja — hún fær nafn, kennitölu og tæki sölunnar og fylgir þá kröfunni; sú gamla er merkt „leyst af hólmi", engu eytt.</div>' : '') +
        (stodva.length ? '<label style="display:flex;align-items:flex-start;gap:7px;margin:0 0 8px;cursor:pointer;font-weight:600">' +
          '<input type="checkbox" id="_ky-sk-samt" style="width:15px;height:15px;margin-top:2px;cursor:pointer;flex-shrink:0">' +
          '<span>Ég hef farið yfir skýrsluna og hún er rétt (t.d. staðurinn fékk nýjan greiðanda) — senda hana samt.</span></label>' : '') +
        (j.customer_id ? '<button type="button" class="_ky-sk-ny" style="padding:7px 12px;border:1px solid currentColor;background:#fff;color:inherit;border-radius:8px;cursor:pointer;font:inherit;font-size:12.5px;font-weight:700">📄 Búa til nýja skýrslu</button>' : '') +
      '</div>';
    }
    box.innerHTML = h;
    const nb = box.querySelector('._ky-sk-ny');
    if (nb) nb.addEventListener('click', () => {
      nb.disabled = true; nb.textContent = '⏳ Opna skýrslugerð…';
      const hv = document.getElementById('_ky-send-cancel'); if (hv) hv.click();   // = „Hætta við“ (ekkert sent); sendu aftur þegar skýrslan er vistuð
      SkyrslaSolu.endurnyja(j.customer_id, { astaeda: 'sendiskjar' }).catch(e => alert('Skýrslugerðin opnaðist ekki: ' + ((e && e.message) || e)));
    });
    return r;
  }

  // 17.11.2026 (lota 9): sendiskjárinn spyr payday-push (dry — ekkert fer út, Payday ekki kallað) hvernig krafan
  // afhendist: (a) kt sem hefur hafnað rafrænum reikningi → XML sleppt, sagt fyrirfram; (b) ekkert netfang → viðvörun
  // og, sé lén kúnnans þekkt, TILLAGA bokhald@<lén> merkt sem ágiskun. Hakið er AF sjálfgefið; ekkert er notað nema
  // notandinn haki við. Bilun í athuguninni breytir engu — glugginn virkar þá eins og áður.
  // 24.12.2026 (úttekt: 13 ógreiddar kröfur höfðu farið á kúnna sem fékk hvorki rafrænan reikning né póst): eigi (a) og (b) BÆÐI við segir ein
  // viðvörun það berum orðum og netföng af öðrum stöðum sömu kennitölu bjóðast sem óhökuð tillaga. Án `box` (fjöldasending) aðeins svarið.
  // Skilar { adeinsKrafa, ekkertAdRukka } eða null ef athugunin svaraði ekki. force_duplicate á aðeins við dry: tvítakaspurningin kemur við sendingu.
  async function synaAfhendingu(box, sale) {
    let j = null;
    try {
      const r = await fetch('/api/payday-push', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sale_id: sale.id, dry: true, attach_report: false, force_duplicate: true }),
      });
      j = await r.json().catch(() => null);
      if (j && j.gate === 'ekkert_ad_rukka') {
        if (box && box.isConnected) box.innerHTML = '<div class="_ky-afh-null" style="margin:0 0 10px;padding:10px 12px;background:#fef2f2;border:1px solid #fecaca;border-radius:10px;font-size:12.5px;color:#7f1d1d">' + esc(j.error) + '</div>';
        return { adeinsKrafa: false, ekkertAdRukka: true };
      }
      if (!r.ok || !j || !j.ok) return null;
    } catch (_) { return null; }
    const svar = { adeinsKrafa: !!(j.rafraent_sleppt && !j.has_email), ekkertAdRukka: false };
    if (!box) return svar;
    const annars = j.has_email ? [] : await netfongAnnarraStada((j.payload && j.payload.customer && j.payload.customer.ssn) || sale.customer_kt, sale.customer_id);
    if (!box.isConnected) return svar;
    const dags = x => { const d = String(x || '').slice(0, 10).split('-'); return d.length === 3 ? d[2] + '.' + d[1] + '.' + d[0] : ''; };
    let h = '';
    if (j.rafraent_sleppt && j.has_email) {
      h += '<div class="_ky-afh-rafr" style="margin:0 0 10px;padding:10px 12px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;font-size:12.5px;color:#1e3a8a">' +
        '⚡ <b>Rafrænt sleppt</b> — Payday hafnaði rafrænum reikningi fyrir þessa kennitölu' +
        (j.rafraent_sleppt.hafnad_fyrst ? ' (fyrst ' + esc(dags(j.rafraent_sleppt.hafnad_fyrst)) + ')' : '') +
        '. Krafan fer í banka og reikningurinn í tölvupósti.</div>';
    }
    if (!j.has_email) {
      h += svar.adeinsKrafa
        ? '<div class="_ky-afh-netfang _ky-afh-adeins" style="margin:0 0 10px;padding:11px 14px;background:#fef2f2;border:1px solid #f87171;border-radius:10px;font-size:12.5px;line-height:1.45;color:#7f1d1d">' +
          '<b style="font-size:13.5px">Ekkert netfang og rafrænum reikningi hafnað: kúnninn fær aðeins kröfu.</b><br>' +
          'Reikningurinn og skýrslan berast honum ekki.' + (j.rafraent_sleppt.hafnad_fyrst ? ' Payday hafnaði rafrænum reikningi fyrst ' + esc(dags(j.rafraent_sleppt.hafnad_fyrst)) + '.' : '')
        : '<div class="_ky-afh-netfang" style="margin:0 0 10px;padding:10px 12px;background:#fffbeb;border:1px solid #fde68a;border-radius:10px;font-size:12.5px;color:#78350f">' +
          '✉ <b>Ekkert netfang skráð</b> — reikningurinn og skýrslan berast kúnnanum ekki nema hann taki við rafrænum reikningi; aðeins krafa í banka.';
      if (annars.length) {
        h += '<div style="margin-top:8px;font-weight:700">Netfang á öðrum stað með sömu kennitölu (hakaðu við til að senda reikninginn þangað):</div>' +
          annars.map(a => '<label style="display:flex;align-items:center;gap:9px;min-height:44px;cursor:pointer">' +
            '<input type="checkbox" class="_ky-nf-val" value="' + esc(a.netfang) + '" style="width:18px;height:18px;cursor:pointer;flex-shrink:0">' +
            '<span style="overflow-wrap:anywhere"><b>' + esc(a.netfang) + '</b><br>' + esc(a.stadur) + '</span></label>').join('');
      }
      const t = j.netfang_tillaga;
      if (t && t.netfang) {
        h += '<div style="margin-top:8px;display:flex;flex-direction:column;gap:6px">' +
          '<label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:700">' +
            '<input type="checkbox" id="_ky-send-tillaga-ok" style="width:16px;height:16px;cursor:pointer;flex-shrink:0">' +
            '<span>Senda reikninginn líka á:</span></label>' +
          '<input id="_ky-send-tillaga" type="email" value="' + esc(t.netfang) + '" style="padding:6px 9px;border:1px solid #fcd34d;border-radius:7px;font:inherit;font-size:13px;color:#11141c;background:#fff">' +
          '<span style="font-size:11.5px;color:#92400e">⚠ Ágiskun: lénið ' + esc(t.len || '') + ' hefur sést í pósti við þessa kennitölu. Staðfestu netfangið áður en þú hakar við.</span>' +
        '</div>';
      }
      h += '</div>';
    }
    box.innerHTML = h;
    // Eitt netfang í einu: ný hökun tekur hina af. Ekkert er hakað fyrr en notandinn gerir það.
    const hok = Array.from(box.querySelectorAll('._ky-nf-val, #_ky-send-tillaga-ok'));
    hok.forEach(c => c.addEventListener('change', () => { if (c.checked) hok.forEach(x => { if (x !== c) x.checked = false; }); }));
    return svar;
  }

  // Netföng af ÖÐRUM stöðum sömu kennitölu (fyrirtaeki), mest fjögur. Aðeins lestur og aðeins sýnt sem tillaga. Göngukúnna-kennitalan og okkar
  // eigin netföng koma aldrei. Bili lesturinn er engin tillaga sýnd og viðvörunin stendur ein.
  async function netfongAnnarraStada(ktHra, stadurId) {
    const SB = getSB(), kt = String(ktHra || '').replace(/\D/g, '');
    if (!SB || kt.length !== 10 || kt === '9999999999') return [];
    try {
      const r = await SB.from('fyrirtaeki').select('id,nafn,heimilisfang,netfang').or('kennitala.eq.' + kt + ',kennitala.eq.' + kt.slice(0, 6) + '-' + kt.slice(6))
        .is('deleted_at', null).not('netfang', 'is', null).order('id').limit(40);
      if (r.error) return [];
      const ut = [], sed = new Set();
      (r.data || []).forEach(f => {
        if (stadurId != null && String(f.id) === String(stadurId)) return;
        String(f.netfang || '').split(/[,;\s]+/).forEach(n => {
          const lykill = n.toLowerCase();
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(n) || /@(?:eldklar|brunaholf)\./.test(lykill) || sed.has(lykill)) return;
          sed.add(lykill);
          ut.push({ netfang: n, stadur: [f.nafn, f.heimilisfang].filter(Boolean).join(', ') });
        });
      });
      return ut.slice(0, 4);
    } catch (_) { return []; }
  }

  // ── 📱 Sími — same company cards as Skjár / Brunahólf (not 2-col tiles) ──
  // Kept so any leftover caller still hits the shared row markup.
  function renderCompanyMobile(grp) {
    return renderCompany(grp);
  }

  // ── ▦ Tafla (table) — dense, fast-scan; grouped by company ──────────────────
  // Compact icon-only action button; keeps the same _ky-* hook classes.
  function kyIcon(cls, extra, glyph, color, title, filled) {
    const base = 'width:30px;height:30px;border-radius:7px;cursor:pointer;font:inherit;font-size:13px;line-height:1;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;';
    const style = filled
      ? base + 'border:1px solid #156e3a;background:linear-gradient(150deg,#2bbf6c,#0f6e3a);color:#fff'
      : base + 'border:1px solid rgba(20,24,34,.16);background:linear-gradient(180deg,#fff,#e7ebf1);color:' + color;
    return '<button class="' + cls + ' ky-ticon' + (filled ? ' on' : '') + '" ' + extra + ' type="button" title="' + esc(title) + '" style="' + style + '">' + glyph + '</button>';
  }
  function renderTable(shown) {
    const head = '<thead><tr>' +
      '<th style="width:30px"></th>' +
      '<th>R-nr</th><th>Dags</th><th>Aldur</th><th>Fyrirtæki</th>' +
      '<th style="text-align:right">Upphæð</th><th>Staða / aðgerðir</th>' +
      '</tr></thead>';
    const body = shown.map(renderTableGroup).join('');
    return '<div style="background:#fff;border:1px solid rgba(20,24,34,.08);border-radius:14px;overflow-x:auto;box-shadow:0 10px 28px -16px rgba(25,35,60,.16)">' +
      '<table class="ky-table">' + head + '<tbody>' + body + '</tbody></table></div>';
  }
  function renderTableGroup(grp) {
    const sales = grp.sales.slice().sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''));
    const totalStr = String(Math.round(grp.sum));
    const sendableIds = sales.filter(isSendable).map(s => s.id);
    const ident = companyIdentity(grp);
    const groupRow = `
      <tr class="ky-tgrp">
        <td>${sendableIds.length ? `<input type="checkbox" class="_ky-pick-co" data-ids="${sendableIds.join(',')}" title="Velja allar ósendar kröfur" style="width:16px;height:16px;cursor:pointer;accent-color:#2f5fe0">` : ''}</td>
        <td colspan="3" style="font-size:13px;overflow-wrap:anywhere">${ident.nameHtml}</td>
        <td style="color:#8a93a5;font-weight:600;white-space:nowrap">${sales.length} kröfur</td>
        <td class="ky-num" style="text-align:right;color:#11141c;font-weight:800;white-space:nowrap">${fmtKr(grp.sum)}</td>
        <td>
          <div style="display:flex;gap:5px;align-items:center">
            <button class="_ky-copy-total" data-value="${esc(totalStr)}" type="button" title="Afrita upphæð" style="width:28px;height:28px;background:#fff;color:#475569;border:1px solid rgba(20,24,34,.16);border-radius:7px;cursor:pointer;font-size:12px;flex-shrink:0">📋</button>
          </div>
        </td>
      </tr>`;
    const rows = sales.map(s => {
      const da = daysAgo(s.created_at);
      return `
        <tr class="ky-trow">
          <td>${isSendable(s) ? `<input type="checkbox" class="_ky-pick" data-id="${s.id}" data-amount="${Math.round(parseFloat(s.samtals) || 0)}" title="Velja kröfu í Payday-sendingu" style="width:15px;height:15px;cursor:pointer;accent-color:#2f5fe0">` : ''}</td>
          <td class="ky-num" style="color:#1d4ed8;font-weight:700;white-space:nowrap">${esc(s.num || '')}<div>${afhReitur(s)}</div></td>
          <td class="ky-num" style="color:#64748b;white-space:nowrap">${fmtDate(s.created_at)}</td>
          <td>${agingPill(da)}</td>
          <td style="color:#64748b;overflow-wrap:anywhere;max-width:200px">${esc(grp.display)}</td>
          <td class="ky-num" style="text-align:right;font-weight:700;color:#11141c;white-space:nowrap">${fmtKr(s.samtals)}</td>
          <td>
            <div style="display:flex;gap:4px;align-items:center;flex-wrap:nowrap">
              ${skyrslaIconFor(s)}
              ${(_state.paydayDraftIds && s.dk_invoice_id && _state.paydayDraftIds.has(String(s.dk_invoice_id))) ? '<span class="ky-drog-pill" title="Aðeins drög í Payday — krafan hefur ekki farið til kúnna. Sendu hana úr Payday." style="font-size:11px;font-weight:800;color:#6d28d9;background:#f5f3ff;border:1px solid #ddd6fe;border-radius:99px;padding:2px 8px;white-space:nowrap">📝 Drög</span>' : ''}
              ${kyIcon('_ky-krafa-toggle', 'data-id="' + s.id + '"' + (s.krafa_sent_at ? ' data-on="1"' : ''), '🏦', '#0f7a43', s.krafa_sent_at ? ('Krafa send ' + fmtDate(s.krafa_sent_at) + ' — smelltu til að afhaka') : 'Senda kröfu í Payday', !!s.krafa_sent_at)}
              ${kyIcon('_ky-mark-paid', 'data-id="' + s.id + '"' + (s.paid_at ? ' data-on="1"' : ''), '✓', '#0f7a43', s.paid_at ? ('Greitt ' + fmtDate(s.paid_at) + ' — smelltu til að afhaka') : 'Merkja sem greitt', !!s.paid_at)}
              ${kyIcon('_ky-view-invoice', 'data-id="' + s.id + '"', '🖨', '#2f5fe0', 'Skoða / prenta reikning', false)}
              ${kyIcon('_ky-open-editor', 'data-num="' + esc(s.num) + '"', '✎', '#c2410c', 'Opna í sölu-editor', false)}
              ${kyIcon('_ky-kredit', 'data-id="' + s.id + '"', '↩', '#dc2626', 'Bakfæra (kreditfæra) reikninginn', false)}
              ${s.dk_invoice_id ? kyIcon('_ky-afturkalla', 'data-id="' + s.id + '"', '⊘', '#b45309', 'Afturkalla kröfuna í Payday', false) : ''}
              ${kyIcon('_ky-nyjan', 'data-kt="' + esc(s.customer_kt || '') + '" data-nafn="' + esc(s.customer_nafn || '') + '"', '＋', '#0f7a43', 'Ný sala fyrir þennan viðskiptavin', false)}
            </div>
          </td>
        </tr>`;
    }).join('');
    return groupRow + rows;
  }

  function renderCompany(grp) {
    // Sort sales chronological asc within the company card for easier review.
    const sales = grp.sales.slice().sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''));
    const totalStr = String(Math.round(grp.sum));
    // Ids of claims not yet pushed to Payday — these get a pick checkbox and are
    // what the company "select all" toggles.
    const sendableIds = sales.filter(isSendable).map(s => s.id);

    // 2026-06-30: sýna kt + email fyrir Payday-undirbúning (companyIdentity).
    const ident = companyIdentity(grp);
    const meta = ident.metaHtml;
    const nameHtml = ident.nameHtml;
    // Aging distribution across the company's claims → mini bar + oldest days.
    const ag = agingBarFor(sales);
    const agBar = ag.agBar;
    const oldestLbl = ag.oldestLbl;

    return `
      <div style="background:#fff;border:1px solid rgba(20,24,34,.08);border-radius:16px;margin-bottom:12px;overflow:hidden;box-shadow:0 10px 28px -16px rgba(25,35,60,.16)">
        <div style="padding:14px 18px;border-bottom:1px solid #eef1f6;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
          <div style="display:flex;align-items:flex-start;gap:12px">
            ${sendableIds.length
              ? `<label style="display:flex;align-items:center;padding-top:4px;cursor:pointer" title="Velja allar ósendar kröfur hjá ${esc(grp.display)}"><input type="checkbox" class="_ky-pick-co" data-ids="${sendableIds.join(',')}" style="width:17px;height:17px;cursor:pointer;accent-color:#2f5fe0"></label>`
              : ''}
            <div>
              <div style="font-weight:800;color:#11141c;font-size:16px">${nameHtml}</div>
              <div style="font-size:11px;color:#8a93a5;margin-top:2px">${meta}</div>
              ${agBar}
              <div style="font-size:11px;color:#8a93a5;margin-top:4px">${sales.length} kröfur${grp.olderSum > 0 ? ' · <span style="color:#b45309">eldra: ' + fmtKr(grp.olderSum) + '</span>' : ''} · ${oldestLbl}</div>
            </div>
          </div>
          <div style="display:flex;gap:10px;align-items:center">
            <div style="text-align:right">
              <div style="font-size:10px;color:#8a93a5;text-transform:uppercase;letter-spacing:.1em;font-weight:700">Krafa</div>
              <div class="ky-num" style="font-size:22px;font-weight:700;color:#11141c">${fmtKr(grp.sum)}</div>
            </div>
            <button class="_ky-copy-total" data-value="${esc(totalStr)}" type="button" title="Afrita upphæð" style="width:38px;height:38px;background:#f1f5f9;color:#475569;border:1px solid rgba(20,24,34,.14);border-radius:10px;cursor:pointer;font:inherit;font-size:13px">📋</button>
          </div>
        </div>
        <div class="ky-card-rows">
          ${sales.map(s => {
            const da = daysAgo(s.created_at);
            // 2026-06-30: 📎 fylgiskjal — leita úttektarskýrslu sömu ár.
            const skyrslaBtn = skyrslaBtnFor(s);
            // 2026-07-22 (ósk Agnars): þrír vinnuflæðis-hnapparnir — Skýrsla ·
            // 2026-07-22 v2 (ósk Agnars, eftir að hafa séð fyrri röðunina):
            // VINSTRI  = Senda · Reikningur · Skýrsla — skjölin sjálf.
            // HÆGRI    = upphæð + Krafa send · Greitt · Breyta · Bakfæra ·
            //            Afturkalla · Nýr — .ky-row-end (margin-left:auto)
            //            svo klasinn situr við hægra borð (undir KRAFA-heild).
            // Fyrri útgáfan hafði Skýrslu/Kröfu send/Greitt vinstra megin; nú
            // eru skjala-aðgerðirnar vinstra megin og staðan hægra megin.
            return `
              <div class="ky-row" style="display:flex;align-items:center;gap:12px;padding:9px 18px;border-bottom:1px solid #f3f5f9;font-size:12.5px">
                ${isSendable(s)
                  ? `<input type="checkbox" class="_ky-pick" data-id="${s.id}" data-amount="${Math.round(parseFloat(s.samtals) || 0)}" title="Velja kröfu í Payday-sendingu" style="width:15px;height:15px;cursor:pointer;accent-color:#2f5fe0;flex-shrink:0">`
                  : '<span style="width:15px;flex-shrink:0"></span>'}
                <div style="width:96px;flex-shrink:0;line-height:1.2">
                  <div class="ky-num" style="color:#1d4ed8;font-weight:700">${esc(s.num || '')}</div>
                  <div class="ky-num" style="color:#64748b;font-size:11px">${fmtDate(s.created_at)}</div>
                  ${afhReitur(s)}
                </div>
                ${agingPill(da)}
                <div style="display:flex;gap:6px;flex-shrink:0">
                  ${kyAbtn('_ky-email', 'data-id="' + s.id + '"', '📧', 'Senda', '#0f766e', 'Senda reikning og/eða úttektarskýrslu í tölvupósti', false)}
                  ${kyAbtn('_ky-view-invoice', 'data-id="' + s.id + '"', '🖨', 'Reikning', '#2f5fe0', 'Skoða / prenta reikning', false)}
                  ${skyrslaBtn}
                </div>
                <div style="flex:1;min-width:0;display:flex;align-items:center;gap:8px;margin:0 10px">
                  <button type="button" class="_ky-sky${(s.krafa_note || '').trim() ? ' has' : ''}" data-id="${s.id}" title="${(s.krafa_note || '').trim() ? 'Skýring — öll sagan á bak við þessa kröfu' : 'Engin skýring skráð — smelltu til að skrifa'}" aria-label="Skýring ${esc(s.num || '')}">ℹ</button>
                  <input class="_ky-note" data-id="${s.id}" value="${esc(s.krafa_note || '')}" placeholder="🗒 minnispunktur (t.d. senda í tölvupósti · finna netfang)…" title="Minnispunktur fyrir þessa kröfu — eigin reitur (ekki athugasemd reikningsins). Vistast sjálfkrafa." style="flex:1;min-width:0;padding:4px 8px;border:1px solid transparent;border-bottom:1px dashed #d3d9e2;background:transparent;font:inherit;font-size:12px;color:#11141c;outline:none;border-radius:5px">
                </div>
                <div class="ky-row-end" style="display:flex;align-items:center;gap:12px;margin-left:auto;flex-shrink:0;justify-content:flex-end">
                  <span class="ky-num" style="width:90px;text-align:right;font-weight:700;color:#11141c;white-space:nowrap;flex-shrink:0">${fmtKr(s.samtals)}</span>
                  <div style="display:flex;gap:6px;flex-shrink:0">
                    ${(_state.paydayDraftIds && s.dk_invoice_id && _state.paydayDraftIds.has(String(s.dk_invoice_id))) ? '<span class="ky-drog-pill" title="Aðeins drög í Payday — krafan hefur ekki farið til kúnna. Sendu hana úr Payday." style="align-self:center;font-size:11px;font-weight:800;color:#6d28d9;background:#f5f3ff;border:1px solid #ddd6fe;border-radius:99px;padding:2px 8px;white-space:nowrap">📝 Drög</span>' : ''}
                    ${kyAbtn('_ky-krafa-toggle', 'data-id="' + s.id + '"' + (s.krafa_sent_at ? ' data-on="1"' : ''), '🏦', s.krafa_sent_at ? 'Krafa send' : 'Senda Kröfu', '#0f7a43', s.krafa_sent_at ? ('Krafa send ' + fmtDate(s.krafa_sent_at) + ' — smelltu til að afhaka') : 'Senda kröfu í Payday (drag)', !!s.krafa_sent_at)}
                    ${kyAbtn('_ky-mark-paid', 'data-id="' + s.id + '"' + (s.paid_at ? ' data-on="1"' : ''), '✓', 'Greitt', '#0f7a43', s.paid_at ? ('Greitt ' + fmtDate(s.paid_at) + ' — smelltu til að afhaka') : 'Merkja sem greitt', !!s.paid_at)}
                    ${kyAbtn('_ky-open-editor', 'data-num="' + esc(s.num) + '"', '✎', 'Breyta', '#9a3412', 'Opna í sölu-editor', false)}
                    ${kyAbtn('_ky-kredit', 'data-id="' + s.id + '"', '↩', 'Bakfæra', '#b42318', 'Bakfæra (kreditfæra) reikninginn', false)}
              ${s.dk_invoice_id ? kyAbtn('_ky-afturkalla', 'data-id="' + s.id + '"', '⊘', 'Afturkalla', '#92400e', 'Afturkalla kröfuna í Payday (fella niður kröfu + reikning)', false) : ''}
                    ${kyAbtn('_ky-nyjan', 'data-kt="' + esc(s.customer_kt || '') + '" data-nafn="' + esc(s.customer_nafn || '') + '"', '＋', 'Nýr', '#0f7a43', 'Ný sala fyrir þennan viðskiptavin (opnar Sölu með kt tilbúið)', false)}
                  </div>
                </div>
              </div>`;
          }).join('')}
        </div>
      </div>`;
  }

  // ── „＋ Nýjan" — open Sala (POS) for this customer to redo the sale ───────
  // Prefills the kt so pos.js's lookup loads the customer + auto-applies their
  // saved afsláttur (patch 255). Exposed as window.SalaNyjan so Hreyfingarlisti
  // reuses the exact same behaviour.
  //
  // 2026-08-05 (verkefnalisti d18b707d): optional `lines` (a sale's `linur`)
  // copies the original order straight into the new cart instead of leaving
  // it empty — Agnar's complaint was pressing "Bakfæra og gera nýjan" landed
  // on a blank Sala with zero indication anything carried over. Also shows a
  // one-time banner so it's obvious this cart is a copy, not a fresh start.
  function openNewSaleFor(kt, nafn, lines) {
    const digits = String(kt || '').replace(/[^0-9]/g, '');
    try { if (window.App && App.switchView) App.switchView('sala'); } catch (_) {}
    let tries = 0;
    (function go() {
      const ktInp = document.getElementById('pos-kt');
      if (ktInp) {
        if (digits.length === 10 && digits !== '9999999999') {
          ktInp.value = digits.slice(0, 6) + '-' + digits.slice(6);
          ktInp.dispatchEvent(new Event('input', { bubbles: true }));
        }
        if (Array.isArray(lines) && lines.length) fillCopiedLines(lines, nafn);
        return;
      }
      if (tries === 1) { try { location.hash = '#sala'; } catch (_) {} }  // fallback nav
      if (tries++ < 40) setTimeout(go, 150);
    })();
  }
  function fillCopiedLines(lines, nafn) {
    let tries = 0;
    (function go() {
      if (window.POS && typeof POS.getState === 'function' && typeof POS.rerenderDynamic === 'function') {
        const st = POS.getState();
        st.lines = lines.map(l => Object.assign({}, l));
        POS.rerenderDynamic();
        showCopyBanner(nafn);
        return;
      }
      if (tries++ < 40) setTimeout(go, 150);
    })();
  }
  // Obvious one-time notice — "this cart didn't start empty, it's a copy".
  function showCopyBanner(nafn) {
    document.getElementById('_sn-copy-banner')?.remove();
    const b = document.createElement('div');
    b.id = '_sn-copy-banner';
    b.style.cssText = 'position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:100090;background:linear-gradient(135deg,#0f7a43,#0a5c33);color:#fff;padding:12px 20px;border-radius:10px;box-shadow:0 12px 30px -10px rgba(0,0,0,.4);font:600 13px system-ui,-apple-system,sans-serif;display:flex;align-items:center;gap:10px';
    b.innerHTML = '<span>📋 Bakfært' + (nafn ? ' — ' + String(nafn).replace(/[<>&]/g, '') : '') + '. Línurnar úr gömlu sölunni eru komnar í körfuna — breyttu og staðfestu sem nýja sölu.</span>' +
      '<button type="button" style="background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.4);color:#fff;border-radius:7px;padding:4px 10px;cursor:pointer;font:inherit">✕</button>';
    b.querySelector('button').addEventListener('click', () => b.remove());
    document.body.appendChild(b);
    setTimeout(() => b.remove(), 12000);
  }
  window.SalaNyjan = openNewSaleFor;

  // ── View invoice (SalaInvoice popup) ─────────────────────────────────────
  async function openInvoice(saleId) {
    const SB = getSB();
    if (!SB) return;
    if (!window.SalaInvoice || typeof SalaInvoice.renderFromSale !== 'function') {
      alert('Reikningsmótið er ekki tiltækt.'); return;
    }
    const w = window.open('', '_blank', 'width=900,height=1100');
    if (!w) { alert('Vinsamlegast leyfðu sprettiglugga til að prenta.'); return; }
    const r = await SB.from('solur').select('*').eq('id', saleId).single();
    if (r.error || !r.data) { w.close(); alert('Salan fannst ekki.'); return; }
    const sale = r.data;
    let cust = null;
    if (sale.customer_id) {
      // fyrirtaeki + vidskiptavinir have independent bigserials → low ids
      // overlap. Pull both and disambiguate by matching sale.customer_nafn.
      const [fRes, vRes] = await Promise.all([
        SB.from('fyrirtaeki').select('nafn,kennitala,heimilisfang').eq('id', sale.customer_id).maybeSingle(),
        SB.from('vidskiptavinir').select('nafn,kennitala,heimilisfang').eq('id', sale.customer_id).maybeSingle(),
      ]);
      const f = fRes.data, v = vRes.data;
      const norm = s => String(s || '').trim().toLowerCase();
      const saleNafn = norm(sale.customer_nafn);
      if (saleNafn) {
        if (f && norm(f.nafn) === saleNafn) cust = f;
        else if (v && norm(v.nafn) === saleNafn) cust = v;
      }
      if (!cust) cust = f || v || null;
    }
    SalaInvoice.renderFromSale(w, sale, cust);
  }

  // ── Sidebar badge ────────────────────────────────────────────────────────
  async function refreshBadge() {
    const btn = document.querySelector('.vnav-btn[data-view="' + NAV_KEY + '"]');
    if (!btn) return;
    const SB = getSB();
    if (!SB) return;
    try {
      const r = await SB.from('solur').select('id', { count: 'exact', head: true })
        .eq('greitt_med', 'reikningur')
        .is('paid_at', null).neq('status', 'void'); // teljari = sömu útistandandi og listinn (void telst aldrei skuld)
      const badge = btn.querySelector('.ky-badge');
      if (!badge) return;
      const n = r.count || 0;
      if (n > 0) {
        badge.textContent = String(n);
        badge.style.display = '';
      } else {
        badge.style.display = 'none';
      }
    } catch (_) {}
  }

  function show() {
    ensureView();
    // Try the normal route first…
    try { if (window.App && App.switchView) App.switchView(NAV_KEY); } catch (_) {}
    // …then, ONLY if that didn't activate our view (e.g. a later patch replaced
    // App.switchView without chaining our case → the core hid all views and
    // showed nothing, "shuts itself off"), force it the class-based way the
    // core uses — clearing stale inline display so nothing strands.
    const v = document.getElementById(VIEW_ID);
    if (v && !v.classList.contains('active')) {
      try {
        document.querySelectorAll('[id^="view-"]').forEach(x => { x.classList.remove('active'); x.style.display = ''; });
        v.classList.add('active'); v.style.display = 'block';
        document.querySelectorAll('.vnav-btn').forEach(b =>
          b.classList.toggle('active', b.getAttribute('data-view') === NAV_KEY));
      } catch (_) {}
    }
    return load();
  }

  // 07.12.2026 (Agnar: „ég var að afhenda … setja í reikning en ég finn hann ekki" · „það á að gerast þegar ég klára
  // sölu"): sala á reikning sem er kláruð í afhendingu (121) eða á kassa fer ALDREI sjálf í Payday — hún beið í Ósendar
  // og gleymdist (13 ósendar 07.12, sú elsta frá júní). Afhendingarglugginn opnar nú Ósendar með sölunni leitaðri og
  // VALINNI, svo „Senda valdar" sendir hana um sömu leið og sömu varnir (tvítakagátt, rafrænn reikningur, fylgiskjal).
  async function opnaOsenda(num, id) {
    _state.viewFilter = 'osendar';
    _state.search = String(num || '');
    _state.selected = new Set();
    await show();
    const s = (_state.all || []).find((x) => (id != null && String(x.id) === String(id)) || (num && x.num === num));
    if (s && isSendable(s)) { _state.selected.add(String(s.id)); render(); }
    return !!s;
  }

  // 07.12.2026 (Agnar: „það á ekkert að geyma neinar kröfur, þegar þær eru kláraðar"): sala á reikning fer í Payday
  // um leið og henni lýkur (söluborð pos.js, afhending 121). Sama sending og „Krafa send" í röðinni hér að ofan og sömu
  // hlið í payday-push (tvítak, skýrsla, rafrænt). Stoppi hlið er EKKERT sent og ástæðan kemur til baka — kallandinn
  // sýnir hana og „Opna í Kröfu yfirliti" (opnaOsenda). Krafan festist þá aldrei þegjandi.
  // Reiturinn í „Sala kláruð" (pos.js) og „Sótt og selt" (121): sendir strax og sýnir útkomuna í `reitur`.
  // `loka` lokar glugganum áður en Kröfu yfirlit opnast.
  function sendaIReit(reitur, num, id, loka) {
    if (!reitur) return Promise.resolve(null);
    const stilla = (bg, bd, fg) => { reitur.style.background = bg; reitur.style.borderColor = bd; reitur.style.color = fg; };
    stilla('#eff6ff', '#93c5fd', '#1e3a8a');
    reitur.innerHTML = '<b>⏳ Sendi kröfu ' + esc(num || '') + ' í Payday…</b>';
    return sendaStrax(num, id).then((res) => {
      if (res && res.ok) {
        // Barst ekkert kúnnanum er reiturinn gulur og segir það; grænt „✓ send" aðeins þegar reikningurinn fór eitthvað.
        if (res.oafhent) {
          stilla('#fffbeb', '#f59e0b', '#78350f');
          reitur.innerHTML = '<b>⚠ Krafa ' + esc(res.num || num || '') + ': aðeins krafan var stofnuð í banka.</b><br>Reikningurinn fór EKKI til viðskiptavinarins. Biddu um netfang, skráðu það og sendu honum reikninginn.';
          return res;
        }
        stilla('#ecfdf5', '#6ee7b7', '#065f46');
        reitur.innerHTML = '<b>🏦 ✓ Krafa ' + esc(res.num || num || '') + ' send í Payday</b>' + esc(res.afhent || '');
        if (window.Toast && Toast.show) Toast.show('🏦 ✓ Krafa ' + (res.num || num || '') + ' send í Payday' + (res.afhent || ''), 'success');
        return res;
      }
      if (res && res.skip) { reitur.remove(); return res; }
      stilla('#fef2f2', '#fca5a5', '#7f1d1d');
      reitur.innerHTML = '<b>⚠ Krafa ' + esc((res && res.num) || num || '') + ' fór EKKI í Payday:</b> ' + esc((res && res.af) || 'óþekkt villa') +
        '<button type="button" data-ky-opna style="display:block;width:100%;margin-top:8px;background:#b91c1c;color:#fff;border:none;border-radius:8px;padding:10px 14px;font-size:14px;cursor:pointer;font-weight:700">Opna í Kröfu yfirliti og laga</button>';
      const takki = reitur.querySelector('[data-ky-opna]');
      if (takki) takki.addEventListener('click', () => { try { if (loka) loka(); } catch (_) {} opnaOsenda((res && res.num) || num, (res && res.id) != null ? res.id : id); });
      return res;
    });
  }

  async function sendaStrax(num, id) {
    const SB = getSB();
    if (!SB) return { ok: false, af: 'gagnagrunnurinn svarar ekki' };
    let q = SB.from('solur').select('*').limit(1);
    q = id != null ? q.eq('id', id) : q.eq('num', String(num || ''));
    const { data, error } = await q;
    const sale = data && data[0];
    if (error || !sale) return { ok: false, af: 'salan fannst ekki' + (error ? ' (' + error.message + ')' : '') };
    if (!erOsend(sale)) return { ok: false, skip: true, af: 'krafan er þegar send eða greidd' };
    try {
      if (!sale.customer_kt) {
        const ke = await ensureKtForSale(sale);
        if (!ke.ok) return { ok: false, num: sale.num, id: sale.id, af: 'kennitölu vantar á söluna' };
      }
      const r = await fetch('/api/payday-push', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sale_id: sale.id }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) {
        if (j && j.retriedWithoutElectronic) synaXmlHofnun(sale, j);
        const af = (j && j.gate === 'duplicate') ? 'möguleg tvírukkun við ' + ((j.twin && j.twin.num) || '?') + ' (sömu línur, sama upphæð)'
          : (j && /^skyrsla/.test(String(j.gate || ''))) ? 'skýrslan: ' + String(j.error || j.gate)
          : String((j && j.error) || ('HTTP ' + r.status));
        return { ok: false, num: sale.num, id: sale.id, af };
      }
      markWorkflowSent(sale, j);
      if (j.fellBackToNonElectronic) synaXmlHofnun(sale, j);
      try { refreshBadge(); } catch (_) {}
      return { ok: true, num: sale.num, id: sale.id, afhent: deliveryNote(j), oafhent: ekkertAfhent(j) };
    } catch (e) {
      return { ok: false, num: sale.num, id: sale.id, af: e.message || String(e) };
    }
  }

  // 2026-06-13: keep the nav button alive. It must never be in sidebar_hidden
  // for it to "shut off" — but to be bulletproof against ANY patch removing it,
  // re-inject if it ever goes missing (injectNav is idempotent — it no-ops when
  // the button is already present, so this is cheap). Debounced so a burst of
  // nav mutations on load collapses into one check.
  function guardButton() {
    const nav = document.querySelector('nav.view-nav, .view-nav');
    if (!nav) { setTimeout(guardButton, 400); return; }
    let t = null;
    // 18.09.2026: fremsta brún PRÓFUÐ OG HAFNAÐ hér. injectNav er sjálfsamhliða,
    // en þetta er endur-ísetningarvörður, ekki gagnasókn: takkinn er þegar settur
    // inn á fremstu brún af beina kallinu neðar (+ 1 s/3 s/6 s). Mælt með því að
    // fjarlægja takkann þrisvar: hann kom aftur á 126/165/276 ms bæði með og án
    // fremstu brúnar — endurkoman rekst ekki til þessarar vaktar. Engin flýting
    // mælanleg, svo reikningaskránni er ekki breytt að óþörfu.
    new MutationObserver(() => { clearTimeout(t); t = setTimeout(injectNav, 250); })
      .observe(nav, { childList: true, subtree: false });
  }

  injectNav();
  setTimeout(injectNav, 1000);
  setTimeout(injectNav, 3000);
  setTimeout(injectNav, 6000);
  guardButton();
  ensureView();
  patchSwitchView();
  bootViewModeToggle();
  setTimeout(refreshBadge, 2500);
  setTimeout(refreshBadge, 8000);
  document.addEventListener('sale-edited', () => setTimeout(refreshBadge, 600));
  // 17.12.2026 (580): „Breyta reikningi" er búin — listinn endurhlaðinn svo nýi reikningurinn sjáist ósendur strax.
  document.addEventListener('krofur-breytt', () => { try { if (_state && _state.month !== undefined) load(_state.month); } catch (_) {} setTimeout(refreshBadge, 600); });

  // 2026-08-25: Stílstjóri (262) saved accidental paint on this page only
  // (gray app-main, black title on the fire band, white/blue hero). Those
  // rules live in AppSettings page_editor_v1_json with scope view-krofu-yfirlit
  // and land in #_pe-overrides with !important, beating theme.css. Strip the
  // DOM immediately, then merge a cleaned JSON (that key only) so every
  // machine stays clean after reload.
  const PE_KEY = 'page_editor_v1_json';
  const KY_SCOPE = 'view-krofu-yfirlit';
  function stripPeOverridesDom() {
    const st = document.getElementById('_pe-overrides');
    if (!st || !st.textContent) return false;
    const next = st.textContent.split('\n').filter(function (line) {
      return !/#view-krofu-yfirlit\b/.test(line);
    }).join('\n');
    if (next === st.textContent) return false;
    st.textContent = next;
    return true;
  }
  function watchPeOverrides() {
    const attach = function (st) {
      if (!st || st.__kyPeWatch) return;
      st.__kyPeWatch = true;
      try {
        new MutationObserver(function () { stripPeOverridesDom(); })
          .observe(st, { childList: true, characterData: true, subtree: true });
      } catch (_) {}
      stripPeOverridesDom();
    };
    const existing = document.getElementById('_pe-overrides');
    if (existing) attach(existing);
    try {
      new MutationObserver(function () {
        const st = document.getElementById('_pe-overrides');
        if (st) attach(st);
      }).observe(document.documentElement, { childList: true, subtree: true });
    } catch (_) {}
    [0, 80, 400, 1500, 4000].forEach(function (ms) { setTimeout(stripPeOverridesDom, ms); });
  }
  let _kyPeScrubTries = 0;
  async function scrubKrofuPageEditor() {
    if (window.__kyPeScrubDone) return;
    const AS = window.AppSettings;
    const sb = window.DB && window.DB.sb;
    if (!AS || typeof AS.save !== 'function' || !sb) return;
    let raw = null;
    try {
      // 21.09.2026 (afköst): sótti ALLAN 1,4 MB stillinga-blobbinn til að lesa EINN lykil. JSON-slóð í select skilar aðeins lyklinum.
      const r = await sb.from('app_settings').select('pe:settings->' + PE_KEY).eq('id', 1).maybeSingle();
      if (r && r.error) {
        console.warn('[patch-166] Stílstjóri-hreinsun: náði ekki stillingum', r.error.message);
        return;
      }
      raw = r && r.data && r.data.pe;
    } catch (e) {
      console.warn('[patch-166] Stílstjóri-hreinsun: lestrarvilla', e);
      return;
    }
    stripPeOverridesDom();
    if (!raw) { window.__kyPeScrubDone = true; return; }
    let obj;
    try { obj = (typeof raw === 'string') ? JSON.parse(raw) : raw; } catch (_) { return; }
    if (!obj || typeof obj !== 'object') return;
    if (!Array.isArray(obj.rules)) obj.rules = [];
    const before = obj.rules.length;
    obj.rules = obj.rules.filter(function (r) { return !r || r.scope !== KY_SCOPE; });
    let bgCut = false;
    if (obj.bg && obj.bg.pages && Object.prototype.hasOwnProperty.call(obj.bg.pages, KY_SCOPE)) {
      delete obj.bg.pages[KY_SCOPE];
      bgCut = true;
    }
    if (obj.rules.length === before && !bgCut) {
      window.__kyPeScrubDone = true;
      stripPeOverridesDom();
      return;
    }
    if (_kyPeScrubTries >= 5) {
      console.warn('[patch-166] Stílstjóri-hreinsun: hætti eftir', _kyPeScrubTries, 'tilraunir');
      return;
    }
    _kyPeScrubTries += 1;
    try {
      const ok = await AS.save({ [PE_KEY]: JSON.stringify(obj) });
      if (ok) {
        console.log('[patch-166] hreinsaði', before - obj.rules.length, 'Stílstjóri-reglur af Kröfu yfirliti');
      } else {
        console.warn('[patch-166] Stílstjóri-hreinsun: vistaðist ekki');
      }
    } catch (e) {
      console.warn('[patch-166] Stílstjóri-hreinsun: vistunarvilla', e);
    }
    stripPeOverridesDom();
  }
  // 23.09.2026 (Agnar, sími: „Velja hlut … just falls out of chosen“): hreinsunin frá 25.08 var einnota lagfæring á
  // slysamálningu en varð varanleg — hún strípaði HVERJA Stílstjóra-reglu með gildissvið þessarar síðu úr #_pe-overrides
  // innan 100 ms (MutationObserver) og eyddi þeim af þjóninum við hverja hleðslu. Ritillinn gat því aldrei stílað
  // Kröfu yfirlit, sama hvað valið var. Slysamálningin er löngu farin af þjóninum; hreinsunin er nú SLÖKKT og
  // Stílstjórinn gildir hér eins og á öðrum síðum. Föllin standa til að hægt sé að kveikja á þeim aftur ef þarf.
  window.__kyPeScrubDone = true;
  // watchPeOverrides(); [400, 1500, 4000, 9000].forEach(function (ms) { setTimeout(scrubKrofuPageEditor, ms); });
  try {
    if (window.AppSettings && typeof AppSettings.onChange === 'function') {
      AppSettings.onChange(function () {
        stripPeOverridesDom();
        if (!window.__kyPeScrubDone) scrubKrofuPageEditor();
      });
    }
  } catch (_) {}
  // 17.09.2026: þögnin hér er RÉTT. Þetta skráir aðeins áheyrn á Stílstjóra-
  // breytingar til að hreinsa útlits-yfirskriftir; misheppnist skráningin
  // verður síðan hugsanlega ljót, engin gögn tapast og engin staða verður ósönn.
  // Fastar tímasetningar hér að ofan ([400,1500,4000,9000] ms) hreinsa hvort sem er.

  // ═══════════════════════════════════════════════════════════════════════════
  // 🔍 SÉST HVERGI — fimmta sýnin (2026-09-09)
  // ═══════════════════════════════════════════════════════════════════════════
  // Hinar fjórar sýnirnar liggja allar undir hörðu síunni `greitt_med =
  // 'reikningur'` (load(), ~lína 632). Allt sem er EKKI reikningur er þar með
  // ÓSÝNILEGT í Kröfu yfirlitinu, sama hversu raunveruleg vinnan er — mælt
  // 09.09.2026: 63 sölur, 614.018 kr sem enginn flipi getur sýnt.
  //
  //   • 12 sölur / 199.384 kr eru FÉLÖG  — þau eiga erindi í kröfu.
  //   • 51 sala / 414.634 kr eru NÖFN/staðgreitt — nær örugglega afgreitt yfir
  //     borðið, bara aldrei merkt greitt.
  //
  // Þessi sýn er VIÐBÓT: hún les sína eigin fyrirspurn, teiknar sína eigin síðu
  // og hefur sínar tvær aðgerðir. Hún kallar hvorki render(), payday-push,
  // bunkasendinguna né neitt af Krafa-send/Greitt/Afturkalla-flæðinu.
  //
  // EINSTEFNU-REGLAN (Agnar 2026-05-20, docs + minni): umbreytingin
  // `greitt_sidar → reikningur` er EINSTEFNA. Hér er EIN skrifleið á
  // `greitt_med` og hún skrifar EINGÖNGU strengbókstafinn 'reikningur'.
  // Það er ENGINN afhökunar-takki, engin `greitt_med_prev`-geymsla og engin
  // leið til baka — röð sem hefur verið breytt hverfur einfaldlega úr sýninni
  // (hún er þá `reikningur` og fellur út úr fyrirspurninni).

  // Félags-mynstur (sama og Agnar mældi með).
  const HV_FELAG = /(ehf|hf|slf|sf|ses|ohf|húsfélag|husfelag|samtök|félag|verktakar|stofa)\b/i;
  // „Sótt"-merkið er í dag FRJÁLS TEXTI inni í athugasemdum (t.d. „[Sótt
  // 2026-08-24]"). LESIÐ hér, aldrei skrifað — hvort þetta eigi að verða
  // alvöru dálkur er ákvörðun Agnars.
  const HV_SOTT = /\[?\s*S[óo]tt\s*(\d{4}-\d{2}-\d{2})?/i;

  let _hv = { felog: [], nofn: [], busy: false, villa: '', taldar: 0 };
  // 18.12.2026: slokk = [{id,nafn,kr}] úr Fyrirtæki í þjónustu; kerfi = {lykill: {titill, rows:[{id,nafn,heiti,kr}], villa}}
  let _iv = { slokk: [], slokkVilla: '', kerfi: {} };

  function hvErFelag(nafn) { return HV_FELAG.test(String(nafn || '')); }
  function hvSott(s) {
    const a = String(s.athugasemdir || '');
    const n = String(s.krafa_note || '');
    const m = HV_SOTT.exec(a) || HV_SOTT.exec(n);
    return m ? { found: true, dags: m[1] || '' } : { found: false, dags: '' };
  }
  function hvFinna(id) {
    return (_hv.felog.concat(_hv.nofn)).find(x => String(x.id) === String(id)) || null;
  }
  function hvSum(arr) { return arr.reduce((s, x) => s + (parseFloat(x.samtals) || 0), 0); }

  // ── Hleðsla ────────────────────────────────────────────────────────────────
  async function loadHvergi(SB, main, thmWrap) {
    _hv.villa = '';
    try {
      // Sían: allt sem hinar fjórar sýnirnar geta ALDREI sýnt.
      //   greitt_med ≠ 'reikningur'  (null telst líka „ekki reikningur")
      //   ógreitt (paid_at null) OG aldrei sent (krafa_sent_at / invoiced_at /
      //   dk_invoice_id öll null) OG status ≠ 'void' OG samtals > 0.
      const r = await DB.fetchAll((from, to) => SB.from('solur')
        .select('id,num,customer_nafn,customer_id,customer_base_id,customer_kt,krafa_netfang,samtals,greitt_med,status,athugasemdir,krafa_note,created_at,updated_at,paid_at,invoiced_at,krafa_sent_at,dk_invoice_id,is_credit,credit_of,source')
        .or('greitt_med.is.null,greitt_med.neq.reikningur')
        .is('paid_at', null).is('krafa_sent_at', null).is('invoiced_at', null).is('dk_invoice_id', null)
        .or('status.is.null,status.neq.void')
        .gt('samtals', 0)
        .order('created_at', { ascending: true }).order('id').range(from, to))
        .then(data => ({ data, error: null }), error => ({ data: null, error }));
      if (r.error) throw new Error(r.error.message);
      let rows = r.data || [];

      // Kreditútilokun — sama regla og 166 gerir þegar (línur ~804-805): hvorki
      // kreditfærslan sjálf né MÓÐIRIN sem hún bakfærir á heima hér, þær eru
      // uppgerðar (nettó 0).
      //
      // ⚠️ Mæling 09.09.2026: kreditfærslurnar 36 bera ALLAR neikvæða `samtals`
      // og detta því út á `.gt('samtals', 0)` hér að ofan. Væri `credit_of`
      // safnað úr ÞESSU setti (eins og 804-805 gerir á sínu) yrði settið tómt
      // og ÞRJÁR bakfærðar mæður slyppu inn — þar á meðal Tannlæknastofan
      // Bæjarhrauni sf, 20.524 kr, sem hefði litið út eins og ósótt vinna.
      // Þess vegna er `credit_of` sótt í sérfyrirspurn á allar kreditfærslur.
      try {
        const cr = await DB.fetchAll((from, to) => SB.from('solur').select('credit_of').eq('is_credit', true).order('id').range(from, to))
          .then(data => ({ data, error: null }), error => ({ data: null, error }));
        if (cr.error) throw new Error(cr.error.message);
        const credited = new Set((cr.data || []).map(x => x.credit_of).filter(v => v != null).map(String));
        rows = rows.filter(s => !s.is_credit && !credited.has(String(s.id)));
      } catch (e) {
        // Fail-LOUD: án kredit-útilokunar sýnir listinn uppgerðar sölur sem
        // ósóttan pening. Þá er betra að segja það en að ljúga tölu.
        throw new Error('Kredit-útilokun brást (' + (e.message || e) + ') — listinn er ekki birtur svo bakfærðar sölur líti ekki út fyrir að vera ósóttar.');
      }

      _hv.taldar = rows.length;
      _hv.felog = rows.filter(s => hvErFelag(s.customer_nafn));
      _hv.nofn  = rows.filter(s => !hvErFelag(s.customer_nafn));
    } catch (e) {
      _hv.felog = []; _hv.nofn = []; _hv.taldar = 0;
      _hv.villa = String((e && e.message) || e);
      try { if (window.logProblem) window.logProblem('sesthvergi_load_failed', _hv.villa.slice(0, 200)); } catch (_) {}
    }
    renderHvergi(main, thmWrap);
  }

  // ── Teikning ───────────────────────────────────────────────────────────────
  function hvBadge(txt, tx, bg, bd, title) {
    return '<span class="ky-num" title="' + esc(title || txt) + '" style="background:' + bg + ';color:' + tx + ';border:1px solid ' + bd +
      ';padding:2px 7px;border-radius:99px;font-size:10.5px;font-weight:700;white-space:nowrap">' + esc(txt) + '</span>';
  }

  // Stílbútur fyrir sýnina EINA. Hann er lítill af ásettu ráði: nýja sýnin
  // notar VILJANDI hvorki `.ky-row` né `.ky-card-rows`, því síma-CSS þeirra er
  // `flex-wrap:nowrap !important; width:max-content !important` — raðirnar eru
  // hannaðar til að skrunast lárétt inni í sínum kassa. Raðirnar hér eiga að
  // BROTNA í staðinn (mælt: 820px röð í 375px skjá án skrunkassa = nafn,
  // upphæð og báðir aðgerðahnappar úti í buskanum á símanum hans Agnars).
  // Að sniðganga klasana er einfaldara og öruggara en að yfirbjóða `!important`.
  function ensureHvStyle() {
    if (document.getElementById('_hv-style')) return;
    const st = document.createElement('style');
    st.id = '_hv-style';
    st.textContent =
      '#view-krofu-yfirlit ._hv-row{display:flex;flex-wrap:wrap;align-items:center;gap:9px;' +
        'padding:9px 16px;border-bottom:1px solid #f3f5f9;font-size:12.5px;box-sizing:border-box;width:100%}' +
      '#view-krofu-yfirlit ._hv-row:hover{background:#f7f9fd}' +
      '#view-krofu-yfirlit ._hv-row>*{flex-shrink:0}' +
      '#view-krofu-yfirlit ._hv-nafn{flex:1 1 130px;min-width:0;font-weight:700;color:#11141c;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      '#view-krofu-yfirlit ._hv-msg{flex:0 0 100%;font-size:11.5px;font-weight:700;padding-top:4px}' +
      '@media(max-width:640px){#view-krofu-yfirlit ._hv-nafn{flex:1 1 100%}' +
        '#view-krofu-yfirlit ._hv-upph{margin-left:auto}}';
    document.head.appendChild(st);
  }

  function hvRowHtml(s) {
    const da = daysAgo(s.created_at);
    const sott = hvSott(s);
    const drog = String(s.status || '') === 'drog';
    const gm = String(s.greitt_med || '—');
    return `
      <div class="_hv-row" data-id="${s.id}">
        <div style="width:100px;flex-shrink:0;line-height:1.2">
          <div class="ky-num" style="color:#1d4ed8;font-weight:700">${esc(s.num || '—')}</div>
          <div class="ky-num" style="color:#64748b;font-size:11px">${fmtDate(s.created_at)}</div>
        </div>
        <span class="ky-num _hv-id" title="Söluauðkenni — solur.id" style="background:#f1f5f9;color:#475569;border:1px solid #e2e8f0;padding:2px 7px;border-radius:6px;font-size:10.5px;font-weight:700;white-space:nowrap">id ${s.id}</span>
        ${agingPill(da)}
        ${hvBadge(gm, '#3730a3', '#eef2ff', '#c7d2fe', 'greitt_med = ' + gm)}
        ${drog ? hvBadge('drög', '#9a3412', '#fff7ed', '#fed7aa', 'status = drog — kröfusending myndi lyfta henni í final') : ''}
        ${sott.found
          ? hvBadge('✅ Sótt' + (sott.dags ? ' ' + sott.dags : ''), '#047857', '#ecfdf5', '#a7f3d0', 'Fannst „Sótt" í athugasemdum/minnispunkti — FRJÁLS TEXTI, ekki alvöru dálkur')
          : hvBadge('· ósótt?', '#94a3b8', '#f8fafc', '#e2e8f0', 'Ekkert „Sótt" í athugasemdum/minnispunkti. NB: merkið er frjáls texti — fjarvera þess sannar ekkert.')}
        <div class="_hv-nafn" title="${esc(s.customer_nafn || '')}">${esc(s.customer_nafn || '(ekkert nafn)')}</div>
        <span class="ky-num _hv-upph" style="min-width:88px;text-align:right;font-weight:700;color:#11141c;white-space:nowrap">${fmtKr(s.samtals)}</span>
        <div style="display:flex;gap:6px">
          ${kyAbtn('_hv-ikrofu', 'data-id="' + s.id + '"', '→', 'Í kröfu', '#1d4ed8', 'Setja greitt_med = „reikningur" svo salan komi inn í venjulega kröfuflæðið. EINSTEFNA — engin leið til baka.', false)}
          ${kyAbtn('_hv-greitt', 'data-id="' + s.id + '"', '✓', 'Greitt', '#0f7a43', 'Merkja greidda: setur paid_at og paid_method = „' + gm + '". Fyrir kort/reiðufé sem gleymdist að merkja.', false)}
        </div>
        <div class="_hv-msg" style="display:none"></div>
      </div>`;
  }

  function hvSectionHtml(titill, undirtitill, rows, litur, bg, bd) {
    const total = hvSum(rows);
    if (erMid()) {
      // Miðakerfið (22.09.2026): ferkantaður hluti með litaðri brún efst.
      return `
      <section class="kym-hvsec" style="--kym-tone:${bd}">
        <div class="kym-hvsec-h">
          <div><h3>${esc(String(titill).replace(/^[^A-Za-zÁÉÍÓÚÝÞÆÖÐáéíóúýþæöð]+/, ''))} · ${rows.length}</h3><p>${esc(undirtitill)}</p></div>
          <b>${midarNum(total)} <small>kr</small></b>
        </div>
        <div class="_hv-rows">
          ${rows.length
            ? rows.slice().sort((a, b) => (parseFloat(b.samtals) || 0) - (parseFloat(a.samtals) || 0)).map(hvRowHtml).join('')
            : '<div style="padding:26px;text-align:center;color:#5b6472">Ekkert í þessum flokki</div>'}
        </div>
      </section>`;
    }
    return `
      <div style="background:#fff;border:1px solid rgba(20,24,34,.08);border-radius:16px;margin-bottom:14px;overflow:hidden;box-shadow:0 10px 28px -16px rgba(25,35,60,.16)">
        <div style="padding:13px 17px;border-bottom:1px solid #eef1f6;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;background:${bg};border-left:4px solid ${bd}">
          <div>
            <div style="font-weight:800;color:${litur};font-size:15px">${esc(titill)} · ${rows.length}</div>
            <div style="font-size:11px;color:#64748b;margin-top:2px">${esc(undirtitill)}</div>
          </div>
          <div class="ky-num" style="font-size:21px;font-weight:800;color:${litur};white-space:nowrap">${fmtKr(total)}</div>
        </div>
        <div class="_hv-rows">
          ${rows.length
            ? rows.slice().sort((a, b) => (parseFloat(b.samtals) || 0) - (parseFloat(a.samtals) || 0)).map(hvRowHtml).join('')
            : '<div style="padding:26px;text-align:center;color:#94a3b8;font-style:italic">Ekkert í þessum flokki 🎉</div>'}
        </div>
      </div>`;
  }

  function renderHvergi(main, thmWrap) {
    main = main || document.getElementById('ky-main');
    if (!main) return;
    ensureHvStyle();
    if (inAppMode() && document.documentElement.dataset.viewmode !== 'mobile') {
      try { applyViewMode('mobile', false); } catch (_) {}
    }
    const felog = _hv.felog, nofn = _hv.nofn;
    const felogKr = hvSum(felog), nofnKr = hvSum(nofn);
    const sottN = felog.concat(nofn).filter(s => hvSott(s).found).length;

    if (erMid()) {
      // Miðakerfið (22.09.2026) — sami haus + flipaborði og hinar fjórar sýnirnar.
      injectMidarStyle();
      main.innerHTML = `
      <div class="thm"><div class="app-page"><main class="app-main kym-page">
        ${midarHvergiTopHtml(felog, nofn, felogKr, nofnKr, sottN)}
        ${_hv.villa
          ? `<div class="kym-hvbox" style="border-top-color:#c92a2a;color:#b42318;font-weight:700">Listinn hlóðst EKKI: ${esc(_hv.villa)}</div>`
          : ''}
        <div class="kym-hvbox">
          <b>Allir mánuðir</b> — óháð mánaðar-flettingunni. Sían er: greitt_med ≠ „reikningur" · ógreitt · aldrei sent · ekki void · upphæð &gt; 0 · hvorki kreditfærsla né bakfærð móðir.<br>
          <b style="color:#1d4ed8">→ Í kröfu</b> setur greitt_med = „reikningur" svo salan komi inn í venjulega flæðið — <b>einstefna, engin leið til baka héðan</b>.
          <b style="color:#0b6b3a">✓ Greitt</b> stimplar paid_at fyrir kort/reiðufé sem gleymdist að merkja. Ein sala í einu, með staðfestingu.<br>
          <span style="color:#5b6472">„Sótt"-merkið er í dag <b>frjáls texti</b> í athugasemdum — það er LESIÐ hér, aldrei skrifað. Fjarvera þess sannar ekkert.</span>
        </div>
        ${hvSectionHtml('Félög', 'Þessi eiga erindi í kröfu — fyrirtæki borga sjaldnast yfir borðið', felog, '#b45309', '#fffbeb', '#e0a93e')}
        ${hvSectionHtml('Nöfn / staðgreitt', 'Líklega afgreitt yfir borðið — bara aldrei merkt greitt', nofn, '#0f172a', '#f8fafc', '#8f98a8')}
      </main></div></div>
      <div id="ky-bulkbar" class="kym-bulk"></div>`;
    } else
    main.innerHTML = `
      <div class="thm"><div class="app-page"><main class="app-main">

        <div class="page-title">
          <div class="page-title__lead">
            <span class="page-title__icon">🔍</span>
            <div>
              <h1>Sést hvergi</h1>
              <p>Ógreidd, ósend vinna sem hinar fjórar sýnirnar geta ALDREI sýnt — af því að þær sía hart á greitt_med = „reikningur"</p>
            </div>
          </div>
        </div>

        <div class="stat-row">
          <div class="stat-card stat-card--amber"><span class="stat-card__icon">🏢</span><div><div class="stat-card__label">Félög · ${felog.length} sölur</div><div class="stat-card__value ky-num">${fmtKr(felogKr)}</div></div></div>
          <div class="stat-card"><span class="stat-card__icon">👤</span><div><div class="stat-card__label">Nöfn / staðgreitt · ${nofn.length} sölur</div><div class="stat-card__value ky-num">${fmtKr(nofnKr)}</div></div></div>
          <div class="stat-card stat-card--hero"><span class="stat-card__icon">💰</span><div><div class="stat-card__label">Samtals ósýnilegt · ${felog.length + nofn.length} sölur · allir mánuðir</div><div class="stat-card__value ky-num">${fmtKr(felogKr + nofnKr)}</div></div></div>
          <div class="stat-card stat-card--green"><span class="stat-card__icon">✅</span><div><div class="stat-card__label">Þar af merkt „Sótt" í texta</div><div class="stat-card__value ky-num">${sottN} af ${felog.length + nofn.length}</div></div></div>
        </div>

        <div class="ky-filterbar" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:14px">
          ${filterChipsHtml()}
          <button class="_hv-reload ky-navbtn" type="button" title="Endurhlaða listann" style="padding:6px 10px;border:1px solid #cbd5e1;border-radius:7px;background:#fff;cursor:pointer;font:inherit;font-size:12px;font-weight:700;color:#475569">↻ Endurhlaða</button>
        </div>

        ${_hv.villa
          ? `<div style="background:#fef2f2;border:1px solid #fecaca;border-radius:14px;padding:14px 17px;margin-bottom:14px;color:#b91c1c;font-size:13px;font-weight:700">⚠️ Listinn hlóðst EKKI: ${esc(_hv.villa)}</div>`
          : ''}

        <div class="ky-hint" style="font-size:12.5px;color:#1e293b;margin-bottom:14px;padding:11px 15px;background:#fff;border:1px solid rgba(20,24,34,.08);border-radius:14px;box-shadow:0 8px 22px -16px rgba(25,35,60,.18);line-height:1.5">
          🔍 <b>Allir mánuðir</b> — óháð mánaðar-flettingunni. Sían er: greitt_med ≠ „reikningur" · ógreitt · aldrei sent · ekki void · upphæð &gt; 0 · hvorki kreditfærsla né bakfærð móðir.<br>
          <b style="color:#1d4ed8">→ Í kröfu</b> setur greitt_med = „reikningur" svo salan komi inn í venjulega flæðið — <b>einstefna, engin leið til baka héðan</b>.
          <b style="color:#0f7a43">✓ Greitt</b> stimplar paid_at fyrir kort/reiðufé sem gleymdist að merkja. Ein sala í einu, með staðfestingu.<br>
          <span style="color:#64748b">„Sótt"-merkið er í dag <b>frjáls texti</b> í athugasemdum — það er LESIÐ hér, aldrei skrifað. Fjarvera þess sannar ekkert.</span>
        </div>

        ${hvSectionHtml('🏢 Félög', 'Þessi eiga erindi í kröfu — fyrirtæki borga sjaldnast yfir borðið', felog, '#b45309', '#fffbeb', '#f59e0b')}
        ${hvSectionHtml('👤 Nöfn / staðgreitt', 'Líklega afgreitt yfir borðið — bara aldrei merkt greitt', nofn, '#0f172a', '#f8fafc', '#94a3b8')}

      </main></div></div>
      <div id="ky-bulkbar"></div>`;

    // Flipar — sömu hlustarar og render() notar, svo skipt sé til baka.
    main.querySelectorAll('._ky-vf').forEach(b => b.addEventListener('click', () => {
      if (_state.viewFilter === b.dataset.vf) return;
      _state.viewFilter = b.dataset.vf;
      _state.selected.clear();
      load(_state.month || new Date());
    }));
    main.querySelector('._hv-reload')?.addEventListener('click', () => load(_state.month || new Date()));
    main.querySelectorAll('._hv-ikrofu').forEach(b => b.addEventListener('click', () => hvAdgerd(b, 'ikrofu')));
    main.querySelectorAll('._hv-greitt').forEach(b => b.addEventListener('click', () => hvAdgerd(b, 'greitt')));
  }

  // ── 🔧 Í vinnslu (18.12.2026, Agnar: "sýnir það sem er í þjónustuverkstæði eða í vinnslu,
  // skv. fyrirtæki í þjónustu, brunakerfisþjónustu og hinar þjónusturnar") ───────────────────
  // Les/skrifar ENGIN sölu- eða kröfugögn (solur, customer_documents, Payday) — tvær,
  // algjörlega sjálfstæðar heimildir:
  //   1) Fyrirtæki í þjónustu (slökkvitæki): EIN "í vinnslu"-regla, 476-i-vinnslu-kjarni.js —
  //      sama fall sem Þjónustuverkstæðisborðið og Fjármála-yfirlitið lesa (sjá 304 skjölun).
  //      Upphæðin er `estimated_yearly` (153) — ÁÆTLUÐ, Í REYND NÆRRI "m. vsk" (sjá 153:596-603:
  //      hún nálgast rauntöluna sem er samtals MEÐ vsk af úttektinni).
  //   2) Kerfin fjögur (slökkvikerfi/brunakerfi/vatnsúðakerfi/stigleiðsla): Thjonustuskra.skrar
  //      skráin sem 385 fyllir sjálft út fyrir hvert FLOKKUR sem kallar buaTil() — ekkert breytt
  //      í 388/549 til að ná í þau. `stada(r).k==='vinnsla'` er SAMA "í vinnslu"-reglan sem
  //      litar þjónustuskrárnar sjálfar. verd(r) er ÁN VSK fyrir slökkvikerfi/vatnsúðakerfi/
  //      stigleiðslu, en M. VSK fyrir brunakerfi (sjá VSK-athugasemd við kerfiKr hér neðar).
  //      ATH (ráðgjöf sala-reikningar): brunakerfi.radir() keyrir FLOKKUR.saekja() sem endar í
  //      YfirsynRond.geymaBru() (523) — sú ketja GETUR skrifað app_settings.yfirsyn_bru. Það er
  //      núverandi hegðun 388/523, ekki ný hér, og snertir hvorki solur né customer_documents.
  // ATH VSK-GRUNNUR: slökkvitækja-talan er (áætluð) MEÐ vsk, kerfa-upphæðirnar ERU ÁN vsk —
  // ÓLÍKIR grunnar. Birt í SITT HVORU lagi með skýrum merkingum; ENGIN samtala þvert á þau tvö,
  // svo villandi "nákvæm" heildartala sé ekki sýnd (sjá ráðgjöf 18.12.2026).
  async function loadIVinnslu(SB, main, thmWrap) {
    _iv.slokk = []; _iv.slokkVilla = ''; _iv.kerfi = {};
    try {
      if (window.Arsskodun && Arsskodun.loadAll && window.Companies && window.IVinnslu && IVinnslu.er) {
        if (!(Arsskodun._cache && Arsskodun._cache.list && Arsskodun._cache.list.length)) await Arsskodun.loadAll();
        // 18.12.2026 (leiðrétt eftir ráðgjöf sala-reikningar): IVinnslu.er() les _verkst
        // (tæki á verkstæði) — án þess að bíða eftir hlada() fyrst gæti það mengi ekki verið
        // komið við fyrstu teikningu þessa flipa (hann er ekki á 476:227-238's endurteiknunar-
        // lista fyrir ivinnslu:breytt), svo fyrirtæki sem EINGÖNGU eiga tæki á verkstæðinu
        // (ekkert flagg/drög) gætu vantað þar til notandi ýtir ↻ handvirkt.
        await IVinnslu.hlada();
        const L = (Arsskodun._cache && Arsskodun._cache.list) || [];
        const arsInfo = id => { const row = L.find(x => String(x.id) === String(id)); return (row && row._ars) || {}; };
        _iv.slokk = (Companies.list || [])
          .filter(co => co && !co.deleted_at && co.er_i_thjonustu !== false && IVinnslu.er(co.id))
          // 18.12.2026 (leiðrétt eftir ráðgjöf): `Math.round(x) || null` breytir LÖGMÆTU 0
          // (unnið en ekkert kostar) í null líka — `0 || null` er `null` í JS. Athuga null/
          // undefined beint í staðinn svo raunverulegt 0 kr sýnist „0 kr", ekki „—".
          .map(co => { const est = arsInfo(co.id).estimated_yearly; return { id: co.id, nafn: co.nafn || ('#' + co.id), kr: (est == null ? null : Math.round(+est)) }; })
          .sort((a, b) => (b.kr || 0) - (a.kr || 0));
      } else {
        _iv.slokkVilla = 'Ársskoðunarlistinn (Fyrirtæki í þjónustu) er ekki hlaðinn — opnaðu þá síðu einu sinni og reyndu aftur.';
      }
    } catch (e) { _iv.slokkVilla = String((e && e.message) || e); }

    const skrar = (window.Thjonustuskra && Thjonustuskra.skrar) || {};
    for (const key of Object.keys(skrar)) {
      const s = skrar[key];
      try {
        const rows = await s.radir();
        const vinnsla = rows.filter(r => { try { return s.stada(r).k === 'vinnsla'; } catch (_) { return false; } })
          .map(r => ({ id: r.fyrirtaeki_id, nafn: r.nafn || ('#' + r.fyrirtaeki_id), heiti: r.heiti || '', kr: s.verd(r) }))
          .sort((a, b) => (b.kr || 0) - (a.kr || 0));
        // 18.12.2026 (leiðrétt eftir ráðgjöf kodafraedingur): vsk-grunnur lesinn af SKRÁNINGUNNI
        // sjálfri (s.verdVsk, sem 385 fyllir út úr FLOKKUR.verdVsk) — EKKI giskað út frá `key`.
        // `key` er FLOKKUR.key ('slokkvikerfi'/'brunaskra'/'kerfi-vatnsudakerfi'/'kerfi-
        // stigleidsla'), ekki mannamálsheitið "brunakerfi" sem fyrri útgáfa bar ranglega saman
        // við — sá samanburður small aldrei, svo vsk-leiðréttingin frá 2c2cb4ca var dauður kóði.
        _iv.kerfi[key] = { titill: s.titill, rows: vinnsla, villa: '', verdVsk: s.verdVsk || null };
      } catch (e) {
        _iv.kerfi[key] = { titill: s.titill, rows: [], villa: String((e && e.message) || e), verdVsk: s.verdVsk || null };
      }
    }
    renderIVinnslu(main, thmWrap);
  }

  function ivRowHtml(r) {
    const krTxt = r.kr == null ? '—' : fmtKr(r.kr);
    return '<div class="_iv-row" style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 13px;border-bottom:1px solid rgba(20,24,34,.06)">' +
      '<a href="#" class="_ky-co-link" data-co-id="' + esc(r.id) + '" style="color:#1d4ed8;font-weight:700;text-decoration:none;flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(r.nafn) + (r.heiti ? ' <span style="color:#64748b;font-weight:500">· ' + esc(r.heiti) + '</span>' : '') + '</a>' +
      '<span class="ky-num" style="font-weight:700;white-space:nowrap">' + krTxt + '</span>' +
      '</div>';
  }
  function ivSectionHtml(titill, lysing, rows, villa) {
    const kr = rows.reduce((s, r) => s + (r.kr || 0), 0);
    const vantar = rows.filter(r => r.kr == null).length;
    return '<div class="_iv-section" style="background:#fff;border:1px solid rgba(20,24,34,.08);border-radius:14px;margin-bottom:14px;overflow:hidden">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 15px;background:#f8fafc;border-bottom:1px solid rgba(20,24,34,.08)">' +
        '<div><b style="font-size:13.5px">' + esc(titill) + '</b><div style="font-size:11.5px;color:#64748b">' + esc(lysing) + '</div></div>' +
        '<div style="text-align:right"><div class="ky-num" style="font-weight:800;font-size:15px">' + fmtKr(kr) + '</div>' +
          '<div style="font-size:11px;color:#64748b">' + rows.length + ' fyrirtæki' + (vantar ? ' · ' + vantar + ' án verðs' : '') + '</div></div>' +
      '</div>' +
      (villa ? '<div style="padding:10px 15px;color:#b91c1c;font-size:12.5px;font-weight:700">⚠️ ' + esc(villa) + '</div>' : '') +
      (!villa && !rows.length ? '<div style="padding:14px 15px;color:#64748b;font-size:12.5px">Ekkert í vinnslu núna.</div>' : '') +
      rows.map(ivRowHtml).join('') +
      '</div>';
  }
  function renderIVinnslu(main, thmWrap) {
    main = main || document.getElementById('ky-main');
    if (!main) return;
    const slokkKr = _iv.slokk.reduce((s, r) => s + (r.kr || 0), 0);
    const kerfiKeys = Object.keys(_iv.kerfi);
    // 18.12.2026 (leiðrétt eftir ráðgjöf sala-reikningar, SVO leiðrétt aftur eftir ráðgjöf
    // kodafraedingur): verd(r) ER EKKI "án vsk" fyrir ÖLL fjögur kerfin — brunakerfi setur
    // verd_fast=virdiKerfis (388), sem er STAÐFEST m. vsk (388:310 verdVsk:'m. vsk', úr
    // customer_documents.amount/solur.samtals eða drög×1,24). Fyrri lagfæring bar `k` (FLOKKUR.
    // key — 'slokkvikerfi'/'brunaskra'/'kerfi-vatnsudakerfi'/'kerfi-stigleidsla') saman við
    // STRENGINN 'brunakerfi', sem ALDREI er lykill í skránni — sá samanburður small því aldrei
    // og vsk-leiðréttingin var dauður kóði. Lesið núna af SJÁLFRI skráningunni (s.verdVsk, sem
    // 385 fyllir úr FLOKKUR.verdVsk) í staðinn fyrir að giska af lyklinum.
    const kerfiKr = kerfiKeys.reduce((s, k) => {
      const deilir = _iv.kerfi[k].verdVsk ? 1.24 : 1;
      return s + _iv.kerfi[k].rows.reduce((s2, r) => s2 + (r.kr != null ? r.kr / deilir : 0), 0);
    }, 0);
    const kerfiN = kerfiKeys.reduce((s, k) => s + _iv.kerfi[k].rows.length, 0);
    main.innerHTML = `
      <div class="thm"><div class="app-page"><main class="app-main">

        <div class="page-title">
          <div class="page-title__lead">
            <span class="page-title__icon">🔧</span>
            <div>
              <h1>Í vinnslu</h1>
              <p>Allt sem er á borðinu núna, þvert á þjónustur — smelltu á fyrirtæki til að klára</p>
            </div>
          </div>
        </div>

        <div class="stat-row">
          <div class="stat-card stat-card--amber"><span class="stat-card__icon">🧯</span><div><div class="stat-card__label">Slökkvitæki · ${_iv.slokk.length} fyrirtæki · áætlað m. vsk</div><div class="stat-card__value ky-num">${fmtKr(slokkKr)}</div></div></div>
          <div class="stat-card"><span class="stat-card__icon">🔥</span><div><div class="stat-card__label">Kerfin fjögur · ${kerfiN} fyrirtæki · án vsk (brunakerfi deilt 1,24)</div><div class="stat-card__value ky-num">${fmtKr(kerfiKr)}</div></div></div>
        </div>

        <div class="ky-filterbar" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:14px">
          ${filterChipsHtml()}
          <button class="_iv-reload ky-navbtn" type="button" title="Endurhlaða" style="padding:6px 10px;border:1px solid #cbd5e1;border-radius:7px;background:#fff;cursor:pointer;font:inherit;font-size:12px;font-weight:700;color:#475569">↻ Endurhlaða</button>
        </div>

        <div class="ky-hint" style="font-size:12.5px;color:#1e293b;margin-bottom:14px;padding:11px 15px;background:#fff;border:1px solid rgba(20,24,34,.08);border-radius:14px;box-shadow:0 8px 22px -16px rgba(25,35,60,.18);line-height:1.5">
          🔧 <b>Í vinnslu</b> = sama regla og annars staðar í appinu (skoðun hafin, óklárað drög, eða tæki/kerfi merkt í vinnslu). Slökkvitæki og kerfin fjögur eru sýnd <b>sitt í hvoru lagi</b> — upphæðirnar eru á ólíkum vsk-grunni (slökkvitæki áætlað <b>m. vsk</b>, kerfin <b>án vsk</b>) og eru því <b>ekki lagðar saman</b>. Innan „kerfin fjögur" er brunakerfi sjálft <b>m. vsk</b> (ólíkt hinum þremur) — samtalan hér deilir því með 1,24, en kassinn hans að neðan sýnir áfram raun-töluna m. vsk.
        </div>

        ${ivSectionHtml('🧯 Fyrirtæki í þjónustu — slökkvitæki', 'Úttekt hafin, óklárað drög eða tæki á verkstæðinu', _iv.slokk, _iv.slokkVilla)}
        ${kerfiKeys.map(k => ivSectionHtml((_iv.kerfi[k].titill || k) + ' — kerfi' + (_iv.kerfi[k].verdVsk ? ' (' + esc(_iv.kerfi[k].verdVsk) + ')' : ' (án vsk)'), 'Í vinnslu samkvæmt þjónustuskránni', _iv.kerfi[k].rows, _iv.kerfi[k].villa)).join('')}
        ${!kerfiKeys.length ? '<div class="ky-hint" style="font-size:12px;color:#64748b;padding:10px 15px">Kerfin fjögur eru ekki skráð ennþá (þjónustuskráin er rétt að ræsa sig) — ýttu á ↻ Endurhlaða eftir nokkrar sekúndur.</div>' : ''}

      </main></div></div>
      <div id="ky-bulkbar"></div>`;

    main.querySelectorAll('._ky-vf').forEach(b => b.addEventListener('click', () => {
      if (_state.viewFilter === b.dataset.vf) return;
      _state.viewFilter = b.dataset.vf;
      _state.selected.clear();
      load(_state.month || new Date());
    }));
    main.querySelector('._iv-reload')?.addEventListener('click', () => load(_state.month || new Date()));
    main.querySelectorAll('._ky-co-link').forEach(a => {
      a.addEventListener('click', (ev) => {
        ev.preventDefault();
        const id = a.dataset.coId;
        if (id && typeof window._openCompanySafe === 'function') window._openCompanySafe(id);
      });
    });
  }

  // ── Aðgerðir — EIN sala í einu, alltaf með staðfestingu ────────────────────
  function hvSegja(btn, txt, litur) {
    const row = btn.closest('._hv-row');
    const box = row && row.querySelector('._hv-msg');
    if (!box) { alert(txt); return; }
    box.style.display = 'block';
    box.style.color = litur;
    box.textContent = txt;
  }

  async function hvAdgerd(btn, hvad) {
    if (_hv.busy) {
      hvSegja(btn, '⏳ Bíddu — önnur aðgerð er í gangi. Ein sala í einu.', '#b45309');
      return;
    }
    const id = btn.dataset.id;
    const s = hvFinna(id);
    if (!s) { hvSegja(btn, '⚠️ Salan fannst ekki í listanum — endurhladdu.', '#b91c1c'); return; }

    const heiti = (s.num || '(ekkert nr.)') + ' · ' + (s.customer_nafn || '(ekkert nafn)');
    const gm = String(s.greitt_med || '');
    const drog = String(s.status || '') === 'drog';
    let patch, spurn, godTxt;

    if (hvad === 'ikrofu') {
      // EINSTEFNA. Eina skrifleiðin á greitt_med í þessari skrá og hún skrifar
      // eingöngu 'reikningur'. Ekkert greitt_med_prev, ekkert afturkall.
      patch = { greitt_med: 'reikningur' };
      // drög → final: sama regla og allar hinar frágangsleiðirnar fylgja —
      // payday-push markSaleInvoiced (netlify/functions/payday-push.cjs ~467,
      // „kröfusending LYFTIR stöðunni í final", Agnar 13.08.2026), patch 142
      // „✅ Klára sölu" og patch 121 við Sótt ✓. Sat salan áfram sem 'drog'
      // dytti hún út úr tekjuskýrslum sem sía á status='final'.
      if (drog) patch.status = 'final';
      spurn = '→ Í kröfu?\n\n' + heiti + '\n' + fmtKr(s.samtals) + '\n\n'
        + 'Greiðslumáti fer úr „' + (gm || '(tómt)') + '" í „reikningur" svo salan komi inn í venjulega kröfuflæðið.\n'
        + (drog ? 'Staðan fer úr „drög" í „final" — sama og kröfusending gerir.\n' : '')
        + '\n⚠️ ÞETTA ER EINSTEFNA. Það er engin leið til baka héðan.';
      godTxt = '✓ Komin í kröfu — birtist nú undir „📋 Kröfur"';
    } else {
      // paid_method speglar greitt_med, eins og POS gerir (js/pos.js:1410
      // paid_method = pmLabel). ATH: sé greitt_med „greitt_sidar" er það EKKI
      // raunverulegur greiðslumáti — staðfestingarglugginn segir það berum orðum.
      patch = { paid_at: new Date().toISOString(), paid_method: s.greitt_med || null };
      spurn = '✓ Merkja greitt?\n\n' + heiti + '\n' + fmtKr(s.samtals) + '\n\n'
        + 'Skráður greiðslumáti (paid_method) verður: „' + (gm || '(tómt)') + '".\n'
        + (/^(greitt_sidar)$/i.test(gm)
            ? '\n⚠️ „greitt_sidar" segir ekki HVERNIG var greitt — það er staða, ekki greiðslumáti.\n   Viti sá sem merkir hvernig var borgað er réttara að skrá það í sölu-ritlinum.\n'
            : '')
        + '\nGreiðslumátinn (greitt_med) breytist EKKI.';
      godTxt = '✓ Merkt greitt';
    }

    if (!confirm(spurn)) return;

    const SB = getSB();
    if (!SB) { hvSegja(btn, '⚠️ Engin gagnabankatenging — EKKERT var vistað.', '#b91c1c'); return; }

    _hv.busy = true;
    const orig = btn.innerHTML;
    btn.disabled = true; btn.style.opacity = '.5';
    // Læsa ÖLLUM aðgerðahnöppum meðan þessi eina keyrir.
    const allir = Array.from(document.querySelectorAll('#ky-main ._hv-ikrofu, #ky-main ._hv-greitt'));
    allir.forEach(x => { x.disabled = true; });
    try {
      let r;
      try { r = await SB.from('solur').update(patch).eq('id', id); }
      catch (e) { r = { error: e }; }
      if (r && r.error) {
        const msg = (r.error && r.error.message) || String(r.error);
        hvSegja(btn, '⚠️ Vistaðist EKKI: ' + msg, '#b91c1c');
        try { if (window.logProblem) window.logProblem('sesthvergi_' + hvad + '_failed', 'sala ' + id + ': ' + String(msg).slice(0, 160)); } catch (_) {}
        btn.innerHTML = orig; btn.style.opacity = '';
        return;
      }
      hvSegja(btn, godTxt, '#0f7a43');
      if (window.Toast && Toast.show) Toast.show(godTxt);
      _hv.busy = false;
      await load(_state.month || new Date());
      refreshBadge();
      return;
    } finally {
      _hv.busy = false;
      allir.forEach(x => { x.disabled = false; });
      btn.disabled = false; btn.style.opacity = '';
    }
  }

  // erOsend: sala á reikning sem er hvorki send, greidd, kredit né ógild — sama regla og isSendable (07.12.2026, 121 les hana)
  const erOsend = (s) => !!s && String(s.greitt_med || '') === 'reikningur' && isSendable(s) && !s.is_credit && s.status !== 'void';
  window.KrofuYfirlit = { show, load, refreshBadge, opnaOsenda, erOsend, sendaStrax, sendaIReit, getViewMode, setViewMode: (m) => applyViewMode(m, true, true), synaXmlHofnun };
  console.log('[patch-166] Kröfu yfirlit installed — krafa í heimabanka per fyrirtæki');
})();
/* === END KRÖFU YFIRLIT === */
