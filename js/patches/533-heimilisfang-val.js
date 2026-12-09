/* === 533 HEIMILISFANG-VAL — staðfanga-tillögur á #nf-heimilisfang (stofna/breyta fyrirtæki) =====
 *
 * Agnar 26.11.2026: „Kanski væri bara fínt að það væri einhver vörn eða að maður myndi velja af
 * listanum heimilsfangið þegar maður er að breyta heimilisfangi eða stofna fyrirtæki eða bæta við
 * fasteign."
 *
 * TILEFNI: Nesdekk — Völuteigur 29, 270 Mosfellsbær. Staðföngin 25/27/29 á götunni deila ÖLL
 * landnúmeri 190052 (ein lóð, þrjú húsnúmer), svo frjáls innsláttur gat ekki ratað á húsið og
 * byggingar-/teikningauppfletting leit út fyrir að skila engu. Lausnin er sama staðfanga-leit og
 * greiningarhausinn (451) og TurboPaint (325) nota — Landnr.search → Landeignaskrá/Staðfangaskrá
 * HMS — en hér á fyrirtækjaglugganum (stofna OG breyta deila reitnum #nf-heimilisfang) sem vantaði.
 *
 * HVAÐ ÞETTA GERIR:
 *   · Tillögur beint úr HMS meðan slegið er inn; notandinn VELUR raunverulegt staðfang.
 *   · Póstnúmer (#nf-postnumer) fyllist sjálfkrafa af valda staðfanginu.
 *   · Mjúk VÖRN: finnist lokagildið ekki í HMS birtist viðvörun undir reitnum — en vistun er ALDREI
 *     stöðvuð (pósthólf, utanbæjar og ný staðföng eiga að sleppa í gegn).
 *
 * LES AÐEINS HMS (Landnr.search, enginn lykill). Engin skrif. Sjálfstæður IIFE, snertir engan annan
 * kóða; festist með focusin-delegation svo hann virkar í hvert sinn sem glugginn opnast.
 * ============================================================================================== */
