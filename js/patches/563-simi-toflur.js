/* 563-simi-toflur.js — 14.12.2026
 * Listasíður í símaham: breiðu töflurnar klipptu dálka af (upphæð og takkar á „Yfirferð greiðslna"
 * sáust ekki án þess að skruna til hliðar). Hver röð verður að þéttu tveggja–þriggja lína spjaldi:
 * nafnið til vinstri, talan sem máli skiptir til hægri, smáatriðin fyrir neðan.
 *
 *   Fyrirtæki (#view-companies) · Viðskiptavinir · Yfirferð greiðslna · Brunakerfi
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
  const nafn = (T, RAD, n) => T + ' tbody ' + RAD + ' > td:nth-child(' + n + ')' + P
    + '{order:1!important;flex:1 1 0!important;font-size:15px!important;font-weight:700!important;color:#0f172a!important}';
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
      + 'font-size:10.5px!important;white-space:nowrap!important;width:auto!important;position:static!important}',
    T + ' thead th:last-child' + P + '{display:none!important}'
  ];
  const enginnHaus = T => [T + ' thead' + P + '{display:none!important}'];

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
      G + ' tbody tr[data-id] > td:nth-child(1)' + P + ',' + G + ' tbody tr[data-id] > td:nth-child(3)' + P + '{font-size:11.5px!important;color:#64748b!important}',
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
