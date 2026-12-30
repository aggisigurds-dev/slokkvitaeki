/* === TEIKNING: HREIN SÍMASÝN (564) — 14.12.2026 =============================
 *
 * Endurhannar símaútgáfu Teikninga (#modal-floorplan.fp-simi) þannig að:
 *  1. Dökk-málmkenndur haus með skýrum hvítum titli (lagar ólæsilegan svartan
 *     titil á dökkum grunni og hvítan skugga við ✕-takkann).
 *  2. Sjálfgefið opnast í „👁 Skoða"-ham úr Kerfisskoðun svo teikningin fylli
 *     ~90% af skjánum strax án þess að tækjalistinn taki helminginn.
 *  3. Hæðaflipar þéttir í einni skrunröð (án „· sjálfvirkt", breytingahnappa
 *     og #fp-thumbs smámyndaræmu sem lá undir botnstikunni).
 *  4. Allar fljótandi síur (Sía + Búnaðargreining, 10+ hnappar sem lágu yfir
 *     miðri teikningu) fara inn í eitt „🎛 Síur"-fellihólf neðst til vinstri.
 *  5. Táknstærð á síma minnkuð sjálfkrafa í 46% (stillanleg − / + í símarammanum
 *     án þess að breyta 52 px skjáborðsstærð á þjóni) í bæði 2D og Vinnumynd, og
 *     „Nýtt · …" textamiðar birtast aðeins í miklum aðdrætti eða þegar tæki er valið.
 *  6. „▾ Fela tæki / ▴ Sýna tæki" í fætinum fellir listann undir teikningunni í Tækjum og Merkjum (25.12.2026, samsvarar PR 1150).
 * ========================================================================== */
