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
  function sja(cid, updated_at, haedir) {
    var hs = Array.isArray(haedir) ? haedir : [], merki = {};
    hs.forEach(function (h) { if (h && h.id) merki[h.id] = (h.markers || []).map(function (m) { return m && m.unitId != null ? String(m.unitId) : null; }).filter(Boolean); });
    _sed[cid] = { t: timi(updated_at), ids: hs.map(function (h) { return h && h.id; }).filter(Boolean), merki: merki };
  }
  // HREIN: hæðir þessa vafra (minar) ofan á ferskar hæðir þjónsins. sed = það sem þessi vafri sá síðast, eða null.
  function sameinaVidFerska(minar, ferskar, sed) {
    if (!Array.isArray(ferskar) || !ferskar.length) return minar;
    if (!Array.isArray(minar) || !minar.length) return ferskar;
    var lyk = function (m) { return m && m.unitId != null ? String(m.unitId) : null; };
    var eftirId = {}; ferskar.forEach(function (f) { if (f && f.id) eftirId[f.id] = f; });
    var notad = {}, minMerki = {};
    minar.forEach(function (l) { ((l && l.markers) || []).forEach(function (m) { var k = lyk(m); if (k) minMerki[k] = 1; }); });
    var ut = minar.map(function (l) {
      if (!l) return l;
      var f = l.id && eftirId[l.id];
      // Þessi vafri sá röðina aldrei (sed === null): auðkenni hæðar hér getur verið gervi — þá ræður sama mynd.
      if (!f && !sed && l.image_url) f = ferskar.filter(function (q) { return q && q.id && !notad[q.id] && !minar.some(function (o) { return o && o.id === q.id; }) && q.image_url === l.image_url; })[0];   // 10.11.2026: aldrei para tvær myndlausar hæðir (null === null)
      if (!f) return l;                                                   // ný hæð hér
      notad[f.id] = 1;
      var samaMynd = (l.image_url || null) === (f.image_url || null);
      var festHjaMer = !!l.image_url && !!f.image_url && l.source_image_url === f.image_url;
      var festAThjoni = !!l.image_url && f.source_image_url === l.image_url;
      if (!samaMynd && !festHjaMer && !festAThjoni) return l;
      var n = {}; Object.keys(f).forEach(function (k) { n[k] = f[k]; });  // stillingar þjónsins
      var sedHer = (sed && sed.merki && sed.merki[f.id]) || null, herna = {};
      (l.markers || []).forEach(function (m) { var k = lyk(m); if (k) herna[k] = 1; });
      n.markers = (l.markers || []).concat((f.markers || []).filter(function (m) {
        var k = lyk(m);
        if (!k || herna[k] || minMerki[k]) return false;                  // er hér þegar (þessi hæð eða önnur)
        return !(sedHer && sedHer.indexOf(k) >= 0);                       // var séð hér áður og vantar nú → eytt hér
      }));
      if (festHjaMer) {
        n.image_url = l.image_url;
        n.source_image_url = l.source_image_url;
        n.source_storage_image_url = l.source_storage_image_url;
        n.source_pdf_url = l.source_pdf_url;
        n.source_tiff_url = l.source_tiff_url;
      }
      n.nafn = l.nafn;
      if (l.frum) n.frum = l.frum;
      if (l.stimpilStaerd !== undefined) n.stimpilStaerd = l.stimpilStaerd;
      if (l.golfRymi !== undefined) n.golfRymi = l.golfRymi;                  // máluð gólf (383 „Gólf“) — annars kæmi gildi þjónsins í staðinn
      // Föst vinnumynd hæðarinnar (445): sú nýrri gildir, hvorum megin sem hún var smíðuð.
      if (l.vinnumynd && (!f.vinnumynd || String(l.vinnumynd.t || '') > String(f.vinnumynd.t || ''))) n.vinnumynd = l.vinnumynd;
      return n;
    });
    ferskar.forEach(function (f) {
      if (!f || !f.id || notad[f.id]) return;
      if (sed && sed.ids && sed.ids.indexOf(f.id) >= 0) return;           // var séð hér áður og vantar nú → eytt hér
      var n = {}; Object.keys(f).forEach(function (k) { n[k] = f[k]; });
      n.markers = (f.markers || []).filter(function (m) { var k = lyk(m); return !k || !minMerki[k]; });
      ut.push(n);                                                         // hæð sem önnur vél bætti við
    });
    return ut;
  }
  function uppfaeraRitil(cid, row, tilraun) {
    try {
      if (!window.FloorPlan || FloorPlan.companyId !== cid) return;
      if (window.TeiknMerking && TeiknMerking.iDragi && TeiknMerking.iDragi() && (tilraun || 0) < 6) { setTimeout(function () { uppfaeraRitil(cid, row, (tilraun || 0) + 1); }, 700); return; }
      var plan = FloorPlan.plans[cid] || (FloorPlan.plans[cid] = { markers: [] });
      plan.markers = Array.isArray(row.markers) ? row.markers : [];
      if (typeof FloorPlan.__eftirSokn === 'function') FloorPlan.__eftirSokn(cid, row);
      beitaAServer(cid, row);
    } catch (e) { console.warn('[375] uppfæra ritil', e && e.message); }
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
  // Skilar loforði um { error, sameinad }. row = { company_id, markers, image_url, updated_at, haedir? }.
  function skrifa(cid, row) {
    return new Promise(function (res) {
      if (!cid || !row || !window.DB || !DB.sb) { res({ error: new Error('engin tenging') }); return; }
      var blob = blobSlodir(row);
      if (blob.length) {
        res({ error: new Error('Teikningin er enn aðeins til í þessum vafra (' + blob.join(', ') + ') — hún myndi birtast auð hjá öllum öðrum. Sæktu teikninguna af sveitarfélaginu eða hlaðið henni upp áður en þú vistar.') });
        return;
      }
      var senda = function (sameinad) {
        DB.sb.from(TAFLA).upsert(row, { onConflict: 'company_id' }).then(function (r) {
          var villa = r && r.error;
          if (!villa) {
            if (Array.isArray(row.haedir)) sja(cid, row.updated_at, row.haedir); else if (_sed[cid]) _sed[cid].t = timi(row.updated_at);
            if (sameinad) uppfaeraRitil(cid, row);
            document.dispatchEvent(new CustomEvent('profill:verk-vistad', { detail: { companyId: cid } }));
          }
          res({ error: villa || null, sameinad: !!sameinad });
        }, function (e) { res({ error: e || new Error('náði ekki í þjóninn') }); });
      };
      if (!Array.isArray(row.haedir) || !row.haedir.length) { senda(false); return; }
      if (einkvaemAudkenni(row.haedir)) row.markers = (row.haedir[0] && row.haedir[0].markers) || row.markers;
      DB.sb.from(TAFLA).select('haedir,updated_at').eq('company_id', cid).limit(1).then(function (r) {
        var f = r && !r.error && r.data && r.data[0], s = _sed[cid] || null;
        if (f && Array.isArray(f.haedir) && f.haedir.length && (!s || timi(f.updated_at) !== s.t)) {
          einkvaemAudkenni(f.haedir);
          row.haedir = sameinaVidFerska(row.haedir, f.haedir, s);
          row.markers = (row.haedir[0] && row.haedir[0].markers) || [];
          row.image_url = (row.haedir[0] && typeof row.haedir[0].image_url === 'string' && row.haedir[0].image_url) || row.image_url || null;
          console.info('[375] röðin hafði breyst á þjóninum — sameinað í stað þess að yfirskrifa');
          senda(true);
        } else senda(false);
      }, function () { senda(false); });
    });
  }
  // 25.11.2026 (A-1): tími (ms) sem ÞESSI vafri sá röðina síðast — sókn eða eigin skrif. 383 notar þetta til að vita hvort
  // þjónninn hafi raunverulega eitthvað nýtt (t.d. frá TurboPaint) áður en sjálfvirk endurlesa yfirskrifar opinn ritil.
  function sidast(cid) { return _sed[cid] ? _sed[cid].t : 0; }
  window.TeiknVistun = { skrifa: skrifa, sja: sja, sameinaVidFerska: sameinaVidFerska, einkvaemAudkenni: einkvaemAudkenni, sidast: sidast };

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
    return row.image_url || (h && h.image_url) || null;
  }

  function beitaAServer(cid, row) {
    var virk = (window.TeiknBord && typeof TeiknBord.virk === 'function') ? TeiknBord.virk() : 0;
    if (virk !== 0) {
      try { FloorPlan._renderCanvas(); FloorPlan._renderPanel(); } catch (_) {}
      return;
    }
    var c = document.getElementById('fp-canvas'), url = adalslod(row);
    if (url && FloorPlan._srvImg !== url) {
      // 13.10.2026: glugginn opnast úr skyndiminninu með SÖMU slóð og röð þjónsins ber. Nýja myndin hér tók yfir sem
      // bgImage, svo 26 MP blaðið var afkóðað aftur (868 ms) og fyrsti skurður af því tók 861 ms á aðalþræðinum
      // (mælt á 1750, 1,7 s eftir opnun). Nú tekur hún aðeins yfir þegar hún ber eitthvað nýtt: aðra slóð, eða
      // skarpari vigurmynd 436 (blob:) — JPEG-afrit af því sem þegar sést er hunsað.
      var hl = FloorPlan.__hledurSlod;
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

  function serverFetch(cid) {
    if (!cid || !window.DB || !DB.sb) return;
    try {
      DB.sb.from(TAFLA).select('markers,image_url,haedir,updated_at').eq('company_id', cid).limit(1)
        .then(function (r) {
          // 374 bíður eftir þessu áður en það ályktar að engin teikning sé til (annars opnaðist „Sækja teikningu"
          // yfir teikningunni ef röð þjónsins var lengur en 0,7 s á leiðinni — fyrsta opnun án skyndiminnis).
          FloorPlan.__soknLokid = cid;
          if (!r || r.error || !r.data || !r.data.length) return;
          var row = r.data[0];
          sja(cid, row.updated_at, row.haedir);
          var plan = FloorPlan.plans[cid] || (FloorPlan.plans[cid] = { markers: [] });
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
          } catch (_) {}
          // 383: hæðirnar fylgja röðinni; merkin eru hér í frummyndarhnitum (ritillinn hliðrar þeim sjálfur við skurð).
          try { if (typeof FloorPlan.__eftirSokn === 'function') FloorPlan.__eftirSokn(cid, row); } catch (_) {}
          if (FloorPlan.companyId === cid) beitaAServer(cid, row);   // borðið opið → uppfæra sýn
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
      _load(cid);          // localStorage strax (offline / skyndiminni)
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
