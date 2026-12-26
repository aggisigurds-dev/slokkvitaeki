/* js/patches/294-uttektartexti.js — sjálfvirkur úttektartexti
   ─────────────────────────────────────────────────────────────────
   Þegar „✅ Staðfesta lista" er ýtt í ársskoðun myndast textinn sem á að standa
   í „📝 Upplýsingar um úttekt" — Elías skrifaði hann áður í hvert sinn, og með
   hundruðum skýrslna á ári er það umtalsverður tími.

   29.10.2026 (ósk Agnars): textinn segir NÚ hve mörg tæki voru yfirfarin, hve mörg hlaðin („skipt um innihald") og hve mörg ný:
     „Öll 14 slökkvitæki yfirfarin og vottuð í lagi. 12 þeirra endurhlaðin (skipt um innihald) og vottuð í lagi. 3 nýjum slökkvitækjum bætt við."
     Heildin er yfirferð + hleðsla (hlaðið tæki er líka yfirfarið); ný tæki eru EKKI í heildinni.

   ORÐALAGIÐ (húsmálið, talið úr 27 frágengnum skýrslum — röðin skiptir máli):
     1. Grunnur:      „Öll N slökkvitæki yfirfarin og vottuð í lagi."
        · allt endurhlaðið → „…yfirfarin, endurhlaðin (skipt um innihald) og vottuð í lagi."
        · ónýtt skeytist INN í grunnsetninguna, fær ekki sér setningu:
          „…vottuð í lagi nema eitt sem var dæmt ónýtt." („nema tvö … dæmd ónýt")
     2. Hleðsla að hluta: „Fjögur þeirra endurhlaðin (skipt um innihald) og vottuð í lagi."
     3. Ný tæki í ÞÁGUFALLI, nefnd eftir TEGUND og stærð (16.11.2026, Agnar —
        Birkimelur: nýr CO₂ 5 kg sást hvergi í textanum):
        „3 nýjum léttvatnstækjum bætt við." / „18 nýjum 6 L léttvatnstækjum og
        3 nýjum 5 kg CO₂ slökkvitækjum bætt við." Óþekkt tegund heldur gamla
        forminu: „Einu nýju slökkvitæki bætt við."
     3b. ÓNÝTT OG NÝTT Í STAÐINN (16.12.2026, Agnar — Tannlæknastofan Smárinn): tegund sem á JAFN MÖRG ónýt og ný tæki fær
        sér setningu og ónýtu tækin eru þá EKKI líka skeytt inn í grunnsetninguna né nýju tækin í „bætt við":
        „3 léttvatnstæki reyndust ónýt en 3 ný léttvatnstæki sett í staðinn." / „Eitt léttvatnstæki reyndist ónýtt
        en eitt nýtt léttvatnstæki sett í staðinn." Ólíkur fjöldi eða ekkert nýtt af sömu tegund heldur gamla forminu („nema eitt …" + „bætt við").
     4. Reykskynjarar sér lína: „Reykskynjarar hljóðprófaðir og skipt um
        rafhlöður." — skynjarar og slöngur teljast EKKI með slökkvitækjunum.
        NÝIR skynjarar (val `nyitt`) eru EKKI hljóðprófaðir með rafhlöðuskiptum;
        þeir fá sína setningu á eftir: „21 nýjum samtengjanlegum reykskynjurum
        bætt við." (fram að 16.11.2026 fengu þeir ranglega hljóðprófunar-línuna).
     5. Stútskipti:   „Skipt um stút á einni brunaslöngu."
                      (fleirtala: „Skipt um stúta á N brunaslöngum.")
     6. Slöngur SÍÐAST, sér lína: „Brunaslöngur prófaðar á fullum þrýstingi."
        (EKKI vottun — maður skrifar „og vottaðar í lagi" / leka-athugasemd
        sjálfur, sjá Blikkhella)
     4b. V-SKILTI (16.12.2026, Agnar): sé „V-merking slökkvitæki" á reikningnum (aukalína) kemur sjálfkrafa:
        „Slökkvitækja V skilti fest upp fyrir ofan slökkvitæki." — á undan stút-/slöngulínunum.
        (Aukalínan og „1× uppsetning" sjálf eru sett inn af Söru þegar blaðið segir „Merkingar", sjá skill sara.)
   Hausskiptin koma ALLTAF beint á undan slöngu-línunni svo hún endi textann.

   HVAÐAN GÖGNIN KOMA — og af hverju EKKI DOM-skröpun:
   Fyrri drög lásu ástandið með því að leita að `button.active` og lesa texta
   úr röðum. Það er brothætt: `.ut-svc`-hnapparnir bera klasann `on` (ekki
   `active`), „Nýtt" og „Ónýtt" byrja bæði á „n" í lágstöfum, og öll þrjú
   heitin eru þýdd. Þessi útgáfa les í staðinn BEINT úr sömu heimild og
   reikningurinn notar:
     · `UnitServicePicker.getChoice(coId, uid, type)` → yfirferd|hledsla|nyitt|onytt
     · `DB.cache.units` fyrir tækjalistann (sama og patch 224 teiknar)
     · `loadTripState(coId).extras` fyrir hausana (Brunaslöngustútur-vörulínan)
   Þar með getur textinn ALDREI sagt annað en reikningurinn.

   ÖRYGGI:
   · Skrifar ALDREI yfir texta sem er þegar í reitnum (hvorki handskrifaðan né
     fyrri sjálfvirkan) — reiturinn er heilagur, sbr. ALLTAF LEYFA VISTUN.
   · Vistar gegnum sama tripState-veg og reiturinn sjálfur, svo textinn lifir
     endurhleðslu (það dugir EKKI að setja `.value`).
   · Gerir ekkert nema listinn sé raunverulega LÆSTUR (staðfestur) — afhök
     hreyfir ekki við textanum.
*/
(function () {
  'use strict';
  if (window.__uttektartextiInstalled) return;
  window.__uttektartextiInstalled = true;
  var TAG = '[294-uttektartexti]';

  // Þolfall: brunaslanga er KVENkyns, tæki er HVORUGkyns.
  var KVK = ['', 'eina', 'tvær', 'þrjár', 'fjórar', 'fimm', 'sex', 'sjö', 'átta', 'níu', 'tíu'];
  var HK  = ['', 'eitt', 'tvö', 'þrjú', 'fjögur', 'fimm', 'sex', 'sjö', 'átta', 'níu', 'tíu'];
  function kvk(n) { return KVK[n] || String(n); }
  function hk(n) { return HK[n] || String(n); }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  // Trip-state lykillinn er `slokk_trip_<coId>` (patch 129 línur 271/286) — EKKI
  // `trip_`, sem fyrri drög giskuðu á; sá lykill hefði skrifað í tómarúm og
  // textinn horfið við endurhleðslu. Beint localStorage-skrif er í lagi: patch
  // 227 vefur `localStorage.setItem` og speglar öll `slokk_trip_*` skrif í
  // skýið, svo þetta samstillist milli tækja án nokkurs auka-verks.
  function tripKey(coId) { return 'slokk_trip_' + coId; }
  function loadTrip(coId) {
    try { return JSON.parse(localStorage.getItem(tripKey(coId)) || '{}') || {}; }
    catch (_) { return {}; }
  }
  function saveTrip(coId, st) {
    try { localStorage.setItem(tripKey(coId), JSON.stringify(st)); } catch (_) {}
  }

  /* SÖMU tæki og reikningurinn (129 `fetchUnits`): auðkenni staðarins ræður, nafnið nær aðeins í raðir án auðkennis, og
     úrelt / ónýtt / geymsla / í vinnslu telst ekki með. Fram að 25.12.2026 var síað á NAFNIÐ eitt og engin staða lesin:
     textinn sagði „Öll 56 slökkvitæki" þegar 48 voru á reikningnum. Ónýtt tæki sem var sótt af verkstæðinu er rukkað
     sem yfirferð (`onyttAfhent`, 476) og fær því ónýtt-orðalagið. */
  var EKKI_MED = { onytt: 1, geymsla: 1, urelt: 1, i_vinnslu: 1 };
  function onyttAfhent(u) { try { return !!(window.IVinnslu && IVinnslu.onyttAfhent && IVinnslu.onyttAfhent(u)); } catch (_) { return false; } }
  function normSt(s) {
    if (window.Companies && Companies._normStatus) return Companies._normStatus(s);
    var c = String(s == null ? '' : s).toLowerCase();
    if (c === 'onytt' || c === 'ónýtt') return 'onytt';
    if (/geymsl/.test(c)) return 'geymsla';
    if (c === 'urelt' || c === 'úrelt') return 'urelt';
    if (/vinnsl/.test(c)) return 'i_vinnslu';
    return 'active';
  }
  function unitsFor(coId) {
    try {
      var c = window.Companies && Companies.list && Companies.list.find(function (x) { return x.id == coId; });
      if (!c || !window.DB || !DB.cache || !DB.cache.units) return [];
      return DB.cache.units.filter(function (u) {
        if (!u || !(u.fyrirtaeki_id != null ? +u.fyrirtaeki_id === +coId : u.client === c.nafn)) return false;
        return !EKKI_MED[normSt(u.status)] || onyttAfhent(u);
      });
    } catch (_) { return []; }
  }

  function isSlanga(u) {
    var t = ((u && u.type) || '').toLowerCase();
    return /brunaslang|brunaslöng|slang|hose/.test(t);
  }

  // Reykskynjarar fá sér setningu í húsmálinu („hljóðprófaðir og skipt um
  // rafhlöður") og mega ekki teljast með í „Öll slökkvitæki yfirfarin".
  function isSkynjari(u) {
    var t = ((u && u.type) || '').toLowerCase();
    return /skynjar|smoke|detector/.test(t);
  }

  /* NÝ TÆKI EFTIR TEGUND (16.11.2026). Húsmálið nefnir tegundina („3 nýjum
     léttvatnstækjum bætt við."), en textinn taldi áður aðeins heildina — nýr
     CO₂ 5 kg á Birkimel (fid 1934) kom hvergi fram. Heitin eru í þágufalli,
     eintölu og fleirtölu; öll eru hvorugkyns svo „einu nýju / N nýjum" á við
     þau öll. Tegund sem þekkist ekki fær gamla heitið „slökkvitæki". */
  function nyttHeiti(u) {
    var t = ((u && u.type) || '').toLowerCase();
    if (/teppi/.test(t)) return { et: 'eldvarnarteppi', ft: 'eldvarnarteppum', staerd: false };
    if (/co2|co₂|kols[ýy]r/.test(t)) return { et: 'CO₂ slökkvitæki', ft: 'CO₂ slökkvitækjum', staerd: true };
    if (/l[ée]ttvatn/.test(t)) return { et: 'léttvatnstæki', ft: 'léttvatnstækjum', staerd: true };
    if (/duft/.test(t)) return { et: 'dufttæki', ft: 'dufttækjum', staerd: true };
    return { et: 'slökkvitæki', ft: 'slökkvitækjum', staerd: true };
  }
  // Stærðin fer aðeins í textann þegar hún er hrein mæling („6 L", „5 kg") —
  // afbrigði og mál („Samtengjanlegir", „100x100") eiga ekki heima framan við heitið.
  function staerdTexti(u) {
    var m = String((u && u.size) || '').trim().match(/^(\d+(?:[.,]\d+)?)\s*(l|ltr|kg)\.?$/i);
    if (!m) return '';
    return m[1] + ' ' + (/^kg$/i.test(m[2]) ? 'kg' : 'L');
  }
  // Afbrigði reykskynjara býr í stærðarreitnum (129 `reykVariantProduct`).
  function skynjaraLo(u) {
    return /samteng/i.test(String((u && u.size) || '')) ? 'samtengjanlegum ' : '';
  }
  function teljaHop(listi, lykill, gogn) {
    for (var i = 0; i < listi.length; i++) if (listi[i].lykill === lykill) { listi[i].n++; return; }
    gogn.lykill = lykill; gogn.n = 1; listi.push(gogn);
  }
  // „a" · „a og b" · „a, b og c" — stærsti hópurinn fyrst, annars röð tækjalistans.
  function upptalning(hopar, ordFn) {
    var l = hopar.slice().sort(function (a, b) { return b.n - a.n; }).map(ordFn);
    if (l.length < 2) return l.join('');
    return l.slice(0, -1).join(', ') + ' og ' + l[l.length - 1];
  }

  /* Telur þjónustuval per tæki — SÖMU gildi og reikningurinn les.
     NB `getChoice` skilar SJÁLFGEFNU gildi þegar tækið hefur ekki verið snert
     (duft → hleðsla, annað → yfirferð, sjá 131 `defaultForType`). Það er
     VILJANDI: patch 129 rukkar eftir nákvæmlega sömu gildum, svo textinn og
     reikningurinn geta aldrei sagt sitt hvað. „Sleppa" (`none`) telst hvorki
     með í heildinni né í slöngu-talningunni — tækið fór ekki í þessa ferð. */
  function skanna(coId) {
    // yfir/hled/nytt/onytt telja aðeins SLÖKKVITÆKI — slöngur og skynjarar
    // eiga sínar eigin setningar í húsmálinu og mengast ekki inn í
    // „Öll slökkvitæki yfirfarin".
    // skynj = skynjarar sem voru ÞJÓNUSTAÐIR; nySkynj = nýir skynjarar (val nyitt).
    // nyTeg / nySkynjTeg = sömu nýju tækin brotin niður á tegund (fyrir setningu 3 og 4).
    var st = { yfir: 0, hled: 0, nytt: 0, onytt: 0, slanga: 0, skynj: 0, nySkynj: 0, alls: 0, nyTeg: [], nySkynjTeg: [], onyTeg: [] };
    var units = unitsFor(coId);
    units.forEach(function (u) {
      var val = '';
      try {
        if (onyttAfhent(u)) val = 'onytt';
        else if (window.UnitServicePicker && UnitServicePicker.getChoice)
          val = UnitServicePicker.getChoice(coId, u.id, u.type) || '';
      } catch (_) {}
      if (val === 'none') return;
      st.alls++;
      if (isSlanga(u)) { st.slanga++; return; }
      if (isSkynjari(u)) {
        if (val === 'nyitt') {
          var lo = skynjaraLo(u);
          st.nySkynj++;
          teljaHop(st.nySkynjTeg, lo, { lo: lo });
        } else st.skynj++;
        return;
      }
      if (val === 'hledsla') st.hled++;
      else if (val === 'nyitt') {
        var h = nyttHeiti(u), sz = h.staerd ? staerdTexti(u) : '';
        st.nytt++;
        teljaHop(st.nyTeg, h.ft + '|' + sz, { et: h.et, ft: h.ft, staerd: sz });
      }
      else if (val === 'onytt') {
        st.onytt++;
        var ho = nyttHeiti(u);
        teljaHop(st.onyTeg, ho.et, { et: ho.et });   // ónýt tæki eftir tegund — fyrir „reyndust ónýt en ný sett í staðinn"
      }
      else st.yfir++;
    });
    return st;
  }

  /* Hausar: taldir af AUKALÍNUNUM á reikningnum — það er línan sem er
     raunverulega rukkuð, svo textinn og reikningurinn haldast í hendur.
     Vörurnar sem eiga við (vorur-taflan, staðfest 30.07.2026): „Brunaslöngustútur 1""
     (356, Varahlutir, 8.500 kr), „Brunastútur 1" Ajax" (352) og „Úðastútur
     brunaslanga 19 m.m." (128) — allt sami hluturinn í reynd, hausinn á slöngunni. */
  function erHaus(nafn) {
    var n = (nafn || '').toLowerCase();
    var slanga = /slöng|slong|slang/.test(n);
    if (/stút|stut/.test(n)) return slanga || /bruna/.test(n);
    return /haus/.test(n) && slanga;
  }
  function hausar(coId) {
    var n = 0;
    try {
      var ex = loadTrip(coId).extras || [];
      ex.forEach(function (e) {
        // `name` + `qty` eru reitirnir sem 129 skrifar (VorurPicker-línan).
        if (erHaus(e && (e.name || e.nafn))) n += Math.max(1, +e.qty || 1);
      });
    } catch (_) {}
    return n;
  }

  /* V-SKILTI (16.12.2026): aukalína á reikningnum sem heitir „V-merking slökkvitæki" (eða „Slökkvitækja V skilti")
     — sama regla og með hausana: textinn les línuna sem er raunverulega rukkuð. Almennar merkingar
     („Merking flóttaleiðar") teljast EKKI, aðeins merking sem nefnir V og/eða slökkvitæki. */
  function erVSkilti(nafn) {
    var n = (nafn || '').toLowerCase();
    // vörunafnið í vorur er „V-merki slökkvitæki 15x15“ (id 242); blaðið segir „V-merkingar slökkvitæki“ — bæði teljast.
    if (!/merk(i|ing)|skilti/.test(n)) return false;
    return /(^|[^a-zæðþöáéíóúý])v[-\s]?(merk(i|ing)|skilti)/.test(n) || /slökkvitæk/.test(n);
  }
  function vSkilti(coId) {
    try {
      return (loadTrip(coId).extras || []).some(function (e) { return erVSkilti(e && (e.name || e.nafn)); });
    } catch (_) { return false; }
  }

  function smida(coId) {
    var st = skanna(coId), nHaus = hausar(coId), vs = vSkilti(coId), s = [];
    if (!st.alls && !vs) return '';

    // 0. Tegund með BÆÐI ónýt og ný tæki → sér setning „reyndust ónýt en ný sett í staðinn" (sjá 3b í hausnum).
    //    Þessi tæki eru dregin út úr grunnsetningunni („nema …") og „bætt við"-setningunni svo ekkert segist tvisvar.
    var stadinn = [], onyttEfir = st.onytt, nyTegEfir = st.nyTeg;
    st.onyTeg.forEach(function (o) {
      var m = 0;
      st.nyTeg.forEach(function (g) { if (g.et === o.et) m += g.n; });
      // aðeins þegar fjöldinn STEMMIR (jafn mörg ónýt og ný af sömu tegund): annars er ekki vitað hvort nýju tækin komu í stað
      // þeirra ónýtu eða bættust við — þá gildir gamla formið (nema eitt … + bætt við)
      if (m > 0 && m === o.n) stadinn.push({ et: o.et, k: o.n, m: m });
    });
    if (stadinn.length) {
      onyttEfir = st.onytt - stadinn.reduce(function (a, x) { return a + x.k; }, 0);
      nyTegEfir = st.nyTeg.filter(function (g) { return !stadinn.some(function (x) { return x.et === g.et; }); });
    }

    // 1. Grunnsetningin. Sé ALLT endurhlaðið fellur það inn í hana
    //    („yfirfarin, endurhlaðin og vottuð í lagi") — annars kemur hleðslan
    //    sem sér setning á eftir. Ónýtt skeytist inn í grunnsetninguna
    //    („nema eitt sem var dæmt ónýtt"), fær ALDREI sér setningu.
    // Heildin = yfirferð + hleðsla: hlaðið tæki er líka yfirfarið. Fjöldinn er nefndur svo skýrslan segi nákvæmlega hvað var gert.
    var heild = st.yfir + st.hled;
    var grunn = '';
    if (st.yfir > 0) grunn = heild === 1
      ? 'Eitt slökkvitæki yfirfarið og vottað í lagi'
      : 'Öll ' + heild + ' slökkvitæki yfirfarin og vottuð í lagi';
    else if (st.hled > 0) grunn = heild === 1
      ? 'Eitt slökkvitæki yfirfarið, endurhlaðið (skipt um innihald) og vottað í lagi'
      : 'Öll ' + heild + ' slökkvitæki yfirfarin, endurhlaðin (skipt um innihald) og vottuð í lagi';
    if (grunn) {
      if (onyttEfir > 0) grunn += onyttEfir === 1
        ? ' nema eitt sem var dæmt ónýtt'
        : ' nema ' + hk(onyttEfir) + ' sem voru dæmd ónýt';
      s.push(grunn + '.');
    } else if (onyttEfir > 0) {
      // Jaðartilvik: ekkert yfirfarið/hlaðið, bara ónýtt.
      s.push(onyttEfir === 1
        ? 'Eitt slökkvitæki var dæmt ónýtt og tekið úr notkun.'
        : cap(hk(onyttEfir)) + ' slökkvitæki dæmd ónýt og tekin úr notkun.');
    }

    // 2. Endurhleðsla að hluta — sér setning með vottun (einfaldasta
    //    húsmálsformið: „Fjögur slökkvitæki endurhlaðin og vottuð í lagi.").
    if (st.yfir > 0 && st.hled > 0) s.push(st.hled === 1
      ? 'Eitt þeirra endurhlaðið (skipt um innihald) og vottað í lagi.'
      : cap(hk(st.hled)) + ' þeirra endurhlaðin (skipt um innihald) og vottuð í lagi.');

    // 3a. Ónýtt og nýtt í staðinn (16.12.2026): „3 léttvatnstæki reyndust ónýt en 3 ný léttvatnstæki sett í staðinn."
    stadinn.forEach(function (x) {
      var onytt = x.k === 1 ? 'Eitt ' + x.et + ' reyndist ónýtt' : x.k + ' ' + x.et + ' reyndust ónýt';
      var nytt = x.m === 1 ? 'eitt nýtt ' + x.et : x.m + ' ný ' + x.et;
      s.push(onytt + ' en ' + nytt + ' sett í staðinn.');
    });

    // 3. Ný tæki í þágufalli, nefnd eftir tegund og stærð (sjá nyttHeiti).
    if (nyTegEfir.length) s.push(cap(upptalning(nyTegEfir, function (g) {
      var sz = g.staerd ? g.staerd + ' ' : '';
      return g.n === 1 ? 'einu nýju ' + sz + g.et : g.n + ' nýjum ' + sz + g.ft;
    })) + ' bætt við.');

    // 4. Reykskynjarar — sér lína í húsmálinu, rafhlöðuskipti eru hluti af
    //    árlegri þjónustu. Aðeins skynjarar sem voru þjónustaðir; nýir skynjarar
    //    fá sína setningu á eftir (þeir voru settir upp, ekki hljóðprófaðir).
    if (st.skynj > 0) s.push(st.skynj === 1
      ? 'Reykskynjari hljóðprófaður og skipt um rafhlöður.'
      : 'Reykskynjarar hljóðprófaðir og skipt um rafhlöður.');
    if (st.nySkynj > 0) s.push(cap(upptalning(st.nySkynjTeg, function (g) {
      return g.n === 1 ? 'einum nýjum ' + g.lo + 'reykskynjara' : g.n + ' nýjum ' + g.lo + 'reykskynjurum';
    })) + ' bætt við.');

    // 4b. V-skilti á reikningnum → sjálfvirk setning (16.12.2026, Agnar).
    if (vs) s.push('Slökkvitækja V skilti fest upp fyrir ofan slökkvitæki.');

    var txt = s.join(' ');

    // 5.+6. Stútskipti og slöngu-línan — SÉR LÍNA neðst, alltaf síðast.
    // Brunaslöngu-VOTTUN má ALDREI leiðast af tækjalistanum (Agnar + húsmál,
    // Blikkhellu-gildran: „…og ein þeirra lekur"). Sjálfvirki textinn segir aðeins
    // að slöngurnar hafi verið PRÓFAÐAR (verkið sem var unnið) — niðurstöðuna
    // („og vottaðar í lagi" EÐA leka-athugasemd) skrifar maður handvirkt.
    var slongur = [];
    if (nHaus > 0) slongur.push(nHaus === 1
      ? 'Skipt um stút á einni brunaslöngu.'
      : 'Skipt um stúta á ' + nHaus + ' brunaslöngum.');
    if (st.slanga > 0) slongur.push(st.slanga === 1
      ? 'Brunaslanga prófuð á fullum þrýstingi.'
      : 'Brunaslöngur prófaðar á fullum þrýstingi.');
    if (slongur.length) txt = (txt ? txt + '\n' : '') + slongur.join(' ');

    return txt;
  }

  function fylla(coId, yfirskrifa) {
    var ta = document.getElementById('_ctc-notes-ta');
    if (!ta) { console.log(TAG, 'reiturinn ekki á skjánum'); return false; }
    if (!yfirskrifa && (ta.value || '').trim()) { console.log(TAG, 'reitur ekki tómur — snerti ekki'); return false; }
    var txt = smida(coId);
    if (!txt) { console.log(TAG, 'ekkert að skrifa (engin tæki/val)'); return false; }
    ta.value = txt;
    // Vista gegnum SAMA veg og reiturinn sjálfur — annars glatast textinn við
    // endurhleðslu því 129 les úr tripState, ekki úr DOM-inu.
    var st = loadTrip(coId); st.notes = txt; st.notesAuto = txt; saveTrip(coId, st);
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    ta.dispatchEvent(new Event('change', { bubbles: true }));
    console.log(TAG, 'texti settur:', txt);
    return true;
  }

  /* ✨-takki í hausnum á reitnum — handvirkt endurgera, og LEIÐIN að eldri
     úttektum: sjálfvirka fyllingin gerist bara í því augnabliki sem listinn er
     staðfestur, svo skýrsla sem var gerð áður en þetta kom (eða þar sem reitnum
     var lokað tómum) fær textann hér. Yfirskrift krefst staðfestingar — sjálf-
     virka leiðin snertir aldrei texta sem er fyrir, og það á ekki að breytast
     þótt takkinn geti það þegar MAÐUR biður um það. */
  function currentCoId() {
    var main = document.getElementById('companies-main');
    if (!main) return 0;
    var el = main.querySelector('[data-co-id]:not(._cat-section)');
    var v = el && el.getAttribute('data-co-id');
    return (v && /^\d+$/.test(v)) ? +v : 0;
  }

  /* ÚRELTUR TEXTI (verkefnalisti 4831174d): textinn er skrifaður þegar listinn er
     staðfestur, en tækjastaða breytist stundum eftir það („Fjögur tæki fengu
     hleðslu" stóð eftir að duftið fór á yfirferð). Við vistum ÞANN texta sem
     við sjálf sömdum (trip.notesAuto). Er reiturinn enn NÁKVÆMLEGA sá texti en
     tækjalistinn myndi nú gefa annan → gulur rammi + lína undir reitnum með
     takka. Handskrifaður/breyttur texti fær enga viðvörun (við vitum ekki
     hvað er rétt) og ekkert er skrifað yfir — takkinn spyr eins og áður. */
  var _uruTimer = 0;
  function athugaUrelt() {
    var ta = document.getElementById('_ctc-notes-ta');
    if (!ta || !ta.parentNode) return;
    var nu = ta.nextElementSibling;
    var lina = (nu && nu.classList && nu.classList.contains('ut-urelt')) ? nu : null;
    var urelt = false;
    var coId = currentCoId();
    if (coId) {
      var auto = String(loadTrip(coId).notesAuto || '').trim();
      if (auto && String(ta.value || '').trim() === auto) {
        var nytt = smida(coId);
        urelt = !!nytt && nytt.trim() !== auto;
      }
    }
    if (urelt && !lina) {
      if (!document.getElementById('ut-urelt-css')) {
        var css = document.createElement('style');
        css.id = 'ut-urelt-css';
        css.textContent = '#_ctc-notes-ta.ut-urelt-ta{border-color:#d97706!important;background:#fffbeb!important}' +
          '.ut-urelt{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:4px;font-size:12px;color:#92400e}';
        document.head.appendChild(css);
      }
      var d = document.createElement('div');
      d.className = 'ut-urelt';
      d.innerHTML = '<span>⚠ Stöður tækja hafa breyst síðan textinn var skrifaður.</span>' +
        '<button type="button" class="ut-txtgen" style="padding:2px 9px;border:1px solid #d97706;border-radius:99px;' +
        'background:#fff;color:#92400e;font:inherit;font-size:11.5px;font-weight:700;cursor:pointer">↻ Uppfæra textann</button>';
      ta.insertAdjacentElement('afterend', d);
      ta.classList.add('ut-urelt-ta');
    } else if (!urelt && lina) {
      lina.remove();
      ta.classList.remove('ut-urelt-ta');
    }
  }
  function athugaUreltSeinna(bid) {
    clearTimeout(_uruTimer);
    _uruTimer = setTimeout(athugaUrelt, bid || 400);
  }

  function haus() {
    var ta = document.getElementById('_ctc-notes-ta');
    if (!ta || !ta.parentNode) return null;
    // Hausinn er fyrsta flex-línan á undan textareanum (129 teiknar hann þar).
    var h = ta.previousElementSibling;
    return (h && h.tagName === 'DIV') ? h : null;
  }

  function settaTakka() {
    var h = haus();
    if (!h || h.querySelector('.ut-txtgen')) return;
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'ut-txtgen';
    b.textContent = '✨ Búa til texta';
    b.title = 'Semja úttektartextann út frá tækjalistanum · virkar líka á eldri úttektir';
    b.style.cssText = 'margin-left:auto;padding:3px 9px;border:1px solid var(--brd,#cbd5e1);' +
      'border-radius:99px;background:#fff;color:#334155;font:inherit;font-size:11.5px;' +
      'font-weight:700;cursor:pointer;line-height:1.5;white-space:nowrap';
    h.appendChild(b);
  }

  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('.ut-txtgen') : null;
    if (!b) return;
    e.preventDefault();
    var coId = currentCoId();
    if (!coId) { alert('Fann ekki fyrirtækið á síðunni.'); return; }
    var txt = smida(coId);
    if (!txt) { alert('Ekkert að skrifa — engin tæki á listanum.'); return; }
    var ta = document.getElementById('_ctc-notes-ta');
    var fyrir = ta && (ta.value || '').trim();
    if (fyrir && fyrir !== txt &&
        !confirm('Skrifa yfir textann sem er í reitnum?\n\nNýr texti:\n' + txt)) return;
    if (fylla(coId, true)) {
      var gamalt = b.textContent;
      b.textContent = '✓ Texti settur';
      setTimeout(function () { b.textContent = gamalt; }, 1600);
      athugaUreltSeinna(60);
    }
  }, false);

  // 129 endurteiknar `notesBox.innerHTML` í hvert sinn sem kostnaður er
  // endurreiknaður — takkinn hverfur þá með. Því er hann settur aftur inn við
  // hverja breytingu á fyrirtækjasvæðinu (sama mynstur og 131 notar).
  (function fylgjast() {
    var main = document.getElementById('companies-main');
    if (!main) { setTimeout(fylgjast, 800); return; }
    var t = 0;
    new MutationObserver(function () {
      clearTimeout(t);
      t = setTimeout(settaTakka, 80);
      athugaUreltSeinna(400);
    }).observe(main, { childList: true, subtree: true });
    settaTakka();
  })();

  // „✅ Staðfesta lista" (patch 224 `.ut-listlock`). Aðeins þegar hann LÆSIR
  // (staðfestir) — afhök á ekki að hreyfa við textanum. Capture-fasi + smá bið
  // svo 224 sé búinn að skrifa lásinn áður en við lesum hann.
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('.ut-listlock') : null;
    if (!b) return;
    var coId = +b.dataset.co;
    if (!coId) return;
    setTimeout(function () {
      var laest = false;
      try { laest = localStorage.getItem('sk_ut_lock_' + coId) === '1'; } catch (_) {}
      if (laest) { fylla(coId); athugaUreltSeinna(60); }
    }, 150);
  }, true);

  // Handvirkt fyrir prófanir: Uttektartexti.forskoda(coId) skilar textanum án
  // þess að skrifa neitt; .fylla(coId) skrifar (virðir tóma-reit regluna).
  window.Uttektartexti = { forskoda: smida, fylla: fylla, skanna: skanna, hausar: hausar, takki: settaTakka, urelt: athugaUrelt };
  console.log(TAG, 'hlaðinn');
})();
