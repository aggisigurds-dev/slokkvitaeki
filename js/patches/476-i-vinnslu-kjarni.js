/* 476-i-vinnslu-kjarni.js — EIN regla um „í vinnslu", lesin alls staðar.
 *
 * 21.10.2026 — Agnar: „þetta á allt að fylgjast saman… Á verkstæði · í vinnslu
 * í ársskoðun · í vinnslu takkinn í company profile · á þjónustuverkstæði" og
 * „setja vörð sem passar að fjöldinn á hverjum stað sé sá sami".
 *
 * ÞAÐ SEM VAR AÐ: reglan var SKRIFUÐ UPP AFTUR á hverjum stað — 190 (borðið),
 * 304 (Fjármála-yfirlitið), 153 (flagan, sían og stöðupillan) og 165 (takkinn á
 * prófílnum). Fjórar skrár, sjö eintök, og þau voru þegar farin að reka í
 * sundur. Skráð dæmi í 304 frá 16.10.2026: „Afmerkja" á borðinu setur
 * `sv_force_unstarted`, en Fjármála-yfirlitið vissi ekki af því og taldi
 * 270.710 kr sem borðið sýndi ekki. Það var ekki villa í einu eintaki — það var
 * afleiðing þess að eintökin voru mörg. Nýtt skilyrði mun alltaf gleymast í
 * a.m.k. einu þeirra.
 *
 * REGLAN (eini staðurinn sem hún stendur á):
 *
 *   í vinnslu  =  ekki afmerkt handvirkt
 *                 OG ( úttekt hafin á árinu
 *                      EÐA óklárað úttektardrög vistuð
 *                      EÐA tæki félagsins er á verkstæðinu hjá okkur
 *                      EÐA tæki var sótt af verkstæðinu og reikningurinn er eftir )
 *
 * SÓTT ER EKKI LOKIÐ (Agnar 23.12.2026: „þegar ég skrái það sótt þá dettur það úr vinnslu, þó verkið sé ekki búið að
 * klára að senda reikning fyrir"). Félagið hékk í vinnslu AÐEINS á stöðunni 'loaned', svo um leið og síðasta tækið var
 * sótt stóð það aftur „Á eftir" (Stigahlíð 26: 4 hlaðin tæki sótt, enginn reikningur). Nú tekur afhendingin sjálf við:
 * `uttaeki_sott_log` (269 skrifar hana við hvert „Sækja") heldur félaginu þar til ár afhendingarinnar er lokað eða
 * reikningsskref þess er grænt. LEITT, EKKI SKRIFAÐ, af sömu ástæðu og áður: `field_inspected_year` er lesið sem
 * „úttekt búin" á borðinu (190 effSteps) og tæki sem fór heim segir ekkert um hana. „Afturkalla" slekkur því sjálft.
 * Mælt 23.12.2026: 17 félög hafa sótt tæki; 16 voru þegar lokuð eða merkt, reglan bætir aðeins við því sem datt út.
 *
 * „Tæki á verkstæðinu" er með af ásettu ráði, líka þótt árið sé merkt búið
 * (Agnar 21.10: „when It sækja inn úr fyrirtæki the company goes into í Vinnslu
 * as well"). Verkinu er ekki lokið meðan við geymum búnaðinn þeirra. MÆLT
 * 21.10.2026: það eru 4 félög — Bílasprautun Íslands, Heimaleiga Dalbrekka 4-6,
 * Álfaskeiði 86-88 og Japanskar vélar. Þau færast úr „Búin í ár" yfir í „Í
 * vinnslu". Árslásinn og reikningsstaðan hreyfast EKKI: þetta fall LES aðeins,
 * það skrifar hvorki `last_year_inspected` né `field_inspected_year`.
 *
 * ÞEGAR TEKIÐ ER ÚR VINNSLU stendur `astaedur()` eftir sem listi yfir það sem
 * heldur félaginu opnu — með hlekk á staðinn þar sem hægt er að laga það. Standi
 * tæki á verkstæðinu býður `spyrjaAdurEnTekidAf()` að merkja þau sótt í leiðinni
 * (Agnar 21.10: „Á að merkja tækin sem voru á verkstæði sem sótt og sett á sinn
 * stað"), svo ástæðan hverfi í stað þess að vera rifist um hana.
 */
