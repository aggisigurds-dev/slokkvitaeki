/* ============================================================================================================
 * 565 — MORGUNSKÝRSLA (16.12.2026)
 *
 * Agnar 16.12.2026 (skjáskot af Checklista 3): „geturðu fundið checklist 3 … og sett það sem er inní honum í popup box á
 * þjónustuborðinu Agnar. Er að púsla saman daily report sem á að fara inn í factcheck scheduler sem er alltaf gerð á
 * hverjum morgni." Og sama kvöld, um fyrstu útgáfuna (sem var ritill með stórum tökkum): „Þetta er ömurlegt".
 *
 * TVEIR HAMIR:
 *   · SKÝRSLAN (sjálfgefið): svör morgunkeyrslunnar — stutt heiti og svarið, ein lína eða tvær á atriði. Mæld atriði fyrst,
 *     ómæld samanbrotin. Engir takkar á röðunum.
 *   · BREYTA LISTA: ritillinn (texti, færa, fjarlægja með Afturkalla, bæta við, afrita).
 *
 * GÖGN: AppSettings `morgunskyrsla` = { atridi: [{ id, t }], uppruni, skrad: { af, at } }. SÉR lykill svo morgunkeyrslan
 * geti lesið hann beint:  select settings -> 'morgunskyrsla' -> 'atridi' from app_settings where id = 1;
 * Fylkið er skrifað heilt í hvert sinn (deepMerge sameinar ekki fylki — sama og checklistarnir í 368).
 * Listinn kom úr Checklista 3 á borði Binna (16.12 kl. 01:07–01:25).
 *
 * SVÖR: Ráðgjafinn — morgungreiningin kl. 06:45 (_radgjafinn.cjs) — les listann og svarar hverju atriði, mælt eða ómælt
 * (lesið úr /api/radgjafinn, parað eftir atridi_id, svo færsla í listanum ruglar þeim ekki).
 *
 * OPNAST úr Stjórnstöð (553, hnappurinn „Morgunskýrsla") og með window.Morgunskyrsla.opna().
 * Glugginn býr í document.body, utan skuggatrés borðsins: endurteikning borðsins (368 render) snertir hann aldrei.
 * Í ritlinum er listinn aðeins endurteiknaður við færslu, viðbót og fjarlægingu — aldrei í innslætti.
 * Próf: test/morgunskyrsla.test.cjs (glugginn) og test/radgjafinn.test.cjs (svörin)
 * ============================================================================================================ */
