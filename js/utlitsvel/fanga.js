/* === ÚTLITSVÉL · fanga.js — keyrt Í VAFRANUM á lifandi síðu (10.12.2026) ===
 *
 * Agnar 10.12.2026: „you first analyse the snapshot, frame everything in, and then I can drag boxes around, adjust the
 * sizes, change fonts color, and then you would make the code changes according to that mockup."
 *
 * Þetta er FYRSTA þrep Útlitsvélarinnar (docs/UTLITSVEL.md): les lifandi síðu og skilar RAMMATRÉ — hver kassi, texti og
 * tákn er sér rammi með mældri stöðu, stærð, lit og letri, og með slóð (CSS-veljara) á stakið sem hann kom úr.
 * smida.cjs breytir trénu í Design-striga; bera-saman.cjs les breytingar Agnars til baka sem lista á þessar sömu slóðir.
 *
 * Notkun (Playwright):
 *   await page.addScriptTag({ path: '<repo>/js/utlitsvel/fanga.js' });
 *   const snap = await page.evaluate(() => UVFanga.fanga({ raetur: ['._rf_card.is-open .rfa__head', ...], thema: 'bh2' }));
 *
 * Reglur:
 *  · LES AÐEINS. Snertir hvorki DOM né gögn (klónar SVG til að lesa það, ekkert er sett inn í síðuna).
 *  · Lykill ramma = slóð innan rótar + raðtala, ekki teljari — sama síða gefur sömu lykla við endurtöku, svo ein
 *    samanburðarvél dugar bæði fyrir breytingar Agnars og fyrir „breyttist eitthvað annað?" eftir kóðabreytingu.
 *  · Útkoman ber nöfn, kt og netföng kúnna: hún fer ALDREI í repó (repóin eru opinber).
 */