(function () {
  'use strict';
  if (window.IVinnslu) return;

  var LYKILL = 'arsskodun_customers';

  function ar() {
    try { if (window.ArsWorkflow && ArsWorkflow.curYear) return ArsWorkflow.curYear; } catch (_) {}
    return new Date().getFullYear();
  }
  function ars(coId) {
    try {
      if (!window.AppSettings || !AppSettings.path) return null;
      return (AppSettings.path(LYKILL) || {})[String(coId)] || {};
    } catch (_) { return null; }
  }

  /* ── Tæki á verkstæðinu — EIN fyrirspurn yfir allt, ekki ein á hvert félag ──
   * 165 á `taekiAVerkstaedi(coId)`, en það svarar já/nei fyrir eitt félag með
   * `limit(1)`. Listasíður þurfa fjöldann fyrir hundruð félaga; hér er hann
   * sóttur í einu lagi og geymdur. Blaðsíður þótt mengið sé lítið (13 raðir á 7
   * félögum, mælt 21.10.2026) — PostgREST klippir þegjandi við 1000.
   */
  var _verkst = null;        // Map<String(coId), fjöldi> — null = ekki sótt enn
  var _skilad = null;        // { felag: Map<coId,[{at,ar}]>, taeki: Map<uid,{at,dags,sc}> } — null = ekki sótt enn
  var _sottAt = 0, _iGangi = null, _aftur = null, _fingrafar = null;
  var FERSKT_MS = 60 * 1000;

  /* Afhent af verkstæðinu og ekki afturkallað (269). Frá ársbyrjun í fyrra, svo tæki sem var sótt á Þorláksmessu detti
   * ekki úr vinnslu um áramótin. Félagið er lesið af tækinu sjálfu, ekki nafninu í skránni. */
  async function saekjaSkilad(sb) {
    var fra = (new Date().getFullYear() - 1) + '-01-01';
    var rows = await DB.fetchAll(function (from, to) {
      return sb.from('uttaeki_sott_log').select('id,uttaeki_id,sott_at,adur,eftir,uttaeki(fyrirtaeki_id)')
        .is('afturkallad_at', null).gte('sott_at', fra).order('id').range(from, to);
    });
    var f = new Map(), t = new Map();
    (rows || []).forEach(function (r) {
      var at = String(r.sott_at || ''), dags = String((r.eftir && r.eftir.last_insp) || at).slice(0, 10);
      t.set(String(r.uttaeki_id), { at: at, dags: dags, sc: (r.adur && r.adur.service_choice) || '' });   // nýjasta ræður
      var co = r.uttaeki && r.uttaeki.fyrirtaeki_id;
      if (co == null) return;
      var k = String(co);
      if (!f.has(k)) f.set(k, []);
      f.get(k).push({ at: at, ar: +at.slice(0, 4) || 0 });
    });
    return { felag: f, taeki: t, merki: (rows || []).map(function (r) { return r.id; }).join(',') };
  }

  function hlada(force) {
    /* Þvinguð sókn á meðan önnur er á lofti: sú á lofti getur hafa lesið FYRIR skriftina sem kallaði á þetta. Bíða og
     * sækja einu sinni enn; margir kallarar deila þeirri einu. */
    if (_iGangi) {
      if (!force) return _iGangi;
      if (!_aftur) _aftur = _iGangi.then(function () { _aftur = null; return hlada(true); });
      return _aftur;
    }
    if (!force && _verkst && Date.now() - _sottAt < FERSKT_MS) return Promise.resolve(_verkst);
    _iGangi = (async function () {
      try {
        var sb = window.DB && DB.sb; if (!sb) return _verkst;
        var rows = await DB.fetchAll(function (from, to) {
          return sb.from('uttaeki').select('fyrirtaeki_id').eq('status', 'loaned')
            .not('fyrirtaeki_id', 'is', null).order('id').range(from, to);
        });
        var m = new Map();
        (rows || []).forEach(function (u) {
          var k = String(u.fyrirtaeki_id);
          if (!k || k === 'null' || k === 'undefined') return;
          m.set(k, (m.get(k) || 0) + 1);
        });
        // Bregðist seinni sóknin stendur fyrra svar hennar — hin talan á ekki að líða fyrir það.
        try { _skilad = await saekjaSkilad(sb); } catch (_) { try { console.warn('[476] afhent tæki ekki lesin', _); } catch (__) {} }
        /* Aðeins tilkynnt þegar mengið BREYTTIST. Óskilyrt tilkynning myndi vekja
         * endurteikningu á hverri mínútu og það er einmitt hoppið sem reglan um
         * stöðugt viðmót bannar. */
        var adur = _fingrafar;
        _fingrafar = Array.from(m.entries()).sort().map(function (p) { return p[0] + ':' + p[1]; }).join(',') + '|' + ((_skilad && _skilad.merki) || '');
        _verkst = m; _sottAt = Date.now();
        if (adur !== _fingrafar) { try { window.dispatchEvent(new CustomEvent('ivinnslu:breytt')); } catch (_) {} }
      } catch (_) {
        /* Sóknarvilla skilur `_verkst` eftir eins og það var. Tómt svar er ekki
         * staðreynd: hefðum við sett tómt kort hér myndi hvert einasta félag
         * segja „0 á verkstæði" og vísirinn slokkna á röngum forsendum. */
      } finally { _iGangi = null; }
      return _verkst;
    })();
    return _iGangi;
  }
  // Fjöldi óskilaðra tækja. 0 þegar mengið er ósótt — kallandi sem þarf að vita
  // muninn spyr `verkstaediVitad()`.
  function verkstaedi(coId) {
    if (!_verkst || !coId) return 0;
    return _verkst.get(String(coId)) || 0;
  }
  function verkstaediVitad() { return !!_verkst; }
  /* 23.12.2026: `gleyma` núllaði kortið og ENGINN sótti það aftur fyrr en einhver listi teiknaði sig. Á meðan svaraði
   * verkstaedi() 0 um öll félög, svo vísirinn á prófílnum slokknaði við hverja breytingu á verkstæðinu. Nú stendur gamla
   * svarið þar til nýtt er komið, og það er sótt strax. */
  function gleyma() { _sottAt = 0; hlada(true); }

  /* Tæki sem voru sótt og enginn reikningur kominn fyrir. Miðað er við ÁR AFHENDINGARINNAR, ekki daginn í dag: annars
   * kviknuðu öll félög síðasta árs aftur 1. janúar. -1 = handvirkt slökkt (153/165) og er virt. */
  function skilad(coId, a) {
    if (!_skilad || !coId) return 0;
    a = a || ars(coId) || {};
    if (+a.field_inspected_year === -1) return 0;
    return (_skilad.felag.get(String(coId)) || []).filter(function (r) { return !rukkad(a, r.ar); }).length;
  }
  // Árinu sem afhent var á er lokað eða reikningur þess kominn.
  function rukkad(a, arid) { return +a.last_year_inspected >= arid || (a['steps_' + arid] || {}).reikningur === true; }
  // Síðasta afhending tækis: { at, dags, sc } eða null. 224 les hana svo röðin segi hvað var gert (Hlaðið / Yfirfarið / Nýtt).
  function skiladTaeki(uid) { return (_skilad && _skilad.taeki.get(String(uid))) || null; }
  function skiladVitad() { return !!_skilad; }

  /* ÓNÝTT TÆKI SEM VAR SÓTT RUKKAST Á YFIRFERÐARVERÐI (Agnar 23.12.2026: „Já, rukka yfirferð"; sama regla og í ársskoðun frá
   * 28.09.2026: „vinnan var unnin"). 269 setur status='onytt' við afhendingu, svo tækið fer úr tækjaskránni, og þar með hvarf
   * það líka af kostnaðinum. Hér er spurt: á þetta tæki heima á reikningi félagsins? Já, út afhendingarárið (spjaldið sýnir þá
   * sömu tölu fyrir og eftir reikning, eins og um önnur tæki) og áfram þar til reikningur þess árs er kominn. Tæki sem er ónýtt
   * af öðrum ástæðum (engin afhending) á aldrei við. Fjöldi tækja breytist EKKI neins staðar: tækið er farið. */
  function onyttAfhent(u) {
    if (!u || !/^(onytt|ónýtt)$/i.test(String(u.status || ''))) return false;
    var s = skiladTaeki(u.id);
    if (!s || s.sc !== 'onytt') return false;
    var arid = +s.at.slice(0, 4) || 0;
    return arid === new Date().getFullYear() || !rukkad(ars(u.fyrirtaeki_id) || {}, arid);
  }

  function drog(coId) {
    try { return !!(window.SavedReports && SavedReports.has && SavedReports.has(coId)); } catch (_) { return false; }
  }
  // Árið sem drögin voru síðast vistuð á (228), ekki árið í dag: annars færu öll lokuð félög síðasta árs aftur í vinnslu 1. janúar.
  function drogAr(coId) {
    try { var s = SavedReports.summary(coId); if (s && s.ts) return Math.min(new Date(s.ts).getUTCFullYear(), ar()); } catch (_) {}
    return ar();
  }
  function buid(coId, a) {
    a = a || ars(coId) || {};
    return +a.last_year_inspected === ar();
  }
  /* MÆLT 21.10.2026: `&& !buid` er ekki skraut. Án þess töldust 52 félög í vinnslu
   * í stað 25 — 27 þeirra voru fullkláruð og rukkuð. Ástæðan er að 266 stimplar
   * `field_inspected_year = curYear` þegar skýrsla eða reikningur er merktur, og
   * sá stimpill stendur eftir sem leifar þegar árinu er lokað. Flaggið eitt og sér
   * segir því ekki „í vinnslu" — það segir „úttekt var hafin á þessu ári".
   * Verkstæðið og lifandi drögin ganga hins vegar FRAMAR lokuðu ári viljandi:
   * verkinu er ekki lokið meðan við geymum búnaðinn þeirra. */
  /* ÁRAMÓT (24.12.2026): úttekt sem hófst í fyrra og er hvorki lokað né rukkuð er enn óklárað verk 1. janúar. Áður var aðeins borið
   * við líðandi ár, svo hafnar úttektir hefðu horfið af listanum yfir nótt og reikningurinn gleymst. Skilar árinu sem hófst, annars 0.
   * 266 og 190 loka verkinu á ÞETTA ár: annars yrði heimsókn frá 2026, rukkuð í janúar, stimpluð 2027 og staðurinn félli úr „eftir" allt árið. */
  function hafidAr(coId, a) {
    a = a || ars(coId) || {};
    var y = +a.field_inspected_year || 0;
    if (buid(coId, a)) return 0;
    return y === ar() || (y === ar() - 1 && (+a.last_year_inspected || 0) < y) ? y : 0;
  }
  function flagg(coId, a) { return hafidAr(coId, a) > 0; }
  // Árið sem verkið tilheyrir: hafna úttektin ef hún er opin, annars líðandi ár.
  function verkAr(coId) { return hafidAr(coId) || ar(); }
  function afmerkt(coId, a) {
    a = a || ars(coId) || {};
    return !!a.sv_force_unstarted;
  }

  /* astaedur(coId) → listi yfir það sem heldur félaginu í vinnslu.
   * `eftirAf` segir hvort ástæðan standi ENN eftir að „í vinnslu" er slökkt —
   * það er nákvæmlega það sem viðvörunin á að telja upp. */
  function astaedur(coId) {
    if (!coId) return [];
    var a = ars(coId) || {};
    if (afmerkt(coId, a)) return [];
    var out = [];
    if (flagg(coId, a)) {
      out.push({ lykill: 'flagg', texti: hafidAr(coId, a) === ar() ? 'Úttekt hafin á árinu' : 'Úttekt hafin ' + hafidAr(coId, a) + ', ekki lokið', eftirAf: false,
        hlekkur: '#arsskodun', hlekkTexti: 'Ársskoðun' });
    }
    var n = verkstaedi(coId);
    if (n > 0) {
      out.push({ lykill: 'verkstaedi', eftirAf: true,
        texti: n + (n === 1 ? ' tæki er' : ' tæki eru') + ' á verkstæðinu hjá okkur',
        hlekkur: '#verkstaedi', hlekkTexti: 'Opna Verkstæði', fjoldi: n });
    }
    var sk = skilad(coId, a);
    if (sk > 0) {
      out.push({ lykill: 'skilad', eftirAf: false, fjoldi: sk,
        texti: sk + ' tæki sótt af verkstæðinu — reikningur eftir',
        hlekkur: '#company/' + coId, hlekkTexti: 'Opna fyrirtækið' });
    }
    /* 19.12.2026 (Agnar: „ef við erum búin að klára heimsókn og senda reikning, þá á það að detta úr Þjónustuverkstæði"):
     * vistuð drög héldu félagi í vinnslu þótt árið væri lokað MEÐ reikningi (Slippurinn RVK: öll fjögur skref græn, reikningur
     * kominn, drög eftir í skýinu). Nú heldur drögin félaginu aðeins þegar ekki er bæði lokað ár og reikningsskref græn.
     * Verkstæðið heldur áfram að ganga framar — tæki hjá okkur er óklárað verk. */
    var da = drogAr(coId);
    var lokidMedReikningi = +a.last_year_inspected >= da && ((a['steps_' + da] || {}).reikningur === true || (a['steps_' + ar()] || {}).reikningur === true);
    if (drog(coId) && !lokidMedReikningi) {
      out.push({ lykill: 'drog', texti: 'Óklárað úttekt vistuð', eftirAf: true,
        hlekkur: '#company/' + coId, hlekkTexti: 'Opna fyrirtækið' });
    }
    return out;
  }
  function er(coId) { return astaedur(coId).length > 0; }
  // Ástæður sem standa eftir þótt flaggið sé slökkt.
  function bond(coId) { return astaedur(coId).filter(function (x) { return x.eftirAf; }); }

  /* ── Viðvörunin ──────────────────────────────────────────────────────────
   * Agnar 21.10: „perhaps only show a small warning and ask „Á að merkja tækin
   * sem voru á verkstæði sem sótt og sett á sinn stað" then mark it as picked up
   * in the Verkstæði automatically".
   *
   * Þess vegna er þetta EKKI hindrun. Standi ekkert eftir gengur aðgerðin þegjandi
   * í gegn. Standi tæki eftir er boðið að ljúka þeim í leiðinni — um sömu leið og
   * „Sækja"-takkinn á Verkstæðinu fer (269 `close`), svo þjónustan skráist á tækið,
   * next_insp færist fram og afturköllun sé möguleg. Enginn nýr skrifstaður.
   *
   * Skilar: true = halda áfram með að taka úr vinnslu, false = hætta við.
   */
  async function spyrjaAdurEnTekidAf(coId) {
    var b = bond(coId);
    if (!b.length) return true;
    var verk = b.find(function (x) { return x.lykill === 'verkstaedi'; });
    var hinir = b.filter(function (x) { return x.lykill !== 'verkstaedi'; });

    if (verk) {
      var sp = 'Taka úr vinnslu — en ' + verk.texti + '.\n\n' +
               'Á að merkja tækin sem voru á verkstæði sem sótt og sett á sinn stað?';
      var ja = false;
      try {
        ja = (window.Confirm && Confirm.show)
          ? await Confirm.show(sp, { okText: 'Já, merkja sótt', cancelText: 'Nei, skilja eftir' })
          : window.confirm(sp);
      } catch (_) { ja = false; }
      if (ja) {
        var fjoldi = 0;
        try {
          if (window.VkLoaned && VkLoaned.sottFyrirFelag) fjoldi = await VkLoaned.sottFyrirFelag(coId);
        } catch (_) { fjoldi = -1; }
        gleyma(); await hlada(true);
        if (window.Toast && Toast.show) {
          // Aldrei „búið" nema það sé satt: -1 = kallið sprakk, 0 = ekkert fannst.
          Toast.show(fjoldi > 0 ? ('🚚 ' + fjoldi + (fjoldi === 1 ? ' tæki merkt sótt' : ' tæki merkt sótt'))
            : fjoldi === 0 ? '⚠ Ekkert tæki fannst til að merkja — staðan stendur óbreytt'
            : '⚠ Merkingin mistókst — tækin standa áfram á verkstæðinu');
        }
      }
    }
    if (hinir.length && window.Toast && Toast.show) {
      Toast.show('Stendur enn eftir: ' + hinir.map(function (x) { return x.texti; }).join(' · '));
    }
    return true;
  }

  window.IVinnslu = {
    curYear: ar,
    hlada: hlada,
    gleyma: gleyma,
    verkstaedi: verkstaedi,
    verkstaediVitad: verkstaediVitad,
    skilad: skilad,
    skiladTaeki: skiladTaeki,
    skiladVitad: skiladVitad,
    onyttAfhent: onyttAfhent,
    er: er,
    astaedur: astaedur,
    bond: bond,
    hafidAr: hafidAr,
    verkAr: verkAr,
    spyrjaAdurEnTekidAf: spyrjaAdurEnTekidAf
  };
  /* ── Mengið sótt STRAX, ekki við fyrstu teikningu ────────────────────────
   * MÆLT 21.10.2026: án þessa sagði Ársskoðun 30 og ÞjónustuVerkstæðið 32 á sama
   * augnabliki. Hvorugt var rangt reiknað — kortið var einfaldlega ekki komið
   * þegar Ársskoðun taldi, svo tvö félög með tæki á verkstæðinu vantaði. Vörður
   * sem krefst þess að tölurnar stemmi er marklaus ef önnur þeirra telur á undan
   * gögnunum. Sóknin er ein og hún kemur á undan fyrstu teikningu í nær öllum
   * tilvikum; berist svarið samt seinna vekur `ivinnslu:breytt` teikninguna. */
  (function raesa(reynt) {
    if (window.DB && DB.sb) { hlada(); return; }
    if ((reynt || 0) > 40) return;            // ~28 s og svo hættum við — engin endalaus lykkja
    setTimeout(function () { raesa((reynt || 0) + 1); }, 700);
  })(0);

  window.addEventListener('ivinnslu:breytt', function () {
    // Aðeins sýnin sem er OPIN er teiknuð aftur — hinar lesa nýja gildið hvort eð er
    // næst þegar þær teikna, og óumbeðin teikning á falinni síðu er bara vinna.
    try {
      var v = document.getElementById('view-thjonustu-verkstaedi');
      if (v && v.classList.contains('active') && window.ThjonustuVerkstaedi) ThjonustuVerkstaedi.render();
    } catch (_) {}
    try {
      var a = document.getElementById('view-arsskodun');
      if (a && a.classList.contains('active') && window.Arsskodun && Arsskodun.render) Arsskodun.render();
    } catch (_) {}
  });

  console.log('[patch-476] IVinnslu — ein regla um „í vinnslu" installed');
})();
