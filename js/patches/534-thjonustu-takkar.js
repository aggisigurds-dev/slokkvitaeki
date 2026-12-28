/* === 534 — ÞJÓNUSTU-TAKKAR Á FYRIRTÆKJAPRÓFÍLNUM — 26.11.2026 =====================================================
 *
 * Agnar 26.11.2026: „vil bara helvítis takka bæta í þjónustu í brunakerfinu og slökkvikerfinu." Hann stóð á prófíl
 * Völuteigs 29 og fann enga leið til að setja eignina SJÁLFUR í Slökkvitækjaþjónustu eða Brunakerfisþjónustu — „+ Bæta
 * við þjónustu" opnaði bara kerfaskráninguna (450), sem er annað (hvaða kerfi eru til staðar), ekki þjónustuaðild.
 *
 * Þessi patch bætir EINNI rönd efst á prófílinn (beint undir hausnum) með tveimur hnöppum:
 *   ＋ Slökkvitækjaþjónusta   ·   ＋ Brunakerfisþjónusta
 * Smellur skráir/fjarlægir eignina úr þjónustunni — NÁKVÆMLEGA sama vistun og 157 `toggleService`:
 *   ars → AppSettings.arsskodun_customers  (equipment-hluturinn er það sem _hasArs les)
 *   bk  → AppSettings.brunakerfi_customers
 * Er eignin þegar í þjónustu sýnir hnappurinn „✓ … í þjónustu" og smellur fjarlægir hana (með staðfestingu).
 *
 * Sjálfstætt: engin breyting á 500. Röndin er beint barn #companies-main án `data-p2t`, svo hún sést á ÖLLUM flipum
 * (merkja() í 500 lætur óþekkt spjöld í friði). inline order:1 → undir haus, ofan við flipaefnið.
 * ================================================================================================================ */
