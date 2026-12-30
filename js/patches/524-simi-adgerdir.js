/* 524 — sími: fljótandi takkar mega ekki liggja á aðaltökkum, kanban staflast.
 *
 * Mælt 23.11.2026 (390 px): „Spyrja sérfræðing“, EN, spjall og myndavél sitja
 * neðst (z-index þúsundir) ofan á föstum „ÁFRAM“-stiku sölu (#pos-checkout,
 * z-index 60). Patch 329 lyfti QR upp fyrir stikuna, en 366 skrifar bottom
 * aftur í 12 px með inline !important. Hér er hæð föstrar botnstiku mæld og
 * staflinn settur fyrir ofan hana.
 *
 * Afgreiðslu-kanban: 78 staflar dálkum undir 900 px, en 340 þvingar
 * min-width 680 px og þrjá 220 px dálka, svo á 390 px gægist „Í VINN…“ út
 * fyrir skjáinn. Undir 700 px staflast dálkarnir.
 *
 * 17.12.2026 (mælt 390 px): 337 (eldri, 30.08.2026) heldur ÁFRAM að setja
 * `.cw-col{flex:0 0 280px;height:100%}` og `.cw-col-scroll{flex:1 1 auto;
 * overflow-y:auto}` fyrir sína eigin hönnun — dálkar sem PANNA hlið við hlið.
 * Sú hönnun er aldrei virk lengur (undirliggjandi `[style*="…1fr 1fr 1fr"]`
 * passar ekki eftir að staflaKanban hér skrifar `1fr` eitt og sér), en
 * reglurnar hennar standa samt eftir með FJÓRUM gervi-:not(#falsID) sem gefa
 * þeim meiri sértækni en nokkurt venjulegt stílblað hér getur unnið á.
 * Niðurstaðan: `.cw-col-scroll` fastlæst í flex:1 inni í `.cw-col` sem er
 * `height:100%` af `auto`-foreldri — hringlaga útreikningur sem Chrome jafnar
 * út í þrjú JÖFN spjöld (201px, sama tala óháð fjölda verka) í stað þess að
 * hvert spjald fái sína réttu hæð. Aðeins JS-inline !important (staflaKanban)
 * vinnur á þessu — bætt við hér fyrir `.cw-col` og `.cw-col-scroll`.
 *
 * Aðeins ≤768 / ≤700. Borðtölva ósnert. 153/187 ósnert.
 */
