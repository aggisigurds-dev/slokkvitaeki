/* === ÚTLITSVINNUSTOFA (10.12.2026) — utlitsvinnustofa.html ===
 *
 * Agnar 10.12.2026: „perhaps make a page … where I can paste a screenshot or put in url on some page, push freeze,
 * analyse, breaks it apart" — og þar á undan: „I can drag boxes around, adjust the sizes, change fonts color, and then
 * you would make the code changes according to that mockup."
 *
 * Hvað síðan gerir:
 *   1. Opnar síðu á ÞESSU léni í ramma (lifandi, innskráð eins og þú). „Frysta" les allt sem sést í lausa ramma
 *      (js/utlitsvel/fanga.js, sami lesari og lotur nota); „Velja svæði" frystir aðeins hlutinn sem smellt er á.
 *   2. Þú dregur ramma, breytir stærð, texta, letri, lit, horni, skugga; eyðir, afritar, raðar. Allt er inline style.
 *   3. Listinn „Breytingar" er reiknaður með SAMA kóða og lotan notar (kjarni.js = tools/utlitsvel/bera-saman.cjs).
 *      „Afrita fyrir Claude" setur hann á klippiborðið; lotan framkvæmir AÐEINS þær línur (docs/UTLITSVEL.md).
 *   4. Límd skjámynd (Ctrl+V): flöt mynd verður ekki brotin upp sjálfkrafa — þú rammar inn búta og dregur þá.
 *
 * Reglur: engin vistun (hvorki þjónn né localStorage — allt lifir í flipanum), ekkert sent neitt, les aðeins rammann.
 * Síða á öðru léni verður ekki lesin (vafrinn bannar það): slóð á systurvefinn flyst í vinnustofuna þar.
 */
