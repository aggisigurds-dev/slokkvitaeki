/* 583 — Athugasemdir fyrirtækis samanbrotnar undir ferðanótunni, með glóandi peru (21.12.2026)
 *
 * Agnar 21.12.2026 (Ásholt 2, #company/853): „Mikilvægar upplýsingar liggja í felum inn í breyta og
 * Athugasemdaglugganum þar … geturðu látið þann reit vera collapsed fyrir neðan Ferðanótu, og smá glóandi peru
 * ef það eru upplýsingar svo maður getið expande og séð."
 *
 * - Ferðanótan er textareitur prófílsins í 500 (#p2-athug, dálkur fyrirtaeki.banner_note).
 * - Athugasemdirnar eru dálkurinn fyrirtaeki.athugasemdir (Breyta-glugginn, 14-companies-openedit).
 * - Þessi patch bætir EINNI línu inn í #p2-athug (flex-wrap, full breidd) — snertir ekki grid 500 og flytur engan hnút.
 * - Les AÐEINS: textinn er sýndur en ekki vistaður hér. „Breyta" opnar Breyta-gluggann (Companies.openEdit).
 * - Tifar á 600 ms eins og 500 (enginn MutationObserver), og skrifar DOM aðeins þegar fyrirtæki eða texti breytist.
 */
(function () {
  'use strict';
  if (window.__athPera583) return; window.__athPera583 = true;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function stilar() {
    if (document.getElementById('_ath583-css')) return;
    var s = document.createElement('style'); s.id = '_ath583-css';
    s.textContent =
      '#companies-main #p2-athug{flex-wrap:wrap}' +
      '#companies-main .ath583{flex:1 0 100%;min-width:0;margin:2px 0 0 0;font:12px/1.4 "IBM Plex Sans",system-ui,sans-serif}' +
      '#companies-main .ath583-h{display:inline-flex;align-items:center;gap:6px;border:0;background:none;padding:3px 2px;cursor:pointer;color:inherit;opacity:.62;font:600 11px/1 "IBM Plex Sans",system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;min-height:26px}' +
      '#companies-main .ath583-h:hover,#companies-main .ath583-h:focus-visible{opacity:1}' +
      '#companies-main .ath583-h .ör{font-size:9px;transition:transform .15s}' +
      '#companies-main .ath583.opid .ath583-h .ör{transform:rotate(90deg)}' +
      '#companies-main .ath583-h .fj{font-weight:500;text-transform:none;letter-spacing:0;opacity:.8}' +
      '#companies-main .ath583-p{font-size:14px;line-height:1;filter:grayscale(1);opacity:.35}' +
      '#companies-main .ath583.med .ath583-h{opacity:.9}' +
      '#companies-main .ath583.med .ath583-p{filter:none;opacity:1;animation:ath583-gl 2.6s ease-in-out infinite}' +
      '@keyframes ath583-gl{0%,100%{text-shadow:0 0 2px rgba(255,214,70,.35)}50%{text-shadow:0 0 9px rgba(255,214,70,.95),0 0 16px rgba(255,190,40,.5)}}' +
      '@media (prefers-reduced-motion:reduce){#companies-main .ath583.med .ath583-p{animation:none;text-shadow:0 0 6px rgba(255,214,70,.8)}}' +
      '#companies-main .ath583-b{display:none;margin:4px 0 2px;padding:8px 10px;border-left:2px dotted rgba(140,150,168,.55);white-space:pre-wrap;word-break:break-word;max-height:260px;overflow-y:auto;font-size:12.5px;line-height:1.5;color:inherit}' +
      '#companies-main .ath583.opid .ath583-b{display:block}' +
      '#companies-main .ath583-b .tomt{opacity:.6;font-style:italic}' +
      '#companies-main .ath583-b .brt{display:inline-block;margin-top:6px;border:0;background:none;padding:0;color:inherit;opacity:.75;text-decoration:underline;cursor:pointer;font:600 12px "IBM Plex Sans",system-ui,sans-serif}';
    document.head.appendChild(s);
  }

  function fyrirtaeki(id) {
    var C = window.Companies; if (!C || !C.list || !id) return null;
    for (var i = 0; i < C.list.length; i++) if (+C.list[i].id === +id) return C.list[i];
    return null;
  }

  function fjoldi(t) {
    var n = t.split(/\n/).filter(function (l) { return l.trim(); }).length;
    return n === 1 ? '1 lína' : n + ' línur';
  }

  function tikk() {
    if (document.hidden) return;
    var at = document.getElementById('p2-athug'); if (!at) return;
    var syn = at.closest('#view-companies'); if (syn && syn.style.display === 'none' && !syn.classList.contains('active')) return;   // prófíllinn er ekki opinn
    var id = window._currentCompanyId; var c = fyrirtaeki(id); if (!c) return;
    var txt = String(c.athugasemdir || '').trim();
    var sig = id + '|' + txt;
    var el = at.querySelector(':scope > .ath583');
    if (el && el.getAttribute('data-sig') === sig) return;
    stilar();
    /* 21.12.2026 (Agnar: „hafa þetta default opið á meðan ég fer í gegnum þetta"): opið sjálfgefið; lokað helst lokað
       á sama fyrirtæki þar til flett er annað. ATH583_OPID = false gerir línuna aftur samanbrotna sjálfgefið. */
    var opid = (el && el.getAttribute('data-id') === String(id)) ? el.classList.contains('opid') : (!!txt && window.ATH583_OPID !== false);
    if (!el) { el = document.createElement('div'); el.className = 'ath583'; at.appendChild(el); }
    el.setAttribute('data-sig', sig); el.setAttribute('data-id', String(id));
    el.classList.toggle('med', !!txt); el.classList.toggle('opid', opid);
    el.innerHTML =
      '<button type="button" class="ath583-h" aria-expanded="' + opid + '" title="' + (txt ? 'Sýna athugasemdir úr Breyta-glugganum' : 'Engar athugasemdir skráðar') + '">' +
        '<span class="ör" aria-hidden="true">▶</span><span class="ath583-p" aria-hidden="true">💡</span>Athugasemdir' +
        (txt ? '<span class="fj">· ' + fjoldi(txt) + '</span>' : '<span class="fj">· engar</span>') +
      '</button>' +
      '<div class="ath583-b">' + (txt ? esc(txt) : '<span class="tomt">Engar athugasemdir skráðar.</span>') +
        '\n<button type="button" class="brt">Breyta</button></div>';
  }

  document.addEventListener('click', function (e) {
    var t = e.target; if (!t || !t.closest) return;
    var h = t.closest('#companies-main .ath583-h');
    if (h) {
      var el = h.parentNode; var o = !el.classList.contains('opid');
      el.classList.toggle('opid', o); h.setAttribute('aria-expanded', String(o));
      e.stopPropagation(); return;
    }
    var b = t.closest('#companies-main .ath583 .brt');
    if (b) {
      e.stopPropagation();
      var id = +b.closest('.ath583').getAttribute('data-id');
      if (id && window.Companies && typeof Companies.openEdit === 'function') Companies.openEdit(id);
    }
  }, true);

  setInterval(tikk, 600);
  window.AthPera583 = { tikk: tikk, version: '2026-12-21b' };
})();
