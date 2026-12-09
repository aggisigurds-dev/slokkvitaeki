/* === KERFISSKOÐUN SÍMAAPP (553) — 09.12.2026 ================================
 *
 * Læst, farsímavænt skoðunarapp fyrir alla 4 slökkvi- og brunakerfaflokkana:
 *   🔥 Brunaviðvörunarkerfi (brunakerfi_customers + brunakerfi_skyrslur)
 *   💧 Úðakerfi / Vatnsúðakerfi (v_thjonusta_stada + vatnsudakerfi_vinnuform)
 *   🪜 Stigleiðslukerfi (v_thjonusta_stada + stigleidsla_vinnuform)
 *   🛡️ Slökkvikerfi (v_slokkvikerfi_yfirlit + slokkvikerfi_skodanir)
 *
 * Ræsist á: /?kerfi, /app/kerfisskodun/, /?app=kerfisskodun, eða #kerfisskodun.
 * Vistar drög & gátlista beint í töflur aðalforritsins og merkir „Í vinnslu“
 * þannig að skrifstofa sjái allt strax og klári PDF/reikning.
 * ========================================================================== */
(() => {
  if (window.__kerfisskodunApp553) return;
  window.__kerfisskodunApp553 = true;

  const VIEW_ID = 'view-kerfisskodun', NAV_KEY = 'kerfisskodun';
  const MONO = '"JetBrains Mono",ui-monospace,monospace';
  const SANS = '"IBM Plex Sans",system-ui,-apple-system,"Segoe UI",sans-serif';
  const ZOOM_KEY = 'sk_ks_zoom';
  const EMP_KEY = 'bs_employee';

  const LOCKED = (() => {
    try {
      if (/^\/app\/kerfisskodun\/?/.test(location.pathname || '')) return true;
      const sp = new URLSearchParams(location.search);
      return sp.has('kerfi') || sp.get('app') === 'kerfisskodun';
    } catch (_) {
      return /^\/app\/kerfisskodun/.test(location.pathname || '') || /[?&]kerfi(?:$|[=&])/.test(location.search || '') || /[?&]app=kerfisskodun(?:$|[&])/.test(location.search || '');
    }
  })();

  if (LOCKED) {
    window.__salaLendingSkyrd = true;
    try {
      let link = document.querySelector('link[rel="manifest"]');
      if (!link) { link = document.createElement('link'); link.rel = 'manifest'; document.head.appendChild(link); }
      link.setAttribute('href', '/api/app-manifest?key=kerfisskodun');
      try { if (window.SlokkViewportUnlock && SlokkViewportUnlock.sync) SlokkViewportUnlock.sync(); } catch (_) {}
      const tc = document.querySelector('meta[name="theme-color"]');
      if (tc) tc.setAttribute('content', '#0a0b0d');
    } catch (_) {}
  }

  const KERFI_META = {
    bruna: { id: 'bruna', label: 'Brunaviðvörun', icon: '🔥', bg: 'linear-gradient(145deg,#1a0406 0%,#590b12 45%,#8c1420 75%,#120204 100%)', bar: '#dc2626', pillBg: '#fef2f2', pillFg: '#b91c1c' },
    uda:   { id: 'uda',   label: 'Úðakerfi',      icon: '💧', bg: 'linear-gradient(145deg,#031617 0%,#093d3f 45%,#126b6e 75%,#021011 100%)', bar: '#0d9488', pillBg: '#f0fdfa', pillFg: '#0f766e' },
    stigl: { id: 'stigl', label: 'Stigleiðslur',  icon: '🚒', bg: 'linear-gradient(145deg,#171204 0%,#473308 45%,#78560f 75%,#0f0b03 100%)', bar: '#d97706', pillBg: '#fffbeb', pillFg: '#b45309' },
    slokk: { id: 'slokk', label: 'Slökkvikerfi',  icon: '🛡️', bg: 'linear-gradient(145deg,#04160d 0%,#0b4225 45%,#156b3d 75%,#031009 100%)', bar: '#16a34a', pillBg: '#f0fdf4', pillFg: '#15803d' }
  };

  const UDA_ATRIDI = [
    ['stutar', 'Úðastútar — sýnilegt ástand, ekkert hindrar úðadreifingu'],
    ['lagnir', 'Lagnir og upphengi — ryð, leki, festingar'],
    ['vatnsveita', 'Vatnsveita / vatnsgjafi — þrýstingur og rennsli'],
    ['lokar', 'Lokar — aðallokar opnir, læstir eða vaktaðir'],
    ['vidvorun', 'Viðvörunarbúnaður — vatnsklukka og flæðirofar prófaðir'],
    ['daela', 'Dæla — ræsing, flæði og þrýstingur'],
    ['maelar', 'Þrýstimælar — lesnir og skráðir'],
    ['frost', 'Frostvörn / hitastig í dæluhúsi og lögnum'],
    ['merkingar', 'Merkingar, aðgengi og þjónustubók']
  ];

  const STIGL_ATRIDI = [
    ['merki', 'Inntak', 'Inntak merkt „Stigleiðsla“'],
    ['skilti', 'Inntak', 'Skilti með nauðsynlegum þrýstingi og hámarksþrýstingi'],
    ['adgengi', 'Inntak', 'Aðgengi slökkviliðs að inntaki óhindrað'],
    ['tengi', 'Inntak', 'Tengi heil, pakkningar og lok á sínum stað'],
    ['skapur', 'Inntak', 'Skápur eða hlíf opnast, lás í lagi'],
    ['taeming', 'Inntak', 'Tæmingarloki á lægsta punkti, lokaður og virkur'],
    ['logn', 'Lögn', 'Sýnileg lögn: ekkert ryð, leki eða skemmdir'],
    ['festingar', 'Lögn', 'Festingar traustar'],
    ['thetting', 'Lögn', 'Brunaþétting gegnum brunahólfandi vegg/plötu'],
    ['tengingar', 'Lögn', 'Engar óheimilar tengingar við lögnina'],
    ['thurr', 'Þurr lögn', 'Þurr lögn tóm og tæmd; frostvörn í lagi'],
    ['fyrri', 'Gögn', 'Athugasemdir úr síðustu yfirferð lagfærðar']
  ];

  const SLOKK_BUNADUR = [
    'Slökkvimiðill / fj. kerfa', 'Hylki', 'Þrýstiprófunartími hylkja', 'Hylkjaþrýstingur',
    'Hæðarmæling', 'Dreifilögn', 'Dreifistútar', 'Tengigrein', 'Festingar',
    'Þrýstislöngur', 'Stýrislöngur', 'Deililokar', 'Afhleypivír', 'Afhleypihylki',
    'Stjórnstöð', 'Handboðar f. afhl.', 'Bræðivör f. afhl.'
  ];
  const SLOKK_VOKTUN = [
    'Þjónustubók í vasa', 'Þjónustusamningur', 'Handvirk afhleyping — neyðar',
    'Sjálfvirk afhleyping', 'Fjarvöktun (boð um bruna og bilun)'
  ];

  const BRUNA_BUN_LABELS = ['Stjórnstöð', 'Boðbúnaður', 'Reykskynjarar', 'Hitaskynjarar', 'Handboðar', 'Bjöllur', 'Rafhlöður'];
  const BRUNA_STOD_CHECKS = [
    'Spenna / hleðsla í lagi', 'Engin bilunarmerki', 'Zónumerkingar á stöð',
    'Þjónustubók við stöð', 'Teikning / áætlun við stöð', 'Úthringibúnaður / vöktun virk'
  ];

  const MAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Maí', 'Jún', 'Júl', 'Ágú', 'Sep', 'Okt', 'Nóv', 'Des'];
  const SB = () => (window.DB && window.DB.sb) || null;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const idag = () => new Date().toISOString().slice(0, 10);
  const arNu = () => new Date().getFullYear();
  const manNu = () => new Date().getMonth() + 1;
  const fmtKt = kt => { const d = String(kt || '').replace(/\D/g, ''); return d.length === 10 ? d.slice(0, 6) + '-' + d.slice(6) : (kt || ''); };
  const toast = m => {
    let t = document.getElementById('_ks-toast');
    if (!t) { t = document.createElement('div'); t.id = '_ks-toast'; t.style.cssText = 'position:fixed;left:50%;bottom:84px;transform:translateX(-50%);z-index:13000;padding:10px 18px;border-radius:99px;background:#0f172a;color:#fff;font:700 13px ' + SANS + ';box-shadow:0 8px 24px rgba(0,0,0,.45);pointer-events:none;transition:opacity .25s'; document.body.appendChild(t); }
    t.textContent = m; t.style.opacity = '1';
    clearTimeout(t._t); t._t = setTimeout(() => { t.style.opacity = '0'; }, 2400);
  };

  function madur() {
    try { return localStorage.getItem(EMP_KEY) || (window.Auth && Auth.user && Auth.user.name) || ''; } catch (_) { return ''; }
  }
  function setMadur(n) { try { if (n) localStorage.setItem(EMP_KEY, n); else localStorage.removeItem(EMP_KEY); } catch (_) {} }
  function folkid() {
    const f = ['Elías', 'Agnar', 'Kiddi', 'Jón', 'Guðmundur'];
    const cur = madur();
    if (cur && !f.includes(cur)) f.unshift(cur);
    return f;
  }

  function getZoom() {
    try {
      const n = parseInt(localStorage.getItem(ZOOM_KEY) || '100', 10);
      return Number.isFinite(n) ? Math.max(70, Math.min(150, n)) : 100;
    } catch (_) { return 100; }
  }
  function applyZoom(pct) {
    const z = Math.max(70, Math.min(150, Math.round(pct / 5) * 5));
    try { localStorage.setItem(ZOOM_KEY, String(z)); } catch (_) {}
    if (document.body.classList.contains('ks-active') || LOCKED) {
      document.documentElement.style.zoom = z === 100 ? '' : String(z / 100);
    }
    document.querySelectorAll('._ks-zpct').forEach(el => { el.textContent = z + '%'; });
    document.querySelectorAll('._ks-zbtn[data-dz="-5"]').forEach(b => { b.disabled = z <= 70; });
    document.querySelectorAll('._ks-zbtn[data-dz="5"]').forEach(b => { b.disabled = z >= 150; });
    return z;
  }
  function zoomBarHtml() {
    const z = getZoom();
    return '<div class="_ks-zbar" aria-label="Skjáskali">' +
      '<span class="_ks-zlbl">🔍 Stærð</span>' +
      '<button type="button" class="_ks-zbtn" data-dz="-5" aria-label="Minnka"' + (z <= 70 ? ' disabled' : '') + '>−</button>' +
      '<button type="button" class="_ks-zpct" data-dz="0" title="Endurstilla í 100%">' + z + '%</button>' +
      '<button type="button" class="_ks-zbtn" data-dz="5" aria-label="Stækka"' + (z >= 150 ? ' disabled' : '') + '>+</button>' +
    '</div>';
  }
  function bindZoomBar(scope) {
    if (!scope) return;
    scope.querySelectorAll('._ks-zbtn, ._ks-zpct').forEach(b => {
      if (b._zBound) return; b._zBound = true;
      b.addEventListener('click', () => {
        const dz = parseInt(b.dataset.dz || '0', 10);
        applyZoom(dz === 0 ? 100 : getZoom() + dz);
      });
    });
  }

  function injectCss() {
    if (document.getElementById('_ks-css')) return;
    const st = document.createElement('style'); st.id = '_ks-css';
    st.textContent = [
      'body.ks-active{overflow-x:hidden;background:#0b0e14}',
      'html body.ks-active > .topbar,html body.ks-active nav.view-nav,html body.ks-active .sidebar,html body.ks-active #bstal-banner,html body.ks-active #_simi-dock,html body.ks-active #_simi-dock *,html body.ks-active .simi-dock,html body.ks-active #pat-launch,html body.ks-active #cg-sk-trigger,html body.ks-active #_dst-btn,html body.ks-active #qr-fab,html body.ks-active #_slokk_langbtn,html body.ks-active #_mnav_btn,html body.ks-active #_mobnav_btn,html body.ks-active #_slokk_hamb,html body.ks-active .mobile-nav-toggle,html body.ks-active .mobile-nav-backdrop,html body.ks-active .mobile-nav-drawer,html body.ks-active #_mnav_drawer,html body.ks-active #_mnav_scrim,html body.ks-active #_mobnav_drawer,html body.ks-active #_ad-aibtn,html body.ks-active .ad-panel,html body.ks-active #bstal-restore,html body.ks-active #_app-hdr,html body.ks-active #_app-nav{display:none!important;visibility:hidden!important;pointer-events:none!important}',
      'html body.ks-active #modal-floorplan{z-index:3000!important}',
      '#view-kerfisskodun{display:none;position:fixed;inset:0;z-index:1000;width:100%;box-sizing:border-box;overflow-y:auto;-webkit-overflow-scrolling:touch;background:#0b0e14;color:#0f172a;font-family:' + SANS + ';padding-bottom:82px}',
      '#view-kerfisskodun.active{display:block}',
      '._ks-topbar{position:sticky;top:0;z-index:30;display:flex;align-items:center;gap:10px;padding:11px 14px;background:linear-gradient(145deg,#07090d,#181c26 55%,#090b10);color:#f8fafc;border-bottom:1px solid rgba(255,255,255,.12);box-shadow:0 6px 18px -8px #000}',
      '._ks-icbtn{height:36px;min-width:36px;padding:0 10px;border-radius:9px;border:1px solid rgba(255,255,255,.16);background:linear-gradient(180deg,#252b38,#141821);color:#f8fafc;font:700 13px ' + SANS + ';cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:5px;text-decoration:none;flex:none}',
      '._ks-zbar{display:flex;align-items:center;justify-content:flex-end;gap:5px;padding:4px 12px;background:#10131a;border-bottom:1px solid rgba(255,255,255,.08)}',
      '._ks-zlbl{margin-right:auto;font:600 10px ' + MONO + ';letter-spacing:.1em;text-transform:uppercase;color:#94a3b8}',
      '._ks-zbtn,._ks-zpct{height:24px;border-radius:6px;border:1px solid rgba(255,255,255,.16);background:linear-gradient(180deg,#1e2430,#141820);color:#f1f5f9;font:700 12px ' + MONO + ';cursor:pointer;display:inline-flex;align-items:center;justify-content:center}',
      '._ks-zbtn{width:28px;font-size:15px} ._ks-zbtn:disabled{opacity:.35;cursor:default} ._ks-zpct{min-width:46px;padding:0 7px;font-size:11px;color:#cbd5e1}',
      '._ks-wrap{padding:10px 12px;display:flex;flex-direction:column;gap:10px;max-width:720px;margin:0 auto}',
      '._ks-ktabs{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;background:#141822;padding:4px;border-radius:11px;border:1px solid rgba(255,255,255,.1)}',
      '._ks-ktab{border:0;background:transparent;color:#94a3b8;padding:7px 2px;border-radius:8px;font:700 11px ' + SANS + ';cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '._ks-ktab b{font-size:14px;line-height:1}',
      '._ks-ktab._on{background:#fff;color:#0f172a;box-shadow:0 2px 8px rgba(0,0,0,.35)}',
      '._ks-search{display:flex;align-items:center;gap:8px;height:42px;padding:0 12px;border-radius:11px;background:#fff;border:1px solid rgba(15,23,42,.14)}',
      '._ks-search input{flex:1;min-width:0;border:0;background:transparent;font:500 14px ' + SANS + ';color:#0f172a;outline:none}',
      '._ks-seg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}',
      '._ks-seg button{height:36px;padding:0 4px;border-radius:9px;border:1px solid rgba(255,255,255,.14);background:#171c26;color:#cbd5e1;font:700 11px ' + SANS + ';cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '._ks-seg button._on{background:linear-gradient(145deg,#041f10,#15753e);color:#fff;border-color:#22c55e}',
      '._ks-card{border-radius:12px;background:#fff;border:1px solid rgba(15,23,42,.22);box-shadow:0 8px 20px -10px rgba(0,0,0,.55);overflow:hidden}',
      '._ks-cbanner{position:relative;height:112px;background:radial-gradient(80% 90% at 50% 25%,#232938 0%,#0f131c 100%);overflow:hidden;cursor:pointer;border-bottom:3px solid var(--kc,#334155)}',
      '._ks-cbanner img{width:100%;height:100%;object-fit:cover;display:block}',
      '._ks-cbanner::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(8,10,15,.45) 0%,transparent 38%,rgba(8,10,15,.72) 100%);pointer-events:none}',
      '._ks-cph{width:100%;height:100%;display:flex;align-items:center;justify-content:center;color:rgba(148,163,184,.38)}',
      '._ks-cb-top{position:absolute;top:8px;left:9px;right:9px;z-index:2;display:flex;align-items:center;justify-content:space-between;gap:6px;pointer-events:none}',
      '._ks-cb-pill{padding:3px 8px;border-radius:6px;background:rgba(10,13,20,.78);backdrop-filter:blur(4px);border:1px solid rgba(255,255,255,.16);color:#f1f5f9;font:700 10px ' + MONO + ';letter-spacing:.05em}',
      '._ks-cb-bot{position:absolute;bottom:8px;left:9px;right:9px;z-index:2;display:flex;align-items:center;gap:6px;pointer-events:none}',
      '._ks-card__top{display:flex;align-items:flex-start;gap:10px;padding:10px 13px 10px;cursor:pointer}',
      '._ks-ktag{display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:99px;font:700 10.5px ' + MONO + ';box-shadow:0 2px 8px rgba(0,0,0,.35)}',
      '._ks-cname{font:700 15px ' + SANS + ';color:#0f172a;line-height:1.2}',
      '._ks-cmeta{font:500 12px ' + SANS + ';color:#64748b;margin-top:2px}',
      '._ks-cact{display:flex;border-top:1px solid #e2e8f0;background:#f8fafc}',
      '._ks-cact a,._ks-cact button{flex:1;height:40px;padding:0 4px;border:0;border-right:1px solid #e2e8f0;background:transparent;font:700 11.5px ' + SANS + ';color:#1e293b;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:4px;text-decoration:none;white-space:nowrap}',
      '._ks-cact :last-child{border-right:0}',
      '._ks-cact ._go{flex:1.25;background:linear-gradient(145deg,#090d16,#1e293b);color:#fff}',
      '._ks-sheet{position:fixed;inset:0;z-index:1100;background:#eef2f7;overflow-y:auto;padding-bottom:90px;font-family:' + SANS + '}',
      '._ks-eign{background:radial-gradient(90% 80% at 12% 0%,rgba(148,163,184,.14) 0%,transparent 60%),linear-gradient(180deg,#121621 0%,#0b0e15 100%);border:1px solid rgba(255,255,255,.12);border-radius:13px;padding:10px;color:#eef1f4;display:flex;flex-direction:column;gap:8px}',
      '._ks-eign-mynd{position:relative;border-radius:10px;overflow:hidden;height:146px;background:#080a0f;border:1px solid rgba(255,255,255,.12);cursor:pointer}',
      '._ks-eign-mynd img{width:100%;height:100%;object-fit:cover;display:block}',
      '._ks-eign-badge{position:absolute;top:8px;left:8px;padding:3px 8px;border-radius:6px;background:rgba(10,13,20,.8);border:1px solid rgba(255,255,255,.18);font:700 10px ' + MONO + ';color:#f8fafc}',
      '._ks-eign-ja{position:absolute;bottom:8px;right:8px;padding:4px 9px;border-radius:7px;background:rgba(15,23,42,.85);border:1px solid rgba(255,255,255,.22);color:#fff;font:700 11px ' + SANS + ';text-decoration:none}',
      '._ks-eign-chips{display:flex;flex-wrap:wrap;gap:5px}',
      '._ks-eign-chip{padding:3px 8px;border-radius:6px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.1);font:500 11px ' + SANS + ';color:#cbd5e1}',
      '._ks-eign-chip b{color:#fff}',
      '._ks-eign-acts{display:flex;gap:7px}',
      '._ks-eign-btn{flex:1;height:38px;border-radius:9px;border:1px solid rgba(255,255,255,.18);background:linear-gradient(180deg,#232938,#141822);color:#f8fafc;font:700 12.5px ' + SANS + ';cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px;text-decoration:none}',
      '._ks-docs summary{list-style:none;display:flex;align-items:center;justify-content:space-between;padding:11px 12px;cursor:pointer;font:700 11.5px ' + MONO + ';color:#334155}',
      '._ks-docs summary::-webkit-details-marker{display:none}',
      '._ks-doc-list{border-top:1px solid #e2e8f0;display:flex;flex-direction:column}',
      '._ks-doc-row{display:flex;align-items:center;gap:9px;padding:9px 12px;border:0;border-bottom:1px solid #f1f5f9;background:#fff;text-align:left;cursor:pointer;font-family:' + SANS + '}',
      '._ks-doc-row:last-child{border-bottom:0}',
      '._ks-doc-row:disabled{opacity:.5;cursor:default}',
      '._ks-sbody{max-width:720px;margin:0 auto;padding:10px 12px;display:flex;flex-direction:column;gap:10px}',
      '._ks-box{background:#fff;border-radius:12px;border:1px solid rgba(15,23,42,.16);box-shadow:0 4px 12px -6px rgba(15,23,42,.2);overflow:hidden}',
      '._ks-bhdr{display:flex;align-items:center;gap:8px;padding:9px 12px;color:#fff;font:700 13px ' + SANS + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.2)}',
      '._ks-bhdr button{margin-left:auto;border:1px solid rgba(110,231,183,.5);background:linear-gradient(145deg,#041f10,#15753e);color:#fff;border-radius:7px;padding:4px 9px;font:700 11px ' + SANS + ';cursor:pointer}',
      '._ks-chkrow{display:flex;align-items:center;gap:8px;padding:9px 11px;border-top:1px solid #e2e8f0}',
      '._ks-chkrow:nth-child(even){background:#f8fafc}',
      '._ks-chkrow .lbl{flex:1;min-width:0;font:600 12.5px ' + SANS + ';color:#0f172a;line-height:1.25}',
      '._ks-chkrow .lbl small{display:block;font:500 10.5px ' + MONO + ';color:#64748b}',
      '._ks-btns{display:flex;gap:4px;flex:none}',
      '._ks-b{min-width:44px;height:38px;padding:0 8px;border-radius:8px;border:1.5px solid #cbd5e1;background:linear-gradient(180deg,#fff,#f1f5f9);font:800 12.5px ' + SANS + ';color:#475569;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}',
      '._ks-b.ok.on{background:linear-gradient(145deg,#041f10,#15753e);border-color:#22c55e;color:#fff}',
      '._ks-b.ath.on{background:linear-gradient(145deg,#241502,#b45309);border-color:#fbbf24;color:#fff}',
      '._ks-b.na.on{background:#334155;border-color:#475569;color:#fff}',
      '._ks-note{width:100%;box-sizing:border-box;height:24px;padding:0 2px;border:0;border-bottom:1.5px dotted #cbd5e1;background:transparent;font:500 12.5px ' + SANS + ';color:#0f172a;outline:none}',
      '._ks-note:focus{border-bottom:1.5px solid #2563eb;background:rgba(239,246,255,.45)}',
      '._ks-ta{width:100%;box-sizing:border-box;min-height:66px;padding:9px 10px;border-radius:9px;border:1px solid #cbd5e1;font:500 13.5px ' + SANS + ';color:#0f172a;resize:vertical}',
      '._ks-step{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:8px;padding:8px 11px;border-top:1px solid #e2e8f0}',
      '._ks-cnt{display:inline-flex;align-items:center;border:1px solid #cbd5e1;border-radius:8px;overflow:hidden;background:#fff}',
      '._ks-cnt button{width:36px;height:36px;border:0;background:#f1f5f9;font:800 18px ' + SANS + ';color:#0f172a;cursor:pointer}',
      '._ks-cnt b{min-width:34px;text-align:center;font:700 14px ' + MONO + ';color:#0f172a}',
      '._ks-dock{position:fixed;left:0;right:0;bottom:0;z-index:1150;display:flex;gap:8px;padding:10px 12px calc(10px + env(safe-area-inset-bottom,0px));background:rgba(11,14,20,.94);backdrop-filter:blur(10px);border-top:1px solid rgba(255,255,255,.12)}',
      '._ks-dock button{flex:1;height:46px;border-radius:11px;border:1px solid rgba(255,255,255,.18);font:700 14px ' + SANS + ';cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px}',
      '._ks-dock ._save{background:linear-gradient(180deg,#f8fafc,#e2e8f0);color:#0f172a}',
      '._ks-dock ._vinn{background:linear-gradient(145deg,#35060b,#7b101b 55%,#4a0910);color:#fff;border-color:rgba(248,113,113,.45)}',
      '._ks-dock ._vinn.is-on{background:linear-gradient(145deg,#041f10,#15753e);border-color:#4ade80}',
      '._ks-field{width:100%;box-sizing:border-box;height:36px;padding:0 10px;border-radius:8px;border:1px solid #cbd5e1;font:500 13.5px ' + SANS + ';color:#0f172a;background:#fff}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(st);
  }

  let _asCache = {};
  function asPath(key) {
    const p = (window.AppSettings && AppSettings.path) ? AppSettings.path(key) : null;
    if (p && typeof p === 'object' && Object.keys(p).length) return p;
    return (_asCache && _asCache[key] && typeof _asCache[key] === 'object') ? _asCache[key] : {};
  }
  function myndUrlOf(fid) {
    const bm = (window.ByggingMynd && ByggingMynd.lesaMynd) ? ByggingMynd.lesaMynd(fid) : null;
    if (bm && bm.url && !bm.engin) return String(bm.url);
    const map = asPath('co_bygging_mynd');
    const rec = map[String(fid)];
    return (rec && rec.url && !rec.engin) ? String(rec.url) : '';
  }
  function fmtSidast(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
    return m ? (m[3] + '/' + m[2] + '/' + m[1]) : '';
  }
  function opnaTeikningar(fid, nafn) {
    if (window.FloorPlan && typeof FloorPlan.open === 'function') {
      try { if (typeof FloorPlan.load === 'function') FloorPlan.load(fid); } catch (_) {}
      try { FloorPlan.open(fid, nafn || '', []); return; } catch (_) {}
    }
    toast('⚠ Teikningakerfi ekki tilbúið');
  }
  const BLDG_SVG = '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21V5l8-2v18M12 9h8v12M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2"/></svg>';

  async function waitForSb() {
    for (let i = 0; i < 45; i++) {
      const sb = SB();
      if (sb) return sb;
      await new Promise(r => setTimeout(r, 150));
    }
    throw new Error('Supabase ekki tilbúið');
  }

  /* ── SÆKJA ÖLL 4 KERFIN ─────────────────────────────────────────────────── */
  async function loadAllItems() {
    const sb = await waitForSb();
    const [coRes, asRes, thjRes, slokkRes] = await Promise.all([
      sb.from('fyrirtaeki').select('id,nafn,kennitala,heimilisfang,postnumer,simi,farsimi,netfang,tengilidur,er_i_thjonustu,customer_base_id'),
      sb.from('app_settings').select('settings').eq('id', 1).maybeSingle(),
      sb.from('v_thjonusta_stada').select('*').in('kerfi', ['vatnsudakerfi', 'stigleidsla']),
      sb.from('v_slokkvikerfi_yfirlit').select('*')
    ]);
    if (asRes && asRes.data && asRes.data.settings && typeof asRes.data.settings === 'object') {
      _asCache = asRes.data.settings;
    }
    const cos = new Map((coRes.data || []).map(c => [Number(c.id), c]));
    const bkMap = asPath('brunakerfi_customers');
    const cy = arNu();
    const items = [];

    // 1. 🔥 Brunaviðvörunarkerfi
    Object.keys(bkMap || {}).forEach(fidStr => {
      const fid = Number(fidStr), v = bkMap[fidStr];
      if (!v) return;
      const co = cos.get(fid); if (!co) return;
      const obj = typeof v === 'object' ? v : {};
      const last = obj.last_inspected ? Number(String(obj.last_inspected).slice(0, 4)) : 0;
      items.push({
        uid: 'bruna:' + fid, kerfi: 'bruna', fid, co,
        manudur: Number(obj.inspect_month) || null,
        vinnsla: Number(obj.in_progress_year) === cy,
        buid: last >= cy,
        sidast: obj.last_inspected || '',
        sub: (obj.unit_count ? obj.unit_count + ' skynj./einingar' : 'Brunaviðvörunarkerfi'),
        raw: obj
      });
    });

    // 2 & 3. 💧 Úðakerfi + 🪜 Stigleiðslukerfi
    (thjRes.data || []).forEach(r => {
      if (!r.i_thjonustu) return;
      const fid = Number(r.fyrirtaeki_id);
      const co = cos.get(fid) || { id: fid, nafn: r.nafn || '—', kennitala: r.kennitala || '' };
      const kid = r.kerfi === 'vatnsudakerfi' ? 'uda' : 'stigl';
      const lastYr = r.sidasta_skodun ? Number(String(r.sidasta_skodun).slice(0, 4)) : 0;
      const vfKey = kid === 'uda' ? 'vatnsudakerfi_vinnuform' : 'stigleidsla_vinnuform';
      const vfAll = asPath(vfKey);
      const vf = vfAll[String(fid)] || {};
      items.push({
        uid: kid + ':' + fid, kerfi: kid, fid, co,
        manudur: Number(r.manudur) || null,
        vinnsla: Number(vf.in_progress_year) === cy,
        buid: lastYr >= cy || Number(r.skyrsla_ar) >= cy,
        sidast: r.sidasta_skodun || '',
        sub: r.athugasemd || (kid === 'uda' ? 'Vatnsúðakerfi' : 'Stigleiðsla'),
        raw: r
      });
    });

    // 4. 🛡️ Slökkvikerfi
    (slokkRes.data || []).forEach(r => {
      const fid = Number(r.fyrirtaeki_id);
      const co = cos.get(fid) || { id: fid, nafn: r.nafn || '—', kennitala: r.kennitala || '', heimilisfang: r.heimilisfang || '', postnumer: r.postnumer || '' };
      items.push({
        uid: 'slokk:' + r.kerfi_id, kerfi: 'slokk', kerfi_id: r.kerfi_id, fid, co,
        manudur: Number(r.skodunarmanudur) || null,
        vinnsla: r.skodun_status === 'draft' && !!r.skodad_at,
        buid: r.skodun_status === 'final' || Number(r.ar_med_skyrslu) >= cy,
        sidast: r.sidast_okkar || '',
        sub: [r.heiti, r.tegund].filter(Boolean).join(' · ') || 'Slökkvikerfi',
        raw: r
      });
    });

    items.sort((a, b) => (a.co.nafn || '').localeCompare(b.co.nafn || '', 'is'));
    return items;
  }

  /* ── YFIRLITSSKJÁR ──────────────────────────────────────────────────────── */
  let _items = [], _kTab = 'all', _seg = 'month', _q = '';

  function renderList(root) {
    const listEl = root.querySelector('#_ks-list');
    if (!listEl) return;
    const mNu = manNu();
    const ql = _q.trim().toLowerCase();
    const fil = _items.filter(it => {
      if (_kTab !== 'all' && it.kerfi !== _kTab) return false;
      if (_seg === 'month' && it.manudur !== mNu) return false;
      if (_seg === 'overdue' && (it.buid || !it.manudur || it.manudur >= mNu)) return false;
      if (ql) {
        const hay = [it.co.nafn, it.co.heimilisfang, it.co.postnumer, it.co.kennitala, it.sub].join(' ').toLowerCase();
        if (!hay.includes(ql)) return false;
      }
      return true;
    });

    if (!fil.length) {
      listEl.innerHTML = '<div style="text-align:center;padding:28px 16px;color:#94a3b8;font:600 13px ' + SANS + '">Engin kerfi passa við þessa síu.</div>';
      return;
    }

    const MAN_FULL = ['JANÚAR', 'FEBRÚAR', 'MARS', 'APRÍL', 'MAÍ', 'JÚNÍ', 'JÚLÍ', 'ÁGÚST', 'SEPTEMBER', 'OKTÓBER', 'NÓVEMBER', 'DESEMBER'];
    listEl.innerHTML = fil.map(it => {
      const km = KERFI_META[it.kerfi];
      const addr = [it.co.heimilisfang, it.co.postnumer].filter(Boolean).join(', ');
      const tel = it.co.farsimi || it.co.simi || '';
      const mapHref = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(addr || it.co.nafn || '');
      const stTxt = it.buid ? '✓ Búið í ár' : it.vinnsla ? '🔧 Í vinnslu' : (it.manudur === mNu ? '● Þessi mánuður' : (it.manudur ? MAN[it.manudur - 1] : 'Ótímabundið'));
      const myndUrl = myndUrlOf(it.fid);
      const manLbl = it.manudur ? MAN_FULL[it.manudur - 1] : 'ÓSKRÁÐ';
      const sidLbl = fmtSidast(it.sidast);
      return '<div class="_ks-card" style="--kc:' + km.bar + '">' +
        '<div class="_ks-cbanner" data-open="' + esc(it.uid) + '">' +
          (myndUrl ? '<img src="' + esc(myndUrl) + '" loading="lazy" alt="" referrerpolicy="no-referrer">' : '<div class="_ks-cph">' + BLDG_SVG + '</div>') +
          '<div class="_ks-cb-top">' +
            '<span class="_ks-cb-pill">' + esc(manLbl) + '</span>' +
            (sidLbl ? '<span class="_ks-cb-pill">síðast ' + esc(sidLbl) + '</span>' : '') +
          '</div>' +
          '<div class="_ks-cb-bot">' +
            '<span class="_ks-ktag" style="background:' + km.pillBg + ';color:' + km.pillFg + '">' + km.icon + ' ' + km.label + ' · ' + esc(stTxt) + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="_ks-card__top" data-open="' + esc(it.uid) + '">' +
          '<div style="flex:1;min-width:0">' +
            '<div class="_ks-cname">' + esc(it.co.nafn || '—') + '</div>' +
            (addr ? '<div class="_ks-cmeta">📍 ' + esc(addr) + '</div>' : '') +
            (it.sub ? '<div class="_ks-cmeta">' + esc(it.sub) + '</div>' : '') +
          '</div>' +
        '</div>' +
        '<div class="_ks-cact">' +
          '<a href="' + mapHref + '" target="_blank" rel="noopener">🗺️ Kort</a>' +
          '<button type="button" data-teikn="' + it.fid + '" data-nafn="' + esc(it.co.nafn || '') + '">📐 Teikn.</button>' +
          (tel ? '<a href="tel:' + esc(tel.replace(/\s/g, '')) + '">📞 Sími</a>' : '<button type="button" disabled style="opacity:.4">📞 —</button>') +
          '<button type="button" class="_go" data-open="' + esc(it.uid) + '">📋 Skoða</button>' +
        '</div>' +
      '</div>';
    }).join('');

    listEl.querySelectorAll('[data-open]').forEach(el => el.addEventListener('click', () => {
      const it = _items.find(x => x.uid === el.dataset.open);
      if (it) openSheet(it);
    }));
    listEl.querySelectorAll('[data-teikn]').forEach(el => el.addEventListener('click', e => {
      e.stopPropagation();
      opnaTeikningar(Number(el.dataset.teikn), el.dataset.nafn || '');
    }));
  }

  /* ── SKOÐUNARBLAÐ FYRIR HVERT KERFI ──────────────────────────────────────── */
  async function openSheet(it) {
    const km = KERFI_META[it.kerfi];
    const co = it.co;
    const addr = [co.heimilisfang, co.postnumer].filter(Boolean).join(', ');
    const tel = co.farsimi || co.simi || '';
    const mapHref = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(addr || co.nafn || '');

    const myndUrl = myndUrlOf(it.fid);
    const bupp = (asPath('banner_upplysingar'))[String(it.fid)] || {};
    const chips = [];
    if (bupp.haedir) chips.push('Hæðir <b>' + esc(bupp.haedir) + '</b>');
    if (bupp.m2) chips.push('<b>' + esc(bupp.m2) + '</b> m²');
    if (bupp.byggar) chips.push('Byggt <b>' + esc(bupp.byggar) + '</b>');
    if (bupp.stiga) chips.push('Stigag. <b>' + esc(bupp.stiga) + '</b>');
    if (bupp.ibudir) chips.push('Íbúðir <b>' + esc(bupp.ibudir) + '</b>');
    if (bupp.herbergi) chips.push('Herb. <b>' + esc(bupp.herbergi) + '</b>');
    const jaUrl = co.heimilisfang ? ('https://ja.is/kort/?q=' + encodeURIComponent(co.heimilisfang)) : '';
    const hasTeikn = !!(window.FloorPlan && typeof FloorPlan.open === 'function');
    const eignCard = '<div class="_ks-eign">' +
      (myndUrl ? (
        '<div class="_ks-eign-mynd" id="_ks-mynd-open">' +
          '<img src="' + esc(myndUrl) + '" loading="lazy" alt="" referrerpolicy="no-referrer">' +
          (bupp.haedir ? '<span class="_ks-eign-badge">' + esc(bupp.haedir) + ' HÆÐIR</span>' : '') +
          (jaUrl ? '<a class="_ks-eign-ja" href="' + esc(jaUrl) + '" target="_blank" rel="noopener" onclick="event.stopPropagation()">Já-kort ↗</a>' : '') +
        '</div>'
      ) : '') +
      (chips.length ? '<div class="_ks-eign-chips">' + chips.map(c => '<span class="_ks-eign-chip">' + c + '</span>').join('') + '</div>' : '') +
      '<div class="_ks-eign-acts">' +
        (hasTeikn ? '<button type="button" class="_ks-eign-btn" id="_ks-teikn-btn">📐 Teikningar</button>' : '') +
        (jaUrl ? '<a class="_ks-eign-btn" href="' + esc(jaUrl) + '" target="_blank" rel="noopener">🗺 Já-kort</a>' : '') +
      '</div>' +
    '</div>';
    const docsCard = '<div class="_ks-box _ks-docs" id="_ks-docs">' +
      '<details><summary><span>📄 SÍÐUSTU SKJÖL</span><span class="_ks-doc-sum">Sæki… ▾</span></summary>' +
        '<div class="_ks-doc-list"><div style="padding:10px 12px;font:500 12px ' + MONO + ';color:#64748b">Sæki skýrslur og reikninga…</div></div>' +
      '</details>' +
    '</div>';

    const sheet = document.createElement('div');
    sheet.className = '_ks-sheet';
    sheet.innerHTML =
      '<header class="_ks-topbar" style="background:' + km.bg + '">' +
        '<button type="button" class="_ks-icbtn _ks-back">‹ Til baka</button>' +
        '<div style="flex:1;min-width:0">' +
          '<div style="font:700 15px ' + SANS + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + km.icon + ' ' + esc(co.nafn || '—') + '</div>' +
          '<div style="font:500 11px ' + MONO + ';color:rgba(255,255,255,.75)">' + km.label + (co.kennitala ? ' · kt. ' + esc(fmtKt(co.kennitala)) : '') + '</div>' +
        '</div>' +
        '<a class="_ks-icbtn" href="' + mapHref + '" target="_blank" rel="noopener" title="Kort">🗺</a>' +
        (tel ? '<a class="_ks-icbtn" href="tel:' + esc(tel.replace(/\s/g, '')) + '" title="Hringja">📞</a>' : '') +
      '</header>' +
      zoomBarHtml() +
      '<div class="_ks-sbody">' +
        eignCard +
        docsCard +
        '<div id="_ks-sbody" style="display:flex;flex-direction:column;gap:10px"><div style="padding:24px;text-align:center;color:#64748b">Sæki skoðunargögn…</div></div>' +
      '</div>' +
      '<div class="_ks-dock">' +
        '<button type="button" class="_save" id="_ks-save">💾 Vista drög</button>' +
        '<button type="button" class="_vinn' + (it.vinnsla ? ' is-on' : '') + '" id="_ks-vinn">' + (it.vinnsla ? '✓ Í vinnslu ' + arNu() : '✓ Merkja í vinnslu') + '</button>' +
      '</div>';

    document.body.appendChild(sheet);
    bindZoomBar(sheet);
    applyZoom(getZoom());
    sheet.querySelector('._ks-back').addEventListener('click', () => sheet.remove());
    const teiknBtn = sheet.querySelector('#_ks-teikn-btn');
    if (teiknBtn) teiknBtn.addEventListener('click', () => opnaTeikningar(it.fid, co.nafn || ''));
    const myndOpen = sheet.querySelector('#_ks-mynd-open');
    if (myndOpen && myndUrl) myndOpen.addEventListener('click', () => {
      if (window.ByggingMynd && typeof ByggingMynd.opnaLjos === 'function') { try { ByggingMynd.opnaLjos(it.fid); return; } catch (_) {} }
      window.open(myndUrl, '_blank', 'noopener');
    });

    // Hlaða síðustu skjölum í bakgrunni
    (async () => {
      const box = sheet.querySelector('#_ks-docs');
      const sb0 = SB();
      if (!box || !sb0) return;
      const sumEl = box.querySelector('._ks-doc-sum');
      const listEl = box.querySelector('._ks-doc-list');
      try {
        const r = await sb0.from('customer_documents')
          .select('id,doc_type,year,drive_file_id,storage_path,invoice_number,amount,doc_date,file_name')
          .eq('fyrirtaeki_id', it.fid)
          .in('doc_type', ['skyrsla', 'reikningur', 'brunakerfi', 'vatnsudakerfi', 'stigleidsla', 'slokkvikerfi'])
          .order('year', { ascending: false }).order('doc_date', { ascending: false }).limit(8);
        if (!box.isConnected) return;
        const rows = (r && r.data) || [];
        if (!rows.length) {
          if (sumEl) sumEl.textContent = 'engin skjöl ▾';
          if (listEl) listEl.innerHTML = '<div style="padding:10px 12px;font:500 12px ' + MONO + ';color:#64748b">Engar skráðar skýrslur eða reikningar.</div>';
          return;
        }
        const yrs = [...new Set(rows.map(x => x.year).filter(Boolean))].slice(0, 2);
        if (sumEl) sumEl.textContent = rows.length + ' skjöl' + (yrs.length ? ' · ' + yrs.join('–') : '') + ' ▾';
        const TYP = { skyrsla: ['📄', 'Skýrsla'], reikningur: ['🧾', 'Reikningur'], brunakerfi: ['🔥', 'Brunakerfi'], vatnsudakerfi: ['💧', 'Úðakerfi'], stigleidsla: ['🚒', 'Stigleiðsla'], slokkvikerfi: ['🛡️', 'Slökkvikerfi'] };
        listEl.innerHTML = rows.map((d, idx) => {
          const t = TYP[d.doc_type] || ['📄', d.doc_type || 'Skjal'];
          const title = d.doc_type === 'reikningur' && d.invoice_number ? (t[1] + ' ' + d.invoice_number) : (d.file_name || (t[1] + (d.year ? ' ' + d.year : '')));
          const meta = [d.year || '', d.doc_date ? String(d.doc_date).slice(0, 10) : ''].filter(Boolean).join(' · ');
          const hasLink = !!(d.storage_path || d.drive_file_id);
          return '<button type="button" class="_ks-doc-row" data-didx="' + idx + '"' + (hasLink ? '' : ' disabled') + '>' +
            '<span style="font-size:16px">' + t[0] + '</span>' +
            '<span style="flex:1;min-width:0"><div style="font:700 12.5px ' + SANS + ';color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(title) + '</div>' +
            (meta ? '<div style="font:500 10.5px ' + MONO + ';color:#64748b">' + esc(meta) + '</div>' : '') + '</span>' +
            '<span style="font:700 11px ' + MONO + ';color:#2563eb">' + (hasLink ? 'Opna ↗' : '—') + '</span></button>';
        }).join('');
        listEl.querySelectorAll('._ks-doc-row').forEach(btn => btn.addEventListener('click', async () => {
          const d = rows[+btn.dataset.didx]; if (!d) return;
          try {
            let url = '';
            if (d.storage_path && window.CompanyAttachments && CompanyAttachments.getPublicUrl) {
              url = await CompanyAttachments.getPublicUrl(String(d.storage_path).replace(/^samningar\//, ''));
            }
            if (!url && d.drive_file_id) url = 'https://drive.google.com/file/d/' + encodeURIComponent(d.drive_file_id) + '/view';
            if (url) window.open(url, '_blank', 'noopener');
            else toast('Ekki tókst að opna skjal');
          } catch (_) { toast('Villa við að opna skjal'); }
        }));
      } catch (_) { if (sumEl) sumEl.textContent = 'villa ▾'; }
    })();

    const bodyEl = sheet.querySelector('#_ks-sbody');
    const sb = SB();
    const cy = arNu();

    // Hlaða viðeigandi gögnum eftir kerfi
    let state = {};
    try {
      if (it.kerfi === 'bruna') {
        const { data } = await sb.from('brunakerfi_skyrslur').select('*').eq('fyrirtaeki_id', it.fid).eq('year', cy).order('updated_at', { ascending: false }).limit(1);
        const row = (data && data[0]) || null;
        const d = (row && row.data && typeof row.data === 'object') ? JSON.parse(JSON.stringify(row.data)) : {
          meta: { dags: idag(), madur: madur() || 'Elías' },
          customer: { nafn: co.nafn || '', kt: fmtKt(co.kennitala), heimili: co.heimilisfang || '' },
          bunadur: BRUNA_BUN_LABELS.map(label => ({ label, iLagi: 0, ekki: 0, vantar: 0, nytt: 0 })),
          stod: { gerd: 'Rása', fjoldi: '', tegund: '', checks: BRUNA_STOD_CHECKS.map(label => ({ label, st: '' })) },
          aths: [], abend: '', samantekt: ''
        };
        if (!Array.isArray(d.bunadur) || !d.bunadur.length) d.bunadur = BRUNA_BUN_LABELS.map(label => ({ label, iLagi: 0, ekki: 0, vantar: 0, nytt: 0 }));
        if (!d.stod) d.stod = { gerd: 'Rása', fjoldi: '', tegund: '', checks: [] };
        if (!Array.isArray(d.stod.checks) || !d.stod.checks.length) d.stod.checks = BRUNA_STOD_CHECKS.map(label => ({ label, st: '' }));
        state = { row, d };
        renderBruna(bodyEl, km, state);
      } else if (it.kerfi === 'uda') {
        const all = asPath('vatnsudakerfi_vinnuform');
        const vf = JSON.parse(JSON.stringify(all[String(it.fid)] || { tidni: 4, einingar: null, fra: '', skodanir: {} }));
        if (!vf.skodanir) vf.skodanir = {};
        const q = Math.floor(new Date().getMonth() / 3) + 1;
        const defK = vf.tidni === 1 ? String(cy) : vf.tidni === 12 ? (cy + '-' + String(manNu()).padStart(2, '0')) : (cy + '-Q' + q);
        if (!vf.skodanir[defK]) vf.skodanir[defK] = { dags: idag(), madur: madur(), atridi: {}, nota: '' };
        state = { vf, k: defK };
        renderUda(bodyEl, km, state);
      } else if (it.kerfi === 'stigl') {
        const all = asPath('stigleidsla_vinnuform');
        const vf = JSON.parse(JSON.stringify(all[String(it.fid)] || { kerfi: { tegund: 'thurr' }, skodanir: {} }));
        if (!vf.skodanir) vf.skodanir = {};
        if (!vf.skodanir[String(cy)]) vf.skodanir[String(cy)] = { dags: idag(), madur: madur(), teg: 'arleg', atridi: {}, uttok: [], prof: {}, nid: '', nota: '' };
        state = { vf, k: String(cy) };
        renderStigl(bodyEl, km, state);
      } else if (it.kerfi === 'slokk') {
        const { data } = await sb.from('slokkvikerfi_skodanir').select('*').eq('kerfi_id', it.kerfi_id).eq('ar', cy).limit(1);
        const row = (data && data[0]) || null;
        const d = (row && row.data && typeof row.data === 'object') ? JSON.parse(JSON.stringify(row.data)) : {
          haus: { vidsk: co.nafn || '', heim: co.heimilisfang || '', postnr: co.postnumer || '', dags: idag(), madur: madur() },
          bun: SLOKK_BUNADUR.map(() => ({ teg: '', stk: '', il: '', ek: '', ath: '' })),
          auk: [{}, {}], vok: SLOKK_VOKTUN.map(() => ({ il: '', ek: '', ath: '' })), eld: [{}, {}, {}, {}], annad: ''
        };
        if (!Array.isArray(d.bun) || d.bun.length < SLOKK_BUNADUR.length) d.bun = SLOKK_BUNADUR.map((_, i) => (d.bun && d.bun[i]) || {});
        if (!Array.isArray(d.vok) || d.vok.length < SLOKK_VOKTUN.length) d.vok = SLOKK_VOKTUN.map((_, i) => (d.vok && d.vok[i]) || {});
        state = { row, d };
        renderSlokk(bodyEl, km, state);
      }
    } catch (e) {
      bodyEl.innerHTML = '<div class="_ks-box" style="padding:16px;color:#b91c1c">⚠ Villa við að sækja gögn: ' + esc((e && e.message) || e) + '</div>';
    }

    async function saveDraft(markInProgress) {
      const saveBtn = sheet.querySelector('#_ks-save');
      saveBtn.textContent = '⏳ Vista…'; saveBtn.disabled = true;
      try {
        if (it.kerfi === 'bruna') {
          const d = state.d;
          d.abend = (bodyEl.querySelector('#_ks-abend') || {}).value || '';
          d.samantekt = (bodyEl.querySelector('#_ks-sam') || {}).value || '';
          d.meta = d.meta || {}; d.meta.dags = (bodyEl.querySelector('#_ks-dags') || {}).value || idag(); d.meta.madur = (bodyEl.querySelector('#_ks-madur') || {}).value || madur();
          if (state.row) {
            const { data, error } = await sb.from('brunakerfi_skyrslur').update({ data: d, updated_at: new Date().toISOString() }).eq('id', state.row.id).select('*');
            if (error) throw error; if (data && data[0]) state.row = data[0];
          } else {
            const { data, error } = await sb.from('brunakerfi_skyrslur').insert({ fyrirtaeki_id: it.fid, year: cy, status: 'draft', data: d }).select('*');
            if (error) throw error; if (data && data[0]) state.row = data[0];
          }
          if (markInProgress) {
            const cur = (window.AppSettings && AppSettings.path && AppSettings.path('brunakerfi_customers')) || {};
            const prev = (cur[String(it.fid)] && typeof cur[String(it.fid)] === 'object') ? cur[String(it.fid)] : {};
            await AppSettings.save({ brunakerfi_customers: Object.assign({}, cur, { [String(it.fid)]: Object.assign({}, prev, { co_id: it.fid, in_progress_year: cy }) }) });
            it.vinnsla = true;
          }
        } else if (it.kerfi === 'uda') {
          const sk = state.vf.skodanir[state.k];
          sk.dags = (bodyEl.querySelector('#_ks-dags') || {}).value || idag();
          sk.madur = (bodyEl.querySelector('#_ks-madur') || {}).value || madur();
          sk.nota = (bodyEl.querySelector('#_ks-nota') || {}).value || '';
          sk.vistad = new Date().toISOString(); sk.af = madur() || 'sími';
          if (markInProgress) { state.vf.in_progress_year = cy; it.vinnsla = true; }
          const all = Object.assign({}, (window.AppSettings && AppSettings.path && AppSettings.path('vatnsudakerfi_vinnuform')) || {});
          all[String(it.fid)] = state.vf;
          await AppSettings.save({ vatnsudakerfi_vinnuform: all });
        } else if (it.kerfi === 'stigl') {
          const sk = state.vf.skodanir[state.k];
          sk.dags = (bodyEl.querySelector('#_ks-dags') || {}).value || idag();
          sk.madur = (bodyEl.querySelector('#_ks-madur') || {}).value || madur();
          sk.nota = (bodyEl.querySelector('#_ks-nota') || {}).value || '';
          sk.vistad = new Date().toISOString(); sk.af = madur() || 'sími';
          if (markInProgress) { state.vf.in_progress_year = cy; it.vinnsla = true; }
          const all = Object.assign({}, (window.AppSettings && AppSettings.path && AppSettings.path('stigleidsla_vinnuform')) || {});
          all[String(it.fid)] = state.vf;
          await AppSettings.save({ stigleidsla_vinnuform: all });
        } else if (it.kerfi === 'slokk') {
          const d = state.d;
          d.haus = d.haus || {}; d.haus.dags = (bodyEl.querySelector('#_ks-dags') || {}).value || idag(); d.haus.madur = (bodyEl.querySelector('#_ks-madur') || {}).value || madur();
          d.annad = (bodyEl.querySelector('#_ks-nota') || {}).value || '';
          const payload = { data: d, dags_skodunar: d.haus.dags, skodunarmadur: d.haus.madur || null, skodad_at: new Date().toISOString(), status: 'draft', updated_by: madur() || 'sími' };
          if (state.row) {
            const { data, error } = await sb.from('slokkvikerfi_skodanir').update(payload).eq('id', state.row.id).select('*');
            if (error) throw error; if (data && data[0]) state.row = data[0];
          } else {
            const { data, error } = await sb.from('slokkvikerfi_skodanir').insert(Object.assign({ kerfi_id: it.kerfi_id, fyrirtaeki_id: it.fid, ar: cy }, payload)).select('*');
            if (error) throw error; if (data && data[0]) state.row = data[0];
          }
          if (markInProgress) it.vinnsla = true;
        }
        const vb = sheet.querySelector('#_ks-vinn');
        if (vb && it.vinnsla) { vb.classList.add('is-on'); vb.textContent = '✓ Í vinnslu ' + cy; }
        toast(markInProgress ? '✓ Drög vistuð og merkt í vinnslu' : '✓ Drög vistuð');
        const root = document.getElementById('_ks-root'); if (root) renderList(root);
      } catch (err) {
        toast('⚠ Villa við vistun: ' + ((err && err.message) || err));
      } finally {
        saveBtn.textContent = '💾 Vista drög'; saveBtn.disabled = false;
      }
    }

    sheet.querySelector('#_ks-save').addEventListener('click', () => saveDraft(false));
    sheet.querySelector('#_ks-vinn').addEventListener('click', () => saveDraft(true));
  }

  /* ── 4 FORM-SMÍÐAR ──────────────────────────────────────────────────────── */
  function metaCardHtml(dags, skodunarmadur) {
    return '<div class="_ks-box" style="padding:10px 12px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px">' +
      '<div style="min-width:0"><div style="font:700 10px ' + MONO + ';color:#64748b;margin-bottom:3px">DAGSETNING</div><input id="_ks-dags" type="date" class="_ks-field" style="min-width:0" value="' + esc(dags || idag()) + '"></div>' +
      '<div style="min-width:0"><div style="font:700 10px ' + MONO + ';color:#64748b;margin-bottom:3px">SKOÐUNARMAÐUR</div><input id="_ks-madur" type="text" class="_ks-field" style="min-width:0" value="' + esc(skodunarmadur || madur()) + '" placeholder="Nafn"></div>' +
    '</div>';
  }

  function renderBruna(bodyEl, km, st) {
    const d = st.d;
    bodyEl.innerHTML = metaCardHtml(d.meta && d.meta.dags, d.meta && d.meta.madur) +
      '<div class="_ks-box"><div class="_ks-bhdr" style="background:' + km.bg + '">🔥 Búnaður — í lagi</div>' +
        d.bunadur.slice(0, 7).map((r, i) =>
          '<div class="_ks-step"><div style="font:600 13px ' + SANS + '">' + esc(r.label) + '</div>' +
          '<div class="_ks-cnt"><button type="button" data-bi="' + i + '" data-d="-1">−</button><b>' + (+r.iLagi || 0) + '</b><button type="button" data-bi="' + i + '" data-d="1">+</button></div></div>'
        ).join('') +
      '</div>' +
      '<div class="_ks-box"><div class="_ks-bhdr" style="background:' + km.bg + '">⚡ Stjórnstöð<button type="button" id="_ks-ball">✓ Öll</button></div>' +
        d.stod.checks.map((c, i) =>
          '<div class="_ks-chkrow"><div class="lbl">' + esc(c.label) + '</div><div class="_ks-btns">' +
          '<button type="button" class="_ks-b ok' + (c.st === 'ok' ? ' on' : '') + '" data-sci="' + i + '" data-v="ok">✓</button>' +
          '<button type="button" class="_ks-b ath' + (c.st === 'fail' ? ' on' : '') + '" data-sci="' + i + '" data-v="fail">⚠</button></div></div>'
        ).join('') +
      '</div>' +
      '<div class="_ks-box" style="padding:10px 12px;display:flex;flex-direction:column;gap:8px">' +
        '<div style="font:700 10px ' + MONO + ';color:#64748b">ÁBENDINGAR & ATHUGASEMDIR</div>' +
        '<textarea id="_ks-abend" class="_ks-ta" placeholder="Ábendingar sem eiga að koma fram…">' + esc(d.abend || '') + '</textarea>' +
        '<textarea id="_ks-sam" class="_ks-ta" placeholder="Samantekt / athugasemd…">' + esc(d.samantekt || '') + '</textarea>' +
      '</div>';

    bodyEl.querySelectorAll('[data-bi]').forEach(b => b.addEventListener('click', () => {
      const i = +b.dataset.bi, delta = +b.dataset.d;
      d.bunadur[i].iLagi = Math.max(0, (+d.bunadur[i].iLagi || 0) + delta);
      renderBruna(bodyEl, km, st);
    }));
    bodyEl.querySelectorAll('[data-sci]').forEach(b => b.addEventListener('click', () => {
      const i = +b.dataset.sci, v = b.dataset.v;
      d.stod.checks[i].st = d.stod.checks[i].st === v ? '' : v;
      renderBruna(bodyEl, km, st);
    }));
    bodyEl.querySelector('#_ks-ball').addEventListener('click', () => {
      d.stod.checks.forEach(c => { c.st = 'ok'; });
      renderBruna(bodyEl, km, st);
    });
  }

  function renderUda(bodyEl, km, st) {
    const sk = st.vf.skodanir[st.k]; if (!sk.atridi) sk.atridi = {};
    bodyEl.innerHTML = metaCardHtml(sk.dags, sk.madur) +
      '<div class="_ks-box"><div class="_ks-bhdr" style="background:' + km.bg + '">💧 Gátlisti (' + esc(st.k) + ')<button type="button" id="_ks-uall">✓ Öll í lagi</button></div>' +
        UDA_ATRIDI.map((a, i) => {
          const v = sk.atridi[a[0]] || '';
          return '<div class="_ks-chkrow"><div class="lbl">' + (i + 1) + '. ' + esc(a[1]) + '</div><div class="_ks-btns">' +
            '<button type="button" class="_ks-b ok' + (v === 'ok' ? ' on' : '') + '" data-ua="' + a[0] + '" data-v="ok">✓</button>' +
            '<button type="button" class="_ks-b ath' + (v === 'ath' ? ' on' : '') + '" data-ua="' + a[0] + '" data-v="ath">⚠</button></div></div>';
        }).join('') +
      '</div>' +
      '<div class="_ks-box" style="padding:10px 12px">' +
        '<div style="font:700 10px ' + MONO + ';color:#64748b;margin-bottom:4px">ATHUGASEMD</div>' +
        '<textarea id="_ks-nota" class="_ks-ta" placeholder="Athugasemdir um úðakerfi…">' + esc(sk.nota || '') + '</textarea>' +
      '</div>';

    bodyEl.querySelectorAll('[data-ua]').forEach(b => b.addEventListener('click', () => {
      const k = b.dataset.ua, v = b.dataset.v;
      sk.atridi[k] = sk.atridi[k] === v ? '' : v;
      renderUda(bodyEl, km, st);
    }));
    bodyEl.querySelector('#_ks-uall').addEventListener('click', () => {
      UDA_ATRIDI.forEach(a => { sk.atridi[a[0]] = 'ok'; });
      renderUda(bodyEl, km, st);
    });
  }

  function renderStigl(bodyEl, km, st) {
    const sk = st.vf.skodanir[st.k]; if (!sk.atridi) sk.atridi = {};
    bodyEl.innerHTML = metaCardHtml(sk.dags, sk.madur) +
      '<div class="_ks-box" style="padding:8px 12px;display:flex;gap:6px">' +
        '<button type="button" class="_ks-b ok' + (sk.teg !== '5ara' ? ' on' : '') + '" style="flex:1" data-teg="arleg">Árleg yfirferð</button>' +
        '<button type="button" class="_ks-b ath' + (sk.teg === '5ara' ? ' on' : '') + '" style="flex:1" data-teg="5ara">5 ára þrýstiprófun</button>' +
      '</div>' +
      '<div class="_ks-box"><div class="_ks-bhdr" style="background:' + km.bg + '">🚒 Gátlisti stigleiðslu (' + esc(st.k) + ')<button type="button" id="_ks-sall">✓ Öll í lagi</button></div>' +
        STIGL_ATRIDI.map((a, i) => {
          const v = sk.atridi[a[0]] || '';
          return '<div class="_ks-chkrow"><div class="lbl"><small>' + esc(a[1]) + '</small>' + (i + 1) + '. ' + esc(a[2]) + '</div><div class="_ks-btns">' +
            '<button type="button" class="_ks-b ok' + (v === 'ok' ? ' on' : '') + '" data-sa="' + a[0] + '" data-v="ok">✓</button>' +
            '<button type="button" class="_ks-b ath' + (v === 'ath' ? ' on' : '') + '" data-sa="' + a[0] + '" data-v="ath">⚠</button>' +
            '<button type="button" class="_ks-b na' + (v === 'na' ? ' on' : '') + '" data-sa="' + a[0] + '" data-v="na">—</button></div></div>';
        }).join('') +
      '</div>' +
      '<div class="_ks-box" style="padding:10px 12px;display:flex;flex-direction:column;gap:8px">' +
        '<div style="font:700 10px ' + MONO + ';color:#64748b">NIÐURSTAÐA</div>' +
        '<div style="display:flex;gap:6px">' +
          '<button type="button" class="_ks-b ok' + (sk.nid === 'ok' ? ' on' : '') + '" style="flex:1" data-nid="ok">✓ Í lagi</button>' +
          '<button type="button" class="_ks-b ath' + (sk.nid === 'ath' ? ' on' : '') + '" style="flex:1" data-nid="ath">⚠ Athugasemdir</button>' +
          '<button type="button" class="_ks-b na' + (sk.nid === 'onothaef' ? ' on' : '') + '" style="flex:1" data-nid="onothaef">🚫 Ónothæf</button>' +
        '</div>' +
        '<textarea id="_ks-nota" class="_ks-ta" placeholder="Athugasemd / úrbætur…">' + esc(sk.nota || '') + '</textarea>' +
      '</div>';

    bodyEl.querySelectorAll('[data-teg]').forEach(b => b.addEventListener('click', () => { sk.teg = b.dataset.teg; renderStigl(bodyEl, km, st); }));
    bodyEl.querySelectorAll('[data-sa]').forEach(b => b.addEventListener('click', () => {
      const k = b.dataset.sa, v = b.dataset.v;
      sk.atridi[k] = sk.atridi[k] === v ? '' : v;
      renderStigl(bodyEl, km, st);
    }));
    bodyEl.querySelectorAll('[data-nid]').forEach(b => b.addEventListener('click', () => { sk.nid = sk.nid === b.dataset.nid ? '' : b.dataset.nid; renderStigl(bodyEl, km, st); }));
    bodyEl.querySelector('#_ks-sall').addEventListener('click', () => {
      STIGL_ATRIDI.forEach(a => { sk.atridi[a[0]] = 'ok'; });
      renderStigl(bodyEl, km, st);
    });
  }

  function renderSlokk(bodyEl, km, st) {
    const d = st.d;
    const rowHtml = (hop, i, lbl, r) =>
      '<div class="_ks-chkrow"><div class="lbl">' + esc(lbl) +
        '<input type="text" class="_ks-note" data-hop="' + hop + '" data-i="' + i + '" value="' + esc(r.ath || '') + '" aria-label="Athugasemd"></div>' +
        '<div class="_ks-btns">' +
          '<button type="button" class="_ks-b ok' + (r.il ? ' on' : '') + '" data-sl="' + hop + '" data-i="' + i + '" data-v="il">✓</button>' +
          '<button type="button" class="_ks-b ath' + (r.ek ? ' on' : '') + '" data-sl="' + hop + '" data-i="' + i + '" data-v="ek">⚠</button>' +
        '</div></div>';

    bodyEl.innerHTML = metaCardHtml(d.haus && d.haus.dags, d.haus && d.haus.madur) +
      '<div class="_ks-box"><div class="_ks-bhdr" style="background:' + km.bg + '">🛡️ Búnaður slökkvikerfis<button type="button" id="_ks-slall">✓ Öll í lagi</button></div>' +
        SLOKK_BUNADUR.map((lbl, i) => rowHtml('bun', i, lbl, d.bun[i] || {})).join('') +
      '</div>' +
      '<div class="_ks-box"><div class="_ks-bhdr" style="background:' + km.bg + '">🔔 Vöktun & virkni</div>' +
        SLOKK_VOKTUN.map((lbl, i) => rowHtml('vok', i, lbl, d.vok[i] || {})).join('') +
      '</div>' +
      '<div class="_ks-box" style="padding:10px 12px">' +
        '<div style="font:700 10px ' + MONO + ';color:#64748b;margin-bottom:4px">ATHUGASEMDIR</div>' +
        '<textarea id="_ks-nota" class="_ks-ta" placeholder="Aðrar athugasemdir…">' + esc(d.annad || '') + '</textarea>' +
      '</div>';

    bodyEl.querySelectorAll('[data-sl]').forEach(b => b.addEventListener('click', () => {
      const hop = b.dataset.sl, i = +b.dataset.i, v = b.dataset.v;
      const r = d[hop][i] || (d[hop][i] = {});
      if (v === 'il') { r.il = r.il ? '' : 'x'; if (r.il) r.ek = ''; }
      else { r.ek = r.ek ? '' : 'x'; if (r.ek) r.il = ''; }
      renderSlokk(bodyEl, km, st);
    }));
    bodyEl.querySelectorAll('._ks-note').forEach(inp => inp.addEventListener('input', () => {
      const r = d[inp.dataset.hop][+inp.dataset.i] || (d[inp.dataset.hop][+inp.dataset.i] = {});
      r.ath = inp.value;
    }));
    bodyEl.querySelector('#_ks-slall').addEventListener('click', () => {
      SLOKK_BUNADUR.forEach((_, i) => { d.bun[i] = Object.assign({}, d.bun[i], { il: 'x', ek: '' }); });
      SLOKK_VOKTUN.forEach((_, i) => { d.vok[i] = Object.assign({}, d.vok[i], { il: 'x', ek: '' }); });
      renderSlokk(bodyEl, km, st);
    });
  }

  /* ── SÝNA / LOKA ────────────────────────────────────────────────────────── */
  function ensureView() {
    let v = document.getElementById(VIEW_ID);
    if (!v) {
      v = document.createElement('div');
      v.id = VIEW_ID;
      v.innerHTML = '<div id="_ks-root"></div>';
      document.body.appendChild(v);
    }
    return v;
  }

  function showEmpPicker() {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;inset:0;z-index:1300;background:rgba(8,10,14,.86);display:flex;align-items:center;justify-content:center;padding:20px';
    wrap.innerHTML = '<div style="width:100%;max-width:360px;background:#161a23;color:#f1f5f9;border-radius:16px;padding:18px;border:1px solid rgba(255,255,255,.14)">' +
      '<div style="font:800 18px ' + SANS + ';margin-bottom:10px">Hver er að skoða?</div>' +
      '<div style="display:flex;flex-direction:column;gap:8px">' +
        folkid().map(n => '<button type="button" data-emp="' + esc(n) + '" style="padding:13px;border-radius:10px;border:0;background:#1e293b;color:#fff;font:700 15px ' + SANS + ';cursor:pointer">' + esc(n) + '</button>').join('') +
        '<button type="button" data-emp="" style="padding:11px;border-radius:10px;border:1px solid #334155;background:transparent;color:#94a3b8;font:600 13px ' + SANS + ';cursor:pointer">Sleppa</button>' +
      '</div></div>';
    document.body.appendChild(wrap);
    wrap.querySelectorAll('[data-emp]').forEach(b => b.addEventListener('click', () => {
      setMadur(b.dataset.emp);
      const chip = document.getElementById('_ks-emp');
      if (chip) chip.textContent = '👤 ' + (madur() || 'Velja nafn');
      wrap.remove();
    }));
  }

  async function show() {
    injectCss();
    const v = ensureView();
    document.querySelectorAll('[id^="view-"]').forEach(el => { el.style.display = 'none'; el.classList.remove('active'); });
    v.style.display = 'block'; v.classList.add('active');
    document.body.classList.add('ks-active');
    if (LOCKED) {
      try {
        if ((location.hash || '').replace(/^#/, '') !== NAV_KEY) {
          history.replaceState(null, '', location.pathname + location.search + '#' + NAV_KEY);
        }
      } catch (_) {}
    }
    applyZoom(getZoom());

    const root = v.querySelector('#_ks-root');
    if (!root.querySelector('._ks-topbar')) {
      root.innerHTML =
        '<header class="_ks-topbar">' +
          '<div style="font-size:20px">🔥</div>' +
          '<div style="flex:1;min-width:0">' +
            '<div style="font:700 15px ' + SANS + '">Kerfisskoðun</div>' +
            '<div style="font:500 11px ' + MONO + ';color:#94a3b8">' + esc(MAN[manNu() - 1] + ' ' + arNu()) + '</div>' +
          '</div>' +
          '<button id="_ks-emp" type="button" class="_ks-icbtn">👤 ' + esc(madur() || 'Velja nafn') + '</button>' +
          '<button id="_ks-copy" type="button" class="_ks-icbtn" title="Afrita hlekk">🔗</button>' +
          (LOCKED ? '' : '<button id="_ks-exit" type="button" class="_ks-icbtn" title="Til baka í forrit">✕</button>') +
        '</header>' +
        zoomBarHtml() +
        '<div class="_ks-wrap">' +
          '<div class="_ks-ktabs">' +
            '<button type="button" class="_ks-ktab _on" data-kt="all"><b>📋</b>Allt</button>' +
            '<button type="button" class="_ks-ktab" data-kt="bruna"><b>🔥</b>Bruna</button>' +
            '<button type="button" class="_ks-ktab" data-kt="uda"><b>💧</b>Úða</button>' +
            '<button type="button" class="_ks-ktab" data-kt="stigl"><b>🚒</b>Stigl.</button>' +
            '<button type="button" class="_ks-ktab" data-kt="slokk"><b>🛡️</b>Slökkv.</button>' +
          '</div>' +
          '<div class="_ks-search"><span>🔎</span><input id="_ks-q" type="search" placeholder="Leita að fyrirtæki, heimilisfangi…"></div>' +
          '<div class="_ks-seg">' +
            '<button type="button" class="_on" data-seg="month">📅 Þessi mánuður</button>' +
            '<button type="button" data-seg="overdue">⏰ Eftir áætlun</button>' +
            '<button type="button" data-seg="all">📋 Allir</button>' +
          '</div>' +
          '<div id="_ks-list" style="display:flex;flex-direction:column;gap:10px"><div style="text-align:center;padding:24px;color:#94a3b8">Sæki kerfi…</div></div>' +
        '</div>';

      bindZoomBar(root);
      root.querySelector('#_ks-emp').addEventListener('click', showEmpPicker);
      root.querySelector('#_ks-copy').addEventListener('click', () => {
        const u = location.origin + '/?kerfi';
        try { navigator.clipboard.writeText(u); toast('🔗 Hlekkur afritaður'); } catch (_) { prompt('Hlekkur:', u); }
      });
      const ex = root.querySelector('#_ks-exit');
      if (ex) ex.addEventListener('click', () => {
        hide();
        if (window.App && App.switchView) App.switchView('brunaskra');
      });
      root.querySelectorAll('[data-kt]').forEach(b => b.addEventListener('click', () => {
        _kTab = b.dataset.kt;
        root.querySelectorAll('[data-kt]').forEach(x => x.classList.toggle('_on', x === b));
        renderList(root);
      }));
      root.querySelectorAll('[data-seg]').forEach(b => b.addEventListener('click', () => {
        _seg = b.dataset.seg;
        root.querySelectorAll('[data-seg]').forEach(x => x.classList.toggle('_on', x === b));
        renderList(root);
      }));
      root.querySelector('#_ks-q').addEventListener('input', e => { _q = e.target.value; renderList(root); });
    }

    try {
      _items = await loadAllItems();
      renderList(root);
    } catch (e) {
      const l = root.querySelector('#_ks-list');
      if (l) {
        l.innerHTML = '<div style="padding:20px;text-align:center;color:#f87171">⚠ Villa við að sækja lista: ' + esc((e && e.message) || e) + '<div style="margin-top:10px"><button type="button" id="_ks-retry" class="_ks-icbtn">↻ Reyna aftur</button></div></div>';
        const rb = l.querySelector('#_ks-retry');
        if (rb) rb.addEventListener('click', () => show());
      }
    }
  }

  function hide() {
    const v = document.getElementById(VIEW_ID);
    if (v) { v.style.display = 'none'; v.classList.remove('active'); }
    document.body.classList.remove('ks-active');
    document.documentElement.style.zoom = '';
  }

  // Ræsa í læstum ham eða á #kerfisskodun
  function boot() {
    const h = (location.hash || '').replace(/^#/, '').toLowerCase();
    if (LOCKED || h === NAV_KEY) show();
  }
  window.addEventListener('hashchange', () => {
    const h = (location.hash || '').replace(/^#/, '').toLowerCase();
    if (LOCKED || h === NAV_KEY) show();
    else hide();
  });
  if (LOCKED) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 120));
    else setTimeout(boot, 120);
  }

  window.KerfisskodunApp = { show, hide, reload: show };
  console.log('[patch-553] kerfisskodun: símaapp fyrir öll 4 kerfi');
})();
/* === END 553 === */
