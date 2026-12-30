/* === 545 — REKSTRARFÉLAG Á SÍMA (01.12.2026) =====================================
 *
 * Agnar, skjáskot af Bolasmiðju (~360–430 px, Brunahólf-þema): byggingaröðin
 * kramdist. Húsmyndin át hálfan skjáinn, nafnið (appelsínugult) og heimilisfangið
 * sköruðust, og jafnar raðir urðu hvítar svo appelsínuguli textinn (#ffb37a á
 * #fff) mældist 1,7:1. Ástæðan er þrenns konar, öll í síma-CSS sem á að víkja
 * hér:
 *   · 175 setur töfluna í min-width:760px undir 640px — dálkarnir (myndardálkur
 *     472px eftir stækkun 01.12) þrengjast undir efnið og textinn flæðir út.
 *   · 175 og 328 frysta fyrsta dálkinn (sticky) með hvítum grunni, svo
 *     heimilisfangið rennur undir nafnið.
 *   · 175 málar jafna nafnfrumu #fbfcfe !important, ofan á appelsínugula
 *     V4-hlekkinn.
 *
 * Það sem breytist, AÐEINS undir 900px (tölva ósnert):
 *   · Tafla heldur náttúrulegri breidd og skrunar lárétt í .rf-tblscroll.
 *     Hver reitur klippist með … — engin skörun.
 *   · Jafnar raðir halda lesanlegum lit: dökk röð + #ffb37a er 6,9:1 á V4,
 *     dökkt letur á ljósum grunni annars staðar (≥7:1).
 *   · Tafla / Kort ofan við listann. Kort = ein bygging á breiddina, mynd
 *     efst, nafn, heimilisfang, kennitala og stöðumerki án láréttrar skrunar.
 *     Valið er sama og „Spjöld“ (Vidmot rf.spjold, 175) — á þjóninn, eitt á
 *     allar vélar. Óvalið = kort á síma, tafla á tölvu (spjoldSjalfgefid).
 *   · Grunn-afsláttur: fellilisti og Breyta staflast, 44px snerting.
 *   · 128px neðst svo EN / Spyrja sérfræðing / spjall / myndavél hylji ekki
 *     síðustu línuna.
 *
 * Snertir hvorki reikninga-OUT, kennitölu né payday. Engin ný vafra-lykill.
 * ========================================================================== */
