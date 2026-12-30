/* === 500 · FYRIRTÆKJAPRÓFÍLL — HÖNNUN I (09.11.2026) ===
 *
 * Agnar 09.11.2026: nýtt útlit á fyrirtækjaprófílnum (Design-striginn, Fyrirtaeki-I): einn þéttur upplýsingagluggi, þrískipt
 * Samskiptabox og sjö flipar neðst. FRAMSETNINGARBREYTING EINGÖNGU. Á bak við rofa: ?prof=2 í slóðinni (?prof=1 slekkur).
 *
 * REGLUR (Agnar): engin gögn, tafla, dálkur, join eða skrif breytast.
 *   - Enginn nýr lestur úr gagnagrunni og ENGIN skrif hér. Hver reitur í glugganum er lesinn úr sama DOM-i og gamli
 *     prófíllinn teiknar (banner 363/402/405, Úttekt 404, Skjöl 403, Samskipti 286) — sama tala, sama dagsetning.
 *   - Allir takkar eru UMBOÐ: smellur hér keyrir `click()` á upprunalega takkann, sem er áfram í DOM-inu (falinn með CSS).
 *     Þar með er skrifleiðin, Confirm-glugginn og samstillingin nákvæmlega þau sömu og áður.
 *   - Engum hnút er FLUTT til (reglan um tvo pabba á sama hnút, CLAUDE.md „Stöðugt viðmót" 4). Flipar eru CSS-sýnileiki á
 *     núverandi köflum; nýju hnútarnir eru okkar eigin (#p2-*) og enginn annar patch snertir þá.
 *   - Reitur án heimildar í kóðanum er FALINN (ekki tómur, ekki skáldaður): Fyrirtækjaskrá (heimilisfang/starfsemi),
 *     Rekstrarfélag og fjöldi brunaslangna/reykskynjara/eininga ef þær tegundir eru ekki í tækjalistanum.
 *   - Allt úr gamla prófílnum er áfram aðgengilegt: „Breyta upplýsingum" opnar gamla bannerinn (inline-reitir, mynd,
 *     athugasemd, Fleiri upplýsingar, Brunaáætlun, Rýmingaráætlun …) og ⋯-valmyndin geymir hina aðgerðatakkana.
 *
 * Gildissvið: tölva OG sími (gámafyrirspurn @container p2c + @media ≤ 900 px; síminn er 980 px breiður, sjá slokkvitaeki-layout §9).
 */
