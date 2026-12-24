/* === ÁRTÖL OG TALNASNIÐ Á EINUM STAÐ (24.12.2026) =========================
 * Hlaðið í index.html (appið), gatt/, gatt-admin/, kunnaskra.html og fenrir.html.
 *
 * Ar: dálkar, síur og reitir sem sýna „líðandi ár og árin á undan" spyrja hér í stað þess að telja upp ártöl. Föst
 * upptalning (2023–2026) sýndi rangt ár eða gleymdi nýju ári 1. janúar. Ísland er á UTC allt árið, svo árið er lesið
 * þannig, óháð tímabelti tækisins.
 *   Ar.nu()        → líðandi ár, t.d. 2026
 *   Ar.sidustu(4)  → [2023, 2024, 2025, 2026] (elsta fyrst, líðandi ár síðast)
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
  function isTala(n) {
    var v = Number(n);
    if (!isFinite(v)) return '';
    v = Math.round(v * 100) / 100;
    var h = String(Math.abs(v)).split('.');
    return (v < 0 ? '-' : '') + h[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (h[1] ? ',' + h[1] : '');
  }
  w.Ar = { nu: nu, sidustu: sidustu };
  w.isTala = isTala;
})(window);
