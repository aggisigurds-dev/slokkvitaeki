/* === TEIKNING: „HLAÐA UPP" VISTAST Á ÞJÓNINN (480) ==================================
 *
 * Agnar 23.10.2026 („er hægt að opna á það að setja inn teikningar" · „ég setti inn en það virðist hafa bara verið í tab"). Hlaða upp (scanner.js
 * handleUpload) bjó til blob:-slóð sem lifir aðeins í flipanum; 375/383 smækkuðu hana í 1600 px dataURL við „Vista" (óskörp, bólgið borð, og
 * TurboPaint / 3D geta ekki opnað data:/blob:). Sveitarfélög sem eiga engar rafrænar teikningar (Borgarbyggð) áttu enga leið inn.
 *
 * NÚ: skráin (JPG/PNG/PDF fyrsta síða) er afkóðuð, smækkuð í mest 6000 px á lengri hlið og hlaðið STRAX upp í Supabase Storage
 * (turbopaint/teikning-upp/<félag>/…jpg, opinber slóð). Hæðin fær slóðina sem image_url og borðið vistast sjálfkrafa (TeiknVistun.skrifa — sama leið og
 * „Opna í TurboPaint"), svo teikningin er komin á staðinn og á allar vélar áður en glugganum er lokað. Skrár sem vafrinn getur ekki afkóðað
 * (TIFF) fóru gömlu leiðina til 30.12.2026; nú les UTIF þær.
 * ============================================================================== */