(() => {
  if (window.__thjonustuTakkar534) return;
  window.__thjonustuTakkar534 = true;

  const ID = '_svc534';
  const SANS = '"IBM Plex Sans",system-ui,-apple-system,sans-serif';
  const MONO = '"JetBrains Mono",ui-monospace,monospace';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const AS = () => window.AppSettings;

  const opidFid = () => {
    const n = parseInt(window._currentCompanyId != null ? window._currentCompanyId : (window.Companies && Companies.currentId), 10);
    return isFinite(n) && n > 0 ? n : null;
  };
  const company = (fid) => ((window.Companies && Companies.list) || []).find((c) => +c.id === +fid) || null;

  /* ── AÐILD (sama rök og 157 _hasArs / _hasBru) ──────────────────────────────────────────────────────────── */
  function inBk(fid) {
    const m = (AS() && AS().path && AS().path('brunakerfi_customers')) || {};
    return !!m[String(fid)];
  }
  function inArs(fid) {
    const c = company(fid);
    if (c && c.er_i_thjonustu === true) return true;
    const m = (AS() && AS().path && AS().path('arsskodun_customers')) || {};
    const a = m[String(fid)];
    if (!a) return false;
    if (a.removed_from_service_at || a.subscribed === false) return false;
    return a.subscribed === true || Object.values(a.equipment || {}).some((v) => +v > 0);   // tómur reitur er ekki þjónusta — sama og 153
  }

  /* ── VATNSÚÐAKERFI (28.11.2026, Agnar: „hafa í samræmi … í þjónustu") ─────────────────────────────────────────
   * Heimildin er stadur_kerfi (449a/450: til_stadar='ja' + þjónustuaðili 'okkar'), ekki AppSettings — sama röð og
   * „+ Skrá í þjónustu hjá okkur" í Kerfi og þjónusta skrifar. Lesið um Flokkun.stadur (skyndiminni 60 s), skrifað um
   * Flokkun.vistaKerfi. Breyting tilkynnt með 'ud539:uppfaert' svo prófíllinn (500) og vinnuformið (539) endurteiknist. */
  /* 30.11.2026 (Agnar: „skrá Center Hotels í stigleiðsluþjónustu … geturðu sett slíkt upp"): sama leið alhæfð — hvert kerfi
   * sem á ekki eigið blobb (vatnsúðakerfi, stigleiðsla, næstu tegundir) er EIN lína hér. Kóðinn er `kerfi.kodi`. */
  const KT = {
    ud: { kerfi: 'vatnsudakerfi', a: '✓ Í vatnsúðakerfisþjónustu', af: '＋ Vatnsúðakerfisþjónusta', merki: 'vatnsúðakerfisþjónustu' },
    st: { kerfi: 'stigleidsla', a: '✓ Í stigleiðsluþjónustu', af: '＋ Stigleiðsluþjónusta', merki: 'stigleiðsluþjónustu' },
    ne: { kerfi: 'neydarlysing', a: '✓ Í neyðarlýsingarþjónustu', af: '＋ Neyðarlýsingarþjónusta', merki: 'neyðarlýsingarþjónustu' },   // 27.12.2026 (591)
  };
  const UD = KT.ud.kerfi;
  const _kt = new Map();   // 'svc:fid' → { okkar, t, bid }
  function ktStada(svc, fid) {
    const lyk = svc + ':' + fid, x = _kt.get(lyk);
    if (x && (x.bid || Date.now() - x.t < 60000)) return x;
    const bid = { okkar: !!(x && x.okkar), t: x ? x.t : 0, bid: true };
    _kt.set(lyk, bid);
    const F = window.Flokkun;
    if (!F || !F.stadur) { bid.bid = false; return bid; }
    F.stadur(fid).then((g) => {
      // ein sókn svarar öllum kerfunum — fyllum þau öll svo næsti takki spyrji ekki aftur
      Object.keys(KT).forEach((k) => {
        const r = ((g && g.kerfi) || []).find((q) => q.kerfi === KT[k].kerfi);
        _kt.set(k + ':' + fid, { okkar: !!(r && r.til_stadar === 'ja' && F.erOkkar(r.thjonustuadili)), t: Date.now() });
      });
      try { festa(); } catch (_) {}
    }).catch(() => { _kt.set(lyk, { okkar: !!(x && x.okkar), t: Date.now() }); });
    return bid;
  }
  const udStada = (fid) => ktStada('ud', fid);
  document.addEventListener('ud539:uppfaert', (e) => { const fid = e && e.detail && +e.detail.fid; if (fid) Object.keys(KT).forEach((k) => _kt.delete(k + ':' + fid)); try { festa(); } catch (_) {} });

  /* ── VISTUN — sama leið og 157 og 158 ──────────────────────────────────────────────────────────
   * ars: FyrirtaekjaThjonusta.setja (157): nóta í AppSettings.arsskodun_customers OG per-röð skrif á fyrirtaeki.er_i_thjonustu — það er
   *      HIÐ raunverulega þjónustuflokks-merki (153:595), ónæmt fyrir stale settings-blobbi annarrar vélar.
   * bk:  AppSettings.brunakerfi_customers. null fjarlægir (deepMerge fjarlægir ekki lykil).
   * Þröngur patch: AÐEINS þetta félag fer í vistun. */
  async function toggle(fid, svc, add) {
    if (KT[svc]) {
      const F = window.Flokkun, kodi = KT[svc].kerfi;
      if (!F || !F.vistaKerfi) { alert('Kerfaskráin (449a) er ekki tilbúin — endurhlaðið síðuna'); return false; }
      try {
        const rod = await F.vistaKerfi(fid, kodi, add ? { til_stadar: 'ja', thjonustuadili: 'okkar' } : { thjonustuadili: null });
        _kt.set(svc + ':' + fid, { okkar: !!(rod && rod.til_stadar === 'ja' && F.erOkkar(rod.thjonustuadili)), t: Date.now() });
        // R7 (docs/GAGNALIKAN.md): þjónustuaðild skrifast LÍKA í `thjonusta` um thjonusta_setja (röð + atburður). Kerfaskráin er það
        // sem þessi rönd og 450 lesa; bregðist þetta kall stendur hún rétt, en misræmið er skráð svo það sjáist (ekki þagað).
        try {
          const sb = window.DB && window.DB.sb;
          const r = sb ? await sb.rpc('thjonusta_setja', { p_fid: +fid, p_kerfi: kodi, p_i_thjonustu: !!add, p_af: 'thjonustu-takkar (534)' }) : { error: { message: 'DB.sb vantar' } };
          if (r && r.error) throw r.error;
        } catch (e2) { try { if (window.logProblem) window.logProblem('thjonusta_setja_brast', kodi + ' fid ' + fid + ': ' + String((e2 && e2.message) || e2).slice(0, 120), { severity: 'warn' }); } catch (_) {} }
        try { document.dispatchEvent(new CustomEvent('ud539:uppfaert', { detail: { fid } })); } catch (_) {}
        return true;
      } catch (e) { console.warn('[534] ' + kodi, e); return false; }
    }
    if (!AS() || !AS().save) { alert('AppSettings ekki tilbúið'); return false; }
    if (svc === 'ars') {
      // 24.12.2026: sama fall og 157/158 (merkið á fyrirtaeki, þröng nóta, saga). Áður fór ALLT kortið upp og úrskráning setti nótuna á null.
      try { if (!(await window.FyrirtaekjaThjonusta.setja(fid, add, 'thjonustu-takkar'))) alert(window.FyrirtaekjaThjonusta.BID); return true; }
      catch (e) { console.warn('[534] er_i_thjonustu', e); return false; }
    }
    // null = „ekki í þjónustu" (_hasBru er !!gildi)
    try { return (await AS().save({ brunakerfi_customers: { [String(fid)]: add ? { co_id: +fid } : null } })) !== false; }
    catch (_) { return false; }
  }

  /* ── CSS ────────────────────────────────────────────────────────────────────────────────────────────────── */
  function injectCss() {
    if (document.getElementById(ID + '-css')) return;
    const st = document.createElement('style'); st.id = ID + '-css';
    st.textContent = [
      /* ── 1. ÞJÓNUSTUR Í HAUSNUM (30.11.2026) ──
         Agnar: „losna við þjónusta gluggann þarna uppi, færa frekar upp, svo standi Slökkvitækjaþjónusta,
         brunakerfisþjónusta, og síðan núna Stigleiðsluþjónusta … það sem er í þjónustu núna."
         Röndin er farin. Í kennitölulínunni standa AÐEINS virku þjónusturnar, hver í sínum málmlit (sömu
         litir og fliparnir og merkin bera). Smellur opnar gluggann þar sem þeim er breytt. */
      '#_svc534p{display:inline-flex;align-items:center;gap:5px;flex-wrap:wrap}',
      '#_svc534p .svc-p{font:700 11px ' + MONO + ';letter-spacing:.04em;color:#fff;border-radius:5px;padding:2px 8px;cursor:pointer;border:0;' +
        'box-shadow:inset 0 1px 0 rgba(255,255,255,.22);text-shadow:0 1px 1px rgba(0,0,0,.45)}',
      '#_svc534p .svc-p:hover{filter:brightness(1.18)}',
      '#_svc534p .svc-p[data-svc="ars"]{background:linear-gradient(145deg,#06331a,#16783f)}',
      '#_svc534p .svc-p[data-svc="bk"]{background:linear-gradient(145deg,#380506,#971515)}',
      '#_svc534p .svc-p[data-svc="ud"]{background:linear-gradient(145deg,#0b3350,#2d8ac6)}',
      '#_svc534p .svc-p[data-svc="st"]{background:linear-gradient(145deg,#3d2606,#a86a17)}',
      '#_svc534p .svc-p[data-svc="ne"]{background:linear-gradient(145deg,#0a3b3f,#177a7e)}',
      '#_svc534p .svc-p.engin{background:rgba(255,255,255,.14);color:#d9dee6;text-shadow:none}',

      /* ── 2. AÐGERÐIR Í GRÁA KASSANUM ──
         Agnar: „færa búnaðargreiningu, og greininga fasteignar niður í gráa kassann, einhvernstaðar á góðann stað."
         Þær fara í takkaröndina undir myndinni, við hlið Teikninga — sami staður, sama stærð. */
      '#companies-main .p2-mynd .tak [data-534a]{display:contents}',
      '#companies-main .p2-mynd .tak .svc-a{flex:1;justify-content:center;cursor:pointer;border-radius:9px;padding:9px 12px;font:700 13px ' + SANS + ';border:1.5px solid;display:inline-flex;align-items:center;gap:6px;white-space:nowrap}',
      '#companies-main .p2-mynd .tak .svc-a.bgr{background:linear-gradient(180deg,#3d4048,#1c1e23);color:#eef1f4;border-color:#000;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 2px 6px rgba(0,0,0,.35)}',
      '#companies-main .p2-mynd .tak .svc-a.gr{background:#fff;color:#2b4a6b;border-color:#c0d2e4;box-shadow:inset 0 1px 0 rgba(255,255,255,.85),0 1px 3px rgba(10,14,22,.12)}',
      '#companies-main .p2-mynd .tak .svc-a:hover{filter:brightness(1.07)}',
      '#companies-main .p2-mynd .tak{flex-wrap:wrap;gap:5px}',
      '#companies-main .p2-mynd .tak > button{min-width:min-content;height:auto}',
      '#companies-main .p2-mynd .tak :is(button,.svc-a){min-height:44px;white-space:normal;text-align:center;line-height:1.15;padding-inline:13px}',
      '#companies-main .p2-mynd .tak .svc-a{padding-inline:5px 13px}',
      /* Ljósin koma á eftir tökkunum og mega ekki breyta breidd þeirra: bil 6 + ljós 7 + spássíur −13 = 0. Þau sitja í innri spássíunni. */
      '#companies-main .p2-mynd .tak [data-tilbuid="1"]::after{content:"";width:7px;height:7px;flex:none;border-radius:50%;background:#35d384;box-shadow:0 0 0 2px #125a3a,0 0 7px #35d38488;margin-inline:-3px -10px}',
      '#companies-main .p2-mynd .tak [data-takn="1"]::before{content:"";width:7px;height:7px;flex:none;border-radius:50%;background:#58b8ff;box-shadow:0 0 0 2px #0f3b63,0 0 7px #58b8ff88;margin-inline:-10px -3px}',
      '#companies-main .p2-mynd .tak .svc-a svg{opacity:.85;flex:none}',
      '#companies-main .p2-mynd .ram .chips{max-width:calc(100% - 16px)}',
      '#companies-main .p2-mynd .ram .chips span[data-534t]{background:#0a5cad;text-transform:uppercase;display:inline-flex;align-items:center;gap:5px}',
      '#companies-main .p2-mynd .ram .chips span[data-534t] svg{width:1.35em;height:1.35em;flex:none}',
    ].join('\n');
    (document.head || document.documentElement).appendChild(st);
  }

  /* ── TEIKNING ───────────────────────────────────────────────────────────────────────────────────────────── */
  const HEITI = { ars: 'Slökkvitækjaþjónusta', bk: 'Brunakerfisþjónusta', ud: 'Vatnsúðakerfisþjónusta', st: 'Stigleiðsluþjónusta', ne: 'Neyðarlýsingarþjónusta' };
  const RODIN = ['ars', 'bk', 'ud', 'st', 'ne'];
  function stodur(fid) {
    return { ars: inArs(fid), bk: inBk(fid), ud: udStada(fid).okkar, st: ktStada('st', fid).okkar, ne: ktStada('ne', fid).okkar };
  }
  /* Hausinn: aðeins það sem er Í ÞJÓNUSTU núna. Ekkert í þjónustu → eitt dauft merki sem opnar listann.
     30.11.2026 (eftir „skýra allar þjónustur"): stöðumerkin í hausnum bera nú heiti þjónustunnar sjálf
     (SLÖKKVITÆKJAÞJÓNUSTA, BRUNAKERFISÞJÓNUSTA …). Þjónusta sem á slíkt merki fær því EKKI líka merki hér —
     annars stæði sama orðið tvisvar í sama haus. Merkin hér eru fyrir þjónustur sem bera ekkert stöðumerki
     (t.d. skráð í þjónustu en engin skoðun enn). */
  function medMerki() {
    const ut = {};
    // 28.12.2026 (afköst): var leit í öllu skjalinu (~90 þús. hnútar), 100–180 sinnum við hverja opnun. Merkin eru aðeins í prófílnum.
    const main = document.getElementById('companies-main');
    if (main) main.querySelectorAll('.p2-skod .t, .p2-merkid .t').forEach((e) => {
      ut[(e.textContent || '').trim().toUpperCase()] = 1;
    });
    return ut;
  }
  function pillHtml(fid) {
    const s = stodur(fid);
    const virk = RODIN.filter((k) => s[k]);
    if (!virk.length) return '<button type="button" class="svc-p engin" data-svc-opna="1">Ekki í þjónustu — bæta við</button>';
    const haft = medMerki();
    const synd = virk.filter((k) => !haft[HEITI[k].toUpperCase()]);
    if (!synd.length) return '';
    return synd.map((k) => '<button type="button" class="svc-p" data-svc="' + k + '" data-svc-opna="1" title="Breyta þjónustuaðild">' + HEITI[k] + '</button>').join('');
  }
  function aHtml(fid) {
    return '<button type="button" class="svc-a bgr" data-p2="bgr">Búnaðargreining</button>' +
      (+fid > 0 ? '<button type="button" class="svc-a gr _greining-takki" data-co="' + (+fid) + '" title="Greining fasteignar — sækir skráningartöflu, byggingarlýsingu, Staðfangaskrá og OpenStreetMap og fyllir tóma reiti á prófílnum">' +
        '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.6 15.6 5 5"/></svg>Greining fasteignar</button>' : '');
  }
  /* ── EIN LEIÐ Í ÞJÓNUSTUAÐILD: TAFLAN „AÐRAR ÞJÓNUSTUR" ────────────────────────────────────────────────
     Agnar 30.11.2026: „Hafa í Aðrar þjónustur, bara lista yfir allar þjónustur í boði, og síðan hægt að haka við …
     þetta fyrir neðan sem á að setja í þjónustu er voða erfitt … reyna aðeins að einfalda."
     Þess vegna er enginn sérstakur gluggi hér: bæði merkin í hausnum og „Bæta við þjónustu" í ⋯-valmyndinni
     opna ÞANN lista (500 teiknar hann, hakdálkurinn kallar á `vixla` hér fyrir neðan). Ein tafla, einn staður. */
  function opnaGlugga() {
    const fid = opidFid(); if (!fid) { alert('Opnaðu fyrirtæki fyrst'); return; }
    const flipi = document.querySelector('#p2-flipar button[data-t="adrar"]');
    if (flipi) flipi.click();
    const t = document.getElementById('p2-adrar');
    if (t) setTimeout(() => { try { t.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (_) { t.scrollIntoView(); } }, 60);
  }

  /* Skrifleið fyrir hakdálkinn: kerfiskóði (sami og `data-kerfi` í 450) → rétt vistun.
     Kjarnaþjónusturnar fjórar eiga sínar geymslur (blobb / kerfaskrá); allar aðrar fara beint í kerfaskrána. */
  const KODI_SVC = { slokkvitaeki: 'ars', brunavidvorunarkerfi: 'bk', vatnsudakerfi: 'ud', stigleidsla: 'st', neydarlysing: 'ne' };
  async function vixla(fid, kodi, add) {
    const svc = KODI_SVC[kodi];
    if (svc) return toggle(fid, svc, add);
    const F = window.Flokkun;
    if (!F || !F.vistaKerfi) { alert('Kerfaskráin (449a) er ekki tilbúin — endurhlaðið síðuna'); return false; }
    try {
      await F.vistaKerfi(fid, kodi, add ? { til_stadar: 'ja', thjonustuadili: 'okkar' } : { thjonustuadili: null });
      try {
        const sb = window.DB && window.DB.sb;
        const r = sb ? await sb.rpc('thjonusta_setja', { p_fid: +fid, p_kerfi: kodi, p_i_thjonustu: !!add, p_af: 'adrar-tafla (500)' }) : { error: { message: 'DB.sb vantar' } };
        if (r && r.error) throw r.error;
      } catch (e2) { try { if (window.logProblem) window.logProblem('thjonusta_setja_brast', kodi + ' fid ' + fid + ': ' + String((e2 && e2.message) || e2).slice(0, 120), { severity: 'warn' }); } catch (_) {} }
      try { document.dispatchEvent(new CustomEvent('ud539:uppfaert', { detail: { fid } })); } catch (_) {}
      return true;
    } catch (e) { console.warn('[534] ' + kodi, e); return false; }
  }

  const vinnustada = new Map();
  const ADGERDIR = [
    ['[data-p2="opna-teikn"]', 'Teikningar', 'Vistaðar teikningar'],
    ['[data-p2="bgr"]', 'Búnaðargreining', 'Vinnublað með teikningu tiltækt'],
    ['._greining-takki', 'Greining fasteignar', 'Ítarlegar fasteignaupplýsingar tiltækar']
  ];

  function merkiVinnustodu(main, stodur, takn) {
    main.querySelectorAll('.p2-mynd .tak').forEach(tak => {
      ADGERDIR.forEach(([selector, texti, heiti], i) => {
        const takki = tak.querySelector(selector);
        if (!takki) return;
        // Bláa ljósið (vinstra megin) á aðeins heima á Teikningar-takkanum — sjá taknStada.
        const blatt = i === 0 && !!(stodur[0] && takn && takn.kveikt);
        if (blatt) takki.dataset.takn = '1'; else delete takki.dataset.takn;
        const skyring = blatt ? heiti + '. ' + takn.texti : heiti;
        if (stodur[i]) {
          takki.dataset.tilbuid = '1';
          takki.setAttribute('aria-description', skyring);
          takki.title = texti + ' — ' + skyring;
        } else {
          delete takki.dataset.tilbuid;
          takki.removeAttribute('aria-description');
          if (String(takki.title || '').startsWith(texti + ' — ' + heiti)) takki.removeAttribute('title');
        }
      });
    });
  }

  /* 26.12.2026 (Agnar um bláa ljósið: „Þá hjálpar þetta ekkert. Geturðu sett einhverjar merkingar einhvers staðar“): á mynd hússins stendur í orðum
     hvaða tákn upprunalega teikningin sýnir og á hvaða hæð, líka þegar þar er aðeins slanga. Hringirnir á teikningunni sjálfri eru í 567. */
  function merkiMynd(main, takn) {
    const textar = (takn && takn.textar) || [], lyk = textar.map(x => x.texti).join('|');
    main.querySelectorAll('.p2-mynd .ram').forEach(ram => {
      const nu = [...ram.querySelectorAll('[data-534t]')];
      if (nu.map(x => x.getAttribute('data-534t')).join('|') === lyk) return;
      nu.forEach(x => x.remove());
      if (!textar.length) return;
      let c = ram.querySelector('.chips');
      if (!c) { c = document.createElement('span'); c.className = 'chips'; ram.appendChild(c); }
      textar.forEach(x => {
        const s = document.createElement('span'); s.setAttribute('data-534t', x.texti);
        s.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true">' + TAKNMYND[x.t] + '</svg>' + x.texti.replace(/[&<>"]/g, '');
        c.appendChild(s);
      });
    });
  }
  const TAKNMYND = {
    sl: '<path d="M5.9 6.4h5.2v6.9a1.2 1.2 0 0 1-1.2 1.2H7.1a1.2 1.2 0 0 1-1.2-1.2z" fill="currentColor"/><path d="M8.5 6.2V3.4M6.2 2.3h4.9M7.9 3.7C5.2 3.6 3.7 5 3.6 8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    sg: '<circle cx="8" cy="8" r="1.7" fill="currentColor"/><path d="M13.4 8A5.4 5.4 0 1 0 8 13.4h6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'
  };

  function giltMyndarslod(h) {
    return !!h && typeof h.image_url === 'string' && /^(https?:\/\/|\/(?!\/))/i.test(h.image_url.trim());
  }

  /* 25.12.2026 (Agnar: „sett blátt lítið ljós ef það eru slökkvitækjamerki“, „ekki sem við settum heldur bara í orginal
     teikningu“): `teikning_takn` geymir lesturinn á UPPRUNALEGU blöðunum, ein röð á hæð. Merkin sem við setjum sjálf
     (`markers`) koma hvergi við sögu. Lesturinn gildir aðeins um myndina sem var lesin: sé skipt um teikningu slokknar ljósið. */
  function taknStada(radir, haedir) {
    const lesid = new Map((radir || []).map(r => [String(r.haed_id) + '|' + String(r.image_url || ''), r]));
    const a = (haedir || []).map(h => ({ r: lesid.get(String(h && h.id) + '|' + String((h && h.image_url) || '')), h })).filter(x => x.r);
    const a_ = k => a.filter(x => x.r[k] === true), n = k => a_(k).length;
    // „1. og 2. hæð“, „Kjallari og 1. hæð“, annars „4 hæðir“: textinn á að rúmast á myndinni í síma
    const hvar = k => { const q = a_(k).map(x => String(x.h.nafn || '').trim() || 'ónefnd hæð'); return q.length > 2 ? q.length + (q.length % 10 === 1 && q.length % 100 !== 11 ? ' hæð' : ' hæðir') : q.every(x => /^\d+\. hæð$/.test(x)) ? q.map(x => x.replace(' hæð', '')).join(' og ') + ' hæð' : q.join(' og '); };
    const ord = f => f + (f % 10 === 1 && f % 100 !== 11 ? ' hæð' : ' hæðum');
    const sl = n('slokkvitaeki'), sg = n('slanga');
    const textar = [sl && { t: 'sl', texti: 'Slökkvitæki á teikningu: ' + hvar('slokkvitaeki') }, sg && { t: 'sg', texti: 'Brunaslanga á teikningu: ' + hvar('slanga') }].filter(Boolean);
    return { textar, kveikt: sl > 0, texti: sl ? 'Upprunalega teikningin sýnir slökkvitæki á ' + ord(sl) + (sg ? ' og brunaslöngu á ' + ord(sg) : '') : '' };
  }

  function greiningFyllt(x, adr) {
    const g = x && x.gogn, bygg = g && g.bygg;
    const lykill = a => String(a || '').normalize('NFC').toLocaleLowerCase('is').replace(/\s+/g, ' ').trim();
    // Póstnúmer fylgir vistuðu greiningunni þegar það var tiltækt. Forðast samnefnd hús á öðru póstsvæði.
    const pnr = a => String(a || '').match(/(?:[, ]\s*)([1-9]\d{2})(?:\s|$)/)?.[1];
    return !!(bygg && bygg.eign && !bygg.oviss && !bygg.eign.oviss &&
      bygg.skraningartafla && +bygg.m2 > 0 && +bygg.haedir?.ofanjardar > 0 &&
      lykill(String(g.adr || x.heimilisfang).split(',')[0]) === lykill(adr.split(',')[0]) &&
      (!pnr(adr) || pnr(adr) === (pnr(g.adr) || String(bygg.eign.postnr || ''))));
  }

  function lesaVinnustodu(main, fid) {
    const sb = window.DB && DB.sb;
    if (!sb) return;
    const adr = String(company(fid)?.heimilisfang || '').trim();
    const gata = adr.split(',')[0].trim();
    const skyndi = vinnustada.get(fid);
    if (skyndi && skyndi.adr === adr && (skyndi.bidur || Date.now() - skyndi.kl < 60000)) {
      merkiVinnustodu(main, skyndi.stodur || [], skyndi.takn);
      if (!skyndi.bidur) merkiMynd(main, skyndi.takn);
      return;
    }
    const lota = { adr, bidur: true, kl: Date.now(), stodur: [] };
    vinnustada.set(fid, lota);
    merkiVinnustodu(main, []);
    Promise.allSettled([
      sb.from('teikning_bord').select('image_url,haedir').eq('company_id', fid).limit(1),
      sb.from('bunadargreining').select('stada,tki,teikningar').eq('company_id', fid).is('fjarlaegt_at', null).order('id', { ascending: false }).limit(1),
      gata ? sb.from('fasteign_greining').select('heimilisfang,gogn').eq('tegund', 'eign').ilike('heimilisfang', gata.replace(/[%_]/g, '')).limit(12) : null,
      sb.from('teikning_takn').select('haed_id,image_url,slokkvitaeki,slanga,stadir').eq('company_id', fid)
    ]).then(rs => {
      const radir = x => x.status === 'fulfilled' && x.value && !x.value.error ? x.value.data || [] : [];
      const t = radir(rs[0])[0], b = radir(rs[1])[0];
      const haedir = t && Array.isArray(t.haedir) && t.haedir.length ? t.haedir : (t ? [{ nafn: '1. hæð', image_url: t.image_url }] : []);
      const gluggi = window.BunadargreiningGluggi;
      const st = [haedir.some(giltMyndarslod), !!gluggi?.prentanlegt(b, haedir), radir(rs[2]).some(x => greiningFyllt(x, adr))];
      const takn = taknStada(radir(rs[3]), haedir);
      if (window.TeiknFrumtakn && rs[3].status === 'fulfilled' && !rs[3].value.error && opidFid() === fid) TeiknFrumtakn.setja(fid, radir(rs[3]));
      Object.assign(lota, { bidur: false, stodur: st, takn, kl: Date.now() });
      if (vinnustada.get(fid) === lota && opidFid() === fid && main.querySelector('#p2-haus')) { merkiVinnustodu(main, st, takn); merkiMynd(main, takn); }
    });
  }

  function endurlesaVinnustodu(e) {
    const fid = opidFid();
    if (!fid || (e?.detail?.companyId != null && +e.detail.companyId !== fid)) return;
    // 28.12.2026: 474 lætur vita þegar það les stöðuna í FYRSTA sinn; hafi þessi skrá lesið sömu töflur síðustu 15 sek. er ekkert nýtt að sækja
    // (mælt: fjórar töflur sóttar tvisvar við hverja opnun fyrirtækis)
    const v = vinnustada.get(fid);
    if (e?.detail?.fyrst && v && Date.now() - v.kl < 15000) return;
    vinnustada.delete(fid);
    festa();
  }
  window.addEventListener('focus', endurlesaVinnustodu);
  document.addEventListener('profill:verk-vistad', endurlesaVinnustodu);

  /* ── FESTING Á PRÓFÍLINN ────────────────────────────────────────────────────────────────────────────────
     30.11.2026: engin sjálfstæð rönd lengur (hún var `order:1` beint í #companies-main). Þess í stað tvö lítil
     hreiður inni í því sem 500 teiknar: merkin í kennitölulínunni og aðgerðirnar í takkaröndinni undir myndinni.
     500 endurteiknar þessi spjöld; MutationObserver hér neðar setur hreiðrin aftur inn, og innihaldið er aðeins
     snert þegar það breytist (annars gengi athugunin í hring). */
  function festa() {
    const main = document.getElementById('companies-main');
    if (!main) return;
    const banner = main.querySelector(':scope > .co-banner');
    if (!banner && !main.querySelector('#p2-haus')) return; // ekki prófíll (listinn) — hreiðrin eiga ekki heima þar
    const fid = opidFid();
    if (!fid) return;
    injectCss();
    // gamla röndin: fjarlægð ef hún situr enn eftir úr eldri útgáfu í sama glugga
    const gomul = document.getElementById('_svc534'); if (gomul && gomul.parentNode === main) gomul.remove();

    const ktlina = main.querySelector('.p2-ktlina');
    if (ktlina) {
      let p = document.getElementById('_svc534p');
      if (!p || p.parentNode !== ktlina) {
        if (p) p.remove();
        p = document.createElement('span'); p.id = '_svc534p';
        p.addEventListener('click', (e) => { if (e.target.closest('[data-svc-opna]')) { e.preventDefault(); e.stopPropagation(); opnaGlugga(); } });
        ktlina.appendChild(p);
      }
      const h = pillHtml(fid);
      if (p._h !== h) { p._h = h; p.innerHTML = h; }
    }

    // 11.12.2026: TVEIR `.tak` eru í DOM-inu samtímis — sá sýnilegi (#p2-glugg, tölva) og síma-spegillinn
    // (#p2-msimi, 1276 afritar .p2-mynd þangað óbreytt). Eitt `#_svc534a`-auðkenni náði aðeins því FYRSTA sem
    // querySelector fann (síma-spegillinn, fyrr í trénu) — á tölvu stóðu hnapparnir tveir því ALDREI í sýnilega
    // kassanum. Hvert `.tak` fær nú sinn eigin hnöðul.
    main.querySelectorAll('.p2-mynd .tak').forEach((tak) => {
      let a = tak.querySelector(':scope > [data-534a]');
      if (!a) { a = document.createElement('span'); a.setAttribute('data-534a', ''); tak.appendChild(a); }
      const ah = aHtml(fid);
      if (a._h !== ah) { a._h = ah; a.innerHTML = ah; }
    });
    if (main.querySelector('.p2-mynd .tak')) lesaVinnustodu(main, fid);
  }
  let _tilraunir = 0, _eftir = 0;   // _eftir: ein eftirkeyrsla á lofti í einu (var ein á HVERJA breytingu)
  function vakta() {
    const main = document.getElementById('companies-main');
    if (!main) { if (++_tilraunir < 60) setTimeout(vakta, 500); return; }
    const MO = window.__NativeMutationObserver || MutationObserver;
    // 11.12.2026: `endurteikna()` í 500 skrifar ekki beint í #companies-main heldur í .p2-gl-a langt niðri í
    // trénu (síðgögn — mynd, tæki — koma ~2 sek eftir opnun). Án `subtree` sá vaktin það aldrei, svo takkarnir
    // tveir sem þessi skrá bætir við hurfu þegjandi við þá endurteikningu (Agnar: „Teikningar remains" eftir 2s).
    new MO((ms) => {
      for (const m of ms) {
        const breytt = [...m.addedNodes, ...m.removedNodes].some((n) => n.nodeType === 1 && n.id !== ID && n.id !== '_svc534p' && !n.hasAttribute('data-534a') && !n.hasAttribute('data-534t') && !n.classList.contains('chips'));
        if (breytt) { try { festa(); } catch (err) { console.warn('[534]', err); } if (!_eftir) _eftir = setTimeout(() => { _eftir = 0; try { festa(); } catch (_) {} }, 120); return; }
      }
    }).observe(main, { childList: true, subtree: true });
    try { festa(); } catch (_) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', vakta);
  else vakta();

  window.ThjonustuTakkar = { festa, opnaGlugga, vixla, erOkkar: (fid, kodi) => { const s = KODI_SVC[kodi]; return s ? !!stodur(fid)[s] : null; }, version: '534' };
})();
/* === END ÞJÓNUSTU-TAKKAR === */
