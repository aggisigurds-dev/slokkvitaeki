/* === 553 · STJÓRNSTÖÐ — endurskipulagt Þjónustuborð Agnars (07.12.2026) ======================================
 *
 * Agnar 07.12.2026: „alllllt of mikið chaos og ég kemst enganvegin í gegnum allt og finna það sem skiptir mestu máli" ·
 * „vill halda yfirlitsglugganum, þjappa flýtitenglunum vel" · „dagatalið og punktarnir fyrir neðan er svoldið heilagt, svo má
 * ekki taka það" · „en halda samt brunaholf v2 litunum" · „Já hjá Agnari bara, síðan deploy". Mockup samþykkt sama dag.
 *
 * HVAÐ ÞETTA ER: yfirlag á Þjónustuborðið (368) sem gildir AÐEINS fyrir Agnar. Engin ný tafla, engin ný skrifleið, ekkert
 * nýtt API — allt sem hér er sýnt kemur úr því sem borðið hefur þegar sótt:
 *   · Afgreiðsla  = Forgangsmál + ný skilaboð (368 idagMal) og Tilbúin verk (511 BordAfgreidsla, sama /api/afgreidsla,
 *                   sömu athuganir, sama tveggja smella framkvæmd). Eitt mál í einu, aðgerðin inni í spjaldinu.
 *   · Dagskrá & vikan = Dagskráin, 4×3 punktarnir og Checklistinn — NÁKVÆMLEGA eins og áður (368 teiknar þau, ósnert).
 *   · Gamli halinn = opin mál eldri en 14 daga, flokkuð í bunka. Aðeins LESIÐ og tengill á málið — ekkert er lokað héðan.
 * Yfirsýnarröndin (523) stendur efst óbreytt; Flýtileiðir (368) eru þjappaðar í eina línu með CSS (sama virkni).
 * Hamastikan, einingaflipar, KPI-spjöld og stóru Claude-spjöldin neðst (489/506/493) fela sig — „Fleira" kallar hamina fram.
 *
 * AF/Á: `thjonustubord5.by_staff.Agnar.stjornstod` — vantar eða true = ný Stjórnstöð, false = gamla borðið óbreytt.
 * Skrifað AÐEINS við smell hjá Agnari („Gamla borðið" / „Prófa nýju Stjórnstöðina") og lesið til baka. Fliparnir þrír eru
 * viðmótsval og fara í Vidmot (stjornstod.flipi, eins á öllum vélum). Útlitið er Brunahólf V2 (navy, appelsínugult, hvít
 * spjöld, Poppins): hýsillinn fær data-thema="bh2" eins og V2 (507) ef hann hefur það ekki, V4 helst ef það er valið.
 *
 * API (368 kallar, allt varið með `window.Stjornstod &&`): virkt(n) · stilla(host, n) · css() · html(n) · smellur(el, e)
 * ============================================================================================================ */
