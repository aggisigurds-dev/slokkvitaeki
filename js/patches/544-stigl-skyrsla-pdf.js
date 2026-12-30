/* === 544 — YFIRFERÐ STIGLEIÐSLU VERÐUR AÐ PDF-SKÝRSLU SEM KÚNNINN SÉR — 30.11.2026 ==================================
 *
 * Agnar 30.11.2026: „síðan vantar eitthvað skýrsluform líka". Yfirferð MEÐ skoðunardegi í stigleiðsluforminu (543) verður að PDF
 * (jsPDF, vektor — sama leið og 541) í `samningar/stigleidsla-skyrslur/<fid>/<ár>_<slembi>.pdf`. Skýrsluröðin sem 543 skrifar
 * (customer_documents, doc_type 'stigleidsla', found_by 'vinnuform-543') ber storage_path og Þjónustugáttin (gatt.cjs REPORT_TYPES)
 * sýnir hana kúnnanum sem „Stigleiðsla" með PDF-hlekk um /api/gatt-doc (undirrituð skammlíf slóð, eignarhaldsprófuð).
 *
 * KÚNNINN SÉR ÞETTA: nafn skoðunarmanns, athugasemdir og nóta fara með. Ómetinn liður prentast „Ekki metið" — aldrei sem í lagi;
 * „Á ekki við" er eigin niðurstaða. Þrýstiprófun prentast AÐEINS við 5 ára yfirferð og aðeins gildin sem skráð voru (auður reitur
 * prentast „—"): prófunarþrýstingur, tími og leyfilegt þrýstifall eru ekki fastsett í kóðanum (óstaðfest úr HMS-leiðbeiningu 9.8.5).
 *
 * Verkfærin (jsPDF, merki, Latin-1-texti, branding, slembi) koma úr 541 (UdaSkyrslaPdf.tol) — eitt eintak, ekki afrit. Vanti 541
 * kastar vista() og 543 vistar röðina án slóðar („skjal vantar" í gáttinni) með viðvörun.
 * audit-skraarnofn-dags: skráarnafnið ber aðeins árið + slembi, aldrei dagsetningu.
 *
 * Hreinu föllin efni() og teikna(doc, e, logo) eru prófuð í test/stigl-skyrsla.test.cjs með gervi-doc.
 * Public: window.StiglSkyrslaPdf = { efni, teikna, html, bua, vista, eyda, slod, erOkkarSlod, BUCKET, FOLDER }.
 * ================================================================================================================ */
