/* 558 — TEIKNING: LÉTT MYND Í SÍMA (Agnar 10.12.2026)
 *
 * „yrði þetta ekki mun fljótara að opnast úr supabase, fynnst þetta hræðilega hægt" — Bríetartún 9-11, starfsmaður á
 * staðnum með síma einan.
 *
 * MÆLT 10.12.2026 í hermdum síma (390×844, 4G 9 Mbps, örgjörvi 4× hægari, lifandi síða): fyrsta hæð sást eftir 13,5 s,
 * hver hæð eftir það ~4 s, og eftir þysjun 20 s (438 sótti TIF-frumritið, 9933×7112, og afkóðaði á meðan). Hver hæð er
 * 6006 px JPEG úr skjalasafninu, 2,3–3,2 MB. Hýsingin skiptir litlu (Netlify-CDN svaraði „hit" strax) — bætin gera það.
 *
 * Hér: hver teikning (teikn-mynd ?url=….info) á LÉTT EINTAK í opnu fötunni turbopaint — WebP q70 í NÁKVÆMLEGA sömu
 * pixlastærð (~0,7 MB í stað ~2,4), svo öll hnit (merki, skurður, veggir, herbergiskassar) standa óbreytt. Mælt á
 * Bríetartúni 2. hæð: munurinn sést ekki í 2× aðdrætti (texti, mál, nafnreitur).
 *  · Sími/spjaldtölva: bindSrc (435) sækir eintakið fyrst; vanti það fer JPEG-ið beint (án vigur-endurteikningar ofan á,
 *    sem tók pdf.js + PDF + 26 MP JPEG-þjöppun í símanum).
 *  · Tölva (Agnar 10.12.2026: „vill top gæði í tölvunni … ég vill bara hraða og gæði"): FULL GÆÐI beint, eins og áður
 *    (435/436: JPEG skjalasafnsins, og vigur-PDF í „Full gæði"). Prófað og hafnað 10.12.2026: létta eintakið fyrst og full
 *    gæði á eftir á sama <img> — mælt á 100 Mbps: fyrsta hæð 2,8 s → 3,5 s, full gæði 1,4 s síðar. Í tölvu tekur
 *    niðurhalið ~0,2 s; tíminn fer í afkóðun og skurð 26 MP myndar, og létt-fyrst bætir einni slíkri umferð við.
 *    Hýsing mæld sama dag frá Íslandi: Supabase-geymslan svarar af Cloudflare í Keflavík (fyrsta bæti 0,07–0,16 s),
 *    teikn-mynd af Netlify í Frankfurt (0,22–0,55 s) — munurinn skiptir máli í síma, varla í tölvu.
 *  · Þegar hæð sést eru léttu eintök hinna hæðanna sótt í bakgrunni, næstu hæðir fyrst, eitt í einu — flett án biðar.
 *  · Tölva sem opnar teikningu án eintaks smíðar það í vinnuþræði (OffscreenCanvas → WebP) og hleður upp með
 *    x-upsert:false: eitt skipti per teikningu, kveikt af raunverulegri myndhleðslu, aldrei í lykkju.
 * Fyrirliggjandi teikningar (296 .info-slóðir í teikning_bord) voru forsmíðaðar 10.12.2026 með sömu slóðareglu.
 */
