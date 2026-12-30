/* ============================================================================================================
 * 581-dagbok.js — DAGBÓK: hvað starfsfólk gerir í kerfinu (18.12.2026, Agnar)
 *
 * Agnar: „Dagbók … Daily registry … til að sjá villur og ókláruð verk sem við gleymum … síðan bara fullt af
 * síum við öll atriðin, og get valið að hafa kveikt á nokkrum."
 *
 * GÖGN: taflan `dagbok` (sql/2026-12-18_dagbok.sql). Hana skrifa KVEIKJUR í grunninum (solur, verkbeidnir, uttaeki,
 * thjonustubeidni, fyrirtaeki …) — þessi skrá les hana aðeins. RLS: aðeins rola = Admin les.
 * Óinnskráður eða Starfsmaður/Afgreiðsla sér „Aðeins fyrir stjórnendur".
 *
 * SÍUR (fjölval): innan síu = EÐA, milli sía = OG. Dagsetningarbilið er sótt á þjóninn; allt annað síast í vafranum
 * svo teljararnir á hverri síu séu lifandi (teljari síu telur með ÖLLUM hinum síunum en án sinnar eigin).
 * Valið geymist á ÞJÓNINUM (Vidmot, regla Agnars 15.10.2026) og er eins á öllum vélum. Það stendur líka í slóðinni
 * sem undirslóð án „=" (#dagbok/flokkur:krafa/dagar:30) — 218 og 154 lesa „=" sem annars konar tengil.
 *
 * 581g (30.12.2026, úttekt 29.12.): síurnar eru þrír fellihnappar (Hvað · Hver · Meira); línan endurtekur ekki flokk,
 * félag né upphæð og notar íslensk orð (stytta — aðeins BIRTING, gögnin eru óbreytt); fjórar eða fleiri færslur sama
 * manns og flokks á sömu mínútu falla í eina línu (hopa); „Ókláruð" er virkur listi (dagbok_oklarad_afgreitt).
 *
 * 581j (30.12.2026, „gerðu þetta perfect"): BRUNASTÁL C eftir listasíðumynstrinu (167): málmhaus með hnoðum,
 * stálplata undir „Ókláruð", hvít listaskel með eigin málmhaus sem ber leit og síur, silfur/málmtakkar, díóður í stað
 * emoji, stroke-SVG í stað ▸ ▾ ✓ ✕. Þröngt útlit ræðst af GÁMNUM (container query), ekki glugganum: síminn er 980 px í
 * skjáborðsham. Sími: „Ókláruð" er ein lárétt renna og lýsingin fær tvær línur. Að auki: „Villur" við hlið Ókláruð,
 * „Sótt kl." með endursókn, tímamörk reglnanna í orðum (rpc dagbok_throskuldar), ör á klipptum línum, örvalyklar
 * í listanum (eitt Tab-stopp), „Opna" á stakt tilboð og á dagskrána.
 *
 * Síðan: view-dagbok · NAV_KEY 'dagbok' · App.switchView('dagbok') · #dagbok (sama mynstur og 562).
 * API: window.Dagbok = { opna, S, passar, stytta, hopa, slod, lesaSlod, flokkar }
 * ============================================================================================================ */
