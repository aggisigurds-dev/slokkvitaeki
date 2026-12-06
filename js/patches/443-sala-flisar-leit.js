/* === SALA · FLÍSAR: LEIT, STÆRRI MYNDIR, HRINGLAGA STÆKKUNARGLER (443) =======
 *
 * Agnar 04.10.2026 (S26, Brunakerfi-appið, Sala → Flísar): „geturðu stækkað
 * vörumyndirnar smá · lagað stækkunarglerið, eins og það sé teygt upp · og bætt
 * við leitarglugga fyrir allar vörur og þjónustu" (merkt í hausnum milli
 * „Þjónusta" og hakins „Sjá allar vörur og þjónustu").
 *
 *   1. MYNDIR — 28 px → 44 px í síma/appi (tölvan óbreytt).
 *   2. STÆKKUNARGLERIÐ (._pip-btn, 133) er <span role=button> 24 px breiður —
 *      261 `body.appmode .view [role=button]` gaf honum min-height 50 px og 12 px
 *      fyllingu: 24×50 sporöskja sem lá yfir upphafi nafnsins („uft" í stað „Duft").
 *      Hér 26 px hringur.
 *   3. LEIT — reitur í hausnum. Síar RAUNVERULEGU flísarnar eftir nafni (smellur
 *      bætir í körfuna eins og áður — engin ný körfuleið, pos.js ÓSNERT). Leitin á
 *      að ná í ALLAR vörur: meðan leitað er kveikir hún tímabundið á „Sjá allar
 *      vörur og þjónustu" og opnar „Sjá aðrar vörur", og skilar hvoru tveggja í
 *      fyrri stöðu þegar leitin er tæmd eða farið af síðunni. Íslenskir stafir
 *      jafngilda (þ=th, ð=d, æ=ae, á=a …), orðin mega standa í hvaða röð sem er.
 *
 * pos.js (vörðuð leið — kennitala) er ÓSNERT: CSS + hnútur í hausnum + síun á
 * flísum sem pos.js teiknar (vakt endurtekur síun þegar hún teiknar upp á nýtt).
 * Útlitsval eins vafra; engin gögn. 153/187 ÓSNERT.
 * ========================================================================== */
