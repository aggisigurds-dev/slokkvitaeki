/* === COMPANY INSPECTION REPORT v2 ===
 *
 * Generates a printable A4 "úttektarskýrsla" matching the existing IKEA 2025
 * paper template exactly:
 *   • Slökkvitæki Brunahólf logo (PNG asset, no inline SVG)
 *   • Address line + intro sentence
 *   • Customer line (name, address, kt) pulled from fyrirtaeki
 *   • Month label "í maí 2026"
 *   • Fixed list of 8 equipment categories with Fjöldi / Í lagi per row
 *   • Annað: section from the blue notes box (tripState.notes)
 *   • Athugasemdir: section ("Engar athugasemdir" by default)
 *   • Footer: "Fyrir hönd Slökkvitæki ehf" + Skoðunaraðili name
 *
 * NO PRICES — this is a delivery confirmation, not an invoice.
 *
 * Public API: window.CompanyInspectionReport.open(coId)
 */
(() => {
  if (window.__companyInspectionReportInstalled) return;
  window.__companyInspectionReportInstalled = true;

  function getSB() { return (window.DB && window.DB.sb) || null; }

  /* 10.11.2026 (Agnar: „Fyrir hönd Slökkvitækis … velja Agnar, Bjarndís eða Brynjar … undirskriftin kemur sjálfkrafa þegar hún er
   * komin inn, þangað til nafnið skrifað"; „Hákon sjálfgefinn skoðunaraðili, Elías er hættur"):
   *   • Skoðunaraðili er sá sem skoðaði (sjálfgefið Hákon) — sérstök lína á skýrslunni.
   *   • Undirritun er sá sem skrifar undir f.h. félagsins (trip.undirritun). Hafi hann undirskriftarmynd (app_settings.undirskriftir[nafn],
   *     PNG með gegnsæjum bakgrunni) fer myndin á skýrsluna með nafninu undir; annars aðeins nafnið skrifað.
   * Myndir bætast við í app_settings.undirskriftir án kóðabreytingar; listinn hér að neðan ræður hverjir eru í valinu.
   * 24.11.2026: Bjarndís → Bjarndís Helenudóttir (fullt nafn á skýrslu); gamla stutta nafnið er alias fyrir myndina. */
  const UNDIRRITENDUR = ['Agnar Sigurðsson', 'Bjarndís Helenudóttir', 'Brynjar'];
  const UNDIRRITUN_ALIAS = { 'Bjarndís': 'Bjarndís Helenudóttir' };
  const SKODUNARADILI_SJALFGEFINN = 'Hákon';
  function undirskriftarMynd(nafn) {
    try {
      const m = (window.AppSettings && AppSettings.path && AppSettings.path('undirskriftir')) || {};
      const key = String(nafn || '');
      const v = m[key] || m[UNDIRRITUN_ALIAS[key] || ''] || (key === 'Bjarndís Helenudóttir' ? m['Bjarndís'] : '');
      return (typeof v === 'string' && /^data:image\/png;base64,/.test(v)) ? v : '';
    } catch (_) { return ''; }
  }
  function undirritunCanon(nafn) {
    const s = String(nafn || '').trim();
    return UNDIRRITUN_ALIAS[s] || s;
  }
  /* 03.12.2026 (Agnar, eftir prófun á lifandi síðu: „það vantar handskrifuðu undirskriftina fyrir Agnar á nýju testskýrslurnar"):
   * skýrslur þjónustukerfanna (386 slökkvikerfi · 541 úðakerfi · 544 stigleiðsla) skrifuðu aðeins nafn skoðunarmanns á línuna.
   * Þær sækja nú SÖMU mynd og úttektarskýrslan. Skoðunarmaður er þar frjáls texti, svo uppflettingin er mildari en `mynd`:
   * fullt nafn fyrst, annars fornafnið eitt — en aðeins þegar það á við EINA mynd (engin ágiskun milli tveggja nafna). */
  function undirskriftFyrir(nafn) {
    const bein = undirskriftarMynd(undirritunCanon(nafn)); if (bein) return bein;
    try {
      const m = (window.AppSettings && AppSettings.path && AppSettings.path('undirskriftir')) || {};
      const fn = String(nafn || '').trim().split(/\s+/)[0].toLowerCase(); if (!fn) return '';
      const myndir = Object.keys(m).filter(k => String(k).trim().split(/\s+/)[0].toLowerCase() === fn && typeof m[k] === 'string' && /^data:image\/png;base64,/.test(m[k])).map(k => m[k]);
      const stakar = myndir.filter((v, i) => myndir.indexOf(v) === i);
      return stakar.length === 1 ? stakar[0] : '';
    } catch (_) { return ''; }
  }
  // Teiknar myndina á undirskriftarlínu í jsPDF-skjali: neðri brún myndar situr á línunni (lineY), miðjuð í reitnum (x, w).
  // Einingar eru þær sem skjalið notar. Skilar true þegar mynd var teiknuð — kallarinn skrifar þá nafnið UNDIR línuna.
  function teiknaUndirskriftPdf(doc, nafn, x, w, lineY, hMax) {
    const img = undirskriftFyrir(nafn); if (!img || !doc) return false;
    try {
      let hl = 481 / 214;
      try { const p = doc.getImageProperties(img); if (p && p.width > 0 && p.height > 0) hl = p.width / p.height; } catch (_) {}
      let h = hMax, bw = h * hl; if (bw > w) { bw = w; h = bw / hl; }
      doc.addImage(img, 'PNG', x + (w - bw) / 2, lineY - h * 0.93, bw, h, 'undirskrift-' + String(nafn || '').length + '-' + img.length, 'FAST');   // 03.12.2026: þjöppuð — óþjöppuð bætti hún 406 kB við hverja skýrslu (mælt: 17 kB með FAST)
      return true;
    } catch (_) { return false; }
  }
  window.UttektUndirritun = { listi: UNDIRRITENDUR, skodunaradili: SKODUNARADILI_SJALFGEFINN, mynd: undirskriftarMynd, canon: undirritunCanon, fyrir: undirskriftFyrir, teiknaPdf: teiknaUndirskriftPdf };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c =>
      ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }

  function loadTripState(coId) {
    try { return JSON.parse(localStorage.getItem('slokk_trip_' + coId) || '{}'); }
    catch (_) { return {}; }
  }

  // ── Bucket a uttaeki row into one of the 8 PDF categories ───────────────
  // Returns the category key, or null if the unit doesn't fit any known
  // bucket (very rare — would be a weird type label).
  function categorize(u) {
    const t = String(u.type || '').toLowerCase();
    const sizeStr = String(u.size || '').toLowerCase();
    // Extract leading numeric part of size (e.g. "6 kg" → 6, "6-9 ltr" → 6)
    const sizeNum = parseFloat(sizeStr.replace(',', '.')) || 0;

    if (/léttv|lettv|abf|froð|frod/.test(t)) return 'lettvatn';
    if (/\bduft\b|\babc\b|\bpfc\b/.test(t)) {
      return sizeNum <= 3 ? 'duft_small' : 'duft_big';
    }
    if (/co2|co₂|co_?2|kolsyr|kolsýr/.test(t)) {
      return sizeNum <= 3 ? 'co2_small' : 'co2_big';
    }
    // „slöng" vantaði hér (aðeins „slang"), svo „Slönguskápur" — 30 tæki hjá 7
    // fyrirtækjum, m.a. 21 hjá Hótel Atlantic apartments — féll í gegn og var
    // EKKI talinn á prentuðu úttektarskýrslunni. Systur-flokkarinn í
    // 270-report-facts-sync.js:78 hafði „slöng" og taldi þau, svo skýrslan og
    // `arsskodun_report_facts` stemmdu ekki. Röðin er líka samræmd við 270
    // (reyk á undan teppi): „eldvarn" í teppi-reglunni myndi annars gleypa
    // eldvarnar-búnað sem á heima annars staðar ef nýr flokkur bætist við.
    if (/brunaslang|brunaslöng|brunaslong|slang|slöng|hose/.test(t)) return 'slang';
    if (/reykskynj|smoke/.test(t)) return 'reyk';
    if (/teppi|blanket|eldvarn/.test(t)) return 'teppi';
    return null;
  }

  // Fixed display order matching the PDF — keys map to (label, sublabel)
  const CATEGORIES = [
    { k: 'lettvatn',  label: 'Slökkvitæki léttvatn 6-9 ltr.' },
    { k: 'duft_small', label: 'Slökkvitæki duft 2 kg.' },
    { k: 'duft_big',   label: 'Slökkvitæki duft 6-12 kg.' },
    { k: 'co2_small',  label: 'Slökkvitæki Co₂ 2 kg.' },
    { k: 'co2_big',    label: 'Slökkvitæki Co₂ 5 kg.' },
    { k: 'slang',      label: 'Brunaslöngur' },
    { k: 'teppi',      label: 'Eldvarnarteppi' },
    { k: 'reyk',       label: 'Reykskynjarar' }
  ];

  // ── jsPDF vector renderer ───────────────────────────────────────────────
  // 2026-06-10: html2canvas renders BLANK in Agnar's browser no matter where
  // the source element lives (off-screen, iframe, behind-modal). So we stop
  // rasterizing the DOM entirely and draw the report as vector text with
  // jsPDF — works in every browser, tiny, and the text stays selectable.
  function loadJsPDF() {
    if (window.jspdf && window.jspdf.jsPDF) return Promise.resolve();
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
      s.onload = () => (window.jspdf && window.jspdf.jsPDF) ? res() : rej(new Error('jsPDF hlóðst ekki.'));
      s.onerror = () => rej(new Error('jsPDF hlóðst ekki.'));
      document.head.appendChild(s);
    });
  }

  // Fetch /img/logo.png → dataURL (so jsPDF.addImage can embed it). Returns
  // { dataUri, w, h } or null on any failure (report still renders, sans logo).
  function logoDataUri() {
    return new Promise(resolve => {
      try {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          try {
            const cv = document.createElement('canvas');
            cv.width = img.naturalWidth; cv.height = img.naturalHeight;
            cv.getContext('2d').drawImage(img, 0, 0);
            resolve({ dataUri: cv.toDataURL('image/png'), w: img.naturalWidth, h: img.naturalHeight });
          } catch (_) { resolve(null); }
        };
        img.onerror = () => resolve(null);
        // Use the CURRENT logo (branding.logo_url via patch 169) so the SAVED PDF
        // matches the print preview — not the old static /img/logo.png.
        img.src = (window.SlokkLogo && SlokkLogo.getUrl) ? SlokkLogo.getUrl() : '/img/logo.png?v=20260520b';
      } catch (_) { resolve(null); }
    });
  }

  // jsPDF default Helvetica encodes WinAnsi/Latin-1, which covers Icelandic
  // (þ ð æ ö á é í ó ú ý) — but NOT the subscript ₂, so map Co₂ → Co2.
  function pdfText(s) { return String(s == null ? '' : s).replace(/₂/g, '2'); }

  // 30.12.2026 (604 Skjalasnið; Agnar: „megi bara keyra í gegn að setja þetta á allt"): PDF-ið er skýrslan í nýja útlitinu, teiknuð af
  // sama teiknara og Heildarsamningurinn. Bregðist sú teikning (letur næst ekki, vafri teiknar autt) fer skýrslan út í gamla útlitinu
  // og atvikið er skráð: vistun og sending stoppa aldrei á útlitinu. Neyðarrofi: app_settings.skjalasnid.gamalt = true.
  async function buildReportPdfBlob(ctx) {
    const S = window.Skjalasnid;
    if (S && S.virkt && S.virkt()) {
      try { return await S.pdfBlob(nyttHtml(ctx)); }
      catch (e) {
        console.warn('[168] nýja útlitið teiknaðist ekki, gamla notað', e);
        try { if (window.logProblem) window.logProblem('skjalasnid_pdf_brast', 'úttektarskýrsla co ' + ((ctx.co || {}).id || '?') + ': ' + String((e && e.message) || e).slice(0, 160)); } catch (_) {}
      }
    }
    return gamlaPdfBlob(ctx);
  }
  async function gamlaPdfBlob(ctx) {
    await loadJsPDF();
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    const { co, counts, annad, athugasemdir, skodunaradili, monthPhrase } = ctx;

    const PAGE_W = 210, ML = 18, MR = 18, CW = PAGE_W - ML - MR;
    let y = 18;

    // Letterhead — logo left, address right
    const logo = await logoDataUri();
    if (logo) {
      const hMM = 22; // ~88px tall in the preview
      const wMM = logo.w && logo.h ? (logo.w / logo.h) * hMM : 66;
      try { doc.addImage(logo.dataUri, 'PNG', ML, y, wMM, hMM); } catch (_) {}
    }
    doc.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(15, 23, 42);
    doc.text('Helluhrauni 10, 220 Hafnarfjörður', PAGE_W - MR, y + 7, { align: 'right' });
    doc.text('Sími: 565 4080, kt. 600508-0400', PAGE_W - MR, y + 12, { align: 'right' });
    y += 30;

    // Intro sentence
    doc.setFontSize(10.5);
    const intro = 'Skýrsla vegna úttektar á brunaslöngum, slökkvitækjum og öðrum búnaði (ef við á) hjá fyrirtækinu';
    doc.splitTextToSize(pdfText(intro), CW).forEach(line => { doc.text(line, ML, y); y += 5.5; });
    y += 3;

    // Customer line + underline
    const ktLine = co.kennitala ? '  kt: ' + co.kennitala : '';
    const addrLine = co.heimilisfang ? ', ' + co.heimilisfang : '';
    const custLine = (co.nafn || '—') + addrLine + ktLine;
    doc.setFontSize(11);
    doc.splitTextToSize(pdfText(custLine), CW).forEach(line => { doc.text(line, ML, y); y += 5.5; });
    y += 1.5;
    doc.setDrawColor(15, 23, 42).setLineWidth(0.3).line(ML, y, PAGE_W - MR, y);
    y += 10;

    // Inspection statement (bold)
    doc.setFont('helvetica', 'bold').setFontSize(12);
    doc.text(pdfText('Tæki voru yfirfarin af Slökkvitæki ehf ' + monthPhrase), ML, y);
    doc.setFont('helvetica', 'normal');
    y += 11;

    // Equipment category rows
    doc.setFontSize(10.5);
    const labelX = ML + 4, fjoldiX = ML + 92, ilagiX = ML + 130;
    CATEGORIES.forEach(c => {
      const n = counts[c.k] || 0;
      const fjoldi = n > 0 ? String(n) : 'x';
      const ilagi  = n > 0 ? 'Já' : 'x';
      doc.text(pdfText(c.label), labelX, y);
      doc.text('Fjöldi: ' + fjoldi, fjoldiX, y);
      doc.text(pdfText('Í lagi: ' + ilagi), ilagiX, y);
      y += 3;
      doc.setDrawColor(226, 232, 240).setLineWidth(0.2).line(labelX, y, PAGE_W - MR, y);
      y += 6;
    });
    y += 6;

    // Annað
    doc.setFontSize(10.5).setFont('helvetica', 'bold');
    doc.text('Annað:', ML, y); y += 5.5;
    doc.setFont('helvetica', 'normal');
    doc.splitTextToSize(pdfText(annad || '—'), CW).forEach(line => { doc.text(line, ML, y); y += 5.2; });
    y += 8;

    // Athugasemdir
    doc.setFont('helvetica', 'bold');
    doc.text('Athugasemdir:', ML, y); y += 5.5;
    doc.setFont('helvetica', 'normal');
    doc.splitTextToSize(pdfText(athugasemdir), CW).forEach(line => { doc.text(line, ML, y); y += 5.2; });
    y += 18;

    // Sign-off: „Fyrir hönd Slökkvitæki ehf" → undirskrift (mynd) eða nafn skrifað; síðan skoðunaraðili sem sérlína.
    doc.text(pdfText('Fyrir hönd Slökkvitæki ehf'), ML, y); y += 3;
    const _nafnU = String(ctx.undirritun || '').trim();
    // Undirskriftarlína: myndin situr á línunni (neðri brún myndar = línan), nafnið undir línunni.
    const _imgH = 17, _imgW = _imgH * (481 / 214), _lineY = y + _imgH - 1;
    if (ctx.undirskrift) {
      try { doc.addImage(ctx.undirskrift, 'PNG', ML + 2, y, _imgW, _imgH); } catch (_) {}
    }
    doc.setDrawColor(15, 23, 42); doc.setLineWidth(0.3);
    doc.line(ML, _lineY, ML + 75, _lineY);
    y = _lineY + 5;
    doc.text(pdfText(_nafnU || ' '), ML, y); y += 7;
    doc.setFontSize(9.5);
    doc.text(pdfText('Skoðunaraðili: ' + (skodunaradili || SKODUNARADILI_SJALFGEFINN)), ML, y);

    return doc.output('blob');
  }

  // 2026-09-08: speglar fetchUnits í patch 129 (skráin segir það sjálf) og varð
  // að hreyfast með henni. Þetta er ÚTTEKTARSKÝRSLAN sem kúnninn fær í hendur —
  // víki hún frá reikningnum segja skjölin tvö sitt hvað. Auðkennið ræður;
  // nafnið sækir aðeins raðir sem bera ekkert auðkenni.
  async function fetchUnits(client, coId) {
    const sb = getSB();
    if (!sb) return [];
    let all = [];
    let from = 0, pageSize = 1000;
    while (true) {
      const VELJA = 'id,serial,type,size,status,fyrirtaeki_id';
      const { data, error } = await (coId != null
        ? sb.from('uttaeki').select(VELJA).eq('fyrirtaeki_id', coId)
        : sb.from('uttaeki').select(VELJA).eq('client', client))
        .range(from, from + pageSize - 1);
      // 16.12.2026: brostinn lestur má ekki verða skýrsla með of fáum tækjum (270 samræmir tækjaskrána við hana).
      if (error || !data) throw new Error('tækjaskráin náðist ekki' + (error ? ': ' + (error.message || '') : ''));
      all = all.concat(data);
      if (data.length < pageSize) break;
      from += pageSize;
    }
    // 2026-06-16: list the SAME units the company-detail table + cost calc
    // (patch 129) use — exclude only onytt/geymsla/úrelt/í-vinnslu, so 'fail'
    // / 'ok' / null count (they render as ✓ Virkt). Keeps the úttektarskýrsla
    // in lock-step with the reikningur. Mirrors patch 129's fetchUnits.
    const NONBILL = { onytt: 1, geymsla: 1, urelt: 1, i_vinnslu: 1 };
    const normSt = (window.Companies && Companies._normStatus) ? Companies._normStatus : function (s) {
      const c = String(s == null ? '' : s).toLowerCase();
      if (c === 'onytt' || c === 'ónýtt') return 'onytt';
      if (/geymsl/.test(c)) return 'geymsla';
      if (c === 'urelt' || c === 'úrelt') return 'urelt';
      if (/vinnsl/.test(c)) return 'i_vinnslu';
      return 'active';
    };
    return all.filter(u => !NONBILL[normSt(u.status)]);
  }

  // ── Open report ─────────────────────────────────────────────────────────
  async function openReport(coId, opts) {
    if (!coId) { alert('Ekkert fyrirtæki valið'); return; }
    const SB = getSB();
    if (!SB) { alert('Engin gagnabankatenging'); return; }

    const c = await SB.from('fyrirtaeki')
      .select('id,nafn,kennitala,heimilisfang,simi,netfang')
      .eq('id', coId).maybeSingle();
    if (c.error || !c.data) { alert('Fyrirtæki fannst ekki'); return; }
    const co = c.data;

    let units;
    try {
      units = await fetchUnits(co.nafn, co.id);
      if (co.id != null) {
        const munadarlaus = (await fetchUnits(co.nafn, null)).filter(u => u.fyrirtaeki_id == null);
        const seen = new Set(units.map(u => u.id));
        munadarlaus.forEach(u => { if (!seen.has(u.id)) units.push(u); });
      }
    } catch (e) {
      try { if (window.logProblem) window.logProblem('uttektarskyrsla_taeki_brast', 'co ' + co.id + ': ' + String((e && e.message) || e).slice(0, 120)); } catch (_) {}
      alert('Tækjaskráin náðist ekki, svo úttektarskýrslan var EKKI búin til. Reyndu aftur.');
      return;
    }
    const counts = {};
    CATEGORIES.forEach(c => counts[c.k] = 0);
    units.forEach(u => {
      const k = categorize(u);
      if (k && counts[k] != null) counts[k]++;
    });

    const trip = loadTripState(coId);
    let annad = (trip.notes || '').trim();
    let athugasemdir = (trip.athugasemdir_skyrsla || '').trim() || 'Engar athugasemdir';
    let skodunaradili = (trip.skodunaradili || '').trim() || SKODUNARADILI_SJALFGEFINN;
    let undirritun = (trip.undirritun || '').trim();
    // Er handskrifaður texti skoðunarmannsins á ÞESSARI vél? („Annað", athugasemdir, undirritun búa aðeins í localStorage.)
    const _textiHer = !!(String(trip.notes || '').trim() || String(trip.athugasemdir_skyrsla || '').trim() || String(trip.undirritun || '').trim());

    const now = new Date();
    // 2026-06-02: Agnar asked for the inspection date in dd.mm.yyyy instead of
    // the "í maí 2026" month phrase.
    // 2026-06-09: the date is now driven by the custom "Dagsetning" field on
    // the company page (falls back to today). The optional "Skoðun framkvæmd"
    // month field adds a "Framkvæmd í Maí 2026" line under the statement.
    // 2026-06-10: month only on the report (no exact date), e.g. "í Maí 2026".
    const MONTHS_IS = ['Janúar','Febrúar','Mars','Apríl','Maí','Júní','Júlí','Ágúst','September','Október','Nóvember','Desember'];
    if (window.SlokkVisitDate && SlokkVisitDate.tilbuid) await SlokkVisitDate.tilbuid(coId);   // mánuður síðustu skýrslu (129)
    const vd = (window.SlokkVisitDate && window.SlokkVisitDate.get)
      ? window.SlokkVisitDate.get(coId) : null;
    // 28.10.2026 (viðbótarúttekt, 488): endurgerð eftir viðbót ERFIR skoðunarmánuðinn úr upprunalegu skýrslunni (facts).
    const _vb0 = (window.CIR_VIDBOT && String(window.CIR_VIDBOT.coId) === String(coId) && Date.now() < window.CIR_VIDBOT.until &&
      +window.CIR_VIDBOT.month >= 1 && +window.CIR_VIDBOT.month <= 12) ? window.CIR_VIDBOT : null;
    // 16.12.2026 (leiðrétting á reikningi, 369 → 516): skoðunarár og -mánuður gamla reikningsins, ekki dagsins í dag.
    const _nyAr = (window.CIR_NY && String(window.CIR_NY.coId) === String(coId) && Date.now() < window.CIR_NY.until) ? window.CIR_NY : null;
    // 17.12.2026 (Pallett: „í mai 2026“): mánuðurinn sem notandinn skrifaði fer í gegnum SlokkVisitDate.manadarheiti svo hann prentist
    // rétt skrifaður („Maí“, „Júní“ …); skilst hann ekki stendur textinn óbreyttur.
    const _canonMan = (h) => { try { const n = (window.SlokkVisitDate && SlokkVisitDate.manadarheiti) ? SlokkVisitDate.manadarheiti(h) : ''; return n ? n.charAt(0).toUpperCase() + n.slice(1) : h; } catch (_) { return h; } };
    // 21.12.2026 (Stakkholt): enginn mánuður valinn en skoðunardagur sleginn inn („22/07/2026“) → mánuður og ár dagsins (sama og „vegna“-línan, 165).
    const _dagsMan = (vd && !vd.manudur && vd.dags && window.SlokkVisitDate && SlokkVisitDate.manudurUrDags) ? SlokkVisitDate.manudurUrDags(vd.dags) : null;
    const manudur = _vb0 ? MONTHS_IS[_vb0.month - 1] : ((_nyAr && MONTHS_IS[_nyAr.month - 1]) || ((vd && vd.manudur) ? _canonMan(vd.manudur) : (_dagsMan ? _canonMan(_dagsMan.manudur) : MONTHS_IS[now.getMonth()])));
    const arYear  = _vb0 ? _vb0.year : ((_nyAr && _nyAr.year) || (_dagsMan ? _dagsMan.ar : ((vd && vd.year) ? vd.year : now.getFullYear())));
    const monthPhrase = 'í ' + manudur + ' ' + arYear;
    // 28.12.2026: skýrslan opnast víðar en af takkanum í 129 (178, 190, 516). Sagt er frá þegar mánuðurinn er sjálfgefinn frá fyrra ári.
    if (!_vb0 && !_nyAr && vd && vd.sjalf && window.Toast && Toast.show) Toast.show('Skýrslan er fyrir ' + manudur.toLowerCase() + ' ' + arYear + '. Var skoðunin gerð á þessu ári? Veldu þá framkvæmdarmánuðinn.');
    // 17.11.2026 (óháð rýni, galli 2 — regla eigandans: handskrifaður úttektartexti er ALDREI yfirskrifaður):
    // „Annað", athugasemdir og undirritun búa í localStorage á vél skoðunarmannsins. Sé ný skýrsla gerð á ANNARRI vél (t.d.
    // endurgerð eftir nýja kt, úr sendiglugganum) fengi hún „—", „Engar athugasemdir" og enga undirritun og leysti þá
    // handskrifuðu af hólmi. Nú: textinn er geymdur MEÐ hverri nýrri skýrslu (viðhengið, `texti`) og tekinn þaðan þegar
    // hann er ekki á vélinni. Eldri skýrslur (fyrir þessa breytingu) bera hann ekki → „óvíst": ný skýrsla vistast þá ALDREI
    // sjálfkrafa, glugginn segir hvað tapast, og gamla skýrslan fylgir kröfunni áfram þar til notandinn velur.
    let textiUppruni = _textiHer ? 'vel' : 'enginn', textiFyrri = null;
    if (!_textiHer) {
      const _fyrri = ((window.CompanyAttachments && CompanyAttachments.list ? CompanyAttachments.list(coId) : []) || [])
        .filter(a => a && a.kind === 'skyrsla' && !a.leyst_af && String(a.year) === String(arYear) && !/brunakerfi|brunavi[ðd]v[öo]run|sl[öo]kkvikerfi/i.test(String(a.name || '')))
        .sort((a, b) => String((b && b.uploaded_at) || '').localeCompare(String((a && a.uploaded_at) || '')))[0] || null;
      if (_fyrri && _fyrri.texti && typeof _fyrri.texti === 'object') {
        const t = _fyrri.texti;
        annad = String(t.annad || '').trim();
        athugasemdir = String(t.athugasemdir || '').trim() || 'Engar athugasemdir';
        if (String(t.skodunaradili || '').trim()) skodunaradili = String(t.skodunaradili).trim();
        undirritun = String(t.undirritun || '').trim();
        textiUppruni = 'fyrri'; textiFyrri = _fyrri.name || null;
      } else if (_fyrri) {
        textiUppruni = 'ovist'; textiFyrri = _fyrri.name || null;
      }
    }
    // 19.11.2026 (Agnar: „má ekki senda skýrslurnar út án þess að sé merkt við,
    // þá eru skýrslurnar ógildar"): öryggisnet fyrir þessa skýrslu óháð 165 —
    // hafi hvorug leiðin hér að ofan (þessi vél eða fyrra viðhengi) skilað nafni,
    // sjálfgefið á fyrsta nafn listans (Agnar Sigurðsson) svo skýrsla fari aldrei
    // út undirritunarlaus.
    if (!undirritun) undirritun = UNDIRRITENDUR[0] || 'Agnar Sigurðsson';
    undirritun = undirritunCanon(undirritun);
    const undirskrift = undirritun ? undirskriftarMynd(undirritun) : '';
    // 29.10.2026: viðbótarskýrsla (488) bætir einni setningu um nýju tækin aftan við „Annað" — texti sem fyrir er stendur óbreyttur.
    const annadMed = (_vb0 && _vb0.annad && annad.indexOf(_vb0.annad) < 0) ? (annad ? annad + ' ' : '') + _vb0.annad : annad;
    // 2026-07-16: mánaðar-index (1-12) fyrir ReportFactsSync (patch 270).
    const _mi = MONTHS_IS.findIndex(m => m.toLowerCase() === String(manudur).toLowerCase());
    const monthIdx = _mi >= 0 ? _mi + 1 : now.getMonth() + 1;

    const ctx = { co, counts, annad: annadMed, athugasemdir, skodunaradili, undirritun, undirskrift, monthPhrase, ar: arYear, monthIdx,
      textiUppruni, textiFyrri, texti: { annad: annadMed, athugasemdir, skodunaradili, undirritun } };
    const html = buildReportHtml(ctx);
    showModal(html, co, opts, ctx);
  }

  function buildReportHtml(ctx) {
    const S = window.Skjalasnid;
    return (S && S.virkt && S.virkt()) ? nyttHtml(ctx) : gamlaHtml(ctx);
  }

  // ── Nýja útlitið (604 Skjalasnið, 30.12.2026) ───────────────────────────
  // Sama efni og áður, í útliti Heildarsamningsins. Lestextinn (S.les og data-les) er GAMLA orðalagið, línu fyrir línu og í sömu röð:
  // aðeins hann fer í textalag PDF-skjalsins. Lokaathugun reiknings (tools/reikningur-lokaathugun.cjs), Drive-lesarinn
  // (tools/lesa-skyrslur-drive.cjs), búnaðarlesari Brunahólfs (_bunadur.js) og 226 lesa tækjafjölda, mánuð, kennitölu, „Annað",
  // „Fyrir hönd" og „Skoðunaraðili" úr þeim texta. Breytist lína hér lesa þeir 0 tæki: test/skjalasnid.test.cjs ver það.
  function nyttHtml(ctx) {
    const S = window.Skjalasnid, { co, counts, annad, athugasemdir, skodunaradili, monthPhrase } = ctx;
    const man = String(monthPhrase || '').replace(/^í\s+/, ''), sk = skodunaradili || SKODUNARADILI_SJALFGEFINN, fh = String(ctx.undirritun || '').trim();
    const kunni = (co.nafn || '—') + (co.heimilisfang ? ', ' + co.heimilisfang : '') + (co.kennitala ? '  kt: ' + co.kennitala : '');
    S.nytt();
    const radir = CATEGORIES.map(c => {
      const n = counts[c.k] || 0, les = S.les(pdfText(c.label) + ' Fjöldi: ' + (n > 0 ? n : 'x') + ' Í lagi: ' + (n > 0 ? 'Já' : 'x'));
      return n > 0 ? [{ h: les + '<b>' + S.esc(c.label) + '</b>' }, String(n), S.ilagi()] : { kl: 'da', c: [{ h: les + S.esc(c.label) }, S.strik, S.strik] };
    });
    const efni =
      S.adilar({ eb: 'Þjónustuaðili', nafn: 'Slökkvitæki ehf.', linur: S.VID_OKKUR,
        les: ['Helluhrauni 10, 220 Hafnarfjörður', 'Sími: 565 4080, kt. 600508-0400', 'Skýrsla vegna úttektar á brunaslöngum, slökkvitækjum og öðrum búnaði (ef við á) hjá fyrirtækinu', pdfText(kunni)] },
        { eb: 'Viðskiptavinur', nafn: co.nafn || '—', linur: [co.kennitala ? 'kt. ' + co.kennitala : '', co.heimilisfang] }) +
      S.kort('Yfirfarinn búnaður', '<p class="inn">' + S.les(pdfText('Tæki voru yfirfarin af Slökkvitæki ehf ' + monthPhrase)) +
        'Skýrsla vegna úttektar á brunaslöngum, slökkvitækjum og öðrum búnaði (ef við á). Tæki voru yfirfarin af Slökkvitæki ehf ' + S.esc(monthPhrase) + '.</p>' +
        S.tafla(['Búnaður', ['Fjöldi', 'c'], 'Í lagi'], radir, { breiddir: ['', '120px', '150px'] })) +
      S.kort('Annað', S.les('Annað:') + '<div class="tx" data-les="1">' + S.esc(annad || '—') + '</div>') +
      S.kort('Athugasemdir', S.les('Athugasemdir:') + (String(athugasemdir || '').trim() ? '<div class="tx" data-les="1">' + S.esc(athugasemdir) + '</div>' : '<div class="tx">—</div>')) +
      S.undirskrift([{ texti: 'Fyrir hönd Slökkvitæki ehf', nafn: fh, mynd: ctx.undirskrift, les: ['Fyrir hönd Slökkvitæki ehf'], nafnLes: true },
        { texti: 'Skoðunaraðili', nafn: sk, les: ['Skoðunaraðili: ' + sk] }]);
    return S.skjal({ titill: 'Úttektarskýrsla — ' + (co.nafn || ''), sidur: [S.sida({ heiti: 'Úttektarskýrsla · ' + (co.nafn || ''), pilla: man, eb: 'Úttektarskýrsla',
      titill: 'Úttekt á slökkvitækjum og brunaslöngum', efni: efni, lesTexti: true })] });
  }

  function gamlaHtml(ctx) {
    const { co, counts, annad, athugasemdir, skodunaradili, monthPhrase } = ctx;

    const ktLine = co.kennitala ? ' kt: ' + esc(co.kennitala) : '';
    const addrLine = co.heimilisfang ? ', ' + esc(co.heimilisfang) : '';
    const custLine = esc(co.nafn || '—') + addrLine + ktLine;

    // 8 category rows, all always shown. Empty count → "x".
    // 2026-05-21: pulled the three columns ~30% closer. Each cell trimmed
    // to 3px horizontal padding on the inner sides so Fjöldi/Í lagi hug
    // the label tightly. Text size + vertical padding unchanged.
    const rowsHtml = CATEGORIES.map(c => {
      const n = counts[c.k] || 0;
      const fjoldi = n > 0 ? String(n) : 'x';
      const ilagi  = n > 0 ? 'Já'      : 'x';
      return `<tr>
        <td style="padding:7px 4px 7px 8px;font-size:13px;color:#0f172a;border-bottom:1px solid #e2e8f0;white-space:nowrap">${esc(c.label)}</td>
        <td style="padding:7px 4px;font-size:13px;color:#0f172a;border-bottom:1px solid #e2e8f0;white-space:nowrap;width:1%"><strong>Fjöldi:</strong> ${esc(fjoldi)}</td>
        <td style="padding:7px 8px 7px 4px;font-size:13px;color:#0f172a;border-bottom:1px solid #e2e8f0;white-space:nowrap;width:1%"><strong>Í lagi:</strong> ${esc(ilagi)}</td>
      </tr>`;
    }).join('');

    return `<!DOCTYPE html><html lang="is"><head><meta charset="utf-8">
      <title>Úttektarskýrsla — ${esc(co.nafn || '')}</title>
      <style>
        @page { size: A4; margin: 16mm 18mm; }
        html, body { margin:0; padding:0; font-family: Arial, Helvetica, sans-serif; color:#0f172a; background:#fff; line-height:1.45; }
        table { width:100%; border-collapse: collapse; }
        @media print { .no-print { display:none !important; } }
      </style></head><body>

        <!-- Letterhead: logo on the left, address on the right -->
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:24px">
          ${(window.SlokkLogo && SlokkLogo.imgHtml) ? SlokkLogo.imgHtml({heightPx:88, alt:'Slökkvitæki Brunahólf', objectPosition:'left'}) : '<img src="/img/logo.png?v=20260520b" alt="Slökkvitæki Brunahólf" style="height:88px;width:264px;object-fit:contain;object-position:left">'}
          <div style="text-align:right;font-size:12px;color:#0f172a;line-height:1.5">
            Helluhrauni 10, 220 Hafnarfjörður<br>
            Sími: 565 4080, kt. 600508-0400
          </div>
        </div>

        <!-- Intro sentence + customer line -->
        <div style="font-size:13px;color:#0f172a;line-height:1.55;margin-bottom:18px">
          Skýrsla vegna úttektar á brunaslöngum, slökkvitækjum og öðrum búnaði (ef við á) hjá fyrirtækinu
        </div>
        <div style="font-size:13px;color:#0f172a;border-bottom:1px solid #0f172a;padding-bottom:6px;margin-bottom:16px">
          ${custLine}
        </div>

        <!-- Inspection statement — month only -->
        <div style="font-size:15px;font-weight:700;color:#0f172a;margin-bottom:14px">
          Tæki voru yfirfarin af Slökkvitæki ehf ${esc(monthPhrase)}
        </div>

        <!-- Fixed equipment category table — centered as a readable mid-
             page block. Width:auto + label column flex-grow gives uniform
             rows where every "Fjöldi:" and "Í lagi:" line up vertically. -->
        <table style="margin:0 auto 22px;border-collapse:collapse">
          <tbody>${rowsHtml}</tbody>
        </table>

        <!-- Annað -->
        <div style="font-size:13px;color:#0f172a;margin-bottom:18px">
          <strong>Annað:</strong>
          <div style="margin-top:4px;white-space:pre-wrap;line-height:1.6">${annad ? esc(annad) : '—'}</div>
        </div>

        <!-- Athugasemdir -->
        <div style="font-size:13px;color:#0f172a;margin-bottom:60px">
          <strong>Athugasemdir:</strong>
          <div style="margin-top:4px;white-space:pre-wrap;line-height:1.6">${esc(athugasemdir)}</div>
        </div>

        <!-- Sign-off -->
        <div style="font-size:13px;color:#0f172a;line-height:1.7">
          Fyrir hönd <strong>Slökkvitæki ehf</strong>
        </div>
        <div style="margin-top:6px;width:300px;max-width:100%;border-bottom:1px solid #0f172a;height:72px;display:flex;align-items:flex-end;padding-left:8px;box-sizing:border-box">
          ${ctx.undirskrift ? `<img src="${ctx.undirskrift}" alt="Undirskrift" style="display:block;height:68px;width:auto;margin-bottom:-12px">` : ''}
        </div>
        <div style="margin-top:4px;font-size:13px;color:#0f172a">${ctx.undirritun ? esc(ctx.undirritun) : '&nbsp;'}</div>
        <div style="margin-top:10px;font-size:12px;color:#334155">
          Skoðunaraðili: ${esc(skodunaradili || SKODUNARADILI_SJALFGEFINN)}
        </div>

      </body></html>`;
  }

  function showModal(html, co, opts, ctx) {
    const existing = document.getElementById('_cir-modal');
    if (existing) existing.remove();
    const dlg = document.createElement('div');
    dlg.id = '_cir-modal';
    dlg.style.cssText = 'position:fixed;inset:0;z-index:100050;background:rgba(15,23,42,0.7);display:flex;align-items:center;justify-content:center;padding:18px';
    dlg.innerHTML =
      '<div style="background:#fff;border-radius:14px;box-shadow:0 24px 64px rgba(0,0,0,0.4);width:min(900px,calc(100vw - 32px));height:calc(100vh - 60px);display:flex;flex-direction:column;overflow:hidden">' +
        '<div style="padding:11px 16px;border-bottom:1px solid #e2e8f0;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;background:#f8fafc">' +
          '<div style="font-size:13px;font-weight:700;color:#0f172a">📄 Úttektarskýrsla</div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end">' +   /* 03.12.2026: í 390 px stóðu „Prenta“ (x 367–433) og „Loka“ (x 441–495) utan skjás */
            '<button id="_cir-save" type="button" style="padding:7px 14px;background:#16a34a;color:#fff;border:none;border-radius:7px;cursor:pointer;font:inherit;font-size:12px;font-weight:700">💾 Vista sem ' + new Date().getFullYear() + ' skýrslu</button>' +
            '<button id="_cir-download" type="button" style="padding:7px 14px;background:#fff;border:1px solid #cbd5e1;border-radius:7px;cursor:pointer;font:inherit;font-size:12px;font-weight:600;color:#334155">⬇ Sækja PDF</button>' +
            '<button id="_cir-email" type="button" style="padding:7px 14px;background:#fff;border:1px solid #cbd5e1;border-radius:7px;cursor:pointer;font:inherit;font-size:12px;font-weight:600;color:#334155">📧 Senda í tölvupósti</button>' +
            '<button id="_cir-print" type="button" style="padding:7px 14px;background:#0d6efd;color:#fff;border:none;border-radius:7px;cursor:pointer;font:inherit;font-size:12px;font-weight:700">🖨 Prenta</button>' +
            '<button id="_cir-close" type="button" style="padding:7px 14px;background:#fff;border:1px solid #cbd5e1;border-radius:7px;cursor:pointer;font:inherit;font-size:12px;color:#475569">✕ Loka</button>' +
          '</div>' +
        '</div>' +
        // 2026-05-20: use srcdoc as a fallback for sandboxed browsers, but
        // the image needs to load from /img/ so we set src directly to a
        // blob URL so the same-origin policy lets it load.
        '<iframe id="_cir-frame" style="flex:1;border:none;background:#fff"></iframe>' +
      '</div>';
    document.body.appendChild(dlg);
    const frame = dlg.querySelector('#_cir-frame');
    // Write into the iframe document so relative URLs (/img/...) resolve
    // against the parent origin instead of about:srcdoc.
    frame.addEventListener('load', () => {});
    frame.src = 'about:blank';
    setTimeout(() => {
      const doc = frame.contentDocument || frame.contentWindow.document;
      doc.open();
      doc.write(html);
      doc.close();
    }, 30);

    function close() { dlg.remove(); }
    dlg.querySelector('#_cir-close').addEventListener('click', close);
    dlg.addEventListener('click', e => { if (e.target === dlg) close(); });
    document.addEventListener('keydown', function escHandler(e) {
      if (e.key === 'Escape') { close(); document.removeEventListener('keydown', escHandler); }
    });
    dlg.querySelector('#_cir-print').addEventListener('click', () => {
      try { frame.contentWindow.focus(); frame.contentWindow.print(); }
      catch (e) { alert('Get ekki prentað: ' + (e.message || e)); }
    });
    // 2026-06-10: save the report as the year's úttektarskýrsla — renders the
    // PDF (reusing patch 176) and uploads it as a year-tagged company
    // attachment, which lights up the 📄 box in that year's column (patch 187).
    // 2026-06-23: vista úttektarskýrsluna sem ársmerkt PDF í skjalakassann —
    // SJÁLFKRAFA þegar skýrslan er búin til (eins og Agnar bað um) OG gegnum
    // „💾 Vista" takkann. Skráarheiti: "<Fyrirtæki> - <kt> - <ár> - úttektarskýrsla.pdf".
    // Vistast í Supabase 'samningar' bucket (þessi vefur hefur ekki Drive-aðgang).
    const _cirSaveBtn = dlg.querySelector('#_cir-save');
    // 2026-07-16 (patch 270): tækjatölur skýrslunnar flæða BEINT inn í kerfið
    // (arsskodun_report_facts + uttaeki-samræming + arsskodun-blob) — áður las
    // facts-pípan bara Drive-PDF svo prófílar/listar héldu gömlum tölum.
    // Best-effort: má aldrei stöðva vistun (ALLTAF LEYFA VISTUN).
    // 17.11.2026 (galli 2): borði efst í glugganum þegar handskrifaði textinn vantar (sjálfvirk vistun gerð óvirk).
    function _cirTextiBordi() {
      try {
        if (dlg.querySelector('#_cir-texti-vidvorun')) return;
        const d = document.createElement('div');
        d.id = '_cir-texti-vidvorun';
        d.style.cssText = 'margin:0 0 10px;padding:10px 12px;background:#fffbeb;border:1px solid #fde68a;border-radius:9px;font:13px/1.45 system-ui,sans-serif;color:#78350f';
        d.innerHTML = '<b>⚠ Skýrslan var EKKI vistuð sjálfkrafa.</b> Handskrifaður texti skoðunarmannsins („Annað", athugasemdir, undirritun) ' +
          'úr skýrslunni „' + esc(ctx.textiFyrri || 'fyrri skýrslan') + '" er ekki á þessari vél og ekki geymdur á þjóni — ný skýrsla yrði án hans. ' +
          'Gamla skýrslan fylgir kröfunni áfram. Skrifaðu textann aftur (Kostnaðartaflan → úttektartexti / athugasemdir / undirritun) og opnaðu skýrsluna aftur, ' +
          'eða ýttu á Vista til að vista hana samt án textans.';
        const inn = dlg.firstElementChild || dlg;
        inn.insertBefore(d, inn.firstChild);
      } catch (_) {}
    }
    function _rfSync() {
      try {
        if (window.ReportFactsSync && ReportFactsSync.sync) {
          ReportFactsSync.sync(co.id, ctx.counts, { year: +ctx.ar, month: ctx.monthIdx })
            .catch(function () {});
        }
      } catch (_) {}
    }
    async function _cirSaveReport(auto) {
      const ar = String((ctx && ctx.ar) || new Date().getFullYear());
      // 21.09.2026 (úttekt): sjálfvirka leiðin þagði líka hér — nú segir hún frá.
      if (!window.CompanyAttachments || !CompanyAttachments.upload) {
        if (window.CIR_VIDBOT && window.logProblem) window.logProblem('vidbot_skyrsla_vistun_brast', 'co ' + co.id + ': skjalaeining ekki tiltæk');
        if (!auto) alert('Skjalaeining ekki tiltæk.');
        else if (window.Toast && Toast.show) Toast.show('⚠ Skýrslan vistaðist ekki sjálfkrafa — ýttu á Vista');
        return;
      }
      // Sjálfvirk vistun: sleppa ef úttektarskýrsla þessa árs er þegar til (svo
      // endurteknar forskoðanir tvírita ekki). Handvirki takkinn vistar samt.
      // 28.10.2026 (viðbótarúttekt, 488): eftir viðbótarreikning á þessi skýrsla að TAKA VIÐ af þeirri sem fyrir er —
      // sjálfvirka vistunin sleppir því ekki þótt skýrsla ársins sé til, og eldri skýrsla ársins er fjarlægð eftir vistun
      // (eldri ÚTTEKTARSKÝRSLA ársins, búin til af appinu, er fjarlægð svo ekki sitji tvær hlið við hlið; handinnhlaðin skjöl eru látin í friði).
      const _vb = !!(window.CIR_VIDBOT && String(window.CIR_VIDBOT.coId) === String(co.id) && Date.now() < window.CIR_VIDBOT.until);
      // 17.11.2026 (516 SkyrslaSolu.endurnyja): sala var leiðrétt/endurgerð/færð á aðra kt/fékk fleiri tæki — NÝ skýrsla er
      // beðin um, svo sjálfvirka vistunin sleppir ekki þótt skýrsla ársins sé til (eins og viðbótin). Eldri er merkt leyst af hólmi.
      const _ny = !!(window.CIR_NY && String(window.CIR_NY.coId) === String(co.id) && Date.now() < window.CIR_NY.until);
      if (auto && !_vb && !_ny) {
        try {
          const have = (CompanyAttachments.list ? CompanyAttachments.list(co.id) : []) || [];
          // 17.11.2026 (tveir raunreikningar 16.–17.11): reikningur endurgerður á NÝJA kt, en
          // „Búa til úttektarskýrslu" sagði strax „✓ Vistuð sem 2026" og GERÐI VISTUNARHNAPPINN ÓVIRKAN — gamla skýrslan
          // (gamalt nafn, gömul kt) taldist skýrsla ársins, svo ný og rétt skýrsla varð ALDREI til. Nú telst aðeins skýrsla
          // á SÖMU kennitölu og staðurinn ber (eða þar sem kt sést ekki) vera „þegar til". Og handvirki takkinn er ekki
          // gerður óvirkur — athugasemdin hér að ofan lofaði því („Handvirki takkinn vistar samt"), kóðinn gerði það ekki.
          const _ktCo = String(co.kennitala || '').replace(/[^0-9]/g, '');
          const _ktN = a => { const m = /(\d{6})-(\d{4})/.exec(String((a && a.name) || '')); return m ? m[1] + m[2] : ''; };
          const _samaKt = a => _ktCo.length !== 10 || !_ktN(a) || _ktN(a) === _ktCo;
          // 16.12.2026: skýrsla annars kerfis eða leyst af hólmi er ekki skýrsla ársins (sama sía og 165 skyrslaArsinsTil).
          const _annad = a => a.leyst_af || /brunakerfi|brunavi[ðd]v[öo]run|sl[öo]kkvikerfi/i.test(String(a.name || ''));
          // 30.12.2026 (Kirkjulundur 12-14): dauður Drive-tengill á skýrslu ANNARS félags taldist skýrsla ársins og ný varð aldrei til.
          // Aðeins skrá í okkar geymslu (path) telst „þegar til".
          if (have.some(a => a && a.path && a.kind === 'skyrsla' && !_annad(a) && String(a.year) === ar && _samaKt(a))) {
            if (_cirSaveBtn) { _cirSaveBtn.textContent = '✓ Vistuð sem ' + ar; _cirSaveBtn.title = 'Skýrsla ársins er til — smelltu til að vista NÝJA (t.d. eftir breytingu)'; }
            _rfSync(); // skýrslan er þegar til — tölurnar samstillast samt (idempotent)
            return;
          }
        } catch (_) {}
      }
      // 17.11.2026 (óháð rýni, galli 2): handskrifaði textinn úr fyrri skýrslu er hvorki á þessari vél né geymdur á þjóni.
      if (ctx && ctx.textiUppruni === 'ovist') {
        if (auto) { _cirTextiBordi(); return; }   // ALDREI sjálfvirkt — gamla skýrslan fylgir áfram
        const msg = 'Handskrifaður texti skoðunarmannsins („Annað", athugasemdir, undirritun) úr skýrslunni „' + (ctx.textiFyrri || 'fyrri skýrslan') +
          '" er EKKI á þessari vél og ekki geymdur á þjóni.\n\nNý skýrsla verður án hans og leysir þá gömlu af hólmi (hún er ekki eytt, en fylgir ekki kröfu framar).\n\nVista samt?';
        const ja = (window.Confirm && Confirm.show) ? await Confirm.show(msg, { okText: 'Vista samt', cancelText: 'Hætta við' }) : confirm(msg);
        if (!ja) return;
      }
      // 17.12.2026 (Agnar: „viðvörun í gerð skýrslu … ef þessir reitir eru tómir“): vistun er ALDREI læst, en tómur úttektartexti,
      // skoðunaraðili eða „Fyrir hönd“ er sagt strax (líka þegar skýrslan er gerð sjálfvirkt úr 516).
      try {
        const _vantar = [];
        if (ctx && !String(ctx.annad || '').trim()) _vantar.push('úttektartexta („Annað“)');
        if (ctx && !String(ctx.skodunaradili || '').trim()) _vantar.push('skoðunaraðila');
        if (ctx && !String(ctx.undirritun || '').trim()) _vantar.push('„Fyrir hönd“');
        if (_vantar.length) {
          if (window.Toast && Toast.show) Toast.show('⚠ Skýrslan er án ' + _vantar.join(', ') + ' — skrifaðu það og gerðu skýrsluna aftur.');
          if (window.logProblem) window.logProblem('uttektarskyrsla_reitir_tomir', 'co ' + (co && co.id) + ': ' + _vantar.join(', '));
        }
      } catch (_) {}
      const orig = _cirSaveBtn ? _cirSaveBtn.textContent : '';
      if (_cirSaveBtn) { _cirSaveBtn.disabled = true; _cirSaveBtn.textContent = '⏳ Vista…'; }
      try {
        // jsPDF vektor-texti (engin DOM-rösterun — html2canvas birti autt í þessum vafra).
        const blob = await buildReportPdfBlob(ctx);
        const n = String(co.nafn || 'fyrirtæki').replace(/\s+/g, ' ').trim();
        const ktD = String(co.kennitala || '').replace(/[^0-9]/g, '');
        const ktDash = ktD.length === 10 ? ktD.slice(0, 6) + '-' + ktD.slice(6) : (co.kennitala || '');
        // 20.09.2026 — HEIMSÓKNARMÁNUÐUR, EKKI PRENTMÁNUÐUR. Hér stóð
        // `new Date().getMonth()`, svo skjal sem sagði „í Júní 2026" í meginmáli
        // fékk skráarnafnið „… - 2026 - september - úttektarskýrsla.pdf". Nafnið er
        // það eina sem sést í Drive og skjalalistum, svo skýrslan fannst undir röngum
        // mánuði. `ctx.monthIdx` er sami mánuður og prentast (1-12).
        const _MAN_IS = ['janúar','febrúar','mars','apríl','maí','júní','júlí','ágúst','september','október','nóvember','desember'];
        const _mIS = _MAN_IS[((ctx && ctx.monthIdx ? ctx.monthIdx : new Date().getMonth() + 1) - 1 + 12) % 12];
        // Innra skráarheiti (Drive/lesari — EKKI á sendum reikningi):
        // Fyrirtæki - Heimilisfang - Kennitala - Ár - Mánuður - #<fyrirtaeki_id>.
        // #id = STAÐA-id svo lesarinn/nafnabreytirinn tengi BEINT á réttan stað.
        const _addr = String(co.heimilisfang || '').replace(/\s+/g, ' ').trim();
        const _sub = co.id != null ? '#' + co.id : '';
        const fname = [n, _addr, ktDash, ar, _mIS, 'úttektarskýrsla', _sub].filter(Boolean).join(' - ') + '.pdf';
        const file = new File([blob], fname, { type: 'application/pdf' });
        // 17.11.2026: textinn fylgir viðhenginu svo næsta skýrsla (hvaða vél sem er) geti tekið hann upp — sjá textiUppruni.
        const meta = await CompanyAttachments.upload(co.id, file, { year: ar, kind: 'skyrsla', texti: (ctx && ctx.texti) || null });
        if (meta) {
          _rfSync(); // patch 270: tölur skýrslunnar inn í facts/uttaeki/blob
          // ── 2026-07-29 (Agnar: „reyna láta skýrsluna haldast betur … og hún á
          //    að vera sýnileg í kröfuyfirliti líka") ─────────────────────────
          // Slökkvitækjaskýrslan fór AÐEINS í company_attachments. Brunakerfið
          // (patch 273) skrifar hins vegar líka customer_documents-röð — og það
          // er sú tafla sem árdálkarnir (187), Kröfu yfirlit (166) og
          // Rekstrarfélög (175) lesa. Þess vegna „vantaði" skýrsluna alls staðar
          // þótt hún væri til (staðfest á E Fasteignafélag v/Norðurhella 17:
          // brunakerfi-röð fyrir 2026 en ENGIN uttektarskyrsla-röð).
          //
          // Drive-leiðin hér að neðan (/api/uttekt-upload) átti að búa röðina
          // til, en hún er best-effort og bregst þegjandi ef endapunkturinn
          // svarar ekki. Nú skrifum við röðina BEINT, idempotent: uppfærum
          // fyrirliggjandi röð sama árs í stað þess að afrita.
          // 17.09.2026: .select()/.update()/.insert() kasta ekki — villan kom í
          // .error og var aldrei lesin. Bregðist þetta skrif er skýrslan til í
          // company_attachments en VANTAR í customer_documents, og þá segja
          // árdálkarnir (187), Kröfu yfirlit (166) og Rekstrarfélög (175) að
          // skýrsluna vanti — nákvæmlega villan sem þessi kafli átti að loka.
          let _docRowOk = true;
          try {
            const sb = window.DB && DB.sb;
            if (sb && co.id != null && ar) {
              const rec = {
                doc_type: 'uttektarskyrsla', fyrirtaeki_id: co.id, year: +ar,
                // 01.11.2026 (Factcheck „engir dauðir hlekkir“): upphleðslan skilar aðeins meta.path (ekki meta.storage_path), svo
                // ALLAR app-gerðar skýrsluraðir fengu null og urðu dauður hlekkur þegar Drive-brúin brást (Suðurbraut 26, skjal 10295).
                // Sama snið og reikningsraðirnar (233): 'samningar/' + slóðin. Áður aðeins viðbótarskýrslan (28.10).
                storage_path: meta.storage_path || (meta.path ? 'samningar/' + meta.path : null),
                doc_date: new Date().toISOString().slice(0, 10),
                customer_name: n || null, source: 'app', found_by: 'uttektarskyrsla-app',
                notes: fname
              };
              // 22.11.2026 (Agnar: skoðun telst í MÁNUÐI skoðunarinnar): stöðlum skoðunarmánuðinn ('YYYY-MM') við vistun svo Tekjur í beinni
              // (_unnid-sl.cjs) þurfi ekki að þátta skráarnafnið. Sama raunhæfa bil og þar: aldrei eftir deginum í dag, sjaldan eldri en ár;
              // óraunhæft → ekkert sett (þjónninn þáttar þá nafnið eða notar dagsetningu skýrslunnar). Gömlum röðum er ekki breytt.
              try {
                const _mi = ctx && +ctx.monthIdx, _nu = new Date(), _rm = _nu.getFullYear() * 12 + _nu.getMonth();
                if (_mi >= 1 && _mi <= 12) {
                  let _y = +ar > 2000 ? +ar : _nu.getFullYear();
                  const _ok = (v) => v <= _rm && v >= _rm - 11;
                  if (!_ok(_y * 12 + _mi - 1)) { _y = _nu.getFullYear(); if (!_ok(_y * 12 + _mi - 1)) _y -= 1; }
                  const _n = _y * 12 + _mi - 1;
                  if (_n <= _rm && _n >= _rm - 11) rec.skodun_ar_man = _y + '-' + String(_mi).padStart(2, '0');
                }
              } catch (_) { /* skoðunarmánuður er bónus — vistunin má aldrei stranda á honum */ }
              // 24.12.2026 (verk 00ac7e87, skjal 583): röð merkt tvítak var valin og yfirskrifuð, og skýrslan sat áfram falin sem tvítak.
              // Aðeins GILD röð er uppfærð, sú nýjasta. Engin gild → ný röð. (Hvaða skýrsla fylgir kröfu ræðst af viðhenginu, annars 517 veljaSkyrslu.)
              const ex = await sb.from('customer_documents')
                .select('id').eq('fyrirtaeki_id', co.id).eq('year', +ar)
                .eq('doc_type', 'uttektarskyrsla').or('is_duplicate.is.null,is_duplicate.eq.false')
                .order('created_at', { ascending: false }).limit(1);
              if (ex && ex.error) throw ex.error;
              // Viðbótarskýrsla: dagsetning skýrslunnar (skoðunardagurinn) breytist ekki við endurgerð, og tækjatalan sem handverkfæri
              // skráðu (skyrsla_taeki_alls, notuð í Gátt) er úrelt — null svo Gátt fallist á facts.
              if (_vb && ex && ex.data && ex.data[0]) { delete rec.doc_date; rec.skyrsla_taeki_alls = null; }
              const w = (ex && ex.data && ex.data[0])
                ? await sb.from('customer_documents').update(rec).eq('id', ex.data[0].id)
                : await sb.from('customer_documents').insert(rec);
              if (w && w.error) throw w.error;
              // Skjalaspjaldið (199) endurteiknar sig á þessum atburði — annars
              // sést nýja skýrslan ekki fyrr en eftir hard reload (2026-08-09).
              document.dispatchEvent(new CustomEvent('customer-doc-written'));
            }
          } catch (e) {
            _docRowOk = false;
            console.warn('[uttektarskyrsla] customer_documents', e);
            try { if (window.logProblem) window.logProblem('uttektarskyrsla_docrow_failed', 'co ' + co.id + ' ár ' + ar + ': ' + String((e && e.message) || e)); } catch (_) {}
          }
          // Viðbótarúttekt (488): eldri úttektarskýrsla ársins (sú sem appið bjó til) tekur ekki lengur þátt EFTIR að skjalaröðin
          // vísar á nýju skýrsluna. Mistakist skjalaröðin er ekkert snert og CIR_VIDBOT helst (Vista aftur).
          // 17.11.2026 (Agnar: „engu eytt"; sama leið og allar breytingar á sölu): eldri skýrslan er MERKT „leyst af hólmi"
          // (111 supersede) í stað þess að vera eytt — hún fylgir aldrei kröfu framar (payday-push/166/_skyrsla-solu sía hana).
          if (_vb && _docRowOk) {
            try {
              const annadKerfi = a => /brunakerfi|brunavi[ðd]v[öo]run|sl[öo]kkvikerfi/i.test(String((a && a.name) || ''));
              const eldri = ((CompanyAttachments.list ? CompanyAttachments.list(co.id) : []) || [])
                .filter(a => a && a.kind === 'skyrsla' && !annadKerfi(a) && !a.leyst_af && String(a.year) === ar && a.id !== meta.id && new RegExp(' - úttektarskýrsla - #' + co.id + '\\.pdf$', 'i').test(String(a.name || '')));
              const ok = eldri.length ? await CompanyAttachments.supersede(co.id, eldri.map(a => a.id), meta.name || fname) : true;
              if (ok !== true && window.logProblem) window.logProblem('vidbot_skyrsla_eldri_eftir', 'co ' + co.id + ': ' + eldri.length + ' eldri skýrsla ' + ar + ' ómerkt (leyst af hólmi)');
            } catch (e) { try { window.logProblem && window.logProblem('vidbot_skyrsla_eldri_eftir', 'co ' + co.id + ': ' + String((e && e.message) || e).slice(0, 120)); } catch (_) {} }
            finally { window.CIR_VIDBOT = null; }
          } else if (!_vb && meta.id) {
            // 17.11.2026 (skýrsla fylgir sölu): ný skýrsla tekur við — eldri úttektarskýrslur ársins sem appið bjó til á
            // þessum stað eru MERKTAR „leyst af hólmi" (111 supersede), ekki eyddar. Þær fylgja þá aldrei kröfu framar.
            try {
              const annadKerfi = a => /brunakerfi|brunavi[ðd]v[öo]run|sl[öo]kkvikerfi/i.test(String((a && a.name) || ''));
              const eldri = ((CompanyAttachments.list ? CompanyAttachments.list(co.id) : []) || [])
                .filter(a => a && a.kind === 'skyrsla' && !annadKerfi(a) && !a.leyst_af && String(a.year) === ar && a.id !== meta.id && new RegExp(' - úttektarskýrsla - #' + co.id + '\\.pdf$', 'i').test(String(a.name || '')));
              if (eldri.length && CompanyAttachments.supersede) {
                const ok = await CompanyAttachments.supersede(co.id, eldri.map(a => a.id), meta.name || fname);
                if (ok !== true && window.logProblem) window.logProblem('skyrsla_leyst_af_brast', 'co ' + co.id + ': ' + eldri.length + ' eldri skýrsla ' + ar + ' ómerkt');
              }
            } catch (e) { try { window.logProblem && window.logProblem('skyrsla_leyst_af_brast', 'co ' + co.id + ': ' + String((e && e.message) || e).slice(0, 120)); } catch (_) {} }
            finally { if (_ny) window.CIR_NY = null; }
          }
          // 2026-07-16 (ósk Agnars): eintak af skýrslunni fer LÍKA í Google Drive
          // gegnum brunahólfs-endapunktinn /api/uttekt-upload (kanónískt nafn +
          // #staðar-stimpill + customer_documents-röð; idempotent — sama skýrsla
          // uppfærist, afritast aldrei). Best-effort: má ALDREI stöðva vistun.
          try {
            const pub = meta.public_url || meta.publicUrl || meta.url
              || (meta.storage_path && window.DB && DB.sb && DB.sb.storage
                  ? (DB.sb.storage.from('samningar').getPublicUrl(meta.storage_path).data || {}).publicUrl : '');
            const body = { kt: ktDash, fyrirtaeki_id: co.id, company: n, address: _addr, year: +ar, month: _mIS };
            if (pub) body.public_url = pub;
            else body.pdf_base64 = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob); });
            fetch('https://brunaholf.netlify.app/api/uttekt-upload', {
              method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
            }).then(r => { if (!r.ok && r.status !== 404) console.warn('[168] uttekt-upload', r.status); })
              .catch(e => console.warn('[168] uttekt-upload', e && e.message));
          } catch (e) { console.warn('[168] uttekt-upload prep', e && e.message); }
          if (_cirSaveBtn) _cirSaveBtn.textContent = _docRowOk ? ('✓ Vistuð sem ' + ar) : ('⚠ Vistuð — óskráð ' + ar);
          // 17.09.2026: PDF-ið er vistað (það er satt), en sé skjalaröðin ekki
          // komin inn telst skýrslan „vantar" alls staðar annars staðar. Segjum það.
          if (window.Toast && Toast.show) Toast.show(_docRowOk
            ? ('✓ Skýrsla vistuð sem ' + ar)
            : ('⚠ Skýrslan er vistuð sem PDF, EN skjalaskráning ' + ar + ' mistókst — hún telst enn ógerð í árdálkum og kröfuyfirliti. Vistaðu aftur.'));
          // Skýrsla þessa árs raunverulega vistuð → „Skýrsla tilbúin/send" grænt
          // á ÞjónustuVerkstæði. Aðeins fyrir árið í ár (curYear) — ekki afturvirkt.
          if (window.ArsWorkflow && (String(ar) === String(ArsWorkflow.curYear) || (ArsWorkflow.verkAr && +ar === ArsWorkflow.verkAr(co.id)))) {   // skýrsla fyrra árs vistuð í janúar á opna úttekt
            try { ArsWorkflow.markReport(co.id); } catch (_) {}
          }
        }
        // 21.09.2026 (úttekt): SJÁLFVIRKA vistunin (auto=true) gleypti bilun þegjandi —
        // bæði þegar upphleðslan skilaði engu (meta tómt) og þegar undantekning kom.
        // Notandinn hélt að skýrslan væri vistuð. Nú sést það; handvirka leiðin óbreytt.
        else {
          if (_cirSaveBtn) { _cirSaveBtn.disabled = false; _cirSaveBtn.textContent = orig; }
          if (_vb && window.logProblem) window.logProblem('vidbot_skyrsla_vistun_brast', 'co ' + co.id + ': upphleðsla skilaði engu');
          if (auto && window.Toast && Toast.show) Toast.show('⚠ Skýrslan vistaðist ekki sjálfkrafa — ýttu á Vista');
        }
      } catch (e) {
        if (_vb && window.logProblem) window.logProblem('vidbot_skyrsla_vistun_brast', 'co ' + co.id + ': ' + String((e && e.message) || e).slice(0, 120));
        if (!auto) alert('Villa við vistun: ' + (e.message || e));
        else {
          console.warn('[uttektarskyrsla] sjálfvirk vistun mistókst', e);
          try { if (window.Toast && Toast.show) Toast.show('⚠ Skýrslan vistaðist ekki sjálfkrafa — ýttu á Vista'); } catch (_) {}
        }
        if (_cirSaveBtn) { _cirSaveBtn.disabled = false; _cirSaveBtn.textContent = orig; }
      }
    }
    if (_cirSaveBtn) _cirSaveBtn.addEventListener('click', () => _cirSaveReport(false));
    // 2026-06-24: straight download — same vector PDF, filename
    // "<Fyrirtæki> - <kt> - <ár> - úttektarskýrsla.pdf".
    const _cirDlBtn = dlg.querySelector('#_cir-download');
    if (_cirDlBtn) _cirDlBtn.addEventListener('click', async () => {
      const ar = String((ctx && ctx.ar) || new Date().getFullYear());
      const orig = _cirDlBtn.textContent;
      _cirDlBtn.disabled = true; _cirDlBtn.textContent = '⏳ …';
      try {
        const blob = await buildReportPdfBlob(ctx);
        const n = String(co.nafn || 'fyrirtæki').replace(/\s+/g, ' ').trim();
        const ktD = String(co.kennitala || '').replace(/[^0-9]/g, '');
        const ktDash = ktD.length === 10 ? ktD.slice(0, 6) + '-' + ktD.slice(6) : (co.kennitala || '');
        // 20.09.2026 — HEIMSÓKNARMÁNUÐUR, EKKI PRENTMÁNUÐUR. Hér stóð
        // `new Date().getMonth()`, svo skjal sem sagði „í Júní 2026" í meginmáli
        // fékk skráarnafnið „… - 2026 - september - úttektarskýrsla.pdf". Nafnið er
        // það eina sem sést í Drive og skjalalistum, svo skýrslan fannst undir röngum
        // mánuði. `ctx.monthIdx` er sami mánuður og prentast (1-12).
        const _MAN_IS = ['janúar','febrúar','mars','apríl','maí','júní','júlí','ágúst','september','október','nóvember','desember'];
        const _mIS = _MAN_IS[((ctx && ctx.monthIdx ? ctx.monthIdx : new Date().getMonth() + 1) - 1 + 12) % 12];
        // Innra skráarheiti (Drive/lesari — EKKI á sendum reikningi):
        // Fyrirtæki - Heimilisfang - Kennitala - Ár - Mánuður - #<fyrirtaeki_id>.
        // #id = STAÐA-id svo lesarinn/nafnabreytirinn tengi BEINT á réttan stað.
        const _addr = String(co.heimilisfang || '').replace(/\s+/g, ' ').trim();
        const _sub = co.id != null ? '#' + co.id : '';
        const fname = [n, _addr, ktDash, ar, _mIS, 'úttektarskýrsla', _sub].filter(Boolean).join(' - ') + '.pdf';
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href = url; a.download = fname;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      } catch (e) { alert('Villa við að sækja PDF: ' + (e.message || e)); }
      _cirDlBtn.disabled = false; _cirDlBtn.textContent = orig;
    });
    // Sjálfvirk vistun þegar skýrslan opnast (= er búin til); tvíritunarvörn að ofan.
    setTimeout(() => _cirSaveReport(true), 450);
    dlg.querySelector('#_cir-email').addEventListener('click', () => {
      if (window.CompanyReportEmail && typeof CompanyReportEmail.open === 'function') {
        // 2026-08-06: pass reportCtx along so patch 176 can build the PDF with
        // the SAME vector jsPDF renderer as Vista/Sækja (buildReportPdfBlob)
        // instead of re-rendering `html` via html2canvas — that path was
        // producing a blank PDF (see comment on buildReportPdfBlob above).
        CompanyReportEmail.open({ co: co, html: html, reportCtx: ctx, defaultTo: opts && opts.emailTo });
      } else {
        alert('Tölvupóstseining er ekki tiltæk.');
      }
    });
  }

  window.CompanyInspectionReport = { open: openReport, buildReportPdfBlob, buildReportHtml };
  console.log('[patch-168] Company inspection report v2 installed — PDF-style, no prices');
})();
/* === END COMPANY INSPECTION REPORT v2 === */
