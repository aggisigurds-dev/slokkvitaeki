/*
 * 560 — HANDVIRK ÁÆTLUN Á REIKNING SEM VANTAR (11.12.2026)
 *
 * Agnar 11.12.2026 (skjáskot af Skjöl og viðhengi, rauður rammi milli „+ Bæta við reikningi" og VANTAR):
 *   „væri flott ef þú gætir sett inn auka glugga við hlið seinasta reiknings, sem hægt er að setja gróf áætlun
 *    sem síðan hverfur um leið og reikningur er fundinn eða gerður, og reiknast þá líka inn í virði félagsins,
 *    mánaðarins og ársþjónustu og brunakerfisþjónustu".
 *
 * Geymsla: AppSettings `virdi_aaetlun[fid][ár][tegund] = { kr, at, af, heimild }`, tegund 'uttekt' (slökkvitæki)
 * eða 'brunakerfi'. kr er MEÐ VSK, sama grunnur og öll virði (153 virdiOf, 388 virdiKerfis). Djúp-sameining
 * AppSettings getur ekki eytt lyklum, svo „hreinsa" = kr 0.
 *
 * Reglan (sama á öllum stöðum): reikningur ársins TROMPAR áætlunina. Reiturinn birtist aðeins meðan reikning
 * líðandi árs vantar (199 svcCardExpanded) og lesendurnir (153 virdiOf, 388 virdiKerfis) nota hann aðeins þegar
 * engin raun-tala er til. Áætlunin sjálf er geymd áfram — hún hverfur, henni er ekki eytt.
 *
 * Lesendur:  VirdiAaetlun.kr(fid, ár, tegund) → kr > 0 eða 0
 *            VirdiAaetlun.chip(fid, ár, tegund) → HTML-reitur (199 kallar á hann í reikningsröðinni)
 */
