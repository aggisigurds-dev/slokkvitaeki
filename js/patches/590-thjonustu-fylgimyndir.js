/* === 590 — FYLGIMYNDIR Á HVERRI ÞJÓNUSTU OG MYNDSTAÐFESTING — 27.12.2026 =======================================
 *
 * Agnar 27.12.2026: „opnað á að við getum attachað myndir í hverja þjónustu" ·
 * „Vantar semsagt inn á hverri þjónustu. Bæta við fylgiskjali neðst. Sem sýnir þá lítið thumbnails" · „Eða þetta verða
 * frekar fylgimyndir" · „Staðfest á mynd. Sem síðan ættu að geta sameinast í eitt fylgiskjal sem myndstaðfesting".
 *
 * SÍÐAR SAMA DAG: „gera kleift að generate athugasemdareport og staðfestingarreport“. Hver mynd fær mat (Í lagi / Athugasemd) og texta
 * („Merkja og skrifa við“), og úr myndunum verða tvö skjöl: STAÐFESTINGARSKÝRSLA (allar myndir nema þær sem eru merktar Athugasemd) og
 * ATHUGASEMDASKÝRSLA (aðeins þær merktu, stór mynd og textinn við hliðina). Skjölin fullyrða ekkert sem enginn merkti: „Í lagi“
 * prentast aðeins á mynd sem er merkt Í lagi, og staðfestingin segir frá því ef athugasemdir eru til. Sami reitur er líka efst í
 * flipanum Neyðarlýsing (591, .ne-fm): sömu myndir, ekki afrit.
 *
 * HVAÐ: neðst á spjaldi hverrar þjónustu í „Kerfi og þjónusta" (450, `.kt-rod`) er reiturinn „Fylgimyndir": „+ Bæta við mynd"
 * (í síma býður valmyndin líka myndavélina), litlar smámyndir, smellur opnar myndina stóra (111 openPreview) og × eyðir
 * (með staðfestingu). Staðfestingarskýrslan raðar myndunum í eitt PDF-skjal (jsPDF, A4, 6 myndir á
 * síðu, haus með staðnum, þjónustunni og deginum, myndatexti og blaðsíðutal) sem vistast sem fylgiskjal þjónustunnar og
 * birtist undir smámyndunum.
 *
 * GEYMSLA: engin ný tafla og engin ný fata. Myndirnar eru venjuleg viðhengi fyrirtækisins (111: fatinn `samningar`, listinn
 * `company_attachments[fid]` á þjóni — eins á öllum vélum) með tegundina `annad` og tveimur aukareitum: `kerfi` (kóði
 * þjónustunnar, t.d. `neydarlysing`) og `fylgi` (`mynd` | `myndstadfesting` | `athugasemdir`), og á myndum `mat` (`ok` | `ath`) og `ath` (textinn) um 111 setFylgi. `kind: 'annad'` er skýrt val notanda sem 199 les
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
 * Public: window.ThjonustuFylgimyndir = { html, hydrate, myndir, stadfestingar, rutnet, snidFyrir, passa, teikna,
 * teiknaAth, velja, efni, SIDA, nyttHtml, pdfSkjal, myndTeiknastISvg }.
 *
 * NÝTT ÚTLIT 30.12.2026: skjölin tvö fara út í skjalasniðinu (604) þegar það er virkt: nyttHtml() smíðar þau úr SAMA efni og
 * teikna() / teiknaAth() fá. Gömlu jsPDF-föllin standa óbreytt og taka við ef sniðið vantar, neyðarrofinn er á eða teikningin
 * bregst (pdfSkjal). Prófað í test/skjalasnid-fylgimyndir.test.cjs.
 * ================================================================================================================ */