(() => {
  if (window.__salaLeit443) return;
  window.__salaLeit443 = true;

  const ID = '_sl-leit';
  const TALA = '_sl-tala';
  const GRIDS = ['pos-services', 'pos-products', 'pos-adrar-grid'];
  const K = ':not(#_s443a):not(#_s443b):not(#_s443c):not(#_s443d)';
  const SIMI = ['body.appmode #view-sala', 'html[data-viewmode="mobile"] #view-sala'];
  const s = (sel, css) => SIMI.map(z => sel.split(',').map(x => z + ' ' + x.trim() + K).join(',')).join(',') + '{' + css + '}';
  const SANS = '"IBM Plex Sans",system-ui,-apple-system,sans-serif';
  const MONO = '"JetBrains Mono",ui-monospace,monospace';
  const GLER = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%235b6573' stroke-width='2.4' stroke-linecap='round'%3E%3Ccircle cx='11' cy='11' r='6.5'/%3E%3Cpath d='M16 16l4.5 4.5'/%3E%3C/svg%3E\")";

  const CSS = [
    // 1. myndir
    s('.pos-svc > img,.pos-prod > img', 'width:44px!important;height:44px!important;object-fit:contain!important'),
    s('.pos-svc > .pos-tile-ic,.pos-prod > .pos-tile-ic', 'width:44px!important;height:44px!important'),
    // 2. stækkunarglerið
    s('._pip-btn', 'width:26px!important;height:26px!important;min-width:0!important;min-height:0!important;padding:0!important;line-height:1!important;top:5px!important;left:5px!important;border-radius:50%!important'),
    s('._pip-btn svg', 'width:13px!important;height:13px!important'),
    // 3. leitarreiturinn (alls staðar — ekkert breytist á tölvu nema reiturinn bætist við)
    '#' + ID + K + '{flex:1 1 160px!important;min-width:120px!important;max-width:360px!important;height:36px!important;min-height:0!important;margin:0 10px!important;padding:0 10px 0 32px!important;box-sizing:border-box!important;'
      + 'background:#eef1f6 ' + GLER + ' no-repeat 10px center / 15px 15px!important;border:1px solid rgba(20,24,34,.14)!important;border-radius:8px!important;'
      + 'box-shadow:inset 0 2px 5px rgba(0,0,0,.18)!important;font:13.5px/1.2 ' + SANS + '!important;color:#141822!important;outline:none}',
    '@media (max-width:600px){#' + ID + K + '{flex:1 1 100%!important;max-width:none!important;min-width:0!important;margin:4px 0!important;order:3}}',
    '#view-sala > div:nth-child(2) > div{min-width:0!important}',
    '#' + ID + K + ':focus{border-color:rgba(20,24,34,.38)!important}',
    '#' + TALA + K + '{flex:none!important;font:600 11px ' + MONO + '!important;color:#5b6573!important;white-space:nowrap!important;margin-right:8px!important}',
    // 13.10.2026 (hopp): hausinn „Þjónusta" teiknast 21 px hár (pos.js) og stækkar í 36 px þegar reiturinn hér bætist við —
    // allar flísarnar hoppuðu 10–15 px niður (CLS 0,044 við hverja opnun á Sölu, mælt). Hakið er í hausnum frá fyrstu
    // teikningu, svo það heldur 36 px frá byrjun. Í Lista-ham (299) er allt spjaldið falið, svo þetta sést ekki þar.
    '#pos-showall-wrap' + K + '{min-height:36px}',
    '#' + TALA + ':empty{display:none!important}',
    '._sl-ekkert{grid-column:1 / -1;padding:10px 4px;font:500 12.5px ' + SANS + ';color:#6b7483}'
  ].join('\n');

  function mountCss() {
    let st = document.getElementById('_sl-css');
    if (!st) { st = document.createElement('style'); st.id = '_sl-css'; (document.head || document.documentElement).appendChild(st); }
    if (st.textContent !== CSS) st.textContent = CSS;
  }

  // ── leit ────────────────────────────────────────────────────────────────
  const norm = x => String(x == null ? '' : x).toLowerCase()
    .replace(/þ/g, 'th').replace(/ð/g, 'd').replace(/æ/g, 'ae')
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '');   // NFKD: CO₂ (lækkað ₂) = co2
  let q = '';
  let fyrriAllar = null;      // hakið „Sjá allar vörur og þjónustu" áður en leit hófst
  let opnadiAdrar = false;    // leitin opnaði „Sjá aðrar vörur"

  const synilegt = el => !!(el && el.getClientRects().length && getComputedStyle(el).display !== 'none');

  // 05.11.2026 (Agnar: „afhverju þarf ég að biðja um þetta í hvert einasta skipti …" — kerfisbundið: Kóðafræðingur fann að LEIT breytti
  // stillingunni á ÞJÓNINUM, fyrir allar vélar): tímabundna „sýna allt" meðan leitað er var gert með því að haka í
  // #pos-showall og senda gervi-`change`; pos.js skrifar gildið á þjóninn (Vidmot 'sala.allarVorur') við HVERN change, líka þennan.
  // Leit að „duft" með hakið af skrifaði `true` á þjón allra véla og tæming skrifaði `false`; og færi maður af Sölu með virka leit
  // (App.switchView sendir ekki hashchange) hélst `true` á þjóninum.
  // Nú er yfirskriftin AÐEINS í minni: Vidmot.lesa('sala.allarVorur') skilar yfirAllar meðan leitað er (pos.js les hakið þannig), og
  // Vidmot.setja á þennan eina lykil er stöðvað meðan ÞESSI patch sendir change (sendir = true). Raunverulegt hak notandans
  // (sendir = false) skrifast eins og áður og endar yfirskriftina. pos.js ósnert (vörðuð leið).
  const ALLAR_VM = 'sala.allarVorur';
  let yfirAllar = null;     // tímabundið gildi meðan leitað er (aðeins minni); null = engin yfirskrift
  let sendir = false;       // true meðan þessi patch sendir change á hakið
  function settaVidmotHlif() {
    const V = window.Vidmot;
    if (!V || V.__s443) return;
    V.__s443 = true;
    const lesaOrig = V.lesa, setjaOrig = V.setja;
    V.lesa = function (k) { return (k === ALLAR_VM && yfirAllar !== null) ? yfirAllar : lesaOrig.apply(this, arguments); };
    V.setja = function (k) {
      if (k === ALLAR_VM) {
        if (sendir) return;                       // tilbúinn change frá leitinni — fer aldrei á þjóninn
        yfirAllar = null; fyrriAllar = null;      // raunverulegt val notandans gildir og endar yfirskriftina
      }
      return setjaOrig.apply(this, arguments);
    };
  }
  function settaHakid(cb, v) {
    sendir = true;
    try { cb.checked = v; cb.dispatchEvent(new Event('change', { bubbles: true })); } finally { sendir = false; }
  }

  function hefja() {
    const cb = document.getElementById('pos-showall');
    if (fyrriAllar === null) {
      fyrriAllar = !!(cb && cb.checked);
      if (cb && !cb.checked) { settaVidmotHlif(); yfirAllar = true; settaHakid(cb, true); }   // aðeins í minni — sjá athugasemd að ofan
    }
    const wrap = document.getElementById('pos-adrar-wrap'), btn = document.getElementById('pos-adrar-toggle');
    if (!opnadiAdrar && wrap && btn && !synilegt(wrap) && synilegt(btn)) { btn.click(); opnadiAdrar = true; }
  }
  function ljuka() {
    const cb = document.getElementById('pos-showall');
    if (fyrriAllar === false && cb && cb.checked) { yfirAllar = null; settaHakid(cb, false); }   // yfirskriftin burt, vistaða gildið (false) er óbreytt á þjóninum
    yfirAllar = null;
    fyrriAllar = null;
    if (opnadiAdrar) {
      const wrap = document.getElementById('pos-adrar-wrap'), btn = document.getElementById('pos-adrar-toggle');
      if (wrap && btn && synilegt(wrap)) btn.click();
      opnadiAdrar = false;
    }
  }

  // Vara má standa bæði á forsíðu og undir „Sjá aðrar vörur" (pos.js, Agnar 02.09) — í leit birtist hún einu sinni.
  const lykill = t => (t.classList.contains('pos-svc') ? 's' : 'p') + ':' + (t.getAttribute('data-id') || '');
  const erFlis = t => !!t.querySelector('.pos-tile-name');
  function fela(t, f) {
    if (f) { if (!t.hasAttribute('data-sl-falid')) { t.setAttribute('data-sl-falid', '1'); t.style.setProperty('display', 'none', 'important'); } }
    else if (t.hasAttribute('data-sl-falid')) { t.removeAttribute('data-sl-falid'); t.style.removeProperty('display'); }
  }
  function sia() {
    const ord = norm(q).trim().split(/\s+/).filter(Boolean);
    const sed = new Set();
    let fjoldi = 0;
    GRIDS.forEach(id => {
      const g = document.getElementById(id);
      if (!g) return;
      let iGrind = 0;
      let haus = null, hausSyn = false;
      const lokaHaus = () => { if (haus) fela(haus, ord.length && !hausSyn); };
      [...g.children].forEach(t => {
        if (t.classList.contains('_sl-ekkert')) return;
        if (!erFlis(t)) { lokaHaus(); haus = t; hausSyn = false; return; }   // flokkaheiti í „aðrar vörur"
        const k = lykill(t);
        const ok = !ord.length || (ord.every(o => norm(t.querySelector('.pos-tile-name').textContent).includes(o)) && !sed.has(k));
        if (ok) { iGrind++; hausSyn = true; if (ord.length) sed.add(k); }
        fela(t, !ok);
      });
      lokaHaus();
      fjoldi += iGrind;
      let tomt = g.querySelector(':scope > ._sl-ekkert');
      const vantar = ord.length && !iGrind && id !== 'pos-adrar-grid';
      if (vantar && !tomt) { tomt = document.createElement('div'); tomt.className = '_sl-ekkert'; g.appendChild(tomt); }
      if (tomt) {
        if (vantar) { const txt = 'Ekkert hér passar við „' + q.trim() + '"'; if (tomt.textContent !== txt) tomt.textContent = txt; }
        else tomt.remove();
      }
    });
    const tala = document.getElementById(TALA);
    const txt = ord.length ? fjoldi + ' fundust' : '';
    if (tala && tala.textContent !== txt) tala.textContent = txt;
  }

  // ── reiturinn í hausnum ─────────────────────────────────────────────────
  function festa() {
    const wrapAllar = document.getElementById('pos-showall-wrap');
    if (!wrapAllar) return;
    const haus = wrapAllar.parentElement;
    let inp = document.getElementById(ID);
    if (inp && inp.parentElement === haus) {
      // 14.10.2026 (hopp, mælt á síma): á meðan Sala er FALIN sást #pos-services ekki heldur, svo 2 s púlsinn hér faldi
      // reitinn — og við endurkomu birtist hann ekki fyrr en næsta umferð (~1 s): „Sýna allt" þrengdist og fór í tvær
      // línur, flísarnar 29 px niður (CLS 0,079 við aðra opnun). Lista-hamurinn er aðeins dæmdur þegar sýnin sést.
      const v = document.getElementById('view-sala'), sd = v ? v.style.display : '';
      if (!v || sd === 'none' || (!sd && !v.classList.contains('active'))) return;
      const svc = document.getElementById('pos-services');
      const flisar = !svc || synilegt(svc);          // Listi-hamurinn (299) hefur sína eigin leit
      if ((inp.style.display === 'none') === flisar) inp.style.display = flisar ? '' : 'none';
      return;
    }
    if (inp) inp.remove();
    inp = document.createElement('input');
    inp.id = ID;
    inp.type = 'search';
    inp.placeholder = 'Leita í vörum…';
    inp.setAttribute('aria-label', 'Leita í öllum vörum og þjónustu');
    haus.style.flexWrap = 'wrap';
    haus.style.gap = '6px';
    inp.autocomplete = 'off';
    inp.value = q;
    const tala = document.createElement('span');
    tala.id = TALA;
    const sec = haus.querySelector('.pos-sec');
    if (sec && sec.nextSibling) haus.insertBefore(inp, sec.nextSibling); else haus.insertBefore(inp, wrapAllar);
    haus.insertBefore(tala, wrapAllar);
    // Smellir/lyklar leka ekki upp í Sölu-hlustendur (skanninn hlustar á lyklaborð)
    ['click', 'keydown', 'keyup', 'keypress'].forEach(ev => inp.addEventListener(ev, e => e.stopPropagation()));
    inp.addEventListener('keydown', e => { if (e.key === 'Escape') { inp.value = ''; inp.dispatchEvent(new Event('input')); } });
    inp.addEventListener('input', () => {
      const var_ = q;
      q = inp.value;
      if (q.trim() && !var_.trim()) hefja();
      if (!q.trim() && var_.trim()) ljuka();
      sia();
    });
  }

  // ── vaktir: pos.js teiknar flísarnar upp á nýtt (innerHTML) → síun aftur ──
  let _t = 0;
  function seinna() {
    if (_t) return;
    _t = requestAnimationFrame(() => { _t = 0; festa(); if (q.trim()) sia(); });
  }
  function vakta() {
    const v = document.getElementById('view-sala');
    if (!v || v._sl443) return;
    v._sl443 = true;
    new MutationObserver(seinna).observe(v, { childList: true, subtree: true });
  }
  // Farið af Sölu með virka leit → hakið og „aðrar vörur" fara í fyrri stöðu
  window.addEventListener('hashchange', () => {
    if (!/^#sala\b/.test(location.hash) && q.trim()) {
      q = '';
      const inp = document.getElementById(ID); if (inp) inp.value = '';
      ljuka(); sia();
    }
  });

  // 14.10.2026 (hopp, mælt á síma og í Skjár-ham): vaktin hér að ofan skilar sér í rAF (252), svo reiturinn kom
  // ~200 ms eftir að hausinn var málaður. Á mjóum skjá brotnar hausinn þá öðruvísi um og flísarnar færðust (CLS allt
  // að 0,37 í Skjár-ham, 0,09 í Sími-ham). pos.js sendir 'sala-catalog-rendered' strax eftir teikningu — reiturinn er
  // settur inn þar, í sama verki. Vaktin og tímamælarnir standa áfram sem bakvörður. pos.js er ósnert.
  document.addEventListener('sala-catalog-rendered', () => { try { mountCss(); festa(); if (q.trim()) sia(); } catch (_) {} });

  function boot() { mountCss(); vakta(); festa(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  [400, 1500, 4000].forEach(ms => setTimeout(boot, ms));
  setInterval(() => { if (document.getElementById('view-sala')) { vakta(); festa(); } }, 2000);

  window.SalaLeit = { leita: v => { const i = document.getElementById(ID); if (i) { i.value = v || ''; i.dispatchEvent(new Event('input')); } }, version: '443' };
  console.log('[patch-443] Sala-flísar: leit, myndir, stækkunargler');
})();
/* === END SALA FLÍSAR LEIT === */
