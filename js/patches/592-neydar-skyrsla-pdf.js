/* === 592 — SKOÐUN NEYÐARLÝSINGAR VERÐUR AÐ PDF-SKÝRSLU SEM KÚNNINN SÉR — 27.12.2026 ================================
 *
 * Uppsetningin fylgir skjali Agnars 27.12.2026 („Eftirlits- og viðhaldsskýrsla neyðarlýsingar — samantekt per hæð/svæði“): grunnupplýsingar ·
 * viðmið · samantekt per hæð · frávik · athugasemdir · niðurstaða og undirritun — og myndirnar aftast. Tvennt í viðmiðum skjalsins var leiðrétt
 * eftir frumtexta (byggingarreglugerð 9.4.12, 4. tl.; ÍST EN 1838): kveiking er 50 % birta á 5 sek. og full á 60 sek., og 5 lux á við
 * tröppur, stigahús, slökkvibúnað og handboða — ekki dyr almennt.
 *
 * Ekkert er fullyrt um próf sem ekki voru gerð: tómur reitur prentast „ekki prófað“ og „Kerfi uppfyllir kröfur“ kemur aðeins þegar
 * skyrsla_vidbot.profun === 'full' (591 profun()). Verkfærin (jsPDF, merki, texti, undirskrift, slembi) koma úr 541 (UdaSkyrslaPdf.tol).
 * Public: window.NeydarSkyrslaPdf = { efni, teikna, html, bua, vista, eyda, slod, erOkkarSlod, BUCKET, FOLDER }.
 *
 * 30.12.2026: skýrslan fær útlit samninganna (604 Skjalasnið). html(e) smíðar skjalið úr SAMA efni()-hlut og teikna(), og bua() teiknar
 * PDF úr því. teikna() stendur óbreytt sem varaleið: vanti 604, sé neyðarrofinn á (app_settings.skjalasnid.gamalt) eða bregðist
 * teikningin kemur gamla jsPDF-skýrslan og atvikið fer í logProblem. Vistunin stoppar aldrei á útlitinu.
 * ================================================================================================================ */
