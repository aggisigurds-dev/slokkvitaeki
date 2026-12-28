/* 224-uttekt-taeki.js — Stage 2 of the v6 design: the tæki list on the company
 * page as the v6 two-column rows (last report vs current service), grouped
 * collapsibly by type, with multi-select.
 *
 * Row order (per Agnar): icon · name/sub · "Frá síðustu skýrslur" chip │
 *   ✓ (skrá skoðun) · current-service segmented · 🚫 Ónýtt │ ▦ QR · ☑ velja(far right)
 *
 * Reuses ALL existing billing logic:
 *   • current service choice → window.UnitServicePicker.getChoice/setChoice
 *   • cost recompute         → window.recomputeCompanyTotalCost()
 *   • inspect / QR           → Field.openInspect / Print.showQR (DB.getUnit)
 * Companies.openDetail calls UttektTaeki.buildHtml(coId, units) instead of the
 * old <table> (falls back to it if this patch is absent). Patch 131's
 * <select>-into-table injection no-ops (no table); its API stays in use.
 */
(function () {
  if (window.UttektTaeki) return;

  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c];}); }
  function fd(d){ try { return (window.U&&U.fd)?U.fd(d):''; } catch(_){ return ''; } }
  var CUR = new Date().getFullYear();

  var FAM = { duft:['🧯','Duft'], lettv:['💧','Léttvatn'], co2:['❄️','CO₂'],
              slanga:['🚒','Brunaslöngur'], reyk:['🚨','Reykskynjarar'], annad:['⚙️','Annað'] };
  var FAMORDER = ['duft','lettv','co2','slanga','reyk','annad'];
  function fam(type){
    var t=(type||'').toLowerCase();
    if(/duft|abc|pfc/.test(t)) return 'duft';
    if(/co2|co₂|kolsýr|kolsyr/.test(t)) return 'co2';
    if(/léttv|lettv|abf|vatn|water|froð|frod/.test(t)) return 'lettv';
    if(/brunaslang|brunaslöng|brunaslong|hose|slang/.test(t)) return 'slanga';
    if(/reykskynj|smoke|reyk/.test(t)) return 'reyk';
    return 'annad';
  }
  var SVC = [['yfirferd','Yfirferð'],['hledsla','Hleðsla'],['nyitt','Nýtt']];

  var _collapsed = {};   // coId+'|'+fam -> true
  var _sel = {};         // unitId -> true  (multi-select)
  var _done = {};        // unitId -> true  (yfirfarið toggle, this round)
  var _bulkDate = '';    // remembered date in the "Næsta skoðun" picker
  var _bulkLastDate = ''; // remembered date in the "Síðasta skoðun" picker (frá síðustu skýrslu)

  // ── bulk QR print (selected units' real serials) ──────────────────────────
  function ensureQR(cb){
    if(window.QRCode){ cb(); return; }
    var s=document.createElement('script');
    s.src='https://cdn.jsdelivr.net/npm/qrcodejs@1.0.0/qrcode.min.js';
    s.onload=cb; s.onerror=function(){ alert('Gat ekki hlaðið QR-einingu (net?)'); };
    document.head.appendChild(s);
  }
  function qrPNG(text){
    var d=document.createElement('div');
    new QRCode(d,{text:String(text),width:200,height:200,correctLevel:QRCode.CorrectLevel.M});
    var cv=d.querySelector('canvas'), img=d.querySelector('img');
    return cv?cv.toDataURL('image/png'):(img?img.src:'');
  }
  function bulkPrintQR(uns){
    if(!uns.length) return;
    ensureQR(function(){
      var win=window.open('','qrbulk','width=900,height=1100');
      if(!win){ alert('Leyfðu sprettiglugga til að prenta QR-miða.'); return; }
      var cells=uns.map(function(u){
        return '<div style="display:inline-flex;flex-direction:column;align-items:center;border:1px dashed #aaa;border-radius:4px;padding:4mm 2mm;margin:2mm;width:42mm;break-inside:avoid">'+
          '<img src="'+qrPNG(u.serial)+'" style="width:36mm;height:36mm">'+
          '<div style="font-family:monospace;font-size:8pt;font-weight:700;margin-top:1mm">'+esc(u.serial||'')+'</div>'+
          '<div style="font-size:7pt;color:#555">'+esc((u.type||'')+(u.size?(' '+u.size):''))+'</div>'+
        '</div>';
      }).join('');
      win.document.write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>QR miðar</title></head>'+
        '<body style="font-family:Arial;margin:8mm" onload="setTimeout(function(){window.print();},500)">'+
        '<div style="display:flex;flex-wrap:wrap">'+cells+'</div></body></html>');
      win.document.close();
    });
  }

  function getChoice(coId,u){ try{ return window.UnitServicePicker ? UnitServicePicker.getChoice(coId,u.id,u.type) : 'yfirferd'; }catch(_){ return 'yfirferd'; } }

  // 29.09.2026 (422): verkbeiðnarlínan ræður stöðu tækis sem fór á verkstæði — áður giskaði lastChip út frá
  // status='loaned' og sýndi „↺ Hleðsla '26" eins og síðustu þjónustu, þótt tækið stæði enn á verkstæðinu.
  function vtStada(u){ try{ return (window.VerkTenging && VerkTenging.stada) ? VerkTenging.stada(u.id) : null; }catch(_){ return null; } }
  function ddmm(d){ var s=String(d||''); return s.length>=10 ? s.slice(8,10)+'/'+s.slice(5,7) : ''; }
  function verkChip(s, u){
    var txt, tit, num = s.num ? ' · '+esc(s.num) : '';
    if(s.kind==='verkstaedi'){ txt='Á verkstæði'; tit='Á verkstæði í verkbeiðni '+s.num+(s.svcLabel?' ('+s.svcLabel.toLowerCase()+')':'')+'. Hakið verður grænt þegar tækinu er skilað.'; }
    else if(s.kind==='tilbuid'){ txt=s.tilAfhendingar?'Tilbúið til afhendingar':'Tilbúið'; tit=(s.svcLabel||'Tilbúið')+' á verkstæði — '+s.num+'. Hakið verður grænt þegar tækinu er skilað.'; }
    else if(s.kind==='onytt'){ txt='Ónýtt'; tit='Merkt ónýtt á verkstæði — '+s.num+'. Staðfestist þegar verkbeiðnin er afgreidd.'; }
    else if(s.kind==='skilad'){ txt='Skilað'+(u.last_insp?' '+ddmm(u.last_insp):'')+(s.svcLabel?' · '+s.svcLabel:''); num=''; tit='Skilað af verkstæði — '+s.num+' (rukkað þar).'; }
    else { txt='Ónýtt · staðfest'; tit='Ónýtt — staðfest við afgreiðslu '+s.num+'.'; }
    return '<span class="ut-last vt vt-'+s.kind+'" title="'+esc(tit)+'">'+esc(txt)+num+'</span>';
  }
  // Tæki sem bílstjóri kom með (219 „Á verkstæði") á enga verkbeiðni — staðan býr þá á tækinu (269-lífsferill).
  function bilstjoriChip(u){
    var cs = u.custody_status || '';
    // 23.12.2026: sama orð og á spjaldinu á Verkstæðinu (269) — „Tilbúið · Hlaðið", ekki aðeins að það sé tilbúið
    var gert = VERK_GERT[u.service_choice] || '';
    var txt = cs==='tilbuid' ? (gert ? 'Tilbúið · '+gert : 'Tilbúið á verkstæði') : cs==='farid' ? 'Farið af verkstæði' : 'Á verkstæði';
    return '<span class="ut-last vt vt-'+(cs==='tilbuid'?'tilbuid':'verkstaedi')+'" title="Á verkstæði (Komið úr þjónustu) — engin verkbeiðni">'+txt+'</span>';
  }
  var VERK_GERT = { yfirferd:'Yfirfarið', hladid:'Hlaðið', onytt:'Ónýtt', nytt:'Nýtt' };
  /* 23.12.2026 (Agnar: „þegar sótt þá er staðan ekki að uppfærast inn á fyrirtækinu, en það ætti að uppfærast í hleðslu"):
   * tæki sem er sótt fær status='active' og last_insp=í dag, svo röðin sagði „Yfirfarið" hvort sem það var hlaðið eða ekki.
   * Afhendingin sjálf (uttaeki_sott_log, lesin í einu lagi af 476) veit hvað var gert. Ný skoðun á öðru ári tekur við;
   * `nyleg` = sami gluggi og verkbeiðnirnar nota (422): afhent verk er hluti af yfirstandandi ársskoðun í 45 daga. */
  function sottAf(u){
    try{
      var s = window.IVinnslu && IVinnslu.skiladTaeki && IVinnslu.skiladTaeki(u.id);
      if(!s || String(u.status||'').toLowerCase()==='loaned') return null;
      if(String(u.last_insp||'').slice(0,4) !== s.dags.slice(0,4)) return null;
      var gluggi = (window.VerkTenging && VerkTenging.GLUGGI_DAGA) || 45;
      return { dags:s.dags, gert:VERK_GERT[s.sc]||'', sc:s.sc, nyleg: Date.now() - (Date.parse(s.at)||0) < gluggi*86400000 };
    }catch(_){ return null; }
  }

  function lastChip(u){
    var vs = vtStada(u);
    if(vs) return verkChip(vs, u);
    if(String(u.status||'').toLowerCase()==='loaned') return bilstjoriChip(u);
    var so = sottAf(u);
    if(so && so.nyleg) return '<span class="ut-last vt vt-skilad" title="'+esc('Sótt af verkstæði '+ddmm(so.dags)+(so.gert?' — '+so.gert.toLowerCase():''))+'">Skilað '+ddmm(so.dags)+(so.gert?' · '+so.gert:'')+'</span>';
    var y = u.last_insp ? parseInt(String(u.last_insp).slice(0,4),10) : 0;
    if(!y) return '<span class="ut-last none">Ný / óskoðuð</span>';
    // best-effort last-service label from the unit status (no per-unit service
    // history is stored): á verkstæði / hleðsla → Hleðsla, else Yfirfarið.
    var s = (u.status||'').toLowerCase();
    var hled = /loan|hle[ðd]sl|verkst|charge/.test(s) || !!(so && so.sc==='hladid');
    var lab = hled ? 'Hleðsla' : (so && so.sc==='nytt') ? 'Nýtt' : 'Yfirfarið';
    return '<span class="ut-last'+(hled?' h':'')+(y<CUR-1?' old':'')+'">↺ '+lab+' ’'+String(y).slice(-2)+'</span>';
  }

  // 422: tæki sem verkbeiðni á er unnið og rukkað ÞAR (Agnar 29.09). Þjónustuvalið sýnir þjónustu línunnar og
  // er læst; hakið bíður (strikað) þar til verkinu er lokið og verður þá grænt og staðfest. EIN skilgreining sem
  // bæði rowHtml (full teikning) og uppfaeraRadir (breyting á staðnum) nota — annars rækju þær í sundur.
  function radStada(coId, u){
    var cur = getChoice(coId,u), h = { vs: vtStada(u), cur: cur, onytt: cur==='onytt', done: !!_done[u.id], hak: '', hakTitill: 'Merkja yfirfarið' };
    if(h.vs){
      h.cur = ({hledsla:'hledsla', yfirferd:'yfirferd', nytt:'nyitt'})[h.vs.svc] || '';
      h.onytt = false;
      if(h.vs.stadfest){ h.done = true; h.hak = 'stadfest'; h.hakTitill = 'Staðfest — '+(h.vs.kind==='onytt_skilad'?'ónýtt':'skilað af verkstæði')+' ('+h.vs.num+')'; }
      else { h.done = false; h.hak = 'bid'; h.hakTitill = 'Á verkstæði ('+h.vs.num+') — hakið verður grænt þegar tækinu er skilað'; }
    }
    // Sótt af verkstæði án verkbeiðni: hakið grænt og staðfest eins og í verkbeiðninni (Agnar 29.09), en þjónustuvalið
    // er ÓLÆST — þessi tæki rukkast í ársskoðuninni. „Afturkalla" á Verkstæðinu tekur hakið aftur af.
    else { var so = sottAf(u); if(so && so.nyleg){ h.done = true; h.hak = 'stadfest'; h.hakTitill = 'Staðfest — sótt af verkstæði '+ddmm(so.dags)+(so.gert?' ('+so.gert.toLowerCase()+')':''); } }
    h.segTitill = h.vs ? 'Rukkað á verkbeiðni '+h.vs.num+' — ekki í ársskoðuninni' : '';
    return h;
  }

  // 04.10.2026 (Agnar: „bæta við takka „Á verkstæði" sem síðan tengist við Úr þjónustu á verkstæðinu. Var hálfbyggt
  // kerfi — vantaði bara tengingartakkann inn í úttektartækjatöflunni"). Sama skrift og bílstjórinn gerir á Aksturslista
  // (219 updateForState('verkstaedi')): status='loaned', custody_status=null → tækið birtist í „Komið úr þjónustu"
  // á Verkstæði (269) sem Nýkomið og fylgir lífsferlinum þar. Tæki í opinni verkbeiðni (422) er þegar á verkstæði —
  // þá er takkinn læstur. Annar smellur tekur tækið af verkstæðinu (status 'active' eins og hjá bílstjóranum, custody hreinsað).
  function verkTakki(u, vs){
    var a = String(u.status||'').toLowerCase()==='loaned';
    var cs = u.custody_status || '';
    if(vs && !vs.stadfest) return { on:true, laest:true, txt:'Á verkstæði', titill:'Í verkbeiðni '+(vs.num||'')+' — unnið í Verkröðinni' };
    if(a) return { on:true, laest:false, txt: cs==='tilbuid' ? 'Tilbúið' : 'Á verkstæði', titill:'Á verkstæði (Komið úr þjónustu'+(cs?' · '+cs:'')+') — smelltu til að taka af verkstæðinu' };
    return { on:false, laest:false, txt:'Á verkstæði', titill:'Senda á verkstæði — birtist í „Komið úr þjónustu" á Verkstæði' };
  }
  var VERK_IK = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/></svg>';
  function verkHtml(coId, u, vs){
    var t = verkTakki(u, vs);
    return '<button type="button" class="ut-verk'+(t.on?' on':'')+(t.laest?' vt-laest':'')+'" data-co="'+coId+'" data-uid="'+u.id+'" title="'+esc(t.titill)+'">'+VERK_IK+'<span>'+esc(t.txt)+'</span></button>';
  }

  function rowHtml(coId, u){
    var f = fam(u.type), sel = !!_sel[u.id], h = radStada(coId, u);
    var cur = h.cur, onytt = h.onytt, done = h.done, vs = h.vs;
    var vtHak = h.hak ? ' vt-'+h.hak : '', vtTitill = h.hakTitill;
    var segs = SVC.map(function(s){
      var on = (!onytt && cur===s[0]);
      return '<button type="button" class="ut-svc'+(on?' on':'')+'" data-co="'+coId+'" data-uid="'+u.id+'" data-v="'+s[0]+'">'+s[1]+'</button>';
    }).join('');
    return '<div class="ut-row'+(onytt?' onytt':'')+(sel?' sel':'')+'">'+
      '<input type="checkbox" class="ut-chk" data-co="'+coId+'" data-uid="'+u.id+'"'+(sel?' checked':'')+' title="Velja">'+
      '<div class="ut-ico '+f+'">'+FAM[f][0]+'</div>'+
      '<div class="ut-main"><div class="ut-t">'+esc(u.type)+(u.size?' '+esc(u.size):'')+'</div>'+
        '<div class="ut-sub">'+esc(u.serial||'')+(u.next_insp?' · næsta '+fd(u.next_insp):'')+'</div></div>'+
      '<div class="ut-right">'+
        '<div class="ut-lastcol">'+lastChip(u)+'</div>'+
        '<div class="ut-now">'+
          '<button type="button" class="ut-check'+(done?' on':'')+vtHak+'" data-co="'+coId+'" data-uid="'+u.id+'" title="'+esc(vtTitill)+'">✓</button>'+
          '<div class="ut-svcseg'+(vs?' vt-laest':'')+'"'+(vs?' title="'+esc(h.segTitill)+'"':'')+'>'+segs+'</div>'+
          '<button type="button" class="ut-onytt'+(onytt?' on':'')+(vs?' vt-laest':'')+'" data-co="'+coId+'" data-uid="'+u.id+'" data-ty="'+esc(u.type)+'" title="Merkja ónýtt — rukkast á yfirferðarverði (vinnan var unnin)">🚫</button>'+
          verkHtml(coId, u, vs)+
        '</div>'+
        '<div class="ut-far">'+
          '<button class="ut-act" onclick="Print.showQR(DB.getUnit('+u.id+'))" title="Prenta QR-miða">▦</button>'+
        '</div>'+
      '</div>'+
    '</div>';
  }

  // 16.12.2026: tæki með stöðuna „onytt“ telst ekki með; fjöldinn er sagður neðst í listanum.
  function onytNota(coId){
    var c=(window.Companies&&Companies.list||[]).find(function(x){return x.id==coId;});
    if(!c) return '';
    var onyt=((window.DB&&DB.cache&&DB.cache.units)||[]).filter(function(u){
      if(!taekiUrNotkun(u.status) || String(u.status)==='urelt') return false;
      return (u.fyrirtaeki_id!=null) ? (Number(u.fyrirtaeki_id)===Number(c.id)) : (u.client===c.nafn);
    });
    // 23.12.2026: ónýtt tæki sem var sótt af verkstæðinu er á reikningnum (129) — segja hvaðan línan kemur.
    var rukk=onyt.filter(function(u){ try{ return IVinnslu.onyttAfhent(u); }catch(_){ return false; } });
    if(rukk.length){
      return '<div class="ut-onyt-nota" style="padding:6px 4px;font-size:12px;color:#7f1d1d">Ónýtt, sótt af verkstæðinu — ekki talið með tækjunum en rukkað sem yfirferð: '+
        rukk.map(function(u){ var s=IVinnslu.skiladTaeki(u.id); return esc([u.type,u.size].filter(Boolean).join(' ')+' '+String(u.serial||'').replace(/^.*-/,''))+(s?' ('+ddmm(s.at)+')':''); }).join(' · ')+
        (onyt.length>rukk.length ? '. Önnur ónýt: '+(onyt.length-rukk.length) : '')+'.</div>';
    }
    var n=onyt.length;
    return n ? '<div class="ut-onyt-nota" style="padding:6px 4px;font-size:12px;color:#7f1d1d">'+n+(n%10===1&&n%100!==11 ? ' ónýtt tæki, ekki talið með.' : ' ónýt tæki, ekki talin með.')+'</div>' : '';
  }
  function inner(coId, units){
    _done = loadDone(coId);   // endurheimta grænu hökin (per fyrirtæki) svo þau lifi opnun/endurhleðslu
    // 422: sækja verkstæðisstöðu tækjanna (TTL — ódýrt að kalla við hverja teikningu); raðir sem reynast á
    // verkstæði eru uppfærðar á staðnum þegar svarið kemur (uppfaeraRadir), ekki allur listinn.
    try{ if(window.VerkTenging && VerkTenging.nyrListi) VerkTenging.nyrListi(coId, units.map(function(u){ return u.id; })); }catch(_){}
    var selUnits = units.filter(function(u){return _sel[u.id];});
    var n = selUnits.length;
    var allSel = units.length>0 && n===units.length;
    // Forfylla dagsetningarreitina með SAMEIGINLEGU gildi völdu tækjanna (ef þau
    // deila einu) svo maður sjái strax hvað er verið að breyta — annars autt.
    // Þetta er einmitt „clearer what you are changing" (Agnar): reiturinn sýnir
    // núverandi (kannski ranga) dagsetningu, sem má svo laga.
    function sharedDate(field){
      var s={}; selUnits.forEach(function(u){ if(u[field]) s[String(u[field]).slice(0,10)]=1; });
      var k=Object.keys(s); return k.length===1?k[0]:'';
    }
    var preLast = _bulkLastDate || sharedDate('last_insp');
    var preNext = _bulkDate     || sharedDate('next_insp');
    // Bulk bar is ALWAYS visible (so "Velja allt" works on mobile too); the
    // actions appear once something is selected.
    var bulk = '<div class="ut-bulk show'+(n?'':' ut-bulk-tom')+'">'+
      // 24.12.2026: takkarnir í einum ramma og dagsetningarnar tvær í öðrum (Agnar 18.12: „setja þá smekklega upp hlið við hlið"). Rammarnir verða til HÉR
      // svo þeir séu í öllum hömum: í síma skrunar aðeins takkaræman (338/402), í tölvu leysir 404 takkarammann upp (display:contents annars).
      '<span class="ut-bulk-takkar">'+
      '<button class="ut-selall" data-co="'+coId+'">'+(allSel?'☑ Hreinsa val':'☑ Velja allt')+'</button>'+
      '<span class="ut-bulk-cnt">'+(n?n+' valin':'Veldu tæki')+'</span>'+
      (
        '<button class="ut-bulk-act" data-bulk="yfirferd" data-co="'+coId+'">→ Yfirferð</button>'+
        '<button class="ut-bulk-act" data-bulk="hledsla" data-co="'+coId+'">→ Hleðsla</button>'+
        '<button class="ut-bulk-act" data-bulk="onytt" data-co="'+coId+'">🚫 Ónýtt</button>'+
        '<button class="ut-bulk-size" data-co="'+coId+'" title="Breyta stærð á völdum tækjum (t.d. 6-9 ltr → 6 ltr)">📏 Breyta stærð</button>'+
        '<button class="ut-bulk-qr" data-co="'+coId+'">▦ Prenta QR</button>'+
        '<button class="ut-bulk-del" data-co="'+coId+'" title="Eyða völdum tækjum">🗑 Eyða</button>'+
        '<button class="ut-bulk-clear" data-co="'+coId+'" title="Hætta við val">✕</button>'+
        '</span>'+
        '<span class="ut-bulk-dags">'+
        // TVÆR dagsetningar, hvor með sínu SKÝRA merki (Agnar 2026-07-31):
        // ↺ Síðasta skoðun (last_insp — „frá síðustu skýrslu", má leiðrétta ranga
        // skráningu eins og Dra ehf) OG 🗓 Næsta skoðun (next_insp). Inline-stílar
        // svo þetta rendist óháð ytri CSS.
        '<span class="ut-bulk-datewrap" style="display:inline-flex;align-items:center;gap:4px;margin-left:8px;padding-left:8px;border-left:1px solid rgba(255,255,255,.15)">'+
          '<span class="ut-bulk-lbl" style="font-size:11px;color:#93c5fd;font-weight:700;white-space:nowrap">↺ Síðasta skoðun</span>'+
          '<input type="date" class="ut-bulk-lastdate" value="'+(preLast||'')+'" title="Dagsetning SÍÐUSTU skoðunar (frá síðustu skýrslu)">'+
          '<button class="ut-bulk-lastset" data-co="'+coId+'" title="Setja dagsetningu síðustu skoðunar á valin tæki">↺ Uppfæra</button>'+
        '</span>'+
        '<span class="ut-bulk-datewrap" style="display:inline-flex;align-items:center;gap:4px;margin-left:8px;padding-left:8px;border-left:1px solid rgba(255,255,255,.15)">'+
          '<span class="ut-bulk-lbl" style="font-size:11px;color:#86efac;font-weight:700;white-space:nowrap">🗓 Næsta skoðun</span>'+
          '<input type="date" class="ut-bulk-date" value="'+(preNext||'')+'" title="Dagsetning NÆSTU skoðunar">'+
          '<button class="ut-bulk-dateset" data-co="'+coId+'" title="Setja dagsetningu næstu skoðunar á valin tæki">🗓 Uppfæra</button>'+
        '</span>'+
        '</span>'
      )+
    '</div>';
    // 24.09.2026: stikan hélt áður aðeins „Velja allt" + talningu þar til fyrsta hakið kom — þá stækkaði hún um ~104 px og allur
    // listinn hoppaði undan bendlinum. Nú er hún alltaf í fullri hæð; aðgerðirnar eru daufar og óvirkar (disabled) meðan ekkert er valið.
    if(!n){ var iTom = bulk.indexOf('</span>'); bulk = bulk.slice(0, iTom) + bulk.slice(iTom).replace(/<(button|input) /g, '<$1 disabled '); }
    var groups = {};
    units.forEach(function(u){ var f=fam(u.type); (groups[f]=groups[f]||[]).push(u); });
    var head = '<div class="ut-head"><span class="sp"></span><span class="h-last">Frá síðustu skýrslur</span><span class="h-now">Þessi skoðun</span><span class="h-far"></span></div>';
    var body = '';
    FAMORDER.forEach(function(f){
      var arr = groups[f]; if(!arr||!arr.length) return;
      var key = coId+'|'+f, col = !!_collapsed[key];
      var selN = arr.filter(function(u){return _sel[u.id];}).length;
      body += '<div class="ut-grp">'+
        '<button class="ut-grp-h" data-k="'+key+'" data-co="'+coId+'">'+
          '<span class="ut-ico '+f+'" style="width:26px;height:26px;font-size:14px">'+FAM[f][0]+'</span>'+
          '<span class="ut-grp-nm">'+FAM[f][1]+'</span>'+
          '<span class="ut-grp-cnt">'+arr.length+' tæki'+(selN?' · '+selN+' valin':'')+'</span>'+
          '<span class="ut-grp-chev">'+(col?'▸':'▾')+'</span>'+
        '</button>'+
        (col?'':'<div class="ut-grp-body">'+arr.map(function(u){return rowHtml(coId,u);}).join('')+'</div>')+
      '</div>';
    });
    // 24.11.2026: tómt félag fær sama Úttekt-spjald (svo 404 geti sett „+ Bæta við tæki"
    // í hausinn) — skýringin hér í stað gamla empty-state úr features.js.
    if (!units.length) {
      body = '<div class="ut-empty">Engin tæki skráð fyrir þetta fyrirtæki — ýttu á „+ Bæta við tæki" til að byrja.</div>';
    }
    var locked = isUtLocked(coId);
    var lock = '<button class="ut-listlock'+(locked?' on':'')+'" data-co="'+coId+'" type="button">'+(locked?'🔒 Listi staðfestur — smelltu til að opna':'✅ Staðfesta lista')+'</button>';
    return bulk + head + body + lock + onytNota(coId);
  }

  window.UttektTaeki = {
    buildHtml: function(coId, units){ return '<div class="ut-list'+(isUtLocked(coId)?' locked':'')+'" data-uw-co="'+coId+'">'+inner(coId, units)+'</div>'; },
    // 23.09.2026 (Agnar: „hindra hopp þegar maður er að ýta á eitthvað"): hver smellur á Yfirferð/Hleðsla/Nýtt (eða hak)
    // byggir ALLAN tækjalistann upp á nýtt — 22 tæki = 22 raðir endurnýjaðar. Skrunstaðan fór á núll og fókus hvarf, svo
    // notandinn þurfti að finna sig aftur eftir hvern einasta smell. Efnið er byggt eins og áður; hér er aðeins staðan
    // tekin fyrir og sett aftur í SAMA tifi, svo skjárinn sjái enga millistöðu.
    rerender: function(coId){
      try{ if(window.__hakHopp && __hakHopp.skalSleppa && __hakHopp.skalSleppa()) return; }catch(_){}
      var wrap = document.querySelector('.ut-list[data-uw-co="'+coId+'"]'); if(!wrap) return;
      var c = window.Companies && Companies.list && Companies.list.find(function(x){return x.id==coId;}); if(!c) return;
      var skrun = [];
      try {
        var n = wrap;
        while (n && n !== document.body) {
          var st = getComputedStyle(n);
          if (/(auto|scroll)/.test(st.overflowY + ' ' + st.overflowX)) skrun.push([n, n.scrollTop, n.scrollLeft]);
          n = n.parentElement;
        }
        var rot = document.scrollingElement || document.documentElement;
        if (rot) skrun.push([rot, rot.scrollTop, rot.scrollLeft]);
      } catch(_){}
      var fokus = null;
      try {
        var a = document.activeElement;
        if (a && wrap.contains(a)) fokus = { id: a.id || '', uid: a.getAttribute('data-uid') || a.getAttribute('data-id') || '', kl: String(a.className||'').split(' ').filter(Boolean)[0] || '' };
      } catch(_){}
      // sama regla og unitsFor — annars stangast endurteikningin á við listann.
      wrap.innerHTML = inner(coId, DB.cache.units.filter(function(u){
        if(taekiUrNotkun(u.status)) return false;
        return (u.fyrirtaeki_id!=null) ? (Number(u.fyrirtaeki_id)===Number(c.id)) : (u.client===c.nafn);
      }));
      // 24.09.2026 (Agnar: „það kemur líka þegar maður hakar í check við tækin"): 149 vefur date-reitina í DD/MM/YYYY-hjúp
      // (30 → 42 px) úr MutationObserver sem 252 seinkar — listinn málaðist fyrst með berum reitum og stækkaði svo um 20 px.
      // Vefja hér, í SAMA tifi, svo enginn millirammi sjáist.
      try { if (window.DDDateInput && DDDateInput.scan) DDDateInput.scan(wrap); } catch(_){}
      try { skrun.forEach(function(x){ if (x[0] && x[0].isConnected) { if (x[1]) x[0].scrollTop = x[1]; if (x[2]) x[0].scrollLeft = x[2]; } }); } catch(_){}
      if (fokus) {
        try {
          var el = fokus.id ? wrap.querySelector('#'+(window.CSS&&CSS.escape?CSS.escape(fokus.id):fokus.id)) : null;
          if (!el && fokus.kl && fokus.uid) el = wrap.querySelector('.'+(window.CSS&&CSS.escape?CSS.escape(fokus.kl):fokus.kl)+'[data-uid="'+fokus.uid+'"]') || wrap.querySelector('.'+(window.CSS&&CSS.escape?CSS.escape(fokus.kl):fokus.kl)+'[data-id="'+fokus.uid+'"]');
          if (el && el.focus) el.focus({ preventScroll: true });
        } catch(_){}
      }
    },
    // 29.09.2026 (422): verkstæðisstaða tækis breyttist (oft á annarri vél) — skipta AÐEINS um þær raðir.
    // Sama hæð, sama staður: ekkert hopp, skrun og val haldast (Stöðugt viðmót, regla 3).
    // Röðinni er EKKI skipt út: 404 endurraðar hverri röð einu sinni (merkið inn í undirlínu, DD/MM/YYYY, hakið í
    // eigið hólf) og ný röð færi fram hjá því. Hér eru aðeins klasar, titlar og texti hnútanna uppfærðir þar sem
    // þeir standa — sama hvaða pappi raðaði þeim (regla 4: tveir pappar eiga ekki sama hnút).
    uppfaeraRadir: function(coId, ids){
      var cache = (window.DB && DB.cache && DB.cache.units) || [];
      (ids||[]).forEach(function(id){
        var u = null; for(var i=0;i<cache.length;i++){ if(+cache[i].id===+id){ u=cache[i]; break; } }
        if(!u) return;
        var h = radStada(coId, u);
        document.querySelectorAll('.ut-list[data-uw-co="'+coId+'"] .ut-chk[data-uid="'+id+'"]').forEach(function(chk){
          var row = chk.closest('.ut-row'); if(!row) return;
          row.classList.toggle('onytt', h.onytt);
          var hak = row.querySelector('.ut-check');
          if(hak){
            hak.classList.toggle('on', h.done);
            hak.classList.toggle('vt-bid', h.hak==='bid');
            hak.classList.toggle('vt-stadfest', h.hak==='stadfest');
            hak.title = h.hakTitill;
          }
          var seg = row.querySelector('.ut-svcseg');
          if(seg){
            seg.classList.toggle('vt-laest', !!h.vs);
            if(h.vs) seg.title = h.segTitill; else seg.removeAttribute('title');
            seg.querySelectorAll('.ut-svc').forEach(function(b){ b.classList.toggle('on', !h.onytt && h.cur===b.dataset.v); });
          }
          var ony = row.querySelector('.ut-onytt');
          if(ony){ ony.classList.toggle('vt-laest', !!h.vs); ony.classList.toggle('on', h.onytt); }
          var vk = row.querySelector('.ut-verk');
          if(vk){
            var vt = verkTakki(u, h.vs);
            vk.classList.toggle('on', vt.on); vk.classList.toggle('vt-laest', vt.laest); vk.title = vt.titill;
            var vsp = vk.querySelector('span'); if(vsp && vsp.textContent !== vt.txt) vsp.textContent = vt.txt;
          }
          var last = row.querySelector('.ut-last');
          if(last){
            var t = document.createElement('div'); t.innerHTML = lastChip(u);
            var ny = t.firstElementChild;
            if(ny){ if(row.dataset.b404) ny.textContent = ny.textContent.replace(/^[\s↺]+/,''); last.replaceWith(ny); }
          }
          var naest = row.querySelector('.b404-naest');
          if(naest){ if(u.next_insp) naest.textContent = 'næsta '+String(u.next_insp).slice(8,10)+'/'+String(u.next_insp).slice(5,7)+'/'+String(u.next_insp).slice(0,4); }
          else {
            var sub = row.querySelector('.ut-sub');
            if(sub && !sub.children.length) sub.textContent = (u.serial||'')+(u.next_insp?' · næsta '+fd(u.next_insp):'');
          }
        });
      });
    },
    // Aðrir patchar (t.d. 270 sem læsir listanum sjálfkrafa við lok heimsóknar)
    // geta kveikt á sama skrefi án þess að afrita rökin.
    markListiStadfest: markListiStadfest,
    isLocked: isUtLocked,
    // 16.12.2026 (affd7ea8): „Klára heimsókn" staðfestir þjónustuðu tækin (grænu hökin) og tækjalistann — sama og að
    // haka við hvert tæki og ýta á „✅ Staðfesta lista" (læsing, þrepið „Tækjalisti staðfestur" og afritið sömu leið).
    stadfestaHeimsokn: function(coId, ids){
      _done = loadDone(coId);
      (ids||[]).forEach(function(id){ _done[id] = true; });
      saveDone(coId);
      try{ localStorage.setItem('sk_ut_lock_'+coId, '1'); }catch(_){}
      markListiStadfest(coId, true);
      try{ window.UttektTaeki.rerender(coId); }catch(_){}
    },
    uppfaeraVal: function(coId){ uppfaeraVal(coId); }
  };

  // 476 las afhendingar eða verkstæðið upp á nýtt → raðir opna félagsins sýna rétta stöðu án endurhleðslu (aðeins þær).
  window.addEventListener('ivinnslu:breytt', function(){
    try{
      var w=document.querySelector('#companies-main .ut-list[data-uw-co]'); if(!w) return;
      var ids=[]; w.querySelectorAll('.ut-chk[data-uid]').forEach(function(c){ ids.push(+c.dataset.uid); });
      var ico=+w.dataset.uwCo, enn=unitsFor(ico).map(function(u){ return +u.id; });
      // Tæki sem fór (dæmt ónýtt og sótt) eða kom aftur (Afturkalla): raðirnar sjálfar breytast og kostnaðurinn með.
      if(enn.length!==ids.length || enn.some(function(i){ return ids.indexOf(i)<0; })){ window.UttektTaeki.rerender(ico); recompute(); }
      else if(ids.length) window.UttektTaeki.uppfaeraRadir(ico, ids);
    }catch(_){}
  });

  function isUtLocked(coId){ try{ return localStorage.getItem('sk_ut_lock_'+coId)==='1'; }catch(_){ return false; } }
  // Grænu „yfirfarið"-hökin (_done) voru ÁÐUR aðeins í minni („this round") svo þau
  // hurfu við endurhleðslu OG við að opna staðfesta listann — Agnar þurfti að
  // endursmella allt (22 tæki = 22 auka smellir). Nú geymd per-fyrirtæki í
  // localStorage (eins og læsingin `sk_ut_lock_`), svo þau lifi opnun. Hreinsast
  // þegar heimsókn er kláruð (165 finalizeVisit fjarlægir `sk_ut_done_<coId>`).
  function doneKey(coId){ return 'sk_ut_done_'+coId; }
  function loadDone(coId){
    var o={}; try{ (JSON.parse(localStorage.getItem(doneKey(coId))||'[]')||[]).forEach(function(id){ o[id]=true; }); }catch(_){}
    return o;
  }
  function saveDone(coId){
    try{
      var ids = Object.keys(_done).filter(function(k){return _done[k];}).map(Number);
      // 18.09.2026 (yfirferð): þetta ER staða — og hún ER samstillt. `sk_ut_done_`
      // er staðbundinn hraðreitur; línan neðar skrifar sömu auðkenni í slokk_trip_*,
      // sem patch 227 speglar í Supabase (AppSettings.inspection_trips) og les til
      // baka á aðrar vélar (227:114). Engin staða lifir hér ein — en breytist þetta
      // fall verður speglunarlínan að fylgja með, annars slitnar samstillingin.
      localStorage.setItem(doneKey(coId), JSON.stringify(ids));
      // 2026-08-17: hökin speglast í samstillta ferðahlutinn (slokk_trip_*,
      // patch 227 mirrorar í skýið) svo þau fylgi milli véla — voru tækjabundin.
      var st=JSON.parse(localStorage.getItem('slokk_trip_'+coId)||'{}'); st._doneIds=ids; localStorage.setItem('slokk_trip_'+coId, JSON.stringify(st));
    }catch(_){}
  }
  // Spegla staðfestingu listans í samstillta ársskoðunar-blobbinn
  // (arsskodun_customers[<id>]) svo ÞjónustuVerkstæðið (190) geti sýnt skrefið
  // „Tækjalisti staðfestur" — og hver/hvenær, eins og önnur skref bera.
  // ÞRÖNGT patch á EITT fyrirtæki (deepMerge) — snertir aldrei aðra kúnna.
  // arid: árið sem skýrslan tilheyrir (270). Án þess árið sem opin úttekt hófst (476), annars líðandi ár.
  function markListiStadfest(coId, on, arid){
    try{
      if(!window.AppSettings || !AppSettings.save) return;
      var ar = +arid || (window.IVinnslu && IVinnslu.verkAr && IVinnslu.verkAr(coId)) || new Date().getFullYear();
      var cur = {};
      try{ cur = (AppSettings.path('arsskodun_customers')||{})[String(coId)] || {}; }catch(_){}
      var stepsKey='steps_'+ar, metaKey='steps_meta_'+ar;
      var steps = Object.assign({}, cur[stepsKey]||{});
      var meta  = Object.assign({}, cur[metaKey]||{});
      var who=''; try{ who = localStorage.getItem('bs_employee')||''; }catch(_){}
      if(on){ steps.taekjalisti = true; meta.taekjalisti = { by: who, at: Date.now() }; }
      else  { steps.taekjalisti = false; delete meta.taekjalisti; }
      var patch = {}; patch[stepsKey]=steps; patch[metaKey]=meta;
      patch.listi_stadfest_ar = on ? ar : 0;
      // 23.09.2026 — AFRITIÐ ELTI ALDREI STAÐFESTINGUNA, OG VÖRÐURINN GALT FYRIR ÞAÐ.
      // `arsskodun_customers[<id>].equipment` er skýrslu-afrit sem EKKERT uppfærði nema
      // handvirki tækjaritillinn í 153. Skrái maður tæki í felti stækkar prófíllinn (uttaeki)
      // en afritið stendur kyrrt — og audit-t-s-i sá NÝTT T=S-brot í hvert einasta sinn sem
      // farið var í úttekt. Mælt 23.09.2026: 26 lifandi félög stóðu þannig, fimm þeirra frá
      // úttektardeginum 21.09. einum. Vörður sem gelgir á hverjum úttektardegi verður þaggaður,
      // og þá er hann verri en enginn (sama regla og í audit-vistun-utskolun).
      //
      // Þegar maður LÆSIR listanum er hann að lýsa því yfir: þetta er tækjalisti ársins.
      // Þá á afritið að víkja fyrir lifandi tölunni — nákvæmlega það sem T=S=I segir.
      //
      // AÐEINS UPP Á VIÐ. Sé prófíllinn SKEMMRI en afritið stendur afritið óhreyft, svo
      // ⚠-merkið í Ársskoðun (153 `_blobMisraemi`) haldi áfram að sýna að tæki vanti. Það er
      // einkennið sem Agnar bað um að sjá; staðfesting á aldrei að má það út.
      // Handvirk tala (equipment_manual) er aldrei snert — hún vinnur yfir allt.
      // 23.10.2026 (mál #1222, samþykkt): afritið má líka fara NIÐUR — en AÐEINS þegar véllesin skýrsla ársins
      // (arsskodun_report_facts, parse_ok) stemmir NÁKVÆMLEGA við prófílinn, tegund fyrir tegund. Þá vantar ekkert og
      // ⚠ í Ársskoðun er rangt; í öllum öðrum tilvikum helst „aðeins upp á við“ og ⚠ sést áfram (þín ósk). Dæmin:
      // sex félög 12.–13.10. (#1216–#1221) þar sem tæki voru tekin úr notkun og afritið sat á gömlu tölunni.
      var _nidur = null;
      if(on){
        try{
          var _cat = window.Arsskodun && Arsskodun.categoryOf;
          if(_cat && !cur.equipment_manual){
            var _u = unitsFor(coId), _eq = {};
            // 14.10.2026: allir fínflokkar sendir (0 líka) — app_settings_merge eyðir aldrei lykli, svo
            // flokkur sem prófíllinn ber ekki lengur stæði annars eftir með gömlu töluna og S > T. Gamlir
            // hópalyklar (slt/bsl/rs) fá null: eqGroups (153) tekur þá fram yfir fínflokkana (Pitstop 543).
            var _FLOKKAR = ['lettvatn','duft2','duft6_12','co2_2','co2_5','brunaslongur','reykskynjarar','eldvarnarteppi','annad'];
            _FLOKKAR.forEach(function(k){ _eq[k] = 0; });
            Object.keys(cur.equipment||{}).forEach(function(k){ if(_FLOKKAR.indexOf(k) < 0) _eq[k] = null; });
            _u.forEach(function(x){ var k=_cat(x.type, x.size); _eq[k]=(_eq[k]||0)+1; });
            var _afrit = Object.keys(cur.equipment||{}).reduce(function(s,k){ return s + (+cur.equipment[k]||0); }, 0);
            if(_u.length >= _afrit) patch.equipment = _eq;
            else _nidur = _eq;   // prófíllinn er skemmri: afritið fer NIÐUR aðeins ef skýrsla ársins stemmir (sjá neðar)
          }
        }catch(e){ try{ console.warn('[uttekt-taeki] afrit ekki uppfært', e); }catch(_){} }
      }
      // 17.09.2026: AppSettings.save skilar false og kastar ekki — hér var hvorki
      // beðið eftir henni né niðurstaðan lesin. Lásinn er localStorage (þessi vél),
      // svo listinn leit staðfestur út hér á meðan ÞjónustuVerkstæðið á skrifstofunni
      // sá skrefið aldrei kvikna. Nákvæmlega vandinn sem speglunin átti að leysa.
      var _fail = function(e){
        try{ if(window.logProblem) window.logProblem('listi_stadfest_sync_failed', 'co ' + coId + (e ? (': ' + String((e&&e.message)||e)) : ' — save skilaði false')); }catch(_){}
        if(window.Toast&&Toast.show) Toast.show('⚠ Staðfesting tækjalistans komst EKKI á þjóninn — hún sést aðeins í þessu tæki. Reyndu aftur.');
      };
      var _vista = function(){
        Promise.resolve(AppSettings.save({ arsskodun_customers: { [String(coId)]: patch } }))
          .then(function(ok){ if(!ok) _fail(null); }, function(e){ _fail(e); });
      };
      if(_nidur){
        // Tegund fyrir tegund: sömu fínflokkar báðum megin, vantandi = 0. Skýrslan ber ekki „annad“ og gömlu hópalyklarnir
        // (slt/bsl/rs) eru null í _eq — hvort tveggja telst 0, svo prófíll með „annað“ stemmir EKKI við skýrslu án þess.
        var _stemmir = function(rep){
          var ks = {}; Object.keys(rep||{}).forEach(function(k){ ks[k]=1; }); Object.keys(_nidur).forEach(function(k){ ks[k]=1; });
          return Object.keys(ks).every(function(k){ return (+(rep||{})[k]||0) === (+_nidur[k]||0); });
        };
        var _sb = window.DB && DB.sb;
        if(!_sb){ _vista(); }
        else {
          Promise.resolve(_sb.from('arsskodun_report_facts').select('equipment,report_year,parse_ok').eq('fyrirtaeki_id', coId).eq('report_year', ar).limit(1))
            .then(function(r){
              var f = r && r.data && r.data[0];
              if(f && f.parse_ok === true && _stemmir(f.equipment)) patch.equipment = _nidur;
            })
            .catch(function(){ /* lestur brást → afritið helst óhreyft, eins og áður */ })
            .then(_vista);
        }
      } else { _vista(); }
    }catch(e){
      try{ console.warn('[uttekt-taeki] listi-staðfesting', e); }catch(_){}
      try{ if(window.logProblem) window.logProblem('listi_stadfest_sync_failed', 'co ' + coId + ': ' + String((e&&e.message)||e)); }catch(_){}
      if(window.Toast&&Toast.show) Toast.show('⚠ Staðfesting tækjalistans komst EKKI á þjóninn — hún sést aðeins í þessu tæki.');
    }
  }
  // 17.11.2026 (álagspróf umferð 2): læsingin hélt EKKI í Brunastál-útlitinu (fasta þemanu) — 404 setur
  // `html[data-thm-preset=brunastal] #companies-main .ut-list.b404 .b404-h .ut-svc{pointer-events:unset}` með hærri
  // specificity, svo staða breyttist eftir „Staðfesta lista". Mælt í vafra: pointer-events auto, smellur fór í gegn.
  // Nú !important á lásnum.
  (function(){ if(document.getElementById('sk-utlock-css'))return; var s=document.createElement('style'); s.id='sk-utlock-css';
    s.textContent='.ut-listlock{display:block;width:100%;margin-top:12px;padding:13px;border-radius:12px;border:1px solid #c7ccd3;background:#eef1f4;color:#2b313a;font-weight:800;font-size:15px;font-family:inherit;cursor:pointer}'
      +'.ut-listlock.on{background:linear-gradient(180deg,#2f5d3f,#173524);color:#daffe8;border-color:#0e2417;box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 2px 6px rgba(0,0,0,.25)}'
      +'.ut-list.locked .ut-svc,.ut-list.locked .ut-onytt,.ut-list.locked .ut-check,.ut-list.locked .ut-chk,.ut-list.locked .ut-selall,.ut-list.locked .ut-bulk-act,.ut-list.locked .ut-bulk-size,.ut-list.locked .ut-bulk-qr,.ut-list.locked .ut-bulk-del,.ut-list.locked .ut-bulk-clear,.ut-list.locked .ut-grp-h{pointer-events:none!important;opacity:.5}'
      // Dagsetningarreitir (síðasta/næsta skoðun) eru ALLTAF breytanlegir — líka á lokuðum lista.
      // Skýrsla gæti verið gerð í öðrum mánuði en skoðunin fór fram (t.d. apríl gleymdist í september).
      +'.ut-list.locked .ut-bulk-datewrap{opacity:1!important;pointer-events:auto!important}';
    document.head.appendChild(s); })();
  // 2026-09-08: síaði á NAFNI og hleypti ÚRELTUM tækjum inn. Hvort tveggja er
  // rangt: staðnað nafn faldi tæki sem á að skoða (mælt á fid 1570), og úrelt
  // tæki á aldrei að birtast í úttektarlista — það er farið (sbr.
  // audit-status-gildi: „í notkun er allt NEMA urelt"). Auðkennið ræður; nafnið
  // sækir aðeins raðir sem bera ekkert auðkenni.
  function unitsFor(coId){
    var c=Companies.list.find(function(x){return x.id==coId;});
    if(!c) return [];
    return DB.cache.units.filter(function(u){
      if(taekiUrNotkun(u.status)) return false;
      return (u.fyrirtaeki_id!=null) ? (Number(u.fyrirtaeki_id)===Number(c.id)) : (u.client===c.nafn);
    });
  }
  function recompute(){ try{ if(window.recomputeCompanyTotalCost) recomputeCompanyTotalCost(); }catch(_){} }
  function hoppBump(teg){ try{ if(window.__hakHopp && __hakHopp.bump) __hakHopp.bump(teg); }catch(_){} }
  function uppfaeraVal(coId){
    var wrap = document.querySelector('.ut-list[data-uw-co="'+coId+'"]'); if(!wrap) return;
    var units = unitsFor(coId);
    var n = 0, i;
    for(i=0;i<units.length;i++) if(_sel[units[i].id]) n++;
    var allSel = units.length>0 && n===units.length;
    wrap.querySelectorAll('.ut-row').forEach(function(row){
      var chk = row.querySelector('.ut-chk'); if(!chk) return;
      var on = !!_sel[+chk.dataset.uid];
      chk.checked = on;
      row.classList.toggle('sel', on);
    });
    var bulk = wrap.querySelector('.ut-bulk');
    if(bulk){
      bulk.classList.toggle('ut-bulk-tom', !n);
      var opinStika = false;
      try{ opinStika = !!(window.Vidmot && Vidmot.lesa('profill.valstika', false)===true); }catch(_){}   // 15.10.2026: sami lykill sem 404 skrifar (var localStorage valstika_opin)
      bulk.classList.toggle('b404-samanfelld', !n && !opinStika);
      var cnt = bulk.querySelector('.ut-bulk-cnt');
      if(cnt) cnt.textContent = n ? (n+' valin') : 'Veldu tæki';
      var selall = bulk.querySelector('.ut-selall');
      if(selall) selall.textContent = allSel ? 'Hreinsa val' : 'Velja allt';
      Array.prototype.forEach.call(bulk.querySelectorAll('button,input'), function(el){
        if(el.classList.contains('ut-selall') || el.classList.contains('b404-valtoggle')) return;
        if(!n) el.setAttribute('disabled',''); else el.removeAttribute('disabled');
      });
    }
    wrap.querySelectorAll('.ut-grp').forEach(function(g){
      var cntEl = g.querySelector('.ut-grp-cnt'); if(!cntEl) return;
      var rows = g.querySelectorAll('.ut-row');
      var selN = 0;
      for(i=0;i<rows.length;i++) if(rows[i].classList.contains('sel')) selN++;
      var total = rows.length;
      if(!total){ var m = String(cntEl.textContent||'').match(/(\d+)/); total = m ? +m[1] : 0; }
      cntEl.textContent = total+' tæki'+(selN?' · '+selN+' valin':'');
    });
  }

  document.addEventListener('click', function(e){
    var b;
    if((b=e.target.closest('.ut-listlock'))){
      // 17.11.2026 (álagspróf umferð 2): TVÍSMELLUR á „Staðfesta lista" læsti og OPNAÐI strax aftur — listinn stóð
      // óstaðfestur (hægt að breyta stöðum), en textinn var þegar saminn og „Tækjalisti staðfestur" fór á og af í
      // samstillingunni. Annar smellur innan 700 ms er hunsaður; viljandi opnun (seinni smellur) virkar áfram.
      var nuT=Date.now(); if(nuT-(window.__utLasT||0)<700) return; window.__utLasT=nuT;
      var lco=+b.dataset.co, k='sk_ut_lock_'+lco, on=false;
      try{ on=localStorage.getItem(k)==='1'; }catch(_){}
      try{ on?localStorage.removeItem(k):localStorage.setItem(k,'1'); }catch(_){}
      var w=document.querySelector('.ut-list[data-uw-co="'+lco+'"]'); if(w) w.classList.toggle('locked', !on);
      // 2026-07-30 (ósk Agnars): staðfesting listans kveikir á „Tækjalisti
      // staðfestur"-skrefinu á ÞjónustuVerkstæðinu (patch 190). Lásinn sjálfur
      // er localStorage — TÆKJABUNDINN — svo skrifstofan sá hann aldrei; hér er
      // hann speglaður í arsskodun_customers sem samstillist milli allra véla.
      // Ártal (ekki bool) svo það núllist um áramót eins og önnur skref.
      markListiStadfest(lco, !on);
      // 2026-08-17: læsingin speglast líka í samstillta ferðahlutinn (227 →
      // ský) svo staðfestur listi sé LÆSTUR á öllum vélum, ekki bara þessari.
      try{ var lst=JSON.parse(localStorage.getItem('slokk_trip_'+lco)||'{}'); lst._locked=!on; localStorage.setItem('slokk_trip_'+lco, JSON.stringify(lst)); }catch(_){}
      UttektTaeki.rerender(lco); return;
    }
    // 30.09.2026 — MÆLT MEÐ VIÐMIÐI á fyrirtæki 1173 (12 tæki, úr þjónustu):
    // í kyrrstöðu fóru NÚLL fyrirspurnir á 2,5 sekúndum; EINN smellur á Yfirferð
    // ræsti SJÖ — uttaeki ×4, verklidur ×2, vettvangsathuganir ×1 — auk fimm
    // endurteikninga á .uttekt-cols. Valið sjálft snertir ekki þjóninn (það fer
    // í localStorage); allt hitt var `rerender`, sem byggir ALLAN listann upp á
    // nýtt og vekur þar með vaktir allra hinna pappanna, sem sækja þá sitt.
    //
    // Sama lækning og hakið fékk fyrr í nótt: uppfærðu hnútana sem breyttust.
    // Röðin ber alla stöðuna sem valið snertir — þrjá þjónustuhnappa og
    // ónýtt-merkið. Kostnaðurinn er reiknaður áfram (129 dregur þær saman í
    // eina teikningu), en listinn stendur kyrr.
    function _radUpp(rod, val){
      if(!rod) return;
      var onytt = (val === 'onytt');
      rod.classList.toggle('onytt', onytt);
      Array.prototype.forEach.call(rod.querySelectorAll('.ut-svc'), function(sv){
        sv.classList.toggle('on', !onytt && sv.dataset.v === val);
      });
      var on = rod.querySelector('.ut-onytt');
      if(on) on.classList.toggle('on', onytt);
    }

    if((b=e.target.closest('.ut-svc'))){
      e.preventDefault(); e.stopPropagation();
      hoppBump('svc');
      var sval=b.dataset.v;
      try{ UnitServicePicker.setChoice(+b.dataset.co,+b.dataset.uid,sval); }catch(_){}
      _radUpp(b.closest('.ut-row'), sval);
      recompute(); return;
    }
    // Á verkstæði (04.10.2026) — sama skrift og bílstjórinn (219); sjá verkTakki.
    if((b=e.target.closest('.ut-verk.vt-laest'))){
      try{ if(window.Toast && Toast.show) Toast.show(b.getAttribute('title')||'Tækið er í verkbeiðni'); }catch(_){}
      return;
    }
    if((b=e.target.closest('.ut-verk'))){
      e.preventDefault(); e.stopPropagation();
      if(b.disabled) return;
      hoppBump('svc');
      var vco=+b.dataset.co, vuid=+b.dataset.uid, vu=null;
      var vcache=(window.DB&&DB.cache&&DB.cache.units)||[];
      for(var vi=0;vi<vcache.length;vi++){ if(+vcache[vi].id===vuid){ vu=vcache[vi]; break; } }
      if(!vu || !(window.DB&&DB.sb)) return;
      var afVerk = String(vu.status||'').toLowerCase()==='loaned';
      // Af verkstæði → 'active' (sama og bílstjórinn, 219); skoðunardagsetningar haldast óbreyttar.
      var vpatch = afVerk ? { status:'active', custody_status:null } : { status:'loaned', custody_status:null };
      (async function(){
        /* 23.12.2026: tækið er TILBÚIÐ á verkstæðinu — þá er smellurinn afhending, ekki „ég setti þetta óvart inn". Áður
         * var það aðeins tekið af og þjónustan (Hlaðið) tapaðist: engin dagsetning, engin saga, engin afturköllun. Nú fer
         * það um sömu leið og „Sækja" á Verkstæðinu (269). */
        if(afVerk && (vu.custody_status==='tilbuid' || vu.custody_status==='farid') && window.VkLoaned && VkLoaned.sottTaeki){
          var gert=VERK_GERT[vu.service_choice]||'', sp='Merkja tækið sótt'+(gert?' ('+gert.toLowerCase()+')':'')+'?';
          var ja=(window.Confirm&&Confirm.show)?await Confirm.show(sp,{ okText:'Já, sótt', cancelText:'Hætta við' }):confirm(sp);
          if(!ja) return;
          b.disabled=true;
          var tokst=false; try{ tokst=await VkLoaned.sottTaeki(vuid); }catch(_){}
          b.disabled=false;
          if(!tokst){ try{ if(window.Toast&&Toast.show) Toast.show('Tækið fannst ekki á verkstæðinu — endurnýjaðu síðuna'); }catch(_){} return; }
          try{ window.UttektTaeki.uppfaeraRadir(vco,[vuid]); }catch(_){}
          recompute(); return;
        }
        if(afVerk && vu.custody_status && vu.custody_status!=='komid'){
          var spyr='Tækið er „'+vu.custody_status+'" á verkstæðinu. Taka það samt af verkstæðinu?';
          var jaa=(window.Confirm&&Confirm.show)?await Confirm.show(spyr):confirm(spyr);
          if(!jaa) return;
        }
        b.disabled=true;
        var r=null; try{ r=await DB.sb.from('uttaeki').update(vpatch).eq('id',vuid); }catch(err){ r={error:err}; }
        b.disabled=false;
        if(r && r.error){ try{ if(window.Toast&&Toast.show) Toast.show('Vistaðist ekki — reyndu aftur'); }catch(_){} return; }
        vu.status=vpatch.status; vu.custody_status=null;
        // Leidda „í vinnslu"-staðan á félaginu (165/476) hvílir á þessu. Kallið stóð áður FYRIR skriftina og nefndi breytu
        // sem er ekki til hér (coId), svo það féll þegjandi og vísirinn sat á gömlu svari.
        try{ if(window.VisitWorkflowVerkst) VisitWorkflowVerkst.gleyma(vco); }catch(_){}
        try{ if(!afVerk && window.VkLoaned && VkLoaned.verkHafid) VkLoaned.verkHafid(vco).catch(function(){}); }catch(_){}
        try{ if(window.IVinnslu) IVinnslu.gleyma(); }catch(_){}
        try{ window.UttektTaeki.uppfaeraRadir(vco,[vuid]); }catch(_){}
        try{ if(window.Toast&&Toast.show) Toast.show(afVerk ? 'Tekið af verkstæðinu' : 'Sent á verkstæði — birtist í „Komið úr þjónustu"'); }catch(_){}
        recompute();
      })();
      return;
    }
    // 422: tæki í verkbeiðni er merkt ónýtt í Verkröðinni, ekki hér (404 býður „Merkja ónýtt" í ⋯-valmynd).
    if((b=e.target.closest('.ut-onytt.vt-laest'))){
      try{ if(window.Toast && Toast.show) Toast.show('Tækið er í verkbeiðni — merktu það ónýtt í Verkröðinni'); }catch(_){}
      return;
    }
    if((b=e.target.closest('.ut-onytt'))){
      e.preventDefault(); e.stopPropagation();
      hoppBump('svc');
      var co=+b.dataset.co, uid=+b.dataset.uid, cur='';
      try{ cur=UnitServicePicker.getChoice(co,uid,b.dataset.ty); }catch(_){}
      var nytt = (cur==='onytt') ? 'yfirferd' : 'onytt';
      try{ UnitServicePicker.setChoice(co,uid,nytt); }catch(_){}
      _radUpp(b.closest('.ut-row'), nytt);
      recompute(); return;
    }
    // 29.09.2026 (Agnar: „when I press the check mark the site jumps a lot, and
    // the right calculations turns off"): hakið byggði ALLAN tækjalistann upp á
    // nýtt — 20+ raðir — þótt `_done` stýri engu nema græna klasanum á ÞESSUM
    // eina takka (sjá rowHtml: `done` kemur hvergi annars staðar fyrir).
    // Endurteikningin reif um leið upp kostnaðarspjaldið sem 129 á og 224 hefur
    // flutt í #_ctc-slot, svo hægri dálkurinn blikkaði og síðan hoppaði.
    // Reglan: uppfærðu hnútinn sem breyttist. Engin endurteikning hér.
    // 422: hak sem verkbeiðni á — bíður eftir verkstæðinu eða er þegar staðfest. Segja frá, breyta engu.
    if((b=e.target.closest('.ut-check.vt-bid,.ut-check.vt-stadfest'))){
      try{ if(window.Toast && Toast.show) Toast.show(b.getAttribute('title')||''); }catch(_){}
      return;
    }
    if((b=e.target.closest('.ut-check'))){
      e.preventDefault(); e.stopPropagation();
      hoppBump('hak');
      var duid=+b.dataset.uid, dco=+b.dataset.co;
      if(_done[duid]) delete _done[duid]; else _done[duid]=true;
      saveDone(dco);
      // Sami takki getur staðið víðar en á einum stað (listi + yfirlit).
      var vali='.ut-check[data-uid="'+duid+'"][data-co="'+dco+'"]';
      document.querySelectorAll(vali).forEach(function(el){
        el.classList.toggle('on', !!_done[duid]);
      });
      return;
    }
    if(e.target.classList && e.target.classList.contains('ut-chk')){
      e.stopPropagation();
      hoppBump('val');
      var cuid=+e.target.dataset.uid, cco=+e.target.dataset.co;
      if(e.target.checked) _sel[cuid]=true; else delete _sel[cuid];
      uppfaeraVal(cco); return;
    }
    if((b=e.target.closest('.ut-bulk-act'))){
      e.preventDefault(); e.stopPropagation();
      hoppBump('svc');
      var bco=+b.dataset.co, v=b.dataset.bulk;
      var bwrap=document.querySelector('.ut-list[data-uw-co="'+bco+'"]');
      unitsFor(bco).forEach(function(u){
        if(!_sel[u.id]) return;
        try{UnitServicePicker.setChoice(bco,u.id,v);}catch(_){}
        if(bwrap){
          var bchk=bwrap.querySelector('.ut-chk[data-uid="'+u.id+'"]');
          if(bchk) _radUpp(bchk.closest('.ut-row'), v);
        }
      });
      recompute(); return;
    }
    if((b=e.target.closest('.ut-selall'))){
      e.preventDefault(); e.stopPropagation();
      hoppBump('val');
      var sco=+b.dataset.co; var us=unitsFor(sco);
      var allSel=us.length>0 && us.every(function(u){return _sel[u.id];});
      if(allSel){ us.forEach(function(u){ delete _sel[u.id]; }); }
      else { us.forEach(function(u){ _sel[u.id]=true; }); }
      uppfaeraVal(sco); return;
    }
    if(e.target.classList && e.target.classList.contains('ut-bulk-date')){ _bulkDate=e.target.value; return; }
    if(e.target.classList && e.target.classList.contains('ut-bulk-lastdate')){ _bulkLastDate=e.target.value; return; }
    // ↺ Síðasta skoðun (last_insp) — nákvæmlega sama mynstur og næsta-skoðun
    // setjarinn fyrir neðan, en skrifar last_insp. Notað t.d. þegar skýrsla var
    // skráð á vitlaust ár (Dra ehf: 2024 → 2025).
    if((b=e.target.closest('.ut-bulk-lastset'))){
      var lco=+b.dataset.co;
      var ldi=document.querySelector('.ut-bulk-lastdate'); var ld=(ldi&&ldi.value)||_bulkLastDate;
      if(!ld){ alert('Veldu dagsetningu fyrst.'); return; }
      var lids=unitsFor(lco).filter(function(u){return _sel[u.id];}).map(function(u){return u.id;});
      if(!lids.length) return;
      (async function(){
        try{
          var sb=(window.DB&&DB.sb); if(!sb) throw new Error('Engin tenging');
          var r=await sb.from('uttaeki').update({last_insp:ld}).in('id', lids);
          if(r.error) throw r.error;
          if(window.DB&&DB.cache&&DB.cache.units){ DB.cache.units.forEach(function(u){ if(lids.indexOf(u.id)>=0) u.last_insp=ld; }); }
          UttektTaeki.rerender(lco);
          if(window.Toast&&Toast.show) Toast.show('↺ Síðasta skoðun uppfærð á '+lids.length+' tækjum');
        }catch(err){ alert('Villa: '+(err.message||err)); }
      })();
      return;
    }
    if((b=e.target.closest('.ut-bulk-dateset'))){
      var nco=+b.dataset.co;
      var di=document.querySelector('.ut-bulk-date'); var nd=(di&&di.value)||_bulkDate;
      if(!nd){ alert('Veldu dagsetningu fyrst.'); return; }
      var nids=unitsFor(nco).filter(function(u){return _sel[u.id];}).map(function(u){return u.id;});
      if(!nids.length) return;
      (async function(){
        try{
          var sb=(window.DB&&DB.sb); if(!sb) throw new Error('Engin tenging');
          var r=await sb.from('uttaeki').update({next_insp:nd}).in('id', nids);
          if(r.error) throw r.error;
          if(window.DB&&DB.cache&&DB.cache.units){ DB.cache.units.forEach(function(u){ if(nids.indexOf(u.id)>=0) u.next_insp=nd; }); }
          UttektTaeki.rerender(nco);
          if(window.Toast&&Toast.show) Toast.show('🗓 Næsta skoðun uppfærð á '+nids.length+' tækjum');
        }catch(err){ alert('Villa: '+(err.message||err)); }
      })();
      return;
    }
    if((b=e.target.closest('.ut-bulk-size'))){
      var zco=+b.dataset.co;
      var zunits=unitsFor(zco).filter(function(u){return _sel[u.id];});
      if(!zunits.length) return;
      // Forfylla með núverandi stærð ef öll völdu tækin deila einni (annars autt).
      var zsizes={}; zunits.forEach(function(u){ zsizes[(u.size||'').trim()]=1; });
      var zcur=Object.keys(zsizes).length===1?Object.keys(zsizes)[0]:'';
      var nz=window.prompt('Ný stærð fyrir '+zunits.length+' valin tæki (t.d. „6 ltr"):', zcur);
      if(nz==null) return;                 // hætt við
      nz=String(nz).trim();
      var zids=zunits.map(function(u){return u.id;});
      (async function(){
        try{
          var sb=(window.DB&&DB.sb); if(!sb) throw new Error('Engin tenging');
          var r=await sb.from('uttaeki').update({size:nz}).in('id', zids);
          if(r.error) throw r.error;
          if(window.DB&&DB.cache&&DB.cache.units){ DB.cache.units.forEach(function(u){ if(zids.indexOf(u.id)>=0) u.size=nz; }); }
          UttektTaeki.rerender(zco);
          recompute();
          if(window.Toast&&Toast.show) Toast.show('📏 Stærð uppfærð á '+zids.length+' tækjum'+(nz?(' → '+nz):''));
        }catch(err){ alert('Villa: '+(err.message||err)); }
      })();
      return;
    }
    if((b=e.target.closest('.ut-bulk-qr'))){
      var qco=+b.dataset.co;
      var qus=unitsFor(qco).filter(function(u){return _sel[u.id];});
      if(qus.length) bulkPrintQR(qus);
      return;
    }
    if((b=e.target.closest('.ut-bulk-del'))){
      var dco=+b.dataset.co;
      var ids=unitsFor(dco).filter(function(u){return _sel[u.id];}).map(function(u){return u.id;});
      if(!ids.length) return;
      (async function(){
        var ok=(window.Confirm&&Confirm.show)?await Confirm.show('Eyða '+ids.length+' völdum tækjum? Þetta er ekki afturkræft.'):window.confirm('Eyða '+ids.length+' völdum tækjum?');
        if(!ok) return;
        try{
          var sb=(window.DB&&DB.sb); if(!sb) throw new Error('Engin tenging');
          // 2026-06-24: uttaeki.id is referenced by taeki_events.unit_id +
          // skodunar_saga.unit_id (FK, no cascade) — a bare delete throws
          // "violates foreign key constraint". Clear the children first (same
          // fix as the legacy per-company bulk delete in patch 00).
          var _childRes=await Promise.all([
            sb.from('taeki_events').delete().in('unit_id', ids),
            sb.from('skodunar_saga').delete().in('unit_id', ids)
          ]);
          var _childErr=_childRes.find(function(x){return x&&x.error;});
          if(_childErr) throw _childErr.error;
          var r=await sb.from('uttaeki').delete().in('id', ids);
          if(r.error) throw r.error;
          if(window.DB&&DB.cache&&DB.cache.units){ DB.cache.units=DB.cache.units.filter(function(u){return ids.indexOf(u.id)<0;}); }
          ids.forEach(function(id){ delete _sel[id]; delete _done[id]; });
          saveDone(dco);
          UttektTaeki.rerender(dco);
          try{ if(window.recomputeCompanyTotalCost) recomputeCompanyTotalCost(); }catch(_){}
          if(window.Toast&&Toast.show) Toast.show('🗑 '+ids.length+' tæki eytt');
        }catch(err){ alert('Villa við eyðingu: '+(err.message||err)); }
      })();
      return;
    }
    if((b=e.target.closest('.ut-bulk-clear'))){ _sel={}; uppfaeraVal(+b.dataset.co); return; }
    if((b=e.target.closest('.ut-grp-h'))){ _collapsed[b.dataset.k]=!_collapsed[b.dataset.k]; UttektTaeki.rerender(+b.dataset.co); return; }
  });
  // Remember the bulk date across re-renders.
  document.addEventListener('change', function(e){
    if(e.target && e.target.classList && e.target.classList.contains('ut-bulk-date')) _bulkDate=e.target.value;
  });

  if (!document.getElementById('uttekt-taeki-css')) {
    var css = [
      /* Stál-grái stigullinn á ALLAR .view-síður. Tvær lög:
         1) almenn regla með „html body div.view[id^=view-]" — sértækni (0,2,3)
            slær báða þema-keppinauta (patch 229 og 230, báðar 0,2,1).
         2) ID-fallback fyrir dynamic views sem aðrir patches setja á (þjónustu-
            verkstæði var dökk eftir merge þrátt fyrir id^=view-). ID gefur (1,1,0). */
      'html body div.view[id^="view-"]{background:linear-gradient(180deg,#060607 0px,#060607 95px,#aeb4be 360px,#9ba1ad 100%)!important}',
      'html body #view-thjonustu-verkstaedi.view,'+
      'html body #view-bokhalds-yfirlit.view,'+
      'html body #view-thjonustuverk.view,'+
      'html body #view-beidnir.view,'+
      'html body #view-verkbord.view,'+
      'html body #view-bakendi.view,'+
      'html body #view-utlit.view,'+
      'html body #view-tilbod.view,'+
      'html body #view-vertid.view,'+
      'html body #view-vsk-report.view,'+
      'html body #view-bokhald-yfirferd.view,'+
      'html body #view-kerfi.view,'+
      'html body #view-vidsk-detail.view,'+
      'html body #view-hreyfingarlisti.view,'+
      'html body #view-krofu-yfirlit.view,'+
      'html body #view-allir-vidsk.view,'+
      'html body #view-vorur.view,'+
      'html body #view-income.view'+
        '{background:linear-gradient(180deg,#060607 0px,#060607 95px,#aeb4be 360px,#9ba1ad 100%)!important}',
      'html body [id^="view-"]>.main-panel{background:transparent!important}',
      /* 2026-06-28: text-on-gradient contrast fix.
         The gradient is BLACK 0→95 px then medium-grey 200 px+. Page titles
         were rendered as direct children of `.main-panel` using --ink1 (dark
         navy) → black-on-black on the dark band. Subtitles use --ink3
         (#8891a0) → invisible on grey. Catch the common page-header
         patterns and light them up. White cards INSIDE the view keep their
         own dark text — these selectors don't reach into cards because
         every patch's card uses a class (`card`, `tile`, `vb-row`,
         `ut-list`, …) or an inline `background:#fff` that we sidestep. */

      /* page TITLES — light on the dark band */
      'html body div.view[id^="view-"] main.main-panel > div > h1,'+
      'html body div.view[id^="view-"] main.main-panel > div > div > h1,'+
      'html body div.view[id^="view-"] main.main-panel > div > div > div > h1,'+
      'html body div.view[id^="view-"] main.main-panel > div > div:first-child > div[style*="font-size:19px"],'+
      'html body div.view[id^="view-"] main.main-panel > div > div:first-child > div[style*="font-size:21px"],'+
      'html body div.view[id^="view-"] main.main-panel > div > div:first-child > div[style*="font-size:22px"],'+
      'html body div.view[id^="view-"] main.main-panel > div:first-child > div:first-child > div[style*="font-size:19px"],'+
      'html body div.view[id^="view-"] main.main-panel > div > div > h2,'+
      'html body div.view[id^="view-"] > .bw-page-hdr,'+
      'html body div.view[id^="view-"] > .bw-page-hdr .bw-page-h1,'+
      'html body div.view[id^="view-"] > .bw-page-hdr .bw-page-sub,'+
      'html body div.view[id^="view-"] > .bw-page-hdr .bw-page-sub b,'+
      'html body div.view[id^="view-"] main.main-panel > div > div > .bw-page-h1,'+
      'html body div.view[id^="view-"] main.main-panel > div ._ars-sub'+
        '{color:#f5f5f7!important}',

      /* subtitle pattern: `<div style="font-size:13px;color:var(--ink3)">…</div>` */
      'html body div.view[id^="view-"] main.main-panel > div > div:first-child > div[style*="color:var(--ink3)"],'+
      'html body div.view[id^="view-"] main.main-panel > div > div > div[style*="color:var(--ink3)"]'+
        '{color:#d0d4da!important}',

      /* 2026-06-28 round 2: UPPERCASE LABELS sitting on the gradient
         (e.g. "STAÐA:", "KORT:", "MÁNUÐUR:") use --ink3 / #94a3b8 with
         text-transform:uppercase — wash out on grey. Force dark slate
         so they read on the medium-grey #9ba1ad body (light/Brunastál).
         Round-3 (2026-06-28): in DARK themes the gradient is still grey
         but the surrounding `.view` gets a dark overlay from patch 229
         (radial-gradient backdrop) — slate-700 starts to fight that.
         Override with a light slate in dark presets so it reads either
         way. */
      'html body div.view[id^="view-"] main.main-panel [style*="text-transform:uppercase"][style*="color:var(--ink3)"],'+
      'html body div.view[id^="view-"] main.main-panel [style*="text-transform:uppercase"][style*="color:#94a3b8"],'+
      'html body div.view[id^="view-"] > .bw-page-hdr [style*="text-transform:uppercase"]'+
        '{color:#1e293b!important}',
      'html[data-thm-dark="1"] body div.view[id^="view-"] main.main-panel [style*="text-transform:uppercase"][style*="color:var(--ink3)"],'+
      'html[data-thm-dark="1"] body div.view[id^="view-"] main.main-panel [style*="text-transform:uppercase"][style*="color:#94a3b8"],'+
      'html[data-thm-dark="1"] body div.view[id^="view-"] > .bw-page-hdr [style*="text-transform:uppercase"]'+
        '{color:#cbd5e1!important}',

      /* Empty-state pattern (Engin fyrirtæki / Engin tæki / …) — light
         themes use slate-700 so it shows on the grey gradient body;
         dark themes flip to slate-300 so it shows on the dark backdrop. */
      'html body div.view[id^="view-"] .empty-state,'+
      'html body div.view[id^="view-"] .empty-state .es-sub,'+
      'html body div.view[id^="view-"] .empty-state .es-title'+
        '{color:#1e293b!important}',
      'html[data-thm-dark="1"] body div.view[id^="view-"] .empty-state,'+
      'html[data-thm-dark="1"] body div.view[id^="view-"] .empty-state .es-sub,'+
      'html[data-thm-dark="1"] body div.view[id^="view-"] .empty-state .es-title'+
        '{color:#cbd5e1!important}',
      /* Same idea for the verkbord empty-state class (#view-verkbord .vb-empty)
         and its hint: round-2 hard-coded #1e293b which becomes invisible in
         dark themes. Flip to slate-300 there. */
      'html[data-thm-dark="1"] #view-verkbord .vb-empty,'+
      'html[data-thm-dark="1"] #view-verkbord .vb-hint{color:#cbd5e1!important}',
      '.ut-list{background:var(--surface);border:1px solid var(--brd);border-radius:12px;overflow:hidden;margin-bottom:14px}',
      '.ut-empty{padding:28px 18px;text-align:center;font-size:14px;font-weight:600;color:var(--ink2,#475569);border:1px dashed var(--brd,#cbd5e1);border-radius:10px;margin:8px 12px 12px;background:var(--surface2,#f8fafc)}',
      /* two-column layout: tæki left, cost calculator right.
         Hægri spjaldið var 560px — 7-dálka REIKNINGUR (Per stk input + Samtals)
         kramdist og „59.880 kr" klipptist. 780px rúmar línuna; min-width á
         töflunni + overflow-x (í 129) skrunar frekar en að klippa. */
      // 06.09.2026: flex-wrap — á síma í Tölvusíðu-ham (breið layout-viewport, @media 1420 nær ekki) kreisti fasta 780px
      // hægri dálkurinn tækjatöfluna niður í ~100px og hvarf sjálfur út af skjánum (Örkin, skjáskot Agnars). Nú vefur hann niður.
      '.uttekt-cols{display:flex;gap:16px;align-items:flex-start;flex-wrap:wrap}',
      '.uttekt-col-l{flex:1 1 0;min-width:0}',
      '.uttekt-col-r{flex:0 0 780px;width:780px;max-width:100%;min-width:0}',
      '#_ctc-section{margin:0 !important}',
      '.uttekt-col-r #_ctc-section table{font-size:12px;min-width:740px}',
      '.uttekt-col-r #_ctc-section table th,.uttekt-col-r #_ctc-section table td{padding:8px 8px !important}',
      '.uttekt-col-r #_ctc-section table th:last-child,.uttekt-col-r #_ctc-section table td:last-child{white-space:nowrap}',
      '.uttekt-col-r #_ctc-section table td:nth-child(2),.uttekt-col-r #_ctc-section table td:nth-child(4),.uttekt-col-r #_ctc-section table td:nth-child(5),.uttekt-col-r #_ctc-section table td:nth-child(6){white-space:nowrap}',
      // 07.09.2026 (Agnar, S26 í tölvusíðu-ham = 980 px): í column-stefnu gildir flex-basis:0 um HÆÐINA og
      // align-items:flex-start lét vinstri dálkinn skreppa í fit-content (106 px) — tækjataflan varð 1 dálkur
      // með autt svæði til hægri. Stretch + width:100% á báða dálka þegar staflað er.
      '@media(max-width:1420px){.uttekt-cols{flex-direction:column;align-items:stretch}.uttekt-col-l{flex:0 0 auto;width:100%;max-width:100%}.uttekt-col-r{flex:1 1 auto;width:100%;max-width:none;min-width:0}}',
      '.ut-bulk{display:none;align-items:center;gap:8px;flex-wrap:wrap;padding:10px 15px;background:var(--ink1);color:#fff}',
      '.ut-bulk.show{display:flex}',
      '.ut-bulk-takkar{display:contents}',
      '.ut-bulk-dags{display:inline-flex;flex-wrap:wrap;align-items:center;gap:8px;min-width:0}',
      '.ut-bulk.ut-bulk-tom .ut-bulk-act,.ut-bulk.ut-bulk-tom .ut-bulk-size,.ut-bulk.ut-bulk-tom .ut-bulk-datewrap,.ut-bulk.ut-bulk-tom .ut-bulk-qr,.ut-bulk.ut-bulk-tom .ut-bulk-del{opacity:.38;pointer-events:none}',
      '.ut-bulk.ut-bulk-tom .ut-bulk-clear{visibility:hidden}',
      '.ut-bulk-cnt{font-weight:800;font-size:13px}',
      '.ut-bulk-act{border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.12);color:#fff;border-radius:8px;padding:6px 11px;font:inherit;font-size:12px;font-weight:700;cursor:pointer}',
      '.ut-selall{border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.12);color:#fff;border-radius:8px;padding:6px 11px;font:inherit;font-size:12px;font-weight:700;cursor:pointer}',
      '.ut-bulk-dateset,.ut-bulk-qr,.ut-bulk-size{border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.12);color:#fff;border-radius:8px;padding:6px 11px;font:inherit;font-size:12px;font-weight:700;cursor:pointer}',
      '.ut-bulk-date{border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.92);color:#0f172a;border-radius:8px;padding:5px 8px;font:inherit;font-size:12px}',
      '.ut-bulk-del{border:1px solid rgba(252,165,165,.6);background:rgba(220,38,38,.25);color:#fff;border-radius:8px;padding:6px 11px;font:inherit;font-size:12px;font-weight:700;cursor:pointer}',
      '.ut-bulk-clear{margin-left:auto;background:transparent;border:0;color:rgba(255,255,255,.7);font-size:16px;cursor:pointer}',
      // Fyrirspurnargrunnur fyrir clamp()-regluna á .ut-lastcol/.h-last neðar.
      // Bæði hausinn og raðirnar eru afkomendur .ut-list, svo þau mæla sama
      // kassann og geta ekki skriðið í sundur. Engin absolute-staðsetning er
      // inni í listanum (athugað), svo containment breytir engu öðru.
      '.ut-list{container-type:inline-size}',
      '.ut-head{display:flex;align-items:center;padding:11px 15px 7px;border-bottom:1px solid var(--brd)}',
      '.ut-head .sp{flex:1}',
      // Hausinn VERÐUR að fylgja dálkunum: sömu breiddir og bil og .ut-lastcol /
      // .ut-now hér að neðan, annars stendur „Frá síðustu skýrslur" ekki lengur
      // yfir boxinu sínu eftir að það var fært til vinstri.
      // flex:none — ÁN þess skruppu hausdálkarnir saman (þeir höfðu bara `width`)
      // meðan raðadálkarnir héldu sinni breidd, svo hausinn stóð aldrei yfir
      // sínum dálki. Sama padding-left og röðin (26px) svo upphafspunktur stemmi.
      '.ut-head{padding-left:26px!important}',
      '.ut-head .h-last{width:190px;flex:none;margin-right:24px;text-align:left;font-size:9.5px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--ink3)}',
      '.ut-head .h-now{width:252px;flex:none;margin-left:26px;padding-left:26px;font-size:9.5px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--ink3)}',
      '.ut-head .h-far{width:40px;flex:none;margin-left:14px}',
      '@media(max-width:860px){.ut-head{display:none}}',
      '.ut-grp-h{width:100%;display:flex;align-items:center;gap:10px;padding:9px 15px;background:var(--surface2);border:0;border-top:1px solid var(--brd);cursor:pointer;font:inherit;text-align:left}',
      '.ut-grp:first-child .ut-grp-h{border-top:0}',
      '.ut-grp-nm{font-weight:800;font-size:13.5px;color:var(--ink1)}',
      '.ut-grp-cnt{font-size:11.5px;color:var(--ink3);font-weight:600}',
      '.ut-grp-chev{margin-left:auto;color:var(--ink3);font-size:12px}',
      '.ut-row{display:flex;align-items:center;gap:12px;padding:10px 15px 10px 26px;border-top:1px solid var(--bg)}',
      '.ut-row.sel{background:var(--brand-lt,#eef4ff)}',
      '.ut-row.onytt{opacity:.55}.ut-row.onytt .ut-t{text-decoration:line-through}',
      '.ut-ico{flex:none;width:34px;height:34px;border-radius:9px;display:flex;align-items:center;justify-content:center;font-size:16px}',
      '.ut-ico.duft{background:#fdeecb}.ut-ico.lettv{background:#dbeafe}.ut-ico.co2{background:#e0e7ff}.ut-ico.slanga{background:#fde2dd}.ut-ico.reyk{background:#ede9fe}.ut-ico.annad{background:#eef0f2}',
      '.ut-main{flex:1;min-width:0}.ut-t{font-weight:700;font-size:13.5px;color:var(--ink1)}',
      '.ut-sub{font-size:11.5px;color:var(--ink3);margin-top:1px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.ut-right{display:flex;align-items:center;flex:none}',
      // 2026-07-29 (Agnar): staðan úr SÍÐUSTU skýrslu („↺ Yfirfarið ’24") sat
      // þétt upp við ✓-hnappinn og var lesin sem hluti af stjórntökkum þessarar
      // skoðunar. Nú (a) meira bil frá ✓ og (b) KASSALAGA rammi eins og reitirnir
      // hægra megin — svo hún lesist sem lokastaða síðasta árs, ekki sem val.
      // 2026-07-29 (Agnar, seinni umferð): chippan var hægri-jöfnuð og sat því
      // enn nálægt ✓ þótt bilið hefði verið breikkað. Nú MIÐJUÐ í breiðari dálki
      // — hún situr þá í miðju bilinu milli tækjaheitisins og stjórntakkanna og
      // tilheyrir hvorugu sjónrænt.
      // Enn lengra til vinstri (þriðja umferð): VINSTRI-jöfnuð í breiðum dálki,
      // svo boxið hefjist strax eftir tækjaheitið og sé í engum vafa um að
      // tilheyra „frá síðustu skýrslu" — ekki stjórntökkunum hægra megin.
      '.ut-lastcol{width:190px;display:flex;justify-content:flex-start;flex:none;margin-right:24px}',
      // 2026-09-01 (Agnar): „yfirfarið is locked in left side, plenty of space to
      // the right … make it push to the right towards the check symbol if the
      // window is drawn together". Dálkurinn var STÍFUR 190px utan um 109px
      // chippu — 81px dautt pláss sem hélt sér óbreytt meðan tækjaheitið var
      // kramið. Mælt (raunverulegt CSS, tveir dálkar á síðunni):
      //   raðarbreidd 820 → heiti 143px, ein lína   · dautt pláss 81px
      //   raðarbreidd 760 → heiti  83px, TVÆR línur · dautt pláss 81px
      //   raðarbreidd 720 → heiti  43px, tvær línur · dautt pláss 81px
      //   raðarbreidd 680 → heiti   3px, ÞRJÁR línur· dautt pláss 81px
      //
      // ÞVINGUNIN ER SPJALDBREIDDIN, EKKI GLUGGABREIDDIN. Agnar er með breiðan
      // glugga; spjaldið er mjótt af því „Upplýsingar um úttekt" situr við hliðina.
      // @media hefði því mælt vitlausan hlut og aldrei slegið inn — þess vegna
      // @container á .ut-list (fyrsta notkun í þessu repo, sjá skill
      // slokkvitaeki-layout §7: nýtt mynstur, flaggað viljandi).
      //
      // Chippan er ÁFRAM vinstri-jöfnuð (Agnar bað þrisvar um það, sjá að ofan);
      // það er DÁLKURINN sem gefur eftir, svo chippan færist til hægri í átt að
      // ✓ og heitið fær plássið. Breidd 190px er óbreytt niður að ~807px röð.
      // SAMA regla á .h-last — hausinn VERÐUR að fylgja dálkinum (sjá 523-528),
      // og með einni sameiginlegri reglu getur hann ekki losnað frá honum.
      // Fyrri 190px-yfirlýsingin stendur eftir viljandi: skilji vafri ekki cqw
      // fellur hann aftur í hana í stað þess að hrynja í width:auto.
      '.ut-lastcol,.ut-head .h-last{width:clamp(116px,100cqw - 617px,190px)}',
      '.ut-last{font-size:11px;font-weight:700;padding:5px 10px;border-radius:8px;white-space:nowrap;background:var(--surface2);color:var(--ink2);border:1px solid var(--brd)}',
      '.ut-last.h{background:#fdeecb;color:#9a5b1a;border-color:#e7c98f}',
      '.ut-last.old{background:var(--red-bg,#fff0ed);color:var(--red,#c0341d);border-color:var(--red-bd,#fca5a5)}',
      '.ut-last.none{background:transparent;color:var(--ink4);font-weight:600;border-style:dashed}',
      '.ut-now{display:flex;align-items:center;gap:7px;flex:none;width:252px;justify-content:flex-end;margin-left:26px;padding-left:26px;border-left:1px solid var(--brd)}',
      '.ut-svcseg{display:inline-flex;background:var(--surface2);border:1px solid var(--brd);border-radius:9px;padding:3px;gap:2px}',
      '.ut-svc{border:0;background:transparent;font:inherit;font-size:11.5px;font-weight:700;color:var(--ink3);padding:5px 10px;border-radius:7px;cursor:pointer;white-space:nowrap}',
      /* 2026-06-25: active service pill — málm-blár, sama litur fyrir Yfirferð /
         Hleðsla / Nýtt (var áður brand-rauður og leit út eins og viðvörun). */
      '.ut-svc.on{background:linear-gradient(180deg,#60a5fa 0%,#2563eb 48%,#1e40af 52%,#1e3a8a 100%)!important;color:#fff!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.32),inset 0 -1px 0 rgba(0,0,0,.35),0 1px 2px rgba(0,0,0,.25);text-shadow:0 1px 1px rgba(0,0,0,.4);border:1px solid #1e3a8a!important}',
      '.ut-onytt{border:1px solid var(--brd);background:var(--surface);color:var(--ink3);border-radius:8px;padding:5px 8px;font-size:13px;cursor:pointer}',
      '.ut-onytt.on{background:var(--red-bg,#fff0ed);color:var(--red,#c0341d);border-color:var(--red-bd,#fca5a5)}',
      '.ut-verk{display:inline-flex;align-items:center;gap:5px;border:1px solid var(--brd);background:var(--surface);color:var(--ink2);border-radius:8px;padding:5px 9px;font:inherit;font-size:11.5px;font-weight:700;cursor:pointer;white-space:nowrap}',
      '.ut-verk svg{flex:none}',
      // 05.10.2026 (Agnar: „Á verkstæði í meira svona dökk metal bláum"): dökkur málmblár, sama uppskrift og Sækja-málmurinn.
      '.ut-verk.on{background:linear-gradient(145deg,#02060f 0%,#0a1c3a 20%,#123166 43%,#1b4488 53%,#0b2148 74%,#020814 100%);border-color:rgba(84,132,214,.55);color:#fff;text-shadow:0 1px 1px rgba(0,0,0,.55);box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 0 14px -5px rgba(40,90,190,.6),0 2px 5px rgba(0,0,0,.35)}',
      '.ut-verk.vt-laest{opacity:.75;cursor:default}',
      '.ut-far{display:flex;align-items:center;margin-left:14px;width:40px;justify-content:flex-end}',
      '.ut-act{border:1px solid var(--brd);background:var(--surface);color:var(--ink2);border-radius:8px;width:30px;height:30px;font-size:13px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}',
      '.ut-act:hover{border-color:var(--brand);color:var(--brand)}',
      '.ut-check{flex:none;width:40px;height:40px;border-radius:50%;border:2px solid var(--brd);background:var(--surface);color:var(--ink4);font-size:21px;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}',
      '.ut-check:hover{border-color:var(--grn,#15803d);color:var(--grn,#15803d)}',
      '.ut-check.on{background:var(--grn,#15803d);border-color:var(--grn,#15803d);color:#fff}',
      '.ut-chk{width:18px;height:18px;cursor:pointer;accent-color:var(--brand);flex:none}',
      '@media(max-width:860px){.ut-right{flex-wrap:wrap;justify-content:flex-end;gap:8px}.ut-now,.ut-lastcol,.ut-far{width:auto}.ut-now{border-left:0;margin-left:0;padding-left:0}}'
    ].join('\n');
    var st=document.createElement('style'); st.id='uttekt-taeki-css'; st.textContent=css; document.head.appendChild(st);
  }
  // Relocate the cost calculator (patch 129's #_ctc-notes + #_ctc-section) into
  // the right column slot so the page reads tæki(left) | notes+calculator(right)
  // like the v6 mockup. Both must move — moving only the section stranded the
  // "📝 Upplýsingar um úttekt" notes box at the very bottom of the page.
  function relocateCost(){
    var main=document.getElementById('companies-main'); if(!main) return;
    var slot=main.querySelector('#_ctc-slot'); if(!slot) return;
    var notes=main.querySelector('#_ctc-notes');
    var sec=main.querySelector('#_ctc-section');
    if(notes && notes.parentElement!==slot) slot.appendChild(notes); // notes first
    if(sec && sec.parentElement!==slot) slot.appendChild(sec);       // then the total/table
  }
  (function watchCost(){
    var main=document.getElementById('companies-main');
    if(!main){ setTimeout(watchCost, 700); return; }
    new MutationObserver(function(){ relocateCost(); }).observe(main, { childList:true });
    relocateCost();
  })();

  console.log('[patch-224] tæki-úttekt rows (Stage 2) + cost relocate installed');
})();
