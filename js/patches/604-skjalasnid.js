/* === SKJALASNIÐ (604) — 30.12.2026 ===
   Agnar: „geturðu prófað að setja allar tegundirnar af skýrslunum og reikningstýpum í þetta form" · „fyndu kanski öll skjöl, skjalagerð í
   kerfinu og samræmdu útlitið á þeim öllum" · „Jú ég held að það megi bara keyra í gegn að setja þetta á allt".

   EITT ÚTLIT á öll skjöl sem kerfið býr til: útlit Heildarsamningsins (602). Merkið, stílarnir og letrið búa ÞAR og eru sótt þaðan
   (BrunavarnaSamningur.utlit); hér eru byggingareiningarnar sem hin skjölin nota og það sem þau eiga sameiginlegt.

   SMÍÐI:    Skjalasnid.sida({...}) → ein síða · Skjalasnid.skjal({ titill, sidur, css }) → heilt HTML-skjal sem stillir sig sjálft.
             `css` = stílar sem aðeins þetta skjal þarf (forskeyti á klösum, t.d. `.bk-`), svo sniðið sjálft haldist lítið.
   EININGAR: kort · adilar · tafla · reitir · samtolur · texti · listi · hakalisti · undirskrift · myndreitur · athugasemd · les.
   SNIÐA:    snida(d) keyrir INNI í skjalinu (forskoðun, prentgluggi, PDF-rammi): þéttir, og komist efnið ekki á blaðið færast heil kort
             á næstu síðu og löng tafla skiptist á línumörkum með hausinn endurtekinn. Má keyra aftur.
   PDF:      pdf(html) / pdfBlob(html) teikna skjalið með teiknara 602 (mynd af síðunni + textalag).
   TEXTALAG: skjöl sem önnur tól LESA (úttektarskýrsla, reikningur) bera lestexta í gamla orðalaginu: les('…') og data-les="1", á síðu
             með lesTexti: true. Þá fer AÐEINS hann í textalag PDF-skjalsins, svo lesararnir (lokaathugun reiknings, Drive-lesarinn,
             _bunadur í Brunahólfi) sjá sama texta og áður og ekkert telst tvisvar.
   NEYÐARROFI: app_settings.skjalasnid.gamalt = true → öll skjöl í gamla útlitinu. Bregðist PDF-teikningin fer skjalið líka út í því gamla
             (hver smiður heldur sínum gamla teiknara til vara).
   Skrifar ekkert og sendir ekkert. */