(() => {
  if (window.__rfSimi545) return;
  window.__rfSimi545 = true;

  var S = 'html body #view-rekstrarfelog#view-rekstrarfelog';
  // 14.12.2026: seinni skilyrðið nær síma í „Tölvusíðu“-ham (980 px breidd) — sjá athugasemd í 175.
  var N = '@media (max-width:900px),(pointer:coarse) and (max-device-width:700px){';
  var T = S + ' .rf-tblwrap:not(.rf-spjold) ';
  var K = S + ' .rf-tblwrap.rf-spjold ';
  var V4 = S + '[data-rf-thema="v4"] ';
  var LJ = S + ':not([data-rf-thema="v4"]) ';

  /* 14.12.2026 (Agnar: „væri til í að fá árs kassana á card view“): árskassarnir á kortinu líta út eins og
     flísarnar í Fyrirtæki í þjónustu (393): málmflís „● 26“ með skýrslu- og reikningspunkti undir.
     Sömu merki, gögn og hlekkir og í töflunni (175 _ymEl) — aðeins útlit. */
  var KA = S + ' .rf-tblwrap.rf-spjold ';
  var YM = KA + '.rf-yb .rf-ym';
  function flis(astand, grunnur, brun, letur, diod) {
    var v = YM + '.rf-ym--' + astand;
    return v + '{background:' + grunnur + '!important;border-color:' + brun + '!important}' +
      v + '::after{color:' + letur + '!important}' + v + '::before{background:' + diod + '!important}';
  }
  var SILFUR = 'linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%)';
  var arskassar = [
    KA + '.rf-ybs{gap:4px!important;justify-content:flex-start!important;align-items:flex-start!important}',
    KA + '.rf-yb{width:auto!important;min-width:0!important;padding:0!important;border:0!important;background:none!important;box-shadow:none!important}',
    KA + '.rf-yb__y{display:none!important}',
    KA + '.rf-yb__mk{display:flex!important;flex-direction:column!important}',
    KA + '.rf-ybs__lab{padding-top:0!important;grid-auto-rows:40px!important;line-height:28px!important}',
    KA + '.rf-ybs__lab:not(:has(span+span)){display:none!important}',
    YM + '{position:relative!important;box-sizing:border-box!important;display:flex!important;align-items:center!important;justify-content:center!important;gap:5px!important;width:46px!important;height:28px!important;margin:0 0 12px!important;padding:0!important;border:1px solid #d7dbe2!important;border-radius:5px!important;background:' + SILFUR + '!important;text-decoration:none!important;overflow:visible!important}',
    YM + '::before{content:"";flex:none;width:6px;height:6px;border-radius:50%;background:#c4cbd5}',
    YM + '::after{content:attr(data-y2);font:700 13px/1 "JetBrains Mono",ui-monospace,monospace;color:#5b6472}',
    YM + '>b{display:none!important}',
    YM + '>u{position:absolute!important;left:50%;top:calc(100% + 3px);transform:translateX(-50%);display:flex!important;gap:4px!important}',
    YM + '>u>i{width:6px!important;height:6px!important}',
    flis('done', 'linear-gradient(145deg,#010d05 0%,#06331a 20%,#0e5a2e 43%,#16783f 53%,#073a1d 74%,#010f06 100%)', 'rgba(52,168,98,.45)', '#fff', '#7fe0a8'),
    flis('hist', 'linear-gradient(145deg,#040d18 0%,#0b2440 20%,#154a7d 43%,#2f7fc9 53%,#0d2b4c 74%,#040d18 100%)', 'rgba(60,120,200,.45)', '#fff', '#a9d0ff'),
    flis('due', 'linear-gradient(145deg,#171001 0%,#3d2b05 20%,#8a6410 43%,#8f6a0c 53%,#5a3f07 74%,#171001 100%)', 'rgba(190,150,60,.5)', '#fff', '#ffe0a0'),
    flis('overdue', 'linear-gradient(145deg,#0d0102 0%,#380506 20%,#6c0d10 43%,#971515 53%,#420607 74%,#100102 100%)', 'rgba(190,32,28,.55)', '#fff', '#ffa3a3'),
  ];

  var css = [
    /* ── Tafla / Kort — sýnilegt á öllum breiddum ── */
    S + ' .rf-sjon{display:inline-flex;align-items:stretch;border-radius:10px;overflow:hidden;border:1px solid rgba(20,40,70,.28);background:#fff;flex:0 0 auto}',
    S + ' .rf-sjon__btn{appearance:none;-webkit-appearance:none;margin:0;border:0;background:transparent;color:#14233c;font:600 14px/1 Poppins,system-ui,sans-serif;min-height:36px;min-width:72px;padding:0 14px;cursor:pointer}',
    S + ' .rf-sjon__btn + .rf-sjon__btn{box-shadow:inset 1px 0 0 rgba(20,40,70,.18)}',
    S + ' .rf-sjon__btn.is-on{background:#0b2d5f;color:#fff}',
    S + ' .rf-sjon__btn:focus-visible{outline:2px solid #ff6702;outline-offset:-2px}',
    V4 + '.rf-sjon{background:rgba(8,20,42,.72);border-color:rgba(150,185,235,.4)}',
    V4 + '.rf-sjon__btn{color:#e7eef8}',
    V4 + '.rf-sjon__btn.is-on{background:#ff6702;color:#fff}',
    /* Gamli „Spjöld"-takkinn heldur smellinum (Vidmot) en sést ekki tvisvar. */
    S + ' button._rf_spjold{position:absolute!important;width:1px!important;height:1px!important;padding:0!important;margin:-1px!important;overflow:hidden!important;clip:rect(0,0,0,0)!important;clip-path:inset(50%)!important;white-space:nowrap!important;border:0!important}',
    /* Kort eru hvít (175). V4 málar töfluhlekki appelsínugula — 1,7:1 á hvítu.
       Dökkt letur á kortinu, á öllum breiddum. */
    S + ' .rf-tblwrap.rf-spjold .rf-bname,' + S + ' .rf-tblwrap.rf-spjold .rf-bname a{color:#14233c!important}',
    S + ' .rf-tblwrap.rf-spjold .rf-baddr{color:#3d516c!important}',
    S + ' .rf-tblwrap.rf-spjold .rf-bkt{color:#526680!important}',

    arskassar.join('\n'),

    N,
    /* Neðri flotstikan (EN, Spyrja sérfræðing, spjall, myndavél) má ekki hylja
       síðustu bygginguna. Sértæknin vinnur 314 (40px) og 339 (48px, fjögur :not(#id)). */
    'html[data-viewmode="mobile"] body #view-rekstrarfelog#view-rekstrarfelog .rf-page.rf-page:not(#_rf545a):not(#_rf545b):not(#_rf545c):not(#_rf545d),' +
      'body.appmode #view-rekstrarfelog#view-rekstrarfelog .rf-page.rf-page:not(#_rf545a):not(#_rf545b):not(#_rf545c):not(#_rf545d),' +
      S + ' .rf-page{padding-bottom:128px!important}',
    S + ' .rfa__body,' + S + ' .rf-buildings{scroll-margin-bottom:128px}',

    /* Grunn-afsláttur: texti, svo fellilisti í fullri breidd, svo Breyta. */
    S + ' ._rfh_col{flex-basis:100%!important;min-width:0!important;max-width:100%!important;box-sizing:border-box!important}',
    S + ' ._rf_profilhaus{max-width:100%!important}',
    S + ' ._rfh_tierlbl{display:grid!important;grid-template-columns:minmax(0,1fr)!important;gap:8px!important;align-items:center!important;width:100%!important;max-width:100%!important;box-sizing:border-box!important}',
    S + ' ._rfh_tiersel{width:100%!important;max-width:100%!important;min-width:0!important;min-height:44px!important;box-sizing:border-box!important}',
    S + ' ._rfh_tieredit{justify-self:start!important;min-height:44px!important;min-width:96px!important;padding:0 16px!important;box-sizing:border-box!important}',

    /* Tafla / Kort undir titlinum, þumalfingur nær yfir. */
    S + ' .rf-build-head{flex-wrap:wrap!important;align-items:center!important}',
    S + ' .rf-sjon{flex:1 1 100%!important;order:3}',
    S + ' .rf-sjon__btn{flex:1 1 0;min-height:44px!important;font-size:15px!important}',

    /* ── TAFLA: náttúruleg breidd, lárétt skrun, engin skörun ── */
    'html[data-viewmode="mobile"] body #view-rekstrarfelog .rf-tblwrap:not(.rf-spjold) .rf-tblscroll:not(#_rf545a):not(#_rf545b),' +
      'body.appmode #view-rekstrarfelog .rf-tblwrap:not(.rf-spjold) .rf-tblscroll:not(#_rf545a):not(#_rf545b),' +
      T + '.rf-tblscroll{overflow-x:auto!important;overflow-y:hidden!important;max-width:100%!important;-webkit-overflow-scrolling:touch;touch-action:pan-x pan-y;overscroll-behavior-x:contain}',
    T + 'table.rf-tbl{display:table!important;table-layout:fixed!important;width:1560px!important;min-width:1560px!important;max-width:none!important}',
    /* 328 frýs fyrsta dálkinn (sticky + hvítur grunnur). Hann víkur: dálkurinn
       á að skruna með töflunni, ekki liggja ofan á heimilisfanginu. */
    'html[data-viewmode="mobile"] body #view-rekstrarfelog .rf-tblwrap:not(.rf-spjold) .rf-tblscroll th:first-child:not(#_rf545a):not(#_rf545b),' +
      'html[data-viewmode="mobile"] body #view-rekstrarfelog .rf-tblwrap:not(.rf-spjold) .rf-tblscroll td.rf-cellname:not(#_rf545a):not(#_rf545b),' +
      'body.appmode #view-rekstrarfelog .rf-tblwrap:not(.rf-spjold) .rf-tblscroll td.rf-cellname:not(#_rf545a):not(#_rf545b),' +
      T + 'th:first-child,' + T + 'td.rf-cellname{position:static!important;left:auto!important;z-index:auto!important;box-shadow:none!important}',
    T + 'td,' + T + 'th{overflow:hidden!important;text-overflow:ellipsis!important;vertical-align:middle!important}',
    T + '.rf-cellinner,' + T + '.rf-nameid{min-width:0!important;max-width:100%!important;overflow:hidden!important}',
    T + '.rf-bname,' + T + '.rf-baddr,' + T + '.rf-bkt,' + T + '.rf-bmeta{display:block!important;max-width:100%!important;overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important}',

    /* Lesanlegar raðir. Appelsínugult á hvítu er 1,7:1 — það má ekki koma aftur. */
    V4 + '.rf-tblwrap:not(.rf-spjold) .rf-tbl tbody tr{background:#0e2748!important}',
    V4 + '.rf-tblwrap:not(.rf-spjold) .rf-tbl tbody tr:nth-child(even){background:#16365f!important}',
    V4 + '.rf-tblwrap:not(.rf-spjold) .rf-tbl tbody td,' +
      V4 + '.rf-tblwrap:not(.rf-spjold) .rf-tbl tbody td.rf-cellname{background:transparent!important;color:#e7eef8!important}',
    V4 + '.rf-tblwrap:not(.rf-spjold) .rf-bname,' +
      V4 + '.rf-tblwrap:not(.rf-spjold) .rf-bname a{color:#ffb37a!important}',
    V4 + '.rf-tblwrap:not(.rf-spjold) .rf-baddr{color:#d5e4f7!important}',
    V4 + '.rf-tblwrap:not(.rf-spjold) .rf-bkt,' +
      V4 + '.rf-tblwrap:not(.rf-spjold) .rf-bnr{color:#c5d4ea!important}',
    LJ + '.rf-tblwrap:not(.rf-spjold) .rf-tbl tbody tr{background:#fff!important}',
    LJ + '.rf-tblwrap:not(.rf-spjold) .rf-tbl tbody tr:nth-child(even){background:#f3f6fb!important}',
    LJ + '.rf-tblwrap:not(.rf-spjold) .rf-tbl tbody td.rf-cellname{background:transparent!important}',
    LJ + '.rf-tblwrap:not(.rf-spjold) .rf-bname,' +
      LJ + '.rf-tblwrap:not(.rf-spjold) .rf-bname a{color:#14233c!important}',
    LJ + '.rf-tblwrap:not(.rf-spjold) .rf-baddr{color:#3d516c!important}',
    LJ + '.rf-tblwrap:not(.rf-spjold) .rf-bkt{color:#526680!important}',

    /* ── KORT: ein bygging, full breidd, ekkert lárétt skrun ── */
    'html[data-viewmode="mobile"] body #view-rekstrarfelog .rf-tblwrap.rf-spjold .rf-tblscroll:not(#_rf545a):not(#_rf545b),' +
      'body.appmode #view-rekstrarfelog .rf-tblwrap.rf-spjold .rf-tblscroll:not(#_rf545a):not(#_rf545b),' +
      K + '.rf-tblscroll{overflow-x:hidden!important;overflow-y:visible!important;max-width:100%!important}',
    K + 'table.rf-tbl{display:block!important;width:100%!important;min-width:0!important;max-width:100%!important;table-layout:auto!important}',
    K + 'table.rf-tbl>thead,' + K + 'table.rf-tbl>colgroup{display:none!important}',
    K + 'table.rf-tbl>tbody{display:flex!important;flex-direction:column!important;gap:12px!important;padding:12px!important;width:100%!important;box-sizing:border-box!important}',
    K + 'tr.rf-bldrow{display:flex!important;flex-direction:column!important;width:100%!important;min-width:0!important;max-width:100%!important;box-sizing:border-box!important;border:1px solid #dce5ef!important;border-radius:12px!important;overflow:hidden!important;position:relative!important}',
    K + 'tr.rf-bldrow>td{display:block!important;position:static!important;width:100%!important;min-width:0!important;max-width:100%!important;box-sizing:border-box!important;overflow:hidden!important;white-space:normal!important;text-align:left!important}',
    /* display:block hér að ofan vinnur 175 sem felur smáatriði á samanbrotnu spjaldi.
       Nafn, heimilisfang og samantekt standa; nóta, árin og aðgerðir bíða þar til ▸. */
    K + 'tr.rf-bldrow.is-collapsed>td.rf-notacell,' + K + 'tr.rf-bldrow.is-collapsed>td.rf-cnt-cell,' + K + 'tr.rf-bldrow.is-collapsed>td.rf-tekjur-cell,' + K + 'tr.rf-bldrow.is-collapsed>td._rf_akcell,' + K + 'tr.rf-bldrow.is-collapsed>td.rf-nextcell,' + K + 'tr.rf-bldrow.is-collapsed>td.rf-actionscell{display:none!important}',
    /* 14.12.2026 (Agnar: „þjappa muuuuun betur“): myndin er smámynd við hliðina á nafninu, ekki borði yfir kortið. */
    K + '.rf-bmynd{display:flex!important;align-items:center!important;justify-content:center!important;width:92px!important;height:74px!important;max-height:74px!important;margin:10px 0 6px 10px!important;border:0!important;border-radius:8px!important;overflow:hidden!important}',
    K + '.rf-bmynd img{width:100%!important;height:100%!important;object-fit:cover!important}',
    K + '.rf-cellinner{display:grid!important;grid-template-columns:auto auto minmax(0,1fr)!important;align-items:start!important;gap:0!important;min-width:0!important;max-width:100%!important}',
    K + '.rf-cellinner>.rf-bmynd{grid-column:1!important}',
    K + '.rf-cellinner>.rf-bldtoggle{grid-column:2!important;min-width:34px!important;min-height:44px!important;margin:6px 0 0!important;padding:0!important;font-size:20px!important}',
    K + '.rf-cellinner>.rf-nameid{grid-column:3!important;padding:9px 10px 4px 0!important}',
    K + '.rf-bname,' + K + '.rf-bname a{white-space:normal!important;overflow:visible!important;text-overflow:clip!important;font-size:16px!important;line-height:1.3!important}',
    K + '.rf-baddr{display:block!important;white-space:normal!important;overflow:visible!important;text-overflow:clip!important;font-size:14px!important;line-height:1.35!important}',
    K + '.rf-bkt{display:block!important;white-space:normal!important;font-size:13px!important}',
    K + '.rf-bldsum-cell{white-space:normal!important}',
    K + '.rf-sum-chip,' + K + '.rf-sum-next{display:inline-flex!important;margin:2px 6px 2px 0!important;white-space:normal!important}',
    K + '.rf-ybs{flex-wrap:wrap!important;justify-content:flex-start!important;white-space:normal!important}',
    K + 'td.rf-yh-cell{overflow:visible!important}',
    K + 'tr.rf-bldrow.is-collapsed>td.rf-bldsum-cell{display:block!important}',
    K + 'tr.rf-bldrow{background:#fff!important;color:#14233c!important}',
    /* Ein röð = nafn; svo tækin og tekjurnar hlið við hlið; svo árskassarnir með næstu skoðun og skjölum. */
    K + 'tr.rf-bldrow{flex-direction:row!important;flex-wrap:wrap!important;align-items:center!important;column-gap:6px!important;padding-bottom:4px!important}',
    /* Leitin í byggingum felur raðir með display:none — reglan hér að ofan mátti ekki yfirskrifa það. */
    K + 'tr.rf-bldrow[style*="none"]{display:none!important}',
    K + 'tr.rf-bldrow>td{padding:2px 10px!important}',
    K + 'tr.rf-bldrow>td.rf-cellname{order:1;flex:0 0 100%!important;padding:0!important}',
    K + 'tr.rf-bldrow>td.rf-notacell{order:2;flex:0 0 100%!important}',
    K + 'tr.rf-bldrow>td.rf-notacell input{min-height:30px!important;height:30px!important;font-size:13px!important}',
    K + 'tr.rf-bldrow>td.rf-bldsum-cell{order:3;flex:1 1 90px!important;width:auto!important}',
    K + 'tr.rf-bldrow:not(.is-collapsed)>td.rf-bldsum-cell{display:none!important}',
    K + 'tr.rf-bldrow>td.rf-cnt-cell{order:4;flex:0 0 auto!important;width:auto!important}',
    K + 'tr.rf-bldrow>td.rf-tekjur-cell{order:5;flex:1 1 80px!important;width:auto!important;align-self:flex-start!important;text-align:right!important}',
    K + 'tr.rf-bldrow>td.rf-tekjur-cell::before{content:attr(data-y) " tekjur";display:block;font:600 11px/1.4 Poppins,system-ui,sans-serif;color:#8a5a10}',
    K + '.rf-tek__lines:not(:has(>*+*)){display:none!important}',
    /* Þjónusta án upphæðar á ekki að taka línu á þjappaða kortinu. */
    K + '.rf-tek__lines>.mut{display:none!important}',
    K + '.rf-tek__a:empty{display:none!important}',
    K + 'tr.rf-bldrow:not(.is-collapsed)::after{content:"";order:6;flex:0 0 100%}',
    K + 'tr.rf-bldrow>td.rf-yh-cell{order:7;flex:0 0 auto!important;width:auto!important;padding-top:6px!important}',
    K + 'tr.rf-bldrow.is-collapsed>td.rf-yh-cell{margin-left:auto!important}',
    K + 'tr.rf-bldrow>td.rf-nextcell{order:8;flex:0 0 auto!important;width:auto!important;padding-left:4px!important;padding-right:4px!important}',
    K + 'tr.rf-bldrow>td.rf-actionscell{order:9;flex:1 1 auto!important;width:auto!important;text-align:right!important;white-space:nowrap!important}',
    K + 'tr.rf-bldrow>td.rf-actionscell a{display:inline-block!important;padding:7px 4px!important;font-size:13px!important}',
    /* ── 14.12.2026 (Agnar, fimm skjáskot: „layoutið er bara hræðilegt“) ── */
    /* Tekjukortin héngu skökk til hægri við merkin: merkin í sinni línu, kortin hlið við hlið í fullri breidd. */
    S + ' .rf-chiprow .rf-goldrow{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;flex:1 1 100%!important;width:100%!important;margin:0!important;gap:8px!important}',
    S + ' .rf-chiprow .rf-goldrow .rf-gold{min-width:0!important;width:auto!important;margin:0!important}',
    /* Fliparnir fimm komast fyrir án þess að skerast af (raðirnar sjálfar brotna í 339). */
    S + ' ._rf_tabs button{padding-left:8px!important;padding-right:8px!important;gap:4px!important}',
    /* Tafla: lítil mynd og nafn í tveimur línum, svo nótan og tækjafjöldinn sjáist við hliðina án þess að skruna. */
    T + 'table.rf-tbl{width:1300px!important;min-width:1300px!important}',
    T + 'table.rf-tbl>colgroup>col:first-child{width:300px!important}',
    T + 'table.rf-tbl>colgroup>col:nth-child(2){width:56px!important}',
    T + '.rf-bmynd{width:64px!important;height:52px!important;min-width:64px!important;flex:0 0 64px!important}',
    T + '.rf-cellinner{gap:6px!important}',
    T + '.rf-bname,' + T + '.rf-bname a{white-space:normal!important;font-size:13.5px!important;line-height:1.25!important}',
    T + '.rf-baddr{font-size:12px!important}',
    '}',

    '@media print{' + S + ' .rf-sjon{display:none!important}}'
  ].join('\n');

  var st = document.createElement('style');
  st.id = '_rf-simi-545';
  st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  function syna(head) {
    var scope = head.closest('._rf_body') || head.parentElement;
    var gamall = scope && scope.querySelector('button._rf_spjold');
    var kort = !!(gamall && gamall.classList.contains('is-on'));
    if (gamall) {
      gamall.setAttribute('aria-hidden', 'true');
      gamall.tabIndex = -1;
    }
    var bar = head.querySelector('.rf-sjon');
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'rf-sjon';
      bar.setAttribute('role', 'group');
      bar.setAttribute('aria-label', 'Sýn bygginga');
      var tafla = document.createElement('button');
      tafla.type = 'button';
      tafla.className = 'rf-sjon__btn';
      tafla.setAttribute('data-sjon', 'tafla');
      tafla.textContent = 'Tafla';
      var kortBtn = document.createElement('button');
      kortBtn.type = 'button';
      kortBtn.className = 'rf-sjon__btn';
      kortBtn.setAttribute('data-sjon', 'kort');
      kortBtn.textContent = 'Kort';
      bar.appendChild(tafla);
      bar.appendChild(kortBtn);
      var add = head.querySelector('._rf_addb');
      if (add) head.insertBefore(bar, add);
      else head.appendChild(bar);
      bar.addEventListener('click', function (e) {
        var b = e.target && e.target.closest ? e.target.closest('button[data-sjon]') : null;
        if (!b) return;
        e.preventDefault();
        e.stopPropagation();
        var vilKort = b.getAttribute('data-sjon') === 'kort';
        var rot = head.closest('._rf_body') || head.parentElement;
        var btn = rot && rot.querySelector('button._rf_spjold');
        var er = !!(btn && btn.classList.contains('is-on'));
        if (btn && er !== vilKort) btn.click();
      });
    }
    bar.querySelectorAll('button[data-sjon]').forEach(function (b) {
      var on = (b.getAttribute('data-sjon') === 'kort') === kort;
      if (b.classList.contains('is-on') !== on) b.classList.toggle('is-on', on);
      if (b.getAttribute('aria-pressed') !== (on ? 'true' : 'false')) b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  var raf = 0;
  function skanna() {
    var v = document.getElementById('view-rekstrarfelog');
    if (!v) return;
    v.querySelectorAll('.rf-build-head').forEach(syna);
  }
  function seint() {
    if (raf) return;
    raf = requestAnimationFrame(function () { raf = 0; skanna(); });
  }

  function vakta() {
    var v = document.getElementById('view-rekstrarfelog');
    if (!v || v.__rf545vakt) { seint(); return; }
    v.__rf545vakt = true;
    try {
      new MutationObserver(seint).observe(v, { childList: true, subtree: true });
    } catch (_) {}
    seint();
  }

  document.addEventListener('view-shown', vakta);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', vakta);
  else vakta();
  setTimeout(vakta, 400);
  setTimeout(vakta, 1600);
})();
