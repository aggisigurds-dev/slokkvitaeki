/* 563-simi-toflur.js — 14.12.2026
 * Listasíður í símaham: breiðu töflurnar klipptu dálka af (upphæð og takkar á „Yfirferð greiðslna"
 * sáust ekki án þess að skruna til hliðar). Hver röð verður að þéttu tveggja–þriggja lína spjaldi:
 * nafnið til vinstri, talan sem máli skiptir til hægri, smáatriðin fyrir neðan.
 *
 *   Fyrirtæki (#view-companies) · Viðskiptavinir · Yfirferð greiðslna · Brunakerfi · gluggar (neðst)
 *
 * Aðeins html[data-viewmode="mobile"]. Tölvu- og töflusýn ósnertar. Aðeins útlit: sömu frumur,
 * sömu takkar og sömu atburðir og áður.
 */
(() => {
  if (document.getElementById('_s563-toflur')) return;

  const M = 'html[data-viewmode="mobile"] ';
  // Gervi-auðkenni: yfir 410/338/353 (allt að fimm) og yfir .view table-reglurnar í mobile.css.
  const P = ':not(#_s563a):not(#_s563b):not(#_s563c):not(#_s563d):not(#_s563e):not(#_s563f)';
  const F = M + '#view-companies ._cl_table';
  // Aðeins listataflan sjálf: aðrar töflur í sömu sýn (skýrsla, sundurliðun) halda sínu útliti.
  const V = M + '#view-vidskiptavinir table._cl_table';
  const G = M + '#view-payrev table:has(> tbody > tr[data-id])';
  const B = M + '#view-brunakerfi table:has(> tbody > tr._bk-row)';

  // Sami rammi á öllum fjórum: tafla → listi, röð → sveigjanleg lína sem brotnar.
  function grunnur(T, RAD) {
    return [
      T + P + '{display:block!important;width:100%!important;overflow:visible!important}',
      T + ' tbody' + P + '{display:block!important}',
      T + ' tbody ' + RAD + P + '{display:flex!important;flex-wrap:wrap!important;align-items:center!important;'
        + 'column-gap:12px!important;row-gap:3px!important;padding:9px 12px!important;'
        + 'border-bottom:1px solid #e2e8f0!important}',
      // Falin röð (leit/sía) á að haldast falin.
      T + ' tbody tr[style*="display: none"]' + P + ',' + T + ' tbody tr[style*="display:none"]' + P
        + '{display:none!important}',
      T + ' tbody ' + RAD + ' > td' + P + '{display:block!important;padding:0!important;border:0!important;'
        + 'white-space:normal!important;text-align:left!important;min-width:0!important;width:auto!important;'
        + 'font-size:13px!important;line-height:1.35!important;color:#475569}',
      // Línuskil milli fyrstu línunnar (nafn + tala) og smáatriðanna.
      T + ' tbody ' + RAD + P + '::after{content:""!important;order:3;flex:0 0 100%;height:0}',
      T + ' tbody ' + RAD + ' > td:nth-child(n)' + P + '{order:4}'
    ];
  }
  // min-content (24.12.2026): nafnið mjókkar aldrei niður fyrir lengsta orðið — áður lá „Starfsgreinafélag" yfir dagsetningunni; nú víkur hún í næstu línu.
  const nafn = (T, RAD, n) => T + ' tbody ' + RAD + ' > td:nth-child(' + n + ')' + P
    + '{order:1!important;flex:1 1 0!important;min-width:min-content!important;max-width:100%!important;overflow-wrap:break-word;font-size:15px!important;font-weight:700!important;color:#0f172a!important}';
  const haegri = (T, RAD, n) => T + ' tbody ' + RAD + ' > td:nth-child(' + n + ')' + P
    + '{order:2!important;flex:0 0 auto!important;text-align:right!important;font-size:14px!important;font-weight:700!important}';
  const rod = (T, RAD, n, o) => T + ' tbody ' + RAD + ' > td:nth-child(' + n + ')' + P + '{order:' + o + '!important}';
  const fela = (T, RAD, n) => T + ' tbody ' + RAD + ' > td:nth-child(' + n + ')' + P + '{display:none!important}';
  const merki = (T, RAD, n, fyrir, eftir) =>
    (fyrir ? T + ' tbody ' + RAD + ' > td:nth-child(' + n + ')' + P + '::before{content:"' + fyrir + '"!important;font-weight:500;color:#64748b}' : '')
    + (eftir ? T + ' tbody ' + RAD + ' > td:nth-child(' + n + ')' + P + '::after{content:"' + eftir + '"!important;font-weight:500;color:#64748b}' : '');
  // Dálkahausinn verður að röð af litlum tökkum svo röðunin haldist.
  const radaHaus = T => [
    T + ' thead' + P + '{display:block!important}',
    T + ' thead tr' + P + '{display:flex!important;flex-wrap:wrap!important;gap:4px!important;padding:6px 8px!important}',
    T + ' thead th' + P + '{display:inline-flex!important;align-items:center!important;min-height:32px!important;'
      + 'padding:0 6px!important;letter-spacing:0!important;border:1px solid #cbd5e1!important;border-radius:8px!important;background:#fff!important;'
      + 'font-size:12px!important;white-space:nowrap!important;width:auto!important;position:static!important}',
    T + ' thead th:last-child' + P + '{display:none!important}'
  ];
  const enginnHaus = T => [T + ' thead' + P + '{display:none!important}'];
  // Yfirlög sem eru ekki .modal: zoom og mörk í einni reglu. Z kemur frá 333 (1 utan síma í Tölvusíðu-ham).
  const Z = 'var(--app-dlg-zoom,1)';
  const BR = 'calc((100vw - 16px) / ' + Z + ')', HA = 'calc((100vh - 32px) / ' + Z + ')';
  // Stærðar- og uppröðunarreglurnar gilda aðeins þar sem glugginn er í raun stækkaður (sími í Tölvusíðu-ham);
  // venjulegur 412 px sími heldur fyrra útliti, annars færu neðstu takkarnir undir botnstikuna.
  const S = 'html[data-viewmode="mobile"][data-dlg-zoom] ';
  const gl = (sel, breidd, haed, mest) => S + sel + P + '{zoom:' + Z + '!important;max-height:' + haed + '!important'
    + (breidd ? ';width:' + breidd + '!important' : '') + (mest ? ';max-width:' + mest + '!important' : '') + '}';

  // 24.12.2026: sömu reglur á venjulegum síma (≤ 760 px); þar stóð fyrsta fyrirtækið 1.184 px neðar en efsta brún.
  const efriFelld = S => [
    S + '#view-arsskodun .b414-grid>.b414-allt' + P + '{display:flex!important;grid-column:1/-1;align-self:start;align-items:center;justify-content:center;height:46px!important;min-height:0!important;border-radius:8px;border:1px solid #6a7589;background:#2b313c;color:#fff;font-size:15px;font-weight:600;cursor:pointer}',
    S + '#view-arsskodun .b414-allt .l' + P + ',' + S + '#view-arsskodun.b414-opid .b414-allt .o' + P + '{display:none!important}',
    S + '#view-arsskodun.b414-opid .b414-allt .l' + P + '{display:inline!important}',
    S + '#view-arsskodun:not(.b414-opid) .b414-k.gull :is(.b414-naesta,.b414-f3)' + P + ',' + S + '#view-arsskodun:not(.b414-opid) .b414-k:not(.gull) .b414-i>:not(.b414-m):not(.b414-t):not(.hn):not(.b414-s)' + P + '{display:none!important}',
    // Felld spjöld eru lægri: neðri hnoðin lentu undir stóru tölunni (útlitsrýni 14.12).
    S + '#view-arsskodun:not(.b414-opid) .b414-k>.b414-i' + P + P + P + '{padding-bottom:18px!important}',

    // Fyrsta fyrirtækið á fyrsta skjá (útlitsrýni 14.12): endurtekningar og mánaðastrimillinn bíða á bak við „Sýna meira".
    // Strimillinn stendur áfram sé mánuður eða „Gleymt" valið, svo virk sía felist aldrei.
    S + '#view-arsskodun:not(.b414-opid) .b414-k.stal' + P + P + P + ',' + S + '#view-arsskodun:not(.b414-opid) ._ars-sub' + P + P + P + ',' + S + '#view-arsskodun:not(.b414-opid) .arsm-sec h2' + P + P + P + '{display:none!important}',
    S + '#view-arsskodun:not(.b414-opid) .b414-top--strim:not(:has(.b414-man button.on:not(.all)))' + P + P + P + '{display:none!important}',
  ];

  const KORT = '#_arsmap-wrapper:has(>#_arsmap-panel:is([style*="display:none"],[style*="display: none"]))';

  const css = [].concat(
    /* ── Fyrirtæki: nafn · næsta skoðun / 🧯 🚒 🚨 alls ─────────────────── */
    grunnur(F, 'tr'), radaHaus(F),
    [nafn(F, 'tr', 1), haegri(F, 'tr', 6), fela(F, 'tr', 7),
      merki(F, 'tr', 2, '🧯 '), merki(F, 'tr', 3, '🚒 '), merki(F, 'tr', 4, '🚨 '), merki(F, 'tr', 5, 'alls '),
      F + ' tbody tr > td:nth-child(6) > *' + P + '{display:inline!important;margin-left:6px!important}',
      F + ' tbody tr > td:nth-child(6) br' + P + '{display:none!important}',
      // Tóm gildi taka ekkert pláss: núll-teljarar faldir; staður án tækja verður ein lína.
      F + ' tbody tr > td._cl-null' + P + '{display:none!important}',
      F + ' tbody tr._cl-tomt > td:nth-child(n+2):nth-child(-n+5)' + P + ',' + F + ' tbody tr._cl-odags > td:nth-child(6)' + P + '{display:none!important}',
      F + ' tbody tr._cl-tomt' + P + '::after{display:none!important}'],

    /* ── Viðskiptavinir: nafn · síðasta heimsókn / kt · sími · tæki ─────── */
    grunnur(V, 'tr'), radaHaus(V),
    [nafn(V, 'tr', 1), haegri(V, 'tr', 5), fela(V, 'tr', 6),
      merki(V, 'tr', 3, '☎ '), merki(V, 'tr', 4, '', ' tæki'),
      V + ' tbody tr > td:nth-child(5) > *' + P + '{display:inline!important;margin-left:6px!important}',
      V + ' tbody tr > td:nth-child(5) br' + P + '{display:none!important}',
      V + ' tbody tr > td._tomt' + P + '{display:none!important}'],

    /* ── Yfirferð greiðslna: nafn · upphæð / númer · dags / máti + takkar ── */
    grunnur(G, 'tr[data-id]'), enginnHaus(G),
    [nafn(G, 'tr[data-id]', 2), haegri(G, 'tr[data-id]', 5),
      G + ' tbody tr[data-id] > td:nth-child(2)' + P + '{flex:0 1 auto!important}',
      rod(G, 'tr[data-id]', 1, 2), rod(G, 'tr[data-id]', 3, 2),
      G + ' tbody tr[data-id] > td:nth-child(1)' + P + ',' + G + ' tbody tr[data-id] > td:nth-child(3)' + P + '{font-size:12px!important;color:#64748b!important}',
      G + ' tbody tr[data-id] > td:nth-child(5)' + P + '{order:3!important;margin-left:auto!important}',
      G + ' tbody tr[data-id]' + P + '::after{order:4!important}',
      G + ' tbody tr[data-id] > td:nth-child(4)' + P + '{order:5!important;flex:1 1 130px!important}',
      G + ' tbody tr[data-id] select' + P + '{width:100%!important;min-height:40px!important;font-size:14px!important}',
      G + ' tbody tr[data-id] > td:nth-child(6)' + P + '{order:6!important;display:flex!important;gap:5px!important;flex:0 0 auto!important}',
      G + ' tbody tr[data-id] button' + P + '{min-height:40px!important;min-width:40px!important;margin:0!important}',
      // Eyða stendur sér svo þumallinn lendi ekki á henni þegar ýtt er á „Fela".
      G + ' tbody tr[data-id] button[data-act="void"]' + P + '{margin-left:14px!important}'],

    /* ── Brunakerfi: nafn · tekjur / heimili / skoðun · síðast · takkar ──── */
    grunnur(B, 'tr._bk-row'), enginnHaus(B),
    [nafn(B, 'tr._bk-row', 1), haegri(B, 'tr._bk-row', 6),
      B + ' tbody tr._bk-row > td:nth-child(2)' + P + '{order:4!important;flex:1 1 0!important}',
      B + ' tbody tr._bk-row > td:nth-child(8)' + P + '{order:5!important;display:flex!important;gap:5px!important;flex:0 0 auto!important}',
      // Önnur línuskil: skoðun · síðast · einingar · skjöl fara á sína línu undir.
      B + ' tbody tr._bk-row' + P + '::before{content:""!important;order:6;flex:0 0 100%;height:0}',
      rod(B, 'tr._bk-row', 4, 7), rod(B, 'tr._bk-row', 5, 8), rod(B, 'tr._bk-row', 3, 9), rod(B, 'tr._bk-row', 7, 10),
      merki(B, 'tr._bk-row', 4, 'Skoðun: '), merki(B, 'tr._bk-row', 5, 'síðast '), merki(B, 'tr._bk-row', 3, '', ' ein.'),
      B + ' tbody tr._bk-row button' + P + '{min-height:38px!important;min-width:40px!important;margin:0!important}',
      B + ' tbody tr._bk-row button:last-child' + P + '{margin-left:12px!important}'],

    /* ── Sniðmátsglugginn (147) stækkar með 333; hæðin má ekki stækka með, þá færi ✕ út fyrir skjáinn ── */
    [M + '#_bk-tplpick._sz-m > div' + P + '{max-height:calc(80vh / var(--app-modal-zoom,1))!important}'],

    /* ── Gluggar: hæð og breidd mega ekki stækka með zoominu, þá færu ✕ og Vista út fyrir skjáinn ── */
    /* ── Dauft letur á miðgráa bandinu efst í listasíðunum (2,2 : 1) ───────── */
    [S + '#view-vidskiptavinir ._cl_subtitle:not(._s409-undir)' + P + ',' + S + '#view-companies ._stada-filter > span:first-child' + P
      + '{color:#eef1f5!important;-webkit-text-fill-color:#eef1f5!important}'],

    // Fljótandi valmyndarhnappurinn (z 9999) lá ofan á titli gluggans (z 9000) og opnaði valmyndina ef ýtt var á titilinn.
    // Birgðagluggarnir tveir bætast við eftir hnappinn, svo systkinareglan nær þeim ekki: þeim er lyft yfir hann.
    [M + '#modal-birgdir-edit.open' + P + ',' + M + '#modal-birgdir-nota.open' + P + '{z-index:10000!important}'],
    [M + '.modal.open ~ #_mnav_btn' + P + '{visibility:hidden!important}'],
    [S + '.modal.open._sz-m > .modal-bd' + P
      + '{max-height:min(calc(92vh - 130px), calc((100vh - var(--sz-top,0px) - var(--sz-bot,0px)) / var(--app-modal-zoom,1) - 160px))!important}',
      gl('#_se-dlg:not(._sz-m) > div', 'min(1080px, ' + BR + ')', HA),
      // 17.12.2026: sé yfirlagið undir stjórn 333 (._sz-m: zoom + rammi milli króms) fyllir kortið rammann — hvorki eigið zoom né vh.
      'html[data-viewmode="mobile"] #_se-dlg._sz-m > div' + P + '{width:min(1080px,100%)!important;max-height:100%!important}',
      // Sölubreyting í síma: nafnið fær eigin línu (kennitölureiturinn krumpaðist saman) og töludálkarnir þrengjast svo lýsingin sjáist.
      S + '#_se-dlg div[style*="2fr 1fr 1fr"]' + P + '{grid-template-columns:1fr 1fr!important}',
      S + '#_se-dlg div[style*="2fr 1fr 1fr"] > div:first-child' + P + '{grid-column:1/-1!important}',
      S + '#_se-lines th' + P + ',' + S + '#_se-lines td' + P + '{padding-left:3px!important;padding-right:3px!important}',
      S + '#_se-lines td:nth-child(2)' + P + ',' + S + '#_se-lines td:nth-child(4)' + P + ',' + S + '#_se-lines td:nth-child(5)' + P + '{width:42px!important}',
      S + '#_se-lines td:nth-child(3)' + P + '{width:72px!important}',
      gl('#_se-cl-ov > div', 'min(480px, ' + BR + ')', 'calc((100vh - 110px) / ' + Z + ')'),
      gl('#_sr-dialog .b49-kassi', 'min(720px, ' + BR + ')', HA),
      gl('.sm-overlay > .sm-modal', '', HA, 'min(720px, ' + BR + ')'),
      gl('._pm_modal > ._pm_modal_box', '', HA, 'min(500px, ' + BR + ')'),
      gl('#bw-verk-ov > .bw-modal', '', HA, BR)],

    /* ── Klipptur texti (útlitsrýni 14.12): nótur, yfirlit og vöruheiti sjást í síma ── */
    [M + '#view-drog .dr2-l3' + P + '{align-items:flex-start!important;color:#4a5361!important}',
      M + '#view-drog .dr2-l3t' + P + '{display:-webkit-box!important;-webkit-line-clamp:6!important;-webkit-box-orient:vertical!important;white-space:normal!important}',
      M + '#view-drog .dr2-l1' + P + '{flex-wrap:wrap!important}',
      M + '#view-drog .dr2-nafn' + P + '{white-space:normal!important;min-width:min(100%,10em)!important}',
      M + '#view-drog .dr2-yfirl' + P + '{flex:1 1 100%!important;max-width:100%!important;white-space:normal!important}',
      M + '#view-drog .dr2-l2 .dr2-pk' + P + '{display:none!important}',
      M + '#view-arsskodun ._ars-nota3' + P + ':not(#_s563g):not(#_s563h):not(#_s563i){-webkit-line-clamp:6!important}',
      M + '#view-arsskodun ._ars-sub' + P + '{white-space:normal!important}',
      M + '#view-sala .pos-tile-name' + P + '{display:block!important;-webkit-line-clamp:unset!important;max-height:none!important;overflow:visible!important;overflow-wrap:anywhere!important}',
      M + '#view-workshop .bw-tile' + P + '{width:118px!important}',
      M + '#view-leidsogn ._lds-due-row [style*="text-overflow"]' + P + '{white-space:normal!important}'],

    /* ── Ársskoðun í töflu: ferðanótan náði út fyrir hægri brún. Nafn- og nótudálkur þrengdir svo hún sjáist öll án
          þess að draga; spjaldasýnin (html.ars-spjold) og lárétta skrunið eru óbreytt. ── */
    (() => {
      const A = 'html[data-viewmode="mobile"][data-dlg-zoom]:not(.ars-spjold) body #view-arsskodun ';
      const dalkur = (nr, klasi, px) => A + 'table.data-table colgroup col:nth-child(' + nr + ')' + P + ',' + A + 'table.data-table thead th:nth-child(' + nr + ')' + P + ',' + A + 'td.' + klasi + P
        + '{width:' + px + 'px!important;min-width:' + px + 'px!important;max-width:' + px + 'px!important}';
      return [
        dalkur(2, '_ars-namecell', 168),
        dalkur(3, '_ars-notacell', 188),
        A + '._ars-nota3' + P + ':not(#_s563g):not(#_s563h):not(#_s563i){width:176px!important;max-width:176px!important;-webkit-line-clamp:8!important}',
      ];
    })(),

    /* ── Ársskoðun: virðiskortin í símanum sýna titil og stóru töluna; aukalínurnar koma með „Sýna allt" (414). ── */
    'html body #view-arsskodun .b414-allt{display:none}',
    ...efriFelld(S),
    '@media (max-width:760px){' + efriFelld(M).join('')
      + M + '#view-arsskodun #ars-main h1' + P + '{font-size:20px!important;line-height:1.2!important}'
      + M + '#view-arsskodun:not(.b414-opid) .b414-k .b414-s' + P + P + P + '{margin-top:0!important}'
      // Leitin fyllir röðina; „Sýna kort" og Númer deila einni línu á meðan kortið er lokað.
      + M + '#view-arsskodun ._ars-filterstrip>#_ars-search' + P + P + '{flex:1 1 100%!important;width:100%!important;max-width:none!important}'
      + M + '#view-arsskodun ' + KORT + P + '{position:relative!important;z-index:2;height:0!important;margin:0!important}'
      + M + '#view-arsskodun ' + KORT + '>div:first-child' + P + '{width:max-content!important;margin:0 0 0 auto!important}'
      + M + '#view-arsskodun ' + KORT + '+#_ars-pnr-row' + P + '{margin:0 0 10px!important;min-height:36px;padding-right:112px!important}}',

    /* ── Snertiflötur þriggja lítilla takka (rýnin 14.12): aðeins flöturinn stækkar, útlitið er eins. Eyða-takkar óbreyttir. ── */
    S + '#view-sala ._pip-btn' + P + '::after{content:"";position:absolute;inset:-18px}',
    // Verkstæðistakkarnir voru 28px af 980 (um 12 punktar á skjá). Þeir fá eigin dálk við nafnið, 108×96.
    S + '#view-workshop .vkm-main' + P + '{grid-template-columns:minmax(0,1fr) auto!important;row-gap:14px!important}',
    S + '#view-workshop .vkm-main>.bw-cinfo' + P + '{grid-column:1/-1!important;grid-row:1!important;width:100%!important;max-width:none!important}',
    S + '#view-workshop .vkm-main>.bw-tiles' + P + '{grid-column:1!important;grid-row:2!important}',
    S + '#view-workshop .vkm-main>.bw-prow' + P + '{grid-column:2!important;grid-row:2!important;align-self:center}',
    S + '#view-workshop .bw-cname-row' + P + '{width:100%!important;max-width:none!important;gap:12px;overflow:visible!important}',
    S + '#view-workshop .bw-cname' + P + '{font-size:28px!important}',
    S + '#view-workshop .bw-cmeta' + P + '{margin-top:-24px!important;width:max-content!important;max-width:100%!important}',
    S + '#view-workshop .bw-cmeta>*' + P + '{font-size:21px!important}',
    S + '#view-workshop .vkm-tools' + P + '{gap:14px!important;margin:0 0 0 auto!important}',
    S + '#view-workshop .bw-edit-verk.vkm-ic' + P + '{width:108px!important;height:106px!important;min-height:106px!important}',
    S + '#view-workshop .bw-edit-verk.vkm-ic svg' + P + '{width:42px!important;height:42px!important}',

    /* ── Söluyfirlit: topp-10 taflan passar í breiddina ─────────────────── */
    [M + '#view-soluyfirlit table' + P + '{display:table!important;width:100%!important}',
      M + '#view-soluyfirlit table th' + P + ',' + M + '#view-soluyfirlit table td' + P
        + '{padding:6px 5px!important;white-space:normal!important}']
  ).join('\n');

  const s = document.createElement('style');
  s.id = '_s563-toflur';
  s.textContent = css;
  (document.head || document.documentElement).appendChild(s);
})();