(() => {
  if (window.Skjalasnid) return;

  const B = () => window.BrunavarnaSamningur || null;
  const U = () => { const b = B(); return (b && b.utlit) || null; };
  const stilling = () => { try { const A = window.AppSettings; return (A && A.path && A.path('skjalasnid')) || {}; } catch (_) { return {}; } };
  const virkt = () => !!U() && !stilling().gamalt;

  // Viðbót við stíla 602: töflur, reitir, samtölur, lestexti. Sömu litir og mál.
  const VID = [
    '@media screen{body[data-zoom] .sida{height:auto;min-height:296.8mm;overflow:visible}body[data-zoom] .sida.ls{min-height:209.8mm}}',
    // Langsnið (sida({ ls: true })): A4 á hlið, fyrir breiðar töflur og teikningar. Nefnd prentsíða, svo upprétt og langsnið geta staðið í sama skjali.
    '@page ls{size:A4 landscape;margin:0}.sida.ls{page:ls;width:297mm;height:209.8mm}',
    '.th{font-size:11.5px;color:#4a5b7a;text-align:right;line-height:1.4;max-width:48%}.th b{display:block;color:#0b1c3d;font-weight:600;font-size:13.5px}',
    '.kx{margin-left:auto;color:#4a5b7a;font-size:11.5px;white-space:nowrap}',
    '.inn{padding:calc(7px + 3px*var(--k)) 16px calc(7px + 3px*var(--k));color:#26385b}',
    '.tx{padding:calc(8px + 4px*var(--k)) 16px calc(10px + 4px*var(--k));color:#26385b;white-space:pre-line;overflow-wrap:anywhere}',
    '.tf{width:100%;border-collapse:collapse}',
    '.tf th{font-weight:600;font-size:10.5px;letter-spacing:.06em;text-transform:uppercase;text-align:left;color:#fff;background:linear-gradient(180deg,#12396c,#0a244a);padding:calc(5px + 2px*var(--k)) 16px}',
    '.tf td{padding:calc(3.6px + 3.4px*var(--k)) 16px;border-bottom:1px solid #e3ebf6;color:#26385b;vertical-align:top}.tf tbody tr:last-child td{border-bottom:0}',
    '.tf .r{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.tf .c{text-align:center;white-space:nowrap;font-variant-numeric:tabular-nums}',
    '.tf td b,.tf td.f{color:#0b1c3d;font-weight:600}.tf td small{color:#6b7a95;font-size:11px}',
    '.tf .fy td{padding-top:calc(7px + 3px*var(--k));color:#b34105;font-weight:600;font-size:11px;letter-spacing:.12em;text-transform:uppercase;border-bottom:1px solid #ff6702}',
    '.tf.tt th,.tf.tt td{padding-left:8px;padding-right:8px}.tf.tt th:first-child,.tf.tt td:first-child{padding-left:16px}.tf.tt th:last-child,.tf.tt td:last-child{padding-right:16px}',
    '.tf .da td{color:#9aa6ba}.tf .al td{border-top:1.5px solid #0b2851;border-bottom:0;font-weight:600;color:#0b1c3d;background:#f6faff}.tf .al td .sx{font-size:15px;font-weight:700}',
    '.tf .hak{vertical-align:-3px;margin-right:6px;width:14px;height:14px}.ek{color:#c62828;font-weight:600}',
    '.sa{display:flex;justify-content:flex-end;padding:calc(8px + 4px*var(--k)) 16px calc(12px + 4px*var(--k));border-top:1px solid #e3ebf6}.sa>div{width:310px}',
    '.sa .r{display:flex;justify-content:space-between;gap:24px;padding:2.5px 0;color:#4a5b7a}.sa .r b{color:#0b1c3d;font-weight:600;font-variant-numeric:tabular-nums}',
    '.sa .alls{margin-top:7px;padding:8px 14px;border-radius:7px;color:#dbe6f6;font-weight:500;background:linear-gradient(180deg,#12396c,#092248);border-bottom:3px solid #ff6702;align-items:center}.sa .alls b{color:#fff;font-size:19px;font-weight:700}',
    '.gr{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 28px;padding:calc(5px + 3px*var(--k)) 16px calc(9px + 3px*var(--k))}.gr.e{grid-template-columns:1fr}',
    '.gr>div{display:flex;justify-content:space-between;gap:12px;border-bottom:1px solid #e3ebf6;padding:calc(3px + 2.6px*var(--k)) 0}.gr span{color:#4a5b7a}.gr b{font-weight:600;text-align:right;overflow-wrap:anywhere}',
    '.tvo{display:grid;grid-template-columns:1fr 1fr;gap:12px;align-items:start}',
    '.vi{margin:0 16px calc(9px + 3px*var(--k));background:#f6faff;border:1px solid #d6e0ef;border-radius:7px;padding:7px 12px;color:#3d4f70;font-size:11.5px;line-height:1.45}.vi b{display:block;color:#0b1c3d;font-weight:600}',
    '.ns{display:flex;align-items:center;gap:14px;padding:calc(9px + 4px*var(--k)) 16px}.ns span{color:#4a5b7a}.ns b{font-size:17px;font-weight:700;letter-spacing:.03em}',
    '.sm{padding:0 16px calc(9px + 3px*var(--k));font-size:10.5px;line-height:1.45;color:#4a5b7a}',
    '.at{font-size:10.5px;color:#4a5b7a;text-align:center;line-height:1.5}.buid main>.at{margin-top:auto}.buid main>.un+.at,.buid main>.at+.un{margin-top:0}',
    '.un.th2{padding-top:calc(22px + 6px*var(--k))}.un .l>div.e{flex:0 0 46%}.un.v b{font-size:14px}',
    '.kr{display:inline-block;border-radius:6px;padding:1px 9px;font-weight:600;font-size:11.5px;color:#8a1c1c;background:#fdecea;border:1px solid #f1b5b0}',
    '.mr{display:flex;align-items:center;justify-content:center;border:1.5px dashed #b9c8de;border-radius:7px;background:#f6faff;color:#6b7a95;font-size:11.5px}',
    '.ul{padding:calc(7px + 3px*var(--k)) 16px calc(9px + 3px*var(--k)) 32px}',
    '.pi:empty{display:none}',
    // Lestextinn: ósýnilegur á blaðinu, stendur þar sem hann er skrifaður og tekur ekkert pláss. !important: reglur eins og `.ad span{color}` og
    // `.gr span` eru sértækari en `.les` ein og lituðu hann (sást sem smátt letur ofan í kortinu í fyrstu prufu 30.12.2026).
    '.les{position:absolute!important;white-space:pre!important;color:transparent!important;font:400 6px/1.3 Poppins,system-ui,sans-serif!important;display:block!important;margin:0!important;padding:0!important;border:0!important;background:none!important;pointer-events:none;user-select:none;letter-spacing:0!important;text-transform:none!important}'
  ].join('');
  const css = () => { const u = U(); return (u ? u.CSS : '') + VID; };

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const thus = n => String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const kr = n => (n < 0 ? '−' : '') + thus(n) + ' kr';
  const hakSvg = () => { const u = U(); return u ? u.HAK : ''; };
  const VID_OKKUR = ['kt. 600508-0400', 'Helluhrauni 10, 220 Hafnarfjörður', 'Sími 565 4080'];

  // Lestexti fyrir textalag PDF-skjalsins. Fylki → hver strengur á sinni línu.
  const les = t => { const l = (Array.isArray(t) ? t : [t]).map(x => String(x == null ? '' : x)).filter(x => x.trim()); return l.length ? '<span class="les">' + l.map(esc).join('\n') + '</span>' : ''; };

  // Kortin eru númeruð frá 1 í hverju skjali: kalla á nytt() á undan hverju skjali (smíðin er samfelld, engin bið á milli).
  let nr = 0;
  const nytt = () => { nr = 0; };
  // Tómt heiti = kort án hauss (t.d. frjáls texti sem á enga fyrirsögn í skjalinu); það fær ekkert númer.
  const kort = (heiti, inn, o) => { o = o || {}; if (!heiti) return '<div class="kort">' + inn + '</div>'; return '<div class="kort"><div class="kh">' + (o.nr === false ? '' : '<i>' + (++nr) + '</i> ') + '<h2>' + esc(heiti) + '</h2>' + (o.haegri ? '<span class="kx">' + o.haegri + '</span>' : '') + '</div>' + inn + '</div>'; };
  // Aðilakortin tvö efst: { eb, nafn, linur: [], les: [] }
  // b má vanta: þá stendur eitt kort (t.d. sérverð, þar sem aðeins viðskiptavinurinn er nefndur).
  const adilar = (a, b) => '<div class="ad">' + [a, b].filter(Boolean).map(x => '<div>' + les(x.les || '') + '<div class="eb">' + esc(x.eb) + '</div><b>' + esc(x.nafn) + '</b><span>' + (x.linur || []).filter(Boolean).map(esc).join('<br>') + '</span></div>').join('') + '</div>';
  // hausar: 'Heiti' | ['Heiti', 'r'|'c'] · radir: [reitir] | { fy: 'Flokkur' } | { kl: 'da'|'al', c: [reitir] } · reitur: 'texti' | { h: '<html>' }
  function tafla(hausar, radir, o) {
    o = o || {}; const kl = hausar.map(h => Array.isArray(h) ? h[1] : ''), br = o.breiddir || [];
    const reitur = (c, i) => '<td' + (kl[i] ? ' class="' + kl[i] + '"' : '') + '>' + (c && c.h != null ? c.h : esc(c)) + '</td>';
    return '<table class="tf' + (o.kl ? ' ' + o.kl : '') + '">' + (br.length ? '<colgroup>' + br.map(b => '<col' + (b ? ' style="width:' + b + '"' : '') + '>').join('') + '</colgroup>' : '') +
      '<thead><tr>' + hausar.map((h, i) => '<th' + (kl[i] ? ' class="' + kl[i] + '"' : '') + '>' + esc(Array.isArray(h) ? h[0] : h) + '</th>').join('') + '</tr></thead><tbody>' +
      radir.map(r => r.fy ? '<tr class="fy"><td colspan="' + hausar.length + '">' + esc(r.fy) + '</td></tr>' : '<tr' + (r.kl ? ' class="' + r.kl + '"' : '') + '>' + (r.c || r).map(reitur).join('') + '</tr>').join('') + '</tbody></table>';
  }
  const reitir = (por, einn) => '<div class="gr' + (einn ? ' e' : '') + '">' + por.map(p => '<div><span>' + esc(p[0]) + '</span><b>' + esc(p[1]) + '</b></div>').join('') + '</div>';
  const samtolur = l => '<div class="sa"><div>' + l.slice(0, -1).map(s => '<div class="r"><span>' + esc(s[0]) + '</span><b>' + esc(s[1]) + '</b></div>').join('') + '<div class="r alls"><span>' + esc(l[l.length - 1][0]) + '</span><b>' + esc(l[l.length - 1][1]) + '</b></div></div></div>';
  const texti = t => '<div class="tx">' + esc(t) + '</div>';
  const listi = l => '<ul class="ul">' + l.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>';
  const hakalisti = l => '<div style="padding:4px 4px 6px">' + l.map(x => '<div class="li">' + hakSvg() + '<div><b>' + esc(x.heiti) + '</b>' + (x.lysing ? '<span>' + esc(x.lysing) + '</span>' : '') + '</div></div>').join('') + '</div>';
  // Undirskriftarlínur: { texti, nafn, mynd: 'data:image/…' | '', les: [], nafnLes: true }
  const undirskrift = l => '<div class="un"><div class="l">' + l.map(u => { const m = /^data:image\//.test(String(u.mynd || '')) ? u.mynd : '';
    return '<div' + (m ? ' class="us"' : '') + '>' + (m ? '<img src="' + m + '" alt="Undirskrift">' : '') + les(u.les || '') + esc(u.texti) + (u.nafn ? ' <b' + (u.nafnLes ? ' data-les="1"' : '') + '>' + esc(u.nafn) + '</b>' : '') + '</div>'; }).join('') + '</div></div>';
  const myndreitur = (t, h) => '<div class="mr" style="height:' + (h || 150) + 'px">' + esc(t || 'Mynd') + '</div>';
  // Neðanmálstexti. Fylki = fleiri línur í EINUM reit (tveir reitir í röð fengju báðir margin-top:auto og slitnuðu í sundur).
  const athugasemd = t => '<div class="at">' + (Array.isArray(t) ? t : [t]).filter(Boolean).map(esc).join('<br>') + '</div>';
  const ilagi = () => ({ h: hakSvg() + 'Já' }), hak = () => ({ h: hakSvg().replace('class="hak"', 'class="hak" style="margin:0"') }), strik = { h: '–' };

  // Ein síða. { heiti, felag: 'sl'|'bh', pilla, eb, titill, haegri (HTML), efni (HTML), k (0–1, loft milli hluta), buid (false = undirskrift ekki
  // ýtt neðst), lesTexti (true = aðeins lestextinn fer í textalag PDF-skjalsins), ls (true = A4 á hlið) }
  function sida(o) {
    const u = U(), k = o.k == null ? 1 : o.k;
    return '<div class="sida' + (o.ls ? ' ls' : '') + '" data-k="' + k + '" data-buid="' + (o.buid === false ? 0 : 1) + '"' + (o.lesTexti ? ' data-pdf-texti="les"' : '') + ' data-heiti="' + esc(o.heiti || o.titill) + '" style="--k:' + k + '">' +
      '<header><div class="m"><img src="' + (u ? u.LOGO : '') + '" alt="Brunahólf">' + (o.felag === 'bh' ? '' : '<span>Slökkvitæki ehf.</span>') + '</div><div class="pi" data-d="' + esc(o.pilla || '') + '">' + esc(o.pilla || '') + '</div></header>' +
      '<div class="ti"><div><div class="eb">' + esc(o.eb) + '</div><h1>' + esc(o.titill) + '</h1></div>' + (o.haegri ? '<div class="th">' + o.haegri + '</div>' : '') + '</div><main>' + (o.efni || '') + '</main><footer></footer></div>';
  }

  // Keyrir INNI í skjalinu (líka í prent- og PDF-ramma): verður að vera sjálfbært fall. Má keyra aftur. Skilar fjölda síðna.
  function snida(d) {
    var w = d.defaultView; d.body.style.zoom = ''; d.body.removeAttribute('data-zoom');   // röðunin er mæld óminnkuð og með fastri síðuhæð
    function oll(sel) { return [].slice.call(d.querySelectorAll(sel)); }
    // 1) Fyrri skipting tekin til baka: framhaldssíður renna inn í síðuna á undan og framhaldskort inn í kortið á undan.
    oll('.sida[data-frh]').forEach(function (s) { var f = s.previousElementSibling.querySelector('main'), m = s.querySelector('main'); while (m.firstChild) f.appendChild(m.firstChild); s.parentNode.removeChild(s); });
    oll('.kort[data-frh]').forEach(function (f) {
      var u = f.previousElementSibling, ub = u && u.querySelector('table.tf>tbody'), ft = f.querySelector('table.tf'), fb = ft && ft.querySelector('tbody');
      if (ub && fb) { while (fb.firstChild) ub.appendChild(fb.firstChild); while (ft.nextSibling) u.appendChild(ft.nextSibling); }
      f.parentNode.removeChild(f);
    });
    function setja(s, k, z) { s.style.setProperty('--k', k); s.style.setProperty('--z', z); }
    function laust(s) {
      var m = s.querySelector('main'), c = m.children, b = -1e9, j; if (!c.length) return 1;
      for (j = 0; j < c.length; j++) b = Math.max(b, c[j].getBoundingClientRect().bottom);
      return m.getBoundingClientRect().bottom - parseFloat(w.getComputedStyle(m).paddingBottom) - b + 0.5;
    }
    // hæsta gildi á bilinu sem kemst fyrir; null ef ekki einu sinni lægsta gildið gerir það
    function haest(s, lagt, hatt, stilla) {
      stilla(lagt); if (laust(s) < 0) return null;
      var a = lagt, b = hatt, n, c; stilla(b); if (laust(s) >= 0) return b;
      for (n = 0; n < 9; n++) { c = (a + b) / 2; stilla(c); if (laust(s) >= 0) a = c; else b = c; }
      stilla(a); return a;
    }
    // loftið minnkar fyrst; muni litlu minnkar letrið um mest 10 %
    function fylla(s, kmax, zmin) {
      if (haest(s, 0, kmax, function (x) { setja(s, x.toFixed(3), 1); }) !== null) return true;
      return haest(s, zmin, 1, function (z) { setja(s, 0, z.toFixed(3)); }) !== null;
    }
    // Kort með töflu skiptist á línumörkum: hausinn endurtekinn á næstu síðu, og það sem stendur undir töflunni (samtölur) fylgir síðustu línunum.
    function skipta(s, e, nm) {
      var t = null, kh = null, j, tb, f, ft, fb, h;
      if (!e || e.className.indexOf('kort') !== 0) return false;
      for (j = 0; j < e.children.length; j++) { if (e.children[j].tagName === 'TABLE' && /\btf\b/.test(e.children[j].className)) t = e.children[j]; if (e.children[j].className === 'kh') kh = e.children[j]; }
      tb = t && t.querySelector('tbody'); if (!tb || tb.rows.length < 2) return false;
      f = e.cloneNode(false); f.setAttribute('data-frh', '1');
      if (kh) { kh = kh.cloneNode(true); h = kh.querySelector('h2'); if (h && !/, framhald$/.test(h.textContent)) h.textContent += ', framhald'; f.appendChild(kh); }   // einu sinni, líka þegar framhaldskort skiptist aftur
      ft = t.cloneNode(false); for (j = 0; j < t.children.length; j++) if (t.children[j].tagName !== 'TBODY') ft.appendChild(t.children[j].cloneNode(true));
      fb = d.createElement('tbody'); ft.appendChild(fb); f.appendChild(ft);
      while (t.nextSibling) f.appendChild(t.nextSibling);
      nm.insertBefore(f, nm.firstChild);
      while (laust(s) < 0 && tb.rows.length > 1) fb.insertBefore(tb.rows[tb.rows.length - 1], fb.firstChild);
      if (!fb.rows.length) fb.insertBefore(tb.rows[tb.rows.length - 1], fb.firstChild);                                          // tafla á næstu síðu er aldrei tóm
      while (tb.rows.length > 1 && tb.rows[tb.rows.length - 1].className === 'fy') fb.insertBefore(tb.rows[tb.rows.length - 1], fb.firstChild);   // flokkshaus stendur aldrei einn neðst
      if (laust(s) >= 0 && tb.rows.length && tb.rows[tb.rows.length - 1].className !== 'fy') return true;
      while (fb.firstChild) tb.appendChild(fb.firstChild); while (ft.nextSibling) e.appendChild(ft.nextSibling); nm.removeChild(f); return false;
    }
    oll('.sida').forEach(function (s0) {
      var kmax = parseFloat(s0.getAttribute('data-k')), bu = s0.getAttribute('data-buid') !== '0', allar = [s0], n, s, m, ny, nm, e, einn, c, bara;
      if (isNaN(kmax)) kmax = 1;
      s0.classList.remove('buid');
      if (!fylla(s0, kmax, 0.9)) {
        for (n = 0; n < allar.length && allar.length < 40; n++) {
          s = allar[n]; m = s.querySelector('main'); ny = nm = null; setja(s, Math.min(kmax, 0.3).toFixed(3), 1);
          while (laust(s) < 0) {
            einn = m.children.length < 2; e = m.lastElementChild;
            if (!ny) {
              ny = s0.cloneNode(true); ny.setAttribute('data-frh', '1'); ny.classList.remove('buid'); c = ny.querySelector('.ti'); if (c) c.parentNode.removeChild(c);
              nm = ny.querySelector('main'); while (nm.firstChild) nm.removeChild(nm.firstChild); s.parentNode.insertBefore(ny, s.nextSibling); allar.push(ny);
            }
            if (skipta(s, e, nm)) break;
            if (einn) break;
            nm.insertBefore(e, nm.firstChild);
          }
          if (ny && !nm.children.length) { ny.parentNode.removeChild(ny); allar.pop(); ny = nm = null; }
          // undirskrift og neðanmálstexti standa aldrei ein á síðu
          if (nm && m.children.length > 1) { bara = true; for (c = 0; c < nm.children.length; c++) if (!/^(un|at|st)\b/.test(nm.children[c].className)) bara = false; if (bara) nm.insertBefore(m.lastElementChild, nm.firstChild); }
          if (!fylla(s, kmax, 0.9)) haest(s, 0.5, 0.9, function (z) { setja(s, 0, z.toFixed(3)); });   // eitt kort hærra en heil síða: letrið minnkar frekar en að texti klippist
        }
      }
      if (bu) allar[allar.length - 1].classList.add('buid');
      // Kemst efnið samt ekki fyrir (eitt kort stærra en heil síða) er síðan merkt: PDF-smiðurinn neitar þá frekar en að klippa texta þegjandi.
      allar.forEach(function (s) { if (laust(s) < 0) s.setAttribute('data-of', '1'); else s.removeAttribute('data-of'); });
    });
    var allar = oll('.sida');
    allar.forEach(function (s, j) {
      var p = s.querySelector('header .pi'), d0 = p && p.getAttribute('data-d'); if (!p || d0 == null) return;
      // Dagsetningin í hausnum er eins á öllum skjölum (dd.mm.áááá), hvort sem smiðurinn skrifar 30/12/2026 eða 3.1.2027. Aðeins hér, við
      // birtingu: HTML-ið og data-d bera það sem smiðurinn skrifaði (reikningurinn ber nýja skjalið saman við það gamla tölu fyrir tölu).
      d0 = d0.replace(/^(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})$/, function (_, a, b, c) { return (a.length < 2 ? '0' + a : a) + '.' + (b.length < 2 ? '0' + b : b) + '.' + c; });
      p.textContent = allar.length > 1 ? (d0 ? d0 + ' · síða ' : 'Síða ') + (j + 1) + ' af ' + allar.length : d0;
    });
    // Mjór skjár: skjalið smækkar að skjánum. Smækkað letur brotnar ekki alltaf eins, svo neðsta lína þéttrar síðu gat lent undir fætinum:
    // merkið lætur síðuna vaxa á skjánum í stað þess að klippa (stílreglan body[data-zoom]). Prentun og PDF bera fasta síðuhæð.
    var bm = d.querySelector('.sida.ls') ? 1123 : 794;   // breidd blaðsins í px: langsnið er 297 mm
    if (w.innerWidth && w.innerWidth < bm - 14 && w.matchMedia && w.matchMedia('screen').matches) { d.body.style.zoom = String(w.innerWidth / bm); d.body.setAttribute('data-zoom', '1'); }
    return allar.length;
  }

  // Heilt skjal: { titill, sidur: [sida(...), …], css: 'aukastílar þessa skjals' }. Stýritákn (t.d. línuskil úr Word) og hálf tákn eru ólögleg í SVG og felldu PDF-teikninguna.
  function skjal(o) {
    const u = U() || { LETUR: '' }, letur = String(u.LETUR).replace(/&/g, '&amp;');
    // Letrið má aldrei stöðva skriftuna (30.12.2026). Venjulegt stílblað á undan skriftu stöðvar hana þar til það er komið: svari letrið seint
    // skiptist skjalið þá ekki á síður og langur listi klippist þegjandi við blaðbrún. media="print" gerir stílblaðið óháð skriftunni, onload
    // kveikir á því á skjá. Skriftan mælir strax og aftur þegar letrið er komið (f); load endurtekur hvort tveggja. Rammi sem leyfir ekki
    // skriftur fær þá kerfisletur á skjá (hann skipti hvort eð er ekki á síður); allir skoðarar kerfisins leyfa skriftur.
    const t = '<!DOCTYPE html><html lang="is"><head><meta charset="utf-8"><title>' + esc(o.titill || '') + '</title><link href="' + letur + '" rel="stylesheet" media="print" onload="this.media=\'all\'"><style>' + css() + (o.css || '') + '</style></head><body>' +
      (o.sidur || []).join('') +
      '<script>(function(){var s=' + snida.toString() + ',m=function(){s(document)},f=function(){m();try{Promise.all(["400","500","600","700"].map(function(w){return document.fonts.load(w+" 12px Poppins","Þjónusta")})).then(m,m)}catch(e){}};f();addEventListener("load",f)})()<\/script></body></html>';
    return t.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, ' ').replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '');
  }

  // ───────────────────────────── PDF ─────────────────────────────
  // Upplausn og JPEG-gæði síðumyndarinnar. Mælt 30.12.2026 á einnar síðu úttektarskýrslu: 3 / 0,92 = 586 KB · 2,5 / 0,88 = 393 KB · 2 / 0,90 = 304 KB.
  // 2,5 er 240 punktar á tommu: skarpt á prenti og þriðjungi léttara en samningurinn (hann heldur 3 / 0,92; skýrslur eru margfalt fleiri).
  const PDF = { skali: 2.5, gaedi: 0.88 };
  // Skjalið í földum ramma í A4-breidd, sniðið, og teiknað með teiknara 602. Skilar base64.
  // Hver skrifta fyrir sig (og <noscript>). anSkriftu í 602 tekur allt frá fyrstu skriftu til þeirrar síðustu, og þá hyrfi efni sem stæði á milli tveggja.
  const anSkrifta = t => String(t).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<noscript>[\s\S]*?<\/noscript>/gi, '');
  // Ramminn skilar sér með sniðnu skjali; hlaðist skjalið ekki eða komist það ekki á blað er hann fjarlægður og villunni kastað.
  async function rammi(txt) {
    const b = B(), letur = await b.leturInnfellt();
    const ls = /class="sida[^"]*\bls\b/.test(txt);   // langsnið: ramminn er jafnbreiður blaðinu, annars raðast efnið á upprétta breidd
    const fr = document.createElement('iframe');
    fr.setAttribute('aria-hidden', 'true'); fr.tabIndex = -1; fr.style.cssText = 'position:fixed;left:-9000px;top:0;width:' + (ls ? 1123 : 794) + 'px;height:' + (ls ? 794 : 1123) + 'px;border:0';
    try {
      await new Promise((ok, nei) => { fr.onload = ok; setTimeout(() => nei(new Error('Skjalið hlóðst ekki.')), 15000); fr.srcdoc = anSkrifta(txt).replace(/<link [^>]*>/, () => '<style>' + letur + '</style>'); document.body.appendChild(fr); });
      const d = fr.contentDocument;
      try { await Promise.all(['400', '500', '600', '700'].map(w => d.fonts.load(w + ' 12px Poppins', 'Þjónusta'))); } catch (_) {}
      snida(d);
      if (d.querySelector('.sida[data-of]')) throw new Error('Efnið kemst ekki á blaðið: eitt kort er stærra en heil síða.');
      return fr;
    } catch (e) { fr.remove(); throw e; }
  }
  async function iRamma(txt, fn) {
    const fr = await rammi(txt);
    try { return await fn(fr.contentDocument); } finally { fr.remove(); }
  }
  // Prentun (30.12.2026): skjalið er sniðið í sama falda ramma og PDF-leiðin notar og prentglugginn opnaður á honum. Síðan sem kallar þarf þá
  // hvorki eigin prentstíla né nýjan glugga (sprettigluggavörn stöðvar glugga sem opnast eftir bið). Skilar true þegar prentglugginn var opnaður;
  // kastar þegar skjalið hleðst ekki, kemst ekki á blað eða vafrinn neitar, og kallarinn prentar þá gamla útlitið.
  // Vafrinn nefnir PDF-skrána eftir titli AÐALSÍÐUNNAR, svo titill skjalsins er lánaður á meðan. Tiltektin bíður afterprint: Chrome heldur print()
  // þar til glugganum er lokað, Safari og Firefox skila strax. Sendi vafrinn það aldrei tekur klukkan við eftir tvær mínútur.
  async function prenta(html) {
    const fr = await rammi(html), w = fr.contentWindow, gamall = document.title;
    let buid = false;
    const lok = () => { if (buid) return; buid = true; document.title = gamall; fr.remove(); };
    try {
      const t = fr.contentDocument.title; if (t) document.title = t;
      w.addEventListener('afterprint', lok, { once: true }); window.addEventListener('afterprint', lok, { once: true }); setTimeout(lok, 120000);
      w.focus(); w.print();
    } catch (e) { lok(); throw e; }
    return true;
  }
  async function pdf(html, o) {
    const b = B(); if (!b || !b.pdfAfSkjali || !b.jspdfHlada) throw new Error('PDF-teiknarinn er ekki hlaðinn.');
    await b.jspdfHlada();
    return iRamma(html, d => b.pdfAfSkjali(d, Object.assign({ hvad: 'Skjalið', tom: 'Síða í skjalinu er tóm.' }, PDF, o)));
  }
  async function pdfBlob(html, o) {
    const s = atob(await window.Skjalasnid.pdf(html, o)), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return new Blob([u], { type: 'application/pdf' });
  }

  window.Skjalasnid = { virkt, css, esc, thus, kr, les, nytt, kort, adilar, tafla, reitir, samtolur, texti, listi, hakalisti, undirskrift, myndreitur, athugasemd, ilagi, hak, strik, VID_OKKUR, sida, skjal, snida, anSkrifta, pdf, pdfBlob, prenta };
  console.log('[604] Skjalasnið: eitt útlit á öll skjöl');
})();
