/* Companies list view — alphabetical row list with search + sort */
(function(){'use strict';
var _cache=null,_cacheTime=0,_pending=false;
var _state={search:'', sortBy:'name', sortDir:'asc'};
/* 24.12.2026 — taflan teiknast í skömmtum: fyrstu 100 raðirnar strax, næstu 100 þegar skrunað er að þeim. Leit og röðun
   vinna alltaf á ÖLLUM röðunum (applySort(applySearch(buildAllRows()))), aðeins teikningin er skömmtuð.
   Mælt fyrir: 1.372 raðir + 1.372 falin spjöld = 32.300 hnútar í listanum. */
var SKAMMTUR=100, SPJOLD=60;
var _fjoldi=SKAMMTUR;   // hve margar raðir eru teiknaðar — helst milli endurteikninga svo skrunstaðan haldist
/* 24.12.2026 — sama tegundaflokkun og Ársskoðun (153 categoryOf), ekki eigin listi: hér vantaði Léttvatn, CO₂ og Brunaslöngu,
   svo 3.973 slökkvitæki og 757 slöngur lentu í „annað" og félag með 25 tæki sýndi 0/0/0. Það sem 153 kallar „annað" en þessi
   listi hefur alltaf talið (Óþekkt → slökkvitæki, Slönguskápur → slanga) helst óbreytt. */
function hopur(type,size){
  var A=window.Arsskodun, k=(A&&typeof A.categoryOf==='function')?A.categoryOf(type,size):'annad';
  if(k==='brunaslongur')return 'hose';
  if(k==='reykskynjarar')return 'smoke';
  if(k==='eldvarnarteppi')return 'other';
  if(k!=='annad')return 'ext';
  var t=String(type||'').toLowerCase();
  if(/slöngu|slang|hose/.test(t))return 'hose';
  if(/reyk|smoke/.test(t))return 'smoke';
  if(/teppi/.test(t))return 'other';
  if(/^óþekkt$|slökkvi|duft|vatn|co2|co₂|kolsýr|froð/.test(t))return 'ext';
  return 'other';
}
/* Fastar dálkabreiddir í tölvu- og töfluham: þemað (230) gerir töflur að display:block, svo breiddin réðst af lengsta nafninu
   sem var teiknað og dálkarnir hoppuðu til hliðar þegar næsti skammtur bættist við (mælt 170 px). Síminn (563) er óbreyttur. */
var BREIDD=[34,12,12,11,11,16,4];
function stillinn(){
  if(document.getElementById('_cl-fast'))return;
  var T='html:not([data-viewmode="mobile"]) body #view-companies ._cl_wrap table._cl_table',st=document.createElement('style');st.id='_cl-fast';
  st.textContent=T+'{display:table!important;table-layout:fixed!important;width:100%!important}'+
    BREIDD.map(function(b,i){return T+'>thead>tr>th:nth-child('+(i+1)+'){width:'+b+'%!important}';}).join('')+
    T+'>tbody>tr>td:first-child{overflow-wrap:anywhere}'+
    '#view-companies ._cl_wrap ._cl_subtitle{display:inline-block;background:#1c1e23;color:#eef1f4!important;padding:4px 10px;border-radius:3px}'+   // var dökkt letur á dökku
    '#view-companies ._cl_table td._cl-ovirkt::after{content:"Óvirkt";display:inline-block;margin-left:8px;padding:1px 8px;border-radius:99px;background:#fef3c7;color:#92400e;font-size:11px;font-weight:700}';
  document.head.appendChild(st);
}
function tomt(){return {ext:0,hose:0,smoke:0,other:0,nextInsp:null};}
async function loadData(){
  if(_cache && Date.now()-_cacheTime<5000) return _cache;
  _cacheTime=Date.now();
  // 6.385 tæki eru ekki 'urelt' — ein .select() skilaði bara fyrstu 1000 (84% vantaði)
  // svo tækjatalning og „næsta skoðun" á fyrirtækjalistanum voru rangar. Blaðsíðuflett.
  // 30.09.2026: þetta var SJÖTTI hleðslarinn sem skannaði `uttaeki` enda í enda.
  // `DB.cache.units` er sótt með select('*') í db.js og ber öll fjögur sviðin.
  // Sex ferðir verða að núlli. Bíður stutt eftir minninu (sama bið og í 222/153)
  // og fellur á netskönnunina óbreytta náist það ekki — aldrei verra en áður.
  async function taekiUrMinni(){
    for(var i=0;i<25;i++){
      var u=(window.DB&&DB.cache&&DB.cache.units)||null;
      if(u&&u.length) return u;
      await new Promise(function(res){ setTimeout(res,200); });
    }
    return null;
  }
  var _minni = await taekiUrMinni();
  var r = _minni
    ? { data: _minni.filter(function(u){ return !taekiUrNotkun(u.status); }) }
    : { data: await DB.fetchAll(function(from,to){ return DB.sb.from('uttaeki').select('fyrirtaeki_id,client,type,size,next_insp,status').not('status','in','(urelt,onytt)').order('id').range(from,to); }) };  // .order('id'): án einkvæmrar röðunar getur síðuskipting sleppt röðum
  // 24.12.2026: tækin fara á NÚMER félagsins; nafnið er aðeins varaleið fyrir tæki án númers. Áður á nafn: 22 nöfn eru á
  // fleiri en einu félagi (margir staðir) og þá sýndu báðar raðirnar samanlögð tæki beggja.
  var eftirId={}, numerNafns={};
  ((window.Companies&&Companies.list)||[]).forEach(function(c){
    if(!c||c.id==null)return;
    eftirId[c.id]=tomt();
    if(c.nafn&&numerNafns[c.nafn]==null)numerNafns[c.nafn]=c.id;
  });
  if(r&&r.data){
    r.data.forEach(function(u){
      var id=(u.fyrirtaeki_id!=null&&eftirId[u.fyrirtaeki_id])?u.fyrirtaeki_id:numerNafns[u.client];
      var s=eftirId[id];
      if(!s)return;   // félagið er ekki á listanum
      s[hopur(u.type,u.size)]++;
      if(u.next_insp && (!s.nextInsp || u.next_insp<s.nextInsp)) s.nextInsp=u.next_insp;
    });
  }
  // 2026-08-24 (Agnar ein-uppspretta): „Næsta skoðun" á að koma úr skýrslu/reikningi
  // (canonical brunnur 312), EKKI lágmarki á uttaeki.next_insp — það gaf rangan mánuð sem
  // stangaðist á við skýrsluna (t.d. janúar í stað ágúst). Yfirskrifum dagsetninguna fyrir
  // hvert fyrirtæki sem Á canonical skoðunarmánuð; önnur halda sínu fyrra gildi.
  try{
    if(window.CanonStadur){
      await CanonStadur.ready();
      Object.keys(eftirId).forEach(function(id){
        var cd=CanonStadur.nextDateOf(+id);
        if(cd) eftirId[id].nextInsp=cd;
      });
    }
  }catch(e){ console.warn('[CompaniesList] canonical merge', e); }
  _cache=eftirId;
  return eftirId;
}
function fmtDate(d){if(!d)return '—';var dt=new Date(d);if(isNaN(dt))return '—';return String(dt.getDate()).padStart(2,'0')+'/'+String(dt.getMonth()+1).padStart(2,'0')+'/'+dt.getFullYear();}
function daysUntil(d){if(!d)return null;var n=new Date();n.setHours(0,0,0,0);var t=new Date(d);t.setHours(0,0,0,0);return Math.round((t-n)/86400000);}
function escHtml(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function getSortVal(row,key){var d=row.data;if(key==='name')return row.name.toLowerCase();if(key==='ext')return d.ext;if(key==='hose')return d.hose;if(key==='smoke')return d.smoke;if(key==='total')return d.ext+d.hose+d.smoke+d.other;if(key==='next')return d.nextInsp||'9999-12-31';return row.name.toLowerCase();}
function applySort(rows){var dir=_state.sortDir==='asc'?1:-1;rows.sort(function(a,b){var av=getSortVal(a,_state.sortBy),bv=getSortVal(b,_state.sortBy);if(av<bv)return -1*dir;if(av>bv)return 1*dir;return a.name.localeCompare(b.name,'is');});return rows;}
/* 30.09.2026 — MÆLT Í VIÐMÓTINU (Fyrirtæki → leitarreitur, 1.213 félög):
   „pitstop" 2 · „660219-0480" 0 · „6602190480" 0 · „hjallahrauni" 0 ·
   „húsfélag" 188 · „husfelag" 0. Aðal-fyrirtækjalistinn leitaði AÐEINS í nafni,
   án broddstafa-flettingar — veikasti leitarreitur appsins, á þeim skjá sem er
   líklegast notaður fyrst. Raðirnar bera aðeins nafn (lesið af spjaldi), svo
   kennitala og heimilisfang eru sótt úr Companies.list eftir nafni.
   Fletting er afrituð orðrétt frá 377-fyrirtaekjaleit.js svo reitirnir tali eins.
   Kennitölusamanburður aðeins ef leitin ber tölustaf — annars er '' í öllu. */
function _clFold(s){return String(s||'').toLocaleLowerCase('is').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/ð/g,'d').replace(/þ/g,'th').replace(/æ/g,'ae').replace(/ö/g,'o');}
function applySearch(rows){
  if(!_state.search)return rows;
  var q=_clFold(_state.search.trim()), qKt=_state.search.replace(/\D/g,'');
  return rows.filter(function(r){
    if(r.leit==null){var c=r.co||{};r.leit=[_clFold(r.name),_clFold(c.heimilisfang)];r.kt=String(c.kennitala||'').replace(/\D/g,'');}
    return r.leit[0].indexOf(q)>=0 || r.leit[1].indexOf(q)>=0 || (qKt.length>=3 && r.kt.indexOf(qKt)>=0);
  });
}
/* 24.12.2026: síurnar Virk / Óvirk / Allir (174) ná nú yfir töfluna. Áður földu þær aðeins spjöldin undir henni og taflan sýndi öll
   1.372 félögin þótt „Virk 1280" væri valið. Leitin nær alltaf yfir öll félögin svo óvirkt félag finnist; röðin ber þá merkið „Óvirkt". */
function ovirkt(c){var S=window.FyrirtaekiStada;return !!(S&&S.isOvirk(c));}
function applyStada(rows){
  var S=window.FyrirtaekiStada, sia=S?S.sia():'all';
  if(sia==='all'||_state.search.trim())return rows;
  return rows.filter(function(r){return ovirkt(r.co)===(sia==='ovirk');});
}
/* 2026-05-08: Raðirnar eru geymdar svo innsláttur í leit smíði þær ekki aftur; refreshCompaniesList hreinsar.
   24.12.2026: lesnar úr Companies.list (með númeri) í stað földu spjaldanna — þau eru nú aðeins örfá (SPJOLD). */
var _allRowsCache=null;
function getCardName(card){var nameEl=card.querySelector('h2,h3,h4,strong,[class*="name"]');return nameEl?nameEl.textContent.trim():card.textContent.trim().split('\n')[0];}
function buildAllRows(){
  if(_allRowsCache)return _allRowsCache;
  _allRowsCache=((window.Companies&&Companies.list)||[]).filter(function(c){return c&&c.id!=null;}).map(function(c){
    return {id:c.id,co:c,name:String(c.nafn||'').trim(),data:(_cache&&_cache[c.id])||tomt()};
  });
  return _allRowsCache;
}
/* 2026-05-09: Find the live company-card matching `name` at click time
   instead of caching a card reference at decorate time. Was a stale-DOM
   bug: when Companies.render() re-ran (every realtime DB event, debounced
   3s), the cards in the cached `row.card` references became detached and
   row clicks dispatched .click() on detached buttons that did nothing. */
function findLiveCard(name){var v=document.getElementById('view-companies');if(!v)return null;var cards=v.querySelectorAll('.company-card');for(var i=0;i<cards.length;i++){if(getCardName(cards[i])===name)return cards[i];}return null;}
function gerRod(row){var d=row.data;var total=d.ext+d.hose+d.smoke+d.other;var dl=daysUntil(d.nextInsp);var dueColor=dl===null?'#9ca3af':dl<0?'#dc2626':dl<30?'#b45309':'#047857';var dueText=dl===null?'—':dl<0?(Math.abs(dl)+' dögum framyfir'):(dl+' dögum');var tr=document.createElement('tr');
  /* 14.12.2026: merki fyrir símaspjöldin (563) — engin tæki / engin skoðun */
  if(!total)tr.classList.add('_cl-tomt');if(dl===null)tr.classList.add('_cl-odags');
  /* Númer félagsins: 237 setur punktinn eftir því og 146 opnar félagið. 24.12.2026: EKKI data-co-id — um 20 pappar (199, 255,
     286 …) lesa fyrsta [data-co-id] undir #companies-main sem OPNA félagið og settu skjöl, afslátt og nótur fyrsta félagsins neðan við listann. */
  tr.setAttribute('data-felag-id',row.id);
  tr.style.cssText='border-bottom:1px solid #f3f4f6;cursor:pointer;transition:background .1s;';tr.onmouseover=function(){this.style.background='#f9fafb';};tr.onmouseout=function(){this.style.background='';};tr.innerHTML='<td'+(ovirkt(row.co)?' class="_cl-ovirkt"':'')+' style="padding:12px 14px;font-weight:600;color:#111;">'+escHtml(row.name)+'</td><td style="padding:12px 10px;text-align:center;font-weight:600;color:'+(d.ext>0?'#dc2626':'#cbd5e1')+';">'+d.ext+'</td><td style="padding:12px 10px;text-align:center;font-weight:600;color:'+(d.hose>0?'#0ea5e9':'#cbd5e1')+';">'+d.hose+'</td><td style="padding:12px 10px;text-align:center;font-weight:600;color:'+(d.smoke>0?'#f59e0b':'#cbd5e1')+';">'+d.smoke+'</td><td style="padding:12px 10px;text-align:center;font-weight:700;color:#111;">'+total+'</td><td style="padding:12px 14px;"><div style="font-weight:600;color:#111;">'+fmtDate(d.nextInsp)+'</div><div style="font-size:12px;color:'+dueColor+';font-weight:600;">'+dueText+'</div></td><td style="padding:12px 14px;text-align:right;color:#9ca3af;font-size:14px;">›</td>';tr.onclick=function(){
  // 2026-05-11: Skip the brittle "find hidden card → find button → click"
  // dance and call openDetail() ourselves, by id. The old flow silently no-op'd
  // when cards were detached (after realtime sync), forcing the user to refresh.
  if (window.Companies && typeof Companies.openDetail === 'function') {
    try { Companies.openDetail(row.id); return; } catch(_){}
  }
  // Fall back to the legacy card-click path if the direct call fails.
  var card=findLiveCard(row.name);
  if(!card){if(window.refreshCompaniesList)window.refreshCompaniesList();return;}
  var btns=card.querySelectorAll('button,a');
  for(var i=0;i<btns.length;i++){if(/Skoða|view/i.test(btns[i].textContent)){btns[i].click();return;}}
  if(btns[0])btns[0].click();
};[d.ext,d.hose,d.smoke].forEach(function(n,i){if(!n&&tr.cells[i+1])tr.cells[i+1].classList.add('_cl-null');});return tr;}
var _synileg=[], _vakt=null;
function meira(){var v=document.getElementById('view-companies');return v&&v.querySelector('._cl_meira');}
/* Teiknar næstu raðir AFTAN VIÐ þær sem fyrir eru (engin röð er teiknuð aftur) og uppfærir hnappinn neðst. */
function teiknaAd(n){
  var v=document.getElementById('view-companies');var tbody=v&&v.querySelector('._cl_table tbody');if(!tbody)return;
  var fra=tbody.children.length, til=Math.min(_synileg.length,n);
  if(til>fra){var b=document.createDocumentFragment();for(var i=fra;i<til;i++)b.appendChild(gerRod(_synileg[i]));tbody.appendChild(b);}
  var m=meira();if(!m)return;
  var eftir=_synileg.length-Math.max(fra,til);
  m.style.display=eftir>0?'':'none';
  if(eftir>0)m.textContent='Sýna fleiri ('+eftir+' eftir)';
}
function naesti(){_fjoldi=Math.min(_synileg.length,_fjoldi+SKAMMTUR);teiknaAd(_fjoldi);vaktaMeira();}
/* Hnappurinn neðst er líka vaktin: komi hann innan 1.200 px frá sýnilega svæðinu bætast næstu 100 raðir við. IntersectionObserver
   lætur aðeins vita við BREYTINGU, svo vaktin er sett aftur eftir hvern skammt (annars stæði hún föst á háum skjá). */
function vaktaMeira(){
  if(_vakt){_vakt.disconnect();_vakt=null;}
  var m=meira();if(!m||m.style.display==='none'||typeof IntersectionObserver!=='function')return;
  var rot=m.parentElement;
  // raunverulegi skrungámurinn: overflow-x:auto gefur líka overflowY 'auto', svo hæðin sker úr
  while(rot&&rot!==document.body&&!(rot.scrollHeight>rot.clientHeight+1&&/(auto|scroll)/.test(getComputedStyle(rot).overflowY)))rot=rot.parentElement;
  _vakt=new IntersectionObserver(function(e){if(e.some(function(x){return x.isIntersecting;}))naesti();},{root:(rot&&rot!==document.body)?rot:null,rootMargin:'1200px 0px'});
  _vakt.observe(m);
}
function renderTbody(){var v=document.getElementById('view-companies');var tbody=v.querySelector('._cl_table tbody');var sub=v.querySelector('._cl_subtitle');if(!tbody)return;var rows=buildAllRows();_synileg=applySort(applySearch(applyStada(rows)));tbody.innerHTML='';if(sub)sub.textContent='Listi · '+_synileg.length+' / '+rows.length+' fyrirtæki';
  teiknaAd(_fjoldi);vaktaMeira();}
function setSort(key){if(_state.sortBy===key){_state.sortDir=_state.sortDir==='asc'?'desc':'asc';}else{_state.sortBy=key;_state.sortDir=key==='name'?'asc':'desc';}updateSortIndicators();_fjoldi=SKAMMTUR;renderTbody();}
function updateSortIndicators(){var v=document.getElementById('view-companies');if(!v)return;var ths=v.querySelectorAll('._cl_table th[data-sort]');Array.prototype.forEach.call(ths,function(th){var k=th.dataset.sort;var arrow=th.querySelector('._cl_arrow');if(!arrow)return;if(_state.sortBy===k){arrow.textContent=_state.sortDir==='asc'?' ▲':' ▼';arrow.style.color='#2563eb';th.style.color='#2563eb';}else{arrow.textContent=' ⇅';arrow.style.color='#5b6472';th.style.color='#6b7280';}});}
async function decorate(){if(_pending)return;_pending=true;try{var v=document.getElementById('view-companies');if(!v)return;var grid=v.querySelector('.company-grid');if(!grid)return;if(grid.dataset._listShown==='1')return;await loadData();grid.style.display='none';var existing=v.querySelector('._cl_wrap');if(existing)existing.remove();stillinn();var wrap=document.createElement('div');wrap.className='_cl_wrap';
  var toolbar='<div style="display:flex;gap:10px;margin-bottom:10px;align-items:center;flex-wrap:wrap;"><input id="_cl_search" placeholder="🔎 Leita að fyrirtæki..." style="flex:1;min-width:200px;padding:10px 14px;border:1.5px solid #e5e7eb;border-radius:9px;font-size:14px;background:#fff;"><button id="_cl_clear" style="background:#f3f4f6;border:none;border-radius:8px;padding:9px 14px;font-size:13px;cursor:pointer;color:#374151;">Hreinsa</button></div>';
  var sub='<div class="_cl_subtitle" style="font-size:12px;color:#6b7280;margin:0 0 8px 0;"></div>';
  var thStyle='cursor:pointer;text-align:center;padding:12px 10px;font-size:11px;color:#6b7280;text-transform:uppercase;font-weight:700;letter-spacing:.3px;user-select:none;';
  var thLeftStyle='cursor:pointer;text-align:left;padding:12px 14px;font-size:11px;color:#6b7280;text-transform:uppercase;font-weight:700;letter-spacing:.5px;user-select:none;';
  var table='<table class="_cl_table" style="width:100%;border-collapse:collapse;font-size:13px;background:#fff;border-radius:10px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,.06);"><thead><tr style="background:#f9fafb;border-bottom:2px solid #e5e7eb;"><th data-sort="name" style="'+thLeftStyle+'">Fyrirtæki<span class="_cl_arrow"></span></th><th data-sort="ext" style="'+thStyle+'" title="Slökkvitæki">🧯 Slökkvi<span class="_cl_arrow"></span></th><th data-sort="hose" style="'+thStyle+'" title="Slönguskápar">🚒 Slöngur<span class="_cl_arrow"></span></th><th data-sort="smoke" style="'+thStyle+'" title="Reykskynjarar">🚨 Reyk<span class="_cl_arrow"></span></th><th data-sort="total" style="'+thStyle+'">Samtals<span class="_cl_arrow"></span></th><th data-sort="next" style="'+thLeftStyle+'">Næsta skoðun<span class="_cl_arrow"></span></th><th style="text-align:right;padding:12px 14px;"></th></tr></thead><tbody></tbody></table>'
    +'<button type="button" class="_cl_meira btn btn-outline" style="display:none;overflow-anchor:none;width:100%;margin-top:10px;min-height:44px"></button>';
  wrap.innerHTML=toolbar+sub+table;if(!grid.parentNode){return;}grid.parentNode.insertBefore(wrap,grid);grid.dataset._listShown='1';
  // földu spjöldin undir töflunni: aðeins örfá haldast (99 telur þau til að sjá hvort taflan varð til)
  while(grid.children.length>SPJOLD)grid.lastElementChild.remove();
  var leitR=document.getElementById('_cl_search');leitR.value=_state.search;   // leitin lifir endurteikningu, reiturinn á að sýna hana
  leitR.addEventListener('input',function(e){_state.search=e.target.value;_fjoldi=SKAMMTUR;renderTbody();});
  document.getElementById('_cl_clear').onclick=function(){leitR.value='';_state.search='';_fjoldi=SKAMMTUR;renderTbody();leitR.focus();};
  wrap.querySelector('._cl_meira').onclick=naesti;
  var ths=wrap.querySelectorAll('th[data-sort]');Array.prototype.forEach.call(ths,function(th){th.onclick=function(){setSort(th.dataset.sort);};});
  updateSortIndicators();renderTbody();}finally{_pending=false;}}
/* 18.09.2026 — FREMSTA BRÚN PRÓFUÐ HÉR OG HAFNAÐ. MÆLT (Companies.render() þar til
   1.191 raðir standa í ._cl_table): 950–1.000 ms með 80 ms teljaranum einum, en
   2.596/2.724/3.423 ms þegar decorate() var líka kallað á fremstu brún — 2,7× HÆGARA.
   Ástæðan: decorate() er sjálfsamhliða hvað hnúta varðar, en hún GRÍPUR `grid`-hnútinn
   og heldur honum YFIR `await loadData()` (~500 ms). Ræsi hún á fremstu brún nær hún í
   grid-hnút sem Companies.render() er enn að skipta út; á meðan heldur _pending læsingu
   svo RÉTTA kallið (teljarinn) fellur strax út, og loks stöðvar vörðurinn
   `if(!grid.parentNode) return;` hana þegjandi — engin tafla verður til. Listinn kom
   ekki fyrr en 5 s tifari pappa 99 rak hann af stað. 80 ms biðin er hér RÉTT: hún lætur
   Companies.render() klára áður en gripið er í hnútinn. Ekki setja fremstu brún á þetta
   nema decorate() hætti fyrst að halda hnút yfir await. */
function setupObserver(){var v=document.getElementById('view-companies');if(!v){setTimeout(setupObserver,500);return;}var mo=new MutationObserver(function(muts){var hasGrid=muts.some(function(m){for(var i=0;i<m.addedNodes.length;i++){var n=m.addedNodes[i];if(n.nodeType===1 && (String(n.className||'').indexOf('company-grid')>=0 || (n.querySelector && n.querySelector('.company-grid'))))return true;}return false;});if(hasGrid)setTimeout(decorate,80);});mo.observe(v,{childList:true,subtree:true});setTimeout(decorate,200);}
/* 2026-05-08: Removed setInterval(1500ms) safety net — patch
   99-companies-list-fix.js has its own 5s interval that does the same
   `tryForceRedecorate` work. Two intervals running simultaneously was
   doubling the polling cost on Companies view. */
setupObserver();
window.CompaniesListSpjold=SPJOLD;   // features.js teiknar ekki fleiri spjöld en þetta undir töflunni
window.refreshCompaniesList=function(){_cache=null;_allRowsCache=null;var v=document.getElementById('view-companies');var g=v&&v.querySelector('.company-grid');if(g){g.dataset._listShown='';g.style.display='';var w=v.querySelector('._cl_wrap');if(w)w.remove();}decorate();};
console.log('[CompaniesList] v2 loaded with search+sort');
})();