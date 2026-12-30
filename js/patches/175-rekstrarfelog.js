/* === REKSTRARFÉLÖG v1 ===
 * Adds a "Rekstrarfélög" nav tab (after Allir Viðskiptavinir) + a view that lists
 * management/parent companies that operate many buildings/húsfélög.
 *
 * - Data lives in AppSettings.rekstrarfelog (shared, server-backed, editable).
 *   Seeds once from the email-mined defaults if empty.
 * - Per firm: billing emails, building list (with kennitölur), doc counts.
 * - Each building links to its company record via Companies.openDetail(id).
 *   Live rows carry fyrirtaeki.id as co_id — one kennitala may own many
 *   independent sites (Heimaleiga, Center Hótel). NEVER match/merge by kt.
 * - Attach / view documents per firm using window.CompanyAttachments,
 *   keyed to a synthetic firm id, plus quick links to each building's own
 *   attachments.
 * Self-contained add-on — does not edit any core file.
 */
(function(){
  'use strict';
  if (window.__rekstrarfelogInstalled) return;
  window.__rekstrarfelogInstalled = true;

  // Lucide-stíl línutákn fyrir navy prófílhausinn (28.11.2026 — Agnar: útlitið of fátæklegt án tákna).
  var RFI = {
    user:'<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    phone:'<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.18 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
    mail:'<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    file:'<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z"/><path d="M14 2v6h6"/>',
    tag:'<path d="M12.59 2.59A2 2 0 0 0 11.17 2H4a2 2 0 0 0-2 2v7.17a2 2 0 0 0 .59 1.41l8.7 8.7a2.43 2.43 0 0 0 3.42 0l6.58-6.58a2.43 2.43 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".6" fill="currentColor" stroke="none"/>',
    cal:'<path d="M8 2v4M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
    monitor:'<rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8M12 17v4"/>',
    key:'<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>',
    chat:'<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z"/>',
    gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    grid:'<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
    bldg:'<path d="M3 21h18M5 21V7l8-4v18M19 21V11l-6-3"/>',
    // Pillu-tákn (30.11.2026 — Agnar valdi stíl C: hrein línutákn í stað emoji 🏢⚠🚨🚗 í kortalistanum).
    bldg2:'<rect width="16" height="20" x="4" y="2" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01"/>',
    alertt:'<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    bell:'<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>',
    car:'<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>'
  };
  function rfI(k){ return '<svg class="_rfh_i" viewBox="0 0 24 24" aria-hidden="true">'+(RFI[k]||'')+'</svg>'; }
  function rfPI(k){ return '<svg class="rf-pi" viewBox="0 0 24 24" aria-hidden="true">'+(RFI[k]||'')+'</svg>'; }

  var SEED = {"Eignaumsjón": {"domain": "eignaumsjon.is", "emails": ["gjaldkeri@eignaumsjon.is", "reikningar@eignaumsjon.is", "solrun@eignaumsjon.is"], "buildings": [{"kt": "5007070110", "nafn": "17.júní Torg 1-7, húsfélag"}, {"kt": "6407891239", "nafn": "Aflagrandi 40,húsfélag"}, {"kt": "5010891769", "nafn": "Bílskýli Dalseli 6-22"}, {"kt": "4410872769", "nafn": "Bólstaðarhlíð 40,húsfélag"}, {"kt": "4309901019", "nafn": "Dofraberg 11, húsfélag"}, {"kt": "4902120190", "nafn": "Flétturimi 10-16,húsfélag"}, {"kt": "6104932389", "nafn": "Flétturimi 16,húsfélag"}, {"kt": "6611191520", "nafn": "Hverfisgata 40, húsfélag"}, {"kt": "4702891989", "nafn": "Húsfélagið Skipholti 50b"}, {"kt": "6105140300", "nafn": "Kirkjulundur 12-14, húsfélag"}, {"kt": "4404023480", "nafn": "Kórsalir 3,húsfélag"}, {"kt": "5612090570", "nafn": "Maltakur 3,húsfélag"}, {"kt": "5009760129", "nafn": "Seljabraut 42, húsfélag"}, {"kt": "6811780159", "nafn": "Skaftahlíð 4-10,húsfélag"}, {"kt": "4406992869", "nafn": "Stigahlíð 26, húsfélag"}, {"kt": "5203240700", "nafn": "Suðurhraun 10, rekstrarfélag"}, {"kt": "4802962579", "nafn": "Sóleyjarhlíð 1, húsfélag"}, {"kt": "5204190120", "nafn": "Tangabryggja 13-15, húsfélag"}, {"kt": "6009740179", "nafn": "Tjarnarból 2, húsfélag"}, {"kt": "5710872199", "nafn": "Tjarnarból 6,húsfélag"}, {"kt": "4810741349", "nafn": "Torfufell 50, húsfélag"}, {"kt": "5606171190", "nafn": "Tungusel 1-7, húsfélag"}, {"kt": "4210081240", "nafn": "Álfaskeið 78-80, húsfélag"}, {"kt": "4409003210", "nafn": "Álfholt 2a,b,c,húsfélag"}, {"kt": "6201850439", "nafn": "Álftamýri 24-30, húsfélag"}, {"kt": "5303911089", "nafn": "Ásholt 2,húsfélag"}], "drive": "https://drive.google.com/drive/folders/15XSiBnb18k8DBFO60uGl2F6RrHWyV6B7"}, "Rekstrarumsjón": {"domain": "rekstrarumsjon.is", "emails": ["reikningar@rekstrarumsjon.is", "umsjon@rekstrarumsjon.is"], "buildings": [{"kt": "5903043440", "nafn": "Burknavellir 5, húsfélag"}, {"kt": "4309901019", "nafn": "Dofraberg 11, húsfélag"}, {"kt": "6706061980", "nafn": "Eskivellir 1, húsfélag"}, {"kt": "5312050490", "nafn": "Eskivellir 5,húsfélag"}, {"kt": "4802962579", "nafn": "Sóleyjarhlíð 1, húsfélag"}, {"kt": "4710023050", "nafn": "Álfaskeið 82-84,húsfélag"}, {"kt": "5311750859", "nafn": "Álfaskeið 98-100, húsfélag"}, {"kt": "4704868139", "nafn": "Álftahólar 4, húsfélag"}], "drive": "https://drive.google.com/drive/folders/1jswqJR8d7Veq2OBvGTmjkowlItoEgnoi"}, "Eignarekstur": {"domain": "eignarekstur.is", "emails": ["eignarekstur@eignarekstur.is", "reikningar@eignarekstur.is"], "buildings": [{"kt": "4804867309", "nafn": "Furugrund 73,húsfélag"}, {"kt": "6301032310", "nafn": "Húsfélagið Bæjarlind 12"}, {"kt": "5208190290", "nafn": "Árskógar 1-3, húsfélag"}, {"kt": "5102932079", "nafn": "Árskógar 6-8,húsfélag"}, {"kt": "6009911169", "nafn": "Þverholt 24,húsfélag"}], "drive": "https://drive.google.com/drive/folders/1OAbAZIc_ImXUp9Dlq7Y2qZkz3Mr9UML-"}, "Heimaleiga": {"domain": "heimaleiga.is", "emails": ["dimka@heimaleiga.is", "erna@heimaleiga.is"], "buildings": [{"kt": "6810130830", "nafn": "Aegina ehf."}, {"kt": "6502220400", "nafn": "EA Law Practice ehf."}, {"kt": "6110962599", "nafn": "Húsfélagið Laugavegi 42"}, {"kt": "6411150100", "nafn": "S&H Invest ehf."}], "drive": "https://drive.google.com/drive/folders/1CZehyhNFnIcO5KaXgKqE5BJRh8Q-FjVx"}, "Fjöleignir": {"domain": "fjoleignir.is", "emails": ["fjoleignir@fjoleignir.is"], "buildings": [{"kt": "5605952559", "nafn": "Gullsmári 11,húsfélag"}, {"kt": "4511901569", "nafn": "Háaleitisbraut 54,húsfélag"}, {"kt": "4701912019", "nafn": "Þúfubarð 19,húsfélag"}], "drive": "https://drive.google.com/drive/folders/1vvOogg-JhQG6BgbMf6vBW8zdkZMe2UAi"}, "Leiguval": {"domain": "leiguval.is", "emails": ["stefan@leiguval.is"], "buildings": [], "drive": "https://drive.google.com/drive/folders/12sTb775IuxDYSkZD76Yz4tDeXVP0ha9T"}};

  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
  function fmtKt(k){ if(!k) return ''; var c=String(k).replace(/\D/g,''); return c.length>=10? c.slice(0,6)+'-'+c.slice(6,10):c; }
  function digits(s){ return String(s||'').replace(/\D/g,''); }
  // Same compact month labels as Ársskoðun `span._mo` (153 MONTHS_IS_SHORT).
  var MONTHS_IS_SHORT = ['Jan','Feb','Mar','Apr','Maí','Jún','Júl','Ágú','Sep','Okt','Nóv','Des'];
  function monthFromDate(date){
    if (!date) return 0;
    var s = String(date);
    var m = s.match(/^\d{4}-(\d{1,2})/);
    if (m) { var n = +m[1]; return (n >= 1 && n <= 12) ? n : 0; }
    var d = new Date(s);
    if (!isNaN(d)) return d.getMonth() + 1;
    return 0;
  }
  function isDueMonth(date){
    var m = monthFromDate(date);
    return m > 0 && m === (new Date().getMonth() + 1);
  }
  // NÆSTA SKOÐUN — aðeins mánuður (Ágú) eins og Ársskoðun span._mo.
  // Full dagsetning situr í title. Litur (rf-next--overdue) merkir liðið.
  function monthLabel(date){
    var m = monthFromDate(date);
    return m ? MONTHS_IS_SHORT[m-1] : '—';
  }

  // ── SAMHLIÐA blaðsíðu-sókn (2026-07-30, Agnar: „load time … takes forever") ──
  // Supabase skilar í mesta lagi 1000 röðum per kall, svo stórar töflur þurfa
  // margar sóknir. Áður voru þær RAÐBUNDNAR (while-lykkja sem beið eftir hverri
  // síðu): uttaeki er 5.843 raðir = 6 sóknir, og ein sókn mælist ~0,6 s → ~3,8 s
  // í BIÐ fyrir eina töflu. Öll síðan gerði ~14 raðbundnar sóknir ≈ 8-12 s.
  //
  // Hér er fyrsta síðan sótt með `count:'exact'` (þá vitum við heildina strax) og
  // ALLAR eftirstandandi síður sóttar SAMHLIÐA. Þar með kostar taflan EINA
  // umferðartíð í stað N. Skilar nákvæmlega sömu röðum og lykkjan gerði.
  async function fetchAllRows(SB, table, cols, tweak){
    var PAGE = 1000;
    try {
      var q = SB.from(table).select(cols, { count: 'exact' });
      if (tweak) q = tweak(q);
      var first = await q.range(0, PAGE - 1);
      if (first.error) {
        console.warn('[rekstrarfelog] fetchAllRows', table, first.error);
        _frFail++;
        return [];
      }
      var rows = (first.data || []).slice();
      var total = (typeof first.count === 'number') ? first.count : rows.length;
      if (rows.length < PAGE || total <= PAGE) return rows;
      var offs = [];
      for (var off = PAGE; off < total && off <= 40000; off += PAGE) offs.push(off);
      var rest = await Promise.all(offs.map(function(o){
        var q2 = SB.from(table).select(cols);
        if (tweak) q2 = tweak(q2);
        return q2.range(o, o + PAGE - 1).then(function(r){ return r.data || []; })
                 .catch(function(){ _frFail++; return []; });
      }));
      rest.forEach(function(a){ rows = rows.concat(a); });
      return rows;
    } catch (e) { console.warn('[rekstrarfelog] fetchAllRows', table, e); _frFail++; return []; }
  }
  // 28.11.2026 (Agnar: „tomt" — Bílabúð Benna sýndi 0 byggingar): sókn sem brást skilaði TÓMUM lista án villu og ensureLiveRF
  // festi þá tómu niðurstöðu þar til síðan var hlaðin upp á nýtt. _frFail telur misheppnaðar sóknir svo ensureLiveRF sjái að
  // eitthvað vantar, reyni aftur sjálfkrafa og sýni viðvörun ef það tekst ekki.
  var _frFail = 0, _liveFail = false, _liveTries = 0;
  // PostgREST `.in()` fer í query-strenginn — of langur listi → 414 / tóm
  // niðurstaða og staðir detta út (Heimaleiga sást þá AÐEINS úr curated-blob).
  // 80 id per kall er öruggt; síður sóttar með fetchAllRows.
  async function fetchAllIn(SB, table, cols, column, ids, extraTweak){
    var CHUNK = 80, out = [];
    if (!ids || !ids.length) return out;
    for (var i = 0; i < ids.length; i += CHUNK) {
      var slice = ids.slice(i, i + CHUNK);
      var rows = await fetchAllRows(SB, table, cols, function(q){
        q = q.in(column, slice);
        return extraTweak ? extraTweak(q) : q;
      });
      out = out.concat(rows);
    }
    return out;
  }

  // ↻ Uppfæra (rýni 17.12.2026): sameiginlegi listinn (114) getur verið allt að 30 sek. gamall — hnappurinn sem lofar „Uppfært úr
  // gagnagrunni" má ekki fá hann. Smellur setur stimpil (ms) og fyrirtaekiIn sleppir listanum þar til hann rennur út; 35 sek. >
  // 30 sek. líftími listans, svo hvorki þessi sókn né endurtekning eftir bilun (ensureLiveRF reynir allt að þrisvar) les gamalt svar.
  var _frBeinSokn = 0;
  function frKrefjastFersks(){ _frBeinSokn = Date.now() + 35000; }
  // 17.12.2026 (verk 4a578011, ein sókn per töflu): staðir félaganna voru sóttir í allt að sex litlum köllum á fyrirtaeki
  // (customer_base_id IN … og kennitala IN …, 80 í hverju) við HVERJA ræsingu — á sömu töflu og leitarlisti Sölu (114) sækir
  // í fullu lagi nokkrum hundruðum millisekúndna fyrr. Listinn ber allar súlurnar og sömu síu (deleted_at IS NULL), svo svarið
  // er síað hér og skilar nákvæmlega sömu röðum. Ekkert sameiginlegt til (eða listinn tómur/mjór) → sama sókn og áður.
  async function fyrirtaekiIn(SB, cols, column, ids, tweak){
    try {
      if (window.LeitarFyrirtaekiSia && ids && ids.length && Date.now() >= _frBeinSokn) {
        var set = {};
        ids.forEach(function(x){ set[String(x)] = 1; });
        var deilt = await window.LeitarFyrirtaekiSia(function(r){ return r[column] != null && set[String(r[column])] === 1; },
          { sulur: cols.split(','), saekja: true });
        if (deilt) return deilt;
      }
    } catch(e){}
    return fetchAllIn(SB, 'fyrirtaeki', cols, column, ids, tweak);
  }

  // ---- inline SVG icons (Lucide-style) + scoped styles for the redesigned cards ----
  // 2026-06-19: cleaner master cards (icon avatar + email chips + building count)
  // + a tidier detail table. Colours come from var(--brand) so the active theme
  // (ember by default, or the user's custom accent) is respected — nothing hardcoded.
  var SVG = {
    building:'<svg viewBox="0 0 24 24"><path d="M3 21h18M5 21V7l8-4v18M19 21V11l-6-4"/><path d="M9 9h.01M9 12h.01M9 15h.01M9 18h.01"/></svg>',
    layers:'<svg viewBox="0 0 24 24"><path d="M3 21h18M5 21V7l8-4v18M19 21V11l-6-4"/></svg>',
    mail:'<svg viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 5L2 7"/></svg>',
    globe:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20"/></svg>',
    hash:'<svg viewBox="0 0 24 24"><path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/></svg>',
    phone:'<svg viewBox="0 0 24 24"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg>',
    user:'<svg viewBox="0 0 24 24"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
    chev:'<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>'
  };
  // 2026-07-15: full re-skin to the Claude Design v3 accordion comp
  // (css/theme-handoff/rekstrarfelog-v3/). All rules scoped under
  // #view-rekstrarfelog — theme.css is intentionally NOT loaded globally
  // (its .btn/.pill/.chip names collide with the app), so the needed
  // classes are inlined here with an rf-/rfa- prefix.
  // 14.12.2026 (Agnar: „Rekstrarfélögin layoutið er bara hræðilegt“): síminn hans keyrir appið í „Tölvusíðu“-ham
  // (~980 px breið síða á 412 px skjá), svo @media(max-width:…) kveikti ALDREI hjá honum. Seinni hlutinn á
  // hverri símareglu („snertitæki með skjá ≤700 px“, sama skilgreining og isPhoneDevice) nær honum líka.
  function injectStyles(){
    // 02.12.2026: v11 — Kerfi úr v_thjonusta_stada + tekjur lóðréttar við þjónustulínur.
    if(document.getElementById('_rf-styles-v11')) return;
    ['_rf-styles','_rf-styles-v3','_rf-styles-v4','_rf-styles-v5','_rf-styles-v6','_rf-styles-v7','_rf-styles-v8','_rf-styles-v9','_rf-styles-v10'].forEach(function(id){ var o=document.getElementById(id); if(o) o.remove(); });
    var s=document.createElement('style'); s.id='_rf-styles-v11';
    var P='#view-rekstrarfelog ';
    var B=P+'.rf-buildings ';
    var METB='linear-gradient(180deg,#2f333b,#1b1e24 60%,#111318)';
    var HERO='linear-gradient(110deg,#0c1018 0%,#13203f 45%,#274a9e 100%)';
    s.textContent=[
      "@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=Space+Mono:wght@400;700&display=swap');",
      // page band: dark → grey gradient, the view itself
      '#view-rekstrarfelog{padding:0!important;background:linear-gradient(180deg,#060607 0,#060607 95px,#aeb4be 360px,#9ba1ad 100%)!important;overflow-x:hidden;max-width:100%}',
      // 2026-08-06 (ósk Agnars: "adjust the width so everything is in the same
      // wide" — borðið/status-kassarnir litu mjórri út en restin af síðunni af
      // því 1560px hámarkið var mun þrengra en breidd skjásins leyfði). Ekkert
      // hámark lengur — síðan fyllir sömu breidd og restin af skelinni, sama
      // padding hvorum megin og áður.
      P+'.rf-page{max-width:none;margin:0 auto;padding:20px 24px 60px;font-family:"IBM Plex Sans",-apple-system,"Segoe UI",sans-serif}',
      // header
      P+'.rf-phead{display:flex;align-items:center;gap:14px;margin-bottom:14px;flex-wrap:wrap}',
      P+'.rf-ptitle{margin:0;font-size:24px;font-weight:700;color:#fff;letter-spacing:-.01em;line-height:1.15}',
      P+'.rf-psub{margin:2px 0 0;font-family:"JetBrains Mono",ui-monospace,monospace;font-size:12.5px;color:rgba(255,255,255,.55)}',
      P+'.rf-search{margin-left:auto;position:relative;width:260px;display:flex;align-items:center;height:42px;padding:0 14px;border-radius:12px;background:#fff;box-shadow:0 8px 20px -14px rgba(0,0,0,.5)}',
      P+'.rf-search svg{margin-right:9px;flex:none}',
      P+'.rf-search input{flex:1;min-width:0;border:0;background:transparent;font-family:inherit;font-size:13.5px;color:#141822;outline:none;padding:0}',
      // dark-metal buttons
      P+'.rf-btn{height:38px;padding:0 16px;border-radius:10px;border:1px solid #0a0b0d;background:'+METB+';color:#fff;font-family:inherit;font-size:13px;font-weight:500;cursor:pointer;display:inline-flex;align-items:center;gap:7px;text-decoration:none;white-space:nowrap}',
      P+'.rf-btn:hover{filter:brightness(1.18)}',
      P+'.rf-btn.is-on{border-color:#4a6ae8;box-shadow:0 0 0 1px #4a6ae8,inset 0 1px 0 rgba(255,255,255,.12)}',
      // pills (dark metal)
      P+'.rf-pill{display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:600;color:#fff;padding:4px 11px;border-radius:8px;box-shadow:inset 0 1px 0 rgba(255,255,255,.28),0 2px 4px -2px rgba(0,0,0,.4);text-shadow:0 1px 1px rgba(0,0,0,.3);white-space:nowrap}',
      P+'.rf-pill--ghost{background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.2);border-radius:20px;padding:5px 13px;font-size:12.5px;box-shadow:none;text-shadow:none}',
      // Pillu-línutákn (30.11.2026, stíll C): einlit lucide-tákn í stað emoji; „hús" sem dauft smáorð við töluna.
      P+'.rf-pi{width:14px;height:14px;flex:none;stroke:currentColor;fill:none;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;display:block}',
      P+'.rf-e{display:inline-flex;align-items:center}',
      P+'.rf-blabel{opacity:.6;font-weight:600}',
      P+'.rf-pill--done{background:linear-gradient(145deg,#2f9d63,#0f6e3a 60%,#062815);border:1px solid #062815;font-size:11.5px}',
      P+'.rf-pill--pending{background:linear-gradient(145deg,#d4a94f,#8a5310 60%,#3f2905);border:1px solid #3f2905;font-size:11.5px}',
      P+'.rf-pill--overdue{background:linear-gradient(145deg,#e2555f,#a01820 60%,#5a0c10);border:1px solid #4a0a0e;font-weight:700}',
      P+'.rf-pill--bru{background:linear-gradient(145deg,#8a1c22,#560c10 55%,#1a0304);border:1px solid #1a0304;font-weight:700}',
      // accordion card
      P+'.rf-acclist{display:flex;flex-direction:column;gap:14px}',
      P+'.rfa{border-radius:18px;overflow:hidden;box-shadow:0 16px 40px -22px rgba(10,20,50,.65);transition:box-shadow .18s ease}',
      P+'.rfa__head{width:100%;border:0;cursor:pointer;text-align:left;display:flex;align-items:center;gap:16px;padding:18px 22px;background:'+HERO+';font-family:inherit}',
      P+'.rfa__logo{width:48px;height:48px;flex:none;border-radius:13px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.18);display:flex;align-items:center;justify-content:center;color:#fff}',
      P+'.rfa__logo svg{width:22px;height:22px;stroke:currentColor;fill:none;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}',
      P+'.rfa__id{flex:1;min-width:0;display:flex;flex-direction:column}',
      P+'.rfa__name{font-size:19px;font-weight:700;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      P+'.rfa__sub{font-family:"JetBrains Mono",ui-monospace,monospace;font-size:12px;color:rgba(255,255,255,.6);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      P+'.rfa__pills{display:flex;align-items:center;gap:9px;flex:none}',
      P+'.rfa__chev{width:32px;height:32px;flex:none;border-radius:9px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.18);display:flex;align-items:center;justify-content:center;color:#fff;font-size:15px;transition:transform .28s ease}',
      P+'.rfa.is-open .rfa__chev{transform:rotate(180deg)}',
      P+'.rfa{max-width:100%}',
      P+'.rfa__body{max-height:0;opacity:0;overflow:hidden;background:#fff;transition:opacity .24s ease}',
      // 2026-08-26: 6000px klippti neðstu Heimaleiga-húsin (háar Sími-raðir).
      // Ekkert þak — rfa overflow:hidden heldur töflunni innan síðunnar.
      P+'.rfa.is-open .rfa__body{max-height:none;opacity:1}',
      P+'.rfa__pad{padding:16px 18px}',
      P+'.rf-chiprow{display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap;align-items:center}',
      // Gullkassi — áætlaðar árs-tekjur (yfirferð + hleðsla), stillanlegur.
      P+'.rf-gold{margin-left:auto;position:relative;cursor:pointer;min-width:186px;border-radius:12px;padding:7px 14px;background:linear-gradient(150deg,#8a6410,#c99a1e 44%,#5a3f08);border:1px solid rgba(255,220,130,.45);box-shadow:0 6px 16px -8px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,240,190,.28);color:#fff8e6}',
      P+'.rf-gold__l{font-size:9.5px;font-weight:800;letter-spacing:.05em;color:#ffe9a8}',
      P+'.rf-gold__v{font-size:20px;font-weight:800;line-height:1.05;margin-top:1px;color:#fff}',
      P+'.rf-gold__s{font-size:10px;color:#f4e2ac;margin-top:3px}',
      P+'.rf-gold__ed{position:absolute;top:100%;right:0;z-index:30;margin-top:6px;width:220px;background:#141821;border:1px solid #3a4150;border-radius:10px;padding:11px 12px;box-shadow:0 14px 34px -8px rgba(0,0,0,.7);cursor:default;text-align:left}',
      P+'.rf-gold__ed label{display:block;font-size:11px;color:#aeb6c6;margin-bottom:8px;font-weight:600}',
      P+'.rf-gold__ed input{width:100%;box-sizing:border-box;margin-top:3px;padding:6px 8px;border:1px solid #3a4150;border-radius:7px;background:#0e1219;color:#fff;font:inherit;font-size:13px}',
      P+'.rf-gold__ed button{width:100%;margin-top:2px;padding:7px;border:0;border-radius:7px;background:linear-gradient(150deg,#c99a1e,#8a6410);color:#fff;font:inherit;font-weight:700;font-size:13px;cursor:pointer}',
      // buildings table (dark-metal head, zebra, rails)
      P+'.rf-tblwrap{border-radius:13px;border:1px solid rgba(20,24,34,.1);overflow:hidden;background:#fff;max-width:100%}',
      P+'.rf-tblscroll{overflow-x:auto;max-width:100%;-webkit-overflow-scrolling:touch}',
      // table-layout:fixed + <colgroup> (2026-08-20) — eins og listi Fyrirtækja í
      // þjónustu (153). Fastar súlubreiddir gera raðirnar jafnar og láta löng
      // byggingaheiti stytta sig með „…" í stað þess að vefjast í 2-3 línur (það
      // var stærsti hæðargjafinn í nýju útliti). Breiddirnar búa í <colgroup> við
      // töfluna sjálfa.
      // display:table !important beats 263's mobile `table{display:block}` which
      // split thead/tbody into two tables and shifted Nóta under Tæki.
      // 02.12.2026: heimilisfang undir heiti + 2025/2026 tekjudálkar — taflan breiðari.
      P+'.rf-tbl{display:table!important;width:100%;min-width:1280px;border-collapse:collapse;font-size:13px;table-layout:fixed}',
      P+'.rf-tbl>thead{display:table-header-group}',
      P+'.rf-tbl>tbody{display:table-row-group}',
      P+'.rf-tbl>colgroup{display:table-column-group}',
      // Sami varnargarður undir Sími-viewmode OG appmode (261) — 263/261 mega
      // ekki kljúfa töfluna í súlurugl (heimilisfang undir NÓTA).
      'html[data-viewmode="mobile"] #view-rekstrarfelog table.rf-tbl,body.appmode #view-rekstrarfelog table.rf-tbl{display:table!important;overflow:visible!important;max-width:none}',
      'html[data-viewmode="mobile"] #view-rekstrarfelog table.rf-tbl>thead,body.appmode #view-rekstrarfelog table.rf-tbl>thead{display:table-header-group!important}',
      'html[data-viewmode="mobile"] #view-rekstrarfelog table.rf-tbl>tbody,body.appmode #view-rekstrarfelog table.rf-tbl>tbody{display:table-row-group!important}',
      'html[data-viewmode="mobile"] #view-rekstrarfelog table.rf-tbl>colgroup,body.appmode #view-rekstrarfelog table.rf-tbl>colgroup{display:table-column-group}',
      // Sami varnargarður fyrir „Allar byggingar"-yfirlitstöfluna (rf-ovtbl). 263's
      // `V table{display:block}` + `V table>thead{display:table}` klauf hana í tvær
      // töflur svo hausinn (9 <th>) staflaðist upp sem fullbreiðir blokkir og TÆKI-
      // dálkurinn „hvarf" úr dashboard-töflunni í Sími-/app-ham (haus stakur, gildin
      // í eigin dálki fyrir neðan). Þvingum hana aftur í EINA töflu svo haus og dálkar
      // standi saman; hún skrollar lárétt í .rf-ovwrap (overflow-x:auto). Sbr. rf-tbl.
      'html[data-viewmode="mobile"] #view-rekstrarfelog table.rf-ovtbl,body.appmode #view-rekstrarfelog table.rf-ovtbl{display:table!important;min-width:720px;max-width:none;width:100%}',
      'html[data-viewmode="mobile"] #view-rekstrarfelog table.rf-ovtbl>thead,body.appmode #view-rekstrarfelog table.rf-ovtbl>thead{display:table-header-group!important}',
      'html[data-viewmode="mobile"] #view-rekstrarfelog table.rf-ovtbl>tbody,body.appmode #view-rekstrarfelog table.rf-ovtbl>tbody{display:table-row-group!important}',
      'html[data-viewmode="mobile"] #view-rekstrarfelog table.rf-ovtbl>thead>tr,html[data-viewmode="mobile"] #view-rekstrarfelog table.rf-ovtbl>tbody>tr,body.appmode #view-rekstrarfelog table.rf-ovtbl>thead>tr,body.appmode #view-rekstrarfelog table.rf-ovtbl>tbody>tr{display:table-row!important}',
      'html[data-viewmode="mobile"] #view-rekstrarfelog table.rf-ovtbl>thead>tr>th,html[data-viewmode="mobile"] #view-rekstrarfelog table.rf-ovtbl>tbody>tr>td,body.appmode #view-rekstrarfelog table.rf-ovtbl>thead>tr>th,body.appmode #view-rekstrarfelog table.rf-ovtbl>tbody>tr>td{display:table-cell!important}',
      P+'.rf-tbl thead tr{background:'+METB+'}',
      P+'.rf-tbl th{text-align:left;padding:10px 12px;font-size:10.5px;font-weight:700;letter-spacing:.08em;color:#f0f2f5;white-space:nowrap;text-transform:uppercase;border:0}',
      P+'.rf-tbl th.c{text-align:center}',
      P+'.rf-tbl tbody tr{transition:background .12s ease;background:#fff}',
      P+'.rf-tbl tbody tr:nth-child(even){background:#fbfcfe}',
      P+'.rf-tbl tbody tr:hover{background:#f3f6fc}',
      P+'.rf-tbl tbody tr:hover .rf-rail{background:#2f5fe0}',
      // 2026-08-06 (ósk Agnars: "tighten the view, adaptable row height" —
      // sjá rf-stack/rf-cnt/rf-ycell fyrir neðan): grunn-padding lækkað úr
      // 11px í 7px svo raðir sem AÐEINS eru í slökkvitækjaþjónustu (ein lína í
      // rf-stack, sjá stackTd/bHasData) verði greinilega lægri en raðir sem
      // eru líka í brunakerfisþjónustu (tvær línur) — sami háttur og áður,
      // bara þéttari svo munurinn sjáist.
      P+'.rf-tbl td{padding:4px 12px;border:0}',
      P+'.rf-tbl td.c{text-align:center}',
      // td MUST stay table-cell — display:flex here dropped the name column out
      // of the grid (Agnar 2026-08-26: addresses under Nóta, nóta under Tæki).
      P+'.rf-cellname{position:relative;padding-left:16px!important;min-height:44px;vertical-align:middle}',
      P+'.rf-cellinner{display:flex;align-items:center;gap:4px;min-height:44px}',
      P+'.rf-nameid{min-width:0;flex:1;display:flex;flex-direction:column;justify-content:center}',
      P+'.rf-rail{position:absolute;left:0;top:6px;bottom:6px;width:4px;border-radius:3px;background:#dbe0e9}',
      // „Með myndum" (21.10.2026): húsmynd 112×74 lengst til vinstri í nafnfrumunni, heil (contain) á hvítu — eins og í Þjónustugátt
      // 01.12.2026 (Agnar: „Geturðu stækkað myndirnar um 2x"): 112×74 → 224×148.
      P+'.rf-bmynd{flex:none;width:224px;height:148px;box-sizing:border-box;margin:3px 6px 3px 0;border-radius:6px;border:1px solid rgba(20,24,34,.16);background:#fff;overflow:hidden;display:flex;align-items:center;justify-content:center;box-shadow:0 1px 2px rgba(10,14,22,.1)}',
      P+'.rf-bmynd img{display:block;width:100%;height:100%;object-fit:contain}',
      P+'.rf-bmynd--tom{background:#eef1f6;border-style:dashed;border-color:#c3cad5;color:#8a93a3}',
      '@media(max-width:900px),(pointer:coarse) and (max-device-width:700px){'+P+'.rf-bmynd{width:168px;height:112px}}',
      P+'.rf-rail--done{background:#1f9d57}',
      P+'.rf-rail--overdue{background:#e23232}',
      P+'.rf-rail--none{background:#dbe0e9}',
      // Brunastál density (153 .data-table): one-line name + kt, ellipsis, title
      // holds the full string. Wrapping (PR 701) made Heimaleiga rows ~3× too tall.
      P+'.rf-bname{display:block;font-size:13px;font-weight:600;color:#11141c;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      P+'.rf-bname a{color:#11141c;text-decoration:none;font-weight:600}',
      P+'.rf-boldlinks{display:block;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      P+'.rf-bname a:hover{color:#2f5fe0}',
      // 2026-08-20 (ósk Agnars „more compact / decrease row height / not all over
      // the place"): kt undir nafni (eins og ._kt í 153), heimilisfang OG nóta
      // hvort í SÍNUM dálki — svo þau bæti ekki hæð/línubroti á nafnfrumuna eins
      // og þegar þau sátu öll þrjú stöfluð þar inni. Sami þéttleiki og listi
      // Fyrirtækja í þjónustu (153 .data-table: td 7px/44px · ._co 13 / ._kt 10).
      P+'.rf-bkt{display:block;font-family:"JetBrains Mono",ui-monospace,monospace;font-size:10px;color:#9098a6;letter-spacing:.02em;line-height:1.3;white-space:nowrap}',
      P+'.rf-bmeta{display:flex;flex-wrap:nowrap;gap:4px 8px;margin-top:1px;align-items:baseline;overflow:hidden}',
      P+'.rf-bnr{font-family:"JetBrains Mono",ui-monospace,monospace;font-size:10px;color:#5b6475;font-weight:700}',
      P+'.rf-bpd{font-family:"JetBrains Mono",ui-monospace,monospace;font-size:10px;color:#1d4ed8;font-weight:600;white-space:nowrap}',
      P+'.rf-bpd.is-paid{color:#15803d}',
      // 02.12.2026 (Agnar: færa heimilisfang undir heitið): heimilisfang situr í nafnfrumunni, ekki eigin dálki.
      P+'.rf-baddr{display:block;font-size:11.5px;color:#5b6472;line-height:1.25;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      P+'.rf-baddr--empty{color:#c3c9d3}',
      // Nóta-dálkur — ferðanótan (fyrirtaeki.plan_note), sami reitur og ._note í 153.
      // Ein lína, dökkgrá punktalína, min-width:0 svo dálkurinn skreppur í þröngu.
      P+'.rf-plannote{display:block;width:100%;min-width:0;max-width:100%;height:22px;border:0;border-bottom:1px dotted #c3c9d3;border-radius:0;background:transparent;color:#3a4250;font:inherit;font-size:12px;padding:0 2px;box-sizing:border-box;outline:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      P+'.rf-plannote::placeholder{color:#c7ccd6;letter-spacing:.14em}',
      P+'.rf-plannote:hover{border-bottom-color:#9aa3b2;background:transparent}',
      P+'.rf-plannote:focus{border-bottom-color:#2f5fe0;border-bottom-style:solid;background:#fff;color:#0f172a}',
      P+'.rf-plannote:disabled{opacity:.35;pointer-events:none}',
      // Nóta (og nafnfruman með heimilisfangi) mega EKKI hverfa við samanþjöppun.
      P+'.rf-tbl td.rf-notacell{vertical-align:middle;min-width:0;overflow:hidden}',
      // ── Tekjur 2025 / 2026 (02.12.2026): upphæð á reikningum + Slt/Bk-skipting ──
      P+'.rf-tbl td.rf-tekjur-cell{vertical-align:middle;padding-left:8px!important;padding-right:8px!important}',
      // 02.12.2026: heild ofan (jafnhá árshaus), svo EIN lína per þjónustu (Tæki/Kerfi/Leiðslur…)
      // í sömu 20px-röðum og árskassarnir — Agnar: „lóðrétt miðað við þjónustuna í kössunum".
      P+'.rf-tek{display:flex;flex-direction:column;align-items:flex-end;justify-content:flex-start;line-height:1;min-width:0;padding-top:0}',
      P+'.rf-tek__v{height:22px;display:flex;align-items:center;justify-content:flex-end;font-family:"JetBrains Mono",ui-monospace,monospace;font-size:12.5px;font-weight:700;color:#11141c;white-space:nowrap}',
      P+'.rf-tek__v.is-zero{color:#cbd2dc;font-weight:500}',
      P+'.rf-tek__v.is-mix{color:#8a6410}',
      P+'.rf-tek__lines{display:grid;grid-auto-rows:20px;justify-items:end;min-width:0}',
      P+'.rf-tek__lines>span{display:flex;align-items:center;justify-content:flex-end;height:20px;font-family:"JetBrains Mono",ui-monospace,monospace;font-size:10.5px;font-weight:600;color:#5b6472;white-space:nowrap}',
      P+'.rf-tek__lines .sl{color:#1d4ed8}',
      P+'.rf-tek__lines .br{color:#b91c1c}',
      P+'.rf-tek__lines .ud{color:#7c3aed}',
      P+'.rf-tek__lines .mut{color:#cbd2dc;font-weight:500}',
      P+'.rf-tek__a{height:12px;margin-top:2px;font-size:9.5px;font-weight:600;color:#8a6410;white-space:nowrap;line-height:12px;overflow:hidden;text-overflow:ellipsis;max-width:100%}',
      P+'.rf-ybs__lab b{font-weight:700;font-variant-numeric:tabular-nums;margin-left:3px;color:#334155}',
      P+'.rf-goldrow{display:flex;flex-wrap:wrap;gap:8px;margin-left:auto;align-items:stretch}',
      P+'.rf-goldrow .rf-gold{margin-left:0;min-width:168px}',
      // ── per-building collapse (2026-08-05, leiðrétt sama dag — sjálfgefið
      // samanþjappað gerði 2023-2026 dálkana að tómum í fljótu bragði, sem leit
      // út eins og gögnin hyrfu): SJÁLFGEFIÐ ÚTVÍKKAÐ (öll smáatriði sýnileg,
      // nákvæmlega eins og áður) — ▸-takki (eða „Fela allar") felur niður í EINA
      // samantektarfrumu (rf-bldsum-cell) fyrir þann sem VILL þjappa saman.
      P+'.rf-bldtoggle{all:unset;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex:none;width:18px;min-width:18px;min-height:28px;text-align:center;color:#9098a6;font-size:11px;margin-right:0;transition:transform .12s ease}',
      P+'.rf-bldtoggle:hover{color:#2f5fe0}',
      P+'.rf-bldrow:not(.is-collapsed) .rf-bldtoggle{transform:rotate(90deg)}',
      P+'.rf-bldsum-cell{display:none;color:#5b6472;font-size:12.5px;white-space:nowrap}',
      P+'.rf-bldrow.is-collapsed .rf-bldsum-cell{display:table-cell}',
      P+'.rf-bldrow.is-collapsed>td.rf-cnt-cell,'+P+'.rf-bldrow.is-collapsed>td.rf-yh-cell,'+P+'.rf-bldrow.is-collapsed>td.rf-tekjur-cell,'+P+'.rf-bldrow.is-collapsed>td._rf_akcell,'+P+'.rf-bldrow.is-collapsed>td.rf-nextcell,'+P+'.rf-bldrow.is-collapsed>td.rf-actionscell{display:none}',
      P+'.rf-sum-chip{display:inline-block;font-family:"JetBrains Mono",ui-monospace,monospace;font-weight:700;margin-right:8px}',
      P+'.rf-sum-chip.is-zero{color:#cbd2dc}',
      P+'.rf-sum-next{display:inline-block;color:#5b6472}',
      P+'.rf-sum-next.is-over{color:#c0241f;font-weight:700}',
      P+'.rf-sum-none{color:#cbd2dc;font-style:italic}',
      P+'.rf-mono{font-family:"JetBrains Mono",ui-monospace,monospace;font-size:12px;color:#5b6472;white-space:nowrap}',
      P+'.rf-taeki{font-family:"JetBrains Mono",ui-monospace,monospace;font-size:13px;font-weight:700;color:#11141c}',
      P+'.rf-taeki.is-zero{color:#cbd2dc}',
      // year status pills
      P+'.rf-ycell{display:inline-flex;align-items:center;gap:4px;font-family:"JetBrains Mono",ui-monospace,monospace;font-size:11.5px;font-weight:700;color:#fff;border-radius:6px;padding:1px 7px;box-shadow:inset 0 1px 0 rgba(255,255,255,.28),0 2px 4px -2px rgba(0,0,0,.4);text-shadow:0 1px 1px rgba(0,0,0,.3)}',
      P+'.rf-ycell{white-space:nowrap}',
      P+'.rf-ycell i{width:6px;height:6px;border-radius:50%;display:inline-block;flex:none}',
      P+'.rf-ycell a{color:inherit;text-decoration:none;white-space:nowrap}',
      P+'.rf-ycell--done{background:linear-gradient(145deg,#2f9d63,#0f6e3a 60%,#062815);border:1px solid #062815}',
      P+'.rf-ycell--done i{background:#4fd08a}',
      P+'.rf-ycell--hist{background:linear-gradient(145deg,#3a6ae8,#1c3d8c 60%,#0a1a3a);border:1px solid #0a1a3a}',
      P+'.rf-ycell--hist i{background:#8fb0ff}',
      P+'.rf-ycell--todo{background:linear-gradient(145deg,#3a3e46,#23262d 60%,#111318);border:1px solid #0a0b0d}',
      P+'.rf-ycell--todo i{background:#cdd4de}',
      // 2026-08-06 (ósk Agnars): árs-dálkur þessa árs sýndi bara „·" áður en
      // skýrslan var komin — engin leið að sjá hvort staðurinn er á áætlun eða
      // dottinn af. Sömu lit-kvarðar og efstu samantektarpillurnar (rf-pill--
      // pending/--overdue): gult = vantar enn en ekki liðið, rautt = liðið.
      P+'.rf-ycell--due{background:linear-gradient(145deg,#d4a94f,#8a5310 60%,#3f2905);border:1px solid #3f2905}',
      P+'.rf-ycell--due i{background:#f3cf85}',
      P+'.rf-ycell--overdue{background:linear-gradient(145deg,#e2555f,#a01820 60%,#5a0c10);border:1px solid #5a0c10}',
      P+'.rf-ycell--overdue i{background:#ffb3b8}',
      P+'.rf-ycell--none{color:#cbd2dc;background:none;box-shadow:none;text-shadow:none;font-weight:400;border:0}',
      // ── ÁRSKASSAR (28.11.2026, Agnar: „breyta kössunum inn á Rekstrarfélög … sama þema og í þjónustugáttinni — Brunahólf V2
      // premium"): EINN kassi á ár (’23–’26) með tveimur línum, Tæki og Kerfi, alveg eins og í Þjónustugáttinni (gatt/portal.js
      // inspectionYears). Hér sjást líka tveir skjalapunktar við hvert merki (grænn = úttektarskýrsla á skrá, blár = reikningur
      // ÞESSA árs paraður) — þeir eru fyrir starfsfólk og sjást EKKI í gáttinni. Litir merkjanna: ✓ grænt = skýrsla á skrá,
      // ✓ blátt = aðeins búnaðarsaga/í vinnslu, ! appelsínugult = á áætlun, ! rautt = skoðun liðin, — grátt = ekkert.
      // FASTAR breiddir (!important): patch 245 (Brunastál-skin) málar .view a með padding og ýtti áður árunum úr súlum.
      // 02.12.2026 (Agnar: „stækka check kassann svo sjáist betur"): stærri árskassar + merki.
      // 02.12.2026 (Agnar: „færa tekjurnar nær svo það sjáist við hvaða punkt er verið að tala um"): árskassarnir
      // sátu MIÐJAÐIR í 260px dálkinum, svo autt bil myndaðist hægra megin, á milli síðasta punktsins og
      // tekjudálksins. Hægri-stilling færir þá alveg að tekjudálkinum — sami hlutur, enginn gjá.
      P+'.rf-ybs{display:flex;gap:5px;align-items:stretch;justify-content:flex-end;flex-wrap:nowrap;white-space:nowrap}',
      P+'.rf-ybs__lab{display:grid;grid-auto-rows:20px;align-content:start;padding-top:22px;margin:0 3px 0 0;color:#64748b;font:500 11px/20px "IBM Plex Sans",Inter,system-ui,sans-serif;text-align:right}',
      P+'.rf-yb{flex:0 0 auto;width:44px!important;min-width:44px!important;padding:5px 0!important;margin:0!important;box-sizing:border-box;text-align:center;border:1px solid #cdd9e7;border-radius:5px;background:linear-gradient(#f1f5fa,#fff);box-shadow:inset 0 2px 4px rgba(28,48,82,.1),inset 0 0 0 1px rgba(255,255,255,.7),0 1px 0 #fff}',
      P+'.rf-yb__y{height:17px;line-height:17px;font:600 12px/17px Inter,system-ui,sans-serif;letter-spacing:.4px;color:#64748b}',
      P+'.rf-yb__mk{display:grid;grid-auto-rows:20px}',
      P+'.rf-ym{display:flex!important;align-items:center;justify-content:center;gap:3px;height:20px;padding:0!important;margin:0!important;background:none!important;border:0!important;box-shadow:none!important;text-decoration:none!important;cursor:default;white-space:nowrap;font:700 14px/20px Inter,system-ui,sans-serif;color:#19805b}',
      P+'a.rf-ym{cursor:pointer}',
      P+'.rf-ym>b{font-weight:700;color:inherit}',
      P+'.rf-ym>u{display:inline-flex;align-items:center;gap:2px;text-decoration:none;line-height:0}',
      P+'.rf-ym>u>i{display:inline-block;width:5px;height:5px;border-radius:50%;background:#cdd9e7}',
      P+'.rf-ym>u>i.rep{background:#1f8e59}',
      P+'.rf-ym>u>i.inv{background:#2563eb}',
      P+'.rf-ym--hist{color:#2563eb}',
      P+'.rf-ym--due{color:#ed5b21}',
      P+'.rf-ym--overdue{color:#c62828}',
      P+'.rf-ym--none{color:#cdd9e7;font-weight:400}',
      P+'a.rf-ym:hover>b{text-decoration:underline}',
      // 🧾 örlítið merki: reikningur ÞESSA árs/þjónustu er þegar paraður við skýrsluna.
      P+'.rf-bundle-tag{font-size:8.5px;margin-left:1px;line-height:1;filter:drop-shadow(0 1px 0 rgba(0,0,0,.4))}',
      // næsta skoðun — aðeins mánuður (Ágú/Sep). Rautt box = liðið. EKKI rf-yr/_yr.
      P+'.rf-next{font-family:"JetBrains Mono",ui-monospace,monospace;font-size:12px;white-space:nowrap;overflow:visible}',
      P+'.rf-tbl td.rf-nextcell{overflow:visible}',
      P+'.rf-next--ok{color:#3a4250}',
      P+'.rf-next--overdue{display:inline-flex;align-items:center;gap:3px;font-weight:700;color:#fff;background:linear-gradient(145deg,#e2555f,#a01820 60%,#5a0c10);border:1px solid #4a0a0e;border-radius:7px;padding:2px 7px;box-shadow:inset 0 1px 0 rgba(255,255,255,.3),0 2px 4px -2px rgba(0,0,0,.4);text-shadow:0 1px 1px rgba(0,0,0,.3)}',
      P+'.rf-next--none{color:#cbd2dc}',
      // note input inside the white body
      // Fix #4 (26.11.2026): athugasemdin er EIN lína — föst hæð, engin dráttur (resize),
      // svo reiturinn blási ekki kortið út. Miðakerfi-dofin/rauð vantar-lína líka hér.
      P+'._rf_note{display:block;width:100%;height:36px;min-height:36px;resize:none;padding:8px 10px;border:1px solid rgba(20,24,34,.14);border-radius:8px;font:inherit;font-size:12.5px;line-height:18px;background:#fff;box-sizing:border-box;margin-bottom:11px;color:#141822;overflow:hidden;white-space:nowrap}',
      // 27.11.2026 (Agnar, símaskjámynd af korti Bílabúðar Benna: „þetta er ömurlegt"): reiturinn var hugsaður sem EIN lína
      // (nowrap + overflow:hidden) en ber nú heilt yfirlit (36 línur). Línurnar klipptust við hægri brún (mælt 554 af 1.957 px)
      // og ekkert var hægt að lesa. Nú brotnar textinn, reiturinn er samanbrotinn (5 línur í síma, 220 px á tölvu) og
      // „Sýna allt" flettir honum út. Takkinn sést aðeins þegar textinn kemst ekki fyrir.
      P+'._rf_note{white-space:pre-wrap!important;overflow-wrap:anywhere;overflow-x:hidden!important;overflow-y:auto!important}',
      P+'._rf_note._opid{max-height:none!important}',
      'html[data-viewmode="mobile"] '+P+'._rf_note:not(._opid),body.appmode '+P+'._rf_note:not(._opid){max-height:108px!important}',
      P+'._rf_note_meira{display:block;width:100%;min-height:30px;padding:0 16px;border:0;border-bottom:1px solid rgba(20,24,34,.14);background:rgba(20,24,34,.05);color:#141822;font:inherit;font-size:12px;font-weight:700;text-align:left;cursor:pointer}',
      P+'._rf_note_meira[hidden]{display:none}',
      P+'._rf_vantar{font-size:12.5px}',
      P+'._rf_vantar_add{all:unset;cursor:pointer;color:#c92a2a;font-weight:600;font-size:12.5px}',
      P+'._rf_vantar_add:hover{text-decoration:underline}',
      // ── ÞÉTTA MEIRA (26.11.2026, Agnar „þétta meira" — sérstaklega á síma) ──
      // Scoped density á Stálspjöldin (ssp-*) í rekstrarfélaga-prófílnum EINUM.
      // Breytir EKKI 442 annars staðar — ssp-* er deilt með fyrirtækjaprófílnum,
      // svo allt er bundið við #view-rekstrarfelog. Lægri hausar, mjórri reitir,
      // minna padding, minna bil milli spjalda. Dökka þemað stendur óbreytt.
      P+'.ssp-haus{min-height:32px!important;padding:3px 14px 3px 18px!important;gap:8px!important}',
      P+'.ssp-buk{padding:7px 9px 8px!important}',
      P+'.ssp-reitir{gap:4px!important}',
      P+'.ssp-lina{min-height:26px!important;padding:3px 9px!important;column-gap:8px!important;grid-template-columns:74px minmax(0,1fr)!important}',
      P+'.ssp-lina.efst{align-items:center!important}',
      P+'.ssp-plotur{gap:4px!important}',
      P+'.ssp-plata{height:21px!important;padding:0 7px!important}',
      P+'.ssp-btn{height:27px!important;padding:0 10px!important}',
      P+'._rf_info{margin-bottom:8px!important}',
      P+'._samskipti-rf{margin-bottom:8px!important}',
      P+'.rf-chiprow{margin-bottom:8px!important}',
      // minni athugasemd + minni gullkassi (árs-tekjur) svo hann gnæfi ekki yfir
      P+'.rf-gold{min-width:150px!important;padding:5px 11px!important}',
      P+'.rf-gold__l{font-size:9px!important}',
      P+'.rf-gold__v{font-size:15px!important}',
      P+'.rf-gold__s{font-size:9px!important}',
      // á síma: enn þéttara spjalda-innmál + minna bil, svo meira sjáist án skruns
      '@media(max-width:640px),(pointer:coarse) and (max-device-width:700px){'+
        P+'.ssp-haus{min-height:30px!important;padding:2px 12px 2px 16px!important}'+
        P+'.ssp-buk{padding:6px 8px 7px!important}'+
        P+'.ssp-lina{min-height:24px!important;padding:3px 8px!important;grid-template-columns:70px minmax(0,1fr)!important}'+
        P+'.rfa__pad{padding:8px 8px!important}'+
        P+'._rf_info{margin-bottom:7px!important}'+
        P+'._samskipti-rf{margin-bottom:7px!important}'+
      '}',
      // ── EINN KASSI (26.11.2026, Agnar „betri heild — allt saman í EINUM kassa
      //    sem er skipt niður að innan ... ENGIN bil milli kafla, ENGIR margir
      //    rammar/skuggar, kaflarnir aðgreindir bara með línu"): ytri kassinn er
      //    .rfa (á þegar einn ramma + radíus + skugga, og dökki HERO-hausinn =
      //    kafli 1 · logo/nafn/chips). Innri Stálspjöldin (._rf_info / ._rf_summa /
      //    ._samskipti-rf — öll .ssp) missa EIGIN ramma, radíus, skugga og bil og
      //    verða flöt, samliggjandi kafli; málmhausinn fletst í ljósan kaflatitil
      //    (engir hnoðar, enginn 3D-málmur) og 1px hairline aðgreinir kaflana.
      //    Scoped við #view-rekstrarfelog EINGÖNGU — snertir hvorki sameiginlega
      //    442-stálspjaldið annars staðar né fyrirtækjaprófílinn. Aðeins útlit.
      P+'.rfa__pad{padding:0!important}',
      P+'.ssp{background:transparent!important;border:0!important;border-radius:0!important;box-shadow:none!important;margin:0!important;overflow:visible!important}',
      // málmhaus → flatur ljós kaflatitill; hnoðar af; hairline undir
      P+'.ssp-haus{background:linear-gradient(180deg,#f2f4f8,#e4e8ef)!important;box-shadow:none!important;border-bottom:1px solid rgba(20,24,34,.12)!important;border-radius:0!important;min-height:30px!important;padding:4px 16px!important;gap:8px!important}',
      P+'.ssp-haus::before,'+P+'.ssp-haus::after{display:none!important}',
      // titlar/undirtitlar voru ljósir á málmi — dökka á ljósan titil (442 K = 4 ID, þarf að yfirvinna)
      P+'.ssp-titill:not(#_rf1):not(#_rf2):not(#_rf3):not(#_rf4){color:#2b323e!important;text-shadow:none!important}',
      P+'.ssp-undir:not(#_rf1):not(#_rf2):not(#_rf3):not(#_rf4){color:#5b6472!important}',
      // búkur flatur á hvítu (ekki steel-gradient) svo kassinn sé ein samfella
      P+'.ssp-buk{background:transparent!important;padding:9px 16px 11px!important}',
      // athugasemdin = efsti kaflinn: flöt lína með hairline undir, ekki boxuð
      P+'._rf_note{margin:0!important;border:0!important;border-radius:0!important;background:transparent!important;border-bottom:1px solid rgba(20,24,34,.14)!important;padding:9px 16px!important;height:36px!important;min-height:36px!important}',
      // hairline milli beinna kafla (nóta→info→slot→byggingar) OG milli summa/samskipti í slotinu
      P+'._rf_body>*+*{border-top:1px solid rgba(20,24,34,.14)!important}',
      P+'._rf_samskipti_slot>*+*{border-top:1px solid rgba(20,24,34,.14)!important}',
      // byggingakaflinn (síðasti div-inn) er ber markup → sömu hliðar og hausar
      P+'._rf_body>div:last-child{padding:12px 16px 2px!important}',
      // ── FLÖT SPJALDALÍNA (26.11.2026, Agnar „Já, þétta" — Þjónustusumma 288 + Samskiptasaga 286):
      //    boxuðu .ssp-lina tiles (hvít plata + skuggi + radíus + ~38px hæð) átu ~80% plássið
      //    með örlitlu innihaldi. Flöt lína í staðinn — gegnsæ, enginn skuggi, þétt lóðrétt bil —
      //    svo þessir kaflar lesist sem ein samfella eins og EINN KASSI. Label|gildi grindin heldur
      //    (Næsta skref getur verið setning, svo ENGIN inline-þvingun hér). Bundið við summu+samskipti.
      P+'._rf_summa .ssp-lina,'+P+'._samskipti-rf .ssp-lina{background:transparent!important;box-shadow:none!important;border-radius:0!important;padding:2px 0!important;min-height:0!important}',
      P+'._rf_summa .ssp-reitir,'+P+'._samskipti-rf .ssp-reitir{gap:2px 16px!important}',
      // ── ÞÉTT SAMBAND (26.11.2026): inline-lína í stað boxaðra tiles, flæðir yfir breiddina
      P+'._rf_samband{display:flex!important;flex-wrap:wrap;align-items:baseline;gap:5px 24px;padding:2px 0}',
      P+'._rf_fld{display:inline-flex;align-items:baseline;gap:6px;min-width:0;max-width:100%}',
      P+'._rf_fld--net{align-items:center}',
      P+'._rf_fl{font:700 9.5px/1.3 "JetBrains Mono",ui-monospace,monospace;letter-spacing:.1em;text-transform:uppercase;color:#7d8694;flex:none}',
      P+'._rf_fl em{font-style:normal;color:#9aa3b2;text-transform:none;letter-spacing:0;font-size:9px}',
      P+'._rf_fv{font-size:13px;color:#141822;min-width:0;overflow-wrap:anywhere}',
      P+'._rf_fv.mono{font-family:"JetBrains Mono",ui-monospace,monospace;font-size:12.5px;color:#1d2330}',
      P+'._rf_samband ._rf_vantar{font-size:12.5px}',
      P+'._rf_samband .ssp-plotur{gap:4px}',
      '@media(max-width:640px),(pointer:coarse) and (max-device-width:700px){'+
        P+'.ssp-haus{padding:4px 12px!important;min-height:28px!important}'+
        P+'.ssp-buk{padding:8px 12px 9px!important}'+
        P+'._rf_note{padding:8px 12px!important}'+
        P+'._rf_body>div:last-child{padding:10px 12px 2px!important}'+
      '}',
      // ── FLIPAKERFI (27.11.2026, Agnar „flipar eins og í hausnum") ──────────────────────────────
      //    Flipaborði: Yfirlit · Byggingar · Þjónustugátt · Samskipti · Skjöl (Byggingar sjálfgefið).
      //    Sýnd keyrð AF ATTRIBÚTI [data-rftab] á ._rf_card → hvert svæði falið nema virki flipinn.
      //    Pure-CSS, declarative: svæði sem mounta síðar (286 samskipti, 288 summa, 537 gátt) lenda
      //    rétt um leið og þau birtast, án vaktar. Engin tvítök, ekkert DOM-hopp (STÖÐUGT VIÐMÓT).
      P+'._rf_tabs{display:flex;gap:2px;flex-wrap:nowrap;overflow-x:auto;border-bottom:1px solid rgba(20,24,34,.16);background:linear-gradient(180deg,#f6f8fb,#eef1f6);padding:0 8px;margin:0;-webkit-overflow-scrolling:touch}',
      P+'._rf_tabs button{appearance:none;-webkit-appearance:none;border:0;background:transparent;font:600 12.5px/1 inherit;color:#5b6472;padding:10px 13px 9px;border-bottom:2px solid transparent;cursor:pointer;white-space:nowrap;flex:none;letter-spacing:.01em}',
      P+'._rf_tabs button:hover{color:#2b323e}',
      P+'._rf_tabs button.is-active{color:#141822;border-bottom-color:var(--brand);font-weight:800}',
      // fela allt nema virka flipann (keyrt á ._rf_card host-inum)
      P+'._rf_card[data-rftab]:not([data-rftab="yfirlit"]) ._rf_note,'+P+'._rf_card[data-rftab]:not([data-rftab="yfirlit"]) ._rf_note_meira,'+P+'._rf_card[data-rftab]:not([data-rftab="yfirlit"]) ._rf_info,'+P+'._rf_card[data-rftab]:not([data-rftab="yfirlit"]) ._rf_summa{display:none!important}',
      P+'._rf_card[data-rftab]:not([data-rftab="gatt"]) ._rf_gatt{display:none!important}',
      P+'._rf_card[data-rftab]:not([data-rftab="samskipti"]) ._samskipti-rf{display:none!important}',
      P+'._rf_card[data-rftab]:not([data-rftab="bygg"]) ._rf_tab_bygg{display:none!important}',
      P+'._rf_card[data-rftab]:not([data-rftab="skjol"]) ._rf_tab_skjol{display:none!important}',
      P+'._rf_card[data-rftab]:not([data-rftab="serverd"]) ._rf_tab_serverd{display:none!important}',
      P+'._rf_card[data-rftab]:not([data-rftab="hreyfingar"]) ._rf_tab_hreyfingar{display:none!important}',
      P+'._rfh_serverd{color:#f2c26b!important;text-decoration:underline!important;font-weight:700}',   // tengill í navy-haus: sást ekki í bláu á dökku
      // með flipum sést aðeins einn kafli → EINN KASSI hairlines eiga ekki við
      P+'._rf_card[data-rftab] ._rf_body>*+*{border-top:0!important}',
      P+'._rf_card[data-rftab] ._rf_samskipti_slot>*+*{border-top:0!important}',
      // ── NAVY PRÓFÍLHAUS (28.11.2026, Agnar: „brunaholf v4 þema" · mockup-markmið) ──────────────────────────────────
      //    Þrír klasar í navy-rönd: auðkenni+samband · Þjónustusamningur · Þjónustugátt. Flipaborðið undir á navy.
      //    V4-tókenar (535): navy #14325c→#0b2144, blek #fff/#dbe6f6, dauft #a9b8d0, aðgerð appelsínugul #ff6702, rautt merki #d62828.
      P+'._rf_profilhaus{display:flex;flex-wrap:wrap;align-items:stretch;gap:0;margin:0;padding:0;background:radial-gradient(130% 150% at 12% -10%,rgba(91,143,240,.22),transparent 58%),radial-gradient(90% 120% at 100% 0%,rgba(47,111,228,.14),transparent 60%),linear-gradient(180deg,#163463 0%,#0e2750 52%,#0a1f3e 100%);color:#fff;border-radius:11px 11px 0 0;box-shadow:inset 0 1px 0 rgba(255,255,255,.16),inset 0 0 0 1px rgba(150,185,235,.1),inset 0 -2px 0 rgba(0,0,0,.55),0 10px 22px -12px rgba(0,0,0,.6)}',
      P+'._rfh_col{flex:1 1 220px;min-width:210px;padding:14px 18px;display:flex;flex-direction:column;gap:5px;justify-content:center}',
      P+'._rfh_col+._rfh_col{box-shadow:inset 1px 0 0 rgba(0,0,0,.4),inset 2px 0 0 rgba(160,190,235,.14)}',
      P+'._rfh_id{flex:1.5 1 320px;flex-direction:row;align-items:center;gap:14px}',
      P+'._rfh_logo{flex:none;width:46px;height:46px;display:flex;align-items:center;justify-content:center;border-radius:11px;background:linear-gradient(180deg,rgba(255,255,255,.1),rgba(5,15,36,.5));box-shadow:inset 0 1px 0 rgba(255,255,255,.2),inset 0 0 0 1px rgba(160,190,235,.3),0 2px 6px rgba(0,0,0,.4)}',
      P+'._rfh_logo svg{width:23px;height:23px;stroke:#dbe6f6;fill:none;stroke-width:1.6}',
      P+'._rfh_name{font:800 21px/1.12 inherit;color:#fff;letter-spacing:.01em;text-shadow:0 1px 0 rgba(0,0,0,.4),0 0 18px rgba(140,180,255,.25)}',
      P+'._rfh_contact{display:flex;flex-wrap:wrap;gap:4px 16px;font:500 12.5px/1.35 inherit;color:#c8d4e8;margin-top:5px}',
      P+'._rfh_c{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}',
      P+'._rfh_ctitle{display:inline-flex;align-items:center;gap:7px;font:700 11px/1 inherit;letter-spacing:.09em;text-transform:uppercase;color:#aebdd6;margin-bottom:5px}',
      P+'._rfh_crow{font:500 13px/1.45 inherit;color:#dbe6f6;display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
      P+'._rfh_crow b{color:#fff;font-weight:700}',
      P+'._rfh_dim{color:#92a3bd}',
      // Línutáknin: dauf, taka lit af textanum í kring.
      P+'._rfh_i{width:14px;height:14px;flex:none;stroke:currentColor;fill:none;stroke-width:1.85;stroke-linecap:round;stroke-linejoin:round;opacity:.66}',
      P+'._rfh_ctitle ._rfh_i{width:14px;height:14px;opacity:.9;color:#ff9f5e}',
      P+'._rfh_crow ._rfh_i,'+P+'._rfh_c ._rfh_i{color:#9fb2d0;opacity:.8}',
      P+'._rfh_gatt{flex:1.2 1 270px}',
      P+'._rfh_pill{display:inline-flex;align-items:center;height:20px;padding:0 9px;border-radius:999px;font:700 11px/1 inherit;letter-spacing:.02em}',
      P+'._rfh_pill.vara{background:#d62828;color:#fff}',
      P+'._rfh_pill.gott{background:rgba(34,197,94,.2);color:#86efac;box-shadow:inset 0 0 0 1px rgba(74,222,128,.5)}',
      P+'._rfh_pill.ovirk{background:rgba(160,190,235,.16);color:#c8d4e8;box-shadow:inset 0 0 0 1px rgba(160,190,235,.3)}',
      P+'._rfh_gbtn{display:inline-flex;align-items:center;gap:7px;align-self:flex-start;margin-top:7px;height:31px;padding:0 14px;border:0;border-radius:8px;background:linear-gradient(180deg,rgba(255,255,255,.08),rgba(5,15,36,.5));color:#e6edf8;font:600 12.5px/1 inherit;cursor:pointer;box-shadow:inset 0 1px 0 rgba(255,255,255,.16),inset 0 0 0 1px rgba(160,190,235,.3),0 1px 3px rgba(0,0,0,.5)}',
      P+'._rfh_gbtn:hover{background:linear-gradient(180deg,rgba(255,255,255,.14),rgba(20,51,95,.6));color:#fff}',
      P+'._rfh_gbtn ._rfh_i{width:14px;height:14px;opacity:.85}',
      // Flipaborðið á navy þegar kortið er opið (yfirskrifar ljósu regluna að ofan — sama sértækni, kemur á eftir).
      P+'._rf_card.is-open ._rf_tabs{background:linear-gradient(180deg,#0c2347,#0a1f3e);border-bottom:1px solid rgba(0,0,0,.55);box-shadow:inset 0 1px 0 rgba(160,190,235,.1)}',
      P+'._rf_card.is-open ._rf_tabs button{color:#a9b8d0}',
      P+'._rf_card.is-open ._rf_tabs button:hover{color:#dbe6f6}',
      P+'._rf_card.is-open ._rf_tabs button.is-active{color:#fff;border-bottom-color:#ff6702}',
      P+'._rf_tabs button{display:inline-flex;align-items:center;gap:7px}',
      P+'._rf_tabs button ._rfh_i{width:15px;height:15px;opacity:.8}',
      P+'._rf_card.is-open ._rf_tabs button.is-active ._rfh_i{color:#ff9f5e;opacity:1}',
      // ── BRUNAKERFI Í SAMA YFIRLITI (2026-07-27, Claude Design „Brunayfirlit-v2") ──
      // Þjónusturofi (Bæði / 🧯 Slökkvitæki / 🚨 Brunakerfi), tölfluspjöld og
      // tvískiptar frumur — efri lína = slökkvitæki, neðri = brunakerfi.
      P+'.rf-svcbar{border-radius:13px;border:1px solid rgba(20,24,34,.25);background:linear-gradient(180deg,#d6dbe4,#c2c9d5);box-shadow:inset 0 2px 6px rgba(20,30,60,.22),inset 0 -1px 0 rgba(255,255,255,.75);padding:12px 14px;margin-bottom:12px}',
      P+'.rf-svcrow{display:flex;align-items:center;gap:10px;flex-wrap:wrap}',
      P+'.rf-svclab{font-size:11px;font-weight:700;letter-spacing:.1em;color:#5b6472}',
      P+'.rf-svcbtn{height:34px;padding:0 14px;border-radius:20px;border:1px solid rgba(20,24,34,.16);background:linear-gradient(180deg,#fdfdfe,#e3e7ee);color:#3a4250;font-family:inherit;font-size:12.5px;font-weight:600;cursor:pointer;white-space:nowrap}',
      P+'.rf-svcbtn:hover{filter:brightness(1.05)}',
      P+'.rf-svcbtn.is-on{border-color:#0a0b0d;background:'+METB+';color:#fff}',
      P+'.rf-svcsep{width:1px;height:24px;background:rgba(20,24,34,.14);margin:0 2px}',
      P+'.rf-leg{display:inline-flex;align-items:center;gap:6px;font-size:11.5px;color:#3a4250}',
      P+'.rf-leg i{width:11px;height:11px;border-radius:3px;display:inline-block;flex:none}',
      P+'.rf-bsearch{margin-left:auto;display:flex;align-items:center;gap:7px;min-width:200px;height:34px;padding:0 12px;border-radius:9px;background:#fff;border:1px solid rgba(20,24,34,.14)}',
      P+'.rf-bsearch input{flex:1;min-width:0;border:0;background:transparent;font:inherit;font-size:12.5px;color:#141822;outline:none;padding:0}',
      P+'.rf-stats{display:flex;gap:10px;margin-bottom:12px;flex-wrap:wrap}',
      P+'.rf-stat{flex:1 1 165px;min-width:165px;border-radius:14px;padding:12px 14px;box-shadow:inset 0 2px 0 rgba(255,255,255,.22),inset 0 -5px 10px -5px rgba(0,0,0,.55),0 12px 24px -14px rgba(0,0,0,.6)}',
      P+'.rf-stat__l{font-size:10px;font-weight:700;letter-spacing:.1em;color:rgba(255,255,255,.65)}',
      P+'.rf-stat__v{font-family:"JetBrains Mono",ui-monospace,monospace;font-size:20px;font-weight:700;color:#fff;margin-top:4px}',
      P+'.rf-stat__s{font-family:"IBM Plex Sans",-apple-system,"Segoe UI",sans-serif;font-size:11px;font-weight:400;color:rgba(255,255,255,.5);margin-left:8px}',
      P+'.rf-stat--byg{background:linear-gradient(180deg,#33373f,#1b1e24 55%,#0a0b0e);border:1px solid #0a0b0d}',
      P+'.rf-stat--sl{background:linear-gradient(180deg,#1c3d8c,#12296b 55%,#060f2e);border:1px solid #060f2e}',
      P+'.rf-stat--br{background:linear-gradient(180deg,#6c1014,#450a0d 55%,#1a0304);border:1px solid #1a0304}',
      P+'.rf-stat--od{background:linear-gradient(180deg,#8a6414,#5e430c 55%,#241804);border:1px solid #241804}',
      P+'.rf-stack{display:flex;flex-direction:column;align-items:center;gap:2px}',
      P+'.rf-stack>span{min-height:17px;display:flex;align-items:center;justify-content:center}',
      // ── Tæki-dálkurinn: TVÆR FASTAR AKREINAR (2026-09-02, ósk Agnars) ────────
      // Áður voru pillan og SLT/BSL/RS-yfirlitið eitt MIÐJAÐ par, svo pillan
      // færðist eftir því hvort yfirlitið væri til staðar: mælt á 71 röðum stóð
      // hún í ÁTTA mismunandi x-stöðum, 39px flakk (með yfirliti −17…−10, án
      // þess +19/+22) — engin bein lína niður. Og parið þurfti ~120px í 85px
      // frumu, svo það flæddi ~34px inn í næsta dálk („troða sér inn á
      // tækjayfirlitið"). Fastar akreinar leysa hvort tveggja: pillan á alltaf
      // sömu 48px og yfirlitið sínar 66px, svo hvorugt gengur á hitt.
      P+'.rf-tbl td.rf-cnt-cell{padding-left:4px;padding-right:4px}',
      P+'.rf-tbl td.rf-cnt-cell .rf-stack>span{display:grid;grid-template-columns:48px minmax(0,66px);column-gap:8px;justify-content:center;align-items:center}',
      // Pillan fyllir akreinina — jafnbreiðar pillur gefa beina línu á BÁÐUM
      // köntum, óháð því hvort talan er 8 eða 65.
      P+'.rf-tbl td.rf-cnt-cell .rf-cnt{width:100%}',
      P+'.rf-tbl td.rf-nextcell .rf-stack{align-items:flex-start}',
      P+'.rf-cnt{height:17px;display:inline-flex;align-items:center;justify-content:center;gap:4px;font-family:"JetBrains Mono",ui-monospace,monospace;font-size:11px;font-weight:700;color:#fff;border-radius:6px;padding:0 8px;box-shadow:inset 0 1px 0 rgba(255,255,255,.28),0 2px 4px -2px rgba(0,0,0,.4);text-shadow:0 1px 1px rgba(0,0,0,.3);white-space:nowrap}',
      P+'.rf-cnt em{font-style:normal;font-size:9px}',
      P+'.rf-cnt--sl{background:linear-gradient(145deg,#2a4c8f,#12296b 55%,#060f2e);border:1px solid #060f2e}',
      P+'.rf-cnt--br{background:linear-gradient(145deg,#8a1c22,#560c10 55%,#1a0304);border:1px solid #1a0304}',
      // Búnaðargreining: lítil „pera“ fremst í pillunni — GRÆN og lýsandi þegar greining er til, annars dauf og slökkt (Agnar 23.10.2026)
      P+'.rf-cnt{position:relative}',
      P+'.rf-cnt::before{content:"";position:absolute;left:3px;top:50%;margin-top:-3px;width:6px;height:6px;border-radius:50%;box-sizing:border-box;border:1px solid rgba(200,210,225,.55);opacity:.3;pointer-events:none}',
      P+'.rf-cnt.rf-bgr::before{background:radial-gradient(circle at 35% 30%,#b6ffd6,#2fc973 55%,#0f7a3e);border-color:#0b5a2c;opacity:1;box-shadow:0 0 4px rgba(60,225,135,.8)}',
      P+'.rf-cnt.is-zero{color:rgba(255,255,255,.42)}',
      P+'.rf-yh__k{display:flex;flex-direction:column;gap:2px;margin-top:5px}',
      P+'.rf-yh__k i{font-style:normal;font-size:9px;font-weight:700;letter-spacing:.06em}',
      P+'.rf-yh__k i.sl{color:#8fb0ff}',
      P+'.rf-yh__k i.br{color:#ff9a92}',
      P+'.rf-tblfoot{display:flex;align-items:center;gap:12px;padding:10px 15px;background:linear-gradient(180deg,#f1f4f9,#e7ebf2);border-top:1px solid rgba(20,24,34,.09);font-size:12px;color:#6b7686;flex-wrap:wrap}',
      P+'.rf-tblfoot b{color:#3a4250}',
      P+'.rf-nores{padding:16px;text-align:center;color:#9098a6;font-size:13px}',
      // Byggingar-flipinn: ljós vinnuflötur með navy aðgerðum og litum fyrir stöðu.
      B+'.rf-build-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:0 0 14px}',
      B+'.rf-build-title{margin:0;color:#142c4b;font-size:22px;font-weight:750;line-height:1.25}',
      B+'.rf-build-add{display:inline-flex;align-items:center;gap:7px;min-height:34px;padding:6px 12px;border:1px solid #1b3c64;border-radius:8px;background:#173659;color:#fff;font:inherit;font-size:13px;font-weight:600;line-height:1.25;cursor:pointer}',
      B+'.rf-build-add:hover{background:#234971}',
      B+'.rf-chiprow{gap:7px;margin-bottom:12px}',
      B+'.rf-pill{padding:3px 9px;border-radius:6px;box-shadow:none;text-shadow:none}',
      B+'.rf-pill--done{background:#ebf6ef;color:#16643d;border-color:#cee7d8}',
      B+'.rf-pill--pending{background:#fff6e8;color:#795215;border-color:#efe0c3}',
      B+'.rf-pill--overdue{background:#fceff1;color:#9d2737;border-color:#f1d5da}',
      B+'.rf-gold{background:#fbf6eb;border-color:#eadcbd;box-shadow:none;color:#533b18}',
      B+'.rf-gold__l,'+B+'.rf-gold__s{color:#725825}',
      B+'.rf-gold__v{color:#493215}',
      B+'.rf-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}',
      B+'.rf-stat{min-width:0;padding:10px 13px;background:#f7f9fc;border:1px solid #dfe7f0;border-radius:9px;box-shadow:none}',
      B+'.rf-stat__l{color:#526983;letter-spacing:.045em;line-height:1.3}',
      B+'.rf-stat__v{display:flex;align-items:baseline;gap:7px;flex-wrap:wrap;font:750 21px/1.2 "IBM Plex Sans",system-ui,sans-serif;font-variant-numeric:tabular-nums;color:#193659}',
      B+'.rf-stat__s{margin:0;color:#526680}',
      B+'.rf-stat--sl{background:#f1f6fc;border-color:#dce7f4}',
      B+'.rf-stat--br{background:#f6f3fa;border-color:#e8dff0}',
      B+'.rf-stat--od{background:#fbf4f3;border-color:#f1dfdc}',
      B+'.rf-stat--od .rf-stat__v{color:#962c3c}',
      B+'.rf-svcbar{padding:8px 10px;background:#edf3fa;border-color:#dce6f2;border-radius:9px;box-shadow:none}',
      B+'.rf-svcrow{gap:7px}',
      B+'.rf-svcbtn{padding-inline:11px;border-radius:7px;border-color:#d4dfec;background:#fff;color:#2a4564}',
      B+'.rf-svcbtn.is-on{background:#193b62;border-color:#193b62;color:#fff}',
      B+'.rf-bsearch{min-width:0;flex:0 1 225px;border-color:#d4dfec;border-radius:7px}',
      B+'.rf-bsearch:focus-within{outline:2px solid #517eaf;outline-offset:1px}',
      B+'.rf-tblwrap{border-color:#dce5ef;border-radius:9px}',
      B+'.rf-tbl thead tr{background:#edf3fa}',
      B+'.rf-tbl th{color:#203d60;background:#edf3fa;padding-block:9px;border-bottom:1px solid #dce5ef;letter-spacing:.045em}',
      B+'.rf-tbl th .rf-yh__k i.sl{color:#3e6290}',
      B+'.rf-tbl th .rf-yh__k i.br{color:#94515a}',
      B+'.rf-tbl tbody tr+tr td{border-top:1px solid #edf1f6}',
      B+'.rf-tblfoot{background:#f7f9fc;border-top-color:#e4ebf3;color:#4e627a}',
      B+'.rf-tblwrap--empty .rf-tblscroll,'+B+'.rf-tblwrap--empty .rf-tblfoot{display:none}',
      B+'.rf-build-empty{text-align:center;background:#f8fafd;padding:25px 14px;color:#526983}',
      B+'.rf-build-empty svg{display:block;width:23px;height:23px;margin:0 auto 8px;stroke:#6382a7;fill:none;stroke-width:1.6;stroke-linejoin:round}',
      B+'.rf-build-empty strong{display:block;color:#253f5d;font-size:14px}',
      B+'.rf-build-empty p{margin:4px 0 0;font-size:12.5px}',
      B+'.rf-build-key{margin-top:9px;color:#526983;font-size:12px}',
      B+'.rf-build-key summary{cursor:pointer;font-weight:600;width:fit-content}',
      B+'.rf-build-key ul{margin:6px 0 0;padding-inline-start:19px;line-height:1.55}',
      // ── Fínpússun (17.12.2026, verk 3fdb49ab) ──
      // Síustikan: síur → leit (vex í lausa plássið) → aukastýringar í eigin hópi lengst til hægri.
      B+'.rf-bsearch{margin-left:0;flex:1 1 200px;max-width:360px}',
      B+'.rf-svctools{display:inline-flex;align-items:center;gap:7px;flex-wrap:wrap;margin-left:auto;padding-left:9px;border-left:1px solid rgba(120,140,170,.35)}',
      // Tekjurnar eru aukareitur, ekki stöðumerki: afmarkaðar með skilum frá pillunum.
      B+'.rf-goldrow{padding-left:10px;border-left:1px solid rgba(120,140,170,.35)}',
      // Heiti eignar og næsta skoðun lesast fyrst í röðinni (ekki í dökka V4 — þar ræður 538/545 litnum).
      '#view-rekstrarfelog:not([data-rf-thema="v4"]) .rf-buildings .rf-bname,#view-rekstrarfelog:not([data-rf-thema="v4"]) .rf-buildings .rf-bname a{color:#142c4b;font-weight:650}',
      '#view-rekstrarfelog:not([data-rf-thema="v4"]) .rf-buildings .rf-next--ok{color:#193659;font-weight:600}',
      // Þrjár stöður: tómur listi (með aðgerð), engin leitarniðurstaða (með „Hreinsa leit"), hleðsla/villa (P — utan flipans).
      B+'.rf-build-empty .rf-build-empty-add{margin-top:12px}',
      B+'.rf-nores-clear{margin-left:6px;min-height:30px;padding:4px 11px;border:1px solid #d4dfec;border-radius:7px;background:#fff;color:#193b62;font:inherit;font-size:12.5px;font-weight:600;cursor:pointer}',
      B+'.rf-nores-clear:hover{background:#edf3fa}',
      B+'.rf-nores{color:#526983}',
      P+'.rf-build-loading{padding:18px 16px;color:#526983;font-size:13px}',
      P+'.rf-build-error{margin:12px 16px;padding:11px 14px;border:1px solid #f1d5da;border-left:4px solid #b91c1c;border-radius:8px;background:#fdf2f3;color:#8f1d2a;font-size:13px}',
      '@media(max-width:760px),(pointer:coarse) and (max-device-width:700px){'+B+'.rf-stats{grid-template-columns:repeat(2,minmax(0,1fr))}'+B+'.rf-stat:last-child:nth-child(odd){grid-column:1/-1}'+B+'.rf-bsearch{flex-basis:100%;max-width:none;margin-left:0}'+B+'.rf-svctools{margin-left:0;padding-left:0;border-left:0}'+B+'.rf-goldrow,'+B+'.rf-gold{margin-left:0}'+B+'.rf-goldrow{padding-left:0;border-left:0;padding-top:8px;border-top:1px solid rgba(120,140,170,.35)}}',
      B+'.rf-tek__v{color:#193659}',
      B+'.rf-tek__lines>span{color:#526680}',
      // ── SPJÖLD (29.11.2026, Agnar: „bæta við card view með hverri eign"): sama tafla, ein bygging á hverju spjaldi.
      // Aðeins útlit — raðirnar, takkarnir og akstursmerkið eru þau sömu (engin ný gagnaleið). Hrunið spjald = mynd, nafn, heimilisfang, tölur;
      // ▸ opnar nótu, ártalsstrimil, akstur og aðgerðir.
      'html body #view-rekstrarfelog .rf-tblwrap.rf-spjold .rf-tblscroll{overflow:visible}',
      'html body #view-rekstrarfelog .rf-tblwrap.rf-spjold table.rf-tbl{display:block!important;min-width:0!important;width:100%!important;overflow:visible!important;table-layout:auto}',
      'html body #view-rekstrarfelog .rf-tblwrap.rf-spjold table.rf-tbl>colgroup,html body #view-rekstrarfelog .rf-tblwrap.rf-spjold table.rf-tbl>thead{display:none!important}',
      'html body #view-rekstrarfelog .rf-tblwrap.rf-spjold table.rf-tbl>tbody{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:12px;padding:12px}',
      'html body #view-rekstrarfelog .rf-tblwrap.rf-spjold tr._rf_norow{grid-column:1/-1}',
      'html body #view-rekstrarfelog .rf-tblwrap.rf-spjold tr.rf-bldrow{display:grid!important;grid-template-columns:minmax(0,1fr);border:1px solid #dce5ef;border-radius:12px;overflow:hidden;background:#fff!important;box-shadow:0 2px 8px -5px rgba(10,20,50,.3);min-height:0!important;position:relative}',
      'html body #view-rekstrarfelog .rf-tblwrap.rf-spjold tr.rf-bldrow[style*="none"]{display:none!important}',
      'html body #view-rekstrarfelog .rf-tblwrap.rf-spjold tr.rf-bldrow>td{display:block;position:static!important;border:0!important;box-shadow:none!important;padding:5px 12px!important;background:transparent!important;min-width:0;min-height:0!important;height:auto!important;text-align:left!important;white-space:normal}',
      'html body #view-rekstrarfelog .rf-tblwrap.rf-spjold tr.rf-bldrow>td.rf-cellname{position:relative!important;padding:0!important}',
      'html body #view-rekstrarfelog .rf-tblwrap.rf-spjold .rf-rail{top:0;left:0;right:0;bottom:auto;width:auto;height:4px;border-radius:0;z-index:2}',
      'html body #view-rekstrarfelog .rf-tblwrap.rf-spjold .rf-cellinner{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:0;min-height:0}',
      'html body #view-rekstrarfelog .rf-tblwrap.rf-spjold .rf-bmynd{grid-column:1/-1;width:100%!important;height:128px!important;margin:0!important;border:0;border-radius:0;box-shadow:none}',
      'html body #view-rekstrarfelog .rf-tblwrap.rf-spjold .rf-bmynd img{object-fit:cover}',
      'html body #view-rekstrarfelog .rf-tblwrap.rf-spjold .rf-nameid{padding:6px 12px 2px 0}',
      'html body #view-rekstrarfelog .rf-tblwrap.rf-spjold .rf-bname{font-size:16px;white-space:normal}',
      'html body #view-rekstrarfelog .rf-tblwrap.rf-spjold .rf-baddr{display:block;font-size:13.5px;white-space:normal}',
      'html body #view-rekstrarfelog .rf-tblwrap.rf-spjold .rf-bldsum-cell{white-space:normal}',
      'html body #view-rekstrarfelog .rf-tblwrap.rf-spjold .rf-bldrow.is-collapsed>td.rf-bldsum-cell{display:block}',
      'html body #view-rekstrarfelog .rf-tblwrap.rf-spjold .rf-bldrow.is-collapsed>td.rf-notacell,html body #view-rekstrarfelog .rf-tblwrap.rf-spjold .rf-bldrow.is-collapsed>td.rf-cnt-cell,html body #view-rekstrarfelog .rf-tblwrap.rf-spjold .rf-bldrow.is-collapsed>td.rf-tekjur-cell,html body #view-rekstrarfelog .rf-tblwrap.rf-spjold .rf-bldrow.is-collapsed>td._rf_akcell,html body #view-rekstrarfelog .rf-tblwrap.rf-spjold .rf-bldrow.is-collapsed>td.rf-nextcell,html body #view-rekstrarfelog .rf-tblwrap.rf-spjold .rf-bldrow.is-collapsed>td.rf-actionscell{display:none!important}',
      'html body #view-rekstrarfelog .rf-tblwrap.rf-spjold .rf-bldrow:not(.is-collapsed)>td.rf-bldsum-cell{display:none}',
      'html body #view-rekstrarfelog .rf-tblwrap.rf-spjold .rf-bldrow>td.rf-actionscell{white-space:nowrap}',
      'html body #view-rekstrarfelog .rf-tblwrap.rf-spjold .rf-bldrow>td.rf-yh-cell{overflow-x:auto}',
      // mobile
      '@media(max-width:640px),(pointer:coarse) and (max-device-width:700px){'+
        P+'.rf-search{width:100%;margin-left:0}'+
        P+'.rf-page{padding:16px 12px 50px}'+
        P+'.rf-bsearch{margin-left:0;width:100%}'+
        // 390px: sticky name so the site identity stays readable while the
        // rest of the Brunastál table still scrolls horizontally — no new UI.
        P+'.rf-tbl{min-width:980px;font-size:13px}'+
        P+'.rf-tbl th:first-child,'+P+'.rf-tbl td.rf-cellname{position:sticky;left:0;z-index:1;background:#fff!important;box-shadow:4px 0 8px -6px rgba(10,20,50,.35)}'+
        P+'.rf-tbl thead th:first-child{background:'+METB+'!important;z-index:2}'+
        P+'.rf-tbl tbody tr:nth-child(even) td.rf-cellname{background:#fbfcfe!important}'+
        P+'.rf-tbl tbody tr:hover td.rf-cellname{background:#f3f6fc!important}'+
        P+'.rf-tbl tbody td{padding:0 8px!important}'+
        // Taflan skreppur í 760px hér, svo föstu akreinarnar (48+8+66) komast
        // ekki fyrir — efnis-stærð í staðinn. Beina línan á við Skjá/Töflu.
        P+'.rf-tbl td.rf-cnt-cell .rf-stack>span{grid-template-columns:auto auto;column-gap:6px}'+
        P+'.rf-bname{font-size:16px}'+
        P+'.rf-baddr{font-size:14px}'+
        P+'.rf-bldrow{min-height:44px}'+
        P+'.rf-cellname{min-height:44px}'+
        P+'.rf-bldtoggle{width:44px;min-width:44px;min-height:44px}'+
        P+'.rfa__pad{padding:10px 10px}'+
        P+'.rf-acclist{gap:8px}'+
        P+'.rfa__head{padding:10px 12px;gap:10px}'+
        P+'.rfa__logo{width:36px;height:36px;border-radius:10px}'+
        P+'.rfa__name{font-size:16px}'+
        P+'.rfa__chev{width:28px;height:28px}'+
      '}',
      // Síma-úttekt 2026-07-30 (mælt): .rfa__pills var flex:none svo pillu-röðin
      // hélt fullri breidd og NAFNIÐ (flex:1 + ellipsis) fór í 0 px — félags-
      // nöfnin ólæsileg á síma. Pillurnar vefjast nú og víkja fyrir nafninu.
      // #_rf_add (haus-hnappurinn) stóð 67 px út fyrir skjáinn — hausinn fær
      // wrap og hnapparnir fulla breidd í röðinni.
      '@media(max-width:560px),(pointer:coarse) and (max-device-width:700px){'+
        P+'.rfa__pills{flex:0 1 auto;flex-wrap:wrap;justify-content:flex-end;max-width:55%}'+
        // 22.10.2026 (verk a125f4ba, mælt 21.10 á 390 px: nafnið nær að 178 px en pillurnar byrja 85–135 px á öllum 16
        // félögum): min-width sat á .rfa__name, en foreldrið .rfa__id er flex:1;min-width:0 og minnkaði samt — nafnið
        // flæddi út yfir „N byggingar". Lágmarkið fer á flex-atriðið sjálft (.rfa__id); nafnið styttist með … innan þess.
        P+'.rfa__id{min-width:120px;flex:1 1 0}'+
        P+'.rfa__name{min-width:0;max-width:100%}'+
        P+'.rf-phead>*{min-width:0}'+
        P+'.rf-phead .rf-btn{flex:1 1 auto;justify-content:center}'+
        // Hnappa-spanið í hausnum ber INLINE margin-left:auto;display:inline-flex
        // (sjá render í mode()) — inline vinnur nema með !important. Á síma fer
        // spanið í fulla breidd og vefur, svo #_rf_add endi ekki utan skjás.
        P+'.rf-phead>span{margin-left:0!important;display:flex!important;flex-wrap:wrap!important;flex:1 1 100%;gap:8px!important;min-width:0}'+
        P+'.rf-btn{min-height:44px!important;height:44px!important;font-size:16px!important}'+
        P+'.rfa__name{font-size:16px}'+
      '}',
      // --- vörn gegn patch 245 (Brunastál content-skin) sem málar .view
      //     input/thead/table með !important — okkar útlit VERÐUR að vinna ---
      P+'.rf-search input, '+P+'.rf-search input[type="text"]{background:transparent!important;border:0!important;box-shadow:none!important;height:auto!important;padding:0!important;border-radius:0!important;color:#141822!important}',
      P+'.rf-tbl thead tr, '+P+'.rf-tbl thead{background:'+METB+'!important}',
      P+'.rf-tbl thead th{background:transparent!important;color:#f0f2f5!important;box-shadow:none!important;padding:10px 12px!important;font-size:10.5px!important;letter-spacing:.08em!important}',
      // 2026-08-07 (Agnar: „reduce the height by 20% per line") — lóðrétta
      // paddingið var stærsti hæðargjafinn (11px × 2 = 22px af ~54px röð).
      // 6px × 2 + þéttara línubil á nafn/heimilisfang = ~20% lægri röð.
      // 2026-08-26 (Heimaleiga): Brunastál 153 row = 7px/44px nowrap. Override
      // the 6px padding with the same density so wrapping names don't inflate
      // the accordion past the fold.
      P+'.rf-tbl tbody td{border:0!important;padding:5px 10px!important;background:transparent!important;vertical-align:middle!important}',
      P+'.rf-tbl tbody tr{min-height:44px}',
      P+'.rf-tbl tbody tr:nth-child(even){background:#fbfcfe!important}',
      P+'.rf-tbl tbody tr:hover{background:#f3f6fc!important}',
      P+'.rfa__head{background:'+HERO+'!important;border:0!important;box-shadow:none!important;text-shadow:none!important;border-radius:0!important;height:auto!important}',
      P+'.rfa__chev, '+P+'.rfa__logo{background:rgba(255,255,255,.1)!important;border:1px solid rgba(255,255,255,.18)!important;box-shadow:none!important}',
      P+'.rf-btn{background:'+METB+'!important;color:#fff!important;border:1px solid #0a0b0d!important;text-shadow:none!important;box-shadow:none!important;border-radius:10px!important;height:38px!important}',
      P+'.rf-btn.is-on{border-color:#4a6ae8!important;box-shadow:0 0 0 1px #4a6ae8,inset 0 1px 0 rgba(255,255,255,.12)!important}',
      P+'.rf-cellname{padding-left:16px!important}',
      // sömu varnir fyrir nýju brunakerfis-hlutana (245 málar .view input/th/button)
      P+'.rf-bsearch input, '+P+'.rf-bsearch input[type="text"]{background:transparent!important;border:0!important;box-shadow:none!important;height:auto!important;padding:0!important;border-radius:0!important;color:#141822!important}',
      // 245/230 mála .view input sem 42px hvítan múrstein — ferðanótan á að vera
      // ein punktalína (Sími OG Skjár).
      P+'.rf-tbl input.rf-plannote,'+P+'.rf-tbl input._rf-plannote,'+P+'.rf-tbl input.rf-plannote[type="text"]{height:22px!important;min-height:22px!important;max-height:22px!important;padding:0 2px!important;border:0!important;border-bottom:1px dotted #c3c9d3!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;width:100%!important;min-width:0!important;font-size:12px!important}',
      P+'.rf-tbl{display:table!important}',
      P+'.rf-tbl thead th.rf-yh{font-family:"JetBrains Mono",ui-monospace,monospace!important;font-size:12.5px!important;letter-spacing:0!important;text-transform:none!important;color:#fff!important;vertical-align:middle!important;padding:8px 6px!important}',
      P+'.rf-svcbtn{text-shadow:none!important;box-shadow:none!important;height:34px!important;border-radius:20px!important}',
      P+'.rf-svcbtn.is-on{background:'+METB+'!important;color:#fff!important;border:1px solid #0a0b0d!important}',
      // Sími/appmode (261): .view button{min-height:50px} + input{52px} blésu
      // hverja byggingaröð. Sama undantekning og #ars-main í 261.
      'body.appmode #view-rekstrarfelog .rf-tbl button:not(.rf-bldtoggle),body.appmode #view-rekstrarfelog .rf-svcbtn{min-height:0!important;height:auto!important;padding-top:2px!important;padding-bottom:2px!important;font-size:13px!important;line-height:1.1!important}',
      'html[data-viewmode="mobile"] #view-rekstrarfelog .rf-tbl input.rf-plannote,html[data-viewmode="mobile"] #view-rekstrarfelog .rf-tbl input._rf-plannote,body.appmode #view-rekstrarfelog .rf-tbl input.rf-plannote,body.appmode #view-rekstrarfelog .rf-tbl input._rf-plannote{min-height:22px!important;height:22px!important;font-size:16px!important;padding:0 2px!important;border:0!important;border-bottom:1px dotted #c3c9d3!important;border-radius:0!important;background:transparent!important}',
      'body.appmode #view-rekstrarfelog .rf-tbl td{font-size:13px!important;padding:0 8px!important}',
      'body.appmode #view-rekstrarfelog .rf-bname{font-size:16px!important}',
      'body.appmode #view-rekstrarfelog .rf-btn{min-height:44px!important;height:44px!important;font-size:16px!important;padding-top:0!important;padding-bottom:0!important}',
      'body.appmode #view-rekstrarfelog .rf-tbl .rf-bldtoggle{min-width:44px!important;min-height:44px!important;height:44px!important;padding:0!important}',
      '@media(max-width:560px),(pointer:coarse) and (max-device-width:700px){'+
        P+'.rf-btn{min-height:44px!important;height:44px!important;font-size:16px!important;padding-top:0!important;padding-bottom:0!important}'+
        P+'.rf-bname{font-size:16px!important}'+
        P+'.rfa__name{font-size:16px!important}'+
      '}',
      // Síma-kram 30.11.2026 (Agnar: „the names of the companies and buildings get cramped up in the mobile view"):
      // 1) fela „byggingar"-orðið — 🏢-táknið + talan duga, pillu-röðin styttist; 2) þétt kort (.rfa--wrap, bæði
      //    🚨+⚠) fá pillurnar á aðra línu svo félagsnafnið haldist heilt; 3) navy-prófílhausinn (._rfh_*) fær
      //    min-width:0 svo nafn/samband flæði ekki út (flæddi 51px). Mælt á 375px, uid-10: 0 skörun, 14 kort ein
      //    lína, 3 þétt í tvær, 0 lárétt skrun. Kemur Á EFTIR eldri 560-blokkinni svo það trompi max-width:55%.
      '@media(max-width:560px),(pointer:coarse) and (max-device-width:700px){'+
        P+'.rfa__head{gap:10px}'+
        P+'.rfa__id{min-width:96px}'+
        P+'.rfa__name{font-size:16px}'+
        P+'.rfa__pills{gap:6px}'+
        P+'.rf-pill{padding:4px 10px}'+
        P+'.rfa--wrap .rfa__head{flex-wrap:wrap;row-gap:6px}'+
        P+'.rfa--wrap .rfa__pills{flex:1 1 100%;max-width:none;justify-content:flex-end;padding-left:46px}'+
        P+'._rfh_idtxt{min-width:0}'+
        P+'._rfh_name{overflow:hidden;text-overflow:ellipsis}'+
        P+'._rfh_contact{min-width:0}'+
        P+'._rfh_c{min-width:0}'+
        P+'._rfh_c>span{white-space:normal;overflow-wrap:anywhere}'+
      '}'
    ].join('\n');
    document.head.appendChild(s);
  }

  // ---- data load/save via AppSettings (fallback to localStorage) ----
  function getRawData(){
    // 17.09.2026 yfirferð: þögnin er RÉTT hér — þetta er LESTUR með þrepaskiptu
    // varaplani (AppSettings → localStorage → SEED). Ekkert glatast við bilun.
    try {
      if (window.AppSettings && typeof AppSettings.path==='function'){
        var b = AppSettings.path('rekstrarfelog');
        if (b && typeof b==='object' && Object.keys(b).length) return b;
      }
    } catch(e){}
    try { var l=JSON.parse(localStorage.getItem('_slokk_rekstrarfelog')||'null'); if(l) return l; } catch(e){}
    return SEED;
  }

  // 2026-07-12 (verkefnalisti ca49007e): nýju rekstrarfélögin (Pizzan, Colas,
  // Aðalskoðun, Steypustöðin, Center Hótel, Endurvinnslan, Vélrás, Vélsmiðja
  // Orms og Víglundar …) voru sett á customers_base.rekstrarfelag EN birtust
  // ekki því síðan las AÐEINS handvirka AppSettings-listann (getRawData). Nú
  // lesum við líka LIFANDI rekstrarfélög úr gagnagrunninum og fléttum þeim inn:
  //  · alveg ný rekstrarfélög → bætast við með öllum staðum sínum.
  //  · rekstrarfélög sem eru þegar til (curated) → staðir sem vantar bætast
  //    við (dedup á kt::nafn) svo nýmerktar byggingar birtist, en handvirku
  //    tölvupóstarnir/drive-hlekkirnir haldast ósnertir.
  // Staðirnir eru rekstrarfélög-með-margar-staðsetningar → ALDREI sameinaðir.
  var _liveRF = null; // { name: [{kt,nafn,heimilisfang}] }
  var _liveRFPromise = null;
  async function ensureLiveRF(){
    if (_liveRF) return _liveRF;
    if (_liveRFPromise) return _liveRFPromise;
    _liveRFPromise = (async function(){
      var out = {};
      var f0 = _frFail;
      var SB = window.__vdaSB || (window.DB && DB.sb);
      // 28.11.2026 (Agnar: „tómt" — félögin sýndu 0 byggingar eftir endurhleðslu beint á Rekstrarfélög): tengingin við gagnagrunninn
      // er ekki alltaf tilbúin í fyrstu teikningu. Áður festist þá TÓMUR listi (_liveRF = {}) út lotuna. Nú er beðið eftir tengingunni
      // (allt að 20 sek.) og brást hún samt telst það misheppnuð sókn: reynt aftur og viðvörun sýnd.
      for (var w = 0; !SB && w < 80; w++) { await new Promise(function(r){ setTimeout(r, 250); }); SB = window.__vdaSB || (window.DB && DB.sb); }
      try {
        if (!SB) throw new Error('gagnagrunnstenging ekki tilbúin');
        // base rows carrying a rekstrarfelag
        var bases = {}; // base_id -> rekstrarfelag
        // báðar töflur sóttar með samhliða blaðsíðum (var 2+2 raðbundnar sóknir)
        var baseRows = await fetchAllRows(SB, 'customers_base', 'id,nafn,kennitala,heimilisfang,rekstrarfelag',
          function(q){ return q.not('rekstrarfelag','is',null); });
        baseRows.forEach(function(b){
          if(!b.rekstrarfelag) return;
          bases[b.id] = b.rekstrarfelag;
          (out[b.rekstrarfelag]||(out[b.rekstrarfelag]=[]));
        });
        // fyrirtaeki locations that belong to those bases → the buildings/sites
        var baseIds = Object.keys(bases).map(function(x){return parseInt(x,10);});
        if (baseIds.length){
          var siteCols = 'id,nafn,kennitala,heimilisfang,netfang,simi,customer_base_id,bokunarnumer,stadur_nr,plan_note,er_i_thjonustu';
          var alive = function(q){ return q.is('deleted_at', null); };
          var siteRows = await fyrirtaekiIn(SB, siteCols, 'customer_base_id', baseIds, alive);
          // Recover sites that share a tagged base's kennitala but are not
          // linked (customer_base_id null). Never steal a site already pinned
          // to another base. Never merge rows — kt+stadur_nr is the identity.
          var ktToRek = {}, ktList = [];
          baseRows.forEach(function(b){
            var d = digits(b.kennitala);
            if (d && d.length === 10 && b.rekstrarfelag) {
              ktToRek[d] = b.rekstrarfelag;
              var dash = d.slice(0,6)+'-'+d.slice(6);
              if (ktList.indexOf(dash) < 0) ktList.push(dash);
              if (ktList.indexOf(d) < 0) ktList.push(d);
            }
          });
          if (ktList.length) {
            var byKt = await fyrirtaekiIn(SB, siteCols, 'kennitala', ktList, alive);
            var seen = {};
            siteRows.forEach(function(f){ if (f && f.id != null) seen[f.id] = 1; });
            byKt.forEach(function(f){
              if (!f || f.id == null || seen[f.id]) return;
              if (f.customer_base_id != null) return; // linked elsewhere — don't steal
              seen[f.id] = 1;
              siteRows.push(f);
            });
          }
          var pushed = {};
          siteRows.forEach(function(f){
            if (!f || f.id == null || pushed[f.id]) return;
            var rek = bases[f.customer_base_id];
            if (!rek && (f.customer_base_id == null || f.customer_base_id === '')) rek = ktToRek[digits(f.kennitala)];
            if (!rek) return;
            pushed[f.id] = 1;
            (out[rek]||(out[rek]=[])).push({
              co_id: f.id,
              kt: f.kennitala||'',
              nafn: f.nafn||'',
              heimilisfang: f.heimilisfang||'',
              netfang: f.netfang||'',
              simi: f.simi||'',
              customer_base_id: f.customer_base_id,
              bokunarnumer: f.bokunarnumer||'',
              stadur_nr: f.stadur_nr,
              plan_note: f.plan_note||'',
              er_i_thjonustu: f.er_i_thjonustu !== false
            });
          });
          // 26.10.2026 (Agnar: „allar kennitölurnar eru á þeirra vegum, þeir eru að sjá um öll málin tengt fasteignunum"):
          // handskráðu kennitölurnar í skránni (AppSettings.rekstrarfelog[nafn].buildings) telja LÍKA með sem lifandi staðir
          // félagsins — húsfélagið Laugavegi 42 (base merkt Eignaumsjón) birtist þá undir Heimaleigu líka, með sömu
          // fyrirtaeki-röð (co_id) og hjá hinu félaginu. Sama regla og gáttin (baseHopur í _portal.cjs). Merkt _umsjon.
          try {
            var raw = getRawData(), cur = {};
            Object.keys(raw).forEach(function(nm){ (((raw[nm]||{}).buildings)||[]).forEach(function(b){ var d = digits(b && b.kt); if (d && d.length === 10 && !cur[d]) cur[d] = nm; }); });
            var curKts = Object.keys(cur);
            if (curKts.length) {
              var ktAll = []; curKts.forEach(function(d){ ktAll.push(d, d.slice(0,6)+'-'+d.slice(6)); });
              var curBases = await fetchAllIn(SB, 'customers_base', 'id,nafn,kennitala', 'kennitala', ktAll, null);
              var curById = {}; curBases.forEach(function(b){ var d = digits(b.kennitala); if (cur[d] && bases[b.id] !== cur[d]) curById[b.id] = cur[d]; });
              var curIds = Object.keys(curById).map(function(x){ return parseInt(x,10); });
              if (curIds.length) {
                var have = siteRows.filter(function(f){ return f && curById[f.customer_base_id]; });
                var vantar = curIds.filter(function(id){ return !bases[id]; });
                if (vantar.length) have = have.concat(await fyrirtaekiIn(SB, siteCols, 'customer_base_id', vantar, alive));
                have.forEach(function(f){
                  if (!f || f.id == null) return;
                  var nm = curById[f.customer_base_id]; if (!nm) return;
                  var L = out[nm] || (out[nm] = []);
                  if (L.some(function(s){ return s.co_id === f.id; })) return;
                  L.push({ co_id: f.id, kt: f.kennitala||'', nafn: f.nafn||'', heimilisfang: f.heimilisfang||'', netfang: f.netfang||'', simi: f.simi||'',
                    customer_base_id: f.customer_base_id, bokunarnumer: f.bokunarnumer||'', stadur_nr: f.stadur_nr, plan_note: f.plan_note||'',
                    er_i_thjonustu: f.er_i_thjonustu !== false, _umsjon: true });
                });
              }
            }
          } catch(e){ console.warn('[rekstrarfelog] umsjon-kt', e); }
          // Base tagged as rekstrarfélag but with no fyrirtaeki row yet (SAB ehf
          // / Naustavör 18) — still list it so the Heimaleiga set is complete.
          baseRows.forEach(function(b){
            if (!b.rekstrarfelag) return;
            var list = out[b.rekstrarfelag] || (out[b.rekstrarfelag]=[]);
            var has = list.some(function(s){
              return s.customer_base_id===b.id || (digits(s.kt) && digits(s.kt)===digits(b.kennitala));
            });
            if (has) return;
            list.push({
              co_id: null,
              kt: b.kennitala||'',
              nafn: b.nafn||'',
              heimilisfang: b.heimilisfang||'',
              customer_base_id: b.id,
              stadur_nr: null,
              _fromBase: true
            });
          });
        }
      } catch(e){ console.warn('[rekstrarfelog] live load', e); _frFail++; }
      _liveRF = out;
      _liveFail = (_frFail !== f0);
      if (_liveFail && _liveTries < 3) {
        // sókn brást: reyna aftur eftir 2,5 / 5 / 7,5 sek. og endurmála — ekki láta tóma niðurstöðu festast
        _liveTries++;
        setTimeout(function(){
          _liveRF = null; _liveRFPromise = null;
          try {
            var el = viewEl();
            if (el && (el.classList.contains('active') || el.style.display !== 'none')) renderView(); else ensureLiveRF();
          } catch(e){}
        }, 2500 * _liveTries);
      } else if (!_liveFail) { _liveTries = 0; }
      else { try { if (window.logProblem) window.logProblem('rekstrarfelog-tomt', 'lifandi sókn brást eftir 3 tilraunir (félög án bygginga)'); } catch(e){} }
      return out;
    })().catch(function(e){ console.warn('[rekstrarfelog] live load', e); _liveRFPromise=null; _liveRF={}; return _liveRF; });
    return _liveRFPromise;
  }

  // 2026-07-30 (Agnar: „zero info"): Upplýsinga-spjaldið stóð tómt („—" í öllum
  // reitum) á félögum sem eru AÐEINS til lifandi — live-færslan er búin til án
  // kt/netfanga/síma (sjá getData), svo Center Hótel sýndi ekkert þótt allar 10
  // byggingar þess beri kt 450905-1430. Hér eru gildin LEIDD út úr byggingunum
  // þegar ekkert hefur verið handskráð:
  //   · kt      — AÐEINS þegar allar byggingar bera SÖMU kennitölu (ótvírætt).
  //               Fjöl-kt félög (Eignaumsjón: 65 húsfélög) fá ekkert giskað kt.
  //   · netföng — öll ólík netföng af fyrirtaeki-röðum félagsins
  //   · sími    — fyrsta skráða símanúmerið
  // Leidd gildi eru MERKT í sýninni og forfyllt í ritlinum svo „Vista" festi þau.
  function derivedInfo(info){
    var blds = (info && info.buildings) || [];
    var kts = {}, ems = {}, sims = [];
    blds.forEach(function(b){
      var k = digits(b.kt || ''); if (k && k.length === 10) kts[k] = (b.kt || '');
      String(b.netfang || '').split(/[,;\s]+/).forEach(function(x){
        x = x.trim().toLowerCase(); if (x.indexOf('@') > 0) ems[x] = 1;
      });
      var s = String(b.simi || '').trim(); if (s && sims.indexOf(s) < 0) sims.push(s);
    });
    var kk = Object.keys(kts);
    return { kt: kk.length === 1 ? kts[kk[0]] : '', emails: Object.keys(ems), simi: sims[0] || '' };
  }

  function getData(){
    var data = getRawData();
    if (!_liveRF) return data;                 // ekki enn hlaðið → hráa gögnin
    // Fléttum lifandi rekstrarfélögum inn án þess að breyta upprunalega blobinu.
    var merged = {};
    Object.keys(data).forEach(function(k){ merged[k]=data[k]; });
    // kt → which live rekstrarfélag already owns it. Seed leftovers (Aegina ehf,
    // Húsfélagið Laugavegi 42) must not reappear under Heimaleiga when that kt
    // already lives on this or another operator list.
    var liveKtOwner = {};
    Object.keys(_liveRF).forEach(function(nm){
      (_liveRF[nm]||[]).forEach(function(s){
        var d = digits(s.kt); if (d) liveKtOwner[d] = nm;
      });
    });
    Object.keys(_liveRF).forEach(function(name){
      var sites = _liveRF[name] || [];
      if (!merged[name]){
        merged[name] = { domain:'', emails:[], buildings: sites.slice(), drive:'', _live:true };
        return;
      }
      // 2026-07-28 (Agnar villa 4 — „sama bygging birtist margoft"): dedupið var
      // á NÁKVÆMU `kt::nafn`, svo hvert einasta stafsetningar-brigði slapp í
      // gegn og varð að auka-röð: „Midtown hotel" við hlið „Midtown Hotel",
      // „Bríetartún 9 og 11" við hlið „Bríetartún 9-11", „Laugavegur 1 (Ice
      // Apartments)" við hlið „Laugavegur 1".
      //
      // Nú er byrjað á LIFANDI stöðunum (hver þeirra = ein fyrirtaeki-röð, þeir
      // eru aldrei felldir saman — sbr. regluna um að staðir rekstrarfélags megi
      // aldrei sameinast) og handskráð færsla er sleppt ef hún vísar augljóslega
      // á sama stað. Tvö sjálfstæð próf, hvort um sig krefst SÖMU kennitölu:
      //   · fold-að nafn eins  (hástafir/bandstrik/broddar hunsuð)
      //   · fold-að heimilisfang eins
      // Ólík kennitala ⇒ alltaf tvær raðir (t.d. „Húsfélagið Laugavegi 42" og
      // „Heimaleiga - Laugavegur 42" eru sitt hvor lögaðilinn á sama húsi).
      var info = merged[name];
      var curated = Array.isArray(info.buildings) ? info.buildings.slice() : [];
      var liveNm = {}, liveAddr = {}, liveKtN = {}, liveAddrAny = {}, liveSiteNm = {};
      var liveCo = {};
      sites.forEach(function(s){
        var d = digits(s.kt);
        liveNm[d+'::'+foldNm(s.nafn)] = 1;
        liveNm[d+'::'+foldSiteNm(s.nafn)] = 1;
        var sn = foldSiteNm(s.nafn); if (sn) liveSiteNm[sn] = 1;
        var a = foldAddr(s.heimilisfang) || foldNm(s.heimilisfang);
        if (a) { liveAddr[d+'::'+a] = 1; liveAddrAny[a] = 1; }
        if (d) liveKtN[d] = (liveKtN[d]||0)+1;
        if (s.co_id != null) liveCo[String(s.co_id)] = 1;
      });
      var blds = sites.map(function(s){ return Object.assign({}, s, { _live:true }); });
      var seen = {};
      curated.forEach(function(b){
        var d = digits(b.kt);
        var kNm = d+'::'+foldSiteNm(b.nafn);
        var kNmRaw = d+'::'+foldNm(b.nafn);
        var a = foldAddr(b.heimilisfang) || foldNm(b.heimilisfang);
        var kAddr = a ? (d+'::'+a) : null;
        var sn = foldSiteNm(b.nafn);
        if (b.co_id != null && liveCo[String(b.co_id)]) return;
        if (liveNm[kNm] || liveNm[kNmRaw]) return;
        if (kAddr && liveAddr[kAddr]) return;
        // handskrad = bygging sem notandinn skráði sjálfur í „Bæta við byggingu" (28.12.2026). Án þess féll nóta með kt
        // félagsins (sjálfgefna gildið) eða án heimilisfangs út og sást aldrei. Sama nafn/co_id telst áfram tvítak.
        if (a && liveAddrAny[a] && !b.co_id && !b.handskrad) return;
        if (d && liveKtN[d] >= 1 && !b.co_id && !b.handskrad) return;
        if (sn && liveSiteNm[sn] && !b.co_id) return;
        // AppSettings leftovers without a pin: "Heimaleiga ehf", "SAB ehf.",
        // "Máni Apartments" with no kt — production showed 25 rows, 10 of them
        // "(ekki í skrá)". Live fyrirtaeki rows are the list.
        if (sites.length && !b.co_id && !b.handskrad && (!d || !a)) return;
        if (d && liveKtOwner[d] && liveKtOwner[d] !== name) return;
        if (seen[kNm] || seen[kNmRaw]) return;
        seen[kNm] = 1; seen[kNmRaw] = 1;
        blds.push(b);
      });
      merged[name] = Object.assign({}, info, { buildings: blds });
    });
    return merged;
  }
  // `onlyKey` (2026-07-30): sendir AÐEINS það félag sem var ritstýrt í
  // AppSettings. Áður fór öll curated-varpan með í hverri vistun, svo nóta sem
  // þú skrifaðir hér skrifaði yfir breytingar hinna vélanna á ÖÐRUM félögum
  // (deepMerge yfirskrifar, hún sameinar ekki). localStorage-afritið heldur
  // áfram að geyma alla vörpuna — það er staðbundið og skaðlaust.
  async function saveData(d, onlyKey){
    // Persistum EKKI ósnertar lifandi færslur (þær sem fléttuðust inn úr
    // gagnagrunninum og hafa engin handvirk gögn) — annars frystist lifandi
    // listinn í AppSettings-blobið og hættir að uppfærast. Um leið og notandi
    // ritstýrir rekstrarfélagi (bætir við tölvupósti/drive/nótu) fær það alvöru
    // gögn og er þá geymt (ættleitt sem curated).
    var clean = {};
    Object.keys(d||{}).forEach(function(k){
      var info = d[k] || {};
      var touched = (info.emails && info.emails.length) || info.domain || info.drive || info.note || info.notes;
      if (info._live && !touched) return; // sleppa hreinni lifandi færslu
      var copy = Object.assign({}, info); delete copy._live;
      // 2026-07-28 (rót villu 4): áður var ALLUR fléttaði byggingalistinn
      // vistaður aftur — líka staðirnir sem komu úr gagnagrunninum. Þeir frusu
      // þar með inn í handskráða blobið, og næst þegar nafni var breytt í
      // fyrirtaeki-töflunni bættist NÝ röð við hliðina á þeirri frosnu. Þannig
      // urðu „Midtown hotel" + „Midtown Hotel" til. Lifandi staðir eru nú
      // strípaðir burt við vistun; aðeins raunverulega handskráðar byggingar
      // (og þær sem notandinn hefur ritstýrt) sitja eftir í blobinu.
      if (Array.isArray(copy.buildings)) {
        copy.buildings = copy.buildings
          .filter(function(b){ return !(b && b._live); })
          .map(function(b){ var c = Object.assign({}, b); delete c._live; return c; });
      }
      clean[k] = copy;
    });
    // localStorage-afritið er staðbundið hjálpargagn — bregðist það (t.d. fullur
    // kvóti) breytir það engu um sannleikann á þjóninum. Þögnin er rétt hér.
    try { localStorage.setItem('_slokk_rekstrarfelog', JSON.stringify(clean)); } catch(e){}
    var patch = clean;
    if (onlyKey != null) {
      patch = {};
      if (Object.prototype.hasOwnProperty.call(clean, onlyKey)) patch[onlyKey] = clean[onlyKey];
    }
    // 17.09.2026: AppSettings.save skilar false — það KASTAR ekki. Áður var
    // niðurstaðan aldrei lesin, svo nótur, netföng, Drive-slóðir og byggingar
    // gátu horfið á þjóninum meðan „✓ Vistað" birtist og hinar vélarnar sáu
    // ekkert. Skilar nú true/false og segir frá þegar vistun mistekst.
    if (!(window.AppSettings && AppSettings.save)) {
      try { if (window.logProblem) window.logProblem('rf_save_failed', 'AppSettings.save ekki til — ' + (onlyKey || '(öll félög)')); } catch(_){}
      if (window.Toast && Toast.show) Toast.show('⚠ Vistun komst EKKI á þjóninn — stillingakerfið er ekki tiltækt. Endurhlaðið síðuna.');
      return false;
    }
    var ok = false;
    try { ok = await AppSettings.save({ rekstrarfelog: patch }); }
    catch(e){ ok = false; try { if (window.logProblem) window.logProblem('rf_save_failed', (onlyKey || '(öll félög)') + ': ' + String((e&&e.message)||e)); } catch(_){} }
    if (!ok) {
      try { if (window.logProblem) window.logProblem('rf_save_failed', 'AppSettings.save skilaði false — ' + (onlyKey || '(öll félög)')); } catch(_){}
      if (window.Toast && Toast.show) Toast.show('⚠ Vistaðist EKKI' + (onlyKey ? (' — ' + onlyKey) : '') + '. Breytingin er aðeins á þessum skjá; reyndu aftur.');
      return false;
    }
    return true;
  }

  function companyByKt(kt){
    var list = (window.Companies && Companies.list) || [];
    var d = digits(kt);
    return list.find(function(c){ return digits(c.kennitala)===d; }) || null;
  }
  // 2026-07-15 (Agnar: „þetta fer bara alltaf inn í hotel grandi") + 2026-08-25:
  // ein kt á mörgum húsum. Live-raðir bera co_id = fyrirtaeki.id — það ER
  // skoðunar-einingin (Máni #869 ≠ Midtown #1486, sama kt, sama hús, ólíkar hæðir).
  // Nafn/kt er AÐEINS fyrir gamlar handskráðar raðir án pinnans. Ekkert einstakt
  // match → null (ósmelanlegt), ALDREI fyrsta hitt.
  function foldNm(s){ return String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,''); }
  function foldSiteNm(s){
    return foldNm(s)
      .replace(/^(heimaleiga|eignaumsjon|eignarekstur|rekstrarumsjon|centerhotel|pizzan)+/,'')
      .replace(/(ehf|slf|sf|svf)$/,'');
  }
  function foldAddr(s){
    return foldNm(s)
      .replace(/laugarvegur/g,'laugavegur')
      .replace(/vegi/g,'vegur')
      .replace(/mula/g,'muli')
      .replace(/gotu/g,'gata')
      .replace(/(bilskur|[0-9]+haed).*$/,'');
  }
  function companyForBld(b){
    var list = (window.Companies && Companies.list) || [];
    // Handfest tenging (✏️ eða live-hleðsla) trompar ALLA sjálfvirkni — b.co_id.
    if (b && b.co_id != null) {
      var pinned = list.find(function(c){ return String(c.id)===String(b.co_id); });
      if (pinned) return pinned;
      // Companies.list ekki tilbúið / vantar röðina — pinninn nægir samt svo
      // skýrslur, CanonStadur og Payday lyklast á RÉTTUM stað, ekki á nafni.
      return {
        id: b.co_id,
        kennitala: b.kt,
        nafn: b.nafn,
        heimilisfang: b.heimilisfang,
        netfang: b.netfang,
        simi: b.simi,
        customer_base_id: b.customer_base_id,
        bokunarnumer: b.bokunarnumer,
        stadur_nr: b.stadur_nr,
        plan_note: b.plan_note || ''
      };
    }
    var fn = foldNm(b && b.nafn);
    if (fn) {
      var hits = list.filter(function(c){ return foldNm(c.nafn)===fn && !c.deleted_at; });
      if (hits.length === 1) return hits[0];
      if (hits.length > 1) {
        var d0 = digits(b.kt);
        var kh = hits.filter(function(c){ return digits(c.kennitala)===d0; });
        if (kh.length === 1) return kh[0];
        return null;
      }
    }
    var d = digits(b && b.kt);
    if (d) {
      var ktHits = list.filter(function(c){ return digits(c.kennitala)===d && !c.deleted_at; });
      if (ktHits.length === 1) return ktHits[0];   // einkvæm kt → öruggt
      // 2026-08-25 (Agnar): rekstrarfélög = kennitala + staðurinnúmer.
      // Plaza nr. 2 ≠ Máni nr. 2 — nr. eitt er ekki nóg; parið er einkvæmt.
      if (ktHits.length > 1) {
        var nr = (b.stadur_nr!=null && b.stadur_nr!=='') ? b.stadur_nr : null;
        if (nr!=null) {
          var nrHits = ktHits.filter(function(c){ return String(c.stadur_nr)===String(nr); });
          if (nrHits.length === 1) return nrHits[0];
        }
      }
    }
    return null;
  }

  // Nótan (fyrirtaeki.plan_note) lifir á TVEIMUR stöðum í minni: Companies.list
  // og lifandi rekstrarfélaga-vörpunni _liveRF (uppspretta byggingarraðanna —
  // getData() afritar hana upp á nýtt í hverri teikningu, og companyForBld
  // dettur á b.plan_note þegar Companies.list ber ekki röðina). Uppfærum BÁÐA
  // við vistun, annars sýnir næsta endurteiknun gamla gildið.
  function rfCachePlanNote(id, val){
    var v = (val == null ? '' : val);
    try {
      var c = ((window.Companies && Companies.list) || []).find(function(x){ return +x.id === +id; });
      if (c) c.plan_note = v;
    } catch(_){}
    try {
      if (_liveRF) Object.keys(_liveRF).forEach(function(nm){
        (_liveRF[nm]||[]).forEach(function(s){ if (s && s.co_id != null && +s.co_id === +id) s.plan_note = v; });
      });
    } catch(_){}
  }

  // ── Stofna RAUNVERULEGT fyrirtæki í þjónustu (fyrirtaeki-röð) fyrir nýja
  //    byggingu/stað rekstrarfélags. Sama insert-mynstur og patch 188
  //    (promote-customer): find/create customers_base eftir kt, insert fyrirtaeki
  //    með er_i_thjonustu=true + customer_base_id. Skilar nýju röðinni (m/ id).
  async function createServiceCompany(nafn, ktRaw, heim){
    var SB = window.__vdaSB || (window.DB && DB.sb);
    if(!SB) throw new Error('Enginn gagnagrunns-tengill');
    var dd = digits(ktRaw);
    var ktDash = (dd && dd.length===10) ? (dd.slice(0,6)+'-'+dd.slice(6)) : String(ktRaw||'').trim();
    if(!ktDash) throw new Error('Kennitölu vantar');
    // find/create base eftir kt (aldrei tvítaka — Center Hótel base er þegar til)
    var baseId = null;
    try {
      var q = await SB.from('customers_base').select('id').eq('kennitala', ktDash).limit(1);
      if(q && q.data && q.data[0]) baseId = q.data[0].id;
      if(baseId == null){
        var ins = await SB.from('customers_base').insert({ kennitala: ktDash, nafn: nafn, heimilisfang: heim||'' }).select('id').single();
        if(ins.error) throw ins.error;
        baseId = ins.data ? ins.data.id : null;
      }
    } catch(e){ throw new Error('base: '+(e.message||e)); }
    // 29.10.2026 (Krókur 77): sama regla og aðrar skráningarleiðir (patch 490) — sama nafn eða sama heimilisfang á kennitölunni
    // er röðin sem er til (sett í þjónustu); annars NÝR staður með staðarnúmeri sem tekur líka tillit til EYDDRA staða
    // (einkvæmi vísirinn (kt, nr) nær yfir þá, svo gamla `deleted_at is null` talningin gat rekist á). Vanti patch 490 stendur gamla leiðin.
    if (window.NyskraningVorn && typeof NyskraningVorn.finnaEdaStofnaStad === 'function') {
      var fs = await NyskraningVorn.finnaEdaStofnaStad({ kt: ktDash, nafn: nafn, heimilisfang: heim, thjonusta: true, baseId: baseId });
      var co0 = fs.row;
      try { if (window.Companies && Array.isArray(Companies.list) && !Companies.list.some(function(x){ return x && +x.id === +co0.id; })) Companies.list.push(co0); } catch(_){}
      return co0;
    }
    var row = { nafn: nafn, kennitala: ktDash, status:'virkur', er_i_thjonustu:true, customer_base_id: baseId };
    if(heim) row.heimilisfang = heim;
    try {
      var nq = await SB.from('fyrirtaeki').select('stadur_nr').or('kennitala.eq.'+ktDash+',kennitala.eq.'+dd).is('deleted_at',null);
      var maxN = 0;
      ((nq && nq.data) || []).forEach(function(x){
        var n = parseInt(x.stadur_nr, 10);
        if (Number.isFinite(n) && n > maxN) maxN = n;
      });
      row.stadur_nr = maxN + 1;
    } catch(_) {}
    var r = await SB.from('fyrirtaeki').insert(row).select().single();
    if(r.error) throw r.error;
    var co = r.data;
    // láta Companies.list vita strax svo companyForBld tengi bygginguna rétt
    try { if(window.Companies && Array.isArray(Companies.list)) Companies.list.push(co); } catch(_){}
    return co;
  }

  /* ── ný bygging: form ─────────────────────────────────────────────────────────────────────────────────────────
     „+ Bæta við byggingu" opnaði þrjá prompt-glugga og confirm í röð (28.12.2026). Nú eitt lítið form með sömu klösum
     og Breyta-formið. Innslátturinn lifir í _nyByggDrog svo endurteikning (leit, sókn sem lendir) þurrki hann ekki út. */
  var _nyByggDrog = Object.create(null);      // nafn félags → {nafn, kt, heimilisfang} meðan formið er opið
  var _nyByggStofnad = Object.create(null);   // fyrirtækið varð til en vistun byggingar brást → ekki stofna aftur
  var _nyByggVistar = Object.create(null);    // vistun í gangi fyrir félagið (lifir endurteikningu)

  function rfByggingUrForm(gogn, rfKt){
    var v=function(k){ return String((gogn&&gogn[k])||'').trim(); };
    var nafn=v('nafn'), kt=v('kt');
    if(!nafn) return { villa:'Nafn vantar.' };
    return { bld:{ nafn:nafn, kt:kt, heimilisfang:v('heimilisfang') }, ktForCo:(kt||String(rfKt||'')).trim() };
  }

  async function rfVistaByggingu(name, info, gogn, stofna){
    var bld=Object.assign({}, gogn.bld, { handskrad:true }), villa=null;
    var lykill=name+'\u0001'+bld.nafn+'\u0001'+gogn.ktForCo;
    if(stofna && gogn.ktForCo){
      try{
        var coId=_nyByggStofnad[lykill];
        if(coId==null){ var co=await createServiceCompany(bld.nafn, gogn.ktForCo, bld.heimilisfang); coId=co&&co.id; }
        if(coId!=null){ bld.co_id=coId; _nyByggStofnad[lykill]=coId; }
      }catch(e){ villa=e; }
    }
    // Unnið á afriti: sýnin og skyndiminnið breytast ekki nema vistunin takist.
    var d=Object.assign({}, getData());
    var f=Object.assign({}, d[name]||info);
    var eldri=f.buildings||[];
    // Félag sem er aðeins til úr grunninum (_live) sleppir saveData, svo handskráð bygging hvarf við næstu hleðslu.
    // Lifandi staðirnir eru merktir _live (saveData strípar þá) og félagið sjálft ættleitt.
    if(f._live){ eldri=eldri.map(function(b){ return Object.assign({}, b, {_live:true}); }); delete f._live; }
    f.buildings=eldri.concat([bld]);
    d[name]=f;
    var ok=false;
    try{ ok=await saveData(d, name); }catch(e){ ok=false; }
    if(ok){ info.buildings=f.buildings; delete _nyByggStofnad[lykill]; }
    return { ok:ok, bld:bld, villa:villa };
  }

  function rfByggingFormHtml(drog, rfKt){
    var d=drog||{ nafn:'', kt:String(rfKt||''), heimilisfang:'' };
    var reitur=function(merki, klasi, gildi, stadgengill){
      return '<label style="display:flex;flex-direction:column;gap:4px;min-width:0"><span class="ssp-merki">'+merki+'</span>'+
        '<input class="'+klasi+' ssp-reitur" value="'+esc(gildi)+'" placeholder="'+stadgengill+'" autocomplete="off"></label>';
    };
    return '<div class="_rf_nybygg ssp" style="display:'+(drog?'block':'none')+'">'+
      '<div class="ssp-haus"><span class="ssp-titill">Ný bygging</span></div>'+
      '<div class="ssp-buk">'+
        '<div class="ssp-reitir" style="gap:10px">'+
          reitur('Nafn byggingar / fyrirtækis', '_rf_nb_nafn', d.nafn, '')+
          reitur('Kennitala', '_rf_nb_kt', d.kt, '000000-0000')+
          '<div style="grid-column:1 / -1">'+reitur('Heimilisfang · má sleppa', '_rf_nb_heim', d.heimilisfang, '')+'</div>'+
        '</div>'+
        '<div class="ssp-daufur" style="margin-top:8px;font-size:12px">Að stofna í þjónustu býr til fyrirtæki sem birtist í aksturslista, heldur tækjum og fær úttektarskýrslur. Nóta skráir aðeins bygginguna á félagið.</div>'+
        '<div class="_rf_nb_villa" role="alert" style="margin-top:8px;font-size:12.5px;font-weight:700;color:#b91c1c" hidden></div>'+
        '<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;margin-top:10px">'+
          '<button class="_rf_nb_haetta ssp-btn" type="button">Hætta við</button>'+
          '<button class="_rf_nb_nota ssp-btn" type="button">Vista sem nótu</button>'+
          '<button class="_rf_nb_stofna ssp-btn malm" type="button">Vista og stofna í þjónustu</button>'+
        '</div>'+
      '</div>'+
    '</div>';
  }
  /* ── /ný bygging ── */

  // ── Aksturslistar á rekstrarfélagi (deila með „Fyrirtæki í þjónustu") ──────
  // Sama gagnastaður og patch 267/153: arsskodun_customers[staður_id].akstur
  // (0 = enginn / 1 / 2 / 3). Þegar rekstrarfélagi er úthlutað akstursleið fá
  // ALLIR staðir þess (fyrirtaeki-id) sama gildi → þeir birtast með 🚗N á aðal-
  // borðinu. Rotandi smellur eins og á aðal-borðinu (0→1→2→3→0).
  function _arsAll(){ try{ return (window.AppSettings && AppSettings.path && AppSettings.path('arsskodun_customers')) || {}; }catch(e){ return {}; } }
  function _aksturOf(id){ var a=_arsAll()[String(id)]; var v=+((a||{}).akstur)||0; return (v>=1&&v<=3)?v:0; }
  function coIdsForBlds(blds){
    var out=[]; (blds||[]).forEach(function(b){ var c=companyForBld(b); if(c&&c.id!=null) out.push(c.id); });
    return out;
  }
  // Fulltrúa-gildi félagsins = algengasta úthlutaða gildið á stöðunum (0 ef ekkert).
  function rfAksturVal(coIds){
    var cnt={}, best=0, bn=0;
    (coIds||[]).forEach(function(id){ var v=_aksturOf(id); if(v){ cnt[v]=(cnt[v]||0)+1; if(cnt[v]>bn){bn=cnt[v];best=v;} } });
    return best;
  }
  async function setRfAkstur(coIds, v){
    if(!coIds||!coIds.length||!window.AppSettings||!AppSettings.save) return false;
    var patch={}; coIds.forEach(function(id){ patch[String(id)]={akstur:v}; });
    try{ var ok=await AppSettings.save({arsskodun_customers:patch}); return ok!==false; }catch(e){ return false; }
  }
  // idsProvider: annaðhvort fylki af co-id-um eða fall sem skilar slíku fylki.
  // Félags-chip → allir staðir; per-röð chip → einn staður ([co.id]).
  function makeRfAksturChip(idsProvider){
    var BLUE={bg:'#38bdf8',bd:'#0ea5e9',fg:'#ffffff'}, GREY={bg:'#eef2f7',bd:'#cbd5e1',fg:'#94a3b8'};
    var chip=document.createElement('span'); chip.className='_rf_akstur';
    var saveT=null;
    function ids(){ try{ return (typeof idsProvider==='function'?idsProvider():idsProvider)||[]; }catch(e){ return []; } }
    function paint(v){
      var c=v?BLUE:GREY; chip.dataset.ak=String(v);
      chip.innerHTML = rfPI('car') + (v ? '<span style="margin-left:3px">'+v+'</span>' : '');
      chip.title = v ? ('Akstursleið '+v+' — allir staðir félagsins · smelltu til að breyta')
                     : 'Setja rekstrarfélag á akstursleið (allir staðir) · smelltu';
      chip.style.cssText='display:inline-flex;align-items:center;justify-content:center;gap:1px;min-width:38px;'+
        'height:26px;padding:0 8px;box-sizing:border-box;border-radius:99px;cursor:pointer;'+
        'font-size:12px;font-weight:800;line-height:1;user-select:none;'+
        'border:1px solid '+c.bd+';background:'+c.bg+';color:'+c.fg+';'+
        (v?'box-shadow:0 1px 4px -1px rgba(14,165,233,.6);':'opacity:.9;')+'transition:transform .12s';
    }
    paint(rfAksturVal(ids()));
    // Companies.list kann að hlaðast rétt eftir fyrsta render → endur-máln stutt síðar.
    setTimeout(function(){ if(!saveT && chip.isConnected) paint(rfAksturVal(ids())); }, 500);
    chip.addEventListener('click', function(e){
      e.stopPropagation(); e.preventDefault();
      var cur=+chip.dataset.ak||0, next=(cur+1)%4;
      paint(next);
      chip.style.transform='scale(1.15)'; setTimeout(function(){ chip.style.transform='scale(1)'; }, 130);
      clearTimeout(saveT);
      saveT=setTimeout(function(){
        saveT=null;
        var list=ids();
        if(!list.length){ if(window.Toast&&Toast.show) Toast.show('⚠ Engir staðir tengdir í skrá'); return; }
        setRfAkstur(list, next).then(function(ok){
          if(!window.Toast||!Toast.show) return;
          if(ok) Toast.show(next ? ('✓ Akstursleið '+next+' · '+list.length+(list.length===1?' staður':' staðir')) : '✓ Tekið af akstursleið');
          else Toast.show('⚠ Villa við vistun aksturslista');
        });
      }, 900);
    });
    return chip;
  }

  // ---- attachments helpers (reuse app's CompanyAttachments) ----
  function firmAttachId(firm){ return 'rf:'+firm; } // synthetic id namespace
  async function listFirmDocs(firm){
    try { if(window.CompanyAttachments && CompanyAttachments.list) return (await CompanyAttachments.list(firmAttachId(firm)))||[]; } catch(e){}
    return [];
  }
  // Per-building attach key: the company record id when the building is in the
  // customer registry, else a synthetic 'rfb:<kt>' namespace (same
  // company_attachments storage either way).
  function bldAttachKey(b, co){
    if(co) return String(co.id);
    var d=digits(b.kt); return 'rfb:'+(d||_compact(b.nafn||''));
  }
  // 2026-06-10: per-building úttektarskýrslu link key. Several buildings can
  // share ONE kennitala (e.g. Heimaleiga ehf operates Laugavegur 1/18,
  // Urðarhvarf 2/4, Hamraborg 7, …) so a kt-only key would collapse them onto
  // the same link. Key by kt + the exact building name instead; the lookups
  // fall back to the legacy kt-only key so existing single-building links keep
  // working untouched.
  function bldLinkKey(b){ return digits(b.kt)+'::'+String(b.nafn||''); }
  // Year-tagged uploaded file for a (building, year): explicit tag wins, then
  // filename detection for untagged files; year==='0' = explicitly cleared.
  function fileForYear(caMap, key, y){
    var list = caMap[key]; if(!Array.isArray(list)) return null;
    return list.find(function(x){ return String(x.year)===y; }) ||
           list.find(function(x){ return x.year==null && new RegExp('\\b'+y+'\\b').test(String(x.name||'')); }) || null;
  }
  function getCaMap(){
    // 17.09.2026 yfirferð: lestur úr staðbundnu blobi; tómt kort er gild niðurstaða
    // (engin skjöl fundin) og ekkert skrif hangir á henni. Þögnin er rétt.
    try { if(window.AppSettings&&AppSettings.path) return AppSettings.path('company_attachments')||{}; } catch(e){}
    return {};
  }

  // ---- equipment / inspection index (uttaeki.last_insp / next_insp) ----
  // Each fire unit records its most recent inspection (last_insp) and next-due
  // date (next_insp). We match a building name to its units (handling the messy
  // free-text client field) and roll up per-year counts + the earliest next-due.
  var _equip=null, _equipPromise=null, _equipAt=0;
  // Tækja-vísitalan skannar ALLA uttaeki-töfluna (7000+ raðir, 8 síður) — hún er
  // því endurnýjuð með tímamörkum (sjá showOurView) en ekki í hvert sinn.
  function invalidateEquip(){ _equip=null; _equipPromise=null; _equipAt=0; }
  function _norm(s){ return String(s||'').toLowerCase()
      .replace(/húsfélagið|húsfélag|húsf\.?|rekstrarfélag|bílskýli|bílageymsla|sameign/g,'')
      .replace(/ehf\.?|slf\.?|sf\.?|svf\.?/g,'')
      .replace(/\b\d{3}\s+[a-záðéíóúýþæö]+\.?$/,'')   // trailing postcode + city
      .replace(/[^a-z0-9áðéíóúýþæö]+/g,' ').replace(/\s+/g,' ').trim(); }
  function _compact(s){ return _norm(s).replace(/\s+/g,''); }
  function _streetnum(s){ var n=_norm(s); var m=n.match(/([a-záðéíóúýþæö]{3,})\s*(\d+)/); return m?(m[1]+m[2]):''; }
  function _blank(){ return {units:0,y2024:0,y2025:0,y2026:0,next:null}; }
  // Bætir FORREIKNAÐRI samantekt (ein röð per client-streng úr
  // v_uttaeki_client_rollup) í hólf. Áður var þetta kallað einu sinni per TÆKI
  // með hráum uttaeki-röðum; stærðfræðin er sú sama, bara summuð í grunninum.
  function _add(e,u){
    e.units += (u.units|0) || 0;
    e.y2024 += (u.y2024|0) || 0;
    e.y2025 += (u.y2025|0) || 0;
    e.y2026 += (u.y2026|0) || 0;
    if(u.next_insp&&(!e.next||u.next_insp<e.next)) e.next=u.next_insp;
  }
  // Sama, en fyrir HRÁA uttaeki-röð (worksite-tengdu tækin eru fá og sótt hrá).
  function _addRaw(e,u){
    e.units++;
    var y=u.last_insp?String(u.last_insp).slice(0,4):null;
    if(y==='2024')e.y2024++; else if(y==='2025')e.y2025++; else if(y==='2026')e.y2026++;
    if(u.next_insp&&(!e.next||u.next_insp<e.next)) e.next=u.next_insp;
  }
  async function getEquipIndex(){
    // 02.12.2026: stub án grpOf (SB ekki tilbúið) má ALDREI sitja í _equip —
    // annars sýna Center Hótel-raðir „🧯 –" þar til smellt er á Uppfæra
    // (fyrsta renderList/fillBody gat kallað áður en DB.sb var til og festu tóma vísitölu).
    if(_equip && !_equip.grpOf){ _equip=null; _equipPromise=null; }
    if(_equip) return _equip;
    if(_equipPromise) return _equipPromise;
    _equipPromise=(async function(){
      var SB=window.__vdaSB||(window.DB&&DB.sb);
      if(!SB){
        _equipPromise=null;
        return { match:function(){return null;} };
      }
      // 2026-07-30: var 5.843 hráar uttaeki-raðir í 6 RAÐBUNDNUM sóknum (~3,8 s)
      // bara til að TELJA þær í vafranum. Grunnurinn telur núna: 629 raðir í
      // EINNI sókn (9,3× færri), nákvæmlega sömu tölur (sannreynt).
      // 2026-07-30 (Verkefnalisti 93677d13): auk nafna-hólfanna sækjum við nú
      // per-STAÐAR sannleikann — arsskodun_report_facts (total_devices síðustu
      // skýrslu, PK fyrirtaeki_id) og worksite-tengdu tækin (uttaeki.worksite_id,
      // ~200 raðir) — svo byggingaröð þurfi ekki að treysta nafna-giskinu einu.
      // 2026-08-24 (Agnar ein-uppspretta): canonical mánuður/fjöldi kemur nú frá
      // sameiginlega brunninum CanonStadur (312) — EINN staður, EIN formúla, deilt með
      // 185/companieslist/89/77. 175 sækir v_stadur_yfirlit ekki lengur sér (engin
      // tvítekin formúla sem getur rekið í sundur).
      try{ if(window.CanonStadur) await CanonStadur.ready(); }catch(e){}
      // 2026-08-29 (Agnar): TÆKI-reiturinn á að sýna SÖMU töfluna og Ársskoðun
      // (SLT/BSL/RS), ekki bara heildartölu. Skiptingin kemur úr
      // v_uttaeki_fid_rollup — LYKLAÐ Á fyrirtaeki_id og síað á status='active',
      // nákvæmlega eins og loadActiveUnitsByFid í 153. Nafna-rollupið hér að
      // neðan er ANNAR lykill og hefði gefið aðrar tölur á sama stað.
      var _res = await Promise.all([
        fetchAllRows(SB, 'v_uttaeki_client_rollup',
                     'client,units,y2024,y2025,y2026,next_insp'),
        fetchAllRows(SB, 'arsskodun_report_facts',
                     'fyrirtaeki_id,total_devices,report_year'),
        fetchAllRows(SB, 'uttaeki', 'worksite_id,last_insp,next_insp',
                     function(q){ return q.not('worksite_id','is',null); }),
        fetchAllRows(SB, 'v_uttaeki_fid_rollup',
                     'fyrirtaeki_id,units,slt,bsl,rs,other_units'),
        // 23.10.2026 (Agnar): ljómi á 🧯/🚨 þar sem Búnaðargreining er til — aðeins talningar (v_bgr_yfirlit); bili má aldrei brjóta síðuna
        fetchAllRows(SB, 'v_bgr_yfirlit', 'company_id,blod,slokkvibunadur,brunakerfi,ut,tillogur,raunstadir').catch(function(){ return []; })
      ]);
      var rows=_res[0], factRows=_res[1], wsRows=_res[2], fidRows=_res[3]||[], bgrRows=_res[4]||[];
      var bgrMap={}; bgrRows.forEach(function(r){ if(r&&r.company_id!=null) bgrMap[String(r.company_id)]=r; });
      var base={},comp={},street={};
      rows.forEach(function(u){ var b=_norm(u.client); if(!b)return; var c=_compact(u.client), s=_streetnum(u.client);
        (base[b]||(base[b]=_blank())); _add(base[b],u);
        (comp[c]||(comp[c]=_blank())); _add(comp[c],u);
        if(s){ (street[s]||(street[s]=_blank())); _add(street[s],u); } });
      var ws={}, facts={};
      wsRows.forEach(function(u){ if(u.worksite_id==null)return; var k=String(u.worksite_id);
        (ws[k]||(ws[k]=_blank())); _addRaw(ws[k],u); });
      factRows.forEach(function(f){ if(f&&f.fyrirtaeki_id!=null) facts[String(f.fyrirtaeki_id)]=f; });
      // Tækjaskiptingin (SLT/BSL/RS) per starfsstöð — sami lykill og Ársskoðun.
      // Aðeins hóparnir eru geymdir; heildartöluna ræður canonical brunnurinn
      // áfram (sjá bldEquipSt), svo öryggisreglan frá 2026-08-23 haldist.
      var fidGrp={};
      fidRows.forEach(function(r){ if(!r||r.fyrirtaeki_id==null)return;
        fidGrp[String(r.fyrirtaeki_id)] = { slt:+r.slt||0, bsl:+r.bsl||0, rs:+r.rs||0,
                                            other:+r.other_units||0, units:+r.units||0 }; });
      // 2026-07-16 (Agnar): TÆKI = nákvæmlega tækin sem standa á fyrirtækinu
      // (sama og prófíllinn sýnir) — götu+númer-giskið safnaði gömlum
      // client-strengja-útgáfum saman (Hamraborg 7 sýndi 30 í stað 14).
      _equip={ match:function(name){ var b=_norm(name); if(base[b])return base[b];
        var c=_compact(name); if(comp[c])return comp[c]; return null; },
        wsOf:function(id){ return id==null?null:(ws[String(id)]||null); },
        factOf:function(id){ return id==null?null:(facts[String(id)]||null); },
        grpOf:function(id){ return id==null?null:(fidGrp[String(id)]||null); },
        rollupOk: fidRows.length>0,   // tómt = lesturinn brást eða RLS — þá er 0 ekki staðreynd
        bgrOf:function(id){ return id==null?null:(bgrMap[String(id)]||null); },
        canonOf:function(id){ return (id!=null&&window.CanonStadur)?CanonStadur.rowOf(id):null; } };
      _equipAt=Date.now();
      return _equip;
    })().catch(function(e){
      // 2026-06-12: höfnuð promise sat áður föst í cache-inu — hver einasta
      // útvíkkun eftir það strandaði á „Hleð…". Hreinsa svo retry virki.
      console.warn('[rekstrarfelog] equip index', e);
      _equipPromise=null;
      return { match:function(){return null;} };
    });
    return _equipPromise;
  }
  // 2026-07-30 (Verkefnalisti 93677d13, VILLA „summa á kennitölu"): tækjafjöldi
  // byggingaraðar var AÐEINS nafna-gisk á client-strengnum — þegar tvær byggingar
  // sömu kennitölu bera sama (eða fold-jafnt) nafn rann talningin saman í eitt
  // hólf og BÁÐAR raðir sýndu kt-summuna (Máni 61 + Midtown 61 → „122" á báðum;
  // tvær „Jaðarleiti"-raðir eins). Nú telur hver röð SÍNA byggingu í forgangsröð:
  //   (a) arsskodun_report_facts.total_devices — per-staðar sannleikur síðustu
  //       skýrslu (PK fyrirtaeki_id) trompar TALNINGUNA þegar hann er til,
  //   (b) uttaeki með worksite_id = staðurinn (bein tenging),
  //   (c) nafna-match á client-streng (óbreytt fallback — nákvæmt fold-að nafn,
  //       ALDREI summa yfir kennitöluna).
  // Ártala-sagan (y2024–26) + næsta skoðun fylgja (b)/(c) — facts bera þær ekki.
  // Félags-HAUSINN (rollup-línan) summar áfram yfir byggingarnar — rétt þar.
  // 16.12.2026 (K3): TÆKI-talan er SÚ SAMA og á Ársskoðun (153): handvirk yfirskrift (equipment_manual) ræður, annars
  // tækin á prófílnum (v_uttaeki_fid_rollup: fyrirtaeki_id, status <> 'urelt'). Skýrslu- og reikningstalan yfirskrifar
  // hana ekki. null = óvíst (talningin hlóðst ekki) — þá stendur fyrra gisk. 185 notar sama fall.
  function arsTaekiTala(equip, coId){
    var m={}; try{ m=((window.AppSettings&&AppSettings.path&&AppSettings.path('arsskodun_customers'))||{})[String(coId)]||{}; }catch(_){}
    if(m.equipment_manual && m.equipment) return Object.keys(m.equipment).reduce(function(s,k){ return s+(+m.equipment[k]||0); },0);
    if(!equip || !equip.grpOf || !equip.rollupOk) return null;
    var g=equip.grpOf(coId); return g ? (+g.units||0) : 0;
  }
  window.ArsTaekiTala = arsTaekiTala;
  function bldEquipSt(equip, b, co){
    var st = (equip && equip.match) ? equip.match(b && b.nafn) : null;   // (c)
    if(co && equip){
      var w = equip.wsOf ? equip.wsOf(co.id) : null;                     // (b)
      if(w && w.units>0) st = w;
      var f = equip.factOf ? equip.factOf(co.id) : null;                 // (a)
      if(f && +f.total_devices>0) st = Object.assign({}, st||_blank(), { units:+f.total_devices });
      // 2026-08-23 (Agnar ein-uppspretta / öryggismál): canonical brunnur
      // v_stadur_yfirlit RÆÐUR tækjafjölda + skoðunarmánuði (skýrsla > reikningur;
      // virk/dauð tæki ALDREI). Yfirskrifar nafn/worksite-giskið svo Rekstrarfélög
      // sýni NÁKVÆMLEGA sama og fyrirtækjaprófíllinn (Arnarhvoll: ágúst, ekki janúar
      // sem nafn-strengs-rollupinn gaf). Ártala-dálkarnir (y2024–26) haldast.
      var c = equip.canonOf ? equip.canonOf(co.id) : null;
      if(c){
        st = Object.assign({}, st||_blank());
        // TÆKJAFJÖLDI: canonical (skýrsla > reikningur > handvirkt) þegar hann er til.
        // Sé hann ekki til höldum við fyrri best-giski (facts→worksite→nafn) frekar en
        // að falsa „0" — 0 læsi sem „engin tæki" á stað sem á skýrslu óútdregna í facts.
        // 02.12.2026: CanonStadur.countOf getur skilað null áður en brunnurinn er fullhlaðinn
        // (Miðgarður sýndi „–" þótt rollup/canon væri 38) — þá yfirskrifum við EKKI góða giskið,
        // og fid-rollup (sama lykill og Ársskoðun) er varanæsta.
        var cu = window.CanonStadur ? CanonStadur.countOf(co.id) : null;
        if(cu!=null && (+cu>0 || !(st.units>0))) st.units = +cu;
        // SKOÐUNARMÁNUÐUR (öryggismál): AÐEINS canonical (skýrsla/reikningur). Sé hann
        // ekki til → óþekkt (null). ALDREI nafna-strengs-dagsetningin (t.d. janúar hjá
        // Arnarhvoli) — rangur mánuður = gleymd skoðun = brunahætta. Formúlan býr í 312.
        st.next = window.CanonStadur ? CanonStadur.nextDateOf(co.id) : null;
      }
      if(!(st && st.units>0) && equip.grpOf){
        var g = equip.grpOf(co.id);
        if(g && +g.units>0) st = Object.assign({}, st||_blank(), { units:+g.units });
      }
      var ars = arsTaekiTala(equip, co.id);   // 16.12.2026 (K3): talan sjálf = regla Ársskoðunar
      if(ars!=null) st = Object.assign({}, st||_blank(), { units:ars });
    }
    return st || null;
  }
  function _todayStr(){ var d=new Date(); return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2); }

  // ---- Supabase Storage → opinbert URL (notað bæði af úttektar- og brunakerfis-skjölum) ----
  function storageUrl(p){
    if(!p) return '';
    var base=String(window.SUPABASE_URL||'').replace(/\/+$/,''); if(!base) return '';
    var s=String(p).replace(/^\/+/,''); var i=s.indexOf('/'); if(i<1) return '';
    return base+'/storage/v1/object/public/'+s.slice(0,i)+'/'+s.slice(i+1).split('/').map(encodeURIComponent).join('/');
  }
  // Storage-first opnun: opinbert Supabase-URL ef til, annars authed Drive-proxy
  // (á brunaholf) — aldrei hrár drive/view hlekkur, aldrei 'sb:'-forskeyti.
  function docUrl(d){
    if(!d) return '';
    var su=storageUrl(d.storage_path); if(su) return su;
    var did=d.drive_file_id;
    if(did && String(did).indexOf('sb:')!==0) return 'https://brunaholf.netlify.app/api/skjal?id='+encodeURIComponent(did);
    return '';
  }

  // ── BRUNAKERFIS-VÍSITALA (2026-07-27, ósk Agnars: „geta líka séð þau sem eru
  //    í brunakerfisþjónustu") ────────────────────────────────────────────────
  // Rekstrarfélaga-síðan sýndi AÐEINS slökkvitækja-hliðina, svo staðir sem eru
  // í brunakerfisþjónustu (t.d. 9 af 10 Center Hótel-húsum) litu út fyrir að
  // vera tómir. Lesum NÁKVÆMLEGA sömu heimildir og Brunakerfi-yfirlit (272) /
  // brunakerfis-prófíllinn (274) — engin ný tafla, engin tvíritun:
  //   · AppSettings.brunakerfi_customers → þjónustukortið (unit_count,
  //     inspect_month, last_inspected) — lykill = fyrirtaeki.id
  //   · customer_documents doc_type='brunakerfi' → ársskýrslur (Drive/Storage)
  //   · brunakerfi_skyrslur → skýrslur sem appið sjálft býr til (draft/final)
  // Næsta skoðun = ár síðustu skoðunar + 1, í skoðunarmánuði félagsins.
  var _bru=null, _bruPromise=null;
  // 2026-07-28 (Agnar: „byrtist þarna líka strax og verður grænn"): vísitalan
  // var áður geymd út alla vafra-lotuna, svo ný skýrsla sem sett var inn á
  // fyrirtækjaprófílinn birtist EKKI hér fyrr en síðan var endurhlaðin. Nú er
  // hún hreinsuð í hvert sinn sem síðan er opnuð (og með ↻ Uppfæra-takkanum) —
  // þetta eru tvær litlar fyrirspurnir, ekki full skönnun.
  function invalidateBru(){ _bru=null; _bruPromise=null; }
  async function getBruIndex(){
    if(_bru) return _bru;
    if(_bruPromise) return _bruPromise;
    _bruPromise=(async function(){
      var byCo={};
      function rec(id){ var k=String(id); return byCo[k]||(byCo[k]={inService:false,units:0,years:{},months:{},latest:0,last:'',month:0,next:null}); }
      // 02.12.2026: bíða eftir AppSettings áður en kortið er lesið — annars getur
      // fyrsta fillBody festa tómt/án inService (Miðgarður: Kerfi+einingar hurfu
      // þótt brunakerfi_customers væri til þegar síðar var prófað).
      try{ if(window.AppSettings && typeof AppSettings.load==='function') await AppSettings.load(); }catch(e){}
      // 17.09.2026 yfirferð: lestur úr staðbundnu blobi — bregðist hann stendur
      // eftir tómt kort (enginn í brunakerfisþjónustu), sem er gild staða. Ekkert skrif.
      try{
        var map=(window.AppSettings&&AppSettings.path&&AppSettings.path('brunakerfi_customers'))||{};
        Object.keys(map).forEach(function(k){
          var m=map[k]; if(!m) return;
          var e=rec(k); e.inService=true;
          e.units=+((m.unit_count)||0)||0;
          e.month=+((m.inspect_month)||0)||0;
          if(m.last_inspected) e.last=String(m.last_inspected);
        });
      }catch(e){}
      // 21.12.2026 (Agnar, skjáskot af Bílabúð Benna: „rekstrarfélögin lesa ekki brunakerfisþjónustu-kassana"): sama galli og _liveRF
      // (28.11) og getEquipIndex (02.12) — fyrsta teikning á #rekstrarfelog kallar hingað áður en DB.sb er til, `if(SB)` slepptist
      // þegjandi og AÐEINS AppSettings-kortið var fest í _bru út lotuna: Kerfi-raðirnar stóðu á „!" og Brunakerfi-flísin á 0 þótt
      // skýrsla, pörun og reikningur væru til (532: skýrsla 2026 final) — þar til ↻ Uppfæra. Nú: bíða eftir tengingunni (allt að
      // 20 sek., innskráði tengillinn DB.sb á undan anon-tengli __vdaSB) og festa ALDREI vísitölu sem var byggð án hennar.
      var SB=(window.DB&&DB.sb)||window.__vdaSB;
      for(var _w=0; !SB && _w<80; _w++){ await new Promise(function(r){ setTimeout(r,250); }); SB=(window.DB&&DB.sb)||window.__vdaSB; }
      var gotSB=!!SB;
      if(SB){
        try{
          var bkRows = await fetchAllRows(SB, 'customer_documents',
            'fyrirtaeki_id,year,drive_file_id,storage_path,doc_date,is_duplicate',
            function(q){ return q.eq('doc_type','brunakerfi').not('fyrirtaeki_id','is',null); });
          {
            bkRows.forEach(function(d){
              if(d.is_duplicate||!d.year) return;
              var e=rec(d.fyrirtaeki_id), y=String(d.year);
              var u=docUrl(d);
              if(!e.years[y]||u) e.years[y]={url:u||'',kind:'rep'};
              var m=d.doc_date?(new Date(d.doc_date).getUTCMonth()+1):0;
              if(m) e.months[y]=m;
              if(+y>e.latest) e.latest=+y;
            });
          }
        }catch(e){ console.warn('[rekstrarfelog] brunakerfi skjöl', e); }
        try{
          // 23.10.2026 (Agnar: „rekstrarfélög eru ekki að sýna heildar einingafjöldann í brunakerfisþjónustunni"):
          // einingar = SKÝRSLAN (nýjasta ár, final fremur en drög; iLagi+ekki per línu — sama summa og „einingar í
          // kerfinu" í 274), annars unit_count kortsins. Arnarhvoll: kort 0, skýrsla 196 → sýndi „–".
          var rs=await SB.from('brunakerfi_skyrslur').select('fyrirtaeki_id,year,status,bunadur:data->bunadur');
          var best={};
          (rs.data||[]).forEach(function(s){
            if(s.fyrirtaeki_id==null||!s.year) return;
            var e=rec(s.fyrirtaeki_id), y=String(s.year);
            // Skýrsla úr appinu: 'final' = á skrá (grænn), 'draft' = í vinnslu (blár).
            if(!e.years[y]) e.years[y]={url:'',kind:(s.status==='final'?'rep':'hist')};
            else if(s.status==='final') e.years[y].kind='rep';   // uppfærir drög í „á skrá"
            if(+y>e.latest) e.latest=+y;
            var fin=s.status==='final', k=String(s.fyrirtaeki_id), cur=best[k];
            if(cur && ((cur.fin&&!fin) || (cur.fin===fin && cur.year>=+s.year))) return;
            best[k]={year:+s.year,fin:fin,bunadur:Array.isArray(s.bunadur)?s.bunadur:[]};
          });
          Object.keys(best).forEach(function(k){
            var n=best[k].bunadur.reduce(function(t,x){ return t+(+(x&&x.iLagi)||0)+(+(x&&x.ekki)||0); },0);
            if(n>0){ var e=rec(k); e.units=n; e.unitsHeimild='skyrsla'; }
          });
        }catch(e){ console.warn('[rekstrarfelog] brunakerfi skýrslur', e); }
      }
      Object.keys(byCo).forEach(function(k){
        var e=byCo[k];
        var baseY = e.last ? +String(e.last).slice(0,4) : e.latest;
        if(!baseY) return;
        var m = e.month || e.months[String(baseY)] || (e.last?+String(e.last).slice(5,7):0) || 1;
        e.next = (baseY+1)+'-'+('0'+m).slice(-2)+'-01';
      });
      var _ix={ get:function(id){ return id==null?null:(byCo[String(id)]||null); } };
      if(!gotSB){ _bruPromise=null; return _ix; }   // engin tenging fékkst: ekki festa hálftóma vísitölu, næsta teikning reynir aftur
      _bru=_ix;
      return _bru;
    })().catch(function(e){
      console.warn('[rekstrarfelog] brunakerfis-vísitala', e);
      _bruPromise=null;
      return { get:function(){ return null; } };
    });
    return _bruPromise;
  }

  // 2026-06-14 (Todoist): shared-kennitala report bleed. Heimaleiga ehf (kt
  // 510117-0690) runs many buildings (Freyjugata 16, Laugavegur 1/18, Urðarhvarf
  // 2/4, Hamraborg 7 …). Úttektarskýrslur are attached to the *company* record
  // (matched by kt), so every sibling building showed the same report — e.g.
  // Freyjugata's on all of them. For a SHARED kt we now only show a report whose
  // file name matches that building's street + house-number. Unique-kt buildings
  // are completely untouched (fall through to the original fileForYear).
  function sharedKtSet(){
    var data=getData(), counts={}, set={};
    Object.keys(data).forEach(function(n){ (((data[n]||{}).buildings)||[]).forEach(function(b){
      var d=digits(b.kt); if(d) counts[d]=(counts[d]||0)+1; }); });
    Object.keys(counts).forEach(function(d){ if(counts[d]>1) set[d]=true; });
    return set;
  }
  // street prefix (declension-proof) + house number that identifies one building.
  // Bókstafurinn (13 vs 13A) er HLUTI af merkinu — áður féllu Ármúli 13 og 13A
  // á sama num="13".
  function _bldSig(b){
    var m=_norm(((b&&b.nafn)||'')+' '+((b&&b.heimilisfang)||'')).match(/([a-záðéíóúýþæö]{4,})\s*(\d+)([a-d])?/);
    return m ? { street:m[1].slice(0,6), num:m[2], letter:(m[3]||'').toLowerCase() } : null;
  }
  function fileMatchesBuilding(file,b){
    var hay=_norm(file&&(file.name||file.file||'')); if(!hay) return false;
    // (a) street prefix + house number both present in the file name
    var sig=_bldSig(b);
    if(sig && hay.indexOf(sig.street)>=0){
      var numPat = sig.letter
        ? new RegExp('(^|\\D)'+sig.num+sig.letter+'(\\D|$)','i')
        : new RegExp('(^|\\D)'+sig.num+'(?![a-d])(\\D|$)','i');
      if(numPat.test(hay)) return true;
    }
    // (b) a parenthetical building alias, e.g. "Laugavegur 1 (Ice Apartments)"
    //     → matches a report named "ice apartments …" that carries no address.
    var al=(String((b&&b.nafn)||'').match(/\(([^)]+)\)/)||[])[1];
    if(al){ al=_norm(al); if(al.length>=4 && hay.indexOf(al)>=0) return true; }
    return false;
  }
  // building-aware fileForYear: when the kt is shared, require the file name to
  // match THIS building; otherwise identical to the plain fileForYear.
  function fileForYearBld(caMap,key,y,b,ktShared){
    if(!ktShared) return fileForYear(caMap,key,y);
    var list=caMap[key]; if(!Array.isArray(list)) return null;
    return list.find(function(x){ return String(x.year)===y && fileMatchesBuilding(x,b); }) ||
           list.find(function(x){ return x.year==null && new RegExp('\\b'+y+'\\b').test(String(x.name||'')) && fileMatchesBuilding(x,b); }) || null;
  }

  // ÁRSDÁLKARNIR (24.12.2026): líðandi ár og þrjú á undan (Ar, js/is-snid.js); 2026 var áður fast í dálkum, síum og textum.
  // Eldri heimildirnar tvær gilda aðeins fyrir föst ár og færast aldrei á nýtt ár: rf_uttekt_att er fylki [2024,2025,2026]
  // og talning tækja á last_insp (y2024–y2026) er til fyrir þau þrjú. Frá 2027 telst ár aðeins skoðað með skýrslu, skjali
  // eða hlekk: last_insp er gervigildi og sannar enga skoðun.
  function arsStada(st, att, lks, skraFyrir){
    var gluggi=Ar.sidustu(4).map(String), oll=[], ar={};
    for(var y=Math.min(2023,+gluggi[0]); y<=Ar.kassaLok(); y++) oll.push(String(y));   // líka næsta ár þegar kassinn er kominn (desember)
    oll.forEach(function(y){
      var i=+y-2024, fast=i>=0&&i<=2, rep=fast&&!!att[i], file=skraFyrir(y);
      ar[y]={ done:(fast&&!!st&&(+st['y'+y]||0)>0)||rep||!!lks[y]||!!file, rep:rep, file:file };
    });
    return { gluggi:gluggi, ar:ar, nu:ar[gluggi[3]].done, fyrri:ar[gluggi[2]].done||ar[gluggi[1]].done,
      einhver:oll.some(function(y){ return ar[y].done; }),
      hasRep:oll.some(function(y){ return +y>2023&&(ar[y].rep||!!ar[y].file); }) };
  }

  // ---- view rendering ----
  // sortKey/'sortDir': röðun yfirlitstöflunnar — '' = sjálfgefin (félag+bygging)
  // svc = hvaða þjónusta sést í byggingatöflunni: 'both' | 'sl' | 'br' (vistað)
  // 15.10.2026 (regla Agnars): svc býr í Vidmot (472) undir 'rf.svc' — eitt gildi fyrir allar vélar; gamli
  // lykillinn '_rf_svc_view' er aðeins einskiptis upphafsgildi. Skráin hleðst á undan 472 → latur lestur í renderView.
  var _state={ q:'', mode:'firms', fltr:'all', sortKey:'', sortDir:1, svc:'both', myndir:false, spjold:null };
  function lesaSvc(){
    try{
      if(!window.Vidmot) return;
      Vidmot.flytja('rf.svc','_rf_svc_view');
      var v=Vidmot.lesa('rf.svc','both');
      _state.svc=(v==='sl'||v==='br'||v==='both')?v:'both';
      var _sp = Vidmot.lesa('rf.spjold', null);   // Spjöld (29.11.2026): óvalið = spjöld á síma, tafla á tölvu
      _state.spjold = (_sp === true || _sp === false) ? _sp : spjoldSjalfgefid();
      _state.myndir = Vidmot.lesa('rf.myndir', false) === true;   // „Með myndum" (21.10.2026) — eitt val fyrir allar vélar
    }catch(e){}
  }
  // Skrifað aðeins við smell á þjónustu-takka.
  function setSvc(v){ _state.svc=v; try{ if(window.Vidmot) Vidmot.setja('rf.svc',v); }catch(e){} }
  function spjoldSjalfgefid(){ try{ return document.documentElement.getAttribute('data-viewmode')==='mobile' || window.innerWidth<=700; }catch(e){ return false; } }
  function setSpjold(v){ _state.spjold=!!v; try{ if(window.Vidmot) Vidmot.setja('rf.spjold',!!v); }catch(e){} }
  function medMynd(){ return !!(_state.myndir || _state.spjold); }   // spjald án húsmyndar er tafla í felum
  function setMyndir(v){ _state.myndir=!!v; try{ if(window.Vidmot) Vidmot.setja('rf.myndir',!!v); }catch(e){} }
  // 21.10.2026 (Agnar: „make another view Með myndum … put the image just to the far left, like in þjónustugátt"):
  // húsmynd byggingarinnar — sama heimild og bannerinn á fyrirtækjasíðunni (AppSettings co_bygging_mynd, 367), annars
  // fyrirtaeki.eign.mynd (457). Smækkuð í 320 px með resize=contain — myndaþjónustan SKER annars (sjá 190/457).
  function husmyndSlod(coId){
    var u='';
    try{ var m=(window.AppSettings&&AppSettings.path&&AppSettings.path('co_bygging_mynd'))||{}; var e=m[String(coId)]; if(e&&e.url) u=String(e.url); }catch(_){}
    if(!u){ try{ var L=(window.Arsskodun&&Arsskodun._cache&&Arsskodun._cache.list)||[]; var c=L.find(function(x){ return String(x.id)===String(coId); }); if(c&&c.eign&&c.eign.mynd) u=String(c.eign.mynd); }catch(_){} }
    u=u.trim();
    if(!/^https:\/\//i.test(u)) return '';
    if(u.indexOf('/storage/v1/object/public/')>-1){
      u=u.replace('/storage/v1/object/public/','/storage/v1/render/image/public/');
      u+=(u.indexOf('?')>-1?'&':'?')+'width=320&quality=72&resize=contain';
    }
    return u;
  }
  function husmyndHtml(co, nafn){
    var u = co ? husmyndSlod(co.id) : '';
    if(u) return '<span class="rf-bmynd"><img src="'+esc(u)+'" alt="Húsmynd: '+esc(nafn||'')+'" loading="lazy" decoding="async"></span>';
    return '<span class="rf-bmynd rf-bmynd--tom" title="'+(co?'Engin húsmynd — sækist þegar fyrirtækjasíðan er opnuð':'Byggingin er ekki tengd fyrirtæki í þjónustu')+'" aria-hidden="true">'+
      '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"></path><path d="M5 21V7l7-4 7 4v14"></path><path d="M9 21v-5h6v5"></path></svg></span>';
  }
  function viewEl(){ return document.getElementById('view-rekstrarfelog'); }

  // 23.09.2026: öll sýnin er endurbyggð hér (haus + listi) — skrun og fókus mega ekki tapast við það. Sjá 388.
  async function renderView(){
    var v=viewEl(); if(!v) return;
    lesaSvc();   // val frá annarri vél tekur gildi við næstu teikningu (Vidmot)
    var _afturV=(window.Stodugt&&Stodugt.vernda)?Stodugt.vernda(v):null;
    injectStyles();
    // Sækjum lifandi rekstrarfélög fyrir fyrstu málun; ef þau eru ekki komin
    // (fyrsta opnun) málum við samt strax með hráu gögnunum og endurmálum þegar
    // lifandi listinn er tilbúinn (getData fléttar hann þá inn).
    if (!_liveRF) { ensureLiveRF().then(function(){ try{ var el=viewEl(); if(el && (el.classList.contains('active') || el.style.display!=='none')) renderView(); }catch(e){} }); }
    var data=getData();
    var nFirms=Object.keys(data).length;
    var html='';
    html+='<div class="rf-page">';
    html+='<div class="rf-phead">'+
          '<button id="_rf_back" class="rf-btn" type="button"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"></path></svg>Til baka</button>'+
          '<div style="min-width:0"><h1 class="rf-ptitle">Rekstrarfélög</h1>'+
          '<p class="rf-psub">'+nFirms+' félög · smelltu til að opna'+(_liveFail && _liveTries>=3 ? ' · <b style="color:#c62828">⚠ ekki allar byggingar náðust — ýttu á ↻ Uppfæra</b>' : '')+'</p></div>'+
          '<div class="rf-search">'+
            '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#9aa3b5" stroke-width="2"><circle cx="11" cy="11" r="7"></circle><path d="m21 21-4.3-4.3"></path></svg>'+
            '<input id="_rf_q" placeholder="Leita að félagi…" value="'+esc(_state.q)+'">'+
          '</div></div>';
    html+='<div class="rf-phead" style="margin-bottom:18px">'+
          '<button id="_rf_m_firms" class="rf-btn _rf_modebtn" type="button">🏢 Eftir félögum</button>'+
          '<button id="_rf_m_all" class="rf-btn _rf_modebtn" type="button">📋 Allar byggingar</button>'+
          '<span style="margin-left:auto;display:inline-flex;gap:8px">'+
          '<button id="_rf_refresh" class="rf-btn" type="button" title="Sækja skýrslur og tæki upp á nýtt úr gagnagrunni">↻ Uppfæra</button>'+
          '<button id="_rf_listi" class="rf-btn" type="button" title="Sækja allar byggingar í Excel — tekið beint úr kerfinu">📊 Aðgerðalisti</button>'+
          '<button id="_rf_add" class="rf-btn" type="button">+ Nýtt rekstrarfélag</button></span>'+
          '</div>';
    html+='<div id="_rf_list" class="rf-acclist"></div><div id="_rf_overview" style="display:none"></div></div>';
    v.innerHTML=html;
    if(_afturV) _afturV();
    var backBtn=v.querySelector('#_rf_back');
    if(backBtn) backBtn.addEventListener('click', function(){
      try{ if(window.App&&App.switchView){ App.switchView('companies'); return; } }catch(e){}
      history.back();
    });
    function styleModeBtns(){
      [['_rf_m_firms','firms'],['_rf_m_all','all']].forEach(function(p){
        var b=v.querySelector('#'+p[0]); if(!b) return;
        b.classList.toggle('is-on', _state.mode===p[1]);
      });
    }
    function applyMode(){
      var list=v.querySelector('#_rf_list'), ov=v.querySelector('#_rf_overview');
      if(_state.mode==='all'){ list.style.display='none'; ov.style.display=''; renderOverview(); }
      else { ov.style.display='none'; list.style.display=''; renderList(); }
      styleModeBtns();
    }
    v.querySelector('#_rf_q').addEventListener('input', function(e){ _state.q=e.target.value; if(_state.mode==='all') renderOverview(); else renderList(); });
    v.querySelector('#_rf_add').addEventListener('click', addFirm);
    // ↻ Uppfæra — hendir ÖLLUM vísitölum og sækir allt upp á nýtt (skýrslur,
    // tæki og lifandi rekstrarfélög úr gagnagrunni).
    var refBtn=v.querySelector('#_rf_refresh');
    if(refBtn) refBtn.addEventListener('click', async function(){
      refBtn.disabled=true; var old=refBtn.textContent; refBtn.textContent='↻ Sæki…';
      invalidateBru(); invalidateEquip();
      frKrefjastFersks();   // sækja fyrirtaeki beint — ekki úr sameiginlega leitarlistanum (114, allt að 30 sek. gamall)
      _liveRF=null; _liveRFPromise=null; _liveTries=0;
      try{ await ensureLiveRF(); }catch(e){}
      await renderView();
      if(window.Toast&&Toast.show) Toast.show('✓ Uppfært úr gagnagrunni');
      var nb=viewEl()&&viewEl().querySelector('#_rf_refresh');
      if(nb){ nb.disabled=false; nb.textContent=old; }
    });
    var liBtn=v.querySelector('#_rf_listi');
    if(liBtn) liBtn.addEventListener('click', async function(){
      if(liBtn.disabled) return; liBtn.disabled=true;
      try{ await saekjaAdgerdalista(); }
      catch(e){ console.warn('[175] aðgerðalisti:', e); if(window.Toast&&Toast.show) Toast.show('⚠ Listinn varð ekki til — reyndu ↻ Uppfæra og aftur'); }
      liBtn.disabled=false;
    });
    v.querySelector('#_rf_m_firms').addEventListener('click', function(){ _state.mode='firms'; applyMode(); });
    v.querySelector('#_rf_m_all').addEventListener('click', function(){ _state.mode='all'; applyMode(); });
    applyMode();
  }

  // ---- combined overview: all buildings across all firms (totals + flat table) ----
  function computeBldStatus(b, equip, attMap, linkMap, today, caMap, sharedKt){
    var co=companyForBld(b);
    // Per-byggingar talning (facts → worksite → nafn) — sjá bldEquipSt að ofan.
    var st=bldEquipSt(equip, b, co);
    var ktShared=!!(sharedKt&&sharedKt[digits(b.kt)]);
    var att=((!ktShared)&&co&&(attMap[co.id]||attMap[String(co.id)]))||[0,0,0];
    var lks=linkMap[bldLinkKey(b)]||(ktShared?null:linkMap[digits(b.kt)])||{};
    var akey=bldAttachKey(b,co);
    var units=st?st.units:0;
    var A=arsStada(st,att,lks,function(y){ return fileForYearBld(caMap,akey,y,b,ktShared); });
    var hasRep=A.hasRep;
    var hasData=units>0||hasRep||A.einhver||Object.keys(lks).length>0;
    var next=st?st.next:null;
    var overdue=!!(next&&next<today&&hasData);
    var cls = !hasData?'none':(A.nu?'done':(A.fyrri?'need':'other'));
    return {co:co,units:units,att:att,lks:lks,akey:akey,ar:A.ar,hasRep:hasRep,next:next,overdue:overdue,cls:cls,hasData:hasData};
  }
  // 27.12.2026: „Aðgerðalisti" var Excel-skrá frá 02.06.2026 með kennitölum sem hver sem er gat sótt af vefnum. Nú býr takkinn
  // listann til úr SÖMU gögnum og „Allar byggingar" (computeBldStatus), brýnast fyrst. Hrein föll svo prófið nái þeim.
  function adgerdalistiRadir(all, AR4){
    var CUR=AR4[AR4.length-1];
    var STADA={done:'Úttekt '+CUR+' í lagi',need:'Vantar úttekt '+CUR,none:'Engin gögn',other:'Óljóst'};
    function rod(x){ return x.s.cls==='need'?0:(x.s.overdue?1:(x.s.cls==='none'?2:(x.s.cls==='other'?3:4))); }
    var haus=['Rekstrarfélag','Bygging','Kennitala','Staða','Skoðun liðin','Tæki'].concat(AR4,['Næsta skoðun']);
    return [haus].concat(all.slice().sort(function(a,b){
      return rod(a)-rod(b) || String(a.firm).localeCompare(String(b.firm),'is') || String(a.b.nafn||'').localeCompare(String(b.b.nafn||''),'is');
    }).map(function(x){
      return [x.firm,x.b.nafn||'',fmtKt(x.b.kt),STADA[x.s.cls]||'',x.s.overdue?'já':'',x.s.units>0?x.s.units:'']
        .concat(AR4.map(function(y){ return (x.s.ar[y]||{}).done?'x':''; }),[x.s.next||'']);
    }));
  }
  function adgerdalistiCsv(radir){
    return '\ufeff'+radir.map(function(r){ return r.map(function(c){
      var t=String(c==null?'':c); if(/^[=+@-]/.test(t)) t="'"+t;   // Excel má ekki lesa nafn sem formúlu
      return '"'+t.replace(/"/g,'""')+'"';
    }).join(';'); }).join('\r\n');
  }
  async function saekjaAdgerdalista(){
    await ensureLiveRF();
    var data=getData(), equip=await getEquipIndex(), attMap={}, linkMap={};
    try{ if(window.AppSettings&&AppSettings.path){ attMap=AppSettings.path('rf_uttekt_att')||{}; linkMap=AppSettings.path('rf_uttekt_links')||{}; } }catch(e){}
    var caMap=getCaMap(), sharedKt=sharedKtSet(), today=_todayStr(), all=[];
    Object.keys(data).forEach(function(name){ ((data[name].buildings)||[]).forEach(function(b){
      all.push({firm:name,b:b,s:computeBldStatus(b,equip,attMap,linkMap,today,caMap,sharedKt)}); }); });
    if(!all.length) throw new Error('engar byggingar hlaðnar');
    var url=URL.createObjectURL(new Blob([adgerdalistiCsv(adgerdalistiRadir(all, Ar.sidustu(4).map(String)))],{type:'text/csv;charset=utf-8'}));
    var a=document.createElement('a'); a.href=url; a.download='rekstrarfelog-adgerdalisti-'+today+'.csv';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function(){ URL.revokeObjectURL(url); },4000);
    if(window.Toast&&Toast.show) Toast.show('📊 Aðgerðalisti sóttur · '+all.length+' byggingar');
  }
  // shared link renderer for a year-tagged file: Drive-external files
  // (drive_url, no Storage path) link straight out; Storage uploads open via
  // a signed URL through patch 187's _yr-att handler.
  function fileLinkA(file, y, label){
    var title=esc(file.name||'')+' — skjal tengt við '+y+' í fyrirtækinu';
    if(file.drive_url||file.url) return '<a href="'+esc(file.drive_url||file.url)+'" target="_blank" rel="noopener" title="'+title+'" style="color:inherit;text-decoration:none">'+label+' 📄↗</a>';
    return '<a href="#" class="_yr-att" data-path="'+esc(file.path||'')+'" title="'+title+'" style="color:inherit;text-decoration:none">'+label+' 📄</a>';
  }
  function yCellO(done, rep, units, url, file, y){
    var bd='1px solid var(--brd)';
    if(!done) return '<td style="padding:6px 4px;border-bottom:'+bd+';text-align:center;color:var(--ink4)">·</td>';
    var v=units>0?units:'✓'; var greenish=rep||url||file;
    var col=greenish?'#15803d':'var(--brand)', dot=greenish?'#1C8F60':'#3b82f6';
    var inner=url?'<a href="'+esc(url)+'" target="_blank" rel="noopener" style="color:inherit;text-decoration:none">'+v+' 📄↗</a>'
      : (file?fileLinkA(file,y,v)
      : (v+(rep?' 📄':'')));
    return '<td style="padding:6px 4px;border-bottom:'+bd+';text-align:center">'+
      '<span style="display:inline-flex;align-items:center;gap:5px;font-weight:700;font-size:12.5px;color:'+col+'">'+
      '<span style="width:6px;height:6px;border-radius:50%;background:'+dot+';flex:0 0 auto"></span>'+inner+'</span></td>';
  }
  async function renderOverview(){
    var v=viewEl(); if(!v) return; var box=v.querySelector('#_rf_overview'); if(!box) return;
    box.innerHTML='<div style="color:var(--ink4);padding:16px">Hleð…</div>';
    var data=getData(); var equip=await getEquipIndex();
    var attMap={},linkMap={};
    // 17.09.2026 yfirferð: LESTUR — tóm kort þýða „engin viðhengi/hlekkir", sem er
    // gild staða, og ekkert vistast hér. Þögnin er rétt.
    try{ if(window.AppSettings&&AppSettings.path){ attMap=AppSettings.path('rf_uttekt_att')||{}; linkMap=AppSettings.path('rf_uttekt_links')||{}; } }catch(e){}
    var caMap=getCaMap();
    var sharedKt=sharedKtSet();
    var today=_todayStr();
    var all=[], firms=0;
    Object.keys(data).forEach(function(name){ var blds=(data[name].buildings)||[]; if(blds.length) firms++;
      blds.forEach(function(b,bi){ all.push({firm:name,b:b,bi:bi,s:computeBldStatus(b,equip,attMap,linkMap,today,caMap,sharedKt)}); }); });
    var tot={byg:all.length,done:0,need:0,none:0,overdue:0};
    all.forEach(function(r){ if(r.s.cls==='done')tot.done++; else if(r.s.cls==='need')tot.need++; else if(r.s.cls==='none')tot.none++; if(r.s.overdue)tot.overdue++; });
    var f=_state.fltr||'all', q=_state.q.toLowerCase().trim();
    var AR4=Ar.kassar().map(String), CUR=String(Ar.nu());   // AR4 = kassarnir, CUR = líðandi ár
    var rows=all.filter(function(r){
      if(q && !(r.firm.toLowerCase().indexOf(q)>=0 || (r.b.nafn||'').toLowerCase().indexOf(q)>=0 || digits(r.b.kt).indexOf(q.replace(/\D/g,''))>=0)) return false;
      if(f==='done')return r.s.cls==='done'; if(f==='need')return r.s.cls==='need'; if(f==='none')return r.s.cls==='none'; if(f==='overdue')return r.s.overdue; return true;
    });
    // 2026-06-12 (Todoist): smellt á dálkhaus raðar eftir honum (▲/▼ togglar);
    // án vals gildir gamla röðunin félag → bygging.
    function sortVal(r,k){
      switch(k){
        case 'firm':  return r.firm||'';
        case 'byg':   return r.b.nafn||'';
        case 'kt':    return digits(r.b.kt)||'';
        case 'taeki': return +r.s.units||0;
        case 'next':  return r.s.next||'9999-12-31';
        default:      // 'y2026' = ársdálkur
          return /^y\d{4}$/.test(k) ? ((r.s.ar[k.slice(1)]||{}).done?1:0)*100000+(+r.s.units||0) : '';
      }
    }
    rows.sort(function(a,b){
      if(_state.sortKey){
        var va=sortVal(a,_state.sortKey), vb=sortVal(b,_state.sortKey);
        var c = (typeof va==='number' && typeof vb==='number') ? (va-vb) : String(va).localeCompare(String(vb),'is');
        if(c!==0) return c*_state.sortDir;
      }
      if(a.firm!==b.firm)return a.firm<b.firm?-1:1; return (a.b.nafn||'')<(b.b.nafn||'')?-1:1;
    });
    // 2026-06-18: calmer stat bar — one card with dot-coded stats + dividers,
    // instead of five separate multicolour "sticker" boxes.
    function stat(dot,num,lab,col){
      return '<div style="display:flex;align-items:center;gap:8px">'+
        (dot?'<span style="width:8px;height:8px;border-radius:50%;background:'+dot+';flex:0 0 auto"></span>':'')+
        '<span style="font-size:18px;font-weight:800;color:'+(col||'var(--ink1)')+';font-variant-numeric:tabular-nums">'+num+'</span>'+
        '<span style="font-size:12px;color:var(--ink3)">'+lab+'</span></div>';
    }
    var sep='<span style="width:1px;height:26px;background:var(--brd)"></span>';
    var totHtml='<div class="_ovr-totals" style="display:flex;align-items:center;gap:20px;flex-wrap:wrap;background:var(--surface);border:1px solid var(--brd);border-radius:12px;padding:12px 18px;margin-bottom:14px;box-shadow:0 1px 2px rgba(16,24,40,.04)">'+
      stat('',firms,'félög')+sep+stat('var(--hairline)',tot.byg,'byggingar')+sep+
      stat('#1C8F60',tot.done,'með úttekt '+CUR,'#15803d')+
      stat('#D99206',tot.need,'vantar '+CUR,'#b7791f')+
      stat('#f97316',tot.none,'engin gögn','#b45309')+
      stat('#ef4444',tot.overdue,'skoðun liðin','#b91c1c')+
      '</div>';
    function chip(key,label){ var on=f===key; return '<button class="_rf_fchip" data-f="'+key+'" style="padding:6px 12px;border:1px solid '+(on?'var(--brand)':'var(--brd2)')+';background:'+(on?'var(--brand)':'var(--surface)')+';color:'+(on?'#fff':'var(--ink2)')+';border-radius:99px;font-size:12.5px;font-weight:600;cursor:pointer">'+label+'</button>'; }
    var chips='<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">'+
      chip('all','Allir ('+all.length+')')+chip('done','✓ Með úttekt '+CUR+' ('+tot.done+')')+chip('need','⏳ Vantar '+CUR+' ('+tot.need+')')+chip('none','⚠ Engin gögn ('+tot.none+')')+chip('overdue','⏰ Skoðun liðin ('+tot.overdue+')')+'</div>';
    var bd='1px solid var(--brd)';
    var trs=rows.map(function(r){
      var b=r.b, s=r.s;
      var bname = s.co ? '<a href="#" data-coid="'+s.co.id+'" class="_rf_open" style="color:var(--brand);text-decoration:none">'+esc(b.nafn)+'</a>' : esc(b.nafn)+' <span style="color:var(--brd2);font-size:11px">(ekki í skrá)</span>';
      if (b.stadur_nr!=null && b.stadur_nr!=='') bname += ' <span style="color:#5b6475;font-size:11px;font-family:\'JetBrains Mono\',ui-monospace,monospace">nr. '+esc(String(b.stadur_nr))+'</span>';
      var unitCell='<td style="padding:5px 6px;border-bottom:'+bd+';text-align:center;'+(s.units>0?'font-weight:600':'color:#b45309')+'">'+(s.units>0?s.units:(s.hasRep?'–':'0'))+'</td>';
      var yCells=AR4.map(function(y){ var a=s.ar[y]; return yCellO(a.done,a.rep,s.units,s.lks[y],a.file,y); }).join('');
      var nextCell = s.next ? '<td style="padding:5px 6px;border-bottom:'+bd+';text-align:center;'+(s.overdue?'background:#fef2f2;color:#b91c1c;font-weight:700;':'color:var(--ink2);')+'font-variant-numeric:tabular-nums;white-space:nowrap" title="'+esc(s.next)+'">'+esc(monthLabel(s.next))+'</td>' : '<td style="padding:5px 6px;border-bottom:'+bd+';text-align:center;color:var(--brd2)">—</td>';
      return '<tr>'+
        '<td style="padding:5px 6px;border-bottom:'+bd+';color:var(--ink2);white-space:nowrap">'+esc(r.firm)+'</td>'+
        '<td style="padding:5px 6px;border-bottom:'+bd+'">'+bname+'</td>'+
        '<td style="padding:5px 6px;border-bottom:'+bd+';color:var(--ink3);font-variant-numeric:tabular-nums;white-space:nowrap">'+fmtKt(b.kt)+'</td>'+
        unitCell+yCells+nextCell+'</tr>';
    }).join('');
    if(!trs) trs='<tr><td colspan="9" style="padding:16px;text-align:center;color:var(--ink4)">Ekkert fannst.</td></tr>';
    box.innerHTML='<div class="noprint" style="display:flex;justify-content:flex-end;margin-bottom:8px"><button id="_rf_print" style="padding:7px 13px;border:1px solid var(--brand);background:var(--brand);color:#fff;border-radius:8px;font-weight:600;font-size:13px;cursor:pointer">🖨 Prenta skýrslu</button></div>'+totHtml+chips+
      '<div class="rf-ovwrap" style="overflow-x:auto;background:var(--surface);border:1px solid var(--brd);border-radius:12px"><table class="rf-ovtbl" style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr>'+
      sth('firm','Rekstrarfélag','left','6px')+
      sth('byg','Bygging','left','6px')+
      sth('kt','Kennitala','left','6px')+
      sth('taeki','Tæki','center','4px')+
      AR4.map(function(y){ return sth('y'+y,y,'center','4px'); }).join('')+
      sth('next','Næsta skoðun','center','6px')+
      '</tr></thead><tbody>'+trs+'</tbody></table></div>';
    function sth(k,label,align,pad){
      var on=_state.sortKey===k;
      var arrow=on?(_state.sortDir===1?' ▲':' ▼'):'';
      return '<th class="_rf_sth" data-k="'+k+'" title="Raða eftir '+esc(label)+'" style="text-align:'+align+';color:'+(on?'var(--ink1)':'var(--ink3)')+';font-size:12px;padding:8px '+pad+';border-bottom:1px solid var(--brd);cursor:pointer;user-select:none;white-space:nowrap">'+esc(label)+arrow+'</th>';
    }
    box.querySelectorAll('._rf_sth').forEach(function(h){ h.addEventListener('click', function(){
      var k=h.getAttribute('data-k');
      if(_state.sortKey===k){ if(_state.sortDir===1){ _state.sortDir=-1; } else { _state.sortKey=''; _state.sortDir=1; } }
      else { _state.sortKey=k; _state.sortDir=1; }
      renderOverview();
    }); });
    box.querySelectorAll('._rf_fchip').forEach(function(c){ c.addEventListener('click', function(){ _state.fltr=c.getAttribute('data-f'); renderOverview(); }); });
    box.querySelectorAll('._rf_open').forEach(function(a){ a.addEventListener('click', function(e){ e.preventDefault(); openCompany(a.getAttribute('data-coid')); }); });
    var _pb=box.querySelector('#_rf_print'); if(_pb) _pb.onclick=function(){ if(window.SlokkPrint) window.SlokkPrint('Rekstrarfélög — byggingar og úttektir', box, true); };
  }

  // 23.09.2026 (Agnar: hindra hopp): listinn er tæmdur og byggður upp á nýtt (kort fyrir kort) í hvert sinn sem sía, leit
  // eða smellur kallar á hann — skrunstaðan fór þá á núll og fókus hvarf úr reitnum sem var í notkun. Sett aftur strax; sjá 388.
  var _opin=Object.create(null);   // 23.09.2026: nöfn félaga sem notandinn hefur opnað — lifa endurteikningu
  // 29.11.2026 (Agnar: „Rekstrarfélög sem grunn afslátturinn"): grunn-afsláttarhópur per rekstrarfélag úr
  // rekstrarfelag_afslattur (discount_tier). Allar eignir félaganna erfa hann (kveikja fyrirtaeki_tier_erfa).
  // Spjaldið las áður AÐEINS afslattur_pct og sýndi „enginn samningsafsláttur" þótt 15% hópur væri á. Lesið hér svo
  // haus rekstrarfélagsins sýni grunn-afsláttinn. Skyndiminni 60 s — gildi af annarri vél má ekki verða gamalt lengi.
  var _rekfTierC=null, _rekfTierTs=0, _allTiers=[], _rekfTierOK=false;
  async function loadRekfTierMap(){
    if(_rekfTierC && _rekfTierOK && Date.now()-_rekfTierTs<60000) return _rekfTierC;
    var map={};
    try{
      var sb=(window.DB&&DB.sb); if(!sb) return _rekfTierC||map;
      // KASTA á leslvillu (supabase-js kastar ekki sjálft) svo tómt/hálft kort festist ALDREI í skyndiminni: RLS getur
      // skilað [] meðan tókinn er að hitna — það má ekki sitja í 60 s og sýna „enginn hópur" ranglega á prófílnum.
      var tq=await sb.from('discount_tiers').select('id,tier_name').order('tier_name'); if(tq.error) throw tq.error;
      if(tq.data) _allTiers=tq.data;
      var r=await sb.from('rekstrarfelag_afslattur').select('rekstrarfelag,discount_tier_id,discount_tiers(tier_name,ext_refill_pct,ext_service_pct,hose_service_pct,detector_service_pct,hardware_purchase_pct,general_service_pct)'); if(r.error) throw r.error;
      (r.data||[]).forEach(function(x){
        if(x.discount_tier_id==null) return;
        var t=x.discount_tiers||{};
        var pcts=[t.ext_refill_pct,t.ext_service_pct,t.hose_service_pct,t.detector_service_pct,t.hardware_purchase_pct,t.general_service_pct].filter(function(p){return p!=null;}).map(Number);
        var uniq=pcts.filter(function(p,i){return pcts.indexOf(p)===i;});
        map[x.rekstrarfelag]={ tierId:x.discount_tier_id, nafn:t.tier_name||'', pct: uniq.length===1? uniq[0] : (pcts.length? Math.max.apply(null,pcts) : null), einn: uniq.length===1 };
      });
      _rekfTierC=map; _rekfTierTs=Date.now(); _rekfTierOK=true;   // vista AÐEINS þegar bæði köll heppnuðust
    }catch(e){ console.warn('[rekstrarfelog] grunn-afsláttur', e); _rekfTierOK=false; }
    return _rekfTierC||map;
  }
  function tierOpts(sel){ return _allTiers.map(function(t){ return '<option value="'+t.id+'"'+(String(t.id)===String(sel==null?'':sel)?' selected':'')+'>'+esc(t.tier_name)+'</option>'; }).join(''); }

  // Setja/breyta grunn-afsláttarhóp rekstrarfélagsins (Agnar 29.11.2026: „bæta við" — fellilisti á prófílnum).
  // Staðfesting telur eignir sem FYLGJA (null eða báru gamla grunninn → fá nýja) og þær sem bera ANNAN handvalinn hóp
  // (standa óbreyttar og eru nefndar). Kveikjan fyrirtaeki_tier_erfa sér um nýjar eignir eftir á.
  var _rekfBusy=false;
  // nyr = { nafn, lysing, stofna() → id }: hópurinn er stofnaður hér, EFTIR staðfestingu (Sérverð-flipinn 578, félag án hóps). Skilar true sé vistað.
  async function applyRekfBase(rekf, nyTier, selEl, nyr){
    var sb=(window.DB&&DB.sb); if(!sb){ alert('Engin gagnabankatenging.'); return; }
    if(_rekfBusy) return;                 // endurkomuvörn — aldrei tvö vistunarköll samtímis (verð á reikning)
    _rekfBusy=true; if(selEl) selEl.disabled=true;
    var gamli=null;
    try{
      // supabase-js KASTAR EKKI — villan kemur í .error (sama og 296 varar við). Stöðva á HVERRI leslvillu svo
      // við reiknum aldrei fylgjendur rangt né vistum grunn án þess að uppfæra eignirnar.
      var bq=await sb.from('customers_base').select('id,kennitala').eq('rekstrarfelag', rekf); if(bq.error) throw bq.error;
      var baseIds=(bq.data||[]).map(function(x){return x.id;}); if(!baseIds.length){ alert('Engin félög í rekstrarfélaginu.'); return; }
      var cq=await sb.from('rekstrarfelag_afslattur').select('discount_tier_id').eq('rekstrarfelag', rekf).maybeSingle(); if(cq.error) throw cq.error;
      gamli=cq.data?cq.data.discount_tier_id:null;
      // STAÐFEST GEGN GRUNNI (Agnar 29.11): reiturinn var byggður á grunni sem kann að vera úreltur (önnur vél, eða
      // hitnandi tóki sem skilaði tómu RLS). Passi grunnurinn sem reiturinn þekkti ekki við gagnabankann → EKKERT skrifað,
      // kortið endurhlaðið. Ver gegn því að skrifa rangt verð á reikning út frá úreltu korti.
      var renderedBase = selEl ? (selEl.getAttribute('data-base')||'') : String(gamli==null?'':gamli);
      if(String(renderedBase)!==String(gamli==null?'':gamli)){
        if(selEl) selEl.value=gamli==null?'':String(gamli);
        _rekfTierC=null; _rekfTierTs=0; _rekfTierOK=false; try{ renderList(); }catch(e){}
        alert('Kortið var úrelt — grunn-afslátturinn hafði breyst annars staðar. Það var endurhlaðið; skoðaðu og reyndu aftur.');
        return;
      }
      // Engin breyting (sami hópur og fyrir) → ekkert að gera, engin vistun.
      if(nyr && gamli!=null){ alert('Félagið er þegar komið í afsláttarhóp. Endurhladdu síðuna og reyndu aftur.'); return; }
      if(!nyr && String(nyTier||'')===String(gamli==null?'':gamli)){ if(selEl) selEl.value=gamli==null?'':String(gamli); return; }
      var fq=await sb.from('fyrirtaeki').select('id,nafn,kennitala,discount_tier_id').in('customer_base_id', baseIds).is('deleted_at', null); if(fq.error) throw fq.error;
      var rows=fq.data||[];
      var fylgja=rows.filter(function(r){ return r.discount_tier_id==null || (gamli!=null && String(r.discount_tier_id)===String(gamli)); });
      var annad=rows.filter(function(r){ return r.discount_tier_id!=null && String(r.discount_tier_id)!==String(gamli==null?'\u0000':gamli) && String(r.discount_tier_id)!==String(nyTier||'\u0000'); });
      // kennitölur hópsins (fyrir vidskiptavinir — 296 fetchTierFor fellur á þær þegar engin fyrirtaeki-röð kt-sins ber hóp)
      var ktSet={}; (bq.data||[]).forEach(function(x){ if(x.kennitala) ktSet[x.kennitala]=1; }); rows.forEach(function(r){ if(r.kennitala) ktSet[r.kennitala]=1; });
      var ktList=Object.keys(ktSet);
      var nyNafn=nyr?('nýr hópur „'+nyr.nafn+'“'):nyTier?((_allTiers.find(function(t){return String(t.id)===String(nyTier);})||{}).tier_name||('hópur '+nyTier)):'— enginn —';
      var msg='Setja grunn-afslátt „'+rekf+'“ á: '+nyNafn+'\n\n'+(nyr?nyr.lysing+'\n\n':'')+fylgja.length+' eign'+(fylgja.length===1?'':'ir')+' fylgja (fá þennan hóp).'+(annad.length?'\n'+annad.length+' eign'+(annad.length===1?'':'ir')+' með annan, handvalinn hóp standa óbreyttar: '+annad.slice(0,6).map(function(r){return r.nafn;}).join(', ')+(annad.length>6?'…':''):'')+'\n\nAllar NÝJAR eignir félaganna erfa hópinn sjálfkrafa eftir þetta.';
      if(!window.confirm(msg)){ if(selEl) selEl.value=gamli==null?'':String(gamli); return; }
      if(nyr) nyTier=await nyr.stofna();
      var val=nyTier?+nyTier:null;
      // SKRIFRÖÐ: eignir FYRST (fyrirtaeki + vidskiptavinir), grunnurinn SÍÐAST — svo misheppnist uppfærsla eignanna
      // standi gamli grunnurinn og fylgjendurnir reiknist aftur rétt (ekki strandaðir sem „handvalnir").
      if(fylgja.length){ var u=await sb.from('fyrirtaeki').update({discount_tier_id: val}).in('id', fylgja.map(function(r){return r.id;})); if(u.error) throw u.error; }
      if(ktList.length){ var vFilter=gamli!=null ? ('discount_tier_id.is.null,discount_tier_id.eq.'+gamli) : 'discount_tier_id.is.null';
        var vu=await sb.from('vidskiptavinir').update({discount_tier_id: val}).in('kennitala', ktList).or(vFilter); if(vu.error) throw vu.error; }
      var up=await sb.from('rekstrarfelag_afslattur').upsert({rekstrarfelag:rekf, discount_tier_id: val, updated_at:new Date().toISOString(), updated_by:'rekstrarfélög-prófíll'}, {onConflict:'rekstrarfelag'}); if(up.error) throw up.error;
      // nýr hópur er ekki í hópalista Sölu fyrr en hann er sóttur aftur — annars greiddi félagið fullt verð í allt að mínútu
      try{ if(window.Afslattarhopar){ if(Afslattarhopar.reload) await Afslattarhopar.reload(); if(Afslattarhopar.forget) Afslattarhopar.forget(); } }catch(e){}
      try{ if(window.Toast&&Toast.show) Toast.show('✓ Grunn-afsláttur uppfærður · '+fylgja.length+' eignir fylgja'); }catch(e){}
      _rekfTierC=null; _rekfTierTs=0;
      try{ renderList(); }catch(e){}
      return true;
    }catch(e){ console.warn('[rekstrarfelog] grunn-afsláttur vista', e); if(selEl) selEl.value=gamli==null?'':String(gamli); alert('Vista mistókst — ekkert var vistað að hluta: '+((e&&e.message)||e)); }
    finally{ _rekfBusy=false; if(selEl) selEl.disabled=false; }
  }
  window.RekfAfslattur={ setja:function(rekf,nyr){ return applyRekfBase(rekf, null, null, nyr); }, gleyma:function(){ _rekfTierC=null; _rekfTierTs=0; } };
  if(!window.__rekfAfslBound){ window.__rekfAfslBound=1;
    document.addEventListener('change', function(e){ var s=e.target&&e.target.closest?e.target.closest('._rfh_tiersel'):null; if(!s||_rekfBusy) return; var rekf=s.getAttribute('data-rekf'); if(rekf) applyRekfBase(rekf, s.value||null, s); }, true);
    document.addEventListener('click', function(e){ var s=e.target&&e.target.closest?e.target.closest('._rfh_tiersel,._rfh_tierlbl'):null; if(s) e.stopPropagation(); }, true);
    // ⚙︎ Breyta — opnar afsláttarhópa-glugga (296) svo Agnar breyti afslætti eftir flokkum/stökum vörum beint úr hópnum.
    document.addEventListener('click', function(e){ var b=e.target&&e.target.closest?e.target.closest('._rfh_tieredit'):null; if(!b||b.disabled) return; e.preventDefault(); e.stopPropagation(); if(window.Afslattarhopar&&Afslattarhopar.open){ try{ Afslattarhopar.open(); }catch(err){ try{ if(window.Toast&&Toast.show) Toast.show('Villa við að opna afsláttsglugga'); }catch(_){} } } else { try{ if(window.Toast&&Toast.show) Toast.show('Afsláttarhópar ekki tilbúnir — endurhladdu síðuna'); }catch(_){} } }, true);
  }
  async function renderList(){
    var v=viewEl(); if(!v) return; var box=v.querySelector('#_rf_list'); if(!box) return;
    var _aftur=(window.Stodugt&&Stodugt.vernda)?Stodugt.vernda(box):null;
    var data=getData(); var q=_state.q.toLowerCase().trim();
    var names=Object.keys(data);
    var rekfTier=await loadRekfTierMap();   // rekstrarfélag → grunn-afsláttarhópur
    box.innerHTML='';
    // 26.10.2026: merkið á fyrirtækjasíðu (298) biður um að kort félagsins opnist (window.__rfOpna)
    var vilOpna = window.__rfOpna || null; if (vilOpna) _opin[vilOpna] = 1;
    var shown=0;
    // Hero-yfirferðartölur (⚠ liðin skoðun per félag) — sama status-lógík og
    // yfirlitið, reiknað einu sinni fyrir öll félög.
    var overdueByFirm={}, bruByFirm={};
    try {
      var equip=await getEquipIndex();
      var bruIx=await getBruIndex();
      var attMap={},linkMap={};
      // 17.09.2026 yfirferð: sami LESTUR og að ofan — tóm kort eru gild staða og
      // ytra try/catch-ið (hero counts) skrifar í console ef eitthvað fellur. Þögnin er rétt.
      try{ if(window.AppSettings&&AppSettings.path){ attMap=AppSettings.path('rf_uttekt_att')||{}; linkMap=AppSettings.path('rf_uttekt_links')||{}; } }catch(e){}
      var caMap=getCaMap(), sharedKt=sharedKtSet(), today=_todayStr();
      names.forEach(function(name){
        var n=0, seenBru={};
        ((data[name]||{}).buildings||[]).forEach(function(b){
          try{ if(computeBldStatus(b,equip,attMap,linkMap,today,caMap,sharedKt).overdue) n++; }catch(e){}
          // 2026-07-27: hversu margir staðir félagsins eru í brunakerfisþjónustu
          // (hver fyrirtækja-röð talin einu sinni — sjá firstTime í _fillBodyInner)
          try{ var c=companyForBld(b), x=c?bruIx.get(c.id):null;
            if(x && x.inService) seenBru[c.id]=1; }catch(e){}
        });
        overdueByFirm[name]=n; bruByFirm[name]=Object.keys(seenBru).length;
      });
    } catch(e){ console.warn('[rekstrarfelog] hero counts', e); }
    if(box!==((viewEl()||{}).querySelector? viewEl().querySelector('#_rf_list'):box)) return; // view re-rendered meanwhile
    names.forEach(function(name){
      var info=data[name]; var blds=info.buildings||[];
      var match=!q || name.toLowerCase().indexOf(q)>=0 || (info.emails||[]).some(function(e){return e.toLowerCase().indexOf(q)>=0;}) ||
        blds.some(function(b){return (b.nafn||'').toLowerCase().indexOf(q)>=0 || digits(b.kt).indexOf(q.replace(/\D/g,''))>=0;});
      if(!match) return; shown++;
      var card=document.createElement('div');
      card.className='_rf_card rfa';
      var subBits=[];
      if(info.kt) subBits.push('kt. '+fmtKt(info.kt));
      if((info.emails||[]).length) subBits.push(info.emails[0]);
      else if(info.domain) subBits.push(info.domain);
      var ov=overdueByFirm[name]||0, nb=bruByFirm[name]||0;
      // Síma-vefjun (30.11.2026): kort með brunakerfis-pillu (🔔 nb>0) eru þyngst — með line-tákni + „hús"-orðinu
      // komast þau ekki á eina línu á ≤560px, svo pillu-röðin fer á aðra línu og félagsnafnið heldst heilt.
      // Önnur kort (ghost + e.t.v. ⚠ útrunnið + akstur) halda einni línu. Mælt á 375px: 0 skörun, 13 ein, 4 wrap.
      if(nb>0) card.className+=' rfa--wrap';
      // Navy prófílhaus (28.11.2026): sync-gögn úr `info`/byggingum fyrir vinstri+miðju klasana (gáttin fyllist þegar kortið opnast).
      var _rfhContact=(function(){
        var cp=[], tg=info.tengilidur||'';
        if(tg) cp.push('<span class="_rfh_c">'+rfI('user')+'<span>'+esc(tg)+'</span></span>');
        // Sér-síminn aðeins ef hann er EKKI þegar inni í tengiliða-reitnum (gögnin geyma stundum síma í nafninu).
        var sd=String(info.simi||'').replace(/\D/g,'');
        if(sd && tg.replace(/\D/g,'').indexOf(sd)<0) cp.push('<span class="_rfh_c">'+rfI('phone')+'<span>s. '+esc(info.simi)+'</span></span>');
        var em0=(info.emails&&info.emails[0])||info.domain||'';
        if(em0) cp.push('<span class="_rfh_c">'+rfI('mail')+'<span>'+esc(em0)+'</span></span>');
        return cp.length? cp.join('') : '<span class="_rfh_dim">Tengiliður og sími vantar</span>';
      })();
      var _rfhDisc=0; blds.forEach(function(b){ try{ var c=companyForBld(b); if(c) _rfhDisc=Math.max(_rfhDisc, +c.afslattur_pct||0); }catch(e){} });
      // Grunn-afsláttarhópur rekstrarfélagsins (tier) gengur fyrir — það er „grunn afslátturinn sem allt fylgir".
      var _rekfG=rekfTier[name];
      var _rfhSamn = (_rekfG && _rekfG.pct!=null)
        ? '<div class="_rfh_crow">'+rfI('tag')+'<span><b>'+esc(_rekfG.pct)+'%</b> grunn-afsláttur'+(_rekfG.einn?'':' (allt að)')+' · hópur '+esc(_rekfG.nafn)+' — allar eignir fylgja · <a href="#" class="_rfh_serverd" data-rfh-serverd="1">sjá sérverð</a></span></div>'
        : (_rfhDisc>0
          ? '<div class="_rfh_crow">'+rfI('tag')+'<span><b>'+_rfhDisc+'%</b> afsláttur af búnaði</span></div>'
          : '<div class="_rfh_crow _rfh_dim">'+rfI('tag')+'<span>Fast verð — enginn samningsafsláttur</span></div>');
      // Setjari: fellilisti yfir afsláttarhópa — grunn-afsláttur rekstrarfélagsins sem allar eignir fylgja (líka nýjar).
      // Læst þar til hóparnir hafa hlaðist (29.11): úrelt/tómt kort má ALDREI knýja vistun (verð á reikning). data-base
      // geymir grunninn sem reiturinn var byggður á — applyRekfBase ber hann saman við gagnabankann fyrir vistun.
      var _tiersOK=_rekfTierOK && _allTiers.length>0;
      var _rfhBase=(_rekfG&&_rekfG.tierId!=null)?String(_rekfG.tierId):'';
      var _rfhTierSel='<label class="_rfh_tierlbl" style="display:flex;align-items:center;gap:6px;margin-top:7px;font:600 10.5px \'JetBrains Mono\',ui-monospace,monospace;letter-spacing:.04em;color:#bcd0ea">Grunn-afsláttur: '+
        '<select class="_rfh_tiersel" data-rekf="'+esc(name)+'" data-base="'+esc(_rfhBase)+'"'+(_tiersOK?'':' disabled')+' title="Grunn-afsláttarhópur rekstrarfélagsins — allar eignir félaganna fylgja honum, líka nýjar" style="font:600 12px \'IBM Plex Sans\',system-ui,sans-serif;padding:3px 7px;border-radius:6px;border:1px solid rgba(160,190,230,.35);background:#17283f;color:#eaf2ff;cursor:pointer;min-width:150px'+(_tiersOK?'':';opacity:.6;cursor:wait')+'">'+
          (_tiersOK ? ('<option value="">— enginn —</option>'+tierOpts(_rekfG&&_rekfG.tierId)) : '<option>hleð…</option>')+
        '</select>'+
        // 30.11.2026 (Agnar: „vill bara geta opnað glugga og breytt afslættinum eftir flokkum eða stökum vörum"):
        // gírinn opnar sama afsláttarhópa-glugga og á stökum félögum (296 Afslattarhopar.open) — sex flokka-prósentur +
        // úthlutun stakra vara í flokk. Ritillinn var aðeins á gamla kassanum; nýi hópur-hausinn hafði bara fellilistann.
        '<button type="button" class="_rfh_tieredit"'+(_tiersOK?'':' disabled')+' title="Breyta afsláttsprósentum eftir flokkum — opnar afsláttarhópa-glugga" style="font:600 11px \'IBM Plex Sans\',system-ui,sans-serif;padding:3px 9px;border-radius:6px;border:1px solid rgba(160,190,230,.35);background:#1d3250;color:#eaf2ff;cursor:pointer'+(_tiersOK?'':';opacity:.5;cursor:wait')+'">⚙︎ Breyta</button>'+
        '</label>';
      card.innerHTML=
        '<button class="_rf_head rfa__head" type="button">'+
          '<span class="rfa__logo"><svg width="22" height="22" viewBox="0 0 24 24"><path d="M3 21h18M5 21V7l8-4v18M19 21V11l-6-3"/></svg></span>'+
          '<span class="rfa__id">'+
            '<span class="rfa__name">'+esc(name)+'</span>'+
            '<span class="rfa__sub">'+esc(subBits.join(' · ')||'—')+'</span>'+
          '</span>'+
          '<span class="rfa__pills">'+
            '<span class="rf-pill rf-pill--ghost" title="'+blds.length+' byggingar"><span class="rf-e">'+rfPI('bldg2')+'</span>'+blds.length+'<span class="rf-blabel"> hús</span></span>'+
            (nb>0?'<span class="rf-pill rf-pill--bru" title="Staðir félagsins í brunakerfisþjónustu"><span class="rf-e">'+rfPI('bell')+'</span>'+nb+'</span>':'')+
            (ov>0?'<span class="rf-pill rf-pill--overdue" title="Útrunnar skoðanir"><span class="rf-e">'+rfPI('alertt')+'</span>'+ov+'</span>':'')+
            '<span class="rfa__chev">⌄</span>'+
          '</span>'+
        '</button>'+
        '<div class="rfa__body"><div class="rfa__pad">'+
          // 28.11.2026 (Agnar: „brunaholf v4 þema" · mockup): navy prófílhaus — þrír klasar í einni rönd, flipar undir.
          // Auðkenni+samband (sync) · Þjónustusamningur (afsláttur, sync) · Þjónustugátt (fyllist þegar kortið opnast, 537).
          '<div class="_rf_profilhaus">'+
            '<div class="_rfh_col _rfh_id">'+
              '<div class="_rfh_logo"><svg viewBox="0 0 24 24"><path d="M3 21h18M5 21V7l8-4v18M19 21V11l-6-3"/></svg></div>'+
              '<div class="_rfh_idtxt">'+
                '<div class="_rfh_name">'+esc(name)+'</div>'+
                '<div class="_rfh_contact">'+_rfhContact+'</div>'+
              '</div>'+
            '</div>'+
            '<div class="_rfh_col _rfh_samningur">'+
              '<div class="_rfh_ctitle">'+rfI('file')+'Þjónustusamningur</div>'+
              _rfhSamn+
              _rfhTierSel+
            '</div>'+
            '<div class="_rfh_col _rfh_gatt">'+
              '<div class="_rfh_ctitle">'+rfI('monitor')+'Þjónustugátt</div>'+
              '<div class="_rfh_gatt_sum"><span class="_rfh_dim">Hleð…</span></div>'+
              '<button type="button" class="_rfh_gbtn">'+rfI('gear')+'Opna gátt</button>'+
            '</div>'+
          '</div>'+
          // 27.11.2026 (Agnar: „flipar eins og í hausnum"): flipaborði efst — Yfirlit/Byggingar/Þjónustugátt/
          // Samskipti/Skjöl. Byggingar sjálfgefið. Situr í rfa__pad (lifir endurteikningu _rf_body); sýnd keyrð
          // af [data-rftab] á ._rf_card gegnum pure-CSS — engin vakt, óháð því hvenær 286/288/537 mounta.
          '<div class="_rf_tabs" role="tablist">'+
            '<button type="button" data-rft="yfirlit">'+rfI('grid')+'Yfirlit</button>'+
            '<button type="button" data-rft="bygg">'+rfI('bldg')+'Byggingar</button>'+
            '<button type="button" data-rft="gatt">'+rfI('monitor')+'Þjónustugátt</button>'+
            '<button type="button" data-rft="samskipti">'+rfI('chat')+'Samskipti</button>'+
            '<button type="button" data-rft="skjol">'+rfI('file')+'Skjöl</button>'+
            '<button type="button" data-rft="serverd">'+rfI('tag')+'Sérverð</button>'+
            '<button type="button" data-rft="hreyfingar">'+rfI('file')+'Hreyfingar</button>'+
          '</div>'+
          // 2026-06-12 (Todoist): athugasemd beint á borðanum — vistast sjálfkrafa
          // 04.10.2026: fjöllína svo löng athugasemd sjáist öll (field-sizing:content í 442) — áður klipptist hún í einni línu
          '<textarea class="_rf_note ssp-reitur" rows="1" placeholder="Athugasemd um rekstraraðilann — vistast sjálfkrafa">'+esc(info.notes||'')+'</textarea>'+
          '<button type="button" class="_rf_note_meira" hidden>Sýna allt ▾</button>'+
          // 27.11.2026: Þjónustugátt félagsins (537) — staða, erindi og hvað kúnninn sér; fyllt þegar kortið opnast
          '<div class="_rf_gatt"></div>'+
          '<div class="_rf_body"></div>'+
        '</div></div>';
      var body=card.querySelector('._rf_body');
      // Flipar: Byggingar sjálfgefið. CSS felur allt nema virka flipann eftir [data-rftab].
      card.dataset.rftab='bygg';
      function setRfTab(t){ var tabs=card.querySelector('._rf_tabs'); if(!tabs) return; if(t) card.dataset.rftab=t; Array.prototype.forEach.call(tabs.children,function(b){ b.classList.toggle('is-active', b.dataset.rft===card.dataset.rftab); }); }
      setRfTab();
      (function(){ var tabs=card.querySelector('._rf_tabs'); if(tabs) tabs.addEventListener('click',function(e){ var b=e.target.closest('button[data-rft]'); if(!b) return; setRfTab(b.dataset.rft); if(b.dataset.rft==='serverd' && window.RekfServerd) RekfServerd.opna(card,name); if(b.dataset.rft==='hreyfingar' && window.RekfHreyfingar) RekfHreyfingar.opna(card,name,blds); }); })();
      // Navy-haus: „Opna gátt" stekkur á Þjónustugátt-flipann (fulla spjaldið 537 er þar).
      (function(){ var gb=card.querySelector('._rfh_gbtn'); if(gb) gb.addEventListener('click',function(){ setRfTab('gatt'); }); })();
      // 16.12.2026: „sjá sérverð" í hausnum stekkur á Sérverð-flipann
      (function(){ var sl=card.querySelector('[data-rfh-serverd]'); if(sl) sl.addEventListener('click',function(e){ e.preventDefault(); e.stopPropagation(); setRfTab('serverd'); if(window.RekfServerd) RekfServerd.opna(card,name); }); })();
      function flip(){
        var open=!card.classList.contains('is-open');
        card.classList.toggle('is-open',open);
        // 23.09.2026: hvaða kort eru opin lifði AÐEINS í DOM-inu, svo hver endurteikning (leit, sía, smellur) lokaði þeim
        // öllum — og skrunstaðan fylgdi með niður. Munað hér svo kortið sem verið er að vinna í standi áfram opið.
        if(open) _opin[name]=1; else delete _opin[name];
        if(open && !body.dataset.filled){ body.dataset.filled='1'; fillBody(body,name,info); }
        if(open) openGattMirror();
        if(open) noteMeira();
      }
      // „Sýna allt" við athugasemdina: sést aðeins þegar textinn kemst ekki fyrir í samanbrotna reitnum (mælt þegar kortið er opið)
      function noteMeira(){ try{ var n=card.querySelector('._rf_note'), mb=card.querySelector('._rf_note_meira'); if(!n||!mb) return;
        requestAnimationFrame(function(){ var opid=n.classList.contains('_opid'); mb.hidden=!opid && n.scrollHeight<=n.clientHeight+4; mb.textContent=opid?'Fela ▴':'Sýna allt ▾'; }); }catch(e){} }
      card.querySelector('._rf_note_meira').addEventListener('click',function(){ var n=card.querySelector('._rf_note'); n.classList.toggle('_opid'); if(!n.classList.contains('_opid')) n.scrollTop=0; noteMeira(); });
      function rfGattFylla(){ try{ if(window.RfGatt) RfGatt.fylla(card.querySelector('._rf_gatt'), blds.map(function(b){ return b.customer_base_id; })); }catch(e){} }
      // Navy-haus → hægri klasinn speglar aðgangs-merkið og erindatöluna úr spjaldinu (537) þegar það hefur fyllst.
      // Les aðeins (textContent/classList) — engin ný fyrirspurn, enginn vörður; fulla spjaldið lifir áfram á gátt-flipanum.
      function rfHausGatt(){ try{
        var g=card.querySelector('._rf_gatt'), sum=card.querySelector('._rfh_gatt_sum'); if(!g||!sum) return false;
        var pill=g.querySelector('.rfg-p'), mtxt=((g.querySelector('.rfg-m')||{}).textContent)||'';
        var mm=mtxt.match(/(\d+)\s*opin/);
        if(!pill && !mm) return false;
        var cls=pill&&pill.classList.contains('vara')?'vara':(pill&&pill.classList.contains('gott')?'gott':'ovirk');
        var html='';
        if(pill) html+='<div class="_rfh_crow">'+rfI('key')+'<span>Aðgangur: <span class="_rfh_pill '+cls+'">'+esc(pill.textContent||'')+'</span></span></div>';
        if(mm) html+='<div class="_rfh_crow">'+rfI('chat')+'<span><b>'+mm[1]+'</b> '+(Number(mm[1])%10===1 && Number(mm[1])%100!==11?'opið erindi':'opin erindi')+'</span></div>';
        sum.innerHTML=html||'<div class="_rfh_crow _rfh_dim">'+rfI('key')+'<span>Engin opin gátt skráð</span></div>';
        return true;
      }catch(e){ return false; } }
      function openGattMirror(){ rfGattFylla(); var n=0; var t=setInterval(function(){ n++;
        if(!card.classList.contains('is-open')){ clearInterval(t); return; }
        if(rfHausGatt()){ clearInterval(t); return; }
        if(n>12){ clearInterval(t); var s=card.querySelector('._rfh_gatt_sum'); if(s && /Hleð/.test(s.textContent||'')) s.innerHTML='<div class="_rfh_crow _rfh_dim">'+rfI('key')+'<span>Engin opin gátt skráð</span></div>'; }
      }, 350); }
      card.querySelector('._rf_head').addEventListener('click',flip);
      var noteInp=card.querySelector('._rf_note');
      noteInp.addEventListener('keydown',function(e){ if(e.key==='Enter'){ e.preventDefault(); noteInp.blur(); } });
      noteInp.addEventListener('blur',async function(){
        var val=noteInp.value.trim();
        var d=getData(); if(!d[name]) d[name]=info;
        if((d[name].notes||'')===val) return;
        d[name].notes=val; info.notes=val;
        // 17.09.2026: „✓ Vistað" birtist líka þegar vistun mistókst — nótan var þá
        // aðeins á þessum skjá og horfin við næstu hleðslu. saveData segir frá.
        var okNote = await saveData(d, name);
        if(okNote && window.Toast&&Toast.show) Toast.show('✓ Vistað');
      });
      // Rotandi akstursleið-chip á félaginu (úthlutar öllum stöðum þess) — situr
      // fremst í pillu-röðinni, vinstra megin við ⌄. Smellur flettur (stopPropagation).
      try{
        var pills=card.querySelector('.rfa__pills');
        if(pills){ var chev=pills.querySelector('.rfa__chev'); var akc=makeRfAksturChip(function(){return coIdsForBlds(blds);});
          if(chev) pills.insertBefore(akc, chev); else pills.appendChild(akc); }
      }catch(e){}
      if(_opin[name]){ card.classList.add('is-open'); if(body && !body.dataset.filled){ body.dataset.filled='1'; try{ fillBody(body,name,info); }catch(e){} } openGattMirror(); }
      box.appendChild(card);
    });
    if(_aftur) _aftur();
    if (vilOpna && data[vilOpna]) {
      window.__rfOpna = null;
      var kortid = Array.prototype.filter.call(box.querySelectorAll('._rf_card'), function(x){ var n = x.querySelector('.rfa__name'); return n && n.textContent === vilOpna; })[0];
      if (kortid) setTimeout(function(){ try { kortid.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch(_) {} }, 60);
    }
    if(!shown) box.innerHTML='<div style="color:#3a4250;background:#fff;border-radius:14px;padding:16px 18px;box-shadow:0 16px 40px -22px rgba(10,20,50,.65)">Ekkert fannst.</div>';
  }

  // 2026-06-12 (Todoist „wont open"): fillBody gat strandað á „Hleð…" að
  // eilífu ef eitthvað í samsetningunni kastaði (equip-index, skjalalisti,
  // gölluð byggingarröð). Nú: try/catch utan um allt + ↺ Reyna aftur.
  async function fillBody(body, name, info){
    body.innerHTML='<div class="rf-build-loading" role="status" aria-live="polite">Hleð byggingum…</div>';
    try {
      // Always re-read live merge so an accordion opened on the seed snapshot
      // (4 Heimaleiga aliases) picks up all 15 sites once ensureLiveRF finishes.
      var fresh = (getData()[name]) || info;
      await _fillBodyInner(body, name, fresh);
    } catch (e) {
      console.warn('[rekstrarfelog] fillBody', e);
      body.innerHTML='<div class="rf-build-error" role="alert"><strong>⚠ Ekki tókst að hlaða byggingunum.</strong> '+esc((e&&e.message)||String(e))+
        ' <button class="_rf_retry" type="button" style="margin-left:8px;padding:4px 10px;border:1px solid var(--brd2);background:var(--surface);border-radius:6px;cursor:pointer;font:inherit;font-size:12px">↺ Reyna aftur</button></div>';
      var rb=body.querySelector('._rf_retry');
      if(rb) rb.onclick=function(){ fillBody(body,name,info); };
    }
  }
  async function _fillBodyInner(body, name, info){
    var blds=info.buildings||[];
    blds.sort(function(a,c){
      var na=parseInt(a.stadur_nr,10), nc=parseInt(c.stadur_nr,10);
      var ha=a.stadur_nr!=null && a.stadur_nr!=='' && Number.isFinite(na);
      var hc=c.stadur_nr!=null && c.stadur_nr!=='' && Number.isFinite(nc);
      if (ha && hc && na!==nc) return na-nc;
      if (ha && !hc) return -1;
      if (!ha && hc) return 1;
      return String(a.nafn||'').localeCompare(String(c.nafn||''),'is');
    });
    // 09.12.2026 (Agnar: „heimaleigu bríetartún saman hitt fyrir neðan hitt … og
    // sama með dalbrekka 4-6 að þau komi niður í röð"): byggingar sem deila sama
    // grunn-heiti (sama heimilisfang, aðgreindar aðeins með sviga — t.d. „(íbúðir)"
    // vs „(húsfélag, sameign)", eða „(bílskúr)") eiga að standa SAMAN í röðinni.
    // Grunn-röðunin að ofan (stadur_nr, svo nafn) heldur sér; hér er aðeins klasað
    // í kringum hana: hver klasi festist við staðsetningu FYRSTA meðlims síns, svo
    // einstök heimilisföng hreyfast ekki og aðeins tvítekna heitið dregst upp að
    // hinu. Snertir ekki önnur rekstrarfélög (þar er grunn-heitið einstakt per
    // byggingu, svo klösun hefur engin áhrif).
    (function klasaTengdarEignir(){
      function grunnHeiti(b){
        return String((b&&b.nafn)||'')
          .replace(/\([^)]*\)/g,'')          // fella sviga-aðgreininn ("(íbúðir)"…)
          .replace(/\s+/g,' ').trim().toLowerCase();
      }
      var grp={}, rod=[];
      blds.forEach(function(b){ var k=grunnHeiti(b); if(!grp[k]){grp[k]=[];rod.push(k);} grp[k].push(b); });
      var flat=[]; rod.forEach(function(k){ flat.push.apply(flat, grp[k]); });
      blds.length=0; blds.push.apply(blds, flat);
    })();
    var equip=await getEquipIndex();
    // 02.12.2026: ef SB var ekki tilbúið fékkst stub án grpOf — bídum stutt og
    // sækjum aftur svo fyrsta opnun Center Hótel fái 🧯 38 í stað „–".
    if(!equip || !equip.grpOf){
      for(var _ei=0; _ei<24 && !(equip && equip.grpOf); _ei++){
        await new Promise(function(r){ setTimeout(r, 250); });
        invalidateEquip();
        equip=await getEquipIndex();
      }
    }
    // 17.09.2026 yfirferð: báðir eru LESTRAR með tómt kort sem gilt varaplan
    // (engin viðhengi / engir hlekkir). Þögnin er rétt — ekkert vistast hér.
    var attMap={}; try{ if(window.AppSettings&&AppSettings.path){ attMap=AppSettings.path('rf_uttekt_att')||{}; } }catch(e){}
    var linkMap={}; try{ if(window.AppSettings&&AppSettings.path){ linkMap=AppSettings.path('rf_uttekt_links')||{}; } }catch(e){}
    var caMap=getCaMap();
    var sharedKt=sharedKtSet();
    var today=_todayStr();
    // per-firm tally
    var nDone=0, nNeed=0, nNone=0, nOverdue=0;
    var bd='1px solid var(--brd)';
    // 2026-07-27: brunakerfið kemur inn við hliðina á slökkvitækjunum.
    var bru = await getBruIndex();
    var AR4 = Ar.kassar().map(String), CURY = String(Ar.nu());   // AR4 = kassarnir, CURY = líðandi ár
    var showSl = _state.svc!=='br', showBr = _state.svc!=='sl';
    var totSl=0, totBr=0, slDoneCur=0, brDoneCur=0, nBruSvc=0;
    // 2026-07-29 (ósk Agnars): raunverulegar heimsóknartölur (Samtals m. vsk úr
    // kostnaðartöflunni, geymdar af 129 í slokk_trip_<coId>.computed) safnast hér
    // og trompa áætlunina í gullkassanum fyrir þær byggingar sem eiga þær.
    var realSum=0, realN=0, realUnits=0;
    // Tekjuforsendur félagsins (hoistað upp fyrir byggingalykkju svo áætlun
    // hverrar byggingar geti notað hennar EIGIN tilboðsverð + fastan afslátt).
    function _noteNum(re){ var m=String(info.notes||'').match(re); return m?+String(m[1]).replace(/\./g,''):0; }
    var revY = (info.rev_yfirferd!=null&&info.rev_yfirferd!=='') ? +info.rev_yfirferd : (_noteNum(/yfirfer[ðd][^0-9]{0,10}(\d[\d.]*)/i)||2700);
    var revH = (info.rev_hledsla!=null&&info.rev_hledsla!=='') ? +info.rev_hledsla : (_noteNum(/hle[ðd]sla[^0-9]{0,10}(\d[\d.]*)/i)||4400);
    var revHpct = (info.rev_hledsla_pct!=null&&info.rev_hledsla_pct!=='') ? +info.rev_hledsla_pct : 20;
    var estMix=0, estOvN=0;
    // 02.12.2026 (Agnar: tekjur 2025/2026 + Slt/Bk á rekstrarfélags-banner):
    // Upphæðir af REIKNINGUM (customer_documents.doc_type='reikningur', amount m. vsk)
    // per stað og ár. Flokkun eftir vidskiptategund: uttekt→Slt, brunakerfi→Bk,
    // bud/vatnsúða→Úði. solur hefur aðeins 2026-gögn (mælt 02.12.2026) svo reikningar
    // eru eina heimildin sem nær báðum árum. Áætlun (estMix) gildir aðeins um staði
    // ÁN reiknings á CURY — engin tvítalning.
    var PREVY = String(+CURY - 1);
    var invByCo = {}; // coId → { '2025': {slt,bk,ud,tot}, '2026': {...} }
    var invY = {};
    invY[PREVY] = { slt:0, bk:0, ud:0, tot:0 };
    invY[CURY] = { slt:0, bk:0, ud:0, tot:0 };
    // Tvær byggingar geta lent á SAMA fyrirtæki (t.d. „Center Hótel - Grandi"
    // og „Center Hótel – Grandi" — bandstrik vs. þankastrik falla saman í
    // companyForBld/equip-nafnaleitinni). Raðirnar standa áfram hvor í sínu
    // lagi, en tölfluspjöldin telja hvern stað BARA EINU SINNI.
    var _counted={};
    function firstTime(co,b){
      var k = co ? ('co:'+co.id) : ('nm:'+_compact(b&&b.nafn));
      if(_counted[k]) return false;
      _counted[k]=1; return true;
    }
    // ── árs-frumur (dark-metal ycell pills) ───────────────────────────────────
    // grænn = skýrsla á skrá (hlekkur/viðhengi), blár = aðeins í búnaðarsögu /
    // í vinnslu, · = ekkert. Í „Bæði"-sýn er EFRI línan slökkvitæki og NEÐRI
    // brunakerfi — sama röð og dálkhausinn segir (🧯 SLÖKKVI / 🚨 BRUNA).
    // Örlítið "🧾" merki í hverri pillu þegar reikningur ÞESSA árs/þjónustu er
    // þegar paraður við skýrsluna (Brunahólf's document_pairs, sjá patch 199)
    // — 2026-08-05, ósk Agnars: "add tiny marking that shows that invoice is
    // in the bundle". Reiknað per rekstrarfélag (batch) rétt fyrir row-lykkjuna.
    function bundleTag(bundled){ return bundled ? '<b class="rf-bundle-tag" title="Reikningur paraður við skýrsluna (bundle)">🧾</b>' : ''; }
    function yPillSl(done, rep, units, url, file, y, bundled){
      if(!done) return '<span class="rf-ycell rf-ycell--none">·</span>';
      var v = units>0 ? String(units) : '✓';
      var greenish = rep || url || file;
      var kind = greenish ? 'done' : 'hist';
      var tip = (greenish?'Úttektarskýrsla á skrá':'Aðeins skráð í búnaðarsögu')+' · slökkvitæki · '+y+(bundled?' · 🧾 reikningur paraður':'');
      var inner = url ? '<a href="'+esc(url)+'" target="_blank" rel="noopener" title="Opna úttektarskýrslu í Google Drive">'+v+' 📄↗</a>'
        : (file ? fileLinkA(file,y,v)
        : (v+(rep?' 📄':'')));
      return '<span class="rf-ycell rf-ycell--'+kind+'" title="'+esc(tip)+'"><i></i>'+inner+bundleTag(bundled)+'</span>';
    }
    function yPillBr(cell, units, y, bundled){
      if(!cell) return '<span class="rf-ycell rf-ycell--none">·</span>';
      var kind = cell.kind==='rep' ? 'done' : 'hist';
      var v = units>0 ? String(units) : '✓';
      var tip = (kind==='done'?'Brunakerfisskýrsla á skrá':'Brunakerfisskýrsla í vinnslu')+' · '+y+(bundled?' · 🧾 reikningur paraður':'');
      var inner = cell.url ? '<a href="'+esc(cell.url)+'" target="_blank" rel="noopener" title="Opna brunakerfisskýrslu">'+v+' 📄↗</a>' : (v+' 📄');
      return '<span class="rf-ycell rf-ycell--'+kind+'" title="'+esc(tip)+'"><i></i>'+inner+bundleTag(bundled)+'</span>';
    }
    // 2026-08-06 (ósk Agnars): fyrir ÞETTA ÁR — í stað tóms „·" þegar skýrslan
    // er ekki komin enn, sýnum lit-kóðaðan status miðað við næstu skoðunar-
    // dagsetningu: gult = á áætlun (skoðun ókomin), rautt = liðið. Sömu tvö
    // stig og efstu samantektarpillurnar (rf-pill--pending/--overdue).
    function yPillDue(hasNext, overdue){
      var kind = overdue ? 'overdue' : 'due';
      var tip = overdue ? 'Skoðun liðin — engin skýrsla enn' : (hasNext ? 'Á áætlun — skoðun ókomin' : 'Skýrsla ekki komin enn');
      return '<span class="rf-ycell rf-ycell--'+kind+'" title="'+esc(tip)+'"><i></i>'+(overdue?'⚠':'…')+'</span>';
    }
    // ── ársreitir fyrir „Skoðanir · Skjöl" (sjá CSS hér ofar): hvert ár er ein lína með merki + tveimur skjalapunktum.
    // Merkið er hlekkur þegar skýrsla er til (Drive-url eða upphlaðið skjal gegnum patch 187's _yr-att-höndlara), annars stakur reitur.
    var YM_GLYPH = { done:'✓', hist:'✓', due:'!', overdue:'!', none:'—' };
    function _ymEl(state, tip, year, url, file, rep, inv){
      var t = esc(tip);
      var inner = '<b>'+YM_GLYPH[state]+'</b><u><i class="'+(rep?'rep':'')+'"></i><i class="'+(inv?'inv':'')+'"></i></u>';
      var at = ' data-year="'+esc(year)+'" data-y2="'+esc(String(year).slice(-2))+'" title="'+t+'"';
      var cls = 'rf-ym rf-ym--'+state;
      if(url) return '<a href="'+esc(url)+'" target="_blank" rel="noopener" onclick="event.stopPropagation()" class="'+cls+'"'+at+'>'+inner+'</a>';
      if(file){
        var fu = file.drive_url||file.url;
        if(fu) return '<a href="'+esc(fu)+'" target="_blank" rel="noopener" onclick="event.stopPropagation()" class="'+cls+'"'+at+'>'+inner+'</a>';
        return '<a href="#" class="'+cls+' _yr-att" data-path="'+esc(file.path||'')+'" onclick="event.stopPropagation()"'+at+'>'+inner+'</a>';
      }
      return '<span class="'+cls+'"'+at+'>'+inner+'</span>';
    }
    // slökkvitæki: merki fyrir eitt ár
    function yrMiniSl(y, done, rep, url, file, units, bundled, isCur, hasData, over, hasNext){
      var state, tip;
      if(isCur && !done && hasData){ state = over?'overdue':'due';
        tip = over?('Skoðun liðin — engin skýrsla enn · '+y):(hasNext?('Á áætlun — skoðun ókomin · '+y):('Skýrsla ekki komin enn · '+y)); }
      else if(!done){ state='none'; tip='Engin skýrsla · slökkvitæki · '+y; }
      else { var greenish=rep||url||file; state=greenish?'done':'hist';
        tip=(greenish?'Úttektarskýrsla á skrá':'Aðeins skráð í búnaðarsögu')+' · slökkvitæki · '+y+(units>0?(' · '+units+' tæki'):'')+(bundled?' · 🧾 reikningur paraður':''); }
      var linked = state==='done'||state==='hist';
      return _ymEl(state, tip, y, linked?url:'', linked?file:null, state==='done', bundled && state==='done');
    }
    // brunakerfi: merki fyrir eitt ár
    function yrMiniBr(y, cell, units, bundled, isCur, hasData, over, hasNext){
      var state, tip, url=cell?cell.url:'';
      if(isCur && !cell && hasData){ state=over?'overdue':'due';
        tip=over?('Brunakerfisskoðun liðin — engin skýrsla enn · '+y):(hasNext?('Á áætlun — brunakerfisskoðun ókomin · '+y):('Brunakerfisskýrsla ekki komin enn · '+y)); }
      else if(!cell){ state='none'; tip='Engin brunakerfisskýrsla · '+y; }
      else { state=cell.kind==='rep'?'done':'hist';
        tip=(state==='done'?'Brunakerfisskýrsla á skrá':'Brunakerfisskýrsla í vinnslu')+' · '+y+(units>0?(' · '+units+' búnaður'):'')+(bundled?' · 🧾 reikningur paraður':''); }
      var linked = state==='done'||state==='hist';
      return _ymEl(state, tip, y, linked?url:'', null, state==='done', bundled && state==='done');
    }
    // 30.11.2026 (Agnar, skjáskot af árskössunum: „vantar 3ja punktinn, Leiðslur … og á Miðgarð 4ja punktinn úðakerfi"):
    // aðrar þjónustur fá sína línu í hverjum árskassa, á eftir Tæki og Kerfi. ✓ grænt = skýrsla á skrá, ✓ blátt = aðeins reikningur,
    // ! = þetta ár og skoðun ókomin (rautt þegar skoðunarmánuðurinn er liðinn), — = ekkert. Sömu merki og litir og hinar línurnar.
    var _THJ_LINA = { stigleidsla: 'Leiðslur', vatnsudakerfi: 'Úðakerfi', slokkvikerfi_eldhus: 'Eldhús', neydarlysing: 'Neyðarlýs.', reyklosun: 'Reyklosun' };
    var _THJ_ROD = ['stigleidsla', 'vatnsudakerfi', 'slokkvikerfi_eldhus', 'neydarlysing', 'reyklosun'];
    function adrarLinur(co){
      var l = (co ? (adrarThj[String(co.id)] || []) : []).slice();
      l.sort(function(a,b){ var x=_THJ_ROD.indexOf(a.kerfi), y=_THJ_ROD.indexOf(b.kerfi); return (x<0?99:x)-(y<0?99:y); });
      return l;
    }
    function yrMiniAnnad(y, r, isCur){
      var a = adrarAr[r.fyrirtaeki_id+'|'+r.kerfi+'|'+y] || null, heiti = r.kerfi_heiti || r.kerfi, state, tip;
      if (a && a.rep) { state='done'; tip='Skýrsla á skrá · '+heiti+' · '+y+(a.inv?' · reikningur á skrá':''); }
      else if (a && a.inv) { state='hist'; tip='Reikningur á skrá, engin skýrsla · '+heiti+' · '+y; }
      // 28.12.2026: fyrsta skoðun á næsta ári (stigleiðslur og úði, jan. 2027) er á áætlun í kassa ÞESS árs, ekki líðandi árs.
      else if (!r.sidasta_skodun && String(r.naesta_skodun||'').slice(0,4) > CURY ? y === String(r.naesta_skodun).slice(0,4) : isCur) {
        var lidin = false;
        if (r.naesta_skodun) { var lok = new Date(String(r.naesta_skodun).slice(0,7)+'-01T00:00:00'); lok.setMonth(lok.getMonth()+1); lidin = lok.getTime() <= Date.now(); }
        state = lidin ? 'overdue' : 'due';
        tip = (lidin ? 'Skoðun liðin — engin skýrsla enn' : (r.naesta_skodun ? 'Á áætlun — skoðun ókomin ('+monthLabel(r.naesta_skodun)+')' : 'Í þjónustu — engin skýrsla enn'))+' · '+heiti+' · '+y;
      }
      else { state='none'; tip='Engin skýrsla · '+heiti+' · '+y; }
      return _ymEl(state, tip, y, '', null, !!(a && a.rep), !!(a && a.inv));
    }
    // Staflar slökkvitækja-/brunakerfis-frumu eftir völdum þjónusturofa.
    // brOn=false → sleppa brunakerfis-línunni fyrir byggingu sem er EKKI í
    // brunakerfisþjónustu (ósk Agnars 2026-07-28: „taka út brunakerfisþjónustu
    // hjá þeim sem eru ekki skráð í þá þjónustu"). Sjálfgefið true.
    function stackTd(slHtml, brHtml, cls, brOn, auka){
      var p=[];
      if(showSl) p.push('<span>'+slHtml+'</span>');
      if(showBr && brOn!==false) p.push('<span>'+brHtml+'</span>');
      // 02.12.2026: ótengt Sl/Br-rofanum — sjá athugasemdina við _adr hér að ofan.
      if(auka) auka.forEach(function(h){ p.push('<span>'+h+'</span>'); });
      return '<td class="c'+(cls?' '+cls:'')+'"><div class="rf-stack">'+p.join('')+'</div></td>';
    }
    // Tvílínu-lykill undir dálkhaus (🧯 SLÖKKVI / 🚨 BRUNA) — fylgir rofanum,
    // svo röðin í hausnum sé alltaf sama röð og frumurnar fyrir neðan.
    function svcKey(){
      if(_state.svc!=='both') return '';
      return '<span class="rf-yh__k"><i class="sl">🧯 SLÖKKVI</i><i class="br">🚨 BRUNA</i></span>';
    }
    // Aðrar þjónustur (stigleiðsla, úði …): stutt heiti + mánuður næstu skoðunar. Rautt aðeins þegar skoðunarmánuðurinn er LIÐINN
    // (skoðun „í desember" er ekki fallin 1. desember).
    var _THJ_STUTT = { stigleidsla: 'Stigl.', vatnsudakerfi: 'Úði', slokkvikerfi_eldhus: 'Eldhús', neydarlysing: 'Neyðarl.', reyklosun: 'Reykl.' };
    function adrarPillur(co){
      var l = co ? (adrarThj[String(co.id)] || []) : [];
      return l.map(function(r){
        var st = _THJ_STUTT[r.kerfi] || String(r.kerfi_heiti||r.kerfi).slice(0,7);
        var tip = esc((r.kerfi_heiti||r.kerfi)+(r.naesta_skodun?' · næsta skoðun '+r.naesta_skodun:' · næsta skoðun óskráð'));
        if(!r.naesta_skodun) return '<span class="rf-next rf-next--none" title="'+tip+'">'+esc(st)+' —</span>';
        var lok = new Date(String(r.naesta_skodun).slice(0,7)+'-01T00:00:00'); lok.setMonth(lok.getMonth()+1);
        var lidin = lok.getTime() <= Date.now();
        return '<span class="rf-next rf-next--'+(lidin?'overdue':'ok')+'" title="'+tip+'">'+esc(st)+' '+esc(monthLabel(r.naesta_skodun))+'</span>';
      });
    }
    function nextPill(date, svc, overdue){
      var icon = svc==='sl' ? '🧯' : '🚨';
      if(!date) return '<span class="rf-next rf-next--none">'+icon+' —</span>';
      var lab = monthLabel(date);
      var tip = esc(String(date));
      return overdue
        ? '<span class="rf-next rf-next--overdue" title="'+tip+'">'+icon+' '+esc(lab)+'</span>'
        : '<span class="rf-next rf-next--ok" title="'+tip+'">'+icon+' '+esc(lab)+'</span>';
    }
    // 2026-07-15 (Agnar: „skjölin uppfærast aldrei … eldgömul nöfn og tengingar"):
    // lesum úttektarskýrslur LIFANDI úr customer_documents (sama uppspretta og
    // Kerfis-kort + öll tengitól dagsins skrifa í) — per staðar-id (fyrirtaeki_id).
    // Gömlu handfærslurnar (linkMap/viðhengi) halda sér sem fallback.
    var liveDocs = {};   // co.id → { '2026': driveUrl, … }
    var coIds = blds.map(function(b){ var c=companyForBld(b); return c?c.id:null; }).filter(function(x){return x!=null;});
    try {
      if (coIds.length && window.DB && DB.sb) {
        // Skýrslur sem appið/Cowork býr til liggja í Supabase Storage og bera AÐEINS
        // `storage_path` (ekkert drive_file_id) — þær duttu því út úr árs-dálkunum
        // og litu út fyrir að vanta. Taka báðar gerðir með (sbr. patch 187/199).
        var ld = await DB.sb.from('customer_documents')
          .select('fyrirtaeki_id,year,drive_file_id,storage_path,doc_type,is_duplicate')
          .in('fyrirtaeki_id', coIds).eq('doc_type','uttektarskyrsla');
        (ld.data||[]).forEach(function(d){
          if (d.is_duplicate || !d.year) return;
          var u = docUrl(d);
          if (!u) return;
          var k = String(d.fyrirtaeki_id);
          (liveDocs[k] = liveDocs[k] || {})[String(d.year)] = u;
        });
      }
    } catch(e) { console.warn('[rekstrarfelog] liveDocs', e); }
    // ── document_pairs — sama regla og 187/199: pör MEÐ fyrirtaeki_id tilheyra
    // AÐEINS þeim stað. Áður var lyklað á customer_base_id → eitt 2026-par á
    // Heimaleigu (base 293) kveikti 🧾 á ÖLLUM 10 húsunum. Pör ÁN staðar
    // (eldri raðir) eru aðeins notuð þegar sú kt á nákvæmlega EINN stað hér.
    var baseByKt={}, pairByCo={}, pairByBaseLoose={}, sitesPerBase={};
    try {
      var ktDigits = blds.reduce(function(acc,b){ var d=digits(b.kt); if(d&&d.length>=10&&d!=='9999999999'&&acc.indexOf(d)<0) acc.push(d); return acc; }, []);
      if (ktDigits.length && window.DB && DB.sb) {
        var dashKts = ktDigits.map(function(d){ return d.slice(0,6)+'-'+d.slice(6); });
        var br = await DB.sb.from('customers_base').select('id,kennitala').in('kennitala', dashKts);
        (br.data||[]).forEach(function(x){ baseByKt[digits(x.kennitala)] = x.id; });
        blds.forEach(function(b){
          var bid = (b.customer_base_id!=null ? b.customer_base_id : baseByKt[digits(b.kt)]);
          if (bid!=null) sitesPerBase[bid] = (sitesPerBase[bid]||0)+1;
        });
        var baseIds = Object.keys(baseByKt).map(function(k){ return baseByKt[k]; }).filter(function(v,i,a){ return a.indexOf(v)===i; });
        if (baseIds.length) {
          var pr = await DB.sb.from('document_pairs').select('customer_base_id,fyrirtaeki_id,year,service_type,invoice_doc_id,solur_id').in('customer_base_id', baseIds);
          var tegByInv = {};
          var invIds = [];
          (pr.data||[]).forEach(function(x){ if (x && x.invoice_doc_id) invIds.push(x.invoice_doc_id); });
          try {
            for (var ii = 0; ii < invIds.length; ii += 100) {
              var chunk = invIds.slice(ii, ii + 100);
              var tr = await DB.sb.from('customer_documents').select('id,vidskiptategund').in('id', chunk).limit(chunk.length);
              (tr.data||[]).forEach(function(d){ tegByInv[d.id] = String(d.vidskiptategund||'').toLowerCase(); });
            }
          } catch (e) {
            if (typeof window.logProblem === 'function') {
              window.logProblem('rekstrarfelog', 'pair_invoice_tegund_failed', { detail: String((e && e.message) || e).slice(0, 200) });
            }
          }
          (pr.data||[]).forEach(function(x){
            if (!(x.invoice_doc_id || x.solur_id)) return;
            // Cross-typed pair (úttekt-par á brunakerfis-reikningi) kveikir EKKI
            // 🧾 á rangri strimlu. Óþekkt tegund = fail-open.
            if (x.invoice_doc_id && tegByInv[x.invoice_doc_id]) {
              var t = tegByInv[x.invoice_doc_id];
              if (t === 'bud' || t === 'vatnsudakerfi' || t === 'stigleidsla' || t === 'neydarlysing') return;   // 28.11.2026: úðaslökkvikerfisreikningur kveikir hvoruga strimluna
              if (t === 'brunakerfi' && x.service_type !== 'brunakerfi') return;
              if (t === 'uttekt' && x.service_type !== 'uttekt') return;
            }
            var key = x.year+'|'+x.service_type;
            if (x.fyrirtaeki_id != null) {
              (pairByCo[String(x.fyrirtaeki_id)] = pairByCo[String(x.fyrirtaeki_id)] || {})[key] = true;
            } else if (x.customer_base_id != null) {
              (pairByBaseLoose[x.customer_base_id] = pairByBaseLoose[x.customer_base_id] || {})[key] = true;
            }
          });
        }
      }
    } catch(e) { console.warn('[rekstrarfelog] bundlePairs', e); }
    // Payday per STAÐ: R-númer úr solur.customer_id (= fyrirtaeki.id), svo PD-númer
    // úr speglinum á reference. Aldrei „allar kröfur kennitölunnar" á hverja línu
    // (Urðarhvarf 2 = R-000719/PD 208; Máni á ekkert af Heimaleigu-kröfunum).
    // 30.11.2026 (Agnar um stigleiðslu: „já á að sjást"): AÐRAR þjónustur en slökkvitæki og brunaviðvörunarkerfi lesnar úr
    // v_thjonusta_stada (R6 í docs/GAGNALIKAN.md) — stigleiðsla, vatnsúðakerfi og hver sú tegund sem bætist við í `kerfi`
    // birtist í „Næsta skoðun" án frekari kóða. Bregðist sóknin standa línurnar tvær óbreyttar.
    var adrarThj = {}, adrarAr = {};
    // 02.12.2026: brunaviðvörunarkerfi úr v_thjonusta_stada (R6) — AppSettings-kortið
    // (brunakerfi_customers) er eftir á hjá Center Hótel (Þingholt Apt. o.fl. höfðu
    // Kerfi í viewinu en ekki Kerfi-línu á borðinu).
    var bruThj = {};
    try {
      if (coIds.length && window.DB && DB.sb) {
        var thq = await DB.sb.from('v_thjonusta_stada').select('fyrirtaeki_id,kerfi,kerfi_heiti,naesta_skodun,sidasta_skodun,manudur').in('fyrirtaeki_id', coIds).eq('i_thjonustu', true).neq('kerfi', 'slokkvitaeki');
        if (thq.error) throw thq.error;
        (thq.data||[]).forEach(function(r){
          var kid = String(r.fyrirtaeki_id);
          if (r.kerfi === 'brunavidvorunarkerfi') { bruThj[kid] = r; return; }
          (adrarThj[kid] = adrarThj[kid] || []).push(r);
        });
        // Ársreitirnir (Leiðslur / Úðakerfi …): skýrsla og reikningur per ár úr atburðabókinni (R4). Aðeins sótt ef einhver staður er í slíkri þjónustu.
        if (Object.keys(adrarThj).length) {
          var atq = { data: await DB.fetchAll(function(from, to){ return DB.sb.from('stadur_atburdir').select('fyrirtaeki_id,kerfi,ar,tegund').in('fyrirtaeki_id', Object.keys(adrarThj)).not('kerfi', 'in', '(slokkvitaeki,brunavidvorunarkerfi)').not('kerfi', 'is', null).order('id').range(from, to); }) };  // blaðsíðuflett í stað .limit(3000) (04.12.2026)
          (atq.data||[]).forEach(function(a){
            var rep = /^(skyrsla|skodun)/.test(String(a.tegund||'')), inv = a.tegund==='reikningur' || a.tegund==='sala';
            if (!rep && !inv) return;
            var k = a.fyrirtaeki_id+'|'+a.kerfi+'|'+a.ar, o = adrarAr[k] || (adrarAr[k] = { rep:false, inv:false });
            if (rep) o.rep = true; if (inv) o.inv = true;
          });
        }
      }
    } catch(e) { console.warn('[rekstrarfelog] aðrar þjónustur', e); try { if (window.logProblem) window.logProblem('rf_adrar_thjonustur_failed', String((e&&e.message)||e).slice(0,120), { severity: 'warn' }); } catch(_) {} }
    // Reikningsupphæðir 2025+2026 (m. vsk) úr customer_documents — tómt ár er eðlilegt
    // hjá stöðum/félögum sem byrjuðu fyrst 2026.
    try {
      if (coIds.length && window.DB && DB.sb) {
        var ir = { data: await DB.fetchAll(function (from, to) { return DB.sb.from('customer_documents')
          .select('fyrirtaeki_id,year,amount,vidskiptategund,is_duplicate')
          .in('fyrirtaeki_id', coIds)
          .eq('doc_type', 'reikningur')
          .in('year', [+PREVY, +CURY])
          .order('id').range(from, to); }) };  // blaðsíðuflett í stað .limit(3000) (04.12.2026)
        (ir.data || []).forEach(function (d) {
          if (!d || d.is_duplicate || d.fyrirtaeki_id == null || !d.year) return;
          var yy = String(d.year);
          if (yy !== PREVY && yy !== CURY) return;
          var amt = +d.amount || 0;
          if (!amt) return; // kredit (neikvætt) dregur frá; 0 sleppt
          // 02.12.2026 (Agnar: „þeir eru ekki með úðakerfi … enginn rekstrarfélaga er búið að skrá í úðakerfi
          // nema Miðgarður"): 'bud' = búðarsala (búðarkaup yfir borðið), ÓSKYLT vatnsúðakerfi — nafnalíkindin
          // plataði þessa línu til að telja búðarsölu sem úðakerfistekjur. Mælt: 14 reikningar hjá þremur
          // Colas-byggingum, allir 'bud', 210.129+8.670+2.161 kr samtals ranglega merkt 💧. Fjarlægt af 'ud'.
          var teg = String(d.vidskiptategund || '').toLowerCase();
          if (teg === 'stigleidsla' || teg === 'neydarlysing') return;   // 02.12.2026: stigleiðslureikningur (546) er hvorki slökkvitæki, brunakerfi né úðakerfi — telst ekki í þessa þrjá dálka
          var cat = teg === 'brunakerfi' ? 'bk' : (teg === 'vatnsudakerfi' ? 'ud' : 'slt');
          var ck = String(d.fyrirtaeki_id);
          var by = invByCo[ck] || (invByCo[ck] = {});
          var o = by[yy] || (by[yy] = { slt:0, bk:0, ud:0, tot:0 });
          o[cat] += amt; o.tot += amt;
          if (invY[yy]) { invY[yy][cat] += amt; invY[yy].tot += amt; }
        });
      }
    } catch (e) { console.warn('[rekstrarfelog] reikningarBySite', e); }
    // 02.12.2026 (Agnar): 2026-áætlun = komnir reikningar + 2025-upphæð á þjónustum
    // sem eru enn ókomnar. Per flokk (Slt/Bk/Úði): ef 2026 er til → nota það;
    // annars ef 2025 er til → bera það yfir sem áætlun. Tómt 2025 = byrjaði 2026.
    function planBag(coId){
      var cur = (invByCo[coId] && invByCo[coId][CURY]) || null;
      var prev = (invByCo[coId] && invByCo[coId][PREVY]) || null;
      var out = { slt:0, bk:0, ud:0, tot:0, komid:0, aaetlun:0 };
      ['slt','bk','ud'].forEach(function(cat){
        var c = cur ? (+cur[cat] || 0) : 0;
        var p = prev ? (+prev[cat] || 0) : 0;
        if (c) { out[cat] = c; out.komid += c; }
        else if (p) { out[cat] = p; out.aaetlun += p; }
      });
      out.tot = out.komid + out.aaetlun;
      return out;
    }
    var pdByCo = {};
    try {
      if (coIds.length && window.DB && DB.sb) {
        var sr = await DB.sb.from('solur').select('num,customer_id,created_at,source,krafa_note')
          .in('customer_id', coIds)
          .order('created_at', { ascending: false }).limit(800);
        var latest = {};
        (sr.data||[]).forEach(function(s){
          if (s.customer_id==null || !s.num) return;
          if (s.source==='uttekt' && window.VidbotUttekt && VidbotUttekt.erVidbot(s.num, s.krafa_note)) return;   // viðbótarreikningur (488)
          var k = String(s.customer_id);
          if (!latest[k]) latest[k] = s.num;
        });
        var refs = Object.keys(latest).map(function(k){ return latest[k]; });
        var pdMap = {};
        if (refs.length) {
          var pdr = await DB.sb.from('payday_invoices_slokk').select('number,reference,paid_date').in('reference', refs);
          (pdr.data||[]).forEach(function(p){ if (p.reference) pdMap[String(p.reference)] = p; });
        }
        Object.keys(latest).forEach(function(k){
          var rnum = latest[k];
          var p = pdMap[rnum];
          pdByCo[k] = { r: rnum, pd: p ? String(p.number||'') : '', paid: !!(p && p.paid_date) };
        });
      }
    } catch(e) { console.warn('[rekstrarfelog] paydayBySite', e); }
    // building table
    var rows=blds.map(function(b,_bi){
      var co=companyForBld(b);
      var slInSvc = b.er_i_thjonustu !== false;
      var link= co ? '<a href="#" data-coid="'+co.id+'" class="_rf_open" title="'+esc(b.nafn)+'">'+esc(b.nafn)+'</a>'
                   : '<span title="'+esc(b.nafn)+'">'+esc(b.nafn)+'</span> <span style="color:#9098a6;font-size:11px;font-weight:400">(ekki í skrá)</span>';
      if (!slInSvc) {
        link += ' <span style="color:#9098a6;font-size:11px;font-weight:400" title="Ekki í slökkvitækjaþjónustu — lögheimili/samningur, ekki hótel á slökk-borði">(ekki í slökkþjónustu)</span>';
      }
      var doc = co
        ? '<a href="#" data-coid="'+co.id+'" class="_rf_docs" style="font-size:12px;color:#1d4ed8;text-decoration:underline">skjöl</a>'
        : '<span class="rf-nodoc" title="Bygging ekki tengd fyrirtæki í skrá — engin skjalamappa">—</span>';
      // Per-byggingar talning (facts → worksite → nafn) — sjá bldEquipSt að ofan.
      // Áður equip.match(b.nafn) eitt og sér: sam-nefndar byggingar sömu kt
      // sýndu þá báðar kt-summuna í Tæki-dálknum.
      var st = bldEquipSt(equip, b, co);
      var ktShared = !!(sharedKt && sharedKt[digits(b.kt)]);
      var att = ((!ktShared) && co && (attMap[co.id]||attMap[String(co.id)])) || [0,0,0];
      var lks = linkMap[bldLinkKey(b)] || (ktShared?null:linkMap[digits(b.kt)]) || {};
      // Lifandi skjöl úr customer_documents trompa gamlar handfærslur.
      if (co && liveDocs[String(co.id)]) { lks = Object.assign({}, lks, liveDocs[String(co.id)]); }
      var akey = bldAttachKey(b, co);
      var units = st ? st.units : 0;
      var A = arsStada(st, att, lks, function(y){ return fileForYearBld(caMap,akey,y,b,ktShared); });
      var hasRep = A.hasRep;
      var lkYears = Object.keys(lks);
      var slHasData = units>0 || hasRep || A.einhver || lkYears.length>0;
      // ── brunakerfis-hlið sömu byggingar (sami staður = sama fyrirtaeki-röð) ──
      var bx = co ? bru.get(co.id) : null;
      // Ef viewið segir í þjónustu en AppSettings-kortið vantar: búa til létt bx
      // svo Kerfi-lína + næsta skoðun hafi heimild (R6 / v_thjonusta_stada).
      if (!bx && co && bruThj[String(co.id)]) {
        var _bt = bruThj[String(co.id)];
        bx = { inService:true, units:0, years:{}, next:_bt.naesta_skodun || null, month:+_bt.manudur||0 };
      } else if (bx && co && bruThj[String(co.id)] && !bx.next && bruThj[String(co.id)].naesta_skodun) {
        bx.next = bruThj[String(co.id)].naesta_skodun;
      }
      var bUnits = bx ? (bx.units||0) : 0;
      var bY = bx ? (bx.years||{}) : {};
      var bHasData = !!(bx && (bx.inService || Object.keys(bY).length));
      // „Í brunakerfisþjónustu": v_thjonusta_stada (R6) fyrst, svo AppSettings-kort /
      // brunaskjöl (eldri leið). Reikningur með vidskiptategund=brunakerfi er líka merki.
      var _bkInv = !!(co && invByCo[String(co.id)] && (
        (invByCo[String(co.id)][PREVY] && invByCo[String(co.id)][PREVY].bk) ||
        (invByCo[String(co.id)][CURY] && invByCo[String(co.id)][CURY].bk)
      ));
      var bruInSvc = !!(co && bruThj[String(co.id)]) ||
        !!(bx && (bx.inService || Object.keys(bx.years||{}).length>0)) ||
        _bkInv;
      var bOver = !!(bx && bx.next && bx.next < today);
      if (firstTime(co,b)) {
        if (bruInSvc) nBruSvc++;
        totSl += units; totBr += bUnits;
        if (A.nu) slDoneCur++;
        if (bY[CURY] && bY[CURY].kind==='rep') brDoneCur++;
        // raunveruleg heimsóknartala þessa árs (frá 129), ef til
        // Raunveruleg heimsóknartala þessa árs (frá 129) dekkar tækin sem hún
        // náði yfir; tæki umfram það (líka í sömu byggingu — fuzzy-talning
        // getur eignað einni byggingu tæki alls félagsins) fara í áætlun.
        // Tækja-áætlun aðeins ef hvorki 2026-reikningur né 2025-yfirfærsla nær yfir staðinn.
        var _plan = co ? planBag(String(co.id)) : null;
        var _hasPlan = !!( _plan && _plan.tot > 0 );
        var _estUnits = _hasPlan ? 0 : units;
        if (co && !_hasPlan) { try {
          var _tc = JSON.parse(localStorage.getItem('slokk_trip_'+co.id)||'{}');
          if (_tc.computed && +_tc.computed.total > 0 && String(_tc.computed.at||'').slice(0,4) === CURY) {
            var _cov = Math.min(units, Math.max(1, +_tc.computed.units || 0));
            realSum += +_tc.computed.total; realN++;
            realUnits += _cov;
            _estUnits = units - _cov;
          }
        } catch(_) {} }
        // áætlun (óraunreiknuðu tækin) — með tilboðsverðum byggingarinnar
        // (Yfirferð/Hleðsla úr company_pricing, kt-samnýtt í Sölu/129) og
        // föstum afslætti þar sem ekkert sérverð er. Aðeins fallback án 2025/2026.
        if (_estUnits > 0) {
          // Regla Agnars 29.07: sérverð er ENDANLEGT — fasti afslátturinn (_d)
          // leggst aðeins á liði sem hafa EKKI tilboðsverð.
          var _y=revY, _h=revH, _d=0, _ovY=false, _ovH=false;
          if (co) {
            _d = Math.max(0, Math.min(100, +co.afslattur_pct || 0));
            try {
              var _cp = (window.AppSettings && AppSettings.path && AppSettings.path('company_pricing')) || {};
              (_cp[co.id] || _cp[String(co.id)] || []).forEach(function(o){
                var n = String(o.name||'').toLowerCase();
                if (n.indexOf('yfirfer') >= 0) { _y = +o.price_ex_vat || _y; _ovY = true; }
                if (n.indexOf('hleðsl') >= 0 || n.indexOf('hledsl') >= 0) { _h = +o.price_ex_vat || _h; _ovH = true; }
              });
            } catch(e) {
              // 17.09.2026: lestur — reikningurinn heldur áfram á listaverði, sem er
              // rétt varaplan. EN þá er tekjuspáin of há fyrir þá sem eiga sérverð,
              // og það sást hvergi. Ekki stöðvað, en skráð.
              try { if (window.logProblem) window.logProblem('rf_pricing_read_failed', 'company_pricing co ' + (co && co.id) + ': ' + String((e&&e.message)||e), { severity: 'warn' }); } catch(_) {}
            }
          }
          if (_ovY || _ovH || _d > 0) estOvN++;
          estMix += _estUnits*_y*(_ovY?1:(1-_d/100)) + Math.round(_estUnits*(revHpct/100))*_h*(_ovH?1:(1-_d/100));
        }
      }
      // Samtölur borðans fylgja völdum þjónusturofa.
      var hasData = (showSl&&slHasData) || (showBr&&bHasData);
      var curDone = (showSl&&A.nu) || (showBr&&!!bY[CURY]);
      var anyOlder = (showSl&&A.fyrri) || (showBr&&(!!bY[String(+CURY-1)]||!!bY[String(+CURY-2)]));
      if(!hasData) nNone++; else if(curDone) nDone++; else if(anyOlder) nNeed++;
      // links for years outside the four year columns (e.g. older skýrslur) shown after the name
      var oldLinks = lkYears.filter(function(y){return y<AR4[0];}).sort().map(function(y){
        return ' <a href="'+esc(lks[y])+'" target="_blank" rel="noopener" title="Úttektarskýrsla '+y+' í Drive" style="font-size:11px;color:#15803d;text-decoration:none;white-space:nowrap">📄'+y+'↗</a>'; }).join('');
      // TÆKI: 🧯 slökkvitæki + 🚨 brunakerfis-búnaður, hvor á sinni línu
      var slCntTxt = units>0 ? String(units) : (hasRep||lkYears.length?'–':'0');
      var brCntTxt = bUnits>0 ? String(bUnits) : (bHasData?'–':'0');
      // 2026-08-29 (Agnar): SLT/BSL/RS-skiptingin úr Ársskoðun bætist við á eftir
      // heildartölunni — SÖMU tölur, því hún kemur úr v_uttaeki_fid_rollup (sami
      // lykill fyrirtaeki_id + status='active') og er teiknuð með eqTrioHtml úr
      // 153, ekki afriti af honum.
      //
      // Heildartalan (🧯) stendur ÁFRAM efst og kemur áfram úr canonical brunninum
      // (skýrsla > reikningur). Hún og skiptingin eru sitt hvor staðreyndin:
      // skýrslutalan vs. tækjaskráin. Þær stemma á 504 af 569 stöðum. Skeiki þeim
      // er það SÝNT með ⚠ í stað þess að fela það — 51 staður á skýrslu án nokkurs
      // skráðs tækis og 14 hafa raunverulegt misræmi. Það eru gagnavillur sem eiga
      // að sjást, ekki hverfa.
      var grp = (co && equip && equip.grpOf) ? equip.grpOf(co.id) : null;
      var trio = '';
      if (grp && grp.units > 0) {
        // 2026-08-29 SÍÐAR SAMA DAG: ⚠-merkið sem hér stóð er FARIÐ. Hugmyndin
        // var að sýna þegar tækjaskráin og skýrslutalan stangast á — en í raun
        // stangast þær á í meirihluta raða, svo merkið sat á nánast hverri línu
        // og varð hávaði í stað upplýsinga (Agnar: „and what the hell").
        // Misræmið er raunverulegt og mælt (504 af 569 stöðum stemma, 65 ekki),
        // en það á heima í yfirferð — ekki sem varúðarþríhyrningur á borði sem
        // er notað daglega. Talan sjálf er áfram sýnileg: 🧯 er skýrslutalan og
        // SLT/BSL/RS er tækjaskráin, svo munurinn sést hvort eð er.
        // 02.12.2026: ef Arsskodun er ekki tilbúin við teikningu (hlaðin seint)
        // teiknum við samt SLT/BSL/RS úr fid-rollup — annars hurfu einingartölurnar.
        var trioInner = (window.Arsskodun && Arsskodun.eqTrioHtml)
          ? Arsskodun.eqTrioHtml(grp, 'screen')
          : (function(){
              var bits=[];
              if(grp.slt) bits.push('<span title="Slökkvitæki (SLT)" style="display:inline-flex;flex-direction:column;align-items:center;line-height:1.04"><span style="font-weight:800;font-size:12px">'+grp.slt+'</span><span style="font-size:8px;font-weight:700;opacity:.7">SLT</span></span>');
              if(grp.bsl) bits.push('<span title="Brunaslöngur (BSL)" style="display:inline-flex;flex-direction:column;align-items:center;line-height:1.04"><span style="font-weight:800;font-size:12px">'+grp.bsl+'</span><span style="font-size:8px;font-weight:700;opacity:.7">BSL</span></span>');
              if(grp.rs)  bits.push('<span title="Reykskynjarar (RS)" style="display:inline-flex;flex-direction:column;align-items:center;line-height:1.04"><span style="font-weight:800;font-size:12px">'+grp.rs+'</span><span style="font-size:8px;font-weight:700;opacity:.7">RS</span></span>');
              return bits.length ? ('<span style="display:inline-flex;gap:8px;align-items:center">'+bits.join('')+'</span>') : '';
            })();
        if (trioInner) {
          trio = '<span class="rf-eqtrio" style="display:inline-flex;align-items:center;justify-content:center;vertical-align:middle"' +
                 ' title="Úr tækjaskránni — sama talning og Ársskoðun">' +
                   trioInner +
                 '</span>';
        }
      }
      // BÚNAÐARGREINING (23.10.2026, Agnar: „merkið lýsist aðeins upp … smá glow"): daufur gulllitaður ljómi á 🧯 þegar greiningin hefur slökkvitæki
      // (teiknuð, tillaga eða raunstaðir) og á 🚨 þegar hún hefur brunakerfi (reyk-/hitaskynjara, handboða). Aðeins fyrir mig að sjá hvað er komið.
      var bgrI = (co && equip && equip.bgrOf) ? equip.bgrOf(co.id) : null;
      var bgrSl = !!(bgrI && (+bgrI.slokkvibunadur>0 || +bgrI.tillogur>0 || +bgrI.raunstadir>0)), bgrBr = !!(bgrI && +bgrI.brunakerfi>0);
      var bgrTxt = bgrI ? ' · Búnaðargreining til: '+bgrI.blod+(+bgrI.blod===1?' blað':' blöð')+', '+bgrI.slokkvibunadur+' slökkvitæki/slöngur teiknuð, '+bgrI.tillogur+' tillögur, '+bgrI.raunstadir+' raunstaðir, '+bgrI.brunakerfi+' brunakerfi, '+bgrI.ut+' ÚT' : '';
      // 02.12.2026: sýna 🚨-einingar þegar Kerfi-lína er sýnd (bruInSvc), ekki aðeins
      // þegar kortið bar inService — annars hverfa einingartölurnar með Kerfi-línunni.
      var unitCell = stackTd(
        '<span class="rf-cnt rf-cnt--sl'+(units>0?'':' is-zero')+(bgrSl?' rf-bgr':'')+'" title="Slökkvitæki á staðnum'+(bgrSl?esc(bgrTxt):'')+'"><em>🧯</em>'+slCntTxt+'</span>'+trio,
        '<span class="rf-cnt rf-cnt--br'+(bUnits>0?'':' is-zero')+(bgrBr?' rf-bgr':'')+'" title="'+(bHasData||bruInSvc?'Brunakerfisbúnaður á staðnum':'Ekki í brunakerfisþjónustu')+(bgrBr?esc(bgrTxt):'')+'"><em>🚨</em>'+brCntTxt+'</span>', 'rf-cnt-cell', bruInSvc);
      var bldBaseId = (co && co.customer_base_id != null) ? co.customer_base_id
                    : (b.customer_base_id != null ? b.customer_base_id : baseByKt[digits(b.kt)]);
      var bldPairs = {};
      if (co && pairByCo[String(co.id)]) Object.assign(bldPairs, pairByCo[String(co.id)]);
      if (bldBaseId != null && sitesPerBase[bldBaseId] === 1 && pairByBaseLoose[bldBaseId]) {
        Object.assign(bldPairs, pairByBaseLoose[bldBaseId]);
      }
      // Sett upp HÉR (ekki eftir lykkjuna) svo þetta-árs dálkurinn geti notað
      // sömu liðin-reikninginn og "næsta skoðun"-fruman fyrir neðan.
      var isOver=false;
      if(st && st.next){ isOver = st.next < today; }
      var slMarks=[], brMarks=[];
      AR4.forEach(function(y){
        var done=A.ar[y].done, rep=A.ar[y].rep, file=A.ar[y].file;
        var slBundled = !!(bldPairs && bldPairs[y+'|uttekt']);
        var brBundled = !!(bldPairs && bldPairs[y+'|brunakerfi']);
        slMarks.push(yrMiniSl(y, done, rep, lks[y], file, units, slBundled, y===CURY, slInSvc && slHasData, isOver, !!(st&&st.next)));
        brMarks.push(yrMiniBr(y, bY[y], bUnits, brBundled, y===CURY, bHasData, bOver, !!(bx&&bx.next)));
      });
      // EINN „Skoðanir · Skjöl" dálkur með ársreitum eins og í Þjónustugáttinni: einn kassi á ár, lína 1 = Tæki (slökkvitæki),
      // lína 2 = Kerfi (brunakerfi, aðeins fyrir byggingar í brunakerfisþjónustu). Skýringin „Tæki/Kerfi" stendur vinstra megin.
      var _showBrRow = showBr && bruInSvc;
      // 02.12.2026 (Agnar, skjáskot: „vantar margþrepa þjónustuskiptinguna, fleiri punktar niðurá við, sem var
      // bara í morgun"): „aðrar þjónustur" (Úðakerfi, Leiðslur …) voru gerðar ÓSÝNILEGAR nema Sl/Br-rofinn stæði
      // á „Bæði" — en sá rofi stýrir aðeins Slökkvitæki/Brunakerfi, ekki þessum. Afleiðingin: tekjudálkurinn
      // taldi 💧-upphæðina alltaf með (óháð rofanum), en punkturinn sem henni fylgir hvarf um leið og rofinn
      // var ekki á „Bæði" — nákvæmlega misræmið sem Agnar benti á. Þjónusturnar sem hér birtast eru ótengdar
      // þeim rofa, svo þær sýna sig alltaf þegar byggingin ber þær.
      var _adr = adrarLinur(co);
      var _KERFI_LIT = { vatnsudakerfi: '#7c3aed', stigleidsla: '#0f766e', slokkvikerfi_eldhus: '#b45309', neydarlysing: '#475569', reyklosun: '#475569' };
      var _yStrips='';
      if(showSl || _showBrRow || _adr.length){
        // 02.12.2026: tækja-/einingatala við merkið svo þær sjáist við hliðina á árskössunum
        // (ekki aðeins í Tæki-dálknum sem getur skrunað út úr sýn).
        // Litir fylgja tekjudálkinum (.rf-tek__b .sl/.br/.ud) svo punktur og upphæð tali saman sjónrænt.
        var _lab = (showSl ? '<span style="color:#1d4ed8" title="🧯 Slökkvitæki'+(bgrSl?esc(bgrTxt):'')+'">Tæki'+(units>0?' <b>'+units+'</b>':'')+'</span>' : '') +
                   (_showBrRow ? '<span style="color:#b91c1c" title="🚨 Brunakerfi'+(bgrBr?esc(bgrTxt):'')+'">Kerfi'+(bUnits>0?' <b>'+bUnits+'</b>':'')+'</span>' : '') +
                   _adr.map(function(r){ return '<span style="color:'+(_KERFI_LIT[r.kerfi]||'#64748b')+'" title="'+esc(r.kerfi_heiti||r.kerfi)+'">'+esc(_THJ_LINA[r.kerfi] || String(r.kerfi_heiti||r.kerfi).slice(0,9))+'</span>'; }).join('');
        var _boxes = AR4.map(function(y,i){
          return '<div class="rf-yb"><div class="rf-yb__y">’'+y.slice(-2)+'</div><div class="rf-yb__mk">'+
            (showSl ? slMarks[i] : '')+(_showBrRow ? brMarks[i] : '')+
            _adr.map(function(r){ return yrMiniAnnad(y, r, y===CURY); }).join('')+'</div></div>';
        }).join('');
        _yStrips = '<div class="rf-ybs"><div class="rf-ybs__lab" aria-hidden="true">'+_lab+'</div>'+_boxes+'</div>';
      }
      var yTds = '<td class="c rf-yh-cell rf-yrs-cell">'+_yStrips+'</td>';
      if((showSl&&isOver&&slHasData)||(showBr&&bOver)) nOverdue++;
      var nextCell = stackTd(
        nextPill(st&&st.next?st.next:null,'sl',isOver&&slHasData),
        nextPill(bx?bx.next:null,'br',bOver), 'rf-nextcell', bruInSvc, adrarPillur(co));
      // 4px litarönd vinstra megin: rauð = skoðun liðin, græn = eitthvert ár
      // með úttekt/skýrslu, annars grá (blánar á hover gegnum CSS).
      var anyDone = (showSl&&AR4.some(function(y){ return A.ar[y].done; })) || (showBr&&Object.keys(bY).length>0);
      var anyOver = (showSl&&isOver&&slHasData) || (showBr&&bOver);
      var railCls = anyOver ? 'rf-rail--overdue' : (anyDone ? 'rf-rail--done' : 'rf-rail--none');
      // ── collapsed-row summary (2026-08-05, ósk Agnars: "meshy collection mesh"
      // — mörg byggingar-röð með fullt af litlum reitum í einu er þreytandi að
      // lesa). Sjálfgefið er hver röð samanþjöppuð í EINA línu (tæki + núverandi
      // ár + næsta skoðun); ▸-takki opnar sömu frumur og áður (tæki/ár-dálkar/
      // akstur/næst/aðgerðir) — engu var eytt, bara falið þar til smellt er.
      var sumParts=[];
      if(showSl) sumParts.push('<span class="rf-sum-chip'+(units<=0?' is-zero':'')+'">🧯'+(units>0?units:'–')+(A.nu?' ✓'+CURY:(slHasData?' …':''))+'</span>');
      if(showBr && bruInSvc) sumParts.push('<span class="rf-sum-chip">🚨'+(bUnits>0?bUnits:'–')+(bY[CURY]?' ✓'+CURY:' …')+'</span>');
      var sumNextDate = (st&&st.next) || (bx&&bx.next) || null;
      var sumOver = (showSl&&isOver&&slHasData)||(showBr&&bOver);
      if(sumNextDate) sumParts.push('<span class="rf-sum-next'+(sumOver?' is-over':'')+'" title="'+esc(sumNextDate)+'">'+(sumOver?'⚠ ':'')+esc(monthLabel(sumNextDate))+'</span>');
      // 02.12.2026: heimilisfang undir heiti → dálkar = bygging, nóta, tæki, skoðanir,
      // 2025 tekjur, 2026 tekjur, næsta skoðun, aðgerðir (8). summaryCell eftir
      // bygging+nóta (2) spannar þá sex sem eftir eru.
      var summaryCell='<td class="rf-bldsum-cell" colspan="6">'+(sumParts.join(' ')||'<span class="rf-sum-none">engin gögn</span>')+'</td>';
      function tekjurTd(y){
        var isCur = y === CURY;
        var bag = isCur
          ? (co ? planBag(String(co.id)) : null)
          : ((co && invByCo[String(co.id)] && invByCo[String(co.id)][y]) || null);
        var tot = bag ? Math.round(bag.tot) : 0;
        var aaetlun = isCur && bag ? Math.round(bag.aaetlun || 0) : 0;
        var komid = isCur && bag ? Math.round(bag.komid || 0) : tot;
        function fmtAmt(n){ return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g,'.'); }
        function lineAmt(cat, icon, cls, titleBase){
          var n = bag ? (+bag[cat] || 0) : 0;
          var fromPrev = isCur && n && !(invByCo[String(co&&co.id)] && invByCo[String(co.id)][CURY] && invByCo[String(co.id)][CURY][cat]);
          if (!n) return '<span class="mut" title="'+esc(titleBase)+'">—</span>';
          return '<span class="'+cls+'" title="'+esc(titleBase+(fromPrev?' · áætlun úr '+PREVY:''))+'">'+icon+' '+fmtAmt(n)+'</span>';
        }
        // Sömu raðir og í árskössunum: Tæki → Kerfi → Leiðslur/Úði…
        var lines = [];
        if (showSl) lines.push(lineAmt('slt', '🧯', 'sl', 'Slökkvitækjaþjónusta '+y));
        if (_showBrRow) lines.push(lineAmt('bk', '🚨', 'br', 'Brunakerfisþjónusta '+y));
        _adr.forEach(function(r){
          if (r.kerfi === 'vatnsudakerfi') lines.push(lineAmt('ud', '💧', 'ud', 'Úðakerfi '+y));
          else lines.push('<span class="mut" title="'+esc(r.kerfi_heiti||r.kerfi)+'">—</span>');
        });
        var tip = isCur
          ? (CURY+' = komnir reikningar'+ (komid?(' '+fmtAmt(komid)+' kr'):'') + (aaetlun?(' + áætlun úr '+PREVY+' '+fmtAmt(aaetlun)+' kr'):'') + (tot?'':'. Tómt ef hvorki reikningur né '+PREVY+'.'))
          : ('Reikningar '+y+' m. vsk. Tómt ef enginn reikningur / byrjaði '+CURY+'.');
        return '<td class="rf-tekjur-cell" data-y="'+esc(y)+'" title="'+esc(tip)+'">'+
          '<div class="rf-tek">'+
            '<span class="rf-tek__v'+(tot?'':' is-zero')+(aaetlun?' is-mix':'')+'">'+(tot?fmtAmt(tot)+' kr':'—')+'</span>'+
            '<div class="rf-tek__lines">'+lines.join('')+'</div>'+
            '<span class="rf-tek__a"'+(aaetlun?' title="Óklárað '+CURY+' — borið yfir frá '+PREVY+'"':'')+'>'+(aaetlun?('áætlun '+fmtAmt(aaetlun)+' úr '+PREVY):'')+'</span>'+
          '</div></td>';
      }
      var detailCells=unitCell+yTds+
             tekjurTd(PREVY)+tekjurTd(CURY)+
             nextCell+
             '<td class="rf-actionscell" style="text-align:right;white-space:nowrap">'+doc+
             ' <a href="#" class="_rf_editb" data-bi="'+_bi+'" title="Breyta byggingu / tengja rétt fyrirtæki" style="text-decoration:none;font-size:12px;margin-left:6px">✏️</a>'+
             ' <a href="#" class="_rf_delb" data-bi="'+_bi+'" title="Fjarlægja byggingu" style="color:#dc2626;text-decoration:none;font-size:12px;margin-left:6px">✕</a></td>';
      return '<tr class="rf-bldrow'+(_state.spjold?' is-collapsed':'')+'" data-rfq="'+esc(((b.nafn||'')+' '+(b.heimilisfang||'')+' '+digits(b.kt)).toLowerCase())+'">'+
             '<td class="rf-cellname"><span class="rf-rail '+railCls+'"></span>'+
               '<div class="rf-cellinner">'+
               (medMynd() ? husmyndHtml(co, b.nafn) : '')+
               '<button type="button" class="rf-bldtoggle" data-bi="'+_bi+'" title="Sýna/fela smáatriði">▸</button>'+
               '<span class="rf-nameid">'+
               '<span class="rf-bname" title="'+esc(b.nafn||'')+'">'+link+'</span>'+
               (b.heimilisfang?'<span class="rf-baddr" title="'+esc(b.heimilisfang)+'">'+esc(b.heimilisfang)+'</span>':'')+
               '<span class="rf-bmeta">'+
               (b.kt?'<span class="rf-bkt">'+esc(fmtKt(b.kt))+(function(){
                 var nr = (b.stadur_nr!=null && b.stadur_nr!=='') ? b.stadur_nr
                        : (co && co.stadur_nr!=null && co.stadur_nr!=='' ? co.stadur_nr : null);
                 return nr!=null ? ' · nr. '+esc(String(nr)) : '';
               })()+'</span>':'')+
               (function(){
                 var nr = (b.stadur_nr!=null && b.stadur_nr!=='') ? b.stadur_nr
                        : (co && co.stadur_nr!=null && co.stadur_nr!=='' ? co.stadur_nr : null);
                 var bok = (b.bokunarnumer||(co&&co.bokunarnumer)||'').toString().trim();
                 var pd = co ? pdByCo[String(co.id)] : null;
                 var bits=[];
                 if (!b.kt && nr!=null) bits.push('<span class="rf-bnr" title="Staðarnúmer innan kennitölunnar — sama kt á fleiri stöðum fær nr. 1, 2, 3 …; hver kennitala byrjar á 1">nr. '+esc(String(nr))+'</span>');
                 if (bok) bits.push('<span class="rf-bnr" title="Bókunarnúmer / kostnaðarstöð í Payday">'+esc(bok)+'</span>');
                 // Með myndum: reikningsnúmerið víkur fyrir myndinni (Agnar 21.10: „remove the invoice number if you have to")
                 if (pd && !medMynd()) bits.push('<span class="rf-bpd'+(pd.paid?' is-paid':'')+'" title="Nýjasta krafa ÞESSARAR byggingar (solur.customer_id='+esc(String(co.id))+') — ekki allar kröfur kennitölunnar">'+esc(pd.r)+(pd.pd?' · PD '+esc(pd.pd):'')+(pd.paid?' ✓':'')+'</span>');
                 return bits.join('');
               })()+
               '</span>'+
               (oldLinks?'<span class="rf-boldlinks">'+oldLinks+'</span>':'')+
               '</span>'+
               '</div>'+
             '</td>'+
             // ✈ nóta — eiginn dálkur (2026-08-20). SAMI reitur og ferðanótan á
             // Fyrirtæki í Þjónustu (fyrirtaeki.plan_note; class _rf-plannote svo
             // vökvunar-/vistunar-lykkjan neðar nái í hann). Aðeins tengdar byggingar.
             '<td class="rf-notacell">'+(co
               ? '<input class="_rf-plannote rf-plannote" data-co-id="'+co.id+'" value="'+esc(co.plan_note||'')+'" placeholder="···" maxlength="400" title="Sameiginlegur minnispunktur — sami texti og ✍ Athugasemd á fyrirtækjasíðunni og Minnispunktur á Verkstæði. Vistast á fyrirtækinu og fylgir öllum vélum.">'
               : '<input class="rf-plannote" placeholder="···" disabled title="Nóta krefst tengingar við fyrirtæki í þjónustu — tengdu bygginguna með ✏️ fyrst">')+'</td>'+
             summaryCell+
             detailCells+
             '</tr>';
    }).join('');
    // ── Áætlaðar árs-tekjur (gullkassi) — totSl tæki × yfirferð + hlutfall × hleðsla.
    // Verð koma úr vistuðum forsendum félagsins, annars úr athugasemdinni
    // („yfirferð 2.700 · Hleðsla 4.400"), annars sjálfgefið. Allt stillanlegt.
    function _rfKr(n){ return String(Math.round(+n||0)).replace(/\B(?=(\d{3})+(?!\d))/g,'.')+' kr'; }
    function _rfBits(bag){
      var b=[]; if(bag.slt) b.push('Slt '+_rfKr(bag.slt).replace(' kr','')); if(bag.bk) b.push('Bk '+_rfKr(bag.bk).replace(' kr','')); if(bag.ud) b.push('Úði '+_rfKr(bag.ud).replace(' kr','')); return b.join(' · ');
    }
    function _rfCoN(y){
      var n=0; Object.keys(invByCo).forEach(function(k){ if(invByCo[k]&&invByCo[k][y]&&invByCo[k][y].tot>0) n++; }); return n;
    }
    // 02.12.2026: banner — PREVY = reikningar; CURY = komið + áætlun úr PREVY
    // (per Slt/Bk/Úði). Tækja-áætlun (estMix) aðeins þar sem hvorki ár nær.
    var remSl = Math.max(0, totSl - realUnits);
    var invPrev = Math.round((invY[PREVY] && invY[PREVY].tot) || 0);
    var invTot = Math.round((invY[CURY] && invY[CURY].tot) || 0);
    var invCoN = _rfCoN(CURY);
    var invCoNPrev = _rfCoN(PREVY);
    var planFirm = { slt:0, bk:0, ud:0, tot:0, komid:0, aaetlun:0, nAaetlun:0 };
    var _planSeen = {};
    blds.forEach(function(b){
      var c = companyForBld(b); if (!c) return;
      var k = String(c.id); if (_planSeen[k]) return; _planSeen[k] = 1;
      var p = planBag(k);
      planFirm.slt += p.slt; planFirm.bk += p.bk; planFirm.ud += p.ud;
      planFirm.komid += p.komid; planFirm.aaetlun += p.aaetlun; planFirm.tot += p.tot;
      if (p.aaetlun) planFirm.nAaetlun++;
    });
    var unitEst = Math.round(estMix * 1.24);
    var estRev = Math.round(planFirm.tot) + realSum + unitEst;
    var _invBits = _rfBits({ slt: planFirm.slt, bk: planFirm.bk, ud: planFirm.ud });
    var _prevBits = _rfBits(invY[PREVY] || {});
    var _goldParts = [];
    if (planFirm.komid) _goldParts.push('komið '+_rfKr(planFirm.komid).replace(' kr',''));
    if (planFirm.aaetlun) _goldParts.push('áætlun úr '+PREVY+' '+_rfKr(planFirm.aaetlun).replace(' kr','')+(planFirm.nAaetlun?' ('+planFirm.nAaetlun+' bygging'+(planFirm.nAaetlun===1?'':'ar')+')':''));
    if (unitEst || realN) _goldParts.push((realN+remSl)+' tæki án '+PREVY+'/'+CURY+' áætluð');
    var goldSub = (planFirm.tot || unitEst || realN)
      ? (_invBits ? (_invBits + ' — ') : '') + (_goldParts.join(' · ') || (invCoN+' byggingar reikningsfærðar'))
      : totSl+' tæki · yfirferð '+_rfKr(revY)+' + hleðsla '+revHpct+'%'+(estOvN?' · '+estOvN+' byggingar m. sérverði/afslætti':'');
    var goldPrevSub = invPrev
      ? invCoNPrev+' bygging'+(invCoNPrev===1?'':'ar')+' — '+_prevBits
      : 'enginn reikningur · sumt byrjaði '+CURY;
    var goldHasAaetlun = !!(planFirm.aaetlun || unitEst || realN);
    var goldBox =
      '<div class="rf-goldrow" role="group" aria-label="Tekjur og áætlaðar árstekjur">'+
        '<div class="rf-gold" title="Reikningar '+PREVY+' m. vsk — tómt ef félagið/staðir byrjuðu fyrst '+CURY+'.">'+
          '<div class="rf-gold__l">'+PREVY+' TEKJUR M. VSK</div>'+
          '<div class="rf-gold__v">'+_rfKr(invPrev)+'</div>'+
          '<div class="rf-gold__s">'+goldPrevSub+'</div>'+
        '</div>'+
        '<div class="rf-gold" id="_rf_gold" title="'+CURY+': komnir reikningar + áætlun úr '+PREVY+' á ókláruðum þjónustum (Slt/Bk/Úði). Smelltu til að stilla tækja-forsendur þar sem hvorki ár er til.">'+
          '<div class="rf-gold__l">'+CURY+' TEKJUR M. VSK'+(goldHasAaetlun?' (ÁÆTLUN)':'')+'</div>'+
          '<div class="rf-gold__v">'+_rfKr(estRev)+'</div>'+
          '<div class="rf-gold__s">'+goldSub+'</div>'+
          '<div class="rf-gold__ed" style="display:none">'+
            '<label>Yfirferð á tæki<input class="_rf_rev_y" type="number" min="0" value="'+revY+'"></label>'+
            '<label>Hleðsla á tæki<input class="_rf_rev_h" type="number" min="0" value="'+revH+'"></label>'+
            '<label>Hleðsla — hlutfall tækja (%)<input class="_rf_rev_p" type="number" min="0" max="100" value="'+revHpct+'"></label>'+
            '<button type="button" class="_rf_rev_save">💾 Vista forsendur</button>'+
          '</div>'+
        '</div>'+
      '</div>';
    // "_ovr-totals" til viðbótar við "rf-chiprow" — sama flokks-nafn og
    // renderOverview notar fyrir samantektarkassann sinn, svo SlokkPrint
    // (186-print-overview.js) tíni þennan kassa með sjálfkrafa án breytinga
    // þar (það leitar að fyrsta ._ovr-totals + fyrsta <table> í boxinu).
    var summary='<div class="rf-chiprow _ovr-totals">'+
      '<span class="rf-pill rf-pill--done">✓ '+nDone+' með úttekt</span>'+
      '<span class="rf-pill rf-pill--pending">⚠ '+nNeed+' vantar</span>'+
      '<span class="rf-pill rf-pill--overdue" title="Byggingar með liðna skoðun">🔴 '+nOverdue+' liðin</span>'+
      goldBox+
      '</div>';
    // ── þjónusturofi + skýring + leit innan félagsins ─────────────────────────
    function svcBtn(k,label){ return '<button type="button" class="rf-svcbtn _rf_svc'+(_state.svc===k?' is-on':'')+'" data-svc="'+k+'">'+label+'</button>'; }
    var svcBar='<div class="rf-svcbar"><div class="rf-svcrow">'+
      '<span class="rf-svclab">SÝNA</span>'+
      svcBtn('both','Bæði')+svcBtn('sl','🧯 Slökkvitæki')+svcBtn('br','🚨 Brunakerfi')+
      // 17.12.2026 (verk 3fdb49ab): leitin strax á eftir þjónustusíunum svo hún sjáist fyrst; aukastýringarnar
      // (útvíkkun, prentun, spjöld, myndir) í eigin hópi til hægri sem vefst undir í þröngu.
      '<span class="rf-bsearch">'+
        '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#9aa3b5" stroke-width="2"><circle cx="11" cy="11" r="7"></circle><path d="m21 21-4.3-4.3"></path></svg>'+
        '<input class="_rf_bq" aria-label="Leita að byggingu" placeholder="Leita að byggingu…">'+
      '</span>'+
      '<span class="rf-svctools">'+
      '<button type="button" class="rf-svcbtn _rf_expandall" title="Sýna/fela smáatriði allra bygginga í einu">'+(_state.spjold?'▾ Opna allar':'▸ Fela allar')+'</button>'+
      '<button type="button" class="rf-svcbtn _rf_printco" title="Prenta skýrslu fyrir þetta rekstrarfélag">🖨 Prenta</button>'+
      '<button type="button" class="rf-svcbtn _rf_spjold'+(_state.spjold?' is-on':'')+'" aria-pressed="'+(_state.spjold?'true':'false')+'" title="Ein bygging á hverju spjaldi — mynd, nafn, heimilisfang og staða. ▸ opnar smáatriðin.">Spjöld</button>'+
      '<button type="button" class="rf-svcbtn _rf_myndir'+(_state.myndir?' is-on':'')+'" aria-pressed="'+(_state.myndir?'true':'false')+'" title="Sýna húsmynd hverrar byggingar lengst til vinstri (eins og í Þjónustugátt)">Með myndum</button>'+
      '</span>'+
      '</div></div>';
    function statCard(cls,label,val,sub){
      return '<div class="rf-stat rf-stat--'+cls+'"><div class="rf-stat__l">'+label+'</div>'+
        '<div class="rf-stat__v">'+val+'<span class="rf-stat__s">'+esc(sub)+'</span></div></div>';
    }
    // 17.12.2026 (verk 3fdb49ab): „SKOÐUN LIÐIN"-spjaldið endurtók 🔴-pilluna (sama nOverdue) og línan undir töflunni
    // endurtók byggingafjöldann og skýrslutölurnar. Hver tala stendur nú á EINUM stað.
    var statsHtml='<div class="rf-stats">'+
      statCard('byg','BYGGINGAR',blds.length,'í yfirliti')+
      statCard('sl','🧯 TÆKI OG SLÖNGUR',totSl,slDoneCur+' skýrslur '+CURY)+
      statCard('br','🚨 BRUNAKERFI',totBr,brDoneCur+' skýrslur '+CURY)+
      '</div>';
    var docs=[];
    try{ docs=(await listFirmDocs(name))||[]; }catch(e){ console.warn('[rekstrarfelog] docs',e); }
    // 09.10.2026 (Agnar hlóð samantekt upp á Center Hótel og gat ekki opnað hana): skjal sem „+ Hlaða upp" setur hingað
    // (CompanyAttachments.upload) ber AÐEINS `path` í samningar-fötunni — enga drive_url/url. „opna" birtist bara fyrir
    // drive_url/url, svo upphlaðið skjal stóð sem dautt nafn. Nú opnast það í sömu forskoðun og á fyrirtækjasíðunni (111).
    var docHtml=docs.length? docs.map(function(d){
      var nm=d.name||d.file||'skjal'; var url=d.drive_url||d.url||'#';
      var opna=(url&&url!=='#') ? '<a href="'+esc(url)+'" target="_blank" style="color:var(--brand)">opna</a>'
              : (d.path ? '<a href="#" class="_rf_docopen" data-doc-id="'+esc(d.id||d.path)+'" style="color:var(--brand)">opna</a>' : '');
      return '<div style="display:flex;justify-content:space-between;gap:8px;padding:4px 0;border-bottom:1px solid var(--brd);font-size:13px">'+
             '<span>📄 '+esc(nm)+'</span>'+opna+'</div>';
    }).join('') : '<div style="color:var(--ink4);font-size:13px;padding:4px 0">Engin skjöl skráð á félagið ennþá.</div>';

    // Editable rekstrarfélag info card (kennitala / netföng / lén / nótur).
    // Handskráð gildi ganga alltaf fyrir; annars leiðum við út úr byggingunum.
    var der=derivedInfo(info);
    var effKt=info.kt||der.kt;
    // Keldan-takki (2026-08-26, ósk Agnars): beint á fyrirtækjasíðuna —
    // /Fyrirtaeki/Yfirlit/<kt 10 stafir án bandstriks> (staðfest mynstur,
    // sjá Charlize #233). Walk-in kt 9999999999 fær engan takka.
    var ktDigits=String(effKt||'').replace(/[^0-9]/g,'');
    var keldanBtn=(ktDigits.length===10&&ktDigits!=='9999999999')
      ? '<a class="ssp-btn" href="https://keldan.is/Fyrirtaeki/Yfirlit/'+ktDigits+'" target="_blank" rel="noopener" title="Opna fyrirtækið á Keldunni — skráning og ársreikningar">Keldan</a>'
      : '';
    var effEmails=(info.emails&&info.emails.length)?info.emails:der.emails;
    var effSimi=info.simi||der.simi;
    var derTag=' <span class="ssp-daufur" style="font-family:inherit;font-size:11px">· úr byggingum</span>';
    var ktDer=!info.kt&&!!der.kt, emDer=!(info.emails&&info.emails.length)&&der.emails.length>0, siDer=!info.simi&&!!der.simi;
    var fEmails=effEmails.join(', ');
    var emails=effEmails.map(function(e){return '<a class="ssp-plata" href="mailto:'+esc(e)+'" title="Senda póst á '+esc(e)+'">'+esc(e)+'</a>';}).join('');
    // 04.10.2026 (Agnar: „more stylish í samræmi við Fyrirtæki í þjónustu"): Stálspjald úr hönnunarkerfinu (442) —
    // málmhaus með hnoðum, reitir á stálplötu, netföng sem silfurplötur, engin emoji. Athugasemdin stendur EINU sinni,
    // í reitnum ofan við spjaldið (._rf_note) — áður birtist sami texti þar og aftur hér undir „Athugasemdir".
    var lbl=function(t){ return '<label style="display:flex;flex-direction:column;gap:4px;min-width:0"><span class="ssp-merki">'+t+'</span>'; };
    var infoPanel=
      '<div class="_rf_info ssp">'+
        '<div class="ssp-haus"><span class="ssp-titill">Rekstrarfélag</span>'+
          (info.domain?'<span class="ssp-undir">'+esc(info.domain)+'</span>':'')+
          '<span class="ssp-hlid">'+keldanBtn+'<button class="_rf_info_edit ssp-btn" type="button">Breyta</button></span>'+
        '</div>'+
        '<div class="ssp-buk">'+
          '<div class="_rf_info_view _rf_samband">'+
            // ÞÉTTLEIKI (26.11.2026, Agnar „hræðileg nýting á plássinu, 80% sóun"): hætt
            // við boxuð .ssp-lina tiles í FULLRI breidd (hvert með örlítið innihald → mest
            // autt). Samband er nú ÞÉTT inline-lína: label+gildi hlið við hlið sem FLÆÐIR
            // yfir alla breiddina og wrappar bara þegar þarf. Aðeins reitir með gildi; það
            // sem vantar fer í eina dofna vantar-línu í sömu röð. Aðeins útlit.
            (function(){
              var R=[],V=[];
              var fld=function(l,v,mono){ return '<span class="_rf_fld"><i class="_rf_fl">'+l+'</i><span class="_rf_fv'+(mono?' mono':'')+'">'+v+'</span></span>'; };
              if(effKt) R.push(fld('Kennitala', esc(fmtKt(effKt))+(ktDer?derTag:''), 1));
              else V.push('kennitölu');
              if(effSimi) R.push(fld('Sími', esc(effSimi)+(siDer?derTag:''), 1));
              else V.push('síma');
              if(info.tengilidur) R.push(fld('Tengiliður', esc(info.tengilidur), 0));
              else V.push('tengilið');
              if(emails) R.push('<span class="_rf_fld _rf_fld--net"><i class="_rf_fl">Netföng'+(emDer?' <em>úr byggingum</em>':'')+'</i><span class="ssp-plotur">'+emails+'</span></span>');
              else V.push('netföng');
              var vl='';
              if(V.length){
                var t=(V.length===1?V[0]:V.slice(0,-1).join(', ')+' og '+V[V.length-1]);
                t=t.charAt(0).toUpperCase()+t.slice(1)+' vantar';
                vl='<span class="_rf_fld _rf_vantarlina"><span class="ssp-daufur _rf_vantar">'+esc(t)+' — <button type="button" class="_rf_vantar_add">+ bæta við</button></span></span>';
              }
              return R.join('')+vl;
            })()+
          '</div>'+
          '<div class="_rf_info_form" style="display:none">'+
            '<div class="ssp-reitir" style="gap:10px">'+
              lbl('Kennitala')+'<input class="_rf_f_kt ssp-reitur" value="'+esc(effKt||'')+'" placeholder="000000-0000"></label>'+
              lbl('Lén')+'<input class="_rf_f_domain ssp-reitur" value="'+esc(info.domain||'')+'" placeholder="domain.is"></label>'+
              lbl('Sími')+'<input class="_rf_f_simi ssp-reitur" value="'+esc(effSimi||'')+'" placeholder="555-0000"></label>'+
              lbl('Tengiliður')+'<input class="_rf_f_tengil ssp-reitur" value="'+esc(info.tengilidur||'')+'" placeholder="Nafn tengiliðar"></label>'+
              '<div style="grid-column:1 / -1">'+lbl('Netföng · aðgreind með kommu')+'<input class="_rf_f_emails ssp-reitur" value="'+esc(fEmails)+'" placeholder="reikningar@… , umsjon@…"></label></div>'+
              '<div style="grid-column:1 / -1">'+lbl('Athugasemdir / viðbótargögn')+'<textarea class="_rf_f_notes ssp-reitur" rows="4">'+esc(info.notes||'')+'</textarea></label></div>'+
            '</div>'+
            '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px">'+
              '<button class="_rf_info_cancel ssp-btn" type="button">Hætta við</button>'+
              '<button class="_rf_info_save ssp-btn malm" type="button">Vista</button>'+
            '</div>'+
          '</div>'+
        '</div>'+
      '</div>';
    body.innerHTML=
      infoPanel+
      '<div class="_rf_samskipti_slot"></div>'+
      '<div class="_rf_colwrap" style="display:flex;gap:18px;flex-wrap:wrap">'+
        '<div class="_rf_tab_bygg rf-buildings" style="flex:1 1 100%;min-width:0">'+
          '<div class="rf-build-head"><h2 class="rf-build-title">Byggingar og úttektir</h2>'+
          '<button type="button" class="_rf_addb rf-build-add">+ Bæta við byggingu</button></div>'+
          rfByggingFormHtml(_nyByggDrog[name], info.kt) +
          summary + statsHtml + svcBar +
          '<div class="rf-tblwrap'+(blds.length?'':' rf-tblwrap--empty')+(_state.spjold?' rf-spjold':'')+'">'+
          (blds.length?'':'<div class="rf-build-empty" role="status"><span aria-hidden="true">'+SVG.building+'</span><strong>Engar byggingar á skrá</strong><p>Bættu við byggingu til að halda utan um tæki og skoðanir.</p>'+
            '<button type="button" class="rf-build-add rf-build-empty-add">+ Bæta við byggingu</button></div>')+
          '<div class="rf-tblscroll"><table class="rf-tbl">'+
          // fastar súlubreiddir (table-layout:fixed) — 02.12.2026: heimilisfang undir heiti,
          // stærri árskassar + 2025/2026 tekjudálkar. Summa ≈ 1280+ (sbr. min-width).
          '<colgroup>'+
            '<col style="width:'+(_state.myndir?472:250)+'px">'+   // Bygging (nafn + heimilisfang + kt)
            '<col style="width:110px">'+   // Nóta
            '<col style="width:130px">'+   // Tæki (48px pilla + 8 + 66px yfirlit + 8 fylling)
            '<col style="width:260px">'+  // Skoðanir · Skjöl (stærri árskassar, fjögur ár)
            '<col style="width:118px">'+   // 2025 tekjur
            '<col style="width:118px">'+   // 2026 tekjur
            '<col style="width:140px">'+   // Næsta skoðun
            '<col style="width:90px">'+    // aðgerðir
          '</colgroup>'+
          '<thead><tr>'+
          '<th>Bygging</th>'+
          '<th>Nóta</th>'+
          '<th class="c">Tæki'+svcKey()+'</th>'+
          '<th class="c rf-yh rf-yrs-th" title="Skoðunarár '+AR4[0]+'–'+AR4[3]+' · smelltu á merkið til að opna skýrsluna · grænn punktur = skýrsla á skrá, blár = reikningur paraður">Skoðanir · Skjöl</th>'+
          '<th class="c" title="Reikningar '+PREVY+' m. vsk — slökkvitæki og brunakerfi. Tómt ef byrjaði '+CURY+'.">'+PREVY+' tekjur</th>'+
          '<th class="c" title="'+CURY+': komnir reikningar + áætlun úr '+PREVY+' á ókláruðum þjónustum">'+CURY+' tekjur</th>'+
          '<th>Næsta skoðun'+svcKey()+'</th>'+
          '<th></th></tr></thead><tbody>'+rows+
          '<tr class="_rf_norow" style="display:none"><td colspan="8" class="rf-nores" role="status">Engin bygging passar við „<span class="_rf_noq"></span>“. '+
            '<button type="button" class="_rf_bqclear rf-nores-clear">Hreinsa leit</button></td></tr>'+
          '</tbody></table></div>'+
          // Línan undir töflunni ber aðeins það sem stendur hvergi annars staðar (fjöldi í brunakerfisþjónustu).
          (showBr?'<div class="rf-tblfoot"><span><b>'+nBruSvc+'</b> byggingar í brunakerfisþjónustu</span></div>':'')+
          '</div>'+
          (blds.length?'<details class="rf-build-key"><summary>Skýringar á skoðunartáknum</summary><ul>'+
            '<li>Tæki efst, brunakerfi neðst. Smelltu á virkt merki til að opna skýrslu.</li>'+
            '<li>Grænn punktur merkir skýrslu á skrá. Blár punktur merkir paraðan reikning.</li>'+
            '<li>Blátt hak merkir búnaðarsögu eða vinnslu. Appelsínugult upphrópunarmerki merkir skoðun á áætlun og rautt merkir liðna skoðun.</li>'+
          '</ul></details>':'')+
        '</div>'+
        '<div class="_rf_tab_skjol" style="flex:1;min-width:260px">'+
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">'+
            '<div><div style="font-weight:600;font-size:13px;color:var(--ink2)">Skjöl félagsins</div>'+
            '<div style="font-size:11px;color:var(--ink4);margin-top:2px">Drive-dump félagsins — ekki per-bygging. Stolpi/reikningar hér kveikja ekki úttektar-perur.</div></div>'+
            '<button class="_rf_upload btn btn-ghost btn-sm" style="font-size:12px;padding:4px 10px">+ Hlaða upp</button></div>'+
          (info.drive? '<a href="'+esc(info.drive)+'" target="_blank" style="display:inline-block;margin-bottom:8px;font-size:13px;color:var(--brand);font-weight:600;text-decoration:none">📁 Opna skjalamöppu í Drive →</a>':'')+
          '<div class="_rf_doclist">'+docHtml+'</div>'+
          '<input type="file" class="_rf_file" style="display:none">'+
        '</div>'+
        // 16.12.2026 (578): Sérverð — tafla með hverri línu: listaverð → afsláttur hópsins → verð félagsins
        '<div class="_rf_tab_serverd" style="flex:1 1 100%;min-width:0"><div class="_rf_serverd_slot"></div></div>'+
        '<div class="_rf_tab_hreyfingar" style="flex:1 1 100%;min-width:0"><div class="_rf_hreyfingar_slot"></div></div>'+
      '</div>';

    // wire the editable rekstrarfélag info card
    var infoEditBtn=body.querySelector('._rf_info_edit');
    var infoViewEl=body.querySelector('._rf_info_view');
    var infoFormEl=body.querySelector('._rf_info_form');
    function showInfoForm(on){ if(!infoFormEl||!infoViewEl||!infoEditBtn) return;
      infoFormEl.style.display=on?'':'none'; infoViewEl.style.display=on?'none':'';
      infoEditBtn.textContent=on?'Loka':'Breyta'; }
    if(infoEditBtn) infoEditBtn.addEventListener('click', function(){ showInfoForm(infoFormEl.style.display==='none'); });
    // Fix #1: „+ bæta við" í vantar-línunni opnar sama Breyta-form.
    var vantarAdd=body.querySelector('._rf_vantar_add');
    if(vantarAdd) vantarAdd.addEventListener('click', function(){ showInfoForm(true); });
    var infoCancel=body.querySelector('._rf_info_cancel');
    if(infoCancel) infoCancel.addEventListener('click', function(){ showInfoForm(false); });
    var infoSave=body.querySelector('._rf_info_save');
    if(infoSave) infoSave.addEventListener('click', async function(){
      var kt=(body.querySelector('._rf_f_kt').value||'').trim();
      var domain=(body.querySelector('._rf_f_domain').value||'').trim();
      var simi=(body.querySelector('._rf_f_simi').value||'').trim();
      var tengil=(body.querySelector('._rf_f_tengil').value||'').trim();
      var emailsRaw=(body.querySelector('._rf_f_emails').value||'').trim();
      var notes=(body.querySelector('._rf_f_notes').value||'');
      var emailsArr=emailsRaw?emailsRaw.split(/[,;\n]+/).map(function(s){return s.trim();}).filter(Boolean):[];
      infoSave.disabled=true; infoSave.textContent='Vista…';
      var d=getData(); if(!d[name]) d[name]=info;
      d[name].kt=kt; d[name].domain=domain; d[name].emails=emailsArr; d[name].notes=notes;
      d[name].simi=simi; d[name].tengilidur=tengil;
      // 17.09.2026: kt, netföng og tengiliður voru sögð vistuð þótt AppSettings.save
      // hefði skilað false — reikninga-netfangið var þá aðeins til á þessum skjá.
      var okInfo=false; try{ okInfo = await saveData(d, name); }catch(e){ okInfo=false; }
      info.kt=kt; info.domain=domain; info.emails=emailsArr; info.notes=notes;
      info.simi=simi; info.tengilidur=tengil;
      if(okInfo && window.Toast&&Toast.show) Toast.show('✓ Upplýsingar vistaðar');
      try{ var nInp=body.parentElement&&body.parentElement.querySelector('._rf_note'); if(nInp&&document.activeElement!==nInp) nInp.value=notes; }catch(_){}
      fillBody(body,name,info); // re-render with the new values
    });

    // Gullkassi — smella opnar/lokar forsendu-ritli; Vista skrifar í félagsgögnin
    // (saveData → AppSettings, samstillist milli tækja) og endurteiknar.
    var goldEl=body.querySelector('#_rf_gold');
    if(goldEl){
      var edEl=goldEl.querySelector('.rf-gold__ed');
      goldEl.addEventListener('click', function(e){
        if(e.target.closest('.rf-gold__ed')) return;   // smellur inni í ritli lokar ekki
        if(edEl) edEl.style.display = (edEl.style.display==='none') ? '' : 'none';
      });
      var revSave=goldEl.querySelector('._rf_rev_save');
      if(revSave) revSave.addEventListener('click', async function(ev){
        ev.stopPropagation();
        var y=+((goldEl.querySelector('._rf_rev_y')||{}).value)||0;
        var h=+((goldEl.querySelector('._rf_rev_h')||{}).value)||0;
        var p=+((goldEl.querySelector('._rf_rev_p')||{}).value)||0;
        revSave.disabled=true; revSave.textContent='Vista…';
        var d=getData(); if(!d[name]) d[name]=info;
        d[name].rev_yfirferd=y; d[name].rev_hledsla=h; d[name].rev_hledsla_pct=p;
        // 17.09.2026: tekjuforsendur (verð + hleðsluhlutfall) voru sagðar vistaðar
        // án þess að niðurstaðan væri lesin — tekjuspáin var þá röng í hinum vélunum.
        var okRev=false; try{ okRev = await saveData(d, name); }catch(e){ okRev=false; }
        info.rev_yfirferd=y; info.rev_hledsla=h; info.rev_hledsla_pct=p;
        if(okRev && window.Toast&&Toast.show) Toast.show('✓ Tekjuforsendur vistaðar');
        fillBody(body,name,info);   // endurteikna með nýju tölunum
      });
    }

    // þjónusturofi: Bæði / 🧯 Slökkvitæki / 🚨 Brunakerfi — valið er vistað og
    // gildir fyrir ÖLL félög (sama og notandinn býst við þegar hann flettir).
    body.querySelectorAll('._rf_svc').forEach(function(btn){
      btn.addEventListener('click', function(e){
        e.preventDefault(); e.stopPropagation();
        var k=btn.getAttribute('data-svc');
        if(!k || k===_state.svc) return;
        setSvc(k);
        fillBody(body, name, info);
      });
    });
    // „Með myndum" — húsmynd lengst til vinstri í hverri röð; valið fer á þjóninn (rf.myndir) og gildir á öllum vélum
    var spjBtn=body.querySelector('._rf_spjold');
    if(spjBtn) spjBtn.addEventListener('click', function(e){
      e.preventDefault(); e.stopPropagation();
      setSpjold(!_state.spjold);
      fillBody(body, name, info);
    });
    var myndBtn=body.querySelector('._rf_myndir');
    if(myndBtn) myndBtn.addEventListener('click', function(e){
      e.preventDefault(); e.stopPropagation();
      setMyndir(!_state.myndir);
      fillBody(body, name, info);
    });
    // leit að byggingu innan félagsins — síar raðirnar beint í DOM-inu
    // (engin ný gagnasókn, svarar strax).
    var bq=body.querySelector('._rf_bq');
    if(bq) bq.addEventListener('input', function(){
      var q=(bq.value||'').toLowerCase().trim();
      var none=body.querySelector('._rf_norow'), hits=0;
      body.querySelectorAll('.rf-tbl tbody tr[data-rfq]').forEach(function(tr){
        var ok = !q || (tr.getAttribute('data-rfq')||'').indexOf(q)>=0;
        tr.style.display = ok ? '' : 'none';
        if(ok) hits++;
      });
      if(none) none.style.display = hits || !blds.length ? 'none' : '';
      var noq=body.querySelector('._rf_noq'); if(noq) noq.textContent=(bq.value||'').trim();
    });
    // „Hreinsa leit" í auðu leitarniðurstöðunni: tæmir reitinn og sýnir allar raðir aftur.
    var bqClear=body.querySelector('._rf_bqclear');
    if(bq && bqClear) bqClear.addEventListener('click', function(e){
      e.preventDefault(); e.stopPropagation();
      bq.value=''; bq.dispatchEvent(new Event('input')); bq.focus();
    });

    // wire building -> company record
    body.querySelectorAll('._rf_open').forEach(function(a){ a.addEventListener('click', function(e){ e.preventDefault(); openCompany(a.getAttribute('data-coid')); }); });
    body.querySelectorAll('._rf_docs').forEach(function(a){ a.addEventListener('click', function(e){ e.preventDefault(); openCompany(a.getAttribute('data-coid')); }); });
    // ▸ per-building collapse toggle — pure CSS class flip, no re-render.
    body.querySelectorAll('.rf-bldtoggle').forEach(function(btn){
      btn.addEventListener('click', function(e){
        e.preventDefault();
        var tr=btn.closest('tr.rf-bldrow'); if(!tr) return;
        tr.classList.toggle('is-collapsed');
      });
    });
    // ▾▸ Opna allar / Fela allar — hnappur í leitarröðinni togglar allar raðir félagsins í einu.
    var expAllBtn=body.querySelector('._rf_expandall');
    if(expAllBtn) expAllBtn.addEventListener('click', function(){
      var rows=body.querySelectorAll('.rf-tbl tbody tr.rf-bldrow');
      var anyCollapsed=Array.prototype.some.call(rows, function(tr){ return tr.classList.contains('is-collapsed'); });
      rows.forEach(function(tr){ tr.classList.toggle('is-collapsed', !anyCollapsed); });
      expAllBtn.textContent = anyCollapsed ? '▸ Fela allar' : '▾ Opna allar';
    });
    // 🖨 Prenta — eitt fyrir HVERT rekstrarfélag (ósk Agnars 2026-08-06), sama
    // SlokkPrint-glugginn og yfirlits-flipinn notar (186-print-overview.js):
    // tínir fyrsta <table> + fyrsta ._ovr-totals innan úr `body`-boxinu (sjá
    // "_ovr-totals" flokkinn á rf-chiprow hér fyrir ofan) — svo hver útprentun
    // sýnir AÐEINS þetta eina félag, ekki öll rekstrarfélögin.
    var printBtn=body.querySelector('._rf_printco');
    if(printBtn) printBtn.addEventListener('click', function(){
      if(window.SlokkPrint) SlokkPrint('Rekstrarfélag — '+name, body, true);
    });
    // 30.11.2026 (Agnar strikaði yfir 🚗-dálkinn á skjáskoti af Byggingum og úttektum): per-byggingar
    // akstursleiðin er farin úr töflunni — chipin voru hvít á dökkbláu og báru enga læsilega tölu.
    // Ekkert tapast: akstursleið er áfram sett á félags-chipinu hér að ofan og í Aksturslistum (267/153),
    // og gagnastaðurinn (arsskodun_customers[staður].akstur) er óbreyttur.
    // ✈ Byggingar-nótan — vökvun + vistun í fyrirtaeki.plan_note (SAMI reitur og
    // ferðanótan í 153-arsskodun). 2026-09-09 (beiðni Agnars „texti helst ekki“):
    // ÁÐUR vísuðu bæði vökvunin og vistunin á `SB` sem er HVERGI skilgreint í
    // þessu scope-i (aðeins staðbundið inni í ensureLiveRF / createServiceCompany /
    // getEquipIndex — systkinaföllum, ekki umlykjandi). Í 'use strict' IIFE þýðir
    // það ReferenceError sem try/catch kyrkti og console.warn faldi: nótan fór
    // ALDREI í gagnagrunninn og vökvunin sótti hana aldrei aftur, svo hún hvarf
    // við fyrstu endurteiknun. Nú: raunverulegur tengill + nákvæmlega sama örugga
    // mynstur og savePlanNote í 153 — EITT vistunarfall sem bæði debounce OG blur
    // kalla í, dataset.saved-far, sýnileg villa og minnis-cache uppfærður.
    (function(){
      var inputs = body.querySelectorAll('._rf-plannote');
      if(!inputs.length) return;
      var SB = window.__vdaSB || (window.DB && DB.sb);
      var ids = Array.prototype.map.call(inputs, function(i){ return parseInt(i.getAttribute('data-co-id'),10); }).filter(Boolean);
      function isDirty(inp){ return inp.value.trim() !== (inp.dataset.saved||''); }
      if (SB && ids.length) {
        try {
          SB.from('fyrirtaeki').select('id,plan_note').in('id', ids).then(function(r){
            if(r.error||!r.data) return;
            var m={}; r.data.forEach(function(x){ m[x.id]=x.plan_note||''; });
            inputs.forEach(function(inp){
              var id=parseInt(inp.getAttribute('data-co-id'),10);
              // aldrei yfirskrifa reit í notkun NÉ óvistaðan innslátt
              if(m[id]==null || document.activeElement===inp || isDirty(inp)) return;
              inp.value=m[id]; inp.dataset.saved=m[id];
            });
          }, function(err){ console.warn('[rekstrarfelog] plan_note hydrate', err); });
        } catch(err){ console.warn('[rekstrarfelog] plan_note hydrate', err); }
      }
      inputs.forEach(function(inp){
        inp.dataset.saved = (inp.value.trim() || '');
        function flagErr(msg){
          inp.style.outline = '2px solid #dc2626';
          inp.title = 'Nótan vistaðist EKKI — ' + msg;
          try { if (window.logProblem) window.logProblem('plan_note_save_failed', 'rekstrarfelog co ' + (inp.getAttribute('data-co-id')||'?') + ' — ' + msg); } catch(_){}
        }
        // EITT vistunarfall — debounce OG blur nota sömu leið. Blur vistar STRAX
        // svo textinn tapist ekki þótt farið sé beint af síðunni.
        async function savePlanNote(){
          var id = parseInt(inp.getAttribute('data-co-id'),10);
          var val = inp.value.trim() || null;
          if(!id) return;
          if(inp.dataset.saved === (val==null?'':val)) return;   // óbreytt → sleppa
          if(!SB){ flagErr('engin gagnagrunns-tenging'); return; }
          try {
            var r = await SB.from('fyrirtaeki').update({plan_note:val}).eq('id',id);
            if(r && r.error) throw r.error;
            inp.dataset.saved = (val==null?'':val);
            inp.style.outline = ''; inp.title = 'Ferðanóta';
            rfCachePlanNote(id, val);
            // systkina-reitir sömu byggingar (fleiri en ein tafla opin) fylgja með
            body.querySelectorAll('._rf-plannote[data-co-id="'+id+'"]').forEach(function(other){
              if(other===inp || document.activeElement===other) return;
              other.value = val || ''; other.dataset.saved = (val==null?'':val);
            });
          } catch(err){
            console.warn('[rekstrarfelog] plan_note', err);
            flagErr((err && err.message) || String(err));
          }
        }
        inp.addEventListener('click', function(e){ e.stopPropagation(); });
        inp.addEventListener('keydown', function(e){ e.stopPropagation(); if(e.key==='Enter') inp.blur(); });
        inp.addEventListener('input', function(){
          inp.style.outline='';
          if(inp._pnT) clearTimeout(inp._pnT);
          inp._pnT = setTimeout(savePlanNote, 600);
        });
        inp.addEventListener('blur', function(){ if(inp._pnT) clearTimeout(inp._pnT); inp._pnT = null; savePlanNote(); });
      });
    })();

    // wire add / remove building — self-service editing, no code needed
    var addB = body.querySelector('._rf_addb');
    var nyForm = body.querySelector('._rf_nybygg');
    if (addB && nyForm) {
      var nb = function(k){ return nyForm.querySelector('._rf_nb_'+k); };
      var lesa = function(){ return { nafn:nb('nafn').value, kt:nb('kt').value, heimilisfang:nb('heim').value }; };
      var syna = function(texti){ var el=nb('villa'); el.textContent=texti||''; el.hidden=!texti; };
      var hnappar = function(){
        var i=!!_nyByggVistar[name];
        nb('nota').disabled=i; nb('haetta').disabled=i;
        nb('stofna').disabled=i || !(nb('kt').value.trim() || info.kt);   // án kennitölu verður ekkert fyrirtæki til
      };
      var loka = function(){
        delete _nyByggDrog[name]; nyForm.style.display='none'; syna('');
        nb('nafn').value=''; nb('heim').value=''; nb('kt').value=info.kt||'';
      };
      var vista = async function(stofna){
        if(_nyByggVistar[name]) return;
        var gogn = rfByggingUrForm(lesa(), info.kt);
        if(gogn.villa){ syna(gogn.villa); nb('nafn').focus(); return; }
        syna(''); _nyByggVistar[name]=1; hnappar();
        var r;
        try { r = await rfVistaByggingu(name, info, gogn, stofna); }
        finally { delete _nyByggVistar[name]; hnappar(); }
        if(r.villa) alert('Villa við stofnun fyrirtækis: '+(r.villa.message||r.villa)+(r.ok?'\n\nByggingin er samt vistuð sem nóta.':''));
        if(!r.ok){ syna('Vistaðist ekki. Innslátturinn stendur — reyndu aftur.'); return; }
        delete _nyByggDrog[name];
        // Sami staður þegar á skrá → sameiningin sýnir hann ekki tvisvar; segja það í stað þess að ekkert virðist gerast.
        var sest=((getData()[name]||{}).buildings||[]).some(function(x){ return foldNm(x.nafn)===foldNm(r.bld.nafn) || (r.bld.co_id!=null && x.co_id===r.bld.co_id); });
        if(window.Toast&&Toast.show) Toast.show(!sest ? r.bld.nafn+' er þegar á skrá og birtist ekki tvisvar'
          : (r.bld.co_id!=null ? '✓ '+r.bld.nafn+' stofnað í þjónustu' : '✓ Bygging vistuð'));
        if(body.isConnected===false) renderList(); else fillBody(body, name, info);
      };
      addB.addEventListener('click', function(){
        nyForm.style.display=''; _nyByggDrog[name]=lesa(); hnappar(); nb('nafn').focus();
      });
      nyForm.addEventListener('input', function(){ _nyByggDrog[name]=lesa(); syna(''); hnappar(); });
      nyForm.addEventListener('keydown', function(e){ if(e.key==='Escape' && !_nyByggVistar[name]) loka(); });
      nb('haetta').addEventListener('click', loka);
      nb('nota').addEventListener('click', function(){ vista(false); });
      nb('stofna').addEventListener('click', function(){ vista(true); });
      hnappar();
    }
    // Tómur listi: hnappurinn í tóma reitnum keyrir SAMA „+ Bæta við byggingu" og hausinn (engin önnur skrifleið).
    var addEmpty = body.querySelector('.rf-build-empty-add');
    if (addB && addEmpty) addEmpty.addEventListener('click', function(e){ e.preventDefault(); addB.click(); });
    // ✏️ Breyta byggingu: nafn / kt / heimilisfang / HANDFEST fyrirtækja-tenging
    // (b.co_id — trompar alla sjálfvirka uppflettingu, sjá companyForBld).
    body.querySelectorAll('._rf_editb').forEach(function(x){
      x.addEventListener('click', async function(e){
        e.preventDefault();
        var bi = parseInt(x.getAttribute('data-bi'),10);
        var b = (info.buildings||[])[bi]; if(!b) return;
        var nafn = prompt('Nafn byggingar:', b.nafn||''); if(nafn===null) return;
        var kt   = prompt('Kennitala:', b.kt||''); if(kt===null) return;
        var heim = prompt('Heimilisfang:', b.heimilisfang||''); if(heim===null) return;
        var cur = companyForBld(b);
        var pick = prompt('Tengt fyrirtæki í skránni (nafn eða id — tómt = sjálfvirk uppfletting):', cur ? (cur.nafn||('#'+cur.id)) : '');
        if(pick===null) return;
        var co_id = null;
        var pv = (pick||'').trim();
        if (pv) {
          var list = (window.Companies && Companies.list) || [];
          var hit = /^#?\d+$/.test(pv) ? list.find(function(c){ return String(c.id)===pv.replace('#',''); }) : null;
          if (!hit) { var fp = foldNm(pv); hit = list.find(function(c){ return foldNm(c.nafn)===fp; }) || list.find(function(c){ return foldNm(c.nafn).indexOf(fp)>=0; }); }
          if (!hit) { alert('Fann ekkert fyrirtæki sem passar við „'+pv+'" — tengingin óbreytt.'); }
          else {
            co_id = hit.id;
            if(!confirm('Festa tengingu á: '+(hit.nafn||'')+' (#'+hit.id+' · '+(hit.heimilisfang||'án heimilisfangs')+')?')) return;
          }
        }
        var d = getData(); if(!d[name]) d[name]=info;
        var arr = d[name].buildings||[]; if(!arr[bi]) return;
        arr[bi].nafn = nafn.trim(); arr[bi].kt = kt.trim(); arr[bi].heimilisfang = heim.trim();
        // 2026-07-28: röð sem kom úr fyrirtækjaskránni er merkt _live og er
        // strípuð við vistun (sjá saveData). Um leið og notandinn ritstýrir
        // henni er hún ÆTTLEIDD sem handskráð — annars hyrfi breytingin þegjandi.
        delete arr[bi]._live;
        if (pv && co_id != null) arr[bi].co_id = co_id;
        else if (!pv) delete arr[bi].co_id;   // tómt = aftur í sjálfvirka uppflettingu
        // 17.09.2026: handfest fyrirtækja-tenging (co_id) var sögð uppfærð þótt
        // hún hefði ekki vistast — byggingin datt þá aftur í sjálfvirka uppflettingu.
        var okBld = await saveData(d, name);
        info.buildings = arr;
        if(okBld && window.Toast&&Toast.show) Toast.show('✓ Bygging uppfærð');
        fillBody(body, name, info);
      });
    });
    body.querySelectorAll('._rf_delb').forEach(function(x){
      x.addEventListener('click', async function(e){
        e.preventDefault();
        var bi = parseInt(x.getAttribute('data-bi'),10);
        var b = (info.buildings||[])[bi]; if(!b) return;
        // 2026-07-28: staðir sem koma úr fyrirtækjaskránni (customers_base
        // .rekstrarfelag) er ekki hægt að fjarlægja héðan — þeir kæmu strax
        // aftur við næstu hleðslu. Segjum það hreint út í stað þess að láta
        // ✕ líta út fyrir að virka og gera svo ekkert.
        if (b._live) {
          alert('„'+(b.nafn||'')+'" kemur úr fyrirtækjaskránni, ekki úr handskráða listanum.\n\n'+
                'Til að taka staðinn af félaginu þarf að fjarlægja rekstrarfélags-merkinguna á fyrirtækinu sjálfu '+
                '(customers_base.rekstrarfelag) — t.d. gegnum Bakendi eða Sameining.');
          return;
        }
        if(!confirm('Fjarlægja "'+(b.nafn||'')+'" úr félaginu?')) return;
        var d = getData();
        // 17.09.2026: byggingin hvarf af skjánum þótt vistun mistækist og kom aftur
        // við næstu hleðslu. Nú fjarlægð úr sýninni AÐEINS þegar vistun tókst.
        if(d[name] && Array.isArray(d[name].buildings)){ d[name].buildings.splice(bi,1); if(await saveData(d, name)) info.buildings=d[name].buildings; }
        fillBody(body, name, info);
      });
    });

    // wire firm upload
    var fileInput=body.querySelector('._rf_file');
    body.querySelector('._rf_upload').addEventListener('click', function(){ fileInput.click(); });
    fileInput.addEventListener('change', async function(){
      if(!fileInput.files || !fileInput.files.length) return;
      var btn=body.querySelector('._rf_upload'); btn.textContent='Hleð upp…'; btn.disabled=true;
      try {
        for (var i=0;i<fileInput.files.length;i++){
          if(window.CompanyAttachments && CompanyAttachments.upload) await CompanyAttachments.upload(firmAttachId(name), fileInput.files[i]);
        }
      } catch(e){ alert('Villa við upphal: '+(e.message||e)); }
      btn.textContent='+ Hlaða upp'; btn.disabled=false;
      fillBody(body,name,info); // refresh
    });
    // „opna" á upphlöðnu skjali félagsins → sama forskoðun og á fyrirtækjasíðunni (undirrituð slóð úr samningar-fötunni).
    // Listinn er nýr hnútur við hverja fillBody, svo hlustarinn safnast ekki upp.
    var docList=body.querySelector('._rf_doclist');
    if(docList) docList.addEventListener('click', function(e){
      var a=e.target.closest && e.target.closest('._rf_docopen'); if(!a) return;
      e.preventDefault();
      var key=a.getAttribute('data-doc-id');
      var d=docs.find(function(x){ return (x.id||x.path)===key; });
      if(d && window.CompanyAttachments && CompanyAttachments.openPreview) CompanyAttachments.openPreview(d);
      else alert('Gat ekki opnað skjalið — endurhladdu síðuna.');
    });
  }

  var _cameFromRf = false;
  function openCompany(id){
    if(!id) return;
    var nid = isNaN(id)? id : parseInt(id,10);
    // Hide our view first — Companies.openDetail switches views
    // programmatically (no nav-button click), so without this the
    // rekstrarfélög content stays visible beside the company page.
    var v=viewEl();
    if(v){ v.style.display='none'; v.classList.remove('active'); }
    var ourBtn=document.querySelector('[data-view="rekstrarfelog"]');
    if(ourBtn) ourBtn.classList.remove('active');
    _cameFromRf = true;
    try {
      if(window.Companies && Companies.openDetail){ Companies.openDetail(nid); return; }
      if(window.App && App.switchView){ App.switchView('companies'); }
    } catch(e){ console.warn('openCompany failed', e); }
  }
  // "Til baka" on a company page opened FROM rekstrarfélög returns here
  // instead of the companies list. Capture phase so we win over the detail
  // page's own back handler. Any nav-button click cancels the breadcrumb.
  document.addEventListener('click', function(e){
    var el=e.target.closest('button, a');
    if(!el) return;
    if(el.classList && el.classList.contains('vnav-btn')){ _cameFromRf=false; return; }
    if(!_cameFromRf) return;
    if(!/til baka/i.test(el.textContent||'')) return;
    e.preventDefault(); e.stopImmediatePropagation();
    _cameFromRf=false;
    if(window.openRekstrarfelog) window.openRekstrarfelog();
  }, true);

  async function addFirm(){
    var name=prompt('Nafn rekstrarfélags:'); if(!name) return;
    var email=prompt('Reikninga-netfang (má sleppa):')||'';
    var data=getData();
    if(data[name]){ alert('Félag með þessu nafni er þegar til.'); return; }
    data[name]={ domain:(email.split('@')[1]||''), emails: email?[email]:[], buildings:[] };
    await saveData(data, name); renderList();
  }

  // ---- nav tab injection (mirrors vidskiptavinir.js pattern) ----
  // NOTE: the app re-renders its nav bar (counts update etc.), which wipes any
  // injected button. So we do NOT latch a one-time flag — instead injectTab runs
  // on an interval and re-adds the button whenever it is missing.
  function showOurView(btn){
    document.querySelectorAll('[id^=view-]').forEach(function(v){ v.style.display='none'; v.classList.remove('active'); });
    var v=viewEl();
    if(!v){ v=document.createElement('div'); v.id='view-rekstrarfelog'; v.className='view'; v.style.cssText='padding:0';
      var ref=document.getElementById('view-companies')||document.getElementById('view-allir-vidsk');
      if(ref&&ref.parentNode) ref.parentNode.insertBefore(v,ref.nextSibling); else document.body.appendChild(v); }
    v.style.display=''; v.classList.add('active');
    document.querySelectorAll('.vnav-btn').forEach(function(b){ b.classList.remove('active'); });
    if(btn) btn.classList.add('active');
    // 2026-07-28 (Agnar): skýrsla sem sett er inn á fyrirtækjaprófílinn á að
    // vera komin hingað — og orðin græn — um leið og maður kemur til baka.
    // Brunakerfis-vísitalan er því alltaf sótt upp á nýtt þegar síðan er opnuð
    // (2 litlar fyrirspurnir); tækja-vísitalan (7000+ raðir) aðeins ef hún er
    // orðin eldri en 2 mínútur. ↻ Uppfæra hreinsar allt strax.
    invalidateBru();
    if(Date.now()-_equipAt > 120000) invalidateEquip();
    renderView();
  }
  function injectTab(){
    var btns=Array.prototype.slice.call(document.querySelectorAll('.vnav-btn'));
    // prefer to sit right after "Allir Viðskiptavinir"; fall back to companies btn
    var anchor=btns.find(function(b){return b.dataset.view==='allir-vidsk';})
             || btns.find(function(b){return b.dataset.view==='companies';});
    if(!anchor || !anchor.parentElement) return;
    var existing=document.querySelector('[data-view="rekstrarfelog"]');
    if(existing){
      // 2026-06-09: already present → do NOTHING. The old behaviour yanked the
      // button back next to the anchor on every 1.2s tick, which fought patch
      // 68's (custom) ordering forever — the sidebar visibly reshuffled on
      // every refresh. Position is patch 68's job, not ours.
      return;
    }
    var btn=anchor.cloneNode(true);
    btn.dataset.view='rekstrarfelog';
    btn.classList.remove('active');
    // robust label: most nav buttons wrap text in a <span>; otherwise set textContent
    var span=btn.querySelector('span');
    if(span){ span.textContent='🏢 Rekstrarfélög'; } else { btn.textContent='🏢 Rekstrarfélög'; }
    // remove any cloned badge/counter nodes
    btn.querySelectorAll('.badge,.count,[class*="badge"],[class*="count"]').forEach(function(n){ n.remove(); });
    btn.removeAttribute('onclick');
    btn.onclick=function(){ showOurView(btn); };
    anchor.parentNode.insertBefore(btn, anchor.nextSibling);
    // hide our view when another nav button is clicked
    document.querySelectorAll('.vnav-btn').forEach(function(b){ if(b===btn) return; b.addEventListener('click', function(){ var v=viewEl(); if(v){ v.style.display='none'; v.classList.remove('active'); } btn.classList.remove('active'); }); });
    console.log('[Rekstrarfélög] tab injected');
  }
  // 13.10.2026 (afköst í kyrrstöðu): umferð sleppt ef DOM-ið hefur ekkert breyst síðan síðast (252 DomKynslod).
  setInterval(function(){ if(window.DomKynslod && !DomKynslod.breytt('175:flipi')) return; injectTab(); }, 1200);
  setTimeout(injectTab, 600);
  window.openRekstrarfelog=function(){ injectTab(); var b=document.querySelector('[data-view="rekstrarfelog"]'); if(b) b.click(); };

  // 16.12.2026 (mælt á lifandi appinu): sýnin var aðeins smíðuð af hliðarstikuhnappnum, svo
  // switchView('rekstrarfelog') og #rekstrarfelog áður en hún var til skildu eftir auðan skjá.
  // 218 les _rfSwitchPatched og veit þá að switchView dugar þótt view-rekstrarfelog sé ekki til enn.
  function vefjaSwitchView(){
    if(!window.App || typeof window.App.switchView!=='function'){ setTimeout(vefjaSwitchView,120); return; }
    if(window.App._rfSwitchPatched) return;
    window.App._rfSwitchPatched=true;
    var orig=window.App.switchView;
    window.App.switchView=function(view){
      var r=orig.apply(this,arguments);
      if(view==='rekstrarfelog'){
        var v=viewEl();
        if(!v || !v.firstChild || v.style.display==='none' || !v.classList.contains('active')){
          injectTab();
          showOurView(document.querySelector('.vnav-btn[data-view="rekstrarfelog"]'));
        }
      }
      return r;
    };
    for(var k in orig){ try{ window.App.switchView[k]=orig[k]; }catch(_){} }
  }
  vefjaSwitchView();

  // Boot deep-link re-assert (sama mynstur og 219/231): sala.js boot-landerinn
  // yfirskrifar #rekstrarfelog áður en flipinn er til — ef upphafs-hashið var
  // þessi síða, opnum hana aftur eftir að allt er ræst.
  (function(){
    var want = /^#(rekstrarfelog|rekstrarfélog)$/i.test(location.hash||'');
    if (!want) return;
    // 219-mynstrið: endur-fullyrða þar til NOTANDINN tekur við — annars stelur
    // sala.js boot-landerinn (fer af stað ~1,5s inn) deep-linknum.
    var userTook = false;
    ['pointerdown','mousedown','keydown','touchstart'].forEach(function(ev){
      window.addEventListener(ev, function(){ userTook = true; }, { capture:true, passive:true });
    });
    var t = setInterval(function(){
      if (userTook){ clearInterval(t); return; }
      var v = viewEl();
      var visible = v && getComputedStyle(v).display !== 'none';
      if (!visible){
        try { window.openRekstrarfelog(); } catch(e){}
        try { history.replaceState(null,'','#rekstrarfelog'); } catch(e){}
      }
    }, 400);
    setTimeout(function(){ clearInterval(t); }, 20000); // öryggis-stopp
  })();

  // 2026-07-12 (verkefnalisti systemic): EITT sameiginlegt hjálparfall svo
  // rekstrarfélaga-gögnin (handvirku netföng/drive OFAN Á lifandi customers_base
  // +fyrirtaeki) séu aldrei fryst í tveimur eintökum. Bæði þessi síða OG patch
  // 184 (rekstrarfélags-merkið á kúnna) lesa nú héðan — nýtt rekstrarfélag í
  // gagnagrunni birtist samstundis á báðum stöðum.
  //   ensureLive()  → async, hleður lifandi listann (skilar {name:[sites]})
  //   getMerged()   → sync, merged {name:{emails,buildings,drive,…}} (lifandi+curated)
  //   byKt(kt)      → { firm, emails, drive } | null   (fyrir 184-merkið)
  window.RekstrarfelagData = {
    ensureLive: ensureLiveRF,
    getMerged: getData,
    getRaw: getRawData,
    // 2026-07-28: hendir vísitölunum svo næsta opnun/teikning sæki ferskt úr
    // gagnagrunni. Kalla á þetta eftir að skýrsla/skjal er vistað annars staðar.
    invalidate: function(){ invalidateBru(); invalidateEquip(); },
    byKt: function(kt){
      var d = digits(kt); if (d.length < 10) return null;
      var data = getData();
      for (var firm in data){
        var rec = data[firm] || {};
        var blds = rec.buildings || [];
        for (var i=0;i<blds.length;i++){
          if (digits(blds[i] && blds[i].kt) === d){
            return { firm: firm, emails: Array.isArray(rec.emails)?rec.emails:[], drive: rec.drive||'' };
          }
        }
      }
      return null;
    }
  };
})();
