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

  // Þemað málar öll .view input með !important (bstal: bakgrunnur, rammi, 42 px hæð) — innbyggður stíll með !important
  // er það eina sem vinnur það örugglega. Agnar 11.12: „ekkert rammað inn, bara óljósar punktalínur og varla sjáanlegan texta".
  var INL = 'background:transparent!important;border:0!important;border-bottom:1px dotted rgba(140,150,168,.45)!important;border-radius:0!important;' +
    'box-shadow:none!important;height:18px!important;min-height:0!important;padding:0 2px!important;margin:0!important;width:58px!important;' +
    'font-size:10px!important;font-weight:500!important;line-height:18px!important;color:#a3abb9!important;outline:0!important';
  // Reiturinn í reikningsröðinni. Klasinn sk-svc-amt lætur 403 setja hann beint á undan VANTAR-plötunni.
  function chip(fid, ar, teg) {
    if (!fid || +ar !== NOW || (teg !== 'uttekt' && teg !== 'brunakerfi')) return '';
    var n = kr(fid, ar, teg), f = faersla(fid, ar, teg);
    var t = 'Gróf áætlun reiknings ' + ar + ' (kr MEÐ VSK). Telst með í virði ársþjónustu' + (teg === 'brunakerfi' ? ' og brunakerfisþjónustu' : '') +
      ' þar til reikningur ársins kemur — þá hverfur reiturinn og reikningurinn gildir. Tómt = engin áætlun.' +
      (f && n ? '\nSkráð ' + String(f.at || '').slice(0, 10) + (f.af ? ' af ' + f.af : '') + (f.heimild ? ' · ' + f.heimild : '') : '');
    return '<span class="sk-svc-amt sk-aaetl' + (n ? ' med' : '') + '" data-aaetl="' + esc(fid + '|' + ar + '|' + teg) + '" title="' + esc(t) + '">' +
      '<span class="sk-aaetl-l" aria-hidden="true">≈</span>' +
      '<input class="sk-aaetl-in" style="' + INL + '" type="text" inputmode="numeric" autocomplete="off" placeholder="≈ áætlun" value="' + (n ? isk(n) : '') + '" aria-label="Gróf áætlun reiknings ' + esc(ar) + ' í krónum með vsk">' +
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
    // 11.12.2026 (Agnar: „ekki svona klunnalegan og ljótan, bara mjög lítinn, hvítan, óáberandi"): lítill hvítur reitur, enginn rammi um.
    s.textContent = [
      'html body .sk-aaetl.sk-aaetl{display:inline-flex!important;align-items:center;margin-left:auto;padding:0!important;border:0!important;background:none!important;box-shadow:none!important;height:auto!important;flex:0 0 auto}',
      '.sk-aaetl-l{display:none}',
      // 11.12.2026 (Agnar: „ekkert rammað inn, bara óljósar punktalínur og varla sjáanlegan texta"): engin umgjörð — dauf punktalína undir.
      // Þemað (bstal-content-skin: .view input {height:42px;border-radius:11px … !important}) vann áður — sértækari veljari hér.
      'html body .sk-aaetl input.sk-aaetl-in.sk-aaetl-in.sk-aaetl-in{width:58px!important;height:18px!important;min-height:0!important;padding:0 2px!important;margin:0!important;border:0!important;border-bottom:1px dotted rgba(140,150,168,.45)!important;border-radius:0!important;background:transparent!important;',
      'color:#a3abb9!important;font:inherit;font-size:10px!important;font-weight:500!important;line-height:18px!important;text-align:right;font-variant-numeric:tabular-nums;box-shadow:none!important;outline:0!important}',
      'html body .sk-aaetl input.sk-aaetl-in.sk-aaetl-in.sk-aaetl-in::placeholder{color:rgba(150,160,176,.45)!important;font-weight:400}',
      'html body .sk-aaetl input.sk-aaetl-in.sk-aaetl-in.sk-aaetl-in:focus{color:#5b6475!important;border-bottom-color:rgba(110,120,140,.8)!important}',
      '.sk-aaetl-st{font-style:normal;font-size:9px;margin-left:2px;color:#7fb596}',
      'html body .sk-aaetl.villa input.sk-aaetl-in.sk-aaetl-in.sk-aaetl-in{border-bottom-color:#c0392b!important}.sk-aaetl.villa .sk-aaetl-st{color:#c0392b}',
      '.sk-aaetl.vistar{opacity:.6}',
      '.b403-rod:has(> .sk-aaetl) .b403-slot-btn{white-space:nowrap}',
      '@media (max-width:560px){.sk-aaetl{margin-left:0}}'
    ].join('');
    (document.head || document.documentElement).appendChild(s);
  })();

  window.VirdiAaetlun = { kr: kr, faersla: faersla, setja: setja, chip: chip, LYKILL: LYKILL, version: '2026-12-11a' };
})();