(function () {
  'use strict';
  if (window.VirdiAaetlun) return;
  var LYKILL = 'virdi_aaetlun';
  var NOW = new Date().getFullYear();

  function AS() { return window.AppSettings || null; }
  function kort() { var a = AS(); return (a && a.path && a.path(LYKILL)) || {}; }
  function faersla(fid, ar, teg) {
    var f = ((kort()[String(fid)] || {})[String(ar)] || {})[teg];
    return f && typeof f === 'object' ? f : null;
  }
  function kr(fid, ar, teg) {
    var f = faersla(fid, ar || NOW, teg);
    var n = f ? Math.round(+f.kr || 0) : 0;
    return n > 0 ? n : 0;
  }
  function isk(n) { return String(Math.round(+n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function hver() {
    try {
      if (window.CurrentUser && CurrentUser.name) return CurrentUser.name;
      var p = window.UserAuth && UserAuth.getProfile && UserAuth.getProfile();
      return (p && (p.nafn || p.name || p.email)) || '';
    } catch (_) { return ''; }
  }

  async function setja(fid, ar, teg, upph) {
    var a = AS();
    if (!a || !a.save) return { ok: false, villa: 'Stillingageymslan (AppSettings) er ekki hlaðin' };
    var n = Math.max(0, Math.round(+upph || 0));
    var sent = { kr: n, at: new Date().toISOString(), af: hver() };
    var patch = {}; patch[LYKILL] = {}; patch[LYKILL][String(fid)] = {}; patch[LYKILL][String(fid)][String(ar)] = {};
    patch[LYKILL][String(fid)][String(ar)][teg] = sent;
    var svar = await a.save(patch);
    if (svar === false) return { ok: false, villa: 'Vistun mistókst' };
    var nu = faersla(fid, ar, teg);
    if (!nu || Math.round(+nu.kr || 0) !== n) return { ok: false, villa: 'Gildið stemmir ekki eftir vistun' };
    // Virði brunakerfa er reiknað í 388 og geymt fyrir Yfirsýnina (yfirsyn_bru) — endurreiknað strax svo heildin fylgi.
    if (teg === 'brunakerfi' && window.BrunakerfiSkraGogn && BrunakerfiSkraGogn.endurreikna) {
      try { await BrunakerfiSkraGogn.endurreikna(); } catch (_) {}
    }
    try { window.dispatchEvent(new CustomEvent('virdi-aaetlun', { detail: { fid: +fid, ar: +ar, teg: teg, kr: n } })); } catch (_) {}
    return { ok: true, kr: n };
  }

  // Reiturinn í reikningsröðinni. Klasinn sk-svc-amt lætur 403 setja hann beint á undan VANTAR-plötunni.
  function chip(fid, ar, teg) {
    if (!fid || +ar !== NOW || (teg !== 'uttekt' && teg !== 'brunakerfi')) return '';
    var n = kr(fid, ar, teg), f = faersla(fid, ar, teg);
    var t = 'Gróf áætlun reiknings ' + ar + ' (kr MEÐ VSK). Telst með í virði ársþjónustu' + (teg === 'brunakerfi' ? ' og brunakerfisþjónustu' : '') +
      ' þar til reikningur ársins kemur — þá hverfur reiturinn og reikningurinn gildir. Tómt = engin áætlun.' +
      (f && n ? '\nSkráð ' + String(f.at || '').slice(0, 10) + (f.af ? ' af ' + f.af : '') + (f.heimild ? ' · ' + f.heimild : '') : '');
    return '<span class="sk-svc-amt sk-aaetl' + (n ? ' med' : '') + '" data-aaetl="' + esc(fid + '|' + ar + '|' + teg) + '" title="' + esc(t) + '">' +
      '<span class="sk-aaetl-l" aria-hidden="true">≈</span>' +
      '<input class="sk-aaetl-in" type="text" inputmode="numeric" autocomplete="off" placeholder="áætlun kr" value="' + (n ? isk(n) : '') + '" aria-label="Gróf áætlun reiknings ' + esc(ar) + ' í krónum með vsk">' +
      '<i class="sk-aaetl-st" aria-live="polite"></i></span>';
  }

  async function vistaReit(inp) {
    var w = inp.closest('.sk-aaetl'); if (!w) return;
    var p = String(w.getAttribute('data-aaetl') || '').split('|');
    var fid = +p[0], ar = +p[1], teg = p[2];
    var n = +String(inp.value || '').replace(/\D/g, '') || 0;
    if (n === kr(fid, ar, teg)) { inp.value = n ? isk(n) : ''; return; }
    var st = w.querySelector('.sk-aaetl-st');
    w.classList.remove('villa'); w.classList.add('vistar'); if (st) st.textContent = '…';
    var r = await setja(fid, ar, teg, n);
    w.classList.remove('vistar');
    if (r.ok) { inp.value = n ? isk(n) : ''; w.classList.toggle('med', !!n); if (st) st.textContent = '✓'; setTimeout(function () { if (st) st.textContent = ''; }, 1800); }
    else { w.classList.add('villa'); if (st) st.textContent = '⚠'; w.title = '⚠ ' + (r.villa || 'Vistaðist ekki'); }
  }

  document.addEventListener('change', function (e) {
    var inp = e.target && e.target.closest && e.target.closest('.sk-aaetl-in'); if (inp) vistaReit(inp);
  }, true);
  document.addEventListener('keydown', function (e) {
    var inp = e.target && e.target.closest && e.target.closest('.sk-aaetl-in'); if (!inp) return;
    if (e.key === 'Enter') { e.preventDefault(); inp.blur(); }
    e.stopPropagation();
  }, true);
  document.addEventListener('input', function (e) {
    var inp = e.target && e.target.closest && e.target.closest('.sk-aaetl-in'); if (!inp) return;
    var d = String(inp.value).replace(/\D/g, '');
    var ny = d ? isk(+d) : '';
    if (ny !== inp.value) inp.value = ny;
  }, true);
  // Smellur í reitinn má ekki opna röðina/skjalið undir honum.
  document.addEventListener('click', function (e) { if (e.target && e.target.closest && e.target.closest('.sk-aaetl')) e.stopPropagation(); }, true);

  (function css() {
    if (document.getElementById('_sk-aaetl-css')) return;
    var s = document.createElement('style'); s.id = '_sk-aaetl-css';
    s.textContent = [
      '.sk-aaetl{display:inline-flex!important;align-items:center;gap:3px;margin-left:auto;padding:2px 3px 2px 7px;border-radius:7px;',
      'border:1px dashed rgba(196,150,40,.75);background:rgba(250,236,200,.55);color:#6b4a06!important;font-size:11px!important;font-weight:700;white-space:nowrap;flex:0 0 auto}',
      '.sk-aaetl.med{border-style:solid;background:linear-gradient(160deg,#fff4d6,#f6e2a8)}',
      '.sk-aaetl-l{font-weight:800;font-size:13px;color:#7a5408}',
      '.sk-aaetl .sk-aaetl-in{width:84px;min-height:26px;padding:2px 6px;border:1px solid rgba(160,120,30,.5)!important;border-radius:5px;background:#fffdf6!important;',
      'color:#2a1d02!important;font:inherit;font-size:12px;font-weight:800;text-align:right;font-variant-numeric:tabular-nums;box-shadow:none}',
      '.b403-rod:has(> .sk-aaetl) > .b403-val{flex:1 0 auto}',
      '.b403-rod:has(> .sk-aaetl) .b403-slot-btn{white-space:nowrap}',
      '.sk-aaetl-in:focus{outline:2px solid #c99a2e;outline-offset:1px}',
      '.sk-aaetl-in::placeholder{color:#a8925c;font-weight:600}',
            '.sk-aaetl-st{font-style:normal;min-width:10px;color:#1f7a43}',
      '.sk-aaetl.villa{border-color:#c0392b}.sk-aaetl.villa .sk-aaetl-st{color:#c0392b}',
      '.sk-aaetl.vistar{opacity:.7}',
      '@media (max-width:560px){.sk-aaetl{margin-left:0}}'
    ].join('');
    (document.head || document.documentElement).appendChild(s);
  })();

  window.VirdiAaetlun = { kr: kr, faersla: faersla, setja: setja, chip: chip, LYKILL: LYKILL, version: '2026-12-11a' };
})();