(function () {
  'use strict';
  if (window.__simiAdgerdir524) return;
  window.__simiAdgerdir524 = true;

  var CSS = [
    '@media (max-width:700px){',
    'html body #view-counter#view-counter#view-counter > div[style*="grid-template-columns"],',
    'html body #view-counter#view-counter#view-counter [data-pe-kanban]{',
    'grid-template-columns:1fr !important;min-width:0 !important;width:100% !important;',
    'max-width:100% !important;overflow-x:hidden !important;height:auto !important;',
    'max-height:none !important}',
    'html body #view-counter#view-counter#view-counter .cw-col{min-width:0 !important;width:100% !important}',
    '}',
    '@media (max-width:768px){',
    'html body #view-field.active .field-col{max-height:70vh !important;overflow-y:auto !important}',
    'html body #view-field.active #_mis-list{max-height:70vh;overflow-y:auto}',
    '}'
  ].join('');

  var st = document.createElement('style');
  st.id = '_simi-adgerdir-524';
  st.textContent = CSS;
  document.head.appendChild(st);

  var SNERT = [];
  function snerta(el) {
    if (SNERT.indexOf(el) < 0) SNERT.push(el);
  }
  function hreinsa() {
    SNERT.forEach(function (el) {
      ['bottom', 'top', 'left', 'right', 'transform', 'max-width', 'position'].forEach(function (p) {
        el.style.removeProperty(p);
      });
    });
    SNERT = [];
  }

  function stikaHaed() {
    var ids = ['pos-checkout', '_app-nav'];
    var h = 0;
    for (var i = 0; i < ids.length; i++) {
      var el = document.getElementById(ids[i]);
      if (!el || !el.isConnected) continue;
      var cs = getComputedStyle(el);
      if (cs.position !== 'fixed' || cs.display === 'none' || cs.visibility === 'hidden') continue;
      var r = el.getBoundingClientRect();
      if (r.height < 8 || r.width < window.innerWidth * 0.6) continue;
      if (r.bottom < window.innerHeight - 8) continue;
      h = Math.max(h, Math.round(r.height));
    }
    return h;
  }

  function synilegt(el) {
    if (!el) return false;
    var cs = getComputedStyle(el);
    return cs.display !== 'none' && cs.visibility !== 'hidden';
  }

  var KANBAN = [];
  function staflaKanban() {
    var nodes = document.querySelectorAll('#view-counter [data-pe-kanban], #view-counter > div[style*="grid-template-columns"], #view-counter .cw-col, #view-counter .cw-col-scroll');
    if (window.innerWidth > 700) {
      KANBAN.forEach(function (el) {
        ['grid-template-columns', 'min-width', 'width', 'max-width', 'overflow-x', 'height', 'padding-bottom', 'box-sizing', 'flex', 'overflow-y', 'max-height', 'grid-auto-rows'].forEach(function (p) {
          el.style.removeProperty(p);
        });
      });
      KANBAN = [];
      return;
    }
    // 340 skrifar min-width:680px !important aftur á blaðinu (t=1200). Inline
    // !important vinnur það, svo dálkarnir staflast á mjórri skjá.
    nodes.forEach(function (el) {
      if (KANBAN.indexOf(el) < 0) KANBAN.push(el);
      // 17.12.2026 (mælt 390 px): .cw-col-scroll er eigið barn, ekki fangað í
      // querySelectorAll-strengnum hér að ofan fyrr en nú — sett sér, ekki í
      // sömu grein og .cw-col (min-width/width/max-width eiga ekki við hana).
      if (el.classList.contains('cw-col-scroll')) {
        // 337 (horizontal-pan hönnun, eldri) heldur henni flex:1 1 auto +
        // overflow-y:auto með fjórum :not(#falsID) sértækni-brellum sem vinna
        // allar venjulegar stílblaðsreglur. Staflað borð (524, þessi skrá) er
        // YNGRA og vill að hvert spjald vaxi að eigin innihaldi á síðu sem
        // skrunar sjálf — annars klemmist flex:1 ofan í núll/24px innri kassa
        // og sýnir hálft-sýnilegt kort (mælt: Móttekin OG Tilbúin bæði föst í
        // nákvæmlega sömu 201px óháð fjölda verka). Aðeins inline !important
        // vinnur sértækni-brelluna.
        el.style.setProperty('flex', 'none', 'important');
        el.style.setProperty('overflow-y', 'visible', 'important');
        el.style.setProperty('max-height', 'none', 'important');
        return;
      }
      el.style.setProperty('min-width', '0', 'important');
      el.style.setProperty('width', '100%', 'important');
      el.style.setProperty('max-width', '100%', 'important');
      if (el.classList.contains('cw-col')) {
        // 24.12.2026: bilið er fyrir dokkina og á því aðeins við NEÐSTA dálkinn — hinir skildu eftir 132 px auðn á milli sín.
        el.style.setProperty('padding-bottom', el.nextElementSibling ? '0px' : '132px', 'important');
        el.style.setProperty('box-sizing', 'border-box', 'important');
        // Sama 337-árekstur: .cw-col fær þar flex:0 0 280px + height:100% —
        // réttmætt þegar dálkarnir panna hlið við hlið, rangt þegar þeir
        // staflast. height:100% af auto-foreldri leysist í hringlaga
        // reikning sem browsers jafna út í þriðjunga af handahófi.
        el.style.setProperty('flex', '0 1 auto', 'important');
        el.style.setProperty('height', 'auto', 'important');
        // height:auto eitt og sér DUGAR EKKI — grind-hlutir teygjast sjálfgefið
        // (align-self:normal reiknast sem stretch) til að fylla línuna þegar
        // hæðin er „auto", svo spjaldið helst klemmt í röðarhæðinni þrátt
        // fyrir þetta. align-self:start slekkur á teygjunni svo spjaldið fái
        // nákvæmlega sína eigin innihaldshæð (mælt: 201px → 235px fyrir eitt
        // verk, hinar raðirnar hækka eftir sínum eigin fjölda).
        el.style.setProperty('align-self', 'start', 'important');
        return;
      }
      el.style.setProperty('grid-template-columns', '1fr', 'important');
      el.style.setProperty('overflow-x', 'hidden', 'important');
      el.style.setProperty('height', 'auto', 'important');
      // 30.12.2026: view-ið er flex-dálkur og kreisti borðið í skjáhæð (561 px, innihald 3.351), svo dálkarnir lögðust hvor ofan á annan.
      el.style.setProperty('flex', 'none', 'important');
      el.style.setProperty('grid-auto-rows', 'max-content', 'important');
    });
  }

  function lyfta() {
    staflaKanban();
    var app = document.body && document.body.classList.contains('appmode');
    var h = document.documentElement;
    // 528 á dokkina á síma (venjulegur flipi og app). Ekki slíta takkana út aftur.
    if (!app && (h.classList.contains('slokk-phone-dev') || h.getAttribute('data-viewmode') === 'mobile' || (window.innerWidth || 0) <= 900)) return;
    // Tölvusíðu-hamur á S26 er ~980 px — þar má bólan samt ekki liggja á stikunni.
    if (window.innerWidth > 768 && !app) { hreinsa(); return; }
    var h = stikaHaed();
    var grunn = h + 12;
    // Spjallið til vinstri í appi svo það hylji ekki upphæðir og hægri flipa.
    var haegri = app ? ['#qr-fab'] : ['#qr-fab', '#_ad-fab'];
    var b = grunn;
    haegri.forEach(function (sel) {
      var el = document.querySelector(sel);
      if (!synilegt(el)) return;
      snerta(el);
      el.style.setProperty('position', 'fixed', 'important');
      el.style.setProperty('right', '12px', 'important');
      el.style.setProperty('left', 'auto', 'important');
      el.style.setProperty('top', 'auto', 'important');
      el.style.setProperty('bottom', b + 'px', 'important');
      b += (el.offsetHeight || 52) + 8;
    });
    if (app) {
      var spjall = document.getElementById('_ad-fab');
      var sa0 = document.querySelector('.sa494');
      var yfir = grunn + (synilegt(sa0) ? (sa0.offsetHeight || 36) + 10 : 0);
      if (synilegt(spjall)) {
        snerta(spjall);
        spjall.style.setProperty('position', 'fixed', 'important');
        spjall.style.setProperty('left', '12px', 'important');
        spjall.style.setProperty('right', 'auto', 'important');
        spjall.style.setProperty('top', 'auto', 'important');
        spjall.style.setProperty('bottom', yfir + 'px', 'important');
      }
    }
    var en = document.getElementById('_slokk_langbtn');
    var vinstri = grunn;
    if (synilegt(en)) {
      snerta(en);
      en.style.setProperty('position', 'fixed', 'important');
      en.style.setProperty('left', '12px', 'important');
      en.style.setProperty('right', 'auto', 'important');
      en.style.setProperty('top', 'auto', 'important');
      en.style.setProperty('transform', 'none', 'important');
      en.style.setProperty('bottom', vinstri + 'px', 'important');
      vinstri += (en.offsetHeight || 44) + 8;
    }
    var sa = document.querySelector('.sa494');
    if (synilegt(sa)) {
      snerta(sa);
      sa.style.setProperty('left', '12px', 'important');
      sa.style.setProperty('right', 'auto', 'important');
      sa.style.setProperty('top', 'auto', 'important');
      sa.style.setProperty('bottom', vinstri + 'px', 'important');
      sa.style.setProperty('max-width', 'calc(100% - 84px)', 'important');
    }
  }

  var t = null;
  function seinkad() { clearTimeout(t); t = setTimeout(lyfta, 80); }
  window.addEventListener('resize', seinkad);
  window.addEventListener('hashchange', seinkad);
  document.addEventListener('view-shown', seinkad);
  if (document.body) {
    try { new MutationObserver(seinkad).observe(document.body, { childList: true, subtree: true }); } catch (_) {}
  }
  seinkad();
  setInterval(lyfta, 1000);

  function merkja() {
    var active = document.querySelector('.view.active');
    document.querySelectorAll('.view').forEach(function (v) {
      if (v === active) v.setAttribute('role', 'main');
      else if (v.getAttribute('role') === 'main') v.removeAttribute('role');
    });
  }
  document.addEventListener('view-shown', merkja);
  document.addEventListener('DOMContentLoaded', merkja);
  setTimeout(merkja, 600);
  setTimeout(merkja, 2000);
})();
