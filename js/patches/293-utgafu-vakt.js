/* js/patches/293-utgafu-vakt.js
   ─────────────────────────────────────────────────────────────────
   ÚTGÁFU-VAKT — „ennþá tómt" vandinn leystur í eitt skipti fyrir öll.

   Vandinn (30.07.2026, kostaði marga daga): lagfæring fer í framleiðslu, en
   opinn flipi (eða uppsett app á síma) heldur áfram að keyra GAMLA kóðann.
   Notandinn sér óbreytt vandamál og segir réttilega „þetta er ekki komið" —
   á meðan mælingar á framleiðslunni sýna allt í lagi. Enginn hefur leið til
   að sjá misræmið; niðurstaðan er dagur í hringi.

   Lausnin: appið ber byggingar-auðkenni (window.BUILD, stimplað af
   build-dist.js) og sækir /build.json reglulega. Sé auðkennið á þjóninum
   ANNAÐ en það sem flipinn keyrir birtist áberandi borði neðst:
       „🔄 Nýrri útgáfa er komin — Endurhlaða"
   Þegar nýrri útgáfa sést er Cache Storage tæmt strax (gamall 231/305/343/287
   má ekki sitja). Takkinn afskráir svo service worker áður en hann endurhleður.

   Athugað: við ræsingu (5 s), á 3 mín fresti, og í hvert sinn sem flipinn fær
   fókus aftur (algengasta tilvikið — flipi sem hefur legið opinn í marga tíma).
   Ekkert er sótt þegar flipinn er falinn.

   Á ALDREI að endurhlaða sjálfkrafa — notandinn gæti verið í miðri skráningu.
   Borðinn er tillaga, aldrei rof. Hann man líka höfnun (✕) fyrir ÞÁ útgáfu svo
   hann suði ekki, en birtist aftur þegar enn nýrri útgáfa kemur.

   EIN UNDANTEKNING (06.12.2026): GLEYMDUR flipi. Mælt: einn falinn flipi á
   útgáfu 330a9ee (05.11) á skrifstofuvél, opinn á #company/192, sendi 2.150
   hafnaðar beiðnir (401) á sólarhring til Supabase — og 30.11 voru tveir slíkir
   með 10.110 villur á viku. Borðinn hér að ofan birtist aldrei því flipinn er
   FALINN, svo enginn sér hann. Nú endurhleðst flipi sjálfur ef ALLT þetta á við:
   hann hefur verið falinn samfellt í 2 klst., ný útgáfa er á þjóninum, og enginn
   hefur skrifað í hann síðustu 10 mín áður en hann faldist (enginn reitur í
   miðri skráningu). Hash-slóðin helst, svo hann opnast á sama stað. */