(() => {
  if (window.Morgunskyrsla) return;

  const LYKILL = 'morgunskyrsla';
  const BID_MS = 1200;          // vistað eftir þessa kyrrð í innslætti (og alltaf þegar reiturinn missir fókus)
  const AFTUR_MS = 10000;       // „Afturkalla" stendur svo lengi eftir að atriði er fjarlægt
  const LES = '/api/radgjafinn';
  const S = { opin: false, rot: null, hamur: 'skyrsla', omaeltOpid: false, cache: null, svor: null, keyrsla: null,
    drog: {}, tif: {}, vistar: 0, villa: false, sidast: null, aftur: null, skilabod: null, opnari: null, flaedi: '' };

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const P = (k) => { try { return (window.AppSettings && AppSettings.path) ? AppSettings.path(k) : null; } catch (_) { return null; } };
  const nafn = () => { try { return (window.BordStarfsmadur && BordStarfsmadur.get()) || 'Agnar'; } catch (_) { return 'Agnar'; } };
  const nyttId = () => 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  // Dagur og klukka reiknuð sjálf: toLocaleString('is-IS') getur fallið í en-US snið.
  const tveir = (n) => String(n).padStart(2, '0');
  const klukka = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : tveir(d.getHours()) + ':' + tveir(d.getMinutes()); };
  const dagur = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : tveir(d.getDate()) + '.' + tveir(d.getMonth() + 1); };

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
  // Stutt heiti atriðis þegar morgunkeyrslan gaf ekkert: tímaforskeyti og „Ath (hvort)" falla af, hlutinn fram að
  // tvípunkti eða fyrstu greinarmerkjum, mest ein lína.
  function stuttHeiti(t) {
    let s = String(t || '').replace(/\s+/g, ' ').trim()
      .replace(/^kl\.?\s*\d{1,2}([.:]\d{2})?\.?\s*/i, '')
      .replace(/^(ath(uga)?|uppdate|update|eitthva[ðđd])[,]?\s+((hvort|ef|með|um)\s+)?/i, '');
    const k = s.indexOf(':');
    if (k > 2 && k <= 40) s = s.slice(0, k);
    else { const m = s.search(/[.,;?]/); if (m > 12) s = s.slice(0, m); }
    if (s.length > 46) { const b = s.lastIndexOf(' ', 46); s = s.slice(0, b > 20 ? b : 46) + '…'; }
    return s ? s[0].toUpperCase() + s.slice(1) : '';
  }
  // Innri auðkenni heimildanna („(C1)", „(P1, O)") eiga ekki erindi í texta sem er lesinn.
  const AUDK = '(?:HK|CK|HR|CR|MS|TY|TV|AJ|KR|GI|KO|[HCFPKDAT]\\d{1,3}|[GMO])';
  const AUDK_RE = new RegExp('\\s*\\(\\s*' + AUDK + '(?:\\s*,\\s*' + AUDK + ')*\\s*\\)', 'g');
  function hreinsaAudkenni(t) { return String(t || '').replace(AUDK_RE, ''); }
  // Skiptir listanum í mæld og ómæld eftir svörunum; atriði án svars (bætt við eftir keyrslu) telst ómælt.
  function skipta(l, svor) {
    const maeld = [], omaeld = [];
    for (const x of l) {
      const s = svor && svor.get(x.id);
      const rod = { heiti: (s && s.heiti) || stuttHeiti(x.t), texti: s ? hreinsaAudkenni(s.texti) : 'Svarað í næstu morgunkeyrslu.' };
      (s && s.stada === 'mælt' ? maeld : omaeld).push(rod);
    }
    return { maeld, omaeld };
  }
  function skyrslaTexti(haus, h) {
    return ['Morgunskýrsla ' + haus, ''].concat(h.maeld.map((r) => '• ' + r.heiti + ': ' + r.texti))
      .concat(h.omaeld.length ? ['', 'Ómælt: ' + h.omaeld.map((r) => r.heiti).join(' · ')] : []).join('\n');
  }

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

  // Svör morgunkeyrslunnar, lesin við hverja opnun.
  async function saekjaSvor(prufa) {
    S.svor = null; S.keyrsla = { stada: 'saekir' };
    teiknaSvor();
    try {
      const r = await fetch(LES + (prufa ? '?prufa=1' : ''), { credentials: 'same-origin', cache: 'no-store' });
      if (!r.ok) throw new Error('svar ' + r.status);
      const d = await r.json();
      const n = d && d.nyjast, l = n && Array.isArray(n.morgunskyrsla) ? n.morgunskyrsla : null;
      if (!l) S.keyrsla = { stada: 'ekkert' };
      else {
        S.svor = new Map(l.map((x) => [String(x.atridi_id), x]));
        S.keyrsla = { stada: 'ok', skrifad_at: n.skrifad_at };
      }
    } catch (e) { S.keyrsla = { stada: 'villa', villa: String((e && e.message) || e).slice(0, 80) }; }
    teiknaSvor();
  }

  /* ── teikning ──────────────────────────────────────────────────────────────────────────────────────────── */
  const q = (sel) => (S.rot ? S.rot.querySelector(sel) : null);
  const keyrsluHaus = () => (S.keyrsla && S.keyrsla.stada === 'ok' ? dagur(S.keyrsla.skrifad_at) + ' kl. ' + klukka(S.keyrsla.skrifad_at) : '');
  function teiknaHaus() {
    const el = q('.mskr-u');
    if (!el) return;
    const n = lesa().length;
    let t = 'Svör morgunkeyrslunnar';
    if (S.hamur === 'breyta') t = 'Breyta listanum · ' + n + ' atriði';
    else if (keyrsluHaus()) { const h = skipta(lesa(), S.svor); t = keyrsluHaus() + ' · ' + h.maeld.length + ' mæld · ' + h.omaeld.length + ' ómæld'; }
    el.textContent = t;
  }
  const rodSkyrslu = (r) => '<li><span class="mskr-hh">' + esc(r.heiti) + '</span><p>' + esc(r.texti) + '</p></li>';
  function teiknaSkyrslu() {
    const el = q('.mskr-skroll');
    if (!el) return;
    const k = S.keyrsla || { stada: 'saekir' };
    if (k.stada === 'saekir') { el.innerHTML = '<p class="mskr-tomt">Sæki svörin…</p>'; return; }
    if (k.stada === 'villa') { el.innerHTML = '<p class="mskr-tomt">Náði ekki í svörin (' + esc(k.villa) + ').</p>'; return; }
    if (k.stada === 'ekkert') { el.innerHTML = '<p class="mskr-tomt">Engin svör enn. Morgunkeyrslan svarar listanum kl. 06:45.</p>'; return; }
    const h = skipta(lesa(), S.svor);
    el.innerHTML = '<ul class="mskr-sk">' + h.maeld.map(rodSkyrslu).join('') + '</ul>' +
      (h.omaeld.length
        ? '<button type="button" class="mskr-om" data-mskr="omaelt" aria-expanded="' + S.omaeltOpid + '">Ómælt (' + h.omaeld.length + ') ' + (S.omaeltOpid ? '▴' : '▾') + '</button>' +
          (S.omaeltOpid ? '<ul class="mskr-sk mskr-sk-om">' + h.omaeld.map(rodSkyrslu).join('') + '</ul>' : '')
        : '');
  }
  // Svör lenda eftir að glugginn opnast: aðeins skýrslan og hausinn breytast, ritillinn er aldrei hreyfður.
  function teiknaSvor() { teiknaHaus(); if (S.hamur === 'skyrsla') teiknaSkyrslu(); }

  function rodHtml(x, i, n) {
    const id = esc(x.id), nr = i + 1;
    return '<li class="mskr-r" data-id="' + id + '">' +
      '<span class="mskr-n" aria-hidden="true">' + nr + '</span>' +
      '<textarea class="mskr-t" rows="1" data-mskr="t" data-id="' + id + '" aria-label="Atriði ' + nr + '">' + esc(S.drog[x.id] != null ? S.drog[x.id] : x.t) + '</textarea>' +
      '<span class="mskr-a">' +
        '<button type="button" class="mskr-b" data-mskr="upp" data-id="' + id + '" aria-label="Færa atriði ' + nr + ' upp" title="Færa upp"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
        '<button type="button" class="mskr-b" data-mskr="nidur" data-id="' + id + '" aria-label="Færa atriði ' + nr + ' niður" title="Færa niður"' + (i === n - 1 ? ' disabled' : '') + '>↓</button>' +
        '<button type="button" class="mskr-b mskr-burt" data-mskr="eyda" data-id="' + id + '" aria-label="Fjarlægja atriði ' + nr + '" title="Fjarlægja">✕</button>' +
      '</span></li>';
  }
  function staerd(ta) { if (!ta) return; ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; }
  function teiknaLista(fokus) {
    const ol = q('.mskr-l');
    if (!ol) return;
    const l = lesa(), uppruni = P(LYKILL + '.uppruni');
    ol.innerHTML = (l.length ? l.map((x, i) => rodHtml(x, i, l.length)).join('')
      : '<li class="mskr-tomt">Enginn liður enn — skrifaðu þann fyrsta hér að neðan.</li>') +
      (typeof uppruni === 'string' && uppruni ? '<li class="mskr-upp">' + esc(uppruni) + '</li>' : '');
    teiknaHaus();
    ol.querySelectorAll('textarea').forEach(staerd);
    if (fokus) {
      const el = ol.querySelector('[data-mskr="' + fokus.a + '"][data-id="' + fokus.id + '"]:not(:disabled)') ||
        ol.querySelector('[data-mskr="' + (fokus.a === 'upp' ? 'nidur' : 'upp') + '"][data-id="' + fokus.id + '"]:not(:disabled)');
      if (el) el.focus();
    }
  }
  function stada() {
    const st = q('.mskr-st');
    if (!st) return;
    let h = '';
    if (S.vistar > 0) h = 'Vistast…';
    else if (S.villa) h = '<span class="mskr-vill">Vistaðist ekki — í biðröð, reynt aftur sjálfkrafa.</span>';
    else if (S.aftur) h = 'Atriði fjarlægt. <button type="button" class="mskr-tengill" data-mskr="afturkalla">Afturkalla</button>';
    else if (S.skilabod) h = esc(S.skilabod);
    else if (S.sidast && S.hamur === 'breyta') h = 'Vistað kl. ' + klukka(S.sidast);
    if (st.innerHTML !== h) st.innerHTML = h;
  }
  const takki = (a, texti) => '<button type="button" class="mskr-lit" data-mskr="' + a + '">' + texti + '</button>';
  // Meginmál og fótur eftir ham. Kallað við opnun og þegar skipt er um ham — aldrei í innslætti.
  function teiknaHam() {
    const m = q('.mskr-meginn'), f = q('.mskr-fot');
    if (!m || !f) return;
    const breyta = S.hamur === 'breyta';
    m.innerHTML = breyta
      ? '<ol class="mskr-l" aria-label="Atriði morgunskýrslunnar"></ol>' +
        '<div class="mskr-ny"><textarea rows="1" data-mskr="ny" placeholder="Nýtt atriði … Enter bætir við" aria-label="Nýtt atriði"></textarea>' +
        '<button type="button" class="mskr-pr" data-mskr="baeta">Bæta við</button></div>'
      : '<div class="mskr-skroll"></div>';
    f.innerHTML = '<span class="mskr-st" role="status" aria-live="polite"></span>' +
      (breyta ? takki('skyrsla', '← Skýrslan') + takki('afrita', 'Afrita lista') : takki('breyta', 'Breyta lista') + takki('afrita', 'Afrita')) +
      takki('loka', 'Loka');
    if (breyta) teiknaLista(); else { teiknaHaus(); teiknaSkyrslu(); }
    stada();
  }
  function gluggiHtml() {
    return '<div class="mskr-d" role="dialog" aria-modal="true" aria-labelledby="mskr-h" tabindex="-1">' +
      '<header class="mskr-haus"><div><h2 id="mskr-h">Morgunskýrsla</h2><p class="mskr-u" aria-live="polite"></p></div>' +
        '<button type="button" class="mskr-x" data-mskr="loka" aria-label="Loka glugganum">✕</button></header>' +
      '<div class="mskr-meginn"></div><div class="mskr-fot"></div></div>';
  }

  /* ── aðgerðir ──────────────────────────────────────────────────────────────────────────────────────────── */
  function skiptaHam(hamur) {
    Object.keys(S.drog).forEach(vistaTexta);
    S.hamur = hamur; S.aftur = null; S.skilabod = null;
    teiknaHam();
    const d = q('.mskr-d'); if (d) d.focus();
  }
  function baeta() {
    const ny = q('[data-mskr="ny"]');
    const t = ny ? ny.value.trim() : '';
    if (!t) { if (ny) ny.focus(); return; }
    const l = medDrogum().concat([{ id: nyttId(), t }]);
    hreinsaDrog(); S.aftur = null; S.skilabod = null;
    ny.value = ''; staerd(ny);
    vista(l);
    teiknaLista();
    const ol = q('.mskr-l'); if (ol) ol.scrollTop = ol.scrollHeight;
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
    const ny = q('[data-mskr="ny"]'); if (ny) ny.focus();
  }
  function afturkalla() {
    if (!S.aftur) return;
    const l = S.aftur.listi;
    S.aftur = null; clearTimeout(S.afturTif);
    hreinsaDrog();
    vista(l);
    teiknaLista();
    const ny = q('[data-mskr="ny"]'); if (ny) ny.focus();   // Afturkalla-takkinn hverfur: fókusinn helst í glugganum
  }
  async function afrita() {
    const skyrsla = S.hamur === 'skyrsla' && keyrsluHaus();
    const texti = skyrsla ? skyrslaTexti(keyrsluHaus(), skipta(lesa(), S.svor)) : semTexti(medDrogum());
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
    S.skilabod = ok ? (skyrsla ? 'Skýrslan afrituð.' : 'Listinn afritaður.') : 'Tókst ekki að afrita á þessu tæki.';
    stada();
    clearTimeout(S.skilTif); S.skilTif = setTimeout(() => { S.skilabod = null; stada(); }, 5000);
  }

  function smellur(e) {
    const el = e.target.closest('[data-mskr]');
    if (!el) { if (e.target === S.rot) loka(); return; }   // smellt á myrka bakgrunninn
    const a = el.dataset.mskr, id = el.dataset.id;
    switch (a) {
      case 'loka': loka(); return;
      case 'breyta': skiptaHam('breyta'); return;
      case 'skyrsla': skiptaHam('skyrsla'); return;
      case 'omaelt': { S.omaeltOpid = !S.omaeltOpid; teiknaSkyrslu(); const b = q('.mskr-om'); if (b) b.focus(); return; }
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
      else { vistaTexta(ta.dataset.id); const d = q('.mskr-d'); if (d) d.focus(); }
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
    S.aftur = null; S.skilabod = null; S.villa = false; S.omaeltOpid = false;
    S.hamur = lesa().length ? 'skyrsla' : 'breyta';
    S.keyrsla = null; S.svor = null;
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
    teiknaHam();
    saekjaSvor(!!(opts && opts.prufa));
    const d = q('.mskr-d'); if (d) d.focus();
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
    const simaReglur = [
      '.mskr-yfir{padding:0;align-items:stretch;overflow:hidden}',
      '.mskr-d{max-width:none;max-height:none;height:100%;border-radius:0}',
      '.mskr-r{grid-template-columns:28px 1fr}',
      '.mskr-a{grid-column:2;justify-content:flex-end}',
    ];
    const css = [
      '.mskr-yfir{position:fixed;inset:0;z-index:2147480000;display:flex;align-items:flex-start;justify-content:center;padding:4vh 16px;overflow:auto;background:rgba(9,18,40,.55)}',
      '.mskr-d{display:flex;flex-direction:column;width:100%;max-width:640px;max-height:92vh;box-sizing:border-box;background:#fff;color:' + INK + ';border-radius:16px;box-shadow:0 20px 60px rgba(2,25,60,.35);font:14px/1.45 ' + FONT + ';outline:none}',
      '.mskr-haus{flex:none;display:flex;align-items:center;gap:12px;padding:10px 12px 10px 16px;border-bottom:1px solid ' + LINE + '}',
      '.mskr-haus h2{margin:0;font:600 18px/1.25 ' + FONT + ';color:' + INK + '}',
      '.mskr-u{margin:0;font-size:13px;color:' + MUTED + '}',
      '.mskr-x{flex:none;margin-left:auto;min-width:44px;min-height:44px;border:0;border-radius:10px;background:' + SOFT + ';color:' + INK + ';font-size:18px;cursor:pointer}',
      '.mskr-meginn{flex:1 1 auto;min-height:0;display:flex;flex-direction:column}',
      // skýrslan
      '.mskr-skroll{flex:1 1 auto;min-height:0;overflow:auto;padding:0 16px 12px;-webkit-overflow-scrolling:touch}',
      '.mskr-sk{list-style:none;margin:0;padding:0}',
      '.mskr-sk li{padding:9px 0;border-bottom:1px solid ' + LINE + '}',
      '.mskr-sk .mskr-hh{display:block;margin:0;font:600 12px/1.35 ' + FONT + ';color:' + MUTED + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.mskr-sk p{margin:1px 0 0;font:400 15px/1.45 ' + FONT + ';color:' + INK + ';overflow-wrap:anywhere}',
      '.mskr-sk-om p{font-size:13px;color:' + INK2 + '}',
      '.mskr-om{width:100%;min-height:44px;margin-top:10px;padding:0 12px;border:0;border-radius:10px;background:' + SOFT + ';color:' + INK + ';font:600 14px ' + FONT + ';text-align:left;cursor:pointer}',
      '.mskr-tomt{margin:0;padding:16px 0;color:' + MUTED + '}',
      // ritillinn
      '.mskr-l{flex:1 1 auto;min-height:0;margin:0;padding:8px 12px;list-style:none;overflow:auto}',
      '.mskr-r{display:grid;grid-template-columns:28px 1fr auto;gap:6px;align-items:start;margin:0 0 6px;padding:6px;border:1px solid ' + LINE + ';border-radius:12px}',
      '.mskr-r:focus-within{border-color:' + NAVY + ';box-shadow:0 0 0 3px rgba(11,45,95,.12)}',
      '.mskr-n{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;margin-top:8px;border-radius:999px;background:' + NAVY + ';color:#fff;font:600 12px ' + FONT + '}',
      '.mskr-t,.mskr-ny textarea{' + reitur + '}',
      '.mskr-t:focus,.mskr-ny textarea:focus{outline:2px solid ' + NAVY + ';outline-offset:0;background:#fff}',
      '.mskr-a{display:flex;gap:4px}',
      '.mskr-b{min-width:44px;min-height:44px;border:0;border-radius:10px;background:#fff;color:' + INK + ';box-shadow:inset 0 0 0 1px ' + LINE + ';font-size:16px;cursor:pointer}',
      '.mskr-b:hover:not(:disabled),.mskr-lit:hover{background:#f6f9fd}',
      '.mskr-b:disabled{opacity:.35;cursor:default}',
      '.mskr-burt{color:#b42318}',
      'li.mskr-tomt{padding:16px 8px}',
      '.mskr-upp{padding:4px 2px 8px;font-size:12px;color:' + MUTED + '}',
      '.mskr-ny{flex:none;display:flex;gap:8px;align-items:flex-start;padding:8px 12px;border-top:1px solid ' + LINE + '}',
      '.mskr-pr{flex:none;min-height:44px;padding:0 16px;border:0;border-radius:10px;background:' + NAVY + ';color:#fff;font:600 14px ' + FONT + ';cursor:pointer}',
      // fótur
      '.mskr-fot{flex:none;display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:8px 12px 10px;border-top:1px solid ' + LINE + '}',
      '.mskr-st{flex-basis:100%;font-size:13px;color:' + INK2 + '}.mskr-st:empty{display:none}',
      '.mskr-vill{color:#b42318;font-weight:600}',
      '.mskr-tengill{min-height:44px;padding:0 6px;border:0;background:none;color:' + NAVY + ';font:600 13px ' + FONT + ';text-decoration:underline;cursor:pointer}',
      '.mskr-lit{flex:1 1 0;min-height:44px;padding:0 8px;border:0;border-radius:10px;background:#fff;color:' + INK + ';box-shadow:inset 0 0 0 1px ' + LINE + ';font:500 14px ' + FONT + ';white-space:nowrap;cursor:pointer}',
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
    _prof: { hreinsa, faera, semTexti, stuttHeiti, hreinsaAudkenni, skipta, skyrslaTexti },
    version: '565d',
  };
})();
