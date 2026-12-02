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
  var N = '@media (max-width:900px){';
  var T = S + ' .rf-tblwrap:not(.rf-spjold) ';
  var K = S + ' .rf-tblwrap.rf-spjold ';
  var V4 = S + '[data-rf-thema="v4"] ';
  var LJ = S + ':not([data-rf-thema="v4"]) ';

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
    K + 'tr.rf-bldrow.is-collapsed>td.rf-notacell,' + K + 'tr.rf-bldrow.is-collapsed>td.rf-cnt-cell,' + K + 'tr.rf-bldrow.is-collapsed>td.rf-yh-cell,' + K + 'tr.rf-bldrow.is-collapsed>td.rf-tekjur-cell,' + K + 'tr.rf-bldrow.is-collapsed>td._rf_akcell,' + K + 'tr.rf-bldrow.is-collapsed>td.rf-nextcell,' + K + 'tr.rf-bldrow.is-collapsed>td.rf-actionscell{display:none!important}',
    K + '.rf-bmynd{display:block!important;width:100%!important;height:132px!important;max-height:132px!important;margin:0!important;border:0!important;border-radius:0!important}',
    K + '.rf-bmynd img{width:100%!important;height:100%!important;object-fit:cover!important}',
    K + '.rf-cellinner{display:block!important;min-width:0!important;max-width:100%!important}',
    K + '.rf-bname,' + K + '.rf-bname a{white-space:normal!important;overflow:visible!important;text-overflow:clip!important;font-size:16px!important;line-height:1.3!important}',
    K + '.rf-baddr{display:block!important;white-space:normal!important;overflow:visible!important;text-overflow:clip!important;font-size:14px!important;line-height:1.35!important}',
    K + '.rf-bkt{display:block!important;white-space:normal!important;font-size:13px!important}',
    K + '.rf-bldsum-cell{white-space:normal!important}',
    K + '.rf-sum-chip,' + K + '.rf-sum-next{display:inline-flex!important;margin:2px 6px 2px 0!important;white-space:normal!important}',
    K + '.rf-ybs{flex-wrap:wrap!important;justify-content:flex-start!important;white-space:normal!important}',
    K + 'td.rf-yh-cell{overflow:visible!important}',
    K + 'tr.rf-bldrow.is-collapsed>td.rf-bldsum-cell{display:block!important}',
    K + 'tr.rf-bldrow{background:#fff!important;color:#14233c!important}',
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
