/* === 312 CANON STAÐUR — EIN uppspretta skoðunarmánaðar + tækjafjölda === */
/*
  29.11.2026 (Agnar, fullnaðarheimild „koma þessu í lag"): les nú `v_stadur_stada` í stað `v_stadur_yfirlit`.
  v_stadur_stada er EIN röð per lifandi stað með mánuðinum OG heimild hans (handvirkt > blob > skýrsla >
  reikningur; tæki aldrei), ári skýrslu/reiknings, tækjafjölda (sama formúla og áður), brunakerfi, samningi,
  gátt, samskiptum og lista ósamræmis (`osamraemi`). Sömu reglu lesa nú 153 (Ársskoðun), 199 (prófíll) og
  gáttin (v_next_inspection er endurskilgreint ofan á sama view) — áður átti hver sína keðju og 238 af 644
  stöðum í þjónustu sýndu ólíkan mánuð eftir síðu. Gömlu lyklarnir (inspect_month, report_year,
  invoice_year, taeki_count, count_source) eru áfram á hverri röð svo kallendur breytast ekki.
  Skilgreining: brunaholf/sql/2026-11-29_stadur_stada.sql · lagfæringarlistinn: v_stadur_osamraemi.

  Agnar, mikilvægasta reglan: „verður alllt að reiknast og syncast saman og taka
  gögn af sama stað." Þessi skrá ER sá staður fyrir SKOÐUNARMÁNUÐ og TÆKJAFJÖLDA
  hvers fyrirtækis/staðar.

  Les DB-viewið `v_stadur_yfirlit` (ein röð per fyrirtaeki_id) EINU SINNI og deilir
  með ÖLLUM flötum sem sýna „næstu skoðun" á fyrirtækis-/staðar-stigi:
    · 175 Rekstrarfélög        · 185 Í þjónustu (yfirlit)
    · companieslist (Öll fyrirtæki)  · 89 mánaðar-röð (hvaða mánuð fyrirtæki lendir í)
    · 77 gjaldfallið (hópað á fyrirtæki)

  GUIDE RULE (Agnar): „virk tæki hafa enga þýðingu. eru bara tómar dauðar tölur.
  skýrsla og invoice ráða alltaf." Þess vegna:
    · SKOÐUNARMÁNUÐUR kemur AÐEINS úr skýrslu/reikningi (inspect_month + report/
      invoice-ár úr v_stadur_yfirlit). Enginn slíkur → ÓÞEKKT (null). ALDREI
      nafna-strengs-dagsetning úr uttaeki.next_insp (t.d. janúar hjá Arnarhvoli).
    · TÆKJAFJÖLDI kemur úr skýrslu > reikningur > handvirkt (taeki_count). Sé hann
      ekki til → null (kallandi má þá halda sínu fyrra best-giski, en ALDREI falsa 0).

  Öryggismál: rangur mánuður = gleymd skoðun = brunahætta. Þess vegna er þetta
  einn staður, prófaður, frekar en sama formúlan afrituð í 5 skrár þar sem hún
  rekur í sundur.

  Notkun (kallandi bíður eftir ready() í async-innkomu, les svo samstillt):
      await window.CanonStadur.ready();
      var d = CanonStadur.nextDateOf(co.id);   // 'YYYY-MM-01' eða null
      var n = CanonStadur.countOf(co.id);       // tala eða null
*/
(function(){ 'use strict';
  var _map = null;   // { <fyrirtaeki_id>: row }
  var _p = null;     // in-flight load promise
  var _at = 0;       // tími síðustu VELHEPPNUÐU hleðslu (ms)
  var TTL = 60000;   // endurles eftir 60 s

  function _sb(){ return (window.DB && DB.sb) || window.__vdaSB || null; }

  // 2026-09-14: ready() var kallað í ræsingu ÁÐUR en DB.init (á DOMContentLoaded) bjó til
  // Supabase-biðlarann. _load skilaði þá {} án þess að spyrja viewið → falskt
  // canon_stadur_empty (987 raðir 24.08–14.09 á meðan viewið hafði 1179 raðir; edge_logs sýna
  // skráninguna á undan fyrsta GET) og kallendur (t.d. 89) fengu tómt kort. Nú er beðið eftir
  // biðlaranum. Komi hann ekki innan WAIT_SB_MS er það raunveruleg bilun → load_failed.
  var WAIT_SB_MS = 20000;
  function _waitSb(){
    return new Promise(function(resolve){
      var t0 = Date.now();
      (function tick(){
        var S = _sb();
        if(S) return resolve(S);
        if(Date.now() - t0 >= WAIT_SB_MS) return resolve(null);
        setTimeout(tick, 100);
      })();
    });
  }

  // Kastar við villu — ready() skráir canon_stadur_load_failed og heldur fyrra korti.
  async function _load(){
    var SB = _sb() || await _waitSb();
    if(!SB) throw new Error('Supabase-biðlari ekki tilbúinn eftir ' + (WAIT_SB_MS/1000) + ' s');
    var cols = 'fyrirtaeki_id,er_i_thjonustu,manudur,manudur_heimild,manudur_agiskun,manudur_osammala,skyrsla_ar,reikningur_ar,skyrslufacts_ar,reikningsfacts_ar,taeki_count,count_source,osamraemi,thjonustur';
    var rows = [];
    if(window.DB && DB.fetchAll){
      rows = await DB.fetchAll(function(from,to){
        return SB.from('v_stadur_stada').select(cols).order('fyrirtaeki_id').range(from,to);
      });
    } else {
      var from = 0;
      while(true){
        var r = await SB.from('v_stadur_stada').select(cols).order('fyrirtaeki_id').range(from, from+999);
        // Villa má aldrei verða að „0 röðum" — þá sæist hún sem canon_stadur_empty.
        if(r.error) throw r.error;
        rows = rows.concat(r.data || []);
        if(!r.data || r.data.length < 1000) break;
        from += 1000; if(from > 50000) break;
      }
    }
    var m = {};
    (rows||[]).forEach(function(c){
      if(!c || c.fyrirtaeki_id == null) return;
      // Gömlu lyklarnir, svo 77/89/175/185/317/companieslist lesi áfram sömu heiti.
      c.inspect_month = (+c.manudur >= 1 && +c.manudur <= 12) ? +c.manudur : null;
      // report_year/invoice_year = facts-árin EIN (sama formúla og v_stadur_yfirlit) svo nextDateOf/yearOf breytist ekki
      // (netvörður 29.11.: víðu árin skyrsla_ar/reikningur_ar víkja á 377 stöðum í þjónustu — þau standa til hliðar fyrir nýja lesara).
      c.report_year = c.skyrslufacts_ar != null ? +c.skyrslufacts_ar : null;
      c.invoice_year = c.reikningsfacts_ar != null ? +c.reikningsfacts_ar : null;
      m[String(c.fyrirtaeki_id)] = c;
    });
    return m;
  }

  // Skilar promise sem leysist í kortið. Cache-ar VELHEPPNAÐA (non-tóma) hleðslu í
  // TTL; við tóma/villu endurles næsta kall (cache ekki eitrað).
  function ready(){
    if(_map && Object.keys(_map).length && (Date.now()-_at) < TTL) return Promise.resolve(_map);
    if(_p) return _p;
    _p = _load().then(function(m){
      _p = null;
      var n = Object.keys(m || {}).length;
      if(n){ _map = m; _at = Date.now(); }
      else { _map = _map || {}; _at = 0; }   // tómt svar skrifar ekki yfir fyrra góða kort; _at=0 → endurles næst
      // v_stadur_stada hefur alltaf raðir (>1000). 0 raðir frá lifandi biðlara = brotið view/þekja →
      // mánaðar-listinn (89) tæmist. Skrá svo það sjáist (netvordur vír 3).
      if(!n){ try{ if(window.logProblem) window.logProblem('canon_stadur_empty','v_stadur_stada skilaði 0 röðum',{severity:'error'}); }catch(_){} }
      return _map;
    }).catch(function(e){
      // 2026-08-24 (netvordur vír 3): þögult tap á canonical brunninum tæmir mánaðar-listann (89)
      // og skilar öðrum flötum í fyrra gisk — skrá í vandamála-registrið (309) svo það sjáist á
      // Kerfisheilsu í stað þess að hverfa hljóðlaust.
      console.warn('[CanonStadur] load villa', e);
      _p = null; _map = _map || {}; _at = 0;
      try{ if(window.logProblem) window.logProblem('canon_stadur_load_failed', String((e&&e.message)||e), {severity:'error'}); }catch(_){}
      return _map;
    });
    return _p;
  }

  function rowOf(id){ return (_map && id != null) ? (_map[String(id)] || null) : null; }

  // Skoðunarmánuður sem dagsetning 'YYYY-MM-01' — AÐEINS skýrsla/reikningur, annars null.
  // (Sama formúla og prófíllinn/153 byggja á: síðasta skýrslu-/reikningsár + 1.)
  function nextDateOf(id){
    var c = rowOf(id); if(!c) return null;
    var mm = +c.inspect_month || 0; if(!(mm >= 1 && mm <= 12)) return null;
    var baseY = Math.max(+c.report_year || 0, +c.invoice_year || 0);
    var yr = baseY > 0 ? baseY + 1 : new Date().getFullYear();
    return yr + '-' + ('0'+mm).slice(-2) + '-01';
  }

  function monthOf(id){ var c = rowOf(id); var mm = c ? (+c.inspect_month || 0) : 0; return (mm>=1 && mm<=12) ? mm : null; }
  function yearOf(id){ var d = nextDateOf(id); return d ? +d.slice(0,4) : null; }
  function countOf(id){ var c = rowOf(id); return (c && c.taeki_count != null) ? +c.taeki_count : null; }
  function sourceOf(id){ var c = rowOf(id); return c ? (c.count_source || null) : null; }
  // 29.11.2026: heimild mánaðarins ('handvirkt' | 'blob' | 'skyrsla' | 'reikningur' | null) og ósamræmislistinn.
  function heimildOf(id){ var c = rowOf(id); return c ? (c.manudur_heimild || null) : null; }
  function osamraemiOf(id){ var c = rowOf(id); return (c && Array.isArray(c.osamraemi)) ? c.osamraemi : []; }
  // Ágiskun: mánuðurinn, eða næsta skoðun tækjanna sé enginn mánuður til (merkt sem ágiskun, aldrei sem mánuður).
  // 09.12.2026: kerfin sem staðurinn er í þjónustu í (v_stadur_stada.thjonustur, úr töflunni thjonusta).
  // er_i_thjonustu er aðeins slökkvitæki; staður í brunakerfisþjónustu einni sýndist annars „í viðskiptum".
  function thjonusturOf(id){ var c = rowOf(id); return (c && Array.isArray(c.thjonustur)) ? c.thjonustur : null; }
  function agiskunOf(id){ var c = rowOf(id); var mm = c ? (+c.manudur_agiskun || 0) : 0; return (mm>=1 && mm<=12) ? mm : null; }

  window.CanonStadur = {
    ready: ready,
    rowOf: rowOf,
    nextDateOf: nextDateOf,
    monthOf: monthOf,
    yearOf: yearOf,
    countOf: countOf,
    sourceOf: sourceOf,
    heimildOf: heimildOf,
    osamraemiOf: osamraemiOf,
    agiskunOf: agiskunOf,
    thjonusturOf: thjonusturOf,
    invalidate: function(){ _map = null; _at = 0; }
  };
  console.log('[CanonStadur] 312 loaded — ein uppspretta skoðunarmánaðar (v_stadur_stada)');
})();
/* === END 312 CANON STAÐUR === */
