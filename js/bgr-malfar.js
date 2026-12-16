/* Orðfar Búnaðargreininga í BIRTINGU (verk 69dd1635). Vistaði textinn í grunninum er ósnertur: appið (433, 456, 474)
 * og Þjónustugáttin (gatt/bunadargreining.js) sýna hreinsað eintak. Tekið er af það sem er vinnulína lotunnar sem
 * skrifaði greininguna (skrár, töflur, aðferð), innri heiti sett á mannamál og þekktar stafsetningarvillur lagaðar.
 * Orðfar NÝRRA greininga: .claude/skills/arnold/references/bunadargreining.md, „Orðfar“. */
(function (rot) {
  'use strict';

  var STAFUR = 'A-Za-zÁÉÍÓÚÝÞÆÖÐáéíóúýþæöð';

  var STAFSETNING = [[/([Aa])ndyri/g, '$1nddyri'], [/kraftan /g, 'krafan '], [/Þverar gang/g, 'Þvergang']];

  // heilar setningar sem segja aðeins frá vinnunni sjálfri
  var VINNUSETNING = /^(innra:\s*)?(Aðferð:|Yfirlag skoðað|Nærmyndir verksins|Verkið var tekið|Fyrri (sjálfvirk )?greining|Texti hennar|Vörpunin )/i;
  // setningarhlutar (milli „;“ eða „—“) sem segja aðeins frá vinnunni
  var VINNUHLUTI = /veggjagreining|annað verk|ekki snert|snert ekki|ósnert|afkóð|afkoda|krosssamsvörun|hnitin |rammahnit|arnold-vakt|claude-lota|greining-only|teikning(a)?bor[dð]\S* (var )?búið|búið til (af|á) |í upphafi vinnu|ekki lagað hér|verkfærið getur ekki|tól notað|sýna því allt blaðið|snertir ekki borðið|hæðarauðkenn|borðinu var ekki breytt|merki Agnars eru í dílum|hnit í greiningu|átti ekkert teikningaborð|í þessari lotu|^Borð búið til|síaður burt|þrítekin|fínstillt eftir|ramma sameinuðu|jaðartilfell|skor 0|netlify|teikn-(pdf|mynd)|Sú leið|birtist því tóm|bunadargreining|h\d_\d/i;
  // innan sviga: atriði sem falla út (hnit, dílar, töflu- og skráaheiti, leitarstrengir skjalasafns)
  var SVIGI_ALLUR = /rammahnit|x≈|y≈|um x \d|^\s*hnit \d|cv2|afkoda|ASCII|innlykt|stilling á brúnum|y [<>] \d/i;
  var SVIGI_ATRIDI = /urelt|nytt\s?[:=]|skrad_taeki|teikn-listi|teikning_bord|fyrirtaeki_id|uttaeki|^\s*id \d|hc\d+x|díl|greining-only|snert|ósnert|heitinr|svf \d|textalag|vigur-?pdf|sniðmát|greining (id )?\d|^\s*verk \d{1,2}(?!\d)/i;

  var ORD = [
    [/^\s*innra:\s*/i, ''],
    // vinnuheiti og auðkenni
    [/Arnold:\s*/g, ''], [/\s*\(Arnold\)/g, ''], [/(TILLAGA|Tillaga) Arnolds/g, '$1'], [/\s*\(Claude\)/g, ''],
    [/uttaeki,\s*/g, ''], [/,?\s*fyrirtaeki_id \d+/g, ''], [/,\s*id \d+(?=[,)])/g, ''],
    [/skýrslu verkhringrásar/g, 'skýrslunni'], [/,?\s*verkhringrás[a-zá-ö]*/gi, ''],
    // aðferð lestursins
    [/,?\s*textalag PDF — [„"]([^“”"]+)[“”"]/g, ', merkt „$1“'],
    [/(úr|af) textalagi aðaluppdr/g, '$1 texta aðaluppdr'],
    [/(úr|af) textalagi( PDF-skjalsins| PDF-anna| PDF| skjalsins)?( teikningarinnar)?/g, 'úr texta teikningarinnar'],
    [/með textalagi/g, 'með texta'], [/án textalags/g, 'án læsilegs texta'],
    [/ekkert textalag|enginn textalagur|engin textalög/g, 'enginn læsilegur texti'],
    [/Textalag PDF/g, 'Lesið úr texta teikningarinnar'], [/Textalag leyfði/g, 'Textinn leyfði'],
    [/\s*\((textalag|vigur-PDF)\)/gi, ''], [/,?\s*vigur-PDF/gi, ''], [/textalaginu/g, 'textanum'], [/textalaginn/g, 'textann'], [/textalag(i|s)(?![a-zá-ö])/g, 'texta'], [/textalag[a-zá-ö]*/g, 'texti'], [/rasterskönnun/g, 'skönnun'],
    [/ og ekki í verki \d+/g, ''], [/ekkert borð\/félag/g, 'ekkert félag'], [/\s*\(liður \d+\)/g, ''], [/liður \d+: /g, ''],
    [/\s*\(vigurblað\)/g, ''], [/vigurblað/g, 'blað'], [/Vigurblað/g, 'Blað'], [/Vigur-teikning;\s*/g, ''], [/Vigur-teikning/g, 'Teikning'],
    [/er VIGUR/g, 'er PDF-skjal'], [/vigur-?/gi, ''],
    [/(og )?staðfest(ur|ir|a)? (með|á nærmynd og) yfirlagi/g, '$1borið saman við teikninguna'], [/yfirlag sannreynt/g, 'borið saman við teikninguna'],
    [/yfirlagi/g, 'samanburði við teikninguna'], [/yfirlag/g, 'samanburður við teikninguna'],
    [/sniðmáts(leit|þáttun)(ar)?/g, 'myndleit'], [/Sniðmáts(leit|þáttun)/g, 'Myndleit'], [/\s*\(sniðmát úr skýringum\)/g, ''],
    [/sniðmátum/g, 'myndum'], [/sniðmát/g, 'mynd'],
    [/Lesið með OCR/g, 'Lesið sjálfvirkt'], [/OCR af /g, 'sjálfvirkur lestur af '], [/OCR-/g, 'sjálfvirkt lesin '], [/OCR/g, 'sjálfvirkur lestur'],
    [/hnit á skönnuðum blöðum eru ±\s?\d+\s?dílar/gi, 'staðsetningar af skönnuðum blöðum eru ekki nákvæmar'], [/,?\s*öll innan \d+ díla hvert af öðru/g, ''],
    [/með hnitum/g, 'með staðsetningu'],
    [/,?\s*kvarði ≈ [\d.,]+ dílar\/m/g, ''], [/er ±\s?\d+\s?(px|dílar|díla)/g, 'er nokkuð ónákvæm'], [/\s*±\s?\d+\s?(px|dílar|díla)/g, ''],
    [/hnitsettar/g, 'merktar'],
    // „borð“ appsins heitir Teikning í viðmótinu
    [/(við|á|um) borðið(?![a-zá-ö])/g, '$1 Teikninguna'], [/ekkert teikningaborð/g, 'engin Teikning'], [/á teikningaborði(?![a-zá-ö])/g, 'á teikningum'],
    [/teikningaborðinu/g, 'Teikningu'], [/teikningaborðsins/g, 'Teikningar'], [/teikningaborðið/g, 'Teikningin'],
    [/Teikningaborð/g, 'Teikning'], [/teikningaborð/g, 'Teikning'], [/Teikningagluggi/g, 'Teikning'], [/teikning_bord/g, 'Teikning'],
    [/Blöð borðsins/g, 'Blöðin á Teikningu'], [/(blað[a-zá-ö]*|Blað) borðsins/g, '$1 Teikningar'], [/borðsins/g, 'Teikningar'],
    [/(á|Á) borðinu/g, '$1 Teikningu'], [new RegExp('(^|[^' + STAFUR + '])borðinu', 'g'), '$1Teikningu'],
    [new RegExp('(^|[^' + STAFUR + '])borðið(?![' + STAFUR + '])', 'g'), '$1Teikningin'],
    // skjalasafnið og tækjaskráin
    [/í teikn-listi/g, 'í skjalasafninu'], [/(samkvæmt|skv\.) teikn-listi/g, '$1 skjalasafninu'], [/teikn-listi/g, 'skjalasafnið'],
    [/nytt:true \(Nýtt-merki á Teikningu\)/g, 'ný merki sett á Teikningu'],
    [/\s*→\s*nytt\s?[:=]\s?(true|false)[^.]*/g, ''], [/,?\s*nytt\s?[:=]\s?(true|false)/g, ''],
    [/(engin|Engin) Nýtt-merki/g, '$1 ný merki'], [/sem Nýtt-merki/g, 'sem ný merki'], [/Nýtt-merki (voru|sett|bætt|mundu)/g, 'ný merki $1'],
    [/Nýtt-merkja/g, 'nýrra merkja'], [/[„"]?Nýtt[“"]?-merki/g, 'nýtt merki'],
    [/„stadur“/g, '„staðsetning“'], [/dálknum staður/g, 'staðsetningunni'], [/tækjaræmunni/g, 'tækjalistanum'],
    [/sl-tákna/g, 'slökkvitækjatákna'], [/(^|[\s(·:,])bs (?=\d)/g, '$1brunaslöngur '], [/(^|[\s(·:,])sl (?=\d)/g, '$1slökkvitæki '],
    [/(^|[\s(·:,])ut (?=\d)/g, '$1ÚT '], [/(^|[\s(·:,])r (?=\d)/g, '$1reykskynjarar '],
  ];
  var SNYRTING = [[/\(\s*[,;]?\s*\)/g, ''], [/\s{2,}/g, ' '], [/\s+([.,;:)])/g, '$1'], [/\(\s+/g, '('], [/\s*—\s*(?=[.—])/g, ''], [/\s*(—|;|,|:)\s*$/g, '']];

  function beita(t, listi) { for (var i = 0; i < listi.length; i++) t = t.replace(listi[i][0], listi[i][1]); return t; }
  function stor(t) { return t.charAt(0).toUpperCase() + t.slice(1); }

  // stutt gildi (staður, tegund, heimild, titill, texti hönnuðar): orð og stafsetning — engu er sleppt
  function ord(s) {
    if (typeof s !== 'string' || !s) return s;
    var u = beita(beita(s, STAFSETNING), ORD);
    if (u === s) return s;   // ekkert vinnuorð: textinn stendur nákvæmlega eins
    return beita(u, SNYRTING).trim() || (new RegExp('[' + STAFUR + ']').test(s) ? '' : s);
  }

  function svigar(t) {
    return t.replace(/\s*\(([^()]*)\)/g, function (allt, inni) {
      if (SVIGI_ALLUR.test(inni)) return '';
      var bitar = inni.replace(/(^|;\s*)Arnold:\s*/g, '$1').split(/([,;] )/), ut = '';
      for (var i = 0; i < bitar.length; i += 2) if (!SVIGI_ATRIDI.test(bitar[i])) ut += (ut ? bitar[i - 1] : '') + bitar[i];
      if (ut === inni) return allt;
      return ut.trim() ? allt.slice(0, allt.indexOf('(')) + '(' + ut.trim() + ')' : '';
    });
  }
  // skipt á „; “ og „ — “ utan sviga; [hluti, skil, hluti, …]
  function hlutar(t) {
    var ut = [], dypt = 0, sidast = 0;
    for (var i = 0; i < t.length; i++) {
      var c = t[i];
      if (c === '(') dypt++;
      else if (c === ')') dypt = Math.max(0, dypt - 1);
      else if (!dypt) {
        var skil = c === ';' && t[i + 1] === ' ' ? '; ' : t.slice(i, i + 3) === ' — ' ? ' — ' : '';
        if (skil) { ut.push(t.slice(sidast, i), skil); sidast = i + skil.length; i += skil.length - 1; }
      }
    }
    ut.push(t.slice(sidast));
    return ut;
  }
  function setning(s) {
    if (VINNUSETNING.test(s)) return '';
    var H = hlutar(svigar(s.replace(/^\s*innra:\s*/i, ''))), ut = '';
    for (var i = 0; i < H.length; i += 2) if (!VINNUHLUTI.test(H[i])) ut += (ut ? H[i - 1] : '') + H[i];
    ut = ord(ut);
    if (!ut || !new RegExp('[' + STAFUR + ']').test(ut)) return '';
    if (/[.!?]$/.test(s.trim()) && !/[.!?…“”")]$/.test(ut)) ut += '.';
    return stor(ut);
  }
  // athugasemd: vinnusetningar og vinnuhlutar falla út; '' ef ekkert efni er eftir
  function athugasemd(a) {
    if (typeof a !== 'string') return '';
    return a.replace(/([.!?])\s+(?=[A-ZÁÉÍÓÚÝÞÆÖ„]|\d{1,2}\. hæð:)/g, '$1\u0001').split('\u0001').map(setning).filter(Boolean).join(' ');
  }

  function afrit(o, svid) {
    if (!o || typeof o !== 'object') return o;
    var n = Object.assign({}, o);
    svid.forEach(function (k) { if (typeof n[k] === 'string') n[k] = ord(n[k]); });
    return n;
  }
  function listi(a, f) { return Array.isArray(a) ? a.map(f) : a; }
  function textar(t) {
    return listi(t, function (x) {
      var n = afrit(x, ['titill', 'heimild']);
      if (n && n.kaflar) n.kaflar = listi(n.kaflar, function (k) { return afrit(k, ['fyrirsogn', 'texti']); });
      return n;
    });
  }
  function heimildir(h) {
    return listi(h, function (x) {
      var n = afrit(x, ['titill']);
      if (n && typeof n.athugasemd === 'string') n.athugasemd = athugasemd(n.athugasemd);
      return n;
    });
  }

  // Röð úr bunadargreining → afrit til BIRTINGAR (frumritið er ósnert; skrif nota alltaf frumritið)
  function rod(r) {
    if (!r || typeof r !== 'object') return r;
    var n = Object.assign({}, r);
    n.athugasemdir = Array.isArray(r.athugasemdir) ? r.athugasemdir.map(athugasemd).filter(Boolean) : r.athugasemdir;
    n.tki = listi(r.tki, function (t) { return afrit(t, ['stadur', 'tegund', 'heimild']); });
    n.teikningar = listi(r.teikningar, function (t) { return afrit(t, ['nafn', 'heimild']); });
    n.heimildir = heimildir(r.heimildir);
    n.texti = textar(r.texti);
    return n;
  }
  // gögn Þjónustugáttarinnar (_gatt-bgr.cjs → bgrSnid)
  function gatt(g) {
    if (!g || typeof g !== 'object') return g;
    var n = Object.assign({}, g);
    n.texti = textar(g.texti);
    n.heimildir = heimildir(g.heimildir);
    n.skrad = afrit(g.skrad, ['heimild']);
    n.till = afrit(g.till, ['nota']);
    n.haedir = listi(g.haedir, function (h) {
      var m = afrit(h, ['nafn']);
      ['merki', 'till', 'skrad'].forEach(function (k) {
        if (m && Array.isArray(m[k])) m[k] = m[k].map(function (p) {
          if (!Array.isArray(p)) return p;
          var q = p.slice(), i = q.length - 1;   // staðarlýsingin er síðasta gildið
          if (typeof q[i] === 'string') q[i] = ord(q[i]);
          return q;
        });
      });
      return m;
    });
    return n;
  }

  rot.BgrMal = { ord: ord, athugasemd: athugasemd, rod: rod, gatt: gatt };
})(typeof window !== 'undefined' ? window : globalThis);
