/* 375 — Teikning-borð: vista staðsetningar á ÞJÓN (Supabase) svo þær berist milli
 * allra 4 vélanna (SAMSTILLT MILLI VÉLA). Áður var eingöngu localStorage per vafra.
 *
 * Skreytir FloorPlan (js/scanner.js):
 *   • save  → upsert á public.teikning_bord (auk localStorage sem áður).
 *   • load  → localStorage strax (offline) OG sókn á þjón sem RÆÐUR (berst milli véla).
 * Markers eru í native-pixlum myndarinnar — sama og modal-borðið notar.
 * Hleðst á EFTIR newfeatures.js (sem breytir blob:→dataURL á save) og patch 374.
 */
(function () {
  if (window.__teiknVistunSett) return;
  window.__teiknVistunSett = true;

  var TAFLA = 'teikning_bord';

  /* ── EIN SKRIFLEIÐ, SAMEINUÐ VIÐ FERSKA RÖÐ (05.10.2026) ──
   * Þrír staðir skrifuðu ALLA röðina (hæðir, skurð, merki) úr minni vafrans án þess að líta á þjóninn: Vista (hér),
   * hver færsla merkis (433) og „Opna í TurboPaint" (383). Gluggi sem stóð opinn í símanum skrifaði því yfir það sem
   * önnur vél hafði gert á meðan — skurð, nýja hæð, merki á sömu hæð — þegjandi (SAMSTILLT MILLI VÉLA: fjórar tölvur
   * og sími í sömu gögnum). Nú fer allt um skrifa(): röðin er lesin fersk rétt fyrir skrif, og hafi einhver annar
   * skrifað síðan þessi vafri sá hana síðast (_sed) er sameinað í stað þess að yfirskrifa:
   *   • stillingar hæðar (skurður, Skýrari/fest, veggir, eldVal …) koma af þjóninum — þær vistar 383 sér, jafnóðum;
   *   • merki þessa vafra standa; merki sem ÖNNUR vél bætti við á sömu hæð haldast; merki sem var eytt HÉR kemur ekki aftur;
   *   • hæð sem önnur vél bætti við helst; hæð sem var eytt HÉR kemur ekki aftur; tæki er aðeins á einni hæð.
   * Eftir sameinuð skrif er ritillinn uppfærður með niðurstöðunni, svo næstu skrif byggi ekki á úreltu minni. */
  var _sed = {};      // cid → { t, ids, merki } — röðin eins og ÞESSI vafri sá hana síðast (sókn eða eigin skrif)
  function timi(t) { var n = Date.parse(t); return isNaN(n) ? 0 : n; }
  /* ── ÞRÍHLIÐA SAMANBURÐUR (24.12.2026) ──
   * _sed bar aðeins AUÐKENNI merkjanna. Sameiningin vissi því ekki hver breytti hverju og merki þessa vafra unnu alltaf: sími
   * sem hafði legið opinn frá morgni færði tæki aftur á gamla staðinn, lífgaði við merki og hæðir sem hin vélin (eða
   * TurboPaint) hafði eytt og setti gömlu teikninguna yfir þá nýju, um leið og eitt merki var snert. Nú geymir _sed gildin
   * sjálf eins og þau voru síðast á þjóninum: það sem er ÓBREYTT HÉR fylgir þjóninum, það sem var breytt hér stendur. */
  var HAEDARREITIR = ['nafn', 'image_url', 'frum', 'stimpilStaerd', 'golfRymi'];
  function lykill(m) { return m && m.unitId != null ? String(m.unitId) : null; }
  function sneid(haedir, updated_at) {   // eintak (ekki tilvísun): ritillinn breytir hæðunum í minni á eftir
    var hs = Array.isArray(haedir) ? haedir : [], ut = { t: timi(updated_at), ids: [], merki: {}, gildi: {}, reitir: {} };
    hs.forEach(function (h) {
      if (!h || !h.id) return;
      var g = {}, r = {};
      (h.markers || []).forEach(function (m) { var k = lykill(m); if (k) g[k] = JSON.stringify(m); });
      HAEDARREITIR.forEach(function (k) { if (h[k] !== undefined) r[k] = JSON.stringify(h[k]); });
      ut.ids.push(h.id); ut.merki[h.id] = Object.keys(g); ut.gildi[h.id] = g; ut.reitir[h.id] = r;
    });
    return ut;
  }
  function einsMerki(a, b) {   // hliðrun skurðarins fram og til baka má muna broti úr díl
    if (!a || !b) return false;
    if (Math.abs((+a.x || 0) - (+b.x || 0)) > 0.51 || Math.abs((+a.y || 0) - (+b.y || 0)) > 0.51) return false;
    var K = {}; Object.keys(a).concat(Object.keys(b)).forEach(function (k) { if (k !== 'x' && k !== 'y') K[k] = 1; });
    return Object.keys(K).every(function (k) { return JSON.stringify(a[k]) === JSON.stringify(b[k]); });
  }
  // Merki einnar hæðar. Skilar { halda: merki héðan (eða nýrri útgáfa þjónsins af þeim), baeta: merki þjónsins sem vantar hér }
  function merkiHaedar(minM, fersM, sed, hid) {
    var grunn = (sed && sed.gildi && sed.gildi[hid]) || null, sedHer = (sed && sed.merki && sed.merki[hid]) || null;
    var F = {}, her = {}; (fersM || []).forEach(function (m) { var k = lykill(m); if (k) F[k] = m; });
    var halda = [];
    (minM || []).forEach(function (m) {
      var k = lykill(m); if (!k) { halda.push(m); return; }
      her[k] = 1;
      var g = grunn && grunn[k] ? JSON.parse(grunn[k]) : null, obreytt = !!g && einsMerki(m, g);
      if (obreytt) { if (F[k]) halda.push(F[k]); return; }            // óbreytt hér: þjónninn ræður, líka um eyðingu og flutning
      if (g && F[k] && sed.gamalt && !einsMerki(F[k], g)) { halda.push(F[k]); return; }   // gömul óvistuð breyting víkur fyrir nýrri
      halda.push(m);
    });
    var baeta = (fersM || []).filter(function (m) {
      var k = lykill(m);
      if (!k || her[k]) return false;
      return !(sedHer && sedHer.indexOf(k) >= 0);                     // var séð hér áður og vantar nú → eytt hér
    });
    return { halda: halda, baeta: baeta };
  }
  function obreyttHaed(h, sed) {
    var g = sed && sed.gildi && sed.gildi[h.id], r = sed && sed.reitir && sed.reitir[h.id];
    if (!g || !r) return false;
    var n = 0, ok = (h.markers || []).every(function (m) { var k = lykill(m); if (!k) return false; n++; return !!g[k] && einsMerki(m, JSON.parse(g[k])); });
    return ok && n === Object.keys(g).length && JSON.stringify(h.image_url === undefined ? null : h.image_url) === (r.image_url || 'null');
  }
  function sja(cid, updated_at, haedir) { _sed[cid] = sneid(haedir, updated_at); }
  // HREIN: hæðir þessa vafra (minar) ofan á ferskar hæðir þjónsins. sed = það sem þessi vafri sá síðast, eða null.
  function sameinaVidFerska(minar, ferskar, sed) {
    if (!Array.isArray(ferskar) || !ferskar.length) return minar;
    if (!Array.isArray(minar) || !minar.length) return ferskar;
    var eftirId = {}; ferskar.forEach(function (f) { if (f && f.id) eftirId[f.id] = f; });
    var notad = {}, minMerki = {};
    var breytt = function (l, f, k) {   // var reitnum breytt HÉR síðan röðin sást síðast? (án grunns: já, eins og áður)
      var r = sed && sed.reitir && sed.reitir[f.id];
      return !r || JSON.stringify(l[k]) !== r[k];
    };
    var lidir = minar.map(function (l) {
      if (!l) return { l: l };
      var f = l.id && eftirId[l.id];
      // Þessi vafri sá röðina aldrei (sed === null): auðkenni hæðar hér getur verið gervi — þá ræður sama mynd.
      if (!f && !sed && l.image_url) f = ferskar.filter(function (q) { return q && q.id && !notad[q.id] && !minar.some(function (o) { return o && o.id === q.id; }) && q.image_url === l.image_url; })[0];   // 10.11.2026: aldrei para tvær myndlausar hæðir (null===null)
      if (!f) {
        // Hæð sem þjónninn þekkir ekki: ný hér → stendur. Eytt annars staðar og óbreytt hér → fer. Tóm gervihæð (glugginn
        // opnaður áður en röðin kom, sed === null) → fer, annars varð til auð „1. hæð" fremst.
        var nyHer = window.TeiknBord && TeiknBord.erNyHer && TeiknBord.erNyHer(l.id);
        if (sed && sed.ids && sed.ids.indexOf(l.id) >= 0 && !nyHer && obreyttHaed(l, sed)) return null;
        if (!sed && !nyHer && !l.image_url && !(l.markers || []).length) return null;
        return { l: l };
      }
      notad[f.id] = 1;
      var samaMynd = (l.image_url || null) === (f.image_url || null);
      var festHjaMer = !!l.image_url && !!f.image_url && l.source_image_url === f.image_url;
      var festAThjoni = !!l.image_url && f.source_image_url === l.image_url;
      if (!samaMynd && !festHjaMer && !festAThjoni) {
        // Önnur teikning á hæðinni. Var skipt um hana annars staðar (óbreytt hér) fylgir hæðin þjóninum; merki sem voru sett
        // HÉR á gömlu myndina haldast með svo ekkert týnist. Annars var skipt um hana hér og hæðin héðan stendur.
        if (!sed || !sed.reitir || !sed.reitir[f.id] || breytt(l, f, 'image_url')) return { l: l };
        var g = (sed.gildi && sed.gildi[f.id]) || {}, a = {}; (f.markers || []).forEach(function (m) { var k = lykill(m); if (k) a[k] = 1; });
        return { l: l, f: f, ny: true, merki: { halda: (f.markers || []).slice(), baeta: (l.markers || []).filter(function (m) { var k = lykill(m); return k && !g[k] && !a[k]; }) } };
      }
      return { l: l, f: f, festHjaMer: festHjaMer, merki: merkiHaedar(l.markers, f.markers, sed, f.id) };
    }).filter(Boolean);
    lidir.forEach(function (x) { ((x.f ? x.merki.halda : (x.l && x.l.markers)) || []).forEach(function (m) { var k = lykill(m); if (k) minMerki[k] = 1; }); });
    var ut = lidir.map(function (x) {
      var l = x.l, f = x.f; if (!f) return l;
      var n = {}; Object.keys(f).forEach(function (k) { n[k] = f[k]; });  // stillingar þjónsins
      n.markers = x.merki.halda.concat(x.merki.baeta.filter(function (m) { return !minMerki[lykill(m)]; }));   // er þegar hér (þessi hæð eða önnur) → ekki tvisvar
      if (x.ny) return n;
      if (x.festHjaMer) {
        n.image_url = l.image_url;
        n.source_image_url = l.source_image_url;
        n.source_storage_image_url = l.source_storage_image_url;
        n.source_pdf_url = l.source_pdf_url;
        n.source_tiff_url = l.source_tiff_url;
      }
      if (breytt(l, f, 'nafn')) n.nafn = l.nafn;
      if (l.frum && breytt(l, f, 'frum')) n.frum = l.frum;
      if (l.stimpilStaerd !== undefined && breytt(l, f, 'stimpilStaerd')) n.stimpilStaerd = l.stimpilStaerd;
      if (l.golfRymi !== undefined && breytt(l, f, 'golfRymi')) n.golfRymi = l.golfRymi;   // máluð gólf (383 „Gólf“) — annars kæmi gildi þjónsins í staðinn
      // Föst vinnumynd hæðarinnar (445): sú nýrri gildir, hvorum megin sem hún var smíðuð.
      if (l.vinnumynd && (!f.vinnumynd || String(l.vinnumynd.t || '') > String(f.vinnumynd.t || ''))) n.vinnumynd = l.vinnumynd;
      return n;
    });
    ferskar.forEach(function (f) {
      if (!f || !f.id || notad[f.id]) return;
      if (sed && sed.ids && sed.ids.indexOf(f.id) >= 0) return;           // var séð hér áður og vantar nú → eytt hér
      var n = {}; Object.keys(f).forEach(function (k) { n[k] = f[k]; });
      n.markers = (f.markers || []).filter(function (m) { var k = lykill(m); return !k || !minMerki[k]; });
      ut.push(n);                                                         // hæð sem önnur vél bætti við
    });
    return ut.length ? ut : ferskar;
  }
  // Röð þjónsins er komin og glugginn er opinn: hæðir og stillingar þjónsins gilda, en merki sem voru sett, færð eða tekin HÉR
  // síðan grunnurinn (sed) var lesinn haldast. Án grunns ræður þjónninn einn. HREIN.
  function beraMerkiYfir(ferskar, minar, sed) {
    if (!sed || !sed.gildi || !Array.isArray(ferskar) || !Array.isArray(minar)) return { haedir: ferskar, breytt: false };
    var eftirId = {}; minar.forEach(function (l) { if (l && l.id) eftirId[l.id] = l; });
    var lidir = ferskar.map(function (f) {
      var l = f && f.id && eftirId[f.id];
      if (!l || !sed.gildi[f.id] || (l.image_url || null) !== (f.image_url || null)) return { f: f };
      return { f: f, merki: merkiHaedar(l.markers, f.markers, sed, f.id) };
    });
    var minMerki = {}, breytt = false;
    lidir.forEach(function (x) { if (x.merki) x.merki.halda.forEach(function (m) { var k = lykill(m); if (k) minMerki[k] = 1; }); });
    var ut = lidir.map(function (x) {
      if (!x.f) return x.f;
      var m = x.merki ? x.merki.halda.concat(x.merki.baeta.filter(function (q) { return !minMerki[lykill(q)]; })) : (x.f.markers || []).filter(function (q) { var k = lykill(q); return !k || !minMerki[k]; });
      var a = {}; (x.f.markers || []).forEach(function (q) { var k = lykill(q); if (k) a[k] = q; });
      if (m.length !== (x.f.markers || []).length || m.some(function (q) { var k = lykill(q); return k && !einsMerki(q, a[k]); })) breytt = true;
      return Object.assign({}, x.f, { markers: m });
    });
    return { haedir: breytt ? ut : ferskar, breytt: breytt };
  }
  function uppfaeraRitil(cid, row, grunnur, tilraun) {
    try {
      if (!window.FloorPlan || FloorPlan.companyId !== cid) return;
      if (window.TeiknMerking && TeiknMerking.iDragi && TeiknMerking.iDragi() && (tilraun || 0) < 6) { setTimeout(function () { uppfaeraRitil(cid, row, grunnur, (tilraun || 0) + 1); }, 700); return; }
      var plan = FloorPlan.plans[cid] || (FloorPlan.plans[cid] = { markers: [] });
      row = medRitli(cid, row, grunnur).row;   // merki sem voru snert meðan skrifin voru á leiðinni
      plan.markers = Array.isArray(row.markers) ? row.markers : [];
      if (typeof FloorPlan.__eftirSokn === 'function') FloorPlan.__eftirSokn(cid, row);
      beitaAServer(cid, row);
    } catch (e) { console.warn('[375] uppfæra ritil', e && e.message); }
  }
  function medRitli(cid, row, grunnur) {
    var plan = window.FloorPlan && FloorPlan.companyId === cid && FloorPlan.plans[cid];
    if (!grunnur || !plan || !Array.isArray(plan.haedir) || !plan.haedir.length || !Array.isArray(row.haedir) || !row.haedir.length) return { row: row, breytt: false };
    try { if (window.TeiknBord && TeiknBord.samstilla) TeiknBord.samstilla(); } catch (_) {}
    var b = beraMerkiYfir(row.haedir, plan.haedir, grunnur);
    return b.breytt ? { row: Object.assign({}, row, { haedir: b.haedir, markers: (b.haedir[0] && b.haedir[0].markers) || [] }), breytt: true } : { row: row, breytt: false };
  }
  /* 23.10.2026 — Agnar vistaði teikningu á Steypustöðina Borgarnesi og slóðin sem
   * fór á þjóninn var `blob:https://slokkvitaeki.netlify.app/4f306091-…`.
   *
   * Blob-slóð lifir AÐEINS í þeim vafraflipa sem bjó hana til. Hún var því dauð um
   * leið og hún var vistuð: teikningin hefði verið auð við næstu opnun og var auð
   * hjá hinum vélunum frá fyrstu stundu. Merkin sem sett voru ofan á hana héngu á
   * engu — og ekkert af þessu sést fyrr en borðið er opnað aftur.
   *
   * 383 BAR ÞESSA VÖRN FYRIR en aðeins á TurboPaint-leiðinni
   * (`vistaHaedirFyrirTurboPaint`). Agnar ýtti á 💾 Vista, sem fer hér um, og þar
   * var engin vörn. Hún á heima HÉR því þetta er eina leiðin sem öll skrif fara um.
   *
   * Gagnagrunnurinn hafnar þessu líka (trigger `teikning_bord_bannadar_slodir`,
   * sett sama dag) — það er endanlega vörnin, því sjö skrár skrifa í töfluna og sú
   * áttunda myndi ekki vita af reglunni. Þessi hér er til svo notandinn fái
   * læsilega skýringu í stað gagnagrunnsvillu. */
  var BONNUD = /^(blob|data):/i;
  function blobSlodir(row) {
    var ut = [];
    if (row && typeof row.image_url === 'string' && BONNUD.test(row.image_url)) ut.push('efsta myndin');
    if (row && Array.isArray(row.haedir)) row.haedir.forEach(function (h, i) {
      if (h && typeof h.image_url === 'string' && BONNUD.test(h.image_url)) ut.push((h.nafn || ('hæð ' + (i + 1))));
    });
    return ut;
  }
  /* 18.11.2026 (yfirferð teikninga): 16 merki í 8 húsum báru SAMA auðkenni á 2–6 hæðum (tillögur „n:…" úr greiningu
   * 22.10). Sameiningin hér að ofan telur auðkenni einstakt yfir allar hæðir („tæki er aðeins á einni hæð"), svo þegar
   * önnur vél vistaði féllu eintökin á hinum hæðunum þegjandi burt. Reglan er sú sama og gagnaleiðréttingin sama dag:
   * fyrsta hæðin heldur auðkenninu, hinar fá „-h<röð hæðar, 1 = fyrsta>". Ákveðin regla, svo vafri og þjónn gefi sama nafn.
   * Aðeins tillögur/ný merki (ekki tölustafa-auðkenni skráðra tækja — þar er tvítak villa sem á að sjást, ekki fela). */
  function einkvaemAudkenni(haedir) {
    if (!Array.isArray(haedir)) return 0;
    var sed = {}, n = 0;
    haedir.forEach(function (h, i) {
      if (!h || !Array.isArray(h.markers)) return;
      var her = {};
      h.markers.forEach(function (m) {
        if (!m || m.unitId == null) return;
        var k = String(m.unitId);
        if (/^\d+$/.test(k)) return;
        if (sed[k] != null && sed[k] !== i && !her[k]) { m.unitId = k + '-h' + (i + 1); n++; }
        else { sed[k] = i; her[k] = 1; }
      });
    });
    return n;
  }
  /* ── ÓVISTAÐ SÉST OG ER REYNT AFTUR (24.12.2026) ──
   * Færsla merkis í lélegu sambandi brást með console.warn einu saman; næsta opnun sótti röð þjónsins og færslan var horfin.
   * Nú: rauð rönd í glugganum, ný tilraun þegar samband kemst á (og á 20–90 s fresti), og grunnurinn sem breytingin var gerð
   * ofan á geymist í vafranum (fp_ov_<félag>) svo hún finnist aftur þótt flipanum sé lokað. */
  // fp_ov_<staður>: útbox, ekki staða — breyting sem komst ekki á þjóninn bíður hér og fer um leið og vistun tekst
  var OV = 'fp_ov_', _rod = {}, _fj = {}, _ov = {}, _tilr = {}, _vistad = {}, _hafnad = {}, _bid = 0;
  function lesaOv(cid) { if (_ov[cid]) return _ov[cid]; try { return JSON.parse(localStorage.getItem(OV + cid) || 'null'); } catch (_) { return null; } }
  function merkjaOv(cid) {
    if (lesaOv(cid)) return;
    _ov[cid] = { t: Date.now(), grunnur: _sed[cid] || null };
    try { localStorage.setItem(OV + cid, JSON.stringify(_ov[cid])); } catch (_) { /* fullt: minnið dugar meðan flipinn lifir */ }
  }
  // Útboxið er grunnurinn OG röðin sjálf. Ný hæð eða nýtt heiti sem komst ekki á þjóninn var hvergi í vafranum (aðeins sumar
  // leiðir skrifuðu fp_) og hvarf þegar flipinn var endurhlaðinn, þótt röndin lofaði nýrri tilraun.
  function geymaHer(cid, row) {
    if (!row || !Array.isArray(row.haedir) || !row.haedir.length) return false;
    try { localStorage.setItem('fp_' + cid, JSON.stringify({ markers: row.markers || [], imageUrl: row.image_url || null, haedir: row.haedir })); return true; } catch (_) { return false; }
  }
  function hreinsaOv(cid) { delete _ov[cid]; delete _tilr[cid]; try { localStorage.removeItem(OV + cid); } catch (_) {} rond(cid, null); }
  function rond(cid, texti, anTilraunar) {
    try {
      var el = document.getElementById('fp-ovistad'), m = document.getElementById('modal-floorplan');
      if (!texti || !m || !window.FloorPlan || FloorPlan.companyId !== cid) { if (el) el.remove(); return; }
      var hys = m.querySelector('#fp-main') || m;
      if (!el || !hys.contains(el)) {
        if (el) el.remove();
        el = document.createElement('div'); el.id = 'fp-ovistad'; el.setAttribute('role', 'alert');
        el.style.cssText = 'position:absolute;left:50%;transform:translateX(-50%);bottom:64px;z-index:9;display:flex;align-items:center;gap:10px;max-width:calc(100% - 20px);padding:8px 8px 8px 14px;border-radius:10px;background:#8a1010;color:#fff;font:600 13px/1.35 system-ui,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.45)';
        hys.appendChild(el);
      }
      el.textContent = '';
      var t = document.createElement('span'); t.textContent = texti; el.appendChild(t);
      if (!anTilraunar) {
        var b = document.createElement('button'); b.type = 'button'; b.textContent = 'Reyna núna';
        b.style.cssText = 'flex:none;min-height:44px;padding:0 16px;border:0;border-radius:8px;background:#fff;color:#8a1010;font:700 13px system-ui,sans-serif;cursor:pointer';
        b.addEventListener('click', function (e) { e.stopPropagation(); t.textContent = 'Vista…'; endurreyna(cid); });
        el.appendChild(b);
      }
    } catch (_) {}
  }
  // Röðin eins og hún stendur hér: opni ritillinn, annars skyndiminnið
  function rodUrMinni(cid) {
    var p = null;
    if (window.FloorPlan && FloorPlan.companyId === cid && FloorPlan.plans[cid] && document.getElementById('modal-floorplan')) {
      try { if (window.TeiknBord && TeiknBord.samstilla) TeiknBord.samstilla(); } catch (_) {}
      p = FloorPlan.plans[cid];
    }
    if (!p || !Array.isArray(p.haedir) || !p.haedir.length) { try { p = JSON.parse(localStorage.getItem('fp_' + cid) || 'null'); } catch (_) { p = null; } }
    if (!p || !Array.isArray(p.haedir) || !p.haedir.length) return null;
    var hs = JSON.parse(JSON.stringify(p.haedir)); hs.forEach(function (h) { delete h.pdfReynt; });
    return { company_id: cid, markers: hs[0].markers || [], image_url: hs[0].image_url || null, haedir: hs, updated_at: new Date().toISOString() };
  }
  function endurreyna(cid) {
    var r = lesaOv(cid) && rodUrMinni(cid);
    if (!r) { hreinsaOv(cid); return Promise.resolve({ error: null }); }
    if (!_sed[cid]) _sed[cid] = grunnurOv(cid);
    return skrifa(cid, r);
  }
  function grunnurOv(cid) {   // grunnur óvistaðrar breytingar; eldri en sólarhringur víkur hún fyrir nýrri breytingu á sama merki
    var o = lesaOv(cid); if (!o) return null;
    return o.grunnur ? Object.assign({}, o.grunnur, { t: 0, gamalt: Date.now() - (o.t || 0) > 864e5 }) : null;
  }
  function tilrauna() {
    clearTimeout(_bid);
    var opid = window.FloorPlan && FloorPlan.companyId, biða = Object.keys(_ov);
    if (!biða.length) return;
    var n = Math.max.apply(null, biða.map(function (c) { return _tilr[c] || 0; }));
    _bid = setTimeout(function () {
      Object.keys(_ov).forEach(function (c) { if (!_fj[c] && (_tilr[c] || 0) < 12) endurreyna(isNaN(+c) ? c : +c); });
    }, opid && _ov[opid] && n < 3 ? 20000 : 90000);
  }
  window.addEventListener('online', function () { Object.keys(_ov).forEach(function (c) { _tilr[c] = 0; if (!_fj[c]) endurreyna(isNaN(+c) ? c : +c); }); });

  function medFresti(kall) {
    return new Promise(function (ok, nei) {
      var t = setTimeout(function () { nei(new Error('þjónninn svaraði ekki')); }, 25000);
      Promise.resolve(kall).then(function (r) { clearTimeout(t); ok(r); }, function (e) { clearTimeout(t); nei(e); });
    });
  }
  // Skilar loforði um { error, sameinad }. row = { company_id, markers, image_url, updated_at, haedir? }.
  // Ein skrif í einu á félag: tvær hraðar færslur skrifuðu áður samhliða ofan á sama lestur.
  /* 25.12.2026: fyrsta hæðin er aðalmynd staðarins — prófíllinn, TurboPaint og opnun gluggans lesa hana. Ný tóm hæð sem á heima
   * fremst (Kjallari) bíður því aftan við fyrstu hæð sem á teikningu þar til hennar eigin er komin. Glugginn heldur sinni röð og
   * hún vistast með næstu skrifum. */
  function tomEkkiFremst(row) {
    var hs = row.haedir; if (!Array.isArray(hs) || !hs[0] || hs[0].image_url) return;
    var i = hs.findIndex(function (h) { return h && h.image_url; }); if (i < 1) return;
    row.haedir = [hs[i]].concat(hs.slice(0, i), hs.slice(i + 1));
    row.markers = hs[i].markers || []; row.image_url = hs[i].image_url;
  }
  function skrifa(cid, row) {
    if (!cid || !row || !window.DB || !DB.sb) return Promise.resolve({ error: new Error('engin tenging') });
    tomEkkiFremst(row);
    var blob = blobSlodir(row);
    if (blob.length) {
      var bt = 'Teikningin er enn aðeins til í þessum vafra (' + blob.join(', ') + ') — hún myndi birtast auð hjá öllum öðrum. Sæktu teikninguna af sveitarfélaginu eða hlaðið henni upp áður en þú vistar.';
      _hafnad[cid] = true;   // ekkert fór á þjóninn: staðan við hliðina á „Vista“ má ekki segja annað
      return Promise.resolve({ error: new Error(bt) });
    }
    delete _hafnad[cid]; merkjaOv(cid); geymaHer(cid, row);
    // Grunnurinn er sá sem gilti ÞEGAR kallað var: berist röð þjónsins á meðan (taka) eru þessar hæðir enn byggðar á þeim eldri.
    // Séu önnur skrif í gangi er þetta framhald af þeim: takist þau er grunnurinn það sem þau sendu.
    var g0 = _sed[cid] || null, framhald = (_fj[cid] || 0) > 0;
    _fj[cid] = (_fj[cid] || 0) + 1;
    var p = (_rod[cid] || Promise.resolve()).then(function (fyrri) { return skrifaNu(cid, row, framhald && fyrri && !fyrri.error && fyrri.sent ? fyrri.sent : g0); }).catch(function (e) { return { error: e || new Error('náði ekki í þjóninn') }; }).then(function (r) {
      _fj[cid]--;
      if (r && r.error) {
        _tilr[cid] = (_tilr[cid] || 0) + 1;
        console.warn('[375] vistun', r.error.message || r.error);
        rond(cid, '⚠ Óvistað: ' + (navigator.onLine === false ? 'ekkert netsamband' : (r.error.message || 'náði ekki í þjóninn')) + '. Reyni aftur sjálfkrafa.');
        tilrauna();
      } else if (!_fj[cid]) { hreinsaOv(cid); _vistad[cid] = Date.now(); }
      return r;
    });
    _rod[cid] = p;
    return p;
  }
  // Sama gildi óháð röð lykla (jsonb raðar þeim sjálft); undefined og reitir sem JSON sleppir teljast ekki með
  function kanon(v) { return Array.isArray(v) ? v.map(kanon) : v && typeof v === 'object' ? Object.keys(v).sort().reduce(function (o, k) { if (v[k] !== undefined) o[k] = kanon(v[k]); return o; }, {}) : v; }
  function sama(a, b) { return JSON.stringify(kanon(a)) === JSON.stringify(kanon(b)); }
  function somuHaedir(a, b) {
    return a.length === b.length && a.every(function (h, i) {
      var g = b[i], ma = h.markers || [], mb = g.markers || [];
      return ma.length === mb.length && ma.every(function (m, j) { return einsMerki(kanon(m), kanon(mb[j])); }) && sama(Object.assign({}, h, { markers: 0 }), Object.assign({}, g, { markers: 0 }));
    });
  }
  async function skrifaNu(cid, row, grunnur) {
    var minar = Array.isArray(row.haedir) && row.haedir.length ? row.haedir : null;
    if (minar && einkvaemAudkenni(minar)) row.markers = (minar[0] && minar[0].markers) || row.markers;
    for (var tilraun = 0; tilraun < 4; tilraun++) {
      var r = await medFresti(DB.sb.from(TAFLA).select('haedir,image_url,updated_at').eq('company_id', cid).limit(1));
      // Bregðist lesturinn er EKKERT skrifað: áður fór öll röðin blint yfir það sem hinar vélarnar höfðu gert.
      if (!r || r.error) return { error: (r && r.error) || new Error('náði ekki í þjóninn') };
      var f = r.data && r.data[0], s = grunnur, sameinad = false;
      var ferskar = f && Array.isArray(f.haedir) && f.haedir.length ? f.haedir : null;
      if (ferskar && !minar && (row.image_url || null) === (ferskar[0].image_url || null)) {
        // Merkt áður en hæðirnar bárust glugganum: merkin eiga við fyrstu hæð (áður fóru þau aðeins í efsta reitinn, sem enginn les)
        minar = [Object.assign({}, ferskar[0], { markers: row.markers || [] })]; s = null;
      }
      if (ferskar && minar) {
        einkvaemAudkenni(ferskar);
        if (!s || timi(f.updated_at) !== s.t) {
          row.haedir = sameinaVidFerska(minar, ferskar, s);
          row.markers = (row.haedir[0] && row.haedir[0].markers) || [];
          row.image_url = (row.haedir[0] && typeof row.haedir[0].image_url === 'string' && row.haedir[0].image_url) || row.image_url || null;
          console.info('[375] röðin hafði breyst á þjóninum — sameinað í stað þess að yfirskrifa');
          sameinad = true;
        } else row.haedir = minar;
      }
      // 24.12.2026: sama og þjónninn á þegar → ekkert skrifað. „Opna í TurboPaint“ og lokun gluggans vistuðu áður óbreytta teikningu,
      // færðu updated_at og hver opin vél sótti þá alla röðina aftur.
      if (ferskar && minar && somuHaedir(row.haedir, ferskar) && (row.image_url || null) === (f.image_url || null)) {
        var obreytt = sneid(ferskar, f.updated_at);
        _sed[cid] = obreytt;
        if (sameinad) uppfaeraRitil(cid, row, s);
        return { error: null, sameinad: sameinad, obreytt: true, sent: sameinad ? Object.assign(sneid(minar, 0), { t: 0 }) : obreytt };
      }
      row.updated_at = new Date().toISOString();
      var mynd = Array.isArray(row.haedir) ? sneid(row.haedir, row.updated_at) : null;   // eins og hún FER, ekki eins og hún verður þegar svarið kemur
      var sent = minar ? (sameinad ? Object.assign(sneid(minar, 0), { t: 0 }) : mynd) : null;
      var w, T = DB.sb.from(TAFLA);
      if (f) {
        // Skrifað aðeins sé röðin enn eins og hún var lesin (sama vörn og 383 sjálfvistun, 474 og TurboPaint)
        var u = T.update(row).eq('company_id', cid);
        w = await medFresti((f.updated_at == null ? u.is('updated_at', null) : u.eq('updated_at', f.updated_at)).select('company_id'));
        if (w && !w.error && (!w.data || !w.data.length)) continue;                       // önnur vél á milli → lesa aftur
      } else {
        w = await medFresti(T.insert(row).select('company_id'));
        if (w && w.error && w.error.code === '23505') continue;                           // önnur vél stofnaði röðina á milli
      }
      if (!w || w.error) return { error: (w && w.error) || new Error('náði ekki í þjóninn') };
      if (mynd) _sed[cid] = mynd; else if (_sed[cid]) _sed[cid].t = timi(row.updated_at);
      if (sameinad) uppfaeraRitil(cid, row, s);
      document.dispatchEvent(new CustomEvent('profill:verk-vistad', { detail: { companyId: cid } }));
      return { error: null, sameinad: sameinad, sent: sent };
    }
    return { error: new Error('önnur vél er að vista sömu teikningu') };
  }
  // 25.11.2026 (A-1): tími (ms) sem ÞESSI vafri sá röðina síðast — sókn eða eigin skrif. 383 notar þetta til að vita hvort
  // þjónninn hafi raunverulega eitthvað nýtt (t.d. frá TurboPaint) áður en sjálfvirk endurlesa yfirskrifar opinn ritil.
  function sidast(cid) { return _sed[cid] ? _sed[cid].t : 0; }
  // síðasta vistun staðarins sem var sett í röð — þeir sem þurfa að bíða eftir henni (484 „Vista mínar fyrst“) bíða á þessu
  function lokid(cid) { return _rod[cid] || Promise.resolve(null); }
  // Staðan sem glugginn sýnir við hliðina á Vista (564): í gangi, bíður hér, eða hvenær þjónninn staðfesti síðast
  function stada(cid) { return { gengur: (_fj[cid] || 0) > 0, ovistad: !!lesaOv(cid) || !!_hafnad[cid], vistad: _vistad[cid] || 0 }; }
  window.TeiknVistun = { stada: stada, lokid: lokid, skrifa: skrifa, sja: sja, sameinaVidFerska: sameinaVidFerska, einkvaemAudkenni: einkvaemAudkenni, sidast: sidast, taka: taka, ovistad: function (cid) { return !!lesaOv(cid); } };

  function serverUpsert(cid, plan) {
    if (!cid || !plan || !window.DB || !DB.sb) return;
    var row = {
      company_id: cid,
      markers: plan.markers || [],
      image_url: plan.imageUrl || null,
      updated_at: new Date().toISOString()
    };
    // 20.09.2026 (383): hæðir, skurður og handdregnir veggir. markers/image_url hér að ofan spegla FYRSTU hæð svo
    // eldri biðlarar og 109-borðinn virka óbreyttir. Reiturinn er aðeins sendur þegar ritillinn á hæðir — biðlari
    // án 383 má ekki núlla hæðir sem önnur vél vistaði.
    var fjoldi = row.markers.length;
    if (Array.isArray(plan.haedir) && plan.haedir.length) {
      row.haedir = plan.haedir;
      fjoldi = plan.haedir.reduce(function (n, h) { return n + ((h.markers || []).length); }, 0);
    }
    try {
      // 20.09.2026: grunn-save (scanner.js) segir „aðeins í þessum vafra — sést ekki á hinum vélunum". Það var satt
      // áður en þessi patch kom; nú fer teikningin á þjóninn og tilkynningin laug. Niðurstaða skrifanna ræður textanum.
      var segja = function (t) { try { if (window.Toast && Toast.show) Toast.show(t); } catch (_) {} };
      skrifa(cid, row).then(function (r) {
        if (r && r.error) { console.warn('[375] upsert', r.error.message); segja('⚠ Teikningin vistaðist AÐEINS í þessum vafra — ' + (r.error.message || 'náði ekki í þjóninn')); return; }
        if (Array.isArray(row.haedir)) fjoldi = row.haedir.reduce(function (n, h) { return n + ((h.markers || []).length); }, 0);
        segja('Teikning vistuð ✓ — ' + fjoldi + ' staðsetningar' + (row.haedir && row.haedir.length > 1 ? ' á ' + row.haedir.length + ' hæðum' : '') +
          (r && r.sameinad ? ', sameinað við breytingar úr annarri vél' : ', sést á öllum vélum'));
      });
    } catch (e) { console.warn('[375] upsert', e && e.message); }
  }

  // Er myndin sem glugginn sýnir (frummynd 383, eða bgImage sé hún enn <img>) þegar bundin við þessa slóð?
  // 435 merkir `_gaedi = '<gæði>:' + slóð`, 436 `_sja = slóð`; grunn-load (scanner) setur aðeins src.
  function full(u) { try { return new URL(u, location.href).href; } catch (_) { return String(u || ''); } }
  function synirNu(url) {
    try {
      var TB = window.TeiknBord, F = window.FloorPlan, u = full(url);
      var listi = [TB && typeof TB.frum === 'function' ? TB.frum() : null, F && F.bgImage];
      for (var i = 0; i < listi.length; i++) {
        var m = listi[i];
        if (!m || m.tagName !== 'IMG' || !m.naturalWidth) continue;
        var g = String(m._gaedi || '');
        if ((m._sja && full(m._sja) === u) || (g && full(g.slice(g.indexOf(':') + 1)) === u) || full(m.src) === u) return true;
      }
    } catch (_) {}
    return false;
  }
  function skerpist(url) {   // 436 (og 435 „fullt") teikna PDF-ið að baki teikn-mynd í skarpari mynd á sömu <img>
    // 558: í síma er PDF-ið ekki teiknað ofan á (létta eintakið stendur) — annars hlóðst sama myndin aftur við röð þjónsins
    try { if (window.TeiknLett && TeiknLett.simi && TeiknLett.simi() && TeiknLett.slod && TeiknLett.slod(url)) return false; } catch (_) {}
    try { return !!(window.TeiknSja && TeiknSja.pdfSlodUrMynd && TeiknSja.pdfSlodUrMynd(url)); } catch (_) { return false; }
  }

  /* 24.12.2026 (Agnar: „20+ sekúndur að sækja“): 103 af 294 röðum báru image_url = null en slóðina á fyrstu hæð — innflutningar frá
   * 15.12. skrifuðu aðeins haedir. beitaAServer las tómu slóðina, sótti því aldrei neina mynd og „Sæki teikninguna…“ stóð endalaust.
   * Efsta slóðin er spegill af fyrstu hæð (383 save) — vanti hana gildir hæðin sjálf. */
  function adalslod(row) {
    if (!row) return null;
    var h = Array.isArray(row.haedir) && row.haedir[0];
    return (h && h.image_url) || row.image_url || null;   // 24.12.2026: hæðin ræður — 7 raðir báru aðra teikningu í efsta reitnum og hún birtist undir merkjunum
  }

  function virkNu() { return (window.TeiknBord && typeof TeiknBord.virk === 'function') ? TeiknBord.virk() : 0; }

  function erHreintPdf(url) { try { return !!(window.TeiknGaedi && TeiknGaedi.erHreintPdf && TeiknGaedi.erHreintPdf(url)); } catch (_) { return false; } }

  function beitaAServer(cid, row) {
    if (virkNu() !== 0) {
      try { FloorPlan._renderCanvas(); FloorPlan._renderPanel(); } catch (_) {}
      return;
    }
    var c = document.getElementById('fp-canvas'), url = adalslod(row);
    if (url && FloorPlan._srvImg !== url) {
      // 13.10.2026: glugginn opnast úr skyndiminninu með SÖMU slóð og röð þjónsins ber. Nýja myndin hér tók yfir sem
      // bgImage, svo 26 MP blaðið var afkóðað aftur (868 ms) og fyrsti skurður af því tók 861 ms á aðalþræðinum
      // (mælt á 1750, 1,7 s eftir opnun). Nú tekur hún aðeins yfir þegar hún ber eitthvað nýtt: aðra slóð, eða
      // skarpari vigurmynd 436 (blob:) — JPEG-afrit af því sem þegar sést er hunsað.
      // 28.12.2026: hreint PDF (Hafnarfjörður, Kópavogur) birtist aldrei í <img> grunn-load, svo biðin var 5 s til einskis.
      var hl = erHreintPdf(url) ? null : FloorPlan.__hledurSlod;
      if (!synirNu(url) && !row.__beidid && hl && hl.cid === cid && full(hl.url) === full(url) && Date.now() - hl.t < 8000) {
        // Röðin kom á undan myndinni úr skyndiminninu (mælt: röð 397 ms, mynd 529 ms) — hún er á leiðinni, bíða (mest 5 s).
        row.__beidid = true;
        var n = 0;
        (function bida() {
          if (FloorPlan.companyId !== cid) return;
          if (synirNu(url) || ++n >= 50) { beitaAServer(cid, row); return; }
          setTimeout(bida, 100);
        })();
        return;
      }
      FloorPlan._srvImg = url;
      var saman = synirNu(url);
      if (saman && !skerpist(url)) {   // ekkert nýtt væntanlegt — aðeins teikna merkin úr röðinni
        try { FloorPlan._renderCanvas(); FloorPlan._renderPanel(); } catch (_) {}
        return;
      }
      var img = new Image();
      img.onload = function () {
        if (FloorPlan.companyId !== cid) return;
        // Skipt um hæð á meðan: þetta er blað FYRSTU hæðar og skarpa útgáfan berst allt að 8 sek. eftir opnun. Hún lagðist
        // yfir 2. hæð (texti í stað grunnmyndar) og skurður af röngu blaði vistaðist (26.12.2026, Síðumúli 20).
        if (virkNu() !== 0) return;
        // 435 „fullt" rastar aðeins sé myndin bgImage við fyrstu hleðslu — sú leið helst óbreytt.
        if (saman && String(img._gaedi || '').indexOf('fullt:') !== 0 && full(img.currentSrc || img.src) === full(url)) {
          try { FloorPlan._renderPanel(); } catch (_) {}
          return;
        }
        FloorPlan.bgImage = img;
        if (c) c.style.display = 'block';
        var dm = document.getElementById('fp-drop-msg'); if (dm) dm.style.display = 'none';
        try { FloorPlan._renderCanvas(); FloorPlan._renderPanel(); } catch (_) {}
      };
      // Bregðist myndin segir 438 frá því í stað „Sæki teikninguna…“ endalaust, og næsta opnun reynir aftur.
      FloorPlan.__myndVilla = null;
      img.onerror = function (e) {
        if (FloorPlan.companyId !== cid) return;
        FloorPlan._srvImg = null;
        FloorPlan.__myndVilla = { url: url, texti: (e && e.message) || 'Náði ekki í teikninguna. Lokaðu glugganum og opnaðu aftur.' };
      };
      if (window.TeiknGaedi && TeiknGaedi.bindSrc) TeiknGaedi.bindSrc(img, url);
      else if (window.TeiknSja && TeiknSja.bindSrc) TeiknSja.bindSrc(img, url);
      else img.src = url;
    } else {
      try { FloorPlan._renderCanvas(); FloorPlan._renderPanel(); } catch (_) {}
    }
  }

  // Röð þjónsins inn í gluggann (opnun, ↻, fókus kemur til baka). Merki sem voru snert HÉR síðan síðast haldast; allt annað
  // fylgir þjóninum. Óvistuð breyting frá því áður (samband datt út) er felld inn og vistuð.
  function taka(cid, row) {
    var grunnur = _sed[cid] || null, plan = FloorPlan.plans[cid] || (FloorPlan.plans[cid] = { markers: [] });
    var ov = lesaOv(cid), r0 = ov && !_fj[cid] && Array.isArray(row.haedir) && row.haedir.length ? rodUrMinni(cid) : null, b;
    if (r0) {   // óvistað bíður: sama sameining og við vistun, svo nýjar og eyddar hæðir, heiti og skipt teikning haldist, ekki aðeins merki
      var hb = sameinaVidFerska(r0.haedir, row.haedir, grunnur);
      b = { row: Object.assign({}, row, { haedir: hb, markers: (hb[0] && hb[0].markers) || [], image_url: (hb[0] && hb[0].image_url) || row.image_url || null }), breytt: !somuHaedir(hb, row.haedir) };
    } else b = medRitli(cid, row, grunnur);
    sja(cid, row.updated_at, row.haedir);
    row = b.row;
    plan.markers = Array.isArray(row.markers) ? row.markers : [];
    var slodRod = adalslod(row);
    if (slodRod) plan.imageUrl = slodRod;
    // 04.10.2026: hæðirnar (skurður, Skýrari/fest, veggir) fylgja skyndiminninu — annars opnaðist glugginn með allt
    // blaðið og án Skýrari veggja þangað til röð þjónsins barst (15–40 s á prófílnum, Agnar: „open sooner").
    try {
      localStorage.setItem('fp_' + cid, JSON.stringify({
        markers: plan.markers, imageUrl: plan.imageUrl,
        haedir: Array.isArray(row.haedir) && row.haedir.length ? row.haedir : undefined
      }));
      if (ov && b.breytt) {   // það sem bíður er nú byggt á þessari röð
        _ov[cid] = { t: ov.t, grunnur: _sed[cid] };
        localStorage.setItem(OV + cid, JSON.stringify(_ov[cid]));
      }
    } catch (_) {}
    // 383: hæðirnar fylgja röðinni; merkin eru hér í frummyndarhnitum (ritillinn hliðrar þeim sjálfur við skurð).
    try { if (typeof FloorPlan.__eftirSokn === 'function') FloorPlan.__eftirSokn(cid, row); } catch (_) {}
    if (FloorPlan.companyId === cid) beitaAServer(cid, row);   // borðið opið → uppfæra sýn
    if (ov && !_fj[cid]) {
      if (!b.breytt) hreinsaOv(cid);                            // breytingin er þegar á þjóninum
      else skrifa(cid, { company_id: cid, markers: row.markers, image_url: slodRod, haedir: JSON.parse(JSON.stringify(row.haedir)), updated_at: '' }).then(function (r) {
        if (!r.error) try { if (window.Toast && Toast.show) Toast.show('✓ Óvistuð merki frá því áður eru komin á þjóninn'); } catch (_) {}
      });
    }
    return b.breytt;
  }

  function serverFetch(cid) {
    if (!cid || !window.DB || !DB.sb) return;
    try {
      DB.sb.from(TAFLA).select('markers,image_url,haedir,updated_at').eq('company_id', cid).limit(1)
        .then(function (r) {
          // 374 bíður eftir þessu áður en það ályktar að engin teikning sé til (annars opnaðist „Sækja teikningu"
          // yfir teikningunni ef röð þjónsins var lengur en 0,7 s á leiðinni — fyrsta opnun án skyndiminnis).
          FloorPlan.__soknLokid = cid;
          if (!r || r.error || !r.data || !r.data.length) return;
          taka(cid, r.data[0]);
        }, function () { FloorPlan.__soknLokid = cid; });
    } catch (_) {}
  }

  function skreyta() {
    if (!window.FloorPlan) return false;
    if (FloorPlan.__vistunSkreytt) return true;
    if (typeof FloorPlan.save !== 'function' || typeof FloorPlan.load !== 'function') return false;

    var _save = FloorPlan.save.bind(FloorPlan);   // = newfeatures-útgáfan
    FloorPlan.save = function () {
      var self = this, cid = this.companyId, plan = this.plans[cid] || {};
      var klara = function () { _save.call(self); serverUpsert(cid, self.plans[cid] || plan); };
      // blob: → dataURL FYRST svo bæði localStorage og þjónn fái myndina (og
      // newfeatures sjái ekki blob). Sama umbreyting og newfeatures notar.
      if (plan.imageUrl && plan.imageUrl.indexOf('blob:') === 0) {
        var img = new Image();
        img.onload = function () {
          try {
            var cv = document.createElement('canvas');
            var w = Math.min(img.naturalWidth, 1600), h = Math.round(img.naturalHeight * w / img.naturalWidth);
            cv.width = w; cv.height = h; cv.getContext('2d').drawImage(img, 0, 0, w, h);
            plan.imageUrl = cv.toDataURL('image/jpeg', 0.75);
          } catch (_) {}
          klara();
        };
        img.onerror = klara;
        img.src = plan.imageUrl;
      } else { klara(); }
    };

    var _load = FloorPlan.load.bind(FloorPlan);
    FloorPlan.load = function (cid) {
      delete _hafnad[cid];
      // 28.12.2026 (Agnar, Tjarnarvellir 3): FloorPlan.open tæmir bgImage en _srvImg stóð eftir frá fyrri opnun, svo sama
      // teikning var talin sótt og „Sæki teikninguna…“ stóð endalaust þegar glugginn var opnaður aftur (hrein PDF, 168 staðir).
      if (!FloorPlan.bgImage) FloorPlan._srvImg = null;
      _load(cid);          // localStorage strax (offline / skyndiminni)
      // Grunnurinn sem breytingar héðan í frá eru bornar við: staðan eins og hún opnast. Bíði óvistuð breyting (ov) er það
      // staðan sem hún var gerð ofan á, svo hún þekkist sem breyting þegar röð þjónsins kemur.
      if (!_fj[cid]) {
        var g0 = FloorPlan.plans && FloorPlan.plans[cid], ov0 = lesaOv(cid);
        if (ov0) { _ov[cid] = ov0; _sed[cid] = grunnurOv(cid); if (!_sed[cid]) delete _sed[cid]; }
        else if (g0 && Array.isArray(g0.haedir) && g0.haedir.length) _sed[cid] = Object.assign(sneid(g0.haedir, 0), { t: 0 });
        else delete _sed[cid];
      }
      // Slóðin sem grunn-load var að byrja að hlaða — beitaAServer bíður eftir þeirri mynd frekar en að sækja hana aftur.
      var pl = FloorPlan.plans && FloorPlan.plans[cid];
      FloorPlan.__hledurSlod = pl && pl.imageUrl ? { cid: cid, url: pl.imageUrl, t: Date.now() } : null;
      serverFetch(cid);    // þjónn ræður — berst milli véla
    };

    FloorPlan.__vistunSkreytt = true;
    return true;
  }

  if (!skreyta()) {
    var reyn = 0;
    var i = setInterval(function () { if (skreyta() || ++reyn > 40) clearInterval(i); }, 150);
  }
})();