(() => {
  if (window.__teiknHladaUpp) return;
  window.__teiknHladaUpp = true;
  // FULL GÆÐI (30.12.2026, Agnar: „vill líka fá full gæði inn í teikningar"): áður var allt minnkað í 6000 px (8K-mynd Midtown tapaði fjórðungi),
  // PDF-frumskránni hent og TIF hafnað. Nú: mynd í eigin stærð (≤ 40 MP), eða PDF/TIF-frumskráin geymd við hliðina svo 438 teikni
  // skarpt úr henni við aðdrátt.
  const MAX = 12000, FLOTUR = 40e6, HAMARK_MB = 50, FATA = 'turbopaint';
  const kvardi = (w, h, mest) => Math.min(mest, MAX / Math.max(w, h), Math.sqrt(FLOTUR / (w * h)));
  // Eigi myndin frumskrá í geymslu (PDF/TIF) dugar 6000 px grunnur: skerpan kemur úr frumskránni og síminn sleppur við 40 MP mynd.
  const GRUNNUR = 6000, kvardiFrum = (w, h, mest) => Math.min(mest, GRUNNUR / Math.max(w, h));
  const segja = (t, villa) => { try { if (window.showToast) showToast(t, !!villa); else if (window.Toast && Toast.show) Toast.show(t); } catch (_) {} };
  const slug = n => String(n || 'teikning').replace(/\.[a-z0-9]+$/i, '').normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'teikning';
  const bida = ms => new Promise(r => setTimeout(r, ms));

  function pdfjs() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
      s.onload = () => { try { window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'; } catch (_) {} res(window.pdfjsLib); };
      s.onerror = () => rej(new Error('pdf.js náðist ekki'));
      document.head.appendChild(s);
    });
  }

  const erTiff = f => /\.tiff?$/i.test(f.name) || /tiff/i.test(f.type), erPdfSkra = f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
  const skrifta = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('TIF-lesarinn náðist ekki')); document.head.appendChild(s); });
  // Vafrinn les ekki TIFF: UTIF afkóðar stærstu myndina (sömu söfn og vinnuþráður 438). Snúningsmerki skrárinnar (Orientation) er virt.
  async function tifICanvas(file) {
    if (!window.pako) await skrifta('https://cdnjs.cloudflare.com/ajax/libs/pako/2.1.0/pako.min.js');
    if (!window.UTIF) await skrifta('https://cdn.jsdelivr.net/npm/utif@3.1.0/UTIF.js');
    const buf = await file.arrayBuffer(), f = window.UTIF.decode(buf).filter(d => d.t256 && d.t257).sort((a, b) => b.t256[0] * b.t257[0] - a.t256[0] * a.t257[0])[0];
    if (!f) throw new Error('engin mynd í TIF-skránni');
    window.UTIF.decodeImage(buf, f);
    const W = f.width, H = f.height, o = f.t274 ? f.t274[0] : 1, rgba = window.UTIF.toRGBA8(f);
    const bm = await createImageBitmap(new ImageData(new Uint8ClampedArray(rgba.buffer, rgba.byteOffset, W * H * 4), W, H));
    const k = kvardiFrum(W, H, 1), w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k)), c = document.createElement('canvas');
    c.width = o > 4 ? h : w; c.height = o > 4 ? w : h;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high';
    x.setTransform.apply(x, { 2: [-1, 0, 0, 1, w, 0], 3: [-1, 0, 0, -1, w, h], 4: [1, 0, 0, -1, 0, h], 5: [0, 1, 1, 0, 0, 0], 6: [0, 1, -1, 0, h, 0], 7: [0, -1, -1, 0, h, w], 8: [0, -1, 1, 0, 0, w] }[o] || [1, 0, 0, 1, 0, 0]);
    x.drawImage(bm, 0, 0, w, h); try { bm.close(); } catch (_) {}
    return c;
  }

  // skrá → canvas (eigin stærð, ≤ 40 MP, hvítur grunnur)
  async function iCanvas(file) {
    const erPdf = erPdfSkra(file);
    if (erPdf) {
      const lib = await pdfjs(), pdf = await lib.getDocument({ data: await file.arrayBuffer() }).promise, sida = await pdf.getPage(1);
      const v1 = sida.getViewport({ scale: 1 }), k = kvardiFrum(v1.width, v1.height, 8), vp = sida.getViewport({ scale: k });
      const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      await sida.render({ canvasContext: x, viewport: vp }).promise;
      return c;
    }
    if (erTiff(file)) return tifICanvas(file);
    // B-6 (25.11.2026): símamyndir (JPEG) geyma snúninginn í EXIF-Orientation — raw-dílarnir eru ósnúnir. Án
    // imageOrientation:'from-image' kom teikningin á hlið. Vafri sem þekkir ekki valkostinn fær ósnúna mynd (eins og áður).
    let bm;
    try { bm = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch (_) { bm = await createImageBitmap(file); }
    const k = kvardi(bm.width, bm.height, 1);
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bm.width * k)); c.height = Math.max(1, Math.round(bm.height * k));
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(bm, 0, 0, c.width, c.height);
    try { bm.close(); } catch (_) {}
    return c;
  }

  const hladaMynd = url => new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => rej(new Error('myndin hlóðst ekki')); i.src = url; });

  async function vistaBord(cid) {
    const TB = window.TeiknBord, TV = window.TeiknVistun;
    if (!TB || !TB.samstilla || !TB.haedir || !TV || !TV.skrifa) return false;
    TB.samstilla();
    const hs = TB.haedir();
    if (!hs || !hs.length || hs.some(h => /^(blob|data):/.test(String(h.image_url || '')))) return false;
    const gogn = JSON.parse(JSON.stringify(hs)); gogn.forEach(h => { delete h.pdfReynt; });
    const r = await TV.skrifa(cid, { company_id: cid, markers: gogn[0].markers, image_url: gogn[0].image_url || null, haedir: gogn, updated_at: new Date().toISOString() });
    if (r && r.error) return false;
    if (TB.skraVistad) TB.skraVistad(cid, gogn);
    return true;
  }

  async function hladaUpp(inp, gamla) {
    const FP = window.FloorPlan, f = inp && inp.files && inp.files[0];
    if (!f) return;
    const cid = FP && FP.companyId;
    if (!cid || !window.DB || !DB.sb) return gamla(inp);
    if (f.size > HAMARK_MB * 1024 * 1024) { segja('Hámark skráarstærðar er ' + HAMARK_MB + ' MB', true); return; }
    segja('Hleð upp teikningunni… (stór skrá getur tekið smástund)');
    try {
      // glugginn er enn að hlaða gömlu myndinni hæðarinnar (stór skönnun): sú mynd kæmi annars á eftir okkar og yfirskrifaði hana
      for (let i = 0; i < 60 && !FP.bgImage; i++) {
        const h0 = window.TeiknBord && TeiknBord.haedir && TeiknBord.haedir()[TeiknBord.virk ? TeiknBord.virk() : 0];
        if (!h0 || !h0.image_url) break;
        await bida(500);
      }
      const c = await iCanvas(f);
      const blob = await new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('myndin varð ekki til'))), 'image/jpeg', 0.92));
      const stofn = 'teikning-upp/' + cid + '/' + Date.now().toString(36) + '-' + slug(f.name), slod = stofn + '.jpg';
      const frumE = erPdfSkra(f) ? 'pdf' : erTiff(f) ? 'tif' : '';
      let frumUrl = '';
      if (frumE) {
        const uf = await DB.sb.storage.from(FATA).upload(stofn + '.' + frumE, f, { contentType: frumE === 'pdf' ? 'application/pdf' : 'image/tiff', upsert: true, cacheControl: '31536000' });
        if (uf && uf.error) console.warn('[480] frumskrá', uf.error); else frumUrl = DB.sb.storage.from(FATA).getPublicUrl(stofn + '.' + frumE).data.publicUrl;
      }
      const up = await DB.sb.storage.from(FATA).upload(slod, blob, { contentType: 'image/jpeg', upsert: true, cacheControl: '31536000' });
      if (up && up.error) throw new Error(up.error.message || 'upphleðsla mistókst');
      const pub = DB.sb.storage.from(FATA).getPublicUrl(slod), url = pub && pub.data && pub.data.publicUrl;
      if (!url) throw new Error('engin slóð á myndina');
      const img = await hladaMynd(url);
      const dm = document.getElementById('fp-drop-msg'); if (dm) dm.style.display = 'none';
      if (!FP.plans[cid]) FP.plans[cid] = { markers: [], imageUrl: url }; else FP.plans[cid].imageUrl = url;
      FP.bgImage = img;
      const cv = document.getElementById('fp-canvas'); if (cv) cv.style.display = 'block';
      try { FP._renderCanvas(); FP._renderPanel(); } catch (_) {}
      // 383 (beita) setur h.image_url = slóðin á næsta ramma — bíða eftir því áður en borðið vistast
      for (let i = 0; i < 12; i++) { await bida(250); const h = window.TeiknBord && TeiknBord.haedir && TeiknBord.haedir()[TeiknBord.virk ? TeiknBord.virk() : 0]; if (h && h.image_url === url) break; }
      // ný teikning á hæð sem átti aðra: fasta vinnumyndin (og „leiðrétt“-merkið) áttu við gömlu myndina — annars sést gamla teikningin áfram
      try { const hh = window.TeiknBord && TeiknBord.haedir()[TeiknBord.virk ? TeiknBord.virk() : 0]; if (hh && (hh.vinnumynd || hh.leidrett)) { delete hh.vinnumynd; delete hh.leidrett; }
        if (hh && hh.image_url === url) { delete hh.source_image_url; delete hh.source_pdf_url; delete hh.source_tiff_url; delete hh.source_storage_image_url; if (frumUrl) { hh.source_storage_image_url = url; hh[frumE === 'pdf' ? 'source_pdf_url' : 'source_tiff_url'] = frumUrl; } }
      } catch (_) {}
      const vistad = await vistaBord(cid).catch(() => false);
      segja(vistad ? '✓ Teikningin er vistuð á staðinn (' + c.width + '×' + c.height + ' px' + (frumUrl ? ', frumskráin geymd' : '') + ') — komin á allar vélar.' : '✓ Teikningin er í geymslu — ýttu á „Vista" til að festa hana á staðinn.');
    } catch (e) {
      console.warn('[480] upphleðsla', e);
      segja('Náði ekki að hlaða upp: ' + ((e && e.message) || e), true);
    } finally { try { inp.value = ''; } catch (_) {} }
  }

  function tengja() {
    const FP = window.FloorPlan;
    if (!FP || typeof FP.handleUpload !== 'function' || FP.handleUpload.__480) return !!(FP && FP.handleUpload && FP.handleUpload.__480);
    const gamla = FP.handleUpload.bind(FP);
    const ny = function (inp) { return hladaUpp(inp, gamla); };
    ny.__480 = true;
    FP.handleUpload = ny;
    return true;
  }
  if (!tengja()) { const t = setInterval(() => { if (tengja()) clearInterval(t); }, 500); setTimeout(() => clearInterval(t), 60000); }

  /* 26.11.2026 (Agnar: „að ég geti paste screenshots inn í myndagluggann"): sveitarfélög eins og Mosfellsbær skila .TIF af
   * hýsli sem vafrinn hvorki sækir né les („Náði ekki í myndina"). Þá opnar Agnar teikninguna hjá sveitarfélaginu, tekur
   * skjáskot og LÍMIR það beint inn þegar teikningaglugginn er opinn — fer um sömu upphleðslu (hladaUpp) og „Hlaða upp".
   * Aðeins þegar #modal-floorplan er opinn, og aðeins ef úrklippan ber mynd (annars truflar það venjulegt líming). */
  function limThondlun(e) {
    const modal = document.getElementById('modal-floorplan');
    if (!modal || getComputedStyle(modal).display === 'none') return;
    const mark = e.target && e.target.closest && e.target.closest('input,textarea,[contenteditable="true"]');
    if (mark) return;                                   // ekki stela límingu úr textareit (t.d. athugasemd)
    const items = (e.clipboardData && e.clipboardData.items) || [];
    let file = null;
    for (let i = 0; i < items.length; i++) { const it = items[i]; if (it.kind === 'file' && /^image\//.test(it.type)) { file = it.getAsFile(); break; } }
    if (!file) return;
    e.preventDefault();
    if (!file.name || file.name === 'image.png') { try { file = new File([file], 'skjaskot-' + Date.now() + '.png', { type: file.type || 'image/png' }); } catch (_) {} }
    const FP = window.FloorPlan;
    if (!FP || !FP.companyId) { segja('Opnaðu teikningu á fyrirtæki fyrst, svo límdu skjáskotið.', true); return; }
    segja('Les skjáskotið inn…');
    hladaUpp({ files: [file], value: '' }, function () { segja('Gat ekki lesið úrklippuna.', true); });
  }
  document.addEventListener('paste', limThondlun, true);

  window.TeiknHladaUpp = { hladaUpp, vistaBord, lim: limThondlun };
})();
