/* 233-uttekt-pdf-autosave.js — sjálfvirk PDF-vistun reikninga í skjalakassann.
 *
 * Þegar heimsókn er kláruð (patch 165 finalizeVisit → „✓ Klára heimsókn") er
 * reikningurinn teiknaður sem PDF (jsPDF, vektor-texti eins og úttektarskýrslan
 * í patch 168) og vistaður SJÁLFKRAFA sem ársmerkt fyrirtækjaviðhengi
 * (kind:'reikningur') gegnum CompanyAttachments.upload — birtist þá strax í
 * „Skjöl & viðhengi" reikningsdálki ársins (patch 199 árstaflan).
 *
 * Skráarheiti:  "<Fyrirtæki> - <kt> - <ár> - R-xxxxxx.pdf"
 * (Úttektarskýrslan vistast sjálf í patch 168 með sama skráarheita-sniði.)
 *
 * NB: vistast í Supabase 'samningar' bucket — EKKI í Google Drive „Allt"
 * möppuna. Þessi vefur hefur ekki Drive-aðgang (engin googleapis/OAuth function);
 * Drive-pörunin lifir í Brunahólf-appinu (sjá „Laga pörun í Brunahólf →").
 */
(function () {
  if (window.UttektInvoicePdf) return;

  function getSB() { return (window.DB && DB.sb) || null; }

  // jsPDF á eftir-pöntun (sami CDN og patch 168 notar; deilir window.jspdf).
  function loadJsPDF() {
    if (window.jspdf && window.jspdf.jsPDF) return Promise.resolve();
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
      s.onload = function () { (window.jspdf && window.jspdf.jsPDF) ? res() : rej(new Error('jsPDF hlóðst ekki.')); };
      s.onerror = function () { rej(new Error('jsPDF hlóðst ekki.')); };
      document.head.appendChild(s);
    });
  }

  // Helvetica (WinAnsi) ræður við íslensku en EKKI tákn utan Latin-1. Lendi slíkt
  // í streng skiptir jsPDF ÖLLUM strengnum yfir í UTF-16 → fontinn ræður ekki við
  // það og textinn kemur út með null-bætum milli stafa (breið stafabil + skörun
  // yfir tölu-dálkana, sést AÐEINS á kúndavefnum þar sem geymda PDF-ið er birt).
  // Því: undirskrift ₂ → 2, og mínus/þankastrik (− U+2212 úr „−20% afsl.", – —)
  // → venjulegt bandstrik.
  //
  // 17.11.2026 (Agnar, R-000800 Center Laugavegur: „gölluðu font reikningum"): lagfæringin 26.08 (d3b3b19b) tók
  // AÐEINS ₂ − – —. Mælt staf fyrir staf á jsPDF 2.5.1 (sama CDN og hér að ofan): Helvetica skrifar Latin-1
  // (U+0020–U+00FF) og 27 WinAnsi-tákn — ALLT annað fellir strenginn í UTF-16. „höfn↔Hafnarfjörður" (R-000599,
  // vistað 24.10) brotnaði þannig eftir lagfæringuna. Nú fer hver stafur utan mengisins í gegnum vörpun (tafla →
  // stafur án kommu → bil/ekkert) og í versta falli '?', svo enginn strengur getur fallið í UTF-16 framar.
  var PDF_WINANSI = 'ŒœŠšŸŽžƒˆ˜–—‘’‚“”„†‡•…‰‹›€™';
  var PDF_VARP = {
    '−': '-', '‐': '-', '‑': '-', '‒': '-', '―': '-', '⁃': '-',
    '←': '<-', '→': '->', '↔': '<->', '⇒': '=>', '⇔': '<=>', '≈': '~', '≤': '<=',
    '≥': '>=', '≠': '!=', '′': "'", '″': '"', '⁄': '/', '∕': '/', '✓': 'v',
    '✔': 'v', '✗': 'x', '✘': 'x', 'Ł': 'L', 'ł': 'l', 'Đ': 'D', 'đ': 'd',
    'ı': 'i', '⁰': '0', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9',
    '№': 'nr.', '℃': '°C', '㎡': 'm²', '㎥': 'm³', '\t': ' ', '\r': '',
  };
  function pdfStafur(c) {
    var k = c.codePointAt(0);
    if (c === '\n' || (k >= 0x20 && k <= 0xff) || PDF_WINANSI.indexOf(c) >= 0) return c;
    if (Object.prototype.hasOwnProperty.call(PDF_VARP, c)) return PDF_VARP[c];
    if (k >= 0x2080 && k <= 0x2089) return String(k - 0x2080);                         // ₀–₉ (₂ í CO₂)
    var n = c.normalize ? c.normalize('NFKD').replace(/[̀-ͯ]/g, '') : '';     // ą → a, ő → o, ﬁ → fi
    if (n && n !== c && Array.from(n).every(function (x) { var q = x.codePointAt(0); return (q >= 0x20 && q <= 0xff) || PDF_WINANSI.indexOf(x) >= 0; })) return n;
    if (/\s/.test(c)) return ' ';                                                      // þunn/hörð bil
    if ((k >= 0x200b && k <= 0x200f) || k === 0x2060 || k === 0xfeff || (k >= 0xfe00 && k <= 0xfe0f) || k < 0x20) return '';
    if (k > 0xffff || (k >= 0x2600 && k <= 0x27bf)) return '';                       // tákn/emoji
    return '?';
  }
  function pdfText(s) {
    var t = String(s == null ? '' : s).replace(/₂/g, '2').replace(/[−–—]/g, '-');
    if (!/[^\n\x20-\xff]/.test(t)) return t;
    return Array.from(t).map(pdfStafur).join('');
  }
  // Sama varpa fyrir aðra jsPDF-smiði (168/273/275/386 nota enn staðalletrið) — og prófið.
  window.PdfTexti = { texti: pdfText };
  function fmtKr(n) {
    var v = Math.round(Number(n) || 0); var s = Math.abs(v).toString(), p = [];
    while (s.length > 3) { p.unshift(s.slice(-3)); s = s.slice(0, -3); } p.unshift(s);
    return (v < 0 ? '-' : '') + p.join('.') + ' kr';
  }
  function fmtKtDash(k) { var s = String(k || '').replace(/[^0-9]/g, ''); return s.length === 10 ? s.slice(0, 6) + '-' + s.slice(6) : (k || ''); }
  // Skráarheiti: „Fyrirtæki - kt - ár - R-xxxxxx - #<fyrirtaeki_id>.pdf".
  // subId (fyrirtaeki.id = STAÐA-id) er stimplað aftast svo lesarinn/nafnabreytirinn
  // í Bakenda geti tengt skjalið BEINT á réttan stað (ekki adressu-ágiskun).
  function docName(nafn, kt, ar, tail, subId) {
    var n = String(nafn || 'fyrirtæki').replace(/\s+/g, ' ').trim();
    var parts = [n, fmtKtDash(kt), ar, tail].filter(Boolean);
    if (subId != null && String(subId).trim() !== '') parts.push('#' + String(subId).trim());
    return parts.join(' - ') + '.pdf';
  }
  // 17.11.2026 (517): kaupandinn á PDF-inu er sá sem SALAN rukkar (sale.customer_kt — sama og Payday fær). Áður prentaði
  // PDF-ið kt staðarins (co.kennitala) óháð sölunni; mælt 17.11: 13 PDF-afrit 2026 báru aðra kt en salan.
  // Nafn og heimilisfang staðarins gilda aðeins þegar kt hans er kt sölunnar (sama vörn og payday-push _siteOk).
  function kaupandi(sale, co) {
    var sk = String((sale && sale.customer_kt) || '').replace(/\D/g, ''), ck = String((co && co.kennitala) || '').replace(/\D/g, '');
    var sami = !(sk.length === 10) || sk === ck;
    return {
      nafn: sami ? ((co && co.nafn) || (sale && sale.customer_nafn) || '') : ((sale && sale.customer_nafn) || (co && co.nafn) || ''),
      kennitala: sk.length === 10 ? sk : ck,
      heimilisfang: sami ? ((co && co.heimilisfang) || '') : '',
    };
  }
  function isoYear(s) { var m = /(\d{4})/.exec(String(s || '')); return m ? m[1] : String(new Date().getFullYear()); }
  function ddmmyyyy(s) {
    var d = s ? new Date(s) : new Date(); if (isNaN(d)) d = new Date();
    return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear();
  }
  function lineArray(sale) {
    var l = sale && sale.linur;
    if (typeof l === 'string') { try { l = JSON.parse(l); } catch (_) { l = []; } }
    return Array.isArray(l) ? l : [];
  }

  // 2026-07-08 (afsláttar-úttekt): mirror renderFromSale's line preprocessing
  // so the PDF handles the same sale shapes as the HTML print:
  //   • per-line discount_pct (incl. NON-uniform) → baked into unit prices
  //     when that reproduces sale.samtals (raw kept for legacy already-baked
  //     rows); consumesAfsl tells the caller whether afslattur is still to be
  //     subtracted in the totals section.
  //   • legacy credit notes (negative afslattur + full-price negated lines)
  //     → lines scaled so the printed credit equals the booked samtals.
  function preprocessLines(sale) {
    var linur = lineArray(sale);
    var afsl = Number(sale.afslattur) || 0;
    var saved = Number(sale.samtals);
    var sumT = function (ls) {
      return ls.reduce(function (a, l) {
        var le = (Number(l.qty) || 0) * (Number(l.unit_price_ex_vat) || 0);
        return a + le * (1 + ((l.vsk_pct == null ? 24 : Number(l.vsk_pct)) || 0) / 100);
      }, 0);
    };
    var anyPct = linur.some(function (l) { return (Number(l.discount_pct) || 0) > 0; });
    if (anyPct) {
      var allPcts = linur.map(function (l) { return Number(l.discount_pct) || 0; });
      var uniform = allPcts.length && allPcts[0] > 0 && allPcts.every(function (p) { return p === allPcts[0]; });
      if (uniform && afsl === 0) {
        // case A: uniform % — applied at the totals level (like totalsByRate)
        // so the PDF total matches the booked samtals without per-line
        // rounding drift.
        return { lines: linur, applyAfsl: 0, applyPct: allPcts[0] };
      }
      var baked = bake(linur);
      var rawT = sumT(linur), bakedT = sumT(baked);
      var cands = [
        { diff: Math.abs(bakedT - (afsl > 0 ? afsl : 0) - saved), useBaked: true,  useAfsl: afsl > 0 },
        { diff: Math.abs(bakedT - saved),                          useBaked: true,  useAfsl: false },
        { diff: Math.abs(rawT - saved),                            useBaked: false, useAfsl: false }
      ];
      var best = cands[0];
      if (isFinite(saved) && saved !== 0) cands.forEach(function (c) { if (c.diff < best.diff) best = c; });
      return { lines: best.useBaked ? baked : linur, applyAfsl: best.useAfsl ? afsl : 0, applyPct: 0 };
    }
    if (afsl < 0) {
      var rT = sumT(linur);
      if (isFinite(saved) && saved < 0 && rT < 0 && Math.abs(rT - saved) > 2) {
        var r = saved / rT;
        if (r > 0 && r < 1) {
          return {
            lines: linur.map(function (l) {
              var nl = Object.assign({}, l);
              nl.unit_price_ex_vat = (Number(l.unit_price_ex_vat) || 0) * r;
              return nl;
            }),
            applyAfsl: 0, applyPct: 0
          };
        }
      }
      return { lines: linur, applyAfsl: 0, applyPct: 0 };
    }
    return { lines: linur, applyAfsl: afsl, applyPct: 0 };
    function bake(ls) {
      return ls.map(function (l) {
        var d = Math.max(0, Math.min(100, Number(l.discount_pct) || 0));
        if (!d) return l;
        var nl = Object.assign({}, l);
        nl.unit_price_ex_vat = Math.round((Number(l.unit_price_ex_vat) || 0) * (1 - d / 100));
        nl.desc = String(l.desc || '') + ' · −' + d + '% afsl.';
        nl.discount_pct = 0;
        return nl;
      });
    }
  }

  // Fetch /img/logo.png → dataURL fyrir jsPDF.addImage (sama og patch 168).
  function logoDataUri() {
    return new Promise(function (resolve) {
      try {
        var img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = function () {
          try {
            var cv = document.createElement('canvas');
            cv.width = img.naturalWidth; cv.height = img.naturalHeight;
            cv.getContext('2d').drawImage(img, 0, 0);
            resolve({ dataUri: cv.toDataURL('image/png'), w: img.naturalWidth, h: img.naturalHeight });
          } catch (_) { resolve(null); }
        };
        img.onerror = function () { resolve(null); };
        // Use the CURRENT logo (branding.logo_url via patch 169) so the SAVED PDF
        // matches the print preview — not the old static /img/logo.png.
        img.src = (window.SlokkLogo && SlokkLogo.getUrl) ? SlokkLogo.getUrl() : '/img/logo.png?v=20260520b';
      } catch (_) { resolve(null); }
    });
  }

  // Seljanda-upplýsingar (Stillingar → Branding), sömu fallbökk og SalaInvoice.
  function branding() {
    var b = (window.AppSettings && AppSettings.path && AppSettings.path('branding')) || {};
    return {
      name:  b.company_name || 'Slökkvitæki ehf',
      kt:    b.kennitala    || '600508-0400',
      vsk:   b.vsk_nr       || '98107',
      addr1: b.address1     || 'Helluhrauni 10',
      addr2: b.address2     || '220 Hafnarfjörður'
    };
  }
  function vskCodeFor(pct) { return pct >= 20 ? '2' : (pct >= 10 ? '1' : '0'); }
  // Greiðsluskilmáli — nota SalaInvoice-vörpunina ef til (reikningur → „Krafa í
  // banka 10 dagar"), annars einföld fallbökk.
  function paymentTermsFor(method) {
    if (window.SalaInvoice && SalaInvoice.paymentTermsFor) {
      try { return SalaInvoice.paymentTermsFor(method); } catch (_) {}
    }
    return String(method || '').toLowerCase().trim() === 'reikningur' ? 'Krafa í banka 10 dagar' : 'Staðgreitt';
  }
  // „Heimsókn 2026-06-23 — …" → „Vegna heimsókn 23.06.2026" (eins og prentaði
  // reikningurinn), annars hreinsuð athugasemd.
  function vegnaLine(athugasemdir) {
    // 30.12.2026: „[2026-12-30 11:32] …" er innri nóta úr söluritlinum (142). Payday klippir hana (hreinsaNotu) en PDF-ið prentaði hana.
    var s = String(athugasemdir || '').replace(/\s*\[20\d\d-\d\d-\d\d[\s\S]*$/, '');
    var m = /(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (/heims[oó]kn/i.test(s) && m) return 'Vegna heimsókn ' + m[3] + '/' + m[2] + '/' + m[1];
    // 2026-07-23: match the printed reikningur (SalaInvoice) — drop the pickup
    // audit trail (patch 121: "[Sótt …] Ekki afhent: … Viðbót: … Afsláttur við
    // afhendingu: … Athugasemd: … Greiðsla: …") plus Kt/Greiðsla bookkeeping, so
    // only a genuine KARFA note (which precedes the block) survives on the PDF.
    var note = s
      .replace(/^[\s⚠❗]*(?:Ó|O)GREITT\s*[—\-:]\s*verður\s+greitt\s+við\s+afhendingu\s*[—\-:]?\s*/i, '')
      .replace(/^[\s⚠❗]*(?:Ó|O)GREITT\s*[—\-:]?\s*/i, '')
      // 2026-07-26: strippa leikna drög-fræið „Drög — bíður Sótt ✓" (patch 122).
      .replace(/^\s*Drög\s*[—–\-]\s*bíður\b[^\n]*/i, '')
      .replace(/\bKt[:.]?\s*\d{6}-?\d{4}/i, '')
      .replace(/\[?\s*Sótt[\s:]*\d{4}-\d{2}-\d{2}\s*\]?/i, '')
      .replace(/\s*(?:Ekki afhent|Viðbót|Afsláttur\s+(?:við afhendingu|úr sölu)|Athugasemd|Greiðsla)\s*:[\s\S]*$/i, '')
      .replace(/\bAfsl(?:áttur)?[:.]?\s*[\d,.]+%?\s*\(?[-−–\s]*[\d.,]*\s*kr?\)?/i, '')
      .replace(/\bGreiðsla[:.]?\s*\w+/i, '')
      .replace(/^\s*[,.\s]+|[,.\s]+$/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    return note ? ('vegna ' + note) : '';
  }

  // ── 30.12.2026: reikningurinn í nýja skjalasniðinu (604) ──────────────────────────────────────────────────────────────
  // Nýja skjalið reiknar EKKERT sjálft. Gamli teiknarinn (gamlaTeikna hér að neðan) keyrir alltaf til enda á alvöru jsPDF-skjali og
  // hér er hlerað hvað hann skrifar: hver strengur, hver tala og hver lína nýja skjalsins kemur þaðan, í sömu röð. Þannig getur engin
  // upphæð, skilmáli eða lína orðið önnur en í gamla skjalinu, vörnin gegn tómum reikningi kastar eins og áður, og gamla PDF-ið er
  // til reiðu bregðist nýja teikningin. Reikningur stoppar aldrei á útlitinu.
  // .rk-i: hvert stak lestextans er sér bútur (sér lína í textalagi PDF-skjalsins á sama y og hin stökin í línunni), eins og jsPDF skrifaði þau.
  var RK_CSS = '.rk-i{font:inherit!important;font-style:normal!important;color:transparent!important;background:none!important;border:0!important;border-radius:0!important;padding:0!important;margin:0!important}' +
    '.sa>div{width:372px}.tf td{overflow-wrap:anywhere}.tf.tt th{white-space:nowrap}' +
    // Fóturinn tekur ekkert pláss í flæðinu (hæð 0, bilið á undan honum tekið til baka): sniðið (604 snida) færir hann þá aldrei einan á næstu
    // síðu frá samtölunum. Textinn sjálfur stendur neðst á síðunni, í plássi sem er frátekið neðan við efnið á hverri síðu (margin-bottom á main).
    'main{position:relative}.sida main>.at.rk-n{height:0;margin-top:calc(-7px - 7px*var(--k))}.rk-n>div{position:absolute;left:40px;right:40px;top:calc(100% - 5px)}';
  var RK_BREIDDIR = ['84px', '', '56px', '128px', '104px', '46px'];
  // Skráir hvern streng gamla teiknarans (stað, síðu, letur) og kallar svo upprunalega fallið: gamla skjalið teiknast óbreytt.
  function hlera(doc) {
    var u = { rit: [], sida: 1 }, still = 'normal', staerd = 16;
    var text0 = doc.text, font0 = doc.setFont, size0 = doc.setFontSize, page0 = doc.addPage;
    doc.setFont = function (f, s) { if (s) still = s; return font0.apply(doc, arguments); };
    doc.setFontSize = function (n) { staerd = n; return size0.apply(doc, arguments); };
    doc.addPage = function () { u.sida++; return page0.apply(doc, arguments); };
    doc.text = function (t, x, y, o) { u.rit.push({ t: t, x: x, y: y, h: !!(o && o.align === 'right'), still: still, staerd: staerd, sida: u.sida }); return text0.apply(doc, arguments); };
    return u;
  }
  // Upptakan lesin í líkan eftir STAÐ á blaðinu (x-hnit dálkanna í gamla teiknaranum: 18 vinstri brún, 34 lýsing, 116/146/178/192 tölur,
  // 120 reikningshaus, 150 samtölur). Standi eitthvað annars staðar en búist er við er kastað: þá fer gamla PDF-ið út og það er skráð.
  function likan(u) {
    var r = (u && u.rit) || [], i = 0, d, DX = [18, 34, 116, 146, 178, 192];
    var m = { seljandi: [], nafn: '', kaupandi: [], vegna: [], heiti: '', num: '', reitir: [], dalkar: [], linur: [], samtolur: [], fotur: '' };
    function s(x) { return x == null ? '' : String(x); }
    function ovaent(hvad) { throw new Error('Gamla reikningsskjalið er ekki eins og búist var við (' + hvad + ').'); }
    if (r[0] && !r[0].h && r[0].x === 18 && r[1] && r[1].h) i = 1;   // nafn seljanda í stað merkis sem hlóðst ekki: nýja sniðið ber merkið sjálft
    while (r[i] && r[i].h && r[i].x === 192 && m.seljandi.length < 4) m.seljandi.push(s(r[i++].t));
    if (m.seljandi.length !== 4) ovaent('seljandi');
    if (!r[i] || r[i].x !== 18 || r[i].h) ovaent('kaupandi');
    m.nafn = s(r[i++].t);
    while (r[i] && r[i].x === 18 && !r[i].h) { (r[i].still === 'italic' ? m.vegna : m.kaupandi).push(s(r[i].t)); i++; }
    if (!r[i] || r[i].x !== 120 || r[i].h || !r[i + 1] || !r[i + 1].h || r[i + 1].x !== 192) ovaent('haus');
    m.heiti = s(r[i].t); m.num = s(r[i + 1].t); i += 2;
    while (r[i] && r[i].x === 120 && !r[i].h && r[i + 1] && r[i + 1].h && r[i + 1].x === 192) { m.reitir.push([s(r[i].t), s(r[i + 1].t)]); i += 2; }
    if (!m.reitir.length) ovaent('reitir');
    for (d = 0; d < 6; d++) { if (!r[i] || r[i].x !== DX[d] || Array.isArray(r[i].t)) ovaent('dálkhausar'); m.dalkar.push(s(r[i++].t)); }
    while (r[i] && r[i].x === 18 && !r[i].h && r[i + 1] && r[i + 1].x === 34 && r[i + 5]) {
      for (d = 2; d < 6; d++) if (r[i + d].x !== DX[d] || !r[i + d].h) ovaent('lína');
      m.linur.push({ ref: s(r[i].t), lys: (Array.isArray(r[i + 1].t) ? r[i + 1].t : [r[i + 1].t]).map(s), fjoldi: s(r[i + 2].t), verd: s(r[i + 3].t), upph: s(r[i + 4].t), vsk: s(r[i + 5].t) });
      i += 6;
    }
    if (!m.linur.length) ovaent('línur');
    while (r[i] && r[i].x === 150 && r[i].h && r[i + 1] && r[i + 1].x === 192 && r[i + 1].h) { m.samtolur.push([s(r[i].t), s(r[i + 1].t)]); i += 2; }
    if (m.samtolur.length < 2) ovaent('samtölur');
    if (!r[i] || r[i].x !== 18 || r[i].h || i !== r.length - 1) ovaent('fótur');
    m.fotur = s(r[i].t);
    return m;
  }
  // Lestexti fyrir textalag PDF-skjalsins (604: aðeins .les fer í það á síðu með lesTexti). linur = [[stak, stak…], …]: hver lína er ein
  // lína í PDF-textanum og stökin standa á sama y, eins og gamla jsPDF-skjalið skrifaði þau. Það lesa tools/reikningur-lokaathugun.cjs,
  // tools/lesa-uttektarreikninga.cjs og Drive-lesarar Brunahólfs (númer, kennitala, „Til greiðslu", línur). audar: auðar línur á undan.
  // Tólf bil milli staka: textalagið er skrifað í Helvetica, sem er breiðara en Poppins á tölum, og stökin mega ekki renna saman í pdftotext.
  function lesLinur(S, linur, audar) {
    var ut = linur.map(function (l) {
      return l.map(function (t) { return String(t == null ? '' : t).replace(/\s+/g, ' ').trim(); }).filter(Boolean)
        .map(function (t) { return '<i class="rk-i">' + S.esc(t) + '</i>'; }).join('            ');
    }).filter(Boolean);
    return ut.length ? '<span class="les">' + new Array((audar || 0) + 1).join('\n') + ut.join('\n') + '</span>' : '';
  }
  function nyttReikningsHtml(m) {
    var S = window.Skjalasnid, e = S.esc;
    function ein(l) { return l.join(' ').replace(/\s+/g, ' ').trim(); }
    function adili(a) { return '<div>' + a.les + '<div class="eb">' + e(a.eb) + '</div><b>' + e(a.nafn) + '</b><span>' + a.linur.filter(Boolean).join('<br>') + '</span></div>'; }
    S.nytt();
    // „Nafn    VSK nr. N" er ein lína í gamla hausnum: nafnið verður fyrirsögn kortsins og VSK-númerið fyrsta lína þess.
    var sm = /^(.*?)\s{2,}(VSK nr\. .*)$/.exec(m.seljandi[0]);
    var selj = { eb: 'Seljandi', nafn: sm ? sm[1] : m.seljandi[0], linur: (sm ? [sm[2]] : []).concat(m.seljandi.slice(1)).map(e), les: lesLinur(S, m.seljandi.map(function (t) { return [t]; })) };
    // Lestexti kaupandans byrjar neðan við línur seljandans (kortin standa hlið við hlið): lesari sem raðar eftir stað á blaðinu fær þá
    // seljandann fyrst og kaupandann svo, eins og í gamla skjalinu.
    // Heitið „Reikningur" og númerið standa í gamla skjalinu á sama y og nafn kaupandans og eru skrifuð á eftir línum hans. Sé nafnið eina
    // lína kaupandans (einstaklingur án heimilisfangs og kennitölu) eru þau því SAMA lína í PDF-textanum; þannig er það áfram.
    var haus = [[m.heiti, m.num]].concat(m.reitir), einn = !m.kaupandi.length && !m.vegna.length;
    var kaup = { eb: 'Kaupandi', nafn: m.nafn, linur: m.kaupandi.map(e).concat(m.vegna.length ? ['<em>' + e(ein(m.vegna)) + '</em>'] : []),
      les: lesLinur(S, [einn ? [m.nafn, m.heiti, m.num] : [m.nafn]].concat(m.kaupandi.map(function (t) { return [t]; }), m.vegna.map(function (t) { return [t]; })), m.seljandi.length) };
    var radir = m.linur.map(function (l) {
      var les = l.lys.length > 1
        ? [[l.ref, l.lys[0]]].concat(l.lys.slice(1).map(function (t) { return [t]; }), [[l.fjoldi, l.verd, l.upph, l.vsk]])
        : [[l.ref, l.lys[0], l.fjoldi, l.verd, l.upph, l.vsk]];
      return [{ h: lesLinur(S, les) + e(l.ref) }, ein(l.lys), l.fjoldi, l.verd, { h: '<b>' + e(l.upph) + '</b>' }, l.vsk];
    });
    var hausar = m.dalkar.map(function (t, j) { return j > 1 ? [t, 'r'] : t; });
    var efni = '<div class="ad">' + adili(selj) + adili(kaup) + '</div>' +
      S.kort('Reikningsupplýsingar', lesLinur(S, einn ? m.reitir : haus) + S.reitir(haus), { nr: false }) +
      S.kort('Sundurliðun', lesLinur(S, [m.dalkar]) + S.tafla(hausar, radir, { kl: 'tt', breiddir: RK_BREIDDIR }) + lesLinur(S, m.samtolur) + S.samtolur(m.samtolur), { nr: false }) +
      '<div class="at rk-n">' + lesLinur(S, [[m.fotur]]) + '<div>' + e(m.fotur) + '</div></div>';
    // hæð fótarins frátekin neðan við efnið á hverri síðu (16 px á línu, línan brotnar í síðasta lagi við 100 stafi; 4 px loft ofan við hann)
    return S.skjal({ titill: ein([m.heiti, m.num]), css: RK_CSS + 'main{margin-bottom:' + (4 + 16 * Math.max(1, Math.ceil(m.fotur.length / 100))) + 'px}',
      sidur: [S.sida({ heiti: ein([m.heiti, m.num]) + (m.nafn ? ' · ' + m.nafn : ''), pilla: m.reitir[0][1], eb: m.heiti, titill: m.num, k: 0.8, lesTexti: true, efni: efni })] });
  }
  // Teikningin má ekki hanga (leturs- eða myndasókn sem svarar aldrei): eftir tímamörkin fer gamla PDF-ið út.
  var RK_HAMARK = 3 * 1024 * 1024;
  function medTimamorkum(p, ms) {
    return new Promise(function (ok, nei) {
      var t = setTimeout(function () { nei(new Error('Teikningin tók lengri tíma en ' + Math.round(ms / 1000) + ' sek.')); }, ms);
      Promise.resolve(p).then(function (v) { clearTimeout(t); ok(v); }, function (x) { clearTimeout(t); nei(x); });
    });
  }

  // ── Reikningurinn sem PDF-blob. Nýja sniðið þegar það er virkt (604, neyðarrofi app_settings.skjalasnid.gamalt); annars, og hvenær sem
  //    nýja teikningin bregst, gamla vektor-skjalið óbreytt. Skilar alltaf Blob; kastar aðeins því sem gamli teiknarinn kastar (tóm sala). ──
  async function buildInvoiceBlob(sale, co) {
    await loadJsPDF();
    var jsPDF = window.jspdf.jsPDF;
    var doc = new jsPDF({ unit: 'mm', format: 'a4' });
    var S = window.Skjalasnid, nytt = false, upptaka = null;
    try { nytt = !!(S && S.virkt && S.virkt() && S.pdfBlob); if (nytt) upptaka = hlera(doc); } catch (_) { nytt = false; }
    var gamalt = await gamlaTeikna(doc, sale, co);
    if (!nytt || !upptaka) return gamalt;
    try {
      var nyttPdf = await medTimamorkum(S.pdfBlob(nyttReikningsHtml(likan(upptaka)), { hvad: 'Reikningurinn' }), 45000);
      // Reikningurinn fer sem base64-viðhengi í beiðni til Netlify-falls (þak á stærð beiðni) og síðumyndir nýja sniðsins eru um 0,45 MB á
      // síðu (mælt 30.12.2026: 150 línur = 6 síður = 2,8 MB; gamla skjalið 0,9 MB). Mjög langur reikningur fer því í gamla útlitinu
      // frekar en að sendingin strandi á stærðinni.
      // Tómt eða ekkert skjal fer aldrei út: saveForSale, reikningapósturinn (240) og svarið (560) athuga ekki stærðina sjálf.
      if (!nyttPdf || !(nyttPdf.size >= 1024)) throw new Error('Nýja PDF-ið er tómt (' + (!nyttPdf ? 'ekkert' : typeof nyttPdf.size === 'number' ? nyttPdf.size + ' bæti' : 'óþekkt stærð') + ').');
      if (nyttPdf.size > RK_HAMARK) throw new Error('Nýja PDF-ið er ' + (nyttPdf.size / 1048576).toFixed(1).replace('.', ',') + ' MB, yfir 3 MB þakinu fyrir viðhengi í pósti.');
      return nyttPdf;
    } catch (e) {
      try { console.warn('[patch-233] nýja skjalasniðið brást, gamla PDF-ið fer út:', e); } catch (_) {}
      try { if (window.logProblem) window.logProblem('skjalasnid_pdf_brast', 'reikningur ' + ((sale && sale.num) || '?') + ': ' + String((e && e.message) || e).slice(0, 160)); } catch (_) {}
      return gamalt;
    }
  }

  // ── Gamli teiknarinn, orðréttur (vektor — eins og prent-forskoðunin). Varaleið nýja sniðsins og heimild þess um hvern streng. ──
  async function gamlaTeikna(doc, sale, co) {
    var B = branding();
    var W = 210, M = 18, RX = W - M; // hægri brún
    var y = 20;

    // ── Haus: logo vinstra megin, seljandi hægra megin ──
    var logo = await logoDataUri();
    if (logo) {
      var hMM = 20, wMM = (logo.w && logo.h) ? (logo.w / logo.h) * hMM : 60;
      if (wMM > 95) { wMM = 95; hMM = (logo.h / logo.w) * wMM; }
      try { doc.addImage(logo.dataUri, 'PNG', M, y - 4, wMM, hMM); } catch (_) {}
    } else {
      doc.setFont('helvetica', 'bold').setFontSize(18).setTextColor(20);
      doc.text(pdfText(B.name), M, y + 4);
    }
    doc.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(40);
    doc.text(pdfText(B.name + '    VSK nr. ' + B.vsk), RX, y, { align: 'right' });
    doc.setTextColor(90);
    doc.text(pdfText('Kt. ' + B.kt), RX, y + 5, { align: 'right' });
    doc.text(pdfText(B.addr1), RX, y + 10, { align: 'right' });
    doc.text(pdfText(B.addr2), RX, y + 15, { align: 'right' });

    y += 26;
    doc.setDrawColor(15, 23, 42).setLineWidth(0.3).line(M, y, RX, y);
    y += 9;

    // ── Meta-röð: kaupandi (vinstri) | reiknings-haus (hægri) ──
    var leftY = y, rightY = y;
    var kp = kaupandi(sale, co);
    doc.setTextColor(20).setFont('helvetica', 'bold').setFontSize(11);
    doc.text(pdfText(kp.nafn || '—'), M, leftY); leftY += 6;
    doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(40);
    if (kp.heimilisfang) {
      String(kp.heimilisfang).split(/,\s*/).filter(Boolean).forEach(function (ln) {
        doc.text(pdfText(ln), M, leftY); leftY += 5;
      });
    }
    if (kp.kennitala) { doc.text('kt. ' + fmtKtDash(kp.kennitala), M, leftY); leftY += 5; }
    var vg = vegnaLine(sale.athugasemdir);
    if (vg) {
      leftY += 2;
      doc.setFont('helvetica', 'italic').setFontSize(9.5).setTextColor(80);
      doc.splitTextToSize(pdfText(vg), 92).forEach(function (ln) { doc.text(ln, M, leftY); leftY += 4.6; });
      doc.setFont('helvetica', 'normal');
    }

    // Hægri — reiknings-haus.
    var labelX = 120, valX = RX;
    doc.setTextColor(20).setFont('helvetica', 'italic').setFontSize(17);
    doc.text('Reikningur', labelX, rightY);
    doc.setFont('helvetica', 'bold').setFontSize(13);
    doc.text(pdfText(sale.num || ''), valX, rightY, { align: 'right' });
    rightY += 4;
    doc.setDrawColor(15, 23, 42).setLineWidth(0.3).line(labelX, rightY, valX, rightY);
    rightY += 6;
    doc.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(40);
    function metaRow(lbl, val) {
      doc.text(lbl, labelX, rightY);
      doc.text(pdfText(val || ''), valX, rightY, { align: 'right' });
      rightY += 5;
    }
    metaRow('Dagsetning:', ddmmyyyy(sale.created_at));
    metaRow('Greiðsl.skilm.:', paymentTermsFor(sale.greitt_med));
    metaRow('Starfsmaður:', sale.starfsmadur || 'Kassi');

    y = Math.max(leftY, rightY) + 6;

    // ── Línutafla ──
    var cNumX = M, cDescX = M + 16, cQtyR = 116, cUnitR = 146, cAmtR = 178, cVskR = RX;
    doc.setFont('helvetica', 'bold').setFontSize(8.5).setTextColor(90);
    doc.text('VÖRUNR.', cNumX, y);
    doc.text('LÝSING', cDescX, y);
    doc.text('FJÖLDI', cQtyR, y, { align: 'right' });
    doc.text('EININGAV. M.VSK', cUnitR, y, { align: 'right' });
    doc.text('UPPHÆÐ', cAmtR, y, { align: 'right' });
    doc.text('VSK', cVskR, y, { align: 'right' });
    y += 2; doc.setDrawColor(15, 23, 42).setLineWidth(0.3).line(M, y, RX, y); y += 5;

    doc.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(20);
    var byRate = {};
    var _pp = preprocessLines(sale);
    // 2026-08-20 (Agnar — „sending blank invoices or nothing at all"): NEVER return
    // a blank invoice. If the sale has no lines (40 legacy solur rows carry linur=[],
    // and sott/pickup insert paths can too) the old code still drew the header and
    // „Til greiðslu: 0 kr" and returned a valid-looking BLANK PDF that ReceiptSender
    // emailed to the customer. Refuse at the source — the send path catches this throw
    // and blocks the send instead of shipping an empty reikningur. Draft-save is
    // unaffected (this is the OUT/PDF side, not vistun).
    if (!_pp || !Array.isArray(_pp.lines) || !_pp.lines.length) {
      try { if (window.logProblem) window.logProblem('blank_invoice_source', 'buildInvoiceBlob: tóm sala ' + ((sale && sale.num) || '?') + ' (engar línur) — PDF stöðvað', { fingerprint: 'blank_pdf' }); } catch (_) {}
      throw new Error('Reikningur er tómur — engar línur (' + ((sale && sale.num) || 'sala') + '). Sendi ekki.');
    }
    _pp.lines.forEach(function (l) {
      var qty = Number(l.qty) || 0, unit = Number(l.unit_price_ex_vat) || 0;
      var pct = (l.vsk_pct == null ? 24 : Number(l.vsk_pct)) || 0;
      // 2026-08-10 (ósk Agnars): sama breyting og patch 10 (SalaInvoice) —
      // Einingaverð dálkurinn sýnir m. vsk.
      var unitGross = unit * (1 + pct / 100);
      var ex = qty * unit, code = vskCodeFor(pct), key = String(pct);
      if (!byRate[key]) byRate[key] = { pct: pct, code: code, ex: 0, vsk: 0 };
      byRate[key].ex += ex; byRate[key].vsk += ex * pct / 100;
      var ref = l.ref || (l.product_id ? String(l.product_id) : '');
      var wrapped = doc.splitTextToSize(pdfText(l.desc || ''), cQtyR - cDescX - 6);
      doc.text(pdfText(ref || ''), cNumX, y);
      doc.text(wrapped, cDescX, y);
      doc.text(String(qty), cQtyR, y, { align: 'right' });
      doc.text(fmtKr(unitGross), cUnitR, y, { align: 'right' });
      doc.text(fmtKr(ex), cAmtR, y, { align: 'right' });
      doc.text(code, cVskR, y, { align: 'right' });
      y += Math.max(5.5, wrapped.length * 4.8);
      if (y > 250) { doc.addPage(); y = 22; }
    });

    // ── Heildartölur (hægri) ──
    var subEx = 0, vsk = 0;
    Object.keys(byRate).forEach(function (k) { subEx += byRate[k].ex; vsk += byRate[k].vsk; });
    var rawExBefore = subEx;   // án-vsk samtala FYRIR sölu-afslátt (fyrir framsetninguna)
    var rawVskBefore = vsk;    // sama, vsk-hlutinn — fyrir m.vsk framsetningu (2026-08-10)
    // 2026-07-10 (verkefnalisti 962a74f0): bakaðir línu-afslættir ("· −N% afsl.")
    // endurreiknaðir úr lýsingunum svo afslátturinn sjáist í samtölunum —
    // upplýsinga-lína eingöngu, engin ný stærðfræði.
    var lineDiscEx = 0, lineDiscGross = 0, linePcts = [], billableLines = 0, discLines = 0;
    _pp.lines.forEach(function (l) {
      var ex = (Number(l.qty) || 0) * (Number(l.unit_price_ex_vat) || 0);
      if (ex <= 0) return;
      billableLines++;
      var m = String(l.desc || '').match(/·\s*[−-]\s*(\d+(?:[.,]\d+)?)\s*%\s*afsl/i);
      if (m) {
        var p = parseFloat(m[1].replace(',', '.'));
        if (p > 0 && p < 100) {
          var reconstructedEx = ex * (p / (100 - p));
          var lPct = (l.vsk_pct == null ? 24 : Number(l.vsk_pct)) || 0;
          lineDiscEx += reconstructedEx;
          lineDiscGross += reconstructedEx * (1 + lPct / 100);
          if (linePcts.indexOf(p) < 0) linePcts.push(p);
          discLines++;
        }
      }
    });
    // applyAfsl = the sale-level discount still to subtract here (0 when the
    // preprocessing consumed it by baking it into the line prices).
    var afsl = _pp.applyAfsl;
    // afslattur semantics flipped 2026-06-12: legacy = ex-VAT discount,
    // post-2026-06-12 = final m.vsk discount. Auto-detect by reproducing
    // sale.samtals (mirrors SalaInvoice.renderFromSale logic).
    var total;
    var pctDisc = 0;
    if (_pp.applyPct > 0) {
      // case A (uniform line %): applied at the totals level, same as
      // SalaInvoice totalsByRate — buckets scaled, discount shown as a row.
      var pf = 1 - Math.max(0, Math.min(100, _pp.applyPct)) / 100;
      pctDisc = (subEx + vsk) * (1 - pf);
      Object.keys(byRate).forEach(function (k) { byRate[k].ex *= pf; byRate[k].vsk *= pf; });
      subEx *= pf;
      vsk *= pf;
      total = subEx + vsk;
    } else if (afsl > 0) {
      var grossTotal = subEx + vsk - afsl;
      var exFactor = subEx > 0 ? Math.max(0, subEx - afsl) / subEx : 1;
      var exTotal = (subEx + vsk) * exFactor;
      var savedSamtals = Number(sale.samtals);
      var grossMode = true;
      if (isFinite(savedSamtals) && savedSamtals > 0) {
        grossMode = Math.abs(grossTotal - savedSamtals) <= Math.abs(exTotal - savedSamtals);
      }
      total = grossMode ? grossTotal : exTotal;
      // 2026-07-08 (afsláttar-úttekt): scale the per-rate buckets in BOTH
      // modes so "Samtals fyrir Vsk." + VSK lines show the actual collected
      // (post-discount) amounts — same as SalaInvoice's totalsByRate, which
      // applies its factor unconditionally. The gross branch used to leave
      // them unscaled, so the archived PDF overstated the VAT versus the
      // booked vsk_upphaed.
      var scaleF = grossMode
        ? ((subEx + vsk) > 0 ? Math.max(0, total) / (subEx + vsk) : 1)
        : exFactor;
      Object.keys(byRate).forEach(function (k) {
        byRate[k].ex *= scaleF;
        byRate[k].vsk *= scaleF;
      });
      subEx *= scaleF;
      vsk *= scaleF;
    } else {
      total = subEx + vsk;
    }

    y += 3; doc.setDrawColor(15, 23, 42).setLineWidth(0.3).line(110, y, RX, y); y += 6;
    var tLabelR = 150, tValR = RX;
    function totRow(lbl, val, opts) {
      opts = opts || {};
      doc.setFont('helvetica', opts.bold ? 'bold' : 'normal').setFontSize(opts.big ? 12 : 9.8);
      doc.setTextColor(opts.red ? 185 : 20, opts.red ? 28 : 20, opts.red ? 28 : 20);
      doc.text(pdfText(lbl), tLabelR, y, { align: 'right' });
      doc.text(pdfText(val), tValR, y, { align: 'right' });
      y += opts.big ? 8 : 5.4;
      doc.setTextColor(20);
    }
    // 2026-08-10 (ósk Agnars): afsláttar-línurnar settar fram M. VSK (áður án
    // VSK) — sama breyting og SalaInvoice (patch 10). saleDiscEx/lineDiscEx
    // haldast ÓBREYTT fyrir núll-athugunina og pct-greininguna (hlutfall er
    // mælikvarða-óháð), aðeins birtu-upphæðirnar skipta yfir í gross. `total`
    // er þegar loka-gross-upphæðin (subEx+vsk eftir skölun í öllum greinum
    // hér að ofan), svo saleDiscGross er rawGrossBefore − total.
    var saleDiscEx = Math.max(0, rawExBefore - subEx);
    var discExTotal = saleDiscEx + lineDiscEx;
    if (discExTotal > 0.5) {
      var showPct = 0;
      if (saleDiscEx > 0.005 && lineDiscEx <= 0.5) {
        if (_pp.applyPct > 0) showPct = _pp.applyPct;
        else {
          var _p = rawExBefore > 0 ? (saleDiscEx / rawExBefore) * 100 : 0;
          var _r = Math.round(_p);
          if (_r > 0 && Math.abs(_p - _r) < 0.05) showPct = _r;
        }
      } else if (lineDiscEx > 0.5 && saleDiscEx <= 0.005 && linePcts.length === 1 && discLines === billableLines) {
        // 2026-07-10 (📣 962a74f0): prósentan aðeins þegar sami afsláttur nær
        // yfir ALLA liðina — annars bara „Afsláttur" + upphæð (villandi 20%).
        showPct = linePcts[0];
      }
      var rawGrossBefore = rawExBefore + rawVskBefore;
      var saleDiscGross = Math.max(0, rawGrossBefore - total);
      var discGrossTotal = saleDiscGross + lineDiscGross;
      totRow('Samtals fyrir afslátt (m. vsk):', fmtKr(rawGrossBefore + lineDiscGross));
      totRow('Afsláttur' + (showPct > 0 ? ' (' + showPct + '%)' : '') + ' (m. vsk):', '-' + fmtKr(discGrossTotal), { red: true });
    }
    totRow('Samtals fyrir Vsk.:', fmtKr(subEx));
    Object.keys(byRate).sort(function (a, b) { return (+a) - (+b); }).forEach(function (k) {
      var r = byRate[k], pctTxt = (Math.round(r.pct * 10) / 10).toString().replace('.', ',');
      totRow(r.code + ' = Sala með ' + pctTxt + '% Vsk: ' + fmtKr(r.ex), fmtKr(r.vsk));
    });
    y += 1; doc.setDrawColor(15, 23, 42).setLineWidth(0.4).line(110, y, RX, y); y += 6;
    totRow('Til greiðslu :', fmtKr(total), { bold: true, big: true });

    // ── Fótur ──
    if (y < 274) y = 280; else y += 8;
    doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(110);
    doc.text(pdfText('Þessi reikningur er rafrænt ytra frumgagn skv. reglugerð nr. 505/2013.'), M, y);

    return doc.output('blob');
  }

  // ── Vista reikning sölunnar í skjalakassann ──────────────────────────────
  // ── 23.10.2026 VARÐHUNDUR (Agnar: „setja guard dog þar svo það vistist pottþétt") ──
  // Áður: ein tilraun, hver bilun gleypt með console.warn, brúin „fire-and-forget" og skráði röðina AÐEINS með
  // Drive-auðkenni. Mælt 23.10: 33 af 257 lokareikningum frá 18.07 áttu ekkert PDF-afrit (R-001082 þar á meðal) og
  // enginn vissi. Nú: þrjár tilraunir, lesið til baka úr Storage (stærð verður að stemma), brúin beðin og röðin fær
  // storage_path (Storage fyrst, Drive til vara), og bregðist allt: ⚠ toast + logProblem svo það sjáist.
  // opts.endurgera: endurgera þótt gamalt afrit í 254-sniði („Reikningur R-xxx.pdf") sé til og fjarlægja það á eftir —
  // aðeins eftir að nýja afritið hefur verið sannreynt. Kanónískt afrit sem er þegar til er ALDREI snert.
  function er254Snid(a) { return /^Reikningur[ _]R-\d+/i.test(String((a && a.name) || '')); }
  function vordurVilla(sale, detail) {
    var msg = '⚠ PDF-afrit reiknings ' + String((sale && sale.num) || '') + ' vistaðist EKKI — ' + detail;
    try { if (window.Toast && Toast.show) Toast.show(msg); } catch (_) {}
    try { if (window.logProblem) logProblem('reikningur_pdf_vistun', msg, { severity: 'error', fingerprint: 'reikningur_pdf_vistun:' + String((sale && sale.num) || '') }); } catch (_) {}
    console.warn('[233 vörður]', msg);
  }
  async function lesaTilBaka(path, size) {
    try {
      var base = (window.SUPABASE_URL || '').replace(/\/+$/, '');
      var u = base + '/storage/v1/object/public/samningar/' + String(path).split('/').map(encodeURIComponent).join('/');
      var r = await fetch(u, { method: 'HEAD', cache: 'no-store' });
      var len = Number(r.headers.get('content-length') || 0);
      return r.ok && (!size || len === size);
    } catch (_) { return false; }
  }
  function er254Slod(p) { return /\/\d+_Reikningur_R-\d+/i.test(String(p || '')); }
  async function skraRod(co, sale, meta, ar, opts) {
    // Röðin í customer_documents: brúin (Drive + röð) fyrst, með tímamörkum; takist hún fær röðin storage_path.
    // Bregðist brúin: röð skrifuð beint með storage_path (án Drive) — reikningurinn telst þá samt alls staðar.
    // Skilar { gamalt: <storage_path gamla 254-afritsins> } þegar röð sem benti á það var færð á nýja afritið.
    var SB = getSB(); if (!SB) return {};
    var rnum = String(sale.num || ''), sp = 'samningar/' + meta.path, ut = {};
    var docId = null;
    try {
      var ktD = String(co.kennitala || '').replace(/\D/g, '');
      var pub = meta.public_url || meta.publicUrl || meta.url
        || (SB.storage ? (SB.storage.from('samningar').getPublicUrl(meta.path).data || {}).publicUrl : '');
      if (ktD.length === 10 && pub && rnum) {
        var bd = { doc_type: 'reikningur', kt: ktD.slice(0, 6) + '-' + ktD.slice(6), fyrirtaeki_id: co.id, company: co.nafn, year: +ar,
                   invoice_number: rnum, amount: Math.round(Number(sale.samtals) || 0) || undefined,
                   doc_date: String(sale.created_at || '').slice(0, 10) || undefined, public_url: pub };
        var ctl = new AbortController(); var tm = setTimeout(function () { ctl.abort(); }, 15000);
        var r = await fetch('https://brunaholf.netlify.app/api/uttekt-upload', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(bd), signal: ctl.signal });
        clearTimeout(tm);
        if (r.ok) { var j = await r.json().catch(function () { return {}; }); docId = j && (j.doc_id || j.id) || null; }
        else console.warn('[233] reikn-brú', r.status);
      }
    } catch (e) { console.warn('[233] reikn-brú', e && e.message); }
    try {
      var q = await SB.from('customer_documents').select('id,storage_path,notes').eq('invoice_number', rnum).or('is_duplicate.is.null,is_duplicate.eq.false').order('id', { ascending: true }).limit(5);
      // Lestur ÁÐUR en skrifað er: brotinn lestur (RLS/net) má aldrei líta út eins og „engin röð" → tvítekning.
      if (!q || q.error) throw (q && q.error) || new Error('lestur customer_documents brást');
      var rows = q.data || [];
      if (docId && !rows.some(function (x) { return x.id === docId; })) rows.unshift({ id: docId, storage_path: null });
      if (rows.length) {
        for (var i = 0; i < rows.length; i++) {
          var row = rows[i];
          if (!row.storage_path) {
            var u0 = await SB.from('customer_documents').update({ storage_path: sp, link_ok: true, link_status: '200', link_checked_at: new Date().toISOString() }).eq('id', row.id).select('id');
            if (!u0 || u0.error || !(u0.data && u0.data.length)) throw (u0 && u0.error) || new Error('storage_path skrifaðist ekki á röð ' + row.id);
          }
          else if (opts && opts.leysirAf && opts.leysirAf.indexOf(String(row.storage_path)) >= 0 && row.storage_path !== sp) {
            // 17.11.2026 (517): salan breyttist eftir að PDF-ið var gert — röðin bendir nú á nýja afritið; gamla skráin stendur.
            var u1 = await SB.from('customer_documents').update({ storage_path: sp, amount: Math.round(Number(sale.samtals) || 0) || null,
              notes: (String(row.notes || '') + ' · eldra PDF-afrit (stemmdi ekki við söluna): ' + row.storage_path).trim(),
              link_ok: true, link_status: '200', link_checked_at: new Date().toISOString() }).eq('id', row.id).select('id');
            if (!u1 || u1.error || !(u1.data && u1.data.length)) throw (u1 && u1.error) || new Error('nýja slóðin skrifaðist ekki á röð ' + row.id);
          }
          else if (opts && opts.endurgera && er254Slod(row.storage_path) && row.storage_path !== sp) {
            var u = await SB.from('customer_documents').update({ storage_path: sp, link_ok: true, link_status: '200', link_checked_at: new Date().toISOString() }).eq('id', row.id).select('id');
            if (u && u.data && u.data.length) ut.gamalt = row.storage_path;
          }
        }
        return ut;
      }
      var ins = await SB.from('customer_documents').insert({ doc_type: 'reikningur', year: +ar, doc_date: String(sale.created_at || '').slice(0, 10) || null,
        amount: Math.round(Number(sale.samtals) || 0) || null, invoice_number: rnum, fyrirtaeki_id: co.id, customer_base_id: co.customer_base_id || null,
        storage_path: sp, vidskiptategund: sale.vidskiptategund || null, is_duplicate: false, link_ok: true, link_status: '200' }).select('id');
      if (!ins || ins.error || !(ins.data && ins.data.length)) throw (ins && ins.error) || new Error('innsetning skjalaraðar skilaði engu');
    } catch (e) { console.warn('[233] skjalaröð', e && e.message); vordurVilla(sale, 'skjalaröð: ' + ((e && e.message) || e)); }
    return ut;
  }
  async function saveForSale(coId, sale, opts) {
    opts = opts || {};
    if (!coId || !sale) return null;
    if (!window.CompanyAttachments || !CompanyAttachments.upload) { vordurVilla(sale, 'viðhengjapappi (111) ekki hlaðinn'); return null; }
    var SB = getSB(), co = null;
    if (SB) {
      try { var r0 = await SB.from('fyrirtaeki').select('id,nafn,kennitala,heimilisfang,customer_base_id').eq('id', coId).maybeSingle(); if (r0 && r0.data) co = r0.data; } catch (_) {}
    }
    if (!co) co = { id: coId, nafn: sale.customer_nafn, kennitala: null };
    var ar = isoYear(sale.created_at);
    // 16.12.2026 (verkefni 2aa4ef23): leiðrétting á sendum reikningi er skjalfest á SKOÐUNARÁRI gamla reikningsins (517),
    // svo ný úttekt sýnist ekki á árinu sem leiðréttingin var gerð.
    try {
      var RSl = window.ReikningurSolu;
      if (SB && RSl && RSl.leidrettirNum && RSl.leidrettirNum(sale)) { var ld = await RSl.saekjaLeidrettingu(SB, sale); if (ld && ld.ar) ar = ld.ar; }
    } catch (_) {}
    var rnum = String(sale.num || '');
    // Tvíritunarvörn: kanónískt afrit með þessu R-númeri er þegar til → sleppa. Gamalt 254-snið telst ekki afrit
    // þegar endurgera er beðið um (það er einmitt það sem á að skipta út).
    // 17.11.2026 (517 — sama regla og úttektarskýrslan): afrit sem er þegar til gildir AÐEINS ef það stemmir við söluna
    // (R-númer, kt, upphæð). Ósend sala sem var breytt (kt leiðrétt, línur, afsláttur) fær NÝTT PDF og það gamla er merkt
    // „leyst af hólmi" — engu eytt. Áður: „afrit með þessu R-númeri er til → sleppa", svo PDF-ið hélt gömlu kennitölunni.
    // Send sala: afritið stendur óbreytt (útgefinn reikningur) — gagnavörðurinn segir frá misræmi.
    // opts.adeinsEfTil: aðeins endurnýja (517 eftir breytingu) — aldrei búa til fyrsta afrit þar sem ekkert var.
    var RS = window.ReikningurSolu || null;
    var gomul254 = [], urelt = [];
    try {
      var have = (CompanyAttachments.list ? CompanyAttachments.list(coId) : []) || [];
      var med = rnum ? have.filter(function (a) { return a && a.name && !a.leyst_af && (RS ? RS.rnumSama(a.name, rnum) : a.name.indexOf(rnum) >= 0); }) : [];
      gomul254 = med.filter(er254Snid);
      var kanon = med.filter(function (a) { return !er254Snid(a); });
      if (kanon.length) {
        if (!RS || sale.krafa_sent_at || sale.invoiced_at || sale.is_credit) return null;
        var skjolR = [];
        try { var qd = SB ? await SB.from('customer_documents').select('id,invoice_number,storage_path,amount,is_duplicate,doc_type').eq('invoice_number', rnum) : null; skjolR = (qd && qd.data) || []; } catch (_) {}
        if (!RS.urelt(RS.bera(sale, RS.velja(sale, kanon, skjolR), {}))) return null;
        urelt = kanon;
      } else if (opts.adeinsEfTil && !gomul254.length) return null;
      if (gomul254.length && !opts.endurgera && !urelt.length) return null;
    } catch (_) {}
    var meta = null, villa = '';
    for (var tilraun = 1; tilraun <= 3 && !meta; tilraun++) {
      try {
        var blob = await buildInvoiceBlob(sale, co);
        var _kp = kaupandi(sale, co);
        var fname = docName(_kp.nafn, _kp.kennitala, ar, sale.num || 'reikningur', coId);
        var file = new File([blob], fname, { type: 'application/pdf' });
        var m = await CompanyAttachments.upload(coId, file, { year: ar, kind: 'reikningur' });
        if (!m || !m.path) throw new Error('upphleðsla skilaði engu');
        if (!(await lesaTilBaka(m.path, file.size))) throw new Error('lestur til baka úr Storage brást (' + m.path + ')');
        meta = m;
      } catch (e) {
        villa = (e && e.message) || String(e);
        console.warn('[233] tilraun ' + tilraun + '/3', villa);
        if (tilraun < 3) await new Promise(function (z) { setTimeout(z, 1500 * tilraun); });
      }
    }
    if (!meta) { vordurVilla(sale, villa || 'óþekkt villa'); return null; }
    if (window.Toast && Toast.show) Toast.show('🧾 Reikningur ' + rnum + ' vistaður í skjöl (' + ar + ')');
    // Röðin + Drive — beðið (með tímamörkum) svo Kröfu yfirlit, gáttin og ársnetið sjái afritið strax.
    var skrad = {};
    var _ropts = urelt.length ? Object.assign({}, opts, { leysirAf: urelt.map(function (a) { return 'samningar/' + String(a.path || a.storage_path || '').replace(/^samningar\//, ''); }) }) : opts;
    try { skrad = (await skraRod(co, sale, meta, ar, _ropts)) || {}; } catch (e) { console.warn('[233] skraRod', e && e.message); }
    // Eldra afritið víkur — merkt „leyst af hólmi" (111 supersede), skráin stendur. Aðeins eftir að nýja er sannreynt og skráð.
    if (urelt.length && CompanyAttachments.supersede) {
      try { await CompanyAttachments.supersede(coId, urelt.map(function (a) { return a.id; }), meta.name || ('Reikningur ' + rnum)); } catch (e) { console.warn('[233] supersede', e && e.message); }
      if (window.Toast && Toast.show) Toast.show('🧾 Nýtt PDF-afrit af ' + rnum + ' — það gamla stemmdi ekki við söluna og er merkt „leyst af hólmi".');
    }
    // Gamla 254-afritið víkur — AÐEINS núna, eftir að nýja er sannreynt og skráð: viðhengið (ef það var skráð sem
    // slíkt) og/eða skráin sjálf í Storage sem röðin benti á (fjöldakeyrslan 18.07 skráði aðeins röð, ekkert viðhengi).
    if (opts.endurgera) {
      for (var i = 0; i < gomul254.length; i++) {
        try { if (CompanyAttachments.delete) await CompanyAttachments.delete(coId, gomul254[i]); } catch (e) { console.warn('[233] eyða 254-viðhengi', e && e.message); }
      }
      if (skrad.gamalt && SB && SB.storage && skrad.gamalt !== 'samningar/' + meta.path) {
        try { await SB.storage.from('samningar').remove([String(skrad.gamalt).replace(/^samningar\//, '')]); } catch (e) { console.warn('[233] eyða 254-skrá', e && e.message); }
      }
    }
    // Skjalaröðin er orðin til (skraRod beið eftir brúnni) → Skjöl & viðhengi (199) endurteiknar sig. Áður sendi enginn
    // atburð héðan: upphleðslan sendir attachment-year-changed ÁÐUR en röðin verður til, svo spjaldið teiknaðist of snemma
    // og reikningurinn sást ekki fyrr en eftir refresh (Verkefnalisti ea8d2008, 29.10.2026).
    try { document.dispatchEvent(new CustomEvent('customer-doc-written')); } catch (_) {}
    return meta;
  }

  // 30.09.2026 (Agnar: „að rétt format af nefningu skjala haldist … save as pdf
  // með réttum nöfnum"). KANÓNÍSKA SKRÁARNAFNIÐ BJÓ HÉR INNI og enginn annar
  // komst í það — þess vegna fundu SJÖ aðrir staðir upp sitt eigið snið:
  //   176 „Uttektarskyrsla.pdf" (ekkert nafn)   ·  190 „<nafn> - úttektarskýrsla <ár>"
  //   240 [nafn, R-nr]                           ·  254 „Reikningur <nr>.pdf"
  //   273/386 [nafn, kt, ár, tegund]             ·  275 „Tilboð - <nafn> - <dags>"
  //   94  heiti útfyllta skjalsins
  //
  // Sniðið hér er ekki tilviljun: `#<fyrirtaeki_id>` aftast gerir lesaranum í
  // Bakenda kleift að tengja skjalið BEINT á réttan stað í stað þess að giska á
  // heimilisfang. Þess vegna er það þetta snið sem á að ráða.
  //
  // Nafnið er nú aðgengilegt öllum án nýrrar skráar og án aukinnar hleðslu.
  // audit-skjalanofn.cjs vaktar að ný smíði bætist ekki við fram hjá því.
  window.Skjalanafn = {
    buaTil: docName,          // (nafn, kt, ár, hali, fyrirtaeki_id) -> "... .pdf"
    ktStrik: fmtKtDash,
    // Hreinsun sem ALLIR þurfa: skástrik í skráarnafni brýtur geymsluslóðina
    // (sjá audit-skraarnofn-dags — dagsetning má aldrei bera / í skráarnafni).
    hreinsa: function (s) { return String(s == null ? '' : s).replace(/[\/:*?"<>|]/g, '_').replace(/\s+/g, ' ').trim(); },
  };

  window.UttektInvoicePdf = { saveForSale: saveForSale, buildInvoiceBlob: buildInvoiceBlob, kaupandi: kaupandi };
  console.log('[patch-233] úttekt invoice PDF auto-save installed');
})();