(() => {
  if (window.__st544) return;
  window.__st544 = true;

  const BUCKET = 'samningar', FOLDER = 'stigleidsla-skyrslur';
  const NIDURSTADA = { ok: 'Í lagi', ath: 'Athugasemd', na: 'Á ekki við', '': 'Ekki metið' };
  const NID = { ok: 'Í LAGI', ath: 'ATHUGASEMDIR - ÚRBÓTA ÞÖRF', onothaef: 'ÓNOTHÆF', '': 'EKKI SKRÁÐ' };
  const TEGUND = { thurr: 'Þurr stigleiðsla', blaut: 'Blaut stigleiðsla', '': 'óskráð' };
  const MAN = ['janúar', 'febrúar', 'mars', 'apríl', 'maí', 'júní', 'júlí', 'ágúst', 'september', 'október', 'nóvember', 'desember'];

  const SB = () => (window.DB && window.DB.sb) || null;
  const TOL = () => (window.UdaSkyrslaPdf && UdaSkyrslaPdf.tol) || null;
  const dmy = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; };
  const txt = (s) => {
    s = String(s == null ? '' : s);
    const t = TOL(); if (t && t.txt) return t.txt(s);
    if (window.PdfTexti && PdfTexti.texti) return PdfTexti.texti(s);
    return s.replace(/[„“”]/g, '"').replace(/[−–—]/g, '-').replace(/[^\n\x20-\xff]/g, '');
  };
  const branding = () => { const t = TOL(); return (t && t.branding) ? t.branding() : { felag: 'Brunahólf Slökkvitæki ehf.', heimili: '', simi: '', netfang: '', kt: '' }; };
  const eda = (v) => { v = String(v == null ? '' : v).trim(); return v || '—'; };

  /* ── EFNI (hreint) ──────────────────────────────────────────────────────────────────────────────────────── */
  // rod = skýrsluröðin úr 543.skjalRod (doc_date, customer_name, skyrsla_vidbot { k, teg, madur, atridi, uttok, prof?, nid, urbot, afrit, nota, kerfi })
  // ctx = { co: { nafn, heimilisfang, postnumer }, atridi: [[lykill, flokkur, heiti, regla] …], manudur: skoðunarmánuður 1–12, br: branding }
  function efni(rod, ctx) {
    ctx = ctx || {};
    const v = (rod && rod.skyrsla_vidbot) || {}, co = ctx.co || {}, br = ctx.br || branding(), k = v.kerfi || {};
    const listi = Array.isArray(ctx.atridi) ? ctx.atridi : [];
    const atr = v.atridi && typeof v.atridi === 'object' ? v.atridi : {};
    const lidir = listi.map((a) => { const st = ['ok', 'ath', 'na'].includes(atr[a[0]]) ? atr[a[0]] : ''; return { flokkur: a[1], heiti: a[2], st, texti: NIDURSTADA[st] }; });
    const nOk = lidir.filter((l) => l.st === 'ok').length, nAth = lidir.filter((l) => l.st === 'ath').length, nNa = lidir.filter((l) => l.st === 'na').length, nEkki = lidir.filter((l) => l.st === '').length;
    const uttok = (Array.isArray(v.uttok) ? v.uttok : []).map((u) => { const st = u && (u.v === 'ok' || u.v === 'ath') ? u.v : ''; return { stadur: String((u && u.st) || '').trim() || '(ómerkt úttak)', st, texti: NIDURSTADA[st], nota: String((u && u.nota) || '').trim() }; });
    const fimm = v.teg === '5ara';
    const Y = String(v.k || rod.doc_date || '').slice(0, 4);
    const heim = String(co.heimilisfang || '').trim(), pnr = String(co.postnumer || '').trim();
    const heimili = [heim, pnr && !(heim && heim.indexOf(pnr) >= 0) ? pnr : ''].filter(Boolean).join(', ');
    const lysing = [TEGUND[k.tegund || ''] !== 'óskráð' ? TEGUND[k.tegund] : '', k.fjoldi != null && isFinite(+k.fjoldi) && +k.fjoldi > 0 ? (+k.fjoldi) + ' stk' : '', k.tengi ? 'tengi ' + k.tengi : ''].filter(Boolean).join(' · ');
    const p = fimm && v.prof && typeof v.prof === 'object' ? v.prof : null;
    const naestAr = /^\d{4}$/.test(Y) ? (+Y + 1) : null;
    const m = +ctx.manudur >= 1 && +ctx.manudur <= 12 ? MAN[+ctx.manudur - 1] : '';
    const samantekt = [nOk + ' af ' + lidir.length + ' atriðum í lagi', nAth ? nAth + ' með athugasemd' : '', nNa ? nNa + ' á ekki við' : '', nEkki ? nEkki + ' ekki metið' : '',
      uttok.length ? uttok.length + ' úttök' + (uttok.some((u) => u.st === 'ath') ? ' (' + uttok.filter((u) => u.st === 'ath').length + ' með athugasemd)' : '') : ''].filter(Boolean).join(' · ');
    return {
      titill: 'YFIRFERÐ STIGLEIÐSLU', undir: fimm ? '5 ÁRA YFIRFERÐ MEÐ ÞRÝSTIPRÓFUN' : 'ÁRLEG YFIRFERÐ OG ÞJÓNUSTA',
      ar: Y, tegund: fimm ? '5 ára yfirferð' : 'Árleg yfirferð',
      vinstri: [['VIÐSKIPTAVINUR', co.nafn || rod.customer_name || ''], ['HEIMILISFANG', heimili], ['STIGLEIÐSLA', lysing || 'óskráð'], ['INNTAK OG TÆMING', eda(k.inntak)]],
      haegri: [['Dags. yfirferðar', dmy(rod.doc_date)], ['Skoðunarmaður', eda(v.madur)], ['Þrýstingur á skilti', k.thrystingur ? k.thrystingur + ' bör' : 'óskráð'],
        ['Síðasta þrýstiprófun', k.sidasta_prof ? dmy(k.sidasta_prof) : 'óskráð'], ['Næsta yfirferð', naestAr ? (m ? m + ' ' : '') + naestAr : '—'], ['Þjónustuaðili', br.felag]],
      lidir, nOk, nAth, nNa, nEkki, uttok, samantekt,
      prof: p ? [['Prófunarþrýstingur', p.thr ? p.thr + ' bör' : '—'], ['Tími', p.timi ? p.timi + ' klst.' : '—'], ['Þrýstingur í upphafi', p.upphaf ? p.upphaf + ' bör' : '—'], ['Þrýstingur í lok', p.lok ? p.lok + ' bör' : '—'],
        ['Leki á samskeytum', p.leki === 'ja' ? 'Já' + (p.hvar ? ': ' + p.hvar : '') : (p.leki === 'nei' ? 'Nei' : '—')], ['Pípulagningameistari', eda(p.pipari)]] : null,
      nid: NID[v.nid] ? v.nid : '', nidTexti: NID[NID[v.nid] ? v.nid : ''],
      urbot: v.urbot ? dmy(v.urbot) : '', afrit: v.afrit === true,
      ath: lidir.filter((l) => l.st === 'ath').map((l) => l.heiti).concat(uttok.filter((u) => u.st === 'ath' || u.nota).map((u) => 'Úttak ' + u.stadur + (u.nota ? ': ' + u.nota : ''))),
      nota: String(v.nota || '').trim(),
      fyrirvari: 'Yfirferðin tekur mið af byggingarreglugerð nr. 112/2012, gr. 9.8.5 og 9.8.7, og leiðbeiningum HMS við gr. 9.8.5. Liður merktur „Ekki metið" var ekki skoðaður í þessari heimsókn. Athugasemd kallar á úrbætur. Viðgerðir og varahlutir eru ekki innifalin.',
      undirskrift: [['Skoðunarmaður', v.madur || ''], ['Móttekið af hálfu eiganda', ''], ['Dagsetning', dmy(rod.doc_date)]],
      felag: br.felag,
      fotur: [br.felag, br.heimili, br.simi ? 'sími ' + br.simi : '', br.netfang].filter(Boolean).join(' · '),
    };
  }

  /* ── TEIKNING (jsPDF, pt, A4) ───────────────────────────────────────────────────────────────────────────── */
  function teikna(doc, e, logo) {
    const W = 595.28, H = 841.89, M = 34, GAP = 14, LINE = [154, 163, 176], GRAY = [85, 85, 85], MESS = [122, 77, 14], GRAENT = [22, 120, 63], RAUTT = [168, 48, 24];
    const f = (st, sz, col) => { doc.setFont('helvetica', st || 'normal'); doc.setFontSize(sz || 9); doc.setTextColor.apply(doc, col || [0, 0, 0]); };
    const T = (s, x, y, o) => { s = txt(s); if (s) doc.text(s, x, y, o); };
    const kassi = (x, y, w, hh, fill) => { doc.setDrawColor.apply(doc, LINE); doc.setLineWidth(0.6); if (fill) { doc.setFillColor.apply(doc, fill); doc.rect(x, y, w, hh, 'FD'); } else doc.rect(x, y, w, hh, 'S'); };
    const passa = (t, w) => { t = txt(t); if (doc.getTextWidth(t) <= w) return t; while (t.length > 1 && doc.getTextWidth(t + '...') > w) t = t.slice(0, -1); return t + '...'; };
    const hopur = (t, x, y) => { f('bolditalic', 10); T(t, x, y); doc.setDrawColor(0, 0, 0); doc.setLineWidth(0.6); doc.line(x, y + 1.5, x + doc.getTextWidth(txt(t)), y + 1.5); };
    const litur = (st) => st === 'ok' ? GRAENT : st === 'ath' ? RAUTT : GRAY;
    const NEDST = H - 44;   // fótur byrjar hér
    let y = M;
    const rymi = (h) => { if (y + h > NEDST) { doc.addPage(); y = M; return true; } return false; };

    // haus: ár og tegund vinstra megin, titill í miðju, merki hægra megin
    kassi(M, y, 118, 36); f('normal', 6.5, GRAY); T('Yfirferð', M + 4, y + 9); f('bold', 12); T(e.ar, M + 4, y + 23); f('normal', 7, GRAY); T(passa(e.tegund, 110), M + 4, y + 32);
    f('bold', 15); T(e.titill, W / 2, y + 15, { align: 'center' }); f('bold', 9.5, MESS); T(e.undir, W / 2, y + 30, { align: 'center' });
    if (logo) { const lh = 44, lw = Math.min(130, lh * logo.w / logo.h); try { doc.addImage(logo.url, logo.snid || 'PNG', W - M - lw, y - 3, lw, lw * logo.h / logo.w); } catch (_) {} }
    else { f('bold', 11); T(e.felag, W - M, y + 20, { align: 'right' }); }
    y += 46;

    // tveir kassar: staðurinn og stigleiðslan · lykilatriði yfirferðarinnar
    const hw = (W - 2 * M - GAP) / 2, HK = 98;
    kassi(M, y, hw, HK);
    e.vinstri.forEach((r, i) => { f('normal', 6, GRAY); T(r[0], M + 6, y + 10 + i * 23); f('normal', 9); T(passa(r[1], hw - 14), M + 8, y + 20 + i * 23); });
    const hx = M + hw + GAP, rh = HK / e.haegri.length;
    e.haegri.forEach((r, i) => {
      const ry = y + i * rh; kassi(hx, ry, hw * 0.46, rh, [246, 241, 231]); kassi(hx + hw * 0.46, ry, hw * 0.54, rh);
      f('bold', 6.4); T(String(r[0]).toUpperCase(), hx + 4, ry + rh / 2 + 2.5); f('normal', 8.6); T(passa(r[1], hw * 0.54 - 8), hx + hw * 0.46 + 4, ry + rh / 2 + 3);
    });
    y += HK + 14;

    // skoðunaratriðin (flokkuð)
    hopur('Skoðunaratriði', M, y); y += 6;
    const tw = W - 2 * M, c1 = tw * 0.74, c2 = tw - c1, RH = 13.5, hh = 15;
    kassi(M, y, c1, hh, [238, 241, 245]); kassi(M + c1, y, c2, hh, [238, 241, 245]);
    f('bold', 6.3); T('ATRIÐI', M + 4, y + 10); T('NIÐURSTAÐA', M + c1 + c2 / 2, y + 10, { align: 'center' });
    y += hh;
    let fl = '';
    e.lidir.forEach((l, i) => {
      if (l.flokkur !== fl) { fl = l.flokkur; rymi(RH * 2); kassi(M, y, tw, 11, [246, 241, 231]); f('bold', 6.4, MESS); T(String(fl).toUpperCase(), M + 4, y + 8); y += 11; }
      rymi(RH);
      kassi(M, y, c1, RH); kassi(M + c1, y, c2, RH);
      f('normal', 8.2); T((i + 1) + '.  ' + passa(l.heiti, c1 - 24), M + 4, y + RH / 2 + 3);
      f('bold', 8.2, litur(l.st)); T(l.texti, M + c1 + c2 / 2, y + RH / 2 + 3, { align: 'center' });
      y += RH;
    });
    y += 10;

    // úttök á hæðum
    if (e.uttok.length) {
      rymi(40 + RH);
      hopur('Úttök á hæðum', M, y); y += 6;
      const u1 = tw * 0.30, u2 = tw * 0.16, u3 = tw - u1 - u2;
      kassi(M, y, u1, hh, [238, 241, 245]); kassi(M + u1, y, u2, hh, [238, 241, 245]); kassi(M + u1 + u2, y, u3, hh, [238, 241, 245]);
      f('bold', 6.3); T('HÆÐ / STIGAHÚS', M + 4, y + 10); T('NIÐURSTAÐA', M + u1 + u2 / 2, y + 10, { align: 'center' }); T('ATHUGASEMD', M + u1 + u2 + 4, y + 10);
      y += hh;
      e.uttok.forEach((u) => {
        rymi(RH);
        kassi(M, y, u1, RH); kassi(M + u1, y, u2, RH); kassi(M + u1 + u2, y, u3, RH);
        f('normal', 8.2); T(passa(u.stadur, u1 - 8), M + 4, y + RH / 2 + 3);
        f('bold', 8.2, litur(u.st)); T(u.texti, M + u1 + u2 / 2, y + RH / 2 + 3, { align: 'center' });
        f('normal', 8.2); T(passa(u.nota, u3 - 8), M + u1 + u2 + 4, y + RH / 2 + 3);
        y += RH;
      });
      f('italic', 6.8, GRAY); y += 9; T('Metið á hverju úttaki: til staðar og aðgengilegt, slöngutengi og pakkning, loki lokaður og liðugur, lok með keðju, merking, skápur og lás.', M, y);
      y += 10;
    }

    // þrýstiprófun (aðeins 5 ára yfirferð)
    if (e.prof) {
      const PH = 15, ph = Math.ceil(e.prof.length / 2) * PH;
      rymi(ph + 30);
      hopur('Þrýstiprófun', M, y); y += 6;
      e.prof.forEach((r, i) => {
        const px = M + (i % 2) * (tw / 2), py = y + Math.floor(i / 2) * PH;
        kassi(px, py, tw / 2 * 0.44, PH, [246, 241, 231]); kassi(px + tw / 2 * 0.44, py, tw / 2 * 0.56, PH);
        f('bold', 6.4); T(String(r[0]).toUpperCase(), px + 4, py + 10); f('normal', 8.6); T(passa(r[1], tw / 2 * 0.56 - 8), px + tw / 2 * 0.44 + 4, py + 10.5);
      });
      y += ph + 10;
    }

    // niðurstaða
    rymi(46);
    kassi(M, y, tw, 30, e.nid === 'ok' ? [232, 245, 236] : e.nid ? [250, 234, 230] : [238, 241, 245]);
    f('bold', 7, GRAY); T('NIÐURSTAÐA YFIRFERÐAR', M + 8, y + 11);
    f('bold', 12, e.nid === 'ok' ? GRAENT : e.nid ? RAUTT : GRAY); T(e.nidTexti, M + 8, y + 24);
    f('normal', 8.4); const hl = [e.urbot ? 'Úrbótum lokið fyrir: ' + e.urbot : '', e.afrit ? 'Afrit sent slökkviliði' : ''].filter(Boolean);
    hl.forEach((s, i) => T(s, W - M - 8, y + (hl.length === 1 ? 19 : 13 + i * 11), { align: 'right' }));
    y += 39;
    f('bold', 8.6, MESS); T(e.samantekt, M, y); y += 15;

    // athugasemdir / úrbætur
    f('normal', 9);
    const aw = tw - 24;
    const athL = e.ath.map((h) => doc.splitTextToSize(txt('• ' + h), aw));
    const notaL = e.nota ? doc.splitTextToSize(txt(e.nota), aw) : [];
    const bh = Math.max(40, 22 + athL.reduce((a, l) => a + l.length * 11.5 + 2, 0) + (notaL.length ? notaL.length * 11.5 + 16 : 0));
    rymi(Math.min(bh, 200) + 24);
    hopur('Athugasemdir og úrbætur', M, y); y += 6;
    kassi(M, y, tw, bh);
    let ay = y + 15;
    if (!e.ath.length && !e.nota) { f('normal', 9, GRAY); T('Engar athugasemdir skráðar.', M + 12, ay); }
    else {
      if (e.ath.length) { f('bold', 9); T('Athugasemd við:', M + 12, ay); ay += 13; f('normal', 9); athL.forEach((l) => { doc.text(l, M + 12, ay); ay += l.length * 11.5 + 2; }); ay += 4; }
      if (e.nota) { f('bold', 9); T('Nóta skoðunarmanns:', M + 12, ay); ay += 13; f('normal', 9); doc.text(notaL, M + 12, ay); }
    }
    y += bh + 9;
    rymi(24);
    f('italic', 7.2, GRAY); const fl2 = doc.splitTextToSize(txt(e.fyrirvari), tw); doc.text(fl2, M, y); y += fl2.length * 9;

    // undirskriftir + fótur neðst á síðustu síðu
    // 03.12.2026: undirskriftarmynd skoðunarmanns (541 tol → 168 UttektUndirritun) situr á línunni og þarf þá 34 pt fyrir ofan hana.
    const ut = TOL() || {}, um = !!(ut.hefurUndirskrift && ut.hefurUndirskrift((e.undirskrift[0] || [])[1])), ub = um ? 44 : 30;
    if (y + ub > H - 56) { doc.addPage(); y = M; }   // sy + 19 (F.h.-línan) verður að sitja ofan við fótlínuna í H - 30
    const sy = Math.max(y + ub, H - 78), sw = (tw - 40) / 3;
    e.undirskrift.forEach((r, i) => {
      const sx = M + i * (sw + 20);
      const mynd = um && r[0] === 'Skoðunarmaður' && ut.teiknaUndirskrift(doc, r[1], sx, sw, sy);
      if (!mynd) { f('normal', 10); T(passa(r[1], sw), sx + sw / 2, sy - 4, { align: 'center' }); }
      doc.setDrawColor(0, 0, 0); doc.setLineWidth(0.7); doc.line(sx, sy, sx + sw, sy);
      f('normal', 7.2, GRAY); T(mynd ? r[0] + ':' : r[0], sx, sy + 9);
      if (mynd) { const lw = doc.getTextWidth(txt(r[0] + ':')) + 4; f('normal', 8.2); T(passa(r[1], sw - lw), sx + lw, sy + 9); }
    });
    f('bold', 7.8); T('F.h. ' + e.felag, M, sy + 19);
    doc.setDrawColor.apply(doc, LINE); doc.setLineWidth(0.6); doc.line(M, H - 30, W - M, H - 30);
    f('normal', 7.2, GRAY); T(e.fotur, W / 2, H - 20, { align: 'center' });
    return doc;
  }

  // Gamla leiðin (jsPDF, vektor): óbreytt síðan 30.11.2026 og varaleið nýja útlitsins hér að neðan.
  async function buaGamla(e) {
    const t = TOL(); if (!t || !t.ensureJsPdf) throw new Error('PDF-verkfærin (541) eru ekki hlaðin');
    await t.ensureJsPdf();
    const logo = await t.logoData();
    const doc = new window.jspdf.jsPDF({ unit: 'pt', format: 'a4' });
    teikna(doc, e, logo);
    return doc.output('blob');
  }

  /* ── NÝJA ÚTLITIÐ (604 Skjalasnið) — 30.12.2026 ─────────────────────────────────────────────────────────── */
  // Agnar 30.12.2026: „fyndu kanski öll skjöl, skjalagerð í kerfinu og samræmdu útlitið á þeim öllum". Skýrslan er sett upp sem HTML í
  // sniðinu úr SAMA efnishlut (efni) og teikna() notar, með sameiginlegu sniðverkfærunum í 541 (tol.snid), og 602 teiknar hana í PDF.
  // Gamli teiknarinn tekur við þegar sniðið vantar, neyðarrofinn er á eða smíðin/teikningin bregst: 543 vistaði annars röðina án skjals.
  // Röðunin fylgir efninu: stutt efni stendur hlið við hlið eins og á prufusíðunni; langt efni (mörg úttök, löng nóta) fer í kort í fullri
  // breidd með töfluna beint undir hausnum, því 604 skiptir aðeins slíkum kortum milli síðna og kort hærra en síða felldi teikninguna.
  const UTTAK_SKYRING = 'Metið á hverju úttaki: til staðar og aðgengilegt, slöngutengi og pakkning, loki lokaður og liðugur, lok með keðju, merking, skápur og lás.';
  function html(e) {
    const t = TOL(), K = t && t.snid, S = window.Skjalasnid;
    if (!K || !S || !S.skjal) throw new Error('Skjalasnið (604) eða sniðverkfærin í 541 eru ekki hlaðin');
    const h = S.esc, u = e.undirskrift || [], nafn = ((e.vinstri || [])[0] || [])[1] || '';
    S.nytt();
    // Gátlistinn: flokksheitið stendur í HVERRI línu en sést aðeins í fyrstu línu flokksins og í efstu línu töflunnar. Samfellt hólf
    // (rowspan) slitnaði þegar taflan skiptist milli síðna; svona ber framhaldssíðan flokksheitið sjálf.
    let fl = null;
    const gatlisti = '<table class="tf tt ks-tt"><colgroup><col style="width:146px"><col><col style="width:118px"></colgroup>' +
      '<thead><tr><th></th><th>Atriði</th><th>Niðurstaða</th></tr></thead><tbody>' + e.lidir.map((l, i) => {
        const nyr = l.flokkur !== fl; fl = l.flokkur;
        return '<tr' + (nyr ? ' class="ks-f1"' : '') + '><td class="ks-fl"><span>' + h(l.flokkur) + '</span></td><td class="ks-a">' + h((i + 1) + '. ' + l.heiti) + '</td><td>' + K.nid(l).h + '</td></tr>';
      }).join('') + '</tbody></table>';
    const kGat = S.kort('Skoðunaratriði', gatlisti);
    // Úttök og þrýstiprófun hlið við hlið meðan úttakataflan er stutt; annars hvort í sínu korti í fullri breidd.
    const notur = e.uttok.reduce((a, x) => a + String(x.nota || '').length, 0);
    const hlid = !!(e.uttok.length && e.prof && e.uttok.length <= 12 && notur <= 400);
    const kUtt = e.uttok.length ? S.kort('Úttök á hæðum', S.tafla(['Hæð / stigahús', 'Niðurstaða', 'Athugasemd'], e.uttok.map((x) => [x.stadur, K.nid(x), x.nota || '']),
      { kl: 'tt ks-tt', breiddir: hlid ? ['', '104px', '150px'] : ['34%', '132px', ''] }) + '<div class="sm ks-sm">' + h(UTTAK_SKYRING) + '</div>') : '';
    const kProf = e.prof ? S.kort('Þrýstiprófun', S.reitir(e.prof, hlid)) : '';
    // Niðurstaðan: rauð nema „Í LAGI" (hak) og „EKKI SKRÁÐ" (dauft); úrbótadagur og afrit aðeins þegar þau eru skráð, eins og í teikna().
    const nidKl = e.nid === 'ok' ? 'ks-ok' : (e.nid ? 'ek' : 'ks-da');
    const kNid = S.kort('Niðurstaða yfirferðar', '<div class="ks-nid"><b class="' + nidKl + '">' + (e.nid === 'ok' ? K.hak() : '') + h(e.nidTexti) + '</b>' +
      (e.urbot ? '<span>' + h('Úrbótum lokið fyrir: ' + e.urbot) + '</span>' : '') + (e.afrit ? '<span>Afrit sent slökkviliði</span>' : '') + '</div><div class="ks-sam">' + h(e.samantekt) + '</div>');
    const kAth = K.athKort(S, 'Athugasemdir og úrbætur', e);
    const efniH = S.adilar(K.adili(e), K.vidskiptavinur(e)) +
      '<div class="kort">' + S.reitir(e.haegri) + '</div>' + kGat +
      (hlid ? '<div class="tvo" style="grid-template-columns:1.35fr 1fr">' + kUtt + kProf + '</div>' : kUtt + kProf) +
      (K.thyngd(e) <= 14 ? '<div class="tvo" style="align-items:stretch">' + kNid + kAth + '</div>' : kNid + kAth) +
      K.undir(u.map((r) => ({ texti: r[0], nafn: r[1], mynd: r[0] === 'Skoðunarmaður' ? K.undirskriftMynd(r[1]) : '' })), 'F.h. ' + e.felag) +
      S.athugasemd(e.fyrirvari);
    return S.skjal({ titill: [K.setning(e.titill), nafn, e.ar].filter(Boolean).join(' — '), css: K.css,
      sidur: [S.sida({ heiti: 'Yfirferð stigleiðslu', pilla: K.gildi(e.haegri, 'Dags. yfirferðar'), eb: K.setning(e.undir), titill: K.setning(e.titill),
        haegri: 'Yfirferð <b>' + h(e.ar) + '</b>' + h(e.tegund), efni: efniH })] });
  }
  // audkenni: staður og ár fyrir atvikaskrána (vista sendir fid); annars nafn og ár úr efninu.
  async function bua(e, audkenni) {
    const t = TOL(); if (!t || !t.ensureJsPdf) throw new Error('PDF-verkfærin (541) eru ekki hlaðin');
    if (!t.snid || !t.snid.pdfEdaGamla) return buaGamla(e);   // eldra 541 í skyndiminni vafrans: gamla leiðin stendur
    return t.snid.pdfEdaGamla('stigleiðsluskýrsla', audkenni || [((e.vinstri || [])[0] || [])[1], e.ar].filter(Boolean).join(' '), () => html(e), () => buaGamla(e));
  }

  /* ── GEYMSLAN ──────────────────────────────────────────────────────────────────────────────────────────── */
  const forskeyti = (fid) => BUCKET + '/' + FOLDER + '/' + (+fid) + '/';
  const erOkkarSlod = (sp, fid) => !!(fid && String(sp || '').indexOf(forskeyti(fid)) === 0 && String(sp).length > forskeyti(fid).length);
  // PDF → bucket. Skilar storage_path (með bucket fremst). Kastar bregðist eitthvað — 543 vistar þá röðina án slóðar.
  async function vista(fid, rod, ctx) {
    const sb = SB(); if (!sb || !sb.storage) throw new Error('ekkert samband við geymsluna');
    const t = TOL(); if (!t || !t.slembi) throw new Error('PDF-verkfærin (541) eru ekki hlaðin');
    const k = String((ctx && ctx.k) || (rod && rod.skyrsla_vidbot && rod.skyrsla_vidbot.k) || '').replace(/[^0-9A-Za-z-]/g, '');
    if (!k) throw new Error('ár vantar');
    const blob = await bua(efni(rod, ctx), 'fid ' + (+fid) + ' ' + k);
    const path = FOLDER + '/' + (+fid) + '/' + k + '_' + t.slembi() + '.pdf';
    const up = await sb.storage.from(BUCKET).upload(path, blob, { contentType: 'application/pdf', upsert: false });
    if (up.error) throw up.error;
    return BUCKET + '/' + path;
  }
  // Fjarlægir skrá — AÐEINS undir eigin forskeyti þessa staðar. Kastar aldrei.
  async function eyda(sp, fid) {
    if (!erOkkarSlod(sp, fid)) return false;
    const sb = SB(); if (!sb || !sb.storage) return false;
    try { const r = await sb.storage.from(BUCKET).remove([String(sp).slice(BUCKET.length + 1)]); if (r.error) throw r.error; return true; }
    catch (e) { console.warn('[544] eyða', (e && e.message) || e); return false; }
  }
  function slod(sp) {
    const base = String(window.SUPABASE_URL || '').replace(/\/+$/, ''), s = String(sp || '').replace(/^\/+/, ''), i = s.indexOf('/');
    if (!base || i < 1) return '';
    return base + '/storage/v1/object/public/' + s.slice(0, i) + '/' + s.slice(i + 1).split('/').map(encodeURIComponent).join('/');
  }

  window.StiglSkyrslaPdf = { efni, teikna, html, bua, vista, eyda, slod, erOkkarSlod, BUCKET, FOLDER, version: '544' };
  console.log('[patch-544] stigleiðsluskýrsla sem PDF');
})();
