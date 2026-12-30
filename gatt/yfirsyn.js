/* Presentation of the active account's already filtered data. */
(function(root){
'use strict';
const states={ok:'Í skilum',due:'Komið að skoðun',late:'Fram yfir tíma',start:'Í undirbúningi',unknown:'Vantar gögn'};
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Sama snið og isTala (js/is-snid.js): toLocaleString('is-IS') fellur á enskt snið í vöfrum án íslensku
const money=n=>String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g,'.')+' kr.';
const idag=()=>{const d=new Date();return d.getDate()+'.'+(d.getMonth()+1)+'.'+d.getFullYear();};
// Reikningur sem er kreditaður að hluta kostar það sem eftir stendur
const eftirKredit=r=>r.kredit&&r.upphaed!=null?{...r,upphaed:r.upphaed-r.kredit}:r;
const count=(n,one,many)=>n+' '+(n%10===1&&n%100!==11?one:many);
const key=d=>String(d||'').slice(0,7);
const month=d=>/^\d{4}-(0[1-9]|1[0-2])$/.test(key(d))?Number(d.slice(0,4))*12+Number(d.slice(5,7)):0;
const current=()=>new Date().toISOString().slice(0,7);
const paid=(d,syn)=>!!d.account.notandi&&!d.account.open&&d.account.notandi.hlutverk!=='leigutaki'&&syn.kostnadur!==false;
const mark=s=>'<span class="gs-mark gs-'+s+'"><i>'+({ok:'✓',due:'!',late:'!',start:'◷',unknown:'?'})[s]+'</i>'+states[s]+'</span>';
function bar(d,syn){
 const el=document.querySelector('#bh-bar'),all=d.buildings.flatMap(b=>b.services);
 if(!el)return;
 el.innerHTML=all.length?Object.keys(states).map(k=>{
   const n=all.filter(s=>s.state===k).length;
   return '<button type="button" class="gs-'+k+'" data-bh-state="'+k+'" aria-pressed="false" '+(!n?'disabled':'')+'>'+mark(k)+'<b>'+n+'</b></button>';
 }).join('')+(syn.skyrsla!==false?'<button type="button" data-bh-print>Mánaðarskýrsla ↗</button>':''):'';
}
function monthly(d,syn,plan,addr,photo){
 const dialog=document.createElement('dialog');dialog.id='bh-month';
 dialog.innerHTML='<form method="dialog"><button aria-label="Loka">×</button></form><h2>Mánaðarskýrsla</h2><label>Veldu mánuð <input type="month" required max="'+current()+'" value="'+current()+'"></label><p>Skýrslan sýnir skráðar skoðanir valins mánaðar, stöðuna í dag og næstu skoðanir. Hægt er að velja „Vista sem PDF“ í prentglugganum.</p><button type="button" class="gbtn">Prenta / PDF</button>';
 document.body.appendChild(dialog);dialog.onclose=()=>dialog.remove();dialog.showModal();
 dialog.querySelector('.gbtn').onclick=()=>{
   const input=dialog.querySelector('input'),m=input.value;
   if(!input.reportValidity()||!month(m)||m>current())return;
   const data=GattCalendar.schedule(d.buildings,plan);
   const at=data.events.filter(e=>e.id===month(m)&&e.state==='done');
   const costs=paid(d,syn)?d.invoices.filter(r=>key(r.dags)===m&&r.upphaed!=null).map(eftirKredit):[];
   // Gamla prentið, óbreytt (30.12.2026): varaleiðin þegar Skjalasniðið næst ekki eða skjalið kemst ekki á blað.
   const gamla=()=>{
   const area=document.createElement('section');area.id='gs-print';area.className='bh-paper';
   area.innerHTML='<div class="bh-paper-head"><b>Brunahólf &nbsp; / &nbsp; Slökkvitæki ehf.</b><h1>'+esc(d.account.name)+'</h1>Mánaðarskýrsla · '+esc(plan.fmt(month(m)))+'</div>'+
    '<h2>Skráðar skoðanir · '+at.length+'</h2>'+(at.map(e=>'<p>'+esc(addr(d.buildings[e.i]))+' · '+esc(e.name)+'</p>').join('')||'<p>Engin skoðun skráð á tímabilinu.</p>')+
    (costs.length?'<p>Samtala skráðra reikningsfjárhæða í mánuðinum · '+money(sum(costs,'upphaed'))+' ('+costs.length+')</p>':'')+
    '<h2>Staða '+idag()+' og næstu skoðanir</h2><p>Áætlaðir mánuðir geta breyst. Hver þjónusta hefur sína eigin áætlun.</p>'+
    d.buildings.map(b=>{
      const src=b.eign?.mynd||b.eign?.banner_url;
      return '<article>'+(src?'<img src="'+esc(photo(src,350))+'" alt="">':'')+'<div><b>'+esc(addr(b))+'</b>'+b.services.map(s=>'<p>'+esc(s.name)+' · '+states[s.state]+(s.next?' · '+esc(plan.fmt(s.next)):'')+'</p>').join('')+'</div></article>';
    }).join('');
   document.body.appendChild(area);dialog.close();
   const print=()=>{try{window.print()}finally{area.remove()}};
   const pics=Array.from(area.querySelectorAll('img'));
   Promise.race([Promise.allSettled(pics.map(im=>im.decode())),new Promise(resolve=>setTimeout(resolve,2500))]).then(print);
   };
   // Nýja útlitið (30.12.2026): skýrslan smíðuð úr sömu gögnum (at, costs, d.buildings) og prentuð úr Skjalasniði. Valglugginn lokast strax
   // eins og áður, svo annar smellur kemst ekki að á meðan sniðið er sótt.
   dialog.close();
   sk.prenta('Mánaðarskýrsla',S=>manudurSkjal(S,d,plan,addr,photo,m,at,costs),gamla);
 };
}
function files(b,d,syn,docLink,fmtDate){
 const map={uttektarskyrsla:'slokkvitaeki',uttekt:'slokkvitaeki',brunakerfi:'brunavidvorunarkerfi'};
 const own=r=>!!b.id&&Number(r.fid)===Number(b.id);
 const docs=syn.skjol?d.reports.filter(own).map(r=>({...r,label:'Skoðunarskýrsla',date:r.skodun||r.dags})):[];
 if(syn.skjol&&paid(d,syn))docs.push(...d.invoices.filter(own).map(r=>({...r,label:'Reikningur '+(r.nr||''),date:r.dags})));
 const entries=Array.isArray(b.brunabok)?b.brunabok.map(r=>({kind:'brunakerfi',date:r.dags,label:r.lysing,book:true})):[];
 const history=syn.erindi?[...(d.erindi||[]),...(d.postSaga||[])].filter(own).map(r=>({date:r.dags,label:(r.postur?'Tölvupóstur':'Erindi')+' · '+r.titill})):[];
 const dateText=x=>String(x||'').length===7?GattPlan.fmt(month(x)):fmtDate(x);
 const list=arr=>arr.sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))).map(r=>'<div><time>'+esc(dateText(r.date))+'</time><b>'+esc(r.label)+'</b>'+(r.docId?docLink('PDF',r.docId):'')+'</div>').join('');
 const all=[...docs,...entries,...history];
 const cards=b.services.map((s,i)=>{
   const records=docs.concat(entries).filter(r=>(map[r.kind]||r.kind)===s.k);
   const action=syn.erindi&&d.account.notandi?.hlutverk!=='skodandi'?'<button type="button" data-bh-fault="'+i+'">Tilkynna bilun ↗</button>':'';
   if(!records.length&&!action)return '';
   return '<details class="gs-record"><summary>'+esc(s.name)+' · '+count(records.length,'færsla','færslur')+'</summary>'+list(records)+action+'</details>';
 }).join('');
 return (cards?'<div class="bh-fold">'+cards+'</div>':'')+(all.length?'<details class="gs-record bh-events"><summary>Þjónustusaga eignar · '+count(all.length,'færsla','færslur')+'</summary>'+list(all)+'</details>':'');
}
const sum=(rows,k)=>rows.reduce((a,r)=>a+Number(r[k]),0);
function summary(rows,year,net){
 const list=rows.filter(r=>String(r.dags||'').slice(0,4)===String(year)).map(eftirKredit);
 const amounts=list.filter(r=>r.upphaed!=null&&Number.isFinite(+r.upphaed));
 const matched=amounts.filter(r=>r.net!=null&&Number.isFinite(+r.net));
 const discounts=matched.filter(r=>r.saved!=null&&Number.isFinite(+r.saved));
 const items=net?matched:amounts,k=net?'net':'upphaed';
 const group=fn=>{
   const totals=new Map();
   items.forEach(r=>{const label=fn(r)||'Óflokkað';totals.set(label,(totals.get(label)||0)+Number(r[k]))});
   return [...totals].sort((a,b)=>b[1]-a[1]);
 };
 return {total:sum(items,k),n:items.length,all:list.length,saved:sum(discounts,'saved'),count:discounts.length,
   types:group(r=>r.tegund),sites:group(r=>r.address||r.bygging)};
}
function finance(rows,d,syn){
 const el=document.querySelector('#bh-finance');
 el.replaceChildren();el.hidden=true;
 if(!paid(d,syn)||!rows.length)return;
 const adr=new Map(d.buildings.map(b=>[Number(b.id),b.heimilisfang]));
 const data=rows.map(r=>({...r,address:adr.get(Number(r.fid))}));
 const years=[...new Set(data.map(r=>String(r.dags||'').slice(0,4)).filter(y=>/^\d{4}$/.test(y)))].sort().reverse();
 if(!years.length)return;
 el.hidden=false;
 el.innerHTML='<div class="bh-fin-head"><b>Kostnaður eftir árum</b><select aria-label="Reikningsár">'+years.map(y=>'<option>'+y+'</option>').join('')+'</select><select aria-label="Virðisaukaskattur"><option value="gross">Með VSK</option><option value="net">Án VSK</option></select></div><div></div>';
 const [year,tax]=el.querySelectorAll('select');
 function draw(){
   const y=+year.value,net=tax.value==='net',s=summary(data,y,net),prev=summary(data,y-1,net);
   const stat=a=>a.n?money(a.total)+'<small>'+a.n+' af '+count(a.all,'reikningi','reikningum')+'</small>':'—';
   const block=(name,items)=>'<div><b>'+name+'</b>'+items.map(([label,v])=>'<p>'+esc(label)+'<strong>'+money(v)+'</strong></p>').join('')+'</div>';
   el.lastChild.innerHTML='<div class="bh-stats"><div>'+y+'<b>'+stat(s)+'</b></div><div>'+(y-1)+'<b>'+stat(prev)+'</b></div><div>Skráður línuafsláttur án VSK<b>'+(s.count?money(s.saved)+'<small>'+s.count+' af '+count(s.all,'reikningi','reikningum')+'</small>':'—')+'</b></div></div>'+
   '<small>Byggt á sýnilegum reikningum. Án VSK og afslættir ná aðeins til reikninga með staðfestum fjárhæðum. Fast samningsverð gefur ekki sjálfkrafa upp sparnað.</small>'+
   (s.n?'<details><summary>Sundurliðun '+y+'</summary><div class="bh-split">'+block('Þjónusta',s.types)+block('Eign',s.sites)+'</div></details>':'');
 }
 year.onchange=tax.onchange=draw;draw();
}
function preflight(d,syn,contextQuery){
 const el=document.querySelector('#bh-check'),access=d.account.delivery;
 el.hidden=true;el.replaceChildren();
 if(!d.account.notandi?.staff||!access)return;
 el.hidden=false;el.innerHTML='<button type="button" class="kbtn">Prófa gátt fyrir afhendingu</button><span>Starfsmenn · aðeins lespróf</span><div aria-live="polite"></div>';
 const out=el.lastChild,button=el.firstChild;
 button.onclick=async()=>{
   if(button.disabled)return;
   button.disabled=true;
   const B=d.buildings,all=B.flatMap(b=>b.services);
   const ids=new Set(B.map(b=>Number(b.id)));
   const docs=syn.skjol?[...d.reports,...d.invoices,...d.samningar]:[];
   const issues=[];
   const check=(test,msg)=>{if(!test)issues.push(msg)};
   check(access.locked,'Setja þarf lykilorð fyrir afhendingu');
   check(B.length&&ids.size===B.length&&B.every(b=>b.base_id&&b.greidandi_kt&&b.heimilisfang),'Staðfesta eignir, heimilisföng og kennitölur greiðenda');
   check(B.every(b=>b.services.length)&&all.length,'Staðfesta þarf þjónustu eigna');
   const attention=all.filter(s=>['late','unknown','due'].includes(s.state)).length;
   check(!attention,count(attention,'þjónustuliður','þjónustuliðir')+' þarfnast athugunar');
   const missing=B.filter(b=>b.services.some(s=>s.k==='slokkvitaeki'&&(b.sl==null||b.slo==null)||s.k==='brunavidvorunarkerfi'&&b.bru_ein==null));
   check(!missing.length,'Búnaðarfjöldi óstaðfestur · '+missing.map(b=>b.heimilisfang).join(', '));
   const mismatches=B.filter(b=>b.services.some(s=>{
     const p=b.plans.find(x=>x.k===s.k);
     return p?.next&&s.next&&month(p.next)!==s.next;
   }));
   check(!mismatches.length,'Staðfesta þarf skoðunarmánuði · '+mismatches.map(b=>b.heimilisfang).join(', '));
   check(!syn.serkjor||d.serkjor?.lidir?.length,'Engin staðfest verðskrá í gátt');
   check(access.books.every(id=>B.some(b=>+b.id===+id&&Array.isArray(b.brunabok)&&b.brunabok.length)),'Athuga þarf tengingu þjónustubókar eða færslur');
   check(!d.postSaga.length,count(d.postSaga.length,'eldri tölvupóstur','eldri tölvupóstar')+' með óstaðfesta stöðu');
   const outside=docs.filter(r=>r.fid!=null&&!ids.has(+r.fid));
   check(!outside.length,outside.length+' skjöl tengd eignum utan þjónustuyfirlits');
   const files=[...new Map(docs.filter(r=>r.docId).map(r=>[String(r.docId),r])).values()];
   const missingReports=d.reports.filter(r=>!r.docId).length;
   check(!syn.skjol||!missingReports,count(missingReports,'skýrsla','skýrslur')+' án skjals');
   let cursor=0,ok=0,finished=0;
   const worker=async()=>{
     while(cursor<files.length){
       const r=files[cursor++];
       let good=false;
       try{
         const res=await fetch('/api/gatt-doc?profa=pdf&doc='+encodeURIComponent(r.docId)+'&'+contextQuery(),{credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
         good=res.ok&&(await res.json()).ok===true;
       }catch(_){}
       if(good)ok++;else issues.push('PDF óstaðfest · '+[r.bygging,r.nr||r.tegund,r.dags].filter(Boolean).join(' · '));
       out.textContent='Prófa PDF-skjöl · '+(++finished)+' / '+files.length;
     }
   };
   try{
     await Promise.all([worker(),worker(),worker()]);
     out.innerHTML='<b>'+count(B.length,'eign','eignir')+' · '+count(all.length,'þjónustuliður','þjónustuliðir')+' · '+(files.length?ok+' af '+files.length+' PDF-skjölum svöruðu':'engin PDF-skjöl prófuð')+'</b>'+
       (issues.length?'<ul>'+issues.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'<p>Engin frávik fundust í prófuðum liðum.</p>')+
       '<small>Prófið les upphaf tengdra PDF-skjala. Staðfestu efni skjala og aðgang hvers notanda sérstaklega.</small>';
   } finally {button.disabled=false;}
 };
}
/* ══ SKJÖL GÁTTARINNAR Í SKJALASNIÐI (30.12.2026) ═══════════════════════════════════════════════════════════════════════
   Kúnninn prentar sjö skjöl úr gáttinni: eignarskýrslu, safnskýrslu, skjalfestingu 10. gr., mánaðarskýrslu, reikningayfirlit, eldvarnabók og
   þjónustubók. Þau fóru út sem skjárinn sjálfur með prentstílum. Nú eru þau smíðuð úr SÖMU gögnum í útliti annarra skjala félagsins
   (Skjalasnið, js/patches/604, sótt með /js/skjalasnid-hlada.js við fyrsta prent) og prentuð þaðan. Hér býr það sem skjölin deila; hvert skjal
   er smíðað þar sem gögnin þess eru (eignagatt.js, portal.js, skodanir.js). Skjárinn breytist ekki, og bregðist eitthvað prentar gamla leiðin. */
const SK_CSS=
 // mánaðarrönd eldvarnabókar: 12 mánuðir, undirritað dökkblátt, drög appelsínugul
 '.gt-eb{display:flex;gap:4px;padding:calc(8px + 3px*var(--k)) 16px calc(10px + 3px*var(--k))}.gt-eb span{flex:1;text-align:center;border:1px solid #cdd9ea;border-radius:5px;padding:3px 0;font-size:10.5px;color:#6b7a95;background:#fff}'+
 '.gt-eb .ok{background:#12396c;border-color:#12396c;color:#fff;font-weight:600}.gt-eb .dr{background:#fff3ea;border-color:#ff6702;color:#b34105;font-weight:600}'+
 '.gi.gt-gi b{font-size:12.5px}.gi.gt-gi>div{padding:0 8px 0 16px}.gt-yfir{border-top:1px solid #e3ebf6}'+
 // rautt gildi í reitaröð: regla sniðsins „.gi span“ (heiti reitsins) næði annars líka til rauða merkisins inni í gildinu og gerði það grátt
 '.gi b .ek{display:inline;color:#c62828}'+
 // heildarupphæð yfir tugi milljóna brotnaði í tvær línur í fastri breidd samtölureitsins: reiturinn víkkar þá
 '.sa.gt-sa>div{width:auto;min-width:310px}.sa.gt-sa .r b{white-space:nowrap}'+
 // listar sem töflur: tafla skiptist á línumörkum milli síðna, <ul> og <div> gera það ekki (löng þjónustubók, margar skoðanir í mánuði)
 '.tf.gt-log td{padding:calc(5px + 3.4px*var(--k)) 16px}.tf.gt-log td+td{padding-left:0}.tf.gt-log td.f{white-space:nowrap;font-variant-numeric:tabular-nums}.tf.gt-log td small{display:block}'+
 '.tf.gt-li td{position:relative;border-bottom:0;padding:calc(1px + 1.5px*var(--k)) 16px calc(1px + 1.5px*var(--k)) 32px;letter-spacing:-.02em}.tf.gt-li td:before{content:"";position:absolute;left:19px;top:calc(.62em + 1px + 1.5px*var(--k));width:5px;height:5px;border-radius:50%;background:#ff6702}'+
 '.tf.gt-li tr:first-child td{padding-top:calc(7px + 3px*var(--k))}.tf.gt-li tr:first-child td:before{top:calc(.62em + 7px + 3px*var(--k))}.tf.gt-li tr:last-child td{padding-bottom:calc(9px + 3px*var(--k))}'+
 '.tf.gt-ei td{border-bottom:0;vertical-align:middle;padding:calc(4px + 3px*var(--k)) 16px}.tf.gt-ei tr:last-child td{padding-bottom:calc(12px + 4px*var(--k))}.tf.gt-ei td.gt-m{padding-right:0}'+
 '.tf.gt-ei img{display:block;width:150px;height:78px;object-fit:cover;border-radius:7px;border:1px solid #cdd9ea}.tf.gt-ei td b{display:block;font-size:13px}.tf.gt-ei td span{display:block;color:#3d4f70}';
// Bilun í nýja útlitinu er skráð (logProblem þar sem það er til, annars í stjórnborð vafrans); kúnninn sér enga villu, hann fær gamla prentið.
const skra=(heiti,e)=>{const t=heiti+': '+String((e&&e.message)||e);try{if(root&&typeof root.logProblem==='function')root.logProblem('skjalasnid_smidi_brast',t);else console.warn('[skjalasnid_smidi_brast] '+t);}catch(_){}};
let skBid=false;
const sk={
 CSS:SK_CSS,
 // Bréfhausinn okkar megin: sama aðilakort og á öðrum skjölum félagsins
 okkar:S=>({eb:'Þjónustuaðili',nafn:'Slökkvitæki ehf.',linur:S.VID_OKKUR}),
 kortAn:inn=>'<div class="kort">'+inn+'</div>',
 // reitaröð: [[heiti, gildi (HTML)], …]
 gi:(por,snid,kl)=>'<div class="gi'+(kl?' '+kl:'')+'" style="grid-template-columns:'+(snid||'repeat('+por.length+',1fr)')+'">'+por.map(p=>'<div><span>'+esc(p[0])+'</span><b>'+p[1]+'</b></div>').join('')+'</div>',
 un:(l,kl)=>'<div class="un'+(kl?' '+kl:'')+'"><div class="l">'+l.map(x=>'<div>'+x+'</div>').join('')+'</div></div>',
 inn:t=>'<p class="inn">'+esc(t)+'</p>',
 ek:t=>({h:'<span class="ek">'+esc(t)+'</span>'}),
 b:t=>({h:'<b>'+esc(t)+'</b>'}),
 // mánuðir: [{stutt, k: 'ok' | 'dr' | ''}]
 ebRond:M=>'<div class="gt-eb">'+M.map(m=>'<span'+(m.k?' class="'+m.k+'"':'')+'>'+esc(m.stutt)+'</span>').join('')+'</div>',
 // Prentar nýja skjalið; skilar true þegar það tókst. Náist sniðið ekki (hleðsluskriftu vantar, hún svarar null, neyðarrofi), kasti smíðin eða
 // komist skjalið ekki á blað, prentar gamla() nákvæmlega eins og áður. Annar smellur á meðan sá fyrri er í vinnslu gerir ekkert (eitt prent).
 async prenta(heiti,smida,gamla){
   if(skBid)return false;
   skBid=true;let nytt=false;
   try{
     const S=root&&typeof root.SkjalasnidHlada==='function'?await root.SkjalasnidHlada():null;
     if(S&&(!S.virkt||S.virkt())){await S.prenta(smida(S));nytt=true;}
   }catch(e){skra(heiti,e);}
   skBid=false;
   if(!nytt)gamla();
   return nytt;
 }
};
// Mánaðarskýrslan í nýja útlitinu. Sama efni og gamla prentsíðan í monthly(): skoðanir mánaðarins, samtala reikninga (aðeins þeim sem mega sjá
// kostnað) og staða hverrar eignar með mynd þar sem hún er til.
function manudurSkjal(S,d,plan,addr,photo,m,at,costs){
 const man=plan.fmt(month(m)),nafn=d.account.name,B=d.buildings;
 const myndir=B.map(b=>b.eign?.mynd||b.eign?.banner_url),medMynd=myndir.some(Boolean);
 S.nytt();
 const skodanir=at.length
   ?'<table class="tf gt-li"><tbody>'+at.map(e=>'<tr><td>'+esc(addr(B[e.i]))+' · '+esc(e.name)+'</td></tr>').join('')+'</tbody></table>'
   :sk.inn('Engin skoðun skráð á tímabilinu.');
 const kostnadur=costs.length?'<div class="ns gt-yfir"><span>Samtala skráðra reikningsfjárhæða í mánuðinum</span><b>'+money(sum(costs,'upphaed'))+'</b><span>('+costs.length+')</span></div>':'';
 const stada='<table class="tf gt-ei">'+(medMynd?'<colgroup><col style="width:166px"><col></colgroup>':'')+'<tbody>'+B.map((b,i)=>
   '<tr>'+(medMynd?'<td class="gt-m">'+(myndir[i]?'<img src="'+esc(photo(myndir[i],350))+'" alt="">':'')+'</td>':'')+
   '<td><b>'+esc(addr(b))+'</b>'+b.services.map(s=>'<span>'+esc(s.name)+' · '+states[s.state]+(s.next?' · '+esc(plan.fmt(s.next)):'')+'</span>').join('')+'</td></tr>').join('')+'</tbody></table>';
 return S.skjal({titill:'Mánaðarskýrsla '+man+' '+nafn,css:SK_CSS,sidur:[S.sida({pilla:man.charAt(0).toUpperCase()+man.slice(1),eb:'Mánaðarskýrsla · '+man,titill:nafn,
   haegri:'<b>Brunahólf / Slökkvitæki ehf.</b>Þjónustugátt · '+esc(idag()),k:1,
   efni:S.adilar(sk.okkar(S),{eb:'Viðskiptavinur',nafn,linur:[]})+
     S.kort('Skráðar skoðanir',skodanir+kostnadur,{haegri:String(at.length)})+
     S.kort('Staða '+idag()+' og næstu skoðanir',sk.inn('Áætlaðir mánuðir geta breyst. Hver þjónusta hefur sína eigin áætlun.')+stada)})]});
}
const api={preflight,bar,monthly,files,summary,finance,skjal:sk};
if(typeof module!=='undefined')module.exports=api;else root.GattOverview=api;
})(typeof window==='undefined'?null:window);
