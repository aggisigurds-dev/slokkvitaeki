/* === 541 — ÚÐAKERFISSKOÐUN VERÐUR AÐ PDF-SKÝRSLU SEM KÚNNINN SÉR — 29.11.2026 =====================================
 *
 * Agnar 29.11.2026: „Myndi kannski teljast vera ársfjórðungsskýrslur" · „Jubb prófaðu að setja upp slíkt".
 *
 * HVAÐ: skoðun MEÐ skoðunardegi í 💦-vinnuforminu (539) verður að einnar síðu PDF (jsPDF, vektor — sama leið og 386/273/168,
 * EKKI html2canvas). Skráin fer í bucket `samningar/udakerfi-skyrslur/<fid>/<tímabil>_<slembi>.pdf` og skýrsluröðin sem 539 skrifar
 * (customer_documents, doc_type 'vatnsudakerfi', found_by 'vinnuform-539') fær storage_path. Þjónustugáttin (gatt.cjs REPORT_TYPES)
 * sýnir röðina kúnnanum sem „Úðaslökkvikerfi" með PDF-hlekk um /api/gatt-doc — undirrituð skammlíf slóð, eignarhaldsprófuð.
 *
 * KÚNNINN SÉR ÞETTA. Allar 8 gáttirnar eru opnar (ekkert lykilorð), svo vistun með degi birtir skýrsluna strax: nafn skoðunarmanns
 * og nótan fara með. Ómetinn liður prentast „Ekki metið" — aldrei sem í lagi. Gátlistinn er enn drög (539), svo skýrslan ber enga
 * staðla-vottun, aðeins „gátlisti þjónustuaðila".
 *
 * SLÓÐIN BER SLEMBIHLUTA (16 hex): repóið er opið, svo fid + tímabil úr appinu mega ekki duga til að smíða slóð á skýrslu — sama vörn
 * og tímastimpillinn í 386/233. Fatið `samningar` er samt opið til lesturs (samn_read) eins og fyrir allar aðrar skýrslur og reikninga
 * þar; kúnninn fær sína skýrslu um gatt-doc (undirrituð, eignarhaldsprófuð), aldrei þessa slóð. Eldra PDF sama tímabils er fjarlægt
 * EFTIR að nýja er komið upp og röðin uppfærð, og aðeins undir eigin forskeyti (erOkkarSlod); skrifist röðin ekki fjarlægir 539 nýja
 * PDF-ið strax (ekkert munaðarlaust skjal með nafni kúnnans). Dagur hreinsaður → 539 eyðir röðinni og kallar eyda() á skrána.
 *
 * BREGÐIST PDF-ið (jsPDF hleðst ekki, upphal mistekst): 539 vistar skoðunina og röðina samt með storage_path = null — gáttin sýnir
 * þá „skjal vantar", aldrei gamalt skjal með gömlu efni — og notandinn fær viðvörun; næsta vistun á tímabilinu reynir aftur.
 *
 * LETUR: Helvetica (Latin-1). Hver strengur fer um PdfTexti.texti (233) svo enginn falli í UTF-16 (gallaða letrið 17.11.2026).
 * HEITI FÉLAGS, heimilisfang, sími, netfang: AppSettings.branding — aldrei fastskrifað (386 ber úrelt heimilisfang).
 * audit-skraarnofn-dags: skráarnafnið ber aðeins tímabilslykil + slembi, aldrei dagsetningu.
 *
 * Hreinu föllin efni() og teikna(doc, e, logo) eru prófuð í test/uda-skyrsla-pdf.test.cjs með gervi-doc.
 * Public: window.UdaSkyrslaPdf = { efni, teikna, bua, vista, eyda, slod, erOkkarSlod, BUCKET, FOLDER }.
 * ================================================================================================================ */
