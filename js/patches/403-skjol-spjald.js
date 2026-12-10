/* === 403 · Skjöl & viðhengi — spjaldið úr hönnuninni (23.09.2026) ===
 *
 * Hönnun B af Design-striganum (samþykkt 23.09): málmhaus með talningu „N skjöl vantar" og stiku
 * Komin · Í vinnslu · Vantar; ársplötur; samningsröð; hvert ár sem málmband með þremur
 * þjónustuspjöldum (málmhaus: tákn · nafn · brot · stimpill · Senda · ⋯); tvær skjalalínur
 * (Skýrsla / Reikningur) með skjalinu sjálfu sem opnunartakka, stöðuplötu og ⋯; skil fyrir
 * skjal sem vantar; Önnur viðhengi og Hreyfingar sem kaflar.
 *
 * ENGIN GÖGN ERU SÓTT HÉR OG ENGIN HANDLER SKRIFAÐUR: 199 teiknar spjaldið eins og áður og þessi
 * patch RAÐAR úttaki þess upp á nýtt. Hver einasti upprunalegi hnappur, hlekkur, reitur og
 * gátreitur er FÆRÐUR (aldrei klónaður, aldrei fjarlægður) inn í nýja uppröðun — 199 hlustar á
 * section-inu (wire) og document, svo tengingarnar halda. Það sem hönnunin felur í ⋯ er sett
 * inn í valmyndina sem sýnilegur liður sem SMELLIR á upprunalega hnappinn (sem stendur inni í
 * liðnum, ósýnilegur en í DOM). Það sem uppröðunin þekkir ekki fer óbreytt í „Annað" neðst —
 * ekkert er falið án staðgengils.
 *
 * Öryggisnet: fyrir og eftir hverja uppröðun eru gagnvirku hnútarnir taldir (button, a[href],
 * input, select, textarea). Fækki þeim er uppröðunin dregin til baka (199 endurteiknar) og villa
 * skráð í console — spjaldið birtist þá eins og 199 skilar því.
 *
 * Endurteikningar: 199 skrifar section.innerHTML við hverja render (og eftir customer-doc-written,
 * visibilitychange, MutationObserver á #companies-main). Uppröðunin keyrir aftur í hvert sinn sem
 * .b403-root vantar en .sk-yrwrap er komið (Hleð… ástandið er látið í friði).
 *
 * Gildissvið: Brunastál (frosið), tölva. Sími/app (338/356) fá 199 eins og áður.
 */
