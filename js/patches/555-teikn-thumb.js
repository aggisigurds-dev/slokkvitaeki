/* 555 — TEIKNING: SMÁMYNDIR (THUMBNAILS) PER HÆÐ (Agnar)
 *
 * „sækja eina góða mynd á hverja hæð og vista í supabase svo þær verði auðopnanlegri, og geti sýnt thumbnail."
 *
 * image_url hverrar hæðar (teikning_bord.haedir[].image_url) er LIFANDI proxy-slóð (/.netlify/functions/teikn-mynd?url=…),
 * ekki vistuð mynd. Þessi plástur leiðir ÁKVARÐAÐA smámyndarslóð af image_url — nákvæmlega sama host/nafn-skema og 435
 * geymslaSlod notar, bara með forskeyti `teikn-thumb/<host>/<nafn>[-sN]-480.jpg`. Engin ný dálkur, ekkert DB-skrif.
 *
 * SMÍÐ: þegar bakgrunnsmynd hæðar er máluð á borðið (FloorPlan.bgImage hlaðin og skurður hæðarinnar þekktur eftir
 * TeiknBord.nyMynd) og smámyndin er EKKI til í geymslunni, er myndin skorin eins og í forskoðun (456) og minnkuð í
 * ≤480 px, toBlob('image/jpeg',0.8), hlaðið upp með x-upsert:false — eitt skot per hæð per lotu, kveikt af raunverulegri
 * myndhleðslu (nyMynd), aldrei í lykkju. Nýtir FloorPlan.bgImage sem er þegar hlaðin — engin aukasókn.
 *
 * SÝN: (a) smámyndaræma í teikningaglugganum (#fp-thumbs í #fp-main) þegar hæðir eru fleiri en ein — smellur opnar hæðina;
 *       (b) smámynd sem hröð forskoðun í hæðaspjöldum prófílsins (456 .cfh-m) á bak við canvas-forskoðunina.
 * Aðeins additive hnútar sem þessi plástur á sjálfur — 435/445/463/375/456/383 ósnert, engin MutationObserver, engin
 * storage-skrif í vakt. Opna fatan er sú sama og 435 (turbopaint), upphleðsla og lesslóð eins.
 */
