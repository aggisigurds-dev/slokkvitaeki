/* 598 — LETURGÓLF OG SMÁLAGFÆRINGAR á Fyrirtæki í Þjónustu og fyrirtækjaprófíl (30.12.2026)
 *
 * Agnar 29.12.2026 eftir hönnunarúttekt og tvær umferðir af myndum af raunverulegu síðunni: „meinti bara smá fiff, og
 * endurskipulagningu ekki algjörlega nýtt“ · „Nota stóru heroboxes og þjónustuliðina niðri sem þeir voru“ · „já farðu bara
 * vel yfir þetta allt og síðan setja inn“. Stóru spjöldin efst í listanum og flipar prófílsins eru því ÓSNERT.
 *
 * Mælt 29.12.2026 á lifandi síðu (1440 × 900): í listanum voru 748 af 981 textum undir 12 px (9 px × 200), taflan
 * þurfti 1.550 px í 1.160 px gámi og árreitirnir voru 52 × 20 px. Á prófíl Center Hótels Plaza voru 2.768 textar
 * undir 12 px, merkin í póstsögu 1,76:1 og „Laga pörun í Brunahólf“ 2,0:1.
 *
 * Þessi skrá er AÐEINS CSS. Engin virkni breytist, engu er bætt í DOM-ið nema <style>, og 153 er ósnert.
 *  1. Leturgólf 12 px á klösum sem mældust ALLTAF undir 12 px á fjórum síðum (listinn + þrír prófílar). Klasi sem
 *     mældist stundum stærri er ekki á listanum, svo engin regla hér minnkar letur.
 *  2. Taflan í listanum rúmast í gámnum á tölvu (1.160 px við 1.440 px glugga): dálkar þrengdir, ferðanótan 64 px.
 *  3. Árreitirnir fá snertisvæði út fyrir sig (útlitið óbreytt).
 *  4. Kontrast á þremur stöðum og stærri ✕ á viðhengjum.
 */