(function () {
  'use strict';

  var STYRING = { button: 1, a: 1, select: 1, input: 1, textarea: 1, label: 1, summary: 1 };
  var SLEPPA = { script: 1, style: 1, noscript: 1, template: 1, link: 1, meta: 1, head: 1, option: 1, optgroup: 1 };
  var STADA = /^(is-|has-|active$|on$|open$|selected$|hover$|focus$|current$|hidden$)/;

  function r2(v) { return Math.round(v * 100) / 100; }

  function litSest(c) {
    if (!c || c === 'transparent') return false;
    var m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return true;
    var p = m[1].split(/[,/]/);
    return p.length < 4 || parseFloat(p[3]) > 0;
  }

  function synilegt(cs) {
    return !(cs.display === 'none' || cs.visibility === 'hidden' || cs.visibility === 'collapse' || parseFloat(cs.opacity) === 0);
  }

  function hlid(cs, s) {
    var w = parseFloat(cs['border' + s + 'Width']) || 0;
    if (!w || cs['border' + s + 'Style'] === 'none' || !litSest(cs['border' + s + 'Color'])) return '';
    return r2(w) + 'px ' + cs['border' + s + 'Style'] + ' ' + cs['border' + s + 'Color'];
  }

  function malad(cs) {
    return litSest(cs.backgroundColor) || cs.backgroundImage !== 'none' || cs.boxShadow !== 'none' ||
      !!(hlid(cs, 'Top') || hlid(cs, 'Right') || hlid(cs, 'Bottom') || hlid(cs, 'Left'));
  }

  // ── Slóðir ──────────────────────────────────────────────────────────────────────────────────────────────────
  function bestiKlasi(el) {
    var cl = ((el.getAttribute && el.getAttribute('class')) || '').split(/\s+/);
    for (var i = 0; i < cl.length; i++) if (cl[i] && !STADA.test(cl[i]) && /^[A-Za-z_][\w-]*$/.test(cl[i])) return cl[i];
    return '';
  }
  function hluti(el) {
    if (el.id && /^[A-Za-z_][\w-]*$/.test(el.id) && !/\d{3,}/.test(el.id)) return '#' + el.id;
    var k = bestiKlasi(el);
    return k ? '.' + k : el.tagName.toLowerCase();
  }
  // Slóð á stakið: mest þrír nefndir forfeður (ekki út fyrir `mork`) + stakið sjálft; raðtala ef fleiri en eitt passar.
  function slod(el, mork, leitIn) {
    var parts = [hluti(el)], p = el.parentElement, n = 0;
    if (parts[0].charAt(0) !== '#') {
      while (p && p !== mork && p !== document.documentElement && n < 3) {
        var h = hluti(p);
        if (h.charAt(0) === '#') { parts.unshift(h); break; }
        if (h.charAt(0) === '.') { parts.unshift(h); n++; }
        p = p.parentElement;
      }
    }
    var sel = parts.join(' '), all = [];
    try { all = (leitIn || document).querySelectorAll(sel); } catch (e) { all = []; }
    var i = Array.prototype.indexOf.call(all, el);
    return { sel: sel, i: all.length > 1 ? i : -1 };
  }

  // ── Stíll kassa ─────────────────────────────────────────────────────────────────────────────────────────────
  function kassaStill(cs, st, urls) {
    if (litSest(cs.backgroundColor)) st['background-color'] = cs.backgroundColor;
    if (cs.backgroundImage !== 'none') {
      st['background-image'] = cs.backgroundImage;
      if (/url\(/.test(cs.backgroundImage)) {
        st['background-size'] = cs.backgroundSize;
        st['background-position'] = cs.backgroundPosition;
        st['background-repeat'] = cs.backgroundRepeat;
        cs.backgroundImage.replace(/url\(\s*["']?([^"')]+)["']?\s*\)/g, function (_, u) { if (!/^data:/.test(u) && urls.indexOf(u) < 0) urls.push(u); return _; });
      } else if (cs.backgroundSize !== 'auto' || !/^0% 0%$|^0px 0px$/.test(cs.backgroundPosition)) {
        if (cs.backgroundSize !== 'auto') st['background-size'] = cs.backgroundSize;
        if (!/^0% 0%$|^0px 0px$/.test(cs.backgroundPosition)) st['background-position'] = cs.backgroundPosition;
        if (cs.backgroundRepeat !== 'repeat') st['background-repeat'] = cs.backgroundRepeat;
      }
    }
    var t = hlid(cs, 'Top'), r = hlid(cs, 'Right'), b = hlid(cs, 'Bottom'), l = hlid(cs, 'Left');
    if (t && t === r && t === b && t === l) st.border = t;
    else { if (t) st['border-top'] = t; if (r) st['border-right'] = r; if (b) st['border-bottom'] = b; if (l) st['border-left'] = l; }
    if (cs.borderRadius && !/^0px( 0px)*$/.test(cs.borderRadius)) st['border-radius'] = cs.borderRadius;
    if (cs.boxShadow !== 'none') st['box-shadow'] = cs.boxShadow;
    if (parseFloat(cs.opacity) < 1) st.opacity = cs.opacity;
    if (cs.filter && cs.filter !== 'none') st.filter = cs.filter;
    var bf = cs.backdropFilter || cs.webkitBackdropFilter;
    if (bf && bf !== 'none') st['backdrop-filter'] = bf;
    return st;
  }

  function leturStill(cs, st) {
    st['font-family'] = cs.fontFamily;
    st['font-size'] = cs.fontSize;
    st['font-weight'] = cs.fontWeight;
    if (cs.fontStyle !== 'normal') st['font-style'] = cs.fontStyle;
    if (cs.letterSpacing !== 'normal' && cs.letterSpacing !== '0px') st['letter-spacing'] = cs.letterSpacing;
    if (cs.textTransform !== 'none') st['text-transform'] = cs.textTransform;
    if (cs.textDecorationLine && cs.textDecorationLine !== 'none') st['text-decoration'] = cs.textDecorationLine;
    if (cs.textShadow !== 'none') st['text-shadow'] = cs.textShadow;
    st.color = cs.color;
    return st;
  }

  // Línulegi hluti ummyndana forfeðra (snúningur/speglun) — tákn í snúnum hnappi (ör sem snýr við) halda snúningnum.
  function ummyndun(el, mork) {
    var m = [1, 0, 0, 1], p = el;
    while (p && p !== mork.parentElement && p.nodeType === 1) {
      var t = getComputedStyle(p).transform;
      if (t && t !== 'none') {
        var q = t.match(/matrix\(([^)]+)\)/);
        if (q) {
          var a = q[1].split(',').map(parseFloat);
          m = [a[0] * m[0] + a[2] * m[1], a[1] * m[0] + a[3] * m[1], a[0] * m[2] + a[2] * m[3], a[1] * m[2] + a[3] * m[3]];
        }
      }
      p = p.parentElement;
    }
    var eins = Math.abs(m[0] - 1) < 0.001 && Math.abs(m[1]) < 0.001 && Math.abs(m[2]) < 0.001 && Math.abs(m[3] - 1) < 0.001;
    return eins ? '' : 'matrix(' + m.map(function (v) { return r2(v); }).join(', ') + ', 0, 0)';
  }

  function fanga(opts) {
    opts = opts || {};
    var raetur = (opts.raetur || []).map(function (s) { return typeof s === 'string' ? document.querySelector(s) : s; }).filter(Boolean);
    if (!raetur.length) throw new Error('UVFanga: engin rót fannst (' + JSON.stringify(opts.raetur) + ')');
    var kassar = raetur.map(function (e) { return e.getBoundingClientRect(); });
    var O = {
      left: Math.min.apply(null, kassar.map(function (b) { return b.left; })),
      top: Math.min.apply(null, kassar.map(function (b) { return b.top; })),
      right: Math.max.apply(null, kassar.map(function (b) { return b.right; })),
      bottom: Math.max.apply(null, kassar.map(function (b) { return b.bottom; }))
    };
    // klippa: 'gluggi' → aðeins það sem sést í glugganum (heil síða getur verið þúsundir ramma og margir skjáir á hæð).
    if (opts.klippa === 'gluggi') O = { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
    var urls = [], letur = {}, lyklar = {}, ath = [];

    function lykill(grunnur) { lyklar[grunnur] = (lyklar[grunnur] || 0) + 1; return lyklar[grunnur] === 1 ? grunnur : grunnur + '~' + lyklar[grunnur]; }
    function skraLetur(cs) {
      var f = cs.fontFamily.split(',')[0].trim().replace(/^["']|["']$/g, '');
      (letur[f] || (letur[f] = {}))[cs.fontWeight] = 1;
    }
    function rammi(g, el, rotI, rot, vidbot, b) {
      var s = slod(el, null, null), inn = slod(el, rot, rot);
      var k = 'r' + rotI + ' ' + (el === rot ? '(rót)' : inn.sel + (inn.i >= 0 ? '[' + inn.i + ']' : '')) + (vidbot || '');
      return { k: lykill(k), g: g, src: s.sel, si: s.i, tag: el.tagName.toLowerCase(), x: r2(b.left - O.left), y: r2(b.top - O.top), w: r2(b.width), h: r2(b.height), st: {}, born: [] };
    }

    // ── Texti: ein textanóða = einn rammi; brotinn texti heldur línuskilunum eins og þau standa á skjánum ──────
    function texti(node, el, cs, foreldri, rotI, rot, nr) {
      var raw = node.nodeValue;
      if (!/\S/.test(raw)) return;
      var pre = /^pre/.test(cs.whiteSpace), s = 0, e = raw.length;
      if (!pre) { while (s < e && /\s/.test(raw.charAt(s))) s++; while (e > s && /\s/.test(raw.charAt(e - 1))) e--; }
      var rg = document.createRange();
      rg.setStart(node, s); rg.setEnd(node, e);
      var rects = Array.prototype.filter.call(rg.getClientRects(), function (r) { return r.width > 0 && r.height > 0; });
      if (!rects.length) return;
      var linur = [];
      rects.forEach(function (r) {
        var L = linur[linur.length - 1];
        if (L && Math.abs(r.top - L.top) < r.height / 2) { L.left = Math.min(L.left, r.left); L.right = Math.max(L.right, r.right); L.bottom = Math.max(L.bottom, r.bottom); }
        else linur.push({ left: r.left, right: r.right, top: r.top, bottom: r.bottom });
      });
      var txt, f;
      var minL = Math.min.apply(null, linur.map(function (l) { return l.left; })), maxR = Math.max.apply(null, linur.map(function (l) { return l.right; }));
      var bx = { left: minL, top: linur[0].top, width: maxR - minL, height: linur[linur.length - 1].bottom - linur[0].top };
      f = rammi('text', el, rotI, rot, ' /texti' + (nr || ''), bx);
      leturStill(cs, f.st); skraLetur(cs);
      if (linur.length === 1) {
        txt = pre ? raw.slice(s, e) : raw.slice(s, e).replace(/\s+/g, ' ');
        f.st['white-space'] = 'nowrap';
        f.st['line-height'] = r2(bx.height) + 'px';
      } else {
        var hl = linur.map(function () { return ''; }), c = document.createRange(), li = 0;
        for (var i = s; i < e; i++) {
          c.setStart(node, i); c.setEnd(node, i + 1);
          var cr = c.getClientRects()[0];
          if (cr) { for (var j = 0; j < linur.length; j++) if (Math.abs(cr.top - linur[j].top) < (linur[j].bottom - linur[j].top) / 2) { li = j; break; } }
          var ch = raw.charAt(i);
          if (/\s/.test(ch) && !pre) { if (cr && !/ $/.test(hl[li])) hl[li] += ' '; }
          else hl[li] += ch;
        }
        txt = hl.map(function (x) { return x.replace(/^ +| +$/g, ''); }).join('\n');
        f.st['white-space'] = 'pre';
        f.st['line-height'] = r2((linur[linur.length - 1].top - linur[0].top) / (linur.length - 1)) + 'px';
        if (linur[0].left - minL > 1) f.st['text-indent'] = r2(linur[0].left - minL) + 'px';
        f.linur = linur.length;
      }
      // Texti sem síðan klippir („…") má ekki flæða út í skyndimyndinni.
      var a = el, klipp = null;
      while (a && a !== rot.parentElement) {
        var ac = getComputedStyle(a);
        if (ac.overflowX !== 'visible') { klipp = { r: a.getBoundingClientRect().right - (parseFloat(ac.borderRightWidth) || 0), to: ac.textOverflow }; break; }
        a = a.parentElement;
      }
      if (klipp && bx.left + bx.width > klipp.r + 0.5 && klipp.r > bx.left) {
        f.w = r2(klipp.r - bx.left); f.klippt = 1;
        f.st.overflow = 'hidden';
        if (klipp.to === 'ellipsis') f.st['text-overflow'] = 'ellipsis';
      }
      f.t = txt;
      foreldri.born.push(f);
    }

    // ── SVG-tákn: afrit með reiknuðum lit og strikþykkt skrifað beint á það (klasar appsins fylgja ekki á strigann) ──
    function takn(el, cs, b, foreldri, rotI, rot) {
      var kl = el.cloneNode(true);
      var a = [el].concat(Array.prototype.slice.call(el.querySelectorAll('*')));
      var k = [kl].concat(Array.prototype.slice.call(kl.querySelectorAll('*')));
      var rs = null;
      for (var i = 0; i < a.length; i++) {
        var c = getComputedStyle(a[i]);
        if (c.display === 'none') { k[i].setAttribute('display', 'none'); continue; }
        var v = { fill: c.fill, stroke: c.stroke, 'stroke-width': c.strokeWidth, 'stroke-linecap': c.strokeLinecap, 'stroke-linejoin': c.strokeLinejoin };
        if (parseFloat(c.opacity) < 1 && i) v.opacity = c.opacity;
        k[i].removeAttribute('class'); k[i].removeAttribute('style');
        Object.keys(v).forEach(function (p) { if (!i || !rs || rs[p] !== v[p]) k[i].setAttribute(p, v[p]); });
        if (!i) rs = v;
      }
      // Tákn með fyllingu (padding), ramma eða bakgrunni (t.d. hliðarstikan: 12 px tákn í 22×26 px lituðum reit):
      // teikningin fyllir aðeins INNRA boxið. Reiturinn sjálfur verður sér kassi á bak við, annars yrði táknið of stórt.
      var bl = parseFloat(cs.borderLeftWidth) || 0, bt = parseFloat(cs.borderTopWidth) || 0, br = parseFloat(cs.borderRightWidth) || 0, bb = parseFloat(cs.borderBottomWidth) || 0;
      var pl = parseFloat(cs.paddingLeft) || 0, pt = parseFloat(cs.paddingTop) || 0, pr = parseFloat(cs.paddingRight) || 0, pb = parseFloat(cs.paddingBottom) || 0;
      var heill = b;
      if (bl + bt + br + bb + pl + pt + pr + pb > 0.5 && b.width - bl - br - pl - pr > 0 && b.height - bt - bb - pt - pb > 0) {
        b = { left: heill.left + bl + pl, top: heill.top + bt + pt, width: heill.width - bl - br - pl - pr, height: heill.height - bt - bb - pt - pb };
      }
      if (malad(cs)) {
        var bak = rammi('box', el, rotI, rot, ' /bak', heill);
        kassaStill(cs, bak.st, urls);
        delete bak.st.filter;
        foreldri.born.push(bak);
      }
      kl.setAttribute('width', r2(b.width)); kl.setAttribute('height', r2(b.height));
      kl.setAttribute('aria-hidden', 'true');
      kl.removeAttribute('id');
      var f = rammi('icon', el, rotI, rot, '', b);
      f.svg = kl.outerHTML.replace(/\s+/g, ' ').replace(/> </g, '><');
      if (parseFloat(cs.opacity) < 1) f.st.opacity = cs.opacity;
      if (cs.filter && cs.filter !== 'none') f.st.filter = cs.filter;
      var um = ummyndun(el, rot); if (um) f.st.transform = um;
      foreldri.born.push(f);
    }

    // ── ::before / ::after: strik, ljómalínur, grímu-tákn og texti úr content ───────────────────────────────────
    var maelir = null;
    function textaBreidd(ps, t) { maelir = maelir || document.createElement('canvas').getContext('2d'); maelir.font = ps.font; return maelir.measureText(t).width; }
    function gervi(el, hvort, foreldri, b, cs, rotI, rot) {
      var ps = getComputedStyle(el, hvort), c = ps.content;
      if (!c || c === 'none' || c === 'normal' || ps.display === 'none' || !synilegt(ps)) return;
      var txt = '', m = c.match(/^"([\s\S]*)"$/);
      if (m) txt = m[1].replace(/\\"/g, '"').replace(/\\([0-9a-fA-F]{1,6}) ?/g, function (_, h) { return String.fromCodePoint(parseInt(h, 16)); });
      else if (/^attr\(/.test(c)) txt = el.getAttribute(c.replace(/^attr\(\s*|\s*\)$/g, '')) || '';
      var gr = ps.webkitMaskImage && ps.webkitMaskImage !== 'none' ? ps.webkitMaskImage : (ps.maskImage && ps.maskImage !== 'none' ? ps.maskImage : '');
      var w = parseFloat(ps.width), h = parseFloat(ps.height);
      var hefurStaerd = w > 0 && h > 0;
      if (!txt && !(hefurStaerd && (malad(ps) || gr))) return;
      if (txt && !hefurStaerd) { w = textaBreidd(ps, txt); h = parseFloat(ps.lineHeight) || parseFloat(ps.fontSize) * 1.5; }
      var bl = parseFloat(cs.borderLeftWidth) || 0, bt = parseFloat(cs.borderTopWidth) || 0, br = parseFloat(cs.borderRightWidth) || 0, bb = parseFloat(cs.borderBottomWidth) || 0;
      var pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0, pt = parseFloat(cs.paddingTop) || 0, pb = parseFloat(cs.paddingBottom) || 0;
      var ml = parseFloat(ps.marginLeft) || 0, mt = parseFloat(ps.marginTop) || 0, mr = parseFloat(ps.marginRight) || 0;
      var x, y, aetl = 0;
      if (ps.position === 'absolute' || ps.position === 'fixed') {
        var cb = el, cbs = cs;
        while (cb && getComputedStyle(cb).position === 'static' && cb.parentElement) cb = cb.parentElement;
        var cr = cb.getBoundingClientRect(); cbs = getComputedStyle(cb);
        var cl = cr.left + (parseFloat(cbs.borderLeftWidth) || 0), ct = cr.top + (parseFloat(cbs.borderTopWidth) || 0);
        var crr = cr.right - (parseFloat(cbs.borderRightWidth) || 0), cbb = cr.bottom - (parseFloat(cbs.borderBottomWidth) || 0);
        x = ps.left !== 'auto' ? cl + parseFloat(ps.left) + ml : (ps.right !== 'auto' ? crr - parseFloat(ps.right) - w - mr : b.left + bl + pl);
        y = ps.top !== 'auto' ? ct + parseFloat(ps.top) + mt : (ps.bottom !== 'auto' ? cbb - parseFloat(ps.bottom) - h : b.top + bt + pt);
      } else {
        // Í flæði: staðan er ekki mælanleg beint — áætluð út frá innra boxi staksins.
        aetl = 1;
        var ix0 = b.left + bl + pl, ix1 = b.right - br - pr, iy0 = b.top + bt + pt, iy1 = b.bottom - bb - pb;
        var annad = el.textContent.replace(/\s+/g, '') !== '' && Array.prototype.some.call(el.childNodes, function (n) {
          return (n.nodeType === 3 && /\S/.test(n.nodeValue)) || (n.nodeType === 1 && getComputedStyle(n).display !== 'none' && n.getBoundingClientRect().width > 0);
        });
        var hittGervi = getComputedStyle(el, hvort === '::before' ? '::after' : '::before');
        var hittTil = hittGervi.content && hittGervi.content !== 'none' && hittGervi.content !== 'normal' && hittGervi.display !== 'none';
        if (!annad && !hittTil) x = (ix0 + ix1) / 2 - w / 2;
        else x = hvort === '::before' ? ix0 + ml : ix1 - w - mr;
        y = (iy0 + iy1) / 2 - h / 2;
      }
      var bx = { left: x, top: y, width: w, height: h };
      var f;
      if (gr) {
        var d = gr.match(/url\(\s*["']?data:image\/svg\+xml(;base64)?,([^"')]+)["']?\s*\)/);
        if (d) {
          var svg = d[1] ? atob(d[2]) : decodeURIComponent(d[2]);
          var lit = ps.backgroundColor;
          svg = svg.replace(/(stroke|fill)=(["'])(#000|#000000|black|currentColor)\2/gi, '$1=$2' + lit + '$2')
                   .replace(/<svg /, '<svg width="' + r2(w) + '" height="' + r2(h) + '" aria-hidden="true" ');
          f = rammi('icon', el, rotI, rot, ' ' + hvort, bx);
          f.svg = svg;
          if (ps.filter && ps.filter !== 'none') f.st.filter = ps.filter;
          var um = ummyndun(el, rot); if (um) f.st.transform = um;
        } else {
          f = rammi('box', el, rotI, rot, ' ' + hvort, bx);
          kassaStill(ps, f.st, urls);
          ath.push('gríma sem er ekki data-SVG á ' + f.src + hvort + ' — teiknuð sem litaður kassi');
        }
      } else if (txt) {
        f = rammi('text', el, rotI, rot, ' ' + hvort, bx);
        leturStill(ps, f.st); skraLetur(ps);
        f.st['white-space'] = 'nowrap'; f.st['line-height'] = r2(h) + 'px';
        f.t = txt;
      } else {
        f = rammi('box', el, rotI, rot, ' ' + hvort, bx);
        kassaStill(ps, f.st, urls);
      }
      if (aetl) f.aetl = 1;
      f.gervi = hvort;
      foreldri.born.push(f);
    }

    function ganga(el, foreldri, rotI, rot) {
      var tag = el.tagName.toLowerCase();
      if (SLEPPA[tag]) return;
      var cs = getComputedStyle(el);
      if (!synilegt(cs)) return;
      var b = el.getBoundingClientRect();
      if (el !== rot && (b.right < O.left - 1 || b.left > O.right + 1 || b.bottom < O.top - 1 || b.top > O.bottom + 1) && b.width > 0) return;
      if (tag === 'svg') { if (b.width > 0 && b.height > 0) takn(el, cs, b, foreldri, rotI, rot); return; }
      if (tag === 'img' || tag === 'canvas' || tag === 'video' || tag === 'iframe') {
        if (!(b.width > 0 && b.height > 0)) return;
        var im = rammi('img', el, rotI, rot, '', b);
        im.url = tag === 'img' ? (el.currentSrc || el.src || '') : '';
        if (im.url && !/^data:/.test(im.url) && urls.indexOf(im.url) < 0) urls.push(im.url);
        im.alt = el.getAttribute('alt') || tag;
        if (cs.objectFit && cs.objectFit !== 'fill') im.st['object-fit'] = cs.objectFit;
        kassaStill(cs, im.st, urls);
        foreldri.born.push(im);
        return;
      }
      var mark = foreldri;
      if ((el === rot || malad(cs) || STYRING[tag]) && b.width > 0 && b.height > 0) {
        mark = rammi('box', el, rotI, rot, '', b);
        kassaStill(cs, mark.st, urls);
        if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') mark.st.overflow = 'hidden';
        // Gegnsær rammi (t.d. 1px solid transparent á hliðarstikuhnöppum) er ekki skrifaður í stílinn — þá má hann
        // ekki heldur hliðra börnunum, annars lenda þau 1 px of langt til hægri og niður.
        mark.bl = hlid(cs, 'Left') ? parseFloat(cs.borderLeftWidth) || 0 : 0; mark.bt = hlid(cs, 'Top') ? parseFloat(cs.borderTopWidth) || 0 : 0;
        foreldri.born.push(mark);
      }
      gervi(el, '::before', mark, b, cs, rotI, rot);
      if (tag === 'select' || tag === 'input' || tag === 'textarea') {
        var gerd = (el.getAttribute('type') || '').toLowerCase();
        if (gerd !== 'checkbox' && gerd !== 'radio' && gerd !== 'hidden' && gerd !== 'file' && gerd !== 'range' && gerd !== 'color') {
          var gildi = tag === 'select' ? (el.selectedOptions && el.selectedOptions[0] ? el.selectedOptions[0].textContent : '') : (el.value || '');
          var stadg = !gildi && el.getAttribute('placeholder');
          var t = (gildi || stadg || '').replace(/\s+/g, ' ').trim();
          if (t) {
            var bl = parseFloat(cs.borderLeftWidth) || 0, bt = parseFloat(cs.borderTopWidth) || 0, br = parseFloat(cs.borderRightWidth) || 0, bb = parseFloat(cs.borderBottomWidth) || 0;
            var pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0, pt = parseFloat(cs.paddingTop) || 0, pb = parseFloat(cs.paddingBottom) || 0;
            var lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4;
            var ih = b.height - bt - bb - pt - pb;
            if (tag === 'select') pl += 4;   // innri spássía fellilista í Chrome
            var fr = rammi('text', el, rotI, rot, ' /gildi', { left: b.left + bl + pl, top: tag === 'textarea' ? b.top + bt + pt : b.top + bt + pt + (ih - lh) / 2, width: b.width - bl - br - pl - pr - (tag === 'select' ? 18 : 0), height: lh });
            leturStill(cs, fr.st); skraLetur(cs);
            if (stadg) fr.st.color = getComputedStyle(el, '::placeholder').color;
            fr.st['white-space'] = 'nowrap'; fr.st['line-height'] = r2(lh) + 'px'; fr.st.overflow = 'hidden';
            fr.t = t; fr.klippt = 1; fr.styring = tag;
            mark.born.push(fr);
            if (tag === 'select') {
              var or = rammi('icon', el, rotI, rot, ' /or', { left: b.right - br - 19, top: b.top + (b.height - 10) / 2, width: 10, height: 10 });
              or.svg = '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="' + cs.color + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
              mark.born.push(or);
            }
          }
        }
      } else {
        var nr = 0;
        // Skuggarót (t.d. Þjónustuborðið): það sem sést býr þar, ekki í ljósu börnunum. <slot> vísar á úthlutuð börn.
        var kn = el.shadowRoot ? el.shadowRoot.childNodes : (tag === 'slot' && el.assignedNodes ? el.assignedNodes({ flatten: true }) : el.childNodes);
        for (var ni = 0; ni < kn.length; ni++) {
          var n = kn[ni];
          if (n.nodeType === 3) { texti(n, n.parentElement || el, n.parentElement ? getComputedStyle(n.parentElement) : cs, mark, rotI, rot, nr); if (/\S/.test(n.nodeValue)) nr++; }
          else if (n.nodeType === 1) ganga(n, mark, rotI, rot);
        }
      }
      gervi(el, '::after', mark, b, cs, rotI, rot);
    }

    var tre = { born: [] };
    raetur.forEach(function (rot, i) { ganga(rot, tre, i, rot); });

    // Grunnlitur strigans: næsti forfaðir rótar með sýnilegan bakgrunnslit.
    var bak = '', p = raetur[0].parentElement;
    while (p && !bak) { var pc = getComputedStyle(p); if (litSest(pc.backgroundColor)) bak = pc.backgroundColor; p = p.parentElement; }

    var fjoldi = 0;
    (function telja(l) { l.forEach(function (f) { fjoldi++; telja(f.born); }); })(tre.born);

    var ut = {
      utgafa: 1,
      slod: location.origin + location.pathname + location.hash,
      timi: new Date().toISOString(),
      gluggi: { w: window.innerWidth, h: window.innerHeight, dpr: window.devicePixelRatio },
      thema: opts.thema || '',
      raetur: opts.raetur.map(function (s) { return typeof s === 'string' ? s : slod(s, null, null).sel; }),
      klippa: opts.klippa || '',
      w: r2(O.right - O.left), h: r2(O.bottom - O.top),
      bakgrunnur: bak || 'rgb(255, 255, 255)',
      letur: Object.keys(letur).map(function (f) { return { nafn: f, thyngdir: Object.keys(letur[f]).sort() }; }),
      myndir: urls,
      fjoldi: fjoldi,
      ath: ath,
      born: tre.born
    };
    return fetch('/build.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
      .then(function (bj) { ut.build = bj && bj.commit ? bj.commit : ''; return ut; });
  }

  window.UVFanga = { fanga: fanga };
})();
