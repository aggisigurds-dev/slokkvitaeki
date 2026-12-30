/* === DOC YEAR GRID v2 — unified "Skjöl & viðhengi" card ===
 * The single document card on the company detail page, matching the v6 mockup
 * (mockups/taekjauttekt-eldthema-v6.html → "📁 Skjöl & viðhengi"):
 *
 *   📁 Skjöl & viðhengi                                    [+ Viðhengi]
 *   📊 Staða eftir ári   ·  year pills (ok / í vinnslu / vantar)
 *   📑 Þjónustusamningur ·  📄 Samningur 2019   + samningur
 *   ┌ Ár │ Úttektarskýrsla │ Reikningur ┐   (newest year first)
 *   │ 2026 │ ⏳ Í vinnslu    │ + reikningur │
 *   │ 2025 │ 📄 Skoðun       │ 🧾 R-000244  │
 *   📎 Önnur viðhengi    ·  chips + Viðhengi
 *
 * Two data sources are merged per (year, doc-type):
 *   • customer_documents — auto-indexed from Drive cloud-side (úttektarskýrslur,
 *     reikningar, samningar). Scoped per site via fyrirtaeki_id (Cowork's
 *     report→location map) so multi-location kts show the right reports.
 *   • company_attachments — manual uploads via patch 111 (window.CompanyAttachments),
 *     tagged with {year, kind}. The "+" / "vantar" buttons attach into here.
 *
 * Patch 111 is the engine (upload/preview/delete/pick); its standalone card is
 * suppressed so this is the only document card.
 */