(function () {
  'use strict';
  if (window.TeiknLett) return;

  var GEYMSLA = 'turbopaint', PREFIX = 'teikningar-mynd/', ENDING = '-l70.webp';
  var til = {};      // slóð → true (til) | false (vantar)
  var smidad = {};   // slóð → 1: smíði reynd í þessari lotu

  function simi() {
    try { return matchMedia('(pointer: coarse)').matches || matchMedia('(max-width: 900px)').matches; } catch (_) { return false; }
  }
  // Sama regla og forsmíðin: teikningar-mynd/<host>/<skráarnafn án .info>-l70.webp
  function slod(url) {
    try {
      var u = new URL(String(url), location.href);
      if (!/teikn-mynd/.test(u.pathname)) return '';
      var raw = u.searchParams.get('url') || '';
      if (!raw) return '';
      var inn = new URL(raw);
      if (!/\.info$/i.test(inn.pathname)) return '';
      var nafn = decodeURIComponent(inn.pathname.split('/').pop() || '').replace(/\.info$/i, '').replace(/[^A-Za-z0-9._-]+/g, '_').slice(0, 120);
      var host = inn.hostname.replace(/[^a-z0-9]+/gi, '-');
      return nafn && window.SUPABASE_URL ? PREFIX + host + '/' + nafn + ENDING : '';
    } catch (_) { return ''; }
  }
  function lesUrl(p) { return window.SUPABASE_URL + '/storage/v1/object/public/' + GEYMSLA + '/' + p; }

  /* ── Sími: létta eintakið, annars JPEG-ið beint ───────────────────────────────────────────────────────────── */
  function lett(img, url, p, oB, self) {
    var bid = (img._lettBid = (img._lettBid || 0) + 1);
    // 24.12.2026: hlustari í stað img.onerror. Sá sem setti onerror á EFTIR bindSrc (forskoðun 374) þurrkaði varaleiðina út og
    // sýndi villu fyrir blað sem er til. onerror þess sem kallar bíður hér og er vakið aðeins ef JPEG-ið bregst líka.
    var origErr = img.onerror || img._lettOrig || null;
    img._lettOrig = origErr; img.onerror = null;
    img._sja = url; img._gaedi = 'lett:' + url;            // 375/383/463 þekkja slóð hæðarinnar á þessum merkjum
    img.crossOrigin = 'anonymous';                          // annars uppruna: strigi má ekki mengast (Vista, 3D, Hreinsa)
    var losa = function () { img.removeEventListener('load', komin); img.removeEventListener('error', brast); };
    var skila = function () { if (!img.onerror) img.onerror = origErr; img._lettOrig = null; };
    var brast = function (e) {
      losa();
      if (img._lettBid !== bid) return;                     // nýrri hleðsla á sama <img> á þennan atburð
      e.stopImmediatePropagation();
      til[p] = false; img._lettBid++; skila();
      img.src = url;                                        // JPEG-ið beint (gamla myndin, sama stærð)
    };
    var komin = function () {
      losa();
      if (img._lettBid !== bid) return;
      til[p] = true; skila();
      forsaekjaSeinna();
    };
    img.addEventListener('load', komin);
    img.addEventListener('error', brast);
    img.src = lesUrl(p);
  }

  /* ── Sími: hinar hæðirnar sóttar í bakgrunni, næstu fyrst ─────────────────────────────────────────────────── */
  var forT = 0, forAfram = false, forBuid = {};
  function gluggiOpinn() { var m = document.getElementById('modal-floorplan'); return !!(m && m.classList.contains('open')); }
  function forsaekjaSeinna() { clearTimeout(forT); forT = setTimeout(forsaekja, 1500); }
  function forsaekja() {
    if (forAfram || !gluggiOpinn()) return;
    try { if (navigator.connection && navigator.connection.saveData) return; } catch (_) {}
    var TB = window.TeiknBord, hs = TB && TB.haedir && TB.haedir();
    if (!hs || hs.length < 2) return;
    var virk = TB.virk ? TB.virk() : 0, rod = [];
    hs.map(function (h, i) { return { p: slod(h && h.image_url), d: Math.abs(i - virk) }; })
      .filter(function (x) { return x.p && til[x.p] !== false && !forBuid[x.p]; })
      .sort(function (a, b) { return a.d - b.d; })
      .forEach(function (x) { if (rod.indexOf(x.p) < 0) rod.push(x.p); });
    if (!rod.length) return;
    forAfram = true;
    (function naesta(i) {
      if (i >= rod.length || !gluggiOpinn()) { forAfram = false; return; }
      var p = rod[i]; forBuid[p] = 1;
      fetch(lesUrl(p), { mode: 'cors', credentials: 'omit', priority: 'low' })
        .then(function (r) { if (!r.ok) { til[p] = false; return null; } til[p] = true; return r.arrayBuffer(); })
        .catch(function () { forBuid[p] = 0; })
        .then(function () { setTimeout(function () { naesta(i + 1); }, 60); });
    })(0);
  }

  /* ── Tölva: smíða eintak sem vantar (vinnuþráður) ─────────────────────────────────────────────────────────── */
  var VERK = 'onmessage=async function(e){try{var bm=e.data.bm;var oc=new OffscreenCanvas(bm.width,bm.height);' +
    'oc.getContext("2d").drawImage(bm,0,0);bm.close();var b=await oc.convertToBlob({type:"image/webp",quality:0.7});' +
    'postMessage({b:b})}catch(x){postMessage({villa:String(x)})}}';
  function smidaSeinna(img, url) {
    var p = slod(url);
    if (!p || smidad[p] || til[p] === true) return;
    var f = function () {
      img.removeEventListener('load', f);
      var s = img.currentSrc || img.src || '';
      if (!/teikn-mynd/.test(s) || !img.naturalWidth || smidad[p]) return;
      smidad[p] = 1;
      var w = img.naturalWidth, h = img.naturalHeight;
      setTimeout(function () { smida(img, p, w, h); }, 4000);
    };
    img.addEventListener('load', f);
  }
  function smida(img, p, w, h) {
    if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap !== 'function' || typeof Worker === 'undefined' || !window.SUPABASE_KEY) return;
    fetch(lesUrl(p), { method: 'HEAD' }).then(function (r) {
      if (r.ok) { til[p] = true; return; }
      return createImageBitmap(img).then(function (bm) {
        if (bm.width !== w || bm.height !== h) { bm.close(); return null; }   // eintakið VERÐUR að hafa sömu pixlastærð
        return new Promise(function (res) {
          var v = new Worker(URL.createObjectURL(new Blob([VERK], { type: 'text/javascript' })));
          var lok = function (b) { try { v.terminate(); } catch (_) {} res(b); };
          v.onmessage = function (e) { lok(e.data && e.data.b); };
          v.onerror = function () { lok(null); };
          v.postMessage({ bm: bm }, [bm]);
        });
      }).then(function (b) {
        if (!b || b.type !== 'image/webp' || b.size < 20000) return;   // Safari skilar PNG — þá ekkert
        return fetch(window.SUPABASE_URL + '/storage/v1/object/' + GEYMSLA + '/' + p, {
          method: 'POST', body: b,
          headers: { apikey: window.SUPABASE_KEY, Authorization: 'Bearer ' + window.SUPABASE_KEY, 'Content-Type': 'image/webp', 'x-upsert': 'false', 'cache-control': 'max-age=31536000' }
        }).then(function (r2) { if (r2.ok) { til[p] = true; console.info('[558] létt eintak vistað: ' + p + ' (' + Math.round(b.size / 1024) + ' kB)'); } });
      });
    }).catch(function () {});
  }

  /* ── Vafningur um TeiknGaedi.bindSrc (435) — eina leiðin sem allar hleðslur teikninga fara ────────────────── */
  function vefja() {
    var G = window.TeiknGaedi;
    if (!G || typeof G.bindSrc !== 'function') return false;
    if (G.bindSrc.__lett) return true;
    var oB = G.bindSrc;
    var w = function (img, url) {
      if (!img || !url) return oB.apply(this, arguments);
      var p = slod(url);
      if (simi()) {
        if (p && til[p] !== false) return lett(img, url, p, oB, this);
        // sími án eintaks: JPEG-ið beint — ekki vigur-PDF endurteiknað ofan á (pdf.js + 26 MP þjöppun í símanum)
        if (p) {
          img._lettBid = (img._lettBid || 0) + 1;            // eldri létt hleðsla á sama <img> á ekki þessa mynd
          if (!img.onerror && img._lettOrig) img.onerror = img._lettOrig;
          img._lettOrig = null; img._sja = url; img._gaedi = 'lett:' + url; img.src = url; return;
        }
        return oB.apply(this, arguments);
      }
      var r = oB.apply(this, arguments);
      try { if (p) smidaSeinna(img, url); } catch (_) {}
      return r;
    };
    w.__lett = true;
    G.bindSrc = w;
    return true;
  }
  var reyn = 0;
  (function reyna() { if (!vefja() && ++reyn < 40) setTimeout(reyna, 250); })();

  window.TeiknLett = { slod: slod, til: til, simi: simi, forsaekja: forsaekja, lesUrl: lesUrl };
})();