(function () {
  'use strict';
  var K = window.UVKjarni, KERFI = window.UVHonnunarkerfi || [], CFG = window.UV_STILLING || {};
  var GRUNNUR = CFG.grunnur || '', SYSTIR = CFG.systir || '', UTG = CFG.utgafa || '1';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var S = { hamur: 'lifandi', rotEl: null, valid: null, z: 1, passar: true, saga: [], sagaI: -1, benda: false, ramma: false, grunnur: null, grunnEl: null, reglur: [], ut: null,
    mark: '', kerfi: 0, mynd: null, butar: 0, rot: '', W: 0, H: 0, ritar: null, drag: null };

  function bod(t, villa) { var b = $('uv-bod'); b.textContent = t || ''; b.className = 'uv-bod' + (villa ? ' villa' : ''); }
  function hamur(h) { S.hamur = h; document.body.setAttribute('data-hamur', h); $('uv-staerra').hidden = !(h === 'fryst' && S.rotEl); }
  function stig() { return $('uv-stig'); }
  function rotin() { return stig().querySelector('[data-uv="(strigi)"]'); }
  function gerd(el) { var t = el.tagName.toLowerCase(); if (el.classList && el.classList.contains('uv-skm')) return 'butur'; if (t === 'svg') return 'icon'; if (t === 'img') return 'img'; return el.style.boxSizing === 'border-box' ? 'box' : 'text'; }
  function tala(v) { return parseFloat(v) || 0; }
  function hex(css) { var c = K.U.litur(String(css || '').trim()); if (!c) return '#000000'; return '#' + [c[0], c[1], c[2]].map(function (n) { return ('0' + n.toString(16)).slice(-2); }).join(''); }

  // ── 1. Lifandi síða í ramma ────────────────────────────────────────────────────────────────────────────────
  function opna(inn) {
    var s = String(inn || '').trim() || '/';
    if (!/^[/#?]/.test(s) && !/^https?:/i.test(s) && /^[\w.-]+\.[a-z]{2,}(\/|#|\?|$)/i.test(s)) s = 'https://' + s;
    var u;
    try { u = new URL(s, location.origin); } catch (e) { bod('Slóðin er ekki gild.', 1); return; }
    if (u.origin !== location.origin) {
      if (SYSTIR && u.origin === SYSTIR) { location.href = SYSTIR + '/utlitsvinnustofa.html?slod=' + encodeURIComponent(u.pathname + u.search + u.hash); return; }
      bod('Aðeins síður á okkar eigin vefjum er hægt að frysta eftir slóð. Taktu skjámynd af síðunni og límdu hana hér (Ctrl+V).', 1);
      return;
    }
    if (/\/utlitsvinnustofa\.html$/.test(u.pathname)) { bod('Þetta er vinnustofan sjálf. Sláðu inn slóð á síðuna sem þú vilt breyta.', 1); return; }
    var rel = u.pathname + u.search + u.hash;
    if (!farga()) return;
    benda(false); velja(null); S.rotEl = null; hamur('lifandi');
    $('uv-slod').value = rel;
    $('uv-ramma').src = rel;
    bod('Síðan er lifandi í rammanum. Farðu þangað sem þú vilt breyta og ýttu á Frysta, eða Velja svæði til að taka einn hluta.');
  }
  function slodUrRamma() { var b = barn(); if (!b || /^about:/.test(b.win.location.href)) return; $('uv-slod').value = b.win.location.pathname + b.win.location.search + b.win.location.hash; }
  function barn() { var f = $('uv-ramma'); try { var d = f.contentDocument, w = f.contentWindow; if (d && w && d.body) return { doc: d, win: w }; } catch (e) {} return null; }
  function hladaFanga(b) {
    return new Promise(function (res, rej) {
      if (b.win.UVFanga) return res();
      var s = b.doc.createElement('script');
      s.src = GRUNNUR + '/js/utlitsvel/fanga.js?v=' + UTG;
      s.onload = function () { res(); };
      s.onerror = function () { rej(new Error('lesarinn (fanga.js) hlóðst ekki')); };
      (b.doc.head || b.doc.documentElement).appendChild(s);
    });
  }
  function frysta(rot) {
    var b = barn();
    if (!b) { bod('Næ ekki í síðuna í rammanum. Opnaðu slóð á þessum vef fyrst.', 1); return; }
    slodUrRamma();
    bod('Frysti…');
    hladaFanga(b).then(function () {
      var te = b.doc.querySelector('[data-rf-thema], [data-thema]');
      var th = te ? (te.getAttribute('data-rf-thema') || te.getAttribute('data-thema') || '') : '';
      return b.win.UVFanga.fanga(rot ? { raetur: [rot], thema: th } : { raetur: [b.doc.body], klippa: 'gluggi', thema: th });
    }).then(function (snap) {
      snap = JSON.parse(JSON.stringify(snap));
      S.rot = rot ? (snap.raetur[0] || '') : '';
      S.rotEl = rot || null;
      S.mynd = null;
      syna(snap, false);
      bod('Fryst: ' + snap.fjoldi + ' rammar. Smelltu á hlut og dragðu hann, eða breyttu honum í spjaldinu.');
    }).catch(function (e) { bod('Frysting mistókst: ' + ((e && e.message) || e), 1); });
  }

  // Svæði = næsti forfaðir sem er MÁLAÐUR (bakgrunnur, rammi eða skuggi): smellur á nafn í korti tekur kortið, ekki
  // nafnið eitt. Innan frysta svæðisins er hver hlutur hvort eð er laus.
  function maladur(b, el) {
    var c = b.win.getComputedStyle(el), bg = K.U.litur(c.backgroundColor);
    if (bg && (bg[3] == null || bg[3] > 0.02)) return true;
    if (c.backgroundImage !== 'none' || c.boxShadow !== 'none') return true;
    return ['Top', 'Right', 'Bottom', 'Left'].some(function (s) { var l = K.U.litur(c['border' + s + 'Color']); return parseFloat(c['border' + s + 'Width']) > 0 && c['border' + s + 'Style'] !== 'none' && l && (l[3] == null || l[3] > 0.02); });
  }
  function svaedi(b, el) {
    var e = el;
    while (e && e !== b.doc.body && e !== b.doc.documentElement) {
      var r = e.getBoundingClientRect();
      if (r.width >= 24 && r.height >= 16 && maladur(b, e)) return e;
      e = e.parentElement;
    }
    return el;
  }
  function staerra() {
    var b = barn(), el = S.rotEl;
    if (!farga()) return;
    if (!b || !el || !el.isConnected) { bod('Svæðið er ekki lengur á síðunni. Veldu það aftur með Velja svæði.', 1); return; }
    var r0 = el.getBoundingClientRect(), e = el.parentElement;
    while (e && e !== b.doc.body && e !== b.doc.documentElement) {
      var r = e.getBoundingClientRect();
      if ((r.width > r0.width + 1 || r.height > r0.height + 1) && maladur(b, e)) break;
      e = e.parentElement;
    }
    if (!e || e === b.doc.body || e === b.doc.documentElement) frysta(null); else frysta(e);
  }

  // „Velja svæði": bendill inni í rammanum (sama lén). Smellur velur hlutinn í stað þess að virkja hann.
  var STODVA = ['mousedown', 'mouseup', 'pointerdown', 'pointerup', 'touchstart', 'touchend', 'dblclick', 'contextmenu'];
  function benda(a) {
    var b = barn();
    S.benda = !!a && !!b;
    $('uv-velja').setAttribute('aria-pressed', S.benda ? 'true' : 'false');
    if (!b) return;
    if (!b.win.__uvBenda) {
      b.win.__uvBenda = true;
      var st = b.doc.createElement('style');
      st.textContent = 'html._uv-benda,html._uv-benda *{cursor:crosshair!important}html._uv-benda [data-uv-yfir]{outline:3px solid #ff6702!important;outline-offset:-3px!important}';
      (b.doc.head || b.doc.documentElement).appendChild(st);
      var yfir = null;
      var hreinsa = function () { if (yfir) { try { yfir.removeAttribute('data-uv-yfir'); } catch (e) {} yfir = null; } };
      b.win.addEventListener('mousemove', function (e) { if (!S.benda) return; var el = e.target && e.target.nodeType === 1 ? svaedi(b, e.target) : null; if (el === yfir) return; hreinsa(); yfir = el; if (yfir) yfir.setAttribute('data-uv-yfir', ''); }, true);
      STODVA.forEach(function (n) { b.win.addEventListener(n, function (e) { if (!S.benda) return; e.stopPropagation(); e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault(); }, true); });
      b.win.addEventListener('click', function (e) {
        if (!S.benda) return;
        e.stopPropagation(); e.stopImmediatePropagation(); e.preventDefault();
        var el = e.target && e.target.nodeType === 1 ? svaedi(b, e.target) : null;
        hreinsa(); benda(false);
        if (el) frysta(el);
      }, true);
      b.win.addEventListener('keydown', function (e) { if (S.benda && e.key === 'Escape') { hreinsa(); benda(false); bod('Hætt við val.'); } }, true);
    }
    b.doc.documentElement.classList.toggle('_uv-benda', S.benda);
    if (!S.benda) b.doc.querySelectorAll('[data-uv-yfir]').forEach(function (x) { x.removeAttribute('data-uv-yfir'); });
    else bod('Smelltu á hlutinn í síðunni sem þú vilt frysta (Esc hættir við).');
  }

  // ── 2. Rammarnir á sviðið ──────────────────────────────────────────────────────────────────────────────────
  function vefja(inner) { return '<x-dc><helmet><style>' + S.reglur.join('\n') + '</style></helmet>' + inner + '</x-dc>'; }
  // Vafrinn skrifar style-eigindi upp á nýtt um leið og eitt gildi breytist. Allt er því sett í það form STRAX, svo
  // óbreyttur rammi sé bókstaflega eins fyrir og eftir (frysting án breytinga = tómur listi).
  function jafnaStila(rot) { rot.querySelectorAll('[style]').forEach(function (e) { e.setAttribute('style', e.style.cssText); }); }
  function syna(snap, erMynd) {
    var res = K.smida(snap, { nafn: 'Skyndimynd', titill: 'Skyndimynd', eignir: {} });
    S.reglur = res.stig.reglur.slice();
    $('uv-reglur').textContent = S.reglur.join('\n');
    if (res.leturSlod && $('uv-letur').getAttribute('href') !== res.leturSlod) $('uv-letur').setAttribute('href', res.leturSlod);
    stig().innerHTML = res.stig.markup;
    jafnaStila(stig());
    S.W = snap.w; S.H = snap.h; S.butar = 0;
    // Sviðið er nákvæmlega jafnstórt og það sem var fryst: rammar sem ná út fyrir (t.d. faldar skúffur) klippast eins og í glugganum.
    stig().style.width = S.W + 'px'; stig().style.height = S.H + 'px';
    S.grunnEl = stig().cloneNode(true);
    S.grunnur = { nafn: 'Skyndimynd', titill: erMynd ? 'límd skjámynd' : snap.slod, slod: snap.slod, timi: snap.timi, gluggi: snap.gluggi, thema: snap.thema, build: snap.build, rammar: res.grunnur.rammar, html: '' };
    S.saga = []; S.sagaI = -1; S.valid = null; S.ut = null; S.ramma = false;
    $('uv-rammainn').setAttribute('aria-pressed', 'false');
    hamur(erMynd ? 'mynd' : 'fryst');
    S.passar = true; passa();
    festa();
    teiknaSpjald();
  }

  // ── 3. Val, dráttur og stærð ───────────────────────────────────────────────────────────────────────────────
  function velja(el) {
    S.valid = el && el.isConnected ? el : null;
    $('uv-kvardi').classList.toggle('hefur-val', !!S.valid);
    teiknaVal(); teiknaSpjald();
  }
  function teiknaVal() {
    var y = $('uv-yfir');
    y.innerHTML = '';
    var el = S.valid;
    if (!el || !el.isConnected) { S.valid = null; return; }
    var r = el.getBoundingClientRect(), k = $('uv-kvardi').getBoundingClientRect();
    var b = document.createElement('div');
    b.className = 'uv-val';
    b.style.cssText = 'left:' + (r.left - k.left) + 'px;top:' + (r.top - k.top) + 'px;width:' + r.width + 'px;height:' + r.height + 'px';
    var gv = gerd(el);
    if (gv !== 'text' && gv !== 'butur') ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].forEach(function (h) { var d = document.createElement('i'); d.className = 'uv-h uv-h-' + h; d.setAttribute('data-h', h); b.appendChild(d); });
    y.appendChild(b);
  }
  // Hlutur sem er dreginn út úr kassanum sínum flyst í kassann sem hann lendir í (eins og á Design-striganum).
  function kannaForeldri(el) {
    var p = el.parentElement;
    if (S.hamur === 'mynd' || !p || p.getAttribute('data-uv') === '(strigi)') return;
    var r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, pr = p.getBoundingClientRect();
    if (cx >= pr.left && cx <= pr.right && cy >= pr.top && cy <= pr.bottom) return;
    el.style.pointerEvents = 'none';
    var hits = document.elementsFromPoint(cx, cy);
    el.style.pointerEvents = '';
    el.setAttribute('style', el.style.cssText);
    var nyr = null;
    for (var i = 0; i < hits.length && !nyr; i++) {
      var f = hits[i].closest ? hits[i].closest('#uv-stig [data-uv]') : null;
      while (f && (f === el || el.contains(f) || !(f.getAttribute('data-uv') === '(strigi)' || gerd(f) === 'box'))) f = f.parentElement ? f.parentElement.closest('#uv-stig [data-uv]') : null;
      if (f) nyr = f;
    }
    if (!nyr || nyr === p) return;
    nyr.appendChild(el);
    var r2 = el.getBoundingClientRect();
    el.style.left = Math.round(tala(el.style.left) + (r.left - r2.left) / S.z) + 'px';
    el.style.top = Math.round(tala(el.style.top) + (r.top - r2.top) / S.z) + 'px';
  }
  function nidur(e) {
    if (S.ritar || (S.hamur !== 'fryst' && S.hamur !== 'mynd')) return;
    if (e.button != null && e.button > 0) return;
    var h = e.target.getAttribute ? e.target.getAttribute('data-h') : null;
    if (S.ramma && S.hamur === 'mynd') { byrjaRamma(e); return; }
    if (h && S.valid) { byrja('staerd', e, h); return; }
    var f = e.target.closest ? e.target.closest('#uv-stig [data-uv]') : null;
    if (!f || f.getAttribute('data-uv') === '(strigi)' || (S.hamur === 'mynd' && f.getAttribute('data-uv') === 'mynd')) { velja(null); return; }
    var bidur = null, varValid = S.valid === f || (S.valid && S.valid.contains(f));
    // Smellur innan valins kassa dregur KASSANN (annars væri aldrei hægt að grípa hann fyrir börnunum).
    // Smellur án dráttar velur svo hlutinn undir bendlinum.
    if (S.valid && S.valid !== f && S.valid.contains(f) && !e.altKey) { bidur = f; f = S.valid; }
    velja(f);
    if (e.pointerType === 'touch' && !varValid) return;   // fyrsta snerting velur aðeins; næsta dregur
    byrja('faera', e, null, bidur);
  }
  function byrja(teg, e, h, bidur) {
    var el = S.valid; if (!el) return;
    var kv = $('uv-kvardi');
    S.drag = { teg: teg, h: h, x0: e.clientX, y0: e.clientY, l0: tala(el.style.left), t0: tala(el.style.top), w0: tala(el.style.width) || el.getBoundingClientRect().width / S.z, h0: tala(el.style.height) || el.getBoundingClientRect().height / S.z, hreyft: false, bidur: bidur || null, id: e.pointerId };
    try { kv.setPointerCapture(e.pointerId); } catch (x) {}
    e.preventDefault();
  }
  function hreyfa(e) {
    if (S.rb) { hreyfaRamma(e); return; }
    var d = S.drag, el = S.valid; if (!d || !el) return;
    var dx = (e.clientX - d.x0) / S.z, dy = (e.clientY - d.y0) / S.z;
    if (!d.hreyft && Math.abs(e.clientX - d.x0) + Math.abs(e.clientY - d.y0) < 4) return;
    d.hreyft = true;
    if (d.teg === 'faera') { el.style.left = Math.round(d.l0 + dx) + 'px'; el.style.top = Math.round(d.t0 + dy) + 'px'; }
    else {
      var l = d.l0, t = d.t0, w = d.w0, hh = d.h0;
      if (d.h.indexOf('e') >= 0) w = d.w0 + dx;
      if (d.h.indexOf('w') >= 0) { w = d.w0 - dx; l = d.l0 + dx; }
      if (d.h.indexOf('s') >= 0) hh = d.h0 + dy;
      if (d.h.indexOf('n') >= 0) { hh = d.h0 - dy; t = d.t0 + dy; }
      if (w < 4) { if (d.h.indexOf('w') >= 0) l -= 4 - w; w = 4; }
      if (hh < 4) { if (d.h.indexOf('n') >= 0) t -= 4 - hh; hh = 4; }
      el.style.left = Math.round(l) + 'px'; el.style.top = Math.round(t) + 'px'; el.style.width = Math.round(w) + 'px'; el.style.height = Math.round(hh) + 'px';
    }
    teiknaVal();
  }
  function upp(e) {
    if (S.rb) { lokaRamma(e); return; }
    var d = S.drag; if (!d) return;
    S.drag = null;
    try { $('uv-kvardi').releasePointerCapture(d.id); } catch (x) {}
    if (d.hreyft) { if (d.teg === 'faera' && S.valid) kannaForeldri(S.valid); festa(); teiknaVal(); teiknaSpjald(); }
    else if (d.bidur) velja(d.bidur);
  }
  function tvismellur(e) {
    // Ekki e.target: meðan bendillinn er fangaður (dráttur) lendir smellurinn á kvarðanum, ekki á rammanum undir.
    var undir = document.elementFromPoint(e.clientX, e.clientY);
    var f = undir && undir.closest ? undir.closest('#uv-stig [data-uv]') : null;
    if ((!f || gerd(f) !== 'text') && S.valid && gerd(S.valid) === 'text') f = S.valid;
    if (!f || gerd(f) !== 'text' || f.querySelector('[data-uv]')) return;
    velja(f);
    S.ritar = f;
    try { f.contentEditable = 'plaintext-only'; } catch (x) { f.contentEditable = 'true'; }
    f.focus();
    var loka = function () { f.removeEventListener('blur', loka); f.removeAttribute('contenteditable'); S.ritar = null; festa(); teiknaVal(); teiknaSpjald(); };
    f.addEventListener('blur', loka);
  }

  // ── 4. Saga (afturkalla) og breytingalistinn ───────────────────────────────────────────────────────────────
  var bid = null;
  function festa() {
    var html = stig().innerHTML;
    if (S.sagaI >= 0 && S.saga[S.sagaI].html === html) { reikna(); return; }
    S.saga = S.saga.slice(0, S.sagaI + 1);
    S.saga.push({ html: html, k: S.valid ? S.valid.getAttribute('data-uv') : '', grunn: S.grunnEl ? S.grunnEl.innerHTML : '' });
    if (S.saga.length > 80) S.saga.shift();
    S.sagaI = S.saga.length - 1;
    clearTimeout(bid); bid = setTimeout(reikna, 120);
    takkar();
  }
  function flakka(d) {
    var i = S.sagaI + d;
    if (i < 0 || i >= S.saga.length) return;
    S.sagaI = i;
    var s = S.saga[i];
    stig().innerHTML = s.html;
    if (S.grunnEl && s.grunn) S.grunnEl.innerHTML = s.grunn;
    var el = null;
    if (s.k) stig().querySelectorAll('[data-uv]').forEach(function (x) { if (!el && x.getAttribute('data-uv') === s.k) el = x; });
    velja(el); reikna(); takkar();
  }
  function takkar() {
    $('uv-aftur').disabled = S.sagaI <= 0;
    $('uv-fram').disabled = S.sagaI >= S.saga.length - 1;
  }
  // Ekkert er vistað: breytingar sem ekki er búið að afrita hverfa við nýja frystingu. Spyrja áður en þeim er fargað.
  function farga() {
    var n = S.hamur === 'lifandi' ? 0 : fjoldi(S.ut);
    if (!n) return true;
    return window.confirm(n === 1
      ? 'Þú ert með 1 breytingu sem hverfur ef þú heldur áfram. Afritaðu listann fyrst ef þú vilt halda henni.\n\nHalda áfram?'
      : 'Þú ert með ' + n + ' breytingar sem hverfa ef þú heldur áfram. Afritaðu listann fyrst ef þú vilt halda þeim.\n\nHalda áfram?');
  }
  function fjoldi(ut) { return ut ? ut.breytt.length + ut.eytt.length + ut.ny.length + ut.afrit.length + ut.rod.length : 0; }
  function reikna() {
    if (!S.grunnur || !S.grunnEl || S.ritar) return;
    S.grunnur.html = vefja(S.grunnEl.innerHTML);
    try { S.ut = K.beraHtml(S.grunnur, vefja(stig().innerHTML)); }
    catch (e) { bod('Gat ekki reiknað breytingarnar: ' + e.message, 1); return; }
    teiknaLista();
  }
  function textiFyrirClaude() {
    if (!S.ut) return '';
    var g = S.grunnur, L = K.linurHtml(S.ut, g).slice(2);
    var timi = String(g.timi || '').slice(0, 16).replace('T', ' ');
    var haus = S.hamur === 'mynd'
      ? ['ÚTLITSVERK úr Útlitsvinnustofunni: límd skjámynd, ' + Math.round(S.W) + '×' + Math.round(S.H) + ' px (' + timi + ').', 'Bútarnir vísa í hnit á skjámyndinni. Sendu Claude sömu skjámynd með þessum lista.']
      : ['ÚTLITSVERK úr Útlitsvinnustofunni (' + location.host + ')', 'Síða: ' + g.slod + ' · ' + (S.rot ? 'svæði: ' + S.rot : 'allur glugginn') + ' · þema ' + (g.thema || 'óþekkt') + ' · gluggi ' + (g.gluggi ? g.gluggi.w : '?') + ' px · build ' + (g.build || '?') + ' · fryst ' + timi];
    if (S.hamur === 'mynd') L[L.length - 1] = '\nÞetta er skjámynd, ekki lifandi síða: finndu fyrst í kóðanum hvaða hlutur er á hverjum bút, og breyttu AÐEINS því sem hér er talið upp.';
    return haus.concat(L).join('\n');
  }
  function teiknaLista() {
    var ut = S.ut, n = fjoldi(ut), h = '';
    if (!n) h = '<p class="uv-tomt">Engar breytingar enn. Það sem þú breytir birtist hér, lína fyrir línu.</p>';
    else {
      ut.breytt.forEach(function (b) { h += '<div class="uv-br" data-k="' + esc(b.k) + '"><b>' + esc(b.heiti) + '</b><small>' + esc(b.src) + '</small><ul>' + b.atridi.map(function (a) { return '<li>' + esc(a.lysing) + '</li>'; }).join('') + '</ul></div>'; });
      ut.eytt.forEach(function (e) { h += '<div class="uv-br"><b>Eytt: ' + esc(e.heiti) + '</b><small>' + esc(e.src) + '</small></div>'; });
      ut.afrit.forEach(function (e) { h += '<div class="uv-br"><b>Afritað: ' + esc(e.heiti) + '</b><small>' + esc(e.src) + '</small></div>'; });
      ut.ny.forEach(function (e) { h += '<div class="uv-br"><b>Nýtt</b><small>' + esc(e.lysing) + '</small></div>'; });
      ut.rod.forEach(function (e) { h += '<div class="uv-br"><b>Röð breytt</b><small>í ' + esc(e.i) + '</small></div>'; });
    }
    $('uv-listi').innerHTML = h;
    $('uv-fjoldi').textContent = n ? String(n) : '0';
    $('uv-afrita').disabled = !n;
    $('uv-afrita').textContent = n ? 'Afrita fyrir Claude (' + n + ')' : 'Afrita fyrir Claude';
    $('uv-texti').value = n ? textiFyrirClaude() : '';
  }
  function afrita() {
    var t = textiFyrirClaude(); if (!t) return;
    var ta = $('uv-texti');
    var tokst = function () { bod('Afritað. Límdu þetta í spjallið við Claude: hann breytir aðeins þessum línum.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(tokst, function () { ta.focus(); ta.select(); bod('Veldu textann í reitnum og afritaðu hann (Ctrl+C).', 1); });
    else { ta.focus(); ta.select(); try { document.execCommand('copy'); tokst(); } catch (e) { bod('Veldu textann í reitnum og afritaðu hann.', 1); } }
  }

  // ── 5. Eiginleikaspjaldið ──────────────────────────────────────────────────────────────────────────────────
  function reitur(merki, inni) { return '<label class="uv-r"><span>' + merki + '</span>' + inni + '</label>'; }
  function teiknaSpjald() {
    var el = S.valid, sp = $('uv-spjald');
    if (!el) { sp.innerHTML = '<p class="uv-tomt">' + (S.hamur === 'lifandi' ? 'Opnaðu síðu og ýttu á Frysta. Þá brotnar hún í lausa ramma sem þú getur dregið og breytt.' : (S.hamur === 'mynd' ? 'Ýttu á Ramma inn og dragðu kassa utan um hlut á myndinni. Hann verður að lausum bút sem þú getur fært.' : 'Smelltu á hlut á myndinni til að velja hann.')) + '</p>'; teiknaLiti(); return; }
    var g = gerd(el), cs = getComputedStyle(el), k = el.getAttribute('data-uv'), src = el.getAttribute('data-uv-src') || '';
    var nafn = g === 'text' ? '„' + el.textContent.replace(/\s+/g, ' ').slice(0, 40) + '“' : (g === 'icon' ? 'Tákn' : (g === 'img' ? 'Mynd' : (g === 'butur' ? 'Bútur úr skjámynd' : 'Kassi')));
    var h = '<div class="uv-heiti"><b>' + esc(nafn) + '</b><small>' + esc(src) + '</small></div>';
    h += '<div class="uv-adg"><button type="button" data-a="foreldri" title="Velja kassann utan um">Foreldri</button><button type="button" data-a="afrit">Afrita</button><button type="button" data-a="fremst">Fremst</button><button type="button" data-a="aftast">Aftast</button><button type="button" data-a="eyda" class="haetta">Eyða</button></div>';
    if (g === 'text') {
      h += reitur('Texti', '<textarea data-e="texti" rows="2">' + esc(el.textContent) + '</textarea>');
      h += '<div class="uv-tvo">' + reitur('Leturstærð', '<input type="number" data-e="fs" min="6" max="200" step="1" value="' + Math.round(tala(cs.fontSize) * 10) / 10 + '">') +
        reitur('Þykkt', '<select data-e="fw">' + ['400', '500', '600', '700'].map(function (w) { return '<option' + (String(cs.fontWeight) === w ? ' selected' : '') + '>' + w + '</option>'; }).join('') + '</select>') + '</div>';
      h += reitur('Litur texta', '<span class="uv-lit"><input type="color" data-e="litur" value="' + hex(cs.color) + '"><input type="text" data-e="litur" value="' + esc(el.style.color || cs.color) + '"></span>');
    } else if (g === 'icon') {
      var fyrsti = el.getAttribute('stroke') && el.getAttribute('stroke') !== 'none' ? el.getAttribute('stroke') : (el.querySelector('[stroke]:not([stroke="none"])') || el).getAttribute('stroke') || cs.color;
      h += reitur('Litur tákns', '<span class="uv-lit"><input type="color" data-e="litur" value="' + hex(fyrsti) + '"><input type="text" data-e="litur" value="' + esc(fyrsti) + '"></span>');
    } else if (g !== 'butur') {
      h += reitur('Bakgrunnur', '<span class="uv-lit"><input type="color" data-e="bak" value="' + hex(cs.backgroundColor) + '"><input type="text" data-e="bak" value="' + esc(el.style.backgroundColor || cs.backgroundColor) + '"><button type="button" data-a="bakenginn">Enginn</button></span>');
      h += '<div class="uv-tvo">' + reitur('Horn', '<input type="number" data-e="horn" min="0" max="200" value="' + Math.round(tala(cs.borderTopLeftRadius)) + '">') +
        reitur('Rammi (px)', '<input type="number" data-e="rammib" min="0" max="20" value="' + Math.round(tala(cs.borderTopWidth)) + '">') + '</div>';
      h += reitur('Litur ramma', '<span class="uv-lit"><input type="color" data-e="rammil" value="' + hex(cs.borderTopColor) + '"><input type="text" data-e="rammil" value="' + esc(cs.borderTopColor) + '"></span>');
      var sk = (KERFI[S.kerfi] || {}).skuggar || [];
      h += reitur('Skuggi', '<select data-e="skuggi"><option value="">Óbreyttur</option><option value="none">Enginn</option>' + sk.map(function (s) { return '<option value="' + esc(s.v) + '">' + esc(s.n) + '</option>'; }).join('') + '</select>');
    }
    h += reitur('Gegnsæi', '<input type="range" data-e="gegn" min="5" max="100" value="' + Math.round(tala(cs.opacity) * 100) + '">');
    h += '<div class="uv-fjogur">' + reitur('X', '<input type="number" data-e="x" value="' + Math.round(tala(el.style.left)) + '">') + reitur('Y', '<input type="number" data-e="y" value="' + Math.round(tala(el.style.top)) + '">') +
      (g === 'text' || g === 'butur' ? '' : reitur('B', '<input type="number" data-e="b" min="1" value="' + Math.round(tala(el.style.width)) + '">') + reitur('H', '<input type="number" data-e="h" min="1" value="' + Math.round(tala(el.style.height)) + '">')) + '</div>';
    sp.innerHTML = h;
    S.mark = g === 'box' || g === 'img' ? 'bak' : (g === 'butur' ? '' : 'litur');
    teiknaLiti();
    void k;
  }
  function taknLitur(el, v) {
    [el].concat(Array.prototype.slice.call(el.querySelectorAll('*'))).forEach(function (n) {
      ['stroke', 'fill'].forEach(function (a) { var c = n.getAttribute(a); if (c && c !== 'none' && c !== 'transparent') n.setAttribute(a, v); });
    });
  }
  function setja(e, v) {
    var el = S.valid; if (!el) return;
    var g = gerd(el), cs = getComputedStyle(el);
    if (e === 'texti') el.textContent = v;
    else if (e === 'fs') { var ny = Math.max(6, tala(v)), gam = tala(cs.fontSize) || ny, lh = tala(el.style.lineHeight); el.style.fontSize = ny + 'px'; if (lh) el.style.lineHeight = Math.round(lh * ny / gam * 10) / 10 + 'px'; }
    else if (e === 'fw') el.style.fontWeight = v;
    else if (e === 'litur') { if (!K.U.litur(v)) return; if (g === 'icon') taknLitur(el, v); else el.style.color = v; }
    else if (e === 'bak') { if (!K.U.litur(v)) return; el.style.backgroundColor = v; if (cs.backgroundImage !== 'none') el.style.backgroundImage = 'none'; }
    else if (e === 'horn') el.style.borderRadius = Math.max(0, tala(v)) + 'px';
    else if (e === 'rammib' || e === 'rammil') {
      var b = e === 'rammib' ? Math.max(0, tala(v)) : tala(cs.borderTopWidth), l = e === 'rammil' ? v : cs.borderTopColor;
      if (e === 'rammil' && !K.U.litur(v)) return;
      if (e === 'rammil' && !b) b = 1;
      el.style.border = b ? b + 'px solid ' + l : 'none';
    }
    else if (e === 'skuggi') { if (v) el.style.boxShadow = v; }
    else if (e === 'gegn') el.style.opacity = String(Math.max(0.05, Math.min(1, tala(v) / 100)));
    else if (e === 'x') el.style.left = Math.round(tala(v)) + 'px';
    else if (e === 'y') el.style.top = Math.round(tala(v)) + 'px';
    else if (e === 'b') el.style.width = Math.max(1, Math.round(tala(v))) + 'px';
    else if (e === 'h') el.style.height = Math.max(1, Math.round(tala(v))) + 'px';
    teiknaVal();
  }
  function adgerd(a) {
    var el = S.valid; if (!el) return;
    var p = el.parentElement;
    if (a === 'foreldri') { var f = p ? p.closest('#uv-stig [data-uv]') : null; if (f && f.getAttribute('data-uv') !== '(strigi)') velja(f); else bod('Þessi hlutur liggur beint á myndinni; það er enginn kassi utan um hann.'); return; }
    if (a === 'eyda') { el.remove(); velja(null); festa(); return; }
    if (a === 'afrit') { var kl = el.cloneNode(true); kl.style.left = Math.round(tala(el.style.left) + 14) + 'px'; kl.style.top = Math.round(tala(el.style.top) + 14) + 'px'; p.insertBefore(kl, el.nextSibling); velja(kl); festa(); return; }
    if (a === 'fremst') { p.appendChild(el); festa(); teiknaVal(); return; }
    if (a === 'aftast') { p.insertBefore(el, p.firstElementChild); festa(); teiknaVal(); return; }
    if (a === 'bakenginn') { el.style.backgroundColor = 'transparent'; el.style.backgroundImage = 'none'; festa(); teiknaSpjald(); return; }
  }
  function teiknaLiti() {
    var kassi = $('uv-litir'), k = KERFI[S.kerfi];
    if (!k) { kassi.innerHTML = ''; return; }
    var h = '<div class="uv-litahaus"><select id="uv-kerfi">' + KERFI.map(function (x, i) { return '<option value="' + i + '"' + (i === S.kerfi ? ' selected' : '') + '>' + esc(x.nafn) + '</option>'; }).join('') + '</select>';
    if (S.valid && gerd(S.valid) === 'box') h += '<span class="uv-mark"><button type="button" data-m="bak" aria-pressed="' + (S.mark === 'bak') + '">Bakgrunnur</button><button type="button" data-m="rammil" aria-pressed="' + (S.mark === 'rammil') + '">Rammi</button></span>';
    h += '</div><div class="uv-flisar">' + k.litir.map(function (c) { return '<button type="button" class="uv-flis" data-lit="' + esc(c.v) + '" title="' + esc(c.n + ' · ' + c.v) + '" style="background:' + esc(c.v) + '"><span>' + esc(c.n) + '</span></button>'; }).join('') + '</div>';
    kassi.innerHTML = h;
  }

  // ── 6. Límd skjámynd: ramma inn búta ───────────────────────────────────────────────────────────────────────
  function takaMynd(blob) {
    if (!blob || !/^image\//.test(blob.type || '')) { bod('Þetta er ekki mynd.', 1); return; }
    if (!farga()) return;
    var url = URL.createObjectURL(blob), im = new Image();
    im.onload = function () {
      var w = im.naturalWidth, h = im.naturalHeight;
      S.mynd = { url: url, w: w, h: h, el: im, strigi: null }; S.rot = ''; S.rotEl = null;
      syna({ utgafa: 1, slod: 'límd skjámynd', timi: new Date().toISOString(), gluggi: { w: w, h: h, dpr: 1 }, thema: '', build: '', raetur: [], w: w, h: h, bakgrunnur: 'rgb(255, 255, 255)', letur: [], myndir: [], ath: [], fjoldi: 1,
        born: [{ k: 'mynd', g: 'img', src: 'skjámynd', si: -1, tag: 'img', x: 0, y: 0, w: w, h: h, st: {}, url: url, alt: 'skjámynd', born: [] }] }, true);
      S.reglur.push('.uv-skm{background-image:url(' + url + ')}');
      $('uv-reglur').textContent = S.reglur.join('\n');
      bod('Skjámyndin er komin. Ýttu á Ramma inn og dragðu kassa utan um hlut til að losa hann.');
    };
    im.onerror = function () { bod('Gat ekki lesið myndina.', 1); };
    im.src = url;
  }
  function medallitur(x, y, w, h) {
    try {
      var m = S.mynd;
      if (!m.strigi) { var c = document.createElement('canvas'); c.width = m.w; c.height = m.h; c.getContext('2d').drawImage(m.el, 0, 0); m.strigi = c.getContext('2d'); }
      // Miðgildi, ekki meðaltal: ljómi eða skuggi af hlutnum sjálfum má ekki lita fyllinguna.
      var R = [], G = [], B = [], d, i;
      var lesa = function (px, py, pw, ph) { px = Math.max(0, px); py = Math.max(0, py); pw = Math.min(pw, m.w - px); ph = Math.min(ph, m.h - py); if (pw < 1 || ph < 1) return; d = m.strigi.getImageData(px, py, pw, ph).data; for (i = 0; i < d.length; i += 4) { R.push(d[i]); G.push(d[i + 1]); B.push(d[i + 2]); } };
      lesa(x, y - 2, w, 2); lesa(x, y + h, w, 2); lesa(x - 2, y, 2, h); lesa(x + w, y, 2, h);
      var mid = function (a) { a.sort(function (p, q) { return p - q; }); return a[a.length >> 1]; };
      if (R.length) return 'rgb(' + mid(R) + ', ' + mid(G) + ', ' + mid(B) + ')';
    } catch (e) {}
    return 'rgb(255, 255, 255)';
  }
  function stadur(e) { var k = $('uv-kvardi').getBoundingClientRect(); return { x: Math.max(0, Math.min(S.W, (e.clientX - k.left) / S.z)), y: Math.max(0, Math.min(S.H, (e.clientY - k.top) / S.z)) }; }
  function byrjaRamma(e) {
    var p = stadur(e), d = document.createElement('div');
    d.className = 'uv-band';
    $('uv-yfir').appendChild(d);
    S.rb = { x0: p.x, y0: p.y, el: d, id: e.pointerId };
    try { $('uv-kvardi').setPointerCapture(e.pointerId); } catch (x) {}
    e.preventDefault();
  }
  function hreyfaRamma(e) {
    var p = stadur(e), b = S.rb, x = Math.min(b.x0, p.x), y = Math.min(b.y0, p.y), w = Math.abs(p.x - b.x0), h = Math.abs(p.y - b.y0);
    b.r = { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
    b.el.style.cssText = 'left:' + x * S.z + 'px;top:' + y * S.z + 'px;width:' + w * S.z + 'px;height:' + h * S.z + 'px';
  }
  function lokaRamma() {
    var b = S.rb; S.rb = null;
    try { $('uv-kvardi').releasePointerCapture(b.id); } catch (x) {}
    b.el.remove();
    S.ramma = false; $('uv-rammainn').setAttribute('aria-pressed', 'false'); $('uv-kvardi').classList.remove('rammar');
    var r = b.r; if (!r || r.w < 6 || r.h < 6) return;
    var nr = ++S.butar, src = 'skjámynd · bútur ' + nr + ' (' + r.x + ', ' + r.y + ', ' + r.w + '×' + r.h + ')';
    var stada = 'position: absolute; left: ' + r.x + 'px; top: ' + r.y + 'px; width: ' + r.w + 'px; height: ' + r.h + 'px; box-sizing: border-box; ';
    var html = '<div data-uv="plástur ' + nr + '" data-uv-src="' + esc(src) + '" style="' + stada + 'background-color: ' + medallitur(r.x, r.y, r.w, r.h) + '"></div>' +
      '<div data-uv="bútur ' + nr + '" data-uv-src="' + esc(src) + '" class="uv-skm" style="' + stada + 'background-position: -' + r.x + 'px -' + r.y + 'px; background-size: ' + S.mynd.w + 'px ' + S.mynd.h + 'px; background-repeat: no-repeat"></div>';
    // Búturinn fer BÆÐI á sviðið og í grunnlínuna: að ramma inn er ekki breyting, aðeins það sem gert er við bútinn á eftir.
    [rotin(), S.grunnEl.querySelector('[data-uv="(strigi)"]')].forEach(function (rt) { rt.insertAdjacentHTML('beforeend', html); jafnaStila(rt); });
    S.grunnur.rammar.push({ k: 'bútur ' + nr, g: 'img', src: src, fk: '(strigi)' }, { k: 'plástur ' + nr, g: 'box', src: src, fk: '(strigi)' });
    var el = rotin().lastElementChild;
    velja(el); festa();
    bod('Bútur ' + nr + ' er laus. Dragðu hann þangað sem hann á að vera.');
  }

  // ── 7. Aðdráttur og tengingar ──────────────────────────────────────────────────────────────────────────────
  function adr(z) {
    S.z = Math.max(0.1, Math.min(3, z));
    stig().style.transform = 'scale(' + S.z + ')';
    $('uv-kvardi').style.width = Math.ceil(S.W * S.z) + 'px';
    $('uv-kvardi').style.height = Math.ceil(S.H * S.z) + 'px';
    $('uv-adr').textContent = Math.round(S.z * 100) + '%';
    teiknaVal();
  }
  function passa() {
    if (!S.W) return;
    var h = $('uv-hylki');
    adr(Math.min(1, (h.clientWidth - 26) / S.W));
    // Lóðrétt skrunstika getur birst við fyrri stillinguna og mjókkað flötinn: mæla aftur.
    adr(Math.min(1, (h.clientWidth - 26) / S.W));
  }

  function tengja() {
    $('uv-form').addEventListener('submit', function (e) { e.preventDefault(); opna($('uv-slod').value); });
    $('uv-frysta').addEventListener('click', function () { benda(false); frysta(null); });
    $('uv-velja').addEventListener('click', function () { if (S.hamur !== 'lifandi') { if (!farga()) return; hamur('lifandi'); velja(null); } benda(!S.benda); });
    $('uv-staerra').addEventListener('click', staerra);
    $('uv-simi').addEventListener('click', function () { var a = this.getAttribute('aria-pressed') !== 'true'; this.setAttribute('aria-pressed', a ? 'true' : 'false'); document.body.setAttribute('data-breidd', a ? 'simi' : 'full'); bod(a ? 'Síðan er nú í símabreidd (390 px). Frysting tekur símaútlitið.' : 'Síðan er aftur í fullri breidd.'); });
    $('uv-lifandi').addEventListener('click', function () { if (!farga()) return; velja(null); hamur('lifandi'); bod('Síðan er lifandi aftur. Frysting á ný byrjar með hreint borð.'); teiknaSpjald(); });
    $('uv-lima').addEventListener('click', function () { $('uv-skra').click(); });
    $('uv-skra').addEventListener('change', function () { if (this.files && this.files[0]) takaMynd(this.files[0]); this.value = ''; });
    $('uv-rammainn').addEventListener('click', function () { S.ramma = !S.ramma; this.setAttribute('aria-pressed', S.ramma ? 'true' : 'false'); $('uv-kvardi').classList.toggle('rammar', S.ramma); if (S.ramma) { velja(null); bod('Dragðu kassa utan um hlutinn á myndinni.'); } });
    $('uv-aftur').addEventListener('click', function () { flakka(-1); });
    $('uv-fram').addEventListener('click', function () { flakka(1); });
    $('uv-minna').addEventListener('click', function () { S.passar = false; adr(S.z / 1.2); });
    $('uv-meira').addEventListener('click', function () { S.passar = false; adr(S.z * 1.2); });
    $('uv-passa').addEventListener('click', function () { S.passar = true; passa(); });
    $('uv-afrita').addEventListener('click', afrita);
    // Slóðarreiturinn fylgir því sem er í rammanum, líka þegar flett er inni í síðunni sjálfri.
    $('uv-ramma').addEventListener('load', function () { var b = barn(); if (!b) return; slodUrRamma(); try { b.win.addEventListener('hashchange', slodUrRamma); b.win.addEventListener('popstate', slodUrRamma); } catch (e) {} });
    window.addEventListener('resize', function () { if (S.passar) passa(); else teiknaVal(); });
    // Flöturinn breytist líka þegar skilaboðalínan eða spjaldið stækkar: þá á „Passa" að halda (scrollbar-gutter:stable ver gegn lykkju).
    if (window.ResizeObserver) new ResizeObserver(function () { if (S.passar && S.hamur !== 'lifandi') passa(); }).observe($('uv-hylki'));
    $('uv-hylki').addEventListener('scroll', teiknaVal);

    var kv = $('uv-kvardi');
    kv.addEventListener('pointerdown', nidur);
    kv.addEventListener('pointermove', hreyfa);
    kv.addEventListener('pointerup', upp);
    kv.addEventListener('pointercancel', upp);
    kv.addEventListener('dblclick', tvismellur);

    var sp = $('uv-spjald');
    sp.addEventListener('input', function (e) { var k = e.target.getAttribute('data-e'); if (!k) return; setja(k, e.target.value); if (k === 'litur' || k === 'bak' || k === 'rammil') { var sys = e.target.parentElement.querySelectorAll('[data-e="' + k + '"]'); for (var i = 0; i < sys.length; i++) if (sys[i] !== e.target) sys[i].value = sys[i].type === 'color' ? hex(e.target.value) : e.target.value; } });
    sp.addEventListener('change', function (e) { if (e.target.getAttribute('data-e')) { festa(); if (e.target.getAttribute('data-e') === 'skuggi') e.target.value = ''; } });
    sp.addEventListener('click', function (e) { var b = e.target.closest('[data-a]'); if (b) adgerd(b.getAttribute('data-a')); });
    $('uv-litir').addEventListener('change', function (e) { if (e.target.id === 'uv-kerfi') { S.kerfi = +e.target.value || 0; teiknaLiti(); if (S.valid && gerd(S.valid) === 'box') { var m = S.mark; teiknaSpjald(); S.mark = m; teiknaLiti(); } } });
    $('uv-litir').addEventListener('click', function (e) {
      var m = e.target.closest('[data-m]'); if (m) { S.mark = m.getAttribute('data-m'); teiknaLiti(); return; }
      var f = e.target.closest('[data-lit]'); if (!f) return;
      if (!S.valid) { bod('Veldu fyrst hlut á myndinni, svo lit.'); return; }
      if (gerd(S.valid) === 'butur') { bod('Bútur úr skjámynd er mynd og tekur ekki lit. Veldu fyllinguna sem varð eftir undir honum til að laga litinn á henni.'); return; }
      var mark = S.mark || 'litur';
      setja(mark, f.getAttribute('data-lit')); festa(); var mm = S.mark; teiknaSpjald(); S.mark = mm; teiknaLiti();
    });
    $('uv-listi').addEventListener('click', function (e) { var b = e.target.closest('[data-k]'); if (!b) return; var k = b.getAttribute('data-k'), el = null; stig().querySelectorAll('[data-uv]').forEach(function (x) { if (!el && x.getAttribute('data-uv') === k) el = x; }); if (el) { velja(el); el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); teiknaVal(); } });

    document.addEventListener('keydown', function (e) {
      var t = e.target, iReit = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
      if (S.ritar) { if (e.key === 'Escape') S.ritar.blur(); return; }
      if (iReit) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); flakka(e.shiftKey ? 1 : -1); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); flakka(1); return; }
      var el = S.valid; if (!el) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') { e.preventDefault(); adgerd('afrit'); return; }
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); adgerd('eyda'); return; }
      if (e.key === 'Escape') { var f = el.parentElement ? el.parentElement.closest('#uv-stig [data-uv]') : null; velja(f && f.getAttribute('data-uv') !== '(strigi)' ? f : null); return; }
      var d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (d) { e.preventDefault(); var n = e.shiftKey ? 10 : 1; el.style.left = Math.round(tala(el.style.left) + d[0] * n) + 'px'; el.style.top = Math.round(tala(el.style.top) + d[1] * n) + 'px'; teiknaVal(); clearTimeout(tengja.t); tengja.t = setTimeout(function () { festa(); teiknaSpjald(); }, 350); }
    });
    window.addEventListener('beforeunload', function (e) { if (S.hamur !== 'lifandi' && fjoldi(S.ut)) { e.preventDefault(); e.returnValue = ''; } });
    document.addEventListener('paste', function (e) {
      var it = (e.clipboardData && e.clipboardData.items) || [];
      for (var i = 0; i < it.length; i++) if (it[i].kind === 'file' && /^image\//.test(it[i].type)) { e.preventDefault(); takaMynd(it[i].getAsFile()); return; }
    });
    ['dragover', 'drop'].forEach(function (n) { document.addEventListener(n, function (e) { if (!e.dataTransfer || !e.dataTransfer.types || Array.prototype.indexOf.call(e.dataTransfer.types, 'Files') < 0) return; e.preventDefault(); if (n === 'drop' && e.dataTransfer.files[0]) takaMynd(e.dataTransfer.files[0]); }); });
  }

  function raesa() {
    if (!K) { document.body.textContent = 'Kjarni Útlitsvélarinnar hlóðst ekki (js/utlitsvel/kjarni.js).'; return; }
    hamur('lifandi');
    tengja(); takkar(); teiknaSpjald(); teiknaLista();
    var q = new URLSearchParams(location.search).get('slod');
    opna(q || CFG.sjalfgefin || '/');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', raesa); else raesa();
  window.Utlitsvinnustofa = { stada: S, textiFyrirClaude: textiFyrirClaude, frysta: frysta, opna: opna };
})();