(function () {
  if (window.__skjol403) return;
  window.__skjol403 = true;

  var MONO = '"JetBrains Mono",ui-monospace,monospace';
  var SANS = '"IBM Plex Sans",system-ui,-apple-system,sans-serif';
  var DISPLAY = '"Playfair Display",Georgia,serif';
  var METAL = 'radial-gradient(90% 80% at 12% 0%,rgba(148,163,184,.16) 0%,rgba(15,23,42,0) 60%),radial-gradient(70% 70% at 92% 100%,rgba(59,130,246,.08) 0%,transparent 65%),linear-gradient(180deg,#121621 0%,#0b0e15 58%,#080a0f 100%)';
  var METAL_BTN = 'linear-gradient(180deg,#3d4048 0%,#1c1e23 100%)';
  var SILVER = 'linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%)';
  var PLATE_IMG = 'linear-gradient(180deg,#e8ebf0 0%,#dce1e8 100%)';
  var INNER_IMG = 'linear-gradient(180deg,rgba(255,255,255,.9),rgba(20,30,60,.05))';
  var SAEKJA = 'linear-gradient(145deg,#010d05 0%,#06331a 20%,#0e5a2e 43%,#16783f 53%,#073a1d 74%,#010f06 100%)';
  var BSTAL = 'linear-gradient(145deg,#0d0102 0%,#380506 20%,#6c0d10 43%,#971515 53%,#420607 74%,#100102 100%)';
  var GULL = 'linear-gradient(145deg,#171001 0%,#3d2b05 20%,#8a6410 43%,#d3ab4e 53%,#5a3f07 74%,#171001 100%)';
  var RIVET = 'radial-gradient(circle at 35% 30%,#f4f6f8 0%,#aab1bb 40%,#3b3f46 100%)';

  var MANUDIR = ['janúar', 'febrúar', 'mars', 'apríl', 'maí', 'júní', 'júlí', 'ágúst', 'september', 'október', 'nóvember', 'desember'];
  var MAN_STUTT = ['jan', 'feb', 'mar', 'apr', 'maí', 'jún', 'júl', 'ágú', 'sep', 'okt', 'nóv', 'des'];

  // ── tákn (inline stroke-SVG, sama sett og hönnunin) ──
  function svg(d, w, sz) {
    return '<svg width="' + (sz || 16) + '" height="' + (sz || 16) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (w || 2) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  }
  var ICON = {
    dots: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
    doc: svg('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h6"/>'),
    inv: svg('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'),
    samn: svg('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M8 17c1-2 2-2 3 0s2 2 3 0"/>', 2, 18),
    plus: svg('<path d="M12 5v14M5 12h14"/>', 2.5, 14),
    send: svg('<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/>'),
    open: svg('<path d="M14 4h6v6"/><path d="M20 4 10 14"/><path d="M18 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6"/>'),
    trash: svg('<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/>'),
    cal: svg('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/>', 2, 14),
    pen: svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>', 2, 13),
    ext: svg('<rect x="8" y="7" width="8" height="14" rx="3"/><path d="M12 7V4M9 4h6"/><path d="M8 10 4 8"/>', 2, 18),
    flame: svg('<path d="M12 22c4 0 7-3 7-7 0-3-2-5-3-7-1 2-2 3-3 3 0-3-1-6-3-8 0 4-5 6-5 12 0 4 3 7 7 7z"/>', 2, 18),
    drop: svg('<path d="M12 3v4M8 7h8"/><path d="M12 7c-4 4-6 7-6 10a6 6 0 0 0 12 0c0-3-2-6-6-10z"/>', 2, 18),
    down: svg('<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M4 19h16"/>'),
    check: svg('<path d="m5 12 5 5L20 7"/>', 3, 14)
  };

  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function txt(e) { return String((e && e.textContent) || '').replace(/\s+/g, ' ').trim(); }
  function stripEmoji(s) { return String(s || '').replace(/[\u{1F000}-\u{1FAFF}\u{2300}-\u{23FF}\u{2600}-\u{27BF}✅❌️]/gu, '').replace(/^[\s·]+|[\s·]+$/g, '').trim(); }
  // Skjala-chippin bera emoji-tákn fremst (📄 🧯 🧾 📑) — hönnunin sýnir SVG-tákn í staðinn. Textahnútur einn, handlerar lesa attribút.
  function deEmoji(k) { if (k && k.classList && k.classList.contains('sk-doc') && !k.children.length) k.textContent = stripEmoji(txt(k)); return k; }
  function svcIcon(label) {
    var l = String(label || '').toLowerCase();
    if (/brunakerfi/.test(l)) return ICON.flame;
    if (/sl(ö|o)kkvikerfi/.test(l)) return ICON.drop;
    if (/úðakerfi/.test(l)) return ICON.drop;   // 03.12.2026: vatnsúðakerfi (199 KERFI_NY)
    return ICON.ext;
  }
  function interactive(root) { return root.querySelectorAll('button,a[href],input,select,textarea,[data-pick],[data-att],[data-deldoc],[data-del],[data-invopen],[data-filled],[data-dfc],[data-month-edit],[data-add-yr-svc],[data-open-bkc],[data-open-slk],[data-link-sel],[data-link-peek],[data-link-save],.sk-doc.rep.miss').length; }

  // ⋯ valmynd: liðir eru sýnilegir takkar sem smella á upprunalega hnútinn (sem situr inni í liðnum).
  function menuButton(items, label) {
    var wrap = el('span', 'b403-vm');
    var btn = el('button', 'b403-meira', ICON.dots);
    btn.type = 'button'; btn.setAttribute('aria-haspopup', 'menu'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-label', label || 'Fleiri aðgerðir'); btn.title = label || 'Fleiri aðgerðir';
    var menu = el('div', 'b403-menu'); menu.setAttribute('role', 'menu'); menu.hidden = true;
    items.forEach(function (it) {
      if (it === 'skil') { menu.appendChild(el('div', 'b403-skil')); return; }
      var mi = el('button', 'b403-mi' + (it.danger ? ' eyda' : ''));
      mi.type = 'button'; mi.setAttribute('role', 'menuitem');
      // 25.09.2026 (Agnar: „I need to be able to se what I am Deleting"): valmyndin sagði
      // aðeins „Eyða viðhengi" / „Eyða skráningu". Á línu með tveimur skjölum var ómögulegt
      // að vita HVORU yrði eytt. Nafnið var þegar lesið í `it.name` — það var bara aldrei sýnt.
      // hakið/táknin fremst á flísinni („✓Hótel …") eru staða, ekki hluti af heitinu
      var hreint = it.name ? String(it.name).replace(/^[\s✓✔✕✖×·•–—]+/, '').trim() : '';
      var nafn = hreint ? hreint.replace(/[&<>"]/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }) : '';
      mi.innerHTML = (it.icon || '') + '<span class="b403-mi-texti">' + it.label +
        (nafn ? '<small class="b403-mi-nafn">' + nafn + '</small>' : '') + '</span>';
      if (hreint) mi.title = it.label + ' — ' + hreint;   // fullt heiti við yfirsvif
      if (it.run) {   // liður sem keyrir fall — ársstaðan býr á .sk-pill í ársröðinni, sem má ekki flytja inn í liðinn
        mi.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); closeAll(); try { it.run(); } catch (e) { console.warn('[403] liður', e); } });
        menu.appendChild(mi); return;
      }
      var orig = it.orig; orig.classList.add('b403-orig'); mi.appendChild(orig);
      mi.addEventListener('click', function (ev) {
        // Gervi-smellurinn á orig bólar upp GEGNUM þennan lið — hann má aldrei stöðva, annars nær hann
        // ekki upp í hlustara 199 (section) — það var villan sem lét Þjónustusíða/Eyða/Bæta við ekkert gera.
        if (orig === ev.target || orig.contains(ev.target)) return;
        ev.preventDefault(); ev.stopPropagation(); closeAll();
        orig.click();
      });
      menu.appendChild(mi);
    });
    wrap.appendChild(btn); wrap.appendChild(menu);
    btn.addEventListener('click', function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      var open = !menu.hidden; closeAll();
      if (!open) { menu.hidden = false; btn.setAttribute('aria-expanded', 'true'); btn.classList.add('opin'); placeMenu(btn, menu); }
    });
    return wrap;
  }
  function placeMenu(btn, menu) {
    var r = btn.getBoundingClientRect();
    menu.style.top = (r.bottom + 4) + 'px';
    var left = r.right - menu.offsetWidth; if (left < 8) left = 8;
    menu.style.left = left + 'px';
    if (r.bottom + 4 + menu.offsetHeight > window.innerHeight - 8) menu.style.top = Math.max(8, r.top - 4 - menu.offsetHeight) + 'px';
  }
  function closeAll() {
    document.querySelectorAll('.b403-menu:not([hidden])').forEach(function (m) { m.hidden = true; });
    document.querySelectorAll('.b403-meira.opin').forEach(function (b) { b.classList.remove('opin'); b.setAttribute('aria-expanded', 'false'); });
  }
  document.addEventListener('click', function (e) { if (!e.target.closest || !e.target.closest('.b403-vm')) closeAll(); }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAll(); });
  window.addEventListener('scroll', closeAll, true);

  // „+ skýrsla" / „vantar reikning" / „＋" → skýr sögn; handlerinn les data-kind/data-year, ekki textann.
  function addLabel(b) {
    var k = b.getAttribute('data-kind') || '';
    b.textContent = k === 'skyrsla' ? 'Bæta við skýrslu' : k === 'reikningur' ? 'Bæta við reikningi' : k === 'samningur' ? 'Bæta við samningi' : 'Bæta við skjali';
  }
  // Chipp með .sk-doc.prog ber GULA stílinn bæði um raunverulega vinnslu og um tómið
  // ('engin skýrsla enn', 'enginn reikningur'). Textinn sker úr.
  function _vinnsluChip(rot) { var e = rot && rot.querySelector('.sk-doc.prog'); return (e && !/engin|enginn|vantar/i.test(e.textContent || '')) ? e : null; }
  function _erVinnsla(rot) { return !!_vinnsluChip(rot); }
  function plata(text, state) { return el('span', 'b403-plata ' + (state || ''), '<i aria-hidden="true"></i>' + text); }

  // ── ein skjalalína (Skýrsla / Reikningur) úr .sk-svc-row ──
  function composeRow(row, labelText) {
    var line = el('div', 'b403-rod');
    var lbl = el('span', 'b403-lbl', labelText); line.appendChild(lbl);
    line.classList.add(/reikn/i.test(labelText) ? 'b403-rod-inv' : 'b403-rod-rep');   // 24.09: táknið fyrir framan merkið (spjald B)
    var val = el('span', 'b403-val'); line.appendChild(val);
    var hasDoc = !!row.querySelector('.sk-dot.ok');
    // 30.09.2026: `.sk-doc.prog` er gulur stíll sem 199 notar BÆÐI um raunverulega
    // vinnslu OG um tómið („engin skýrsla enn", „enginn reikningur"). Að lesa klasann
    // einan gerði hvert tómt ár að „Í vinnslu" — líka eldri ár. Nú ræður TEXTINN:
    // chipp sem segir „engin/enginn/vantar" er skortur, ekki vinnsla. Stíllinn er
    // óbreyttur; aðeins stöðuplatan hættir að lofa vinnu sem er ekki hafin.
    var _progEl = _vinnsluChip(row);
    var prog = _progEl;
    var adds = [], menuItems = [], stateTxt = null, stateCls = '';
    // Skjölin: hvert .sk-att-wrap = eitt skjal með ✓ (valkvætt), chippi og ✕.
    Array.prototype.slice.call(row.children).forEach(function (c) {
      if (c.classList.contains('sk-dot') || c.classList.contains('sk-svc-tag')) return;
      if (c.classList.contains('sk-att-wrap')) {
        var sk = el('span', 'b403-skjal');
        Array.prototype.slice.call(c.children).forEach(function (k) {
          if (k.classList.contains('sk-att-x')) {
            var isAtt = k.hasAttribute('data-del');
            menuItems.push({ label: isAtt ? 'Eyða viðhengi' : 'Eyða skráningu', icon: ICON.trash, orig: k, danger: true, name: txt(sk) });
          } else sk.appendChild(deEmoji(k));
        });
        val.appendChild(sk);
        return;
      }
      if (c.classList.contains('sk-doc') && c.classList.contains('add')) { addLabel(c); adds.push(c); return; }
      if (c.classList.contains('sk-doc') && c.classList.contains('prog')) { val.appendChild(deEmoji(c)); return; }
      if (c.classList.contains('sk-add')) { c.textContent = stripEmoji(txt(c)); val.appendChild(c); return; }
      if (c.classList.contains('sk-svc-pay')) { var _drog403 = /DRÖG/.test(txt(c));   /* 03.12.2026: reikningsdrög þjónustukerfis (199 KERFI_NY) — hvorki greidd né ógreidd */ stateTxt = _drog403 ? 'Drög' : (/Greitt/.test(txt(c)) && !/Ó/.test(txt(c)) ? 'Greiddur' : 'Ógreiddur'); stateCls = _drog403 ? 'vnsl' : (/Ógreitt/.test(txt(c)) ? 'vantar' : 'ok'); c.classList.add('b403-hidden-orig'); val.appendChild(c); return; }
      if (c.classList.contains('sk-svc-amt')) { c.classList.add('b403-upph'); line.appendChild(c); return; }
      val.appendChild(c); // .sk-doc.prog, .sk-add (Opna skoðun), .sk-link-wrap, annað
    });
    // Skil fyrir skjal sem vantar: takkinn sjálfur er skilið (engin fela, enginn staðgengill).
    if (!hasDoc && !prog && adds.length) {
      line.classList.add('slot');
      adds.forEach(function (a) { a.classList.add('b403-slot-btn'); val.appendChild(a); });
      adds = [];
    }
    adds.forEach(function (a) { menuItems.unshift({ label: 'Bæta við skjali', icon: ICON.plus, orig: a }); });
    // Stöðuplata
    if (!stateTxt) { if (hasDoc) { stateTxt = 'Komin'; stateCls = 'ok'; } else if (prog) { stateTxt = 'Í vinnslu'; stateCls = 'vnsl'; } else { stateTxt = 'Vantar'; stateCls = 'vantar'; } }
    line.appendChild(plata(stateTxt, stateCls));
    if (menuItems.length) line.appendChild(menuButton(menuItems, 'Fleiri aðgerðir fyrir ' + labelText.toLowerCase()));
    return { line: line, hasDoc: hasDoc, prog: !!prog };
  }

  // ── þjónustuspjald úr .sk-svc-card ──
  function composeCard(card) {
    var hd = card.querySelector('.sk-svc-hd');
    var label = txt(hd && hd.querySelector('b'));
    var out = el('article', 'b403-spjald');
    if (card.classList.contains('sk-svc-empty')) {
      out.classList.add('tomt');
      var h0 = el('div', 'b403-nafn', svcIcon(label)); h0.appendChild(el('h3', '', label));
      var ws0 = hd && hd.querySelector('.sk-svc-ws'); if (ws0) { ws0.classList.add('b403-btn-malmur'); h0.appendChild(ws0); }
      out.appendChild(h0);
      var r0 = card.querySelector('.sk-svc-row');
      var body0 = el('div', 'b403-body');
      var l0 = el('div', 'b403-rod slot');
      var t0 = el('span', 'b403-val');
      if (r0) Array.prototype.slice.call(r0.childNodes).forEach(function (n) { if (n.nodeType === 3) { var t = txt(n); if (t) t0.appendChild(el('span', 'b403-tomt-txt', t.charAt(0).toUpperCase() + t.slice(1))); } else if (n.classList && n.classList.contains('sk-doc') && n.classList.contains('add')) { n.classList.add('b403-slot-btn'); addLabel(n); t0.appendChild(n); } else t0.appendChild(n); });
      l0.appendChild(t0); body0.appendChild(l0); out.appendChild(body0);
      return out;
    }
    var head = el('div', 'b403-nafn', svcIcon(label));
    head.appendChild(el('h3', '', label));
    var rows = Array.prototype.slice.call(card.querySelectorAll(':scope > .sk-svc-row'));
    var body = el('div', 'b403-body');
    var okN = 0;
    rows.forEach(function (r) {
      var tag = r.querySelector('.sk-svc-tag');
      var lt = tag ? txt(tag) : 'Skjal';
      lt = lt.charAt(0).toUpperCase() + lt.slice(1);
      var res = composeRow(r, lt);
      if (res.hasDoc) okN++;
      if (tag) { tag.classList.add('b403-orig-tag'); res.line.appendChild(tag); }
      body.appendChild(res.line);
    });
    var frac = el('span', 'b403-frac', okN + '<span>/' + rows.length + '</span>');
    head.appendChild(frac);
    var st = hd && hd.querySelector('.sk-svc-st');
    var stCls = st ? (st.classList.contains('ok') ? 'ok' : st.classList.contains('part') ? 'vantar' : 'vnsl') : 'vnsl';
    var stTxt = stCls === 'ok' ? 'Komið' : stCls === 'vantar' ? 'Vantar' : 'Í vinnslu';
    var stamp = el('span', 'b403-stimpill ' + stCls, '<i aria-hidden="true"></i>' + stTxt);
    if (st) { st.classList.add('b403-orig-st'); stamp.appendChild(st); }
    head.appendChild(stamp);
    var send = hd && hd.querySelector('.sk-svc-send');
    if (send) { send.classList.add('b403-senda'); send.innerHTML = ICON.send + 'Senda'; head.appendChild(send); }
    var items = [];
    var ws = hd && hd.querySelector('.sk-svc-ws'); if (ws) items.push({ label: 'Opna þjónustusíðu', icon: ICON.open, orig: ws });
    if (items.length) head.appendChild(menuButton(items, 'Fleiri aðgerðir fyrir ' + label));
    // Allt annað sem stóð í hausnum og var ekki þekkt → sýnilegt í hausnum áfram.
    if (hd) Array.prototype.slice.call(hd.children).forEach(function (k) { if (k.tagName !== 'B' && !k.classList.contains('b403-orig-st')) head.appendChild(k); });
    out.appendChild(head); out.appendChild(body);
    // Leifar í spjaldinu (óþekktar línur) → sýnilegar neðst í spjaldinu.
    Array.prototype.slice.call(card.children).forEach(function (k) { if (k !== hd && k.querySelector && interactive(k) > 0) { k.classList.add('b403-leif'); body.appendChild(k); } });
    return { el: out, okN: okN, n: rows.length, prog: !!card.querySelector('.sk-doc.prog') };
  }

  // ── samningsreitur úr .sk-samn-card ──
  function composeSamn(card) {
    var cell = el('div', 'b403-samn', ICON.samn);
    var b = card.querySelector('b'); var name = txt(b).replace(/^Samningur\s*[—–-]\s*/, '');
    cell.appendChild(el('span', 'b403-samn-nafn', 'Samningur <span class="lys">· ' + name + '</span>'));
    var h = el('span', 'b403-samn-h'); cell.appendChild(h);
    var items = [], adds = [];
    Array.prototype.slice.call(card.children).forEach(function (c) {
      if (c === b) return;
      if (c.classList.contains('sk-att-wrap')) {
        var sk = el('span', 'b403-skjal');
        Array.prototype.slice.call(c.children).forEach(function (k) {
          if (k.classList.contains('sk-att-x')) items.push({ label: k.hasAttribute('data-del') ? 'Eyða viðhengi' : 'Eyða skráningu', icon: ICON.trash, orig: k, danger: true });
          else if (k.classList.contains('sk-att-kind')) items.unshift({ label: 'Tegund skjals: ' + txt(k).replace(/\s*▾\s*$/, ''), icon: ICON.doc, orig: k });
          else sk.appendChild(deEmoji(k));
        });
        h.appendChild(sk); return;
      }
      if (c.classList.contains('sk-doc') && c.classList.contains('add')) { adds.push(c); return; }
      if (c.classList.contains('sk-samn-yrs')) { c.classList.add('b403-yrs'); h.appendChild(c); return; }
      if (c.classList.contains('sk-samn-pill')) {
        var cls = c.classList.contains('gildi') ? 'ok' : c.classList.contains('utrunn') ? 'gull' : 'vantar';
        var p = plata(txt(c).replace(/^Í GILDI$/i, 'Í gildi').replace(/^VANTAR$/i, 'Vantar').replace(/^ÚTRUNNINN/i, 'Útrunninn'), cls);
        c.classList.add('b403-hidden-orig'); p.appendChild(c); h.appendChild(p); return;
      }
      h.appendChild(c);
    });
    var hasDoc = !!h.querySelector('.b403-skjal');
    if (!hasDoc && adds.length) { adds.forEach(function (a) { a.classList.add('b403-btn-litill'); a.innerHTML = ICON.plus + 'Samningur'; h.appendChild(a); }); adds = []; }
    adds.forEach(addLabel);
    adds.forEach(function (a) { items.unshift({ label: 'Bæta við samningi', icon: ICON.plus, orig: a }); });
    if (items.length) h.appendChild(menuButton(items, 'Fleiri aðgerðir fyrir samning'));
    return cell;
  }

  function kafli(title, extras) {
    var k = el('div', 'b403-kafli');
    k.appendChild(el('span', 'b403-kafli-t', title));
    (extras || []).forEach(function (x) { k.appendChild(x); });
    return k;
  }

  // ── uppröðunin ──
  function compose(section) {
    if (section.querySelector('.b403-root')) return;
    if (!section.querySelector('.sk-yrwrap')) return; // Hleð… eða villa — 199 ræður
    var before = interactive(section);
    var originals = Array.prototype.slice.call(section.children);
    var root = el('div', 'b403-root');

    // Talning úr spjöldunum (aðeins ár með þjónustu)
    var komin = 0, vnsl = 0, vantar = 0;
    section.querySelectorAll('.sk-svc-card:not(.sk-svc-empty) .sk-svc-row').forEach(function (r) {
      // 30.09.2026: sama regla og í stöðuplötunni (lína ~158) — TEXTINN ræður, ekki klasinn.
      // Áður taldist hvert tómt ár með í 'Í vinnslu' og samantektin laug jafnt og plöturnar.
      if (r.querySelector('.sk-dot.ok')) komin++; else if (_erVinnsla(r)) vnsl++; else vantar++;
    });
    var alls = komin + vnsl + vantar;

    // ── haus ──
    var head = el('header', 'b403-haus');
    head.innerHTML = '<span class="b403-hnod tl"></span><span class="b403-hnod tr"></span><span class="b403-hnod bl"></span><span class="b403-hnod br"></span>';
    var hl = el('div', 'b403-haus-v');
    hl.appendChild(el('div', 'b403-titill', '<i class="b403-led"></i>Skjöl og viðhengi'));
    hl.appendChild(el('div', 'b403-talning', '<span class="tala">' + vantar + '</span><span class="tlabel">' + (vantar === 1 ? 'skjal vantar' : 'skjöl vantar') + '</span>'));
    if (alls) {
      hl.appendChild(el('div', 'b403-stika', '<i style="flex:' + komin + ';background:linear-gradient(150deg,#1f9d57,#0a4a26)"></i><i style="flex:' + vnsl + ';background:linear-gradient(150deg,#4f74dc,#16306f)"></i><i style="flex:' + vantar + ';background:linear-gradient(150deg,#e25555,#a01818)"></i>'));
      hl.appendChild(el('div', 'b403-skyring', '<span><i style="background:#7fe0a8"></i>Komin <b>' + komin + '</b></span><span><i style="background:#9fd0ff"></i>Í vinnslu <b>' + vnsl + '</b></span><span><i style="background:#ff9d95"></i>Vantar <b>' + vantar + '</b></span><span class="dauf">· ' + alls + ' skjöl</span>'));
    }
    var hr = el('div', 'b403-haus-h');
    // 06.10.2026 (Agnar: „takkinn var alltaf þarna, og fínt að geta valið mánuðinn þarna sem birtist síðan á
    // Ársskoðunar síðunni"): 01.10 varð 📅-pillan (199 SOURCE SWITCH) að blýantstákni uppi í hausnum og hvarf Agnari.
    // Hún fer aftur í „Staða eftir ári"-röðina, við hlið ártalanna, með mánuðinn sýnilegan — sjá ársröðina neðar.
    var month = section.querySelector('.sk-month-pill');
    if (month) {
      var mt = stripEmoji(txt(month)); var mi = MAN_STUTT.indexOf(mt.toLowerCase());
      var tomur = month.classList.contains('empty') || mi < 0;
      month.classList.add('b403-manudur');
      month.innerHTML = ICON.cal + '<span class="mlabel">Skoðun</span><b>' + (mi >= 0 ? MANUDIR[mi] : (tomur ? 'mánuður?' : mt)) + '</b>' + ICON.pen;
    }
    var takkar = el('div', 'b403-takkar');
    var mail = section.querySelector('.sk-mailpref'); if (mail) { mail.classList.add('b403-chip-rofi'); takkar.appendChild(mail); }
    var add = section.querySelector('.sk-h .sk-add-btn'); if (add) { add.classList.add('b403-btn-raudur'); add.innerHTML = ICON.plus + 'Viðhengi'; takkar.appendChild(add); }
    hr.appendChild(takkar);
    /* 30.11.2026 (Agnar: „það má færa staða eftir ári, þjónustusamningana og allt þar upp í dekkri reitinn,
       raða því fallega upp þar"): hausinn er núna dálkur — efsta röðin óbreytt (titill + talning vinstra megin,
       takkarnir hægra megin), og undir henni, innan sama dökka reits, ársröðin og samningarnir.
       Silfurplöturnar og hvítu samningsspjöldin voru þegar gerð fyrir málm, svo þau flytjast óbreytt;
       aðeins merkimiðarnir (.b403-merki) þurftu ljósan lit, sbr. CSS neðar. */
    var htop = el('div', 'b403-haus-top');
    // 08.12.2026 (Agnar: „ennþá of mikið autt svæði … þétt betur"): takkarnir + ársröðin fara í hægri dálk
    // sem fyllir auða svæðið hægra megin; yfirlitið (talning + stika + skýring) stendur vinstra megin.
    var hrw = el('div', 'b403-haus-rw');
    hrw.appendChild(hr);
    htop.appendChild(hl); htop.appendChild(hrw);
    head.appendChild(htop);
    root.appendChild(head);

    var stal = el('div', 'b403-stal');

    // ── ársröð ──
    var arrod = el('div', 'b403-arrod', '<span class="b403-merki">Staða eftir ári</span>');
    section.querySelectorAll('.sk-pill[data-yr]').forEach(function (p) {
      p.classList.add('b403-arplata');
      var y = p.getAttribute('data-yr'); var full = y && y.length === 2 ? '20' + y : y;
      var ledCls = p.classList.contains('ok') ? 'ok' : p.classList.contains('gap') ? 'gull' : p.classList.contains('claude') ? 'vnsl' : 'stal';
      p.innerHTML = '<i class="led ' + ledCls + '"></i>' + full;
      if (p.classList.contains('now')) p.classList.add('nuna');
      arrod.appendChild(p);
    });
    var addYr = section.querySelector('[data-add-yr-svc]'); if (addYr) { addYr.classList.add('b403-btn-litill'); addYr.innerHTML = ICON.plus + 'Ár / þjónusta'; arrod.appendChild(addYr); }
    if (month) arrod.appendChild(month);   // skoðunarmánuðurinn — sami takki og áður (199 vistar í arsskodun_customers)
    var yrAdd = section.querySelector('.sk-yr-add'); var sub = yrAdd && yrAdd.querySelector('.sk-sub');
    hrw.appendChild(arrod);   // 08.12.2026: ársröðin fer í hægra hornið við hlið yfirlitsins (var head.appendChild)

    // ── samningar ──
    var samnGrid = section.querySelector('.sk-samn-grid');
    if (samnGrid) {
      var samn = el('div', 'b403-samn-rod');
      Array.prototype.slice.call(samnGrid.querySelectorAll('.sk-samn-card')).forEach(function (c) { samn.appendChild(composeSamn(c)); });
      head.appendChild(samn);   // 30.11.2026: samningarnir líka
    }
    if (sub) { sub.classList.add('b403-hint', 'b403-hint-bottom'); head.appendChild(sub); }   // 08.12.2026: hjálpartextinn daufur, neðst í hausnum

    // ── árin ──
    section.querySelectorAll('.sk-yrblock').forEach(function (blk) {
      var lab = blk.querySelector('.sk-yr-label');
      var cards = Array.prototype.slice.call(blk.querySelectorAll(':scope > .sk-svc-grid > .sk-svc-card'));
      var grid = el('div', 'b403-rod3');
      var ok = 0, n = 0, nSvc = 0;
      cards.forEach(function (c) {
        var r = composeCard(c);
        if (r.el) { grid.appendChild(r.el); } else { grid.appendChild(r); }
        if (r.okN != null) { ok += r.okN; n += r.n; nSvc++; }
      });
      var band = el('div', 'b403-band');
      if (lab) {
        var y = lab.getAttribute('data-yr');
        var state = lab.classList.contains('sk-yr-ok') ? 'ok' : lab.classList.contains('sk-yr-gap') ? 'gull' : lab.classList.contains('sk-yr-claude') ? 'vnsl' : lab.classList.contains('sk-yr-now') ? 'nuna' : '';
        // 30.09.2026 (Agnar: „það stendur alltaf í vinnslu á öllu í 2026 — mjög villandi"):
        // `sk-yr-now` er sett í 199:1505 sem `cur && !st && !yBoth` — líðandi ár OG engin
        // árs-staða OG ekki bæði skjölin. Það þýðir bókstaflega „ekkert skráð enn", en stóð
        // hér sem „í vinnslu" og las því sem vinna væri hafin — á hverju einasta félagi sem
        // á eftir að skoða í ár. Hinar stöðurnar hafa rétt orð nú þegar: 'vnsl' = yfirfarið
        // (úttekt gerð, skýrsla vantar), 'gull' = skýrsla vantar. Þau standa óbreytt.
        var stTxt = state === 'ok' ? 'lokið' : state === 'gull' ? 'skýrsla vantar' : state === 'vnsl' ? 'yfirfarið' : state === 'nuna' ? 'ekkert komið enn' : '';   // B34: platan ber orðið, enginn punktur á undan
        lab.classList.add('b403-ar'); lab.classList.add(state || 'x'); lab.innerHTML = '<i class="led"></i>' + y + (stTxt ? '<small>' + stTxt + '</small>' : '');
        band.appendChild(lab);
      }
      band.appendChild(el('span', 'b403-pill', nSvc + (nSvc === 1 ? ' þjónusta' : ' þjónustur')));
      band.appendChild(el('span', 'b403-lina'));
      band.appendChild(el('span', 'b403-hint', n ? (ok + ' af ' + n + ' skjölum ' + (ok === 1 ? 'komið' : 'komin')) : 'engin þjónusta skráð'));
      // ⋯ á ársbandinu (hönnun B): staða ársins — sama hringur og tvísmellur 199 á árplötuna (fcToggle), einn samhengisliður
      if (lab) {
        var yPill = [arrod, root, section].map(function (n) { return n && n.querySelector && n.querySelector('.sk-pill[data-yr="' + y + '"]'); }).filter(Boolean)[0];   // plöturnar eru þegar komnar í ársröðina í root (ótengt þar til í lokin)
        if (yPill) {
          var nxt = state === 'ok' ? 'Merkja: skýrsla vantar' : state === 'gull' ? 'Merkja: úttekt gerð, skýrsla vantar' : state === 'vnsl' ? 'Hreinsa handvirka merkingu' : 'Staðfesta ár ' + y;
          band.appendChild(menuButton([{ label: nxt, icon: ICON.check, run: function () { yPill.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })); } }], 'Staða ársins ' + y));
        }
      }
      stal.appendChild(band); stal.appendChild(grid);
    });

    // ── strips: Önnur viðhengi · Hreyfingar · Ósótt · ekki tengt · Laga pörun ──
    var annad = el('div', 'b403-annad');
    // 01.10.2026 (B47, Agnar: „hreyfingar to half, to the left side, and viðhengi cut in half and put on the right side“):
    // tveir dálkar hlið við hlið — Hreyfingar vinstra, Önnur viðhengi hægra. Dálkarnir staflast sjálfir á mjóum skjá
    // (undir 760 px), svo mjór gluggi fær þá hvorn undir öðrum án sér-reglu.
    var tvenna = null, dalkV = null, dalkH = null;
    function dalkur(hlid) {
      if (!tvenna) { tvenna = el('div', 'b403-tvenna'); dalkV = el('div', 'b403-dalkur'); dalkH = el('div', 'b403-dalkur'); tvenna.appendChild(dalkV); tvenna.appendChild(dalkH); stal.appendChild(tvenna); }
      return hlid === 'v' ? dalkV : dalkH;
    }
    originals.forEach(function (c) {
      if (!c.classList || !c.classList.contains('sk-strip')) return;
      var l = c.querySelector('.sk-strip-l'); var r = c.querySelector('.sk-strip-r'); var lt = stripEmoji(txt(l));
      if (/Önnur viðhengi/i.test(lt) && r) {
        var addV = r.querySelector('.sk-doc.add'); var extras = [];
        if (addV) { addV.classList.add('b403-btn-litill'); addV.innerHTML = ICON.plus + 'Viðhengi'; extras.push(addV); }
        var wraps = Array.prototype.slice.call(r.querySelectorAll('.sk-att-wrap'));
        dalkur('h').appendChild(kafli('Önnur viðhengi', [el('span', 'b403-pill', String(wraps.length)), el('span', 'b403-lina')].concat(extras)));
        var vidh = el('div', 'b403-vidh');
        wraps.forEach(function (w) {
          var line = el('div', 'b403-skjal-lina'); var items = [];
          Array.prototype.slice.call(w.children).forEach(function (k) { if (k.classList.contains('sk-att-x')) items.push({ label: 'Eyða viðhengi', icon: ICON.trash, orig: k, danger: true }); else if (k.classList.contains('sk-att-kind')) items.unshift({ label: 'Tegund skjals: ' + txt(k).replace(/\s*▾\s*$/, ''), icon: ICON.doc, orig: k }); else { k.classList.add('b403-vidh-chip'); line.appendChild(deEmoji(k)); } });
          if (items.length) line.appendChild(menuButton(items, 'Fleiri aðgerðir fyrir viðhengi'));
          vidh.appendChild(line);
        });
        if (!wraps.length) vidh.appendChild(el('div', 'b403-skjal-lina daufur', 'Engin önnur viðhengi'));
        dalkur('h').appendChild(vidh);
        // leifar
        if (interactive(r) > 0) { r.classList.add('b403-leif'); annad.appendChild(r); }
        return;
      }
      if (/Hreyfingar/i.test(lt) && r) {
        var rows = Array.prototype.slice.call(r.children);
        var last = rows[rows.length - 1];
        // 17.11.2026 (517): kreditfærður reikningur (yfirstrikaður) telst ekki með — summan neðst sleppir honum líka (199)
        var nGild = rows.slice(0, -1).filter(function (rw) { return !rw.querySelector('.kredit'); }).length;
        dalkur('v').appendChild(kafli('Hreyfingar', [el('span', 'b403-pill', nGild + ' reikningar'), el('span', 'b403-lina'), el('span', 'b403-hint', last ? txt(last.lastElementChild) : '')]));
        var hreyf = el('div', 'b403-hreyf');
        rows.slice(0, -1).forEach(function (rw) {
          rw.classList.add('b403-skjal-lina', 'hreyf');
          var kids = Array.prototype.slice.call(rw.children);
          if (kids[0]) { kids[0].classList.add('teg'); kids[0].textContent = stripEmoji(txt(kids[0])); }
          if (kids[1]) { kids[1].classList.add('dags'); var d = txt(kids[1]); var m = d.match(/^(\d{4})-(\d{2})-(\d{2})$/); if (m) kids[1].textContent = m[3] + '/' + m[2] + '/' + m[1]; }
          if (kids[3]) kids[3].classList.add('upph');
          var wr = rw.querySelector('.sk-att-wrap'); if (wr) { var items = []; Array.prototype.slice.call(wr.children).forEach(deEmoji); Array.prototype.slice.call(wr.children).forEach(function (k) { if (k.classList.contains('sk-att-x')) items.push({ label: 'Eyða skráningu', icon: ICON.trash, orig: k, danger: true }); }); if (items.length) rw.appendChild(menuButton(items, 'Fleiri aðgerðir')); }
          hreyf.appendChild(rw);
        });
        if (last) { last.classList.add('b403-hidden-info'); hreyf.appendChild(last); } // samtalan stendur í kaflanum
        dalkur('v').appendChild(hreyf);
        return;
      }
      if (c.querySelector('a[href*="brunaholf"]')) { var a = c.querySelector('a'); a.classList.add('b403-tengill'); a.innerHTML = 'Laga pörun í Brunahólf ' + ICON.open; var kk = stal.querySelector('.b403-kafli:last-of-type'); (kk || stal).appendChild(a); return; }
      // Ósótt / ekki tengt / Staða eftir ári (tóm) / annað: sýnilegt eins og það kom
      if (interactive(c) > 0 || /Ósótt|Ekki enn tengt/i.test(txt(c))) { c.classList.add('b403-leif'); annad.appendChild(c); }
    });

    root.appendChild(stal);
    if (annad.children.length) { stal.appendChild(kafli('Annað', [el('span', 'b403-lina')])); stal.appendChild(annad); }

    // Allt sem enn stendur í upprunalegu börnunum og er gagnvirkt → „Annað" (ekkert falið).
    section.appendChild(root);
    originals.forEach(function (c) {
      if (c === root) return;
      if (c.querySelector && interactive(c) > 0) { c.classList.add('b403-leif'); if (!annad.parentNode) { stal.appendChild(kafli('Annað', [el('span', 'b403-lina')])); stal.appendChild(annad); } annad.appendChild(c); }
      else c.classList.add('b403-gamalt');
    });

    var after = interactive(section);
    if (after < before) {
      console.error('[403] uppröðun tapaði ' + (before - after) + ' tengingum — dregin til baka');
      root.remove();
      Array.prototype.slice.call(section.querySelectorAll('.b403-gamalt')).forEach(function (c) { c.classList.remove('b403-gamalt'); });
      section.classList.remove('b403');
      section.dataset.b403fail = '1';
      return;
    }
    section.classList.add('b403');
    section.dataset.b403 = String(before);
  }

  // ── keyrsla: fylgist með spjaldinu ──
  function scope() {
    var h = document.documentElement;
    return h.getAttribute('data-thm-preset') === 'brunastal' && h.getAttribute('data-viewmode') !== 'mobile' && !h.classList.contains('slokk-phone-dev') && !document.body.classList.contains('appmode');
  }
  var timer = null;
  function tick() {
    if (!scope()) return;
    var main = document.getElementById('companies-main'); if (!main) return;
    Array.prototype.slice.call(main.querySelectorAll('._dyg-section')).forEach(function (s) { if (s.dataset.b403fail === '1' && !s.querySelector('.sk-yrwrap')) delete s.dataset.b403fail; if (s.dataset.b403fail === '1') return; try { compose(s); porInn(main, s); } catch (err) { console.error('[403]', err); } });
  }
  // Pör-bandið (311, „skýrsla + reikningur — sendu bæði í einu") fellur inn í spjaldið sem kafli (hönnun B).
  // 311 finnur bandið áfram með querySelector og færir það aldrei sjálft eftir fyrstu festingu; teikni 199 spjaldið
  // upp á nýtt hverfur bandið með og 311 býr það til aftur á eftir spjaldinu — þá kemur það hingað inn á ný.
  // 01.10.2026 (B50, Agnar: „uppfæra útlitið á þessum tökkum, dökk græna metal senda takkann og more stylish takka“):
  // 311 teiknar hnappana með emoji (📄 🧾 📧) og kortið með 🧯. Hér fá þeir línutákn kerfisins einu sinni (data-b403t);
  // 311 setur smellina á hnappinn sjálfan (addEventListener), svo innihaldsskipti trufla ekkert.
  function porTakkar(band) {
    Array.prototype.slice.call(band.querySelectorAll('button._dpb-rep,button._dpb-inv,button._dpb-inv-doc,button._dpb-send')).forEach(function (b) {
      if (b.dataset.b403t === '1') return;
      var ic = b.classList.contains('_dpb-send') ? ICON.send : b.classList.contains('_dpb-rep') ? ICON.doc : ICON.inv;
      b.dataset.b403t = '1'; b.innerHTML = ic + '<span>' + stripEmoji(txt(b)) + '</span>';
    });
    Array.prototype.slice.call(band.querySelectorAll(':scope > div:nth-child(2) > div > span:first-child')).forEach(function (sp) {
      if (sp.dataset.b403t === '1') return;
      var t = sp.nextElementSibling ? txt(sp.nextElementSibling.firstElementChild) : '';
      sp.dataset.b403t = '1'; sp.classList.add('b403-por-ikon'); sp.innerHTML = svcIcon(t);
    });
  }
  function porInn(main, s) {
    var stal = s.querySelector('.b403-root > .b403-stal'); if (!stal) return;
    var band = main.querySelector('._dpb-company'); if (band) porTakkar(band);
    if (!band || s.contains(band)) return;
    if (band.style.display === 'none' && !band.children.length) return; // 311 hefur ekki teiknað enn
    var k = stal.querySelector('.b403-por-kafli');
    if (!k) { k = kafli('Skýrsla og reikningur saman', [el('span', 'b403-lina'), el('span', 'b403-hint', 'sendu bæði í einu')]); k.classList.add('b403-por-kafli'); }
    // fyrir framan Önnur viðhengi / Hreyfingar — B47: þeir standa í .b403-tvenna, svo viðmiðið verður að vera beint barn
    var vidh = stal.querySelector(':scope > .b403-tvenna') || stal.querySelector(':scope > .b403-kafli:not(.b403-por-kafli)');
    if (vidh) { stal.insertBefore(k, vidh); stal.insertBefore(band, vidh); } else { stal.appendChild(k); stal.appendChild(band); }
  }
  function schedule() { if (schedule.inni) return; schedule.inni = true; try { tick(); } finally { schedule.inni = false; } }   // 24.09.2026: vaktin (252) skilar sér í rAF, FYRIR málun — setTimeout héðan lenti EFTIR málun og hrái ramminn sást sem hopp (mælt: 224-listinn 601 → 741 px, valstikan 205 → 154 px). Sama tif, engin millistaða.
  (function watch() {
    var main = document.getElementById('companies-main');
    if (!main) { setTimeout(watch, 700); return; }
    new MutationObserver(schedule).observe(main, { childList: true, subtree: true });
    // Öryggispúls: 199 getur skilað síðustu teikningunni meðan síminn/viewmode er enn óráðinn
    // (scope() false þá) og engin breyting kemur á eftir — púlsinn tekur það upp. Ódýrt: eitt querySelector.
    setInterval(tick, 1500);
    document.addEventListener('visibilitychange', schedule);
    window.addEventListener('resize', schedule);
    schedule();
  })();

  // ── CSS ──
  if (!document.getElementById('skjol-403')) {
    var P = 'html[data-thm-preset="brunastal"] #companies-main ._dyg-section.b403 ';
    // Tákn sem bakgrunnsmynd (::before): kóðuð með encodeURIComponent svo < > # lifi af í öllum vöfrum
    function svgUrl(stroke, w, inner) { return 'url("data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="' + stroke + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round">' + inner + '</svg>') + '")'; }
    var U_OPNA = svgUrl('#2b313c', 2, '<path d="M14 4h6v6"/><path d="M20 4 10 14"/><path d="M18 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6"/>');
    var U_INV = svgUrl('#2b313c', 2, '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>');
    var U_PLUS = svgUrl('#525b6b', 2.5, '<path d="M12 5v14M5 12h14"/>');
    var U_DOC = svgUrl('#2b313c', 2, '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h6"/>');
    function r(sel, css) { return sel.split(',').map(function (s) { return P + s.trim(); }).join(',') + '{' + css + '}'; }
    var LINE = 'background:#fff;border-radius:6px;box-shadow:inset 0 1px 0 rgba(255,255,255,.9),inset 0 0 0 1px rgba(20,24,34,.12),0 2px 4px rgba(10,14,22,.14)';
    var SILVER_BTN = 'background:' + SILVER + '!important;border:1px solid rgba(20,24,34,.14)!important;color:#1f2530!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.1)!important;text-shadow:none';
    var css = [
      // upprunalegu börnin sem ekkert gagnvirkt eiga eru falin (aðeins tómir umbúðahnútar eftir færslu)
      r('> .b403-gamalt', 'display:none'),
      r('', 'background:#e2e6ec;background-image:' + PLATE_IMG + ';border:1px solid #000;border-radius:14px;overflow:visible;box-shadow:0 30px 60px -20px rgba(0,0,0,.7),0 2px 6px rgba(0,0,0,.3);font-family:' + SANS + ';padding:0;margin:14px 0'),
      r('.b403-root', 'display:flex;flex-direction:column'),
      r('.b403-hidden-orig,.b403-orig,.b403-orig-st,.b403-orig-tag', 'position:absolute!important;width:1px!important;height:1px!important;overflow:hidden!important;clip:rect(0 0 0 0)!important;opacity:0!important;margin:0!important;padding:0!important;border:0!important;pointer-events:none'),
      r('.b403-hidden-info', 'display:none'),
      // haus
      r('.b403-haus', 'position:relative;background:' + METAL + ';color:#fff;border-bottom:1px solid rgba(255,255,255,.08);border-radius:13px 13px 0 0;padding:20px 22px 18px;display:flex;flex-direction:column;align-items:stretch;gap:16px;box-shadow:inset 0 1px 0 rgba(255,255,255,.15);-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;text-rendering:optimizeLegibility'),
      /* 30.11.2026: hausinn er dálkur — efsta röðin heldur sínu útliti, ársröðin og samningarnir koma undir. */
      r('.b403-haus-top', 'display:flex;align-items:flex-start;gap:22px'),
      r('.b403-haus .b403-arrod', 'padding-top:14px;border-top:1px solid rgba(255,255,255,.12)'),
      r('.b403-haus .b403-merki', 'color:#d5dbe6'),
      r('.b403-haus .b403-samn-rod', 'padding:0;gap:10px 18px'),
      r('.b403-haus .b403-samn', 'box-shadow:0 10px 26px -16px rgba(0,0,0,.8),inset 0 1px 0 rgba(255,255,255,.9)'),
      r('.b403-haus .b403-hint', 'color:#d5dbe6'),
      r('.b403-hnod', 'position:absolute;width:7px;height:7px;border-radius:50%;background:' + RIVET + ';box-shadow:0 1px 1px rgba(0,0,0,.7)'),
      r('.b403-hnod.tl', 'left:8px;top:8px'), r('.b403-hnod.tr', 'right:8px;top:8px'), r('.b403-hnod.bl', 'left:8px;bottom:8px'), r('.b403-hnod.br', 'right:8px;bottom:8px'),
      r('.b403-titill', 'font-family:' + MONO + ';font-size:11.5px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:#d9dee6;display:flex;align-items:center;gap:9px'),
      r('.b403-led', 'width:8px;height:8px;border-radius:50%;background:#f6b545;box-shadow:0 0 0 3px rgba(246,181,69,.18),0 0 12px rgba(246,181,69,.85)'),
      r('.b403-talning', 'display:flex;align-items:baseline;gap:10px;margin-top:8px'),
      r('.b403-talning .tala', 'font-family:' + DISPLAY + ';font-size:48px;font-weight:800;line-height:1;letter-spacing:-.02em;font-variant-numeric:lining-nums;text-shadow:0 1px 0 rgba(0,0,0,.6),0 2px 6px rgba(0,0,0,.35)'),
      r('.b403-talning .tlabel', 'font-family:' + DISPLAY + ';font-size:18px;font-weight:700;color:#d9dee6'),
      r('.b403-stika', 'display:flex;gap:3px;height:8px;margin-top:12px;width:460px;max-width:100%'),
      r('.b403-stika i', 'display:block;border-radius:4px;height:8px;box-shadow:inset 0 1px 0 rgba(255,255,255,.4);min-width:0'),
      r('.b403-skyring', 'display:flex;gap:14px;margin-top:6px;font-family:' + MONO + ';font-size:11.5px;font-weight:500;color:#d5dbe6;flex-wrap:wrap'),
      r('.b403-skyring span', 'display:inline-flex;align-items:center;gap:5px'), r('.b403-skyring b', 'font-weight:700;color:#fff'), r('.b403-skyring i', 'width:6px;height:6px;border-radius:50%;display:inline-block'), r('.b403-skyring .dauf', 'color:#b2bbc9'),
      r('.b403-haus-h', 'margin-left:auto;display:flex;flex-direction:column;align-items:flex-end;gap:10px'),
      r('.b403-naesta', 'font-family:' + MONO + ';font-size:11.5px;color:#d5dbe6;display:flex;align-items:center;gap:8px'), r('.b403-naesta b', 'color:#fff;font-weight:700'),
      r('.b403-blyantur', 'all:unset;cursor:pointer;width:24px;height:24px;border-radius:6px;color:#d5dbe6;display:inline-flex;align-items:center;justify-content:center'), r('.b403-blyantur:hover', 'background:rgba(255,255,255,.12);color:#fff'),
      // skoðunarmánuðurinn í ársröðinni — plata eins og ártölin, mánuðurinn feitur, blýantur sem segir „smelltu"
      r('.b403-manudur', 'all:unset;cursor:pointer;height:30px;padding:0 10px 0 9px;border-radius:3px;border:1px solid rgba(20,24,34,.12);background:' + SILVER + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.85),0 1px 2px rgba(0,0,0,.12);color:#11141c;font-family:' + MONO + ';font-size:12.5px;font-weight:700;display:inline-flex;align-items:center;gap:7px;margin-left:6px'),
      r('.b403-manudur .mlabel', 'font-size:10.5px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#525b6b'), r('.b403-manudur b', 'font-weight:700;color:#11141c;text-transform:capitalize'),
      r('.b403-manudur svg', 'width:13px;height:13px;color:#525b6b'), r('.b403-manudur:hover', 'background:#fff'),
      r('.b403-manudur.manual', 'border:1px dashed rgba(190,150,60,.8)'), r('.b403-manudur.empty b', 'color:#b2bbc9;font-weight:600'),
      r('.b403-takkar', 'display:flex;gap:8px;align-items:center'),
      r('.b403-chip-rofi', 'height:40px;padding:0 12px!important;border-radius:9px!important;font-family:' + SANS + '!important;font-size:13px!important;font-weight:600!important;display:inline-flex;align-items:center;gap:8px;cursor:pointer;' + SILVER_BTN),
      r('.b403-chip-rofi::before', 'content:"";width:6px;height:6px;border-radius:50%;background:#1f9d57;display:inline-block'), r('.b403-chip-rofi[data-off="1"]::before', 'background:#e25555'),
      r('.b403-btn-raudur', 'height:40px;padding:0 16px 0 12px;border-radius:10px;border:1px solid rgba(190,32,28,.55);background:' + BSTAL + ';box-shadow:0 0 16px -4px rgba(160,16,16,.55),inset 0 1px 0 rgba(255,255,255,.16);color:#fff;font-family:' + SANS + ';font-size:14px;font-weight:700;letter-spacing:.01em;display:inline-flex;align-items:center;gap:7px;text-shadow:0 1px 1px rgba(0,0,0,.55);cursor:pointer'),
      // stálplata
      r('.b403-stal', 'padding:10px 10px 14px;display:flex;flex-direction:column;gap:8px'),
      r('.b403-merki', 'font-family:' + MONO + ';font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#3a4250'),
      r('.b403-arrod', 'display:flex;align-items:center;gap:8px;flex-wrap:wrap'),
      r('.b403-arplata', 'all:unset;cursor:pointer;height:30px;padding:0 12px;border-radius:3px;border:1px solid rgba(20,24,34,.12);background:' + SILVER + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.85),0 1px 2px rgba(0,0,0,.12);color:#11141c;font-family:' + MONO + ';font-size:12.5px;font-weight:700;display:inline-flex;align-items:center;gap:6px;box-sizing:border-box'),
      r('.b403-arplata .led', 'width:5px;height:5px;border-radius:50%;display:inline-block;background:#8f98a8'), r('.b403-arplata .led.ok', 'background:#7fe0a8'), r('.b403-arplata .led.gull', 'background:#ffe0a0'), r('.b403-arplata .led.vnsl', 'background:#9fd0ff'),
      r('.b403-arplata.nuna', 'background:' + GULL + ';border-color:rgba(190,150,60,.5);color:#fff;text-shadow:0 1px 1px rgba(0,0,0,.5);box-shadow:inset 0 1px 0 rgba(255,255,255,.2),0 0 14px -4px rgba(211,171,78,.6)'), r('.b403-arplata.nuna .led', 'background:#f7e6a8'),
      r('.b403-hint', 'margin-left:auto;font-family:' + MONO + ';font-size:11.5px;color:#525b6b'),
      r('.b403-btn-litill', 'all:unset;cursor:pointer;height:32px;padding:0 10px 0 8px;border-radius:7px;border:1px solid rgba(20,24,34,.14);background:' + SILVER + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.1);color:#1f2530;font-family:' + SANS + ';font-size:12px;font-weight:600;display:inline-flex;align-items:center;gap:5px;box-sizing:border-box'),
      r('.b403-btn-malmur', 'all:unset;cursor:pointer;height:34px;padding:0 12px;border-radius:9px;border:1px solid #000;background:' + METAL_BTN + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 2px 6px rgba(0,0,0,.45);color:#eef1f4;font-family:' + SANS + ';font-size:12.5px;font-weight:600;display:inline-flex;align-items:center;gap:7px;box-sizing:border-box;margin-left:8px'),
      // samningar
      r('.b403-samn-rod', 'display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:8px 24px;padding:0 10px'),
      r('.b403-samn', 'display:flex;align-items:center;gap:9px;padding:6px 10px 6px 8px;min-height:40px;font-size:12.5px;font-weight:600;color:#1f2530;background:#fff;border-radius:11px;border:1px solid #000;box-shadow:0 10px 24px -14px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.9)'),
      r('.b403-samn > svg', 'padding:7px;border-radius:7px;background:' + METAL_BTN + ';color:#eef1f4;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 1px 2px rgba(0,0,0,.35);flex:none'),
      r('.b403-samn-nafn .lys', 'font-weight:400;color:#5b6472;font-size:12px'),
      r('.b403-samn-h', 'margin-left:auto;display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end;min-width:0'),
      r('.b403-yrs', 'font-family:' + MONO + ';font-size:11.5px;color:#5b6472;font-weight:500'),
      // bönd
      r('.b403-band', 'position:relative;display:flex;align-items:center;gap:10px;background:' + METAL + ';border:1px solid rgba(255,255,255,.10);border-radius:6px;min-height:40px;padding:0 16px 0 20px;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 6px 14px -8px rgba(0,0,0,.6);color:#eef1f4;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale'),
      r('.b403-band::before,.b403-band::after,.b403-nafn::before,.b403-nafn::after,.b403-kafli::before,.b403-kafli::after', 'content:"";position:absolute;top:50%;width:6px;height:6px;margin-top:-3px;border-radius:50%;background:' + RIVET + ';box-shadow:0 1px 1px rgba(0,0,0,.7);pointer-events:none'),
      r('.b403-band::before,.b403-nafn::before,.b403-kafli::before', 'left:7px'), r('.b403-band::after,.b403-nafn::after,.b403-kafli::after', 'right:7px'),
      r('.b403-ar', 'display:inline-flex;align-items:center;gap:10px;font-family:' + DISPLAY + '!important;font-size:20px!important;font-weight:800!important;letter-spacing:-.01em;color:#eef1f4!important;text-shadow:0 1px 0 rgba(0,0,0,.6),0 2px 6px rgba(0,0,0,.35);margin:0!important;cursor:pointer'),
      r('.b403-ar small', 'font-family:' + MONO + ';font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#eef1f4;text-shadow:none;height:20px;padding:0 8px;border-radius:3px;background:rgba(255,255,255,.12);display:inline-flex;align-items:center'),
      // B34 (Agnar 30.09: „ársbannerinn aðeins meira áberandi … tekur smá stund að sjá árin og skiptinguna"): 26 px ártal, 52 px band, litarönd eftir stöðu
      r('.b403-band:has(> .b403-ar)', 'min-height:42px!important;padding-left:20px!important;border-left:6px solid #8f98a8!important'),
      r('.b403-band:has(> .b403-ar)::before', 'display:none'),
      r('.b403-band:has(> .b403-ar.ok)', 'border-left-color:#3cc47c!important'), r('.b403-band:has(> .b403-ar.vnsl)', 'border-left-color:#5aa2ff!important'), r('.b403-band:has(> .b403-ar.gull)', 'border-left-color:#e0a93e!important'), r('.b403-band:has(> .b403-ar.nuna)', 'border-left-color:#d3ab4e!important'),
      r('.b403-band > .b403-ar', 'font-size:22px!important'),
      r('.b403-band > .b403-ar .led', 'width:10px!important;height:10px!important'),
      r('.b403-ar .led', 'width:8px;height:8px;border-radius:50%;background:#8f98a8;box-shadow:0 0 0 3px rgba(255,255,255,.08)'),
      r('.b403-ar.ok .led', 'background:#7fe0a8;box-shadow:0 0 0 3px rgba(255,255,255,.08),0 0 12px #7fe0a8'), r('.b403-ar.gull .led', 'background:#ffe0a0;box-shadow:0 0 0 3px rgba(255,255,255,.08),0 0 12px #ffe0a0'), r('.b403-ar.vnsl .led', 'background:#9fd0ff;box-shadow:0 0 0 3px rgba(255,255,255,.08),0 0 12px #9fd0ff'), r('.b403-ar.nuna .led', 'background:#f7e6a8;box-shadow:0 0 0 3px rgba(255,255,255,.08),0 0 12px #f7e6a8'),
      // B51 (Agnar 01.10, skjámynd af 2024/2023-bandinu: „textarnir sjást illa þarna“): blek-regla annars pappa málaði
      // stöðumerkið (KOMIÐ/YFIRFARIÐ) og „1 þjónusta“ dökkt á málminn — á bandinu er letrið alltaf ljóst
      r('.b403-band .b403-ar small', 'color:#f4f6f9!important;background:rgba(255,255,255,.16)!important;border:1px solid rgba(255,255,255,.22)!important;text-shadow:0 1px 1px rgba(0,0,0,.5)!important'),
      r('.b403-band .b403-ar.ok small', 'color:#c9f5da!important;background:rgba(60,196,124,.18)!important;border-color:rgba(127,224,168,.45)!important'),
      r('.b403-band .b403-ar.vnsl small', 'color:#d6e8ff!important;background:rgba(90,162,255,.18)!important;border-color:rgba(140,190,255,.45)!important'),
      r('.b403-band .b403-ar.gull small,.b403-band .b403-ar.nuna small', 'color:#ffecc4!important;background:rgba(224,169,62,.2)!important;border-color:rgba(255,224,160,.45)!important'),
      r('.b403-band > .b403-pill', 'color:#eef1f4!important;background:rgba(255,255,255,.14)!important;border:1px solid rgba(255,255,255,.2)!important;height:20px!important;font-size:11px!important'),
      r('.b403-pill', 'height:18px;padding:0 7px;border-radius:99px;background:rgba(255,255,255,.12);font-family:' + MONO + ';font-size:10.5px;font-weight:700;color:#fff;display:inline-flex;align-items:center'),
      r('.b403-lina', 'flex:1;height:1px;background:rgba(255,255,255,.12)'),
      r('.b403-band .b403-hint,.b403-kafli .b403-hint', 'margin-left:0;color:#d5dbe6'),
      r('.b403-kafli', 'position:relative;display:flex;align-items:center;gap:10px;background:' + METAL + ';border:1px solid #000;border-radius:6px;min-height:40px;padding:0 16px 0 20px;box-shadow:inset 0 1px 0 rgba(255,255,255,.1),0 6px 14px -8px rgba(0,0,0,.6);color:#eef1f4;margin-top:4px'),
      r('.b403-kafli-t', 'font-family:' + DISPLAY + ';font-size:18px;font-weight:800;letter-spacing:-.01em;text-transform:none;color:#eef1f4;text-shadow:0 1px 0 rgba(0,0,0,.6),0 2px 6px rgba(0,0,0,.35)'),   // 24.09: Playfair eins og .kafli .t á spjaldi C
      r('.b403-kafli .b403-hint::before', 'content:"Samtals "'),
      r('.b403-vidh', 'grid-template-columns:repeat(3,minmax(0,1fr))!important'),
      r('.b403-skjal-lina .dags', 'background:#eef1f6;border:1px solid rgba(20,24,34,.14);border-radius:6px;box-shadow:inset 0 2px 5px rgba(0,0,0,.14);padding:0 8px;height:28px;display:inline-flex;align-items:center;color:#141822!important'),
      r('.b403-tengill', 'margin-left:12px;font-family:' + SANS + ';font-size:12px!important;font-weight:500!important;color:#ff9d95!important;text-decoration:none;display:inline-flex;align-items:center;gap:5px'),
      // spjöld
      // 15.10.2026 (Agnar: „auka bilið milli slökkvitækjaþjónustu og brunakerfisþjónustu og draga það inn svo þetta renni
      // ekki saman"): 24 px milli spjaldanna og 10 px inndráttur frá ársbandinu beggja vegna; minmax lækkað svo tvö spjöld
      // rúmist enn hlið við hlið í sömu breidd.
      r('.b403-rod3', 'display:grid;grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));gap:10px 16px;padding:0 8px'),
      r('.b403-spjald', 'display:flex;flex-direction:column;background:#eef1f6;background-image:' + INNER_IMG + ';border:1px solid #000;border-radius:12px;box-shadow:0 18px 40px -12px rgba(10,14,22,.5),0 2px 6px rgba(10,14,22,.12);position:relative;min-height:64px'),
      r('.b403-spjald.tomt', 'background:rgba(255,255,255,.35);border:1.5px dashed rgba(20,24,34,.24);box-shadow:inset 0 2px 5px rgba(0,0,0,.06)'),
      r('.b403-nafn', 'position:relative;display:flex;align-items:center;gap:8px;background:' + METAL + ';color:#fff;min-height:38px;padding:4px 10px 4px 18px;border-bottom:1px solid #000;border-radius:11px 11px 0 0;box-shadow:inset 0 1px 0 rgba(255,255,255,.1)'),
      r('.b403-nafn > svg', 'color:#eef1f4;flex:none'),
      r('.b403-nafn h3', 'margin:0;font-family:' + SANS + ';font-size:15px;font-weight:600;line-height:1.25;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#fff;text-shadow:0 1px 1px rgba(0,0,0,.5)'),
      // 08.12.2026 (Agnar: „text er ekki að sýna sig, dökkgrár á svörtu" + skjámynd): profíl-skinnið setur
      // #companies-main h3{color dökkt !important} sem vinnur á ljósa .b403-nafn h3. 313-birtuskilavörðurinn
      // hvítar nafnið venjulega inline, en nær því EKKI alltaf þegar 403 endurteiknar á eftir honum (kapphlaup)
      // → þjónustunafnið verður dökkgrátt á málmhausnum. Festum ljósan lit með id-sértækni svo hann vinnur óháð
      // 313. Auð spjöld (.tomt, gegnsær haus) undanskilin svo grái liturinn þeirra standi.
      r('.b403-spjald:not(.tomt) .b403-nafn h3', 'color:#fff!important'),
      r('.b403-spjald.tomt .b403-nafn', 'background:transparent;border-bottom:0;box-shadow:none;color:#525b6b'), r('.b403-spjald.tomt .b403-nafn::before,.b403-spjald.tomt .b403-nafn::after', 'display:none'), r('.b403-spjald.tomt .b403-nafn h3,.b403-spjald.tomt .b403-nafn > svg', 'color:#525b6b;text-shadow:none'),
      r('.b403-frac', 'font-family:' + MONO + ';font-size:13px;font-weight:700;letter-spacing:-.02em;color:#fff;text-shadow:0 1px 1px rgba(0,0,0,.5);flex:none'), r('.b403-frac span', 'color:#b2bbc9'),
      r('.b403-stimpill', 'font-family:' + MONO + ';font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;display:inline-flex;align-items:center;gap:5px;flex:none;margin-right:2px;position:relative'),
      r('.b403-stimpill i', 'width:6px;height:6px;border-radius:50%;display:inline-block;background:currentColor'),
      r('.b403-stimpill.ok', 'color:#7fe0a8'), r('.b403-stimpill.vantar', 'color:#ff9d95'), r('.b403-stimpill.vnsl', 'color:#9fd0ff'),
      r('.b403-senda', 'all:unset;cursor:pointer;height:32px;padding:0 12px 0 10px;border-radius:8px;border:1px solid rgba(52,168,98,.55);background:' + SAEKJA + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 0 14px -5px rgba(22,140,72,.65),0 2px 5px rgba(0,0,0,.3);color:#fff;font-family:' + SANS + ';font-size:12.5px;font-weight:700;letter-spacing:.01em;text-shadow:0 1px 1px rgba(0,0,0,.55);display:inline-flex;align-items:center;gap:6px;box-sizing:border-box;margin-left:6px'),
      r('.b403-body', 'padding:6px 8px 8px;display:flex;flex-direction:column;gap:5px'),
      r('.b403-rod', LINE + ';display:flex;align-items:center;gap:6px;min-height:32px;padding:3px 6px 3px 8px;font-size:12px;color:#5b6472;position:relative;flex-wrap:wrap'),
      r('.b403-rod.slot', 'background:rgba(255,255,255,.35);box-shadow:inset 0 2px 5px rgba(0,0,0,.08);border:1.5px dashed rgba(20,24,34,.24);color:#525b6b'),
      r('.b403-lbl', 'font-family:' + SANS + ';font-size:12px;font-weight:500;color:#2b313c;width:auto;min-width:98px;flex:none;display:inline-flex;align-items:center;gap:8px'),
      // 24.09 (Agnar: „skýrslu-iconin og reiknings-iconin í tómu boxin"): táknbox fyrir framan Skýrsla/Reikningur, líka í tómum röðum (strikað)
      r('.b403-rod > .b403-lbl::before', 'content:"";flex:none;width:28px;height:28px;border-radius:6px;border:1px solid rgba(20,24,34,.14);background:' + U_DOC + ' center/15px no-repeat , ' + SILVER + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.1)'),
      r('.b403-rod.b403-rod-inv > .b403-lbl::before', 'background:' + U_INV + ' center/15px no-repeat , ' + SILVER + ''),
      r('.b403-rod:has(> .b403-plata.vantar) > .b403-lbl::before,.b403-rod.slot > .b403-lbl::before', 'border:1.5px dashed rgba(20,24,34,.28);background-color:transparent;box-shadow:none;opacity:.8'),
      r('.b403-skjal .sk-doc.rep::before,.b403-skjal .sk-doc.inv::before', 'display:none'),
      r('.b403-val', 'flex:1;min-width:0;display:flex;align-items:center;gap:6px;flex-wrap:wrap'),
      r('.b403-skjal', 'display:inline-flex;align-items:center;gap:4px;min-width:0'),
      // skjalið sjálft er opnunartakkinn: tákn + nafn
      r('.b403-skjal .sk-doc,.b403-vidh-chip,.b403-samn-h .sk-doc', 'all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:6px;font-family:' + SANS + ';font-size:12.5px;font-weight:500;color:#1f2530;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.3;padding:2px 0'),
      r('.b403-skjal .sk-doc::before,.b403-vidh-chip::before,.b403-samn-h .sk-doc::before', 'content:"";flex:none;width:28px;height:28px;border-radius:6px;border:1px solid rgba(20,24,34,.14);background:' + U_OPNA + ' center/15px no-repeat , ' + SILVER + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.1)'),
      r('.b403-skjal .sk-doc:hover::before,.b403-vidh-chip:hover::before,.b403-samn-h .sk-doc:hover::before', 'box-shadow:inset 0 0 0 1px rgba(201,42,42,.45),0 1px 2px rgba(0,0,0,.1)'),
      r('.b403-skjal .sk-doc.inv', 'font-family:' + MONO + ';font-size:11.5px;font-weight:700'),
      r('.b403-skjal .sk-doc.miss', 'color:#845400;text-decoration:line-through'),
      r('.b403-skjal .sk-doc.inv.miss', 'text-decoration:none;font-family:' + SANS + '!important;font-weight:700;color:#b42318'),
      r('.b403-skjal .sk-doc.inv.miss::before,.b403-skjal .sk-doc.stolpi::before', 'display:none'),
      r('.b403-skjal .sk-doc.stolpi', 'all:unset;height:18px;padding:0 6px;border-radius:5px;background:#eceff4;color:#1f2530;font-family:' + MONO + ';font-size:10.5px;font-weight:700;display:inline-flex;align-items:center;cursor:help'),
      r('.b403-skjal .sk-dfc', 'width:18px;height:18px;border-radius:4px;border:1px solid rgba(20,24,34,.32);background:#fff;flex:none;display:inline-flex;align-items:center;justify-content:center;font-size:11px;cursor:pointer;color:#fff'),
      r('.b403-skjal .sk-dfc.green', 'background:linear-gradient(180deg,#1f9d57,#0a4a26);border-color:#0a4a26'), r('.b403-skjal .sk-dfc.blue', 'background:linear-gradient(180deg,#4f74dc,#16306f);border-color:#16306f'),
      r('.b403-val .sk-doc.prog', 'all:unset;display:inline-flex;align-items:center;gap:6px;font-family:' + SANS + ';font-size:12px;font-weight:500;color:#16306f'),
      r('.b403-val .sk-doc.prog::before', 'content:"";width:5px;height:5px;border-radius:50%;background:#4f74dc;display:inline-block'),
      r('.b403-val .sk-add', 'all:unset;cursor:pointer;height:26px;padding:0 9px;border-radius:6px;border:1px solid rgba(20,24,34,.14);background:' + SILVER + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.1);color:#1f2530;font-family:' + SANS + ';font-size:12px;font-weight:600;display:inline-flex;align-items:center'),
      r('.b403-slot-btn', 'all:unset;cursor:pointer;font-family:' + SANS + ';font-size:12px;font-weight:500;color:#525b6b;display:inline-flex;align-items:center;gap:6px;flex:1;min-height:28px'),
      r('.b403-slot-btn::before', 'content:"";width:14px;height:14px;background:' + U_PLUS + ' center/14px no-repeat;flex:none'),
      r('.b403-rod.slot:hover .b403-slot-btn', 'color:#b42318'),
      r('.b403-tomt-txt', 'font-size:12px;color:#525b6b;margin-right:8px'),
      r('.b403-upph', 'font-family:' + MONO + ';font-size:11.5px;font-weight:700;color:#1f2530;flex:none;margin-left:auto;padding-right:6px'),
      r('.b403-plata', 'display:inline-flex;align-items:center;gap:5px;height:22px;padding:0 8px;border-radius:3px;border:1px solid rgba(20,24,34,.12);background:' + SILVER + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.85),0 1px 2px rgba(0,0,0,.12);color:#11141c;font-family:' + MONO + ';font-size:10.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;flex:none;white-space:nowrap;position:relative'),
      r('.b403-plata i', 'width:5px;height:5px;border-radius:50%;display:inline-block;background:#8f98a8'),
      r('.b403-plata.ok i', 'background:#1f9d57'), r('.b403-plata.vnsl i', 'background:#4f74dc'), r('.b403-plata.vantar i', 'background:#e25555'), r('.b403-plata.gull i', 'background:#e0a93e'), r('.b403-plata.vantar', 'color:#b42318'),
      r('.b403-leif', 'display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:12px;padding:6px 10px;' + LINE),
      r('.b403-annad', 'display:flex;flex-direction:column;gap:6px'),
      // ⋯ valmynd
      r('.b403-vm', 'position:relative;flex:none;display:inline-flex'),
      r('.b403-meira', 'all:unset;cursor:pointer;width:28px;height:28px;border-radius:6px;color:#5b6472;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box'),
      r('.b403-meira:hover', 'background:rgba(20,24,34,.07)'),
      r('.b403-band .b403-meira', 'color:#d5dbe6;margin-left:4px'),
      r('.b403-band .b403-meira:hover', 'background:rgba(255,255,255,.12)'),
      r('.b403-nafn .b403-meira', 'width:40px;height:40px;border-radius:9px;border:1px solid #000;background:' + METAL_BTN + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 1px 2px rgba(0,0,0,.25);color:#eef1f4;margin-left:6px'),
      r('.b403-meira.opin', 'border:1px solid #000;background:' + METAL_BTN + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 1px 2px rgba(0,0,0,.25);color:#eef1f4'),
      r('.b403-nafn .b403-meira.opin', 'background:' + SILVER + ';color:#11141c'),
      r('.b403-menu', 'position:fixed;z-index:7900;min-width:212px;background:#fff;border:1px solid rgba(20,24,34,.12);border-radius:12px;box-shadow:0 18px 40px -12px rgba(10,14,22,.5),0 2px 6px rgba(10,14,22,.12);padding:6px;display:flex;flex-direction:column;gap:2px'),
      r('.b403-mi', 'all:unset;cursor:pointer;height:40px;border-radius:8px;padding:0 10px;display:flex;align-items:center;gap:10px;font-family:' + SANS + ';font-size:13.5px;font-weight:500;color:#1f2530;position:relative;box-sizing:border-box'),
      r('.b403-mi svg', 'color:#5b6472;flex:none'), r('.b403-mi:hover', 'background:#f1f4f8'), r('.b403-mi.eyda', 'color:#b42318;font-weight:600'), r('.b403-mi.eyda svg', 'color:#b42318'),
      // liður með heiti verður tvílínu: aðgerðin efst, skjalið sem hún hittir undir
      r('.b403-mi:has(.b403-mi-nafn)', 'height:auto;min-height:44px;padding-top:6px;padding-bottom:6px;align-items:flex-start'),
      r('.b403-mi-texti', 'display:flex;flex-direction:column;gap:1px;min-width:0'),
      r('.b403-mi-nafn', 'font-size:11.5px;font-weight:400;color:#5b6472;max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap'),
      r('.b403-mi.eyda .b403-mi-nafn', 'color:#8c5a53'),
      r('.b403-skil', 'height:1px;background:#eceff3;margin:4px 6px'),
      // önnur viðhengi · hreyfingar
      r('.b403-vidh', 'display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px'),
      r('.b403-hreyf', 'display:flex;flex-direction:column;gap:6px'),
      // B47: Hreyfingar | Önnur viðhengi hlið við hlið; tómur dálkur tekur ekkert pláss
      r('.b403-tvenna', 'display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,max(380px,calc(50% - 6px))),1fr));gap:12px;align-items:start'),   // mest tveir dálkar; einn undir 760 px; sé annar tómur fær hinn alla breiddina
      r('.b403-dalkur', 'display:flex;flex-direction:column;gap:12px;min-width:0'),
      r('.b403-dalkur:empty', 'display:none'),
      r('.b403-tvenna .b403-vidh', 'grid-template-columns:1fr!important;gap:6px'),
      r('.b403-skjal-lina', LINE + ';display:flex;align-items:center;gap:8px;min-height:40px;padding:0 6px 0 8px!important;font-size:12.5px;color:#3a4250;border:0!important;position:relative'),
      r('.b403-skjal-lina.daufur', 'color:#525b6b;font-size:12px;background:rgba(255,255,255,.35);border:1.5px dashed rgba(20,24,34,.24)!important;box-shadow:inset 0 2px 5px rgba(0,0,0,.08)'),
      r('.b403-skjal-lina .teg', 'font-weight:600;color:#1f2530;flex:0 0 76px!important;font-size:12.5px!important'),
      r('.b403-skjal-lina .dags', 'font-family:' + MONO + ';font-size:11.5px!important;color:#5b6472;flex:0 0 88px!important'),
      r('.b403-skjal-lina .upph', 'font-family:' + MONO + ';font-size:11.5px!important;font-weight:700!important;color:#1f2530;margin-left:auto'),
      r('.b403-skjal-lina .sk-att-wrap', 'display:inline-flex;align-items:center;gap:4px'),
      r('.b403-skjal-lina .sk-att-wrap .sk-doc', 'all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:6px;font-family:' + MONO + ';font-size:11.5px;font-weight:700;color:#1f2530'),
      r('.b403-skjal-lina .sk-att-wrap .sk-doc::before', 'content:"";flex:none;width:28px;height:28px;border-radius:6px;border:1px solid rgba(20,24,34,.14);background:' + U_INV + ' center/15px no-repeat , ' + SILVER + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.1)'),
      r('.b403-skjal-lina .sk-att-wrap .sk-doc.stolpi', 'all:unset;height:18px;padding:0 6px;border-radius:5px;background:#eceff4;color:#1f2530;font-family:' + MONO + ';font-size:10.5px;font-weight:700;display:inline-flex;align-items:center'),
      r('.b403-skjal-lina .sk-att-wrap .sk-doc.stolpi::before', 'display:none'),
      r('.b403-skjal-lina .sk-att-wrap .sk-dfc', 'width:18px;height:18px;border-radius:4px;border:1px solid rgba(20,24,34,.32);background:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:11px;cursor:pointer;color:#fff'),
      r('.b403-skjal-lina .sk-att-wrap .sk-dfc.green', 'background:linear-gradient(180deg,#1f9d57,#0a4a26);border-color:#0a4a26'), r('.b403-skjal-lina .sk-att-wrap .sk-dfc.blue', 'background:linear-gradient(180deg,#4f74dc,#16306f);border-color:#16306f'),
      r('.b403-skjal-lina .b403-vm', 'margin-left:auto'), r('.b403-skjal-lina.hreyf .b403-vm', 'margin-left:0'),
      // pör-bandið (311) inni í spjaldinu: eigin haus falinn (kaflinn segir það), raðir hvítar, skel af
      r('._dpb-company', 'margin:0!important;background:transparent!important;background-image:none!important;border:0!important;box-shadow:none!important;border-radius:0!important;overflow:visible!important'),
      r('._dpb-company > div:first-child', 'display:none!important'),
      // B35 (Agnar 30.09: „svo langt á milli úttekt og senda — þjappa, sameina í 1/3 eða 1/2 breidd"): raðirnar í rist,
      // 2–3 á breidd eftir plássi (lágmark 420 px hver) — Úttekt og Brunakerfi sama ár standa hlið við hlið.
      r('._dpb-company > div:nth-child(2)', 'padding:0!important;display:grid!important;grid-template-columns:repeat(auto-fill,minmax(min(100%,560px),1fr));gap:6px'),   // B50: 420 → 560 px — þrjú í röð brutu titil og stöðu í fjórar línur
      // B50: Skýrsla/Reikningur silfur, Senda dökkgrænn málmur; hausinn „sendu bæði í einu“ án „Samtals“-forskeytisins
      r('.b403-por-kafli .b403-hint::before', 'content:none'),
      r('._dpb-company > div:nth-child(2) > div > div:nth-child(2)', 'flex:1 1 auto;min-width:0'),
      r('._dpb-company > div:nth-child(2) > div > div:nth-child(2) > :first-child', 'white-space:nowrap'),
      r('._dpb-company button._dpb-rep,._dpb-company button._dpb-inv,._dpb-company button._dpb-inv-doc', SILVER_BTN + ';height:32px!important;padding:0 12px 0 10px!important;border-radius:7px!important;font-family:' + SANS + '!important;font-size:12px!important;font-weight:600!important;display:inline-flex!important;align-items:center!important;gap:6px!important;cursor:pointer;transition:box-shadow .15s,transform .05s'),
      r('._dpb-company button._dpb-rep svg,._dpb-company button._dpb-inv svg,._dpb-company button._dpb-inv-doc svg', 'width:15px;height:15px;color:#525b6b;flex:none'),
      r('._dpb-company button._dpb-rep:hover,._dpb-company button._dpb-inv:hover,._dpb-company button._dpb-inv-doc:hover', 'box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 0 0 1px rgba(201,42,42,.35),0 2px 6px rgba(0,0,0,.14)!important'),
      r('._dpb-company button._dpb-send', 'height:32px!important;padding:0 14px 0 11px!important;border-radius:7px!important;border:1px solid #04190b!important;background:linear-gradient(180deg,#3a7d52 0%,#1d5a33 45%,#0f3d21 100%)!important;color:#eef8f1!important;font-family:' + SANS + '!important;font-size:12px!important;font-weight:700!important;letter-spacing:.02em;text-shadow:0 1px 1px rgba(0,0,0,.6)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.22),inset 0 -1px 0 rgba(0,0,0,.35),0 0 14px -5px rgba(40,170,90,.6),0 2px 4px rgba(0,0,0,.28)!important;display:inline-flex!important;align-items:center!important;gap:7px!important;cursor:pointer;transition:box-shadow .15s,filter .15s'),
      r('._dpb-company button._dpb-send svg', 'width:14px;height:14px;color:#9fe3b6;flex:none'),
      r('._dpb-company button._dpb-send:hover', 'filter:brightness(1.12);box-shadow:inset 0 1px 0 rgba(255,255,255,.26),inset 0 -1px 0 rgba(0,0,0,.35),0 0 18px -4px rgba(40,190,100,.75),0 2px 6px rgba(0,0,0,.32)!important'),
      r('._dpb-company button._dpb-send:active,._dpb-company button._dpb-rep:active,._dpb-company button._dpb-inv:active,._dpb-company button._dpb-inv-doc:active', 'transform:translateY(1px)'),
      r('._dpb-company .b403-por-ikon', 'flex:none;width:30px;height:30px;border-radius:6px;border:1px solid rgba(20,24,34,.14);background:' + SILVER + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.1);display:inline-flex!important;align-items:center;justify-content:center;color:#b3261e;font-size:0!important'),
      r('._dpb-company .b403-por-ikon svg', 'width:16px;height:16px'),
      r('._dpb-company > div:nth-child(2) > div', LINE + ';padding:6px 10px!important;min-height:44px;display:flex;align-items:center;gap:8px;border:0!important')
    ].join('\n');
    // display:flex á valmyndinni vann UA-regluna [hidden]{display:none} — lokaðar valmyndir sáust opnar
    css += '\n' + P + '.b403-menu[hidden]{display:none!important}';
    // 08.12.2026 — þjappaður haus (Agnar: „gríðarlega illa skipulagt … þétt betur"): þéttari bil, minni
    // mánaðarbox, hægri dálkur (b403-haus-rw) fyllir auða svæðið, hjálpartextinn daufur neðst.
    css += '\n' + [
      P + '.b403-haus{padding:11px 18px 11px;gap:5px}',
      P + '.b403-haus-top{gap:24px;align-items:flex-start}',
      P + '.b403-talning{margin-top:1px;gap:7px}',
      P + '.b403-talning .tala{font-size:34px}',
      P + '.b403-talning .tlabel{font-size:14px}',
      P + '.b403-stika{margin-top:6px;width:100%;max-width:440px}',
      P + '.b403-skyring{margin-top:5px;font-size:10.5px;gap:12px}',
      P + '.b403-haus-rw{margin-left:auto;display:flex;flex-direction:column;align-items:flex-end;gap:9px;min-width:0}',
      P + '.b403-haus-rw .b403-arrod{border-top:none;padding-top:0;margin-top:0;gap:6px 8px;justify-content:flex-end}',
      P + '.b403-manudur{height:26px;padding:0 8px;margin-left:4px}',
      P + '.b403-manudur .mlabel{font-size:9px}',
      P + '.b403-manudur b{font-size:11px}',
      P + '.b403-manudur svg{width:11px;height:11px}',
      P + '.b403-arplata{height:26px}',
      P + '.b403-btn-litill{height:28px}',
      P + '.b403-haus .b403-samn-rod{gap:6px 14px;margin-top:2px}',
      P + '.b403-samn{min-height:34px;padding:5px 9px 5px 7px}',
      // 10.12.2026 (Agnar, Verkefnalisti: „taka stóra hvíta bakgrunninn burtu, gera hann gegnsæjan, samningstextann hvítan,
      // í gildi grænt … fallegra og meira compact"): röndin liggur gegnsæ á dökka hausnum; staðan ber litinn.
      P + '.b403-haus .b403-samn{background:transparent;border:1px solid rgba(255,255,255,.14);box-shadow:none;color:#fff;border-radius:8px;min-height:32px;padding:2px 4px 2px 5px;gap:8px}',
      P + '.b403-haus .b403-samn > svg{width:22px;height:22px;padding:4px;background:rgba(255,255,255,.08);box-shadow:none}',
      P + '.b403-haus .b403-samn .b403-samn-nafn{color:#fff!important}',
      P + '.b403-haus .b403-samn .b403-samn-nafn .lys{color:rgba(255,255,255,.62)!important}',
      P + '.b403-haus .b403-samn .sk-doc.rep,' + P + '.b403-haus .b403-samn .b403-yrs{color:#c9d1dd!important}',
      P + '.b403-haus .b403-samn .b403-plata{background:rgba(255,255,255,.08)!important;box-shadow:none!important;text-shadow:none!important;height:20px}',
      P + '.b403-haus .b403-samn .b403-plata.ok{border-color:rgba(94,229,154,.55)!important;background:rgba(31,157,87,.24)!important;color:#7bedb0!important}',
      P + '.b403-haus .b403-samn .b403-plata.ok i{background:#5ee59a!important}',
      P + '.b403-haus .b403-samn .b403-plata.vantar{border-color:rgba(255,140,130,.55)!important;background:rgba(226,85,85,.2)!important;color:#ffa49b!important}',
      P + '.b403-haus .b403-samn .b403-plata.gull{border-color:rgba(255,210,122,.55)!important;background:rgba(224,169,62,.2)!important;color:#ffd27a!important}',
      P + '.b403-haus .b403-samn .sk-samn-send,' + P + '.b403-haus .b403-samn .b403-meira,' + P + '.b403-haus .b403-samn .b403-btn-litill{height:26px!important;min-height:0!important;box-sizing:border-box!important;padding:0 9px!important;background:transparent!important;border:1px solid rgba(255,255,255,.2)!important;color:#eef1f4!important;box-shadow:none!important;text-shadow:none!important}',
      P + '.b403-haus .b403-samn .b403-btn-litill::before{display:none!important}',
      P + '.b403-stal{padding-top:6px}',
      P + '.b403-hint-bottom{margin:2px 10px 0;font-size:10px;opacity:.5;color:#d5dbe6;flex-basis:auto}',
      // Sími: heitið á einni línu, skjalið og takkarnir í línu fyrir neðan (heitið braut sig í þrjár línur, mælt 390 px 10.12).
      '@media(max-width:600px){' + P + '.b403-haus .b403-samn{flex-wrap:wrap;padding:5px 6px}' + P + '.b403-haus .b403-samn .b403-samn-nafn{white-space:nowrap}' + P + '.b403-haus .b403-samn .b403-samn-h{margin-left:0;width:100%;justify-content:flex-start;gap:6px}' + P + '.b403-haus .b403-samn .b403-skjal{flex:1 1 100%;min-width:0;overflow:hidden}' + P + '.b403-haus .b403-samn .sk-doc.rep{max-width:100%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}}',
      '@media(max-width:900px){' + P + '.b403-haus-top{flex-wrap:wrap}' + P + '.b403-haus-rw{margin-left:0;align-items:stretch;width:100%}' + P + '.b403-haus-rw .b403-arrod{justify-content:flex-start}' + P + '.b403-stika{max-width:100%}}'
    ].join('\n');
    var st = document.createElement('style'); st.id = 'skjol-403'; st.textContent = css; document.head.appendChild(st);
  }
})();