(() => {
  'use strict';
  if (document.getElementById('_fiff598-css')) return;
  // Tólf auðkenni: eldri reglur í 153, 457 og Stílstjóra bera allt að tíu (mælt 30.12.2026: með fjórum tapaði helmingur reglnanna).
  const N = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(n => ':not(#_f' + n + ')').join('');
  const P = 'html body #companies-main' + N + ' ';
  const L = 'html body #view-arsskodun' + N + ' ';
  const T = 'html[data-viewmode="desktop"]:not(.ars-mini) body:not(.appmode) #view-arsskodun' + N + ' #arsskodun-wrap ';

  // 1 — klasar sem mældust alltaf undir 12 px (29.12.2026)
  const PROFILL = ['a.p2-merki', 'span.p2-plata', 'div.p2-skod small', 'div.p2-merkid small', 'a.chp', 'button.chp', 'span.chips > span',
    'div.flis3 small', 'div.aths > span', 'div.p2-sec', 'a.p2-gmaps', 'div.co-banner-kt > a', 'span.b486-k', 'button._anf-takki > span',
    'button.co-mynd-upp', 'div.co-mynd-hlekkir > a', 'span._bupp-merki', 'span._bupp-eining', 'span._bupp-sjalf', 'button._bupp-flis',
    'button._bupp-teikn', 'a._serupp-l', 'button._serupp-l', 'span._fasteign-gildi', 'button._ba-lina-takki', 'span._bupp-afsl',
    'div.b411-oskrad > b', 'button.b411-meira', 'button.b411-samsk-meira', 'span._smx-sig', 'div._skx-tile > b', 'div._skx-tile > small',
    'div._skx-tile a', 'div._skx-lbl', 'span._ssk-caret', 'span._ssk-note-car', 'div.cfh-h small', 'span.cfh-f > button', 'div.cfh-t',
    'span.ssp-titill', 'span.ssp-undir', 'p.bgm-nota', 'span.ssp-plata', 'span.ssp-merki', 'div.bs-uppruni > a', 'span.bs-sjalf',
    'div.ssp-skilti', 'div.bs-bv-rod small', 'div.bs-uppruni', 'div.ic-lbl', 'span._sks-tlbl > span', 'span._sks-tu', 'div.hsp-tb th',
    'div.b404-skyring b', 'button.b404-valtoggle', 'span.h-last', 'span.h-now', 'span.ut-grp-cnt', 'div.ut-sub > b', 'span.ut-last',
    'span.b404-naest', 'button.ut-verk > span', 'div.ts-kind', 'div.ts-main > small', 'div.ts-amount > small', 'div.ts-row > a',
    'button._vw-topbtn > span', 'div.sk-strip-l', 'div.b403-skyring b', 'span.b403-merki', 'span.mlabel', 'button.sk-month-pill > b',
    'button.b470-bk > b', 'button.sk-doc', 'span.sk-samn-pill', 'button.sk-samn-send', 'button.sk-att-kind', 'button.sk-att-x',
    'span.sk-sub', 'span.b403-pill', 'span.b403-hint', 'div.sk-yr > small', 'span.sk-svc-st', 'button.sk-dfc', 'a.sk-doc',
    'small.b403-mi-nafn', 'span.sk-svc-tag', 'span.sk-svc-pay', 'span.sk-svc-amt', 'button.sk-link-btn', 'span.sk-aaetl-l', 'span.sk-doc',
    'div._dpb-company span', 'span._afsl-title', 'span._afsl-step', 'span._afsl-arrow', 'div._afsl-kh > small', 'div._afsl-still',
    'span.b413-plata', 'div.st-haus small', 'span.st-pill', 'span.st-samt', 'span.st-val > button', 'span.stm', 'div.st-h', 'span.regla',
    'div.st-ft > small', 'div.sr-t > small', 'label.sr-merki', 'div.sr-vh > span', 'span.sr-sj', 'div.sr-undir b', 'div.st-fot > b',
    'span.kt-fylgi-fj', 'span.p2-pl', 'div.co-banner-skyrsla > span', 'span.co-mynd-loftmerki', 'button._fasteign-takki', 'i._uv-tk',
    'div.ssp-medal', 'button.svc-p'];
  const LISTI = ['div._kpi-h', 'div._kpi-s', 'span.arsm-raun', 'div.arsm-more b', 'div.arsm-menu span', 'div.arsm-tags > i',
    'button.arsm-tag > b', 'button.arsm-tag > u', 'div.arsm-head b', 'button.arsm-b > em', 'button.arsm-b > u', 'div.arsm-sec > span',
    'div.arsm-verkf span', 'span._kt', 'span._post', 'a._yr', 'span._mo > span', 'div.off > i', 'div._estcell > i', 'span._mo',
    'div._devs i', 'div._ars-nota3', 'span._st', 'div._tfoot > span'];
  // letur skrifað beint í style-eigind staks (mælt: 55 stök á prófíl, 52 í listanum)
  const PX = ['7', '7.5', '8', '8.5', '9', '9.5', '10', '10.5', '11', '11.5'];
  const innsett = (rot) => PX.map(p => rot + '[style*="font-size:' + p + 'px"],' + rot + '[style*="font-size: ' + p + 'px"]').join(',');

  // 2 — dálkabreiddir töflunnar á tölvu (samtals 1.160 px; áður 1.550)
  // Samtals 1.139; litaröndin (14 px, utan colgroup) og rammar bæta 21 px við (mælt) = 1.160.
  const BREIDD = [28, 172, 58, 146, 58, 58, 58, 58, 57, 150, 48, 40, 36, 140, 32];

  const regl = [
    PROFILL.map(s => P + s).join(',') + '{font-size:12px!important}',
    LISTI.map(s => L + s).join(',') + '{font-size:12px!important}',
    // lág sérhæfni viljandi: regla sem er þegar til og stækkar slíkt stak (t.d. afsláttarflísar í 15 px) heldur áfram að ráða
    innsett(':where(#companies-main) ') + ',' + innsett(':where(#view-arsskodun) ') + '{font-size:12px!important}',

    T + 'table.data-table{width:100%!important;min-width:1150px!important}',
    BREIDD.map((b, i) => T + 'table.data-table > colgroup > col:nth-child(' + (i + 1) + '){width:' + b + 'px!important}').join(''),
    T + 'table.data-table > thead > tr > th,' + T + 'table.data-table > tbody > tr._ars-row > td{min-width:0!important;padding-left:3px!important;padding-right:3px!important}',
    T + 'table.data-table > thead > tr > th{overflow:hidden!important;text-overflow:clip!important}',
    // heimilisfang brotnar milli orða, ekki í miðju orði
    T + 'td._ars-addrcell,' + T + 'td._ars-addrcell *{word-break:normal!important;overflow-wrap:normal!important}',

    // 3 — snertisvæði árreita (52 × 20 → 58 × 44), ósýnilegt
    L + 'a._yr{position:relative}',
    L + 'a._yr::after{content:"";position:absolute;left:-3px;right:-3px;top:-12px;bottom:-12px}',

    // 4 — kontrast og ✕
    // póstmerkin: dökki textinn er settur beint á stakið (313), svo grunnurinn er lýstur í staðinn (1,76:1 → 14:1)
    P + '.c3 .yf .sig span{background:#e6e9ee!important}',
    P + 'a.b403-tengill{color:#b42318!important}',
    L + 'div._tfoot > span{color:#4b5563!important}',
    P + 'button.sk-att-x{min-width:32px!important;min-height:32px!important}'
  ];
  const st = document.createElement('style');
  st.id = '_fiff598-css';
  st.textContent = regl.join('\n');
  document.head.appendChild(st);
})();
