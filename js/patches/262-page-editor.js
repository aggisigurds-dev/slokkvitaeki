/* === STÍLSTJÓRI — 🎨 lifandi útlits-ritill (262) ============================
 *
 * A small paint-palette icon (#_pe-btn) in the Brunastál banner (.bb-face,
 * beside Sími/Tafla/Skjár, before .bb-rightwrap) opens Stilla útlit. Lives in
 * .bb-face — not inside .bb-rightwrap — so 314/mobile.css hiding the clock
 * wrap never swallows the activator. Quiet floating fallback only when the
 * banner face is missing. In ?devframe= children the 🎨 stays; click posts
 * slokk-pe-toggle to the parent, which opens #_pe-panel in #_devframe-editor
 * (320 hides the child's panel). Native Sími/Öpp on a wide window opens the
 * device frame first so the editor sits beside the phone, not inside it.
 *
 * Docked panel: pick any element and restyle live (sliders, litir, halli,
 * leturgerð, stíla-safn, bakgrunnur). Saved via AppSettings /
 * page_editor_v1_json. Scope: „Þessi síða" eða „Allar síður".
 *
 * Símarammi (320): ritillinn situr í #_devframe-editor UTAN iframe. Live-málning
 * (#_pe-overrides, bakgrunnar, svæði, pikk) skrifar í iframe.contentDocument
 * — appið sem Agnar horfir á — og í foreldrið til að persist/vista haldist.
 * ========================================================================== */
