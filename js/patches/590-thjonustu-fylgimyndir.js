/* === 590 — FYLGIMYNDIR Á HVERRI ÞJÓNUSTU OG MYNDSTAÐFESTING — 27.12.2026 =======================================
 *
 * Agnar 27.12.2026: „opnað á að við getum attachað myndir í hverja þjónustu" ·
 * „Vantar semsagt inn á hverri þjónustu. Bæta við fylgiskjali neðst. Sem sýnir þá lítið thumbnails" · „Eða þetta verða
 * frekar fylgimyndir" · „Staðfest á mynd. Sem síðan ættu að geta sameinast í eitt fylgiskjal sem myndstaðfesting".
 *
 * HVAÐ: neðst á spjaldi hverrar þjónustu í „Kerfi og þjónusta" (450, `.kt-rod`) er reiturinn „Fylgimyndir": „+ Bæta við mynd"
 * (í síma býður valmyndin líka myndavélina), litlar smámyndir, smellur opnar myndina stóra (111 openPreview) og × eyðir
 * (með staðfestingu). „Sameina í myndstaðfestingu" raðar ÖLLUM myndum þjónustunnar í eitt PDF-skjal (jsPDF, A4, 6 myndir á
 * síðu, haus með staðnum, þjónustunni og deginum, myndatexti og blaðsíðutal) sem vistast sem fylgiskjal þjónustunnar og
 * birtist undir smámyndunum.
 *
 * GEYMSLA: engin ný tafla og engin ný fata. Myndirnar eru venjuleg viðhengi fyrirtækisins (111: fatinn `samningar`, listinn
 * `company_attachments[fid]` á þjóni — eins á öllum vélum) með tegundina `annad` og tveimur aukareitum: `kerfi` (kóði
 * þjónustunnar, t.d. `neydarlysing`) og `fylgi` (`mynd` | `myndstadfesting`). `kind: 'annad'` er skýrt val notanda sem 199 les
 * sem „annað" — mynd fer því aldrei í skýrslu- eða reikningsdálk. 111 sleppir líka öllu með `kerfi` í ár-dálkunum.
 *
 * ENGIN SENDING: skjalið er aðeins vistað á prófílnum. Það fer hvorki í póst, til kúnna né í Þjónustugáttina.
 *
 * STÖÐUGT VIÐMÓT: reiturinn er teiknaður af 450 í sama innerHTML og spjaldið (rodHtml), svo strengurinn breytist aðeins þegar
 * myndalistinn breytist. Smámyndirnar hafa fasta stærð (76 × 76) og slóðirnar (undirritaðar, 1 klst.) eru settar eftir á með
 * hydrate() — úr skyndiminni í SAMA tifi og teiknað er, annars sóttar. Eftir upphleðslu/eyðingu er aðeins ÞESSI reitur
 * endurteiknaður. Staða (hleður, villa) býr í breytu, ekki í DOM, svo hún lifir endurteikningu spjaldsins.
 *
 * Hreinu föllin rutnet(), passa(), teikna(), myndir(), stadfestingar() og efni() eru prófuð í test/thjonustu-fylgimyndir.test.cjs.
 * Public: window.ThjonustuFylgimyndir = { html, hydrate, myndir, stadfestingar, rutnet, snidFyrir, passa, teikna, efni, SIDA }.
 * ================================================================================================================ */
