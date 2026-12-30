/* ============================================================================================================
 * 581-dagbok.js — DAGBÓK: hvað starfsfólk gerir í kerfinu (18.12.2026, Agnar)
 *
 * Agnar: „Dagbók … Daily registry … til að sjá villur og ókláruð verk sem við gleymum … síðan bara fullt af
 * síum við öll atriðin, og get valið að hafa kveikt á nokkrum."
 *
 * GÖGN: taflan `dagbok` (sql/2026-12-18_dagbok.sql). Hana skrifa KVEIKJUR í grunninum (solur, verkbeidnir, uttaeki,
 * thjonustubeidni, fyrirtaeki …) — þessi skrá skrifar ekkert, hún les aðeins. RLS: aðeins rola = Admin les.
 * Óinnskráður eða Starfsmaður/Afgreiðsla sér „Aðeins fyrir stjórnendur".
 *
 * SÍUR (fjölval): innan síu = EÐA, milli sía = OG. Dagsetningarbilið er sótt á þjóninn; allt annað síast í vafranum
 * svo teljararnir á hverri síu séu lifandi (teljari síu telur með ÖLLUM hinum síunum en án sinnar eigin).
 * Valið geymist á ÞJÓNINUM (Vidmot, regla Agnars 15.10.2026) og er eins á öllum vélum.
 *
 * Síðan: view-dagbok · NAV_KEY 'dagbok' · App.switchView('dagbok') · #dagbok (sama mynstur og 562).
 * API: window.Dagbok = { opna, S, passar, flokkar }
 * ============================================================================================================ */
