/* portal.js — Þjónustuvefur (kúndavefur) framendi.
 * Sækir gögn úr /api/gatt (innskráð session). ?demo=1 sýnir hönnunina með
 * sýnishorns-gögnum (engin auðkenning) svo hægt sé að skoða útlitið á forskoðun.
 */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); };
  // 06.11.2026: Chromium an is-IS gagna skilar kommu (1,554,179) - islenski thusundapunkturinn settur beint.
  var fmtKr = function (n) { if (n == null || n === '') return '—'; var v = Math.round(Number(n)); var t = String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); return (v < 0 ? '−' : '') + t + ' kr.'; };
  var fmtDate = function (d) {
    if (!d) return '—';
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d));
    return m ? (m[3] + '/' + m[2] + '/' + m[1]) : String(d);
  };
  var TYPE_LABEL = { uttektarskyrsla: 'Slökkvitæki', brunakerfi: 'Brunakerfi', vatnsudakerfi: 'Úðaslökkvikerfi', stigleidsla: 'Stigleiðsla', neydarlysing: 'Neyðarlýsing' };   // 30.11.2026: yfirferð stigleiðslu (543/544), messing-pilla   // 29.11.2026: úðakerfisskýrslur (539/541) — tegundPilla litar þær ljósbláar
  var SAGA_LABEL = { bru: 'Brunakerfi', ud: 'Úðaslökkvikerfi', st: 'Stigleiðsla', ne: 'Neyðarlýsing' };   // annars Slökkvitæki

  /* ── Tákn (stroke = currentColor). Lykill = merkið á spjaldinu. Engin emoji. ── */
  var ICON = {
    'Byggingar': '<path d="M4.5 21V6l7.5-3 7.5 3v15"/><path d="M2.5 21h19"/><path d="M8.5 9h2M13.5 9h2M8.5 13h2M13.5 13h2M10.5 21v-4h3v4"/>',
    'Slökkvitæki': '<rect x="8" y="8.5" width="8" height="13" rx="3"/><path d="M10 8.5V6h4v2.5"/><path d="M14 6h2.6l2.9 2.3"/><path d="M9 3.5h6"/><path d="M8 14h8"/>',
    'Brunaslöngur': '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.8"/><circle cx="12" cy="12" r="1.5"/><path d="M20.5 12H23"/>',
    'Brunakerfi': '<path d="M6.5 16v-4.5a5.5 5.5 0 0 1 11 0V16l1.5 2h-14z"/><path d="M10 20.5a2 2 0 0 0 4 0"/><path d="M3.5 9.5a9 9 0 0 1 2.3-4.6M20.5 9.5a9 9 0 0 0-2.3-4.6"/>',
    'Úðakerfi': '<path d="M12 2.5v3.5"/><path d="M8 6h8"/><path d="M12 6v2.5"/><path d="M12 8.5c-2.6 3.2-4.6 5.7-4.6 8.3a4.6 4.6 0 0 0 9.2 0c0-2.6-2-5.1-4.6-8.3z"/>',
    'Skoðun á tíma': '<path d="M12 2.8 4.8 5.6v5.6c0 4.7 3.1 8.5 7.2 9.9 4.1-1.4 7.2-5.2 7.2-9.9V5.6z"/><path d="m8.8 12.1 2.3 2.3 4.3-4.6"/>',
    'pdf': '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M12 11v6M9.5 14.5 12 17l2.5-2.5"/>',
    'mappa': '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    'erindi': '<path d="M4 5h16v11H9l-5 4z"/><path d="M8.5 9.5h7M8.5 12.5h4.5"/>',
    'las': '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.6-1.7"/>',
    'hak': '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    'leit': '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  };
  function svgIc(k, w) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (w || 1.7) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICON[k] || '') + '</svg>';
  }
  // Stór fyllt tákn á lykiltölu-spjöldin (eins og í mockup Agnars 10.10.2026) — fyllt
  // með málmhallanum #g-ic úr index.html, svo þau fylgja þema fyrirtækisins.
  var ART = {
    'Byggingar': '<path fill-rule="evenodd" d="M15 44V9l9-5 9 5v35ZM3 44V19h10v25ZM35 44V15h10v29ZM18.2 11.5h4v3.4h-4ZM18.2 17.5h4v3.4h-4ZM18.2 23.5h4v3.4h-4ZM18.2 29.5h4v3.4h-4ZM25.8 11.5h4v3.4h-4ZM25.8 17.5h4v3.4h-4ZM25.8 23.5h4v3.4h-4ZM25.8 29.5h4v3.4h-4ZM21.5 36.5h5v7.5h-5ZM5.2 22h2.6v3h-2.6ZM5.2 28h2.6v3h-2.6ZM5.2 34h2.6v3h-2.6ZM9.2 22h2.6v3h-2.6ZM9.2 28h2.6v3h-2.6ZM9.2 34h2.6v3h-2.6ZM37.2 18h2.6v3h-2.6ZM37.2 24h2.6v3h-2.6ZM37.2 30h2.6v3h-2.6ZM37.2 36h2.6v3h-2.6ZM41.2 18h2.6v3h-2.6ZM41.2 24h2.6v3h-2.6ZM41.2 30h2.6v3h-2.6ZM41.2 36h2.6v3h-2.6Z"/><path d="M1 44h46v2.4H1z"/>',
    'Slökkvitæki': '<path fill-rule="evenodd" d="M16 21a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v20a4 4 0 0 1-4 4h-8a4 4 0 0 1-4-4ZM19.5 23.5h9v9.5h-9ZM19.5 37h9v1.8h-9Z"/><path d="M21 9.5h6v6h-6zM19 6h10v4.2H19z"/><path d="M29 6.6 40.2 3c1.7-.5 2.5 1.5 1 2.3L30 10.4Z"/><path d="M29 9.8 38.6 13c1.5.5 1 2.5-.6 2.2L29 13.2Z"/><path d="M21 8.6C12.5 8.6 8.5 13.5 8.5 21.5v14.5c0 2.6.9 4.3 2.6 5.3" fill="none" stroke-width="3" stroke-linecap="round"/><path d="m9.2 40.6 3.6 1.5-1.5 3.4-3.6-1.5z"/>',
    'Brunaslöngur': '<path fill-rule="evenodd" d="M9 8h26a2 2 0 0 1 2 2v26a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2ZM11.2 11h1.6v24h-1.6ZM14.65 11h1.6v24h-1.6ZM18.1 11h1.6v24h-1.6ZM21.55 11h1.6v24h-1.6ZM25 11h1.6v24h-1.6ZM28.45 11h1.6v24h-1.6ZM31.9 11h1.6v24h-1.6Z"/><path d="M6 4.5h32v2.4H6z"/><path d="M37 21.6h2.4v2.8H37zM42.2 19.6a3.4 3.4 0 1 1 0 6.8 3.4 3.4 0 0 1 0-6.8Z"/><path d="M12 38v3.6c0 1.6-.8 2.6-2.2 2.9" fill="none" stroke-width="3" stroke-linecap="round"/><path d="M6.6 42.4h4.2v4.4H6.6z"/>',
    'Brunakerfi': '<path fill-rule="evenodd" d="M24 3 41 9v13c0 11.5-7.4 19.6-17 23C14.4 41.6 7 33.5 7 22V9ZM24.6 13c1.6 5.2-2.2 7.4-3.8 10.2-1.6 2.6-3.2 4.8-3.2 8.4a6.6 6.6 0 0 0 13.2 0c0-3.6-1.6-6.2-3.6-8.2 0 2.6-1 4.2-2.6 5.2 1-5.8 0-10.6 0-15.6Z"/><path d="M24 38.2a3.2 3.2 0 0 1-3.2-3.2c0-2.2 1.6-3.2 2.6-4.8.4 1.4 1 2.2 2 2.6.6-.6 1-1.6 1-2.6 1 1.2 1.4 2.6 1.4 3.8a3.6 3.6 0 0 1-3.8 4.2Z"/>',
    'Skoðun á tíma': '<path fill-rule="evenodd" d="M4 24a20 20 0 1 0 40 0 20 20 0 1 0-40 0ZM8.4 24a15.6 15.6 0 1 0 31.2 0 15.6 15.6 0 1 0-31.2 0Z"/><path d="M22.7 11.5h2.6V24h-2.6z"/><path d="m24.8 22.7 8.7 5.6-1.4 2.2-8.7-5.6z"/><path d="M21.3 24a2.7 2.7 0 1 0 5.4 0 2.7 2.7 0 1 0-5.4 0Z"/><path d="M23 5.6h2v3h-2zM23 39.4h2v3h-2zM5.6 23h3v2h-3zM39.4 23h3v2h-3z" opacity=".75"/>',
  };
  // Tákn fyrir lykiltölur eignasafnsins (fyllt, sami málmhalli)
  ART['Eignir'] = ART['Byggingar'];
  ART['Í þjónustu'] = ART['Skoðun á tíma'];
  ART['Fermetrar'] = '<path fill-rule="evenodd" d="M4 6h40v36H4ZM8 10h14v12H8ZM26 10h14v8H26ZM8 26h10v12H8ZM22 26h18v12H22Z"/>';
  ART['Byggingarár'] = '<path fill-rule="evenodd" d="M6 10a3 3 0 0 1 3-3h30a3 3 0 0 1 3 3v29a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3ZM10 17h28v21H10Z"/><path d="M14 3h4v8h-4zM30 3h4v8h-4zM13 21h6v5h-6zM21 21h6v5h-6zM29 21h6v5h-6zM13 29h6v5h-6zM21 29h6v5h-6z"/>';
  ART['Beiðnir í vinnslu'] = '<path fill-rule="evenodd" d="M9 8a3 3 0 0 1 3-3h24a3 3 0 0 1 3 3v33a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3ZM13 12h22v28H13Z"/><path d="M17 2h14v8H17zM17 17h14v3H17zM17 24h14v3H17zM17 31h9v3h-9z"/>';
  function icon(k) { return ART[k] ? '<svg class="art" viewBox="0 0 48 48" aria-hidden="true">' + ART[k] + '</svg>' : ''; }
  // Íslensk fleirtala: 1, 21, 31 … (ekki 11) taka eintölu
  function eint(n) { return n % 10 === 1 && n % 100 !== 11; }
  function tala(n, et, ft) { return n + ' ' + (eint(n) ? et : ft); }
  // Fótlína töflu: „11 skýrslur“ eða „3 af 11 skýrslum · Klöpp“
  function foot(sel, shown, total, nf, thgf, filter) {
    var el = $(sel); if (!el) return;
    if (!total) { el.innerHTML = ''; return; }
    el.innerHTML = filter
      ? '<b>' + shown + '</b>&nbsp;af ' + tala(total, thgf[0], thgf[1]) + ' · ' + esc(filter)
      : '<b>' + total + '</b>&nbsp;' + (eint(total) ? nf[0] : nf[1]);
  }
  // Tegund sem pilla: slökkvitæki (málmlituð, tákn), brunakerfi (hlutlaus, tákn), annað án tákns
  function tegundPilla(t) {
    var s = String(t || '');
    if (!s || s === '—') return '<span class="dim">—</span>';
    // 28.11.2026 (Agnar): Úðaslökkvikerfi (vatnsúðakerfi) er eigin flokkur, ljósblár — brunakerfi óbreytt.
    if (/^úðaslökkvikerfi|^vatnsúðakerfi/i.test(s)) return '<span class="tb ud">' + svgIc('Úðakerfi', 1.9) + esc(s) + '</span>';
    if (/^stigleiðsla/i.test(s)) return '<span class="tb st">' + esc(s) + '</span>';   // 30.11.2026: messing, án tákns
    if (/^neyðarlýsing/i.test(s)) return '<span class="tb ne">' + esc(s) + '</span>';
    if (/^brunakerfi/i.test(s)) return '<span class="tb br">' + svgIc('Brunakerfi', 1.9) + esc(s) + '</span>';
    if (/sl[öo]kkvit|uttekt|úttekt/i.test(s)) return '<span class="tb sl">' + svgIc('Slökkvitæki', 1.9) + esc(s) + '</span>';
    return '<span class="tb plain">' + esc(s) + '</span>';
  }
  var INV_TEG = { uttekt: 'Slökkvitæki', brunakerfi: 'Brunakerfi', vatnsudakerfi: 'Úðaslökkvikerfi', stigleidsla: 'Stigleiðsla', neydarlysing: 'Neyðarlýsing', bud: 'Verslun', ovisst: 'Óvíst' };   // 28.11.2026 (Agnar): nýr flokkur vatnsudakerfi = Úðaslökkvikerfi

  /* ── SÝNISHORN (úr v3 Steel hönnun) ── */
  // Aðeins í ?demo=1. Tilbúin félög, götur, skoðanir og búnaður.
  var DEMO;
  function demoPortfolio(today) {
    var account = { name: 'Sólbrík fasteignir', theme: 'premium' };
    // Hæðir eru með kjallara. Frávik í mánuðum frá yfirstandandi mánuði
    // halda dagatalinu lifandi án þess að færa til skoðanir innskráðra.
    var buildings = [
      { nafn:'Hótel Vetrarglóð', heimilisfang:'Glóðarbakki 8', pic:'hotel', type:'Hótel', floors:5, m2:6850, sl:32, slo:12, bru_ein:468, ext:2, alarm:7, light:1 },
      { nafn:'Ljósatorg', heimilisfang:'Sóllindartorg 4', pic:'verslun', type:'Verslunarmiðstöð', floors:3, m2:9440, sl:38, slo:15, bru_ein:592, ext:5, alarm:3 },
      { nafn:'Sólhvarf', heimilisfang:'Vetrarbrík 12', pic:'husfelag', type:'Fjölbýlishús', floors:6, m2:4810, sl:21, slo:6, bru_ein:176, ext:0, alarm:8, riser:4 },
      { nafn:'Hafnarskemman', heimilisfang:'Sæglóðarhöfn 7', pic:'verkstaedi', type:'Vöruhús', floors:2, m2:4200, sl:17, slo:8, bru_ein:145, ext:6, alarm:1 },
      { nafn:'Norðursalur', heimilisfang:'Bríkartún 16', pic:'skrifstofur', type:'Skrifstofuhús', floors:4, m2:5100, sl:25, slo:9, bru_ein:354, ext:4, alarm:10, light:6 },
      { nafn:'Eldeyrarkrókur', heimilisfang:'Eldeyrarsund 3', pic:'veitingar', type:'Veitingastaður', floors:2, m2:730, sl:9, slo:3, bru_ein:68, ext:9, alarm:-1 },
      { nafn:'Sólbríkurskóli', heimilisfang:'Ljósabrekka 22', pic:'stofnanir', type:'Skóli', floors:3, m2:5920, sl:26, slo:10, bru_ein:336, ext:1, alarm:5, light:8 },
      { nafn:'Fjallakyrrð', heimilisfang:'Mánabríkarás 2', pic:'heimili', type:'Gistihús', floors:2, m2:550, sl:6, slo:2, bru_ein:42, ext:10, alarm:2 }
    ];
    var reports = [], invoices = [];
    var notes = {
      slokk:['Ný merking við tæki í móttöku. Öll slöngukefli yfirfarin.','Tvö tæki endurhlaðin og þjónustumiðar endurnýjaðir.','Tæki við stigagang fært á sýnilegri stað.','Slöngukefli yfirfarin og staðsetningar uppfærðar á teikningu.'],
      bru:['Skynjarar prófaðir og boð frá stjórnstöð staðfest.','Skipt um tvo skynjara í sameign. Kerfið prófað að lokinni vinnu.','Merking á handboða lagfærð. Prófun lokið án frekari athugasemda.'],
      ne:['Rafhlöður í tveimur ljósum endurnýjaðar. Endurprófun lokið.','Útljós og neyðarlýsing prófuð á öllum hæðum.'],
      st:['Inntak og úttök yfirfarin. Ný merking sett við inntak.','Lok og tengi yfirfarin á öllum hæðum.']
    };
    function dateAt(offset,day) {
      return new Date(Date.UTC(today.getUTCFullYear(),today.getUTCMonth()+offset,day)).toISOString().slice(0,10);
    }
    buildings.forEach(function(b,i){
      b.id = 9000+i;
      b.br = b.bru_i_thjonustu = b.i_thjonustu = true;
      b.bru_ein_heimild = 'skyrsla';
      b.felag = b.nafn;
      b.eign = {mynd:'/gatt/synimyndir/'+b.pic+'.webp',tegund:b.type,staerd_m2:b.m2};
      b.flokkun = {tegund:b.type};
      b.hus = {haedir:b.floors,m2:b.m2};
      b.plans = []; b.saga = [];
      function add(key,short,offset,kind,title,qty,unit,total) {
        var next = dateAt(offset,8+i);
        var plan = {k:key,month:Number(next.slice(5,7)),next:next,last:dateAt(offset-12,8+i),every:12};
        b.plans.push(plan);
        var years = [];
        for (var n=1;n<=2;n++) {
          var day = dateAt(offset-12*n,8+i), yr = Number(day.slice(0,4));
          years.push(yr);
          var note=notes[short][(i+n-1)%notes[short].length];
          var doc='syni-'+b.id+'-'+short+'-'+yr;
          b.saga.push({m:day.slice(0,7),t:short,x:note,docId:doc});
          reports.push({fid:b.id,bygging:b.nafn,heimilisfang:b.heimilisfang,dags:day,skodun:day.slice(0,7),ar:yr,
            kind:kind,tegund:title,magn:qty,eining:unit,docId:doc,texti:note});
          if(n===1)invoices.push({fid:b.id,nr:'SÝNI-'+(1001+invoices.length),bygging:b.nafn,dags:day,kind:kind==='uttektarskyrsla'?'uttekt':kind,
            tegund:title,docId:doc+'-r',lysing:'Yfirferð · '+(short==='slokk'?b.sl+' tæki og '+b.slo+' slöngur':qty+' '+unit),upphaed:total,stada:offset===10?'ogreitt':'greitt'});
        }
        return years;
      }
      b.ar_slokk = add('slokkvitaeki','slokk',b.ext,'uttektarskyrsla','Slökkvitæki og slöngur',b.sl+' + '+b.slo,'tæki',b.sl*2900+b.slo*3400);
      b.ar_bru = add('brunavidvorunarkerfi','bru',b.alarm,'brunakerfi','Brunakerfi',b.bru_ein,'einingar',27500+b.bru_ein*640);
      b.skodun_manudur = b.plans[0].month;
      b.bru_skodun_manudur = b.plans[1].month;
      if(b.light!=null)add('neydarlysing','ne',b.light,'neydarlysing','Neyðarlýsing',b.floors*18,'ljós',b.floors*12400);
      if(b.riser!=null){
        b.stigl_i_thjonustu=true;
        add('stigleidsla','st',b.riser,'stigleidsla','Stigleiðsla',b.floors,'úttök',38500);
        b.stigl_manudur=b.plans[b.plans.length-1].month;
        b.stigl_skodun=b.plans[b.plans.length-1].last.slice(0,7);
      }
      b.saga.sort(function(a,z){return z.m.localeCompare(a.m);});
      if(typeof Ar!=='undefined' && Ar.kassar)b.y=yearsFromStatus(b);
    });
    var newest = function(a,z){return z.dags.localeCompare(a.dags);};
    var sum = function(field){return buildings.reduce(function(s,b){return s+b[field];},0);};
    return {account:account,buildings:buildings,reports:reports.sort(newest),invoices:invoices.sort(newest),
      stats:[{k:'Byggingar',v:buildings.length},{k:'Slökkvitæki',v:sum('sl')},{k:'Brunaslöngur',v:sum('slo')},
        {k:'Brunakerfi',v:buildings.length,s:'hús'},{k:'Eignir í skilum',dark:true}],
      messages:[
        {sender:'starf',author_name:'Brunahólf',body:'Skýrslan fyrir '+buildings[0].nafn+' er komin í gáttina.',created_at:dateAt(-1,15)+'T09:20:00'},
        {sender:'kunni',author_name:account.name,body:'Takk fyrir. Getið þið líka sent okkur yfirlit fyrir '+buildings[1].nafn+'?',created_at:dateAt(-1,16)+'T11:05:00'}
      ]};
  }

  // Sama tækjaskrá ræður talningu, dagsetningum og merkjum á hverri hæð.
  function demoEquipment(b) {
    var out = [], plan = b.plans[0];
    for(var i=0;i<b.sl+b.slo;i++){
      var hose=i>=b.sl, co2=!hose && i%6===5;
      var floor=(hose?i-b.sl:i)%b.floors;
      var room=['Gangur','Stigagangur','Aðalinngangur','Tæknirými','Geymsla'][Math.floor((hose?i-b.sl:i)/b.floors)%5];
      out.push({tegund:hose?'Brunaslanga':co2?'CO2':'Léttvatn',staerd:hose?'25 m':co2?'2 kg':'6 L',floor:floor,
        stadsetning:(floor?floor+'. hæð':'Kjallari')+' · '+room,nr:'SYN-'+b.id+'-'+(i+1),
        sidast:plan.last,naest:plan.next,lan:false});
    }
    return out;
  }

  // Sýnishorn: grunnmynd (SVG) per hæð með merkjum, greiningu og einni 3D-mynd
  function demoPlan(n) {
    var s = '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900" viewBox="0 0 1200 900"><rect width="1200" height="900" fill="#fff"/>' +
      '<g fill="none" stroke="#1f1f1f" stroke-width="12"><rect x="70" y="70" width="1060" height="760"/></g><g stroke="#2b2b2b" stroke-width="6" fill="none">' +
      '<path d="M70 380H520M600 380H1130M70 520H330M410 520H1130"/>';
    for (var x = 200 + (n % 3) * 20; x < 1100; x += 150) s += '<path d="M' + x + ' 70V310M' + x + ' 590V830"/>';
    s += '</g><g fill="#9aa0a8" font-family="Arial" font-size="22">';
    for (var r = 0; r < 6; r++) s += '<text x="' + (110 + r * 160) + '" y="230">' + (n * 100 + r + 1) + '</text><text x="' + (110 + r * 160) + '" y="700">' + (n * 100 + r + 11) + '</text>';
    s += '</g><path d="M560 380v140" stroke="#2b2b2b" stroke-width="6"/><rect x="545" y="410" width="60" height="80" fill="none" stroke="#555" stroke-width="3"/></svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
  }
  function demo3d() {
    var s = '<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="1000" viewBox="0 0 1400 1000"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f5f7"/><stop offset="1" stop-color="#dfe2e6"/></linearGradient></defs>' +
      '<rect width="1400" height="1000" fill="url(#g)"/><path d="M700 230 1210 500 700 770 190 500Z" fill="#fbfbfa" stroke="#c9ccd1" stroke-width="2"/>';
    var veggir = [[700, 230, 1210, 500], [700, 230, 190, 500], [445, 365, 955, 635], [570, 297, 315, 432], [825, 297, 1080, 432], [955, 365, 700, 500]];
    veggir.forEach(function (v) {
      s += '<path d="M' + v[0] + ' ' + v[1] + 'L' + v[2] + ' ' + v[3] + 'L' + v[2] + ' ' + (v[3] - 70) + 'L' + v[0] + ' ' + (v[1] - 70) + 'Z" fill="#e9ebee" stroke="#9aa0a8" stroke-width="2"/>' +
        '<path d="M' + v[0] + ' ' + (v[1] - 70) + 'L' + v[2] + ' ' + (v[3] - 70) + '" stroke="#6b7280" stroke-width="3"/>';
    });
    [[520, 470, '#e11d2e'], [820, 520, '#e11d2e'], [640, 600, '#15803d'], [930, 430, '#e11d2e']].forEach(function (m) {
      s += '<circle cx="' + m[0] + '" cy="' + m[1] + '" r="13" fill="' + m[2] + '" stroke="#fff" stroke-width="4"/>';
    });
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s + '</svg>');
  }
  function demoTeikning(b, bi) {
    var nofn = ['Kjallari', '1. hæð', '2. hæð', '3. hæð', '4. hæð', '5. hæð', '6. hæð'];
    var fj = b.floors;
    var L = { 'Léttvatn': '#0f9488', 'CO2': '#111827', 'Brunaslanga': '#be123c', 'Útgangsmerki': '#15803d' };
    return nofn.slice(0, fj).map(function (nafn, n) {
      var merki = [], taeki = {}, mk = {};
      function bk(x, y, l, merkiB) { merki.push([x, y, L[l]]); var box = merkiB ? mk : taeki; box[l] = box[l] || { n: 0, c: L[l] }; box[l].n++; }
      var devices=b.equipment.filter(function(item){return item.floor===n;});
      var cols=Math.ceil(devices.length/2);
      devices.forEach(function(item,index){
        var x=150+(index%cols)*900/Math.max(1,cols-1);
        bk(x,index<cols?395:505,item.tegund);
      });
      bk(120, 120, 'Útgangsmerki', true); bk(1080, 780, 'Útgangsmerki', true);
      return { nafn: nafn, fjoldi: merki.length, mynd: demoPlan(n + bi), frum: { b: 1200, h: 900 }, skurdur: null, merki: merki,
        threed: (n === 1 && bi < 3) ? { url: demo3d(), b: 1400, h: 1000 } : null,
        greining: { taeki: taeki, merki: mk, ei60: n % 3 === 1 ? 2 : 0, ei30: n % 2 } };
    });
  }

  // Sýnishorn Búnaðargreiningar: sömu hæðir og Teikningar-sýnishornið, merkin flokkuð (gatt/bunadargreining.js)
  function demoBgr(b) {
    var haedir = (b.teikning || []).map(function (f, n) {
      var merki = [], tel = { sl: 0, bs: 0, ut: 0, bk: 0, hiti: 0 };
      (f.merki || []).forEach(function (m, i) {
        var fl = m[2] === '#15803d' ? 'ut' : m[2] === '#be123c' ? 'bs' : 'sl';
        tel[fl]++; merki.push([m[0], m[1], fl === 'ut' ? '#15803d' : fl === 'bs' ? '#2563eb' : '#e11d2e', (fl === 'ut' ? 'ÚT' : fl === 'bs' ? 'BS' : 'S') + (i + 1), fl, '']);
      });
      return { id: 'demo' + n, nafn: f.nafn, mynd: f.mynd, frum: f.frum, skurdur: null, merki: merki, tel: tel };
    });
    return { dags: new Date().toISOString(), yfirfarin: false, haedir: haedir, utan: 0, heimildir: [{ titill: 'Aðaluppdráttur (sýnishorn)', dags: '2025-09-17' }],
      texti: [{ titill: '', heimild: 'Byggingarlýsing (sýnishorn)', kaflar: [{ fyrirsogn: 'Slökkvitæki', texti: 'Handslökkvitæki skulu vera á hverri hæð við stigahús og útganga.', lykill: true }, { fyrirsogn: 'Brunaviðvörun', texti: 'Sjálfvirkt brunaviðvörunarkerfi er í öllu húsinu.', lykill: false }] }] };
  }

  var SLUG = (function () { var m = /[?&]c=([^&]+)/.exec(location.search); return m ? decodeURIComponent(m[1]) : ''; })();
  var state = { data: null, demo: false, open: false };
  function contextQuery() {
    const q = new URLSearchParams();
    if(SLUG) q.set('c',SLUG);
    if(!state.open && state.data?.account?.base_id) q.set('felag',state.data.account.base_id);
    return q.toString();
  }
  function apiUrl() {return '/api/gatt?' + contextQuery();}
  function wrongPortal() {
    showNotReady();
    $('#notready h2').textContent='Skipta um félag';
    const box = $('#notready-name');
    box.textContent='Önnur gátt er opin í vafranum. Skráðu þig út úr henni til að skipta um félag.';
    const change=document.createElement('button');
    change.type='button'; change.className='gbtn'; change.textContent='Skrá út og skipta um félag';
    change.onclick=async function(){
      const res=await fetch('/api/gatt-login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'logout'})});
      if(res.ok) {notifySession();location.reload();}
    };
    box.append(document.createElement('br'),change);
  }
  let accountChannel;
  try {
    accountChannel=new BroadcastChannel('gatt-account');
    accountChannel.onmessage=()=>{ if(!state.demo && state.data) location.reload(); };
  } catch (_) {}
  function notifySession(){ accountChannel?.postMessage('reload'); }
  window.addEventListener('pageshow',e=>{ if(e.persisted && !state.demo) location.reload(); });
  function boot() {
    var demo = new URLSearchParams(location.search).get('demo') === '1';
    if (demo) {
      state.demo = true;
      DEMO = demoPortfolio(new Date());
      var qt = /[?&]theme=([a-z]+)/.exec(location.search); // ?theme=cream til að forskoða þema
      if (qt) DEMO.account.theme = qt[1];
      // Sýnishornið sýnir „nánari upplýsingar“ (?details=0 slekkur)
      DEMO.account.details = !/[?&]details=0/.test(location.search);
      if (DEMO.account.details) DEMO.buildings.forEach(function (b, bi) { b.equipment = demoEquipment(b); b.teikning = demoTeikning(b, bi); b.bgr = demoBgr(b); });
      DEMO.account.syn = {}; Object.keys(SYN_DEF).forEach(function (k) { DEMO.account.syn[k] = SYN_DEF[k]; });
      demoEignagatt();
      if (window.GattVinnusvaedi) GattVinnusvaedi.demo(DEMO);
      // Samræma viðhaldsáætlun vinnusvæðis við gildandi sýniskoðanir.
      (DEMO.vidhald || []).forEach(function(v){
        var b=DEMO.buildings.find(function(x){return x.id===v.fid;});
        var p=b && b.plans.find(function(x){return x.k===v.kerfi;});
        if(p){v.sidast=p.last;v.naest=p.next;if(v.gildir_til)v.gildir_til=p.next;}
      });
      renderPortal(DEMO); showDemoRibbon(); return;
    }
    // One request, scoped to the requested company. Never render a different active account first.
    fetch(apiUrl(),{credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'}})
      .then(async r=>{
        if(r.status===409) return wrongPortal();
        if(r.status===401){
          if(!SLUG) return showLogin();
          const check=await fetch('/api/gatt-status?c='+encodeURIComponent(SLUG));
          const a=await check.json();
          if(a.theme) document.documentElement.setAttribute('data-theme',a.theme);
          return a.active ? showLogin() : showNotReady(a.name);
        }
        if(!r.ok) throw Error();
        const data=await r.json();
        state.open=!!data.account.open;
        renderPortal(normalize(data));
        if(state.open) showOpenRibbon();
      }).catch(()=>showLogin('Ekki tókst að sækja gögn. Reyndu aftur.'));
  }
  function hledurSyna() {
    if (document.getElementById('gatt-hledur')) return;
    var h = document.createElement('div'); h.id = 'gatt-hledur';
    h.innerHTML = '<div class="gh-plata"><div class="gh-k">Þjónustuvefur</div><div class="gh-t">Sæki gögn félagsins…</div><div class="gh-bar"><i></i></div></div>';
    document.body.appendChild(h);
  }
  function hledurFela() { var h = document.getElementById('gatt-hledur'); if (h) h.remove(); }
  function showNotReady(name) {
    hledurFela();
    $('#login').classList.add('hidden');
    $('#portal').classList.add('hidden');
    if (name) $('#notready-name').textContent = 'Aðgangur fyrir ' + name + ' hefur ekki verið virkjaður enn.';
    $('#notready').classList.remove('hidden');
  }

  /* Map API-svar → sama form og DEMO */
  function normalize(d) {
    var s = d.stats || {};
    var out = {
      account: d.account || {},
      serkjor: d.serkjor || null,   // 26.10.2026: Sérkjör-flipinn (normalize sleppti lyklinum → flipinn var falinn)
      banner_global_url: d.banner_global_url || null,   // 10.11.2026: aðalbanner úr stjórnborði (normalize sleppti lyklinum → vistaður banner birtist aldrei)
      stats: [
        { k: 'Byggingar', v: s.byggingar != null ? String(s.byggingar) : '—' },
        { k: 'Slökkvitæki', v: s.taeki_alls != null ? String(s.taeki_alls) : '—' },
        { k: 'Brunaslöngur', v: s.brunaslongur_alls != null ? String(s.brunaslongur_alls) : '—' },
        { k: 'Brunakerfi', v: s.brunakerfi_stk != null ? String(s.brunakerfi_stk) : '—', s: 'hús' },
        { k: 'Skoðun á tíma', v: s.i_lagi != null ? String(s.i_lagi) : '—', s: 'hús', dark: true },
      ],
      buildings: (d.buildings || []).map(function (b) {
        return { nafn: b.nafn, heimilisfang: b.heimilisfang, eigandi: b.eigandi || null, sl: b.taeki, slo: b.slo, br: !!b.bru_i_thjonustu,
          base_id: b.base_id != null ? Number(b.base_id) : null, greidandi: b.greidandi || '', greidandi_kt: b.greidandi_kt || '',   // 06.11.2026: reikningar eftir greiðanda
          y: yearsFromStatus(b), nt: nextInspText(b), docId: null, stada: b.stada,
          id: b.id, plans: b.plans || [], brunabok: b.brunabok, equipment: Array.isArray(b.equipment) ? b.equipment : null,
          teikning: Array.isArray(b.teikning) ? b.teikning : null, bgr: b.bgr && typeof b.bgr === 'object' ? b.bgr : null,
          eign: b.eign || null, beidni: !!b.beidni,
          // 07.11.2026: húsatölur með heimild á hverjum reit (Ársskoðun ræður) — normalize sleppir
          // öllu sem er ekki talið upp hér, sjá minni project_gatt_reikningar_greidendur_20261106.
          hus: b.hus && typeof b.hus === 'object' ? b.hus : null, bru_lysing: b.bru_lysing || null, prufa: !!b.prufa,
          bru_ein: b.bru_einingar != null && +b.bru_einingar > 0 ? +b.bru_einingar : null, bru_ein_heimild: b.bru_einingar_heimild || null,
          i_thjonustu: b.i_thjonustu, skodun_manudur: b.skodun_manudur, bru_skodun_manudur: b.bru_skodun_manudur,
          uda_i_thjonustu: !!b.uda_i_thjonustu, uda_skodun: b.uda_skodun || null, uda_tidni: b.uda_tidni || 4,
          stigl_i_thjonustu: !!b.stigl_i_thjonustu, stigl_manudur: b.stigl_manudur || null, stigl_skodun: b.stigl_skodun || null,
          ar_slokk: b.ar_slokk || [], ar_bru: b.ar_bru || [], sidasta_ar: b.sidasta_ar, saga: Array.isArray(b.saga) ? b.saga : [],
          kerfi: Array.isArray(b.kerfi) ? b.kerfi : [], flokkun: b.flokkun || null,
          eldvarnabok: Array.isArray(b.eldvarnabok) ? b.eldvarnabok : null };
      }),
      reports: (d.reports || []).map(function (r) {
        return { fid:r.fid, kind:r.tegund, docId: r.docId, dags: r.dags || r.ar, bygging: r.bygging, heimilisfang: r.heimilisfang || '', tegund: TYPE_LABEL[r.tegund] || r.tegund, magn: r.magn, eining: r.eining || (r.tegund === 'brunakerfi' ? 'einingar' : 'tæki'), ar: r.ar, skodun: r.skodun || null, texti: r.texti || null, vidbot: r.vidbot || null };
      }),
      invoices: (d.invoices || []).map(function (i) {
        // 17.11.2026: hlutakreditaður reikningur gildir og stendur — kreditið nefnt í lýsingunni (þjónninn: kreditad_ad_hluta).
        var kh = i.kreditad_ad_hluta, khTxt = kh ? 'Kreditað að hluta: ' + isTala(Math.round(Number(kh.upphaed) || 0)) + ' kr' + (kh.notur && kh.notur.length ? ' (' + kh.notur.join(', ') + ')' : '') : '';
        return { kind:i.tegund, kredit: kh ? Number(kh.upphaed) || 0 : 0, net:i.net, saved:i.saved, docId: i.docId, nr: i.nr, dags: i.dags || i.ar, bygging: i.bygging, lysing: [i.lysing || '', khTxt].filter(Boolean).join(' · '), upphaed: i.upphaed, tegund: INV_TEG[i.tegund] || i.tegund || '', stada: i.stada || null, fid: i.fid != null ? Number(i.fid) : null };
      }),
      // 17.11.2026 (3ea52600): þjónustusamningar — sýndir í Skjöl-sýninni og á eignasíðunni eins og skýrslur.
      samningar: (d.samningar || []).map(function (s) { return { docId: s.docId, dags: s.dags || s.ar, bygging: s.bygging || '', heimilisfang: s.heimilisfang || '' }; }),
      messages: d.messages || [],
      postSaga:(d.erindi||[]).filter(e=>e.saga && e.stada!=='lokid'),
      erindi:(d.erindi||[]).filter(e=>!e.saga || e.stada==='lokid'),
      items: d.items || [],
      checklist: d.checklist || [],
      vidhald: d.vidhald || [],
      eignir_utan: (d.eignir_utan || []).map(function (b) { return { id: b.id, nafn: b.nafn, heimilisfang: b.heimilisfang || '', eign: b.eign || null, base_id: b.base_id != null ? Number(b.base_id) : null, greidandi: b.greidandi || '', greidandi_kt: b.greidandi_kt || '', beidni: !!b.beidni, teikning: Array.isArray(b.teikning) ? b.teikning : null, kerfi: Array.isArray(b.kerfi) ? b.kerfi : [], flokkun: b.flokkun || null }; }),
    };
    afskeyta(out);
    return out;
  }

  // „Reitir - Kringlan" → „Kringlan": félagsforskeytið fer. 26.10.2026 (Agnar: „óþarfi að skrifa Heimaleiga … inn á
  // gáttum"): áður þurftu ALLAR eignir að bera það — með eignum systkinafélaga (Eldsalir, húsfélagið Laugavegi 42) bar
  // engin regla lengur, og „Heimaleiga - " sat á 15 af 18. Nú dugar að meirihlutinn beri forskeytið; eigandanafn
  // missir svigann („S&H Invest ehf. (Heimaleiga - Laugavegur 46)" → „S&H Invest ehf.").
  // (skýrslur/reikningar fá sömu meðferð svo síun eftir eign haldist rétt).
  // 17.11.2026 (lota 10): eign sem ber AÐEINS félagsnafnið („Dæmi ehf" á Dæmigötu 9) sást í eignalistanum
  // undir nafni félagsins sjálfs — ekki hægt að þekkja hana frá hinum. Þá verður gatan heitið („Dæmigata 9"). Aðeins ef
  // nafnið er einkvæmt; skýrslur og reikningar fá sama heiti svo síun eftir eign haldist rétt.
  function gataSemHeiti(o) {
    var alls = (o.buildings || []).concat(o.eignir_utan || []);
    if (alls.length < 2) return;
    var fold = function (x) { return String(x || '').toLowerCase().replace(/[^a-z0-9áðéíóúýþæö]+/g, ' ').trim(); };
    var felag = fold(o.account && o.account.name);
    if (!felag) return;
    alls.forEach(function (b) {
      if (fold(b.nafn) !== felag || !b.heimilisfang) return;
      if (alls.filter(function (x) { return x.nafn === b.nafn; }).length !== 1) return;
      var gata = String(b.heimilisfang).split(',')[0].replace(/\s+\d{3}\s+\D+$/, '').trim();
      if (!gata) return;
      var gamalt = b.nafn; b.nafn = gata;
      (o.reports || []).forEach(function (r) { if (r.bygging === gamalt) r.bygging = gata; });
      (o.invoices || []).concat(o.samningar || []).forEach(function (r) { if (r.bygging === gamalt) r.bygging = gata; });
    });
    // Forskeyti sem ER nafn félagsins sjálfs („Dæmi - Prófgata" hjá „Dæmi ehf") fer alltaf af — líka þegar meirihluta-
    // reglan í afskeyta() á ekki við (rekstrarfélag þar sem eignir systkinafélaga bera önnur nöfn). Aðeins einkvæm útkoma.
    alls.forEach(function (b) {
      var n = String(b.nafn || ''), i = n.indexOf(' - ');
      if (i < 1) return;
      var fyrir = fold(n.slice(0, i)), eftir = n.slice(i + 3).trim();
      if (!fyrir || !eftir || felag.indexOf(fyrir) !== 0) return;
      if (alls.some(function (x) { return x !== b && x.nafn === eftir; })) return;
      b.felag = n.slice(0, i).trim();   // 30.11.2026: heiti félagsins á staðnum — efri línan í eignalistanum
      b.nafn = eftir;
      (o.reports || []).forEach(function (r) { if (r.bygging === n) r.bygging = eftir; });
      (o.invoices || []).concat(o.samningar || []).forEach(function (r) { if (r.bygging === n) r.bygging = eftir; });
    });
  }
  function afskeyta(o) {
    gataSemHeiti(o);
    var alls = (o.buildings || []).concat(o.eignir_utan || []);
    var nofn = alls.map(function (b) { return b.nafn || ''; });
    var cnt = {}, pre = null, best = 0;
    nofn.forEach(function (n) { var i = n.indexOf(' - '); if (i > 0) { var p = n.slice(0, i + 3); cnt[p] = (cnt[p] || 0) + 1; } });
    Object.keys(cnt).forEach(function (p) { if (cnt[p] > best) { best = cnt[p]; pre = p; } });
    alls.forEach(function (b) { if (b.eigandi) b.eigandi = String(b.eigandi).replace(/\s*\([^)]*\)\s*$/, '').trim(); });
    if (!pre || best * 2 < nofn.length) return;
    function kl(x) { return (x && String(x).indexOf(pre) === 0) ? String(x).slice(pre.length) : x; }
    /* 30.11.2026 (Agnar: „Can you have it say Nesdekk and then address below Fiskislóð 41 … then Bílabúð Benna og
       Krókháls 9"): forskeytið sem er klippt af er HEITI FÉLAGSINS á staðnum, og það á að standa sem efri línan í
       eignalistanum. Það er geymt hér í b.felag; b.nafn helst óbreytt (stutta staðarheitið) því skýrslur, reikningar
       og síurnar eru lyklaðar á það. */
    alls.forEach(function (b) { if (!b.felag && b.nafn && String(b.nafn).indexOf(pre) === 0) b.felag = pre.slice(0, -3).trim(); });
    alls.forEach(function (b) { b.nafn = kl(b.nafn); });
    (o.reports || []).forEach(function (r) { r.bygging = kl(r.bygging); });
    (o.invoices || []).concat(o.samningar || []).forEach(function (r) { r.bygging = kl(r.bygging); });
  }
  var EKKI_SKRAD = 'ekki skráð';   // 17.11.2026: sama orðalag alls staðar þar sem gögn vantar (ekki 0, ekki autt)
  var MONTHS_IS = ['janúar', 'febrúar', 'mars', 'apríl', 'maí', 'júní', 'júlí', 'ágúst', 'september', 'október', 'nóvember', 'desember'];
  function lastDocYear(arr) {
    var m = 0;
    (arr || []).forEach(function (y) { var n = Number(y); if (n > m) m = n; });
    return m || null;
  }
  // 22.10.2026: SÍÐASTA skoðun (mánuður-ár, t.d. 08-25) — mánuðurinn úr skýrslunni, árið úr nýjustu skýrslu hvorrar þjónustu.
  // Mánuður skoðunar sem MM/ÁÁÁÁ alls staðar (23.10.2026: „Hafa allt í sama stíl. dagsetningu ofl." — áður 08-26 á einum stað, 01/09/2025 á öðrum)
  function sagaMerki(m) { var p = String(m).split('-'); return p[1] + '/' + p[0]; }
  function skManTxt(r) { if (r.skodun) return sagaMerki(r.skodun); var m = /^(\d{4})-(\d{2})/.exec(String(r.dags || '')); return m ? m[2] + '/' + m[1] : String(r.ar || r.dags || ''); }
  function sagaTxt(m) { var p = String(m).split('-'), n = MONTHS_IS[Number(p[1]) - 1] || ''; return n.charAt(0).toUpperCase() + n.slice(1) + ' ' + p[0]; }
  function sagaMilli(a, b) { var x = String(a).split('-'), y = String(b).split('-'); return (Number(y[0]) - Number(x[0])) * 12 + (Number(y[1]) - Number(x[1])); }
  // Skoðanasaga eignar: hver skoðun, mánuður-ár úr skýrslunni, og bilið frá næstu skoðun á undan.
  function skodanasagaHtml(b, medSkjol) {
    var Ls = b.saga || [];
    if (!Ls.length) return '';
    var rows = Ls.map(function (e, i) {
      var prev = null;
      for (var j = i + 1; j < Ls.length; j++) if (Ls[j].t === e.t) { prev = Ls[j]; break; }
      var gap = prev ? sagaMilli(prev.m, e.m) : null;
      return '<div class="drow"><span class="dd">' + esc(sagaMerki(e.m)) + '</span><span class="grow">' + esc(sagaTxt(e.m)) + ' · ' + (SAGA_LABEL[e.t] || 'Slökkvitæki') +
        (gap != null ? ' <span class="dim">· ' + gap + ' mán. frá skoðuninni á undan</span>' : '') + '</span>' + (medSkjol ? docLink('PDF', e.docId) : '') + '</div>' + (e.x ? '<div class="sg-x">' + esc(e.x) + '</div>' : '');
    }).join('');
    return '<section class="dsec"><h4>Skoðanasaga <span class="cnt">' + tala(Ls.length, 'skoðun', 'skoðanir') + '</span></h4><div class="dpanel">' + rows + '</div>' +
      '<p class="dim" style="font-size:12px;margin:8px 2px 0">Mánuðirnir eru þeir sem koma fram í skýrslunum sjálfum.</p></section>';
  }
  function sidastaSkodunLinur(b) {
    if (b.services?.length) return b.services.map(s=>[s.name,s.last?GattPlan.fmt(s.last):'—']);
    var out = [];
    function add(lbl, month, yr) {
      month = Number(month); yr = Number(yr);
      if (!(month >= 1 && month <= 12) || !yr) return;
      out.push([lbl, (month < 10 ? '0' : '') + month + '/' + yr]);
    }
    var sg = b.saga || [], sgS = null, sgB = null;
    sg.forEach(function (e) { if (e.t === 'slokk' && !sgS) sgS = e; if (e.t === 'bru' && !sgB) sgB = e; });
    if (sgS) out.push(['Tæki', sagaMerki(sgS.m)]);
    else if (b.i_thjonustu !== false) add('Tæki', b.skodun_manudur, lastDocYear(b.ar_slokk) || b.sidasta_ar);
    if (sgB) out.push(['Kerfi', sagaMerki(sgB.m)]);
    else if (b.br) add('Kerfi', b.bru_skodun_manudur, lastDocYear(b.ar_bru));
    // 17.11.2026 (lota 10): brunakerfi í þjónustu en engin skoðun skráð → „ekki skráð", ekki autt.
    if (b.br && !out.some(function (x) { return x[0] === 'Kerfi'; })) out.push(['Kerfi', EKKI_SKRAD]);
    // 29.11.2026 (Agnar): vatnsúðakerfi í þjónustu — síðasta skoðun úr úðakerfisskýrslu eða reikningi (MM/ÁÁÁÁ), annars „ekki skráð".
    if (b.uda_i_thjonustu) {
      var um = b.uda_skodun ? /^(\d{4})-(\d{2})$/.exec(String(b.uda_skodun)) : null;
      if (um) add('Úðakerfi', +um[2], +um[1]); else out.push(['Úðakerfi', EKKI_SKRAD]);
    }
    // 30.11.2026 (Agnar): stigleiðsla í þjónustu — síðasta yfirferð (MM/ÁÁÁÁ) úr þjónustustöðunni, annars „ekki skráð".
    if (b.stigl_i_thjonustu) {
      var sm = b.stigl_skodun ? /^(\d{4})-(\d{2})$/.exec(String(b.stigl_skodun)) : null;
      if (sm) add('Stigleiðsla', +sm[2], +sm[1]); else out.push(['Stigleiðsla', EKKI_SKRAD]);
    }
    return out;
  }
  // Tvær línur þegar húsið er í báðum þjónustum — slökk og brunakerfi ráða
  // hvor sinni dagsetningu. Aldrei eitt „næsta skoðun" fyrir báðar.
  function nextInspText(b) {
    var lines = [];
    function line(lbl, month, last) {
      if (!month || month < 1 || month > 12) return;
      var yr = last ? (Number(last) + 1) : null;
      // 26.10.2026 (Agnar: „samræma format dagsetninga"): sama MM/ÁÁÁÁ-snið og Síðasta skoðun — áður „september 2027" við hlið „09/2026"
      lines.push(lbl + ': ' + (yr ? (month < 10 ? '0' : '') + month + '/' + yr : MONTHS_IS[month - 1]));
    }
    if (b.i_thjonustu !== false) line('Tæki', b.skodun_manudur, lastDocYear(b.ar_slokk) || b.sidasta_ar);
    if (b.bru_i_thjonustu) {
      var n0 = lines.length; line('Kerfi', b.bru_skodun_manudur, lastDocYear(b.ar_bru));
      if (lines.length === n0) lines.push('Kerfi: ' + EKKI_SKRAD);   // 17.11.2026: í þjónustu en enginn skoðunarmánuður skráður
    }
    if (b.uda_i_thjonustu) lines.push('Úðakerfi: ' + (b.uda_tidni || 4) + '×/ári');   // 29.11.2026: tíðni (4× á ári), ekki fastur mánuður
    if (b.stigl_i_thjonustu) {   // 30.11.2026: árleg yfirferð í skráðum mánuði; ár aðeins þegar fyrri yfirferð er til
      var n1 = lines.length, sAr = b.stigl_skodun ? Number(String(b.stigl_skodun).slice(0, 4)) : null;
      line('Stigleiðsla', b.stigl_manudur, sAr);
      if (lines.length === n1) lines.push('Stigleiðsla: ' + EKKI_SKRAD);
    }
    return lines.join('|');
  }

  function yearsFromStatus(b) {
    // Hvert ár sýnir tvö merki: [slökkvitæki, brunakerfi].
    // AÐEINS ár þar sem raunverulegt skjal er til á ÞESSU fyrirtaeki_id.
    // Aldrei fylla slökk áfram frá sidasta_ar.
    var sl = {}; (b.ar_slokk || []).forEach(function (y) { sl[String(y)] = 1; });
    var bru = {}; (b.ar_bru || []).forEach(function (y) { bru[String(y)] = 1; });
    return Ar.kassar().map(function (y) {   // sami gluggi og inspectionYears les
      return [sl[y] ? 'ok' : 'no', bru[y] ? 'ok' : 'no'];
    });
  }

  /* ── LOGIN ── */
  function showLogin(msg) {
    hledurFela();
    $('#portal').classList.add('hidden');
    $('#notready').classList.add('hidden');
    $('#login').classList.remove('hidden');
    if (msg) $('#lerr').textContent = msg;
    initGoogleLogin();
  }
  // The password path remains usable even when GIS or its configuration is unavailable.
  var pendingGoogle = null, googleStarted = false, googleDeadline = 0;
  var loginBusy = false;
  function loginRequest(body) {
    return fetch('/api/gatt-login', {
      method:'POST', credentials:'same-origin',
      headers:{'Content-Type':'application/json', 'X-Gatt-Google':'1'},
      body:JSON.stringify(body)
    }).then(function (r) {
      return r.json().then(function (j) { return {ok:r.ok, j:j}; });
    });
  }

  function initGoogleLogin() {
    if (googleStarted || window.self !== window.top) return;
    googleStarted = true;
    loginRequest({action:'google-init'}).then(function (res) {
      if (!res.ok || !res.j.enabled) return;
      googleDeadline = Date.now()+590000;
      var sdk = document.createElement('script');
      sdk.src = 'https://accounts.google.com/gsi/client';
      sdk.async = true;
      sdk.onload = function () {
        var gis = window.google && window.google.accounts && window.google.accounts.id;
        if (!gis || $('#login').classList.contains('hidden')) return;
        gis.initialize({
          client_id:res.j.clientId, nonce:res.j.nonce, auto_select:false,
          callback:function (answer) {
            if (!answer.credential || loginBusy || $('#loginForm').classList.contains('hidden') ||
                $('#login').classList.contains('hidden')) return;
            if (Date.now() > googleDeadline) return expiredGoogle();
            sendLogin({action:'google',credential:answer.credential,slug:SLUG});
          }
        });
        var box = $('#lg-google-button');
        var width = Math.min(400,Math.max(200,$('#loginForm').clientWidth || 280));
        gis.renderButton(box, {type:'standard',theme:'outline',size:'large',shape:'rectangular',
          text:'signin_with',locale:'is',width:width});
        $('#lg-google').hidden = false;
      };
      document.head.appendChild(sdk);
    }).catch(function () { /* no change to password login */ });
  }

  function cancelGoogleLink() {
    if (!pendingGoogle) return;
    $('#email').readOnly = false;
    $('#email').value = pendingGoogle.previous;
    $('#password').value = '';
    $('#lg-google-link').hidden = true;
    $('#loginForm').classList.remove('linking');
    $('.lp-login-submit').lastChild.textContent = 'Innskrá';
    $('#lerr').textContent = '';
    pendingGoogle = null;
  }
  $('#lg-google-cancel').addEventListener('click', cancelGoogleLink);

  function expiredGoogle() {
    cancelGoogleLink();
    $('#lg-google').hidden = true;
    $('#lerr').textContent = 'Endurhlaða þarf síðuna til að nota Google. Þú getur líka skráð þig inn með lykilorði.';
    var reload = document.createElement('a');
    reload.href = location.href;
    reload.textContent = ' Endurhlaða';
    reload.addEventListener('click', function(e) { e.preventDefault(); location.reload(); });
    $('#lerr').appendChild(reload);
  }

  function sendLogin(payload) {
    if (loginBusy) return;
    loginBusy = true;
    $('#loginForm').setAttribute('aria-busy','true');
    $('#lerr').textContent = '';
    loginRequest(payload).then(function (res) {
      if (res.ok && res.j.ok) {
        cancelGoogleLink();
        $('#password').value = '';
        notifySession();
        $('#login').classList.add('hidden');
        boot();
      } else if (res.ok && res.j.needsPassword && payload.action === 'google') {
        if ($('#loginForm').classList.contains('hidden')) return;
        pendingGoogle = {credential:payload.credential,previous:$('#email').value};
        $('#email').value = res.j.email;
        $('#email').readOnly = true;
        $('#password').value = '';
        $('#lg-google-link').hidden = false;
        $('#loginForm').classList.add('linking');
        $('.lp-login-submit').lastChild.textContent = 'Tengja og skrá inn';
        $('#password').focus();
      } else if (res.j.restart) {
        expiredGoogle();
      } else {
        if (res.j.unavailable) cancelGoogleLink();
        $('#lerr').textContent = res.j.error || 'Rangt netfang eða lykilorð';
      }
    }).catch(function () {
      $('#lerr').textContent = 'Villa við innskráningu. Reyndu aftur.';
    }).finally(function () {
      loginBusy = false;
      $('#loginForm').removeAttribute('aria-busy');
    });
  }
  $('#loginForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var password = $('#password').value;
    if (pendingGoogle) {
      if (Date.now() > googleDeadline) return expiredGoogle();
      if (!password) { $('#lerr').textContent = 'Sláðu inn lykilorð þjónustugáttarinnar.'; return; }
      sendLogin({action:'google',link:true,credential:pendingGoogle.credential,password:password,slug:SLUG});
    } else {
      sendLogin({email:$('#email').value,password:password,slug:SLUG});
    }
  });

  /* ── Nýskráning = beiðni um aðgang (08.11.2026): stofnar mál á Þjónustuborði, aldrei reikning ── */
  (function () {
    var login = $('#login'), card = $('#lcard');
    if (!login || !card) return;
    var BG = ['bh', 'himinn', 'nott', 'sol', 'eldur', 'ljos', 'teikn'];
    try {
      var bg = new URLSearchParams(location.search).get('bg');
      if (bg && BG.indexOf(bg) >= 0) login.setAttribute('data-bg', bg);
    } catch (_) {}
    function flipi(reg, ok) {
      if (reg && pendingGoogle) cancelGoogleLink();
      $('#loginForm').classList.toggle('hidden', reg || ok);
      $('#regForm').classList.toggle('hidden', !reg || ok);
      $('#rg-ok').classList.toggle('hidden', !ok);
      $('.lg-tabs').classList.toggle('hidden', ok);
      $('#lg-t-in').setAttribute('aria-selected', String(!reg));
      $('#lg-t-reg').setAttribute('aria-selected', String(reg));
    }
    $('#lg-t-in').addEventListener('click', function () { flipi(false, false); });
    $('#lg-t-reg').addEventListener('click', function () { flipi(true, false); });
    $('#rg-back').addEventListener('click', function () { flipi(false, false); });
    $('#lg-go-tilbod').addEventListener('click', function () { flipi(true, false); card.scrollIntoView({ behavior: 'smooth', block: 'start' }); var s = $('#rg-skil'); if (s) s.focus({ preventScroll: true }); });
    $('#regForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var err = $('#rg-err'), btn = $('#rg-btn');
      err.textContent = '';
      var body = { nafn: $('#rg-nafn').value, netfang: $('#rg-mail').value, fyrirtaeki: $('#rg-felag').value, kt: $('#rg-kt').value, skilabod: $('#rg-skil').value, simi: $('#rg-simi').value, vefur: $('#rg-vefur').value };
      btn.disabled = true;
      fetch('/api/gatt-adgangur', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (res) {
          btn.disabled = false;
          if (res.ok && res.j.ok) { $('#regForm').reset(); flipi(true, true); }
          else err.textContent = res.j.error || 'Beiðnin fór ekki í gegn. Reyndu aftur.';
        })
        .catch(function () { btn.disabled = false; err.textContent = 'Villa við sendingu. Reyndu aftur.'; });
    });
  })();

  /* ── PORTAL ── */
  function renderPortal(data) {
    data.buildings.forEach(b=>{
      b.services=GattPlan.services(b);
      if(b.services.length) b.nt=b.services.map(s=>s.name+': '+(s.next?GattPlan.fmt(s.next):s.state==='start'?'Að hefjast':'Vantar gögn')).join('|');
    });
    state.data = data;
    hledurFela();
    document.documentElement.setAttribute('data-theme', (data.account && data.account.theme) || 'blar');
    $('#login').classList.add('hidden');
    $('#portal').classList.remove('hidden');
    var lo = $('#logoutBtn'); if (lo) lo.style.display = state.open ? 'none' : '';  // ekkert að útskrá í opnum ham
    var ab = $('#adgBtn'); if (ab) ab.classList.toggle('hidden', !!state.open || !!(data.account && data.account.notandi && data.account.notandi.staff));
    var d = new Date();
    var today = ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear();
    $('#yf-kicker').textContent = 'Staða brunavarna · gögn sótt ' + today;
    if (data.account && data.account.name) $('#htag').innerHTML = 'Þjónustuvefur · <b>' + esc(data.account.name) + '</b>';
    const okCount=data.buildings.filter(b=>GattPlan.status(b.services)==='ok').length;
    if(data.stats[4]) data.stats[4]={k:'Eignir í skilum',v:okCount+' / '+data.buildings.length,dark:true};
    renderCards(data.stats);
    $('#v-yfirlit h2.page').textContent=data.account.name || 'Yfirlit';
    try { renderProfill(data); } catch (e) { var pf = $('#yf-profill'); if (pf) pf.hidden = true; }
    renderYfirlit(data.buildings);
    GattOverview.bar(data,synOf());
    GattOverview.preflight(data,synOf(),contextQuery);
    const calendarOn=synOf().dagatal!==false;
    document.querySelector('nav .tab[data-view=dagatal]').classList.toggle('hidden',!calendarOn);
    $('#v-yfirlit').classList.toggle('dt-off',!calendarOn);
    const score=$('#gs-totals .dt-score');if(score)score.disabled=!calendarOn;
    if(calendarOn)GattCalendar.mount(data,GattPlan,svgIc,imgW,gataTxt);
    else $('#dt-root').replaceChildren();
    // 26.10.2026: djúptenging ?eign=<fyrirtaeki.id> úr fyrirtækjasíðu appsins (486) — opnar eignasíðuna beint
    try {
      var eignQ = parseInt(new URLSearchParams(location.search).get('eign'), 10);
      if (eignQ && !state._eignOpnad) {
        state._eignOpnad = true;
        var bi0 = (data.buildings || []).findIndex(function (b) { return Number(b.id) === eignQ; });
        var ui0 = (data.eignir_utan || []).findIndex(function (b) { return Number(b.id) === eignQ; });
        setTimeout(function () { if (bi0 > -1) openDrawer(bi0); else if (ui0 > -1) openUtan(ui0); }, 250);
      }
    } catch (_) {}
    renderChips('#sk-chips', data.reports, renderSkyrslur);
    renderChips('#re-chips', data.invoices, renderReikningar);
    renderSkyrslur('');
    renderReikningar('');
    renderEignasafn();
    renderYfTools();
    renderEgYfir();
    renderEldvarnabok();
    if (window.GattVinnusvaedi) GattVinnusvaedi.render();
    renderMessages(data.messages);
    renderSerkjor();
    wireNav();
    // 27.10.2026: ?flipi=<view> opnar flipa beint (bæklingur, póstar, skjámyndir) — aðeins sýnilega flipa
    try {
      var fl = new URLSearchParams(location.search).get('flipi');
      if (fl && VIEWS.indexOf(fl) > -1 && !state._flipiOpnad) { state._flipiOpnad = true; var ft = document.querySelector('nav .tab[data-view="' + fl + '"]'); if (ft && !ft.classList.contains('hidden')) ft.click(); }
    } catch (_) {}
    // Fyrsta innskráning með bráðabirgðalykilorði (stillingar.brabirgda) → notandinn velur sitt eigið strax
    if (!state.open && data.account && data.account.stillingar && data.account.stillingar.brabirgda && !state._adOpnad) { state._adOpnad = true; setTimeout(function () { openAdgangur(true); }, 600); }
  }

  /* ══ SÉRKJÖR 26.10.2026 (Agnar: „tab/page um sérkjör … fullt verð með vsk, fullt án vsk, afsláttarkjör og verð án vsk, og hvað
     slökkvitækin koma út … og panta með beiðni þaðan") — línurnar koma tilbúnar úr gatt.cjs (serkjor.lidir); karfan sendir
     pöntunina sem erindi (kind pontun) um sömu leið og önnur erindi, svo hún birtist undir Erindi og á Þjónustuborðinu. */
  var karfa = [];
  function kjSyn() { return !!(synOf().serkjor && state.data && state.data.serkjor && state.data.serkjor.lidir && state.data.serkjor.lidir.length); }
  var kjAllar = false;   // „Sýna allar stærðir og gerðir" — annars aðeins fulltrúalínurnar (adal)
  function kjPct(l) { var p = l.fullt_an ? (1 - l.verd_an / l.fullt_an) * 100 : 0; return p > 0.05 ? p.toFixed(1).replace('.', ',') + '%' : '0%'; }
  function kjRow(l) {
    var p = kjPct(l), pct = p !== '0%' ? '<span class="pct on">−' + p + '</span>' : '<span class="pct">0%</span>';
    var panta = l.flokkur === 'taeki';   // 26.10.2026 (Agnar): Panta aðeins á nýjum tækjum, ekki á þjónustulínunum
    return '<tr' + (l.adal ? '' : ' class="kj-auka"') + '><td><span class="bname" style="font-size:16px">' + esc(l.heiti) + '</span></td>' +
      '<td class="r num dim">' + esc(fmtKr(l.fullt_med)) + '</td><td class="r num">' + esc(fmtKr(l.fullt_an)) + '</td>' +
      '<td class="r">' + pct + '</td>' +
      '<td class="r num verd">' + esc(fmtKr(l.verd_an)) + (l.fullt_an>l.verd_an?'<small class="gs-save">Sparnaður '+esc(fmtKr(l.fullt_an-l.verd_an))+'</small>':'')+'</td>' +
      '<td class="r">' + (panta ? '<button type="button" class="pdf" data-kj-panta="' + l.vara_id + '" title="Bæta í pöntun — smelltu aftur til að taka úr">Panta</button>' : '') + '</td></tr>';
  }
  function kjLead(s) {
    if(s.fraHop){
      $('#kj-lead-thj').textContent='Verð miðast við afsláttarhóp félagsins. Sjáið verð fyrir hverja stærð og tegund hér að neðan.';
      $('#kj-lead-taeki').textContent='Veldu tæki til að sjá kostnað og sparnað miðað við verðskrá.';
      return;
    }
    var L = s.lidir, nafn = ((state.data.account && state.data.account.name) || 'Félagið').replace(/\s+(ehf\.?|hf\.?|slf\.?)$/i, '');
    // 26.10.2026: samningur sem gefur FLATAN afslátt (Steypustöðin, 25% af öllum einingarverðum)
    // merkir línurnar `afslattur`, ekki `samningsverd`. Leitin að `samningsverd` einu fann þá ekkert
    // og spjaldið sagði „Þjónustan er á verðskrárverði" beint ofan á töflu sem sýndi −25% á hverri
    // línu. Hér er spurt hvort liðurinn beri YFIRLEITT sérkjör — verðið kemur úr línunni sjálfri.
    var kjarni = function (f) { return L.filter(function (l) { return l.flokkur === f && l.kjor !== 'listaverd'; })[0]; };
    var yf = kjarni('yfirferd'), hl = kjarni('hledsla'), sl = kjarni('slanga');
    var thj;
    if (s.pct) {
      // Flatur afsláttur hefur EKKERT eitt verð: hver stærð á sitt listaverð. Að taka fyrsta
      // liðinn og segja „yfirferð kostar X" nefndi ódýrustu stærðina sem verð allra (mælt:
      // 2.177 kr. þótt taflan sýndi 2.363 / 2.540 / 2.453). Prósentan er það sem er satt um allt.
      thj = esc(nafn) + ' fær <b>' + esc(String(s.pct).replace('.', ',')) + '% afslátt af verðskrárverði</b> allrar þjónustu'
          + (sl ? ' — yfirferðar, hleðslu og brunaslangna' : '') + '. Verð hvers liðar er í töflunni hér fyrir neðan.';
    } else {
      var t = [];
      if (yf) t.push('Yfirferð slökkvitækis kostar <b>' + esc(fmtKr(yf.verd_an)) + '</b> án vsk');
      if (hl) t.push((yf ? 'og hleðsla ' : 'Hleðsla kostar ') + '<b>' + esc(fmtKr(hl.verd_an)) + '</b> án vsk');
      thj = t.length ? t.join(' ') + ', á hvert tæki.' : 'Þjónustan er á verðskrárverði.';
      if (sl) thj += ' Yfirferð brunaslöngu <b>' + esc(fmtKr(sl.verd_an)) + '</b> án vsk.';
    }
    $('#kj-lead-thj').innerHTML = thj;
    $('#kj-lead-taeki').innerHTML = s.ny_taeki_pct ? esc(nafn) + ' fær <b>' + esc(String(s.ny_taeki_pct).replace('.', ',')) + '% afslátt af verðskrárverði</b> allra nýrra slökkvitækja.' : 'Ný slökkvitæki eru á verðskrárverði.';
  }
  function renderSerkjor() {
    var tab = document.querySelector('nav .tab[data-view="serkjor"]'); if (tab) tab.classList.toggle('hidden', !kjSyn());
    if (!kjSyn()) return;
    var s = state.data.serkjor, L = s.lidir;
    $('#kj-intro').textContent = s.heimild || '';
    kjLead(s);
    var thj = L.filter(function (l) { return l.flokkur !== 'taeki' && (kjAllar || l.adal); });
    $('#kj-thj').innerHTML = thj.map(kjRow).join('') || '<tr><td colspan="6" class="empty">Engin þjónustuverð skráð</td></tr>';
    var auka = L.filter(function (l) { return l.flokkur !== 'taeki' && !l.adal; }).length;
    var meira = $('#kj-meira'); if (meira) { meira.classList.toggle('hidden', !auka); meira.textContent = kjAllar ? 'Sýna aðeins helstu línur' : 'Sýna allar stærðir og gerðir (' + auka + ' til viðbótar)'; }
    $('#kj-taeki').innerHTML = L.filter(function (l) { return l.flokkur === 'taeki'; }).map(kjRow).join('') || '<tr><td colspan="6" class="empty">Engin tæki skráð</td></tr>';
    $('#kj-fot').textContent = (s.ath ? s.ath + ' ' : '') + 'Verð í íslenskum krónum, virðisaukaskattur 24 %. „Listaverð" merkir lið án sérkjara. Pöntun af þessari síðu berst okkur sem erindi; við staðfestum verð og afhendingu áður en reikningur er gerður.';
    $('#kj-eign').innerHTML = '<option value="">Eign — veldu (valfrjálst)</option>' + (state.data.buildings || []).map(function (b) { return '<option value="' + b.id + '">' + esc(b.nafn) + '</option>'; }).join('');
    renderKarfa();
  }
  function kjLidur(id) { var L = (state.data && state.data.serkjor && state.data.serkjor.lidir) || []; for (var i = 0; i < L.length; i++) if (String(L[i].vara_id) === String(id)) return L[i]; return null; }
  function renderKarfa() {
    var box = $('#kj-karfa'); if (!box) return;
    box.classList.toggle('hidden', !karfa.length);
    document.querySelectorAll('[data-kj-panta]').forEach(function (b) {
      var inn = karfa.some(function (k) { return String(k.vara_id) === b.getAttribute('data-kj-panta'); });
      b.classList.toggle('on', inn); b.textContent = inn ? '✓ Í pöntun' : 'Panta'; b.title = inn ? 'Smelltu til að taka úr pöntun' : 'Bæta í pöntun';
    });
    if (!karfa.length) return;
    $('#kj-linur').innerHTML = karfa.map(function (k, i) {
      return '<div class="kj-lina"><span class="n">' + esc(k.heiti) + '</span><span class="v">' + esc(fmtKr(k.verd_an)) + ' án vsk</span>' +
        '<input type="number" min="1" max="99" value="' + k.magn + '" data-kj-magn="' + i + '" aria-label="Magn">' +
        '<button type="button" class="x" data-kj-fjar="' + i + '" aria-label="Taka úr pöntun">×</button></div>';
    }).join('');
    var an = 0, medv = 0; karfa.forEach(function (k) { an += k.verd_an * k.magn; medv += k.verd_med * k.magn; });
    const saved=karfa.reduce((v,k)=>v+Math.max(0,(kjLidur(k.vara_id)?.fullt_an||0)-k.verd_an)*k.magn,0);
    $('#kj-samtals').textContent = 'Samtals ' + fmtKr(an) + ' án vsk · ' + fmtKr(medv) + ' m/vsk'+(saved?' · Sparnaður '+fmtKr(saved)+' án vsk':'');
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-kj-panta],[data-kj-fjar],#kj-senda,#kj-meira'); if (!a) return;
    e.preventDefault();
    if (a.id === 'kj-meira') { kjAllar = !kjAllar; renderSerkjor(); return; }
    if (a.hasAttribute('data-kj-panta')) {
      var l = kjLidur(a.getAttribute('data-kj-panta')); if (!l) return;
      // Rofi (26.10.2026, Agnar: „þetta festist og ég losna ekki við það"): annar smellur tekur línuna úr pöntuninni; magn er stillt í körfunni
      var ix = karfa.findIndex(function (k) { return k.vara_id === l.vara_id; });
      if (ix > -1) { karfa.splice(ix, 1); renderKarfa(); toast('Tekið úr pöntun'); return; }
      karfa.push({ vara_id: l.vara_id, heiti: l.heiti, verd_an: l.verd_an, verd_med: l.verd_med, magn: 1 });
      renderKarfa(); toast('Bætt í pöntun — magn og eign neðst á síðunni'); return;
    }
    if (a.hasAttribute('data-kj-fjar')) { karfa.splice(Number(a.getAttribute('data-kj-fjar')), 1); renderKarfa(); return; }
    if (a.id === 'kj-senda') sendaPontun();
  });
  document.addEventListener('change', function (e) {
    var inp = e.target.closest && e.target.closest('[data-kj-magn]'); if (!inp) return;
    var i = Number(inp.getAttribute('data-kj-magn')), m = Math.max(1, Math.min(99, parseInt(inp.value, 10) || 1));
    if (karfa[i]) { karfa[i].magn = m; renderKarfa(); }
  });
  function sendaPontun() {
    if (!karfa.length) return;
    var b = bldgById($('#kj-eign').value), ath = $('#kj-text').value.trim(), an = 0, medv = 0, n = 0;
    var linur = karfa.map(function (k) { an += k.verd_an * k.magn; medv += k.verd_med * k.magn; n += k.magn; return k.magn + ' × ' + k.heiti + ' — ' + fmtKr(k.verd_an * k.magn) + ' án vsk (' + fmtKr(k.verd_med * k.magn) + ' m/vsk)'; });
    var text = 'Pöntun' + (b ? ' — ' + b.nafn + (b.heimilisfang ? ' (' + b.heimilisfang + ')' : '') : '') + '\nVörur:\n• ' + linur.join('\n• ') + '\nSamtals ' + fmtKr(an) + ' án vsk · ' + fmtKr(medv) + ' m/vsk' + (ath ? '\n\n' + ath : '');
    var btn = $('#kj-senda'); btn.disabled = true;
    sendErindi(text, 'pontun', b ? b.id : null, { titill: n + (n === 1 ? ' tæki' : ' tæki') + ' · ' + fmtKr(an) + ' án vsk', lysing: linur.join('; ') }).then(function (ok) {
      btn.disabled = false;
      if (ok) { karfa = []; $('#kj-text').value = ''; renderKarfa(); toast(KIND_TOAST.pontun); }
      else toast('Sending mistókst — reyndu aftur');
    });
  }

  /* ══ AÐGANGUR 27.10.2026 — lykilorð og netfang notandans (POST action 'adgangur') ══ */
  function openAdgangur(fyrsta) {
    if (state.demo) return;
    var a = (state.data && state.data.account) || {};
    $('#ad-kick').textContent = fyrsta ? 'Fyrsta innskráning' : 'Aðgangur';
    $('#ad-sub').textContent = fyrsta ? 'Veldu þitt eigið lykilorð og staðfestu netfangið sem þú skráir þig inn með.' : 'Breyttu lykilorði eða netfangi aðgangsins.';
    $('#ad-email').value = a.netfang || '';
    $('#ad-pw1').value = ''; $('#ad-pw2').value = '';
    $('#ad-err').textContent = 'Breytingin tekur gildi strax við næstu innskráningu.';
    $('#ad-modal').classList.remove('hidden'); document.body.style.overflow = 'hidden';
    setTimeout(function () { $(fyrsta ? '#ad-pw1' : '#ad-email').focus(); }, 40);
  }
  function closeAdgangur() {
    $('#ad-modal').classList.add('hidden');
    if ($('#drawer').classList.contains('hidden') && $('#er-modal').classList.contains('hidden')) document.body.style.overflow = '';
  }
  $('#adgBtn').onclick = function () { openAdgangur(false); };
  $('#ad-close').onclick = closeAdgangur;
  $('#ad-modal').addEventListener('mousedown', function (e) { if (e.target === this) closeAdgangur(); });
  $('#ad-form').onsubmit = function (e) {
    e.preventDefault();
    if (state.demo) return;
    var netfang = $('#ad-email').value.trim(), p1 = $('#ad-pw1').value, p2 = $('#ad-pw2').value, err = $('#ad-err');
    if (p1 && p1.length < 8) { err.textContent = 'Lykilorðið þarf að vera minnst 8 stafir.'; return; }
    if (p1 !== p2) { err.textContent = 'Lykilorðin eru ekki eins.'; return; }
    if (!p1 && !netfang) { err.textContent = 'Skrifaðu nýtt lykilorð eða netfang.'; return; }
    var btn = $('#ad-save'); btn.disabled = true;
    fetch(apiUrl(), { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'adgangur', netfang: netfang, nytt_lykilord: p1 }) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        btn.disabled = false;
        if (!res.ok) { err.textContent = (res.j && res.j.error) || 'Vistun mistókst'; return; }
        if (state.data && state.data.account) { state.data.account.netfang = res.j.email || netfang; if (state.data.account.stillingar) delete state.data.account.stillingar.brabirgda; }
        closeAdgangur(); toast(p1 ? 'Lykilorðið er vistað' : 'Netfangið er vistað');
      })
      .catch(function () { btn.disabled = false; err.textContent = 'Sending mistókst — reyndu aftur'; });
  };

  function renderMessages(msgs) {
    msgs = msgs || [];
    var box = $('#msg-thread');
    if (!msgs.length) { box.innerHTML = '<div class="msg-empty">Engin skilaboð enn. Sendu okkur fyrirspurn hér að neðan.</div>'; }
    else {
      box.innerHTML = msgs.map(function (m) {
        var who = m.sender === 'kunni' ? (m.author_name || 'Þú') : 'Slökkvitæki ehf.';
        return '<div class="msg-bubble ' + (m.sender === 'kunni' ? 'kunni' : 'starf') + '">' +
          '<div class="who">' + esc(who) + '</div>' + esc(m.body) +
          '<div class="t">' + esc(fmtDate(m.created_at)) + '</div></div>';
      }).join('');
      box.scrollTop = box.scrollHeight;
    }
  }

  // 17.11.2026 (lota 10, Agnar: „gera flottan profile"): félagið í hnotskurn efst á Yfirliti.
  // AÐEINS gögn sem /api/gatt skilaði fyrir ÞETTA base_id (data.account + data.buildings + reports) — ekkert nýtt sótt,
  // engir tengiliðir (gáttir geta verið opnar án lykilorðs). Það sem vantar stendur „ekki skráð", aldrei 0.
  function renderProfill(d) {
    var box = $('#yf-profill'); if (!box) return;
    var B = (d && d.buildings) || [], A = (d && d.account) || {};
    if (!B.length || !A.name) { box.hidden = true; return; }
    var es = '<span class="pf-es">' + EKKI_SKRAD + '</span>';
    var sum = function (f) { var n = 0, til = false; B.forEach(function (b) { var x = f(b); if (x != null && x !== '' && !isNaN(+x)) { n += +x; til = true; } }); return til ? n : null; };
    var tal = function (n, et, ft) { return n == null ? es : '<b>' + isTala(n) + '</b> ' + (n === 1 ? et : ft); };
    var kts = []; B.forEach(function (b) { if (b.greidandi_kt && kts.indexOf(b.greidandi_kt) < 0) kts.push(b.greidandi_kt); });
    // Rekstrarfélag (dæmi mælt 17.11: 13 kennitölur): haus sýnir kt félagsins SJÁLFS og fjölda félaga, ekki allar kennitölur.
    var eigin = []; B.forEach(function (b) { if (b.greidandi_kt && b.greidandi === A.name && eigin.indexOf(b.greidandi_kt) < 0) eigin.push(b.greidandi_kt); });
    var ktTxt = !kts.length ? 'kt. ' + es
      : kts.length === 1 ? 'kt. ' + esc(kts[0])
      : (eigin.length === 1 ? 'kt. ' + esc(eigin[0]) + ' · ' : '') + 'rekstrarfélag · ' + kts.length + ' félög';
    var FLOG = 6, flogur = B.slice(0, FLOG).map(function (b) { return '<span>' + esc(b.nafn || b.heimilisfang || '') + '</span>'; }).join('') +
      (B.length > FLOG ? '<span>+' + (B.length - FLOG) + '</span>' : '');
    var slokk = B.filter(function (b) { return b.i_thjonustu !== false; }).length, bru = B.filter(function (b) { return b.br; }).length;
    var naest = null;
    B.forEach(function(b) {
      skodanirEignar(b).forEach(function(v) {
        if(!v.n.seint && (!naest || v.n.idx<naest.i)) naest={i:v.n.idx,txt:GattPlan.fmt(v.n.idx),hvad:v.heiti,eign:gataTxt(b)};
      });
    });
    var R = (d.reports || []), arR = R.map(function (r) { return +r.ar || 0; }).filter(Boolean);
    var teikn = sum(function (b) { return Array.isArray(b.teikning) && b.teikning.length ? b.teikning.length : null; });
    const mini=$('#gs-totals') || document.createElement('div');
    mini.id='gs-totals';mini.className='gs-compact';
    const active=B.flatMap(b=>b.services).filter(s=>s.state!=='start');
    const good=active.filter(s=>s.state==='ok').length;
    const complete=(k,field)=>{
      const group=B.filter(b=>b.services.some(s=>s.k===k));
      if(!group.length)return null;
      const total=sum(b=>group.includes(b)?b[field]:null);
      return total==null?'—':isTala(total)+(group.some(b=>b[field]==null)?'+':'');
    };
    mini.innerHTML=[
      [B.length,'Eignir í þjónustu','Byggingar'],
      [complete('slokkvitaeki','sl'),'Slökkvitæki','Slökkvitæki'],
      [complete('slokkvitaeki','slo'),'Brunaslöngur','Brunaslöngur'],
      [complete('brunavidvorunarkerfi','bru_ein'),'Brunakerfiseiningar','Brunakerfi']
    ].filter(([n])=>n!=null).map(([n,label,i])=>'<div class="dt-stat"'+(String(n).endsWith('+')?' title="Vantar gögn um hluta eigna"':'')+'><i>'+svgIc(i)+'</i><div><b>'+n+'</b><small>'+label+'</small></div></div>').join('')+
      '<button type="button" data-dt-go style="--pct:'+(active.length?100*good/active.length:0)+'%" class="dt-stat dt-score '+(active.length&&good===active.length?'dt-perfect':'')+'"><i>'+svgIc('Skoðun á tíma')+'</i><div><b>'+(active.length?good+' / '+active.length:'—')+'</b><small>Þjónustuliðir í skilum</small></div>›</button>';
    box.after(mini);
    var bgr = B.filter(function (b) { return b.bgr; }).length;
    var rod = function (lbl, val) { return '<div class="pf-rod"><span class="pf-lbl">' + esc(lbl) + '</span><span class="pf-val">' + val + '</span></div>'; };
    box.innerHTML =
      '<div class="pf-haus"><div><div class="pf-yfir">Félagið</div><div class="pf-nafn">' + esc(A.name) + '</div>' +
        '<div class="pf-kt">' + ktTxt + '</div></div>' +
        '<div class="pf-eignir">' + flogur + '</div></div>' +
      '<div class="pf-grid">' +
        rod('Eignir í þjónustu', tal(B.length, 'eign', 'eignir') + ' · slökkvitæki á ' + slokk + ' · brunakerfi á ' + bru) +
        rod('Búnaður', tal(sum(function (b) { return b.sl; }), 'slökkvitæki', 'slökkvitæki') + ' · ' + tal(sum(function (b) { return b.slo; }), 'brunaslanga', 'brunaslöngur') +
          (bru ? ' · ' + (sum(function (b) { return b.bru_ein; }) != null ? tal(sum(function (b) { return b.bru_ein; }), 'brunakerfiseining', 'brunakerfiseiningar') : 'brunakerfiseiningar ' + es) : '') +
          // samtala úr hluta eignanna má ekki líta út fyrir að vera heildin: nefna eignir með brunakerfi en enga einingatölu
          (function () { var v = B.filter(function (b) { return b.br && b.bru_ein == null; }); return v.length && v.length < bru ? ' <span class="pf-es">(' + EKKI_SKRAD + ' á ' + v.map(function (b) { return esc(b.nafn || ''); }).join(', ') + ')</span>' : ''; })()) +
        rod('Næsta skoðun', naest ? '<b>' + esc(naest.txt) + '</b> · ' + esc(naest.hvad) + ' · ' + esc(naest.eign || '') : es) +
        rod('Skýrslur', R.length ? '<b>' + R.length + '</b> · nýjust ' + Math.max.apply(null, arR.length ? arR : [0]) : es) +
        rod('Teikningar', teikn != null ? tal(teikn, 'blað', 'blöð') : es) +
        rod('Búnaðargreining', bgr ? 'á <b>' + bgr + '</b> af ' + B.length + ' eignum' : es) +
      '</div>';
    box.hidden = false;
  }
  function renderCards(stats) {
    $('#cards').innerHTML = (stats || []).map(function (c) {
      return '<div class="sc' + (c.dark ? ' dark' : '') + '">' + icon(c.k) + '<div class="k">' + esc(c.k) + '</div>' +
        '<div class="v' + (String(c.v).length >= 9 ? ' xl' : String(c.v).length >= 6 ? ' l' : '') + '">' + esc(c.v) + (c.s ? ' <small' + (String(c.s).length > 3 ? ' class="nl"' : '') + '>' + esc(c.s) + '</small>' : '') + '</div></div>';
    }).join('');
  }

  // Eignir sem eru eingöngu með slökkvitæki fá eina stöðulínu.
  function bareSlokkvitaeki(b) { return !b.br && (b.y || []).every(function (p) { return !p || (p[1] !== 'ok' && p[1] !== 'due'); }); }

  function inspectionYears(b) {
    var solo = bareSlokkvitaeki(b);
    // 28.11.2026 (Agnar: „í þjónustugáttinni þarf ekki að sýna græna og bláa punktinn"): kúnninn sér aðeins stöðumerkið;
    // skjala- og reikningspunktarnir eru fyrir starfsfólk (Rekstrarfélög í appinu).
    function mark(value, year, label) {
      var report = value === 'ok';
      var status = report ? 'Skýrsla á skrá' : value === 'due' ? 'Skoðun á dagskrá' : 'Engin skýrsla skráð';
      var title = label + ' ' + year + ': ' + status;
      return '<span class="ymark" role="img" aria-label="' + esc(title) + '" title="' + esc(title) + '">' +
        '<span aria-hidden="true" class="' + (report ? 'ok">✓' : value === 'due' ? 'due">!' : 'no">—') + '</span></span>';
    }
    var ARIN = Ar.kassar();   // b.y ber fjögur ár í þessari röð (yearsFromStatus)
    var boxes = (b.y || []).map(function (pair, index) {
      var year = ARIN[index];
      return '<div class="yb"><div class="yy">’' + String(year).slice(-2) + '</div><div class="mk">' +
        mark(pair[0], year, 'Slökkvitæki') +
        (solo ? '' : mark(pair[1], year, 'Brunakerfi')) + '</div></div>';
    }).join('');
    if (!boxes) return '';
    return '<div class="yrs yrs-stacked"><div class="yr-labels" aria-hidden="true"><span>Tæki</span>' +
      (solo ? '' : '<span>Kerfi</span>') + '</div>' + boxes + '</div>';
  }

  /* 30.11.2026 (Agnar: „Can you have it say Nesdekk and then address below Fiskislóð 41 … then Bílabúð Benna og
     Krókháls 9"): eignalínan ber FÉLAGIÐ á staðnum að ofan og GÖTUNA að neðan — ekki stutta staðarheitið eitt.
     Heitið: eigandi eignarinnar þegar hún tilheyrir systkinafélagi (Nesdekk ehf.), annars forskeytið sem afskeyta()
     klippti af (b.felag), annars nafn félagsins sem gáttin tilheyrir. Gatan: heimilisfangið án póstnúmers og staðar.
     b.nafn stendur óbreytt í gögnunum — skýrslur, reikningar og síur eru lyklaðar á það. */
  function eignHeiti(b) {
    /* Heiti eignarinnar sjálfrar gengur FYRIR eiganda: Breiðhöfði 13 heitir „Nesdekk - Breiðhöfði" en er í eigu
       Vagneigna, og gáttin snýst um þann sem rekur húsið, ekki þann sem á það (mælt 30.11.2026: röðin las
       „Vagneignir" þótt Agnar ætti von á „Nesdekk"). */
    if (b.felag) return String(b.felag).replace(/\s+(ehf\.?|hf\.?|slf\.?)$/i, '');
    var e = b.eigandi ? String(b.eigandi).trim() : '';
    if (e) return e.replace(/\s+(ehf\.?|hf\.?|slf\.?)$/i, '');
    var a = (state.data && state.data.account && state.data.account.name) || '';
    return a ? String(a).replace(/\s+(ehf\.?|hf\.?|slf\.?)$/i, '') : (b.nafn || '');
  }
  function gataTxt(b) {
    var h = String(b.heimilisfang || '').split(',')[0].replace(/\s+\d{3}\s+\D+$/, '').trim();
    return h || b.nafn || '';
  }

  function renderYfirlit(bldgs) {
    var det = !!(state.data && state.data.account && state.data.account.details);
    const container=$('#gs-overview');
    container.hidden=!bldgs?.length;
    container.innerHTML=bldgs?.length ? GattPlan.overview(bldgs,{det,syn:synOf(),img:imgW,icon:svgIc,address:gataTxt,company:eignHeiti,open:opinErindi}):'';
    $('#yf-body').innerHTML=bldgs?.length?'':'<tr><td colspan="7" class="empty">Engar byggingar skráðar</td></tr>';
    $('#yf-tbl').classList.toggle('gs-outside',!!bldgs?.length);
    // Ein fellilistaútgáfa notar sömu eignaspjöld og fjöldaskráning.
    const outside=$('#eignasafn'), nOutside=state.data?.eignir_utan?.length || 0;
    outside.hidden=!!(bldgs?.length && nOutside);
    if(outside.hidden){
      container.insertAdjacentHTML('beforeend','<button class="gs-more" type="button" aria-controls="eignasafn" aria-expanded="false" data-gs-out>Utan þjónustu · '+nOutside+(nOutside===1?' eign':' eignir')+'  +</button>');
      container.after(outside);
    }
    foot('#yf-foot', (bldgs || []).length, (bldgs || []).length, ['bygging', 'byggingar'], ['byggingu', 'byggingum'], '');
    if (yfSia.q || yfSia.s) yfSiaBeita();
  }

  function docLink(label, docId) {
    if (state.demo) return docId ? '<button type="button" class="pdf" data-syniskjal="'+esc(docId)+'" aria-haspopup="dialog">'+svgIc('pdf',1.8)+' Skoða</button>' : '<span class="dim">Sýnishorn</span>';
    if (!docId) return '<a class="pdf" href="#" onclick="return false">' + svgIc('pdf', 1.8) + label + '</a>';
    // Opinn ham: gatt-doc opnar skjöl félagsins með ?c=<slug> (án innskráningar).
    var href = '/api/gatt-doc?doc=' + encodeURIComponent(docId) + '&' + contextQuery();
    return '<a class="pdf" href="' + href + '" target="_blank" rel="noopener">' + svgIc('pdf', 1.8) + label + '</a>';
  }

  function buildingsOf(rows) {
    var seen = {}, out = [];
    (rows || []).forEach(function (r) { if (r.bygging && !seen[r.bygging]) { seen[r.bygging] = 1; out.push(r.bygging); } });
    return out;
  }
  function renderChips(sel, rows, onPick) {
    var names = buildingsOf(rows);
    var html = '<button class="chip on" data-b="">Allar byggingar</button>' +
      names.map(function (n) { return '<button class="chip" data-b="' + esc(n) + '">' + esc(n) + '</button>'; }).join('');
    var box = $(sel); box.innerHTML = html;
    box.querySelectorAll('.chip').forEach(function (c) {
      c.addEventListener('click', function () {
        box.querySelectorAll('.chip').forEach(function (x) { x.classList.remove('on'); });
        c.classList.add('on');
        onPick(c.getAttribute('data-b'));
      });
    });
  }

  function renderSkyrslur(filter) {
    var rows = (state.data.reports || []).filter(function (r) { return !filter || r.bygging === filter; });
    $('#sk-body').innerHTML = rows.map(function (r) {
      return '<tr><td class="num">' + esc(skManTxt(r)) + '</td>' +
        '<td><span class="bname" style="font-size:17px">' + esc(r.bygging) + '</span></td>' +
        '<td class="dim">' + (r.heimilisfang ? esc(r.heimilisfang) : '<span class="dim">—</span>') + '</td>' +
        '<td>' + tegundPilla(r.tegund) + '</td>' +
        '<td class="num">' + (r.magn != null ? esc(r.magn) + ' <span class="dim">' + esc(r.eining || 'tæki') + '</span>' : '<span class="dim">—</span>') + '</td>' +
        '<td class="sk-txt">' + (r.texti ? esc(r.texti) : '<span class="dim">—</span>') + vidbotHtml(r) + '</td>' +
        // 25.10.2026: skýrsla án skjals (docId null) sýnir „skjal vantar" í stað dauðs PDF-hlekks; má samt biðja um skýrsluna.
        '<td class="r">' + (r.docId || state.demo ? docLink('PDF', r.docId) : '<span class="dim" title="Skjalið er ekki í skjalasafninu — biddu um það hér til hliðar.">skjal vantar</span>') +
          '<a href="#" class="frest sk-bidja" data-sk-gogn="' + (r.docId || '') + '" data-sk-b="' + esc(r.bygging) + '" data-sk-t="' + esc(r.tegund) + '" data-sk-d="' + esc(fmtDate(r.dags)) + '">' + (r.docId ? 'Biðja um uppfærða' : 'Biðja um skýrsluna') + '</a></td></tr>';
    }).join('');
    // 17.11.2026 (3ea52600): þjónustusamningar sömu eignar á eftir skýrslunum — sami PDF-hlekkur (gatt-doc sannreynir eignarhald).
    var sam = (state.data.samningar || []).filter(function (s) { return !filter || s.bygging === filter; });
    var samHtml = sam.map(function (s) {
      return '<tr class="sk-samn"><td class="num">' + esc(fmtDate(s.dags)) + '</td>' +
        '<td><span class="bname" style="font-size:17px">' + (s.bygging ? esc(s.bygging) : '<span class="dim">—</span>') + '</span></td>' +
        '<td class="dim">' + (s.heimilisfang ? esc(s.heimilisfang) : '<span class="dim">—</span>') + '</td>' +
        '<td>' + tegundPilla('Þjónustusamningur') + '</td><td class="num"><span class="dim">—</span></td><td class="sk-txt"><span class="dim">—</span></td>' +
        '<td class="r">' + (s.docId || state.demo ? docLink('PDF', s.docId) : '<span class="dim">skjal vantar</span>') + '</td></tr>';
    }).join('');
    $('#sk-body').innerHTML = ($('#sk-body').innerHTML + samHtml) || '<tr><td colspan="7" class="empty">Engar skýrslur skráðar</td></tr>';
    foot('#sk-foot', rows.length, (state.data.reports || []).length, ['skýrsla', 'skýrslur'], ['skýrslu', 'skýrslum'], filter);
  }

  // Staða reiknings úr sölukerfinu (greitt / ógreitt). Ógreitt fær „Biðja um frestun" sem opnar Skilaboð með forútfylltri beiðni —
  // ekkert fer frá kúnnanum fyrr en hann ýtir sjálfur á „Senda fyrirspurn".
  function stadaPilla(r) {
    var sp = r.nr ? ' <a href="#" class="frest" data-spyrja="' + esc(r.nr) + '" data-spyrja-b="' + esc(r.bygging || '') + '">Spyrja</a>' : '';
    if (r.stada === 'greitt') return '<span class="tb gr">Greitt</span>' + sp;
    if (r.stada === 'ogreitt') return '<span class="tb og">Ógreitt</span> <a href="#" class="frest" data-frest="' + esc(r.nr || '') + '" data-frest-b="' + esc(r.bygging || '') + '" data-frest-u="' + (r.upphaed != null ? esc(fmtKr(r.upphaed)) : '') + '">Biðja um frestun</a>' + sp;
    return sp.trim();
  }

  function renderReikningar(filter) {
    var rows = (state.data.invoices || []).filter(function (r) { return !filter || r.bygging === filter; });
    GattOverview.finance(rows,state.data,synOf());
    $('#re-body').innerHTML = rows.map(function (r) {
      return '<tr><td class="kt">' + esc(r.nr || '—') + '</td>' +
        '<td class="num">' + esc(fmtDate(r.dags)) + '</td>' +
        '<td><span class="bname" style="font-size:17px">' + esc(r.bygging) + '</span></td>' +
        '<td>' + tegundPilla(r.tegund) + '</td>' +
        '<td class="dim">' + esc(r.lysing || '') + '</td>' +
        '<td class="r num">' + (r.upphaed != null ? esc(fmtKr(r.upphaed)) : '<span class="dim">—</span>') + '</td>' +
        '<td>' + stadaPilla(r) + '</td>' +
        '<td class="r">' + (r.docId || state.demo ? docLink('PDF', r.docId) : '<span class="dim" title="Reikningurinn berst með kröfunni í netbanka. Við sendum afrit ef óskað er.">í netbanka</span>') + '</td></tr>';
    }).join('') || '<tr><td colspan="8" class="empty">Engir reikningar skráðir</td></tr>';
    foot('#re-foot', rows.length, (state.data.invoices || []).length, ['reikningur', 'reikningar'], ['reikningi', 'reikningum'], filter);
    state.reFilter = filter || '';
    if (state.reSyn === 'greidandi') renderReHopad(filter);
  }

  /* ══ REIKNINGAR EFTIR GREIÐENDUM (06.11.2026, Agnar: „raðað eftir kennitölum/Greiðanda … stóran lista eftir Greiðendum og
     eignum þeirra … prentað í heild fallega") ══════════════════════════════════════════════════════════════════════════
     Greiðandi hverrar eignar kemur af þjóninum (building.greidandi / greidandi_kt / base_id); reikningur finnur eignina
     á fid (fyrirtaeki.id), annars á nafni byggingar. Röð: félagið sjálft fyrst, svo greiðendur eftir heildarupphæð. */
  function reEignAf(r) {
    var B = (state.data.buildings || []).concat(state.data.eignir_utan || []);
    var b = null;
    if (r.fid != null) b = B.filter(function (x) { return Number(x.id) === Number(r.fid); })[0] || null;
    if (!b && r.bygging) b = B.filter(function (x) { return x.nafn === r.bygging; })[0] || null;
    return b;
  }
  function renderReHopad(filter) {
    var box = $('#re-hopad'); if (!box) return;
    var rows = (state.data.invoices || []).filter(function (r) { return !filter || r.bygging === filter; });
    var G = {}, order = [], eiginBase = state.data.account && state.data.account.base_id;
    rows.forEach(function (r) {
      var b = reEignAf(r);
      var gk = b && (b.base_id != null ? 'b' + b.base_id : 'n' + (b.greidandi || '')) || 'x';
      var gn = ((b && b.greidandi) || (state.data.account && state.data.account.name) || 'Greiðandi óþekktur').replace(/\s*\([^)]*\)\s*$/, '').trim();   // sviginn fer: S&H Invest ehf. (Heimaleiga - ...)
      if (!G[gk]) { G[gk] = { nafn: gn, kt: (b && b.greidandi_kt) || '', base_id: b ? b.base_id : null, eignir: {}, eorder: [], sum: 0, n: 0, anUpph: 0 }; order.push(gk); }
      var g = G[gk], ek = b ? 'i' + b.id : 'n' + (r.bygging || '');
      if (!g.eignir[ek]) { g.eignir[ek] = { nafn: (b && b.nafn) || r.bygging || 'Eign óþekkt', adr: (b && b.heimilisfang) || '', rows: [], sum: 0, anUpph: 0 }; g.eorder.push(ek); }
      var e = g.eignir[ek]; e.rows.push(r);
      if (r.upphaed != null) { e.sum += Number(r.upphaed); g.sum += Number(r.upphaed); } else { e.anUpph++; g.anUpph++; }
      g.n++;
    });
    order.sort(function (a, b) {
      var A = G[a], B2 = G[b];
      var ea = eiginBase != null && A.base_id === Number(eiginBase), eb = eiginBase != null && B2.base_id === Number(eiginBase);
      if (ea !== eb) return ea ? -1 : 1;
      return B2.sum - A.sum || A.nafn.localeCompare(B2.nafn, 'is');
    });
    var total = 0, totN = 0, totAn = 0;
    var html = '<div class="rh-haus"><img src="/gatt/myndir/brunaholf/brunaholf-logo-navy.png" alt="Brunahólf"><div class="t"><b>Reikningayfirlit eftir greiðendum</b><span>' +
      esc((state.data.account && state.data.account.name) || '') + ' · ' + esc(fmtDate(new Date().toISOString().slice(0, 10))) + (filter ? ' · ' + esc(filter) : '') + '</span></div></div>';
    html += order.map(function (gk) {
      var g = G[gk]; total += g.sum; totN += g.n; totAn += g.anUpph;
      g.eorder.sort(function (a, b) { return g.eignir[a].nafn.localeCompare(g.eignir[b].nafn, 'is'); });
      // Hausinn og fyrsta eignin í .rh-fyrst svo prentun skilji þau aldrei að (Chromium virðir ekki break-after:avoid á flex).
      return '<section class="rh-greid"><div class="rh-fyrst"><div class="rh-gh"><div><div class="k">Greiðandi</div><h3>' + esc(g.nafn) + '</h3>' +
        (g.kt ? '<div class="kt">kt. ' + esc(g.kt) + '</div>' : '') + '</div>' +
        '<div class="tot"><div class="k">Samtals</div><div class="v">' + esc(fmtKr(g.sum)) + '</div><div class="n">' + tala(g.n, 'reikningur', 'reikningar') + ' · ' + tala(g.eorder.length, 'eign', 'eignir') +
        (g.anUpph ? ' · ' + g.anUpph + ' án upphæðar' : '') + '</div></div></div>' +
        g.eorder.map(function (ek, ei) {
          var e = g.eignir[ek];
          e.rows.sort(function (a, b) { return String(b.dags || '').localeCompare(String(a.dags || '')); });
          return '<div class="rh-eign"><div class="rh-eh"><span class="bname">' + esc(e.nafn) + '</span>' + (e.adr ? '<span class="adr">' + esc(e.adr) + '</span>' : '') +
            '<span class="sub">' + tala(e.rows.length, 'reikningur', 'reikningar') + ' · <b>' + esc(fmtKr(e.sum)) + '</b>' + (e.anUpph ? ' (' + e.anUpph + ' án upphæðar)' : '') + '</span></div>' +
            '<table class="rh-t"><thead><tr><th>Nr.</th><th>Dagsetning</th><th>Lýsing</th><th>Þjónusta</th><th class="r">Upphæð</th><th>Staða</th></tr></thead><tbody>' +
            e.rows.map(function (r) {
              return '<tr><td class="kt">' + esc(r.nr || '—') + '</td><td class="num">' + esc(fmtDate(r.dags)) + '</td><td class="dim">' + esc(r.lysing || '') + '</td><td>' + tegundPilla(r.tegund) + '</td>' +
                '<td class="num">' + (r.upphaed != null ? esc(fmtKr(r.upphaed)) : '<span class="dim">—</span>') + '</td><td>' + stadaPilla(r) + '</td></tr>';
            }).join('') + '</tbody></table></div>' + (ei === 0 ? '</div>' : '');
        }).join('') + '</section>';
    }).join('');
    html += order.length
      ? '<div class="rh-samtals"><span class="k">Samtals allir greiðendur</span><span class="n">' + tala(totN, 'reikningur', 'reikningar') + ' · ' + tala(order.length, 'greiðandi', 'greiðendur') + (totAn ? ' · ' + totAn + ' án upphæðar' : '') + '</span><span class="v">' + esc(fmtKr(total)) + '</span></div>'
      : '<div class="rh-tomt">Engir reikningar skráðir</div>';
    box.innerHTML = html;
  }
  function setReSyn(syn) {
    state.reSyn = syn;
    var seg = $('#re-seg'); if (seg) seg.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-rs') === syn); });
    var li = $('#re-listi'), ho = $('#re-hopad');
    if (li) li.classList.toggle('hidden', syn === 'greidandi');
    if (ho) ho.classList.toggle('hidden', syn !== 'greidandi');
    if (syn === 'greidandi') renderReHopad(state.reFilter || '');
  }
  document.addEventListener('click', function (ev) {
    var sb = ev.target.closest && ev.target.closest('#re-seg button[data-rs]');
    if (sb) { setReSyn(sb.getAttribute('data-rs')); return; }
    if (ev.target.closest && ev.target.closest('#re-prenta')) {
      // Prentar alltaf hópaða yfirlitið; sýnin stendur eftir á „Eftir greiðanda" svo það sem prentaðist sést á skjánum.
      setReSyn('greidandi');
      rePrenta();   // 30.12.2026: nýja útlitið; gamla prentið (body.re-prent) er varaleiðin í rePrenta
    }
  });

  /* ══ ERINDI 22.10.2026 (sýnihamur) ══════════════════════════
     Forsíðan fær „Senda erindi“ hægra megin: Verkbeiðni · Gagnabeiðni · Fyrirspurn · Annað. Hvert erindi verður mál með stöðu
     (Móttekið → Í vinnslu → Svarað → Lokið), eign, lýsingu og vísun í reikning/skýrslu. Allt birtist undir flipanum Erindi. */
  // 27.11.2026 (Agnar: „af hverju settirðu ekki allt inn"): sama úrval og í erindisglugganum — þjónusta, pöntun, reikningar og kjör
  var RAIL_TEG = [['verkbeidni', 'Verkbeiðni'], ['thjonusta', 'Bæta við þjónustu'], ['pontun', 'Pöntun'], ['gogn', 'Gagnabeiðni'], ['reikningur', 'Reikningar og kjör'], ['fyrirspurn', 'Fyrirspurn'], ['annad', 'Annað']];
  var THJ_LIDIR = ['Árleg skoðun slökkvitækja', 'Ný slökkvitæki / viðbót', 'Skoðun brunaslangna', 'Brunaviðvörunarkerfi — skoðun og eftirlit', 'Neyðarlýsing', 'Vatnsúðakerfi (sprinkler)', 'Stigleiðsla', 'Reyklosun', 'Slökkvikerfi í eldhúsháfi', 'Brunaþéttingar', 'Eldvarnateppi og reykskynjarar', 'Úttekt / ráðgjöf um brunavarnir', 'Annað'];
  var PONT_LIDIR = ['Slökkvitæki — léttvatn', 'Slökkvitæki — duft', 'Slökkvitæki — kolsýra (CO₂)', 'Veggfestingar', 'Skilti og merkingar', 'Eldvarnateppi', 'Reykskynjarar', 'Brunaslanga / slöngukefli', 'Annað'];
  var REIKN_LIDIR = ['Afrit af reikningi', 'Spurning um reikning', 'Reikningur á aðra kennitölu', 'Afsláttur — vantar eða leiðrétting', 'Greiðslufrestur / eindagi', 'Óska eftir tilboði', 'Kjör og afsláttarkjör', 'Annað'];
  var VB_LIDIR = ['Auka herbergi / viðbót við kerfi', 'Áfylling / endurhleðsla', 'Tæki notað eða bilað', 'Vantar tæki', 'Skipta um tæki', 'Brunaslanga', 'Skilti og merkingar', 'Brunakerfi — bilun eða boð', 'Annað'];
  var GOGN_LIDIR = ['Úttektarskýrslur (slökkvitæki)', 'Brunakerfisskýrslur', 'Staðfesting á reyklosun', 'Reikningar / afrit', 'Þjónustusamningur', 'Skýrsla fyrir byggingarfulltrúa eða slökkvilið', 'Annað'];
  var RAIL_LBL = { thjonusta: 'Nánari lýsing (valfrjálst)', pontun: 'Nánar (valfrjálst)', reikningur: 'Nánar (valfrjálst)', verkbeidni: 'Lýsing (valfrjálst)', gogn: 'Nánar (valfrjálst)', fyrirspurn: 'Fyrirspurn', annad: 'Erindi' };
  var RAIL_PH = { thjonusta: 'T.d. fjöldi tækja, hæð, hvenær hentar…', pontun: 'T.d. fjöldi, stærð, hvert á að afhenda og hver tekur á móti…', reikningur: 'T.d. reikningsnúmer, hvaða kennitala, hvað á að leiðrétta…', verkbeidni: 'T.d. hvaða herbergi, hvenær hentar að koma…', gogn: 'T.d. hvaða ár, hvaða eignir, hver þarf gögnin…', fyrirspurn: 'Skrifaðu fyrirspurnina hér…', annad: 'Skrifaðu erindið hér…' };
  var KIND_HEAD = { fyrirspurn: 'Fyrirspurn', verkbeidni: 'Verkbeiðni', thjonusta: 'Beiðni um þjónustu', gogn: 'Gagnabeiðni', annad: 'Annað', reikningur: 'Reikningur', pontun: 'Pöntun' };
  var KIND_TOAST = { verkbeidni: 'Verkbeiðnin er móttekin — við höfum samband', gogn: 'Gagnabeiðnin er móttekin', fyrirspurn: 'Fyrirspurnin er send', annad: 'Erindið er sent', thjonusta: 'Beiðnin er send — við höfum samband', reikningur: 'Erindið er sent', pontun: 'Pöntunin er móttekin — við staðfestum verð og afhendingu' };
  var railKind = 'fyrirspurn', erVisun = null;
  var erFilt = { s: '', t: '', e: '', h: true };   // h: flokkað eftir eign (26.10.2026, Agnar: „vill sjá erindin flokkuð eftir hverri eign")

  function railKinds() { return RAIL_TEG.filter(function (t) { return t[0] !== 'verkbeidni' || synOf().verkbeidni; }); }
  function bldgById(id) {
    var L = (state.data && state.data.buildings) || [];
    for (var i = 0; i < L.length; i++) if (String(L[i].id) === String(id)) return L[i];
    return null;
  }
  function bldgByName(n) {
    var L = (state.data && state.data.buildings) || [];
    for (var i = 0; i < L.length; i++) if (L[i].nafn === n) return L[i];
    return null;
  }
  function erOpin() { return ((state.data && state.data.erindi) || []).filter(function (e) { return e.stada !== 'lokid'; }).length; }
  function erBadge() {
    var tab = document.querySelector('nav .tab[data-view="erindi"]'), bd = $('#erBadge');
    if (tab) tab.classList.toggle('hidden', !synOf().erindi);
    if (bd) { var n = erOpin(); bd.textContent = n; bd.classList.toggle('hidden', !n); }
  }

  // Sameiginleg sending: sama leið fyrir hægri dálkinn og gluggann (eign, tegund, lýsing, vísun → mál á Þjónustuborði)
  function submitErindi(o, cb) {
    var k = o.kind, msg = o.msg || '', val = o.val || [], b = o.b;
    if (!val.length && !msg) { toast(k === 'verkbeidni' ? 'Veldu verk eða skrifaðu lýsingu' : k === 'gogn' ? 'Veldu gögn eða skrifaðu lýsingu' : k === 'thjonusta' ? 'Veldu þjónustu eða skrifaðu lýsingu' : 'Skrifaðu erindið'); cb(false); return; }
    if (k === 'verkbeidni' && !b) { toast('Veldu eign fyrir verkbeiðni'); cb(false); return; }
    var where = b ? (b.nafn + (b.heimilisfang ? ' (' + b.heimilisfang + ')' : '')) : '';
    var head = (KIND_HEAD[k] || 'Fyrirspurn') + (where ? ' — ' + where : '');
    var text = head +
      (val.length ? '\n' + (k === 'verkbeidni' ? 'Verk: ' : k === 'gogn' ? 'Gögn: ' : 'Þjónusta: ') + val.join(', ') : '') +
      (k === 'verkbeidni' && o.stad ? '\nStaðsetning: ' + o.stad : '') + (msg ? '\n\n' + msg : '');
    var lysing = [val.join(', '), o.stad ? 'Staðsetning: ' + o.stad : '', msg].filter(Boolean).join('\n');
    var titill = val.length ? val.join(', ').slice(0, 90) : msg.split('\n')[0].slice(0, 60);
    sendErindi(text, k, b && b.id, { titill: titill, lysing: lysing, visun: o.visun || null }).then(function (ok) {
      toast(ok ? (KIND_TOAST[k] || 'Erindið er sent') : 'Sending tókst ekki — reyndu aftur');
      cb(ok);
    });
  }

  function visunHtml(v) {
    if (!v) return '';
    if (v.t === 'skyrsla') return '<span class="er-vis">' + docLink('Skýrsla' + (v.txt ? ' · ' + esc(v.txt) : ''), v.docId) + '</span>';
    if (v.t === 'reikningur') {
      var inv = null;
      ((state.data && state.data.invoices) || []).forEach(function (i) { if (i.nr && v.nr && String(i.nr).replace(/^R-?/i, '') === String(v.nr).replace(/^R-?/i, '')) inv = i; });
      return '<span class="er-vis">' + (inv && inv.docId ? docLink('Reikningur ' + esc(v.nr), inv.docId) : '<a class="pdf" href="#" data-vis-reikn="1">Reikningur ' + esc(v.nr || '') + '</a>') + '</span>';
    }
    return '<span class="er-vis"><a class="pdf" href="#" onclick="return false">' + esc(v.txt || 'Samningur') + '</a></span>';
  }
  function erStepDags(e, key) {
    var d = key === 'mottekid' ? e.dags : key === 'svarad' ? e.svarad : key === 'lokid' ? (e.lokid || (e.stada === 'lokid' ? e.uppf : null)) : null;
    return d ? '<small>' + esc(fmtDate(d)) + '</small>' : '';
  }

  var _naestuHtml = '';   // Næstu skoðanir-spjaldið, teiknað í renderEgYfir og sett undir Senda erindi (23.10.2026)
  function renderRail() {
    var box = $('#yf-rail'); if (!box || !state.data) return;
    var syn = synOf();
    if (!syn.erindi) { box.innerHTML = ''; erBadge(); return; }
    // varðveita það sem notandinn er að skrifa
    var old = { eign: ($('#rl-eign') || {}).value || '', text: ($('#rl-text') || {}).value || '', stad: ($('#rl-stad') || {}).value || '' };
    var kinds = railKinds();
    if (!kinds.some(function (k) { return k[0] === railKind; })) railKind = kinds[0][0];
    var bl = (state.data.buildings || []);
    var sel = '<option value="">Almennt erindi (allar eignir)</option>' + bl.map(function (b) { return '<option value="' + b.id + '"' + (String(b.id) === String(old.eign) ? ' selected' : '') + '>' + esc(b.nafn) + '</option>'; }).join('');
    var lid = railKind === 'verkbeidni' ? VB_LIDIR : railKind === 'gogn' ? GOGN_LIDIR : railKind === 'thjonusta' ? THJ_LIDIR : railKind === 'pontun' ? PONT_LIDIR : railKind === 'reikningur' ? REIKN_LIDIR : null;
    var er = ((state.data.erindi) || []).slice().sort(function (a, c) { return (a.stada === 'lokid') - (c.stada === 'lokid') || String(c.dags).localeCompare(String(a.dags)); });
    // 23.10.2026 (Agnar: „svissa gluggunum … þegar hann kemur að senda erindi þá helst hann með niður"):
    // Næstu skoðanir efst, Senda erindi þar undir — og formið festist (sticky) þegar skrunið nær því.
    box.innerHTML = _naestuHtml +
      '<section class="rl-card rl-sticky"><div class="kicker">Senda erindi</div>' +
      '<div class="seg" id="rl-seg">' + kinds.map(function (k) { return '<button type="button" data-rk="' + k[0] + '"' + (k[0] === railKind ? ' class="on"' : '') + '>' + k[1] + '</button>'; }).join('') + '</div>' +
      '<label class="flabel" for="rl-eign">Eign</label><select class="svc-in" id="rl-eign">' + sel + '</select>' +
      (lid ? '<div class="svc" id="rl-lid">' + lid.map(function (x) { return '<label><input type="checkbox" value="' + esc(x) + '">' + esc(x) + '</label>'; }).join('') + '</div>' : '') +
      (railKind === 'verkbeidni' ? '<input class="svc-in" id="rl-stad" placeholder="Staðsetning — t.d. 7. hæð, herbergi 701–706" autocomplete="off" value="' + esc(old.stad) + '">' : '') +
      '<label class="flabel" for="rl-text">' + RAIL_LBL[railKind] + '</label>' +
      '<textarea id="rl-text" rows="4" placeholder="' + esc(RAIL_PH[railKind]) + '">' + esc(old.text) + '</textarea>' +
      '<button type="button" class="gbtn" id="rl-send">' + svgIc('hak', 2) + 'Senda erindi</button>' +
      // 23.10.2026 (Agnar: „óþarfi að hafa 2 eins útgáfur af erindi á forsíðunni"): „Mín erindi"-listinn undir forminu
      // var sama efni og Erindi-spjaldið í yfirlitinu. Hér stendur nú aðeins skýringin og tengill á listann.
      '<div class="rl-note">Staðan birtist undir Erindi: Móttekið · Í vinnslu · Svarað · Lokið.' +
        (er.length ? ' <a href="#" class="rl-all" data-rl-all="1">Sjá öll erindi (' + er.length + ')</a>' : '') + '</div></section>';
    erBadge();
  }
  document.addEventListener('click', function (e) {
    var rk = e.target.closest && e.target.closest('[data-rk]');
    if (rk && rk.closest('#yf-rail')) { railKind = rk.getAttribute('data-rk'); renderRail(); return; }
    if (e.target.closest && e.target.closest('[data-rl-all]')) { e.preventDefault(); goView('erindi'); window.scrollTo(0, 0); return; }
    var sb = e.target.closest && e.target.closest('#rl-send');
    if (sb) {
      var eid = $('#rl-eign').value, b = eid ? bldgById(eid) : null, val = [];
      document.querySelectorAll('#rl-lid input:checked').forEach(function (c) { val.push(c.value); });
      sb.disabled = true;
      submitErindi({ kind: railKind, b: b, val: val, stad: ($('#rl-stad') || {}).value || '', msg: $('#rl-text').value.trim(), visun: null }, function (ok) {
        var s2 = $('#rl-send'); if (s2) s2.disabled = false;
        if (ok) { var t = $('#rl-text'); if (t) t.value = ''; var st = $('#rl-stad'); if (st) st.value = ''; document.querySelectorAll('#rl-lid input').forEach(function (c) { c.checked = false; }); }
      });
    }
  });

  // ── Erindi-yfirlit (flipi): allt sem send hefur verið, með stöðu, svari og vísunum ──
  function renderErindiView() {
    var box = $('#er-view-list'); if (!box || !state.data) { erBadge(); return; }
    erBadge();
    var all = (state.data.erindi || []), history = state.data.postSaga || [];
    const comm=$('#gs-comm');
    if(comm && synOf().erindi){
      const msgs=state.data.account.notandi?.hlutverk==='leigutaki'?[]:state.data.messages||[];
      const options=[['opid','Opin erindi',erOpin()],['verk','Verkbeiðnir',all.filter(e=>e.tegund==='verkbeidni').length],
        ['postur','Eldri póstur',history.length],['spjall','Skilaboð',msgs.length]];
      const allowed=options.filter(([key])=>key==='spjall'?state.data.account.notandi?.hlutverk!=='leigutaki':key==='postur'?history.length:key==='verk'?synOf().verkbeidni:true);
      comm.innerHTML=allowed.map(([key,title,n])=>'<button type="button" data-talk="'+key+'" aria-pressed="'+(erFilt.s===key)+'"><b>'+n+'</b>'+title+'</button>').join('');
      comm.onclick=e=>{
        const key=e.target.closest('[data-talk]')?.dataset.talk;
        if(!key)return;
        if(key==='spjall'){document.querySelector('nav .tab[data-view=skilabod]:not(.hidden)')?.click();return;}
        erFilt={s:erFilt.s===key?'':key,t:'',e:'',h:false};renderErindiView();
      };
    }
    var chips = $('#er-chips');
    var cnt = { '': all.length, opid: 0, svarad: 0, lokid: 0 };
    all.forEach(function (e) { if (e.stada !== 'lokid') cnt.opid++; if (e.stada === 'svarad') cnt.svarad++; if (e.stada === 'lokid') cnt.lokid++; });
    var ST = [['', 'Öll erindi'], ['svarad', 'Svarað'], ['lokid', 'Lokið']];
    if(!history.length && erFilt.s==='postur')erFilt.s='';
    if(history.length){
      cnt.postur=history.length;
      if(erFilt.s==='postur') all=history;
    }
    // 27.11.2026: sían notar skýra flokkinn (fl:<lykill>) þegar erindið ber hann, annars almennu tegundina
    var tegs = {}; all.forEach(function (e) { tegs[erFlLykill(e)] = e.flokkur_heiti || ER_TEG[e.tegund] || e.tegund; });
    var teg = Object.keys(tegs);
    var eignir = {}; all.forEach(function (e) { if (e.fid) { var b = eignAfId(e.fid); if (b) eignir[e.fid] = b.nafn; } });
    if (chips) {
      chips.innerHTML = ST.map(function (s) { return '<button type="button" class="chip' + (erFilt.s === s[0] ? ' on' : '') + '" data-ef-s="' + s[0] + '">' + s[1] + ' · ' + cnt[s[0]] + '</button>'; }).join('') +
        (teg.length > 1 ? '<span class="ef-sep"></span>' + '<button type="button" class="chip' + (erFilt.t === '' ? ' on' : '') + '" data-ef-t="">Allar tegundir</button>' +
          teg.map(function (t) { return '<button type="button" class="chip' + (erFilt.t === t ? ' on' : '') + '" data-ef-t="' + esc(t) + '">' + esc(tegs[t] || ER_TEG[t] || t) + '</button>'; }).join('') : '') +
        '<span class="ef-sep"></span><button type="button" class="chip' + (erFilt.h ? ' on' : '') + '" data-ef-h="1" title="Flokka erindin eftir eign">Eftir eign</button>' +
        (Object.keys(eignir).length > 1 ? '<select class="svc-in ef-sel" id="ef-eign"><option value="">Allar eignir</option>' + Object.keys(eignir).map(function (k) { return '<option value="' + k + '"' + (String(erFilt.e) === k ? ' selected' : '') + '>' + esc(eignir[k]) + '</option>'; }).join('') + '</select>' : '');
    }
    var L = all.filter(function (e) {
      if (erFilt.s === 'verk' && e.tegund!=='verkbeidni') return false;
      if (erFilt.s === 'opid' && e.stada === 'lokid') return false;
      if (erFilt.s === 'svarad' && e.stada !== 'svarad') return false;
      if (erFilt.s === 'lokid' && e.stada !== 'lokid') return false;
      if (erFilt.t && erFlLykill(e) !== erFilt.t) return false;
      if (erFilt.e && String(e.fid) !== String(erFilt.e)) return false;
      return true;
    }).sort(function (a, c) { return (a.stada === 'lokid') - (c.stada === 'lokid') || String(c.dags).localeCompare(String(a.dags)); });
    if (!L.length) {
      box.innerHTML = '<div class="dpanel"><div class="dempty">' + (all.length ? 'Ekkert erindi passar við valið.' : 'Engin erindi enn. Notaðu „Senda erindi“ á forsíðunni — hér sérðu stöðu, svar og vísanir.') + '</div></div>';
      return;
    }
    // Flokkað eftir eign: einn hópur per eign (nafn + fjöldi + opin), nýjasta erindið ræður röð hópanna; „Almennt erindi" aftast.
    if(erFilt.s==='postur'){
      box.innerHTML='<div class="gs-history"><b>Samskiptasaga úr tölvupósti</b><p>Þessi erindi voru skráð eftir á. Núverandi staða hefur ekki verið staðfest.</p></div>'+L.map(e=>'<article class="gs-past"><small>'+esc(fmtDate(e.dags))+' · '+esc(eignAfId(e.fid)?.nafn || 'Félagið')+'</small><strong>'+esc(e.titill)+'</strong><p>'+esc(e.lysing || '')+'</p>'+(e.svar?'<p><b>Svar '+esc(fmtDate(e.svarad))+'</b> · '+esc(e.svar)+'</p>':'')+'</article>').join('');
      return;
    }
    if (erFilt.h && !erFilt.e) {
      var hop = {}, rod = [];
      L.forEach(function (e) {
        var k = e.fid ? String(e.fid) : '';
        if (!hop[k]) { var b = e.fid ? eignAfId(e.fid) : null; hop[k] = { nafn: b ? b.nafn : (e.fid ? 'Eign utan lista' : 'Almennt erindi'), adr: b ? (b.heimilisfang || '') : '', L: [], opid: 0, nyjast: '' }; rod.push(k); }
        hop[k].L.push(e); if (e.stada !== 'lokid') hop[k].opid++;
        if (String(e.dags) > hop[k].nyjast) hop[k].nyjast = String(e.dags);
      });
      rod.sort(function (a, c) { if (a === '') return 1; if (c === '') return -1; return hop[c].nyjast.localeCompare(hop[a].nyjast); });
      box.innerHTML = rod.map(function (k) {
        var g = hop[k];
        return '<section class="eg-hopur"><div class="eg-head"><div>' + (k ? '<a href="#" class="eg-opna" data-eg-opna="' + esc(k) + '" title="Opna eignasíðuna">' : '') + '<b>' + esc(g.nafn) + '</b>' + (k ? '</a>' : '') + (g.adr ? '<small>' + esc(g.adr) + '</small>' : '') + '</div>' +
          '<span class="eg-n">' + tala(g.L.length, 'erindi', 'erindi') + (g.opid ? ' · <i>' + g.opid + ' opi' + (g.opid === 1 ? 'ð' : 'n') + '</i>' : '') + '</span></div>' +
          '<div class="dpanel elist">' + g.L.map(function (e) { return erindiRod(e, false); }).join('') + '</div></section>';
      }).join('');
      return;
    }
    box.innerHTML = '<div class="dpanel elist">' + L.map(function (e) { return erindiRod(e, true); }).join('') + '</div>';
  }
  document.addEventListener('click', function (e) {
    var s = e.target.closest && e.target.closest('[data-ef-s]'), t = e.target.closest && e.target.closest('[data-ef-t]');
    if (s) { if(erFilt.s==='postur' || s.dataset.efS==='postur') {erFilt.t='';erFilt.e='';} erFilt.s = s.getAttribute('data-ef-s'); renderErindiView(); }
    else if (t) { erFilt.t = t.getAttribute('data-ef-t'); renderErindiView(); }
    var hh = e.target.closest && e.target.closest('[data-ef-h]');
    if (hh) { erFilt.h = !erFilt.h; renderErindiView(); }
    // Hóphaus → eignasíðan; „Öll erindi eignarinnar" á eignasíðu → Erindi-flipinn síaður á eignina (26.10.2026: forsíða, eignasíða og Erindi fylgjast að)
    var eo = e.target.closest && e.target.closest('[data-eg-opna]');
    if (eo) {
      e.preventDefault();
      var fid0 = Number(eo.getAttribute('data-eg-opna'));
      var bi0 = ((state.data && state.data.buildings) || []).findIndex(function (b) { return Number(b.id) === fid0; });
      var ui0 = ((state.data && state.data.eignir_utan) || []).findIndex(function (b) { return Number(b.id) === fid0; });
      if (bi0 > -1) { openDrawer(bi0); skrunaAdErindum(); } else if (ui0 > -1) openUtan(ui0);
      return;
    }
    var ee = e.target.closest && e.target.closest('[data-er-eign]');
    if (ee) {
      e.preventDefault();
      erFilt.e = String(ee.getAttribute('data-er-eign')); erFilt.s = ''; erFilt.t = '';
      closeDrawer(); goView('erindi'); renderErindiView(); window.scrollTo(0, 0);
      return;
    }
    var v = e.target.closest && e.target.closest('[data-vis-reikn]');
    if (v) { e.preventDefault(); goView('reikningar'); window.scrollTo(0, 0); }
  });
  document.addEventListener('change', function (e) {
    if (e.target && e.target.id === 'ef-eign') { erFilt.e = e.target.value; renderErindiView(); }
  });

  // Reikningur / skýrsla → erindi með vísun (opnar gluggann forútfylltan; ekkert fer fyrr en ýtt er á Senda)
  function openErindiVisun(kind, b, text, visun) {
    openErindiB(b, kind);
    $('#er-text').value = text;
    erVisun = visun;
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-frest],[data-spyrja],[data-sk-gogn]'); if (!a) return;
    e.preventDefault();
    if (a.hasAttribute('data-frest')) {
      var nr = a.getAttribute('data-frest'), bn = a.getAttribute('data-frest-b'), u = a.getAttribute('data-frest-u');
      openErindiVisun('reikningur', bldgByName(bn), 'Beiðni um frestun á eindaga: reikningur ' + nr + (bn ? ' (' + bn + ')' : '') + (u ? ', ' + u.replace(/\.$/, '') : '') + '. Óskað er eftir að eindagi verði færður til ____.', [{ t: 'reikningur', nr: nr, txt: bn || null }]);
    } else if (a.hasAttribute('data-spyrja')) {
      var nr2 = a.getAttribute('data-spyrja'), bn2 = a.getAttribute('data-spyrja-b');
      openErindiVisun('fyrirspurn', bldgByName(bn2), 'Spurning um reikning ' + nr2 + (bn2 ? ' (' + bn2 + ')' : '') + ': ', [{ t: 'reikningur', nr: nr2, txt: bn2 || null }]);
    } else {
      var did = parseInt(a.getAttribute('data-sk-gogn'), 10), sb = a.getAttribute('data-sk-b'), st = a.getAttribute('data-sk-t'), sd = a.getAttribute('data-sk-d');
      openErindiVisun('gogn', bldgByName(sb), 'Óska eftir uppfærðri skýrslu: ' + (st || 'skýrsla') + (sd ? ' frá ' + sd : '') + (sb ? ' — ' + sb : '') + '. ', [{ t: 'skyrsla', docId: did || null, txt: [st, sd].filter(Boolean).join(' ') || null }]);
    }
  });

  // Viðbótarupplýsingar skýrslu: tæki í skýrslu, það sem var unnið (úr reikningi) og athugasemdir af vinnublaði. Opnast með „Nánar“.
  function vidbotPanel(v) {
    if (!v) return '';
    function lst(L) { return L.map(function (x) { return '<li><span>' + esc(x[0]) + '</span><b>' + esc(x[1]) + '</b></li>'; }).join(''); }
    return '<div class="vb-panel hidden">' +
      (v.taeki && v.taeki.length ? '<h5>Tæki í skýrslunni</h5><ul class="vb-l">' + lst(v.taeki) + '</ul>' : '') +
      (v.unnid && v.unnid.length ? '<h5>Unnið' + (v.reikn ? ' · reikningur <a href="#" data-vis-reikn="1">' + esc(v.reikn) + '</a>' : '') + '</h5><ul class="vb-l">' + lst(v.unnid) + '</ul>' : '') +
      (v.vinnublad && v.vinnublad.length ? '<h5>Af vinnublaðinu</h5><ul class="vb-n">' + v.vinnublad.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : '') +
      (v.munur && v.munur.length ? '<h5>Munur frá fyrri skoðun</h5><ul class="vb-n">' + v.munur.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : '') + '</div>';
  }
  function vidbotHtml(r) {
    if (!r || !r.vidbot) return '';
    return '<div class="vb-wrap"><button type="button" class="vb-open" aria-expanded="false">Nánar</button>' + vidbotPanel(r.vidbot) + '</div>';
  }
  document.addEventListener('click', function (e) {
    var rv = e.target.closest && e.target.closest('.vb-panel [data-vis-reikn]');
    if (rv) { e.preventDefault(); e.stopPropagation(); goView('reikningar'); window.scrollTo(0, 0); return; }
    var b = e.target.closest && e.target.closest('.vb-open'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    var p = b.parentNode.querySelector('.vb-panel'); if (!p) return;
    var open = p.classList.toggle('hidden') === false;
    b.setAttribute('aria-expanded', open ? 'true' : 'false'); b.textContent = open ? 'Fela' : 'Nánar';
  }, true);

  /* ── nav / lang / logout ── */
  var VIEWS = ['yfirlit', 'dagatal', 'vinnusvaedi', 'eldvarnabok', 'skyrslur', 'reikningar', 'verkbeidnir', 'erindi', 'serkjor', 'skilabod'];
  function goView(v) {
    document.querySelectorAll('nav .tab').forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-view') === v); });
    VIEWS.forEach(function (name) { $('#v-' + name).classList.toggle('hidden', name !== v); });
  }
  // „Skjöl" á Yfirliti → Skýrslur síaðar á þá byggingu (smellir á sama flís og notandinn myndi gera).
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-skjol]'); if (!a) return;
    e.preventDefault();
    var n = a.getAttribute('data-skjol'); goView('skyrslur'); window.scrollTo(0, 0);
    var chips = document.querySelectorAll('#v-skyrslur .chip'), hit = null;
    chips.forEach(function (c) { if (c.getAttribute('data-b') === n) hit = c; });
    if (hit) hit.click(); else { chips.forEach(function (c) { c.classList.toggle('on', c.getAttribute('data-b') === ''); }); renderSkyrslur(n); }
  });
  function wireNav() {
    document.querySelectorAll('nav .tab').forEach(function (t) {
      t.onclick = function () {
        document.querySelectorAll('nav .tab').forEach(function (x) { x.classList.remove('on'); });
        t.classList.add('on');
        var v = t.getAttribute('data-view');
        VIEWS.forEach(function (name) {
          $('#v-' + name).classList.toggle('hidden', name !== v);
        });
        window.scrollTo(0,0);
        if(v==='dagatal') GattCalendar.center();
      };
    });
    $('#logoutBtn').onclick = function () {
      if (state.demo) return;
      fetch('/api/gatt-login', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'logout' }) })
        .then(function () { notifySession(); location.reload(); });
    };
    // EN/IS þýðingar ekki komnar — takki sem gerir ekkert er falinn þar til þær koma (09.10.2026).
    var lb = $('#langBtn'); if (lb) lb.style.display = 'none';
    $('#msg-form').onsubmit = function (e) {
      e.preventDefault();
      var inp = $('#msg-input'), text = inp.value.trim();
      if (!text) return;
      if (state.demo) {
        state.data.messages.push({ sender: 'kunni', author_name: 'Þú', body: text, created_at: new Date().toISOString() });
        renderMessages(state.data.messages); inp.value = ''; return;
      }
      var btn = e.target.querySelector('button'); btn.disabled = true;
      var purl = apiUrl();
      fetch(purl, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body: text }) })
        .then(function (r) { return r.json(); })
        .then(function () {
          state.data.messages.push({ sender: 'kunni', author_name: state.data.account.name || 'Þú', body: text, created_at: new Date().toISOString() });
          renderMessages(state.data.messages); inp.value = '';
        })
        .catch(function () {})
        .then(function () { btn.disabled = false; });
    };
  }

  function showDemoRibbon() {
    var style=document.createElement('style');
    style.textContent='#logoutBtn,#adgBtn,[data-act="adg"],.sk-bidja{display:none!important} .demo-ribbon{pointer-events:none} #syniskjal{box-sizing:border-box;width:min(470px,92vw);max-height:88dvh;overflow:auto;border:0;border-radius:18px;color:#102f49;background:#fff;padding:0;box-shadow:0 18px 55px #02172855;font:15px/1.55 system-ui} #syniskjal::backdrop{background:#021b35aa} #syniskjal header{display:flex;justify-content:space-between;align-items:center;padding:14px 22px;color:white;background:#0e3453} #syniskjal button{font:inherit;color:white;background:#ffffff1c;border:1px solid #ffffff44;border-radius:8px;padding:5px 13px;cursor:pointer} #syniskjal article{padding:22px} #syniskjal img{width:100%;height:148px;object-fit:cover;border-radius:10px} #syniskjal h2{font:bold 22px/1.2 system-ui;margin:14px 0 5px;color:#0b3150} #syniskjal p{margin:10px 0} #syniskjal small{display:block;color:#49647a} #syniskjal strong{color:#0e5274}';
    document.head.appendChild(style);
    var modal=document.createElement('dialog');
    modal.id='syniskjal'; modal.setAttribute('aria-labelledby','syniheiti');
    document.body.appendChild(modal);
    modal.addEventListener('click',function(e){if(e.target===modal||e.target.closest('button'))modal.close();});
    document.addEventListener('click',function(e){
      var el=e.target.closest('[data-syniskjal]');if(!el)return;
      e.preventDefault();
      var id=el.dataset.syniskjal;
      var doc=DEMO.reports.concat(DEMO.invoices).find(function(d){return d.docId===id;});
      if(!doc)return;
      var b=DEMO.buildings.find(function(b){return b.id===doc.fid;});
      modal.innerHTML='<header><b>Sólbrík · Sýnishorn</b><button type="button" autofocus>Loka</button></header><article>'+
        '<img alt="" src="'+esc(b.eign.mynd)+'"><h2 id="syniheiti">'+(doc.nr?'Reikningur '+esc(doc.nr):'Úttektarskýrsla')+'</h2>'+
        '<small>'+esc(fmtDate(doc.dags))+' · '+esc(b.nafn)+' · '+esc(b.heimilisfang)+'</small><p><strong>'+esc(doc.tegund)+'</strong></p>'+
        (doc.nr?'<p>'+esc(doc.lysing)+'</p><p><b>'+esc(fmtKr(doc.upphaed))+'</b> · '+(doc.stada==='greitt'?'Greitt':'Ógreitt')+'</p>':
        '<p>'+(doc.kind==='uttektarskyrsla'?b.sl+' slökkvitæki og '+b.slo+' brunaslöngur':esc(doc.magn)+' '+esc(doc.eining))+'</p><p>'+esc(doc.texti)+'</p>')+
        '<small>Skáldað dæmi. Skjalið hefur ekkert gildi.</small></article>';
      modal.showModal();
    });
    if(window.parent!==window && new URLSearchParams(location.search).get('kynning')==='1'){
      window.parent.postMessage('brunaholf:syni-tilbuid','*');
    }
    var r = document.createElement('div'); r.className = 'demo-ribbon'; r.textContent = 'Sýnishorn';
    document.body.appendChild(r);
  }

  function showOpenRibbon() {
    var r = document.createElement('div'); r.className = 'open-ribbon';
    r.innerHTML = svgIc('las', 1.9) + 'Opinn aðgangur — vefurinn læsist þegar lykilorð er sett';
    document.body.appendChild(r);
  }


  /* ── EIGNASÍÐA (portal_users.show_details + syn) ─────────────────────────────
     Smellur á eign opnar eignasíðu: yfirlit, teikningar hverrar hæðar (2D með merkjum
     eða vistuð 3D-mynd, stækka + sækja), greining teikninga, tækjaskrá, skýrslur og
     reikningar. syn (valið á gatt-admin) ræður hvaða hlutar sjást. */
  // Verkfæraskráin (gatt/verkfaeri.js, hlaðin á undan): lykill → sjálfgefið; ótilbúið tól er alltaf slökkt
  var SYN_DEF = {};
  (window.GATT_VERKFAERI || []).forEach(function (v) { SYN_DEF[v.k] = !!(v.sjalfgefid && v.tilbuid); });
  var SYN_TILBUID = {}; (window.GATT_VERKFAERI || []).forEach(function (v) { SYN_TILBUID[v.k] = !!v.tilbuid; });
  function synOf() {
    var a = (state.data && state.data.account) || {}, s = {};
    Object.keys(SYN_DEF).forEach(function (k) { s[k] = (a.syn && typeof a.syn[k] === 'boolean' ? a.syn[k] : SYN_DEF[k]) && SYN_TILBUID[k]; });
    return s;
  }
  var drOpen = -1, drB = null;
  function bldgAt(i) { return ((state.data && state.data.buildings) || [])[i] || null; }

  // Myndir sóttar einu sinni á lotu (sama blað á oft margar hæðir)
  var myndir = {};
  // Hreint PDF (Hafnarfjörður o.fl.: teikn-mynd skilar PDF-inu sjálfu, sem <img> sýnir ekki) er teiknað
  // með pdf.js eins og í Teikningu appsins (435 TeiknGaedi): sama PDF-leið (teikn-pdf) og sama útgáfa.
  // Kvarðinn reiknast af breidd strigans á móti frum.b, svo skurður og merki lenda rétt.
  var PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
  function pdfSlod(url) {
    try {
      var u = new URL(url, location.href), inn = u.searchParams.get('url') || '';
      if (!/teikn-mynd/.test(u.pathname) || !inn || !/\.pdf$/i.test(new URL(inn).pathname)) return '';
      return '/.netlify/functions/teikn-pdf?url=' + encodeURIComponent(inn);
    } catch (_) { return ''; }
  }
  var pdfJsP = null;
  function saekjaPdfJs() {
    if (window.pdfjsLib) return Promise.resolve();
    if (!pdfJsP) pdfJsP = new Promise(function (res, rej) {
      var sk = document.createElement('script'); sk.src = PDFJS + 'pdf.min.js';
      sk.onload = function () { try { window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js'; } catch (_) {} res(); };
      sk.onerror = function () { pdfJsP = null; rej(new Error('pdf.js')); };
      document.head.appendChild(sk);
    });
    return pdfJsP;
  }
  function rastaPdf(slod, hlid) {
    return saekjaPdfJs()
      .then(function () { return fetch(slod); })
      .then(function (r) { if (!r.ok) throw new Error('pdf'); return r.arrayBuffer(); })
      .then(function (buf) { return window.pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise; })
      .then(function (doc) { return doc.getPage(1); })
      .then(function (sida) {
        var v0 = sida.getViewport({ scale: 1 }), vp = sida.getViewport({ scale: hlid / Math.max(v0.width, v0.height, 1) });
        var cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(vp.width)); cv.height = Math.max(1, Math.round(vp.height));
        var cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
        return sida.render({ canvasContext: cx, viewport: vp }).promise.then(function () { return cv; });
      });
  }
  function hladaMynd(url) {
    if (!myndir[url]) {
      var ps = pdfSlod(url);
      myndir[url] = (ps ? rastaPdf(ps, 3000) : new Promise(function (res, rej) {
        var i = new Image();
        i.onload = function () { res(i); };
        i.onerror = function () { rej(new Error('mynd')); };
        i.src = url;
      })).catch(function (e) { delete myndir[url]; throw e; });
    }
    return myndir[url];
  }
  // Teikning hæðar á striga: skurður (frumdílar → myndadílar) og merkin í lit tegundar — sama reikningur og 456 í appinu
  function teiknaHaed(c, f, hamark) {
    return hladaMynd(f.mynd).then(function (img) {
      var nb = img.naturalWidth || img.width, nh = img.naturalHeight || img.height;
      var k0 = f.frum && f.frum.b > 0 ? nb / f.frum.b : 1;
      var sk = f.skurdur || { x: 0, y: 0, w: nb / k0, h: nh / k0 };
      var sx = Math.max(0, Math.min(nb - 2, sk.x * k0)), sy = Math.max(0, Math.min(nh - 2, sk.y * k0));
      var sw = Math.max(1, Math.min(nb - sx, sk.w * k0)), sh = Math.max(1, Math.min(nh - sy, sk.h * k0));
      var k = Math.min(1, (hamark || 1100) / Math.max(sw, sh));
      c.width = Math.max(1, Math.round(sw * k)); c.height = Math.max(1, Math.round(sh * k));
      var x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      x.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
      var r = f._bgr ? Math.max(5, Math.max(c.width, c.height) / 90) : Math.max(3.5, c.width / 130);
      (f.merki || []).forEach(function (m) {
        var mx = +m[0], my = +m[1];
        if (!isFinite(mx) || !isFinite(my)) return;
        if (mx <= 1 && my <= 1) { mx = mx * nb / k0; my = my * nh / k0; }   // eldri hlutfallsmerki
        var px = (mx - sk.x) * k0 * k, py = (my - sk.y) * k0 * k;
        if (px < -r || py < -r || px > c.width + r || py > c.height + r) return;
        x.beginPath(); x.arc(px, py, r, 0, 2 * Math.PI);
        x.fillStyle = m[2] || '#e11d2e'; x.fill();
        x.lineWidth = Math.max(1, r * 0.35); x.strokeStyle = '#fff'; x.stroke();
        // Búnaðargreining: auðkenni (ÚT3, S1 …) við merkið í stækkaðri teikningu og niðurhali
        if (f._bgr && m[3] && (hamark || 0) >= 2000) {
          x.font = '700 ' + Math.round(r * 1.25) + 'px ' + (getComputedStyle(document.body).getPropertyValue('--ui') || 'sans-serif'); x.textAlign = 'left'; x.textBaseline = 'middle';
          x.lineWidth = Math.max(2.5, r * 0.5); x.strokeStyle = '#fff'; x.lineJoin = 'round'; x.strokeText(String(m[3]), px + r * 1.35, py); x.fillStyle = '#111827'; x.fillText(String(m[3]), px + r * 1.35, py);
        }
      });
      // Verkbeiðnapunktar ofan á (eignagatt.js) — sami kvarði og merkin, svo smellur reiknast til baka í frumdíla
      if (window.GattPunktar) GattPunktar.teikna(c, f, { k0: k0, k: k, sk: sk, nb: nb, nh: nh });
      return c;
    });
  }
  // 3D-myndin (föst vinnumynd, vistuð án tækja) á striga með merkjunum ofan á — sama vörpun og 445 í appinu:
  // dílar frummyndar → heimur (kort) → mynd (cam = P·V, heild, rammi). Merkin standa á gólfinu (y = 0).
  function varpa3d(vp, u, v) {
    var k = vp.kort, e = vp.cam, wx = (u - k.sx) * k.f - k.gw / 2, wz = (v - k.sy) * k.f - k.gh / 2;
    var cx = e[0] * wx + e[8] * wz + e[12], cy = e[1] * wx + e[9] * wz + e[13], cw = e[3] * wx + e[11] * wz + e[15];
    return [(cx / cw + 1) / 2 * vp.heild[0] - vp.rammi[0], (1 - cy / cw) / 2 * vp.heild[1] - vp.rammi[1]];
  }
  var myndir3d = {};
  function hladaMynd3d(url) {
    if (!myndir3d[url]) myndir3d[url] = new Promise(function (res, rej) {
      var i = new Image(); i.crossOrigin = 'anonymous';   // svo niðurhalið (toBlob) megi lesa strigann
      i.onload = function () { res(i); }; i.onerror = function () { delete myndir3d[url]; rej(new Error('mynd')); };
      i.src = url;
    });
    return myndir3d[url];
  }
  function ma3dMerki(f) { return !!(f && f.threed && f.threed.vp && f.merki && f.merki.length); }
  function teikna3d(c, f, hamark) {
    return hladaMynd3d(f.threed.url).then(function (img) {
      var nb = img.naturalWidth || img.width, nh = img.naturalHeight || img.height, vp = f.threed.vp;
      var k = Math.min(1, (hamark || 1100) / Math.max(nb, nh));
      c.width = Math.max(1, Math.round(nb * k)); c.height = Math.max(1, Math.round(nh * k));
      var x = c.getContext('2d'); x.drawImage(img, 0, 0, c.width, c.height);
      var kx = c.width / (f.threed.b || nb), ky = c.height / (f.threed.h || nh), r = Math.max(4.5, c.width / 110);
      (f.merki || []).forEach(function (m) {
        var mx = +m[0], my = +m[1];
        if (!isFinite(mx) || !isFinite(my)) return;
        if (mx <= 1 && my <= 1) { mx = vp.kort.sx + mx * vp.kort.sw; my = vp.kort.sy + my * vp.kort.sh; }   // eldri hlutfallsmerki
        var q = varpa3d(vp, mx, my), px = q[0] * kx, py = q[1] * ky;
        if (!isFinite(px) || !isFinite(py) || px < -r || py < -r || px > c.width + r || py > c.height + r) return;
        x.beginPath(); x.arc(px, py, r, 0, 2 * Math.PI);
        x.fillStyle = m[2] || '#e11d2e'; x.fill();
        x.lineWidth = Math.max(1.5, r * 0.4); x.strokeStyle = '#fff'; x.stroke();
      });
      return c;
    });
  }
  function synaHaed(box, f, ham, hamark) {
    if (ham === '3d' && ma3dMerki(f)) {
      var c3 = document.createElement('canvas'); c3.setAttribute('aria-label', '3D · ' + (f.nafn || ''));
      box.innerHTML = '<div class="ft">Sæki 3D-mynd…</div>';
      teikna3d(c3, f, hamark).then(function () { box.innerHTML = ''; box.appendChild(c3); },
        function () { box.innerHTML = '<img alt="3D · ' + esc(f.nafn) + '" src="' + esc(f.threed.url) + '">'; });   // næst ekki á striga: myndin ein, eins og áður
      return;
    }
    if (ham === '3d' && f.threed) {
      box.innerHTML = '<img alt="3D · ' + esc(f.nafn) + '" src="' + esc(f.threed.url) + '">';
      box.firstChild.onerror = function () { box.innerHTML = '<div class="ft">3D-myndin fannst ekki</div>'; };
      return;
    }
    if (!f.mynd) { box.innerHTML = '<div class="ft">Engin teikning á hæðinni</div>'; return; }
    box.innerHTML = '<div class="ft">Sæki teikningu…</div>';
    var c = document.createElement('canvas');
    teiknaHaed(c, f, hamark).then(function () { box.innerHTML = ''; box.appendChild(c); },
      function () { box.innerHTML = '<div class="ft">Teikningin opnast ekki í forskoðun</div>'; });
  }
  function nafnSkrar(b, f, ext) {
    return (String((b && b.nafn) || 'eign') + ' - ' + String(f.nafn || 'hæð')).replace(/[\\/:*?"<>|]+/g, '').trim() + ext;
  }
  function vistaBlob(blob, nafn) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nafn;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  // Sækja: 3D = vistaða myndin; teikning = hæðin teiknuð í hárri upplausn með merkjunum (PNG)
  function saekja(b, f, ham) {
    if (ham === '3d' && ma3dMerki(f)) {
      var c3 = document.createElement('canvas');
      teikna3d(c3, f, 3200).then(function () {
        c3.toBlob(function (bl) { if (bl) vistaBlob(bl, nafnSkrar(b, f, ' (3D).jpg')); else toast('Ekki tókst að sækja myndina'); }, 'image/jpeg', 0.92);
      }, function () { window.open(f.threed.url, '_blank', 'noopener'); });
      return;
    }
    if (ham === '3d' && f.threed) {
      fetch(f.threed.url).then(function (r) { if (!r.ok) throw 0; return r.blob(); })
        .then(function (bl) { vistaBlob(bl, nafnSkrar(b, f, f.threed.ending || ' (3D).jpg')); }, function () { window.open(f.threed.url, '_blank', 'noopener'); });
      return;
    }
    if (!f.mynd) return;
    toast('Útbý teikninguna…');
    var c = document.createElement('canvas');
    teiknaHaed(c, f, 3200).then(function () {
      c.toBlob(function (bl) { if (bl) vistaBlob(bl, nafnSkrar(b, f, '.png')); else toast('Ekki tókst að sækja teikninguna'); }, 'image/png');
    }, function () { toast('Teikningin opnast ekki'); });
  }

  // Spjöldin teiknuð aðeins þegar þau sjást
  var sjonarhorn = typeof IntersectionObserver === 'function' ? new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      sjonarhorn.unobserve(e.target);
      var k = e.target; synaHaed(k.querySelector('.fm'), k._f, k._ham);
    });
  }, { rootMargin: '200px' }) : null;

  function haedarSpjald(b, f, j, syn) {
    var both = !!(f.mynd && f.threed);
    var k = document.createElement('div');
    k.className = 'fcard' + (j >= 5 ? ' umfram' : '');
    f._fid = b.id; f._haed = (b.teikning || []).indexOf(f);   // hvaða eign og hæð — fyrir verkbeiðnapunkta
    k._f = f; k._ham = f.threed && (!f.mynd || syn.threed) ? '3d' : 'teikning';
    if (!f.mynd) k._ham = '3d';
    k.innerHTML = '<div class="fcard-h"><span>' + esc(f.nafn || ((j + 1) + '. hæð')) + (f.mynd && f.merki ? '<small>' + tala(f.merki.length, 'merki', 'merki') + '</small>' : '') + '</span>' +
      (both ? '<span class="fseg"><button type="button" data-ham="teikning">Teikning</button><button type="button" data-ham="3d">3D</button></span>' : '') + '</div>' +
      '<div class="fm" title="Stækka"><div class="ft">…</div></div>' +
      (syn.nidurhal ? '<div class="fcard-f"><button type="button" class="dl">' + svgIc('pdf', 1.8) + 'Sækja</button></div>' : '');
    function merkja() { k.querySelectorAll('.fseg button').forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-ham') === k._ham); }); }
    merkja();
    k.querySelectorAll('.fseg button').forEach(function (x) {
      x.onclick = function (e) { e.stopPropagation(); k._ham = x.getAttribute('data-ham'); merkja(); synaHaed(k.querySelector('.fm'), f, k._ham); };
    });
    k.querySelector('.fm').onclick = function (e) { if (window.GattPunktar && GattPunktar.smellur(e, f, b)) return; opnaLb(b, f, k._ham); };
    var dl = k.querySelector('.dl'); if (dl) dl.onclick = function () { saekja(b, f, k._ham); };
    if (window.GattPunktar) GattPunktar.spjald(k, b, f);
    if (sjonarhorn) sjonarhorn.observe(k); else synaHaed(k.querySelector('.fm'), f, k._ham);
    return k;
  }

  function openDrawer(i) {
    var b = bldgAt(i); if (!b) return;
    drOpen = i; drB = b;
    setjaHero(b); drFotur(false);
    var syn = synOf();
    $('#dr-name').textContent = b.nafn || '';
    $('#dr-addr').textContent = b.heimilisfang || '';
    var html = '';
    // Yfirlit
    // 26.10.2026 (Agnar: „Tæki: 12/2026 … smá óljóst — hafa Tæki skoðað síðast 12/2025, skoðað næst 12/2026"): hver lína ber
    // bæði síðustu skoðun (sidastaSkodunLinur) og næstu (nt), merkt skýrt.
    var ntParts = (b.nt || '').split('|').filter(Boolean);
    var sidast = {}; sidastaSkodunLinur(b).forEach(function (p) { if (!sidast[p[0]]) sidast[p[0]] = p[1]; });
    var nextHtml = ntParts.map(function (line) {
      var kv = line.split(':'); var lbl = kv.shift().trim(), val = kv.join(':').trim();
      if (val === EKKI_SKRAD && (sidast[lbl] || EKKI_SKRAD) === EKKI_SKRAD) {
        return '<div><span class="lbl">' + esc(lbl) + ':</span> <b>ekki skráð</b> <span class="dim">— engin skoðun skráð hjá okkur</span></div>';
      }
      return '<div><span class="lbl">' + esc(lbl) + ':</span> skoðað síðast <b>' + esc(sidast[lbl] || '—') + '</b> <span class="dim">·</span> skoðað næst <b>' + esc(val) + '</b></div>';
    }).join('');
    html += '<section class="dsec"><h4>Yfirlit</h4><div class="dkpis">' +
      '<div class="dk"><div class="k">Slökkvitæki</div><div class="v">' + (b.sl != null ? b.sl : '—') + '</div></div>' +
      '<div class="dk"><div class="k">Brunaslöngur</div><div class="v">' + (b.slo != null ? b.slo : '—') + '</div></div>' +
      // 23.10.2026: einingafjöldi kerfisins (skýrslan ræður, áskriftarkortið varaleið — sama tala og í appinu) í stað bara „Já"
      '<div class="dk"><div class="k">Brunakerfi</div><div class="v">' + (b.br ? (b.bru_ein ? String(b.bru_ein) : 'Já') : '—') + '</div>' +
        (b.br && b.bru_ein ? '<div class="k" style="margin-top:6px">einingar í kerfinu · ' + (b.bru_ein_heimild === 'skyrsla' ? 'skoðun' : 'áskrift') + '</div>' : (b.br && b.bru_lysing ? '<div class="k" style="margin-top:6px">' + esc(b.bru_lysing) + '</div>' : '')) + '</div>' +
      // 23.10.2026 (Agnar: „hafa fjölda eininga líka ef það eru til tölur"): eignarhlutar úr fasteignaskrá HMS
      '<div class="dk" id="dk-ein"' + (b.eign && b.eign.einingar ? '' : ' hidden') + '><div class="k">Einingar</div><div class="v">' + esc(b.eign && b.eign.einingar ? b.eign.einingar : '—') + '</div><div class="k" style="margin-top:6px">eignarhlutar · fasteignaskrá</div></div></div>' +
      '<div class="dnext">' + (b.services?.length ? '' : '<div class="next">' + (nextHtml || '<span class="dim">Næsta skoðun ekki skráð</span>') + '</div>') + inspectionYears(b) + '</div></section>';
    // Hlutarnir eru merktir (seg) og raðast í lokin: TEIKNINGAR efst, allar GREININGAR neðst (Agnar 22.10.2026)
    function seg(n) { html += '\u0001' + n + '\u0001'; }
    if(b.services?.length) html+='<section class="dsec gs-detail" data-v2t="yfirlit skodanir brunavarnir" data-v2w="w3" data-v2s="gsservices" style="--v2o:1"><h4>Skoðanir eftir þjónustu</h4>'+GattPlan.detail(b)+GattPlan.book(b)+GattOverview.files(b,state.data,syn,docLink,fmtDate)+'</section>';
    seg('um'); html += umEignina(b);
    seg('grfast'); html += (window.GattGreining ? GattGreining.eignHtml(b) : '');
    seg('kerfi'); html += kerfiHtml(b, false);
    seg('vidhald'); html += (window.GattVidhald ? GattVidhald.eignHtml(b) : '');
    seg('erindi'); html += erindiHtml(b);
    seg('eb'); html += ebMinni(b);
    seg('vidbot'); html += (window.GattVidbot ? GattVidbot.eignHtml(b) : '');
    seg('saga'); html += (window.GattSaga ? GattSaga.eignHtml(b) : '');
    seg('skyrsla'); html += (window.GattSkyrsla ? GattSkyrsla.eignHtml(b) : '');
    seg('teikn');   // Teikningar
    var tk = (b.teikning || []).filter(function (f) { return f && (f.mynd || f.threed); });
    var gf = syn.greining ? (b.teikning || []).filter(function (f) { return f && f.greining; }) : [];
    // Greining birtist aðeins þegar eitthvað er merkt á teikningarnar (annars tafla full af núllum)
    if (!gf.some(function (f) { var g = f.greining; return Object.keys(g.taeki || {}).length || Object.keys(g.merki || {}).length || g.ei60 || g.ei30; })) gf = [];
    var lit = {};
    gf.forEach(function (f) { [f.greining.taeki, f.greining.merki].forEach(function (o) { Object.keys(o || {}).forEach(function (l) { lit[l] = o[l].c; }); }); });
    if (tk.length) {
      html += '<section class="dsec"><h4>Teikningar <span class="cnt">' + tala(tk.length, 'hæð', 'hæðir') + '</span></h4><div class="tgrid" id="dr-tk"></div>' +
        (Object.keys(lit).length ? '<div class="legend">' + Object.keys(lit).map(function (l) { return '<span><i class="gdot" style="background:' + esc(lit[l]) + '"></i>' + esc(l) + '</span>'; }).join('') + '</div>' : '') +
        '</section>';
    }
    // Búnaðargreining (gatt/bunadargreining.js)
    seg('bgr'); html += (window.GattBgr ? GattBgr.eignHtml(b) : '');
    seg('gf');   // Greining teikninga
    if (gf.length) {
      var tot = {}, ei60 = 0, ei30 = 0;
      gf.forEach(function (f) {
        [f.greining.taeki, f.greining.merki].forEach(function (o) { Object.keys(o || {}).forEach(function (l) { tot[l] = tot[l] || { n: 0, c: o[l].c }; tot[l].n += o[l].n; }); });
        ei60 += f.greining.ei60 || 0; ei30 += f.greining.ei30 || 0;
      });
      var chips = Object.keys(tot).sort(function (a, c) { return tot[c].n - tot[a].n; }).map(function (l) {
        return '<span class="gchip"><i class="gdot" style="background:' + esc(tot[l].c) + '"></i><b>' + tot[l].n + '</b>' + esc(l) + '</span>';
      }).join('') +
        (ei60 ? '<span class="gchip"><i class="gdot" style="background:#dc2626"></i><b>' + ei60 + '</b>Eldveggir EI-60</span>' : '') +
        (ei30 ? '<span class="gchip"><i class="gdot" style="background:#f97316"></i><b>' + ei30 + '</b>Eldveggir EI-30</span>' : '');
      var summa = function (o) { return Object.keys(o || {}).reduce(function (n, l) { return n + o[l].n; }, 0); };
      html += '<section class="dsec"><h4>Greining teikninga</h4>' + (chips ? '<div class="gsum">' + chips + '</div>' : '') +
        '<div class="dpanel"><table><thead><tr><th>Hæð</th><th class="r">Tæki</th><th class="r">Merki</th><th class="r">Eldveggir</th></tr></thead><tbody>' +
        gf.map(function (f) {
          var e = (f.greining.ei60 || 0) + (f.greining.ei30 || 0);
          return '<tr><td style="font-weight:600;color:var(--ink)">' + esc(f.nafn) + '</td><td class="num r">' + summa(f.greining.taeki) + '</td><td class="num r">' + summa(f.greining.merki) + '</td><td class="num r">' + (e || '—') + '</td></tr>';
        }).join('') + '</tbody></table></div>' +
        '<div class="gnote">Samantekt úr merkingum Slökkvitækja ehf. á teikningum hússins.</div></section>';
    }
    seg('thorf'); html += thorfHtml(b, syn);
    seg('bunadur');   // Búnaður
    if (syn.taeki && Array.isArray(b.equipment)) {
      var eq = b.equipment;
      var groups = {}, order = [];
      eq.forEach(function (e) { var k = (e.tegund || 'Tæki') + (e.staerd ? ' ' + e.staerd : ''); if (!groups[k]) { groups[k] = 0; order.push(k); } groups[k]++; });
      html += '<section class="dsec"><h4>Búnaður <span class="cnt">' + (eq.length ? tala(eq.length, 'tæki', 'tæki') : '') + (b.prufa ? ' · sýnishorn' : '') + '</span></h4>';
      if (!eq.length) html += '<div class="dpanel"><div class="dempty">Engin tæki skráð á þessa eign.</div></div>';
      else {
        html += '<div class="eqsum">' + order.map(function (k) { return tegundPilla(k).replace('</span>', ' <b>× ' + groups[k] + '</b></span>'); }).join('') + '</div>';
        // Listinn er samanbrotinn sjálfgefið (Agnar 27.10): samantektarpillurnar segja söguna, listinn opnast við smell
        html += '<details class="eq-fold"><summary class="kj-meira">Sýna tækjalistann (' + eq.length + ')</summary>' +
          '<div class="dpanel"><table><thead><tr><th>Tegund</th><th>Staðsetning</th><th>Síðast skoðað</th><th>Næst skv. tækjaskrá</th></tr></thead><tbody>' +
          eq.map(function (e) {
            return '<tr><td><div style="font-weight:600;color:var(--ink)">' + esc(e.tegund || '—') + (e.staerd ? ' <span class="dim" style="font-weight:500">' + esc(e.staerd) + '</span>' : '') + '</div>' +
              (e.nr ? '<div class="eq-nr">Nr. ' + esc(e.nr) + '</div>' : '') + (e.lan ? '<div class="eq-nr">Lánstæki</div>' : '') + '</td>' +
              '<td class="eq-loc">' + (e.stadsetning ? esc(e.stadsetning) : '—') + '</td>' +
              '<td class="num">' + esc(fmtDate(e.sidast)) + '</td>' +
              '<td class="num">' + esc(fmtDate(e.naest)) + '</td></tr>';
          }).join('') + '</tbody></table></div></details>';
      }
      html += '</section>';
    }
    seg('sodsaga'); html += skodanasagaHtml(b, !!syn.skjol);
    seg('skre');   // Skýrslur og reikningar eignarinnar
    if (syn.skjol) {
      var reps = (state.data.reports || []).filter(function (r) { return r.bygging === b.nafn; });
      html += '<section class="dsec"><h4>Skýrslur <span class="cnt">' + (reps.length ? tala(reps.length, 'skýrsla', 'skýrslur') : '') + '</span></h4><div class="dpanel">' +
        (reps.length ? reps.map(function (r) {
          return '<div class="drow"><span class="dd">' + esc(skManTxt(r)) + '</span><span class="grow">' + tegundPilla(r.tegund) + (r.magn != null ? ' <span class="dim">' + esc(r.magn) + ' ' + esc(r.eining || 'tæki') + '</span>' : '') + '</span>' + docLink('PDF', r.docId) + '</div>';
        }).join('') : '<div class="dempty">Engar skýrslur skráðar.</div>') + '</div></section>';
      var sams = (state.data.samningar || []).filter(function (r) { return r.bygging === b.nafn; });
      if (sams.length) {
        html += '<section class="dsec"><h4>Þjónustusamningar <span class="cnt">' + tala(sams.length, 'samningur', 'samningar') + '</span></h4><div class="dpanel">' +
          sams.map(function (r) {
            return '<div class="drow"><span class="dd">' + esc(fmtDate(r.dags)) + '</span><span class="grow">' + tegundPilla('Þjónustusamningur') + '</span>' + (r.docId || state.demo ? docLink('PDF', r.docId) : '') + '</div>';
          }).join('') + '</div></section>';
      }
      var invs = (state.data.invoices || []).filter(function (r) { return r.bygging === b.nafn; });
      if (invs.length) {
        html += '<section class="dsec"><h4>Reikningar <span class="cnt">' + tala(invs.length, 'reikningur', 'reikningar') + '</span></h4><div class="dpanel">' +
          invs.map(function (r) {
            return '<div class="drow"><span class="dd">' + esc(fmtDate(r.dags)) + '</span><span class="grow"><span class="kt">' + esc(r.nr || '—') + '</span> <span class="dim">' + esc(r.lysing || '') + '</span></span>' +
              '<span class="num" style="font-weight:600;color:var(--ink)">' + (r.upphaed != null ? esc(fmtKr(r.upphaed)) : '') + '</span>' + stadaPilla(r) + (r.docId || state.demo ? docLink('PDF', r.docId) : '') + '</div>';
          }).join('') + '</div></section>';
      }
    }
    // RÖÐ (Agnar 22.10): mikilvægast fyrst — tækjastaða (yfirlit), erindi + senda erindi, eldvarnabók → teikningar → slökkvitækjayfirlit (búnaður, saga, skýrslur) → GREININGAR neðst
    var segs = {}, nm = 'yfirlit';
    html.split(/\u0001(\w+)\u0001/).forEach(function (x, i) { if (i % 2) nm = x; else segs[nm] = (segs[nm] || '') + x; });
    var ROD = ['yfirlit', 'erindi', 'eb', 'bgr', 'teikn', 'bunadur', 'sodsaga', 'skre', 'saga', 'skyrsla', 'vidhald', 'vidbot', 'um'];
    var GREININGAR = ['grfast', 'kerfi', 'gf', 'thorf'];
    var grHtml = GREININGAR.map(function (k) { return segs[k] || ''; }).join('');
    html = ROD.map(function (k) { return segs[k] || ''; }).join('') + (grHtml.replace(/\s+/g, '') ? '<div class="dgrp">Greiningar</div>' + grHtml : '');
    $('#dr-body').innerHTML = html;
    if (window.GattGreining) GattGreining.lifga(b);
    if (window.GattBgr) GattBgr.lifga(b);
    var g = $('#dr-tk');
    if (g) {
      tk.forEach(function (f, j) { g.appendChild(haedarSpjald(b, f, j, syn)); });
      if (tk.length > 5) {
        var fl = document.createElement('button'); fl.type = 'button'; fl.className = 'kbtn';
        var lokad = 'Sjá fleiri hæðir (' + (tk.length - 5) + ')';
        fl.textContent = lokad;
        fl.onclick = function () { var a = g.classList.toggle('allar'); fl.textContent = a ? 'Sýna færri' : lokad; };
        g.appendChild(fl);
      }
    }
    $('#dr-body').scrollTop = 0;
    $('#dr-scrim').classList.remove('hidden');
    $('#drawer').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }
  function closeDrawer() {
    drOpen = -1;
    $('#dr-scrim').classList.add('hidden');
    $('#drawer').classList.add('hidden');
    if ($('#er-modal').classList.contains('hidden') && $('#lb').classList.contains('hidden')) document.body.style.overflow = '';
  }

  /* ── Teikning í fullri stærð ── */
  var lbS = null;
  function lbMerkja() { document.querySelectorAll('#lb-seg button').forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-ham') === lbS.ham); }); }
  function opnaLb(b, f, ham) {
    lbS = { b: b, f: f, ham: ham };
    $('#lb-name').textContent = (b.nafn || '') + ' · ' + (f.nafn || '');
    $('#lb-seg').classList.toggle('hidden', !(f.mynd && f.threed));
    $('#lb-dl').classList.toggle('hidden', !synOf().nidurhal);
    lbMerkja();
    $('#lb').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    synaHaed($('#lb-m'), f, ham, 2600);
    if (window.GattPunktar) GattPunktar.lbOpin(b, f, ham);
  }
  function lokaLb() {
    if (window.GattPunktar) GattPunktar.lbLokad();
    $('#lb').classList.add('hidden'); $('#lb-m').innerHTML = ''; lbS = null;
    if ($('#drawer').classList.contains('hidden') && $('#er-modal').classList.contains('hidden')) document.body.style.overflow = '';
  }
  document.querySelectorAll('#lb-seg button').forEach(function (x) {
    x.onclick = function () { if (!lbS) return; lbS.ham = x.getAttribute('data-ham'); lbMerkja(); synaHaed($('#lb-m'), lbS.f, lbS.ham, 2600); if (window.GattPunktar) GattPunktar.lbOpin(lbS.b, lbS.f, lbS.ham); };
  });
  $('#lb-dl').onclick = function () { if (lbS) saekja(lbS.b, lbS.f, lbS.ham); };
  $('#lb-x').onclick = lokaLb;
  $('#lb').addEventListener('mousedown', function (e) { if (e.target === this) lokaLb(); });

  /* ── ERINDI: fyrirspurn, verkbeiðni eða „bæta við þjónustu“ fyrir eign ───────
     Fer í skilaboðin (portal_messages) með eignina í fyrstu línu; verkbeiðni og
     þjónusta verða líka mál á Þjónustuborðinu (gatt.cjs, source 'gatt'). */
  var erB = null, erKind = 'fyrirspurn', erUtan = false;
  var ER_TXT = {
    fyrirspurn: { lbl: 'Fyrirspurn', ph: 'Skrifaðu fyrirspurnina hér…' },
    verkbeidni: { lbl: 'Lýsing (valfrjálst)', ph: 'T.d. hvaða tæki, hvenær hentar að koma…' },
    thjonusta: { lbl: 'Nánari lýsing (valfrjálst)', ph: 'T.d. fjöldi tækja, hæð, hvenær hentar…' },
    gogn: { lbl: 'Nánar (valfrjálst)', ph: 'T.d. hvaða ár, hvaða eignir, hver þarf gögnin…' },
    annad: { lbl: 'Erindi', ph: 'Skrifaðu erindið hér…' },
    reikningur: { lbl: 'Nánar (valfrjálst)', ph: 'T.d. reikningsnúmer, hvaða kennitala, hvað á að leiðrétta…' },
    pontun: { lbl: 'Nánar (valfrjálst)', ph: 'T.d. fjöldi, stærð, hvert á að afhenda og hver tekur á móti…' },
  };
  function setErKind(k) {
    if (k === 'verkbeidni' && (!synOf().verkbeidni || erUtan)) k = 'fyrirspurn';
    erKind = k;
    document.querySelectorAll('#er-seg button').forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-k') === k); });
    $('#er-svc').classList.toggle('hidden', k !== 'thjonusta');
    $('#er-vb').classList.toggle('hidden', k !== 'verkbeidni');
    $('#er-gogn').classList.toggle('hidden', k !== 'gogn');
    if ($('#er-pont')) $('#er-pont').classList.toggle('hidden', k !== 'pontun');
    if ($('#er-reikn')) $('#er-reikn').classList.toggle('hidden', k !== 'reikningur');
    $('#er-stad').classList.toggle('hidden', k !== 'verkbeidni');
    $('#er-lbl').textContent = ER_TXT[k].lbl;
    $('#er-text').placeholder = ER_TXT[k].ph;
  }
  function openErindi(i, kind) { openErindiB(bldgAt(i), kind); }
  /* Verkbeiðni opnast SJÁLFGEFIÐ á teikningunum (Agnar 06.11.2026: „hafðu frekar default að verkbeiðnin komi upp á teikningar"):
     á eign með teikningar fer „Senda verkbeiðni" á Verkbeiðnir-síðuna með eignina valda — þar setur kúnninn punkt á hæðina
     (og getur valið „Verkbeiðni án teikningar"). Eign án teikninga / utan þjónustu fær áfram eyðublaðið. */
  function verkbeidniATeikningu(b) {
    if (!b || !window.GattPunktar || !GattPunktar.veljaEign) return false;
    if (((state.data && state.data.eignir_utan) || []).indexOf(b) > -1) return false;
    if (!synOf().verkbeidni) return false;
    if (!(b.teikning || []).some(function (f) { return f && f.mynd; })) return false;
    var tab = document.querySelector('nav .tab[data-view="verkbeidnir"]'); if (!tab || tab.classList.contains('hidden')) return false;
    closeDrawer(); closeErindi(); tab.click(); GattPunktar.veljaEign(b.id);
    return true;
  }
  function openErindiB(b, kind) {
    erB = b; erVisun = null;
    erUtan = !!(b && ((state.data && state.data.eignir_utan) || []).indexOf(b) > -1);
    $('#er-kick').textContent = erUtan ? 'Skrá eign í þjónustu' : 'Erindi til Slökkvitækja ehf.';
    $('#er-title').textContent = erB ? erB.nafn : 'Almennt erindi';
    $('#er-addr').textContent = erB ? (erB.heimilisfang || '') : '';
    $('#er-text').value = ''; $('#er-stad').value = '';
    document.querySelectorAll('#er-svc input, #er-vb input, #er-gogn input, #er-pont input, #er-reikn input').forEach(function (c) { c.checked = false; });
    $('#er-vb-k').classList.toggle('hidden', erUtan || !synOf().verkbeidni);
    setErKind(kind || 'fyrirspurn');
    $('#er-modal').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    setTimeout(function () { $('#er-text').focus(); }, 40);
  }
  function closeErindi() {
    $('#er-modal').classList.add('hidden');
    if ($('#drawer').classList.contains('hidden') && $('#lb').classList.contains('hidden')) document.body.style.overflow = '';
  }
  function toast(msg) {
    var t = $('#toast'); t.innerHTML = svgIc('hak', 2) + esc(msg); t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 2800);
  }
  // Sendir erindi (sama leið og Skilaboð-formið, líka í opnum ham). Skilar Promise<bool>.
  function sendErindi(text, kind, siteId, extra) {
    extra = extra || {};
    if (state.demo) {
      state.data.messages.push({ sender: 'kunni', author_name: 'Þú', body: text, created_at: new Date().toISOString() });
      (state.data.erindi = state.data.erindi || []).unshift({ id: Date.now(), fid: siteId || null, titill: KIND_HEAD[kind] || 'Erindi', lysing: extra.lysing || null, stada: 'mottekid', tegund: kind, dags: new Date().toISOString(), visun: extra.visun || [] });
      renderMessages(state.data.messages); renderEgYfir(); return Promise.resolve(true);
    }
    var purl = apiUrl();
    return fetch(purl, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body: text, kind: kind, site_id: siteId || null, titill: extra.titill || null, lysing: extra.lysing || null, visun: extra.visun || null }) })
      .then(function (r) { return r.ok ? r.json().catch(function () { return {}; }) : null; })
      .then(function (j) {
        var ok = !!j;
        if (ok && (j.erindi || j.mal)) {
          (state.data.erindi = state.data.erindi || []).unshift(j.erindi || { id: j.mal, fid: siteId || null, titill: KIND_HEAD[kind] || 'Erindi', stada: 'mottekid', tegund: kind, dags: new Date().toISOString() });
          renderYfirlit(state.data.buildings); renderEgYfir();
        }
        if (ok) {
          state.data.messages.push({ sender: 'kunni', author_name: (state.data.account && state.data.account.name) || 'Þú', body: text, created_at: new Date().toISOString() });
          renderMessages(state.data.messages);
        }
        return ok;
      })
      .catch(function () { return false; });
  }
  $('#er-seg').addEventListener('click', function (e) { var bt = e.target.closest('button[data-k]'); if (!bt) return; var k = bt.getAttribute('data-k'); if (k === 'verkbeidni' && verkbeidniATeikningu(erB)) return; setErKind(k); });
  $('#er-close').onclick = closeErindi;
  $('#er-modal').addEventListener('mousedown', function (e) { if (e.target === this) closeErindi(); });
  $('#er-form').onsubmit = function (e) {
    e.preventDefault();
    var msg = $('#er-text').value.trim(), stad = $('#er-stad').value.trim();
    var listi = erKind === 'thjonusta' ? '#er-svc' : erKind === 'verkbeidni' ? '#er-vb' : erKind === 'gogn' ? '#er-gogn' : erKind === 'pontun' ? '#er-pont' : erKind === 'reikningur' ? '#er-reikn' : null;
    var val = []; if (listi) document.querySelectorAll(listi + ' input:checked').forEach(function (c) { val.push(c.value); });
    var btn = $('#er-send'); btn.disabled = true;
    submitErindi({ kind: erKind, b: erB, val: val, stad: stad, msg: msg, visun: erVisun }, function (ok) {
      btn.disabled = false;
      if (ok) {
        closeErindi();
        if (erKind === 'thjonusta' && erB && erUtan) {
          erB.beidni = true; renderEignasafn();
          if (drB === erB && !$('#drawer').classList.contains('hidden')) openUtan(state.data.eignir_utan.indexOf(erB));
        }
      }
    });
  };
  $('#dr-close').onclick = closeDrawer;
  $('#dr-scrim').onclick = closeDrawer;
  document.querySelectorAll('[data-dr-erindi]').forEach(function (bt) {
    bt.onclick = function () { var k = bt.getAttribute('data-dr-erindi'); if (k === 'verkbeidni' && verkbeidniATeikningu(drB)) return; openErindiB(drB, k); };
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (!$('#lb').classList.contains('hidden')) lokaLb();
    else if (!$('#er-modal').classList.contains('hidden')) closeErindi();
    else if (!$('#sk-modal').classList.contains('hidden')) lokaSkra();
    else if (!$('#drawer').classList.contains('hidden')) closeDrawer();
  });
  // Yfirlit: „Erindi“ á hverri eign + smellur á röð opnar eignasíðuna (ef hakað á gatt-admin)
  document.addEventListener('click', function (e) {
    var t = e.target;
    const fault=t.closest('[data-bh-fault]');
    if(fault && drB && synOf().erindi){
      const svc=drB.services[Number(fault.dataset.bhFault)];
      if(svc)openErindiVisun('fyrirspurn',drB,'Bilun · '+svc.name+' · '+gataTxt(drB)+'\n',[]);
      return;
    }
    if(t.closest('[data-bh-print]')){GattOverview.monthly(state.data,synOf(),GattPlan,gataTxt,imgW);return;}
    const target=t.closest('[data-bh-state]');
    if(target){
      const id='status-'+target.dataset.bhState;
      yfSia.s=yfSia.s===id?'':id;
      document.querySelectorAll('[data-ysia]').forEach(el=>el.classList.toggle('on',el.dataset.ysia===yfSia.s));
      yfSiaBeita();return;
    }
    if(t.closest('[data-dt-go]') && synOf().dagatal!==false){document.querySelector('nav .tab[data-view=dagatal]').click();return;}
    const more=t.closest('[data-gs-out]');
    if(more){ const box=$('#eignasafn'); const on=box.hidden;box.hidden=!on;more.setAttribute('aria-expanded',String(on));more.textContent=more.textContent.slice(0,-1)+(on?'−':'+');return; }
    const open=t.closest('[data-gs-open],[data-gs-book]');
    if(open) {
      openDrawer(Number(open.dataset.gsOpen ?? open.dataset.gsBook));
      if(open.hasAttribute('data-gs-book')) requestAnimationFrame(()=>{
        const node=$('#dr-body .gs-book');
        if(node){
          node.open=true;
          const body=$('#dr-body');
          body.scrollTop+=node.getBoundingClientRect().top-body.getBoundingClientRect().top-8;
        }
      });
      return;
    }
    // 30.12.2026: þjónustubókin prentast í nýja útlitinu; gamla prentið (afrit af .gs-log) er varaleiðin í bokPrenta.
    if(t.closest('[data-gs-print]')){
      bokPrenta(t);
      return;
    }
    var er = t.closest && t.closest('[data-erindi-b]');
    if (er) {
      e.preventDefault();
      var ebi = Number(er.getAttribute('data-erindi-b')), ebb = bldgAt(ebi);
      if (ebb && erindiEignar(ebb).length) { erFilt={s:'',t:'',e:String(ebb.id),h:false};renderErindiView();goView('erindi');window.scrollTo(0,0); } else openErindi(ebi, 'fyrirspurn');
      return;
    }
    var sk = t.closest && t.closest('[data-skra]'); if (sk) { openErindiB(utanAt(+sk.getAttribute('data-skra')), 'thjonusta'); return; }
    var ut = t.closest && t.closest('[data-utan]'); if (ut) { openUtan(+ut.getAttribute('data-utan')); return; }
    if (t.closest && t.closest('#es-skra')) { openSkra(); return; }
    var tr = t.closest && t.closest('#yf-body tr.clk');
    if (tr && !t.closest('a,button')) openDrawer(Number(tr.getAttribute('data-i')));
  });


  /* ── EIGNASAFN: eignir utan þjónustu (fyrirtaeki.eign) → „Skrá í þjónustu" ────────
     Félag sem er ekki enn í þjónustu (t.d. Reitir 11.10.2026) sér eignirnar sínar sem
     myndaspjöld; hver eign opnar eignasíðu (mynd, um eignina, þjónustan, skrefin) og
     „Skrá í þjónustu" sendir beiðni sem verður mál á Þjónustuborðinu. */
  function imgW(u, w) { return /images\.prismic\.io/.test(u || '') ? u + (u.indexOf('?') > -1 ? '&' : '?') + 'w=' + w : (u || ''); }
  // Tölur: isTala (js/is-snid.js), aldrei toLocaleString('is-IS') — vafrinn féll til baka á en-US og sýndi „12,298 m²" (07.11.2026).
  function utanAt(j) { return ((state.data && state.data.eignir_utan) || [])[j] || null; }
  var SVC_KORT = [
    ['Slökkvitæki', 'Slökkvitæki', 'Árleg skoðun, áfylling og viðhald. Hvert tæki skráð með staðsetningu og næstu skoðun.'],
    ['Brunaslöngur', 'Brunaslöngur', 'Skoðun og prófun brunaslangna og slöngukefla.'],
    ['Brunakerfi', 'Brunaviðvörunarkerfi', 'Reglubundið eftirlit og prófanir á brunakerfum.'],
    ['utgangur', 'Neyðarlýsing og merkingar', 'Útljós, flóttaleiðamerki og skilti samkvæmt reglum.'],
    ['teikning', 'Teikningar og 3D', 'Búnaður merktur á teikningar hverrar hæðar, 3D-yfirlit og greining eldveggja.'],
    ['erindi', 'Þjónustugátt', 'Skýrslur, reikningar og tækjaskrá á einum stað — verkbeiðnir beint frá ykkur.'],
  ];
  ICON.utgangur = '<path d="M13 4h6v16h-6"/><path d="M15.5 12H6"/><path d="m9 8.5-3.5 3.5L9 15.5"/>';
  ICON.teikning = '<rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M3 11h7v9M10 4v4M14 11h7M14 11v4"/>';
  ICON.plus = '<path d="M12 5v14M5 12h14"/>';
  // Tákn fyrir eignagatt.js (verkbeiðnapunktar, Mitt vinnusvæði) — stroke-SVG, engin emoji
  ICON.x = '<path d="M6 6l12 12M18 6 6 18"/>';
  ICON.til_baka = '<path d="m14 6-6 6 6 6"/>';
  ICON.afram = '<path d="m10 6 6 6-6 6"/>';
  ICON.upp = '<path d="m6 14 6-6 6 6"/>';
  ICON.nidur = '<path d="m6 10 6 6 6-6"/>';
  ICON.hlekkur = '<path d="M10 13a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7L11.5 5.8"/><path d="M14 11a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.5-1.5"/>';
  ICON.mynd = '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="m5 18 5-5 3 3 2.5-2.5L20 18"/>';
  ICON.skjal = '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/><path d="M9.5 13h5M9.5 16.5h5"/>';
  ICON.kort = '<path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>';
  ICON.dagatal = '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>';

  /* ── ÞARFAGREINING (fyrirtaeki.eign.thorf) — búnaður og kerfi sem reglur krefjast, per hæð.
     Leiðbeinandi greining eftir byggingarreglugerð 112/2012 og 165.BR1 (Arnold); fyrirvarinn
     á að sjást í viðmótinu, ekki bara í athugasemd. */
  function thorfHtml(b, syn) {
    var t = b && b.eign && b.eign.thorf;
    if (!t || !syn.greining || !Array.isArray(t.haedir)) return '';
    var sum = function (k) { return t.haedir.reduce(function (n, h) { return n + (+h[k] || 0); }, 0); };
    var tot = [['Slökkvitæki', sum('slokkvitaeki'), '#0f9488'], ['Kolsýrutæki', sum('co2'), '#111827'], ['Slöngukefli', sum('slongur'), '#be123c'],
      ['Útljós', sum('utljos'), '#15803d'], ['Neyðarljós', sum('neydarljos'), '#ca8a04'], ['Gistiherbergi · rýmingaruppdráttur', sum('herbergi'), '#64748b']];
    var chips = tot.filter(function (x) { return x[1] > 0; }).map(function (x) {
      return '<span class="gchip"><i class="gdot" style="background:' + x[2] + '"></i><b>' + isTala(x[1]) + '</b>' + esc(x[0]) + '</span>';
    }).join('');
    var rows = t.haedir.map(function (h) {
      return '<tr><td style="font-weight:600;color:var(--ink)">' + esc(h.nafn) + '</td><td class="num r">' + (h.m2 ? isTala(h.m2) : '—') + '</td>' +
        '<td class="num r">' + (h.slokkvitaeki || 0) + '</td><td class="num r">' + (h.co2 || '—') + '</td><td class="num r">' + (h.slongur || '—') + '</td>' +
        '<td class="num r">' + (h.utljos || '—') + '</td><td class="num r">' + (h.neydarljos || '—') + '</td></tr>';
    }).join('');
    var kerfi = (t.kerfi || []).map(function (k) {
      var sk = /skylt/i.test(k.krafa || '');
      return '<div class="kcard"><div class="kc-h"><b>' + esc(k.heiti) + '</b><span class="kb ' + (sk ? 'skylt' : 'skil') + '">' + esc(k.krafa || '') + '</span></div>' +
        '<p>' + esc(k.skyring || '') + '</p>' + (k.heimild ? '<small>' + esc(k.heimild) + '</small>' : '') + '</div>';
    }).join('');
    return '<section class="dsec"><h4>Þarfagreining <span class="cnt">' + esc(t.flokkur || '') + '</span></h4>' +
      '<div class="gsum">' + chips + '</div>' +
      '<div class="dpanel"><table><thead><tr><th>Hæð</th><th class="r">m²</th><th class="r">Slökkvitæki</th><th class="r">Kolsýra</th><th class="r">Slöngukefli</th><th class="r">Útljós</th><th class="r">Neyðarljós</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      (kerfi ? '<div class="kgrid">' + kerfi + '</div>' : '') +
      (t.eftirlit ? '<div class="kfoot"><b>Eftirlit:</b> ' + esc(t.eftirlit) + (t.eftirlit_heimild ? ' <span class="dim">(' + esc(t.eftirlit_heimild) + ')</span>' : '') + '</div>' : '') +
      '<div class="fyrirv">' + (t.forsendur ? esc(t.forsendur) + ' ' : '') +
        'Leiðbeinandi greining ' + esc(t.hofundur || 'Slökkvitækja ehf.') + ' byggð á byggingarreglugerð 112/2012 og 165.BR1 — endanlegt samþykki brunavarna er hjá hönnuði og slökkviliði sveitarfélagsins.' +
        (t.dags ? ' <span class="dim">' + esc(fmtDate(t.dags)) + '</span>' : '') + '</div>' +
    '</section>';
  }
  function eignaKort(b, j) {
    var e = b.eign || {}, img = e.mynd ? imgW(e.mynd, 900) : '';
    return '<article class="ecard' + (b.beidni ? ' sent' : '') + '">' +
      '<div class="eimg" data-utan="' + j + '"' + (img ? ' style="background-image:url(\'' + esc(img) + '\')"' : '') + '>' +
        (e.tegund ? '<span class="etag">' + esc(e.tegund) + '</span>' : '') +
        '<span class="estat">' + (b.beidni ? 'Beiðni í vinnslu' : 'Ekki í þjónustu') + '</span></div>' +
      '<div class="ebody"><h3>' + esc(b.nafn) + '</h3><div class="baddr">' + esc(b.heimilisfang) + '</div>' +
        '<div class="efacts">' + (e.staerd_m2 ? '<span>' + isTala(e.staerd_m2) + ' m²</span>' : '') + (e.byggingarar ? '<span>Byggt ' + esc(e.byggingarar) + '</span>' : '') + '</div></div>' +
      '<div class="efoot"><button type="button" class="kbtn" data-utan="' + j + '">Skoða eign</button>' +
        (b.beidni ? '<span class="eok">' + svgIc('hak', 2) + 'Beiðni móttekin</span>' : '<button type="button" class="gbtn" data-skra="' + j + '">Skrá í þjónustu</button>') +
      '</div></article>';
  }

  function renderEignasafn() {
    var d = state.data || {}, utan = d.eignir_utan || [], inni = d.buildings || [];
    var box = $('#eignasafn'); if (!box) return;
    var prospect = !inni.length && utan.length > 0;
    $('#yf-tbl').classList.toggle('hidden', prospect);
    $('#v-yfirlit').classList.toggle('gs-prospect',!!prospect);
    if (prospect) {
      $('#v-yfirlit h2.page').textContent = 'Eignasafn';
      $('#yf-kicker').textContent = 'Þjónustugátt Slökkvitækja ehf. · eignir ' + ((d.account && d.account.name) || 'félagsins');
      var m2 = utan.reduce(function (n, b) { return n + (+(b.eign && b.eign.staerd_m2) || 0); }, 0);
      var ar = utan.map(function (b) { return +(b.eign && b.eign.byggingarar) || 0; }).filter(Boolean);
      var bn = utan.filter(function (b) { return b.beidni; }).length;
      renderCards([
        { k: 'Eignir', v: String(utan.length) },
        { k: 'Fermetrar', v: m2 ? isTala(m2) : '—', s: 'm²' },
        { k: 'Byggingarár', v: ar.length ? String(Math.min.apply(null, ar)) : '—', s: ar.length > 1 ? 'til ' + Math.max.apply(null, ar) : '' },
        { k: 'Beiðnir í vinnslu', v: String(bn) },
        { k: 'Í þjónustu', v: '0', s: 'af ' + utan.length, dark: true },
      ]);
    }
    if (!utan.length) { box.innerHTML = ''; return; }
    box.innerHTML = '<div class="es-h"><div><div class="kicker">' + (prospect ? 'Eignir félagsins' : 'Eignasafn') + '</div>' +
      '<h3>' + (prospect ? 'Skráið eignir í þjónustu' : 'Eignir utan þjónustu') + '</h3></div>' +
      '<button type="button" class="gbtn" id="es-skra">' + svgIc('plus', 2) + 'Skrá eignir í þjónustu</button></div>' +
      '<div class="egrid">' + utan.map(eignaKort).join('') + '</div>';
  }

  function setjaHero(b) {
    var head = $('#drawer .dr-head'), m = b && b.eign && b.eign.mynd;
    head.classList.toggle('hero', !!m);
    head.style.setProperty('--hero', m ? 'url("' + imgW(m, 1800).replace(/"/g, '%22') + '")' : 'none');
  }
  function drFotur(utan) {
    $('#dr-vb').classList.toggle('hidden', utan || !synOf().verkbeidni);
    $('#dr-thj-l').textContent = utan ? 'Skrá í þjónustu' : 'Bæta við þjónustu';
  }

  function openUtan(j) {
    var b = utanAt(j); if (!b) return;
    drOpen = -1; drB = b;
    setjaHero(b); drFotur(true);
    $('#dr-name').textContent = b.nafn || '';
    $('#dr-addr').textContent = b.heimilisfang || '';
    var e = b.eign || {}, syn = synOf();
    var tk = (syn.teikningar || syn.threed) ? (b.teikning || []).filter(function (f) { return f && (f.mynd || f.threed); }) : [];
    function kp(k, v, t) { return '<div class="dk' + (t ? ' t' : '') + '"><div class="k">' + k + '</div><div class="v">' + (v == null || v === '' ? '—' : esc(v)) + '</div></div>'; }
    var html = (b.beidni ? '<div class="ebanner">' + svgIc('hak', 2) + '<div><b>Beiðni um þjónustu er móttekin</b><span>Við höfum samband til að skipuleggja fyrstu úttekt.</span></div></div>' : '') +
      '<section class="dsec"><h4>Um eignina</h4><div class="dkpis k4">' +
        kp('Tegund', e.tegund, true) + kp('Stærð', e.staerd_m2 ? isTala(e.staerd_m2) + ' m²' : null) + kp('Byggt', e.byggingarar) + kp('Staða', b.beidni ? 'Beiðni í vinnslu' : 'Ekki í þjónustu', true) + '</div>' +
        (e.lysing ? '<p class="elys">' + esc(e.lysing || '') + '</p>' : '') +
        (e.heimild ? '<div class="gnote">Mynd og lýsing: ' + esc(e.heimild) + '</div>' : '') + '</section>' +
      (window.GattGreining ? GattGreining.eignHtml(b) : '') + kerfiHtml(b, true) +
      (tk.length ? '<section class="dsec"><h4>Teikningar <span class="cnt">' + tala(tk.length, 'hæð', 'hæðir') + '</span></h4><div class="tgrid" id="dr-tk"></div></section>' : '') +
      thorfHtml(b, syn) +
      '<section class="dsec"><h4>Þjónusta sem við bjóðum</h4><div class="svcg">' +
        SVC_KORT.map(function (s) { return '<div class="svc-k"><span class="ic2">' + svgIc(s[0], 1.7) + '</span><b>' + esc(s[1]) + '</b><span>' + esc(s[2]) + '</span></div>'; }).join('') +
      '</div></section>' +
      '<section class="dsec"><h4>Svona virkar það</h4><ol class="skref">' +
        '<li><b>Skráið eignina</b>Veljið þjónustu og sendið beiðni hér í gáttinni.</li>' +
        '<li><b>Fyrsta úttekt</b>Við skoðum búnaðinn, merkjum hann inn á teikningar hverrar hæðar og skráum í tækjaskrá.</li>' +
        '<li><b>Allt á einum stað</b>Skýrslur, reikningar, teikningar og næsta skoðun birtast hér — og þið sendið verkbeiðnir beint.</li>' +
      '</ol></section>';
    $('#dr-body').innerHTML = html;
    if (window.GattGreining) GattGreining.lifga(b);
    var g = $('#dr-tk');
    if (g) {
      tk.forEach(function (f, k) { g.appendChild(haedarSpjald(b, f, k, syn)); });
      if (tk.length > 5) {
        var fl = document.createElement('button'); fl.type = 'button'; fl.className = 'kbtn';
        var lokad = 'Sjá fleiri hæðir (' + (tk.length - 5) + ')';
        fl.textContent = lokad;
        fl.onclick = function () { var a = g.classList.toggle('allar'); fl.textContent = a ? 'Sýna færri' : lokad; };
        g.appendChild(fl);
      }
    }
    $('#dr-body').scrollTop = 0;
    $('#dr-scrim').classList.remove('hidden');
    $('#drawer').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  /* ── Skrá margar eignir í þjónustu í einu ── */
  function openSkra(forval) {
    var utan = (state.data && state.data.eignir_utan) || [];
    $('#sk-list').innerHTML = utan.map(function (b, j) {
      var e = b.eign || {};
      return '<label class="skrow' + (b.beidni ? ' ok' : '') + '"><input type="checkbox" value="' + j + '"' + (b.beidni ? ' disabled' : (forval === j ? ' checked' : '')) + '>' +
        '<i' + (e.mynd ? ' style="background-image:url(\'' + esc(imgW(e.mynd, 200)) + '\')"' : '') + '></i>' +
        '<span><b>' + esc(b.nafn) + '</b><small>' + (b.beidni ? 'Beiðni í vinnslu' : esc(b.heimilisfang)) + '</small></span></label>';
    }).join('');
    $('#sk-svc').innerHTML = $('#er-svc').innerHTML;
    $('#sk-svc').querySelectorAll('input').forEach(function (c) { c.checked = false; });
    $('#sk-adrar').value = ''; $('#sk-text').value = '';
    $('#sk-modal').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }
  function lokaSkra() {
    $('#sk-modal').classList.add('hidden');
    if ($('#drawer').classList.contains('hidden') && $('#er-modal').classList.contains('hidden')) document.body.style.overflow = '';
  }
  $('#sk-close').onclick = lokaSkra;
  $('#sk-modal').addEventListener('mousedown', function (e) { if (e.target === this) lokaSkra(); });
  $('#sk-allar').onclick = function () {
    var cs = [].slice.call(document.querySelectorAll('#sk-list input:not(:disabled)'));
    var allar = cs.every(function (c) { return c.checked; });
    cs.forEach(function (c) { c.checked = !allar; });
  };
  $('#sk-form').onsubmit = function (e) {
    e.preventDefault();
    var utan = (state.data && state.data.eignir_utan) || [];
    var val = [].slice.call(document.querySelectorAll('#sk-list input:checked')).map(function (c) { return utan[+c.value]; }).filter(Boolean);
    var svc = []; document.querySelectorAll('#sk-svc input:checked').forEach(function (c) { svc.push(c.value); });
    var adrar = $('#sk-adrar').value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
    var ath = $('#sk-text').value.trim();
    if (!val.length && !adrar.length) { toast('Veljið eign eða skrifið aðrar eignir'); return; }
    var btn = $('#sk-send'); btn.disabled = true;
    var sendingar = val.map(function (b) {
      return { b: b, t: 'Beiðni um þjónustu — ' + b.nafn + (b.heimilisfang ? ' (' + b.heimilisfang + ')' : '') + (svc.length ? '\nÞjónusta: ' + svc.join(', ') : '') + (ath ? '\n\n' + ath : '') };
    });
    if (adrar.length) sendingar.push({ b: null, t: 'Beiðni um þjónustu — fleiri eignir\nEignir:\n' + adrar.map(function (a) { return '• ' + a; }).join('\n') + (svc.length ? '\nÞjónusta: ' + svc.join(', ') : '') + (ath ? '\n\n' + ath : '') });
    var tokst = 0;
    sendingar.reduce(function (p, s) {
      return p.then(function () { return sendErindi(s.t, 'thjonusta', s.b && s.b.id).then(function (ok) { if (ok) { tokst++; if (s.b) s.b.beidni = true; } }); });
    }, Promise.resolve()).then(function () {
      btn.disabled = false;
      renderEignasafn();
      if (tokst) { lokaSkra(); toast(tokst === 1 ? 'Beiðnin er send — við höfum samband' : 'Beiðnir sendar fyrir ' + tokst + ' eignir — við höfum samband'); }
      else toast('Sending tókst ekki — reyndu aftur');
    });
  };

  /* ══ EIGNAGÁTT (11.10.2026, Agnar: „setja þína 3 skjá breytingar bara beint inn í kerfið") ══════════════
     Skissan „Eignagátt" (Eignasafn · Eign · Eldvarnabók) byggð á RAUNGÖGNUM:
       kerfi   = v_stadur_kerfi (skylt eftir notkunarflokki, til staðar, hver þjónustar) — gatt.cjs grisjar
       erindi  = mál af þjónustuvef á Þjónustuborði (Móttekið → Í vinnslu → Lokið)
       eldvarnabók = mánaðarlegt eigið eftirlit (723/2017, 26. gr.) — tafla eldvarnabok, skrif um gatt.cjs
     Ekkert er fyllt í með ágiskun: kerfi sem enginn hefur staðfest heitir „Óskráð". */
  var KERFI_ROD = ['slokkvitaeki', 'slongukefli', 'reykskynjarar', 'brunavidvorunarkerfi', 'vatnsudakerfi', 'neydarlysing', 'utljos',
    'reyklosun', 'stigleidsla', 'eldvarnarteppi', 'brunathettingar', 'eldvarnaeftirlit', 'slokkvikerfi_eldhus', 'rymingaruppdrattur', 'fjoldaskilti'];
  var KERFI_HEITI = { slokkvitaeki: 'Slökkvitæki', slongukefli: 'Slöngukefli', reykskynjarar: 'Reykskynjarar', brunavidvorunarkerfi: 'Brunaviðvörunarkerfi',
    vatnsudakerfi: 'Vatnsúðakerfi', neydarlysing: 'Neyðarlýsing', utljos: 'Útljós og leiðamerkingar', reyklosun: 'Reyklosun', stigleidsla: 'Stigleiðsla', eldvarnarteppi: 'Eldvarnarteppi',
    brunathettingar: 'Brunaþéttingar', eldvarnaeftirlit: 'Eldvarnaeftirlit (árlegt)', slokkvikerfi_eldhus: 'Slökkvikerfi í eldhúsháfi',
    rymingaruppdrattur: 'Rýmingaruppdráttur', fjoldaskilti: 'Fjöldaskilti' };
  var KST_HEITI = { okkar: 'Í þjónustu hjá okkur', vinnslu: 'Þjónusta í vinnslu', til: 'Til staðar', vantar: 'Skylt — vantar', ekki: 'Ekki til staðar', oskrad: 'Óskráð' };
  // 26.10.2026 (Agnar: „hafa stóran staf fyrst alltaf — Nóv, Des, Sep"): stuttu mánaðarheitin með stórum staf
  var MAN_STUTT = ['Jan', 'Feb', 'Mar', 'Apr', 'Maí', 'Jún', 'Júl', 'Ágú', 'Sep', 'Okt', 'Nóv', 'Des'];
  var ER_TEG = { verkbeidni: 'Verkbeiðni', thjonusta: 'Þjónusta', fyrirspurn: 'Fyrirspurn', eldvarnabok: 'Eldvarnabók', gogn: 'Gagnabeiðni', annad: 'Annað', reikningur: 'Reikningur', verkefni: 'Verkefni', pontun: 'Pöntun' };
  var ER_SKREF = [['mottekid', 'Móttekið'], ['i_vinnslu', 'Í vinnslu'], ['svarad', 'Svarað'], ['lokid', 'Lokið']];

  function erFlLykill(e) { return e && e.flokkur ? 'fl:' + e.flokkur : (e && e.tegund) || ''; }
  function kerfiStada(k) {
    if (k.adili === 'okkar') return 'okkar';
    // 27.11.2026 (Agnar: „skýrðu bara þjónusta í vinnslu, blátt"): samningur um kerfið er í vinnslu — thjonustuadili „okkar — í vinnslu"
    if (k.adili === 'vinnslu') return 'vinnslu';
    if (k.til === 'ja') return 'til';
    if (k.til === 'nei') return k.skylt === 'ja' ? 'vantar' : 'ekki';
    return 'oskrad';
  }
  function kerfiRod(list) {
    return (list || []).slice().sort(function (a, c) { return KERFI_ROD.indexOf(a.k) - KERFI_ROD.indexOf(c.k); });
  }
  // Næsta skoðun út frá skoðunarmánuði + síðasta skoðunarári (sama regla og nextInspText)
  function naestaSkodun(month, last) {
    month = Number(month);
    if (!month || month < 1 || month > 12) return null;
    var d = new Date(), cy = d.getFullYear(), cm = d.getMonth() + 1;
    var yr = last ? Number(last) + 1 : (month >= cm ? cy : cy + 1);
    return { m: month, y: yr, idx: yr * 12 + month, seint: (yr * 12 + month) < (cy * 12 + cm) };
  }
  function manTxt(n) { return n ? MAN_STUTT[n.m - 1] + '. ' + n.y : '—'; }
  function sidastaSkyrsla(b, teg) {
    var r = (state.data.reports || []).filter(function (x) { return x.bygging === b.nafn && x.tegund === teg; })
      .sort(function (a, c) { return String(c.dags || c.ar || '').localeCompare(String(a.dags || a.ar || '')); });
    return r[0] || null;
  }
  function skodanirEignar(b) {
    if(b.services?.length) return GattPlan.visits(b);
    var out = [];
    if (b.i_thjonustu !== false && b.skodun_manudur) {
      var n1 = naestaSkodun(b.skodun_manudur, lastDocYear(b.ar_slokk) || b.sidasta_ar);
      if (n1) out.push({ b: b, k: 'slokkvitaeki', heiti: 'Slökkvitæki — árleg skoðun', n: n1 });
    }
    if (b.br && b.bru_skodun_manudur) {
      var n2 = naestaSkodun(b.bru_skodun_manudur, lastDocYear(b.ar_bru));
      if (n2) out.push({ b: b, k: 'brunavidvorunarkerfi', heiti: 'Brunakerfi — árleg skoðun', n: n2 });
    }
    return out;
  }
  function eignAfId(fid) {
    var all = ((state.data && state.data.buildings) || []).concat((state.data && state.data.eignir_utan) || []);
    for (var i = 0; i < all.length; i++) if (all[i].id === fid) return all[i];
    return null;
  }
  function erindiEignar(b) { return ((state.data && state.data.erindi) || []).filter(function (e) { return b && e.fid === b.id; }); }
  function opinErindi(b) { return erindiEignar(b).filter(function (e) { return e.stada !== 'lokid'; }).length; }
  // 23.10.2026 (Agnar: „mátt setja skýringu af hverju þetta erindi er opið"): opið erindi segir í einni línu hvar það
  // stendur og hjá hverjum boltinn er — annars sést aðeins að það sé opið.
  function erDagar(d) { if (!d) return 0; var n = Math.floor((Date.now() - new Date(d).getTime()) / 864e5); return n > 0 ? n : 0; }
  function erOpidSkyring(e) {
    if (!e || e.stada === 'lokid') return '';
    var n = erDagar(e.dags), aldur = n ? ' · ' + n + (n === 1 ? ' dagur' : ' dagar') + ' síðan það var sent' : '';
    if (e.stada === 'i_vinnslu') return 'Opið — í vinnslu hjá Slökkvitækjum ehf.' + aldur;
    if (e.stada === 'svarad') return 'Opið — svarað' + (e.svarad ? ' ' + fmtDate(e.svarad) : '') + '; lokast þegar við ljúkum málinu' + aldur;
    return 'Opið — móttekið' + (e.dags ? ' ' + fmtDate(e.dags) : '') + ', bíður þess að Slökkvitæki ehf. taki það til vinnslu' + aldur;
  }
  function opinErindiTitill(b) {
    var L = erindiEignar(b).filter(function (e) { return e.stada !== 'lokid'; });
    if (!L.length) return 'Senda fyrirspurn eða bæta við þjónustu';
    return L.map(function (e) { return (e.flokkur_heiti || ER_TEG[e.tegund] || 'Erindi') + ': ' + (e.titill || '') + ' — ' + erOpidSkyring(e); }).join('\n');
  }

  // ── Kerfi á yfirliti: ein rönd per kerfi (litur = staða) + „x af y skráð" ──
  function kerfiCell(b) {
    var L = kerfiRod(b.kerfi);
    if (!L.length) return b.br ? '<span class="kc-txt">Brunakerfi í þjónustu</span>' : '<span class="dim">—</span>';
    var sk = L.filter(function (k) { return kerfiStada(k) !== 'oskrad'; }).length;
    return '<div class="kbar">' + L.map(function (k) {
      var st = kerfiStada(k);
      return '<i class="' + st + '" title="' + esc((KERFI_HEITI[k.k] || k.k) + ' — ' + KST_HEITI[st]) + '"></i>';
    }).join('') + '</div><div class="kc-txt">' + sk + ' af ' + L.length + ' skráð' + (b.br ? ' · brunakerfi' : '') + '</div>';
  }

  // ── Eignasíða: um eignina, kerfi og skoðanir, erindi, eldvarnabók ──
  // 07.11.2026 (Agnar: „látið það tengjast við skrána í staðinn fyrir fjöldi teikninga"):
  // húsatölurnar koma úr b.hus — það sem skráð er í Ársskoðun ræður, flokkunin og Landeignaskrá
  // eru varaleið sem þjónninn hefur þegar valið (gatt.cjs husUr), og heimildin fylgir reitnum.
  // FJÖLDI TEIKNINGABLAÐA ER EKKI HÆÐAFJÖLDI: Bríetartún 9-11 á 15 blöð en 12 hæðir.
  var HUS_HEIMILD = { arsskodun: 'Skráð í Ársskoðun', flokkun: 'Sjálfvirk flokkun staðarins', landeignaskra: 'Landeignaskrá HMS' };
  function husGildi(b, reitur) { var h = b.hus || {}; return h[reitur] != null ? h[reitur] : null; }
  function husHeimild(b, reitur) {
    var h = (b.hus && b.hus['frá'] && b.hus['frá'][reitur]) || '';
    return HUS_HEIMILD[h] || '';
  }
  function umEignina(b) {
    var e = b.eign || {}, f = b.flokkun || {};
    var m2 = husGildi(b, 'm2'), haedir = husGildi(b, 'haedir'), byggar = husGildi(b, 'byggingarar');
    var ibudir = husGildi(b, 'ibudir'), stiga = husGildi(b, 'stigagangar');
    if (!(e.tegund || f.tegund || m2 || haedir || byggar)) return '';
    function kp(k, v, t, hv) {
      return '<div class="dk' + (t ? ' t' : '') + '"' + (hv ? ' title="' + esc(hv) + '"' : '') + '>' +
        '<div class="k">' + k + '</div><div class="v">' + (v == null || v === '' ? '—' : esc(v)) + '</div></div>';
    }
    // Fjórði reiturinn: hæðir ef þær eru skráðar, annars íbúðir/stigagangar, annars byggingarár.
    var tk = (b.teikning || []).filter(function (x) { return x && (x.mynd || x.threed); }).length;
    var fjordi = haedir != null ? ['Hæðir', haedir, 'haedir']
      : ibudir != null ? ['Íbúðir', ibudir, 'ibudir']
      : stiga != null ? ['Stigagangar', stiga, 'stigagangar']
      : byggar != null ? ['Byggt', byggar, 'byggingarar']
      // Engin húsatala skráð: teikningablöðin eru það eina sem við vitum — og þau eru TALIN SEM BLÖÐ,
      // ekki hæðir (titillinn segir það), svo reiturinn standi ekki tómur.
      : tk ? ['Teikningar', tk + (tk === 1 ? ' blað' : ' blöð'), null, 'Fjöldi teikningablaða — ekki hæðafjöldi hússins']
      : ['Byggt', null, 'byggingarar'];
    return '<section class="dsec"><h4>Um eignina</h4><div class="dkpis k4">' +
      kp('Tegund', f.tegund || e.tegund, true) +
      kp('Notkunarflokkur', f.flokkur ? 'Flokkur ' + f.flokkur : null, true) +
      kp('Stærð', m2 != null ? isTala(m2) + ' m²' : null, false, husHeimild(b, 'm2')) +
      kp(fjordi[0], fjordi[1], false, fjordi[3] || husHeimild(b, fjordi[2])) + '</div>' +
      (e.lysing ? '<p class="elys">' + esc(e.lysing || '') + '</p>' : '') + '</section>';
  }
  function kerfiHtml(b, utan) {
    var syn = synOf();
    var L = kerfiRod(b.kerfi);
    if (!syn.kerfi || !L.length) return '';
    var f = b.flokkun || {};
    var tel = { okkar: 0, vinnslu: 0, til: 0, vantar: 0, oskrad: 0, ekki: 0 };
    var rows = L.map(function (k) {
      var st = kerfiStada(k); tel[st]++;
      var sid = null, nae = null, skj = null;
      if (!utan && k.k === 'slokkvitaeki') {
        var r1 = sidastaSkyrsla(b, 'Slökkvitæki'); sid = r1 ? r1.dags : null; skj = r1;
        nae = naestaSkodun(b.skodun_manudur, lastDocYear(b.ar_slokk) || b.sidasta_ar);
      } else if (!utan && k.k === 'brunavidvorunarkerfi') {
        var r2 = sidastaSkyrsla(b, 'Brunakerfi'); sid = r2 ? r2.dags : null; skj = r2;
        if (b.br) nae = naestaSkodun(b.bru_skodun_manudur, lastDocYear(b.ar_bru));
      }
      const service = b.services?.find(s=>s.k===k.k);
      if(service){sid=service.last?GattPlan.fmt(service.last):null;nae=skodanirEignar(b).find(v=>v.k===k.k)?.n;}
      var seint = nae && nae.seint;
      return '<tr><td><div class="kn">' + esc(KERFI_HEITI[k.k] || k.k) + '</div>' +
          '<div class="ks"' + (k.heimild ? ' title="' + esc(k.heimild) + '"' : '') + '>' + (k.skylt === 'ja' ? 'Skylt' : k.skylt === 'skilyrt' ? 'Skilyrt — fer eftir stærð og notkun' : 'Ekki skylt') + '</div></td>' +
        '<td>' + (k.til === 'ja' ? 'Já' : k.til === 'nei' ? 'Nei' : '<span class="dim">Óvitað</span>') + '</td>' +
        (utan ? '' : '<td class="num">' + (sid ? esc(service?sid:fmtDate(sid)) : '<span class="dim">—</span>') + '</td><td class="num">' + (nae ? esc(manTxt(nae)) : '<span class="dim">—</span>') + '</td>') +
        '<td>' + (k.adili === 'okkar' || k.adili === 'vinnslu' ? 'Slökkvitæki ehf.' : k.adili === 'annar' ? 'Annar aðili' : '<span class="dim">—</span>') + '</td>' +
        '<td><span class="kst ' + (seint ? 'vantar' : st) + '">' + esc(seint ? 'Á eftir' : KST_HEITI[st]) + '</span>' +
          '<button type="button" class="kbtn xs" data-kerfi-skra="' + esc(k.k) + '" data-sid="' + b.id + '" title="Skrá hvort kerfið er til staðar og hver þjónustar það">' + (st === 'oskrad' ? 'Skrá' : 'Breyta') + '</button></td>' +
        (utan ? '' : '<td class="r">' + (skj && skj.docId ? docLink('PDF', skj.docId) : '<span class="dim">—</span>') + '</td>') + '</tr>';
    }).join('');
    var cnt = [tel.okkar ? tel.okkar + ' hjá okkur' : '', tel.vinnslu ? tel.vinnslu + ' í vinnslu' : '', tel.til ? tel.til + ' til staðar' : '', tel.vantar ? tel.vantar + ' vantar' : '', tel.oskrad ? tel.oskrad + ' óskráð' : '']
      .filter(Boolean).join(' · ');
    return '<section class="dsec"><h4>' + (utan ? 'Kerfi og kröfur' : 'Kerfi og skoðanir') + ' <span class="cnt">' + esc(cnt) + '</span></h4>' +
      '<div class="dpanel"><table class="ktbl"><thead><tr><th>Kerfi</th><th>Til staðar</th>' + (utan ? '' : '<th>Síðast</th><th>Næst</th>') +
      '<th>Þjónustuaðili</th><th>Staða</th>' + (utan ? '' : '<th class="r">Skírteini</th>') + '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<div class="kfoot2"><span>Kröfur eftir ' + (f.flokkur ? 'notkunarflokki ' + esc(f.flokkur) + ' · ' : '') + esc(f.tegund || 'tegund eignar') +
        ' skv. byggingarreglugerð 112/2012 — leiðbeinandi; endanlegt mat er hjá hönnuði og slökkviliði. „Óskráð" þýðir að ekki hefur verið staðfest hvort kerfið er til staðar.</span>' +
        (tel.oskrad || tel.vantar ? '<button type="button" class="kbtn sm" data-kerfi-uttekt="1">' + svgIc('hak', 2) + 'Biðja um úttekt á kerfum</button>' : '') + '</div></section>';
  }
  function erindiRod(e, medEign) {
    var i = 0; ER_SKREF.forEach(function (s, j) { if (s[0] === e.stada) i = j; });
    var eign = medEign ? eignAfId(e.fid) : null;
    var vis = (e.visun || []).map(visunHtml).join('');
    return '<div class="erow"><div class="er-h"><span class="tb plain">' + esc(e.flokkur_heiti || ER_TEG[e.tegund] || 'Erindi') + '</span>' +
      (e.postur?'<span class="gs-origin">Tölvupóstur</span>':'') + '<b>' + esc(e.titill || '') + '</b>' + (eign ? '<span class="er-e">' + esc(eign.nafn) + '</span>' : '') +
      // 23.10.2026 (Agnar: „rennur allt of mikið saman … fært check/done merkið til hægri"): Lokið er merki í hausnum
      (e.stada === 'lokid' ? '<span class="er-ok"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>Lokið' + (e.lokid ? ' ' + esc(fmtDate(e.lokid)) : '') + '</span>' : '') +
      '<span class="dd">' + esc(fmtDate(e.dags)) + '</span></div>' +
      (e.lysing ? '<div class="er-l">' + esc(e.lysing || '') + '</div>' : '') +
      (vis ? '<div class="er-v">' + vis + '</div>' : '') +
      '<div class="erstep">' + ER_SKREF.map(function (s, j) { return '<span class="' + (j < i ? 'buid' : j === i ? 'nu' : '') + '">' + esc(s[1]) + (j <= i ? erStepDags(e, s[0]) : '') + '</span>'; }).join('') + '</div>' +
      (e.stada !== 'lokid' ? '<div class="er-why">' + esc(erOpidSkyring(e)) + '</div>' : '') +
      (e.svar ? '<div class="er-svar"><b>Svar frá Slökkvitækjum ehf.</b>' + esc(e.svar) + '</div>' : '') +
      (e.lokid_lysing && e.lokid_lysing !== e.svar ? '<div class="er-svar"><b>Lokið</b>' + esc(e.lokid_lysing) + '</div>' : '') +
      (window.GattPunktar ? GattPunktar.erindiAuki(e) : '') + '</div>';
  }
  function erindiHtml(b) {
    if (!synOf().erindi) return '';
    var L = erindiEignar(b), op = L.filter(function (e) { return e.stada !== 'lokid'; }).length;
    return '<section class="dsec dsec-erindi"><h4>Erindi <span class="cnt">' + (L.length ? 'Opin · ' + op + ' &nbsp; Lokið · ' + (L.length - op) : '') + '</span>' +
      (L.length ? '<a href="#" class="dsec-meira" data-er-eign="' + b.id + '">Öll erindi eignarinnar í Erindi →</a>' : '') + '</h4>' +
      (L.length ? '<div class="dpanel elist">' + L.slice(0, 8).map(function (e) { return erindiRod(e, false); }).join('') + '</div>'
        : '<div class="dpanel"><div class="dempty">Engin erindi enn — sendu fyrirspurn eða verkbeiðni hér að neðan og fylgstu með stöðunni hér.</div></div>') +
      '</section>';
  }
  function skrunaAdErindum() {
    setTimeout(function () { var k = document.querySelector('#drawer .dsec-erindi'); if (k) k.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 220);
  }
  function ebMinni(b) {
    if (!synOf().eldvarnabok || !Array.isArray(b.eldvarnabok) || b.i_thjonustu === false) return '';
    var M = ebManudir();
    var nu = ebRod(b, M[M.length - 1].key);
    return '<section class="dsec"><h4>Eldvarnabók <span class="cnt">' + esc(ebStadaTxt(b, nu)) + '</span></h4>' +
      '<div class="dpanel ebm"><div class="ebm-s">' + M.map(function (m) {
        var r = ebRod(b, m.key);
        return '<span class="' + (r ? (r.stada === 'undirritad' ? 'und' : 'drog') : '') + '" title="' + esc(m.heiti + ' — ' + ebStadaTxt(b, r)) + '">' + esc(m.stutt) + '</span>';
      }).join('') + '</div><button type="button" class="kbtn sm" data-eb-opna="' + b.id + '">Opna eldvarnabók</button></div></section>';
  }

  // ── Yfirlit: verkfærastika (leit, síur, CSV) + næstu skoðanir, erindi, eldvarnabók ──
  var yfSia = { q: '', s: '' };
  function ebOundirritud(b) {
    if (!Array.isArray(b.eldvarnabok) || b.i_thjonustu === false) return false;
    var M = ebManudir(), r = ebRod(b, M[M.length - 1].key);
    return !(r && r.stada === 'undirritad');
  }
  function yfPassar(b) {
    var q = yfSia.q.toLowerCase();
    if (q && ((b.nafn || '') + ' ' + (b.heimilisfang || '')).toLowerCase().indexOf(q) < 0) return false;
    if(yfSia.s.startsWith('status-'))return b.services.some(s=>'status-'+s.state===yfSia.s);
    if (yfSia.s === 'ath') return b.services.some(s=>['late','due','unknown'].includes(s.state));
    if (yfSia.s === 'erindi') return opinErindi(b) > 0;
    if (yfSia.s === 'eldvarnabok') return ebOundirritud(b);
    if (yfSia.s === 'oskrad') return (b.kerfi || []).some(function (k) { return kerfiStada(k) === 'oskrad' || kerfiStada(k) === 'vantar'; });
    return true;
  }
  function yfSiaBeita() {
    document.querySelectorAll('[data-bh-state]').forEach(el=>el.setAttribute('aria-pressed',String('status-'+el.dataset.bhState===yfSia.s)));
    var bl = (state.data && state.data.buildings) || [], n = 0;
    document.querySelectorAll('#gs-overview .gs-row[data-i]').forEach(function (tr) {
      var b = bl[+tr.getAttribute('data-i')], ok = !!b && yfPassar(b);
      tr.hidden=!ok; if (ok) n++;
    });
    const count=$('#gs-overview .gs-head h3 span');if(count)count.textContent=n===bl.length?n:n+' / '+bl.length;
    const empty=$('#gs-overview .gs-empty'); if(empty) {
      empty.hidden=!!n;
      empty.textContent=yfSia.s==='ath' && !yfSia.q ? 'Engar skoðanir þurfa athugun núna.' : 'Engin eign passar við leitina.';
    }
    var lbl = yfSia.q ? '„' + yfSia.q + '“' : ({ erindi: 'opin erindi', eldvarnabok: 'eldvarnabók óundirrituð', oskrad: 'óskráð kerfi' })[yfSia.s] || '';
    foot('#yf-foot', n, bl.length, ['bygging', 'byggingar'], ['byggingu', 'byggingum'], lbl);
  }
  function renderYfTools() {
    var box = $('#yf-tools'); if (!box) return;
    var bl = (state.data && state.data.buildings) || [], syn = synOf();
    if (bl.length < 2) { box.innerHTML = ''; return; }
    var siur = [['', 'Allar eignir'],['ath','Þarf athugun']];
    if (syn.erindi) siur.push(['erindi', 'Opin erindi']);
    if (syn.eldvarnabok && bl.some(function (b) { return Array.isArray(b.eldvarnabok); })) siur.push(['eldvarnabok', 'Eldvarnabók óundirrituð']);
    box.innerHTML = '<label class="yf-q">' + svgIc('leit', 1.8) + '<input id="yf-q" type="search" placeholder="Leita eftir eign eða heimilisfangi" value="' + esc(yfSia.q) + '"></label>' +
      '<div class="yf-s">' + siur.map(function (s) { return '<button type="button" class="ysia' + (yfSia.s === s[0] ? ' on' : '') + '" data-ysia="' + s[0] + '">' + esc(s[1]) + '</button>'; }).join('') + '</div>' +
      '<button type="button" class="kbtn sm" id="yf-csv" aria-label="Flytja út CSV" title="Flytja út CSV">' + svgIc('pdf', 1.8) + 'CSV</button>';
  }
  function yfCsv() {
    var bl = ((state.data && state.data.buildings) || []).filter(yfPassar);
    var M = ebManudir(), key = M[M.length - 1].key;
    var h = ['Eign', 'Heimilisfang', 'Slökkvitæki', 'Brunaslöngur', 'Brunakerfi', 'Síðasta skoðun', 'Næsta skoðun', 'Kerfi skráð', 'Opin erindi', 'Eldvarnabók ' + M[M.length - 1].heiti];
    var rows = bl.map(function (b) {
      var L = b.kerfi || [], sk = L.filter(function (k) { return kerfiStada(k) !== 'oskrad'; }).length;
      return [b.nafn, b.heimilisfang, b.sl == null ? '' : b.sl, b.slo == null ? '' : b.slo, b.br ? 'Já' : 'Nei', sidastaSkodunLinur(b).map(function (p) { return p[0] + ' ' + p[1]; }).join(' / '), String(b.nt || '').replace(/\|/g, ' / '),
        L.length ? sk + ' af ' + L.length : '', opinErindi(b), Array.isArray(b.eldvarnabok) ? ebStadaTxt(b, ebRod(b, key)) : ''];
    });
    var csv = '﻿' + [h].concat(rows).map(function (r) { return r.map(function (v) { v = String(v == null ? '' : v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(';'); }).join('\r\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'eignasafn-' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function renderEgYfir() {
    var box = $('#eg-yfir'); if (!box) return;
    var bl = (state.data && state.data.buildings) || [], syn = synOf(), panels = [];
    // Næstu skoðanir (12 mánuðir) — seinar fyrst
    var sk = [];
    bl.forEach(function (b) { skodanirEignar(b).forEach(function (s) { sk.push(s); }); });
    var d = new Date(), nuIdx = d.getFullYear() * 12 + d.getMonth() + 1;
    sk = sk.filter(function (s) { return s.n.idx <= nuIdx + 12; }).sort(function (a, c) { return a.n.idx - c.n.idx; });
    // 23.10.2026 (Agnar: „make Erindi double size, move næstu skoðanir undir the senda erindi"): Næstu skoðanir fer í hægri
    // dálkinn undir Senda erindi (renderRail les _naestuHtml) og Erindi fær tvo dálka af þremur; Verkefni þann þriðja.
    var naestuHtml = ('<div class="egp egp-naestu"><div class="egp-h"><b>Næstu skoðanir</b><button class="dt-open" data-dt-go type="button">Dagatal ›</button></div>' +
      (sk.length ? sk.map(function (s) {
        return '<div class="egp-r"><span class="egd' + (s.n.seint ? ' seint' : '') + '"><b>' + esc(MAN_STUTT[s.n.m - 1]) + '</b>' + s.n.y + '</span>' +
          '<div class="egt"><b>' + esc(gataTxt(s.b)) + '</b><span>' + esc(s.heiti) + '</span></div>' +
          // 23.10.2026 (Agnar: „Breyta okkar í Með skoðun"): pillan segir hvað gerist, ekki hver á það
          // 18.11.2026 (Agnar): „Með skoðun" er jákvæð staða → grænt (.kst.gott), ekki appelsínugult eins og .kst.okkar
          (s.n.seint ? '<span class="kst vantar">Á eftir</span>' : '<span class="kst gs-expected">Áætlað</span>') + '</div>';
      }).join('') : '<div class="egp-e">Engin skoðun á dagskrá næstu 12 mánuði. Skoðunarmánuður er settur við fyrstu úttekt.</div>') + '</div>');
    _naestuHtml = syn.erindi ? naestuHtml : '';
    if (!syn.erindi) panels.push(naestuHtml);   // án Senda erindi-dálks: Næstu skoðanir helst í aðalgrindinni
    // Erindi — tvöfalt breitt þegar Næstu skoðanir er í hægri dálknum
    if (syn.erindi) {
      var er = ((state.data && state.data.erindi) || []).slice().sort(function (a, c) { return (a.stada === 'lokid') - (c.stada === 'lokid') || String(c.dags).localeCompare(String(a.dags)); });
      var op = er.filter(function (e) { return e.stada !== 'lokid'; }).length;
      panels.push('<div class="egp egp-wide"><div class="egp-h"><b>Erindi</b><span>' + (er.length ? 'Opin · ' + op + ' &nbsp; Lokið · ' + (er.length - op) : 'síðustu 12 mánuði') + '</span></div>' +
        (er.length ? '<div class="elist">' + er.slice(0, 6).map(function (e) { return erindiRod(e, true); }).join('') + '</div>'
          : '<div class="egp-e">Engin erindi enn. Fyrirspurnir, verkbeiðnir og beiðnir um þjónustu birtast hér með stöðu.</div>') + '</div>');
    }
    // 23.10.2026 (Agnar: „Setja kannski verkefni inn á yfirlitssíðuna í staðinn fyrir Eldvarnabók"): þriðja spjaldið er
    // Verkefni kúnnans (sami listi og á Vinnusvæði, eignagatt.js verkefniHtml) — Eldvarnabókin á sinn flipa áfram.
    var verkefniSpjald = window.GattVinnusvaedi && GattVinnusvaedi.verkefniHtml;
    if (verkefniSpjald) {
      try { panels.push('<div class="egp egp-verkefni">' + verkefniSpjald() + '</div>'); } catch (_) {}
    }
    // Eldvarnabók mánaðarins — aðeins þegar Verkefni-spjaldið er ekki til (eldra bundle)
    var ebl = bl.filter(function (b) { return Array.isArray(b.eldvarnabok) && b.i_thjonustu !== false; });
    if (!verkefniSpjald && syn.eldvarnabok && ebl.length) {
      var M = ebManudir(), key = M[M.length - 1].key;
      var und = ebl.filter(function (b) { var r = ebRod(b, key); return r && r.stada === 'undirritad'; }).length;
      panels.push('<div class="egp"><div class="egp-h"><b>Eldvarnabók</b><span>' + esc(M[M.length - 1].heiti) + ' · ' + und + ' af ' + ebl.length + ' undirritaðar</span></div>' +
        '<div class="ebbar"><i style="width:' + Math.round(und / ebl.length * 100) + '%"></i></div>' +
        ebl.slice(0, 5).map(function (b) {
          var r = ebRod(b, key);
          return '<div class="egp-r clk" data-eb-opna="' + b.id + '"><div class="egt"><b>' + esc(b.nafn) + '</b><span>' + esc(ebStadaTxt(b, r)) + '</span></div>' +
            '<span class="kst ' + (r && r.stada === 'undirritad' ? 'gott' : r ? 'til' : 'oskrad') + '">' + (r && r.stada === 'undirritad' ? 'Undirritað' : r ? 'Drög' : 'Ekki hafið') + '</span></div>';
        }).join('') + '</div>');
    }
    box.className = 'eg-grid n' + panels.length + (syn.erindi && panels.length === 2 ? ' erindi-wide' : '');
    box.innerHTML = panels.join('');
    renderRail(); renderErindiView();
  }

  // ══ ELDVARNABÓK — mánaðarlegt eigið eftirlit ══
  var EB_LIDIR = [
    [1, 'Flóttaleiðir greiðfærar og útgangar opnanlegir innan frá', 'Gangar, stigahús og neyðarútgangar'],
    [2, 'Brunahurðir lokast sjálfkrafa og eru ekki haldnar opnum', 'Ekkert fleygað; lokunarbúnaður virkar'],
    [3, 'Flóttaleiðamerkingar og útljós loga og sjást', 'Skilti óskemmd og ekki hulin'],
    [4, 'Slökkvitæki á merktum stað og aðgengileg', 'Innsigli heil og þjónustumiði í gildi'],
    [5, 'Brunaslöngur aðgengilegar og óskemmdar', 'Ekkert fyrir skápum; slanga upprúlluð'],
    [6, 'Neyðarlýsing — virkniprófun', 'Prófhnappur eða sjálfprófun; enginn lampi óvirkur'],
    [7, 'Brunaviðvörunarkerfi án bilunar- eða útsláttarboða', 'Stjórnstöð í eðlilegri stöðu'],
    [8, 'Vatnsúða- eða slökkvikerfi í lagi', 'Lokar opnir og þrýstingur eðlilegur'],
    [9, 'Rafmagnstöflur og tæknirými lokuð og ekki notuð sem geymsla', ''],
    [10, 'Eldfim efni og rusl geymd á öruggum stað', 'Ekkert við útveggi eða í flóttaleiðum'],
    [11, 'Rýmingaráætlun og leiðbeiningar uppi og þekktar', 'Starfsfólk veit hvert á að fara'],
  ];
  var MAN_LANGT = ['janúar', 'febrúar', 'mars', 'apríl', 'maí', 'júní', 'júlí', 'ágúst', 'september', 'október', 'nóvember', 'desember'];
  function ebManudir() {
    var d = new Date(), out = [];
    for (var i = 11; i >= 0; i--) {
      var x = new Date(d.getFullYear(), d.getMonth() - i, 1), m = x.getMonth();
      out.push({ key: x.getFullYear() + '-' + ('0' + (m + 1)).slice(-2), stutt: MAN_STUTT[m], heiti: MAN_LANGT[m] + ' ' + x.getFullYear() });
    }
    return out;
  }
  function ebRod(b, key) {
    var L = (b && b.eldvarnabok) || [];
    for (var i = 0; i < L.length; i++) if (L[i].manudur === key) return L[i];
    return null;
  }
  function ebSvarad(svor) { return EB_LIDIR.filter(function (l) { var s = svor && svor[l[0]]; return s && s.n; }).length; }
  function ebStadaTxt(b, r) {
    if (!r) return 'Ekki hafið';
    if (r.stada === 'undirritad') return 'Undirritað' + (r.undirritad_af ? ' — ' + r.undirritad_af : '');
    return 'Drög · ' + ebSvarad(r.svor) + ' af ' + EB_LIDIR.length + ' liðum';
  }
  function ebEignir() { return ((state.data && state.data.buildings) || []).filter(function (b) { return Array.isArray(b.eldvarnabok) && b.i_thjonustu !== false && b.id != null; }); }
  var eb = { fid: null, man: null, svor: {}, breytt: false, vinnur: false };
  function ebB() { return eignAfId(eb.fid); }
  function ebVelja(fid, man) {
    if (eb.breytt && eb.fid != null) ebVista(false, true);
    var L = ebEignir();
    if (fid == null || !L.some(function (b) { return b.id === fid; })) fid = L.length ? L[0].id : null;
    var M = ebManudir();
    eb.fid = fid; eb.man = man || eb.man || M[M.length - 1].key;
    var r = ebRod(ebB(), eb.man);
    eb.svor = JSON.parse(JSON.stringify((r && r.svor) || {}));
    eb.breytt = false;
    renderEldvarnabok();
  }
  function renderEldvarnabok() {
    var tab = document.querySelector('nav .tab[data-view="eldvarnabok"]');
    var L = ebEignir(), syn = synOf();
    var synileg = syn.eldvarnabok && L.length > 0;
    if (tab) tab.classList.toggle('hidden', !synileg);
    if (!synileg) return;
    if (eb.fid == null || !ebB()) { var M0 = ebManudir(); eb.fid = L[0].id; eb.man = M0[M0.length - 1].key; var r0 = ebRod(L[0], eb.man); eb.svor = JSON.parse(JSON.stringify((r0 && r0.svor) || {})); }
    var b = ebB(), M = ebManudir(), r = ebRod(b, eb.man), und = !!(r && r.stada === 'undirritad');
    var heiti = ''; M.forEach(function (m) { if (m.key === eb.man) heiti = m.heiti; });
    $('#eb-eignir').innerHTML = L.length > 1 ? L.map(function (x) {
      return '<button type="button" class="chip' + (x.id === eb.fid ? ' on' : '') + '" data-eb-eign="' + x.id + '">' + esc(x.nafn) + '</button>';
    }).join('') : '';
    $('#eb-man').innerHTML = M.map(function (m) {
      var rr = ebRod(b, m.key);
      return '<button type="button" class="ebmb' + (m.key === eb.man ? ' on' : '') + '" data-eb-man="' + m.key + '" title="' + esc(m.heiti + ' — ' + ebStadaTxt(b, rr)) + '">' +
        '<span>' + esc(m.stutt) + '</span><i class="' + (rr ? (rr.stada === 'undirritad' ? 'und' : 'drog') : '') + '"></i></button>';
    }).join('');
    var svarad = ebSvarad(eb.svor);
    $('#eb-main').innerHTML =
      '<div class="eb-h"><div><div class="kicker">Gátlisti · eigið eftirlit</div><h3>' + esc(b.nafn) + ' <span>· ' + esc(heiti) + '</span></h3></div>' +
        '<span class="eb-plate ' + (und ? 'und' : r || svarad ? 'drog' : '') + '" id="eb-plate">' + esc(und ? 'Undirritað' : 'Drög · ' + svarad + ' af ' + EB_LIDIR.length) + '</span></div>' +
      '<div class="eb-tw"><table class="eb-t"><thead><tr><th class="c">Nr</th><th>Liður</th><th>Niðurstaða</th><th>Athugasemd</th></tr></thead><tbody>' +
        EB_LIDIR.map(function (l) {
          var s = eb.svor[l[0]] || {};
          return '<tr data-nr="' + l[0] + '" class="' + (s.n === 'nei' ? 'nei' : '') + '"><td class="c num">' + l[0] + '</td>' +
            '<td><b>' + esc(l[1]) + '</b>' + (l[2] ? '<small>' + esc(l[2]) + '</small>' : '') + '</td>' +
            '<td><div class="eb-seg">' + [['ja', 'Já'], ['nei', 'Nei'], ['na', 'Á ekki við']].map(function (o) {
              return '<button type="button" data-n="' + o[0] + '"' + (s.n === o[0] ? ' class="on"' : '') + (und ? ' disabled' : '') + '>' + o[1] + '</button>';
            }).join('') + '</div></td>' +
            '<td><input class="eb-a" maxlength="500" placeholder="' + (und ? '' : 'Athugasemd') + '" value="' + esc(s.a || '') + '"' + (und ? ' disabled' : '') + '></td></tr>';
        }).join('') + '</tbody></table></div>' +
      '<div class="eb-foot">' + (und
        ? '<div class="eb-und">' + svgIc('hak', 2.2) + '<div><b>Undirritað af ' + esc(r.undirritad_af || '') + '</b><span>' + esc(fmtDate(r.undirritad_at)) + (r.erindi ? ' · frávik send sem erindi' : '') + '</span></div></div>' +
          '<span class="sp"></span><button type="button" class="kbtn" id="eb-prenta">' + svgIc('pdf', 1.8) + 'Prenta</button>'
        : '<label class="eb-nafn"><span>Undirskrift eldvarnarfulltrúa</span><input id="eb-nafn" maxlength="120" placeholder="Fullt nafn" value="' + esc(eb.nafn || '') + '"></label>' +
          '<span class="sp"></span><button type="button" class="kbtn" id="eb-vista">Vista drög</button>' +
          '<button type="button" class="gbtn" id="eb-undirrita">' + svgIc('hak', 2.2) + 'Undirrita mánuðinn</button>') + '</div>';
    renderEbHlid();
  }
  function renderEbHlid() {
    var b = ebB(), M = ebManudir();
    var nei = EB_LIDIR.filter(function (l) { var s = eb.svor[l[0]]; return s && s.n === 'nei'; });
    $('#eb-side').innerHTML =
      '<div class="egp"><div class="egp-h"><b>Frávik mánaðarins</b><span>' + nei.length + '</span></div>' +
        (nei.length ? nei.map(function (l) {
          var s = eb.svor[l[0]];
          return '<div class="egp-r"><span class="ebnr">' + l[0] + '</span><div class="egt"><b>' + esc(l[1]) + '</b><span>' + esc(s.a || 'Engin athugasemd skráð') + '</span></div></div>';
        }).join('') : '<div class="egp-e">Engin frávik skráð.</div>') +
        '<div class="egp-n">Þegar mánuðurinn er undirritaður verða frávik sjálfkrafa að erindi til Slökkvitækja ehf.</div></div>' +
      '<div class="egp"><div class="egp-h"><b>Síðustu mánuðir</b><span>' + esc(b ? b.nafn : '') + '</span></div>' +
        M.slice().reverse().slice(0, 6).map(function (m) {
          var r = ebRod(b, m.key);
          return '<div class="egp-r clk" data-eb-man="' + m.key + '"><div class="egt"><b>' + esc(m.heiti.charAt(0).toUpperCase() + m.heiti.slice(1)) + '</b><span>' + esc(ebStadaTxt(b, r)) + '</span></div>' +
            '<span class="kst ' + (r && r.stada === 'undirritad' ? 'gott' : r ? 'til' : 'oskrad') + '">' + (r && r.stada === 'undirritad' ? 'Undirritað' : r ? 'Drög' : 'Ekki hafið') + '</span></div>';
        }).join('') + '</div>' +
      '<div class="egp"><div class="egp-h"><b>Hver gerir hvað</b></div>' +
        '<div class="egp-r"><div class="egt"><b>Eigandi</b><span>Ber ábyrgð á eldvörnum og annast eigið eftirlit (reglugerð 723/2017, 3. og 26. gr.).</span></div></div>' +
        '<div class="egp-r"><div class="egt"><b>Eldvarnarfulltrúi</b><span>Fer yfir gátlistann og undirritar mánuðinn (11. gr.).</span></div></div>' +
        '<div class="egp-r"><div class="egt"><b>Slökkvitæki ehf.</b><span>Skoðar búnaðinn árlega og tekur við frávikum sem erindum.</span></div></div></div>';
  }
  function ebPlata() {
    var p = $('#eb-plate'); if (!p) return;
    var n = ebSvarad(eb.svor);
    p.textContent = 'Drög · ' + n + ' af ' + EB_LIDIR.length;
    p.className = 'eb-plate' + (n ? ' drog' : '');
  }
  function ebVista(undirrita, hljott) {
    var b = ebB(); if (!b || eb.vinnur) return Promise.resolve(false);
    var nafn = (($('#eb-nafn') || {}).value || '').trim();
    if (undirrita) {
      var vantar = EB_LIDIR.length - ebSvarad(eb.svor);
      if (vantar) { toast('Svaraðu öllum liðum áður en þú undirritar (' + vantar + ' eftir)'); return Promise.resolve(false); }
      if (!nafn) { toast('Skrifaðu nafn þess sem undirritar'); var ni = $('#eb-nafn'); if (ni) ni.focus(); return Promise.resolve(false); }
      if (!window.confirm('Undirrita eldvarnabók fyrir ' + b.nafn + '? Eftir undirritun er mánuðurinn læstur.')) return Promise.resolve(false);
    }
    eb.nafn = nafn;
    var fravik = EB_LIDIR.filter(function (l) { var s = eb.svor[l[0]]; return s && s.n === 'nei'; }).map(function (l) { return { nr: l[0], lidur: l[1] }; });
    var fid = eb.fid, man = eb.man, svor = JSON.parse(JSON.stringify(eb.svor));
    function beita(rod, mal) {
      var L = b.eldvarnabok || (b.eldvarnabok = []), i;
      for (i = 0; i < L.length; i++) if (L[i].manudur === rod.manudur) break;
      L[i] = rod;
      if (mal) (state.data.erindi = state.data.erindi || []).unshift({ id: mal, fid: fid, titill: 'Eldvarnabók — frávik í ' + MAN_LANGT[+man.slice(5) - 1] + ' ' + man.slice(0, 4), stada: 'mottekid', tegund: 'eldvarnabok', dags: new Date().toISOString() });
      if (eb.fid === fid && eb.man === man) eb.breytt = false;
      if (!hljott) renderEldvarnabok();
      renderEgYfir();
      if (!hljott) toast(undirrita ? (mal ? 'Mánuðurinn er undirritaður — frávik send sem erindi' : 'Mánuðurinn er undirritaður') : 'Drög vistuð');
      return true;
    }
    if (state.demo) {
      return Promise.resolve(beita({ manudur: man, svor: svor, stada: undirrita ? 'undirritad' : 'drog', undirritad_af: undirrita ? nafn : null,
        undirritad_at: undirrita ? new Date().toISOString() : null, uppf: new Date().toISOString(), erindi: null }, undirrita && fravik.length ? Date.now() : null));
    }
    eb.vinnur = true;
    var purl = apiUrl();
    return fetch(purl, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'eldvarnabok', site_id: fid, manudur: man, svor: svor, stada: undirrita ? 'undirritad' : 'drog', undirritad_af: nafn, fravik: fravik }) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        eb.vinnur = false;
        if (res.ok && res.j && res.j.rod) return beita(res.j.rod, res.j.mal);
        toast((res.j && res.j.error) || 'Vistun tókst ekki — reyndu aftur'); return false;
      })
      .catch(function () { eb.vinnur = false; toast('Vistun tókst ekki — reyndu aftur'); return false; });
  }
  // Atburðir eldvarnabókar (ein hlustun á sýninni — teikning tapar engu)
  (function () {
    var v = $('#v-eldvarnabok'); if (!v) return;
    v.addEventListener('click', function (e) {
      var t = e.target;
      var ei = t.closest('[data-eb-eign]'); if (ei) { ebVelja(+ei.getAttribute('data-eb-eign'), eb.man); return; }
      var mb = t.closest('[data-eb-man]'); if (mb) { ebVelja(eb.fid, mb.getAttribute('data-eb-man')); return; }
      var sb = t.closest('.eb-seg button'); if (sb && !sb.disabled) {
        var tr = sb.closest('tr'), nr = tr.getAttribute('data-nr'), n = sb.getAttribute('data-n');
        var s = eb.svor[nr] || (eb.svor[nr] = { n: null, a: '' });
        s.n = s.n === n ? null : n;
        tr.querySelectorAll('.eb-seg button').forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-n') === s.n); });
        tr.classList.toggle('nei', s.n === 'nei');
        eb.breytt = true; ebPlata(); renderEbHlid(); return;
      }
      if (t.closest('#eb-vista')) { ebVista(false); return; }
      if (t.closest('#eb-undirrita')) { ebVista(true); return; }
      if (t.closest('#eb-prenta')) { ebPrenta(); return; }   // 30.12.2026: nýja útlitið; window.print() á skjánum er varaleiðin í ebPrenta
    });
    v.addEventListener('input', function (e) {
      var inp = e.target.closest('.eb-a'); if (!inp) return;
      var nr = inp.closest('tr').getAttribute('data-nr');
      var s = eb.svor[nr] || (eb.svor[nr] = { n: null, a: '' });
      s.a = inp.value; eb.breytt = true;
    });
    v.addEventListener('focusout', function (e) { if (e.target.closest && e.target.closest('.eb-a')) renderEbHlid(); });
    // Óvistuð drög fara ekki forgörðum: vistuð hljóðlega þegar síðunni er lokað
    window.addEventListener('pagehide', function () {
      if (!eb.breytt || state.demo || eb.fid == null) return;
      try {
        var purl = apiUrl();
        fetch(purl, { method: 'POST', credentials: 'same-origin', keepalive: true, headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'eldvarnabok', site_id: eb.fid, manudur: eb.man, svor: eb.svor, stada: 'drog' }) });
      } catch (_) {}
    });
  })();
  // ── Kerfi skráð af kúnna (12.10.2026): „Skrá"/„Breyta" á hverju kerfi í töflunni → innfelld lína með
  //    Til staðar · Þjónustuaðili · Athugasemd → POST kerfi_skra → sama tafla og appið les. ──
  function kerfiSkraOpna(btn) {
    var tr = btn.closest('tr'), k = btn.getAttribute('data-kerfi-skra'), sid = +btn.getAttribute('data-sid');
    if (!tr || !k) return;
    var gamla = tr.parentNode.querySelector('.kskra'); if (gamla) gamla.parentNode.removeChild(gamla);
    if (tr.nextElementSibling && tr.nextElementSibling.classList.contains('kskra') && tr.nextElementSibling.getAttribute('data-k') === k) return;
    var b = drB, kr = ((b && b.kerfi) || []).filter(function (x) { return x.k === k; })[0] || {};
    var sel = function (v, cur) { return v === cur ? ' selected' : ''; };
    var row = document.createElement('tr'); row.className = 'kskra'; row.setAttribute('data-k', k); row.setAttribute('data-sid', sid);
    row.innerHTML = '<td colspan="7"><div class="kskra-f"><b>' + esc(KERFI_HEITI[k] || k) + '</b>' +
      '<label>Til staðar <select data-ks="til"><option value="ja"' + sel('ja', kr.til) + '>Já</option><option value="nei"' + sel('nei', kr.til) + '>Nei</option><option value="ovitad"' + sel('ovitad', kr.til || 'ovitad') + '>Veit ekki</option></select></label>' +
      '<label>Þjónustuaðili <select data-ks="adili"><option value="">— óbreytt —</option><option value="okkar"' + sel('okkar', kr.adili) + '>Slökkvitæki ehf.</option><option value="annar"' + sel('annar', kr.adili) + '>Annar aðili</option><option value="enginn">Enginn</option></select></label>' +
      '<input type="text" data-ks="nafn" maxlength="80" placeholder="Nafn þjónustuaðila (ef annar)">' +
      '<input type="text" data-ks="ath" maxlength="300" placeholder="Athugasemd (valfrjálst)">' +
      '<button type="button" class="kbtn sm" data-kskra-vista="1">' + svgIc('hak', 2) + 'Vista</button><button type="button" class="kbtn sm" data-kskra-haetta="1">Hætta við</button></div></td>';
    tr.parentNode.insertBefore(row, tr.nextSibling);
    var ta = row.querySelector('[data-ks="til"]'); if (ta) ta.focus();
  }
  function kerfiSkraVista(btn) {
    var row = btn.closest('.kskra'); if (!row) return;
    var g = function (n) { var el = row.querySelector('[data-ks="' + n + '"]'); return el ? el.value : ''; };
    var body = { action: 'kerfi_skra', site_id: +row.getAttribute('data-sid'), kerfi: row.getAttribute('data-k'), til: g('til'), adili: g('adili') || null, adili_nafn: g('nafn'), ath: g('ath') };
    btn.disabled = true;
    var purl = apiUrl();
    (state.demo ? Promise.resolve({ ok: true, j: { ok: true, kerfi: { k: body.kerfi, til: body.til, adili: body.adili === 'enginn' ? null : (body.adili || null) } } })
      : fetch(purl, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); })
        .catch(function () { return { ok: false, j: { error: 'Engin tenging' } }; }))
    .then(function (res) {
      btn.disabled = false;
      if (!res.ok || !res.j || !res.j.kerfi) { toast((res.j && res.j.error) || 'Vistun mistókst'); return; }
      var b = drB, L = b.kerfi = b.kerfi || [], hit = L.filter(function (x) { return x.k === res.j.kerfi.k; })[0];
      if (hit) { hit.til = res.j.kerfi.til; hit.adili = res.j.kerfi.adili; } else L.push({ k: res.j.kerfi.k, skylt: null, til: res.j.kerfi.til, adili: res.j.kerfi.adili });
      // Endurteikna skúffuna svo staðan, teljararnir og yfirlitsröndin sýni það sem var skráð
      var ut = ((state.data && state.data.eignir_utan) || []).indexOf(b);
      if (ut > -1) openUtan(ut); else if (drOpen > -1) openDrawer(drOpen);
      toast('Skráð — takk, þetta sést líka hjá okkur');
    });
  }
  // Smellir: úttekt á kerfum, opna eldvarnabók, síur á yfirliti
  document.addEventListener('click', function (e) {
    var t = e.target;
    var ks = t.closest && t.closest('[data-kerfi-skra]'); if (ks) { kerfiSkraOpna(ks); return; }
    var kv = t.closest && t.closest('[data-kskra-vista]'); if (kv) { kerfiSkraVista(kv); return; }
    var kh = t.closest && t.closest('[data-kskra-haetta]'); if (kh) { var r0 = kh.closest('.kskra'); if (r0) r0.parentNode.removeChild(r0); return; }
    if (t.closest && t.closest('[data-kerfi-uttekt]')) { openErindiB(drB, 'thjonusta'); return; }
    var eo = t.closest && t.closest('[data-eb-opna]');
    if (eo) { closeDrawer(); goView('eldvarnabok'); ebVelja(+eo.getAttribute('data-eb-opna')); window.scrollTo(0, 0); return; }
    var ys = t.closest && t.closest('[data-ysia]');
    if (ys) { yfSia.s = ys.getAttribute('data-ysia'); document.querySelectorAll('[data-ysia]').forEach(function (x) { x.classList.toggle('on', x === ys); }); yfSiaBeita(); return; }
    if (t.closest && t.closest('#yf-csv')) { yfCsv(); return; }
  });
  document.addEventListener('input', function (e) {
    if (e.target && e.target.id === 'yf-q') { yfSia.q = e.target.value.trim(); yfSiaBeita(); }
  });

  // Sýnishorn: kerfi, erindi og eldvarnabók á sýnishornsbyggingum
  function demoEignagatt() {
    var M = ebManudir();
    DEMO.buildings.forEach(function (b, bi) {
      b.kerfi = [
        { k: 'slokkvitaeki', skylt: 'ja', til: 'ja', adili: 'okkar' },
        { k: 'slongukefli', skylt: 'skilyrt', til: b.slo ? 'ja' : 'ovitad', adili: b.slo ? 'okkar' : null },
        { k: 'brunavidvorunarkerfi', skylt: 'skilyrt', til: b.br ? 'ja' : 'ovitad', adili: b.br ? 'okkar' : null },
        { k: 'neydarlysing', skylt: 'ja', til: 'ja', adili: b.light!=null ? 'okkar' : 'annar' },
        { k: 'utljos', skylt: 'ja', til: 'ja', adili: null },
        { k: 'rymingaruppdrattur', skylt: 'ja', til: bi % 2 ? 'ja' : 'ovitad', adili: null },
        { k: 'eldvarnaeftirlit', skylt: 'ja', til: 'ovitad', adili: null }];
      if(b.riser!=null)b.kerfi.push({k:'stigleidsla',skylt:'skilyrt',til:'ja',adili:'okkar'});
      b.eldvarnabok = M.map(function(m,j){
        var signed=j<11 || bi%3===1;
        var answers={};
        EB_LIDIR.slice(0,signed?11:9-bi%3).forEach(function(row){
          var k=row[0];
          answers[k]={n:k===8 && bi>4?'na':'ja',a:''};
        });
        answers[1].a=['Gangar og stigahús yfirfarin','Útgangar greiðir','Gengið um allar hæðir'][(bi+j)%3];
        answers[4].a=b.sl+' tæki á skrá';
        if(!signed && bi===0)answers[2]={n:'nei',a:'Fleygur við hurð á 2. hæð. Verkefni skráð.'};
        if(!signed && bi===3)answers[5]={n:'nei',a:'Bretti fyrir kefli í vörumóttöku.'};
        return {manudur:m.key,stada:signed?'undirritad':'drog',undirritad_af:signed?'Umsjón · Sólbrík':null,
          undirritad_at:signed?m.key+(j===11?'-01':'-24'):null,svor:answers,erindi:null};
      });
    });
    DEMO.erindi = [
      { id: 1, fid: 9000, titill: 'Endurnýja merkingar við lyftu', lysing: 'Tvær merkingar á jarðhæð eru orðnar máðar.', stada: 'i_vinnslu', tegund: 'verkbeidni', dags: new Date(Date.now() - 2 * 864e5).toISOString() },
      { id: 2, fid: 9003, titill: 'Aðgengi að slöngukefli', lysing: 'Færa þarf bretti frá kefli í vörumóttöku.', stada: 'mottekid', tegund: 'thjonusta', dags: new Date(Date.now() - 864e5).toISOString() },
      { id: 3, fid: 9001, titill: 'Yfirferð í verslunarrými', lokid_lysing: 'Staðsetningar tækja uppfærðar á teikningu.', stada: 'lokid', tegund: 'verkbeidni', dags: new Date(Date.now() - 20 * 864e5).toISOString() }];
  }

  /* ══ SKJÖL GÁTTARINNAR Í SKJALASNIÐI (30.12.2026) ═════════════════════════════════════════════════════════════════════
     Reikningayfirlitið, eldvarnabókin og þjónustubókin prentuðust sem skjárinn sjálfur með prentstílum. Nú eru þau smíðuð úr sömu gögnum í
     útliti annarra skjala félagsins (Skjalasnið, js/patches/604) og prentuð þaðan; það sem skjölin deila er GattOverview.skjal (yfirsyn.js).
     Skjárinn er óbreyttur. Náist sniðið ekki, kasti smíðin eða komist skjalið ekki á blað, prentar gamla leiðin nákvæmlega eins og áður.
     Upphæðir og dagsetningar eru sniðnar eins og á skjánum (fmtKr, fmtDate). Ekkert er sótt: allt kemur úr state.data. */
  function gattPrenta(heiti, smida, gamla) {
    var P = window.GattOverview && window.GattOverview.skjal;
    if (!P) { gamla(); return; }
    P.prenta(heiti, function (S) { return smida(S, P); }, gamla);
  }
  function skjalDags() { return fmtDate(new Date().toISOString().slice(0, 10)); }
  function skjalNafn() { return (state.data && state.data.account && state.data.account.name) || ''; }

  // Reikningayfirlit eftir greiðendum. Sama flokkun, röð og samtölur og renderReHopad teiknar á skjáinn: greiðandi → eign → reikningar.
  // Dálkurinn „Þjónusta“ og hlekkirnir „Spyrja“ og „Biðja um frestun“ eru faldir í prentstílunum í dag og eru því ekki á blaðinu.
  function reSkjal(S, P, filter) {
    var rows = (state.data.invoices || []).filter(function (r) { return !filter || r.bygging === filter; });
    var G = {}, order = [], eiginBase = state.data.account && state.data.account.base_id;
    rows.forEach(function (r) {
      var b = reEignAf(r);
      var gk = b && (b.base_id != null ? 'b' + b.base_id : 'n' + (b.greidandi || '')) || 'x';
      var gn = ((b && b.greidandi) || skjalNafn() || 'Greiðandi óþekktur').replace(/\s*\([^)]*\)\s*$/, '').trim();
      if (!G[gk]) { G[gk] = { nafn: gn, kt: (b && b.greidandi_kt) || '', base_id: b ? b.base_id : null, eignir: {}, eorder: [], sum: 0, n: 0, anUpph: 0 }; order.push(gk); }
      var g = G[gk], ek = b ? 'i' + b.id : 'n' + (r.bygging || '');
      if (!g.eignir[ek]) { g.eignir[ek] = { nafn: (b && b.nafn) || r.bygging || 'Eign óþekkt', adr: (b && b.heimilisfang) || '', rows: [], sum: 0, anUpph: 0 }; g.eorder.push(ek); }
      var e = g.eignir[ek]; e.rows.push(r);
      if (r.upphaed != null) { e.sum += Number(r.upphaed); g.sum += Number(r.upphaed); } else { e.anUpph++; g.anUpph++; }
      g.n++;
    });
    order.sort(function (a, b) {
      var A = G[a], B2 = G[b];
      var ea = eiginBase != null && A.base_id === Number(eiginBase), eb2 = eiginBase != null && B2.base_id === Number(eiginBase);
      if (ea !== eb2) return ea ? -1 : 1;
      return B2.sum - A.sum || A.nafn.localeCompare(B2.nafn, 'is');
    });
    S.nytt();
    var total = 0, totN = 0, totAn = 0;
    var efni = S.adilar(P.okkar(S), { eb: 'Viðskiptavinur', nafn: skjalNafn(), linur: [] });
    efni += order.map(function (gk) {
      var g = G[gk], radir = []; total += g.sum; totN += g.n; totAn += g.anUpph;
      g.eorder.sort(function (a, b) { return g.eignir[a].nafn.localeCompare(g.eignir[b].nafn, 'is'); });
      g.eorder.forEach(function (ek) {
        var e = g.eignir[ek];
        e.rows.slice().sort(function (a, b) { return String(b.dags || '').localeCompare(String(a.dags || '')); }).forEach(function (r, i) {
          if (!i) radir.push({ fy: e.nafn + (e.adr ? ' · ' + e.adr : '') + ' · ' + tala(e.rows.length, 'reikningur', 'reikningar') + ' · ' + fmtKr(e.sum) + (e.anUpph ? ' (' + e.anUpph + ' án upphæðar)' : '') });
          radir.push([P.b(r.nr || '—'), fmtDate(r.dags), r.lysing || '', r.upphaed != null ? fmtKr(r.upphaed) : '—',
            r.stada === 'greitt' ? 'Greitt' : r.stada === 'ogreitt' ? { h: '<span class="kr">Ógreitt</span>' } : '']);
        });
      });
      radir.push({ kl: 'al', c: ['Samtals', '', tala(g.n, 'reikningur', 'reikningar') + ' · ' + tala(g.eorder.length, 'eign', 'eignir') + (g.anUpph ? ' · ' + g.anUpph + ' án upphæðar' : ''), { h: '<span class="sx">' + esc(fmtKr(g.sum)) + '</span>' }, ''] });
      return S.kort(g.nafn, S.tafla(['Nr.', 'Dagsetning', 'Lýsing', ['Upphæð', 'r'], 'Staða'], radir, { kl: 'tt', breiddir: ['104px', '104px', '', '116px', '96px'] }), { haegri: 'Greiðandi' + (g.kt ? ' · kt. ' + esc(g.kt) : '') });
    }).join('');
    efni += order.length
      ? P.kortAn(S.samtolur([['Reikningar', tala(totN, 'reikningur', 'reikningar') + (totAn ? ' · ' + totAn + ' án upphæðar' : '')], ['Greiðendur', tala(order.length, 'greiðandi', 'greiðendur')], ['Samtals allir greiðendur', fmtKr(total)]])
          .replace('class="sa"', 'class="sa gt-sa" style="border-top:0"'))
      : P.kortAn(P.inn('Engir reikningar skráðir'));
    return S.skjal({ titill: 'Reikningayfirlit ' + skjalNafn(), css: P.CSS, sidur: [S.sida({ pilla: skjalDags(), eb: 'Brunahólf · Þjónustugátt', titill: 'Reikningayfirlit eftir greiðendum',
      haegri: '<b>' + esc(skjalNafn()) + '</b>' + esc(skjalDags()) + (filter ? ' · ' + esc(filter) : ''), k: 1, efni: efni })] });
  }
  function rePrenta() {
    var filter = state.reFilter || '';
    gattPrenta('Reikningayfirlit', function (S, P) { return reSkjal(S, P, filter); }, function () {
      document.body.classList.add('re-prent');
      var af = function () { document.body.classList.remove('re-prent'); window.removeEventListener('afterprint', af); };
      window.addEventListener('afterprint', af);
      setTimeout(function () { window.print(); setTimeout(af, 1500); }, 60);
    });
  }

  // Eldvarnabók: gátlisti undirritaðs mánaðar. Sömu ellefu liðir, niðurstöður og athugasemdir og á skjánum (eb.svor), og undirritunin.
  function ebSkjal(S, P) {
    var b = ebB(), r = b && ebRod(b, eb.man);
    if (!r || r.stada !== 'undirritad') throw new Error('mánuðurinn er ekki undirritaður');   // „Prenta“ er aðeins á undirrituðum mánuði
    var heiti = ''; ebManudir().forEach(function (m) { if (m.key === eb.man) heiti = m.heiti; });
    S.nytt();
    var nid = function (n) { return n === 'ja' ? S.ilagi() : n === 'nei' ? P.ek('Nei') : n === 'na' ? 'Á ekki við' : ''; };
    var efni = S.adilar(P.okkar(S), { eb: 'Eign', nafn: b.nafn, linur: [b.heimilisfang || '', skjalNafn()] }) +
      P.kortAn(S.tafla([['Nr', 'c'], 'Liður', 'Niðurstaða', 'Athugasemd'], EB_LIDIR.map(function (l) {
        var s = eb.svor[l[0]] || {};
        return [String(l[0]), { h: '<b>' + esc(l[1]) + '</b>' + (l[2] ? '<br><small>' + esc(l[2]) + '</small>' : '') }, nid(s.n), s.a || ''];
      }), { kl: 'tt', breiddir: ['52px', '', '112px', '204px'] })) +
      P.un(['Undirskrift eldvarnarfulltrúa <b>Undirritað af ' + esc(r.undirritad_af || '') + ' · ' + esc(fmtDate(r.undirritad_at)) + (r.erindi ? ' · frávik send sem erindi' : '') + '</b>'], 'th2 v');
    return S.skjal({ titill: 'Eldvarnabók ' + (b.nafn || '') + ' ' + heiti, css: P.CSS, sidur: [S.sida({ pilla: heiti.charAt(0).toUpperCase() + heiti.slice(1), eb: 'Gátlisti · eigið eftirlit',
      titill: (b.nafn || '') + ' · ' + heiti, haegri: '<b>Undirritað</b>Eldvarnabók · Þjónustugátt', k: 1, efni: efni })] });
  }
  function ebPrenta() { gattPrenta('Eldvarnabók', ebSkjal, function () { window.print(); }); }

  // Þjónustubók brunakerfis: bókin er aðeins teiknuð í eignaskúffunni, svo opna eignin (drB) á bókina sem er á skjánum. Smiðurinn er í skodanir.js.
  function bokPrenta(t) {
    var log = t.closest('.gs-log'), b = drB, nafn = skjalNafn();
    gattPrenta('Þjónustubók', function (S, P) { return GattPlan.bokSkjal(S, b, { P: P, nafn: nafn, dags: skjalDags() }); }, function () {
      const area=log.cloneNode(true);
      area.querySelector('button').remove();
      const page=document.createElement('section');page.id='gs-print';
      const h=document.createElement('h2');h.textContent='Brunahólf  /  Þjónustubók brunakerfis';
      page.append(h,area);document.body.appendChild(page);
      try{window.print();}finally{page.remove();}
    });
  }
  /* ══ /SKJÖL GÁTTARINNAR Í SKJALASNIÐI ══ */

  // Innri föll fyrir eignagatt.js (verkbeiðnapunktar, Mitt vinnusvæði) — hleðst á undan og kallar aðeins eftir boot
  window.Gatt = { apiUrl: apiUrl,
    renderRail: renderRail, renderErindiView: renderErindiView,
    state: state, svgIc: svgIc, toast: toast, synOf: synOf, eignAfId: eignAfId, vistaBlob: vistaBlob,
    renderYfirlit: renderYfirlit, renderEgYfir: renderEgYfir, renderEignasafn: renderEignasafn,
    openDrawer: openDrawer, openUtan: openUtan, closeDrawer: closeDrawer, drB: function () { return drB; },
    synaHaed: synaHaed, saekja: saekja, opnaLb: opnaLb, lokaLb: lokaLb, lbS: function () { return lbS; }, haedarSpjald: haedarSpjald, erindiRod: erindiRod,
    skodanirEignar: skodanirEignar, ebManudir: ebManudir, ebRod: ebRod, MAN_STUTT: MAN_STUTT, MAN_LANGT: MAN_LANGT,
    SLUG: function () { return SLUG; }, KERFI_ROD: KERFI_ROD, KERFI_HEITI: KERFI_HEITI,
  };
  boot();
})();
