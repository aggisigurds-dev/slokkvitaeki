/* 456 — TEIKNINGAR Á PRÓFÍLNUM: forskoðun hverrar hæðar (Agnar 11.10.2026)
 *
 * „collapsaða teikningasýnin á company profile virkar alls ekki, punktar haldast ekki.. og þegar maður scrollar á
 * síðunni þá festist maður alltaf í scrollinu á mappinu … spurning frekar bara að sýna preview af teikningu af hverri
 * hæð, og 3d af hæðinni þegar hún er saveuð".
 *
 * Gamli rammi borðans (#coFpVp í #co-fp-section — newfeatures.js `_coFpInject`, skreyttur af 109 / floorplanfix)
 * var gagnvirkt kort: skrunhjólið var gripið (preventDefault) svo síðan festist, og merkin röðuðust ekki rétt. Hér
 * víkur hann (og aðdráttartakkarnir) fyrir spjöldum, einu á hverja hæð úr teikning_bord:
 *   · TEIKNING: frummynd hæðarinnar skorin eins og í Teikningu (skurdur í frumdílum), tækin sem punktar
 *     (haedir[].markers, frumdílar — hlutfallsmerki ≤ 1 eldri útgáfu líka);
 *   · 3D: föst vinnumynd hæðarinnar (445, „Festa" í 3D) þegar hún er til — sjálfgefin sýn þá.
 * Smellur á mynd opnar Teikningu félagsins á þeirri hæð. Ekkert gagnvirkt á prófílnum, ekkert grípur skrunið.
 *
 * Uppröðun (Agnar 11.10.2026, síðar): „5 kort sem fyllast upp í fullscreen breidd, síðan ef meira þá bara takki til
 * að sjá meira" — fimm jafnbreiðir dálkar (3 / 2 í mjórri gámi), umframhæðir faldar á bak við heilbreiðan takka.
 *
 * Borðinn sjálfur (haus, „Fella" 362, Brunastál-sýnileiki 405) er óbreyttur — spjöldin búa INNI í honum og falla
 * með honum saman. Myndirnar sóttar aðeins þegar spjaldið sést (IntersectionObserver). Aðeins lestur.
 */