(() => {
  if (window.Stjornstod) return;

  const EIGANDI = 'Agnar', CFG = 'thjonustubord5', FLIPI_LYKILL = 'stjornstod.flipi';
  const FLIPAR = ['dagskra', 'afgreidsla', 'anastasia', 'halinn', 'krofur'];   // 12.12.2026: Anastasia (562) — póstsvör til viðskiptavina í sér lið
  // 14.12.2026 (Agnar: „gert nýjan lið þarna 'Kröfur' og setja inn svona punkta frá Stólpa, link á skýrslu og skýringu"):
  // mál merkt tagginu 'stolpi-2026-gloppa' — fyrirtæki með samfellt Stólpa-mynstur 2023–2025 sem vantar í 2026 (gloppuleit
  // Claude 14.12.2026). Málin eru venjuleg samþykki (✓/▶/✕/💬); línan er afgreidd á staðnum síðan 28.12.2026.
  const KROFUR_TAG = 'stolpi-2026-gloppa';
  // 28.12.2026 (Agnar: „skráð þarna inn svona sem þú heldur að sé eftir að rukka og líka setja takka fyrir mig til að setja inn það
  // sem ég man eftir og á eftir að kanna betur"): tvö merki til viðbótar. Hvert mál stendur í EINUM dálki (rukka > kanna > gloppa).
  const RUKKA_TAG = 'krofur:rukka', KANNA_TAG = 'krofur:kanna';
  const KROFUR_OLL = [RUKKA_TAG, KANNA_TAG, KROFUR_TAG];
  // 28.12.2026 (Agnar: „kröfurnar eru leiðinlega fastar þarna, ég get ekkkkert gert við þetta, hent út eða bætt við"): hver lína er
  // afgreidd á staðnum. Farin lína = status 'lokad' + 'krofur:farid' + hvernig hún fór. Engu er eytt; dálkmerkið situr svo „Setja
  // aftur" skili henni á sinn stað. 'krofur:hent' = Agnar ákvað að þetta verði ekki rukkað: lota skráir það ekki aftur.
  const FARID_TAG = 'krofur:farid', BUID_TAG = 'krofur:buid', HENT_TAG = 'krofur:hent';
  const FARIN_OLL = [FARID_TAG, BUID_TAG, HENT_TAG], FARIN_DAGAR = 30;
  const DALKAR = [[RUKKA_TAG, 'Eftir að rukka', 'Verkið er unnið en ekki komið á sendan reikning.', 'Ekkert skráð.'],
    [KANNA_TAG, 'Kanna betur', 'Gæti verið órukkað. Þarf að staðfesta fyrst.', 'Ekkert skráð.'],
    [KROFUR_TAG, 'Var farið 2026?', 'Rukkað 2023–2025 en ekkert skráð 2026.', 'Engar gloppur skráðar.']];
  const GAMALT_DAGAR = 14, NYTT_KLST = 48, HALI_THAK = 6;
  const FORGANGS_TAG = ['forgangsmal', 'skilabod', 'samthykki'];
  const S = { flipi: null, fleira: false, val: null, allt: {}, vistar: false, skra: null,
    krOpid: null, krNota: {}, krBreyta: null, krVistar: {}, krFarid: null };

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const P = (k) => { try { return (window.AppSettings && AppSettings.path) ? AppSettings.path(k) : null; } catch (_) { return null; } };
  const B = () => window.Bord368 || null;
  const BA = () => window.BordAfgreidsla || null;
  const teikna = () => { try { const b = B(); if (b && b.render) b.render(); } catch (_) {} };
  const toast = (t, villa, aftur) => { try { const b = B(); if (b && b.toast) b.toast(t, !!villa, aftur); } catch (_) {} };

  const virkt = (n) => n === EIGANDI && P(CFG + '.by_staff.' + n + '.stjornstod') !== false;

  const flipi = () => {
    if (S.flipi) return S.flipi;
    let v = 'dagskra';
    try { if (window.Vidmot) v = Vidmot.lesa(FLIPI_LYKILL, 'dagskra'); } catch (_) {}
    S.flipi = FLIPAR.indexOf(v) >= 0 ? v : 'dagskra';
    return S.flipi;
  };
  const setFlipi = (v) => {
    if (FLIPAR.indexOf(v) < 0) return;
    S.flipi = v;
    try { if (window.Vidmot) Vidmot.setja(FLIPI_LYKILL, v); } catch (_) {}
  };
  // Val frá annarri vél tekur gildi við næstu teikningu (Vidmot kallar ekki á endurteikningu).
  try { document.addEventListener('vidmot-breytt', (e) => { if (e.detail && e.detail.lykill === FLIPI_LYKILL && !e.detail.heima) S.flipi = null; }); } catch (_) {}

  /* ── gögn: aðeins lesið úr því sem borðið hefur þegar sótt ─────────────────────────────────────────────── */
  const rader = () => { try { const t = window.Thjonustubord5; return t && t.rows ? t.rows() : []; } catch (_) { return []; } };
  const tl = (r) => (Array.isArray(r.tags) ? r.tags : []).filter((t) => typeof t === 'string');
  const tStamp = (s) => { const t = Date.parse(s); return isNaN(t) ? 0 : t; };
  const dagar = (r) => { const t = tStamp(r.created_at); return t ? Math.max(0, Math.floor((Date.now() - t) / 864e5)) : 0; };
  const erAgnars = (r) => String(r.assigned_to == null ? '' : r.assigned_to).trim().toLowerCase() === 'agnar';
  const opid = (r) => r && r.status !== 'lokad';
  const kr = (n) => (n == null || !isFinite(Number(n)) ? '' : Math.round(Number(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' kr.');
  const aldurTxt = (d) => (d == null ? 'Nýtt' : d <= 0 ? 'Í dag' : d === 1 ? '1 dagur' : d + ' dagar');

  function idagMal() { try { const b = B(); return b && b.idagMal ? b.idagMal() : null; } catch (_) { return null; } }
  function samtMal(skipIds) {
    try {
      const sa = window.Samthykkja;
      if (!sa || !sa.listi || !sa.erSamthykki) return [];
      return sa.listi().filter((r) => r && sa.erSamthykki(r) && !skipIds.has(r.id)).map((r) => ({
        id: r.id, teg: 'samthykki', titill: String(r.title || 'Mál #' + r.id).slice(0, 200),
        lina: sa.aiLine ? sa.aiLine(r) : '', dagar: sa.ageDays ? sa.ageDays(r) : dagar(r)
      }));
    } catch (_) { return []; }
  }
  function bunki() {
    const l = [], seen = new Set(), im = idagMal();
    if (im) (im.forgang || []).concat(im.skilabod || []).forEach((m) => { seen.add(m.id); l.push({ k: 'm', id: m.id, m }); });
    samtMal(seen).forEach((m) => { seen.add(m.id); l.push({ k: 'm', id: m.id, m }); });
    const ba = BA();
    if (ba && ba.S && Array.isArray(ba.S.tilbuin)) ba.S.tilbuin.forEach((v) => l.push({ k: 'v', id: v.id, v }));
    return l;
  }
  const afgFjoldi = () => {
    const seen = new Set(), im = idagMal(), ba = BA();
    if (im) (im.forgang || []).concat(im.skilabod || []).forEach((m) => seen.add(m.id));
    samtMal(seen).forEach((m) => seen.add(m.id));
    return seen.size + (ba && ba.S && Array.isArray(ba.S.tilbuin) ? ba.S.tilbuin.length : 0);
  };
  const afgBidur = () => { const ba = BA(); return !ba || !ba.S || !Array.isArray(ba.S.tilbuin); };

  // Gamli halinn: opin mál eldri en 14 daga. Mál sem standa þegar í Afgreiðslu (forgangsmál/skilaboð/samþykki) eru EKKI hér —
  // hver hlutur á einn stað (CLAUDE.md, fjórar hirslur).
  function halinn() {
    const g = { peningar: [], vinnublod: [], annad: [] };
    rader().filter((r) => opid(r) && dagar(r) > GAMALT_DAGAR && !tl(r).some((t) => FORGANGS_TAG.indexOf(t) >= 0 || KROFUR_OLL.indexOf(t) >= 0)).forEach((r) => {
      const t = tl(r);
      if (t.indexOf('ham:vinnublod') >= 0) g.vinnublod.push(r);
      else if (r.flokkur === 'rukkun' || t.indexOf('eftir_ad_rukka') >= 0 || t.indexOf('bokhald') >= 0) g.peningar.push(r);
      else g.annad.push(r);
    });
    Object.keys(g).forEach((k) => g[k].sort((a, b) => dagar(b) - dagar(a)));
    return g;
  }
  const halaFjoldi = (g) => g.peningar.length + g.vinnublod.length + g.annad.length;
  // Kröfur eru óháðar aldri (öfugt við Gamla halann sem bíður 14 daga).
  const krofuTag = (r) => { const t = tl(r); return KROFUR_OLL.find((k) => t.indexOf(k) >= 0) || null; };
  const krofur = () => rader().filter((r) => opid(r) && krofuTag(r)).sort((a, b) => dagar(b) - dagar(a));
  const krofurFjoldi = () => krofur().length;
  function nytt48(n) {
    const lim = Date.now() - NYTT_KLST * 36e5;
    return rader().filter((r) => opid(r) && erAgnars(r) && tStamp(r.created_at) >= lim && tl(r).indexOf('forgangsmal') < 0 && !krofuTag(r))
      .sort((a, b) => tStamp(b.created_at) - tStamp(a.created_at));
  }

  /* ── stilling hýsilsins ────────────────────────────────────────────────────────────────────────────────── */
  function stilla(host, n) {
    if (!host) return;
    const v = virkt(n);
    if (v !== host.hasAttribute('data-stjornstod')) host.toggleAttribute('data-stjornstod', v);
    if (!v) { host.removeAttribute('data-sj-flipi'); host.removeAttribute('data-sj-fleira'); return; }
    const f = flipi();
    if (host.getAttribute('data-sj-flipi') !== f) host.setAttribute('data-sj-flipi', f);
    if (S.fleira !== host.hasAttribute('data-sj-fleira')) host.toggleAttribute('data-sj-fleira', S.fleira);
    try { if (ANA() && host.shadowRoot) ANA().festa(host.shadowRoot); } catch (_) {}   // innsláttur í kennslureitina (562)
    festaSkra(host.shadowRoot);
    // Brunahólf V2 litirnir (Agnar: „halda samt brunaholf v2 litunum"). V4 (data-v4) helst ef það er valið.
    if (host.getAttribute('data-thema') !== 'bh2') {
      host.setAttribute('data-thema', 'bh2');
      try {
        if (!document.getElementById('t5-bh2-letur')) {
          const l = document.createElement('link');
          l.id = 't5-bh2-letur'; l.rel = 'stylesheet';
          l.href = 'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap';
          document.head.appendChild(l);
        }
      } catch (_) {}
    }
  }

  /* ── HTML ──────────────────────────────────────────────────────────────────────────────────────────────── */
  // 562: Anastasia teiknar sig sjálf (window.Anastasia.html); hér er aðeins flipinn, talan og tengingin við skuggatréð.
  const ANA = () => window.Anastasia || null;
  function anaFjoldi() { const a = ANA(), n = a ? a.fjoldi() : null; return n == null ? '' : n; }
  function anastasiaHtml() {
    const a = ANA();
    if (!a) return '<section class="sj-hal"><p>Anastasia er ekki hlaðin. Endurhlaðið síðuna.</p></section>';
    a.vakta(teikna); a.tryggja();
    return '<section class="sj-ana" aria-label="Anastasia">' + a.html() + '</section>';
  }
  function flipaStika(f) {
    const afg = afgBidur() ? '' : afgFjoldi(), hal = halaFjoldi(halinn());
    const tab = (k, t, tala) => '<button type="button" class="sj-tab" role="tab" data-t5="sj-flipi" data-v="' + k + '" aria-selected="' + (f === k) + '">' + esc(t) +
      (tala === '' || tala == null ? '' : '<span class="sj-c">' + esc(tala) + '</span>') + '</button>';
    return '<div class="sj-tabs" role="tablist" aria-label="Stjórnstöð">' +
      tab('dagskra', 'Dagskrá & vikan', '') + tab('afgreidsla', 'Afgreiðsla', afg) + tab('anastasia', 'Anastasia', anaFjoldi()) + tab('halinn', 'Gamli halinn', hal) +
      tab('krofur', 'Kröfur', krofurFjoldi()) +
      '<span class="sj-grow"></span>' +
      // 16.12.2026 (Agnar: „sett það sem er inní [Checklista 3] í popup box á þjónustuborðinu"): uppskrift morgunskýrslunnar (565).
      (window.Morgunskyrsla ? '<button type="button" class="sj-lit sj-msk" data-t5="sj-morgun" aria-haspopup="dialog" title="Það sem farið er yfir á hverjum morgni">Morgunskýrsla' +
        (Morgunskyrsla.fjoldi() ? ' <span class="sj-c">' + Morgunskyrsla.fjoldi() + '</span>' : '') + '</button>' : '') +
      '<button type="button" class="sj-lit" data-t5="sj-dagbok" title="Dagbók: hvað er gert í kerfinu, hver og hvenær">Dagbók</button>' +
      '<button type="button" class="sj-lit" data-t5="sj-fleira" aria-pressed="' + S.fleira + '" title="Hamir, einingar og aðrar síður borðsins">Fleira ' + (S.fleira ? '▴' : '▾') + '</button>' +
      '<button type="button" class="sj-lit" data-t5="sj-gamla" title="Fara aftur á gamla borðið (vistast á þjóni)">Gamla borðið</button>' +
      '</div>';
  }

  function nyttStrik() {
    const l = nytt48();
    if (!l.length) return '';
    return '<div class="sj-nytt" role="status"><b>Nýtt á þínu borði (' + NYTT_KLST + ' klst)</b><span>' + l.length + '</span>' +
      l.slice(0, 3).map((r) => '<button type="button" class="sj-lk" data-t5="sj-mal" data-id="' + esc(r.id) + '" title="' + esc(r.title || '') + '">' + esc(String(r.title || 'Mál #' + r.id).slice(0, 60)) + '</button>').join('') + '</div>';
  }

  function biðlisti(l, sel) {
    const ba = BA();
    return l.map((x) => {
      const virkur = sel && sel.k === x.k && sel.id === x.id;
      let teg, tx, hr = '';
      if (x.k === 'm') {
        teg = x.m.teg === 'skilabod' ? 'Skilaboð' : x.m.teg === 'samthykki' ? 'Samþykki' : 'Forgangsmál';
        tx = '<span class="sj-qx">' + esc(String(x.m.titill || '').slice(0, 120)) + '</span>';
        hr = esc(aldurTxt(x.m.dagar));
      } else {
        const t = ba && ba.snid ? ba.snid.titill(x.v.titill) : { adili: '', spurning: x.v.titill, sogn: '' };
        teg = (ba && ba.TEG && ba.TEG[x.v.tegund]) || 'Verk';
        tx = t.adili ? '<b class="sj-qa">' + esc(t.adili) + '</b><span class="sj-qx">' + esc(t.spurning) + '</span>' : '<span class="sj-qx">' + esc(x.v.titill) + '</span>';
        hr = esc(kr(x.v.virdi_kr));
      }
      return '<button type="button" class="sj-q" data-t5="sj-velja" data-k="' + x.k + '" data-id="' + esc(x.id) + '" aria-current="' + !!virkur + '">' +
        '<span class="sj-qt">' + esc(teg) + '</span><span class="sj-qm">' + tx + '</span><span class="sj-qk">' + hr + '</span></button>';
    }).join('');
  }

  // data-ritun: 368 frestar endurteikningu meðan skrifað er, annars hvarf hálfskrifuð skýring við næstu sjálfvirku sókn.
  function samtTakkar(id) {
    const t = (svar, cls, heiti) => '<button type="button" class="' + cls + '" data-t5="sj-samt" data-id="' + esc(id) + '" data-svar="' + svar + '">' + heiti + '</button>';
    return '<div class="sj-samt"><div class="sj-act">' + t('samthykkt', 'sj-go', '✓ Samþykkja') + t('vinnsla', 'sj-sec', '▶ Í vinnslu') + t('hafnad', 'sj-sec', '✕ Hafna') + '</div>' +
      '<div class="sj-sky"><input type="text" class="sj-inp" data-ritun="1" data-sj-sky="' + esc(id) + '" placeholder="Skýring til Claude (ef þarf að endurmeta)…">' +
      t('endurmeta', 'sj-sec', '💬 Senda til Claude') + '</div></div>';
  }

  function smatt(sel) {
    if (!sel) return '';
    if (sel.k === 'm') {
      const m = sel.m, b = B(), sa = window.Samthykkja;
      const r = rader().find((x) => x.id === m.id) || null;
      const kick = m.teg === 'skilabod' ? 'Ný skilaboð' : m.teg === 'samthykki' ? 'Bíður samþykkis' : 'Þarf að bregðast við';
      const co = r && r.fyrirtaeki_id ? '<a class="sj-co" href="#company/' + esc(r.fyrirtaeki_id) + '" data-t5="fyr-id" data-fid="' + esc(r.fyrirtaeki_id) + '">' +
        esc(r.customer_nafn || ('Fyrirtæki #' + r.fyrirtaeki_id)) + ' ›</a>' : (r && r.customer_nafn ? '<span class="sj-co-txt">' + esc(r.customer_nafn) + '</span>' : '');
      const sam = r && r.summary && !/^DRAFT\|/.test(String(r.summary).trim()) ? String(r.summary).trim() : (m.lina || '');
      const notur = r && r.notes ? String(r.notes).trim() : '';
      let postHtml = '';
      if (r && b && b.isPost && b.isPost(r)) {
        const p = b.postOf ? b.postOf(r) : null;
        if (p === undefined && b.loadPost) { b.loadPost(r); postHtml = '<div class="sj-post"><span class="sj-age">Sæki póst…</span></div>'; }
        else if (p) {
          const efni = String(p.body_preview || p.snippet || '').trim();
          postHtml = '<div class="sj-post"><div class="sj-ph"><b>' + esc(p.sender_name || p.sender_email || 'Sendandi') + '</b>' +
            (p.subject ? ' · <span>' + esc(p.subject) + '</span>' : '') + '</div>' +
            (efni ? '<div class="sj-pb">' + esc(efni.slice(0, 800)) + (efni.length > 800 ? '…' : '') + '</div>' : '') + '</div>';
        }
      }
      const erSamt = !!(r && sa && sa.erSamthykki && sa.erSamthykki(r));
      const samtHtml = erSamt ? samtTakkar(m.id) : '';
      const svarTakki = (r && b && b.isPost && b.isPost(r))
        ? '<button type="button" class="sj-go" data-t5="sj-reply" data-id="' + esc(m.id) + '">✉️ Svara pósti</button>' : '';
      const dskTakki = (r && b && b.dagskrarTakki) ? b.dagskrarTakki(r) : '';
      return '<div class="sj-card"><div class="sj-ch"><span class="sj-kick">' + esc(kick) + '</span>' + co +
        '<span class="sj-age">Á borðinu: ' + esc(aldurTxt(m.dagar)) + '</span></div>' +
        '<h2 class="sj-h2">' + esc(m.titill) + '</h2>' +
        (sam ? '<p class="sj-p"><b>' + esc(sam) + '</b></p>' : '') +
        (notur && notur !== sam ? '<div class="sj-notes">' + esc(notur.slice(0, 1400)) + (notur.length > 1400 ? '…' : '') + '</div>' : '') +
        postHtml + samtHtml +
        '<div class="sj-act">' + svarTakki +
        '<button type="button" class="' + (svarTakki || erSamt ? 'sj-sec' : 'sj-go') + '" data-t5="done" data-id="' + esc(m.id) + '">✓ Lokið</button>' +
        dskTakki +
        '<button type="button" class="sj-sec" data-t5="sj-snooze" data-id="' + esc(m.id) + '">💤 Fresta 7 d.</button>' +
        '<button type="button" class="sj-sec" data-t5="fela" data-fl="forgangsmal:mal:' + esc(m.id) + '" data-fe="forgangsmal" data-fd="' + esc(m.titill) + '">✕ Fela</button>' +
        '<button type="button" class="sj-sec" data-t5="sj-mal" data-id="' + esc(m.id) + '">Opna fullt mál ›</button></div>' +
        '<div class="sj-assign"><span>Færa af mínu borði:</span>' +
        ['Bjarndís', 'Anni', 'Binni', ''].map((w) => '<button type="button" class="sj-chip" data-t5="sj-assign" data-id="' + esc(m.id) + '" data-w="' + esc(w) + '">' + (w ? '→ ' + esc(w) : '→ Master') + '</button>').join('') +
        '</div></div>';
    }
    const ba = BA();
    return ba && ba.opidHtml ? '<div class="baf sj-baf">' + ba.opidHtml(sel.v) + '</div>' : '';
  }

  function afgreidslaHtml() {
    const ba = BA();
    try { const b = B(); if (ba && ba.festa && b && b.root) ba.festa(b.root()); if (ba && ba.tryggja) ba.tryggja(); } catch (_) {}
    const l = bunki();
    let sel = S.val && l.find((x) => x.k === S.val.k && x.id === S.val.id);
    if (!sel) sel = l[0] || null;
    const virdi = l.reduce((s, x) => s + (x.k === 'v' ? Number(x.v.virdi_kr) || 0 : 0), 0);
    const bid = afgBidur();
    const stada = ba && ba.S && ba.S.villa && bid ? '<div class="sj-tomt">' + esc(ba.S.villa.texti) + '</div>' : '';
    let h = '<section class="sj-afg" aria-label="Afgreiðsla"><div class="sj-bar"><b>Eitt mál í einu</b><span>' +
      (bid && !l.length ? 'Sæki…' : l.length + (l.length === 1 ? ' bíður' : ' bíða') + (virdi ? ' · ' + esc(kr(virdi)) + ' áætlað' : '')) + '</span></div>';
    if (!l.length) {
      h += stada || '<div class="sj-tomt"><b>' + (bid ? 'Sæki verkin…' : 'Ekkert bíður þín.') + '</b>' + (bid ? '' : ' Ný verk birtast hér þegar þau eru tilbúin og standast athuganirnar.') +
        '</div>';
      return h + '</section>';
    }
    h += '<div class="sj-grid"><aside class="sj-ql" aria-label="Í röðinni">' + biðlisti(l, sel) + '</aside><div class="sj-detail" aria-live="polite">' + smatt(sel) + '</div></div></section>';
    return h;
  }

  function bunkiHtml(heiti, lysing, l, g) {
    const synd = S.allt[g] ? l : l.slice(0, HALI_THAK);
    return '<div class="sj-bk"><div class="sj-bkh"><b>' + esc(heiti) + '</b><span class="sj-c">' + l.length + '</span></div><p class="sj-bkl">' + esc(lysing) + '</p>' +
      (l.length ? synd.map((r) => '<button type="button" class="sj-hl" data-t5="sj-mal" data-id="' + esc(r.id) + '" title="' + esc(r.title || '') + '">' +
        '<span class="sj-hx">' + esc(String(r.title || 'Mál #' + r.id).slice(0, 110)) + (r.customer_nafn ? '<small>' + esc(r.customer_nafn) + '</small>' : '') + '</span>' +
        '<span class="sj-ha">' + esc(dagar(r)) + ' d.</span></button>').join('') : '<div class="sj-tomt">Ekkert hér.</div>') +
      (l.length > HALI_THAK ? '<button type="button" class="sj-meira" data-t5="sj-meira" data-g="' + g + '" aria-expanded="' + !!S.allt[g] + '">' + (S.allt[g] ? 'Sýna færri' : '+ ' + (l.length - HALI_THAK) + ' til viðbótar') + '</button>' : '') + '</div>';
  }
  function halinnHtml() {
    const g = halinn();
    return '<section class="sj-hal" aria-label="Gamli halinn"><div class="sj-bar"><b>Gamli halinn</b><span>' + halaFjoldi(g) + ' opin mál eldri en ' + GAMALT_DAGAR +
      ' daga · falin af daglega borðinu · elst efst</span></div><div class="sj-bks">' +
      bunkiHtml('Peningar og rukkun', 'Mál í rukkun, eftir að rukka eða bókhaldi.', g.peningar, 'peningar') +
      bunkiHtml('Vinnublöð', 'Vinnublöð sem bíða yfirferðar.', g.vinnublod, 'vinnublod') +
      bunkiHtml('Annað', 'Allt annað sem hefur legið lengur en tvær vikur.', g.annad, 'annad') + '</div></section>';
  }

  // Kröfur: þrír dálkar í sama stíl og Gamli halinn, og „+ Skrá" fyrir það sem Agnar man eftir. Hver lína ber ✓ Búið og ✕ Henda
  // út; smellur á textann opnar hana á staðnum (nótur, athugasemd, breyta, færa milli dálka).
  const krLina = (r) => {
    const m = /Tillaga:\s*([^\n]+)/.exec(String(r.notes || '')), t = String(r.title || '');
    return String(r.summary || '').trim() || (m && m[1].trim().length > 15 ? m[1].trim() : t);   // eldri mál bera „Tillaga: spurning."
  };
  const krNafn = (r) => {
    if (r.customer_nafn) return String(r.customer_nafn);
    let f = null;
    try { f = r.fyrirtaeki_id && window.Companies && (Companies.list || []).find((x) => Number(x.id) === Number(r.fyrirtaeki_id)); } catch (_) {}
    return (f && f.nafn) || String(r.title || '').split(':')[0].trim() || 'Mál #' + r.id;
  };
  const SVARAD = { samthykkt: 'Samþykkt', vinnsla: 'Í vinnslu', hafnad: 'Hafnað', endurmeta: 'Skýring send til Claude' };
  const krSvar = (r) => { const t = tl(r).find((x) => x.indexOf('svar:') === 0); return t ? SVARAD[t.slice(5)] || '' : ''; };
  const krTakki = (a, r, cls, heiti, auka) => '<button type="button" class="' + cls + '" data-t5="' + a + '" data-id="' + esc(r.id) + '"' + (auka || '') + (S.krVistar[r.id] ? ' disabled' : '') + '>' + heiti + '</button>';
  function krLinaHtml(r) {
    const opin = S.krOpid === r.id, nafn = krNafn(r), sv = krSvar(r);
    return '<div class="sj-kr' + (opin ? ' opin' : '') + '"><button type="button" class="sj-hl" data-t5="sj-kr-opna" data-id="' + esc(r.id) + '" aria-expanded="' + opin + '" title="' + esc(r.title || '') + '">' +
      '<span class="sj-hx"><b>' + esc(nafn) + '</b><small>' + esc(krLina(r)) + '</small>' + (sv ? '<small class="sj-krs">' + esc(sv) + '</small>' : '') + '</span>' +
      '<span class="sj-ha">' + esc(dagar(r)) + ' d.</span></button>' +
      krTakki('sj-kr-buid', r, 'sj-kx ja', '✓', ' title="Búið: tekur línuna af listanum" aria-label="' + esc('Búið: ' + nafn) + '"') +
      krTakki('sj-kr-henda', r, 'sj-kx nei', '✕', ' title="Henda út: verður ekki rukkað" aria-label="' + esc('Henda út: ' + nafn) + '"') +
      (opin ? krOpidHtml(r) : '') + '</div>';
  }
  function krOpidHtml(r) {
    const sa = window.Samthykkja, samt = !!(sa && sa.erSamthykki && sa.erSamthykki(r)), notur = String(r.notes || '').trim(), br = S.krBreyta && S.krBreyta.id === r.id ? S.krBreyta : null, nu = krofuTag(r);
    const inp = (k, heiti, auka) => '<label class="sj-fl"><span>' + heiti + '</span><input class="sj-inp" type="text" autocomplete="off" data-ritun="1" data-id="' + esc(r.id) + '" data-sjbr="' + k + '" value="' + esc(br[k]) + '"' + (auka || '') + '></label>';
    if (br) {
      return '<div class="sj-krp"><div class="sj-fv">' + inp('nafn', 'Fyrirtæki') + '<div class="sj-till" data-sjtill="br">' + tillogurHtml(br, 'sj-kr-val') + '</div></div>' + inp('texti', 'Texti') +
        '<div class="sj-act">' + krTakki('sj-kr-breyta-vista', r, 'sj-go', 'Vista') + krTakki('sj-kr-breyta', r, 'sj-sec', 'Hætta við') + '</div></div>';
    }
    return '<div class="sj-krp">' +
      (r.fyrirtaeki_id ? '<a class="sj-co" href="#company/' + esc(r.fyrirtaeki_id) + '" data-t5="fyr-id" data-fid="' + esc(r.fyrirtaeki_id) + '">Opna ' + esc(krNafn(r)) + ' ›</a>' : '') +
      (notur && notur !== krLina(r) ? '<div class="sj-notes">' + esc(notur.slice(0, 1400)) + (notur.length > 1400 ? '…' : '') + '</div>' : '') +
      (samt ? samtTakkar(r.id) : '') +
      '<div class="sj-sky"><input type="text" class="sj-inp" data-ritun="1" data-sjnota="' + esc(r.id) + '" aria-label="Athugasemd" placeholder="Skrifa athugasemd…" value="' + esc(S.krNota[r.id] || '') + '">' +
      krTakki('sj-kr-nota', r, 'sj-sec', 'Bæta við') + '</div>' +
      '<div class="sj-krf-f"><span>Færa í:</span>' + DALKAR.filter((d) => d[0] !== nu).map((d) => krTakki('sj-kr-faera', r, 'sj-chip', esc(d[1]), ' data-v="' + d[0] + '"')).join('') + '</div>' +
      '<div class="sj-act">' + krTakki('sj-kr-buid', r, samt ? 'sj-sec' : 'sj-go', '✓ Búið') + krTakki('sj-kr-henda', r, 'sj-sec', '✕ Henda út') + krTakki('sj-kr-breyta', r, 'sj-sec', 'Breyta') +
      '<button type="button" class="sj-sec" data-t5="sj-mal" data-id="' + esc(r.id) + '">Opna fullt mál ›</button></div></div>';
  }
  function krFaridHtml() {
    const f = S.krFarid;
    const h = '<button type="button" class="sj-meira" data-t5="sj-kr-farid" aria-expanded="' + !!f + '">' + (f ? 'Fela það sem er farið' : 'Sýna það sem er farið af listanum') + '</button>';
    if (!f) return '<div class="sj-krl">' + h + '</div>';
    return '<div class="sj-krl">' + h + (f.villa ? '<div class="sj-tomt">Náðist ekki: ' + esc(f.villa) + '</div>' : !f.l ? '<div class="sj-tomt">Sæki…</div>'
      : !f.l.length ? '<div class="sj-tomt">Ekkert hefur farið af listanum síðustu ' + FARIN_DAGAR + ' daga.</div>'
      : f.l.map((r) => '<div class="sj-kr"><span class="sj-hl"><span class="sj-hx"><b>' + esc(krNafn(r)) + '</b><small>' + esc((tl(r).indexOf(HENT_TAG) >= 0 ? 'Hent út' : 'Búið') + ' · ' + krLina(r)) + '</small></span></span>' +
        krTakki('sj-kr-aftur', r, 'sj-sec', '↩ Setja aftur') + '</div>').join('')) + '</div>';
  }
  function krofurHtml() {
    const l = krofur();
    const dalkur = (d0) => {
      const d = l.filter((r) => krofuTag(r) === d0[0]);
      return '<div class="sj-bk"><div class="sj-bkh"><b>' + d0[1] + '</b><span class="sj-c">' + d.length + '</span></div><p class="sj-bkl">' + d0[2] + '</p>' +
        (d.length ? d.map(krLinaHtml).join('') : '<div class="sj-tomt">' + d0[3] + '</div>') + '</div>';
    };
    return '<section class="sj-hal sj-krf" aria-label="Kröfur"><div class="sj-bar"><b>Kröfur</b><span>' + l.length + ' mál · ✓ búið · ✕ henda út · ýttu á línu til að breyta eða færa</span>' +
      '<button type="button" class="sj-go sj-skn" data-t5="sj-skra" aria-expanded="' + !!S.skra + '">' + (S.skra ? 'Loka' : '+ Skrá') + '</button></div>' +
      (S.skra ? skraHtml() : '') + '<div class="sj-bks">' + DALKAR.map(dalkur).join('') + '</div>' + krFaridHtml() + '</section>';
  }

  /* Skrif á kröfulínu: lesið ferskt, skrifað skilyrt á updated_at og lesið til baka (sama og svaraSamthykki í 368). Línan breytist á
   * skjánum aðeins eftir að þjónninn hefur staðfest. */
  async function krSkrifa(c, id, plastur, stimpill) {
    let q = c.from('thjonustubeidni').update(Object.assign({}, plastur, { updated_at: new Date().toISOString() })).eq('id', id);
    q = stimpill ? q.eq('updated_at', stimpill) : q.is('updated_at', null);
    const u = await q.select('id,tags,status,updated_at');
    if (u.error) throw u.error;
    return (u.data || [])[0] || null;
  }
  const krHlada = () => { try { const t = window.Thjonustubord5; if (t && t.load) t.load(true); } catch (_) {} };
  async function krVista(id, gera, skilabod, afturkallad) {
    const b = B(), c = b && b.sb && b.sb();
    if (!c) { toast('Engin tenging við gagnagrunn.', true); return false; }
    if (!id || S.krVistar[id]) return false;
    S.krVistar[id] = 1; teikna();
    let villa = '', plastur = null, adur = null, eftir = null, r = null;
    try {
      const cur = await c.from('thjonustubeidni').select('id,title,summary,customer_nafn,fyrirtaeki_id,tags,status,notes,updated_at').eq('id', id).limit(1);
      if (cur.error) throw cur.error;
      r = (cur.data || [])[0];
      if (!r) throw new Error('málið fannst ekki');
      plastur = gera(r);
      adur = {}; Object.keys(plastur).forEach((k) => { adur[k] = r[k] === undefined ? null : r[k]; });
      eftir = await krSkrifa(c, id, plastur, r.updated_at);
      if (!eftir) villa = 'málið breyttist á annarri vél rétt í þessu. Sýni nýjustu stöðu.';
      else if (plastur.status && eftir.status !== plastur.status) villa = 'las til baka „' + eftir.status + '“';
    } catch (e) { villa = (e && e.message) || 'tenging rofnaði'; }
    delete S.krVistar[id];
    if (villa) { toast('Vistaðist ekki: ' + villa, true); teikna(); krHlada(); return false; }
    const rod = rader().find((x) => x.id === id);
    if (rod) Object.assign(rod, plastur, { updated_at: eftir.updated_at });
    toast(skilabod(r), false, afturkallad ? null : async () => {
      let ok = null;
      try { ok = await krSkrifa(c, id, adur, eftir.updated_at); } catch (_) {}
      if (ok && rod) Object.assign(rod, adur, { updated_at: ok.updated_at });
      toast(ok ? 'Tekið til baka' : 'Málið breyttist á meðan. Það var ekki tekið til baka.', !ok);
      teikna(); krHlada();
    });
    teikna(); krHlada();
    return true;
  }
  const krStimpill = () => { const d = new Date(), t = (n) => String(n).padStart(2, '0'); return EIGANDI + ' · ' + t(d.getDate()) + '/' + t(d.getMonth() + 1) + ' kl. ' + t(d.getHours()) + ':' + t(d.getMinutes()); };
  const krBaeta = (r, lina) => (r.notes ? String(r.notes).replace(/\s+$/, '') + '\n\n' : '') + '— ' + lina;
  const krLoka = (id, tag, heiti) => krVista(id, (r) => ({ status: 'lokad', tags: tl(r).filter((t) => FARIN_OLL.indexOf(t) < 0).concat([FARID_TAG, tag]), notes: krBaeta(r, (tag === HENT_TAG ? 'Hent út úr Kröfum: ' : 'Merkt búið í Kröfum: ') + krStimpill()) }),
    (r) => krNafn(r) + ': ' + heiti.toLowerCase()).then((ok) => { if (ok) { if (S.krOpid === id) S.krOpid = null; if (S.krFarid) saekjaFarid(); } });
  function krFaera(id, tag) {
    const d = DALKAR.find((x) => x[0] === tag);
    if (!d) return;
    // Gloppumerkið situr alltaf (rukka > kanna > gloppa ræður dálknum), svo gloppuleitin gleymir ekki hvaðan málið kom.
    krVista(id, (r) => { const t = tl(r).filter((x) => x !== RUKKA_TAG && x !== KANNA_TAG); return { tags: t.indexOf(tag) >= 0 ? t : t.concat([tag]) }; }, (r) => krNafn(r) + ' er komið í ' + d[1]);
  }
  async function krNotaVista(id) {
    const texti = String(S.krNota[id] || '').trim();
    if (!texti) { toast('Skrifaðu athugasemdina fyrst.', true); return; }
    if (await krVista(id, (r) => ({ notes: krBaeta(r, krStimpill() + ': ' + texti) }), () => 'Athugasemdin er komin á málið')) { delete S.krNota[id]; teikna(); }
  }
  async function krBreytaVista(id) {
    const d = S.krBreyta;
    if (!d || d.id !== id) return;
    const nafn = d.fyr ? d.fyr.nafn : d.nafn.trim(), texti = d.texti.trim();
    if (!nafn && !texti) { toast('Skrifaðu fyrirtæki eða hvað þetta er.', true); return; }
    const ok = await krVista(id, (r) => {
      const p = { customer_nafn: nafn || null, fyrirtaeki_id: d.fyr ? Number(d.fyr.id) : null, summary: texti || null };
      // Titill úr „+ Skrá" er „nafn: texti" og fylgir breytingunni; titill sem lota skrifaði stendur.
      if (r.customer_nafn && String(r.title || '').indexOf(r.customer_nafn + ': ') === 0) p.title = ((nafn ? nafn + ': ' : '') + (texti || krLina(r))).slice(0, 200);
      return p;
    }, () => 'Breytingin er vistuð');
    if (ok) { S.krBreyta = null; teikna(); }
  }
  async function saekjaFarid() {
    const b = B(), c = b && b.sb && b.sb(), f = S.krFarid = S.krFarid || {};
    teikna();
    try {
      if (!c) throw new Error('engin tenging');
      const u = await c.from('thjonustubeidni').select('id,title,summary,customer_nafn,fyrirtaeki_id,tags,status,notes,updated_at').eq('status', 'lokad').contains('tags', JSON.stringify([FARID_TAG]))
        .gte('updated_at', new Date(Date.now() - FARIN_DAGAR * 864e5).toISOString()).order('updated_at', { ascending: false }).limit(60);
      if (u.error) throw u.error;
      f.l = u.data || []; f.villa = '';
    } catch (e) { f.villa = (e && e.message) || 'tenging rofnaði'; }
    teikna();
  }
  function tillogurHtml(f, a) {
    return ((f || {}).till || []).map((x) => '<button type="button" class="sj-tl" data-t5="' + a + '" data-id="' + esc(x.id) + '"><b>' + esc(x.nafn) + '</b><small>' + esc([x.heim, x.kt].filter(Boolean).join(' · ')) + '</small></button>').join('');
  }
  // data-ritun: 368 frestar endurteikningu á meðan bendillinn stendur í reitnum. Textinn sjálfur lifir í S.skra.
  function skraHtml() {
    const d = S.skra, inp = (k, heiti, auka) => '<label class="sj-fl sj-fl-' + k + '"><span>' + heiti + '</span><input class="sj-inp" type="text" autocomplete="off" data-ritun="1" data-sjskra="' + k + '" value="' + esc(d[k]) + '"' + (auka || '') + '></label>';
    return '<div class="sj-form"><div class="sj-fv">' + inp('nafn', 'Fyrirtæki', ' placeholder="Nafn, heimilisfang eða kennitala"') + '<div class="sj-till" data-sjtill="ny">' + tillogurHtml(S.skra, 'sj-skra-val') + '</div></div>' +
      inp('texti', 'Hvað á eftir að rukka eða kanna?') + inp('kr', 'Upphæð með vsk, ef þú veist', ' inputmode="numeric"') +
      '<div class="sj-act"><button type="button" class="sj-go" data-t5="sj-skra-vista" data-v="rukka">Vista í Eftir að rukka</button>' +
      '<button type="button" class="sj-sec" data-t5="sj-skra-vista" data-v="kanna">Vista í Kanna betur</button></div></div>';
  }
  let _leitT = 0, _leitNr = 0;
  // Sama félagaleit í „+ Skrá" (data-sjskra → S.skra) og „Breyta" á línu (data-sjbr → S.krBreyta).
  const FORM = { ny: () => S.skra, br: () => S.krBreyta };
  function synaTillogur(rot, h) { const el = rot && rot.querySelector('[data-sjtill="' + h + '"]'); if (el && FORM[h]()) el.innerHTML = tillogurHtml(FORM[h](), h === 'br' ? 'sj-kr-val' : 'sj-skra-val'); }
  function skraInnslattur(rot, el) {
    const ds = (el && el.dataset) || {};
    if (ds.sjnota) { S.krNota[ds.sjnota] = el.value; return; }
    const h = ds.sjbr ? 'br' : 'ny', k = ds.sjbr || ds.sjskra, f = FORM[h]();
    if (!k || !f) return;
    f[k] = el.value;
    if (k !== 'nafn') return;
    f.fyr = null;                      // nýr innsláttur = ekkert félag valið
    clearTimeout(_leitT);
    const q = el.value.trim(), nr = ++_leitNr, b = B();
    if (q.length < 2 || !b || !b.finnaFyrirtaeki) { f.till = []; synaTillogur(rot, h); return; }
    _leitT = setTimeout(async () => {
      let l = [];
      try { l = await b.finnaFyrirtaeki(q); } catch (_) {}
      if (nr !== _leitNr || FORM[h]() !== f) return;
      f.till = l.slice(0, 8); synaTillogur(rot, h);
    }, 160);
  }
  // Enter vistar athugasemd og breytingu á línu. blur() fyrst: 368 teiknar ekki undir reit sem er í ritun.
  function skraEnter(e) {
    const ds = (e.target && e.target.dataset) || {};
    if (e.key !== 'Enter' || e.isComposing || (!ds.sjnota && !ds.sjbr)) return;
    e.preventDefault(); e.target.blur();
    if (ds.sjnota) krNotaVista(Number(ds.sjnota)); else krBreytaVista(Number(ds.id));
  }
  function festaSkra(rot) {
    if (!rot || rot.__sjSkra || !rot.addEventListener) return;
    rot.__sjSkra = true;
    rot.addEventListener('input', (e) => skraInnslattur(rot, e.target));
    rot.addEventListener('keydown', skraEnter);
  }
  async function skraVista(teg) {
    const d = S.skra, b = B();
    if (!d || S.vistar) return;
    const texti = d.texti.trim(), nafn = d.fyr ? d.fyr.nafn : d.nafn.trim(), kr0 = Number(String(d.kr).replace(/,\d*$/, '').replace(/\D/g, '')) || 0;
    if (!nafn && !texti) { toast('Skrifaðu fyrirtæki eða hvað þetta er.', true); return; }
    if (!b || !b.sb || !b.sb()) { toast('Engin tenging við gagnagrunn.', true); return; }
    const tag = teg === 'rukka' ? RUKKA_TAG : KANNA_TAG, nuna = new Date().toISOString();
    const lina = [texti, kr0 ? 'um ' + kr(kr0) + ' með vsk' : ''].filter(Boolean).join(' · ') || (teg === 'rukka' ? 'Eftir að rukka' : 'Kanna betur');
    S.vistar = true;
    let villa = '';
    try {
      const u = await b.sb().from('thjonustubeidni').insert({
        title: ((nafn ? nafn + ': ' : '') + (texti || lina)).slice(0, 200), summary: lina, notes: texti, type: 'annad', status: 'nytt', priority: 'venjulegur',
        customer_nafn: nafn || null, fyrirtaeki_id: d.fyr ? Number(d.fyr.id) : null, assigned_to: EIGANDI, tags: [tag], source: 'beint', important: false,
        created_at: nuna, created_by: EIGANDI, updated_at: nuna
      }).select('id,tags').single();
      if (u.error || !u.data || (u.data.tags || []).indexOf(tag) < 0) villa = (u.error && u.error.message) || 'ekkert svar';
    } catch (e) { villa = (e && e.message) || 'tenging rofnaði'; }
    S.vistar = false;
    if (villa) { toast('Vistaðist ekki: ' + villa, true); return; }   // formið stendur með textanum
    S.skra = null;
    toast((nafn || 'Skráð') + ' er komið í ' + (teg === 'rukka' ? 'Eftir að rukka' : 'Kanna betur'));
    try { if (window.Thjonustubord5 && Thjonustubord5.load) await Thjonustubord5.load(true); } catch (_) {}
    teikna();
  }

  function html(n) {
    if (n !== EIGANDI) return '';
    if (!virkt(n)) return '<div class="sj-opt"><button type="button" class="btn iv sm" data-t5="sj-nytt">Prófa nýju Stjórnstöðina</button></div>';
    const f = flipi();
    return '<section class="sj" aria-label="Stjórnstöð">' + flipaStika(f) +
      (f === 'afgreidsla' ? afgreidslaHtml() : f === 'anastasia' ? anastasiaHtml() : f === 'halinn' ? halinnHtml() : f === 'krofur' ? krofurHtml() : nyttStrik()) + '</section>';
  }

  // Eini staðurinn í Stjórnstöðinni þar sem 368 teiknar opið mál er við Dagskrána.
  function tilDagskrar() { S.fleira = false; setFlipi('dagskra'); }

  /* ── smellir ───────────────────────────────────────────────────────────────────────────────────────────── */
  async function stjornstodVista(gildi) {
    if (S.vistar) return;
    if (!window.AppSettings || !AppSettings.save) { toast('Stillingarnar eru enn að hlaðast — reyndu aftur eftir augnablik.', true); return; }
    S.vistar = true;
    let ok = false;
    try { ok = !!(await AppSettings.save({ [CFG]: { by_staff: { [EIGANDI]: { stjornstod: gildi } } } })); } catch (_) {}
    S.vistar = false;
    if (!ok) { toast('Vistaðist ekki — borðið helst eins og það var.', true); return; }
    if (gildi === false) { S.fleira = false; }
    teikna();
  }
  function smellur(el, e) {
    const a = el && el.dataset && el.dataset.t5;
    if (!a || a.indexOf('sj-') !== 0) return false;
    const b = B();
    // Reitur í ritun frestar teikningu í 368; smellur á kröfulínu er lok innsláttarins (hnappar taka ekki fókus í öllum vöfrum).
    if (a.indexOf('sj-kr-') === 0) { try { const ae = b.root().activeElement; if (ae && ae.dataset && ae.dataset.ritun) ae.blur(); } catch (_) {} }
    switch (a) {
      case 'sj-ana': { const an = ANA(); if (an) { if (an.smellur(el) && e && el.tagName === 'A') e.preventDefault(); } return true; }
      case 'sj-flipi': {
        const v = el.dataset.v;
        if (FLIPAR.indexOf(v) < 0) return true;
        S.fleira = false;
        setFlipi(v);
        // Dagskrá & vikan: 368 sýnir Dagskrána yfir alla breiddina með Checklistanum undir (flipi „dagskra" í Mitt vinnuborði).
        if (v === 'dagskra' && b && b.dagskraFlipi) { if (b.dagskraFlipi()) return true; }
        teikna();
        return true;
      }
      case 'sj-fleira': S.fleira = !S.fleira; if (S.fleira) setFlipi('dagskra'); teikna(); return true;
      case 'sj-velja': S.val = { k: el.dataset.k, id: Number(el.dataset.id) }; teikna(); return true;
      case 'sj-meira': S.allt[el.dataset.g] = !S.allt[el.dataset.g]; teikna(); return true;
      case 'sj-mal': {
        // Málið opnast við Dagskrána (368 opnaMal) — Afgreiðsla og Gamli halinn fela þann hluta borðsins.
        tilDagskrar();
        if (b && b.opnaMal) b.opnaMal(Number(el.dataset.id)); else teikna();
        return true;
      }
      case 'sj-kr-opna': {
        const id = Number(el.dataset.id);
        S.krOpid = S.krOpid === id ? null : id; S.krBreyta = null;
        teikna();
        const i = b && b.root && b.root() && b.root().querySelector('[data-t5="sj-kr-opna"][data-id="' + id + '"]'); if (i && i.focus) i.focus({ preventScroll: true });
        return true;
      }
      case 'sj-kr-buid': krLoka(Number(el.dataset.id), BUID_TAG, 'Búið'); return true;
      case 'sj-kr-henda': krLoka(Number(el.dataset.id), HENT_TAG, 'Hent út'); return true;
      case 'sj-kr-faera': krFaera(Number(el.dataset.id), el.dataset.v); return true;
      case 'sj-kr-nota': krNotaVista(Number(el.dataset.id)); return true;
      case 'sj-kr-breyta': {
        const id = Number(el.dataset.id), r = rader().find((x) => x.id === id);
        S.krBreyta = S.krBreyta || !r ? null : { id, nafn: krNafn(r), texti: krLina(r), fyr: r.fyrirtaeki_id ? { id: r.fyrirtaeki_id, nafn: krNafn(r) } : null, till: [] };
        teikna();
        return true;
      }
      case 'sj-kr-val': {
        const f = S.krBreyta, x = f && f.till.find((y) => String(y.id) === el.dataset.id);
        if (x) { f.fyr = x; f.nafn = x.nafn; f.till = []; teikna(); }
        return true;
      }
      case 'sj-kr-breyta-vista': krBreytaVista(Number(el.dataset.id)); return true;
      case 'sj-kr-farid': if (S.krFarid) { S.krFarid = null; teikna(); } else saekjaFarid(); return true;
      case 'sj-kr-aftur':
        krVista(Number(el.dataset.id), (r) => ({ status: 'nytt', tags: tl(r).filter((t) => FARIN_OLL.indexOf(t) < 0), notes: krBaeta(r, 'Sett aftur í Kröfur: ' + krStimpill()) }), (r) => krNafn(r) + ' er aftur á listanum', true)
          .then((ok) => { if (ok) saekjaFarid(); });
        return true;
      case 'sj-skra':
        S.skra = S.skra ? null : { nafn: '', texti: '', kr: '', fyr: null, till: [] };
        teikna();
        if (S.skra) { const i = b && b.root && b.root() && b.root().querySelector('[data-sjskra="nafn"]'); if (i) i.focus(); }
        return true;
      case 'sj-skra-val': {
        const x = S.skra && S.skra.till.find((y) => String(y.id) === el.dataset.id);
        if (!x) return true;
        S.skra.fyr = x; S.skra.nafn = x.nafn; S.skra.till = [];
        teikna();
        const i = b && b.root && b.root() && b.root().querySelector('[data-sjskra="texti"]'); if (i) i.focus();
        return true;
      }
      case 'sj-skra-vista': skraVista(el.dataset.v === 'rukka' ? 'rukka' : 'kanna'); return true;
      case 'sj-dagbok': try { if (window.App && App.switchView) App.switchView('dagbok'); else if (window.Dagbok) Dagbok.opna(); else location.hash = '#dagbok'; } catch (_) { location.hash = '#dagbok'; } return true;
      case 'sj-gamla': stjornstodVista(false); return true;
      case 'sj-morgun': if (window.Morgunskyrsla) Morgunskyrsla.opna(el); else toast('Morgunskýrslan er ekki hlaðin. Endurhlaðið síðuna.', true); return true;
      case 'sj-nytt': stjornstodVista(true); return true;
      case 'sj-reply': if (b && b.reply) b.reply(Number(el.dataset.id)); return true;
      case 'sj-assign': if (b && b.setjaA) b.setjaA(Number(el.dataset.id), el.dataset.w || null); return true;
      case 'sj-snooze': {
        const id = Number(el.dataset.id), sa = window.Samthykkja;
        if (sa && sa.snooza) sa.snooza(id, 7).then((ok) => toast(ok ? 'Frestað um 7 daga' : 'Frestun vistaðist ekki', !ok));
        return true;
      }
      case 'sj-samt': {
        const id = Number(el.dataset.id), sv = el.dataset.svar, sa = window.Samthykkja;
        const root = b && b.root ? b.root() : null;
        const inp = root && root.querySelector('[data-sj-sky="' + id + '"]');
        const sky = sv === 'endurmeta' && inp ? inp.value.trim() : '';
        if (sv === 'endurmeta' && !sky) { toast('Skrifaðu stutta skýringu fyrst.', true); if (inp) inp.focus(); return true; }
        if (sa && sa.svara) sa.svara(id, sv, sky);
        return true;
      }
      default: return false;
    }
  }

  /* ── CSS: Brunahólf V2 (tokens úr 507) — allt undir :host([data-stjornstod]) svo önnur borð breytast ekki ── */
  function css() {
    const H = ':host([data-stjornstod])';
    const INK = '#101e43', INK2 = '#2e4064', MUTED = '#5a6882', LINE = '#d8dee9', SOFT = '#f3f6fb';
    const SH = '0 1px 2px rgba(2,25,60,.06),0 8px 24px rgba(2,25,60,.08)';
    const APP = 'linear-gradient(180deg,#ff8a1f,#ff6702 55%,#ec5300)';
    const NOT = ':host([data-stjornstod]:not([data-sj-fleira]))';
    const AF = ':host([data-stjornstod][data-sj-flipi="afgreidsla"])', HA = ':host([data-stjornstod][data-sj-flipi="halinn"])', AN = ':host([data-stjornstod][data-sj-flipi="anastasia"])';
    return [
      // Það sem fer: KPI-spjöld, hamastika, einingaflipar og Merkja-og-keyra-stikan (nema „Fleira" sé opið).
      H + ' .kpis{display:none}',
      NOT + ' .modes,' + NOT + ' .flipar,' + NOT + ' .mk-bar{display:none!important}',
      // Afgreiðsla og Gamli halinn eru eigin sýn: dagskrárhluti borðsins bíður á meðan.
      AF + ' .layout,' + AF + ' section.nedst,' + HA + ' .layout,' + HA + ' section.nedst,' + AN + ' .layout,' + AN + ' section.nedst{display:none}',
      (window.Anastasia ? Anastasia.css() : ''),   // 562: spjöld Anastasiu (allt undir .ana)
      // Hetjan þjöppuð (V2 var 214 px á hæð) — fyrsti skjárinn er vinnusvæði, ekki auglýsing.
      ':host([data-stjornstod][data-thema="bh2"]) .head>div:first-child{min-height:0!important;padding:18px 28px 46px!important}',
      ':host([data-stjornstod][data-thema="bh2"]) .h1{font-size:30px!important}',
      ':host([data-stjornstod][data-thema="bh2"]) .kicker{margin:0 0 4px!important}',
      // 13.12.2026: þjappaða hetjan lét „Ég er" lenda ofan á „Þjónustugátt" (tölva) og ofan á Hamur-línunni (sími).
      '@container t5 (min-width:761px){:host([data-stjornstod][data-thema="bh2"]) .acts>.who{margin-bottom:6px}}',
      '@container t5 (max-width:760px){:host([data-stjornstod][data-thema="bh2"]) .head>div:first-child{padding-bottom:92px!important}}',
      // Flýtileiðir þjappaðar í EINA línu (sama virkni, sömu takkar).
      H + ' section.links{flex-wrap:nowrap!important;overflow-x:auto;gap:6px!important;padding:6px 10px!important;border-radius:12px!important}',
      H + ' section.links>.lbl,' + H + ' section.links .lk-tomt,' + H + ' section.links .lk-m{display:none!important}',
      H + ' section.links .lkw{flex:none}',
      H + ' section.links .lk{height:30px!important;padding:0 11px 0 4px!important;font-size:12.5px!important;white-space:nowrap}',
      H + ' section.links .lk-ic{width:20px!important;height:20px!important;font-size:12px!important}',
      H + ' section.links .btn{height:30px!important;min-height:30px!important;padding:0 11px!important;font-size:12.5px!important;white-space:nowrap}',
      H + ' section.links .grow{flex:1 0 8px}',
      // 13.12.2026: á tölvu engin skrunstika — komist ekki allt í eina línu fara takkarnir í næstu (mældist á 1600 px:
      // skrunstika og „+ Nýtt mál" ofan í annarri línu). Á síma/appi ein skrunlína þar sem „+ Nýtt mál" sést alltaf.
      '@container t5 (min-width:900px){' + H + ' section.links{flex-wrap:wrap!important;overflow-x:visible!important}}',
      '@container t5 (max-width:899px){' + H + ' section.links .lk-akt{position:sticky;right:0;flex:none;flex-wrap:nowrap;gap:6px;padding-left:8px;background:#fff;box-shadow:-10px 0 10px -8px rgba(2,25,60,.35)}}',
      // 14.12.2026: takkinn festist innan við hægri fyllinguna og næsti takki gægðist fram hjá honum.
      '@container t5 (max-width:899px){' + H + ' section.links{padding-right:0!important}' + H + ' section.links .lk-akt{padding-right:10px!important}}',
      // Yfirsýnin: textar skárust af spjöldunum (mælt 13.12 á 1600 px og á síma: „70 á eftir áætlun", „Opna",
      // „37 % af nóv.", „m. vsk"). Fótur og talnalína brotna í stað þess að skerast. Ársþjónustuspjaldið sjálft er í 523.
      H + ' .yr-row{flex-wrap:wrap}',
      H + ' .yr-kf{flex-wrap:wrap;white-space:normal;overflow:visible;row-gap:2px}',
      H + ' .yr-seg button{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}',   // punktarnir sátu ofan á „Gögn/Kerfi/Klára"
      '@container yr (min-width:1151px) and (max-width:1500px){' + H + ' .yr-kl{letter-spacing:.02em;gap:5px;font-size:11px}' + H + ' .yr-kl em{font-size:10px}}',
      '@container yr (max-width:560px){' + H + ' .yr-kl{letter-spacing:.02em;gap:5px;font-size:12px}' + H + ' .yr-kl em{font-size:12px}}',
      // Flipastikan.
      '.sj{margin:14px 0 12px}',
      '.sj-tabs{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:6px;border-radius:14px;background:#fff;box-shadow:' + SH + '}',
      '.sj-tab{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 16px;border:0;border-radius:10px;background:transparent;color:' + INK + ';font:600 14px Poppins,system-ui,sans-serif;cursor:pointer}',
      '.sj-tab:hover{background:#f6f9fd}',
      '.sj-tab[aria-selected="true"]{background:' + APP + ';color:#fff;box-shadow:0 6px 16px rgba(255,103,2,.35)}',
      '.sj-c{display:inline-grid;place-items:center;min-width:22px;height:22px;padding:0 7px;border-radius:999px;background:#0b2d5f;color:#fff;font:700 12px/1 Poppins,system-ui,sans-serif}',
      '.sj-tab[aria-selected="true"] .sj-c{background:#fff;color:#c2410c}',
      '.sj-grow{flex:1 1 auto}',
      '.sj-lit,.sj-opt .btn{min-height:44px;padding:0 14px;border:0;border-radius:10px;background:#fff;color:' + INK + ';box-shadow:inset 0 0 0 1px ' + LINE + ';font:500 13px Poppins,system-ui,sans-serif;cursor:pointer}',
      '.sj-lit:hover{background:#f6f9fd}.sj-lit[aria-pressed="true"]{background:#0b2d5f;color:#fff}',
      '.sj-opt{margin:10px 0}',
      '.sj :focus-visible{outline:3px solid #ff6702;outline-offset:2px}',
      // Nýtt síðustu 48 klst.
      '.sj-nytt{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin-top:8px;padding:10px 14px;border-radius:12px;background:#fff;box-shadow:' + SH + ';font:500 13px Poppins,system-ui,sans-serif;color:' + INK2 + '}',
      '.sj-nytt b{font-weight:600;color:' + INK + '}',
      '.sj-lk{max-width:100%;min-height:36px;padding:0 12px;border:0;border-radius:999px;background:' + SOFT + ';color:' + INK + ';box-shadow:inset 0 0 0 1px ' + LINE + ';font:500 12.5px Poppins,system-ui,sans-serif;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer}',
      '.sj-lk:hover{background:#e9f0fa}',
      // Sameiginlegt: haus og tóm staða.
      '.sj-afg,.sj-hal{margin-top:10px;border-radius:14px;background:#fff;box-shadow:' + SH + ';overflow:hidden}',
      '.sj-bar{display:flex;flex-wrap:wrap;align-items:baseline;gap:6px 14px;padding:12px 16px;background:linear-gradient(180deg,#012548,#011f40);color:#fff}',
      '.sj-bar b{font:600 15px Poppins,system-ui,sans-serif}.sj-bar span{font:500 13px Poppins,system-ui,sans-serif;color:#c9d3e3}',
      '.sj-tomt{padding:22px 16px;font:500 14px/1.5 Poppins,system-ui,sans-serif;color:' + INK2 + '}.sj-tomt b{color:' + INK + '}',
      // Afgreiðsla: biðröð vinstra megin, spjald hægra megin.
      '.sj-grid{display:grid;grid-template-columns:minmax(260px,340px) minmax(0,1fr);align-items:start}',
      '.sj-ql{display:flex;flex-direction:column;border-right:1px solid ' + LINE + ';max-height:78vh;overflow:auto}',
      '.sj-q{display:grid;flex:0 0 auto;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;min-height:44px;padding:10px 14px;border:0;border-bottom:1px solid #e7ecf3;background:#fff;color:' + INK + ';text-align:left;cursor:pointer;font-family:Poppins,system-ui,sans-serif}',
      '.sj-q:hover{background:#f6f9fd}.sj-q[aria-current="true"]{background:#eef3fb;box-shadow:inset 3px 0 0 #ff6702}',
      '.sj-qt{grid-column:1/-1;font:600 12px/1.2 Poppins,system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#c2410c}',
      '.sj-qm{min-width:0;font:13.5px/1.35 Poppins,system-ui,sans-serif;color:' + INK2 + '}.sj-qa{font-weight:600;color:' + INK + ';margin-right:6px}.sj-qx{overflow-wrap:anywhere}',
      '.sj-qk{align-self:center;font:600 12.5px Poppins,system-ui,sans-serif;font-variant-numeric:tabular-nums;color:' + INK + ';white-space:nowrap}',
      '.sj-detail{min-width:0;padding:0}',
      '.sj-baf{padding:0}.sj-baf .baf-d{border:0;box-shadow:none;margin:0}',
      '.sj-card{padding:18px 20px 20px;display:flex;flex-direction:column;gap:10px}',
      '.sj-ch{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px 12px}',
      '.sj-kick{font:600 12px Poppins,system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#c2410c}',
      '.sj-age{font:500 13px Poppins,system-ui,sans-serif;color:' + MUTED + '}',
      '.sj-h2{margin:0;font:600 19px/1.35 Poppins,system-ui,sans-serif;color:' + INK + ';overflow-wrap:anywhere}',
      '.sj-p{margin:0;font:14px/1.6 Poppins,system-ui,sans-serif;color:' + INK2 + ';max-width:92ch;overflow-wrap:anywhere}',
      '.sj-act{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}',
      '.sj-go,.sj-sec{min-height:44px;padding:0 20px;border:0;border-radius:10px;font:600 14px Poppins,system-ui,sans-serif;cursor:pointer}',
      '.sj-go{background:' + APP + ';color:#fff;box-shadow:0 6px 16px rgba(255,103,2,.35)}',
      '.sj-sec{background:#fff;color:' + INK + ';box-shadow:inset 0 0 0 1px ' + LINE + '}.sj-sec:hover{background:#f6f9fd}',
      '.sj-co{font:600 13px Poppins,system-ui,sans-serif;color:#c2410c;text-decoration:none}.sj-co:hover{text-decoration:underline}',
      '.sj-co-txt{font:600 13px Poppins,system-ui,sans-serif;color:' + INK2 + '}',
      '.sj-notes,.sj-post{padding:12px 14px;border-radius:10px;background:' + SOFT + ';border:1px solid ' + LINE + ';font:13.5px/1.55 Poppins,system-ui,sans-serif;color:' + INK + ';white-space:pre-wrap;overflow-wrap:anywhere;max-height:240px;overflow:auto}',
      '.sj-ph{font:13px Poppins,system-ui,sans-serif;color:' + INK2 + ';margin-bottom:6px;white-space:normal}.sj-pb{color:' + INK + '}',
      '.sj-samt{display:flex;flex-direction:column;gap:8px;padding:12px 14px;border-radius:10px;background:#fff7ed;border:1px solid #fed7aa}',
      '.sj-sky{display:flex;flex-wrap:wrap;gap:8px}',
      '.sj-inp{flex:1 1 220px;min-height:40px;padding:0 12px;border:1px solid ' + LINE + ';border-radius:8px;background:#fff;color:' + INK + ';font:13.5px Poppins,system-ui,sans-serif}',
      '.sj-assign{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding-top:10px;border-top:1px solid #e7ecf3;font:500 12.5px Poppins,system-ui,sans-serif;color:' + MUTED + '}',
      '.sj-chip{min-height:32px;padding:0 10px;border:1px solid ' + LINE + ';border-radius:8px;background:#fff;color:' + INK + ';font:500 12.5px Poppins,system-ui,sans-serif;cursor:pointer}.sj-chip:hover{background:#f6f9fd}',
      // Gamli halinn.
      '.sj-bks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0}',
      '.sj-bk{padding:0 0 10px;border-right:1px solid ' + LINE + ';min-width:0}.sj-bk:last-child{border-right:0}',
      '.sj-bkh{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px 16px 2px}.sj-bkh b{font:600 14px Poppins,system-ui,sans-serif;color:' + INK + '}',
      '.sj-bkl{margin:0;padding:0 16px 8px;font:12.5px/1.4 Poppins,system-ui,sans-serif;color:' + MUTED + '}',
      '.sj-hl{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center;width:100%;min-height:44px;padding:8px 16px;border:0;border-top:1px solid #e7ecf3;background:#fff;color:' + INK + ';text-align:left;cursor:pointer;font-family:Poppins,system-ui,sans-serif}',
      '.sj-hl:hover{background:#f6f9fd}',
      '.sj-hx{font:13px/1.35 Poppins,system-ui,sans-serif;overflow-wrap:anywhere}.sj-hx small{display:block;color:' + MUTED + ';font-size:12px}',
      '.sj-ha{font:600 12px Poppins,system-ui,sans-serif;color:#9a3412;white-space:nowrap}',
      '.sj-meira{display:block;width:calc(100% - 32px);min-height:40px;margin:8px 16px 0;border:0;border-radius:10px;background:' + SOFT + ';color:' + INK + ';font:500 13px Poppins,system-ui,sans-serif;cursor:pointer}',
      // Kröfur: „+ Skrá" í hausnum og formið undir honum. Tillögurnar fljóta yfir svo ekkert hoppi við innslátt.
      '.sj-krf{overflow:visible}.sj-krf .sj-bar{align-items:center;padding:8px 16px;border-radius:14px 14px 0 0}.sj-skn{margin-left:auto}',
      // Mál opnað með „Opna mál" (368 opnaMal): ofan við Dagskrána yfir alla breiddina. scroll-margin: fastur haus á síma.
      H + ' .layout.uppi>.rail.right{order:-1;grid-column:1/-1}' + H + ' .layout.uppi .sel.side{position:static;max-height:none}' + H + ' .sel{scroll-margin-top:16px}',
      '@container t5 (max-width:900px){' + H + ' .sel{scroll-margin-top:140px}}',
      // Kröfulína: textinn opnar hana, ✓ og ✕ afgreiða hana. 44 px snertiflötur; opna spjaldið fer undir línuna.
      '.sj-kr{display:grid;grid-template-columns:minmax(0,1fr) 44px 44px;align-items:stretch;border-top:1px solid #e7ecf3}.sj-kr .sj-hl{border-top:0;padding-right:6px}',
      '.sj-kx{min-height:44px;padding:0;border:0;background:transparent;font:700 16px/1 Poppins,system-ui,sans-serif;cursor:pointer}.sj-kx.ja{color:#166534}.sj-kx.nei{color:#b42318}.sj-kx.ja:hover{background:#dcfce7}.sj-kx.nei:hover{background:#fee4e2}',
      '.sj-krf button:disabled{opacity:.45;cursor:progress}',
      '.sj-kr.opin{background:' + SOFT + ';box-shadow:inset 3px 0 0 #ff6702}.sj-kr.opin .sj-hl{background:transparent}',
      '.sj-krp{grid-column:1/-1;display:flex;flex-direction:column;gap:10px;min-width:0;padding:4px 16px 14px}.sj-krp .sj-notes{background:#fff}.sj-krp .sj-act{margin:0}.sj-krp .sj-co{align-self:flex-start;padding:10px 0}.sj-krp .sj-go,.sj-krp .sj-sec{padding:0 14px;font-size:13px}.sj-krp .sj-inp{min-height:44px;min-width:0}',
      '.sj-krf-f{display:flex;flex-wrap:wrap;align-items:center;gap:8px;font:500 12.5px Poppins,system-ui,sans-serif;color:' + INK2 + '}.sj-krf-f .sj-chip{min-height:44px;padding:0 14px}',
      '.sj-krs{font-weight:600;color:#166534!important}',
      '.sj-krl{padding:0 0 12px;border-top:1px solid ' + LINE + '}.sj-krl .sj-meira{min-height:44px}.sj-krl .sj-kr{grid-template-columns:minmax(0,1fr) auto;margin:0 16px}.sj-krl .sj-hl{cursor:default}.sj-krl .sj-sec{align-self:center}',
      '.sj-form{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px 14px;padding:14px 16px;border-bottom:1px solid ' + LINE + ';background:' + SOFT + '}',
      '.sj-form .sj-act{grid-column:1/-1;margin:0}.sj-fv{position:relative;min-width:0}',
      '.sj-fl{display:flex;flex-direction:column;gap:4px;min-width:0}.sj-fl>span{font:500 12.5px Poppins,system-ui,sans-serif;color:' + INK2 + '}.sj-fl .sj-inp{flex:none;width:100%;min-height:44px;box-sizing:border-box}',
      '.sj-till{position:absolute;z-index:30;top:100%;left:0;right:0;max-height:300px;overflow:auto;border-radius:10px;background:#fff;box-shadow:0 10px 30px rgba(2,25,60,.25)}',
      '.sj-tl{display:block;width:100%;min-height:44px;padding:8px 12px;border:0;border-bottom:1px solid #e7ecf3;background:#fff;color:' + INK + ';text-align:left;font:13px/1.35 Poppins,system-ui,sans-serif;cursor:pointer}.sj-tl:hover{background:#f6f9fd}.sj-tl small{display:block;color:' + MUTED + ';font-size:12px}',
      // Mjórra: biðröðin ofan á spjaldinu, bunkarnir hver undir öðrum (gámafyrirspurn á .t5, ekki @media — app-hamur er 980 px).
      '@container t5 (max-width:900px){.sj-grid{grid-template-columns:minmax(0,1fr)}.sj-ql{border-right:0;border-bottom:1px solid ' + LINE + ';max-height:260px}' +
        '.sj-bks,.sj-form{grid-template-columns:minmax(0,1fr)}.sj-bk{border-right:0;border-bottom:1px solid ' + LINE + '}.sj-tab{padding:0 12px}}'
    ].join('\n');
  }

  window.Stjornstod = { virkt, stilla, css, html, smellur, flipi, tilDagskrar, fleira: () => S.fleira, S, version: '553f' };
  // 13.12.2026 — þessi skrá hlaðst á eftir 368: standi borðið þegar opið (beint #bord) er teiknað aftur strax.
  if (window.Thjonustubord5) window.Thjonustubord5.render();
})();