(() => {
  if (window.__utgafuVaktInstalled) return;
  window.__utgafuVaktInstalled = true;

  // 30.12.2026 (Agnar: „þurfa url in að vera alltaf með þessum númerum"): ?_v=<tími> þjónar aðeins sjálfri endurhleðslunni
  // (ferskt index.html). Þegar síðan er komin er það tekið af slóðinni svo það fylgi ekki bókamerkjum og tenglum.
  try {
    const u = new URL(location.href);
    if (u.searchParams.has('_v')) { u.searchParams.delete('_v'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); }
  } catch (_) {}

  const MINE = (window.BUILD && window.BUILD.commit) || null;
  if (!MINE) return;                       // ekki stimplað (t.d. staðbundin keyrsla) → sleppa
  const HUNSA_KEY = 'utgafa_hunsa_v1';
  let bannerOn = false;
  /* ÁRAMÓT (30.12.2026): margir pappar lesa ártalið einu sinni við hleðslu. Flipi sem stendur opinn yfir áramót sýnir því og skráir á gamla
     árið þar til hann er endurhlaðinn, þótt útgáfan sé sú sama. Sami borði og sama regla um gleymdan flipa gilda þá líka. */
  const ARID = new Date().getFullYear(), nyttAr = () => new Date().getFullYear() !== ARID;

  const hunsad = () => { try { return localStorage.getItem(HUNSA_KEY) || ''; } catch (_) { return ''; } };

  async function hreinsaSkyndiminni() {
    // Drop leftover Cache Storage (legacy SW names, old 231/305/343/287)
    // as soon as a newer build is seen, so the next reload cannot replay it.
    // Þögnin í báðum catch-unum hér að neðan er RÉTT (yfirfarið 17.09.2026):
    // þetta er hrein skyndiminnis-hreinsun. Engin gögn eru skrifuð, ekkert
    // tapast og engin staða verður ósönn þótt hún bregðist — versta útkoman er
    // að notandinn þurfi að endurhlaða aftur. Kallarinn hreinsaOgEndurhlada
    // afskráir auk þess service worker-a og endurhleður með ?_v-tímastimpli,
    // svo gömul útgáfa kemst hvort eð er ekki í gegn. Aðvörun hér væri hávaði
    // um verk sem notandinn bað aldrei um.
    try {
      if (window.caches && caches.keys) {
        const ks = await caches.keys();
        await Promise.all(ks.map(k => caches.delete(k)));
      }
    } catch (_) {}
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) {
        const r = await navigator.serviceWorker.getRegistration();
        if (r && r.update) await r.update();
      }
    } catch (_) {}
  }

  async function hreinsaOgEndurhlada() {
    // Cache Storage + service worker geta borið gamla útgáfu áfram þótt
    // netþjónninn sé með nýja — hreinsa BÆÐI áður en endurhlaðið er.
    await hreinsaSkyndiminni();
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) {
        const rs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(rs.map(r => r.unregister()));
      }
    } catch (_) {}
    // Cache-busting fyrirspurn tryggir ferskt index.html frá netþjóni.
    try { location.replace(location.pathname + '?_v=' + Date.now() + location.hash); }
    catch (_) { location.reload(); }
  }

  function syna(nyr) {
    if (bannerOn || hunsad() === nyr) return;
    bannerOn = true;
    const wrap = document.createElement('div');
    wrap.id = '_utgafa-bordi';
    wrap.style.cssText =
      'position:fixed;left:50%;transform:translateX(-50%);bottom:18px;z-index:2147483000;' +
      'display:flex;align-items:center;gap:12px;max-width:calc(100vw - 24px);' +
      'background:linear-gradient(150deg,#1d4ed8,#1e3a8a);color:#fff;border:1px solid #1e40af;' +
      'border-radius:12px;padding:11px 14px;box-shadow:0 12px 30px -10px rgba(0,0,0,.55);' +
      'font-family:system-ui,sans-serif;font-size:13.5px;font-weight:600';
    wrap.innerHTML =
      '<span style="line-height:1.35">🔄 ' + (/^ar-/.test(nyr) ? 'Nýtt ár er gengið í garð' : 'Nýrri útgáfa er komin') +
      '<span style="display:block;font-weight:400;font-size:11.5px;opacity:.85">' +
      (/^ar-/.test(nyr) ? 'síðan var opnuð ' + ARID + ' · endurhlaða svo skráð sé á ' + nyr.slice(3) : 'þú keyrir ' + MINE + ' · ný ' + nyr) + '</span></span>' +
      '<button type="button" id="_utgafa-nu" style="border:0;background:#fff;color:#1e3a8a;' +
      'border-radius:9px;padding:8px 14px;font:inherit;font-weight:700;cursor:pointer;white-space:nowrap">Endurhlaða</button>' +
      '<button type="button" id="_utgafa-ekki" title="Ekki núna" style="border:0;background:transparent;' +
      'color:#c7d7fe;font:inherit;font-size:16px;cursor:pointer;padding:2px 4px">✕</button>';
    document.body.appendChild(wrap);
    wrap.querySelector('#_utgafa-nu').addEventListener('click', () => {
      const b = wrap.querySelector('#_utgafa-nu');
      b.disabled = true; b.textContent = '⏳ …';
      hreinsaOgEndurhlada();
    });
    wrap.querySelector('#_utgafa-ekki').addEventListener('click', () => {
      try { localStorage.setItem(HUNSA_KEY, nyr); } catch (_) {}
      wrap.remove(); bannerOn = false;
    });
  }

  async function athuga() {
    if (document.hidden || bannerOn) return;
    if (nyttAr()) { syna('ar-' + new Date().getFullYear()); return; }
    try {
      const r = await fetch('/build.json?_=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) return;                    // eldri deploy án build.json → þegja
      const j = await r.json();
      if (j && j.commit && j.commit !== MINE) {
        hreinsaSkyndiminni();
        syna(j.commit);
      }
    } catch (_) { /* net niðri → þegja, reynt aftur síðar */ }
  }

  // ── Gleymdur flipi (06.12.2026, sjá haus) ──────────────────────────────────
  const FALINN_MS = 2 * 3600 * 1000, SKRIF_MS = 10 * 60 * 1000;
  let falinnFra = document.hidden ? Date.now() : 0, sidastSkrifad = 0;
  document.addEventListener('visibilitychange', () => { falinnFra = document.hidden ? Date.now() : 0; });
  ['input', 'keydown', 'change'].forEach(ev => document.addEventListener(ev, e => { if (e.isTrusted) sidastSkrifad = Date.now(); }, true));
  function iMidriSkraningu() {
    if (sidastSkrifad && falinnFra && falinnFra - sidastSkrifad < SKRIF_MS) return true;
    const a = document.activeElement;
    return !!(a && (a.isContentEditable || /^(TEXTAREA|SELECT)$/.test(a.tagName) ||
      (a.tagName === 'INPUT' && !/^(button|submit|checkbox|radio|hidden|file|range|color)$/i.test(a.type || ''))) &&
      String(a.value || a.textContent || '').trim() !== '');
  }
  async function gleymdurFlipi() {
    if (!document.hidden || !falinnFra || Date.now() - falinnFra < FALINN_MS) return;
    if (iMidriSkraningu()) return;
    if (nyttAr()) { hreinsaOgEndurhlada(); return; }
    try {
      const r = await fetch('/build.json?_=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) return;
      const j = await r.json();
      if (j && j.commit && j.commit !== MINE && document.hidden) hreinsaOgEndurhlada();
    } catch (_) { /* net niðri → reynt aftur eftir 10 mín */ }
  }

  setTimeout(athuga, 5000);
  setInterval(athuga, 180000);
  setInterval(gleymdurFlipi, 600000);
  window.addEventListener('focus', athuga);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) athuga(); });

  // Handvirkt: UtgafuVakt.athuga() í console, og .endurhlada() þvingar hreinsun.
  window.UtgafuVakt = { athuga, endurhlada: hreinsaOgEndurhlada, hreinsa: hreinsaSkyndiminni, minUtgafa: MINE, gleymdurFlipi, iMidriSkraningu };
})();