(function () {
  'use strict';
  if (window.TeiknThumb) return;

  var GEYMSLA = 'turbopaint';     // sama opna fata og 435 (const GEYMSLA)
  var PREFIX = 'teikn-thumb/';    // sama uppbygging og 435 'teikningar-mynd/…' — bara smámyndirnar
  var HLID = 480;                 // lengsta hlið smámyndar

  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  /* ── ÁKVÖRÐUÐ SLÓÐ úr image_url (sama host/nafn-skema og 435 geymslaSlod, suffix -480) ──────────────────────── */
  function hreinsaNafn(s) {
    return decodeURIComponent(String(s || '')).replace(/\.(pdf|jpe?g|png|tiff?|webp)$/i, '').replace(/[^A-Za-z0-9._-]+/g, '_').slice(0, 120);
  }
  // Fleiri hæðir geta deilt SÖMU aðaluppdráttarslóð en haft ólíkan skurð (Bríetartún: 15 hæðir, 9 slóðir) — þá
  // mega smámyndirnar ekki lenda á sömu geymsluslóð og yfirskrifa hvor aðra. Skurðurinn (sem skilgreinir myndina)
  // fer því í stuttan hash í slóðinni. Hæð án skurðar (heilt blað) heldur hreinni slóð óbreyttri.
  function skHash(h) {
    try {
      var s = h && h.skurdur;
      if (!s || !(s.w > 8 && s.h > 8)) return '';
      var str = [Math.round(s.x || 0), Math.round(s.y || 0), Math.round(s.w || 0), Math.round(s.h || 0)].join(',');
      var a = 0x811c9dc5; for (var i = 0; i < str.length; i++) { a ^= str.charCodeAt(i); a = (a * 0x01000193) >>> 0; }
      return '-c' + a.toString(36);
    } catch (_) { return ''; }
  }
  function thumbPath(h) {
    try {
      var url = (h && typeof h === 'object') ? h.image_url : h;
      if (!url || /^(blob|data):/i.test(url) || !window.SUPABASE_URL) return '';
      var u = new URL(String(url).replace(/^pdf:/, ''), location.href);
      var innRaw = u.searchParams.get('url'), basis, sida = 1;
      if (/teikn-mynd/.test(u.pathname) && innRaw) {           // teikn-mynd?url=<permalink> → nota frumslóðina (eins og 435)
        basis = new URL(innRaw);
        sida = parseInt(u.searchParams.get('sida'), 10) || 1;
      } else {
        basis = u;                                             // bein geymslu-/önnur mynd → nota slóðina sjálfa
      }
      var nafn = hreinsaNafn(basis.pathname.split('/').pop() || '');
      var host = basis.hostname.replace(/[^a-z0-9]+/gi, '-');
      if (!nafn) return '';
      var sk = (h && typeof h === 'object') ? skHash(h) : '';
      return PREFIX + host + '/' + nafn + (sida > 1 ? '-s' + sida : '') + sk + '-' + HLID + '.jpg';
    } catch (_) { return ''; }
  }
  var lesUrl = function (p) { return window.SUPABASE_URL + '/storage/v1/object/public/' + GEYMSLA + '/' + p; };

  /* ── HEAD-check (skyndiminni) — eins og 435 ursGeymslu ─────────────────────────────────────────────────────── */
  var head = {};    // p → lesslóð (til) | 'nei' (ekki til / villa) — samstillt uppfletting fyrir birtingu
  var headP = {};   // p → Promise<lesslóð|''> — ein HEAD-beiðni per slóð
  function ursGeymslu(p) {
    if (!p) return Promise.resolve('');
    if (headP[p]) return headP[p];
    headP[p] = fetch(lesUrl(p), { method: 'HEAD', signal: AbortSignal.timeout(6000) })
      .then(function (r) { var u = r.ok ? lesUrl(p) : ''; head[p] = u || 'nei'; return u; })
      .catch(function () { head[p] = 'nei'; return ''; });   // 404 eða net-villa: ekki reyna aftur í þessari lotu
    return headP[p];
  }
  function thumbUrl(h) { return ursGeymslu(thumbPath(h)); }
  // samstillt (án nets) fyrir birtingu: ræsir HEAD ef óþekkt, skilar lesslóð aðeins þegar staðfest
  function thumbUrlStrax(h) {
    var p = thumbPath(h);
    if (!p) return '';
    if (!headP[p]) ursGeymslu(p);
    return (head[p] && head[p] !== 'nei') ? head[p] : '';
  }

  /* ── UPPHLEÐSLA (anon) — nákvæmlega eins og 435 vistaIGeymslu ───────────────────────────────────────────────── */
  function vistaThumb(p, blob) {
    try {
      if (!blob || !p || !window.SUPABASE_KEY) return;
      fetch(window.SUPABASE_URL + '/storage/v1/object/' + GEYMSLA + '/' + p, {
        method: 'POST',
        headers: { apikey: window.SUPABASE_KEY, Authorization: 'Bearer ' + window.SUPABASE_KEY, 'Content-Type': 'image/jpeg', 'x-upsert': 'false' },
        body: blob
      }).then(function (r) { if (r && r.ok) { head[p] = lesUrl(p); headP[p] = Promise.resolve(lesUrl(p)); } }).catch(function () {});
    } catch (_) {}
  }

  /* ── SMÍÐ: skera eins og 456 teiknaTeikningu og minnka í ≤480 px ────────────────────────────────────────────── */
  // 28.12.2026: drawImage + toBlob af 26 MP mynd afkóðaði hana aftur á aðalþræðinum (mælt 4,1 s fyrir fjórar hæðir). Myndin er sótt úr
  // skyndiminni vafrans og afkóðuð, skorin og minnkuð utan aðalþráðarins; striginn sem þjappað er er aldrei stærri en 480 px.
  function reitur(nb, nh, frum, skurdur) {
    var f = frum && frum.b > 0 ? nb / frum.b : 1;
    var sk = (skurdur && skurdur.w > 8 && skurdur.h > 8) ? skurdur : { x: 0, y: 0, w: nb / f, h: nh / f };
    var x = Math.max(0, Math.min(nb - 2, sk.x * f)), y = Math.max(0, Math.min(nh - 2, sk.y * f));
    var w = Math.max(1, Math.min(nb - x, sk.w * f)), h = Math.max(1, Math.min(nh - y, sk.h * f)), k = Math.min(1, HLID / Math.max(w, h));
    return { x: Math.round(x), y: Math.round(y), w: Math.max(1, Math.floor(w)), h: Math.max(1, Math.floor(h)), b: Math.max(1, Math.round(w * k)), hh: Math.max(1, Math.round(h * k)) };
  }
  async function smida(img, h) {
    var r = reitur(img.naturalWidth, img.naturalHeight, h.frum, h.skurdur);
    var bl = await (await fetch(img.currentSrc || img.src)).blob();
    var lit = await createImageBitmap(bl, r.x, r.y, r.w, r.h, { resizeWidth: r.b, resizeHeight: r.hh, resizeQuality: 'high' });
    var c = document.createElement('canvas'); c.width = r.b; c.height = r.hh;
    var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, r.b, r.hh); x.drawImage(lit, 0, 0); lit.close();
    return new Promise(function (res) { c.toBlob(res, 'image/jpeg', 0.8); });
  }
  var reynt = {};   // hæðarlykill → 1 (reynt í þessari lotu — eitt skot per hæð)
  function flykill(cid, h) { return cid + '|' + ((h && h.id) || '') + '|' + ((h && h.image_url) || ''); }
  function byggja(cid, h, img) {
    try {
      if (!h || !img || img.tagName !== 'IMG' || !img.complete || !img.naturalWidth) return;
      var p = thumbPath(h); if (!p) return;
      var fk = flykill(cid, h);
      if (reynt[fk]) return;
      ursGeymslu(p).then(function (u) {
        if (u || reynt[fk]) return;                  // þegar til, eða annar reyndi á meðan
        reynt[fk] = 1;                               // eitt skot per hæð per lotu
        smida(img, h).then(function (b) { if (b) vistaThumb(p, b); }).catch(function () {});
      });
    } catch (_) {}
  }

  /* ── HOOK: TeiknBord.nyMynd (public, 383) — kveikir smíð við raunverulega myndhleðslu, ekki í lykkju ─────────── */
  function virkHaed() {
    try { var TB = window.TeiknBord; if (!TB || !TB.haedir || !TB.virk) return null; var hs = TB.haedir(); return (hs && hs[TB.virk() || 0]) || null; } catch (_) { return null; }
  }
  // Í hæðaskiptum er virka hæðin orðin ný á meðan mynd fyrri hæðar situr enn. Smámynd er aldrei yfirskrifuð, svo röng mynd sæti eftir:
  // aðeins mynd sem 435 bindSrc batt við slóð ÞESSARAR hæðar er notuð.
  function erMyndHaedar(img, h) {
    var g = String(img._gaedi || ''), i = g.indexOf(':');
    return i > 0 && g.slice(0, i) !== 'lett' && !!h.image_url && g.slice(i + 1) === String(h.image_url);   // 'lett' = smækkuð símamynd (558)
  }
  function eftirNyMynd() {
    try {
      var F = window.FloorPlan, h = virkHaed(), cid = F && F.companyId;
      if (!F || !h || !cid) return;
      // 28.12.2026: bgImage er strigi þegar hæðin er skorin eða skýrð (383), svo smámynd varð aldrei til (34 af ~1.950 hæðum).
      // Frummynd virku hæðarinnar er sama myndin óskorin.
      var fm = window.TeiknBord.frum && window.TeiknBord.frum(), img = fm && fm.tagName === 'IMG' ? fm : F.bgImage;
      if (!img || img.tagName !== 'IMG' || !erMyndHaedar(img, h)) return;
      if (!h.frum) { try { var fr = window.TeiknBord.frum && window.TeiknBord.frum(); if (fr && fr.b) h = Object.assign({}, h, { frum: fr }); } catch (_) {} }
      byggja(cid, h, img);
    } catch (_) {}
  }
  function vefjaNyMynd() {
    var TB = window.TeiknBord;
    if (!TB || typeof TB.nyMynd !== 'function') return false;
    if (TB.nyMynd.__thumb) return true;
    var o = TB.nyMynd;
    var w = function () { var r = o.apply(this, arguments); try { setTimeout(eftirNyMynd, 60); } catch (_) {} return r; };
    for (var k in o) { try { w[k] = o[k]; } catch (_) {} }
    w.__thumb = 1; TB.nyMynd = w;
    return true;
  }

  /* ── CSS ───────────────────────────────────────────────────────────────────────────────────────────────────── */
  function stillCss() {
    if (document.getElementById('t555-css')) return;
    var st = document.createElement('style'); st.id = 't555-css';
    st.textContent = '' +
      '#fp-thumbs{position:absolute;left:10px;bottom:10px;z-index:6;display:flex;gap:6px;max-width:calc(100% - 20px);overflow-x:auto;padding:4px;background:rgba(20,18,15,.55);border-radius:10px}' +
      '#fp-thumbs .fpt-k{flex:none;width:74px;padding:0;border:1px solid rgba(255,255,255,.22);border-radius:8px;background:rgba(20,18,15,.88);color:#f1ede4;cursor:pointer;display:flex;flex-direction:column;align-items:stretch;overflow:hidden;font:600 10px system-ui,sans-serif}' +
      '#fp-thumbs .fpt-k.on{border-color:#c9a54a;box-shadow:0 0 0 2px rgba(201,165,74,.5)}' +
      '#fp-thumbs .fpt-k img{width:100%;height:50px;object-fit:cover;background:#fff;display:block}' +
      '#fp-thumbs .fpt-k .fpt-tom{height:50px;display:flex;align-items:center;justify-content:center;color:#9b968c;font-size:9px;text-align:center;padding:0 4px;background:rgba(255,255,255,.06)}' +
      '#fp-thumbs .fpt-k small{color:#f1ede4!important;font-size:10.5px;padding:3px 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:600}' +
      '#co-fp-hdir .cfh-m > img.t555-pthumb{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;display:block;z-index:0;background:#f1f0ec}';
    (document.head || document.documentElement).appendChild(st);
  }

  /* ── SÝN (a): smámyndaræma í teikningaglugganum ────────────────────────────────────────────────────────────── */
  function modalStrip() {
    var main = document.getElementById('fp-main'); if (!main) return;
    var TB = window.TeiknBord; if (!TB || !TB.haedir) return;
    var hs; try { hs = TB.haedir(); } catch (_) { hs = null; }
    var box = main.querySelector(':scope > #fp-thumbs');
    if (!Array.isArray(hs) || hs.length < 2) { if (box) box.remove(); return; }
    var virk = (TB.virk && TB.virk()) || 0;
    var sig = hs.map(function (h, i) { return (i === virk ? '*' : '') + ((h && h.id) || i) + (thumbUrlStrax(h) ? '#' : '-'); }).join('|');
    if (!box) {
      box = document.createElement('div'); box.id = 'fp-thumbs';
      box.title = 'Smámyndir hæðanna — smelltu til að opna hæð';
      box.addEventListener('click', function (e) {
        var t = e.target.closest('[data-ti]'); if (!t) return;
        var b = document.querySelector('#fp-haedir [data-h="' + t.dataset.ti + '"]'); if (b) b.click();
      });
      main.appendChild(box);
    }
    if (box._sig === sig) return;
    box._sig = sig;
    box.innerHTML = hs.map(function (h, i) {
      var u = thumbUrlStrax(h), nafn = (h && h.nafn) || ((i + 1) + '. hæð');
      return '<button type="button" class="fpt-k' + (i === virk ? ' on' : '') + '" data-ti="' + i + '" title="' + esc(nafn) + '">' +
        (u ? '<img alt="' + esc(nafn) + '" src="' + esc(u) + '">' : '<span class="fpt-tom">Engin smámynd</span>') +
        '<small>' + esc(nafn) + '</small></button>';
    }).join('');
  }

  /* ── SÝN (b): hröð smámynd í hæðaspjöldum prófílsins (456) — additive, á bak við canvas-forskoðunina ────────── */
  function profThumbs() {
    var g = document.getElementById('co-fp-hdir'); if (!g) return;
    g.querySelectorAll(':scope > .cfh-k').forEach(function (k) {
      var c = k._cfh, h = c && c.h, m = k.querySelector('.cfh-m'); if (!h || !m) return;
      if (m.querySelector('canvas')) return;       // 456 búinn að mála forskoðunina — ekki skipta okkur af
      var u = thumbUrlStrax(h); if (!u) return;
      var ex = m.querySelector(':scope > img.t555-pthumb');
      if (ex) { if (ex.getAttribute('src') !== u) ex.setAttribute('src', u); return; }
      var im = document.createElement('img'); im.className = 't555-pthumb'; im.alt = esc((h && h.nafn) || 'Hæð'); im.src = u;
      m.insertBefore(im, m.firstChild);            // fyrst í DOM → canvas 456 (síðar) málast ofan á þegar hún kemur
    });
  }

  function tikk() {
    try { stillCss(); } catch (_) {}
    try { modalStrip(); } catch (_) {}
    try { if (document.getElementById('fp-thumbs')) eftirNyMynd(); } catch (_) {}   // hrein PDF kalla ekki á nyMynd; byggja() reynir hverja hæð einu sinni
    try { profThumbs(); } catch (_) {}
  }

  if (!vefjaNyMynd()) { var n = 0; var iv = setInterval(function () { if (vefjaNyMynd() || ++n > 80) clearInterval(iv); }, 150); }
  setInterval(tikk, 700);
  tikk();

  window.TeiknThumb = { thumbPath: thumbPath, thumbUrl: thumbUrl, byggja: byggja, GEYMSLA: GEYMSLA, HLID: HLID };
})();
