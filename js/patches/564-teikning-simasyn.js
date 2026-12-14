/* === TEIKNING: HREIN SÍMASÝN (564) — 14.12.2026 =============================
 *
 * Endurhannar símaútgáfu Teikninga (#modal-floorplan.fp-simi) þannig að:
 *  1. Dökk-málmkenndur haus með skýrum hvítum titli (lagar ólæsilegan svartan
 *     titil á dökkum grunni og hvítan skugga við ✕-takkann).
 *  2. Sjálfgefið opnast í „👁 Skoða"-ham úr Kerfisskoðun svo teikningin fylli
 *     ~90% af skjánum strax án þess að tækjalistinn taki helminginn.
 *  3. Hæðaflipar þéttir í einni skrunröð (án „· sjálfvirkt" og breytingahnappa
 *     nema í Verkfæra-ham).
 *  4. Allar fljótandi síur (Sía + Búnaðargreining, 10+ hnappar sem lágu yfir
 *     miðri teikningu) fara inn í einn „🎛 Síur"-fellihólf neðst til vinstri.
 *  5. Táknstærð á síma minnkuð sjálfkrafa í 58% (stillanleg − / + í símarammanum
 *     án þess að breyta 52 px skjáborðsstærð á þjóni) og „Nýtt · …" textamiðar
 *     birtast aðeins við aðdrátt eða þegar smellt er á tæki.
 * ========================================================================== */