(function(){
  'use strict';
  if (window.__docYearGridInstalled) return;
  window.__docYearGridInstalled = true;

  function SB(){ return (window.DB && window.DB.sb) || window.__vdaSB || null; }
  // Loforð sem er ræst núna en beðið eftir síðar: tóm meðhöndlun svo höfnun teljist ekki „ómeðhöndluð" (villuvakt
  // skráir promise_rejection) áður en að biðinni kemur — þar kastar hún áfram eins og áður.
  function _byrja(p){ if(p && typeof p.catch==='function') p.catch(function(){}); return p; }
  /* ── ÓSÓTT ER EKKI SAMA OG EKKERT ─────────────────────────────────────────
     Fimm sækingar hér skiluðu `[]` þegar þær klikkuðu. Á þessu spjaldi þýðir
     tómt „ekkert skjal er til" — svo bilun leit út eins og VANTAR, sem er
     einmitt öfug niðurstaða. Skráin segir regluna sjálf neðar: „sýnilegt-en-
     brotið er skárra en að láta líta út fyrir að skoðun vanti."

     Það hefur þegar bitið hér: athugasemdin við fetchPairs lýsir upsert sem
     kastaði, var kyngt af catch-inu, og „🔗 Tengja" leit út eins og hún virkaði
     þótt röðin vistaðist aldrei.

     Teikningin heldur áfram (annars hyrfi spjaldið allt), en það sem MISTÓKST
     er skráð og sagt á kortinu. */
  var _sokn = [];
  function soknVilla(hvad, e) {
    var m = (e && (e.message || e.code)) ? String(e.message || e.code) : 'óþekkt villa';
    if (_sokn.indexOf(hvad) === -1) _sokn.push(hvad);
    console.warn('[doc-year-grid] náði ekki í ' + hvad + ': ' + m);
    return [];
  }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
  function digits(s){ return String(s||'').replace(/\D/g,''); }
  function dash(kt){ var d=digits(kt); return d.length>=10 ? d.slice(0,6)+'-'+d.slice(6,10) : d; }
  // 2026-08-20: Drive-hlekkir opna EKKI óskráðar (ódeildar) skrár → „file does not exist".
  // Beinum í gegnum /api/skjal á Brunahólfi — server-OAuth (freshAccessToken,
  // supportsAllDrives) streymir PDF-inu inline, engin Google-innskráning. Sama leið og
  // patch 273/274. 'sb:'-forskeytt er storage-vísun, ekki Drive-auðkenni.
  function driveUrl(id){ return id && String(id).indexOf('sb:')!==0 ? 'https://brunaholf.netlify.app/api/skjal?id='+encodeURIComponent(id) : ''; }
  // Skjöl lifa á TVEIMUR stöðum: eldri/Drive-lesin skjöl bera `drive_file_id`, en
  // skjöl sem appið sjálft býr til (patch 111/233 viðhengi, endurgerðar skýrslur úr
  // Cowork o.fl.) liggja í Supabase Storage og bera AÐEINS `storage_path` — með
  // bucket-nafninu fremst, t.d. "samningar/company_attachments/1611/skra.pdf".
  // Þau höfðu engan hlekk og teiknuðust sem dautt, ósmellanlegt atriði (t.d. JDÓ
  // úttektarskýrslan 2026). Bucket-arnir eru public svo bein slóð dugar — engin
  // async signed-url þörf, sem heldur þessu samstillt við render-inn.
  function storageUrl(p){
    if(!p) return '';
    var base = (window.SUPABASE_URL||'').replace(/\/+$/,'');
    if(!base) return '';
    var s = String(p).replace(/^\/+/,'');
    var i = s.indexOf('/'); if(i < 1) return '';
    return base+'/storage/v1/object/public/'+s.slice(0,i)+'/'+s.slice(i+1).split('/').map(encodeURIComponent).join('/');
  }
  // 2026-08-20: Storage FYRST — Drive-hlekkir rotna (skrár færðar/óskráðar til deilingar
  // → „Sorry, the file you have requested does not exist"), storage_path er STÖÐUG opinber
  // slóð sem krefst engrar Google-innskráningar. Sama forgangsröðun og customer.js
  // docViewUrl í Brunahólf (2026-08-07). 'sb:'-forskeytt drive_file_id er storage-vísun,
  // EKKI Drive-auðkenni (sbr. hasFile-vörnina á línu 1114) → aldrei byggja Drive-slóð úr því.
  function docUrl(d){
    if(!d) return '';
    var su = storageUrl(d.storage_path); if(su) return su;
    var did = d.drive_file_id;
    if(did && String(did).indexOf('sb:') !== 0) return driveUrl(did);
    return '';
  }
  var NOW = new Date().getFullYear();

  // Ein færsla úr ársnetinu (handvirkt viðhengi {_att:a} EÐA customer_documents
  // skjal d) → póst-viðhengi ({driveId} eða {url}) fyrir 📧 Senda-gluggann.
  // Drive-skrár fara sem {driveId} (gmail-send sækir þær server-megin).
  async function entryAttachment(x, fallbackName){
    if(!x) return null;
    var getUrl = window.CompanyAttachments && CompanyAttachments.getPublicUrl;
    if(x._att){
      var a=x._att, nm=a.name || fallbackName;
      if(a.path && getUrl){ var u=await CompanyAttachments.getPublicUrl(a.path); if(u) return { filename:nm, url:u }; }
      return null;
    }
    // 23.10.2026: Storage FYRST líka í póstviðhengi (Drive-hlekkir rotna); Drive aðeins þegar ekkert Storage-afrit er til.
    if(x.drive_file_id && !x.storage_path) return { filename: fallbackName, driveId: x.drive_file_id };
    if(x.storage_path){
      // storage_path getur verið bucket-prefixed ('samningar/…' úr customer_documents,
      // t.d. brunakerfis-skýrslur) EÐA bucket-relative. getPublicUrl (patch 111) væntir
      // bucket-relative slóðar í `samningar` og skilar undirritaðri slóð sem gmail-send
      // nær í — klippum forskeytið af ef það er til staðar, föllum á opinbera slóð annars.
      var sp = String(x.storage_path).replace(/^samningar\//, '');
      if(getUrl){ var u2=await CompanyAttachments.getPublicUrl(sp); if(u2) return { filename: fallbackName, url:u2 }; }
      var su=storageUrl(x.storage_path); if(su) return { filename: fallbackName, url:su };
    }
    return null;
  }

  function getCompanyId(){
    var main=document.getElementById('companies-main'); if(!main) return null;
    var el=main.querySelector('[data-co-id]:not(._cat-section):not(._dyg-section):not(._cpr-section)');
    if(el){ var v=el.getAttribute('data-co-id'); if(v&&/^\d+$/.test(v)) return +v; }
    return null;
  }
  function getCompany(coId){ var list=(window.Companies&&Companies.list)||[]; return list.find(function(c){return +c.id===+coId;})||null; }

  var _baseCache={};
  async function baseIdForKt(kt){
    var d=dash(kt); if(!d) return null;
    if(_baseCache[d]!==undefined) return _baseCache[d];
    var sb=SB(); if(!sb) return null;
    // 2026-08-17 (E Fasteignafélag o.fl., 9 raðir): customers_base geymdi kt
    // sumstaðar ÁN bandstriks — .eq á strikuðu myndina fann þá enga tengingu,
    // „Ekki enn tengt grunnskrá" birtist ranglega og skjöl grunnskrárinnar
    // (skýrslur + reikningar) hlóðust ekki. Gögnin voru normalíseruð, en
    // uppflettingin þolir nú BÁÐAR myndir svo nýr innflutningur brjóti ekkert.
    var digits=String(d).replace(/\D/g,'');
    try{ var r=await sb.from('customers_base').select('id').or('kennitala.eq.'+d+',kennitala.eq.'+digits).limit(1);
      var id=(r.data&&r.data[0])?r.data[0].id:null; _baseCache[d]=id; return id; }
    catch(e){ return null; }
  }
  // 29.09.2026 (Agnar: „customer_base_id — það þarf að setja einhvers konar vörn
  // á þetta, þetta er alltaf að gerast" · „baseIdForKt eða þetta").
  //
  // baseIdForKt er ÁGISKUN. Hún gerir `.limit(1)` á kennitölu og velur því af
  // handahófi þegar tvær raðir í customers_base bera sömu kt — og þær eru til:
  // mælt 29.09 voru FJÖGUR félög sem benda á annan grunn en kennitala þeirra
  // skilar (257 Álfaskeið 78, 412 KvikkFix, 512 Suðurvangur 19, 1101 Ask).
  // Þá fer tengingin á rangan grunn og „Tengja" virðist gera ekkert.
  //
  // Félagið sjálft ber rétta svarið í `customer_base_id` — sameining og
  // handvirk leiðrétting skrifa ÞAÐ. Það ræður hér; kennitalan er varaleið
  // fyrir félög sem hafa ekkert gildi (19 talsins, ekkert þeirra í þjónustu).
  // Vörðurinn tools/audit-customer-base.cjs grípur ný frávik.
  async function baseIdFyrirFelag(coId, kt){
    var co = getCompany(coId);
    if (co && co.customer_base_id != null) return +co.customer_base_id;
    var sb = SB();
    if (sb && coId != null) {
      try {
        var r = await sb.from('fyrirtaeki').select('customer_base_id').eq('id', coId).maybeSingle();
        if (r && r.data && r.data.customer_base_id != null) return +r.data.customer_base_id;
      } catch (_) {}
    }
    return kt ? await baseIdForKt(kt) : null;
  }

  var _ktCache={};
  async function ktForCoId(coId){
    if(_ktCache[coId]!==undefined) return _ktCache[coId];
    var sb=SB(); if(!sb) return null;
    try{ var r=await sb.from('fyrirtaeki').select('kennitala').eq('id', coId).maybeSingle();
      var kt=(r.data&&r.data.kennitala)||null; _ktCache[coId]=kt; return kt; }
    catch(e){ return null; }
  }
  // 2026-08-05 (Agnar: "how in the hell can I fix this damn chaos in center" —
  // Miðgarður alone had 15 samningur rows, only 5 real): an earlier cleanup
  // sweep already flags copies via `is_duplicate`, but this card never read
  // that column — every "afrit" kept rendering as if it were a real document.
  // Fetch it here (so it's available to filter); the actual filtering happens
  // PER (year,type) GROUP further down (see dedupBucket) — NOT here, because
  // `is_duplicate` is also (mis)used to flag rows whose Drive link died and
  // needs re-finding ("dauður hlekkur... ÞARF AÐ FINNA AFTUR"), not just true
  // copies. Blindly dropping every flagged row would hide those years
  // entirely (0 left) instead of decluttering them — worse than the mess.
  async function fetchDocs(baseId, coId){
    var sb=SB(); if(!sb||(!baseId&&!coId)) return [];
    var out=[], seen={};
    function add(rows){ (rows||[]).forEach(function(d){ if(d&&d.id!=null&&!seen[d.id]){ seen[d.id]=1; out.push(d); } }); }
    try{
      // 12.10.2026: fyrirspurnirnar tvær (eftir stað og eftir grunnskrá) eru óháðar — ræstar samtímis, raðað saman í
      // SÖMU röð og áður (staðurinn fyrst), svo tvítekningarvörnin (seen) velur sömu röð.
      var _pr=null, _pr2=null;
      if(coId) _pr=Promise.resolve(sb.from('customer_documents').select('id,doc_type,year,drive_file_id,storage_path,invoice_number,amount,doc_date,notes,file_name,fyrirtaeki_id,is_duplicate,dup_of,found_by,vidskiptategund,stolpi_stada,stolpi_skyring').eq('fyrirtaeki_id', coId));
      if(baseId) _pr2=Promise.resolve(sb.from('customer_documents').select('id,doc_type,year,drive_file_id,storage_path,invoice_number,amount,doc_date,notes,file_name,fyrirtaeki_id,is_duplicate,dup_of,found_by,vidskiptategund,stolpi_stada,stolpi_skyring').eq('customer_base_id', baseId));
      if(_pr2) _pr2.catch(function(){});
      if(_pr){ var r=await _pr; add(r.data); }
      if(_pr2){ var r2=await _pr2; add(r2.data); }
    }catch(e){}
    return out;
  }
  // 24.12.2026 (samreikningur 8 staða; reikningur á aðra kennitölu): eitt R-númer er EINN reikningur á spjaldi staðarins.
  // Beri skjal merkt staðnum sama númer víkur óstaðsetta eintakið — annars stóð samreikningurinn tvisvar í Hreyfingum og taldist tvisvar.
  // Reikningur úr pari (_ur_pari) víkur fyrir hvaða eintaki sem er á spjaldinu. Ógilt eintak fellir aldrei gilt. Par sem benti á eintak sem
  // víkur fylgir yfir á það sem stendur (aðeins í minni) — annars yrði fullbúið ár að vali um reikning (óháð rýni 24.12.2026).
  function eittEintakANumer(docs, coId, pairs){
    var stendur={}, vikur={};
    docs.forEach(function(d){
      if(d.doc_type!=='reikningur' || d.is_duplicate || d._ur_pari || isVoidInvoiceDoc(d)) return;
      var k=numKey(d.invoice_number), minn=d.fyrirtaeki_id!=null && +d.fyrirtaeki_id===+coId;
      if(k && (!stendur[k] || (minn && !stendur[k].minn))) stendur[k]={ id:d.id, minn:minn };
    });
    var ut=docs.filter(function(d){
      var s=d.doc_type==='reikningur' && stendur[numKey(d.invoice_number)];
      if(!s || s.id===d.id || !(d._ur_pari || (d.fyrirtaeki_id==null && s.minn))) return true;
      vikur[d.id]=s.id; return false;
    });
    (pairs||[]).forEach(function(p){ if(vikur[p.invoice_doc_id] && (p.fyrirtaeki_id==null || +p.fyrirtaeki_id===+coId)) p.invoice_doc_id=vikur[p.invoice_doc_id]; });
    return ut;
  }
  // Pörin vita um reikning sem hvorki er merktur staðnum né greiðanda hans (reikningurinn fór á aðra kennitölu, eða skjalið liggur
  // á öðrum stað sama félags). Spjaldið sagði „vantar reikning" þótt klárað par benti á hann. Aðeins klárað par ÞESSA staðar telst,
  // og hann kemur aðeins í eyðu (urPariSemFylla).
  function parReikningarSemVantar(docs, pairs, coId){
    var til={}, ut=[]; docs.forEach(function(d){ til[d.id]=1; });
    (pairs||[]).forEach(function(p){
      if(p.status!=='klarad' || p.invoice_doc_id==null || p.fyrirtaeki_id==null || +p.fyrirtaeki_id!==+coId) return;
      if(!til[p.invoice_doc_id] && ut.indexOf(p.invoice_doc_id)<0) ut.push(p.invoice_doc_id);
    });
    return ut;
  }
  // Eigi staðurinn sjálfur EINN gildan, númeraðan reikning sömu þjónustu það ár stendur sá, ekki reikningur parsins. Eigi hann engan, eða
  // fleiri en einn, ræður klárað par. Beri reikningur parsins sama númer og eintak staðarins kemur hann inn svo parið færist yfir á það.
  // Reikningur sem er merktur öðru ári en parið fyllir ekkert: hann lenti á röngu ári og leit þar út fyrir að vera reikningur skoðunar.
  // Kredit er metið á NÚMERIÐ, ekki eintakið: ómerkt aukaeintak af kreditfærðum reikningi er ekki gildur reikningur.
  function urPariSemFylla(sott, docs, pairs, coId){
    var kredit={}; docs.forEach(function(e){
      if(e.doc_type==='reikningur' && /kredit/.test(String(e.stolpi_stada||'')) && e.fyrirtaeki_id!=null && +e.fyrirtaeki_id===+coId){ var k=numKey(e.invoice_number); if(k) kredit[k]=1; }
    });
    return sott.filter(function(d){
      return (pairs||[]).some(function(p){
        if(p.invoice_doc_id!==d.id || p.status!=='klarad' || +p.fyrirtaeki_id!==+coId || +d.year!==+p.year) return false;
        var nr={}; docs.forEach(function(e){
          if(e.doc_type!=='reikningur' || e.is_duplicate || isVoidInvoiceDoc(e) || /kredit/.test(String(e.stolpi_stada||'')) || e.fyrirtaeki_id==null || +e.fyrirtaeki_id!==+coId || +e.year!==+p.year) return;
          if(e.vidskiptategund && e.vidskiptategund!=='ovisst' && p.service_type && e.vidskiptategund!==p.service_type) return;
          var k=numKey(e.invoice_number); if(k && !kredit[k]) nr[k]=1;
        });
        var l=Object.keys(nr);
        return l.length!==1 || l[0]===numKey(d.invoice_number);
      });
    });
  }
  async function fetchParReikninga(ids){
    var sb=SB(); if(!sb||!ids.length) return [];
    try{ var r=await sb.from('customer_documents').select('id,doc_type,year,drive_file_id,storage_path,invoice_number,amount,doc_date,notes,file_name,fyrirtaeki_id,is_duplicate,dup_of,found_by,vidskiptategund,stolpi_stada,stolpi_skyring').in('id', ids).eq('doc_type','reikningur');
      if(r.error) return soknVilla('paraðan reikning', r.error);
      return r.data||[]; }catch(e){ return soknVilla('paraðan reikning', e); }
  }
  // Brunakerfis-skoðanir (doc_type='brunakerfi') eru lyklaðar á fyrirtaeki_id —
  // patch 273 skrifar customer_base_id NULL — svo base-leiðin (fetchDocs) nær þeim
  // EKKI þegar staðurinn er ekki tengdur grunnskrá. Sækjum þær beint eftir
  // fyrirtaeki_id svo brunakerfis-dálkurinn fyllist ALLTAF (líka fyrir ótengda staði).
  async function fetchBrunakerfiDocs(coId){
    var sb=SB(); if(!sb||!coId) return [];
    try{ var r=await sb.from('customer_documents')
        .select('id,doc_type,year,drive_file_id,storage_path,invoice_number,amount,doc_date,notes,file_name,fyrirtaeki_id,is_duplicate,found_by,vidskiptategund,stolpi_stada,stolpi_skyring')
        .eq('fyrirtaeki_id', coId).eq('doc_type','brunakerfi');
      return r.data||[]; }catch(e){ return soknVilla('brunakerfisskjöl', e); }
  }
  // ── 🍳 Slökkvikerfis skoðun — þriðji þjónustuflokkurinn (21.09.2026, 385/386) ──
  // Spjaldið birtist AÐEINS hjá fyrirtækjum sem eiga röð í `slokkvikerfi` (eða eiga þegar skýrslu):
  // hin ~600 fá ekkert tómt þriðja box. Skýrslurnar eru customer_documents doc_type='slokkvikerfi'
  // með customer_base_id NULL, svo þær eru sóttar beint eftir fyrirtaeki_id (sama og brunakerfið).
  async function fetchSlokkvikerfi(coId){
    var sb=SB(); if(!sb||!coId) return { kerfi:0, docs:[] };
    try{
      // 12.10.2026: óháðar — ræstar samtímis (áður hvor á eftir annarri).
      var _kP=Promise.resolve(sb.from('slokkvikerfi').select('id').eq('fyrirtaeki_id', coId));
      var _dP=Promise.resolve(sb.from('customer_documents')
        .select('id,doc_type,year,drive_file_id,storage_path,invoice_number,amount,doc_date,notes,file_name,fyrirtaeki_id,is_duplicate,found_by,vidskiptategund,stolpi_stada,stolpi_skyring')
        .eq('fyrirtaeki_id', coId).eq('doc_type','slokkvikerfi'));
      _dP.catch(function(){});
      var k=await _kP;
      var d=await _dP;
      if((k&&k.error)||(d&&d.error)) throw ((k&&k.error)||(d&&d.error));
      return { kerfi:((k&&k.data)||[]).length, docs:(d&&d.data)||[] };
    }catch(e){ soknVilla('slökkvikerfisskjöl', e); return { kerfi:0, docs:[] }; }
  }
  // Fjarlægja is_duplicate=true færslur úr EINUM (ár,þjónusta) hóp — EN AÐEINS
  // ef a.m.k. ein ómerkt (eða handvirkt viðhengi, sem ber aldrei þetta flagg)
  // stendur eftir. Annars stæði árið eftir með EKKERT í staðinn fyrir "óreiðu"
  // — sýnilegt-en-brotið er skárra en að láta líta út fyrir að skoðun vanti.
  function dedupBucket(arr){
    if(!arr || arr.length<2) return arr||[];
    var hasReal = arr.some(function(x){ return x._att || !x.is_duplicate; });
    if(!hasReal) return arr;
    return arr.filter(function(x){ return x._att || !x.is_duplicate; });
  }
  // 2026-08-07 (Agnar, Þangbakki 8-10): afturkallaðar Payday-krófur voru sjálf-
  // skráðar í customer_documents sem doc_type='reikningur' — CANCELLED (+X) OG
  // kredit-tvíburinn CREDIT (−X) sem núllar hana. Þær eru EKKI raunverulegir
  // reikningar (net-núll, ekkert PDF) en fylltu reiknings-lista ársins svo
  // „1 skýrsla + 1 reikningur" varð „1 + 3" → sjálf-tenging neitaði (þarf nákvæmlega
  // einn) og handvirki „hvaða reikningur?" veljarinn birtist í stað þess að
  // nýi reikningurinn tengdist sjálfkrafa. Sleppum þeim úr reiknings-kandidötunum
  // (líka úr chippunum — afturkallaður reikningur á ekki að sýnast sem útgefinn).
  // Aðeins doc-raðir (viðhengi/sölu-raðir bera ekki þessa Payday-status-notu).
  function isVoidInvoiceDoc(d){
    if(!d || d._att || d._fromSolur) return false;
    return /\((?:CANCELLED|CREDIT|AFTURK|KREDIT)\)/i.test(String(d.notes||''));
  }
  // samn er {src:'doc',d:...}/{src:'att',a:...} umbúðir, ekki hráar raðir —
  // sama regla, bara sótt gegnum s.d.is_duplicate (viðhengi bera aldrei flaggið).
  function dedupSamn(arr){
    if(!arr || arr.length<2) return arr||[];
    var isDup=function(s){ return s.src==='doc' && s.d && s.d.is_duplicate; };
    var hasReal = arr.some(function(s){ return !isDup(s); });
    if(!hasReal) return arr;
    return arr.filter(function(s){ return !isDup(s); });
  }
  // Payday-kröfur kúnnans (eftir kt) úr speglinum payday_invoices_slokk. Margar
  // krófur eru stofnaðar BEINT í Payday (bókari/mánaðaruppgjör) og eiga hvorki
  // solur-röð né reiknings-PDF í Drive → sáust í Kröfu yfirliti en EKKI á
  // fyrirtækja-prófílnum. Þær eru fyrirtækja-víðar (einn kt, ekki per starfsstöð)
  // svo þær birtast á öllum stöðum kt-sins, eins og reikningar/samningar.
  function fmtKrLoc(n){ try{ return (window.fmtKr?window.fmtKr(n):String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g,'.')); }catch(e){ return String(n); } }
  async function fetchPayday(kt){
    var sb=SB(); var d=dash(kt), dd=digits(kt); if(!sb||dd.length<10||dd==='9999999999') return [];
    try{
      var r=await sb.from('payday_invoices_slokk')
        .select('payday_id,number,amount_total,created_date,due_date,paid_date,status,reference')
        .or('kt.eq.'+d+',kt.eq.'+dd).limit(400);
      return r.data||[];
    }catch(e){ return soknVilla('Payday-kröfur', e); }
  }
  // ── document_pairs (Brunahólf's skýrsla<->reikningur bundle table) ─────────
  // 2026-08-05 (ósk Agnars: „auto generated bundle... but I want to create
  // bundle for other companies, that claude have difficulties connecting").
  // Read+write directly via the shared Supabase client — same project/anon
  // grants patch 253's "📦 Pör" band already uses, no new endpoint needed.
  // service_type is 'uttekt' (slökkvitæki) | 'brunakerfi' — NOT the app's own
  // doc_type spelling, see sql/2026-08-05_document_pairs.sql in Brunahólf.
  /* ── TRÍÓIÐ ───────────────────────────────────────────────────────────────
     Agnar 01.09.2026: „mátt kannski breyta trigger af Græna ljósinu á
     árstölunni í það að það sé staðfest tríó."

     Grænt þýddi áður að TVÖ SKJÖL væru til (skýrsla + reikningur það ár). Það
     segir ekkert um hvort TÖLURNAR stemmi — hús gat borið skýrslu og reikning
     og samt haft ranga tækjatölu á spjaldinu.

     Nú er sterkasta græna ástandið staðfest tríó: `uttaeki`-fjöldi = tækjatalan
     sem tæknimaðurinn taldi upp í skýrsluna (arsskodun_report_facts).

     MÆLT ÁÐUR EN ÞESSU VAR BREYTT (01.09.2026): 356 ár eru græn í dag. Krefðist
     grænt tríós misstu 39 það — en aðeins 12 af RÉTTRI ástæðu (tölurnar
     stangast á). Hin 27 hafa engin tríó-gögn, og að refsa fyrir gagnaleysi er
     ekki það sama og að finna villu. Þess vegna þrjú ástönd, ekki tvö:
       staðfest tríó   → grænt með ✓ (sterkast)
       skjöl, engin tríó-gögn → grænt eins og áður, ómerkt
       skjöl EN tölur stangast á → EKKI grænt, gult með ⚠

     Skýrslutalan er ein per fyrirtæki (report_year), svo tríóið gildir um EITT
     ár. Önnur ár halda fyrri hegðun óbreyttri. */
  async function fetchTrio(coId){
    try{
      var sb=SB(); if(!sb) return null;
      /* LES SÍÐUSTU STAÐFESTINGU — reiknar ekki.
         Agnar 01.09.2026: „ef ég er að hoppa á milli fyrirtækja þá getur þetta
         truflað og er óþarfi að checka tugi skipta á dag."
         Fyrri útgáfa taldi tækin og las skýrslutöluna í hvert sinn sem spjald
         opnaðist. Það er sama talan reiknuð aftur og aftur, og hún breytist
         ekki milli þess sem einhver skráir tæki.
         Nú er ÞETTA ein indexuð röð úr trio_saga — það sem síðasta heildar-
         keyrsla staðfesti. Það er líka réttara: græna ljósið sýnir DAGSETTA
         staðfestingu, ekki ferska ágiskun. Heildarkeyrslan er /api/trio?skra=1,
         ræst af mælaborðinu. */
      var r=await sb.from('trio_saga')
        .select('profill,skyrsla,dags')
        .eq('fyrirtaeki_id', coId).order('dags',{ascending:false}).limit(1).maybeSingle();
      if(r.error || !r.data || r.data.skyrsla==null || r.data.profill==null) return null;
      // Árið kemur úr skýrslutölunni sjálfri; það er geymt í report_facts, svo
      // við lesum það aðeins þegar staðfesting er til (ein létt fyrirspurn).
      var f=await sb.from('arsskodun_report_facts').select('report_year')
        .eq('fyrirtaeki_id', coId).maybeSingle();
      if(f.error || !f.data) return null;
      return { ar:+f.data.report_year, skyrsla:+r.data.skyrsla, profill:+r.data.profill,
               stadfest: r.data.dags };
    }catch(e){ return soknVilla('tríó-staðfestingu', e) && null; }
  }
  async function fetchPairs(baseId){
    var sb=SB(); if(!sb||!baseId) return [];
    try{ var r=await sb.from('document_pairs').select('id,year,service_type,report_doc_id,invoice_doc_id,solur_id,status,matched_by,fyrirtaeki_id').eq('customer_base_id', baseId);
      return r.data||[]; }catch(e){ return soknVilla('pörun (document_pairs)', e); }
  }
  // 2026-08-10: the real unique index (Brunahólf, 2026-08-09) is
  // (customer_base_id, year, service_type, COALESCE(fyrirtaeki_id,0)) — an
  // EXPRESSION index. PostgREST's upsert onConflict= only matches a plain
  // column-list constraint, never an expression, so the old
  // onConflict:'customer_base_id,year,service_type' upsert here always threw
  // "no unique or exclusion constraint matching ON CONFLICT" — silently
  // swallowed by the catch below, so "🔗 Tengja" looked like it worked (button
  // flashed "Vista…") but the row never saved and the picker reset to
  // unselected on the next render. Select-then-insert/update sidesteps the
  // expression-index limitation entirely. fyrirtaekiId scopes the pair to
  // THIS location (fyrirtaeki.id) so multi-site customers (e.g. Heimaleiga)
  // don't collide onto one shared row — see brunaholf CLAUDE.md 2026-08-09.
  async function savePair(baseId, year, serviceType, fyrirtaekiId, patch){
    var sb=SB(); if(!sb||!baseId) return;
    try{
      var q = sb.from('document_pairs').select('id').eq('customer_base_id', baseId).eq('year', +year).eq('service_type', serviceType);
      q = (fyrirtaekiId!=null) ? q.eq('fyrirtaeki_id', fyrirtaekiId) : q.is('fyrirtaeki_id', null);
      var existing = await q.maybeSingle();
      // 18.09.2026 — TVÆR þagnir á sama stað, báðar alvarlegar:
      // 1) .maybeSingle() kastar ekki. Brostin uppfletting skilaði `data:null`
      //    sem las NÁKVÆMLEGA eins og „ekkert par er til fyrir þetta ár" — og
      //    næsta lína bjó þá til NÝTT par í stað þess að uppfæra það sem fyrir
      //    var. (maybeSingle skilar líka villu þegar raðirnar eru fleiri en ein,
      //    þ.e. einmitt þegar tvítak er þegar orðið — sjálfnærandi hringur.)
      // 2) Hvorki update né insert var lesið, svo fallið skilaði `true` þótt
      //    skrifið hefði verið hafnað (einkvæmnisvísirinn er EXPRESSION-vísir og
      //    hafnar tvítaki með villu í .error, ekki kasti). Handvirka leiðin í
      //    „🔗 Tengja" á línu ~1624 athugar skilagildið og segir „Tenging
      //    vistaðist ekki" — sú aðvörun gat aldrei birst. Takkinn fullyrti því
      //    alltaf að tengingin væri komin, og pörunin ræður `klarad` (Úttektarplan,
      //    „gleymt að rukka"). Nákvæmlega sama einkenni og lýst er hér að ofan
      //    frá 2026-08-10 — það var lagað, en þögnin var eftir.
      if(existing && existing.error) throw existing.error;
      var row = Object.assign({
        customer_base_id: baseId, year: +year, service_type: serviceType,
        fyrirtaeki_id: (fyrirtaekiId!=null?fyrirtaekiId:null), updated_at: new Date().toISOString(),
      }, patch);
      var w = (existing && existing.data && existing.data.id)
        ? await sb.from('document_pairs').update(row).eq('id', existing.data.id)
        : await sb.from('document_pairs').insert(row);
      if(w && w.error) throw w.error;
      return true;
    }catch(e){ console.warn('[savePair]', e); return false; } // auto-path is best-effort; manual path checks this
  }
  // 23.11.2026 — SJÁLFVIRKA pörunin (autoSave) skrifaði par undir GAMLA greiðandanum þegar vafrinn hélt gömlu spjaldaröðinni eftir kt-breytingu:
  // par 1742 (2025) varð til undir base 327 þótt allt hefði færst á 1295 (tvítak ofan á par 775). Aðeins sjálfvirka leiðin spyr nú grunninn um
  // ferska stöðu staðarins; handvirk „🔗 Tengja“ er óbreytt (ALLTAF LEYFA VISTUN). Vitum við ekki svarið (villa, enginn greiðandi) er leyft — eins og áður.
  async function baseErFersk(baseId, coId){
    var sb=SB(); if(!sb||!baseId||coId==null) return true;
    try{
      var r=await sb.from('fyrirtaeki').select('customer_base_id').eq('id', coId).maybeSingle();
      if(!r || r.error || !r.data || r.data.customer_base_id==null) return true;
      return +r.data.customer_base_id===+baseId;
    }catch(e){ return true; }
  }

  function pdYear(p){ var s=String(p.created_date||p.due_date||''); var m=s.match(/(20[0-9]{2})/); return m?parseInt(m[1],10):null; }
  function pdChip(p){
    var lab='PD '+(p.number||p.payday_id||'');
    var amt=(p.amount_total!=null&&p.amount_total!=='')?(' · '+fmtKrLoc(p.amount_total)+' kr'):'';
    var st=p.paid_date?'greitt':(p.status||'ógreitt');
    var due=p.due_date?(' · gjalddagi '+esc(String(p.due_date).slice(0,10))):'';
    return '<span class="sk-doc pd" title="Payday-krafa'+esc(amt)+' · '+esc(st)+due+' (opnast í Payday)">🟣 '+esc(lab)+'</span>';
  }
  // Multi-location support: one kennitala can have several staðir. Split the kt's
  // docs per location by fyrirtaeki_id (precise, Cowork's map) or by matching the
  // doc's filename (notes) to the location heimilisfang (fallback).
  async function siblingsForKt(kt){
    var sb=SB(); if(!sb) return [];
    try{ var r=await sb.from('fyrirtaeki').select('id,nafn,heimilisfang').eq('kennitala', dash(kt)); return r.data||[]; }
    catch(e){ return soknVilla('systkinastaðir', e); }
  }
  function addrKeys(h){
    h=String(h||'');
    var sw=(h.match(/[A-Za-zÁÉÍÓÚÝÆÖÞÐáéíóúýæöþð]{3,}/)||[''])[0];
    var streetStem=sw.toLowerCase().replace(/(ur|inn|num|i|a)$/,'');
    var postcode=(h.match(/\b(\d{3})\b/)||[])[1]||'';
    var cm=h.match(/\d{3}\s+([A-ZÁÉÍÓÚÝÆÖÞÐ][a-záéíóúýæöþð]{3,})/)||h.match(/,\s*([A-ZÁÉÍÓÚÝÆÖÞÐ][a-záéíóúýæöþð]{3,})\s*$/);
    var city=(cm?cm[1]:'').toLowerCase().replace(/(ur|inn|i)$/,'');
    return {streetStem:streetStem, postcode:postcode, city:city};
  }
  function docMatchesLoc(notes, my, all){
    var n=String(notes||'').toLowerCase();
    if(my.streetStem && my.streetStem.length>=4 && n.indexOf(my.streetStem)>=0) return true;
    if(my.postcode){ var pcShared=all.some(function(k){return k!==my && k.postcode===my.postcode && k.streetStem!==my.streetStem;}); if(!pcShared && n.indexOf(my.postcode)>=0) return true; }
    if(my.city && my.city.length>=4){ var cityShared=all.some(function(k){return k!==my && k.city===my.city && k.streetStem!==my.streetStem;}); if(!cityShared && n.indexOf(my.city)>=0) return true; }
    return false;
  }
  async function filterDocsToLocation(docs, kt, coId, sibsKnown){
    var sibs=sibsKnown || await siblingsForKt(kt);   // sama fyrirspurn — render() gefur svarið sem er þegar komið
    if(sibs.length<=1) return docs;
    var keys=sibs.map(function(s){return {id:s.id, k:addrKeys(s.heimilisfang)};});
    var allK=keys.map(function(x){return x.k;});
    var mine=keys.filter(function(x){return +x.id===+coId;})[0];
    if(!mine) return docs;
    return docs.filter(function(d){
      if(d.fyrirtaeki_id!=null) return +d.fyrirtaeki_id===+coId;     // precise map (Cowork)
      // Samningar are still company-wide (one per kt). Reikningar are NOT —
      // untagged invoices used to return true here and painted on every sibling
      // site of a rekstrarfélag. Try address/filename; unmatched stay hidden.
      if(d.doc_type==='samningur') return true;
      if(d.doc_type==='reikningur'){
        var blob=(d.notes||'')+' '+(d.file_name||'');
        var invHit=keys.filter(function(x){return docMatchesLoc(blob, x.k, allK);});
        if(!invHit.length) return false;
        return invHit.some(function(x){return +x.id===+coId;});
      }
      var matched=keys.filter(function(x){return docMatchesLoc(d.notes, x.k, allK);});
      if(!matched.length) return false;                              // óvíst → fela, ekki mála á systkini
      return matched.some(function(x){return +x.id===+coId;});
    });
  }

  // ── attachment helpers (company_attachments via patch 111) ────────────────
  function attList(coId){ try{ return (window.CompanyAttachments&&CompanyAttachments.list(coId))||[]; }catch(e){ return []; } }
  function attYear(a){
    if(a.year && a.year!=='0') return String(a.year);
    var m=String(a.name||'').match(/\b(20[2-3][0-9])\b/); return m?m[1]:null;
  }
  // Classify a manual attachment into a slot: 'skyrsla' | 'reikningur' |
  // 'samningur' | 'other'. Explicit kind wins, else sniff the filename.
  // 2026-07-29 (Agnar: „hún kom inn í slökkvitækja 2026 reitinn"): BRUNAKERFIS-
  // skýrslan var líka vistuð sem viðhengi með kind:'skyrsla' (patch 273) — sama
  // tegund og slökkvitækjaskýrslan. customer_documents er aðskilið eftir doc_type
  // hér að neðan, EN viðhengin bera bara `kind`, svo aðskilnaðurinn tapaðist við
  // samruna þeirra og brunaskýrslan fyllti úttektarskýrslu-reit ársins.
  // Nú fær brunakerfið sína eigin tegund. Skrárheitið er notað sem varaleið
  // fyrir viðhengin sem þegar eru vistuð með gamla kind-inu — patch 273 smíðar
  // heitið alltaf sem „… - brunakerfi-skoðunarskýrsla.pdf".
  function attKind(a){
    var nm=String(a.name||'');
    // 06.11.2026 (Agnar: „tilboðið fór í þjónustusamning og er fast þar"): tegund sem NOTANDINN velur (⋯ / „Tegund")
    // vinnur alltaf — áður réð skráarheitið (orðið „samning" gerði tilboð að þjónustusamningi, án útgöngu).
    if(a.kind==='tilbod') return 'tilbod';
    if(a.kind==='annad') return 'other';
    if(a.kind==='brunakerfi') return 'brunakerfi';
    if(/brunakerfi[\s-]*sko(ð|d)unarsk(ý|y)rsl/i.test(nm)) return 'brunakerfi';
    // 21.09.2026: sama gildra og brunakerfið lenti í 29.07 — „slökkvikerfi-skoðunarskýrsla" ber orðið „skoðun".
    if(a.kind==='slokkvikerfi') return 'slokkvikerfi';
    if(/sl(ö|o)kkvikerfi/i.test(nm)) return 'slokkvikerfi';
    if(a.kind==='skyrsla'||a.kind==='reikningur'||a.kind==='samningur') return a.kind;
    if(/samning/i.test(nm)) return 'samningur';
    if(/reikn|r-?\s?\d{3,}/i.test(nm)) return 'reikningur';
    if(/sko(ð|d)un|(ú|u)ttekt|sk(ý|y)rsl/i.test(nm)) return 'skyrsla';
    return 'other';
  }
  function invLabel(s){
    var t=String(s||'').trim(); if(!t) return 'Reikningur';
    if(/^r/i.test(t)) return t.toUpperCase().replace(/\s+/g,'');
    return 'R-'+t.replace(/\s+/g,'');
  }

  // ── chips ─────────────────────────────────────────────────────────────────
  // Wrap a customer_documents chip with a ✕ that removes the (often wrong-named /
  // mis-yeared) entry from the page — deletes the customer_documents row.
  function docWrap(chip, id){
    return '<span class="sk-att-wrap">'+chip+'<button type="button" class="sk-att-x" data-deldoc="'+esc(id)+'" title="Eyða skráningu af síðunni">✕</button></span>';
  }
  // 06.11.2026 (Agnar: „setja delete takka … og haka í hvað þetta er, eins og tilboð"): viðhengi á samningslínunni og í
  // „Önnur viðhengi" fá ✕ (eyða) OG tegundahnapp sem opnar glugga: Tilboð · Þjónustusamningur · Úttektarskýrsla · Reikningur · Annað.
  var KIND_TXT={ tilbod:'Tilboð', samningur:'Samningur', skyrsla:'Skýrsla', brunakerfi:'Brunakerfi', slokkvikerfi:'Slökkvikerfi', reikningur:'Reikningur', other:'Annað' };
  function kindBtn(a){
    var k=attKind(a);
    return '<button type="button" class="sk-att-kind" data-kind-att="'+esc(a.id)+'" title="Hvaða skjal er þetta? Smelltu til að velja: tilboð, samningur, skýrsla, reikningur eða annað">'+esc(KIND_TXT[k]||'Annað')+' ▾</button>';
  }
  function attWrapKind(chip, a){
    return '<span class="sk-att-wrap">'+chip+kindBtn(a)+'<button type="button" class="sk-att-x" data-del="'+esc(a.id)+'" title="Eyða viðhengi">✕</button></span>';
  }
  function openKindDialog(a, done){
    var cur=attKind(a), old=document.getElementById('sk-kind-dlg'); if(old) old.remove();
    var OPTS=[['tilbod','Tilboð'],['samningur','Þjónustusamningur'],['skyrsla','Úttektarskýrsla'],['reikningur','Reikningur'],['annad','Annað']];
    var ov=document.createElement('div'); ov.id='sk-kind-dlg'; ov.className='sk-kind-ov';
    ov.innerHTML='<div class="sk-kind-box" role="dialog" aria-modal="true" aria-label="Hvaða skjal er þetta?"><div class="sk-kind-t">Hvaða skjal er þetta?</div><div class="sk-kind-n">'+esc(a.name||'')+'</div>'+
      OPTS.map(function(o){ var on=(o[0]===cur)||(o[0]==='annad'&&cur==='other'); return '<button type="button" class="sk-kind-o'+(on?' on':'')+'" data-k="'+o[0]+'">'+(on?'✓ ':'')+o[1]+'</button>'; }).join('')+
      '<div class="sk-kind-h">Skýrsla og reikningur raðast á ár eftir ártali í heitinu eða árvalinu á viðhenginu.</div><button type="button" class="sk-kind-c">Hætta við</button></div>';
    function close(){ ov.remove(); document.removeEventListener('keydown',onKey,true); }
    function onKey(e){ if(e.key==='Escape'){ e.preventDefault(); close(); } }
    ov.addEventListener('click',function(e){
      if(e.target===ov || e.target.closest('.sk-kind-c')){ close(); return; }
      var b=e.target.closest('.sk-kind-o'); if(!b) return;
      b.disabled=true; close(); done(b.getAttribute('data-k'));
    });
    document.addEventListener('keydown',onKey,true);
    document.body.appendChild(ov);
    var f=ov.querySelector('.sk-kind-o.on')||ov.querySelector('.sk-kind-o'); if(f) f.focus();
  }
  // 2026-08-23 (ósk Agnars): sama og docWrap en með 3-stiga factcheck-checkmarki
  // fremst — AÐEINS á skýrslum og reikningum. dfcMark skilar tómu fyrir skjöl án
  // customer_documents-id (t.d. _fromSolur sölu-reikningar) svo þau fá aðeins ✕.
  // Reikningur úr pari (_ur_pari) er skráður á annan stað eða aðra kennitölu: ✕ hér hefði eytt skráningunni þar og losað pör hans.
  function docWrapFc(chip, id, urPari){
    if(urPari) return '<span class="sk-att-wrap" title="Skráður á annan stað eða aðra kennitölu — hér vegna pörunar við skýrslu ársins">'+dfcMark(id)+chip+'<span class="sk-doc stolpi">úr pari</span></span>';
    return '<span class="sk-att-wrap">'+dfcMark(id)+chip+'<button type="button" class="sk-att-x" data-deldoc="'+esc(id)+'" title="Eyða skráningu af síðunni">✕</button></span>';
  }
  // 2026-06-24: same ✕ for MANUAL / auto-saved attachments (company_attachments)
  // so the úttektarskýrslu/reikninga-reitir geta líka eytt þeim — áður var ✕
  // bara á sjálfvirkt-skráðu customer_documents. data-del → CompanyAttachments.delete.
  function attWrap(chip, id){
    return '<span class="sk-att-wrap">'+chip+'<button type="button" class="sk-att-x" data-del="'+esc(id)+'" title="Eyða viðhengi">✕</button></span>';
  }
  // 2026-06-24: show the report's FILE NAME (from notes, minus the " · kt …"
  // suffix) instead of a generic „Skoðun" — so a wrong-matched report is spotted
  // at a glance and deleted with the ✕, without opening each one.
  // 2026-08-07: `notes` geymir EKKI alltaf skráarheiti. Sumar innsogsleiðir
  // skrifa UPPRUNA sinn þangað — „drive-multitool · 2010 · RESOLVE", „fasi0
  // 2026-07-30: skráð úr samningar-bucket …" — og þá stóð sá texti í chippinu.
  // Það segir ekkert um HVAÐA skýrsla þetta er og eyðilagði einmitt tilganginn
  // hér að ofan: að sjá ranglega tengda skýrslu í fljótu bragði. Mælt á lifandi
  // gögnum: 1.151 af 1.843 skýrslu-röðum (61%) báru slíkan stimpil.
  // 2026-08-17: „uttekt-master" bætt við — Drive-pörunarbakfyllingin 2026-06-06
  // stimplaði 378 raðir hjá 275 fyrirtækjum með „uttekt-master MATCH nn: …" og
  // sá hrástimpill birtist sem skjalanafn (skráarheitið í honum er hvort eð er
  // ótraust skv. skjol.md — auto-renamer skemmdi ~1/3 nafna).
  var STAMP_RE = /^\s*(drive-multitool|doc-index|relink(-docs)?|skjalavarsla|uttekt-upload|uttekt-master|fasi0)\b/i;
  // Heiti samnings-færslu ({src:'doc',d} eða {a}). Á efsta stigi: teikningin OG Senda-smellurinn nota það (28.12.2026).
  function samnLabel(s){
    if(s.src==='doc'){
      // 2026-08-20: kýs raunverulegt Drive-skráarheiti (file_name) fram yfir
      // notes — SÖMU rök og docName(). Áður las þetta notes beint, svo uppruna-
      // stimpillinn („drive-multitool · 2024") stóð sem nafn þótt raunheitið
      // væri þegar til í file_name (259 af 358 samningum). Nú birtist það loksins.
      var fn=String(s.d.file_name||'').trim().replace(/\.(pdf|docx?|jpe?g|png)$/i,'');
      if(fn) return fn;
      var nm=String(s.d.notes||'').replace(/\s*[·•]\s*kt\b.*$/i,'').trim();
      return (nm && !STAMP_RE.test(nm)) ? nm : 'Samningur';
    }
    return String(s.a.name||'Samningur');
  }
  function docName(d){
    // 2026-08-20: raunverulegt Drive-skráarheiti er nú geymt í `file_name`
    // (structured „Fyrirtæki - Heimilisfang - kt - tegund - ár"). Það er ALLTAF
    // rétta nafnið — kýs það fram yfir `notes` (sem bar oft uppruna-stimpil). Sýnir
    // líka heimilisfangið beint í nafninu → augljóst ef samningur á rangt fyrirtæki.
    var fn = String(d.file_name || '').trim().replace(/\.(pdf|docx?|jpe?g|png)$/i, '');
    if (fn) return fn;
    var raw = String(d.notes || '').trim();
    // Uppruna-stimpill er ekki nafn — henda honum og byggja nafn úr gögnunum.
    var nm = STAMP_RE.test(raw) ? '' : raw
      // " · kt 123456-7890" og " · app-útgáfa 2026-07-30" eru viðaukar sem
      // indexarinn hengir aftan á RAUNVERULEGT skráarheiti — nafnið sjálft heldur
      // sér orðrétt (fyrirtæki · heimilisfang · mánuður · ár).
      .replace(/\s*[·•]\s*kt\b.*$/i, '')
      .replace(/\s*[·•]\s*app-útgáfa\b.*$/i, '')
      .trim();
    if (nm) return nm;
    // Varaleið: kúnnanafn + ár. Mælt: 1.130 af 1.151 stimpil-röðum eiga
    // customer_name og 1.150 eiga year — engin á hvorugt, svo þetta er aldrei tómt.
    var co = String(d.customer_name || '').trim();
    var kind = d.doc_type === 'brunakerfi' ? 'Brunakerfi' : d.doc_type === 'slokkvikerfi' ? 'Slökkvikerfi' : 'Skoðun';
    return [co, kind + (d.year ? (' ' + d.year) : '')].filter(Boolean).join(' — ');
  }
  function repDocChip(d){
    var u=docUrl(d), full=docName(d);
    var disp=full.length>46?full.slice(0,44)+'…':full;
    var ico = d.doc_type==='brunakerfi' ? '🔥' : d.doc_type==='slokkvikerfi' ? '🍳' : '📄';
    // 2026-08-17 (Agnar: „get ekkert opnað"): skjalalausa chippið leit út eins
    // og hlekkur (cursor:pointer á .sk-doc) en gerði ekkert. Nú er það sýnilega
    // dautt (⚠, dauft, strikaður rammi) og smellur útskýrir sig — sýnir söguna
    // úr notes („dauður Drive-hlekkur fjarlægður … ÞARF AÐ FINNA AFTUR").
    var chip = u ? '<a class="sk-doc rep" href="'+esc(u)+'" target="_blank" rel="noopener" title="'+esc(full)+' — opna í Drive">'+ico+' '+esc(disp)+'</a>'
                 : '<span class="sk-doc rep miss" data-misstitle="'+esc(String(d.notes||'').slice(0,500))+'" title="Skjalið er ekki lengur í Drive — þarf að finna frumritið aftur. Smelltu fyrir söguna.">⚠ '+esc(disp)+'</span>';
    return docWrapFc(chip, d.id);
  }
  // 2026-08-17 (regla Agnars: „Kröfuyfirlits-eintakið er truth"): bakfylltu/
  // endursmíðuðu eintökin frá 18.–19.7 (cowork-regen/-payday-backfill/-backfill,
  // claude-code:fasi0) og skjöl með upphæð sem stangast á við söluna eru EKKI
  // frumrit — sölu-reikningurinn gildir. Þau víkja: salan verður aðaleintakið
  // og skjalið sést sem dauft ⚠-merki með skýringu (ekkert eytt).
  var SUSPECT_FOUND = /^(cowork-regen|cowork-payday-backfill|cowork-backfill|claude-code:fasi0)/i;
  // 17.11.2026 (517, Agnar: „ennþá vitlaus kennitala á bölv reikningnum"): kreditfærður reikningur stóð ómerktur við hlið
  // þess nýja og parið hélt honum sem reikningi ársins. Nú: grátt, yfirstrikað, „kreditfært (R-…)" — opnast enn (engu eytt).
  function kreditChip(inner, kredit, idWrap, isAtt, urPari){
    var t='Kreditfærður með '+kredit+' — þetta PDF er EKKI gildandi reikningur.';
    var html='<span class="sk-doc inv kredit" title="'+esc(t)+'">'+inner+' <b>· kreditfært ('+esc(kredit)+')</b></span>';
    return isAtt ? attWrap(html, idWrap) : docWrapFc(html, idWrap, urPari);
  }
  function hlutiMerki(x){
    var h=x && x._kreditHluti; if(!h) return '';
    var t='Kreditað að hluta: '+fmtKrLoc(h.kreditad)+' kr af '+(h.upphaed!=null?fmtKrLoc(h.upphaed)+' kr':'?')+' ('+h.notur.join(', ')+') — reikningurinn gildir fyrir mismuninn.';
    return '<span class="sk-doc stolpi s-kredit" title="'+esc(t)+'">kreditað að hluta −'+esc(fmtKrLoc(h.kreditad))+' kr</span>';
  }
  function invDocChip(d, srcByNum){
    var u=docUrl(d); var lab=invLabel(d.invoice_number);
    if(d && d._kredit){
      var _in = u ? '<a href="'+esc(u)+'" target="_blank" rel="noopener" style="color:inherit;text-decoration:line-through">🧾 '+esc(lab)+'</a>' : '<s>🧾 '+esc(lab)+'</s>';
      return kreditChip(_in, d._kredit, d.id, false, d._ur_pari);
    }
    // Reikninga-tegund (2026-08-22, Agnar): táknið á reikninga-chippi fylgir
    // vidskiptategund — 🧯 slökkvitæki (uttekt) · 🔥 brunakerfi · 🏪 almennt/búð (bud).
    var _teg=(d&&d.vidskiptategund)||(function(){ var k=numKey(d&&d.invoice_number); var e=k?srcByNum[k]:null; return (e&&typeof e==='object')?e.teg:null; })();
    var _ico=_teg==='brunakerfi'?'🔥':_teg==='slokkvikerfi'?'🍳':_teg==='vatnsudakerfi'?'💦':_teg==='stigleidsla'?'🚒':_teg==='neydarlysing'?'💡':_teg==='bud'?'🏪':_teg==='uttekt'?'🧯':'🧾';
    var chip;
    var nk = d.invoice_number ? numKey(d.invoice_number) : '';
    var inSolur = nk && srcByNum && srcByNum[nk];
    if(inSolur){
      var _s = srcByNum[nk];
      var _amtOff = (d.amount != null && _s.samtals != null && Math.abs(+d.amount - _s.samtals) > 2);
      if(_amtOff || SUSPECT_FOUND.test(String(d.found_by||''))){
        var _why = _amtOff
          ? ('upphæð skjalsins (' + d.amount + ' kr) stangast á við söluna (' + _s.samtals + ' kr)')
          : ('bakfyllt/endurgert eintak: ' + String(d.found_by||''));
        return docWrapFc(
          '<button type="button" class="sk-doc inv" data-invopen="'+esc(d.invoice_number)+'" title="Opna reikninginn úr Sölu — Kröfuyfirlits-eintakið gildir">'+_ico+' '+esc(lab)+'</button>' +
          '<span class="sk-doc inv miss" title="⚠ '+esc(_why)+' — sölu-reikningurinn er rétthærri.'+(d._ur_pari?'':' Smelltu á ✕ til að fjarlægja skráninguna.')+'">⚠</span>'+hlutiMerki(d),
          d.id, d._ur_pari);
      }
    }
    if(u){
      chip = '<a class="sk-doc inv" href="'+esc(u)+'" target="_blank" rel="noopener" title="Opna reikning í Drive">'+_ico+' '+esc(lab)+'</a>';
    } else if(inSolur){
      // 2026-07-09: POS-tengdar skráningar („kt-tengt úr Sölu") hafa EKKERT
      // skjal (drive_file_id null) en EIGA sölu-röð → smellur opnar reikninginn
      // beint úr sölunni (solur → SalaInvoice.renderFromSale, sama mót og „Prenta
      // aftur" í Bókhalds yfirliti). AÐEINS gert þegar númerið er raunveruleg
      // sala (2026-07-21, Agnar: „i only want 000419") — Stólpi/eldra-bókhalds
      // færslur án sölu-raðar hafa ekkert að opna og teiknast sem óvirk merki.
      chip = '<button type="button" class="sk-doc inv" data-invopen="'+esc(d.invoice_number)+'" title="Opna reikning úr Sölu">'+_ico+' '+esc(lab)+'</button>';
    } else {
      chip = '<span class="sk-doc inv" title="Skráning úr eldra bókhaldi — ekkert PDF-skjal né sölureikningur í kerfinu">'+_ico+' '+esc(lab)+'</span>';
    }
    chip += stolpiMerki(d) + hlutiMerki(d);
    return docWrapFc(chip, d.id, d._ur_pari);
  }
  // 2026-09-11 (Agnar): reikningar úr Stólpa (tímabil fyrri eigenda) bera stöðu úr Stólpa-bókinni og
  // bankayfirliti 0528-26-006005 — customer_documents.stolpi_stada/stolpi_skyring (sql/2026-09-11_stolpi_bok.sql).
  // „Opinn við yfirtöku" telst greiddur fyrri eigendum (regla Agnars) — aldrei eitthvað til að rukka.
  function stolpiMerki(d){
    var st=d&&d.stolpi_stada; if(!st) return '';
    var txt = st==='greitt' ? '✓ Stólpi' : st==='opid_vid_yfirtoku' ? 'Stólpi · fyrri eig.' : 'Stólpi · kredit';
    return '<span class="sk-doc stolpi s-'+esc(st)+'" title="'+esc(d.stolpi_skyring||'Stólpi')+'">'+txt+'</span>';
  }
  function repAttChip(a){ var nm=String(a.name||'Skoðun'); var disp=nm.length>46?nm.slice(0,44)+'…':nm; return attWrap('<button type="button" class="sk-doc rep" data-att="'+esc(a.id)+'" title="'+esc(nm)+'">📄 '+esc(disp)+'</button>', a.id); }
  function invAttChip(a, kredit, hluti){ var m=String(a.name||'').match(/R-?\s?\d{3,}/i);
    if(hluti && !kredit) return attWrap('<button type="button" class="sk-doc inv" data-att="'+esc(a.id)+'" title="'+esc(a.name)+'">🧾 '+esc(m?invLabel(m[0]):'Reikningur')+'</button>'+hlutiMerki({_kreditHluti:hluti}), a.id);
    if(kredit) return kreditChip('<button type="button" class="sk-doc-in" data-att="'+esc(a.id)+'" title="'+esc(a.name)+'" style="all:unset;cursor:pointer;text-decoration:line-through">🧾 '+esc(m?invLabel(m[0]):'Reikningur')+'</button>', kredit, a.id, true);
    return attWrap('<button type="button" class="sk-doc inv" data-att="'+esc(a.id)+'" title="'+esc(a.name)+'">🧾 '+esc(m?invLabel(m[0]):'Reikningur')+'</button>', a.id); }
  function addChip(kind, year, label){ return '<button type="button" class="sk-doc add" data-pick="1" data-kind="'+esc(kind)+'"'+(year?' data-year="'+esc(year)+'"':'')+'>'+esc(label)+'</button>'; }

  // 2026-08-11 (ósk Agnars — „connections between these buttons is needed and
  // override enabled"): STAÐA EFTIR ÁRI-pillurnar voru DAUÐAR — hreinn skraut-
  // <span> án `data-yr` og án smellhlustara. Þær sýndu sömu stöðu og árs-dálkarnir
  // í listanum en ekkert var hægt að gera við þær, svo rangt grænt ár varð ekki
  // leiðrétt þaðan. Nú bera þær `data-yr` og deila NÁKVÆMLEGA sama fact-check
  // ástandi og árs-hausinn (`.sk-yr`) — tvísmellur hringar
  // ekkert → ✓ staðfest → 🟠 skýrsla vantar → ekkert.
  // 2026-08-17 (ósk Agnars: „Láta þetta verða grænt þegar ég er búinn að gera
  // bæði"): árið verður GRÆNT sjálfkrafa þegar BÆÐI skýrsla og reikningur eru
  // á skrá (sama regla og ✓ FULLBÚIÐ á þjónustukortinu og '_yr both' á
  // listanum). Skjölin eru staðreyndir og tromma því gap/claude-flögg;
  // handvirk staðfesting (glóandi grænt) heldur sínu útliti ofar öllu.
  function pill(y, hasReport, fcStat, note, hasInv, trio){
    var cls=hasReport?'ok':(y===NOW?'now':'none');
    var both=!!(hasReport&&hasInv);
    // Tríóið gildir AÐEINS um árið sem skýrslutalan tilheyrir.
    var trioAr = !!(trio && trio.ar === y);
    var trioOk = trioAr && trio.profill === trio.skyrsla;
    var trioRangt = trioAr && !trioOk;
    if(fcStat==='human') cls+=' done';
    else if(trioOk && both) cls+=' trio';            // sterkasta græna
    else if(trioRangt && both) cls+=' ostemmt';      // skjöl til EN tölur skakkar
    else if(both) cls+=' both';
    else if(fcStat==='claude') cls+=' claude'; else if(fcStat==='gap') cls+=' gap';
    var trioTxt = trioAr ? (' — spjaldið ' + trio.profill + ' tæki, skýrslan ' + trio.skyrsla
      + (trio.stadfest ? ' (staðfest ' + String(trio.stadfest).slice(0,10) + ')' : '')) : '';
    var tip=fcStat==='human'?(y+' — ✓ staðfest handvirkt (grænt) — tvísmelltu fyrir 🟠 „skýrsla vantar"')
      :(trioOk&&both)?(y+' — ✓✓ STAÐFEST TRÍÓ: skýrsla, reikningur OG tækjatalan stemmir'+trioTxt)
      :(trioRangt&&both)?(y+' — ⚠ skýrsla og reikningur á skrá EN tækjatalan stemmir ekki'+trioTxt+' — annað hvort er rangt')
      :both?(y+' — ✓ fullbúið: skýrsla OG reikningur á skrá (engin tækjatala til að staðfesta) — tvísmelltu til að staðfesta handvirkt')
      :fcStat==='claude'?(y+' — 🔵 blátt: úttekt gerð / yfirfarið, skýrsla vantar'+(note?(': '+note):'')+' — tvísmelltu til að hreinsa (sjálfvirk staða)')
      :fcStat==='gap'?(y+' — 🟠 '+(note||'skýrsla vantar')+' — tvísmelltu fyrir 🔵 „úttekt gerð, skýrsla vantar"')
      :(hasReport?(y+' — skýrsla á skrá — tvísmelltu til að yfirtaka handvirkt (grænt → gult → blátt → sjálfvirkt)')
        :(y>NOW?(y+' — næsta ár, ekki komið að skoðun')
        :y===NOW?(y+' — í vinnslu — tvísmelltu til að staðfesta'):(y+' — engin skýrsla — tvísmelltu til að staðfesta')));
    return '<span class="sk-pill '+cls+'" data-yr="'+y+'" title="'+esc(tip)+'">'+String(y).slice(2)+'</span>';
  }

  // 2026-07-14 (ósk Agnars): aðgreina reikninga eftir uppruna á fyrirtækjaprófílnum.
  // Byggt á `solur.source` (uttekt/pos/sott) sem er stimplað á vistunar-stað +
  // bakfært. Náum í num→source fyrir kt kúnnans og flokkum reiknings-chippana.
  function numKey(v){ var mm=String(v==null?'':v).match(/(\d{2,})/); return mm?String(parseInt(mm[1],10)):''; }
  async function fetchSolurSrc(kt){
    var sb=SB(); if(!sb||!kt) return {};
    var d=String(kt).replace(/\D/g,''); if(d.length<7) return {};
    var dash=d.length===10?(d.slice(0,6)+'-'+d.slice(6)):d;
    try{
      var r=await DB.fetchAll(function(from,to){ return sb.from('solur').select('id,num,source,vidskiptategund,samtals,customer_id').or('customer_kt.eq.'+d+',customer_kt.eq.'+dash).order('id').range(from,to); }).then(function(rows){ return { data: rows }; }, function(e){ return { error: e }; });
      if(r.error||!r.data) return {};
      // Pakki 7: vidskiptategund (uttekt/bud/ovisst) er nákvæmari en source —
      // geymum bæði; chipInvSrc lætur tegundina ráða þegar hún er til.
      // 18.12.2026: id líka geymt (ekki bara num) svo flokkur-breyting (sjá wire())
      // geti speglað í SÖMU sölu-röðina með .eq('id', …) — num-samsvörun ein og sér
      // er ónákvæm þegar númeraform skjalsins og sölunnar eru ekki stafrétt eins.
      // 18.12.2026 (leiðrétt eftir ráðgjöf): customer_id líka geymt — fyrirspurnin er
      // EINGÖNGU eftir kt, og systkinastaðir rekstrarfélags deila kt (sjá siblingsForKt).
      // numKey(num) er grófur tölustafadráttur — tvær sölur hjá TVEIMUR systkinastöðum
      // sem deila tölustöfum í num gætu annars lent í sama lykli (síðasta sala vinnur) og
      // wire() myndi þá speglað flokk-breytingu á sölu ANNARS staðar. customer_id borið
      // saman við coId áður en _saleId er treyst (sjá hreyf.map hér fyrir neðan).
      var m={}; r.data.forEach(function(s){ var k=numKey(s.num); if(k) m[k]={ id:s.id, src:s.source||'pos', teg:s.vidskiptategund||null, samtals:(s.samtals!=null?+s.samtals:null), customer_id:(s.customer_id!=null?+s.customer_id:null) }; }); return m;
    }catch(_){ return {}; }
  }
  // Reikningur-sölur kúnnans (greitt_med='reikningur' — sömu og Kröfu yfirlit
  // sýnir) eftir kt. Aðeins þær sem eru tengdar ÞESSUM stað (customer_id===coId)
  // eða kt-víðar án staðar (customer_id tómt) — svo reikningar rekstrarfélags
  // dreifist ekki á alla staði. Tómt við villu.
  async function fetchSolurInvoices(kt, coId, sibsP){
    var sb=SB(); if(!sb||!kt) return [];
    var d=String(kt).replace(/\D/g,''); if(d.length<7) return [];
    var dash=d.length===10?(d.slice(0,6)+'-'+d.slice(6)):d;
    try{
      // 12.10.2026: systkinastaðirnir eru óháðir sölunni — ræstir samtímis (áður beðið eftir sölunni fyrst).
      var _sibsP=sibsP || _byrja(siblingsForKt(kt));   // render() gefur loforðið sem er þegar á leiðinni
      var r=await DB.fetchAll(function(from,to){ return sb.from('solur')
        .select('id,num,samtals,created_at,customer_id,greitt_med,source,vidskiptategund,status')
        .eq('greitt_med','reikningur')
        .or('customer_kt.eq.'+d+',customer_kt.eq.'+dash).order('id').range(from,to); }).then(function(rows){ return { data: rows }; }, function(e){ return { error: e }; });
      if(r.error||!r.data) return [];
      var sibs=await _sibsP;
      var multi=sibs.length>1;
      return r.data.filter(function(s){
        if(String(s.customer_id)===String(coId)) return true;
        if(!s.customer_id && !multi) return true;
        return false;
      });
    }catch(e){ return soknVilla('sölureikningar', e); }
  }
  // Reiknings-chip R-númer → 'afgr' ef solur.source er pos/sott, annars 'uttekt'
  // (sjálfgefið úttekt — prófíllinn er skoðunar-miðaður svo óþekkt skjöl teljast
  // úttekt frekar en að fela þau ranglega undir afgreiðslu).
  function chipInvNum(x){
    if(!x._att && x.invoice_number) return String(x.invoice_number);
    var nm=x._att?String(x._att.name||''):String(x.name||'');
    var mm=nm.match(/R-?\s?0*(\d{3,})/i); return mm?('R-'+mm[1]):'';
  }
  function chipInvSrc(x, srcMap){
    var k=numKey(chipInvNum(x)); var e=k?srcMap[k]:null;
    if(e&&typeof e==='object'){
      // vidskiptategund ræður (Pakki 7): bud → afgreiðsla, uttekt → úttekt;
      // ovisst/óþekkt fellur á gömlu source-regluna.
      if(e.teg==='bud') return 'afgr';
      if(e.teg==='brunakerfi') return 'brunakerfi';
      if(e.teg==='slokkvikerfi') return 'slokkvikerfi';
      if(e.teg==='uttekt') return 'uttekt';
      return (e.src==='pos'||e.src==='sott')?'afgr':'uttekt';
    }
    return (e==='pos'||e==='sott')?'afgr':'uttekt';
  }
  // Reikningur → þjónustukort. doc_type er alltaf 'reikningur' fyrir báðar
  // þjónustur; vidskiptategund ræður. Óþekkt/ovisst → úttektarkortið AÐEINS
  // (ekki bæði, ekki hvorki). Búð birtist á hvorugu skoðunarkortinu.
  // 30.09.2026 (Agnar, R-001009 Akrotiri ehf.): reikningur fyrir brunakerfisúttekt
  // lenti á 🧯-kortinu og skýrslan á 🔥-kortinu, svo „📧 Senda" gat ekki tekið bæði.
  // `vidskiptategund` ræður kortinu, og hún er réttilega 'uttekt' — brunakerfisúttekt
  // ER úttekt og á að teljast með sem slík í 157/187/190. Þess vegna er salan ekki
  // endurmerkt; í staðinn fær PÖRUNIN að segja hvaða þjónustu reikningurinn tilheyrir,
  // því hún er einmitt skýr yfirlýsing um það (document_pairs.service_type).
  //
  // VÖRN: parið má AÐEINS færa reikning INN á sérhæft kort (brunakerfi/slökkvikerfi).
  // 1.486 pör bera 'uttekt', og fengju þau að ráða almennt gæti búðarreikningur
  // dregist inn á úttektarkortið og litað árið grænt. Þess vegna er 'uttekt' úr pari
  // hunsað — það breytir engu sem virkar í dag.
  var _parKind = {};                       // customer_documents.id → 'brunakerfi' | 'slokkvikerfi'
  var _anyPairType = {};                   // customer_documents.id → service_type (allar, líka 'uttekt')
  // 18.12.2026 (Agnar: röngum flokki á Hreyfingar-línu verður að geta breytt —
  // R-107956/R-107080 merkt „Verslun" í stað „Slökkvitæki"): sami listi og
  // invoiceServiceKind() þekkir, í ÚTRASCOPE svo bæði render (hreyf.map) og
  // wire() nái í hann án tvítekningar.
  var HR_TEG = { uttekt:{i:'🧯',t:'Slökkvitæki'}, bud:{i:'🏪',t:'Verslun'},
                 brunakerfi:{i:'🔥',t:'Brunakerfi'}, slokkvikerfi:{i:'🍳',t:'Slökkvikerfi'},
                 vatnsudakerfi:{i:'💦',t:'Úðaslökkvikerfi'}, stigleidsla:{i:'🚒',t:'Stigleiðsla'}, neydarlysing:{i:'💡',t:'Neyðarlýsing'} };
  function invoiceServiceKind(d, srcByNum){
    var pk = d && d.id != null ? _parKind[String(d.id)] : null;
    if (pk === 'brunakerfi' || pk === 'slokkvikerfi') return pk;
    var t=String(d && d.vidskiptategund || '').toLowerCase();
    if(t==='brunakerfi'||t==='bud'||t==='uttekt'||t==='slokkvikerfi'||t==='vatnsudakerfi'||t==='stigleidsla'||t==='neydarlysing') return t;
    var k=numKey(d && (d.invoice_number || chipInvNum(d)));
    var e=k && srcByNum && srcByNum[k];
    if(e && typeof e==='object'){
      var et=String(e.teg||'').toLowerCase();
      if(et==='brunakerfi'||et==='bud'||et==='uttekt'||et==='slokkvikerfi'||et==='vatnsudakerfi'||et==='stigleidsla'||et==='neydarlysing') return et;
    }
    var nm=String((d && d._att && d._att.name) || (d && d.file_name) || (d && d.name) || '');
    if(/brunakerfi/i.test(nm)) return 'brunakerfi';
    if(/sl(ö|o)kkvikerfi/i.test(nm)) return 'slokkvikerfi';
    return 'uttekt';
  }
  function invGroup(tag, col, bg, brd, chips){
    return '<div style="display:flex;align-items:center;flex-wrap:wrap;gap:4px;margin:2px 0">'+
      '<span style="font-size:9px;font-weight:700;color:'+col+';background:'+bg+';border:1px solid '+brd+';border-radius:99px;padding:1px 6px;white-space:nowrap">'+tag+'</span>'+chips+'</div>';
  }
  // Opna reikninginn í INNBYGGÐU yfirlagi (iframe) í stað window.open. Á síma
  // opnaði window.open reikninginn í sömu flipa-sögu → „til baka" fór ÚT úr
  // appinu (Agnar 2026-07-21). Yfirlagið hefur eigin ✕ Loka + 🖨 Prenta og
  // snertir enga vafra-sögu. Fest á <body> (utan .view) svo patch 245 skinnið
  // hreyfi það ekki. renderInto fær iframe.contentWindow (SalaInvoice skrifar
  // í .document — sama og window).
  // 2026-08-18: opna reikning BEINT úr sölu-röðinni (solur → SalaInvoice.
  // renderFromSale, sama mót og „Prenta aftur"). Notað af BÆÐI 🧾-chippinu
  // (data-invopen) OG 👁-skoða-takkanum í „hvaða reikningur?"-veljaranum svo
  // reikningur án PDF opnist alltaf án þess að fara á Sölu-síðuna og leita.
  // 17.11.2026 (Agnar, skjámynd af hótelstað: „Gat ekki opnað reikninginn: salan R-10… fannst ekki í Sölu"):
  // reikningur sem er EKKI í Sölu er úr Stólpa (gamla kerfið, fyrri eigandi — R-10xxxx) eða skráður beint í skjalasafnið.
  // Þá er opnað það sem smellt var á: PDF-ið eftir reikningsnúmeri úr skjalasafninu (customer_documents — sama heimild og
  // „KOMIN"-línan), og finnist ekkert PDF er sagt hvaðan reikningurinn er og hvað er skráð um hann — ekki „fannst ekki í Sölu".
  var erStolpaNr = function(num){ var m=/^R-?0*(\d+)$/i.exec(String(num||'').trim()); return !!(m && +m[1] >= 100000); };
  async function openInvAnnad(num, coId, d){
    var sb=SB(), rows=[];
    try{
      var r=await sb.from('customer_documents').select('id,invoice_number,storage_path,drive_file_id,amount,doc_date,year,notes,stolpi_stada,stolpi_skyring,vidskiptategund,is_duplicate').eq('invoice_number', num);
      rows=(r&&r.data)||[];
    }catch(_){}
    // Rýni 17.11: frumrit (ekki is_duplicate) gengur fyrir afriti.
    var medPdf=rows.filter(function(x){ return !!docUrl(x) && !x.is_duplicate; })[0] || rows.filter(function(x){ return !!docUrl(x); })[0];
    if(medPdf){ window.open(docUrl(medPdf), '_blank', 'noopener'); return 'pdf'; }
    var x=d||rows.filter(function(r){ return !r.is_duplicate; })[0]||rows[0]||null;
    var stolpi=erStolpaNr(num) || /st[óo]lp/i.test(String((x&&x.notes)||'')) || !!(x&&x.stolpi_stada);
    var bitar=[];
    var _dm=/^(\d{4})-(\d{2})-(\d{2})/.exec(String((x&&x.doc_date)||''));
    if(_dm) bitar.push(_dm[3]+'.'+_dm[2]+'.'+_dm[1]); else if(x && x.year) bitar.push(String(x.year));
    if(x && x.amount!=null && x.amount!=='') bitar.push(fmtKrLoc(+x.amount)+' kr');
    if(x && x.vidskiptategund) bitar.push(String(x.vidskiptategund));
    if(x && x.stolpi_skyring) bitar.push(String(x.stolpi_skyring)); else if(x && x.stolpi_stada) bitar.push('Stólpi: '+String(x.stolpi_stada));
    var msg = stolpi
      ? 'Reikningur '+num+' er úr Stólpa (gamla kerfinu, fyrri eigandi) — PDF fannst ekki í skjalasafninu.'
      : 'Reikningur '+num+' er hvorki í Sölu né með PDF í skjalasafninu.';
    if(bitar.length) msg += '\n\nSkráð: '+bitar.join(' · ');
    if(x && x.notes) msg += '\n'+String(x.notes).slice(0,400);
    if(stolpi) msg += '\n\nUpphæð og dagsetning koma úr Stólpa-bókinni; frumritið er hjá fyrri eiganda eða í Stólpa.';
    alert(msg);
    return stolpi ? 'stolpi' : 'ekkert';
  }
  async function openInvFromSale(num, coId, d){
    try{
      var sb=SB(); if(!sb) throw new Error('engin gagnatenging');
      var rs=await sb.from('solur').select('*').eq('num', num).limit(1);
      var sale=rs&&rs.data&&rs.data[0];
      if(!sale) return await openInvAnnad(num, coId, d);
      if(!(window.SalaInvoice&&SalaInvoice.renderFromSale)) throw new Error('reikningsmótið er ekki tiltækt');
      var co=getCompany(coId);
      openInvoiceOverlay(num, function(iwin){
        SalaInvoice.renderFromSale(iwin, sale, {
          kennitala: (co&&co.kennitala)||sale.customer_kt||'',
          heimilisfang: (co&&co.heimilisfang)||''
        });
      });
    }catch(err){
      alert('Gat ekki opnað reikninginn: '+(err&&err.message||err));
    }
  }
  function openInvoiceOverlay(title, renderInto){
    var prev=document.getElementById('_sk-inv-ov'); if(prev){ try{prev.remove();}catch(_){} }
    var ov=document.createElement('div');
    ov.id='_sk-inv-ov';
    ov.style.cssText='position:fixed;inset:0;z-index:2147482000;background:rgba(15,23,42,.6);display:flex;flex-direction:column';
    var bar=document.createElement('div');
    bar.style.cssText='flex:0 0 auto;display:flex;justify-content:space-between;align-items:center;gap:8px;padding:10px 14px;background:#0f172a;color:#fff';
    bar.innerHTML='<b style="font-size:15px">Reikningur '+esc(title||'')+'</b>';
    var btns=document.createElement('div'); btns.style.cssText='display:flex;gap:8px';
    var pr=document.createElement('button'); pr.type='button'; pr.textContent='🖨 Prenta';
    pr.style.cssText='padding:9px 16px;background:#166534;color:#fff;border:none;border-radius:9px;font-size:15px;cursor:pointer';
    var cl=document.createElement('button'); cl.type='button'; cl.textContent='✕ Loka';
    cl.style.cssText='padding:9px 16px;background:#334155;color:#fff;border:none;border-radius:9px;font-size:15px;cursor:pointer';
    btns.appendChild(pr); btns.appendChild(cl); bar.appendChild(btns);
    var frame=document.createElement('iframe');
    frame.style.cssText='flex:1 1 auto;width:100%;border:0;background:#fff';
    ov.appendChild(bar); ov.appendChild(frame);
    document.body.appendChild(ov);
    function close(){ try{ov.remove();}catch(_){} document.removeEventListener('keydown',onKey); }
    function onKey(ev){ if(ev.key==='Escape') close(); }
    cl.onclick=close;
    ov.addEventListener('click',function(ev){ if(ev.target===ov) close(); });
    document.addEventListener('keydown',onKey);
    var iwin=frame.contentWindow;
    try{ renderInto(iwin); }catch(err){ close(); alert('Villa við að teikna reikning: '+(err&&err.message||err)); return; }
    pr.onclick=function(){ try{ iwin.focus(); iwin.print(); }catch(_){ try{ window.print(); }catch(__){} } };
  }

  // ── Fact-check per (fyrirtæki, ár) — TVÖ STIG ───────────────────────────────
  // Geymt í Supabase-töflunni `year_factcheck` (co_id,year,status,note) svo bæði
  // Claude (skrifar 'claude' = BLÁR forskoðaður) OG skrifstofan (tvísmellir →
  // 'human' = GLÓANDI GRÆNN staðfestur) deili sama ástandi milli tækja.
  //   • 'claude' = Claude yfirfór, lítur rétt út → bíður mannlegrar staðfestingar
  //   • 'human'  = skrifstofan tvítékkaði og staðfesti
  // Patch 187 (listinn) les sömu töflu og sýnir bláan/grænan depil.
  var _fc = {};              // co_id → { year(str) → {status, note} }
  var _fcFail = {};          // co_id → true þegar lesturinn brást (staðan er ÓÞEKKT, ekki tóm)
  function fcStatus(coId,y){ var m=_fc[String(coId)]; var r=m&&m[String(y)]; return r?r.status:null; }
  function fcNote(coId,y){ var m=_fc[String(coId)]; var r=m&&m[String(y)]; return (r&&r.note)||''; }
  async function fcLoad(coId){
    var sb=SB(); if(!sb||!coId){ _fc[String(coId)]={}; return; }
    delete _fcFail[String(coId)];
    // 18.09.2026: .select() kastar ekki. Brygðist fyrirspurnin varð `_fc` TÓMT og
    // hvert ár leit út fyrir að vera ómerkt — næsti tvísmellur skrifaði þá 'human'
    // (staðfest grænt) yfir 'gap' („skýrsla vantar") og hreinsaði nótuna með.
    // Tvítekning verður ekki til (upsert á co_id,year) en falskt grænt varð til.
    try{ var r=await sb.from('year_factcheck').select('year,status,note').eq('co_id',coId);
      if(r && r.error){ _fcFail[String(coId)]=true; _fc[String(coId)]={}; return; }
      var m={}; (r.data||[]).forEach(function(x){ m[String(x.year)]={status:x.status,note:x.note}; }); _fc[String(coId)]=m;
    }catch(_){ _fcFail[String(coId)]=true; _fc[String(coId)]={}; }
  }
  // 18.09.2026: hvorug þessara las niðurstöðuna (.upsert()/.delete() kasta ekki),
  // svo alert-in hér að neðan gátu ALDREI birst. Verra: staðbundna staðan á
  // línunni á eftir var uppfærð hvort sem skrifið tókst eða ekki og
  // 'attachment-year-changed' sent — reiturinn varð grænn á skjánum á meðan
  // gagnagrunnurinn hélt gömlu stöðunni, og næsta endurhleðsla tók hann til baka
  // þegjandi. Staðbundna breytingin gerist nú AÐEINS eftir staðfest skrif.
  async function fcSet(coId,y,status,note){
    var sb=SB(); if(!sb) return;
    try{ var r=await sb.from('year_factcheck').upsert({co_id:coId, year:+y, status:status, note:(note||null), updated_at:new Date().toISOString()}, {onConflict:'co_id,year'});
      if(r && r.error) throw r.error;
      (_fc[String(coId)]=_fc[String(coId)]||{})[String(y)]={status:status,note:note||''};
      try{ document.dispatchEvent(new Event('attachment-year-changed')); }catch(_){}
    }catch(e){ alert('Merkingin á árinu '+y+' vistaðist EKKI — reiturinn stendur óbreyttur.\n\nReyndu aftur; haldi þetta áfram er tengingin líklega niðri.\n\nVilla: '+(e&&e.message||e)); }
  }
  async function fcClear(coId,y){
    var sb=SB(); if(!sb) return;
    try{ var r=await sb.from('year_factcheck').delete().eq('co_id',coId).eq('year',+y);
      if(r && r.error) throw r.error;
      if(_fc[String(coId)]) delete _fc[String(coId)][String(y)];
      try{ document.dispatchEvent(new Event('attachment-year-changed')); }catch(_){}
    }catch(e){ alert('Ekki tókst að hreinsa merkinguna á árinu '+y+' — hún stendur óbreytt.\n\nReyndu aftur; haldi þetta áfram er tengingin líklega niðri.\n\nVilla: '+(e&&e.message||e)); }
  }
  // Tvísmella hringar nú í FJÓRUM stigum (2026-08-17, Agnar: „double click …
  // to toggle the status. green yellow, blue"). Blátt varð handvirkt aðgengilegt
  // — áður gat aðeins Claude sett 'claude'; nú er það líka handmerkið fyrir
  // „úttekt gerð / yfirfarið en skýrsla vantar":
  //   ekkert → 'human' (✓ grænt) → 'gap' (🟠 gult) → 'claude' (🔵 blátt) → hreinsa
  // SAMI hringur og í árs-dálkum listans (patch 187, sama year_factcheck-tafla)
  // svo yfirskrift héðan breytir reitnum á Fyrirtæki í þjónustu og öfugt.
  async function fcToggle(coId,y){
    // Staðan náðist ekki → við VITUM ekki hvar í hringnum við erum. Að halda áfram
    // héðan skrifar fyrsta þrepið ('human') yfir það sem fyrir er.
    if(_fcFail[String(coId)]){ alert('Árs-staðan náðist ekki úr gagnagrunninum, svo ekki er hægt að breyta henni núna — smellurinn gæti skrifað „staðfest" yfir „skýrsla vantar". Endurhladdu síðuna og reyndu aftur.'); return; }
    var st=fcStatus(coId,y);
    if(st==='human')      await fcSet(coId,y,'gap','Merkt handvirkt: skýrsla vantar');
    else if(st==='gap')   await fcSet(coId,y,'claude','Merkt handvirkt: úttekt gerð — skýrsla vantar');
    else if(st==='claude')await fcClear(coId,y);
    else                  await fcSet(coId,y,'human',null);
  }

  // ── Fact-check per SKJAL (doc_id) — ÞRJÚ STIG (2026-08-23, ósk Agnars) ───────
  // Hliðstæða year_factcheck hér að ofan, en á HVERT skjal (skýrslu/reikning) í
  // stað (fyrirtæki,ár). Geymt í Supabase-töflunni `doc_factcheck`
  // (doc_id bigint PK, status smallint) — RLS slökkt, vafrinn skrifar beint eins
  // og year_factcheck. Hringur (ósk Agnars, orðrétt „grey→blue→green→grey"):
  //   0 grátt (sjálfgefið) → 1 blátt (Claude factcheck) → 2 grænt (staðfest) → 0.
  // Aðeins á skjölum sem eiga customer_documents.id — sölu-reikningar án id
  // (_fromSolur/_saleId) fá ekkert merki (dfcMark skilar tómu).
  var _dfc = {};             // doc_id(str) → status (1|2); vantar => 0 (grátt)
  function dfcStatus(docId){ var v=_dfc[String(docId)]; return v==null?0:+v; }
  function dfcCls(st){ return st===2?'green':st===1?'blue':'grey'; }
  function dfcTip(st){
    return st===2 ? 'Staðfest (grænt) — smelltu til að núllstilla'
         : st===1 ? 'Claude factcheck (blátt) — smelltu til að staðfesta (grænt)'
         : 'Ekki yfirfarið (grátt) — smelltu fyrir Claude factcheck (blátt)';
  }
  // Lítill smellanlegur checkmark fyrir eitt skjal. Tómt ef ekkert customer_
  // documents-id → þau eiga ekkert að merkja (og brotna ekki).
  function dfcMark(docId){
    if(docId==null) return '';
    var s=String(docId); if(s===''||s==='undefined'||s==='null') return '';
    var st=dfcStatus(docId);
    return '<button type="button" class="sk-dfc '+dfcCls(st)+'" data-dfc="'+esc(s)+'" title="'+esc(dfcTip(st))+'">✓</button>';
  }
  // Hlaða stöðu fyrir tiltekin skjala-id (öll skjöl félagsins) — kallað í render
  // rétt á eftir fcLoad(coId). doc_factcheck hefur engan co_id-dálk svo þetta
  // tekur DOCIDS (ekki coId): safnað úr docs+bruDocs sem félagið á.
  async function dfcLoad(docIds){
    var sb=SB(); if(!sb) return;
    var ids=(docIds||[]).filter(function(x){ var s=String(x); return x!=null && s!=='' && s!=='undefined' && s!=='null'; });
    if(!ids.length) return;
    ids.forEach(function(id){ delete _dfc[String(id)]; });  // reset: eytt fact-check (status 0) verði grátt aftur
    try{
      var r=await sb.from('doc_factcheck').select('doc_id,status').in('doc_id', ids);
      (r.data||[]).forEach(function(x){ _dfc[String(x.doc_id)]=x.status; });
    }catch(_){}
  }
  async function dfcSet(docId, status){
    var sb=SB(); if(!sb) return;
    var id=/^\d+$/.test(String(docId))?+docId:docId;
    try{
      var r=await sb.from('doc_factcheck').upsert({doc_id:id, status:status, updated_at:new Date().toISOString()}, {onConflict:'doc_id'});
      if(r && r.error) throw r.error;
      _dfc[String(docId)]=status;
    }catch(e){ alert('Villa við vistun: '+(e.message||e)); }
  }
  async function dfcClear(docId){
    var sb=SB(); if(!sb) return;
    var id=/^\d+$/.test(String(docId))?+docId:docId;
    try{
      var r=await sb.from('doc_factcheck').delete().eq('doc_id', id);
      if(r && r.error) throw r.error;
      delete _dfc[String(docId)];
    }catch(e){ alert('Villa: '+(e.message||e)); }
  }
  // 0→1 (blátt) → 2 (grænt) → 0 (grátt, eytt).
  async function dfcToggle(docId){
    var st=dfcStatus(docId);
    if(st===1)      await dfcSet(docId,2);
    else if(st===2) await dfcClear(docId);
    else            await dfcSet(docId,1);
  }
  // Einu sinni: flytja gömlu AppSettings-grænin (patch #465) yfir í töfluna.
  (function migrateGreens(){
    function run(){
      try{
        if(localStorage.getItem('fc_migrated_v1')) return;
        var sb=SB(); if(!sb){ return; }                    // reynt aftur síðar (næsta onChange)
        var old=(window.AppSettings&&AppSettings.path&&AppSettings.path('year_factcheck'))||{};
        var rows=[]; Object.keys(old).forEach(function(co){ Object.keys(old[co]||{}).forEach(function(yr){ if(old[co][yr]) rows.push({co_id:+co, year:+yr, status:'human'}); }); });
        if(!rows.length){ localStorage.setItem('fc_migrated_v1','1'); return; }
        // 17.09.2026: flaggið „búið" var sett ÁÐUR en upsert-ið keyrði og
        // niðurstaðan var aldrei lesin (.upsert() kastar ekki). Mistækist
        // skrifið töldust grænin flutt og flutningurinn keyrði aldrei aftur —
        // handmerktu grænu reitirnir hefðu horfið endanlega. Nákvæmlega sama
        // villa og lagfærð var 22.08 hér að neðan, einu þrepi neðar.
        // Nú er flaggið sett AÐEINS eftir staðfest skrif; annars er reynt aftur
        // við næsta onChange (upsert er idempotent á co_id,year).
        sb.from('year_factcheck').upsert(rows,{onConflict:'co_id,year'}).then(function(r){
          if(r&&r.error){ console.warn('[199] flutningur grænna mistókst — reynt aftur síðar:', r.error.message||r.error); return; }
          localStorage.setItem('fc_migrated_v1','1');
        },function(e){ console.warn('[199] flutningur grænna mistókst — reynt aftur síðar:', e); });
      // 18.09.2026: þögnin hér er RÉTT. Skrifið sjálft (upsert) segir frá sinni
      // villu í .then-inu hér að ofan; þessi ytri catch nær aðeins til
      // localStorage/AppSettings-lestranna. Bregðist þeir er 'fc_migrated_v1'
      // ALDREI sett, svo flutningurinn er einfaldlega reyndur aftur við næsta
      // onChange (upsert er idempotent) — engin græn merking tapast og ekkert
      // er sagt búið sem er ógert.
      }catch(_){}
    }
    // Keyra EFTIR að AppSettings er hlaðið. Áður keyrði þetta við parse (áður en
    // async-load kláraðist), las {} og merkti sig samt búið => ekkert fluttist
    // (fix 2026-08-22, save-audit S5).
    if(window.AppSettings && AppSettings.isLoaded && AppSettings.isLoaded()) run();
    else if(window.AppSettings && AppSettings.onChange) AppSettings.onChange(run);
    else setTimeout(run, 3000);
  })();

  // ── Skoðunarmánuður (deilt með Fyrirtæki í Þjónustu — 153-arsskodun.js) ────
  // Sama forgangsröð og þar (MÁNAÐAR-FORGANGSREGLA): handvirk yfirskrift >
  // blob-mánuður > skýrslu-mánuður (arsskodun_report_facts) > NÝTT: elsta
  // næsta-skoðun (uttaeki.next_insp) meðal tækja staðarins — fyllir AÐEINS í
  // eyðu þegar hvorugt hinna tveggja er til. Vistun fer í SÖMU
  // arsskodun_customers-blokkina (AppSettings) sem 153-arsskodun.js les, svo
  // Fyrirtæki í Þjónustu sýnir nákvæmlega sama gildi án nokkurrar
  // viðbótarvinnu þar — sjá samsvarandi 4. forgangsþrep bætt við þá skrá.
  var MONTHS_IS=['Janúar','Febrúar','Mars','Apríl','Maí','Júní','Júlí','Ágúst','September','Október','Nóvember','Desember'];
  var MONTHS_IS_SHORT=['Jan','Feb','Mar','Apr','Maí','Jún','Júl','Ágú','Sep','Okt','Nóv','Des'];
  var ARS_KEY='arsskodun_customers';
  var _uttNextCache={};
  // 2026-08-10: baseId-síað upphaflega. 2026-08-23 (Factcheck-átak, borð-entry
  // 2): fært á uttaeki.fyrirtaeki_id (per starfsstöð) svo skoðunarmánuðurinn
  // hér sýni NÁKVÆMLEGA sama gildi og 153-arsskodun.js (sem er líka fært á
  // fyrirtaeki_id). Gamla base-víða leitin blandaði saman systkina-stöðum í
  // fjölstaða-rekstrarfélögum. Tæki með fyrirtaeki_id=null (39, entry 13)
  // detta út — enginn staður erfir þau.
  function monthFromUttaeki(coId){
    if(!coId) return Promise.resolve(null);
    if(_uttNextCache[coId]!==undefined) return Promise.resolve(_uttNextCache[coId]);
    var sb=SB(); if(!sb) return Promise.resolve(null);
    return sb.from('uttaeki').select('next_insp').eq('fyrirtaeki_id',coId).not('status','in','(urelt,onytt)')
      .not('next_insp','is',null).order('next_insp',{ascending:true}).limit(1)
      .then(function(r){
        var d=(r.data&&r.data[0]&&r.data[0].next_insp)||null;
        var out=null;
        if(d){ var mm=+String(d).slice(5,7); if(mm>=1&&mm<=12) out={month:mm,date:d}; }
        _uttNextCache[coId]=out; return out;
      }, function(){ _uttNextCache[coId]=null; return null; });
  }
  async function loadInspectMonth(coId, baseId){
    // 29.11.2026 EIN HEIMILD: v_stadur_stada (312 CanonStadur) ræður — sama mánuður og heimild og Ársskoðun (153)
    // og gáttin (v_next_inspection) sýna. Áður las prófíllinn ekki reikningsmánuðinn (v_skodunar_manudur) sem
    // listinn las, svo 166 staðir sýndu sitt hvað eftir síðu. Gamla keðjan hér að neðan stendur aðeins sem varaleið
    // sé viewið tómt eða staðurinn ekki í því.
    // Vír V1 (netvörður 29.11.): blobbið í VAFRANUM er ferskara en 60 s skyndiminni 312 — handvirkt val og „hreinsa" ráða strax.
    // Canon ræður því aðeins skýrslu-/reikningsmánuði; blob-heimild úr canon er aðeins notuð sé AppSettings ekki hlaðið.
    var blob=(window.AppSettings&&AppSettings.path&&AppSettings.path(ARS_KEY))||{};
    var blobLoaded=!!(window.AppSettings&&AppSettings.isLoaded&&AppSettings.isLoaded());
    try{
      if(window.CanonStadur && CanonStadur.ready){
        var bm0=+((blob[String(coId)]||{}).inspect_month)||0;
        if(!(bm0>=1&&bm0<=12)){
          await CanonStadur.ready();
          var cs=CanonStadur.rowOf(coId);
          if(cs){
            var cm=+cs.manudur||0, h=cs.manudur_heimild||null;
            var treysta = h==='skyrsla' || h==='reikningur' || (!blobLoaded && !!h);
            if(cm>=1&&cm<=12 && treysta) return {month:cm, manual:h==='handvirkt', source:(h==='skyrsla'?'report':h), heimild:h};
          }
        }
      }
    }catch(e){}
    var manual=blob[String(coId)]||{};
    var m=+manual.inspect_month||0;
    if(m>=1&&m<=12) return {month:m, manual:!!manual.inspect_month_manual, source:'blob'};
    var sb=SB();
    if(sb){
      try{
        var r=await sb.from('arsskodun_report_facts').select('inspect_month').eq('fyrirtaeki_id',coId)
          .not('inspect_month','is',null).order('report_year',{ascending:false}).limit(1);
        var fm=r.data&&r.data[0]&&+r.data[0].inspect_month;
        if(fm>=1&&fm<=12) return {month:fm, manual:false, source:'report'};
      }catch(e){}
    }
    var derived=await monthFromUttaeki(coId);   // per starfsstöð (fyrirtaeki_id), sbr. 153
    if(derived) return {month:derived.month, manual:false, source:'uttaeki', date:derived.date};
    return null;
  }
  function monthPillHtml(info){
    if(!info) return '<button type="button" class="sk-month-pill empty" data-month-edit="1" title="Enginn skoðunarmánuður skráður — smelltu til að setja">📅 mánuður?</button>';
    var lbl=MONTHS_IS_SHORT[info.month-1];
    var src = info.manual ? 'handvirkt valið' : (info.source==='report' ? 'úr úttektarskýrslu' : info.source==='reikningur' ? 'úr úttektarreikningi' : info.source==='blob' ? 'geymt gildi' : 'reiknað úr næstu skoðun tækja'+(info.date?(' ('+info.date+')'):''));
    return '<button type="button" class="sk-month-pill'+(info.manual?' manual':'')+'" data-month-edit="1" title="'+esc('Skoðunarmánuður — '+src+' — smelltu til að breyta')+'">📅 '+esc(lbl)+'</button>';
  }

  // 25.09.2026 (Agnar: „ég var að útbúa þjónustusamning fyrir norðnorðvestur ehf en hann
  // kemur ekki inn þarna … það vill ekkert bindast við þennan lið").
  // Samningsspjaldið les útfyllt skjöl úr DocTemplates.listFilled(), sem kemur úr
  // AppSettings. Spjaldið var teiknað ÁÐUR en sá listi var kominn frá þjóninum og
  // teiknaðist aldrei aftur — samningurinn stóð því sem VANTAR þótt hann væri til.
  // Mælt 25.09: nafn, kennitala og hök pössuðu öll; það vantaði bara gögnin á
  // teiknistundu. Full endurteikning sýndi hann strax („Í GILDI").
  // Lagfæringin er EIN endurteikning: aðeins þegar listinn var tómur við teikningu og
  // fyllist síðar. Ekki hlustun sem teiknar við hverja stillingabreytingu — það væri
  // endurteikningastormur á síðu sem er þegar viðkvæm fyrir hoppi.
  var _beidSamninga = new WeakSet();
  function _utfyllt() {
    try { return (window.DocTemplates && DocTemplates.listFilled && DocTemplates.listFilled()) || []; }
    catch (_) { return []; }
  }
  function _bidaEftirSamningum(section, coId) {
    if (!section || _beidSamninga.has(section)) return;
    if (_utfyllt().length) return;                       // gögnin þegar komin
    if (!(window.AppSettings && typeof AppSettings.onChange === 'function')) return;
    _beidSamninga.add(section);                          // aðeins einu sinni per spjald
    var buid = false;
    AppSettings.onChange(function () {
      if (buid) return;
      if (!_utfyllt().length) return;                    // enn tómt — bíða áfram
      if (!section.isConnected) { buid = true; return; } // spjaldið farið; ekkert að gera
      buid = true;
      try { render(section, coId); } catch (e) { console.warn('[199] endurteikning eftir samningum', e); }
    });
  }

  async function render(section, coId){
    // Núllað per fyrirtæki — annars bærist bilun frá einu kortinu yfir á næsta.
    _sokn = [];
    /* Tríó-tölurnar fyrir ÞETTA fyrirtæki. null = engin gögn, og þá heldur
       árstalan fyrri hegðun — gagnaleysi má ekki líta út eins og villa.

       RÆST HÉR EN EKKI BEÐIÐ. render() er keðja af sjö fyrirspurnum í röð;
       biðum við hér bættust ~800 ms framan á hvert spjald, á undan „Hleð…".
       Loforðið er látið ganga samhliða hinum og beðið fyrst þar sem talan er
       notuð — þá kostar það ekkert í biðtíma. */
    var _trioP = fetchTrio(coId);
    // 2026-08-18 (Agnar): rafræna krafan fer ALLTAF — rofinn hér stýrir aðeins
    // hvort tölvupóstafrit (reikningur+skýrsla) fylgi. payday_delivery:
    // 'electronic' = póstur AF; annað/tómt = póstur Á (sjálfgefið).
    var _co0=getCompany(coId);
    var _postOff=!!(_co0 && _co0.payday_delivery==='electronic');
    var hdr='<div class="sk-h"><h3>📁 Skjöl &amp; viðhengi</h3>'+
            '<button type="button" class="sk-mailpref" data-co="'+coId+'" data-off="'+(_postOff?'1':'')+'" '+
              'title="Rafræn krafa fer alltaf. Þessi rofi stýrir hvort tölvupóstafrit (reikningur + úttektarskýrsla) fylgi að auki þegar netfang er skráð." '+
              'style="font-size:11.5px;font-weight:700;border:1px solid '+(_postOff?'#fca5a5':'#a7f3d0')+';background:'+(_postOff?'#fef2f2':'#ecfdf5')+';color:'+(_postOff?'#b91c1c':'#065f46')+';border-radius:99px;padding:5px 11px;cursor:pointer">'+
              (_postOff?'📧 Póstafrit: AF':'📧 Póstafrit: Á')+'</button>'+
            '<button type="button" class="sk-add-btn" data-pick="1">+ Viðhengi</button></div>';
    // 29.09.2026 (Agnar: „þá hoppar allt út um allt þegar ég eyði skjali eða
    // uploada"): hver aðgerð tæmdi spjaldið NIÐUR Í eina „Hleð…"-línu og þandi
    // það svo út aftur — spjaldið fer úr ~700 px í ~50 og til baka, tvö umbrot,
    // og allt fyrir neðan kastast til. Á FYRSTU teikningu er „Hleð…" rétt (þá er
    // ekkert að sýna); á endurteikningu á gamla efnið að standa óhreyft þar til
    // það nýja er tilbúið. Sjá [Stöðugt viðmót], reglu 3.
    var _hafdiEfni = !!section.querySelector('.sk-yrwrap');
    if (!_hafdiEfni) section.innerHTML = hdr + '<div style="padding:14px;color:var(--ink3);font-size:13px">Hleð…</div>';

    var co=getCompany(coId);
    var kt = co ? co.kennitala : await ktForCoId(coId);
    // 12.10.2026 (afköst — Agnar: „hvort eitthvað sé að hægja á" prófílunum; skýrslugerðin vinnur í þessu spjaldi):
    // öll köllin hér biðu hvert eftir öðru — 15+ fyrirspurnir í röð, ~300 ms hver. Mælt á Center Hótel: spjaldið
    // birtist 5,6–7,2 s eftir opnun, síðast af öllu á prófílnum. Flest þurfa aðeins kt / coId / baseId og eru ræst
    // SAMTÍMIS; aðeins docs → staðsetningarsía → doc_factcheck er raunveruleg keðja. Sömu föll, sömu niðurstöður,
    // sama röð í notkun (beðið á sama stað og áður). _byrja: höfnun sem er beðið eftir síðar telst ekki ómeðhöndluð.
    var _fcP = _byrja(fcLoad(coId));
    var _baseP = _byrja(baseIdFyrirFelag(coId, kt));
    var _paydayP = _byrja(kt ? fetchPayday(kt) : Promise.resolve([]));
    var _srcP = _byrja(kt ? fetchSolurSrc(kt) : Promise.resolve({}));
    var _sibsP = _byrja(kt ? siblingsForKt(kt) : Promise.resolve([]));
    var _bruP = _byrja(fetchBrunakerfiDocs(coId));
    var _slkP = _byrja(fetchSlokkvikerfi(coId));
    var _solInvP = _byrja(kt ? fetchSolurInvoices(kt, coId, _sibsP) : Promise.resolve([]));
    // fcLoad (year_factcheck) er fyrst lesið í ársmerkjunum hér neðar — beðið þar, ekki hér (mælt 12.10: skjölin biðu
    // annars ~700 ms eftir fyrirspurn sem þau þurfa ekki).
    var baseId = await _baseP;
    var _docsP = _byrja(fetchDocs(baseId, coId));
    var _pairsP = _byrja(baseId ? fetchPairs(baseId) : Promise.resolve([]));
    // Mánuðurinn les handvirkt val úr AppSettings — snemma aðeins ef þær eru komnar (ræsing beint á #company/<id>
    // gæti annars lesið tómt blob og fallið á skýrslutöluna); annars á sama stað og áður.
    var _monthP = (window.AppSettings && AppSettings.isLoaded && AppSettings.isLoaded()) ? _byrja(loadInspectMonth(coId, baseId)) : null;
    var docs = await _docsP;
    // Systkinastaðirnir eru þegar á leiðinni (_sibsP) — sían fær þá í stað þess að senda sömu fyrirspurn aftur
    // (mælt 12.10: önnur fyrirspurn fór út 2,3 s eftir opnun og hélt spjaldinu í biðstöðu).
    var sibs = await _sibsP;
    if(kt) docs = await filterDocsToLocation(docs, kt, coId, sibs);
    var payday = await _paydayP;
    var srcByNum = await _srcP;
    // Pörin sótt HÉR (áður neðar) því kortaflokkun reikninga (pushInvByService) keyrir
    // strax á eftir og þarf að vita hvaða þjónustu parið segir að reikningurinn tilheyri.
    var pairs = await _pairsP;
    var _vantarPar = parReikningarSemVantar(docs, pairs, coId);
    if(_vantarPar.length){
      urPariSemFylla(await fetchParReikninga(_vantarPar), docs, pairs, coId).forEach(function(d){ d._ur_pari=1; docs.push(d); });   // sést á ársspjaldinu; telst ekki í Hreyfingum (samreikningur teldist þá einu sinni á hverjum stað)
    }
    docs = eittEintakANumer(docs, coId, pairs);
    _parKind = {};
    _anyPairType = {};
    pairs.forEach(function(pr){
      if(pr.fyrirtaeki_id!=null && +pr.fyrirtaeki_id!==+coId) return;   // á öðrum stað
      if(pr.invoice_doc_id==null) return;
      var stp = String(pr.service_type||"").toLowerCase();
      // 18.12.2026: ÖLL service_type (líka 'uttekt', hunsað af _parKind hér fyrir ofan)
      // skráð hér — flokkur-breytingin (wire()) þarf að vita af pöruninni til að geta
      // varað/staðfest ÁÐUR en breytt er, því auto_pair_customer_document()-triggerinn
      // losar klarad-par við hvaða vidskiptategund-breytingu sem er, ekki bara b/s.
      if(stp) _anyPairType[String(pr.invoice_doc_id)] = stp;
      if(stp==="brunakerfi"||stp==="slokkvikerfi") _parKind[String(pr.invoice_doc_id)] = stp;
    });
    var paydaySiteSafe = sibs.length <= 1;

    // ── group customer_documents per year/type ──
    // 2026-07-21 (Agnar): brunakerfi (eldvarnakerfi) er ÖNNUR þjónusta en
    // slökkvitæki — sami staður getur haft báðar. Áður lentu þær í SÖMU
    // úttektarskýrslu-dálknum og litu út eins og tvítök/rugl. Nú AÐSKILDAR:
    // repByY = slökkvitæki-úttektir, bruByY = brunakerfi-skoðanir.
    var repByY={}, bruByY={}, slkByY={}, invUtByY={}, invBrByY={}, invSlkByY={}, pdByY={}, samn=[];
    // 03.12.2026 (prófun á lifandi síðu): þjónustukerfin úr vinnuformunum (539 úðakerfi · 543 stigleiðsla) áttu ekkert spjald hér —
    // skýrsla og reikningur voru til en „Staða eftir ári“ sýndi hvorugt. Hvert kerfi fær nú sitt spjald (sama gerð og 🍳:
    // ekkert par vistað, enginn upphleðslutakki). Nýtt kerfi = ein lína hér.
    var KERFI_NY = { vatnsudakerfi:{ label:'Vatnsúðakerfisþjónusta', icon:'💦', flipi:'ud' }, stigleidsla:{ label:'Stigleiðsluþjónusta', icon:'🚒', flipi:'st' }, neydarlysing:{ label:'Neyðarlýsing', icon:'💡', flipi:'ne' } };
    var kerfByY = {}; Object.keys(KERFI_NY).forEach(function(k){ kerfByY[k]={ rep:{}, inv:{} }; });
    // Búðarreikningar detta viljandi út úr báðum þjónustuflokkum
    // (pushInvByService) svo þeir liti ekki árið grænt — en þeir sjást í
    // Hreyfingar-listanum neðst, sem er byggður úr `docs` beint.
    // Payday-kt er fyrirtækja-víð. Á fjölstaða-kt (Center/Pizzan) málaði
    // ótengd PD-krafa árið á ÖLLUM hótelunum. Greiðslustaða per R-númer
    // (paydayStatusFor) er áfram örugg — hún lyklast á þessar staðar reikning.
    if(paydaySiteSafe) payday.forEach(function(p){ var y=pdYear(p); if(y>=2000&&y<=NOW+1) (pdByY[y]=pdByY[y]||[]).push(p); });
    function pushInvByService(d, y){
      var knd=invoiceServiceKind(d, srcByNum);
      // 28.11.2026: úðaslökkvikerfisreikningur (vatnsudakerfi) á hvorki heima á 🧯 né 🔥 — sést í Hreyfingum (byggðar úr docs beint)
      if(knd==='bud') return;
      if(KERFI_NY[knd]){ if(d._void) return;   /* eydd drög (status void) eru ekki reikningur */ var _kb=kerfByY[knd].inv; (_kb[y]=_kb[y]||[]).push(d); return; }   // 03.12.2026: eigin fata — aldrei á 🧯 né 🔥
      if(knd==='brunakerfi') (invBrByY[y]=invBrByY[y]||[]).push(d);
      else if(knd==='slokkvikerfi') (invSlkByY[y]=invSlkByY[y]||[]).push(d);   // aldrei í 🧯 — annars liti árið grænt
      else (invUtByY[y]=invUtByY[y]||[]).push(d);
    }
    docs.forEach(function(d){
      var t=d.doc_type, y=parseInt(d.year,10);
      if(t==='samningur'){ samn.push({src:'doc',d:d,year:y||null}); return; }
      if(!(y>=2000&&y<=NOW+1)) return;
      if(t==='brunakerfi') (bruByY[y]=bruByY[y]||[]).push(d);
      else if(t==='slokkvikerfi') (slkByY[y]=slkByY[y]||[]).push(d);
      else if(KERFI_NY[t]){ if(d.fyrirtaeki_id==null || String(d.fyrirtaeki_id)===String(coId)){ var _kr=kerfByY[t].rep; (_kr[y]=_kr[y]||[]).push(d); } }   // aðeins skýrslur ÞESSA staðar
      else if(t==='uttektarskyrsla') (repByY[y]=repByY[y]||[]).push(d);
      else if(t==='reikningur'){ if(!isVoidInvoiceDoc(d)) pushInvByService(d, y); }
    });

    // ── merge manual attachments (company_attachments) ──
    var atts=attList(coId), other=[];
    atts.forEach(function(a){
      var k=attKind(a), y=parseInt(attYear(a),10);
      if(k==='samningur'){ samn.push({src:'att',a:a,year:y||null}); return; }
      if(k==='other' || k==='tilbod' || !(y>=2000&&y<=NOW+1)){ other.push(a); return; }
      if(k==='brunakerfi') (bruByY[y]=bruByY[y]||[]).push({_att:a});
      else if(k==='slokkvikerfi') (slkByY[y]=slkByY[y]||[]).push({_att:a});
      else if(k==='skyrsla') (repByY[y]=repByY[y]||[]).push({_att:a});
      else if(k==='reikningur'){ if(!a.leyst_af) pushInvByService({_att:a}, y); }   // 17.11.2026 (517): eldra afrit sem nýtt leysti af hólmi er ekki reikningur
    });

    // ── brunakerfis-skoðanir beint eftir fyrirtaeki_id ──
    // Tryggir að brunakerfis-skýrslan lendi í RÉTTUM dálki (🔥) líka þegar
    // staðurinn er ekki tengdur customers_base (þá skilar fetchDocs engu).
    var bruDocs = await _bruP;
    bruDocs.forEach(function(d){
      var y=parseInt(d.year,10); if(!(y>=2000&&y<=NOW+1)) return;
      var dup=(bruByY[y]||[]).some(function(x){ return !x._att && x.id===d.id; });
      if(!dup) (bruByY[y]=bruByY[y]||[]).push(d);
    });

    // ── 🍳 slökkvikerfis-skoðanir beint eftir fyrirtaeki_id ──
    var slk = await _slkP;
    slk.docs.forEach(function(d){
      var y=parseInt(d.year,10); if(!(y>=2000&&y<=NOW+1)) return;
      var dup=(slkByY[y]||[]).some(function(x){ return !x._att && x.id===d.id; });
      if(!dup) (slkByY[y]=slkByY[y]||[]).push(d);
    });
    var hasSlk = slk.kerfi>0 || Object.keys(slkByY).length>0;

    // Brunakerfis-skýrslan er vistuð TVISVAR viljandi (customer_documents fyrir
    // yfirlitin + viðhengi fyrir skjalaspjaldið, sjá patch 273). Nú þegar báðar
    // lenda í sama dálki þarf að fella afritið burt: raunverulega skjalaröðin
    // er kanónísk, viðhengið víkur fyrir henni innan ársins.
    // 23.10.2026 (Agnar: „hálf villandi … bæði Drive og Supabase afrit hjá skýrslunum"): sama regla fyrir
    // slökkvitækja-skýrslurnar (🧯) — upphlaðin skýrsla (viðhengi í Storage) er brúuð í customer_documents + Drive
    // (111 bridgeReportToTracker) og sýndist því tvisvar. Skjalaröðin er kanónísk; viðhengið víkur, en slóð þess
    // fylgir röðinni svo flísin opni Storage-afritið (hratt, rotnar ekki) í stað Drive-hlekksins.
    [bruByY, repByY].forEach(function(byY){
      Object.keys(byY).forEach(function(y){
        var arr = byY[y] || [];
        var docs = arr.filter(function(x){ return !x._att; });
        if (!docs.length) return;
        var atts = arr.filter(function(x){ return x._att && x._att.path; });
        docs.forEach(function(d, i){
          if (!d.storage_path && atts[i] && atts[i]._att.path) d.storage_path = 'samningar/' + String(atts[i]._att.path).replace(/^samningar\//, '');
        });
        byY[y] = docs;
      });
    });

    // ── hlaða skjala-factcheck fyrir öll skjöl félagsins (skýrslur + reikningar) ──
    // Eftir að docs+bruDocs eru komin en ÁÐUR en chippar eru teiknaðir, svo
    // litur checkmarksins sé réttur við fyrstu teikn (sama og fcLoad hér að ofan).
    var _docIds=[];
    docs.forEach(function(d){ if(d && d.id!=null) _docIds.push(d.id); });
    bruDocs.forEach(function(d){ if(d && d.id!=null) _docIds.push(d.id); });
    slk.docs.forEach(function(d){ if(d && d.id!=null) _docIds.push(d.id); });
    await dfcLoad(_docIds);

    // ── merge reikningur-sölur beint úr solur (sömu og í Kröfu yfirliti) ──
    // 2026-07-21 (Agnar): reikningar sem sjást í Kröfu yfirliti (solur með
    // greitt_med='reikningur') vantaði á prófílinn ef þeir voru ekki skráðir í
    // customer_documents. Sækjum þá beint eftir kt og skeytum inn — afrit
    // (sama R-númer) sleppt. Opnast gegnum sömu sölu-leið (data-invopen).
    var solInv = await _solInvP;
    // R-númer -> solur.id. Viðhengi bera bara „R-843" í skráarnafninu og eiga
    // engan gagnagrunnslykil; þetta brúar þau yfir í raunverulegu söluna svo
    // hægt sé að vista tenginguna sem solur_id.
    var saleIdByNum = {};
    solInv.forEach(function(s){ var k = numKey(s.num); if(k) saleIdByNum[k] = s.id; });
    if(solInv.length){
      var haveInv={};
      function markHave(byY){ Object.keys(byY).forEach(function(y){ (byY[y]||[]).forEach(function(x){
        var kk=x.invoice_number?numKey(x.invoice_number):(x._att?numKey(chipInvNum(x)):''); if(kk) haveInv[kk]=1;
      }); }); }
      // 02.12.2026: 🍳-fatan vantaði hér — reikningur slökkvikerfis sem á skjal kom því AFTUR inn úr solur („afrit sleppt"
      // náði ekki til hans), tveir kostir með sama R-númer lásust sem tvírætt og platan sagði VANTAR (R-001083, greiddur).
      markHave(invUtByY); markHave(invBrByY); markHave(invSlkByY);
      Object.keys(kerfByY).forEach(function(k){ markHave(kerfByY[k].inv); });
      solInv.forEach(function(s){
        var k=numKey(s.num); if(!k||haveInv[k]) return; haveInv[k]=1;
        var y=parseInt(String(s.created_at||'').slice(0,4),10);
        if(!(y>=2000&&y<=NOW+1)) return;
        pushInvByService({ invoice_number:s.num, amount:s.samtals, doc_date:s.created_at, _fromSolur:true, _saleId:s.id, vidskiptategund:s.vidskiptategund||null, _drog:s.status==='drog', _void:s.status==='void' }, y);
      });
    }

    // ── fella burt is_duplicate=true úr hverjum (ár,þjónusta) hóp, sjá dedupBucket ──
    [repByY, bruByY, invUtByY, invBrByY].forEach(function(byY){
      Object.keys(byY).forEach(function(y){ byY[y] = dedupBucket(byY[y]); });
    });
    samn = dedupSamn(samn);
    // 17.11.2026 (517): hvaða reikningar ársins hafa verið kreditfærðir? (solur credit_of / kredit_a — gildir aftur í tímann.)
    try{
      if(window.ReikningurSolu && ReikningurSolu.saekjaKredit){
        var _rn=function(x){ return x.invoice_number ? String(x.invoice_number) : ((String((x._att&&x._att.name)||x.name||'').match(/R-\d{6}/)||[])[0]||''); };
        var _nums=[];
        [invUtByY, invBrByY, invSlkByY].forEach(function(byY){ Object.keys(byY).forEach(function(y){ (byY[y]||[]).forEach(function(x){ var n=_rn(x); if(n) _nums.push(n); }); }); });
        (docs||[]).forEach(function(d){ if(d && d.doc_type==='reikningur' && d.invoice_number) _nums.push(String(d.invoice_number)); });   // Hreyfingar (líka búðarsala)
        // Óháð rýni 17.11 (2): aðeins FULLT kredit fellir reikning; hlutakreditaður gildir og fær athugasemd (_kreditHluti).
        var _ks=await ReikningurSolu.saekjaKredit(SB(), _nums, { stada:true }), _kk={}, _kh={}, _kn={};
        Object.keys(_ks).forEach(function(n){ var k=numKey(n), e=_ks[n]; if(!k) return;
          if(e.full) _kk[k]=e.notur.join(', '); else _kh[k]=e;
          e.notur.forEach(function(kn){ var kk=numKey(kn); if(kk) _kn[kk]=1; }); });   // kreditnóturnar sjálfar
        [invUtByY, invBrByY, invSlkByY].forEach(function(byY){ Object.keys(byY).forEach(function(y){
          // kreditnóta (eða neikvæð upphæð) er ekki reikningur ársins — hún fellur burt eins og (CREDIT)-raðirnar (isVoidInvoiceDoc)
          byY[y]=(byY[y]||[]).filter(function(x){ var k=numKey(_rn(x)); return !(k && _kn[k]) && !(x.amount!=null && Number(x.amount)<0); });
          byY[y].forEach(function(x){ var k=numKey(_rn(x)); if(k && _kk[k]) x._kredit=_kk[k]; else if(k && _kh[k]) x._kreditHluti=_kh[k]; }); }); });
        (docs||[]).forEach(function(d){ if(!d || d.doc_type!=='reikningur') return; var k=numKey(d.invoice_number); if(k && _kk[k]) d._kredit=_kk[k]; else if(k && _kh[k]) d._kreditHluti=_kh[k]; });
      }
    }catch(_){}

    // ── Payday greitt/ógreitt-staða per reikningsnúmer (bara sýnt þegar öruggt
    // er hvaða Payday-krafa svarar til hvers reiknings — annars sleppt frekar
    // en giskað, sama regla og annars staðar í þessari skrá) ──
    var paydayByNum={};
    payday.forEach(function(p){
      // 2026-08-17 (Steypustöðin R-000157 sýnd GREITT ranglega): Payday-
      // HLAUPANÚMERIÐ (p.number, t.d. „157") árekst við R-númer ANNARS
      // reiknings (R-000157) í numKey-vörpuninni og víxlaði greiðslustöðu.
      // Lyklum því aðeins á reference (ber R-númerið) — og á number eingöngu
      // þegar það ber sjálft R-forskeyti.
      var _keys=[p.reference];
      if(/^\s*r/i.test(String(p.number||''))) _keys.push(p.number);
      _keys.forEach(function(v){ var k=numKey(v); if(k && !paydayByNum[k]) paydayByNum[k]=p; });
    });
    function paydayStatusFor(inv){
      var k = inv && (inv.invoice_number?numKey(inv.invoice_number):numKey(chipInvNum(inv)));
      var p = k && paydayByNum[k]; if(!p) return null;
      return { paid: !!p.paid_date, dueDate: p.due_date||null };
    }

    // ── document_pairs (durable bundle store — sjá savePair) ──
    // Multi-site kt (t.d. Heimaleiga): pör MEÐ fyrirtaeki_id tilheyra AÐEINS
    // þeim eina stað — sibling-staðir sjá þau ekki. Pör ÁN fyrirtaeki_id (fyrir
    // 2026-08-09) eru staðlaus fallback sem hvaða staður má nota þar til hann
    // fær sitt eigið. Sama regla og document_pairs triggerinn í Brunahólf.
    // (pairs sótt ofar — sama fylki, engin önnur sókn)
    var pairsByYear={};
    pairs.forEach(function(pr){
      if(pr.fyrirtaeki_id!=null && +pr.fyrirtaeki_id!==+coId) return; // á öðrum stað — ekki okkar
      var y = pairsByYear[pr.year] = pairsByYear[pr.year]||{};
      var mine = pr.fyrirtaeki_id!=null;
      if(!y[pr.service_type] || mine) y[pr.service_type]=pr;
    });

    // ── year set: every year with anything + the current year, newest first ──
    // 28.12.2026 (Agnar: „bæta við næsta ári í árs kassana"): í desember fylgir næsta ár með, hlutlaust. „Núna" er áfram NOW.
    var ySet={}; ySet[NOW]=1; ySet[Ar.kassaLok()]=1;
    Object.keys(repByY).forEach(function(y){ySet[y]=1;});
    Object.keys(bruByY).forEach(function(y){ySet[y]=1;});
    Object.keys(invUtByY).forEach(function(y){ySet[y]=1;});
    Object.keys(invBrByY).forEach(function(y){ySet[y]=1;});
    Object.keys(pdByY).forEach(function(y){ySet[y]=1;});
    var YEARS=Object.keys(ySet).map(Number).sort(function(a,b){return b-a;});

    // ── status pills ──
    await _fcP;
    var _trio = await _trioP;
    var pills=YEARS.map(function(y){ return pill(y, (repByY[y]||[]).length>0, fcStatus(coId,y), fcNote(coId,y), (invUtByY[y]||[]).length>0, _trio); }).join('');
    var monthInfo = _monthP ? await _monthP : await loadInspectMonth(coId, baseId);
    section._monthInfo = monthInfo;

    // ── samningur strip ──
    // 2026-08-05 (Agnar: „hefur hunsað öll endurnefndu skjölin"): samningur-raðir
    // í customer_documents bera ALLTAF year=NULL (CHECK-reglan customer_
    // documents_year_shape krefst þess) — svo „Samningur "+s.year sýndi ALDREI
    // neitt greinandi, sama hvað notandinn endurnefndi skrána í (t.d. bætti
    // stofnárinu inn í skráarheitið sjálft, af því ártals-dálkurinn er lokaður
    // fyrir samninga). Sýnum núna alvöru skráarheitið (sama og docName() gerir
    // fyrir skýrslur) svo endurnefningin — þ.m.t. ár í heitinu — birtist loksins.
    samn.sort(function(a,b){return (b.year||0)-(a.year||0);});
    function samnChip(s){
      var full=samnLabel(s), disp=full.length>46?full.slice(0,44)+'…':full;
      if(s.src==='doc'){ var u=docUrl(s.d);
        return docWrap(u?'<a class="sk-doc rep" href="'+esc(u)+'" target="_blank" rel="noopener" title="'+esc(full)+'">📑 '+esc(disp)+'</a>':'<span class="sk-doc rep miss" data-misstitle="'+esc(String(s.d.notes||'').slice(0,500))+'" title="Skjalið er ekki lengur í Drive — smelltu fyrir söguna.">⚠ '+esc(disp)+'</span>', s.d.id); }
      return attWrapKind('<button type="button" class="sk-doc rep" data-att="'+esc(s.a.id)+'" title="'+esc(full)+'">📑 '+esc(disp)+'</button>', s.a);
    }
    // 2026-08-07 (skissa Agnars): samningurinn fær sama kort-tungumál og árin —
    // eitt kort per þjónustu með lituðum kanti og stöðupillu hægra megin.
    // Flokkun á kort: nafnið/notes segja til um brunakerfis-samning; allt annað
    // telst slökkvitækja-samningur (það er sögulega sjálfgefna tegundin).
    // Gildis-mat er AÐEINS úr ártölum sem standa í skjalaheitinu sjálfu:
    // „2024–2026" → Í GILDI þar til loka-árið er liðið, þá ÚTRUNNINN. Samningur
    // án ártala í heiti telst Í GILDI (skjal á skrá = gildandi, venjan hans) —
    // við giskum ekki á dagsetningar sem hvergi standa.
    // 2026-09-18 (Agnar): þjónustusamningur sem er fylltur út á prófílnum („💾 Vista í
    // kerfi" → AppSettings.skjalasnidmat_filled) sást aðeins í neðsta spjaldinu (265) og
    // samningskortin hér sögðu áfram VANTAR. Nú lenda vistuðu samningarnir á kortunum:
    //   🧯 slökkvitæki  ← hakað við handslökkvitæki / reykskynjara / brunaslöngur
    //                     (eða ekkert hak — samningur án haka er slökkvitækja-samningur)
    //   🔥 brunakerfi   ← hakað við Brunaviðvörunarkerfi eða Slökkvikerfi, eða sniðið
    //                     sjálft er brunakerfis-samningurinn.
    // Sami samningur getur því staðið á BÁÐUM kortunum. Pörun við staðinn: nákvæmt nafn
    // fyrst; kennitala ein dugar AÐEINS þegar staðurinn á engin systkini á sömu kt
    // (annars fengi hver starfsstöð Bílabúðar Benna falskt „Í GILDI" af samningi annarrar).
    var filledSamn = (function(){
      var all=[]; try{ all=(window.DocTemplates && DocTemplates.listFilled && DocTemplates.listFilled())||[]; }catch(_){ all=[]; }
      var nn=String((co&&co.nafn)||'').trim().toLowerCase(), kd=String(kt||'').replace(/\D/g,'');
      var einn = sibs.length <= 1;
      return all.filter(function(r){
        if(!r) return false;
        var erSamn = /^seed_thjonustusamningur/.test(String(r.template_id||'')) || /þjónustusamning|thjonustusamning/i.test(String(r.template_name||''));
        if(!erSamn) return false;
        if(nn && String(r.customer||'').trim().toLowerCase()===nn) return true;
        var rk=String(r.kennitala||'').replace(/\D/g,'');
        return einn && kd.length===10 && kd!=='9999999999' && rk===kd;
      }).sort(function(a,b){ return String(b.updated_at||b.created_at||'').localeCompare(String(a.updated_at||a.created_at||'')); })
        // „Vista í kerfi" oft á sama samning býr til margar færslur — kortið sýnir aðeins þá
        // nýjustu per snið; eldri útgáfur standa áfram í „Samningar & útfyllt skjöl" (265).
        .filter(function(r, i, arr){ return arr.findIndex(function(x){ return String(x.template_id)===String(r.template_id); }) === i; });
    })();
    function filledKinds(r){
      var v=r.values||{}, bk = !!(v.chk_brunavidvorun || (!hasSlk && v.chk_slokkvikerfi)) || /brunakerfi/i.test(String(r.template_id||''));
      var slk = !!(v.chk_slokkvitaeki || v.chk_reykskynjarar || v.chk_brunaslongur);
      var sk = hasSlk && !!v.chk_slokkvikerfi;
      if(!bk && !slk && !sk) slk = true;
      return { uttekt: slk, brunakerfi: bk, slokkvikerfi: sk };
    }
    function filledChip(r){
      var full=String(r.name||r.template_name||'Þjónustusamningur'), disp=full.length>46?full.slice(0,44)+'…':full;
      var dags=String(r.updated_at||r.created_at||'').slice(0,10).split('-').reverse().join('/');
      return '<button type="button" class="sk-doc rep" data-filled="'+esc(r.id)+'" title="'+esc(full)+' — vistað í kerfi '+esc(dags)+'. Smelltu til að opna / prenta / breyta.">📑 '+esc(disp)+'</button>';
    }
    // Senda-takkinn les þetta: nákvæmlega það sem kortið teiknaði, ekki endursíað.
    section._samnSend = {};
    // Samningur úr forminu 602 veit sjálfur hvað hann nær yfir (samn_tegundir) og hvort hann er staðfestur (formið í tilbod_hub).
    function samnForm(s){
      if(s.src!=='att' || !s.a.samningsform) return null;
      var l; try{ l=window.AppSettings && AppSettings.path && AppSettings.path('tilbod_hub'); }catch(_){ l=null; }
      return (Array.isArray(l)?l:[]).filter(function(x){ return x && x.id===s.a.samningsform; })[0] || null;
    }
    function bidurSamn(s){ var f=samnForm(s); return !!f && !f.undirritadur; }
    function samnCard(kind){
      var bkc = kind==='brunakerfi', skc = kind==='slokkvikerfi';
      var items = samn.filter(function(s){
        var teg = s.src==='att' && Array.isArray(s.a.samn_tegundir) ? s.a.samn_tegundir : null;
        if(teg){
          if(skc) return hasSlk && teg.indexOf('skv')>=0;
          return teg.indexOf(bkc?'brk':'slk')>=0;
        }
        var t=(samnLabel(s)+' '+String(s.src==='doc'?(s.d.notes||''):'')).toLowerCase();
        var erSk = hasSlk && /sl(ö|o)kkvikerfi/i.test(t);
        if(skc) return erSk;
        if(erSk) return false;
        return bkc === /brunakerfi|brunavarn|brunavi[ðd]v/i.test(t);
      });
      var fItems = filledSamn.filter(function(r){ return filledKinds(r)[kind]; });
      var KL = skc?'skc':bkc?'bkc':'slk', IK = skc?'🍳':bkc?'🔥':'🧯', HT = skc?'slökkvikerfi':bkc?'brunakerfi':'slökkvitæki';
      section._samnSend[kind] = { docs: items, filled: fItems };
      var sendBtn = (items.length || fItems.length)
        ? '<button type="button" class="sk-samn-send" data-send-samn="'+kind+'" title="Senda þjónustusamninginn í tölvupósti">📧 Senda</button>' : '';
      if(fItems.length && !items.length){
        return '<div class="sk-samn-card '+KL+'">'+IK+' <b>Samningur — '+HT+'</b>'+fItems.map(filledChip).join('')+addChip('samningur','','+')+'<span class="sk-samn-pill gildi">Í GILDI</span>'+sendBtn+'</div>';
      }
      if(skc && !items.length && !fItems.length) return '';   // 23.09: samningslína slökkvikerfis sjálfgefið falin þegar enginn samningur er
      var pill, yrs='';
      if(!items.length) pill='<span class="sk-samn-pill vantar">VANTAR</span>';
      else if(items.every(bidurSamn) && !fItems.length) pill='<span class="sk-samn-pill vantar">ÓSTAÐFESTUR</span>';
      else {
        var lbl=items.filter(function(s){ return !bidurSamn(s); }).map(function(s){return samnLabel(s);}).join(' ');
        var m=lbl.match(/(20\d{2})\s*[–—-]\s*(20\d{2})/);
        var endY = m ? +m[2] : null;
        if(m) yrs='<span class="sk-samn-yrs">📄 '+m[1]+'–'+m[2]+'</span>';
        pill = (endY && endY < NOW)
          ? '<span class="sk-samn-pill utrunn">ÚTRUNNINN '+endY+'</span>'
          : '<span class="sk-samn-pill gildi">Í GILDI</span>';
      }
      var chips = items.map(samnChip).join('') + fItems.map(filledChip).join('') + (items.length?'':addChip('samningur','','+ samningur'));
      // 25.09.2026 (Agnar): samningurinn var eina skjalið sem ekki var hægt að senda héðan.
      return '<div class="sk-samn-card '+KL+'">'+IK+' <b>Samningur — '+HT+'</b>'+chips+yrs+pill+sendBtn+'</div>';
    }
    var samnHtml = samnCard('uttekt') + samnCard('brunakerfi') + (hasSlk ? samnCard('slokkvikerfi') : '');
    _bidaEftirSamningum(section, coId);   // teiknaðist spjaldið án útfylltra skjala? teikna einu sinni þegar þau lenda

    // ── per-year × per-service bundle cards (verkefnalisti mockup, 2026-08-05) ──
    // The newest year is expanded into two side-by-side service cards (🧯
    // Slökkvitæki / 🔥 Brunakerfi), each showing its skýrsla + linked reikningur
    // + payment status + a Senda button of its own. Older years collapse to one
    // compact line per service. „Bundle" = report+invoice showing as connected —
    // computed LIVE every render (never a stale cache), and persisted into
    // Brunahólf's `document_pairs` only when the link is unambiguous, so other
    // consumers (patch 253's Pör band) benefit too without ever risking a wrong
    // guess: ambiguous years (two reports, or several invoices) get a manual
    // „🔗 Tengja handvirkt" picker instead of a silent guess.
    var SERVICES=[
      { kind:'uttekt', label:'Slökkvitækjaþjónusta', icon:'🧯', repMap:repByY, invMap:invUtByY },
      { kind:'brunakerfi', label:'Brunakerfisþjónusta', icon:'🔥', repMap:bruByY, invMap:invBrByY },
    ];
    // 🍳 aðeins þar sem slökkvikerfi er skráð. Pör þessa flokks eru EKKI vistuð í document_pairs:
    // service_type-reglan þar leyfir aðeins uttekt/brunakerfi og lesarar hennar (153/187/175/253/311) eru
    // ekki allir síaðir á tegund — tengingin býr á slokkvikerfi_skodanir (doc_id / sala_id) í staðinn.
    if(hasSlk) SERVICES.push({ kind:'slokkvikerfi', label:'Slökkvikerfisþjónusta', icon:'🍳', repMap:slkByY, invMap:invSlkByY, ekkiVista:true });
    // 03.12.2026: spjald per þjónustukerfi — aðeins þar sem staðurinn er í þjónustunni eða á þegar skjal/reikning í henni
    Object.keys(KERFI_NY).forEach(function(k){
      var m=kerfByY[k], til=Object.keys(m.rep).length>0 || Object.keys(m.inv).length>0, okkar=false;
      try{ okkar = !!(window.ThjonustuTakkar && ThjonustuTakkar.erOkkar && ThjonustuTakkar.erOkkar(coId, k)===true); }catch(_){}
      if(til || okkar) SERVICES.push({ kind:k, label:KERFI_NY[k].label, icon:KERFI_NY[k].icon, repMap:m.rep, invMap:m.inv, ekkiVista:true, kerfi:KERFI_NY[k] });
    });
    // Resolve once per (year, service) — stored pairing wins; else an
    // UNAMBIGUOUS 1 report + 1 invoice + no other active service that year is
    // auto-linked (and saved); otherwise left for the manual picker.
    var resolved={};
    YEARS.forEach(function(y){
      SERVICES.forEach(function(svc){
        var repArr=svc.repMap[y]||[];
        // Skýrslur HINNA þjónustanna sama ár (áður: aðeins „hin" af tveimur). 🍳 telst ekki með fyrir 🧯/🔥:
        // reikningar hennar fara aldrei í þeirra fötur, svo hún gerir þeirra val ekki tvírætt.
        var otherArr=[]; SERVICES.forEach(function(o){ if(o.kind!==svc.kind && !o.ekkiVista) otherArr=otherArr.concat(o.repMap[y]||[]); });
        if(svc.ekkiVista) otherArr=[];
        var invArr=(svc.invMap[y]||[]).filter(function(x){ return !(svc.kind==='uttekt' && x && x.invoice_number && window.VidbotUttekt && VidbotUttekt.erVidbot(x.invoice_number,'')); });   // viðbótarreikningur (488) er ekki aðalreikningur ársins
        var stored=pairsByYear[y]&&pairsByYear[y][svc.kind];
        // Reikningur sem er ÞEGAR tengdur HINNI þjónustunni er FRÁTEKINN —
        // en AÐEINS ef hann tilheyrir raunverulega þeirri þjónustu. Rangparað
        // uttekt-par á brunakerfis-reikningi (Grandi 2026 / R-108001) má ekki
        // fela reikninginn á BÁÐUM kortum.
        var _taken={};
        SERVICES.forEach(function(o){
          if(o.kind===svc.kind) return;
          var op=pairsByYear[y]&&pairsByYear[y][o.kind];
          if(op&&op.invoice_doc_id!=null){
            var belongs=(o.invMap[y]||[]).some(function(x){ return !x._att && x.id===op.invoice_doc_id; });
            if(belongs) _taken[op.invoice_doc_id]=1;
          }
          var or=resolved[y+'|'+o.kind];
          if(or&&or.inv&&or.inv.id!=null) _taken[or.inv.id]=1;
        });
        invArr=invArr.filter(function(x){ return x._att || x.id==null || !_taken[x.id]; });
        // 17.11.2026 (517): kreditfærðir reikningar víkja úr valinu (sýndir sér, merktir). Áður hélt parið (fyrsti reikningur
        // ársins, document_pairs) kreditfærða reikningnum sem „reikningi ársins" eftir að nýr kom á nýja kennitölu.
        var invKredit=invArr.filter(function(x){ return x && x._kredit; });
        // 03.12.2026 (prófun á lifandi síðu, R-001435): kreditfærður reikningur stóð TVISVAR á spjaldinu — skjalaröðin og viðhengið bera
        // sama reikningsnúmer og hvort tveggja var sýnt. Eitt merki per númer; skjalaröðin gengur fyrir viðhenginu.
        (function(){ var sed={}, ut=[];
          invKredit.slice().sort(function(a,b){ return (a._att?1:0)-(b._att?1:0); }).forEach(function(x){
            var n=numKey(x.invoice_number ? String(x.invoice_number) : ((String((x._att&&x._att.name)||x.name||'').match(/R-\d{6}/)||[])[0]||''));
            if(n){ if(sed[n]) return; sed[n]=1; }
            ut.push(x); });
          invKredit=ut; })();
        invArr=invArr.filter(function(x){ return !(x && x._kredit); });
        var _parKredit = !!(stored && stored.invoice_doc_id!=null && invKredit.some(function(x){ return !x._att && x.id===stored.invoice_doc_id; }));
        var inv=null;
        if(stored&&stored.invoice_doc_id!=null){
          inv=invArr.find(function(x){ return !x._att && x.id===stored.invoice_doc_id; })||null;
        }
        // 2026-08-30 (Agnar, Kirkjuvellir): tengingin var vistuð sem solur_id
        // — reikningar sem eiga ekkert skjal í customer_documents (viðhengi og
        // sölu-raðir) fá aldrei invoice_doc_id. Hún var samt ALDREI lesin, svo
        // kortið sagði áfram „vantar reikning" og veljarinn kom aftur í hvert
        // sinn. Parið vissi svarið; skjárinn spurði samt.
        if(!inv && stored && stored.solur_id!=null){
          inv=invArr.find(function(x){
            if(x._saleId!=null && x._saleId===stored.solur_id) return true;
            var k=numKey(x.invoice_number||chipInvNum(x));
            return !!k && saleIdByNum[k]===stored.solur_id;
          })||null;
        }
        var autoSave=false, kreditSkipti=null;
        if(!inv && repArr.length===1 && invArr.length===1 && otherArr.length===0){ inv=invArr[0]; autoSave=!stored; }
        // Parið benti á kreditfærðan reikning og EINN gildur reikningur (eitt R-númer) er eftir → hann tekur sætið.
        if(_parKredit){
          if(!inv){
            var _gk={}; invArr.forEach(function(x){ var k=numKey(chipInvNum(x)); if(k) _gk[k]=1; });
            if(Object.keys(_gk).length===1) inv=invArr.find(function(x){ return !x._att && x.id!=null; })||invArr[0]||null;
          }
          // parið fær gilda reikninginn (líka þegar hann var valinn hér að ofan) — skjalaröðin með sama R-númeri ef valið var viðhengi
          if(inv) kreditSkipti = (!inv._att && inv.id!=null) ? inv : (invArr.find(function(x){ return !x._att && x.id!=null && numKey(x.invoice_number)===numKey(chipInvNum(inv)); })||null);
        }
        // 02.12.2026 (Agnar, Skjöl 2026 🍳: „reikningur samt stendur að vantar"): SAMI reikningur kom tvisvar í valið —
        // skjalaröðin og viðhengið með sama R-númeri — og tveir kostir lásust sem „tvírætt": enginn reikningur ársins,
        // punkturinn rauður og platan VANTAR, þótt reikningurinn væri sendur og greiddur. 🍳 hefur engan veljara
        // (ekkiVista), svo þar festist það. Beri ALLIR kostir sama R-númer er það einn reikningur: skjalaröðin gengur
        // fyrir viðhenginu. Ólík númer (eða kostur án númers) eru áfram tvíræð. Ekkert par er vistað.
        if(!inv && svc.ekkiVista && invArr.length>1){
          var _nk={}, _anNr=false;
          invArr.forEach(function(x){ var k=numKey(x.invoice_number||chipInvNum(x)); if(k) _nk[k]=1; else _anNr=true; });
          if(!_anNr && Object.keys(_nk).length===1) inv=invArr.find(function(x){ return !x._att && !x._fromSolur && x.id!=null; })||invArr.find(function(x){ return !x._att; })||invArr[0];
        }
        var ambiguous = !inv && invArr.length>=1;
        if(svc.kerfi) ambiguous=false;   // kerfi með fleiri en eina skoðun á ári (úðakerfi 4×) á marga reikninga — allir sýndir, ekkert val
        if(autoSave && baseId && !svc.ekkiVista){
          var rep=repArr[0];
          // Reikningur úr pari (_ur_pari) er aldrei grunnur að NÝJU pari: hann á þegar sitt par (óháð rýni 24.12.2026).
          if(rep && inv && !rep._att && !inv._att && !inv._fromSolur && !inv._ur_pari && rep.id!=null && inv.id!=null){
            (function(b0, y0, k0, c0, p0){
              baseErFersk(b0, c0).then(function(ok){
                if(ok) savePair(b0, y0, k0, c0, p0);
                else console.warn('[199] sjálfvirk pörun sleppt: spjaldið hélt gamla greiðandanum (base '+b0+') — hlaðið aftur');
              });
            })(baseId, y, svc.kind, coId, { report_doc_id: rep.id, invoice_doc_id: inv.id, status:'klarad', matched_by:'exact' });
          }
        }
        // Óháð rýni 17.11 (2): parið er ALDREI skrifað við það eitt að spjaldið opnist (regla hússins: ekkert tengist
        // sjálfkrafa). Spjaldið SÝNIR gilda reikninginn og býður „🔗 Festa sem reikning ársins" — notandinn staðfestir og
        // savePair skráir hver og hvenær (notes) — sama aðgerð og „🔗 Tengja".
        var tillaga=null;
        if(kreditSkipti && baseId && !svc.ekkiVista && !kreditSkipti._att && kreditSkipti.id!=null){
          var _gamalt=invKredit.find(function(x){ return !x._att && x.id===stored.invoice_doc_id; });
          tillaga={ nyrId: kreditSkipti.id, nyrNr: kreditSkipti.invoice_number||chipInvNum(kreditSkipti), gamallId: stored.invoice_doc_id,
                    gamallNr: (_gamalt&&_gamalt.invoice_number)||'?', kredit: (_gamalt&&_gamalt._kredit)||'?', repId: stored.report_doc_id };
        }
        resolved[y+'|'+svc.kind]={ inv:inv, ambiguous:ambiguous, invCandidates:invArr, invKredit:invKredit, kreditTillaga:tillaga };
      });
    });
    section._repByY = repByY; section._bruByY = bruByY; section._invByY = invUtByY;
    section._invUtByY = invUtByY; section._invBrByY = invBrByY;
    section._saleIdByNum = saleIdByNum;
    section._resolved = resolved; section._sendCo = { coId: coId, kt: kt, nafn: (co && co.nafn) || '' };

    // 2026-08-05 (Agnar: "ég þarf að geta séð hvað í andsskotanum ég er að
    // linka við" — a bare "R-107802 · 114.710 kr" gives no way to tell WHICH
    // building/period a candidate invoice actually belongs to). Options now
    // show the invoice date too, and a 👁 button opens the selected candidate's
    // actual file so it can be checked before committing to "Tengja".
    function fmtDagsShort(iso){ var m=String(iso||'').match(/^(\d{4})-(\d{2})-(\d{2})/); return m? m[3] + '/' + m[2] + '/' + m[1] : ''; }
    function manualLinkHtml(y, svc, invArr){
      if(!invArr.length) return '';
      var opts=invArr.map(function(x,i){
        var lab=invLabel(x.invoice_number||chipInvNum(x));
        var dt=x.doc_date?(' · '+fmtDagsShort(x.doc_date)):'';
        var amt=x.amount!=null?(' · '+fmtKrLoc(x.amount)+' kr'):'';
        var src=x._fromSolur?' · úr Sölu (ekkert PDF)':(x._att?' · viðhengi':'');
        return '<option value="'+i+'">'+esc(lab+dt+amt+src)+'</option>';
      }).join('');
      return '<span class="sk-link-wrap"><select class="sk-link-sel" data-link-sel="'+y+'|'+svc.kind+'"><option value="">— hvaða reikningur? —</option>'+opts+'</select>'+
        '<button type="button" class="sk-link-peek" data-link-peek="'+y+'|'+svc.kind+'" title="Opna völdu skrána til að staðfesta áður en tengt er" disabled>👁</button>'+
        '<button type="button" class="sk-link-btn" data-link-save="'+y+'|'+svc.kind+'" disabled>🔗 Tengja</button></span>';
    }
    function svcInvHtml(y, svc, forCompact){
      var r=resolved[y+'|'+svc.kind];
      if(svc.kerfi){
        var _alls=r.invCandidates||[];
        if(!_alls.length) return '<span class="sk-doc prog" title="Reikningurinn verður til í spjaldinu „Skýrsla og reikningur“ á flipa kerfisins">'+(y===NOW?'enginn reikningur enn':'enginn reikningur')+'</span>';
        return _alls.map(function(x){
          var c = x._att?invAttChip(x._att, x._kredit):invDocChip(x, srcByNum);
          if(x._drog) return c+'<span class="sk-svc-pay due" title="Drög — reikningurinn hefur ekki verið kláraður">DRÖG</span>';
          var st0=paydayStatusFor(x);
          return c+(st0?('<span class="sk-svc-pay '+(st0.paid?'ok':'due')+'">'+(st0.paid?'✓ Greitt':'⚠ Ógreitt')+'</span>'):'');
        }).join('');
      }
      if(r.inv){
        var chip = r.inv._att?invAttChip(r.inv._att, r.inv._kredit, r.inv._kreditHluti):invDocChip(r.inv, srcByNum);
        if(r.kreditTillaga && !forCompact){
          var tl=r.kreditTillaga;
          chip += '<button type="button" class="sk-link-btn" data-kredit-skipti="'+y+'|'+svc.kind+'" title="'+esc('Parið (skýrsla + reikningur '+y+') bendir enn á '+tl.gamallNr+', sem var kreditfærður með '+tl.kredit+'. Smelltu til að festa '+tl.nyrNr+' sem reikning ársins — skráð hver og hvenær.')+'">🔗 Festa '+esc(tl.nyrNr)+' sem reikning ársins</button>';
        }
        var st=paydayStatusFor(r.inv);
        var stBadge = st ? ('<span class="sk-svc-pay '+(st.paid?'ok':'due')+'">'+(st.paid?'✓ Greitt':'⚠ Ógreitt')+'</span>') : '';
        var amt = (!forCompact && r.inv.amount!=null) ? ('<span class="sk-svc-amt">'+fmtKrLoc(r.inv.amount)+' kr</span>') : '';
        return chip+stBadge+amt;
      }
      if(svc.ekkiVista){
        // Enginn upphleðslu-/tengitakki hér: „+ reikningur" myndi vista skrá sem félli í 🧯-dálkinn.
        if(r.invCandidates && r.invCandidates.length) return r.invCandidates.map(function(x){ return x._att?invAttChip(x._att, x._kredit):invDocChip(x, srcByNum); }).join('');
        return '<span class="sk-doc prog" title="Reikningsdrög verða til úr kostnaðarlínunum í 🍳-flipanum">'+(y===NOW?'⏳ enginn reikningur enn':'enginn reikningur')+'</span>';
      }
      // 17.11.2026 (517): kreditfærðir reikningar ársins sjást (merktir) — en þeir eru ekki val og ekki „reikningur ársins".
      var _kr=(r.invKredit||[]).map(function(x){ return x._att?invAttChip(x._att, x._kredit):invDocChip(x, srcByNum); }).join('');
      if(r.ambiguous) return _kr+manualLinkHtml(y, svc, r.invCandidates);
      return _kr+addChip('reikningur', y, y===NOW?'+ reikningur':'vantar reikning');
    }
    // 30.09.2026 — orðalag líðandi árs þegar EKKERT skjal er komið. Sjá lengri
    // skýringu við stöðumerkið að neðan: „Í vinnslu" var notað um tómið sjálft.
    // Hér er sama regla: „Í vinnslu" aðeins þegar úttektin er skráð gerð.
    /* 19.11.2026 (Agnar): „ætti bara að koma í vinnslu þarna ef fyrirtækið er merkt í vinnslu í eitthvað af
       þjónustunum“. Áður kviknaði „⏳ Í vinnslu“ af staðreyndayfirferðinni (fcStatus claude/gap), sem á við flest
       félög. Nú gildir EINA reglan um í vinnslu (476 IVinnslu.er), sú sama og í Ársskoðun og á Þjónustuverkstæðinu.
       Sé 476 ekki hlaðinn: gamla reglan. */
    function _repHafid(y){
      if (window.IVinnslu && typeof IVinnslu.er === 'function') { try { return !!IVinnslu.er(coId); } catch(_){} }
      var s=fcStatus(coId,y); return s==='claude'||s==='gap'; }
    function _repMerki(y){ return _repHafid(y) ? '⏳ Í vinnslu' : 'engin skýrsla enn'; }
    function _repTitill(y){ return _repHafid(y)
      ? 'Úttekt skráð gerð — skýrsla ársins á eftir að berast'
      : 'Engin skýrsla komin fyrir ' + y + ' — og engin úttekt skráð gerð'; }
    function svcRepHtml(y, svc){
      var arr=svc.repMap[y]||[];
      if(svc.ekkiVista){
        // Skýrslan verður til í 🍳-flipanum (386) — „+ skýrsla" hér myndi hlaða skrá upp sem 🧯-úttekt.
        var opna = svc.kerfi
          ? '<button type="button" class="sk-add" data-open-kerfi="'+esc(svc.kerfi.flipi)+'" title="Opna vinnuformið á flipanum '+esc(svc.label)+'">'+svc.icon+' Opna skoðun</button>'
          : '<button type="button" class="sk-add" data-open-slk="1" title="Opna skoðunarblaðið í 🍳 Slökkvikerfi-flipanum">🍳 Opna skoðun</button>';
        if(arr.length) return arr.map(function(x){ return x._att?repAttChip(x._att):repDocChip(x); }).join('')+(y===NOW?opna:'');
        return y===NOW ? '<span class="sk-doc prog" title="'+esc(_repTitill(y))+'">'+_repMerki(y)+'</span>'+opna : '<span class="sk-doc prog">engin skýrsla</span>';
      }
      if(arr.length) return arr.map(function(x){ return x._att?repAttChip(x._att):repDocChip(x); }).join('')+addChip('skyrsla',y,'＋');
      if(y===NOW) return '<span class="sk-doc prog" title="'+esc(_repTitill(y))+'">'+_repMerki(y)+'</span>'+addChip('skyrsla',y,'+ skýrsla');
      return addChip('skyrsla',y,'vantar skýrslu');
    }
    function svcSendBtn(y, svc){
      if(svc.ekkiVista) return '';   // sending skýrslu+reiknings fyrir 🍳 er óunnið — enginn takki fyrr en hann gerir eitthvað
      var hasRep=(svc.repMap[y]||[]).length, r=resolved[y+'|'+svc.kind];
      if(!hasRep && !r.inv) return '';
      return '<button type="button" class="sk-svc-send" data-send-year="'+y+'" data-send-kind="'+svc.kind+'" title="Senda '+esc(svc.label)+' '+y+' í tölvupósti">📧 Senda</button>';
    }
    // 🔗 Brunakerfi þjónustusíða (patch 274) — sérhæft vinnusvæði með skoðunar-
    // skýrslu-forminu, búnaðarskránni og verðútreikningum. Þessi kortið hér er
    // yfirlitið; smellur opnar sérsíðuna í stað þess að endurbyggja hana hér
    // (Agnar 2026-08-05: "make them sepperate but still conected"). Sömu gögn
    // (customer_documents doc_type='brunakerfi') fæða báðar síðurnar.
    function svcWorkspaceLink(svc){
      if(svc.kind!=='brunakerfi') return '';
      return '<button type="button" class="sk-svc-ws" data-open-bkc="1" title="Opna sérhæfðu Brunakerfi þjónustusíðuna — skoðunarskýrslur, verð, búnaðarskrá">🔥 Þjónustusíða →</button>';
    }
    // 2026-08-07 (skissa Agnars): hvert þjónustukort ber STÖÐUMERKI í hausnum
    // (✓ FULLBÚIÐ / 1 AF 2 VANTAR) og hver lína fær punkt — grænan fylltan
    // þegar skjalið er til, gulan brotinn hring þegar vantar — með lágstafa
    // merkimiða (skýrsla/reikningur) AFTAN við chippið í stað borðans framan við.
    // 03.11.2026 (Agnar, skjáskot af Hveragerðissókn: „farðu yfir hvert fyrirtæki í ársskoðun og taktu í burtu tóma
    // ranga reiti"): hvert félag fékk 🔥 Brunakerfisþjónusta-spjald á HVERJU ári — „Engin brunakerfisþjónusta ·
    // Bæta við skýrslu" — líka félög sem hafa aldrei haft brunakerfi. Sama regla og 🍳 hér að neðan og 175
    // (20.08: „dont show the brunakerfisþjónusta in companies that dont have them"): spjaldið er aðeins til þegar
    // félagið tilheyrir brunakerfum — skjal/reikningur á einhverju ári, eða á áskriftarlistanum
    // (AppSettings brunakerfi_customers, sami lykill og 147/470). Stillingar ekki hlaðnar → spjaldið stendur
    // (óvissa felur aldrei). „+ ár / þjónusta" bætir brunakerfi við hvenær sem er.
    var _bruTilheyrirC = null;
    function _bruTilheyrir(){
      if(_bruTilheyrirC!==null) return _bruTilheyrirC;
      var j=false;
      YEARS.forEach(function(yy){ if((bruByY[yy]||[]).length || (invBrByY[yy]||[]).length) j=true; });
      if(!j){
        try{
          var m = (window.AppSettings && AppSettings.path) ? AppSettings.path('brunakerfi_customers') : null;
          if(!m || typeof m!=='object' || !Object.keys(m).length) j=true;      // ekki hlaðið (eða tómt) → óvissa → sýna
          else j = !!m[String(coId)];
        }catch(_){ j=true; }
      }
      return (_bruTilheyrirC=j);
    }
    function svcCardExpanded(y, svc){
      var arr=svc.repMap[y]||[];
      var r=resolved[y+'|'+svc.kind];
      var hasRep=arr.length>0, hasInv=svc.kerfi ? (r.invCandidates||[]).some(function(x){ return !x._drog; }) : !!r.inv;   // drög eru ekki reikningur
      var wsLink=svcWorkspaceLink(svc);
      if(svc.kerfi && !hasRep && !(r.invCandidates||[]).length && y!==NOW) return '';   // tómt spjald á eldra ári birtist ekki (sama regla og 🍳)
      if(svc.kind==='brunakerfi' && !hasRep && !hasInv && !r.ambiguous && !_bruTilheyrir()) return '';
      // Agnar 23.09 20:15: „gera slökkvikerfis skjalasýnina default falið — bara eitt fyrirtæki í þannig þjónustu" →
      // tómt 🍳-spjald á eldra ári birtist ekki; árið með efni (skýrsla/reikningur) og líðandi ár sjást áfram, „+ ár / þjónusta" bætir við.
      if(svc.kind==='slokkvikerfi' && !hasRep && !hasInv && !r.ambiguous && y!==NOW) return '';
      if(!hasRep && !hasInv && !r.ambiguous && y!==NOW)
        return '<div class="sk-svc-card sk-svc-empty"><div class="sk-svc-hd">'+svc.icon+' <b>'+esc(svc.label)+'</b>'+wsLink+'</div><div class="sk-svc-row">engin '+esc(svc.label.toLowerCase())+addChip('skyrsla',y,'+ skýrsla')+'</div></div>';
      // 30.09.2026 (Agnar: „það stendur alltaf í vinnslu á öllu í 2026 — mjög villandi"):
      // ⏳ Í VINNSLU var merkið fyrir að EKKERT væri til. Núll skjöl lásust því sem
      // „vinna hafin", á hverju einasta félagi sem á eftir að skoða á líðandi ári.
      // Sama tómið heitir „engin skýrsla" á eldra ári — eini munurinn var ártalið.
      // Nú segir kortið það sem er: 2 AF 2 VANTAR, í sama orðafari og systkinamerkið.
      // „Í vinnslu" er geymt fyrir það sem ER hafið: árs-staðan 'claude' (úttekt gerð
      // / yfirfarið, skýrsla vantar) eða 'gap' — sama staðreyndin og málar árs-perluna
      // bláa/gula. Þá er orðið satt.
      var _hafid = !hasRep && !hasInv && (function(){ var s=fcStatus(coId,y); return s==='claude'||s==='gap'; })();
      var badge = hasRep&&hasInv ? '<span class="sk-svc-st ok">✓ FULLBÚIÐ</span>'
                : (hasRep||hasInv) ? '<span class="sk-svc-st part">1 AF 2 VANTAR</span>'
                : _hafid ? '<span class="sk-svc-st prog" title="Úttekt skráð gerð — skýrsla og reikningur eiga eftir að berast">⏳ Í VINNSLU</span>'
                : '<span class="sk-svc-st part" title="Hvorki skýrsla né reikningur er kominn fyrir '+y+'">2 AF 2 VANTAR</span>';
      var repRow='<div class="sk-svc-row"><span class="sk-dot '+(hasRep?'ok':'miss')+'"></span>'+svcRepHtml(y,svc)+'<span class="sk-svc-tag">skýrsla</span></div>';
      // 11.12.2026 (Agnar: „auka glugga við hlið seinasta reiknings … gróf áætlun sem síðan hverfur um leið og reikningur er
      // fundinn eða gerður"): áætlunarreitur 560 meðan reikning líðandi árs vantar. Reikningur ársins → reiturinn hverfur.
      var _aaetl=(!hasInv && y===NOW && (svc.kind==='uttekt'||svc.kind==='brunakerfi') && window.VirdiAaetlun) ? VirdiAaetlun.chip(coId,y,svc.kind) : '';
      var invRow='<div class="sk-svc-row"><span class="sk-dot '+(hasInv?'ok':'miss')+'"></span>'+svcInvHtml(y,svc,false)+_aaetl+'<span class="sk-svc-tag inv">reikningur</span></div>';
      return '<div class="sk-svc-card"><div class="sk-svc-hd">'+svc.icon+' <b>'+esc(svc.label)+'</b>'+badge+svcSendBtn(y,svc)+wsLink+'</div>'+repRow+invRow+'</div>';
    }
    var yearBlocks=YEARS.map(function(y){
      var cur=(y===NOW); var st=fcStatus(coId,y);
      // Bæði skjölin til → árshausinn grænn líka (sama regla og pillan).
      var yBoth=(repByY[y]||[]).length>0 && (invUtByY[y]||[]).length>0;
      var ycls='sk-yr'+(st==='human'?' sk-yr-ok':yBoth?' sk-yr-ok':st==='claude'?' sk-yr-claude':st==='gap'?' sk-yr-gap':'')+(cur&&!st&&!yBoth?' sk-yr-now':'');
      var mark=st==='human'?'✓ ':yBoth?'✓ ':st==='claude'?'🔵 ':st==='gap'?'🟠 ':'';
      var ttl=st==='human'?('✓ Staðfest '+y+' — tvísmelltu til að merkja „skýrsla vantar" (🟠)')
             :st==='claude'?('Claude yfirfór'+(fcNote(coId,y)?(': '+fcNote(coId,y)):'')+' — tvísmelltu til að staðfesta')
             :st==='gap'?((fcNote(coId,y)||'Skýrsla vantar')+' — tvísmelltu til að fjarlægja flagg')
             :('Tvísmelltu til að staðfesta fact-check '+y+' (aftur = „skýrsla vantar")');
      // 2026-08-07: ÖLL ár fá spjöldin tvö hlið við hlið (skissa Agnars) —
      // eldri ár voru áður þjappaðar línur, en stöðumerkið + punktarnir segja
      // söguna betur og eins alls staðar. cur helst fyrir upphæðir (forCompact).
      var _kort = SERVICES.map(function(svc){return svcCardExpanded(y,svc);}).filter(Boolean);
      var body = '<div class="sk-svc-grid'+(SERVICES.length>2?' sk-3':'')+(_kort.length===1?' sk-solo':'')+'">'+_kort.join('')+'</div>';
      return '<div class="sk-yrblock"><div class="'+ycls+' sk-yr-label" data-yr="'+y+'" title="'+esc(ttl)+'">'+mark+y+'</div>'+body+'</div>';
    }).join('');

    // ── önnur viðhengi strip ──
    // 13.10.2026 (Agnar: „lengja textareitinn í Önnur viðhengi“): nöfn styttust í 20 stafi — nú 70; Brunastál (403) klippir eftir breidd raðarinnar.
    var otherHtml = (other.length
      ? other.map(function(a){ var ic=/\.(jpg|jpeg|png|gif|webp|bmp)$/i.test(a.name)?'🖼':(/\.pdf$/i.test(a.name)?'📄':'📎');
          return attWrapKind('<button type="button" class="sk-doc prog" data-att="'+esc(a.id)+'" title="'+esc(a.name)+'">'+ic+' '+esc(a.name.length>72?a.name.slice(0,70)+'…':a.name)+'</button>', a); }).join('')
      : '') + addChip('', '', '+ Viðhengi');

    var notLinked = !baseId ? '<div class="sk-strip" style="color:var(--ink4);font-size:11.5px">Ekki enn tengt grunnskrá (customers_base)'+(kt?(' · kt '+esc(dash(kt))):'')+' — sjálfvirkar skýrslur birtast þegar tengt.</div>' : '';

    // Quick jump to the Brunahólf Skýrslu-stöð for THIS company (same customers_base
    // across both apps) to fix a report/invoice matched to the wrong site or year.
    var fixLink = baseId ? '<div class="sk-strip" style="justify-content:flex-end"><a href="https://brunaholf.netlify.app/#bakendi/'+baseId+'" target="_blank" rel="noopener" style="font-size:11.5px;font-weight:700;color:var(--ink3);text-decoration:none" title="Laga pörun skýrslna/reikninga við staði í Brunahólf">🔗 Laga pörun í Brunahólf →</a></div>' : '';

    /* ── 📒 HREYFINGAR — allir reikningar staðarins, neðst ─────────────────
       Agnar 01.09.2026: „kannski bara fínt að sýna alveg neðst heildar
       hreyfingarlista með úttektarinvoice. dags. upphæð og in store dags og
       upphæð."

       Árs-grindin fyrir ofan svarar „var þjónustan unnin og rukkuð þetta ár".
       Hún er VILJANDI þröng: búðarsala dettur út (pushInvByService) svo hún
       liti ekki árið grænt. Þessi listi svarar annarri spurningu — „hvað hefur
       þessi staður greitt okkur, hvenær og fyrir hvað" — og felur ekkert.

       Engin ný fyrirspurn: byggt úr sömu `docs`. Ógildir (void) reikningar eru
       ekki taldir, sama regla og annars staðar á kortinu. */
    /* Ef eitthvað MISTÓKST við að sækja er það sagt hér — ofar á kortinu en
       árin sjálf, því annars les maður „vantar" sem staðreynd. */
    var soknBordi = _sokn.length
      ? '<div class="sk-strip" style="background:rgba(192,57,43,.08)"><div class="sk-strip-l" style="color:#c0392b">⚠ Ósótt</div>'
        + '<div class="sk-strip-r"><span class="sk-sub" style="color:#a33">'
        + 'Náði ekki í: <b>' + esc(_sokn.join(', ')) + '</b>. '
        + 'Það sem sýnist vanta hér að neðan gæti verið til — þetta er bilun, ekki gat.'
        + '</span></div></div>'
      : '';

    // 16.12.2026: skjal merkt afrit víkur fyrir frumritinu þegar frumritið er líka á kortinu (dup_of, annars sama
    // númer og upphæð). Standi afritið eitt eftir er það sýnt áfram, svo enginn reikningur hverfur af kortinu.
    var _nrLykill = function(d){ return d.invoice_number ? String(d.invoice_number).trim()+'|'+Math.round(+d.amount||0) : ''; };
    var _frumId = {}, _frumNr = {};
    docs.forEach(function(d){
      if(d.doc_type!=='reikningur' || d.is_duplicate || isVoidInvoiceDoc(d)) return;
      _frumId[d.id] = 1;
      if(_nrLykill(d)) _frumNr[_nrLykill(d)] = 1;
    });
    var _erAfrit = function(d){ return !!d.is_duplicate && (!!_frumId[d.dup_of] || !!_frumNr[_nrLykill(d)]); };
    // 18.12.2026 (leiðrétt eftir ráðgjöf): flokkur-breyting (wire(), hr-teg-edit) MÁ EKKI
    // uppfæra eftir invoice_number ein og sér — R-númer eru EKKI einstök kerfisvítt
    // (sala-reikningar.md: R-000528 á TVEIMUR final sölum). Safna því hér í STAÐINN öllum
    // id-um ÞESSA FYRIRTÆKIS/staðar sem bera sama _nrLykill — nær yfir afrit-raðir án þess
    // að geta snert annað félag.
    // 18.12.2026 (leiðrétt eftir ráðgjöf #2): docs er AÐEINS afmarkað við staðinn þegar `kt`
    // er sannur (filterDocsToLocation keyrir bara þá, sjá ofar) — vanti kennitölu á félagið
    // getur fetchDocs skilað skjölum ANNARS fyrirtækis (sameiginlegt customer_base_id). Því
    // ber _dupIds sjálft, ALLTAF, saman d2.fyrirtaeki_id við d.fyrirtaeki_id — óháð því hvort
    // filterDocsToLocation keyrði.
    var _dupIds = function(d){
      var k = _nrLykill(d); if(!k) return [d.id];
      var fid = d.fyrirtaeki_id;
      var out = [];
      docs.forEach(function(d2){ if(d2.doc_type==='reikningur' && _nrLykill(d2)===k && d2.fyrirtaeki_id===fid) out.push(d2.id); });
      return out.length ? out : [d.id];
    };
    var hreyf = docs.filter(function(d){
      return d.doc_type==='reikningur' && !d._ur_pari && !isVoidInvoiceDoc(d) && !_erAfrit(d);
    }).map(function(d){
      var knd = invoiceServiceKind(d, srcByNum);
      return { d:d, knd:knd,
               dags: String(d.doc_date||'').slice(0,10) || (d.year?String(d.year):''),
               upph: (d.amount!=null && d.amount!=='') ? +d.amount : null };
    }).sort(function(x,y){ return String(y.dags).localeCompare(String(x.dags)); });

    // HR_TEG er sameiginlegt (sjá _parKind hér að ofan) — 25.11.2026 (Agnar): flokkarnir heita
    // Slökkvitæki · Brunakerfi · Verslun (allt keypt eða afgreitt á staðnum); 28.11.2026
    // (Agnar, R-001236): úðaslökkvikerfi er eigin flokkur.
    var hreyfHtml='';
    if(hreyf.length){
      // 17.11.2026 (517): kreditfærður reikningur er sýndur (yfirstrikaður) en ekki talinn með — kreditnótan á sér enga skjalaröð.
      var nKredit = hreyf.filter(function(x){ return x.d && x.d._kredit; }).length;
      var _hlutiFra = function(x){ var h=x.d && x.d._kreditHluti; return (h && x.upph!=null && h.upphaed!=null && Math.abs(x.upph - h.upphaed) <= 2) ? (h.kreditad||0) : 0; };
      var summa = hreyf.reduce(function(n,x){ return n + ((x.d && x.d._kredit) ? 0 : (x.upph||0) - _hlutiFra(x)); }, 0);
      var vantarUpph = hreyf.filter(function(x){ return x.upph==null; }).length;
      hreyfHtml =
        '<div class="sk-strip" style="align-items:flex-start">'+
          '<div class="sk-strip-l" title="Allir reikningar staðarins — líka þeir sem árs-grindin sleppir viljandi (verslun).">📒 Hreyfingar</div>'+
          '<div class="sk-strip-r" style="flex-direction:column;align-items:stretch;gap:0">'+
            hreyf.map(function(x){
              var g = HR_TEG[x.knd] || { i:'🧾', t:'Óflokkað' };
              // 18.12.2026 (Agnar: leyfa að breyta flokki á rangt merktri línu): parað
              // skjal (_parKind brunakerfi/slokkvikerfi) RÆÐUR merkinu óháð þessu vali —
              // sjá invoiceServiceKind() — svo takkinn er samt sýndur en aðvarar um það.
              var _par = x.d && x.d.id!=null ? _parKind[String(x.d.id)] : null;
              var _tegTitle = 'Breyta flokki' + (_par ? ' — ATH: þetta skjal er PARAÐ sem "'+esc(HR_TEG[_par]?HR_TEG[_par].t:_par)+'" og sú pörun ræður birtingu óháð þessu vali' : '');
              // 18.12.2026: sölu-id (ekki bara númer) með svo wire() geti speglað í
              // NÁKVÆMLEGA þá sölu-röð með .eq('id', …) — sjá fetchSolurSrc (m[k].id).
              var _saleNk = numKey(x.d.invoice_number);
              var _saleEntry = _saleNk && srcByNum && srcByNum[_saleNk];
              // 18.12.2026 (leiðrétt eftir ráðgjöf): treysta _saleId AÐEINS þegar salan er
              // staðfest á ÞENNAN stað (customer_id===coId) — sjá athugasemd við fetchSolurSrc.
              // Ótryggt customer_id (null — eldri sölur/kt-víð) eða á öðrum stað: SLEPPA
              // sölu-speglun frekar en að giska; aðalskrifið (customer_documents, dupIds) er
              // samt gert, það er eingöngu þetta auka-spegilskref sem er of ótryggt að treysta.
              var _saleId = (_saleEntry && typeof _saleEntry==='object' && _saleEntry.id!=null && _saleEntry.customer_id===+coId) ? _saleEntry.id : '';
              var _dupIdsStr = _dupIds(x.d).join(',');
              return '<div style="display:flex;align-items:center;gap:8px;padding:3px 0;border-bottom:1px solid var(--brd1,rgba(0,0,0,.06))">'+
                '<button type="button" class="sk-sub hr-teg-edit" data-teg-edit="1" data-doc-id="'+esc(x.d.id)+'" data-dup-ids="'+esc(_dupIdsStr)+'" data-inv="'+esc(x.d.invoice_number||'')+'" data-sale-id="'+esc(_saleId)+'" data-cur="'+esc(x.knd)+'" '+
                  'style="flex:0 0 96px;white-space:nowrap;text-align:left;background:none;border:none;cursor:pointer;color:inherit;font:inherit;padding:0" title="'+_tegTitle+'">'+g.i+' '+esc(g.t)+' ✎</button>'+
                '<span class="sk-sub" style="flex:0 0 86px;white-space:nowrap;font-variant-numeric:tabular-nums">'+esc(x.dags||'—')+'</span>'+
                '<span style="flex:1 1 auto;min-width:0">'+invDocChip(x.d, srcByNum)+'</span>'+
                '<span class="sk-sub" style="flex:0 0 auto;white-space:nowrap;font-variant-numeric:tabular-nums;font-weight:700">'+
                  (x.upph!=null ? esc(fmtKrLoc(x.upph))+' kr' : '<span title="Upphæð ekki skráð á skjalið">—</span>')+
                '</span></div>';
            }).join('')+
            '<div style="display:flex;align-items:center;gap:8px;padding:5px 0 0">'+
              '<span class="sk-sub" style="flex:1 1 auto">'+(hreyf.length-nKredit)+' reikningar'+(nKredit?' · '+nKredit+' kreditfærður (ekki talinn)':'')+
                (vantarUpph? ' · '+vantarUpph+' án skráðrar upphæðar' : '')+'</span>'+
              '<span class="sk-sub" style="font-weight:700;white-space:nowrap;font-variant-numeric:tabular-nums">'+
                esc(fmtKrLoc(summa))+' kr</span>'+
            '</div>'+
          '</div>'+
        '</div>';
    }

    // Skrun/fókus/textaval verndað yfir útskiptin — 199 hafði aldrei þessa vörn.
    var _aftur = (window.Stodugt && Stodugt.vernda) ? Stodugt.vernda(section) : null;
    section.innerHTML = hdr +
      '<div class="sk-strip"><div class="sk-strip-l">📊 Staða eftir ári</div><div class="sk-strip-r">'+ (pills||'<span style="color:var(--ink4);font-size:12px">engin gögn</span>') + monthPillHtml(monthInfo) +'</div></div>'+
      '<div class="sk-svc-grid sk-samn-grid'+(hasSlk?' sk-3':'')+'">'+samnHtml+'</div>'+
      '<div class="sk-yrwrap">'+yearBlocks+
        '<div class="sk-yr-add"><button type="button" class="sk-doc add" data-add-yr-svc="1">+ ár / þjónusta</button>'+
        '<span class="sk-sub">skýrsla og reikningur parast sjálfkrafa eftir ári — nýjasta árið opið, eldri ár samanþjöppuð</span></div>'+
      '</div>'+
      '<div class="sk-strip"><div class="sk-strip-l">📎 Önnur viðhengi</div><div class="sk-strip-r">'+otherHtml+'</div></div>'+
      hreyfHtml + soknBordi + notLinked + fixLink;
    if (_aftur) _aftur();   // strax í SAMA tifi — engin millistaða sést
  }

  function wire(section){
    // Tvísmella á árið → hringa fact-check ársins. Virkar bæði á árs-hausnum
    // (.sk-yr) OG á STAÐA EFTIR ÁRI-pillunni (.sk-pill) — sama ástand, sami
    // hringur, svo hvor leiðin sem er dugar til að leiðrétta rangt ár.
    section.addEventListener('dblclick', async function(e){
      var td=e.target.closest && (e.target.closest('.sk-yr') || e.target.closest('.sk-pill'));
      if(!td) return;
      var coId=+section.dataset.coId; var y=+td.getAttribute('data-yr'); if(!coId||!y) return;
      e.preventDefault(); await fcToggle(coId,y); render(section, coId);
    });
    section.addEventListener('click', async function(e){
      var coId=+section.dataset.coId; if(!coId) return;

      // ✓ Skjala-factcheck (3-stiga) — smellur hringar 0→1→2→0 fyrir EITT skjal.
      // Verður að grípa á undan öllu öðru + stöðva bólun svo smellur á merkið
      // opni EKKI skjalið/PDF-ið (checkmarkið er systkini chip-hlekksins).
      var dfcEl=e.target.closest('[data-dfc]');
      if(dfcEl){
        e.preventDefault(); e.stopPropagation();
        var ddid=dfcEl.getAttribute('data-dfc');
        if(!ddid || ddid==='undefined' || ddid==='null') return;
        await dfcToggle(ddid);
        var dst=dfcStatus(ddid);           // uppfært (eða óbreytt ef vistun brást)
        dfcEl.classList.remove('grey','blue','green');
        dfcEl.classList.add(dfcCls(dst));
        dfcEl.title=dfcTip(dst);
        return;
      }

      // 📅 Skoðunarmánuður — smellur opnar innfellt val, sama mynstur og
      // ovrEditMonth í 153-arsskodun.js, vistar í SÖMU arsskodun_customers
      // blokkina svo Fyrirtæki í Þjónustu sýni breytinguna án viðbótarvinnu.
      var monthBtn=e.target.closest('[data-month-edit]');
      if(monthBtn){
        e.preventDefault();
        if(monthBtn.parentNode && monthBtn.parentNode.querySelector('select[data-month-sel]')) return;
        var curInfo=section._monthInfo||null;
        var cur=curInfo?curInfo.month:0;
        var isManual=curInfo?!!curInfo.manual:false;
        var sel=document.createElement('select');
        sel.setAttribute('data-month-sel','1');
        sel.style.cssText='min-height:30px;padding:3px 8px;border:2px solid #6366f1;border-radius:8px;font:inherit;font-size:12px;background:var(--surface);color:var(--ink1);outline:none;cursor:pointer';
        var opts='<option value="0"'+(cur===0?' selected':'')+'>— enginn —</option>';
        MONTHS_IS.forEach(function(n,i){ opts+='<option value="'+(i+1)+'"'+(cur===i+1?' selected':'')+'>'+n+'</option>'; });
        if(isManual) opts+='<option value="clear">↺ Hreinsa yfirskrift</option>';
        sel.innerHTML=opts;
        monthBtn.replaceWith(sel);
        sel.focus();
        var done=false;
        var cancel=function(){ if(done)return; done=true; render(section, coId); };
        sel.addEventListener('keydown', function(ev){ if(ev.key==='Escape'){ ev.stopPropagation(); cancel(); } });
        sel.addEventListener('blur', function(){ setTimeout(cancel,150); });
        sel.addEventListener('change', async function(){
          if(done) return; done=true;
          var v=sel.value;
          var patch = v==='clear' ? {inspect_month:0, inspect_month_manual:false} : {inspect_month:parseInt(v,10)||0, inspect_month_manual:true};
          var patchWrap={}; patchWrap[String(coId)]=patch;
          var saveObj={}; saveObj[ARS_KEY]=patchWrap;
          var ok=(window.AppSettings&&AppSettings.save) ? await AppSettings.save(saveObj) : false;
          if(!ok){ alert('Vista mistókst'); render(section, coId); return; }
          // 17.09.2026 (yfirferð á þöglum villum): þögnin hér er RÉTT. Gildið
          // sjálft er ÞEGAR vistað og staðfest hér að ofan (ok-athugunin á
          // AppSettings.save, með „Vista mistókst" ef illa fer). Þetta er
          // aðeins auka-færsla í override_log; mistakist hún vantar línu í
          // sögu yfirskrifta en ekkert gildi notandans tapast og ekkert er
          // sagt vistað sem vistaðist ekki.
          try{
            var sbx=SB();
            if(sbx){
              var coObj=getCompany(coId);
              sbx.from('override_log').insert({
                co_id:coId, co_nafn:(coObj&&coObj.nafn)||null, field:'inspect_month',
                old_value:cur?(MONTHS_IS[cur-1]||String(cur)):'—',
                new_value: v==='clear' ? '↺ hreinsað' : (MONTHS_IS[patch.inspect_month-1]||'—'),
                page:'doc-year-grid'
              }).then(function(){},function(){});
            }
          }catch(_){}
          render(section, coId);
        });
        return;
      }

      // 🏷️ Flokkur á Hreyfingar-línu — smellur opnar innfellt val (sama mynstur
      // og 📅 hér að ofan). 18.12.2026 (Agnar: röngum flokki verður að geta
      // breytt, t.d. „Verslun" á R-107956/R-107080 sem áttu að heita „Slökkvitæki").
      var tegBtn=e.target.closest('[data-teg-edit]');
      if(tegBtn){
        e.preventDefault();
        if(tegBtn.parentNode && tegBtn.parentNode.querySelector('select[data-teg-sel]')) return;
        var docId=tegBtn.getAttribute('data-doc-id');
        var dupIds=(tegBtn.getAttribute('data-dup-ids')||String(docId)).split(',').filter(Boolean);
        var saleId=tegBtn.getAttribute('data-sale-id')||'';
        var curKnd=tegBtn.getAttribute('data-cur');
        // 18.12.2026 (leiðrétt eftir ráðgjöf): athuga pörun á ÖLLUM dupIds, ekki bara docId
        // (röðin sem var smellt á) — sé það einmitt AFRIT-röðin sem er pöruð (ekki frumritið),
        // á viðvörunin samt að birtast, því uppfærslan hér fer á allar raðirnar saman.
        var pairType=_anyPairType[String(docId)];
        if(!pairType) for(var _pi=0;_pi<dupIds.length;_pi++){ var _pt=_anyPairType[String(dupIds[_pi])]; if(_pt){ pairType=_pt; break; } }
        if(pairType && !confirm('Þetta skjal er í pörun (document_pairs, tegund „'+pairType+'") við skýrslu/reikning. '+
            'Að breyta flokki getur losað þá pörun. Halda áfram?')) return;
        var tsel=document.createElement('select');
        tsel.setAttribute('data-teg-sel','1');
        tsel.style.cssText='min-height:26px;padding:1px 4px;border:2px solid #6366f1;border-radius:6px;font:inherit;font-size:11px;background:var(--surface);color:var(--ink1);outline:none;cursor:pointer;max-width:120px';
        var topts=Object.keys(HR_TEG).map(function(k){ return '<option value="'+k+'"'+(k===curKnd?' selected':'')+'>'+HR_TEG[k].i+' '+esc(HR_TEG[k].t)+'</option>'; }).join('');
        tsel.innerHTML=topts;
        tegBtn.replaceWith(tsel);
        tsel.focus();
        var tdone=false;
        var tcancel=function(){ if(tdone)return; tdone=true; render(section, coId); };
        tsel.addEventListener('keydown', function(ev){ if(ev.key==='Escape'){ ev.stopPropagation(); tcancel(); } });
        tsel.addEventListener('blur', function(){ setTimeout(tcancel,150); });
        tsel.addEventListener('change', async function(){
          if(tdone) return; tdone=true;
          var val=tsel.value;
          tsel.disabled=true;
          try{
            var sbx=SB(); if(!sbx) throw new Error('Engin gagnabankatenging');
            // Uppfæra eftir id-lista (dupIds, safnað við teikningu úr ÞESSA fyrirtækis/
            // staðar docs-fylki — sjá _dupIds ofar), EKKI eftir invoice_number eitt og sér:
            // R-númer eru EKKI einstök kerfisvítt (sala-reikningar.md: R-000528 á TVEIMUR
            // final sölum) — .eq('invoice_number', …) hefði getað breytt skjali ANNARS
            // fyrirtækis sem deilir sama númeri fyrir slysni. .in('id', dupIds) nær samt
            // yfir hljóðar tvíteknar raðir (_erAfrit) ÞESSA korts, án þeirrar áhættu.
            var up1 = await sbx.from('customer_documents').update({vidskiptategund:val}).in('id',dupIds).select('id');
            if(up1.error) throw up1.error;
            // RLS getur hljóðlega síað UPDATE út (ekkert villa, engin röð breytt) — það
            // má ALDREI sýnast sem „✓ uppfært" (sjá 2026-11-28-athugasemd hér fyrir neðan
            // um nákvæmlega þessa þögn í eldra flæðinu).
            if(!up1.data || !up1.data.length){
              // 18.12.2026 (leiðrétt eftir ráðgjöf netvordur): skrá í villuskrána (309) líka —
              // áður fór þessi bilun EINGÖNGU í alert(), ósýnileg vaktinni. Aldrei kt í texta.
              try{ if(window.logProblem) window.logProblem('hreyf_teg_breyting_failed', 'docId '+docId+': engin röð uppfærðist'); }catch(_){}
              throw new Error('Engin röð uppfærðist (RLS eða rangt skjal) — ekkert vistað');
            }
            // 18.12.2026 (leiðrétt eftir ráðgjöf): HELMINGUR dupIds má heldur ekki sýnast
            // full „✓ uppfært" — t.d. ef RLS stöðvar eina af tveimur afrit-röðum þegjandi.
            if(up1.data.length < dupIds.length){
              try{ if(window.logProblem) window.logProblem('hreyf_teg_breyting_failed', 'docId '+docId+': '+up1.data.length+' af '+dupIds.length+' dupIds uppfærðust'); }catch(_){}
              throw new Error('Aðeins '+up1.data.length+' af '+dupIds.length+' röðum uppfærðist (RLS?) — athugaðu handvirkt');
            }
            // Spegla í solur EFTIR id (ekki num — numKey-samsvörun er ónákvæm þegar
            // númeraform skjalsins og sölunnar eru ekki stafrétt eins). Ekki þögul eins
            // og upprunalega mynstrið í 11-bokhalds-yfirlit.js: mistakist speglun er
            // Agnar sagt frá, því tekjureglur (_tekjulidir.cjs o.fl.) lesa solur.
            // 18.12.2026 (leiðrétt eftir ráðgjöf kodafraedingur): Toast (js/utils.js) er EIN
            // deild DOM-eining — seinna Toast.show() yfirskrifar það fyrra samstundis, ekkert
            // raðast. Viðvörunin um mistekna sölu-speglun hvarf því ALLTAF strax á eftir undir
            // skilyrðislausu „✓ Flokkur uppfærður" fyrir neðan. Safnað í eitt skilaboð í staðinn.
            var _speglVilla = '';
            if(saleId){
              try{
                var up2=await sbx.from('solur').update({vidskiptategund:val}).eq('id',saleId).select('id');
                if(up2.error || !up2.data || !up2.data.length){
                  _speglVilla = (up2.error&&up2.error.message)||'engin röð breyttist';
                  try{ if(window.logProblem) window.logProblem('hreyf_teg_breyting_failed', 'saleId '+saleId+': speglun í solur mistókst — '+_speglVilla); }catch(_){}
                }
              }catch(e2){
                _speglVilla = String((e2&&e2.message)||e2).slice(0,160);
                try{ if(window.logProblem) window.logProblem('hreyf_teg_breyting_failed', 'saleId '+saleId+': speglun í solur kastaði — '+_speglVilla); }catch(_){}
              }
            }
            try{
              var coObj2=getCompany(coId);
              sbx.from('override_log').insert({
                co_id:coId, co_nafn:(coObj2&&coObj2.nafn)||null, field:'vidskiptategund',
                old_value:(HR_TEG[curKnd]?HR_TEG[curKnd].t:curKnd)||'—', new_value:(HR_TEG[val]?HR_TEG[val].t:val)||'—',
                page:'doc-year-grid'
              }).then(function(){},function(){});
            }catch(_){}
            if(window.Toast && Toast.show) Toast.show(_speglVilla ? '⚠ Flokkur vistaður á skjalið en speglun í sölu mistókst: '+_speglVilla : '✓ Flokkur uppfærður');
          }catch(err){ alert('Villa við að breyta flokki: '+(err.message||err)); }
          render(section, coId);
        });
        return;
      }

      // 🔥 Þjónustusíða → opnar patch 274's sérhæfðu Brunakerfi-yfirlitssíðu
      // fyrirtækisins (skoðunarskýrsluform, verð, búnaðarskrá) — sama gögn,
      // sérhæfðara vinnusvæði. Aðskilið kort, ein-smells hlekkur á milli.
      var kfEl=e.target.closest('[data-open-kerfi]');
      if(kfEl){
        e.preventDefault();
        var fb=document.querySelector('#p2-flipar button[data-t="'+kfEl.getAttribute('data-open-kerfi')+'"]');
        if(fb) fb.click();
        return;
      }
      var slkEl=e.target.closest('[data-open-slk]');
      if(slkEl){
        e.preventDefault();
        var tb=document.querySelector('#_sks-tabs ._sks-tab[data-flipi="slokk"]');
        if(tb){ tb.click(); try{ tb.scrollIntoView({block:'start',behavior:'smooth'}); }catch(_){} }
        return;
      }
      var wsEl=e.target.closest('[data-open-bkc]');
      if(wsEl){
        e.preventDefault();
        if(window.BrunakerfiFyrirtaeki && BrunakerfiFyrirtaeki.open) BrunakerfiFyrirtaeki.open(coId);
        else alert('Brunakerfi þjónustusíðan hlóðst ekki — endurhladdu síðuna.');
        return;
      }

      // 📧 Senda — opnar póst-ritilinn (patch 254) með hökum fyrir úttektarskýrslu
      // og reikning ársins + breytanlegan staðlaðan texta. Sent gegnum Gmail.
      // Hver þjónustukort hefur SITT EIGIÐ Senda (data-send-kind) — sendir bara
      // þá skýrslu + reikninginn sem er tengdur ÞEIRRI þjónustu þetta ár, ekki
      // bæði slökkvitæki og brunakerfi í einu.
      // Senda þjónustusamning (25.09.2026). Útfyllt skjöl eru teiknuð í PDF á staðnum
      // (DocTemplates.buildFilledPdfBase64); skráð skjöl fara sem Drive/geymslu-viðhengi.
      var samnSend=e.target.closest('[data-send-samn]');
      if(samnSend){
        e.preventDefault(); e.stopPropagation();
        if(!(window.ReceiptSender && ReceiptSender.compose)){ alert('Póstgluggi ekki tiltækur'); return; }
        var sKind=samnSend.getAttribute('data-send-samn');
        var sMeta=section._sendCo||{}, sNafn=sMeta.nafn||'';
        var sEmail='';
        try{ var sb2=SB(); if(sb2 && sMeta.coId){ var er2=await sb2.from('fyrirtaeki').select('netfang').eq('id',sMeta.coId).maybeSingle(); if(er2&&er2.data&&er2.data.netfang) sEmail=String(er2.data.netfang).trim(); } }catch(_){}
        try{ if(window.Vidtakandi && sMeta.coId){ var v2=await Vidtakandi.fyrir({ coId:sMeta.coId, netfang:sEmail }); if(v2) sEmail=v2.to||''; } }catch(_){}
        var sVal=(section._samnSend&&section._samnSend[sKind])||{ docs:[], filled:[] };
        var sChoices=[];
        // buildFilledPdfBase64 skilar ÞEGAR { filename, content } — ekki pakka aftur.
        sVal.filled.forEach(function(r){
          sChoices.push({ label:'📜 '+(r.name||r.template_name||'Þjónustusamningur'), checked:true, build:function(){
            if(!(window.DocTemplates && DocTemplates.buildFilledPdfBase64)) return null;
            return DocTemplates.buildFilledPdfBase64(r.id); } });
        });
        // Skráð skjöl: `samn`-færsla er annaðhvort { src:'doc', d } eða { a:<viðhengi> }.
        sVal.docs.forEach(function(d){
          var heiti = samnLabel(d) || 'Þjónustusamningur';
          sChoices.push({ label:'📜 '+heiti, checked:true, build:function(){
            return entryAttachment(d.src==='doc' ? d.d : { _att:d.a }, heiti+'.pdf'); } });
        });
        if(!sChoices.length){ alert('Enginn samningur til að senda.'); return; }
        ReceiptSender.compose({ kodi: 'SV-07',
          title:'Senda þjónustusamning — '+sNafn,
          to:sEmail,
          subject:'Þjónustusamningur — Slökkvitæki ehf',
          bodyText:(window.ReceiptSender.standardText && ReceiptSender.standardText('samningur',{ nafn:sNafn })) || '',
          attachmentChoices:sChoices,
        });
        return;
      }

      var sendEl=e.target.closest('[data-send-year]');
      if(sendEl){
        e.preventDefault();
        if(!(window.ReceiptSender && ReceiptSender.compose)){ alert('Póst-ritillinn hlóðst ekki — endurhladdu síðuna.'); return; }
        var y=sendEl.getAttribute('data-send-year');
        var kind=sendEl.getAttribute('data-send-kind');
        var rep, bru, inv;
        if(kind==='brunakerfi'){
          bru=(section._bruByY && section._bruByY[y]||[])[0];
          inv=(section._resolved && section._resolved[y+'|brunakerfi'] && section._resolved[y+'|brunakerfi'].inv)||null;
        } else if(kind==='uttekt'){
          rep=(section._repByY && section._repByY[y]||[])[0];
          inv=(section._resolved && section._resolved[y+'|uttekt'] && section._resolved[y+'|uttekt'].inv)||null;
        } else {
          // fallback (shouldn't happen post-redesign, kept for safety)
          rep=(section._repByY && section._repByY[y]||[])[0];
          bru=(section._bruByY && section._bruByY[y]||[])[0];
          inv=(section._invByY && section._invByY[y]||[])[0];
        }
        var meta=section._sendCo||{}; var nafn=meta.nafn||'';
        // Netfang forfyllt af fyrirtækinu (má breyta í glugganum).
        var email=''; try{ var sb=SB(); if(sb && meta.coId){ var er=await sb.from('fyrirtaeki').select('netfang').eq('id', meta.coId).maybeSingle(); if(er&&er.data&&er.data.netfang) email=String(er.data.netfang).trim(); } }catch(_){}
        // 2026-09-18 (Agnar): tengiliður hússins sjálfs er FYRSTUR; umsjónaraðili sem vill engan póst
        // (Eignaumsjón — aðeins rafræn skjöl í heimabanka) fær engan. Sjá 381-vidtakandi.js. Aðeins
        // forfylling — Agnar sér viðtakandann í glugganum og getur breytt áður en sent er.
        var _vt=null; try{ if(window.Vidtakandi && meta.coId){ _vt=await Vidtakandi.fyrir({ coId: meta.coId, netfang: email }); if(_vt) email=_vt.to||''; } }catch(_){ _vt=null; }
        if(_vt && _vt.skyring) try{ Vidtakandi.merkja(_vt); }catch(_){}
        // Hakað val — notandinn velur hvað fer með (🧯 úttektarskýrsla ·
        // 🔥 brunakerfisskýrsla · 🧾 reikningur) og svo opnast venjulegi póst-glugginn.
        var hasFile=function(x){ return x && ((x.drive_file_id && String(x.drive_file_id).indexOf('sb:')!==0) || x.storage_path || (x._att && x._att.path)); };
        var choices=[];
        if(hasFile(rep)) choices.push({ label:'🧯 Úttektarskýrsla '+y, checked:true, build:function(){ return entryAttachment(rep,'Úttektarskýrsla '+y+'.pdf'); } });
        if(hasFile(bru)) choices.push({ label:'🔥 Brunakerfisskýrsla '+y, checked:true, build:function(){ return entryAttachment(bru,'Brunakerfisskýrsla '+y+'.pdf'); } });
        // „Nothing disappears" (Agnar): reikningur má ALDREI detta úr búnti þótt hann
        // eigi ekkert Drive-PDF.
        // 16.12.2026 (d79997c1): eigi reikningurinn sölu ræður SALAN, eins og á öðrum sendileiðum (253/311):
        // ReceiptSender.invoiceAttachment (254/517) notar vistaða PDF-ið aðeins ef það stemmir við söluna, teiknar annars
        // úr henni og sendir aldrei kreditfærðan reikning. Vistaða skráin er hengd beint við aðeins þegar engin sala er til.
        var invSid = inv ? (inv._saleId || (section._saleIdByNum||{})[numKey(chipInvNum(inv))]) : null;
        // Reikningur úr pari er á öðrum stað eða annarri kennitölu: boðinn, en aldrei hakaður sjálfgefið.
        var urPari=!!(inv && inv._ur_pari), urTxt=urPari?' (skráður á annan stað eða kennitölu)':'';
        if(invSid && window.ReceiptSender && ReceiptSender.invoiceAttachment){
          choices.push({ label:'🧾 Reikningur '+(inv.invoice_number||chipInvNum(inv)||y)+urTxt, checked:!urPari, build:function(){ return ReceiptSender.invoiceAttachment(invSid); } });
        } else if(hasFile(inv)){
          choices.push({ label:'🧾 Reikningur '+(inv&&inv.invoice_number?inv.invoice_number:y)+urTxt, checked:!urPari, build:function(){ return entryAttachment(inv,'Reikningur '+y+'.pdf'); } });
        }
        if(!choices.length){ alert('Engin skjöl til að senda fyrir '+y+'.'); return; }
        ReceiptSender.compose({ kodi: 'SV-07',
          title:'Senda — '+nafn,
          to:email,
          subject:(rep?'Úttektarskýrsla':bru?'Brunakerfisskýrsla':'Reikningur')+' '+y+' — Slökkvitæki ehf',
          bodyText:ReceiptSender.standardText(rep?'skyrsla':bru?'brunakerfi':'reikningur', { nafn:nafn, ar:y }),
          attachmentChoices:choices,
        });
        return;
      }

      // 👁 Skoða — opnar völdu skrána (Drive/storage) svo hægt sé að staðfesta
      // að hún tilheyri ÞESSARI byggingu/tímabili áður en smellt er á Tengja.
      var peekEl=e.target.closest('[data-link-peek]');
      if(peekEl){
        e.preventDefault();
        var pk=peekEl.getAttribute('data-link-peek').split('|');
        var psel=section.querySelector('[data-link-sel="'+pk[0]+'|'+pk[1]+'"]');
        var pidx=psel && psel.value!=='' ? +psel.value : null;
        if(pidx==null) return;
        var pArr=(section._resolved && section._resolved[+pk[0]+'|'+pk[1]] && section._resolved[+pk[0]+'|'+pk[1]].invCandidates)||[];
        var pinv=pArr[pidx];
        var purl=pinv?docUrl(pinv):'';
        if(purl){ window.open(purl, '_blank', 'noopener'); return; }
        // 2026-08-18 (Agnar, Icecom: „nú vill reikningurinn ekki opnast … pirrandi
        // að þurfa að fara á sölusíðu og leita aftur"): ekkert PDF EN reikningurinn
        // er til sem sölu-röð → opna hann beint úr sölunni (sama og data-invopen),
        // í stað þess að segja „ekkert til". Notandinn þarf ekki lengur að fara á
        // Sölu-síðuna og leita handvirkt.
        if(pinv && pinv.invoice_number){ await openInvFromSale(pinv.invoice_number, coId, pinv); return; }
        alert('Engin skrá tengd þessari sölu — hún kemur bara úr Sölu-skráningu, ekkert PDF til að skoða.');
        return;
      }

      // 🔗 Tengja handvirkt — ambiguous year (multiple invoices / reports that
      // year) where the auto-heuristic wouldn't guess confidently. Persists
      // into document_pairs with matched_by='manual' so it's a durable link
      // from here on, same as the auto-resolved case.
      // Óháð rýni 17.11 (2): parskipti eftir kredit — aðeins við smell og staðfestingu; skráð hver og hvenær.
      var ksEl=e.target.closest('[data-kredit-skipti]');
      if(ksEl){
        e.preventDefault();
        var kk=ksEl.getAttribute('data-kredit-skipti').split('|'), kr=section._resolved && section._resolved[+kk[0]+'|'+kk[1]];
        var tl=kr && kr.kreditTillaga; if(!tl) return;
        var hver=(window.CurrentUser && CurrentUser.name) || (function(){ try{ var pr=window.UserAuth&&UserAuth.getProfile&&UserAuth.getProfile(); return pr&&(pr.nafn||pr.name||pr.email); }catch(_){ return null; } })() || 'óþekktur notandi';
        var spurn='Festa '+tl.nyrNr+' sem reikning ársins '+kk[0]+'?\n\nParið bendir núna á '+tl.gamallNr+', sem var kreditfærður með '+tl.kredit+'. Gamla tengingin er skráð í athugasemd parsins (afturkræft).';
        var ja=(window.Confirm && Confirm.show) ? await Confirm.show(spurn, { okText:'Festa', cancelText:'Hætta við' }) : confirm(spurn);
        if(!ja) return;
        var bId=null; try{ bId=await baseIdFyrirFelag(coId, (getCompany(coId)||{}).kennitala); }catch(_){}
        if(!bId){ alert('Fyrirtækið er ekki tengt grunnskrá (customers_base).'); return; }
        ksEl.disabled=true; ksEl.textContent='Vista…';
        var okk=await savePair(bId, +kk[0], kk[1], coId, { invoice_doc_id: tl.nyrId, solur_id: null, matched_by: 'kredit_skipti',
          status: (tl.repId!=null ? 'klarad' : 'vantar_skyrslu'),
          notes: 'Reikningur parsins (skjal #'+tl.gamallId+', '+tl.gamallNr+') var kreditfærður með '+tl.kredit+'; '+tl.nyrNr+' festur af '+hver+' '+new Date().toISOString().slice(0,16).replace('T',' ') });
        if(!okk){ alert('Tenging vistaðist ekki — reyndu aftur.'); ksEl.disabled=false; ksEl.textContent='🔗 Festa '+tl.nyrNr+' sem reikning ársins'; return; }
        render(section, coId);
        return;
      }
      var linkSaveEl=e.target.closest('[data-link-save]');
      if(linkSaveEl){
        e.preventDefault();
        var lk=linkSaveEl.getAttribute('data-link-save').split('|'), ly=+lk[0], lkind=lk[1];
        var sel=section.querySelector('[data-link-sel="'+lk[0]+'|'+lkind+'"]');
        var idx=sel && sel.value!=='' ? +sel.value : null;
        if(idx==null) return;
        var invArr=(section._resolved && section._resolved[ly+'|'+lkind] && section._resolved[ly+'|'+lkind].invCandidates)||[];
        var inv=invArr[idx]; if(!inv) return;
        var repArr=(lkind==='brunakerfi'?section._bruByY:section._repByY)[ly]||[];
        var rep=repArr[0];
        var baseId=null; try{ var k=(getCompany(coId)||{}).kennitala; baseId=await baseIdFyrirFelag(coId, k); }catch(_){}
        if(!baseId){ alert('Fyrirtækið er ekki tengt grunnskrá (customers_base) — hægt er að laga pörun í Brunahólf í staðinn.'); return; }
        linkSaveEl.disabled=true; linkSaveEl.textContent='Vista…';
        // Reikningurinn er þrenns konar: skjal (invoice_doc_id), sölu-röð eða
        // viðhengi (hvort tveggja solur_id). Áður fóru tvö síðari tilvikin inn
        // sem null — valið hvarf og veljarinn kom aftur. Nú er réttur lykill
        // vistaður, og tóm tenging er ALDREI vistuð þegjandi.
        var _docId = (inv && !inv._att && !inv._fromSolur && inv.id!=null) ? inv.id : null;
        var _saleId = null;
        if(inv){
          if(inv._saleId!=null) _saleId=inv._saleId;
          else {
            var _map=section._saleIdByNum||{};
            var _k=numKey(inv.invoice_number||chipInvNum(inv));
            if(_k && _map[_k]!=null) _saleId=_map[_k];
          }
        }
        // _att viðhengi hafa ekkert id í customer_documents né í _saleIdByNum —
        // reynum live-uppflettingu í báðar töflur áður en við gefumst upp.
        // numKey strip-ar leiðandi núll svo 'R-000107592' og 'R-107592' gefa '107592'.
        if(_docId==null && _saleId==null && inv && inv._att){
          var _attNum=numKey(chipInvNum(inv));
          if(_attNum && sb){
            linkSaveEl.textContent='Leita…';
            try{
              var _cdRs=await sb.from('customer_documents').select('id,invoice_number').ilike('invoice_number','%'+_attNum).limit(5);
              if(_cdRs&&_cdRs.data){
                var _cdMatch=_cdRs.data.find(function(r){ return numKey(r.invoice_number)===_attNum; });
                if(_cdMatch) _docId=_cdMatch.id;
              }
            }catch(_){}
            if(_docId==null){
              try{
                var _slRs=await sb.from('solur').select('id,num').ilike('num','%'+_attNum).limit(5);
                if(_slRs&&_slRs.data){
                  var _slMatch=_slRs.data.find(function(r){ return numKey(r.num)===_attNum; });
                  if(_slMatch) _saleId=_slMatch.id;
                }
              }catch(_){}
            }
            linkSaveEl.textContent='🔗 Tengja';
          }
        }
        if(_docId==null && _saleId==null){
          alert('Þessi reikningur er hvorki skjal í skjalasafninu né sala á þessari kennitölu, svo ekkert er hægt að vista.\n\nSkráðu hann á Sölu-síðunni fyrst — þá er hægt að tengja hann hér.');
          linkSaveEl.disabled=false; linkSaveEl.textContent='🔗 Tengja'; return;
        }
        var _patch={ report_doc_id: (rep&&!rep._att)?rep.id:null, invoice_doc_id:_docId, status:'klarad', matched_by:'manual' };
        if(_saleId!=null) _patch.solur_id=_saleId;
        var saved = await savePair(baseId, ly, lkind, coId, _patch);
        if(!saved){ alert('Tenging vistaðist ekki — reyndu aftur eða láttu Agnar vita.'); linkSaveEl.disabled=false; linkSaveEl.textContent='🔗 Tengja'; return; }
        render(section, coId);
        return;
      }
      // + ár / þjónusta — bæta við skýrslu/reikningi fyrir ár eða þjónustu sem
      // ekki er þegar í listanum (t.d. brunakerfisþjónusta sem er nýhafin).
      var addYrSvc=e.target.closest('[data-add-yr-svc]');
      if(addYrSvc){
        e.preventDefault();
        var yStr=prompt('Fyrir hvaða ár?', String(NOW)); if(!yStr) return;
        var yNum=parseInt(yStr,10); if(!(yNum>=2000&&yNum<=NOW+1)){ alert('Ógilt ár'); return; }
        var svcAns=prompt('Þjónusta:\n1 = Slökkvitækjaþjónusta\n2 = Brunakerfisþjónusta\n\n1 eða 2:', '1');
        var svcKind = svcAns==='2' ? 'brunakerfi' : 'skyrsla';
        if(!(window.CompanyAttachments&&CompanyAttachments.pick)){ alert('Skjalakerfi ekki tilbúið — endurhladdu síðuna.'); return; }
        await CompanyAttachments.pick(coId, { year:String(yNum), kind:svcKind });
        render(section, coId);
        return;
      }
      var pickEl=e.target.closest('[data-pick]');
      if(pickEl){
        e.preventDefault();
        if(!(window.CompanyAttachments&&CompanyAttachments.pick)){ alert('Skjalakerfi ekki tilbúið — endurhladdu síðuna.'); return; }
        var kind=pickEl.getAttribute('data-kind')||undefined;
        var year=pickEl.getAttribute('data-year')||undefined;
        await CompanyAttachments.pick(coId, {year:year, kind:kind});
        render(section, coId);
        return;
      }
      var kindEl=e.target.closest('[data-kind-att]');
      if(kindEl){
        e.preventDefault(); e.stopPropagation();
        var kf=attList(coId).find(function(x){return x.id===kindEl.getAttribute('data-kind-att');});
        if(!kf) return;
        openKindDialog(kf, async function(k){
          try{ if(window.CompanyAttachments&&CompanyAttachments.setKind) await CompanyAttachments.setKind(coId, kf.id, k); }catch(err){ console.warn('[199] tegund vistaðist ekki', err); }
          render(section, coId);
        });
        return;
      }
      var delEl=e.target.closest('[data-del]');
      if(delEl){
        e.preventDefault();
        var id=delEl.getAttribute('data-del');
        var f=attList(coId).find(function(x){return x.id===id;});
        if(!f) return;
        var ok = (window.Confirm&&Confirm.show) ? await Confirm.show('Eyða viðhengi „'+f.name+'"?') : window.confirm('Eyða viðhengi „'+f.name+'"?');
        if(ok){ await CompanyAttachments.delete(coId, f); render(section, coId); }
        return;
      }
      // Delete a customer_documents entry (wrong name / wrong year). Removes the
      // record from the page; the underlying Drive file is left in Drive.
      //
      // 2026-08-11 (Agnar: „I cant remove some auto generated stuck fake invoice
      // in many companys"): ✕ gerði EKKERT á mörgum skráningum og sagði ekki af
      // hverju. Tvær ástæður, báðar lagaðar hér:
      //
      //  1. `document_pairs` vísar í `customer_documents` með ON DELETE NO ACTION
      //     (bæði invoice_doc_id og report_doc_id). Sé skjalið PARAÐ hafnar
      //     Postgres eyðingunni. Mælt 2026-08-11: 80 af 167 „Stólpi
      //     reikningayfirlit"-röðunum voru læstar svona — sjálfvirki pörunar-
      //     triggerinn (sjá CLAUDE.md) parar þær um leið og þær verða til.
      //  2. supabase-js KASTAR ekki á PostgREST-villu — það skilar {data,error}.
      //     Gamla try/catch-ið greip því aldrei neitt, villan hvarf þegjandi og
      //     chippið kom óbreytt til baka. Þess vegna leit þetta út eins og „fast".
      //
      // Nú er parið losað FYRST (nullum bara þessa hlið; parið sjálft fer ef
      // hvorug hliðin er eftir) og svo eytt — og `error` er LESIÐ, ekki vonað.
      var delDoc=e.target.closest('[data-deldoc]');
      if(delDoc){
        e.preventDefault();
        var did=delDoc.getAttribute('data-deldoc');
        if(!did || did==='undefined' || did==='null'){ alert('Þessi færsla á sér enga skráningu til að eyða (kemur beint úr Sölu).'); return; }
        var ok2 = (window.Confirm&&Confirm.show) ? await Confirm.show('Eyða þessari skráningu af síðunni?\n(skjalið sjálft helst í Google Drive)') : window.confirm('Eyða þessari skráningu af síðunni?');
        if(ok2){
          var sb=SB();
          if(sb){
            try{
              // (1) losa pörin sem vísa í skjalið — annars hafnar FK-in eyðingunni.
              var pr=await sb.from('document_pairs').select('id,report_doc_id,invoice_doc_id')
                .or('report_doc_id.eq.'+did+',invoice_doc_id.eq.'+did);
              if(pr.error) throw pr.error;
              for(var pi=0; pi<(pr.data||[]).length; pi++){
                var pRow=pr.data[pi];
                var keepRep = String(pRow.report_doc_id)===String(did) ? null : pRow.report_doc_id;
                var keepInv = String(pRow.invoice_doc_id)===String(did) ? null : pRow.invoice_doc_id;
                var res;
                if(keepRep==null && keepInv==null){
                  // Parið er tómt eftir losunina — engin ástæða til að geyma það.
                  res=await sb.from('document_pairs').delete().eq('id', pRow.id);
                } else {
                  res=await sb.from('document_pairs').update({
                    report_doc_id: keepRep,
                    invoice_doc_id: keepInv,
                    status: keepInv==null ? 'vantar_reikning' : 'vantar_skyrslu',
                    matched_by: 'manual_unlink'
                  }).eq('id', pRow.id);
                }
                if(res && res.error) throw res.error;
              }
              // (2) eyða skjalaskráningunni sjálfri.
              var dr=await sb.from('customer_documents').delete().eq('id', did);
              if(dr.error) throw dr.error;
            }catch(err){
              alert('Villa við eyðingu: '+((err&&(err.message||err.hint||err.details))||err));
            }
          }
          render(section, coId);
        }
        return;
      }
      var filledEl=e.target.closest('[data-filled]');
      if(filledEl){   // vistadur thjonustusamningur (DocTemplates) a samningskortinu
        e.preventDefault();
        if(window.DocTemplates && DocTemplates.openFilled) DocTemplates.openFilled(filledEl.getAttribute('data-filled'));
        return;
      }
      var attEl=e.target.closest('[data-att]');
      if(attEl){
        e.preventDefault();
        var aid=attEl.getAttribute('data-att');
        var a=attList(coId).find(function(x){return x.id===aid;});
        if(a&&window.CompanyAttachments&&CompanyAttachments.openPreview) CompanyAttachments.openPreview(a);
        return;
      }
      // Skjalalaus reikningsskráning sem á sölu-röð (t.d. R-000419) → opna
      // reikninginn í innbyggðu yfirlagi (iframe) beint úr sölunni (sama mót og
      // „Prenta aftur" í Kröfu yfirliti) — ekki window.open (fór út úr appinu á síma).
      var invEl=e.target.closest('[data-invopen]');
      if(invEl){
        e.preventDefault();
        await openInvFromSale(invEl.getAttribute('data-invopen'), coId);
        return;
      }
    });
    // Enable the "🔗 Tengja" button only once an invoice is actually picked
    // in its neighbouring <select> (both live in the same .sk-link-wrap).
    section.addEventListener('change', function(e){
      var sel=e.target.closest && e.target.closest('[data-link-sel]'); if(!sel) return;
      var btn=sel.parentElement && sel.parentElement.querySelector('[data-link-save]');
      if(btn) btn.disabled = (sel.value==='');
      var peek=sel.parentElement && sel.parentElement.querySelector('[data-link-peek]');
      if(peek) peek.disabled = (sel.value==='');
    });
  }

  function inject(){
    var main=document.getElementById('companies-main'); if(!main) return;
    var coId=getCompanyId(); if(!coId) return;
    var existing=main.querySelector('._dyg-section');
    if(existing){ if(String(existing.dataset.coId)!==String(coId)){ existing.dataset.coId=coId; render(existing,coId); } return; }
    var section=document.createElement('div');
    section.className='_dyg-section sk-card';
    section.dataset.coId=coId;
    wire(section);
    // Place at the bottom of the detail (after pricing / cost sections).
    var cat=main.querySelector('._cat-section');
    if(cat) main.insertBefore(section, cat); else main.appendChild(section);
    render(section, coId);
  }

  var _t=0;
  // 18.09.2026 — sama mæling og í 311: hver DOM-breyting núllstillti 500 ms
  // teljarann, svo spjaldið beið eftir ÞÖGN og netköllin hófust 1,5 s eftir opnun.
  // `inject()` er sjálfsamhliða (sjá athugasemdina neðar: „skilar strax þegar
  // spjaldið á sama félagi er þegar á sínum stað"), svo það má keyra á fremstu
  // brún. Teljarinn heldur áfram að laga staðsetninguna á þeirri öftustu.
  var mo=new MutationObserver(function(){ inject(); clearTimeout(_t); _t=setTimeout(inject, 500); });
  (function start(){ var main=document.getElementById('companies-main'); if(!main){ setTimeout(start,800); return; } mo.observe(main,{childList:true}); inject(); })();
  // 2026-09-11 — „📁 Skjöl & viðhengi" birtist EKKI á prófílnum, hvorki á framleiðslu né staðbundið
  // (#company/848 mælt: ._dyg-section ekki til; tilbúin breyting beint á #companies-main kveikti ekkert).
  // Sama rót og 113/255 fengu lækningu við 09.09.2026: MutationObserver-inn var EINA kveikjan og
  // endurreyndi aldrei — hér er hann bundinn við #companies-main-hnútinn sem var til við ræsingu,
  // og þegar þeim hnúti er skipt út heyrir hann aldrei aftur neitt. Sami vörður og 113: tifari sem
  // kostar eitt querySelector; inject() skilar strax þegar spjaldið á sama félagi er þegar á sínum stað.
  setInterval(function(){
    var v=document.getElementById('view-companies');
    if(v && !v.classList.contains('active')) return;
    inject();
  }, 1200);
  // Re-render when a manual attachment is added/changed (patch 111 dispatches this).
  document.addEventListener('attachment-year-changed', function(){
    var s=document.querySelector('._dyg-section'); if(s) render(s, +s.dataset.coId);
  });
  // 2026-08-09 (Agnar: „þarf að force reset og finna fyrirtækið aftur") — inject()
  // teiknaði AÐEINS þegar coId breyttist, svo að koma til baka á SAMA fyrirtæki
  // eftir að reikningur/skýrsla varð til (t.d. R-719 í Klára-að-senda-flæðinu)
  // skildi spjaldið eftir gamalt; fellilistinn sá ekki nýja reikninginn og eina
  // leiðin var hard reload. fetchDocs() er alltaf ferskt — það var bara aldrei
  // KALLAÐ aftur. Þrír kveikjarar (allir debounced á sama tímamæli):
  //   • hashchange        — notandinn kom til baka á fyrirtækið í SPA-leiðsögninni
  //   • visibilitychange  — annar flipi/annað tæki skrifaði á meðan
  //   • customer-doc-written — skýrsla/reikningur varð til í þessari lotu
  //     (168/273/274 dispatch-a þennan atburð eftir vel heppnað insert)
  function _dygRefresh(){
    var s=document.querySelector('._dyg-section'); if(!s) return;
    var id=getCompanyId(); if(!id || String(id)!==String(s.dataset.coId)) return;
    render(s, +s.dataset.coId);
  }
  var _dygRT=0;
  function _dygRefreshSoon(){ clearTimeout(_dygRT); _dygRT=setTimeout(_dygRefresh, 250); }
  // 01.10.2026: hashchange og visibilitychange sóttu öll skjöl fyrirtækisins
  // aftur þó þau væru þegar á skjánum. Skrift (skýrsla/reikningur) endurhleður
  // áfram. Endurnýja rífur prófílinn og inject() sækir einu sinni.
  document.addEventListener('customer-doc-written', _dygRefreshSoon);

  if(!document.getElementById('sk-card-css')){
    var css=[
      '.sk-card{background:var(--surface);border:1px solid var(--brd);border-radius:14px;margin:14px 0;overflow:hidden;box-shadow:0 1px 3px rgba(16,24,40,.04)}',
      '.sk-h{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 15px;border-bottom:1px solid var(--brd)}',
      '.sk-h h3{margin:0;font-size:15px;font-weight:800;color:var(--ink1);display:flex;align-items:center;gap:8px}',
      '.sk-add-btn{font-size:12px;font-weight:700;border:1px solid #1e3a8a;background:linear-gradient(180deg,#60a5fa 0%,#2563eb 48%,#1e40af 52%,#1e3a8a 100%);color:#fff;border-radius:8px;padding:7px 13px;cursor:pointer;box-shadow:inset 0 1px 0 rgba(255,255,255,.32),inset 0 -1px 0 rgba(0,0,0,.35),0 1px 2px rgba(0,0,0,.25);text-shadow:0 1px 1px rgba(0,0,0,.4)}',
      '.sk-strip{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:11px 14px;border-top:1px solid var(--brd2,#f1f5f9)}',
      '.sk-strip-l{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:var(--ink3);min-width:148px}',
      '.sk-strip-r{display:flex;align-items:center;gap:6px;flex-wrap:wrap;flex:1}',
      '.sk-doc{display:inline-flex;align-items:center;gap:5px;font-size:11.5px;font-weight:700;padding:4px 10px;border-radius:8px;border:1px solid;cursor:pointer;margin:2px 4px 2px 0;text-decoration:none;font-family:inherit;line-height:1.2}',
      '.sk-doc.rep{background:var(--surface2);color:#0f172a;border-color:var(--brd)}',
      '.sk-doc.rep.miss{cursor:help;opacity:.62;border-style:dashed;color:#92400e;background:#fffbeb;border-color:#fcd34d}',
      '.sk-doc.inv.miss{cursor:help;opacity:.62;border-style:dashed;color:#92400e;background:#fffbeb;border-color:#fcd34d;padding:4px 7px}',
      '.sk-doc.inv{background:#f0fdf4;color:#15803d;border-color:#bbf7d0}',
      '.sk-doc.inv.kredit{background:#f3f4f6;color:#6b7280;border-color:#d1d5db;border-style:dashed}',
      '.sk-doc.pd{background:#f5f3ff;color:#6d28d9;border-color:#ddd6fe;cursor:default}',
      '.sk-doc.stolpi{cursor:help;font-weight:600;font-size:10.5px;padding:3px 7px}',
      '.sk-doc.stolpi.s-greitt{background:#f0fdf4;color:#166534;border-color:#bbf7d0}',
      '.sk-doc.stolpi.s-opid_vid_yfirtoku{background:#f8fafc;color:#475569;border-color:#cbd5e1}',
      '.sk-doc.stolpi.s-kreditfaert,.sk-doc.stolpi.s-kreditreikningur{background:#faf5ff;color:#6b21a8;border-color:#e9d5ff}',
      '.sk-doc.prog{background:#fef3c7;color:#92400e;border-color:#fcd34d;font-weight:700}',
      '.sk-doc.add{background:var(--surface);color:var(--ink4);border:1px dashed var(--brd2);font-weight:600}',
      '.sk-doc.add:hover{color:var(--brand);border-color:var(--brand)}',
      '.sk-att-wrap{display:inline-flex;align-items:center;margin:2px 4px 2px 0}',
      '.sk-att-wrap .sk-doc{margin:0}',
      '.sk-att-x{border:1px solid var(--brd);border-left:0;background:var(--surface);color:var(--ink4);cursor:pointer;font-size:10px;padding:4px 6px;border-radius:0 8px 8px 0;line-height:1.2}',
      '.sk-att-x:hover{color:#dc2626;border-color:#fecaca}',
      '.sk-att-kind{border:1px solid var(--brd);border-left:0;background:var(--surface);color:var(--ink3);cursor:pointer;font-size:10px;font-weight:700;padding:4px 7px;line-height:1.2;white-space:nowrap}',
      '.sk-att-kind:hover{color:var(--brand);border-color:var(--brand)}',
      '.sk-kind-ov{position:fixed;inset:0;z-index:100000;background:rgba(10,14,24,.55);display:flex;align-items:center;justify-content:center;padding:16px}',
      '.sk-kind-box{background:#fff;border-radius:14px;max-width:360px;width:100%;padding:18px;box-shadow:0 20px 50px -10px rgba(0,0,0,.5);display:grid;gap:8px}',
      '.sk-kind-t{font-size:16px;font-weight:700;color:#11141c}',
      '.sk-kind-n{font-size:12px;color:#5b6472;word-break:break-word;margin-bottom:4px}',
      '.sk-kind-o{min-height:44px;border:1px solid #c3cad5;background:linear-gradient(180deg,#fdfdfe,#e3e7ee);border-radius:10px;font:inherit;font-size:14px;font-weight:600;color:#11141c;cursor:pointer;text-align:left;padding:0 14px}',
      '.sk-kind-o.on{border-color:#16783f;color:#0b6b3a;background:#e4f3ea}',
      '.sk-kind-o:hover{border-color:#c92a2a}',
      '.sk-kind-h{font-size:11px;color:#6b7483;line-height:1.4}',
      '.sk-kind-c{min-height:40px;border:0;background:transparent;color:#5b6472;font:inherit;font-size:13px;cursor:pointer}',
      // ── per-year bundle cards (replaces the old flat table, 2026-08-05) ──
      '.sk-yrwrap{padding:2px 14px 12px}',
      '.sk-yrblock{border-top:1px solid var(--brd2,#f1f5f9);padding:10px 0}',
      '.sk-yrblock:first-child{border-top:0}',
      '.sk-yr-label{display:inline-block;font-weight:800;color:var(--ink1);font-size:13px;margin-bottom:6px;cursor:pointer;user-select:none;-webkit-user-select:none;touch-action:manipulation}',
      '.sk-yr-label.sk-yr-now{color:var(--brand)}',
      '.sk-yr-label.sk-yr-ok{color:#15803d!important}',
      '.sk-yr-label.sk-yr-claude{color:#1d4ed8!important}',
      '.sk-yr-label.sk-yr-gap{color:#b45309!important}',
      // Expanded (newest) year: two service cards side by side, stacking on narrow screens.
      '.sk-svc-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}',
      '@media (max-width:620px){.sk-svc-grid{grid-template-columns:1fr}}',
      '.sk-svc-card{background:var(--bg);border:1px solid var(--brd2,#f1f5f9);border-radius:10px;padding:10px 12px}',
      '.sk-svc-card.sk-svc-empty{opacity:.65}',
      '.sk-svc-hd{display:flex;align-items:center;gap:6px;margin-bottom:6px;font-size:13px}',
      '.sk-svc-send{all:unset;cursor:pointer;margin-left:auto;font-size:11px;font-weight:700;padding:4px 10px;border-radius:8px;border:1px solid #99f6e4;color:#0f766e;background:var(--surface)}',
      '.sk-svc-send:hover{background:#f0fdfa}',
      '.sk-svc-ws{all:unset;cursor:pointer;margin-left:auto;font-size:11px;font-weight:700;padding:4px 10px;border-radius:8px;border:1px solid #fecaca;color:#b91c1c;background:var(--surface)}',
      '.sk-svc-ws:hover{background:#fef2f2}',
      '.sk-svc-row{display:flex;align-items:center;flex-wrap:wrap;gap:5px;margin:4px 0}',
      '.sk-svc-tag{font-size:9px;font-weight:700;color:var(--ink3);background:var(--surface2);border:1px solid var(--brd2,#f1f5f9);border-radius:99px;padding:1px 7px;white-space:nowrap}',
      '.sk-svc-tag.inv{color:#15803d;background:#f0fdf4;border-color:#bbf7d0}',
      // 2026-08-07 skissa: stöðumerki í kort-haus + punktar á línum
      '.sk-svc-st{font-size:10px;font-weight:800;letter-spacing:.03em;padding:2px 8px;border-radius:99px;margin-left:auto;white-space:nowrap}',
      '.sk-svc-st.ok{color:#15803d;background:#f0fdf4;border:1px solid #bbf7d0}',
      '.sk-svc-st.part{color:#b45309;background:#fffbeb;border:1px solid #fde68a}',
      '.sk-svc-st.prog{color:#a16207;background:#fef9c3;border:1px solid #fde68a}',
      '.sk-dot{flex:0 0 9px;width:9px;height:9px;border-radius:50%}',
      '.sk-dot.ok{background:#22c55e}',
      '.sk-dot.miss{width:7px;height:7px;flex-basis:7px;background:transparent;border:2px dashed #f59e0b}',
      // samnings-kortin tvö (vinstri 🧯 / hægri 🔥), sami grid og þjónustukortin
      '.sk-samn-grid{margin:8px 0}',
      '.sk-samn-card{display:flex;align-items:center;flex-wrap:wrap;gap:7px;background:var(--bg);border:1px solid var(--brd2,#f1f5f9);border-left:4px solid #3b82f6;border-radius:10px;padding:8px 12px;font-size:13px}',
      '.sk-samn-card.bkc{border-left-color:#ef4444}',
      '.sk-samn-card.skc{border-left-color:#d97706}',
      '.sk-svc-grid.sk-3{grid-template-columns:1fr 1fr 1fr}',
      '@media (max-width:1100px){.sk-svc-grid.sk-3{grid-template-columns:1fr 1fr}}',
      '@media (max-width:620px){.sk-svc-grid.sk-3{grid-template-columns:1fr}}',
      '.sk-svc-grid.sk-solo,.sk-svc-grid.sk-3.sk-solo{grid-template-columns:1fr}',
      '.sk-samn-yrs{font-size:11px;font-weight:700;color:var(--ink3);white-space:nowrap}',
      '.sk-samn-pill{margin-left:auto;font-size:10px;font-weight:800;letter-spacing:.03em;padding:2px 9px;border-radius:99px;white-space:nowrap}',
      '.sk-samn-send{all:unset;cursor:pointer;font-size:11px;font-weight:700;padding:4px 10px;border-radius:8px;border:1px solid #99f6e4;color:#0f766e;background:var(--surface);white-space:nowrap}',
      '.sk-samn-send:hover{background:#f0fdfa}',
      '.sk-samn-pill.gildi{color:#1d4ed8;background:#eff6ff;border:1px solid #bfdbfe}',
      '.sk-samn-pill.vantar{color:#b45309;background:#fffbeb;border:1px solid #fde68a}',
      '.sk-samn-pill.utrunn{color:#b91c1c;background:#fef2f2;border:1px solid #fecaca}',
      '.sk-month-pill{display:inline-flex;align-items:center;gap:5px;font-size:11.5px;font-weight:700;padding:3px 11px;border-radius:99px;border:1px solid #c7d2fe;background:#eef2ff;color:#3730a3;cursor:pointer;font:inherit;font-variant-numeric:tabular-nums}',
      '.sk-month-pill:hover{background:#e0e7ff}',
      '.sk-month-pill.manual{border-style:dashed;border-color:#f59e0b;background:#fffbeb;color:#92400e}',
      '.sk-month-pill.empty{opacity:.6;border-style:dashed;color:var(--ink4);background:var(--surface)}',
      '.sk-svc-pay{font-size:10.5px;font-weight:700;padding:2px 7px;border-radius:99px}',
      '.sk-svc-pay.ok{color:#15803d;background:#f0fdf4}',
      '.sk-svc-pay.due{color:#b45309;background:#fef3c7}',
      '.sk-svc-amt{font-size:11px;font-weight:700;color:var(--ink2,var(--ink1))}',
      // Older (collapsed) years: one compact line per service.
      '.sk-svc-compactrow{display:flex;flex-direction:column;gap:3px}',
      '.sk-svc-compact{display:flex;align-items:center;flex-wrap:wrap;gap:5px;font-size:12px;color:var(--ink2,var(--ink1))}',
      '.sk-svc-compact.sk-svc-empty{color:var(--ink4);font-style:italic}',
      '.sk-svc-btn{all:unset;cursor:pointer;font-size:10.5px;font-weight:700;padding:2px 8px;border-radius:7px;border:1px solid var(--brd2,#f1f5f9);color:var(--ink3)}',
      '.sk-svc-btn:hover{color:var(--brand);border-color:var(--brand)}',
      // 🔗 manual-link picker (shown only when auto-pairing is genuinely ambiguous).
      '.sk-link-wrap{display:inline-flex;align-items:center;gap:5px}',
      // 2026-08-07 (Agnar): valmyndin á að vera JAFNSTÓR chip-unum, en þemað
      // (245-skinnið) málar öll select stór með !important — svo þessi regla
      // þarf sömu vopn. Stærðirnar spegla .sk-doc (11.5px / 4px 10px).
      '.sk-link-sel{font:inherit!important;font-size:11px!important;font-weight:600!important;padding:3px 8px!important;height:auto!important;min-height:0!important;line-height:1.2!important;max-width:180px!important;border:1px solid var(--brd2,#f1f5f9)!important;border-radius:8px!important;background:var(--surface)!important;box-shadow:none!important;color:var(--ink2,var(--ink1))!important}',
      '.sk-link-btn{all:unset;cursor:pointer;font-size:11px;font-weight:700;padding:3px 9px;border-radius:7px;border:1px solid #99f6e4;color:#0f766e;background:var(--surface)}',
      '.sk-link-btn:disabled{opacity:.4;cursor:default}',
      '.sk-link-peek{all:unset;cursor:pointer;font-size:12px;padding:3px 7px;border-radius:7px;border:1px solid var(--brd2,#f1f5f9);color:var(--ink3);background:var(--surface)}',
      '.sk-link-peek:disabled{opacity:.4;cursor:default}',
      '.sk-yr-add{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding-top:10px}',
      '.sk-sub{font-size:11px;color:var(--ink4)}',
      // Skjala-chippar: fast há, þjöppuð leturstærð (yfirskrifar Brunastál-skinnið)
      // + stytting með … svo löng skráarnöfn víkki ekki töfluna endalaust.
      '.sk-card .sk-doc{font-size:11.5px!important;line-height:1.2!important;padding:4px 9px!important;max-width:min(52vw,230px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.sk-card .sk-doc.add{max-width:none}',
      '.sk-pill{display:inline-flex;align-items:center;gap:5px;font-size:11.5px;font-weight:700;padding:3px 11px;border-radius:99px;border:1px solid var(--brd);background:var(--surface);color:var(--ink4);font-variant-numeric:tabular-nums;cursor:pointer;user-select:none;-webkit-user-select:none;touch-action:manipulation}',
      '.sk-pill:hover{filter:brightness(.97);box-shadow:0 0 0 2px rgba(0,0,0,.06)}',
      '.sk-pill::before{content:"";width:7px;height:7px;border-radius:50%;background:var(--hairline)}',
      '.sk-pill.ok{border-color:#bbf7d0;background:#f0fdf4;color:#15803d}.sk-pill.ok::before{background:#15803d}',
      '.sk-pill.now{border-color:var(--brd);background:var(--surface2);color:var(--brand)}.sk-pill.now::before{background:var(--brand)}',
      '.sk-pill.none{opacity:.55}',
      // Glóandi grænn = handvirkt staðfest (human).
      '.sk-pill.both{border-color:#16a34a;background:#dcfce7;color:#14532d}',
      // Staðfest tríó — sterkasta græna. Hringurinn verður ✓ svo ástandið
      // sjáist án þess að treysta á litbrigði eitt.
      '.sk-pill.trio{border-color:#15803d;background:#bbf7d0;color:#052e16;box-shadow:0 0 0 1px rgba(21,128,61,.35)}',
      '.sk-pill.trio::before{content:"✓";width:auto;height:auto;border-radius:0;background:none;color:#15803d;font-size:10px;font-weight:900;line-height:1}',
      // Skjöl til en tölur stangast á — MÁ EKKI vera grænt. Það er einmitt
      // tilvikið sem gamla græna ljósið faldi.
      '.sk-pill.ostemmt{border-color:#b45309;background:#fff8ea;color:#7c2d12}',
      '.sk-pill.ostemmt::before{content:"⚠";width:auto;height:auto;border-radius:0;background:none;color:#b45309;font-size:10px;line-height:1}',
      '.sk-pill.both::before{background:#16a34a}',
      '.sk-pill.done{border-color:#16a34a;background:#dcfce7;color:#14532d;box-shadow:0 0 0 1px rgba(22,163,74,.25)}',
      '.sk-pill.done::before{background:#16a34a;box-shadow:0 0 6px 1.5px rgba(22,163,74,.9);animation:sk-glow 1.6s ease-in-out infinite}',
      '@keyframes sk-glow{0%,100%{box-shadow:0 0 5px 1px rgba(22,163,74,.75)}50%{box-shadow:0 0 8px 2.5px rgba(22,163,74,1)}}',
      // Blár = Claude yfirfór (bíður staðfestingar).
      '.sk-pill.claude{border-color:#2563eb;background:#dbeafe;color:#1e3a8a}',
      '.sk-pill.claude::before{background:#2563eb;box-shadow:0 0 5px 1px rgba(37,99,235,.8)}',
      // Appelsínugulur = skýrsla vantar (gap sem Claude fann).
      '.sk-pill.gap{border-color:#f59e0b;background:#fef3c7;color:#92400e}',
      '.sk-pill.gap::before{background:#f59e0b}',
      // ── 3-stiga skjala-factcheck checkmark (2026-08-23): grátt→blátt→grænt ──
      '.sk-dfc{display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;width:19px;height:19px;padding:0;margin:2px 5px 2px 0;border-radius:50%;border:1px solid;font-size:11px;font-weight:800;line-height:1;cursor:pointer;font-family:inherit;user-select:none;-webkit-user-select:none;touch-action:manipulation}',
      '.sk-dfc.grey{background:#f1f5f9;color:#94a3b8;border-color:#cbd5e1}',
      '.sk-dfc.blue{background:#dbeafe;color:#1d4ed8;border-color:#2563eb}',
      '.sk-dfc.green{background:#dcfce7;color:#15803d;border-color:#16a34a}',
      '.sk-dfc:hover{filter:brightness(.97);box-shadow:0 0 0 2px rgba(0,0,0,.08)}'
    ].concat(['html[data-viewmode="mobile"] ', 'body.appmode '].map(function(h){   // leturgólf á síma/í appi: 12 px
      return ['.sk-strip-l', '.sk-samn-pill', '.sk-sub', '.sk-pill', '.sk-strip a', '.sk-svc-pay'].map(function(x){ return h + '#companies-main ' + x; }).join(',') + '{font-size:12px!important}';
    })).join('\n');
    var st=document.createElement('style'); st.id='sk-card-css'; st.textContent=css; document.head.appendChild(st);
  }
  // 2026-08-18: Póstafrits-rofinn í hausnum — víxlar fyrirtaeki.payday_delivery
  // milli 'electronic' (póstur AF) og 'both' (póstur Á). Rafræna krafan fer
  // alltaf, óháð rofanum (payday-push þvingar createElectronicInvoice=true).
  document.addEventListener('click', async function(e){
    var b = e.target && e.target.closest ? e.target.closest('.sk-mailpref') : null;
    if(!b) return;
    e.preventDefault();
    var coId = +b.dataset.co; if(!coId) return;
    var turnOff = !b.dataset.off;   // núverandi Á → slökkva
    b.disabled = true;
    try{
      var sb = SB();
      var r = await sb.from('fyrirtaeki').update({ payday_delivery: turnOff ? 'electronic' : 'both' }).eq('id', coId);
      if(r.error) throw r.error;
      try{
        var co = (window.Companies && Companies.list || []).find(function(x){ return +x.id === +coId; });
        if(co) co.payday_delivery = turnOff ? 'electronic' : 'both';
      }catch(_){}
      var sec = b.closest('[data-co-id], #_sk-card, .sk-card') || null;
      if(window.Toast && Toast.show) Toast.show(turnOff ? '📧 Póstafrit SLÖKKT — aðeins rafræn krafa' : '📧 Póstafrit KVEIKT — rafrænt + póstur');
      // Endurteikna hausinn: einfaldast að endursmíða spjaldið.
      var host = document.querySelector('#_sk-doc-card, ._sk-doc-card');
      b.dataset.off = turnOff ? '1' : '';
      b.textContent = turnOff ? '📧 Póstafrit: AF' : '📧 Póstafrit: Á';
      b.style.borderColor = turnOff ? '#fca5a5' : '#a7f3d0';
      b.style.background = turnOff ? '#fef2f2' : '#ecfdf5';
      b.style.color = turnOff ? '#b91c1c' : '#065f46';
    }catch(err){
      alert('Villa við vistun afhendingar: ' + ((err && err.message) || err));
    }finally{ b.disabled = false; }
  }, false);

  // 2026-08-17: dauð skjala-chips (skjal horfið úr Drive) svara smelli með
  // sögunni úr notes — þar stendur hvers vegna hlekkurinn var hreinsaður og
  // „ÞARF AÐ FINNA AFTUR"-áminningin. Betra en þögult dautt span.
  document.addEventListener('click', function(e){
    var m = e.target && e.target.closest ? e.target.closest('.sk-doc.rep.miss') : null;
    if(!m) return;
    e.preventDefault();
    var saga = m.getAttribute('data-misstitle') || '';
    alert('Skjalið er ekki lengur aðgengilegt í Drive — frumritið þarf að finna aftur.\n\nSagan:\n' + (saga || '(engin skráð saga)'));
  }, false);
  console.log('[patch-199] unified Skjöl & viðhengi card installed');
})();
/* === END DOC YEAR GRID === */
