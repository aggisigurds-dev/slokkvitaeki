/* === KERFISSKOÐUN SÍMAAPP (553) — 10.12.2026 ================================
 *
 * Læst, farsímavænt skoðunarapp fyrir alla 4 slökkvi- og brunakerfaflokkana:
 *   🔥 Brunaviðvörunarkerfi (brunakerfi_customers + brunakerfi_skyrslur, 100% Vinnuhamur 273/274)
 *   💧 Úðakerfi / Vatnsúðakerfi (v_thjonusta_stada + vatnsudakerfi_vinnuform 539 + 546 verd)
 *   🚒 Stigleiðslukerfi (v_thjonusta_stada + stigleidsla_vinnuform 543 + 546 verd)
 *   🛡️ Slökkvikerfi (v_slokkvikerfi_yfirlit + slokkvikerfi_skodanir 386 data + kostnadur)
 *
 * Innifelur einnig handvirka skráningu á vinnutíma (klst + tímagjald), keyptum vörum /
 * varahlutum með handvirku vöruverði, vali úr verðlista og „📦 Efni úr innkaupum" (kostnadur),
 * vistað beint í reikningalínur skýrslunnar svo skrifstofan fái allt tilbúið í reikningagerð.
 * ========================================================================== */
(() => {
  if (window.__kerfisskodunApp553) return;
  window.__kerfisskodunApp553 = true;

  const VIEW_ID = 'view-kerfisskodun', NAV_KEY = 'kerfisskodun';
  const MONO = '"JetBrains Mono",ui-monospace,monospace';
  const SANS = '"IBM Plex Sans",system-ui,-apple-system,"Segoe UI",sans-serif';
  const ZOOM_KEY = 'sk_ks_zoom';
  const EMP_KEY = 'ks_employee';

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
    try { delete window.__HUB_VP; } catch (_) { window.__HUB_VP = ''; }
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

  /* Nákvæm líkön úr 273 / 539 / 543 / 386 */
  const BRUNA_BUN_LABELS = ['Stjórnstöð', 'Boðbúnaður', 'Reykskynjarar', 'Hitaskynjarar', 'Handboðar', 'Bjöllur / Sírenur', 'Rafhlöður'];
  const BRUNA_CHECK_LABELS = [
    'Spenna: 24V', 'Spenna: 230V', 'Staða rása í stöð', 'Staða bjöllurása/slaufu',
    'Brunaboð frá öllum rásum', 'Lampaprófun', 'Innri væla í stöð'
  ];
  const BRUNA_HLJOD_LABELS = [
    'Mesti hljóðst. 1M frá hljóðgjöfum', 'Mesti umhverfishávaði',
    'Hljóðst. bjöllu með umhverfishávaða', 'Minnsti hljóðst. bjöllu í húsi',
    'Hljóðst. í svefnherbergi'
  ];
  const BRUNA_FL_SELECT = ['Reykskynjarar', 'Hitaskynjarar', 'Handboðar', 'Bjöllur / Sírenur', 'Stjórnstöð', 'Boðbúnaður', 'Rafhlöður', 'Hljóðstyrksmælingar', 'Yfirlitsmynd', 'Annað'];
  const BRUNA_TEG_LIST = ['Vantar', 'Er ekki til staðar', 'Laus frá lofti', 'Of nálægt loftræstingu', 'Virkar ekki', 'Díóða virkar ekki', 'Skemmdur / óhreinn', 'Rangt staðsettur', 'Hulinn', 'Vantar á yfirlitsmynd', 'Hljóðstyrksmæling', 'Annað'];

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

  const MAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Maí', 'Jún', 'Júl', 'Ágú', 'Sep', 'Okt', 'Nóv', 'Des'];
  const SB = () => (window.DB && window.DB.sb) || null;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const idag = () => new Date().toISOString().slice(0, 10);
  const arNu = () => new Date().getFullYear();
  const manNu = () => new Date().getMonth() + 1;
  const fmtKt = kt => { const d = String(kt || '').replace(/\D/g, ''); return d.length === 10 ? d.slice(0, 6) + '-' + d.slice(6) : (kt || ''); };
  const parseNum = v => { const n = parseFloat(String(v ?? '').replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
  const fmtKr = n => Math.round(n || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' kr';

  const toast = m => {
    let t = document.getElementById('_ks-toast');
    if (!t) { t = document.createElement('div'); t.id = '_ks-toast'; t.style.cssText = 'position:fixed;left:50%;bottom:84px;transform:translateX(-50%);z-index:13000;padding:10px 18px;border-radius:99px;background:#0f172a;color:#fff;font:700 13px ' + SANS + ';box-shadow:0 8px 24px rgba(0,0,0,.45);pointer-events:none;transition:opacity .25s'; document.body.appendChild(t); }
    t.textContent = m; t.style.opacity = '1';
    clearTimeout(t._t); t._t = setTimeout(() => { t.style.opacity = '0'; }, 2400);
  };

  // 25.12.2026 (verk 6d43937e): „Brynjar" fór sem skoðunarmaður á skýrslur ALLRA sem höfðu ekki valið nafn. Innskráður starfsmaður
  // í FOLK fær nú sitt eigið nafn. Stjórnendur halda sjálfgefna nafninu (sett viljandi 14.12, 9ea8230b) og nafn sem var valið ræður alltaf.
  const FOLK = ['Brynjar', 'Hákon', 'Agnar', 'Bjarndís', 'Binni', 'Kiddi'];
  let _innskradur = '';
  (function saekjaInnskradan(tilraun) {
    const p = window.__hubNotandiP;
    if (!p || typeof p.then !== 'function') { if (tilraun < 40) setTimeout(saekjaInnskradan, 250, tilraun + 1); return; }
    p.then(st => {
      const u = (st && st.authed && st.user) || null;
      const fornafn = String((u && u.nafn) || '').trim().split(/\s+/)[0];
      if (!u || u.rola !== 'Starfsmaður' || !FOLK.includes(fornafn)) return;
      _innskradur = fornafn;
      const chip = document.getElementById('_ks-emp');
      if (chip) chip.textContent = '👤 ' + madur();
    }, () => {});
  })(0);
  function madur() {
    try {
      const saved = localStorage.getItem(EMP_KEY);
      if (saved && saved !== 'Elías') return saved;
    } catch (_) {}
    return _innskradur || 'Brynjar';
  }
  // 27.12.2026 (Agnar: „Brynjar alltaf default skoðunarmaður“): skýrsla brunaviðvörunarkerfis byrjar á Brynjari. Tæknimaður sem hefur VALIÐ
  // sitt nafn efst í appinu heldur því; skrifstofunöfnin (Agnar, Bjarndís) fara aldrei sjálfkrafa á skýrsluna.
  function madurBruna() {
    let v = ''; try { v = localStorage.getItem(EMP_KEY) || ''; } catch (_) {}
    return v && !['Elías', 'Agnar', 'Bjarndís'].includes(v) ? v : 'Brynjar';
  }
  function setMadur(n) { try { if (n) localStorage.setItem(EMP_KEY, n); else localStorage.removeItem(EMP_KEY); } catch (_) {} }
  function folkid() {
    const f = FOLK.slice();
    const cur = madur();
    if (cur && !f.includes(cur)) f.unshift(cur);
    return f;
  }
  function isCol(st, key) {
    return !!(st && st.collapsed && st.collapsed.has(key));
  }
  function secHdr(titleHtml, bg, rightHtml) {
    const isLight = bg === 'light';
    return '<div class="_ks-bhdr' + (isLight ? ' _light' : '') + '" data-sectog="1"' + (!isLight && bg ? ' style="background:' + bg + '"' : '') + '>' +
      '<span class="_ks-btitle">' + titleHtml + '</span>' +
      (rightHtml || '') +
      '<span class="_ks-chev" aria-hidden="true">▾</span>' +
    '</div>';
  }

  function getZoom() {
    try {
      const gamalt = localStorage.getItem(ZOOM_KEY) || '100';   // eldra val eins tækis, upphafsgildi
      const n = parseInt(window.Vidmot ? Vidmot.lesaTaeki('kerfisskodun.zoom', gamalt) : gamalt, 10);
      return Number.isFinite(n) ? Math.max(85, Math.min(150, n)) : 100;
    } catch (_) { return 100; }
  }
  function applyZoom(pct, valid) {
    const z = Math.max(85, Math.min(150, Math.round(pct / 5) * 5));
    if (valid && window.Vidmot) Vidmot.setjaTaeki('kerfisskodun.zoom', z);   // aðeins val notandans er vistað (472)
    if (document.body.classList.contains('ks-active') || LOCKED) {
      document.documentElement.style.zoom = z === 100 ? '' : String(z / 100);
    }
    document.querySelectorAll('._ks-zpct').forEach(el => { el.textContent = z + '%'; });
    document.querySelectorAll('._ks-zbtn[data-dz="-5"]').forEach(b => { b.disabled = z <= 85; });
    document.querySelectorAll('._ks-zbtn[data-dz="5"]').forEach(b => { b.disabled = z >= 150; });
    return z;
  }
  function zoomBarHtml(withFold) {
    const z = getZoom();
    return '<div class="_ks-zbar" aria-label="Skjáskali">' +
      '<span class="_ks-zlbl">🔍 Stærð</span>' +
      (withFold ? '<button type="button" class="_ks-zpct" id="_ks-foldall" style="margin-right:4px" title="Fella saman eða opna alla reiti">⊟ Fella allt</button>' : '') +
      '<button type="button" class="_ks-zbtn" data-dz="-5" aria-label="Minnka"' + (z <= 85 ? ' disabled' : '') + '>−</button>' +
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
        applyZoom(dz === 0 ? 100 : getZoom() + dz, true);
      });
    });
  }

  function injectCss() {
    if (document.getElementById('_ks-css')) return;
    const st = document.createElement('style'); st.id = '_ks-css';
    st.textContent = [
      'body.ks-active{overflow-x:hidden;background:#0b0e14}',
      'html body.ks-active > .topbar,html body.ks-active nav.view-nav,html body.ks-active .sidebar,html body.ks-active #bstal-banner,html body.ks-active #_simi-dock,html body.ks-active #_simi-dock *,html body.ks-active .simi-dock,html body.ks-active .sa494,html body.ks-active #pat-launch,html body.ks-active #cg-sk-trigger,html body.ks-active #_dst-btn,html body.ks-active #qr-fab,html body.ks-active #_slokk_langbtn,html body.ks-active #_mnav_btn,html body.ks-active #_mobnav_btn,html body.ks-active #_slokk_hamb,html body.ks-active .mobile-nav-toggle,html body.ks-active .mobile-nav-backdrop,html body.ks-active .mobile-nav-drawer,html body.ks-active #_mnav_drawer,html body.ks-active #_mnav_scrim,html body.ks-active #_mobnav_drawer,html body.ks-active #_ad-aibtn,html body.ks-active .ad-panel,html body.ks-active #bstal-restore,html body.ks-active:not(.appmode) #_app-hdr,html body.ks-active:not(.appmode) #_app-nav,html body.ks-active[data-app="kerfisskodun"] #_app-hdr,html body.ks-active[data-app="kerfisskodun"] #_app-nav{display:none!important;visibility:hidden!important;pointer-events:none!important}',
      'html body.ks-active #modal-floorplan{z-index:3000!important}',
      '#view-kerfisskodun{display:none;position:fixed;inset:0;z-index:1000;width:100%;box-sizing:border-box;overflow-y:auto;-webkit-overflow-scrolling:touch;touch-action:pan-x pan-y;background:#0b0e14;color:#0f172a;font-family:' + SANS + ';padding-bottom:82px}',
      'body.appmode:not([data-app="kerfisskodun"]) #view-kerfisskodun{top:50px!important}',
      'body.appmode:not(.appmode-nonav):not([data-app="kerfisskodun"]) #view-kerfisskodun{bottom:74px!important}',
      'body.appmode:not([data-app="kerfisskodun"]) ._ks-sheet{top:50px!important}',
      'body.appmode:not(.appmode-nonav):not([data-app="kerfisskodun"]) ._ks-sheet{bottom:74px!important}',
      'body.appmode:not(.appmode-nonav):not([data-app="kerfisskodun"]) ._ks-dock{bottom:74px!important}',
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
      '._ks-sheet{position:fixed;inset:0;z-index:1100;background:#eef2f7;overflow-y:auto;touch-action:pan-x pan-y;padding-bottom:96px;font-family:' + SANS + '}',
      '._ks-eign{background:radial-gradient(90% 80% at 12% 0%,rgba(148,163,184,.14) 0%,transparent 60%),linear-gradient(180deg,#121621 0%,#0b0e15 100%);border:1px solid rgba(255,255,255,.12);border-radius:13px;padding:0;overflow:hidden;color:#eef1f4;display:flex;flex-direction:column}',
      '._ks-eign > ._ks-bbody{padding:2px 10px 10px;display:flex;flex-direction:column;gap:8px}',
      '._ks-eign-mynd{position:relative;border-radius:10px;overflow:hidden;height:146px;background:#080a0f;border:1px solid rgba(255,255,255,.12);cursor:pointer}',
      '._ks-eign-mynd img{width:100%;height:100%;object-fit:cover;display:block}',
      '._ks-eign-badge{position:absolute;top:8px;left:8px;padding:3px 8px;border-radius:6px;background:rgba(10,13,20,.8);border:1px solid rgba(255,255,255,.18);font:700 10px ' + MONO + ';color:#f8fafc}',
      '._ks-eign-ja{position:absolute;bottom:8px;right:8px;padding:4px 9px;border-radius:7px;background:rgba(15,23,42,.85);border:1px solid rgba(255,255,255,.22);color:#fff;font:700 11px ' + SANS + ';text-decoration:none}',
      '._ks-eign-chips{display:flex;flex-wrap:wrap;gap:5px}',
      '._ks-eign-chip{padding:3px 8px;border-radius:6px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.1);font:500 11px ' + SANS + ';color:#cbd5e1}',
      '._ks-eign-chip b{color:#fff}',
      '._ks-eign-acts{display:flex;gap:7px}',
      '._ks-eign-btn{flex:1;height:38px;border-radius:9px;border:1px solid rgba(255,255,255,.18);background:linear-gradient(180deg,#232938,#141822);color:#f8fafc;font:700 12.5px ' + SANS + ';cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px;text-decoration:none}',
      '._ks-docs summary,._ks-det summary{list-style:none;display:flex;align-items:center;justify-content:space-between;padding:11px 12px;cursor:pointer;font:700 12px ' + SANS + ';color:#1e293b}',
      '._ks-docs summary::-webkit-details-marker,._ks-det summary::-webkit-details-marker{display:none}',
      '._ks-doc-list{border-top:1px solid #e2e8f0;display:flex;flex-direction:column}',
      '._ks-doc-row{display:flex;align-items:center;gap:9px;padding:9px 12px;border:0;border-bottom:1px solid #f1f5f9;background:#fff;text-align:left;cursor:pointer;font-family:' + SANS + '}',
      '._ks-doc-row:last-child{border-bottom:0}',
      '._ks-doc-row:disabled{opacity:.5;cursor:default}',
      '._ks-sbody{max-width:720px;margin:0 auto;padding:10px 12px;display:flex;flex-direction:column;gap:10px;overflow-x:hidden;box-sizing:border-box}',
      '._ks-sbody>*{min-width:0;max-width:100%}',
      '._ks-box{background:#fff;border-radius:12px;border:1px solid rgba(15,23,42,.16);box-shadow:0 4px 12px -6px rgba(15,23,42,.2);overflow:hidden}',
      '._ks-bhdr{display:flex;align-items:center;gap:7px;padding:9px 11px;color:#fff;font:700 12.5px ' + SANS + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.2);cursor:pointer;user-select:none;-webkit-tap-highlight-color:transparent}',
      '._ks-bhdr._light{background:linear-gradient(180deg,#ffffff,#f1f5f9);color:#1e293b;box-shadow:none;border-bottom:1px solid #e2e8f0;font-size:12px}',
      '._ks-btitle{flex:1;min-width:0;display:flex;align-items:center;gap:6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '._ks-bhdr button{margin-left:0;flex:none;border:1px solid rgba(110,231,183,.5);background:linear-gradient(145deg,#041f10,#15753e);color:#fff;border-radius:7px;padding:4px 9px;font:700 11px ' + SANS + ';cursor:pointer}',
      '._ks-bhdr._light button{border-color:#cbd5e1;background:linear-gradient(180deg,#fff,#f1f5f9);color:#0f172a}',
      '._ks-chev{width:24px;height:24px;border-radius:6px;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.24);color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:13px;line-height:1;flex:none;transition:transform .16s ease}',
      '._ks-bhdr._light ._ks-chev{background:#e2e8f0;border-color:#cbd5e1;color:#334155}',
      '[data-sec]._collapsed > ._ks-bbody{display:none!important}',
      '[data-sec]._collapsed > ._ks-bhdr ._ks-chev{transform:rotate(-90deg)}',
      '[data-sec]._collapsed > ._ks-bhdr._light{border-bottom-color:transparent}',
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
      '._ks-ta{width:100%;box-sizing:border-box;min-height:62px;padding:9px 10px;border-radius:9px;border:1px solid #cbd5e1;font:500 13.5px ' + SANS + ';color:#0f172a;resize:vertical}',
      '._ks-step{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:8px;padding:8px 11px;border-top:1px solid #e2e8f0}',
      '._ks-substep{grid-column:1 / -1;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;padding:6px 8px;border-radius:8px;background:#f8fafc;border:1px solid #e2e8f0}',
      '._ks-cnt{display:inline-flex;align-items:center;border:1px solid #cbd5e1;border-radius:8px;overflow:hidden;background:#fff}',
      '._ks-cnt button{width:34px;height:34px;border:0;background:#f1f5f9;font:800 17px ' + SANS + ';color:#0f172a;cursor:pointer}',
      '._ks-cnt b{min-width:32px;text-align:center;font:700 13.5px ' + MONO + ';color:#0f172a}',
      '._ks-dock{position:fixed;left:0;right:0;bottom:0;z-index:1150;display:flex;gap:8px;padding:10px 12px calc(10px + env(safe-area-inset-bottom,0px));background:rgba(11,14,20,.94);backdrop-filter:blur(10px);border-top:1px solid rgba(255,255,255,.12)}',
      '._ks-dock button{flex:1;height:46px;border-radius:11px;border:1px solid rgba(255,255,255,.18);font:700 14px ' + SANS + ';cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px}',
      '._ks-dock ._save{background:linear-gradient(180deg,#f8fafc,#e2e8f0);color:#0f172a}',
      '._ks-dock ._vinn{background:linear-gradient(145deg,#35060b,#7b101b 55%,#4a0910);color:#fff;border-color:rgba(248,113,113,.45)}',
      '._ks-dock ._vinn.is-on{background:linear-gradient(145deg,#041f10,#15753e);border-color:#4ade80}',
      '._ks-field{width:100%;box-sizing:border-box;height:36px;padding:0 9px;border-radius:8px;border:1px solid #cbd5e1;font:500 13px ' + SANS + ';color:#0f172a;background:#fff}',
      '._ks-lbl{font:700 9.5px ' + MONO + ';letter-spacing:.08em;text-transform:uppercase;color:#64748b;margin-bottom:3px}',
      '._ks-bline{display:grid;grid-template-columns:24px minmax(0,1fr) 48px 74px;gap:5px;align-items:center;padding:7px 8px;border-top:1px solid #e2e8f0}',
      '._ks-bdel{width:25px;height:25px;padding:0;border-radius:7px;border:1px solid #fecaca;background:#fef2f2;color:#b91c1c;font:800 12px ' + SANS + ';cursor:pointer;display:inline-flex;align-items:center;justify-content:center}',
      '._ks-pillbtn{height:34px;padding:0 10px;border-radius:8px;border:1px solid #cbd5e1;background:linear-gradient(180deg,#fff,#f1f5f9);color:#0f172a;font:700 12px ' + SANS + ';cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:5px;white-space:nowrap}',
      // 16.12.2026 (verkefni 4dec1802): snertifletir ≥ 44 px og læsilegt megintexti á snertiskjá; músarsýnin óbreytt.
      '@media (pointer:coarse){',
      '._ks-icbtn{height:44px;min-width:44px}',
      '._ks-zbtn,._ks-zpct{height:44px} ._ks-zbtn{width:44px;font-size:18px} ._ks-zpct{min-width:52px;font-size:12px} ._ks-zbar{padding-top:2px;padding-bottom:2px;gap:6px} ._ks-zlbl{font-size:11px}',
      '._ks-ktab{min-height:46px;font-size:12px}',
      '._ks-search{height:46px} ._ks-search input{height:44px;font-size:16px}',
      '._ks-seg button{height:44px;font-size:12.5px}',
      '._ks-cact a,._ks-cact button{height:46px;font-size:13px}',
      '._ks-cname{font-size:16px} ._ks-cmeta{font-size:13px} ._ks-cb-pill,._ks-ktag{font-size:11px}',
      '._ks-eign-btn{height:44px}',
      '._ks-eign-ja{min-height:44px;display:inline-flex;align-items:center}',
      '._ks-field{height:44px;font-size:16px}',
      '._ks-sheet .dd-date-text,._ks-sheet .dd-date-btn{height:44px!important;min-height:44px!important}',
      '._ks-sheet .dd-date-btn{min-width:44px}',
      '._ks-bhdr{min-height:44px} ._ks-bhdr button{min-height:44px;padding:0 11px}',
      '._ks-b{height:44px;min-width:46px}',
      '._ks-chkrow .lbl{font-size:14.5px} ._ks-chkrow .lbl small{font-size:11.5px} ._ks-lbl{font-size:11px}',
      '._ks-cnt button{width:44px;height:44px}',
      '._ks-note{height:36px;font-size:14px}',
      '._ks-bdel{position:relative} ._ks-bdel::after{content:"";position:absolute;inset:-9px}',
      '}',
      '._ks-lokid{color:#fff;font-weight:800} ._ks-lokid:not(:empty)::after{content:" · "}',
    ].join('\n');
    (document.head || document.documentElement).appendChild(st);
  }

  let _asCache = {}, _asLesid = false;
  function asPath(key) {
    const p = (window.AppSettings && AppSettings.path) ? AppSettings.path(key) : null;
    if (p && typeof p === 'object' && Object.keys(p).length) return p;
    return (_asCache && _asCache[key] && typeof _asCache[key] === 'object') ? _asCache[key] : {};
  }
  // Vinnuform félagsins (úðakerfi, stigleiðsla). Hafi stillingarnar aldrei náðst af þjóninum og ekkert eintak er til hér er það
  // villa, ekki „engin skoðun til" (24.12.2026): autt blað sem er vistað skrifar yfir það sem fyrir er.
  function vinnuformAf(key, fid) {
    const f = asPath(key)[String(fid)] || (_asCache[key] || {})[String(fid)] || null;
    if (!f && !_asLesid && !(window.AppSettings && AppSettings.serverRead && AppSettings.serverRead())) throw new Error('ekkert samband við þjóninn');
    return f;
  }
  const _grunnur = {};   // kort|fid → það sem þjónninn á meðan síðasta vistun er óstaðfest
  const I_BID = '⚠ Ekki komið á þjóninn enn. Geymt og reynt aftur sjálfkrafa, ekki loka appinu';
  const erHlutur = x => !!x && typeof x === 'object' && !Array.isArray(x);
  // Aðeins reitirnir sem breyttust frá því sem var lesið. Vistunin sameinar, svo hitt stendur eins og það er á þjóninum núna.
  function adeinsBreytt(nytt, gamalt) {
    const ut = {};
    Object.keys(nytt).forEach(k => {
      const a = nytt[k], b = (gamalt || {})[k];
      if (JSON.stringify(a) !== JSON.stringify(b)) ut[k] = (erHlutur(a) && erHlutur(b)) ? adeinsBreytt(a, b) : a;
    });
    return ut;
  }
  // Er eitthvað skráð á blaðið, eða er það eins og það var stofnað? (haus og sjálfgefin gildi teljast ekki með)
  const SJALFGEFID = new Set(['meta', 'customer', 'cNew', 'label', 'key', 'custom', 'gerd', 'pct', 'ending', 'dags', 'madur']);
  const hefurEfni = v => (v && typeof v === 'object') ? Object.keys(v).some(k => !SJALFGEFID.has(k) && hefurEfni(v[k])) : !!v;
  /* ÁRAMÓT (30.12.2026): skoðun sem byrjar í desember og klárast í janúar er EIN skoðun (sama regla og hökin í 593). Áður spurði blaðið
   * aðeins um líðandi ár, svo drögin úr desember hurfu 1. janúar og autt blað kom í staðinn. Ólokin drög fyrra árs, hreyfð innan 90 daga,
   * opnast áfram séu engin komin á nýja árið, og vistast á SÍNU ári. */
  const UNGT = 90 * 864e5;
  const ungDrog = (r) => !!r && r.status !== 'final' && Date.now() - (Date.parse(r.updated_at) || 0) < UNGT;
  function fyrraTimabil(skodanir, ar) {
    const L = Object.keys(skodanir || {}); if (L.some(k => k.startsWith(String(ar)))) return null;
    return L.filter(k => { const s = skodanir[k]; return k.startsWith(String(ar - 1)) && s && !s.doc_id && !s.pdf && Date.now() - (Date.parse(s.vistad) || 0) < UNGT; })
      .sort((a, b) => Date.parse(skodanir[b].vistad) - Date.parse(skodanir[a].vistad))[0] || null;
  }
  function vinnuformPatch(st) {
    const p = adeinsBreytt(st.vf, st.fyrir), til = (st.fyrir && st.fyrir.skodanir) || {};
    // tímabil sem var aðeins flett í gegnum fer ekki upp sem skoðun
    Object.keys(p.skodanir || {}).forEach(k => { if (k !== st.k && !til[k] && !hefurEfni(p.skodanir[k])) delete p.skodanir[k]; });
    return p;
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
    // 24.12.2026: fyrirtækin voru sótt í EINU kalli og PostgREST skar í 1000 af 1.462 án villu. Fyrirtæki sem lenti utan við
    // datt þegjandi af listanum: 13 af 42 brunakerfum sáust ekki í appinu. fetchAll flettir og kastar villu, sem show() sýnir.
    const [fyrirtaeki, asRes, thjRes, slokkRes] = await Promise.all([
      DB.fetchAll((fra, til) => sb.from('fyrirtaeki').select('id,nafn,kennitala,heimilisfang,postnumer,simi,farsimi,netfang,tengilidur,er_i_thjonustu,customer_base_id').is('deleted_at', null).order('id').range(fra, til)),
      sb.from('app_settings').select('settings').eq('id', 1).maybeSingle(),
      sb.from('v_thjonusta_stada').select('*').in('kerfi', ['vatnsudakerfi', 'stigleidsla', 'brunavidvorunarkerfi']),
      sb.from('v_slokkvikerfi_yfirlit').select('*')
    ]);
    if (asRes && asRes.data && asRes.data.settings && typeof asRes.data.settings === 'object') {
      _asCache = asRes.data.settings; _asLesid = true;
    }
    const cos = new Map((fyrirtaeki || []).map(c => [Number(c.id), c]));
    const bkMap = asPath('brunakerfi_customers');
    const cy = arNu();
    const items = [];

    // Lokin brunakerfisskýrsla sést í stöðusýninni; last_inspected á kortinu er oft eldra eða autt (30.12.2026: 4 af 4 merktum félögum)
    const bkLokid = new Map((thjRes.data || []).filter(r => r.kerfi === 'brunavidvorunarkerfi').map(r => [Number(r.fyrirtaeki_id), Math.max(Number(r.skyrsla_ar) || 0, Number(String(r.sidasta_skodun || '').slice(0, 4)) || 0)]));
    Object.keys(bkMap || {}).forEach(fidStr => {
      const fid = Number(fidStr), v = bkMap[fidStr];
      if (!v) return;
      const co = cos.get(fid); if (!co) return;
      const obj = typeof v === 'object' ? v : {};
      const last = obj.last_inspected ? Number(String(obj.last_inspected).slice(0, 4)) : 0;
      items.push({
        uid: 'bruna:' + fid, kerfi: 'bruna', fid, co,
        manudur: Number(obj.inspect_month) || null,
        vinnsla: window.Ar && Ar.iVinnslu ? Ar.iVinnslu(obj.in_progress_year, Math.max(last, bkLokid.get(fid) || 0)) : Number(obj.in_progress_year) === cy,
        buid: last >= cy,
        sidast: obj.last_inspected || '',
        sub: (obj.unit_count ? obj.unit_count + ' skynj./einingar' : 'Brunaviðvörunarkerfi'),
        raw: obj
      });
    });

    (thjRes.data || []).forEach(r => {
      if (!r.i_thjonustu || r.kerfi === 'brunavidvorunarkerfi') return;   // brunakerfin koma úr áskriftarkortinu hér að ofan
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
        // 28.12.2026: skoðun sem er ekki fyrr en á næsta ári (naesta_skodun) er hvorki „þessi mánuður" né „á eftir"
        naestaAr: !r.sidasta_skodun && Number(String(r.naesta_skodun || '').slice(0, 4)) > cy ? Number(String(r.naesta_skodun).slice(0, 4)) : 0,
        vinnsla: Number(vf.in_progress_year) === cy || (Number(vf.in_progress_year) === cy - 1 && !!fyrraTimabil(vf.skodanir, cy)),
        buid: lastYr >= cy || Number(r.skyrsla_ar) >= cy,
        sidast: r.sidasta_skodun || '',
        sub: r.athugasemd || (kid === 'uda' ? 'Vatnsúðakerfi' : 'Stigleiðsla'),
        raw: r
      });
    });

    (slokkRes.data || []).forEach(r => {
      const fid = Number(r.fyrirtaeki_id);
      const co = cos.get(fid) || { id: fid, nafn: r.nafn || '—', kennitala: r.kennitala || '', heimilisfang: r.heimilisfang || '', postnumer: r.postnumer || '' };
      items.push({
        uid: 'slokk:' + r.kerfi_id, kerfi: 'slokk', kerfi_id: r.kerfi_id, fid, co,
        manudur: Number(r.skodunarmanudur) || null,
        vinnsla: r.skodun_status === 'draft' && !!r.skodad_at,
        buid: r.skodun_status === 'final',   // tvær umferðir á ári: skýrsla ársins ein segir ekki að þeirri sem er eftir sé lokið
        sidast: r.sidast_okkar || '',
        sub: [r.heiti, r.tegund, Number(r.umferd) > 1 ? r.umferd + '. skoðun ' + cy : ''].filter(Boolean).join(' · ') || 'Slökkvikerfi',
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
      if (_seg === 'month' && (it.manudur !== mNu || it.naestaAr)) return false;
      if (_seg === 'overdue' && (it.buid || !it.manudur || it.naestaAr || it.manudur >= mNu)) return false;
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
      const stTxt = it.buid ? '✓ Búið í ár' : it.vinnsla ? '🔧 Í vinnslu' : (it.naestaAr && it.manudur ? MAN[it.manudur - 1] + ' ' + it.naestaAr : it.manudur === mNu ? '● Þessi mánuður' : (it.manudur ? MAN[it.manudur - 1] : 'Ótímabundið'));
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

  /* ── VERÐLISTAR & INNKAUP FYRIR HANDVIRKA REIKNINGSHLUTA ────────────────── */
  function pricelistFor(kerfi) {
    try {
      if (kerfi === 'bruna') {
        if (window.BrunakerfiSkyrsla && typeof BrunakerfiSkyrsla.priceItems === 'function') {
          return BrunakerfiSkyrsla.priceItems().map(x => ({ name: x.name, price: Number(x.price) || 0, teg: x.teg || 'vara' }));
        }
        const saved = asPath('brunakerfi_verdlisti');
        if (saved && Array.isArray(saved.items)) return saved.items.map(x => ({ name: x.name, price: Number(x.price) || 0 }));
      } else if (kerfi === 'uda' || kerfi === 'stigl') {
        const listi = kerfi === 'uda' ? 'sprinkler' : 'stigleidsla';
        const L = (window.Verdlistar && Verdlistar.get && Verdlistar.get(listi)) || null;
        const lidir = (L && Array.isArray(L.lidir)) ? L.lidir : ((window.Verdlistar && Verdlistar.lidir && Verdlistar.lidir(listi)) || []);
        return lidir.map(x => ({ id: x.id || '', name: x.nafn || x.name || '', price: Number(x.verd_an_vsk ?? x.verd ?? x.price) || 0, ein: x.eining || x.ein || '' }));
      }
    } catch (_) {}
    return [];
  }

  function defaultHourlyRate(kerfi) {
    const pl = pricelistFor(kerfi);
    const hit = pl.find(x => /vinna|tímavinna|timavinna/i.test(x.name || '') && x.price > 0);
    return hit ? String(Math.round(hit.price)) : '13200';
  }

  // Lesa samræmt { vinnaKlst, vinnaVerd, vinnaSkiring, vorur: [{name,qty,price,afsl,ein}], texti } úr hverju kerfi
  function extractBillModel(kerfi, state) {
    const defRate = defaultHourlyRate(kerfi);
    if (kerfi === 'bruna') {
      const v = (state.d.verd = state.d.verd || { linur: [] });
      v.linur = Array.isArray(v.linur) ? v.linur : [];
      const vinnaLine = v.linur.find(l => l && !l.sjalfLink && !l.sjalfNytt && (l.teg === 'vinna' || /^\s*(vinna|tímavinna)/i.test(l.name || '')));
      const vorur = v.linur.filter(l => {
        if (!l || l.sjalfLink || l.sjalfNytt || l === vinnaLine) return false;
        if (l.teg === 'vara') return true;
        if (!l.teg && !/^\s*(\+|sko[ðd]un|akstur|vinna|samantekt|yfirfer|pr[óo]fun|uppsetning|eftirlit|þjónust|skýrslu)/i.test(l.name || '')) return true;
        return !!l._ksManual;
      }).map(l => ({ name: l.name || '', qty: String(l.qty ?? '1'), price: String(l.price ?? ''), afsl: String(l.afsl ?? '') }));
      return {
        vinnaKlst: vinnaLine ? String(vinnaLine.qty ?? '') : '',
        vinnaVerd: (vinnaLine && vinnaLine.price) ? String(vinnaLine.price) : defRate,
        vinnaSkiring: (vinnaLine && !/^vinna(\s+pr\.\s*klst\.?)?$/i.test((vinnaLine.name || '').trim())) ? vinnaLine.name : '',
        vorur,
        texti: v.texti || ''
      };
    }
    if (kerfi === 'slokk') {
      const k = (state.kost = state.kost || { glosur: '', vegna: '', skodun: { magn: '1', verd: '', afsl: '' }, vinna: { magn: '', verd: '', afsl: '' }, annad: [], skyrsla: { verd: '' }, akstur: { magn: '1', verd: '' }, afslattur: '' });
      k.vinna = k.vinna || { magn: '', verd: '', afsl: '' };
      k.annad = Array.isArray(k.annad) ? k.annad : [];
      return {
        vinnaKlst: String(k.vinna.magn || ''),
        vinnaVerd: String(k.vinna.verd || defRate),
        vinnaSkiring: '',
        vorur: k.annad.filter(a => a && (a.heiti || a.verd)).map(a => ({ name: a.heiti || '', qty: String(a.magn || '1'), price: String(a.verd || ''), afsl: String(a.afsl || '') })),
        texti: k.vegna || ''
      };
    }
    // uda & stigl (546 Verd)
    const sk = state.vf.skodanir[state.k];
    const v = (sk.verd = sk.verd || { linur: [], sleppt: [] });
    v.linur = Array.isArray(v.linur) ? v.linur : [];
    const vinnaLine = v.linur.find(l => l && !l.lid && (/^(tímavinna|vinna)\b/i.test(l.name || '') || l.ein === 'klst'));
    const vorur = v.linur.filter(l => l && !l.lid && l !== vinnaLine).map(l => ({
      name: l.name || '', qty: String(l.qty ?? '1'), price: String(l.price ?? ''), afsl: String(l.afsl ?? ''), ein: l.ein || 'stk'
    }));
    let skiring = '';
    if (vinnaLine && vinnaLine.name) {
      const m = /^(?:Tímavinna(?:\s+tæknimanns)?|Vinna)\s*[—\-:]\s*(.+)$/i.exec(vinnaLine.name.trim());
      if (m) skiring = m[1];
    }
    return {
      vinnaKlst: vinnaLine ? String(vinnaLine.qty ?? '') : '',
      vinnaVerd: (vinnaLine && vinnaLine.price) ? String(vinnaLine.price) : defRate,
      vinnaSkiring: skiring,
      vorur,
      texti: v.texti || ''
    };
  }

  // Skrifa billModel aftur inn í native gagnagrind hvers kerfis án þess að skemma sjálfvirkar skoðunarlínur
  function commitBillModel(kerfi, co, state, bill) {
    const klstNum = parseNum(bill.vinnaKlst);
    const cleanVorur = (bill.vorur || []).filter(r => String(r.name || '').trim() || parseNum(r.price) > 0);
    if (kerfi === 'bruna') {
      const v = (state.d.verd = state.d.verd || { linur: [] });
      const old = Array.isArray(v.linur) ? v.linur : [];
      const kept = old.filter(l => {
        if (!l) return false;
        if (l.sjalfLink || l.sjalfNytt) return true;
        if (l.teg === 'vinna' || /^\s*(vinna|tímavinna)/i.test(l.name || '')) return false;
        if (l.teg === 'vara' || l._ksManual) return false;
        if (!l.teg && !/^\s*(\+|sko[ðd]un|akstur|vinna|samantekt|yfirfer|pr[óo]fun|uppsetning|eftirlit|þjónust|skýrslu)/i.test(l.name || '')) return false;
        return true;
      });
      const addVorur = cleanVorur.map(r => ({
        name: String(r.name || 'Vara / efni').trim(),
        qty: String(r.qty || '1').trim() || '1',
        price: String(r.price || '').replace(/\./g, '').trim(),
        afsl: String(r.afsl || '').trim(),
        teg: 'vara'
      }));
      const addVinna = klstNum > 0 ? [{
        name: bill.vinnaSkiring.trim() ? ('Vinna — ' + bill.vinnaSkiring.trim()) : 'Vinna pr. klst.',
        qty: String(bill.vinnaKlst).trim(),
        price: String(bill.vinnaVerd || defaultHourlyRate('bruna')).replace(/\./g, '').trim(),
        afsl: '',
        teg: 'vinna'
      }] : [];
      v.linur = kept.concat(addVorur, addVinna);
      v.texti = bill.texti || '';
      try {
        if (window.BrunakerfiSkyrsla && typeof BrunakerfiSkyrsla.samraemaNytt === 'function') {
          BrunakerfiSkyrsla.samraemaNytt(co, { data: state.d }, true);
        }
        if (window.BrunakerfiSkyrsla && typeof BrunakerfiSkyrsla.radaLinum === 'function') {
          BrunakerfiSkyrsla.radaLinum(v.linur);
        }
      } catch (_) {}
      return;
    }
    if (kerfi === 'slokk') {
      const k = (state.kost = state.kost || {});
      k.skodun = k.skodun || { magn: '1', verd: '', afsl: '' };
      k.skyrsla = k.skyrsla || { verd: '' };
      k.akstur = k.akstur || { magn: '1', verd: '' };
      k.vinna = {
        magn: klstNum > 0 ? String(bill.vinnaKlst).trim() : '',
        verd: klstNum > 0 ? String(bill.vinnaVerd || '').replace(/\./g, '').trim() : (k.vinna && k.vinna.verd) || '',
        afsl: (k.vinna && k.vinna.afsl) || ''
      };
      k.annad = cleanVorur.map(r => ({
        heiti: String(r.name || 'Vara / efni').trim(),
        magn: String(r.qty || '1').trim() || '1',
        verd: String(r.price || '').replace(/\./g, '').trim(),
        afsl: String(r.afsl || '').trim()
      }));
      k.vegna = bill.texti || '';
      return;
    }
    // uda & stigl (546 Verd: aðeins { lid, name, qty, price, afsl, ein, sjalfMagn })
    const sk = state.vf.skodanir[state.k];
    const v = (sk.verd = sk.verd || { linur: [], sleppt: [] });
    const autoLines = (Array.isArray(v.linur) ? v.linur : []).filter(l => l && Boolean(l.lid));
    const addVorur = cleanVorur.map(r => ({
      lid: '',
      name: String(r.name || 'Vara / efni').trim(),
      qty: String(r.qty || '1').trim() || '1',
      price: String(r.price || '').replace(/\./g, '').trim(),
      afsl: String(r.afsl || '').trim(),
      ein: r.ein || 'stk',
      sjalfMagn: null
    }));
    const addVinna = klstNum > 0 ? [{
      lid: '',
      name: bill.vinnaSkiring.trim() ? ('Tímavinna — ' + bill.vinnaSkiring.trim()) : 'Tímavinna tæknimanns',
      qty: String(bill.vinnaKlst).trim(),
      price: String(bill.vinnaVerd || defaultHourlyRate(kerfi)).replace(/\./g, '').trim(),
      afsl: '',
      ein: 'klst',
      sjalfMagn: null
    }] : [];
    v.linur = autoLines.concat(addVorur, addVinna);
    v.texti = bill.texti || null;
    v.u = new Date().toISOString();
  }

  // Gluggi fyrir „📦 Efni úr innkaupum" (les kostnadur töfluna eins og Vinnuhamur 273)
  async function openInnkaupPicker(fid, onPick) {
    const sb = SB(); if (!sb) return;
    const modal = document.createElement('div');
    modal.style.cssText = 'position:fixed;inset:0;z-index:2200;background:rgba(8,10,15,.76);display:flex;align-items:flex-end;justify-content:center';
    modal.innerHTML = '<div style="width:100%;max-width:560px;max-height:82vh;background:#fff;border-radius:16px 16px 0 0;display:flex;flex-direction:column;overflow:hidden">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;padding:12px 15px;background:#11141c;color:#fff">' +
        '<b style="font:700 14px ' + SANS + '">📦 Efni úr innkaupum (síðustu 120 dagar)</b>' +
        '<button type="button" id="_ks-ik-x" style="border:0;background:transparent;color:#cbd5e1;font-size:20px;cursor:pointer">✕</button>' +
      '</div>' +
      '<div id="_ks-ik-list" style="overflow-y:auto;padding:10px 12px;display:flex;flex-direction:column;gap:7px"><div style="padding:18px;text-align:center;color:#64748b">Sæki innkaupareikninga…</div></div>' +
    '</div>';
    document.body.appendChild(modal);
    modal.querySelector('#_ks-ik-x').addEventListener('click', () => modal.remove());
    modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });

    const listEl = modal.querySelector('#_ks-ik-list');
    try {
      const iso120 = new Date(Date.now() - 120 * 86400000).toISOString().slice(0, 10);
      const { data, error } = await sb.from('kostnadur')
        .select('id,mottekid_at,seljandi,reikningsnr,samantekt,linur,fyrirtaeki_id')
        .or('fyrirtaeki_id.eq.' + fid + ',and(fyrirtaeki_id.is.null,mottekid_at.gte.' + iso120 + ')')
        .order('mottekid_at', { ascending: false }).limit(35);
      if (error) throw error;
      const items = [];
      (data || []).forEach(k => {
        let linur = k.linur;
        if (typeof linur === 'string') { try { linur = JSON.parse(linur); } catch (_) { linur = []; } }
        if (!Array.isArray(linur)) linur = [];
        const dags = String(k.mottekid_at || '').slice(0, 10);
        linur.forEach(l => {
          const lys = String((l && l.lysing) || '').trim();
          if (!lys || /færslugjald/i.test(lys)) return;
          const magn = parseNum(l.magn) || 1;
          const verd = Math.round(parseNum(l.einingarverd) || parseNum(l.upphaed) || 0);
          items.push({ seljandi: k.seljandi || 'Birgir', dags, name: lys, qty: String(magn), price: verd ? String(verd) : '', propios: Number(k.fyrirtaeki_id) === Number(fid) });
        });
      });
      if (!items.length) {
        listEl.innerHTML = '<div style="padding:18px;text-align:center;color:#64748b;font:500 13px ' + SANS + '">Engar innkaupalínur fundust síðustu 120 daga. Notaðu „＋ Handvirk vara“ til að skrá vöru og verð beint.</div>';
        return;
      }
      listEl.innerHTML = items.map((it, idx) =>
        '<button type="button" data-ik="' + idx + '" style="display:flex;align-items:center;gap:10px;padding:10px 11px;border-radius:10px;border:1px solid ' + (it.propios ? '#86efac' : '#e2e8f0') + ';background:' + (it.propios ? '#f0fdf4' : '#f8fafc') + ';text-align:left;cursor:pointer">' +
          '<div style="flex:1;min-width:0">' +
            '<div style="font:700 13px ' + SANS + ';color:#0f172a">' + esc(it.name) + '</div>' +
            '<div style="font:500 11px ' + MONO + ';color:#64748b">' + esc(it.seljandi) + (it.dags ? ' · ' + esc(it.dags) : '') + ' · magn ' + esc(it.qty) + '</div>' +
          '</div>' +
          '<div style="font:700 12.5px ' + MONO + ';color:#15803d;white-space:nowrap">' + (it.price ? fmtKr(parseNum(it.price)) : '—') + ' ＋</div>' +
        '</button>'
      ).join('');
      listEl.querySelectorAll('[data-ik]').forEach(b => b.addEventListener('click', () => {
        const picked = items[+b.dataset.ik];
        if (picked) onPick({ name: picked.name, qty: picked.qty, price: picked.price, afsl: '' });
        modal.remove();
      }));
    } catch (e) {
      listEl.innerHTML = '<div style="padding:16px;color:#b91c1c">⚠ Villa: ' + esc((e && e.message) || e) + '</div>';
    }
  }

  function syncAutoBillLines(kerfi, co, state, forceReset) {
    if (state.bill) commitBillModel(kerfi, co, state, state.bill);
    try {
      if (kerfi === 'bruna' && window.BrunakerfiSkyrsla) {
        const v = (state.d.verd = state.d.verd || { linur: [] });
        const hasAuto = Array.isArray(v.linur) && v.linur.some(l => l && (l.sjalfLink || /akstur|samantekt|skýrslu/i.test(l.name || '')));
        if (forceReset || !hasAuto) {
          if (typeof BrunakerfiSkyrsla.endurreikna === 'function') BrunakerfiSkyrsla.endurreikna(co, { data: state.d });
          if (state.bill) commitBillModel(kerfi, co, state, state.bill);
        } else if (typeof BrunakerfiSkyrsla.samraemaNytt === 'function') {
          BrunakerfiSkyrsla.samraemaNytt(co, { data: state.d }, true);
          if (typeof BrunakerfiSkyrsla.radaLinum === 'function') BrunakerfiSkyrsla.radaLinum(state.d.verd.linur);
        }
      } else if ((kerfi === 'uda' || kerfi === 'stigl') && window.SkyrslaReikningur && typeof SkyrslaReikningur.samraema === 'function') {
        const sk = state.vf.skodanir[state.k];
        const v = (sk.verd = sk.verd || { linur: [], sleppt: [] });
        if (forceReset) { v.linur = (v.linur || []).filter(l => l && !l.lid); v.sleppt = []; }
        const listi = kerfi === 'uda' ? 'sprinkler' : 'stigleidsla';
        const L = (window.Verdlistar && Verdlistar.get && Verdlistar.get(listi)) || {};
        let sjalf = [];
        if (kerfi === 'uda') {
          const t = Number(state.vf.tidni) || 4;
          if (t === 1) sjalf.push({ lid: 'sp-a', qty: 1, nafn: 'Ársskoðun vatnsúðakerfis' });
          else if (t === 2) sjalf.push({ lid: 'sp-h', qty: 1, nafn: 'Hálfsársskoðun vatnsúðakerfis' });
          else if (t === 4) sjalf.push({ lid: 'sp-q', qty: 1, nafn: 'Ársfjórðungsskoðun vatnsúðakerfis' });
          sjalf.push({ lid: 'sp-akstur', qty: 1, nafn: 'Akstur', adeinsMedVerdi: true });
          sjalf.push({ lid: 'sp-skyrsla', qty: 1, nafn: 'Skýrslugerð', adeinsMedVerdi: true });
        } else {
          const n = (state.vf.kerfi && Number(state.vf.kerfi.fjoldi) > 0) ? Number(state.vf.kerfi.fjoldi) : 1;
          sjalf = [
            { lid: 'st-a', qty: n, nafn: 'Árleg yfirferð stigleiðslu' },
            { lid: 'st-tengi', qty: Array.isArray(sk.uttok) ? sk.uttok.length : 0, nafn: 'Yfirferð inntaks og slöngutengja' },
            { lid: 'st-thryst', qty: sk.teg === '5ara' ? n : 0, nafn: 'Þrýstiprófun þurrar stigleiðslu' },
            { lid: 'st-akstur', qty: 1, nafn: 'Akstur', adeinsMedVerdi: true },
            { lid: 'st-skyrsla', qty: 1, nafn: 'Skýrslugerð', adeinsMedVerdi: true }
          ];
        }
        SkyrslaReikningur.samraema(v, sjalf, L.lidir || []);
      }
    } catch (_) {}
  }

  function buildCalcTable(kerfi, co, state) {
    syncAutoBillLines(kerfi, co, state, false);
    const rows = [];
    let sumEx = 0, vantar = 0;

    if (kerfi === 'bruna') {
      const v = state.d.verd || { linur: [] };
      (v.linur || []).forEach((l, idx) => {
        if (!l || !String(l.name || '').trim()) return;
        const q = parseNum(l.qty), p = parseNum(l.price), a = Math.min(100, Math.max(0, parseNum(l.afsl)));
        if (q <= 0) return;
        const tag = l.teg === 'vara' ? 'Vara' : (l.teg === 'vinna' || /^\s*vinna/i.test(l.name)) ? 'Vinna' : 'Skoðun';
        const lineSum = p > 0 ? q * p * (1 - a / 100) : 0;
        if (p <= 0) vantar++;
        sumEx += lineSum;
        rows.push({ idx, tag, name: l.name, qty: q, price: p, rawPrice: String(l.price ?? ''), afsl: a, sum: lineSum });
      });
      const gross = Math.round(sumEx * 1.24);
      const afslKr = Math.min(gross, Math.max(0, Math.round(parseNum(v.afslattur))));
      const totalInc = gross - afslKr;
      const netAfter = Math.round(totalInc / 1.24);
      return { rows, sumEx: Math.round(sumEx), vsk: totalInc - netAfter, afslKr, totalInc, vantar };
    }

    if (kerfi === 'slokk') {
      const k = state.kost || {};
      const pushSlokk = (key, tag, name, obj, defQty) => {
        const o = obj || {};
        const q = parseNum(o.magn) || defQty;
        const p = parseNum(o.verd);
        const a = Math.min(100, Math.max(0, parseNum(o.afsl)));
        if (q <= 0) return;
        const lineSum = p > 0 ? q * p * (1 - a / 100) : 0;
        if (p <= 0 && key !== 'vinna') vantar++;
        if (key === 'vinna' && !(parseNum(o.magn) > 0)) return;
        sumEx += lineSum;
        rows.push({ slokkKey: key, tag, name, qty: q, price: p, rawPrice: String(o.verd ?? ''), afsl: a, sum: lineSum });
      };
      pushSlokk('skodun', 'Skoðun', 'Skoðun slökkvikerfis', k.skodun, 1);
      pushSlokk('skyrsla', 'Skoðun', 'Skýrslugerð', k.skyrsla, 1);
      pushSlokk('akstur', 'Skoðun', 'Akstur', k.akstur, 1);
      pushSlokk('vinna', 'Vinna', 'Vinna (klst)', k.vinna, 0);
      (k.annad || []).forEach(a => {
        if (!a || (!a.heiti && !parseNum(a.verd))) return;
        const q = parseNum(a.magn) || 1, p = parseNum(a.verd), af = Math.min(100, Math.max(0, parseNum(a.afsl)));
        const ls = p > 0 ? q * p * (1 - af / 100) : 0;
        if (p <= 0) vantar++;
        sumEx += ls;
        rows.push({ tag: 'Vara', name: a.heiti || 'Vara / efni', qty: q, price: p, rawPrice: String(a.verd ?? ''), afsl: af, sum: ls });
      });
      const pct = Math.min(100, Math.max(0, parseNum(k.afslattur)));
      const afterDiscEx = sumEx * (1 - pct / 100);
      const afslKr = Math.round((sumEx - afterDiscEx) * 1.24);
      const totalInc = Math.round(afterDiscEx * 1.24);
      return { rows, sumEx: Math.round(sumEx), vsk: totalInc - Math.round(afterDiscEx), afslKr, totalInc, vantar };
    }

    // uda & stigl
    const sk = state.vf.skodanir[state.k];
    const v = sk.verd || { linur: [] };
    (v.linur || []).forEach((l, idx) => {
      if (!l || !String(l.name || '').trim()) return;
      const q = parseNum(l.qty), p = parseNum(l.price), a = Math.min(100, Math.max(0, parseNum(l.afsl)));
      if (q <= 0) return;
      const tag = l.lid ? 'Skoðun' : (l.ein === 'klst' || /^(tímavinna|vinna)/i.test(l.name)) ? 'Vinna' : 'Vara';
      const ls = p > 0 ? q * p * (1 - a / 100) : 0;
      if (p <= 0) vantar++;
      sumEx += ls;
      rows.push({ idx, tag, name: l.name, qty: q, ein: l.ein || '', price: p, rawPrice: String(l.price ?? ''), afsl: a, sum: ls, autoLid: !!l.lid });
    });
    const gross = Math.round(sumEx * 1.24);
    const netEx = Math.round(sumEx);
    return { rows, sumEx: netEx, vsk: gross - netEx, afslKr: 0, totalInc: gross, vantar };
  }

  function renderBillingCard(hostEl, it, km, state) {
    if (!state.bill) {
      syncAutoBillLines(it.kerfi, it.co, state, false);
      state.bill = extractBillModel(it.kerfi, state);
    }
    const b = state.bill;
    const pl = pricelistFor(it.kerfi);

    const calcTableHtml = () => {
      const ct = buildCalcTable(it.kerfi, it.co, state);
      const tagStyle = t => t === 'Vara' ? 'background:#eff6ff;color:#1d4ed8;border:1px solid #bfdbfe'
        : t === 'Vinna' ? 'background:#fef3c7;color:#b45309;border:1px solid #fde68a'
        : 'background:#f1f5f9;color:#334155;border:1px solid #cbd5e1';
      return '<div class="_ks-box' + (isCol(state, 'bill_tbl') ? ' _collapsed' : '') + '" data-sec="bill_tbl" style="margin-top:10px">' +
        secHdr('📊 Útreikningstafla' + (ct.totalInc > 0 ? ' <small style="font-family:' + MONO + ';font-size:11px;color:#86efac;font-weight:700">· ' + fmtKr(ct.totalInc) + '</small>' : ''), 'linear-gradient(145deg,#071318,#0f2937)',
          '<button type="button" id="_ks-recalc" title="Uppfæra sjálfvirkar línur úr talningu og verðlista">↻ Endurreikna</button>') +
        '<div class="_ks-bbody">' +
        (ct.rows.length ? (
          '<div>' +
            '<div style="display:grid;grid-template-columns:minmax(0,1fr) 74px 82px;gap:6px;padding:6px 11px;background:#f1f5f9;font:700 9.5px ' + MONO + ';color:#64748b;border-bottom:1px solid #e2e8f0">' +
              '<span>LIÐUR / MAGN</span><span style="text-align:right">EIN.VERÐ</span><span style="text-align:right">SAMTALS</span>' +
            '</div>' +
            ct.rows.map(r => {
              const editableSlokk = r.slokkKey && r.slokkKey !== 'vinna';
              const editableLin = !editableSlokk && r.idx != null && (r.autoLid || (it.kerfi === 'bruna' && r.tag === 'Skoðun'));
              return '<div style="display:grid;grid-template-columns:minmax(0,1fr) 74px 82px;gap:6px;align-items:center;padding:8px 11px;border-bottom:1px solid #f1f5f9">' +
                '<div style="min-width:0">' +
                  '<div style="font:600 12.5px ' + SANS + ';color:#0f172a;line-height:1.25">' + esc(r.name) + '</div>' +
                  '<div style="display:flex;align-items:center;gap:5px;margin-top:2px">' +
                    '<span style="padding:1px 6px;border-radius:5px;font:700 9px ' + MONO + ';' + tagStyle(r.tag) + '">' + r.tag + '</span>' +
                    '<span style="font:600 10.5px ' + MONO + ';color:#64748b">× ' + esc(String(r.qty).replace('.', ',')) + (r.ein ? ' ' + esc(r.ein) : '') + (r.afsl > 0 ? ' (−' + r.afsl + '%)' : '') + '</span>' +
                  '</div>' +
                '</div>' +
                '<div style="text-align:right;font:600 11.5px ' + MONO + ';color:#475569">' +
                  (editableSlokk
                    ? '<input type="text" inputmode="numeric" class="_ks-field" style="height:28px;padding:0 5px;font-size:11.5px;text-align:right" placeholder="Verð" data-slp="' + r.slokkKey + '" value="' + esc(r.rawPrice) + '">'
                    : editableLin
                      ? '<input type="text" inputmode="numeric" class="_ks-field" style="height:28px;padding:0 5px;font-size:11.5px;text-align:right" placeholder="Verð" data-ulp="' + r.idx + '" value="' + esc(r.rawPrice) + '">'
                      : (r.price > 0 ? fmtKr(r.price) : '<span style="color:#d97706">vantar</span>')) +
                '</div>' +
                '<div style="text-align:right;font:700 12px ' + MONO + ';color:' + (r.price > 0 ? '#0f172a' : '#94a3b8') + '">' +
                  (r.price > 0 ? fmtKr(r.sum) : '—') +
                '</div>' +
              '</div>';
            }).join('') +
            '<div style="padding:10px 12px;background:#f8fafc;display:flex;flex-direction:column;gap:4px;font-family:' + MONO + '">' +
              '<div style="display:flex;justify-content:space-between;font-size:11.5px;color:#475569"><span>Samtals án VSK</span><b>' + fmtKr(ct.sumEx) + '</b></div>' +
              '<div style="display:flex;justify-content:space-between;font-size:11.5px;color:#475569"><span>VSK (24%)</span><b>' + fmtKr(ct.vsk) + '</b></div>' +
              (ct.afslKr > 0 ? '<div style="display:flex;justify-content:space-between;font-size:11.5px;color:#15803d"><span>Afsláttur</span><b>−' + fmtKr(ct.afslKr) + '</b></div>' : '') +
              '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;padding-top:6px;border-top:1.5px solid #cbd5e1;font-size:13.5px;font-weight:800;color:#0f172a"><span>SAMTALS MEÐ VSK</span><span style="color:#15803d">' + fmtKr(ct.totalInc) + '</span></div>' +
              (ct.vantar > 0 ? '<div style="font-size:10.5px;color:#b45309;margin-top:2px">⚠ ' + ct.vantar + ' lína er án einingarverðs</div>' : '') +
            '</div>' +
          '</div>'
        ) : '<div style="padding:14px 12px;color:#64748b;font:500 12.5px ' + SANS + '">Engar reikningslínur komnar enn — skráðu búnað, vörur eða vinnutíma, eða ýttu á „↻ Endurreikna“.</div>') +
        '</div>' +
      '</div>';
    };

    const wireCalcTable = () => {
      const rc = hostEl.querySelector('#_ks-recalc');
      if (rc) rc.addEventListener('click', () => {
        syncAutoBillLines(it.kerfi, it.co, state, true);
        state.bill = extractBillModel(it.kerfi, state);
        renderBillingCard(hostEl, it, km, state);
        toast('↻ Útreikningstafla uppfærð úr talningu');
      });
      hostEl.querySelectorAll('[data-slp]').forEach(inp => inp.addEventListener('change', () => {
        const key = inp.dataset.slp;
        state.kost[key] = Object.assign({}, state.kost[key], { verd: inp.value.replace(/\./g, '').trim() });
        draw();
      }));
      hostEl.querySelectorAll('[data-ulp]').forEach(inp => inp.addEventListener('change', () => {
        const idx = +inp.dataset.ulp;
        const val = inp.value.replace(/\./g, '').trim();
        const linur = it.kerfi === 'bruna'
          ? (state.d.verd && state.d.verd.linur)
          : (state.vf && state.vf.skodanir && state.vf.skodanir[state.k] && state.vf.skodanir[state.k].verd && state.vf.skodanir[state.k].verd.linur);
        if (Array.isArray(linur) && linur[idx]) {
          linur[idx].price = val;
          draw();
        }
      }));
    };

    const draw = () => {
      const billExtra = (b.vorur.length ? b.vorur.length + ' vörur' : '') + (parseNum(b.vinnaKlst) > 0 ? ((b.vorur.length ? ' · ' : '') + b.vinnaKlst + ' klst') : '');
      hostEl.innerHTML =
        '<div class="_ks-box' + (isCol(state, 'bill_in') ? ' _collapsed' : '') + '" data-sec="bill_in">' +
          secHdr('🧾 Vörur, innkaup & vinnutími' + (billExtra ? ' <small style="font-family:' + MONO + ';font-size:10.5px;color:#93c5fd;font-weight:600">· ' + esc(billExtra) + '</small>' : ''), 'linear-gradient(145deg,#0b1324,#1e293b)') +
          '<div class="_ks-bbody" style="padding:10px 11px;display:flex;flex-direction:column;gap:10px">' +
            // 1. Vinnutími
            '<div style="padding:9px 10px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0">' +
              '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">' +
                '<span class="_ks-lbl" style="margin:0">⏱️ VINNUTÍMI (HANDVIRKT)</span>' +
                '<div style="display:flex;gap:4px">' +
                  '<button type="button" class="_ks-pillbtn" style="height:26px;padding:0 8px;font-size:11px" data-addh="0.5">+0,5 klst</button>' +
                  '<button type="button" class="_ks-pillbtn" style="height:26px;padding:0 8px;font-size:11px" data-addh="1">+1 klst</button>' +
                '</div>' +
              '</div>' +
              '<div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.2fr);gap:7px">' +
                '<div><div class="_ks-lbl">Klst (magn)</div><input type="text" inputmode="decimal" id="_ks-b-klst" class="_ks-field" placeholder="t.d. 1,5" value="' + esc(b.vinnaKlst) + '"></div>' +
                '<div><div class="_ks-lbl">Tímagjald án VSK (kr)</div><input type="text" inputmode="numeric" id="_ks-b-rate" class="_ks-field" placeholder="13200" value="' + esc(b.vinnaVerd) + '"></div>' +
              '</div>' +
              (it.kerfi !== 'slokk' ? '<input type="text" id="_ks-b-vskir" class="_ks-note" style="margin-top:6px" placeholder="Skýring á vinnu (valfrjálst)…" value="' + esc(b.vinnaSkiring) + '">' : '') +
            '</div>' +

            // 2. Keyptar vörur / varahlutir
            '<div>' +
              '<div class="_ks-lbl">🛒 KEYPTAR VÖRUR / VARAHLUTIR & VÖRUVERÐ (ÁN VSK)</div>' +
              (b.vorur.length ? (
                '<div style="border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;margin-bottom:8px">' +
                  '<div style="display:grid;grid-template-columns:26px minmax(0,1fr) 54px 86px;gap:5px;padding:5px 10px;background:#f1f5f9;font:700 9.5px ' + MONO + ';color:#64748b"><span></span><span>VARA / LÝSING</span><span>MAGN</span><span>VERÐ ÁN VSK</span></div>' +
                  b.vorur.map((r, idx) =>
                    '<div class="_ks-bline">' +
                      '<button type="button" class="_ks-bdel" data-bdel="' + idx + '" aria-label="Eyða línu">✕</button>' +
                      '<input type="text" class="_ks-field" style="height:33px;padding:0 7px;font-size:12.5px" data-bf="name" data-bi="' + idx + '" placeholder="Hvað var keypt / sett upp…" value="' + esc(r.name) + '">' +
                      '<input type="text" inputmode="decimal" class="_ks-field" style="height:33px;padding:0 6px;font-size:12.5px;text-align:center" data-bf="qty" data-bi="' + idx + '" value="' + esc(r.qty) + '">' +
                      '<input type="text" inputmode="numeric" class="_ks-field" style="height:33px;padding:0 7px;font-size:12.5px;text-align:right" data-bf="price" data-bi="' + idx + '" placeholder="kr" value="' + esc(r.price) + '">' +
                    '</div>'
                  ).join('') +
                '</div>'
              ) : '<div style="padding:8px 10px;border-radius:8px;background:#f8fafc;border:1px dashed #cbd5e1;color:#64748b;font:500 12px ' + SANS + ';margin-bottom:8px">Engar aukavörur skráðar enn. Ýttu á „＋ Handvirk vara“ eða „📦 Úr innkaupum“.</div>') +

              '<div style="display:flex;flex-wrap:wrap;gap:6px">' +
                '<button type="button" class="_ks-pillbtn" id="_ks-b-add" style="background:#0f172a;color:#fff;border-color:#0f172a">＋ Handvirk vara / keypt efni</button>' +
                '<button type="button" class="_ks-pillbtn" id="_ks-b-innk">📦 Úr innkaupum</button>' +
                (pl.length ? (
                  '<select id="_ks-b-pl" class="_ks-pillbtn" style="max-width:165px">' +
                    '<option value="">📋 Úr verðlista…</option>' +
                    pl.map((p, i) => '<option value="' + i + '">' + esc(p.name) + (p.price ? ' (' + fmtKr(p.price) + ')' : '') + '</option>').join('') +
                  '</select>'
                ) : '') +
              '</div>' +
            '</div>' +

            // 3. Texti á reikning
            '<div>' +
              '<input type="text" id="_ks-b-txt" class="_ks-note" placeholder="Texti á reikning / skýring (valfrjálst)…" value="' + esc(b.texti) + '">' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div id="_ks-ctbl-wrap">' + calcTableHtml() + '</div>';

      const refreshTable = () => {
        const wrap = hostEl.querySelector('#_ks-ctbl-wrap');
        if (wrap) { wrap.innerHTML = calcTableHtml(); wireCalcTable(); }
      };

      wireCalcTable();
      hostEl.querySelector('#_ks-b-klst').addEventListener('input', e => { b.vinnaKlst = e.target.value; refreshTable(); });
      hostEl.querySelector('#_ks-b-rate').addEventListener('input', e => { b.vinnaVerd = e.target.value; refreshTable(); });
      const vs = hostEl.querySelector('#_ks-b-vskir');
      if (vs) vs.addEventListener('input', e => { b.vinnaSkiring = e.target.value; refreshTable(); });
      hostEl.querySelector('#_ks-b-txt').addEventListener('input', e => { b.texti = e.target.value; });

      hostEl.querySelectorAll('[data-addh]').forEach(btn => btn.addEventListener('click', () => {
        const add = parseFloat(btn.dataset.addh) || 0;
        const next = Math.round((parseNum(b.vinnaKlst) + add) * 100) / 100;
        b.vinnaKlst = String(next).replace('.', ',');
        draw();
      }));
      hostEl.querySelectorAll('[data-bf]').forEach(inp => inp.addEventListener('input', () => {
        const r = b.vorur[+inp.dataset.bi];
        if (r) { r[inp.dataset.bf] = inp.value; refreshTable(); }
      }));
      hostEl.querySelectorAll('[data-bdel]').forEach(btn => btn.addEventListener('click', () => {
        b.vorur.splice(+btn.dataset.bdel, 1);
        draw();
      }));
      hostEl.querySelector('#_ks-b-add').addEventListener('click', () => {
        b.vorur.push({ name: '', qty: '1', price: '', afsl: '' });
        draw();
        const inputs = hostEl.querySelectorAll('[data-bf="name"]');
        if (inputs.length) inputs[inputs.length - 1].focus();
      });
      hostEl.querySelector('#_ks-b-innk').addEventListener('click', () => {
        openInnkaupPicker(it.fid, item => { b.vorur.push(item); draw(); });
      });
      const plSel = hostEl.querySelector('#_ks-b-pl');
      if (plSel) plSel.addEventListener('change', () => {
        if (plSel.value === '') return;
        const p = pl[+plSel.value];
        if (p) b.vorur.push({ name: p.name, qty: '1', price: p.price ? String(Math.round(p.price)) : '', afsl: '', ein: p.ein || 'stk' });
        draw();
      });
    };

    draw();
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
    const collapsed = new Set(['docs', 'br_raf', 'br_hljod', 'st_kerfi']);
    const eignCard = '<div class="_ks-eign" data-sec="eign">' +
      secHdr('🏢 Húsamynd & teikningar' + (bupp.haedir ? ' <small style="opacity:.7;font-weight:500">· ' + esc(bupp.haedir) + ' hæðir</small>' : ''), 'transparent') +
      '<div class="_ks-bbody">' +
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
      '</div>' +
    '</div>';
    const docsCard = '<div class="_ks-box _ks-docs _collapsed" id="_ks-docs" data-sec="docs">' +
      secHdr('📄 SÍÐUSTU SKJÖL', 'light', '<span class="_ks-doc-sum" style="font:600 11px ' + MONO + ';color:#64748b">Sæki…</span>') +
      '<div class="_ks-bbody"><div class="_ks-doc-list"><div style="padding:10px 12px;font:500 12px ' + MONO + ';color:#64748b">Sæki skýrslur og reikninga…</div></div></div>' +
    '</div>';

    const sheet = document.createElement('div');
    sheet.className = '_ks-sheet';
    sheet.innerHTML =
      '<header class="_ks-topbar" style="background:' + km.bg + '">' +
        '<button type="button" class="_ks-icbtn _ks-back">‹ Til baka</button>' +
        '<div style="flex:1;min-width:0">' +
          '<div style="font:700 15px ' + SANS + ';line-height:1.2;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">' + km.icon + ' ' + esc(co.nafn || '—') + '</div>' +
          '<div style="font:500 11px ' + MONO + ';color:rgba(255,255,255,.75)"><b class="_ks-lokid"></b>' + km.label + (co.kennitala ? ' · kt. ' + esc(fmtKt(co.kennitala)) : '') + '</div>' +
        '</div>' +
        '<a class="_ks-icbtn" href="' + mapHref + '" target="_blank" rel="noopener" title="Kort">🗺</a>' +
        (tel ? '<a class="_ks-icbtn" href="tel:' + esc(tel.replace(/\s/g, '')) + '" title="Hringja">📞</a>' : '') +
      '</header>' +
      zoomBarHtml(true) +
      '<div class="_ks-sbody">' +
        eignCard +
        docsCard +
        '<div id="_ks-sbody" style="display:flex;flex-direction:column;gap:10px"><div style="padding:24px;text-align:center;color:#64748b">Sæki skoðunargögn…</div></div>' +
        '<div id="_ks-bill"></div>' +
      '</div>' +
      '<div class="_ks-dock">' +
        '<button type="button" class="_save" id="_ks-save">💾 Vista drög</button>' +
        '<button type="button" class="_vinn' + (it.vinnsla ? ' is-on' : '') + '" id="_ks-vinn">' + (it.vinnsla ? '✓ Í vinnslu ' + arNu() : '✓ Merkja í vinnslu') + '</button>' +
      '</div>';

    document.body.appendChild(sheet);
    bindZoomBar(sheet);
    // 16.12.2026: „3/9 lokið“ efst — talið úr gátlistalínunum sjálfum, í öllum fjórum kerfum.
    const sbodyEl = sheet.querySelector('#_ks-sbody');
    const teljaLokid = () => {
      const el = sheet.querySelector('._ks-lokid'); if (!el) return;
      const radir = sbodyEl.querySelectorAll('._ks-chkrow');
      let buin = 0; radir.forEach(r => { if (r.querySelector('._ks-b.on')) buin++; });
      const t = radir.length ? buin + '/' + radir.length + ' lokið' : '';
      if (el.textContent !== t) el.textContent = t;
    };
    if (sbodyEl) new MutationObserver(teljaLokid).observe(sbodyEl, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    applyZoom(getZoom());
    sheet.querySelector('._ks-back').addEventListener('click', () => sheet.remove());
    const teiknBtn = sheet.querySelector('#_ks-teikn-btn');
    if (teiknBtn) teiknBtn.addEventListener('click', () => opnaTeikningar(it.fid, co.nafn || ''));
    const myndOpen = sheet.querySelector('#_ks-mynd-open');
    if (myndOpen && myndUrl) myndOpen.addEventListener('click', () => {
      if (window.ByggingMynd && typeof ByggingMynd.opnaLjos === 'function') { try { ByggingMynd.opnaLjos(it.fid); return; } catch (_) {} }
      window.open(myndUrl, '_blank', 'noopener');
    });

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
          if (sumEl) sumEl.textContent = 'engin skjöl';
          if (listEl) listEl.innerHTML = '<div style="padding:10px 12px;font:500 12px ' + MONO + ';color:#64748b">Engar skráðar skýrslur eða reikningar.</div>';
          return;
        }
        const yrs = [...new Set(rows.map(x => x.year).filter(Boolean))].slice(0, 2);
        if (sumEl) sumEl.textContent = rows.length + ' skjöl' + (yrs.length ? ' · ' + yrs.join('–') : '');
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
      } catch (_) { if (sumEl) sumEl.textContent = 'villa'; }
    })();

    const bodyEl = sheet.querySelector('#_ks-sbody');
    const billEl = sheet.querySelector('#_ks-bill');
    const foldBtn = sheet.querySelector('#_ks-foldall');
    let state = { collapsed };
    const syncFoldBtn = () => {
      if (!foldBtn) return;
      const secs = Array.from(sheet.querySelectorAll('[data-sec]'));
      const anyOpen = secs.some(el => !el.classList.contains('_collapsed'));
      foldBtn.textContent = anyOpen ? '⊟ Fella allt' : '⊞ Opna allt';
    };
    sheet.addEventListener('click', e => {
      const hdr = e.target.closest('._ks-bhdr[data-sectog]');
      if (!hdr) return;
      const act = e.target.closest('button, a, input, select');
      if (act && !act.hasAttribute('data-sectog')) return;
      const box = hdr.closest('[data-sec]');
      if (!box) return;
      const key = box.dataset.sec;
      const nowCol = box.classList.toggle('_collapsed');
      if (state.collapsed) {
        if (nowCol) state.collapsed.add(key);
        else state.collapsed.delete(key);
      }
      syncFoldBtn();
    });
    if (foldBtn) foldBtn.addEventListener('click', () => {
      const secs = Array.from(sheet.querySelectorAll('[data-sec]'));
      const anyOpen = secs.some(el => !el.classList.contains('_collapsed'));
      secs.forEach(el => {
        el.classList.toggle('_collapsed', anyOpen);
        if (state.collapsed) {
          if (anyOpen) state.collapsed.add(el.dataset.sec);
          else state.collapsed.delete(el.dataset.sec);
        }
      });
      syncFoldBtn();
    });
    sheet.addEventListener('input', e => {
      if (e.target && (e.target.id === '_ks-madur' || e.target.id === '_ks-dags')) {
        const dg = (sheet.querySelector('#_ks-dags') || {}).value || '';
        const md = (sheet.querySelector('#_ks-madur') || {}).value || '';
        const ms = sheet.querySelector('#_ks-meta-sum');
        if (ms) ms.textContent = [fmtSidast(dg) || dg, md].filter(Boolean).join(' · ');
        if (e.target.id === '_ks-madur' && md.trim()) {
          setMadur(md.trim());
          const chip = document.getElementById('_ks-emp');
          if (chip) chip.textContent = '👤 ' + md.trim();
        }
      }
    });

    const sb = await waitForSb();
    const cy = arNu();

    try {
      if (it.kerfi === 'bruna') {
        const { data, error } = await sb.from('brunakerfi_skyrslur').select('*').eq('fyrirtaeki_id', it.fid).eq('year', cy).order('updated_at', { ascending: false }).limit(1);
        if (error) throw error;
        let row = (data && data[0]) || null;
        if (!row) {
          const f = await sb.from('brunakerfi_skyrslur').select('*').eq('fyrirtaeki_id', it.fid).eq('year', cy - 1).order('updated_at', { ascending: false }).limit(1);
          if (f.error) throw f.error;
          if (ungDrog(f.data && f.data[0])) row = f.data[0];
        }
        const customRows = ((asPath('brunakerfi_verdlisti').custom_bunadur) || []).filter(c => c && c.dflt).map(c => ({ label: c.label, iLagi: 0, ekki: 0, vantar: 0, nytt: 0, custom: true, key: c.key }));
        const d = (row && row.data && typeof row.data === 'object') ? JSON.parse(JSON.stringify(row.data)) : {
          meta: { nr: '', dags: idag(), stadur: 'Hafnarfjörður', madur: madurBruna() },
          customer: { nafn: co.nafn || '', kt: fmtKt(co.kennitala), heimili: co.heimilisfang || '', umbedid: '', tengi: co.tengilidur || '' },
          bunadur: BRUNA_BUN_LABELS.map(label => ({ label, iLagi: 0, ekki: 0, vantar: 0, nytt: 0 })).concat(customRows),
          hljod: BRUNA_HLJOD_LABELS.map(label => ({ label, db: '', st: '' })),
          stod: { gerd: 'Rása', fjoldi: '', fjargaesla: '', tegund: '', teiknud: '', checks: BRUNA_CHECK_LABELS.map(label => ({ label, st: '' })) },
          raf: { staerd: '', rymd: '', pct: '100', argerd: '', spenna: '', i1: '', i2: '', ending: '12' },
          aths: [], cNew: { fl: 'Reykskynjarar', numer: '', svaedi: '', teg: 'Vantar', lysing: '' },
          abend: '', samantekt: '', verd: { linur: [] }
        };
        if ((!row || row.status !== 'final') && d.meta && (!d.meta.madur || d.meta.madur === 'Elías')) d.meta.madur = madurBruna();
        if (!Array.isArray(d.bunadur) || !d.bunadur.length) d.bunadur = BRUNA_BUN_LABELS.map(label => ({ label, iLagi: 0, ekki: 0, vantar: 0, nytt: 0 }));
        if (!Array.isArray(d.hljod) || !d.hljod.length) d.hljod = BRUNA_HLJOD_LABELS.map(label => ({ label, db: '', st: '' }));
        if (!d.stod) d.stod = { gerd: 'Rása', fjoldi: '', fjargaesla: '', tegund: '', teiknud: '', checks: [] };
        if (!Array.isArray(d.stod.checks) || !d.stod.checks.length) d.stod.checks = BRUNA_CHECK_LABELS.map(label => ({ label, st: '' }));
        if (!d.raf) d.raf = { staerd: '', rymd: '', pct: '100', argerd: '', spenna: '', i1: '', i2: '', ending: '12' };
        if (!Array.isArray(d.aths)) d.aths = [];
        if (!d.verd) d.verd = { linur: [] };
        if (d.raf.staerd || d.raf.spenna) collapsed.delete('br_raf');
        if (d.hljod.some(h => h.db || h.st)) collapsed.delete('br_hljod');
        state = { collapsed, row, d, fid: it.fid, openBun: new Set(), onBillSync: () => renderBillingCard(billEl, it, km, state) };
        renderBruna(bodyEl, km, state);
        renderBillingCard(billEl, it, km, state);
        // 595: hökin á teikningunni fylla „Í lagi“ í opnum drögum; líka um leið og teikningunni er lokað
        const hokin = async () => {
          if ((state.row && state.row.status === 'final') || !window.BrunakerfiSjalf) return;
          const st0 = state, h = await BrunakerfiSjalf.hok(it.fid); if (!h || state !== st0 || !bodyEl.isConnected || (state.row && state.row.status === 'final')) return;
          if (state.geyma) state.geyma(); if (!BrunakerfiSjalf.beita(state.d, h)) return;
          BrunakerfiSjalf.fylgja(state.d); renderBruna(bodyEl, km, state); if (state.onBillSync) state.onBillSync();
        };
        const vidLokun = e => { if (!bodyEl.isConnected) { window.removeEventListener('bk593:lokad', vidLokun); return; } if (+e.detail.fid === +it.fid) hokin(); };
        if (window.BrunakerfiSjalf) { window.addEventListener('bk593:lokad', vidLokun); hokin(); }
      } else if (it.kerfi === 'uda') {
        const fyrir = vinnuformAf('vatnsudakerfi_vinnuform', it.fid);
        const vf = JSON.parse(JSON.stringify(fyrir || { tidni: 4, einingar: null, fra: '', skodanir: {} }));
        if (!vf.skodanir) vf.skodanir = {};
        const q = Math.floor(new Date().getMonth() / 3) + 1;
        const h = new Date().getMonth() < 6 ? 1 : 2;
        const defK = fyrraTimabil(vf.skodanir, cy) || (vf.tidni === 1 ? String(cy) : vf.tidni === 2 ? (cy + '-H' + h) : vf.tidni === 12 ? (cy + '-M' + String(manNu()).padStart(2, '0')) : (cy + '-Q' + q));
        if (!vf.skodanir[defK]) vf.skodanir[defK] = { dags: idag(), madur: madur(), atridi: {}, nota: '' };
        else if (!vf.skodanir[defK].madur || vf.skodanir[defK].madur === 'Elías') vf.skodanir[defK].madur = madur();
        state = { collapsed, vf, fyrir: JSON.parse(JSON.stringify(("vatnsudakerfi_vinnuform|" + it.fid) in _grunnur ? _grunnur["vatnsudakerfi_vinnuform|" + it.fid] : fyrir)), k: defK, billEl, rawAth: (it.raw && it.raw.athugasemd) ? String(it.raw.athugasemd) : '' };
        renderUda(bodyEl, km, state, () => { state.bill = null; renderBillingCard(billEl, it, km, state); });
        renderBillingCard(billEl, it, km, state);
      } else if (it.kerfi === 'stigl') {
        const fyrir = vinnuformAf('stigleidsla_vinnuform', it.fid);
        const vf = JSON.parse(JSON.stringify(fyrir || { kerfi: { tegund: 'thurr', fjoldi: 1, inntak: '', tengi: '', thrystingur: '', uttok_stadir: [] }, skodanir: {} }));
        if (!vf.kerfi) vf.kerfi = { tegund: 'thurr', fjoldi: 1, inntak: '', tengi: '', thrystingur: '', uttok_stadir: [] };
        if (!vf.skodanir) vf.skodanir = {};
        const arK = fyrraTimabil(vf.skodanir, cy) || String(cy);
        if (!vf.skodanir[arK]) {
          const defUttok = Array.isArray(vf.kerfi.uttok_stadir) ? vf.kerfi.uttok_stadir.map(s => ({ st: s, v: '', nota: '' })) : [];
          vf.skodanir[arK] = { dags: idag(), madur: madur(), teg: 'arleg', atridi: {}, uttok: defUttok, prof: {}, nid: '', urbot: '', nota: '' };
        } else if (!vf.skodanir[arK].madur || vf.skodanir[arK].madur === 'Elías') {
          vf.skodanir[arK].madur = madur();
        }
        state = { collapsed, vf, fyrir: JSON.parse(JSON.stringify(("stigleidsla_vinnuform|" + it.fid) in _grunnur ? _grunnur["stigleidsla_vinnuform|" + it.fid] : fyrir)), k: arK, onBillSync: () => renderBillingCard(billEl, it, km, state) };
        renderStigl(bodyEl, km, state);
        renderBillingCard(billEl, it, km, state);
      } else if (it.kerfi === 'slokk') {
        const umferd = (it.raw && Number(it.raw.umferd)) || 1;   // 1. eða 2. skoðun ársins, úr v_slokkvikerfi_yfirlit
        const [skRes, kerfiRes] = await Promise.all([
          sb.from('slokkvikerfi_skodanir').select('*').eq('kerfi_id', it.kerfi_id).eq('ar', cy).eq('umferd', umferd).limit(1),
          sb.from('slokkvikerfi').select('*').eq('id', it.kerfi_id).maybeSingle()
        ]);
        if (skRes.error || kerfiRes.error) throw (skRes.error || kerfiRes.error);
        let row = (skRes.data && skRes.data[0]) || null;
        if (!row && umferd === 1) {
          const f = await sb.from('slokkvikerfi_skodanir').select('*').eq('kerfi_id', it.kerfi_id).eq('ar', cy - 1).order('umferd', { ascending: false }).limit(1);
          if (f.error) throw f.error;
          if (ungDrog(f.data && f.data[0])) row = f.data[0];
        }
        const kRow = (kerfiRes && kerfiRes.data) || {};
        const grunn = Array.isArray(kRow.bunadur) ? kRow.bunadur : [];
        const d = (row && row.data && typeof row.data === 'object') ? JSON.parse(JSON.stringify(row.data)) : {
          haus: { samn: kRow.samn_nr || '', vidsk: co.nafn || '', heim: co.heimilisfang || '', postnr: co.postnumer || '', dags: idag(), dagsurb: '', madur: madur(), thjon: kRow.thjonustuadili || 'Brunahólf slökkvitæki ehf', fjarg: kRow.fjargaesluadili || '', upps: kRow.uppsetningaradili || '', stadur: 'Kópavogur' },
          bun: SLOKK_BUNADUR.map((_, i) => ({ teg: (grunn[i] && grunn[i].teg) || '', stk: (grunn[i] && grunn[i].stk) || '', il: '', ek: '', ath: false, athTxt: '' })),
          auk: [{}, {}], vok: SLOKK_VOKTUN.map(() => ({ il: '', ek: '', ath: false, athTxt: '' })), eld: [{}, {}, {}, {}], annad: ''
        };
        if ((!row || row.status !== 'final') && d.haus && (!d.haus.madur || d.haus.madur === 'Elías')) d.haus.madur = madur();
        if (!Array.isArray(d.bun) || d.bun.length < SLOKK_BUNADUR.length) d.bun = SLOKK_BUNADUR.map((_, i) => (d.bun && d.bun[i]) || {});
        if (!Array.isArray(d.vok) || d.vok.length < SLOKK_VOKTUN.length) d.vok = SLOKK_VOKTUN.map((_, i) => (d.vok && d.vok[i]) || {});
        if (!Array.isArray(d.auk)) d.auk = [{}, {}];
        if (!Array.isArray(d.eld)) d.eld = [{}, {}];
        const kost = (row && row.kostnadur && typeof row.kostnadur === 'object') ? JSON.parse(JSON.stringify(row.kostnadur)) : {
          glosur: '', vegna: '', skodun: { magn: '1', verd: '', afsl: '' }, vinna: { magn: '', verd: '', afsl: '' }, annad: [], skyrsla: { verd: '' }, akstur: { magn: '1', verd: '' }, afslattur: ''
        };
        state = { collapsed, row, d, kost, umferd: (row && Number(row.umferd)) || umferd };
        renderSlokk(bodyEl, km, state);
        renderBillingCard(billEl, it, km, state);
      }
      syncFoldBtn();
      state.opid = true;   // aðeins blað sem opnaðist heilt má vista
    } catch (e) {
      billEl.innerHTML = '';
      bodyEl.innerHTML = '<div class="_ks-box" style="padding:16px;color:#b91c1c">⚠ Náði ekki að sækja skýrsluna, reyndu aftur. Ekkert var vistað.<div style="margin:6px 0 10px;font-size:12px">' + esc((e && e.message) || e) + '</div><button type="button" class="_ks-eign-btn" id="_ks-aftur">↻ Reyna aftur</button></div>';
      bodyEl.querySelector('#_ks-aftur').addEventListener('click', async () => {
        if (window.AppSettings && AppSettings.serverRead && !AppSettings.serverRead()) { try { await AppSettings.load(); } catch (_) {} }
        sheet.remove(); openSheet(it);
      });
    }

    // Annað eintak af skýrslunni er til en það sem er opið hér: aldrei skrifa yfir það, notandinn velur.
    const annadEintak = m => Object.assign(new Error(m), { annadEintak: true });
    // Uppfæra aðeins ef enginn hefur breytt röðinni síðan hún var lesin (sama regla og 386). Týnist svarið við okkar eigin vistun
    // þekkist hún á tímanum sem við sendum, svo næsta tilraun heldur áfram í stað þess að kenna annarri vél um.
    async function uppfaeraRod(tafla, gildi, timi) {
      const sent = state.sent = (state.sent || []).concat(Date.parse(gildi[timi]));
      for (let i = 0; i < 2; i++) {
        const r = await sb.from(tafla).update(gildi).eq('id', state.row.id).eq('updated_at', state.row.updated_at).select('*');
        if (r.error) throw r.error;
        if (r.data && r.data[0]) { state.row = r.data[0]; state.sent = []; return; }
        const n = await sb.from(tafla).select('*').eq('id', state.row.id).maybeSingle();
        if (n.error) throw n.error;
        if (!n.data || !sent.includes(Date.parse(n.data[timi]))) break;
        state.row = n.data;
      }
      throw annadEintak('Skýrslunni var breytt annars staðar eftir að hún var opnuð hér.');
    }

    async function saveDraft(markInProgress) {
      if (!state.opid) { toast('⚠ Skýrslan er ekki opin — sæktu hana aftur fyrst'); return; }
      if (state.vistar) { toast('⏳ Vistun er í gangi, reyndu aftur eftir augnablik'); return; }
      state.vistar = true;
      const saveBtn = sheet.querySelector('#_ks-save');
      saveBtn.textContent = '⏳ Vista…'; saveBtn.disabled = true;
      let iBid = '';   // stillingar sem þjónninn tók ekki við: 85 geymir þær í biðröð og reynir aftur
      try {
        if (state.bill) commitBillModel(it.kerfi, co, state, state.bill);
        if (it.kerfi === 'bruna') {
          const d = state.d;
          d.abend = (bodyEl.querySelector('#_ks-abend') || {}).value || '';
          d.samantekt = (bodyEl.querySelector('#_ks-sam') || {}).value || '';
          d.meta = d.meta || {};
          d.meta.dags = (bodyEl.querySelector('#_ks-dags') || {}).value || idag();
          d.meta.madur = (bodyEl.querySelector('#_ks-madur') || {}).value || madurBruna();
          if ((!state.row || state.row.status !== 'final') && window.BrunakerfiSjalf) BrunakerfiSjalf.fylgja(d);   // 595: textinn semst úr skýrslunni þar til honum er breytt
          if (!state.row && window.BrunakerfiSkyrsla && typeof BrunakerfiSkyrsla.stofnaDrog === 'function') {
            // stofnaDrog skilar drögunum sem fyrir eru séu þau til. Séu þau auð höldum við áfram í þeim, annars á notandinn valið.
            const stRes = await BrunakerfiSkyrsla.stofnaDrog(co);
            const { data: ex, error } = await sb.from('brunakerfi_skyrslur').select('*').eq('id', stRes.id).maybeSingle();
            if (error) throw error;
            if (!ex) throw new Error('drögin fundust ekki');
            if (hefurEfni(ex.data)) throw annadEintak('Drög að skýrslu ársins eru þegar til og voru ekki opin hér.');
            state.row = ex; if (ex.uttekt_nr && !d.meta.nr) d.meta.nr = ex.uttekt_nr;
          }
          if (state.row) {
            await uppfaeraRod('brunakerfi_skyrslur', { data: d, updated_at: new Date().toISOString() }, 'updated_at');
          } else {
            const { data, error } = await sb.from('brunakerfi_skyrslur').insert({ fyrirtaeki_id: it.fid, year: cy, status: 'draft', data: d, updated_at: new Date().toISOString() }).select('*');
            if (error) throw error; if (data && data[0]) state.row = data[0];
          }
          if (markInProgress) {
            // AÐEINS reitirnir sem breytast hjá þessu félagi (24.12.2026): allt kortið úr flipanum skrifaði gamalt yfir hin félögin
            if (!(await AppSettings.save({ brunakerfi_customers: { [String(it.fid)]: { co_id: it.fid, in_progress_year: (state.row && Number(state.row.year)) || cy } } }))) iBid = '✓ Drögin vistuð. Merkingin „í vinnslu" bíður sambands og fer sjálfkrafa';
            it.vinnsla = true;
          }
        } else if (it.kerfi === 'uda') {
          const sk = state.vf.skodanir[state.k];
          sk.dags = (bodyEl.querySelector('#_ks-dags') || {}).value || idag();
          sk.madur = (bodyEl.querySelector('#_ks-madur') || {}).value || madur();
          sk.nota = (bodyEl.querySelector('#_ks-nota') || {}).value || '';
          sk.vistad = new Date().toISOString(); sk.af = madur() || 'sími';
          if (markInProgress) { state.vf.in_progress_year = parseInt(state.k, 10) || cy; it.vinnsla = true; }
          if (await AppSettings.save({ vatnsudakerfi_vinnuform: { [String(it.fid)]: vinnuformPatch(state) } })) { state.fyrir = JSON.parse(JSON.stringify(state.vf)); delete _grunnur["vatnsudakerfi_vinnuform|" + it.fid]; }
          else { iBid = I_BID; _grunnur["vatnsudakerfi_vinnuform|" + it.fid] = state.fyrir; }
          _asCache.vatnsudakerfi_vinnuform = Object.assign({}, _asCache.vatnsudakerfi_vinnuform, { [String(it.fid)]: state.vf });
        } else if (it.kerfi === 'stigl') {
          const sk = state.vf.skodanir[state.k];
          sk.dags = (bodyEl.querySelector('#_ks-dags') || {}).value || idag();
          sk.madur = (bodyEl.querySelector('#_ks-madur') || {}).value || madur();
          sk.nota = (bodyEl.querySelector('#_ks-nota') || {}).value || '';
          sk.vistad = new Date().toISOString(); sk.af = madur() || 'sími';
          if (Array.isArray(sk.uttok) && sk.uttok.length) {
            state.vf.kerfi.uttok_stadir = sk.uttok.map(u => String(u.st || '').trim()).filter(Boolean);
          }
          if (markInProgress) { state.vf.in_progress_year = parseInt(state.k, 10) || cy; it.vinnsla = true; }
          if (await AppSettings.save({ stigleidsla_vinnuform: { [String(it.fid)]: vinnuformPatch(state) } })) { state.fyrir = JSON.parse(JSON.stringify(state.vf)); delete _grunnur["stigleidsla_vinnuform|" + it.fid]; }
          else { iBid = I_BID; _grunnur["stigleidsla_vinnuform|" + it.fid] = state.fyrir; }
          _asCache.stigleidsla_vinnuform = Object.assign({}, _asCache.stigleidsla_vinnuform, { [String(it.fid)]: state.vf });
        } else if (it.kerfi === 'slokk') {
          const d = state.d;
          d.haus = d.haus || {};
          d.haus.dags = (bodyEl.querySelector('#_ks-dags') || {}).value || idag();
          d.haus.madur = (bodyEl.querySelector('#_ks-madur') || {}).value || madur();
          d.annad = (bodyEl.querySelector('#_ks-nota') || {}).value || '';
          const payload = {
            data: d,
            kostnadur: state.kost,
            dags_skodunar: d.haus.dags,
            dags_urbota: d.haus.dagsurb || null,
            skodunarmadur: d.haus.madur || null,
            skodad_at: new Date().toISOString(),
            status: (state.row && state.row.status === 'final') ? 'final' : 'draft',
            updated_by: madur() || 'sími'
          };
          if (state.row) {
            await uppfaeraRod('slokkvikerfi_skodanir', payload, 'skodad_at');
          } else {
            state.sent = (state.sent || []).concat(Date.parse(payload.skodad_at));
            const { data, error } = await sb.from('slokkvikerfi_skodanir').insert(Object.assign({ kerfi_id: it.kerfi_id, fyrirtaeki_id: it.fid, ar: cy, umferd: state.umferd }, payload)).select('*');
            if (error && String(error.code) === '23505') {   // unique(kerfi_id, ar, umferd): skoðun ársins er þegar til — okkar eigin (svarið týndist) eða annars
              const n = await sb.from('slokkvikerfi_skodanir').select('*').eq('kerfi_id', it.kerfi_id).eq('ar', cy).eq('umferd', state.umferd).maybeSingle();
              if (n.error) throw n.error;
              if (!n.data || !state.sent.includes(Date.parse(n.data.skodad_at))) throw annadEintak('Skoðun ársins er þegar til og var ekki opin hér.');
              state.row = n.data; await uppfaeraRod('slokkvikerfi_skodanir', payload, 'skodad_at');
            } else if (error) throw error;
            else if (data && data[0]) state.row = data[0];
          }
          if (markInProgress) it.vinnsla = true;
        }
        const vb = sheet.querySelector('#_ks-vinn');
        if (vb && it.vinnsla) { vb.classList.add('is-on'); vb.textContent = '✓ Í vinnslu ' + ((state.row && Number(state.row.year || state.row.ar)) || parseInt(state.k, 10) || cy); }
        toast(iBid ? iBid : markInProgress ? '✓ Drög, vörur & tími vistuð — merkt í vinnslu' : '✓ Drög, vörur & tími vistuð');
        const root = document.getElementById('_ks-root'); if (root) renderList(root);
      } catch (err) {
        if (err && err.annadEintak) {
          if (window.confirm(err.message + '\n\nSækja þá útgáfu? Það sem er skráð á þetta blað fer þá ekki með.\n\n„Hætta við" heldur blaðinu opnu, óvistuðu.')) { sheet.remove(); openSheet(it); }
          else toast('⚠ Ekki vistað');
        } else toast('⚠ Villa við vistun: ' + ((err && err.message) || err) + ' — blaðið er enn opið, reyndu aftur');
      } finally {
        state.vistar = false;
        saveBtn.textContent = '💾 Vista drög'; saveBtn.disabled = false;
      }
    }

    sheet.querySelector('#_ks-save').addEventListener('click', () => saveDraft(false));
    sheet.querySelector('#_ks-vinn').addEventListener('click', () => saveDraft(true));
  }

  /* ── 4 FORM-SMÍÐAR (FULLUR VINNUHAMUR) ──────────────────────────────────── */
  function metaCardHtml(st, dags, skodunarmadur) {
    const dg = dags || idag();
    const md = (skodunarmadur && skodunarmadur !== 'Elías') ? skodunarmadur : madur();
    const sum = [fmtSidast(dg) || dg, md].filter(Boolean).join(' · ');
    return '<div class="_ks-box' + (isCol(st, 'meta') ? ' _collapsed' : '') + '" data-sec="meta">' +
      secHdr('📅 SKOÐUN', 'light', '<span id="_ks-meta-sum" style="font:600 11px ' + MONO + ';color:#64748b;white-space:nowrap">' + esc(sum) + '</span>') +
      '<div class="_ks-bbody" style="padding:10px 12px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px">' +
        '<div style="min-width:0"><div class="_ks-lbl">DAGSETNING</div><input id="_ks-dags" type="date" class="_ks-field" style="min-width:0" value="' + esc(dg) + '"></div>' +
        '<div style="min-width:0"><div class="_ks-lbl">SKOÐUNARMAÐUR</div><input id="_ks-madur" type="text" list="_ks-emp-dl" class="_ks-field" style="min-width:0" value="' + esc(md) + '" placeholder="Brynjar">' +
          '<datalist id="_ks-emp-dl">' + folkid().map(n => '<option value="' + esc(n) + '">').join('') + '</datalist>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  // 1. 🔥 BRUNAVIÐVÖRUNARKERFI — 100% Vinnuhamur (273)
  function renderBruna(bodyEl, km, st) {
    const d = st.d;
    const openBun = st.openBun || (st.openBun = new Set());
    const stod = d.stod || (d.stod = { gerd: 'Rása', checks: [] });
    const raf = d.raf || (d.raf = {});
    const hljod = d.hljod || (d.hljod = []);
    const aths = d.aths || (d.aths = []);
    const bunTot = d.bunadur.reduce((s, r) => s + (r.hidden ? 0 : (+r.iLagi || 0)), 0);
    const stDone = stod.checks.filter(c => !!c.st).length;

    bodyEl.innerHTML = metaCardHtml(st, d.meta && d.meta.dags, d.meta && d.meta.madur) +
      (window.BrunakerfiTeikn && st.fid ? BrunakerfiTeikn.takki(st.fid, 'bk593-rond') : '') +   // 593: haka við skynjarana á teikningunni
      // Búnaður (iLagi + ekki / vantar / nytt)
      '<div class="_ks-box' + (isCol(st, 'br_bun') ? ' _collapsed' : '') + '" data-sec="br_bun">' +
        secHdr('🔥 Búnaður (Í lagi · Gallar · Nýtt)' + (bunTot > 0 ? ' <small style="font-family:' + MONO + ';font-size:11px;opacity:.85">· ' + bunTot + ' stk</small>' : ''), km.bg) +
        '<div class="_ks-bbody">' +
        d.bunadur.map((r, i) => {
          if (r.hidden) return '';
          const hasExtra = (+r.ekki || 0) > 0 || (+r.vantar || 0) > 0 || (+r.nytt || 0) > 0;
          const isOpen = openBun.has(i) || hasExtra;
          const subStep = (fld, lbl, col) =>
            '<div style="text-align:center"><div style="font:700 9px ' + MONO + ';color:' + col + ';margin-bottom:2px">' + lbl + '</div>' +
            '<div class="_ks-cnt" style="width:100%;justify-content:space-between">' +
              '<button type="button" style="width:28px;height:28px;font-size:15px" data-bfld="' + fld + '" data-bi="' + i + '" data-d="-1">−</button>' +
              '<b style="min-width:22px;font-size:12.5px">' + (+r[fld] || 0) + '</b>' +
              '<button type="button" style="width:28px;height:28px;font-size:15px" data-bfld="' + fld + '" data-bi="' + i + '" data-d="1">+</button>' +
            '</div></div>';
          return '<div class="_ks-step">' +
            '<div style="min-width:0;cursor:pointer" data-btog="' + i + '">' +
              '<div style="font:600 13px ' + SANS + ';color:#0f172a">' + esc(r.label) + ' <span style="font:600 10.5px ' + MONO + ';color:#64748b">' + (isOpen ? '▴' : '▾') + '</span></div>' +
              '<div style="font:500 10.5px ' + MONO + ';color:#64748b">Ekki · Vantar · Nýtt</div>' +
            '</div>' +
            '<div class="_ks-cnt"><button type="button" data-bfld="iLagi" data-bi="' + i + '" data-d="-1">−</button><b>' + (+r.iLagi || 0) + '</b><button type="button" data-bfld="iLagi" data-bi="' + i + '" data-d="1">+</button></div>' +
            (isOpen ? '<div class="_ks-substep">' + subStep('ekki', 'EKKI Í LAGI', '#b91c1c') + subStep('vantar', 'VANTAR', '#b45309') + subStep('nytt', 'ÞAR AF NÝTT', '#1d4ed8') + '</div>' : '') +
          '</div>';
        }).join('') +
        '</div>' +
      '</div>' +

      // Stjórnstöð (7 tékk + upplýsingar um stöð)
      '<div class="_ks-box' + (isCol(st, 'br_stod') ? ' _collapsed' : '') + '" data-sec="br_stod">' +
        secHdr('⚡ Stjórnstöð (' + stDone + '/' + stod.checks.length + ')', km.bg, '<button type="button" id="_ks-ball">✓ Öll</button>') +
        '<div class="_ks-bbody">' +
        '<div style="padding:8px 11px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;background:#f8fafc;border-bottom:1px solid #e2e8f0">' +
          '<div><div class="_ks-lbl">Gerð</div><select id="_ks-st-gerd" class="_ks-field" style="height:32px;padding:0 6px;font-size:12px"><option value="Rása"' + (stod.gerd !== 'Slaufu' ? ' selected' : '') + '>Rása</option><option value="Slaufu"' + (stod.gerd === 'Slaufu' ? ' selected' : '') + '>Slaufu</option></select></div>' +
          '<div><div class="_ks-lbl">Fjöldi rása/sl.</div><input type="text" id="_ks-st-fj" class="_ks-field" style="height:32px" value="' + esc(stod.fjoldi || '') + '"></div>' +
          '<div><div class="_ks-lbl">Tegund stöðvar</div><input type="text" id="_ks-st-teg" class="_ks-field" style="height:32px" value="' + esc(stod.tegund || '') + '"></div>' +
        '</div>' +
        stod.checks.map((c, i) =>
          '<div class="_ks-chkrow"><div class="lbl">' + esc(c.label) + '</div><div class="_ks-btns">' +
          '<button type="button" class="_ks-b ok' + (c.st === 'ok' ? ' on' : '') + '" data-sci="' + i + '" data-v="ok">✓</button>' +
          '<button type="button" class="_ks-b ath' + (c.st === 'fail' ? ' on' : '') + '" data-sci="' + i + '" data-v="fail">⚠</button></div></div>'
        ).join('') +
        '</div>' +
      '</div>' +

      // Rafhlöður & Hljóðstyrksmælingar
      '<div class="_ks-box' + (isCol(st, 'br_raf') ? ' _collapsed' : '') + '" data-sec="br_raf">' +
        secHdr('🔋 RAFHLÖÐUR Í STÖÐ', 'light', raf.staerd ? '<span style="font:600 11px ' + MONO + ';color:#64748b">' + esc(raf.staerd + ' Ah') + '</span>' : '') +
        '<div class="_ks-bbody" style="padding:10px 11px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px">' +
          '<div><div class="_ks-lbl">Stærð (Ah)</div><input type="text" class="_ks-field" data-raf="staerd" value="' + esc(raf.staerd || '') + '"></div>' +
          '<div><div class="_ks-lbl">Árgerð</div><input type="text" class="_ks-field" data-raf="argerd" value="' + esc(raf.argerd || '') + '"></div>' +
          '<div><div class="_ks-lbl">Spenna (V)</div><input type="text" class="_ks-field" data-raf="spenna" value="' + esc(raf.spenna || '') + '"></div>' +
          '<div><div class="_ks-lbl">Hleðsla (%)</div><input type="text" class="_ks-field" data-raf="pct" value="' + esc(raf.pct ?? '100') + '"></div>' +
          '<div><div class="_ks-lbl">Straumur I1 / I2</div><input type="text" class="_ks-field" data-raf="i1" placeholder="I1" value="' + esc(raf.i1 || '') + '"></div>' +
          '<div><div class="_ks-lbl">Áætl. ending (mán)</div><input type="text" class="_ks-field" data-raf="ending" value="' + esc(raf.ending ?? '12') + '"></div>' +
        '</div>' +
      '</div>' +

      '<div class="_ks-box' + (isCol(st, 'br_hljod') ? ' _collapsed' : '') + '" data-sec="br_hljod">' +
        secHdr('🔊 HLJÓÐSTYRKSMÆLINGAR (dB)', 'light') +
        '<div class="_ks-bbody">' + hljod.map((h, i) =>
          '<div class="_ks-chkrow"><div class="lbl">' + esc(h.label) + '</div>' +
          '<input type="text" inputmode="decimal" class="_ks-field" style="width:58px;height:34px;text-align:center" placeholder="dB" data-hdb="' + i + '" value="' + esc(h.db || '') + '">' +
          '<div class="_ks-btns"><button type="button" class="_ks-b ok' + (h.st === 'ok' ? ' on' : '') + '" data-hst="' + i + '" data-v="ok">✓</button>' +
          '<button type="button" class="_ks-b ath' + (h.st === 'fail' ? ' on' : '') + '" data-hst="' + i + '" data-v="fail">⚠</button></div></div>'
        ).join('') + '</div>' +
      '</div>' +

      // Sundurliðaðar athugasemdir (aths[]) + Ábendingar & Samantekt
      '<div class="_ks-box' + (isCol(st, 'br_ath') ? ' _collapsed' : '') + '" data-sec="br_ath">' +
        secHdr('⚠️ ATHUGASEMDIR & ÁBENDINGAR (' + aths.length + ')', 'light', '<button type="button" id="_ks-add-ath">＋ Athugasemd</button>') +
        '<div class="_ks-bbody" style="padding:10px 11px;display:flex;flex-direction:column;gap:8px">' +
          (aths.length ? aths.map((a, idx) =>
            '<div style="padding:8px;border-radius:9px;background:#fffbeb;border:1px solid #fde68a;display:flex;flex-direction:column;gap:5px">' +
              '<div style="display:grid;grid-template-columns:26px minmax(0,1fr) minmax(0,1fr);gap:5px;align-items:center">' +
                '<button type="button" class="_ks-bdel" data-adel="' + idx + '">✕</button>' +
                '<select class="_ks-field" style="height:31px;font-size:12px" data-af="fl" data-ai="' + idx + '">' + BRUNA_FL_SELECT.map(f => '<option' + (a.fl === f ? ' selected' : '') + '>' + esc(f) + '</option>').join('') + '</select>' +
                '<select class="_ks-field" style="height:31px;font-size:12px" data-af="teg" data-ai="' + idx + '">' + BRUNA_TEG_LIST.map(t => '<option' + (a.teg === t ? ' selected' : '') + '>' + esc(t) + '</option>').join('') + '</select>' +
              '</div>' +
              '<div style="display:grid;grid-template-columns:80px minmax(0,1fr);gap:5px">' +
                '<input type="text" class="_ks-field" style="height:31px;font-size:12px" placeholder="Nr./rás" data-af="numer" data-ai="' + idx + '" value="' + esc(a.numer || '') + '">' +
                '<input type="text" class="_ks-field" style="height:31px;font-size:12px" placeholder="Svæði / rými" data-af="svaedi" data-ai="' + idx + '" value="' + esc(a.svaedi || '') + '">' +
              '</div>' +
              '<input type="text" class="_ks-note" placeholder="Nánari lýsing…" data-af="lysing" data-ai="' + idx + '" value="' + esc(a.lysing || '') + '">' +
            '</div>'
          ).join('') : '') +
          '<div class="_ks-lbl" style="margin-top:2px">ÁBENDINGAR & SAMANTEKT</div>' +
          '<textarea id="_ks-abend" class="_ks-ta" placeholder="Ábendingar sem eiga að koma fram…">' + esc(d.abend || '') + '</textarea>' +
          '<textarea id="_ks-sam" class="_ks-ta" placeholder="Samantekt skoðunar…">' + esc(d.samantekt || '') + '</textarea>' +
        '</div>' +
      '</div>';

    const keepMeta = () => {
      d.meta = d.meta || {};
      const dg = bodyEl.querySelector('#_ks-dags'), md = bodyEl.querySelector('#_ks-madur');
      if (dg) d.meta.dags = dg.value;
      if (md) d.meta.madur = md.value;
      const ab = bodyEl.querySelector('#_ks-abend'), sm = bodyEl.querySelector('#_ks-sam');
      if (ab) d.abend = ab.value;
      if (sm) d.samantekt = sm.value;
    };
    st.geyma = keepMeta;

    bodyEl.querySelectorAll('[data-btog]').forEach(el => el.addEventListener('click', () => {
      keepMeta();
      const i = +el.dataset.btog;
      if (openBun.has(i)) openBun.delete(i); else openBun.add(i);
      renderBruna(bodyEl, km, st);
    }));
    bodyEl.querySelectorAll('[data-bfld]').forEach(b => b.addEventListener('click', () => {
      keepMeta();
      const i = +b.dataset.bi, fld = b.dataset.bfld, delta = +b.dataset.d;
      d.bunadur[i][fld] = Math.max(0, (+d.bunadur[i][fld] || 0) + delta);
      renderBruna(bodyEl, km, st);
      if (st.onBillSync) st.onBillSync();
    }));
    bodyEl.querySelector('#_ks-st-gerd').addEventListener('change', e => { stod.gerd = e.target.value; });
    bodyEl.querySelector('#_ks-st-fj').addEventListener('input', e => { stod.fjoldi = e.target.value; });
    bodyEl.querySelector('#_ks-st-teg').addEventListener('input', e => { stod.tegund = e.target.value; });
    bodyEl.querySelectorAll('[data-sci]').forEach(b => b.addEventListener('click', () => {
      keepMeta();
      const i = +b.dataset.sci, v = b.dataset.v;
      stod.checks[i].st = stod.checks[i].st === v ? '' : v;
      renderBruna(bodyEl, km, st);
    }));
    bodyEl.querySelector('#_ks-ball').addEventListener('click', () => {
      keepMeta();
      if (st.collapsed) st.collapsed.delete('br_stod');
      stod.checks.forEach(c => { c.st = 'ok'; });
      renderBruna(bodyEl, km, st);
    });
    bodyEl.querySelectorAll('[data-raf]').forEach(inp => inp.addEventListener('input', () => { raf[inp.dataset.raf] = inp.value; }));
    bodyEl.querySelectorAll('[data-hdb]').forEach(inp => inp.addEventListener('input', () => { hljod[+inp.dataset.hdb].db = inp.value; }));
    bodyEl.querySelectorAll('[data-hst]').forEach(b => b.addEventListener('click', () => {
      keepMeta();
      const i = +b.dataset.hst, v = b.dataset.v;
      hljod[i].st = hljod[i].st === v ? '' : v;
      renderBruna(bodyEl, km, st);
    }));
    bodyEl.querySelector('#_ks-add-ath').addEventListener('click', () => {
      keepMeta();
      if (st.collapsed) st.collapsed.delete('br_ath');
      aths.push({ fl: 'Reykskynjarar', numer: '', svaedi: '', teg: 'Vantar', lysing: '' });
      renderBruna(bodyEl, km, st);
    });
    bodyEl.querySelectorAll('[data-adel]').forEach(b => b.addEventListener('click', () => {
      keepMeta();
      aths.splice(+b.dataset.adel, 1);
      renderBruna(bodyEl, km, st);
    }));
    bodyEl.querySelectorAll('[data-af]').forEach(el => {
      const ev = el.tagName === 'SELECT' ? 'change' : 'input';
      el.addEventListener(ev, () => { aths[+el.dataset.ai][el.dataset.af] = el.value; });
    });
  }

  // 2. 💧 ÚÐAKERFI — 100% Vinnuform (539)
  function renderUda(bodyEl, km, st, onPeriodChange) {
    const vf = st.vf;
    const sk = vf.skodanir[st.k]; if (!sk.atridi) sk.atridi = {};
    const cy = arNu();
    const tidni = Number(vf.tidni) || 4;
    const periodsFor = t => t === 1 ? [String(cy)]
      : t === 2 ? [cy + '-H1', cy + '-H2']
      : t === 12 ? Array.from({ length: 12 }, (_, i) => cy + '-M' + String(i + 1).padStart(2, '0'))
      : [cy + '-Q1', cy + '-Q2', cy + '-Q3', cy + '-Q4'];
    const periods = periodsFor(tidni);
    if (!periods.includes(st.k)) periods.unshift(st.k);   // ólokið tímabil fyrra árs (fyrraTimabil)
    const doneCnt = UDA_ATRIDI.filter(a => sk.atridi[a[0]] === 'ok' || sk.atridi[a[0]] === 'ath').length;

    bodyEl.innerHTML = metaCardHtml(st, sk.dags, sk.madur) +
      '<div class="_ks-box' + (isCol(st, 'ud_cfg') ? ' _collapsed' : '') + '" data-sec="ud_cfg">' +
        secHdr('⚙️ TÍÐNI, TÍMABIL & ÚÐASTÚTAR', 'light', '<span style="font:600 11px ' + MONO + ';color:#64748b">' + esc(st.k) + (vf.einingar ? ' · ' + esc(vf.einingar) + ' stútar' : '') + '</span>') +
        '<div class="_ks-bbody" style="padding:10px 12px;display:flex;flex-direction:column;gap:8px">' +
          (st.rawAth ? '<div style="padding:8px 10px;border-radius:8px;background:#f0fdfa;border:1px solid #99f6e4;font:600 12px ' + SANS + ';color:#0f766e">💧 <b>Kerfi:</b> ' + esc(st.rawAth) + '</div>' : '') +
          '<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px">' +
            '<div><div class="_ks-lbl">TÍÐNI</div><select id="_ks-u-tid" class="_ks-field" style="padding:0 6px;font-size:12px">' +
              [[1, '1× á ári'], [2, '2× á ári'], [4, '4× ársfj.'], [12, '12× mán.']].map(t => '<option value="' + t[0] + '"' + (t[0] === tidni ? ' selected' : '') + '>' + t[1] + '</option>').join('') +
            '</select></div>' +
            '<div><div class="_ks-lbl">TÍMABIL</div><select id="_ks-u-per" class="_ks-field" style="padding:0 6px;font-size:12px">' +
              periods.map(p => '<option value="' + esc(p) + '"' + (p === st.k ? ' selected' : '') + '>' + esc(p) + '</option>').join('') +
            '</select></div>' +
            '<div><div class="_ks-lbl">ÚÐASTÚTAR</div><input id="_ks-u-ein" type="number" inputmode="numeric" class="_ks-field" value="' + esc(vf.einingar ?? '') + '" placeholder="Stk"></div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="_ks-box' + (isCol(st, 'ud_gat') ? ' _collapsed' : '') + '" data-sec="ud_gat">' +
        secHdr('💧 Gátlisti (' + esc(st.k) + ' · ' + doneCnt + '/' + UDA_ATRIDI.length + ')', km.bg, '<button type="button" id="_ks-uall">✓ Öll í lagi</button>') +
        '<div class="_ks-bbody">' +
        UDA_ATRIDI.map((a, i) => {
          const v = sk.atridi[a[0]] || '';
          return '<div class="_ks-chkrow"><div class="lbl">' + (i + 1) + '. ' + esc(a[1]) + '</div><div class="_ks-btns">' +
            '<button type="button" class="_ks-b ok' + (v === 'ok' ? ' on' : '') + '" data-ua="' + a[0] + '" data-v="ok">✓</button>' +
            '<button type="button" class="_ks-b ath' + (v === 'ath' ? ' on' : '') + '" data-ua="' + a[0] + '" data-v="ath">⚠</button></div></div>';
        }).join('') +
        '</div>' +
      '</div>' +
      '<div class="_ks-box' + (isCol(st, 'ud_ath') ? ' _collapsed' : '') + '" data-sec="ud_ath">' +
        secHdr('📝 ATHUGASEMD / ÚRBÆTUR', 'light') +
        '<div class="_ks-bbody" style="padding:10px 12px">' +
          '<textarea id="_ks-nota" class="_ks-ta" placeholder="Athugasemdir, úrbætur, varahlutir…">' + esc(sk.nota || '') + '</textarea>' +
        '</div>' +
      '</div>';

    const keep = () => {
      sk.dags = (bodyEl.querySelector('#_ks-dags') || {}).value || sk.dags;
      sk.madur = (bodyEl.querySelector('#_ks-madur') || {}).value || sk.madur;
      sk.nota = (bodyEl.querySelector('#_ks-nota') || {}).value || '';
    };
    bodyEl.querySelector('#_ks-u-ein').addEventListener('input', e => { vf.einingar = e.target.value ? Number(e.target.value) : null; });
    bodyEl.querySelector('#_ks-u-tid').addEventListener('change', e => {
      keep();
      vf.tidni = Number(e.target.value) || 4;
      const ps = periodsFor(vf.tidni);
      const q = Math.floor(new Date().getMonth() / 3) + 1;
      const h = new Date().getMonth() < 6 ? 1 : 2;
      const def = vf.tidni === 1 ? String(cy) : vf.tidni === 2 ? (cy + '-H' + h) : vf.tidni === 12 ? (cy + '-M' + String(manNu()).padStart(2, '0')) : (cy + '-Q' + q);
      st.k = ps.includes(def) ? def : ps[0];
      if (!vf.skodanir[st.k]) vf.skodanir[st.k] = { dags: idag(), madur: madur(), atridi: {}, nota: '' };
      renderUda(bodyEl, km, st, onPeriodChange);
      if (onPeriodChange) onPeriodChange();
    });
    bodyEl.querySelector('#_ks-u-per').addEventListener('change', e => {
      keep();
      st.k = e.target.value;
      if (!vf.skodanir[st.k]) vf.skodanir[st.k] = { dags: idag(), madur: madur(), atridi: {}, nota: '' };
      renderUda(bodyEl, km, st, onPeriodChange);
      if (onPeriodChange) onPeriodChange();
    });
    bodyEl.querySelectorAll('[data-ua]').forEach(b => b.addEventListener('click', () => {
      keep();
      const k = b.dataset.ua, v = b.dataset.v;
      sk.atridi[k] = sk.atridi[k] === v ? '' : v;
      renderUda(bodyEl, km, st, onPeriodChange);
    }));
    bodyEl.querySelector('#_ks-uall').addEventListener('click', () => {
      keep();
      UDA_ATRIDI.forEach(a => { sk.atridi[a[0]] = 'ok'; });
      renderUda(bodyEl, km, st, onPeriodChange);
    });
  }

  // 3. 🚒 STIGLEIÐSLUR — 100% Vinnuform (543: kerfi + 12 atriði + úttök á hæðum + fjöldaskrá hæða + 5 ára þrýstiprófun)
  function renderStigl(bodyEl, km, st) {
    const kf = st.vf.kerfi || (st.vf.kerfi = { tegund: 'thurr' });
    const sk = st.vf.skodanir[st.k];
    if (!sk.atridi) sk.atridi = {};
    if (!Array.isArray(sk.uttok)) sk.uttok = [];
    if (!sk.prof) sk.prof = {};
    const doneCnt = STIGL_ATRIDI.filter(a => !!sk.atridi[a[0]]).length;

    bodyEl.innerHTML = metaCardHtml(st, sk.dags, sk.madur) +
      '<div class="_ks-box' + (isCol(st, 'st_teg') ? ' _collapsed' : '') + '" data-sec="st_teg">' +
        secHdr('🚒 TEGUND SKOÐUNAR', 'light', '<span style="font:600 11px ' + MONO + ';color:#64748b">' + (sk.teg === '5ara' ? '5 ára þrýstiprófun' : 'Árleg yfirferð') + '</span>') +
        '<div class="_ks-bbody" style="padding:8px 12px;display:flex;gap:6px">' +
          '<button type="button" class="_ks-b ok' + (sk.teg !== '5ara' ? ' on' : '') + '" style="flex:1" data-teg="arleg">Árleg yfirferð</button>' +
          '<button type="button" class="_ks-b ath' + (sk.teg === '5ara' ? ' on' : '') + '" style="flex:1" data-teg="5ara">5 ára þrýstiprófun</button>' +
        '</div>' +
      '</div>' +
      '<div class="_ks-box' + (isCol(st, 'st_kerfi') ? ' _collapsed' : '') + '" data-sec="st_kerfi">' +
        secHdr('⚙️ UPPLÝSINGAR UM KERFI', 'light', '<span style="font:600 11px ' + MONO + ';color:#64748b">' + (kf.tegund === 'blaut' ? 'Blaut' : 'Þurr') + ' · ' + (kf.fjoldi ?? 1) + ' stk</span>') +
        '<div class="_ks-bbody" style="padding:10px 11px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px">' +
          '<div><div class="_ks-lbl">Tegund</div><select id="_ks-st-k" class="_ks-field"><option value="thurr"' + (kf.tegund !== 'blaut' ? ' selected' : '') + '>Þurr stigleiðsla</option><option value="blaut"' + (kf.tegund === 'blaut' ? ' selected' : '') + '>Blaut stigleiðsla</option></select></div>' +
          '<div><div class="_ks-lbl">Fjöldi stigleiðslna</div><input type="number" class="_ks-field" data-kf="fjoldi" value="' + esc(kf.fjoldi ?? 1) + '"></div>' +
          '<div style="grid-column:1 / -1"><div class="_ks-lbl">Staðsetning inntaks og tæmingar</div><input type="text" class="_ks-field" data-kf="inntak" value="' + esc(kf.inntak || '') + '"></div>' +
          '<div><div class="_ks-lbl">Þvermál / tengigerð</div><input type="text" class="_ks-field" data-kf="tengi" value="' + esc(kf.tengi || '') + '"></div>' +
          '<div><div class="_ks-lbl">Þrýstingur á skilti (bör)</div><input type="text" class="_ks-field" data-kf="thrystingur" value="' + esc(kf.thrystingur || '') + '"></div>' +
          '<div style="grid-column:1 / -1"><div class="_ks-lbl">Síðasta þrýstiprófun</div><input type="date" class="_ks-field" data-kf="sidasta_prof" value="' + esc(kf.sidasta_prof || '') + '"></div>' +
        '</div>' +
      '</div>' +

      '<div class="_ks-box' + (isCol(st, 'st_gat') ? ' _collapsed' : '') + '" data-sec="st_gat">' +
        secHdr('🚒 Gátlisti (' + doneCnt + '/' + STIGL_ATRIDI.length + ')', km.bg, '<button type="button" id="_ks-sall">✓ Öll í lagi</button>') +
        '<div class="_ks-bbody">' +
        STIGL_ATRIDI.map((a, i) => {
          const v = sk.atridi[a[0]] || '';
          return '<div class="_ks-chkrow"><div class="lbl"><small>' + esc(a[1]) + '</small>' + (i + 1) + '. ' + esc(a[2]) + '</div><div class="_ks-btns">' +
            '<button type="button" class="_ks-b ok' + (v === 'ok' ? ' on' : '') + '" data-sa="' + a[0] + '" data-v="ok">✓</button>' +
            '<button type="button" class="_ks-b ath' + (v === 'ath' ? ' on' : '') + '" data-sa="' + a[0] + '" data-v="ath">⚠</button>' +
            '<button type="button" class="_ks-b na' + (v === 'na' ? ' on' : '') + '" data-sa="' + a[0] + '" data-v="na">—</button></div></div>';
        }).join('') +
        '</div>' +
      '</div>' +

      // Úttök á hæðum + fjöldaskráning hæða
      '<div class="_ks-box' + (isCol(st, 'st_uttok') ? ' _collapsed' : '') + '" data-sec="st_uttok">' +
        secHdr('🚪 Úttök á hæðum (' + sk.uttok.length + ')', km.bg,
          (sk.uttok.length ? '<button type="button" id="_ks-u-allok">✓ Öll OK</button>' : '') +
          '<button type="button" id="_ks-u-add">＋ Úttak</button>') +
        '<div class="_ks-bbody">' +
        '<div style="padding:8px 11px;background:#f8fafc;border-bottom:1px solid #e2e8f0;display:flex;align-items:center;gap:6px;flex-wrap:wrap">' +
          '<span style="font:700 10px ' + MONO + ';color:#64748b">HÆÐIR:</span>' +
          '<input type="number" inputmode="numeric" id="_ks-h-fra" class="_ks-field" style="width:54px;height:31px;text-align:center" value="1" aria-label="Frá hæð">' +
          '<span style="color:#64748b;font-weight:700">–</span>' +
          '<input type="number" inputmode="numeric" id="_ks-h-til" class="_ks-field" style="width:58px;height:31px;text-align:center" placeholder="t.d. 6" aria-label="Til hæðar">' +
          '<button type="button" class="_ks-pillbtn" id="_ks-h-fill" style="height:31px;font-size:11.5px">＋ Bæta við hæðum</button>' +
        '</div>' +
        (sk.uttok.length ? sk.uttok.map((u, idx) =>
          '<div class="_ks-chkrow" style="flex-wrap:wrap">' +
            '<button type="button" class="_ks-bdel" data-udel="' + idx + '">✕</button>' +
            '<input type="text" class="_ks-field" style="flex:1;min-width:110px;height:34px" placeholder="t.d. 2. hæð" data-uf="st" data-ui="' + idx + '" value="' + esc(u.st || '') + '">' +
            '<div class="_ks-btns">' +
              '<button type="button" class="_ks-b ok' + (u.v === 'ok' ? ' on' : '') + '" data-uv="ok" data-ui="' + idx + '">✓</button>' +
              '<button type="button" class="_ks-b ath' + (u.v === 'ath' ? ' on' : '') + '" data-uv="ath" data-ui="' + idx + '">⚠</button>' +
            '</div>' +
            '<input type="text" class="_ks-note" style="flex-basis:100%" placeholder="" data-uf="nota" data-ui="' + idx + '" value="' + esc(u.nota || '') + '">' +
          '</div>'
        ).join('') : '<div style="padding:10px 12px;color:#64748b;font:500 12px ' + SANS + '">Engin úttök skráð — sláðu inn hæðir (0 = jarðhæð, -1 = kjallari) eða ýttu á „＋ Úttak“.</div>') +
        '</div>' +
      '</div>' +

      // 5 ára þrýstiprófun
      (sk.teg === '5ara' ? (
        '<div class="_ks-box' + (isCol(st, 'st_prof') ? ' _collapsed' : '') + '" data-sec="st_prof">' +
          secHdr('🧪 5 ÁRA ÞRÝSTIPRÓFUN', 'light') +
          '<div class="_ks-bbody" style="padding:10px 12px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px">' +
            '<div><div class="_ks-lbl">Prófþrýstingur (bör)</div><input type="text" inputmode="decimal" class="_ks-field" data-pf="thr" value="' + esc(sk.prof.thr || '') + '"></div>' +
            '<div><div class="_ks-lbl">Tími (klst)</div><input type="text" inputmode="decimal" class="_ks-field" data-pf="timi" value="' + esc(sk.prof.timi || '') + '"></div>' +
            '<div><div class="_ks-lbl">Upphaf (bör)</div><input type="text" inputmode="decimal" class="_ks-field" data-pf="upphaf" value="' + esc(sk.prof.upphaf || '') + '"></div>' +
            '<div><div class="_ks-lbl">Lok (bör)</div><input type="text" inputmode="decimal" class="_ks-field" data-pf="lok" value="' + esc(sk.prof.lok || '') + '"></div>' +
            '<div><div class="_ks-lbl">Leki?</div><select class="_ks-field" data-pf="leki"><option value="">—</option><option value="nei"' + (sk.prof.leki === 'nei' ? ' selected' : '') + '>Nei</option><option value="ja"' + (sk.prof.leki === 'ja' ? ' selected' : '') + '>Já</option></select></div>' +
            '<div><div class="_ks-lbl">Pípulagningameistari</div><input type="text" class="_ks-field" data-pf="pipari" value="' + esc(sk.prof.pipari || '') + '"></div>' +
            '<div style="grid-column:1 / -1"><div class="_ks-lbl">Hvar lak (ef já)</div><input type="text" class="_ks-field" data-pf="hvar" value="' + esc(sk.prof.hvar || '') + '"></div>' +
          '</div>' +
        '</div>'
      ) : '') +

      '<div class="_ks-box' + (isCol(st, 'st_nid') ? ' _collapsed' : '') + '" data-sec="st_nid">' +
        secHdr('📋 NIÐURSTAÐA & ATHUGASEMDIR', 'light') +
        '<div class="_ks-bbody" style="padding:10px 12px;display:flex;flex-direction:column;gap:8px">' +
          '<div style="display:flex;gap:6px">' +
            '<button type="button" class="_ks-b ok' + (sk.nid === 'ok' ? ' on' : '') + '" style="flex:1" data-nid="ok">✓ Í lagi</button>' +
            '<button type="button" class="_ks-b ath' + (sk.nid === 'ath' ? ' on' : '') + '" style="flex:1" data-nid="ath">⚠ Athugasemdir</button>' +
            '<button type="button" class="_ks-b na' + (sk.nid === 'onothaef' ? ' on' : '') + '" style="flex:1" data-nid="onothaef">🚫 Ónothæf</button>' +
          '</div>' +
          '<div style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:end">' +
            '<div><div class="_ks-lbl">ÚRBÓTUM LOKIÐ FYRIR</div><input type="date" id="_ks-st-urbot" class="_ks-field" value="' + esc(sk.urbot || '') + '"></div>' +
            '<label style="display:flex;align-items:center;gap:6px;height:36px;font:600 12px ' + SANS + ';color:#334155;cursor:pointer"><input type="checkbox" id="_ks-st-afrit"' + (sk.afrit ? ' checked' : '') + '>Afrit til slökkviliðs</label>' +
          '</div>' +
          '<textarea id="_ks-nota" class="_ks-ta" placeholder="Athugasemd / úrbætur…">' + esc(sk.nota || '') + '</textarea>' +
        '</div>' +
      '</div>';

    const keep = () => {
      sk.dags = (bodyEl.querySelector('#_ks-dags') || {}).value || sk.dags;
      sk.madur = (bodyEl.querySelector('#_ks-madur') || {}).value || sk.madur;
      sk.nota = (bodyEl.querySelector('#_ks-nota') || {}).value || '';
      const ub = bodyEl.querySelector('#_ks-st-urbot'); if (ub) sk.urbot = ub.value;
      const af = bodyEl.querySelector('#_ks-st-afrit'); if (af) sk.afrit = !!af.checked;
    };
    bodyEl.querySelector('#_ks-st-k').addEventListener('change', e => { kf.tegund = e.target.value; });
    bodyEl.querySelector('#_ks-st-urbot').addEventListener('change', e => { sk.urbot = e.target.value; });
    bodyEl.querySelector('#_ks-st-afrit').addEventListener('change', e => { sk.afrit = !!e.target.checked; });
    bodyEl.querySelectorAll('[data-kf]').forEach(inp => inp.addEventListener('input', () => {
      kf[inp.dataset.kf] = inp.dataset.kf === 'fjoldi' ? (inp.value ? Number(inp.value) : 1) : inp.value;
      if (inp.dataset.kf === 'fjoldi' && st.onBillSync) st.onBillSync();
    }));
    bodyEl.querySelectorAll('[data-teg]').forEach(b => b.addEventListener('click', () => { keep(); sk.teg = b.dataset.teg; renderStigl(bodyEl, km, st); if (st.onBillSync) st.onBillSync(); }));
    bodyEl.querySelectorAll('[data-sa]').forEach(b => b.addEventListener('click', () => {
      keep();
      const k = b.dataset.sa, v = b.dataset.v;
      sk.atridi[k] = sk.atridi[k] === v ? '' : v;
      renderStigl(bodyEl, km, st);
    }));
    bodyEl.querySelector('#_ks-u-add').addEventListener('click', () => {
      keep();
      if (st.collapsed) st.collapsed.delete('st_uttok');
      sk.uttok.push({ st: (sk.uttok.length + 1) + '. hæð', v: 'ok', nota: '' });
      renderStigl(bodyEl, km, st);
      if (st.onBillSync) st.onBillSync();
    });
    const allOkBtn = bodyEl.querySelector('#_ks-u-allok');
    if (allOkBtn) allOkBtn.addEventListener('click', () => {
      keep();
      sk.uttok.forEach(u => { u.v = 'ok'; });
      renderStigl(bodyEl, km, st);
    });
    bodyEl.querySelector('#_ks-h-fill').addEventListener('click', () => {
      keep();
      const fra = parseInt((bodyEl.querySelector('#_ks-h-fra') || {}).value, 10);
      const til = parseInt((bodyEl.querySelector('#_ks-h-til') || {}).value, 10);
      if (!Number.isFinite(fra) || !Number.isFinite(til)) { toast('⚠ Sláðu inn Frá og Til hæð'); return; }
      const lo = Math.max(-5, Math.min(fra, til)), hi = Math.min(40, Math.max(fra, til));
      const existing = new Set(sk.uttok.map(u => String(u.st || '').trim().toLowerCase()));
      for (let h = lo; h <= hi; h++) {
        const lbl = h === 0 ? 'Jarðhæð' : h < 0 ? ('Kjallari ' + Math.abs(h)) : (h + '. hæð');
        if (!existing.has(lbl.toLowerCase())) sk.uttok.push({ st: lbl, v: 'ok', nota: '' });
      }
      renderStigl(bodyEl, km, st);
      if (st.onBillSync) st.onBillSync();
    });
    bodyEl.querySelectorAll('[data-udel]').forEach(b => b.addEventListener('click', () => { keep(); sk.uttok.splice(+b.dataset.udel, 1); renderStigl(bodyEl, km, st); if (st.onBillSync) st.onBillSync(); }));
    bodyEl.querySelectorAll('[data-uv]').forEach(b => b.addEventListener('click', () => {
      keep();
      const u = sk.uttok[+b.dataset.ui];
      if (u) u.v = u.v === b.dataset.uv ? '' : b.dataset.uv;
      renderStigl(bodyEl, km, st);
    }));
    bodyEl.querySelectorAll('[data-uf]').forEach(inp => inp.addEventListener('input', () => {
      const u = sk.uttok[+inp.dataset.ui]; if (u) u[inp.dataset.uf] = inp.value;
    }));
    bodyEl.querySelectorAll('[data-pf]').forEach(el => {
      const ev = el.tagName === 'SELECT' ? 'change' : 'input';
      el.addEventListener(ev, () => { sk.prof[el.dataset.pf] = el.value; });
    });
    bodyEl.querySelectorAll('[data-nid]').forEach(b => b.addEventListener('click', () => { keep(); sk.nid = sk.nid === b.dataset.nid ? '' : b.dataset.nid; renderStigl(bodyEl, km, st); }));
    bodyEl.querySelector('#_ks-sall').addEventListener('click', () => {
      keep();
      STIGL_ATRIDI.forEach(a => { sk.atridi[a[0]] = 'ok'; });
      renderStigl(bodyEl, km, st);
    });
  }

  // 4. 🛡️ SLÖKKVIKERFI — 100% Vinnublað (386: teg/stk + il/ek + athTxt + auk/eld + glósur)
  function renderSlokk(bodyEl, km, st) {
    const d = st.d;
    const kost = st.kost || (st.kost = {});
    const rowHtml = (hop, i, lbl, r, withMeta) => {
      const txt = r.athTxt != null ? r.athTxt : (typeof r.ath === 'string' ? r.ath : '');
      return '<div class="_ks-chkrow" style="flex-wrap:wrap">' +
        '<div class="lbl" style="min-width:140px">' + esc(lbl) +
          (withMeta ? (
            '<div style="display:grid;grid-template-columns:minmax(0,1fr) 56px;gap:4px;margin-top:4px">' +
              '<input type="text" class="_ks-field" style="height:28px;font-size:11.5px;padding:0 6px" placeholder="Tegund / gerð" data-sm="teg" data-hop="' + hop + '" data-i="' + i + '" value="' + esc(r.teg || '') + '">' +
              '<input type="text" inputmode="numeric" class="_ks-field" style="height:28px;font-size:11.5px;padding:0 6px;text-align:center" placeholder="Stk" data-sm="stk" data-hop="' + hop + '" data-i="' + i + '" value="' + esc(r.stk || '') + '">' +
            '</div>'
          ) : '') +
          '<input type="text" class="_ks-note" data-hop="' + hop + '" data-i="' + i + '" value="' + esc(txt) + '" aria-label="Athugasemd">' +
        '</div>' +
        '<div class="_ks-btns">' +
          '<button type="button" class="_ks-b ok' + (r.il ? ' on' : '') + '" data-sl="' + hop + '" data-i="' + i + '" data-v="il">✓</button>' +
          '<button type="button" class="_ks-b ath' + (r.ek ? ' on' : '') + '" data-sl="' + hop + '" data-i="' + i + '" data-v="ek">⚠</button>' +
        '</div></div>';
    };

    const slDone = SLOKK_BUNADUR.filter((_, i) => !!(d.bun[i] && (d.bun[i].il || d.bun[i].ek))).length;
    const vkDone = SLOKK_VOKTUN.filter((_, i) => !!(d.vok[i] && (d.vok[i].il || d.vok[i].ek))).length;
    bodyEl.innerHTML = metaCardHtml(st, d.haus && d.haus.dags, d.haus && d.haus.madur) +
      '<div class="_ks-box' + (isCol(st, 'sl_bun') ? ' _collapsed' : '') + '" data-sec="sl_bun">' +
        secHdr('🛡️ Búnaður slökkvikerfis (' + slDone + '/' + SLOKK_BUNADUR.length + ')', km.bg, '<button type="button" id="_ks-slall">✓ Öll í lagi</button>') +
        '<div class="_ks-bbody">' + SLOKK_BUNADUR.map((lbl, i) => rowHtml('bun', i, lbl, d.bun[i] || {}, true)).join('') + '</div>' +
      '</div>' +
      '<div class="_ks-box' + (isCol(st, 'sl_vok') ? ' _collapsed' : '') + '" data-sec="sl_vok">' +
        secHdr('🔔 Vöktun & virkni (' + vkDone + '/' + SLOKK_VOKTUN.length + ')', km.bg) +
        '<div class="_ks-bbody">' + SLOKK_VOKTUN.map((lbl, i) => rowHtml('vok', i, lbl, d.vok[i] || {}, false)).join('') + '</div>' +
      '</div>' +
      '<div class="_ks-box' + (isCol(st, 'sl_ath') ? ' _collapsed' : '') + '" data-sec="sl_ath">' +
        secHdr('📝 ATHUGASEMDIR & INNRI GLÓSUR', 'light') +
        '<div class="_ks-bbody" style="padding:10px 12px;display:flex;flex-direction:column;gap:8px">' +
          '<div class="_ks-lbl">ATHUGASEMDIR / ÚRBÆTUR (Í SKÝRSLU)</div>' +
          '<textarea id="_ks-nota" class="_ks-ta" placeholder="Aðrar athugasemdir á skýrslu…">' + esc(d.annad || '') + '</textarea>' +
          '<div class="_ks-lbl">INNRI GLÓSUR (AÐEINS FYRIR SKRIFSTOFU)</div>' +
          '<textarea id="_ks-glosur" class="_ks-ta" style="min-height:48px" placeholder="Innri minnispunktar…">' + esc(kost.glosur || '') + '</textarea>' +
        '</div>' +
      '</div>';

    const keep = () => {
      d.haus = d.haus || {};
      d.haus.dags = (bodyEl.querySelector('#_ks-dags') || {}).value || d.haus.dags;
      d.haus.madur = (bodyEl.querySelector('#_ks-madur') || {}).value || d.haus.madur;
      d.annad = (bodyEl.querySelector('#_ks-nota') || {}).value || '';
    };

    bodyEl.querySelectorAll('[data-sl]').forEach(b => b.addEventListener('click', () => {
      keep();
      const hop = b.dataset.sl, i = +b.dataset.i, v = b.dataset.v;
      const r = d[hop][i] || (d[hop][i] = {});
      if (v === 'il') { r.il = r.il ? '' : 'x'; if (r.il) r.ek = ''; }
      else { r.ek = r.ek ? '' : 'x'; if (r.ek) r.il = ''; }
      renderSlokk(bodyEl, km, st);
    }));
    bodyEl.querySelectorAll('[data-sm]').forEach(inp => inp.addEventListener('input', () => {
      const r = d[inp.dataset.hop][+inp.dataset.i] || (d[inp.dataset.hop][+inp.dataset.i] = {});
      r[inp.dataset.sm] = inp.value;
    }));
    bodyEl.querySelectorAll('._ks-note').forEach(inp => inp.addEventListener('input', () => {
      const r = d[inp.dataset.hop][+inp.dataset.i] || (d[inp.dataset.hop][+inp.dataset.i] = {});
      r.athTxt = inp.value;
      r.ath = !!inp.value.trim();
    }));
    bodyEl.querySelector('#_ks-glosur').addEventListener('input', e => { kost.glosur = e.target.value; });
    bodyEl.querySelector('#_ks-slall').addEventListener('click', () => {
      keep();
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

  let _faldar = [];
  async function show() {
    injectCss();
    const v = ensureView();
    document.querySelectorAll('[id^="view-"]').forEach(el => {
      if (el !== v && !_faldar.some(f => f[0] === el)) _faldar.push([el, el.style.display]);
      el.style.display = 'none'; el.classList.remove('active');
    });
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
    // show() faldi hinar síðurnar með style — án þessa stóðu þær faldar áfram þótt þær yrðu virkar
    _faldar.forEach(([el, d]) => { if (el.style.display === 'none') el.style.display = d; });
    _faldar = [];
    document.body.classList.remove('ks-active');
    document.documentElement.style.zoom = '';
  }

  function boot() {
    const h = (location.hash || '').replace(/^#/, '').toLowerCase();
    if (LOCKED || h === NAV_KEY) show();
  }
  window.addEventListener('hashchange', () => {
    const h = (location.hash || '').replace(/^#/, '').toLowerCase();
    if (LOCKED || h === NAV_KEY) show();
    else hide();
  });
  // 24.12.2026: flipinn „Kerfisskoðun" í aðalappinu (261 navTo → App.switchView) skilaði AUÐUM skjá — síðan opnaðist aðeins
  // af slóð. Nú svarar hún switchView eins og hin borðin, og víkur þegar önnur síða er valin (skiptin þar nota replaceState,
  // sem kveikir ekki hashchange, svo hlustarinn hér að ofan sér þau ekki).
  if (!LOCKED) {
    const opin = () => document.body.classList.contains('ks-active');
    (function hook() {
      if (!window.App || typeof App.switchView !== 'function') { setTimeout(hook, 200); return; }
      if (App.switchView.__ks553) return;
      const orig = App.switchView;
      const wrapped = function (v) {
        if (v === NAV_KEY) {
          if ((location.hash || '') === '#' + NAV_KEY) show(); else location.hash = NAV_KEY;
          return;
        }
        if (opin()) hide();
        return orig.apply(this, arguments);
      };
      for (const k in orig) { try { wrapped[k] = orig[k]; } catch (_) {} }
      wrapped.__ks553 = true;
      App.switchView = wrapped;
    })();
    document.addEventListener('click', (e) => {
      if (!opin()) return;
      const t = e.target && e.target.closest && e.target.closest('.vnav-btn,._app-tab');
      if (t && (t.dataset.view || t.dataset.k) !== NAV_KEY) hide();
    }, true);
  }
  if (LOCKED) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 120));
    else setTimeout(boot, 120);
  }

  window.KerfisskodunApp = { show, hide, reload: show };
  console.log('[patch-553] kerfisskodun: fullur vinnuhamur + handvirkar vörur/innkaup/vinnutími');
})();
/* === END 553 === */
