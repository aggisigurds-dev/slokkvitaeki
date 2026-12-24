/* === FYRIRTÆKI Í ÞJÓNUSTU — STAÐA YFIRLIT v1 ===
 * Adds a "📋 Staða — yfirlit" button to the Fyrirtæki í Þjónustu page that
 * opens a single sortable/filterable status table of EVERY service customer:
 * Tæki · úttekt 2024/2025/2026 (green 📄↗ link when a report exists on Drive)
 * · Næsta skoðun, with grand totals + filter chips (vantar 2026 / engin gögn /
 * skoðun liðin). The whole picture of what's left, forgotten, missing.
 *
 * Report status comes from AppSettings.uttekt_files (kt → {year:url}, parsed
 * from the úttektarskýrslu filenames in Drive) + the uttaeki equipment history.
 * Self-contained: injects a button into the companies view, renders into an
 * overlay; touches no core file.
 */
(() => {
  if (window.__inserviceYfirlitInstalled) return;
  window.__inserviceYfirlitInstalled = true;

  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function digits(s){ return String(s||'').replace(/\D/g,''); }
  function fmtKt(k){ var c=digits(k); return c.length>=10? c.slice(0,6)+'-'+c.slice(6,10):c; }
  function todayStr(){ var d=new Date(); return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2); }

  // ---- equipment index (uttaeki) — same folding as patch 175 ----
  var _equip=null,_equipP=null;
  function _norm(s){ return String(s||'').toLowerCase()
    .replace(/húsfélagið|húsfélag|húsf\.?|rekstrarfélag|bílskýli|bílageymsla|sameign/g,'')
    .replace(/ehf\.?|slf\.?|sf\.?|svf\.?/g,'')
    .replace(/\b\d{3}\s+[a-záðéíóúýþæö]+\.?$/,'')
    .replace(/[^a-z0-9áðéíóúýþæö]+/g,' ').replace(/\s+/g,' ').trim(); }
  function _compact(s){ return _norm(s).replace(/\s+/g,''); }
  function _streetnum(s){ var n=_norm(s); var m=n.match(/([a-záðéíóúýþæö]{3,})\s*(\d+)/); return m?(m[1]+m[2]):''; }
  // 21.09.2026 (úttekt): ártölin voru HARÐKÓÐUÐ (y2024/y2025/y2026, „vantar 2026") — 1. janúar hefði yfirlitið
  // haldið áfram að spyrja um 2026 og aldrei sýnt 2027. Nú rúlla þau: líðandi ár + þrjú á undan (sama og 187).
  var AR_NU=new Date().getFullYear();
  var YEARS=[AR_NU-3,AR_NU-2,AR_NU-1,AR_NU].map(String);
  function _blank(){ return {units:0,y:{},next:null}; }
  function _add(e,u){ e.units++; var y=u.last_insp?String(u.last_insp).slice(0,4):null;
    if(y) e.y[y]=(e.y[y]||0)+1;
    if(u.next_insp&&(!e.next||u.next_insp<e.next)) e.next=u.next_insp; }
  function getEquip(){
    if(_equip) return Promise.resolve(_equip);
    if(_equipP) return _equipP;
    _equipP=(async function(){
      var SB=(window.DB&&DB.sb)||window.__vdaSB;
      if(!SB){ _equip={match:function(){return null;}}; return _equip; }
      var rows=[],from=0;
      // 2026-07-30 (Verkefnalisti 93677d13): worksite_id tekið með svo röð geti
      // talið tækin sem eru BEINT tengd sínum stað (sjá coEquipSt að neðan).
      try{ while(true){ var r=await SB.from('uttaeki').select('client,last_insp,next_insp,worksite_id').not('status','in','(urelt,onytt)').order('id').range(from,from+999);
        if(r.error)break; rows=rows.concat(r.data||[]); if(!r.data||r.data.length<1000)break; from+=1000; if(from>20000)break; } }catch(e){}
      // Per-staðar sannleikur síðustu skýrslu (PK fyrirtaeki_id) — trompa talninguna.
      // 10.09.2026: hér stóð `.range(0,1999)`. Sú tala er ekki beiðni um 2000
      // raðir heldur ósk sem PostgREST hunsar: það sker í 1000, skilar status
      // 200 og segir EKKERT. Taflan er ÓSÍUÐ hér og ber nákvæmlega eina röð á
      // fyrirtæki (mælt: 649 raðir = 649 ólík fyrirtæki, mest 1 hver), svo
      // þakið hennar er fjöldi fyrirtækja = 1313 — YFIR 1000. Í dag rúmast hún
      // (649) og fetchAll kostar því ekkert aukakall, en daginn sem hún fer
      // yfir hefðu horfnu raðirnar birst sem tæki sem „detta út úr prófílnum“
      // þótt Ársskoðun sýni sína tölu. .order('fyrirtaeki_id') gefur
      // einkvæma röðun svo síðuskipting sleppi engri röð (PK, engin tvítekning
      // — röðunin breytir því engri niðurstöðu í facts{}).
      var factRows=[];
      try{
        var factSel=function(a,b){ return SB.from('arsskodun_report_facts').select('fyrirtaeki_id,total_devices,report_year').order('fyrirtaeki_id').range(a,b); };
        factRows=(window.DB&&DB.fetchAll)?await DB.fetchAll(factSel):((await factSel(0,999)).data||[]);
      }catch(e){ factRows=[]; }
      var base={},comp={},street={},ws={},facts={};
      rows.forEach(function(u){ var b=_norm(u.client); if(!b)return; var c=_compact(u.client),s=_streetnum(u.client);
        (base[b]||(base[b]=_blank())); _add(base[b],u);
        (comp[c]||(comp[c]=_blank())); _add(comp[c],u);
        if(s){ (street[s]||(street[s]=_blank())); _add(street[s],u); } });
      rows.forEach(function(u){ if(u.worksite_id==null)return; var k=String(u.worksite_id);
        (ws[k]||(ws[k]=_blank())); _add(ws[k],u); });
      factRows.forEach(function(f){ if(f&&f.fyrirtaeki_id!=null) facts[String(f.fyrirtaeki_id)]=f; });
      // 16.12.2026 (K3): sama talning og Ársskoðun — v_uttaeki_fid_rollup (ArsTaekiTala í 175).
      var grp={}, grpRows=[];
      try{
        var grpSel=function(a,b){ return SB.from('v_uttaeki_fid_rollup').select('fyrirtaeki_id,units').order('fyrirtaeki_id').range(a,b); };
        grpRows=(window.DB&&DB.fetchAll)?await DB.fetchAll(grpSel):((await grpSel(0,999)).data||[]);
      }catch(e){ grpRows=[]; }
      grpRows.forEach(function(r){ if(r&&r.fyrirtaeki_id!=null) grp[String(r.fyrirtaeki_id)]=r; });
      _equip={ grpOf:function(id){ return id==null?null:(grp[String(id)]||null); }, rollupOk: grpRows.length>0,
        match:function(name){ var b=_norm(name); if(base[b])return base[b];
        var c=_compact(name); if(comp[c])return comp[c];
        var s=_streetnum(name); if(s&&street[s])return street[s]; return null; },
        wsOf:function(id){ return id==null?null:(ws[String(id)]||null); },
        factOf:function(id){ return id==null?null:(facts[String(id)]||null); } };
      return _equip;
    })();
    return _equipP;
  }
  // 2026-07-30 (Verkefnalisti 93677d13, VILLA „summa á kennitölu"): Tæki-dálkurinn
  // taldi AÐEINS eftir nafna-/götu-giski á client-strengnum — sam-nefndar (eða
  // fold-jafnar) staðir sömu kennitölu runnu saman í eitt hólf og hver röð sýndi
  // kt-summuna (Máni 61 + Midtown 61 → „122" á báðum; götu-giskið safnaði líka
  // gömlum client-strengja-útgáfum, sbr. Hamraborg 7 = 30 í stað 14 í patch 175).
  // Forgangsröð per röð (sama regla og bldEquipSt í 175):
  //   (a) arsskodun_report_facts.total_devices (per-staðar sannleikur skýrslu),
  //   (b) uttaeki með worksite_id = staðurinn,
  //   (c) nafna-match (fallback) — ALDREI summa yfir kennitöluna.
  function coEquipSt(equip, c){
    var st = (equip && equip.match) ? equip.match(c && c.nafn) : null;   // (c)
    if(c && c.id!=null && equip){
      var w = equip.wsOf ? equip.wsOf(c.id) : null;                      // (b)
      if(w && w.units>0) st = w;
      var f = equip.factOf ? equip.factOf(c.id) : null;                  // (a)
      if(f && +f.total_devices>0) st = Object.assign({}, st||_blank(), { units:+f.total_devices });
      // 2026-08-24 (Agnar ein-uppspretta / öryggismál): canonical brunnur (312)
      // RÆÐUR skoðunarmánuði + tækjafjölda — nákvæmlega sami staður og prófíllinn
      // og 175 Rekstrarfélög lesa. SKOÐUNARMÁNUÐUR = AÐEINS skýrsla/reikningur, annars
      // óþekkt (null); ALDREI nafna-strengs-dagsetningin (rangur mánuður = brunahætta).
      // Tækjafjöldi = canonical þegar til, annars fyrra best-gisk (aldrei falsað 0).
      if(window.CanonStadur && CanonStadur.rowOf && CanonStadur.rowOf(c.id)){
        st = Object.assign({}, st||_blank());
        var cu = CanonStadur.countOf(c.id);
        if(cu!=null) st.units = cu;
        st.next = CanonStadur.nextDateOf(c.id);
      }
      // 16.12.2026 (K3): talan sjálf = regla Ársskoðunar (175 ArsTaekiTala), ekki skýrslutalan.
      var ars = window.ArsTaekiTala ? window.ArsTaekiTala(equip, c.id) : null;
      if(ars!=null) st = Object.assign({}, st||_blank(), { units:ars });
    }
    return st || null;
  }
  // 2026-09-17: þögnin er RÉTT — hreinn lestur úr stillingum með {} sem fallbakk.
  // Sé AppSettings ekki hlaðið stöðvar vörðurinn kallið áður en nokkuð kastast; ekkert
  // er skrifað og engin tala er fölsuð (tækjafjöldi kemur frá CanonStadur hér að ofan).
  function uttektFiles(){ try{ if(window.AppSettings&&AppSettings.path) return AppSettings.path('uttekt_files')||{}; }catch(e){} return {}; }

  function inServiceList(){
    var cos=(window.Companies&&Companies.list)||[];
    // 2026-07-09 (audit): sama regla og patch 153 — líka blob-áskrift/tæki og brunakerfi.
    var arsMap={}, bruMap={};
    // 2026-09-17: þögnin er RÉTT — lestur með {} sem fallbakk, ekkert skrif. Þetta er
    // AÐEINS síunarleið (hverjir teljast í þjónustu); hún bætir við, hendir engu út og
    // skrifar hvergi. Fyrsta skilyrðið (er_i_thjonustu úr DB) stendur óháð stillingunum.
    try{ if(window.AppSettings&&AppSettings.path){ arsMap=AppSettings.path('arsskodun_customers')||{}; bruMap=AppSettings.path('brunakerfi_customers')||{}; } }catch(e){}
    return cos.filter(function(c){
      if(c.er_i_thjonustu===true) return true;
      var a=arsMap[String(c.id)];
      if(window.InServiceClients&&InServiceClients.afskrad&&InServiceClients.afskrad(c,a)) return !!bruMap[String(c.id)];
      if(a&&(a.subscribed===true||(a.equipment&&Object.values(a.equipment).some(function(v){return +v>0})))) return true;
      if(bruMap[String(c.id)]) return true;
      if(window.InServiceClients&&InServiceClients.hasCo) return InServiceClients.hasCo(c);
      return false;
    });
  }

  var _fltr='all';
  function yCell(done,units,url){
    if(!done) return '<td style="padding:5px 4px;border-bottom:1px solid #eef1f5;text-align:center;color:#d1d5db">·</td>';
    var v=units>0?units:'✓'; var style=url?'color:#15803d;background:#f0fdf4':'color:#1d4ed8;background:#eff6ff';
    var inner=url?'<a href="'+esc(url)+'" target="_blank" rel="noopener" style="color:inherit;text-decoration:none">'+v+' 📄↗</a>':v;
    return '<td style="padding:5px 4px;border-bottom:1px solid #eef1f5;text-align:center;font-weight:700;'+style+'">'+inner+'</td>';
  }
  async function renderOverview(box){
    box.innerHTML='<div style="color:#94a3b8;padding:24px">Hleð…</div>';
    var equip=await getEquip(); var uf=uttektFiles(); var today=todayStr();
    try{ if(window.CanonStadur) await CanonStadur.ready(); }catch(e){}   // 312: hlaða canonical mánuð/fjölda áður en coEquipSt les hann
    var all=inServiceList().map(function(c){
      // Per-staðar talning (facts → worksite → nafn) — sjá coEquipSt að ofan.
      var kt=digits(c.kennitala); var st=coEquipSt(equip,c); var lks=uf[kt]||{};
      var units=st?st.units:0;
      // d[ár] = úttekt það ár: tæki með last_insp á árinu EÐA skýrsluhlekkur. Elsta árið (dálkur 1) telur aðeins
      // hlekk — óbreytt hegðun frá því 2023 var þar — og telst ekki til „gagna" frekar en áður.
      var d={}; YEARS.forEach(function(y,i){ d[y]=(i>0&&!!(st&&st.y&&st.y[y]>0))||!!lks[y]; });
      var dNu=d[YEARS[3]], dEldri=d[YEARS[1]]||d[YEARS[2]];
      var hasData=units>0||dNu||dEldri;
      var next=st?st.next:null; var overdue=!!(next&&next<today&&hasData);
      var cls=!hasData?'none':(dNu?'done':(dEldri?'need':'other'));
      return {c:c,kt:kt,units:units,d:d,lks:lks,next:next,overdue:overdue,cls:cls,hasData:hasData};
    });
    var tot={n:all.length,done:0,need:0,none:0,overdue:0};
    all.forEach(function(r){ if(r.cls==='done')tot.done++; else if(r.cls==='need')tot.need++; else if(r.cls==='none')tot.none++; if(r.overdue)tot.overdue++; });
    var rows=all.filter(function(r){ var f=_fltr;
      if(f==='done')return r.cls==='done'; if(f==='need')return r.cls==='need'; if(f==='none')return r.cls==='none'; if(f==='overdue')return r.overdue; return true; });
    rows.sort(function(a,b){ return (a.c.nafn||'').toLowerCase()<(b.c.nafn||'').toLowerCase()?-1:1; });
    function chip(k,l){ var on=_fltr===k; return '<button data-f="'+k+'" class="_isy-chip" style="padding:6px 12px;border:1px solid '+(on?'#0f172a':'#cbd5e1')+';background:'+(on?'#0f172a':'#fff')+';color:'+(on?'#fff':'#475569')+';border-radius:99px;font-size:12.5px;font-weight:600;cursor:pointer">'+l+'</button>'; }
    var bd='1px solid #eef1f5';
    var trs=rows.map(function(r){
      var nm = r.c && r.c.id ? '<a href="#" data-coid="'+r.c.id+'" class="_isy-open" style="color:#2563eb;text-decoration:none">'+esc(r.c.nafn||'—')+'</a>' : esc(r.c.nafn||'—');
      var unitCell='<td style="padding:5px 6px;border-bottom:'+bd+';text-align:center;'+(r.units>0?'font-weight:600':'color:#b45309')+'">'+(r.units>0?r.units:'0')+'</td>';
      var nextCell = r.next ? '<td style="padding:5px 6px;border-bottom:'+bd+';text-align:center;'+(r.overdue?'background:#fef2f2;color:#b91c1c;':'color:#475569;')+'font-variant-numeric:tabular-nums;white-space:nowrap">'+esc(r.next)+(r.overdue?' ⚠':'')+'</td>' : '<td style="padding:5px 6px;border-bottom:'+bd+';text-align:center;color:#cbd5e1">—</td>';
      return '<tr><td style="padding:5px 6px;border-bottom:'+bd+'">'+nm+'</td>'+
        '<td style="padding:5px 6px;border-bottom:'+bd+';color:#64748b;font-variant-numeric:tabular-nums;white-space:nowrap">'+esc(fmtKt(r.kt))+'</td>'+
        unitCell+YEARS.map(function(y){ return yCell(r.d[y],r.units,r.lks[y]); }).join('')+nextCell+'</tr>';
    }).join('');
    if(!trs) trs='<tr><td colspan="8" style="padding:18px;text-align:center;color:#94a3b8">Ekkert fannst.</td></tr>';
    box.innerHTML=
      '<div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;flex-wrap:wrap">'+
        '<button id="_isy-back" style="padding:7px 13px;border:1px solid #cbd5e1;background:#fff;border-radius:8px;font-weight:600;font-size:13px;cursor:pointer">‹ Til baka</button>'+
        '<h2 style="margin:0;font-size:18px;font-weight:750">Staða — yfirlit (öll fyrirtæki í þjónustu)</h2>'+
        '<button id="_isy-print" style="margin-left:auto;padding:7px 13px;border:1px solid #0f172a;background:#0f172a;color:#fff;border-radius:8px;font-weight:600;font-size:13px;cursor:pointer">🖨 Prenta skýrslu</button>'+
      '</div>'+
      '<div class="_ovr-totals" style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px">'+
        '<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:8px 14px;font-size:13px"><b>'+tot.n+'</b> fyrirtæki</div>'+
        '<div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:8px 14px;font-size:13px;color:#15803d">✓ <b>'+tot.done+'</b> með úttekt '+AR_NU+'</div>'+
        '<div style="background:#fefce8;border:1px solid #fde68a;border-radius:10px;padding:8px 14px;font-size:13px;color:#b7791f">⏳ <b>'+tot.need+'</b> vantar '+AR_NU+'</div>'+
        '<div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:10px;padding:8px 14px;font-size:13px;color:#b45309">⚠ <b>'+tot.none+'</b> engin gögn</div>'+
        '<div style="background:#fef2f2;border:1px solid #fecaca;border-radius:10px;padding:8px 14px;font-size:13px;color:#b91c1c">⏰ <b>'+tot.overdue+'</b> skoðun liðin</div>'+
      '</div>'+
      '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">'+
        chip('all','Allir ('+all.length+')')+chip('done','✓ Með úttekt '+AR_NU+' ('+tot.done+')')+chip('need','⏳ Vantar '+AR_NU+' ('+tot.need+')')+chip('none','⚠ Engin gögn ('+tot.none+')')+chip('overdue','⏰ Skoðun liðin ('+tot.overdue+')')+
      '</div>'+
      '<div style="overflow-x:auto;background:#fff;border:1px solid #e2e8f0;border-radius:12px"><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr>'+
      ['Fyrirtæki','Kennitala','Tæki'].concat(YEARS,['Næsta skoðun']).map(function(h,i){ return '<th style="text-align:'+(i<2?'left':'center')+';color:#64748b;font-size:12px;padding:8px 6px;border-bottom:1px solid #eef1f5">'+h+'</th>'; }).join('')+
      '</tr></thead><tbody>'+trs+'</tbody></table></div>';
    box.querySelector('#_isy-back').onclick=function(){ closeOverview(); };
    var _pb=box.querySelector('#_isy-print'); if(_pb) _pb.onclick=function(){ if(window.SlokkPrint) window.SlokkPrint('Fyrirtæki í þjónustu — staða og úttektir', box); };
    box.querySelectorAll('._isy-chip').forEach(function(c){ c.onclick=function(){ _fltr=c.getAttribute('data-f'); renderOverview(box); }; });
    box.querySelectorAll('._isy-open').forEach(function(a){ a.onclick=function(e){ e.preventDefault(); var id=a.getAttribute('data-coid');
      try{ if(window.Companies&&Companies.openDetail) Companies.openDetail(isNaN(id)?id:parseInt(id,10)); else if(window.VidskDetail&&VidskDetail.show) VidskDetail.show(parseInt(id,10)); }catch(err){} }; });
  }

  function closeOverview(){ var ov=document.getElementById('_isy-view'); if(ov) ov.style.display='none'; }
  function openOverview(){
    // Render into a fixed, body-level overlay so the page re-rendering its
    // own list area can never wipe or hide it.
    var ov=document.getElementById('_isy-view');
    if(!ov){
      ov=document.createElement('div'); ov.id='_isy-view';
      ov.style.cssText='position:fixed;inset:0;background:#f8fafc;z-index:99999;overflow:auto;padding:18px 20px 60px';
      var inner=document.createElement('div'); inner.id='_isy-inner'; inner.style.cssText='max-width:1100px;margin:0 auto';
      ov.appendChild(inner); document.body.appendChild(ov);
    }
    ov.style.display=''; renderOverview(document.getElementById('_isy-inner'));
  }

  function ensureButton(){
    var m=document.getElementById('companies-main'); if(!m||!m.parentElement) return;
    if(document.getElementById('_isy-btn')) return;
    var bar=document.createElement('div'); bar.id='_isy-btnbar'; bar.style.cssText='display:flex;justify-content:flex-end;padding:8px 12px 0';
    var b=document.createElement('button'); b.id='_isy-btn'; b.textContent='📋 Staða — yfirlit';
    b.style.cssText='padding:8px 14px;border:1px solid #0f172a;background:#0f172a;color:#fff;border-radius:9px;font-weight:600;font-size:13px;cursor:pointer';
    b.onclick=openOverview; bar.appendChild(b);
    m.parentElement.insertBefore(bar, m);
  }
  setInterval(ensureButton, 1500);
  setTimeout(ensureButton, 800);
})();
