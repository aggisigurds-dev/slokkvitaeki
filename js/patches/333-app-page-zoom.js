/* === SÍÐUSTÆRÐ — hver síða á sína stærð í síma, vistuð á þjóninum (333) =====
 *
 * SAGA (stutt): 29.08–01.09.2026 voru −/+ fyrst viewport initial-scale (sama vél
 * og fingraklípan) og síðan CSS zoom á `.view.active` (efnið eitt, aldrei html —
 * html-zoom skildi eftir dauðan beige „frímerkis"-viewport). 26.09: grunnstækkun
 * á ÞjónustuVerkstæði (1,6). Klípan er áfram ósnert og sér um stækkunarglerið.
 *
 * 04.10.2026 — Agnar: „Þetta er búið að vera alveg endalaust vandamál. Er hægt að
 * setja einhvers konar stillingar svo ég geti stillt hverja síðu af og vistað" ·
 * „Kröfuyfirlit er nokkuð fínt" · „Teikningar lélegar" · „færa zoom takkann alveg
 * efst … sameinast hinu í header … setja inn í Stilla útlit. Default zoom per page"
 * · „sé samt alveg sér fyrir mobile view … að aðal desktop version fari ekki í rugl".
 *
 *   1. EIN tala fyrir allar síður dugði aldrei. Hver síða (og hver gluggi) á nú
 *      sína stærð. Talan er HLUTFALL AF RAUNSTÆRÐ — 100 % = letur eins og í
 *      venjulegu síma-appi — óháð Tölvusíðu-ham Chrome: virkt zoom = króm-
 *      hlutfall (353, ≈2,4 á S26) × talan. Sama tala gefur því sama útlit í
 *      símanum og í S26-rammanum á tölvunni (320).
 *   2. Vistað á þjóninn: AppSettings `simi_sidustaerd` = { simi:{<lykill>:{s,n,t}},
 *      tolva:{…} }. Sími og tölva hvor í sínu hólfi; tölvan les aldrei símahólfið.
 *      Venjuleg tölvusýn (ekki app, ekki Sími-hamur) fær ALDREI zoom.
 *   3. Síða sem hefur ekki verið stillt heldur gömlu stærðinni (staðbundna talan
 *      `app_page_zoom` × grunnur) — Kröfuyfirlit breytist ekki.
 *   4. Gluggar (.modal) fá eigin lykil (m:<id>) og eigið zoom. Teikningar
 *      (#modal-floorplan) lágu UTAN .view svo 160 % náði aldrei til þeirra. Í
 *      appham fær opinn gluggi ramma undir hausnum og yfir botnstikunni — haus
 *      gluggans (titill, Vista, ✕) lá áður undir app-hausnum.
 *   5. Fljótandi −/+ / 1:1 stikan er farin. 🎨 í app-hausnum (261) opnar
 *      „Stærð og útlit" — símavænt blað efst. Utan apps (Sími-hamur í vafra)
 *      opnar lítill „Aa"-hnappur efst til hægri sama blað.
 *
 * API (óbreytt fyrir 331/334/353/354): AppPageZoom.get() = virkt zoom (1 = ekkert),
 * set(z) = virkt zoom fyrir núverandi síðu (vistað). Nýtt: getS/setS (hlutfall af
 * raunstærð), opna/loka (blaðið), lykill(), stillingar().
 *
 * Aðeins útlit. 153/187-reikningur ÓSNERTUR.
 * ========================================================================== */
