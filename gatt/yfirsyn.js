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
const api={preflight,bar,monthly,files,summary,finance};
if(typeof module!=='undefined')module.exports=api;else root.GattOverview=api;
})(typeof window==='undefined'?null:window);