(() => {
  if (window.ThjonustuFylgimyndir) return;

  const CSS_ID = '_tfs590-css';
  const JSPDF_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
  const STADA = new Map();   // 'fid|kodi' → { busy, texti, villa } — ekki í DOM (lifir endurteikningu spjaldsins)
  const URLS = new Map();    // slóð í geymslu → { u, t } (undirrituð slóð gildir í 1 klst.; skyndiminni 50 mín.)
  const BIDA = new Map();    // slóð í geymslu → loforð í gangi (sama slóð sótt einu sinni)
  const OPID = new Set();    // 'fid|kodi' — „Merkja og skrifa við“ opið (ekki í DOM)
  const DROG = new Map();    // auðkenni myndar → { fid, kodi, v }: texti sem er í innslætti og ekki kominn á þjón
  const URL_MS = 50 * 60 * 1000;
  const HEITI = { myndstadfesting: 'Staðfestingarskýrsla', athugasemdir: 'Athugasemdaskýrsla' };
  const MAX_KANTUR = 1400;   // lengri hlið myndar í PDF, px — símamynd er 4000 px og PDF-ið yrði tugir MB

  /* A4 í pt: 2 dálkar × 3 raðir. Fyrsta síða hefur haus (TOPP1), hinar minni (TOPP2). */
  const SIDA = { W: 595.28, H: 841.89, M: 36, GAP: 14, FOT: 48, TEXTI: 16, TOPP1: 128, TOPP2: 62, DALKAR: 2, RODD: 3 };

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CA = () => window.CompanyAttachments || null;
  const lykill = (fid, kodi) => fid + '|' + kodi;
  const dmy = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; };
  const erMynd = (f) => !!f && (/^image\//i.test(String(f.content_type || '')) || /\.(jpe?g|png|gif|webp|bmp)$/i.test(String(f.name || '')));
  const erStadfesting = (f) => !!f && !!HEITI[f.fylgi];   // skjal úr myndunum (staðfesting eða athugasemdir), aldrei mynd

  /* ── GÖGN (hrein: taka listann sem færibreytu ef hann er gefinn) ─────────────────────────────────────────── */
  function listi(fid, kodi, l) {
    const ca = CA();
    const alls = Array.isArray(l) ? l : (ca && ca.list ? ca.list(fid) : []);
    return (alls || []).filter((f) => f && f.kerfi === kodi && !f.leyst_af && f.path);
  }
  const myndir = (fid, kodi, l) => listi(fid, kodi, l).filter((f) => !erStadfesting(f) && erMynd(f));
  const stadfestingar = (fid, kodi, l) => listi(fid, kodi, l).filter(erStadfesting);

  // Hvaða myndir fara í hvaða skjal. Ómerkt mynd er staðfesting (hún sýnir það sem hún sýnir), aldrei athugasemd.
  const velja = (l, tegund) => (l || []).filter((f) => (f.mat === 'ath') === (tegund === 'athugasemdir'));
  const textiVid = (f) => (DROG.has(f.id) ? DROG.get(f.id).v : String(f.ath || ''));
  const heitiMyndar = (f) => String(f.name || '').replace(/\.(jpe?g|png|gif|webp|bmp)$/i, '');

  /* ── HTML ───────────────────────────────────────────────────────────────────────────────────────────────── */
  function smamynd(f) {
    const nafn = String(f.name || 'mynd'), mat = f.mat === 'ath' || f.mat === 'ok' ? f.mat : '';
    return '<div class="kt-fylgi-mynd' + (mat ? ' ' + mat : '') + '">' +
      '<button type="button" class="kt-fylgi-opna" data-tfs="opna" data-id="' + esc(f.id) + '" title="' + esc(nafn + (mat === 'ath' ? ' (athugasemd)' : mat === 'ok' ? ' (í lagi)' : '')) + '" aria-label="Opna ' + esc(nafn) + '">' +
        '<img data-tfs-slod="' + esc(f.path) + '" alt="' + esc(nafn) + '" loading="lazy" decoding="async" width="76" height="76"></button>' +
      '<button type="button" class="kt-fylgi-eyda" data-tfs="eyda" data-id="' + esc(f.id) + '" title="Eyða myndinni" aria-label="Eyða ' + esc(nafn) + '">×</button></div>';
  }
  // Mynd með mati og texta („Merkja og skrifa við“)
  function spjald(f) {
    const nafn = heitiMyndar(f) || 'mynd';
    const t = (v, heiti) => '<button type="button" class="kt-fylgi-mat-t ' + v + '" data-tfs="mat" data-v="' + v + '" data-id="' + esc(f.id) + '" aria-pressed="' + (f.mat === v) + '">' + heiti + '</button>';
    return '<div class="kt-fylgi-spj">' + smamynd(f) + '<div class="kt-fylgi-rit"><div class="kt-fylgi-nafn" title="' + esc(nafn) + '">' + esc(nafn) + '</div>' +
      '<div class="kt-fylgi-mat" role="group" aria-label="Mat: ' + esc(nafn) + '">' + t('ok', 'Í lagi') + t('ath', 'Athugasemd') + '</div>' +
      '<textarea class="kt-fylgi-txt" data-tfs-texti data-id="' + esc(f.id) + '" rows="2" maxlength="600" placeholder="Skrifa við myndina" aria-label="Texti við ' + esc(nafn) + '">' + esc(textiVid(f)) + '</textarea></div></div>';
  }
  function skjalaflis(f) {
    const n = +f.mynda_fjoldi || 0, ath = f.fylgi === 'athugasemdir';
    const txt = HEITI[f.fylgi] + ' · ' + (dmy(f.uploaded_at) || '—') + (n ? ' · ' + n + (ath ? (n === 1 ? ' athugasemd' : ' athugasemdir') : (n === 1 ? ' mynd' : ' myndir')) : '');
    return '<span class="kt-fylgi-skjal' + (ath ? ' ath' : '') + '"><button type="button" class="kt-fylgi-skjal-opna" data-tfs="opna" data-id="' + esc(f.id) + '" title="' + esc(f.name || txt) + '">' + esc(txt) + '</button>' +
      '<button type="button" class="kt-fylgi-skjal-eyda" data-tfs="eyda" data-id="' + esc(f.id) + '" title="Eyða skjalinu" aria-label="Eyða ' + esc(txt) + '">×</button></span>';
  }
  function inni(fid, kodi, l) {
    const m = myndir(fid, kodi, l), s = stadfestingar(fid, kodi, l), k = lykill(fid, kodi), st = STADA.get(k) || {}, opid = OPID.has(k) && m.length > 0;
    const dis = st.busy ? ' disabled' : '', nAth = velja(m, 'athugasemdir').length;
    let h = '<div class="kt-fylgi-haus"><span class="ssp-merki">Fylgimyndir</span>' +
      (m.length ? '<span class="kt-fylgi-fj" title="Fjöldi mynda">' + m.length + '</span>' : '') +
      '<button type="button" class="ssp-btn kt-lit" data-tfs="baeta"' + dis + '>+ Bæta við mynd</button>' +
      (m.length ? '<button type="button" class="ssp-btn kt-lit" data-tfs="merkja" aria-expanded="' + opid + '">' + (opid ? 'Loka merkingum' : 'Merkja og skrifa við') + '</button>' +
        '<button type="button" class="ssp-btn malm kt-lit" data-tfs="myndstadfesting"' + dis + ' title="PDF með öllum myndum nema þeim sem eru merktar Athugasemd. Vistast hér, fer hvergi.">Staðfestingarskýrsla</button>' +
        '<button type="button" class="ssp-btn malm kt-lit" data-tfs="athugasemdir"' + dis + ' title="PDF með þeim myndum sem eru merktar Athugasemd og textanum við þær. Vistast hér, fer hvergi.">Athugasemdaskýrsla' + (nAth ? ' (' + nAth + ')' : '') + '</button>' : '') +
      '<span class="kt-fylgi-stada' + (st.villa ? ' villa' : '') + '" aria-live="polite">' + esc(st.texti || '') + '</span></div>';
    if (m.length) h += opid ? '<div class="kt-fylgi-spjold">' + m.map(spjald).join('') + '</div>' : '<div class="kt-fylgi-rod">' + m.map(smamynd).join('') + '</div>';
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

  /* ── MAT OG TEXTI ─────────────────────────────────────────────────────────────────────────────────────────
     Textinn fer á þjón þegar farið er úr reitnum (change), þegar skýrsla er búin til, og þegar síminn læsist eða síðunni er lokað.
     Enginn tímamælir, svo ekkert bíður óvarið. Takist vistun ekki stendur textinn í DROG og í reitnum. */
  function segja(fid, kodi, st) {   // staðan ein, án endurteikningar: reiturinn sem verið er að skrifa í stendur
    STADA.set(lykill(fid, kodi), st || {});
    blokkir(fid, kodi).forEach((b) => { const e = b.querySelector('.kt-fylgi-stada'); if (e) { e.textContent = (st && st.texti) || ''; e.classList.toggle('villa', !!(st && st.villa)); } });
  }
  async function vistaTexta(id) {
    const d = DROG.get(id), ca = CA(); if (!d) return true;
    const f = listi(d.fid, d.kodi).find((x) => x.id === id);
    if (!f) { DROG.delete(id); return true; }
    if (String(f.ath || '') === d.v.trim()) { DROG.delete(id); return true; }
    if (!ca || !ca.setFylgi) return false;
    const fyrra = f.ath; let ok = false;
    try { ok = await ca.setFylgi(d.fid, id, { ath: d.v }); } catch (_) { ok = false; }
    if (ok) { if (DROG.get(id) === d) DROG.delete(id); }                 // nýrri innsláttur á meðan stendur
    else f.ath = fyrra;                                                  // annars teldi næsta tilraun textann þegar vistaðan
    if (!(STADA.get(lykill(d.fid, d.kodi)) || {}).busy) segja(d.fid, d.kodi, ok ? { texti: 'Texti vistaður' } : { texti: 'Textinn vistaðist ekki. Hann stendur í reitnum, reyndu aftur.', villa: true });
    return ok;
  }
  const skolaTexta = (fid, kodi) => Promise.all([...DROG].filter(([, d]) => fid == null || (d.fid === fid && d.kodi === kodi)).map(([id]) => vistaTexta(id)));
  async function merkjaMynd(fid, kodi, id, v) {
    const ca = CA(), f = listi(fid, kodi).find((x) => x.id === id); if (!f || !ca || !ca.setFylgi) return;
    const fyrra = f.mat, nytt = f.mat === v ? '' : v; let ok = false;
    const p = ca.setFylgi(fid, id, { mat: nytt });                       // merkið er komið í listann um leið
    setjaStodu(fid, kodi, {});
    try { ok = await p; } catch (_) { ok = false; }
    if (!ok) { f.mat = fyrra; setjaStodu(fid, kodi, { texti: 'Merkingin vistaðist ekki. Reyndu aftur.', villa: true }); }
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
  // Texti brotinn í línur sem komast fyrir (mest `mest`; sú síðasta endar á „...“ ef klippt er).
  function linur(doc, s, breidd, mest) {
    const L = doc.splitTextToSize(txt(s), breidd);
    if (L.length <= mest) return L;
    const u = L.slice(0, mest); u[mest - 1] = u[mest - 1].replace(/\s*\S{0,3}$/, '') + '...'; return u;
  }
  function fotur(doc, e, s, sidur) {
    const S = SIDA; doc.setDrawColor(195, 202, 213); doc.setLineWidth(0.6); doc.line(S.M, S.H - 40, S.W - S.M, S.H - 40);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(90, 98, 112);
    doc.text(txt(['Síða ' + (s + 1) + ' af ' + sidur, e.felag, e.simi, e.netfang].filter(Boolean).join('  ·  ')), S.W / 2, S.H - 26, { align: 'center' });
  }
  // e = { felag, simi, netfang, titill, stadur, dags, fyrirvari, myndir: [{ url, w, h, texti, undir }] } — hreint, prófað með gervi-doc.
  function teikna(doc, e) {
    const medTexta = e.myndir.some((m) => m.undir), G = snidFyrir(e.myndir);
    const S = Object.assign({}, G, { TEXTI: medTexta ? 48 : 26 }, e.fyrirvari ? { TOPP1: G.TOPP1 + 13 } : {}), n = e.myndir.length, per = S.DALKAR * S.RODD, sidur = Math.max(1, Math.ceil(n / per)), reitir = rutnet(n, S);
    const GRAR = [90, 98, 112], DOKKT = [20, 22, 25];
    const stadurLina = [e.stadur, 'Dags. ' + e.dags, n + (n === 1 ? ' mynd' : ' myndir')].filter(Boolean).join('  ·  ');
    for (let s = 0; s < sidur; s++) {
      if (s > 0) doc.addPage();
      if (s === 0) {
        doc.setFillColor(DOKKT[0], DOKKT[1], DOKKT[2]); doc.rect(0, 0, S.W, 78, 'F');
        doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.setTextColor(255, 255, 255); doc.text(txt(e.felag), S.M, 36);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(200, 205, 214); doc.text('Staðfestingarskýrsla', S.M, 56);
        doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.setTextColor(DOKKT[0], DOKKT[1], DOKKT[2]); doc.text(txt(styttaTexta(e.titill, 70)), S.M, 102);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(GRAR[0], GRAR[1], GRAR[2]); doc.text(txt(styttaTexta(stadurLina, 110)), S.M, 117);
        if (e.fyrirvari) { doc.setTextColor(132, 84, 0); doc.text(txt(e.fyrirvari), S.M, 130); }
      } else {
        doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(GRAR[0], GRAR[1], GRAR[2]);
        doc.text(txt(styttaTexta('Staðfestingarskýrsla  ·  ' + e.titill + '  ·  ' + (e.stadur || ''), 120)), S.M, 40);
        doc.setDrawColor(195, 202, 213); doc.setLineWidth(0.6); doc.line(S.M, 48, S.W - S.M, 48);
      }
      for (let i = s * per; i < Math.min(n, (s + 1) * per); i++) {
        const m = e.myndir[i], reitur = reitir[i], p = passa(m.w, m.h, reitur);
        doc.setDrawColor(195, 202, 213); doc.setLineWidth(0.6); doc.rect(reitur.x, reitur.y, reitur.w, reitur.h);
        doc.addImage(m.url, 'JPEG', p.x, p.y, p.w, p.h, undefined, 'FAST');
        doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(GRAR[0], GRAR[1], GRAR[2]);
        const H = linur(doc, (i + 1) + '. ' + (m.texti || ''), reitur.w, 2);   // heitið í mest tveimur línum, svo textinn við myndina
        H.forEach((t, q) => doc.text(t, reitur.x, reitur.y + reitur.h + 11 + q * 9));
        if (m.undir) { doc.setFontSize(7.5); linur(doc, m.undir, reitur.w, 2).forEach((t, q) => doc.text(t, reitur.x, reitur.y + reitur.h + 12 + H.length * 9 + q * 9)); }
      }
      fotur(doc, e, s, sidur);
    }
    return doc;
  }
  // ATHUGASEMDASKÝRSLA: þrjár myndir á síðu, stór mynd til vinstri og textinn við hliðina. e.myndir: [{ url, w, h, texti, ath, dags }]
  function teiknaAth(doc, e) {
    const S = SIDA, n = e.myndir.length, per = 3, sidur = Math.max(1, Math.ceil(n / per)), GRAR = [90, 98, 112], DOKKT = [20, 22, 25], BR = 200;
    const lina = [e.stadur, 'Dags. ' + e.dags, n + (n === 1 ? ' athugasemd' : ' athugasemdir')].filter(Boolean).join('  ·  ');
    for (let s = 0; s < sidur; s++) {
      if (s > 0) doc.addPage();
      if (s === 0) {
        doc.setFillColor(DOKKT[0], DOKKT[1], DOKKT[2]); doc.rect(0, 0, S.W, 78, 'F');
        doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.setTextColor(255, 255, 255); doc.text(txt(e.felag), S.M, 36);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(200, 205, 214); doc.text('Athugasemdaskýrsla', S.M, 56);
        doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.setTextColor(DOKKT[0], DOKKT[1], DOKKT[2]); doc.text(txt(styttaTexta(e.titill, 70)), S.M, 102);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(GRAR[0], GRAR[1], GRAR[2]); doc.text(txt(styttaTexta(lina, 110)), S.M, 117);
      } else {
        doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(GRAR[0], GRAR[1], GRAR[2]);
        doc.text(txt(styttaTexta('Athugasemdaskýrsla  ·  ' + e.titill + '  ·  ' + (e.stadur || ''), 120)), S.M, 40);
        doc.setDrawColor(195, 202, 213); doc.setLineWidth(0.6); doc.line(S.M, 48, S.W - S.M, 48);
      }
      const top = s === 0 ? S.TOPP1 : S.TOPP2, rh = (S.H - top - S.FOT - (per - 1) * S.GAP) / per, tx = S.M + BR + 18, tb = S.W - S.M - tx;
      for (let i = s * per; i < Math.min(n, (s + 1) * per); i++) {
        const m = e.myndir[i], y = top + (i - s * per) * (rh + S.GAP), p = passa(m.w, m.h, { x: S.M, y, w: BR, h: rh });
        doc.setDrawColor(195, 202, 213); doc.setLineWidth(0.6); doc.rect(S.M, y, BR, rh);
        doc.addImage(m.url, 'JPEG', p.x, p.y, p.w, p.h, undefined, 'FAST');
        doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(DOKKT[0], DOKKT[1], DOKKT[2]);
        const H = linur(doc, (i + 1) + '. ' + (m.texti || 'Mynd'), tb, 2); H.forEach((t, q) => doc.text(t, tx, y + 12 + q * 15));
        let yy = y + 12 + H.length * 15 + 6;
        doc.setFont('helvetica', 'normal'); doc.setFontSize(11);
        if (String(m.ath || '').trim()) doc.setTextColor(DOKKT[0], DOKKT[1], DOKKT[2]); else doc.setTextColor(GRAR[0], GRAR[1], GRAR[2]);
        const L = linur(doc, String(m.ath || '').trim() || 'Engin skýring skráð.', tb, Math.floor((y + rh - 14 - yy) / 14)); L.forEach((t, q) => doc.text(t, tx, yy + q * 14));
        doc.setFontSize(8.5); doc.setTextColor(GRAR[0], GRAR[1], GRAR[2]); if (m.dags) doc.text(txt('Skráð ' + m.dags), tx, y + rh - 2);
      }
      fotur(doc, e, s, sidur);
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
      const d = dmy(f.uploaded_at), t = String(f.ath || '').trim();
      return { url: cv.toDataURL('image/jpeg', 0.82), w, h, ath: t, dags: d, undir: [f.mat === 'ok' ? 'Í lagi' : '', t].filter(Boolean).join('. '),
        texti: heitiMyndar(f) };
    } finally { URL.revokeObjectURL(ou); }
  }
  function felagUpplysingar(fid) {
    const c = ((window.Companies && Companies.list) || []).find((x) => +x.id === +fid) || {};
    return [c.nafn, c.heimilisfang].filter(Boolean).join(', ');
  }
  function heitiThjonustu(kodi) {
    const k = ((window.Flokkun && Flokkun.KERFI) || []).find((x) => x.k === kodi);
    return (k && k.heiti) || kodi;
  }
  // Nafn og heimilisfang staðarins sitt í hvoru lagi: nýja skjalið setur þau í tvær línur (felagUpplysingar skilar þeim í einni).
  function felagHlutar(fid) {
    const c = ((window.Companies && Companies.list) || []).find((x) => +x.id === +fid) || {};
    return { nafn: String(c.nafn || '').trim(), heimilisfang: String(c.heimilisfang || '').trim() };
  }

  /* ── NÝTT ÚTLIT (604 Skjalasnið) — 30.12.2026 ──────────────────────────────────────────────────────────────
   * Sama efni (e) og teikna() / teiknaAth() fá, sett í útlit skjalasniðsins. Engu er sleppt og engu bætt við: félagið, síminn og
   * netfangið sem stóðu í borða og fæti eru í spjaldinu efst og í fæti hverrar síðu, „staður · Dags. · fjöldi“ er í spjaldinu og við
   * titilinn, og línan sem stóð efst á seinni síðum stendur þar áfram. Blaðsíðutalið er í hausnum (604 setur „síða N af M“ þegar
   * síðurnar eru fleiri en ein). Línan efst á seinni síðum og fóturinn eru CSS-texti (::before / ::after): snida() býr seinni síðurnar
   * til sjálft og tekur engin stök með sér, svo þessar tvær línur eru ekki í textalagi PDF-skjalsins.
   *
   * MYNDIR: PDF-teiknarinn (602) sækir ekkert af netinu, svo hver mynd VERÐUR að vera data:-slóð. undirbuaMynd() skilar þeim þannig
   * (JPEG, lengri hlið mest MAX_KANTUR). Mynd sem er það ekki stöðvar smíðina frekar en að reiturinn komi auður.
   *
   * SÍÐUSKIPTI: snida() í 604 skiptir á milli barna í <main>. Hver myndaröð (hver athugasemd) er eitt barn og lágmarkshæð myndreitsins
   * er valin svo SEX myndir (þrjár athugasemdir) komist á síðu eins og í gamla skjalinu, en ekki sjö. Á fullum síðum teygjast raðirnar í
   * blaðið; síðasta síðan (.buid) heldur eðlilegri hæð svo ein röð verði ekki að heilli síðu. Ekki :last-of-type: teiknarinn teiknar
   * hverja síðu eina og sér, og þá væri hver síða „síðust“. */
  const SNID_CSS = [
    '.fm-fv{background:#fff;border:1px solid #cdd9ea;border-left:4px solid #ff6702;border-radius:7px;padding:6px 12px;color:#26385b;font-size:11.5px}',
    // tvær línur í hverri röð (mynd, texti) sem spjöldin erfa (subgrid): myndreitir í sömu röð verða þá jafnháir þótt textinn undir sé mislangur
    '.fm-rod{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:1fr auto;gap:0 12px}.fm-rod.fm-3{grid-template-columns:repeat(3,minmax(0,1fr))}',
    '.sida:not(.buid) main>.fm-rod,.sida:not(.buid) main>.fm-a{flex:1 0 auto}',
    '.fm-m,.fm-a{background:#fff;border:1px solid #cdd9ea;border-radius:8px;padding:8px;box-shadow:0 1px 3px rgba(8,30,65,.07)}',
    '.fm-m{display:grid;grid-row:span 2;grid-template-rows:1fr auto;grid-template-rows:subgrid;min-width:0}',
    '.fm-mb{position:relative;min-height:212px;border-radius:5px;background:#f6faff;overflow:hidden}.fm-3 .fm-mb{min-height:300px}.fm-a .fm-mb{min-height:240px}',
    '.fm-mb img{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:contain}',
    '.fm-m b{display:block;margin-top:6px;font-weight:600;font-size:12.5px;line-height:1.3;overflow-wrap:anywhere}',
    '.fm-m span{display:block;color:#4a5b7a;font-size:11.5px;line-height:1.3;white-space:pre-line;overflow-wrap:anywhere}',
    '.fm-a{display:grid;grid-template-columns:286px minmax(0,1fr);gap:18px}',
    '.fm-at{display:flex;flex-direction:column;min-width:0;padding:4px 8px 2px 0}',
    '.fm-at b{display:block;font-weight:700;font-size:15px;line-height:1.3;margin-bottom:6px;overflow-wrap:anywhere}',
    '.fm-at p{color:#26385b;font-size:13px;line-height:1.45;white-space:pre-line;overflow-wrap:anywhere}.fm-at p.fm-gr{color:#6b7a95}',
    '.fm-at small{margin-top:auto;padding-top:6px;color:#6b7a95;font-size:11px}',
    '.sida[data-frh] main::before{flex:none;padding-bottom:5px;border-bottom:1px solid #cdd9ea;color:#4a5b7a;font-size:10.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    // fótur á HVERRI síðu (félag · sími · netfang) eins og í gamla skjalinu. Plássið er tekið frá í <main> svo snida() telji það ekki laust.
    '.sida main{position:relative;padding-bottom:27px}',
    '.sida main::after{position:absolute;left:40px;right:40px;bottom:6px;color:#4a5b7a;font-size:10.5px;line-height:1.5;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
  ].join('');
  // Texti í CSS-streng (content). Hann stendur inni í stílblokk skjalsins, svo „<“ má ekki standa hrátt þar (gæti lokað blokkinni):
  // \ " < > & eru skrifuð sem CSS-lausnarrunur (t.d. \3c ).
  const cssStrengur = (s) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/[\\"<>&]/g, (c) => '\\' + c.charCodeAt(0).toString(16) + ' ');
  // e: sama efni og teikna() fær, auk e.kunni = { nafn, heimilisfang } (vanti það fer e.stadur heill í spjaldið). Skilar heilu HTML-skjali.
  function nyttHtml(e, tegund) {
    const S = window.Skjalasnid, erAth = tegund === 'athugasemdir', l = e.myndir || [], n = l.length, heiti = HEITI[erAth ? 'athugasemdir' : 'myndstadfesting'];
    l.forEach((m, i) => { if (!/^data:image\//.test(String((m && m.url) || ''))) throw new Error('Mynd ' + (i + 1) + ' er ekki innfelld í skjalið.'); });
    const fjoldi = erAth ? n + (n === 1 ? ' athugasemd' : ' athugasemdir') : n + (n === 1 ? ' mynd' : ' myndir');
    const okkar = { eb: 'Þjónustuaðili', nafn: e.felag, linur: [e.simi, e.netfang] };
    const k = e.kunni && (e.kunni.nafn || e.kunni.heimilisfang) ? e.kunni : null;
    const kunni = k ? { eb: 'Viðskiptavinur', nafn: k.nafn || k.heimilisfang, linur: k.nafn ? [k.heimilisfang] : [] } : e.stadur ? { eb: 'Viðskiptavinur', nafn: e.stadur, linur: [] } : null;
    // 604 adilar() tekur alltaf tvö spjöld; án staðar stendur okkar spjald eitt (sama innra snið).
    const eitt = (x) => '<div class="ad"><div><div class="eb">' + esc(x.eb) + '</div><b>' + esc(x.nafn) + '</b><span>' + (x.linur || []).filter(Boolean).map(esc).join('<br>') + '</span></div></div>';
    const reitur = (m) => '<div class="fm-mb"><img src="' + esc(m.url) + '" alt=""></div>';
    let efni = (kunni ? S.adilar(okkar, kunni) : eitt(okkar)) + (e.fyrirvari ? '<div class="fm-fv">' + esc(e.fyrirvari) + '</div>' : '');
    if (erAth) {
      efni += l.map((m, i) => {
        const ath = String(m.ath || '').trim();
        return '<div class="fm-a">' + reitur(m) + '<div class="fm-at"><b>' + esc((i + 1) + '. ' + (m.texti || 'Mynd')) + '</b>' +
          (ath ? '<p>' + esc(ath) + '</p>' : '<p class="fm-gr">Engin skýring skráð.</p>') + (m.dags ? '<small>' + esc('Skráð ' + m.dags) + '</small>' : '') + '</div></div>';
      }).join('');
    } else {
      const dalkar = snidFyrir(l).DALKAR;   // sama regla og í gamla skjalinu: háar símamyndir í meirihluta fá þrjá dálka
      for (let i = 0; i < n; i += dalkar) {
        efni += '<div class="fm-rod' + (dalkar === 3 ? ' fm-3' : '') + '">' + l.slice(i, i + dalkar).map((m, j) =>
          '<div class="fm-m">' + reitur(m) + '<div><b>' + esc((i + j + 1) + '. ' + (m.texti || '')) + '</b>' + (m.undir ? '<span>' + esc(m.undir) + '</span>' : '') + '</div></div>').join('') + '</div>';
      }
    }
    // Seinni síður hafa engan titil í sniðinu: sama lína og gamla skjalið bar þar (tegund · þjónusta · staður).
    const lina = [heiti, e.titill, e.stadur].filter(Boolean).join(' · '), fotur = [e.felag, e.simi, e.netfang].filter(Boolean).join(' · ');
    return S.skjal({ titill: [heiti, e.titill].filter(Boolean).join(' · '), css: SNID_CSS + '.sida[data-frh] main::before{content:"' + cssStrengur(lina) + '"}.sida main::after{content:"' + cssStrengur(fotur) + '"}',
      sidur: [S.sida({ heiti: [heiti, e.titill].filter(Boolean).join(' · '), pilla: e.dags, eb: heiti, titill: e.titill, haegri: '<b>' + esc(fjoldi) + '</b>Dags. ' + esc(e.dags), efni })] });
  }
  // PDF-skjalið sem vistast: nýja útlitið þegar sniðið er virkt, annars gamla jsPDF-skjalið. Bregðist nýja teikningin (auð síða, of stórt
  // efni, mynd sem hleðst ekki) er atvikið skráð og gamla skjalið fer út: vistunin stoppar aldrei á útlitinu. `audkenni`: 'fid <n> <kóði>'.
  // Teiknar vafrinn ljósmynd INNI í SVG-síðu? (30.12.2026) PDF-teiknarinn (602) teiknar hverja síðu sem SVG-mynd á striga. Chrome, Edge og
  // Android-Chrome teikna ljósmyndirnar með (mælt með 2, 8 og 24 myndum). WebKit (Safari, iPhone) er ÓMÆLT og þekkt fyrir að sleppa myndum inni
  // í SVG-mynd án villu: þá færi skýrsla út með auðum myndreitum og enginn tæki eftir því. Því er fyrsta mynd skjalsins teiknuð á sama hátt og
  // teiknarinn gerir (SVG, decode, 120 ms, strigi) ofan á skærbleikan grunn. Sjáist grunnurinn en ekki myndin, eða neiti striginn lestri, fer
  // gamla skýrslan út. Þetta er vörn, ekki sönnun: síða með sex myndum er þyngri en þessi eina.
  async function myndTeiknastISvg(url) {
    try {
      const B = 48, svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + B + '" height="' + B + '" viewBox="0 0 ' + B + ' ' + B + '"><foreignObject x="0" y="0" width="' + B + '" height="' + B + '">' +
        '<body xmlns="http://www.w3.org/1999/xhtml" style="margin:0;background:#ff00ff"><img src="' + esc(url) + '" style="display:block;width:' + B + 'px;height:' + B + 'px;object-fit:cover"/></body></foreignObject></svg>';
      const mynd = new Image(); mynd.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); await mynd.decode();
      await new Promise(ok => setTimeout(ok, 120));
      const cv = document.createElement('canvas'); cv.width = cv.height = B;
      const cx = cv.getContext('2d'); cx.drawImage(mynd, 0, 0, B, B);
      const p = cx.getImageData(0, 0, B, B).data; let bleikt = 0, n = 0;
      for (let i = 0; i < p.length; i += 4 * 37) { n++; if (p[i] > 235 && p[i + 1] < 20 && p[i + 2] > 235) bleikt++; }
      return bleikt < n / 2;
    } catch (_) { return false; }
  }

  async function pdfSkjal(e, tegund, audkenni) {
    const S = window.Skjalasnid, erAth = tegund === 'athugasemdir';
    if (S && S.virkt && S.virkt()) {
      try {
        const html = nyttHtml(e, tegund), fyrsta = (e.myndir || []).find(m => m && m.url);
        if (fyrsta && !(await myndTeiknastISvg(fyrsta.url))) throw new Error('Vafrinn teiknar ekki ljósmyndir inni í síðumyndinni.');
        return await S.pdfBlob(html);
      }
      catch (err) {
        console.warn('[patch-590] nýtt útlit brást, gamla skjalið notað:', err);
        try { if (window.logProblem) window.logProblem('skjalasnid_pdf_brast', (erAth ? 'athugasemdaskýrsla' : 'staðfestingarskýrsla') + ' ' + audkenni + ': ' + String((err && err.message) || err).slice(0, 160)); } catch (_) {}
      }
    }
    const doc = new window.jspdf.jsPDF({ unit: 'pt', format: 'a4' });
    (erAth ? teiknaAth : teikna)(doc, e);
    return doc.output('blob');
  }

  // tegund: 'myndstadfesting' | 'athugasemdir'
  async function skyrsla(fid, kodi, tegund) {
    const ca = CA(), erAth = tegund === 'athugasemdir', k = lykill(fid, kodi);
    if (!ca || !ca.upload) { alert('Viðhengjakerfið (111) er ekki tilbúið — endurhlaðið síðuna.'); return; }
    setjaStodu(fid, kodi, { busy: true, texti: 'Undirbý PDF…' });
    await skolaTexta(fid, kodi);                                           // textinn sem er í innslætti fer með
    const allar = myndir(fid, kodi), valdar = velja(allar, tegund).slice().reverse();   // elsta fyrst, eins og þær voru teknar
    if (!valdar.length) {
      OPID.add(k);
      setjaStodu(fid, kodi, { texti: erAth ? 'Engin mynd er merkt Athugasemd. Merktu þær hér fyrir neðan og skrifaðu hvað er að.' : 'Allar myndirnar eru merktar Athugasemd, svo engin er eftir í staðfestingu.', villa: true });
      return;
    }
    try {
      await ensureJsPdf();
      const tilbunar = [], vantar = [];
      for (let i = 0; i < valdar.length; i++) {
        setjaStodu(fid, kodi, { busy: true, texti: 'Les mynd ' + (i + 1) + ' af ' + valdar.length + '…' });
        try { tilbunar.push(await undirbuaMynd(valdar[i])); } catch (_) { vantar.push(valdar[i].name || ('mynd ' + (i + 1))); }
      }
      if (!tilbunar.length) throw new Error('engin mynd náðist');
      const b = branding(), nu = new Date().toISOString(), heiti = heitiThjonustu(kodi), stadur = felagUpplysingar(fid), nAth = allar.length - valdar.length;
      const e = { felag: b.felag, simi: b.simi, netfang: b.netfang, titill: heiti, stadur, kunni: felagHlutar(fid), dags: dmy(nu), myndir: tilbunar,
        fyrirvari: !erAth && nAth ? (nAth === 1 ? '1 mynd er merkt með athugasemd og er ekki hér. Sjá athugasemdaskýrslu.' : nAth + ' myndir eru merktar með athugasemd og eru ekki hér. Sjá athugasemdaskýrslu.') : '' };
      setjaStodu(fid, kodi, { busy: true, texti: 'Set skjalið upp…' });
      const blob = await pdfSkjal(e, tegund, 'fid ' + fid + ' ' + kodi);   // nýja útlitið (604); gamla jsPDF-skjalið til vara
      const hreint = (x) => String(x || '').replace(/[^\w\u00c0-\u024f .-]+/g, ' ').replace(/\s+/g, ' ').trim();
      // ISO-dagur: skráarheiti ber aldrei birtingarsnið (audit-skraarnofn-dags)
      const nafn = [erAth ? 'Athugasemdir' : 'Staðfesting', hreint(stadur.split(',')[0]), hreint(heiti), nu.slice(0, 10)].filter(Boolean).join(' - ') + '.pdf';
      setjaStodu(fid, kodi, { busy: true, texti: 'Vista skjalið…' });
      const meta = await ca.upload(fid, new File([blob], nafn, { type: 'application/pdf' }), { kind: 'annad', extra: { kerfi: kodi, fylgi: tegund, mynda_fjoldi: tilbunar.length, myndir_id: valdar.map((f) => f.id) } });
      if (!meta) throw new Error('vistun mistókst');
      const anTexta = erAth ? tilbunar.filter((m) => !m.ath).length : 0;
      setjaStodu(fid, kodi, vantar.length ? { texti: HEITI[tegund] + ' vistuð, en þessar myndir náðust ekki: ' + vantar.join(', '), villa: true }
        : anTexta ? { texti: HEITI[tegund] + ' vistuð. Texta vantar við ' + anTexta + (anTexta === 1 ? ' mynd.' : ' myndir.'), villa: true }
          : { texti: HEITI[tegund] + ' vistuð hér fyrir neðan' });
      tilkynna(HEITI[tegund] + ' vistuð');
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
    const id = b.getAttribute('data-id');
    if (a === 'baeta') veljaMyndir(fid, kodi);
    else if (a === 'opna') opna(fid, kodi, id);
    else if (a === 'eyda') eyda(fid, kodi, id);
    else if (a === 'mat') merkjaMynd(fid, kodi, id, b.getAttribute('data-v'));
    else if (a === 'merkja') { const k = lykill(fid, kodi); if (OPID.has(k)) OPID.delete(k); else OPID.add(k); endurteikna(fid, kodi); }
    else if (HEITI[a]) skyrsla(fid, kodi, a);
  });
  document.addEventListener('input', (e) => {
    const t = e.target; if (!t || !t.matches || !t.matches('[data-tfs-texti]')) return;
    const bl = t.closest('[data-tfs-blokk]'); if (!bl) return;
    DROG.set(t.getAttribute('data-id'), { fid: +bl.getAttribute('data-fid'), kodi: bl.getAttribute('data-kerfi'), v: t.value });
  });
  document.addEventListener('change', (e) => { const t = e.target; if (t && t.matches && t.matches('[data-tfs-texti]')) vistaTexta(t.getAttribute('data-id')); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') skolaTexta(); });
  window.addEventListener('pagehide', () => { skolaTexta(); });

  /* ── CSS (undir #_kt450 og #_ne591 — ekkert annað breytist) ──────────────────────────────────────────────────────── */
  function settaCss() {
    if (document.getElementById(CSS_ID)) return;
    // Sama brella og 450: fjögur gervi-auðkenni (:not(#…)) svo þemareglur sem stíla alla takka með !important vinni ekki.
    const R = ':is(#_kt450,#_ne591):not(#_k590a):not(#_k590b):not(#_k590c):not(#_k590d) .kt-fylgi';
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
      R + '-mynd.ath ' + '.kt-fylgi-opna{border:2px solid #c77700!important}',
      R + '-mynd.ok ' + '.kt-fylgi-opna{border:2px solid #1e6b3a!important}',
      R + '-spjold{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:10px;margin-top:10px}',
      R + '-spj{display:flex;gap:12px;align-items:flex-start;min-width:0;padding:10px;border-radius:8px;background:#f4f6f9;box-shadow:inset 0 0 0 1px rgba(20,24,34,.12)}',
      R + '-rit{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:6px}',
      R + '-nafn{font:600 12.5px/1.3 system-ui,sans-serif;color:#141822;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      R + '-mat{display:flex;gap:6px}',
      R + '-mat-t{flex:1 1 0;min-width:0!important;min-height:32px!important;margin:0!important;padding:4px 8px!important;border:1px solid #b6bfcc!important;border-radius:7px!important;background:#fff!important;color:#141822!important;font:600 12.5px system-ui,sans-serif!important;cursor:pointer;box-shadow:none!important}',
      R + '-mat-t.ok[aria-pressed="true"]{background:#1e6b3a!important;border-color:#1e6b3a!important;color:#fff!important}',
      R + '-mat-t.ath[aria-pressed="true"]{background:#8a4b00!important;border-color:#8a4b00!important;color:#fff!important}',
      R + '-txt{width:100%!important;min-height:52px!important;margin:0!important;box-sizing:border-box!important;padding:7px 9px!important;border:1px solid #a9b2c0!important;border-radius:7px!important;background:#fff!important;color:#11141c!important;font:400 16px/1.35 system-ui,sans-serif!important;resize:vertical;field-sizing:content;max-height:240px}',
      R + '-skjal.ath{border-color:#c77700}',
      '#_ne591 .ne-fm{padding:12px 18px;border-bottom:1px solid #cfe0e0}', '#_ne591 .ne-fm:empty{display:none}',
      R.replace(' .kt-fylgi', ' .ne-fm .kt-fylgi') + '{margin-top:0;padding-top:0;border-top:0}',
      R + '-skjol{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}',
      R + '-skjal{display:inline-flex;align-items:stretch;border:1px solid #c3cad5;border-radius:6px;overflow:hidden;background:#f4f6f9}',
      R + '-skjal-opna{padding:7px 10px!important;margin:0!important;border:0!important;border-radius:0!important;background:transparent!important;color:#141822!important;font:600 12.5px system-ui,sans-serif!important;cursor:pointer;text-align:left;box-shadow:none!important;min-width:0!important}',
      R + '-skjal-opna:hover{background:#e8ebf0!important}',
      R + '-skjal-eyda{width:30px!important;min-width:0!important;margin:0!important;padding:0!important;border:0!important;border-left:1px solid #c3cad5!important;border-radius:0!important;background:transparent!important;color:#3a4250!important;font:600 15px/1 system-ui,sans-serif!important;cursor:pointer;box-shadow:none!important}',
      R + '-skjal-eyda:hover{background:#b42318!important;color:#fff!important}',
      '@media (pointer:coarse){' + R + '-mat-t{min-height:44px!important}' + R + '-eyda{width:32px!important;height:32px!important;top:-10px!important;right:-10px!important;font-size:19px!important}' + R + '-skjal-opna{padding:11px 12px!important}' + R + '-skjal-eyda{width:42px!important}}'
    ].join('\n');
    document.head.appendChild(st);
  }
  settaCss();

  window.ThjonustuFylgimyndir = { html, hydrate, myndir, stadfestingar, rutnet, snidFyrir, passa, teikna, teiknaAth, velja, efni: { inni, erMynd, erStadfesting }, SIDA, nyttHtml, pdfSkjal, myndTeiknastISvg, version: '590' };
  console.log('[patch-590] fylgimyndir á hverri þjónustu, staðfestingar- og athugasemdaskýrsla');
})();