(function () {
  'use strict';
  if (window.__profill500) return;
  window.__profill500 = true;

  /* ---------- rofi: SJÁLFGEFIÐ á fyrir alla síðan 19.11.2026 (Agnar: „keyra þessa breytingu á allt“); ?prof=1 sýnir gamla útlitið. Áður: ?prof=2 í slóðinni (engin vafra-geymsla; slóðin heldur honum meðan flett er í appinu) ---------- */
  function erKveikt() {
    try { return new URLSearchParams(location.search).get('prof') !== '1'; } catch (e) { return false; }
  }
  var KVEIKT = erKveikt();
  window.Prof2 = { kveikt: function () { return KVEIKT; } };
  if (!KVEIKT) return;

  /* Allir viðskiptavinir o.fl. opnuðu viðskiptavinasíðuna (158). Agnar 19.11.2026: „allir sem eru skráðir inn sem
     viðskiptavinur“ fá sama prófíl → VidskDetail.show beinist á fyrirtækjaprófílinn. Upprunalega fallið lifir í ⋯
     („Viðskiptavinasíða (eldri)“) því þar eru áskriftartakkarnir. Engu eytt. */
  var GAMLA_KUNNASIDA = null;
  function beinaKunnasidu() {
    var V = window.VidskDetail;
    if (!V || typeof V.show !== 'function' || V.show.__p2) return !!(V && V.show && V.show.__p2);
    GAMLA_KUNNASIDA = V.show;
    var nytt = function (coId) {
      if (coId && typeof window._openCompanySafe === 'function') return window._openCompanySafe(coId);
      return GAMLA_KUNNASIDA.apply(this, arguments);
    };
    nytt.__p2 = true;
    V.show = nytt;
    return true;
  }
  if (!beinaKunnasidu()) { var _bk = 0, _bt = setInterval(function () { if (beinaKunnasidu() || ++_bk > 60) clearInterval(_bt); }, 500); }

  var F = ':not(#_p2a):not(#_p2b):not(#_p2c)';
  var M = 'html body #companies-main.p2' + F;
  var FX = ':not(#_p2d):not(#_p2e):not(#_p2f):not(#_p2g):not(#_p2h):not(#_p2i):not(#_p2j)';
  var G = M + FX;
  var GRAIN = 'url("data:image/svg+xml,%3Csvg viewBox=\'0 0 120 120\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cfilter id=\'n\'%3E%3CfeTurbulence type=\'fractalNoise\' baseFrequency=\'0.85\' numOctaves=\'2\' stitchTiles=\'stitch\'/%3E%3C/filter%3E%3Crect width=\'100%25\' height=\'100%25\' filter=\'url(%23n)\'/%3E%3C/svg%3E")';
  var METAL = 'radial-gradient(90% 80% at 12% 0%,rgba(148,163,184,.16) 0%,rgba(15,23,42,0) 60%),radial-gradient(70% 70% at 92% 100%,rgba(59,130,246,.08) 0%,transparent 65%),linear-gradient(180deg,#121621 0%,#0b0e15 58%,#080a0f 100%)';
  var GRAENN = 'linear-gradient(145deg,#010d05 0%,#06331a 20%,#0e5a2e 43%,#16783f 53%,#073a1d 74%,#010f06 100%)';
  var MONO = '"JetBrains Mono",ui-monospace,monospace';
  var SERIF = '"Playfair Display",Georgia,serif';
  var SANS = '"IBM Plex Sans",system-ui,-apple-system,sans-serif';
  /* Brunastál C — Djúpt Skarp-Stál (07.12.2026) */
  var INNI_STAL = METAL;
  var INNI_RAUTT = 'radial-gradient(95% 85% at 8% 0%,rgba(239,68,68,.34) 0%,rgba(127,29,29,.12) 42%,transparent 72%),radial-gradient(65% 75% at 95% 100%,rgba(185,28,28,.16) 0%,transparent 65%),linear-gradient(180deg,#1c0a0d 0%,#100507 62%,#0a0305 100%)';
  var INNI_GRAENT = 'radial-gradient(95% 85% at 8% 0%,rgba(16,185,129,.34) 0%,rgba(6,78,59,.10) 42%,transparent 72%),radial-gradient(65% 75% at 95% 100%,rgba(5,150,105,.16) 0%,transparent 65%),linear-gradient(180deg,#081912 0%,#040e0a 62%,#030907 100%)';
  var R_STAL = 'linear-gradient(160deg,rgba(255,255,255,.32) 0%,rgba(148,163,184,.14) 35%,rgba(255,255,255,.06) 70%,rgba(255,255,255,.18) 100%)';
  var R_GULL = 'linear-gradient(160deg,rgba(253,230,138,.85) 0%,rgba(245,158,11,.34) 40%,rgba(120,53,15,.22) 75%,rgba(251,191,36,.48) 100%)';
  var R_GRAENT = 'linear-gradient(160deg,rgba(110,231,183,.78) 0%,rgba(16,185,129,.30) 40%,rgba(6,78,59,.22) 75%,rgba(52,211,153,.42) 100%)';
  var R_RAUTT = 'linear-gradient(160deg,rgba(252,165,165,.78) 0%,rgba(239,68,68,.30) 40%,rgba(127,29,29,.22) 75%,rgba(248,113,113,.42) 100%)';
  var HN_STAL = 'radial-gradient(circle at 35% 30%,#f4f6f8 0%,#aab1bb 40%,#3b3f46 100%)';
  var HN_GULL = 'radial-gradient(circle at 40% 35%,#fff3c4 0%,#f0a83c 45%,#7a4a08 100%)';
  var HN_GRAENT = 'radial-gradient(circle at 40% 35%,#d8ffe6 0%,#23a35a 45%,#073a1d 100%)';
  var HN_RAUTT = 'radial-gradient(circle at 40% 35%,#ffd6d0 0%,#e25555 45%,#5a0a0a 100%)';
  var GR = 'linear-gradient(180deg,#63b88c 0%,#1f6f42 35%,#0c3d22 60%,#1a5a35 100%)';
  var GU = 'linear-gradient(180deg,#e2c67a 0%,#9c7c2c 35%,#5c4412 60%,#8c6c24 100%)';
  var RA = 'linear-gradient(180deg,#d97878 0%,#8a2020 35%,#4a0d0d 60%,#7a1a1a 100%)';
  var HNODIN = '<span class="hn" style="top:6px;left:6px" aria-hidden="true"></span><span class="hn" style="top:7px;right:24px" aria-hidden="true"></span><span class="hn" style="bottom:7px;left:24px" aria-hidden="true"></span><span class="hn" style="bottom:6px;right:6px" aria-hidden="true"></span>';

  var TABS = [
    ['skjol', 'Skjöl og reikningar'],
    ['glosur', 'Glósur'],      /* 27.12.2026 (Agnar): frjáls skjöl og töflur með myndum (594), á öllum fyrirtækjum */
    ['slt', 'Slökkvitækjaþjónusta'],
    ['bk', 'Brunakerfisþjónusta'],
    ['ud', 'Vatnsúðakerfi'],   /* 28.11.2026 (Agnar): eigin þjónustuflipi, ljósblár — sést aðeins þegar kerfið er í þjónustu hjá okkur (stadur_kerfi) */
    ['sk', 'Slökkvikerfi'],    /* 03.12.2026 (prófun á lifandi síðu): slökkvikerfisblaðið (386, 🍳) átti engan flipa — flísin þess var falin 28.11 og
                                  blaðið sást aðeins undir „Brunakerfisþjónusta“ eftir komu af síðunni „Slökkvikerfis skoðun“. Sést þegar staðurinn á slökkvikerfi. */
    ['st', 'Stigleiðsla'],     /* 30.11.2026 (Agnar): eigin þjónustuflipi, messing — sést aðeins þegar staðurinn er í stigleiðsluþjónustu (v_thjonusta_stada) */
    ['ne', 'Neyðarlýsing'],    /* 27.12.2026 (Agnar): skýrsluflipi neyðarlýsingar (591), sést aðeins í þjónustu */
    ['teikn', 'Teikningar'],
    ['bygg', 'Byggingarupplýsingar'],
    ['kjor', 'Sérkjör'],
    ['adrar', 'Aðrar þjónustur']
  ];
  /* hvaða núverandi kaflar tilheyra hvaða flipa (sami hnúturinn má vera í tveimur — CSS, ekki flutningur) */
  var KAFLAR = [
    ['._dyg-section', 'skjol'],
    ['#_gl593', 'glosur'],
    ['.uttekt-cols', 'slt'],
    ['#_hsp-spjald', 'slt'],
    ['#vbu-section', 'slt'],
    ['#_sks-tabs', 'slt bk'],   /* þjónustuflipar 274 (Slökkvitæki / Brunakerfi …) — sýnilegir í báðum, samstilltir við okkar flipa */
    ['#_sks-host', 'sk'],
    ['#_sks-bru', 'bk'],
    ['#_kt450', 'bk adrar'],
    ['#_ud539', 'ud'],          /* vinnuform vatnsúðakerfis (539) */
    ['#_st543', 'st'],          /* skýrsluform stigleiðslu (543) */
    ['#_ne591', 'ne'],          /* skýrsluform neyðarlýsingar (591) */
    ['#_bs468', 'bygg'],
    ['#co-fp-section', 'teikn'],
    ['#_bgm477', 'bygg teikn'],
    ['._afsl-box', 'kjor']
  ];

  var css =
    M + '{display:flex!important;flex-direction:column}' +
    G + ' > *{flex:none!important;min-height:0}' +
    G + ' > #p2-haus,' + G + ' > #p2-msimi,' + G + ' > #p2-kpi,' + G + ' > #p2-glugg,' + G + ' > #p2-samsk,' + G + ' > #p2-teikn,' + G + ' > #p2-adrar{overflow:visible!important}' +
    /* 30.12.2026 (Agnar, skjámynd: fliparnir stóðu fyrir ofan spjöldin): röðin er föst — haus, spjöld, húsið, samskipti og SVO fliparnir. */
    G + ' > #p2-haus,' + G + ' > #p2-msimi{order:1!important}' + G + ' > #p2-kpi{order:2!important}' + G + ' > #p2-glugg{order:3!important}' + G + ' > .co-banner{order:4!important}' +
    G + ' > #p2-samsk,' + G + ' > ._samskipti-host{order:5!important}' + G + ' > #p2-flipar{order:6!important}' + G + ' > #p2-teikn{order:7!important}' + G + ' > #p2-adrar{order:8!important}' + G + ' > #p2-bygg{order:8!important}' +
    G + ' > [data-p2t]:not(#p2-teikn):not(#p2-adrar):not(#p2-bygg){order:9}' + G + ' > *:not([id^="p2-"]):not(.co-banner):not(._samskipti-host):not([data-p2t]){order:10}' +
    G + ' > div:first-child{display:none!important}' +
    G + ' > .co-banner:not(.p2-open){display:none!important}' +
    G + ' > .p2-gomul{display:none!important}' +
    /* 24.12.2026 (hopp): 129 hengir „Upplýsingar um úttekt“ aftast í #companies-main og 224 flytur það í #_ctc-slot í næsta tifi —
       á meðan stóð það (237 px) á milli gluggans og flipanna (mælt: 407 px hopp niður og aftur upp). Falið þar til það er komið á sinn stað. */
    G + ' > #_ctc-notes,' + G + ' > #_ctc-section{display:none!important}' +
    '#companies-main .p2-merkid.saeki{background:linear-gradient(145deg,#1b2029 0%,#343b47 45%,#1b2029 100%)}' +
    '#companies-main .p2-samsk.saeki .c2{min-height:330px}' +
    /* 26.11.2026 (Agnar: „neðra fyrirtækjaboxið … færa upplýsingarnar upp … notað efra boxið"): „Allir reitir" sýndi gamla
       bannerinn sem STAKT box fyrir neðan. Nú er hann FÆRÐUR INN Í efra spjaldið (#p2-glugg) — settBannerStad() — og stílaður
       sem dökkt framhald neðst í SAMA boxi: eitt box, ekki tvö. Tvítekni hausinn falinn (nafn/kt eru í p2-haus), allt annað
       stendur eftir (tengiliðir, byggingartölur, götusýn m/upphleðslu, Hreyfingaryfirlit). Lokað → færður aftur sem beint barn
       (þá felur `.co-banner:not(.p2-open){display:none}` hann). */
    G + ' #p2-glugg > .co-banner.p2-open{grid-column:1 / -1!important;grid-row:auto!important;margin:12px -20px -36px!important;padding:14px 20px 28px!important;border:0!important;border-top:1px solid rgba(255,255,255,.16)!important;border-radius:0!important;box-shadow:none!important;background:' + METAL + '!important;color:#e8eaee!important;overflow:visible}' +
    G + ' #p2-glugg > .co-banner.p2-open > .co-banner-id{display:none!important}' +
    G + ' #p2-glugg > .co-banner.p2-open [class*="_bupp"],' + G + ' #p2-glugg > .co-banner.p2-open [class*="_fasteign"],' + G + ' #p2-glugg > .co-banner.p2-open .co-banner-right,' + G + ' #p2-glugg > .co-banner.p2-open .co-banner-right *,' + G + ' #p2-glugg > .co-banner.p2-open .b405-facts,' + G + ' #p2-glugg > .co-banner.p2-open .co-bupp,' + G + ' #p2-glugg > .co-banner.p2-open .co-mynd,' + G + ' #p2-glugg > .co-banner.p2-open label,' + G + ' #p2-glugg > .co-banner.p2-open small{color:#d6dce7!important}' +
    G + ' #p2-glugg > .co-banner.p2-open ._bupp-lina{background:rgba(255,255,255,.05)!important;border:1px solid rgba(255,255,255,.1)!important;box-shadow:none!important}' +
    G + ' #p2-glugg > .co-banner.p2-open .co-bupp-reitur,' + G + ' #p2-glugg > .co-banner.p2-open .co-banner-note,' + G + ' #p2-glugg > .co-banner.p2-open input,' + G + ' #p2-glugg > .co-banner.p2-open textarea{background:rgba(0,0,0,.28)!important;color:#e8eaee!important;border-color:rgba(255,255,255,.14)!important}' +
    G + ' #p2-glugg > .co-banner.p2-open .btn-outline,' + G + ' #p2-glugg > .co-banner.p2-open ._bupp-flis,' + G + ' #p2-glugg > .co-banner.p2-open ._anf-takki,' + G + ' #p2-glugg > .co-banner.p2-open ._bupp-vixl,' + G + ' #p2-glugg > .co-banner.p2-open .co-mynd-upp{background-image:none!important;background:rgba(255,255,255,.08)!important;color:#e8eaee!important;border-color:rgba(255,255,255,.24)!important}' +
    G + ' #p2-glugg > .co-banner.p2-open .b405-facts span{background:rgba(255,255,255,.08)!important;color:#eef1f5!important;border:1px solid rgba(255,255,255,.16)!important}' +
    /* 07.12.2026 (Agnar, skjáskot með örvum: „grey on grey … hard to see"): spanið að ofan fékk ljósan lit, en
       ::before-merkið (STAÐUR/SÍMI/NETFANG) og gildin í <a>/<b> eiga sínar EIGIN litareglur úr 402 (#2b313c/
       #1f2530 — dökkt, hannað fyrir hvítan bakgrunn) sem vinna alltaf á arf úr foreldri, !important eða ekki.
       Mælt: #d6dce7 á merki og #eef1f5 á gildi gefa ≥5.6:1 á móti þessum dökka bakgrunni (WCAG AA 4.5:1 lágmark). */
    G + ' #p2-glugg > .co-banner.p2-open .b405-facts .co-banner-facts>span::before{color:#d6dce7!important}' +
    G + ' #p2-glugg > .co-banner.p2-open .b405-facts .co-banner-facts a,' + G + ' #p2-glugg > .co-banner.p2-open .b405-facts .co-banner-facts b{color:#eef1f5!important}' +
    '#companies-main #p2-glugg > .co-banner.p2-open .b405-facts .co-banner-facts>span:has(a[data-adr-maps]) a::after{content:none!important}' +
    '#companies-main .p2-sec .p2-gmaps{position:absolute;right:0;top:-5px;bottom:0;display:flex;align-items:center;padding-left:12px;font:700 11.5px system-ui,sans-serif;letter-spacing:0;text-transform:none;color:#b42318;text-decoration:underline;white-space:nowrap}' +
    '#companies-main .p2-d3 .p2-sec{position:relative}' +
    G + ' .p2-sec .p2-gmaps{color:#ff9d8a!important}' +
    G + ' #p2-glugg > .co-banner.p2-open .co-mynd-vefja,' + G + ' #p2-glugg > .co-banner.p2-open .co-mynd-flis{background:#0d0d10!important;border-color:rgba(255,255,255,.12)!important}' +
    G + ' > [data-p2t]{margin-top:10px!important}' +
    G + '[data-p2tab="skjol"] > [data-p2t]:not([data-p2t~="skjol"]),' +
    G + '[data-p2tab="glosur"] > [data-p2t]:not([data-p2t~="glosur"]),' +
    G + '[data-p2tab="slt"] > [data-p2t]:not([data-p2t~="slt"]),' +
    G + '[data-p2tab="bk"] > [data-p2t]:not([data-p2t~="bk"]),' +
    G + '[data-p2tab="ud"] > [data-p2t]:not([data-p2t~="ud"]),' +
    G + '[data-p2tab="st"] > [data-p2t]:not([data-p2t~="st"]),' +
    G + '[data-p2tab="ne"] > [data-p2t]:not([data-p2t~="ne"]),' +
    G + '[data-p2tab="sk"] > [data-p2t]:not([data-p2t~="sk"]),' +
    G + '[data-p2tab="teikn"] > [data-p2t]:not([data-p2t~="teikn"]),' +
    G + '[data-p2tab="bygg"] > [data-p2t]:not([data-p2t~="bygg"]),' +
    G + '[data-p2tab="kjor"] > [data-p2t]:not([data-p2t~="kjor"]),' +
    G + '[data-p2tab="adrar"] > [data-p2t]:not([data-p2t~="adrar"]){display:none!important}' +
    /* haus + gluggi */
    '#companies-main .p2-haus{display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:9px 14px;color:#fff;border-radius:14px 14px 0 0;background:' + METAL + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.15);border-bottom:1px solid rgba(255,255,255,.08);-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;text-rendering:optimizeLegibility}' +
    '#companies-main .p2-til{height:36px;border-radius:9px;border:0;cursor:pointer;font:600 13px "IBM Plex Sans",system-ui,sans-serif;padding:0 12px;color:#eef1f4;background:linear-gradient(180deg,#3d4048,#1c1e23);outline:1px solid #000;display:inline-flex;align-items:center;gap:6px}' +
    '#companies-main .p2-til.p2-silf{color:#11141c;background:linear-gradient(180deg,#fdfdfe,#e3e7ee);outline:1px solid rgba(20,24,34,.16)}' +
    '#companies-main .p2-haus .p2-nm{flex:1 1 230px;min-width:0}' +
    '#companies-main .p2-haus .p2-haus-adgerdir{display:flex;gap:6px;align-items:center;flex:none;margin-left:auto}' +
    '#companies-main .p2-haus .p2-thjonustustada{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,205px),1fr));gap:6px;flex:1 0 100%}' +
    '#companies-main .p2-haus .p2-thjonustustada :is(.p2-skod,.p2-merkid){padding:7px 10px;gap:6px;min-width:0}' +
    '#companies-main .p2-haus .p2-thjonustustada :is(.p2-skod,.p2-merkid) b{font-size:15px}' +
    '#companies-main .p2-haus .p2-thjonustustada small{overflow-wrap:anywhere}' +
    '#companies-main .p2-til.p2-gr{color:#fff;background:' + GRAENN + ';outline:1px solid rgba(52,168,98,.55)}' +
    '#companies-main .p2-til:hover{filter:brightness(1.1)}' +
    '#companies-main .p2-mono{width:42px;height:42px;border-radius:10px;flex:none;display:flex;align-items:center;justify-content:center;font:800 18px ' + SERIF + ';background:linear-gradient(145deg,#0d0102 0%,#380506 20%,#6c0d10 43%,#971515 53%,#420607 74%,#100102 100%)}' +
    '#companies-main .p2-haus .p2-nafn,#companies-main .p2-haus h1{margin:0;font:800 22px/1.1 ' + SERIF + ';letter-spacing:-.005em;overflow-wrap:anywhere;color:#fff!important;-webkit-text-fill-color:#fff!important;text-shadow:0 2px 6px rgba(0,0,0,.55)!important}' +
    '#companies-main .p2-haus .p2-ktlina{display:flex;align-items:center;gap:6px;margin-top:4px;flex-wrap:wrap;font:12px ' + MONO + ';color:#d9dee6!important;-webkit-text-fill-color:#d9dee6!important}' +
    '#companies-main .p2-merki,#companies-main .p2-haus .p2-merki{font:700 11.5px ' + MONO + ';background:#eceff4;color:#11141c!important;-webkit-text-fill-color:#11141c!important;border-radius:5px;padding:1px 7px;text-decoration:none}' +
    /* 24.11.2026: Úr þjónustu (405 setur data-st="stal") var grænt því aðeins ut/af voru rautt — dark metal red eins og .p2-mono */
    '#companies-main .p2-plata,#companies-main .p2-haus .p2-plata{font:700 11px ' + MONO + ';letter-spacing:.1em;border-radius:5px;padding:1px 7px;color:#fff!important;-webkit-text-fill-color:#fff!important;background:linear-gradient(145deg,#06331a,#16783f);text-transform:uppercase}' +
    '#companies-main .p2-plata[data-st="ut"],#companies-main .p2-plata[data-st="af"],#companies-main .p2-plata[data-st="stal"]{background:' + R_RAUTT + '}' +
    '#companies-main .p2-skod{display:flex;align-items:center;gap:10px;border-radius:10px;padding:6px 12px;color:#fff;background:' + GRAENN + '}' +
    '#companies-main .p2-skod[data-s="am"]{background:linear-gradient(150deg,#5a3f08,#9a6a14)}' +
    '#companies-main .p2-skod[data-s="rd"]{background:linear-gradient(150deg,#5b1010,#a01818)}' +
    '#companies-main .p2-skod b{font:800 18px/1 ' + SERIF + ';display:block}' +
    '#companies-main .p2-skod .t{font:700 10px ' + MONO + ';letter-spacing:.14em;color:#d9dee6}' +
    /* hvítur texti á lituðu merki, líka þegar annað þema litar <b>/<small> (Agnar 19.11: „texti sést ekki") */
    G + ' .p2-skod b,' + G + ' .p2-merkid b{color:#fff!important}' + G + ' .p2-skod small,' + G + ' .p2-merkid small,' + G + ' .p2-merkid .t{color:#e6e9ee!important}' +
    '#companies-main .p2-skod small{font:11.5px ' + MONO + ';color:#d9dee6;margin-top:2px;display:block}' +
    '#companies-main .p2-glugg{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,.75fr) minmax(0,1.05fr) clamp(260px,32%,440px);grid-template-rows:auto auto;gap:0;padding:10px 0 0;background:linear-gradient(180deg,#e8ebf0,#dce1e8);border-radius:0 0 14px 14px;color:#11141c;box-shadow:0 22px 40px -22px rgba(0,0,0,.75),0 0 0 1px rgba(20,24,34,.35)}' +
    '#companies-main .p2-dalk{padding:0 14px;border-right:1px solid #c3cad5;min-width:0}' +
    '#companies-main .p2-sec{font:500 10px ' + MONO + ';letter-spacing:.18em;text-transform:uppercase;color:#3a4250;display:flex;align-items:center;gap:7px;padding:1px 0 5px;border-bottom:1px solid #c3cad5;margin-bottom:3px}' +
    '#companies-main .p2-sec:before{content:"";width:6px;height:6px;background:#c92a2a;transform:rotate(45deg);flex:none;box-shadow:0 0 6px rgba(201,42,42,.5)}' +
    '#companies-main .p2-sec.p2-næsta{margin-top:8px}' +
    '#companies-main .p2-kv{display:flex;align-items:baseline;gap:8px;font-size:13px;line-height:1.25;padding:3.5px 0;border-bottom:1px solid rgba(20,24,34,.06)}' +
    '#companies-main .p2-kv:last-child{border-bottom:0}' +
    '#companies-main .p2-kv .k{flex:none;width:104px;color:#4a5363;font-size:12.5px}' +
    '#companies-main .p2-kv .v{flex:1;min-width:0;font-weight:600;overflow-wrap:anywhere}' +
    '#companies-main .p2-kv .v.p2-heilt{white-space:normal;overflow-wrap:normal;word-break:normal}' +   /* símanúmer brotnar aldrei milli tölustafa; tvö númer brotna á bilinu á milli */
    '#companies-main .p2-kv .v a{color:inherit;text-decoration:none}' +
    '#companies-main .p2-kv .v a:hover{text-decoration:underline}' +
    '#companies-main .p2-kv .n,#companies-main .p2-n{font-family:' + MONO + ';font-weight:700;font-variant-numeric:tabular-nums}' +
    '#companies-main .p2-ck{width:16px;height:16px;border-radius:5px;background:linear-gradient(145deg,#06331a,#16783f);color:#fff;display:inline-flex;align-items:center;justify-content:center;flex:none;align-self:center;box-shadow:0 0 0 2px rgba(22,120,63,.18)}' +
    '#companies-main .p2-meira{border:0;background:none;color:#525b6b;font-weight:600;cursor:pointer;padding:0 2px;font-size:12.5px}' +
    '#companies-main .p2-gl-a{display:contents}#companies-main .p2-d1,#companies-main .p2-d2,#companies-main .p2-d3{box-sizing:border-box}#companies-main .p2-d1{min-height:var(--p2-d1,0px)}#companies-main .p2-d2{min-height:var(--p2-d2,0px)}#companies-main .p2-d3{min-height:var(--p2-d3,0px)}' +
    '#companies-main .p2-msimi{display:none}' +
    '#companies-main .p2-d1{grid-column:1;grid-row:1}#companies-main .p2-d2{grid-column:2;grid-row:1}#companies-main .p2-d3{grid-column:3;grid-row:1}' +
    '#companies-main .p2-mynd{grid-column:4;grid-row:1/span 2;display:flex;flex-direction:column;gap:8px;padding:0 12px 10px}' +
    '#companies-main .p2-mynd .ram{position:relative;flex:1;min-height:205px;border-radius:10px;background:#c3cad5 center/cover no-repeat;box-shadow:inset 0 0 0 1px rgba(255,255,255,.25),0 10px 20px -12px rgba(0,0,0,.6)}' +
    '#companies-main .p2-mynd .tak{display:flex;gap:6px}' +
    '#companies-main .p2-mynd .tak .p2-til{flex:1;justify-content:center}' +
    '#companies-main .p2-bæta{grid-column:1/-1;padding:10px 18px 0;font-size:12.5px;color:#525b6b}' +
    '#companies-main .p2-bæta button{border:0;background:none;cursor:pointer;font:600 12.5px "IBM Plex Sans",system-ui,sans-serif;color:#3a4250;text-decoration:underline}' +
    '#companies-main .p2-athug{grid-column:1/span 3;grid-row:2;align-self:end;display:flex;align-items:flex-start;gap:8px;padding:8px 14px 10px;margin-top:6px;border-top:1px solid #c3cad5}' +
    '#companies-main .p2-athug .alt{border:0;background:none;cursor:pointer;font:600 12px "IBM Plex Sans",system-ui,sans-serif;color:#3a4250;text-decoration:underline;white-space:nowrap;margin-top:6px}' +
    '#companies-main .p2-athug textarea{flex:1;min-width:0;height:38px;min-height:38px;max-height:110px;resize:none;line-height:19px;padding-top:5px!important;padding-bottom:5px!important;overflow-y:auto;border:0;border-radius:8px;background:#eef1f6;box-shadow:inset 0 2px 4px rgba(0,0,0,.18);padding:0 10px;font:13px "IBM Plex Sans",system-ui,sans-serif;color:#141822}' +
    '#companies-main .p2-athug textarea::placeholder{color:#525b6b}' +
    /* lykiltölur (hönnun A, 19.11.2026): ein röð kassa með lituðum toppi */
    '#companies-main .p2-kpi{display:grid;gap:12px;padding:16px;background:linear-gradient(180deg,#e8ebf0,#d6dbe3);border-top:1px solid #000;color:#11141c}' +
    '#companies-main .p2-kp{position:relative;background:linear-gradient(180deg,#fff,#f3f5f8);border-radius:12px;overflow:hidden;box-shadow:0 0 0 1px rgba(20,24,34,.16),0 10px 22px -14px rgba(0,0,0,.55);display:flex;flex-direction:column;min-width:0}' +
    '#companies-main .p2-kp.ramm-g{box-shadow:0 0 0 2px #16783f,0 10px 22px -14px rgba(0,0,0,.55)}' +
    '#companies-main .p2-kp.ramm-a{box-shadow:0 0 0 2px #c48a1f,0 10px 22px -14px rgba(0,0,0,.55)}' +
    '#companies-main .p2-kp .cap{height:5px}' +
    '#companies-main .p2-bygg{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:12px 16px;background:linear-gradient(180deg,#232833,#141822);color:#fff;border-radius:12px}' +
    '#companies-main .p2-bygg .t{font:700 11px ' + MONO + ';letter-spacing:.16em;text-transform:uppercase;color:#d9dee6}' +
    '#companies-main .p2-bygg .u{flex:1;min-width:0;font:600 13.5px "IBM Plex Sans",system-ui,sans-serif;color:#fff}' +
    '#companies-main .p2-kp .man.st-g{background:linear-gradient(180deg,#22c06a,#0a4a26)}' +
    '#companies-main .p2-kp .man.st-y{background:linear-gradient(180deg,#f2c35a,#9a6a14);color:#1a1300}' +
    '#companies-main .p2-kp .man.st-r{background:linear-gradient(180deg,#f0584c,#6b0b0b)}' +
    '#companies-main .p2-kp .mbord{display:grid;grid-template-columns:repeat(12,1fr);gap:2px}' +
    '#companies-main .p2-kp .mbord i{height:7px;border-radius:2px;background:rgba(255,255,255,.14);box-shadow:inset 0 1px 1px rgba(0,0,0,.35)}' +
    '#companies-main .p2-kp .mbord i.nu{outline:1.5px solid #fff;outline-offset:1px}' +
    '#companies-main .p2-kp .mbord i.on.st-g{background:#22c06a}#companies-main .p2-kp .mbord i.on.st-y{background:#f2c35a}#companies-main .p2-kp .mbord i.on.st-r{background:#f0584c}' +
    '#companies-main .p2-kp .flis3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}' +
    '#companies-main .p2-kp .flis3 span{background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.1);border-radius:6px;padding:4px 6px;min-width:0}' +
    '#companies-main .p2-kp .flis3 small{display:block;font:700 9px "JetBrains Mono",monospace;letter-spacing:.12em;text-transform:uppercase;color:#aab2bf}' +
    '#companies-main .p2-kp .flis3 b{display:block;font-size:11.5px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#companies-main .p2-kp .nota{font-size:11.5px;font-style:italic;color:#c3cad5;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '#companies-main .p2-merkid.am{background:linear-gradient(145deg,#2a1d02 0%,#5a3f08 30%,#9a6a14 55%,#3a2804 100%)}' +
    /* ── PLÖTURNAR: Brunastál C, sama útfærsla og hetjuspjöld Ársskoðunar (414 · .b414-k/.b414-i/.hn) ──
       Agnar 19.11.2026: „ekki rétta hönnunin … léleg útgáfa, lítill punktur, enginn dýpt“ → engin eftirlíking, heldur
       gildin úr 414: 2 px málmrammi (gull/grænt/rautt/stál), tvö skorin horn (18/16 px), burstuð innri plata, 3 px
       ljósrönd efst, fjögur hnoð með glóð, LED með geislabaug, Playfair 40–44 px með skugga, innfelldar málmsúlur. */
    '#companies-main .p2-kpi{background:linear-gradient(180deg,#e8ebf0,#d6dbe3)!important;padding:11px 14px!important;gap:10px!important}' +
    G + ' .p2-kp{--fr:' + R_STAL + ';--in:' + INNI_STAL + ';--tl:linear-gradient(90deg,transparent,rgba(255,255,255,.35),transparent);--hn:' + HN_STAL + ';--hg:0 1px 1px rgba(0,0,0,.85),inset 0 0.5px 0 rgba(255,255,255,.55);--led:#8f98a8;--ledg:none;' +
      'background:var(--fr)!important;background-color:#07090e!important;padding:1.5px!important;border-radius:0!important;overflow:visible!important;box-shadow:none!important;' +
      'clip-path:polygon(0 0,calc(100% - 18px) 0,100% 18px,100% 100%,18px 100%,0 calc(100% - 18px));filter:drop-shadow(0 12px 24px rgba(0,0,0,.55));color:#fff}' +
    G + ' .p2-kp:has(> .cap.g),' + G + ' .p2-kp.ramm-g{--led:#3cc47c;--ledg:0 0 0 3px rgba(60,196,124,.16),0 0 10px rgba(60,196,124,.8)}' +
    G + ' .p2-kp:has(> .cap.r){--led:#f0584c;--ledg:0 0 0 3px rgba(240,88,76,.18),0 0 10px rgba(240,88,76,.85)}' +
    G + ' .p2-kp:has(> .cap.y),' + G + ' .p2-kp.ramm-a{--led:#e0a93e;--ledg:0 0 0 3px rgba(246,181,69,.18),0 0 10px rgba(246,181,69,.85)}' +
    /* ── GLUGGINN SEM HLUTI AF HEILDINNI (Agnar 19.11.2026: „láta næsta hluta með myndinni og upplýsingunum svolítið vera
       part af hinu, meiri heild“) — sama beð og plöturnar, og glugginn sjálfur er stór stálplata í Brunastáli C: 2 px
       málmrammi og skorin horn (::before), burstuð innri plata með hnoðum (::after), ljós texti. Engin hnút færður. */
    G + ' .p2-glugg{position:relative;isolation:isolate;background:linear-gradient(180deg,#d6dbe3,#cdd3dc)!important;padding:16px 16px 26px!important;border:0!important;box-shadow:none!important;color:#fff}' +
    G + ' .p2-glugg::before{content:"";position:absolute;z-index:-2;left:16px;right:16px;top:0;bottom:16px;background:' + R_STAL + ';clip-path:polygon(0 0,calc(100% - 18px) 0,100% 18px,100% 100%,18px 100%,0 calc(100% - 18px))}' +
    G + ' .p2-glugg::after{content:"";position:absolute;z-index:-1;left:18px;right:18px;top:2px;bottom:18px;clip-path:polygon(0 0,calc(100% - 16px) 0,100% 16px,100% 100%,16px 100%,0 calc(100% - 16px));' +
      'background:linear-gradient(90deg,#3b3f46,#e2e6ec 50%,#3b3f46) top/100% 3px no-repeat,radial-gradient(circle,#eef1f5 0 1.2px,#8a919c 1.6px,#2a2d33 2.6px,transparent 3px) left 7px top 8px/6px 6px no-repeat,radial-gradient(circle,#eef1f5 0 1.2px,#8a919c 1.6px,#2a2d33 2.6px,transparent 3px) right 24px top 8px/6px 6px no-repeat,radial-gradient(circle,#eef1f5 0 1.2px,#8a919c 1.6px,#2a2d33 2.6px,transparent 3px) left 24px bottom 7px/6px 6px no-repeat,radial-gradient(circle,#eef1f5 0 1.2px,#8a919c 1.6px,#2a2d33 2.6px,transparent 3px) right 7px bottom 7px/6px 6px no-repeat,' + INNI_STAL + '}' +
    G + ' .p2-sec{color:#d9dee6!important;font-weight:700!important;letter-spacing:.18em!important;border-bottom-color:rgba(255,255,255,.12)!important}' +
    G + ' .p2-kv{border-bottom-color:rgba(255,255,255,.07)!important}' +
    G + ' .p2-kv .k{color:#a9b1bf!important}' +
    G + ' .p2-kv .v{color:#fff!important}' +
    G + ' .p2-kv .v a{color:#f3d98a!important}' +
    G + ' .p2-kv .v .hfv-landnr-lina{color:#a9b1bf!important}' + G + ' .p2-kv .v .hfv-landnr-lina b{color:#fff!important}' +   /* 533 ber dökkgráan texta fyrir ljósan flöt */
    G + ' .p2-kv .v [style*="#845400"]{color:#f3d98a!important}' + G + ' .p2-kv .v [style*="#a01818"]{color:#ff8a80!important}' +
    G + ' .p2-meira{color:#c9d0da!important}' +
    G + ' .p2-dalk{border-right-color:rgba(255,255,255,.1)!important}' +
    G + ' .p2-athug{border-top-color:rgba(255,255,255,.12)!important;color:#d9dee6}' +
    G + ' .p2-athug textarea{background:rgba(0,0,0,.38)!important;color:#fff!important;border:1px solid rgba(255,255,255,.12)!important;box-shadow:inset 0 1px 3px rgba(0,0,0,.7)!important}' +
    G + ' .p2-athug textarea::placeholder{color:#8e97a6!important}' +
    G + ' .p2-athug .alt{color:#d9dee6!important}' +
    G + ' .p2-mynd .ram{box-shadow:0 0 0 1px rgba(255,255,255,.2),0 12px 24px -10px rgba(0,0,0,.9)!important;border-radius:6px!important}' +
    G + ' .p2-kpi{padding-bottom:12px!important}' +
    G + ' .p2-kp > .in{position:relative;clip-path:polygon(0 0,calc(100% - 16px) 0,100% 16px,100% 100%,16px 100%,0 calc(100% - 16px));background-image:var(--in)!important;background-color:#080a0f;box-shadow:inset 0 1px 0 rgba(255,255,255,.15),inset 0 -1px 0 rgba(0,0,0,.55);padding:9px 14px 9px!important;gap:5px!important;height:100%;box-sizing:border-box;color:#fff;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;text-rendering:optimizeLegibility}' +
    G + ' .p2-kp > .in::before{content:"";position:absolute;left:0;right:0;top:0;height:2px;background:var(--tl);pointer-events:none}' +
    G + ' .p2-kp > .in::after{content:"";position:absolute;inset:0;background-image:' + GRAIN + ';background-size:120px 120px;opacity:.045;mix-blend-mode:overlay;pointer-events:none;z-index:0}' +
    G + ' .p2-kp .hn{position:absolute;width:5px;height:5px;border-radius:50%;z-index:2;pointer-events:none;background:var(--hn);box-shadow:var(--hg);opacity:.85}' +
    G + ' .p2-kp .cap{display:none!important}' +
    G + ' .p2-kp .in > div:has(> .big){white-space:nowrap;display:flex;align-items:baseline;gap:2px}' +
    /* merki með LED */
    G + ' .p2-kp .lb{display:flex!important;align-items:center;gap:9px;white-space:nowrap;font:700 10.5px ' + MONO + '!important;letter-spacing:.18em!important;text-transform:uppercase;color:#d9dee6!important;min-width:0}' +
    G + ' .p2-kp .lb::before{content:"";width:7px;height:7px;border-radius:50%;flex:none;background:var(--led);box-shadow:var(--ledg)}' +
    /* talan */
    G + ' .p2-kp .big{font-family:' + SERIF + '!important;font-size:28px!important;font-weight:800;line-height:1;letter-spacing:-.02em;color:#fff!important;text-shadow:0 1px 2px rgba(0,0,0,.45);white-space:nowrap}' +
    '@media (max-width:1180px){#companies-main .p2-glugg{grid-template-columns:repeat(2,minmax(0,1fr))!important}#companies-main .p2-d1{grid-column:1;grid-row:1}#companies-main .p2-d2{grid-column:2;grid-row:1}#companies-main .p2-d3{grid-column:1;grid-row:2}#companies-main .p2-mynd{grid-column:2;grid-row:2}#companies-main .p2-athug{grid-column:1/-1;grid-row:3}}' +
    G + ' .p2-kp .bigl{font-family:' + SERIF + ';font-size:16px!important;font-weight:700;color:#d9dee6!important;margin-left:4px}' +
    /* línur og skýringar í letri plötunnar */
    G + ' .p2-kp .sm{font:400 12.5px ' + MONO + '!important;color:#d5dbe6!important;line-height:1.5}' +
    G + ' .p2-kp .sm b,' + G + ' .p2-kp .leg2 b{color:#fff!important;font-weight:700}' +
    G + ' .p2-kp .ft{font:400 11.5px ' + MONO + '!important;color:#c9d0da!important}' +
    G + ' .p2-kp .leg2{font:400 11.5px ' + MONO + '!important;color:#d5dbe6!important;gap:6px 16px!important}' +
    G + ' .p2-kp .leg2 .dot{width:9px!important;height:9px!important;border-radius:2px!important;border:1px solid rgba(0,0,0,.4)}' +
    G + ' .p2-kp .aths{font:400 11.5px ' + MONO + '!important;color:#f3d98a!important}' +
    G + ' .p2-kp .nota{font:italic 400 12px ' + SANS + '!important;color:#c9d0da!important}' +
    /* súlur: innfelldar, málmgradient ofan á lit hvers búts */
    G + ' .p2-kp .bar,' + G + ' .p2-kp .bar2{height:9px!important;border-radius:4px!important;background:#131316!important;box-shadow:inset 0 1px 2px rgba(0,0,0,.7)!important;display:flex;gap:2px!important;overflow:hidden}' +
    G + ' .p2-kp .bar i,' + G + ' .p2-kp .bar2 i{border-radius:0!important;min-width:6px;background-image:linear-gradient(180deg,rgba(255,255,255,.38) 0%,rgba(255,255,255,.06) 38%,rgba(0,0,0,.28) 62%,rgba(255,255,255,.08) 100%)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.16)!important}' +
    /* flísar (eins og .b414-f) */
    G + ' .p2-kp .flis3{gap:6px!important}' +
    G + ' .p2-kp .flis3 span{display:flex;flex-direction:column;justify-content:center;gap:1px;height:38px;box-sizing:border-box;padding:4px 8px!important;border-radius:6px!important;background:rgba(255,255,255,.06)!important;border:1px solid rgba(255,255,255,.1)!important}' +
    G + ' .p2-kp .flis3 small{font:700 9.5px ' + MONO + '!important;letter-spacing:.14em!important;color:#a9b1bf!important}' +
    G + ' .p2-kp .flis3 b{font:700 12px ' + MONO + '!important;color:#fff!important}' +
    /* mánaðarborðinn: 12 innfelld hólf, skoðunarmánuður í málmlit, líðandi mánuður rammaður */
    G + ' .p2-kp .mbord{gap:3px!important}' +
    G + ' .p2-kp .mbord i{height:7px!important;border-radius:2px!important;background:#131316!important;box-shadow:inset 0 1px 2px rgba(0,0,0,.7)!important}' +
    G + ' .p2-kp .mbord i.on.st-g{background:' + GR + '!important}' + G + ' .p2-kp .mbord i.on.st-y{background:' + GU + '!important}' + G + ' .p2-kp .mbord i.on.st-r{background:' + RA + '!important}' +
    G + ' .p2-kp .mbord i.nu{outline:1.5px solid #f3d98a!important;outline-offset:1px}' +
    /* plötur (mánuður, Greitt, Í vinnslu …) eins og .b414-p */
    G + ' .p2-kp .man,' + G + ' .p2-kp .p2-pl{display:inline-flex!important;align-items:center;height:22px;padding:0 8px!important;border-radius:3px!important;border:1px solid #000;font:700 10.5px ' + MONO + '!important;letter-spacing:.08em;text-transform:uppercase;color:#fff!important;white-space:nowrap;box-shadow:inset 0 1px 0 rgba(255,255,255,.18);background:linear-gradient(180deg,#3d4048 0%,#1c1e23 100%)!important}' +
    G + ' .p2-kp .khd{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;min-width:0}' +
    G + ' .p2-kp .khd .lb{white-space:normal!important;line-height:1.35}' +
    G + ' .p2-kp .man{position:static!important;flex:none;margin-top:-3px;margin-right:16px}' +
    G + ' .p2-kpi.tvaer > .p2-kp-taeki,' + G + ' .p2-kpi.tvaer > .p2-kp-bk,' + G + ' .p2-kpi.tvaer > .p2-kp-ud{grid-row:span 2}' +
    G + ' .p2-kpi.tvaer.s3 > .p2-kp:last-child{grid-column:span 2}' +
    G + ' .p2-kp .big.ord{font-size:24px!important;letter-spacing:-.01em}' +
    G + ' .p2-kp .big.gul{color:#f3d98a!important}' +
    G + ' .p2-kp .sm,' + G + ' .p2-kp .ft{display:flex!important;flex-wrap:wrap;gap:2px 14px;align-items:center}' +
    G + ' .p2-kp .fx{white-space:nowrap}' +
    /* Joker 6: aðeins aðalplatan í gulli; viðvörun = stálrammi + gull-LED */
    G + ' .p2-kp:has(> .cap.y):not(.p2-kp-taeki),' + G + ' .p2-kp.ramm-a{--fr:' + R_STAL + ';--hn:' + HN_STAL + ';--hg:0 1px 1px rgba(0,0,0,.7);--tl:linear-gradient(90deg,#3b3f46,#e2e6ec 50%,#3b3f46)}' +
    G + ' .p2-kp .man.st-g,' + G + ' .p2-kp .p2-pl:not(.am):not(.rd){background:' + R_GRAENT + '!important;border-color:rgba(0,0,0,.6)}' +
    G + ' .p2-kp .man.st-y,' + G + ' .p2-kp .p2-pl.am{background:linear-gradient(145deg,#171001 0%,#3d2b05 20%,#8a6410 43%,#d3ab4e 53%,#5a3f07 74%,#171001 100%)!important;text-shadow:0 1px 1px rgba(0,0,0,.5)}' +
    G + ' .p2-kp .man.st-r,' + G + ' .p2-kp .p2-pl.rd{background:' + R_RAUTT + '!important}' +

    G + ' .p2-kp.p2-kp-kerfi{grid-column:1/-1}' +
    G + ' .p2-kp-kerfi .kh{display:flex;align-items:center;gap:14px;flex-wrap:wrap}' +
    G + ' .p2-kp-kerfi .kfl{font:700 11px "JetBrains Mono",monospace;letter-spacing:.08em;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.18);border-radius:4px;padding:2px 7px;color:#fff}' +
    G + ' .p2-kp-kerfi .ksum{display:flex;gap:16px;flex-wrap:wrap;margin-left:auto;font-size:13.5px;color:#e6e9ee}' +
    G + ' .p2-kp-kerfi .ksum span{display:inline-flex;align-items:center;gap:6px}' +
    G + ' .p2-kp-kerfi .ksum .dot{width:9px;height:9px;border-radius:50%;display:inline-block}' +
    G + ' .p2-kp-kerfi .ksum b{color:#fff;font-size:15px}' +
    G + ' .p2-kp-kerfi .kflis{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:6px}' +
    G + ' .p2-kp-kerfi .kf{display:grid;grid-template-columns:10px minmax(0,1fr);column-gap:8px;align-items:center;background:rgba(0,0,0,.3);border:1px solid rgba(255,255,255,.12);border-radius:6px;padding:6px 9px;min-width:0}' +
    G + ' .p2-kp-kerfi .kf i{grid-row:1/span 2;width:10px;height:10px;border-radius:50%;box-shadow:0 0 6px currentColor}' +
    G + ' .p2-kp-kerfi .kf b{font-size:13px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    G + ' .p2-kp-kerfi .kf small{font-size:11.5px;color:#c9d0da;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    G + ' .p2-kp-kerfi .kf-va{border-color:rgba(240,88,76,.55);background:rgba(120,16,16,.35)}' +
    G + ' .p2-kp-kerfi .kf-ok{border-color:rgba(34,192,106,.45)}' +
    G + ' .p2-kp-kerfi .kf{background:rgba(255,255,255,.06)!important;border:1px solid rgba(255,255,255,.1)!important;height:46px;box-sizing:border-box}' +
    G + ' .p2-kp-kerfi .kf i{width:8px!important;height:8px!important}' +
    G + ' .p2-kp-kerfi .kf b{font:600 13px ' + SANS + '!important}' +
    G + ' .p2-kp-kerfi .kf small{font:400 10.5px ' + MONO + '!important;color:#a9b1bf!important;letter-spacing:.02em}' +
    G + ' .p2-kp-kerfi .kf-va{border-color:rgba(240,88,76,.6)!important;background:rgba(150,20,20,.28)!important}' +
    G + ' .p2-kp-kerfi .kf-ok{border-color:rgba(60,196,124,.45)!important}' +
    G + ' .p2-kp-kerfi .ksum{font:400 11.5px ' + MONO + '!important;color:#d5dbe6!important}' +
    G + ' .p2-kp-kerfi .ksum .dot{border-radius:2px!important}' +
    G + ' .p2-kp-kerfi .kfl{font:700 10.5px ' + MONO + '!important;height:22px;display:inline-flex;align-items:center;border-radius:3px!important;border:1px solid rgba(255,255,255,.3)!important;background:transparent!important}' +
    '#companies-main .p2-kp .man{position:absolute;top:14px;right:12px;font:700 10.5px ' + MONO + ';letter-spacing:.12em;text-transform:uppercase;color:#fff;background:linear-gradient(180deg,#3a4250,#141822);border-radius:5px;padding:3px 8px}' +
    '#companies-main .p2-kp .cap.g{background:linear-gradient(90deg,#0a4a26,#22c06a,#0a4a26)}' +
    '#companies-main .p2-kp .cap.y{background:linear-gradient(90deg,#9a6a14,#f2c35a,#9a6a14)}' +
    '#companies-main .p2-kp .cap.r{background:linear-gradient(90deg,#6b0b0b,#f0584c,#6b0b0b)}' +
    '#companies-main .p2-kp .cap.s{background:linear-gradient(90deg,#26262c,#8a93a3,#26262c)}' +
    '#companies-main .p2-kp .cap.b{background:linear-gradient(90deg,#0b3350,#7cc6f5,#0b3350)}' +   /* vatnsúðakerfi */
    '#companies-main .p2-kp .in{padding:11px 13px 12px;display:flex;flex-direction:column;gap:7px;flex:1}' +
    '#companies-main .p2-kp .lb{font:700 10.5px ' + MONO + ';letter-spacing:.14em;text-transform:uppercase;color:#3a4250}' +
    '#companies-main .p2-kp .big{font:800 30px/1 ' + SERIF + ';white-space:nowrap}' +
    '#companies-main .p2-kp .bigl{font:700 13.5px ' + SERIF + ';color:#4a5363}' +
    '#companies-main .p2-kp .sm{font-size:12.5px;color:#3a4250;line-height:1.4}' +
    '#companies-main .p2-kp .ft{font:11px ' + MONO + ';color:#4a5363;margin-top:auto}' +
    '#companies-main .p2-kp .bar{display:flex;height:9px;border-radius:5px;overflow:hidden;background:#dfe3ea;box-shadow:inset 0 1px 2px rgba(0,0,0,.25)}' +
    '#companies-main .p2-kp .bar i{display:block;height:100%}' +
    /* tækjasúla eins og í tækjalistanum (Agnar 19.11.2026): aðskildir ávalir bútar + tegundir í einni línu */
    '#companies-main .p2-kp .bar2{display:flex;gap:4px;height:10px}' +
    '#companies-main .p2-kp .bar2 i{display:block;min-width:8px;border-radius:5px;box-shadow:inset 0 -2px 0 rgba(0,0,0,.18)}' +
    '#companies-main .p2-kp .leg2{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:12.5px;color:#3a4250}' +
    '#companies-main .p2-kp .leg2 span{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}' +
    '#companies-main .p2-kp .leg2 .dot{width:8px;height:8px;border-radius:50%;display:inline-block}' +
    '#companies-main .p2-kp .leg2 b{color:#11141c}' +
    '#companies-main .p2-kp .aths{display:flex;flex-wrap:wrap;gap:2px 14px;font-size:12px;color:#845400;margin-top:auto}' +
    '#companies-main .p2-kp .leg{display:grid;grid-template-columns:10px minmax(0,1fr) auto;gap:3px 7px;align-items:center;font-size:12.5px}' +
    '#companies-main .p2-kp .sw{width:9px;height:9px;border-radius:2px;display:inline-block}' +
    '#companies-main .p2-kp .p2-pl{font-size:11.5px;font-weight:700;color:#fff;border-radius:99px;padding:2px 9px;align-self:flex-start;background:linear-gradient(150deg,#1f9d57,#0a4a26)}' +
    '#companies-main .p2-kp .p2-pl.am{background:linear-gradient(150deg,#e0a93e,#9a6a14)}' +
    '#companies-main .p2-kp .p2-pl.rd{background:linear-gradient(150deg,#e25555,#a01818)}' +
    '#companies-main .p2-merkid{display:flex;align-items:center;gap:10px;border-radius:10px;padding:6px 12px;color:#fff;background:' + GRAENN + '}' +
    '#companies-main .p2-merkid.ud:not(.rd):not(.am){background:linear-gradient(145deg,#04101c 0%,#0b3350 20%,#176a9e 43%,#2d8ac6 53%,#0b3350 74%,#04101c 100%)}' +
    '#companies-main .p2-merkid.st:not(.rd):not(.am){background:linear-gradient(145deg,#120a01 0%,#3d2606 20%,#7a4d0e 43%,#a86a17 53%,#452b07 74%,#140b01 100%)}' +   /* ljósblár kassi vatnsúðakerfis (28.11.2026) */
    '#companies-main .p2-merkid.ne:not(.rd):not(.am){background:linear-gradient(145deg,#021214 0%,#0a3b3f 22%,#14696d 48%,#0a3b3f 76%,#021214 100%)}' +
    '#companies-main .p2-merkid.rd{background:linear-gradient(145deg,#0d0102 0%,#380506 20%,#6c0d10 43%,#971515 53%,#420607 74%,#100102 100%)}' +
    '#companies-main .p2-merkid .t{font:700 10px ' + MONO + ';letter-spacing:.14em;color:#d9dee6}' +
    '#companies-main .p2-merkid b{font:800 16px/1.1 ' + SERIF + ';display:block}' +
    '#companies-main .p2-merkid small{font:11px ' + MONO + ';color:#d9dee6;display:block}' +
    '#companies-main .p2-mynd .ram .p2-staekka{all:unset!important;position:absolute!important;inset:0!important;cursor:zoom-in!important;border-radius:inherit!important}' +
    '#companies-main .p2-mynd .ram .p2-staekka:focus-visible{outline:3px solid #7fc4ff!important;outline-offset:-3px!important}' +
    '#companies-main .p2-mynd .ram .chips{pointer-events:none}' +
    '#companies-main .p2-mynd .ram .lbl{position:absolute;left:8px;top:8px;font:10.5px ' + MONO + ';background:rgba(0,0,0,.62);color:#fff;border-radius:5px;padding:2px 7px}' +
    '#companies-main .p2-mynd .ram .top{position:absolute;left:8px;right:8px;top:8px;display:flex;align-items:flex-start;justify-content:space-between;gap:6px;pointer-events:none}' +
    '#companies-main .p2-mynd .ram .tl{display:flex;align-items:flex-start;gap:6px;min-width:0;flex:1 1 auto}' +
    '#companies-main .p2-mynd .ram .top .lbl{position:static;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '#companies-main .p2-mynd .ram .chp{pointer-events:auto;flex:none;display:inline-flex;align-items:center;justify-content:center;min-height:23px;padding:0 8px;border:0;border-radius:5px;background:rgba(0,0,0,.62);color:#fff;font:700 10.5px ' + MONO + ';letter-spacing:.06em;text-decoration:none;cursor:pointer;box-shadow:inset 0 0 0 1px rgba(255,255,255,.14)}' +
    '#companies-main .p2-mynd .ram .chp:hover{background:rgba(0,0,0,.82)}' +
    '#companies-main .p2-mynd .ram .chips{position:absolute;left:8px;bottom:8px;display:flex;gap:6px;flex-wrap:wrap}' +
    '#companies-main .p2-mynd .ram .chips span{font:700 10.5px ' + MONO + ';letter-spacing:.06em;background:rgba(0,0,0,.66);color:#fff;border-radius:4px;padding:3px 7px}' +
    '#companies-main .p2-til.p2-rd{color:#fff;background:linear-gradient(145deg,#0d0102 0%,#380506 20%,#6c0d10 43%,#971515 53%,#420607 74%,#100102 100%);outline:1px solid #2a0304}' +
    '#companies-main .p2-glugg{border-radius:0!important;box-shadow:none!important}' +
      '#companies-main .p2-adrar{background:#fff;border-radius:0 0 14px 14px;padding:16px 18px;color:#11141c;box-shadow:inset 0 1px 0 rgba(20,24,34,.08)}' +
    '#companies-main .p2-adrar .hl2{display:flex;align-items:center;gap:12px;margin-bottom:12px}' +
    '#companies-main .p2-tbl{font-size:13.5px}' +
    '#companies-main .p2-tbl .rad{display:grid;grid-template-columns:1.4fr 1fr 1fr 1fr 92px;gap:8px;padding:10px;border-bottom:1px solid #edf0f4;align-items:center}' +
    /* 30.11.2026: hakdálkurinn „Í þjónustu" — eini staðurinn þar sem þjónustuaðild er sett eða tekin af. */
    '#companies-main .p2-tbl .hakd{justify-self:end;text-align:right}' +
    /* Óskráð þjónusta: hún stendur í listanum svo hægt sé að haka hana inn, en daufari en hinar. */
    '#companies-main .p2-tbl .rad.oskrad b,#companies-main .p2-tbl .rad.oskrad span{color:#7b8494}' +
    '#companies-main .p2-tbl .p2-strik{color:#9aa3b2}' +
    '#companies-main .p2-tbl .p2-hak{width:26px;height:26px;border-radius:7px;border:1.5px solid #c3cad5;background:#fff;color:transparent;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;padding:0}' +
    '#companies-main .p2-tbl .p2-hak:hover{border-color:#16783f;color:#bcd9c6}' +
    '#companies-main .p2-tbl .p2-hak.a{background:linear-gradient(145deg,#06331a,#16783f);border-color:transparent;color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.22)}' +
    '#companies-main .p2-tbl .p2-hak:disabled{opacity:.5;cursor:default}' +
    '#companies-main .p2-tbl .rad.hd{font:500 10.5px ' + MONO + ';letter-spacing:.14em;text-transform:uppercase;color:#525b6b;background:#f4f6f9;border-bottom:1px solid #c3cad5}' +
    '#companies-main .p2-adrar .p2-pl{font-size:12px;font-weight:700;color:#fff;border-radius:99px;padding:2px 10px;background:linear-gradient(150deg,#1f9d57,#0a4a26)}' +
    '#companies-main .p2-adrar .p2-pl.am{background:linear-gradient(150deg,#e0a93e,#9a6a14)}' +
    '#companies-main .p2-adrar .p2-pl.rd{background:linear-gradient(150deg,#e25555,#a01818)}' +
    '#companies-main .p2-tomt{color:#525b6b;font-size:13.5px;padding:8px 0}' +
    /* flipar */
    '#companies-main .p2-flipar{display:flex;gap:6px;padding:10px 10px 0;flex-wrap:wrap;margin-top:10px;border-radius:14px 14px 0 0;background:' + METAL + '}' +
    /* 30.11.2026 (Agnar: „kanski stækka kassana aðeins eða letrið"): 42→48 px, 14→15 px, undirlínan 10,5→11,5 px. */
    '#companies-main .p2-flipar button{min-height:48px;padding:5px 19px;border-radius:9px 9px 0 0;border:0;display:flex;align-items:center;gap:9px;font:600 15px "IBM Plex Sans",system-ui,sans-serif;color:#e4e9f1;cursor:pointer;background:rgba(255,255,255,.07)}' +
    '#companies-main .p2-flipar button:hover{color:#fff;background:rgba(255,255,255,.14)}' +
    /* 30.11.2026 (Agnar: „breyta því að kassarnir verði hvítir þegar valnir, frekar hafa þá áfram í sínum lit en með smá
    upplýst effects"): valinn flipi heldur sínum lit. Hlutlausu fliparnir (Skjöl, Teikningar …) fá upplýsta málmplötu
    í stað hvítu plötunnar; litaðir fliparnir (slt/bk/ud/st) halda sínum halla og fá birtu + ljóma hér að neðan. */
    /* 30.11.2026 (Agnar: „Skjöl og reikningar er grátt á gráu"): hálfgegnsætt hvítt yfirlag yfir málminn gaf
       meðalgráan flöt undir hvítum texta — grátt á gráu. Valinn hlutlaus flipi fer því í dökka plötu með björtum
       toppi: hvítur texti á #303848→#171b24 les, og bjarti toppurinn ber áfram „þessi er valinn". */
    '#companies-main .p2-flipar button[aria-selected="true"]{color:#fff;background:linear-gradient(180deg,#303848,#171b24);box-shadow:inset 0 3px 0 #9fb3cc,inset 0 1px 0 rgba(255,255,255,.14),0 -4px 16px rgba(159,179,204,.28)}' +
    '#companies-main .p2-flipar button:focus-visible{outline:2px solid #c92a2a;outline-offset:2px}' +
    /* 30.11.2026 (Agnar: „sést td 37 með gráa hringnum illa"): hringurinn var hálfgegnsær hvítur á lituðum fleti og
    hvarf. Nú dökkur kjarni + ljós rammi + hvít feit tala — sama læsi á bláu, rauðu, messing og málmi. */
    '#companies-main .p2-flipar .c{font:700 11.5px ' + MONO + ';background:rgba(6,8,12,.5);color:#fff;border:1px solid rgba(255,255,255,.3);border-radius:99px;padding:0 7px;text-shadow:0 1px 1px rgba(0,0,0,.5)}' +
    '#companies-main .p2-flipar button[aria-selected="true"] .c{background:rgba(6,8,12,.42);color:#fff;border-color:rgba(255,255,255,.5)}' +
    /* 28.11.2026 (Agnar: „taka boxið út … færa litina og upplýsingarnar inn í boxin að ofan"): þjónustuboxið „Þjónusta á staðnum" (#_sks-tabs, 274)
       er falið — hnútarnir standa (500 les úr þeim og flipasmellir fara um þá), en sýnilegi flipinn er nú í fliparöðinni hér:
       Slökkvitækjaþjónusta = BLÁR, Brunakerfisþjónusta = RAUÐUR (sömu litir og boxið hafði), með upplýsingalínu undir heitinu. */
    M + ' #_sks-tabs{display:none!important}' +
    '#companies-main .p2-flipar .tt{display:flex;flex-direction:column;align-items:flex-start;line-height:1.2;min-width:0}' +
    '#companies-main .p2-flipar .u{font:500 11.5px ' + MONO + ';letter-spacing:.02em;color:rgba(255,255,255,.86);white-space:nowrap}' +
    '#companies-main .p2-flipar .u[hidden]{display:none}' +
    '#companies-main .p2-flipar button[aria-selected="true"] .u{color:rgba(255,255,255,.9)}' +
    M + ' .p2-flipar button[data-t="slt"]{background:linear-gradient(180deg,#1b4278,#0d2244);color:#e8f1ff;box-shadow:inset 0 2px 0 #4f8fe8}' +
    M + ' .p2-flipar button[data-t="bk"]{background:linear-gradient(180deg,#661818,#2c0808);color:#ffe9e6;box-shadow:inset 0 2px 0 #e25555}' +
    M + ' .p2-flipar button[data-t="slt"]:hover,' + M + ' .p2-flipar button[data-t="bk"]:hover{filter:brightness(1.18)}' +
    M + ' .p2-flipar button[data-t="slt"][aria-selected="true"]{background:linear-gradient(180deg,#2a5ea6,#13305e);color:#fff;box-shadow:inset 0 3px 0 #7fb6ff,inset 0 1px 0 rgba(255,255,255,.25),0 -4px 16px rgba(79,143,232,.45)}' +
    M + ' .p2-flipar button[data-t="bk"][aria-selected="true"]{background:linear-gradient(180deg,#8e2020,#3d0b0b);color:#fff;box-shadow:inset 0 3px 0 #ff8a8a,inset 0 1px 0 rgba(255,255,255,.22),0 -4px 16px rgba(226,85,85,.4)}' +
    /* 28.11.2026 (Agnar: „gera vatnsúðakerfið, td ljósblátt"): þriðji þjónustuflipinn, ljósblár málmur */
    M + ' .p2-flipar button[data-t="ud"]{background:linear-gradient(180deg,#2d8ac6,#135a8a);color:#eaf6ff;box-shadow:inset 0 2px 0 #8fd3ff}' +
    M + ' .p2-flipar button[data-t="ud"]:hover{filter:brightness(1.12)}' +
    M + ' .p2-flipar button[data-t="ud"][aria-selected="true"]{background:linear-gradient(180deg,#3fa3e4,#176a9e);color:#fff;box-shadow:inset 0 3px 0 #c6ecff,inset 0 1px 0 rgba(255,255,255,.3),0 -4px 16px rgba(143,211,255,.45)}' +
    M + ' .p2-flipar button[data-t="ud"][hidden]{display:none!important}' +
    /* 30.11.2026 (Agnar): stigleiðsla er fjórði þjónustuflipinn, messing — sami málmur og takkinn í 534 */
    M + ' .p2-flipar button[data-t="st"]{background:linear-gradient(180deg,#a86a17,#5e3a0a);color:#fff3dc;box-shadow:inset 0 2px 0 #e9bd6a}' +
    M + ' .p2-flipar button[data-t="st"]:hover{filter:brightness(1.12)}' +
    M + ' .p2-flipar button[data-t="st"][aria-selected="true"]{background:linear-gradient(180deg,#c98a28,#774a0d);color:#fff;box-shadow:inset 0 3px 0 #ffd999,inset 0 1px 0 rgba(255,255,255,.28),0 -4px 16px rgba(233,189,106,.4)}' +
    M + ' .p2-flipar button[data-t="st"][hidden]{display:none!important}' +
    M + ' .p2-flipar button[data-t="ne"]{background:linear-gradient(180deg,#14696d,#0a3b3f);color:#e8fbfb;box-shadow:inset 0 2px 0 #7fd6d8}' +
    M + ' .p2-flipar button[data-t="ne"]:hover{filter:brightness(1.12)}' +
    M + ' .p2-flipar button[data-t="ne"][aria-selected="true"]{background:linear-gradient(180deg,#177a7e,#0c4a4e);color:#fff;box-shadow:inset 0 3px 0 #a9f0f1,inset 0 1px 0 rgba(255,255,255,.28),0 -4px 16px rgba(127,214,216,.4)}' +
    M + ' .p2-flipar button[data-t="ne"][hidden]{display:none!important}' +
    M + ' .p2-flipar button[data-t="sk"][hidden],' + M + ' .p2-flipar button[data-t="slt"][hidden]{display:none!important}' +
    M + '[data-p2tab] > .p2-flipar ~ [data-p2t]{border-radius:0 0 14px 14px}' +
    /* Teikningar-flipinn */
    '#companies-main .p2-teikn{background:#fff;border-radius:0 0 14px 14px;padding:16px 18px;color:#11141c;box-shadow:inset 0 1px 0 rgba(20,24,34,.08)}' +
    '#companies-main .p2-teikn .hl{display:flex;gap:12px;align-items:baseline;padding:8px 0;border-bottom:1px solid #edf0f4;font-size:14px}' +
    '#companies-main .p2-teikn .hl .k{flex:none;width:150px;font:500 10.5px ' + MONO + ';letter-spacing:.14em;text-transform:uppercase;color:#525b6b}' +
    '#companies-main .p2-teikn .tk{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}' +
    /* Samskipti, þrískipt: teljarar + takkar | samtal | yfirlit (okkar eigin hnútar; gamla kortið er falið en lifir) */
    G + ' > ._samskipti-host:not(.p2-sýna){display:none!important}' +
    G + '.p2-gam > ._samskipti-host{display:block!important}' +
    '#companies-main .p2-samsk{margin-top:10px;color:#fff;border-radius:14px;overflow:hidden;background:' + METAL + ';box-shadow:0 12px 30px -16px rgba(0,0,0,.55),0 0 0 1px rgba(20,24,34,.4)}' +
    '#companies-main .p2-samsk .hd{padding:10px 16px;font:500 11.5px ' + MONO + ';letter-spacing:.18em}' +
    '#companies-main .p2-samsk .gr{display:grid;grid-template-columns:230px minmax(0,1fr) 320px;gap:12px;padding:0 12px 12px}' +
    '#companies-main .p2-samsk .c1,#companies-main .p2-samsk .c3{display:flex;flex-direction:column;gap:8px;min-width:0}' +
    '#companies-main .p2-samsk .kass{background:rgba(255,255,255,.07);border-radius:10px;padding:8px 12px;display:flex;flex-direction:column;gap:6px;font-size:13.5px}' +
    '#companies-main .p2-samsk .kass div{display:flex;justify-content:space-between;gap:8px}' +
    '#companies-main .p2-samsk .kass b{font-family:' + MONO + '}' +
    '#companies-main .p2-samsk .c1 .p2-til{justify-content:center;outline:1px solid rgba(255,255,255,.2)}' +
    '#companies-main .p2-samsk .c1 .p2-til.p2-gr{outline:1px solid rgba(52,168,98,.55)}' +
    /* 28.11.2026 (Agnar: „textaboxið sker sig svo rosalega mikið úr … dekkja einhverja parta af honum aðeins, samt hafa hann frekar ljósan að
       mestu"): reiturinn var nánast hvítur (#f4f6f9→#e8ebf0) á svörtu spjaldi. Nú ljósgrár stál-litur (#d4d9e1→#c1c8d3) með ljósari
       skilaboðaspjöldum (#eceff4) og dekkri línu/flipum — enn ljós, en ekki lengur ljósapera. Texti heldur ≥ 4,5:1. */
    '#companies-main .p2-samsk .c2{display:flex;flex-direction:column;gap:8px;min-width:0;background:linear-gradient(180deg,#d4d9e1,#c1c8d3);color:#11141c;border-radius:12px;padding:8px 12px 12px;box-shadow:inset 0 1px 0 rgba(255,255,255,.55),inset 0 0 0 1px rgba(20,24,34,.22)}' +
    '#companies-main .p2-samsk .flip{display:flex;gap:18px;border-bottom:1px solid #9aa3b1}' +
    '#companies-main .p2-samsk .p2-sia{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 2px}' +
    '#companies-main .p2-samsk .p2-sia button{border:1px solid #9aa3b1;background:#fff;color:#1f2530;border-radius:999px;padding:6px 12px!important;font:500 12.5px/1.3 "IBM Plex Sans",system-ui,sans-serif;cursor:pointer;min-height:36px!important;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '#companies-main .p2-samsk .p2-sia button span{color:#4b5563;margin-left:2px}' +
    '#companies-main .p2-samsk .p2-sia button[aria-pressed="true"]{background:#1f2530;color:#fff;border-color:#1f2530}#companies-main .p2-samsk .p2-sia button[aria-pressed="true"] span{color:#d1d5db}' +
    '#companies-main .p2-samsk .p2-sia button:focus-visible{outline:3px solid rgba(190,32,28,.55);outline-offset:1px}' +
    /* síminn kvarðar síðuna (≈0,75): 44 px eins og aðrir takkar prófílsins, svo snertiflöturinn haldist */
    '@media (max-width:900px){#companies-main .p2-samsk .p2-sia button{min-height:44px!important}}' +
    '#companies-main .p2-samsk .flip button{border:0;background:none;color:#3a4250;padding:6px 0;font:600 13.5px "IBM Plex Sans",system-ui,sans-serif;cursor:pointer;border-bottom:3px solid transparent}' +
    '#companies-main .p2-samsk .flip button[aria-selected="true"]{color:#11141c;font-weight:700;border-bottom-color:#c92a2a}' +
    '#companies-main .p2-samsk .msg{display:flex;gap:10px;align-items:center;padding:9px 12px;border-radius:10px;background:#eceff4;box-shadow:inset 0 0 0 1px rgba(20,24,34,.16),0 1px 2px rgba(20,24,34,.14)}' +
    '#companies-main .p2-samsk .av{width:32px;height:32px;border-radius:50%;background:#971515;color:#fff;display:flex;align-items:center;justify-content:center;font:700 12px "IBM Plex Sans",sans-serif;flex:none}' +
    '#companies-main .p2-samsk .av.ok{background:#3a3a41}' +
    '#companies-main .p2-samsk .tx{flex:1;min-width:0;font-size:13.5px}' +
    '#companies-main .p2-samsk .tx .m{color:#525b6b;font:12px ' + MONO + '}' +
    '#companies-main .p2-samsk .tx .l{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}' +
    '#companies-main .p2-samsk .p2-pl{font-size:12px;font-weight:700;color:#fff;border-radius:99px;padding:2px 10px;flex:none;background:linear-gradient(150deg,#1f9d57,#0a4a26)}' +
    '#companies-main .p2-samsk .p2-pl.am{background:linear-gradient(150deg,#e0a93e,#9a6a14)}' +
    /* 16.12.2026: póstarnir í Samtali — smellt les póstinn allan á staðnum (samLesa) */
    '#companies-main .p2-samsk button.msg{width:100%;border:0;text-align:left;font:inherit;color:inherit;cursor:pointer}' +
    '#companies-main .p2-samsk .tx .l{display:-webkit-box}' +
    '#companies-main .p2-samsk .p2-sl-r{border-radius:10px}' +
    '#companies-main .p2-samsk .p2-sl-r.a{background:#eceff4;box-shadow:inset 0 0 0 1px rgba(20,24,34,.16)}' +
    '#companies-main .p2-samsk .p2-sl{display:flex;flex-direction:column;gap:4px}' +
    '#companies-main .p2-samsk .p2-sl-b{width:100%;min-height:44px;display:flex;flex-wrap:wrap;align-items:baseline;gap:1px 8px;border:0;text-align:left;cursor:pointer;padding:6px 12px;border-radius:10px;background:rgba(236,239,244,.55);box-shadow:inset 0 0 0 1px rgba(20,24,34,.12);font:13.5px "IBM Plex Sans",system-ui,sans-serif;color:#11141c}' +
    '#companies-main .p2-samsk .p2-sl-b:hover,#companies-main .p2-samsk button.msg:hover{background:#f4f6f9}' +
    '#companies-main .p2-samsk .p2-sl-b:focus-visible,#companies-main .p2-samsk button.msg:focus-visible,#companies-main .p2-samsk .p2-sl-all:focus-visible{outline:3px solid rgba(190,32,28,.55);outline-offset:1px}' +
    '#companies-main .p2-samsk .p2-sl-b .dot{width:8px;height:8px;border-radius:50%;background:#c92a2a;flex:none;align-self:center}' +
    '#companies-main .p2-samsk .p2-sl-b .dot.ok{background:#3a4250}' +
    '#companies-main .p2-samsk .p2-sl-b .h{font-weight:600}' +
    '#companies-main .p2-samsk .p2-sl-b .d{font:12px ' + MONO + ';color:#525b6b}' +
    '#companies-main .p2-samsk .p2-sl-b .osv{font-size:11.5px;font-weight:700;color:#fff;border-radius:99px;padding:0 8px;background:linear-gradient(150deg,#e0a93e,#9a6a14)}' +
    '#companies-main .p2-samsk .p2-sl-b .s{flex:1 1 180px;min-width:0;font-weight:600;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}' +
    '#companies-main .p2-samsk .p2-sl-b .t{flex:1 1 100%;min-width:0;padding-left:16px;color:#3a4250;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}' +
    '#companies-main .p2-samsk .p2-sl-body{padding:4px 12px 12px 28px;font-size:13px;color:#1f2530}' +
    '#companies-main .p2-samsk .p2-sl-body .hd2{font-size:12px;color:#525b6b;margin-bottom:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#companies-main .p2-samsk .p2-sl-body .txt{overflow-wrap:anywhere;background:#fff;border-radius:8px;padding:9px 12px;line-height:1.45;font-size:13.5px;max-height:min(60vh,560px);overflow:auto;box-shadow:inset 0 0 0 1px rgba(20,24,34,.14)}' +
    '#companies-main .p2-samsk .p2-sl-body .txt p{margin:0 0 5px}' +
    '#companies-main .p2-samsk .p2-sl-body .txt .fyrri{margin-top:8px;border-top:1px solid rgba(20,24,34,.12);padding-top:6px}' +
    '#companies-main .p2-samsk .p2-sl-body .txt .fyrri summary{cursor:pointer;font-size:12.5px;font-weight:600;color:#3a4250;padding:4px 0;min-height:28px}' +
    '#companies-main .p2-samsk .p2-sl-body .txt .fyrri p{color:#3a4250}' +
    '#companies-main .p2-samsk .p2-sl-body .p2-til{margin-top:8px}' +
    '#companies-main .p2-samsk .p2-sl-body .dauft{color:#525b6b}' +
    '#companies-main .p2-samsk .p2-sl-all{align-self:flex-start;border:0;background:none;color:#1f2530;font:600 13px "IBM Plex Sans",system-ui,sans-serif;text-decoration:underline;cursor:pointer;padding:6px 2px;min-height:32px}' +
    '#companies-main .p2-samsk .svar{display:flex;gap:8px;margin-top:auto}' +
    '#companies-main .p2-samsk .svar .inn{flex:1;min-width:0;height:34px;border:0;border-radius:8px;background:#dde2ea;box-shadow:inset 0 2px 4px rgba(0,0,0,.22);padding:0 10px;font:13.5px "IBM Plex Sans",system-ui,sans-serif;color:#3f4856;text-align:left;cursor:pointer}' +
    '#companies-main .p2-samsk .yf{background:rgba(255,255,255,.07);border-radius:10px;padding:10px 14px}' +
    '#companies-main .p2-samsk .yf .t{font:10.5px ' + MONO + ';letter-spacing:.16em;color:#b9c1cf;padding-bottom:4px;border-bottom:1px solid rgba(255,255,255,.15);margin-bottom:4px}' +
    '#companies-main .p2-samsk .yf .r{display:flex;justify-content:space-between;gap:8px;font-size:13.5px;padding:5px 0}' +
    '#companies-main .p2-samsk .yf .r span:first-child{color:#b9c1cf}' +
    '#companies-main .p2-samsk .yf .r b{text-align:right;overflow-wrap:anywhere}' +
    '#companies-main .p2-samsk .yf a{color:#fff;text-decoration:none}' +
    '#companies-main .p2-samsk .sig{font-size:12.5px;color:#d5dbe6;display:flex;flex-wrap:wrap;gap:6px}' +
    '#companies-main .p2-samsk .sig span{background:rgba(255,255,255,.14);border-radius:99px;padding:2px 10px;color:#fff!important}' +
    /* ⋯-valmynd */
    '.p2-valm{position:absolute;z-index:60;min-width:230px;background:#fff;color:#11141c;border-radius:10px;box-shadow:0 14px 34px -10px rgba(0,0,0,.6),0 0 0 1px rgba(20,24,34,.2);padding:6px;display:flex;flex-direction:column}' +
    '.p2-valm button{border:0;background:none;text-align:left;font:600 13.5px "IBM Plex Sans",system-ui,sans-serif;padding:9px 12px;border-radius:7px;cursor:pointer;color:#11141c}' +
    '.p2-valm button:hover,.p2-valm button:focus-visible{background:#eef1f6;outline:none}' +
    '.p2-valm button.eyda{color:#a01818}' +
    '.p2-valm hr{border:0;border-top:1px solid #e4e6ea;margin:4px 0}';

  /* þröngt: sími (980 px sýnisgluggi í appinu ⇒ gámafyrirspurn á #companies-main) og þröngir vafragluggar (≤ 900 px) */
  var NARROW =
    '#companies-main .p2-haus{flex-wrap:wrap;gap:10px;padding:10px 12px}' +
    '#companies-main .p2-nafn{font-size:20px}' +
    '#companies-main .p2-haus .p2-nm{flex:1 0 100%;order:1}' +
    '#companies-main .p2-haus .p2-mono{display:none}' +
    '#companies-main .p2-haus .p2-haus-adgerdir{min-width:0}' +
    '#companies-main .p2-haus .p2-til{min-height:44px;min-width:44px;padding-inline:9px;justify-content:center}' +
    /* 16.12.2026 (verkefni 3c2fe9ce): mest tvö þjónustukort í röð og löng heiti brotna — textinn flæddi út fyrir skjáinn */
    '#companies-main .p2-haus .p2-thjonustustada{order:2;grid-template-columns:repeat(auto-fit,minmax(min(100%,max(195px,calc(50% - 3px))),1fr))}' +
    '#companies-main .p2-haus .p2-thjonustustada :is(.p2-skod,.p2-merkid) *{min-width:0;white-space:normal!important;overflow-wrap:break-word}' +
    '#companies-main .p2-haus .p2-thjonustustada .t{letter-spacing:.02em!important}' +
    '#companies-main .p2-haus ._sm-tk{min-height:44px}' +
    /* 21.12.2026: !important — ≤1180px-reglan (repeat(2,…)!important) vann þessa og kassinn var tvískiptur í síma (ferðanótan 160 px) */
    '#companies-main .p2-glugg{grid-template-columns:1fr!important;grid-template-rows:none;padding:10px 0}' +
    '#companies-main .p2-mynd,#companies-main .p2-athug,#companies-main .p2-d1,#companies-main .p2-d2,#companies-main .p2-d3{grid-column:1!important;grid-row:auto!important}' +
    '#companies-main .p2-mynd{order:4}#companies-main .p2-athug{order:5;margin-top:0;padding:10px 14px 14px}' +
    '#companies-main .p2-kv .k{width:96px}' +
    '#companies-main .p2-kpi{grid-template-columns:repeat(2,minmax(0,1fr))!important}' +
    '#companies-main .p2-kp-taeki,#companies-main .p2-kp-bk{grid-column:1/-1;grid-row:auto!important}' +
    '#companies-main .p2-kpi{padding:10px 6px!important;gap:10px!important}' +
    G + ' .p2-glugg{padding:18px 12px 30px!important}' + G + ' .p2-glugg::before{left:6px;right:6px;bottom:10px}' + G + ' .p2-glugg::after{left:8px;right:8px;bottom:12px}' +
    G + ' .p2-dalk{border-bottom-color:rgba(255,255,255,.1)!important}' +
    '#companies-main .p2-kpi > .p2-kp:not(.p2-kp-kerfi):not(.p2-kp-taeki):not(.p2-kp-bk):nth-last-child(2):nth-child(odd){grid-column:1/-1}' +
    '#companies-main .p2-kp .lb{font-size:13px!important}' +
    G + ' .p2-kpi > .p2-kp:not(.p2-kp-taeki):not(.p2-kp-bk) .big:not(.ord){font-size:30px!important}' +
    G + ' .p2-kpi > .p2-kp .big.ord{font-size:24px!important}' +
    '#companies-main .p2-kp .sm,#companies-main .p2-kp .ft,#companies-main .p2-kp .leg2,#companies-main .p2-kp .aths{font-size:15px!important}' +
    '#companies-main .p2-kp .flis3 small{font-size:12px!important}' +
    '#companies-main .p2-kp .flis3 b{font-size:15px!important}' +
    '#companies-main .p2-kp .flis3 span{height:58px!important}' +
    '#companies-main .p2-kp .man{font-size:12.5px!important;height:26px!important}' +
    '#companies-main .p2-kp-kerfi .kf b{font-size:15px!important}#companies-main .p2-kp-kerfi .kf small{font-size:12.5px!important}#companies-main .p2-kp-kerfi .kf{height:56px!important}' +
    '#companies-main .p2-mono{display:none}' +
    '#companies-main .p2-dalk{border-right:0;border-bottom:1px solid #c3cad5;padding:0 14px 10px;margin-bottom:10px}' +
    '#companies-main .p2-mynd{padding:0 14px}' +
    '#companies-main .p2-mynd .ram{min-height:170px}' +
    '#companies-main .p2-samsk .gr{grid-template-columns:1fr}' +
    '#companies-main .p2-samsk .c1{flex-direction:row;flex-wrap:wrap}' +
    '#companies-main .p2-samsk .c1 .kass{flex:1 0 100%}' +
    '#companies-main .p2-samsk .c1 .p2-til{flex:1 1 140px}' +
    '#companies-main .p2-flipar{flex-wrap:nowrap;overflow-x:auto;-webkit-overflow-scrolling:touch;scrollbar-width:thin}' +
    '#companies-main .p2-flipar button{flex:none;min-height:44px;white-space:nowrap}' +
    '#companies-main .p2-tbl .rad{grid-template-columns:1fr 1fr}' +
    '#companies-main .p2-tbl .rad.hd{display:none}' +
    '#companies-main .p2-teikn .hl{flex-direction:column;gap:2px}' +
    '#companies-main ._afsl-box ._ahop-sel{max-width:100%;min-width:0;box-sizing:border-box}' +
    '#companies-main .p2-til{min-height:44px}' +
    '#companies-main .p2-mynd .ram .chp{min-height:44px;min-width:44px;padding:0 12px;font-size:12px}' +
    /* síminn: myndin efst, undir hausnum (Agnar 19.11.2026) */
    '#companies-main .p2-msimi{display:block;padding:12px 12px 4px;background:linear-gradient(180deg,#e8ebf0,#d6dbe3);border-top:1px solid #000}' +
    '#companies-main .p2-msimi .p2-mynd{padding:0}' +
    '#companies-main .p2-msimi .p2-mynd .ram{min-height:220px}' +
    '#companies-main .p2-glugg .p2-mynd{display:none}' +
    /* 27.11.2026 (Agnar, símaskjámynd með rauðu yfir spjaldinu: „geturðu þjappað þessu betur saman") — lægri raðir,
       minna loft milli kafla, athugasemdareiturinn ein lína á meðan hann er tómur. */
    '#companies-main .p2-dalk{padding:0 14px 5px;margin-bottom:6px}' +
    '#companies-main .p2-sec{padding:0 0 4px;margin-bottom:1px}' +
    '#companies-main .p2-kv{padding:3px 0}' +
    '#companies-main .p2-kv.p2-tom{display:none}' +   /* lína sem segir aðeins „—" tekur ekki röð í síma */
    '#companies-main .p2-athug{padding:6px 14px 8px}' +
    '#companies-main .p2-athug textarea:placeholder-shown{height:34px!important;min-height:34px}' +
    '#companies-main .p2-athug .alt{margin-top:7px}' +
    G + ' .p2-glugg{padding:14px 12px 24px!important}';

  /* Sími með pláss fyrir tvo dálka (gámur ≥ 430 px, þ.e. frá 360 px síma; við 70 % síðustærð er hann ~550 px): „Húsið" og „Á staðnum" hlið við
     hlið, stuttar línur í „Staður og samband" tvær í röð. Heimilisfang og netfang (.p2-br) halda fullri breidd. */
  var TVEIR =
    /* 24.12.2026 (Agnar, skjáskot við 65 % síðustærð): !important — NARROW fékk 1fr!important 21.12 og vann þessa, svo aðeins EINN dálkur var
       skilgreindur. „1 / -1" náði þá yfir hálft spjaldið og símanúmerið braut einn staf á línu. */
    '#companies-main .p2-glugg{grid-template-columns:minmax(0,.85fr) minmax(0,1.15fr)!important}' +
    '#companies-main .p2-d1,#companies-main .p2-athug,#companies-main .p2-mynd{grid-column:1 / -1!important}' +
    '#companies-main .p2-d2{grid-column:1!important;border-right:1px solid #c3cad5}' +
    '#companies-main .p2-d3{grid-column:2!important}' +
    /* 24.12.2026 (Agnar: „Aldrei skilja svona mikið tómt pláss á skjánum. Færa frekar í 2 eða 3 dálka röðun"): línurnar pakkast eins margar í
       röð og komast fyrir og fylla hana, svo Sími + Netfang standa saman í stað þess að skilja hálfa röð eftir auða. */
    '#companies-main .p2-d1{display:flex;flex-wrap:wrap;column-gap:18px}' +
    '#companies-main .p2-d1 .p2-sec{flex:0 0 100%;box-sizing:border-box}' +
    '#companies-main .p2-d1 .p2-kv{flex:1 1 auto;max-width:100%;min-width:0;box-sizing:border-box}#companies-main .p2-d1 .p2-kv:not(.p2-br){align-items:center}' +
    '#companies-main .p2-d1 .p2-kv:last-child{border-bottom:1px solid rgba(20,24,34,.06)}' +
    '#companies-main .p2-kv .k{width:86px}' +
    '#companies-main .p2-d2 .p2-kv .k{width:74px}#companies-main .p2-d3 .p2-kv .k{width:68px}';   /* svo „Brunaviðvörunarkerfi" standi í einni línu */

  /* Fartölva, spjaldtölva og sími á hlið (gámur 760–1100 px): kaflarnir þrír hlið við hlið — sama regla um tómt pláss. Kemur á eftir TVEIR. */
  var THRIR =
    '#companies-main .p2-glugg{grid-template-columns:minmax(0,1.3fr) minmax(0,.7fr) minmax(0,1.1fr)!important}' +
    '#companies-main .p2-d1{display:block;grid-column:1!important;border-right:1px solid #c3cad5}' +
    '#companies-main .p2-d2{grid-column:2!important}' +
    '#companies-main .p2-d3{grid-column:3!important}';

  function stilar() {
    if (document.getElementById('p2-css')) return;
    var s = document.createElement('style');
    s.id = 'p2-css';
    // 26.11.2026 (Agnar: heimilisfang „Völuteigur 29" braut einn staf á línu á síma): 4-dálka p2-glugg með föstum 520px
    // myndadálki sveltir textadálkana — mælt braut gildi staf-fyrir-staf undir ~1000px gáma (27 línur við 800), og
    // collapse-markið var aðeins 760px. Hækkað í 1100px svo þröng/símabreidd falli í hreina 1-dálks NARROW-útlitið.
    var golf = ['html[data-viewmode="mobile"] body #companies-main.p2', 'html body.appmode #companies-main.p2'].map(function (h) {
      return ['.p2-merki', '.p2-haus .p2-merki', '.p2-plata', '.p2-haus .p2-plata', '.p2-skod .t', '.p2-skod small', '.p2-sec', '.p2-sec .p2-gmaps', '.p2-bygg .t',
        '.p2-kp .lb', '.p2-kp .ft', '.p2-kp .leg2', '.p2-kp .aths', '.p2-kp .nota', '.p2-kp .p2-pl', '.p2-kp .flis3 small',
        '.p2-kp-kerfi .kfl', '.p2-kp-kerfi .ksum', '.p2-merkid .t', '.p2-merkid small', '.p2-mynd .ram .chips span',
        '.p2-tbl .rad.hd', '.p2-flipar .c', '.p2-flipar .u', '.p2-teikn .hl .k', '.p2-samsk .hd', '.p2-samsk .yf .t']
        .map(function (x) { return h + F + FX + ' ' + x; }).join(',') + '{font-size:12px!important}';   // leturgólf á síma/í appi
    }).join('');
    s.textContent = css + golf + '#companies-main.p2{container:p2c/inline-size}@container p2c (max-width:1100px){' + NARROW + '}@media (max-width:900px){' + NARROW + '}@container p2c (min-width:430px) and (max-width:1100px){' + TVEIR + '}@container p2c (min-width:760px) and (max-width:1100px){' + THRIR + '}';
    document.head.appendChild(s);
  }

  /* ---------- lestur úr gamla prófílnum (sami DOM, sömu tölur) ---------- */
  /* textContent, ekki innerText: innerText þvingar útlitsreikning (reflow) og lesa() keyrir í hverju tifi */
  function txt(e) { return e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : ''; }
  function sel(m, s) { return m.querySelector(s); }
  function allt(m, s) { return Array.prototype.slice.call(m.querySelectorAll(s)); }
  function tugir(n) { var p = String(n).replace(',', '.').split('.'); return p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (p[1] ? ',' + p[1] : ''); }
  var MAN = { 'janúar': 1, 'febrúar': 2, 'mars': 3, 'apríl': 4, 'maí': 5, 'júní': 6, 'júlí': 7, 'ágúst': 8, 'september': 9, 'október': 10, 'nóvember': 11, 'desember': 12 };
  function dd(n) { return (n < 10 ? '0' : '') + n; }

  /* 28.12.2026: 404 og 403 raða tækjalistanum og mánaðarpillunni aðeins í tölvu. Í síma stendur hrái textinn (224 „· næsta 1. des 2026“,
     199 „📅 Des“) og prófíllinn sagði því „Í lagi“ um stað með útrunnin tæki. Bæði sniðin eru lesin. */
  function dagurUrTexta(t) {
    var x = /næsta\s+(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(t || ''); if (x) return new Date(+x[3], +x[2] - 1, +x[1]);
    x = /næsta\s+(\d{1,2})\.\s*([a-záðéíóúýþæö]{3})[a-záðéíóúýþæö.]*\s+(\d{4})/i.exec(t || ''); if (!x) return null;
    var i = MAN_STUTT.map(function (n) { return n.toLowerCase(); }).indexOf(x[2].toLowerCase());
    return i < 0 ? null : new Date(+x[3], i, +x[1]);
  }
  function manudurUrTexta(t) {
    var l = String(t || '').toLowerCase(), pm = /skoðun\s*(\S+)/.exec(l); if (pm) return MAN[pm[1]] || 0;
    return MAN_STUTT.map(function (n) { return n.toLowerCase(); }).indexOf(l.replace(/[^a-záðéíóúýþæö]/g, '')) + 1;
  }
  function lesa(m) {
    var nE = sel(m, '.co-banner-name'); var nafn = '';
    if (nE) { for (var n = nE.firstChild; n; n = n.nextSibling) if (n.nodeType === 3) nafn += n.textContent; nafn = nafn.replace(/\s+/g, ' ').trim() || txt(nE); }
    var rfE = nE ? sel(nE, '[data-rf-opna]') : null;
    var d = { nafn: nafn, mono: txt(sel(m, '.co-banner-mono')), rf: rfE ? txt(rfE).replace(/^[^A-Za-zÁ-ÿ0-9]+/, '') : '' };
    var ktE = sel(m, '.co-banner-kt');
    var km = ktE ? /\d{6}-\d{4}/.exec(ktE.textContent) : null;
    d.kt = km ? km[0] : '';
    var nrE = ktE ? sel(ktE, '.co-banner-nr') : null;
    d.stadurNr = nrE ? txt(nrE) : '';
    d.tenglar = ktE ? allt(ktE, 'a').map(function (a) { return { t: txt(a), href: a.getAttribute('href'), title: a.getAttribute('title') || '' }; }) : [];
    var pl = sel(m, '.b405-plata');
    d.plata = pl ? { t: txt(pl), st: pl.getAttribute('data-st') || '' } : null;
    /* staðreyndalínan: heimilisfang · sími · netfang (+N) */
    d.heimilisfang = ''; d.simi = ''; d.netfang = ''; d.fleiri = '';
    allt(m, '.co-banner-facts > span').forEach(function (sp) {
      var a = sel(sp, 'a'); var t = txt(a || sp).replace(/^[^A-Za-zÁ-ÿ0-9+@]+/, '');
      if (/@/.test(t)) { d.netfang = t; var b = sel(sp, '._anf-takki'); d.fleiri = b ? txt(b) : ''; }
      /* 07.12.2026 (Agnar, skjáskot): sími datt út úr efra boxinu þegar reiturinn bar meira en töluna sjálfa
         (t.d. "4994949 — heimaleiga") — gamla reglan krafðist þess að ALLUR textinn væri tölustafir (^…$) og
         féll þá í gegn án þess að neitt vistaðist. Tekur nú bara LEIÐANDI símanúmerið, hendir restinni. */
      else if (/^[+\d][\d\s\-+]{5,}/.test(t)) d.simi = (t.match(/^[+\d][\d\s\-+]{4,}/) || [''])[0].replace(/[\s\-]+$/, '');
      else if (t && !d.heimilisfang) d.heimilisfang = t;
    });
    /* 26.11.2026 (Agnar: „komin öll upplýsingar og virkni úr gráa boxinu upp í svarta") — allt LESIÐ, ekkert skrifað:
       Netfangs-takki (+N) getur verið til þótt aðalnetfang sé „Ekkert skráð"; Google-Maps hlekkur á heimilisfangi;
       götusýn (Google/Já) + 📷 á myndinni; aðkoma + aðkoma nánar + kóði úr banner_upplysingar. */
    if (!d.fleiri) { var _anf = sel(m, '._anf-takki'); if (_anf) d.fleiri = txt(_anf); }
    var _addrA = sel(m, '.co-banner-facts > span a[href*="maps"], .co-banner-facts > span a[href*="ja.is"]');
    d.heimilisfangHref = _addrA ? _addrA.getAttribute('href') : '';
    d.myndGoogle = ''; d.myndJa = '';
    allt(m, '.co-mynd a').forEach(function (a) { var h = a.getAttribute('href') || ''; if (/google\.[^/]+\/maps/.test(h) && !d.myndGoogle) d.myndGoogle = h; else if (/ja\.is\/kort/.test(h) && !d.myndJa) d.myndJa = h; });
    d.hreyf_til = !!sel(m, '._hy-takki');
    d.mynd_upp = !!sel(m, '.co-mynd-upp');
    (function () {
      var _cid = window._currentCompanyId || ((String(location.hash || '').match(/#(?:company|companies)\/(\d+)/) || [])[1]);
      var _bu = (_cid && window.AppSettings && AppSettings.get) ? (AppSettings.get('banner_upplysingar') || {}) : {};
      var _f = (_bu && _bu[String(_cid)] && typeof _bu[String(_cid)] === 'object') ? _bu[String(_cid)] : {};
      var ADK = { maeta: 'Má mæta', hringja_boka: 'Bóka tíma', fastur_timi: 'Fastur tími' };
      d.adkoma = ADK[_f.adkoma] || '';
      d.adkomaAth = String(_f.adkoma_ath || '').trim();
      d.kodi = String(_f.kodi || '').trim();
    })();
    /* húsið og einingar: reitirnir í 363 (inputs) */
    d.hus = {};
    allt(m, '.co-bupp ._bupp-talapar').forEach(function (tp) {
      var e = txt(sel(tp, '._bupp-eining')); var inp = sel(tp, 'input');
      if (e && inp && String(inp.value).trim() !== '') d.hus[e] = String(inp.value).trim();
    });
    d.tengilidur = ''; d.afslattur = '';
    allt(m, '.co-bupp ._bupp-lina').forEach(function (l) {
      var mk = txt(sel(l, '._bupp-merki')).toLowerCase();
      if (mk === 'tengiliður') { var i = sel(l, 'input'); if (i && i.value.trim()) d.tengilidur = i.value.trim(); }
      if (mk === 'afsláttur') d.afslattur = txt(sel(l, '._bupp-afsl'));
    });
    /* búnaður og skoðun: tækjalistinn (404) — sama lína og gamli prófíllinn sýnir */
    var ul = sel(m, '.uttekt-col-l'); var ult = ul ? txt(ul) : '';
    var mt = /(\d+)\s*slökkvitæki/i.exec(ult);
    d.nSlt = mt ? parseInt(mt[1], 10) : 0;
    d.sltFela = sltFela(m);
    d.flokkar = allt(m, '.ut-grp-h').map(txt);
    var naest = null, sidast = 0, utrunnin = 0, idag = new Date(); idag.setHours(0, 0, 0, 0);
    allt(m, '.ut-row').forEach(function (r) {
      var dt = dagurUrTexta(txt(sel(r, '.b404-naest') || sel(r, '.ut-sub')));
      if (dt) { if (!naest || dt < naest) naest = dt; if (dt < idag) utrunnin++; }
      var ls = sel(r, '.ut-last'); var y = ls ? /[’'](\d{2})/.exec(ls.textContent) : null;
      if (y) sidast = Math.max(sidast, 2000 + parseInt(y[1], 10));
    });
    d.naest = naest ? dd(naest.getDate()) + '/' + dd(naest.getMonth() + 1) + '/' + naest.getFullYear() : '';
    d.utrunnin = utrunnin;
    var mn = manudurUrTexta(txt(sel(m, '.sk-month-pill:not(.b470-bk)')));
    d.sidast = (sidast && mn) ? dd(mn) + '/' + sidast : (sidast ? String(sidast) : '');
    d.skodMan = ''; Object.keys(MAN).forEach(function (n) { if (mn && MAN[n] === mn) d.skodMan = n.charAt(0).toUpperCase() + n.slice(1); });
    d.samn = [];
    var im = sel(m, '.co-mynd img'); d.mynd = im ? im.getAttribute('src') : '';
    var gE = sel(m, '.b486-gatt'); d.gatt = gE ? { href: gE.getAttribute('href'), t: txt(gE) || 'Þjónustugátt ↗' } : null;
    var sc = sel(m, '._samskipti-card');
    if (sc) {
      var tl = allt(sc, '._skx-tile');
      var flis = function (re) { for (var i = 0; i < tl.length; i++) if (re.test(txt(sel(tl[i], 'b')))) return tl[i]; return null; };
      var fOpin = flis(/^opin mál/i), fTeng = flis(/^tengili/i);
      var tSpan = fTeng ? txt(sel(fTeng, 'span')) : '', tSmall = fTeng ? txt(sel(fTeng, 'small')) : '';
      var allTeng = (tSpan + ' ' + tSmall);
      var netf = (allTeng.match(/[^\s,·]+@[^\s,·]+/) || [''])[0];
      var simi = ((tSmall.match(/\+?\d[\d\s-]{5,}\d/) || [''])[0]).trim();
      var telA = fTeng ? sel(fTeng, 'a[href^="tel:"]') : null;
      var ny = sel(sc, '._skx-nyjast'); var meta = ny ? allt(ny, '._skx-meta > span') : [];
      d.sam = {
        tala: txt(sel(sc, '.b405-talning .tala')),
        opin: { a: fOpin ? txt(sel(fOpin, 'span')) : '', b: fOpin ? txt(sel(fOpin, 'small')) : '' },
        tengi: { nafn: (tSpan && !/@/.test(tSpan)) ? tSpan : '', a: netf, b: simi, tel: telA ? telA.getAttribute('href') : '' },
        has: { svara: !!sel(sc, '._skx-svara'), nyr: !!sel(sc, '._skx-nyr'), mark: !!sel(sc, '._ssk-mark'), saga: !!sel(sc, '._ssk-toggle'), meira: !!sel(sc, '.b411-samsk-meira') },
        fra: meta.filter(function (x) { return x.className.indexOf('_skx-chip') < 0 && !/^·$/.test(txt(x)); }).slice(0, 2).map(txt),
        chips: meta.filter(function (x) { return /kunni|okkur|osvarad/.test(x.className); }).map(txt),
        subj: ny ? txt(sel(ny, '._skx-subj')).replace(/[▾▸]\s*$/, '').trim() : '',
        txt: ny ? txt(sel(ny, '._skx-txt')) : '',
        sigs: allt(sc, '._smx-sig').map(txt),
        imp: txt(sel(sc, '._smx-imp')),
        /* 16.12.2026 (Agnar: „fer í taugarnar á mér að geta ekki séð póstana nema ýta á póstsaga og þá kemur þetta risa
           hvíta ferlíki"): næstu póstar úr póstsögu 286 (raðirnar eru í DOM-inu þótt sagan sé lokuð) sýndir beint í Samtali. */
        eidNy: ny ? (ny.getAttribute('data-eid') || '') : '',
        /* 21.12.2026: sía eftir netfangi — listinn og valið koma úr 286 (SamskiptiNetfong), sem teiknar póstana síaða */
        netf: window.SamskiptiNetfong ? SamskiptiNetfong.listi(window._currentCompanyId) : [],
        netfOpid: !!(window.SamskiptiNetfong && SamskiptiNetfong.opid && SamskiptiNetfong.opid(window._currentCompanyId)),
        sia: window.SamskiptiNetfong ? SamskiptiNetfong.valid(window._currentCompanyId) : '',
        fjoldi: (/·\s*(\d+)/.exec(txt(sel(sc, '._ssk-full > ._skx-lbl'))) || [])[1] || '',
        listi: allt(sc, '._ssk-full ._ssk-mail._skx-rod').slice(0, 6).map(function (r) {
          var sp = allt(r, '._skx-meta > span').filter(function (x) { return x.className.indexOf('_skx-chip') < 0 && !/^·$/.test(txt(x)); }).map(txt);
          return { eid: r.getAttribute('data-eid') || '', okkur: r.classList.contains('fra-okkur'), osv: !!sel(r, '._skx-chip.osvarad'),
            hver: sp[0] || '', dags: (sp[1] || '').split(' · ')[0], subj: txt(sel(r, '._skx-subj')).replace(/[▾▸▴]\s*$/, '').trim(), txt: txt(sel(r, '._skx-txt')) };
        })
      };
    } else d.sam = null;
    /* Aðrar þjónustur: kerfin úr „Kerfi og þjónusta" (450, title = „Heiti · Krafa · Hver — staða") án slökkvitækja og brunakerfis */
    d.thj = allt(m, '#_kt450 .kt-raema .kt-k').map(function (c) {
      var p = (c.getAttribute('title') || '').split(' · ');
      var rest = (p[2] || '').split(' — ');
      return { heiti: p[0] || txt(c), kodi: c.getAttribute('data-kerfi') || '', krafa: p[1] || '', hver: rest[0] || '', stada: rest[1] || '', led: /rautt/.test((sel(c, 'i') || {}).className || '') ? 'rd' : (/graent/.test((sel(c, 'i') || {}).className || '') ? 'ok' : 'am') };
      /* 30.11.2026 (Agnar: „Hafa í Aðrar þjónustur, bara lista yfir allar þjónustur í boði … það vantar þarna inn
         Slökkvitækjaþjónusta, brunakerfisþjónustua, stigaleiðslu þjónusta"): slökkvitæki og brunaviðvörunarkerfi
         voru síuð burt (þau eiga sína eigin flipa). Nú stendur listinn fyrir ALLAR þjónustur, með hakdálki. */
    }).filter(function (x) { return x.heiti; });
    d.kerfi = allt(m, '#_kt450 .kt-raema .kt-k').map(function (c) {
      var p = (c.getAttribute('title') || '').split(' · '); var rest = (p[2] || '').split(' — ');
      return { heiti: p[0] || txt(c), stutt: txt(c), krafa: p[1] || '', hver: rest[0] || '', stada: rest[1] || '' };
    }).filter(function (x) { return x.heiti; });
    d.kerfiFl = txt(sel(m, '#_kt450 .kt-raema .ssp-plata[title="Notkunarflokkur"]'));
    var bkT = sel(m, '#_sks-tabs ._sks-tab[data-flipi="bru"] ._sks-tu');
    var _fid = window._currentCompanyId;
    var _bkAll = (window.AppSettings && AppSettings.path) ? (AppSettings.path('brunakerfi_customers') || {}) : {};
    d.bkc = (_fid && _bkAll[_fid] && typeof _bkAll[_fid] === 'object') ? _bkAll[_fid] : null;
    d.bkSk = _fid ? bkSkyrsla(_fid) : null;
    d.bkEldra = _fid ? bkEldra(_fid) : null;
    if (bkT) { var bt = txt(bkT); var be = /(\d+)\s*eining/.exec(bt); d.bk = { undir: bt, ein: be ? be[1] : '' }; } else d.bk = null;
    /* upplýsingalínan sem þjónustuboxið (274) bar — fer nú undir heitið á flipunum (sksU er í sig, svo flipinn endurteiknast þegar 274 uppfærir hana) */
    var sltTu = sel(m, '#_sks-tabs ._sks-tab[data-flipi="ars"] ._sks-tu');
    d.sksU = { slt: sltTu ? txt(sltTu) : '', bk: bkT ? txt(bkT) : '' };
    /* tæki eftir tegund OG stærð: hver lína tækjalistans (404 .ut-t, t.d. „Léttvatn 6 L") */
    d.gerdir = {};
    allt(m, '.ut-row .ut-t').forEach(function (e) { var k = txt(e); if (k) d.gerdir[k] = (d.gerdir[k] || 0) + 1; });
    /* skjöl og hreyfingar (403): talning í haus + reikningalínur */
    var sk = sel(m, '._dyg-section .b403-skyring');
    if (sk) { var sb = allt(sk, 'b').map(txt); var ad = /(\d+)\s*skjöl/.exec(txt(sel(sk, '.dauf'))); d.skjol = { komin: +(sb[0] || 0), vinnsla: +(sb[1] || 0), vantar: +(sb[2] || 0), alls: ad ? +ad[1] : 0 }; } else d.skjol = null;
    /* kreditað að hluta (199: „kreditað að hluta −N kr“): sama frádráttur og samtalan í 199 — annars teldi spjaldið kreditaða upphæðina enn með */
    var kreditHluti = function (el) { var n = 0; (el || []).forEach(function (e) { if (/hluta/i.test(txt(e))) { var v = parseInt(txt(e).replace(/[^\d]/g, ''), 10); if (v > 0) n += v; } }); return n; };
    d.hreyf = allt(m, '._dyg-section .b403-hreyf .b403-skjal-lina.hreyf').map(function (r) {
      var u = txt(sel(r, '.upph')).replace(/[^\d]/g, '');
      return { teg: txt(sel(r, '.teg')), dags: txt(sel(r, '.dags')), nr: txt(sel(r, 'a.sk-doc.inv')), upph: u ? parseInt(u, 10) : 0, greitt: !!sel(r, '.s-greitt') || /greitt/i.test(txt(r)), kredit: !!sel(r, '.kredit'), hluti: kreditHluti(allt(r, '.s-kredit')) };
    });
    d.hreyfAlls = ''; allt(m, '._dyg-section .b403-kafli .b403-hint').forEach(function (e) { var t = txt(e); if (!d.hreyfAlls && /^[\d.]+\s*kr$/.test(t)) d.hreyfAlls = t; });
    if (!d.hreyf.length) {
      /* síminn: 403 teiknar ársblokkir (.sk-yrblock) í stað hreyfingalistans */
      allt(m, '._dyg-section .sk-yrblock').forEach(function (bl) {
        var ar = (sel(bl, '.sk-yr') || {}).getAttribute ? sel(bl, '.sk-yr').getAttribute('data-yr') : '';
        allt(bl, '.sk-svc-card').forEach(function (c) {
          var nr = sel(c, 'a.sk-doc.inv'); if (!nr) return;
          var u = txt(sel(c, '.sk-svc-amt')).replace(/[^\d]/g, '');
          d.hreyf.push({ teg: /brunakerfi/i.test(txt(sel(c, '.sk-svc-hd'))) ? 'Brunakerfi' : 'Slökkvitæki', dags: ar || '', nr: txt(nr).replace(/[^\w-]/g, ''), upph: u ? parseInt(u, 10) : 0, greitt: !!sel(c, '.s-greitt'), kredit: !!sel(c, '.sk-doc.inv.kredit'), hluti: kreditHluti(allt(c, '.s-kredit')) });
        });
      });
    }
    d.bgm = txt(sel(m, '#_bgm477 [data-bgm="undir"]'));
    d.bs = {};
    var bsB = sel(m, '#_bs468 [data-bs="buk"]');
    if (bsB) { var hold = document.createElement('div'); hold.innerHTML = bsB.getAttribute('data-html') || bsB.innerHTML; allt(hold, '.ssp-lina').forEach(function (l) { var k = txt(sel(l, '.ssp-merki')), v = txt(sel(l, '.ssp-gildi')); if (k && v) d.bs[k.toLowerCase()] = v; }); }
    var srE = sel(m, '._serupp[data-sig]'); d.seruppN = 0;
    if (srE) { try { JSON.parse(srE.getAttribute('data-sig')).forEach(function (x) { d.seruppN += +x.fjoldi || 0; }); } catch (e) {} }
    d.teiknN = allt(m, '._bupp-teikn-inn ._bupp-teikn').length;
    d.fl = txt(sel(m, '#_kt450 .kt-raema .ssp-plata[title="Notkunarflokkur"]'));
    var ktTxt = txt(sel(m, '#_kt450')); var rk = /(\d+)\s*reykskynjarar/.exec(ktTxt); d.reykTeikn = rk ? +rk[1] : 0;
    d.teikn = txt(sel(m, '._bupp-teikn-inn'));
    d.serupp = txt(sel(m, '._serupp-inn'));
    d.vaent = vaentanlegt(d, _fid, Date.now());
    return d;
  }

  /* ── STAÐGENGLAR (24.12.2026, regla 5 í „Stöðugt viðmót“): brunakerfis-, vatnsúða- og stigleiðslumerkin, kassar þeirra, Viðskipti
     og Samskipti bárust 0,5–3 s á eftir hausnum og ýttu öllu fyrir neðan niður (mælt á síma: hausinn 273 → 406 px, kassarnir
     451 → 781 px). Hvaða þjónustur staðurinn er í er þegar í minni (312 CanonStadur) — því er plássið tekið frá strax með „Sæki…“
     í sömu stærð. Ekkert er fullyrt um stöðuna, og það sem ekki er komið eftir BID_MS hverfur.
     28.12.2026: á hægri tengingu eða vél undir álagi berast síðustu gögnin eftir 8–12 s. Þá hurfu staðgenglarnir á 8. sekúndu og kassarnir
     komu 1–3 s síðar: allt upp um 80 px og svo niður um 111. Nú er beðið svo lengi sem köll eru enn í flugi (rest-samnyting), mest BID_MEST. */
  var BID_MS = 8000, BID_MEST = 25000, _bidFra = 0, _iFlugi = 0;
  function bidurEnn(nu) {
    try { if (window.RestSamnyting && RestSamnyting.tolur().ifluga > 0) _iFlugi = nu; } catch (_) {}
    var lidid = nu - _bidFra;
    return !!_bidFra && (lidid <= BID_MS || (lidid <= BID_MEST && nu - _iFlugi < 1500));
  }
  function vaentanlegt(d, fid, nu) {
    var v = { bk: false, ud: false, st: false, ne: false, thj: false, sam: false, hreyf: false, skjol: false, fleiri: false };
    if (!fid || !bidurEnn(nu)) return v;
    var rod = null, kerfi = [];
    try { var C = window.CanonStadur; if (C && C.rowOf) rod = C.rowOf(fid); if (C && C.thjonusturOf) kerfi = C.thjonusturOf(fid) || []; } catch (_) {}
    var iThj = function (k) { return kerfi.indexOf(k) >= 0; };
    var neitar = function (V) { try { var s = window[V] && window[V].stada ? window[V].stada(fid) : null; return !!s && !s.okkar; } catch (_) { return false; } };
    v.bk = iThj('brunavidvorunarkerfi') && !bkStada(d);
    v.ud = iThj('vatnsudakerfi') && !udStada(d) && !neitar('UdaVinnuform');
    v.st = iThj('stigleidsla') && !stMerki(d) && !neitar('StiglVinnuform');
    v.ne = iThj('neydarlysing') && !neStada() && !neitar('NeydarVinnuform');
    v.thj = !d.thj.length;
    v.sam = !d.sam;
    var ar = new Date(nu).getFullYear(), reikn = !!rod && +rod.reikningur_ar >= ar - 1;
    v.hreyf = !d.hreyf.length && reikn;
    v.fleiri = v.hreyf && iThj('slokkvitaeki') && kerfi.length > 1;   // skipting eftir þjónustu tekur tvær línur í viðbót í Viðskipta-kassanum
    /* Skjöl-kassinn kemur úr 403, sem teiknar aðeins í tölvuham Brunastáls (sama skilyrði og þar) */
    var h = document.documentElement;
    v.skjol = !d.skjol && reikn && h.getAttribute('data-thm-preset') === 'brunastal' && h.getAttribute('data-viewmode') !== 'mobile' && !h.classList.contains('slokk-phone-dev') && !document.body.classList.contains('appmode');
    return v;
  }
  function saekiMerki(heiti) {
    return '<div class="p2-merkid saeki" aria-busy="true"><div><div class="t">' + esc(heiti) + '</div><b>Sæki…</b><small>síðasta skoðun og einingar</small></div></div>';
  }
  function saekiKassi(bekkur, heiti, linur, flisar) {
    return '<div class="p2-kp' + (bekkur ? ' ' + bekkur : '') + '" aria-busy="true"><div class="cap s"></div><div class="in"><div class="khd"><span class="lb">' + esc(heiti) + '</span></div><div><span class="big ord">Sæki…</span></div>' +
      (flisar === 'man' ? manBordi(0, 'g') : '') +
      (flisar ? '<div class="flis3">' + ['Einingar', 'Síðast', 'Næst'].map(function (x) { return '<span><small>' + x + '</small><b class="p2-n">…</b></span>'; }).join('') + '</div>' : '') +
      linur.map(function (l) { return '<span class="sm">' + fx(l) + '</span>'; }).join('') + '</div></div>';
  }

  /* ---------- umboð: smellur á upprunalega takkann ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var KV_BREID = { 'Heimilisfang': 1, 'Netfang': 1 };
  function kv(k, v, bekkur) { return v ? '<div class="p2-kv' + (KV_BREID[k] ? ' p2-br' : '') + (v === '—' ? ' p2-tom' : '') + '"><span class="k">' + esc(k) + '</span><span class="v' + (bekkur || '') + '">' + v + '</span></div>' : ''; }
  var HAK = '<span class="p2-ck"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg></span>';

  /* 30.12.2026 (Agnar: „óþarfi að hafa þjónustusamnings kassana út um allt"): samningstakkarnir (550) sem stóðu undir nafninu frá
     04.12.2026 eru nú atriði í ⋯-valmyndinni, einn á hverja þjónustu staðarins, með stöðunni í heitinu. Án þekktrar þjónustu
     stendur slökkvitækjasamningurinn. S.takki sækir stöðu samninganna við fyrsta kall, svo hausinn kallar á þetta og hún er
     komin þegar valmyndin opnast.
     Síðar sama dag (Agnar: „að komi gluggi með þessum og venjulegum"): EITT atriði, „Þjónustusamningur", sem opnar valgluggann (602).
     Staðan í heitinu er sú sem lengst er komin; valglugginn telur upp hvern vistaðan samning. */
  function samningar(d) {
    var S = window.ThjSamningur, fid = window._currentCompanyId; if (!S || !S.opna || !fid) return [];
    S.takki(fid, 'slk', true);   // sækir stöðuna við fyrsta kall
    var st = S.stada ? S.stada(fid) : '';
    return [['val', 'Þjónustusamningur' + (st ? ' · ' + st : '')]];
  }

  /* 29.12.2026 (Agnar: „þjónustubók þarf ekki að sjást venjulega í bili, mátt færa bara inn í þrípunktinn til hægri"):
     takkarnir sem stóðu hér undir nafninu og í Brunakerfi-línunni eru nú atriði í ⋯-valmyndinni. Brunakerfi og úðakerfi
     aðeins þegar félagið er líklega með þá þjónustu (sömu merki og bkMerki/udMerki); slökkvikerfi á ekkert merki á
     prófílnum og stendur því alltaf. */
  function bokKerfi(d) {
    if (!window.Thjonustubok || !Thjonustubok.opna || !window._currentCompanyId) return [];
    var ud = false; try { ud = !!udStada(d) || !!(d.vaent && d.vaent.ud); } catch (_) {}
    return [].concat(bkStada(d) || (d.vaent && d.vaent.bk) ? [['brunakerfi', 'Þjónustubók: brunakerfi']] : [],
      [['slokkvikerfi', 'Þjónustubók: slökkvikerfi']], ud ? [['udakerfi', 'Þjónustubók: úðakerfi']] : []);
  }

  function haus(d) {
    samningar(d);   // stöðurnar sóttar fyrir ⋯
    var skS = d.naest ? (d.utrunnin ? 'rd' : 'ok') : '';
    var skTxt = d.utrunnin ? d.utrunnin + ' útrunnin' : 'Í lagi';
    var skod = (d.naest || d.sidast)
      /* 30.11.2026 (Agnar, skjáskot með heitum skrifuðum yfir merkin: „skýra allar þjónustur"): græna merkið sagði
         aðeins „Í lagi" og ekkert um HVAÐA þjónustu það á við. Hvert merki ber nú heiti þjónustunnar efst, eins og
         brunakerfismerkið gerði, og stigleiðslan fékk sitt eigið merki (hún var hvergi í hausnum). */
      ? '<div class="p2-skod" data-s="' + skS + '"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#7fe0a8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/></svg><div><div class="t">SLÖKKVITÆKJAÞJÓNUSTA</div><b>' + esc(d.naest ? skTxt : 'Skoðun') + '</b><small>' + (d.sidast ? 'síðast ' + esc(d.sidast) : '') + (d.sidast && d.naest ? ', ' : '') + (d.naest ? 'næst skv. tækjaskrá ' + esc(d.naest) : '') + '</small></div></div>' : '';
    var stodur = skod + bkMerki(d) + udMerki(d) + (d.vaent && d.vaent.st ? saekiMerki('STIGLEIÐSLUÞJÓNUSTA') : stMerki(d)) + neMerki(d);
    var lh = '<button type="button" class="p2-til" data-p2="til" aria-label="Til baka">‹ Til baka</button>' +
      '<div class="p2-mono">' + esc(d.mono || (d.nafn || '?').slice(0, 2).toUpperCase()) + '</div>' +
      '<div class="p2-nm"><h1 class="p2-nafn">' + esc(d.nafn) + '</h1><div class="p2-ktlina">' +
      (d.kt ? '<span>kt. ' + esc(d.kt) + (d.stadurNr ? ' ' + esc(d.stadurNr) : '') + '</span>' : '') +
      d.tenglar.map(function (a) { return '<a class="p2-merki" href="' + esc(a.href) + '" target="_blank" rel="noopener" title="' + esc(a.title) + '">' + esc(a.t) + '</a>'; }).join('') +
      (d.gatt && d.gatt.href ? '<a class="p2-merki" href="' + esc(d.gatt.href) + '" target="_blank" rel="noopener" title="Opna gáttina á þessa eign">' + esc(d.gatt.t) + '</a>' : '') +
      (d.plata ? '<span class="p2-plata" data-st="' + esc(d.plata.st) + '">' + esc(d.plata.t) + '</span>' : '') + '</div></div>' +
      '<div class="p2-haus-adgerdir"><button type="button" class="p2-til" data-p2="breyta">Breyta</button><button type="button" class="p2-til" data-p2="meira" aria-label="Fleiri aðgerðir" aria-haspopup="menu">⋯</button></div>' +
      (stodur ? '<div class="p2-thjonustustada">' + stodur + '</div>' : '');
    return lh;
  }

  /* ── BRUNAKERFI (Agnar 19.11.2026: „vantar alveg upplýsingarnar um brunakerfin … hvenær skoðað, í hvaða mánuði,
     fjöldi eininga … mánuðinn grænan, gulan fyrir núverandi mánuð óskoðaðan og rauðan ef skoðun er komin fram yfir“).
     Heimildir, allar LESNAR: áskriftarkortið AppSettings.brunakerfi_customers[fid] (unit_count, inspect_month,
     last_inspected, in_progress_year, notes, revenue_ÁÁÁÁ), flísin í þjónustuflipa 274, og nýjasta röð
     brunakerfi_skyrslur (year, status draft/final). Ekkert skrifað. */
  var MAN_STUTT = ['Jan', 'Feb', 'Mar', 'Apr', 'Maí', 'Jún', 'Júl', 'Ágú', 'Sep', 'Okt', 'Nóv', 'Des'];
  var _bkSk = {};
  function bkSkyrsla(fid) {
    if (Object.prototype.hasOwnProperty.call(_bkSk, fid)) return _bkSk[fid];
    _bkSk[fid] = null;
    try {
      var sb = window.DB && DB.sb; if (!sb) return null;
      // 28.11.2026 (Agnar, Fiskislóð 41: hausinn sagði „2026 óskoðað" þótt skýrsla 26-0003 væri LOKIÐ 29/07/2026): lokin skýrsla ársins
      // gengur fyrir drögum — sama regla og 274 (repNow). Áður réð „nýjasta röð eftir ári" ein, svo drög 26-0006 földu loknu skýrsluna.
      // Skoðunardagur = data.meta.dags, einingar = bunadur[].iLagi + ekki (274:1143) — sömu tölur og Brunakerfis skoðun sýnir (74).
      sb.from('brunakerfi_skyrslur').select('year,status,uttekt_nr,updated_at,data').eq('fyrirtaeki_id', +fid).order('year', { ascending: false }).limit(8)
        .then(function (r) {
          var rows = (r && r.data) || [];
          if (!rows.length) { _bkSk[fid] = { ar: 0 }; return; }
          var bunSum = function (q) { var d2 = (q && q.data) || {}; return (Array.isArray(d2.bunadur) ? d2.bunadur : []).reduce(function (t, b) { return t + (+((b || {}).iLagi) || 0) + (+((b || {}).ekki) || 0); }, 0); };
          var Y = +rows[0].year, arsins = rows.filter(function (q) { return +q.year === Y; });
          var x = arsins.filter(function (q) { return q.status === 'final'; })[0] || arsins[0];
          var drog = arsins.filter(function (q) { return q !== x && q.status !== 'final'; })[0] || null;
          var dt = (x && x.data) || {}, meta = dt.meta || {};
          // 29.11.2026 (Agnar: „lesa einingarnar úr öllum 2026 … þær eiga ekkert að breytast"): einingafjöldinn kemur úr
          // BESTU skýrslu sem ber búnað — nýrra ár gengur fyrir eldra, final fyrir drögum — svo talan hverfur ekki þegar
          // tóm drög næsta ársfjórðungs/árs bætast efst. Sama hugsun og slökkvitæki sýna núverandi tæki, ekki per skýrslu.
          var einRow = rows.filter(function (q) { return bunSum(q) > 0; }).sort(function (a, b) { return (+b.year - +a.year) || ((b.status === 'final' ? 1 : 0) - (a.status === 'final' ? 1 : 0)); })[0] || x;
          var ein = bunSum(einRow);
          _bkSk[fid] = { ar: Y, status: x.status, nr: x.uttekt_nr || meta.nr || '', dags: /^\d{4}-\d{2}-\d{2}/.test(String(meta.dags || '')) ? String(meta.dags).slice(0, 10) : '',
            ein: ein, einAr: einRow ? +einRow.year : Y, madur: meta.madur || '', drog: !!drog, drogNr: drog ? (drog.uttekt_nr || ((drog.data || {}).meta || {}).nr || '') : '' };
        }, function () {});
    } catch (e) {}
    return null;
  }
  /* 30.11.2026 (Agnar, Center Hótel – Grandi: „skoðuð fyrr á árinu í gamla kerfinu … eins og það sé eftir að skoða" og sama dag:
     „passar að reyna tengja allt í sama grunninn, svo það sé ekki misræmi neinstaðar"). Boxið sagði „Engin skýrsla 2026 enn ·
     Velta 2026 0 kr" við hliðina á skýrslu og 579.424 kr reikningi í Skjölum, því það las aðeins brunakerfi_skyrslur og áskriftarkortið.
     SKÝRSLA ÁRSINS kemur nú úr sameiginlegu stöðusýninni v_thjonusta_stada (skyrsla_ar) — sömu heimild og Rekstrarfélög (175),
     gáttin og stigleiðslan lesa (R5/R6 í docs/GAGNALIKAN.md) — ekki úr eigin talningu hér. Aðeins LESIÐ.
     Velta: reikningsskjöl ársins MERKT brunakerfi (vidskiptategund) — ómerktur reikningur er aldrei talinn brunakerfisvelta. */
  var _bkEldra = {};
  function bkEldra(fid) {
    if (Object.prototype.hasOwnProperty.call(_bkEldra, fid)) return _bkEldra[fid];
    _bkEldra[fid] = null;
    try {
      var sb = window.DB && DB.sb; if (!sb) return null;
      var Y = new Date().getFullYear();
      Promise.all([
        sb.from('v_thjonusta_stada').select('skyrsla_ar,reikningur_ar,stada_ars,sidasta_skodun').eq('fyrirtaeki_id', +fid).eq('kerfi', 'brunavidvorunarkerfi').maybeSingle(),
        sb.from('customer_documents').select('amount,invoice_number,is_duplicate').eq('fyrirtaeki_id', +fid).eq('year', Y).eq('doc_type', 'reikningur').eq('vidskiptategund', 'brunakerfi')
      ]).then(function (rs) {
        var v = (rs[0] && rs[0].data) || null;
        var inv = ((rs[1] && rs[1].data) || []).filter(function (q) { return !q.is_duplicate; });
        _bkEldra[fid] = { ar: Y, skyrsla: !!(v && +v.skyrsla_ar === Y), sidast: v && /^\d{4}-\d{2}-\d{2}/.test(String(v.sidasta_skodun || '')) ? String(v.sidasta_skodun).slice(0, 10) : '',
          velta: inv.reduce(function (t, q) { return t + (+q.amount || 0); }, 0), reikn: inv.map(function (q) { return q.invoice_number || ''; }).filter(Boolean).join(' + ') };
      }, function () {});
    } catch (e) {}
    return null;
  }
  function tv(n) { return (n < 10 ? '0' : '') + n; }
  function dmy(dt) { return tv(dt.getDate()) + '/' + tv(dt.getMonth() + 1) + '/' + dt.getFullYear(); }
  /* Mánaðarstaða: g = búið í ár eða ekki komið að, y = líðandi mánuður og óskoðað, r = mánuðurinn liðinn og óskoðað */
  function manStada(M, buid) {
    if (!M) return '';
    var cm = new Date().getMonth() + 1;
    if (buid) return 'g';
    if (cm === M) return 'y';
    return cm > M ? 'r' : 'g';
  }
  function bkStada(d) {
    var c = d.bkc;
    if (!d.bk && !c) return null;
    var Y = new Date().getFullYear(), cm = new Date().getMonth() + 1;
    var kerfi = d.bk ? (d.bk.undir || '').split(' · ')[0] : '';
    if (!kerfi || /eining/.test(kerfi)) kerfi = 'Brunaviðvörunarkerfi';
    var sk = d.bkSk;
    var last = null;
    if (c && c.last_inspected) { var q = /^(\d{4})-(\d{2})-(\d{2})/.exec(c.last_inspected); if (q) last = new Date(+q[1], +q[2] - 1, +q[3]); }
    if (!last && d.bk) { var x = /(\d{2})\/(\d{2})\/(\d{4})/.exec(d.bk.undir || ''); if (x) last = new Date(+x[3], +x[2] - 1, +x[1]); }
    // 28.11.2026: lokin skýrsla ársins ber skoðunardaginn (meta.dags) — áskriftarkortið er oft tómt (Fiskislóð sýndi „Síðast —")
    // 30.11.2026 (Agnar: „tengja allt í sama grunninn, svo það sé ekki misræmi neinstaðar"; mælt: sýnin sagði 21 stað með skýrslu 2026,
    // áskriftarkortið 2 — Arnarhvoll stóð „Skoðað 2026" með „Síðast 30/09/25"): lokin skýrsla ber sinn skoðunardag og gengur fyrir
    // eldri degi af kortinu; annars ræður það NÝRRA af kortinu og sameiginlegu stöðusýninni (v_thjonusta_stada.sidasta_skodun).
    var el = d.bkEldra && d.bkEldra.ar === Y ? d.bkEldra : null;
    var nyrra = function (iso) { var z = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); if (!z) return; var dt = new Date(+z[1], +z[2] - 1, +z[3]); if (!last || dt > last) last = dt; };
    if (sk && sk.status === 'final' && sk.dags) nyrra(sk.dags); else if (el && el.sidast) nyrra(el.sidast);
    var M = (c && +c.inspect_month) || (last ? last.getMonth() + 1 : 0);
    // einingar: skýrslan gengur fyrir þegar hún er til (sama og 274 einSyn), svo áskriftarkortið, svo flísin í 274-flipanum.
    // 29.11.2026: sk.ein kemur nú úr bestu skýrslu ársins með búnað (bkSkyrsla) — ekki krafist að NÝJASTA röð sé final,
    // svo talan helst þegar drög bætast efst (Agnar: „þær eiga ekkert að breytast").
    var ein = (sk && +sk.ein) || (c && +c.unit_count) || (d.bk && +d.bk.ein) || 0;
    var eldraSk = !!(el && el.skyrsla && !(sk && sk.ar === Y));   // skýrsla ársins er til sem skjal úr eldra kerfi, engin app-skýrsla
    var buid = !!(last && last.getFullYear() === Y) || !!(sk && sk.ar === Y && sk.status === 'final') || eldraSk;
    var st = manStada(M, buid);
    if (!st) st = (last && (new Date() - new Date(last.getFullYear() + 1, last.getMonth(), last.getDate())) > 0) ? 'r' : 'g';
    var gjalddagi = M ? new Date(Y, M, 0) : (last ? new Date(last.getFullYear() + 1, last.getMonth(), last.getDate()) : null);
    var idag = new Date(); idag.setHours(0, 0, 0, 0);
    var dagar = (st === 'r' && gjalddagi) ? Math.max(1, Math.round((idag - gjalddagi) / 864e5)) : 0;
    var naestAr = (buid || (M && M < cm)) ? Y + 1 : Y;
    if (st === 'r' || st === 'y') naestAr = Y;
    var skAr = (!last && sk && sk.ar && sk.status === 'final') ? String(sk.ar) : '';
    return { kerfi: kerfi, ein: ein, M: M, last: last ? dmy(last) : '', lastS: last ? tv(last.getDate()) + '/' + tv(last.getMonth() + 1) + '/' + String(last.getFullYear()).slice(2) : skAr, buid: buid, st: st, dagar: dagar,
      naest: M ? MAN_STUTT[M - 1] + ' ' + naestAr : '', ivinnslu: !buid && !!(c && (window.Ar && Ar.iVinnslu ? Ar.iVinnslu(c.in_progress_year, Math.max(last ? last.getFullYear() : 0, sk && sk.status === 'final' ? +sk.ar || 0 : 0, d.bkEldra && d.bkEldra.skyrsla ? +d.bkEldra.ar || 0 : 0)) : +c.in_progress_year === Y)),
      notes: (c && c.notes) || '', velta: (c ? +c['revenue_' + Y] || 0 : 0) || (el ? el.velta : 0), veltaF: c ? +c['revenue_' + (Y - 1)] || 0 : 0, sk: sk, Y: Y,
      eldraSk: eldraSk, eldraReikn: el ? el.reikn : '' };
  }
  function bkMerki(d) {
    var b = bkStada(d); if (!b) return d.vaent && d.vaent.bk ? saekiMerki('BRUNAKERFISÞJÓNUSTA') : '';
    var t = b.st === 'r' ? b.Y + ' óskoðað' : b.st === 'y' ? 'Á dagskrá núna' : b.buid ? 'Skoðað ' + b.Y : 'Í lagi';
    // 28.11.2026 (Agnar: „setja inn einingar og skoðun gerð"): einingar og skýrslunúmer standa með síðustu skoðun í kassanum
    var sm = [b.last ? 'síðast ' + b.last : '', b.ein ? b.ein + ' einingar' : '', (b.sk && b.sk.status === 'final' && b.sk.nr) ? 'skýrsla ' + b.sk.nr : ''].filter(Boolean);
    return '<div class="p2-merkid' + (b.st === 'r' ? ' rd' : b.st === 'y' ? ' am' : '') + '"><div><div class="t">BRUNAKERFISÞJÓNUSTA</div><b>' + esc(t) + '</b>' + (sm.length ? '<small>' + sm.map(esc).join(' · ') + '</small>' : '') + '</div></div>';
  }
  /* ── VATNSÚÐAKERFI (Agnar 28.11.2026: „bæta við ljósbláum kassa fyrir vatnsúðakerfi … hafa í samræmi: í þjónustu, hvað, hvenær,
     einingar og tæki"). Heimildir, lesnar: 450-ræman (Vatnsúðakerfi · Hver = Okkar, úr stadur_kerfi) og vinnuformið 539
     (tíðni, síðasta/næsta skoðun, einingar, úr stadur_kerfi.smaatridi.vinnuform). Ekkert skrifað hér. */
  function udStada(d) {
    var fid = window._currentCompanyId;
    var v = null; try { v = (window.UdaVinnuform && UdaVinnuform.stada && fid) ? UdaVinnuform.stada(fid) : null; } catch (_) { v = null; }
    var k = (d.kerfi || []).filter(function (x) { return /vatnsúðakerfi/i.test(x.heiti || '') && /okkar/i.test(x.hver || ''); })[0];
    // 539 hefur lesið stadur_kerfi sjálft: segi það „ekki hjá okkur" ræður það — 450-ræman (k) getur verið allt að 60 s gömul
    // (hringprófun 28.11: kassinn stóð „Í þjónustu" eftir afskráningu þar til ræman endurnýjaðist).
    if (v && v.okkar === false) return null;
    if (!(v && v.okkar) && !k) return null;
    var tidni = (v && +v.tidni) || 4, ein = (v && +v.ein) || 0, n = (v && +v.n) || 0, sidast = (v && v.sidast) || '', naest = (v && v.naest) || '', st = (v && v.st) || 'g';
    // 29.11.2026 (Agnar: „bílabúð benna var með úðakerfisskoðun … það þarf líka að komast inn í herobox"): vinnuformið er
    // oft tómt þótt skoðun hafi verið rukkuð. Hafi ENGIN skoðun verið skráð í formið les boxið síðustu skoðun og fjölda
    // ársins úr reikningum (sölum með vatnsúðakerfi í d.hreyf) svo talan birtist sjálfkrafa. Handvirk skráning gengur fyrir.
    if (!sidast && !n && d && Array.isArray(d.hreyf)) {
      var Yu = new Date().getFullYear();
      var ud = d.hreyf.filter(function (r) { return !r.kredit && /úðaslökkvikerfi|vatnsúðakerfi/i.test(r.teg || ''); })
        .map(function (r) { var mm = /(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})/.exec(r.dags || ''); var yy = /(\d{4})\s*$/.exec(r.dags || ''); return { dt: mm ? new Date(+mm[3], +mm[2] - 1, +mm[1]) : null, ar: mm ? +mm[3] : (yy ? +yy[1] : 0) }; })
        .filter(function (r) { return r.ar; });
      if (ud.length) {
        ud.sort(function (a, b) { return (b.dt && a.dt) ? (b.dt - a.dt) : (b.ar - a.ar); });
        n = ud.filter(function (r) { return r.ar === Yu; }).length;
        sidast = ud[0].dt ? (tv(ud[0].dt.getDate()) + '/' + tv(ud[0].dt.getMonth() + 1) + '/' + String(ud[0].dt.getFullYear()).slice(2)) : String(ud[0].ar);
      }
    }
    return { okkar: true, tidni: tidni, sidast: sidast, naest: naest, ein: ein, n: n, st: st, ath: (k && k.stada) || '' };
  }
  function udMerki(d) {
    var u = udStada(d); if (!u) return d.vaent && d.vaent.ud ? saekiMerki('VATNSÚÐAKERFISÞJÓNUSTA') : '';
    var Y = new Date().getFullYear();
    var t = u.st === 'r' ? 'Komið fram yfir' : u.st === 'y' ? 'Á dagskrá núna' : u.n ? 'Skoðað ' + u.n + '/' + u.tidni + ' · ' + Y : 'Í þjónustu';
    var sm = [u.sidast ? 'síðast ' + u.sidast : 'engin skoðun skráð', u.tidni + '× á ári', u.ein ? u.ein + ' einingar' : ''].filter(Boolean);
    return '<div class="p2-merkid ud' + (u.st === 'r' ? ' rd' : u.st === 'y' ? ' am' : '') + '"><div><div class="t">VATNSÚÐAKERFISÞJÓNUSTA</div><b>' + esc(t) + '</b><small>' + sm.map(esc).join(' · ') + '</small></div></div>';
  }
  /* 30.11.2026 (Agnar: „skýra allar þjónustur"): stigleiðslan var hvergi sýnileg í hausnum þótt eignin væri í
     þjónustunni. Sama heimild og flipinn notar — StiglVinnuform.stada (543 les v_thjonusta_stada); ekkert skrifað. */
  function stMerki(d) {
    var s = null; try { s = (window.StiglVinnuform && StiglVinnuform.stada && window._currentCompanyId) ? StiglVinnuform.stada(window._currentCompanyId) : null; } catch (_) { s = null; }
    if (!s || !s.okkar) return '';
    var sm = [s.man ? 'yfirferð ' + s.man : '', s.sidast ? 'síðast ' + s.sidast : 'engin yfirferð skráð'].filter(Boolean);
    return '<div class="p2-merkid st"><div><div class="t">STIGLEIÐSLUÞJÓNUSTA</div><b>' + esc(s.sidast ? 'Yfirfarið' : 'Í þjónustu') + '</b><small>' + sm.map(esc).join(' · ') + '</small></div></div>';
  }
  function neStada() {   // 27.12.2026: neyðarlýsing (591 les v_thjonusta_stada)
    try { var s = window.NeydarVinnuform && window._currentCompanyId ? NeydarVinnuform.stada(window._currentCompanyId) : null; return s && s.okkar ? s : null; } catch (_) { return null; }
  }
  function neMerki(d) {
    var s = neStada(); if (!s) return d.vaent && d.vaent.ne ? saekiMerki('NEYÐARLÝSINGARÞJÓNUSTA') : '';
    return '<div class="p2-merkid ne"><div><div class="t">NEYÐARLÝSINGARÞJÓNUSTA</div><b>' + (s.sidast ? 'Skoðað' : 'Í þjónustu') + '</b><small>' + esc([s.ljos ? s.ljos + ' ljós' : '', s.sidast ? 'síðast ' + s.sidast : 'engin skoðun skráð'].filter(Boolean).join(' · ')) + '</small></div></div>';
  }
  function manPilla(M, st, titill) {
    if (!M) return '';
    return '<span class="man st-' + (st || 'g') + '" title="' + esc(titill + ': ' + MAN_STUTT[M - 1] + (st === 'r' ? ' — komið fram yfir' : st === 'y' ? ' — líðandi mánuður, óskoðað' : '')) + '">' + MAN_STUTT[M - 1] + '</span>';
  }
  /* 12 hólfa mánaðarborði: skoðunarmánuður litaður eftir stöðu, líðandi mánuður með ramma */
  function manBordi(M, st) {
    var cm = new Date().getMonth() + 1, h = '';
    for (var i = 1; i <= 12; i++) h += '<i class="' + (i === M ? 'on st-' + st : '') + (i === cm ? ' nu' : '') + '" title="' + MAN_STUTT[i - 1] + '"></i>';
    return '<div class="mbord" role="img" aria-label="Skoðunarmánuður ' + (M ? MAN_STUTT[M - 1] : 'óþekktur') + ', líðandi mánuður ' + MAN_STUTT[cm - 1] + '">' + h + '</div>';
  }
  function fx(t) { return '<span class="fx">' + esc(t) + '</span>'; }
  function kr(n) { return tugir(n) + ' kr'; }

  function kpi(d) {
    var k = [];
    /* Agnar 19.11.2026: brunaslöngur og reykskynjarar teljast með í tækjatölunni, eins og í tækjalistanum; slökkvitæki fyrst, svo slöngur, svo skynjarar */
    var _hop = function (g) { return /slang|slöng|kefli/i.test(g) ? 1 : /reykskynj/i.test(g) ? 2 : 0; };
    var teg = Object.keys(d.gerdir).sort(function (a, b) { return (_hop(a) - _hop(b)) || (d.gerdir[b] - d.gerdir[a]); });
    var nT = teg.reduce(function (s, g) { return s + d.gerdir[g]; }, 0);
    var LIT = ['#0ea5e9', '#b91c1c', '#6b0b0b', '#2563eb', '#16783f', '#845400'];
    /* litur eftir TEGUND, eins og í tækjalistanum: léttvatn blátt, CO₂ rautt, duft gult, froða grænt; dekkri tónn fyrir næstu stærð */
    var _tegN = {};
    function litur(g, i) {
      var k = /slang|slöng|kefli/i.test(g) ? 's' : /reykskynj/i.test(g) ? 'r' : /létt|vatn/i.test(g) ? 'v' : /co/i.test(g) ? 'c' : /duft|abc/i.test(g) ? 'd' : /froð|foam/i.test(g) ? 'f' : /feit|f-?flokk|wet/i.test(g) ? 'w' : '';
      var T = { s: ['#14b8a6', '#0f766e'], r: ['#8a93a3', '#4a5363'], v: ['#0ea5e9', '#0369a1'], c: ['#dc2626', '#7f1d1d'], d: ['#e0a020', '#9a6a14'], f: ['#16a34a', '#14532d'], w: ['#7c3aed', '#4c1d95'] };
      if (!k) return LIT[i % LIT.length];
      if (_tegN[g] == null) { _tegN[g] = Object.keys(_tegN).filter(function (x) { return _tegN[x].k === k; }).length; _tegN[g] = { k: k, n: _tegN[g] }; }
      return T[k][Math.min(_tegN[g].n, 1)];
    }
    /* Agnar 19.11.2026: „breikka þann glugga og setja slöngur og reyksk inn í hann“ — einn kassi; staðan á því
       sem er ekki skráð (kefli óvituð, reykskynjarar á teikningu) stendur neðst í honum í stað sérkassa. */
    var slong = 0, reyk = 0;
    Object.keys(d.gerdir).forEach(function (g) { if (/slang|slöng|kefli/i.test(g)) slong += d.gerdir[g]; else if (/reykskynj/i.test(g)) reyk += d.gerdir[g]; });
    var kefli = d.thj.filter(function (x) { return /slöngukefli/i.test(x.heiti); })[0];
    var reykK = d.thj.filter(function (x) { return /^reykskynjarar/i.test(x.heiti); })[0];
    var aths = [];
    if (!slong && kefli) aths.push('Brunaslöngur: ' + (kefli.hver + ' — ' + kefli.stada).toLowerCase());
    if (!reyk && d.reykTeikn) aths.push(d.reykTeikn + ' reykskynjarar á teikningu, 0 skráðir');
    else if (!reyk && reykK) aths.push('Reykskynjarar: ' + (reykK.hver + ' — ' + reykK.stada).toLowerCase());
    var va = d.vaent || {};
    if (va.thj && !slong) aths.push('Brunaslöngur: sæki stöðu…');
    if (va.thj && !reyk && !d.reykTeikn) aths.push('Reykskynjarar: sæki stöðu…');
    /* Agnar 19.11.2026 (mynd: ör frá „Síðasta úttekt“ inn í tækjaplötuna): „brunakerfið fær aðeins of mikla athygli miðað
       við slökkvitæki … láta slökkvitæki vera svipað uppbyggt og brunakerfið“. Slökkvitækjaplatan ber nú sömu lög og
       brunakerfisplatan: staða, mánaðarborði, þrjár flísar, tækjasúla og síðasta úttekt. Sérplata úttektar fellur út. */
    var Ms = MAN[(d.skodMan || '').toLowerCase()] || 0, Ys = new Date().getFullYear();
    var buidS = /(\d{4})$/.test(d.sidast || '') && +/(\d{4})$/.exec(d.sidast)[1] === Ys;
    var stS = manStada(Ms, buidS) || (d.utrunnin ? 'r' : 'g');
    var dagS = 0; if (stS === 'r' && Ms) { var idS = new Date(); idS.setHours(0, 0, 0, 0); dagS = Math.max(1, Math.round((idS - new Date(Ys, Ms, 0)) / 864e5)); }
    var su = d.hreyf.filter(function (r) { return /úttekt|slökkvitæk/i.test(r.teg) && r.upph && !r.kredit; })[0] || d.hreyf.filter(function (r) { return r.upph && !r.kredit; })[0];
    if (nT) {
      var storS = stS === 'r' ? (dagS ? '<div><span class="big">+' + dagS + '</span> <span class="bigl">dagar yfir</span></div>' : '<div><span class="big">' + d.utrunnin + '</span> <span class="bigl">útrunnin</span></div>')
        : stS === 'y' ? '<div><span class="big ord">Á dagskrá</span></div>'
        : buidS ? '<div><span class="big ord">Skoðað ' + Ys + '</span></div>'
        : '<div><span class="big ord">Í lagi</span></div>';
      k.push('<div class="p2-kp p2-kp-taeki"><div class="cap ' + (stS === 'r' ? 'r' : stS === 'y' ? 'y' : 'g') + '"></div><div class="in"><div class="khd"><span class="lb">Slökkvitæki</span>' + manPilla(Ms, stS, 'Skoðunarmánuður slökkvitækja') + '</div>' +
        storS + manBordi(Ms, stS) +
        '<div class="flis3"><span><small>Tæki</small><b class="p2-n">' + nT + '</b></span><span><small>Síðast</small><b class="p2-n">' + esc(d.sidast || '—') + '</b></span><span><small>Tækjaskrá</small><b class="p2-n">' + esc(d.naest || '—') + '</b></span></div>' +
        '<div class="bar2" role="img" aria-label="' + esc(teg.map(function (g) { return g + ' ' + d.gerdir[g]; }).join(', ')) + '">' + teg.map(function (g, i) { return '<i style="flex:' + d.gerdir[g] + ' 1 0;background:' + litur(g, i) + '"></i>'; }).join('') + '</div>' +
        '<div class="leg2">' + teg.slice(0, 8).map(function (g, i) { return '<span><i class="dot" style="background:' + litur(g, i) + '"></i>' + esc(g) + ' <b class="p2-n">' + d.gerdir[g] + '</b></span>'; }).join('') + '</div>' +
        (teg.length > 8 ? '<span class="ft">+' + (teg.length - 8) + ' gerðir í viðbót</span>' : '') +
        (su ? '<span class="sm"><span class="fx">Síðasta úttekt <b class="p2-n">' + tugir(su.upph) + ' kr</b></span>' + [su.nr, su.dags].filter(Boolean).map(fx).join('') + (su.greitt ? '<span class="p2-pl">Greitt</span>' : '') + '</span>' : va.hreyf ? '<span class="sm">' + fx('Síðasta úttekt: sæki…') + '</span>' : '') +
        (d.utrunnin && stS !== 'r' ? '<span class="sm"><span class="p2-pl rd">' + d.utrunnin + ' útrunnin</span></span>' : '') +
        (aths.length ? '<div class="aths">' + aths.map(function (a) { return '<span>' + esc(a) + '</span>'; }).join('') + '</div>' : '') + '</div></div>');
    }
    var b = bkStada(d);
    if (b) {
      var stor = b.st === 'r' ? '<div><span class="big">+' + b.dagar + '</span> <span class="bigl">dagar yfir</span></div>'
        : b.st === 'y' ? '<div><span class="big ord">Á dagskrá</span></div>'
        : b.buid ? '<div><span class="big ord">Skoðað ' + b.Y + '</span></div>'
        : '<div><span class="big ord">Í lagi</span></div>';
      var skTxt = b.eldraSk ? 'Skýrsla ' + b.Y + ': í skjölum · eldra kerfi' + (b.eldraReikn ? ' · ' + b.eldraReikn : '') : b.sk && b.sk.ar ? 'Skýrsla ' + b.sk.ar + ': ' + (b.sk.status === 'final' ? 'lokið' : 'drög') + (b.sk.nr ? ' · nr ' + b.sk.nr : '') +
        (b.sk.drog ? ' · drög ' + (b.sk.drogNr || '') + ' í vinnslu' : '') : 'Engin skýrsla ' + b.Y + ' enn';   // 28.11.2026: lokið OG drög sama ár sjást bæði
      k.push('<div class="p2-kp p2-kp-bk"><div class="cap ' + (b.st === 'r' ? 'r' : b.st === 'y' ? 'y' : 'g') + '"></div><div class="in"><div class="khd"><span class="lb">Brunakerfi</span>' + manPilla(b.M, b.st, 'Skoðunarmánuður brunakerfis') + '</div>' +
        stor + manBordi(b.M, b.st) +
        '<div class="flis3"><span><small>Einingar</small><b class="p2-n">' + (b.ein || '—') + '</b></span><span><small>Síðast</small><b class="p2-n" title="' + esc(b.last) + '">' + esc(b.lastS || '—') + '</b></span><span><small>Næst</small><b class="p2-n">' + esc(b.naest || '—') + '</b></span></div>' +
        '<span class="sm">' + fx(b.kerfi) + fx(skTxt) + (b.ivinnslu ? '<span class="p2-pl am">Í vinnslu ' + b.Y + '</span>' : '') + '</span>' +
        (b.velta || b.veltaF ? '<span class="sm"><span class="fx">Velta ' + b.Y + ' <b class="p2-n">' + tugir(b.velta) + ' kr</b></span>' + (b.veltaF ? fx((b.Y - 1) + ': ' + tugir(b.veltaF) + ' kr') : '') + '</span>' : '') +
        (b.notes ? '<span class="nota" title="' + esc(b.notes) + '">„' + esc(b.notes.length > 70 ? b.notes.slice(0, 68) + '…' : b.notes) + '“</span>' : '') +
        '</div></div>');
    }
    else if (va.bk) k.push(saekiKassi('p2-kp-bk', 'Brunakerfi', ['Brunaviðvörunarkerfi', 'Sæki skýrslu og veltu ársins…'], 'man'));
    /* 28.11.2026: þriðja hetjuspjaldið — vatnsúðakerfi í þjónustu hjá okkur, sömu flísar (einingar · síðast · næst) og hin tvö */
    var u = udStada(d);
    if (u) {
      var Yu = new Date().getFullYear(), udr0 = 0;
      /* sama kredit-regla og veltulykkjan í Viðskipti-spjaldinu (prófið profill-kreditfaerd-ekki-velta dregur HANA út eftir sniði — þessi lína má ekki vera eins) */
      d.hreyf.forEach(function (r) { if (!r.kredit) { var y = /(\d{4})\s*$/.exec(r.dags); if (y && +y[1] === Yu && /úðaslökkvikerfi|vatnsúðakerfi/i.test(r.teg)) udr0 += Math.max(0, (r.upph || 0) - (r.hluti || 0)); } });
      var storU = u.st === 'r' ? '<div><span class="big ord gul">Komið fram yfir</span></div>' : u.st === 'y' ? '<div><span class="big ord">Á dagskrá</span></div>'
        : u.n ? '<div><span class="big">' + u.n + '</span> <span class="bigl">af ' + u.tidni + ' skoðunum ' + Yu + '</span></div>' : '<div><span class="big ord">Í þjónustu</span></div>';
      k.push('<div class="p2-kp p2-kp-ud"><div class="cap ' + (u.st === 'r' ? 'r' : u.st === 'y' ? 'y' : 'b') + '"></div><div class="in"><div class="khd"><span class="lb">Vatnsúðakerfi</span></div>' +
        storU +
        '<div class="flis3"><span><small>Einingar</small><b class="p2-n">' + (u.ein || '—') + '</b></span><span><small>Síðast</small><b class="p2-n">' + esc(u.sidast || '—') + '</b></span><span><small>Næst</small><b class="p2-n">' + esc(u.naest || '—') + '</b></span></div>' +
        '<span class="sm">' + fx('Úðaslökkvikerfi') + fx(u.tidni + '× á ári') + (u.ath ? fx(u.ath) : '') + '</span>' +
        (udr0 ? '<span class="sm"><span class="fx">Velta ' + Yu + ' <b class="p2-n">' + tugir(udr0) + ' kr</b></span></span>' : '') +
        '<span class="ft">Vinnuformið er í flipanum Vatnsúðakerfi</span></div></div>');
    }
    else if (va.ud) k.push(saekiKassi('p2-kp-ud', 'Vatnsúðakerfi', ['Úðaslökkvikerfi', 'Sæki vinnuformið…'], 'fl'));
    /* Agnar 19.11.2026: „afhverju 2025, en ekki 2026“ → líðandi ár; fyrra ár stendur undir til samanburðar */
    var ar = new Date().getFullYear(), slt = 0, bkr = 0, fyrra = 0;
    /* 23.11.2026: kreditfærður reikningur (.kredit, yfirstrikaður í 403/199) er EKKI velta — spjald sýndi 78.680 kr þegar R-001340 var kreditfærður og R-001341 kominn í staðinn (rétt: 39.340). Sama regla og „alls“ í 403 og Ársskoðun. */
    d.hreyf.forEach(function (r) { if (r.kredit) return; var u = Math.max(0, (r.upph || 0) - (r.hluti || 0)); var y = /(\d{4})\s*$/.exec(r.dags); if (!y) return; if (+y[1] === ar - 1) { fyrra += u; return; } if (+y[1] !== ar) return; if (/brunakerfi/i.test(r.teg)) bkr += u; else slt += u; });
    /* 28.11.2026: Úðaslökkvikerfi (vatnsudakerfi) er eigin súla — dregin út úr slökkvitækjasúlunni með sömu kredit-reglu. Sérlykkja Á EFTIR
       veltulykkjunni, því prófið profill-kreditfaerd-ekki-velta dregur þá fyrstu út eftir sniði og keyrir hana með slt/bkr/fyrra einum. */
    var udr = 0;
    d.hreyf.forEach(function (r) { if (!r.kredit) { var u2 = Math.max(0, (r.upph || 0) - (r.hluti || 0)); var y2 = /(\d{4})\s*$/.exec(r.dags); if (y2 && +y2[1] === ar && /úðaslökkvikerfi|vatnsúðakerfi/i.test(r.teg)) udr += u2; } });
    slt = Math.max(0, slt - udr);
    var alls = slt + bkr + udr;
    if (alls || fyrra) k.push('<div class="p2-kp"><div class="cap s"></div><div class="in"><span class="lb">Viðskipti ' + ar + '</span><div><span class="big">' + tugir(alls) + '</span> <span class="bigl">kr</span></div>' +
      ((slt && bkr) || udr ? '<div class="bar" role="img" aria-label="Slökkvitæki, brunakerfi og vatnsúðakerfi"><i style="width:' + (100 * slt / alls).toFixed(1) + '%;background:#16783f"></i><i style="width:' + (100 * bkr / alls).toFixed(1) + '%;background:#a01818"></i><i style="width:' + (100 * udr / alls).toFixed(1) + '%;background:#2d8ac6"></i></div><span class="sm">' + fx('Slt ' + tugir(slt)) + fx('Bk ' + tugir(bkr)) + (udr ? fx('Úði ' + tugir(udr)) : '') + '</span>' : '') +
      (fyrra ? '<span class="sm"><span class="fx">' + (ar - 1) + ' <b class="p2-n">' + tugir(fyrra) + ' kr</b></span>' + (alls ? fx((alls >= fyrra ? '▲ ' : '▼ ') + Math.round(100 * alls / fyrra) + '% af ' + (ar - 1)) : '') + '</span>' : '') +
      (d.hreyfAlls ? '<span class="ft">alls ' + esc(d.hreyfAlls) + '</span>' : '') + '</div></div>');
    else if (va.hreyf) k.push(saekiKassi('', 'Viðskipti ' + ar, (va.fleiri ? ['Slt …', 'Bk …'] : []).concat([(ar - 1) + ' …', 'alls …']), ''));
    if (d.skjol && d.skjol.alls) { var S = d.skjol;
      k.push('<div class="p2-kp"><div class="cap ' + (S.vantar ? 'y' : 'g') + '"></div><div class="in"><span class="lb">Skjöl</span><div><span class="big">' + S.komin + '</span> <span class="bigl">af ' + S.alls + '</span></div>' +
        '<div class="bar" role="img" aria-label="Komin, í vinnslu, vantar"><i style="width:' + (100 * S.komin / S.alls).toFixed(1) + '%;background:#16783f"></i><i style="width:' + (100 * S.vinnsla / S.alls).toFixed(1) + '%;background:#c48a1f"></i><i style="width:' + (100 * S.vantar / S.alls).toFixed(1) + '%;background:#a01818"></i></div>' +
        '<span class="ft">' + fx(S.vantar + ' vantar') + (S.vinnsla ? fx(S.vinnsla + ' í vinnslu') : '') + '</span></div></div>'); }
    else if (va.skjol) k.push(saekiKassi('', 'Skjöl', ['Sæki skjöl…'], ''));
    if (d.sam) { var o = d.sam.opin.a || ''; var ok = !o || /ekkert|^0\b/i.test(o);
      k.push('<div class="p2-kp ' + (ok ? 'ramm-g' : 'ramm-a') + '"><div class="cap ' + (ok ? 'g' : 'y') + '"></div><div class="in"><span class="lb">Samskipti</span><div><span class="big ord' + (ok ? '' : ' gul') + '">' + (ok ? 'Í lagi' : 'Svar bíður') + '</span></div>' +
        '<span class="sm">' + fx(o || 'ekkert ósvarað') + (d.sam.opin.b ? fx(d.sam.opin.b) : '') + '</span>' + (d.sam.tala ? '<span class="ft">' + fx(d.sam.tala + ' færslur / 12 mán.') + '</span>' : '') + '</div></div>'); }
    else if (va.sam) k.push(saekiKassi('', 'Samskipti', ['Sæki póst og beiðnir…', 'færslur / 12 mán.'], ''));
    /* ── KERFI Á STAÐNUM (Agnar 19.11.2026: „vantar inn brunakerfin ofl“) — öll kerfi úr „Kerfi og þjónusta" (450)
       sem rönd undir kössunum: samantekt (okkar / hjá öðrum / vantar / óvitað), súla og ein flís á hvert kerfi
       með stöðu. Lesið úr title-texta plötunnar; ekkert skrifað. */
    if (false && d.kerfi && d.kerfi.length) {   /* Agnar 19.11.2026 strikaði yfir röndina — ekki teiknuð */
      var hop = function (x) { var h = (x.hver + ' ' + x.stada).toLowerCase(); return /okkar/.test(h) ? 'ok' : /vantar/.test(h) ? 'va' : /öðrum/.test(h) ? 'an' : 'ov'; };
      var HOP = { ok: ['Okkar', '#22c06a'], an: ['Hjá öðrum', '#5b8def'], va: ['Vantar', '#f0584c'], ov: ['Óvitað', '#f2c35a'] };
      var tal = { ok: 0, an: 0, va: 0, ov: 0 }; d.kerfi.forEach(function (x) { tal[hop(x)]++; });
      var rodun = ['ok', 'va', 'an', 'ov'];
      var nK = d.kerfi.length;
      k.push('<div class="p2-kp p2-kp-kerfi"><div class="cap s"></div><div class="in">' +
        '<div class="kh"><span class="lb">Kerfi á staðnum</span>' + (d.kerfiFl ? '<span class="kfl">' + esc(d.kerfiFl) + '</span>' : '') +
        '<span class="ksum">' + rodun.filter(function (h) { return tal[h]; }).map(function (h) { return '<span><i class="dot" style="background:' + HOP[h][1] + '"></i>' + HOP[h][0] + ' <b class="p2-n">' + tal[h] + '</b></span>'; }).join('') + '</span></div>' +
        '<div class="bar2" role="img" aria-label="' + rodun.map(function (h) { return HOP[h][0] + ' ' + tal[h]; }).join(', ') + '">' + rodun.filter(function (h) { return tal[h]; }).map(function (h) { return '<i style="flex:' + tal[h] + ' 1 0;background:' + HOP[h][1] + '"></i>'; }).join('') + '</div>' +
        '<div class="kflis">' + d.kerfi.slice().sort(function (a, b) { return rodun.indexOf(hop(a)) - rodun.indexOf(hop(b)); }).map(function (x) {
          var h = hop(x);
          return '<span class="kf kf-' + h + '" title="' + esc(x.heiti + ' · ' + x.krafa + ' · ' + x.hver + (x.stada ? ' — ' + x.stada : '')) + '"><i style="background:' + HOP[h][1] + '"></i><b>' + esc(x.heiti) + '</b><small>' + esc((x.hver + (x.stada ? ' · ' + x.stada : '')).replace(/^Skylt · /, '')) + (/skylt/i.test(x.krafa) ? ' · skylt' : '') + '</small></span>';
        }).join('') + '</div>' +
        '</div></div>');
    }
    return k;
  }

  function gluggi(d) {
    var h = d.hus || {};
    var bs = d.bs || {};
    var dalkur1 = '<div class="p2-sec">Staður og samband</div>' +
      kv('Heimilisfang', d.heimilisfang ? (d.heimilisfangHref ? '<a href="' + esc(d.heimilisfangHref) + '" target="_blank" rel="noopener" title="Opna heimilisfangið í korti">' + esc(d.heimilisfang) + '</a>' : esc(d.heimilisfang)) +
        /* 02.12.2026: ✓/⚠ staðfang í HMS — fyllt af 533 (HeimilisfangVal.skanna) */ '<span class="hfv-pmerki" data-adr="' + esc(d.heimilisfang) + '"></span>' : '') + kv('Sími', esc(d.simi), ' n p2-heilt') +
      kv('Netfang', esc((d.netfang || '').split(/\s*,\s*/)[0]) + (d.fleiri ? ' <button type="button" class="p2-meira" data-p2="fleiri">' + esc(d.fleiri) + '</button>' : '')) +
      kv('Tengiliður', esc(d.tengilidur || (d.sam && d.sam.tengi.nafn) || '')) +
      (d.rf ? kv('Rekstrarfélag', '<a href="#rekstrarfelog" data-p2="rf">' + esc(d.rf) + '</a>') : '') +
      kv('Afsláttur', (d.afslattur && d.afslattur !== '—') ? esc(d.afslattur) : '', ' n');
    var hus = kv('Hæðir', h['hæðir'] ? esc(h['hæðir']) : esc(bs['hæðir'] || ''), h['hæðir'] ? ' n' : '') + kv('Íbúðir', h['íb.'] ? esc(h['íb.']) : '', ' n') +
      kv('Herbergi', h['herb.'] ? esc(h['herb.']) : '', ' n') + kv('Stigagangar', h['stigag.'] ? esc(h['stigag.']) : esc(bs['stigagangar'] || ''), ' n') +
      kv('Flatarmál', h['m²'] ? esc(tugir(h['m²'])) + ' m²' : esc(bs['brúttó'] || ''), ' n') + kv('Byggt', h['byggt'] ? esc(h['byggt']) : esc((bs['byggingarár'] || '').replace(/\s*\(.*\)\s*$/, '')), ' n') +
      kv('Notkun', esc(d.fl));
    var dalkur2 = '<div class="p2-sec">Húsið</div>' + (hus || '<div class="p2-kv"><span class="v" style="font-weight:500;color:#4a5363">Óskráð — sjá Breyta</span></div>');
    var stad = kv('Næst skv. tækjaskrá', d.naest ? '<span style="color:' + (d.utrunnin ? '#a01818' : '#845400') + '">' + esc(d.naest) + '</span>' + (d.utrunnin ? ' · ' + d.utrunnin + ' útrunnin' : '') : '', ' n') +
      kv('Síðasta', esc(d.sidast) + (d.skodMan ? ' · ' + esc(d.skodMan.toLowerCase()) : ''), ' n') +
      kv('Teikningar', d.teiknN ? d.teiknN + (d.teiknN === 1 ? ' hæð' : ' hæðir') : '') +
      kv('Búnaðargr.', esc(d.bgm)) +
      kv('Brunakerfi', d.bk ? esc((d.bk.undir || '').split(' · ')[0]) : '') +
      kv('Séruppdr.', d.seruppN ? tugir(d.seruppN) + ' blöð' : '', ' n') +
      kv('Aðkoma', esc(d.adkoma) + (d.adkomaAth ? (d.adkoma ? ' · ' : '') + esc(d.adkomaAth) : '')) +
      kv('Kóði', esc(d.kodi), ' n');
    /* 10.12.2026 (Agnar, Verkefnalisti, skjáskot með ör: „færa google maps upp“): hlekkurinn neðan úr STAÐUR-línunni fór í hausinn hér. */
    var dalkur3 = '<div class="p2-sec">Á staðnum' + (d.heimilisfangHref ? '<a class="p2-gmaps" href="' + esc(d.heimilisfangHref) + '" target="_blank" rel="noopener" title="Opna heimilisfangið í Google Maps">Google Maps</a>' : '') + '</div>' + stad;
    var chips = (d.teiknN ? '<span>' + d.teiknN + ' HÆÐIR</span>' : '') + (d.bgm ? '<span>' + esc(d.bgm.split(' · ').slice(1).join(' · ').toUpperCase()) + '</span>' : '');
    /* 28.11.2026 (Agnar, skjáskot með örvum): Búnaðargreining fór upp í þjónusturöndina (534); Já-kort fór upp í vinstra hornið á myndinni
       (við hlið heimilisfangsins) og 📷 upp í hægra hornið; Hreyfingar og Götusýn eru farnar úr röðinni. Eftir stendur Teikningar. */
    var mynd = '<div class="p2-mynd"><div class="ram" ' + (d.mynd ? 'style="background-image:url(\'' + esc(d.mynd) + '\')"' : '') + '>' +
      /* 29.12.2026 (Agnar: „hefði viljað getað ýtt á myndina svo hún poppi upp stærri"): gegnsær takki yfir myndinni, UNDIR hlekkjunum */
      (d.mynd ? '<button type="button" class="p2-staekka" data-p2="mynd-staekka" aria-label="Stækka myndina" title="Stækka myndina"></button>' : '') +
      '<div class="top"><div class="tl"><span class="lbl">' + esc(d.heimilisfang || 'Mynd') + '</span>' +
      (d.myndJa ? '<a class="chp" href="' + esc(d.myndJa) + '" target="_blank" rel="noopener" title="Mynd af húsinu á Já-korti">Já-kort</a>' : '') + '</div>' +
      (d.mynd_upp ? '<button type="button" class="chp" data-p2="mynd-upp" aria-label="Setja inn mynd" title="Setja inn mynd — taka mynd eða velja úr safni">📷</button>' : '') + '</div>' +
      (chips ? '<span class="chips">' + chips + '</span>' : '') + '</div>' +
      '<div class="tak"><button type="button" class="p2-til p2-rd" data-p2="opna-teikn">Teikningar</button></div></div>';
    return '<div class="p2-dalk p2-d1">' + dalkur1 + '</div><div class="p2-dalk p2-d2">' + dalkur2 + '</div><div class="p2-dalk p2-d3">' + dalkur3 + '</div>' + mynd;
  }

  /* Hakið má ekki hoppa til baka eftir vistun (mælt 30.11.2026: skrifin lentu rétt í stadur_kerfi, thjonusta OG
     stadur_atburdir, en taflan var endurteiknuð úr 450-flísunum áður en þær höfðu lesið aftur — svo hakið slokknaði
     þótt gagnið væri satt). Þessi brú heldur valinu í allt að 45 s og hverfur sjálf um leið og undirlagið er sammála. */
  var _hakYfir = {};
  /* 24.12.2026 (Agnar: „bara í brunakerfisþjónustu … föst inni í slökkvitækjaþjónustunni þó ég sé búinn að haka úr“): flipinn
     „Slökkvitækjaþjónusta“ stóð alltaf. Hann hverfur þegar hakið er af, ENGIN tæki eru á staðnum og hann er í annarri þjónustu hjá
     okkur. Staður með tæki, eða í engri þjónustu, heldur honum — annars kæmist enginn í tækjalistann. Óvíst svar felur ekkert. */
  function sltFela(m) {
    try {
      var T = window.ThjonustuTakkar, fid = window._currentCompanyId;
      if (!fid || !T || !T.erOkkar || !((window.Companies && Companies.list) || []).some(function (c) { return +c.id === +fid; })) return false;
      if (T.erOkkar(fid, 'slokkvitaeki') !== false) return false;
      var n = /Slökkvitæki\s*\((\d+)\)/.exec((sel(m, '.uttekt-cols') || {}).textContent || '');
      if (!n || +n[1] > 0) return false;
      return ['brunavidvorunarkerfi', 'vatnsudakerfi', 'stigleidsla', 'neydarlysing'].some(function (k) { return T.erOkkar(fid, k) === true; }) || !!sel(m, '#_sks-tabs ._sks-tab[data-flipi="slokk"]');
    } catch (_) { return false; }
  }

  function hakStada(x) {
    var raun = /okkar/i.test(x.hver || '');
    /* 03.12.2026: plata 450 er aðeins til fyrir kerfi sem eiga röð í stadur_kerfi. Slökkvitæki og brunakerfi eiga þjónusturöð
       (thjonusta) án hennar og stóðu óhökuð þótt staðurinn væri í þjónustu — þjónustuskráin (534) ræður þegar hún veit svarið. */
    try { if (!raun && x.kodi && window.ThjonustuTakkar && window.ThjonustuTakkar.erOkkar && window.ThjonustuTakkar.erOkkar(window._currentCompanyId, x.kodi) === true) raun = true; } catch (_) {}
    var o = x.kodi && _hakYfir[x.kodi];
    if (!o) return raun;
    if (o.v === raun || Date.now() - o.t > 45000) { delete _hakYfir[x.kodi]; return raun; }
    return o.v;
  }

  function adrar(d) {
    /* ATH: engin <table> — 00-legacy bætir við stöðuvali sem SKRIFAR í uttaeki á hverja töflu með „Staða"-dálk (lykill = fyrsti reitur) */
    /* 30.11.2026 (Agnar: „og síðan hægt að haka við … reyna aðeins að einfalda"): hakdálkur yst til hægri skráir
       eignina í þjónustu hjá okkur eða tekur hana úr. Hakið er EKKI ný heimild — það kallar á ThjonustuTakkar.vixla
       (534), sem skrifar á sömu staði og áður (blobbin fyrir slökkvitæki/brunakerfi, kerfaskráin fyrir hin, og
       thjonusta_setja í báðum tilvikum). Staðan sem hakið sýnir er „Hver þjónar = Okkar" úr sömu röð og dálkurinn. */
    /* 30.11.2026, mælt á Test fyrirtæki 1404: taflan taldi AÐEINS kerfi sem þegar voru skráð á staðnum, svo
       Vatnsúðakerfi var hvergi hægt að haka við þótt Agnar hafi beðið um „lista yfir allar þjónustur í boði".
       Listinn kemur nú úr kerfaskránni sjálfri (Flokkun.KERFI, 15 tegundir — R3 í docs/GAGNALIKAN.md) og skráðu
       raðirnar lagðar ofan á; óskráð kerfi standa með „—" og tómu haki sem skráir þau beint. */
    var KAT = (window.Flokkun && Flokkun.KERFI) || [];
    var eftirKoda = {}; d.thj.forEach(function (x) { if (x.kodi) eftirKoda[x.kodi] = x; });
    var listi = KAT.length
      ? KAT.map(function (k) { return eftirKoda[k.k] || { heiti: k.heiti, kodi: k.k, krafa: '', hver: '', stada: '', led: 'am', oskrad: true }; })
          .concat(d.thj.filter(function (x) { return !x.kodi || !KAT.some(function (k) { return k.k === x.kodi; }); }))
      : d.thj;
    var raedur = listi.map(function (x) {
      var okkar = hakStada(x);
      var hak = x.kodi
        ? '<button type="button" class="p2-hak' + (okkar ? ' a' : '') + '" data-p2="thj-hak" data-kodi="' + esc(x.kodi) + '" data-add="' + (okkar ? '0' : '1') + '" aria-pressed="' + okkar + '" title="' + (okkar ? 'Í þjónustu hjá okkur — smelltu til að taka úr' : 'Skrá í þjónustu hjá okkur') + '"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg></button>'
        : '';
      return '<div class="rad' + (x.oskrad ? ' oskrad' : '') + '" role="row"><b role="cell">' + esc(x.heiti) + '</b><span role="cell">' + esc(x.krafa) + '</span><span role="cell">' + esc(x.oskrad ? 'óskráð' : x.hver) + '</span><span role="cell">' + (x.oskrad ? '<span class="p2-strik">—</span>' : '<span class="p2-pl ' + x.led + '">' + esc(x.stada || '—') + '</span>') + '</span><span role="cell" class="hakd">' + hak + '</span></div>';
    }).join('');
    return '<div class="hl2"><span class="mono" style="font:500 11px ' + MONO + ';letter-spacing:.16em;color:#3a4250">ÞJÓNUSTUR</span><span style="margin-left:auto;display:flex;gap:8px">' +
      '<button type="button" class="p2-til p2-gr" data-p2="adrar-baeta">Nánar — Kerfi og þjónusta</button></span></div>' +
      (raedur ? '<div class="p2-tbl" role="table"><div class="rad hd" role="row"><span role="columnheader">Þjónusta</span><span role="columnheader">Krafa</span><span role="columnheader">Hver þjónar</span><span role="columnheader">Ástand</span><span role="columnheader" class="hakd">Í þjónustu</span></div>' + raedur + '</div>'
        : '<div class="p2-tomt">Engin kerfi skráð ennþá — „Nánar — Kerfi og þjónusta" opnar skráninguna.</div>');
  }

  function teikn(d) {
    return '<div class="hl"><span class="k">Teikningar</span><span>' + esc(d.teikn || 'Engin teikning skráð') + '</span></div>' +
      (d.serupp ? '<div class="hl"><span class="k">Séruppdrættir</span><span>' + esc(d.serupp) + '</span></div>' : '') +
      '<div class="tk"><button type="button" class="p2-til p2-gr" data-p2="opna-teikn">Opna teikningu</button>' +
      '<button type="button" class="p2-til p2-silf" data-p2="bgr">Nánari greining</button>' +
      '<button type="button" class="p2-til p2-silf" data-p2="grein-fast">Greining fasteignar</button>' +
      '<button type="button" class="p2-til p2-silf" data-p2="rymingar">Rýmingaráætlun</button>' +
      '<button type="button" class="p2-til p2-silf" data-p2="brunaaaetlun">Brunaáætlun</button></div>';
  }

  /* Póstur lesinn í Samtali (16.12.2026). Staðan býr hér, ekki í DOM-inu, svo opinn póstur lifir endurteikningu (regla 2
     í „Stöðugt viðmót"). Efnið kemur úr v_samskipti_postur, sömu sýn og 286 les þegar smellt er á póst í póstsögunni. */
  var _samLes = { fid: null, opid: '', gogn: {} };
  /* Skiptir pósttexta í nýja textann (adal) og fyrri hluta þráðarins (fyrri). Auðar línur falla brott. */
  function postLinur(t) {
    var L = String(t || '').replace(/\r/g, '').split('\n').map(function (s) { return s.replace(/[\s ]+$/, '').replace(/^[\s ]+/, ''); })
      .filter(function (s) { return /\S/.test(s); });
    var HAUS = /^(Frá|From|Sent|Sendur|Dags\.?|Dagsetning|Date|Til|To|Afrit|Cc|Efni|Subject)\s*:/i, cut = -1;
    for (var i = 0; i < L.length; i++) {
      if (/^(Frá|From)\s*:/i.test(L[i]) && L.slice(i + 1, i + 5).some(function (s) { return /^(Sent|Sendur|Date|Dags\.?|Dagsetning)\s*:/i.test(s); })) { cut = i; break; }
      if (/^(On|Þann|Den)\b.*(wrote|skrifaði|skrev)\s*:?$/i.test(L[i]) || /^-{2,}\s*(Original Message|Upprunaleg skilaboð|Forwarded message|Áframsent)/i.test(L[i])) { cut = i; break; }
      if (i > 0 && /^>/.test(L[i])) { cut = i; break; }
    }
    if (cut < 0) return { adal: L, fyrri: null };
    var rest = L.slice(cut), j = 0, h = {};
    while (j < rest.length && j < 8 && HAUS.test(rest[j])) { var mm = /^([^:]+):\s*(.*)$/.exec(rest[j]); h[mm[1].trim().toLowerCase()] = mm[2]; j++; }
    var haus;
    if (j) { var fra = (h['frá'] || h['from'] || '').replace(/\s*<[^>]*>/g, '').replace(/["']/g, '').trim(); haus = [fra, h['sent'] || h['sendur'] || h['date'] || h['dags'] || h['dags.'] || h['dagsetning'] || ''].filter(Boolean).join(' · '); }
    else { haus = rest[0].replace(/^>\s*/, ''); j = 1; }
    return { adal: L.slice(0, cut), fyrri: { haus: haus, lines: rest.slice(j).map(function (s) { return s.replace(/^>+\s?/, ''); }).filter(function (s) { return /\S/.test(s); }) } };
  }
  function samLesBody(eid) {
    if (!eid || _samLes.opid !== eid) return '';
    var g = _samLes.gogn[eid];
    if (!g || g.st === 'saek') return '<div class="p2-sl-body"><span class="dauft">Sæki póstinn…</span></div>';
    if (g.st === 'villa') return '<div class="p2-sl-body"><span class="dauft">Náði ekki í efni póstsins.</span></div>';
    var m = g.m, vidh = [];
    try { vidh = Array.isArray(m.attachment_names) ? m.attachment_names : JSON.parse(m.attachment_names || '[]'); } catch (_) {}
    var texti = (m.body_preview || m.snippet || '').trim();
    /* 16.12.2026 (Agnar: „ekki svona gríðalega langt á milli lína … þetta til/frá út um allt, tekur gríðalegt pláss"):
       HTML-póstar koma með auðar línur á milli allra málsgreina og allan fyrri þráðinn (Frá:/Sent:/Til:/Afrit:/Efni:).
       Auðar línur falla brott, hausinn verður ein smálína og fyrri hluti þráðarins fer bak við smell. */
    var okkar = /slokkvitaeki|eldklar|brunaholf/i.test(m.sender_email || '');
    var nofn = function (s) { return String(s || '').split(/[,;]/).map(function (a) { var n = a.replace(/<[^>]*>/g, '').replace(/["']/g, '').trim(); return n || (/<([^>]+)>/.exec(a) || [])[1] || a.trim(); }).filter(Boolean).join(', '); };
    var hausL = (okkar ? 'Til ' + nofn(m.to_addresses) : 'Frá ' + (m.sender_name || m.sender_email || '')) + (vidh.length ? ' · Viðhengi: ' + vidh.join(', ') : '');
    var hausT = (m.sender_email ? 'Frá: ' + m.sender_email : '') + (m.to_addresses ? '\nTil: ' + String(m.to_addresses).slice(0, 300) : '');
    var p = postLinur(texti), lin = function (l) { return '<p>' + esc(l) + '</p>'; };
    return '<div class="p2-sl-body"><div class="hd2" title="' + esc(hausT) + '">' + esc(hausL) + '</div>' +
      '<div class="txt">' + (!texti ? '<p><i>Ekkert meira efni var sótt með þessum pósti.</i></p>'
        : (p.adal.length ? p.adal.map(lin).join('') : '<p class="dauft">Enginn nýr texti, aðeins fyrri hluti þráðarins.</p>') +
          (p.fyrri && p.fyrri.lines.length ? '<details class="fyrri"><summary>Fyrri póstur í þræðinum' + (p.fyrri.haus ? ': ' + esc(p.fyrri.haus) : '') + '</summary>' + p.fyrri.lines.map(lin).join('') + '</details>' : '')) + '</div>' +
      (window.ReikningaPostur && ReikningaPostur.replyTo && m.sender_email && !/slokkvitaeki|eldklar|brunaholf/i.test(m.sender_email)
        ? '<button type="button" class="p2-til p2-gr" data-p2="sam-svara-eid" data-eid="' + esc(eid) + '">Svara þessum pósti</button>' : '') + '</div>';
  }
  function samListi(x) {
    var raedur = (x.listi || []).filter(function (r) { return r.eid !== x.eidNy; }).slice(0, 4);
    if (!raedur.length) return '';
    var fj = parseInt(x.fjoldi, 10) || 0;
    return '<div class="p2-sl">' + raedur.map(function (r) {
      var opin = _samLes.opid === r.eid;
      return '<div class="p2-sl-r' + (opin ? ' a' : '') + '"><button type="button" class="p2-sl-b" data-p2="sam-lesa" data-eid="' + esc(r.eid) + '" aria-expanded="' + opin + '">' +
        '<span class="dot' + (r.okkur ? ' ok' : '') + '" aria-hidden="true"></span>' +
        '<span class="h">' + esc(r.okkur ? 'Frá okkur' : r.hver) + '</span><span class="d">' + esc(r.dags) + '</span>' +
        (r.osv ? '<span class="osv">Ósvarað</span>' : '') +
        '<span class="s">' + esc(r.subj) + '</span><span class="t">' + esc(r.txt) + '</span></button>' + samLesBody(r.eid) + '</div>';
    }).join('') +
      (fj > raedur.length + 1 ? '<button type="button" class="p2-sl-all" data-p2="sam-tab-allt">Sjá alla ' + fj + ' póstana</button>' : '') + '</div>';
  }
  function samTeikna() {
    var sb = document.getElementById('p2-samsk'), d = _samLes.d; if (!sb || !d) return;
    var aftur = window.Stodugt && Stodugt.vernda ? Stodugt.vernda(sb) : null;
    var valinn = sb.querySelector('.flip button[aria-selected="true"]'), vt = valinn ? valinn.getAttribute('data-p2') : '';
    sb.__h500 = null; skrifa(sb, samskiptiMarkup(d));
    if (vt) allt(sb, '.flip button').forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-p2') === vt ? 'true' : 'false'); });
    if (aftur) aftur();
  }
  function samLesa(eid) {
    var fid = window._currentCompanyId;
    if (_samLes.fid !== fid) { _samLes = { fid: fid, opid: '', gogn: {}, d: _samLes.d }; }
    _samLes.opid = _samLes.opid === eid ? '' : eid;
    if (_samLes.opid && !_samLes.gogn[eid]) {
      _samLes.gogn[eid] = { st: 'saek' };
      var c = (window.DB && window.DB.sb) || window.sb || null;
      var p = c && +eid ? c.from('v_samskipti_postur').select('id,message_id,account,sender_name,sender_email,to_addresses,subject,snippet,body_preview,attachment_names,received_at').eq('id', +eid).maybeSingle()
        : Promise.resolve({ data: null });
      Promise.resolve(p).then(function (r) { _samLes.gogn[eid] = r && r.data ? { st: 'ok', m: r.data } : { st: 'villa' }; samTeikna(); },
        function () { _samLes.gogn[eid] = { st: 'villa' }; samTeikna(); });
    }
    samTeikna();
  }

  var SAMSK_SAEKI = '<div class="hd">SAMSKIPTI</div><div class="gr" aria-busy="true"><div class="c1"><div class="kass">' + ['Opin mál', 'Beiðnir', 'Færslur síðustu 12 mán.'].map(function (x) { return '<div><span>' + x + '</span><b>…</b></div>'; }).join('') +
    '</div></div><div class="c2"><span>Sæki samskipti…</span></div><div class="c3"><div class="kass"><div><span>Yfirlit</span><b>…</b></div></div></div></div>';
  function samskiptiMarkup(d) {
    var x = d.sam; if (!x) return d.vaent && d.vaent.sam ? SAMSK_SAEKI : '';
    _samLes.d = d;
    if (_samLes.fid !== window._currentCompanyId) { _samLes.fid = window._currentCompanyId; _samLes.opid = ''; _samLes.gogn = {}; }
    var fraKunna = x.chips.some(function (c) { return /kúnna/i.test(c); });
    var bidur = x.chips.some(function (c) { return /ósvarað/i.test(c); });
    var nafnFra = x.fra[0] || d.nafn || '';
    var ini = nafnFra.split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join('');
    var sima = x.tengi.b || '';
    var yf = function (k, v, tengill) { return v ? '<div class="r"><span>' + esc(k) + '</span><b>' + (tengill || esc(v)) + '</b></div>' : ''; };
    return '<div class="hd">SAMSKIPTI</div><div class="gr">' +
      '<div class="c1"><div class="kass">' +
        (x.opin.a ? '<div><span>Opin mál</span><b>' + esc(x.opin.a) + '</b></div>' : '') +
        (x.opin.b ? '<div><span>Beiðnir</span><b>' + esc(x.opin.b.replace(/\s*opnar beiðnir/, '')) + '</b></div>' : '') +
        (x.tala ? '<div><span>Færslur síðustu 12 mán.</span><b>' + esc(x.tala) + '</b></div>' : '') + '</div>' +
        (x.has.nyr ? '<button type="button" class="p2-til p2-gr" data-p2="sam-nyr">+ Nýr póstur</button>' : '') +
        (x.has.saga ? '<button type="button" class="p2-til" data-p2="sam-saga">Póstsaga</button>' : '') +
        (x.has.mark ? '<button type="button" class="p2-til" data-p2="sam-afgr">Merkja afgreitt</button>' : '') +
        (x.imp ? '<button type="button" class="p2-til" data-p2="sam-imp">' + esc(x.imp) + '</button>' : '') +
        (x.has.meira ? '<button type="button" class="p2-til" data-p2="sam-meira">Meira</button>' : '') + '</div>' +
      '<div class="c2"><div class="flip" role="tablist"><button type="button" role="tab" data-p2="sam-tab-samtal" aria-selected="true">Samtal</button>' +
        '<button type="button" role="tab" data-p2="sam-tab-allt" aria-selected="false">Allar færslur</button>' +
        '<button type="button" role="tab" data-p2="sam-tab-vinna" aria-selected="false">Vinnusaga</button></div>' +
        ((x.netf || []).length > 1 ? '<div class="p2-sia" role="group" aria-label="Sía eftir netfangi">' +
          /* 27.12.2026 (Agnar: „collapsað öllum netföngum, óþarfi að hafa allt opið"): listinn er lokaður þar til smellt er */
          '<button type="button" data-p2="sam-sia-opna" aria-expanded="' + !!x.netfOpid + '" aria-pressed="true">' + (x.sia ? esc(x.sia) : 'Öll netföng <span>' + x.netf.length + '</span>') + ' <span aria-hidden="true">' + (x.netfOpid ? '▴' : '▾') + '</span></button>' +
          (x.sia ? '<button type="button" data-p2="sam-sia" data-adr="">Sýna öll netföng</button>' : '') +
          (x.netfOpid ? x.netf : []).map(function (n) { return '<button type="button" data-p2="sam-sia" data-adr="' + esc(n.adr) + '" aria-pressed="' + (x.sia === n.adr) + '" title="' + esc(n.adr) + '">' + esc(n.adr) + ' <span>' + n.n + '</span></button>'; }).join('') + '</div>' : '') +
        (x.subj || x.txt ? '<div class="p2-sl-r' + (x.eidNy && _samLes.opid === x.eidNy ? ' a' : '') + '"><button type="button" class="msg"' + (x.eidNy ? ' data-p2="sam-lesa" data-eid="' + esc(x.eidNy) + '" aria-expanded="' + (_samLes.opid === x.eidNy) + '" title="Lesa póstinn allan"' : '') + '><span class="av' + (fraKunna ? '' : ' ok') + '">' + esc(ini) + '</span><span class="tx"><b>' + esc(nafnFra) + '</b> <span class="m">' + esc(x.fra[1] || '') + '</span>' +
          (x.subj ? '<span class="l"><b>' + esc(x.subj) + '</b></span>' : '') + (x.txt ? '<span class="l">' + esc(x.txt) + '</span>' : '') + '</span>' +
          (bidur ? '<span class="p2-pl am">Svar bíður</span>' : '<span class="p2-pl">' + (fraKunna ? 'Svarað' : 'Frá okkur') + '</span>') + '</button>' + samLesBody(x.eidNy) + '</div>' : '<div class="msg"><div class="tx">Engin samskipti skráð</div></div>') +
        samListi(x) +
        (x.has.svara ? '<div class="svar"><button type="button" class="inn" data-p2="sam-svara">Skrifa svar til ' + esc(d.nafn) + '…</button><button type="button" class="p2-til p2-gr" data-p2="sam-svara">Svara</button></div>' : '') + '</div>' +
      '<div class="c3"><div class="yf"><div class="t">YFIRLIT SAMSKIPTA</div>' + yf('Aðili', d.nafn) + yf('Tengiliður', d.tengilidur || x.tengi.nafn) +
        yf('Netfang', x.tengi.a) + yf('Sími', sima, sima ? '<a href="' + esc(x.tengi.tel || 'tel:' + sima) + '" class="p2-n">' + esc(sima) + '</a>' : '') + '</div>' +
        (x.sigs.length ? '<div class="yf"><div class="t">MERKI Í PÓSTSÖGU</div><div class="sig">' + x.sigs.map(function (g) { return '<span>' + esc(g) + '</span>'; }).join('') + '</div></div>' : '') + '</div>' +
      '</div>';
  }

  /* ---------- samsetning ---------- */
  var sig = '';
  /* bannerinn er færður INN Í #p2-glugg þegar „Allir reitir" er á (p2-open) svo allt sé í EINU boxi, og AFTUR sem beint barn
     #companies-main þegar lokað (þá felur `.co-banner:not(.p2-open){display:none}` hann). Idempotent — snertir DOM aðeins ef
     staðsetningin er röng. Kallað í hverju tifi + strax við smell. */
  function settBannerStad(m) {
    var bn = sel(m, '.co-banner'); if (!bn) return;
    var g = document.getElementById('p2-glugg');
    if (bn.classList.contains('p2-open') && g) { if (bn.parentNode !== g) g.appendChild(bn); }
    else if (bn.parentNode !== m) m.appendChild(bn);
  }
  function byggja(m) {
    var banner = sel(m, '.co-banner');
    var h = document.getElementById('p2-haus');
    if (!h || h.parentNode !== m) {
      /* áður en p2-glugg er eytt: taktu bannerinn út úr honum (annars hyrfi hann með) og settu sem beint barn fyrir endurbygginguna */
      if (banner && banner.parentNode !== m) m.appendChild(banner);
      ['p2-haus', 'p2-msimi', 'p2-kpi', 'p2-glugg', 'p2-athug', 'p2-samsk', 'p2-flipar', 'p2-teikn', 'p2-adrar'].forEach(function (id) { var o = document.getElementById(id); if (o && o.parentNode) o.parentNode.removeChild(o); });
      h = document.createElement('div'); h.id = 'p2-haus'; h.className = 'p2-haus p2-nytt';
      var g = document.createElement('div'); g.id = 'p2-glugg'; g.className = 'p2-glugg p2-nytt';
      var kp = document.createElement('div'); kp.id = 'p2-kpi'; kp.className = 'p2-kpi p2-nytt';
      g.innerHTML = '<div class="p2-gl-a"></div>';
      banner.insertAdjacentElement('beforebegin', h); var ms = document.createElement('div'); ms.id = 'p2-msimi'; ms.className = 'p2-msimi p2-nytt'; h.insertAdjacentElement('afterend', ms); ms.insertAdjacentElement('afterend', kp); kp.insertAdjacentElement('afterend', g);
      var at = document.createElement('div'); at.id = 'p2-athug'; at.className = 'p2-athug p2-nytt';
      at.innerHTML = '<span aria-hidden="true" style="margin-top:8px">✎</span><textarea rows="2" aria-label="Athugasemd" placeholder="Athugasemd… (vistast sjálfkrafa)"></textarea><button type="button" class="alt" data-p2="opna-gamalt">Allir reitir</button>';
      g.appendChild(at);
      var host = sel(m, '._samskipti-host');
      var f = document.createElement('div'); f.id = 'p2-flipar'; f.className = 'p2-flipar p2-nytt'; f.setAttribute('role', 'tablist');
      f.innerHTML = TABS.map(function (t) { return '<button type="button" role="tab" data-t="' + t[0] + '" aria-selected="false"><span class="tt"><span class="th">' + t[1] + '</span><span class="u" hidden></span></span><span class="c" hidden></span></button>'; }).join('');
      (host || g).insertAdjacentElement('afterend', f);
      var tp = document.createElement('div'); tp.id = 'p2-teikn'; tp.className = 'p2-teikn p2-nytt'; tp.setAttribute('data-p2t', 'teikn');
      f.insertAdjacentElement('afterend', tp);
      var ad = document.createElement('div'); ad.id = 'p2-adrar'; ad.className = 'p2-adrar p2-nytt'; ad.setAttribute('data-p2t', 'adrar');
      tp.insertAdjacentElement('afterend', ad);
      if (!m.__p2klikk) { m.__p2klikk = true; m.addEventListener('click', smellur); }
      sig = ''; _bidFra = Date.now();   // staðgenglar gilda frá opnun prófílsins
      haedTaka(window._currentCompanyId);
      velja(m, window.__p2flipi || 'skjol');
    }
  }

  function velja(m, t) {
    m.setAttribute('data-p2tab', t);
    allt(m, '#p2-flipar button').forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-t') === t ? 'true' : 'false'); });
    window.__p2flipi = t;
    /* þjónustuhlutar 386: Slökkvitækjaþjónusta ↔ „ars", Brunakerfisþjónusta ↔ „bru". 30.11.2026 (Agnar: „að opna í gegnum gamalt
       falið er bull" · Hótel Laxnes: „bara opnað bölvuðu skýrsluna"): BEINT kall á 386 í stað umboðssmells á falda flís. Vanti
       🚨-flísina (staðurinn skráður í þjónustu eftir að prófíllinn opnaðist, eða á annarri vél) er 386 beðið um að lesa aðildina
       aftur — þá byggist vinnusíðan og opnast, því flipinn stendur þegar á „bk". */
    var vil = t === 'slt' ? 'ars' : (t === 'bk' ? 'bru' : (t === 'sk' ? 'slokk' : ''));
    if (vil) {
      var SK = window.SlokkvikerfiSkyrsla, fb = sel(m, '#_sks-tabs ._sks-tab[data-flipi="' + vil + '"]');
      if (fb) { if (!fb.classList.contains('on')) { if (SK && SK.veljaFlipa) SK.veljaFlipa(vil); else { m.__p2sks = true; fb.click(); m.__p2sks = false; } } }
      else if (vil === 'bru' && SK && SK.endurlesa && window._currentCompanyId) { try { SK.endurlesa(window._currentCompanyId).catch(function () {}); } catch (_) {} }
    }
  }

  /* 03.12.2026: 386 opnar blað beint (komið af „Slökkvikerfis skoðun“ eða „Brunakerfis skoðun“) → flipinn fylgir. Áður stóð
     prófíllinn á „Skjöl og reikningar“ og blaðið var byggt en falið. */
  document.addEventListener('sks:beint', function (e) {
    var fl = e && e.detail && e.detail.flipi, want = fl === 'slokk' ? 'sk' : (fl === 'bru' ? 'bk' : (fl === 'ars' ? 'slt' : ''));
    if (!want) return;
    var m = document.getElementById('companies-main');
    if (want === 'slt' && m && sltFela(m)) return;   // flipinn er falinn (sltFela) — prófíllinn yrði auður
    window.__p2flipi = want;
    if (!m || !m.getAttribute('data-p2tab') || m.getAttribute('data-p2tab') === want) return;
    m.setAttribute('data-p2tab', want);
    allt(m, '#p2-flipar button').forEach(function (x) { x.setAttribute('aria-selected', x.getAttribute('data-t') === want ? 'true' : 'false'); });
  });

  function merkja(m) {
    KAFLAR.forEach(function (k) { var e = sel(m, k[0]); if (e && e.parentNode === m && e.getAttribute('data-p2t') !== k[1]) e.setAttribute('data-p2t', k[1]); });
    /* allt annað sem var beint barn og er enn sýnilegt í gamla prófílnum án flipa → Aðrar þjónustur (Nýr staður, Bæta við tæki …) */
    allt(m, ':scope > div').forEach(function (e) {
      if (e.id === 'p2-haus' || e.id === 'p2-msimi' || e.id === 'p2-bygg' || e.id === 'p2-kpi' || e.id === 'p2-glugg' || e.id === 'p2-athug' || e.id === 'p2-samsk' || e.id === 'p2-flipar' || e.id === 'p2-teikn' || e.id === 'p2-adrar') return;
      if (e === m.firstElementChild || e.classList.contains('co-banner') || e.classList.contains('_samskipti-host') || e.hasAttribute('data-p2t')) return;
      if (e.classList.contains('info-grid') || e.id === 't485-top') return;
      if (/Nýr staður/.test(e.textContent)) e.setAttribute('data-p2t', 'adrar');
    });
  }

  /* Röðun með CSS `order` (flex-dálkur) — enginn hnútur fluttur (reglan um tvo pabba á sama hnút) */
  function samskiptaBox(m) {
    var host = sel(m, '._samskipti-host'); var b = document.getElementById('p2-samsk');
    if (!host) return;
    if (!b) { b = document.createElement('div'); b.id = 'p2-samsk'; b.className = 'p2-samsk p2-nytt'; sig = ''; host.insertAdjacentElement('beforebegin', b); }
  }

  /* 28.12.2026 (Agnar: „kíktu líka vel á company profiles“): hvert spjald er skrifað AÐEINS þegar innihald ÞESS breytist. Áður kallaði ein
     breyting hvar sem er á prófílnum á öll sjö spjöldin — mælt 19–22 teikningar við hverja opnun, 65–90 % með sama innihaldi, og myndin og
     merkin sem aðrir pappar festa inn (534) hurfu og komu aftur í hvert sinn. Borið er saman við EIGIN streng á hnútnum, aldrei innerHTML. */
  function skrifa(el, html) {
    if (el.__h500 === html && (el.firstChild || !html)) return false;
    el.innerHTML = html; el.__h500 = html; return true;
  }

  /* Frátekið pláss: línur sem berast á 1–8 sek. (séruppdrættir, brunakerfi, afsláttarhópur …) stækkuðu spjöldin í þrepum og ýttu öllu
     fyrir neðan. Prófíll sem hefur verið opnaður áður á þessum skjá fær strax hæðirnar sem hann endaði í. Skyndiminni, ekki stilling. */
  var HLS = 'p2_haedir_v3', _hTimi = 0;
  function haedLesa() { try { return JSON.parse(localStorage.getItem(HLS)) || {}; } catch (_) { return {}; } }
  /* Dálkar gluggans eru teiknaðir upp á nýtt með innihaldinu, svo þeirra hæð fer í CSS-breytur á glugganum sjálfum (--p2-d1 … --p2-d3). */
  function haedHlutar() { return ['#p2-haus', '#p2-kpi', '#p2-glugg .p2-d1', '#p2-glugg .p2-d2', '#p2-glugg .p2-d3'].map(function (q) { return sel(document, q); }); }
  function haedSetja(h) {
    ['p2-haus', 'p2-kpi'].forEach(function (id, i) { var e = document.getElementById(id); if (e) e.style.minHeight = h && h[i] > 0 ? h[i] + 'px' : ''; });
    var g = document.getElementById('p2-glugg'); if (!g) return;
    [1, 2, 3].forEach(function (n) { if (h && h[n + 1] > 0) g.style.setProperty('--p2-d' + n, h[n + 1] + 'px'); else g.style.removeProperty('--p2-d' + n); });
  }
  function haedTaka(fid) {
    clearTimeout(_hTimi); if (!fid) return;
    var k = fid + '|' + window.innerWidth, h = haedLesa()[k];
    haedSetja(h);
    var byrjun = Date.now();
    _hTimi = setTimeout(function losa() {
      /* Fyrst mælt með frátekna plássið uppi (≥ rétt hæð) svo prófíll sem er lokað fljótt muni sína; rétta hæðin tekur við þegar allt er komið. */
      var nu = Date.now(), bidur = nu - byrjun < 9500 || bidurEnn(nu);
      if (!bidur) haedSetja(null);
      haedVista(fid, k);
      if (bidur) _hTimi = setTimeout(losa, 2500);
    }, 5000);
  }
  function haedVista(fid, k) {
    var el = haedHlutar();
    if (String(window._currentCompanyId) !== String(fid) || !el[0] || !el[0].offsetHeight) return;
    var a = haedLesa(); delete a[k];   // yngst aftast
    a[k] = el.map(function (e) { return e ? e.offsetHeight : 0; });   // ekki getBoundingClientRect: síminn er með CSS-zoom, þar munar 25 %
    var kk = Object.keys(a); while (kk.length > 300) delete a[kk.shift()];
    try { localStorage.setItem(HLS, JSON.stringify(a)); } catch (_) {}
  }

  function endurteikna(m) {
    var d = lesa(m);
    var s = JSON.stringify(d);
    var sbT = document.getElementById('p2-samsk');
    if (s === sig && !(sbT && !sbT.firstChild && d.sam)) return;
    sig = s;
    var h = document.getElementById('p2-haus'), g = document.getElementById('p2-glugg'), t = document.getElementById('p2-teikn');
    var afturH = window.Stodugt && Stodugt.vernda ? Stodugt.vernda(h) : null;
    skrifa(h, haus(d)); if (afturH) afturH();
    var ga = g.querySelector('.p2-gl-a'); if (ga && skrifa(ga, gluggi(d))) { try { if (window.HeimilisfangVal) HeimilisfangVal.skanna(ga); } catch (_) {} }
    var ms = document.getElementById('p2-msimi'); var gm = ga && ga.querySelector('.p2-mynd'); if (ms && gm) skrifa(ms, gm.outerHTML);
    var kp = document.getElementById('p2-kpi');
    if (kp) { var kk = kpi(d).map(function (x) { return x.replace(/^(<div class="p2-kp[^"]*">)/, '$1' + HNODIN); });
      var _st = kk.filter(function (x) { return /p2-kp-(taeki|bk|ud)/.test(x); }), _sm = kk.filter(function (x) { return !/p2-kp-(taeki|bk|ud|kerfi)/.test(x); });
      var _tv = _st.length && _sm.length > 2;
      kp.classList.toggle('tvaer', !!_tv); kp.classList.toggle('s3', _sm.length === 3);
      if (_tv) kp.style.gridTemplateColumns = _st.map(function (x) { return 'minmax(0,1.6fr)'; }).concat(['minmax(0,1fr)', 'minmax(0,1fr)']).join(' ');
      else kp.style.gridTemplateColumns = kk.filter(function (x) { return !/p2-kp-kerfi/.test(x); }).map(function (x, i) { return /p2-kp-taeki/.test(x) ? 'minmax(0,1.7fr)' : /p2-kp-(bk|ud)/.test(x) ? 'minmax(0,1.75fr)' : 'minmax(0,1fr)'; }).join(' '); skrifa(kp, kk.join('')); }
    skrifa(t, teikn(d));
    var ar = document.getElementById('p2-adrar'); if (ar) skrifa(ar, adrar(d));
    var sb = document.getElementById('p2-samsk'); if (sb) { skrifa(sb, samskiptiMarkup(d)); sb.classList.toggle('saeki', !d.sam && !!(d.vaent && d.vaent.sam)); }
    if (sb && m.classList.contains('p2-gam')) { var tt = sb.querySelectorAll('.flip button'); if (tt[1]) { tt[0].setAttribute('aria-selected', 'false'); tt[1].setAttribute('aria-selected', 'true'); } }
    /* 28.11.2026 (Agnar: „vantar inn einingarnar og skráninguna efst"): undirlína brunakerfisflipans ber einingar og skoðunardag
       loknu skýrslunnar — sama snið og slökkvitækjaflipinn („19 tæki · ársskoðun 2026"); vatnsúðakerfisflipinn sína tíðni. */
    var _bkS = bkStada(d), _udS = udStada(d);
    var bkU = (_bkS && (_bkS.ein || _bkS.last)) ? [_bkS.ein ? _bkS.ein + ' einingar' : '', _bkS.last ? 'skoðað ' + _bkS.last : ''].filter(Boolean).join(' · ') : (d.sksU && d.sksU.bk);
    [['slt', d.sksU && d.sksU.slt], ['bk', bkU], ['ud', _udS ? 'Úðaslökkvikerfi · ' + _udS.tidni + '× á ári' + (_udS.sidast ? ' · síðast ' + _udS.sidast : '') : '']].forEach(function (p) {
      var u = sel(m, '#p2-flipar button[data-t="' + p[0] + '"] .u'); if (!u) return;
      var s = p[1] || ''; if (u.textContent !== s) u.textContent = s; u.hidden = !s;
    });
    var slb = sel(m, '#p2-flipar button[data-t="slt"]');
    if (slb) { if (slb.hidden !== !!d.sltFela) slb.hidden = !!d.sltFela; if (d.sltFela && m.getAttribute('data-p2tab') === 'slt') velja(m, 'skjol'); }
    var ub = sel(m, '#p2-flipar button[data-t="ud"]');
    if (ub) { var uOk = !!_udS; if (ub.hidden !== !uOk) ub.hidden = !uOk; if (!uOk && m.getAttribute('data-p2tab') === 'ud') velja(m, 'skjol'); }
    /* 30.11.2026: stigleiðsluflipinn — sýnilegur aðeins í þjónustu; undirlínan ber skoðunarmánuð og síðustu yfirferð (543 les viewið) */
    var _stS = null; try { _stS = (window.StiglVinnuform && StiglVinnuform.stada && window._currentCompanyId) ? StiglVinnuform.stada(window._currentCompanyId) : null; } catch (_) { _stS = null; }
    var stb = sel(m, '#p2-flipar button[data-t="st"]');
    if (stb) {
      var sOk = !!(_stS && _stS.okkar); if (stb.hidden !== !sOk) stb.hidden = !sOk;
      var su = stb.querySelector('.u'), sT = sOk ? ['árleg yfirferð', _stS.man || '', _stS.sidast ? 'síðast ' + _stS.sidast : ''].filter(Boolean).join(' · ') : '';
      if (su) { if (su.textContent !== sT) su.textContent = sT; su.hidden = !sT; }
      if (!sOk && m.getAttribute('data-p2tab') === 'st') velja(m, 'skjol');
    }
    var _gl = null; try { _gl = (window.Glosur && window._currentCompanyId) ? Glosur.stada(window._currentCompanyId) : null; } catch (_) { _gl = null; }
    var glb = sel(m, '#p2-flipar button[data-t="glosur"]');
    if (glb) {
      var glu = glb.querySelector('.u'), glc = glb.querySelector('.c'), glT = _gl && _gl.ogert ? _gl.ogert + ' ógert' : '', glN = _gl && _gl.n ? String(_gl.n) : '';
      if (glu) { if (glu.textContent !== glT) glu.textContent = glT; glu.hidden = !glT; }
      if (glc) { if (glc.textContent !== glN) glc.textContent = glN; glc.hidden = !glN; }
    }
    var _neS = neStada(), neb = sel(m, '#p2-flipar button[data-t="ne"]');
    if (neb) {
      if (neb.hidden !== !_neS) neb.hidden = !_neS;
      var neu = neb.querySelector('.u'), neT = _neS ? [_neS.ljos ? _neS.ljos + ' ljós' : 'árleg skoðun', _neS.sidast ? 'síðast ' + _neS.sidast : ''].filter(Boolean).join(' · ') : '';
      if (neu) { if (neu.textContent !== neT) neu.textContent = neT; neu.hidden = !neT; }
      if (!_neS && m.getAttribute('data-p2tab') === 'ne') velja(m, 'skjol');
    }
    /* 03.12.2026: slökkvikerfisflipinn — sýnilegur aðeins þegar staðurinn á slökkvikerfi (flís 386 er til); undirlínan er fjöldi kerfa */
    var skFlis = sel(m, '#_sks-tabs ._sks-tab[data-flipi="slokk"]'), skb = sel(m, '#p2-flipar button[data-t="sk"]');
    if (skb) {
      var skOk = !!skFlis; if (skb.hidden !== !skOk) skb.hidden = !skOk;
      var skU = skb.querySelector('.u'), skTu = skFlis ? skFlis.querySelector('._sks-tu') : null, skT = skTu ? skTu.textContent : '';
      if (skU) { if (skU.textContent !== skT) skU.textContent = skT; skU.hidden = !skT; }
      if (!skOk && m.getAttribute('data-p2tab') === 'sk' && window.SlokkvikerfiSkyrsla && document.getElementById('_sks-tabs')) velja(m, 'skjol');
    }
    var c = sel(m, '#p2-flipar button[data-t="slt"] .c');
    if (c) { c.textContent = d.nSlt ? d.nSlt : ''; c.hidden = !d.nSlt; }
    /* 03.12.2026 (prófun í símasýn): tækjalistinn segir „ýttu á + Bæta við tæki“ en takkinn var aðeins neðst á flipanum „Aðrar
       þjónustur“. Sami takki (umboðssmellur á þann upprunalega) stendur nú efst í tækjalistanum.
       15.12.2026 (Agnar, skjámynd: „auka takki sem er bæta við tæki þarna að ofan“): 404-taeki-spjald.js byggir SJÁLFT
       sinn eigin umboðstakka (.b404-umbod) inni í haus „ÚTTEKT 2026“-kortsins — sama heimild, sama smellur. Kassinn hér
       var þá orðinn tvítekning sem flaut fyrir ofan, aðskilinn frá kortinu sem hann á við. Hann er því AÐEINS smíðaður
       þegar 404 á ekki (enn) sinn eigin umboðstakka — t.d. utan brunastal-borðskops (404.scope() krefst þess) — annars
       er hann tekinn burt ef hann stendur þegar. */
    var uc = sel(m, '.uttekt-cols'), bt = document.getElementById('p2-baeta-taeki'), upp = sel(m, '._bulkadd_btn');
    var b404umb = uc && uc.querySelector('.b404-umbod');
    if (b404umb && bt && bt.parentNode) { bt.parentNode.removeChild(bt); bt = null; }
    if (uc && upp && !b404umb && (!bt || bt.parentNode !== uc.parentNode)) {   /* aðeins þegar hnúturinn er EKKI til á réttum stað — aldrei togast á um röðina */
      if (bt && bt.parentNode) bt.parentNode.removeChild(bt);
      bt = document.createElement('div'); bt.id = 'p2-baeta-taeki'; bt.className = 'p2-nytt'; bt.setAttribute('data-p2t', 'slt');
      bt.style.cssText = 'display:flex;justify-content:flex-end;padding:8px 12px;background:#fff';
      bt.innerHTML = '<button type="button" data-p2="baeta-taeki" style="min-height:44px;padding:8px 16px;border:0;border-radius:8px;background:#1d4ed8;color:#fff;font:700 14px/1 inherit;cursor:pointer">+ Bæta við tæki</button>';
      uc.parentNode.insertBefore(bt, uc);
    }
    var ca = sel(m, '#p2-flipar button[data-t="adrar"] .c');
    /* 30.11.2026: taflan sýnir nú allar þjónustutegundir, svo talan á flipanum telur ÞÆR SEM ERU HJÁ OKKUR
       (sama tala og „N okkar" í Kerfi og þjónusta) í stað fjölda skráðra raða. */
    var nOkkar = d.thj.filter(function (x) { return /okkar/i.test(x.hver || ''); }).length;
    if (ca) { ca.textContent = nOkkar || ''; ca.hidden = !nOkkar; }
  }

  /* athugasemd: ein lína sem er umboð fyrir textareit gamla bannersins (features.js onBannerNoteInput → sama vistunarleið) */
  /* fjöllínu-athugasemd heldur línuskilum (textarea, ekki input); hæðin fylgir textanum upp í 5 línur — aðeins við breytingu */
  function haed(t) { t.style.height = '52px'; var h = Math.min(120, t.scrollHeight); if (h > 52) t.style.height = h + 'px'; }
  function athugasemd(m) {
    var inp = document.querySelector('#p2-athug textarea'), ta = sel(m, '.co-banner-note');
    if (!inp || !ta) return;
    if (!inp.__p2) {
      inp.__p2 = true;
      inp.addEventListener('input', function () {
        var t = sel(m, '.co-banner-note'); if (!t) return;
        t.value = inp.value; t.dispatchEvent(new Event('input', { bubbles: true })); haed(inp);
      });
      inp.addEventListener('blur', function () {
        var t = sel(m, '.co-banner-note'); if (t) t.dispatchEvent(new Event('change', { bubbles: true }));
      });
    }
    if (document.activeElement !== inp && inp.value !== ta.value) { inp.value = ta.value; haed(inp); }
  }

  /* ---------- smellir ----------
     ⋯-valmyndin hér að neðan smellir ENN á upprunalegu takkana (þ.m.t. Eyða og Taka úr þjónustu) — þau atriði eru ófærð.
     Takkarnir sjálfir (smellur) kalla beint á föllin síðan 29.11.2026. */
  function valmynd(m, hnappur) {
    var gamalt = document.querySelector('.p2-valm'); if (gamalt) { gamalt.parentNode.removeChild(gamalt); return; }
    var atridi = [
      /* 30.11.2026 (Agnar: „hafa í 3 punkta glugganum líka bæta við þjónustu"): þjónusturöndin (534) er farin af
         prófílnum — virku þjónusturnar standa í kennitölulínunni og þeim er breytt hér, í glugga sem 534 á. */
      ['Bæta við þjónustu', '#companies-main'],
      ['Samningur', '#companies-main'],
      ['Þjónustusamningur', '.b405-mi-samn .b405-orig, .b405-orig'],
      ['Nýtt', '._co-nytt-toggle'],
      ['Taka úr þjónustu / Setja í þjónustu', '._co-svc-toggle'],
      ['Merkja mikilvægt', '._imp-toggle'],
      ['Endurnýja', '#_co-endurnyja'],
      ['Hreyfingaryfirlit', '._hy-takki'],
      ['Póstafrit', '.sk-mailpref'],
      ['Þjónustubók', '#companies-main'],
      ['Eyða', '._co-delete'],
      ['Viðskiptavinasíða (eldri)', '#companies-main'],
      ['Gamla útlitið', '#companies-main']
    ];
    var v = document.createElement('div'); v.className = 'p2-valm'; v.setAttribute('role', 'menu');
    var html = '';
    atridi.forEach(function (a, i) {
      if (a[0] === 'Gamla útlitið') { html += '<hr><button type="button" role="menuitem" data-i="' + i + '">Skipta yfir í gamla útlitið</button>'; return; }
      if (a[0] === 'Viðskiptavinasíða (eldri)') { if (GAMLA_KUNNASIDA && window._currentCompanyId) html += '<button type="button" role="menuitem" data-i="' + i + '">Viðskiptavinasíða (eldri)</button>'; return; }
      if (a[0] === 'Bæta við þjónustu') { if (window.ThjonustuTakkar && window.ThjonustuTakkar.opnaGlugga && window._currentCompanyId) html += '<button type="button" role="menuitem" data-i="' + i + '">Bæta við þjónustu</button>'; return; }
      if (a[0] === 'Samningur') { samningar(lesa(m)).forEach(function (k) { html += '<button type="button" role="menuitem" data-i="' + i + '" data-samn="' + k[0] + '">' + k[1] + '</button>'; }); return; }
      if (a[0] === 'Þjónustusamningur' && window.ThjSamningur) return;   /* eldra sniðmátið (94) er áfram í Bakenda; hér er valglugginn */
      if (a[0] === 'Þjónustubók') { bokKerfi(lesa(m)).forEach(function (k) { html += '<button type="button" role="menuitem" data-i="' + i + '" data-bok="' + k[0] + '">' + esc(k[1]) + '</button>'; }); return; }
      var el = sel(m, a[1]); if (!el) return;
      var t = txt(el).replace(/^[^\wÁ-ÿ]+/, '') || a[0];
      if (a[0] === 'Þjónustusamningur') t = 'Þjónustusamningur';
      /* takkinn á aðeins slökkvitækjaþjónustuna — staður í annarri þjónustu er þegar „Í þjónustu" í hausnum */
      if (a[0] === 'Taka úr þjónustu / Setja í þjónustu' && el.getAttribute('data-inservice') === '0') t = 'Setja í slökkvitækjaþjónustu';
      if (a[0] === 'Gamla útlitið') { html += '<hr><button type="button" role="menuitem" data-i="' + i + '">Skipta yfir í gamla útlitið</button>'; return; }
      html += (a[0] === 'Eyða' ? '<hr>' : '') + '<button type="button" role="menuitem" data-i="' + i + '"' + (a[0] === 'Eyða' ? ' class="eyda"' : '') + '>' + esc(t) + '</button>';
    });
    v.innerHTML = html;
    document.body.appendChild(v);
    var r = hnappur.getBoundingClientRect();
    v.style.top = (r.bottom + window.scrollY + 6) + 'px';
    v.style.left = Math.max(8, r.right + window.scrollX - v.offsetWidth) + 'px';
    function loka() { if (v.parentNode) v.parentNode.removeChild(v); document.removeEventListener('mousedown', ut, true); document.removeEventListener('keydown', lyk, true); }
    function ut(e) { if (!v.contains(e.target) && e.target !== hnappur) loka(); }
    function lyk(e) { if (e.key === 'Escape') { loka(); hnappur.focus(); } }
    document.addEventListener('mousedown', ut, true); document.addEventListener('keydown', lyk, true);
    v.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-i]'); if (!b) return;
      var a = atridi[+b.getAttribute('data-i')]; loka();
      if (a[0] === 'Gamla útlitið') { var u = new URL(location.href); u.searchParams.set('prof', '1'); location.href = u.toString(); return; }
      if (a[0] === 'Viðskiptavinasíða (eldri)') { if (GAMLA_KUNNASIDA) GAMLA_KUNNASIDA(window._currentCompanyId); return; }
      if (a[0] === 'Bæta við þjónustu') { if (window.ThjonustuTakkar && window.ThjonustuTakkar.opnaGlugga) window.ThjonustuTakkar.opnaGlugga(); return; }
      /* 30.11.2026: valmyndaratriðin kalla BEINT á föllin (áður: smellt á upprunalega takkann í földu gamla-DOM-i).
         Aðgerðir sem skrifa (Taka úr þjónustu, Eyða) spyrja sjálfar með Confirm inni í sínu falli — óbreytt.
         Póstafrit er enn bundið takkanum sjálfum í 199 (staðan býr á honum) og er því eina atriðið sem smellir á hann. */
      var fid = window._currentCompanyId, W = window;
      if (a[0] === 'Samningur') { W.ThjSamningur.opna(+fid, b.getAttribute('data-samn')); return; }
      if (a[0] === 'Þjónustubók') { W.Thjonustubok.opna(+fid, b.getAttribute('data-bok')); return; }
      var BEINT = {
        'Þjónustusamningur': W.DocTemplates && W.DocTemplates.openForCompany && function () { W.DocTemplates.openForCompany(+fid); },
        'Nýtt': W.NyttBadge && W.NyttBadge.vixla && function () { W.NyttBadge.vixla(+fid); },
        'Taka úr þjónustu / Setja í þjónustu': W.ThjonustuVixl && W.ThjonustuVixl.vixla && function () { W.ThjonustuVixl.vixla(+fid); },
        'Merkja mikilvægt': W.MikilvaegFyrirtaeki && W.MikilvaegFyrirtaeki.vixla && function () { W.MikilvaegFyrirtaeki.vixla(+fid); },
        'Endurnýja': W.Companies && W.Companies.endurnyja && function () { W.Companies.endurnyja(+fid); },
        'Hreyfingaryfirlit': W.HreyfingaryfirlitTakki && W.HreyfingaryfirlitTakki.opna && function () { W.HreyfingaryfirlitTakki.opna(fid); },
        'Eyða': W.FyrirtaekiEyda && W.FyrirtaekiEyda.eyda && function () { W.FyrirtaekiEyda.eyda(+fid); }
      };
      if (a[0] === 'Póstafrit') { var el = sel(m, a[1]); if (el) el.click(); return; }
      var fn = BEINT[a[0]];
      if (typeof fn === 'function' && fid) { try { var r = fn(); if (r && typeof r.catch === 'function') r.catch(function (err) { console.error('[500] valmynd ' + a[0], err); }); } catch (err) { console.error('[500] valmynd ' + a[0], err); } }
      else {
        try { if (W.logProblem) W.logProblem('profill_adgerd_vantar', 'valmynd: ' + a[0] + ' (fid ' + fid + ')', { severity: 'warn' }); } catch (_) {}
        try { if (W.Toast && W.Toast.show) W.Toast.show('Þetta opnaðist ekki — endurhlaðið síðuna og reynið aftur.'); } catch (_) {}
      }
    });
    var fyrsti = v.querySelector('button'); if (fyrsti) fyrsti.focus();
  }

  function smellur(e) {
    var m = e.currentTarget;
    var sk = e.target.closest('#_sks-tabs ._sks-tab');
    if (sk && !m.__p2sks) { var want = sk.getAttribute('data-flipi') === 'ars' ? 'slt' : (sk.getAttribute('data-flipi') === 'slokk' ? 'sk' : 'bk'); if (want === 'slt' && sltFela(m)) return; if (m.getAttribute('data-p2tab') !== want) { m.setAttribute('data-p2tab', want); allt(m, '#p2-flipar button').forEach(function (x) { x.setAttribute('aria-selected', x.getAttribute('data-t') === want ? 'true' : 'false'); }); window.__p2flipi = want; } return; }
    var f = e.target.closest('#p2-flipar button[data-t]');
    if (f) { velja(m, f.getAttribute('data-t')); return; }
    if (e.target.closest('[data-p2="baeta-taeki"]')) { var upp0 = sel(m, '._bulkadd_btn'); if (upp0) upp0.click(); return; }
    var b = e.target.closest('[data-p2]'); if (!b || !m.contains(b)) return;
    var a = b.getAttribute('data-p2');
    /* 29.11.2026 (Agnar: „að opna í gegnum gamalt falið er bull“): hver takki kallar BEINT á fallið sem á aðgerðina.
       Áður var hér „umboð“: leitað að upprunalega takkanum í földu gamla-prófíls-DOM-i (eftir klasa eða texta) og smellt
       á hann — fyndist hann ekki, eða rangur takki, gerðist ekkert og enginn vissi af því (Teikningar, Nesdekk).
       Nú: beint(fn) kallar á fallið; sé það ekki hlaðið segir vantar() notandanum frá og skráir það (logProblem). */
    var fid = window._currentCompanyId;
    var SA = (window.SamskiptiAdgerdir || {})[String(fid)] || {};
    function vantar(af) {
      try { if (window.logProblem) window.logProblem('profill_adgerd_vantar', a + ' (fid ' + fid + ')' + (af ? ' — ' + af : ''), { severity: 'warn' }); } catch (_) {}
      try { if (window.Toast && Toast.show) Toast.show('Þetta opnaðist ekki — endurhlaðið síðuna og reynið aftur.'); } catch (_) {}
    }
    function beint(fn, af) {
      if (typeof fn !== 'function') { vantar(af || 'fallið er ekki hlaðið'); return; }
      try { var r = fn(); if (r && typeof r.catch === 'function') r.catch(function (err) { console.error('[500] ' + a, err); }); }
      catch (err) { console.error('[500] ' + a, err); vantar('villa: ' + ((err && err.message) || err)); }
    }
    var C = window.Companies;
    if (a === 'til') beint(window.App && App.switchView && function () { App.switchView('arsskodun'); }, 'App.switchView');
    else if (a === 'breyta') beint(C && C.openEdit && fid && function () { C.openEdit(+fid); }, 'Companies.openEdit');
    else if (a === 'meira') valmynd(m, b);
    else if (a === 'fleiri') beint(window.Aukanetfong && Aukanetfong.opnaVid && function () { Aukanetfong.opnaVid(b); }, 'Aukanetfong.opnaVid');
    else if (a === 'sam-svara') beint(SA.svara, 'SamskiptiAdgerdir.svara');
    else if (a === 'sam-nyr') beint(SA.nyr, 'SamskiptiAdgerdir.nyr');
    else if (a === 'sam-afgr') beint(SA.afgreida, 'SamskiptiAdgerdir.afgreida');
    else if (a === 'sam-imp') beint((window.SamskiptiMikilvaegt || {})[String(fid)], 'SamskiptiMikilvaegt');
    else if (a === 'sam-saga') { m.classList.add('p2-gam'); beint(SA.saga && function () { SA.saga(); }, 'SamskiptiAdgerdir.saga'); }
    else if (a === 'sam-meira') { m.classList.add('p2-gam'); beint(window.Thett411 && Thett411.samskVixla, 'Thett411.samskVixla'); }
    else if (a === 'sam-sia-opna') { if (window.SamskiptiNetfong && SamskiptiNetfong.vixla) { SamskiptiNetfong.vixla(fid); sig = ''; setTimeout(function () { try { tikk(); } catch (_) {} var so = document.querySelector('#p2-samsk [data-p2="sam-sia-opna"]'); if (so) so.focus({ preventScroll: true }); }, 0); } else vantar('SamskiptiNetfong'); }
    else if (a === 'sam-sia') { if (window.SamskiptiNetfong) { SamskiptiNetfong.velja(fid, b.getAttribute('data-adr') || ''); sig = ''; setTimeout(function () { try { tikk(); } catch (_) {} }, 0); } else vantar('SamskiptiNetfong'); }
    else if (/^sam-tab-/.test(a)) {
      var tb = a.replace('sam-tab-', ''); m.classList.toggle('p2-gam', tb !== 'samtal');
      allt(m, '#p2-samsk .flip button').forEach(function (x) { x.setAttribute('aria-selected', x.getAttribute('data-p2') === a ? 'true' : 'false'); });
      if (tb === 'allt' && SA.saga && !SA.sagaOpin()) SA.saga(true);
    }
    else if (a === 'sam-lesa') samLesa(b.getAttribute('data-eid') || '');
    else if (a === 'sam-svara-eid') {
      var gm = _samLes.gogn[b.getAttribute('data-eid')], pm = gm && gm.m;
      beint(pm && window.ReikningaPostur && ReikningaPostur.replyTo && function () {
        ReikningaPostur.replyTo({ sender_name: pm.sender_name, from: pm.sender_email, subject: pm.subject, body_preview: pm.body_preview || pm.snippet, message_id: pm.message_id, account: pm.account });
      }, 'ReikningaPostur.replyTo');
    }
    else if (a === 'thj-hak') {
      /* Hakið skrifar um 534 (ein skrifleið); taflan endurteiknast af sjálfu sér þegar 450 svarar ud539:uppfaert. */
      var kodi = b.getAttribute('data-kodi'), baeta = b.getAttribute('data-add') === '1';
      if (!kodi || !fid) return;
      var heiti = txt(b.closest('.rad') && b.closest('.rad').querySelector('b')) || kodi;
      if (!window.confirm(baeta ? 'Skrá „' + heiti + '“ í þjónustu hjá okkur?' : 'Taka „' + heiti + '“ úr þjónustu hjá okkur?')) return;
      if (!(window.ThjonustuTakkar && window.ThjonustuTakkar.vixla)) { vantar('ThjonustuTakkar.vixla'); return; }
      b.disabled = true;
      window.ThjonustuTakkar.vixla(+fid, kodi, baeta).then(function (ok) {
        b.disabled = false;
        if (!ok) { alert('Vista mistókst — reyndu aftur.'); return; }
        _hakYfir[kodi] = { v: baeta, t: Date.now() };   // heldur valinu þótt taflan sé endurteiknuð á næstu sekúndum
        b.classList.toggle('a', baeta); b.setAttribute('aria-pressed', String(baeta)); b.setAttribute('data-add', baeta ? '0' : '1');
        if (window.Toast && Toast.show) Toast.show((baeta ? '✓ Skráð í ' : 'Tekið úr ') + heiti.toLowerCase());
      }, function (err) { b.disabled = false; console.error('[500] thj-hak', err); alert('Vista mistókst — reyndu aftur.'); });
    }
    else if (a === 'adrar-baeta') { var op = sel(m, '#_kt450 [data-kt="opna"]'); if (op) { if (op.getAttribute('aria-expanded') !== 'true') op.click(); var k = sel(m, '#_kt450'); if (k) k.scrollIntoView({ block: 'start' }); } }
    else if (a === 'rf') {
      e.preventDefault();
      var rfEl = sel(m, '.co-banner-name [data-rf-opna]'); var firm = (rfEl && rfEl.getAttribute('data-rf-opna')) || txt(b);
      beint(window.RekstrarfelagBadge && RekstrarfelagBadge.opna && function () { RekstrarfelagBadge.opna(firm); }, 'RekstrarfelagBadge.opna');
    }
    else if (a === 'bgr') beint(window.BunadargreiningGluggi && fid && function () { BunadargreiningGluggi.opna(fid); }, 'BunadargreiningGluggi');
    else if (a === 'hrey') beint(window.HreyfingaryfirlitTakki && HreyfingaryfirlitTakki.opna && fid && function () { HreyfingaryfirlitTakki.opna(fid); }, 'HreyfingaryfirlitTakki.opna');
    else if (a === 'mynd-staekka') beint(window.ByggingMynd && ByggingMynd.opnaLjos && lesa(m).mynd && function () { ByggingMynd.opnaLjos(lesa(m).mynd); }, 'ByggingMynd.opnaLjos');
    else if (a === 'mynd-upp') beint(window.ByggingMynd && ByggingMynd.veljaMynd && fid && function () { ByggingMynd.veljaMynd(fid); }, 'ByggingMynd.veljaMynd');
    else if (a === 'opna-teikn') {
      /* Companies.opnaTeikningu skilar ÞEGJANDI ef fyrirtækið er ekki í Companies.list eða FloorPlan vantar — segjum frá í stað þess að þegja. */
      if (!C || typeof C.opnaTeikningu !== 'function' || !window.FloorPlan || typeof FloorPlan.open !== 'function') vantar('Companies.opnaTeikningu / FloorPlan ekki hlaðið');
      else if (!(C.list || []).some(function (x) { return +x.id === +fid; })) vantar('fyrirtækið er ekki í Companies.list');
      else beint(function () { C.opnaTeikningu(+fid); });
    }
    else if (a === 'grein-fast') beint(window.GreiningFaera && GreiningFaera.opnaProfil && fid && function () { GreiningFaera.opnaProfil(+fid); }, 'GreiningFaera.opnaProfil');
    else if (a === 'rymingar') beint(window.BrunaaaetlunTakki && BrunaaaetlunTakki.opnaRymingar && fid && function () { BrunaaaetlunTakki.opnaRymingar(fid); }, 'BrunaaaetlunTakki.opnaRymingar');
    else if (a === 'brunaaaetlun') beint(window.BrunaaaetlunTakki && BrunaaaetlunTakki.opna && fid && function () { BrunaaaetlunTakki.opna(fid); }, 'BrunaaaetlunTakki.opna');
    else if (a === 'opna-gamalt') {
      var bn = sel(m, '.co-banner'); if (bn) { bn.classList.toggle('p2-open'); b.textContent = bn.classList.contains('p2-open') ? 'Fela reitina' : 'Allir reitir'; settBannerStad(m); }
    }
  }

  /* Byggingarupplýsingar (Agnar 19.11.2026): „setja búnaðargreiningarhnappinn inn í byggingarupplýsingar og verður
     síðan allt opið þar þegar búið er að opna greininguna einu sinni“. Stika efst í flipanum með takkanum (umboð á
     #bgr-takki) og samantekt greiningarinnar. Myndaspjaldið 477 sýnir sig líka í flipanum, og allar hæðir eru opnaðar
     sjálfkrafa. Greiningin sjálf er vistuð í grunninum, svo hún stendur þar við hverja heimsókn. Engin skrif héðan. */
  function byggStika(m) {
    /* hnúturinn er settur einu sinni aftast og aldrei færður; CSS `order:8` setur hann efst í flipanum (á undan 9) */
    var st = document.getElementById('p2-bygg');
    if (!st) { st = document.createElement('div'); st.id = 'p2-bygg'; st.className = 'p2-bygg p2-nytt'; st.setAttribute('data-p2t', 'bygg'); }
    if (st.parentNode !== m) m.appendChild(st);
    var til = !!sel(m, '#bgr-takki');
    var und = txt(sel(m, '#_bgm477 [data-bgm="undir"]'));
    var html = '<span class="t">Búnaðargreining</span><span class="u">' + esc(und || (til ? 'Engin greining vistuð enn' : '')) + '</span>' +
      (til ? '<button type="button" class="p2-til p2-gr" data-p2="bgr">' + (und ? 'Opna greininguna' : 'Búnaðargreining') + '</button>' : '');
    if (st.__h !== html) { st.innerHTML = html; st.__h = html; }
    if (m.getAttribute('data-p2tab') === 'bygg') {
      var fl = sel(m, '#_bgm477 [data-bgm="fleiri"]');
      var fid = window._currentCompanyId;
      if (fl && !fl.hidden && fl.getAttribute('aria-expanded') !== 'true' && m.__p2bgmOpid !== fid) { m.__p2bgmOpid = fid; fl.click(); }
    }
  }

  /* Greining fasteignar (sýndarprófíll, patch 451) á gamla bannerinn með heimilisfangs-leitinni — nýi prófíllinn
     felur hann (`.co-banner:not(.p2-open){display:none}`) og þá dettur leitarreiturinn út (Agnar 25.11.2026). Taka
     yfirlagið til baka þegar `#companies-main` ber `gr-sydar`, svo 451 fái óbreytt sitt eigið útlit. Allt afturkræft. */
  function afturkalla(m) {
    if (!m.classList.contains('p2')) return;   // ekkert yfirlag uppi
    m.classList.remove('p2', 'p2-gam');
    m.removeAttribute('data-p2tab');
    var bn = sel(m, '.co-banner'); if (bn) { if (bn.parentNode !== m) m.appendChild(bn); bn.classList.remove('p2-open'); }   /* taktu bannerinn út úr p2-glugg áður en hann er eytt hér fyrir neðan */
    ['p2-haus', 'p2-msimi', 'p2-kpi', 'p2-glugg', 'p2-athug', 'p2-samsk', 'p2-flipar', 'p2-teikn', 'p2-adrar', 'p2-bygg']
      .forEach(function (id) { var o = document.getElementById(id); if (o && o.parentNode) o.parentNode.removeChild(o); });
    allt(m, '[data-p2t]').forEach(function (e) { e.removeAttribute('data-p2t'); });
  }

  function tikk() {
    if (document.hidden) return;
    var m = document.getElementById('companies-main');
    if (!m || !sel(m, '.co-banner') || !sel(m, '.co-banner-name')) return;
    if (m.classList.contains('gr-sydar')) { afturkalla(m); return; }
    stilar();
    if (!m.classList.contains('p2')) m.classList.add('p2');
    byggja(m); merkja(m); samskiptaBox(m); athugasemd(m); endurteikna(m); byggStika(m); settBannerStad(m);
  }

  setInterval(tikk, 600);
  window.Prof2.tikk = tikk;
  /* 462 kallar þetta við hverja barnabreytingu á #companies-main: kafli sem lenti eftir á fékk annars flipamerkið (data-p2t) fyrst á
     næsta tifi og stóð sýnilegur neðst í allt að 600 ms þótt hann ætti heima í öðrum flipa. */
  window.Prof2.merkja = function (m) { if (m && m.classList.contains('p2') && m.getAttribute('data-p2tab')) merkja(m); };
  // 28.11.2026: vinnuform vatnsúðakerfis (539) og þjónustutakkarnir (534) tilkynna breytta stöðu kerfisins → haus/KPI/flipi endurteiknast strax
  // 28.12.2026: þessi fjögur boð koma í hrinu (2–4 á 100 ms) — ein teikning í lok hennar í stað einnar á hvert boð
  var _metaT = 0;
  function endurmeta() { sig = ''; if (!_metaT) _metaT = setTimeout(function () { _metaT = 0; try { tikk(); } catch (_) {} }, 40); }
  document.addEventListener('ud539:uppfaert', endurmeta);
  document.addEventListener('st543:uppfaert', endurmeta);
  document.addEventListener('ne591:uppfaert', endurmeta);
  document.addEventListener('gl593:uppfaert', endurmeta);
})();