(() => {
  if (window.ThjonustuFylgimyndir) return;

  const CSS_ID = '_tfs590-css';
  const JSPDF_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
  const STADA = new Map();   // 'fid|kodi' → { busy, texti, villa } — ekki í DOM (lifir endurteikningu spjaldsins)
  const URLS = new Map();    // slóð í geymslu → { u, t } (undirrituð slóð gildir í 1 klst.; skyndiminni 50 mín.)
  const BIDA = new Map();    // slóð í geymslu → loforð í gangi (sama slóð sótt einu sinni)
  const URL_MS = 50 * 60 * 1000;
  const MAX_KANTUR = 1400;   // lengri hlið myndar í PDF, px — símamynd er 4000 px og PDF-ið yrði tugir MB

  /* A4 í pt: 2 dálkar × 3 raðir. Fyrsta síða hefur haus (TOPP1), hinar minni (TOPP2). */
  const SIDA = { W: 595.28, H: 841.89, M: 36, GAP: 14, FOT: 48, TEXTI: 16, TOPP1: 128, TOPP2: 62, DALKAR: 2, RODD: 3 };

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CA = () => window.CompanyAttachments || null;
  const lykill = (fid, kodi) => fid + '|' + kodi;
  const dmy = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; };
  const erMynd = (f) => !!f && (/^image\//i.test(String(f.content_type || '')) || /\.(jpe?g|png|gif|webp|bmp)$/i.test(String(f.name || '')));
  const erStadfesting = (f) => !!f && f.fylgi === 'myndstadfesting';

  /* ── GÖGN (hrein: taka listann sem færibreytu ef hann er gefinn) ─────────────────────────────────────────── */
  function listi(fid, kodi, l) {
    const ca = CA();
    const alls = Array.isArray(l) ? l : (ca && ca.list ? ca.list(fid) : []);
    return (alls || []).filter((f) => f && f.kerfi === kodi && !f.leyst_af && f.path);
  }
  const myndir = (fid, kodi, l) => listi(fid, kodi, l).filter((f) => !erStadfesting(f) && erMynd(f));
  const stadfestingar = (fid, kodi, l) => listi(fid, kodi, l).filter(erStadfesting);

  /* ── HTML ───────────────────────────────────────────────────────────────────────────────────────────────── */
  function smamynd(f) {
    const nafn = String(f.name || 'mynd');
    return '<div class="kt-fylgi-mynd">' +
      '<button type="button" class="kt-fylgi-opna" data-tfs="opna" data-id="' + esc(f.id) + '" title="' + esc(nafn) + '" aria-label="Opna ' + esc(nafn) + '">' +
        '<img data-tfs-slod="' + esc(f.path) + '" alt="' + esc(nafn) + '" loading="lazy" decoding="async" width="76" height="76"></button>' +
      '<button type="button" class="kt-fylgi-eyda" data-tfs="eyda" data-id="' + esc(f.id) + '" title="Eyða myndinni" aria-label="Eyða ' + esc(nafn) + '">×</button></div>';
  }
  function skjalaflis(f) {
    const n = +f.mynda_fjoldi || 0;
    const txt = 'Myndstaðfesting · ' + (dmy(f.uploaded_at) || '—') + (n ? ' · ' + n + (n === 1 ? ' mynd' : ' myndir') : '');
    return '<span class="kt-fylgi-skjal"><button type="button" class="kt-fylgi-skjal-opna" data-tfs="opna" data-id="' + esc(f.id) + '" title="' + esc(f.name || txt) + '">' + esc(txt) + '</button>' +
      '<button type="button" class="kt-fylgi-skjal-eyda" data-tfs="eyda" data-id="' + esc(f.id) + '" title="Eyða skjalinu" aria-label="Eyða ' + esc(txt) + '">×</button></span>';
  }
  function inni(fid, kodi, l) {
    const m = myndir(fid, kodi, l), s = stadfestingar(fid, kodi, l), st = STADA.get(lykill(fid, kodi)) || {};
    const dis = st.busy ? ' disabled' : '';
    let h = '<div class="kt-fylgi-haus"><span class="ssp-merki">Fylgimyndir</span>' +
      (m.length ? '<span class="kt-fylgi-fj" title="Fjöldi mynda">' + m.length + '</span>' : '') +
      '<button type="button" class="ssp-btn kt-lit" data-tfs="baeta"' + dis + '>+ Bæta við mynd</button>' +
      (m.length ? '<button type="button" class="ssp-btn malm kt-lit" data-tfs="sameina"' + dis + ' title="Raðar öllum myndum þjónustunnar í eitt PDF-skjal sem vistast sem fylgiskjal hér">Sameina í myndstaðfestingu</button>' : '') +
      '<span class="kt-fylgi-stada' + (st.villa ? ' villa' : '') + '" aria-live="polite">' + esc(st.texti || '') + '</span></div>';
    if (m.length) h += '<div class="kt-fylgi-rod">' + m.map(smamynd).join('') + '</div>';
    if (s.length) h += '<div class="kt-fylgi-skjol">' + s.map(skjalaflis).join('') + '</div>';
    return h;
  }
  // Reiturinn sem 450 setur neðst á spjald þjónustunnar. Strengurinn er stöðugur: engar slóðir, engin tímaháð gildi.
  function html(fid, kodi) {
    if (!(+fid > 0) || !kodi) return '';
    // 450 kallar hér úr rodHtml: villa í viðhengjalistanum má aldrei fella spjald þjónustunnar — þá vantar aðeins reitinn.
    try { return '<div class="kt-fylgi" data-tfs-blokk data-fid="' + (+fid) + '" data-kerfi="' + esc(kodi) + '">' + inni(+fid, kodi) + '</div>'; }
    catch (e) { try { console.warn('[590] reitur ekki teiknaður', e && e.message); } catch (_) {} return ''; }
  }

  /* ── SMÁMYNDIR: slóðir eftir á ─────────────────────────────────────────────────────────────────────────── */
  function saekjaSlod(slod) {
    const c = URLS.get(slod);
    if (c && Date.now() - c.t < URL_MS) return Promise.resolve(c.u);
    if (BIDA.has(slod)) return BIDA.get(slod);
    const ca = CA();
    const p = (ca && ca.getPublicUrl ? ca.getPublicUrl(slod) : Promise.resolve(null)).then((u) => {
      BIDA.delete(slod);
      if (u) URLS.set(slod, { u, t: Date.now() });
      return u || null;
    }, () => { BIDA.delete(slod); return null; });
    BIDA.set(slod, p);
    return p;
  }
  // Kallað strax eftir að spjaldið (eða reiturinn) er teiknað. Úr skyndiminni í sama tifi → engin millistaða sést.
  function hydrate(rot) {
    const r = rot || document;
    if (!r.querySelectorAll) return;
    r.querySelectorAll('img[data-tfs-slod]').forEach((img) => {
      if (img.getAttribute('src')) return;
      const slod = img.getAttribute('data-tfs-slod');
      const c = URLS.get(slod);
      if (c && Date.now() - c.t < URL_MS) { img.src = c.u; return; }
      if (!img.__tfsVilla) { img.__tfsVilla = true; img.addEventListener('error', () => { img.classList.add('villa'); img.removeAttribute('src'); }); }
      saekjaSlod(slod).then((u) => { if (u && img.isConnected && !img.getAttribute('src')) img.src = u; else if (!u) img.classList.add('villa'); });
    });
  }

  /* ── ENDURTEIKNING AÐEINS ÞESSA REITS ──────────────────────────────────────────────────────────────────── */
  function blokkir(fid, kodi) {
    return Array.from(document.querySelectorAll('[data-tfs-blokk]')).filter((b) => +b.getAttribute('data-fid') === +fid && b.getAttribute('data-kerfi') === kodi);
  }
  function endurteikna(fid, kodi) {
    blokkir(fid, kodi).forEach((b) => {
      const aftur = (window.Stodugt && Stodugt.vernda) ? Stodugt.vernda(b) : null;
      b.innerHTML = inni(+fid, kodi);
      if (aftur) aftur();
      hydrate(b);
    });
  }
  function setjaStodu(fid, kodi, st) { STADA.set(lykill(fid, kodi), st || {}); endurteikna(fid, kodi); }
  const tilkynna = (t) => { try { if (window.Toast && Toast.show) Toast.show(t); } catch (_) {} };

  /* ── UPPHLEÐSLA ────────────────────────────────────────────────────────────────────────────────────────── */
  function veljaMyndir(fid, kodi) {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true; inp.style.display = 'none';
    document.body.appendChild(inp);
    let lokid = false;
    inp.addEventListener('change', () => {
      lokid = true;
      const skrar = Array.from(inp.files || []);
      inp.remove();
      if (skrar.length) hladaUpp(fid, kodi, skrar);
    });
    // glugginn lokaður án vals → hreinsa eftir okkur
    window.addEventListener('focus', function hreinsa() {
      setTimeout(() => { if (!lokid && inp.parentNode) inp.remove(); window.removeEventListener('focus', hreinsa); }, 600);
    });
    inp.click();
  }
  async function hladaUpp(fid, kodi, skrar) {
    const ca = CA();
    if (!ca || !ca.upload) { alert('Viðhengjakerfið (111) er ekki tilbúið — endurhlaðið síðuna.'); return; }
    let ok = 0, mist = 0;
    for (let i = 0; i < skrar.length; i++) {
      setjaStodu(fid, kodi, { busy: true, texti: 'Hleð upp ' + (i + 1) + ' af ' + skrar.length + '…' });
      let meta = null;
      try { meta = await ca.upload(fid, skrar[i], { kind: 'annad', extra: { kerfi: kodi, fylgi: 'mynd' } }); } catch (_) { meta = null; }
      if (meta) ok++; else mist++;
    }
    setjaStodu(fid, kodi, mist
      ? { texti: (ok ? ok + ' vistaðar, ' : '') + mist + ' mistókst — reyndu aftur', villa: true }
      : { texti: ok === 1 ? 'Mynd vistuð' : ok + ' myndir vistaðar' });
    if (ok) tilkynna('Fylgimynd vistuð');
  }

  /* ── EYÐING OG OPNUN ──────────────────────────────────────────────────────────────────────────────────── */
  async function eyda(fid, kodi, id) {
    const ca = CA(); if (!ca || !ca.delete) return;
    const f = listi(fid, kodi).find((x) => x.id === id); if (!f) return;
    if (!window.confirm('Eyða „' + (f.name || 'myndinni') + '“ úr þjónustunni?')) return;
    setjaStodu(fid, kodi, { busy: true, texti: 'Eyði…' });
    let ok = false;
    try { ok = await ca.delete(fid, f); } catch (_) { ok = false; }
    setjaStodu(fid, kodi, ok ? { texti: 'Eytt' } : { texti: 'Gat ekki eytt — reyndu aftur', villa: true });
  }
  function opna(fid, kodi, id) {
    const ca = CA(); if (!ca || !ca.openPreview) return;
    const f = listi(fid, kodi).find((x) => x.id === id);
    if (f) ca.openPreview(f);
  }

  /* ── MYNDSTAÐFESTING (PDF) ─────────────────────────────────────────────────────────────────────────────── */
  // Raðar n myndum í reiti: DALKAR × RODD á síðu, fyrsta síða lægri vegna haussins. `h` er hæð myndareits án myndatexta.
  function rutnet(n, S) {
    S = S || SIDA;
    const per = S.DALKAR * S.RODD, ut = [];
    const cw = (S.W - 2 * S.M - (S.DALKAR - 1) * S.GAP) / S.DALKAR;
    for (let i = 0; i < n; i++) {
      const sida = Math.floor(i / per), j = i % per, c = j % S.DALKAR, r = Math.floor(j / S.DALKAR);
      const top = sida === 0 ? S.TOPP1 : S.TOPP2;
      const ch = (S.H - top - S.FOT - (S.RODD - 1) * S.GAP) / S.RODD;
      ut.push({ sida, x: S.M + c * (cw + S.GAP), y: top + r * (ch + S.GAP), w: cw, h: ch - S.TEXTI });
    }
    return ut;
  }
  // Símamyndir eru oftast háar (9:16): séu þær fleiri en þær breiðu verða reitirnir háir líka (3 dálkar × 2 raðir), annars stæði
  // helmingur hvers reits auður. Alltaf 6 á síðu.
  function snidFyrir(l) {
    const hair = (l || []).filter((m) => m.h > m.w).length;
    return hair * 2 > (l || []).length ? Object.assign({}, SIDA, { DALKAR: 3, RODD: 2 }) : SIDA;
  }
  // Mynd í reit með hlutföllin óbreytt, miðjuð.
  function passa(w, h, reitur) {
    const k = Math.min(reitur.w / w, reitur.h / h), bw = w * k, bh = h * k;
    return { x: reitur.x + (reitur.w - bw) / 2, y: reitur.y + (reitur.h - bh) / 2, w: bw, h: bh };
  }
  // Latin-1-öruggur texti (sama og 541): enginn strengur fellur í UTF-16 í jsPDF.
  function txt(s) {
    s = String(s == null ? '' : s);
    if (window.PdfTexti && PdfTexti.texti) return PdfTexti.texti(s);
    return s.replace(/₂/g, '2').replace(/[−–—]/g, '-').replace(/[^\n\x20-\xff]/g, '');
  }
  function styttaTexta(s, hamark) { s = String(s || ''); return s.length > hamark ? s.slice(0, hamark - 3) + '...' : s; }
  function branding() {
    let b = {}; try { b = (window.AppSettings && AppSettings.path && AppSettings.path('branding')) || {}; } catch (_) { b = {}; }
    return {
      felag: String(b.company_name || '').trim() || 'Brunahólf Slökkvitæki ehf.',
      simi: String(b.phone || '').trim(), netfang: String(b.email || '').trim()
    };
  }
  // e = { felag, simi, netfang, titill, stadur, dags, myndir: [{ url, w, h, texti }] } — hreint, prófað með gervi-doc.
  function teikna(doc, e) {
    const S = snidFyrir(e.myndir), n = e.myndir.length, per = S.DALKAR * S.RODD, sidur = Math.max(1, Math.ceil(n / per)), reitir = rutnet(n, S);
    const GRAR = [90, 98, 112], DOKKT = [20, 22, 25];
    const stadurLina = [e.stadur, 'Dags. ' + e.dags, n + (n === 1 ? ' mynd' : ' myndir')].filter(Boolean).join('  ·  ');
    for (let s = 0; s < sidur; s++) {
      if (s > 0) doc.addPage();
      if (s === 0) {
        doc.setFillColor(DOKKT[0], DOKKT[1], DOKKT[2]); doc.rect(0, 0, S.W, 78, 'F');
        doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.setTextColor(255, 255, 255); doc.text(txt(e.felag), S.M, 36);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(200, 205, 214); doc.text('Myndstaðfesting', S.M, 56);
        doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.setTextColor(DOKKT[0], DOKKT[1], DOKKT[2]); doc.text(txt(styttaTexta(e.titill, 70)), S.M, 102);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(GRAR[0], GRAR[1], GRAR[2]); doc.text(txt(styttaTexta(stadurLina, 110)), S.M, 117);
      } else {
        doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(GRAR[0], GRAR[1], GRAR[2]);
        doc.text(txt(styttaTexta('Myndstaðfesting  ·  ' + e.titill + '  ·  ' + (e.stadur || ''), 120)), S.M, 40);
        doc.setDrawColor(195, 202, 213); doc.setLineWidth(0.6); doc.line(S.M, 48, S.W - S.M, 48);
      }
      for (let i = s * per; i < Math.min(n, (s + 1) * per); i++) {
        const m = e.myndir[i], reitur = reitir[i], p = passa(m.w, m.h, reitur);
        doc.setDrawColor(195, 202, 213); doc.setLineWidth(0.6); doc.rect(reitur.x, reitur.y, reitur.w, reitur.h);
        doc.addImage(m.url, 'JPEG', p.x, p.y, p.w, p.h, undefined, 'FAST');
        doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(GRAR[0], GRAR[1], GRAR[2]);
        doc.text(txt(styttaTexta((i + 1) + '. ' + (m.texti || ''), Math.floor(reitur.w / 4.1))), reitur.x, reitur.y + reitur.h + 11);
      }
      doc.setDrawColor(195, 202, 213); doc.setLineWidth(0.6); doc.line(S.M, S.H - 40, S.W - S.M, S.H - 40);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(GRAR[0], GRAR[1], GRAR[2]);
      doc.text(txt(['Síða ' + (s + 1) + ' af ' + sidur, e.felag, e.simi, e.netfang].filter(Boolean).join('  ·  ')), S.W / 2, S.H - 26, { align: 'center' });
    }
    return doc;
  }
  function ensureJsPdf() {
    if (window.jspdf && window.jspdf.jsPDF) return Promise.resolve();
    const tol = window.UdaSkyrslaPdf && UdaSkyrslaPdf.tol;
    if (tol && tol.ensureJsPdf) return tol.ensureJsPdf();
    return new Promise((res, rej) => {
      const sc = document.createElement('script'); sc.src = JSPDF_CDN;
      sc.onload = () => (window.jspdf && window.jspdf.jsPDF) ? res() : rej(new Error('jsPDF hlóðst ekki.'));
      sc.onerror = () => rej(new Error('jsPDF hlóðst ekki.'));
      document.head.appendChild(sc);
    });
  }
  // Mynd úr geymslunni → JPEG (minnkuð) með raunstærð. EXIF-snúningur kemur með <img> (Chrome ≥ 81).
  async function undirbuaMynd(f) {
    const ca = CA();
    const url = await ca.getPublicUrl(f.path);
    if (!url) throw new Error('engin slóð');
    const r = await fetch(url);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const blob = await r.blob();
    const ou = URL.createObjectURL(blob);
    try {
      const im = new Image(); im.src = ou;
      await im.decode();
      const k = Math.min(1, MAX_KANTUR / Math.max(im.naturalWidth, im.naturalHeight));
      const w = Math.max(1, Math.round(im.naturalWidth * k)), h = Math.max(1, Math.round(im.naturalHeight * k));
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); cx.drawImage(im, 0, 0, w, h);
      return { url: cv.toDataURL('image/jpeg', 0.82), w, h, texti: String(f.name || '').replace(/\.(jpe?g|png|gif|webp|bmp)$/i, '') + (dmy(f.uploaded_at) && dmy(f.uploaded_at) !== dmy(new Date().toISOString()) ? '  ' + dmy(f.uploaded_at) : '') };   // dagur skjalsins stendur í hausnum
    } finally { URL.revokeObjectURL(ou); }
  }
  function felagUpplysingar(fid) {
    const c = ((window.Companies && Companies.list) || []).find((x) => +x.id === +fid) || {};
    return [c.nafn, c.heimilisfang].filter(Boolean).join(', ');
  }
  async function sameina(fid, kodi, heiti) {
    const ca = CA();
    if (!ca || !ca.upload) { alert('Viðhengjakerfið (111) er ekki tilbúið — endurhlaðið síðuna.'); return; }
    const fyrst = myndir(fid, kodi).slice().reverse();       // elsta fyrst — röðin sem myndirnar voru teknar í
    if (!fyrst.length) { setjaStodu(fid, kodi, { texti: 'Engar myndir til að sameina', villa: true }); return; }
    try {
      setjaStodu(fid, kodi, { busy: true, texti: 'Undirbý PDF…' });
      await ensureJsPdf();
      const tilbunar = [], vantar = [];
      for (let i = 0; i < fyrst.length; i++) {
        setjaStodu(fid, kodi, { busy: true, texti: 'Les mynd ' + (i + 1) + ' af ' + fyrst.length + '…' });
        try { tilbunar.push(await undirbuaMynd(fyrst[i])); } catch (_) { vantar.push(fyrst[i].name || ('mynd ' + (i + 1))); }
      }
      if (!tilbunar.length) throw new Error('engin mynd náðist');
      setjaStodu(fid, kodi, { busy: true, texti: 'Raða í PDF…' });
      const b = branding(), nu = new Date().toISOString();
      const doc = new window.jspdf.jsPDF({ unit: 'pt', format: 'a4' });
      teikna(doc, { felag: b.felag, simi: b.simi, netfang: b.netfang, titill: heiti || kodi, stadur: felagUpplysingar(fid), dags: dmy(nu), myndir: tilbunar });
      const blob = doc.output('blob');
      const nafn = 'Myndstadfesting - ' + String(heiti || kodi).replace(/[^\w\u00c0-\u024f .-]+/g, '').trim() + ' - ' + nu.slice(0, 10) + '.pdf';   // ISO-dagur: skráarheiti ber aldrei birtingarsnið (audit-skraarnofn-dags)
      const skra = new File([blob], nafn, { type: 'application/pdf' });
      setjaStodu(fid, kodi, { busy: true, texti: 'Vista skjalið…' });
      const meta = await ca.upload(fid, skra, { kind: 'annad', extra: { kerfi: kodi, fylgi: 'myndstadfesting', mynda_fjoldi: tilbunar.length, myndir_id: fyrst.map((f) => f.id) } });
      if (!meta) throw new Error('vistun mistókst');
      setjaStodu(fid, kodi, vantar.length
        ? { texti: 'Myndstaðfesting vistuð — ' + vantar.length + ' mynd(ir) náðust ekki: ' + vantar.join(', '), villa: true }
        : { texti: 'Myndstaðfesting vistuð (' + tilbunar.length + (tilbunar.length === 1 ? ' mynd)' : ' myndir)') });
      tilkynna('Myndstaðfesting vistuð');
    } catch (e) {
      setjaStodu(fid, kodi, { texti: 'Tókst ekki: ' + String((e && e.message) || e).slice(0, 90), villa: true });
    }
  }

  /* ── ATBURÐIR (á document — lifa endurteikningu spjaldsins) ────────────────────────────────────────────── */
  document.addEventListener('click', (e) => {
    const b = e.target && e.target.closest && e.target.closest('[data-tfs]');
    if (!b) return;
    const blokk = b.closest('[data-tfs-blokk]'); if (!blokk) return;
    e.preventDefault();   // ekki stopPropagation: aðrir skjalahlustarar (valmyndir lokast við smell utan þeirra) sjá smellinn áfram
    const fid = +blokk.getAttribute('data-fid'), kodi = blokk.getAttribute('data-kerfi'), a = b.getAttribute('data-tfs');
    if ((STADA.get(lykill(fid, kodi)) || {}).busy) return;
    if (a === 'baeta') veljaMyndir(fid, kodi);
    else if (a === 'opna') opna(fid, kodi, b.getAttribute('data-id'));
    else if (a === 'eyda') eyda(fid, kodi, b.getAttribute('data-id'));
    else if (a === 'sameina') {
      const rod = blokk.closest('.kt-rod'), n = rod && rod.querySelector('.kt-nafn');
      sameina(fid, kodi, (n && n.textContent.trim()) || kodi);
    }
  });

  /* ── CSS (undir #_kt450 — ekkert annað breytist) ──────────────────────────────────────────────────────── */
  function settaCss() {
    if (document.getElementById(CSS_ID)) return;
    // Sama brella og 450: fjögur gervi-auðkenni (:not(#…)) svo þemareglur sem stíla alla takka með !important vinni ekki.
    const R = '#_kt450:not(#_k590a):not(#_k590b):not(#_k590c):not(#_k590d) .kt-fylgi';
    const st = document.createElement('style'); st.id = CSS_ID;
    st.textContent = [
      R + '{flex:1 1 100%;width:100%;margin-top:10px;padding-top:9px;border-top:1px dashed #c3cad5}',
      R + '-haus{display:flex;flex-wrap:wrap;align-items:center;gap:8px}',
      R + '-fj{display:inline-flex;align-items:center;justify-content:center;min-width:22px;height:20px;padding:0 7px;border-radius:99px;background:#e8ebf0;color:#3a4250;font:600 11.5px/1 system-ui,sans-serif}',
      R + '-stada{flex:1 1 160px;min-height:16px;font:600 12px system-ui,sans-serif;color:#1e6b3a}',
      R + '-stada.villa{color:#b42318}',
      R + '-rod{display:flex;flex-wrap:wrap;gap:10px;margin-top:8px}',
      R + '-mynd{position:relative;width:76px;height:76px;flex:none}',
      R + '-opna{display:block!important;width:76px!important;height:76px!important;min-width:0!important;padding:0!important;margin:0!important;border:1px solid #c3cad5!important;border-radius:8px!important;overflow:hidden;background:#eef0f4!important;cursor:pointer;box-shadow:none!important}',
      R + '-opna:hover{border-color:#525b6b}',
      R + '-opna img{display:block;width:76px!important;height:76px!important;max-width:none!important;object-fit:cover}',
      R + '-opna img.villa{visibility:hidden}',
      R + '-eyda{position:absolute!important;top:-7px!important;right:-7px!important;width:24px!important;height:24px!important;min-width:0!important;padding:0!important;margin:0!important;border-radius:50%!important;border:1px solid #c3cad5!important;background:#fff!important;color:#3a4250!important;font:600 16px/1 system-ui,sans-serif!important;cursor:pointer;box-shadow:0 1px 3px rgba(0,0,0,.18)!important}',
      R + '-eyda:hover{background:#b42318!important;border-color:#b42318!important;color:#fff!important}',
      R + '-skjol{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}',
      R + '-skjal{display:inline-flex;align-items:stretch;border:1px solid #c3cad5;border-radius:6px;overflow:hidden;background:#f4f6f9}',
      R + '-skjal-opna{padding:7px 10px!important;margin:0!important;border:0!important;border-radius:0!important;background:transparent!important;color:#141822!important;font:600 12.5px system-ui,sans-serif!important;cursor:pointer;text-align:left;box-shadow:none!important;min-width:0!important}',
      R + '-skjal-opna:hover{background:#e8ebf0!important}',
      R + '-skjal-eyda{width:30px!important;min-width:0!important;margin:0!important;padding:0!important;border:0!important;border-left:1px solid #c3cad5!important;border-radius:0!important;background:transparent!important;color:#3a4250!important;font:600 15px/1 system-ui,sans-serif!important;cursor:pointer;box-shadow:none!important}',
      R + '-skjal-eyda:hover{background:#b42318!important;color:#fff!important}',
      '@media (pointer:coarse){' + R + '-eyda{width:32px!important;height:32px!important;top:-10px!important;right:-10px!important;font-size:19px!important}' + R + '-skjal-opna{padding:11px 12px!important}' + R + '-skjal-eyda{width:42px!important}}'
    ].join('\n');
    document.head.appendChild(st);
  }
  settaCss();

  window.ThjonustuFylgimyndir = { html, hydrate, myndir, stadfestingar, rutnet, snidFyrir, passa, teikna, efni: { inni, erMynd, erStadfesting }, SIDA, version: '590' };
  console.log('[patch-590] fylgimyndir á hverri þjónustu + myndstaðfesting');
})();