(() => {
  if (window.__heimilisfangVal) return;
  window.__heimilisfangVal = true;

  // Póstnúmer → staður (Íslandspóstur). Aðeins til að fullgera skráða heimilisfangið „Gata nr, 270
  // Mosfellsbær" — uppflettingarnar sjálfar nota aðeins götu+númer+póstnúmer.
  const POSTNR = {
    101: 'Reykjavík', 102: 'Reykjavík', 103: 'Reykjavík', 104: 'Reykjavík', 105: 'Reykjavík',
    107: 'Reykjavík', 108: 'Reykjavík', 109: 'Reykjavík', 110: 'Reykjavík', 111: 'Reykjavík',
    112: 'Reykjavík', 113: 'Reykjavík', 116: 'Reykjavík', 121: 'Reykjavík', 123: 'Reykjavík',
    124: 'Reykjavík', 125: 'Reykjavík', 127: 'Reykjavík', 128: 'Reykjavík', 129: 'Reykjavík',
    130: 'Reykjavík', 132: 'Reykjavík', 150: 'Reykjavík', 155: 'Reykjavík', 161: 'Reykjavík',
    162: 'Reykjavík', 170: 'Seltjarnarnes', 172: 'Seltjarnarnes',
    190: 'Vogar', 191: 'Vogar',
    200: 'Kópavogur', 201: 'Kópavogur', 202: 'Kópavogur', 203: 'Kópavogur', 206: 'Kópavogur',
    210: 'Garðabær', 211: 'Garðabær', 212: 'Garðabær', 213: 'Garðabær', 225: 'Garðabær',
    220: 'Hafnarfjörður', 221: 'Hafnarfjörður', 222: 'Hafnarfjörður',
    230: 'Reykjanesbær', 232: 'Reykjanesbær', 233: 'Reykjanesbær', 235: 'Keflavíkurflugvöllur',
    240: 'Grindavík', 245: 'Sandgerði', 246: 'Suðurnesjabær', 250: 'Garður', 260: 'Reykjanesbær',
    262: 'Reykjanesbær',
    270: 'Mosfellsbær', 271: 'Mosfellsbær', 276: 'Mosfellsbær',
    300: 'Akranes', 301: 'Akranes', 302: 'Akranes', 310: 'Borgarnes', 311: 'Borgarnes',
    320: 'Reykholt', 340: 'Stykkishólmur', 341: 'Stykkishólmur', 342: 'Stykkishólmur',
    345: 'Flatey', 350: 'Grundarfjörður', 355: 'Ólafsvík', 356: 'Snæfellsbær', 360: 'Hellissandur',
    370: 'Búðardalur', 371: 'Búðardalur', 380: 'Reykhólahreppur',
    400: 'Ísafjörður', 401: 'Ísafjörður', 410: 'Hnífsdalur', 415: 'Bolungarvík', 420: 'Súðavík',
    425: 'Flateyri', 430: 'Suðureyri', 450: 'Patreksfjörður', 451: 'Patreksfjörður',
    460: 'Tálknafjörður', 465: 'Bíldudalur', 470: 'Þingeyri', 471: 'Þingeyri',
    500: 'Staður', 510: 'Hólmavík', 512: 'Hólmavík', 520: 'Drangsnes', 524: 'Árneshreppur',
    530: 'Hvammstangi', 531: 'Hvammstangi', 540: 'Blönduós', 541: 'Blönduós', 545: 'Skagaströnd',
    550: 'Sauðárkrókur', 551: 'Sauðárkrókur', 560: 'Varmahlíð', 565: 'Hofsós', 566: 'Hofsós',
    570: 'Fljót', 580: 'Siglufjörður',
    600: 'Akureyri', 601: 'Akureyri', 602: 'Akureyri', 603: 'Akureyri', 604: 'Akureyri',
    605: 'Akureyri', 606: 'Akureyri', 607: 'Akureyri', 610: 'Grenivík', 611: 'Grímsey',
    616: 'Grenivík', 620: 'Dalvík', 621: 'Dalvík', 625: 'Ólafsfjörður', 630: 'Hrísey',
    640: 'Húsavík', 641: 'Húsavík', 645: 'Fosshóll', 650: 'Laugar', 660: 'Mývatn',
    670: 'Kópasker', 671: 'Kópasker', 675: 'Raufarhöfn', 680: 'Þórshöfn', 681: 'Þórshöfn',
    685: 'Bakkafjörður', 690: 'Vopnafjörður', 691: 'Vopnafjörður',
    700: 'Egilsstaðir', 701: 'Egilsstaðir', 710: 'Seyðisfjörður', 715: 'Mjóifjörður',
    720: 'Borgarfjörður eystri', 730: 'Reyðarfjörður', 735: 'Eskifjörður', 740: 'Neskaupstaður',
    750: 'Fáskrúðsfjörður', 755: 'Stöðvarfjörður', 760: 'Breiðdalsvík', 765: 'Djúpivogur',
    780: 'Höfn', 781: 'Höfn', 785: 'Öræfi',
    800: 'Selfoss', 801: 'Selfoss', 802: 'Selfoss', 803: 'Selfoss', 804: 'Selfoss', 805: 'Selfoss',
    806: 'Selfoss', 810: 'Hveragerði', 815: 'Þorlákshöfn', 816: 'Ölfus', 820: 'Eyrarbakki',
    825: 'Stokkseyri', 840: 'Laugarvatn', 845: 'Flúðir', 846: 'Flúðir', 850: 'Hella', 851: 'Hella',
    860: 'Hvolsvöllur', 861: 'Hvolsvöllur', 870: 'Vík', 871: 'Vík', 880: 'Kirkjubæjarklaustur',
    881: 'Kirkjubæjarklaustur', 900: 'Vestmannaeyjar', 902: 'Vestmannaeyjar',
  };
  const stadurAf = (pn) => POSTNR[Number(pn)] || '';

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (s) => String(s || '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();

  // Þáttar HMS-merkimiða „Völuteigur 29  (270) - L 190052" → { gata_nr, postnr, stadur, canon, birt }
  function thattaLabel(r) {
    const label = String(r.label || '');
    const m = /^(.*?)\s*\((\d{3})\)/.exec(label);
    const gataNr = (m ? m[1] : label.replace(/\s*-\s*L\s*\d+\s*$/i, '')).replace(/\s+/g, ' ').trim();
    const postnr = m ? m[2] : '';
    const stadur = stadurAf(postnr);
    const canon = gataNr + (postnr ? ', ' + postnr + (stadur ? ' ' + stadur : '') : '');
    return { gataNr, postnr, stadur, canon, landnr: r.landnr };
  }

  function css() {
    if (document.getElementById('_hfv-css')) return;
    const s = document.createElement('style'); s.id = '_hfv-css';
    s.textContent = [
      '#_hfv-drop{position:fixed;z-index:100050;background:#fff;border:1px solid #cbd5e1;border-radius:10px;',
      'box-shadow:0 18px 44px -16px rgba(15,23,42,.45);overflow:hidden;max-height:290px;overflow-y:auto;',
      'font:13px "IBM Plex Sans",system-ui,-apple-system,sans-serif}',
      '#_hfv-drop .hfv-it{display:flex;align-items:center;gap:9px;padding:9px 11px;cursor:pointer;border-bottom:1px solid #f1f5f9}',
      '#_hfv-drop .hfv-it:last-child{border-bottom:0}',
      '#_hfv-drop .hfv-it:hover,#_hfv-drop .hfv-it.virk{background:#eef4ff}',
      '#_hfv-drop .hfv-nm{flex:1;min-width:0;font-weight:600;color:#0f172a;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '#_hfv-drop .hfv-st{color:#64748b;font-weight:500}',
      '#_hfv-drop .hfv-l{font-family:ui-monospace,Consolas,monospace;font-size:11px;font-weight:700;color:#2563eb;background:#e0edff;border-radius:6px;padding:2px 7px;flex:none}',
      '#_hfv-drop .hfv-haus{padding:6px 11px;font-size:10.5px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:#b58a2b;background:#fcfbf7;border-bottom:1px solid #f1f5f9}',
      '.hfv-vorn{margin-top:5px;font-size:12px;line-height:1.35;display:flex;gap:6px;align-items:flex-start}',
      '.hfv-vorn.vara{color:#b45309}.hfv-vorn.ok{color:#15803d}',
    ].join('');
    document.head.appendChild(s);
  }

  let drop = null, virkI = -1, radir = [], seq = 0, tof = 0, verifTof = 0, inpNu = null;
  let sidastValid = '';   // norm gildi sem var valið/staðfest úr HMS
  let sjalfvirk = false;  // satt meðan við setjum reitinn sjálf — svo okkar eigin input-atburður endurræsi ekki leitina

  function dropEl() {
    if (drop) return drop;
    css();
    drop = document.createElement('div');
    drop.id = '_hfv-drop';
    drop.hidden = true;
    drop.addEventListener('mousedown', (e) => e.preventDefault());   // halda fókus í reitnum
    document.body.appendChild(drop);
    return drop;
  }

  function stadsetja(inp) {
    const d = dropEl();
    const r = inp.getBoundingClientRect();
    d.style.left = Math.round(r.left) + 'px';
    d.style.top = Math.round(r.bottom + 4) + 'px';
    d.style.width = Math.round(r.width) + 'px';
  }

  function loka() {
    if (drop && !drop.hidden) drop.hidden = true;
    virkI = -1; radir = [];
  }

  function syna(inp) {
    const d = dropEl();
    if (!radir.length) { loka(); return; }
    d.innerHTML = '<div class="hfv-haus">Staðfangaskrá HMS — veldu heimilisfang</div>' +
      radir.map((p, i) => '<div class="hfv-it' + (i === virkI ? ' virk' : '') + '" data-i="' + i + '">' +
        '<span class="hfv-nm">' + esc(p.gataNr) + (p.postnr ? ' <span class="hfv-st">· ' + esc(p.postnr + (p.stadur ? ' ' + p.stadur : '')) + '</span>' : '') + '</span>' +
        '<span class="hfv-l">L ' + esc(p.landnr) + '</span></div>').join('');
    stadsetja(inp);
    d.hidden = false;
  }

  function vornEl(inp, buaTil) {
    const akkeri = (inp.closest && inp.closest('.hfv-wrap')) || inp;   // undir reitnum, ekki inni í 🔍-umgjörðinni
    let v = akkeri.parentNode && akkeri.parentNode.querySelector(':scope > .hfv-vorn');
    if (!v && buaTil) {
      v = document.createElement('div');
      v.className = 'hfv-vorn';
      akkeri.insertAdjacentElement('afterend', v);
    }
    return v || null;
  }
  function setjaVorn(inp, tegund, txt) {
    const v = vornEl(inp, !!tegund);
    if (!v) return;
    if (!tegund) { v.remove(); return; }
    v.className = 'hfv-vorn ' + tegund;
    v.innerHTML = '<span>' + (tegund === 'ok' ? '✓' : '⚠') + '</span><span>' + esc(txt) + '</span>';
  }

  function velja(inp, p) {
    inp.value = p.canon;
    sidastValid = norm(p.canon);
    // Póstnúmer fylgir valinu (reiturinn er í sama glugga, stundum sprautaður inn af 14)
    if (p.postnr) {
      const pn = document.getElementById('nf-postnumer');
      if (pn) { pn.value = p.postnr; try { pn.dispatchEvent(new Event('input', { bubbles: true })); } catch (_) {} }
    }
    loka();
    // Láta appið vita án þess að endurræsa okkar eigin leit (14 fyllir t.d. póstnúmer af heimilisfangi).
    sjalfvirk = true;
    try { inp.dispatchEvent(new Event('input', { bubbles: true })); } catch (_) {}
    sjalfvirk = false;
    setjaVorn(inp, 'ok', 'Staðfang úr HMS — landnúmer ' + p.landnr + '.');
    try { inp.focus(); } catch (_) {}
  }

  async function leita(inp, thvinga) {
    const q = String(inp.value || '').trim();
    // Reiturinn ber nákvæmlega staðfangið sem var valið → engin þörf á tillögum (og kemur í veg fyrir
    // að listinn opnist aftur eftir val). sidastValid hreinsast um leið og notandinn breytir gildinu. 🔍 þvingar leit.
    if (!thvinga && sidastValid && norm(q) === sidastValid) { loka(); return; }
    sidastValid = '';
    if (q.length < 3 || !(window.Landnr && Landnr.search)) { loka(); return; }
    const my = ++seq;
    let rows = [];
    try { rows = await Landnr.search(q); } catch (_) { rows = []; }
    if (my !== seq || document.activeElement !== inp) return;
    const sed = new Set();
    radir = rows.map(thattaLabel).filter((p) => { const k = norm(p.canon) + '|' + p.landnr; if (sed.has(k)) return false; sed.add(k); return true; }).slice(0, 10);
    virkI = -1;
    syna(inp);
  }

  // Mjúk vörn (þegar reiturinn missir fókus / glugginn opnast): athugaReit hér að neðan — ✓/⚠ í reitnum.

  /* ── 02.12.2026 ✓/⚠ VIÐ HEIMILISFANG (Agnar: „bæta við leitartakka inn í heimilisfang og láta birtast Checkmark ef
     það finnur það, þá kanski auðveldara að finna fyrirtækin sem eru ekki rétt tengd") ─────────────────────────────
     Ein mæling, notuð á tveimur stöðum: fyrirtækjaglugganum (🔍 + merki inni í reitnum) og prófíl félagsins (500).
     landnr?greina=1 leiðréttir götuheitið þjónsmegin (broddstafir, þágufall, innsláttarvillur, póstnr/staður án kommu)
     og segir hvernig það var skrifað. ✓ = staðfang finnst í HMS eins og það er skráð (nefnifall eða þágufall, rétt
     póstnúmer og staður). ⚠ = finnst aðeins eftir leiðréttingu → tillaga að réttu heiti. ✕ = finnst ekki.
     LES AÐEINS; ekkert er vistað nema notandinn velji tillöguna í glugganum og ýti á Vista. */
  const fella = (s) => String(s || '').normalize('NFC').toLowerCase().replace(/ð/g, 'd').replace(/þ/g, 'th').replace(/æ/g, 'ae')
    .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  // Staður í þágufalli („108 Reykjavík", „220 Hafnarfirði", „200 Kópavogi", „270 Mosfellsbæ") er líka rétt.
  function stadarFoll(nf) {
    const s = String(nf || ''), f = [s];
    if (/bær$/.test(s)) f.push(s.replace(/bær$/, 'bæ'));
    else if (/fjörður$/.test(s)) f.push(s.replace(/fjörður$/, 'firði'));
    else if (/staðir$/.test(s)) f.push(s.replace(/staðir$/, 'stöðum'));
    else if (/ar$/.test(s)) f.push(s.replace(/ar$/, 'um'));
    else if (/ur$/.test(s)) f.push(s.replace(/ur$/, 'i'), s.replace(/ur$/, ''));   // Kópavogi, Bíldudal
    else if (/i$/.test(s)) f.push(s.replace(/i$/, 'a'));                           // Eyrarbakka
    else if (/(nes|foss|vatn|holt)$/.test(s)) f.push(s + 'i');
    return f.map(fella);
  }
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 3) return 9;
    let p = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n.push(Math.min(p[j] + 1, n[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))); p = n; }
    return p[b.length];
  }
  // Staðarheitið: póstnúmerið ræður. Bær má heita ýmsu („260 Njarðvík" = Reykjanesbær, „245 Suðurnesjabær" = Sandgerði),
  // svo það telst rangt aðeins ef það er (a) innsláttarvilla í réttu heiti („Reykkjavík") eða (b) ANNAR bær á
  // höfuðborgarsvæðinu („112 Kópavogi" — 112 er Reykjavík), eða (c) póstnúmerið stangast líka á.
  const HOFUDB = ['Reykjavík', 'Kópavogur', 'Garðabær', 'Hafnarfjörður', 'Seltjarnarnes', 'Mosfellsbær'];
  function stadurOk(typed, baer, pnSama) {
    if (!typed || !baer) return true;
    const t = fella(typed), form = stadarFoll(baer);
    if (form.includes(t)) return true;
    if (form.some((f) => lev(t, f) <= 2)) return false;          // innsláttarvilla
    if (!pnSama) return false;
    const annar = HOFUDB.find((b) => b !== baer && stadarFoll(b).includes(t));
    return !(annar && HOFUDB.includes(baer));
  }
  // Er HMS-staðfangið („Dalvegur 10-14", „Hátún 10C") sama hús og skráð var? Bil: númerið innan bilsins telst sama hús.
  function passar(gataNr, g) {
    if (g.husnr == null) return fella(String(gataNr).replace(/\s+\d.*$/, '')) === fella(g.nf || '');
    const m = /^(.*?)\s+(\d{1,4})\s*([^\d\s\-–])?(?:\s*[-–]\s*(\d{1,4}))?/.exec(String(gataNr));
    if (!m || fella(m[1]) !== fella(g.nf || '')) return false;
    const fra = +m[2], til = m[4] ? +m[4] : fra;
    if (fra === til) return fra === g.husnr && String(m[3] || '').toUpperCase() === String(g.bokst || '').toUpperCase();
    return g.husnr >= fra && g.husnr <= til;
  }
  const skodMinni = new Map();
  function skoda(q) {
    const k = norm(q);
    if (skodMinni.has(k)) return skodMinni.get(k);
    const p = (async () => {
      let d = null;
      try { d = await (await fetch('/.netlify/functions/landnr?greina=1&leit=' + encodeURIComponent(q), { signal: AbortSignal.timeout(20000) })).json(); }
      catch (_) { return { stada: 'villa', texti: 'Náði ekki í Staðfangaskrá HMS — reyndu aftur.' }; }
      const g = (d && d.greining) || {};
      const fall0 = g.form === 'nf' || g.form === 'tgf';
      // Staðfangaskrá fyrst (nákvæm staðföng): Landeignaskrá skráir lóðir („Laugavegur 116-120") og vantaði því hús.
      const sf = Array.isArray(g.stadfong) ? g.stadfong : [];
      if (sf.length) {
        const bok = String(g.bokst || '').toUpperCase();
        const s = g.husnr2 ? sf : sf.filter((p) => +p.husnr === +g.husnr && String(p.bokst || '') === bok);
        if (s.length) {
          const iPn = g.postnr ? s.filter((p) => +p.postnr === +g.postnr) : s;
          const b = (iPn.length ? iPn : s)[0];
          const baer = stadurAf(b.postnr);
          const nrT = g.husnr2 ? g.husnr + (bok || '') + '-' + g.husnr2 : b.husnr + (b.bokst || '');
          const t = { gataNr: b.gata + ' ' + nrT, postnr: String(b.postnr || ''), stadur: baer, landnr: b.landnr };
          t.canon = t.gataNr + (t.postnr ? ', ' + t.postnr + (baer ? ' ' + baer : '') : '');
          const pnOk = !g.postnr || iPn.length > 0;
          const stOk = stadurOk(g.stadur, baer, pnOk);
          if (fall0 && pnOk && stOk) return { stada: 'ok', landnr: b.landnr, texti: 'Staðfest í Staðfangaskrá HMS — ' + t.gataNr + (t.postnr ? ', ' + t.postnr : '') + ' · L ' + b.landnr + (g.form === 'tgf' ? ' (þágufall)' : '') + '.' };
          const af = [];
          if (g.form === 'stafsetning') af.push('stafsetning götu');
          else if (g.form === 'villa') af.push('götuheiti leiðrétt (' + g.gata + ' → ' + g.nf + ')');
          if (!pnOk) af.push('póstnúmer ' + g.postnr + ' → ' + t.postnr);
          if (!stOk) af.push('staður „' + g.stadur + '" → ' + baer);
          return { stada: 'laga', tillaga: t, texti: 'Rétt í HMS: ' + t.canon + (af.length ? ' (' + af.join(', ') + ')' : '') + '.' };
        }
        const til = sf.filter((p) => +p.husnr === +g.husnr).map((p) => p.husnr + p.bokst);
        if (til.length) return { stada: 'laga', texti: 'Húsnúmerið ' + g.husnr + bok + ' er ekki sérstakt staðfang í HMS — til eru: ' + til.slice(0, 6).join(', ') + '.' };
      }
      const rows = ((d && d.results) || []).map(thattaLabel);
      if (!rows.length) return { stada: 'finnst', texti: 'Finnst ekki í Staðfangaskrá HMS' + (g.nf ? ' (nálægasta gata: ' + g.nf + ')' : '') + '.' };
      const nrStr = g.husnr != null ? g.husnr + (g.bokst || '') + (g.husnr2 ? '-' + g.husnr2 : '') : '';
      const iPn = g.postnr ? rows.filter((p) => +p.postnr === +g.postnr) : rows;
      const sama = (iPn.length ? iPn : rows).filter((p) => passar(p.gataNr, g));
      const best = sama[0] || (iPn.length ? iPn : rows)[0];
      const fall = g.form === 'nf' || g.form === 'tgf';
      const pnOk = !g.postnr || +best.postnr === +g.postnr;
      const stOk = stadurOk(g.stadur, best.stadur, pnOk);
      // Sama staðfang á fleiri landnúmerum (Stakkholt 3) er samt rétt heimilisfang.
      if (fall && pnOk && stOk && sama.length) {
        return { stada: 'ok', landnr: best.landnr, texti: 'Staðfest í HMS — ' + best.gataNr + (best.postnr ? ', ' + best.postnr : '') + ' · L ' + best.landnr + (g.form === 'tgf' ? ' (þágufall)' : '') + '.' };
      }
      const af = [];
      if (!fall && g.form === 'stafsetning') af.push('stafsetning götu');
      else if (!fall && g.form === 'villa') af.push('götuheiti leiðrétt (' + g.gata + ' → ' + g.nf + ')');
      if (!pnOk) af.push('póstnúmer ' + g.postnr + ' → ' + best.postnr);
      if (!stOk) af.push('staður „' + g.stadur + '" → ' + best.stadur);
      if (!sama.length) af.push('húsnúmerið ' + nrStr + ' er ekki sérstakt staðfang');
      return { stada: 'laga', tillaga: best, texti: 'Rétt í HMS: ' + best.canon + (af.length ? ' (' + af.join(', ') + ')' : '') + '.' };
    })();
    skodMinni.set(k, p);
    p.then((r) => { if (r.stada === 'villa') skodMinni.delete(k); });
    return p;
  }
  const MERKI = { ok: ['✓', '#15803d', '#dcfce7'], laga: ['⚠', '#b45309', '#fef3c7'], finnst: ['✕', '#b91c1c', '#fee2e2'], villa: ['?', '#64748b', '#f1f5f9'], bida: ['…', '#64748b', '#f1f5f9'] };

  function cssMerki() {
    if (document.getElementById('_hfv-css2')) return;
    const s = document.createElement('style'); s.id = '_hfv-css2';
    s.textContent = [
      '.hfv-wrap{position:relative;display:block}',
      '.hfv-wrap>#nf-heimilisfang{padding-right:84px!important;width:100%;box-sizing:border-box}',
      '.hfv-tool{position:absolute;right:6px;top:50%;transform:translateY(-50%);display:flex;gap:4px;align-items:center}',
      '.hfv-leit{all:unset;cursor:pointer;width:32px;height:32px;display:grid;place-items:center;border-radius:8px;font-size:15px;color:#334155;background:#f1f5f9;border:1px solid #cbd5e1}',
      '.hfv-leit:hover{background:#e2e8f0}',
      '.hfv-stada{width:32px;height:32px;display:grid;place-items:center;border-radius:50%;font-weight:800;font-size:16px;cursor:help}',
      '.hfv-nota{all:unset;cursor:pointer;margin-left:6px;font-weight:700;text-decoration:underline;color:#1d4ed8}',
      '.hfv-pmerki{display:inline-grid;place-items:center;width:22px;height:22px;border-radius:50%;font-weight:800;font-size:13px;margin-left:8px;vertical-align:middle;cursor:help;line-height:1}',
      '.hfv-pmerki.laga,.hfv-pmerki.finnst{cursor:pointer}',
      '.hfv-landnr-lina{display:block;margin-top:4px;font-size:12.5px;line-height:1.35;color:#475569}',
      '.hfv-landnr-lina b{color:#141822;font-weight:800}',
      '.hfv-landnr-lina a,.hfv-landnr-lina button.hfv-ln-teikn{all:unset;cursor:pointer;color:#1d4ed8;font-weight:700;text-decoration:underline}',
      '.hfv-landnr-lina a:hover,.hfv-landnr-lina button.hfv-ln-teikn:hover{color:#1e40af}',
    ].join('');
    document.head.appendChild(s);
  }
  function teiknaMerki(el, r) {
    const m = MERKI[r.stada] || MERKI.villa;
    el.textContent = m[0]; el.style.color = m[1]; el.style.background = m[2];
    el.title = r.texti || '';
    el.setAttribute('aria-label', r.texti || '');
    el.classList.remove('ok', 'laga', 'finnst', 'villa', 'bida'); el.classList.add(r.stada);
  }

  // Fyrirtækjaglugginn: 🔍 + merki inni í reitnum; ⚠ sýnir tillöguna undir reitnum með „Nota".
  function festaVerkfaeri(inp) {
    if (!inp || inp.dataset.hfvTool === '1') return;
    cssMerki();
    inp.dataset.hfvTool = '1';
    const wrap = document.createElement('span');
    wrap.className = 'hfv-wrap';
    inp.parentNode.insertBefore(wrap, inp);
    wrap.appendChild(inp);
    const tool = document.createElement('span');
    tool.className = 'hfv-tool';
    tool.innerHTML = '<span class="hfv-stada" hidden></span><button type="button" class="hfv-leit" title="Leita í Staðfangaskrá HMS" aria-label="Leita að heimilisfangi">🔍</button>';
    wrap.appendChild(tool);
    tool.querySelector('.hfv-leit').addEventListener('mousedown', (e) => e.preventDefault());
    tool.querySelector('.hfv-leit').addEventListener('click', () => {
      inpNu = inp; sidastValid = '';
      try { inp.focus(); } catch (_) {}
      leita(inp, true);
      athugaReit(inp);
    });
  }
  async function athugaReit(inp) {
    festaVerkfaeri(inp);
    const q = String(inp.value || '').trim();
    const st = inp.parentNode && inp.parentNode.querySelector('.hfv-stada');
    inp.dataset.hfvAthugad = q;
    if (!st) return;
    if (q.length < 3 || /^p[óo]sth[óo]lf|^box\b/i.test(q)) { st.hidden = true; setjaVorn(inp, null); return; }
    st.hidden = false; teiknaMerki(st, { stada: 'bida', texti: 'Athuga í HMS…' });
    const r = await skoda(q);
    if (inp.dataset.hfvAthugad !== q) return;   // gildinu breytt á meðan
    teiknaMerki(st, r);
    if (r.stada === 'ok') setjaVorn(inp, 'ok', r.texti);
    else if (r.stada === 'laga') {
      setjaVorn(inp, 'vara', r.texti);
      const v = vornEl(inp, false);
      if (v && r.tillaga) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'hfv-nota'; b.textContent = 'Nota rétta heitið';
        b.addEventListener('click', () => { velja(inp, r.tillaga); athugaReit(inp); });
        v.lastChild.appendChild(b);
      }
    } else if (r.stada === 'finnst') setjaVorn(inp, 'vara', r.texti + ' Ýttu á 🔍 eða skrifaðu götuna til að fá tillögur.');
    else setjaVorn(inp, null);
  }
  // Glugginn opnast við smell (Breyta / Nýtt fyrirtæki) — athugað um leið, án MutationObserver.
  function athugaOpinnGlugga() {
    const inp = document.getElementById('nf-heimilisfang');
    if (!inp || !inp.offsetParent) return;
    if (inp.dataset.hfvAthugad === String(inp.value || '').trim()) return;
    athugaReit(inp);
  }
  document.addEventListener('click', () => { setTimeout(athugaOpinnGlugga, 450); setTimeout(athugaOpinnGlugga, 1400); }, true);

  // Prófíll félagsins (500): <span class="hfv-pmerki" data-adr="…"> við heimilisfangið.
  function skanna(rot) {
    cssMerki();
    (rot || document).querySelectorAll('.hfv-pmerki[data-adr]').forEach(async (el) => {
      const q = el.getAttribute('data-adr') || '';
      if (el.dataset.hfvQ === q) return;
      el.dataset.hfvQ = q;
      if (q.length < 3) { el.hidden = true; return; }
      teiknaMerki(el, { stada: 'bida', texti: 'Athuga heimilisfangið í HMS…' });
      const r = await skoda(q);
      if (el.dataset.hfvQ !== q) return;
      teiknaMerki(el, r.stada === 'laga' || r.stada === 'finnst' ? Object.assign({}, r, { texti: r.texti + ' Smelltu til að laga.' }) : r);
      syncLandnrLina(el, r);
    });
  }
  // Landnúmer-lína beint undir heimilisfanginu í prófílnum (Agnar 09.12.2026: „settu landnúmerið fyrir neðan
  // heimilsfangið, þá allavega veit ég að ég geti sótt teikningarnar"). Landnúmerið kemur úr sömu HMS-uppflettingu
  // og ✓-merkið (skoda → r.landnr), svo engin aukaköll. Birtist aðeins þegar staðfangið er staðfest í HMS.
  function syncLandnrLina(el, r) {
    const hys = el.parentNode; if (!hys) return;
    let lina = hys.querySelector(':scope > .hfv-landnr-lina');
    if (!r || !r.landnr) { if (lina) lina.remove(); return; }
    if (!lina) { lina = document.createElement('div'); lina.className = 'hfv-landnr-lina'; hys.appendChild(lina); }
    lina.dataset.stadur = el.getAttribute('data-adr') || '';
    lina.innerHTML = '📐 Landnúmer <b>L' + esc(r.landnr) + '</b> · ' +
      (window.TeikningaForskodun
        ? '<button type="button" class="hfv-ln-teikn" data-ln="' + esc(r.landnr) + '">sækja teikningar</button>'
        : '<a href="https://geo.fasteignaskra.is/landeignaskra/' + esc(r.landnr) + '" target="_blank" rel="noopener">skoða í Landeignaskrá</a>');
  }
  document.addEventListener('click', (e) => {
    const el = e.target.closest && e.target.closest('.hfv-pmerki.laga, .hfv-pmerki.finnst');
    if (!el) return;
    e.preventDefault(); e.stopPropagation();
    const fid = window._currentCompanyId, C = window.Companies;
    if (C && C.openEdit && fid) { const r = C.openEdit(+fid); if (r && r.then) r.then(() => setTimeout(athugaOpinnGlugga, 200)); }
  }, true);
  // „sækja teikningar" í landnúmer-línunni → opna teikningaforskoðun á landnúmerinu (sama og 363/451 nota).
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('.hfv-ln-teikn[data-ln]');
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const ln = b.getAttribute('data-ln');
    const lina = b.closest('.hfv-landnr-lina');
    const stadur = lina ? (lina.dataset.stadur || '') : '';
    if (window.TeikningaForskodun && ln) { try { TeikningaForskodun.opna(ln, stadur, null, { sia: 'grunn' }); } catch (_) {} }
  }, true);
  window.HeimilisfangVal = { skoda, skanna, athugaReit };

  // ── Delegation: virkjast fyrir #nf-heimilisfang í hvert sinn sem glugginn opnast ──────────────
  document.addEventListener('focusin', (e) => {
    const inp = e.target;
    if (!inp || inp.id !== 'nf-heimilisfang' || inp.dataset.hfv === '1') { if (inp && inp.id === 'nf-heimilisfang') inpNu = inp; return; }
    inp.dataset.hfv = '1';
    inpNu = inp;
    inp.setAttribute('autocomplete', 'off');
    festaVerkfaeri(inp);

    inp.addEventListener('input', () => {
      clearTimeout(tof); clearTimeout(verifTof); setjaVorn(inp, null);
      const st = inp.parentNode && inp.parentNode.querySelector('.hfv-stada'); if (st && !sjalfvirk) st.hidden = true;
      inp.dataset.hfvAthugad = '';
      tof = setTimeout(() => leita(inp), 240);
    });
    inp.addEventListener('keydown', (ev) => {
      if (drop && !drop.hidden && radir.length) {
        if (ev.key === 'ArrowDown') { ev.preventDefault(); virkI = Math.min(radir.length - 1, virkI + 1); syna(inp); return; }
        if (ev.key === 'ArrowUp') { ev.preventDefault(); virkI = Math.max(0, virkI - 1); syna(inp); return; }
        if (ev.key === 'Enter' && virkI >= 0) { ev.preventDefault(); velja(inp, radir[virkI]); return; }
        if (ev.key === 'Escape') { ev.preventDefault(); loka(); return; }
      }
    });
    inp.addEventListener('blur', () => {
      setTimeout(() => { if (inpNu === inp) loka(); }, 150);
      clearTimeout(verifTof);
      verifTof = setTimeout(() => { if (inp.dataset.hfvAthugad !== String(inp.value || '').trim()) athugaReit(inp); }, 220);
    });
  }, true);

  // Dropdown-smellur (festur einu sinni; delegation á body)
  document.addEventListener('click', (e) => {
    const it = e.target.closest && e.target.closest('#_hfv-drop .hfv-it');
    if (it && inpNu) velja(inpNu, radir[+it.dataset.i]);
  });
  window.addEventListener('scroll', () => { if (drop && !drop.hidden && inpNu) stadsetja(inpNu); }, true);
  window.addEventListener('resize', () => { if (drop && !drop.hidden && inpNu) stadsetja(inpNu); });

  console.log('[patch-533] heimilisfang-val tilbúið — staðfanga-tillögur á #nf-heimilisfang');
})();
/* === END HEIMILISFANG-VAL === */
