/* ============================================================================================================
 * 565 — MORGUNSKÝRSLA (16.12.2026)
 *
 * Agnar 16.12.2026 (skjáskot af Checklista 3): „geturðu fundið checklist 3 … og sett það sem er inní honum í popup box á
 * þjónustuborðinu Agnar. Er að púsla saman daily report sem á að fara inn í factcheck scheduler sem er alltaf gerð á
 * hverjum morgni." Síðasta atriði listans sagði það sama: „Færa þetta verkferli í annan lista á þjónustuborði".
 *
 * Listinn var skrifaður 16.12 kl. 01:07–01:25 í Checklista 3 á borði Binna og afritaður hingað óbreyttur (17 atriði).
 * Checklisti 3 er ósnertur — hann er á borði annars starfsmanns. Atriðið „Færa þetta verkferli …" fylgdi ekki, það er þetta.
 *
 * GÖGN: AppSettings `morgunskyrsla` = { atridi: [{ id, t }], uppruni, skrad: { af, at } }. SÉR lykill, ekki inni í
 * skipulagsbord, svo morgunkeyrsla geti lesið hann beint:
 *     select settings -> 'morgunskyrsla' -> 'atridi' from app_settings where id = 1;
 * Fylkið er skrifað heilt í hvert sinn (deepMerge sameinar ekki fylki — sama og checklistarnir í 368).
 *
 * OPNAST úr Stjórnstöð (553, hnappurinn „Morgunskýrsla" í flipastikunni) og með window.Morgunskyrsla.opna().
 * Glugginn býr í document.body, utan skuggatrés borðsins: endurteikning borðsins (368 render) snertir hann aldrei á meðan
 * skrifað er (regla STÖÐUGT VIÐMÓT). Listinn er aðeins endurteiknaður við færslu, viðbót og fjarlægingu — aldrei í innslætti.
 * SVÖR (16.12.2026, sama dag): Ráðgjafinn — morgungreiningin kl. 06:45 (_radgjafinn.cjs) — les listann og svarar hverju
 * atriði, mælt eða ómælt; svarið birtist undir atriðinu (lesið úr /api/radgjafinn, parað eftir atridi_id).
 * Próf: test/morgunskyrsla.test.cjs (glugginn) og test/radgjafinn.test.cjs (svörin)
 * ============================================================================================================ */