(() => {
  if (window.__ne592) return;
  window.__ne592 = true;

  const BUCKET = 'samningar', FOLDER = 'neydarlysing-skyrslur';
  const TEG = { stok: 'Stök ljós', midlaegt: 'Miðlægt', baedi: 'Stök ljós og miðlægt' };
  const SB = () => (window.DB && window.DB.sb) || null;
  const TOL = () => (window.UdaSkyrslaPdf && UdaSkyrslaPdf.tol) || null;
  const dmy = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; };
  const txt = (s) => { const t = TOL(); return t && t.txt ? t.txt(String(s == null ? '' : s)) : String(s == null ? '' : s).replace(/[„“”]/g, '"').replace(/[−–—]/g, '-').replace(/[^\n\x20-\xff]/g, ''); };
  const branding = () => { const t = TOL(); return t && t.branding ? t.branding() : { felag: 'Brunahólf Slökkvitæki ehf.', heimili: '', simi: '', netfang: '' }; };
  const eda = (v) => String(v == null ? '' : v).trim() || '—';

  /* ── EFNI (hreint) ──────────────────────────────────────────────────────────────────────────────────────── */
  function efni(rod, ctx) {
    ctx = ctx || {};
    const v = (rod && rod.skyrsla_vidbot) || {}, co = ctx.co || {}, br = ctx.br || branding(), k = v.kerfi || {};
    const heim = String(co.heimilisfang || '').trim(), pnr = String(co.postnumer || '').trim();
    const sv = Array.isArray(v.svaedi) ? v.svaedi : [], fr = Array.isArray(v.fravik) ? v.fravik : [];
    const prof = (n, fj) => n == null ? 'ekki prófað' : n + ' / ' + (fj == null ? '—' : fj);
    const full = v.profun === 'full';
    return {
      titill: 'SKOÐUNARSKÝRSLA NEYÐARLÝSINGAR',
      undir: (v.profun === 'sjon' || !v.profun ? 'Sjónræn ástandsyfirferð' : 'Reglubundið eftirlit') + ', samantekt eftir hæðum og svæðum. Byggingarreglugerð 112/2012, gr. 9.4.12.',
      grunnur: [['Heiti byggingar', eda(co.nafn || rod.customer_name)], ['Dagsetning skoðunar', dmy(rod.doc_date)], ['Heimilisfang', eda([heim, pnr && heim.indexOf(pnr) < 0 ? pnr : ''].filter(Boolean).join(', '))], ['Teikninganúmer', eda(k.teikning)],
        ['Tegund kerfis', TEG[k.tegund] || 'óskráð'], ['Fjöldi ljósa alls', String(v.ljos_alls || 0)], ['Skoðunaraðili', eda(v.madur)], ['Fyrirtæki / löggilding', br.felag + (k.loggilding ? ' / ' + k.loggilding : '')]],
      vidmid: ['Kveiking: 50 % birta innan 5 sekúndna og full birta innan 60 sekúndna frá straumrofi. Lágmarksending 60 mínútur.',
        'Birta: 1 lux í miðlínu flóttaleiðar, 5 lux í tröppum, stigahúsum og við slökkvibúnað og handboða, 0,5 lux í opnum rýmum yfir 60 m².'],
      svaedi: sv.map((x) => [String(x.st || '').trim() || '(ónefnt svæði)', x.fj == null ? '—' : String(x.fj), prof(x.kv, x.fj), prof(x.m60, x.fj), x.lux ? x.lux + ' lux' : 'ekki mælt', x.v === 'ok' ? 'Í lagi' : x.v === 'ath' ? 'Frávik' : 'Ekki metið']),
      alls: v.ljos_alls || 0,
      fravik: fr.map((x) => [eda(x.nr), eda(x.st), eda(x.lys), x.lokid ? dmy(x.lokid) : 'Ólokið']),
      nota: String(v.nota || '').trim(),
      nid: v.nid === 'ok' || v.nid === 'ath' ? v.nid : '',
      nidTexti: v.nid === 'ath' ? 'ÞARFNAST ÚRBÓTA' : v.nid === 'ok' ? (full ? 'KERFI UPPFYLLIR KRÖFUR' : 'ENGIN FRÁVIK VIÐ SJÓNSKOÐUN') : 'EKKI SKRÁÐ',
      fyrirvari: (full ? '' : 'Skoðunin var sjónræn ástandsyfirferð nema þar sem prófun er skráð. „Ekki prófað“ og „ekki mælt“ merkir að próf eða ljósmæling fór ekki fram á svæðinu. ') +
        'Viðgerðir, varahlutir og rafhlöðuskipti eru ekki innifalin. Skýrslan kemur ekki í stað staðfestingar rafvirkjameistara til slökkviliðs. Hana skal varðveita í öryggis- og viðhaldsbók byggingar ásamt teikningum af neyðarlýsingu.',
      myndir: (ctx.myndir || []).filter((m) => m && m.url),
      felag: br.felag, madur: v.madur || '',
      fotur: [br.felag, br.heimili, br.simi ? 'sími ' + br.simi : '', br.netfang].filter(Boolean).join(' · '),
    };
  }
  // Slóðir + myndatexti í þeirri röð sem þær birtast í skýrslunni
  function myndalisti(rod) {
    const v = (rod && rod.skyrsla_vidbot) || {}, L = [];
    (v.svaedi || []).forEach((x) => (x.myndir || []).forEach((p) => L.push([p, x.st || 'Svæði'])));
    (v.fravik || []).forEach((x) => (x.myndir || []).forEach((p) => L.push([p, 'Frávik ' + [x.nr, x.st].filter(Boolean).join(', ')])));
    (v.myndir || []).forEach((p) => L.push([p, 'Almenn mynd']));
    return L;
  }

  /* ── TEIKNING (jsPDF, pt, A4) ───────────────────────────────────────────────────────────────────────────── */
  function teikna(doc, e, logo) {
    const W = 595.28, H = 841.89, M = 36, TW = W - 2 * M, NEDST = H - 42;
    const BL = [30, 58, 138], LJ = [239, 246, 255], LINA = [190, 203, 220], GRAR = [75, 85, 99], GR = [22, 112, 58], RA = [168, 48, 24], HAUS = [241, 244, 249];
    let y = M;
    const f = (st, sz, c) => { doc.setFont('helvetica', st); doc.setFontSize(sz); doc.setTextColor.apply(doc, c || [17, 24, 39]); };
    const T = (s, x, yy, o) => { s = txt(s); if (s) doc.text(s, x, yy, o); };
    const kassi = (x, yy, w, h, fill) => { doc.setDrawColor.apply(doc, LINA); doc.setLineWidth(0.6); if (fill) { doc.setFillColor.apply(doc, fill); doc.rect(x, yy, w, h, 'FD'); } else doc.rect(x, yy, w, h, 'S'); };
    const rymi = (h) => { if (y + h > NEDST) { doc.addPage(); y = M; return true; } return false; };
    const kafli = (t, h) => { rymi(24 + (h || 30)); doc.setFillColor.apply(doc, LJ); doc.rect(M, y, TW, 18, 'F'); doc.setFillColor.apply(doc, BL); doc.rect(M, y, 3, 18, 'F'); f('bold', 11, BL); T(t, M + 9, y + 12.8); y += 23; };
    // tafla sem brýtur texta í reitum og endurtekur hausinn á nýrri síðu
    const tafla = (hausar, breidd, linur, litur) => {
      const b = breidd.map((x) => x * TW);
      const haus = () => { let x = M; hausar.forEach((h, i) => { kassi(x, y, b[i], 18, HAUS); f('bold', 8); T(h, i ? x + b[i] / 2 : x + 5, y + 12, i ? { align: 'center' } : undefined); x += b[i]; }); y += 18; };
      haus();
      linur.forEach((r) => {
        f('normal', 9); const br = r.map((c, i) => doc.splitTextToSize(txt(c), b[i] - 10)), h = Math.max.apply(null, br.map((x) => x.length)) * 11 + 7;
        if (rymi(h)) haus();
        let x = M; br.forEach((c, i) => { kassi(x, y, b[i], h); const l = litur && litur(r, i); f(l ? 'bold' : 'normal', 9, l || undefined); doc.text(c, i ? x + b[i] / 2 : x + 5, y + 12, i ? { align: 'center' } : undefined); x += b[i]; });
        y += h;
      });
    };

    if (logo) { const lh = 34, lw = Math.min(110, lh * logo.w / logo.h); try { doc.addImage(logo.url, logo.snid || 'PNG', W - M - lw, y - 6, lw, lw * logo.h / logo.w); } catch (_) {} }
    f('bold', 15, BL); T(e.titill, M, y + 13); f('normal', 8.4, GRAR); T(e.undir, M, y + 28);
    doc.setDrawColor.apply(doc, BL); doc.setLineWidth(1.4); doc.line(M, y + 36, W - M, y + 36); y += 46;

    kafli('1. Grunnupplýsingar');
    for (let i = 0; i < e.grunnur.length; i += 2) {
      const par = [e.grunnur[i], e.grunnur[i + 1]]; f('normal', 9);
      const br = par.map((p) => doc.splitTextToSize(txt(p[1]), TW * 0.3 - 10)), h = Math.max(br[0].length, br[1].length) * 11 + 7;
      par.forEach((p, j) => { const x = M + j * TW / 2; kassi(x, y, TW * 0.2, h, HAUS); kassi(x + TW * 0.2, y, TW * 0.3, h); f('bold', 8.2, GRAR); T(p[0], x + 5, y + 12); f('normal', 9); doc.text(br[j], x + TW * 0.2 + 5, y + 12); });
      y += h;
    }
    y += 8; f('normal', 8.2);
    const vl = [].concat.apply([], e.vidmid.map((s) => doc.splitTextToSize(txt('• ' + s), TW - 14))), vh = vl.length * 10.5 + 20;
    kassi(M, y, TW, vh, [249, 250, 252]); f('bold', 8.2); T('Viðmið um virkni og birtustig (byggingarreglugerð og ÍST EN 1838)', M + 7, y + 11); f('normal', 8.2); doc.text(vl, M + 7, y + 22); y += vh + 10;

    kafli('2. Samantekt eftir hæðum og svæðum', 40);
    if (e.svaedi.length) { tafla(['Hæð / svæði', 'Fjöldi ljósa', 'Kveiking í lagi', '60 mín. í lagi', 'Lægsta birta', 'Staða'], [0.3, 0.12, 0.15, 0.15, 0.14, 0.14], e.svaedi, (r, i) => i === 5 ? (r[5] === 'Í lagi' ? GR : r[5] === 'Frávik' ? RA : GRAR) : null); y += 13; f('bold', 9.5); T('Ljós alls: ' + e.alls, M, y); y += 12; }
    else { f('normal', 9, GRAR); T('Engin svæði skráð.', M, y + 9); y += 20; }

    kafli('3. Frávik og bilanir', 40);
    if (e.fravik.length) { tafla(['Ljósnúmer', 'Nákvæm staðsetning', 'Lýsing', 'Úrbótum lokið'], [0.14, 0.28, 0.42, 0.16], e.fravik, (r, i) => i === 3 ? (r[3] === 'Ólokið' ? RA : GR) : null); y += 10; }
    else { f('normal', 9, GRAR); T('Engin frávik skráð.', M, y + 9); y += 20; }

    kafli('4. Almennar athugasemdir');
    f('normal', 9); doc.splitTextToSize(txt(e.nota || 'Engar athugasemdir skráðar.'), TW).forEach((l) => { rymi(12); f('normal', 9); doc.text(l, M, y + 9); y += 11.5; }); y += 10;

    const ut = TOL() || {}, um = !!(ut.hefurUndirskrift && ut.hefurUndirskrift(e.madur));
    f('italic', 7.6, GRAR); const fl = doc.splitTextToSize(txt(e.fyrirvari), TW);
    kafli('5. Niðurstaða og undirritun', 44 + fl.length * 9.5 + 76);
    kassi(M, y, TW, 26, e.nid === 'ok' ? [232, 245, 236] : e.nid ? [252, 236, 231] : HAUS);
    f('bold', 8.5, GRAR); T('Niðurstaða', M + 7, y + 16.5); f('bold', 12, e.nid === 'ok' ? GR : e.nid ? RA : GRAR); T(e.nidTexti, M + 80, y + 17.5); y += 36;
    f('italic', 7.6, GRAR); doc.text(fl, M, y + 6); y += fl.length * 9.5 + 50;
    const sw = (TW - 30) / 2;
    [['Undirskrift skoðunaraðila', e.madur], ['Móttekið af eiganda / umsjónaraðila', '']].forEach((r, i) => {
      const x = M + i * (sw + 30), mynd = !i && um && ut.teiknaUndirskrift(doc, r[1], x, sw, y);
      if (!mynd && r[1]) { f('normal', 10); T(r[1], x + sw / 2, y - 4, { align: 'center' }); }
      doc.setDrawColor(0, 0, 0); doc.setLineWidth(0.7); doc.line(x, y, x + sw, y); f('normal', 7.8, GRAR); T(r[0] + (mynd ? ': ' + r[1] : ''), x, y + 10);
    });
    y += 24;

    // myndir: tvær í röð, hæð eftir hlutföllum
    if (e.myndir.length) {
      const bw = (TW - 14) / 2, bh = 178;
      kafli('Myndir', bh + 22);
      for (let i = 0; i < e.myndir.length; i += 2) {
        rymi(bh + 20);
        [e.myndir[i], e.myndir[i + 1]].forEach((m, j) => {
          if (!m) return;
          const s = Math.min(bw / m.w, bh / m.h), w = m.w * s, h = m.h * s, x = M + j * (bw + 14);
          kassi(x, y, bw, bh, [247, 249, 251]); try { doc.addImage(m.url, 'JPEG', x + (bw - w) / 2, y + (bh - h) / 2, w, h); } catch (_) {}
          f('normal', 8.4, GRAR); T(doc.splitTextToSize(txt('Mynd ' + (i + j + 1) + ': ' + m.texti), bw)[0], x, y + bh + 11);
        });
        y += bh + 20;
      }
    }
    const n = doc.getNumberOfPages ? doc.getNumberOfPages() : 1;
    for (let i = 1; i <= n; i++) { if (doc.setPage) doc.setPage(i); doc.setDrawColor.apply(doc, LINA); doc.setLineWidth(0.6); doc.line(M, H - 32, W - M, H - 32); f('normal', 7.4, GRAR); T(e.fotur, M, H - 21); T(i + ' / ' + n, W - M, H - 21, { align: 'right' }); }
    return doc;
  }

  /* ── NÝJA ÚTLITIÐ (604 Skjalasnið) — 30.12.2026 ───────────────────────────────────────────────────────────
   * Sömu orð, tölur og skilyrði og teikna() prentar. Sniðið skiptir sjálft í síður: töflur á línumörkum með hausinn endurtekinn,
   * myndirnar tvær og tvær (þess vegna eru þær línur í töflu). Enginn lesari les texta úr þessu PDF (leitað í báðum repóum
   * 30.12.2026), svo textalagið er það venjulega. */
  const SN = () => window.Skjalasnid || null;
  const snidVirkt = () => { try { const s = SN(); return !!(s && s.virkt && s.virkt()); } catch (_) { return false; } };
  const NE_CSS = '.ne-g{color:#6b7a95}' +
    '.tf.ne-m td{width:50%;padding:calc(6px + 3px*var(--k)) 8px;border-bottom:0}.tf.ne-m td:first-child{padding-left:16px}.tf.ne-m td:last-child{padding-right:16px}' +
    '.ne-mk{height:228px;display:flex;align-items:center;justify-content:center;background:#f6faff;border:1px solid #d6e0ef;border-radius:7px;overflow:hidden}' +
    '.ne-mk img{display:block;max-width:100%;max-height:100%}.ne-mt{padding-top:4px;font-size:11.5px;line-height:1.35;color:#4a5b7a;overflow-wrap:anywhere}';
  // Reitirnir fjórir sem standa í aðilakortunum efst; allt annað í grunnupplýsingum fer í reitagrindina, líka reitur sem bætist við síðar
  const I_ADILUM = ['Fyrirtæki / löggilding', 'Skoðunaraðili', 'Heiti byggingar', 'Heimilisfang'];
  function html(e) {
    const N = SN(), h = N.esc, g = {};
    (e.grunnur || []).forEach((p) => { g[p[0]] = p[1]; });
    const bygging = g['Heiti byggingar'] || '—', dags = g['Dagsetning skoðunar'] || '';
    // undirtitillinn er tvær setningar: sú seinni (reglugerðin) fer í eigin línu eins og á prufusíðunni
    const u = String(e.undir || ''), ui = u.indexOf('. ');
    const litur = (s) => s === 'Frávik' ? ' class="ek"' : s === 'Ekki metið' ? ' class="ne-g"' : '';
    const myndir = e.myndir || [], mrod = [];
    for (let i = 0; i < myndir.length; i += 2) {
      mrod.push('<tr class="ne-mr">' + [myndir[i], myndir[i + 1]].map((m, j) => !m ? '<td></td>' :
        // aðeins data-slóðir: teiknarinn sækir ekkert af netinu og mynd sem vantar skilur eftir reitinn og textann, eins og í gömlu skýrslunni
        '<td><div class="ne-mk">' + (/^data:image\//.test(String(m.url)) ? '<img src="' + h(m.url) + '" alt="">' : '') + '</div><div class="ne-mt">' + h('Mynd ' + (i + j + 1) + ': ' + m.texti) + '</div></td>').join('') + '</tr>');
    }
    let mynd = ''; try { const U = window.UttektUndirritun; mynd = (U && U.fyrir && e.madur && U.fyrir(e.madur)) || ''; } catch (_) { mynd = ''; }   // sama uppfletting og 541 hefurUndirskrift
    N.nytt();
    const efniHtml =
      N.adilar({ eb: 'Fyrirtæki / löggilding', nafn: g['Fyrirtæki / löggilding'] || e.felag || '', linur: ['Skoðunaraðili: ' + (g['Skoðunaraðili'] || '—')] },
        { eb: 'Heiti byggingar', nafn: bygging, linur: ['Heimilisfang: ' + (g['Heimilisfang'] || '—')] }) +
      N.kort('Grunnupplýsingar', N.reitir((e.grunnur || []).filter((p) => I_ADILUM.indexOf(p[0]) < 0).map((p) => [p[0], p[1] || '–'])) +
        '<div class="vi"><b>Viðmið um virkni og birtustig (byggingarreglugerð og ÍST EN 1838)</b>' + (e.vidmid || []).map(h).join('<br>') + '</div>') +
      N.kort('Samantekt eftir hæðum og svæðum', (e.svaedi || []).length
        ? N.tafla(['Hæð / svæði', ['Fjöldi ljósa', 'c'], ['Kveiking í lagi', 'c'], ['60 mín. í lagi', 'c'], ['Lægsta birta', 'c'], ['Staða', 'c']],
          e.svaedi.map((r) => [{ h: '<b>' + h(r[0]) + '</b>' }, r[1], r[2], r[3], r[4], { h: '<b' + litur(r[5]) + '>' + h(r[5]) + '</b>' }])
            .concat([{ kl: 'al', c: ['Ljós alls', { h: '<b>' + h(e.alls) + '</b>' }, '', '', '', ''] }]),
          { kl: 'tt', breiddir: ['', '84px', '100px', '94px', '90px', '92px'] })
        : N.texti('Engin svæði skráð.')) +
      N.kort('Frávik og bilanir', (e.fravik || []).length
        ? N.tafla(['Ljósnúmer', 'Nákvæm staðsetning', 'Lýsing', ['Úrbótum lokið', 'c']],
          e.fravik.map((r) => [{ h: '<b>' + h(r[0]) + '</b>' }, r[1], r[2], { h: '<b' + (r[3] === 'Ólokið' ? ' class="ek"' : '') + '>' + h(r[3]) + '</b>' }]),
          { kl: 'tt', breiddir: ['104px', '190px', '', '112px'] })
        : N.texti('Engin frávik skráð.')) +
      N.kort('Almennar athugasemdir', N.texti(e.nota || 'Engar athugasemdir skráðar.')) +
      N.kort('Niðurstaða og undirritun', '<div class="ns"><span>Niðurstaða</span><b' + (e.nid === 'ok' ? '' : e.nid ? ' class="ek"' : ' class="ne-g"') + '>' + h(e.nidTexti) + '</b></div><div class="sm">' + h(e.fyrirvari) + '</div>') +
      N.undirskrift([{ texti: 'Undirskrift skoðunaraðila', nafn: e.madur || '', mynd }, { texti: 'Móttekið af eiganda / umsjónaraðila' }]) +
      (mrod.length ? N.kort('Myndir', '<table class="tf ne-m"><tbody>' + mrod.join('') + '</tbody></table>', { nr: false }) : '') +
      (e.fotur ? N.athugasemd(e.fotur) : '');
    return N.skjal({
      titill: 'Skoðunarskýrsla neyðarlýsingar' + (bygging !== '—' ? ' — ' + bygging : ''),
      // með myndum aftast stendur undirskriftin á sínum stað undir niðurstöðunni í stað þess að ýtast neðst á síðustu síðu
      css: NE_CSS + (mrod.length ? '.buid main>.un{margin-top:0}' : ''),
      sidur: [N.sida({ heiti: 'Skoðunarskýrsla neyðarlýsingar · ' + bygging, pilla: dags, eb: 'Skoðunarskýrsla', titill: 'Neyðarlýsing', k: 1,
        haegri: ui > 0 ? h(u.slice(0, ui + 1)) + '<br>' + h(u.slice(ui + 2)) : h(u), efni: efniHtml })]
    });
  }

  // o.fid: aðeins til að atvikaskráin segi hvaða staður átti í hlut
  async function bua(e, o) {
    if (snidVirkt()) {
      try { return await SN().pdfBlob(html(e)); }
      catch (v) {
        console.warn('[592] nýja útlitið teiknaðist ekki, gamla skýrslan notuð', v);
        try { if (window.logProblem) window.logProblem('skjalasnid_pdf_brast', 'neyðarlýsingarskýrsla co ' + ((o && o.fid) || '?') + ': ' + String((v && v.message) || v).slice(0, 160)); } catch (_) {}
      }
    }
    return gamlaBua(e);
  }
  async function gamlaBua(e) {
    const t = TOL(); if (!t || !t.ensureJsPdf) throw new Error('PDF-verkfærin (541) eru ekki hlaðin');
    await t.ensureJsPdf();
    const doc = new window.jspdf.jsPDF({ unit: 'pt', format: 'a4', compress: true });
    teikna(doc, e, await t.logoData());
    return doc.output('blob');
  }
  async function saekjaMyndir(rod) {
    const F = window.NeydarVinnuform, ut = [];
    if (F && F.myndGogn) for (const [p, texti] of myndalisti(rod)) { const m = await F.myndGogn(p); if (m) ut.push(Object.assign(m, { texti })); }
    return ut;
  }

  /* ── GEYMSLAN ──────────────────────────────────────────────────────────────────────────────────────────── */
  const forskeyti = (fid) => BUCKET + '/' + FOLDER + '/' + (+fid) + '/';
  const erOkkarSlod = (sp, fid) => !!(fid && String(sp || '').indexOf(forskeyti(fid)) === 0 && String(sp).length > forskeyti(fid).length);
  async function vista(fid, rod, ctx) {
    const sb = SB(); if (!sb || !sb.storage) throw new Error('ekkert samband við geymsluna');
    const t = TOL(); if (!t || !t.slembi) throw new Error('PDF-verkfærin (541) eru ekki hlaðin');
    const k = String((ctx && ctx.k) || '').replace(/[^0-9A-Za-z-]/g, ''); if (!k) throw new Error('ár vantar');
    const blob = await bua(efni(rod, Object.assign({}, ctx, { myndir: await saekjaMyndir(rod) })), { fid: +fid });
    const path = FOLDER + '/' + (+fid) + '/' + k + '_' + t.slembi() + '.pdf';
    const up = await sb.storage.from(BUCKET).upload(path, blob, { contentType: 'application/pdf', upsert: false });
    if (up.error) throw up.error;
    return BUCKET + '/' + path;
  }
  async function eyda(sp, fid) {
    if (!erOkkarSlod(sp, fid)) return false;
    try { const r = await SB().storage.from(BUCKET).remove([String(sp).slice(BUCKET.length + 1)]); if (r.error) throw r.error; return true; }
    catch (e) { console.warn('[592] eyða', (e && e.message) || e); return false; }
  }
  function slod(sp) {
    const base = String(window.SUPABASE_URL || '').replace(/\/+$/, ''), s = String(sp || '').replace(/^\/+/, ''), i = s.indexOf('/');
    return !base || i < 1 ? '' : base + '/storage/v1/object/public/' + s.slice(0, i) + '/' + s.slice(i + 1).split('/').map(encodeURIComponent).join('/');
  }

  window.NeydarSkyrslaPdf = { efni, teikna, html, myndalisti, bua, vista, eyda, slod, erOkkarSlod, BUCKET, FOLDER, version: '592' };
  console.log('[patch-592] neyðarlýsingarskýrsla sem PDF');
})();
