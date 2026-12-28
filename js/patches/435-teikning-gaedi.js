/* === TEIKNING: GÆÐI (435) ==================================================
 *
 * Agnar 02.10.2026 ofan á stimpla/tákn: Forskoðun / Miðlungs / Full gæði.
 * Full gæði sækir vigur-PDF og teiknar það í hárri upplausn — bæði á
 * borðið og í veggagreiningu — svo þunnir veggir (Skútuvogur 4, Fiskislóð)
 * hverfi ekki inn í JPEG-forskoðunina. Útlitsval þessa tækis: localStorage.
 * ========================================================================== */
(() => {
  if (typeof window !== 'undefined' && window.TeiknGaedi) return;

  // 15.10.2026: gæðavalið býr í Vidmot ('teikning.gaedi', 472) — eitt val fyrir allar vélar; var localStorage teikn_gaedi, flutt einu sinni.
  const LS = 'teikning.gaedi';
  const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
  const VAL = ['forskodun', 'midlungs', 'fullt'];
  try { if (window.Vidmot) Vidmot.flytja(LS, 'teikn_gaedi', v => (VAL.indexOf(v) >= 0 ? v : undefined)); } catch (_) {}
  const NOFN = { forskodun: 'Forskoðun', midlungs: 'Miðlungs', fullt: 'Full gæði' };
  const HLID = { forskodun: 2000, midlungs: 4000, fullt: 7200 };
  const VINNU = { forskodun: 1600, midlungs: 2200, fullt: 5200 };

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const segja = t => { try { if (window.Toast && Toast.show) Toast.show(t); } catch (_) {} };

  function gildi() {
    try {
      const v = window.Vidmot ? Vidmot.lesa(LS, 'fullt') : 'fullt';
      if (VAL.indexOf(v) >= 0) return v;
    } catch (_) {}
    return 'fullt';   // 22.10.2026 (Agnar): „helst bara hafa default full gæði“ — sjálfgefið Full gæði, valið áfram til á tölvu
  }
  function hlid() { return HLID[gildi()] || HLID.fullt; }
  function vinnuPx() { return VINNU[gildi()] || VINNU.fullt; }

  let _lastPdf = null;
  let _bindBid = 0;
  const _blobs = [];
  function geymaBlob(url) {
    _blobs.push(url);
    while (_blobs.length > 6) {
      const u = _blobs.shift();
      try { URL.revokeObjectURL(u); } catch (_) {}
    }
    return url;
  }
  function canvasSlod(cv) {
    return new Promise(res => {
      cv.toBlob(b => {
        if (!b) { res(cv.toDataURL('image/jpeg', 0.92)); return; }
        res(geymaBlob(URL.createObjectURL(b)));
      }, 'image/jpeg', 0.92);
    });
  }

  function pdfSlodUrMynd(url) {
    try {
      const u = new URL(url, location.href);
      if (!/teikn-mynd/.test(u.pathname + u.search)) return '';
      const inn = u.searchParams.get('url') || '';
      if (!inn) return '';
      const p = new URL(inn).pathname;
      if (!/\.pdf(\.info)?$/i.test(p)) return '';
      return '/.netlify/functions/teikn-pdf?url=' + encodeURIComponent(inn);
    } catch (_) { return ''; }
  }

  function saekjaPdfJs() {
    if (window.pdfjsLib) return Promise.resolve();
    return new Promise((res, rej) => {
      const sk = document.createElement('script'); sk.src = PDFJS + 'pdf.min.js';
      sk.onload = () => { try { window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js'; } catch (_) {} res(); };
      sk.onerror = () => rej(new Error('pdf.js hlóðst ekki'));
      document.head.appendChild(sk);
    });
  }

  // 20.10.2026: 5. færibreyta `sidaNr` — hvaða SÍÐA skjalsins (sjálfgefið 1). Hafnarfjarðar-skjöl eru oft sett (1. og 2. hæð, snið, útlit á
  // sitthvorri síðu) og „Veldu teikningu" (374) lætur nú velja síðuna. Önnur köll (4 færibreytur) eru óbreytt: síða 1.
  async function rasterPdf(pdfUrl, hlið, matchW, matchH, sidaNr) {
    await saekjaPdfJs();
    const r = await fetch(pdfUrl, { signal: AbortSignal.timeout(60000) });
    if (!r.ok) {
      let v = ''; try { v = (await r.json()).error || ''; } catch (_) {}
      throw new Error(v || ('PDF fékkst ekki (' + r.status + ')'));
    }
    const doc = await window.pdfjsLib.getDocument({ data: new Uint8Array(await r.arrayBuffer()) }).promise;
    const sida = await doc.getPage(Math.min(doc.numPages, Math.max(1, parseInt(sidaNr, 10) || 1)));
    const v0 = sida.getViewport({ scale: 1 });
    let kv;
    if (matchW && matchH) kv = Math.max(matchW, matchH) / Math.max(v0.width, v0.height, 1);
    else kv = Math.min(6, Math.max(0.4, (hlið || hlid()) / Math.max(v0.width, v0.height, 1)));
    const vp = sida.getViewport({ scale: kv });
    // 13.10.2026: teiknað BEINT í stærð frummyndarinnar. Áður var 26 MP striginn fylltur hvítur áður en pdf.js fyllti
    // hann sjálft (beginDrawing), og stæði stærð PDF-sins ekki á díl við JPEG-ið kom annar jafnstór strigi, þriðja
    // fyllingin og hágæða drawImage yfir. Nú teygir `transform` um muninn í sömu teikningu.
    const w = matchW && matchH ? matchW : Math.max(1, Math.round(vp.width));
    const h = matchW && matchH ? matchH : Math.max(1, Math.round(vp.height));
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const cx = cv.getContext('2d');
    const tr = (matchW && matchH) ? [w / vp.width, 0, 0, h / vp.height, 0, 0] : null;
    // intent 'print': pdf.js teiknar án requestAnimationFrame — í földum flipa stöðvaðist teikningin annars (11.10.2026)
    await sida.render({ canvasContext: cx, viewport: vp, intent: 'print', transform: tr, background: '#fff' }).promise;
    return cv;
  }

  // HREINT PDF (Hafnarfjörður o.fl. — teikningar.hafnarfjordur.is/data/….pdf): engin JPEG-forskoðun er til, teikn-mynd
  // skilar sjálfu PDF-inu sem <img> getur ekki sýnt. Teiknað beint í mynd af FASTRI stærð (lengri hlið 6000 px) —
  // staðsetningar tækja eru vistaðar í díl-hnitum myndarinnar, svo stærðin má ekki ráðast af tæki eða gæðavali.
  const PDF_HLID = 6000;
  const _pdfMynd = {};
  function erHreintPdf(url) {
    try {
      const u = new URL(url, location.href);
      if (!/teikn-mynd/.test(u.pathname)) return false;
      const inn = u.searchParams.get('url') || '';
      return !!inn && /\.pdf$/i.test(new URL(inn).pathname);
    } catch (_) { return false; }
  }
  // 02.11.2026: teiknaða blaðið (6000 px JPEG) er geymt í Supabase (opna fatan turbopaint/teikningar-mynd/). pdf.js teiknar blaðið á ~2 s en
  // JPEG-þjöppun 6000 px striga tekur 5–8 s — og var endurtekin í hvert sinn sem síðan opnaðist (Nýbýlavegur 4–8: Teikning beið ~17 s).
  // Nú: fyrsta skoðun teiknar og vistar, allar aðrar (öll tæki, allir notendur) sækja 2 MB JPEG beint. Skráarnöfn Kópavogs eru dagsett
  // og breytast ekki, svo geymda myndin er aldrei úrelt. Bili geymslan er gamla leiðin farin óbreytt. image_url hæðar er óbreytt (teikn-mynd
  // → PDF), svo vigur-eiginleikar (Skýrari veggir, Full gæði) finna frumritið eins og áður.
  const GEYMSLA = 'turbopaint';
  function geymslaSlod(url) {
    try {
      const u = new URL(url, location.href), inn = new URL(u.searchParams.get('url') || '');
      const sida = parseInt(u.searchParams.get('sida'), 10) || 1;
      const nafn = decodeURIComponent(inn.pathname.split('/').pop() || '').replace(/\.pdf$/i, '').replace(/[^A-Za-z0-9._-]+/g, '_').slice(0, 120);
      const host = inn.hostname.replace(/[^a-z0-9]+/gi, '-');
      return nafn && window.SUPABASE_URL ? 'teikningar-mynd/' + host + '/' + nafn + (sida > 1 ? '-s' + sida : '') + '-' + PDF_HLID + '.jpg' : '';
    } catch (_) { return ''; }
  }
  const geymslaUrl = p => window.SUPABASE_URL + '/storage/v1/object/public/' + GEYMSLA + '/' + p;
  async function ursGeymslu(p) {
    try {
      const r = await fetch(geymslaUrl(p), { method: 'HEAD', signal: AbortSignal.timeout(6000) });
      return r.ok ? geymslaUrl(p) : '';
    } catch (_) { return ''; }
  }
  const geymd = url => { const p = erHreintPdf(url) ? geymslaSlod(url) : ''; return p ? ursGeymslu(p) : Promise.resolve(''); };   // '' = ekki til
  function vistaIGeymslu(p, b) {
    try {
      if (!b || !window.SUPABASE_KEY) return;
      fetch(window.SUPABASE_URL + '/storage/v1/object/' + GEYMSLA + '/' + p, { method: 'POST', headers: { apikey: window.SUPABASE_KEY, Authorization: 'Bearer ' + window.SUPABASE_KEY, 'Content-Type': 'image/jpeg', 'x-upsert': 'false' }, body: b })
        .catch(() => {});
    } catch (_) {}
  }
  function hreintPdfMynd(url) {
    if (!_pdfMynd[url]) {
      let sidaNr = 1; try { sidaNr = parseInt(new URL(url, location.href).searchParams.get('sida'), 10) || 1; } catch (_) {}   // &sida=N: valin síða skjals
      const gp = geymslaSlod(url);
      const teikna = () => rasterPdf(pdfSlodUrMynd(url), PDF_HLID, null, null, sidaNr).then(cv => new Promise(res => {
        // ekki í geymaBlob: sú slóð má aldrei afturkallast á meðan hæðin getur opnast aftur
        cv.toBlob(b => { const s = b ? URL.createObjectURL(b) : cv.toDataURL('image/jpeg', 0.92); if (b && gp) vistaIGeymslu(gp, b); cv.width = 0; cv.height = 0; res(s); }, 'image/jpeg', 0.92);
      }));
      _pdfMynd[url] = (gp ? ursGeymslu(gp) : Promise.resolve('')).then(g => g || teikna()).catch(e => { delete _pdfMynd[url]; throw e; });
    }
    return _pdfMynd[url];
  }

  function bindSrc(img, url) {
    if (!img || !url) return;
    // Mynd úr Supabase Storage (greiningarblöð, upphlaðnar teikningar) er annars uppruna: án CORS-beiðni mengast strigi (getImageData) og 3D/Vinnumynd/Hreinsa gefast upp (23.10.2026, Álfaborg)
    try { const su = String(url); if (!img.crossOrigin && su.indexOf('https://') === 0 && su.indexOf('.supabase.co/storage/') > 0) img.crossOrigin = 'anonymous'; } catch (_) {}
    if (erHreintPdf(url)) {
      const bid = ++_bindBid;
      img._gaediBid = bid; img._gaedi = 'pdf:' + url;
      hreintPdfMynd(url).then(slod => { if (img._gaediBid === bid) { if (/^https:/.test(slod)) img.crossOrigin = 'anonymous'; img.src = slod; } })
        .catch(e => { if (img._gaediBid === bid && img.onerror) img.onerror(e); });
      return;
    }
    const g = gildi();
    const pdf = g === 'fullt' ? pdfSlodUrMynd(url) : '';
    img._gaedi = g + ':' + url;
    if (!pdf) {
      if (window.TeiknSja && TeiknSja.bindSrc) TeiknSja.bindSrc(img, url);
      else img.src = url;
      return;
    }
    const bid = ++_bindBid;
    img._gaediBid = bid;
    const origLoad = img.onload;
    let skref = 0;
    img.onload = function () {
      if (img._gaediBid !== bid) return;
      if (origLoad) origLoad.call(img);
      if (skref === 0) {
        skref = 1;
        if (window.FloorPlan && FloorPlan.bgImage !== img) return;
        const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
        rasterPdf(pdf, hlid(), w, h).then(cv => canvasSlod(cv)).then(slod => {
          if (img._gaediBid !== bid) return;
          img.src = slod;
        }).catch(() => {});
        return;
      }
      if (window.FloorPlan && FloorPlan.bgImage === img) {
        try { if (window.TeiknBord && TeiknBord.nyMynd) TeiknBord.nyMynd(); } catch (_) {}
      }
    };
    img.src = url;
  }

  async function rasterLastPdf() {
    const F = window.FloorPlan;
    if (!F || !_lastPdf || _lastPdf.cid !== F.companyId || !_lastPdf.data) return false;
    await saekjaPdfJs();
    const doc = await window.pdfjsLib.getDocument({ data: _lastPdf.data.slice() }).promise;
    const page = await doc.getPage(1);
    const v0 = page.getViewport({ scale: 1 });
    const kv = Math.min(6, Math.max(0.4, hlid() / Math.max(v0.width, v0.height, 1)));
    const vp = page.getViewport({ scale: kv });
    const oc = document.createElement('canvas');
    oc.width = Math.max(1, Math.round(vp.width));
    oc.height = Math.max(1, Math.round(vp.height));
    const cx = oc.getContext('2d');
    cx.fillStyle = '#fff'; cx.fillRect(0, 0, oc.width, oc.height);
    await page.render({ canvasContext: cx, viewport: vp, intent: 'print' }).promise;
    const slod = await canvasSlod(oc);
    await F._loadImg(slod);
    try { if (window.TeiknBord && TeiknBord.nyMynd) TeiknBord.nyMynd(); } catch (_) {}
    return true;
  }

  async function endurhlada() {
    const F = window.FloorPlan;
    if (!F || !F.companyId) return;
    const p = F.plans[F.companyId];
    const url = p && p.imageUrl;
    if (url && pdfSlodUrMynd(url)) {
      const img = new Image();
      img.onload = function () {
        if (F.companyId !== (p && F.companyId)) return;
        F.bgImage = img;
        const c = document.getElementById('fp-canvas'); if (c) c.style.display = 'block';
        try { F._renderCanvas(); F._renderPanel(); } catch (_) {}
        try { if (window.TeiknBord && TeiknBord.nyMynd) TeiknBord.nyMynd(); } catch (_) {}
      };
      bindSrc(img, url);
      return;
    }
    if (await rasterLastPdf()) return;
  }

  function setja(id) {
    if (VAL.indexOf(id) < 0) return gildi();
    try { if (window.Vidmot) Vidmot.setja(LS, id); } catch (_) {}
    malaTakka();
    endurhlada().then(() => {
      const n = NOFN[id] || id;
      segja(id === 'fullt' ? n + ' — PDF í hárri upplausn (þunnir veggir).' : n + ' vistað — gildir á öllum vélum.');
    }).catch(() => {});
    return id;
  }

  function stillCss() {
    if (document.getElementById('t435-css')) return;
    const st = document.createElement('style'); st.id = 't435-css';
    st.textContent =
      '.t434-gaedi,.fp-gaedi{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 14px}' +
      '.t434-gq,.fp-gaedi button{padding:7px 12px;border-radius:8px;border:1px solid #e2e8f0;background:#fff;cursor:pointer;font:600 12.5px system-ui,sans-serif;color:#334155}' +
      '.t434-gq.on,.fp-gaedi button.on{border-color:#c9a54a;background:#fbf6e8;color:#14120f;box-shadow:0 0 0 2px rgba(201,165,74,.28)}' +
      '#fp-gaedi{margin:0;align-items:center}' +
      '#fp-gaedi button{padding:5px 9px;height:32px;border:1px solid rgba(255,255,255,.18);background:rgba(20,18,15,.88);color:#f1ede4;font-size:11px}' +
      '#fp-gaedi button.on{background:#c9a54a;color:#14120f;border-color:#c9a54a}' +
      '#fp-afturkalla{padding:5px 10px;height:32px;border-radius:8px;border:1px solid rgba(255,255,255,.18);background:rgba(20,18,15,.88);color:#f1ede4;font:600 11px system-ui,sans-serif;cursor:pointer}' +
      '#fp-afturkalla[hidden]{display:none!important}';
    document.head.appendChild(st);
  }

  function malaTakka(rot) {
    const g = gildi();
    (rot || document).querySelectorAll('.t434-gq,#fp-gaedi [data-q]').forEach(b => {
      b.classList.toggle('on', b.getAttribute('data-q') === g);
    });
  }

  function gaediHTML() {
    const g = gildi();
    return '<div class="su-section-title">Gæði</div>' +
      '<p class="t434-inng">Full gæði sækir PDF-ið og teiknar það í hárri upplausn — bæði á borðið og í veggagreiningu. Forskoðun er hraðari. Gildir á þessu tæki.</p>' +
      '<div class="t434-gaedi" id="t434-gaedi">' +
      VAL.map(v => '<button type="button" class="t434-gq' + (g === v ? ' on' : '') + '" data-q="' + v + '">' + esc(NOFN[v]) + '</button>').join('') +
      '</div>';
  }

  function modalTakki() {
    stillCss();
    const grp = document.querySelector('#modal-floorplan .fp-hd-grp');
    if (!grp) return;
    let d = document.getElementById('fp-gaedi');
    if (!d) {
      d = document.createElement('div');
      d.id = 'fp-gaedi';
      d.className = 'fp-gaedi';
      d.title = 'Gæði teikningarinnar — Full gæði sækir PDF fyrir þunna veggi';
      d.innerHTML = VAL.map(v => '<button type="button" data-q="' + v + '">' + esc(NOFN[v]) + '</button>').join('');
      d.addEventListener('click', e => {
        const b = e.target.closest('[data-q]'); if (!b) return;
        setja(b.getAttribute('data-q'));
      });
      const eftir = grp.querySelector('.fp-ei-btn') || grp.querySelector('.fp-hreinsa-btn');
      try { grp.insertBefore(d, eftir && eftir.nextSibling ? eftir.nextSibling : grp.firstChild); }
      catch (_) { grp.appendChild(d); }
    }
    malaTakka(d);
  }

  function vefjaPdf() {
    const F = window.FloorPlan;
    if (!F || typeof F._loadPDF !== 'function' || F._loadPDF.__gaedi) return !!(F && F._loadPDF && F._loadPDF.__gaedi);
    F._loadPDF = async function (file) {
      await saekjaPdfJs();
      const ab = await file.arrayBuffer();
      _lastPdf = { cid: this.companyId, data: new Uint8Array(ab) };
      const doc = await window.pdfjsLib.getDocument({ data: _lastPdf.data.slice() }).promise;
      const page = await doc.getPage(1);
      const v0 = page.getViewport({ scale: 1 });
      const kv = Math.min(6, Math.max(0.4, hlid() / Math.max(v0.width, v0.height, 1)));
      const vp = page.getViewport({ scale: kv });
      const oc = document.createElement('canvas');
      oc.width = Math.max(1, Math.round(vp.width));
      oc.height = Math.max(1, Math.round(vp.height));
      const cx = oc.getContext('2d');
      cx.fillStyle = '#fff'; cx.fillRect(0, 0, oc.width, oc.height);
      await page.render({ canvasContext: cx, viewport: vp, intent: 'print' }).promise;
      const slod = await canvasSlod(oc);
      await this._loadImg(slod);
    };
    F._loadPDF.__gaedi = 1;
    return true;
  }

  function tikk() {
    stillCss();
    try { vefjaPdf(); } catch (_) {}
    try { modalTakki(); } catch (_) {}
  }

  window.TeiknGaedi = {
    gildi, setja, hlid, vinnuPx, bindSrc, pdfSlodUrMynd, rasterPdf, erHreintPdf, geymd, gaediHTML, malaTakka, NOFN, VAL
  };

  if (!vefjaPdf()) { let n = 0; const i = setInterval(() => { if (vefjaPdf() || ++n > 80) clearInterval(i); }, 150); }
  setInterval(() => { try { tikk(); } catch (_) {} }, 500);
  tikk();
})();