(() => {
  if (window.Morgunskyrsla) return;

  const LYKILL = 'morgunskyrsla';
  const BID_MS = 1200;          // vistað eftir þessa kyrrð í innslætti (og alltaf þegar reiturinn missir fókus)
  const AFTUR_MS = 10000;       // „Afturkalla" stendur svo lengi eftir að atriði er fjarlægt
  const S = { opin: false, rot: null, cache: null, svor: null, keyrsla: null, drog: {}, tif: {}, vistar: 0, villa: false, sidast: null, aftur: null, skilabod: null, opnari: null, flaedi: '' };

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const P = (k) => { try { return (window.AppSettings && AppSettings.path) ? AppSettings.path(k) : null; } catch (_) { return null; } };
  const nafn = () => { try { return (window.BordStarfsmadur && BordStarfsmadur.get()) || 'Agnar'; } catch (_) { return 'Agnar'; } };
  const nyttId = () => 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  // Klukka reiknuð sjálf: toLocaleString('is-IS') getur fallið í en-US snið.
  const klukka = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const dagur = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0'); };

  /* ── svör morgunkeyrslunnar (16.12.2026, Agnar: „Kanski sameina þetta morgun greiningunni sem er í gangi") ──────────
   * Ráðgjafinn (_radgjafinn.cjs, kl. 06:45) les listann og svarar hverju atriði: „mælt" (með heimild úr gögnunum) eða
   * „ómælt" (hvað vantar). Svörin eru lesin úr /api/radgjafinn við hverja opnun og pöruð á atriði eftir atridi_id, svo
   * færsla í listanum ruglar þeim ekki. Svarreitirnir eru fylltir á staðnum — listinn er ekki endurteiknaður. */
  const LES = '/api/radgjafinn';
  const MERKI = { 'mælt': ['m-maelt', 'Mælt'], 'ómælt': ['m-omaelt', 'Ómælt'] };
  function svarInnihald(id) {
    const x = S.svor && S.svor.get(String(id));
    if (!x) return '';
    const m = MERKI[x.stada] || MERKI['ómælt'];
    return '<span class="mskr-merki ' + m[0] + '">' + m[1] + '</span>' + esc(x.texti || '');
  }
  function keyrslaTeikna() {
    const el = S.rot && S.rot.querySelector('.mskr-keyrsla');
    if (!el) return;
    const k = S.keyrsla || {};
    let t = '';
    if (k.stada === 'saekir') t = 'Sæki svör morgunkeyrslunnar…';
    else if (k.stada === 'ok') t = 'Morgunkeyrslan ' + dagur(k.skrifad_at) + ' kl. ' + klukka(k.skrifad_at) + ': ' + k.maelt + ' mæld · ' + k.omaelt +
      ' ómæld. Ómælt = gögn morgunkeyrslunnar ná ekki til atriðisins enn.';
    else if (k.stada === 'ekkert') t = 'Morgunkeyrslan (Ráðgjafinn kl. 06:45) svarar listanum frá og með næsta morgni.';
    else if (k.stada === 'villa') t = 'Náði ekki í svör morgunkeyrslunnar (' + k.villa + ').';
    el.textContent = t;
  }
  function svorTeikna() {
    if (!S.rot) return;
    S.rot.querySelectorAll('[data-svar-for]').forEach((p) => { const h = svarInnihald(p.dataset.svarFor); if (p.innerHTML !== h) p.innerHTML = h; });
  }
  async function saekjaSvor(prufa) {
    S.svor = null; S.keyrsla = { stada: 'saekir' };
    keyrslaTeikna();
    try {
      const r = await fetch(LES + (prufa ? '?prufa=1' : ''), { credentials: 'same-origin', cache: 'no-store' });
      if (!r.ok) throw new Error('svar ' + r.status);
      const d = await r.json();
      const n = d && d.nyjast, l = n && Array.isArray(n.morgunskyrsla) ? n.morgunskyrsla : null;
      if (!l) S.keyrsla = { stada: 'ekkert' };
      else {
        S.svor = new Map(l.map((x) => [String(x.atridi_id), x]));
        S.keyrsla = { stada: 'ok', skrifad_at: n.skrifad_at, maelt: l.filter((x) => x.stada === 'mælt').length, omaelt: l.filter((x) => x.stada !== 'mælt').length };
      }
    } catch (e) { S.keyrsla = { stada: 'villa', villa: String((e && e.message) || e).slice(0, 80) }; }
    keyrslaTeikna();
    svorTeikna();
  }

  /* ── hrein föll (prófuð) ───────────────────────────────────────────────────────────────────────────────── */
  function hreinsa(v) {
    return Array.isArray(v) ? v.filter((x) => x && x.id != null && typeof x.t === 'string').map((x) => ({ id: String(x.id), t: x.t })) : [];
  }
  function faera(l, id, att) {
    const i = l.findIndex((x) => x.id === id), j = i + att;
    if (i < 0 || j < 0 || j >= l.length) return l;
    const n = l.slice();
    const [x] = n.splice(i, 1);
    n.splice(j, 0, x);
    return n;
  }
  function semTexti(l) { return l.map((x, i) => (i + 1) + '. ' + x.t.trim()).join('\n'); }

  /* ── gögn ──────────────────────────────────────────────────────────────────────────────────────────────── */
  function lesa() { return S.cache || hreinsa(P(LYKILL + '.atridi')); }
  // Listinn eins og hann stendur á skjánum: ósend drög innslátts eru tekin með.
  function medDrogum() { return lesa().map((x) => (S.drog[x.id] != null ? { id: x.id, t: S.drog[x.id] } : x)); }
  function hreinsaDrog() { Object.keys(S.tif).forEach((k) => clearTimeout(S.tif[k])); S.tif = {}; S.drog = {}; }

  function vista(listi) {
    S.cache = listi;
    S.vistar++; S.villa = false;
    stada();
    const skrad = { af: nafn(), at: new Date().toISOString() };
    return (async () => {
      let ok = false;
      try { ok = !!(window.AppSettings && AppSettings.save && await AppSettings.save({ [LYKILL]: { atridi: listi, skrad } })); } catch (_) {}
      S.vistar--;
      if (ok) { S.sidast = skrad.at; if (S.cache === listi) S.cache = null; }
      else S.villa = true;   // AppSettings.save setur misheppnuð skrif í biðröð og reynir aftur; S.cache heldur listanum á meðan
      stada();
      return ok;
    })();
  }
  // Textabreyting eins atriðis: vistuð úr drögunum ef hún breytir einhverju.
  function vistaTexta(id) {
    clearTimeout(S.tif[id]); delete S.tif[id];
    if (S.drog[id] == null) return;
    const t = S.drog[id], l = lesa(), x = l.find((y) => y.id === id);
    delete S.drog[id];
    if (!x || x.t === t) return;
    vista(l.map((y) => (y.id === id ? { id: y.id, t } : y)));
  }

  /* ── teikning ──────────────────────────────────────────────────────────────────────────────────────────── */
  function rodHtml(x, i, n) {
    const id = esc(x.id), nr = i + 1;
    return '<li class="mskr-r" data-id="' + id + '">' +
      '<span class="mskr-n" aria-hidden="true">' + nr + '</span>' +
      '<textarea class="mskr-t" rows="1" data-mskr="t" data-id="' + id + '" aria-label="Atriði ' + nr + '">' + esc(S.drog[x.id] != null ? S.drog[x.id] : x.t) + '</textarea>' +
      '<span class="mskr-a">' +
        '<button type="button" class="mskr-b" data-mskr="upp" data-id="' + id + '" aria-label="Færa atriði ' + nr + ' upp" title="Færa upp"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
        '<button type="button" class="mskr-b" data-mskr="nidur" data-id="' + id + '" aria-label="Færa atriði ' + nr + ' niður" title="Færa niður"' + (i === n - 1 ? ' disabled' : '') + '>↓</button>' +
        '<button type="button" class="mskr-b mskr-burt" data-mskr="eyda" data-id="' + id + '" aria-label="Fjarlægja atriði ' + nr + '" title="Fjarlægja">✕</button>' +
      '</span>' +
      '<p class="mskr-svar" data-svar-for="' + id + '">' + svarInnihald(x.id) + '</p></li>';
  }
  function staerd(ta) { if (!ta) return; ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; }
  function teiknaLista(fokus) {
    const r = S.rot; if (!r) return;
    const l = lesa(), ol = r.querySelector('.mskr-l');
    ol.innerHTML = l.length ? l.map((x, i) => rodHtml(x, i, l.length)).join('')
      : '<li class="mskr-tomt">Enginn liður enn — skrifaðu þann fyrsta hér að neðan.</li>';
    r.querySelector('[data-mskr-fj]').textContent = l.length + (l.length === 1 ? ' atriði' : ' atriði');
    ol.querySelectorAll('textarea').forEach(staerd);
    if (fokus) {
      const el = ol.querySelector('[data-mskr="' + fokus.a + '"][data-id="' + fokus.id + '"]:not(:disabled)') ||
        ol.querySelector('[data-mskr="' + (fokus.a === 'upp' ? 'nidur' : 'upp') + '"][data-id="' + fokus.id + '"]:not(:disabled)');
      if (el) el.focus();
    }
  }
  function stada() {
    const r = S.rot; if (!r) return;
    const st = r.querySelector('.mskr-st');
    let h = '';
    if (S.vistar > 0) h = 'Vistast…';
    else if (S.villa) h = '<span class="mskr-vill">Vistaðist ekki — í biðröð, reynt aftur sjálfkrafa.</span>';
    else if (S.aftur) h = 'Atriði fjarlægt. <button type="button" class="mskr-tengill" data-mskr="afturkalla">Afturkalla</button>';
    else if (S.skilabod) h = esc(S.skilabod);
    else if (S.sidast) h = 'Vistað kl. ' + klukka(S.sidast);
    if (st.innerHTML !== h) st.innerHTML = h;
  }
  function gluggiHtml() {
    const uppruni = P(LYKILL + '.uppruni');
    return '<div class="mskr-d" role="dialog" aria-modal="true" aria-labelledby="mskr-h" tabindex="-1">' +
      '<header class="mskr-haus"><div><h2 id="mskr-h">Morgunskýrsla</h2>' +
        '<p class="mskr-u">Það sem farið er yfir á hverjum morgni · <span data-mskr-fj></span></p></div>' +
        '<button type="button" class="mskr-x" data-mskr="loka" aria-label="Loka glugganum">✕</button></header>' +
      '<p class="mskr-skyr">Uppskriftin að daglegu skýrslunni, vistuð á þjóni. Morgungreiningin (Ráðgjafinn kl. 06:45) fer yfir hvert atriði og svarið birtist undir því.</p>' +
      '<p class="mskr-keyrsla" aria-live="polite"></p>' +
      '<ol class="mskr-l" aria-label="Atriði morgunskýrslunnar"></ol>' +
      '<div class="mskr-ny"><textarea rows="1" data-mskr="ny" placeholder="Nýtt atriði … Enter bætir við" aria-label="Nýtt atriði"></textarea>' +
        '<button type="button" class="mskr-pr" data-mskr="baeta">Bæta við</button></div>' +
      '<div class="mskr-fot"><span class="mskr-st" role="status" aria-live="polite"></span>' +
        '<button type="button" class="mskr-lit" data-mskr="afrita">Afrita lista</button>' +
        '<button type="button" class="mskr-lit" data-mskr="loka">Loka</button></div>' +
      (typeof uppruni === 'string' && uppruni ? '<p class="mskr-upp">' + esc(uppruni) + '</p>' : '') +
      '</div>';
  }

  /* ── aðgerðir ──────────────────────────────────────────────────────────────────────────────────────────── */
  function baeta() {
    const ny = S.rot && S.rot.querySelector('[data-mskr="ny"]');
    const t = ny ? ny.value.trim() : '';
    if (!t) { if (ny) ny.focus(); return; }
    const l = medDrogum().concat([{ id: nyttId(), t }]);
    hreinsaDrog(); S.aftur = null; S.skilabod = null;
    ny.value = ''; staerd(ny);
    vista(l);
    teiknaLista();
    const ol = S.rot.querySelector('.mskr-l'); ol.scrollTop = ol.scrollHeight;
    ny.focus();
  }
  function eyda(id) {
    const fyrir = medDrogum();
    if (!fyrir.some((x) => x.id === id)) return;
    hreinsaDrog(); S.skilabod = null;
    clearTimeout(S.afturTif);
    S.aftur = { listi: fyrir };
    S.afturTif = setTimeout(() => { S.aftur = null; stada(); }, AFTUR_MS);
    vista(fyrir.filter((x) => x.id !== id));
    teiknaLista();
    const ny = S.rot.querySelector('[data-mskr="ny"]'); if (ny) ny.focus();
  }
  function afturkalla() {
    if (!S.aftur) return;
    const l = S.aftur.listi;
    S.aftur = null; clearTimeout(S.afturTif);
    hreinsaDrog();
    vista(l);
    teiknaLista();
    const ny = S.rot.querySelector('[data-mskr="ny"]'); if (ny) ny.focus();   // Afturkalla-takkinn hverfur: fókusinn helst í glugganum
  }
  async function afrita() {
    const texti = semTexti(medDrogum());
    let ok = false;
    try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(texti); ok = true; } } catch (_) {}
    if (!ok) {
      try {
        const ta = document.createElement('textarea');
        ta.value = texti; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;top:0';
        document.body.appendChild(ta); ta.select(); ok = document.execCommand('copy'); ta.remove();
      } catch (_) {}
    }
    S.aftur = null;
    S.skilabod = ok ? 'Afritað — ' + medDrogum().length + ' atriði, númeruð.' : 'Tókst ekki að afrita á þessu tæki.';
    stada();
    clearTimeout(S.skilTif); S.skilTif = setTimeout(() => { S.skilabod = null; stada(); }, 5000);
  }

  function smellur(e) {
    const el = e.target.closest('[data-mskr]');
    if (!el) { if (e.target === S.rot) loka(); return; }   // smellt á myrka bakgrunninn
    const a = el.dataset.mskr, id = el.dataset.id;
    switch (a) {
      case 'loka': loka(); return;
      case 'baeta': baeta(); return;
      case 'afrita': afrita(); return;
      case 'afturkalla': afturkalla(); return;
      case 'eyda': eyda(id); return;
      case 'upp': case 'nidur': {
        const l = medDrogum(), n = faera(l, id, a === 'upp' ? -1 : 1);
        if (n === l) return;
        hreinsaDrog(); S.aftur = null;
        vista(n);
        teiknaLista({ a, id });
        return;
      }
      default: return;
    }
  }
  function innslattur(e) {
    const ta = e.target;
    if (!ta || ta.tagName !== 'TEXTAREA') return;
    staerd(ta);
    if (ta.dataset.mskr !== 't') return;
    const id = ta.dataset.id;
    S.drog[id] = ta.value;
    clearTimeout(S.tif[id]);
    S.tif[id] = setTimeout(() => vistaTexta(id), BID_MS);
  }
  function utFokus(e) {
    const ta = e.target;
    if (ta && ta.tagName === 'TEXTAREA' && ta.dataset.mskr === 't') vistaTexta(ta.dataset.id);
  }
  // Escape lokar hvar sem fókusinn er (líka á body eftir smell á takka sem hvarf) — hlustað á document meðan glugginn er opinn.
  function escDoc(e) { if (e.key === 'Escape' && S.opin) { e.preventDefault(); e.stopPropagation(); loka(); } }
  function lykill(e) {
    const ta = e.target;
    if (e.key === 'Enter' && !e.shiftKey && ta && ta.tagName === 'TEXTAREA' && !e.isComposing) {
      e.preventDefault();
      // Atriðin eru ein lína hvert (Shift+Enter leyfir línubil). Enter vistar; fókusinn fer á gluggann, ekki út á síðuna,
      // og lyklaborðið á síma lokast.
      if (ta.dataset.mskr === 'ny') baeta();
      else { vistaTexta(ta.dataset.id); const d = S.rot.querySelector('.mskr-d'); if (d) d.focus(); }
      return;
    }
    if (e.key === 'Tab') {   // fókusinn helst í glugganum
      const f = Array.from(S.rot.querySelectorAll('button:not(:disabled),textarea')).filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      const fyrst = f[0], sidast = f[f.length - 1];
      if (e.shiftKey && document.activeElement === fyrst) { e.preventDefault(); sidast.focus(); }
      else if (!e.shiftKey && document.activeElement === sidast) { e.preventDefault(); fyrst.focus(); }
    }
  }

  /* ── opna / loka ───────────────────────────────────────────────────────────────────────────────────────── */
  // opts.prufa: les prufuskrif Ráðgjafans (radgjafinn_prufa) — aðeins til prófunar; hnappurinn í 553 kallar án þess.
  function opna(fra, opts) {
    if (S.opin) return;
    stillCss();
    S.opin = true; S.opnari = fra || document.activeElement;
    S.aftur = null; S.skilabod = null; S.villa = false;
    const yfir = document.createElement('div');
    yfir.className = 'mskr-yfir';
    yfir.innerHTML = gluggiHtml();
    document.body.appendChild(yfir);
    S.rot = yfir;
    S.flaedi = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    yfir.addEventListener('click', smellur);
    yfir.addEventListener('input', innslattur);
    yfir.addEventListener('focusout', utFokus);
    yfir.addEventListener('keydown', lykill);
    document.addEventListener('keydown', escDoc, true);
    teiknaLista();
    stada();
    saekjaSvor(!!(opts && opts.prufa));
    const d = yfir.querySelector('.mskr-d'); if (d) d.focus();
  }
  function loka() {
    if (!S.opin) return;
    Object.keys(S.drog).forEach(vistaTexta);   // ekkert sem búið er að skrifa tapast við lokun
    S.opin = false;
    document.removeEventListener('keydown', escDoc, true);
    clearTimeout(S.afturTif); clearTimeout(S.skilTif);
    S.aftur = null; S.skilabod = null;
    if (S.rot) S.rot.remove();
    S.rot = null;
    document.documentElement.style.overflow = S.flaedi || '';
    const o = S.opnari; S.opnari = null;
    try { if (o && o.isConnected && o.focus) o.focus(); } catch (_) {}
  }

  /* ── útlit: Brunahólf V2 eins og Stjórnstöðin (553) ────────────────────────────────────────────────────── */
  function stillCss() {
    if (document.getElementById('_s565-mskr')) return;
    const INK = '#101e43', INK2 = '#2e4064', MUTED = '#5a6882', LINE = '#d8dee9', SOFT = '#f3f6fb', NAVY = '#0b2d5f';
    const FONT = 'Poppins,system-ui,sans-serif';
    const SIMI = 'html[data-viewmode="mobile"] ';
    const reitur = 'width:100%;box-sizing:border-box;min-height:44px;padding:10px;border:0;border-radius:8px;background:' + SOFT + ';color:' + INK +
      ';font:16px/1.4 ' + FONT + ';resize:none;overflow:hidden';
    const takki = 'min-height:44px;padding:0 14px;border:0;border-radius:10px;background:#fff;color:' + INK + ';box-shadow:inset 0 0 0 1px ' + LINE +
      ';font:500 14px ' + FONT + ';cursor:pointer';
    const simaReglur = [
      '.mskr-yfir{padding:0;align-items:stretch}',
      '.mskr-d{max-width:none;max-height:none;min-height:100%;border-radius:0}',
      '.mskr-r{grid-template-columns:30px 1fr}',
      '.mskr-a{grid-column:2;justify-content:flex-end}',
      '.mskr-st{flex-basis:100%}.mskr-fot .mskr-lit{flex:1 1 0}',   // staðan í eigin línu, Afrita og Loka hlið við hlið
    ];
    const css = [
      '.mskr-yfir{position:fixed;inset:0;z-index:2147480000;display:flex;align-items:flex-start;justify-content:center;padding:4vh 16px;overflow:auto;background:rgba(9,18,40,.55);-webkit-overflow-scrolling:touch}',
      '.mskr-d{display:flex;flex-direction:column;width:100%;max-width:760px;max-height:92vh;box-sizing:border-box;background:#fff;color:' + INK + ';border-radius:16px;box-shadow:0 20px 60px rgba(2,25,60,.35);font:14px/1.5 ' + FONT + ';outline:none}',
      '.mskr-haus{display:flex;align-items:flex-start;gap:12px;padding:18px 20px 6px}',
      '.mskr-haus h2{margin:0;font:600 20px/1.25 ' + FONT + ';color:' + INK + '}',
      '.mskr-u{margin:2px 0 0;font-size:13px;color:' + MUTED + '}',
      '.mskr-x{flex:none;margin-left:auto;min-width:44px;min-height:44px;border:0;border-radius:10px;background:' + SOFT + ';color:' + INK + ';font-size:18px;cursor:pointer}',
      '.mskr-skyr{margin:0 20px 10px;font-size:13px;color:' + INK2 + '}',
      '.mskr-l{flex:1 1 auto;margin:0;padding:4px 12px 8px;list-style:none;overflow:auto}',
      '.mskr-r{display:grid;grid-template-columns:30px 1fr auto;gap:8px;align-items:start;margin:0 0 8px;padding:8px;border:1px solid ' + LINE + ';border-radius:12px;background:#fff}',
      '.mskr-r:focus-within{border-color:' + NAVY + ';box-shadow:0 0 0 3px rgba(11,45,95,.12)}',
      '.mskr-n{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;margin-top:7px;border-radius:999px;background:' + NAVY + ';color:#fff;font:600 13px ' + FONT + '}',
      '.mskr-t,.mskr-ny textarea{' + reitur + '}',
      '.mskr-t:focus,.mskr-ny textarea:focus{outline:2px solid ' + NAVY + ';outline-offset:0;background:#fff}',
      '.mskr-a{display:flex;gap:4px}',
      '.mskr-b{min-width:44px;min-height:44px;border:0;border-radius:10px;background:#fff;color:' + INK + ';box-shadow:inset 0 0 0 1px ' + LINE + ';font-size:16px;cursor:pointer}',
      '.mskr-b:hover:not(:disabled),.mskr-lit:hover{background:#f6f9fd}',
      '.mskr-b:disabled{opacity:.35;cursor:default}',
      '.mskr-burt{color:#b42318}',
      '.mskr-tomt{padding:16px 8px;color:' + MUTED + '}',
      '.mskr-keyrsla{margin:-4px 20px 10px;font-size:12.5px;color:' + MUTED + '}.mskr-keyrsla:empty{display:none}',
      '.mskr-svar{grid-column:2/-1;margin:0;font-size:13px;line-height:1.45;color:' + INK2 + '}.mskr-svar:empty{display:none}',
      '.mskr-merki{display:inline-block;margin-right:6px;padding:1px 8px;border-radius:999px;font:600 11px/1.6 ' + FONT + ';vertical-align:1px}',
      '.m-maelt{background:#e7f6ec;color:#146c2e}.m-omaelt{background:#eef1f6;color:' + MUTED + '}',
      '.mskr-ny{display:flex;gap:8px;align-items:flex-start;padding:10px 20px;border-top:1px solid ' + LINE + '}',
      '.mskr-pr{flex:none;min-height:44px;padding:0 16px;border:0;border-radius:10px;background:' + NAVY + ';color:#fff;font:600 14px ' + FONT + ';cursor:pointer}',
      '.mskr-fot{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:6px 20px 8px}',
      '.mskr-st{flex:1 1 200px;min-height:20px;font-size:13px;color:' + INK2 + '}',
      '.mskr-vill{color:#b42318;font-weight:600}',
      '.mskr-tengill{min-height:44px;padding:0 6px;border:0;background:none;color:' + NAVY + ';font:600 13px ' + FONT + ';text-decoration:underline;cursor:pointer}',
      '.mskr-lit{' + takki + '}',
      '.mskr-upp{margin:0 20px 16px;font-size:12px;color:' + MUTED + '}',
      '@media (max-width:560px){' + simaReglur.join('') + '}',
      simaReglur.map((r) => SIMI + r).join(''),
    ].join('\n');
    const st = document.createElement('style');
    st.id = '_s565-mskr';
    st.textContent = css;
    document.head.appendChild(st);
  }

  window.Morgunskyrsla = {
    opna, loka,
    opin: () => S.opin,
    fjoldi: () => lesa().length,
    _prof: { hreinsa, faera, semTexti },
    version: '565c',
  };
})();
