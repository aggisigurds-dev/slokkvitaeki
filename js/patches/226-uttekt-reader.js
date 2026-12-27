/* 226-uttekt-reader.js — "Sjálfvirk útfylling úr úttektarskýrslu" box on the
 * company page. Reads the newest report's parsed lines (uttekt_skyrsla_lines,
 * filled cloud-side from the úttektarskýrslu PDFs) and lets the user create the
 * tæki from it — each gets an auto TMP- number, last service = Yfirferð, dated
 * to the report. Manual override: pick another report year. To attach a missing
 * report, point at the Skjöl section below.
 *
 * Sits in the left column under the tæki list. Additive; reuses the same uttaeki
 * insert shape as patch 73 (bulk add).
 */
(function () {
  'use strict';
  if (window.__uttektReaderInstalled) return;
  window.__uttektReaderInstalled = true;

  function SB(){ return (window.DB && DB.sb) || null; }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
  function digits(s){ return String(s||'').replace(/\D/g,''); }
  function dash(kt){ var d=digits(kt); return d.length>=10?d.slice(0,6)+'-'+d.slice(6,10):d; }
  function driveUrl(id){ return id && String(id).indexOf('sb:')!==0 ? 'https://brunaholf.netlify.app/api/skjal?id='+encodeURIComponent(id) : ''; }
  function storageUrl(p){
    if(!p) return '';
    var base=String(window.SUPABASE_URL||'').replace(/\/+$/,''); if(!base) return '';
    var s=String(p).replace(/^\/+/,''); var i=s.indexOf('/'); if(i<1) return '';
    return base+'/storage/v1/object/public/'+s.slice(0,i)+'/'+s.slice(i+1).split('/').map(encodeURIComponent).join('/');
  }
  // Storage-first: opinbert Supabase-URL ef til, annars authed Drive-proxy.
  function docUrl(d){ if(!d) return ''; return storageUrl(d.storage_path) || driveUrl(d.drive_file_id); }

  // Which report the tækjalisti was built from — saved per company (synced via
  // AppSettings) so the proof shows on every device.
  // 2026-09-17: þögnin er RÉTT í báðum — getSource er hreinn lestur sem fellur á null,
  // og bregðist saveSource sér AppSettings sjálft um að segja frá og setja í biðröð
  // (85-app-settings). Þá birtist bara ekkert „byggt á"-merki: ekkert verður ósatt.
  function getSource(coId){ try{ if(window.AppSettings&&AppSettings.path){ var all=AppSettings.path('inspection_source')||{}; return all[String(coId)]||null; } }catch(_){} return null; }
  function saveSource(coId, src){ try{ if(window.AppSettings&&AppSettings.save){ var o={inspection_source:{}}; o.inspection_source[String(coId)]=src; return AppSettings.save(o); } }catch(_){} return Promise.resolve(); }
  // „Tengd skýrsla" footer. Á fjölstaða-kt (Center/Pizzan) málaði base-join
  // nýjustu systurskýrsluna á Plaza/Hlaðvarpinn. Aðeins þessi fyrirtaeki_id;
  // óstaðsettar base-raðir aðeins þegar kt á einn stað.
  async function fetchReportDocs(baseId, coId, multiloc){
    var sb=SB(); if(!sb) return [];
    var out=[], seen={};
    function add(rows){
      (rows||[]).forEach(function(d){
        if(!d) return;
        var k=[d.year,d.drive_file_id||'',d.storage_path||'',d.notes||''].join('|');
        if(seen[k]) return; seen[k]=1; out.push(d);
      });
    }
    try{
      if(coId){
        var r=await sb.from('customer_documents').select('year,drive_file_id,storage_path,notes,fyrirtaeki_id')
          .eq('fyrirtaeki_id', coId).eq('doc_type','uttektarskyrsla');
        add(r.data);
      }
      if(baseId && !multiloc){
        var r2=await sb.from('customer_documents').select('year,drive_file_id,storage_path,notes,fyrirtaeki_id')
          .eq('customer_base_id', baseId).eq('doc_type','uttektarskyrsla');
        add((r2.data||[]).filter(function(d){ return d.fyrirtaeki_id==null || +d.fyrirtaeki_id===+coId; }));
      }
    }catch(e){}
    return out;
  }
  // The report the tækjalisti is based on: prefer the recorded import source,
  // else the newest attached úttektarskýrsla, else the newest report on file.
  function computeSrc(coId, repDocs){
    var rec=getSource(coId); if(rec&&rec.name) return Object.assign({_basis:true}, rec);
    var atts=((window.CompanyAttachments&&CompanyAttachments.list(coId))||[]).filter(function(a){
      if(a.kerfi) return false; // 27.12.2026: fylgimyndir og skjöl þjónustu (590) eru aldrei úttektarskýrsla þótt heitið nefni skoðun
      var k=a.kind||''; return k==='skyrsla' || /sko(ð|d)un|(ú|u)ttekt|sk(ý|y)rsl/i.test(a.name||'');
    });
    if(atts.length){ atts.sort(function(x,y){return (Date.parse(y.uploaded_at||0)||0)-(Date.parse(x.uploaded_at||0)||0);}); var a=atts[0]; return {name:a.name, att_id:a.id, year:a.year}; }
    if(repDocs&&repDocs.length){ var ds=repDocs.slice().sort(function(x,y){return (+y.year||0)-(+x.year||0);}); var d=ds[0]; return {name:(d.notes||('Skýrsla '+(d.year||''))), drive_file_id:d.drive_file_id, storage_path:d.storage_path, year:d.year}; }
    return null;
  }
  function sourceFooter(s){
    if(!s||!s.name) return '';
    var lab=s._basis?'Tækjalisti byggður á':'Tengd skýrsla';
    var when=s.ts?(' · '+new Date(s.ts).toLocaleDateString('is-IS')):'';
    var nm=esc(String(s.name).length>46?String(s.name).slice(0,44)+'…':s.name);
    var du = docUrl(s);
    var link = du ? '<a href="'+esc(du)+'" target="_blank" rel="noopener" class="rdr-srcname">📄 '+nm+' ↗</a>'
             : (s.att_id ? '<button type="button" class="rdr-srcname" data-srcatt="'+esc(s.att_id)+'">📄 '+nm+'</button>'
             : '<span class="rdr-srcname">📄 '+nm+'</span>');
    return '<div class="rdr-srcbar">📌 '+lab+': '+link+when+'</div>';
  }

  // 24.12.2026: tegund/stærð eins og „+ Bæta við tæki" (73) skrifar þær — 'CO₂', 'ABC Duft', '6 L' — svo tæki úr
  // reikningi/skýrslu passi við verðlistann og tækjalistann (áður 'CO2' / 'Duft' / '6 ltr').
  var CATMAP = {
    lettvatn:['Léttvatn','6 L'], duft2:['ABC Duft','2 kg'], duft6:['ABC Duft','6 kg'],
    co2_2:['CO₂','2 kg'], co2_5:['CO₂','5 kg'], slanga:['Brunaslanga',''],
    teppi:['Eldvarnateppi',''], reyk:['Reykskynjari','']
  };

  function getCoId(){
    var main=document.getElementById('companies-main'); if(!main) return null;
    var el=main.querySelector('[data-co-id]'); if(!el) return null;
    var v=el.getAttribute('data-co-id'); return (v&&/^\d+$/.test(v))?+v:null;
  }
  function getCo(coId){ var l=(window.Companies&&Companies.list)||[]; return l.find(function(c){return +c.id===+coId;})||null; }

  var _baseCache={};
  async function baseIdForKt(kt){
    var d=dash(kt); if(!d) return null;
    if(_baseCache[d]!==undefined) return _baseCache[d];
    var sb=SB(); if(!sb){ return null; }
    try{ var r=await sb.from('customers_base').select('id').eq('kennitala',d).limit(1);
      var id=(r.data&&r.data[0])?r.data[0].id:null; _baseCache[d]=id; return id; }catch(e){ return null; }
  }
  // Parsed report lines for a base. ÖRYGGI: customer_base_id er SAMEIGINLEGT
  // fyrir allar starfsstöðvar rekstrarfélags, svo á multiloc-kt síaði gamla
  // útgáfan EKKI á stað → lagði saman skýrslu-línur ALLRA staðanna (t.d. base
  // 786 = 7 staðir í einn haug). Þegar kt er rekstrarfélag höldum við AÐEINS
  // línum þessa staðar (fyrirtaeki_id === co.id); óstaðsettar/annarra-staða
  // línur eru EKKI taldar með (skilað sér í `others`-fjölda til upplýsingar).
  async function fetchLines(baseId, co, multiloc){
    var sb=SB(); if(!sb||!baseId) return { rows:[], others:0 };
    try{ var r=await sb.from('uttekt_skyrsla_lines').select('year,report_month,category,category_label,cnt,service,drive_file_id,fyrirtaeki_id').eq('customer_base_id',baseId);
      var all=r.data||[];
      if(multiloc && co){
        var mine=all.filter(function(l){ return +l.fyrirtaeki_id===+co.id; });
        return { rows:mine, others: all.length-mine.length };
      }
      return { rows:all, others:0 };
    }catch(e){ return { rows:[], others:0 }; }
  }

  function tmpSerial(){ return 'TMP-'+Math.random().toString(36).slice(2,8).toUpperCase(); }

  // Bucket an EXISTING uttaeki row into the same category keys as CATMAP, so the
  // import can reconcile the report counts against what's already registered.
  function catOf(u){
    var t=(u.type||'').toLowerCase(), s=(u.size||'').toLowerCase();
    if(/reyk|smoke/.test(t)) return 'reyk';
    if(/teppi|blanket/.test(t)) return 'teppi';
    if(/slang|slöng|hose/.test(t)) return 'slanga';
    if(/co2|co₂|kolsýr|kolsyr/.test(t)) return /\b5\b|5\s*kg/.test(s)?'co2_5':'co2_2';
    if(/léttv|lettv|abf|vatn|water|froð|frod/.test(t)) return 'lettvatn';
    if(/duft|abc|pfc/.test(t)) return /\b(6|9|12)\b/.test(s)?'duft6':'duft2';
    return null;
  }

  // Classify a reikningur LÍNU-lýsing í CATMAP-flokk. TÆKI-lína = byrjar á
  // „Yfirferð" EÐA „Hleðsla" — HVOR TVEGGJA telst eitt tæki. Staðfest á R-000510
  // (Brynja): léttvatn yfirferð 4 + hleðsla 4 = 8 = skýrslan (aldrei sama tækið
  // bæði yfirfarið OG hlaðið á sama reikningi). Skýrslugerð/Akstur/Vinna/Skilti/
  // Þrýstimælir/Píla eru EKKI tæki.
  // Normalize sub-/superscript digits svo „Co₂"/„Co²" → „co2".
  function normDigits(s){
    return String(s||'')
      .replace(/[₀-₉]/g,function(c){return String.fromCharCode(c.charCodeAt(0)-0x2080+48);})
      .replace(/²/g,'2').replace(/³/g,'3').replace(/¹/g,'1');
  }
  function descToCat(desc){
    var d=normDigits(desc).toLowerCase();
    // Fjarlægja afsláttar-viðskeytið („· −20% afsl.") ÁÐUR en stærð er lesin —
    // annars myndi t.d. „· −5% afsl." á CO₂ 2 kg línu passa við /\b5\b/ og
    // lenda ranglega í co2_5 (og −6/−9/−12% flytja duft2→duft6). Öll % í dag
    // eru −20% svo þetta er dulið í dag, en tólið á að þola aðra afslætti.
    d=d.replace(/[−–-]\s*\d+\s*%[\s\S]*$/,'');
    // TÆKI = Yfirferð (skoðað) · Hleðsla (endurhlaðið) · Nýtt (nýselt) — öll þrjú
    // eru tæki sem kúnninn á eftir heimsókn. Aðrar línur (varahlutir/þjónusta) NEI.
    if(!/^\s*(yfirfer|hle[ðd]sl|n[ýy]tt)/.test(d)) return null;
    // „Hleðsla Co2 pr. Kg.“ ×10 eru tíu KÍLÓ, ekki tíu tæki (25.12.2026).
    if(/pr\.?\s*kg|byrjunargjald/.test(d)) return null;
    if(/skýrslugerð|skyrslugerd|akstur|vinna|þrýstimæl|thrystimael|p[íi]la|skilti|o-hringur|úðastútur|udastutur|slanga fyrir/.test(d)) return null;
    if(/reyk|smoke|hitaskynj/.test(d)) return 'reyk';
    if(/teppi|blanket/.test(d)) return 'teppi';
    if(/slang|slöng|hose/.test(d)) return 'slanga';
    if(/co2|kolsýr|kolsyr/.test(d)) return /\b5\b|5\s*kg/.test(d)?'co2_5':'co2_2';
    if(/léttv|lettv|abf|vatn|water|froð|frod/.test(d)) return 'lettvatn';
    if(/duft|abc|pfc/.test(d)) return /\b(6|9|12)\b/.test(d)?'duft6':'duft2';
    return null;
  }
  // ALLIR slökkvitæki-úttektarreikningar (solur, source='uttekt') fyrir kt →
  // tegunda-taldar línur PER reikning (nýjast fyrst). Notandinn getur valið 2025
  // EÐA 2026 o.s.frv. Reikningurinn lifir í Kröfu yfirliti þótt skýrslan/
  // prófíltengingin sé týnd, svo þetta er áreiðanlega uppsprettan.
  // Er þessi kt rekstrarfélag — þ.e. á hún 2+ LIFANDI þjónustu-starfsstöðvar?
  // (Álftamýri/Vélsmiðja Orms o.fl. — sami reikningur MÁ ALDREI sjálfkrafa lenda
  //  á öllum stöðunum. Sjá fact-check 2026-07-22.)
  async function siblingLocations(co){
    var sb=SB(); if(!sb||!co) return [];
    var d=String(co.kennitala||'').replace(/\D/g,'');
    if(d.length!==10 || d==='9999999999') return [];
    var dashed=d.slice(0,6)+'-'+d.slice(6);
    try{
      var r=await sb.from('fyrirtaeki').select('id,nafn,heimilisfang')
        .eq('er_i_thjonustu',true).is('deleted_at',null)
        .or('kennitala.eq.'+d+',kennitala.eq.'+dashed);
      return (r.data||[]).filter(function(f){ return f.id!==co.id; });
    }catch(_){ return []; }
  }
  function parseInvLinur(s){
    var arr = Array.isArray(s.linur) ? s.linur
            : (typeof s.linur==='string' ? (function(){ try{return JSON.parse(s.linur||'[]');}catch(_){return [];} })() : []);
    var counts={};
    arr.forEach(function(l){ var c=descToCat(l&&l.desc); if(!c) return; var n=parseInt(l.qty,10)||0; if(n>0) counts[c]=(counts[c]||0)+n; });
    var year=new Date(s.created_at).getFullYear();
    var lines=Object.keys(counts).map(function(k){ return { category:k, cnt:counts[k], year:year }; });
    return { lines:lines, num:s.num, date:s.created_at, year:year };
  }
  // Slökkvitæki-úttektarreikningar (solur, source='uttekt').
  //
  // ÖRYGGI (fact-check 2026-07-22): reikningur ber `customer_id` sem bendir á
  // NÁKVÆMLEGA þá starfsstöð sem var heimsótt (staðfest: 78/81 með gilt
  // customer_id, 0 með ranga kt). Þess vegna tengjum við á `customer_id=co.id`
  // — EKKI á kt (sem myndi dreifa sama reikningi á allar starfsstöðvar
  // rekstrarfélags og láta stað sem á eftir að skoða líta „búinn" út).
  //   • own      = customer_id === co.id  → óhætt að samræma.
  //   • sibling  = sama kt en annar customer_id → BIRT MEÐ VIÐVÖRUN, aldrei
  //                sjálfkrafa; notandi verður að staðfesta rétta starfsstöð.
  //   • Reikningar án customer_id lenda í `own` AÐEINS ef kt er ekki
  //     rekstrarfélag; annars fara þeir í `sibling` (óviss).
  //   • 24.12.2026 (Verkefnalisti e91cb4d9, „Innvoicið ræður“): Stólpa-reikningar (til maí 2026, t.d. R-108114) eru EKKI
  //     í solur — línur þeirra eru lesnar af PDF-inu í reikningslinur (lykill reikningslestur.reikningur_nr).
  //     Þeir bætast í `own` AÐEINS sé reikningsskjalið sjálft (customer_documents) skráð á ÞENNAN stað. Dálkurinn
  //     reikningslestur.fyrirtaeki_id er EKKI notaður: hann er staða lestrarins og úreldist þegar skjal er fært
  //     (mælt 25.12.2026: samreikningur átta staða stóð enn á níunda staðnum). Skjal sem er parað við annan stað er
  //     samreikningur og er sleppt. Sama númer í solur ræður (nýrri heimild).
  // Stólpi rukkaði stundum yfirferð OG hleðslu á sama tækið, stundum hvort á sitt (mælt á 127 línupörum: 67 stemma við
  // summuna, 24 við hærri töluna). Neðri mörkin (cnt) ráða því hverju er bætt við; efri mörkin (cntMax) eru aðeins sýnd.
  function stolpaLinur(linur, year){
    var t={};
    (linur||[]).forEach(function(x){
      var c=descToCat(x.lysing); if(!c) return;
      var n=Math.round(Number(String(x.magn).replace(',','.'))||0); if(n<=0) return;
      var d=String(x.lysing||'').toLowerCase(), h=/^\s*yfirfer/.test(d)?'y':(/^\s*hle/.test(d)?'h':'n');
      t[c]=t[c]||{y:0,h:0,n:0}; t[c][h]+=n;
    });
    return Object.keys(t).map(function(k){
      var v=t[k], lag=Math.max(v.y,v.h)+v.n, ha=v.y+v.h+v.n, l={ category:k, cnt:lag, year:year };
      if(ha>lag) l.cntMax=ha;
      return l;
    });
  }
  // „Vegna“-línan á reikningnum: nefnir hún ÞENNAN stað? Fyrstu fimm stafir götu eða nafns duga („Nýbýlavegi“ / „Nýbýlavegur“).
  function nefnirStad(vegna, co){
    var v=String(vegna||'').toLowerCase(); if(v.trim().length<4) return true;   // engin vegna-lína → ekkert mælir gegn staðnum
    var ord=(String((co&&co.heimilisfang)||'').split(',')[0]+' '+String((co&&co.nafn)||'')).toLowerCase().split(/[^a-záðéíóúýþæö]+/);
    return ord.some(function(o){ return o.length>=5 && !/^(húsfélag|slökkvi|reykjavík|hafnarf|kópavog)/.test(o) && v.indexOf(o.slice(0,5))>=0; });
  }
  async function fetchStolpiInvoices(co){
    var sb=SB(); if(!sb||!co||co.id==null) return [];
    try{
      var dr=await sb.from('customer_documents').select('id').eq('fyrirtaeki_id', co.id).eq('doc_type','reikningur');
      if(dr.error) throw dr.error;
      var docIds=(dr.data||[]).map(function(x){ return x.id; });
      if(!docIds.length) return [];
      var svor=await Promise.all([
        sb.from('reikningslestur').select('reikningur_nr,dags,ar,kredit,doc_id,vegna').in('doc_id', docIds),
        sb.from('document_pairs').select('invoice_doc_id,fyrirtaeki_id').in('invoice_doc_id', docIds)
      ]);
      // Náist pörin ekki er ekki vitað hvað er samreikningur — þá er engin tillaga betri en röng.
      if(svor[0].error||svor[1].error) throw (svor[0].error||svor[1].error);
      var annars={}, her={}; (svor[1].data||[]).forEach(function(q){ if(q.fyrirtaeki_id==null) return; (+q.fyrirtaeki_id===+co.id?her:annars)[q.invoice_doc_id]=1; });
      // Samreikningur er oft aðeins skráður á greiðslustaðinn (R-108122: „vegna sölustaða: Núpalind 1, …“ á Strandgötu). Nefni reikningurinn
      // annan stað og hann er ekki paraður hér er engin tillaga gerð.
      var lestur=(svor[0].data||[]).filter(function(l){ return l && l.reikningur_nr && !l.kredit && !annars[l.doc_id] && (her[l.doc_id] || nefnirStad(l.vegna, co)); });
      if(!lestur.length) return [];
      var rr=await sb.from('reikningslinur').select('reikningur_nr,lysing,magn').in('reikningur_nr', lestur.map(function(l){ return l.reikningur_nr; })).gt('magn', 0);
      if(rr.error) throw rr.error;
      var eftirNr={}; (rr.data||[]).forEach(function(l){ (eftirNr[l.reikningur_nr]=eftirNr[l.reikningur_nr]||[]).push(l); });
      var out=[], seen={};
      lestur.forEach(function(l){
        if(seen[l.reikningur_nr]) return; seen[l.reikningur_nr]=1;
        var date=l.dags||(l.ar?(l.ar+'-01-01'):null); if(!date) return;
        var year=new Date(date).getFullYear();
        var lines=stolpaLinur(eftirNr[l.reikningur_nr], year);
        var skyrslur=(eftirNr[l.reikningur_nr]||[]).reduce(function(a,x){ return a+(/^\s*skýrslugerð/i.test(x.lysing||'')?(Number(x.magn)||0):0); },0);
        var iv={ lines:lines, num:l.reikningur_nr, date:date, year:year };
        if(skyrslur>=2) iv.ath='Á reikningnum eru '+Math.round(skyrslur)+' skýrslugerðir, svo hann gæti náð yfir fleiri staði.';
        if(lines.length) out.push(iv);
      });
      return out;
    }catch(e){ console.warn('[226] Stólpa-reikningar náðust ekki:', (e&&e.message)||e); return []; }
  }
  async function fetchInvoices(co, sibsPre){
    var sb=SB(); if(!sb||!co) return { own:[], siblings:[], multiloc:false };
    var d=String(co.kennitala||'').replace(/\D/g,'');
    var stolpi=await fetchStolpiInvoices(co);
    function medStolpa(own){
      var til={}; own.forEach(function(iv){ til[digits(iv.num)]=1; });
      return own.concat(stolpi.filter(function(iv){ return !til[digits(iv.num)]; }))
        .sort(function(a,b){ return (Date.parse(b.date)||0)-(Date.parse(a.date)||0); });
    }
    if(d.length!==10) return { own:medStolpa([]).slice(0,12), siblings:[], multiloc:false };
    var dashed=d.slice(0,6)+'-'+d.slice(6);
    var sibs=sibsPre || await siblingLocations(co);
    var multiloc=sibs.length>0;
    try{
      var r=await sb.from('solur').select('num,created_at,linur,customer_kt,customer_id,customer_nafn,krafa_note')
        .eq('source','uttekt').not('linur','is',null)
        .or('customer_kt.eq.'+d+',customer_kt.eq.'+dashed)
        .order('created_at',{ascending:false}).limit(24);
      var own=[], siblings=[];
      (r.data||[]).forEach(function(s){
        if(window.VidbotUttekt && VidbotUttekt.erVidbot(s.num, s.krafa_note)) return;   // viðbótarreikningur (488): tæki hans eru þegar á skýrslunni
        var iv=parseInvLinur(s); if(!iv.lines.length) return;
        var cid=(s.customer_id==null?null:+s.customer_id);
        if(cid===co.id){ own.push(iv); return; }
        if(cid==null && !multiloc){ own.push(iv); return; }   // stakur staður: óhætt
        iv.owner=s.customer_nafn||('starfsstöð #'+(cid==null?'?':cid));
        iv.owner_id=cid;
        siblings.push(iv);
      });
      return { own:medStolpa(own).slice(0,12), siblings:siblings.slice(0,12), multiloc:multiloc };
    }catch(e){ return { own:medStolpa([]).slice(0,12), siblings:[], multiloc:multiloc }; }
  }

  async function createFromLines(coId, nafn, lines, source){
    var sb=SB(); if(!sb) { alert('Engin tenging'); return; }
    var today=new Date(); var y=lines[0]&&lines[0].year ? lines[0].year : today.getFullYear();
    var lastInsp=y+'-06-01';
    var nextInsp=(y+1)+'-06-01';
    // Count what is ALREADY registered for this company, per category, so we
    // only add the tæki that are missing (no duplicates).
    // Telja á AUÐKENNI þegar það er til, ekki á nafni. Tveir staðir geta
    // borið sama nafn; nafna-talning bætti þá við of fáum eða of mörgum.
    // 2026-09-08: reglan var ANNAÐHVORT-EÐA — þegar auðkennið var til var nafnið
    // hunsað alveg. Tæki sem ber rétt nafn en `fyrirtaeki_id` NULL var þá
    // ósýnilegt, `have` vantaldist og lesarinn bætti við TVÍTAKI. Rétta reglan er
    // BÆÐI: auðkennið ræður, og að auki teljast munaðarlausar raðir (ekkert
    // auðkenni) sem bera nafnið — en aldrei rað annars staðar með sama nafni.
    var _fidNum=(coId!=null&&coId!=='')?Number(coId):null;
    // 25.12.2026: talið beint úr grunninum. Skyndiminnið (DB.cache.units) getur verið tómt eða gamalt og þá varð `have`
    // of lágt — sem bjó til tvítök. Náist skráin ekki er engu bætt við.
    var existing;
    if(_fidNum!=null){
      var _er=await sb.from('uttaeki').select('id,type,size,status,client,fyrirtaeki_id').eq('fyrirtaeki_id',_fidNum).limit(1000);
      if(_er.error||!_er.data){ alert('Tækjaskráin náðist ekki, svo engu var bætt við. Reyndu aftur.'); return; }
      existing=_er.data.concat(((window.DB&&DB.cache&&DB.cache.units)||[]).filter(function(u){ return u.fyrirtaeki_id==null && u.client===nafn; }));
    } else existing=((window.DB&&DB.cache&&DB.cache.units)||[]).filter(function(u){ return u.client===nafn; });
    // Úrelt/ónýt tæki teljast ÁFRAM með í `have` (annars kæmu tæki sem voru tekin úr skránni aftur inn), en sagt er frá þeim.
    var have={}, _ovirk={}; existing.forEach(function(u){ var c=catOf(u); if(!c) return; have[c]=(have[c]||0)+1;
      if(/^(urelt|úrelt|onytt|ónýtt)$/i.test(String(u.status||''))) _ovirk[c]=(_ovirk[c]||0)+1; });
    var rows=[], used={}, summary=[];
    var heimild=(source&&/^Reikningur/i.test(source.name||''))?'reikningur':'skýrsla';
    lines.forEach(function(l){
      var m=CATMAP[l.category]; var n=parseInt(l.cnt,10)||0; if(!m||n<=0) return;
      var existN=have[l.category]||0;
      var add=Math.max(0, n-existN);
      var label=m[0]+(m[1]?' '+m[1]:'');
      // Fleiri skráð en heimildin segir: ekkert eytt, en sagt frá svo hægt sé að taka umframtækin úr handvirkt.
      var efri=Math.max(n, parseInt(l.cntMax,10)||0), ovirk=_ovirk[l.category]||0;
      summary.push('• '+label+': '+heimild+' '+(efri>n?(n+'–'+efri):n)+' · skráð '+existN+(ovirk?(' (þar af '+ovirk+' merkt úrelt eða ónýtt)'):'')+' → '+
        (add>0?('bæti við '+add):(existN-ovirk>efri?('⚠ '+(existN-ovirk-efri)+' umfram — ekkert eytt'):(existN-ovirk<n?'ekkert bætt við':'fullt ✓'))));
      for(var i=0;i<add;i++){ var s; do{ s=tmpSerial(); }while(used[s]); used[s]=1;
        var _r={ serial:s, type:m[0], size:m[1]||null, client:nafn, location:'',
          last_insp:lastInsp, next_insp:nextInsp, status:'active', pressure:14 };
        // Án fyrirtaeki_id verður tækið draugur — sjá 73-bulk-add-units.
        if(_fidNum!=null){
          _r.fyrirtaeki_id=_fidNum;
          try{ var _c=((window.Companies&&Companies.list)||[]).find(function(x){return +x.id===_fidNum;});
               if(_c&&_c.customer_base_id!=null) _r.customer_base_id=Number(_c.customer_base_id); }catch(_){}
        }
        rows.push(_r); }
    });
    if(!summary.length){ alert('Engin tæki í skýrslunni.'); return; }
    // Remember which report this came from (proof), even if nothing new is added.
    var src = Object.assign({ name:'Skýrsla '+y, year:y, ts:Date.now() }, source||{});
    if(!rows.length){ try{ await saveSource(coId, src); }catch(_){} alert('✓ Öll tæki úr '+src.name+' ('+y+') eru þegar skráð — ekkert bætt við.\n\n'+summary.join('\n')); try{ if(window.Companies&&Companies.openDetail) Companies.openDetail(coId); }catch(_){} return; }
    if(!confirm(src.name+' ('+y+') — samræmt við skráð tæki hjá „'+nafn+'":\n\n'+summary.join('\n')+'\n\nBæta '+(rows.length===1?'einu tæki':rows.length+' tækjum')+' við sem vantar? (TMP-númer, uppfært við fyrstu skoðun)')) return;
    try{ await saveSource(coId, src); }catch(_){}   // aðeins þegar samþykkt er — „Hætta við“ breytir engu
    try{
      var r=await sb.from('uttaeki').insert(rows).select();
      if(r.error) throw r.error;
      if(window.DB&&DB.cache&&DB.cache.units&&r.data){ r.data.forEach(function(x){DB.cache.units.push(x);}); }
      try{ if(window.UttektTaeki&&UttektTaeki.rerender) UttektTaeki.rerender(coId); }catch(_){}
      try{ if(window.recomputeCompanyTotalCost) recomputeCompanyTotalCost(); }catch(_){}
      try{ if(window.Companies&&Companies.openDetail) Companies.openDetail(coId); }catch(_){}
      alert('✓ ' + rows.length + ' tæki bætt við úr ' + src.name + ' (' + y + ').');
    }catch(e){ alert('Villa: ' + (e.message||e)); }
  }

  function summary(lines){
    return lines.filter(function(l){return (parseInt(l.cnt,10)||0)>0;})
      .map(function(l){ var m=CATMAP[l.category]; return (l.cnt)+'× '+((m?m[0]+' '+m[1]:l.category_label)||l.category); })
      .join(' · ');
  }

  // Build synthetic lines from manually-typed counts and reuse createFromLines.
  function createFromCounts(coId, nafn, year, counts, source){
    var lines=Object.keys(counts)
      .filter(function(k){return (parseInt(counts[k],10)||0)>0;})
      .map(function(k){ return { category:k, cnt:parseInt(counts[k],10)||0, year:year }; });
    if(!lines.length){ alert('Sláðu inn fjölda á a.m.k. einni tegund.'); return; }
    createFromLines(coId, nafn, lines, source);
  }

  // ── PDF reading (úttektarskýrsla → counts) ───────────────────────────────
  // Loads pdf.js on first use, extracts the text, and parses the standard
  // Slökkvitæki úttektarskýrsla layout: "<tegund>. Fjöldi: N Í lagi: …".
  function ensurePdfJs(){
    if(window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if(window.__pdfjsLoading) return window.__pdfjsLoading;
    window.__pdfjsLoading=new Promise(function(res,rej){
      var s=document.createElement('script');
      s.src='https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js';
      s.onload=function(){ try{ window.pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js'; }catch(_){ } res(window.pdfjsLib); };
      s.onerror=function(){ rej(new Error('Gat ekki hlaðið PDF-lesara (net?)')); };
      document.head.appendChild(s);
    });
    return window.__pdfjsLoading;
  }
  async function readPdfText(file){
    var lib=await ensurePdfJs();
    var buf=await file.arrayBuffer();
    var pdf=await lib.getDocument({data:buf}).promise;
    var out='';
    for(var p=1;p<=pdf.numPages;p++){
      var page=await pdf.getPage(p);
      var tc=await page.getTextContent();
      out+=tc.items.map(function(it){return it.str;}).join(' ')+'\n';
    }
    return out;
  }
  function parseReportText(text){
    var t=String(text||'').replace(/ /g,' ').replace(/[₀-₉]/g,function(c){return String.fromCharCode(c.charCodeAt(0)-0x2080+48);});
    function grab(re){ var m=t.match(re); if(!m) return null; if(/^x$/i.test(m[1])) return 0; var n=parseInt(m[1],10); return isNaN(n)?null:n; }
    var counts={
      lettvatn: grab(/l[eé]ttvatn[\s\S]*?Fj[öo]ldi:\s*(x|\d+)/i),
      duft2:    grab(/duft\s*2\s*kg[\s\S]*?Fj[öo]ldi:\s*(x|\d+)/i),
      duft6:    grab(/duft\s*6[\s\S]*?Fj[öo]ldi:\s*(x|\d+)/i),
      co2_2:    grab(/co2\s*2\s*kg[\s\S]*?Fj[öo]ldi:\s*(x|\d+)/i),
      co2_5:    grab(/co2\s*5\s*kg[\s\S]*?Fj[öo]ldi:\s*(x|\d+)/i),
      slanga:   grab(/brunasl[öo]ng[\s\S]*?Fj[öo]ldi:\s*(x|\d+)/i),
      teppi:    grab(/eldvarnart?eppi[\s\S]*?Fj[öo]ldi:\s*(x|\d+)/i),
      reyk:     grab(/reykskynjar[\s\S]*?Fj[öo]ldi:\s*(x|\d+)/i)
    };
    var ym=t.match(/yfirfarin[\s\S]{0,40}?(20\d{2})/i)||t.match(/\b(20\d{2})\b/);
    return { counts:counts, year: ym?parseInt(ym[1],10):null };
  }

  function manualFormHtml(){
    return '<div class="rdr-man">'+
      '<div class="rdr-pdfrow">'+
        '<input type="file" accept="application/pdf,.pdf" class="rdr-pdf-input" style="display:none">'+
        '<button type="button" class="rdr-pdfbtn">📄 Lesa úr PDF skýrslu → bæta tækjum við</button>'+
        '<span class="rdr-pdf-status rdr-muted"></span>'+
      '</div>'+
    '</div>';
  }
  function wireManual(body, coId, nafn){
    var pdfBtn=body.querySelector('.rdr-pdfbtn'), pdfInp=body.querySelector('.rdr-pdf-input'), pdfStat=body.querySelector('.rdr-pdf-status');
    if(!pdfBtn||!pdfInp) return;
    pdfBtn.onclick=function(){ pdfInp.click(); };
    pdfInp.onchange=async function(){
      var f=pdfInp.files&&pdfInp.files[0]; pdfInp.value='';
      if(!f) return;
      if(pdfStat){ pdfStat.textContent='⏳ Les PDF…'; }
      try{
        var text=await readPdfText(f);
        var pr=parseReportText(text);
        var total=0; Object.keys(pr.counts).forEach(function(k){ if(pr.counts[k]>0) total+=pr.counts[k]; });
        if(!total){ if(pdfStat){ pdfStat.textContent='⚠ Fann engar „Fjöldi"-tölur í þessari PDF'; } return; }
        if(pdfStat){ pdfStat.textContent='✓ Las '+total+' tæki'+(pr.year?(' · '+pr.year):'')+''; }
        // Keep the PDF as proof — upload it as that year's úttektarskýrslu so it
        // shows in Skjöl & viðhengi too, and record it as the tækjalisti source.
        var src={ name:f.name, year:pr.year||null, ts:Date.now() };
        if(window.CompanyAttachments&&CompanyAttachments.upload){
          // 2026-09-17: „PDF vistuð sem viðhengi" stóð UTAN if(meta) — og
          // CompanyAttachments.upload KASTAR ekki, það skilar null þegar upphleðslan
          // mistekst (111-company-attachments). Reiturinn fullyrti því að sönnunar-
          // skýrslan væri komin í Skjöl & viðhengi þótt hún væri hvergi. Tækjalistinn
          // er réttur eftir sem áður, svo hér er ekki hætt við — bara sagt satt.
          var _misVistun=null;
          try{ var meta=await CompanyAttachments.upload(coId, f, {kind:'skyrsla', year:String(pr.year||'')});
            if(meta){ src.att_id=meta.id; if(pdfStat){ pdfStat.textContent='✓ Las '+total+' tæki · PDF vistuð sem viðhengi'; } }
            else { _misVistun='upphleðsla skilaði engu'; }
          }catch(e){ _misVistun=(e&&e.message)||String(e); }
          if(_misVistun){
            try{ if(window.logProblem) window.logProblem('uttekt-reader-pdf-vistun', 'coId '+coId+': '+_misVistun); }catch(_){}
            if(pdfStat){ pdfStat.textContent='✓ Las '+total+' tæki · ⚠ PDF vistaðist EKKI sem viðhengi — hlaðið henni upp handvirkt í Skjöl & viðhengi'; }
          }
        }
        createFromCounts(coId, nafn, pr.year||new Date().getFullYear(), pr.counts, src);
      }catch(e){ if(pdfStat){ pdfStat.textContent='⚠ '+(e.message||e); } }
    };
  }

  // „Úr reikningi"-blokk: velja ÚTTEKTARREIKNING (2025 / 2026 / …) → samræma
  // tækjalista úr honum. Sýnir fellilista ef fleiri en einn reikningur er til.
  function invSummary(iv){ return iv.lines.map(function(l){ var m=CATMAP[l.category]; return (l.cntMax>l.cnt?(l.cnt+'–'+l.cntMax):l.cnt)+'× '+(m?m[0]+(m[1]?' '+m[1]:''):l.category); }).join(' · '); }
  function invOptLabel(iv){
    var d=''; try{d=new Date(iv.date).toLocaleDateString('is-IS');}catch(_){}
    var n=iv.lines.reduce(function(a,l){return a+(+l.cnt||0);},0), m=iv.lines.reduce(function(a,l){return a+(+l.cntMax||+l.cnt||0);},0);
    return (iv.num||'')+' · '+iv.year+' · '+(m>n?(n+'–'+m):n)+' tæki'+(d?(' · '+d):'');
  }
  function invoiceBlockHtml(inv){
    inv=inv||{}; var own=inv.own||[], sibs=inv.siblings||[];
    if(!own.length && !sibs.length) return '';
    var html='';
    if(own.length){
      var picker = own.length>1
        ? '<select id="_rdr-inv-sel" class="rdr-sel" style="width:100%;margin:6px 0">'+own.map(function(iv,i){
            return '<option value="'+i+'">'+esc(invOptLabel(iv))+'</option>';
          }).join('')+'</select>'
        : '';
      html+='<div class="rdr-invbox">'+
        '<div class="rdr-lab">🧾 Úr reikningi þessarar starfsstöðvar <span style="text-transform:none;letter-spacing:0;font-weight:600;color:var(--ink3)">(lifir í Kröfu yfirliti — má nota 2025 eða 2026)</span></div>'+
        picker+
        '<div id="_rdr-inv-sum" class="rdr-sum" style="margin:4px 0"></div>'+
        '<button id="_rdr-inv-fill" class="rdr-btn" style="margin-top:6px;background:var(--ok,#16a34a)">📥 Samræma tækjalista úr völdum reikningi</button>'+
      '</div>';
    }
    if(sibs.length){
      // Reikningar sömu kennitölu EN annarrar starfsstöðvar (rekstrarfélag).
      // ALDREI sjálfvirkt — birt með rauðri viðvörun; notandi verður að staðfesta.
      html+='<div class="rdr-invbox" style="border-color:#dc2626;background:rgba(220,38,38,.06)">'+
        '<div class="rdr-lab" style="color:#dc2626">⚠️ Reikningar annarra starfsstöðva (sama kennitala)</div>'+
        '<div class="rdr-muted" style="margin:2px 0 6px">Þessi kennitala á fleiri en eina starfsstöð í þjónustu. Reikningarnir hér að neðan tilheyra <b>annarri</b> starfsstöð — notaðu þá AÐEINS ef þú ert viss um að tækin séu á þessum stað. Staður fylgir hverjum reikningi.</div>'+
        '<select id="_rdr-sib-sel" class="rdr-sel" style="width:100%;margin:2px 0">'+sibs.map(function(iv,i){
          return '<option value="'+i+'">'+esc(invOptLabel(iv)+' — '+(iv.owner||'?'))+'</option>';
        }).join('')+'</select>'+
        '<div id="_rdr-sib-sum" class="rdr-sum" style="margin:4px 0"></div>'+
        '<button id="_rdr-sib-fill" class="rdr-btn" style="margin-top:6px;background:#dc2626">⚠️ Nota reikning annarrar starfsstöðvar</button>'+
      '</div>';
    }
    return html;
  }
  function wireInvoice(body, coId, co, inv){
    inv=inv||{}; var own=inv.own||[], sibs=inv.siblings||[];
    var sel=body.querySelector('#_rdr-inv-sel'), sum=body.querySelector('#_rdr-inv-sum'), btn=body.querySelector('#_rdr-inv-fill');
    if(own.length){
      var cur=function(){ var i=sel?(parseInt(sel.value,10)||0):0; return own[i]||own[0]; };
      var refresh=function(){ if(sum) sum.textContent=invSummary(cur()); };
      if(sel) sel.onchange=refresh;
      refresh();
      if(btn) btn.onclick=function(){ var iv=cur(); createFromLines(coId, co.nafn, iv.lines, { name:'Reikningur '+(iv.num||''), year:iv.year, ts:Date.now() }); };
    }
    var ssel=body.querySelector('#_rdr-sib-sel'), ssum=body.querySelector('#_rdr-sib-sum'), sbtn=body.querySelector('#_rdr-sib-fill');
    if(sibs.length){
      var scur=function(){ var i=ssel?(parseInt(ssel.value,10)||0):0; return sibs[i]||sibs[0]; };
      var srefresh=function(){ if(ssum) ssum.textContent=invSummary(scur()); };
      if(ssel) ssel.onchange=srefresh;
      srefresh();
      if(sbtn) sbtn.onclick=function(){
        var iv=scur();
        if(!confirm('⚠️ VARÚÐ — önnur starfsstöð\n\nReikningur '+(iv.num||'')+' ('+iv.year+') er skráður á starfsstöðina:\n  „'+(iv.owner||'?')+'"\n\nþú ert að skoða: „'+co.nafn+'".\n\nEr þetta örugglega rétt — eiga þessi tæki heima á „'+co.nafn+'"? Rangt tengt getur látið stað líta „búinn" út og skoðun falla niður.')) return;
        createFromLines(coId, co.nafn, iv.lines, { name:'Reikningur '+(iv.num||'')+' (önnur starfsstöð)', year:iv.year, ts:Date.now() });
      };
    }
  }

  async function render(host, coId){
    host.innerHTML='<div class="rdr-muted">Hleð…</div>';
    var body=host;
    var co=getCo(coId); if(!co){ body.innerHTML='<span class="rdr-muted">—</span>'; return; }
    var sibs = await siblingLocations(co);
    var multiloc = sibs.length>0;
    var baseId=await baseIdForKt(co.kennitala);
    var fl = baseId ? await fetchLines(baseId, co, multiloc) : { rows:[], others:0 };
    var lines = fl.rows;
    var repDocs = await fetchReportDocs(baseId, coId, multiloc);
    var invoices = await fetchInvoices(co, sibs);
    var hasInv = (invoices.own&&invoices.own.length) || (invoices.siblings&&invoices.siblings.length);
    var footer = sourceFooter(computeSrc(coId, repDocs));
    // Viðvörun þegar kt er rekstrarfélag — svo notandi viti að fleiri staðir deila kt.
    var mlWarn = multiloc
      ? '<div class="rdr-muted" style="border-left:3px solid #dc2626;padding-left:8px;margin:0 0 6px;color:#dc2626">⚠️ Þessi kennitala á '+(sibs.length+1)+' starfsstöðvar í þjónustu — skýrslur/reikningar eru bundnir við ÞENNAN stað. '+(fl.others>0?('('+fl.others+' skýrslu-línur annarra staða faldar.) '):'')+'Athugaðu vel áður en tæki eru samræmd.</div>'
      : '';

    // No auto-parsed report yet → invoice (if any) + manual entry are the paths.
    if(!lines.length){
      body.innerHTML=mlWarn+'<div class="rdr-muted">Engin <b>sjálf-lesin</b> skýrsla'+(multiloc?' fyrir þennan stað':'')+' fundin ennþá'+((invoices.own&&invoices.own.length)?' — en úttektarreikningur fannst, samræmdu tækin úr honum:':(hasInv?' — sjá reikninga hér að neðan:':' — skráðu fjöldann af síðustu skýrslu hér að neðan, eða tengdu skýrsluna í <b>Skjöl &amp; viðhengi</b>.'))+'</div>'+
        invoiceBlockHtml(invoices)+pickerBtnHtml()+manualFormHtml()+footer;
      wireInvoice(body, coId, co, invoices);
      wirePicker(body, coId, co, baseId);
      wireManual(body, coId, co.nafn);
      return;
    }

    // Auto-parsed lines exist → show them + the manual form underneath.
    var byYear={}; lines.forEach(function(l){ var yy=l.year||0; (byYear[yy]=byYear[yy]||[]).push(l); });
    var years=Object.keys(byYear).map(Number).sort(function(a,b){return b-a;});
    var sel=years[0];
    function paint(){
      var ls=byYear[sel]||[];
      var n=ls.reduce(function(a,l){return a+(parseInt(l.cnt,10)||0);},0);
      body.innerHTML=
        mlWarn+
        '<div class="rdr-row">'+
          '<div><div class="rdr-lab">Nýjasta skýrsla'+(multiloc?' (þessi staður)':'')+'</div>'+
            '<div class="rdr-sum">'+esc(summary(ls)||'engin tæki skráð')+'</div></div>'+
          (years.length>1 ? '<select id="_rdr-year" class="rdr-sel">'+years.map(function(y){return '<option value="'+y+'"'+(y===sel?' selected':'')+'>Skýrsla '+y+'</option>';}).join('')+'</select>' : '<span class="rdr-yr">Skýrsla '+sel+'</span>')+
        '</div>'+
        '<button id="_rdr-fill" class="rdr-btn"'+(n?'':' disabled')+'>📥 Lesa úr skýrslu → bæta '+n+' tækjum við (TMP-númer)</button>'+
        '<div class="rdr-muted" style="margin-top:6px">Rangt fyrirtæki/skýrsla? Tengdu rétta úttektarskýrslu í <b>Skjöl &amp; viðhengi</b> að neðan.</div>'+
        invoiceBlockHtml(invoices)+
        pickerBtnHtml()+
        '<div class="rdr-div"></div>'+
        manualFormHtml()+footer;
      var ys=body.querySelector('#_rdr-year'); if(ys) ys.onchange=function(){ sel=+ys.value; paint(); };
      var fb=body.querySelector('#_rdr-fill'); if(fb) fb.onclick=function(){ var ls=byYear[sel]||[]; createFromLines(coId, co.nafn, ls, {name:'Skýrsla '+sel, year:sel, drive_file_id:(ls[0]&&ls[0].drive_file_id)||null, ts:Date.now()}); };
      wireInvoice(body, coId, co, invoices);
      wirePicker(body, coId, co, baseId);
      wireManual(body, coId, co.nafn);
    }
    paint();
  }

  // ── 📚 Skýrslu-safn (velja rétta skýrslu úr öllum árum/stöðum) ──────────────
  // Rekstrarfélög eiga oft margar staðsettar skýrslur undir sömu kt, og réttu
  // skýrslunni fyrir ÞENNAN stað getur verið mис-vistuð undir öðrum stað. Þessi
  // gluggi listar ALLAR úttektarskýrslur kt-sins (öll ár, allir staðir) svo hægt
  // sé að (1) FÆRA rétta skýrslu í ár-hólf þessa staðar (yfirskrifar mис-vistun —
  // sama aðgerð og Skýrslu-stöð Brunahólfs: uppfærir fyrirtaeki_id+year) og (2)
  // flytja véllesin tæki hennar ef þau eru til. Þetta app les EKKI Drive-PDF, svo
  // tæki koma AÐEINS ef skýrslan hefur þegar véllesnar línur (uttekt_skyrsla_lines).
  async function locMap(baseId){
    var sb=SB(); if(!sb||!baseId) return {};
    try{ var r=await sb.from('fyrirtaeki').select('id,nafn,heimilisfang').eq('customer_base_id',baseId).is('deleted_at',null);
      var m={}; (r.data||[]).forEach(function(f){ m[f.id]={nafn:f.nafn,addr:f.heimilisfang}; }); return m;
    }catch(_){ return {}; }
  }
  async function fetchAllReports(baseId){
    var sb=SB(); if(!sb||!baseId) return [];
    try{
      var r=await sb.from('customer_documents').select('id,year,drive_file_id,notes,fyrirtaeki_id')
        .eq('customer_base_id',baseId).eq('doc_type','uttektarskyrsla');
      var docs=r.data||[];
      var l=await sb.from('uttekt_skyrsla_lines').select('fyrirtaeki_id,year,category,cnt').eq('customer_base_id',baseId);
      var lineMap={}; (l.data||[]).forEach(function(x){ var k=x.fyrirtaeki_id+'|'+x.year; (lineMap[k]=lineMap[k]||[]).push({category:x.category,cnt:x.cnt,year:x.year}); });
      docs.forEach(function(d){ d._lines=lineMap[d.fyrirtaeki_id+'|'+d.year]||[]; });
      return docs;
    }catch(_){ return []; }
  }
  function repName(d){ var n=(d.notes||'').trim(); return n?n:('Skýrsla '+(d.year||'?')); }
  async function assignReportToSlot(coId, co, doc, year){
    var sb=SB(); if(!sb) { alert('Engin tenging'); return false; }
    if(!confirm('📌 Setja þessa skýrslu sem skýrslu '+year+' á „'+co.nafn+'"?\n\n'+repName(doc)+'\n\nHún færist HINGAÐ (og hverfur af þeim stað sem hún var skráð á áður). Afturkræft.')) return false;
    try{
      var r=await sb.from('customer_documents').update({fyrirtaeki_id:coId, year:year}).eq('id',doc.id);
      if(r.error) throw r.error;
      await saveSource(coId, {name:repName(doc), year:year, drive_file_id:doc.drive_file_id||null, ts:Date.now()});
      return true;
    }catch(e){ alert('Villa: '+(e.message||e)); return false; }
  }
  function openReportPicker(coId, co, baseId){
    var ov=document.createElement('div'); ov.className='rdr-ov';
    ov.innerHTML='<div class="rdr-modal"><div class="rdr-modal-hd"><b>📚 Skýrslu-safn — '+esc(co.nafn)+'</b><button class="rdr-x" type="button">✕</button></div>'+
      '<div class="rdr-modal-note">Veldu rétta úttektarskýrslu og settu hana í ár-hólf ÞESSA staðar. Sýnir allar skýrslur kennitölunnar (alla staði, öll ár). 👁 opnar PDF-inn til að staðfesta.</div>'+
      '<div class="rdr-modal-bd">Hleð…</div></div>';
    document.body.appendChild(ov);
    function close(){ try{ ov.remove(); }catch(_){} }
    ov.addEventListener('click', function(e){ if(e.target===ov) close(); });
    ov.querySelector('.rdr-x').onclick=close;
    var bd=ov.querySelector('.rdr-modal-bd');
    var nowY=(new Date()).getFullYear();
    Promise.all([fetchAllReports(baseId), locMap(baseId)]).then(function(res){
      var docs=res[0], lm=res[1];
      if(!docs.length){ bd.innerHTML='<div class="rdr-muted">Engar úttektarskýrslur skráðar á þessa kennitölu.</div>'; return; }
      docs.sort(function(a,b){ return (+b.year||0)-(+a.year||0) || (+b.fyrirtaeki_id||0)-(+a.fyrirtaeki_id||0); });
      var years=[]; for(var y=nowY+1;y>=2020;y--) years.push(y);
      bd.innerHTML=docs.map(function(d,i){
        var loc=lm[d.fyrirtaeki_id]; var here=(+d.fyrirtaeki_id===+coId);
        var locLbl=here?'<span class="rdr-here">✓ þessi staður</span>':(loc?esc(loc.nafn):(d.fyrirtaeki_id?('staður #'+d.fyrirtaeki_id):'<span class="rdr-nostad">óstaðsett</span>'));
        var n=(d._lines||[]).reduce(function(a,x){return a+(+x.cnt||0);},0);
        var taeki=n>0?('<span class="rdr-taebadge">'+n+' tæki véllesin</span>'):'<span class="rdr-notae">engin véllesin tæki</span>';
        var link=d.drive_file_id?'<a href="'+esc(driveUrl(d.drive_file_id))+'" target="_blank" rel="noopener" class="rdr-eye">👁 PDF</a>':'';
        var ysel='<select class="rdr-rep-yr" data-i="'+i+'">'+years.map(function(y){return '<option value="'+y+'"'+(+y===+d.year?' selected':'')+'>'+y+'</option>';}).join('')+'</select>';
        return '<div class="rdr-rep" data-i="'+i+'">'+
          '<div class="rdr-rep-main"><div class="rdr-rep-nm">'+esc(repName(d))+'</div>'+
            '<div class="rdr-rep-sub">📍 '+locLbl+' · skráð ár '+(d.year||'?')+' '+taeki+' '+link+'</div></div>'+
          '<div class="rdr-rep-act">Ár: '+ysel+
            '<button class="rdr-btn rdr-btn-sm rdr-rep-set" data-i="'+i+'">📌 Setja hér</button>'+
            (n>0?('<button class="rdr-btn rdr-btn-sm rdr-rep-imp" data-i="'+i+'" style="background:var(--ok,#16a34a)">📥 +'+n+' tæki</button>'):'')+
          '</div></div>';
      }).join('');
      function yrOf(i){ var s=bd.querySelector('.rdr-rep-yr[data-i="'+i+'"]'); return s?(+s.value):(+docs[i].year||nowY); }
      bd.querySelectorAll('.rdr-rep-set').forEach(function(btn){ btn.onclick=async function(){
        var i=+btn.getAttribute('data-i'); var ok=await assignReportToSlot(coId, co, docs[i], yrOf(i));
        if(ok){ close(); try{ if(window.Companies&&Companies.openDetail) Companies.openDetail(coId); }catch(_){}
          alert('✓ Skýrsla sett sem skýrsla '+yrOf(i)+' á „'+co.nafn+'". Sést nú í „Skjöl & viðhengi".'); }
      }; });
      bd.querySelectorAll('.rdr-rep-imp').forEach(function(btn){ btn.onclick=function(){
        var i=+btn.getAttribute('data-i'); var d=docs[i]; var yr=yrOf(i);
        var lines=(d._lines||[]).map(function(x){return {category:x.category,cnt:x.cnt,year:yr};});
        if(!lines.length){ alert('Engin véllesin tæki fyrir þessa skýrslu.'); return; }
        close(); createFromLines(coId, co.nafn, lines, {name:repName(d), year:yr, drive_file_id:d.drive_file_id||null, ts:Date.now()});
      }; });
    });
  }
  function pickerBtnHtml(){ return '<button id="_rdr-pick" class="rdr-btn rdr-btn-ghost" style="margin-top:8px">📚 Velja skýrslu úr safni (öll ár / allir staðir)</button>'; }
  function wirePicker(body, coId, co, baseId){ var b=body.querySelector('#_rdr-pick'); if(b) b.onclick=function(){ openReportPicker(coId, co, baseId); }; }

  // 2026-09-21 (Agnar strikaði yfir á skjámynd, „raun þarf ekki að vera neinstaðar“): kassinn „Samræma tækjalista úr
  // skýrslu / reikningi“ birtist ekki lengur á prófílnum. Kóðinn stendur; RDR_FALID = false endurvekur hann.
  var RDR_FALID = true;
  function inject(){
    if(RDR_FALID) return;
    var main=document.getElementById('companies-main'); if(!main) return;
    var coId=getCoId(); if(!coId) return;
    var box=main.querySelector('.rdr-box');
    if(box){
      if(String(box.dataset.co)!==String(coId)){ box.dataset.co=coId; render(box.querySelector('.rdr-bodywrap'), coId); }
      if(main.lastElementChild!==box) main.appendChild(box); // keep at very bottom
      return;
    }
    // 2026-07-29 (ósk Agnars): SAMANBROTINN sjálfgefið — kaflinn er sjaldan
    // notaður en tók heilan skjá neðst á ársskoðunarsíðunni.
    box=document.createElement('div'); box.className='rdr-box'; box.dataset.co=coId; box.dataset.open='0';
    box.innerHTML=
      '<button class="rdr-toggle" type="button" aria-expanded="false">'+
        '<span class="rdr-chev">▸</span>'+
        '<span class="rdr-ttl">📋 Samræma tækjalista úr skýrslu / reikningi</span>'+
      '</button>'+
      '<div class="rdr-bodywrap" style="display:none"></div>';
    var tg=box.querySelector('.rdr-toggle');
    tg.onclick=function(){
      var open=box.dataset.open!=='1'; box.dataset.open=open?'1':'0';
      box.querySelector('.rdr-bodywrap').style.display=open?'block':'none';
      box.querySelector('.rdr-chev').textContent=open?'▾':'▸';
      tg.setAttribute('aria-expanded', open?'true':'false');
    };
    main.appendChild(box); // bottom of the page
    render(box.querySelector('.rdr-bodywrap'), coId);
  }
  (function start(){ var m=document.getElementById('companies-main'); if(!m){ setTimeout(start,700); return; }
    var t=0; new MutationObserver(function(){ clearTimeout(t); t=setTimeout(inject,300); }).observe(m,{childList:true,subtree:true}); inject(); })();
  // Open the saved source PDF (company_attachments) when its chip is clicked.
  document.addEventListener('click', function(e){
    var b=e.target.closest && e.target.closest('[data-srcatt]'); if(!b) return;
    var coId=getCoId(); var id=b.getAttribute('data-srcatt');
    var f=((window.CompanyAttachments&&CompanyAttachments.list(coId))||[]).find(function(x){return x.id===id;});
    if(f&&window.CompanyAttachments&&CompanyAttachments.openPreview) CompanyAttachments.openPreview(f);
  });
  // Re-render the open reader when settings sync (source/attachments arrive).
  // 2026-09-17: þögnin er RÉTT — aðeins skráning á áhorfanda fyrir endurteikningu.
  // Bregðist hún birtist lesarinn óbreyttur þangað til notandinn opnar hann aftur;
  // engin gögn og engin staða veltur á þessu.
  try{ if(window.AppSettings&&AppSettings.onChange) AppSettings.onChange(function(){
    var box=document.querySelector('.rdr-box'); if(box&&box.dataset.open==='1'){ var b=box.querySelector('.rdr-bodywrap'); if(b) render(b, +box.dataset.co); }
  }); }catch(_){}

  if(!document.getElementById('uttekt-reader-css')){
    var css=[
      '.rdr-box{background:var(--surface);border:1px dashed var(--brd2);border-radius:12px;margin:14px 0}',
      '.rdr-toggle{width:100%;display:flex;align-items:center;gap:9px;background:none;border:0;cursor:pointer;padding:11px 15px;font:inherit;text-align:left}',
      '.rdr-chev{color:var(--ink3);font-size:12px;width:12px;flex:none}',
      '.rdr-ttl{font-family:"JetBrains Mono",ui-monospace,monospace;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--ink1)}',
      '.rdr-bodywrap{padding:0 15px 14px}',
      '.rdr-h{font-family:"JetBrains Mono",ui-monospace,monospace;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--ink1);margin-bottom:10px}',
      '.rdr-muted{font-size:12px;color:var(--ink3)}',
      '.rdr-row{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:10px;flex-wrap:wrap}',
      '.rdr-lab{font-size:9.5px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:var(--ink4)}',
      '.rdr-sum{font-size:13px;font-weight:600;color:var(--ink1);margin-top:2px}',
      '.rdr-sel{font:inherit;font-size:12.5px;padding:5px 8px;border:1px solid var(--brd);border-radius:8px;background:var(--surface);color:var(--ink1)}',
      '.rdr-yr{font-size:12px;font-weight:700;color:var(--ink2)}',
      '.rdr-btn{width:100%;border:0;border-radius:10px;padding:11px;font:inherit;font-weight:700;font-size:13px;cursor:pointer;background:var(--brand);color:#fff}',
      '.rdr-btn:disabled{opacity:.5;cursor:not-allowed}',
      '.rdr-btn-sm{width:auto;padding:9px 14px;white-space:nowrap}',
      '.rdr-btn-ghost{background:var(--surface2,#f1f3f5);color:var(--brand);border:1px solid var(--brand)}',
      '.rdr-ov{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:12000;display:flex;align-items:flex-start;justify-content:center;padding:24px 12px;overflow:auto}',
      '.rdr-modal{background:var(--surface,#fff);border-radius:14px;max-width:640px;width:100%;box-shadow:0 12px 40px rgba(0,0,0,.35);overflow:hidden}',
      '.rdr-modal-hd{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:14px 16px;border-bottom:1px solid var(--brd);font-size:15px;color:var(--ink1)}',
      '.rdr-x{border:0;background:none;font-size:18px;cursor:pointer;color:var(--ink3);line-height:1}',
      '.rdr-modal-note{padding:10px 16px;font-size:12px;color:var(--ink3);background:var(--surface2,#f7f8fa)}',
      '.rdr-modal-bd{padding:8px 12px 14px;max-height:70vh;overflow:auto}',
      '.rdr-rep{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:11px 6px;border-bottom:1px solid var(--brd)}',
      '.rdr-rep-nm{font-size:13px;font-weight:600;color:var(--ink1)}',
      '.rdr-rep-sub{font-size:11.5px;color:var(--ink3);margin-top:3px;display:flex;align-items:center;gap:6px;flex-wrap:wrap}',
      '.rdr-rep-act{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:11.5px;color:var(--ink3);flex:none}',
      '.rdr-rep-yr{font:inherit;font-size:12px;padding:4px 6px;border:1px solid var(--brd);border-radius:7px;background:var(--surface);color:var(--ink1)}',
      '.rdr-here{color:var(--ok,#16a34a);font-weight:700}',
      '.rdr-nostad{color:#d97706;font-weight:700}',
      '.rdr-taebadge{background:rgba(22,163,74,.14);color:#16a34a;border-radius:6px;padding:1px 6px;font-weight:700}',
      '.rdr-notae{color:var(--ink4)}',
      '.rdr-eye{color:var(--brand);text-decoration:none;font-weight:700}',
      '.rdr-pdfrow{display:flex;align-items:center;gap:10px;flex-wrap:wrap}',
      '.rdr-pdfbtn{border:1px solid var(--brand);background:var(--surface2);color:var(--brand);border-radius:9px;padding:9px 14px;font:inherit;font-weight:700;font-size:13px;cursor:pointer;white-space:nowrap}',
      '.rdr-pdf-status{font-size:11.5px;flex:1;min-width:120px}',
      '.rdr-div{height:1px;background:var(--brd);margin:14px 0 12px}',
      '.rdr-man{}',
      '.rdr-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:7px 10px;margin-bottom:10px}',
      '.rdr-cat{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12.5px;color:var(--ink1)}',
      '.rdr-cat span{flex:1;min-width:0}',
      '.rdr-cnt{width:64px;padding:7px 8px;border:1px solid var(--brd);border-radius:7px;font:inherit;font-size:13px;text-align:center;background:var(--surface);color:var(--ink1)}',
      '.rdr-manrow{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:4px}',
      '.rdr-yrlab{font-size:12px;color:var(--ink2);display:flex;align-items:center;gap:6px}',
      '.rdr-yrin{width:78px;padding:7px 8px;border:1px solid var(--brd);border-radius:7px;font:inherit;font-size:13px;text-align:center;background:var(--surface);color:var(--ink1)}',
      '@media(max-width:520px){.rdr-grid{grid-template-columns:1fr}.rdr-manrow{flex-direction:column;align-items:stretch}.rdr-btn-sm{width:100%}}',
      '.rdr-invbox{margin-top:12px;padding:11px 12px;border:1px solid var(--brd);border-left:3px solid var(--ok,#16a34a);border-radius:10px;background:var(--surface2)}',
      '.rdr-srcbar{margin-top:12px;padding-top:10px;border-top:1px dashed var(--brd);font-size:11.5px;color:var(--ink3);display:flex;align-items:center;gap:6px;flex-wrap:wrap}',
      '.rdr-srcname{font-size:11.5px;font-weight:700;color:var(--brand);text-decoration:none;background:none;border:0;padding:0;cursor:pointer;font-family:inherit}'
    ].join('\n');
    var st=document.createElement('style'); st.id='uttekt-reader-css'; st.textContent=css; document.head.appendChild(st);
  }
  // 24.12.2026: „+ Bæta við tæki" (73) býður samræmingu úr reikningi staðarins þótt kassinn hér sé falinn.
  window.UttektReader = { fetchInvoices: fetchInvoices, invSummary: invSummary, invOptLabel: invOptLabel, createFromLines: createFromLines, getCo: getCo, _prof: { descToCat: descToCat, stolpaLinur: stolpaLinur, catOf: catOf, nefnirStad: nefnirStad } };
  console.log('[patch-226] úttektarskýrslu-reader box installed');
})();
