/* Companies list view — alphabetical row list with search + sort */
(function(){'use strict';
var _cache=null,_cacheTime=0,_pending=false;
var _state={search:'', sortBy:'name', sortDir:'asc'};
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
    : { data: await DB.fetchAll(function(from,to){ return DB.sb.from('uttaeki').select('client,type,next_insp,status').not('status','in','(urelt,onytt)').order('id').range(from,to); }) };  // .order('id'): án einkvæmrar röðunar getur síðuskipting sleppt röðum
  var byClient={};
  if(r&&r.data){
    r.data.forEach(function(u){
      if(!u.client)return;
      if(!byClient[u.client]) byClient[u.client]={ext:0,hose:0,smoke:0,other:0,nextInsp:null};
      var s=byClient[u.client];
      var t=String(u.type||'').toLowerCase();
      if(t.indexOf('slöngu')>=0||t.indexOf('hose')>=0) s.hose++;
      else if(t.indexOf('reyk')>=0||t.indexOf('smoke')>=0) s.smoke++;
      else if(t==='óþekkt'||t==='abc duft'||t==='vatn'||t==='co2'||t==='froðu'||t.indexOf('slökkvi')>=0) s.ext++;
      else s.other++;
      if(u.next_insp && (!s.nextInsp || u.next_insp<s.nextInsp)) s.nextInsp=u.next_insp;
    });
  }
  // 2026-08-24 (Agnar ein-uppspretta): „Næsta skoðun" á að koma úr skýrslu/reikningi
  // (canonical brunnur 312), EKKI nafna-strengs-lágmarki á uttaeki.next_insp — það gaf
  // rangan mánuð sem stangaðist á við skýrsluna (t.d. janúar í stað ágúst). Yfirskrifum
  // dagsetninguna fyrir hvert fyrirtæki sem Á canonical skoðunarmánuð; nöfn án fyrirtaeki-
  // raðar (engin skýrsla til að stangast á við) halda sínu fyrra gildi.
  try{
    if(window.CanonStadur){
      await CanonStadur.ready();
      var _cos=(window.Companies&&Companies.list)||[];
      _cos.forEach(function(c){
        if(!c||c.id==null||!c.nafn) return;
        var cd=CanonStadur.nextDateOf(c.id);
        if(cd){
          if(!byClient[c.nafn]) byClient[c.nafn]={ext:0,hose:0,smoke:0,other:0,nextInsp:null};
          byClient[c.nafn].nextInsp=cd;
        }
      });
    }
  }catch(e){ console.warn('[CompaniesList] canonical merge', e); }
  _cache=byClient;
  return byClient;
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
  var eftirNafni={};
  ((window.Companies&&Companies.list)||[]).forEach(function(c){var k=c.nafn||'';(eftirNafni[k]=eftirNafni[k]||[]).push(c);});
  return rows.filter(function(r){
    if(_clFold(r.name).indexOf(q)>=0)return true;
    return (eftirNafni[r.name]||[]).some(function(c){
      if(_clFold(c.heimilisfang).indexOf(q)>=0)return true;
      return qKt.length>=3 && String(c.kennitala||'').replace(/\D/g,'').indexOf(qKt)>=0;
    });
  });
}
/* 2026-05-08: Cache the parsed rows so search keystrokes don't re-walk
   the DOM (`grid.querySelectorAll('.company-card')` + per-card
   querySelector for the name). Was 30-60ms per keystroke at 56 cards;
   would be 200-400ms at 456. Invalidated when grid changes via
   refreshCompaniesList. */
var _allRowsCache=null;
function getCardName(card){var nameEl=card.querySelector('h2,h3,h4,strong,[class*="name"]');return nameEl?nameEl.textContent.trim():card.textContent.trim().split('\n')[0];}
function buildAllRows(){if(_allRowsCache)return _allRowsCache;var v=document.getElementById('view-companies');var grid=v.querySelector('.company-grid');if(!grid)return [];var cards=grid.querySelectorAll('.company-card');var rows=[];Array.prototype.forEach.call(cards,function(card){var name=getCardName(card);var d=_cache && _cache[name] || {ext:0,hose:0,smoke:0,other:0,nextInsp:null};rows.push({name:name,data:d});});_allRowsCache=rows;return rows;}
/* 2026-05-09: Find the live company-card matching `name` at click time
   instead of caching a card reference at decorate time. Was a stale-DOM
   bug: when Companies.render() re-ran (every realtime DB event, debounced
   3s), the cards in the cached `row.card` references became detached and
   row clicks dispatched .click() on detached buttons that did nothing. */
function findLiveCard(name){var v=document.getElementById('view-companies');if(!v)return null;var cards=v.querySelectorAll('.company-card');for(var i=0;i<cards.length;i++){if(getCardName(cards[i])===name)return cards[i];}return null;}
function renderTbody(){var v=document.getElementById('view-companies');var tbody=v.querySelector('._cl_table tbody');var sub=v.querySelector('._cl_subtitle');if(!tbody)return;var rows=buildAllRows();var visible=applySort(applySearch(rows));tbody.innerHTML='';if(sub)sub.textContent='Listi · '+visible.length+' / '+rows.length+' fyrirtæki';
  visible.forEach(function(row){var d=row.data;var total=d.ext+d.hose+d.smoke+d.other;var dl=daysUntil(d.nextInsp);var dueColor=dl===null?'#9ca3af':dl<0?'#dc2626':dl<30?'#b45309':'#047857';var dueText=dl===null?'—':dl<0?(Math.abs(dl)+' dögum framyfir'):(dl+' dögum');var tr=document.createElement('tr');
  /* 14.12.2026: merki fyrir símaspjöldin (563) — engin tæki / engin skoðun */
  if(!total)tr.classList.add('_cl-tomt');if(dl===null)tr.classList.add('_cl-odags');
  /* 237: surface co-id so CustomerBrief (ℹ︎) can decorate this row */
  var __co=window.Companies&&Companies.list&&Companies.list.find(function(c){return c.nafn===row.name;});
  if(__co&&__co.id!=null)tr.setAttribute('data-co-id',__co.id);
  tr.style.cssText='border-bottom:1px solid #f3f4f6;cursor:pointer;transition:background .1s;';tr.onmouseover=function(){this.style.background='#f9fafb';};tr.onmouseout=function(){this.style.background='';};tr.innerHTML='<td style="padding:12px 14px;font-weight:600;color:#111;">'+escHtml(row.name)+'</td><td style="padding:12px 10px;text-align:center;font-weight:600;color:'+(d.ext>0?'#dc2626':'#cbd5e1')+';">'+d.ext+'</td><td style="padding:12px 10px;text-align:center;font-weight:600;color:'+(d.hose>0?'#0ea5e9':'#cbd5e1')+';">'+d.hose+'</td><td style="padding:12px 10px;text-align:center;font-weight:600;color:'+(d.smoke>0?'#f59e0b':'#cbd5e1')+';">'+d.smoke+'</td><td style="padding:12px 10px;text-align:center;font-weight:700;color:#111;">'+total+'</td><td style="padding:12px 14px;"><div style="font-weight:600;color:#111;">'+fmtDate(d.nextInsp)+'</div><div style="font-size:12px;color:'+dueColor+';font-weight:600;">'+dueText+'</div></td><td style="padding:12px 14px;text-align:right;color:#9ca3af;font-size:14px;">›</td>';tr.onclick=function(){
  // 2026-05-11: Skip the brittle "find hidden card → find button → click"
  // dance. Resolve the company id directly from Companies.list by name and
  // call openDetail() ourselves. The old flow silently no-op'd when cards
  // were detached (after realtime sync), forcing the user to refresh.
  if (window.Companies && Companies.list && typeof Companies.openDetail === 'function') {
    var co = Companies.list.find(function(c){return c.nafn === row.name;});
    if (co) { try { Companies.openDetail(co.id); return; } catch(_){} }
  }
  // Fall back to the legacy card-click path if the direct call fails.
  var card=findLiveCard(row.name);
  if(!card){if(window.refreshCompaniesList)window.refreshCompaniesList();return;}
  var btns=card.querySelectorAll('button,a');
  for(var i=0;i<btns.length;i++){if(/Skoða|view/i.test(btns[i].textContent)){btns[i].click();return;}}
  if(btns[0])btns[0].click();
};[d.ext,d.hose,d.smoke].forEach(function(n,i){if(!n&&tr.cells[i+1])tr.cells[i+1].classList.add('_cl-null');});tbody.appendChild(tr);});}
function setSort(key){if(_state.sortBy===key){_state.sortDir=_state.sortDir==='asc'?'desc':'asc';}else{_state.sortBy=key;_state.sortDir=key==='name'?'asc':'desc';}updateSortIndicators();renderTbody();}
function updateSortIndicators(){var v=document.getElementById('view-companies');if(!v)return;var ths=v.querySelectorAll('._cl_table th[data-sort]');Array.prototype.forEach.call(ths,function(th){var k=th.dataset.sort;var arrow=th.querySelector('._cl_arrow');if(!arrow)return;if(_state.sortBy===k){arrow.textContent=_state.sortDir==='asc'?' ▲':' ▼';arrow.style.color='#2563eb';th.style.color='#2563eb';}else{arrow.textContent=' ⇅';arrow.style.color='#cbd5e1';th.style.color='#6b7280';}});}
async function decorate(){if(_pending)return;_pending=true;try{var v=document.getElementById('view-companies');if(!v)return;var grid=v.querySelector('.company-grid');if(!grid)return;if(grid.dataset._listShown==='1')return;await loadData();grid.style.display='none';var existing=v.querySelector('._cl_wrap');if(existing)existing.remove();var wrap=document.createElement('div');wrap.className='_cl_wrap';
  var toolbar='<div style="display:flex;gap:10px;margin-bottom:10px;align-items:center;flex-wrap:wrap;"><input id="_cl_search" placeholder="🔎 Leita að fyrirtæki..." style="flex:1;min-width:200px;padding:10px 14px;border:1.5px solid #e5e7eb;border-radius:9px;font-size:14px;background:#fff;"><button id="_cl_clear" style="background:#f3f4f6;border:none;border-radius:8px;padding:9px 14px;font-size:13px;cursor:pointer;color:#374151;">Hreinsa</button></div>';
  var sub='<div class="_cl_subtitle" style="font-size:12px;color:#6b7280;margin:0 0 8px 0;"></div>';
  var thStyle='cursor:pointer;text-align:center;padding:12px 10px;font-size:11px;color:#6b7280;text-transform:uppercase;font-weight:700;letter-spacing:.3px;user-select:none;';
  var thLeftStyle='cursor:pointer;text-align:left;padding:12px 14px;font-size:11px;color:#6b7280;text-transform:uppercase;font-weight:700;letter-spacing:.5px;user-select:none;';
  var table='<table class="_cl_table" style="width:100%;border-collapse:collapse;font-size:13px;background:#fff;border-radius:10px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,.06);"><thead><tr style="background:#f9fafb;border-bottom:2px solid #e5e7eb;"><th data-sort="name" style="'+thLeftStyle+'">Fyrirtæki<span class="_cl_arrow"></span></th><th data-sort="ext" style="'+thStyle+'" title="Slökkvitæki">🧯 Slökkvi<span class="_cl_arrow"></span></th><th data-sort="hose" style="'+thStyle+'" title="Slönguskápar">🚒 Slöngur<span class="_cl_arrow"></span></th><th data-sort="smoke" style="'+thStyle+'" title="Reykskynjarar">🚨 Reyk<span class="_cl_arrow"></span></th><th data-sort="total" style="'+thStyle+'">Samtals<span class="_cl_arrow"></span></th><th data-sort="next" style="'+thLeftStyle+'">Næsta skoðun<span class="_cl_arrow"></span></th><th style="text-align:right;padding:12px 14px;"></th></tr></thead><tbody></tbody></table>';
  wrap.innerHTML=toolbar+sub+table;if(!grid.parentNode){return;}grid.parentNode.insertBefore(wrap,grid);grid.dataset._listShown='1';
  document.getElementById('_cl_search').addEventListener('input',function(e){_state.search=e.target.value;renderTbody();});
  document.getElementById('_cl_clear').onclick=function(){var i=document.getElementById('_cl_search');i.value='';_state.search='';renderTbody();i.focus();};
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
window.refreshCompaniesList=function(){_cache=null;_allRowsCache=null;var v=document.getElementById('view-companies');var g=v&&v.querySelector('.company-grid');if(g){g.dataset._listShown='';g.style.display='';var w=v.querySelector('._cl_wrap');if(w)w.remove();}decorate();};
console.log('[CompaniesList] v2 loaded with search+sort');
})();