(() => {
  'use strict';
  if (window.__teiknSimasyn564) return;
  window.__teiknSimasyn564 = true;

  const LS_SCALE = 'fp_s564_scale';
  const SANS = '"IBM Plex Sans",system-ui,-apple-system,sans-serif';
  const MONO = '"JetBrains Mono",ui-monospace,monospace';

  function getScale() {
    try {
      const n = parseFloat(localStorage.getItem(LS_SCALE) || '0.58');
      return Number.isFinite(n) ? Math.max(0.35, Math.min(1.15, n)) : 0.58;
    } catch (_) { return 0.58; }
  }
  function setScale(v) {
    const c = Math.round(Math.max(0.35, Math.min(1.15, v)) * 100) / 100;
    try { localStorage.setItem(LS_SCALE, String(c)); } catch (_) {}
    updateBarUi();
    redrawPlan();
    return c;
  }

  function isSimiModal() {
    const m = document.getElementById('modal-floorplan');
    return !!(m && m.classList.contains('open') && m.classList.contains('fp-simi'));
  }

  function shouldForceSimi() {
    const b = document.body;
    return window.innerWidth <= 860 || window.innerHeight > window.innerWidth * 1.05 ||
      !!(b && (b.classList.contains('ks-active') || b.classList.contains('driver-mode') || b.classList.contains('appmode')));
  }

  function redrawPlan() {
    try {
      const F = window.FloorPlan;
      if (F && typeof F._renderCanvas === 'function') F._renderCanvas();
    } catch (_) {}
    try { window.dispatchEvent(new Event('resize')); } catch (_) {}
  }

  function injectCss() {
    if (document.getElementById('t564-css')) return;
    const st = document.createElement('style');
    st.id = 't564-css';
    st.textContent = [
      'html.fp-simi-opid .sa494,body.driver-mode .sa494{display:none!important}',
      // Haus: dökkur málmur, skýr hvítur titill og hreinn ✕-hnappur án hvíts skugga
      '#modal-floorplan.fp-simi > .modal-hd{background:linear-gradient(145deg,#07090e,#171c28 55%,#090b10)!important;border-bottom:1px solid rgba(255,255,255,.14)!important;padding:8px 12px!important;min-height:46px!important}',
      '#modal-floorplan.fp-simi > .modal-hd h2{color:#f8fafc!important;font:700 14.5px ' + SANS + '!important;letter-spacing:-.01em!important;margin:0!important}',
      'body.ks-active #modal-floorplan.fp-simi .modal-hd h2,body.driver-mode #modal-floorplan.fp-simi .modal-hd h2,body.appmode #modal-floorplan.fp-simi .modal-hd h2{padding-left:0!important}',
      '#modal-floorplan.fp-simi .fp-hd-grp .modal-x{width:34px!important;height:34px!important;border-radius:9px!important;background:linear-gradient(180deg,#252b38,#141821)!important;color:#f8fafc!important;border:1px solid rgba(255,255,255,.22)!important;box-shadow:0 2px 8px rgba(0,0,0,.45)!important;font-size:16px!important}',

      // Hamalína: dökk-málmkenndir flipar, „Skoða" fremst
      '#modal-floorplan.fp-simi #t442-hamir{margin:6px 8px 4px!important;padding:3px!important;gap:4px!important;border-radius:11px!important;background:#0e121a!important;border:1px solid rgba(255,255,255,.14)!important}',
      '#modal-floorplan.fp-simi #t442-hamir button{height:34px!important;border-radius:8px!important;border:0!important;background:transparent!important;color:#94a3b8!important;font:700 12px ' + SANS + '!important}',
      '#modal-floorplan.fp-simi #t442-hamir button[data-ham="skoda"]{order:-1}',
      '#modal-floorplan.fp-simi #t442-hamir button[aria-pressed="true"]{background:linear-gradient(180deg,#fdfdfe,#e2e8f0)!important;color:#0f172a!important;box-shadow:0 2px 6px rgba(0,0,0,.35)!important}',

      // Hæðaflipar: þéttir, fela „· sjálfvirkt" og breytingahnappa nema í Teikning-ham
      '#modal-floorplan.fp-simi #fp-main > #fp-haedir{top:8px!important;left:8px!important;max-width:calc(100% - 156px)!important;gap:4px!important}',
      '#modal-floorplan.fp-simi #fp-main > #fp-haedir > button{height:31px!important;padding:0 10px!important;border-radius:8px!important;font:700 11.5px ' + SANS + '!important;box-shadow:0 2px 8px rgba(0,0,0,.28)!important}',
      '#modal-floorplan.fp-simi #fp-haedir button[data-h] > span[title]{display:none!important}',
      '#modal-floorplan.fp-simi:not(.t442-h-teikn) #fp-haedir button[data-h="nafn"],#modal-floorplan.fp-simi:not(.t442-h-teikn) #fp-haedir button[data-h="eyda"],#modal-floorplan.fp-simi:not(.t442-h-teikn) #fp-haedir button[data-h="ny"],#modal-floorplan.fp-simi:not(.t442-h-teikn) #fp-haedir button[data-h="saekja"]{display:none!important}',

      // Þysjun efst til hægri: nettur 31 px hópur
      '#modal-floorplan.fp-simi #fp-main > #fp-zoom,#modal-floorplan.fp-simi #fp-vinnusyn > #fp-vm-zoom{top:8px!important;right:8px!important;gap:3px!important}',
      '#modal-floorplan.fp-simi #fp-zoom button,#modal-floorplan.fp-simi #fp-vm-zoom button{width:31px!important;height:31px!important;border-radius:8px!important;font-size:15px!important}',
      '#modal-floorplan.fp-simi #fp-zoom span,#modal-floorplan.fp-simi #fp-vm-zoom span{height:31px!important;line-height:31px!important;min-width:42px!important;font:700 11px ' + MONO + '!important;border-radius:8px!important}',

      // Sýnarval neðst til hægri: þétt og án tvítekins „Vista mynd" hnapps
      '#modal-floorplan.fp-simi #fp-synval{right:8px!important;bottom:8px!important}',
      '#modal-floorplan.fp-simi #fp-vm-vista,#modal-floorplan.fp-simi #fp-vm-hint{display:none!important}',
      '#modal-floorplan.fp-simi #fp-synval button{height:31px!important;padding:0 10px!important;font:700 11.5px ' + SANS + '!important}',

      // Fela fljótandi Sía + Búnaðargreining yfir kortinu nema þegar „🎛 Síur" glugginn er opinn
      '#modal-floorplan.fp-simi:not(.fp-s564-siur) #fp-sia,#modal-floorplan.fp-simi:not(.fp-s564-siur) #fp-vm-gr{display:none!important}',
      '#modal-floorplan.fp-simi.fp-s564-siur #fp-sia{top:auto!important;right:8px!important;left:8px!important;bottom:46px!important;max-width:none!important;flex-direction:row!important;flex-wrap:wrap!important;align-items:center!important;padding:9px 10px!important;border-radius:12px!important;background:rgba(12,16,24,.94)!important;backdrop-filter:blur(10px)!important;border:1px solid rgba(255,255,255,.18)!important;box-shadow:0 10px 28px rgba(0,0,0,.55)!important;z-index:20!important}',
      '#modal-floorplan.fp-simi.fp-s564-siur #fp-vm-gr{top:46px!important;left:8px!important;right:8px!important;max-width:none!important;flex-direction:row!important;flex-wrap:wrap!important;padding:8px 10px!important;border-radius:11px!important;background:rgba(12,16,24,.92)!important;border:1px solid rgba(255,255,255,.16)!important;z-index:20!important}',

      // Ný netta stýristikan neðst til vinstri (🎛 Síur + Táknstærð − / +)
      '#fp-s564-bar{display:none}',
      '#modal-floorplan.fp-simi #fp-s564-bar{position:absolute;left:8px;bottom:8px;z-index:18;display:inline-flex;align-items:center;gap:4px;padding:3px 4px;border-radius:10px;background:rgba(12,16,24,.88);backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,.18);box-shadow:0 4px 14px rgba(0,0,0,.38)}',
      '#fp-s564-bar button{height:27px;padding:0 8px;border-radius:7px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:#f1f5f9;font:700 11px ' + SANS + ';cursor:pointer;display:inline-flex;align-items:center;gap:4px;white-space:nowrap}',
      '#fp-s564-bar button._on{background:#c9a54a;color:#14120f;border-color:#c9a54a}',
      '#fp-s564-bar ._sc{min-width:36px;text-align:center;font:700 10.5px ' + MONO + ';color:#cbd5e1;padding:0 2px}',

      // Fótur: falinn í Skoða-ham (meira pláss fyrir teikninguna), nettur í hinum hömunum
      '#modal-floorplan.fp-simi.t442-h-skoda > .modal-ft{display:none!important}',
      '#modal-floorplan.fp-simi > .modal-ft{padding:6px 10px!important;background:#0e121a!important;border-top:1px solid rgba(255,255,255,.12)!important}',
      '#modal-floorplan.fp-simi #fp-info{display:none!important}',
      '#modal-floorplan.fp-simi #fp-panel{max-height:36dvh!important;overflow-y:auto!important;background:#11151f!important}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(st);
  }

  // Vefja TeiknTakn svo tákn á síma séu í hreinni hlutfallsstærð og án „Nýtt · …" textahrúgu í yfirliti
  let _wrappedTakn = false;
  function wrapTakn() {
    if (_wrappedTakn) return true;
    const TT = window.TeiknTakn;
    if (!TT || typeof TT.teiknaMerki !== 'function') return false;
    _wrappedTakn = true;

    const origTeikna = TT.teiknaMerki;
    TT.teiknaMerki = function (ctx, m, mx, my, s, units) {
      const effS = isSimiModal() ? Math.max(14, s * getScale()) : s;
      return origTeikna.call(this, ctx, m, mx, my, effS, units);
    };

    if (typeof TT.nyttMidi === 'function') {
      const origMidi = TT.nyttMidi;
      TT.nyttMidi = function (ctx, m, mx, my, s) {
        if (isSimiModal()) {
          const effS = s * getScale();
          const sel = window.TeiknMerking && TeiknMerking.valid && TeiknMerking.valid();
          if (sel !== m && effS < 42) return; // Sýna textamiða aðeins í aðdrætti eða þegar valið
          return origMidi.call(this, ctx, m, mx, my, effS);
        }
        return origMidi.call(this, ctx, m, mx, my, s);
      };
    }

    if (typeof TT.fingrafar === 'function') {
      const origFp = TT.fingrafar;
      TT.fingrafar = function () {
        return origFp.apply(this, arguments) + (isSimiModal() ? '|s564:' + getScale() : '');
      };
    }
    return true;
  }

  function updateBarUi() {
    const bar = document.getElementById('fp-s564-bar');
    if (!bar) return;
    const m = document.getElementById('modal-floorplan');
    const siuBtn = bar.querySelector('[data-s564="siur"]');
    const scEl = bar.querySelector('._sc');
    if (siuBtn && m) siuBtn.classList.toggle('_on', m.classList.contains('fp-s564-siur'));
    if (scEl) scEl.textContent = Math.round(getScale() * 100) + '%';
  }

  function polishHamButtons(m) {
    const h = m.querySelector('#t442-hamir');
    if (!h) return;
    const labels = { skoda: '👁 Skoða', taeki: '🧯 Tæki', merki: '🏷 Merki', teikn: '⚙ Verkfæri' };
    h.querySelectorAll('button[data-ham]').forEach(b => {
      const want = labels[b.dataset.ham];
      if (want && b.textContent !== want) b.textContent = want;
    });
  }

  let _wasOpen = false;
  function ensure() {
    injectCss();
    wrapTakn();
    const m = document.getElementById('modal-floorplan');
    if (!m) return;
    const open = m.classList.contains('open');
    if (!open) {
      _wasOpen = false;
      m.classList.remove('fp-s564-siur');
      return;
    }

    if (shouldForceSimi() && !m.classList.contains('fp-simi')) {
      m.classList.add('fp-simi');
    }

    // Þegar opnað úr Kerfisskoðun (eða í fyrsta sinn á síma): byrja í hreinni Skoða-sýn
    if (!_wasOpen) {
      _wasOpen = true;
      if (document.body && document.body.classList.contains('ks-active')) {
        try {
          if (window.Vidmot && Vidmot.setjaTaeki) Vidmot.setjaTaeki('teikning.ham', 'skoda');
          if (window.TeiknSimastjorn && TeiknSimastjorn.tryggja) TeiknSimastjorn.tryggja();
        } catch (_) {}
      }
      setTimeout(redrawPlan, 120);
    }

    if (!m.classList.contains('fp-simi')) return;
    polishHamButtons(m);

    const main = m.querySelector('#fp-main');
    if (main && !main.querySelector('#fp-s564-bar')) {
      const bar = document.createElement('div');
      bar.id = 'fp-s564-bar';
      bar.innerHTML =
        '<button type="button" data-s564="siur" title="Sýna eða fela síur og búnaðargreiningu">🎛 Síur</button>' +
        '<button type="button" data-s564="dn" aria-label="Minnka tákn">−</button>' +
        '<span class="_sc" title="Stærð tákna á síma">' + Math.round(getScale() * 100) + '%</span>' +
        '<button type="button" data-s564="up" aria-label="Stækka tákn">+</button>';
      ['pointerdown', 'mousedown', 'touchstart'].forEach(ev => bar.addEventListener(ev, e => e.stopPropagation(), { passive: true }));
      bar.addEventListener('click', e => {
        const b = e.target.closest('button[data-s564]');
        if (!b) return;
        e.preventDefault();
        e.stopPropagation();
        const act = b.dataset.s564;
        if (act === 'siur') {
          m.classList.toggle('fp-s564-siur');
          updateBarUi();
        } else if (act === 'dn') {
          setScale(getScale() - 0.1);
        } else if (act === 'up') {
          setScale(getScale() + 0.1);
        }
      });
      main.appendChild(bar);
    }
    updateBarUi();
  }

  setInterval(() => { try { ensure(); } catch (_) {} }, 350);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ensure);
  else ensure();
})();