(function () {
  'use strict';
  if (window.__teiknForskodun456) return;
  window.__teiknForskodun456 = true;

  var ID = 'co-fp-hdir';
  var st = document.createElement('style');
  st.id = 'teikn-forskodun-456';
  st.textContent = [
    '#co-fp-section.cfh-virkt #coFpVp{display:none!important}',
    '#co-fp-section.cfh-virkt #coFpZo,#co-fp-section.cfh-virkt #coFpZi,#co-fp-section.cfh-virkt #coFpLbl,#co-fp-section.cfh-virkt #coFpRst{display:none!important}',
    'html[data-teikning="fellt"] #co-fp-section #' + ID + '{display:none!important}',
    '#' + ID + '{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px;padding:12px;background:#f6f5f2}',
    '#' + ID + ' .cfh-k{background:#fff;border:1px solid #e3e1dc;border-radius:10px;overflow:hidden;display:flex;flex-direction:column;min-width:0}',
    '#' + ID + ' .cfh-h{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:7px 10px;border-bottom:1px solid #efede8;font:600 12px system-ui,sans-serif;color:#2b2a27}',
    '#' + ID + ' .cfh-h small{font-weight:500;color:#7a766d;margin-left:6px}',
    '#' + ID + ' .cfh-m{position:relative;aspect-ratio:4/3;background:#f1f0ec;cursor:pointer;overflow:hidden}',
    '#' + ID + ' .cfh-m img,#' + ID + ' .cfh-m canvas{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;display:block}',
    '#' + ID + ' .cfh-m .cfh-t{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:500 11.5px system-ui,sans-serif;color:#8a857b;text-align:center;padding:0 12px}',
    '#' + ID + ' .cfh-f{display:inline-flex;gap:3px;flex:none}',
    '#' + ID + ' .cfh-f button{height:22px;padding:0 8px;border:1px solid #d6d3cc;border-radius:5px;background:#fff;font:600 11px system-ui,sans-serif;color:#4a4740;cursor:pointer}',
    '#' + ID + ' .cfh-f button[aria-pressed="true"]{background:#2b2a27;border-color:#2b2a27;color:#fff}',
    // Fimm jafnbreiðir dálkar sem fylla breiddina — auto-fill bjó til tóma dálka og spjöldin urðu mjó
    '#co-fp-section{container-type:inline-size}',
    // Fyrirtækjaprófíll: teikningin fær heila eigin röð, þrjár stækkanlegar myndir hlið við hlið.
    '#co-fp-section.cfh-virkt{width:100%!important;max-width:100%!important;min-width:0;grid-column:1/-1;flex:0 0 100%;clear:both;box-sizing:border-box}',
    '#' + ID + '{grid-template-columns:repeat(3,minmax(0,1fr))!important;box-sizing:border-box}',
    '@container (max-width:560px){#' + ID + '{gap:4px;padding:5px}#' + ID + ' .cfh-h{padding:5px 4px;font-size:10px;flex-wrap:wrap}#' + ID + ' .cfh-h small{display:none}#' + ID + ' .cfh-f button{height:20px;padding:0 4px;font-size:9px}}',
    '#' + ID + ' .cfh-samsett{position:absolute;inset:0;display:flex;flex-direction:column;overflow:hidden}',
    '#' + ID + ' .cfh-samsett img{position:static!important;width:100%!important;height:50%!important;object-fit:contain!important;min-height:0}',
    '#' + ID + ' .cfh-samsett-note{position:absolute;bottom:3px;left:3px;right:3px;font:600 9px system-ui,sans-serif;text-align:center;background:rgba(255,255,255,.85);color:#48443d;border-radius:3px;padding:2px}',
    '#cfh-stort .cfh-samsett{position:absolute;inset:0;display:flex;flex-direction:column;overflow:hidden}',
    '#cfh-stort .cfh-samsett img{position:static!important;width:100%!important;height:50%!important;object-fit:contain!important;min-height:0}',
    '#cfh-stort .cfh-samsett-note{position:absolute;bottom:4px;left:10px;right:10px;text-align:center;background:rgba(255,255,255,.9);color:#48443d;font:600 12px system-ui,sans-serif;padding:4px}',
    '#' + ID + ':not(.cfh-allar) .cfh-k.cfh-umfram{display:none}',
    '#' + ID + ' .cfh-fleiri{grid-column:1/-1;justify-self:center;display:inline-flex;align-items:center;gap:8px;height:36px;padding:0 18px;border:1px solid #d6d3cc;border-radius:8px;background:#fff;font:600 12.5px system-ui,sans-serif;color:#2b2a27;cursor:pointer;box-shadow:0 1px 2px rgba(0,0,0,.06)}',
    '#' + ID + ' .cfh-fleiri:hover{border-color:#2b2a27}',
    '#' + ID + ' .cfh-fleiri i{font-style:normal;display:inline-block;transition:transform .2s}',
    '#' + ID + '.cfh-allar .cfh-fleiri i{transform:rotate(180deg)}',
    '#cfh-stort{position:fixed;inset:0;z-index:9000;background:rgba(20,18,15,.72);display:flex;align-items:center;justify-content:center;padding:16px}',
    '#cfh-stort .cfh-s-k{background:#fff;border-radius:12px;width:min(1500px,100%);height:min(94vh,1100px);display:flex;flex-direction:column;overflow:hidden;box-shadow:0 18px 50px rgba(0,0,0,.35)}',
    '#cfh-stort .cfh-s-h{display:flex;align-items:center;gap:10px;padding:10px 12px;border-bottom:1px solid #e3e1dc;font:600 13px system-ui,sans-serif;color:#2b2a27;flex-wrap:wrap}',
    '#cfh-stort .cfh-s-h small{font-weight:500;color:#7a766d}',
    '#cfh-stort .cfh-s-m{position:relative;flex:1;background:#f1f0ec;min-height:0}',
    '#cfh-stort .cfh-s-m img,#cfh-stort .cfh-s-m canvas{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;display:block}',
    '#cfh-stort .cfh-s-m .cfh-t{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:500 12.5px system-ui,sans-serif;color:#8a857b}',
    '#cfh-stort .cfh-f{display:inline-flex;gap:3px}',
    '#cfh-stort .cfh-f button{height:26px;padding:0 10px;border:1px solid #d6d3cc;border-radius:6px;background:#fff;font:600 12px system-ui,sans-serif;color:#4a4740;cursor:pointer}',
    '#cfh-stort .cfh-f button[aria-pressed="true"]{background:#2b2a27;border-color:#2b2a27;color:#fff}',
    '#cfh-stort .cfh-s-opna{height:32px;padding:0 14px;border-radius:8px;border:1px solid #2b2a27;background:#2b2a27;color:#fff;font:700 12.5px system-ui,sans-serif;cursor:pointer}',
    '#cfh-stort .cfh-s-x{height:32px;width:34px;border-radius:8px;border:1px solid #d6d3cc;background:#fff;color:#2b2a27;font:600 14px system-ui,sans-serif;cursor:pointer}',
    // Búnaðarlistinn (Agnar 19.10.2026, Álfhella 9): auðkenni + staður merkjanna við hlið myndarinnar
    '#' + ID + ' .cfh-l,#cfh-stort .cfh-l{list-style:none;margin:0;display:flex;flex-direction:column;color:#2b2a27}',
    '#' + ID + ' .cfh-l{padding:7px 9px 9px;gap:3px;border-top:1px solid #efede8;font:500 11px/1.35 system-ui,sans-serif}',
    '#cfh-stort .cfh-l{padding:10px 12px 14px;gap:6px;font:500 12.5px/1.4 system-ui,sans-serif}',
    '#' + ID + ' .cfh-l li,#cfh-stort .cfh-l li{display:flex;gap:7px;align-items:baseline;min-width:0}',
    '#' + ID + ' .cfh-l strong,#cfh-stort .cfh-l strong{flex:none;min-width:34px;padding:0 4px;border-radius:4px;background:#c93c1d;color:#fff;font:700 10px/17px system-ui,sans-serif;text-align:center}',
    '#' + ID + ' .cfh-l strong.cfh-bs,#cfh-stort .cfh-l strong.cfh-bs{background:#1f5fbf}',
    '#' + ID + ' .cfh-l small,#cfh-stort .cfh-l small{min-width:0;font:inherit;color:inherit}',
    '#' + ID + ' .cfh-l em,#cfh-stort .cfh-l em{font-style:normal;color:#7a766d}',
    '#cfh-stort .cfh-s-b{flex:1;display:flex;min-height:0}',
    '#cfh-stort .cfh-s-l{width:320px;flex:none;overflow:auto;border-left:1px solid #e3e1dc;background:#fff}',
    '#cfh-stort .cfh-s-l h4{margin:0;padding:12px 12px 2px;font:700 11px system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#7a766d}',
    '@media (max-width:760px){#cfh-stort .cfh-s-b{flex-direction:column}#cfh-stort .cfh-s-l{width:auto;max-height:40%;border-left:0;border-top:1px solid #e3e1dc}}'
  ].join('\n');
  document.head.appendChild(st);

  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  // Myndir sóttar einu sinni á lotu (sama frummynd á oft margar hæðir, t.d. 2.–4. hæð á sama blaði). Hreint PDF
  // (Hafnarfjörður: teikn-mynd skilar PDF-inu sjálfu, sem <img> sýnir ekki) er teiknað með pdf.js eins og í Teikningu
  // (435 TeiknGaedi.rasterPdf) — minni stærð dugar í forskoðun; kvarðinn reiknast af breiddinni (frum.b).
  var myndir = new Map();
  function pdfSlod(url) { try { return window.TeiknGaedi && TeiknGaedi.pdfSlodUrMynd ? TeiknGaedi.pdfSlodUrMynd(url) : ''; } catch (_) { return ''; } }
  function hreintPdf(url) {
    try { var u = new URL(url, location.href), inn = u.searchParams.get('url') || ''; return /teikn-mynd/.test(u.pathname) && !!inn && /\.pdf$/i.test(new URL(inn).pathname); } catch (_) { return false; }
  }
  // 02.11.2026: forskoðunarspjöldin teiknuðu ÖLL PDF-blöð hússins í einu (12 blöð × 2200 px á Nýbýlavegi 4–8) og töfðu hæðina
  // sem Teikning-glugginn opnaði um 15–18 s ("Sæki teikninguna…"). Nú eitt blað í einu og hlé meðan glugginn er opinn.
  function medanLokad() {
    return new Promise(function (ok) {
      (function bida() { var m = document.getElementById('modal-floorplan'); if (m && m.classList.contains('open')) setTimeout(bida, 400); else ok(); })();
    });
  }
  var pdfRod = Promise.resolve();
  function pdfBid(fn) {
    var r = pdfRod.then(function () {
      return medanLokad();
    }).then(fn);
    pdfRod = r.catch(function () {});
    return r;
  }
  // 10.12.2026 (558, Agnar: „hræðilega hægt"): forskoðunarspjöld Búnaðargreiningar (474 .bgr-k) sóttu 7 frummyndir Bríetartúns
  // í einu (17 MB, 2,5 MB hver) til að sýna þær 1100 px — í símanum á sama tíma og Teikning-glugginn beið eftir sinni hæð.
  // Nú, Í SÍMA: LÉTTA eintakið (558, WebP í sömu pixlastærð, ~0,6 MB) fyrst og frummyndin til vara, eitt í einu og hlé
  // meðan Teikning-glugginn er opinn (sama biðröð og PDF-blöðin hér að ofan). Tölva: frummyndin, full gæði í forskoðun
  // og útprentun (Agnar 10.12.2026: „vill top gæði í tölvunni").
  function lettSlod(url) {
    try { var L = window.TeiknLett, p = L && L.slod && L.simi && L.simi() ? L.slod(url) : ''; return p && L.til[p] !== false ? L.lesUrl(p) : ''; } catch (_) { return ''; }
  }
  function simi() { try { return !!(window.TeiknLett && TeiknLett.simi && TeiknLett.simi()); } catch (_) { return false; } }
  // 28.12.2026 (Tjarnarvellir 3): &sida=N á slóðinni var hunsað hér, svo 1. hæð (síða 2 í setti) sýndi og prentaði afstöðumynd og
  // byggingarlýsingu (síðu 1). Sama lagfæring og í 374/435 (mál #1466).
  function sidaNr(url) { try { return parseInt(new URL(url, location.href).searchParams.get('sida'), 10) || 1; } catch (_) { return 1; } }
  // Prentun ein hæð á blaði: vigurblað teiknað stærra en forskoðunin (2200 px). Aðeins síðasta blaðið er geymt (um 100 MB strigi),
  // svo hæðir á sama blaði deili því; losaStora() sleppir því þegar prentun er tilbúin.
  var stor = null;
  function losaStora() { stor = null; }
  function hladaStora(url, hlid) {
    var lyk = url + '|' + hlid;
    if (!stor || stor.lyk !== lyk) {
      var p = pdfBid(function () { return TeiknGaedi.rasterPdf(pdfSlod(url), hlid, null, null, sidaNr(url)); });
      stor = { lyk: lyk, p: p };
      p.catch(function () { if (stor && stor.p === p) stor = null; });
    }
    return stor.p;
  }
  // 28.12.2026 (Agnar: „vistaðu þetta á Supabase, hættu að láta mig alltaf sækja upp á nýtt“): spjöldin teiknuðu PDF-ið upp á nýtt við hverja
  // opnun prófílsins þótt tilbúna myndin (435, 6000 px) væri geymd. Vigurblað með þúsundum lína hélt skjákortinu uppteknu í 8 s og
  // hæðahnapparnir svöruðu ekki á meðan. Geymda myndin er afkóðuð og minnkuð utan aðalþráðarins; PDF-ið er aðeins til vara.
  function geymtBlad(url) {
    if (!TeiknGaedi.geymd || !window.createImageBitmap) return Promise.resolve(null);
    return TeiknGaedi.geymd(url).then(function (s) {
      if (!s) return null;
      return fetch(s).then(function (r) { return r.ok ? r.blob() : null; }).then(function (b) { return b && createImageBitmap(b, { resizeWidth: 2200, resizeQuality: 'high' }); });
    });
  }
  function hladaMynd(url, hlid) {
    if (hlid > 2200 && hreintPdf(url) && window.TeiknGaedi && TeiknGaedi.rasterPdf && pdfSlod(url)) return hladaStora(url, hlid);
    if (!myndir.has(url)) {
      var p;
      if (hreintPdf(url) && window.TeiknGaedi && TeiknGaedi.rasterPdf && pdfSlod(url)) p = pdfBid(function () {
        return geymtBlad(url).catch(function () { return null; }).then(function (m) { return m || TeiknGaedi.rasterPdf(pdfSlod(url), 2200, null, null, sidaNr(url)); });
      });
      else {
        var hlada = function () {
          return new Promise(function (res, rej) {
            var i = new Image(), lu = lettSlod(url);
            var reyna = function (s, vara) {
              // opinberar myndir í Supabase-geymslu (blöð Búnaðargreiningar, 474; létt eintök 558) leyfa CORS — án þessa
              // verður striginn „tainted" og prentun (toDataURL) bregst
              if (/\.supabase\.co\/storage\//.test(s)) i.crossOrigin = 'anonymous';
              i.onload = function () { res(i); };
              i.onerror = vara ? function () { reyna(vara, ''); } : function () { rej(new Error('mynd fannst ekki')); };
              i.src = s;
            };
            reyna(lu || url, lu ? url : '');
          });
        };
        p = simi() ? pdfBid(hlada) : hlada();
      }
      myndir.set(url, p.catch(function (e) { myndir.delete(url); throw e; }));
    }
    return myndir.get(url);
  }

  // SKÝRARI FORSKOÐUN (Agnar 04.11.2026, Nesdekk 2. hæð: „sæktu skýrari mynd á 2. hæð"): drawImage minnkar skönnun úr ~4400 í ~1100
  // díla í EINU skrefi og hárfínar línur (1–2 díla á frummynd) detta út — blaðið varð fölt og loðið. Hér er hver reitur
  // minnkaður í dekksta díl og meðaltal (línur halda sér), og birtustigið teygt svo pappírinn verði hvítur og línurnar svartar.
  // Skilar false ef ekki þarf að minnka (mynd ≤ 1,3 × markstærð) eða striginn leyfir ekki lestur — þá teiknar kallinn eins og áður.
  // 28.12.2026 (afköst): sama hæð er teiknuð 2–3 sinnum við hverja opnun með sama skurði (0,1–0,3 s hvert sinn) — fjórar síðustu geymdar per mynd.
  var minnkad = new WeakMap();
  function skarpMinnka(x, img, sx, sy, sw, sh, tw, th) {
    if (!(sw > tw * 1.3 || sh > th * 1.3) || sw * sh > 40e6) return false;
    try {
      var lyk = [sx, sy, sw, sh, tw, th].join('|'), geymt = minnkad.get(img);
      if (!geymt) minnkad.set(img, geymt = []);
      for (var g0 = 0; g0 < geymt.length; g0++) if (geymt[g0].l === lyk) { x.putImageData(geymt[g0].d, 0, 0); return true; }
      var iw = Math.round(sw), ih = Math.round(sh);
      var t = document.createElement('canvas'); t.width = iw; t.height = ih;
      var tx = t.getContext('2d', { willReadFrequently: true });
      tx.fillStyle = '#fff'; tx.fillRect(0, 0, iw, ih);
      tx.drawImage(img, sx, sy, sw, sh, 0, 0, iw, ih);
      var d = tx.getImageData(0, 0, iw, ih).data;
      var mn = new Uint8Array(tw * th).fill(255), sm = new Float32Array(tw * th), n = new Uint16Array(tw * th);
      var dalk = new Int32Array(iw); for (var q = 0; q < iw; q++) dalk[q] = Math.min(tw - 1, Math.floor(q * tw / iw));
      for (var y = 0; y < ih; y++) {
        var oy = Math.min(th - 1, Math.floor(y * th / ih)), ro = y * iw * 4;
        for (var xx = 0; xx < iw; xx++) {
          var ox = dalk[xx], i = ro + xx * 4, g = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8, o = oy * tw + ox;
          if (g < mn[o]) mn[o] = g;
          sm[o] += g; n[o]++;
        }
      }
      var out = x.createImageData(tw, th), od = out.data;
      for (var p = 0; p < tw * th; p++) {
        var v = n[p] ? 0.45 * (sm[p] / n[p]) + 0.55 * mn[p] : 255;
        v = Math.max(0, Math.min(255, (v - 90) * 255 / 150));
        od[p * 4] = od[p * 4 + 1] = od[p * 4 + 2] = v; od[p * 4 + 3] = 255;
      }
      x.putImageData(out, 0, 0);
      geymt.push({ l: lyk, d: out }); if (geymt.length > 4) geymt.shift();
      return true;
    } catch (_) { return false; }
  }

  // Teikning hæðarinnar á striga: skurður (frumdílar → dílar myndarinnar) og tækin sem punktar
  function teiknaTeikningu(h, c, hamark, merkiK, hlid) {   // merkiK: stækkun merkjanna í útprentun (474, 3 hæðir á blaði); hlid: langhlið vigurblaðs í prentun
    return hladaMynd(h.image_url, hlid).then(function (img) {
      // 28.12.2026 (Tjarnarvellir 3): blað sem var í vinnslu þegar glugginn opnaðist var skýrt á bak við hann og frysti hæðaskiptin (getImageData
      // mælt 1,9–8,5 s). Spjöldin sjást ekki á meðan og bíða; prentun (hlid) bíður aldrei.
      return hlid ? img : medanLokad().then(function () { return img; });
    }).then(function (img) {
      var nb = img.naturalWidth || img.width, nh = img.naturalHeight || img.height;
      // 28.12.2026 (Drekavellir 18): hæð án frum á PDF-blaði fékk kvarðann 1 þótt blaðið sé teiknað 2200 px hér en hnitin séu á 6000 px langhlið
      // (sama regla og í 474 veggTexti/ordSidu) — merkin lentu utan hússins. Myndir (JPEG) koma í fullri stærð og halda kvarðanum 1.
      var f = h.frum && h.frum.b > 0 ? nb / h.frum.b : hreintPdf(h.image_url) ? Math.max(nb, nh) / 6000 : 1;
      var sk = h.skurdur && h.skurdur.w > 8 && h.skurdur.h > 8 ? h.skurdur : { x: 0, y: 0, w: nb / f, h: nh / f };
      var sx = Math.max(0, Math.min(nb - 2, sk.x * f)), sy = Math.max(0, Math.min(nh - 2, sk.y * f));
      var sw = Math.max(1, Math.min(nb - sx, sk.w * f)), sh = Math.max(1, Math.min(nh - sy, sk.h * f));
      var k = Math.min(1, (hamark || 1100) / Math.max(sw, sh));
      c.width = Math.max(1, Math.round(sw * k)); c.height = Math.max(1, Math.round(sh * k));
      var x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      if (!skarpMinnka(x, img, sx, sy, sw, sh, c.width, c.height)) x.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
      var r = Math.max(3.5, c.width / 140) * (merkiK || 1);
      (h.markers || []).forEach(function (m) {
        var mx = +m.x, my = +m.y;
        if (!isFinite(mx) || !isFinite(my)) return;
        if (mx <= 1 && my <= 1) { mx = mx * nb / f; my = my * nh / f; }   // eldri hlutfallsmerki
        var px = (mx - sk.x) * f * k, py = (my - sk.y) * f * k;
        if (px < -r || py < -r || px > c.width + r || py > c.height + r) return;
        var litur = m.litur || (erSlanga(m) ? '#1f5fbf' : '#c93c1d');
        // SAMA ÚTLIT OG Í TEIKNINGU (Agnar 25.10.2026: „afhverju geturðu ekki bara notað sama útlitið allstaðar“): raunsæ tákn úr 434 og síunni (478) virt; einfaldur punktur til vara
        try { if (window.TeiknSia && TeiknSia.falid && TeiknSia.falid(m, [])) return; } catch (_) {}
        var teiknad = false;
        try { var T = window.TeiknTakn, tk = window.ProfTeiknSaman && ProfTeiknSaman.taeki && ProfTeiknSaman.taeki(); if (T && T.teiknaMerki) { T.teiknaMerki(x, m, px, py, r * 3.6, tk ? Object.keys(tk).map(function (i) { return { id: +i, type: tk[i] }; }) : []); teiknad = true; if (T.erNytt && T.erNytt(m) && T.nyttMidi && c.width > 700) T.nyttMidi(x, m, px, py, r * 5.2); } } catch (_) {}
        if (!teiknad) { x.beginPath(); x.arc(px, py, r, 0, 2 * Math.PI);
        x.fillStyle = litur; x.fill(); x.lineWidth = Math.max(1, r * 0.35); x.strokeStyle = '#fff'; x.stroke(); }
        // blár hringur um tækið (474, „Hringir um tæki") — hvít rönd undir svo hann sjáist líka yfir þéttum strikum
        if (m.hringur) {
          x.beginPath(); x.arc(px, py, r * 2.7, 0, 2 * Math.PI);
          x.lineWidth = Math.max(3, r * 1.1); x.strokeStyle = 'rgba(255,255,255,.9)'; x.stroke();
          x.lineWidth = Math.max(1.8, r * 0.6); x.strokeStyle = '#1257d6'; x.stroke();
        }
        // auðkennið (S1, BS1 …) við punktinn — sama og í listanum við hliðina
        if (m.audkenni) {
          x.font = '700 ' + Math.round(r * 2.4) + 'px system-ui,sans-serif'; x.textBaseline = 'middle';
          // við hægri brún skarst auðkennið af (BS3 við austurgafl, Tjarnarvellir 3): þá stendur það vinstra megin við táknið
          var tb = x.measureText(String(m.audkenni)).width, tx = px + r * 1.5 + tb > c.width - 2 ? px - r * 1.9 - tb : px + r * 1.5;
          x.lineWidth = Math.max(2, r * 0.7); x.strokeStyle = '#fff'; x.strokeText(String(m.audkenni), tx, py);
          x.fillStyle = litur; x.fillText(String(m.audkenni), tx, py);
        }
      });
    });
  }

  // Merki með auðkenni eða stað (lesið af aðaluppdrætti, t.d. Álfhella 9) birtast sem listi við myndina. Hæð án þeirra
  // fær engan lista — óbreytt frá því sem var.
  function erSlanga(m) { return /slang/i.test(String(m.tegund || '')) || /^n:slanga:/.test(String(m.unitId || '')); }
  function listiHaedar(h) {
    var lyst = (h.markers || []).filter(function (m) { return m && (m.audkenni || m.stadur); });
    if (!lyst.length) return '';
    return '<ul class="cfh-l">' + lyst.map(function (m) {
      var teg = m.nytt ? (m.tegund || 'Nýtt') + ' · í bið' : m.kind === 'sign' ? 'Merki' : 'Skráð tæki';
      return '<li><strong' + (erSlanga(m) ? ' class="cfh-bs"' : '') + '>' + esc(m.audkenni || '•') + '</strong><small>' + esc(window.BgrMal ? BgrMal.ord(m.stadur || '') : m.stadur || '') +
        ' <em>' + esc(teg) + '</em></small></li>';
    }).join('') + '</ul>';
  }

  // Búnaðargreining (474) prentar hæðirnar eins og spjöldin sýna þær
  window.TeiknForskodun = {
    teikna: teiknaTeikningu, listi: listiHaedar, losaStora: losaStora,
    // eftir að merkin fengu auðkenni/stað: spjöldin smíðuð aftur úr ferskri röð
    endurnyja: function () {
      var sec = document.getElementById('co-fp-section'), g = sec && sec.querySelector('#' + ID);
      if (!sec) return;
      if (g) g.remove();
      unnid.delete(sec); athuga();
    }
  };

  function opnaHaed(cid, i) {
    if (!window.Companies || typeof Companies.opnaTeikningu !== 'function') return;
    Companies.opnaTeikningu(cid);
    if (!i) return;
    var n = 0;
    var t = setInterval(function () {
      var b = document.querySelector('#fp-haedir [data-h="' + i + '"]');
      if (b) { clearInterval(t); if (b.getAttribute('aria-pressed') !== 'true') b.click(); }
      else if (++n > 80) clearInterval(t);
    }, 150);
  }

  function syna(kort, h, ham, hamark) {
    var m = kort.querySelector('.cfh-m, .cfh-s-m');
    if (h.samsett && h.samsett.length === 2) {
      // Yfirlit tveggja vistaðra 3D/2D forsýninga, EKKI rúmfræðilega samsett 3D-líkan.
      m.innerHTML = '<div class="cfh-samsett"><div class="cfh-t">Sæki báðar hæðir…</div></div>';
      var box = m.querySelector('.cfh-samsett');
      Promise.all(h.samsett.map(function (floor) {
        if (floor.vinnumynd && floor.vinnumynd.url) return Promise.resolve(floor.vinnumynd.url);
        if (!floor.image_url) return Promise.resolve(null);
        var c = document.createElement('canvas');
        return teiknaTeikningu(floor, c, hamark || 1100).then(function () { return c.toDataURL('image/png'); }, function () { return null; });
      })).then(function (images) {
        if (!m.isConnected || m.querySelector('.cfh-samsett') !== box) return;
        box.innerHTML = '';
        images.forEach(function (src, j) {
          if (!src) return;
          var img = document.createElement('img');
          img.alt = h.samsett[j].nafn || (j + 1) + '. hæð';
          img.src = src;
          box.appendChild(img);
        });
        if (!box.children.length) box.textContent = 'Engar forsýningar tiltækar';
        else {
          var note = document.createElement('div');
          note.className = 'cfh-samsett-note';
          note.textContent = 'Tvær myndir · ekki sameinað 3D-líkan';
          box.appendChild(note);
        }
      });
      return;
    }
    kort.querySelectorAll('.cfh-f button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.ham === ham ? 'true' : 'false'); });
    if (ham === '3d' && h.vinnumynd && h.vinnumynd.url) {
      m.innerHTML = '<img alt="3D · ' + esc(h.nafn) + '" src="' + esc(h.vinnumynd.url) + '">';
      m.firstChild.onerror = function () { m.innerHTML = '<div class="cfh-t">3D-myndin fannst ekki</div>'; };
      return;
    }
    if (!h.image_url) { m.innerHTML = '<div class="cfh-t">Engin teikning á hæðinni</div>'; return; }
    // Smápreview á spjaldi (Agnar 15.12.2026, Center Hótel / Heimaleiga): FotoWeb thumb/stor
    // eða létt WebP, svo spjöldin bíði ekki eftir 26 MP raster. Stóra sýnin (hamark ≥ 1600) teiknar áfram
    // skurð og merki af frummyndinni.
    var forskSrc = h.thumb || h.stor;
    if (forskSrc && window.RvkSmamynd) { var sm = window.RvkSmamynd(h); forskSrc = sm.thumb || sm.stor; }   // 374: útrunnin cache-slóð sótt eftir image_url
    var forsk = forskSrc && !(hamark >= 1600);
    if (forsk) {
      m.innerHTML = '<img alt="' + esc(h.nafn || 'Teikning') + '" src="' + esc(forskSrc) + '">';
      m.firstChild.onerror = function () {
        if (!m.isConnected) return;
        m.innerHTML = '<div class="cfh-t">Sæki teikningu…</div>';
        var c = document.createElement('canvas');
        teiknaTeikningu(h, c, hamark).then(function () {
          if (!m.isConnected) return;
          m.innerHTML = ''; m.appendChild(c);
        }, function () { if (m.isConnected) m.innerHTML = '<div class="cfh-t">Teikningin náðist ekki</div>'; });
      };
      return;
    }
    m.innerHTML = '<div class="cfh-t">Sæki teikningu…</div>';
    var c = document.createElement('canvas');
    teiknaTeikningu(h, c, hamark).then(function () {
      if (!m.isConnected) return;
      m.innerHTML = ''; m.appendChild(c);
    }, function () { if (m.isConnected) m.innerHTML = '<div class="cfh-t">Teikningin náðist ekki</div>'; });
  }

  // STÓR SÝN (Agnar 11.10.2026: „geta ýtt á hverja af þeim til að stækka og skoða, síðan link í horninu inn í Teikningu
  // þar sem maður getur sett inn tækin"): smellur á spjald opnar hæðina stóra; „Opna í Teikningu" í horninu.
  function opnaStort(cid, i, h, ham) {
    lokaStort();
    var vm = !!(h.vinnumynd && h.vinnumynd.url), n = (h.markers || []).length;
    var o = document.createElement('div');
    o.id = 'cfh-stort';
    o.innerHTML = '<div class="cfh-s-k" role="dialog" aria-modal="true" aria-label="' + esc(h.nafn || 'Hæð') + '"><div class="cfh-s-h"><strong>' + esc(h.nafn || (i + 1) + '. hæð') + '</strong>' + (h.samsett ? '<small>Samsett forsýning</small>' : '<small>' + n + ' tæki</small>') +
      (vm && h.image_url ? '<span class="cfh-f"><button type="button" data-ham="teikning">2D</button><button type="button" data-ham="3d">3D</button></span>' : '') +
      '<span style="flex:1"></span>' + (h.samsett ? '' : '<button type="button" class="cfh-s-opna">Opna í Teikningu</button>') + '<button type="button" class="cfh-s-x" aria-label="Loka" title="Loka (Esc)">✕</button></div>' +
      '<div class="cfh-s-b"><div class="cfh-s-m"><div class="cfh-t">…</div></div>' +
      (h.samsett || !listiHaedar(h) ? '' : '<div class="cfh-s-l"><h4>Búnaður á hæðinni</h4>' + listiHaedar(h) + '</div>') + '</div></div>';
    document.body.appendChild(o);
    var k = o.querySelector('.cfh-s-k'); k._cfh = { h: h, ham: ham };   // 485 teiknar merkin ofan á stóru myndina líka (sama lag og á spjöldunum)
    o.addEventListener('click', function (e) { if (e.target === o) lokaStort(); });
    o.querySelector('.cfh-s-x').addEventListener('click', lokaStort);
    if (!h.samsett) o.querySelector('.cfh-s-opna').addEventListener('click', function () { lokaStort(); opnaHaed(cid, i); });
    k.querySelectorAll('.cfh-f button').forEach(function (b) { b.addEventListener('click', function () { k._cfh.ham = b.dataset.ham; syna(k, h, b.dataset.ham, 2600); }); });
    syna(k, h, ham, 2600);
  }
  function lokaStort() { var o = document.getElementById('cfh-stort'); if (o) o.remove(); }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && document.getElementById('cfh-stort')) lokaStort(); });

  var syn = typeof IntersectionObserver === 'function' ? new IntersectionObserver(function (faerslur) {
    faerslur.forEach(function (f) {
      if (!f.isIntersecting) return;
      syn.unobserve(f.target);
      var k = f.target;
      if (k._cfh) syna(k, k._cfh.h, k._cfh.ham);
    });
  }, { rootMargin: '200px' }) : null;

  function smida(sec, cid, row) {
    if (!sec.isConnected || sec.querySelector('#' + ID)) return;
    var hs = Array.isArray(row.haedir) && row.haedir.length ? row.haedir : [{ nafn: 'Teikning', image_url: row.image_url, markers: row.markers || [] }];
    var synd = hs.map(function (h, i) { return { h: h, i: i }; }).filter(function (x) { return x.h && (x.h.image_url || (x.h.vinnumynd && x.h.vinnumynd.url)); });
    // Fyrstu þrjú spjöldin eru forskoðunin (Agnar 26.10.2026: „áhersla á fyrstu 3 hæðirnar fyrir preview“): hæðir með merki/búnað fyrst (í hæðaröð), tómar á eftir —
    // annars ýta nýfundnar hæðir (kjallari, 1., 2. hæð án merkja) hæðunum sem skipta máli út úr forskoðuninni (Máni: 3.–6. hæð)
    synd = synd.map(function (x) { return { h: x.h, i: x.i, t: (x.h.markers || []).length > 0 ? 0 : 1 }; }).sort(function (a, b) { return (a.t - b.t) || (a.i - b.i); });
    if (!synd.length) return;
    // „Báðar hæðir“ (þriðja spjald á tveggja hæða prófíl) var tekið út 23.10.2026 (Agnar: „báðar hæðir saman er óþarfi“) — það var aðeins afrit
    // af hinum tveimur forsýningunum með „0 tæki“. Kóðinn fyrir h.samsett hér að neðan stendur óhreyfður en er ekki lengur notaður.
    var g = document.createElement('div');
    g.id = ID;
    var SYNILEG = 3;
    synd.forEach(function (x, j) {
      var h = x.h, vm = !!(h.vinnumynd && h.vinnumynd.url), n = (h.markers || []).length;
      var k = document.createElement('div');
      k.className = 'cfh-k' + (j >= SYNILEG ? ' cfh-umfram' : '');
      k.innerHTML = '<div class="cfh-h"><span>' + esc(h.nafn || (x.i + 1) + '. hæð') + '<small>' + n + ' ' + (n === 1 ? 'tæki' : 'tæki') + '</small></span>' +
        (vm && h.image_url ? '<span class="cfh-f"><button type="button" data-ham="teikning">2D</button><button type="button" data-ham="3d">3D</button></span>' : '') +
        '</div><div class="cfh-m" title="Stækka ' + esc(h.nafn || 'hæðina') + '"><div class="cfh-t">…</div></div>' +
        (h.samsett ? '' : listiHaedar(h));
      k._cfh = { h: h, ham: h.samsett ? 'samsett' : vm ? '3d' : 'teikning' };
      k.querySelector('.cfh-m').addEventListener('click', function () { opnaStort(cid, x.i, h, k._cfh.ham); });
      k.querySelectorAll('.cfh-f button').forEach(function (b) {
        b.addEventListener('click', function (e) { e.stopPropagation(); k._cfh.ham = b.dataset.ham; syna(k, h, b.dataset.ham); });
      });
      g.appendChild(k);
      if (syn) syn.observe(k); else syna(k, h, k._cfh.ham);
    });
    // Fyrstu þrjú spjöldin í einni röð; restin á bak við heilbreiðan takka.
    if (synd.length > SYNILEG) {
      var fl = document.createElement('button'); fl.type = 'button'; fl.className = 'cfh-fleiri';
      var umfram = synd.length - SYNILEG;
      var lokad = 'Sjá fleiri hæðir (' + umfram + ')';
      fl.innerHTML = '<span>' + lokad + '</span><i><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></i>';
      fl.addEventListener('click', function () { var a = g.classList.toggle('cfh-allar'); fl.firstChild.textContent = a ? 'Sýna færri' : lokad; });
      g.appendChild(fl);
    }
    var vp = sec.querySelector('#coFpVp');
    if (vp && vp.parentNode === sec) sec.insertBefore(g, vp); else sec.appendChild(g);
    sec.classList.add('cfh-virkt');
  }

  var unnid = new WeakSet();
  function athuga() {
    var sec = document.getElementById('co-fp-section');
    if (!sec || unnid.has(sec)) return;
    var cid = window._currentCompanyId;
    if (!cid || !window.DB || !DB.sb) return;
    unnid.add(sec);
    DB.sb.from('teikning_bord').select('haedir,image_url,markers').eq('company_id', cid).limit(1).then(function (r) {
      var row = r && !r.error && r.data && r.data[0];
      if (row && String(window._currentCompanyId) === String(cid)) smida(sec, cid, row);
    }, function () {});
  }

  // Borðinn er endursmíðaður við hverja opnun prófíls (newfeatures prev.remove()) — inngjöf (≤ 100 ms) + varðhundur,
  // eins og 362 (síðan er aldrei róleg, svo debounce dugar ekki).
  var bidur = null;
  new MutationObserver(function () { if (!bidur) bidur = setTimeout(function () { bidur = null; athuga(); }, 100); })
    .observe(document.documentElement, { childList: true, subtree: true });
  setInterval(athuga, 1500);
  athuga();
})();