(() => {
  if (window.__pageEditorInstalled) return;
  window.__pageEditorInstalled = true;

  const IN_DEVFRAME = !!(new URLSearchParams(location.search).get('devframe'));
  const PE_FRAME_MSG = 'slokk-pe-toggle';

  // Live-málning: þegar símaramminn er opinn er sýnilega síðan iframe-skjalið,
  // ekki dimmda hub-inn bak við overlay. persist() skrifar samt í AppSettings
  // eins og áður. Foreldrið fær sömu CSS-yfirskriftir svo vistað helst í samræmi.
  function frameEl() {
    try {
      if (IN_DEVFRAME) return null;
      const f = window.SlokkDevFrame && typeof SlokkDevFrame.iframe === 'function' && SlokkDevFrame.iframe();
      if (f && f.contentDocument && f.contentDocument.documentElement) return f;
    } catch (_) {}
    return null;
  }
  function frameDoc() {
    try { const f = frameEl(); return (f && f.contentDocument) || null; } catch (_) { return null; }
  }
  function liveDoc() { return frameDoc() || document; }
  function paintDocs() {
    const out = [document];
    const fd = frameDoc();
    if (fd && fd !== document) out.push(fd);
    return out;
  }
  function activeViewEl() {
    const doc = liveDoc();
    const selector = '.view.active[id]';
    try {
      return doc === document && window.DomKynslod
        ? DomKynslod.qs(selector) : doc.querySelector(selector);
    } catch (_) { return null; }
  }

  const KEY = 'page_editor_v1_json';
  const BTN_ID = '_pe-btn';
  const PANEL_ID = '_pe-panel';
  // Minnsta hausbreidd (px) þar sem tenglarnir á Útlitsvinnustofuna komast fyrir í titilröðinni.
  const UV_BREITT = 540;
  const STYLE_ID = '_pe-overrides';
  const HL_ID = '_pe-highlight';

  let state = { rules: [], bg: { all: null, pages: {} }, favs: [], zones: {}, zoom: {} };
  let target = null;        // currently selected DOM element
  // Agnar 23.09 21:03 (sími, Kröfu yfirlit): „Velja hlut … just falls out of chosen“. Síðurnar endurteikna listana
  // sína (innerHTML) — m.a. þegar stillingar vistast — og þá er valdi hnúturinn ekki lengur í trénu: veljarinn
  // reiknaðist af lausum hnút (engin sýn → gildissvið 'all', stubbur af slóð) og næsta breyting lenti hvergi.
  // Nú er veljarinn og sýnin geymd við val, og hnúturinn fundinn aftur með þeim áður en nokkuð er lesið eða skrifað.
  let targetSel = null, targetVid = null;
  function rememberTarget(el) { try { targetSel = el ? relSelector(el, false) : null; targetVid = el ? viewIdOf(el) : null; } catch (_) { targetSel = null; targetVid = null; } }
  function resolveTarget() {
    if (!target || target.isConnected || !targetSel) return target;
    try {
      const doc = liveDoc();
      const root = (targetVid && doc.getElementById(targetVid)) || doc;
      const nt = targetSel === ':scope' ? doc.getElementById(targetVid) : root.querySelector(targetSel);
      if (nt) target = nt;
    } catch (_) {}
    return target;
  }
  let picking = false;      // element-pick mode
  let scope = 'page';       // 'page' | 'all'
  let matchMode = 'one';    // 'one' = just this element, 'many' = every matching element (tag+class, no nth-of-type)
  let extraTargets = [];    // „Velja marga" (2026-08-26): fleiri valdir hlutir — sömu breytingar á alla
  let multiPick = false;    // ☑-hamur: smellir BÆTA VIÐ valið í stað þess að skipta um
  // Dokkun (2026-08-26, ósk Agnars): 'side' = hliðarpanel, 'bottom' = botn-sheet.
  // Vistast per tæki. 2026-08-29 (Agnar: „útlitssstýrikerfið er eiginlega
  // hræðilegt á desktop"): á Skjá/breiðum skjá er hlið sjálfgefið — botn-
  // sheetið varð að stóru tómu hvítu vinnusvæði sem huldi töfluna.
  // 15.10.2026 (regla Agnars): dokkun og dregin breidd eru EÐLISLÆGT ólík á síma og tölvu → Vidmot.lesaTaeki/
  // setjaTaeki ('pe.dock', 'pe.sideW') — eitt gildi fyrir allar tölvurnar fimm, annað fyrir síma. Gömlu lyklarnir
  // 'pe_dock'/'pe_side_w' eru aðeins einskiptis upphafsgildi. Skrifað aðeins við smell á Botn/Hlið og við lok
  // dráttar — ALDREI sjálfkrafa við hleðslu (gamla preferDesktopDock skrifaði 'side' við hleðslu; hætt því).
  let dock = 'side';
  function lesaDock() {
    try {
      if (!window.Vidmot) return;
      Vidmot.flytja('pe.dock@' + Vidmot.taeki(), 'pe_dock', v => (v === 'side' || v === 'bottom') ? v : undefined);
      const d = Vidmot.lesaTaeki('pe.dock', 'side');
      dock = (d === 'bottom') ? 'bottom' : 'side';
    } catch (_) {}
  }
  lesaDock();
  let _saveT = null;
  // Skjár-hamur (data-viewmode=desktop) eða breiður gluggi — ekki sími/tafla.
  // Agnar 23.09 20:55 (skjámynd úr Fjármál-appinu): síminn leggur út 980 px (Tölvusíðu-hamur) svo innerWidth ≥ 900
  // taldist „tölva" og ritillinn varð 320 px hliðardálkur ofan á síðunni. Alvöru sími/app er ALDREI tölvu-UI hér.
  function isPhoneLike() {
    try {
      if (document.documentElement.classList.contains('slokk-phone-dev')) return true;
      if (document.body && document.body.classList.contains('appmode')) return true;
      const short = Math.min(screen.width || 0, screen.height || 0);
      return (short > 0 && short <= 500) || ((navigator.maxTouchPoints || 0) > 1 && short > 0 && short <= 700);
    } catch (_) { return false; }
  }
  function isDesktopUi() {
    try {
      if (isPhoneLike()) return false;
      const vm = document.documentElement.getAttribute('data-viewmode') || '';
      if (vm === 'desktop') return true;
      if (vm === 'mobile' || vm === 'table') return false;
      return window.innerWidth >= 900;
    } catch (_) { return window.innerWidth >= 900; }
  }
  function preferDesktopDock() {
    // Nýjasta val (líka frá annarri vél) tekur gildi við opnun ritilsins. Hafi ekkert verið valið á tölvu
    // er hlið sjálfgefið — aðeins í minni, EKKERT skrifað á þjón við hleðslu (regla 15.10.2026).
    lesaDock();
    try { lesaSideW(); } catch (_) {}
    if (!isDesktopUi()) return;
    try {
      if (window.Vidmot && Vidmot.lesaTaeki('pe.dock', null) == null) dock = 'side';
    } catch (_) { dock = 'side'; }
  }
  let undoStack = [];       // snapshot() before each mutation → ↩ Afturkalla pops the last one
  const UNDO_MAX = 20;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cssEsc = s => (window.CSS && CSS.escape) ? CSS.escape(s) : String(s).replace(/[^\w-]/g, '\\$&');

  // ── persistence ───────────────────────────────────────────────────────────
  function loadState() {
    if (workingLook && workingLook.showing) return;
    try {
      const raw = window.AppSettings && AppSettings.path ? AppSettings.path(KEY) : null;
      if (raw) state = Object.assign({ rules: [], bg: { all: null, pages: {} }, favs: [], zones: {}, zoom: {} }, JSON.parse(raw));
      if (!state.bg) state.bg = { all: null, pages: {} };
      if (!state.bg.pages || typeof state.bg.pages !== 'object') state.bg.pages = {};
      if (!Array.isArray(state.rules)) state.rules = [];
      if (!Array.isArray(state.favs)) state.favs = [];
      if (!Array.isArray(state.versions)) state.versions = [];
      if (!Array.isArray(state.customLinks)) state.customLinks = [];
      if (!state.pageLinks || typeof state.pageLinks !== 'object') state.pageLinks = {};
      if (!state.zones || typeof state.zones !== 'object') state.zones = {};
      if (!state.zoom || typeof state.zoom !== 'object') state.zoom = {};
    } catch (_) {}
    // 17.09.2026 yfirferð: þögnin er RÉTT hér — þetta er lestur/snyrting á
    // innlesnu ástandi og fallback-gildin að ofan eru gild byrjunarstaða.
  }
  // 17.09.2026: AppSettings.save skilar false og kastar ekki — og hér var hvorki
  // beðið eftir henni né niðurstaðan lesin. Allar stílbreytingar (CSS-yfirskriftir,
  // svæði, uppáhöld, útgáfur) gátu því horfið ÞÖGULT: útlitið hélst á skjánum af
  // því applyCss keyrði, en við næstu hleðslu var allt komið til baka.
  // 23.09.2026 (Agnar, sími, Kröfu yfirlit: „Velja hlut … just falls out of chosen“): reglan komst á þjóninn en
  // AppSettings.onChange — sem aðrar síður kveikja oft (166 vistar sjálf) — kallaði loadState() úr skyndiminni sem
  // var enn GAMALT, og yfirskrifaði ástandið í minni: reglan hvarf úr CSS-inu þótt hún sæti á þjóninum. Mælt 23.09:
  // __peColorSels bar veljann en _pe-overrides ekki. Meðan breyting bíður vistunar, eða rétt eftir eigin vistun,
  // er ekkert endurhlaðið — okkar ástand er það nýjasta.
  let _lastSaveAt = 0, _dirty = false;
  let workingLook = null;
  const copyLookState = value => JSON.parse(JSON.stringify(value));
  const savedLook = () => window.AppSettings?.path?.(KEY) ?? null;
  const previewingLook = () => !!workingLook?.showing;

  function newWorkingLook() {
    if (_dirty || _saveT) { toast('Bíddu þar til síðasta breyting hefur vistast.'); return; }
    const original = copyLookState(state);
    workingLook = { original, draft: copyLookState(original), baseline: savedLook(), history: [], showing: false, publishing: false };
    showWorkingLook(true);
  }

  function showWorkingLook(show) {
    if (!workingLook || workingLook.publishing || workingLook.showing === show) return;
    if (show && (_dirty || _saveT)) { toast('Bíddu þar til síðasta breyting hefur vistast.'); return; }
    if (show) {
      workingLook.live = state;
      workingLook.liveHistory = undoStack.splice(0);
      state = workingLook.draft;
      undoStack.push(...workingLook.history);
    } else {
      workingLook.draft = state;
      workingLook.history = undoStack.splice(0);
      state = workingLook.live;
      undoStack.push(...workingLook.liveHistory);
    }
    workingLook.showing = show;
    if (!show && savedLook() !== workingLook.baseline) loadState();
    applyCss();
  }

  function workingLookChanges() {
    if (!workingLook) return [];
    const {original, draft} = workingLook;
    return [['rules','Stílar'],['bg','Bakgrunnar'],['zoom','Stækkun']].filter(([key]) =>
      JSON.stringify(original[key]) !== JSON.stringify(draft[key])).map(([, label]) => label);
  }

  async function publishWorkingLook() {
    if (!workingLook || workingLook.publishing) return;
    const changes = workingLookChanges();
    if (!changes.length) { toast('Engar útlitsbreytingar til að birta.'); return; }
    if (savedLook() !== workingLook.baseline) {
      toast('Virkt útlit breyttist síðan drögin voru stofnuð. Opnaðu ný drög til að vinna út frá nýjustu útgáfu.');
      return;
    }
    if (!confirm('Virkja Útlit nr. 2?\n\nBreytt svæði: ' + changes.join(', ') + '\nFyrra útlit verður vistað undir Þemapökkum.')) return;
    const edit = workingLook;
    const next = copyLookState(edit.original);
    for (const key of ['rules','bg','zoom']) next[key] = copyLookState(edit.draft[key]);
    const now = new Date();
    next.versions.push({
      name: 'Fyrir birtingu · ' + now.toLocaleString('is-IS'), savedAt: now.toISOString(),
      rules: edit.original.rules, bg: edit.original.bg, zones: edit.original.zones,
      zoom: edit.original.zoom, tables: tableLookGet()
    });
    edit.publishing = true;
    renderPanel();
    let ok = false;
    try { ok = !!(await window.AppSettings?.save?.({ [KEY]: JSON.stringify(next) })); } catch (_) {}
    edit.publishing = false;
    if (!ok) {
      toast('Birting hefur ekki verið staðfest. Athugaðu stöðuna áður en þú reynir aftur.');
      renderPanel();
      return;
    }
    showWorkingLook(false);
    workingLook = null;
    state = next;
    _lastSaveAt = Date.now();
    applyCss();
    renderPanel();
    toast('Útlit nr. 2 virkt.');
  }
  function ownChangeInFlight() { return previewingLook() || !!workingLook?.publishing || !!_saveT || _dirty || (Date.now() - _lastSaveAt) < 2500; }
  function persist() {
    applyCss();
    if (previewingLook()) { workingLook.draft = state; return; }
    _dirty = true;
    if (_saveT) clearTimeout(_saveT);
    _saveT = setTimeout(async () => {
      _saveT = null;
      let ok = false;
      try { ok = !!(window.AppSettings && AppSettings.save && await AppSettings.save({ [KEY]: JSON.stringify(state) })); }
      catch (_) { ok = false; }
      _lastSaveAt = Date.now(); _dirty = false;
      if (!ok) {
        try { if (window.logProblem) window.logProblem('page_editor_save_failed', 'AppSettings.save(' + KEY + ') skilaði ekki árangri'); } catch (_) {}
        toast('⚠ Stílbreytingin vistaðist EKKI — hún hverfur við næstu hleðslu. Reyndu aftur.');
      }
    }, 400);
  }

  /* ÚTSKOLUN VIÐ LOKUN (05.10.2026) — Agnar: „skoða þessi mælitæki líka".
   *
   * Stílstjórinn tafði vistun í 400 ms og hafði ENGA útskolun. Loki notandinn
   * glugganum, skipti um app eða læsi símanum innan þeirrar biðar fór stílbreytingin
   * aldrei á þjóninn — og toastið „vistaðist EKKI" birtist ekki heldur, því
   * tímamælirinn fór aldrei af stað. Þögult.
   *
   * Hann fannst EKKI í fyrstu útgáfu `audit-vistun-timarar`: hlustarinn á reitnum er
   * nefnt fall, og vörðurinn las þá aðeins innfelldan líkama og flokkaði þetta sem
   * bendilhandtak. Listunin (`--listi`) afhjúpaði það. Verkfærið var lagað fyrst,
   * svo fundust þessi tvö.
   *
   * `AppSettings.saveVidLokun` er sama `app_settings_merge`-kallið og venjulega leiðin,
   * sent beint á PostgREST með keepalive (papp 85) — svo það lifir af að síðan hverfi.
   */
  function skolaStilVidLokun() {
    if (!_saveT) return;
    clearTimeout(_saveT); _saveT = null;
    const o = {}; o[KEY] = JSON.stringify(state);
    try {
      if (window.AppSettings && typeof AppSettings.saveVidLokun === 'function' && AppSettings.saveVidLokun(o)) return;
      if (window.AppSettings && AppSettings.save) AppSettings.save(o);   // of stórt fyrir keepalive → venjulega leiðin
    } catch (_) {}
  }
  window.addEventListener('pagehide', skolaStilVidLokun);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') skolaStilVidLokun(); });
  // ── undo ──────────────────────────────────────────────────────────────────
  // Called BEFORE every state mutation (setDecl/applySize/applyPreset/reset/
  // bakgrunnur/favorites) so „↩ Afturkalla" can step back one change at a time.
  // In-memory only (not synced) — a fresh page load starts with an empty stack.
  // Debounced: a slider drag fires setDecl/applySize dozens of times per second
  // — without this, one drag would eat the whole undo stack and „↩" would only
  // creep back one tiny increment. Collapsing rapid-fire pushes into a single
  // step means one undo reverts one whole slider drag / preset click / reset.
  let _lastSnapAt = 0;
  function snapshot() {
    const now = Date.now();
    if (undoStack.length && now - _lastSnapAt < 600) return;
    _lastSnapAt = now;
    try { undoStack.push(JSON.stringify(state)); if (undoStack.length > UNDO_MAX) undoStack.shift(); } catch (_) {}
  }
  function undo() {
    if (!undoStack.length) { toast('Ekkert til að afturkalla'); return; }
    try { state = JSON.parse(undoStack.pop()); } catch (_) { return; }
    persist(); renderPanel();
  }

  // ── selector + scope helpers ────────────────────────────────────────────────
  function viewIdOf(el) { const v = el.closest ? el.closest('.view') : null; return v && v.id ? v.id : null; }
  // general=true (📑 Alla eins mode) skips the :nth-of-type disambiguation at
  // EVERY step, so the selector matches every sibling with the same tag+class
  // (e.g. every row in a table) instead of pinning to just the one clicked.
  function relSelector(el, general) {
    if (el.matches('.view[id]')) return ':scope';
    const parts = [];
    let node = el;
    const stopBody = (el.ownerDocument && el.ownerDocument.body) || document.body;
    while (node && node.nodeType === 1 && !node.classList.contains('view') && node !== stopBody) {
      if (node.id && !general) { parts.unshift('#' + cssEsc(node.id)); break; }
      let part = node.tagName.toLowerCase();
      const cls = Array.prototype.slice.call(node.classList).filter(c => c && !/(^active$|^on$|^open$|^show$|^selected$|^_pe-)/.test(c)).slice(0, 2);
      if (cls.length) part += '.' + cls.map(cssEsc).join('.');
      if (!general) {
        const parent = node.parentNode;
        if (parent && parent.children) { const sibs = Array.prototype.slice.call(parent.children).filter(x => x.tagName === node.tagName); if (sibs.length > 1) part += ':nth-of-type(' + (sibs.indexOf(node) + 1) + ')'; }
      }
      parts.unshift(part);
      node = node.parentNode;
      if (parts.length >= 5) break;
    }
    return parts.join(' > ') || el.tagName.toLowerCase();
  }
  // Effective scope for the current target: 'all', or the enclosing view id.
  function targetScope() {
    if (scope === 'all') return 'all';
    const vid = target ? viewIdOf(target) : null;
    return vid || 'all';   // elements outside any view are global-only
  }
  function ruleFor(sel, scp, create) {
    // Öryggisventill: selector án nokkurs klasa/#id/[attr]-akkeri — bert
    // element-heiti („svg", „div") EÐA keðja af berum heitum
    // („div > div > div > div > div", 2026-08-17: litaði ALLAN texta appsins
    // hvítan) — á ÖLLUM síðum næði yfir allt appið. Færum slíka reglu
    // sjálfkrafa á síðuna sem er opin.
    if (scp === 'all' && sel !== ':scope' && !/[.#\[]/.test(String(sel || ''))) {
      const cur = activeViewEl();
      if (cur && cur.id) {
        scp = cur.id;
        try { toast('„' + sel + '" er of vítt fyrir allar síður — vistað á þessa síðu í staðinn.'); } catch (_) {}
      } else {
        return null;   // engin síða opin → sleppum frekar en að lita allt appið
      }
    }
    let r = state.rules.find(x => x.sel === sel && x.scope === scp);
    if (!r && create) { r = { sel, scope: scp, decls: {} }; state.rules.push(r); }
    return r;
  }
  function currentRule(create) {
    resolveTarget();
    if (!target) return null;
    return ruleFor(relSelector(target, matchMode === 'many'), targetScope(), create);
  }

  // ── css injection ───────────────────────────────────────────────────────────
  // 2026-08-05 (hraða-/þema-úttekt): EIN mis-smellt regla — `svg` með gildissvið
  // „allar síður" — lenti hér inni og litaði ÖLL tákn í appinu #f4f3e6 með
  // !important, svo engin táknmynd hélt sínum lit fyrr en hún þvingaði hann
  // inline. Bert element-heiti á öllum síðum er alltaf slys: það nær yfir
  // hundruð hluta sem notandinn sá aldrei. Slíkar reglur eru hunsaðar hér (og
  // aldrei búnar til framar — sjá ruleFor).
  const BARE_TAG = /^[a-z][a-z0-9]*$/i;
  function isGlobalTagRule(r) {
    return r && r.scope === 'all' && BARE_TAG.test(String(r.sel || '').trim());
  }

  // Eigindin sem eiga að ná NIÐUR Í frumurnar þegar valin er heil tafla.
  // Aðeins þau sem frumur eiga sjálfar — ekki t.d. border/breidd á töflunni.
  const CELL_PROPS = ['font-size', 'line-height', 'font-weight', 'font-family',
    'letter-spacing', 'color', 'padding-top', 'padding-bottom', 'padding-left', 'padding-right'];
  // Nær valinn velji YFIR töflu? Flett upp í DOM-inu og svarið geymt per
  // applyCss-keyrslu (sami velji kemur oft fyrir og querySelector er ekki ókeypis).
  //
  // 2026-09-10 (Agnar 27.08: „FELLUR ENN: Letur 9→23, taflan breytist EKKERT").
  // Spurningin var áður hvort veljarinn VÆRI tafla (`el.tagName === 'TABLE'`).
  // En í gegnum „🎯 Velja hlut" lendir smellurinn nánast alltaf á UMLYKJANDI
  // DIV-inu (breadcrumb Agnars: „…div > div.thm…"), ekki á <table> sjálfri.
  // Þá var þetta false, frumu-speglunin sleppt ÞEGJANDI, letrið lenti á div-inu
  // og frumurnar héldu sínu eigin font-size — sleðinn hreyfðist en ekkert sást.
  // Mælt á lifandi síðu (#arsskodun, 1 tafla / 51 tr / 700 td):
  //   valið div.thm, Letur 14→23  ⇒  div 14→23px, td 13→13px  (ekkert gerðist)
  //   valin taflan sjálf, Letur 11→23 ⇒  tafla 11→23px, td 13→23px  (virkaði)
  // Núna spyrjum við hvort veljarinn SÉ tafla EÐA INNIHALDI töflu.
  let _tblCache = null;
  function selHitsTable(sel) {
    if (_tblCache && sel in _tblCache) return _tblCache[sel];
    let hit = false;
    paintDocs().forEach(d => {
      if (hit) return;
      try {
        const els = d.querySelectorAll(sel);
        if (!els.length) return;
        // 1) veljarinn sjálfur er tafla (t.d. „📊 Taflan"-takkinn)
        for (let i = 0; i < els.length && i < 40; i++) {
          if (els[i].tagName === 'TABLE') { hit = true; return; }
        }
        // 2) …eða hann UMLYKUR töflu (töfluramminn, .thm, .data-table-wrap …).
        //    Ein fyrirspurn í stað lykkju — querySelector hættir við fyrsta hitt.
        if (d.querySelector(sel + ' table')) hit = true;
      } catch (_) {}
    });
    if (_tblCache) _tblCache[sel] = hit;
    return hit;
  }
  function applyCss() {
    _tblCache = {};
    let css = '';
    // ── SÍÐU-ZOOM ───────────────────────────────────────────────────────────
    // Agnar 29.08: „kannski eins og zoom out 20%". `zoom` er notað en EKKI
    // `transform:scale()`: scale minnkar aðeins myndina og skilur eftir sama
    // pláss, svo spjöldin héldu sinni hæð og ekkert ynnist. `zoom` reiknar
    // umbrotið upp á nýtt — kortin verða raunverulega lægri og fleiri komast
    // á skjáinn, sem var tilgangurinn.
    for (const vid in (state.zoom || {})) {
      const z = state.zoom[vid];
      if (!z || z === 100) continue;
      css += '#' + vid + '#' + vid + '{zoom:' + (z / 100) + '}' + String.fromCharCode(10);
    }
    const colorSels = [];
    const workspaceStyles = [];
    for (const r of state.rules) {
      const keys = r.decls ? Object.keys(r.decls) : [];
      if (!keys.length) continue;
      if (isGlobalTagRule(r)) {
        console.warn('[stílstjóri] hunsa alheimsreglu á berum tag-velja:', r.sel, r.decls);
        continue;
      }
      const body = keys.map(p => p + ':' + r.decls[p] + (/!important/.test(r.decls[p]) ? '' : ' !important')).join(';');
      const cellProps = keys.filter(p => CELL_PROPS.indexOf(p) >= 0);
      // Tvöfalt id (#view-x#view-x) + html-forskeyti: Stílstjóra-reglan á að
      // VINNA á contrast-/þema-læsingum með !important id-pinnum (232/313
      // o.fl.) — notandinn valdi þetta sjálfur (Agnar 26.08: „næ ekki að
      // breyta litnum af neinum af fyrirsögnunum").
      const page = r.scope === 'all' ? 'html .view[id]' : 'html body #' + cssEsc(r.scope) + '#' + cssEsc(r.scope);
      const sel = r.sel === ':scope' ? page : r.scope === 'all' ? 'html ' + r.sel : page + ' ' + r.sel;
      const rule = sel + '{' + body + '}\n';
      if (r.sel === ':scope') workspaceStyles.push(rule);
      else css += rule;
      // TAFLA: frumurnar (th/td) hafa sínar EIGIN letur-, lita- og bil-reglur í
      // stílblöðum appsins, svo regla sem sett er á <table> erfist aldrei niður
      // í þær — taflan leit út fyrir að vera ósnert þótt sleðinn hreyfðist
      // (Agnar 26.08: „Letur fór 14→9 í panelinum en taflan breyttist EKKERT").
      // Speglum því frumu-eigindunum yfir á th/td. Röðin skiptir máli: þessi
      // regla kemur Á EFTIR töflu-reglunni og er sértækari, svo hún vinnur.
      // Bil-eigindin fara líka hingað — það er raunveruleg röð-hæð í töflu
      // (padding á <table> gerir ekkert sýnilegt).
      if (cellProps.length && selHitsTable(sel)) {
        const cellBody = cellProps
          .map(p => p + ':' + r.decls[p] + (/!important/.test(r.decls[p]) ? '' : ' !important')).join(';');
        css += sel + ' th,' + sel + ' td{' + cellBody + '}\n';
      }
      if (r.decls.color) colorSels.push(sel);
    }
    window.__peColorSels = colorSels;
    const bgDecl = (value, fixed) => value.startsWith('css:')
      ? 'background:' + value.slice(4) + ' !important'
      : 'background:url(' + JSON.stringify(value) + ') center / cover no-repeat' +
        (fixed ? ' fixed' : '') + ' !important';
    // Important declarations in a layer take precedence over the unlayered
    // theme backgrounds. Page overrides are more specific than the shared one.
    const backgrounds = [];
    if (typeof state.bg?.all === 'string' && state.bg.all) backgrounds.push('body,.view[id]{' + bgDecl(state.bg.all, true) + '}');
    for (const [id, value] of Object.entries(state.bg?.pages || {})) {
      if (typeof value === 'string' && value) backgrounds.push('.view#' + cssEsc(id) + '{' + bgDecl(value, false) + '}');
    }
    if (backgrounds.length || workspaceStyles.length) {
      css += '@layer page-editor-workspace{\n' + backgrounds.concat(workspaceStyles).join('\n') + '\n}\n';
    }
    paintDocs().forEach(d => {
      try {
        let st = d.getElementById(STYLE_ID);
        if (!st) { st = d.createElement('style'); st.id = STYLE_ID; (d.head || d.documentElement).appendChild(st); }
        st.textContent = css;
      } catch (_) {}
    });
    try { scrubContrastInk(); } catch (_) {}
  }
  // 313-contrast-clarity skrifar inline-lit með !important (merkir data-cc313).
  // Þegar Stílstjórinn á lit-reglu sem nær yfir hlutinn víkur inline-liturinn
  // svo val notandans sjáist strax — 313 sleppir honum svo framvegis.
  function controlsColor(el) {
    const sels = window.__peColorSels || [];
    // 28.12.2026 (afköst): eitt sameinað kall í stað ~75 á hvern hlut; sé einhver veljari ógildur er farið í gömlu lykkjuna
    if (sels.length && el.closest) { try { return !!el.closest(sels.join(',')); } catch (_) {} }
    for (let i = 0; i < sels.length; i++) {
      try { if (el.closest && el.closest(sels[i])) return true; } catch (_) {}
    }
    return false;
  }
  function scrubContrastInk() {
    paintDocs().forEach(d => {
      d.querySelectorAll('[data-cc313]').forEach(el => {
        if (controlsColor(el)) { el.style.removeProperty('color'); el.removeAttribute('data-cc313'); }
      });
    });
  }

  // Set/clear one declaration on the current target.
  // Rule fyrir AUKA-valinn hlut (Velja marga) — sama leið og currentRule.
  function ruleForEl(el, create) {
    const scp = scope === 'all' ? 'all' : (viewIdOf(el) || 'all');
    return ruleFor(relSelector(el, matchMode === 'many'), scp, create);
  }
  // Keyrir fn á reglu aðal-valsins OG hvers auka-valins hlutar (Velja marga).
  function eachRule(create, fn) {
    const seen = {};
    const r0 = currentRule(create);
    if (r0) { fn(r0); seen[r0.scope + '|' + r0.sel] = 1; }
    extraTargets.forEach(el => {
      if (!el || !el.isConnected) return;
      const r = ruleForEl(el, create); if (!r) return;
      const k = r.scope + '|' + r.sel; if (seen[k]) return; seen[k] = 1;
      fn(r);
    });
    return r0;
  }
  function setDecl(prop, val) {
    snapshot();
    const r0 = eachRule(true, r => {
      if (val === '' || val == null) delete r.decls[prop]; else r.decls[prop] = val;
    });
    if (!r0) return;
    persist();
  }
  function getDecl(prop) { const r = currentRule(false); return r && r.decls ? r.decls[prop] : undefined; }
  // Apply a numeric size (from slider OR manual number box). Padding V/H set BOTH
  // sides and drop any `padding` shorthand so squared buttons actually shrink.
  // CSS-eigindi sem TAKA EKKI einingu. Áður féllu þau í px-greinina hér að neðan
  // ef kallandinn gaf ranga einingu, og út kom ógilt `font-weight:300px` sem
  // vafrinn hendir þegjandi. Listinn ver okkur óháð því hvað kallandinn sendir.
  const UNITLESS_PROPS = new Set([
    'font-weight', 'line-height', 'opacity', 'z-index',
    'flex-grow', 'flex-shrink', 'order', 'font-variation-settings',
  ]);
  function applySize(prop, unit, raw) {
    let val = parseFloat(String(raw).replace(',', '.')); if (!isFinite(val)) return;
    snapshot();
    const r0 = eachRule(true, r => {
      if (prop === 'padding-top') { r.decls['padding-top'] = val + 'px'; r.decls['padding-bottom'] = val + 'px'; delete r.decls['padding']; }
      else if (prop === 'padding-left') { r.decls['padding-left'] = val + 'px'; r.decls['padding-right'] = val + 'px'; delete r.decls['padding']; }
      else if (prop === 'height' && val <= 0) { delete r.decls['height']; }   // 0 = auto (unset)
      else if (prop === 'line-height') { r.decls['line-height'] = String(val / 100); }
      else if (unit === '%') { r.decls[prop] = val + '%'; }
      else if (unit === '' || UNITLESS_PROPS.has(prop)) { r.decls[prop] = String(val); }
      // BREIDD: `width` eitt og sér er MARKLAUST þegar appið á `max-width` á
      // hlutnum — vafrinn klemmir án þess að segja neitt. Mælt á lifandi #opp
      // 2026-09-10: `html[data-viewmode="desktop"] #view-opp .op-main` hefur
      // `max-width:min(1280px,100% - 40px)`; Breidd-sleðinn 1280→3840 skilaði
      // reglunni `width:3840px !important` en raunbreiddin sat í 925px allan
      // tímann. Það er „fasta þakið 1280" sem Agnar sá — ekki sleðinn sjálfur
      // (hann nær 3840, sjá sliderRow). Losum því þakið um leið og notandinn
      // velur breidd sjálfur. Það sést í reglunni og hverfur með ↺ Resetta.
      else if (prop === 'width') { r.decls['width'] = val + 'px'; r.decls['max-width'] = 'none'; }
      else { if (prop === 'border-width') r.decls['border-style'] = 'solid'; r.decls[prop] = val + 'px'; }
    });
    if (!r0) return;
    persist();
  }
  // Read the element's live value (override → computed) for slider init.
  function liveNum(prop, fallback) {
    // Línuhæðar-sleðinn er á PRÓSENTU-skala (90–240) en bæði reiknaða gildið
    // („21px") og vistaða gildið (hlutfall, „1.4") eru á öðrum skala. Án
    // umreiknings lenti 21 utan marka og sleðinn virtist FASTUR — Agnar 26.08:
    // „Línuhæð-sleðinn hreyfist ekki einu sinni (fast í 21)".
    if (prop === 'line-height') return liveLineHeightPct(fallback);
    const ov = getDecl(prop); if (ov != null) { const n = parseFloat(ov); if (isFinite(n)) return n; }
    if (!target) return fallback;
    const cs = getComputedStyle(target); const n = parseFloat(cs[prop] || cs.getPropertyValue(prop)); return isFinite(n) ? Math.round(n) : fallback;
  }
  function liveLineHeightPct(fallback) {
    const ov = getDecl('line-height');
    if (ov != null) {
      const n = parseFloat(ov);
      // Vistað sem einingalaust hlutfall (applySize skrifar val/100) → ×100.
      if (isFinite(n)) return Math.round(n <= 5 ? n * 100 : n);
    }
    if (!target) return fallback;
    const cs = getComputedStyle(target);
    const lh = parseFloat(cs.lineHeight), fs = parseFloat(cs.fontSize);
    if (isFinite(lh) && isFinite(fs) && fs > 0) return Math.round((lh / fs) * 100);
    return fallback;
  }
  function liveColor(prop, fallback) {
    const ov = getDecl(prop); if (ov) return toHex(ov) || fallback;
    if (!target) return fallback;
    return toHex(getComputedStyle(target)[prop]) || fallback;
  }
  function toHex(c) {
    if (!c) return null; c = String(c).trim();
    if (/^#([0-9a-f]{6})$/i.test(c)) return c;
    const m = c.match(/rgba?\(([^)]+)\)/i); if (!m) return /^#([0-9a-f]{3})$/i.test(c) ? c : null;
    const p = m[1].split(',').map(x => parseFloat(x));
    return '#' + p.slice(0, 3).map(x => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('');
  }

  // ── hnappa- & merkja-safn (button / badge collection) ───────────────────────
  // Pure-CSS re-creations of the reference button styles (glossy pills, chrome &
  // gold metal frames, neon glow, modern gradient pills). Applied to whatever
  // element is selected — a button OR a status pill/badge.
  const glossPill = (c1, c2, txt, ts) => ({
    'border-radius': '999px', 'border': '0', 'padding': '12px 26px', 'color': txt, 'font-weight': '700', 'text-shadow': ts,
    'background': 'linear-gradient(180deg,rgba(255,255,255,.6),rgba(255,255,255,0) 46%), linear-gradient(180deg,' + c1 + ',' + c2 + ')',
    'box-shadow': 'inset 0 1px 1px rgba(255,255,255,.85), inset 0 -8px 12px rgba(0,0,0,.22), 0 6px 14px rgba(0,0,0,.35)'
  });
  const metalBar = (c1, c2) => ({
    'border-radius': '10px', 'padding': '12px 24px', 'color': '#fff', 'font-weight': '800', 'text-shadow': '0 1px 2px rgba(0,0,0,.5)',
    'border': '5px solid transparent',
    'background': 'linear-gradient(180deg,rgba(255,255,255,.5),rgba(255,255,255,0) 45%), linear-gradient(180deg,' + c1 + ',' + c2 + ') padding-box, linear-gradient(180deg,#fafafa,#7a7f86 50%,#c9ccd1) border-box',
    'box-shadow': '0 6px 16px rgba(0,0,0,.4), inset 0 1px 2px rgba(255,255,255,.4)'
  });
  const neonRound = (c1, c2, glow) => ({
    'border-radius': '50%', 'width': '92px', 'height': '92px', 'min-height': '92px', 'padding': '0', 'color': '#fff', 'font-weight': '800', 'text-shadow': '0 1px 3px rgba(0,0,0,.6)',
    'border': '3px solid #cfd3d8',
    'background': 'radial-gradient(circle at 50% 32%,rgba(255,255,255,.65),rgba(255,255,255,0) 44%), linear-gradient(180deg,' + c1 + ',' + c2 + ')',
    'box-shadow': '0 0 20px 3px ' + glow + ', inset 0 -8px 14px rgba(0,0,0,.45), inset 0 3px 6px rgba(255,255,255,.45)'
  });
  const gradPill = (c1, c2) => ({
    'border-radius': '999px', 'border': '0', 'padding': '12px 26px', 'color': '#fff', 'font-weight': '700', 'text-shadow': '0 1px 2px rgba(0,0,0,.25)',
    'background': 'linear-gradient(135deg,' + c1 + ',' + c2 + ')', 'box-shadow': '0 8px 18px -6px rgba(0,0,0,.4)'
  });
  const chromeFrame = (inner1, inner2, extraGlow) => ({
    'border-radius': '12px', 'padding': '12px 22px', 'color': '#fff', 'font-weight': '800', 'letter-spacing': '.05em', 'text-shadow': '0 1px 0 #000',
    'border': '3px solid transparent',
    'background': 'linear-gradient(' + inner1 + ',' + inner2 + ') padding-box, linear-gradient(180deg,#f2f2f2,#8f8f8f 45%,#3a3a3a) border-box',
    'box-shadow': (extraGlow ? extraGlow + ', ' : '') + '0 6px 16px rgba(0,0,0,.5), inset 0 1px 2px rgba(255,255,255,.18)'
  });
  const goldFrame = (inner1, inner2, txt) => ({
    'border-radius': '8px', 'padding': '11px 24px', 'color': txt, 'font-weight': '800', 'text-shadow': '0 1px 2px rgba(0,0,0,.55)',
    'border': '4px solid transparent',
    'background': 'linear-gradient(' + inner1 + ',' + inner2 + ') padding-box, linear-gradient(180deg,#fff3b0,#9a6c15) border-box',
    'box-shadow': '0 6px 16px rgba(0,0,0,.45), inset 0 1px 2px rgba(255,255,255,.5)'
  });
  // Dark metallic SQUARED button (compact, small radius). Uses padding-top/bottom
  // longhand so the size sliders can shrink it (no `padding` shorthand to fight).
  const metalSquare = (c1, c2) => ({
    'border-radius': '6px', 'padding-top': '9px', 'padding-bottom': '9px', 'padding-left': '18px', 'padding-right': '18px',
    'color': '#fff', 'font-weight': '800', 'text-shadow': '0 1px 2px rgba(0,0,0,.6)',
    'border': '1px solid rgba(0,0,0,.6)',
    'background': 'linear-gradient(180deg,rgba(255,255,255,.22),rgba(255,255,255,0) 46%), linear-gradient(180deg,' + c1 + ',' + c2 + ')',
    'box-shadow': 'inset 0 1px 0 rgba(255,255,255,.28), inset 0 -3px 7px rgba(0,0,0,.55), 0 4px 10px rgba(0,0,0,.4)'
  });

  // Hnappa- og glugga-galleríin (2026-08-26, söfn Agnars endurgerð í CSS).
  const BTN_GALLERY = [
    ['01 Fægt gull', { background: 'linear-gradient(180deg,#f3d98b,#c9a44a 55%,#a67c28)', color: '#2a1f08', border: '1px solid #8a6a1f', 'border-radius': '9px', 'box-shadow': 'inset 0 1px 0 rgba(255,255,255,.6),0 2px 5px rgba(0,0,0,.35)', 'text-shadow': '0 1px 0 rgba(255,255,255,.35)', 'font-weight': '700' }],
    ['02 Gljái sweep', { background: 'linear-gradient(105deg,#c9a44a 0%,#f7e6a8 45%,#c9a44a 62%)', color: '#3a2b0a', border: '1px solid #9a7a24', 'border-radius': '9px', 'box-shadow': '0 2px 6px rgba(0,0,0,.3)', 'font-weight': '700' }],
    ['03 Burstað stál', { background: 'repeating-linear-gradient(90deg,rgba(255,255,255,.06) 0 1px,transparent 1px 3px),linear-gradient(180deg,#3a4049,#23272e)', color: '#eef1f5', border: '1px solid #14171c', 'border-radius': '9px', 'box-shadow': 'inset 0 1px 0 rgba(255,255,255,.12),0 2px 4px rgba(0,0,0,.4)' }],
    ['04 Króm silfur', { background: 'linear-gradient(180deg,#f5f7fa,#c3cad4 50%,#98a1ad)', color: '#1c2230', border: '1px solid #7d8794', 'border-radius': '9px', 'box-shadow': 'inset 0 1px 0 #fff,0 2px 5px rgba(0,0,0,.3)', 'font-weight': '700' }],
    ['05 Gler frosted', { background: 'rgba(30,34,42,.55)', color: '#f2f4f8', border: '1px solid rgba(255,255,255,.25)', 'border-radius': '10px', 'backdrop-filter': 'blur(6px)', 'box-shadow': '0 2px 8px rgba(0,0,0,.25)' }],
    ['06 Gler gullrönd', { background: 'rgba(22,17,8,.5)', color: '#e9d9a6', border: '1px solid #c9a44a', 'border-radius': '10px', 'box-shadow': 'inset 0 0 8px rgba(201,164,74,.15)' }],
    ['07 Vélað rautt', { background: 'linear-gradient(135deg,#e2555f,#8e1219 60%,#5a0c10)', color: '#fff', border: '1px solid #4a0a0e', 'border-radius': '9px', 'box-shadow': 'inset 0 1px 0 rgba(255,255,255,.25),0 2px 5px rgba(0,0,0,.4)', 'text-shadow': '0 1px 1px rgba(0,0,0,.35)', 'font-weight': '700' }],
    ['08 Neumorphic', { background: '#efece4', color: '#3a3f4a', border: '0', 'border-radius': '12px', 'box-shadow': '6px 6px 12px rgba(0,0,0,.12),-6px -6px 12px #ffffff', 'font-weight': '600' }],
    ['09 Grafið inset', { background: '#ece9e1', color: '#5a5f6a', border: '0', 'border-radius': '10px', 'box-shadow': 'inset 3px 3px 7px rgba(0,0,0,.16),inset -3px -3px 7px #ffffff' }],
    ['10 3D chunky', { background: 'linear-gradient(180deg,#2fa866,#1f8a50)', color: '#fff', border: '0', 'border-radius': '10px', 'box-shadow': '0 5px 0 #14663a,0 7px 10px rgba(0,0,0,.3)', 'font-weight': '800' }],
    ['11 Foil-rammi', { background: 'transparent', color: '#e9d9a6', border: '2px solid #d4af5a', 'border-radius': '10px', 'box-shadow': 'inset 0 0 12px rgba(212,175,90,.22)', 'font-weight': '700' }],
    ['12 Glóð pulse', { background: '#171310', color: '#f3d98b', border: '1px solid #d4af5a', 'border-radius': '10px', 'box-shadow': '0 0 14px rgba(212,175,90,.45)', 'font-weight': '700' }],
    ['13 Holographic', { background: 'linear-gradient(115deg,#c9b7ff,#a8e6cf 40%,#ffd3e0 70%,#c1e3ff)', color: '#21262e', border: '1px solid rgba(120,120,160,.35)', 'border-radius': '10px', 'font-weight': '700' }],
    ['14 Satín gull-texti', { background: 'transparent', color: '#d9b967', border: '0', 'text-shadow': '0 1px 1px rgba(0,0,0,.25)', 'font-weight': '800', 'letter-spacing': '.03em' }],
    ['15 Kolefnistrefjar', { background: 'repeating-linear-gradient(45deg,#17191d 0 6px,#22252b 6px 12px)', color: '#dfe3ea', border: '1px solid #0d0f13', 'border-radius': '9px' }],
    ['16 Leður saumur', { background: '#2a1c12', color: '#e8d9c0', border: '1px dashed #c9a05f', 'border-radius': '10px', 'box-shadow': 'inset 0 0 10px rgba(0,0,0,.5)' }],
  ];
  const PANEL_GALLERY = [
    ['G1 Hvítt kort', { background: '#ffffff', color: '#11141c', border: '1px solid #e6eaf0', 'border-radius': '14px', 'box-shadow': '0 2px 10px rgba(15,23,42,.08)' }],
    ['G2 Lux dökkt + gull', { background: 'linear-gradient(180deg,#15130e,#0c0b08)', color: '#efe6cd', border: '1px solid rgba(212,175,90,.5)', 'border-radius': '12px' }],
    ['G3 Gler frosted', { background: 'rgba(18,21,28,.6)', color: '#eef1f6', border: '1px solid rgba(255,255,255,.18)', 'border-radius': '14px', 'backdrop-filter': 'blur(8px)' }],
    ['G4 Pappír + litarönd', { background: '#faf7ef', color: '#23262e', border: '1px solid #e4ded0', 'border-top': '3px solid #C93C1D', 'border-radius': '12px' }],
    ['G5 Grafið krem', { background: '#efece4', color: '#3a3f4a', border: '0', 'border-radius': '14px', 'box-shadow': 'inset 3px 3px 8px rgba(0,0,0,.13),inset -3px -3px 8px #ffffff' }],
    ['G6 Kolefni', { background: 'repeating-linear-gradient(45deg,#17191d 0 8px,#22252b 8px 16px)', color: '#e6e9ef', border: '1px solid #0d0f13', 'border-radius': '12px' }],
    ['G7 Burstað stál', { background: 'repeating-linear-gradient(90deg,rgba(255,255,255,.05) 0 1px,transparent 1px 3px),linear-gradient(180deg,#565d68,#454c56)', color: '#f2f4f8', border: '1px solid #2b3037', 'border-radius': '12px' }],
    ['G8 Pergament vignetta', { background: 'radial-gradient(120% 100% at 50% 40%,transparent 55%,rgba(150,110,40,.16)),#f1e9d6', color: '#4a3c22', border: '1px solid rgba(160,120,40,.4)', 'border-radius': '12px' }],
  ];
  const PRESET_GROUPS = [
    { label: '🔘 Hnappa-gallerí (safnið þitt)', items: BTN_GALLERY },
    { label: '🪟 Glugga & spjalda-gallerí', items: PANEL_GALLERY },
    { label: 'Glans-pillur', items: [
      ['Silfur', glossPill('#ffffff', '#b9bfc6', '#2a2f36', '0 1px 0 rgba(255,255,255,.7)')],
      ['Gull', glossPill('#ffe08a', '#c8892b', '#fff', '0 1px 2px rgba(0,0,0,.4)')],
      ['Grænn', glossPill('#9be15d', '#3f9e1b', '#fff', '0 1px 2px rgba(0,0,0,.4)')],
      ['Rauður', glossPill('#ef5a52', '#a3160f', '#fff', '0 1px 2px rgba(0,0,0,.4)')],
      ['Blár', glossPill('#5bb6f5', '#1462c8', '#fff', '0 1px 2px rgba(0,0,0,.4)')],
      ['Fjólublár', glossPill('#d07de0', '#8e24aa', '#fff', '0 1px 2px rgba(0,0,0,.4)')],
      ['Svartur', glossPill('#4a4a4a', '#0c0c0c', '#fff', '0 1px 2px rgba(0,0,0,.5)')],
    ]},
    { label: 'Málmur & rammar', items: [
      ['Króm dökkt', chromeFrame('#2b2b2b', '#050505')],
      ['Króm rautt', chromeFrame('#8a1a15', '#2a0503', '0 0 16px rgba(200,40,30,.5)')],
      ['Gullrammi', goldFrame('#f6d873', '#a9781a', '#fff5cc')],
      ['Gullrammi svart', goldFrame('#2a2a2a', '#050505', '#ffe9a8')],
      ['Málmbjálki rauður', metalBar('#e0463c', '#8a120c')],
      ['Málmbjálki blár', metalBar('#3a86e0', '#12468f')],
      ['Málmbjálki grænn', metalBar('#63c23a', '#227a12')],
    ]},
    { label: 'Dökkur málmur — ferningur', items: [
      ['Dökkt', metalSquare('#3a3a40', '#111114')],
      ['Rautt', metalSquare('#a3251f', '#3a0806')],
      ['Blátt', metalSquare('#1f4f9c', '#0a1c3d')],
      ['Grænt', metalSquare('#1f7a2c', '#083312')],
      ['Gult', metalSquare('#b89a1a', '#4a3806')],
      ['Appelsínu', metalSquare('#c26a15', '#4a2405')],
      ['Grátt', metalSquare('#7c828c', '#2c2f34')],
    ]},
    { label: 'Neon (kringlótt)', items: [
      ['Neon rauður', neonRound('#e0463c', '#7a0f0a', 'rgba(224,70,60,.75)')],
      ['Neon grænn', neonRound('#6ee23a', '#1f7a12', 'rgba(110,226,58,.7)')],
      ['Neon blár', neonRound('#3aa0f5', '#0f3f9e', 'rgba(58,160,245,.75)')],
      ['Neon gull', neonRound('#ffd24a', '#c88a12', 'rgba(255,210,74,.7)')],
      ['Neon fjólublár', neonRound('#c04df0', '#6a12a0', 'rgba(192,77,240,.7)')],
    ]},
    { label: 'Nútíma halli', items: [
      ['Sólsetur', gradPill('#ff8008', '#f5325b')],
      ['Haf', gradPill('#2193b0', '#1c62d6')],
      ['Skógur', gradPill('#56ab2f', '#1e7d2b')],
      ['Ametýst', gradPill('#a044ff', '#e94fa1')],
      ['Kóral', gradPill('#ff5f6d', '#c31432')],
      ['Nótt', gradPill('#232526', '#414345')],
    ]},
    { label: 'Einfalt', items: [
      ['Dökkur málmur', { 'background': 'linear-gradient(145deg,#08080a 0%,#26262c 26%,#3a3a41 50%,#19191d 74%,#070709 100%)', 'color': '#f4f4f6', 'border': '1px solid #0a0b0d', 'border-radius': '11px', 'box-shadow': 'inset 0 1px 0 rgba(255,255,255,.14), 0 6px 18px -8px rgba(0,0,0,.6)', 'padding': '12px 18px' }],
      ['Gler', { 'background': 'rgba(255,255,255,0.14)', 'backdrop-filter': 'blur(10px)', '-webkit-backdrop-filter': 'blur(10px)', 'border': '1px solid rgba(255,255,255,.4)', 'border-radius': '14px', 'box-shadow': '0 8px 30px -12px rgba(0,0,0,.35)', 'color': '#0f172a', 'padding': '12px 18px' }],
      ['Flöt spjald', { 'background': '#ffffff', 'border': '1px solid #e2e8f0', 'border-radius': '13px', 'box-shadow': '0 1px 2px rgba(16,24,40,.05)', 'color': '#11141c', 'padding': '13px 18px' }],
      ['Hlý', { 'background': 'linear-gradient(135deg,#fff7ed,#ffedd5)', 'border': '1px solid #fed7aa', 'border-radius': '16px', 'color': '#7c2d12', 'box-shadow': '0 2px 8px rgba(124,45,18,.08)', 'padding': '13px 18px' }],
    ]},
  ];
  // ── Áferð texta (Agnar 23.09 20:52: „gold metal effect text color“ í Stilla útlit) ──────────────
  // Málmur sem TEXTALITUR: halli klipptur við letrið (background-clip:text). Gullböndin eru þau sömu og
  // BOSS-orðmerkið í 261. Setur líka text-shadow:none — skuggi sæist annars gegnum gegnsæja letrið.
  const TEXT_FX_CLIP = { '-webkit-background-clip': 'text', 'background-clip': 'text', '-webkit-text-fill-color': 'transparent', 'color': 'transparent', 'text-shadow': 'none' };
  const TEXT_FX = [
    ['Gull', 'linear-gradient(180deg,#fffbe8 0%,#f9e29a 12%,#e0ad3f 26%,#96631a 40%,#6e4a11 46%,#c99a3f 54%,#f6dd8f 64%,#d3a63f 78%,#8a5c17 90%,#f3dd97 100%)'],
    ['Silfur', 'linear-gradient(180deg,#ffffff 0%,#e6eaf0 14%,#aab2be 30%,#6d7683 44%,#4e5561 50%,#98a1ad 58%,#eef1f5 70%,#b9c0ca 84%,#7b8390 94%,#e9edf2 100%)'],
    ['Kopar', 'linear-gradient(180deg,#ffe9d6 0%,#f0b088 14%,#c9702f 30%,#7a3d12 44%,#5a2a0a 50%,#b8672c 58%,#f5c39a 70%,#c97a3a 84%,#6e3410 94%,#f3c8a3 100%)'],
    ['Brunastál', 'linear-gradient(180deg,#ffd9d6 0%,#f08a82 14%,#c32b24 30%,#6c0d10 44%,#420607 50%,#a51c19 58%,#f4a39c 70%,#b42318 84%,#5a0a0b 94%,#f7bdb7 100%)'],
  ];
  function textFxDecls(i) { const fx = TEXT_FX[i]; if (!fx) return null; return Object.assign({ 'background': fx[1] }, TEXT_FX_CLIP); }
  function textFxPreview(i) { const d = textFxDecls(i); return Object.keys(d).map(k => k + ':' + d[k]).join(';') + ';font-weight:800;font-size:13px;background-color:#1b1d22'; }
  // Venjulegur litur eða ✕ á Texti hreinsar áferðina — annars héldi gegnsæja letrið sér og liturinn sæist aldrei
  function clearTextFx() { ['-webkit-background-clip', 'background-clip', '-webkit-text-fill-color', 'text-shadow'].forEach(p => setDecl(p, '')); if (/gradient/.test(getDecl('background') || '')) setDecl('background', ''); }
  function applyPreset(decls) { if (!target) { toast('Veldu hlut fyrst (🎯 Velja)'); return; }
    snapshot(); eachRule(true, r => Object.assign(r.decls, decls)); persist(); renderPanel();
  }
  // Save the selected element's current look as a named favourite (synced).
  function saveFavorite() {
    if (!target) { toast('Veldu hlut fyrst (🎯 Velja)'); return; }
    const r = currentRule(false);
    if (!r || !r.decls || !Object.keys(r.decls).length) { toast('Enginn stíll á þessum hlut enn — breyttu einhverju fyrst'); return; }
    const nm = prompt('Nafn á uppáhalds-stíl:', 'Minn stíll'); if (!nm) return;
    snapshot();
    state.favs = state.favs || []; state.favs.push({ n: nm.slice(0, 24), d: Object.assign({}, r.decls) });
    persist(); renderPanel();
  }
  function deleteFavorite(i) { if (state.favs && state.favs[i]) { snapshot(); state.favs.splice(i, 1); persist(); renderPanel(); } }
  // Chip preview: render the chip itself with the look (a real visual picker).
  function presetPreviewStyle(d) {
    const keep = ['background', 'color', 'border', 'box-shadow', 'text-shadow', 'font-weight', 'backdrop-filter'];
    const round = /50%/.test(d['border-radius'] || '');
    let s = 'padding:8px 15px;margin:0;font-size:11.5px;line-height:1.1;border-radius:' + (round || /999/.test(d['border-radius'] || '') ? '999px' : '9px') + ';';
    keep.forEach(p => { if (d[p]) s += p + ':' + d[p] + ';'; });
    return s;
  }

  const FONTS = ['(sjálfgefið)', 'IBM Plex Sans', 'JetBrains Mono', 'Source Serif 4', 'Georgia, serif', 'system-ui, sans-serif', 'Arial, sans-serif', 'Courier New, monospace', 'Impact, sans-serif'];

  function toast(m) { if (window.Toast && Toast.show) Toast.show(m); }

  // ── styles ──────────────────────────────────────────────────────────────────
  function injectStyles() {
    if (document.getElementById('_pe-css')) return;
    const s = document.createElement('style'); s.id = '_pe-css';
    s.textContent = [
      // Quiet banner activator (Agnar 2026-08-29: litill málningarplatti í banner).
      // position:relative + z-index:8 — .bb-flames is z-index:1 and was painting
      // OVER the amber SVG (same colour as the fire), so the icon vanished.
      '#' + BTN_ID + '{all:unset;cursor:pointer;position:relative;z-index:8;color:#ffd39a;line-height:1;display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;min-width:32px;min-height:32px;border-radius:8px;margin:0 6px 0 4px;flex:0 0 auto;opacity:1;background:rgba(8,10,14,.55);border:1px solid rgba(255,210,150,.38);box-sizing:border-box;transition:background .12s,color .12s,opacity .12s}',
      '#' + BTN_ID + ':hover{background:rgba(12,14,18,.78);color:#ffe2b3;opacity:1}',
      '#' + BTN_ID + ' svg{display:block;width:18px;height:18px;pointer-events:none}',
      // Compact chrome (337/334/314) must not swallow the activator on Skjár or Sími.
      'html[data-viewmode="desktop"] #bstal-banner #' + BTN_ID + ':not(#_p262a),'
        + 'html[data-viewmode="table"] #bstal-banner #' + BTN_ID + ':not(#_p262a),'
        + 'html[data-viewmode="mobile"] #bstal-banner #' + BTN_ID + ':not(#_p262a)'
        + '{display:inline-flex!important;visibility:visible!important;opacity:1!important;pointer-events:auto!important}',
      // Sími 390: logo + Sími/Tafla/Skjár ate the flex row and shoved the
      // palette past the viewport (x≈465 on a 390 screen). Pin it to the
      // right of .bb-face — the clock wrap is already hidden (314).
      'html[data-viewmode="mobile"] #bstal-banner #' + BTN_ID + ':not(#_p262b),'
        + 'html.slokk-phone-dev #bstal-banner #' + BTN_ID + ':not(#_p262b)'
        + '{position:absolute!important;right:8px;left:auto;top:50%;transform:translateY(-50%);margin:0;z-index:9}',
      'html[data-viewmode="mobile"] #bstal-banner .bb-face:not(#_p262c),'
        + 'html.slokk-phone-dev #bstal-banner .bb-face:not(#_p262c)'
        + '{padding-right:52px!important}',
      '#' + BTN_ID + '._pe-float{position:fixed;right:14px;bottom:18px;z-index:9998;width:30px;height:30px;margin:0;opacity:.5;background:rgba(12,14,18,.42);border:1px solid rgba(255,255,255,.1);border-radius:9px;color:rgba(255,210,150,.75)}',
      '#' + BTN_ID + '._pe-float:hover{opacity:.88;background:rgba(12,14,18,.68)}',
      '#' + PANEL_ID + '{position:fixed;left:0;right:0;bottom:0;z-index:99990;max-height:56vh;overflow:auto;background:#f8fafc;border-top:1px solid #cbd5e1;box-shadow:0 -12px 34px -14px rgba(15,23,42,.35);font-family:"IBM Plex Sans",-apple-system,"Segoe UI",sans-serif;color:#11141c;padding:14px 18px 22px}',
      // Hliðar-dokkun: panel í fullri hæð á breiðum skjá — stýringarnar
      // hlaðast lóðrétt og skyggja ekki á töfluna sem verið er að stilla.
      '@media (min-width:900px){' +
        /* 2026-08-26 (Agnar): hliðarpanellinn VINSTRA megin, yfir app-sidebarnum
           — maður þarf ekki nav-ið á meðan verið er að stíla. */
        '#' + PANEL_ID + '.pe-side{left:0;right:auto;top:0;bottom:0;width:320px;max-width:94vw;max-height:none;height:auto;border-top:0;border-left:0;border-right:1px solid #cbd5e1;box-shadow:16px 0 36px -18px rgba(15,23,42,.45);padding:12px 14px 22px;overflow-y:auto}' +
        '#' + PANEL_ID + '.pe-side .pe-grid{grid-template-columns:1fr;gap:10px}' +
        '#' + PANEL_ID + '.pe-side .pe-target{max-width:100%}' +
        /* Botn á breiðum skjá: þjappað sheet — ekki 56vh af tómum hvítum reitum. */
        '#' + PANEL_ID + ':not(.pe-side){max-height:36vh}' +
      '}',
      // Desktop/Skjár: pe-desk tryggir hlið/þjöppun líka þegar media query dugir ekki.
      '#' + PANEL_ID + '.pe-desk.pe-side{left:0;right:auto;top:0;bottom:0;width:320px;max-width:94vw;max-height:none;height:auto;border-top:0;border-left:0;border-right:1px solid #cbd5e1;box-shadow:16px 0 36px -18px rgba(15,23,42,.45);padding:12px 14px 22px;overflow-y:auto}',
      '#' + PANEL_ID + '.pe-desk:not(.pe-side){max-height:36vh}',
      // Færum síðuna til hægri svo taflan sjáist meðan stjórnborðið er opið.
      'html[data-viewmode="desktop"] body.pe-side-open #bstal-banner,' +
      'html[data-viewmode="desktop"] body.pe-side-open #bstal-ember{left:calc(var(--pe-side-w,320px) + 14px)!important;right:14px!important;width:auto!important}',
      'html[data-viewmode="desktop"] body.pe-side-open .view.active{margin-left:var(--pe-side-w,320px)!important;box-sizing:border-box}',
      'html[data-viewmode="desktop"] body.pe-side-open .topbar{visibility:hidden;pointer-events:none}',
      // Header is now its own column: title row, then a toolbar row (wraps
      // cleanly instead of everything fighting for one line), then — only when
      // a target is picked — its own row for the selector chip. Fixes the
      // cramped/overlapping header when the selector text was long.
      '#' + PANEL_ID + ' .pe-hd{display:flex;flex-direction:column;gap:8px;margin-bottom:10px}',
      '#' + PANEL_ID + '{display:flex;flex-direction:column;overflow:hidden;box-sizing:border-box}',
      '#' + PANEL_ID + ' .pe-content{min-height:0;overflow:auto;padding:2px 2px 10px}',
      '#' + PANEL_ID + ' .pe-hd,#' + PANEL_ID + ' .pe-actions{flex:none}',
      '#' + PANEL_ID + ' .pe-actions{margin-top:auto}',
      '#' + PANEL_ID + ' .pe-draft{flex:none;margin-bottom:8px;background:#edf4ff}',
      '#' + PANEL_ID + ' .pe-draft [aria-pressed=true]{background:#1d4ed8;color:white;border-color:#1d4ed8}',
      '#' + PANEL_ID + ' .pe-settings-links{display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(175px,1fr))}',
      '#' + PANEL_ID + ' .pe-settings-links>div{padding:10px;background:#fff;border:1px solid #e2e8f0;border-radius:10px}',
      '#' + PANEL_ID + ' .pe-settings-links h4{margin:0;font-size:14px}',
      '#' + PANEL_ID + ' .pe-settings-links p{margin:4px 0 8px}',
      '#' + PANEL_ID + ' .pe-settings-links a.pe-btn{display:inline-flex;text-decoration:none}',
      '#' + PANEL_ID + ' .pe-kit{background:#fff;border:1px solid #d7dee8;border-radius:12px;padding:12px}',
      '#' + PANEL_ID + ' .pe-banner-gallery{margin-bottom:10px}',
      '#' + PANEL_ID + ' .pe-banner-gallery h4{margin:3px 0;font-size:15px}',
      '#' + PANEL_ID + ' .pe-banner-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,170px),1fr));gap:7px;margin-top:6px}',
      '#' + PANEL_ID + ' .pe-banner-card{display:grid;min-width:0;gap:6px;text-align:left;padding:5px}',
      '#' + PANEL_ID + ' .pe-banner-card[aria-pressed=true]{border-color:#2563eb;box-shadow:inset 0 0 0 1px #2563eb}',
      '#' + PANEL_ID + ' .pe-banner-sample{display:flex;align-items:center;justify-content:space-between;gap:5px;min-height:39px;padding:5px 7px;border-radius:5px;background:#111316;color:#fff;overflow:hidden}',
      '#' + PANEL_ID + ' .pe-banner-sample img{width:68px;max-width:58%;height:auto;filter:drop-shadow(0 1px 2px #000)}',
      '#' + PANEL_ID + ' .pe-banner-time{padding:2px 3px;border-radius:3px;background:#111316;color:#ffd18b;font:700 9px ui-monospace,monospace}',
      '#' + PANEL_ID + ' .pe-banner-word{color:#fff;font-size:10px;font-weight:750}' ,
      '#' + PANEL_ID + ' .pe-banner-word small{display:block;color:#ffad64;text-transform:uppercase;letter-spacing:.12em}',
      '#' + PANEL_ID + ' .pe-banner-sample.glod{border-bottom:2px solid #fd8341;background:linear-gradient(155deg,#20232a,#121417 67%,#743021)}',
      '#' + PANEL_ID + ' .pe-banner-sample.stal{border-top:1px solid #de5539;background:repeating-linear-gradient(105deg,#24272c 0 3px,#191b20 3px 5px)}',
      '#' + PANEL_ID + ' .pe-banner-sample.blatt-stal,#' + PANEL_ID + ' .pe-banner-sample.kopar-mjott{border-bottom:2px solid #ee9a61}',
      '#' + PANEL_ID + ' .pe-banner-sample.hreinn{border-bottom:1px solid #d8b061;background:linear-gradient(#17181c,#0b0c0f)}',
      '#' + PANEL_ID + ' .pe-banner-sample.eldur,#' + PANEL_ID + ' .pe-banner-sample.premium-eldur{background:linear-gradient(#0c0d12,#0c0d1220),url(/img/theme/fire-flames.png) repeat-x bottom/auto 95%,#101012}',
      '#' + PANEL_ID + ' .pe-banner-sample.premium-hreinn{background:linear-gradient(135deg,#22232a,#0c0e13 55%,#6a311a)}',
      '#' + PANEL_ID + ' .pe-banner-sample.premium-hreinn,#' + PANEL_ID + ' .pe-banner-sample.premium-eldur{border-bottom:2px solid #faad6d}',
      '#' + PANEL_ID + ' .pe-kit-switch{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:9px}',
      '#' + PANEL_ID + ' .pe-kit-switch [aria-pressed=true]{background:#1d4ed8;color:#fff;border-color:#1d4ed8}',
      '#' + PANEL_ID + ' .pe-page-pair{display:grid;gap:12px;grid-template-columns:1fr}',
      '#' + PANEL_ID + '.pe-full .pe-page-pair{grid-template-columns:repeat(auto-fit,minmax(min(100%,480px),1fr))}',
      '#' + PANEL_ID + ' .pe-page-example{min-width:0;--shell:#0c1926;--nav:#0b1420;--plate:#15283a;--edge:#415874;--gold:#ffb66a;--green:#5cd283;--red:#fa7369;--blue:#65c3fb;--paper:#e8f0f8;--accent:#b64e18}',
      '#' + PANEL_ID + ' .pe-page-example.ticket{--shell:#25262b;--nav:#121316;--plate:#292b31;--edge:#62646b;--gold:#d3ab4e;--green:#55a573;--red:#d65b59;--blue:#a8bacf;--paper:#f3f4f6;--accent:#8d222b}',
      '#' + PANEL_ID + ' .pe-page-example h4{margin:6px 0;color:#172235;font-size:14px}',
      '#' + PANEL_ID + ' .pe-page-shell{display:grid;grid-template-columns:minmax(68px,19%) minmax(0,1fr);gap:6px;padding:6px;border-radius:10px;background:var(--shell);color:#f7f9ff;font:11px/1.35 "IBM Plex Sans",system-ui,sans-serif}',
      '#' + PANEL_ID + ' .pe-page-main{display:grid;gap:6px;min-width:0}',
      '#' + PANEL_ID + ' .pe-page-area{position:relative;min-width:0;padding:8px 25px 8px 8px;border:1px solid var(--edge);border-radius:6px;background:var(--plate);overflow-wrap:anywhere}',
      '#' + PANEL_ID + ' .pe-page-number{position:absolute;right:3px;top:3px;z-index:1;padding:1px 4px;border:1px solid #8294a9;border-radius:4px;background:#edf3fa;color:#172b45;font:700 10px/1.45 ui-monospace,monospace;cursor:pointer}',
      '#' + PANEL_ID + ' .pe-page-number[aria-pressed=true]{background:#ffe0a4;color:#2f2312}',
      '#' + PANEL_ID + ' .pe-page-area:has(>.pe-page-number[aria-pressed=true]){outline:2px solid #ffcb67;outline-offset:1px}',
      '#' + PANEL_ID + ' .pe-page-nav{display:flex;flex-direction:column;gap:10px;padding-right:5px;padding-top:24px;background:var(--nav)}',
      '#' + PANEL_ID + ' .pe-page-nav b{padding:4px;background:var(--accent);border-radius:3px}',
      '#' + PANEL_ID + ' .pe-page-banner{background:radial-gradient(ellipse at 60% 115%,#a54b35 0%,transparent 55%),linear-gradient(120deg,var(--plate),var(--nav));border-color:var(--gold)}',
      '#' + PANEL_ID + ' .ticket .pe-page-banner{background:repeating-linear-gradient(106deg,#1b1c20 0 3px,#21242a 3px 5px);border-color:var(--edge)}',
      '#' + PANEL_ID + ' .pe-page-banner strong{display:block;font-size:23px;letter-spacing:-.03em}',
      '#' + PANEL_ID + ' .pe-page-banner small{letter-spacing:.09em;text-transform:uppercase}',
      '#' + PANEL_ID + ' .pe-page-title,#' + PANEL_ID + ' .pe-page-filters{display:flex;justify-content:space-between;gap:5px;align-items:center;flex-wrap:wrap}',
      '#' + PANEL_ID + ' .pe-page-title strong{display:block;font-size:15px}',
      '#' + PANEL_ID + ' .pe-page-cta{padding:4px 6px;border-radius:4px;background:var(--accent)}',
      '#' + PANEL_ID + ' .pe-page-meters{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px}',
      '#' + PANEL_ID + ' .pe-page-meter{display:flex;flex-direction:column;gap:4px;padding:20px 5px 6px;--meter:var(--gold);border-color:var(--meter);background:linear-gradient(150deg,color-mix(in srgb,var(--meter) 19%,var(--plate)),var(--nav))}',
      '#' + PANEL_ID + ' .ticket .pe-page-meter{background:repeating-linear-gradient(105deg,#ffffff08 0 1px,transparent 1px 4px),linear-gradient(150deg,color-mix(in srgb,var(--meter) 15%,var(--plate)),var(--nav))}',
      '#' + PANEL_ID + ' .pe-page-meter.done{--meter:var(--green)}#' + PANEL_ID + ' .pe-page-meter.due{--meter:var(--red)}#' + PANEL_ID + ' .pe-page-meter.total{--meter:var(--blue)}',
      '#' + PANEL_ID + ' .pe-page-meter strong{font:700 clamp(13px,1.4vw,23px)/1 Georgia,serif;color:var(--meter)}',
      '#' + PANEL_ID + ' .pe-page-track{height:4px;background:#0007;border-radius:9px;overflow:hidden}#' + PANEL_ID + ' .pe-page-track i{display:block;width:70%;height:100%;background:var(--meter)}',
      '#' + PANEL_ID + ' .pe-page-filters,#' + PANEL_ID + ' .pe-page-table table{background:var(--paper);color:#18253a}',
      '#' + PANEL_ID + ' .pe-month-bars{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));align-items:end;gap:2px;margin-top:5px}',
      '#' + PANEL_ID + ' .pe-month-bars div{text-align:center;min-width:0}#' + PANEL_ID + ' .pe-month-bars i{display:block;background:linear-gradient(#9faec0,#354357);border-radius:2px}',
      '#' + PANEL_ID + ' .pe-month-bars div:nth-child(11) i{background:linear-gradient(#ffe8a0,var(--gold))}#' + PANEL_ID + ' .pe-month-bars small{font-size:8px}',
      '#' + PANEL_ID + ' .pe-page-table strong{display:block;margin-bottom:3px}#' + PANEL_ID + ' .pe-page-table table{width:100%;border-collapse:collapse;border-radius:4px;overflow:hidden}',
      '#' + PANEL_ID + ' .pe-page-table th,#' + PANEL_ID + ' .pe-page-table td{padding:3px 4px;border-bottom:1px solid #cbd5e1;text-align:left}',
      '#' + PANEL_ID + ' .pe-page-table td span{color:#176642;font-weight:700}',
      '#' + PANEL_ID + ' .pe-page-shell{gap:7px;padding:8px;background:radial-gradient(ellipse at 80% 45%,#17344b4d,transparent 75%),var(--shell);border:1px solid #172330}',
      '#' + PANEL_ID + ' .ticket .pe-page-shell{background:linear-gradient(160deg,#202126,#38393f 55%,#24262b)}',
      '#' + PANEL_ID + ' .pe-page-banner{display:flex;min-height:66px;align-items:center;justify-content:space-between;gap:6px;padding:8px 26px 8px 12px;background:repeating-linear-gradient(127deg,#fff1 0 1px,transparent 1px 4px),radial-gradient(ellipse at 52% 108%,#ff9b3e 0%,#9e4c27 6%,transparent 45%),linear-gradient(115deg,#211c1c,#0c2b46 58%,#0a1827);box-shadow:inset 0 0 0 1px #ffb06b66,0 2px 7px #e5672855}',
      '#' + PANEL_ID + ' .ticket .pe-page-banner{background:linear-gradient(180deg,#101012 0%,#10101238 80%),url(/img/theme/fire-flames.png) repeat-x bottom/auto 83%,#101012;border-color:#45474b;box-shadow:inset 0 0 0 1px #ffffff24}',
      '#' + PANEL_ID + ' .pe-page-brand img{display:block;width:min(105px,100%);height:auto;filter:drop-shadow(0 1px 3px #000)}',
      '#' + PANEL_ID + ' .pe-page-brand small{font-weight:800;text-shadow:0 1px 3px #000}',
      '#' + PANEL_ID + ' .pe-page-clock{display:grid;padding:4px 5px;text-align:center;background:#080a0e;border:1px solid #c885456e;border-radius:5px;color:var(--gold)}',
      '#' + PANEL_ID + ' .pe-page-clock small{font-size:7px}#' + PANEL_ID + ' .pe-page-clock b{font:700 16px/1 ui-monospace,monospace}',
      '#' + PANEL_ID + ' .pe-page-title{background:transparent;border-color:transparent;padding-left:2px}',
      '#' + PANEL_ID + ' .ticket .pe-page-title strong{font-family:Georgia,serif}',
      '#' + PANEL_ID + ' .pe-page-cta{background:linear-gradient(#e8792f,#85320a);box-shadow:inset 0 1px 0 #ffd49b66}',
      '#' + PANEL_ID + ' .ticket .pe-page-cta{background:linear-gradient(#89192b,#400c16)}',
      '#' + PANEL_ID + ' .pe-page-meters{grid-template-columns:minmax(0,1.6fr) repeat(3,minmax(0,1fr))}',
      '#' + PANEL_ID + ' .pe-page-meter{border-color:color-mix(in srgb,var(--meter) 68%,#203246);box-shadow:inset 0 0 8px color-mix(in srgb,var(--meter) 20%,transparent),0 0 5px color-mix(in srgb,var(--meter) 26%,transparent)}',
      '#' + PANEL_ID + ' .pe-page-meter::after{content:"";position:absolute;left:3px;top:4px;width:4px;height:4px;border-radius:50%;background:var(--meter);box-shadow:0 0 5px var(--meter)}',
      '#' + PANEL_ID + ' .ticket .pe-page-meter{box-shadow:inset 0 0 0 1px #ffffff16;border-radius:3px 10px 3px 10px}',
      '#' + PANEL_ID + ' .pe-page-meter-label{font-weight:750;text-transform:uppercase;letter-spacing:.05em}',
      '#' + PANEL_ID + ' .pe-page-substats{display:flex;gap:3px;flex-wrap:wrap;margin-top:auto;font-size:8px}',
      '#' + PANEL_ID + ' .pe-page-substats span{display:grid;padding:3px 4px;background:#ffffff12;border-radius:3px}',
      '#' + PANEL_ID + ' .pe-page-track i{background:linear-gradient(#ffffff55,transparent),var(--meter)}',
      '#' + PANEL_ID + ' .pe-page-filters{justify-content:flex-start;background:linear-gradient(#f5f9fc,#cddbe9)}',
      '#' + PANEL_ID + ' .ticket .pe-page-filters{background:linear-gradient(#fff,#e2e3e6)}',
      '#' + PANEL_ID + ' .pe-page-filters>*{padding:2px 4px;border-right:1px solid #a0abb74f}',
      '#' + PANEL_ID + ' .pe-page-search{flex:1;min-width:75px;background:#f5f8fc;border-radius:3px;color:#475569}',
      '#' + PANEL_ID + ' .pe-page-table thead{background:var(--plate);color:#fff}',
      '#' + PANEL_ID + ' .pe-page-table td span{display:inline-block;padding:2px 4px;border-radius:3px;background:#185b3e;color:#fff}',
      '@media(max-width:540px){#' + PANEL_ID + ' .pe-page-meters{grid-template-columns:repeat(2,minmax(0,1fr))}}',
      '#' + PANEL_ID + ' .pe-kit-compare{overflow-x:auto;max-width:100%}',
      '#' + PANEL_ID + ' .pe-kit-compare table{width:100%;min-width:615px;table-layout:fixed;border-spacing:0 5px}',
      '#' + PANEL_ID + ' .pe-kit-compare th{font-size:13px;text-align:left;padding:5px 8px}',
      '#' + PANEL_ID + ' .pe-kit-compare td{padding:0 5px;vertical-align:top}',
      '#' + PANEL_ID + ' .pk-item-number{display:inline-block;margin:0 0 5px;padding:2px 6px;border-radius:4px;background:#e9eff7;color:#334b6a;font:700 11px/1.3 ui-monospace,monospace}',
      '#' + PANEL_ID + ' .pe-kit-compare .pk-row-title th{padding-top:12px;border-top:1px solid #d8e0ed;color:#475569}',
      '#' + PANEL_ID + ' .pk-card,#' + PANEL_ID + ' .pk-controls{display:grid;gap:6px;padding:9px;background:var(--pk-paper);color:var(--pk-ink);border:1px solid var(--pk-border);border-radius:10px}',
      '#' + PANEL_ID + ' .pk-system-1 .pk-card{border-radius:6px;box-shadow:inset 0 -2px 0 #d9dfe8}',
      '#' + PANEL_ID + ' .pk-system-2 .pk-card{box-shadow:inset 0 1px 0 #ffffff18}',
      '#' + PANEL_ID + ' .pk-data,#' + PANEL_ID + ' .pk-days{display:grid;grid-template-columns:1fr 1fr;gap:5px;font-size:11.5px}',
      '#' + PANEL_ID + ' .pk-number{font-size:21px;font-variant-numeric:tabular-nums}',
      '#' + PANEL_ID + ' .pk-track{height:6px;border-radius:9px;background:var(--pk-surface);overflow:hidden}',
      '#' + PANEL_ID + ' .pk-track i{display:block;width:75%;height:100%;background:var(--pk-accent)}',
      '#' + PANEL_ID + ' .pk-work{border-left:4px solid var(--pk-accent)}',
      '#' + PANEL_ID + ' .pk-badge{justify-self:start;padding:2px 7px;border-radius:99px;background:var(--pk-status-bg);color:var(--pk-status);font-size:11px}',
      '#' + PANEL_ID + ' .pk-banner,#' + PANEL_ID + ' .pk-card-head{display:grid;gap:3px;padding:9px;border-radius:6px;background:var(--pk-header);color:#fff}',
      '#' + PANEL_ID + ' .pk-days span,#' + PANEL_ID + ' .pk-tab{padding:4px;background:var(--pk-surface);border-radius:5px}',
      '#' + PANEL_ID + ' .pk-days small{display:block}',
      '#' + PANEL_ID + ' .pk-controls{display:flex;align-items:center;flex-wrap:wrap}',
      '#' + PANEL_ID + ' .pk-action{color:#fff;background:var(--pk-action);padding:4px 6px;border-radius:5px;font-weight:650}',
      '#' + PANEL_ID + ' .pk-system-0 .pk-action{color:#111827}',
      '#' + PANEL_ID + ' .pe-kit-select{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;font-weight:700}',
      '#' + PANEL_ID + ' .pe-kit-select select{font:inherit;color:#172235;background:#fff;border:1px solid #cbd5e1;border-radius:6px;padding:5px 7px;max-width:100%}',
      '#' + PANEL_ID + ' .pe-kit-heading{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);align-items:center;gap:8px;padding:10px;border-radius:8px}',
      '#' + PANEL_ID + ' .pe-kit h4{margin:0;font-size:15px}',
      '#' + PANEL_ID + ' .pe-kit h5{margin:12px 0 5px;font-size:12px}',
      '#' + PANEL_ID + ' .pe-kit-heading img{width:100%;max-height:110px;object-fit:cover;border-radius:4px}',
      '#' + PANEL_ID + ' .pe-library{margin:10px 0;padding:10px;border:1px solid #d8dee9;border-radius:8px;background:#f7f9fc}',
      '#' + PANEL_ID + ' .pe-library label{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:6px 0}',
      '#' + PANEL_ID + ' .pe-library input,#' + PANEL_ID + ' .pe-library select{max-width:100%;font:inherit}',
      '#' + PANEL_ID + ' .pe-library iframe{display:block;width:100%;height:min(68vh,760px);border:1px solid #bdc9d8;border-radius:7px;background:#fff}',
      '#' + PANEL_ID + ' .pe-library pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit}',
      '#' + PANEL_ID + ' .pe-ticket-example{margin-top:9px;padding:9px;border-radius:9px}',
      '#' + PANEL_ID + ' .pe-ticket-top{display:flex;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:7px;color:#fff}',
      '#' + PANEL_ID + ' .pe-ticket-card{display:grid;grid-template-columns:minmax(0,115px) minmax(0,1fr);max-width:560px;margin:8px auto 0;border:1px solid #abaeb9;border-left:4px solid #2563eb;border-radius:8px;background:#fff;color:#11141c;overflow:hidden}',
      '#' + PANEL_ID + ' .pe-ticket-stub{display:grid;align-content:start;gap:6px;padding:9px;background:#f4f6f9;border-right:1px dashed #9ba1ad}',
      '#' + PANEL_ID + ' .pe-ticket-main{display:grid;gap:4px;padding:9px}',
      '#' + PANEL_ID + ' .pe-ticket-actions{display:flex;gap:5px;flex-wrap:wrap}',
      '#' + PANEL_ID + ' .pe-ticket-stub span,#' + PANEL_ID + ' .pe-ticket-actions span{padding:4px 7px;line-height:1.25;font-size:11px}',
      '#' + PANEL_ID + ' .pe-kit-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(106px,1fr));gap:8px}',
      '#' + PANEL_ID + ' .pe-kit-item{display:grid;text-align:left;gap:6px;min-width:0}',
      '#' + PANEL_ID + ' .pe-kit-item img{width:100%;height:40px;object-fit:cover;border-radius:4px;background:#111923}',
      '#' + PANEL_ID + ' .pe-kit-tab{display:grid;place-items:center;height:40px;border:1px solid;border-radius:9px}',
      '#' + PANEL_ID + ' .pe-groups{display:flex;gap:5px;flex-wrap:wrap}',
      '#' + PANEL_ID + ' .pe-groups [aria-pressed=true]{background:#1d4ed8;color:#fff;border-color:#1d4ed8}',
      '#' + PANEL_ID + ' .pe-more{position:relative;margin-left:auto}',
      '#' + PANEL_ID + ' .pe-more>summary{cursor:pointer;padding:6px}',
      '#' + PANEL_ID + ' .pe-more>div{position:absolute;bottom:100%;right:0;z-index:2;display:grid;gap:6px;padding:8px;background:#fff;border:1px solid #cbd5e1;border-radius:8px;width:max-content;max-width:75vw}',
      'html body #' + PANEL_ID + '.pe-full{inset:0!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;overflow:hidden!important;padding:12px clamp(12px,4vw,50px)!important}',
      '#' + PANEL_ID + '.pe-full .pe-content{flex:1}',
      '#' + PANEL_ID + ' .pe-titlerow{display:flex;align-items:flex-start;gap:12px}',
      // Tenglar á Útlitsvinnustofuna — tvískiptur takki. Sjálfgefið (þröngur haus: mjó
      // hliðardokkun) er hann í eigin línu undir titilröðinni, sem helst þá óbreytt. Í breiðum
      // haus sést í staðinn eintakið strax á eftir titlinum. Vafri án @container fær þrönga lagið.
      // Þriðja eintakið er spjald undir „Stillingar" (sjá síma-regluna neðar).
      '#' + PANEL_ID + ' .pe-hd{container-type:inline-size}',
      '#' + PANEL_ID + ' .pe-uv{display:flex}',
      '#' + PANEL_ID + ' .pe-uv a.pe-btn{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;text-decoration:none;white-space:nowrap;border-radius:9px 0 0 9px}',
      '#' + PANEL_ID + ' .pe-uv a.pe-btn+a.pe-btn{border-radius:0 9px 9px 0;margin-left:-1px}',
      '#' + PANEL_ID + ' .pe-uv a.pe-btn:focus-visible{outline:2px solid #2563eb;outline-offset:-2px}',
      '#' + PANEL_ID + ' .pe-titill>.pe-uv{display:none}',
      '#' + PANEL_ID + ' .pe-hd>.pe-uv a.pe-btn{flex:1}',
      'html.slokk-phone-dev #' + PANEL_ID + ':not(.pe-framed) .pe-uv a.pe-btn,body.appmode #' + PANEL_ID + ':not(.pe-framed) .pe-uv a.pe-btn{min-height:44px}',
      // Sími: botn-sheet er aðeins 52vh og hausinn tekur mest af því. Þar eru tenglarnir því
      // EKKI í hausnum heldur aðeins undir „Stillingar".
      'html.slokk-phone-dev #' + PANEL_ID + ':not(.pe-framed) .pe-hd .pe-uv,body.appmode #' + PANEL_ID + ':not(.pe-framed) .pe-hd .pe-uv{display:none}',
      '@container (min-width:' + UV_BREITT + 'px){' +
        '#' + PANEL_ID + ' .pe-titill{display:flex;align-items:flex-start;gap:12px;min-width:0}' +
        '#' + PANEL_ID + ' .pe-titill>.pe-uv{display:flex;min-width:0;overflow:hidden}' +
        '#' + PANEL_ID + ' .pe-hd>.pe-uv{display:none}}',
      '#' + PANEL_ID + ' .pe-toolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
      // Merktir takkahópar — hver hópur er ein rönd með lítilli yfirskrift til
      // vinstri, svo augað sjái strax HVAÐ hver takki tilheyrir.
      '#' + PANEL_ID + ' .pe-grp{display:flex;align-items:center;gap:7px;flex-wrap:wrap;padding:7px 9px;border:1px solid #e2e8f0;border-radius:11px;background:#fff}',
      '#' + PANEL_ID + ' .pe-grplbl{font-size:9.5px;font-weight:800;letter-spacing:.09em;text-transform:uppercase;color:#94a3b8;flex:0 0 auto;min-width:58px}',
      // Sýn-rofinn (Sími/Tafla/Skjár) → plat tækjarammi (320). Landscape-takkar 320 sitja á eftir.
      '#' + PANEL_ID + ' .pe-toolbar .pe-vm{flex:1 1 180px;min-width:160px;box-sizing:border-box}',
      '#' + PANEL_ID + ' .pe-toolbar .pe-vm button{flex:1;text-align:center}',
      // Tómur hópur (t.d. „Sýn" áður en takkar teiknast) á ekki
      // að sitja eftir sem stök merkimiða-rönd.
      '#' + PANEL_ID + ' .pe-grp:not(:has(button)):not(:has(.pe-seg)){display:none}',
      // Ritillinn í #_devframe-editor (utan iframe) — full hæð í ramma-slotinu.
      '#' + PANEL_ID + '.pe-framed{position:absolute!important;inset:0!important;left:0!important;right:0!important;top:0!important;bottom:0!important;width:100%!important;max-width:none!important;max-height:none!important;height:100%!important;border:0!important;border-radius:0!important;box-shadow:none!important;z-index:1;padding:10px 12px 16px!important}',
      '#' + PANEL_ID + '.pe-framed .pe-resize{display:none!important}',
      '#' + PANEL_ID + ' .pe-targetrow{display:flex;align-items:center;gap:8px}',
      '#' + PANEL_ID + ' .pe-h{font-size:16px;font-weight:800;margin:0}',
      '#' + PANEL_ID + ' .pe-sub{font-size:12px;color:#64748b}',
      '#' + PANEL_ID + ' .pe-btn{all:unset;cursor:pointer;font-size:12.5px;font-weight:700;padding:5px 11px;border-radius:9px;border:1px solid #cbd5e1;background:#fff;color:#334155}',
      '#' + PANEL_ID + ' .pe-btn:hover{background:#eef2f7}',
      '#' + PANEL_ID + ' .pe-btn.on{background:linear-gradient(145deg,#08080a,#3a3a41 50%,#070709);color:#fff;border-color:#0a0b0d}',
      '#' + PANEL_ID + ' .pe-btn.pri{background:#2563eb;color:#fff;border-color:#1d4ed8}',
      '#' + PANEL_ID + ' .pe-btn:disabled{cursor:default;opacity:.4;background:#fff}',
      '#' + PANEL_ID + ' .pe-btn:disabled:hover{background:#fff}',
      '#' + PANEL_ID + ' .pe-seg{display:inline-flex;background:#e9eef5;border-radius:10px;padding:3px;gap:3px}',
      '#' + PANEL_ID + ' .pe-seg button{all:unset;cursor:pointer;font-size:12px;font-weight:700;padding:6px 12px;border-radius:8px;color:#475569}',
      '#' + PANEL_ID + ' .pe-seg button.on{background:#fff;color:#11141c;box-shadow:0 1px 2px rgba(0,0,0,.12)}',
      '#' + PANEL_ID + ' .pe-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px 22px;margin-top:6px}',
      '#' + PANEL_ID + ' .pe-sec{background:#fff;border:1px solid #e6eaf0;border-radius:12px;padding:12px 14px}',
      '#' + PANEL_ID + ' .pe-sec h4{margin:0;font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#64748b;display:inline}',
      // Each section is a <details> now (verkefnalisti feedback: panel „takes
      // huge space" — collapsed sections stay out of the way until needed).
      '#' + PANEL_ID + ' .pe-sec summary{cursor:pointer;list-style:none;margin-bottom:8px}',
      '#' + PANEL_ID + ' .pe-sec summary::-webkit-details-marker{display:none}',
      '#' + PANEL_ID + ' .pe-sec summary:before{content:"▸ ";color:#94a3b8;font-size:11px}',
      '#' + PANEL_ID + ' .pe-sec[open] summary:before{content:"▾ "}',
      '#' + PANEL_ID + ' .pe-sec[open] summary{margin-bottom:10px}',
      '#' + PANEL_ID + ' .pe-row{display:flex;align-items:center;gap:8px;margin:3px 0}',
      '#' + PANEL_ID + ' .pe-row label{flex:0 0 96px;font-size:12px;font-weight:600;color:#334155}',
      '#' + PANEL_ID + ' .pe-row input[type=range]{flex:1;min-width:80px}',
      '#' + PANEL_ID + ' .pe-val{flex:0 0 52px;width:52px;text-align:center;font-family:"JetBrains Mono",ui-monospace,monospace;font-weight:700;font-size:12.5px;background:#fff;border:1px solid #cbd5e1;border-radius:7px;padding:4px 2px;-moz-appearance:textfield}',
      '#' + PANEL_ID + ' .pe-val:focus{outline:none;border-color:#2563eb;box-shadow:0 0 0 2px rgba(37,99,235,.2)}',
      '#' + PANEL_ID + ' .pe-val::-webkit-outer-spin-button,#' + PANEL_ID + ' .pe-val::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}',
      '#' + PANEL_ID + ' .pe-row input[type=color]{width:40px;height:28px;border:1px solid #cbd5e1;border-radius:7px;background:#fff;padding:1px;cursor:pointer}',
      '#' + PANEL_ID + ' .pe-row select{flex:1;font:inherit;font-size:12.5px;padding:5px 7px;border:1px solid #cbd5e1;border-radius:8px;background:#fff}',
      '#' + PANEL_ID + ' .pe-presets{display:flex;gap:9px;flex-wrap:wrap}',
      '#' + PANEL_ID + ' .pe-textfx{flex-wrap:wrap;gap:6px}#' + PANEL_ID + ' .pe-textfx .pe-chip{min-width:0;padding:6px 10px;border-color:#000;border-radius:7px}',
      '#' + PANEL_ID + ' .pe-chip{all:unset;cursor:pointer;font-size:12px;font-weight:700;padding:7px 12px;border-radius:9px;border:1px solid #cbd5e1;background:#fff;display:inline-flex;align-items:center;justify-content:center;min-width:64px;text-align:center}',
      '#' + PANEL_ID + ' .pe-chip:hover{filter:brightness(1.06)}',
      '#' + PANEL_ID + ' .pe-pgroup{margin:2px 0 8px}',
      '#' + PANEL_ID + ' .pe-glabel{display:block;font-size:10px;text-transform:uppercase;letter-spacing:.05em;color:#94a3b8;font-weight:700;margin:5px 0 3px}',
      '#' + PANEL_ID + ' .pe-favwrap{position:relative;display:inline-flex}',
      '#' + PANEL_ID + ' .pe-favdel{all:unset;position:absolute;top:-6px;right:-6px;width:17px;height:17px;border-radius:50%;background:#dc2626;color:#fff;font-size:10px;font-weight:800;display:flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 1px 3px rgba(0,0,0,.35)}',
      '#' + PANEL_ID + ' .pe-target{font-family:"JetBrains Mono",ui-monospace,monospace;font-size:11.5px;background:#111827;color:#e5e7eb;padding:4px 9px;border-radius:7px;white-space:nowrap;overflow:hidden;max-width:320px;text-overflow:ellipsis}',
      '#' + PANEL_ID + ' .pe-empty{padding:22px;text-align:center;color:#64748b;font-size:13px;border:1px dashed #cbd5e1;border-radius:12px;background:#fff}',
      '#' + PANEL_ID + ' .pe-tip{display:none;margin:6px 0 2px;font-size:12px;color:#64748b;line-height:1.45}',
      '#' + PANEL_ID + '.pe-desk .pe-empty{display:none}',
      '#' + PANEL_ID + '.pe-desk .pe-tip{display:block}',
      // ── v2: þrepa-merki, svæða-kort og verkfæraspjöld ───────────────────────
      // App/Sími: ritillinn á EKKI að fylla símann. pe-framed situr í
      // #_devframe-editor (utan iframe). Á raunverulegum síma (ekki rammi)
      // er þetta þjappað botn-sheet svo 390px efnið sjáist áfram.
      'body.appmode #' + PANEL_ID + ':not(.pe-framed){z-index:2147481500 !important;top:auto !important;bottom:0 !important;max-height:38vh !important}',
      'body.appmode #' + PANEL_ID + '.pe-side:not(.pe-framed){height:auto !important;max-height:38vh !important}',
      'html[data-viewmode="mobile"] #' + PANEL_ID + ':not(.pe-framed){max-height:38vh}',
      // Sími/app (23.09): alltaf botn-sheet, fingurstærð á stýringum, dokk-takkinn falinn (hliðardálkur á ekki við).
      ['', ' .pe-row label', ' .pe-btn', ' .pe-seg button', ' .pe-row input[type=color]', ' .pe-row input[type=range]', ' .pe-row select', ' .pe-chip', ' #pe-dock', ' .pe-row', ' .pe-val'].map(X => ('html.slokk-phone-dev #' + PANEL_ID + ':not(.pe-framed)' + X + ',body.appmode #' + PANEL_ID + ':not(.pe-framed)' + X) + ({
        '': '{left:0!important;right:0!important;top:auto!important;bottom:0!important;width:auto!important;max-width:none!important;height:auto!important;max-height:52vh!important;border-right:0!important;border-top:1px solid #cbd5e1!important;box-shadow:0 -12px 34px -14px rgba(15,23,42,.35)!important;padding:12px 14px 26px!important;font-size:14px}',
        ' .pe-row label': '{flex-basis:112px;font-size:13.5px}',
        ' .pe-btn': '{font-size:14px;padding:9px 14px;min-height:40px;box-sizing:border-box}',
        ' .pe-seg button': '{font-size:13.5px;padding:9px 14px;min-height:38px;box-sizing:border-box}',
        ' .pe-row input[type=color]': '{width:54px;height:40px}',
        ' .pe-row input[type=range]': '{height:34px}',
        ' .pe-row select': '{font-size:14px;padding:9px 10px}',
        ' .pe-chip': '{font-size:13.5px;padding:9px 13px;min-height:38px;box-sizing:border-box}',
        ' #pe-dock': '{display:none!important}',
        ' .pe-row': '{margin:6px 0;gap:10px}',
        ' .pe-val': '{font-size:14px;min-height:36px}'
      })[X]).join(''),
      '#' + PANEL_ID + ' .pe-zoom{display:inline-flex;align-items:center;gap:3px;margin-left:auto}',
      '#' + PANEL_ID + ' .pe-zoomv{font-size:12px;font-weight:800;min-width:42px;text-align:center;font-variant-numeric:tabular-nums;color:#334155}',
      '#' + PANEL_ID + ' .pe-step{font-size:10px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#94a3b8;margin:14px 0 2px}',
      '#' + PANEL_ID + '.pe-desk .pe-step{margin:8px 0 2px}',
      '#' + PANEL_ID + ' .pe-pickrow{display:flex;gap:8px}',
      '#' + PANEL_ID + ' .pe-pickrow .pe-btn{flex:1;text-align:center}',
      '#' + PANEL_ID + ' .pe-btn.big{padding:8px 13px;font-size:13px}',
      '#' + PANEL_ID + '.pe-desk .pe-btn.big{padding:6px 10px;font-size:12.5px}',
      '#' + PANEL_ID + ' .pe-hd>.pe-seg{width:100%;box-sizing:border-box}',
      '#' + PANEL_ID + ' .pe-hd>.pe-seg button{flex:1;text-align:center}',
      '#' + PANEL_ID + ' .pe-map{display:flex;gap:6px;border:1px solid #e2e8f0;border-radius:11px;padding:6px;background:#fff}',
      '#' + PANEL_ID + ' .pe-map-nav{all:unset;box-sizing:border-box;cursor:pointer;flex:0 0 58px;display:flex;align-items:center;justify-content:center;text-align:center;font-size:10.5px;font-weight:700;color:#64748b;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;padding:4px}',
      '#' + PANEL_ID + ' .pe-map-col{flex:1;display:flex;flex-direction:column;gap:5px;min-width:0}',
      '#' + PANEL_ID + ' .pe-map-z{all:unset;box-sizing:border-box;cursor:pointer;padding:8px 11px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;font-size:12.5px;font-weight:600;color:#334155;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '#' + PANEL_ID + ' .pe-map-z:hover,#' + PANEL_ID + ' .pe-map-nav:hover{background:#eef2f7}',
      '#' + PANEL_ID + ' .pe-map-z.on,#' + PANEL_ID + ' .pe-map-nav.on{background:#2563eb;color:#fff;border-color:#1d4ed8}',
      '#' + PANEL_ID + ' .pe-map-z.miss{opacity:.38;cursor:default}',
      '#' + PANEL_ID + ' .pe-map-z.miss:hover{background:#f8fafc}',
      // Desktop / botn: flögg í röð — ekki fullbreiddar tómar raðir (Agnar 29.08).
      '#' + PANEL_ID + '.pe-desk .pe-map,#' + PANEL_ID + ':not(.pe-side) .pe-map{flex-wrap:wrap;align-items:flex-start;gap:5px}',
      '#' + PANEL_ID + '.pe-desk .pe-map-nav,#' + PANEL_ID + ':not(.pe-side) .pe-map-nav{flex:0 0 auto;min-width:0;padding:6px 10px}',
      '#' + PANEL_ID + '.pe-desk .pe-map-col,#' + PANEL_ID + ':not(.pe-side) .pe-map-col{flex:1 1 auto;flex-direction:row;flex-wrap:wrap;gap:5px}',
      '#' + PANEL_ID + '.pe-desk .pe-map-z,#' + PANEL_ID + ':not(.pe-side) .pe-map-z{flex:0 0 auto;width:auto;max-width:100%;padding:6px 10px}',
      '#' + PANEL_ID + ' .pe-card{border:1px solid #e2e8f0;border-radius:12px;background:#fff;padding:8px 10px;margin-top:6px}',
      '#' + PANEL_ID + ' .pe-card-h{font-size:11px;font-weight:800;letter-spacing:.09em;text-transform:uppercase;color:#b58a2b;margin:0 0 5px;display:flex;align-items:center;gap:8px}',
      '#' + PANEL_ID + ' .pe-card-sub{margin-left:auto;font-size:10.5px;font-weight:700;color:#94a3b8;letter-spacing:0;text-transform:none}',
      '#' + PANEL_ID + ' .pe-frow{display:flex;align-items:center;gap:9px;margin:9px 0;flex-wrap:wrap}',
      '#' + PANEL_ID + ' .pe-flbl{flex:0 0 92px;font-size:10px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:#94a3b8}',
      // Rofi (á/af) — stærri en checkbox og les sem staða, ekki aðgerð.
      '#' + PANEL_ID + ' .pe-sw{all:unset;cursor:pointer;width:42px;height:24px;border-radius:99px;background:#cbd5e1;position:relative;flex:0 0 auto;transition:background .15s}',
      '#' + PANEL_ID + ' .pe-sw.on{background:#16a34a}',
      '#' + PANEL_ID + ' .pe-sw:after{content:"";position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:left .15s;box-shadow:0 1px 3px rgba(0,0,0,.3)}',
      '#' + PANEL_ID + ' .pe-sw.on:after{left:21px}',
      // Stepparar: talan sem sést ER talan sem gildir (sama rök og í 322).
      '#' + PANEL_ID + ' .pe-stp{display:inline-flex;align-items:center;gap:2px;border:1px solid #cbd5e1;border-radius:8px;padding:2px;background:#fff}',
      '#' + PANEL_ID + ' .pe-stp button{all:unset;cursor:pointer;width:24px;height:24px;text-align:center;line-height:24px;font-size:15px;font-weight:800;color:#334155;border-radius:6px}',
      '#' + PANEL_ID + ' .pe-stp button:hover{background:#eef2f7}',
      '#' + PANEL_ID + ' .pe-stpv{min-width:42px;text-align:center;font-weight:700;font-size:12.5px;font-variant-numeric:tabular-nums}',
      // Fjarlægjanleg flögg (KPI-spjöld, sýnilegar síur) — ✕ felur, dragið raðar.
      '#' + PANEL_ID + ' .pe-xchip{display:inline-flex;align-items:center;gap:6px;background:#eef2f7;border:1px solid #cbd5e1;border-radius:8px;padding:5px 9px;font-size:12px;font-weight:700;color:#334155;cursor:grab;user-select:none}',
      '#' + PANEL_ID + ' .pe-xchip.off{opacity:.42;background:#f8fafc}',
      '#' + PANEL_ID + ' .pe-xchip.drag{opacity:.5}',
      '#' + PANEL_ID + ' .pe-xchip .pe-xdel{all:unset;cursor:pointer;color:#64748b;font-weight:800;font-size:12px;line-height:1}',
      '#' + PANEL_ID + ' .pe-xchip .pe-xdel:hover{color:#dc2626}',
      '#' + PANEL_ID + ' .pe-xwrap{display:flex;flex-wrap:wrap;gap:6px}',
      'body.pe-picking *{cursor:crosshair !important}',
      '#' + HL_ID + '{position:fixed;z-index:99989;pointer-events:none;border:2px solid #2563eb;background:rgba(37,99,235,.10);border-radius:4px;transition:all .04s;display:none}',
    ].join('');
    document.head.appendChild(s);
  }

  // ── the panel ───────────────────────────────────────────────────────────────
  function sliderRow(label, prop, min, max, step, unit) {
    const v = liveNum(prop, min);
    // 2026-08-29 (Agnar: „ég næ rosalega takmarkað að stækka þessa glugga box").
    // Talnareiturinn hefur aldrei haft þak, en sleðinn hafði FAST hámark. Þegar
    // gildið fór yfir það sat sleðinn pinnaður lengst til hægri og hreyfðist
    // ekki lengra — það leit út eins og stækkunin sjálf væri búin. Hámarkið
    // eltir núna gildið (+25% svigrúm), svo alltaf megi draga lengra en núna er.
    const st = step || 1;
    const hi = Math.max(max, Math.ceil((+v || 0) * 1.25 / st) * st);
    return '<div class="pe-row"><label>' + esc(label) + '</label>' +
      '<input type="range" data-slider="' + prop + '" data-unit="' + (unit || 'px') + '" min="' + min + '" max="' + hi + '" step="' + st + '" value="' + v + '">' +
      '<input type="number" class="pe-val" data-num="' + prop + '" data-unit="' + (unit || 'px') + '" step="' + (step || 1) + '" value="' + v + '"></div>';
  }
  function colorRow(label, prop) {
    return '<div class="pe-row"><label>' + esc(label) + '</label>' +
      '<input type="color" data-color="' + prop + '" value="' + liveColor(prop, '#333333') + '">' +
      '<button class="pe-btn" data-clear="' + prop + '" title="Hreinsa">✕</button></div>';
  }
  // Agnar 2026-08-29: Sími/Tafla eiga að opna plat tæki í RÉTTUM hlutföllum
  // (390×844 / 834×1112 via SlokkDevFrame), ekki bara CSS viewmode á breiðum skjá.
  function platFrameOpen() {
    try { return !!(window.SlokkDevFrame && SlokkDevFrame.isOpen && SlokkDevFrame.isOpen()); } catch (_) { return false; }
  }
  function platViewKey() {
    try {
      const df = window.SlokkDevFrame;
      const d = df && df.device && df.device();
      if (d === 'simi' || d === 'simiL') return 'mobile';
      if (d === 'tafla' || d === 'taflaL') return 'table';
      if (platFrameOpen()) {
        const f = df.iframe && df.iframe();
        const src = (f && f.src) || '';
        if (/[?&]devframe=tafla/.test(src)) return 'table';
        if (/[?&]devframe=simi/.test(src)) return 'mobile';
        return 'mobile';
      }
    } catch (_) {}
    try {
      const m = document.documentElement.dataset.viewmode;
      if (m === 'mobile' || m === 'table' || m === 'desktop') return m;
    } catch (_) {}
    return 'desktop';
  }
  function viewModeSegHtml() {
    const cur = platViewKey();
    const seg = [
      ['mobile', '📱', 'Sími', 'Plat sími 390×844'],
      ['table', '▦', 'Tafla', 'Plat spjaldtölva 834×1112'],
      ['desktop', '🖥', 'Skjár', 'Loka ramma · skjáborð'],
    ];
    return '<div class="pe-seg pe-vm" id="pe-viewmode" role="group" title="Sýn í alvöru tækjahlutföllum">' +
      seg.map(([k, ico, lbl, tip]) =>
        '<button type="button" data-pe-vm="' + k + '" title="' + tip + '"' +
        (cur === k ? ' class="on"' : '') + '>' + ico + ' ' + lbl + '</button>'
      ).join('') + '</div>';
  }
  function syncPeViewModeSeg(mode) {
    const wrap = document.getElementById('pe-viewmode');
    if (!wrap) return;
    const m = mode || platViewKey();
    wrap.querySelectorAll('[data-pe-vm]').forEach(b => b.classList.toggle('on', b.dataset.peVm === m));
  }
  function applyPlatView(mode) {
    if (IN_DEVFRAME) return;
    const df = window.SlokkDevFrame;
    if (!df || typeof df.open !== 'function') {
      try { if (window.SlokkViewMode && SlokkViewMode.apply) SlokkViewMode.apply(mode, true); } catch (_) {}
      if (document.getElementById(PANEL_ID)) renderPanel();
      return;
    }
    if (mode === 'mobile') df.open('simi');
    else if (mode === 'table') df.open('tafla');
    else {
      df.close();
      try { if (window.SlokkViewMode && SlokkViewMode.apply) SlokkViewMode.apply('desktop', true); } catch (_) {}
    }
    if (document.getElementById(PANEL_ID)) renderPanel();
  }
  function applyPeViewMode(mode) { applyPlatView(mode); }
  // Curated assets and design tokens from the Brunastál V2 Premium kit.
  const BRUNASTAL_PREMIUM = {
    "name": "Brunastál V2 Premium",
    "tokens": {
      "background": "#080D13",
      "surface": "#111923",
      "raised": "#19232E",
      "text": "#F5F8FC",
      "muted": "#A6B4C4",
      "border": "#465261",
      "amber": "#FFAD31",
      "blue": "#00B9FF",
      "panel": "18px",
      "button": "9px"
    },
    "backgrounds": [
      {
        "label": "Dökkt stál",
        "asset": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxNjAwIiBoZWlnaHQ9IjkwMCIgdmlld0JveD0iMCAwIDE2MDAgOTAwIiBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiA+CjxkZWZzPjxyYWRpYWxHcmFkaWVudCBpZD0iciIgY3g9IjYwJSIgY3k9IjEwJSIgcj0iOTAlIj48c3RvcCBzdG9wLWNvbG9yPSIjMUEyNjMxIi8+PHN0b3Agb2Zmc2V0PSIuNDIiIHN0b3AtY29sb3I9IiMwQzEzMUIiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMwNTA5MEYiLz48L3JhZGlhbEdyYWRpZW50PjxwYXR0ZXJuIGlkPSJwIiB3aWR0aD0iOCIgaGVpZ2h0PSI4IiBwYXR0ZXJuVW5pdHM9InVzZXJTcGFjZU9uVXNlIj48cGF0aCBkPSJNMCA4TDggMCIgc3Ryb2tlPSIjRkZGRkZGIiBzdHJva2Utb3BhY2l0eT0iLjAxNiIvPjwvcGF0dGVybj48L2RlZnM+PHJlY3Qgd2lkdGg9IjEwMCUiIGhlaWdodD0iMTAwJSIgZmlsbD0idXJsKCNyKSIvPjxyZWN0IHdpZHRoPSIxMDAlIiBoZWlnaHQ9IjEwMCUiIGZpbGw9InVybCgjcCkiLz4KPC9zdmc+Cg==",
        "color": "#080D13",
        "size": "cover"
      },
      {
        "label": "Kolstrefjar",
        "asset": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI5NiIgaGVpZ2h0PSI5NiIgdmlld0JveD0iMCAwIDk2IDk2IiBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiA+CjxkZWZzPjxwYXR0ZXJuIGlkPSJjIiB3aWR0aD0iMTIiIGhlaWdodD0iMTIiIHBhdHRlcm5Vbml0cz0idXNlclNwYWNlT25Vc2UiPjxyZWN0IHdpZHRoPSIxMiIgaGVpZ2h0PSIxMiIgZmlsbD0iIzBCMTAxNyIvPjxwYXRoIGQ9Ik0wIDAgSDEyIE0wIDAgVjEyIiBzdHJva2U9IiNGRkZGRkYiIHN0cm9rZS1vcGFjaXR5PSIuMDE4Ii8+PHBhdGggZD0iTS01IDExIEwxMSAtNSBNMSAxNyBMMTcgMSIgc3Ryb2tlPSIjQjFDMENGIiBzdHJva2Utb3BhY2l0eT0iLjA1NSIgc3Ryb2tlLXdpZHRoPSIxLjI1Ii8+PC9wYXR0ZXJuPjwvZGVmcz48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSJ1cmwoI2MpIi8+Cjwvc3ZnPgo=",
        "color": "#111923",
        "size": "64px"
      }
    ],
    "banner": "data:image/webp;base64,UklGRg4DAABXRUJQVlA4IAIDAABQHwCdASoyAaoAPqlUpU2mKKeiJVQIeRAVCWdu4XExApirX/zDvAbgjn/30PFpEMQWzWfIWlUZ8haVRnyFpVGfIWlUZ8haVRnyFpVGfIWlUZ8haVRnyEz20po3u10/eb94GfKDEQhy2IM9bPTbv8fLlN/1hdMWKtRfepIiBXZAKby9rPAc0OqwSb0gWp/jjhhU/0gELPANOgGQoavFkWK2WGLsY9QUAUgtvS1D4mIgsCJIwsi3oPtxa6I9lm1kzT+4MCEJKGWgdigvY3hrRAssKdL8LVoJcWS/NJ3eji4cls+FQsEEogHQQSiAdBBKIB0EEogHQQSiAdBBKIB0EEogHQIAAP7+lEgAAAAAAdnJxCc8ZjI0hd5MTHGSfvYUJK73a0mlcggJjDYCkVcs4pnH8AJQqLzS7RKh3SndS65FmmTD+bA8SmdbSItAaP+652xwdcY1DNbFByUvtLWRzV1yGtq7eUDh11m1sY85lN64Hn+8IX7tMOgAN1O4/nL0AZbGrd0MjSwsn+qXaSAK61NEb2bicCcDphNtwRALPERkTsHS9y0KuOV7wNIlWNFocl077Up7kDHSUwrn4Elbvf8WIT4NITyjP4Thu/Pqv+tlgNzVtGHX8P/9MpG7I5Pq61XYssfPKweEdLtHm3MLLz/Gk58dhQIhRVNE98TZ1s+OV6bNJGtsYNN6e4DgwUTV85K3ibCvodqrHAzs2h6TujT+gNmTj1RcvBgc4BO3uARQvyqSHv2kCV9h5BfcaXibB2kyu14gZ00cWnDr4yeIZot+ws8rl282epNzuV7/q+S5yjN4YQKbfw2NrsHh/DeasTLe0lsl8NvUQq3yEHaVCd5fu/4osq2jazGxIl87qzH/wTnPAumxZJFoPJuvkchQmJEErfaOE4mdal9fGsSIYda1Co+tQoMlZXsWhQqhLPV8C/7s52ypf/pXaTikCoBHnD0KqqQr/HiJCnVesRwdFF0IKtwbp5nREzuM6MqbZxfDzVHVE4AAEk5OBAAAAAAAAAAAAA==",
    "parts": [
      {
        "label": "Rammar · gulbrúnn",
        "asset": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA3NjAgMzYwIiB3aWR0aD0iNzYwIiBoZWlnaHQ9IjM2MCIgcm9sZT0iaW1nIj48ZGVmcz48ZmlsdGVyIGlkPSJoYWxvIiB4PSItMzAlIiB5PSItNDAlIiB3aWR0aD0iMTYwJSIgaGVpZ2h0PSIxODAlIj48ZmVHYXVzc2lhbkJsdXIgc3RkRGV2aWF0aW9uPSI3Ii8+PC9maWx0ZXI+PGxpbmVhckdyYWRpZW50IGlkPSJlZGdlIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iI0ZGRTI5QSIvPjxzdG9wIG9mZnNldD0iLjIzIiBzdG9wLWNvbG9yPSIjRkZBQzI0Ii8+PHN0b3Agb2Zmc2V0PSIuNjIiIHN0b3AtY29sb3I9IiNGQzdGMDAiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiNGRkFDMjQiLz48L2xpbmVhckdyYWRpZW50PjxsaW5lYXJHcmFkaWVudCBpZD0iZmxhc2giIHgxPSIwIiB4Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iI0ZGQUMyNCIgc3RvcC1vcGFjaXR5PSIwIi8+PHN0b3Agb2Zmc2V0PSIuNDUiIHN0b3AtY29sb3I9IiNGRkUyOUEiIHN0b3Atb3BhY2l0eT0iLjk2Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjRkZBQzI0IiBzdG9wLW9wYWNpdHk9IjAiLz48L2xpbmVhckdyYWRpZW50PjwvZGVmcz48cGF0aCBkPSJNMjQgMiBIMzIwIEwzMzUgMTUgSDY1MCBMNjY1IDIgSDczMCBMNzU4IDI5IFYxMjMgTDc0NiAxMzcgVjI2NSBMNzU4IDI3OSBWMzM1IEw3MzMgMzU4IEgyNCBMMiAzMzUgVjMwIFoiIHN0cm9rZT0idXJsKCNlZGdlKSIgc3Ryb2tlLXdpZHRoPSIxLjIiIGZpbGw9Im5vbmUiLz48cGF0aCBkPSJNMjQgMiBIMzIwIEwzMzUgMTUgSDY1MCBMNjY1IDIgSDczMCBMNzU4IDI5IFYxMjMgTDc0NiAxMzcgVjI2NSBMNzU4IDI3OSBWMzM1IEw3MzMgMzU4IEgyNCBMMiAzMzUgVjMwIFoiIHN0cm9rZT0iI0ZGRTI5QSIgc3Ryb2tlLXdpZHRoPSIuNSIgb3BhY2l0eT0iLjIzIiB0cmFuc2Zvcm09InRyYW5zbGF0ZSgwLDQpIiBmaWxsPSJub25lIi8+PGNpcmNsZSBjeD0iMjMiIGN5PSIyMiIgcj0iNS41IiBmaWxsPSIjRkZBQzI0IiBvcGFjaXR5PSIuMzIiLz48Y2lyY2xlIGN4PSIyMyIgY3k9IjIyIiByPSIyLjIiIGZpbGw9IiNGRkUyOUEiLz48Y2lyY2xlIGN4PSI3MzYiIGN5PSIzNCIgcj0iNS41IiBmaWxsPSIjRkZBQzI0IiBvcGFjaXR5PSIuMzIiLz48Y2lyY2xlIGN4PSI3MzYiIGN5PSIzNCIgcj0iMi4yIiBmaWxsPSIjRkZFMjlBIi8+PGNpcmNsZSBjeD0iMjQiIGN5PSIzMzYiIHI9IjUuNSIgZmlsbD0iI0ZGQUMyNCIgb3BhY2l0eT0iLjMyIi8+PGNpcmNsZSBjeD0iMjQiIGN5PSIzMzYiIHI9IjIuMiIgZmlsbD0iI0ZGRTI5QSIvPjxjaXJjbGUgY3g9IjczNSIgY3k9IjMzNiIgcj0iNS41IiBmaWxsPSIjRkZBQzI0IiBvcGFjaXR5PSIuMzIiLz48Y2lyY2xlIGN4PSI3MzUiIGN5PSIzMzYiIHI9IjIuMiIgZmlsbD0iI0ZGRTI5QSIvPjwvc3ZnPg==",
        "style": {
          "border": "1px solid #FFAD31",
          "border-radius": "18px",
          "box-shadow": "0 0 22px rgba(255,173,49,.20)"
        }
      },
      {
        "label": "Takkar · blár",
        "asset": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyODAgNjQiIHdpZHRoPSIyODAiIGhlaWdodD0iNjQiIHJvbGU9ImltZyI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJnIiB4Mj0iMCIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMwMEI5RkYiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMwODdBQjYiLz48L2xpbmVhckdyYWRpZW50PjxmaWx0ZXIgaWQ9InNoYWRvdyI+PGZlR2F1c3NpYW5CbHVyIHN0ZERldmlhdGlvbj0iNCIvPjwvZmlsdGVyPjwvZGVmcz48cmVjdCB4PSI1IiB5PSI3IiB3aWR0aD0iMjcwIiBoZWlnaHQ9IjU2IiByeD0iMTMiIGZpbGw9IiMwMEI5RkYiIG9wYWNpdHk9Ii4yNCIgZmlsdGVyPSJ1cmwoI3NoYWRvdykiLz48cmVjdCB4PSIyIiB5PSIyIiB3aWR0aD0iMjc2IiBoZWlnaHQ9IjYwIiByeD0iMTAiIGZpbGw9InVybCgjZykiIHN0cm9rZT0iIzAwQjlGRiIgc3Ryb2tlLXdpZHRoPSIyIi8+PHBhdGggZD0iTSAxNyA2SDI2MiIgc3Ryb2tlPSIjRDBGNEZGIiBvcGFjaXR5PSIuNTUiLz48L3N2Zz4=",
        "style": {
          "background": "linear-gradient(180deg,#00B9FF,#111923)",
          "color": "#F5F8FC",
          "border": "1px solid #00B9FF",
          "border-radius": "9px"
        }
      },
      {
        "label": "Flipar · stál",
        "style": {
          "background": "#19232E",
          "color": "#F5F8FC",
          "border": "1px solid #465261",
          "border-radius": "9px"
        }
      }
    ]
  };

  // Tokens adapted from the two supplied design-system packages.
  const DESIGN_SYSTEMS = [{
    "name": "Brunahólf V2",
    "tokens": {
      "background": "#02193c",
      "text": "#ffffff",
      "raised": "#f3f6fb",
      "border": "#d8dee9"
    },
    "backgrounds": [
      {
        "label": "Ljós síða",
        "value": "#e9f0fa"
      },
      {
        "label": "Dökkblár flötur",
        "value": "#011f40"
      }
    ],
    "parts": [
      {
        "label": "Rammi · ljós spjöld",
        "style": {
          "background": "#ffffff",
          "color": "#101e43",
          "border": "1px solid #d8dee9",
          "border-radius": "14px",
          "box-shadow": "0 1px 2px rgba(2,25,60,0.06), 0 8px 24px rgba(2,25,60,0.08)"
        }
      },
      {
        "label": "Takki · appelsínugulur",
        "style": {
          "background": "#ff6702",
          "color": "#02193c",
          "border": "1px solid #f8b98c",
          "border-radius": "10px",
          "box-shadow": "none"
        }
      },
      {
        "label": "Flipi · ljós stika",
        "style": {
          "background": "#f3f6fb",
          "color": "#101e43",
          "border": "1px solid #d8dee9",
          "border-radius": "10px",
          "box-shadow": "none"
        }
      }
    ]
  }, {
    "name": "Brunastál miðakerfi",
    "tokens": {
      "background": "linear-gradient(145deg,#08080a 0%,#26262c 26%,#3a3a41 50%,#19191d 74%,#070709 100%)",
      "text": "#ffffff",
      "raised": "#e2e6ec",
      "border": "#0a0b0d"
    },
    "backgrounds": [
      {
        "label": "Bakgrunnur miðakerfis",
        "value": "linear-gradient(180deg,#060607 0px,#060607 95px,#aeb4be 360px,#9ba1ad 100%)",
        "sample": "linear-gradient(180deg,#060607 0 24%,#aeb4be 72%,#9ba1ad 100%)"
      },
      {
        "label": "Burstuð stálplata",
        "value": "repeating-linear-gradient(108deg,rgba(255,255,255,.34) 0 1px,transparent 1px 4px),linear-gradient(180deg,#e8ebf0 0%,#dce1e8 100%)"
      }
    ],
    "parts": [
      {
        "label": "Rammi · stálplata",
        "style": {
          "background": "repeating-linear-gradient(108deg,rgba(255,255,255,.34) 0 1px,transparent 1px 4px),linear-gradient(180deg,#e8ebf0 0%,#dce1e8 100%)",
          "color": "#11141c",
          "border": "1px solid #9ba1ad",
          "border-radius": "10px",
          "box-shadow": "0 10px 28px -16px rgba(25,35,60,.16)"
        }
      },
      {
        "label": "Takki · dökkur málmur",
        "style": {
          "background": "linear-gradient(180deg,#3d4048 0%,#1c1e23 100%)",
          "color": "#ffffff",
          "border": "1px solid #0a0b0d",
          "border-radius": "8px",
          "box-shadow": "none"
        }
      },
      {
        "label": "Flipi · silfur",
        "style": {
          "background": "linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%)",
          "color": "#11141c",
          "border": "1px solid #9ba1ad",
          "border-radius": "8px",
          "box-shadow": "none"
        }
      },
      {
        "label": "Aðgerð · Sækja",
        "style": {
          "background": "linear-gradient(145deg,#010d05 0%,#06331a 20%,#0e5a2e 43%,#16783f 53%,#073a1d 74%,#010f06 100%)",
          "color": "#fff",
          "border": "1px solid transparent",
          "border-radius": "8px",
          "box-shadow": "none"
        }
      },
      {
        "label": "Aðgerð · Brunastál",
        "style": {
          "background": "linear-gradient(145deg,#0d0102 0%,#380506 20%,#6c0d10 43%,#971515 53%,#420607 74%,#100102 100%)",
          "color": "#fff",
          "border": "1px solid transparent",
          "border-radius": "8px",
          "box-shadow": "none"
        }
      },
      {
        "label": "Staða · Í vinnslu",
        "style": {
          "background": "linear-gradient(150deg,#4f74dc,#16306f)",
          "color": "#fff",
          "border": "1px solid transparent",
          "border-radius": "8px",
          "box-shadow": "none"
        }
      },
      {
        "label": "Staða · Til afhendingar",
        "style": {
          "background": "linear-gradient(150deg,#1f9d57,#0a4a26)",
          "color": "#fff",
          "border": "1px solid transparent",
          "border-radius": "8px",
          "box-shadow": "none"
        }
      },
      {
        "label": "Staða · Þarfnast athugunar",
        "style": {
          "background": "linear-gradient(150deg,#e0a93e,#9a6a14)",
          "color": "#14120d",
          "border": "1px solid transparent",
          "border-radius": "8px",
          "box-shadow": "none"
        }
      },
      {
        "label": "Staða · Brýnt",
        "style": {
          "background": "linear-gradient(150deg,#e25555,#a01818)",
          "color": "#fff",
          "border": "1px solid transparent",
          "border-radius": "8px",
          "box-shadow": "none"
        }
      },
      {
        "label": "Merki · Gull",
        "style": {
          "background": "linear-gradient(145deg,#171001 0%,#3d2b05 20%,#8a6410 43%,#d3ab4e 53%,#5a3f07 74%,#171001 100%)",
          "color": "#fff",
          "border": "1px solid transparent",
          "border-radius": "8px",
          "box-shadow": "none"
        }
      },
      {
        "label": "Merki · Blátt stál",
        "style": {
          "background": "linear-gradient(145deg,#040d18 0%,#0b2440 20%,#154a7d 43%,#2f7fc9 53%,#0d2b4c 74%,#040d18 100%)",
          "color": "#fff",
          "border": "1px solid transparent",
          "border-radius": "8px",
          "box-shadow": "none"
        }
      }
    ]
  }, BRUNASTAL_PREMIUM];
  // Additional variants derived from the supplied design-system token files.
  const MORE_DESIGN_STYLES = [
    {
      "backgrounds": [
        [
          "Ljós yfirborð",
          "#ffffff"
        ],
        [
          "Mjúkur grár",
          "#f3f6fb"
        ],
        [
          "Dökkblár halli",
          "linear-gradient(135deg,#02193c,#0b2d5f)"
        ]
      ],
      "parts": [
        {
          "label": "Rammi · Hvítur með skugga",
          "style": {
            "background": "#ffffff",
            "color": "#101e43",
            "border": "1px solid #e7ecf3",
            "border-radius": "14px",
            "box-shadow": "0 1px 2px rgba(2,25,60,0.06), 0 8px 24px rgba(2,25,60,0.08)"
          }
        },
        {
          "label": "Rammi · Appelsínugul áhersla",
          "style": {
            "background": "#ffffff",
            "color": "#101e43",
            "border": "1px solid #f8b98c",
            "border-radius": "14px",
            "box-shadow": "inset 0 0 0 2px #ff6702"
          }
        },
        {
          "label": "Borði · Dökkblár",
          "style": {
            "background": "#02193c",
            "color": "#ffffff",
            "border": "1px solid #0b2d5f",
            "border-radius": "14px",
            "box-shadow": "none"
          }
        },
        {
          "label": "Borði · Appelsínugul tilkynning",
          "style": {
            "background": "#ffeee0",
            "color": "#c2410c",
            "border": "1px solid #f8b98c",
            "border-radius": "14px",
            "box-shadow": "none"
          }
        },
        {
          "label": "Takki · Hvítur aukatakkinn",
          "style": {
            "background": "#ffffff",
            "color": "#101e43",
            "border": "1px solid #d8dee9",
            "border-radius": "10px",
            "box-shadow": "none"
          }
        },
        {
          "label": "Takki · Dökkblár",
          "style": {
            "background": "#011f40",
            "color": "#ffffff",
            "border": "1px solid #0b2d5f",
            "border-radius": "10px",
            "box-shadow": "none"
          }
        },
        {
          "label": "Flipi · Virkur · appelsínugulur",
          "style": {
            "background": "#ff6702",
            "color": "#02193c",
            "border": "1px solid #f8b98c",
            "border-radius": "10px",
            "box-shadow": "none"
          }
        },
        {
          "label": "Staða · Lokið",
          "style": {
            "background": "#ddfada",
            "color": "#166534",
            "border": "1px solid #ddfada",
            "border-radius": "999px",
            "box-shadow": "none"
          }
        },
        {
          "label": "Staða · Þarfnast athugunar",
          "style": {
            "background": "#feecd2",
            "color": "#9a3412",
            "border": "1px solid #feecd2",
            "border-radius": "999px",
            "box-shadow": "none"
          }
        },
        {
          "label": "Staða · Á eftir",
          "style": {
            "background": "#fee2de",
            "color": "#b91c1c",
            "border": "1px solid #fee2de",
            "border-radius": "999px",
            "box-shadow": "none"
          }
        },
        {
          "label": "Staða · Upplýsingar",
          "style": {
            "background": "#ebf0fe",
            "color": "#1e3a8a",
            "border": "1px solid #ebf0fe",
            "border-radius": "999px",
            "box-shadow": "none"
          }
        },
        {
          "label": "Staða · Á dagskrá",
          "style": {
            "background": "#fde5a4",
            "color": "#7a4b00",
            "border": "1px solid #fde5a4",
            "border-radius": "999px",
            "box-shadow": "none"
          }
        }
      ]
    },
    {
      "backgrounds": [
        [
          "Svartur málmur",
          "linear-gradient(145deg,#08080a 0%,#26262c 26%,#3a3a41 50%,#19191d 74%,#070709 100%)"
        ],
        [
          "Silfur",
          "linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%)"
        ],
        [
          "Ljós plata",
          "linear-gradient(180deg,rgba(255,255,255,.9),rgba(20,30,60,.05)),repeating-linear-gradient(108deg,rgba(255,255,255,.5) 0 1px,transparent 1px 4px)"
        ]
      ],
      "parts": [
        {
          "label": "Borði · Málmhaus",
          "style": {
            "background": "linear-gradient(145deg,#08080a 0%,#26262c 26%,#3a3a41 50%,#19191d 74%,#070709 100%)",
            "color": "#fff",
            "border": "1px solid #606774",
            "border-radius": "8px",
            "box-shadow": "none"
          }
        },
        {
          "label": "Borði · Töfluhaus",
          "style": {
            "background": "linear-gradient(180deg,#2b2f37,#15171c)",
            "color": "#fff",
            "border": "1px solid #606774",
            "border-radius": "8px",
            "box-shadow": "none"
          }
        },
        {
          "label": "Takki · Silfur · Prenta",
          "style": {
            "background": "linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%)",
            "color": "#11141c",
            "border": "1px solid #b8bec8",
            "border-radius": "8px",
            "box-shadow": "inset 0 1px 0 rgba(255,255,255,.14), 0 2px 6px rgba(0,0,0,.45)"
          }
        },
        {
          "label": "Rammi · Ljós miðaplata",
          "style": {
            "background": "linear-gradient(180deg,rgba(255,255,255,.9),rgba(20,30,60,.05)),repeating-linear-gradient(108deg,rgba(255,255,255,.5) 0 1px,transparent 1px 4px)",
            "color": "#11141c",
            "border": "1px solid #b8bec8",
            "border-radius": "10px",
            "box-shadow": "inset 0 1px 0 rgba(255,255,255,.14)"
          }
        },
        {
          "label": "Flipi · Valinn · dökkt stál",
          "style": {
            "background": "linear-gradient(145deg,#08080a 0%,#26262c 26%,#3a3a41 50%,#19191d 74%,#070709 100%)",
            "color": "#fff",
            "border": "1px solid #606774",
            "border-radius": "8px",
            "box-shadow": "none"
          }
        },
        {
          "label": "Flipi · Biðtími · í dag",
          "style": {
            "background": "linear-gradient(180deg,#7fe0a8 0%,#23a35a 40%,#0b5a2e 60%,#137a41 100%)",
            "color": "#fff",
            "border": "1px solid #606774",
            "border-radius": "8px",
            "box-shadow": "none"
          }
        },
        {
          "label": "Merki · Biðtími · vika",
          "style": {
            "background": "linear-gradient(180deg,#e2e6ec 0%,#8f98a8 40%,#555d6b 60%,#737c8b 100%)",
            "color": "#fff",
            "border": "1px solid #606774",
            "border-radius": "8px",
            "box-shadow": "none"
          }
        },
        {
          "label": "Merki · Biðtími · tvær vikur",
          "style": {
            "background": "linear-gradient(180deg,#ffe0a0 0%,#e0a93e 40%,#935f0d 60%,#b27b1c 100%)",
            "color": "#16120b",
            "border": "1px solid #606774",
            "border-radius": "8px",
            "box-shadow": "none"
          }
        },
        {
          "label": "Merki · Biðtími · lengi",
          "style": {
            "background": "linear-gradient(180deg,#ff9d95 0%,#e25555 40%,#971515 60%,#b52020 100%)",
            "color": "#fff",
            "border": "1px solid #606774",
            "border-radius": "8px",
            "box-shadow": "none"
          }
        }
      ]
    },
    {
      "backgrounds": [
        [
          "Miðnæturstál",
          "#080D13"
        ],
        [
          "Hækkaður stálflötur",
          "#19232E"
        ],
        [
          "Koparglóð",
          "linear-gradient(145deg,color-mix(in srgb,#FFAD31 22%,#19232E),#080D13)"
        ],
        [
          "Blá glóð",
          "linear-gradient(145deg,color-mix(in srgb,#00B9FF 22%,#19232E),#080D13)"
        ]
      ],
      "parts": [
        {
          "label": "Rammi · Kopar",
          "style": {
            "background": "linear-gradient(145deg,color-mix(in srgb,#FFAD31 22%,#19232E),#080D13)",
            "color": "#F5F8FC",
            "border": "1px solid #FFAD31",
            "border-radius": "18px",
            "box-shadow": "0 0 22px rgba(255,173,49,.20)"
          }
        },
        {
          "label": "Rammi · Blár",
          "style": {
            "background": "linear-gradient(145deg,color-mix(in srgb,#00B9FF 22%,#19232E),#080D13)",
            "color": "#F5F8FC",
            "border": "1px solid #00B9FF",
            "border-radius": "18px",
            "box-shadow": "0 0 22px rgba(0,185,255,.16)"
          }
        },
        {
          "label": "Rammi · Grænn",
          "style": {
            "background": "linear-gradient(145deg,color-mix(in srgb,#00E37C 22%,#19232E),#080D13)",
            "color": "#F5F8FC",
            "border": "1px solid #00E37C",
            "border-radius": "18px",
            "box-shadow": "0 0 22px rgba(0,227,124,.17)"
          }
        },
        {
          "label": "Rammi · Rauður",
          "style": {
            "background": "linear-gradient(145deg,color-mix(in srgb,#FF4054 22%,#19232E),#080D13)",
            "color": "#F5F8FC",
            "border": "1px solid #FF4054",
            "border-radius": "18px",
            "box-shadow": "0 0 22px rgba(255,64,84,.16)"
          }
        },
        {
          "label": "Takki · Kopar",
          "style": {
            "background": "#FFAD31",
            "color": "#080D13",
            "border": "1px solid #FFAD31",
            "border-radius": "9px",
            "box-shadow": "none"
          }
        },
        {
          "label": "Takki · Blár",
          "style": {
            "background": "#00B9FF",
            "color": "#080D13",
            "border": "1px solid #00B9FF",
            "border-radius": "9px",
            "box-shadow": "none"
          }
        },
        {
          "label": "Takki · Grænn",
          "style": {
            "background": "#00E37C",
            "color": "#080D13",
            "border": "1px solid #00E37C",
            "border-radius": "9px",
            "box-shadow": "none"
          }
        },
        {
          "label": "Takki · Rauður",
          "style": {
            "background": "#FF4054",
            "color": "#080D13",
            "border": "1px solid #FF4054",
            "border-radius": "9px",
            "box-shadow": "none"
          }
        },
        {
          "label": "Borði · Koparglóð",
          "style": {
            "background": "linear-gradient(145deg,color-mix(in srgb,#FFAD31 22%,#19232E),#080D13)",
            "color": "#F5F8FC",
            "border": "1px solid #FFAD31",
            "border-radius": "18px",
            "box-shadow": "0 0 22px rgba(255,173,49,.20)"
          }
        },
        {
          "label": "Borði · Blátt stál",
          "style": {
            "background": "linear-gradient(145deg,color-mix(in srgb,#00B9FF 22%,#19232E),#080D13)",
            "color": "#F5F8FC",
            "border": "1px solid #00B9FF",
            "border-radius": "18px",
            "box-shadow": "0 0 22px rgba(0,185,255,.16)"
          }
        },
        {
          "label": "Flipi · Virkur · gull",
          "style": {
            "background": "#FFE29A",
            "color": "#080D13",
            "border": "1px solid #FFE29A",
            "border-radius": "9px",
            "box-shadow": "none"
          }
        },
        {
          "label": "Staða · Lokið",
          "style": {
            "background": "linear-gradient(145deg,color-mix(in srgb,#00E37C 22%,#19232E),#080D13)",
            "color": "#F5F8FC",
            "border": "1px solid #00E37C",
            "border-radius": "999px",
            "box-shadow": "none"
          }
        },
        {
          "label": "Staða · Í dagskrá",
          "style": {
            "background": "linear-gradient(145deg,color-mix(in srgb,#00B9FF 22%,#19232E),#080D13)",
            "color": "#F5F8FC",
            "border": "1px solid #00B9FF",
            "border-radius": "999px",
            "box-shadow": "none"
          }
        },
        {
          "label": "Staða · Á eftir",
          "style": {
            "background": "linear-gradient(145deg,color-mix(in srgb,#FF4054 22%,#19232E),#080D13)",
            "color": "#F5F8FC",
            "border": "1px solid #FF4054",
            "border-radius": "999px",
            "box-shadow": "none"
          }
        },
        {
          "label": "Staða · Í bið",
          "style": {
            "background": "linear-gradient(145deg,color-mix(in srgb,#FFAD31 22%,#19232E),#080D13)",
            "color": "#F5F8FC",
            "border": "1px solid #FFAD31",
            "border-radius": "999px",
            "box-shadow": "none"
          }
        }
      ]
    }
  ];
  for (const [index, extra] of MORE_DESIGN_STYLES.entries()) {
    DESIGN_SYSTEMS[index].backgrounds.push(...extra.backgrounds.map(([label, value]) => ({label, value})));
    DESIGN_SYSTEMS[index].parts.push(...extra.parts);
  }
  const KIT_CATEGORIES = [
    ['all', 'Allt'], ['bg', 'Bakgrunnar'], ['Rammi', 'Kassar og rammar'], ['Borði', 'Borðar'],
    ['Takki', 'Takkar'], ['Flipi', 'Flipar'], ['Staða', 'Stöður og merki']
  ];
  const kitCategories = ['all', 'all', 'all'];
  const kitCategoryFor = item => {
    const prefix = item.label.split(' · ')[0];
    return ({Rammar:'Rammi', Aðgerð:'Takki', Takkar:'Takki', Flipar:'Flipi', Merki:'Staða'})[prefix] || prefix;
  };
  let designSystemIndex = 2;

  function kitStylePreview(style) {
    return esc(Object.entries(style).map(([property, value]) => property + ':' + value).join(';'));
  }

  function ticketKitPreview(kit) {
    return '<div class="pe-ticket-example" aria-label="Dæmi um miðaspjald" style="background:' + kit.backgrounds[1].value + '">' +
      '<div class="pe-ticket-top" style="background:' + kit.tokens.background + '"><strong>Afhending</strong><span>Verkstæði</span></div>' +
      '<div class="pe-ticket-card"><div class="pe-ticket-stub"><strong>R-024</strong>' +
      '<span style="' + kitStylePreview(kit.parts[6].style) + '">Til afhendingar</span></div>' +
      '<div class="pe-ticket-main"><strong>Skoðun slökkvitækja</strong><small>Þrjú tæki · Dæmi</small>' +
      '<div class="pe-ticket-actions"><span style="' + kitStylePreview(kit.parts[3].style) + '">Sækja</span>' +
      '<span style="' + kitStylePreview(kit.parts[1].style) + '">Prenta</span></div></div></div></div>';
  }

  // The supplied library stays on this device. Its HTML is displayed in a
  // script-free sandbox, never inserted into the application document.
  let fullTicketLibrary = null;
  let ticketComponent = 0;
  let libraryNotice = '';
  let libraryBusy = false;
  let libraryRestoreChecked = false;

  function openLibraryDb() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('stilstjori-honnunarsafn', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('libraries');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function libraryStorage(file) {
    const db = await openLibraryDb();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction('libraries', file ? 'readwrite' : 'readonly');
        const store = tx.objectStore('libraries');
        const request = file ? store.put(file, 'midakerfi') : store.get('midakerfi');
        tx.oncomplete = () => resolve(request.result);
        tx.onabort = () => reject(tx.error);
        tx.onerror = () => reject(tx.error);
      });
    } finally { db.close(); }
  }

  async function readTicketLibrary(file) {
    if (file.size > 12 * 1024 * 1024) throw new Error('ZIP-skráin er of stór.');
    const data = await file.arrayBuffer();
    const bytes = new Uint8Array(data);
    const view = new DataView(data);
    const decoder = new TextDecoder();
    const signature = (offset, value) => offset >= 0 && offset + 4 <= bytes.length && view.getUint32(offset, true) === value;
    let end = bytes.length - 22;
    const minimum = Math.max(0, end - 65535);
    while (end >= minimum && !(signature(end, 0x06054b50) && end + 22 + view.getUint16(end + 20, true) === bytes.length)) end--;
    if (end < minimum) throw new Error('Skráin er ekki gild ZIP-skrá.');
    const count = view.getUint16(end + 10, true);
    let offset = view.getUint32(end + 16, true);
    if (count > 600 || view.getUint16(end + 4, true) || view.getUint16(end + 6, true)) throw new Error('ZIP-sniðið er óstutt.');
    const entries = new Map();
    for (let i = 0; i < count; i++) {
      if (offset + 46 > end || !signature(offset, 0x02014b50)) throw new Error('ZIP-skráin er skemmd.');
      const nameSize = view.getUint16(offset + 28, true);
      const next = offset + 46 + nameSize + view.getUint16(offset + 30, true) + view.getUint16(offset + 32, true);
      if (next > end) throw new Error('ZIP-skráin er skemmd.');
      const name = decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameSize));
      entries.set(name, {
        flags: view.getUint16(offset + 8, true), method: view.getUint16(offset + 10, true),
        compressed: view.getUint32(offset + 20, true), size: view.getUint32(offset + 24, true),
        start: view.getUint32(offset + 42, true)
      });
      offset = next;
    }

    async function textFile(name) {
      const entry = entries.get(name);
      if (!entry) return '';
      const {flags, method, compressed, size, start} = entry;
      if (flags & 1 || size > 1024 * 1024 || start + 30 > bytes.length || !signature(start, 0x04034b50)) throw new Error('Skrá í safninu er óstudd.');
      const begin = start + 30 + view.getUint16(start + 26, true) + view.getUint16(start + 28, true);
      if (begin + compressed > bytes.length || (method !== 0 && method !== 8)) throw new Error('Skrá í safninu er óstudd.');
      const input = bytes.subarray(begin, begin + compressed);
      const stream = new Blob([input]).stream();
      const reader = (method === 8 ? stream.pipeThrough(new DecompressionStream('deflate-raw')) : stream).getReader();
      const output = new Uint8Array(size);
      let position = 0;
      try {
        for (;;) {
          const {done, value} = await reader.read();
          if (done) break;
          if (position + value.length > size) throw new Error('Stærð skrár passar ekki við ZIP-yfirlit.');
          output.set(value, position);
          position += value.length;
        }
        if (position !== size) throw new Error('Skrá í safninu er skemmd.');
      } finally { await reader.cancel(); }
      return decoder.decode(output);
    }

    const manifestName = [...entries.keys()].find(name => /(^|\/)manifest\.json$/.test(name));
    if (!manifestName) throw new Error('Manifest-skrá fannst ekki.');
    const manifest = JSON.parse(await textFile(manifestName));
    if (manifest.namespace !== 'Midakerfi' || !Array.isArray(manifest.components)) throw new Error('Veldu ZIP-skrána „Miðakerfi — Brunastál“.');
    const prefix = manifestName.slice(0, -'manifest.json'.length);
    const cover = {name:'Cover', summary:'Forsíða hönnunarsafnsins'};
    const items = [cover, ...manifest.components].filter(item => typeof item?.name === 'string' && /^[A-Za-z0-9_-]+$/.test(item.name));
    const library = await Promise.all(items.map(async item => ({
      name: item.name === 'Cover' ? 'Forsíða' : item.name,
      summary: String(item.summary || ''),
      preview: await textFile(prefix + 'components/' + item.name + '/preview.html'),
      docs: await textFile(prefix + 'api/components/' + item.name + '.md') ||
        await textFile(prefix + 'components/' + item.name + '/README.md')
    })));
    library.push({name:'Hönnunargildi', summary:'Litir, letur, bil og aðrir tókenar úr pakkanum.', docs:await textFile(prefix + 'tokens.css')});
    return library;
  }

  async function loadFullTicketLibrary(file) {
    libraryBusy = true;
    try {
      const packageFile = file || await libraryStorage();
      if (!packageFile) return;
      fullTicketLibrary = await readTicketLibrary(packageFile);
      ticketComponent = 0;
      libraryNotice = '';
      if (file) {
        try { await libraryStorage(file); }
        catch (_) { libraryNotice = 'Safnið er opið. Vistun á tækinu tókst ekki.'; }
      }
    } catch (error) {
      libraryNotice = file ? error.message : 'Ekki tókst að endurheimta safnið af tækinu.';
    } finally {
      libraryBusy = false;
      if (panelGroup === 'versions' && designSystemIndex === 1) renderPanel();
    }
  }

  function fullTicketSection() {
    const selected = fullTicketLibrary?.[ticketComponent];
    const options = (fullTicketLibrary || []).map((item, i) =>
      '<option value="' + i + '"' + (i === ticketComponent ? ' selected' : '') + '>' + esc(item.name) + '</option>').join('');
    return '<div class="pe-library"><h5>Allt Miðakerfissafnið</h5>' +
      '<label>Opna ZIP-safn <input id="pe-ticket-zip" type="file" accept=".zip,application/zip"' + (libraryBusy ? ' disabled' : '') + '></label>' +
      '<p class="pe-sub" role="status">' + esc(libraryBusy ? 'Les safn…' : libraryNotice || (selected ? fullTicketLibrary.length + ' færslur í safni' : 'Veldu Miðakerfi — Brunastál.zip. Safnið geymist á þessu tæki.')) + '</p>' +
      (selected ? '<label>Íhlutur <select id="pe-ticket-component">' + options + '</select></label>' +
        (selected.summary ? '<p>' + esc(selected.summary) + '</p>' : '') +
        (selected.preview ? '<iframe id="pe-ticket-preview" title="' + esc(selected.name) + '" sandbox referrerpolicy="no-referrer"></iframe>' : '<p class="pe-sub">Lýsing úr pakkanum</p>') +
        (selected.docs ? '<details' + (selected.preview ? '' : ' open') + '><summary>Íhlutalýsing</summary><pre>' + esc(selected.docs) + '</pre></details>' : '') : '') +
      '</div>';
  }

  const PAGE_AREAS = [
    'Aðalborði', 'Hliðarstika', 'Síðutitill og aðgerðir', 'Virði ársþjónustu',
    'Búið', 'Eftir', 'Fjöldi', 'Síur og leit', 'Skoðunarmánuðir', 'Staðatafla'
  ];
  let selectedPageArea = 0;

  function pageThemeExample(kit, tone) {
    function area(number, className, content) {
      const label = String(number).padStart(2, '0') + ' · ' + PAGE_AREAS[number - 1];
      return '<div class="pe-page-area ' + className + '" data-page-area="' + number + '">' +
        '<button type="button" class="pe-page-number" data-select-page-area="' + number +
        '" aria-pressed="' + (selectedPageArea === number) + '" title="' + esc(label) + '" aria-label="' + esc(label) + '">' +
        String(number).padStart(2, '0') + '</button>' + content + '</div>';
    }
    const meters = [
      [4, 'revenue', 'Virði ársþjónustu', '31,3 m.kr', '24,3 m.kr búið'],
      [5, 'done', 'Búið 2026', '459', '70% af borðinu'],
      [6, 'due', 'Eftir 2026', '162', '91 komið á tíma'],
      [7, 'total', 'Fjöldi', '659', '612 með skráð tæki']
    ].map(([n, tone, name, value, detail]) => area(n, 'pe-page-meter ' + tone,
      '<small class="pe-page-meter-label">' + name + '</small><strong>' + value + '</strong>' +
      '<span class="pe-page-track"><i></i></span><small>' + detail + '</small>' +
      (n === 4 ? '<div class="pe-page-substats"><span>Meðalstaður <b>51.144 kr</b></span><span>Nóv <b>62 staðir</b></span><span>Áætlað / raun <b>399 · 213</b></span></div>' : '')
    )).join('');
    const months = ['Jan','Feb','Mar','Apr','Maí','Jún','Júl','Ágú','Sep','Okt','Nóv','Des'];
    const volumes = [31,71,57,45,31,56,42,45,68,60,62,50];
    return '<section class="pe-page-example ' + tone + '" aria-label="' + esc(kit.name) + '">' +
      '<h4>' + esc(kit.name) + '</h4><div class="pe-page-shell">' +
      area(2,'pe-page-nav','<strong>Slökkvitæki</strong><span>Þjónustuborð</span><span>Sala</span><span>Verkstæði</span><b>Fyrirtæki í þjónustu</b><span>Allir viðskiptavinir</span>') +
      '<div class="pe-page-main">' +
      area(1,'pe-page-banner','<div class="pe-page-brand"><img src="/img/theme/brunaholf-mark.png" alt="Brunahólf"><small>Slökkvitæki ehf.</small></div><div class="pe-page-clock"><small>Kassakerfi</small><b>15:08</b></div>') +
      area(3,'pe-page-title','<div><small>Ársskoðun</small><strong>Fyrirtæki í þjónustu</strong></div><span class="pe-page-cta">＋ Nýtt fyrirtæki</span>') +
      '<div class="pe-page-meters">' + meters + '</div>' +
      area(8,'pe-page-filters','<b>Allt</b><span>Búið 2026</span><span>Eftir 2026</span><span>Í vinnslu</span><span class="pe-page-search">Leita að fyrirtæki…</span>') +
      area(9,'pe-page-months','<strong>Skoðunarmánuður · 2026</strong><div class="pe-month-bars">' +
        months.map((month, n) => '<div title="' + volumes[n] + '"><i style="height:' + Math.round(volumes[n] * .45) + 'px"></i><small>' + month + '</small></div>').join('') + '</div>') +
      area(10,'pe-page-table','<strong>Staðirnir</strong><table><thead><tr><th>Fyrirtæki</th><th>Tæki</th><th>Staða</th></tr></thead><tbody>' +
        '<tr><td>Dæmishús</td><td>59</td><td><span>Skoðað</span></td></tr><tr><td>Sýniverkstæði</td><td>37</td><td>Á dagskrá</td></tr><tr><td>Prufufélag</td><td>24</td><td><span>Skoðað</span></td></tr></tbody></table>') +
      '</div></div></section>';
  }

  function pageThemeComparison() {
    return '<p class="pe-sub" id="pe-page-area-caption" aria-live="polite">' +
      (selectedPageArea ? esc('Svæði ' + selectedPageArea + ' · ' + PAGE_AREAS[selectedPageArea - 1]) : 'Veldu númer til að auðkenna sama svæði í báðum útlitum.') +
      '</p><div class="pe-page-pair">' + pageThemeExample(DESIGN_SYSTEMS[2], 'premium') +
      pageThemeExample(DESIGN_SYSTEMS[1], 'ticket') + '</div>';
  }

  let kitView = 'page';


  function kitComparison() {
    const colors = [
      ['#ffffff','#e9f0fa','#101e43','#d8dee9','#ff6702','#166534','#ddfada'],
      ['#ffffff','#e2e6ec','#11141c','#9ba1ad','#2563eb','#0b5a2e','#dff0e4'],
      ['#111923','#19232e','#f5f8fc','#465261','#ffad31','#c4f9d9','#174630']
    ];
    const rows = [
      ['Kassi 01', 'Upplýsingar', '<div class="pk-card"><strong>Staður og samband</strong><div class="pk-data"><span>Heimilisfang</span><b>Dæmigata 12</b><span>Tengiliður</span><b>Verkstæði</b></div></div>'],
      ['Kassi 02', 'Mælispjald', '<div class="pk-card"><small>Til afhendingar</small><strong class="pk-number">12</strong><div class="pk-track" role="img" aria-label="Þrír fjórðu"><i></i></div></div>'],
      ['Kassi 03', 'Verkspjald og staða', '<div class="pk-card pk-work"><small>R-024 · Verkstæði</small><strong>Skoðun slökkvitækja</strong><span class="pk-badge">Tilbúið</span></div>'],
      ['Kassi 04', 'Dagskrá', '<div class="pk-card"><div class="pk-card-head">Dagskrá</div><div class="pk-days"><span>MÁN 23<small>09:00 · Skoðun</small></span><span>ÞRI 24</span></div></div>'],
      ['Banner 01', 'Aðalborði', '<div class="pk-banner"><small>Þjónusta</small><strong>Yfirlit fyrirtækis</strong></div>'],
      ['Stýringar 01', 'Takkar og flipar', '<div class="pk-controls"><span class="pk-action">Skrá verk</span><span class="pk-tab">Yfirlit</span><span class="pk-tab">Saga</span></div>'],
      ['Kassi 05', 'Verðsamantekt', '<div class="pk-card"><small>Samtals</small><strong class="pk-number">24.900 kr</strong><small>20.081 kr án VSK</small></div>']
    ];
    const heading = DESIGN_SYSTEMS.map(kit => '<th scope="col">' + esc(kit.name) + '</th>').join('');
    const body = rows.map(([number, role, example]) => {
      const cells = DESIGN_SYSTEMS.map((kit,i) => {
        const [paper, surface, ink, border, accent, statusInk, statusBg] = colors[i];
        const style = kitStylePreview({'--pk-paper':paper,'--pk-surface':surface,'--pk-ink':ink,'--pk-border':border,
          '--pk-accent':accent,'--pk-status':statusInk,'--pk-status-bg':statusBg,'--pk-header':kit.tokens.background,
          '--pk-action':kit.parts[i === 1 ? 3 : 1].style.background});
        return '<td class="pk-system-' + i + '" style="' + style + '" aria-label="' + esc(number + ' · ' + kit.name) + '">' +
          '<span class="pk-item-number">' + esc(number) + '</span>' + example + '</td>';
      }).join('');
      return '<tr class="pk-row-title"><th colspan="3" scope="rowgroup">' + esc(role) + '</th></tr><tr>' + cells + '</tr>';
    }).map(group => '<tbody>' + group + '</tbody>').join('');
    return '<div class="pe-kit-compare" role="region" aria-label="Hönnunarkerfi hlið við hlið" tabindex="0">' +
      '<table><thead><tr>' + heading + '</tr></thead>' + body + '</table></div>';
  }

  function designSystemSection() {
    const switcher = '<div class="pe-kit-switch" aria-label="Sýn hönnunarkerfa">' +
      [['page','Heil síða'],['compare','Stakir kassar'],['library','Stílasöfn']].map(([id,label]) =>
        '<button type="button" class="pe-btn" data-kit-view="' + id + '" aria-pressed="' + (kitView === id) + '">' + label + '</button>'
      ).join('') + '</div>';
    if (kitView !== 'library') return '<section class="pe-kit" aria-label="Hönnunarkerfi">' + switcher +
      (kitView === 'page' ? pageThemeComparison() : kitComparison()) + '</section>';
    const kit = DESIGN_SYSTEMS[designSystemIndex];
    const options = DESIGN_SYSTEMS.map((system, i) =>
      '<option value="' + i + '"' + (i === designSystemIndex ? ' selected' : '') + '>' + esc(system.name) + '</option>'
    ).join('');
    const picker = '<label class="pe-kit-select">Hönnunarkerfi <select id="pe-design-system">' + options + '</select></label>';
    const category = kitCategories[designSystemIndex];
    const filters = '<nav class="pe-kit-switch" aria-label="Flokkar stíla">' + KIT_CATEGORIES.map(([id,label]) =>
      '<button type="button" class="pe-btn" data-kit-category="' + id + '" aria-pressed="' + (category === id) + '">' + label + '</button>'
    ).join('') + '</nav>';
    const backgrounds = kit.backgrounds.map((item, i) =>
      '<button type="button" class="pe-btn pe-kit-item" data-pe-kit-bg="' + i + '">' +
        (item.asset ? '<img src="' + item.asset + '" alt="" loading="lazy">' :
          '<span class="pe-kit-tab" aria-hidden="true" style="' + kitStylePreview({background:item.sample || item.value}) + '"></span>') +
        '<span>' + esc(item.label) + '</span></button>'
    ).join('');
    const parts = kit.parts.map((item, i) =>
      category !== 'all' && kitCategoryFor(item) !== category ? '' : '<button type="button" class="pe-btn pe-kit-item" data-pe-kit-part="' + i + '">' +
        (item.asset ? '<img src="' + item.asset + '" alt="" loading="lazy">' :
          '<span class="pe-kit-tab" aria-hidden="true" style="' + kitStylePreview(item.style) + '">' + esc(item.label.split(' · ').pop()) + '</span>') +
        '<span>' + esc(item.label) + '</span></button>'
    ).join('');
    return '<section class="pe-kit" aria-label="Hönnunarkerfi">' + switcher + picker +
      '<div class="pe-kit-heading" style="background:' + kit.tokens.background + ';color:' + kit.tokens.text + '">' +
        '<h4>' + esc(kit.name) + '</h4>' +
        (kit.banner ? '<img src="' + kit.banner + '" alt="Dökkur Brunastálsborði með blárri lýsingu" loading="lazy">' : '') +
      '</div>' +
      (designSystemIndex === 1 ? fullTicketSection() + (fullTicketLibrary ? '' : ticketKitPreview(kit)) : '') +
      '<h5>Veldu stíl</h5>' + filters +
      (category === 'all' || category === 'bg' ? '<h5>Bakgrunnar</h5>' +
        backgroundActions() + '<div class="pe-kit-grid">' + backgrounds + '</div>' : '') +
      (category !== 'bg' ? '<p class="pe-sub">Veldu stíl og smelltu á hlut á síðunni.</p><div class="pe-kit-grid">' + parts + '</div>' : '') +
    '</section>';
  }

  function bannerGallery(readOnly) {
    const api = window.BordiUtlit;
    if (!api || !document.getElementById('bstal-banner')) return '';
    const active = api.active();
    const items = api.options().map(({id, label, sample}) => {
      const branding = id === 'premium-hreinn'
        ? '<span class="pe-banner-word">Brunahólf <small>Slökkvitæki ehf.</small></span>'
        : '<img src="/img/theme/brunaholf-mark.png" alt="" loading="lazy">';
      return '<button type="button" class="pe-btn pe-banner-card" data-banner-choice="' + id +
        '" aria-pressed="' + (id === active) + '"' + (readOnly ? ' disabled' : '') + '>' +
        '<span class="pe-banner-sample ' + id + '" aria-hidden="true"' +
        (sample ? ' style="' + kitStylePreview({background:sample}) + '"' : '') + '>' + branding +
        '<span class="pe-banner-time">15:08</span></span><span>' + esc(label) + '</span></button>';
    }).join('');
    return '<section class="pe-banner-gallery" aria-label="Borðaútlit">' +
      '<h4>Borðaútlit</h4><p class="pe-sub">' +
      (readOnly ? 'Borðaval er sameiginlegt og er aðgengilegt utan vinnudraga.' : 'Valið gildir á öllum vélum.') +
      '</p><div class="pe-banner-grid">' + items + '</div></section>';
  }

  function backgroundActions() {
    const id = scope === 'all' ? 'all' : activeViewEl()?.id;
    const background = id === 'all' ? state.bg.all : state.bg.pages[id] || state.bg.all;
    const color = /^css:#[0-9a-f]{6}$/i.test(background || '') ? background.slice(4) : '#182638';
    return '<div class="pe-grp">' +
      '<button type="button" class="pe-btn pri" id="pe-bg">Bæta við bakgrunnsmynd</button>' +
      '<button type="button" class="pe-btn" id="pe-bgg-clear">Hreinsa bakgrunn</button>' +
      '<label>Bakgrunnslitur <input type="color" id="pe-bg-color" value="' + color + '"></label></div>';
  }

  function kitShortcut(category, label) {
    return '<button type="button" class="pe-btn" data-pe-kit-jump="' + category + '">' + label + '</button>';
  }

  const PANEL_GROUPS = [
    ['header', 'Haus og banner'], ['backgrounds', 'Bakgrunnar'],
    ['layout', 'Skipulag'], ['styles', 'Stílar'], ['versions', 'Þemapakkar'],
    ['settings', 'Stillingar']
  ];
  let panelGroup = 'backgrounds';
  let panelFull = false;
  // Útlitsvinnustofan (frysta síðu → draga til → breytingalisti). Fyrri tengillinn opnar
  // síðuna sem er opin NÚNA (?slod= les vinnustofa.js); slóðin er endurreiknuð við smell.
  function uvSlod() {
    return '/utlitsvinnustofa.html?slod=' + encodeURIComponent(location.pathname + location.search + location.hash);
  }
  function uvTenglar() {
    return '<span class="pe-uv">' +
      '<a class="pe-btn pe-uv-her" href="' + esc(uvSlod()) + '" target="_blank" rel="noopener" title="Opna þessa síðu í Útlitsvinnustofunni: frysta, draga til og afrita breytingalista">Vinnustofa ↗</a>' +
      '<a class="pe-btn" href="https://brunaholf.netlify.app/utlitsvinnustofa.html" target="_blank" rel="noopener" title="Sama Útlitsvinnustofa á Brunahólfs-vefnum">Brunahólf ↗</a>' +
      '</span>';
  }
  let pendingKitPart = null;

  function renderPanel() {
    const p = document.getElementById(PANEL_ID); if (!p) return;
    resolveTarget();
    extraTargets = extraTargets.filter(el => el && el.isConnected && el !== target);
    const targetLbl = target ? relSelector(target, matchMode === 'many') + (extraTargets.length ? '  (+' + extraTargets.length + ' valdir)' : '') : '';
    const scopeSeg = '<div class="pe-seg" title="Vista breytingu á þessari síðu eingöngu, eða öllum síðum"><button data-scope="page"' + (scope === 'page' ? ' class="on"' : '') + '>Þessi síða</button>' +
      '<button data-scope="all"' + (scope === 'all' ? ' class="on"' : '') + '>Allar síður</button></div>';
    const matchSeg = '<div class="pe-seg" title="Bara þennan staka hlut, eða ALLA hluti sem líta eins út (t.d. allar raðir í töflu í einu)"><button data-match="one"' + (matchMode === 'one' ? ' class="on"' : '') + '>🎯 Bara þennan</button>' +
      '<button data-match="many"' + (matchMode === 'many' ? ' class="on"' : '') + '>📑 Alla eins</button></div>';
    const previousGroup = p.dataset.group;
    const scroll = previousGroup === panelGroup ? p.querySelector('.pe-content')?.scrollTop || 0 : 0;
    const groupButtons = PANEL_GROUPS.map(([id, label]) =>
      '<button type="button" class="pe-btn" data-pe-group="' + id +
      '" aria-pressed="' + (panelGroup === id) + '">' + label + '</button>'
    ).join('');
    // Other editor patches append their tools to .pe-toolbar.
    const head = '<div class="pe-hd">' +
      '<div class="pe-titlerow">' +
        '<div style="flex:1" class="pe-titill"><h3 class="pe-h">Stílstjóri</h3>' + uvTenglar() + '</div>' +
        '<button type="button" class="pe-btn" id="pe-full" aria-pressed="' + panelFull + '">' + (panelFull ? 'Minnka' : 'Heildarskjár') + '</button>' +
        '<button class="pe-btn" id="pe-dock" title="Færa stjórnborðið milli hliðar og botns">' + (dock === 'side' ? '⇓ Botn' : '⇥ Hlið') + '</button>' +
        '<button class="pe-btn" id="pe-close">✕ Loka</button>' +
      '</div>' +
      uvTenglar() +
      scopeSeg +
      '<nav class="pe-groups" aria-label="Flokkar Stílstjóra">' + groupButtons + '</nav>' +
      '</div>';
    const styleTools = '<div class="pe-pickrow">' +
        '<button class="pe-btn big ' + (picking ? 'on' : 'pri') + '" id="pe-pick">' + (picking ? '🎯 Hætta að velja' : '🎯 Velja hlut') + '</button>' +
        '<button class="pe-btn big' + (multiPick ? ' on' : '') + '" id="pe-multi" title="Smelltu á nokkra hluti — sömu breytingar fara á þá alla">☑ Velja marga</button>' +
        '<button type="button" class="pe-btn" id="pe-workspace">Velja vinnusvæði</button>' +
      '</div>' +
      zoneMapSection() +
      (target ? '<div class="pe-targetrow"><span class="pe-target" title="' + esc(targetLbl) + '"><b>' + esc(friendlyName(target)) + '</b> · ' + esc(targetLbl) + '</span>' +
        '<button class="pe-btn" id="pe-parent" title="Velja hlutinn UTAN um þennan (stækka valið)">⬆ Foreldri</button>' +
        (target.closest && target.closest('table') && target.tagName !== 'TABLE' ? '<button class="pe-btn" id="pe-pick-table" title="Velja töfluna í heild">📊 Taflan</button>' : '') +
        '<button class="pe-btn" id="pe-unpick">hreinsa val</button></div>' : '') +
      (target ? '<div class="pe-grp">' + '<span class="pe-grplbl">Nákvæmni</span>' + matchSeg + '</div>' : '');
    const layoutTools = '<div class="pe-grp pe-toolbar">' +
        '<span class="pe-grplbl">Sýn</span>' +
        viewModeSegHtml() +
      '</div>';

    const zoom =
      '<span class="pe-zoom">' +
        '<button class="pe-btn" data-zoom="-10" title="Minnka um 10%">−</button>' +
        '<span class="pe-zoomv">' + curZoom() + '%</span>' +
        '<button class="pe-btn" data-zoom="10" title="Stækka um 10%">+</button>' +
        (curZoom() !== 100 ? '<button class="pe-btn" data-zoom="0" title="Aftur í 100%">↺</button>' : '') +
      '</span>';
    const draftMode = !!workingLook;
    const editingDraft = previewingLook();
    const draftControls = draftMode
      ? '<div class="pe-grp pe-draft"><strong>Útlit nr. 2</strong>' +
        '<button class="pe-btn" id="pe-draft-show" aria-pressed="' + editingDraft + '">Vinnudrög</button>' +
        '<button class="pe-btn" id="pe-draft-live" aria-pressed="' + !editingDraft + '">Núverandi</button>' +
        '<button class="pe-btn pri" id="pe-draft-publish">Yfirfara og birta…</button>' +
        '<button class="pe-btn" id="pe-draft-discard">Fleygja drögum</button></div>'
      : '<div class="pe-grp pe-draft"><button class="pe-btn pri" id="pe-draft-new">Búa til vinnudrög</button></div>';
    const actions = draftMode ? (editingDraft ? '<div class="pe-grp pe-actions">' +
      '<button type="button" class="pe-btn" id="pe-undo">Afturkalla í drögum</button></div>' : '') :
      '<div class="pe-grp pe-actions">' +
      '<button type="button" class="pe-btn pri" id="pe-savepage" title="Vista núverandi útlit sem nafngreindan þemapakka">Vista útlit</button>' +
      '<button type="button" class="pe-btn" id="pe-undo"' + (undoStack.length ? '' : ' disabled') + '>Afturkalla</button>' +
      '<details class="pe-more"><summary>Fleira</summary><div>' +
        (IN_DEVFRAME ? '' : '<button type="button" class="pe-btn" id="pe-save-as-app">Vista sem app í Öpp</button>') +
        '<button type="button" class="pe-btn" id="pe-reset">Endurstilla…</button>' +
      '</div></details></div>';
    let body;
    if (!target) {
      body = '<p class="pe-sub">Veldu hlut á síðunni eða svæði hér fyrir ofan til að stilla liti, letur og ramma.</p>';
    } else {
      body = '<div class="pe-grid">' +
        '<details class="pe-sec"><summary><h4>Stærð &amp; bil</h4></summary>' +
          sliderRow('Letur', 'font-size', 8, 54, 1) +
          sliderRow('Línuhæð', 'line-height', 90, 240, 5, '%') +
          sliderRow('Leturþyngd', 'font-weight', 100, 900, 100, '') +
          sliderRow('Padding lóðrétt', 'padding-top', 0, 60, 1) +
          sliderRow('Padding lárétt', 'padding-left', 0, 60, 1) +
          sliderRow('Stafabil', 'letter-spacing', -2, 8, 0.5) +
        '</details>' +
        '<details class="pe-sec"><summary><h4>Box &amp; gluggi</h4></summary>' +
          // Grunn-hámörkin miðast við raunveruleg borð, ekki við smáhluti:
          // breið tafla þarf meira en 1280px og há síða meira en 600px. Sleðinn
          // fer sjálfkrafa hærra en þetta ef gildið er þegar hærra (sjá sliderRow).
          sliderRow('Breidd', 'width', 40, 3840, 5) +
          sliderRow('Hæð (0=sjálfv.)', 'height', 0, 2400, 2) +
          sliderRow('Lágmarkshæð', 'min-height', 0, 2400, 5) +
          sliderRow('Border þykkt', 'border-width', 0, 10, 1) +
          sliderRow('Border radíus', 'border-radius', 0, 44, 1) +
          sliderRow('Bil (gap)', 'gap', 0, 40, 1) +
        '</details>' +
        '<details class="pe-sec" open><summary><h4>Litir</h4></summary>' +
          colorRow('Texti', 'color') +
          '<div class="pe-row pe-textfx"><label>Áferð texta</label>' + TEXT_FX.map((f, i) => '<button class="pe-chip" data-textfx="' + i + '" title="' + esc(f[0]) + ' sem textalitur (málmur)" style="' + textFxPreview(i) + '">' + esc(f[0]) + '</button>').join('') + '<button class="pe-btn" data-textfx="x" title="Hreinsa áferð">✕</button></div>' +
          colorRow('Bakgrunnur', 'background-color') +
          colorRow('Border', 'border-color') +
          '<div class="pe-row"><label>Halli (gradient)</label>' +
            '<input type="color" data-grad="c1" value="' + (gradPart(0) || '#111827') + '">' +
            '<input type="color" data-grad="c2" value="' + (gradPart(1) || '#3b82f6') + '">' +
            '<input type="range" data-grad="ang" min="0" max="360" step="5" value="' + (gradAngle() || 145) + '">' +
            '<button class="pe-btn" data-clear="background">✕</button></div>' +
        '</details>' +
        '<details class="pe-sec"><summary><h4>Leturgerð</h4></summary>' +
          '<div class="pe-row"><label>Font</label><select data-font>' + FONTS.map(f => '<option value="' + esc(f) + '"' + ((getDecl('font-family') || '') === f ? ' selected' : '') + '>' + esc(f) + '</option>').join('') + '</select></div>' +
          '<div class="pe-sub" style="margin-top:6px">Border sést aðeins þegar þykkt &gt; 0.</div>' +
        '</details>' +
      '</div>';
    }
    const bannerControl = document.getElementById('_bd-skipta');
    const hasHeader = !!zoneEl(ALLZONES.find(zone => zone.id === 'haus'));
    const backgrounds = backgroundActions() + kitShortcut('bg', 'Bakgrunnar úr hönnunarkerfum') + bgGallerySection();
    const groups = {
      header: bannerGallery(false) +
        (bannerControl && !window.BordiUtlit ? '<p class="pe-sub">Borðavalið gildir á öllum vélum.</p><button class="pe-btn" id="pe-banner-style">Skipta um borða</button>' : '') +
        (hasHeader ? ' <button class="pe-btn" id="pe-header-style">Stilla haus</button>' : '') +
        (!bannerControl && !hasHeader ? '<p class="pe-sub">Engar hausstillingar fyrir þessa sýn.</p>' : ''),
      backgrounds,
      layout: layoutTools + '<div class="pe-grp"><span class="pe-grplbl">Stækkun</span>' + zoom + '</div>' + tableHelpSection() + linkasafnSection(),
      styles: kitShortcut('all', 'Stílar úr hönnunarkerfum') + styleTools + cardSection() + body + presetsSection(),
      versions: designSystemSection() + (draftMode ? '<p class="pe-sub">Veldu bakgrunn eða stíl úr safni til að prófa hann í drögunum.</p>' : versionsSection()),
      settings: '<div class="pe-settings-links">' +
        '<div><h4>Hliðarstika</h4><p class="pe-sub">Röð, sýnileiki og skil milli valmyndarliða.</p>' +
          '<button type="button" class="pe-btn" id="pe-sidebar-settings">Aðlaga hliðarstiku</button></div>' +
        '<div><h4>Bakendi</h4><p class="pe-sub">Yfirlit yfir gögn og gagnalíkan.</p>' +
          '<a class="pe-btn" id="pe-backend-settings" href="#bakendi">Opna Bakenda</a></div>' +
        '<div><h4>Aðgangar</h4><p class="pe-sub">Notendur og heimildir í Stjórnstöð.</p>' +
          '<a class="pe-btn" href="https://brunaholf.netlify.app/adgangar.html" target="_blank" rel="noopener">Opna Aðganga ↗</a></div>' +
        '<div><h4>Útlitsvinnustofa</h4><p class="pe-sub">Frystu síðu, dragðu til og afritaðu breytingalista.</p>' + uvTenglar() + '</div>' +
      '</div>'
    };
    p.dataset.group = panelGroup;
    p.classList.toggle('pe-full', panelFull);
    if (draftMode) {
      groups.header = bannerGallery(true) + (hasHeader ? '<button class="pe-btn" id="pe-header-style">Stilla haus</button>' : '');
      groups.layout = '<div class="pe-grp"><span class="pe-grplbl">Stækkun</span>' + zoom + '</div>';
      groups.styles = kitShortcut('all', 'Stílar úr hönnunarkerfum') + styleTools + body + presetsSection();
      groups.settings = '<p class="pe-sub">Birtu eða fleygðu drögunum til að opna aðrar stillingar.</p>';
    }
    const content = draftMode && !editingDraft
      ? '<p class="pe-sub">Núverandi útlit er sýnt. Veldu Vinnudrög til að halda áfram að breyta.</p>'
      : groups[panelGroup];
    p.innerHTML = head + draftControls + '<div class="pe-content">' + content + '</div>' + actions;
    if (workingLook?.publishing) {
      p.querySelectorAll('button,select,input').forEach(control => { control.disabled = true; });
    }
    p.querySelector('.pe-content').scrollTop = scroll;
    wirePanel();
    wireCard();
  }
  // ── „Útgáfur" (2026-08-26, ósk Agnars: „save as … nokkrar útgáfur af layout
  // og litum") — nafngreind heildar-snapshot af öllu útlitinu: allar
  // Stílstjóra-reglur + bakgrunnar + töflustillingar (319: breiddir/jöfnun/
  // raðhæð). Vistast í AppSettings með state → fylgja milli tækja.
  function tableLookGet() {
    try { return window.TableLook && TableLook.get ? TableLook.get() : {}; } catch (_) { return {}; }
  }
  function tableLookSet(v) {
    try { if (window.TableLook && TableLook.set) TableLook.set(v || {}); } catch (_) {}
  }
  function saveVersionAs() {
    let name = prompt('Nafn útgáfu (t.d. „Þétt vinnusýn"):', '');
    if (!name) return; name = String(name).trim().slice(0, 40); if (!name) return;
    snapshot();
    const snap = {
      name, savedAt: new Date().toISOString().slice(0, 16),
      rules: JSON.parse(JSON.stringify(state.rules || [])),
      bg: JSON.parse(JSON.stringify(state.bg || { all: null, pages: {} })),
      tables: tableLookGet(),
      zones: JSON.parse(JSON.stringify(state.zones || {})),
      zoom: JSON.parse(JSON.stringify(state.zoom || {})),
    };
    const i = state.versions.findIndex(v => v.name === name);
    if (i >= 0) state.versions[i] = snap; else state.versions.push(snap);
    persist(); renderPanel(); toast('💾 Útgáfa „' + name + '" vistuð');
  }
  function activateVersion(i) {
    const v = state.versions && state.versions[i]; if (!v) return;
    snapshot();
    state.rules = JSON.parse(JSON.stringify(v.rules || []));
    state.bg = JSON.parse(JSON.stringify(v.bg || { all: null, pages: {} }));
    tableLookSet(v.tables || {});
    if (v.zones) state.zones = JSON.parse(JSON.stringify(v.zones));
    if (v.zoom) state.zoom = JSON.parse(JSON.stringify(v.zoom));
    persist(); renderPanel(); toast('✓ Útgáfa „' + v.name + '" virk');
  }
  function deleteVersion(i) {
    const v = state.versions && state.versions[i]; if (!v) return;
    if (!confirm('Eyða útgáfunni „' + v.name + '"?')) return;
    snapshot(); state.versions.splice(i, 1); persist(); renderPanel();
  }
  // ── Bakgrunna-gallerí (2026-08-26, ósk Agnars — F/BG safnið hans úr Claude,
  // endurgert sem HREINT CSS: gradients+mynstur, engar myndir, hlaðast strax).
  const BG_GALLERY = [
    ['F1 Miðnæturolía', 'linear-gradient(180deg,#0a1428,#0d1b3a 60%,#0a1224)'],
    ['F2 Kolasvart + glóð', 'radial-gradient(620px 320px at 78% 10%,rgba(255,171,64,.16),transparent 62%) #0b0b0d'],
    ['F3 Grænflöskugler', 'linear-gradient(180deg,#0d2d20,#0a1f16)'],
    ['F4 Aurora', 'radial-gradient(800px 420px at 18% 18%,rgba(74,118,255,.26),transparent 60%),radial-gradient(720px 400px at 82% 32%,rgba(146,92,255,.2),transparent 62%) #101425'],
    ['F5 Ritstjórnarhvítt', 'repeating-linear-gradient(0deg,transparent 0 31px,rgba(30,25,15,.05) 31px 32px),repeating-linear-gradient(90deg,transparent 0 31px,rgba(30,25,15,.05) 31px 32px) #faf8f2'],
    ['F6 Grafít + teikninet', 'repeating-linear-gradient(0deg,transparent 0 47px,rgba(255,255,255,.055) 47px 48px),repeating-linear-gradient(90deg,transparent 0 47px,rgba(255,255,255,.055) 47px 48px) #14161c'],
    ['F7 Sandsteinn', 'radial-gradient(700px 260px at 50% 0,rgba(214,120,80,.14),transparent 65%),linear-gradient(180deg,#f3e7d8,#e8d9c4)'],
    ['F8 Fjólublátt flauel', 'linear-gradient(180deg,#241a4d,#1b1338)'],
    ['F9 Hafnarþoka', 'linear-gradient(180deg,#39434f,#6b7686)'],
    ['F10 Brúnt bókband', 'radial-gradient(130% 95% at 50% 6%,#3a2a1c,#221610 70%,#150d09)'],
    ['F11 Pergament + gullrönd', 'linear-gradient(90deg,rgba(197,160,89,.6) 0 3px,transparent 3px calc(100% - 3px),rgba(197,160,89,.6) calc(100% - 3px)),#f4ecd9'],
    ['F12 Svart gler', 'linear-gradient(105deg,#0a0a0c 38%,#22242a 50%,#0a0a0c 62%)'],
    ['BG1 Grafít → silfur', 'linear-gradient(180deg,#2b2f36,#9aa1ab)'],
    ['BG2 Burstað stál', 'repeating-linear-gradient(90deg,rgba(255,255,255,.05) 0 1px,transparent 1px 3px),linear-gradient(180deg,#565d68,#454c56)'],
    ['BG3 Kolefnistrefjar', 'repeating-linear-gradient(45deg,#17191d 0 8px,#22252b 8px 16px)'],
    ['BG4 Filmukorn', 'radial-gradient(rgba(255,255,255,.05) 1px,transparent 1.4px) 0 0/3px 3px repeat #1a1c21'],
    ['BG5 Kastljós grátt', 'radial-gradient(92% 72% at 50% 28%,#9aa2ad,#565e69 82%)'],
    ['BG6 Gatað málm', 'radial-gradient(rgba(10,12,15,.8) 1.6px,transparent 2px) 0 0/14px 14px repeat #596069'],
    ['BG7 Espresso → gullglóð', 'radial-gradient(600px 280px at 50% 100%,rgba(210,160,70,.22),transparent 60%),linear-gradient(180deg,#201510,#3d2c17)'],
    ['BG8 Leður djúpbrúnt', 'radial-gradient(rgba(0,0,0,.25) 1px,transparent 1.3px) 0 0/5px 5px repeat,linear-gradient(180deg,#2e2015,#241811)'],
    ['BG9 Mokka → latte', 'linear-gradient(180deg,#4e3d2b,#cbb392)'],
    ['BG10 Pergament + vignetta', 'radial-gradient(120% 100% at 50% 40%,transparent 55%,rgba(150,110,40,.16)),#f1e9d6'],
    ['BG11 Lín krem', 'repeating-linear-gradient(0deg,transparent 0 7px,rgba(90,70,40,.07) 7px 8px),repeating-linear-gradient(90deg,transparent 0 7px,rgba(90,70,40,.07) 7px 8px) #f4eeda'],
    ['BG12 Steypa ljósgrá', 'radial-gradient(500px 300px at 30% 20%,rgba(255,255,255,.5),transparent 60%),linear-gradient(180deg,#d8d7d3,#c9c8c4)'],
  ];
  function applyGalleryBg(i) {
    const g = BG_GALLERY[i]; if (!g) return;
    setGalleryBackground(g[0], g[1]);
  }
  function backgroundTarget() {
    const id = scope === 'all' ? 'all' : activeViewEl()?.id;
    if (!id) toast('Opnaðu síðuna sem á að fá bakgrunninn.');
    return id;
  }
  function setBackground(id, value) {
    snapshot();
    if (id === 'all') state.bg.all = value;
    else if (value === null) delete state.bg.pages[id];
    else state.bg.pages[id] = value;
    persist();
    renderPanel();
  }
  function setGalleryBackground(label, background) {
    const id = backgroundTarget();
    if (!id) return;
    setBackground(id, 'css:' + background);
    toast('🖼 ' + label + (id === 'all' ? ' — allar síður' : ' — þessi síða'));
  }
  function clearGalleryBg() {
    const id = backgroundTarget();
    if (!id) return;
    setBackground(id, null);
    toast('Bakgrunnur hreinsaður');
  }
  function bgGallerySection() {
    const swatch = (g, i, big) =>
      '<button class="pe-chip" data-bgg="' + i + '" title="' + esc(g[0]) + '" style="flex-direction:column;gap:4px;padding:5px;min-width:0">' +
        '<span style="display:block;width:' + (big ? 78 : 46) + 'px;height:' + (big ? 44 : 40) + 'px;border-radius:7px;border:1px solid rgba(0,0,0,.18);background:' + esc(g[1]) + '"></span>' +
        (big ? '<span style="font-size:9.5px;line-height:1.1;max-width:80px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(g[0]) + '</span>' : '') +
      '</button>';
    const rest = BG_GALLERY.length - BG_PEEK;
    const body = showAllBg
      ? '<div class="pe-presets">' + BG_GALLERY.map((g, i) => swatch(g, i, true)).join('') + '</div>' +
        '<button class="pe-btn" id="pe-bg-less" style="margin-top:8px">− Sýna færri</button>'
      : '<div class="pe-presets">' + BG_GALLERY.slice(0, BG_PEEK).map((g, i) => swatch(g, i, false)).join('') +
          (rest > 0 ? '<button class="pe-chip" id="pe-bg-more" style="min-width:46px;height:52px;border-style:dashed;color:#64748b">+' + rest + '</button>' : '') +
        '</div>';
    return '<details class="pe-sec" style="margin-top:10px" open><summary style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">' +
      '<h4 style="margin:0;display:inline">Bakgrunnar</h4>' +
      '<span class="pe-card-sub" style="margin-left:auto">' + BG_GALLERY.length + ' í safni</span></summary>' +
      '<div class="pe-sub" style="margin-bottom:6px">Smellur setur á ' + (scope === 'all' ? 'ALLAR síður' : 'þessa síðu') + ' (skv. gildissviðs-valinu efst).</div>' +
      body +
    '</details>';
  }
  function versionsSection() {
    const rows = (state.versions || []).map((v, i) =>
      '<div class="pe-row" style="margin:4px 0">' +
        '<span style="flex:1;min-width:0;font-size:12.5px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="' + esc(v.savedAt || '') + '">' + esc(v.name) + '</span>' +
        '<button class="pe-btn" data-ver-go="' + i + '">Virkja</button>' +
        '<button class="pe-btn" data-ver-del="' + i + '" title="Eyða" style="padding:7px 9px">🗑</button>' +
      '</div>').join('');
    return '<details class="pe-sec" style="margin-top:10px"' + ((state.versions || []).length ? ' open' : '') + '><summary><h4>Vistaðir þemapakkar</h4></summary>' +
      '<button class="pe-btn pri" id="pe-ver-save">Vista sem þemapakka…</button>' +
      '<div style="margin-top:6px">' + (rows || '<div class="pe-sub">Engin útgáfa vistuð enn.</div>') + '</div>' +
      '<div class="pe-sub" style="margin-top:6px">Útgáfa geymir allar Stílstjóra-breytingar, bakgrunna og töflustillingar (breiddir/jöfnun/raðhæð).</div>' +
    '</details>';
  }
  // ── 🔗 Linkasafn (2026-08-26, ósk Agnars: Keldan-leitarboxið + „Teikningar
  // rvk") — flýtileitir út á ytri vefi, opnast í nýjum flipa. Iframe er EKKI
  // í boði (Keldan sendir X-Frame-Options: DENY + frame-ancestors 'none'),
  // svo boxin SENDA leitina út: keldan.is/Leit?search=… og FotoWeb-safnið
  // tekur ?q=… (hvort tveggja staðfest í vafra 26.08 — ATH ?q= á Keldan
  // virkar EKKI, paramið þar heitir search). Nýr tengill = ein lína í LINKS.
  const LINKS = [
    { name: '🏢 Keldan — fyrirtækjaleit', ph: 'Nafn eða kennitala…',
      base: 'https://keldan.is/Fyrirtaeki/Leit',
      srch: 'https://keldan.is/Leit?search=', quote: false },
    { name: '📐 Teikningar rvk — aðaluppdrættir', ph: 'Heimilisfang…',
      base: 'https://skjalasafn.reykjavik.is/fotoweb/archives/5000-A%C3%B0aluppdr%C3%A6ttir/',
      srch: 'https://skjalasafn.reykjavik.is/fotoweb/archives/5000-A%C3%B0aluppdr%C3%A6ttir/?q=', quote: true }
  ];
  // Sameinaður listi: innbyggðu leitirnar + link-takkar notandans (v2 26.08:
  // „vantar að geta búið til lítinn link takka til að setja á síðuna").
  function allLinks() {
    return LINKS.concat((state.customLinks || []).map(c => ({ name: c.name, ph: '', base: c.url, srch: null, custom: true })));
  }
  function linkGo(i, qtxt) {
    const L = allLinks()[i]; if (!L) return;
    let qq = String(qtxt || '').trim();
    // FotoWeb-ráðið af síðunni sjálfri: gæsalappir þrengja heimilisfangaleit.
    if (L.quote && qq && /\s/.test(qq) && !/"/.test(qq)) qq = '"' + qq + '"';
    try { window.open((qq && L.srch) ? L.srch + encodeURIComponent(qq) : L.base, '_blank', 'noopener'); } catch (_) {}
  }
  // ── link-takkar Á síðunni sjálfri ──────────────────────────────────────────
  function curViewId() { const v = activeViewEl(); return (v && v.id) || 'all'; }
  // view-arsskodun → arsskodun (AppProfiles / Öpp page keys)
  function curAppPageKey() {
    const vid = curViewId();
    if (!vid || vid === 'all') return null;
    return vid.indexOf('view-') === 0 ? vid.slice(5) : vid;
  }
  function curPageLabel() {
    const key = curAppPageKey();
    try {
      if (window.AppProfiles && AppProfiles.pageByKey) {
        const p = AppProfiles.pageByKey(key);
        if (p && p.label) return p.label;
      }
    } catch (_) {}
    try {
      const btn = document.querySelector('.vnav-btn[data-view="' + key + '"]');
      if (btn && btn.textContent) return btn.textContent.replace(/\s+/g, ' ').trim().slice(0, 40);
    } catch (_) {}
    return key || 'Síða';
  }
  function viewModeLabel() {
    try {
      const m = (typeof platViewKey === 'function' ? platViewKey() : null)
        || document.documentElement.dataset.viewmode || 'desktop';
      if (m === 'mobile') return 'Sími';
      if (m === 'table') return 'Tafla';
      return 'Skjár';
    } catch (_) { return 'Skjár'; }
  }
  // Agnar 2026-08-29: vista hönnuð síða+sýn sem app-kort á Öpp (261 custom_apps).
  function askAppName(defaultName) {
    return new Promise(resolve => {
      const existing = document.getElementById('_pe-app-dlg');
      if (existing) existing.remove();
      const dlg = document.createElement('div');
      dlg.id = '_pe-app-dlg';
      dlg.style.cssText = 'position:fixed;inset:0;z-index:100250;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:16px';
      dlg.innerHTML =
        '<div style="background:#fff;border-radius:14px;box-shadow:0 20px 60px rgba(0,0,0,.3);width:min(400px,calc(100vw - 32px));overflow:hidden;font:inherit">' +
          '<div style="padding:16px 18px 6px;font-size:16px;font-weight:800;color:#0f172a">Vista sem app í Öpp</div>' +
          '<div style="padding:4px 18px 12px;font-size:12.5px;color:#64748b;line-height:1.45">Býr til (eða uppfærir) app-kort á 📱 Öpp með þessari síðu. Sýn núna: <b>' + esc(viewModeLabel()) + '</b>.</div>' +
          '<div style="padding:0 18px 14px">' +
            '<label style="display:flex;flex-direction:column;gap:4px;font-size:12.5px;font-weight:700;color:#475569">Nafn apps' +
              '<input id="_pe-app-name" type="text" maxlength="30" value="' + esc(defaultName || '') + '" style="padding:10px 12px;border:1px solid #d7dce4;border-radius:9px;font:inherit;font-size:15px"></label>' +
          '</div>' +
          '<div style="padding:11px 18px;border-top:1px solid #e2e8f0;display:flex;gap:8px;justify-content:flex-end;background:#f8fafc">' +
            '<button type="button" id="_pe-app-cancel" style="padding:8px 16px;border:1px solid #cbd5e1;border-radius:7px;background:#fff;cursor:pointer;font:inherit;font-size:13px;color:#475569">Hætta við</button>' +
            '<button type="button" id="_pe-app-ok" style="padding:8px 18px;background:#2563eb;color:#fff;border:none;border-radius:7px;cursor:pointer;font:inherit;font-size:13px;font-weight:700">Vista í Öpp</button>' +
          '</div>' +
        '</div>';
      document.body.appendChild(dlg);
      const inp = dlg.querySelector('#_pe-app-name');
      function done(val) {
        dlg.remove();
        resolve(val);
      }
      dlg.querySelector('#_pe-app-cancel').onclick = () => done(null);
      dlg.addEventListener('click', e => { if (e.target === dlg) done(null); });
      dlg.querySelector('#_pe-app-ok').onclick = () => {
        const v = (inp.value || '').trim().slice(0, 30);
        if (!v) { try { inp.focus(); } catch (_) {} return; }
        done(v);
      };
      inp.addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); dlg.querySelector('#_pe-app-ok').click(); }
        if (e.key === 'Escape') { e.preventDefault(); done(null); }
      });
      setTimeout(() => { try { inp.focus(); inp.select(); } catch (_) {} }, 40);
    });
  }
  async function saveAsAppToOpp() {
    if (IN_DEVFRAME) return;
    const pageKey = curAppPageKey();
    if (!pageKey) { toast('Engin síða opin'); return; }
    if (!window.AppProfiles || typeof AppProfiles.saveAsApp !== 'function') {
      toast('Öpp-kerfið er ekki tilbúið — reyndu aftur');
      return;
    }
    let pageOk = true;
    try {
      if (AppProfiles.pageByKey && !AppProfiles.pageByKey(pageKey)) pageOk = false;
    } catch (_) { pageOk = false; }
    if (!pageOk) {
      toast('Þessi síða er ekki í Öpp-síðulistanum („' + pageKey + '")');
      return;
    }
    const label = curPageLabel();
    const vm = viewModeLabel();
    const defaultName = (label + ' · ' + vm).slice(0, 30);
    const name = await askAppName(defaultName);
    if (!name) return;
    const r = AppProfiles.saveAsApp({
      name: name,
      pageKey: pageKey,
      emoji: '📱',
      blurb: 'Útlit frá Stilla útlit · ' + vm + ' · ' + label
    });
    if (r && r.ok) {
      toast(r.updated
        ? '📱 „' + r.name + '" uppfært á Öpp'
        : '📱 „' + r.name + '" komið á Öpp');
    } else {
      toast('Gat ekki vistað app' + (r && r.error ? ' (' + r.error + ')' : ''));
    }
  }
  let _plKey = null;
  function placeLink(i) {
    const L = allLinks()[i]; if (!L) return;
    const k = curViewId();
    if (!state.pageLinks || typeof state.pageLinks !== 'object') state.pageLinks = {};
    (state.pageLinks[k] = state.pageLinks[k] || []).push({ n: L.name, u: L.base });
    persist(); renderPageLinks(true); toast('🔗 „' + L.name + '" kominn á þessa síðu');
  }
  function removePageLink(idx) {
    const k = curViewId(); const arr = (state.pageLinks || {})[k]; if (!arr) return;
    const gone = arr.splice(idx, 1)[0];
    if (!arr.length) delete state.pageLinks[k];
    persist(); renderPageLinks(true); toast('✕ „' + ((gone || {}).n || 'takki') + '" fjarlægður');
  }
  function addCustomLink() {
    const name = prompt('Nafn á nýja link-takkanum:', ''); if (!name || !name.trim()) return;
    let url = prompt('Slóðin (URL) sem hann opnar:', 'https://'); if (!url || !url.trim() || url.trim() === 'https://') return;
    url = url.trim(); if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
    state.customLinks = state.customLinks || [];
    state.customLinks.push({ name: name.trim(), url: url });
    persist(); renderPanel(); toast('🔗 „' + name.trim() + '" kominn í Linkasafnið — ➕ setur hann á síðuna');
  }
  function deleteCustomLink(ci) {
    const c = (state.customLinks || [])[ci]; if (!c) return;
    if (!confirm('Eyða „' + c.name + '" úr Linkasafninu?')) return;
    state.customLinks.splice(ci, 1);
    persist(); renderPanel();
  }
  // Chips-röndin: link-takkar á hverri síðu (per síða, vistast í AppSettings →
  // fylgja milli tækja).
  //
  // 26.08 v3 — ósk Agnars: „nýjir takka linkar fara bara niður í hægra hornið og
  // ég get ekkert losnað við það … ég vill geta ráðið hvar þeir verða."
  // Takkarnir voru harðkóðaðir í fastan stafla (right:12px;bottom:14px) svo ALLIR
  // lentu í horninu og staðsetning varð ekki valin. Núna: DRAGA takkann hvert sem
  // er — staðsetningin geymist sem hlutfall af glugganum (x/y í %) á hverjum takka
  // fyrir sig, svo hún haldist á öllum skjástærðum. Takki án x/y hegðar sér eins og
  // áður (staflast neðst til hægri) svo eldri vistaðir takkar færast ekki til.
  // Tvísmellur setur takkann aftur í hornið; ✕ fjarlægir hann (stærra og sýnilegra
  // en áður — það var of smátt til að hitta á síma).
  let _plRz = null;
  // 2026-08-29 (Agnar: „hann er fastur á stað í skjánum þegar ég skrolla niður").
  // Áður geymdist staðsetningin sem hlutfall af GLUGGANUM og takkinn sat á
  // position:fixed yfirlagi — hann elti því skjáinn og lá ofan á efninu alla
  // leið niður síðuna. Núna er hann festur á SÍÐUNA: dx = hlutfall af breidd
  // skjals (svo hann haldi sér á öllum skjástærðum), dy = px frá toppi skjals.
  const PL_POS = l => (l && typeof l.dx === 'number' && typeof l.dy === 'number');
  // Eldri takkar (x/y sem hlutfall af glugganum) færast yfir í dx/dy við fyrstu
  // teikningu — sama sjónræna staðsetning og áður, en fylgir nú síðunni.
  function plMigrate(arr) {
    const d = document.documentElement;
    let changed = false;
    (arr || []).forEach(l => {
      if (!l || PL_POS(l)) return;
      if (typeof l.x === 'number' && typeof l.y === 'number') {
        l.dx = l.x;
        l.dy = Math.round((l.y / 100) * (d.clientHeight || window.innerHeight || 768));
        delete l.x; delete l.y;
        changed = true;
      }
    });
    return changed;
  }
  // Er stílstjórinn opinn? Þá — og AÐEINS þá — má draga takkana og ✕ sést.
  function plEditMode() { return !!document.getElementById(PANEL_ID); }
  // 2026-08-29 (Agnar: „hún getur færst svoldið eftir refresh").
  // Tvær ástæður, báðar hér:
  //  1) window.innerWidth TELUR skrunstikuna með, clientWidth ekki. Síða MEÐ
  //     skrunstiku og síða ÁN hennar gáfu því sitt hvora pixla-tölu út úr sama
  //     prósentugildinu — takkinn færðist um ~15px við það eitt að skipta um síðu.
  //  2) offsetWidth er mælt ÁÐUR en letrið (IBM Plex Sans) er komið. Þá er
  //     takkinn annarrar breiddar en hann endar í, og klemman við hægri brún
  //     reiknast af rangri breidd. Þess vegna er endurstaðsett við fonts.ready
  //     (sjá renderPageLinks) — ekki bara við fyrstu teikningu.
  // xPct = hlutfall af breidd skjals, yPx = px frá toppi SKJALS (ekki gluggans).
  //
  // 2026-09-10 — SKRUN-GÁMURINN ER EKKI GLUGGINN. Mælt á lifandi #opp:
  // hjólað niður um 500px ⇒ `#view-opp.scrollTop` 0→500, efnið (.op-main)
  // færðist −500px … en `window.scrollY` var ÁFRAM 0 og takkinn hreyfðist um
  // 0px. Hver `.view` er sitt eigið `overflow-y:auto` svæði, svo lag sem er
  // `position:absolute` á `body` hangir á upphaflega gáminum og hegðar sér
  // nákvæmlega eins og `fixed` gagnvart efninu. Þess vegna er hér spurt hvaða
  // gámur skrunar í raun — og `window.scrollY` er aðeins varaleiðin.
  function plScrollHost() {
    try {
      const v = document.querySelector('.view.active');
      if (v && v.scrollHeight > v.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(v).overflowY)) return v;
    } catch (_) {}
    return document.scrollingElement || document.documentElement;
  }
  function plScrollTop() {
    try {
      const h = plScrollHost();
      if (h === document.scrollingElement || h === document.documentElement)
        return window.scrollY || h.scrollTop || 0;
      return h.scrollTop || 0;
    } catch (_) { return window.scrollY || 0; }
  }
  // Lagið sjálft situr fast í glugganum en er FÆRT um −scrollTop, svo takkarnir
  // standa kyrrir MIÐAÐ VIÐ EFNIÐ. Sama sjónræna útkoma og „absolute inni í
  // skrun-gáminum" — en án þess að snerta `position` á `.view`, sem myndi
  // færa til alla absolute-afkomendur síðunnar í leiðinni.
  function plSyncScroll() {
    const dbox = document.getElementById('pe-pagelinks-doc');
    if (!dbox) return;
    dbox.style.transform = 'translate3d(0,' + (-plScrollTop()) + 'px,0)';
  }
  function plClamp(el, xPct, yPx) {
    const d = document.documentElement;
    const host = plScrollHost();
    const w = el.offsetWidth || 120, h = el.offsetHeight || 32;
    const dw = d.clientWidth || window.innerWidth || 1024;
    // Hæðin sem má staðsetja innan er hæð SKRUN-EFNISINS, ekki gluggans —
    // annars klemmdist takki sem dreginn var niður eftir langri síðu upp í
    // gluggahæð (845px) og stökk til baka við næstu teikningu.
    const dh = Math.max(host.scrollHeight || 0, d.scrollHeight || 0, d.clientHeight || window.innerHeight || 768);
    let left = (xPct / 100) * dw;
    let top = +yPx || 0;
    left = Math.max(4, Math.min(left, dw - w - 4));
    top = Math.max(4, Math.min(top, Math.max(4, dh - h - 4)));
    el.style.left = left + 'px'; el.style.top = top + 'px';
  }
  // Stöðugt, einkvæmt id per takka — byggt á NAFNINU, ekki á sætisnúmeri sem
  // hliðrast þegar takka er eytt.
  //
  // 2026-08-29 (Agnar: „ef ég er að reyna breyta útliti á honum í annað skiptið
  // þá breytir það öðrum tökkum líka"). Ástæðan: takkarnir höfðu hvorki id né
  // klasa, svo relSelector gekk upp tréð og stoppaði á fyrsta id-inu sem hann
  // fann — umgjörðinni #pe-pagelinks. Sú regla nær yfir ALLA takkana. Með
  // einkvæmu id-i verður valið „🎯 Bara þennan" raunverulega bara þennan.
  function plId(name) {
    const s = String(name || 'takki').toLowerCase()
      .replace(/[^a-z0-9à-þ]+/gi, '-').replace(/^-+|-+$/g, '').slice(0, 40);
    return 'pe-pl-' + (s || 'takki');
  }
  function renderPageLinks(force) {
    const k = curViewId();
    if (!force && k === _plKey && document.getElementById('pe-pagelinks')) return;
    _plKey = k;
    let box = document.getElementById('pe-pagelinks');
    let dbox = document.getElementById('pe-pagelinks-doc');
    const arr = ((state.pageLinks || {})[k] || []);
    if (!arr.length) { if (box) box.remove(); if (dbox) dbox.remove(); return; }
    if (plMigrate(arr)) persist();
    if (!box) {
      box = document.createElement('div');
      box.id = 'pe-pagelinks';
      document.body.appendChild(box);
    }
    // TVÖ lög, því takkarnir eiga tvenns konar heimili:
    //  • #pe-pagelinks      — position:fixed. Sjálfgefna hornið neðst til hægri,
    //                         sem Á að fljóta með skjánum (óbreytt hegðun).
    //  • #pe-pagelinks-doc  — position:absolute á SKJALINU. Dregnir takkar sitja
    //                         hér og skruna með efninu, í stað þess að liggja
    //                         ofan á því alla leið niður síðuna.
    if (!dbox) {
      dbox = document.createElement('div');
      dbox.id = 'pe-pagelinks-doc';
      document.body.appendChild(dbox);
    }
    // fixed + translateY(−scrollTop): sjá plSyncScroll — skrun-gámurinn er
    // `.view`, ekki glugginn, svo `absolute` á body skrunaði aldrei með.
    dbox.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:0;z-index:99500;pointer-events:none;will-change:transform';
    dbox.innerHTML = '';
    const editMode = plEditMode();
    // Stíllinn er settur í HVERT sinn (ekki bara við stofnun): annars situr eldra
    // eintak eftir með gamla stíl ef patchinn er endurhlaðinn í lifandi síðu.
    // Gegnsætt yfirlag yfir allan gluggann svo takkarnir geti setið hvar sem er.
    // pointer-events:none => yfirlagið sjálft stelur ENGUM smellum; aðeins
    // takkarnir sjálfir taka við þeim.
    box.style.cssText = 'position:fixed;inset:0;z-index:99500;pointer-events:none';
    // Sjálfgefna hornið: staflast OFAN VIÐ „🤖 AI-flokka póst" (#pat-launch, 308)
    // sem situr líka fast neðst til hægri — og með hærri z-index, svo hann lá ofan
    // á link-tökkunum og faldi ✕-ið („ég get ekkert losnað við það", Agnar 26.08).
    let bot = 14;
    try {
      const pat = document.getElementById('pat-launch');
      if (pat && pat.offsetParent !== null) {
        const pr = pat.getBoundingClientRect();
        if (pr.height) bot = Math.round((window.innerHeight - pr.top) + 10);
      }
    } catch (_) {}
    box.innerHTML = '<div id="pe-pl-stack" style="position:absolute;right:12px;bottom:' + bot + 'px;display:flex;flex-direction:column;gap:8px;align-items:flex-end"></div>';
    const stack = box.querySelector('#pe-pl-stack');
    const used = {};
    arr.forEach((l, i) => {
      const el = document.createElement('span');
      el.setAttribute('data-pl-chip', String(i));
      el.className = 'pe-pl-chip';
      // Einkvæmt id svo stílstjórinn geti valið ÞENNAN takka en ekki alla.
      // Tveir takkar með sama nafn fá -2, -3 … svo id-in haldist einkvæm.
      let id = plId(l.n);
      if (used[id]) id = id + '-' + (++used[plId(l.n)]);
      else { used[id] = 1; }
      el.id = id;
      el.style.cssText = 'pointer-events:auto;display:inline-flex;align-items:center;gap:6px;background:#fff;border:1px solid #cbd5e1;border-radius:99px;padding:7px 8px 7px 13px;box-shadow:0 6px 18px -8px rgba(15,23,42,.4);touch-action:none;user-select:none;cursor:' + (editMode ? 'grab' : 'pointer');
      el.title = editMode
        ? 'Stílstjórinn er opinn — dragðu takkann þangað sem þú vilt hafa hann · tvísmellur setur hann aftur í hornið'
        : l.n;
      el.innerHTML =
        '<a href="' + esc(l.u) + '" target="_blank" rel="noopener" draggable="false" style="font:700 12.5px \'IBM Plex Sans\',-apple-system,\'Segoe UI\',sans-serif;color:#0f172a;text-decoration:none;white-space:nowrap;max-width:52vw;overflow:hidden;text-overflow:ellipsis">' + esc(l.n) + '</a>' +
        // 2026-08-29 (Agnar): ✕ og færsla eiga AÐEINS heima í ritilham. Utan hans
        // er takkinn bara takki — ekkert ✕ til að ýta óvart á og hann haggast ekki.
        (editMode
          ? '<button type="button" data-pl-del="' + i + '" title="Fjarlægja takkann af þessari síðu" style="all:unset;cursor:pointer;width:20px;height:20px;line-height:20px;text-align:center;border-radius:99px;background:#f1f5f9;color:#475569;font-size:12px;font-weight:700;flex:none">✕</button>'
          : '');
      if (PL_POS(l)) { el.style.position = 'absolute'; dbox.appendChild(el); plClamp(el, l.dx, l.dy); }
      else stack.appendChild(el);
    });
    // ATH: takkarnir búa núna í TVEIMUR gámum (staflinn í box, dregnir í dbox),
    // svo hvor tveggja verður að leita í báðum — annars missa dregnu takkarnir
    // ✕-ið og dráttinn.
    const chips = sel => [].concat(
      Array.prototype.slice.call(box.querySelectorAll(sel)),
      Array.prototype.slice.call(dbox.querySelectorAll(sel)));
    chips('[data-pl-del]').forEach(b => b.onclick = e => {
      e.preventDefault(); e.stopPropagation(); removePageLink(+b.dataset.plDel);
    });
    // Dráttur aðeins í ritilham — utan hans haggast takkinn ekki.
    if (editMode) chips('[data-pl-chip]').forEach(el => plDraggable(el, arr));
    plSyncScroll();   // stilla lagið strax af við skrunstöðu síðunnar
    // Endurstaðsetja þegar letrið er komið: fyrsta mælingin á breidd takkans er
    // gerð með fallback-letri og skeikar nógu miklu til að klemman við brúnina
    // reiknist skakkt. Þetta keyrir einu sinni per teikningu og hreyfir ekkert
    // ef breiddin var þegar rétt.
    try {
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => {
          const b = document.getElementById('pe-pagelinks-doc'); if (b !== dbox) return;
          arr.forEach((l, i) => {
            if (!PL_POS(l)) return;
            const c = dbox.querySelector('[data-pl-chip="' + i + '"]');
            if (c) plClamp(c, l.dx, l.dy);
          });
        });
      }
    } catch (_) {}
  }
  // Draga takka: pointer-events, virkar bæði með mús og á snertiskjá. Hreyfing
  // undir 4px telst smellur (svo tengillinn opnist eðlilega), yfir 4px er dráttur.
  function plDraggable(el, arr) {
    el.addEventListener('dblclick', e => {
      e.preventDefault();
      const l = arr[+el.getAttribute('data-pl-chip')]; if (!l) return;
      delete l.x; delete l.y; delete l.dx; delete l.dy;
      persist(); renderPageLinks(true); toast('↩ Takkinn aftur í hornið');
    });
    el.addEventListener('pointerdown', e => {
      if (e.button != null && e.button !== 0) return;
      if (e.target && e.target.closest && e.target.closest('[data-pl-del]')) return;
      const l = arr[+el.getAttribute('data-pl-chip')]; if (!l) return;
      const r = el.getBoundingClientRect();
      const offX = e.clientX - r.left, offY = e.clientY - r.top;
      let moved = false;
      const onMove = ev => {
        if (!moved && Math.abs(ev.clientX - e.clientX) < 4 && Math.abs(ev.clientY - e.clientY) < 4) return;
        if (!moved) {
          moved = true;
          el.style.cursor = 'grabbing';
          el.style.opacity = '.92';
          // Losa úr staflanum og festa á SKJAL-lagið, á sama stað og hann var.
          const dbox = document.getElementById('pe-pagelinks-doc');
          if (dbox && el.parentElement !== dbox) { el.style.position = 'absolute'; dbox.appendChild(el); }
        }
        ev.preventDefault();
        // clientX/Y eru miðuð við GLUGGANN; skjal-lagið vill hnit frá toppi
        // SKRUN-EFNISINS, svo skrunstaðan bætist við. Án hennar stökk takkinn
        // upp á við sem nam skruninu um leið og hann var sleppt.
        const dw = document.documentElement.clientWidth || window.innerWidth || 1024;
        plClamp(el, ((ev.clientX - offX) / dw) * 100, (ev.clientY - offY) + plScrollTop());
      };
      const onUp = ev => {
        document.removeEventListener('pointermove', onMove, true);
        document.removeEventListener('pointerup', onUp, true);
        document.removeEventListener('pointercancel', onUp, true);
        el.style.cursor = 'grab'; el.style.opacity = '';
        if (!moved) return;                 // hreinn smellur → tengillinn sér um sig
        ev.preventDefault();
        const dw = document.documentElement.clientWidth || window.innerWidth || 1024;
        l.dx = Math.max(0, Math.min(100, (parseFloat(el.style.left) / dw) * 100));
        l.dy = Math.max(0, Math.round(parseFloat(el.style.top) || 0));
        delete l.x; delete l.y;             // gamla glugga-hlutfallið á ekki við lengur
        persist(); toast('📍 Staðsetning takkans vistuð — hann fylgir nú síðunni');
      };
      // Hlustað á DOCUMENT, ekki á takkann sjálfan: við færum hann milli foreldra
      // í miðjum drætti (úr staflanum yfir á yfirlagið) og það EYÐIR pointer-capture,
      // svo frekari pointermove-atburðir rata ekki á hann. (Staðfest í vafra 26.08:
      // takkinn losnaði en fylgdi svo ekki músinni og staðsetningin vistaðist aldrei.)
      document.addEventListener('pointermove', onMove, true);
      document.addEventListener('pointerup', onUp, true);
      document.addEventListener('pointercancel', onUp, true);
    });
  }
  // 🗺 Grunn-skipting síðunnar — smellu-val á stóru svæðin (header, valstika,
  // tafla, main content …) án þess að þurfa að hitta þau með bendlinum
  // (ósk Agnars 26.08: „sína svona grunn skiptingu síðunnar").
  // ── 🗺 Svæða-kort + verkfæraspjöld (v2, hönnun Agnars 26.08) ─────────────────
  // Gamla útgáfan sýndi svæðin sem flata chip-hrúgu og gerði ekkert annað en að
  // VELJA elementið — eftir það sat notandinn uppi með sömu hráu CSS-sleðana og
  // áður („ég sé ekkert hvað ég get gert þarna"). Núna er síðan teiknuð sem lítið
  // KORT (Valmynd til vinstri, Haus / Talnaspjöld / Síur / Taflan í stafla) og
  // smellur á svæði opnar VERKFÆRASPJALD sem talar tungumál þess svæðis:
  // „Falinn / Mjór borði / Fullur" í stað height-sleða, síu-nöfn í stað selectora.
  //
  // Spjöldin sjálf búa EKKI hér — þau skrá sig með PageEditor.registerCard(...),
  // sama mynstur og 319/320/321 nota á .pe-toolbar. Þannig á hvert svæði sinn
  // eiganda og 262 helst við það eitt að vera umgjörðin.
  const ZONES = [
    { id: 'haus',  label: 'Haus',
      find: v => { const h = v && v.querySelector('h1'); return (h && h.parentElement !== v ? h.parentElement : h) || liveDoc().getElementById('bstal-banner'); } },
    { id: 'kpi',   label: 'Talnaspjöldin (KPI)',
      find: v => v && v.querySelector('._ars-statgrid, .statgrid, .kpi-grid, .stats') },
    { id: 'siur',  label: 'Síur',
      find: v => v && v.querySelector('._ars-filterstrip, .filterstrip, .filters, .toolbar') },
    { id: 'tafla', label: 'Taflan',
      find: v => v && v.querySelector('table') },
    // ── Kanban-síður (Afgreiðsla / Verkstæði, patch 78) ────────────────────
    // Sama umgjörð, önnur svæði: kanban-síða hefur enga töflu og engin
    // talnaspjöld — hún hefur leitarrönd, dálka og kort. Svæðin sem finnast
    // EKKI á síðunni falla sjálfkrafa út úr kortinu (sjá zoneMapSection), svo
    // hver síðugerð sýnir bara sín eigin svæði án sérstakrar síðu-rökfræði.
    { id: 'leit',   label: 'Leitarrönd',
      find: v => v && v.querySelector('#counter-sidebar') },
    { id: 'dalkar', label: 'Kanban-dálkar',
      find: v => { const c = v && v.querySelector('.cw-col'); return c ? c.parentElement : null; } },
    { id: 'kort',   label: 'Verk-kortin',
      find: v => v && v.querySelector('.cw-rcard, .cw-col-scroll > [onclick^="Counter.select"]') },
  ];
  const NAVZONE = { id: 'valmynd', label: 'Valmynd', find: () => liveDoc().querySelector('.topbar') };
  const ALLZONES = ZONES.concat([NAVZONE]);
  let activeZone = null;    // id svæðisins sem er valið — ræður hvaða spjald er opið
  const cards = {};         // svæðis-id → { render(cfg, api), wire(root, cfg, api) }

  function zoneEl(z) {
    try { return z.find(activeViewEl()) || null; } catch (_) { return null; }
  }
  // Stillingar spjaldanna liggja í SÖMU geymslu og útlits-reglurnar
  // (page_editor_v1_json) og eru skorðaðar við síðuna. Þar með fylgja þær milli
  // tækja OG fljóta sjálfkrafa með „Vista síðu"/Útgáfum — engin ný samstilling.
  function zoneCfg(cardId, vid) {
    const k = vid || curViewId();
    if (!state.zones || typeof state.zones !== 'object') state.zones = {};
    const pg = (state.zones[k] = state.zones[k] || {});
    return (pg[cardId] = pg[cardId] || {});
  }
  function setZoneCfg(cardId, patch) {
    snapshot();
    const c = zoneCfg(cardId);
    Object.keys(patch).forEach(k => {
      const v = patch[k];
      if (v === null || v === undefined) delete c[k]; else c[k] = v;
    });
    persist();
    applyZones();
    renderPanel();
  }
  // Spjöldin breyta útliti/hegðun sem BÝR Á SÍÐUNNI sjálfri (bannerhæð, faldar
  // síur, KPI-spjöld) — ekki í CSS-reglunum okkar. Þau hlusta því á þennan
  // atburð og keyra sinn eigin „applier" þegar stillingar breytast eða síðan
  // er endurteiknuð.
  function applyZones() {
    const detail = { view: curViewId(), cfg: (state.zones || {})[curViewId()] || {} };
    paintDocs().forEach(d => {
      try { d.dispatchEvent(new CustomEvent('pe-zones-apply', { detail: detail })); } catch (_) {}
    });
  }
  // Kortið sýnir svæðin sem ERU á síðunni sem er opin — ársskoðun fær Haus /
  // Talnaspjöld / Síur / Taflan, Afgreiðsla fær Haus / Leitarrönd /
  // Kanban-dálkar / Verk-kortin. Áður voru öll svæði sýnd og þau sem vantaði
  // sátu eftir sem óvirkir takkar; á kanban-síðu þýddi það þrjá dauða takka og
  // ekkert nothæft. Finnist ekkert svæði (ókunn síða) sýnum við allt óvirkt
  // eins og áður, svo kortið verði aldrei tómt.
  // ── Síðu-zoom ─────────────────────────────────────────────────────────────
  const ZOOM_MIN = 50, ZOOM_MAX = 150;
  function curZoom() { return (state.zoom && state.zoom[curViewId()]) || 100; }
  function setZoom(delta) {
    const v = curViewId(); if (!v || v === 'all') return;
    snapshot();
    if (!state.zoom) state.zoom = {};
    const nyr = delta === 0 ? 100 : Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, curZoom() + delta));
    if (nyr === 100) delete state.zoom[v]; else state.zoom[v] = nyr;
    persist(); renderPanel();
    toast(nyr === 100 ? 'Zoom aftur í 100%' : 'Zoom ' + nyr + '%');
  }

  function zoneMapSection() {
    const found = ZONES.filter(z => !!zoneEl(z));
    const list = found.length ? found : ZONES;
    const desk = isDesktopUi();
    const rows = list.map(z => {
      const has = found.length > 0;
      return '<button class="pe-map-z' + (activeZone === z.id ? ' on' : '') + (has ? '' : ' miss') +
        '" data-zone="' + z.id + '"' + (has ? '' : ' disabled title="Ekki á þessari síðu"') + '>' + esc(z.label) + '</button>';
    }).join('');
    const intro = desk
      ? '<div class="pe-sub" style="margin:6px 0 4px">Svæði á síðunni:</div>'
      : '<div class="pe-sub" style="margin:9px 0 6px">…eða smelltu á svæði — verkfærin opnast fyrir það:</div>';
    return intro +
      '<div class="pe-map">' +
        '<button class="pe-map-nav' + (activeZone === 'valmynd' ? ' on' : '') + '" data-zone="valmynd">Valmynd</button>' +
        '<div class="pe-map-col">' + rows + '</div>' +
      '</div>';
  }
  function pickZone(id) {
    const z = ALLZONES.filter(x => x.id === id)[0]; if (!z) return;
    const el = zoneEl(z);
    activeZone = (activeZone === id) ? null : id;
    if (activeZone && el) {
      target = el; extraTargets = [];
      highlight(el); setTimeout(hideHighlight, 900);
      try { el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (_) {}
    }
    renderPanel();
  }
  // Spjald valins svæðis — eða, ef svæðið á ekkert skráð spjald, gömlu
  // CSS-stýringarnar svo ekkert glatist.
  function cardSection() {
    if (!activeZone) return '';
    const c = cards[activeZone];
    if (!c || typeof c.render !== 'function') return '';
    let inner = '';
    try { inner = c.render(zoneCfg(activeZone), cardApi) || ''; } catch (e) { return ''; }
    return inner ? '<div class="pe-card" data-card="' + esc(activeZone) + '">' + inner + '</div>' : '';
  }
  function wireCard() {
    if (!activeZone) return;
    const root = document.querySelector('#' + PANEL_ID + ' [data-card="' + cssEsc(activeZone) + '"]');
    const c = cards[activeZone];
    if (!root || !c || typeof c.wire !== 'function') return;
    try { c.wire(root, zoneCfg(activeZone), cardApi); } catch (_) {}
  }
  // Litla hjálpar-API-ið sem spjöldin fá — svo þau þurfi hvorki að þekkja
  // geymsluna né endurteikningar-keðjuna.
  const cardApi = {
    get: id => zoneCfg(id || activeZone),
    set: (patch, id) => setZoneCfg(id || activeZone, patch),
    esc, toast, view: () => curViewId(),
    el: () => { const z = ALLZONES.filter(x => x.id === activeZone)[0]; return z ? zoneEl(z) : null; },
    // Sameiginlegar smá-græjur svo spjöldin líti eins út án þess að afrita CSS.
    sw: (on, attr) => '<button type="button" class="pe-sw' + (on ? ' on' : '') + '" ' + attr + '></button>',
    seg: (opts, cur, attr) => '<div class="pe-seg">' + opts.map(o =>
      '<button type="button" ' + attr + '="' + esc(o[0]) + '"' + (o[0] === cur ? ' class="on"' : '') + '>' + esc(o[1]) + '</button>').join('') + '</div>',
    stp: (val, attr, suffix) => '<span class="pe-stp"><button type="button" ' + attr + '="-1">−</button>' +
      '<span class="pe-stpv">' + esc(String(val)) + esc(suffix || '') + '</span>' +
      '<button type="button" ' + attr + '="1">+</button></span>',
    row: (label, body) => '<div class="pe-frow"><span class="pe-flbl">' + esc(label) + '</span>' + body + '</div>',
    head: (title, sub) => '<h4 class="pe-card-h">' + esc(title) + (sub ? '<span class="pe-card-sub">' + esc(sub) + '</span>' : '') + '</h4>',
  };
  // Hjálp fyrir töflutólin (319) — „ég sé ekki alveg hvernig maður velur
  // coloms, eða þá raðirnar" (Agnar 26.08). Dálkar eru EKKI valdir með
  // 🎯 Velja hlut heldur beint á töflunni þegar ↔ Dálkar er kveikt.
  function tableHelpSection() {
    return '<details class="pe-sec" style="margin-top:10px"><summary><h4>📊 Töflur — svona velurðu dálka &amp; raðir</h4></summary>' +
      '<div style="font-size:12.5px;line-height:1.65;color:#334155">' +
        '<div>1️⃣ Kveiktu á <b>↔ Dálkar</b> hér uppi í tækjastikunni — þá birtast bláar griplínur í töfluhausnum.</div>' +
        '<div style="margin-top:5px"><b>Breidd:</b> dragðu bláu línuna við brún dálks.</div>' +
        '<div><b>Jöfnun:</b> smelltu á haus dálksins — víxlar vinstri ⟸ → miðjað ⟺ → hægri ⟹ → sjálfgefið.</div>' +
        '<div><b>Fela dálk:</b> haltu fingri/mús á hausnum í ~sekúndu. <b>👁 Sýna dálka</b> birtir þá aftur.</div>' +
        '<div style="margin-top:5px"><b>Raðir:</b> <b>↕−</b> / <b>↕+</b> lækka/hækka allar raðir í töflum síðunnar (ekkert val þarf) · <b>🔤−</b>/<b>🔤+</b> leturstærð · <b>📌</b> límdur haus · <b>🦓</b> röndóttar raðir · <b>↺ tafla</b> núllstillir.</div>' +
        '<div style="margin-top:5px;color:#64748b">Allt vistast sjálfkrafa og fylgir milli tækja (☁️). 🎯 Velja hlut er fyrir annað en dálka — texta, box og glugga.</div>' +
      '</div>' +
    '</details>';
  }
  function linkasafnSection() {
    const links = allLinks();
    return '<details class="pe-sec" style="margin-top:10px"><summary><h4>🔗 Linkasafn — flýtileitir &amp; link-takkar</h4></summary>' +
      links.map((L, i) =>
        '<div class="pe-row" style="margin:5px 0;flex-wrap:wrap">' +
          '<button class="pe-btn" data-lk-open="' + i + '" title="Opna síðuna í nýjum flipa" style="flex:1 1 auto;min-width:0;text-align:left">' + esc(L.name) + '</button>' +
          '<button class="pe-btn" data-lk-place="' + i + '" title="Setja lítinn link-takka á síðuna sem er opin">➕ Á síðuna</button>' +
          (L.custom ? '<button class="pe-btn" data-lk-delc="' + (i - LINKS.length) + '" title="Eyða úr safninu" style="padding:7px 9px">🗑</button>' : '') +
          (L.srch ?
            '<input type="search" data-lk-q="' + i + '" placeholder="' + esc(L.ph) + '" style="flex:1;min-width:0;border:1px solid #cbd5e1;border-radius:9px;padding:8px 10px;font:inherit">' +
            '<button class="pe-btn" data-lk-go="' + i + '" title="Leita — niðurstaðan opnast í nýjum flipa">🔍</button>'
          : '') +
        '</div>').join('') +
      '<button class="pe-btn pri" id="pe-lk-new" style="margin-top:6px">＋ Nýr link-takki…</button>' +
      '<div class="pe-sub" style="margin-top:6px">Leit: sláðu inn og ýttu á Enter — niðurstaðan opnast í nýjum flipa. <b>➕ Á síðuna</b> setur takkann á síðuna sem er opin. <b>Dragðu takkann þangað sem þú vilt hafa hann</b> — staðsetningin vistast fyrir þá síðu og fylgir milli tækja; tvísmellur setur hann aftur í hornið og ✕ fjarlægir hann. Nýr link-takki = nafn + slóð.</div>' +
    '</details>';
  }
  // Söfnin (stíla-flögg og bakgrunnar) eru stærstu plássætur panelsins. Í v2 sýna
  // þau AÐEINS forsmekk — þrjú flögg / fimm bakgrunna — og opna allt safnið með
  // einum smelli. Þannig sést strax að safnið er til, án þess að það éti skjáinn.
  let showAllPresets = false, showAllBg = false;
  const PRESET_PEEK = 3, BG_PEEK = 5;
  function presetChip(gi, ii, it) {
    return '<button class="pe-chip" data-preset="' + gi + '-' + ii + '" title="' + esc(it[0]) + '" style="' + presetPreviewStyle(it[1]) + '">' + esc(it[0]) + '</button>';
  }
  function presetsSection() {
    const favs = (state.favs || []);
    const total = PRESET_GROUPS.reduce((n, g) => n + g.items.length, 0);
    const favRow = favs.length ? '<div class="pe-frow" style="margin-top:8px"><span class="pe-flbl">★ Uppáhald</span><div class="pe-xwrap">' +
      favs.map((f, i) => '<span class="pe-favwrap"><button class="pe-chip" data-fav="' + i + '" title="' + esc(f.n) + '" style="' + presetPreviewStyle(f.d) + '">' + esc(f.n) + '</button><button class="pe-favdel" data-favdel="' + i + '" title="Fjarlægja">✕</button></span>').join('') +
      '</div></div>' : '';
    let grid;
    if (showAllPresets) {
      grid = PRESET_GROUPS.map((g, gi) => '<div class="pe-pgroup"><span class="pe-glabel">' + esc(g.label) + '</span><div class="pe-presets">' +
        g.items.map((it, ii) => presetChip(gi, ii, it)).join('') +
      '</div></div>').join('') +
      '<button class="pe-btn" id="pe-preset-less" style="margin-top:8px">− Sýna færri</button>';
    } else {
      const peek = [];
      for (let gi = 0; gi < PRESET_GROUPS.length && peek.length < PRESET_PEEK; gi++)
        for (let ii = 0; ii < PRESET_GROUPS[gi].items.length && peek.length < PRESET_PEEK; ii++)
          peek.push(presetChip(gi, ii, PRESET_GROUPS[gi].items[ii]));
      grid = '<div class="pe-presets">' + peek.join('') + '</div>' +
        '<button class="pe-btn" id="pe-preset-more" style="margin-top:8px">＋ Sjá alla…</button>';
    }
    return '<details class="pe-sec" style="margin-top:10px" open><summary style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">' +
      '<h4 style="margin:0;display:inline">Hnappar &amp; stöðu-merki</h4>' +
      '<span class="pe-card-sub" style="margin-left:auto">' + total + ' stílar</span></summary>' +
      '<div class="pe-sub" style="margin-bottom:7px">Smelltu til að setja á valinn hlut (hnapp eða stöðu-merki).</div>' +
      grid + favRow +
      '<button class="pe-btn" id="pe-fav" style="margin-top:8px" title="Vista núverandi stíl valins hlutar sem uppáhald">★ Vista stíl í uppáhald</button>' +
    '</details>';
  }
  // gradient current-value helpers (parse existing 'background' override)
  function gradParts() { const g = getDecl('background') || ''; const m = g.match(/linear-gradient\(([^)]*)\)/i); return m ? m[1] : null; }
  function gradPart(i) { const s = gradParts(); if (!s) return null; const cols = s.match(/#[0-9a-f]{6}/ig); return cols && cols[i] ? cols[i] : null; }
  function gradAngle() { const s = gradParts(); if (!s) return null; const m = s.match(/(\d+)deg/); return m ? +m[1] : null; }
  function setGradient() {
    const p = document.getElementById(PANEL_ID);
    const c1 = p.querySelector('[data-grad="c1"]').value, c2 = p.querySelector('[data-grad="c2"]').value, ang = p.querySelector('[data-grad="ang"]').value;
    setDecl('background', 'linear-gradient(' + ang + 'deg,' + c1 + ',' + c2 + ')');
  }

  // Draganleg panel-breidd (Agnar 26.08) — handfang á hægri brún. 15.10.2026: Vidmot.lesaTaeki('pe.sideW')
  // (per tækjaflokk, eitt gildi fyrir allar tölvur); 'pe_side_w' aðeins einskiptis upphafsgildi.
  let _sideW = 320;
  function lesaSideW() {
    try {
      if (!window.Vidmot) return;
      Vidmot.flytja('pe.sideW@' + Vidmot.taeki(), 'pe_side_w', v => { const n = parseInt(v, 10); return n > 0 ? n : undefined; });
      _sideW = Math.max(260, parseInt(Vidmot.lesaTaeki('pe.sideW', 320), 10) || 320);
    } catch (_) {}
  }
  lesaSideW();
  function syncDeskChrome(p) {
    const desk = isDesktopUi();
    if (p) {
      p.classList.toggle('pe-desk', desk);
      p.classList.toggle('pe-side', dock === 'side');
    }
    const sideOpen = !!(p && !panelFull && dock === 'side' && desk);
    try {
      document.body.classList.toggle('pe-side-open', sideOpen);
      if (sideOpen) document.body.style.setProperty('--pe-side-w', (_sideW || 320) + 'px');
      else document.body.style.removeProperty('--pe-side-w');
    } catch (_) {}
  }
  function ensureResizeHandle(p) {
    if (p.querySelector('#pe-resize')) return;
    const rh = document.createElement('div');
    rh.id = 'pe-resize';
    rh.title = 'Dragðu til að breikka eða mjókka stjórnborðið';
    rh.style.cssText = 'position:absolute;top:0;right:-2px;width:14px;height:100%;cursor:ew-resize;z-index:6;touch-action:none';
    rh.innerHTML = '<div style="position:absolute;top:0;bottom:0;right:6px;width:3px;border-radius:2px;background:#cbd5e1"></div>';
    rh.addEventListener('pointerdown', ev => {
      ev.preventDefault();
      const sx = ev.clientX, sw = p.getBoundingClientRect().width;
      const mv = e2 => {
        _sideW = Math.max(260, Math.min(Math.round(sw + (e2.clientX - sx)), Math.round(window.innerWidth * 0.55)));
        p.style.width = _sideW + 'px';
        try { document.body.style.setProperty('--pe-side-w', _sideW + 'px'); } catch (_) {}
      };
      const up = () => {
        document.removeEventListener('pointermove', mv);
        document.removeEventListener('pointerup', up);
        try { if (window.Vidmot) Vidmot.setjaTaeki('pe.sideW', _sideW); } catch (_) {}   // lok dráttar = raunverulegt val
      };
      document.addEventListener('pointermove', mv);
      document.addEventListener('pointerup', up);
    });
    p.appendChild(rh);
  }
  function showPanelGroup(group) {
    panelGroup = group;
    if (picking && group !== 'styles') setPicking(false);
    else renderPanel();
  }

  function wirePanel() {
    const p = document.getElementById(PANEL_ID); if (!p) return;
    const q = s => p.querySelector(s), qa = s => Array.prototype.slice.call(p.querySelectorAll(s));
    q('#pe-close').onclick = closePanel;
    const newDraft = q('#pe-draft-new');
    if (newDraft) newDraft.onclick = () => { newWorkingLook(); renderPanel(); };
    const showDraft = q('#pe-draft-show');
    if (showDraft) showDraft.onclick = () => { showWorkingLook(true); renderPanel(); };
    const showLive = q('#pe-draft-live');
    if (showLive) showLive.onclick = () => {
      if (picking) setPicking(false);
      showWorkingLook(false); renderPanel();
    };
    const publishDraft = q('#pe-draft-publish');
    if (publishDraft) publishDraft.onclick = publishWorkingLook;
    const discardDraft = q('#pe-draft-discard');
    if (discardDraft) discardDraft.onclick = () => {
      if (!confirm('Fleygja vinnudrögunum?')) return;
      if (picking) setPicking(false);
      showWorkingLook(false);
      workingLook = null;
      renderPanel();
    };
    qa('[data-pe-group]').forEach(button => button.onclick = () => {
      const group = button.dataset.peGroup;
      showPanelGroup(group);
      q('[data-pe-group="' + group + '"]')?.focus();
    });
    q('#pe-full').onclick = () => {
      panelFull = !panelFull;
      if (panelFull && picking) setPicking(false);
      else renderPanel();
      q('#pe-full')?.focus();
    };
    qa('.pe-uv-her').forEach(a => a.onpointerdown = a.onclick = () => { a.href = uvSlod(); });
    const sidebar = q('#pe-sidebar-settings');
    if (sidebar) sidebar.onclick = () => {
      if (!window.SidebarCustomizer || typeof window.SidebarCustomizer.open !== 'function') {
        toast('Hliðarstikustillingar eru ekki tiltækar í þessari sýn.');
        return;
      }
      closePanel();
      window.SidebarCustomizer.open();
    };
    const backend = q('#pe-backend-settings');
    if (backend) backend.onclick = e => {
      if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) closePanel();
    };
    qa('[data-banner-choice]').forEach(button => button.onclick = () => {
      if (workingLook) return;
      const id = button.dataset.bannerChoice;
      if (window.BordiUtlit?.select(id)) {
        renderPanel();
        q('[data-banner-choice="' + id + '"]')?.focus();
      }
    });
    qa('[data-pe-kit-jump]').forEach(button => button.onclick = () => {
      kitView = 'library';
      kitCategories[designSystemIndex] = button.dataset.peKitJump;
      showPanelGroup('versions');
      q('#pe-design-system')?.focus();
    });
    const banner = q('#pe-banner-style');
    if (banner) banner.onclick = () => document.getElementById('_bd-skipta')?.click();
    const header = q('#pe-header-style');
    if (header) header.onclick = () => {
      panelGroup = 'styles';
      if (activeZone === 'haus') activeZone = null;
      pickZone('haus');
    };
    const framed = p.classList.contains('pe-framed') || !!document.getElementById('_devframe-editor');
    if (framed) {
      p.classList.add('pe-framed', 'pe-side');
      p.style.width = '';
      syncDeskChrome(null);
    } else {
      p.classList.remove('pe-framed');
      syncDeskChrome(p);
      if (dock === 'side') { p.style.width = _sideW + 'px'; if (!panelFull) ensureResizeHandle(p); }
      else { p.style.width = ''; }
    }
    const dk = q('#pe-dock'); if (dk) dk.onclick = () => {
      dock = dock === 'side' ? 'bottom' : 'side';
      try { if (window.Vidmot) Vidmot.setjaTaeki('pe.dock', dock); } catch (_) {}   // raunverulegur smellur
      renderPanel();
    };
    qa('[data-kit-view]').forEach(button => button.onclick = () => {
      kitView = button.dataset.kitView;
      renderPanel();
      q('[data-kit-view="' + button.dataset.kitView + '"]')?.focus();
    });
    qa('[data-select-page-area]').forEach(button => button.onclick = () => {
      const number = Number(button.dataset.selectPageArea);
      selectedPageArea = selectedPageArea === number ? 0 : number;
      qa('[data-select-page-area]').forEach(marker =>
        marker.setAttribute('aria-pressed', String(Number(marker.dataset.selectPageArea) === selectedPageArea)));
      q('#pe-page-area-caption').textContent = selectedPageArea
        ? 'Svæði ' + selectedPageArea + ' · ' + PAGE_AREAS[selectedPageArea - 1]
        : 'Veldu númer til að auðkenna sama svæði í báðum útlitum.';
    });
    qa('[data-kit-category]').forEach(button => button.onclick = () => {
      kitCategories[designSystemIndex] = button.dataset.kitCategory;
      renderPanel();
      q('[data-kit-category="' + button.dataset.kitCategory + '"]')?.focus();
    });
    const libraryInput = q('#pe-ticket-zip');
    if (libraryInput && !libraryRestoreChecked) {
      libraryRestoreChecked = true;
      libraryInput.disabled = true;
      loadFullTicketLibrary();
    }
    if (libraryInput) libraryInput.onchange = () => {
      const file = libraryInput.files[0];
      if (file) { loadFullTicketLibrary(file); renderPanel(); }
    };
    const componentPicker = q('#pe-ticket-component');
    if (componentPicker) componentPicker.onchange = () => {
      ticketComponent = Number(componentPicker.value);
      renderPanel();
      q('#pe-ticket-component')?.focus();
    };
    const libraryPreview = q('#pe-ticket-preview');
    if (libraryPreview) {
      const csp = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'none\'; style-src \'unsafe-inline\' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src data:; form-action \'none\'; base-uri \'none\'">';
      libraryPreview.srcdoc = csp + fullTicketLibrary[ticketComponent].preview;
    }
    const systemPicker = q('#pe-design-system');
    if (systemPicker) systemPicker.onchange = () => {
      const index = Number(systemPicker.value);
      if (!DESIGN_SYSTEMS[index]) return;
      designSystemIndex = index;
      renderPanel();
      q('#pe-design-system')?.focus();
    };
    qa('[data-pe-kit-bg]').forEach(button => button.onclick = () => {
      const item = DESIGN_SYSTEMS[designSystemIndex].backgrounds[+button.dataset.peKitBg];
      if (!item) return;
      const background = item.value || 'url("' + item.asset + '") center / ' + item.size + ' ' + item.color;
      setGalleryBackground(item.label, background);
    });
    qa('[data-pe-kit-part]').forEach(button => button.onclick = () => {
      pendingKitPart = DESIGN_SYSTEMS[designSystemIndex].parts[+button.dataset.peKitPart] || null;
      if (!pendingKitPart) return;
      panelGroup = 'styles';
      panelFull = false;
      multiPick = false;
      extraTargets = [];
      setPicking(true);
      toast('Veldu hlut fyrir „' + pendingKitPart.label + '“');
    });
    qa('[data-bgg]').forEach(b => b.onclick = () => applyGalleryBg(+b.dataset.bgg));
    const bgc = q('#pe-bgg-clear'); if (bgc) bgc.onclick = clearGalleryBg;
    const vs = q('#pe-ver-save'); if (vs) vs.onclick = saveVersionAs;
    // Sama aðgerð og „＋ Vista núverandi útlit sem…" neðst í Útgáfur-spjaldinu,
    // en sýnileg í toolbarnum: aðgerðin VAR til, hún fannst bara aldrei ofan í
    // samanbrotnu spjaldi (Agnar 26.08: „Engin skýr Vista síðu-aðgerð").
    const sp = q('#pe-savepage'); if (sp) sp.onclick = saveVersionAs;
    const saa = q('#pe-save-as-app'); if (saa) saa.onclick = () => { saveAsAppToOpp(); };
    qa('[data-ver-go]').forEach(b => b.onclick = () => activateVersion(+b.dataset.verGo));
    qa('[data-ver-del]').forEach(b => b.onclick = () => deleteVersion(+b.dataset.verDel));
    qa('[data-lk-open]').forEach(b => b.onclick = () => linkGo(+b.dataset.lkOpen, ''));
    qa('[data-lk-go]').forEach(b => b.onclick = () => { const inp = q('[data-lk-q="' + b.dataset.lkGo + '"]'); linkGo(+b.dataset.lkGo, inp ? inp.value : ''); });
    qa('[data-lk-q]').forEach(inp => inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); linkGo(+inp.dataset.lkQ, inp.value); } }));
    qa('[data-lk-place]').forEach(b => b.onclick = () => placeLink(+b.dataset.lkPlace));
    qa('[data-lk-delc]').forEach(b => b.onclick = () => deleteCustomLink(+b.dataset.lkDelc));
    const lkn = q('#pe-lk-new'); if (lkn) lkn.onclick = addCustomLink;
    qa('[data-zone]').forEach(b => b.onclick = () => pickZone(b.dataset.zone));
    const pp = q('#pe-parent'); if (pp) pp.onclick = () => {
      const par = target && target.parentElement;
      if (par && par !== document.body && par !== document.documentElement) {
        target = par; rememberTarget(par); highlight(par); setTimeout(hideHighlight, 900); renderPanel();
      }
    };
    const pt = q('#pe-pick-table'); if (pt) pt.onclick = () => {
      const tb = target && target.closest && target.closest('table');
      if (tb) { target = tb; rememberTarget(tb); extraTargets = []; highlight(tb); setTimeout(hideHighlight, 900); renderPanel(); }
    };
    const pk = q('#pe-pick'); if (pk) pk.onclick = () => {
      if (!picking) panelFull = false;
      setPicking(!picking);
    };
    const mu = q('#pe-multi'); if (mu) mu.onclick = () => {
      multiPick = !multiPick;
      if (multiPick && !picking) { panelFull = false; setPicking(true); }   // beint í val-ham
      if (!multiPick) extraTargets = [];
      renderPanel();
    };
    const up = q('#pe-unpick'); if (up) up.onclick = () => { target = null; targetSel = null; targetVid = null; extraTargets = []; hideHighlight(); renderPanel(); };
    const workspace = q('#pe-workspace');
    if (workspace) workspace.onclick = () => {
      const view = activeViewEl();
      if (!view) { toast('Opnaðu síðuna sem á að breyta.'); return; }
      target = view;
      rememberTarget(view);
      extraTargets = [];
      multiPick = false;
      setPicking(false);
      highlight(view);
      setTimeout(hideHighlight, 700);
    };
    const bg = q('#pe-bg'); if (bg) bg.onclick = pickBackground;
    const bgColor = q('#pe-bg-color');
    if (bgColor) bgColor.onchange = () => setGalleryBackground('Bakgrunnslitur', bgColor.value);
    qa('[data-zoom]').forEach(b => b.onclick = () => setZoom(+b.dataset.zoom));
    const rs = q('#pe-reset'); if (rs) rs.onclick = resetMenu;
    const un = q('#pe-undo'); if (un) un.onclick = undo;
    qa('[data-scope]').forEach(b => b.onclick = () => { scope = b.dataset.scope; renderPanel(); });
    qa('[data-match]').forEach(b => b.onclick = () => { matchMode = b.dataset.match; renderPanel(); });
    qa('[data-pe-vm]').forEach(b => b.onclick = e => {
      e.preventDefault(); e.stopPropagation();
      applyPeViewMode(b.dataset.peVm);
    });
    syncPeViewModeSeg();
    qa('[data-slider]').forEach(inp => inp.addEventListener('input', () => {
      const num = p.querySelector('[data-num="' + inp.dataset.slider + '"]'); if (num) num.value = inp.value;
      applySize(inp.dataset.slider, inp.dataset.unit, inp.value);
    }));
    qa('[data-num]').forEach(inp => inp.addEventListener('input', () => {
      const rng = p.querySelector('[data-slider="' + inp.dataset.num + '"]'); if (rng && inp.value !== '') rng.value = inp.value;
      if (inp.value !== '') applySize(inp.dataset.num, inp.dataset.unit, inp.value);
    }));
    qa('[data-color]').forEach(inp => inp.addEventListener('input', () => {
      if (inp.dataset.color === 'border-color') setDecl('border-style', 'solid');
      if (inp.dataset.color === 'color') clearTextFx();
      setDecl(inp.dataset.color, inp.value);
    }));
    qa('[data-clear]').forEach(b => b.onclick = () => { if (b.dataset.clear === 'color') clearTextFx(); setDecl(b.dataset.clear, ''); renderPanel(); });
    qa('[data-textfx]').forEach(b => b.onclick = () => { if (!target) { toast('Veldu hlut fyrst (🎯 Velja)'); return; } if (b.dataset.textfx === 'x') { snapshot(); clearTextFx(); setDecl('color', ''); renderPanel(); return; } applyPreset(textFxDecls(+b.dataset.textfx)); });
    qa('[data-grad]').forEach(inp => inp.addEventListener('input', setGradient));
    const fs = q('[data-font]'); if (fs) fs.onchange = () => setDecl('font-family', fs.value === '(sjálfgefið)' ? '' : fs.value);
    qa('[data-preset]').forEach(b => b.onclick = () => { const p = b.dataset.preset.split('-'); const g = PRESET_GROUPS[+p[0]]; if (g && g.items[+p[1]]) applyPreset(g.items[+p[1]][1]); });
    const favBtn = q('#pe-fav'); if (favBtn) favBtn.onclick = (e) => { e.preventDefault(); e.stopPropagation(); saveFavorite(); };
    const pm = q('#pe-preset-more'); if (pm) pm.onclick = () => { showAllPresets = true; renderPanel(); };
    const pl = q('#pe-preset-less'); if (pl) pl.onclick = () => { showAllPresets = false; renderPanel(); };
    const bm = q('#pe-bg-more'); if (bm) bm.onclick = () => { showAllBg = true; renderPanel(); };
    const bl = q('#pe-bg-less'); if (bl) bl.onclick = () => { showAllBg = false; renderPanel(); };
    qa('[data-fav]').forEach(b => b.onclick = () => { const f = (state.favs || [])[+b.dataset.fav]; if (f) applyPreset(f.d); });
    qa('[data-favdel]').forEach(b => b.onclick = (e) => { e.stopPropagation(); deleteFavorite(+b.dataset.favdel); });
  }

  function resetMenu() {
    const vid = target ? viewIdOf(target) : null;
    const opts = [];
    if (target) opts.push('1 = þennan hlut');
    opts.push('2 = þessa síðu' + (vid ? ' (' + vid + ')' : ''));
    opts.push('3 = ALLT (öll útlit)');
    const ans = prompt('Resetta útlit:\n' + opts.join('\n') + '\n\nSláðu inn 1, 2 eða 3:', target ? '1' : '2');
    snapshot();
    if (ans === '1' && target) {
      const sel = relSelector(target, matchMode === 'many'), scp = targetScope();
      state.rules = state.rules.filter(r => !(r.sel === sel && r.scope === scp));
    } else if (ans === '2') {
      const cur = activeViewEl() || target && target.closest('.view');
      const id = (cur && cur.id) || vid;
      if (id) { state.rules = state.rules.filter(r => r.scope !== id); if (state.bg.pages) delete state.bg.pages[id]; }
    } else if (ans === '3') {
      if (!confirm('Eyða ÖLLUM útlits-breytingum á öllum síðum?')) return;
      state = { rules: [], bg: { all: null, pages: {} } };
    } else { undoStack.pop(); return; }
    persist(); renderPanel();
  }

  // 2026-08-05 (hraða-úttekt): bakgrunnsmyndin var lesin sem base64 data-URL og
  // geymd INNI Í stillingunum — ein 179 kB PNG þýddi 179 kB aukalega í hverri
  // einustu opnun appsins, á öllum tækjum. Myndin fer nú í Supabase Storage og
  // aðeins slóðin geymist (vafrinn cachar hana þá líka). Data-URL er notað sem
  // varaleið ef Storage svarar ekki, svo aðgerðin klikkar aldrei.
  const BG_BUCKET = 'utlit';

  async function uploadBg(f) {
    const SB = (window.DB && DB.sb) || null;
    if (!SB || !SB.storage) return null;
    try {
      const ext = (f.name.match(/\.[a-z0-9]+$/i) || ['.png'])[0].toLowerCase();
      const path = 'bakgrunnur/' + Date.now() + '-' + Math.random().toString(36).slice(2, 7) + ext;
      const up = await SB.storage.from(BG_BUCKET).upload(path, f, {
        upsert: false, contentType: f.type || 'image/png', cacheControl: '31536000'
      });
      if (up.error) return null;
      const pub = SB.storage.from(BG_BUCKET).getPublicUrl(path);
      return (pub && pub.data && pub.data.publicUrl) || null;
    } catch (_) { return null; }
  }

  function pickBackground() {
    const id = backgroundTarget();
    if (!id) return;
    const draft = workingLook;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async () => {
      const file = input.files[0];
      if (!file) return;
      const canApply = () => draft === workingLook && (!draft || (draft.showing && !draft.publishing));
      if (!canApply()) return;
      toast('Hleð upp bakgrunni…');
      let url = await uploadBg(file);
      if (!url) {
        url = await new Promise(resolve => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => resolve(null);
          reader.readAsDataURL(file);
        });
      }
      if (!canApply()) return;
      if (!url) { toast('Tókst ekki að lesa myndina.'); return; }
      setBackground(id, url);
      toast(draft ? 'Bakgrunnsmynd sett í vinnudrög.' : 'Bakgrunnsmynd sett á vinnusvæðið.');
    };
    input.click();
  }

  // ── element picking ─────────────────────────────────────────────────────────
  function setPicking(on) {
    picking = on;
    if (!on) pendingKitPart = null;
    document.body.classList.toggle('pe-picking', on);
    try {
      const fd = frameDoc();
      if (fd && fd.body) fd.body.classList.toggle('pe-picking', on);
    } catch (_) {}
    if (!on) hideHighlight();
    renderPanel();
  }
  function insideEditor(el) {
    if (!el || !el.closest) return false;
    if (el.closest('#' + PANEL_ID) || el.closest('#' + BTN_ID)) return true;
    if (el.id === HL_ID || el.id === HL_ID + '-lbl') return true;
    // Overlay-króm (stika, ritill) er ekki málað — en iframe-efnið ER.
    if (el.ownerDocument === document && el.closest('#_devframe-overlay') && el.tagName !== 'IFRAME')
      return true;
    return false;
  }
  // Mannamál um hlutinn — birt á merkimiða við bendilinn og í val-röndinni
  // („gera betur augljóst hvað maður er að fara velja", Agnar 26.08).
  function friendlyName(el) {
    try {
      const t = el.tagName;
      if (t === 'TABLE') return '📊 Tafla í heild';
      if (t === 'TR') return 'Röð í töflu';
      if (t === 'TH') return 'Töfluhaus (dálkur)';
      if (t === 'TD') return 'Reitur í töflu';
      if (t === 'BUTTON') return 'Hnappur';
      if (t === 'A') return 'Tengill / hnappur';
      if (t === 'INPUT' || t === 'SELECT' || t === 'TEXTAREA') return 'Innsláttarreitur';
      if (/^H[1-6]$/.test(t)) return 'Fyrirsögn';
      if (t === 'IMG' || t === 'svg' || (el.closest && el.closest('svg'))) return 'Mynd / tákn';
      if (el.classList.contains('topbar')) return '☰ Hliðarstikan (valmynd)';
      if (el.classList.contains('view')) return '🗔 Síðan öll';
      if (el.classList.contains('data-table-wrap') || el.classList.contains('thm')) return 'Töflu-ramminn';
      const txt = (el.textContent || '').trim();
      if (txt && txt.length < 30 && !el.children.length) return 'Texti: „' + txt.slice(0, 26) + '"';
      return 'Box / svæði';
    } catch (_) { return 'Hlutur'; }
  }
  function highlight(el) {
    let h = document.getElementById(HL_ID);
    if (!h) { h = document.createElement('div'); h.id = HL_ID; document.body.appendChild(h); }
    let r = el.getBoundingClientRect();
    try {
      if (el.ownerDocument && el.ownerDocument !== document) {
        const f = frameEl();
        if (f) {
          const ir = f.getBoundingClientRect();
          const sx = f.clientWidth ? ir.width / f.clientWidth : 1;
          const sy = f.clientHeight ? ir.height / f.clientHeight : 1;
          r = { left: ir.left + r.left * sx, top: ir.top + r.top * sy, width: r.width * sx, height: r.height * sy };
        }
      }
    } catch (_) {}
    h.style.display = 'block'; h.style.left = r.left + 'px'; h.style.top = r.top + 'px'; h.style.width = r.width + 'px'; h.style.height = r.height + 'px';
    let l = document.getElementById(HL_ID + '-lbl');
    if (!l) {
      l = document.createElement('div'); l.id = HL_ID + '-lbl';
      l.style.cssText = 'position:fixed;z-index:99997;pointer-events:none;background:#0f172a;color:#fff;font:700 11.5px \'IBM Plex Sans\',-apple-system,\'Segoe UI\',sans-serif;padding:3px 9px;border-radius:7px;box-shadow:0 4px 12px rgba(0,0,0,.35);white-space:nowrap';
      document.body.appendChild(l);
    }
    l.textContent = friendlyName(el);
    l.style.display = 'block';
    l.style.left = Math.max(4, r.left) + 'px';
    l.style.top = (r.top > 26 ? r.top - 24 : r.top + 4) + 'px';
  }
  function hideHighlight() {
    const h = document.getElementById(HL_ID); if (h) h.style.display = 'none';
    const l = document.getElementById(HL_ID + '-lbl'); if (l) l.style.display = 'none';
  }
  function onMove(e) { if (!picking) return; const el = e.target; if (!el || insideEditor(el)) { hideHighlight(); return; } highlight(el); }
  function onPick(e) {
    if (!picking) return; const el = e.target; if (!el || insideEditor(el)) return;
    e.preventDefault(); e.stopPropagation();
    if (multiPick && target && el !== target) {
      // „Velja marga": smellur BÆTIR VIÐ (eða fjarlægir ef sami hlutur aftur).
      const i = extraTargets.indexOf(el);
      if (i >= 0) extraTargets.splice(i, 1); else extraTargets.push(el);
      highlight(el); setTimeout(hideHighlight, 500);
      renderPanel();   // picking helst Á — hægt að smella áfram
      return;
    }
    target = el; rememberTarget(el);
    const kitPart = pendingKitPart;
    if (kitPart) applyPreset(kitPart.style);
    if (!multiPick) setPicking(false);
    // keep the highlight on the chosen element briefly
    highlight(el); setTimeout(hideHighlight, 700);
    renderPanel();
  }

  // ── panel open/close ────────────────────────────────────────────────────────
  // 🎨 in a ?devframe= child asks the parent overlay to open 262 in
  // #_devframe-editor (same pattern as 318 Hönnunarhamur + 320).
  function isPhoneHardware() {
    try { return document.documentElement.classList.contains('slokk-phone-dev'); } catch (_) { return false; }
  }
  function isNativePhoneViewport() {
    if (isPhoneHardware()) return true;
    try { return window.innerWidth <= 430 && window.innerHeight <= 920 && window.parent === window; } catch (_) { return false; }
  }
  function askParentToggle() {
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: PE_FRAME_MSG }, location.origin);
        return true;
      }
    } catch (_) {}
    return false;
  }
  function openDeviceFrameForEditor() {
    if (document.getElementById('_devframe-editor')) return false;
    if (isNativePhoneViewport()) return false;
    const df = window.SlokkDevFrame;
    if (!df || typeof df.open !== 'function') return false;
    const vm = document.documentElement.getAttribute('data-viewmode') || '';
    const app = !!(document.body && document.body.classList.contains('appmode'));
    if (vm !== 'mobile' && vm !== 'table' && !app) return false;
    df.open(vm === 'table' ? 'tafla' : 'simi');
    return true;
  }
  function openPanel() {
    if (IN_DEVFRAME) { askParentToggle(); return; }
    if (document.getElementById(PANEL_ID)) return;
    if (openDeviceFrameForEditor()) {
      // df.open() → notifyEditor → syncFrame → openPanel (panel now in host)
      if (document.getElementById(PANEL_ID)) return;
    }
    injectStyles();
    preferDesktopDock();
    const p = document.createElement('div'); p.id = PANEL_ID;
    const host = document.getElementById('_devframe-editor');
    if (host) { p.classList.add('pe-framed', 'pe-side'); host.appendChild(p); }
    else document.body.appendChild(p);
    renderPanel();
    renderPageLinks(true);   // ✕ og dráttur kvikna á link-tökkunum
    bindFramePaint();
  }
  function closePanel() {
    if (workingLook?.publishing) return;
    showWorkingLook(false);
    const p = document.getElementById(PANEL_ID); if (p) p.remove();
    panelFull = false;
    setPicking(false); hideHighlight();
    syncDeskChrome(null);
    renderPageLinks(true);   // ✕ hverfur og takkarnir læsast á sínum stað
  }
  // SlokkDevFrame (#772): ritillinn situr UTAN iframe í #_devframe-editor.
  // Live-málning verður að elta iframe-skjalið (load/SPA) — annars málar
  // Stílstjórinn bara dimmda hub-inn bak við rammann.
  let _framePickDoc = null;
  function unbindFramePick() {
    if (!_framePickDoc) return;
    try {
      _framePickDoc.removeEventListener('mousemove', onMove, true);
      _framePickDoc.removeEventListener('click', onPick, true);
    } catch (_) {}
    _framePickDoc = null;
  }
  function bindFramePaint() {
    const fd = frameDoc();
    if (_framePickDoc && _framePickDoc !== fd) unbindFramePick();
    if (fd && fd !== document && fd !== _framePickDoc) {
      _framePickDoc = fd;
      try {
        fd.addEventListener('mousemove', onMove, true);
        fd.addEventListener('click', onPick, true);
        if (!fd.getElementById('_pe-pick-css')) {
          const s = fd.createElement('style');
          s.id = '_pe-pick-css';
          s.textContent = 'body.pe-picking *{cursor:crosshair !important}';
          (fd.head || fd.documentElement).appendChild(s);
        }
        if (picking && fd.body) fd.body.classList.add('pe-picking');
      } catch (_) {}
    }
    applyCss();
    applyZones();
    try { if (window.TableLook && typeof TableLook.paint === 'function') TableLook.paint(); } catch (_) {}
  }
  function syncFrame() {
    if (IN_DEVFRAME) return;
    const host = document.getElementById('_devframe-editor');
    let p = document.getElementById(PANEL_ID);
    if (!host) {
      unbindFramePick();
      if (p && p.classList.contains('pe-framed')) {
        p.classList.remove('pe-framed');
        p.style.width = dock === 'side' ? (_sideW + 'px') : '';
        document.body.appendChild(p);
        renderPanel();
      }
      applyCss();
      return;
    }
    if (!p) {
      openPanel();
      p = document.getElementById(PANEL_ID);
    }
    if (!p) { bindFramePaint(); return; }
    p.classList.add('pe-framed', 'pe-side');
    p.style.width = '';
    if (p.parentNode !== host) host.appendChild(p);
    renderPanel();
    bindFramePaint();
  }
  function togglePanel() {
    if (IN_DEVFRAME) { askParentToggle(); return; }
    if (document.getElementById(PANEL_ID)) closePanel();
    else openPanel();
  }

  // ── quiet paint-palette activator in the Brunastál banner ──────────────────
  // Same open path as before: click → togglePanel() → PageEditor panel (#_pe-panel).
  // Lives in .bb-face immediately BEFORE .bb-rightwrap (clock), AFTER the
  // Sími/Tafla/Skjár toggle (166 inserts itself before #_pe-btn). Not inside
  // .bb-rightwrap — 314/mobile.css hide that wrap in Sími-ham.
  function paletteIconHtml() {
    // Material-style palette silhouette — quiet, no emoji, matches banner amber.
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">'
      + '<path fill="currentColor" d="M12 2C6.49 2 2 6.49 2 12s4.49 10 10 10c.83 0 1.5-.67 1.5-1.5 0-.39-.15-.74-.4-1.02-.23-.27-.35-.61-.35-.98 0-.83.67-1.5 1.5-1.5H16c3.31 0 6-2.69 6-6 0-4.96-4.49-9-10-9zm-5.5 9c-.83 0-1.5-.67-1.5-1.5S5.67 8 6.5 8s1.5.67 1.5 1.5S7.33 11 6.5 11zm3-4C8.67 7 8 6.33 8 5.5S8.67 4 9.5 4s1.5.67 1.5 1.5S10.33 7 9.5 7zm5 0c-.83 0-1.5-.67-1.5-1.5S13.67 4 14.5 4s1.5.67 1.5 1.5S15.33 7 14.5 7zm3 4c-.83 0-1.5-.67-1.5-1.5S16.67 8 17.5 8s1.5.67 1.5 1.5-.67 1.5-1.5 1.5z"/>'
      + '</svg>';
  }
  function placeBannerBtn(b, face, rightwrap) {
    if (rightwrap) face.insertBefore(b, rightwrap);
    else face.appendChild(b);
  }
  function ensureBtn() {
    injectStyles();
    const face = document.querySelector('#bstal-banner .bb-face');
    const rightwrap = document.querySelector('#bstal-banner .bb-rightwrap');
    const wanted = face ? 'banner' : 'float';
    let b = document.getElementById(BTN_ID);
    if (b && b.dataset.spot === wanted) {
      // Banner rebuilt / viewmode re-ordered — keep us just before the clock wrap.
      if (wanted === 'banner' && (b.parentNode !== face || (rightwrap && b.nextElementSibling !== rightwrap))) {
        placeBannerBtn(b, face, rightwrap);
      }
      return;
    }
    if (b) b.remove();
    b = document.createElement('button');
    b.id = BTN_ID;
    b.type = 'button';
    b.dataset.spot = wanted;
    b.title = 'Stílstjóri — stilla útlit (litir, letur, stærðir, bakgrunnur)';
    b.setAttribute('aria-label', 'Stílstjóri');
    b.innerHTML = paletteIconHtml();
    b.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      if (IN_DEVFRAME) { askParentToggle(); return; }
      togglePanel();
    });
    if (wanted === 'banner') {
      placeBannerBtn(b, face, rightwrap);
    } else {
      // Quiet fallback only when the banner face is gone — not a second big 🎨.
      b.className = '_pe-float';
      document.body.appendChild(b);
    }
  }

  // 14.10.2026 (hopp á síma, mælt): svæðisstillingarnar voru aðeins settar í næstu umferð á eftir borðaskiptum
  // (hashchange + 140 ms eða 1,5 s púlsinn). Vafrinn málaði borðið fyrst í sjálfgefnu útliti — Afgreiðslan í Skjár/
  // Tafla-ham á síma endurraðaði dálkunum eftir fyrsta ramma (CLS 0,57). Nú í sama verki og borðið skiptir; hinar
  // leiðirnar standa áfram sem bakvörður. Einingarbreyta, svo vafningur annarra yfir þennan veldur ekki tvöföldun.
  let _svVafid = false;
  function vefjaSwitchView() {
    if (_svVafid) return;
    if (!window.App || typeof App.switchView !== 'function') { if ((vefjaSwitchView._n = (vefjaSwitchView._n || 0) + 1) < 40) setTimeout(vefjaSwitchView, 250); return; }
    _svVafid = true;
    const o = App.switchView;
    const w = function () { const r = o.apply(this, arguments); try { applyZones(); } catch (_) {} return r; };
    // Merki innri vafninga (__appZoom333, __djupdvali465 …) fylgja með — annars vefja þeir aftur í næstu tilraun.
    Object.keys(o).forEach(k => { try { w[k] = o[k]; } catch (_) {} });
    App.switchView = w;
  }

  function boot() {
    loadState(); applyCss();
    vefjaSwitchView();
    if (IN_DEVFRAME) {
      applyZones();
      // 17.09.2026 yfirferð: þögnin er RÉTT — þetta er skráning á áhorfanda.
      // Bregðist hún uppfærist forskoðunin ekki sjálfkrafa; ekkert vistast og
      // ekkert glatast, og næsta hleðsla les réttu stillingarnar hvort sem er.
      try { if (window.AppSettings && AppSettings.onChange) AppSettings.onChange(() => { loadState(); applyCss(); applyZones(); }); } catch (_) {}
      window.addEventListener('hashchange', () => setTimeout(applyZones, 140));
      document.addEventListener('slokk-viewmode', () => setTimeout(applyZones, 60));
    document.addEventListener('slokk-viewmode', ev => {
      try { syncPeViewModeSeg(ev && ev.detail); } catch (_) {}
    });
      // 13.10.2026 (afköst í kyrrstöðu): umferð sleppt ef DOM-ið hefur ekkert breyst síðan síðast (252 DomKynslod). Stillingabreyting kallar beint.
      setInterval(() => { if (window.DomKynslod && !DomKynslod.breytt('262:svaedi')) return; applyZones(); }, 1500);
      // 🎨 stays in the phone banner; click asks the parent to open 262
      // beside the device instead of filling the iframe.
      ensureBtn();
      let _peBtnT = null;
      const obs = new MutationObserver(() => {
        clearTimeout(_peBtnT);
        _peBtnT = setTimeout(ensureBtn, 150);
      });
      obs.observe(document.body, { childList: true, subtree: true });
      [400, 1200, 3000].forEach(ms => setTimeout(ensureBtn, ms));
      document.addEventListener('slokk-viewmode', () => setTimeout(ensureBtn, 60));
      return;
    }
    // 17.09.2026 yfirferð: þögnin er RÉTT — skilaboðaviðtakandi sem hunsar allt
    // sem hann kannast ekki við. Ekkert vistast; villa hér má ekki fella síðuna.
    window.addEventListener('message', function (e) {
      try {
        if (e.origin !== location.origin) return;
        if (!e.data || e.data.type !== PE_FRAME_MSG) return;
        togglePanel();
      } catch (_) {}
    });
    ensureBtn();
    let _peBtnT = null;
    const obs = new MutationObserver(() => {
      clearTimeout(_peBtnT);
      _peBtnT = setTimeout(ensureBtn, 150);
    });
    obs.observe(document.body, { childList: true, subtree: true });
    [400, 1200, 3000].forEach(ms => setTimeout(ensureBtn, ms));
    document.addEventListener('slokk-viewmode', () => setTimeout(ensureBtn, 60));
    document.addEventListener('mousemove', onMove, true);
    document.addEventListener('click', onPick, true);
    // re-hydrate overrides once settings sync from the DB
    try { if (window.AppSettings && AppSettings.onChange) AppSettings.onChange(() => { if (ownChangeInFlight()) { applyCss(); return; } loadState(); applyCss(); renderPageLinks(true); applyZones(); }); } catch (_) {}
    // Svæða-stillingarnar (bannerhæð, faldar síur, KPI-spjöld) sitja á DOM-inu
    // sjálfu, ekki í CSS-reglunum — þær þarf því að keyra aftur í hvert sinn sem
    // síða er teiknuð upp á nýtt. Ódýrt: hvert spjald hættir strax ef ekkert
    // er stillt fyrir virku síðuna.
    applyZones();
    window.addEventListener('hashchange', () => setTimeout(applyZones, 140));
    document.addEventListener('slokk-viewmode', () => setTimeout(applyZones, 60));
    // 13.10.2026 (afköst í kyrrstöðu): umferð sleppt ef DOM-ið hefur ekkert breyst síðan síðast (252 DomKynslod). Stillingabreyting kallar beint.
    setInterval(() => { if (window.DomKynslod && !DomKynslod.breytt('262:svaedi')) return; applyZones(); }, 1500);
    window.addEventListener('scroll', () => { if (picking) hideHighlight(); }, true);
    // link-takkar á síðum: teikna við ræsingu og elta síðu-skipti
    renderPageLinks(true);
    // Skrun: capture=true því scroll BOBLAR EKKI — atburðurinn frá `.view`
    // (raunverulega skrun-gámnum, sjá plScrollHost) næst aðeins í niðurleið.
    document.addEventListener('scroll', plSyncScroll, { capture: true, passive: true });
    window.addEventListener('hashchange', () => setTimeout(() => renderPageLinks(true), 120));
    // Snúningur/stærðarbreyting: dregnir takkar eru geymdir sem hlutfall, svo
    // teiknum upp á nýtt til að klemma þá aftur inn í gluggann.
    window.addEventListener('resize', () => { clearTimeout(_plRz); _plRz = setTimeout(() => renderPageLinks(true), 180); });
    document.addEventListener('slokk-viewmode', () => renderPageLinks(true));
    // 2026-08-29 (Agnar: „sést alltaf í kanski eina sekúndu ennþá þegar maður
    // skiptir um síðu"). Ástæðan: síðuskipti í þessu appi eru EKKI alltaf
    // hashchange — flestar sýnir skipta bara um .active-klasann. Þá tók ekkert
    // eftir skiptunum fyrr en 2 sekúndna pollið kom næst, og takki gömlu
    // síðunnar sat eftir á meðan. Fylgjumst því með klasanum sjálfum og
    // teiknum um leið og hann breytist.
    try {
      const vObs = new MutationObserver(() => renderPageLinks(false));
      document.querySelectorAll('.view').forEach(v => vObs.observe(v, { attributes: true, attributeFilter: ['class'] }));
      // Sýnir sem bætast við eftir á (lazy-teiknaðar síður) fá sama fylgjara.
      new MutationObserver(muts => {
        muts.forEach(m => (m.addedNodes || []).forEach(n => {
          if (n.nodeType === 1 && n.classList && n.classList.contains('view')) {
            vObs.observe(n, { attributes: true, attributeFilter: ['class'] });
          }
        }));
      }).observe(document.body, { childList: true, subtree: true });
    } catch (_) {}
    setInterval(() => renderPageLinks(false), 2000);   // bakvörður ef fylgjarinn missir af
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  window.PageEditor = {
    open: openPanel, close: closePanel, toggle: togglePanel,
    reset: () => { state = { rules: [], bg: { all: null, pages: {} }, zones: {} }; persist(); },
    // ── Verkfæraspjöld svæðanna (v2) ────────────────────────────────────────
    // Skráðu spjald á svæði úr ZONES ('haus' | 'kpi' | 'siur' | 'tafla' |
    // 'valmynd'). `render(cfg, api)` skilar HTML, `wire(root, cfg, api)` tengir
    // það. Stillingarnar (`cfg`) eru geymdar per síðu inni í page_editor_v1_json
    // — þær samstillast því milli tækja og fylgja „Vista síðu"/Útgáfum.
    registerCard: (id, impl) => {
      if (!id || !impl) return;
      cards[id] = impl;
      if (document.getElementById(PANEL_ID)) renderPanel();
    },
    // Lesa/skrifa svæðis-stillingar utan frá (t.d. úr applier sem keyrir á
    // síðunni sjálfri, án þess að panellinn sé opinn).
    // Valinn hlutur — svo spjöld geti boðið „bara þennan" gildissvið.
    target: () => target,
    zoneCfg: (id, vid) => zoneCfg(id, vid),
    setZoneCfg: (id, patch) => setZoneCfg(id, patch),
    applyZones: applyZones,
    // Teikna panelinn upp á nýtt án þess að loka honum — fyrir spjöld sem
    // skrifa í aðra geymslu (t.d. TableLook) og þurfa svo að sýna nýja stöðu.
    refresh: () => { if (document.getElementById(PANEL_ID)) renderPanel(); },
    syncFrame,
    // Fyrir hjálpar-patcha (321-toflunet o.fl.): skrifa/lesa staka decl á reglu
    // með eigin selector — sama farvegur og allt annað (snapshot + persist +
    // AppSettings-sync), svo breytingakerfið helst eitt.
    upsertDecl: (scp, sel, prop, val) => {
      snapshot();
      const r = ruleFor(sel, scp, true); if (!r) return;
      if (val == null || val === '') delete r.decls[prop]; else r.decls[prop] = val;
      persist(); renderPanel();
    },
    readDecl: (scp, sel, prop) => {
      const r = state.rules.find(x => x.sel === sel && x.scope === scp);
      return r && r.decls ? (r.decls[prop] || null) : null;
    },
    clearRule: (scp, sel) => {
      const i = state.rules.findIndex(x => x.sel === sel && x.scope === scp);
      if (i >= 0) { snapshot(); state.rules.splice(i, 1); persist(); renderPanel(); }
    }
  };
  console.log('[patch-262] Stílstjóri (page editor) installed');
})();
