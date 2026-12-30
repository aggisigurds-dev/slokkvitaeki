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
 * Valið geymist á ÞJÓNINUM (Vidmot, regla Agnars 15.10.2026) og er eins á öllum vélum.
 *
 * 581g (30.12.2026, úttekt 29.12.): síurnar eru þrír fellihnappar (Hvað · Hver · Meira) svo færslurnar byrji ofar;
 * línan endurtekur ekki flokk, félag né upphæð og notar íslensk orð (stytta — aðeins BIRTING, gögnin eru óbreytt);
 * fjórar eða fleiri færslur sama manns og flokks á sömu mínútu falla í eina línu (hopa); „Ókláruð" er virkur listi:
 * „Opna" fer á reikninginn/verkbeiðnina, „Taka af lista" skrifar í dagbok_oklarad_afgreitt um fallið
 * dagbok_oklarad_afgreida (sql/2026-12-30_dagbok_13_oklarad_afgreitt.sql) og „Setja aftur" tekur það til baka.
 *
 * Síðan: view-dagbok · NAV_KEY 'dagbok' · App.switchView('dagbok') · #dagbok (sama mynstur og 562).
 * API: window.Dagbok = { opna, S, passar, stytta, hopa, flokkar }
 * ============================================================================================================ */
(function (rot) {
  'use strict';
  if (rot.Dagbok) return;

  var VIEW_ID = 'view-dagbok', NAV_KEY = 'dagbok', ROOT = '_dagbok581-root', VKEY = 'dagbok.sia';
  var HAMARK = 20000;      // mest þetta margar raðir í vafra í einu (DB.fetchAll síðuskiptir í 1000)
  var SYNA = 150;          // línur sýndar í einu í listanum
  var HOPLAGMARK = 4;      // svona margar eins færslur á sömu mínútu falla í eina línu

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
  // Íslensk heiti í stað töfluheita, stöðuorða og innri merkja (H2). Óþekkt gildi stendur óbreytt — engu er sleppt.
  var TOFLUR = { solur: 'Sölur og reikningar', verkbeidnir: 'Verkstæði', thjonustubeidni: 'Þjónustuborðið', customer_documents: 'Skjöl og skýrslur',
    bilstjori_vakt: 'Bílstjóra-appið', villur: 'Villuskrá', app_settings: 'Ársskoðun og stillingar', fyrirtaeki: 'Fyrirtæki', vorur: 'Vörur',
    vorur_hreyfingar: 'Lagerhreyfingar', 'email-send': 'Sjálfvirkur póstur', 'postur-ut': 'Sjálfvirkur póstur', 'postur-senda': 'Póstur starfsmanna', hub_adgangar: 'Aðgangar',
    tilbod: 'Tilboð', dagskra: 'Dagskrá', uttaeki: 'Tækjaskrá' };
  var NOFN = { 'Kerfi': 'Sjálfvirkt', 'postgres': 'Bein SQL-skrift' };
  var STODUR = { received: 'móttekið', ready: 'tilbúið', collected: 'afhent', inprogress: 'í vinnslu', in_progress: 'í vinnslu', i_vinnslu: 'í vinnslu',
    draft: 'drög', drog: 'drög', sent: 'sent', nytt: 'nýtt', lokad: 'lokað', tilbuid: 'tilbúið', final: 'lokið', 'void': 'ógilt', leidretting: 'leiðrétting' };
  var HEIMILDIR = { pos: 'búðarsala', uttekt: 'úttekt', brunakerfi: 'brunakerfi', vatnsudakerfi: 'vatnsúðakerfi', vinnublad: 'vinnublað',
    stigleidsla: 'stigleiðsla', slokkvikerfi: 'slökkvikerfi' };
  var FRA = { 'postur-sjalfvirkt': 'úr pósti', 'ai-uppfaerslur': 'sjálfvirk tillaga', 'claude': 'frá Claude', 'claude-code': 'frá Claude', 'payday-push': 'frá Payday-sendingu' };
  var OKL_STUTT = { verkstaedi: 'Á verkstæði', reikningur: 'Reikningur án kröfu', dagskra: 'Dagskrá liðin', tilbod: 'Tilboð án svars', i_vinnslu: 'Mál í vinnslu', skyrsla: 'Skýrsla án reiknings' };
  var OKL_ORSTUTT = { verkstaedi: 'Verkstæði', reikningur: 'Án kröfu', dagskra: 'Dagskrá', tilbod: 'Tilboð', i_vinnslu: 'Mál', skyrsla: 'Skýrsla' };
  var OKL_OPNA = { reikningur: 'Opna reikning', verkstaedi: 'Opna í Afgreiðslu', tilbod: 'Opna Tilboð', i_vinnslu: 'Opna mál' };
  var DAGAR = [['idag', 'Í dag'], ['gaer', 'Í gær'], ['7', '7 dagar'], ['30', '30 dagar'], ['90', '90 dagar'], ['sia', 'Frá–til']];
  var VIKUDAGAR = ['sun', 'mán', 'þri', 'mið', 'fim', 'fös', 'lau'];
  var MANUDIR = ['jan', 'feb', 'mar', 'apr', 'maí', 'jún', 'júl', 'ágú', 'sep', 'okt', 'nóv', 'des'];

  function sjalfgefid() {
    return { flokkur: [], notandi: [], tafla: [], dagar: '7', fra: '', til: '', q: '', upphFra: '', upphTil: '', villa: false, felaLotu: false, felaKerfi: false, oklarad: [] };
  }
  // spjald: hvaða síuspjald er opið ('' | 'flokkur' | 'notandi' | 'meira') og opnir: útfelldar runur — tímabundin staða, ekki val.
  var S = { rows: [], hladid: false, saekir: false, villa: '', skorid: false, leyfi: null, fra: '', til: '', fleiri: SYNA, sia: sjalfgefid(), spjald: '', opnir: {},
    // „Ókláruð": rpc dagbok_oklarad_virkt() — staða í gögnunum núna, óháð tímabilinu. tekid = það sem var tekið af lista.
    okl: { rows: [], tekid: [], hladid: false, villa: '', afgr: null, astaeda: '', vinnur: false, villaAf: '', sidast: null, synaTekid: false } };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  // Ísland er UTC allt árið — dagur og klukka reiknuð úr UTC svo útkoman sé sú sama á hvaða tæki sem er.
  function dagStr(d) { return d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate()); }
  function idag() { return new Date(); }
  function plus(d, n) { return new Date(d.getTime() + n * 86400000); }
  function tala(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function kr(n) { n = Math.round(Number(n) || 0); return (n < 0 ? '−' : '') + tala(Math.abs(n)) + ' kr'; }
  function flokkInfo(k) { return FLOKKAR[k] || { t: k, e: '•' }; }
  function leggja(k) { return flokkInfo(k).t; }
  function tofluHeiti(k) { return TOFLUR[k] || k; }
  function nafnSyna(n) { return NOFN[n] || n || '—'; }
  function stada(o) { return STODUR[o] || o; }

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
      S.skorid = rows.length >= HAMARK; S.rows = rows.slice(0, HAMARK); S.hladid = true; S.saekir = false; S.fleiri = SYNA; S.opnir = {}; teikna();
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
  function oklHtml() {
    // Plássið er tekið frá strax svo listinn hoppi ekki niður þegar svarið kemur.
    if (!S.okl.hladid) return '<div class="dg-okl dg-okl-tomt" aria-hidden="true"><b class="dg-okl-t">Ókláruð</b><span>Sæki…</span></div>';
    if (S.okl.villa) return '<div class="dg-okl dg-okl-villa" role="alert">' + esc(S.okl.villa) + ' <button type="button" class="dg-chip" data-dg="aftur">Reyna aftur</button></div>';
    var rg = oklReglur(), sia = S.sia, alls = S.okl.rows.length;
    if (!rg.length) return '<div class="dg-okl dg-okl-tomt"><b class="dg-okl-t">Ókláruð</b><span>Ekkert bíður — allt afgreitt innan tímamarka.</span></div>';
    return '<div class="dg-okl" role="group" aria-label="Ókláruð verk"><b class="dg-okl-t">Ókláruð <span class="dg-n">' + alls + '</span></b><div class="dg-chips">' +
      rg.map(function (x) { return chip('oklarad', x[0], OKL_STUTT[x[0]] || x[2], x[1], sia.oklarad.indexOf(x[0]) >= 0, '', x[2], OKL_ORSTUTT[x[0]]); }).join('') + '</div></div>';
  }
  function felagHtml(nafn, id) {
    if (!nafn) return '';
    return id ? '<a href="#" class="dg-felag" data-dg="felag" data-id="' + esc(id) + '" title="' + esc(nafn) + '">' + esc(nafn) + '</a>' : '<span class="dg-felag" title="' + esc(nafn) + '">' + esc(nafn) + '</span>';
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
    return '<li class="dg-okrad' + (form ? ' dg-okform' : '') + '"><span class="dg-od" title="Dagar síðan">' + esc(r.dagar) + ' d</span><span class="dg-ol">' + esc(oklTexti(r)) + '</span>' +
      '<span class="dg-fe">' + felagHtml(r.felag_nafn, r.fyrirtaeki_id) + '</span>' + adgerdir + '</li>';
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
    var tekidHtml = tekid.length ? '<div class="dg-tekid"><button type="button" class="dg-chip" data-dg="oklTekid" aria-expanded="' + (S.okl.synaTekid ? 'true' : 'false') + '">' +
      (S.okl.synaTekid ? '▾ ' : '▸ ') + 'Tekið af lista (' + tekid.length + ')</button>' + (S.okl.synaTekid ? '<ul class="dg-listi">' + tekid.map(function (t) {
        return '<li class="dg-okrad"><span class="dg-ol">' + esc(oklTexti(t)) + '</span><span class="dg-fe">' + felagHtml(t.felag_nafn, null) + '</span>' +
          '<span class="dg-oa"><button type="button" class="dg-ob dg-ob2" data-dg="oklAftur" data-id="' + esc(t.id) + '">Setja aftur</button></span>' +
          '<span class="dg-ot">Tekið af ' + esc(dm(t.ts)) + (t.notandi_nafn ? ' · ' + esc(t.notandi_nafn) : '') + (t.astaeda ? ' · ástæða: ' + esc(t.astaeda) : '') + '</span></li>';
      }).join('') + '</ul>' : '') + '</div>' : '';
    if (!rows.length) return haus + svar + '<div class="dg-tom">Ekkert ókláruð atriði passar við valið.</div>' + tekidHtml;
    var hopar = {}, rodun = [];
    rows.forEach(function (r) { if (!hopar[r.regla]) { hopar[r.regla] = []; rodun.push(r.regla); } hopar[r.regla].push(r); });
    return haus + svar + '<div class="dg-aths" role="note">Staðan núna — óháð tímabilinu hér að ofan. Elsta efst.</div>' + rodun.map(function (k) {
      var l = hopar[k];
      return '<section class="dg-dagur"><h2>' + esc(l[0].heiti) + ' <span>' + l.length + ' atriði</span></h2><ul class="dg-listi">' + l.map(oklRadHtml).join('') + '</ul></section>';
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
  // „Opna" skrifar ekkert: salan opnast í sölu-ritlinum (371), verkbeiðnin í Afgreiðslu, málið á Þjónustuborðinu.
  function oklOpna(r) {
    if (!r) return;
    var id = Number(r.rod_id);
    if (r.regla === 'reikningur' && rot.OpnaSolu && rot.OpnaSolu.opna) { rot.OpnaSolu.opna(id); return; }
    if (r.regla === 'verkstaedi') { sv('counter'); reyna(function () { if (rot.Counter && rot.Counter.select && rot.DB && rot.DB.getJob && rot.DB.getJob(id)) { rot.Counter.select(id); return true; } return false; }); return; }
    if (r.regla === 'tilbod') { sv('tilbod'); return; }
    if (r.regla === 'i_vinnslu') { sv('bord'); reyna(function () { if (rot.Bord368 && rot.Bord368.opnaMal) { rot.Bord368.opnaMal(id); return true; } return false; }); return; }
    if (r.fyrirtaeki_id) opnaFelag(Number(r.fyrirtaeki_id));
  }

  /* ── teikning ────────────────────────────────────────────────────────────────────────────────── */
  function chip(lykill, gildi, texti, fjoldi, valid, emoji, fullt, stutt) {
    return '<button type="button" class="dg-chip' + (valid ? ' on' : '') + '" data-dg="tog" data-l="' + lykill + '" data-v="' + esc(gildi) + '" aria-pressed="' + (valid ? 'true' : 'false') + '"' +
      (fullt ? ' title="' + esc(fullt) + '" aria-label="' + esc(fullt) + ': ' + fjoldi + '"' : '') + '>' +
      (emoji ? '<span class="dg-e" aria-hidden="true">' + emoji + '</span>' : '') + '<span class="dg-t">' + (stutt ? '<span class="dg-lang">' + esc(texti) + '</span><span class="dg-stutt" aria-hidden="true">' + esc(stutt) + '</span>' : esc(texti)) + '</span><span class="dg-n">' + fjoldi + '</span></button>';
  }
  function hopur(lykill, titill, listi, textiFall, emojiFall, falinTitill) {
    if (!listi.length) return '';
    var sia = S.sia;
    return '<fieldset class="dg-hopur"><legend' + (falinTitill ? ' class="dg-sr"' : '') + '>' + esc(titill) + (sia[lykill].length ? ' <i>(' + sia[lykill].length + ' valið)</i>' : '') + '</legend><div class="dg-chips">' +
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
  function tofluHopur() { return hopur('tafla', 'Hvaðan', teljaSkiptingu('tafla', S.sia), tofluHeiti, null, false); }
  // Eitt spjald opið í einu, beint undir hnappnum sem opnaði það.
  function siaHtml() {
    var sia = S.sia, sp = S.spjald, tomt = '<p class="dg-tomsia">Ekkert að sía á þessu tímabili.</p>';
    if (sp === 'flokkur') return hopur('flokkur', 'Hvað var gert', teljaSkiptingu('flokkur', sia), leggja, function (k) { return flokkInfo(k).e; }, true) || tomt;
    if (sp === 'notandi') return hopur('notandi', 'Hver gerði það', teljaSkiptingu('notandi', sia), nafnSyna, null, true) || tomt;
    if (sp !== 'meira') return '';
    return '<div id="dg-sur-t">' + tofluHopur() + '</div>' +
      '<div class="dg-upphr" role="group" aria-label="Upphæð"><span class="dg-ul">Upphæð</span>' +
      '<label class="dg-upph"><span class="dg-sr">Upphæð frá</span><input type="text" inputmode="decimal" data-dg="upphFra" placeholder="kr frá" value="' + esc(sia.upphFra) + '"></label><span aria-hidden="true">–</span>' +
      '<label class="dg-upph"><span class="dg-sr">Upphæð til</span><input type="text" inputmode="decimal" data-dg="upphTil" placeholder="kr til" value="' + esc(sia.upphTil) + '"></label></div>' +
      '<div class="dg-tog" role="group" aria-label="Fleiri síur">' +
      '<label class="dg-sw"><input type="checkbox" data-dg="villa"' + (sia.villa ? ' checked' : '') + '><span>Aðeins villur</span></label>' +
      '<label class="dg-sw"><input type="checkbox" data-dg="felaLotu"' + (sia.felaLotu ? ' checked' : '') + '><span>Fela Claude</span></label>' +
      '<label class="dg-sw"><input type="checkbox" data-dg="felaKerfi"' + (sia.felaKerfi ? ' checked' : '') + '><span>Fela sjálfvirkt</span></label></div>';
  }
  function yfirlitHtml(sia, synilegt, samtalsN) {
    var n = virkarSiur(sia);
    var virkir = [];
    sia.flokkur.forEach(function (v) { virkir.push(['flokkur', v, leggja(v)]); });
    sia.notandi.forEach(function (v) { virkir.push(['notandi', v, nafnSyna(v)]); });
    sia.tafla.forEach(function (v) { virkir.push(['tafla', v, tofluHeiti(v)]); });
    if (String(sia.q || '').trim()) virkir.push(['q', '', '„' + sia.q.trim() + '“']);
    if (String(sia.upphFra) !== '' || String(sia.upphTil) !== '') virkir.push(['upph', '', 'Upphæð ' + (sia.upphFra || '0') + '–' + (sia.upphTil || '∞')]);
    if (sia.villa) virkir.push(['villa', '', 'Aðeins villur']);
    if (sia.felaLotu) virkir.push(['felaLotu', '', 'Án Claude']);
    if (sia.felaKerfi) virkir.push(['felaKerfi', '', 'Án sjálfvirks']);
    return '<div class="dg-yfirlit" role="status"><span class="dg-tel"><b>' + synilegt + '</b> af ' + samtalsN + ' færslum' + (n ? ' · <span>' + n + (n === 1 ? ' sía virk' : ' síur virkar') + '</span>' : '') + (S.saekir && !sia.oklarad.length ? ' · <b>Sæki…</b>' : '') + '</span>' +
      (virkir.length ? '<div class="dg-virkar">' + virkir.map(function (x) { return '<button type="button" class="dg-x" data-dg="afvirkja" data-l="' + x[0] + '" data-v="' + esc(x[1]) + '" aria-label="Taka af: ' + esc(x[2]) + '">' + esc(x[2]) + ' <span aria-hidden="true">✕</span></button>'; }).join('') +
        '<button type="button" class="dg-x dg-allt" data-dg="hreinsa">Hreinsa allt</button></div>' : '') + '</div>';
  }
  function dagFyrirsogn(dagur) {
    var p = dagur.split('-'), d = new Date(Date.UTC(Number(p[0]), Number(p[1]) - 1, Number(p[2])));
    var i = dagStr(idag()), g = dagStr(plus(idag(), -1));
    var nafn = dagur === i ? 'Í dag' : dagur === g ? 'Í gær' : VIKUDAGAR[d.getUTCDay()];
    return nafn + ' · ' + Number(p[2]) + '. ' + MANUDIR[Number(p[1]) - 1] + (p[0] !== String(idag().getUTCFullYear()) ? ' ' + p[0] : '');
  }
  function klukka(r) { var t = new Date(r.ts); return isNaN(t) ? '--:--' : p2(t.getUTCHours()) + ':' + p2(t.getUTCMinutes()); }
  function radHtml(r, aukaKlasi) {
    var f = flokkInfo(r.flokkur), nafn = nafnSyna(r.notandi_nafn), texti = textiR(r);
    var upph = r.upphaed != null ? '<b class="dg-kr' + (Number(r.upphaed) < 0 ? ' neg' : '') + '">' + kr(r.upphaed) + '</b>' : '';
    // Tvær línur á síma (.dg-l1 / .dg-l2), ein lína á tölvu (wrapperarnir verða display:contents). Snerting á röð = fullur texti (CSS :focus-within).
    return '<li class="dg-rad' + (r.villa ? ' villa' : '') + (aukaKlasi || '') + '" tabindex="0">' +
      '<span class="dg-l1"><span class="dg-kl">' + klukka(r) + '</span>' +
      '<span class="dg-hver' + (r.er_lota ? ' lota' : '') + '" title="' + esc(nafn) + '">' + esc(nafn) + '</span>' +
      '<span class="dg-fl" title="' + esc(f.t) + '"><span aria-hidden="true">' + f.e + '</span> ' + esc(f.t) + '</span></span>' +
      '<span class="dg-l2"><span class="dg-ly" title="' + esc(texti) + '">' + (r.heimild === 'bakfyllt' ? '<i class="dg-bak">bakfyllt</i> ' : '') + esc(texti) + '</span>' +
      '<span class="dg-up">' + upph + '</span><span class="dg-fe">' + felagHtml(r.felag_nafn, r.fyrirtaeki_id) + '</span></span></li>';
  }
  function hopHtml(x) {
    var r = x.hopur[0], f = flokkInfo(r.flokkur), nafn = nafnSyna(r.notandi_nafn), opid = !!S.opnir[x.lykill], n = x.hopur.length, felog = {};
    x.hopur.forEach(function (y) { if (y.felag_nafn) felog[y.felag_nafn] = 1; });
    var fk = Object.keys(felog), felag = fk.length === 1 ? '<span class="dg-felag" title="' + esc(fk[0]) + '">' + esc(fk[0]) + '</span>' : fk.length ? '<span class="dg-felag">' + fk.length + ' félög</span>' : '';
    var upph = x.medUpph ? '<b class="dg-kr' + (x.samtals < 0 ? ' neg' : '') + '" title="Samtals">' + kr(x.samtals) + '</b>' : '';
    return '<li class="dg-rad dg-hop' + (opid ? ' opid' : '') + '">' +
      '<span class="dg-l1"><span class="dg-kl">' + klukka(r) + '</span>' +
      '<span class="dg-hver' + (r.er_lota ? ' lota' : '') + '" title="' + esc(nafn) + '">' + esc(nafn) + '</span>' +
      '<span class="dg-fl" title="' + esc(f.t) + '"><span aria-hidden="true">' + f.e + '</span> ' + esc(f.t) + '</span></span>' +
      '<span class="dg-l2"><span class="dg-ly dg-lyh"><button type="button" class="dg-hopb" data-dg="hop" data-k="' + esc(x.lykill) + '" aria-expanded="' + (opid ? 'true' : 'false') + '">' + (opid ? '▾ ' : '▸ ') + n + ' færslur</button>' +
      '<span class="dg-lyt">' + esc(textiR(r)) + ' o.fl.</span></span>' +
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
    var einingar = hopa(rows, HOPLAGMARK), skref = einingar.slice(0, S.fleiri), out = [], nuna = null, opid = false;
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
  function ramminn() {
    return '<div class="dg-rammi"><div id="dg-haus"></div>' +
      '<div class="dg-leit"><label class="dg-q"><span class="dg-sr">Leita</span><input type="search" data-dg="q" placeholder="Leita: félag, reikningsnúmer, lýsing…" value="' + esc(S.sia.q) + '" autocomplete="off"></label>' +
      '<div class="dg-sib" role="group" aria-label="Síur">' +
      '<button type="button" class="dg-chip dg-sb" data-dg="spjald" data-v="flokkur" aria-controls="dg-sur"></button>' +
      '<button type="button" class="dg-chip dg-sb" data-dg="spjald" data-v="notandi" aria-controls="dg-sur"></button>' +
      '<button type="button" class="dg-chip dg-sb" data-dg="spjald" data-v="meira" aria-controls="dg-sur"></button></div></div>' +
      '<div id="dg-sur"></div><div id="dg-okl"></div><div id="dg-listi-rot"></div></div>';
  }
  function teikna() {
    var v = document.getElementById(VIEW_ID); if (!v || !v.classList.contains('active')) return;
    var rotEl = v.querySelector('#' + ROOT); if (!rotEl) return;
    if (S.leyfi === false) { rotEl.innerHTML = '<div class="dg-rammi"><div class="dg-tom"><b>Dagbókin er aðeins fyrir stjórnendur.</b><br>Skráðu þig inn sem stjórnandi til að sjá hana.</div></div>'; return; }
    if (S.leyfi === null) { rotEl.innerHTML = '<div class="dg-rammi"><div class="dg-tom">Athuga aðgang…</div></div>'; return; }
    if (!rotEl.querySelector('#dg-haus')) rotEl.innerHTML = ramminn();
    var a = rotEl.querySelector('#dg-haus'), b = rotEl.querySelector('#dg-sur'), c = rotEl.querySelector('#dg-listi-rot');
    var o = rotEl.querySelector('#dg-okl');
    stodugt(rotEl, function () { a.innerHTML = sidurHaus(); if (o) o.innerHTML = oklHtml(); b.innerHTML = (S.hladid && S.spjald) ? siaHtml() : ''; c.innerHTML = listiHtml(); uppfaeraHnappa(rotEl); });
    // Nýtt tímabil í sókn: gömlu raðirnar standa (ekkert hopp) en daufar, svo þær lesist ekki sem svarið.
    var bidur = S.saekir && S.hladid && !S.sia.oklarad.length;
    c.classList.toggle('dg-saekir', bidur); c.setAttribute('aria-busy', bidur ? 'true' : 'false');
  }
  function uppfaeraHnappa(rotEl) {
    var sia = S.sia, tel = { flokkur: sia.flokkur.length, notandi: sia.notandi.length, meira: meiraFjoldi(sia) };
    var stutt = { flokkur: 'Hvað', notandi: 'Hver', meira: 'Meira' }, langt = { flokkur: 'Hvað var gert', notandi: 'Hver gerði það', meira: 'Fleiri síur' };
    rotEl.querySelectorAll('.dg-sb').forEach(function (t) {
      var v = t.getAttribute('data-v'), n = tel[v], opin = S.spjald === v;
      t.textContent = stutt[v] + (n ? ' (' + n + ')' : '') + (opin ? ' ▴' : ' ▾');
      t.setAttribute('aria-label', langt[v] + (n ? ', ' + n + ' valið' : ''));
      t.classList.toggle('on', n > 0); t.classList.toggle('opin', opin); t.setAttribute('aria-expanded', opin ? 'true' : 'false');
    });
    var s = rotEl.querySelector('#dg-sur'); if (s) s.hidden = !(S.spjald && S.hladid);
  }
  function fokus(sel) { try { var x = document.querySelector('#' + VIEW_ID + ' ' + sel); if (x) x.focus(); } catch (_) {} }
  function fokusLykill(dg, k) {
    try { var l = document.querySelectorAll('#' + VIEW_ID + ' [data-dg="' + dg + '"]'); for (var i = 0; i < l.length; i++) if (l[i].getAttribute('data-k') === k) { l[i].focus(); return; } } catch (_) {}
  }

  /* ── atburðir ────────────────────────────────────────────────────────────────────────────────── */
  function togga(arr, v) { var i = arr.indexOf(v); if (i >= 0) arr.splice(i, 1); else arr.push(v); }
  function breytt(saekjaAftur) { vistaSiu(); S.fleiri = SYNA; if (saekjaAftur) saekja(); else teikna(); }
  function haettaVidAf() { var k0 = S.okl.afgr; S.okl.afgr = null; S.okl.villaAf = ''; S.okl.astaeda = ''; teikna(); fokusLykill('oklAf', k0); }
  var _qT = 0;
  function smellur(e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-dg]') : null; if (!el) return;
    var a = el.getAttribute('data-dg'), sia = S.sia;
    if (el.tagName === 'INPUT') return;           // innsláttur fer um 'input'/'change'
    if (a === 'tog') { togga(sia[el.getAttribute('data-l')], el.getAttribute('data-v')); if (el.getAttribute('data-l') === 'oklarad') { S.okl.afgr = null; S.okl.sidast = null; } breytt(false); return; }
    if (a === 'dagar') { sia.dagar = el.getAttribute('data-v'); if (sia.dagar === 'sia') { var b = bil(sia); sia.fra = b[0]; sia.til = b[1]; } breytt(true); return; }
    if (a === 'afvirkja') {
      var l = el.getAttribute('data-l'), v = el.getAttribute('data-v');
      if (l === 'flokkur' || l === 'notandi' || l === 'tafla' || l === 'oklarad') { var i = sia[l].indexOf(v); if (i >= 0) sia[l].splice(i, 1); }
      else if (l === 'q') { sia.q = ''; var qi = document.querySelector('#' + VIEW_ID + ' [data-dg="q"]'); if (qi) qi.value = ''; }
      else if (l === 'upph') { sia.upphFra = ''; sia.upphTil = ''; }
      else if (l in sia) sia[l] = false;
      breytt(false); return;
    }
    if (a === 'hreinsa') {
      var d = sjalfgefid(); d.dagar = sia.dagar; d.fra = sia.fra; d.til = sia.til; S.sia = d;
      var q0 = document.querySelector('#' + VIEW_ID + ' input[data-dg="q"]'); if (q0) q0.value = '';
      breytt(false); return;
    }
    if (a === 'spjald') { var sp = el.getAttribute('data-v'); S.spjald = S.spjald === sp ? '' : sp; teikna(); return; }
    if (a === 'hop') { var hk = el.getAttribute('data-k'); if (S.opnir[hk]) delete S.opnir[hk]; else S.opnir[hk] = 1; teikna(); fokusLykill('hop', hk); return; }
    if (a === 'meira') { S.fleiri += SYNA; teikna(); return; }
    if (a === 'aftur') { saekja(); saekjaOkl(); return; }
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
        vistaSiu(); S.fleiri = SYNA;
        var v = document.getElementById(VIEW_ID), c = v && v.querySelector('#dg-listi-rot'); if (c) stodugt(c, function () { c.innerHTML = listiHtml(); });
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
    if (e.key === 'Enter' && e.target && e.target.getAttribute && e.target.getAttribute('data-dg') === 'oklAstaeda') { e.preventDefault(); oklTaka(S.okl.afgr); }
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
      '@media(max-width:599px){' + V + ' .dg-dagar .dg-lang,' + V + ' .dg-okl .dg-lang{display:none}' + V + ' .dg-dagar .dg-stutt,' + V + ' .dg-okl .dg-stutt{display:inline}}',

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
      /* leit + þrír síuhnappar: á síma hnapparnir í eigin röð, á tölvu allt í einni */
      V + ' .dg-leit{display:grid;grid-template-columns:minmax(0,1fr);gap:6px;margin-bottom:8px}',
      V + ' .dg-q{display:block}' + V + ' .dg-q input{width:100%}',
      V + ' .dg-sib{display:flex;gap:6px;min-width:0}',
      P + ' .dg-sb{flex:1 1 0;min-width:0;border-color:#8795aa!important;font-weight:600!important}',
      P + ' .dg-sb.opin{box-shadow:inset 0 -3px 0 #ea580c!important}',
      V + ' .dg-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}',

      /* síuspjald: opnast beint undir hnöppunum */
      V + ' #dg-sur{background:#fff;border:1px solid ' + LINE + ';border-radius:10px;padding:8px 12px;margin-bottom:8px}',
      V + ' #dg-sur:empty{display:none}',
      V + ' #dg-sur[hidden]{display:none}',
      V + ' fieldset.dg-hopur{border:0;margin:0;padding:0;min-width:0}',
      P + ' fieldset.dg-hopur legend{padding:0 0 4px;font:600 12px/1.2 ' + SANS + '!important;color:' + SOFT + '!important;text-transform:none!important;letter-spacing:0!important}',
      V + ' fieldset.dg-hopur legend i{font-style:normal;color:' + O + ';font-weight:700}',
      V + ' .dg-tomsia{margin:0;color:' + SOFT + '}',
      V + ' .dg-upphr{display:flex;align-items:center;gap:6px;margin-top:8px}',
      V + ' .dg-ul{flex:0 0 auto;margin-right:4px;font:600 12px/1.2 ' + SANS + ';color:' + SOFT + '}',
      V + ' .dg-upph{flex:0 1 130px;min-width:0;display:block}' + V + ' .dg-upph input{width:100%}',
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
      /* aðeins villur fá lit á heila röð; Claude þekkist á nafnmerkinu (annars drukknar villan í lituðum röðum) */
      V + ' .dg-rad.villa{background:#fef2f2;box-shadow:inset 3px 0 0 #b91c1c}',
      V + ' .dg-rad.villa .dg-ly{color:#7f1d1d;font-weight:600}',
      V + ' .dg-rad.villa .dg-fl{color:#991b1b;font-weight:600}',
      /* runa: ein lína með hnappi sem fellir út; færslurnar undir henni fá gráa rönd */
      V + ' .dg-lyh{display:flex;align-items:center;gap:6px;overflow:visible}',
      V + ' .dg-lyt{flex:1 1 0;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      P + ' .dg-hopb{flex:0 0 auto;display:inline-flex;align-items:center;min-height:44px;margin:0;padding:0 10px;border:1px solid #8795aa!important;border-radius:999px!important;background:#eef2f8!important;color:' + N + '!important;font:700 12px/1 ' + SANS + '!important;cursor:pointer;box-shadow:none!important;white-space:nowrap}',
      V + ' .dg-rad.dg-hop.opid{background:#f3f6fb}',
      V + ' .dg-rad.dg-undir{background:#f8fafc;box-shadow:inset 3px 0 0 #c5cedb}',
      /* snerting/fókus á röð = fullur texti (CSS eingöngu, hækkar röðina aðeins að ósk notandans) */
      V + ' .dg-rad:focus-within{background:#f3f6fb}',
      V + ' .dg-rad.villa:focus-within{background:#fde8e8}',
      V + ' .dg-rad:focus-within .dg-ly,' + V + ' .dg-rad:focus-within .dg-lyt,' + V + ' .dg-rad:focus-within .dg-hver,' + V + ' .dg-rad:focus-within .dg-fl,' + V + ' .dg-rad:focus-within .dg-felag{white-space:normal;overflow:visible;text-overflow:clip;overflow-wrap:anywhere}',
      V + ' .dg-rad:focus-within .dg-l2{align-items:flex-start}',
      V + ' .dg-rad:focus-visible{outline:2px solid ' + O + ';outline-offset:-2px}',
      V + ' .dg-meira{display:block;margin:10px auto;min-height:44px;padding:0 22px;border:0;border-radius:10px;background:' + N + ';color:#fff;font:600 13px ' + SANS + ';cursor:pointer}',
      /* Ókláruð: ein lína (appelsínugul rönd = „bíður þín") */
      V + ' .dg-okl{display:flex;align-items:center;gap:4px 10px;flex-wrap:wrap;min-height:58px;box-sizing:border-box;margin:0 0 8px;padding:6px 10px;border-radius:10px;background:#fff7ed;border:1px solid #fdba74;border-left:4px solid ' + O + '}',
      V + ' .dg-okl-t{color:#7c2d12;font:700 13px ' + SANS + '}',
      V + ' .dg-okl-t .dg-n{margin-left:4px;padding:1px 7px;border-radius:999px;background:' + O + ';color:#fff;font:700 11px/16px ' + MONO + '}',
      V + ' .dg-okl-tomt span{color:' + SOFT + ';font-size:13px}',
      V + ' .dg-okl-villa{color:#7f1d1d;background:#fef2f2;border-color:#fca5a5;border-left-color:#b91c1c}',
      V + ' .dg-okl .dg-chip:not(.on){background:#fff}',
      /* ókláruð röð: dagar · lýsing (í fullri lengd, þetta er verklisti) · félag · aðgerðir */
      V + ' .dg-okrad{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;min-width:0;padding:6px 10px;border-bottom:1px solid #edf0f5}',
      V + ' .dg-okrad:last-child{border-bottom:0}',
      V + ' .dg-od{flex:0 0 46px;text-align:right;font:700 12px/1.4 ' + MONO + ';color:#9a3412}',
      V + ' .dg-ol{flex:1 1 60%;min-width:0;color:' + INK + ';overflow-wrap:anywhere}',
      V + ' .dg-okrad .dg-fe{flex:1 1 auto;max-width:100%;min-width:0;order:0}',
      V + ' .dg-oa{flex:0 0 auto;display:flex;gap:6px;margin-left:auto}',
      P + ' .dg-ob{min-height:44px;margin:0;padding:0 12px;border:1px solid ' + N + '!important;border-radius:10px!important;background:' + N + '!important;color:#fff!important;font:600 13px/1 ' + SANS + '!important;text-transform:none!important;letter-spacing:0!important;box-shadow:none!important;white-space:nowrap;cursor:pointer}',
      P + ' .dg-ob.dg-ob2{background:#fff!important;color:' + N + '!important}',
      P + ' .dg-ob[disabled]{opacity:.6;cursor:default}',
      V + ' .dg-okform{background:#f3f6fb}',
      V + ' .dg-of{flex:1 1 100%;display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:2px 0}',
      V + ' .dg-of input{flex:1 1 180px;min-width:0}',
      V + ' .dg-ofv{flex:1 1 100%;color:#7f1d1d;font-weight:600;font-size:12px}',
      V + ' .dg-oklsvar{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin:6px 0;padding:8px 12px;border-radius:10px;background:#ecfdf5;border:1px solid #6ee7b7;color:#064e3b;font-size:13px}',
      V + ' .dg-oklsvar span{flex:1 1 200px;min-width:0;overflow-wrap:anywhere}',
      V + ' .dg-tekid{margin-top:14px}',
      V + ' .dg-tekid .dg-listi{margin-top:6px}',
      V + ' .dg-tekid .dg-okrad{background:#f8fafc}',
      V + ' .dg-ot{flex:1 1 100%;font-size:12px;color:' + SOFT + ';overflow-wrap:anywhere}',
      V + ' button:focus-visible,' + V + ' a:focus-visible,' + V + ' input:focus-visible{outline:2px solid ' + O + ';outline-offset:2px}',

      /* snertimörk: félagstengill í röð fær 44 px snertiflöt án þess að röðin hækki (padding út, neikvæð spássía inn) */
      '@media(pointer:coarse){' + V + ' a.dg-felag{padding:14px 0;margin:-14px 0}}',

      /* mús: þétt */
      '@media(pointer:fine){' +
        P + ' .dg-chip{min-height:26px;min-width:0;padding:0 9px;font-size:12px!important}' +
        P + ' .dg-dagar .dg-chip{min-height:28px}' +
        P + ' .dg-sb{min-height:30px;padding:0 12px}' +
        P + ' .dg-hopb{min-height:22px;padding:0 8px}' +
        P + ' .dg-ob{min-height:26px;padding:0 10px;font-size:12px!important}' +
        P + ' input[type=date],' + P + ' input[type=search],' + P + ' input[type=text]{min-height:30px;font-size:13px!important}' +
        V + ' .dg-sw{min-height:26px}' +
        P + ' .dg-x{min-height:24px;padding:0 9px}' +
        V + ' .dg-meira{min-height:30px}' +
        V + ' .dg-chips{gap:4px}' +
        V + ' .dg-okl{min-height:40px}' +
        V + ' .dg-tog{margin-top:6px}' +
      '}',

      /* breitt (≥ 900): haus á einni línu, leit og síuhnappar á einni línu, raðir á einni línu með dálkum */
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
        V + ' .dg-leit{grid-template-columns:minmax(0,1fr) auto}' +
        P + ' .dg-sb{flex:0 0 auto}' +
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
        V + ' .dg-okrad{flex-wrap:nowrap}' +
        V + ' .dg-okrad.dg-okform,' + V + ' .dg-tekid .dg-okrad{flex-wrap:wrap}' +
        V + ' .dg-ol{flex:1 1 0}' +
        V + ' .dg-okrad .dg-fe{flex:0 1 240px}' +
        V + ' .dg-okrad .dg-fe:empty{display:none}' +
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
    v.addEventListener('keydown', lykill);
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

  rot.Dagbok = { version: '581i', opna: opna, S: S, passar: passar, bil: bil, samtals: samtals, stytta: stytta, hopa: hopa, tofluHeiti: tofluHeiti, nafnSyna: nafnSyna,
    flokkar: FLOKKAR, sjalfgefid: sjalfgefid, saekja: saekja, saekjaOkl: saekjaOkl };
  if (typeof document === 'undefined') return;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(typeof window !== 'undefined' ? window : globalThis);