(function (rot) {
  'use strict';
  if (rot.Dagbok) return;

  var VIEW_ID = 'view-dagbok', NAV_KEY = 'dagbok', ROOT = '_dagbok581-root', VKEY = 'dagbok.sia';
  var HAMARK = 20000;      // mest þetta margar raðir í vafra í einu (DB.fetchAll síðuskiptir í 1000)
  var SYNA = 150;          // línur sýndar í einu í listanum
  var HOPLAGMARK = 4;      // svona margar eins færslur á sömu mínútu falla í eina línu

  // Flokkar: heiti + díóða (l: g = lokið/greitt, gu = opnað/bíður, r = villa/kredit/eytt, '' = hlutlaust).
  // Óþekktur flokkur (ný kveikja síðar) sýnist undir eigin heiti — engu er sleppt.
  var FLOKKAR = {
    reikningur:   { t: 'Reikningur',            l: '' },
    kredit:       { t: 'Kredit',                l: 'r' },
    krafa:        { t: 'Krafa send',            l: 'gu' },
    greidsla:     { t: 'Greiðsla',              l: 'g' },
    taeki_inn:    { t: 'Tæki tekið inn',        l: 'gu' },
    taeki_afhent: { t: 'Tæki afhent',           l: 'g' },
    tilbod:       { t: 'Tilboð',                l: 'gu' },
    i_vinnslu:    { t: 'Staða máls / Í vinnslu', l: 'gu' },
    nytt_mal:     { t: 'Nýtt mál',              l: 'gu' },
    bilstjori:    { t: 'Bílstjóra-appið',      l: '' },
    sent_ut:      { t: 'Sent úr kerfi',         l: 'g' },
    svar:         { t: 'Svar til kúnna',        l: 'g' },
    kt_breyting:  { t: 'Kennitala breytt',      l: '' },
    dagskra:      { t: 'Á dagskrá',             l: 'gu' },
    verd:         { t: 'Verð breytt',           l: '' },
    lager:        { t: 'Lagerstaða',            l: '' },
    thjonusta:    { t: 'Inn/út úr þjónustu',    l: '' },
    skyrsla:      { t: 'Skýrsla',               l: 'g' },
    afslattur:    { t: 'Afsláttur',             l: '' },
    sameining:    { t: 'Félög sameinuð',        l: '' },
    adgangur:     { t: 'Aðgangur / innskráning', l: '' },
    eyding:       { t: 'Eytt / falið',          l: 'r' },
    villa:        { t: 'Villa',                 l: 'r' }
  };
  // Íslensk heiti í stað töfluheita, stöðuorða og innri merkja (H2). Óþekkt gildi stendur óbreytt — engu er sleppt.
  var TOFLUR = { solur: 'Sölur og reikningar', verkbeidnir: 'Verkstæði', thjonustubeidni: 'Þjónustuborðið', customer_documents: 'Skjöl og skýrslur',
    bilstjori_vakt: 'Bílstjóra-appið', villur: 'Villuskrá', app_settings: 'Ársskoðun og stillingar', fyrirtaeki: 'Fyrirtæki', vorur: 'Vörur',
    vorur_hreyfingar: 'Lagerhreyfingar', 'email-send': 'Sjálfvirkur póstur', 'postur-ut': 'Sjálfvirkur póstur', 'postur-senda': 'Póstur starfsmanna', hub_adgangar: 'Aðgangar',
    tilbod: 'Tilboð', dagskra: 'Dagskrá', uttaeki: 'Tækjaskrá' };
  var NOFN = { 'Kerfi': 'Sjálfvirkt', 'postgres': 'Bein SQL-skrift' };
  var STODUR = { received: 'móttekið', ready: 'tilbúið', collected: 'afhent', inprogress: 'í vinnslu', in_progress: 'í vinnslu', i_vinnslu: 'í vinnslu',
    draft: 'drög', drog: 'drög', sent: 'sent', nytt: 'nýtt', lokad: 'lokað', tilbuid: 'tilbúið', final: 'lokið', 'void': 'ógilt', leidretting: 'leiðrétting',
    beidni: 'beiðni' };
  var HEIMILDIR = { pos: 'búðarsala', uttekt: 'úttekt', brunakerfi: 'brunakerfi', vatnsudakerfi: 'vatnsúðakerfi', vinnublad: 'vinnublað',
    stigleidsla: 'stigleiðsla', slokkvikerfi: 'slökkvikerfi' };
  var FRA = { 'postur-sjalfvirkt': 'úr pósti', 'ai-uppfaerslur': 'sjálfvirk tillaga', 'claude': 'frá Claude', 'claude-code': 'frá Claude', 'payday-push': 'frá Payday-sendingu' };
  var OKL_STUTT = { verkstaedi: 'Á verkstæði', reikningur: 'Reikningur án kröfu', dagskra: 'Dagskrá liðin', tilbod: 'Tilboð án svars', i_vinnslu: 'Mál í vinnslu', skyrsla: 'Skýrsla án reiknings' };
  var OKL_ORSTUTT = { verkstaedi: 'Verkstæði', reikningur: 'Án kröfu', dagskra: 'Dagskrá', tilbod: 'Tilboð', i_vinnslu: 'Mál', skyrsla: 'Skýrsla' };
  var OKL_OPNA = { reikningur: 'Opna reikning', verkstaedi: 'Opna í Afgreiðslu', tilbod: 'Opna tilboð', i_vinnslu: 'Opna mál', dagskra: 'Opna dagskrá' };
  var DAGAR = [['idag', 'Í dag'], ['gaer', 'Í gær'], ['7', '7 dagar'], ['30', '30 dagar'], ['90', '90 dagar'], ['sia', 'Frá–til']];
  var VIKUDAGAR = ['sun', 'mán', 'þri', 'mið', 'fim', 'fös', 'lau'];
  var MANUDIR = ['jan', 'feb', 'mar', 'apr', 'maí', 'jún', 'júl', 'ágú', 'sep', 'okt', 'nóv', 'des'];
  // Tákn: inline stroke-SVG. Aldrei ▸ ▾ ✓ ✕ — Android teiknar þau sem emoji (Brunastál C, listasíður).
  var IK = { nidur: '<path d="M6 9l6 6 6-6"/>', upp: '<path d="M6 15l6-6 6 6"/>', haegri: '<path d="M9 6l6 6-6 6"/>', hak: '<path d="M5 12l5 5 9-10"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>', hring: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>', leit: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>' };
  function ik(d, s, k) {
    return '<svg class="dg-ik' + (k ? ' ' + k : '') + '" width="' + (s || 14) + '" height="' + (s || 14) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + d + '</svg>';
  }
  function led(l) { return '<i class="dg-led' + (l ? ' ' + l : '') + '" aria-hidden="true"></i>'; }

  function sjalfgefid() {
    return { flokkur: [], notandi: [], tafla: [], dagar: '7', fra: '', til: '', q: '', upphFra: '', upphTil: '', villa: false, felaLotu: false, felaKerfi: false, oklarad: [] };
  }
  // spjald: hvaða síuspjald er opið ('' | 'flokkur' | 'notandi' | 'meira') og opnir: útfelldar runur — tímabundin staða, ekki val.
  var S = { rows: [], hladid: false, saekir: false, villa: '', skorid: false, leyfi: null, fra: '', til: '', fleiri: SYNA, sia: sjalfgefid(), spjald: '', opnir: {}, sott: null,
    // „Ókláruð": rpc dagbok_oklarad_virkt() — staða í gögnunum núna, óháð tímabilinu. tekid = það sem var tekið af lista. thr = tímamörk reglnanna.
    okl: { rows: [], tekid: [], thr: {}, hladid: false, villa: '', afgr: null, astaeda: '', vinnur: false, villaAf: '', sidast: null, synaTekid: false } };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  // Ísland er UTC allt árið — dagur og klukka reiknuð úr UTC svo útkoman sé sú sama á hvaða tæki sem er.
  function dagStr(d) { return d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate()); }
  function idag() { return new Date(); }
  function plus(d, n) { return new Date(d.getTime() + n * 86400000); }
  function tala(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function kr(n) { n = Math.round(Number(n) || 0); return (n < 0 ? '−' : '') + tala(Math.abs(n)) + ' kr'; }
  function flokkInfo(k) { return FLOKKAR[k] || { t: k, l: '' }; }
  function leggja(k) { return flokkInfo(k).t; }
  function tofluHeiti(k) { return TOFLUR[k] || k; }
  function nafnSyna(n) { return NOFN[n] || n || '—'; }
  function stada(o) { return STODUR[o] || o; }
  // Tímamörk reglu í orðum („eldra en 7 daga"); 0 = regla sem kviknar daginn eftir (dagskrá).
  function throskTexti(n) {
    if (n == null || isNaN(Number(n))) return '';
    n = Number(n);
    return n <= 0 ? 'dagsetning liðin' : 'eldra en ' + n + (n === 1 ? ' dags' : ' daga');
  }

  /* ── línutexti: það sem röðin sýnir þegar í eigin dálki (flokkur, félag, upphæð) er ekki endurtekið ──────────── */
  function stytta(r) {
    var t = String((r && r.lysing) || ''); if (!t) return '';
    var f = r.flokkur ? FLOKKAR[r.flokkur] : null, nafn = String(r.felag_nafn || '').trim();
    if (r.upphaed != null && !isNaN(Number(r.upphaed))) {
      var u = String(Math.abs(Math.round(Number(r.upphaed))));
      t = t.replace(new RegExp('\\s+[—–]\\s+-?' + u + '\\s?kr\\b'), '').replace(new RegExp('\\s*\\(-?' + u + '\\s?kr\\)'), '');
    }
    if (nafn) {
      var e = nafn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      t = t.replace(new RegExp('\\s+(?:á|—|–|·)\\s+' + e + '(?=$|[\\s:,.)—–])'), '')
           .replace(new RegExp('\\s*\\(' + e + '\\)'), '')
           .replace(new RegExp('^(Ársskoðun)\\s+' + e + ':'), '$1:');
    }
    t = t.replace(/\[([a-z_-]+)\]/g, function (m, k) { return HEIMILDIR[k] ? '(' + HEIMILDIR[k] + ')' : m; })
         .replace(/\(frá ([^)]{1,30})\)/g, function (m, k) { return FRA[k] ? '(' + FRA[k] + ')' : m; })
         .replace(/([a-z_]+) → ([a-z_]+)/g, function (m, a, b) { return stada(a) + ' → ' + stada(b); })
         .replace(/(staða |enn „)([a-z_]+)/g, function (m, a, b) { return a + stada(b); })
         .replace(/\((draft|sent|drog|final|void|leidretting)\)/g, function (m, k) { return '(' + stada(k) + ')'; })
         .replace(/\bReikningur (R-\d)/g, '$1')
         .replace(/\bfyrirtaeki (\d+)/g, 'fyrirtæki $1')
         .replace(/(\d{4,})(?=\s?kr\b)/g, tala);
    if (f && f.t && r.flokkur !== 'villa') {
      var lt = f.t.toLowerCase(), byrjun = t.toLowerCase();
      if (byrjun.indexOf(lt + ':') === 0 || byrjun.indexOf(lt + ' ') === 0) t = t.slice(lt.length + 1);
    }
    t = t.replace(/^[\s:]+/, '').replace(/\s+$/, '');
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  function textiR(r) { return r._st != null ? r._st : (r._st = stytta(r)); }

  /* ── runur: margar eins færslur á sömu mínútu (t.d. átta búðarsölur í einni keyrslu) verða ein lína ───────────── */
  function hopa(rows, lagmark) {
    var n = {}, ut = [], sed = {}, i, k, r;
    var lyk = function (x) { return String(x.ts || '').slice(0, 16) + '|' + (x.notandi_nafn || '—') + '|' + x.flokkur; };
    for (i = 0; i < rows.length; i++) { k = lyk(rows[i]); n[k] = (n[k] || 0) + 1; }
    for (i = 0; i < rows.length; i++) {
      r = rows[i]; k = lyk(r);
      if (n[k] < lagmark) { ut.push({ rad: r }); continue; }
      if (!sed[k]) { sed[k] = { lykill: k, hopur: [], samtals: 0, medUpph: false }; ut.push(sed[k]); }
      sed[k].hopur.push(r);
      if (r.upphaed != null && !isNaN(Number(r.upphaed))) { sed[k].samtals += Number(r.upphaed); sed[k].medUpph = true; }
    }
    return ut;
  }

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
      // Leitað bæði í hráa textanum og þeim sem línan sýnir („móttekið" finnst þótt grunnurinn segi „received").
      var h = ((r.lysing || '') + ' ' + textiR(r) + ' ' + (r.felag_nafn || '') + ' ' + (r.notandi_nafn || '') + ' ' + nafnSyna(r.notandi_nafn) + ' ' + (r.rod_id || '')).toLowerCase();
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
  function meiraFjoldi(sia) {
    return sia.tafla.length + ((String(sia.upphFra) !== '' || String(sia.upphTil) !== '') ? 1 : 0) + (sia.villa ? 1 : 0) + (sia.felaLotu ? 1 : 0) + (sia.felaKerfi ? 1 : 0);
  }
  function virkarSiur(sia) {
    return sia.flokkur.length + sia.notandi.length + sia.oklarad.length + (String(sia.q || '').trim() ? 1 : 0) + meiraFjoldi(sia);
  }

  /* ── síur í slóðinni: #dagbok/flokkur:krafa,greidsla/hver:Nafn/dagar:30/villur ──────────────────────────────────
   * Undirslóð ÁN „=": 218 les „=" sem tækja-/gáttartengil og 154 dregur þá notandann á síðustu síðu við endurhleðslu.
   * Undirslóð með „/" lætur 218 í friði og 235 þekkir ekki „dagbok", svo þessi skrá á hana ein. */
  var SLOD_RE = new RegExp('^#' + NAV_KEY + '(?:/(.*))?$');
  function slod(sia) {
    var p = [], d = sjalfgefid();
    var listi = function (k, heiti) { if (sia[k] && sia[k].length) p.push(heiti + ':' + sia[k].map(encodeURIComponent).join(',')); };
    listi('flokkur', 'flokkur'); listi('notandi', 'hver'); listi('tafla', 'hvadan'); listi('oklarad', 'oklarad');
    if (sia.dagar === 'sia') { if (sia.fra) p.push('fra:' + sia.fra); if (sia.til) p.push('til:' + sia.til); }
    else if (sia.dagar !== d.dagar) p.push('dagar:' + sia.dagar);
    var q = String(sia.q || '').trim(); if (q) p.push('leit:' + encodeURIComponent(q));
    if (String(sia.upphFra) !== '' || String(sia.upphTil) !== '') p.push('upph:' + encodeURIComponent(sia.upphFra) + '-' + encodeURIComponent(sia.upphTil));
    if (sia.villa) p.push('villur');
    if (sia.felaLotu) p.push('an-claude');
    if (sia.felaKerfi) p.push('an-sjalfvirkt');
    return '#' + NAV_KEY + (p.length ? '/' + p.join('/') : '');
  }
  // Skilar síum úr slóð, eða null þegar slóðin ber engar (þá stendur vistaða valið). Óþekktur liður og gallað gildi er hunsað.
  function lesaSlod(hash) {
    var m = SLOD_RE.exec(String(hash || '')); if (!m || !m[1]) return null;
    var lidir = m[1].split('/').filter(Boolean); if (!lidir.length) return null;
    var sia = sjalfgefid(), fra = '', til = '';
    var af = function (s) { try { return decodeURIComponent(s); } catch (_) { return null; } };
    var gildi = function (s) { return s.split(',').map(af).filter(function (x) { return x != null && x !== ''; }); };
    var dags = function (s) { return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''; };
    lidir.forEach(function (l) {
      var i = l.indexOf(':'), k = i < 0 ? l : l.slice(0, i), v = i < 0 ? '' : l.slice(i + 1);
      if (k === 'flokkur') sia.flokkur = gildi(v);
      else if (k === 'hver') sia.notandi = gildi(v);
      else if (k === 'hvadan') sia.tafla = gildi(v);
      else if (k === 'oklarad') sia.oklarad = gildi(v);
      else if (k === 'dagar') { if (['idag', 'gaer', '7', '30', '90'].indexOf(v) >= 0) sia.dagar = v; }
      else if (k === 'fra') fra = dags(v);
      else if (k === 'til') til = dags(v);
      else if (k === 'leit') { var q = af(v); if (q != null) sia.q = q; }
      else if (k === 'upph') { var j = v.indexOf('-'), a = af(j < 0 ? v : v.slice(0, j)), b = af(j < 0 ? '' : v.slice(j + 1)); if (a != null && b != null) { sia.upphFra = a; sia.upphTil = b; } }
      else if (k === 'villur') sia.villa = true;
      else if (k === 'an-claude') sia.felaLotu = true;
      else if (k === 'an-sjalfvirkt') sia.felaKerfi = true;
    });
    if (fra && til) { sia.dagar = 'sia'; sia.fra = fra; sia.til = til; }
    return sia;
  }
  function erVirk() { try { var v = document.getElementById(VIEW_ID); return !!(v && v.classList.contains('active')); } catch (_) { return false; } }
  function skrifaSlod() {
    try { if (!erVirk()) return; var s = slod(S.sia); if ((location.hash || '') !== s) history.replaceState(null, '', s); } catch (_) {}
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
    var ekkiTilbuinn = function () { S.saekir = false; S.villa = 'Gagnagrunnur ekki tilbúinn. Endurhlaðið síðuna.'; teikna(); };
    if (rot.DB && !rot.DB.sb && rot.DB.tilbuin) {   // kaldræsing: „Sæki" stendur þar til tengingin opnast; ein bið þótt sían breytist á meðan
      if (saekja._beid) return;
      saekja._beid = true;
      rot.DB.tilbuin().then(function (sb) { saekja._beid = false; if (sb) saekja(); else ekkiTilbuinn(); });
      return;
    }
    if (!rot.DB || !rot.DB.sb) return ekkiTilbuinn();
    rot.DB.fetchAll(function (fra, til) {
      return rot.DB.sb.from('dagbok')
        .select('id,ts,dagur,notandi_id,notandi_nafn,er_lota,flokkur,adgerd,tafla,rod_id,fyrirtaeki_id,felag_nafn,lysing,upphaed,heimild,villa')
        .gte('dagur', b[0]).lte('dagur', b[1]).order('ts', { ascending: false }).order('id', { ascending: false }).range(fra, til);
    }).then(function (rows) {
      if (nr !== _saekjaNr) return;
      S.skorid = rows.length >= HAMARK; S.rows = rows.slice(0, HAMARK); S.hladid = true; S.saekir = false; S.fleiri = SYNA; S.opnir = {}; S.sott = new Date(); teikna();
    }, function (e) {
      if (nr !== _saekjaNr) return;
      S.saekir = false; S.hladid = true; S.rows = [];
      S.villa = 'Náði ekki í dagbókina' + (e && e.message ? ' (' + e.message + ')' : '') + '. Reyndu aftur.'; teikna();
    });
  }

  /* ── Ókláruð verk: reglur í grunninum (dagbok_oklarad), þröskuldar í app_kv 'dagbok_throskuldar'. Aðeins Admin fær raðir. ── */
  function saekjaOkl() {
    if (!rot.DB || !rot.DB.sb || !rot.DB.sb.rpc) return;
    S.okl.villa = '';
    Promise.resolve(rot.DB.sb.rpc('dagbok_oklarad_virkt')).then(function (res) {
      if (res && res.error) { S.okl.villa = 'Náði ekki í ókláruð verk (' + (res.error.message || 'villa') + ').'; S.okl.rows = []; }
      else S.okl.rows = (res && res.data) || [];
      S.okl.hladid = true; teikna();
    }, function (e) { S.okl.hladid = true; S.okl.rows = []; S.okl.villa = 'Náði ekki í ókláruð verk' + (e && e.message ? ' (' + e.message + ')' : '') + '.'; teikna(); });
    Promise.resolve(rot.DB.sb.from('dagbok_oklarad_afgreitt').select('id,regla,tafla,rod_id,lysing,felag_nafn,astaeda,notandi_nafn,ts').is('afturkallad_at', null).order('ts', { ascending: false }).limit(500))
      .then(function (res) { if (res && !res.error) { S.okl.tekid = res.data || []; teikna(); } }, function () {});
    // Tímamörkin eru aðeins til skýringar: náist þau ekki stendur listinn óbreyttur án þeirra.
    Promise.resolve(rot.DB.sb.rpc('dagbok_throskuldar'))
      .then(function (res) { if (res && !res.error && res.data && typeof res.data === 'object') { S.okl.thr = res.data; teikna(); } }, function () {});
  }
  function oklLykill(r) { return r.regla + '|' + r.tafla + '|' + r.rod_id; }
  function oklFinna(k) { for (var i = 0; i < S.okl.rows.length; i++) if (oklLykill(S.okl.rows[i]) === k) return S.okl.rows[i]; return null; }
  function oklTexti(r) { return stytta({ lysing: r.lysing, felag_nafn: r.felag_nafn, upphaed: null }); }
  function oklReglur() {
    var m = {}, heiti = {};
    S.okl.rows.forEach(function (r) { m[r.regla] = (m[r.regla] || 0) + 1; heiti[r.regla] = r.heiti; });
    S.sia.oklarad.forEach(function (k) { if (!(k in m)) m[k] = 0; });
    return Object.keys(m).map(function (k) { return [k, m[k], heiti[k] || k]; }).sort(function (a, b) { return b[1] - a[1]; });
  }
  function thr(regla) { var t = S.okl.thr || {}, x = (regla in t) ? throskTexti(t[regla]) : ''; return /^eldra/.test(x) ? x : ''; }
  function villuFjoldi() { var n = 0; for (var i = 0; i < S.rows.length; i++) if (S.rows[i].villa && S.rows[i].notandi_nafn !== 'Prófun') n++; return n; }
  // Ein röð í fastri hæð: plássið er tekið frá strax svo listinn hoppi ekki þegar svarið kemur (Brunastál C, regla 4).
  function oklHtml() {
    var sia = S.sia, merki = function (n) { return '<span class="dg-merki">' + led(n ? 'gu' : '') + 'Ókláruð' + (n != null ? ' <b>' + n + '</b>' : '') + '</span>'; };
    var vn = villuFjoldi(), von = sia.villa && !sia.oklarad.length;
    var villur = '<button type="button" class="dg-chip dg-vchip' + (von ? ' on' : '') + '" data-dg="villur" aria-pressed="' + (von ? 'true' : 'false') + '" title="Villur á tímabilinu" aria-label="Villur á tímabilinu: ' + vn + '">' +
      ik(IK.hak, 12, 'dg-hak') + led(vn ? 'r' : '') + '<span class="dg-t">Villur</span><span class="dg-n' + (vn ? ' dg-nr' : '') + '">' + vn + '</span></button>';
    if (!S.okl.hladid) return '<div class="dg-plata" aria-hidden="true">' + merki(null) + '<span class="dg-bid">Sæki…</span></div>';
    if (S.okl.villa) return '<div class="dg-plata dg-plata-villa" role="alert">' + merki(null) + '<span class="dg-bid">' + esc(S.okl.villa) + '</span><button type="button" class="dg-ob dg-ob2" data-dg="aftur">Reyna aftur</button></div>';
    var rg = oklReglur();
    return '<div class="dg-plata" role="group" aria-label="Ókláruð verk og villur">' + merki(S.okl.rows.length) + '<div class="dg-renna">' +
      (rg.length ? rg.map(function (x) {
        var t = thr(x[0]);
        return chip('oklarad', x[0], OKL_STUTT[x[0]] || x[2], x[1], sia.oklarad.indexOf(x[0]) >= 0, { fullt: x[2] + (t ? ' — ' + t : ''), stutt: OKL_ORSTUTT[x[0]], thr: t });
      }).join('') : '<span class="dg-bid">Ekkert bíður — allt afgreitt innan tímamarka.</span>') +
      '</div><span class="dg-skil" aria-hidden="true"></span>' + villur + '</div>';
  }
  function felagHtml(nafn, id) {
    if (!nafn) return '';
    return id ? '<a href="#" class="dg-felag" tabindex="-1" data-dg="felag" data-id="' + esc(id) + '" title="' + esc(nafn) + '">' + esc(nafn) + '</a>' : '<span class="dg-felag" title="' + esc(nafn) + '">' + esc(nafn) + '</span>';
  }
  function dm(ts) { var d = new Date(ts); return isNaN(d) ? '' : p2(d.getUTCDate()) + '.' + p2(d.getUTCMonth() + 1) + '.'; }
  function oklRadHtml(r) {
    var k = oklLykill(r), form = S.okl.afgr === k, ot = OKL_OPNA[r.regla] || (r.fyrirtaeki_id ? 'Opna fyrirtæki' : '');
    var adgerdir = form
      ? '<span class="dg-of"><label class="dg-sr" for="dg-ast">Ástæða</label>' +
        '<input type="text" id="dg-ast" data-dg="oklAstaeda" maxlength="200" autocomplete="off" placeholder="Ástæða, t.d. sótt, greitt eða tvítekið" value="' + esc(S.okl.astaeda) + '">' +
        '<button type="button" class="dg-ob" data-dg="oklStadfesta" data-k="' + esc(k) + '"' + (S.okl.vinnur ? ' disabled' : '') + '>' + (S.okl.vinnur ? 'Tek af lista…' : 'Taka af lista') + '</button>' +
        '<button type="button" class="dg-ob dg-ob2" data-dg="oklHaetta">Hætta við</button>' +
        (S.okl.villaAf ? '<span class="dg-ofv" role="alert">' + esc(S.okl.villaAf) + '</span>' : '') + '</span>'
      : '<span class="dg-oa">' + (ot ? '<button type="button" class="dg-ob" data-dg="oklOpna" data-k="' + esc(k) + '">' + ot + '</button>' : '') +
        '<button type="button" class="dg-ob dg-ob2" data-dg="oklAf" data-k="' + esc(k) + '">Taka af lista</button></span>';
    var texti = oklTexti(r), tvitekid = r.felag_nafn && !r.fyrirtaeki_id && texti.indexOf(r.felag_nafn) >= 0;
    var fe = tvitekid ? '' : felagHtml(r.felag_nafn, r.fyrirtaeki_id).replace(' tabindex="-1"', '');   // verklisti: tengillinn er eigið Tab-stopp
    return '<li class="dg-okrad' + (form ? ' dg-okform' : '') + '"><span class="dg-od" title="Dagar síðan">' + esc(r.dagar) + ' d</span><span class="dg-ol">' + esc(texti) + '</span>' +
      '<span class="dg-ofe">' + fe + '</span>' + adgerdir + '</li>';
  }
  function oklListiHtml() {
    var sia = S.sia, q = String(sia.q || '').trim().toLowerCase(), orð = q ? q.split(/\s+/) : [];
    var rows = S.okl.rows.filter(function (r) {
      if (sia.oklarad.indexOf(r.regla) < 0) return false;
      var h = ((r.lysing || '') + ' ' + oklTexti(r) + ' ' + (r.felag_nafn || '')).toLowerCase();
      for (var i = 0; i < orð.length; i++) if (h.indexOf(orð[i]) < 0) return false;
      return true;
    });
    var haus = yfirlitHtml(sia, rows.length, S.okl.rows.length).replace(' færslum', ' ókláruðum atriðum');
    var svar = S.okl.sidast ? '<div class="dg-oklsvar" role="status"><span>Tekið af lista: ' + esc(oklTexti(S.okl.sidast)) + '</span>' +
      '<button type="button" class="dg-ob dg-ob2" data-dg="oklAftur" data-id="' + esc(S.okl.sidast.id) + '">Setja aftur</button></div>' : '';
    var tekid = S.okl.tekid.filter(function (t) { return sia.oklarad.indexOf(t.regla) >= 0; });
    var tekidHtml = tekid.length ? '<div class="dg-tekid"><button type="button" class="dg-tekb" data-dg="oklTekid" aria-expanded="' + (S.okl.synaTekid ? 'true' : 'false') + '">' +
      ik(S.okl.synaTekid ? IK.nidur : IK.haegri, 12) + 'Tekið af lista (' + tekid.length + ')</button>' + (S.okl.synaTekid ? '<ul class="dg-listi">' + tekid.map(function (t) {
        return '<li class="dg-okrad"><span class="dg-ol">' + esc(oklTexti(t)) + '</span><span class="dg-ofe">' + felagHtml(t.felag_nafn, null) + '</span>' +
          '<span class="dg-oa"><button type="button" class="dg-ob dg-ob2" data-dg="oklAftur" data-id="' + esc(t.id) + '">Setja aftur</button></span>' +
          '<span class="dg-ot">Tekið af ' + esc(dm(t.ts)) + (t.notandi_nafn ? ' · ' + esc(t.notandi_nafn) : '') + (t.astaeda ? ' · ástæða: ' + esc(t.astaeda) : '') + '</span></li>';
      }).join('') + '</ul>' : '') + '</div>' : '';
    if (!rows.length) return haus + svar + '<div class="dg-tom">Ekkert ókláruð atriði passar við valið.</div>' + tekidHtml;
    var hopar = {}, rodun = [];
    rows.forEach(function (r) { if (!hopar[r.regla]) { hopar[r.regla] = []; rodun.push(r.regla); } hopar[r.regla].push(r); });
    return haus + svar + '<div class="dg-aths" role="note">Staðan núna — óháð tímabilinu hér að ofan. Elsta efst.</div>' + rodun.map(function (k) {
      var l = hopar[k], t = thr(k);
      return '<section class="dg-dagur"><h2>' + esc(l[0].heiti) + (t ? ' <em>' + esc(t) + '</em>' : '') + ' <span>' + l.length + ' atriði</span></h2><ul class="dg-listi">' + l.map(oklRadHtml).join('') + '</ul></section>';
    }).join('') + tekidHtml;
  }
  function oklTaka(k) {
    var r = oklFinna(k); if (!r || S.okl.vinnur) return;
    var astaeda = String(S.okl.astaeda || '').trim();
    S.okl.vinnur = true; S.okl.villaAf = ''; teikna();
    var buid = function (villa, id) {
      S.okl.vinnur = false;
      if (villa) { S.okl.villaAf = 'Tókst ekki að taka af lista (' + villa + '). Atriðið stendur óbreytt.'; teikna(); fokus('#dg-ast'); return; }
      S.okl.rows = S.okl.rows.filter(function (x) { return oklLykill(x) !== k; });
      S.okl.tekid.unshift({ id: id, regla: r.regla, tafla: r.tafla, rod_id: r.rod_id, lysing: r.lysing, felag_nafn: r.felag_nafn, astaeda: astaeda || null, notandi_nafn: '', ts: new Date().toISOString() });
      S.okl.sidast = { id: id, lysing: r.lysing, felag_nafn: r.felag_nafn }; S.okl.afgr = null; S.okl.astaeda = '';
      teikna(); fokus('.dg-oklsvar [data-dg="oklAftur"]');
    };
    Promise.resolve(rot.DB.sb.rpc('dagbok_oklarad_afgreida', { p_regla: r.regla, p_tafla: r.tafla, p_rod_id: String(r.rod_id), p_astaeda: astaeda || null }))
      .then(function (res) { if (res && res.error) buid(res.error.message || 'villa'); else buid('', res && res.data); }, function (e) { buid((e && e.message) || 'netvilla'); });
  }
  function oklSetjaAftur(id) {
    if (!id || S.okl.vinnur) return;
    S.okl.vinnur = true;
    var buid = function (villa) {
      S.okl.vinnur = false;
      if (villa) { S.okl.villa = 'Tókst ekki að setja aftur á listann (' + villa + ').'; teikna(); return; }
      if (S.okl.sidast && Number(S.okl.sidast.id) === Number(id)) S.okl.sidast = null;
      S.okl.tekid = S.okl.tekid.filter(function (t) { return Number(t.id) !== Number(id); });
      saekjaOkl();
    };
    Promise.resolve(rot.DB.sb.rpc('dagbok_oklarad_setja_aftur', { p_id: id }))
      .then(function (res) { buid(res && res.error ? (res.error.message || 'villa') : ''); }, function (e) { buid((e && e.message) || 'netvilla'); });
  }
  function sv(v) { try { if (rot.App && rot.App.switchView) rot.App.switchView(v); } catch (_) {} }
  function reyna(f) { var n = 0; (function t() { var ok = false; try { ok = f(); } catch (_) {} if (!ok && ++n < 20) setTimeout(t, 150); })(); }
  function opnaFelag(id) {
    try { if (typeof rot._openCompanySafe === 'function') { rot._openCompanySafe(id); return; } } catch (_) {}
    try { rot.location.hash = '#company/' + id; } catch (_) {}
  }
  // „Opna" skrifar ekkert: salan opnast í sölu-ritlinum (371), verkbeiðnin í Afgreiðslu, málið á Þjónustuborðinu,
  // tilboðið í tilboðsglugganum (27) og dagskrárliðurinn í „Næstu heimsóknir" (gamla dagskrártaflan býr aðeins þar).
  function oklOpna(r) {
    if (!r) return;
    var id = Number(r.rod_id);
    if (r.regla === 'reikningur' && rot.OpnaSolu && rot.OpnaSolu.opna) { rot.OpnaSolu.opna(id); return; }
    if (r.regla === 'verkstaedi') { sv('counter'); reyna(function () { if (rot.Counter && rot.Counter.select && rot.DB && rot.DB.getJob && rot.DB.getJob(id)) { rot.Counter.select(id); return true; } return false; }); return; }
    if (r.regla === 'tilbod') {
      var listi = function () { sv('tilbod'); };
      if (!(rot.Tilbod && rot.Tilbod.openQuote && rot.DB && rot.DB.sb)) { listi(); return; }
      Promise.resolve(rot.DB.sb.from('tilbod').select('*').eq('id', r.rod_id).maybeSingle()).then(function (res) {
        listi();
        if (res && res.data) reyna(function () { var tv = document.getElementById('view-tilbod'); if (tv && tv.classList.contains('active')) { rot.Tilbod.openQuote(res.data); return true; } return false; });
      }, listi);
      return;
    }
    if (r.regla === 'i_vinnslu') { sv('bord'); reyna(function () { if (rot.Bord368 && rot.Bord368.opnaMal) { rot.Bord368.opnaMal(id); return true; } return false; }); return; }
    if (r.regla === 'dagskra') { sv('field'); reyna(function () { var s = document.getElementById('field-schedule'); if (s && s.offsetParent) { s.style.scrollMarginTop = '120px'; s.scrollIntoView({ block: 'start' }); return true; } return false; }); return; }
    if (r.fyrirtaeki_id) opnaFelag(Number(r.fyrirtaeki_id));
  }

  /* ── teikning ────────────────────────────────────────────────────────────────────────────────── */
  // o: { fullt (title/aria), stutt (heiti í þröngu), led ('g'|'gu'|'r'|''), thr (tímamörk, sést aðeins í breiðu) }
  function chip(lykill, gildi, texti, fjoldi, valid, o) {
    o = o || {};
    return '<button type="button" class="dg-chip' + (valid ? ' on' : '') + '" data-dg="tog" data-l="' + lykill + '" data-v="' + esc(gildi) + '" aria-pressed="' + (valid ? 'true' : 'false') + '"' +
      (o.fullt ? ' title="' + esc(o.fullt) + '" aria-label="' + esc(o.fullt) + ': ' + fjoldi + '"' : '') + '>' + ik(IK.hak, 12, 'dg-hak') + (o.led != null ? led(o.led) : '') +
      '<span class="dg-t">' + (o.stutt ? '<span class="dg-lang">' + esc(texti) + '</span><span class="dg-stutt" aria-hidden="true">' + esc(o.stutt) + '</span>' : esc(texti)) + '</span>' +
      (o.thr ? '<span class="dg-thr" aria-hidden="true">' + esc(o.thr.replace(' daga', ' d').replace(' dags', ' d')) + '</span>' : '') + '<span class="dg-n">' + fjoldi + '</span></button>';
  }
  function hopur(lykill, titill, listi, textiFall, ledFall, falinTitill) {
    if (!listi.length) return '';
    var sia = S.sia;
    return '<fieldset class="dg-hopur"><legend' + (falinTitill ? ' class="dg-sr"' : '') + '>' + esc(titill) + (sia[lykill].length ? ' <i>(' + sia[lykill].length + ' valið)</i>' : '') + '</legend><div class="dg-chips">' +
      listi.map(function (x) { return chip(lykill, x[0], textiFall(x[0]), x[1], sia[lykill].indexOf(x[0]) >= 0, ledFall ? { led: ledFall(x[0]) } : null); }).join('') + '</div></fieldset>';
  }
  function hnod(l) { return l.split('').map(function (k) { return '<i class="dg-hnod ' + k + '" aria-hidden="true"></i>'; }).join(''); }
  function sidurHaus() {
    var sia = S.sia, b = bil(sia);
    var takkar = DAGAR.map(function (d) { return '<button type="button" class="dg-sg' + (sia.dagar === d[0] ? ' on' : '') + '" data-dg="dagar" data-v="' + d[0] + '" aria-pressed="' + (sia.dagar === d[0]) + '" aria-label="' + esc(d[1]) + '"><span class="dg-lang">' + d[1] + '</span><span class="dg-stutt" aria-hidden="true">' + esc(d[1].replace(' dagar', ' d')) + '</span></button>'; }).join('');
    var fraTil = sia.dagar === 'sia'
      ? '<div class="dg-fratil"><label>Frá <input type="date" data-dg="fra" value="' + esc(b[0]) + '"></label><label>Til <input type="date" data-dg="til" value="' + esc(b[1]) + '"></label></div>' : '';
    return '<div class="dg-haus">' + hnod('abcd') + '<div class="dg-titill"><h1>Dagbók</h1><p class="dg-undirl" title="Hvað er gert í kerfinu — hver, hvenær og á hvaða félag.">Hver gerði hvað og hvenær</p></div>' +
      '<div class="dg-timabil" role="group" aria-label="Tímabil"><div class="dg-seg">' + takkar + '</div>' + fraTil + '</div></div>';
  }
  function tofluHopur() { return hopur('tafla', 'Hvaðan', teljaSkiptingu('tafla', S.sia), tofluHeiti, null, false); }
  // Eitt spjald opið í einu, beint undir hnappnum sem opnaði það.
  function siaHtml() {
    var sia = S.sia, sp = S.spjald, tomt = '<p class="dg-tomsia">Ekkert að sía á þessu tímabili.</p>';
    if (sp === 'flokkur') return hopur('flokkur', 'Hvað var gert', teljaSkiptingu('flokkur', sia), leggja, function (k) { return flokkInfo(k).l; }, true) || tomt;
    if (sp === 'notandi') return hopur('notandi', 'Hver gerði það', teljaSkiptingu('notandi', sia), nafnSyna, null, true) || tomt;
    if (sp !== 'meira') return '';
    return '<div id="dg-sur-t">' + tofluHopur() + '</div><div class="dg-aukasiur">' +
      '<div class="dg-upphr" role="group" aria-label="Upphæð"><span class="dg-ul">Upphæð</span>' +
      '<label class="dg-upph"><span class="dg-sr">Upphæð frá</span><input type="text" inputmode="decimal" data-dg="upphFra" placeholder="kr frá" value="' + esc(sia.upphFra) + '"></label><span aria-hidden="true">–</span>' +
      '<label class="dg-upph"><span class="dg-sr">Upphæð til</span><input type="text" inputmode="decimal" data-dg="upphTil" placeholder="kr til" value="' + esc(sia.upphTil) + '"></label></div>' +
      '<div class="dg-tog" role="group" aria-label="Fleiri síur">' +
      '<label class="dg-sw"><input type="checkbox" data-dg="villa"' + (sia.villa ? ' checked' : '') + '><span>Aðeins villur</span></label>' +
      '<label class="dg-sw"><input type="checkbox" data-dg="felaLotu"' + (sia.felaLotu ? ' checked' : '') + '><span>Fela Claude</span></label>' +
      '<label class="dg-sw"><input type="checkbox" data-dg="felaKerfi"' + (sia.felaKerfi ? ' checked' : '') + '><span>Fela sjálfvirkt</span></label></div></div>';
  }
  function sottKl() { var t = S.sott; return t ? p2(t.getUTCHours()) + ':' + p2(t.getUTCMinutes()) : ''; }
  function yfirlitHtml(sia, synilegt, samtalsN) {
    var n = virkarSiur(sia), kl = sottKl();
    var virkir = [];
    sia.flokkur.forEach(function (v) { virkir.push(['flokkur', v, leggja(v)]); });
    sia.notandi.forEach(function (v) { virkir.push(['notandi', v, nafnSyna(v)]); });
    sia.tafla.forEach(function (v) { virkir.push(['tafla', v, tofluHeiti(v)]); });
    if (String(sia.q || '').trim()) virkir.push(['q', '', '„' + sia.q.trim() + '“']);
    if (String(sia.upphFra) !== '' || String(sia.upphTil) !== '') virkir.push(['upph', '', 'Upphæð ' + (sia.upphFra || '0') + '–' + (sia.upphTil || '∞')]);
    if (sia.villa) virkir.push(['villa', '', 'Aðeins villur']);
    if (sia.felaLotu) virkir.push(['felaLotu', '', 'Án Claude']);
    if (sia.felaKerfi) virkir.push(['felaKerfi', '', 'Án sjálfvirks']);
    return '<div class="dg-yfirlit"><span class="dg-tel" role="status"><b>' + synilegt + '</b> af ' + samtalsN + ' færslum' + (n ? ' · <span>' + n + (n === 1 ? ' sía virk' : ' síur virkar') + '</span>' : '') + (S.saekir && !sia.oklarad.length ? ' · <b>Sæki…</b>' : '') + '</span>' +
      (virkir.length ? virkir.map(function (x) { return '<button type="button" class="dg-x" data-dg="afvirkja" data-l="' + x[0] + '" data-v="' + esc(x[1]) + '" aria-label="Taka af: ' + esc(x[2]) + '">' + esc(x[2]) + ik(IK.x, 11) + '</button>'; }).join('') +
        '<button type="button" class="dg-x dg-allt" data-dg="hreinsa">Hreinsa allt</button>' : '') +
      '<button type="button" class="dg-sott" data-dg="endur" aria-busy="' + (S.saekir ? 'true' : 'false') + '" aria-label="Sækja aftur' + (kl ? '. Síðast sótt klukkan ' + kl : '') + '">' + (S.saekir ? 'Sæki…' : kl ? 'Sótt ' + kl : 'Sækja') + ik(IK.hring, 13) + '</button></div>';
  }
  function dagFyrirsogn(dagur) {
    var p = dagur.split('-'), d = new Date(Date.UTC(Number(p[0]), Number(p[1]) - 1, Number(p[2])));
    var i = dagStr(idag()), g = dagStr(plus(idag(), -1));
    var nafn = dagur === i ? 'Í dag' : dagur === g ? 'Í gær' : VIKUDAGAR[d.getUTCDay()];
    return nafn + ' · ' + Number(p[2]) + '. ' + MANUDIR[Number(p[1]) - 1] + (p[0] !== String(idag().getUTCFullYear()) ? ' ' + p[0] : '');
  }
  function klukka(r) { var t = new Date(r.ts); return isNaN(t) ? '--:--' : p2(t.getUTCHours()) + ':' + p2(t.getUTCMinutes()); }
  function hverHtml(r) {
    var nafn = nafnSyna(r.notandi_nafn), sjalf = r.notandi_nafn === 'Kerfi' || r.notandi_nafn === 'Óauðkennt';
    return '<span class="dg-hver' + (r.er_lota ? ' lota' : sjalf ? ' sjalf' : '') + '" title="' + esc(nafn) + '">' + esc(nafn) + '</span>';
  }
  function flHtml(r) { var f = flokkInfo(r.flokkur); return '<span class="dg-fl" title="' + esc(f.t) + '">' + led(f.l) + esc(f.t) + '</span>'; }
  // Þröngt: L1 = kl · hver · félag · upphæð; L2 = flokkur · lýsing (mest tvær línur). Breitt: sex dálkar í einni línu
  // (wrapperarnir verða display:contents). Röð í fókus sýnir allan textann (CSS :focus-within); klippt röð fær ör.
  function radHtml(r, aukaKlasi) {
    var texti = textiR(r);
    var upph = r.upphaed != null ? '<b class="dg-kr' + (Number(r.upphaed) < 0 ? ' neg' : '') + '">' + kr(r.upphaed) + '</b>' : '';
    return '<li class="dg-rad' + (r.villa ? ' villa' : '') + (aukaKlasi || '') + '" tabindex="-1">' +
      '<span class="dg-l1"><span class="dg-kl">' + klukka(r) + '</span>' + hverHtml(r) +
      '<span class="dg-fe">' + felagHtml(r.felag_nafn, r.fyrirtaeki_id) + '</span><span class="dg-up">' + upph + '</span></span>' +
      '<span class="dg-l2">' + flHtml(r) + '<span class="dg-ly" title="' + esc(texti) + '">' + (r.heimild === 'bakfyllt' ? '<i class="dg-bak">bakfyllt</i> ' : '') + esc(texti) + '</span></span></li>';
  }
  function hopHtml(x) {
    var r = x.hopur[0], opid = !!S.opnir[x.lykill], n = x.hopur.length, felog = {};
    x.hopur.forEach(function (y) { if (y.felag_nafn) felog[y.felag_nafn] = 1; });
    var fk = Object.keys(felog), felag = fk.length === 1 ? '<span class="dg-felag" title="' + esc(fk[0]) + '">' + esc(fk[0]) + '</span>' : fk.length ? '<span class="dg-felag">' + fk.length + ' félög</span>' : '';
    var upph = x.medUpph ? '<b class="dg-kr' + (x.samtals < 0 ? ' neg' : '') + '" title="Samtals">' + kr(x.samtals) + '</b>' : '';
    return '<li class="dg-rad dg-hop' + (opid ? ' opid' : '') + '" tabindex="-1">' +
      '<span class="dg-l1"><span class="dg-kl">' + klukka(r) + '</span>' + hverHtml(r) + '<span class="dg-fe">' + felag + '</span><span class="dg-up">' + upph + '</span></span>' +
      '<span class="dg-l2">' + flHtml(r) + '<span class="dg-ly dg-lyh"><button type="button" class="dg-hopb" tabindex="-1" data-dg="hop" data-k="' + esc(x.lykill) + '" aria-expanded="' + (opid ? 'true' : 'false') + '">' +
      ik(opid ? IK.nidur : IK.haegri, 11) + n + ' færslur</button><span class="dg-lyt">' + esc(textiR(r)) + ' o.fl.</span></span></span></li>';
  }
  function listiHtml() {
    var sia = S.sia;
    if (sia.oklarad.length) return oklListiHtml();   // „Ókláruð" kveikt: staða núna í stað færslna tímabilsins
    if (S.saekir && !S.hladid) return '<div class="dg-tom" role="status">Sæki dagbókina…</div>';
    if (S.villa) return '<div class="dg-villa" role="alert">' + esc(S.villa) + ' <button type="button" class="dg-ob" data-dg="aftur">Reyna aftur</button></div>';
    var rows = S.rows.filter(function (r) { return passar(r, sia, ''); });
    var haus = yfirlitHtml(sia, rows.length, samtals(S.rows, sia)) + (S.skorid ? '<div class="dg-aths" role="note">Aðeins nýjustu ' + HAMARK + ' færslur tímabilsins eru sóttar. Styttu tímabilið til að sjá allt.</div>' : '');
    if (!S.rows.length) return haus + '<div class="dg-tom">Engar færslur ' + (S.fra === S.til ? 'þennan dag' : 'á tímabilinu ' + esc(S.fra) + ' – ' + esc(S.til)) + '. Dagbókin byrjaði 18.12.2026 — eldri saga er bakfyllt úr eldri gögnum.</div>';
    if (!rows.length) return haus + '<div class="dg-tom">Engin færsla passar við valdar síur. <button type="button" class="dg-ob dg-ob2" data-dg="hreinsa">Hreinsa síur</button></div>';
    var einingar = hopa(rows, HOPLAGMARK), skref = einingar.slice(0, S.fleiri), nuna = null, opid = false;
    var out = ['<div class="dg-dalkar" aria-hidden="true"><span>Kl.</span><span>Hver</span><span>Hvað</span><span>Lýsing</span><span>Upphæð</span><span>Félag</span></div>'];
    var perDag = {}; rows.forEach(function (r) { perDag[r.dagur] = (perDag[r.dagur] || 0) + 1; });
    skref.forEach(function (x) {
      var r = x.rad || x.hopur[0];
      if (r.dagur !== nuna) { if (opid) out.push('</ul></section>'); nuna = r.dagur; opid = true; out.push('<section class="dg-dagur"><h2>' + esc(dagFyrirsogn(r.dagur)) + ' <span>' + perDag[r.dagur] + (perDag[r.dagur] === 1 ? ' færsla' : ' færslur') + '</span></h2><ul class="dg-listi">'); }
      if (x.rad) { out.push(radHtml(x.rad, '')); return; }
      out.push(hopHtml(x));
      if (S.opnir[x.lykill]) x.hopur.forEach(function (y) { out.push(radHtml(y, ' dg-undir')); });
    });
    if (opid) out.push('</ul></section>');
    if (einingar.length > skref.length) out.push('<button type="button" class="dg-meira" data-dg="meira">Sýna fleiri (' + (einingar.length - skref.length) + ' eftir)</button>');
    return haus + out.join('');
  }
  function stodugt(el, f) {
    var aftur = (rot.Stodugt && rot.Stodugt.vernda) ? rot.Stodugt.vernda(el) : null;
    f(); if (aftur) aftur();
  }
  // Leitarreiturinn og síuhnapparnir eru teiknaðir EINU sinni (reitur sem skrifað er í er aldrei endurteiknaður).
  function ramminn() {
    return '<div class="dg-rammi"><div id="dg-haus"></div><div id="dg-okl"></div>' +
      '<div class="dg-skel"><div class="dg-skelhaus">' + hnod('vh') +
      '<label class="dg-reitur"><span class="dg-sr">Leita</span>' + ik(IK.leit, 15) + '<input type="search" data-dg="q" placeholder="Leita…" value="' + esc(S.sia.q) + '" autocomplete="off"></label>' +
      '<div class="dg-sib" role="group" aria-label="Síur">' +
      '<button type="button" class="dg-sb" data-dg="spjald" data-v="flokkur" aria-controls="dg-sur"></button>' +
      '<button type="button" class="dg-sb" data-dg="spjald" data-v="notandi" aria-controls="dg-sur"></button>' +
      '<button type="button" class="dg-sb" data-dg="spjald" data-v="meira" aria-controls="dg-sur"></button></div></div>' +
      '<div id="dg-sur"></div><div id="dg-listi-rot"></div></div></div>';
  }
  // Ör á röð sem sýnir ekki allan textann. Lesið fyrst, skrifað svo (ein útlitsmæling), í sama tifi og teikningin.
  function merkjaKlippt() {
    try {
      var c = document.querySelector('#' + VIEW_ID + ' #dg-listi-rot'); if (!c) return;
      var l = c.querySelectorAll('.dg-rad'), kl = [], i, el, a, b;
      for (i = 0; i < l.length; i++) {
        el = l[i]; a = el.querySelector('.dg-hop .dg-lyt') || el.querySelector('.dg-lyt') || el.querySelector('.dg-ly'); b = el.querySelector('.dg-l2');
        kl.push(el === document.activeElement || el.contains(document.activeElement) ? null
          : !!((a && a.scrollWidth > a.clientWidth + 1) || (b && !el.classList.contains('dg-hop') && b.scrollHeight > b.clientHeight + 1)));
      }
      for (i = 0; i < l.length; i++) if (kl[i] !== null && kl[i] !== l[i].classList.contains('dg-klippt')) l[i].classList.toggle('dg-klippt', kl[i]);
    } catch (_) {}
  }
  // Listinn er EITT Tab-stopp: örvalyklar færa á milli raða (roving tabindex).
  var _rov = null;
  function rov(el) { if (!el) return; if (_rov && _rov !== el && _rov.isConnected) _rov.tabIndex = -1; el.tabIndex = 0; _rov = el; }
  function rovEftirTeikningu(c) {
    var a = document.activeElement;
    rov(a && a.classList && a.classList.contains('dg-rad') && c.contains(a) ? a : c.querySelector('.dg-rad'));
  }
  function teikna() {
    var v = document.getElementById(VIEW_ID); if (!v || !v.classList.contains('active')) return;
    var rotEl = v.querySelector('#' + ROOT); if (!rotEl) return;
    if (S.leyfi === false) { rotEl.innerHTML = '<div class="dg-rammi"><div class="dg-tom dg-einn"><b>Dagbókin er aðeins fyrir stjórnendur.</b><br>Skráðu þig inn sem stjórnandi til að sjá hana.</div></div>'; return; }
    if (S.leyfi === null) { rotEl.innerHTML = '<div class="dg-rammi"><div class="dg-tom dg-einn">Athuga aðgang…</div></div>'; return; }
    if (!rotEl.querySelector('#dg-haus')) rotEl.innerHTML = ramminn();
    var a = rotEl.querySelector('#dg-haus'), b = rotEl.querySelector('#dg-sur'), c = rotEl.querySelector('#dg-listi-rot');
    var o = rotEl.querySelector('#dg-okl');
    stodugt(rotEl, function () { a.innerHTML = sidurHaus(); if (o) o.innerHTML = oklHtml(); b.innerHTML = (S.hladid && S.spjald) ? siaHtml() : ''; c.innerHTML = listiHtml(); uppfaeraHnappa(rotEl); });
    // Nýtt tímabil í sókn: gömlu raðirnar standa (ekkert hopp) en daufar, svo þær lesist ekki sem svarið.
    var bidur = S.saekir && S.hladid && !S.sia.oklarad.length;
    c.classList.toggle('dg-saekir', bidur); c.setAttribute('aria-busy', bidur ? 'true' : 'false');
    merkjaKlippt(); rovEftirTeikningu(c); stillaLeit();
  }
  function uppfaeraHnappa(rotEl) {
    var sia = S.sia, tel = { flokkur: sia.flokkur.length, notandi: sia.notandi.length, meira: meiraFjoldi(sia) };
    var stutt = { flokkur: 'Hvað', notandi: 'Hver', meira: 'Meira' }, langt = { flokkur: 'Hvað var gert', notandi: 'Hver gerði það', meira: 'Fleiri síur' };
    rotEl.querySelectorAll('.dg-sb').forEach(function (t) {
      var v = t.getAttribute('data-v'), n = tel[v], opin = S.spjald === v, lykill = n + '|' + opin;
      if (t.getAttribute('data-st') !== lykill) {   // aðeins skrifað þegar eitthvað breyttist (hnappurinn hoppar ekki í innslætti)
        t.innerHTML = stutt[v] + (n ? '<span class="dg-n">' + n + '</span>' : '') + ik(opin ? IK.upp : IK.nidur, 12);
        t.setAttribute('data-st', lykill);
      }
      t.setAttribute('aria-label', langt[v] + (n ? ', ' + n + ' valið' : ''));
      t.classList.toggle('on', n > 0); t.classList.toggle('opin', opin); t.setAttribute('aria-expanded', opin ? 'true' : 'false');
    });
    var s = rotEl.querySelector('#dg-sur'); if (s) s.hidden = !(S.spjald && S.hladid);
  }
  function fokus(sel) { try { var x = document.querySelector('#' + VIEW_ID + ' ' + sel); if (x) x.focus(); } catch (_) {} }
  function fokusLykill(dg, k, rad) {
    try {
      var l = document.querySelectorAll('#' + VIEW_ID + ' [data-dg="' + dg + '"]');
      for (var i = 0; i < l.length; i++) if (l[i].getAttribute('data-k') === k) { var m = rad ? l[i].closest('.dg-rad') : l[i]; if (m) { if (rad) rov(m); m.focus(); } return; }
    } catch (_) {}
  }
  function stillaLeit() {
    try {
      var r = document.querySelector('#' + VIEW_ID + ' #' + ROOT), q = r && r.querySelector('input[data-dg="q"]'); if (!q) return;
      var t = r.clientWidth >= 860 ? 'Leita: félag, númer, lýsing…' : 'Leita…'; if (q.placeholder !== t) q.placeholder = t;
    } catch (_) {}
  }
  function setjaLeit() { try { var q = document.querySelector('#' + VIEW_ID + ' input[data-dg="q"]'); if (q && q.value !== S.sia.q) q.value = S.sia.q; } catch (_) {} }

  /* ── atburðir ────────────────────────────────────────────────────────────────────────────────── */
  function togga(arr, v) { var i = arr.indexOf(v); if (i >= 0) arr.splice(i, 1); else arr.push(v); }
  function breytt(saekjaAftur) { vistaSiu(); skrifaSlod(); S.fleiri = SYNA; if (saekjaAftur) saekja(); else teikna(); }
  function haettaVidAf() { var k0 = S.okl.afgr; S.okl.afgr = null; S.okl.villaAf = ''; S.okl.astaeda = ''; teikna(); fokusLykill('oklAf', k0); }
  var _qT = 0;
  function smellur(e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-dg]') : null; if (!el) return;
    var a = el.getAttribute('data-dg'), sia = S.sia;
    if (el.tagName === 'INPUT') return;           // innsláttur fer um 'input'/'change'
    if (a === 'tog') {
      var tl = el.getAttribute('data-l'); togga(sia[tl], el.getAttribute('data-v'));
      if (tl === 'oklarad') { S.okl.afgr = null; S.okl.sidast = null; if (sia.oklarad.length) sia.villa = false; }
      breytt(false); return;
    }
    // „Villur": færslur tímabilsins sem enduðu í villu. Ókláruð-listinn víkur, annars sæist ekkert breytast.
    if (a === 'villur') { var von = sia.villa && !sia.oklarad.length; sia.oklarad = []; sia.villa = !von; S.okl.afgr = null; S.okl.sidast = null; breytt(false); return; }
    if (a === 'dagar') { sia.dagar = el.getAttribute('data-v'); if (sia.dagar === 'sia') { var b = bil(sia); sia.fra = b[0]; sia.til = b[1]; } breytt(true); return; }
    if (a === 'afvirkja') {
      var l = el.getAttribute('data-l'), v = el.getAttribute('data-v');
      if (l === 'flokkur' || l === 'notandi' || l === 'tafla' || l === 'oklarad') { var i = sia[l].indexOf(v); if (i >= 0) sia[l].splice(i, 1); }
      else if (l === 'q') { sia.q = ''; setjaLeit(); }
      else if (l === 'upph') { sia.upphFra = ''; sia.upphTil = ''; }
      else if (l in sia) sia[l] = false;
      breytt(false); return;
    }
    if (a === 'hreinsa') {
      var d = sjalfgefid(); d.dagar = sia.dagar; d.fra = sia.fra; d.til = sia.til; S.sia = d; setjaLeit();
      breytt(false); return;
    }
    if (a === 'spjald') { var sp = el.getAttribute('data-v'); S.spjald = S.spjald === sp ? '' : sp; teikna(); return; }
    if (a === 'hop') { var hk = el.getAttribute('data-k'); if (S.opnir[hk]) delete S.opnir[hk]; else S.opnir[hk] = 1; teikna(); fokusLykill('hop', hk, true); return; }
    if (a === 'meira') { S.fleiri += SYNA; teikna(); return; }
    if (a === 'aftur' || a === 'endur') { if (a === 'endur' && S.saekir) return; saekja(); saekjaOkl(); if (a === 'endur') fokus('[data-dg="endur"]'); return; }
    if (a === 'oklAf') { S.okl.afgr = el.getAttribute('data-k'); S.okl.astaeda = ''; S.okl.villaAf = ''; teikna(); fokus('#dg-ast'); return; }
    if (a === 'oklHaetta') { haettaVidAf(); return; }
    if (a === 'oklStadfesta') { oklTaka(el.getAttribute('data-k')); return; }
    if (a === 'oklAftur') { oklSetjaAftur(Number(el.getAttribute('data-id'))); return; }
    if (a === 'oklOpna') { oklOpna(oklFinna(el.getAttribute('data-k'))); return; }
    if (a === 'oklTekid') { S.okl.synaTekid = !S.okl.synaTekid; teikna(); fokus('[data-dg="oklTekid"]'); return; }
    if (a === 'felag') { e.preventDefault(); opnaFelag(Number(el.getAttribute('data-id'))); }
  }
  function inntak(e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-dg]') : null; if (!el || el.tagName !== 'INPUT') return;
    var a = el.getAttribute('data-dg'), sia = S.sia;
    if (a === 'oklAstaeda') { S.okl.astaeda = el.value; return; }
    if (a === 'q' || a === 'upphFra' || a === 'upphTil') {
      sia[a] = el.value; clearTimeout(_qT);
      // Reiturinn sem skrifað er í er aldrei endurteiknaður: listinn, teljararnir og hnapparnir uppfærast í kringum hann.
      _qT = setTimeout(function () {
        vistaSiu(); skrifaSlod(); S.fleiri = SYNA;
        var v = document.getElementById(VIEW_ID), c = v && v.querySelector('#dg-listi-rot'); if (c) { stodugt(c, function () { c.innerHTML = listiHtml(); }); merkjaKlippt(); rovEftirTeikningu(c); }
        var b = v && v.querySelector('#dg-sur'), t = v && v.querySelector('#dg-sur-t');
        if (a === 'q') { if (b && S.hladid && S.spjald) stodugt(b, function () { b.innerHTML = siaHtml(); }); }
        else if (t) t.innerHTML = tofluHopur();
        var rr = v && v.querySelector('#' + ROOT); if (rr) uppfaeraHnappa(rr);
      }, 180);
    } else if (a === 'villa' || a === 'felaLotu' || a === 'felaKerfi') { sia[a] = !!el.checked; breytt(false); }
    else if ((a === 'fra' || a === 'til') && e.type === 'change') { sia[a] = el.value; breytt(true); }
  }
  function lykill(e) {
    if (e.key === 'Escape') {
      if (S.okl.afgr) { e.preventDefault(); haettaVidAf(); return; }
      if (S.spjald) { e.preventDefault(); var v0 = S.spjald; S.spjald = ''; teikna(); fokus('.dg-sb[data-v="' + v0 + '"]'); }
      return;
    }
    var t = e.target;
    if (e.key === 'Enter' && t && t.getAttribute && t.getAttribute('data-dg') === 'oklAstaeda') { e.preventDefault(); oklTaka(S.okl.afgr); return; }
    if (!t || !t.classList || !t.classList.contains('dg-rad')) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') {
      var l = Array.prototype.slice.call(document.querySelectorAll('#' + VIEW_ID + ' #dg-listi-rot .dg-rad')), i = l.indexOf(t);
      var n = e.key === 'Home' ? 0 : e.key === 'End' ? l.length - 1 : i + (e.key === 'ArrowDown' ? 1 : -1);
      if (n < 0 || n >= l.length || n === i) return;
      e.preventDefault(); rov(l[n]); l[n].focus();
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      var hb = t.querySelector('.dg-hopb');
      if (hb) { e.preventDefault(); hb.click(); return; }
      var fe = e.key === 'Enter' ? t.querySelector('a.dg-felag') : null;
      if (fe) { e.preventDefault(); opnaFelag(Number(fe.getAttribute('data-id'))); }
    }
  }
  function ifokus(e) { var t = e.target; if (t && t.classList && t.classList.contains('dg-rad')) rov(t); }

  /* ── útlit: BRUNASTÁL C, listasíðumynstrið (167). Snertimörk ≥ 44 px á snertiskjá, kontrast ≥ 4,5:1. ─────────────
   * Þröngt/breitt ræðst af GÁMNUM (#_dagbok581-root), ekki glugganum: síminn er 980 px í skjáborðsham.
   * B = gervi-auðkenni sem hækka sérhæfnina yfir appham (sem blæs upp alla takka og reiti með !important). */
  function css() {
    var V = '#' + VIEW_ID, P = 'html body ' + V, B = ':not(#_d581a):not(#_d581b):not(#_d581c):not(#_d581d)';
    var SANS = '"IBM Plex Sans",system-ui,-apple-system,"Segoe UI",sans-serif', MONO = '"JetBrains Mono",ui-monospace,monospace', DISP = '"Playfair Display",Georgia,serif';
    var METAL = 'linear-gradient(145deg,#08080a 0%,#26262c 26%,#3a3a41 50%,#19191d 74%,#070709 100%)';
    var STAL = 'repeating-linear-gradient(108deg,rgba(255,255,255,.34) 0 1px,transparent 1px 4px),linear-gradient(180deg,#e8ebf0 0%,#dce1e8 100%)';
    var SILVER = 'linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%)', MALM = 'linear-gradient(180deg,#3d4048 0%,#1c1e23 100%)';
    var RIVET = 'radial-gradient(circle at 35% 30%,#f4f6f8 0%,#aab1bb 40%,#3b3f46 100%)';
    var REIT = 'inset 0 1px 0 rgba(255,255,255,.9),inset 0 0 0 1px rgba(20,24,34,.14),0 1px 3px rgba(10,14,22,.14)';
    var INK = '#141822', SOFT = '#3a4250', DAUFT = '#5b6472', FOKUS = '#c92a2a', LINA = '#e2e6ec';
    var TAKKI = 'margin:0!important;min-width:0!important;min-height:0!important;width:auto!important;box-sizing:border-box!important;cursor:pointer;text-transform:none!important;letter-spacing:0!important;';
    var SILFUR = 'border:1px solid rgba(20,24,34,.18)!important;background-color:#eef1f5!important;background-image:' + SILVER + '!important;color:#1f2530!important;box-shadow:inset 0 1px 0 #fff,0 1px 2px rgba(0,0,0,.14)!important;';
    var SVART = 'border:1px solid #000!important;background-color:#1c1e23!important;background-image:' + MALM + '!important;color:#eef1f4!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 2px 6px rgba(0,0,0,.45)!important;';
    var Q = '@container dg (min-width:860px)';
    return [
      P + '{display:none;min-height:100vh;padding:0 0 96px!important;max-width:none!important;background:transparent!important;background-image:none!important;color:' + INK + ';font:400 13px/1.4 ' + SANS + '}',
      P + '.active{display:block}',
      V + ' #' + ROOT + '{container-type:inline-size;container-name:dg}',
      V + ' .dg-rammi{max-width:1320px;margin:0 auto;padding:8px;display:flex;flex-direction:column;gap:8px}',
      V + ' .dg-rammi *{box-sizing:border-box}',
      V + ' svg.dg-ik{flex:none;display:block}',
      V + ' .dg-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}',
      V + ' button:focus-visible,' + V + ' a:focus-visible,' + V + ' input:focus-visible{outline:2px solid ' + FOKUS + '!important;outline-offset:2px}',
      V + ' .dg-stutt{display:inline}' + V + ' .dg-lang{display:none}',
      P + ' .dg-t,' + P + ' .dg-lang,' + P + ' .dg-stutt{color:inherit!important}',

      /* málmhausinn: titill · tímabilsrofi */
      V + ' .dg-haus{position:relative;display:flex;flex-wrap:wrap;align-items:center;gap:8px 18px;padding:10px 16px 12px 18px;border-radius:14px;border:1px solid #000;background-color:#1c1c20;background-image:' + METAL + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.1),0 14px 30px -16px rgba(0,0,0,.6);color:#f4f6f8}',
      V + ' .dg-hnod{position:absolute;width:6px;height:6px;border-radius:50%;background:' + RIVET + ';box-shadow:0 1px 1px rgba(0,0,0,.7)}',
      V + ' .dg-hnod.a{top:7px;left:7px}' + V + ' .dg-hnod.b{top:7px;right:7px}' + V + ' .dg-hnod.c{bottom:7px;left:7px}' + V + ' .dg-hnod.d{bottom:7px;right:7px}',
      V + ' .dg-hnod.v{top:50%;left:6px;margin-top:-3px}' + V + ' .dg-hnod.h{top:50%;right:6px;margin-top:-3px}',
      V + ' .dg-titill{flex:1 1 100%;min-width:0;display:flex;align-items:baseline;gap:10px}',
      P + ' .dg-titill h1' + B + '{flex:none;margin:0!important;padding:0!important;font:800 22px/1.1 ' + DISP + '!important;letter-spacing:-.01em!important;color:#f4f6f8!important;text-shadow:none!important;text-transform:none!important}',
      P + ' .dg-undirl' + B + '{flex:1 1 0;min-width:0;margin:0!important;font:700 10.5px/1.3 ' + MONO + '!important;letter-spacing:.14em!important;text-transform:uppercase!important;color:#aab1bb!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      V + ' .dg-timabil{flex:1 1 100%;min-width:0;display:flex;flex-wrap:wrap;align-items:center;gap:8px}',
      V + ' .dg-seg{flex:1 1 auto;min-width:0;display:flex;gap:2px;padding:3px;border-radius:11px;background:#0b0c0f;box-shadow:inset 0 2px 5px rgba(0,0,0,.6),0 1px 0 rgba(255,255,255,.08)}',
      P + ' .dg-sg' + B + '{' + TAKKI + 'flex:1 1 auto;height:44px!important;padding:0 4px!important;border-radius:8px!important;border:1px solid transparent!important;background:transparent!important;background-image:none!important;color:#d5dbe6!important;font:600 13px/1 ' + SANS + '!important;box-shadow:none!important;white-space:nowrap}',
      P + ' .dg-sg.on' + B + '{background-color:#eef1f5!important;background-image:' + SILVER + '!important;color:#11141c!important;border-color:rgba(20,24,34,.25)!important;box-shadow:inset 0 1px 0 #fff,0 1px 2px rgba(0,0,0,.4)!important;font-weight:700!important}',
      V + ' .dg-fratil{flex:1 1 100%;display:flex;gap:8px;min-width:0}',
      V + ' .dg-fratil label{flex:1 1 0;min-width:0;display:flex;align-items:center;gap:6px;font:700 10.5px/1.2 ' + MONO + ';letter-spacing:.14em;text-transform:uppercase;color:#aab1bb}',
      V + ' .dg-fratil input{flex:1 1 auto;width:100%}',

      /* reitir (innfelldir). Appham setur 50 px og 16–18 px letur á alla reiti; hér ráða stærðirnar. */
      P + ' input[type=date]' + B + ',' + P + ' input[type=search]' + B + ',' + P + ' input[type=text]' + B + '{height:44px!important;min-height:0!important;min-width:0!important;margin:0!important;padding:0 12px!important;border:1px solid rgba(20,24,34,.2)!important;border-radius:8px!important;background:#eef1f6!important;background-image:none!important;box-shadow:inset 0 2px 5px rgba(0,0,0,.18)!important;color:' + INK + '!important;font:400 16px/1.2 ' + SANS + '!important;box-sizing:border-box!important;color-scheme:light}',
      P + ' input::placeholder{color:' + DAUFT + '!important;opacity:1!important}',
      V + ' .dg-reitur{flex:1 1 90px;min-width:0;display:flex;align-items:center;gap:8px;height:44px;margin:0;padding:0 10px;border-radius:9px;border:1px solid #000;background:#eef1f6;box-shadow:inset 0 2px 5px rgba(0,0,0,.18);color:' + DAUFT + ';cursor:text}',
      P + ' .dg-reitur input' + B + '{flex:1 1 auto!important;width:100%!important;height:100%!important;padding:0!important;border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;outline:none!important}',
      V + ' .dg-reitur:focus-within{outline:2px solid ' + FOKUS + ';outline-offset:2px}',
      V + ' .dg-reitur .dg-ik{display:none}',

      /* stálplatan: Ókláruð og Villur í einni röð (þröngt: lárétt renna) */
      V + ' .dg-plata{display:flex;align-items:center;gap:8px;min-height:60px;padding:8px 10px;border-radius:14px;border:1px solid rgba(0,0,0,.55);background-color:#e2e6ec;background-image:' + STAL + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.7),0 14px 30px -18px rgba(0,0,0,.6)}',
      V + ' .dg-merki{flex:none;display:inline-flex;align-items:center;gap:7px;font:700 10.5px/1.2 ' + MONO + ';letter-spacing:.14em;text-transform:uppercase;color:' + SOFT + ';white-space:nowrap}',
      P + ' .dg-merki b{font:700 13px/1 ' + MONO + ';letter-spacing:0;color:#11141c!important}',
      V + ' .dg-renna{flex:1 1 0;min-width:0;display:flex;align-items:center;gap:6px;padding:2px 26px 2px 2px;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none;-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 26px),transparent);mask-image:linear-gradient(90deg,#000 calc(100% - 26px),transparent)}',
      V + ' .dg-renna::-webkit-scrollbar{display:none}',
      V + ' .dg-skil{flex:none;width:1px;align-self:stretch;margin:6px 0;background:rgba(20,24,34,.25)}',
      V + ' .dg-vchip .dg-led{display:none}',
      P + ' .dg-chip .dg-n.dg-nr{background:#fde9e6;color:#b42318!important}' + P + ' .dg-chip.on .dg-n.dg-nr{background:#fde9e6;color:#b42318!important}',
      V + ' .dg-bid{flex:1 1 auto;min-width:0;color:' + SOFT + ';font-size:13px}',
      V + ' .dg-plata-villa{background-image:none;background-color:#fff1ef;border-color:#b42318}' + V + ' .dg-plata-villa .dg-bid{color:#7a1810;font-weight:600}',
      V + ' .dg-thr{display:none}',
      V + ' .dg-led{display:inline-block;flex:none;width:7px;height:7px;border-radius:50%;background:#8a929e;box-shadow:0 0 0 1px rgba(0,0,0,.25)}',
      V + ' .dg-led.g{background:#2fbf6b;box-shadow:0 0 5px rgba(47,191,107,.8),0 0 0 1px rgba(0,0,0,.3)}',
      V + ' .dg-led.gu{background:#d9b762;box-shadow:0 0 5px rgba(217,183,98,.85),0 0 0 1px rgba(0,0,0,.3)}',
      V + ' .dg-led.r{background:#e5484d;box-shadow:0 0 5px rgba(229,72,77,.8),0 0 0 1px rgba(0,0,0,.3)}',

      /* flísar: hvítur reitur; valið = dökk plata með haki */
      V + ' .dg-chips{display:flex;flex-wrap:wrap;gap:6px}',
      P + ' .dg-chip' + B + '{' + TAKKI + 'flex:none;display:inline-flex!important;align-items:center;justify-content:center;gap:6px;height:44px!important;min-width:44px!important;padding:0 11px!important;border:0!important;border-radius:8px!important;background:#fff!important;background-image:none!important;box-shadow:' + REIT + '!important;color:#1f2530!important;font:600 13px/1 ' + SANS + '!important;white-space:nowrap}',
      P + ' .dg-chip.on' + B + '{background-color:#1c1e23!important;background-image:' + MALM + '!important;color:#eef1f4!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 2px 6px rgba(0,0,0,.45)!important}',
      V + ' .dg-chip .dg-hak{display:none}' + V + ' .dg-chip.on .dg-hak{display:block}',
      P + ' .dg-chip .dg-n{min-width:20px;padding:2px 6px;border-radius:999px;background:#e8ebf0;color:' + SOFT + '!important;font:700 11.5px/1.2 ' + MONO + ';text-align:center}',
      P + ' .dg-chip.on .dg-n{background:#f4f6f8;color:#11141c!important}',
      P + ' .dg-chip .dg-thr{font:500 11px/1 ' + SANS + ';color:' + DAUFT + '!important}' + P + ' .dg-chip.on .dg-thr{color:#d5dbe6!important}',

      /* listaskelin: eigin málmhaus sem ber leit og síur */
      V + ' .dg-skel{min-width:0;background:#fff;border:1px solid #000;border-radius:14px;box-shadow:0 14px 30px -16px rgba(10,14,22,.5),0 2px 6px rgba(10,14,22,.12);overflow:hidden}',
      V + ' .dg-skelhaus{position:relative;display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:8px 16px;background-color:#1c1c20;background-image:' + METAL + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.1);border-bottom:1px solid #000}',
      V + ' .dg-sib{flex:0 0 auto;display:flex;gap:4px;min-width:0}',
      P + ' .dg-sb' + B + '{' + TAKKI + 'display:inline-flex!important;align-items:center;justify-content:center;gap:5px;height:44px!important;padding:0 9px!important;border-radius:9px!important;border:1px solid rgba(255,255,255,.2)!important;background:transparent!important;background-image:none!important;color:#e6eaf0!important;font:600 13px/1 ' + SANS + '!important;box-shadow:none!important;white-space:nowrap}',
      P + ' .dg-sb.on' + B + ',' + P + ' .dg-sb.opin' + B + '{background-color:#eef1f5!important;background-image:' + SILVER + '!important;color:#11141c!important;border-color:rgba(20,24,34,.25)!important;box-shadow:inset 0 1px 0 #fff,0 1px 2px rgba(0,0,0,.4)!important}',
      P + ' .dg-sb .dg-n{padding:1px 6px;border-radius:999px;background:#11141c;color:#f4f6f8!important;font:700 11px/1.3 ' + MONO + '}',

      /* síuspjald: opnast undir hausnum, innan skeljarinnar */
      V + ' #dg-sur{padding:10px 14px;background:#f1f3f6;border-bottom:1px solid ' + LINA + '}',
      V + ' #dg-sur:empty,' + V + ' #dg-sur[hidden]{display:none}',
      V + ' fieldset.dg-hopur{border:0;margin:0;padding:0;min-width:0}',
      P + ' fieldset.dg-hopur legend{padding:0 0 6px;font:700 10.5px/1.2 ' + MONO + '!important;letter-spacing:.14em!important;text-transform:uppercase!important;color:' + SOFT + '!important}',
      P + ' fieldset.dg-hopur legend i{font-style:normal;letter-spacing:0;text-transform:none;color:#11141c!important}',
      V + ' .dg-tomsia{margin:0;color:' + SOFT + '}',
      V + ' .dg-aukasiur{display:flex;flex-wrap:wrap;align-items:center;gap:6px 24px;margin-top:10px}',
      V + ' .dg-upphr{flex:1 1 240px;display:flex;align-items:center;gap:6px;min-width:0}',
      V + ' .dg-ul{flex:none;margin-right:4px;font:700 10.5px/1.2 ' + MONO + ';letter-spacing:.14em;text-transform:uppercase;color:' + SOFT + '}',
      V + ' .dg-upph{flex:0 1 130px;min-width:0;display:block}' + V + ' .dg-upph input{width:100%!important}',
      V + ' .dg-tog{flex:1 1 300px;display:flex;flex-wrap:wrap;gap:0 18px}',
      V + ' .dg-sw{display:inline-flex;align-items:center;gap:7px;min-height:44px;cursor:pointer;font:500 13px ' + SANS + ';color:' + INK + '}',
      V + ' .dg-sw input{width:18px;height:18px;margin:0;accent-color:#11141c}',

      /* yfirlitslína: teljari · virkar síur · sótt kl. */
      V + ' .dg-yfirlit{display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px;min-height:36px;padding:4px 14px;border-bottom:1px solid ' + LINA + ';font-size:12px;color:' + SOFT + '}',
      P + ' .dg-yfirlit b{color:#11141c!important;font-size:13px}',
      V + ' .dg-tel{margin-right:4px}',
      P + ' .dg-x' + B + '{' + TAKKI + 'display:inline-flex!important;align-items:center;gap:6px;height:44px!important;padding:0 10px!important;border-radius:8px!important;' + SILFUR + 'font:600 12px/1 ' + SANS + '!important;white-space:nowrap}',
      P + ' .dg-x.dg-allt' + B + '{' + SVART + '}',
      P + ' .dg-sott' + B + '{' + TAKKI + 'display:inline-flex!important;align-items:center;justify-content:flex-end;gap:6px;height:44px!important;min-width:96px!important;margin:-4px 0 -4px auto!important;padding:0 2px 0 10px!important;border:0!important;background:transparent!important;background-image:none!important;box-shadow:none!important;color:' + SOFT + '!important;font:600 11.5px/1 ' + MONO + '!important;white-space:nowrap}',
      P + ' .dg-sott[aria-busy=true]' + B + '{opacity:.55}',
      V + ' .dg-aths{padding:7px 14px;background:#fbf6e9;border-bottom:1px solid #ead9a8;color:#5c4a12;font-size:12px}',
      V + ' .dg-villa{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:12px 14px;background:#fff1ef;border-bottom:1px solid #f0c4be;color:#7a1810;font-weight:600}',
      V + ' .dg-tom{padding:26px 14px;text-align:center;color:' + SOFT + '}',
      V + ' .dg-tom.dg-einn{background:#fff;border:1px solid #000;border-radius:14px}',
      V + ' .dg-tom .dg-ob{margin-left:8px!important}',

      /* dálkahaus (aðeins breitt) og dagakaflar */
      V + ' .dg-dalkar{display:none}',
      V + ' #dg-listi-rot.dg-saekir .dg-dagur{opacity:.45}',
      P + ' .dg-dagur h2' + B + '{display:flex;align-items:baseline;gap:8px;margin:0!important;padding:7px 14px 6px!important;background:#f1f3f6!important;border:0!important;border-bottom:1px solid ' + LINA + '!important;font:700 11px/1.3 ' + MONO + '!important;letter-spacing:.12em!important;text-transform:uppercase!important;color:#11141c!important;text-shadow:none!important}',
      P + ' .dg-dagur h2 span{margin-left:auto;font-weight:600;letter-spacing:.04em;color:' + DAUFT + '!important;white-space:nowrap}',
      P + ' .dg-dagur h2 em{font:500 12px/1.3 ' + SANS + ';font-style:normal;letter-spacing:0;text-transform:none;color:' + DAUFT + '!important}',
      V + ' .dg-dagur + .dg-dagur{border-top:1px solid ' + LINA + '}',
      V + ' .dg-listi{list-style:none;margin:0;padding:0}',

      /* röð, þröngt: L1 = kl · hver · félag · upphæð; L2 = flokkur · lýsing (mest tvær línur) */
      V + ' .dg-rad{position:relative;display:block;padding:6px 14px;border-bottom:1px solid #edf0f4;outline:0;-webkit-tap-highlight-color:transparent}',
      V + ' .dg-rad:last-child{border-bottom:0}',
      V + ' .dg-l1{display:flex;align-items:center;gap:8px;min-width:0}',
      V + ' .dg-kl{flex:none;font:600 12px/1.5 ' + MONO + ';color:' + DAUFT + ';font-variant-numeric:tabular-nums}',
      V + ' .dg-hver{flex:0 1 auto;min-width:0;font:700 13px/1.5 ' + SANS + ';color:#11141c;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      V + ' .dg-hver.lota{flex:none;height:18px;padding:0 6px;border-radius:3px;border:1px solid rgba(20,24,34,.16);background-color:#eef1f5;background-image:' + SILVER + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.12);font:700 10.5px/16px ' + MONO + ';letter-spacing:.06em;text-transform:uppercase;color:#1f2530}',
      V + ' .dg-hver.sjalf{font-weight:500;color:' + DAUFT + '}',
      V + ' .dg-fe{flex:1 1 0;min-width:0;line-height:1.5}',
      V + ' .dg-up{flex:none;margin-left:auto;font:700 12px/1.5 ' + MONO + ';font-variant-numeric:tabular-nums}',
      V + ' .dg-up:empty,' + V + ' .dg-fe:empty{display:none}',
      P + ' .dg-kr{color:#14532d!important;white-space:nowrap}' + P + ' .dg-kr.neg{color:#b42318!important}',
      V + ' .dg-felag{display:inline-block;max-width:100%;vertical-align:top;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      P + ' .dg-felag{font:600 13px/1.5 ' + SANS + '!important}',
      P + ' a.dg-felag{color:#11141c!important;text-decoration:underline!important;text-decoration-color:#8a929e!important;text-decoration-thickness:1px;text-underline-offset:2px}',
      P + ' span.dg-felag{color:' + SOFT + '!important}',
      V + ' .dg-l2{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;margin-top:1px;color:' + INK + ';line-height:1.4;overflow-wrap:anywhere}',
      V + ' .dg-fl{font-weight:600;color:' + SOFT + '}',
      V + ' .dg-fl .dg-led{margin-right:6px;vertical-align:1px}',
      V + ' .dg-fl::after{content:" · ";font-weight:400;color:#8a929e}',
      V + ' .dg-ly{color:' + INK + '}',
      V + ' .dg-bak{font:500 11px/1 ' + SANS + ';font-style:normal;color:' + DAUFT + ';border:1px solid #aab1bb;border-radius:3px;padding:0 5px}',
      /* aðeins villur fá lit á heila röð; Claude þekkist á plötunni */
      V + ' .dg-rad.villa{background:#fff5f4;box-shadow:inset 3px 0 0 #b42318}',
      V + ' .dg-rad.villa .dg-ly{color:#7a1810;font-weight:600}' + V + ' .dg-rad.villa .dg-fl{color:#b42318}',
      /* runa: ein lína; snertiflötur hnappsins er öll röðin */
      V + ' .dg-hop .dg-l2{display:flex;align-items:center;gap:8px;-webkit-line-clamp:unset}',
      V + ' .dg-hop .dg-fl{flex:0 1 auto;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' + V + ' .dg-hop .dg-fl::after{content:none}',
      V + ' .dg-lyh{flex:1 1 0;min-width:0;display:flex;align-items:center;gap:8px}',
      V + ' .dg-lyt{flex:1 1 0;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      P + ' .dg-hopb' + B + '{' + TAKKI + 'flex:none;display:inline-flex!important;align-items:center;gap:4px;height:22px!important;padding:0 8px 0 5px!important;border-radius:3px!important;' + SILFUR + 'font:700 10.5px/1 ' + MONO + '!important;letter-spacing:.06em!important;text-transform:uppercase!important;white-space:nowrap}',
      V + ' .dg-hopb::after{content:"";position:absolute;inset:0}',
      V + ' .dg-rad.dg-hop.opid{background:#f1f3f6}',
      V + ' .dg-rad.dg-undir{background:#f8f9fb;box-shadow:inset 3px 0 0 #c5cbd5}',
      /* fókus/snerting á röð = fullur texti; klippt röð ber litla ör */
      V + ' .dg-rad:focus-within{background:#f1f3f6}' + V + ' .dg-rad.villa:focus-within{background:#fde9e6}',
      V + ' .dg-rad:not(.dg-hop):focus-within .dg-l2{display:block;-webkit-line-clamp:unset}',
      V + ' .dg-rad:focus-within .dg-hver,' + V + ' .dg-rad:focus-within .dg-felag,' + V + ' .dg-rad:focus-within .dg-lyt{white-space:normal;overflow:visible;text-overflow:clip;overflow-wrap:anywhere}',
      V + ' .dg-rad:focus-visible{outline:2px solid ' + FOKUS + '!important;outline-offset:-2px}',
      V + ' .dg-rad.dg-klippt:not(:focus-within)::after{content:"";position:absolute;right:5px;bottom:10px;width:6px;height:6px;border-right:2px solid #8a929e;border-bottom:2px solid #8a929e;transform:rotate(45deg);pointer-events:none}',
      P + ' .dg-meira' + B + '{' + TAKKI + 'display:block!important;margin:10px auto!important;height:44px!important;padding:0 22px!important;border-radius:9px!important;' + SILFUR + 'font:600 13px/1 ' + SANS + '!important}',

      /* ókláruð röð: dagar · lýsing (í fullri lengd, þetta er verklisti) · félag · aðgerðir */
      V + ' .dg-okrad{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;min-width:0;padding:6px 14px;border-bottom:1px solid #edf0f4}',
      V + ' .dg-okrad:last-child{border-bottom:0}',
      V + ' .dg-od{flex:0 0 46px;text-align:right;font:700 12px/1.4 ' + MONO + ';color:#8a5a00;font-variant-numeric:tabular-nums}',
      V + ' .dg-ol{flex:1 1 60%;min-width:0;color:' + INK + ';overflow-wrap:anywhere}',
      V + ' .dg-ofe{flex:1 1 auto;max-width:100%;min-width:0}' + V + ' .dg-ofe:empty{display:none}',
      V + ' .dg-oa{flex:0 0 auto;display:flex;gap:6px;margin-left:auto}',
      P + ' .dg-ob' + B + '{' + TAKKI + 'display:inline-flex!important;align-items:center;justify-content:center;height:44px!important;padding:0 12px!important;border-radius:9px!important;' + SVART + 'font:600 13px/1 ' + SANS + '!important;white-space:nowrap}',
      P + ' .dg-ob.dg-ob2' + B + '{' + SILFUR + '}',
      P + ' .dg-ob[disabled]' + B + '{opacity:.38;pointer-events:none}',
      V + ' .dg-okform{background:#f1f3f6}',
      V + ' .dg-of{flex:1 1 100%;display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:2px 0}',
      V + ' .dg-of input{flex:1 1 180px}',
      V + ' .dg-ofv{flex:1 1 100%;color:#7a1810;font-weight:600;font-size:12px}',
      V + ' .dg-oklsvar{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;padding:8px 14px;background:#eef8f1;border-bottom:1px solid #b7e0c4;color:#11472a;font-size:13px}',
      V + ' .dg-oklsvar span{flex:1 1 200px;min-width:0;overflow-wrap:anywhere}',
      V + ' .dg-tekid{border-top:1px solid ' + LINA + '}',
      P + ' .dg-tekb' + B + '{' + TAKKI + 'display:flex!important;align-items:center;gap:6px;width:100%!important;height:44px!important;padding:0 14px!important;border:0!important;border-radius:0!important;background:#f1f3f6!important;background-image:none!important;box-shadow:none!important;color:#11141c!important;font:700 11px/1 ' + MONO + '!important;letter-spacing:.12em!important;text-transform:uppercase!important}',
      V + ' .dg-tekid .dg-okrad{background:#f8f9fb}',
      V + ' .dg-ot{flex:1 1 100%;font-size:12px;color:' + SOFT + ';overflow-wrap:anywhere}',

      /* snertimörk: félagstengill í röð fær 44 px snertiflöt án þess að röðin hækki (padding út, neikvæð spássía inn) */
      '@media(pointer:coarse){' + V + ' a.dg-felag{padding:13px 0;margin:-13px 0;min-width:44px}' + V + ' .dg-rad.dg-hop{min-height:44px}' + P + ' .dg-sg' + B + '{min-width:44px!important}}',

      /* mús: þétt */
      '@media(pointer:fine){' +
        P + ' .dg-sg' + B + '{height:34px!important}' +
        P + ' .dg-chip' + B + '{height:28px!important;min-width:0!important;padding:0 9px!important;font-size:12px!important}' +
        P + ' .dg-sb' + B + '{height:36px!important;padding:0 12px!important}' +
        P + ' .dg-ob' + B + '{height:30px!important;padding:0 10px!important;font-size:12px!important}' +
        P + ' .dg-x' + B + '{height:26px!important;padding:0 8px!important}' +
        P + ' .dg-sott' + B + '{height:28px!important;margin:0 0 0 auto!important}' +
        P + ' .dg-tekb' + B + '{height:34px!important}' +
        P + ' .dg-meira' + B + '{height:34px!important}' +
        P + ' input[type=date]' + B + ',' + P + ' input[type=search]' + B + ',' + P + ' input[type=text]' + B + '{height:34px!important;font-size:13px!important}' +
        P + ' .dg-reitur input' + B + '{height:100%!important}' +
        V + ' .dg-reitur{height:36px}' +
        V + ' .dg-sw{min-height:28px}' +
        V + ' .dg-plata{min-height:46px}' +
        V + ' .dg-chips{gap:5px}' +
      '}',

      /* breiður gámur (≥ 860): haus í einni línu, flísar í fullri lengd, raðir í sex dálkum */
      Q + '{' +
        V + ' .dg-rammi{padding:12px 16px;gap:12px}' +
        V + ' .dg-lang{display:inline}' + V + ' .dg-stutt{display:none}' +
        V + ' .dg-haus{gap:12px 22px;padding:14px 24px 14px 30px}' +
        V + ' .dg-hnod.a{top:9px;left:9px}' + V + ' .dg-hnod.b{top:9px;right:9px}' + V + ' .dg-hnod.c{bottom:9px;left:9px}' + V + ' .dg-hnod.d{bottom:9px;right:9px}' +
        V + ' .dg-titill{flex:1 1 300px;flex-direction:column;align-items:flex-start;gap:5px}' +
        P + ' .dg-titill h1' + B + '{font-size:30px!important}' +
        P + ' .dg-undirl' + B + '{flex:none;max-width:100%}' +
        V + ' .dg-timabil{flex:0 1 auto}' +
        V + ' .dg-seg{flex:0 0 auto}' +
        P + ' .dg-sg' + B + '{flex:0 0 auto;padding:0 14px!important}' +
        V + ' .dg-fratil{flex:0 0 auto}' + V + ' .dg-fratil label{flex:0 0 auto}' + V + ' .dg-fratil input{width:150px!important}' +
        V + ' .dg-plata{gap:12px;padding:8px 14px}' +
        V + ' .dg-renna{flex:0 1 auto;flex-wrap:wrap;overflow:visible;padding:0;-webkit-mask-image:none;mask-image:none}' + V + ' .dg-vchip .dg-led{display:inline-block}' +
        V + ' .dg-thr{display:inline}' +
        V + ' .dg-skelhaus{gap:10px;padding:10px 24px 10px 30px}' +
        V + ' .dg-hnod.v{left:9px}' + V + ' .dg-hnod.h{right:9px}' +
        V + ' .dg-reitur{flex:0 1 360px}' + V + ' .dg-reitur .dg-ik{display:block}' +
        V + ' .dg-sib{gap:6px}' +
        V + ' #dg-sur{padding:12px 18px}' +
        V + ' .dg-yfirlit{padding:4px 18px}' +
        V + ' .dg-aths,' + V + ' .dg-oklsvar{padding-left:18px;padding-right:18px}' +
        V + ' .dg-dalkar,' + V + ' .dg-rad{display:grid;grid-template-columns:44px 124px 132px minmax(0,1fr) 88px 160px;align-items:center;column-gap:12px}' +
        V + ' .dg-dalkar{padding:6px 18px;background:#f8f9fb;border-bottom:1px solid ' + LINA + ';font:700 10.5px/1.2 ' + MONO + ';letter-spacing:.12em;text-transform:uppercase;color:' + SOFT + '}' +
        V + ' .dg-dalkar span:nth-child(5){text-align:right}' +
        P + ' .dg-dagur h2' + B + '{padding-left:18px!important;padding-right:18px!important}' +
        V + ' .dg-rad{padding:4px 18px;min-height:32px}' +
        V + ' .dg-l1,' + V + ' .dg-l2,' + V + ' .dg-hop .dg-l2{display:contents}' +
        V + ' .dg-kl,' + V + ' .dg-hver,' + V + ' .dg-fl,' + V + ' .dg-ly,' + V + ' .dg-up,' + V + ' .dg-fe{grid-row:1;min-width:0}' +
        V + ' .dg-kl{grid-column:1}' +
        V + ' .dg-hver{grid-column:2;justify-self:start;max-width:100%}' +
        V + ' .dg-fl{grid-column:3;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' + V + ' .dg-fl::after{content:none}' +
        V + ' .dg-ly{grid-column:4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
        V + ' .dg-lyh{overflow:visible}' +
        V + ' .dg-up{grid-column:5;margin:0;text-align:right}' +
        V + ' .dg-fe{grid-column:6}' +
        V + ' .dg-up:empty,' + V + ' .dg-fe:empty{display:block}' +
        V + ' .dg-rad:focus-within{align-items:start}' +
        V + ' .dg-rad:not(.dg-hop):focus-within .dg-ly{white-space:normal;overflow:visible;text-overflow:clip;overflow-wrap:anywhere}' +
        V + ' .dg-rad.dg-klippt:not(:focus-within)::after{right:7px;bottom:auto;top:50%;margin-top:-5px}' +
        V + ' .dg-okrad{flex-wrap:nowrap;padding:6px 18px}' +
        V + ' .dg-okrad.dg-okform,' + V + ' .dg-tekid .dg-okrad{flex-wrap:wrap}' +
        V + ' .dg-ol{flex:1 1 0}' +
        V + ' .dg-ofe{flex:0 1 240px}' +
        P + ' .dg-tekb' + B + '{padding:0 18px!important}' +
      '}',
      '@container dg (min-width:1150px){' +
        V + ' .dg-dalkar,' + V + ' .dg-rad{grid-template-columns:44px 140px 164px minmax(0,1fr) 96px 200px}' +
      '}'
    ].join('\n');
  }

  /* ── síðan sjálf (sama mynstur og 562) ───────────────────────────────────────────────────────── */
  function injectCss() {
    if (document.getElementById('_dagbok581-css')) return;
    var st = document.createElement('style'); st.id = '_dagbok581-css'; st.textContent = css();
    (document.head || document.documentElement).appendChild(st);
  }
  var _maeliT = 0;
  function ensureView() {
    var v = document.getElementById(VIEW_ID); if (v) return v;
    v = document.createElement('div'); v.id = VIEW_ID; v.className = 'view'; v.innerHTML = '<div id="' + ROOT + '"></div>';
    v.addEventListener('click', smellur);
    v.addEventListener('input', inntak);
    v.addEventListener('change', inntak);
    v.addEventListener('keydown', lykill);
    v.addEventListener('focusin', ifokus);
    document.body.appendChild(v);
    // Breidd gámsins breytist (snúningur, hliðarstika): klipptu raðirnar eru mældar upp á nýtt.
    try { if (rot.ResizeObserver) new rot.ResizeObserver(function () { clearTimeout(_maeliT); _maeliT = setTimeout(function () { merkjaKlippt(); stillaLeit(); }, 150); }).observe(v.firstChild); } catch (_) {}
    return v;
  }
  function erSlod(h) { return SLOD_RE.test(h == null ? (location.hash || '') : h); }
  function opna() {
    injectCss();
    var v = ensureView();
    document.querySelectorAll('.view,[id^="view-"]').forEach(function (x) { x.style.display = 'none'; x.classList.remove('active'); });
    v.style.display = 'block'; v.classList.add('active');
    document.querySelectorAll('.vnav-btn').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-view') === NAV_KEY); });
    var urSlod = erSlod() ? lesaSlod(location.hash) : null;
    lesaSiu();
    if (urSlod) { S.sia = urSlod; vistaSiu(); }   // tengill með síum ræður; hann verður þá líka vistaða valið
    setjaLeit(); skrifaSlod();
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
    var snert = false;
    ['mousedown', 'keydown', 'touchstart', 'pointerdown'].forEach(function (ev) { rot.addEventListener(ev, function () { snert = true; }, { capture: true, passive: true }); });
    var inn = function () { if (rot.App && rot.App.switchView) rot.App.switchView(NAV_KEY); else opna(); };
    if (erSlod()) {
      setTimeout(inn, 300);
      // Undirslóðin (#dagbok/…) er ekki á vegum 218: ræsingin getur lent á annarri síðu á eftir okkur. Meðan notandinn
      // hefur ekkert snert og slóðin er enn okkar er síðan opnuð aftur.
      [1200, 2500, 4500].forEach(function (ms) { setTimeout(function () { if (!snert && erSlod() && !erVirk()) inn(); }, ms); });
    }
    rot.addEventListener('hashchange', function () {
      if (!erSlod()) return;
      if (!erVirk()) { inn(); return; }
      var ny = lesaSlod(location.hash);
      if (!ny) { skrifaSlod(); return; }                   // hrein slóð á opinni síðu (218 eftir síðuskipti): síurnar aftur í slóðina
      if (location.hash === slod(S.sia)) return;           // okkar eigin skrift
      var fyrir = bil(S.sia).join('|'); S.sia = ny; vistaSiu(); setjaLeit(); S.fleiri = SYNA;
      if (bil(ny).join('|') !== fyrir) saekja(); else teikna();
    });
  }

  rot.Dagbok = { version: '581k', opna: opna, S: S, passar: passar, bil: bil, samtals: samtals, stytta: stytta, hopa: hopa, tofluHeiti: tofluHeiti, nafnSyna: nafnSyna,
    slod: slod, lesaSlod: lesaSlod, throskTexti: throskTexti, flokkar: FLOKKAR, sjalfgefid: sjalfgefid, saekja: saekja, saekjaOkl: saekjaOkl };
  if (typeof document === 'undefined') return;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(typeof window !== 'undefined' ? window : globalThis);