(() => {
  if (window.__ud541) return;
  window.__ud541 = true;

  const BUCKET = 'samningar', FOLDER = 'udakerfi-skyrslur';
  const LOGO = '/img/brunaholf-logo.png';
  const JSPDF_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
  const TIDNI_TXT = { 1: 'árlega (1 × á ári)', 2: 'hálfsárslega (2 × á ári)', 4: 'ársfjórðungslega (4 × á ári)', 12: 'mánaðarlega (12 × á ári)' };   // stutt — reiturinn er 14 stafa breiður í pt
  const NIDURSTADA = { ok: 'Í lagi', ath: 'Athugasemd', '': 'Ekki metið' };

  const SB = () => (window.DB && window.DB.sb) || null;
  const AS = () => window.AppSettings;
  const dmy = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; };
  // Latin-1-öruggur texti: 233 (PdfTexti) varpar tákn utan mengisins; varaleið heldur Latin-1 og fellir annað
  const txt = (s) => {
    s = String(s == null ? '' : s);
    if (window.PdfTexti && PdfTexti.texti) return PdfTexti.texti(s);
    return s.replace(/₂/g, '2').replace(/[−–—]/g, '-').replace(/[^\n\x20-\xff]/g, '');
  };
  function branding() {
    let b = {}; try { b = (AS() && AS().path && AS().path('branding')) || {}; } catch (_) { b = {}; }
    const felag = String(b.company_name || '').trim() || 'Brunahólf Slökkvitæki ehf.';
    const heimili = [b.address1, b.address2].map((x) => String(x || '').trim()).filter(Boolean).join(', ');
    return { felag, heimili, simi: String(b.phone || '').trim(), netfang: String(b.email || '').trim(), kt: String(b.kennitala || '').trim() };
  }

  /* ── EFNI (hreint) ──────────────────────────────────────────────────────────────────────────────────────── */
  // rod = skýrsluröðin úr 539.skjalRod (doc_date, customer_name, skyrsla_vidbot { k, tidni, einingar, madur, atridi, nota })
  // ctx = { co: { nafn, heimilisfang, postnumer }, tb: { heiti, man, fra, til }, atridi: [[lykill, heiti] …], kerfi: athugasemd stadur_kerfi, br: branding }
  function efni(rod, ctx) {
    ctx = ctx || {};
    const v = (rod && rod.skyrsla_vidbot) || {}, co = ctx.co || {}, tb = ctx.tb || {}, br = ctx.br || branding();
    const listi = Array.isArray(ctx.atridi) ? ctx.atridi : [];
    const atr = v.atridi && typeof v.atridi === 'object' ? v.atridi : {};
    const lidir = listi.map((a) => { const st = atr[a[0]] === 'ok' ? 'ok' : atr[a[0]] === 'ath' ? 'ath' : ''; return { heiti: a[1], st, texti: NIDURSTADA[st] }; });
    const nOk = lidir.filter((l) => l.st === 'ok').length, nAth = lidir.filter((l) => l.st === 'ath').length, nEkki = lidir.filter((l) => l.st === '').length;
    const tidni = [1, 2, 4, 12].includes(+v.tidni) ? +v.tidni : 4;
    const Y = String(v.k || rod.doc_date || '').slice(0, 4);
    const samantekt = [nOk + ' af ' + lidir.length + ' atriðum í lagi', nAth ? nAth + ' með athugasemd' : '', nEkki ? nEkki + ' ekki metið' : ''].filter(Boolean).join(' · ');
    // póstnúmer aðeins sé það ekki þegar í heimilisfanginu („Langamýri 22a, 210 Garðabær" + „210" var tvítekning, mælt 29.11)
    const heim = String(co.heimilisfang || '').trim(), pnr = String(co.postnumer || '').trim();
    const pnrRod = pnr && !(heim && heim.indexOf(pnr) >= 0) ? [['PÓSTNÚMER OG STAÐUR', pnr]] : [];
    return {
      titill: tidni === 4 ? 'ÁRSFJÓRÐUNGSSKÝRSLA' : 'SKOÐUNARSKÝRSLA', undir: 'ÚÐASLÖKKVIKERFIS',
      timabil: tb.heiti || v.k || '', timabilBil: tb.man ? tb.man + ' ' + Y : '',
      vinstri: [['VIÐSKIPTAVINUR', co.nafn || rod.customer_name || ''], ['HEIMILISFANG', heim]].concat(pnrRod, [['KERFI', ctx.kerfi || 'Vatnsúðakerfi (úðaslökkvikerfi)']]),
      haegri: [['Dags. skoðunar', dmy(rod.doc_date)], ['Skoðunarmaður', v.madur || '—'], ['Tíðni skoðana', TIDNI_TXT[tidni] || (tidni + ' × á ári')],
        ['Einingar (úðastútar)', v.einingar != null && v.einingar !== '' && isFinite(+v.einingar) ? String(+v.einingar) : 'óskráð'], ['Þjónustuaðili', br.felag]],
      lidir, nOk, nAth, nEkki, samantekt,
      ath: lidir.filter((l) => l.st === 'ath').map((l) => l.heiti),
      nota: String(v.nota || '').trim(),
      fyrirvari: 'Skoðunin fylgir gátlista þjónustuaðila fyrir reglubundna skoðun úðaslökkvikerfa. Liður merktur „Ekki metið" var ekki skoðaður í þessari heimsókn. Athugasemd kallar á úrbætur.',
      undirskrift: [['Staður', ''], ['Dagsetning', dmy(rod.doc_date)], ['Skoðunarmaður', v.madur || '']],
      felag: br.felag,
      fotur: [br.felag, br.heimili, br.simi ? 'sími ' + br.simi : '', br.netfang].filter(Boolean).join(' · '),
    };
  }

  /* ── TEIKNING (jsPDF, pt, A4) ───────────────────────────────────────────────────────────────────────────── */
  // 03.12.2026: undirskriftarmynd skoðunarmanns (sama mynd og úttektarskýrslan, 168 UttektUndirritun) situr á undirskriftarlínunni;
  // nafnið fer þá undir línuna. Engin mynd skráð á nafnið → nafnið eitt á línunni, eins og áður. 544 notar sömu föll (tol).
  const hefurUndirskrift = (nafn) => { try { const u = window.UttektUndirritun; return !!(u && u.fyrir && u.fyrir(nafn)); } catch (_) { return false; } };
  const teiknaUndirskrift = (doc, nafn, x, w, lineY, h) => { try { const u = window.UttektUndirritun; return !!(u && u.teiknaPdf && u.teiknaPdf(doc, nafn, x, w, lineY, h || 34)); } catch (_) { return false; } };

  function teikna(doc, e, logo) {
    const W = 595.28, H = 841.89, M = 34, GAP = 14, LINE = [154, 163, 176], GRAY = [85, 85, 85], BLATT = [23, 106, 158];
    const f = (st, sz, col) => { doc.setFont('helvetica', st || 'normal'); doc.setFontSize(sz || 9); doc.setTextColor.apply(doc, col || [0, 0, 0]); };
    const T = (s, x, y, o) => { s = txt(s); if (s) doc.text(s, x, y, o); };
    const kassi = (x, y, w, hh, fill) => { doc.setDrawColor.apply(doc, LINE); doc.setLineWidth(0.6); if (fill) { doc.setFillColor.apply(doc, fill); doc.rect(x, y, w, hh, 'FD'); } else doc.rect(x, y, w, hh, 'S'); };
    const passa = (t, w) => { t = txt(t); if (doc.getTextWidth(t) <= w) return t; while (t.length > 1 && doc.getTextWidth(t + '...') > w) t = t.slice(0, -1); return t + '...'; };
    const hopur = (t, x, y) => { f('bolditalic', 10); T(t, x, y); doc.setDrawColor(0, 0, 0); doc.setLineWidth(0.6); doc.line(x, y + 1.5, x + doc.getTextWidth(txt(t)), y + 1.5); };

    // haus: tímabil vinstra megin, titill í miðju, merki hægra megin
    let y = M;
    kassi(M, y, 118, 36); f('normal', 6.5, GRAY); T('Tímabil', M + 4, y + 9); f('bold', 10); T(passa(e.timabil, 110), M + 4, y + 22); f('normal', 7, GRAY); T(passa(e.timabilBil, 110), M + 4, y + 31);
    f('bold', 15); T(e.titill, W / 2, y + 15, { align: 'center' }); T(e.undir, W / 2, y + 32, { align: 'center' });
    if (logo) { const lh = 44, lw = Math.min(130, lh * logo.w / logo.h); try { doc.addImage(logo.url, logo.snid || 'PNG', W - M - lw, y - 3, lw, lw * logo.h / logo.w); } catch (_) {} }
    else { f('bold', 11); T(e.felag, W - M, y + 20, { align: 'right' }); }
    y += 50;

    // tveir kassar: viðskiptavinur · lykiltölur skoðunarinnar
    const hw = (W - 2 * M - GAP) / 2, HK = 102;
    kassi(M, y, hw, HK);
    e.vinstri.forEach((r, i) => { f('normal', 6, GRAY); T(r[0], M + 6, y + 10 + i * 24); f('normal', 9); T(passa(r[1], hw - 14), M + 8, y + 20 + i * 24); });
    const hx = M + hw + GAP, rh = HK / e.haegri.length;
    e.haegri.forEach((r, i) => {
      const ry = y + i * rh; kassi(hx, ry, hw * 0.46, rh, [232, 241, 250]); kassi(hx + hw * 0.46, ry, hw * 0.54, rh);
      f('bold', 6.6); T(String(r[0]).toUpperCase(), hx + 4, ry + rh / 2 + 2.5); f('normal', 8.8); T(passa(r[1], hw * 0.54 - 8), hx + hw * 0.46 + 4, ry + rh / 2 + 3);
    });
    y += HK + 18;

    // skoðunaratriðin
    hopur('Skoðunaratriði', M, y); y += 6;
    const tw = W - 2 * M, c1 = tw * 0.66, c2 = tw - c1, RH = 16.5, hh = 20;
    kassi(M, y, c1, hh, [238, 241, 245]); kassi(M + c1, y, c2, hh, [238, 241, 245]);
    f('bold', 6.3); T('ATRIÐI', M + 4, y + 12.5); T('NIÐURSTAÐA', M + c1 + c2 / 2, y + 12.5, { align: 'center' });
    y += hh;
    e.lidir.forEach((l, i) => {
      kassi(M, y, c1, RH); kassi(M + c1, y, c2, RH);
      f('normal', 8.4); T((i + 1) + '.  ' + passa(l.heiti, c1 - 22), M + 4, y + RH / 2 + 3);
      f('bold', 8.4, l.st === 'ok' ? [22, 120, 63] : l.st === 'ath' ? [168, 48, 24] : GRAY); T(l.texti, M + c1 + c2 / 2, y + RH / 2 + 3, { align: 'center' });
      y += RH;
    });
    y += 12; f('bold', 9.5, BLATT); T(e.samantekt, M, y); y += 16;

    // athugasemdir / úrbætur
    f('normal', 9);
    const aw = W - 2 * M - 24;
    const athL = e.ath.map((h) => doc.splitTextToSize(txt('• ' + h), aw));
    const notaL = e.nota ? doc.splitTextToSize(txt(e.nota), aw) : [];
    const bh = Math.max(64, 30 + athL.reduce((a, l) => a + l.length * 11.5 + 2, 0) + (notaL.length ? notaL.length * 11.5 + 14 : 14));
    if (y + bh + 120 > H) { doc.addPage(); y = M; }
    hopur('Athugasemdir / úrbætur', M, y); y += 6;
    kassi(M, y, W - 2 * M, bh);
    let ay = y + 15;
    if (!e.ath.length && !e.nota) { f('normal', 9, GRAY); T('Engar athugasemdir skráðar.', M + 12, ay); }
    else {
      if (e.ath.length) { f('bold', 9); T('Athugasemd við:', M + 12, ay); ay += 13; f('normal', 9); athL.forEach((l) => { doc.text(l, M + 12, ay); ay += l.length * 11.5 + 2; }); ay += 4; }
      if (e.nota) { f('bold', 9); T('Nóta skoðunarmanns:', M + 12, ay); ay += 13; f('normal', 9); doc.text(notaL, M + 12, ay); }
    }
    y += bh + 10;
    f('italic', 7.3, GRAY); doc.text(doc.splitTextToSize(txt(e.fyrirvari), W - 2 * M), M, y);

    // undirskrift + fótur neðst á síðustu síðu
    const sy = Math.max(y + 56, H - 78), sw = (W - 2 * M - 40) / 3.4;
    const sx = [M, M + sw + 20, M + 2 * sw + 40], swd = [sw, sw, W - M - (M + 2 * sw + 40)];
    e.undirskrift.forEach((r, i) => {
      const mynd = r[0] === 'Skoðunarmaður' && teiknaUndirskrift(doc, r[1], sx[i], swd[i], sy);
      if (!mynd) { f('normal', 10); T(passa(r[1], swd[i]), sx[i] + swd[i] / 2, sy - 4, { align: 'center' }); }
      doc.setDrawColor(0, 0, 0); doc.setLineWidth(0.7); doc.line(sx[i], sy, sx[i] + swd[i], sy);
      f('normal', 7.2, GRAY); T(mynd ? r[0] + ':' : r[0], sx[i], sy + 9);
      if (mynd) { const lw = doc.getTextWidth(txt(r[0] + ':')) + 4; f('normal', 8.2); T(passa(r[1], swd[i] - lw), sx[i] + lw, sy + 9); }
    });
    f('bold', 7.8); T('F.h. ' + e.felag, sx[2], sy + 19);
    doc.setDrawColor.apply(doc, LINE); doc.setLineWidth(0.6); doc.line(M, H - 30, W - M, H - 30);
    f('normal', 7.2, GRAY); T(e.fotur, W / 2, H - 20, { align: 'center' });
    return doc;
  }

  /* ── jsPDF, merki, blob ────────────────────────────────────────────────────────────────────────────────── */
  function ensureJsPdf() {
    if (window.jspdf && window.jspdf.jsPDF) return Promise.resolve();
    return new Promise((res, rej) => {
      const sc = document.createElement('script');
      sc.src = JSPDF_CDN;
      sc.onload = () => (window.jspdf && window.jspdf.jsPDF) ? res() : rej(new Error('jsPDF hlóðst ekki.'));
      sc.onerror = () => rej(new Error('jsPDF hlóðst ekki.'));
      document.head.appendChild(sc);
    });
  }
  let _logo = null;
  function logoData() {
    if (_logo) return Promise.resolve(_logo);
    return fetch(LOGO).then((r) => { if (!r.ok) throw new Error('logo'); return r.blob(); })
      .then((b) => new Promise((res, rej) => {
        const fr = new FileReader();
        fr.onload = () => { const im = new Image(); im.onload = () => {
          try {
            const bw = 420, bh = Math.round(bw * im.height / im.width), cv = document.createElement('canvas'); cv.width = bw; cv.height = bh;
            const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, bw, bh); cx.drawImage(im, 0, 0, bw, bh);
            _logo = { url: cv.toDataURL('image/jpeg', 0.88), w: bw, h: bh, snid: 'JPEG' };
          } catch (_) { _logo = { url: fr.result, w: im.width, h: im.height, snid: 'PNG' }; }
          res(_logo); }; im.onerror = rej; im.src = fr.result; };
        fr.onerror = rej; fr.readAsDataURL(b);
      })).catch(() => null);
  }
  async function bua(e) {
    await ensureJsPdf();
    const logo = await logoData();
    const doc = new window.jspdf.jsPDF({ unit: 'pt', format: 'a4' });
    teikna(doc, e, logo);
    return doc.output('blob');
  }

  /* ── GEYMSLAN ──────────────────────────────────────────────────────────────────────────────────────────── */
  const forskeyti = (fid) => BUCKET + '/' + FOLDER + '/' + (+fid) + '/';
  const erOkkarSlod = (sp, fid) => !!(fid && String(sp || '').indexOf(forskeyti(fid)) === 0 && String(sp).length > forskeyti(fid).length);
  function slembi() {
    const a = new Uint8Array(8);
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(a); else for (let i = 0; i < 8; i++) a[i] = Math.floor(Math.random() * 256);
    return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  // PDF → bucket. Skilar storage_path (með bucket fremst, eins og 233/386). Kastar bregðist eitthvað — 539 vistar þá röðina án slóðar.
  async function vista(fid, rod, ctx) {
    const sb = SB(); if (!sb || !sb.storage) throw new Error('ekkert samband við geymsluna');
    const k = String((ctx && ctx.k) || (rod && rod.skyrsla_vidbot && rod.skyrsla_vidbot.k) || '').replace(/[^0-9A-Za-z-]/g, '');
    if (!k) throw new Error('tímabil vantar');
    const blob = await bua(efni(rod, ctx));
    const path = FOLDER + '/' + (+fid) + '/' + k + '_' + slembi() + '.pdf';
    const up = await sb.storage.from(BUCKET).upload(path, blob, { contentType: 'application/pdf', upsert: false });
    if (up.error) throw up.error;
    return BUCKET + '/' + path;
  }
  // Fjarlægir skrá — AÐEINS undir eigin forskeyti þessa staðar. Kastar aldrei (gömul skrá sem situr eftir er minna mál en stopp).
  async function eyda(sp, fid) {
    if (!erOkkarSlod(sp, fid)) return false;
    const sb = SB(); if (!sb || !sb.storage) return false;
    try { const r = await sb.storage.from(BUCKET).remove([String(sp).slice(BUCKET.length + 1)]); if (r.error) throw r.error; return true; }
    catch (e) { console.warn('[541] eyða', (e && e.message) || e); return false; }
  }
  // Opinber slóð (fatið er opið) fyrir starfsfólk í appinu — kúnninn fær undirritaða slóð um gatt-doc, ekki þessa.
  function slod(sp) {
    const base = String(window.SUPABASE_URL || '').replace(/\/+$/, ''), s = String(sp || '').replace(/^\/+/, ''), i = s.indexOf('/');
    if (!base || i < 1) return '';
    return base + '/storage/v1/object/public/' + s.slice(0, i) + '/' + s.slice(i + 1).split('/').map(encodeURIComponent).join('/');
  }

  // tol: sameiginleg verkfæri fyrir aðrar skýrslur úr vinnuformum (544 stigleiðsla) — jsPDF, merki, Latin-1-texti, branding, slembi
  window.UdaSkyrslaPdf = { efni, teikna, bua, vista, eyda, slod, erOkkarSlod, BUCKET, FOLDER, tol: { ensureJsPdf, logoData, txt, branding, slembi, dmy, hefurUndirskrift, teiknaUndirskrift }, version: '541' };
  console.log('[patch-541] úðakerfisskýrsla sem PDF');
})();