(() => {
  'use strict';
  if (window.__teiknSimasyn564) return;
  window.__teiknSimasyn564 = true;

  const LS_SCALE = 'fp_s564_scale_v2';
  const DEF_SCALE = 0.46;
  const SANS = '"IBM Plex Sans",system-ui,-apple-system,sans-serif';
  const MONO = '"JetBrains Mono",ui-monospace,monospace';

  function getScale() {
    try {
      const gamalt = localStorage.getItem(LS_SCALE) || String(DEF_SCALE);   // eldra val eins tækis, upphafsgildi
      const n = parseFloat(window.Vidmot ? Vidmot.lesaTaeki('teikning.takn-staerd', gamalt) : gamalt);
      return Number.isFinite(n) ? Math.max(0.25, Math.min(1.15, n)) : DEF_SCALE;
    } catch (_) { return DEF_SCALE; }
  }
  function setScale(v) {
    const c = Math.round(Math.max(0.25, Math.min(1.15, v)) * 100) / 100;
    if (window.Vidmot) Vidmot.setjaTaeki('teikning.takn-staerd', c);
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
      const y = document.getElementById('fp-yfirlag');
      if (y) y._t433 = '';
    } catch (_) {}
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
      // Haus: dökkur málmur, skýr hvítur titill (-webkit-text-fill-color yfirskrifar 245) og hreinn ✕-hnappur
      'html body #modal-floorplan.modal.open > .modal-hd h2,html body #modal-floorplan.modal.open > .modal-hd h2 *,html body #modal-floorplan.modal.open > .modal-hd .modal-x,html body #modal-floorplan.modal.open > .modal-hd .modal-x *{color:#f8fafc!important;-webkit-text-fill-color:#f8fafc!important}',
      'html body #modal-floorplan.fp-simi > .modal-hd{background:linear-gradient(145deg,#07090e,#171c28 55%,#090b10)!important;border-bottom:1px solid rgba(255,255,255,.14)!important;padding:8px 12px!important;min-height:46px!important}',
      'html body #modal-floorplan.fp-simi > .modal-hd h2{color:#f8fafc!important;-webkit-text-fill-color:#f8fafc!important;font:700 14.5px ' + SANS + '!important;letter-spacing:-.01em!important;margin:0!important}',
      'body.ks-active #modal-floorplan.fp-simi .modal-hd h2,body.driver-mode #modal-floorplan.fp-simi .modal-hd h2,body.appmode #modal-floorplan.fp-simi .modal-hd h2{padding-left:0!important}',
      'html body #modal-floorplan.fp-simi .fp-hd-grp .modal-x{width:34px!important;height:34px!important;border-radius:9px!important;background:linear-gradient(180deg,#252b38,#141821)!important;color:#f8fafc!important;border:1px solid rgba(255,255,255,.26)!important;box-shadow:0 2px 8px rgba(0,0,0,.45)!important;font-size:16px!important;display:inline-flex!important;align-items:center!important;justify-content:center!important}',

      // Hamalína: dökk-málmkenndir flipar, „Skoða" fremst
      '#modal-floorplan.fp-simi #t442-hamir{margin:6px 8px 4px!important;padding:3px!important;gap:4px!important;border-radius:11px!important;background:#0e121a!important;border:1px solid rgba(255,255,255,.14)!important}',
      '#modal-floorplan.fp-simi #t442-hamir button{height:34px!important;border-radius:8px!important;border:0!important;background:transparent!important;color:#94a3b8!important;font:700 12px ' + SANS + '!important}',
      '#modal-floorplan.fp-simi #t442-hamir button[data-ham="skoda"]{order:-2}',
      '#modal-floorplan.fp-simi #t442-hamir button[data-ham="taeki"]{order:-1}',
      '#modal-floorplan.fp-simi #t442-hamir button[aria-pressed="true"]{background:linear-gradient(180deg,#fdfdfe,#e2e8f0)!important;color:#0f172a!important;box-shadow:0 2px 6px rgba(0,0,0,.35)!important}',

      // Hæðaflipar: þéttir, fela „· sjálfvirkt", breytingahnappa og smámyndaræmu neðst
      '#modal-floorplan.fp-simi #fp-thumbs{display:none!important}',
      '#modal-floorplan.fp-simi #fp-main > #fp-haedir{top:8px!important;left:8px!important;max-width:calc(100% - 156px)!important;gap:4px!important}',
      '#modal-floorplan.fp-simi #fp-main > #fp-haedir > button{height:31px!important;padding:0 10px!important;border-radius:8px!important;font:700 11.5px ' + SANS + '!important;box-shadow:0 2px 8px rgba(0,0,0,.28)!important}',
      '#modal-floorplan.fp-simi #fp-haedir button[data-h] > span[title]{display:none!important}',
      // 25.12.2026: „+ Hæð“ sést í öllum hömum (var aðeins í Verkfærum og fannst ekki); endurnefna og færa eru í valmyndinni hennar
      '#modal-floorplan.fp-simi:not(.t442-h-teikn) #fp-haedir button[data-h="nafn"],#modal-floorplan.fp-simi:not(.t442-h-teikn) #fp-haedir button[data-h="eyda"],#modal-floorplan.fp-simi:not(.t442-h-teikn) #fp-haedir button[data-h="saekja"]{display:none!important}',

      // Þysjun efst til hægri: nettur 31 px hópur með miðjuðu 100% merki
      '#modal-floorplan.fp-simi #fp-main > #fp-zoom,#modal-floorplan.fp-simi #fp-vinnusyn > #fp-vm-zoom{top:8px!important;right:8px!important;gap:3px!important;align-items:center!important}',
      '#modal-floorplan.fp-simi #fp-zoom button,#modal-floorplan.fp-simi #fp-vm-zoom button{width:31px!important;height:31px!important;min-height:0!important;padding:0!important;border-radius:8px!important;font-size:15px!important;display:inline-flex!important;align-items:center!important;justify-content:center!important}',
      '#modal-floorplan.fp-simi #fp-zoom span,#modal-floorplan.fp-simi #fp-vm-zoom span{height:31px!important;min-height:0!important;line-height:1!important;padding:0 6px!important;min-width:42px!important;font:700 11px ' + MONO + '!important;border-radius:8px!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;box-sizing:border-box!important}',

      // Sýnarval neðst til hægri: þétt og án tvítekins „Vista mynd" hnapps
      '#modal-floorplan.fp-simi #fp-synval{right:8px!important;bottom:8px!important}',
      '#modal-floorplan.fp-simi #fp-vm-vista,#modal-floorplan.fp-simi #fp-vm-hint{display:none!important}',
      '#modal-floorplan.fp-simi #fp-synval button{height:31px!important;min-height:0!important;padding:0 10px!important;font:700 11.5px ' + SANS + '!important}',

      // Fela fljótandi Sía + Búnaðargreining yfir kortinu nema þegar „🎛 Síur" glugginn er opinn
      '#modal-floorplan.fp-simi:not(.fp-s564-siur) #fp-sia,#modal-floorplan.fp-simi:not(.fp-s564-siur) #fp-vm-gr{display:none!important}',
      '#modal-floorplan.fp-simi.fp-s564-siur #fp-sia{top:auto!important;right:8px!important;left:8px!important;bottom:46px!important;max-width:none!important;flex-direction:row!important;flex-wrap:wrap!important;align-items:center!important;padding:9px 10px!important;border-radius:12px!important;background:rgba(12,16,24,.94)!important;backdrop-filter:blur(10px)!important;border:1px solid rgba(255,255,255,.18)!important;box-shadow:0 10px 28px rgba(0,0,0,.55)!important;z-index:20!important}',
      '#modal-floorplan.fp-simi.fp-s564-siur #fp-vm-gr{left:8px!important;right:8px!important;max-width:none!important;flex-direction:row!important;flex-wrap:wrap!important;padding:8px 10px!important;border-radius:11px!important;background:rgba(12,16,24,.92)!important;border:1px solid rgba(255,255,255,.16)!important;z-index:20!important}',

      // Ný netta stýristikan neðst til vinstri (🎛 Síur + Táknstærð − / +)
      '#fp-s564-bar{display:none}',
      '#modal-floorplan.fp-simi #fp-s564-bar{position:absolute;left:8px;bottom:8px;z-index:18;display:inline-flex;align-items:center;gap:4px;padding:3px 4px;border-radius:10px;background:rgba(12,16,24,.9);backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,.18);box-shadow:0 4px 14px rgba(0,0,0,.38)}',
      'html body #modal-floorplan.fp-simi #fp-s564-bar button{height:26px!important;min-height:0!important;padding:0 8px!important;border-radius:7px!important;border:1px solid rgba(255,255,255,.16)!important;background:rgba(255,255,255,.08)!important;color:#f8fafc!important;font:700 11px ' + SANS + '!important;cursor:pointer;display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:4px;white-space:nowrap}',
      'html body #modal-floorplan.fp-simi #fp-s564-bar button._on{background:#c9a54a!important;color:#14120f!important;border-color:#c9a54a!important}',
      '#fp-s564-bar ._lb{font:700 11px ' + SANS + ';color:#e2e8f0;padding-left:5px}',
      '#fp-s564-bar ._sc{min-width:34px;text-align:center;font:700 10.5px ' + MONO + ';color:#e2e8f0;padding:0 2px}',

      // Fótur: falinn í Skoða-ham (meira pláss fyrir teikninguna), nettur í hinum hömunum
      '#modal-floorplan.fp-simi.t442-h-skoda > .modal-ft{display:none!important}',
      '#fp-s564-veggir{display:none!important}',
      '#modal-floorplan.fp-simi.t442-h-teikn #fp-s564-veggir{display:inline-flex!important;align-items:center;min-height:44px;margin-right:auto;color:#fff!important;background:#10233a!important;border-color:#455977!important}',
      // „Fela tæki“ (25.12.2026): listinn undir teikningunni víkur og hún fær plássið. Valda merkið heldur sínum tökkum (Snúa / Fjarlægja).
      // Hvor hamur á sinn klasa svo rétt staða sjáist um leið og skipt er um ham, ekki við næsta púls.
      '#fp-s564-listi{display:none!important}',
      '#modal-floorplan.fp-simi:is(.t442-h-taeki,.t442-h-merki) #fp-s564-listi{display:inline-flex!important;align-items:center;justify-content:center;flex:none;min-height:44px;min-width:104px;margin-right:12px;white-space:nowrap;color:#fff!important;background:#10233a!important;border-color:#455977!important}',
      '#modal-floorplan.fp-simi:is(.t442-h-taeki.fp-s564-f-taeki,.t442-h-merki.fp-s564-f-merki) #fp-s564-listi{background:#075daf!important;border-color:#5b9bdc!important}',
      // takkar valins merkis leggjast YFIR svæðið: væru þeir í röðinni minnkaði það og myndin hoppaði þegar tæki er valið (mælt 61–109 px).
      // Þeir standa ofan við Síur og sýnarvalið (--s564-botn, stillaRaemu) og eru jafn stuttir í Merkjum og Tækjum.
      '#modal-floorplan.fp-simi:is(.t442-h-taeki.fp-s564-f-taeki,.t442-h-merki.fp-s564-f-merki) .modal-bd{position:relative!important}',
      '#modal-floorplan.fp-simi:is(.t442-h-taeki.fp-s564-f-taeki,.t442-h-merki.fp-s564-f-merki) #fp-panel{position:absolute!important;left:12px!important;right:12px!important;bottom:var(--s564-botn,12px)!important;z-index:26!important;padding:0!important;border:0!important;background:transparent!important}',
      '#modal-floorplan.fp-simi:is(.t442-h-taeki.fp-s564-f-taeki,.t442-h-merki.fp-s564-f-merki) #fp-panel #fp-merki-adgerd{margin:0!important;box-shadow:0 -4px 18px rgba(16,39,68,.28)!important}',
      '#modal-floorplan.fp-simi:is(.t442-h-taeki.fp-s564-f-taeki,.t442-h-merki.fp-s564-f-merki) #fp-panel>*:not(#fp-merki-adgerd){display:none!important}',
      '#modal-floorplan.fp-simi.t442-h-merki.fp-s564-f-merki #fp-panel #fp-merki-adgerd :is(.fp-stimpil-lbl,.fp-vm-stimp){display:none!important}',
      '#modal-floorplan.fp-simi > .modal-ft{padding:6px 10px!important;background:#0e121a!important;border-top:1px solid rgba(255,255,255,.12)!important}',
      '#modal-floorplan.fp-simi #fp-info{display:none!important}',
      '#modal-floorplan.fp-simi #fp-panel{max-height:36dvh!important;overflow-y:auto!important;background:var(--fp-v3-workspace,#dbe8f4)!important}',

      // 24.12.2026 — snertisvæði. Síminn hans Agnars teiknar 980 px síðu á 411 dp skjá og glugginn er í stærð sem hann valdi
      // sjálfur (333), svo takkarnir mældust 17–25 dp háir. Útlitið er óbreytt; ósýnilegt svæði utan um takkann tekur við fingri.
      // --s = helmingur þess sem vantar upp á 48 dp (stillaSnertingu), hvergi inn á næsta takka.
      ...['.modal-hd .modal-x', '#t442-hamir button', '#fp-main > #fp-haedir > button', '#fp-zoom button', '#fp-vm-zoom button', '#fp-synval button', '#fp-s564-bar button', '.modal-ft button', '#fp-panel .fp-stimpill', '#t442-haus button'].flatMap(q => [
        '#modal-floorplan.fp-simi ' + q + '{position:relative!important}',
        '#modal-floorplan.fp-simi ' + q + '::after{content:"";position:absolute;inset:calc(-1*var(--s,8px)) -2px;background:none;border:0;pointer-events:auto}'
      ]),
      '#modal-floorplan.fp-simi .modal-hd .modal-x::after{inset:-9px -16px calc(-1*var(--s,8px)) calc(-2*var(--s,8px))}',
      '#modal-floorplan.fp-simi #t442-hamir{overflow:visible!important}',
      '#modal-floorplan.fp-simi #fp-main > #fp-haedir{top:0!important;left:0!important;padding:8px 8px var(--s,8px)!important;max-width:calc(100% - 172px)!important;box-sizing:border-box!important;scrollbar-width:none}',
      '#modal-floorplan.fp-simi #fp-main > #fp-haedir > button::after{inset:-8px -2px calc(-1*var(--s,8px))}',
      // „+ Hæð“ stendur föst við hægri brún flipalínunnar; í húsi með fimm hæðir eða fleiri var hún utan hennar og sást aðeins með því að skruna
      '#modal-floorplan.fp-simi #fp-main > #fp-haedir > button[data-h="ny"]{position:sticky!important;right:0;z-index:2;background:#14120f!important;color:#fff!important;box-shadow:-12px 0 10px -2px rgba(20,18,15,.75)}',
      '#modal-floorplan.fp-simi #fp-main > #fp-haedir{scroll-padding-right:64px}',   // flipi sem er skrunað að stöðvast við hliðina á „+ Hæð“, ekki undir henni
      '#modal-floorplan.fp-simi #fp-main > #fp-zoom,#modal-floorplan.fp-simi #fp-vinnusyn > #fp-vm-zoom{gap:8px!important}',
      // 28.12.2026: á mjóum síma (390 px) tók þysjunin hálfa línuna og „+ Hæð“ lá ofan á 2. hæð, svo aðeins ein hæð var smellanleg.
      // Hæðirnar fá alla línuna og þysjunin línuna undir. Breið símasýn (980 px) er óbreytt.
      '@media (max-width:600px){html body #modal-floorplan.fp-simi #fp-main > #fp-haedir{max-width:100%!important}html body #modal-floorplan.fp-simi #fp-main > #fp-zoom,html body #modal-floorplan.fp-simi #fp-vinnusyn > #fp-vm-zoom{top:62px!important}}',   // „html body“: 442 er jafnsterk og lendir stundum aftar
      '#modal-floorplan.fp-simi #fp-zoom button::after,#modal-floorplan.fp-simi #fp-vm-zoom button::after{inset:-8px -4px calc(-1.5*var(--s,8px))}',
      '#modal-floorplan.fp-simi #fp-zoom button:first-of-type::after,#modal-floorplan.fp-simi #fp-vm-zoom button:first-of-type::after{left:-14px}',
      '#modal-floorplan.fp-simi #fp-synval button::after{inset:calc(-1.5*var(--s,8px)) 0 -8px}',
      '#modal-floorplan.fp-simi #fp-synval div{overflow:visible!important}',
      '#modal-floorplan.fp-simi #fp-synval div>button:first-child{border-radius:9px 0 0 9px!important}#modal-floorplan.fp-simi #fp-synval div>button:last-child{border-radius:0 9px 9px 0!important}',
      // síuflögur tækjalistans: 14 dp háar og nafnið „Leita“ við hliðina 47 dp — sama hæð á röðinni, stærri flögur
      '#modal-floorplan.fp-simi #fp-tl-sia .tl-fl{padding:8px 0!important}',
      '#modal-floorplan.fp-simi #fp-tl-sia .tl-fl button{position:relative!important;height:32px!important;padding:0 11px!important}',
      '#modal-floorplan.fp-simi #fp-tl-sia .tl-fl button::after{content:"";position:absolute;inset:-8px -2px}',
      '#modal-floorplan.fp-simi #fp-s564-bar{gap:7px!important}',
      '#modal-floorplan.fp-simi #fp-s564-bar button::after{inset:calc(-1.5*var(--s,8px)) -4px -12px}',
      '#modal-floorplan.fp-simi #fp-s564-bar button[data-s564="siur"]::after{left:-12px}',
      'html body #modal-floorplan.fp-simi #fp-s564-bar button:not([data-s564="siur"]){min-width:32px!important}',
      '#modal-floorplan.fp-simi .modal-ft button::after{inset:-8px -5px}',
      '#modal-floorplan.fp-simi #fp-panel .fp-stimpill{min-height:36px!important}',
      '#modal-floorplan.fp-simi #fp-panel .fp-stimpill::after{inset:-6px -2px}',
      '#modal-floorplan.fp-simi #fp-panel #fp-bunadur,#modal-floorplan.fp-simi #fp-panel #fp-stimpil{padding-top:5px!important;padding-bottom:6px!important}',
      // 25.12.2026: spjaldið er á sama ljósa fleti og glugginn (var svart undir hvítum spjöldum), letrið því dökkt
      'html body #modal-floorplan.fp-simi #t442-haus .t442-fella,html body #modal-floorplan.fp-simi #t442-haus .t442-plus{color:#102744!important;-webkit-text-fill-color:#102744!important}',
      'html body #modal-floorplan.fp-simi #t442-haus .t442-plus{border-color:rgba(16,39,68,.45)!important}',
      '#modal-floorplan.fp-simi #t442-haus .t442-fella{min-height:32px}',

      // Tölva: ✕ var hvítt á hvítu, „Spyrja sérfræðing“ lá yfir leiðbeiningunni neðst til vinstri og síur tækjalistans klipptust
      'html body #modal-floorplan.modal.open:not(.fp-simi) > .modal-hd .modal-x{background:linear-gradient(180deg,#283040,#141821)!important;border:1px solid rgba(255,255,255,.3)!important}',
      // „Spyrja sérfræðing“ (494) á sinn stað fremst í fætinum og leiðbeiningin byrjar aftan við hann. Klasinn er á html: takkinn er ekki systkini gluggans í DOM
      'html.fp-tolva-opid .sa494{left:24px!important;bottom:24px!important}',
      'html.fp-tolva-opid #modal-floorplan #fp-info{margin-left:164px!important}',
      '#modal-floorplan:not(.fp-simi) #fp-info{align-self:center!important}',
      // sími: skýringin á úreltri mynd í einni línu, á sömu brúnum og flögurnar undir henni
      '#modal-floorplan.fp-simi #fp-vm-urelt{left:8px!important;right:8px!important;transform:none!important;max-width:none!important;justify-content:space-between!important}',
      // Staða vistunar við hliðina á Vista
      '#fp-s564-stada{flex:none;align-self:center!important;margin-right:14px;font:600 12.5px ' + SANS + ';color:#dbe8f4;white-space:nowrap}#fp-s564-stada._g{color:#a7e8c3}#fp-s564-stada._v{color:#ffd27a}',
      '#modal-floorplan.fp-simi #fp-s564-stada{flex:0 1 auto;margin-right:auto;min-width:0;overflow:hidden;text-overflow:ellipsis}',
      '#modal-floorplan:not(.fp-simi) #fp-tl-sia .tl-fl{flex-wrap:wrap!important;overflow:visible!important}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(st);
  }

  // Vefja TeiknMerking (stimpilPx + sjalfStaerd) OG TeiknTakn (nyttMidi + fingrafar)
  let _wrappedMerking = false;
  let _wrappedTakn = false;

  function wrapMerking() {
    if (_wrappedMerking) return true;
    const TM = window.TeiknMerking;
    if (!TM || typeof TM.sjalfStaerd !== 'function') return false;
    _wrappedMerking = true;

    const origSjalf = TM.sjalfStaerd;
    TM.sjalfStaerd = function (grunnBreidd) {
      const base = origSjalf.apply(this, arguments);
      return isSimiModal() ? Math.max(12, Math.round(base * getScale())) : base;
    };

    if (typeof TM.stimpilPx === 'function') {
      const origPx = TM.stimpilPx;
      TM.stimpilPx = function (mk, cssWidth) {
        const base = origPx.apply(this, arguments);
        return (isSimiModal() && base) ? Math.max(12, base * getScale()) : base;
      };
    }
    return true;
  }

  function wrapTakn() {
    if (_wrappedTakn) return true;
    const TT = window.TeiknTakn;
    if (!TT || typeof TT.teiknaMerki !== 'function') return false;
    _wrappedTakn = true;

    if (typeof TT.nyttMidi === 'function') {
      const origMidi = TT.nyttMidi;
      TT.nyttMidi = function (ctx, m, mx, my, s) {
        if (isSimiModal()) {
          const sel = window.TeiknMerking && TeiknMerking.valid && TeiknMerking.valid();
          // Sýna „Nýtt · …" textaborða aðeins ef smellt var á merkið (annars hreint tákn án textahrúgu)
          if (sel !== m) return;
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

  function enforceReadableHeader(m) {
    const h2 = m.querySelector(':scope > .modal-hd h2');
    if (h2) {
      h2.style.setProperty('color', '#f8fafc', 'important');
      h2.style.setProperty('-webkit-text-fill-color', '#f8fafc', 'important');
    }
    const mx = m.querySelector('.fp-hd-grp .modal-x');
    if (mx) {
      mx.style.setProperty('color', '#f8fafc', 'important');
      mx.style.setProperty('-webkit-text-fill-color', '#f8fafc', 'important');
      mx.style.setProperty('background', 'linear-gradient(180deg,#283040,#141821)', 'important');
      mx.style.setProperty('border-color', 'rgba(255,255,255,.28)', 'important');
    }
    ['#fp-zoom span', '#fp-vm-zoom span'].forEach(sel => {
      const sp = m.querySelector(sel);
      if (sp) {
        sp.style.setProperty('color', '#f8fafc', 'important');
        sp.style.setProperty('background', 'rgba(15,19,28,.9)', 'important');
      }
    });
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

  // Hve mörg staðbundin px eru í 48 dp: síðan er teiknuð breiðari en skjárinn (innerWidth/screen.width) og glugginn með eigin zoom
  function stillaSnertingu(m) {
    const z = m.offsetWidth ? m.getBoundingClientRect().width / m.offsetWidth : 1;
    const sk = window.screen && screen.width ? Math.max(1, innerWidth / screen.width) : 1;
    const s = Math.round(Math.min(26, Math.max(6, (48 * sk / (z || 1) - 34) / 2))) + 'px';
    if (m.style.getPropertyValue('--s') !== s) m.style.setProperty('--s', s);
  }

  // SÍUR Í AUÐU BÖNDUNUM (25.12.2026): liggjandi teikning skilur eftir auðan flöt fyrir ofan og neðan á uppréttum skjá. Komist
  // flögurnar þar fyrir án þess að hylja teikninguna eru þær opnar og fjöldinn sést strax; í aðdrætti víkja þær. Smellur á
  // „Síur“ ræður yfir því í þessari opnun, og sé þeim lokað haldast þær lokaðar næst (á öllum tækjum).
  let _siurVal = null, _siurK = '';
  function sjalfarSiur(m) {
    if (_siurVal !== null) return;
    let b = null; try { b = window.TeiknVinnumynd && TeiknVinnumynd.bond ? TeiknVinnumynd.bond() : null; } catch (_) {}
    const main = m.querySelector('#fp-main'), sia = m.querySelector('#fp-sia'), gr = m.querySelector('#fp-vm-gr'), lokad = !!window.Vidmot && Vidmot.lesa('teikning.siur', null) === false;
    const k = [lokad, b && [b.efst, b.nedst, b.haed, b.thysjad].join(), main && main.offsetWidth, sia && sia.innerHTML.length, gr && gr.innerHTML.length + gr.style.top].join('|');
    if (_siurK === k) return; _siurK = k;
    const var_ = m.classList.contains('fp-s564-siur');
    let opid = !lokad && !!b && !b.thysjad;
    if (opid) {
      if (!var_) m.classList.add('fp-s564-siur');
      const mr = main.getBoundingClientRect(), z = main.offsetHeight ? mr.height / main.offsetHeight : 1;
      const s = sia && sia.getClientRects().length ? sia.getBoundingClientRect() : null, g = gr && gr.getClientRects().length ? gr.getBoundingClientRect() : null;
      opid = !!(s || g) && (!s || (s.top - mr.top) / z >= b.haed - b.nedst + 4) && (!g || (g.bottom - mr.top) / z <= b.efst - 4);
      if (!opid) m.classList.remove('fp-s564-siur');
    } else if (var_) m.classList.remove('fp-s564-siur');
    if (opid !== var_) updateBarUi();
  }

  // STAÐA VISTUNAR (25.12.2026): „Vista“ leit eins út hvort sem eitthvað var óvistað eða ekki. Aðeins sagt það sem 375 veit.
  function synaStodu(m) {
    const f = m.querySelector(':scope > .modal-ft'), F = window.FloorPlan, TV = window.TeiknVistun;
    if (!f || !F || !F.companyId || !TV || !TV.stada) return;
    let e = f.querySelector('#fp-s564-stada');
    if (!e) { e = document.createElement('span'); e.id = 'fp-s564-stada'; e.setAttribute('role', 'status'); f.insertBefore(e, f.querySelector(':scope > button:not(#fp-s564-veggir):not(#fp-s564-listi)')); }
    const s = TV.stada(F.companyId);
    let skipt = []; try { skipt = window.TeiknBord && TeiknBord.ovistadarHaedir ? TeiknBord.ovistadarHaedir().skipt : []; } catch (_) {}
    let t = 'Tækin vistast sjálfkrafa', k = '';
    if (s.gengur) t = 'Vistar…';
    else if (s.ovistad) { t = '⚠ Óvistað'; k = '_v'; }
    else if (skipt.length) { t = '⚠ Ný teikning óvistuð, ýttu á Vista'; k = '_v'; }
    else if (s.vistad) { const d = new Date(s.vistad); t = '✓ Vistað kl. ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); k = '_g'; }
    if (e.textContent !== t) e.textContent = t;
    if (e.className !== k) e.className = k;
  }

  function merkjaTolvu(opin) {
    const r = document.documentElement, sa = opin && document.querySelector('.sa494'), a = !!(sa && sa.getClientRects().length);
    if (r.classList.contains('fp-tolva-opid') !== a) r.classList.toggle('fp-tolva-opid', a);
  }

  // LISTINN UNDIR TEIKNINGUNNI (25.12.2026): Tæki og Merki opnast með listann sýnilegan eins og áður; takkinn fellir hann og
  // valið gildir í þeim ham þar til glugganum er lokað. Skoða og Verkfæri hafa engan lista og því engan takka.
  const LISTAR = { taeki: 'tæki', merki: 'merki' };
  function synaListatakka(m) {
    const f = m.querySelector(':scope > .modal-ft'); if (!f || !m.querySelector('#fp-panel')) return;
    let b = f.querySelector('#fp-s564-listi');
    if (!b) {
      b = document.createElement('button'); b.type = 'button'; b.id = 'fp-s564-listi'; b.className = 'btn btn-outline'; b.setAttribute('aria-controls', 'fp-panel');
      b.addEventListener('click', () => {
        const h = b.dataset.ham; if (!h) return;
        m.classList.toggle('fp-s564-f-' + h); synaListatakka(m); stillaRaemu(m);
        const mala = () => { try { window.dispatchEvent(new Event('resize')); } catch (_) {} };   // teikningin tekur við plássinu strax (sbr. 442)
        requestAnimationFrame(mala); setTimeout(mala, 300);
      });
      f.prepend(b);
      // 442 skiptir um ham í sama smelli; letrið á takkanum fylgir strax
      m.addEventListener('click', e => { if (e.target.closest && e.target.closest('#t442-hamir')) setTimeout(() => synaListatakka(m), 0); }, true);
    }
    const ham = Object.keys(LISTAR).find(h => m.classList.contains('t442-h-' + h)) || '';
    if (b.dataset.ham !== ham) b.dataset.ham = ham;
    if (!ham) return;
    const falinn = m.classList.contains('fp-s564-f-' + ham), t = (falinn ? '▴ Sýna ' : '▾ Fela ') + LISTAR[ham];
    if (b.textContent !== t) b.textContent = t;
    if (b.getAttribute('aria-expanded') !== String(!falinn)) b.setAttribute('aria-expanded', String(!falinn));
  }

  // Hve langt frá botni ræma valins merkis á að standa svo hún hylji hvorki Síur, síuflögurnar né Vinnumynd · 2D · 3D
  function stillaRaemu(m) {
    const h = ['taeki', 'merki'].find(x => m.classList.contains('t442-h-' + x)), bd = m.querySelector(':scope > .modal-bd'), main = m.querySelector('#fp-main');
    if (!h || !m.classList.contains('fp-s564-f-' + h) || !bd || !main || !main.offsetHeight) return;
    const mr = main.getBoundingClientRect(), z = mr.height / main.offsetHeight || 1; let upp = 0;
    ['#fp-s564-bar', '#fp-synval', '#fp-sia', '#fp-vm-gr'].forEach(s => {
      const e = main.querySelector(s), r = e && e.getClientRects().length ? e.getBoundingClientRect() : null;
      if (r && r.height && r.top > mr.top + mr.height * 0.55) upp = Math.max(upp, (mr.bottom - r.top) / z);
    });
    const v = Math.round((bd.getBoundingClientRect().bottom - mr.bottom) / z + (upp ? upp + 6 : 0)) + 'px';
    if (m.style.getPropertyValue('--s564-botn') !== v) m.style.setProperty('--s564-botn', v);
  }

  let _wasOpen = false;
  function ensure() {
    injectCss();
    wrapMerking();
    wrapTakn();
    const m = document.getElementById('modal-floorplan');
    if (!m) return;
    const open = m.classList.contains('open');
    if (!open) {
      _wasOpen = false; _siurVal = null; _siurK = ''; merkjaTolvu(false);
      if (m.classList.contains('fp-s564-siur')) m.classList.remove('fp-s564-siur');   // remove() skrifar class-eigindið þótt klasann vanti og vekur vaktir
      for (const h in LISTAR) if (m.classList.contains('fp-s564-f-' + h)) m.classList.remove('fp-s564-f-' + h);
      return;
    }

    if (shouldForceSimi() && !m.classList.contains('fp-simi')) {
      m.classList.add('fp-simi');
    }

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

    synaStodu(m);
    merkjaTolvu(!m.classList.contains('fp-simi'));
    if (!m.classList.contains('fp-simi')) return;
    enforceReadableHeader(m);
    polishHamButtons(m);
    stillaSnertingu(m);
    synaListatakka(m);

    const footer = m.querySelector(':scope > .modal-ft');
    if (footer && window.TeiknTurboPaint && !footer.querySelector('#fp-s564-veggir')) {
      const veggir = document.createElement('button');
      veggir.id = 'fp-s564-veggir';
      veggir.type = 'button';
      veggir.className = 'btn btn-outline';
      veggir.textContent = 'Veggir · TurboPrint';
      veggir.addEventListener('click', () => window.TeiknTurboPaint.opna({ mini: true }));
      footer.prepend(veggir);
    }

    const main = m.querySelector('#fp-main');
    if (main && !main.querySelector('#fp-s564-bar')) {
      const bar = document.createElement('div');
      bar.id = 'fp-s564-bar';
      bar.innerHTML =
        '<button type="button" data-s564="siur" title="Sýna eða fela síur og búnaðargreiningu">🎛 Síur</button>' +
        '<span class="_lb">Tákn</span>' +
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
          _siurVal = m.classList.toggle('fp-s564-siur');
          try { if (window.Vidmot) Vidmot.setja('teikning.siur', _siurVal); } catch (_) {}
          updateBarUi();
        } else if (act === 'dn') {
          setScale(getScale() - 0.08);
        } else if (act === 'up') {
          setScale(getScale() + 0.08);
        }
      });
      main.appendChild(bar);
    }
    updateBarUi();
    sjalfarSiur(m);
    stillaRaemu(m);
  }

  setInterval(() => { try { ensure(); } catch (_) {} }, 350);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ensure);
  else ensure();
})();
