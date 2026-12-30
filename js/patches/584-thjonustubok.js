/* 584 — Þjónustubækur, Brunahólf / Slökkvitæki ehf.
 * Uses the existing company, book, event and instruction tables. Print preferences
 * and selected instruction snapshots live in the existing kerfisupplysingar JSON.
 * No migration, no new customer records; printing never writes to Supabase.
 */
(() => {
'use strict';
if (window.Thjonustubok) return;
const KERFI = {
 brunakerfi:{kerfi:'brunavidvorunarkerfi',heiti:'Brunakerfi',prentHeiti:'Brunaviðvörunarkerfi',stutt:'brunakerfi',neydarsimi:'850 5083',bunadur:[['Reyksogskerfi',''],['Slökkvikerfi',''],['Spennugjafar','']]},
 slokkvikerfi:{kerfi:'slokkvikerfi_eldhus',heiti:'Slökkvikerfi',prentHeiti:'Slökkvikerfi',stutt:'slökkvikerfi',neydarsimi:'850 1780',bunadur:[]},
 udakerfi:{kerfi:'vatnsudakerfi',heiti:'Úðakerfi',prentHeiti:'Úðakerfi',stutt:'úðakerfi',neydarsimi:'850 1780',bunadur:[]}
};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const SB=()=>window.DB?.sb;
const vf=()=>window.TilbodHub?.vf;
const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const dmy=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(s||'');return m?m[3]+'.'+m[2]+'.'+m[1]:''};
const id=()=> 'ny-'+Date.now()+'-'+Math.random().toString(36).slice(2);
const clone=x=>JSON.parse(JSON.stringify(x));
const arr=x=>Array.isArray(x)?x:[];
const nonempty=x=>String(x??'').trim().length>0;
const cleanGuide=x=>({id:x.id||null,stodvargerd:String(x.stodvargerd||'').trim(),framleidandi:x.framleidandi||'',virkja_hnappa:x.virkja_hnappa||'',vidbrogd_eld:x.vidbrogd_eld||'',vidbrogd_bilun:x.vidbrogd_bilun||'',heimild:x.heimild||''});
const guideKey=g=>String(g.stodvargerd||'').trim().toLocaleLowerCase('is');
const fail=(kind,e)=>{console.error('[584]',kind,e);try{window.logProblem?.('thjonustubok_'+kind,'Þjónustubók: '+kind)}catch(_){};return e?.message||String(e)};
const db=()=>{const s=SB();if(!s)throw new Error('Gagnagrunnur ekki tengdur. Endurhladdu síðuna.');return s};
const get=r=>{if(r.error)throw r.error;return r.data};
const logoURL=()=>new URL('/img/brunaholf-logo.png',window.location.origin).href;
const phone='565 4080';
// Official emergency contact follows the system type, not stored print defaults.
const emergencyFor=teg=>KERFI[teg].neydarsimi;
const phoneDigits=s=>String(s??'').replace(/\D/g,'');
const baseFormat={size:'a5',flip:'long',info:false,blank:24};
function format(ku){
 const f=ku._prent||{};
 return {size:['a5','a4','a4flat'].includes(f.size)?f.size:'a5',flip:f.flip==='short'?'short':'long',info:f.info===true,blank:[12,24,36].includes(+f.blank)?+f.blank:24};
}
// A layout is a snapshot, never a live reference to a shared template.
const COLS=[['dags','Dags.',21],['kl','Kl.',11],['lysing','Viðvörun / þjónusta',59],['skynjari','Númer skynjara',19],['kvittun','Kvittun',20]];
const TITLES=[['cover','Titill forsíðu','ÞJÓNUSTUBÓK'],['service','Heiti þjónustu',''],['info','Kerfisupplýsingar','Kerfisupplýsingar'],['log','Atvikaskrá','Þjónustu- og atvikaskrá'],['notes','Aftasta síða','Athugasemdir'],['guide','Leiðbeiningar','Notkunarleiðbeining']];
const titleText=(v,f,n=64)=>String(v??'').trim().slice(0,n)||f;
function layout(raw,teg){
 const x=raw&&typeof raw==='object'?raw:{};
 const titles=Object.fromEntries(TITLES.map(([k,_,fallback])=>[k,titleText(x.titles?.[k],k==='service'?KERFI[teg].prentHeiti:fallback,k==='cover'?32:64)]));
 const columns=COLS.map(([key,label,width])=>{const c=arr(x.columns).find(y=>y?.key===key);return {key,label:titleText(c?.label,label,36),visible:key==='kl'||key==='skynjari'?c?.visible===true:true,width}});
 const sections=arr(x.sections).filter(y=>y&&typeof y==='object').slice(0,20).map(y=>({title:String(y.title??'').slice(0,64),text:String(y.text??'').slice(0,12000)}));
 return {titles,columns,sections};
}
const visibleColumns=st=>st.layout.columns.filter(x=>x.visible);
function builtinTemplates(teg){
 return [['simple','Einfalt · 3 dálkar',false,false],['sensor','Með skynjara · 4 dálkar',true,false],['full','Ítarlegt · 5 dálkar',true,true]].map(([id,name,sensor,time])=>({id,name,teg,layout:layout({columns:[{key:'skynjari',visible:sensor},{key:'kl',visible:time}]},teg),fmt:{...baseFormat}}))
}
function cleanTemplate(x,teg){
 if(!x||x.teg!==teg||!nonempty(x.name))return null;
 return {id:String(x.id||''),name:titleText(x.name,'Snið',64),teg,layout:layout(x.layout,teg),fmt:format({_prent:x.fmt})};
}
const TEMPLATE_KEY='thjonustubok_snid';
async function loadTemplates(teg){
 // Read only the namespaced setting, not the other app settings.
 const r=get(await db().from('app_settings').select('snid:settings->thjonustubok_snid').eq('id',1).maybeSingle());
 if(!r)throw new Error('Sniðasafn er ekki aðgengilegt með þessum aðgangi.');
 return Object.entries(r.snid&&typeof r.snid==='object'?r.snid:{}).map(([id,v])=>cleanTemplate({...v,id},teg)).filter(Boolean).sort((a,b)=>a.name.localeCompare(b.name,'is'));
}
async function saveTemplate(st,name){
 name=titleText(name,'',64);if(!name)throw new Error('Gefðu sniðinu nafn.');
 await loadTemplates(st.teg); // Do not write if we cannot read the shared library.
 const key=id(),value={name,teg:st.teg,layout:layout(st.layout,st.teg),fmt:format({_prent:st.fmt})};
 if(!window.AppSettings?.save)throw new Error('Stillingakerfið er ekki tilbúið. Endurhladdu síðuna.');
 if(!await window.AppSettings.save({[TEMPLATE_KEY]:{[key]:value}}))throw new Error('Ekki tókst að vista sniðið á þjóninum.');
 const saved=await loadTemplates(st.teg);
 if(!saved.some(t=>t.id===key))throw new Error('Ekki tókst að staðfesta sniðsvistun.');
 return {id:key,templates:saved};
}
function applyTemplate(st,t){
 st.layout=layout(t.layout,st.teg);st.fmt=format({_prent:t.fmt});st.previewMode='book';st.previewIndex=0;
}
function guideSelection(ku){
 const a=Array.isArray(ku._leidbeiningar)?ku._leidbeiningar:(ku._leidbeining?[ku._leidbeining]:[]);
 return a.filter(x=>x&&nonempty(x.stodvargerd)).map(cleanGuide);
}
async function loadBook(fid,teg){
 const s=db(), K=KERFI[teg];if(!K||!Number.isInteger(+fid)||+fid<=0)throw new Error('Ógilt fyrirtæki eða kerfi');
 const [f,b]=await Promise.all([s.from('fyrirtaeki').select('id,nafn,kennitala,heimilisfang,postnumer,netfang,tengilidur').eq('id',+fid).maybeSingle(),s.from('thjonustubok').select('*').eq('fyrirtaeki_id',+fid).eq('kerfi',K.kerfi).maybeSingle()]);
 const company=get(f);if(!company)throw new Error('Fyrirtæki fannst ekki');
 const bok=get(b)||{id:null,fyrirtaeki_id:+fid,kerfi:K.kerfi,kerfisupplysingar:{annar_bunadur:K.bunadur.map(([t])=>({tegund:t,fjoldi:'',ath:''}))},athugasemdir:''};
 let rows=[];
 if(bok.id){for(let p=0;;p+=500){const a=get(await s.from('thjonustubok_faerslur').select('*').eq('bok_id',bok.id).eq('eytt',false).order('dags',{ascending:true}).order('id',{ascending:true}).range(p,p+499))||[];rows.push(...a);if(a.length<500)break}}
 return {company,bok,rows};
}
async function loadGuides(){
 const s=db(),rows=[];
 for(let p=0;;p+=500){const a=get(await s.from('thjonustubok_leidbeiningar').select('*').order('stodvargerd').range(p,p+499))||[];rows.push(...a);if(a.length<500)break}
 return rows.map(cleanGuide);
}
async function saveGuide(g,editing){
 const s=db(), data=cleanGuide(g);delete data.id;
 if(!data.stodvargerd||!nonempty(data.heimild))throw new Error('Skráðu gerð og heimild (t.d. handbók framleiðanda).');
 if(![data.virkja_hnappa,data.vidbrogd_eld,data.vidbrogd_bilun].some(nonempty))throw new Error('Skráðu leiðbeiningatexta.');
 const payload={...data,updated_at:new Date().toISOString()};
 const query=editing?.id?s.from('thjonustubok_leidbeiningar').update(payload).eq('id',editing.id):s.from('thjonustubok_leidbeiningar').insert(payload);
 return cleanGuide(get(await query.select('*').single()));
}
function realRows(rows){return rows.filter(r=>!String(r.id||'').startsWith('ny-')||nonempty(r.dags)||nonempty(r.lysing)||nonempty(r.kvittun))}
async function saveBook(st){
 const s=db(),b=st.bok;
 const payload={fyrirtaeki_id:b.fyrirtaeki_id,kerfi:b.kerfi,kerfisupplysingar:{...st.ku,_prent:{...st.fmt},_snid:layout(st.layout,st.teg),_leidbeiningar:st.selected.map(cleanGuide),_leidbeining:st.selected[0]||null},athugasemdir:b.athugasemdir||'',updated_at:new Date().toISOString()};
 // Existing records use their original version; a stale window must not overwrite another employee's work.
 let result;
 if(b.id){let q=s.from('thjonustubok').update(payload).eq('id',b.id);if(b.updated_at)q=q.eq('updated_at',b.updated_at);result=get(await q.select('id,updated_at').maybeSingle());if(!result)throw new Error('Bókin var uppfærð annars staðar. Opnaðu hana aftur áður en þú vistar.')}
 else result=get(await s.from('thjonustubok').insert(payload).select('id,updated_at').single());
 b.id=result.id;b.updated_at=result.updated_at;b.kerfisupplysingar=payload.kerfisupplysingar;
 // Only touched lines are written. Existing rows remain intact if an unrelated field changes.
 for(const rid of [...st.removed]){
   if(String(rid).startsWith('ny-')){st.removed.delete(rid);continue}
   get(await s.from('thjonustubok_faerslur').update({eytt:true,updated_at:new Date().toISOString()}).eq('id',rid).eq('bok_id',b.id).select('id').single());st.removed.delete(rid)
 }
 for(const r of realRows(st.rows)){
   if(!r._changed&&!String(r.id||'').startsWith('ny-'))continue;
   const data={bok_id:b.id,dags:r.dags||today(),lysing:r.lysing||'',kvittun:r.kvittun||'',updated_at:new Date().toISOString()};
   if(String(r.id||'').startsWith('ny-')||!r.id){const z=get(await s.from('thjonustubok_faerslur').insert(data).select('id').single());r.id=z.id}
   else get(await s.from('thjonustubok_faerslur').update(data).eq('id',r.id).eq('bok_id',b.id).select('id').single());
   r.dags=data.dags;r._changed=false
 }
 st.layout=layout(st.layout,st.teg);st.dirty=false;
}
function makeState(g,teg){
 const ku={thjonustuadili:'Slökkvitæki ehf.',simi1:phone,simi2:emergencyFor(teg),fjargaesla:'',stadur_kerfis:g.company.heimilisfang||'',stodvar:[],annar_bunadur:[],adrar_upplysingar:'',...clone(g.bok.kerfisupplysingar||{})};
 // Refresh the former default on old books, without discarding a separately entered contact.
 if(!nonempty(ku.simi2)||phoneDigits(ku.simi2)==='8608087')ku.simi2=emergencyFor(teg);
 if(!nonempty(ku.simi1))ku.simi1=phone;
 if(!nonempty(ku.thjonustuadili))ku.thjonustuadili='Slökkvitæki ehf.';
 ku.stodvar=arr(ku.stodvar).map(s=>({...s,slaufur:s.slaufur??s.fjoldi_slaufa??''}));ku.annar_bunadur=arr(ku.annar_bunadur);
 return {teg,company:g.company,bok:g.bok,ku,fmt:format(ku),layout:layout(ku._snid,teg),templates:null,templateName:'',templateChoice:'',selected:guideSelection(ku),rows:g.rows.map(r=>({...r,_changed:false})),removed:new Set(),dirty:false,tab:'log',previewMode:'book',previewIndex:0,library:null,guideDraft:null,guideEdit:null,guideDirty:false,saving:false};
}
// Print composition. Logical pages are separate from physical imposed sheets.
const chunks=(a,n)=>Array.from({length:Math.ceil(a.length/n)},(_,i)=>a.slice(i*n,(i+1)*n));
function wrapText(s,w){
 return String(s??'').split(/\r?\n/).flatMap(line=>{
   if(!line)return [''];let rows=[],part='';
   for(let word of line.split(/\s+/)){while(word.length>w){if(part){rows.push(part);part=''}rows.push(word.slice(0,w));word=word.slice(w)}
     if(!word)continue;if(part&&(part.length+1+word.length>w)){rows.push(part);part=word}else part+=(part?' ':'')+word
   }if(part)rows.push(part);return rows.length?rows:['']
 });
}
const soft=(a)=>a.map(esc).join('<br>');
const cover=(st,K)=>'<div class="cover-top"><img class="cover-logo" src="'+esc(logoURL())+'" alt="Brunahólf · Slökkvitæki ehf."></div><div class="cover-dark"><div class="cover-title">'+esc(st.layout.titles.cover)+'</div><div class="cover-sub">'+esc(st.layout.titles.service)+'</div><div class="orange-rule"></div><div class="cover-address"><b>Heimilisfang</b><div>'+esc(st.ku.stadur_kerfis||st.company.heimilisfang||'')+'</div></div><div class="cover-contact"><div><small>Sími Brunahólfs</small><strong>'+phone+'</strong></div><div><small>Neyðarnúmer</small><strong>'+emergencyFor(st.teg)+'</strong></div></div><div class="cover-site">brunaholf.is</div></div>';
function innerPage(title,body){return '<img class="inner-logo" src="'+esc(logoURL())+'" alt="Brunahólf"><h1>'+esc(title)+'</h1><div class="orange-rule"></div>'+body}
const table=(headers,rows,klass='')=>'<table class="'+klass+'"><thead><tr>'+headers.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
// Mark common panel labels, or explicitly marked **terms**. Escape every input before HTML.
function guideWrap(raw,cap){
 const out=[];
 for(const paragraph of String(raw??'').split(/\r?\n/)){
   let line=paragraph.trim();
   if(!line){out.push({html:'',cost:.55,start:true});continue}
   const m=/^(?:[•●▪–-]|\d+[.)])\s+/.exec(line),marker=m?m[0].trim():'';
   if(m)line=line.slice(m[0].length);
   const pieces=[],pattern=/\*\*([^*]+)\*\*|Stöðva bjöllur|Endursetja|\b(?:Enter|ESC|Reset|Silence)\b|(?<!\d)112(?!\d)|↑+/giu;
   let at=0;
   for(const match of line.matchAll(pattern)){
     if(match.index>at)pieces.push({text:line.slice(at,match.index),bold:false});
     pieces.push({text:match[1]||match[0],bold:true});
     at=match.index+match[0].length;
   }
   if(at<line.length)pieces.push({text:line.slice(at),bold:false});
   let pending='',html='',n=0,first=true;
   const limit=cap-(marker?4:0);
   const flush=()=>{
     if(!html)return;
     out.push({html:'<div class="guide-line'+(marker?' bullet-line':'')+(first?' para-start':'')+'">'+(marker?'<span class="guide-bullet">'+(first?esc(marker):'')+'</span>':'')+'<span>'+html+'</span></div>',cost:first?1.24:1,start:first});
     html='';n=0;pending='';first=false;
   };
   for(const part of pieces)for(let token of part.text.match(/\S+|\s+/g)||[]){
     if(/^\s+$/.test(token)){pending=' ';continue}
     if(n&&n+pending.length+token.length>limit)flush();
     const mark=x=>part.bold?'<strong class="guide-key">'+esc(x)+'</strong>':esc(x);
     while(token.length>limit){const k=Math.max(1,limit-n);html+=esc(pending)+mark(token.slice(0,k));token=token.slice(k);flush()}
     if(token){if(n){html+=esc(pending);n+=pending.length}html+=mark(token);n+=token.length;pending=''}
   }
   flush();
 }
 return out;
}
function guidePages(g,small){
 const sections=[['Virkja hnappa á stöð','normal',g.virkja_hnappa],['Viðbrögð við eldástandi','fire',g.vidbrogd_eld],['Viðbrögð við bilunarástandi','fault',g.vidbrogd_bilun],['Heimild','source',g.heimild]].filter(x=>nonempty(x[2]));
 const limit=small?26:35,cap=small?63:89, pages=[];
 let html=[],used=0;
 const flush=()=>{if(html.length)pages.push(html.join(''));html=[];used=0};
 for(const [title,kind,value] of sections){
   const lines=guideWrap(value,cap);
   let i=0;
   while(i<lines.length){
     if(lines[i].html===''&&!used){i++;continue}
     // Keep an ordinary bullet/paragraph together if it fits on one page.
     const paragraphCost=k=>{let n=lines[k].cost;for(let j=k+1;j<lines.length&&!lines[j].start;j++)n+=lines[j].cost;return n};
     const firstCost=paragraphCost(i);
     if(used+2.25+(firstCost<=limit-2.25?firstCost:lines[i].cost)>limit)flush();
     html.push('<h2 class="guide-section '+kind+'">'+esc(title)+(i?' · framhald':'')+'</h2>');used+=2.25;
     for(;i<lines.length;i++){
       const l=lines[i],cost=l.start?paragraphCost(i):l.cost;
       if(used+l.cost>limit||(l.start&&cost<=limit-2.25&&used+cost>limit))break;
       html.push(l.html||'<div class="guide-gap"></div>');used+=l.cost
     }
     if(i<lines.length)flush();
   }
 }
 flush();return pages;
}
function makePages(st){
 st={...st,layout:layout(st.layout,st.teg)};
 const K=KERFI[st.teg],small=st.fmt.size==='a5',pages=[{kind:'cover',html:cover(st,K)}];
 if(st.fmt.info){
   const groups=[
     ['Upplýsingar og þjónusta',[['Fyrirtæki',st.company.nafn],['Kennitala',st.company.kennitala],['Heimilisfang',st.ku.stadur_kerfis||st.company.heimilisfang],['Þjónustuaðili',st.ku.thjonustuadili],['Sími',st.ku.simi1],['Neyðarsími',emergencyFor(st.teg)],...(nonempty(st.ku.simi2)&&phoneDigits(st.ku.simi2)!==phoneDigits(emergencyFor(st.teg))?[['Aukasími',st.ku.simi2]]:[]),['Fjargæsla',st.ku.fjargaesla]]],
     ['Stjórnstöðvar / kerfi',arr(st.ku.stodvar).flatMap(x=>[['Stöð '+(x.nr||''),[x.stjornstod,x.model].filter(nonempty).join(' · ')],['Fjöldi slaufa',x.slaufur],['Staðsetning',x.stadsetning]])],
     ['Annar búnaður',arr(st.ku.annar_bunadur).filter(x=>nonempty(x.tegund)||nonempty(x.fjoldi)||nonempty(x.ath)).map(x=>[x.tegund,[x.fjoldi,x.ath].filter(nonempty).join(' · ')])],
     ['Athugasemdir',[['Aðrar upplýsingar',st.ku.adrar_upplysingar]]]
   ];
   const out=[];let buffer=[],used=0;const limit=small?23:32;
   const flush=()=>{if(buffer.length)out.push(buffer.join(''));buffer=[];used=0};
   for(const [title,rows] of groups){
     if(!rows.length)continue;
     const lines=rows.flatMap(([k,v])=>wrapText(v,small?42:61).map((l,i)=>[i?'':k,l]));
     let i=0;
     while(i<lines.length){
       if(used+3>limit)flush();
       buffer.push('<tr class="info-group"><th colspan="2">'+esc(title)+(i?' · framhald':'')+'</th></tr>');used+=1.45;
       for(;i<lines.length&&used+1<=limit;i++){const [k,v]=lines[i];buffer.push('<tr><td>'+esc(k)+'</td><td>'+esc(v)+'</td></tr>');used+=1}
       if(i<lines.length)flush();
     }
   }
   flush();
   for(const rows of out)pages.push({kind:'info',html:innerPage(st.layout.titles.info,'<table class="info-table"><tbody>'+rows+'</tbody></table>')});
 }
 // Additional free-text sections have independent, paginated pages.
 for(const [sectionIndex,section] of st.layout.sections.entries()){
   if(!nonempty(section.title)&&!nonempty(section.text))continue;
   const heading=titleText(section.title,'Kerfislýsing'),lines=guideWrap(section.text,small?63:89);
   let batch=[],cost=0,part=0;const limit=small?24:33;
   const flush=()=>{pages.push({kind:'custom',sectionIndex,html:innerPage(heading+(part++?' · framhald':''),'<div class="guide-text">'+batch.join('')+'</div>')});batch=[];cost=0};
   for(const l of lines){if(cost+l.cost>limit)flush();batch.push(l.html||'<div class="guide-gap"></div>');cost+=l.cost}
   if(batch.length||!part)flush();
 }
 // Source-backed instructions only; emphasize labels without rewriting any technical instructions.
 for(const g of st.selected){
   const gs=guidePages(g,small);
   gs.forEach((body,i)=>pages.push({kind:'guide',html:'<img class="guide-logo" src="'+esc(logoURL())+'" alt="Brunahólf"><div class="guide-banner"><div class="guide-kicker">'+esc(st.layout.titles.guide)+'</div><h1>'+esc(g.stodvargerd)+'</h1><div class="guide-meta">'+esc(g.framleidandi||'')+(gs.length>1?' · '+(i+1)+' / '+gs.length:'')+'</div></div><div class="guide-text">'+body+'</div>'}));
 }
 const cols=visibleColumns(st),totalWidth=cols.reduce((n,c)=>n+c.width,0);
 const widthFor=k=>Math.max(8,Math.floor((small?41:58)*(cols.find(c=>c.key===k)?.width||20)/59*100/totalWidth));
 const logLines=realRows(st.rows).filter(r=>nonempty(r.lysing)||nonempty(r.kvittun)).flatMap(r=>{
    const desc=chunks(wrapText(r.lysing,widthFor('lysing')),2),sig=chunks(wrapText(r.kvittun,widthFor('kvittun')),2);
    return Array.from({length:Math.max(desc.length,sig.length,1)},(_,i)=>cols.map(c=>c.key==='dags'?(i?'':dmy(r.dags)):c.key==='lysing'?soft(desc[i]||[]):c.key==='kvittun'?soft(sig[i]||[]):''))
 });
 // Longer header labels need additional room; keep the actual rows fully on the page.
 const rowsPer=small?11:15;
 const normal=cols.every(c=>c.label===COLS.find(x=>x[0]===c.key)[1])&&st.layout.titles.log.length<=30;
 const per=normal?(small?12:16):rowsPer;
 const target=Math.max(st.fmt.blank,logLines.length+1,per);
 // Keep the usual 24 (or 12/36) empty lines without adding extra sheets just for rounding.
 const pagesNeeded=Math.ceil(target/per), padded=pagesNeeded*per;
 while(logLines.length<padded)logLines.push(cols.map(()=>''));
 const heads='<colgroup>'+cols.map(c=>'<col style="width:'+((100*c.width/totalWidth).toFixed(3))+'%">').join('')+'</colgroup><thead><tr>'+cols.map(c=>'<th>'+esc(c.label)+'</th>').join('')+'</tr></thead>';
 for(const c of chunks(logLines,per))pages.push({kind:'log',html:innerPage(st.layout.titles.log,'<table class="log-table">'+heads+'<tbody>'+c.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table>')});
 const note=()=>({kind:'notes',html:innerPage(st.layout.titles.notes,'<div class="note-lines">'+Array.from({length:small?12:18},()=>'<div></div>').join('')+'</div><div class="note-contact"><b>Brunahólf – '+esc(K.stutt)+'sþjónusta</b><div><span>Sími <strong>'+phone+'</strong></span><span>Neyðarnúmer <strong>'+emergencyFor(st.teg)+'</strong></span></div></div>')});
 if(st.fmt.size!=='a4flat')while((pages.length+1)%4)pages.push(note());
 pages.push(note());return pages;
}
function impose(pages,fmt){
 if(fmt.size==='a4flat')return pages.map((p,i)=>({items:[{page:p,n:i+1}],rot:false}));
 const out=[];for(let i=0;i<pages.length/4;i++){const lo=2*i,hi=pages.length-1-2*i;
   out.push({items:[{page:pages[hi],n:hi+1},{page:pages[lo],n:lo+1}],rot:false});
   out.push({items:[{page:pages[lo+1],n:lo+2},{page:pages[hi-1],n:hi}],rot:fmt.flip==='long'});
 }return out;
}
function dims(fmt){return fmt.size==='a5'?{w:148.5,h:210,paper:'A4 landscape'}:fmt.size==='a4'?{w:210,h:297,paper:'A3 landscape'}:{w:210,h:297,paper:'A4 portrait'}}
function printHtml(st,pages,sheets,opts={}){
 st={...st,layout:layout(st.layout,st.teg)};
 const d=dims(st.fmt),single=opts.single===true, w=d.w*(single?1:(st.fmt.size==='a4flat'?1:2)),h=d.h,small=st.fmt.size==='a5',scale=opts.scale||1;
 const css=`
 *{box-sizing:border-box}html,body{margin:0;padding:0;font-family:Arial,Helvetica,sans-serif;color:#202d42;background:#e0e5eb}
 @page{size:${d.paper};margin:0}
 .paper{margin:0 auto 5mm;width:${w}mm;height:${h}mm;display:flex;background:white;position:relative;break-after:page;page-break-after:always}
 .paper:last-child{break-after:auto;page-break-after:auto}.paper.rot{transform:rotate(180deg)}
 .p{width:${d.w}mm;height:${h}mm;position:relative;padding:${small?9:13}mm;overflow:hidden;background:#fff;flex:none}
 .p + .p:before{content:"";position:absolute;left:0;top:0;bottom:0;border-left:.2mm solid #d4dbe4}
 .p-cover{padding:${small?6.5:9}mm}.cover-top{height:27%;display:flex;align-items:center;justify-content:flex-start;flex-direction:column;padding-top:${small?4:7}mm;gap:1.5mm;color:#203047;font-size:${small?4:5.5}mm;font-weight:800;letter-spacing:.55mm}
 .cover-logo{width:94%;height:100%;object-fit:contain}.cover-dark{height:73%;background:#202d42;border-top:1.5mm solid #ff4c00;color:#fff;padding:${small?8:12}mm;display:flex;flex-direction:column;background-image:linear-gradient(135deg,transparent 65%,#283951 65%,#283951 65.3%,transparent 65.3%),linear-gradient(45deg,transparent 85%,#2b3c54 85%,#2b3c54 85.3%,transparent 85.3%)}
 .cover-title{overflow-wrap:anywhere;font-weight:900;font-size:${(st.layout.titles.cover.length>16?(small?6.5:9):(small?8.9:12.5))}mm;letter-spacing:.05mm;margin-top:3mm;line-height:1.1}.cover-sub{overflow-wrap:anywhere;font-size:${st.layout.titles.service.length>35?(small?4.4:6):(small?5.4:7.4)}mm;margin-top:2.5mm}
 .orange-rule{height:1mm;width:16mm;background:#ff4c00;margin:3mm 0 5mm;flex:none}.cover-dark .orange-rule{margin-top:4mm}
 .cover-address{background:white;color:#202d42;padding:${small?4.5:7}mm;margin-top:auto;margin-bottom:auto;min-height:${small?24:32}mm}.cover-address b{font-size:${small?3.1:4.2}mm}.cover-address div{padding:3mm 0 1mm;border-bottom:.22mm solid #8794a5;font-weight:600;min-height:9mm;font-size:${small?3.5:5}mm;overflow-wrap:anywhere}
 .cover-contact{display:grid;grid-template-columns:1fr 1fr;gap:4mm;padding:2mm 0 3mm}.cover-contact>div+div{border-left:.2mm solid #77869c;padding-left:4mm}.cover-contact small{font-size:${small?2.9:4}mm;font-weight:700;display:block;color:#e3e9f0}.cover-contact>div+div small{color:#ffba83}.cover-contact strong{display:block;font-size:${small?5.1:7}mm;margin-top:2mm;white-space:nowrap}.cover-site{text-align:center;font-size:${small?3.4:4.6}mm;font-weight:700;margin-top:5mm}
 .inner-logo{display:block;width:${small?72:100}mm;height:${small?22:30}mm;object-fit:contain;object-position:left center}.p h1{overflow-wrap:anywhere;font-size:${small?5.3:7}mm;line-height:1.1;margin:2mm 0 0}
 table{border-collapse:collapse;width:100%;table-layout:fixed;font-size:${small?3.05:4}mm;color:#202d42}th{background:#202d42;color:white;font-size:${small?2.85:3.75}mm;text-align:left;padding:2.5mm 2mm}td{border:.18mm solid #9eacbd;padding:1.5mm 2mm;overflow-wrap:anywhere;vertical-align:top;line-height:1.18}tr:nth-child(even) td{background:#f2f4f7}
 .log-table th{overflow-wrap:anywhere;line-height:1.12}.log-table td{height:${small?10.8:12.1}mm}.info-table td{padding:1.3mm 1.7mm;font-size:${small?3:3.8}mm;line-height:1.14;height:${small?5.3:7}mm}.info-table td:first-child{width:34%;font-weight:700;color:#29425c}.info-table .info-group th{background:#eaf0f6;color:#193753;border-left:1mm solid #ff4c00;font-size:${small?3.5:4.5}mm;padding:1.8mm 2mm}
 .guide-logo{display:block;width:${small?58:81}mm;height:${small?15:21}mm;object-fit:contain;object-position:left center;margin-bottom:2mm}
 .guide-banner{background:#202d42;color:white;border-left:1.5mm solid #ff4c00;padding:${small?3:4.5}mm ${small?4:5.5}mm;margin-bottom:${small?3:4}mm;overflow-wrap:anywhere}
 .guide-kicker{font-size:${small?2.6:3.5}mm;font-weight:700;color:#ffc49b;text-transform:uppercase;letter-spacing:.18mm}
 .guide-banner h1{font-size:${small?5.7:8}mm;margin:1mm 0 .6mm;line-height:1.12;color:#fff}
 .guide-meta{font-size:${small?2.7:3.6}mm;color:#e7edf3}
 .guide-text{font-size:${small?3.8:4.8}mm;line-height:1.31;overflow-wrap:anywhere}
 .guide-section{font-size:${small?4.9:6.3}mm;font-weight:850;line-height:1.12;margin:${small?2.4:3.2}mm 0 ${small?1.5:2}mm;padding:0 0 1mm;border-bottom:.35mm solid #aab7c5;color:#202d42}
 .guide-section.fire{color:#a82020;border-color:#c02626}.guide-section.fault{color:#815000;border-color:#d69a28}.guide-section.source{font-size:${small?3.65:4.9}mm;color:#4d6379}
 .guide-line{display:flex;align-items:flex-start;min-height:1.34em;gap:0}.guide-line.para-start{margin-top:.95mm}
 .guide-line>span:last-child{min-width:0;flex:1}.guide-bullet{flex:0 0 ${small?5:7}mm;color:#e45011;font-weight:800}
 .guide-key{font-weight:850;font-size:1.06em;color:#142238}.guide-gap{height:.65em}
 .note-lines div{height:${small?8.5:10}mm;border-bottom:.18mm solid #c5cfda}.note-contact{position:absolute;bottom:${small?17:23}mm;left:${small?9:13}mm;right:${small?9:13}mm;background:#f0f3f7;padding:3mm;border-left:1mm solid #ff4c00;font-size:${small?3.1:4.2}mm}.note-contact>div{display:flex;justify-content:space-between;margin-top:3mm}.note-contact strong{display:block;font-size:${small?4.5:6}mm}
 footer{position:absolute;bottom:${small?5.5:7.5}mm;left:${small?9:13}mm;right:${small?9:13}mm;display:flex;justify-content:space-between;border-top:.22mm solid #c8d0dc;padding-top:1.5mm;color:#52637b;font-size:${small?2.6:3.5}mm}
 @media screen{body{zoom:${scale};background:#e0e5eb}.paper{box-shadow:0 1mm 3mm #a3adbd}.paper:last-child{margin-bottom:0}}
 @media print{html,body{background:white;print-color-adjust:exact;-webkit-print-color-adjust:exact}.paper{box-shadow:none;margin:0}.p+.p:before{border:0}.paper.rot{transform:rotate(180deg)}}
 `;
 const body=sheets.map(s=>'<div class="paper'+(s.rot?' rot':'')+'">'+s.items.map(({page,n})=>'<article class="p '+(page.kind==='cover'?'p-cover':'')+'">'+page.html+(page.kind==='cover'?'':'<footer><span>Brunahólf · Slökkvitæki ehf.</span><span>'+n+'/'+pages.length+'</span></footer>')+'</article>').join('')+'</div>').join('');
 return '<!doctype html><html lang="is"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>'+esc(st.layout.titles.cover+' – '+st.layout.titles.service+' – '+st.company.nafn)+'</title><style>'+css+'</style></head><body>'+body+'</body></html>';
}
// ── Nýja útlitið: Skjalasnið (604), 30.12.2026 ──────────────────────────────────────────────────────────────────────────────────────────
// Agnar bað um að öll skjöl kerfisins bæru sama útlit. Bókin er smíðuð úr SÖMU gögnum og makePages les (sömu orð, tölur, reitir og skilyrði).
// Gamli smiðurinn (makePages / impose / printHtml) stendur óbreyttur hér að ofan og tekur við þegar sniðið vantar, neyðarrofinn
// (app_settings.skjalasnid.gamalt) er á eða smíðin bregst: prentun og forskoðun stoppa aldrei á útlitinu.
const snid=()=>{try{const S=window.Skjalasnid;return S&&S.virkt()?S:null}catch(_){return null}};
function brast(st,e){
 const t='þjónustubók '+(st?.company?.id??'?')+': '+String(e?.message||e).slice(0,160);
 try{console.warn('[584] skjalasnid_smidi_brast',t)}catch(_){}
 try{window.logProblem?.('skjalasnid_smidi_brast',t)}catch(_){}
}
// Stílar bókarinnar ofan á sniðið (604 ber ekki forsíðuband, tveggja dálka upplýsingar, skriflínur né arkaröðun). Forskeytið bk- er þessa skjals.
const BK_CSS=
 '.bk-fors{display:grid;grid-template-columns:1.5fr 1fr 1fr;border-radius:8px;overflow:hidden;color:#fff;background:linear-gradient(180deg,#12396c,#0b2851 55%,#081e41);border-bottom:4px solid #ff6702;box-shadow:0 1px 3px rgba(8,30,65,.07)}'+
 '.bk-fors>div{min-width:0;padding:calc(11px + 7px*var(--k)) 18px calc(12px + 7px*var(--k))}.bk-fors>div+div{border-left:1px solid rgba(255,255,255,.22)}'+
 '.bk-fors span{display:block;font-size:10.5px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:#dbe6f6}.bk-fors b{display:block;margin-top:2px;font-size:19px;font-weight:700;overflow-wrap:anywhere}.bk-fors .bk-ney span{color:#ffd9c0}'+
 '.bk-2d{display:grid;grid-template-columns:1fr 1fr;align-items:start}.bk-2d>table+table{border-left:1px solid #e3ebf6}.bk-2d>table.bk-br{grid-column:1/-1;border-left:0;border-top:1px solid #e3ebf6}'+
 '.tf.bk-kv td{overflow-wrap:anywhere}.bk-kv tr:not(.fy) td:first-child{width:40%;color:#4a5b7a}.bk-kv.bk-br tr:not(.fy) td:first-child{width:20%}.kort>.bk-kv tr:not(.fy) td:first-child{width:28%}'+
 '.tf.bk-kv tr.bk-fr td{padding-top:0}.tf.bk-kv tbody tr.bk-fr:first-child td{padding-top:calc(3.6px + 3.4px*var(--k))}.tf.bk-kv tr:has(+.bk-fr) td{border-bottom:0;padding-bottom:1px}'+
 '.tf.bk-tx td{border-bottom:0;padding:5px 16px 0;overflow-wrap:anywhere}.tf.bk-tx tr.bk-fr td{padding-top:0}.tf.bk-tx tr.bk-bil td{padding-top:13px}'+
 '.tf.bk-tx tbody tr:first-child td{padding-top:calc(8px + 4px*var(--k))}.tf.bk-tx tbody tr:last-child td{padding-bottom:calc(10px + 4px*var(--k))}'+
 '.tf td.bk-li,.bk-l.bk-li{position:relative}.tf.bk-tx td.bk-li{padding-left:40px}.bk-li>i{position:absolute;left:16px;font-style:normal;font-weight:600;color:#0b1c3d}.bk-l.bk-li{padding-left:24px}.bk-l.bk-li>i{left:0}'+
 '.tf.bk-lei tr.fy td{padding:calc(10px + 3px*var(--k)) 16px 3px;border-bottom:1.5px solid #cdd9ea;color:#0b1c3d;font-size:11px;letter-spacing:.1em}'+
 '.tf.bk-lei tr.fy td.bk-e{color:#c62828;border-bottom-color:#c62828}.tf.bk-lei tr.fy td.bk-b{color:#b34105;border-bottom-color:#ff6702}.tf.bk-lei tr.fy td.bk-h{color:#4a5b7a}'+
 '.bk-lg{display:grid;grid-template-columns:1fr 1fr;gap:calc(9px + 4px*var(--k)) 16px;padding:calc(9px + 4px*var(--k)) 16px calc(12px + 4px*var(--k))}.bk-lg>div{min-width:0}'+
 '.bk-lh{margin-bottom:6px;padding-bottom:3px;font-weight:700;font-size:13px;color:#0b1c3d;border-bottom:1.5px solid #cdd9ea}.bk-lh.bk-e{color:#c62828;border-color:#c62828}.bk-lh.bk-b{color:#b34105;border-color:#ff6702}.bk-lh.bk-h{color:#4a5b7a}'+
 '.bk-l{color:#26385b;overflow-wrap:anywhere;margin-top:4px}.bk-l.bk-bil{margin-top:11px}.kort[data-bk="guide"] .kx{white-space:normal;text-align:right;overflow-wrap:anywhere}'+
 '.tf.bk-log td{height:calc(26px + 8px*var(--k));overflow-wrap:anywhere}.tf.bk-log td+td{border-left:1px solid #e3ebf6}.tf.bk-log td:first-child{white-space:nowrap}.tf.bk-log tr.bk-fr td{height:auto;padding-top:0}.tf.bk-log tbody tr.bk-fr:first-child td{padding-top:calc(3.6px + 3.4px*var(--k))}.tf.bk-log tr:has(+.bk-fr) td{border-bottom-color:transparent;padding-bottom:0}'+
 '.tf.bk-lin{width:calc(100% - 32px);margin:0 16px 10px}.tf.bk-lin td,.tf.bk-lin tbody tr:last-child td{height:calc(24px + 8px*var(--k));padding:0;border-bottom:1px solid #cdd9ea}'+
 '.bk-samb{margin:calc(4px*var(--k)) 16px calc(12px + 4px*var(--k));display:flex;align-items:center;justify-content:space-between;gap:24px;background:#f6faff;border:1px solid #d6e0ef;border-left:4px solid #ff6702;border-radius:7px;padding:8px 14px;color:#3d4f70}'+
 '.bk-samb b{font-weight:600;color:#0b1c3d}.bk-samb>div{display:flex;gap:28px}.bk-samb strong{margin-left:6px;font-size:15px;font-weight:700;color:#0b1c3d}'+
 // fyllisíða bæklings: skriflínurnar fylla síðuna og sambandið stendur neðst
 '.sida[data-bk-fyll] main>.kort{flex:1 1 auto;display:flex;flex-direction:column}.sida[data-bk-fyll] .tf.bk-lin{flex:1 1 auto}';
// A5-bæklingur: síðan sjálf er A5 (tvær á A4 langsniði), 0,2 mm lægri en örkin eins og sniðið gerir við A4. Letrið heldur stærð sinni, spássíur og haus þéttast.
const BK_A5=
 '.sida{width:148.5mm;height:209.8mm}@media screen{body[data-zoom] .sida{min-height:209.8mm}}'+
 'header{height:56px;padding:0 26px}.m img{height:38px;margin-left:-6px}.m span{font-size:13.5px}.ti{padding:7px 26px}h1{font-size:22px}.th b{font-size:12px}main{padding-left:26px;padding-right:26px}'+
 '.bk-fors{grid-template-columns:1.35fr 1fr 1fr}.bk-fors>div{padding-left:12px;padding-right:12px}.bk-fors span{font-size:9px;letter-spacing:.08em}.bk-fors b{font-size:15px}'+
 '.kort>.bk-kv tr:not(.fy) td:first-child{width:36%}.tf.bk-log th,.tf.bk-log td{padding-left:6px;padding-right:6px}.tf.bk-log th:first-child,.tf.bk-log td:first-child{padding-left:12px}.tf.bk-log th:last-child,.tf.bk-log td:last-child{padding-right:12px}.bk-samb{flex-wrap:wrap;gap:4px 16px}.bk-samb>div{gap:16px}.bk-samb strong{font-size:13.5px}';
// Arkaröðun bæklings: tvær síður hlið við hlið á örk, í röðinni sem bkRada setur (--bk-o). Í prentskjali gildir hún aðeins á prenti, svo skjárinn
// (og mæling sniðsins) sér síðurnar í lesröð; snúningur bakhliðar er líka aðeins á prenti. Í forskoðun prentarka gildir röðunin á skjá.
const bkOrk=(pappir,prent)=>{
 const r='body{display:grid;grid-template-columns:repeat(2,max-content);align-content:start}.sida{order:var(--bk-o,0);margin:0!important}';
 return '@page{size:'+pappir+';margin:0}'+(prent?'@media print{'+r+'.sida[data-bk-snu]{transform:rotate(180deg)}}':r);
};
// Sama áherslumynstur og í guideWrap hér að ofan (verður að fylgja því): **orð**, heiti hnappa og 112.
const bkMynstur=()=>/\*\*([^*]+)\*\*|Stöðva bjöllur|Endursetja|\b(?:Enter|ESC|Reset|Silence)\b|(?<!\d)112(?!\d)|↑+/giu;
// Hvar texti lengri en rúmið er brotinn: helst á setningaskilum, annars á kommu eða bili.
function bkSkil(t,rum){
 if(rum<=0)return -1;
 for(const e of ['. ','! ','? ','; ',', ']){const k=t.lastIndexOf(e,rum-e.length);if(k>=rum*.4)return k+e.length}
 const k=t.lastIndexOf(' ',rum-1);return k>0?k+1:-1;   // -1: ekkert brot innan rúmsins
}
function bkBrjota(t,max){const out=[];t=String(t??'');while(t.length>max){let k=bkSkil(t,max);if(k<0)k=max;out.push(t.slice(0,k));t=t.slice(k)}out.push(t);return out}
// Ein textalína → HTML-bútar sem hver verður ein töflulína (mest max stafir). Kort skiptist á síður á línumörkum töflu, svo löng málsgrein má
// ekki verða ein lína sem er hærri en síða. Áhersluorð eru aldrei klofin.
function bkButar(line,max){
 const hlutar=[];let at=0;
 for(const m of line.matchAll(bkMynstur())){if(m.index>at)hlutar.push([line.slice(at,m.index),false]);hlutar.push([m[1]||m[0],true]);at=m.index+m[0].length}
 if(at<line.length)hlutar.push([line.slice(at),false]);
 const out=[];let html='',n=0;
 const loka=()=>{out.push(html);html='';n=0};
 for(let [t,feitt] of hlutar){
   if(feitt){if(n&&n+t.length>max)loka();html+='<b>'+esc(t)+'</b>';n+=t.length;continue}
   while(n+t.length>max){let k=bkSkil(t,max-n);if(k<0)k=n?0:max;html+=esc(t.slice(0,k));t=t.slice(k);loka()}
   html+=esc(t);n+=t.length;
 }
 if(html||!out.length)out.push(html);return out;
}
// Frjáls texti (aukakaflar, leiðbeiningar) → línur. Sami lestur og í guideWrap: punktur eða númer fremst, auð lína verður bil; án fastrar línubreiddar.
function bkLinur(raw){
 const out=[];let bil=false;
 for(const p of String(raw??'').split(/\r?\n/)){
   let line=p.trim();
   if(!line){bil=out.length>0;continue}
   const m=/^(?:[•●▪–-]|\d+[.)])\s+/.exec(line),merki=m?m[0].trim():'';
   if(m)line=line.slice(m[0].length);
   bkButar(line,1400).forEach((html,i)=>out.push({html,merki:i?'':merki,li:!!merki,fr:i>0,bil:bil&&!i}));
   bil=false;
 }
 return out;
}
const bkTr=l=>'<tr'+(l.fr?' class="bk-fr"':l.bil?' class="bk-bil"':'')+'><td'+(l.li?' class="bk-li"><i>'+esc(l.merki)+'</i>':'>')+l.html+'</td></tr>';
const bkDiv=l=>'<div class="bk-l'+(l.li?' bk-li':'')+(l.bil?' bk-bil':'')+'">'+(l.li?'<i>'+esc(l.merki)+'</i>':'')+l.html+'</div>';
// Kerfisupplýsingar: sömu hópar, línur og skilyrði og í makePages. Breytist annar staðurinn verður hinn að fylgja.
function bkHopar(st){
 return [
   ['Upplýsingar og þjónusta',[['Fyrirtæki',st.company.nafn],['Kennitala',st.company.kennitala],['Heimilisfang',st.ku.stadur_kerfis||st.company.heimilisfang],['Þjónustuaðili',st.ku.thjonustuadili],['Sími',st.ku.simi1],['Neyðarsími',emergencyFor(st.teg)],...(nonempty(st.ku.simi2)&&phoneDigits(st.ku.simi2)!==phoneDigits(emergencyFor(st.teg))?[['Aukasími',st.ku.simi2]]:[]),['Fjargæsla',st.ku.fjargaesla]]],
   ['Stjórnstöðvar / kerfi',arr(st.ku.stodvar).flatMap(x=>[['Stöð '+(x.nr||''),[x.stjornstod,x.model].filter(nonempty).join(' · ')],['Fjöldi slaufa',x.slaufur],['Staðsetning',x.stadsetning]])],
   ['Annar búnaður',arr(st.ku.annar_bunadur).filter(x=>nonempty(x.tegund)||nonempty(x.fjoldi)||nonempty(x.ath)).map(x=>[x.tegund,[x.fjoldi,x.ath].filter(nonempty).join(' · ')])],
   ['Athugasemdir',[['Aðrar upplýsingar',st.ku.adrar_upplysingar]]]
 ];
}
// gildi með línuskilum (eða mjög langt) fer í framhaldslínur með auðum lykli, eins og áður
const bkKvLinur=rows=>rows.flatMap(([k,v])=>String(v??'').split(/\r?\n/).flatMap(l=>bkBrjota(l,600)).map((l,i)=>[i?'':k,l,i>0]));
const bkKv=(hopar,kl)=>'<table class="tf tt bk-kv'+(kl?' '+kl:'')+'"><tbody>'+hopar.map(([t,rows])=>'<tr class="fy"><td colspan="2">'+esc(t)+'</td></tr>'+bkKvLinur(rows).map(([k,v,fr])=>'<tr'+(fr?' class="bk-fr"':'')+'><td>'+esc(k)+'</td><td><b>'+esc(v)+'</b></td></tr>').join('')).join('')+'</tbody></table>';
function bkInfo(st,small){
 const [a,b,c,d]=bkHopar(st),haegri=[b,c].filter(g=>g[1].length);
 const thungi=h=>h.reduce((n,g)=>n+1+bkKvLinur(g[1]).reduce((m,r)=>m+1+Math.floor(r[1].length/38),0),0);
 // Stutt efni á A4: tveir dálkar eins og á prufusíðunni. Annars EIN tafla beint undir kortinu, því aðeins hún skiptist á síðumörkum.
 if(!small&&haegri.length&&thungi([a])<=16&&thungi(haegri)<=16&&thungi([d])<=8)return '<div class="bk-2d">'+bkKv([a])+bkKv(haegri)+bkKv([d],'bk-br')+'</div>';
 return bkKv([a,b,c,d].filter(g=>g[1].length));
}
function bkLeidbeining(g,small){
 const kaflar=[['Virkja hnappa á stöð','',g.virkja_hnappa],['Viðbrögð við eldástandi','bk-e',g.vidbrogd_eld],['Viðbrögð við bilunarástandi','bk-b',g.vidbrogd_bilun],['Heimild','bk-h',g.heimild]].filter(x=>nonempty(x[2])).map(([t,kl,v])=>[t,kl,bkLinur(v)]);
 if(!kaflar.length)return '';
 const thungi=l=>l.reduce((n,x)=>n+1+Math.floor(x.html.length/50),0);
 // Stuttir kaflar á A4: reitir hlið við hlið eins og á prufusíðunni. Langur texti fer í töflu svo hann skiptist á síður.
 if(!small&&kaflar.length>1&&kaflar.every(k=>thungi(k[2])<=10))return '<div class="bk-lg">'+kaflar.map(([t,kl,l])=>'<div><div class="bk-lh'+(kl?' '+kl:'')+'">'+esc(t)+'</div>'+l.map(bkDiv).join('')+'</div>').join('')+'</div>';
 return '<table class="tf bk-tx bk-lei"><tbody>'+kaflar.map(([t,kl,l])=>'<tr class="fy"><td'+(kl?' class="'+kl+'"':'')+'>'+esc(t)+'</td></tr>'+l.map(bkTr).join('')).join('')+'</tbody></table>';
}
// Atvikaskráin: sömu dálkar, sömu færslur og sami lágmarksfjöldi lína og í makePages. Ein lína á færslu; löng lýsing (t.d. samantekt úr skýrslu)
// fer í framhaldslínur. Gamla upprúnnunin í heilar síður fylgir ekki: síðurnar rúma annan línufjölda en áður.
function bkSkra(S,st,small){
 const cols=visibleColumns(st),total=cols.reduce((n,c)=>n+c.width,0),radir=[];
 const br=v=>({h:String(v??'').split(/\r?\n/).map(esc).join('<br>')});
 for(const r of realRows(st.rows).filter(r=>nonempty(r.lysing)||nonempty(r.kvittun))){
   const hopar=[];let nu=[],n=0;
   for(const b of String(r.lysing??'').split(/\r?\n/).flatMap(l=>bkBrjota(l,400))){if(nu.length&&n+b.length>400){hopar.push(nu);nu=[];n=0}nu.push(b);n+=b.length}
   hopar.push(nu);
   hopar.forEach((h,i)=>radir.push({kl:i?'bk-fr':'',c:cols.map(c=>c.key==='dags'?(i?'':dmy(r.dags)):c.key==='lysing'?{h:h.map(esc).join('<br>')}:c.key==='kvittun'?(i?'':br(r.kvittun)):'')}));
 }
 const normal=cols.every(c=>c.label===COLS.find(x=>x[0]===c.key)[1])&&st.layout.titles.log.length<=30,per=normal?(small?12:16):(small?11:15);
 const target=Math.max(st.fmt.blank,radir.length+1,per);
 while(radir.length<target)radir.push(cols.map((_,i)=>i?'':'\u00a0'));
 return S.tafla(cols.map(c=>c.label),radir,{kl:'tt bk-log',breiddir:cols.map(c=>(100*c.width/total).toFixed(3)+'%')});
}
// Röð síðna á örkum bæklings: sama regla og impose() hér að ofan (ytri síður fyrst; bakhliðin snýst þegar prentarinn snýr um langhlið, og
// síðurnar tvær skipta þá um sæti). Keyrir INNI í skjalinu, fellt þangað með toString: sjálfbært fall. Skilar [sæti, á hvolfi] fyrir hverja síðu.
function bkRod(n,snua){
 var r=[],i,lo,hi;
 for(i=0;i<n/4;i++){
   lo=2*i;hi=n-1-2*i;r[hi]=[4*i,false];r[lo]=[4*i+1,false];
   if(snua){r[hi-1]=[4*i+2,true];r[lo+1]=[4*i+3,true]}else{r[lo+1]=[4*i+2,false];r[hi-1]=[4*i+3,false]}
 }
 return r;
}
// Keyrir INNI í skjalinu á eftir röðun sniðsins (snida): fyllir bækling upp í fjórar síður á örk með fyllisíðum úr <template id="bk-fyll">,
// númerar síðurnar og raðar þeim á arkir. Sjálfbært fall (fellt inn með toString) sem má keyra aftur og aftur: sniðið raðar upp á nýtt þegar
// letrið er komið, og þá fylgir þetta á eftir. Ritillinn fær boð um hverja röðun (frameElement._bkLagt) svo forskoðunin sýni rétta síðu.
function bkRada(cfg,rod){
 var d=document,w=window;
 function oll(sel){return [].slice.call(d.querySelectorAll(sel))}
 function leggja(){
   var fyll=d.getElementById('bk-fyll'),s=oll('.sida'),pads,vantar,ny,t,r;
   if(!s.length)return;
   if(cfg.fjogur&&fyll&&fyll.content&&fyll.content.firstElementChild){
     pads=s.filter(function(x){return x.hasAttribute('data-bk-fyll')});
     vantar=(4-(s.length-pads.length)%4)%4;
     while(pads.length>vantar){t=pads.pop();t.parentNode.removeChild(t)}
     while(pads.length<vantar){
       ny=fyll.content.firstElementChild.cloneNode(true);t=ny.querySelector('.ti');if(t)t.parentNode.removeChild(t);
       s=oll('.sida');t=s[s.length-1];t.parentNode.insertBefore(ny,t.nextSibling);pads.push(ny);
     }
     s=oll('.sida');
   }
   r=cfg.ork?rod(s.length,cfg.snua):null;
   s.forEach(function(x,j){
     var p=x.querySelector('header .pi'),d0=p&&p.getAttribute('data-d');
     if(p&&d0!=null)p.textContent=s.length>1?(d0?d0+' · síða ':'Síða ')+(j+1)+' af '+s.length:d0;
     if(r&&r[j]){x.style.setProperty('--bk-o',String(r[j][0]));if(r[j][1])x.setAttribute('data-bk-snu','1');else x.removeAttribute('data-bk-snu')}
     else{x.style.removeProperty('--bk-o');x.removeAttribute('data-bk-snu')}
   });
 }
 function keyra(){try{leggja()}catch(e){}try{var f=w.frameElement;if(f&&typeof f._bkLagt==='function')f._bkLagt()}catch(e){}}
 function seinna(){w.setTimeout(keyra,0)}
 function letur(){try{Promise.all(['400','500','600','700'].map(function(v){return d.fonts.load(v+' 12px Poppins','Þjónusta')})).then(seinna,seinna)}catch(e){}}
 d.addEventListener('DOMContentLoaded',function(){keyra();letur()});
 w.addEventListener('load',function(){seinna();letur();w.setTimeout(keyra,400)});
 w.addEventListener('beforeprint',keyra);
}
// Bókin í nýja útlitinu. o.ork: 'prent' (arkir á prenti) · 'skjar' (arkir á skjá, forskoðun prentarka) · annars stakar síður. o.forskodun: ramminn í ritlinum.
// Kastar ef smíðin bregst; kallarinn tekur þá gömlu leiðina.
function nyBok(S,st,o={}){
 st={...st,layout:layout(st.layout,st.teg)};
 const K=KERFI[st.teg],T=st.layout.titles,small=st.fmt.size==='a5',baeklingur=st.fmt.size!=='a4flat',ork=baeklingur&&o.ork?o.ork:false;
 // akkeri fyrir forskoðunina (hvaða síðu á að sýna); framhaldskort erfa það þegar sniðið skiptir korti
 const merkt=(merki,kort)=>kort.replace('<div class="kort"','<div class="kort" data-bk="'+merki+'"');
 S.nytt();
 let efni='<div class="bk-fors" data-bk="cover"><div><span>Heimilisfang</span><b>'+esc(st.ku.stadur_kerfis||st.company.heimilisfang||'')+'</b></div><div><span>Sími Brunahólfs</span><b>'+phone+'</b></div><div class="bk-ney"><span>Neyðarnúmer</span><b>'+emergencyFor(st.teg)+'</b></div></div>';
 if(st.fmt.info)efni+=merkt('info',S.kort(T.info,bkInfo(st,small)));
 for(const [i,c] of st.layout.sections.entries()){
   if(!nonempty(c.title)&&!nonempty(c.text))continue;
   const l=bkLinur(c.text);
   efni+=merkt('custom-'+i,S.kort(titleText(c.title,'Kerfislýsing'),l.length?'<table class="tf bk-tx"><tbody>'+l.map(bkTr).join('')+'</tbody></table>':''));
 }
 for(const g of st.selected)efni+=merkt('guide',S.kort(T.guide,bkLeidbeining(g,small),{haegri:esc(g.stodvargerd)+(nonempty(g.framleidandi)?' · '+esc(g.framleidandi):'')}));
 efni+=merkt('log',S.kort(T.log,bkSkra(S,st,small)));
 // skriflínurnar eru tafla beint undir kortinu svo þær skiptist á síðumörkum eins og annað
 const linur='<table class="tf bk-lin"><tbody>'+'<tr><td></td></tr>'.repeat(small?12:18)+'</tbody></table>';
 const samb='<div class="bk-samb"><b>Brunahólf – '+esc(K.stutt)+'sþjónusta</b><div><span>Sími <strong>'+phone+'</strong></span><span>Neyðarnúmer <strong>'+emergencyFor(st.teg)+'</strong></span></div></div>';
 efni+=merkt('notes',S.kort(T.notes,linur+samb));
 const haus={heiti:T.cover+' · '+T.service,pilla:'',eb:T.cover,titill:T.service,haegri:'<b>brunaholf.is</b>',buid:false};
 // Fyllisíðan og skriftan standa AFTAST: sniðið rennir framhaldssíðum inn í síðuna á undan, svo ekkert annað má standa á milli síðna.
 const sidur=[S.sida({...haus,efni})];
 if(baeklingur)sidur.push('<template id="bk-fyll">'+S.sida({...haus,efni:S.kort(T.notes,linur+samb,{nr:false})}).replace('<div class="sida"','<div class="sida" data-bk-fyll="1"')+'</template>');
 if(baeklingur||o.forskodun)sidur.push('<script>('+bkRada.toString()+')('+JSON.stringify({fjogur:baeklingur,ork:!!ork,snua:ork==='prent'&&st.fmt.flip==='long'})+','+bkRod.toString()+')<\/script>');
 return S.skjal({titill:T.cover+' – '+T.service+' – '+st.company.nafn,css:BK_CSS+(small?BK_A5:'')+(ork?bkOrk(dims(st.fmt).paper,ork==='prent'):'')+(o.forskodun?'html{overflow:hidden}':''),sidur});
}
// Prentskjalið: nýja útlitið þegar sniðið er virkt, annars (eða bregðist smíðin) gamla prentskjalið óbreytt.
function bokPrentHtml(st){
 const S=st.snidBrast?null:snid();
 if(S){try{return nyBok(S,st,{ork:st.fmt.size==='a4flat'?false:'prent'})}catch(e){brast(st,e)}}
 const p=makePages(st);return printHtml(st,p,impose(p,st.fmt));
}
// Small, isolated workspace. Does not restyle the company or inspection pages.
const CSS=`
 :host{all:initial;position:fixed;inset:0;z-index:99990;display:block;font-family:Inter,"IBM Plex Sans",system-ui,sans-serif;color:#182337}
 *{box-sizing:border-box}button,input,textarea,select{font:inherit}button{cursor:pointer}button:disabled{opacity:.55;cursor:wait}
 .veil{position:absolute;inset:0;background:#0b1426b8;backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;padding:20px}
 .win{background:#f4f6f9;width:min(1190px,96vw);height:min(820px,92vh);height:min(820px,92dvh);border:1px solid #44546b;border-radius:16px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 26px 80px #0008}
 .head{display:flex;align-items:center;gap:12px;padding:15px 20px;background:linear-gradient(115deg,#1b2c43,#111e31);color:white;border-bottom:3px solid #ff5b20;flex:none}
 .bookico{display:grid;place-items:center;width:41px;height:41px;border-radius:9px;background:#ffffff13;font-size:22px;border:1px solid #ffffff26;flex:none}
 .head h1{font-size:19px;font-weight:760;margin:0;letter-spacing:-.4px}.head small{display:block;margin-top:3px;color:#c0cbd9;font-size:12px;line-height:1.5}
 .grow{flex:1;min-width:0}.close{font-size:21px;color:#fff;border:1px solid #ffffff32;background:#ffffff12;border-radius:8px;width:34px;height:34px}
 .body{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr);overflow:hidden}
 .left{min-width:0;min-height:0;display:flex;flex-direction:column;background:#f7f9fc;border-right:1px solid #dfe5ec}
 .tabs{display:flex;gap:4px;padding:12px 14px 0;background:#fff;border-bottom:1px solid #dbe2eb;overflow-x:auto;flex:none}
 .tab{white-space:nowrap;border:0;border-bottom:3px solid transparent;background:transparent;color:#5d6e83;padding:10px 7px;font-size:12px;font-weight:700}
 .tab.active{color:#1e344f;border-color:#ff5b20}.cnt{font-size:10px;background:#e4eaf2;border-radius:6px;margin-left:4px;padding:2px 5px}
 .panel{padding:16px;min-height:0;overflow:auto;flex:1;scrollbar-width:thin}
 .section{background:#fff;border:1px solid #dfe5ed;border-radius:11px;padding:14px;margin:0 0 12px;box-shadow:0 2px 5px #18324c06}
 .section h2{font-size:14px;margin:0 0 11px;color:#253b55;font-weight:750}.section h3{font-size:13px;margin:12px 0 8px}.hint{font-size:12px;color:#68798e;line-height:1.5;margin:5px 0 10px}
 .row{display:flex;gap:8px;align-items:center}.wrap{flex-wrap:wrap}.two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.three{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.field{display:flex;flex-direction:column;gap:5px;font-size:11.5px;font-weight:700;color:#43546c;min-width:0;margin-bottom:10px}
 input,textarea,select{display:block;width:100%;min-width:0;border:1px solid #cfd8e4;background:white;border-radius:7px;color:#182337;padding:9px 10px;outline:none;font-size:13px;font-weight:400}
 input:focus,textarea:focus,select:focus{border-color:#f26728;box-shadow:0 0 0 2px #ff5c2018}textarea{min-height:70px;resize:vertical}input[type=checkbox]{width:17px;height:17px;accent-color:#f45e24;padding:0;flex:none}
 .choice{background:#fff;border:1px solid #d5dee9;color:#25374f;min-width:0;border-radius:10px;padding:12px 9px;text-align:left;display:flex;flex-direction:column;gap:5px;align-items:flex-start}
 .choice strong{font-size:13px}.choice small{font-size:11px;line-height:1.4;color:#65758b}.choice .big{font-size:20px;font-weight:800;letter-spacing:-.5px}
 .choice.on{border:2px solid #f56627;padding:11px 8px;background:#fff8f3;box-shadow:0 2px 8px #e9572310}
 .paper-symbol{display:inline-block;width:26px;height:33px;border:1px solid #8b9eb3;border-radius:2px;background:#f5f8fc;position:relative}.paper-symbol.fold:after{content:"";position:absolute;left:50%;height:100%;border-left:1px dashed #b3c0ce}.choice.on .paper-symbol{border-color:#f56627}
 .opt{display:flex;gap:9px;align-items:center;padding:9px 0;color:#253b55;font-size:13px;font-weight:600;cursor:pointer}.pill{border:1px solid #cdd8e4;border-radius:7px;padding:7px 10px;background:#fdfefe;color:#36516c;font-weight:650;font-size:12px}.pill.on{background:#203449;color:#fff;border-color:#203449}
 .btn{border:1px solid #ccd6e2;border-radius:8px;padding:9px 12px;background:#fff;color:#233b55;font-weight:700;font-size:12px;white-space:nowrap}.btn:hover{border-color:#879aaf;background:#f2f6fa}.primary{background:#f45d20;border-color:#e64d13;color:white}.primary:hover{background:#d94e18;border-color:#d94e18}.dark{background:#20364f;border-color:#20364f;color:white}.dark:hover{background:#304b67;color:white}.subtle{background:transparent;border-color:transparent}.danger{background:#fff5f2;border-color:#ffd7cc;color:#ad3526}.sm{padding:6px 8px;font-size:11px}.iconbtn{width:30px;height:30px;padding:0;flex:none}
 .summary{padding:11px;border:1px solid #dce5ee;border-radius:8px;background:#f6f9fc;font-size:13px;line-height:1.6}.summary b{color:#20354d}.muted{color:#68798e;font-size:12px}
 .tablewrap{overflow:auto;border:1px solid #dfe5ed;border-radius:8px;margin-bottom:8px}.edit-table{width:100%;border-collapse:collapse;font-size:11px;min-width:390px}.edit-table th{text-align:left;padding:8px;background:#eef2f7;color:#3b536e;white-space:nowrap}.edit-table td{padding:5px;border-top:1px solid #e7ecf2;vertical-align:top}.edit-table input,.edit-table textarea{padding:7px;font-size:12px;min-width:65px}.edit-table textarea{min-height:40px}.edit-table td:last-child{width:34px}
 .right{min-width:0;display:flex;flex-direction:column;min-height:0;background:#e9eef4;padding:13px}
 .pre-head{display:flex;justify-content:space-between;align-items:center;gap:7px;margin-bottom:10px;flex-wrap:wrap}.pre-head b{font-size:13px;color:#20364f}.preview-area{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;overflow:auto;background:radial-gradient(circle at 50% 10%,#f4f7fb,#dce4ed);border:1px solid #d1dbe6;border-radius:10px;padding:12px}
 .preview-frame{display:block;flex:none;border:0;box-shadow:0 7px 25px #32475e30;background:#fff;max-width:100%}
 .pre-foot{display:flex;gap:8px;align-items:center;justify-content:space-between;padding:10px 0 0;color:#526780;font-size:12px;flex:none}
 .foot{display:flex;gap:9px;align-items:center;padding:12px 16px;background:#fff;border-top:1px solid #dbe3ed;flex:none}.status{font-size:12px;color:#57697e;flex:1;min-width:0}.status.error{color:#b12222}.status.ok{color:#147b50}
 .full{flex:1;min-height:0;overflow:auto;padding:15px 18px;background:#f5f7fa}
 .hubgrid{display:grid;grid-template-columns:1.15fr .85fr;gap:14px}.hubgrid .section{align-self:start}
 .list-item{width:100%;display:flex;align-items:center;gap:10px;padding:11px 10px;border:1px solid #e0e6ee;background:#fff;border-radius:8px;margin:6px 0;text-align:left;color:#223953}
 .list-item:hover{background:#f5f8fc;border-color:#b2c1d2}.list-item b{display:block;font-size:13px}.list-item small{display:block;font-size:11px;color:#667b90;margin-top:3px}.arrow{font-weight:800;font-size:18px;color:#f45d20}
 .tag{border-radius:5px;padding:4px 6px;background:#eaf1f8;font-size:10px;color:#455b74;white-space:nowrap;font-weight:700}.tag.green{background:#e2f5e9;color:#187449}
 .template-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:end}.template-row .field{margin:0}.snid-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.snid-grid .field{margin:0}.column-row{display:grid;grid-template-columns:19px 84px minmax(0,1fr);align-items:center;gap:7px;margin:6px 0;font-size:12px;color:#405772}.column-row input[type=text]{padding:7px}.column-row.off{opacity:.65}.column-row .fixed{color:#8c9bad;text-align:center}.snid-card{background:#f7f9fc;border:1px solid #dce5ee;border-radius:9px;padding:10px;margin:8px 0}.snid-card textarea{min-height:95px}.snid-card .field{margin-bottom:7px}
 .guide-card{border:1px solid #dce5ee;border-radius:9px;padding:10px;background:#fff;margin-bottom:7px}.guide-card b{font-size:13px}.guide-card .hint{margin:4px 0 3px}
 .notice{background:#fff7ed;border:1px solid #ffdfbc;color:#805125;border-radius:8px;padding:10px;font-size:12px;line-height:1.45;margin-bottom:10px}
 .empty{padding:16px 8px;text-align:center;font-size:12px;color:#6c7e94}.loading{padding:22px;text-align:center;color:#5e7288;font-size:13px}
 @media(max-width:780px){.veil{padding:0;align-items:stretch}.win{width:100%;height:100%;border-radius:0;max-height:none}.head{padding:12px}.head h1{font-size:16px}.head small{font-size:11px}.body{display:flex;flex-direction:column;overflow:auto}.left{flex:none;border-right:0;min-height:0}.panel{max-height:none;overflow:visible;padding:12px}.right{min-height:420px;flex:none}.tabs{padding-top:5px}.hubgrid{grid-template-columns:1fr}.foot{padding:9px;flex-wrap:wrap}.status{flex-basis:100%}.head .bookico{width:34px;height:34px}.choice strong{font-size:12px}}
 @media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important}}
 `;
 let host=null,root=null,state=null,hub=null,request=0,resizeObserver=null,previousFocus=null,previewTimer=null;
 const $=sel=>root?.querySelector(sel);
 const lockControls=()=>{const a=[...root.querySelectorAll('button,input,textarea,select')].filter(x=>!x.disabled);a.forEach(x=>x.disabled=true);return ()=>a.forEach(x=>x.disabled=false)};
 const status=(s,kind='')=>{const el=$('.status');if(el){el.textContent=s;el.className='status '+kind}};
 function mount(){
   if(host)return;
   previousFocus=document.activeElement;host=document.createElement('div');host.id='_tb-workspace-host';root=host.attachShadow({mode:'open'});document.body.appendChild(host);
   root.innerHTML='<style>'+CSS+'</style><div class="veil"><section class="win" role="dialog" aria-modal="true" aria-label="Þjónustubækur"></section></div>';
   root.addEventListener('keydown',e=>{
      if(e.key==='Escape'){if(document.getElementById('_th-print-modal'))return;e.stopPropagation();close()}
      if(e.key==='Tab'){const els=[...root.querySelectorAll('button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex="0"]')].filter(x=>x.getClientRects().length);if(!els.length)return;const a=root.activeElement;if(e.shiftKey&&a===els[0]){e.preventDefault();els.at(-1).focus()}else if(!e.shiftKey&&a===els.at(-1)){e.preventDefault();els[0].focus()}}
   });
 }
 function canLeave(){if(state?.saving||hub?.saving)return false;return !((state?.dirty||state?.guideDirty||hub?.guideDirty))||window.confirm('Óvistaðar breytingar. Loka án þess að vista?')}
 function close(){if(!canLeave())return;request++;clearTimeout(previewTimer);resizeObserver?.disconnect();resizeObserver=null;host?.remove();host=null;root=null;state=null;hub=null;previousFocus?.focus?.()}
 function shell(title,subtitle,html,foot){
   mount();const previous=$('.win'),el=previous.cloneNode(false);previous.replaceWith(el);el.innerHTML='<header class="head"><span class="bookico" aria-hidden="true">▤</span><div class="grow"><h1>'+esc(title)+'</h1><small>'+esc(subtitle)+'</small></div><button class="close" data-action="close" aria-label="Loka">×</button></header>'+html+'<footer class="foot">'+foot+'</footer>';
   for(const button of el.querySelectorAll('[data-action="close"]'))button.onclick=e=>{e.stopPropagation();close()};
 }
 function field(label,key,value,attr='data-ku',type='text',ph=''){return '<label class="field">'+esc(label)+'<input '+attr+'="'+esc(key)+'" type="'+type+'" value="'+esc(value)+'" placeholder="'+esc(ph)+'"></label>'}
 function area(label,key,value,attr='data-ku',ph=''){return '<label class="field">'+esc(label)+'<textarea '+attr+'="'+esc(key)+'" placeholder="'+esc(ph)+'">'+esc(value)+'</textarea></label>'}
 const btn=(label,a,cls='btn',more='')=>'<button type="button" class="'+cls+'" data-action="'+a+'" '+more+'>'+esc(label)+'</button>';
 function cardsFormat(st){
   const a=[['a5','A5 bók','A4 blað, brotið í miðju'],['a4','A4 bók','A3 blað, brotið í miðju'],['a4flat','A4 síður','A4 blöð, óbrotin']];
   return '<div class="three">'+a.map(([key,name,sub])=>'<button class="choice '+(st.fmt.size===key?'on':'')+'" data-format="'+key+'" aria-pressed="'+(st.fmt.size===key)+'"><span class="paper-symbol '+(key==='a4flat'?'':'fold')+'"></span><strong>'+name+'</strong><small>'+sub+'</small></button>').join('')+'</div>';
 }
 function bookPanel(st){
   return '<div class="section"><h2>Prentform</h2>'+cardsFormat(st)+'<div class="hint" style="margin-top:10px">'+(st.fmt.size==='a5'?'A5 lokuð · A4 liggjandi, tvíhliða.':'a4'===st.fmt.size?'A4 lokuð · A3 liggjandi, tvíhliða.':'A4 standandi, venjuleg skjöl.')+'</div>'+
    (st.fmt.size==='a4flat'?'':'<span class="muted">Snúningur við tvíhliða prentun</span><div class="row" style="margin:6px 0 0">'+['long','short'].map(k=>'<button class="pill '+(st.fmt.flip===k?'on':'')+'" data-flip="'+k+'">'+(k==='long'?'Langri brún':'Styttri brún')+'</button>').join('')+'</div>')+'</div>'+
    '<div class="section"><h2>Forsíða</h2><div class="summary"><b>'+esc(st.company.nafn)+'</b><br>'+esc(st.company.kennitala||'')+'</div><div style="height:10px"></div>'+field('Heimilisfang á bók','stadur_kerfis',st.ku.stadur_kerfis)+'<div class="two"><div class="summary"><span class="muted">Sími Brunahólfs</span><br><b>'+phone+'</b></div><div class="summary"><span class="muted">Neyðarnúmer þjónustu</span><br><b>'+emergencyFor(st.teg)+'</b></div></div></div>'+
    '<div class="section"><h2>Innihald bókar</h2><label class="opt"><input type="checkbox" data-info '+(st.fmt.info?'checked':'')+'> Kerfisupplýsingar í prentuðu bókinni</label><div class="row"><label class="field grow">Skráningarlínur að lágmarki<select data-blank>'+[12,24,36].map(n=>'<option '+(st.fmt.blank===n?'selected':'')+' value="'+n+'">'+n+' línur</option>').join('')+'</select></label></div><div class="summary"><b>'+st.selected.length+' leiðbeining'+(st.selected.length===1?'':'ar')+'</b> valdar <span class="muted">· bæta við í flipanum Leiðbeiningar</span></div></div>';
 }
 function layoutPanel(st){
   const defaults=builtinTemplates(st.teg),custom=st.templates||[],options=defaults.concat(custom);
   const input=(label,key,val,max,attr='data-title')=>'<label class="field">'+esc(label)+'<input '+attr+'="'+esc(key)+'" type="text" maxlength="'+max+'" value="'+esc(val)+'"></label>';
   return '<div class="section"><h2>Tilbúin snið</h2><div class="template-row"><label class="field">Veldu snið<select data-template-choice><option value="">Veldu úr sniðasafni</option><optgroup label="Grunnsnið">'+defaults.map(t=>'<option value="'+esc(t.id)+'" '+(st.templateChoice===t.id?'selected':'')+'>'+esc(t.name)+'</option>').join('')+'</optgroup>'+(custom.length?'<optgroup label="Vistuð snið">'+custom.map(t=>'<option value="'+esc(t.id)+'" '+(st.templateChoice===t.id?'selected':'')+'>'+esc(t.name)+'</option>').join('')+'</optgroup>':'')+'</select></label>'+btn('Nota snið','apply-template','btn dark',st.templateChoice&&options.some(t=>t.id===st.templateChoice)?'':'disabled')+'</div>'+
    ((st.loadingTemplates||st.templates===null)?'<p class="hint">Sæki vistuð snið…</p>':st.templateError?'<p class="hint">'+esc(st.templateError)+'</p>'+btn('Reyna aftur','reload-templates','btn sm'):'<p class="hint">Valið snið afritast í þessa bók. Fyrirtæki, færslur og leiðbeiningar haldast.</p>')+'</div>'+
    '<div class="section"><div class="row"><h2 class="grow">Heiti og fyrirsagnir</h2>'+btn('Sjá forsíðu','preview-cover','btn sm')+'</div><div class="snid-grid">'+TITLES.map(([k,label])=>input(label,k,st.layout.titles[k],k==='cover'?32:64)).join('')+'</div></div>'+
    '<div class="section"><div class="row"><h2 class="grow">Dálkar atvikaskrár <span class="cnt">'+visibleColumns(st).length+'</span></h2>'+btn('Sjá skrá','preview-log','btn sm')+'</div><p class="hint">Breyttu heitum. Klukka og skynjari eru valfrjálsir auðir dálkar fyrir handskrifaðar færslur.</p>'+st.layout.columns.map(c=>{const optional=c.key==='kl'||c.key==='skynjari';return '<div class="column-row '+(c.visible?'':'off')+'">'+(optional?'<input type="checkbox" data-column-visible="'+c.key+'" aria-label="Sýna '+esc(COLS.find(x=>x[0]===c.key)[1])+'" '+(c.visible?'checked':'')+'>':'<span class="fixed" title="Grunndálkur">✓</span>')+'<span>'+esc(COLS.find(x=>x[0]===c.key)[1])+'</span><input type="text" maxlength="36" data-column-title="'+c.key+'" aria-label="Heiti '+esc(COLS.find(x=>x[0]===c.key)[1])+'" value="'+esc(c.label)+'" '+(c.visible?'':'disabled')+'></div>'}).join('')+'</div>'+
    '<div class="section"><div class="row"><h2 class="grow">Aukakaflar</h2>'+btn('+ Kafli','add-section','btn sm',st.layout.sections.length>=20?'disabled':'')+'</div><p class="hint">Settu inn kerfislýsingu, viðbótarupplýsingar eða annan texta. **orð** verða feitletruð.</p>'+st.layout.sections.map((c,i)=>'<div class="snid-card"><div class="row"><b class="grow muted">Kafli '+(i+1)+'</b>'+btn('Sjá','preview-custom','btn sm','data-index="'+i+'"')+btn('×','remove-section','btn danger iconbtn','data-index="'+i+'" aria-label="Fjarlægja kafla"')+'</div>'+input('Heiti',i,c.title,64,'data-section-title')+'<label class="field">Texti<textarea data-section-text="'+i+'" maxlength="12000" placeholder="Skrifaðu texta hér…">'+esc(c.text)+'</textarea></label></div>').join('')+'</div>'+
    '<div class="section"><h2>Vista eigið snið</h2><p class="hint">Deilt snið í safni starfsmanna: heiti, dálkar, aukakaflar og prentform. Ekki setja viðskiptavinagögn í snið sem á að endurnota.</p><div class="template-row">'+input('Heiti nýs sniðs','name',st.templateName,64,'data-template-name')+btn('Vista snið','save-template','btn primary',st.templateError||st.loadingTemplates||st.templates===null?'disabled':'')+'</div></div>';
 }
 async function fetchTemplates(st){
   if(st.loadingTemplates)return;st.loadingTemplates=true;st.templateError='';
   try{st.templates=await loadTemplates(st.teg)}catch(e){st.templates=[];st.templateError='Ekki náðist í sniðasafnið: '+fail('snid_lestur',e)}
   st.loadingTemplates=false;
   if(state===st&&st.tab==='layout'){
     const active=root.activeElement,attr=active&&['data-title','data-column-title','data-section-title','data-section-text','data-template-name'].find(a=>active.hasAttribute(a)),value=attr?active.getAttribute(attr):null,start=attr?active.selectionStart:null,end=attr?active.selectionEnd:null;
     renderPanel(st);
     if(attr){const target=[...root.querySelectorAll('['+attr+']')].find(e=>e.getAttribute(attr)===value);target?.focus();if(start!==null)target?.setSelectionRange?.(start,end)}
   }
 }
 function previewKind(st,kind,index=0){
   st.akkeri=kind==='custom'?'custom-'+index:kind;   // nýja útlitið finnur síðuna sjálft (stillaForskodun)
   st.previewMode='book';const ps=makePages(st),matches=ps.map((p,i)=>[p,i]).filter(([p])=>p.kind===kind&&(kind!=='custom'||p.sectionIndex===index));
   st.previewIndex=matches[0]?.[1]??0;schedulePreview();
 }
 function rowTable(type,rows,columns){
   return '<div class="tablewrap"><table class="edit-table"><thead><tr>'+columns.map(k=>'<th>'+esc(k[1])+'</th>').join('')+'<th></th></tr></thead><tbody>'+rows.map((r,i)=>'<tr data-index="'+i+'">'+columns.map(([key,label,t])=>'<td>'+(t==='textarea'?'<textarea rows="2" data-row="'+type+'" data-key="'+key+'" aria-label="'+esc(label)+'">'+esc(r[key])+'</textarea>':'<input data-row="'+type+'" data-key="'+key+'" aria-label="'+esc(label)+'" type="'+(t||'text')+'" value="'+esc(r[key]??'')+'">')+'</td>').join('')+'<td>'+btn('×','remove-'+type,'btn danger iconbtn','data-index="'+i+'" aria-label="Fjarlægja línu"')+'</td></tr>').join('')+'</tbody></table></div>';
 }
 function systemPanel(st){const k=st.ku;return '<div class="section"><h2>Upplýsingar um kerfið</h2><div class="two">'+field('Þjónustuaðili','thjonustuadili',k.thjonustuadili)+field('Fjargæsla','fjargaesla',k.fjargaesla)+field('Sími','simi1',k.simi1)+field('Sími 2 / aukasími','simi2',k.simi2)+'</div></div><div class="section"><div class="row"><h2 class="grow">Stöðvar / kerfi</h2>'+btn('+ Stöð','add-stodvar','btn sm')+'</div>'+rowTable('stodvar',k.stodvar,[['nr','Nr.'],['stjornstod','Stjórnstöð'],['slaufur','Slaufur'],['model','Model'],['stadsetning','Staðsetning']])+'</div><div class="section"><div class="row"><h2 class="grow">Annar búnaður</h2>'+btn('+ Búnaður','add-annar_bunadur','btn sm')+'</div>'+rowTable('annar_bunadur',k.annar_bunadur,[['tegund','Tegund'],['fjoldi','Fjöldi'],['ath','Athugasemdir']])+area('Aðrar upplýsingar','adrar_upplysingar',k.adrar_upplysingar)+'</div>'}
 function logPanel(st){return '<div class="section"><div class="row"><h2 class="grow">Þjónustu- og atvikaskrá</h2>'+btn('+ Færsla','add-rows','btn primary sm')+'</div><p class="hint">Skráðar færslur fylgja bókinni. Auðar prentlínur eru sjálfvirkar og vistast ekki sem atvik.</p>'+rowTable('rows',st.rows,[['dags',st.layout.columns.find(c=>c.key==='dags').label,'date'],['lysing',st.layout.columns.find(c=>c.key==='lysing').label,'textarea'],['kvittun',st.layout.columns.find(c=>c.key==='kvittun').label]])+(st.rows.length?'':'<div class="empty">Engar færslur skráðar.</div>')+'</div>'}
 function guideForm(ctx){
   const g=ctx.guideDraft;
   return '<div class="section"><div class="row"><h2 class="grow">'+(ctx.guideBookIndex!=null?'Breyta leiðbeiningu í þessari bók':ctx.guideEdit?'Breyta leiðbeiningu í safni':'Ný kerfisleiðbeining')+'</h2>'+btn('Hætta við','cancel-guide','btn sm')+'</div><div class="notice">Notaðu staðfestar leiðbeiningar frá framleiðanda eða viðurkenndum þjónustuaðila. Skrifaðu **orð** til að feitletra áhersluorð í prentun. Hnappaheiti eru einnig feitletruð sjálfkrafa.</div><div class="two">'+field('Gerð / model','stodvargerd',g.stodvargerd,'data-guide')+field('Framleiðandi','framleidandi',g.framleidandi,'data-guide')+'</div>'+area('Virkja hnappa á stöð','virkja_hnappa',g.virkja_hnappa,'data-guide')+area('Viðbrögð við eldástandi','vidbrogd_eld',g.vidbrogd_eld,'data-guide')+area('Viðbrögð við bilunarástandi','vidbrogd_bilun',g.vidbrogd_bilun,'data-guide')+area('Heimild (nauðsynleg)','heimild',g.heimild,'data-guide','Handbók, skjal, útgáfa eða staðfest heimild')+btn(ctx.guideBookIndex!=null?'Nota í þessari bók':'Vista í leiðbeiningasafni','save-guide','btn primary')+'</div>';
 }
 function guideList(ctx,st){
   if(ctx.library===null)return '<div class="loading">Sæki leiðbeiningasafn…</div>';
   if(ctx.libraryError)return '<div class="notice">Ekki náðist í leiðbeiningar. '+esc(ctx.libraryError)+'</div>'+btn('Reyna aftur','reload-guides');
   const models=st?arr(st.ku.stodvar).map(s=>String(s.model||'').trim().toLowerCase()).filter(Boolean):[];
   const all=ctx.library.map((g,i)=>({g,i,match:models.some(m=>m===guideKey(g))})).sort((a,b)=>Number(b.match)-Number(a.match)||a.g.stodvargerd.localeCompare(b.g.stodvargerd,'is'));
   return '<label class="field">Leita í leiðbeiningasafni<input data-guide-search placeholder="Gerð eða framleiðandi" value="'+esc(ctx.guideSearch||'')+'"></label><div id="guide-results">'+all.map(({g,i,match})=>'<div class="guide-card" data-guide-result="'+esc((g.stodvargerd+' '+g.framleidandi).toLowerCase())+'"><div class="row"><div class="grow"><b>'+esc(g.stodvargerd)+'</b>'+(match?' <span class="tag green">Passar við model</span>':'')+'<p class="hint">'+esc(g.framleidandi||'')+'</p></div>'+ (st?(st.selected.some(x=>guideKey(x)===guideKey(g))?'<span class="tag green">Valið</span>':btn('+ Velja','select-guide','btn sm','data-index="'+i+'"')):'')+btn('Breyta','edit-guide','btn sm','data-index="'+i+'"')+'</div><details><summary class="muted">Sjá leiðbeiningu og heimild</summary><div class="hint">'+[g.virkja_hnappa,g.vidbrogd_eld,g.vidbrogd_bilun,g.heimild].filter(nonempty).map(s=>'<p style="white-space:pre-wrap">'+esc(s)+'</p>').join('')+'</div></details></div>').join('')+(all.length?'':'<p class="empty">Engar leiðbeiningar skráðar.</p>')+'</div>';
 }
 function guidePanel(ctx,st){
   return (st?'<div class="section"><h2>Leiðbeiningar í þessari bók ('+st.selected.length+')</h2>'+st.selected.map((g,i)=>'<div class="guide-card"><div class="row"><div class="grow"><b>'+esc(g.stodvargerd)+'</b><p class="hint">'+esc(g.framleidandi||'')+'</p></div>'+btn('Breyta','edit-book-guide','btn sm','data-index="'+i+'"')+btn('×','unselect-guide','btn danger iconbtn','data-index="'+i+'" aria-label="Taka úr bók"')+'</div></div>').join('')+(st.selected.length?'':'<p class="hint">Veldu eina eða fleiri úr safninu. Þær fá eigin prentsíður.</p>')+'</div>':'')+
   (ctx.guideDraft?guideForm(ctx):'<div class="section"><div class="row"><h2 class="grow">Kerfisleiðbeiningasafn</h2>'+btn('+ Ný leiðbeining','new-guide','btn sm')+'</div>'+guideList(ctx,st)+'</div>');
 }
 function drawEditor(st){
   state=st;hub=null;if(st.tab==='log'){st.akkeri='log';st.previewIndex=Math.max(0,makePages(st).findIndex(p=>p.kind==='log'))}const tabs=[['book','Bókin'],['layout','Snið'],['system','Kerfi'],['guides','Leiðbeiningar'],['log','Atvikaskrá']];
   const html='<div class="body"><div class="left"><nav class="tabs">'+tabs.map(([id,name])=>'<button class="tab '+(id===st.tab?'active':'')+'" data-tab="'+id+'">'+name+(id==='guides'?'<span class="cnt">'+st.selected.length+'</span>':id==='log'?'<span class="cnt">'+st.rows.length+'</span>':'')+'</button>').join('')+'</nav><div class="panel"></div></div><aside class="right"><div class="pre-head"><b>Forskoðun</b><div class="row"><button class="pill" data-preview="book">Bók</button><button class="pill" data-preview="print">Prentarkir</button></div></div><div class="preview-area"><iframe title="Forskoðun þjónustubókar" class="preview-frame" sandbox=""></iframe></div><div class="pre-foot"><button class="btn sm" data-action="prev" aria-label="Fyrri síða">‹ Fyrri</button><span id="preview-label"></span><button class="btn sm" data-action="next" aria-label="Næsta síða">Næsta ›</button></div></aside></div>';
   shell('Þjónustubók · '+KERFI[st.teg].heiti,st.company.nafn+' · '+(st.company.heimilisfang||'') ,html,'<div class="status">'+(st.bok.id?'Vistuð bók':'Ný bók · ekki vistuð')+'</div>'+btn('Til baka','back')+btn('Prenta / PDF','print','btn dark')+btn('Vista bók','save','btn primary'));
   bindEditor(st);renderPanel(st);refreshPreview();
   resizeObserver?.disconnect();if(window.ResizeObserver){resizeObserver=new ResizeObserver(()=>schedulePreview());resizeObserver.observe($('.preview-area'))}
   $('.tab.active')?.focus();
 }
 function renderPanel(st){
   const p=$('.panel');if(!p)return;const top=p.scrollTop;p.innerHTML=st.tab==='book'?bookPanel(st):st.tab==='layout'?layoutPanel(st):st.tab==='system'?systemPanel(st):st.tab==='log'?logPanel(st):guidePanel(st,st);
   p.scrollTop=top;for(const b of root.querySelectorAll('[data-tab]')){b.classList.toggle('active',b.dataset.tab===st.tab);if(b.dataset.tab==='guides')b.querySelector('.cnt').textContent=st.selected.length;if(b.dataset.tab==='log')b.querySelector('.cnt').textContent=st.rows.length}
   if(st.tab==='layout'&&st.templates===null&&!st.loadingTemplates)fetchTemplates(st);
   if(st.tab==='guides'){filterGuides(st);if(st.library===null&&!st.loadingGuides)fetchGuides(st)}
 }
 function schedulePreview(){clearTimeout(previewTimer);previewTimer=setTimeout(refreshPreview,110)}
 function refreshPreview(){
   const st=state,box=$('.preview-area'),frame=$('.preview-frame');if(!st||!box||!frame)return;
   // Nýja útlitið fyrst (30.12.2026). Vanti sniðið, sé neyðarrofinn á eða bregðist smíðin tekur gamla forskoðunin við, óbreytt hér fyrir neðan.
   const S=st.snidBrast?null:snid();
   if(S){try{nyForskodun(S,st,box,frame);return}catch(e){st.snidBrast=true;brast(st,e)}}
   // ramminn aftur eins og gamla forskoðunin á hann: engar skriftur, engin smækkun að utan
   frame._bkHtml=null;frame._bkLagt=null;frame.onload=null;frame.setAttribute('sandbox','');Object.assign(frame.style,{zoom:'',maxWidth:'',margin:'',clipPath:'',transform:''});
   const pages=makePages(st),print=st.previewMode==='print',sheets=print?impose(pages,st.fmt):pages.map((p,i)=>({items:[{page:p,n:i+1}],rot:false}));
   st.previewIndex=Math.min(Math.max(st.previewIndex,0),sheets.length-1);
   const d=dims(st.fmt),single=!print||st.fmt.size==='a4flat',w=d.w*(single?1:2)*96/25.4,h=d.h*96/25.4;
   const scale=Math.max(.1,Math.min(1,(box.clientWidth-24)/w,(box.clientHeight-24)/h));
   const fwidth=Math.ceil(w*scale),fheight=Math.ceil(h*scale);frame.style.width=fwidth+'px';frame.style.height=fheight+'px';
   frame.srcdoc=printHtml(st,pages,[sheets[st.previewIndex]],{single,scale});
   $('#preview-label').textContent=(print?'Prentflötur ':'Síða ')+(st.previewIndex+1)+' / '+sheets.length+' · '+pages.length+' bókarsíður';
   $('[data-action="prev"]').disabled=st.previewIndex===0;$('[data-action="next"]').disabled=st.previewIndex===sheets.length-1;
   for(const x of root.querySelectorAll('[data-preview]'))x.classList.toggle('on',x.dataset.preview===st.previewMode);
 }
 // Forskoðun í nýja útlitinu (30.12.2026). Skjalið raðar sér sjálft á síður inni í rammanum, svo síðufjöldinn er lesinn þaðan en ekki úr makePages.
 // Ramminn ber skjalið í fullri stærð (minnst 794 px á breidd, annars smækkar sniðið það sjálft) og er smækkaður AÐ UTAN með zoom: engin smækkun
 // fer á body skjalsins. A5-síða er mjórri en ramminn og er skorin til hliðanna. Skjalið er aðeins hlaðið aftur þegar HTML-ið breytist;
 // fletting og stærðarbreyting færa aðeins til.
 function nyForskodun(S,st,box,frame){
   const print=st.previewMode==='print',arkir=print&&st.fmt.size!=='a4flat',a5=st.fmt.size==='a5',px=96/25.4;
   const html=nyBok(S,st,{ork:arkir?'skjar':false,forskodun:true});
   const bw=(a5?148.5:210)*px*(arkir?2:1),bh=Math.floor((a5?209.8:296.8)*px),rw=Math.max(794,Math.ceil(bw)),skera=(rw-bw)/2>1?((rw-bw)/2).toFixed(2):'';
   const scale=Math.max(.1,Math.min(1,(box.clientWidth-24)/bw,(box.clientHeight-24)/bh));
   Object.assign(frame.style,{width:rw+'px',height:bh+'px',zoom:String(scale),maxWidth:'none',margin:skera?'0 -'+skera+'px':'',clipPath:skera?'inset(0 '+skera+'px)':''});
   frame._bkArkir=arkir;frame._bkLagt=()=>{frame._bkBidur=false;stillaForskodun()};   // skjalið kallar eftir hverja röðun (bkRada); onload er til vara
   if(frame._bkHtml!==html){frame._bkHtml=html;frame._bkBidur=true;frame.setAttribute('sandbox','allow-same-origin allow-scripts');frame.onload=frame._bkLagt;frame.srcdoc=html}
   else stillaForskodun();
   for(const x of root.querySelectorAll('[data-preview]'))x.classList.toggle('on',x.dataset.preview===st.previewMode);
 }
 // Sýnir rétta síðu eða örk í rammanum og uppfærir teljarann. Keyrir eftir hverja röðun í skjalinu, flettingu og stærðarbreytingu.
 function stillaForskodun(){
   const st=state,frame=$('.preview-frame');if(!st||!frame||frame._bkHtml==null||frame._bkBidur)return;
   let d=null,w=null;try{d=frame.contentDocument;w=frame.contentWindow}catch(_){}
   const s=d?[...d.querySelectorAll('.sida')]:[];if(!s.length||!w)return;
   // Kort sem kemst ekki á síðu þrátt fyrir smækkun klippist: þá er gamla bókin örugg, bæði í forskoðun og prentun. Skráð einu sinni.
   if(d.querySelector('.sida[data-of]')){st.snidBrast=true;brast(st,new Error('efni kemst ekki á síðu'));refreshPreview();return}
   const arkir=!!frame._bkArkir,n=arkir?Math.ceil(s.length/2):s.length,print=st.previewMode==='print';
   if(st.akkeri){if(!arkir){const e=d.querySelector('[data-bk="'+st.akkeri+'"]');st.previewIndex=e?Math.max(0,s.indexOf(e.closest('.sida'))):0}st.akkeri=null}
   st.previewIndex=Math.min(Math.max(st.previewIndex,0),n-1);
   const fremst=arkir?s.find(x=>x.style.getPropertyValue('--bk-o').trim()===String(2*st.previewIndex)):s[st.previewIndex];
   w.scrollTo(0,fremst?fremst.offsetTop:0);
   frame.style.transform=arkir&&st.fmt.flip==='long'&&st.previewIndex%2?'rotate(180deg)':'';   // bakhlið arkar eins og hún kemur úr prentaranum
   $('#preview-label').textContent=(print?'Prentflötur ':'Síða ')+(st.previewIndex+1)+' / '+n+' · '+s.length+' bókarsíður';
   $('[data-action="prev"]').disabled=st.previewIndex===0;$('[data-action="next"]').disabled=st.previewIndex===n-1;
 }
 function mark(st){st.dirty=true;status('Óvistaðar breytingar');schedulePreview()}
 function filterGuides(ctx){const q=String(ctx.guideSearch||'').toLocaleLowerCase('is').trim();for(const el of root?.querySelectorAll('[data-guide-result]')||[])el.hidden=!!q&&!el.dataset.guideResult.includes(q)}
 async function fetchGuides(ctx){
   if(ctx.loadingGuides)return;ctx.loadingGuides=true;ctx.libraryError='';
   try{ctx.library=await loadGuides()}catch(e){ctx.library=[];ctx.libraryError=fail('leidbeiningar_lestur',e)}
   ctx.loadingGuides=false;if(ctx===state&&ctx.tab==='guides')renderPanel(ctx);else if(ctx===hub&&ctx.tab==='guides')drawHubContent(ctx)
 }
 function newGuide(ctx,editing=null){ctx.guideBookIndex=null;ctx.guideEdit=editing;ctx.guideDraft=editing?clone(editing):cleanGuide({});ctx.guideDirty=false}
 async function guideAction(ctx,a,b,redraw,st){
   if(a==='new-guide'){newGuide(ctx);redraw();return true}
   if(a==='edit-book-guide'&&st){if(ctx.guideDirty&&!window.confirm('Hætta við óvistaða leiðbeiningu?'))return true;const i=+b.dataset.index,g=st.selected[i];if(g){newGuide(ctx,g);ctx.guideBookIndex=i;redraw()}return true}
   if(a==='edit-guide'){newGuide(ctx,ctx.library[+b.dataset.index]);redraw();return true}
   if(a==='cancel-guide'){if(ctx.guideDirty&&!window.confirm('Hætta við óvistaða leiðbeiningu?'))return true;ctx.guideDraft=null;ctx.guideEdit=null;ctx.guideBookIndex=null;ctx.guideDirty=false;redraw();return true}
   if(a==='reload-guides'){ctx.library=null;ctx.libraryError='';redraw();return true}
   if(a==='select-guide'&&st){const g=ctx.library[+b.dataset.index];if(g&&!st.selected.some(x=>guideKey(x)===guideKey(g)))st.selected.push(cleanGuide(g));mark(st);redraw();return true}
   if(a==='unselect-guide'&&st){if(ctx.guideDraft){status('Ljúktu við breytingu leiðbeiningar fyrst.','error');return true}st.selected.splice(+b.dataset.index,1);mark(st);redraw();return true}
   if(a==='save-guide'){
      if(st&&ctx.guideBookIndex!=null){
        const g=cleanGuide(ctx.guideDraft);if(!g.stodvargerd||!nonempty(g.heimild)||![g.virkja_hnappa,g.vidbrogd_eld,g.vidbrogd_bilun].some(nonempty)){status('Skráðu gerð, staðfesta heimild og leiðbeiningatexta.','error');return true}
        st.selected[ctx.guideBookIndex]=g;ctx.guideDraft=null;ctx.guideEdit=null;ctx.guideBookIndex=null;ctx.guideDirty=false;mark(st);redraw();previewKind(st,'guide');return true
      }
      if(ctx.guideEdit&&!window.confirm('Vista breytingu í sameiginlegu leiðbeiningasafni? Vistuð eintök í öðrum bókum breytast ekki.'))return true;
      if(b.disabled)return true;const unlock=lockControls();ctx.saving=true;
      try{const saved=await saveGuide(ctx.guideDraft,ctx.guideEdit);ctx.guideDraft=null;ctx.guideEdit=null;ctx.guideDirty=false;if(st){const ix=st.selected.findIndex(x=>guideKey(x)===guideKey(saved));if(ix<0)st.selected.push(saved);else st.selected[ix]=saved;mark(st)}ctx.library=null;redraw();status('Leiðbeining vistuð','ok')}
      catch(e){status(fail('leidbeining_vistun',e),'error')}
      finally{ctx.saving=false;unlock()}return true
   }
   return false
 }
 function bindEditor(st){
  const el=$('.win');
  el.addEventListener('input',e=>{
    const x=e.target;if(x.hasAttribute('data-ku')){st.ku[x.dataset.ku]=x.value;mark(st)}
    else if(x.hasAttribute('data-title')){const k=x.dataset.title;st.layout.titles[k]=x.value;mark(st);previewKind(st,k==='service'?'cover':k)}
    else if(x.hasAttribute('data-column-title')){const c=st.layout.columns.find(c=>c.key===x.dataset.columnTitle);if(c){c.label=x.value;mark(st);previewKind(st,'log')}}
    else if(x.hasAttribute('data-section-title')||x.hasAttribute('data-section-text')){const i=+(x.dataset.sectionTitle??x.dataset.sectionText),c=st.layout.sections[i];if(c){c[x.hasAttribute('data-section-title')?'title':'text']=x.value;mark(st);previewKind(st,'custom',i)}}
    else if(x.hasAttribute('data-template-name'))st.templateName=x.value;
    else if(x.hasAttribute('data-row')){const rows=x.dataset.row==='rows'?st.rows:st.ku[x.dataset.row],r=rows[+x.closest('tr').dataset.index];if(r){r[x.dataset.key]=x.value;if(x.dataset.row==='rows')r._changed=true;mark(st)}}
    else if(x.hasAttribute('data-guide')){st.guideDraft[x.dataset.guide]=x.value;st.guideDirty=true}
    else if(x.hasAttribute('data-guide-search')){st.guideSearch=x.value;filterGuides(st)}
  });
  el.addEventListener('change',e=>{const x=e.target;if(x.hasAttribute('data-info')){st.fmt.info=x.checked;mark(st)}else if(x.hasAttribute('data-blank')){st.fmt.blank=+x.value;mark(st)}
    else if(x.hasAttribute('data-template-choice')){st.templateChoice=x.value;const b=$('[data-action="apply-template"]');if(b)b.disabled=!x.value}
    else if(x.hasAttribute('data-column-visible')){const c=st.layout.columns.find(c=>c.key===x.dataset.columnVisible);if(c){c.visible=x.checked;mark(st);previewKind(st,'log');renderPanel(st)}}
  });
  el.addEventListener('click',async e=>{
    const b=e.target.closest('button');if(!b||b.disabled)return;
    if(b.dataset.tab){st.tab=b.dataset.tab;renderPanel(st);if(st.tab==='log'&&st.previewMode==='book'){st.akkeri='log';st.previewIndex=Math.max(0,makePages(st).findIndex(p=>p.kind==='log'));refreshPreview()}return}
    if(b.dataset.format){st.fmt.size=b.dataset.format;st.previewIndex=0;mark(st);renderPanel(st);return}
    if(b.dataset.flip){st.fmt.flip=b.dataset.flip;mark(st);renderPanel(st);return}
    if(b.dataset.preview){st.previewMode=b.dataset.preview;st.previewIndex=0;refreshPreview();return}
    const a=b.dataset.action;if(!a||a==='close')return;
    if(a==='prev'||a==='next'){st.previewIndex+=a==='prev'?-1:1;refreshPreview();return}
    if(a==='back'){if(canLeave())openHub(st.teg,true);return}
    if(a==='print'){
      if(st.guideDirty){status('Vistaðu eða hættu við leiðbeiningu áður en þú prentar.','error');return}
      const h=vf();if(!h?.printDoc){status('Prentkerfi ekki hlaðið. Endurhladdu síðuna.','error');return}
      h.printDoc(bokPrentHtml(st));if(st.dirty)status('Prentun notar óvistaðar breytingar; vistaðu bókina ef þú vilt geyma þær.');return
    }
    if(a==='apply-template'){
      const t=builtinTemplates(st.teg).concat(st.templates||[]).find(t=>t.id===st.templateChoice);
      if(t&&window.confirm('Nota „'+t.name+'“? Heiti, dálkar, aukakaflar og prentform í þessari bók breytast. Færslur og kerfisleiðbeiningar haldast.')){applyTemplate(st,t);mark(st);renderPanel(st);refreshPreview()}return
    }
    if(a==='reload-templates'){st.templates=null;st.templateError='';renderPanel(st);return}
    if(a==='save-template'){
      if(st.saving)return;
      if(!nonempty(st.templateName)){status('Gefðu sniðinu nafn.','error');$('[data-template-name]')?.focus();return}
      if(st.layout.sections.some(c=>nonempty(c.text))&&!window.confirm('Texti aukakafla verður vistaður í sameiginlegu sniðasafni. Staðfestu að hann innihaldi ekki viðskiptavinagögn.'))return;
      st.saving=true;const unlock=lockControls();status('Vista snið…');
      try{const result=await saveTemplate(st,st.templateName);st.templates=result.templates;st.templateChoice=result.id;st.templateName='';renderPanel(st);status('✓ Snið vistað í sameiginlegu safni','ok')}
      catch(err){status('Sniðsvistun tókst ekki: '+fail('snid_vistun',err),'error')}
      finally{st.saving=false;unlock()}return
    }
    if(a==='preview-cover'||a==='preview-log'||a==='preview-custom'){previewKind(st,a.slice(8),+b.dataset.index||0);return}
    if(a==='add-section'){if(st.layout.sections.length<20){st.layout.sections.push({title:st.layout.sections.length?'':'Kerfislýsing',text:''});mark(st);renderPanel(st);previewKind(st,'custom',st.layout.sections.length-1)}return}
    if(a==='remove-section'){const ix=+b.dataset.index,c=st.layout.sections[ix];if(c&&(!nonempty(c.text)||window.confirm('Fjarlægja þennan aukakafla úr bókinni?'))){st.layout.sections.splice(ix,1);mark(st);renderPanel(st);previewKind(st,'custom',ix)}return}
    if(a==='save'){
      if(st.saving)return;st.saving=true;const unlock=lockControls();status('Vista…');
      try{await saveBook(st);status('✓ Þjónustubókin vistuð','ok');renderPanel(st);refreshPreview()}
      catch(err){st.dirty=true;status('Vistun tókst ekki að fullu: '+fail('vistun',err),'error')}
      finally{st.saving=false;unlock()}return
    }
    if(a.startsWith('add-')){const k=a.slice(4);if(k==='rows')st.rows.push({id:id(),dags:today(),lysing:'',kvittun:'',_changed:true});else if(k==='stodvar')st.ku.stodvar.push({nr:'',stjornstod:'',slaufur:'',model:'',stadsetning:''});else if(k==='annar_bunadur')st.ku.annar_bunadur.push({tegund:'',fjoldi:'',ath:''});mark(st);renderPanel(st);return}
    if(a.startsWith('remove-')){const k=a.slice(7),rows=k==='rows'?st.rows:st.ku[k],i=+b.dataset.index;if(!Array.isArray(rows)||!rows[i])return;if(k==='rows'&&!String(rows[i].id).startsWith('ny-')){if(!window.confirm('Merkja þessa vistuðu færslu sem eydda við næstu vistun?'))return;st.removed.add(rows[i].id)}rows.splice(i,1);mark(st);renderPanel(st);return}
    await guideAction(st,a,b,()=>renderPanel(st),st);
  });
 }
 async function openBook(fid,teg,importReport){
  if(!KERFI[teg])return;
  const ticket=++request;mount();state=null;hub=null;resizeObserver?.disconnect();
  shell('Þjónustubók','Sæki upplýsingar um fyrirtæki…','<div class="full"><div class="loading">Hleð þjónustubók…</div></div>','<div class="status">Sæki gögn</div>'+btn('Loka','close','btn','onclick=""'));
  try{const g=await loadBook(fid,teg);if(ticket!==request||!host)return;const st=makeState(g,teg);if(importReport){const r=importReport;if(!st.rows.some(x=>String(x.lysing||'').includes('Skýrsla '+r.nr))){st.rows.push({id:id(),dags:r.dags,lysing:'Ársskoðun. Skýrsla '+r.nr+': '+r.text,kvittun:r.tech?r.tech+' (skýrsla)':'',_changed:true});st.dirty=true}}drawEditor(st)}
  catch(e){if(ticket!==request||!host)return;shell('Þjónustubók','Ekki náðist að opna bók','<div class="full"><div class="notice">'+esc(fail('opnun',e))+'</div>'+btn('Aftur í þjónustubækur','retry-hub')+'</div>','<div class="status error">Gögn voru ekki skrifuð.</div>');$('[data-action="retry-hub"]').onclick=()=>openHub(teg,true)}
 }
 function hubType(ctx){return '<div class="row wrap">'+Object.entries(KERFI).map(([k,K])=>'<button class="pill '+(ctx.teg===k?'on':'')+'" data-hub-type="'+k+'">'+esc(K.heiti)+'</button>').join('')+'</div>'}
 function companyRow(c,has){return '<button class="list-item" data-company="'+(+c.id)+'"><div class="grow"><b>'+esc(c.nafn)+'</b><small>'+esc(c.heimilisfang||'')+'</small></div>'+(has?'<span class="tag green">Vistuð bók</span>':'<span class="tag">Opna / ný</span>')+'<span class="arrow">›</span></button>'}
 function drawHubContent(ctx){
   const el=$('.full');if(!el)return;
   if(ctx.tab==='guides'){el.innerHTML=guidePanel(ctx,null);filterGuides(ctx);if(ctx.library===null&&!ctx.loadingGuides)fetchGuides(ctx);return}
   el.innerHTML='<div class="hubgrid"><div class="section"><h2>Veldu kerfi og fyrirtæki</h2>'+hubType(ctx)+'<label class="field" style="margin-top:13px">Leita eftir nafni eða heimilisfangi<input data-company-search value="'+esc(ctx.q||'')+'" placeholder="Leita í fyrirtækjaskrá" autocomplete="off"></label><div id="company-results">'+(ctx.searchError?'<div class="notice">'+esc(ctx.searchError)+'</div>':ctx.searching?'<div class="loading">Leita…</div>':ctx.q?.length>=2?(ctx.results?.length?ctx.results.map(c=>companyRow(c,ctx.recent?.some(r=>r.company.id===c.id))).join(''):'<div class="empty">Engin fyrirtæki fundust.</div>'):'<div class="empty">Sláðu inn að minnsta kosti tvo stafi.</div>')+'</div></div><div class="section"><div class="row"><h2 class="grow">Nýlega vistaðar bækur</h2><span class="tag">'+esc(KERFI[ctx.teg].heiti)+'</span></div><div id="recent-results">'+(ctx.recentError?'<div class="notice">'+esc(ctx.recentError)+'</div>':ctx.recent===null?'<div class="loading">Sæki vistaðar bækur…</div>':ctx.recent.length?ctx.recent.map(x=>companyRow(x.company,true)).join(''):'<div class="empty">Engar vistaðar bækur í þessum flokki.</div>')+'</div></div></div>';
 }
 async function recent(ctx){
   const teg=ctx.teg,seq=++ctx.recentSeq;ctx.recent=null;ctx.recentError='';
   try{const s=db(),books=get(await s.from('thjonustubok').select('fyrirtaeki_id,updated_at').eq('kerfi',KERFI[teg].kerfi).order('updated_at',{ascending:false}).limit(25))||[];const ids=[...new Set(books.map(b=>b.fyrirtaeki_id))];const cs=ids.length?get(await s.from('fyrirtaeki').select('id,nafn,heimilisfang').in('id',ids))||[]:[];if(hub!==ctx||seq!==ctx.recentSeq)return;ctx.recent=books.map(b=>({company:cs.find(c=>+c.id===+b.fyrirtaeki_id),updated:b.updated_at})).filter(x=>x.company)}
   catch(e){if(hub!==ctx||seq!==ctx.recentSeq)return;ctx.recent=[];ctx.recentError=fail('listi_lestur',e)}
   if(ctx.tab==='books'){const p=$('#recent-results');if(p)p.innerHTML=ctx.recentError?'<div class="notice">'+esc(ctx.recentError)+'</div>':ctx.recent.length?ctx.recent.map(x=>companyRow(x.company,true)).join(''):'<div class="empty">Engar vistaðar bækur í þessum flokki.</div>'}
 }
 async function searchCompanies(ctx,q){
   const seq=++ctx.searchSeq;ctx.q=q;ctx.searchError='';ctx.results=[];const el=$('#company-results');if(q.trim().length<2){ctx.searching=false;if(el)el.innerHTML='<div class="empty">Sláðu inn að minnsta kosti tvo stafi.</div>';return}
   ctx.searching=true;if(el)el.innerHTML='<div class="loading">Leita…</div>';
   try{const s=db(),pattern='%'+q.trim().replace(/[%_]/g,'')+'%';const a=await Promise.all(['nafn','heimilisfang'].map(k=>s.from('fyrirtaeki').select('id,nafn,heimilisfang').ilike(k,pattern).order('nafn').limit(25)));const rows=[...new Map(a.flatMap(r=>get(r)||[]).map(c=>[c.id,c])).values()].slice(0,35);if(hub!==ctx||seq!==ctx.searchSeq)return;ctx.results=rows}
   catch(e){if(hub!==ctx||seq!==ctx.searchSeq)return;ctx.searchError=fail('fyrirtaekjaleit',e)}
   ctx.searching=false;const p=$('#company-results');if(p&&ctx.tab==='books')p.innerHTML=ctx.searchError?'<div class="notice">'+esc(ctx.searchError)+'</div>':ctx.results.length?ctx.results.map(c=>companyRow(c,ctx.recent?.some(r=>r.company.id===c.id))).join(''):'<div class="empty">Engin fyrirtæki fundust.</div>'
 }
 function openHub(teg='brunakerfi',force=false){
   if(!KERFI[teg])teg='brunakerfi';if(!force&&host&&!canLeave())return;
   request++;state=null;resizeObserver?.disconnect();const ctx={teg,tab:'books',q:'',results:[],recent:null,recentSeq:0,searchSeq:0,library:null,guideDraft:null,guideEdit:null};hub=ctx;
   shell('Þjónustubækur','Búa til, opna og prenta bók','<nav class="tabs"><button class="tab active" data-hub-tab="books">Bækur</button><button class="tab" data-hub-tab="guides">Leiðbeiningasafn</button></nav><main class="full"></main>','<div class="status">Veldu fyrirtæki til að opna bók.</div>'+btn('Loka','close'));
   drawHubContent(ctx);recent(ctx);
   let timer;const el=$('.win');
   el.addEventListener('input',e=>{const x=e.target;if(x.hasAttribute('data-company-search')){clearTimeout(timer);ctx.q=x.value;ctx.searchSeq++;timer=setTimeout(()=>searchCompanies(ctx,x.value),220)}else if(x.hasAttribute('data-guide')){ctx.guideDraft[x.dataset.guide]=x.value;ctx.guideDirty=true}else if(x.hasAttribute('data-guide-search')){ctx.guideSearch=x.value;filterGuides(ctx)}});
   el.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||b.disabled)return;
     if(b.dataset.hubTab){ctx.tab=b.dataset.hubTab;for(const x of root.querySelectorAll('[data-hub-tab]'))x.classList.toggle('active',x.dataset.hubTab===ctx.tab);drawHubContent(ctx);return}
     if(b.dataset.hubType){ctx.teg=b.dataset.hubType;drawHubContent(ctx);recent(ctx);return}
     if(b.dataset.company){if(canLeave())openBook(+b.dataset.company,ctx.teg);return}
     if(b.dataset.action==='close'){close();return}
     await guideAction(ctx,b.dataset.action,b,()=>drawHubContent(ctx),null)
   });$('[data-company-search]')?.focus();
 }
 function takki(fid,teg){const K=KERFI[teg];if(!K||!+fid)return '';return '<button type="button" class="_tb-tk" data-thbok="'+teg+'" data-fid="'+(+fid)+'" title="'+esc('Opna þjónustubók – '+K.heiti)+'">📘 Þjónustubók · '+esc(K.stutt)+'</button>'}
 function entryStyle(){
   if(document.getElementById('_tb-stil'))return;
   const st=document.createElement('style');st.id='_tb-stil';st.textContent='html body button._tb-tk{display:inline-flex!important;align-items:center!important;justify-content:center!important;width:auto!important;min-height:27px!important;padding:4px 10px!important;border-radius:6px!important;border:1px solid #8098b1!important;background:#eef5fc!important;font:700 11px system-ui,sans-serif!important;color:#1d3b5a!important;cursor:pointer!important;white-space:nowrap!important}html body button._tb-tk:hover{background:#dbe9f7!important}';document.head.appendChild(st)
 }
 document.addEventListener('click',e=>{const b=e.target.closest?.('button[data-thbok]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();if(!host||canLeave())openBook(+b.dataset.fid,b.dataset.thbok)},true);
 entryStyle();
 // Load an existing unbilled event from today's book; never infer an older event or technician.
 async function utkallUndirbun(fid){
   const g=await loadBook(fid,'brunakerfi'),r=[...g.rows].reverse().find(x=>x.dags===today()&&nonempty(x.lysing)&&!/(?:Reikn\.|R-\d+|Skýrsla )/i.test(x.lysing));
   if(!r)return null;
   const m=String(r.lysing).match(/\s*·\s*(\d+(?:[.,]\d+)?)\s*klst\.?\s*$/i);
   return {rowId:r.id,original:r.lysing,dags:r.dags,text:m?r.lysing.slice(0,m.index):r.lysing,tech:r.kvittun||'',hours:m?Number(m[1].replace(',','.')):1};
 }
 async function skraUtkall(fid,event,sale){
   if(!event?.dags||!nonempty(event.text)||!sale?.num)throw new Error('Dags., lýsingu eða reikningsnúmer vantar.');
   const g=await loadBook(fid,'brunakerfi'),ref='Reikn. '+sale.num;
   if(g.rows.some(r=>String(r.lysing||'').includes(ref)))return;
   const desc=event.text.trim()+(event.hours>0?' · '+event.hours+' klst.':'')+' · '+ref;
   const st=makeState(g,'brunakerfi'),r=event.rowId?st.rows.find(x=>x.id===event.rowId&&x.lysing===event.original&&x.dags===event.dags):null;
   if(event.rowId&&!r)throw new Error('Færslan hefur breyst; tengdu reikningsnúmerið við hana handvirkt.');
   if(r){r.lysing=desc;if(!nonempty(r.kvittun))r.kvittun=event.tech||'';r._changed=true}
   else st.rows.push({id:id(),dags:event.dags,lysing:desc,kvittun:event.tech||'',_changed:true});
   await saveBook(st);
 }
 async function urSkyrslu(fid,rid){
   if(host&&!canLeave())return;
   try{
     const r=get(await db().from('brunakerfi_skyrslur').select('uttekt_nr,data,status').eq('id',rid).eq('fyrirtaeki_id',+fid).maybeSingle());
     if(!r||r.status!=='final'||!r.uttekt_nr||!r.data?.meta?.dags||!nonempty(r.data?.samantekt))throw new Error('Vistuð lokaskýrsla með samantekt og dagsetningu fannst ekki.');
     await openBook(fid,'brunakerfi',{nr:r.uttekt_nr,dags:r.data.meta.dags,text:r.data.samantekt,tech:r.data.meta.madur});
   }catch(e){alert(fail('skyrsla_lestur',e))}
 }
 window.Thjonustubok={takki,utkallUndirbun,skraUtkall,urSkyrslu,opna:(fid,teg)=>{if(!host||canLeave())return openBook(fid,teg)},leita:openHub,KERFI};
 // Test-only hooks are deliberately not attached to window. Smoke test instruments source locally.
 console.log('[patch-584] Þjónustubók · vinnuborð');
})();