(() => {
  if (window.__appPageZoom333) return;
  window.__appPageZoom333 = true;

  const LS = 'app_page_zoom';              // gamla staðbundna talan — síður sem hafa ekki verið stilltar
  const KEY = 'simi_sidustaerd';           // AppSettings-lykillinn (þjónninn)
  const AA_ID = '_sz-aa';
  const PNL_ID = '_sz-pnl';
  const STYLE_ID = 'app-page-zoom-333';
  const SMIN = 0.3, SMAX = 1.6, SKREF = 0.05;
  const FORSTILLT = [0.5, 0.6, 0.7, 0.85, 1];
  const HUB_VP = window.__HUB_VP || 'width=device-width, initial-scale=1, user-scalable=yes, viewport-fit=cover';  // window.__HUB_VP: breitt útlit á síma, ákveðið í <head> (index.html, 05.10.2026)
  const GRUNNUR = { 'view-thjonustu-verkstaedi': 1.6 };        // 26.09: eldri grunnstækkun (óstillt síða)
  // Byrjunarstærð (Agnar 04.10: „reyna að stilla þetta fyrst svo ég geti bara fínpússað") — aðeins í Tölvusíðu-ham
  // (króm > 1,2). Valið með yfirferð í S26-hermun (42/60/80/100 %): miðgildi leturs ≈ 10–11 dp án útflæðis.
  // Kröfuyfirlit („nokkuð fínt") og Ársskoðun (eigin Sími-hamur) halda gömlu stærðinni. Brunahólfs-rammar: BYRJUN_BH.
  const BYRJUN = {
    company: 0.7, 'm:_bks-overlay': 0.75, 'm:_bkc-overlay': 0.75, 'm:p410-bak': 0.8,
    // 05.10.2026 (yfirferð appa): miðgildi leturs ~7 dp á gömlu stærðinni — of smátt
    brunaskra: 0.8, slokkvikerfi: 0.8, rekstrarfelog: 0.8,
    // 06.10.2026 (öpp-prófun): Pósthólfið í Verkefni-appinu var án stærðar — letur ~5 dp, 13 takkar undir 30 px.
    'reikninga-postur': 0.75,
    // 08.10.2026: þrjár skrifstofusíður komnar í öpp-valið (261) — sömu rök, letur ≈ 10 dp.
    birgdir: 0.75, aksturslisti: 0.75, vorur: 0.8,
    samthykkja: 1,   // 446 — símasíða, teiknuð fyrir 375 px
    tolvupostar: 1,  // 449 — símasíða, teiknuð fyrir 375 px
    'tilbuin-verk': 1,  // 515 — símasíða, teiknuð fyrir 375 px
    erindi: 1,       // 449c — símasíða, teiknuð fyrir 375 px
    // 04.12.2026 (Binni Firestarter): 548 Gera reikning og 549 Úðakerfi/Stigleiðsla — símasíður (container query, einn dálkur < 860 px)
    'gera-rukkun': 1, 'kerfi-vatnsudakerfi': 0.8, 'kerfi-stigleidsla': 0.8,   // 07.12.2026: sama ársskoðunarsnið og brunaskra (385)
    hreyfingarlisti: 0.85, thjonustuverk: 0.85, sala: 0.85,
    'thjonustu-verkstaedi': 0.6, kostnadur: 0.75,
    // 14.12.2026: sjö listasíður höfðu enga stærð og sýndust í 42 % (letur ≈ 6 dp) í síma Agnars. Lykillinn er slóðin (hash),
    // annars auðkenni sýnarinnar — því standa bæði 'fyrirtaeki' og 'companies'. Vistuð stærð hans ræður alltaf yfir þessu.
    fyrirtaeki: 0.8, companies: 0.8, vidskiptavinir: 0.8, drog: 0.8, soluyfirlit: 0.8, reikningar: 0.8, payrev: 0.8, greidslur: 0.8,
    leidsogn: 0.75, brunakerfi: 0.8, 'm:_bk-tplpick': 0.7, 'm:_se-dlg': 0.7,
    'm:bgr-glugga': 1,  // 474 Búnaðargreining: lesgluggi, teiknaður fyrir símabreidd
    opp: 1,   // 16.12.2026: Öpp-ræsirinn í Tölvusíðu-ham teiknaðist á 42 % (letur ≈ 5 dp)
    // 14.12.2026: innsláttargluggar forritsins sýndust í zoom 1 (letur ≈ 5 dp). Teikningar og skanna-gluggar eru EKKI hér (hnit á striga/myndavél).
    'm:modal-nyfyrirtaeki': 0.7, 'm:modal-addunit': 0.7, 'm:modal-newjob': 0.7, 'm:modal-inspect': 0.7, 'm:modal-geymsla': 0.7,
    'm:modal-lanstaeki-new': 0.7, 'm:modal-lanstaeki-lana': 0.7, 'm:modal-print': 0.7, 'm:modal-birgdir-edit': 0.7, 'm:modal-birgdir-nota': 0.7
  };
  // 16.12.2026 (verkefni 3c2fe9ce): borðið og Vasinn höfðu enga byrjunarstærð og sýndust í 42 % (letur ≈ 5 dp) þegar
  // appið var opnað á síma sem ekkert hafði vistað. Aðeins í þessum tveimur öppum; vistuð stærð ræður áfram.
  const BYRJUN_APP = { binni: { bord: 0.75, vasinn: 1 }, xfirestarters: { vasinn: 1 } };
  // 16.12.2026 (verkefni c2312e3a, Agnar: „Já, 70 %"): Brunahólfs-síður sem opnast í ramma appsins (f:-lyklar) höfðu enga
  // byrjunarstærð og sýndust í 40–42 % í síma (vistaðar stærðir Agnars á þeim: 0,55–0,75). Óstilltar byrja nú í 70 % á síma
  // (sama skilyrði og BYRJUN: króm ≥ 1,2 — á tölvu og á mjóum síma án krómskala standa þær í 100 % og 70 % minnkaði þær).
  // Vistuð stærð ræður áfram. Snertisíður (touch, t.d. Jarvis) fá krómzoom rammans í 353 og eru undanskildar.
  const BYRJUN_BH = 0.7;
  function erBrunaholfsRammi(k) {
    if (k.indexOf('f:') !== 0) return false;
    try {
      const p = window.AppProfiles && AppProfiles.pageByKey(k.slice(2));
      return !!(p && !p.touch && /^https:\/\/brunaholf\.netlify\.app\//.test(p.url || ''));
    } catch (_) { return false; }
  }
  // 06.10.2026 (öpp-prófun, tools/opp-profun.cjs): Ársskoðun á sinn EIGIN Sími-ham (331, html.ars-simi-phone) sem er
  // hannaður fyrir 980 px. Síðustærð ofan á hann þrengir síðuna (60 % → 624 px, 100 % → 374 px) og efri hlutinn (414)
  // og titillinn flæða út. Vistuð 100 % (05.10) gerði síðuna ónothæfa í öllum öppum. Þessar síður halda alltaf
  // upprunalegri stærð (virkt zoom 1) — sleðinn og vistun snerta þær ekki.
  const LAEST = { arsskodun: 'Ársskoðun á eigin símaham (980 px) — stærðin er læst' };
  const NOFN = { company: 'Fyrirtækjasíða', 'm:modal-floorplan': 'Teikningar', 'm:_bks-overlay': 'Skoðunarskýrsla · brunakerfi', 'm:_bkc-overlay': 'Brunakerfi · vinnuhamur', 'm:p410-bak': 'Verðlistar · Vörur og þjónusta', 'm:bgr-glugga': 'Búnaðargreining' };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const r2 = n => Math.round(n * 100) / 100;
  const klemmaAbs = s => { s = +s; if (!isFinite(s)) s = 1; return r2(Math.min(SMAX, Math.max(SMIN, s))); };
  /* LÆGSTA STÆRÐ (út-zoom), 29.11.2026 — Agnar (Teikning í 35 %, „þoli ekki þetta yfir út zoom … vantar að geta fest max út
     zoom"): gólfið var fast 30 % og klípa út fór þangað í einu vetfangi. Nú er til EIN lægsta stærð fyrir síma og eina fyrir tölvu
     (vistuð á þjóninum í simi_sidustaerd.golf.{simi,tolva}, sjálfgefið 50 %), valin í Stærð-blaðinu. Sleðinn, −, vistaðar stærðir og
     klípa út fara aldrei neðar. Stærð sem er þegar undir gólfinu (óstillt síða) minnkar ekki frekar við klípu — gólfið hækkar hana ekki. */
  const GOLF_SJALFG = 0.75, GOLF_VAL = [0.65, 0.75, 0.85, 1.0];
  const golfBida = {};     // vistun á leið til þjónsins: { simi:0.6 }
  function golf() {
    const fl = flokkur();
    let v = golfBida[fl];
    if (v == null) { try { const s = window.AppSettings && AppSettings.get(KEY); v = s && s.golf && s.golf[fl]; } catch (_) {} }
    v = +v;
    if (!isFinite(v) || v <= 0) v = GOLF_SJALFG;
    return r2(Math.min(1, Math.max(SMIN, v)));
  }
  const klemma = s => Math.max(golf(), klemmaAbs(s));

  /* ── gamla staðbundna talan ─────────────────────────────────────────────── */
  try {
    if (!localStorage.getItem('app_page_zoom_grunnur_v1')) {
      localStorage.setItem('app_page_zoom_grunnur_v1', '1');
      const z = parseFloat(localStorage.getItem(LS) || '');
      if (Math.abs(z - 1.6) < 0.01) localStorage.setItem(LS, '1');
    }
  } catch (_) {}
  function gamla() {
    try {
      const z = parseFloat(localStorage.getItem(LS) || '');
      if (z >= 0.7 && z <= 2) return z;
    } catch (_) {}
    return 1;
  }

  /* ── umhverfi ───────────────────────────────────────────────────────────── */
  const C = () => { try { const c = window.AppKrom && AppKrom.get(); return c > 0 ? c : 1; } catch (_) { return 1; } };
  function erApp() { return !!(document.body && document.body.classList.contains('appmode')); }
  function virkt() { return erApp() || document.documentElement.getAttribute('data-viewmode') === 'mobile'; }
  function grofur() { try { return !!(window.matchMedia && matchMedia('(pointer: coarse)').matches); } catch (_) { return false; } }
  // Sími = snertitæki eða króm-skalað (Tölvusíðu-hamur / S26-ramminn). Tölva = allt annað.
  function flokkur() { return (C() > 1 || grofur()) ? 'simi' : 'tolva'; }
  function synilegt(el) {
    if (!el || !el.isConnected) return false;
    try { const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' && el.getClientRects().length > 0; } catch (_) { return false; }
  }

  /* ── lyklar ─────────────────────────────────────────────────────────────── */
  // Föst yfirlög sem eru EKKI .modal en þekja skjáinn eins og gluggi (04.10.2026, Agnar: „vinnuhamur mætti auka zoom
  // aðeins en það virkar ekki zoom stillingin"): skoðunarskýrsla brunakerfis (273) og brunakerfis-yfirlagið (274) þegar
  // það er ekki hýst inni í prófílnum (386 setur ._sks-inni). Stillingin breytti áður síðunni UNDIR yfirlaginu.
  const YFIRLOG = ['_bks-overlay', '_bkc-overlay'];
  // 14.10.2026 (Agnar, The Box › Vörur: „Brunakerfi verð of lítið, virkar ekki að stækka" · „Kemst ekki úr því heldur"):
  // verðlistagluggi 410 er settur í <body> aðeins meðan hann er opinn (engin inline display) — án zooms var letrið
  // örsmátt og app-hausinn lá yfir ✕. Hér fær hann eigin stærð og ramma milli króms eins og hin yfirlögin.
  // 14.12.2026: sniðmátsveljari brunakerfa (147) var örsmár í síma (zoom 1 ≈ 6 dp letur).
  // 17.12.2026 (Agnar, skjámyndir af „Breyta sölu" í Fjármál-appinu): sölu-ritillinn (142, #_se-dlg) var utan listans, svo hann fékk
  // hvorki ramma milli króms né eigin stærð: toppurinn (nafn og staða) fór undir app-hausinn og Vista/Loka-takkarnir undir botnstikuna
  // — ekki hægt að vista. Nú fer hann um sömu leið og hin yfirlögin (stærðin 'm:_se-dlg' í BYRJUN, kortið fyllir rammann í 563).
  // 17.12.2026 (mælt á 390/412 í Öppum): glugginn Búnaðargreining (474, #bgr-glugga) var líka utan listans — letrið 4,8 px og
  // takkarnir 11 px háir. Byrjunarstærð 1 = raunstærð símans, sama uppröðun og í vafranum beint (BYRJUN 'm:bgr-glugga').
  const YFIRLOG_OPIN = ['p410-bak', '_bk-tplpick', '_se-dlg', 'bgr-glugga'];
  function zVisir(el) { const z = parseInt(getComputedStyle(el).zIndex, 10); return isFinite(z) ? z : 0; }
  function gluggi() {
    try {
      let modal = null;
      const st = (window.Modal && Array.isArray(Modal.stack)) ? Modal.stack : [];
      for (let i = st.length - 1; i >= 0 && !modal; i--) {
        const m = document.getElementById(st[i]);
        if (m && m.classList.contains('open') && synilegt(m)) modal = m;
      }
      if (!modal) {
        const opnir = [...document.querySelectorAll('.modal.open[id]')].filter(synilegt);
        modal = opnir.length ? opnir[opnir.length - 1] : null;
      }
      let best = modal;
      YFIRLOG.forEach(id => {
        const el = document.getElementById(id);
        if (!el || el.style.display !== 'block' || el.classList.contains('_sks-inni') || !synilegt(el)) return;
        if (getComputedStyle(el).position !== 'fixed') return;
        if (!best || zVisir(el) > zVisir(best)) best = el;
      });
      YFIRLOG_OPIN.forEach(id => {
        const el = document.getElementById(id);
        if (!el || !synilegt(el) || getComputedStyle(el).position !== 'fixed') return;
        if (!best || zVisir(el) > zVisir(best)) best = el;
      });
      return best;
    } catch (_) { return null; }
  }
  // nav-lyklar (data-view á .vnav-btn / slóð sem pappi skrifar) sem eru ekki id sýnar: lykill → view-<id>
  const NAVSYN = { brunayfirlit: 'brunakerfi-yfirlit' };
  function hashSyn(h) {
    let r = NAVSYN[h];
    if (!r) { try { r = (window.UrlRouting && UrlRouting.resolveView) ? UrlRouting.resolveView(h) : h; } catch (_) { r = h; } }
    return (r && document.getElementById('view-' + r)) ? r : '';
  }
  function siduLykill() {
    if (erApp()) {
      const f = document.getElementById('_app-frame');
      if (synilegt(f)) {
        const t = document.querySelector('#_app-nav ._app-tab.on');
        if (t && t.dataset.k) return 'f:' + t.dataset.k;
      }
    }
    const h = (location.hash || '').replace(/^#\/?/, '').split(/[\/?&=]/)[0];
    // 13.10.2026 (afköst í kyrrstöðu): leitin geymd þar til DOM-ið breytist (252 DomKynslod) — leit sem finnur ekkert gengur í gegnum allt skjalið.
    const v = window.DomKynslod ? DomKynslod.qs('.view.active') : document.querySelector('.view.active');
    const vid = v ? v.id.replace(/^view-/, '') : '';
    if (h) {
      // 05.10.2026 (yfirferð appa): sumir app-flipar (Rekstrarfélög) skipta um sýn án þess að breyta slóðinni — þá
      // fékk síðan lykil síðustu síðu (Verkstæði, 60 %) og vistun hefði lent á röngum stað. Vísi slóðin á AÐRA sýn
      // en þá virku ræður virka sýnin. #company/… á enga eigin sýn og heldur sínum lykli.
      const hv = document.getElementById('view-' + h);
      if (vid && hv && hv !== v) return vid;
      // 03.11.2026 (útlitsúttekt): hash sem er nav-lykill/alias en á enga sýn með sama heiti (#brunayfirlit → view-brunakerfi-yfirlit,
      // 272 setur hann með replaceState og 348 skrifar ekki yfir hann fyrr en notandi snertir) slapp framhjá vörninni ofan:
      // hv = null → lykillinn varð 'brunayfirlit' (0,3) á ÖLLUM flipum á eftir. Leysum nú hash í sýn (NAVSYN / UrlRouting.resolveView)
      // og ræður virka sýnin ef hashinn vísar á aðra sýn en þá virku.
      if (vid && !hv) {
        const rv = hashSyn(h);
        if (rv && rv !== vid) return vid;
      }
      return h;
    }
    return vid || 'heim';
  }
  function nafn(k, el) {
    if (NOFN[k]) return NOFN[k];
    if (k.indexOf('m:') === 0) {
      const h = el && el.querySelector('.modal-hd h2, .modal-hd h3, h2');
      const t = h ? h.textContent.replace(/\s+/g, ' ').trim() : '';
      return (t.split(/\s[—–-]\s/)[0] || k.slice(2)).slice(0, 40);
    }
    try {
      const p = window.AppProfiles && AppProfiles.pageByKey(k.replace(/^f:/, ''));
      if (p) return p.label;
    } catch (_) {}
    return k;
  }

  /* ── stillingar (þjónninn + óvistað á leiðinni) ─────────────────────────── */
  const bida = { simi: {}, tolva: {} };      // vistun á leið til þjónsins
  function stillingar() {
    let s = null;
    try { s = window.AppSettings && AppSettings.get(KEY); } catch (_) {}
    const o = { simi: {}, tolva: {} };
    ['simi', 'tolva'].forEach(fl => {
      const a = (s && s[fl] && typeof s[fl] === 'object') ? s[fl] : {};
      Object.keys(a).forEach(k => { if (a[k] && isFinite(a[k].s)) o[fl][k] = a[k]; });
      Object.keys(bida[fl]).forEach(k => { if (bida[fl][k] === null) delete o[fl][k]; else o[fl][k] = bida[fl][k]; });
    });
    return o;
  }
  let prufaS = null;      // AppPageZoom.prufa(s): sýna stærð án þess að vista (yfirferð / samanburður)
  let lifandi = null;     // { k, s } tímabundin klípa út — stendur þar til smellt er á merkið eða farið af síðunni (sjá KLÍPA ÚT neðar)
  let kl = null;          // klípa í gangi
  // { s, uppruni: 'vistad' | 'byrjun' | 'gamalt' | 'prufa' }
  function staerd(k, erGluggi, viewId) {
    if (LAEST[k]) return { s: r2(1 / C()), uppruni: 'laest' };
    if (prufaS != null) return { s: prufaS, uppruni: 'prufa' };
    if (lifandi && lifandi.k === k) return { s: lifandi.s, uppruni: 'prufa' };
    const v = stillingar()[flokkur()][k];
    if (v) return { s: klemma(v.s), uppruni: 'vistad' };
    const c = C();
    const ba = c >= 1.2 && document.body && BYRJUN_APP[document.body.getAttribute('data-app')];
    if (ba && ba[k]) return { s: ba[k], uppruni: 'byrjun' };
    if (BYRJUN[k] && c >= 1.2) return { s: BYRJUN[k], uppruni: 'byrjun' };
    if (c >= 1.2 && erBrunaholfsRammi(k)) return { s: BYRJUN_BH, uppruni: 'byrjun' };
    const e = erGluggi ? 1 : gamla() * (GRUNNUR[viewId] || 1);
    return { s: r2(e / c), uppruni: 'gamalt' };
  }

  /* ── beiting ────────────────────────────────────────────────────────────── */
  let nu = { k: 'heim', s: 1, uppruni: 'gamalt', el: null, gluggi: false, virkt: 1 };
  let sidustaerd = 1;     // virkt zoom síðunnar (get())

  function syncViewport() {
    try { if (window.SlokkViewportUnlock && SlokkViewportUnlock.sync) SlokkViewportUnlock.sync(); } catch (_) {}
  }
  function clearCssZoom() {
    const nodes = [document.documentElement];
    if (document.body) nodes.push(document.body);
    nodes.forEach(n => { try { if (n.style.zoom) n.style.removeProperty('zoom'); } catch (_) {} });
  }
  function setVar(n, v) {
    const h = document.documentElement;
    if (h.style.getPropertyValue(n) !== v) h.style.setProperty(n, v);
  }

  function apply() {
    const html = document.documentElement;
    const on = virkt();
    const c = C();
    const view = document.querySelector('.view.active');
    const vk = siduLykill();
    const vs = staerd(vk, false, view && view.id);
    const ve = on ? r2(c * vs.s) : 1;
    const breytt = ve !== sidustaerd;
    sidustaerd = ve;
    try {
      setVar('--app-page-zoom', String(ve));
      // Sjálfstæð yfirlög (sölubreyting, nýr viðskiptavinur …) stækka með CSS í 563 — án þess að blikka í lítilli stærð fyrst.
      setVar('--app-dlg-zoom', String(on && c >= 1.2 ? r2(c * 0.7) : 1));
      html.toggleAttribute('data-dlg-zoom', on && c >= 1.2);
      if (html.classList.contains('app-page-zoomed') !== (ve !== 1)) html.classList.toggle('app-page-zoomed', ve !== 1);
    } catch (_) {}

    const g = on ? gluggi() : null;
    document.querySelectorAll('._sz-m').forEach(m => { if (m !== g) m.classList.remove('_sz-m', '_sz-full'); });
    if (g) {
      const gk = 'm:' + g.id;
      const gs = staerd(gk, true);
      const ge = r2(c * gs.s);
      setVar('--app-modal-zoom', String(ge));
      if (!g.classList.contains('_sz-m')) g.classList.add('_sz-m');
      if (erApp()) {
        // Raunpixlar króms (zoom er inni í getBoundingClientRect) — glugginn deilir með eigin zoomi í CSS.
        const hr = document.getElementById('_app-hdr'), nr = document.getElementById('_app-nav');
        const top = synilegt(hr) ? Math.round(hr.getBoundingClientRect().bottom) : 0;
        const bot = (synilegt(nr) && !document.body.classList.contains('appmode-nonav')) ? Math.round(window.innerHeight - nr.getBoundingClientRect().top) : 0;
        setVar('--sz-top', Math.max(0, top) + 'px');
        setVar('--sz-bot', Math.max(0, bot) + 'px');
        if (!g.classList.contains('_sz-full')) g.classList.add('_sz-full');
      } else if (g.classList.contains('_sz-full')) g.classList.remove('_sz-full');
      nu = { k: gk, s: gs.s, uppruni: gs.uppruni, el: g, gluggi: true, virkt: ge };
    } else {
      nu = { k: vk, s: vs.s, uppruni: vs.uppruni, el: view, gluggi: false, virkt: ve };
    }
    if (lifandi && !kl && lifandi.k !== vk && lifandi.k !== (g ? 'm:' + g.id : '')) { lifandi = null; klMerki(''); }
    clearCssZoom();
    syncViewport();
    syncAa();
    teiknaBlad(false);
    if (breytt) { try { if (window.AppKrom && AppKrom.measure) { AppKrom.measure(); setTimeout(AppKrom.measure, 160); } } catch (_) {} }
  }

  /* ── vistun ─────────────────────────────────────────────────────────────── */
  let _vt = null;
  const _vbid = {};
  function setS(s, k, fast) {
    s = klemma(s);
    k = k || nu.k;
    if (LAEST[k]) { apply(); return nu.s; }   // læst síða: sleðinn breytir engu og ekkert vistast
    if (lifandi && lifandi.k === k) { lifandi = null; klMerki(''); }   // vistuð stærð tekur við af tímabundinni klípu
    const fl = flokkur();
    const n = nafn(k, k === nu.k ? nu.el : null);
    const fyrri = (stillingar()[fl] || {})[k];
    // fast: true = festa · false = losa festinguna (stærðin helst vistuð) · undefined = halda því sem var
    const rod = { s, n, t: Date.now(), f: (fast === true || (fast !== false && fyrri && fyrri.f)) ? 1 : 0 };
    bida[fl][k] = rod;
    _vbid[fl + '\u0001' + k] = rod;
    apply();
    clearTimeout(_vt);
    _vt = setTimeout(vista, 450);
    return s;
  }
  function endurstilla(k) {
    k = k || nu.k;
    if (lifandi && lifandi.k === k) { lifandi = null; klMerki(''); }
    const fl = flokkur();
    bida[fl][k] = null;
    _vbid[fl + '\u0001' + k] = null;
    apply();
    clearTimeout(_vt);
    _vt = setTimeout(vista, 150);
  }
  let _vistStada = '';
  async function vista() {
    const lyklar = Object.keys(_vbid);
    if (!lyklar.length) return;
    const patch = {};
    lyklar.forEach(x => {
      const [fl, k] = x.split('\u0001');
      (patch[fl] = patch[fl] || {})[k] = _vbid[x];
      delete _vbid[x];
    });
    _vistStada = 'vista';
    teiknaBlad(false);
    let ok = false;
    try { ok = !!(window.AppSettings && AppSettings.save && await AppSettings.save({ [KEY]: patch })); } catch (_) {}
    if (ok) {
      // Þjónninn geymir nú gildin — hreinsa „á leiðinni" nema nýrri breyting hafi komið á meðan.
      Object.keys(patch).forEach(fl => Object.keys(patch[fl]).forEach(k => {
        if (!((fl + '\u0001' + k) in _vbid)) delete bida[fl][k];
      }));
    }
    _vistStada = ok ? 'vistad' : 'villa';
    teiknaBlad(false);
  }

  let _gt = null;
  function setGolf(v) {
    v = +v; if (!isFinite(v)) return golf();
    v = r2(Math.min(1, Math.max(SMIN, v)));
    const fl = flokkur();
    golfBida[fl] = v;
    // sé síðan undir nýja gólfinu strax: lyfta henni (vistuð stærð fer ekki í fyrir en hún er endurvistuð)
    apply();
    clearTimeout(_gt);
    _gt = setTimeout(async () => {
      const g = golfBida[fl];
      let ok = false;
      try { ok = !!(window.AppSettings && AppSettings.save && await AppSettings.save({ [KEY]: { golf: { [fl]: g } } })); } catch (_) {}
      if (ok && golfBida[fl] === g) delete golfBida[fl];
      teiknaBlad(false);
    }, 350);
    return v;
  }

  /* ── stílar ─────────────────────────────────────────────────────────────── */
  const GULL = '#d9b762', MALMUR = 'linear-gradient(180deg,#2d3037 0%,#1b1d22 55%,#141519 100%)';
  const SILFUR = 'linear-gradient(180deg,#fbfcfd 0%,#e3e7ec 52%,#cdd3da 100%)';
  const MONO = "'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,monospace";
  const DISP = "'Playfair Display',Georgia,serif";
  const SANS = "'IBM Plex Sans',-apple-system,'Segoe UI',Roboto,sans-serif";
  function css() {
    const P = '#' + PNL_ID;
    return [
      'html,body{touch-action:pan-x pan-y pinch-zoom}',
      /* ── EFNIÐ: zoom á .view.active (aldrei html). Breiddin og fyllingin undir föstu
         króminu deilast með zoominu — 261 negldi width:100vw á .view í appham. ── */
      'html.app-page-zoomed body.appmode .view.active,'
        + 'html.app-page-zoomed[data-viewmode="mobile"] .view.active{'
        + 'zoom:var(--app-page-zoom);'
        + 'width:calc(100vw / var(--app-page-zoom))!important;'
        + 'max-width:calc(100vw / var(--app-page-zoom))!important;'
        + 'min-height:calc(100vh / var(--app-page-zoom))}',
      /* HÆÐ SÝNAR ÞEGAR HÚN ER SMÆKKUÐ (05.10.2026, mynd frá starfsmanni: Brunakerfis skoðun sýndi eitt spjald og autt þar
         fyrir neðan). 230 neglir height:100vh!important á .view.active (hún skrunar sjálf). Sé sýnin smækkuð (zoom < 1 —
         sími í VENJULEGRI breidd, þar er króm-hlutfallið 1 og síðustærðin t.d. 0,7) er 100vh í hennar eigin hnitum aðeins
         70 % af skjánum: listinn endaði á miðjum skjá. Hæðin er því deilt með zoominu. Sérhæfnin (3 auðkenni í :not +
         4 klasar + 2 tög) slær 230 út.
         17.11.2026 (Öpp-villa 9, mælt í S26-hermun 980×1940 ×2,38): áður var aðeins deilt undir 1. Yfir 1 varð sýnin hærri
         en skjárinn — Þjónustuborð í Boss (zoom 1,67) náði niður í 3.240 px á 1.940 px skjá, body skrunaði líka (tvöfalt
         skrun) og neðsti þriðjungur sýnarinnar sást aldrei. Nú er deilt með zoominu í báðar áttir: sýnin = skjárinn. */
      'html.app-page-zoomed body.appmode .view.active:not(#view-field):not(#view-counter):not(#view-workshop),'
        + 'html.app-page-zoomed[data-viewmode="mobile"] body .view.active:not(#view-field):not(#view-counter):not(#view-workshop){'
        + 'height:calc(100vh / var(--app-page-zoom, 1))!important}',
      // padding-top/bottom á .view: 353 deilir mældri hæð með síðuzoom (Öpp-villa 19).
      /* ── GLUGGAR: eigið zoom + rammi undir app-hausnum / yfir botnstikunni.
         .modal ER bakgrunnurinn (inset:0); border-box svo innihaldið lendi milli króms. ── */
      'body.appmode ._sz-m._sz-m,html[data-viewmode="mobile"] ._sz-m._sz-m{zoom:var(--app-modal-zoom,1)!important}',
      'body.appmode ._sz-full._sz-full{box-sizing:border-box!important;'
        + 'border-top:calc(var(--sz-top,0px) / var(--app-modal-zoom,1)) solid transparent!important;'
        + 'border-bottom:calc(var(--sz-bot,0px) / var(--app-modal-zoom,1)) solid transparent!important}',

      /* ── „Aa" utan apps (Sími-hamur í vafra) ── */
      '#' + AA_ID + '{position:fixed;right:8px;top:var(--sz-aa-top,8px);z-index:2147483600;display:none;'
        + 'min-width:38px;height:30px;padding:0 9px;border-radius:8px;border:1px solid #000;background:' + MALMUR + ';color:' + GULL + ';'
        + 'font:700 13px/28px ' + DISP + ';letter-spacing:.02em;cursor:pointer;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 4px 12px -6px rgba(0,0,0,.6);touch-action:manipulation}',
      '#' + AA_ID + '.synt{display:block}',
      'body.appmode #' + AA_ID + '{display:none!important}',

      /* ── BLAÐIÐ ── */
      P + '{position:fixed;right:8px;top:var(--sz-pnl-top,56px);z-index:2147483601;box-sizing:border-box;'
        + 'width:min(312px,calc(100vw / var(--app-krom-zoom,1) - 16px));max-height:calc(100vh / var(--app-krom-zoom,1) - var(--sz-pnl-top,56px) - 12px);overflow:auto;'
        + 'border-radius:12px;border:1px solid #000;background:' + MALMUR + ';color:#eef0f3;'
        + 'box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 22px 50px -18px rgba(0,0,0,.75);font-family:' + SANS + ';-webkit-tap-highlight-color:transparent}',
      P + '[hidden]{display:none!important}',
      P + ' .sz-hd{display:flex;align-items:center;gap:8px;padding:6px 6px 6px 12px;border-bottom:1px solid rgba(217,183,98,.35)}',
      P + ' .sz-lbl{font:600 10px ' + MONO + ';letter-spacing:.18em;text-transform:uppercase;color:' + GULL + ';white-space:nowrap}',
      P + ' .sz-nm{flex:1;min-width:0;font:700 14px ' + DISP + ';color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      P + ' button{font-family:' + SANS + ';cursor:pointer;touch-action:manipulation}',
      P + ' .sz-x{flex:none;width:32px;height:32px;border-radius:8px;border:1px solid #000;background:rgba(255,255,255,.06);color:#cfd3da;font:400 22px/1 ' + SANS + '}',
      P + ' .sz-bd{padding:10px 12px 10px}',
      P + ' .sz-tala{flex:none;min-width:58px;text-align:right;white-space:nowrap}',
      P + ' .sz-pct{font:800 24px/1 ' + DISP + ';font-variant-numeric:lining-nums tabular-nums;color:#f6e7b8;text-shadow:0 1px 0 #000}',
      P + ' .sz-pc{font:700 13px ' + DISP + ';color:' + GULL + ';margin-left:2px}',
      P + ' .sz-rod{display:flex;align-items:center;gap:8px}',
      P + ' .sz-rod button{flex:none;width:38px;height:38px;border-radius:9px;border:1px solid #000;background:' + SILFUR + ';color:#1f2530;font:700 20px/1 ' + SANS + ';box-shadow:inset 0 1px 0 #fff,0 2px 4px -2px rgba(0,0,0,.6)}',
      P + ' input[type=range]{flex:1;min-width:0;height:28px;accent-color:' + GULL + ';margin:0}',
      P + ' .sz-for{display:grid;grid-template-columns:repeat(5,1fr);gap:5px;margin:8px 0 0}',
      P + ' .sz-for button{height:32px;border-radius:8px;border:1px solid #000;background:rgba(255,255,255,.07);color:#e7e9ee;font:700 12px ' + MONO + '}',
      P + ' .sz-for button.on{background:' + SILFUR + ';color:#1f2530;box-shadow:inset 0 1px 0 #fff}',
      P + ' .sz-golf{display:flex;align-items:center;gap:5px;margin:8px 0 0}',
      P + ' .sz-glbl{flex:none;font:600 10px ' + MONO + ';letter-spacing:.14em;text-transform:uppercase;color:' + GULL + ';margin-right:2px}',
      P + ' .sz-golf button{flex:1;height:30px;border-radius:8px;border:1px solid #000;background:rgba(255,255,255,.07);color:#e7e9ee;font:700 12px ' + MONO + '}',
      P + ' .sz-golf button.on{background:' + SILFUR + ';color:#1f2530;box-shadow:inset 0 1px 0 #fff}',
      P + ' .sz-st{display:flex;align-items:center;gap:7px;margin:8px 0 0;font:500 11px/1.35 ' + SANS + ';color:#b9bfc9}',
      P + ' .sz-led{flex:none;width:8px;height:8px;border-radius:50%;background:#59606b}',
      P + ' .sz-led.ok{background:#5bd28a;box-shadow:0 0 6px #5bd28a}',
      P + ' .sz-led.bid{background:' + GULL + ';box-shadow:0 0 6px ' + GULL + '}',
      P + ' .sz-led.villa{background:#e0605a;box-shadow:0 0 6px #e0605a}',
      P + ' .sz-festa{display:flex;align-items:center;gap:9px;margin:8px 0 0;font:600 12px/1.3 ' + SANS + ';color:#f6e7b8;cursor:pointer}',
      P + ' .sz-festa input{width:18px;height:18px;margin:0;accent-color:' + GULL + ';cursor:pointer}',
      P + ' .sz-ak{display:flex;gap:6px;margin:8px 0 0}',
      P + ' .sz-ak button{flex:1;height:34px;border-radius:8px;border:1px solid #000;background:' + SILFUR + ';color:#1f2530;font:600 12.5px ' + SANS + ';box-shadow:inset 0 1px 0 #fff}',
      P + ' .sz-ak button:disabled{opacity:.45;cursor:default}',
      P + ' .sz-ak button.sz-dokk{background:rgba(255,255,255,.07);color:#e7e9ee;box-shadow:none}',
      P + ' details{margin:10px 0 0;border-top:1px solid rgba(255,255,255,.09);padding-top:8px}',
      P + ' summary{cursor:pointer;list-style:none;font:600 10px ' + MONO + ';letter-spacing:.16em;text-transform:uppercase;color:' + GULL + '}',
      P + ' summary::-webkit-details-marker{display:none}',
      P + ' summary::before{content:"\\25B8\\2002"}',
      P + ' details[open] summary::before{content:"\\25BE\\2002"}',
      P + ' .sz-li{display:flex;align-items:center;gap:8px;padding:4px 0;border-bottom:1px solid rgba(255,255,255,.06)}',
      P + ' .sz-li span{flex:1;min-width:0;font:500 13px ' + SANS + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      P + ' .sz-li b{font:700 13px ' + MONO + ';color:#f6e7b8}',
      P + ' .sz-li button{flex:none;width:32px;height:32px;border-radius:8px;border:1px solid #000;background:rgba(255,255,255,.06);color:#cfd3da;font:400 18px/1 ' + SANS + '}',
      P + ' .sz-tomt{font:500 12px ' + SANS + ';color:#8d95a1;padding:6px 0}'
    ].join('\n');
  }
  function mountCss() {
    let s = document.getElementById(STYLE_ID);
    if (!s) {
      s = document.createElement('style');
      s.id = STYLE_ID;
      (document.head || document.documentElement).appendChild(s);
    }
    const t = css();
    if (s.textContent !== t) s.textContent = t;
  }

  /* ── „Aa" utan apps ─────────────────────────────────────────────────────── */
  function syncAa() {
    if (!document.body) return;
    let aa = document.getElementById(AA_ID);
    const syna = virkt() && !erApp();
    if (!aa) {
      if (!syna) return;
      aa = document.createElement('button');
      aa.id = AA_ID;
      aa.type = 'button';
      aa.title = 'Stærð þessarar síðu';
      aa.setAttribute('aria-label', 'Stærð þessarar síðu');
      aa.textContent = 'Aa';
      aa.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); vixla(); });
      document.body.appendChild(aa);
    }
    if (aa.classList.contains('synt') !== syna) aa.classList.toggle('synt', syna);
    if (syna) {
      const b = document.getElementById('bstal-banner');
      const top = synilegt(b) ? Math.round(b.getBoundingClientRect().bottom / C() + 6) : 8;
      setVar('--sz-aa-top', top + 'px');
    }
  }

  /* ── blaðið ─────────────────────────────────────────────────────────────── */
  let opid = false;
  function bladTop() {
    const c = C();
    if (erApp()) {
      const hr = document.getElementById('_app-hdr');
      if (synilegt(hr)) return Math.round(hr.getBoundingClientRect().bottom / c + 6);
    }
    const aa = document.getElementById(AA_ID);
    if (synilegt(aa)) return Math.round(aa.getBoundingClientRect().bottom / c + 6);
    return 12;
  }
  function stadaHtml() {
    if (_vistStada === 'vista') return '<i class="sz-led bid"></i>Vista á þjóninn…';
    if (_vistStada === 'villa') return '<i class="sz-led villa"></i>Vistun mistókst — reynt aftur sjálfkrafa';
    const hvar = flokkur() === 'simi' ? 'fyrir síma' : 'fyrir tölvu (app)';
    if (nu.uppruni === 'vistad' && ((stillingar()[flokkur()] || {})[nu.k] || {}).f) return '<i class="sz-led ok"></i>Fest — sjálfgefin stærð þessarar síðu ' + hvar + ' · klípa út breytir engu';
    if (nu.uppruni === 'vistad') return '<i class="sz-led ok"></i>Vistað fyrir þessa síðu ' + hvar;
    if (nu.uppruni === 'laest') return '<i class="sz-led ok"></i>' + esc(LAEST[nu.k]);
    if (nu.uppruni === 'byrjun') return '<i class="sz-led"></i>Byrjunarstærð · breyting vistast ' + hvar;
    return '<i class="sz-led"></i>Upprunaleg stærð · breyting vistast ' + hvar;
  }
  function listiHtml() {
    const fl = flokkur();
    const a = stillingar()[fl];
    const k = Object.keys(a).sort((x, y) => String(a[x].n || x).localeCompare(String(a[y].n || y), 'is'));
    const rows = k.map(x => '<div class="sz-li"><span>' + esc(a[x].n || x) + '</span><b>' + Math.round(a[x].s * 100) + ' %</b>'
      + '<button type="button" data-sz-burt="' + esc(x) + '" title="Fjarlægja — upprunaleg stærð" aria-label="Fjarlægja">×</button></div>').join('');
    return '<summary>Vistaðar síður (' + k.length + ')</summary>' + (rows || '<div class="sz-tomt">Engin síða stillt enn.</div>');
  }
  function teiknaBlad(fullt) {
    const p = document.getElementById(PNL_ID);
    if (!p || !opid) return;
    setVar('--sz-pnl-top', bladTop() + 'px');
    const pct = Math.round(nu.s * 100);
    if (fullt || !p.firstChild) {
      p.innerHTML =
        '<div class="sz-hd"><span class="sz-lbl">Stærð</span><b class="sz-nm"></b>'
        + '<button type="button" class="sz-x" data-sz="loka" aria-label="Loka">×</button></div>'
        + '<div class="sz-bd">'
        + '<div class="sz-rod"><button type="button" data-sz="minni" aria-label="Minnka">−</button>'
        + '<input type="range" min="' + Math.round(SMIN * 100) + '" max="' + Math.round(SMAX * 100) + '" step="5" aria-label="Stærð síðu">'
        + '<button type="button" data-sz="staerri" aria-label="Stækka">+</button>'
        + '<span class="sz-tala" title="Hlutfall af raunstærð — 100 % = letur eins og í venjulegu síma-appi"><span class="sz-pct"></span><span class="sz-pc">%</span></span></div>'
        + '<div class="sz-for">' + FORSTILLT.map(v => '<button type="button" data-sz-for="' + v + '">' + Math.round(v * 100) + '</button>').join('') + '</div>'
        + '<div class="sz-golf" title="Sleðinn, − og klípa út fara aldrei undir þessa stærð. Vistað á þjóninum — gildir á öllum tækjum.">'
        + '<span class="sz-glbl">Lægst</span>' + GOLF_VAL.map(v => '<button type="button" data-sz-golf="' + v + '">' + Math.round(v * 100) + '</button>').join('') + '</div>'
        + '<div class="sz-st"></div>'
        + '<label class="sz-festa"><input type="checkbox" data-sz-festa> Festa þessa stærð sem sjálfgefna fyrir þessa síðu — klípa út breytir henni ekki</label>'
        + '<div id="_sz-stika"></div>'
        + '<div class="sz-ak"><button type="button" data-sz="upphafl">Upprunaleg</button>'
        + (window.PageEditor && PageEditor.toggle ? '<button type="button" class="sz-dokk" data-sz="utlit">Litir og letur…</button>' : '') + '</div>'
        + '<details class="sz-listi"></details>'
        + '</div>';
      const rng = p.querySelector('input[type=range]');
      // 08.10.2026 (Agnar: „bæta við haki að ég geti fest ákveðið zoom, hafa það fast sem default, miðast við hverja síðu og
      // haldist þannig“): hakið vistar NÚVERANDI stærð — líka klipna, tímabundna stærð — sem vistaða stærð síðunnar, með f:1.
      // Fest síða svarar ekki klípu út (sjá touchstart).
      // 22.10.2026 (Agnar, Teikning í 30 % með hakið „hakað": „láta þennan læsingartakka hindra að maður zoomi of langt
      // út"): hakið sýndi sig HAKAÐ um leið og síða átti vistaða stærð (nu.uppruni === 'vistad'), þótt f væri 0 — svo
      // síðan leit út fyrir að vera fest en klípan minnkaði hana samt, og eina leiðin til að festa í raun var að afhaka
      // (sem fjarlægði vistunina!) og haka aftur. Nú: hakið = f-flaggið sjálft; afhak losar aðeins festinguna og heldur
      // vistuðu stærðinni („Upprunaleg" fjarlægir hana áfram).
      p.querySelector('[data-sz-festa]').addEventListener('change', e => { setS(nu.s, nu.k, !!e.target.checked); });
      rng.addEventListener('input', () => {
        p.querySelector('.sz-pct').textContent = rng.value;
        setS(+rng.value / 100);
      });
    }
    p.querySelector('.sz-nm').textContent = nafn(nu.k, nu.el);
    p.querySelector('.sz-pct').textContent = String(pct);
    const rng = p.querySelector('input[type=range]');
    if (document.activeElement !== rng && +rng.value !== pct) rng.value = String(pct);
    p.querySelectorAll('[data-sz-for]').forEach(b => b.classList.toggle('on', Math.round(+b.dataset.szFor * 100) === pct));
    { const g = golf(), gp = Math.round(g * 100);
      if (+rng.min !== gp) rng.min = String(gp);
      p.querySelectorAll('[data-sz-golf]').forEach(b => b.classList.toggle('on', Math.round(+b.dataset.szGolf * 100) === gp));
      const mn = p.querySelector('[data-sz="minni"]'); if (mn) mn.disabled = nu.s <= g + 0.001; }
    p.querySelector('.sz-st').innerHTML = stadaHtml();
    const fx = p.querySelector('[data-sz-festa]');
    if (fx) { const fest = nu.uppruni === 'vistad' && !!(((stillingar()[flokkur()] || {})[nu.k] || {}).f); if (fx.checked !== fest) fx.checked = fest; }
    const up = p.querySelector('[data-sz="upphafl"]');
    if (up) up.disabled = nu.uppruni !== 'vistad';
    const li = p.querySelector('.sz-listi');
    const opinn = li.open;
    const h = listiHtml();
    if (li._h !== h) { li.innerHTML = h; li._h = h; li.open = opinn; }
  }
  function opna() {
    mountCss();
    let p = document.getElementById(PNL_ID);
    if (!p) {
      p = document.createElement('div');
      p.id = PNL_ID;
      p.setAttribute('role', 'dialog');
      p.setAttribute('aria-label', 'Stærð síðu');
      p.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b || !p.contains(b)) return;
        e.preventDefault();
        if (b.dataset.szFor) { setS(+b.dataset.szFor); return; }
        if (b.dataset.szGolf) { setGolf(+b.dataset.szGolf); return; }
        if (b.dataset.szBurt) { endurstilla(b.dataset.szBurt); return; }
        const a = b.dataset.sz;
        if (a === 'loka') loka();
        else if (a === 'minni') setS(Math.round((nu.s - SKREF) * 20) / 20);
        else if (a === 'staerri') setS(Math.round((nu.s + SKREF) * 20) / 20);
        else if (a === 'upphafl') endurstilla();
        else if (a === 'utlit') { loka(); try { PageEditor.toggle(); } catch (_) {} }
      });
      document.body.appendChild(p);
    }
    p.hidden = false;
    opid = true;
    apply();
    teiknaBlad(true);
  }
  function loka() {
    opid = false;
    const p = document.getElementById(PNL_ID);
    if (p) p.hidden = true;
  }
  function vixla() { if (opid) loka(); else opna(); }
  document.addEventListener('pointerdown', e => {
    if (!opid) return;
    const t = e.target;
    if (t.closest && (t.closest('#' + PNL_ID) || t.closest('#' + AA_ID) || t.closest('#_app-style') || t.closest('#_sz-step'))) return;
    loka();
  }, true);
  document.addEventListener('keydown', e => { if (opid && e.key === 'Escape') loka(); });

  /* ── KLÍPA ÚT = minnka síðuna ─────────────────────────────────────────────
     04.10.2026 (Agnar: „væri til í að geta pinch-zoomað út líka — bara hægt inn eins og er"). Chrome leyfir ekki að
     klípa lengra út en síðubreiddina (visualViewport.scale = 1) og síðan fyllir skjáinn þegar — svo klipið gerði
     ekkert. Þar tökum við við: tveir fingur sem NÁLGAST hvor annan á óstækkaðri síðu minnka síðustærðina lifandi í 5 %
     skrefum. Klípa INN er óbreytt — stækkunargler vafrans.
     Hlustararnir eru óvirkir (passive) og hindra aldrei klípu vafrans.

     05.10.2026 — KLÍPAN VISTAR EKKI LENGUR (Agnar: „pinch out zoom minnkar allt hlutfallið, það sem stillingin gerir
     í top header … þá er allt svo smátt og langt á milli"). Hún skrifaði síðustærðina á þjóninn, og sú stærð er
     SAMEIGINLEG öllum símum: mælt í audit_vernd 12:28–12:55 fóru fimm síður beint niður í 30 % gólfið (0,7→0,3 ·
     0,9→0,3 …) og voru lagaðar til baka með sleðanum á milli. Nú er klípan TÍMABUNDIN sýn á þessari síðu á þessum
     síma: hún helst þar til smellt er á merkið, farið á aðra síðu eða síðan endurhlaðin. Sleðinn í hausnum er eina
     leiðin til að breyta vistuðu stærðinni. */
  const KL_ID = '_sz-klipa';
  let _klRaf = 0;
  const fjarl = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  const ostaekkad = () => { try { const vv = window.visualViewport; return !vv || vv.scale <= 1.02; } catch (_) { return true; } };
  function klMerki(txt, fast) {
    let m = document.getElementById(KL_ID);
    if (!txt) { if (m) m.remove(); return; }
    if (!m) {
      m = document.createElement('div');
      m.id = KL_ID;
      m.style.cssText = 'position:fixed;left:50%;top:calc(var(--sz-pnl-top,60px) + 8px);transform:translateX(-50%);z-index:2147483602;'
        + 'zoom:var(--app-krom-zoom,1);padding:6px 14px;border-radius:999px;border:1px solid #000;background:' + MALMUR + ';color:#f6e7b8;'
        + 'font:700 13px ' + DISP + ';box-shadow:0 10px 24px -10px rgba(0,0,0,.7);pointer-events:none;'
        + 'max-width:calc(100vw - 24px);white-space:nowrap';   // 07.11.2026: 15px x kromzoom var risapilla yfir efninu
      m.addEventListener('click', () => { if (lifandi) { lifandi = null; apply(); } klMerki(''); });
      document.body.appendChild(m);
    }
    // fast = klípan stendur eftir að fingurnir sleppa → merkið er leiðin til baka í vistuðu stærðina
    m.style.pointerEvents = fast ? 'auto' : 'none';
    m.style.cursor = fast ? 'pointer' : '';
    if (fast) { m.setAttribute('role', 'button'); m.title = 'Aftur í vistaða stærð'; } else { m.removeAttribute('role'); m.removeAttribute('title'); }
    m.textContent = txt;
  }
  document.addEventListener('touchstart', e => {
    if (e.touches.length !== 2 || !virkt() || !ostaekkad()) { if (e.touches.length !== 2) return; kl = null; return; }
    setVar('--sz-pnl-top', bladTop() + 'px');
    { const rec = (stillingar()[flokkur()] || {})[nu.k]; if (rec && rec.f) { kl = null; return; } }   // fest síða: klípa út breytir engu
    kl = { d0: fjarl(e.touches), s0: nu.s, s: nu.s, k: nu.k, virkur: false };
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (!kl || e.touches.length !== 2) return;
    if (!ostaekkad()) { if (kl.virkur) { lifandi = null; apply(); klMerki(''); } kl = null; return; }
    const r = fjarl(e.touches) / (kl.d0 || 1);
    if (!kl.virkur && r > 0.9) return;                 // dauðasvæði; klípa inn fer til vafrans
    kl.virkur = true;
    const s = Math.max(Math.min(golf(), kl.s0), klemmaAbs(Math.round(kl.s0 * Math.min(1, r) * 20) / 20));   // lægsta stærð (golf)
    if (s === kl.s) return;
    kl.s = s;
    lifandi = { k: kl.k, s };
    klMerki(Math.round(s * 100) + ' %');
    if (!_klRaf) _klRaf = requestAnimationFrame(() => { _klRaf = 0; apply(); });
  }, { passive: true });
  const klLok = e => {
    if (!kl || (e.touches && e.touches.length >= 2)) return;
    const k = kl;
    kl = null;
    if (!k.virkur) return;
    // Ekkert setS() hér — sjá hausinn. `lifandi` stendur áfram og staerd() les það fyrir þennan lykil.
    if (lifandi && lifandi.k === k.k) { apply(); klMerki(Math.round(lifandi.s * 100) + ' % · ✕ til baka', true); }
    else { lifandi = null; apply(); setTimeout(() => klMerki(''), 700); }
  };
  document.addEventListener('touchend', klLok, { passive: true });
  document.addEventListener('touchcancel', klLok, { passive: true });

  /* ── vaktir ─────────────────────────────────────────────────────────────── */
  let _at = null;
  function seinna(ms) { clearTimeout(_at); _at = setTimeout(apply, ms == null ? 0 : ms); }
  ['hashchange', 'popstate', 'pageshow', 'resize'].forEach(ev => window.addEventListener(ev, () => { seinna(0); setTimeout(apply, 250); }));
  document.addEventListener('slokk-viewmode', () => setTimeout(apply, 40));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) apply(); });

  // 05.10.2026: þysjunin skrifast eftir 450 ms ró. Loki notandinn eða skipti um app innan
  // þeirrar biðar fór hún aldrei á þjóninn og skalinn stökk til baka á næstu vél. Þetta er
  // útlitsval — ekki innslegin vinna — svo sendingin hér er „gerðu þitt besta": við
  // `hidden` lifir síðan og venjuleg sending klárast, og mistakist hún við raunverulega
  // afhleðslu þysjar notandinn einfaldlega aftur. Skrifað svo útskolunin sé samfelld.
  const skolaThysjun = () => { if (_vt) { clearTimeout(_vt); _vt = null; try { vista(); } catch (_) {} } };
  window.addEventListener('pagehide', skolaThysjun);
  document.addEventListener('visibilitychange', () => { if (document.hidden) skolaThysjun(); });
  // Sumar síður skipta um slóð með history-API (enginn hashchange) — t.d. Companies.openDetail. Ódýr vakt á lyklinum.
  setInterval(() => {
    if (document.hidden) return;
    const g = virkt() ? gluggi() : null;
    if ((g ? 'm:' + g.id : siduLykill()) !== nu.k) apply();
  }, 700);

  function vefja() {
    let ok = true;
    try {
      if (window.App && typeof App.switchView === 'function' && !App.switchView.__appZoom333) {
        const orig = App.switchView;
        // 14.10.2026 (hopp á síma, mælt): stærðin var aðeins sett í setTimeout(0)/120 ms. Vafrinn málaði á milli, svo
        // nýja borðið birtist fyrst í stærð þess fyrra og skalaðist svo allt (CLS 0,26–0,89 milli borða með ólíka vistaða
        // stærð). Nú er apply() kallað samstundis — siduLykill sér nýja borðið (DomKynslod.qs tekur breytinguna með);
        // tímamælarnir standa áfram sem bakvörður.
        App.switchView = function () { const r = orig.apply(this, arguments); try { apply(); } catch (_) {} seinna(0); setTimeout(apply, 120); return r; };
        App.switchView.__appZoom333 = true;
      }
    } catch (_) { ok = false; }
    try {
      // Prófíll skiptir aðeins um slóð (history-API) — beið áður eftir 700 ms púlsinum hér að ofan.
      // Einingarbreyta, ekki merki á fallinu: aðrir pappar (18, 24, 235, 451 …) vefja openDetail og skoða aðeins sitt
      // eigið merki á ysta laginu — merki hér myndi hverfa undir þeirra lagi og 333 vefja aftur í næstu umferð.
      if (!vefja._od && window.Companies && typeof Companies.openDetail === 'function') {
        vefja._od = 1;
        const od = Companies.openDetail;
        const w = function () {
          const r = od.apply(this, arguments);
          try { apply(); } catch (_) {}
          if (r && typeof r.then === 'function') r.then(() => { try { apply(); } catch (_) {} }, () => {});
          setTimeout(apply, 120);
          return r;
        };
        Object.keys(od).forEach(k => { try { w[k] = od[k]; } catch (_) {} });   // merki innri vafninga fylgja (18, 24, 235, 451)
        Companies.openDetail = w;
      }
    } catch (_) {}
    try {
      if (window.Modal && typeof Modal.open === 'function' && !Modal.open.__sz333) {
        const o = Modal.open, c = Modal.close;
        Modal.open = function () { const r = o.apply(this, arguments); seinna(0); setTimeout(apply, 260); return r; };
        Modal.open.__sz333 = true;
        if (typeof c === 'function') {
          Modal.close = function () { const r = c.apply(this, arguments); seinna(0); return r; };
          Modal.close.__sz333 = true;
        }
      }
    } catch (_) { ok = false; }
    try {
      if (window.AppSettings && AppSettings.onChange && !vefja._as) { vefja._as = 1; AppSettings.onChange(() => seinna(0)); }
    } catch (_) {}
    return ok;
  }
  vefja();
  [200, 800, 2000].forEach(ms => setTimeout(vefja, ms));

  // Viewport-vaktin er í 336. Önnur hér skrifaði til baka um leið og 336.

  function boot() { mountCss(); apply(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  [200, 800, 2000].forEach(ms => setTimeout(boot, ms));

  window.AppPageZoom = {
    get: () => sidustaerd,
    set: z => setS((+z || 1) / C()),
    getS: () => nu.s,
    setS,
    endurstilla,
    lykill: () => nu.k,
    nafn: () => nafn(nu.k, nu.el),
    uppruni: () => nu.uppruni,
    flokkur,
    stillingar: () => stillingar()[flokkur()],
    opna, loka, vixla,
    prufa: s => { prufaS = (s == null) ? null : klemmaAbs(s); apply(); return prufaS; },   // yfirferð: fer undir gólfið
    // Yfirlag sem opnast/lokast utan Modal (410) kallar hér svo stærðin gildi strax, ekki eftir 700 ms vaktina
    endurmeta: () => { try { apply(); } catch (_) {} },
    MIN: SMIN,
    golf, setGolf: v => setGolf(v),
    version: '333-sidustaerd'
  };
  window.SlokkHubViewport = HUB_VP;
  console.log('[patch-333] síðustærð per síðu (þjónn)');
})();
/* === END SÍÐUSTÆRÐ === */