(function (rot) {
  'use strict';
  if (rot.Dagbok) return;

  var VIEW_ID = 'view-dagbok', NAV_KEY = 'dagbok', ROOT = '_dagbok581-root', VKEY = 'dagbok.sia';
  var HAMARK = 20000;      // mest þetta margar raðir í vafra í einu (DB.fetchAll síðuskiptir í 1000)
  var SYNA = 150;          // raðir sýndar í einu í listanum

  // Flokkar: merki + tákn. Óþekktur flokkur (ný kveikja síðar) sýnist undir eigin heiti — engu er sleppt.
  var FLOKKAR = {
    reikningur:   { t: 'Reikningur',            e: '🧾' },
    kredit:       { t: 'Kredit',                e: '↩️' },
    krafa:        { t: 'Krafa send',            e: '📤' },
    greidsla:     { t: 'Greiðsla',              e: '💰' },
    taeki_inn:    { t: 'Tæki tekið inn',        e: '📥' },
    taeki_afhent: { t: 'Tæki afhent',           e: '📦' },
    tilbod:       { t: 'Tilboð',                e: '📝' },
    i_vinnslu:    { t: 'Staða máls / Í vinnslu', e: '⏳' },
    nytt_mal:     { t: 'Nýtt mál',              e: '📌' },
    bilstjori:    { t: 'Bílstjóra-appið',      e: '🚚' },
    sent_ut:      { t: 'Sent úr kerfi',         e: '✉️' },
    svar:         { t: 'Svar til kúnna',        e: '💬' },
    kt_breyting:  { t: 'Kennitala breytt',      e: '🆔' },
    dagskra:      { t: 'Á dagskrá',             e: '📅' },
    verd:         { t: 'Verð breytt',           e: '🏷️' },
    lager:        { t: 'Lagerstaða',            e: '📚' },
    thjonusta:    { t: 'Inn/út úr þjónustu',    e: '🔧' },
    skyrsla:      { t: 'Skýrsla',               e: '📄' },
    afslattur:    { t: 'Afsláttur',             e: '％' },
    sameining:    { t: 'Félög sameinuð',        e: '🔗' },
    adgangur:     { t: 'Aðgangur / innskráning', e: '🔑' },
    eyding:       { t: 'Eytt / falið',          e: '🗑️' },
    villa:        { t: 'Villa',                 e: '⚠️' }
  };
  var DAGAR = [['idag', 'Í dag'], ['gaer', 'Í gær'], ['7', '7 dagar'], ['30', '30 dagar'], ['90', '90 dagar'], ['sia', 'Frá–til']];
  var VIKUDAGAR = ['sun', 'mán', 'þri', 'mið', 'fim', 'fös', 'lau'];
  var MANUDIR = ['jan', 'feb', 'mar', 'apr', 'maí', 'jún', 'júl', 'ágú', 'sep', 'okt', 'nóv', 'des'];

  function sjalfgefid() {
    return { flokkur: [], notandi: [], tafla: [], dagar: '7', fra: '', til: '', q: '', upphFra: '', upphTil: '', villa: false, felaLotu: false, felaKerfi: false, opid: 'auto', oklarad: [] };
  }
  // Síuspjaldið: 'auto' = opið á tölvu (≥ 900 px), lokað á síma; ‚ja'/‚nei' = val notandans (geymt á þjóni með hinum síunum).
  function siaOpin() { var o = S.sia.opid; return o === 'ja' || (o !== 'nei' && (rot.innerWidth || 1200) >= 900); }
  var S = { rows: [], hladid: false, saekir: false, villa: '', skorid: false, leyfi: null, fra: '', til: '', fleiri: SYNA, sia: sjalfgefid(),
    okl: { rows: [], hladid: false, villa: '' } };   // „Ókláruð": rpc dagbok_oklarad() — staða í gögnunum núna, óháð tímabilinu

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  // Ísland er UTC allt árið — dagur og klukka reiknuð úr UTC svo útkoman sé sú sama á hvaða tæki sem er.
  function dagStr(d) { return d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate()); }
  function idag() { return new Date(); }
  function plus(d, n) { return new Date(d.getTime() + n * 86400000); }
  function kr(n) { n = Math.round(Number(n) || 0); var s = String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); return (n < 0 ? '−' : '') + s + ' kr'; }
  function flokkInfo(k) { return FLOKKAR[k] || { t: k, e: '•' }; }
  function leggja(k) { return flokkInfo(k).t; }

  /* ── dagsetningarbil ─────────────────────────────────────────────────────────────────────────── */
  function bil(sia) {
    var d = sia.dagar, i = idag();
    if (d === 'idag') return [dagStr(i), dagStr(i)];
    if (d === 'gaer') return [dagStr(plus(i, -1)), dagStr(plus(i, -1))];
    if (d === '7' || d === '30' || d === '90') return [dagStr(plus(i, -(Number(d) - 1))), dagStr(i)];
    var fra = /^\d{4}-\d{2}-\d{2}$/.test(sia.fra) ? sia.fra : dagStr(plus(i, -6));
    var til = /^\d{4}-\d{2}-\d{2}$/.test(sia.til) ? sia.til : dagStr(i);
    return fra <= til ? [fra, til] : [til, fra];
  }

  /* ── síun ────────────────────────────────────────────────────────────────────────────────────── */
  // undan = heiti síunnar sem er sleppt (til að telja „hvað fengi ég ef ég kveikti á þessu"); '' = allar.
  function passar(r, sia, undan) {
    if (undan !== 'flokkur' && sia.flokkur.length && sia.flokkur.indexOf(r.flokkur) < 0) return false;
    if (undan !== 'notandi' && sia.notandi.length && sia.notandi.indexOf(nafnLykill(r)) < 0) return false;
    if (undan !== 'tafla' && sia.tafla.length && sia.tafla.indexOf(r.tafla || '—') < 0) return false;
    // Prófanir lotu sjást aðeins þegar „Prófun“ er valin (teljarinn telur þær samt, svo hnappurinn sjáist).
    if (undan !== 'notandi' && r.notandi_nafn === 'Prófun' && sia.notandi.indexOf('Prófun') < 0) return false;
    if (sia.villa && !r.villa) return false;
    if (sia.felaLotu && r.er_lota) return false;
    if (sia.felaKerfi && (r.notandi_nafn === 'Kerfi' || r.notandi_nafn === 'Óauðkennt')) return false;
    var q = String(sia.q || '').trim().toLowerCase();
    if (q) {
      var h = ((r.lysing || '') + ' ' + (r.felag_nafn || '') + ' ' + (r.notandi_nafn || '') + ' ' + (r.rod_id || '')).toLowerCase();
      var orð = q.split(/\s+/);
      for (var i = 0; i < orð.length; i++) if (h.indexOf(orð[i]) < 0) return false;
    }
    var fr = parseFloat(String(sia.upphFra).replace(',', '.')), ti = parseFloat(String(sia.upphTil).replace(',', '.'));
    if (!isNaN(fr) || !isNaN(ti)) {
      var u = Math.abs(Number(r.upphaed));
      if (r.upphaed == null || isNaN(u)) return false;
      if (!isNaN(fr) && u < fr) return false;
      if (!isNaN(ti) && u > ti) return false;
    }
    return true;
  }
  function nafnLykill(r) { return r.notandi_nafn || '—'; }
  // Heildartalan „N af M“: faldar prófanir teljast ekki með, annars stendur „1246 af 1293“ án nokkurrar síu.
  function samtals(rows, sia) { return sia.notandi.indexOf('Prófun') >= 0 ? rows.length : rows.filter(function (r) { return r.notandi_nafn !== 'Prófun'; }).length; }
  function teljaSkiptingu(lykill, sia) {
    var m = {};
    for (var i = 0; i < S.rows.length; i++) {
      var r = S.rows[i]; if (!passar(r, sia, lykill)) continue;
      var v = lykill === 'flokkur' ? r.flokkur : lykill === 'notandi' ? nafnLykill(r) : (r.tafla || '—');
      m[v] = (m[v] || 0) + 1;
    }
    // Valin gildi sjást alltaf, líka með 0 — svo hægt sé að slökkva á þeim.
    sia[lykill].forEach(function (v) { if (!(v in m)) m[v] = 0; });
    return Object.keys(m).map(function (k) { return [k, m[k]]; }).sort(function (a, b) { return b[1] - a[1] || String(a[0]).localeCompare(String(b[0]), 'is'); });
  }
  function virkarSiur(sia) {
    return sia.flokkur.length + sia.notandi.length + sia.tafla.length + sia.oklarad.length + (String(sia.q || '').trim() ? 1 : 0) +
      ((String(sia.upphFra) !== '' || String(sia.upphTil) !== '') ? 1 : 0) + (sia.villa ? 1 : 0) + (sia.felaLotu ? 1 : 0) + (sia.felaKerfi ? 1 : 0);
  }

  /* ── gögn ────────────────────────────────────────────────────────────────────────────────────── */
  function erAdmin() {
    if (S.leyfi !== null) return Promise.resolve(S.leyfi);
    var p = rot.__hubNotandiP || Promise.resolve(null);
    return p.then(function (st) { S.leyfi = !!(st && st.authed && st.user && st.user.rola === 'Admin'); return S.leyfi; }, function () { S.leyfi = false; return false; });
  }
  function lesaSiu() {
    try {
      var v = rot.Vidmot ? rot.Vidmot.lesa(VKEY, null) : null;
      if (v && typeof v === 'object') {
        var d = sjalfgefid();
        Object.keys(d).forEach(function (k) { if (k in v && typeof v[k] === typeof d[k]) d[k] = v[k]; });
        ['flokkur', 'notandi', 'tafla', 'oklarad'].forEach(function (k) { if (!Array.isArray(v[k])) d[k] = []; else d[k] = v[k].filter(function (x) { return typeof x === 'string'; }); });
        S.sia = d;
      }
    } catch (_) {}
  }
  var _vistaT = 0;
  function vistaSiu() {
    clearTimeout(_vistaT);
    _vistaT = setTimeout(function () { try { if (rot.Vidmot) rot.Vidmot.setja(VKEY, JSON.parse(JSON.stringify(S.sia))); } catch (_) {} }, 300);
  }
  var _saekjaNr = 0;
  function saekja() {
    var b = bil(S.sia), nr = ++_saekjaNr;
    S.fra = b[0]; S.til = b[1]; S.saekir = true; S.villa = '';
    teikna();
    if (rot.DB && !rot.DB.sb && rot.DB.tilbuin && !saekja._beid) {   // kaldræsing: bíða eftir tengingunni, „Sæki" stendur á meðan
      saekja._beid = true;
      rot.DB.tilbuin().then(function () { if (nr === _saekjaNr) saekja(); saekja._beid = false; });
      return;
    }
    if (!rot.DB || !rot.DB.sb) { S.saekir = false; S.villa = 'Gagnagrunnur ekki tilbúinn. Endurhlaðið síðuna.'; teikna(); return; }
    var lengd = 0;
    rot.DB.fetchAll(function (fra, til) {
      return rot.DB.sb.from('dagbok')
        .select('id,ts,dagur,notandi_id,notandi_nafn,er_lota,flokkur,adgerd,tafla,rod_id,fyrirtaeki_id,felag_nafn,lysing,upphaed,heimild,villa')
        .gte('dagur', b[0]).lte('dagur', b[1]).order('ts', { ascending: false }).order('id', { ascending: false }).range(fra, til);
    }).then(function (rows) {
      if (nr !== _saekjaNr) return;
      S.skorid = rows.length >= HAMARK; S.rows = rows.slice(0, HAMARK); S.hladid = true; S.saekir = false; S.fleiri = SYNA; teikna();
    }, function (e) {
      if (nr !== _saekjaNr) return;
      S.saekir = false; S.hladid = true; S.rows = [];
      S.villa = 'Náði ekki í dagbókina' + (e && e.message ? ' (' + e.message + ')' : '') + '. Reyndu aftur.'; teikna();
    });
  }

  // Ókláruð verk: reglur í grunninum (dagbok_oklarad), þröskuldar í app_kv 'dagbok_throskuldar'. Aðeins Admin fær raðir.
  function saekjaOkl() {
    if (!rot.DB || !rot.DB.sb || !rot.DB.sb.rpc) return;
    S.okl.villa = '';
    Promise.resolve(rot.DB.sb.rpc('dagbok_oklarad')).then(function (res) {
      if (res && res.error) { S.okl.villa = 'Náði ekki í ókláruð verk (' + (res.error.message || 'villa') + ').'; S.okl.rows = []; }
      else S.okl.rows = (res && res.data) || [];
      S.okl.hladid = true; teikna();
    }, function (e) { S.okl.hladid = true; S.okl.rows = []; S.okl.villa = 'Náði ekki í ókláruð verk' + (e && e.message ? ' (' + e.message + ')' : '') + '.'; teikna(); });
  }
  function oklReglur() {
    var m = {}, heiti = {};
    S.okl.rows.forEach(function (r) { m[r.regla] = (m[r.regla] || 0) + 1; heiti[r.regla] = r.heiti; });
    S.sia.oklarad.forEach(function (k) { if (!(k in m)) m[k] = 0; });
    return Object.keys(m).map(function (k) { return [k, m[k], heiti[k] || k]; }).sort(function (a, b) { return b[1] - a[1]; });
  }
  function oklHtml() {
    if (!S.okl.hladid) return '';
    if (S.okl.villa) return '<div class="dg-okl dg-okl-villa" role="alert">' + esc(S.okl.villa) + '</div>';
    var rg = oklReglur(), sia = S.sia, alls = S.okl.rows.length;
    if (!rg.length) return '<div class="dg-okl dg-okl-tomt"><b>Ókláruð</b><span>Ekkert ókláraðs — allt afgreitt innan þröskulda.</span></div>';
    return '<div class="dg-okl" role="group" aria-label="Ókláruð verk"><b class="dg-okl-t">Ókláruð <span class="dg-n">' + alls + '</span></b><div class="dg-chips">' +
      rg.map(function (x) { return chip('oklarad', x[0], x[2], x[1], sia.oklarad.indexOf(x[0]) >= 0, ''); }).join('') + '</div></div>';
  }
  function oklListiHtml() {
    var sia = S.sia, q = String(sia.q || '').trim().toLowerCase(), orð = q ? q.split(/\s+/) : [];
    var rows = S.okl.rows.filter(function (r) {
      if (sia.oklarad.indexOf(r.regla) < 0) return false;
      var h = ((r.lysing || '') + ' ' + (r.felag_nafn || '')).toLowerCase();
      for (var i = 0; i < orð.length; i++) if (h.indexOf(orð[i]) < 0) return false;
      return true;
    });
    var haus = yfirlitHtml(sia, rows.length, S.okl.rows.length).replace(' færslum', ' ókláruðum atriðum');
    if (!rows.length) return haus + '<div class="dg-tom">Ekkert ókláruð atriði passar við valið.</div>';
    var hopar = {}, rodun = [];
    rows.forEach(function (r) { if (!hopar[r.regla]) { hopar[r.regla] = []; rodun.push(r.regla); } hopar[r.regla].push(r); });
    return haus + '<div class="dg-aths" role="note">Staðan núna — óháð tímabilinu hér að ofan. Elsta efst.</div>' + rodun.map(function (k) {
      var l = hopar[k];
      return '<section class="dg-dagur"><h2>' + esc(l[0].heiti) + ' <span>' + l.length + (l.length === 1 ? ' atriði' : ' atriði') + '</span></h2><ul class="dg-listi">' + l.map(function (r) {
        var felag = r.felag_nafn ? (r.fyrirtaeki_id ? '<a href="#" class="dg-felag" data-dg="felag" data-id="' + esc(r.fyrirtaeki_id) + '" title="' + esc(r.felag_nafn) + '">' + esc(r.felag_nafn) + '</a>' : '<span class="dg-felag">' + esc(r.felag_nafn) + '</span>') : '';
        return '<li class="dg-okrad" tabindex="0"><span class="dg-od">' + esc(r.dagar) + ' d</span><span class="dg-ol" title="' + esc(r.lysing) + '">' + esc(r.lysing) + '</span><span class="dg-fe">' + felag + '</span></li>';
      }).join('') + '</ul></section>';
    }).join('');
  }

  /* ── teikning ────────────────────────────────────────────────────────────────────────────────── */
  function chip(lykill, gildi, texti, fjoldi, valid, emoji) {
    return '<button type="button" class="dg-chip' + (valid ? ' on' : '') + '" data-dg="tog" data-l="' + lykill + '" data-v="' + esc(gildi) + '" aria-pressed="' + (valid ? 'true' : 'false') + '">' +
      (emoji ? '<span class="dg-e" aria-hidden="true">' + emoji + '</span>' : '') + '<span class="dg-t">' + esc(texti) + '</span><span class="dg-n">' + fjoldi + '</span></button>';
  }
  function hopur(lykill, titill, listi, textiFall, emojiFall) {
    if (!listi.length) return '';
    var sia = S.sia;
    return '<fieldset class="dg-hopur"><legend>' + esc(titill) + (sia[lykill].length ? ' <i>(' + sia[lykill].length + ' valið)</i>' : '') + '</legend><div class="dg-chips">' +
      listi.map(function (x) { return chip(lykill, x[0], textiFall(x[0]), x[1], sia[lykill].indexOf(x[0]) >= 0, emojiFall ? emojiFall(x[0]) : ''); }).join('') + '</div></fieldset>';
  }
  function sidurHaus() {
    var sia = S.sia, b = bil(sia);
    var dagaChips = DAGAR.map(function (d) { return '<button type="button" class="dg-chip dg-dag' + (sia.dagar === d[0] ? ' on' : '') + '" data-dg="dagar" data-v="' + d[0] + '" aria-pressed="' + (sia.dagar === d[0]) + '" aria-label="' + esc(d[1]) + '"><span class="dg-t"><span class="dg-lang">' + d[1] + '</span><span class="dg-stutt" aria-hidden="true">' + esc(d[1].replace(' dagar', ' d')) + '</span></span></button>'; }).join('');
    var fraTil = sia.dagar === 'sia'
      ? '<div class="dg-fratil"><label>Frá <input type="date" data-dg="fra" value="' + esc(b[0]) + '"></label><label>Til <input type="date" data-dg="til" value="' + esc(b[1]) + '"></label></div>' : '';
    return '<div class="dg-haus"><div class="dg-titill"><h1>Dagbók</h1><p title="Hvað er gert í kerfinu — hver, hvenær og á hvaða félag.">Hver gerði hvað og hvenær</p></div>' +
      '<div class="dg-hopur dg-dagar" role="group" aria-label="Tímabil"><div class="dg-chips">' + dagaChips + '</div>' + fraTil + '</div></div>';
  }
  function siaHtml() {
    var sia = S.sia;
    var flokkar = teljaSkiptingu('flokkur', sia), notendur = teljaSkiptingu('notandi', sia), toflur = teljaSkiptingu('tafla', sia);
    var toggles = '<div class="dg-tog" role="group" aria-label="Fleiri síur">' +
      '<label class="dg-sw"><input type="checkbox" data-dg="villa"' + (sia.villa ? ' checked' : '') + '><span>Aðeins villur</span></label>' +
      '<label class="dg-sw"><input type="checkbox" data-dg="felaLotu"' + (sia.felaLotu ? ' checked' : '') + '><span>Fela Claude-lotuna</span></label>' +
      '<label class="dg-sw"><input type="checkbox" data-dg="felaKerfi"' + (sia.felaKerfi ? ' checked' : '') + '><span>Fela sjálfvirkt (Kerfi)</span></label></div>';
    return hopur('flokkur', 'Hvað var gert', flokkar, leggja, function (k) { return flokkInfo(k).e; }) +
      hopur('notandi', 'Hver gerði það', notendur, function (v) { return v; }, null) +
      hopur('tafla', 'Hvar í kerfinu (tafla)', toflur, function (v) { return v; }, null) + toggles;
  }
  function yfirlitHtml(sia, synilegt, samtals) {
    var n = virkarSiur(sia);
    var virkir = [];
    sia.flokkur.forEach(function (v) { virkir.push(['flokkur', v, leggja(v)]); });
    sia.notandi.forEach(function (v) { virkir.push(['notandi', v, v]); });
    sia.tafla.forEach(function (v) { virkir.push(['tafla', v, v]); });
    sia.oklarad.forEach(function (v) { var x = oklReglur().filter(function (y) { return y[0] === v; })[0]; virkir.push(['oklarad', v, 'Ókláruð: ' + (x ? x[2] : v)]); });
    if (String(sia.q || '').trim()) virkir.push(['q', '', '„' + sia.q.trim() + '“']);
    if (String(sia.upphFra) !== '' || String(sia.upphTil) !== '') virkir.push(['upph', '', 'Upphæð ' + (sia.upphFra || '0') + '–' + (sia.upphTil || '∞')]);
    if (sia.villa) virkir.push(['villa', '', 'Aðeins villur']);
    if (sia.felaLotu) virkir.push(['felaLotu', '', 'Án Claude-lotu']);
    if (sia.felaKerfi) virkir.push(['felaKerfi', '', 'Án Kerfis']);
    return '<div class="dg-yfirlit" role="status"><span class="dg-tel"><b>' + synilegt + '</b> af ' + samtals + ' færslum' + (n ? ' · <span>' + n + (n === 1 ? ' sía virk' : ' síur virkar') + '</span>' : '') + (S.saekir && !sia.oklarad.length ? ' · <b>Sæki…</b>' : '') + '</span>' +
      (virkir.length ? '<div class="dg-virkar">' + virkir.map(function (x) { return '<button type="button" class="dg-x" data-dg="afvirkja" data-l="' + x[0] + '" data-v="' + esc(x[1]) + '" aria-label="Taka af: ' + esc(x[2]) + '">' + esc(x[2]) + ' <span aria-hidden="true">✕</span></button>'; }).join('') +
        '<button type="button" class="dg-x dg-allt" data-dg="hreinsa">Hreinsa allt</button></div>' : '') + '</div>';
  }
  function dagFyrirsogn(dagur) {
    var p = dagur.split('-'), d = new Date(Date.UTC(Number(p[0]), Number(p[1]) - 1, Number(p[2])));
    var i = dagStr(idag()), g = dagStr(plus(idag(), -1));
    var nafn = dagur === i ? 'Í dag' : dagur === g ? 'Í gær' : VIKUDAGAR[d.getUTCDay()];
    return nafn + ' · ' + Number(p[2]) + '. ' + MANUDIR[Number(p[1]) - 1] + (p[0] !== String(idag().getUTCFullYear()) ? ' ' + p[0] : '');
  }
  function radHtml(r) {
    var f = flokkInfo(r.flokkur), t = new Date(r.ts), kl = isNaN(t) ? '--:--' : p2(t.getUTCHours()) + ':' + p2(t.getUTCMinutes());
    var felag = r.felag_nafn ? (r.fyrirtaeki_id ? '<a href="#" class="dg-felag" data-dg="felag" data-id="' + esc(r.fyrirtaeki_id) + '" title="' + esc(r.felag_nafn) + '">' + esc(r.felag_nafn) + '</a>' : '<span class="dg-felag" title="' + esc(r.felag_nafn) + '">' + esc(r.felag_nafn) + '</span>') : '';
    var nafn = r.notandi_nafn || '—';
    var upph = r.upphaed != null ? '<b class="dg-kr' + (Number(r.upphaed) < 0 ? ' neg' : '') + '">' + kr(r.upphaed) + '</b>' : '';
    // Tvær línur á síma (.dg-l1 / .dg-l2), ein lína á tölvu (wrapperarnir verða display:contents). Snerting á röð = fullur texti (CSS :focus-within).
    return '<li class="dg-rad' + (r.villa ? ' villa' : '') + (r.er_lota ? ' lota' : '') + '" tabindex="0">' +
      '<span class="dg-l1"><span class="dg-kl">' + kl + '</span>' +
      '<span class="dg-hver' + (r.er_lota ? ' lota' : '') + '" title="' + esc(nafn) + '">' + esc(nafn) + '</span>' +
      '<span class="dg-fl" title="' + esc(f.t) + '"><span aria-hidden="true">' + f.e + '</span> ' + esc(f.t) + '</span></span>' +
      '<span class="dg-l2"><span class="dg-ly" title="' + esc(r.lysing) + '">' + (r.heimild === 'bakfyllt' ? '<i class="dg-bak">bakfyllt</i> ' : '') + esc(r.lysing) + '</span>' +
      '<span class="dg-up">' + upph + '</span><span class="dg-fe">' + felag + '</span></span></li>';
  }
  function listiHtml() {
    var sia = S.sia;
    if (sia.oklarad.length) return oklListiHtml();   // „Ókláruð" kveikt: staða núna í stað færslna tímabilsins
    if (S.saekir && !S.hladid) return '<div class="dg-tom" role="status">Sæki dagbókina…</div>';
    if (S.villa) return '<div class="dg-villa" role="alert">' + esc(S.villa) + ' <button type="button" class="dg-chip on" data-dg="aftur">Reyna aftur</button></div>';
    var rows = S.rows.filter(function (r) { return passar(r, sia, ''); });
    var haus = yfirlitHtml(sia, rows.length, samtals(S.rows, sia)) + (S.skorid ? '<div class="dg-aths" role="note">Aðeins nýjustu ' + HAMARK + ' færslur tímabilsins eru sóttar. Styttu tímabilið til að sjá allt.</div>' : '');
    if (!S.rows.length) return haus + '<div class="dg-tom">Engar færslur ' + (S.fra === S.til ? 'þennan dag' : 'á tímabilinu ' + esc(S.fra) + ' – ' + esc(S.til)) + '. Dagbókin byrjaði 18.12.2026 — eldri saga er bakfyllt úr eldri gögnum.</div>';
    if (!rows.length) return haus + '<div class="dg-tom">Engin færsla passar við valdar síur. <button type="button" class="dg-chip on" data-dg="hreinsa">Hreinsa síur</button></div>';
    var skref = rows.slice(0, S.fleiri), out = [], nuna = null, opid = false;
    var perDag = {}; rows.forEach(function (r) { perDag[r.dagur] = (perDag[r.dagur] || 0) + 1; });
    skref.forEach(function (r) {
      if (r.dagur !== nuna) { if (opid) out.push('</ul></section>'); nuna = r.dagur; opid = true; out.push('<section class="dg-dagur"><h2>' + esc(dagFyrirsogn(r.dagur)) + ' <span>' + perDag[r.dagur] + (perDag[r.dagur] === 1 ? ' færsla' : ' færslur') + '</span></h2><ul class="dg-listi">'); }
      out.push(radHtml(r));
    });
    if (opid) out.push('</ul></section>');
    if (rows.length > skref.length) out.push('<button type="button" class="dg-meira" data-dg="meira">Sýna fleiri (' + (rows.length - skref.length) + ' eftir)</button>');
    return haus + out.join('');
  }
  function stodugt(el, f) {
    var aftur = (rot.Stodugt && rot.Stodugt.vernda) ? rot.Stodugt.vernda(el) : null;
    f(); if (aftur) aftur();
  }
  function ramminn() {
    return '<div class="dg-rammi"><div id="dg-haus"></div>' +
      '<div class="dg-leit"><label class="dg-q"><span class="dg-sr">Leita</span><input type="search" data-dg="q" placeholder="Leita: félag, reikningsnúmer, lýsing…" value="' + esc(S.sia.q) + '" autocomplete="off"></label>' +
      '<label class="dg-upph"><span class="dg-sr">Upphæð frá</span><input type="text" inputmode="decimal" data-dg="upphFra" placeholder="kr frá" value="' + esc(S.sia.upphFra) + '"></label>' +
      '<label class="dg-upph"><span class="dg-sr">Upphæð til</span><input type="text" inputmode="decimal" data-dg="upphTil" placeholder="kr til" value="' + esc(S.sia.upphTil) + '"></label>' +
      '<button type="button" class="dg-chip dg-siutog" data-dg="siurTog" aria-controls="dg-sur"></button></div>' +
      '<div id="dg-okl"></div><div id="dg-sur"></div><div id="dg-listi-rot"></div></div>';
  }
  function teikna() {
    var v = document.getElementById(VIEW_ID); if (!v || !v.classList.contains('active')) return;
    var rotEl = v.querySelector('#' + ROOT); if (!rotEl) return;
    if (S.leyfi === false) { rotEl.innerHTML = '<div class="dg-rammi"><div class="dg-tom"><b>Dagbókin er aðeins fyrir stjórnendur.</b><br>Skráðu þig inn sem stjórnandi til að sjá hana.</div></div>'; return; }
    if (S.leyfi === null) { rotEl.innerHTML = '<div class="dg-rammi"><div class="dg-tom">Athuga aðgang…</div></div>'; return; }
    if (!rotEl.querySelector('#dg-haus')) rotEl.innerHTML = ramminn();
    var a = rotEl.querySelector('#dg-haus'), b = rotEl.querySelector('#dg-sur'), c = rotEl.querySelector('#dg-listi-rot');
    var o = rotEl.querySelector('#dg-okl');
    stodugt(rotEl, function () { a.innerHTML = sidurHaus(); if (o) o.innerHTML = oklHtml(); b.innerHTML = (S.hladid && siaOpin()) ? siaHtml() : ''; c.innerHTML = listiHtml(); uppfaeraTog(rotEl); });
    // Nýtt tímabil í sókn: gömlu raðirnar standa (ekkert hopp) en daufar, svo þær lesist ekki sem svarið.
    var bidur = S.saekir && S.hladid && !S.sia.oklarad.length;
    c.classList.toggle('dg-saekir', bidur); c.setAttribute('aria-busy', bidur ? 'true' : 'false');
  }
  function uppfaeraTog(rotEl) {
    var t = rotEl.querySelector('.dg-siutog'), n = virkarSiur(S.sia), opin = siaOpin();
    if (!t) return;
    t.textContent = 'Síur' + (n ? ' (' + n + ')' : '') + (opin ? ' ▴' : ' ▾');
    t.classList.toggle('on', n > 0); t.setAttribute('aria-expanded', opin ? 'true' : 'false');
    var s = rotEl.querySelector('#dg-sur'); if (s) s.hidden = !opin;
  }

  /* ── atburðir ────────────────────────────────────────────────────────────────────────────────── */
  function togga(arr, v) { var i = arr.indexOf(v); if (i >= 0) arr.splice(i, 1); else arr.push(v); }
  function breytt(saekjaAftur) { vistaSiu(); S.fleiri = SYNA; if (saekjaAftur) saekja(); else teikna(); }
  var _qT = 0;
  function smellur(e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-dg]') : null; if (!el) return;
    var a = el.getAttribute('data-dg'), sia = S.sia;
    if (el.tagName === 'INPUT') return;           // innsláttur fer um 'input'/'change'
    if (a === 'tog') { togga(sia[el.getAttribute('data-l')], el.getAttribute('data-v')); breytt(false); return; }
    if (a === 'dagar') { sia.dagar = el.getAttribute('data-v'); if (sia.dagar === 'sia') { var b = bil(sia); sia.fra = b[0]; sia.til = b[1]; } breytt(true); return; }
    if (a === 'afvirkja') {
      var l = el.getAttribute('data-l'), v = el.getAttribute('data-v');
      if (l === 'flokkur' || l === 'notandi' || l === 'tafla' || l === 'oklarad') { var i = sia[l].indexOf(v); if (i >= 0) sia[l].splice(i, 1); }
      else if (l === 'q') { sia.q = ''; var qi = document.querySelector('#' + VIEW_ID + ' [data-dg="q"]'); if (qi) qi.value = ''; }
      else if (l === 'upph') { sia.upphFra = ''; sia.upphTil = ''; ['upphFra', 'upphTil'].forEach(function (k) { var x = document.querySelector('#' + VIEW_ID + ' [data-dg="' + k + '"]'); if (x) x.value = ''; }); }
      else if (l in sia) sia[l] = false;
      breytt(false); return;
    }
    if (a === 'hreinsa') {
      var d = sjalfgefid(); d.dagar = sia.dagar; d.fra = sia.fra; d.til = sia.til; S.sia = d;
      document.querySelectorAll('#' + VIEW_ID + ' input[data-dg="q"],#' + VIEW_ID + ' input[data-dg="upphFra"],#' + VIEW_ID + ' input[data-dg="upphTil"]').forEach(function (x) { x.value = ''; });
      breytt(false); return;
    }
    if (a === 'siurTog') { sia.opid = siaOpin() ? 'nei' : 'ja'; breytt(false); return; }
    if (a === 'meira') { S.fleiri += SYNA; teikna(); return; }
    if (a === 'aftur') { saekja(); saekjaOkl(); return; }
    if (a === 'felag') {
      e.preventDefault();
      var id = Number(el.getAttribute('data-id'));
      try { if (typeof rot._openCompanySafe === 'function') { rot._openCompanySafe(id); return; } } catch (_) {}
      try { rot.location.hash = '#company/' + id; } catch (_) {}
    }
  }
  function inntak(e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-dg]') : null; if (!el || el.tagName !== 'INPUT') return;
    var a = el.getAttribute('data-dg'), sia = S.sia;
    if (a === 'q' || a === 'upphFra' || a === 'upphTil') {
      sia[a] = el.value; clearTimeout(_qT);
      _qT = setTimeout(function () { vistaSiu(); S.fleiri = SYNA; var v = document.getElementById(VIEW_ID), c = v && v.querySelector('#dg-listi-rot'); if (c) stodugt(c, function () { c.innerHTML = listiHtml(); }); var b = v && v.querySelector('#dg-sur'); if (b && S.hladid && siaOpin()) stodugt(b, function () { b.innerHTML = siaHtml(); }); var rr = v && v.querySelector('#' + ROOT); if (rr) uppfaeraTog(rr); }, 180);
    } else if (a === 'villa' || a === 'felaLotu' || a === 'felaKerfi') { sia[a] = !!el.checked; breytt(false); }
    else if ((a === 'fra' || a === 'til') && e.type === 'change') { sia[a] = el.value; breytt(true); }
  }

  /* ── útlit (mobile-first, snertimörk ≥ 44 px, kontrast ≥ 4,5:1) ───────────────────────────────── */
  function css() {
    var V = '#' + VIEW_ID, P = 'html body ' + V, N = '#0b2447', O = '#c2410c', LINE = '#d3dae4', INK = '#16202e', SOFT = '#3a475a';
    var SANS = '"IBM Plex Sans",system-ui,-apple-system,"Segoe UI",sans-serif', MONO = '"JetBrains Mono",ui-monospace,monospace', DISP = '"Playfair Display",Georgia,serif';
    // Grunnur = snertiskjár (≥ 44 px, 16 px í reitum); (pointer:fine) þéttir niður í 24–30 px. Breidd (≥ 900) ræður aðeins uppsetningu, ekki stærð snertimarka.
    return [
      P + '{display:none;min-height:100vh;padding:0 0 96px;background:#e8ecf2!important;background-image:none!important;color:' + INK + ';font:400 13px/1.4 ' + SANS + '}',
      P + '.active{display:block}',
      V + ' .dg-rammi{max-width:1280px;margin:0 auto;padding:8px}',

      /* haus: titill + undirtitill á einni línu, tímabil við hliðina á tölvu; appelsínugul undirlína = Brunastál */
      V + ' .dg-haus{display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px;background:' + N + ';color:#fff;border-radius:10px;padding:10px 12px 13px;margin-bottom:8px;box-shadow:inset 0 -3px 0 #ea580c}',
      V + ' .dg-titill{flex:1 1 100%;min-width:0;display:flex;align-items:baseline;gap:10px}',
      P + ' .dg-titill h1{flex:0 0 auto;margin:0;font:700 20px/1.1 ' + DISP + '!important;letter-spacing:-.01em;color:#fff!important}',
      P + ' .dg-titill p{flex:1 1 0;min-width:0;margin:0;font:400 12px/1.3 ' + SANS + '!important;color:#cfdaec!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      V + ' .dg-haus .dg-hopur{flex:1 1 100%;border:0;padding:0;margin:0}',
      V + ' .dg-chips{display:flex;flex-wrap:wrap;gap:6px}',
      V + ' .dg-dagar .dg-chips{gap:4px}',
      V + ' .dg-dagar .dg-chip{flex:1 1 auto;padding:0 5px;font-size:12px!important}',
      V + ' .dg-stutt{display:none}',
      P + ' .dg-chip .dg-t,' + P + ' .dg-chip .dg-lang,' + P + ' .dg-chip .dg-stutt,' + P + ' .dg-chip .dg-e{color:inherit!important}',
      '@media(max-width:599px){' + V + ' .dg-dagar .dg-lang{display:none}' + V + ' .dg-dagar .dg-stutt{display:inline}}',

      /* flísar (síur) */
      P + ' .dg-chip{display:inline-flex;align-items:center;justify-content:center;gap:5px;min-height:44px;min-width:44px;margin:0;padding:0 11px;border:1px solid ' + LINE + '!important;border-radius:999px!important;background:#fff!important;color:' + INK + '!important;font:500 13px/1 ' + SANS + '!important;text-transform:none!important;letter-spacing:0!important;box-shadow:none!important;white-space:nowrap;cursor:pointer}',
      // Norman: valin flís sést á ✓ og þyngd, ekki bara lit — eins í öllum hópum.
      P + ' .dg-chip.on::before{content:"✓";font-size:11px;font-weight:700;margin-right:-1px}',
      P + ' .dg-chip .dg-e{font-size:12px;line-height:1}',
      P + ' .dg-chip .dg-n{min-width:20px;padding:2px 6px;border-radius:999px;background:#e8ecf2;color:' + SOFT + ';font:600 12px/1.15 ' + MONO + ';text-align:center}',
      P + ' .dg-chip.on{background:' + N + '!important;border-color:' + N + '!important;color:#fff!important}',
      P + ' .dg-chip.on .dg-n{background:#fff;color:' + N + '}',
      // Fylltur (ógegnsær) litur: contrast-skanni 313 les hálfgegnsæjan bakgrunn sem ljósan og málar textann dökkan (mælt 1,6:1).
      P + ' .dg-haus .dg-chip{background:#1f3d70!important;border-color:#6b88ba!important;color:#fff!important}',
      P + ' .dg-haus .dg-chip.on{background:#fff!important;border-color:#fff!important;color:' + N + '!important;font-weight:700!important}',
      V + ' .dg-fratil{display:flex;gap:8px;width:100%;margin-top:6px}',
      V + ' .dg-fratil label{flex:1 1 0;min-width:0;display:flex;align-items:center;gap:6px;font-size:12px;color:#d6e0f0}',
      V + ' .dg-fratil input{flex:1 1 auto;min-width:0}',

      /* reitir. „html body" fremst: þema appsins setur ljósgrátt á reiti og fölan staðgengiltexta (mælt 1,71:1) — hér ≥ 4,5:1. */
      P + ' input[type=date],' + P + ' input[type=search],' + P + ' input[type=text]{min-height:44px;margin:0;padding:0 10px;border:1px solid #8795aa!important;border-radius:10px!important;background:#fff!important;background-image:none!important;color:' + INK + '!important;font:400 16px/1.2 ' + SANS + '!important;box-sizing:border-box;box-shadow:none!important;color-scheme:light}',
      P + ' input::placeholder{color:#4a586c!important;opacity:1!important}',
      V + ' .dg-leit{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto;grid-template-areas:"q q q" "fra til tog";gap:6px;margin-bottom:8px}',
      V + ' .dg-q{grid-area:q;display:block}' + V + ' .dg-q input{width:100%}',
      V + ' .dg-q+.dg-upph{grid-area:fra}' + V + ' .dg-upph+.dg-upph{grid-area:til}',
      V + ' .dg-upph{display:block;min-width:0}' + V + ' .dg-upph input{width:100%}',
      P + ' .dg-siutog{grid-area:tog;min-width:84px}',
      V + ' .dg-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}',

      /* síuspjald */
      V + ' #dg-sur{background:#fff;border:1px solid ' + LINE + ';border-radius:10px;padding:2px 12px 6px;margin-bottom:8px}',
      V + ' #dg-sur:empty{display:none}',
      V + ' fieldset.dg-hopur{border:0;margin:8px 0 0;padding:0;min-width:0}',
      P + ' fieldset.dg-hopur legend{padding:0 0 4px;font:600 12px/1.2 ' + SANS + '!important;color:' + SOFT + '!important;text-transform:none!important;letter-spacing:0!important}',
      V + ' fieldset.dg-hopur legend i{font-style:normal;color:' + O + ';font-weight:700}',
      V + ' .dg-tog{display:flex;flex-wrap:wrap;gap:0 16px;margin-top:6px;padding-top:2px;border-top:1px solid #e4e9f1}',
      V + ' .dg-sw{display:inline-flex;align-items:center;gap:7px;min-height:44px;cursor:pointer;font:500 13px ' + SANS + '}',
      V + ' .dg-sw input{width:18px;height:18px;margin:0;accent-color:' + N + '}',

      /* yfirlitslína: teljari og virkar síur á SÖMU línu */
      V + ' .dg-yfirlit{display:flex;flex-wrap:wrap;align-items:center;gap:2px 6px;padding:2px 2px 4px;font-size:12px;color:' + SOFT + '}',
      V + ' .dg-yfirlit b{color:' + INK + ';font-size:13px}',
      V + ' .dg-tel{margin-right:4px}',
      V + ' .dg-virkar{display:contents}',
      P + ' .dg-x{min-height:44px;padding:0 11px;border:1px solid ' + O + '!important;border-radius:999px!important;background:#fff7ed!important;color:#7c2d12!important;font:500 12px/1 ' + SANS + '!important;cursor:pointer;box-shadow:none!important}',
      P + ' .dg-x.dg-allt{background:' + O + '!important;color:#fff!important}',
      V + ' .dg-aths,' + V + ' .dg-villa{margin:4px 0;padding:8px 12px;border-radius:10px;background:#fff7ed;border:1px solid #fdba74;color:#7c2d12;font-size:12px}',
      V + ' .dg-tom{margin:10px 0;padding:18px 14px;border-radius:10px;background:#fff;border:1px dashed #8795aa;text-align:center;color:' + SOFT + '}',

      /* dagur = eitt spjald: lág fyrirsögn + raðir */
      V + ' .dg-dagur{margin-top:12px}',
      V + ' #dg-listi-rot.dg-saekir .dg-dagur{opacity:.45}',
      P + ' .dg-dagur h2{display:flex;align-items:baseline;gap:8px;margin:0 0 4px;padding:0 0 0 8px;border-left:3px solid #ea580c;background:none;font:700 13px/1.3 ' + SANS + '!important;color:' + N + '!important;letter-spacing:0!important;text-transform:none!important}',
      V + ' .dg-dagur h2 span{margin-left:auto;font-weight:500;font-size:12px;color:' + SOFT + '}',
      V + ' .dg-listi{background:#fff;border:1px solid ' + LINE + ';border-radius:10px;overflow:hidden}',
      V + ' .dg-listi{list-style:none;margin:0;padding:0}',

      /* röð á síma: tvær línur. L1 = kl · hver · flokkur; L2 = félag · lýsing · upphæð */
      V + ' .dg-rad{display:block;padding:6px 10px;border-bottom:1px solid #edf0f5;outline:0;-webkit-tap-highlight-color:transparent}',
      V + ' .dg-rad:last-child{border-bottom:0}',
      V + ' .dg-l1,' + V + ' .dg-l2{display:flex;align-items:center;gap:8px;min-width:0}',
      V + ' .dg-l2{margin-top:1px}',
      V + ' .dg-kl{flex:0 0 auto;font:600 12px/1.4 ' + MONO + ';color:' + SOFT + '}',
      V + ' .dg-hver{flex:0 1 auto;min-width:0;font-weight:700;color:' + N + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      V + ' .dg-hver.lota{padding:0 7px;border-radius:999px;background:#ede9fe;color:#4c1d95}',
      V + ' .dg-fl{flex:0 1 auto;min-width:0;max-width:52%;margin-left:auto;font-size:12px;color:' + SOFT + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      V + ' .dg-ly{flex:1 1 0;min-width:0;color:' + INK + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      V + ' .dg-up{flex:0 0 auto;margin-left:auto;font:600 12px/1.4 ' + MONO + '}',
      V + ' .dg-up:empty,' + V + ' .dg-fe:empty{display:none}',
      V + ' .dg-fe{flex:0 1 auto;min-width:0;max-width:46%;order:-1}',
      V + ' .dg-kr{color:#14532d;white-space:nowrap}' + V + ' .dg-kr.neg{color:#991b1b}',
      V + ' .dg-bak{font-size:12px;color:#4a586c;border:1px solid #8795aa;border-radius:999px;padding:0 6px;font-style:normal}',
      V + ' .dg-felag{display:inline-block;max-width:100%;vertical-align:top;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      P + ' .dg-felag{font:600 13px/1.4 ' + SANS + '!important}',
      V + ' a.dg-felag{color:#1d4ed8;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:2px}',
      V + ' span.dg-felag{color:' + INK + '}',
      /* villa og lota þurfa að sjást greinilega */
      V + ' .dg-rad.lota{background:#f7f5ff;box-shadow:inset 3px 0 0 #6d28d9}',
      V + ' .dg-rad.lota:focus-within{background:#efeaff}',
      V + ' .dg-rad.villa{background:#fef2f2;box-shadow:inset 3px 0 0 #b91c1c}',
      V + ' .dg-rad.villa .dg-ly{color:#7f1d1d;font-weight:600}',
      V + ' .dg-rad.villa .dg-fl{color:#991b1b;font-weight:600}',
      /* snerting/fókus á röð = fullur texti (CSS eingöngu, hækkar röðina aðeins að ósk notandans) */
      V + ' .dg-rad:focus-within{background:#f3f6fb}',
      V + ' .dg-rad.villa:focus-within{background:#fde8e8}',
      V + ' .dg-rad:focus-within .dg-ly,' + V + ' .dg-rad:focus-within .dg-hver,' + V + ' .dg-rad:focus-within .dg-fl,' + V + ' .dg-rad:focus-within .dg-felag{white-space:normal;overflow:visible;text-overflow:clip;overflow-wrap:anywhere}',
      V + ' .dg-rad:focus-within .dg-l2{align-items:flex-start}',
      V + ' .dg-rad:focus-visible{outline:2px solid ' + O + ';outline-offset:-2px}',
      V + ' .dg-meira{display:block;margin:10px auto;min-height:44px;padding:0 22px;border:0;border-radius:10px;background:' + N + ';color:#fff;font:600 13px ' + SANS + ';cursor:pointer}',
      /* Ókláruð: ein lína yfir síunum (appelsínugul rönd = „bíður þín"); listinn notar sömu dagfyrirsagnir og dagbókin */
      V + ' .dg-okl{display:flex;align-items:center;gap:4px 10px;flex-wrap:wrap;margin:0 0 8px;padding:6px 10px;border-radius:10px;background:#fff7ed;border:1px solid #fdba74;border-left:4px solid ' + O + '}',
      V + ' .dg-okl:empty{display:none}',
      V + ' .dg-okl-t{color:#7c2d12;font:700 13px ' + SANS + '}',
      V + ' .dg-okl-t .dg-n{margin-left:4px;padding:1px 7px;border-radius:999px;background:' + O + ';color:#fff;font:700 11px/16px ' + MONO + '}',
      V + ' .dg-okl-tomt span{color:' + SOFT + ';font-size:13px}',
      V + ' .dg-okl-villa{color:#7f1d1d;background:#fef2f2;border-color:#fca5a5;border-left-color:#b91c1c}',
      V + ' .dg-okl .dg-chip:not(.on){background:#fff}',
      V + ' .dg-okrad{display:flex;align-items:center;gap:8px;min-width:0;padding:6px 10px;border-bottom:1px solid #edf0f5;outline:0}',
      V + ' .dg-okrad:last-child{border-bottom:0}',
      V + ' .dg-od{flex:0 0 46px;text-align:right;font:700 12px/1.4 ' + MONO + ';color:#9a3412}',
      V + ' .dg-ol{flex:1 1 0;min-width:0;color:' + INK + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      V + ' .dg-okrad .dg-fe{flex:0 1 auto;max-width:40%;min-width:0;order:0}',
      V + ' .dg-okrad:focus-within{background:#f3f6fb}',
      V + ' .dg-okrad:focus-within .dg-ol{white-space:normal;overflow:visible;overflow-wrap:anywhere}',
      V + ' button:focus-visible,' + V + ' a:focus-visible,' + V + ' input:focus-visible{outline:2px solid ' + O + ';outline-offset:2px}',

      /* snertimörk: félagstengill í röð fær 44 px snertiflöt án þess að röðin hækki (padding út, neikvæð spássía inn) */
      '@media(pointer:coarse){' + V + ' a.dg-felag{padding:14px 0;margin:-14px 0}}',

      /* mús: þétt */
      '@media(pointer:fine){' +
        P + ' .dg-chip{min-height:26px;min-width:0;padding:0 9px;font-size:12px!important}' +
        P + ' .dg-dagar .dg-chip{min-height:28px}' +
        P + ' .dg-siutog{min-height:30px}' +
        P + ' input[type=date],' + P + ' input[type=search],' + P + ' input[type=text]{min-height:30px;font-size:13px!important}' +
        V + ' .dg-sw{min-height:26px}' +
        P + ' .dg-x{min-height:24px;padding:0 9px}' +
        V + ' .dg-meira{min-height:30px}' +
        V + ' .dg-chips{gap:4px}' +
        V + ' fieldset.dg-hopur{margin-top:6px}' +
        V + ' .dg-tog{margin-top:6px}' +
      '}',

      /* breitt (≥ 900): haus á einni línu, síur með merki til vinstri, raðir á einni línu með dálkum */
      '@media(min-width:900px){' +
        V + ' .dg-rammi{padding:12px 16px}' +
        V + ' .dg-haus{padding:8px 14px 11px}' +
        V + ' .dg-titill{flex:1 1 320px}' +
        V + ' .dg-haus .dg-hopur.dg-dagar{flex:0 0 auto}' +
        V + ' .dg-dagar .dg-chip{flex:0 0 auto;padding:0 10px}' +
        V + ' .dg-fratil{width:auto;margin-top:0;margin-left:8px;flex:0 0 auto}' +
        V + ' .dg-haus .dg-dagar{display:flex;flex-wrap:wrap;align-items:center}' +
        V + ' .dg-fratil label{flex:0 0 auto}' +
        V + ' .dg-fratil input{flex:0 0 150px}' +
        V + ' .dg-leit{grid-template-columns:minmax(0,1fr) 116px 116px auto;grid-template-areas:"q fra til tog"}' +
        V + ' fieldset.dg-hopur{display:flow-root}' +
        V + ' fieldset.dg-hopur legend{float:left;width:150px;padding:4px 10px 0 0}' +
        V + ' fieldset.dg-hopur .dg-chips{display:flex;margin-left:150px}' +
        
        V + ' .dg-rad{display:grid;grid-template-columns:44px 158px 142px minmax(0,1fr) 92px 170px;align-items:center;column-gap:10px;padding:4px 14px;min-height:30px}' +
        V + ' .dg-l1,' + V + ' .dg-l2{display:contents}' +
        V + ' .dg-hver{justify-self:start;max-width:100%}' +
        V + ' .dg-fl{max-width:none;margin:0}' +
        V + ' .dg-ly{flex:none}' +
        V + ' .dg-up{margin:0;text-align:right}' +
        V + ' .dg-up:empty,' + V + ' .dg-fe:empty{display:block}' +
        V + ' .dg-fe{order:0;max-width:none}' +
        V + ' .dg-rad:focus-within .dg-l2{align-items:center}' +
        V + ' .dg-rad:focus-within{align-items:start}' +
      '}',
      '@media(min-width:1200px){' +
        V + ' .dg-rad{grid-template-columns:44px 170px 170px minmax(0,1fr) 100px 220px}' +
      '}'
    ].join('\n');
  }

  /* ── síðan sjálf (sama mynstur og 562) ───────────────────────────────────────────────────────── */
  function injectCss() {
    if (document.getElementById('_dagbok581-css')) return;
    var st = document.createElement('style'); st.id = '_dagbok581-css'; st.textContent = css();
    (document.head || document.documentElement).appendChild(st);
  }
  function ensureView() {
    var v = document.getElementById(VIEW_ID); if (v) return v;
    v = document.createElement('div'); v.id = VIEW_ID; v.className = 'view'; v.innerHTML = '<div id="' + ROOT + '"></div>';
    v.addEventListener('click', smellur);
    v.addEventListener('input', inntak);
    v.addEventListener('change', inntak);
    document.body.appendChild(v);
    return v;
  }
  function opna() {
    injectCss();
    var v = ensureView();
    document.querySelectorAll('.view,[id^="view-"]').forEach(function (x) { x.style.display = 'none'; x.classList.remove('active'); });
    v.style.display = 'block'; v.classList.add('active');
    document.querySelectorAll('.vnav-btn').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-view') === NAV_KEY); });
    try { if ((location.hash || '').replace(/^#/, '') !== NAV_KEY) history.replaceState(null, '', '#' + NAV_KEY); } catch (_) {}
    lesaSiu();
    teikna();
    erAdmin().then(function (ok) { if (!ok) { teikna(); return; } saekja(); saekjaOkl(); });
  }
  function fela() { try { var v = document.getElementById(VIEW_ID); if (v) { v.style.display = 'none'; v.classList.remove('active'); } } catch (_) {} }
  function patchSwitchView() {
    if (!rot.App) { setTimeout(patchSwitchView, 150); return; }
    if (rot.App._dagbokPatched) return;
    var orig = rot.App.switchView;
    rot.App.switchView = function (view) {
      if (view === NAV_KEY) { opna(); return; }
      var r = orig ? orig.apply(this, arguments) : undefined;
      fela();
      return r;
    };
    for (var k in orig) { try { rot.App.switchView[k] = orig[k]; } catch (_) {} }
    rot.App._dagbokPatched = true;
  }
  function boot() {
    patchSwitchView();
    if ((location.hash || '').replace(/^#/, '') === NAV_KEY) setTimeout(function () { if (rot.App && rot.App.switchView) rot.App.switchView(NAV_KEY); else opna(); }, 300);
    rot.addEventListener('hashchange', function () { if ((location.hash || '').replace(/^#/, '') === NAV_KEY) opna(); });
  }

  rot.Dagbok = { version: '581f', opna: opna, S: S, passar: passar, bil: bil, samtals: samtals, flokkar: FLOKKAR, sjalfgefid: sjalfgefid, saekja: saekja, saekjaOkl: saekjaOkl };
  if (typeof document === 'undefined') return;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(typeof window !== 'undefined' ? window : globalThis);
