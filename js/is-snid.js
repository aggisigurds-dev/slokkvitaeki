/* === ÁRTÖL OG TALNASNIÐ Á EINUM STAÐ (24.12.2026) =========================
 * Hlaðið í index.html (appið), gatt/, gatt-admin/, kunnaskra.html og fenrir.html.
 *
 * Ar: dálkar, síur og reitir sem sýna „líðandi ár og árin á undan" spyrja hér í stað þess að telja upp ártöl. Föst
 * upptalning (2023–2026) sýndi rangt ár eða gleymdi nýju ári 1. janúar. Ísland er á UTC allt árið, svo árið er lesið
 * þannig, óháð tímabelti tækisins.
 *   Ar.nu()        → líðandi ár, t.d. 2026
 *   Ar.sidustu(4)  → [2023, 2024, 2025, 2026] (elsta fyrst, líðandi ár síðast)
 *   Ar.kassar()    → árskassarnir fjórir: enda á líðandi ári, en í desember á næsta ári (28.12.2026: 2024–2027). Þeir standa því
 *                    óbreyttir á gamlárskvöld. AÐEINS til að teikna: talningar, stöður og síur lesa Ar.nu(), aldrei „síðasta
 *                    kassann". Sami gluggi er í netlify/functions/_gatt-years.cjs. Sjá docs/ARAMOT-2027-AAETLUN.md.
 *
 * isTala: 12298 → „12.298", 2001.2 → „2.001,2". Reiknað hér en ekki með toLocaleString('is-IS'), sem fellur þegjandi í
 * enskt snið („12,298") í vöfrum án íslensku. Appið sjálft ver sig líka með 379; hinar síðurnar hlaða honum ekki.
 * ========================================================================== */
(function (w) {
  'use strict';
  function nu() { return new Date().getUTCFullYear(); }
  function sidustu(fjoldi) {
    var a = nu(), ut = [];
    for (var i = fjoldi - 1; i >= 0; i--) ut.push(a - i);
    return ut;
  }
  function kassaLok() { var d = new Date(); return d.getUTCFullYear() + (d.getUTCMonth() === 11 ? 1 : 0); }
  function kassar() { var a = kassaLok(); return [a - 3, a - 2, a - 1, a]; }
  // „Í vinnslu"-merking ber árið sem verkið hófst á. Verk sem hófst í desember er enn í vinnslu í janúar til mars, þar til því ári er lokið (30.12.2026).
  function iVinnslu(merkt, sidastLokid) { var a = nu(), m = +merkt || 0; return m === a || (m === a - 1 && new Date().getUTCMonth() < 3 && (+sidastLokid || 0) < m); }
  function isTala(n) {
    var v = Number(n);
    if (!isFinite(v)) return '';
    v = Math.round(v * 100) / 100;
    var h = String(Math.abs(v)).split('.');
    return (v < 0 ? '-' : '') + h[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (h[1] ? ',' + h[1] : '');
  }
  w.Ar = { iVinnslu: iVinnslu, nu: nu, sidustu: sidustu, kassar: kassar, kassaLok: kassaLok };
  w.isTala = isTala;
})(window);
