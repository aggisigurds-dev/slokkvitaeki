/* Service-specific document histories. Strict site scoping; read-only.
   Callouts use the existing utkall-<system> origin, NOT annual inspection classification. */
(()=>{
'use strict';
if(window.ThjonustuSaga)return;
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const SB=()=>window.DB?.sb;
const money=n=>Number(n||0).toLocaleString('is-IS')+' kr';
const day=s=>{const t=String(s||'').slice(0,10);return /^\d{4}-\d\d-\d\d$/.test(t)?t.split('-').reverse().join('.'):'—'};
function href(d){
 if(d.drive_file_id&&!String(d.drive_file_id).startsWith('sb:'))return 'https://brunaholf.netlify.app/api/skjal?id='+encodeURIComponent(d.drive_file_id);
 const p=String(d.storage_path||'').replace(/^\/+/,''),base=String(window.SUPABASE_URL||'').replace(/\/+$/,'');
 if(!base||!p.includes('/'))return '';
 if(/\.html?$/i.test(p))return '/api/skyrsla-proxy?p='+encodeURIComponent(p.slice(p.indexOf('/')+1));
 return base+'/storage/v1/object/public/'+p.split('/').map(encodeURIComponent).join('/');
}
function classify(docs,sales,pairs,teg,reports){
 const cat=teg==='brunakerfi'?'brunakerfi':'uttekt',kind=teg==='brunakerfi'?'brunakerfi':'uttektarskyrsla',source='utkall-'+teg;
 const good=sales.filter(s=>['final','drog'].includes(s.status)&&(s.vidskiptategund===cat||s.source===source));
 const ids=new Set(pairs.filter(p=>p.service_type===cat).map(p=>p.invoice_doc_id).filter(Boolean)), saleIds=new Set(pairs.filter(p=>p.service_type===cat).map(p=>p.solur_id).filter(Boolean));
 for(const r of reports||[])if(r._inv?.id)saleIds.add(r._inv.id);
 const reportDocs=docs.filter(d=>d.doc_type===kind&&!d.is_duplicate);
 const known=new Set(good.map(s=>s.num).filter(Boolean));
 const invDocs=docs.filter(d=>d.doc_type==='reikningur'&&!d.is_duplicate&&(d.vidskiptategund===cat||ids.has(d.id)||known.has(d.invoice_number)));
 const used=new Set();
 const inspections=reportDocs.map(d=>{
   const r=(reports||[]).find(x=>x.doc_id===d.id);
   return {date:r?.data?.meta?.dags||d.doc_date||String(d.year||''),title:r?.uttekt_nr?'Skýrsla '+r.uttekt_nr:(d.file_name||'Skoðunarskýrsla'),type:'Skýrsla',doc:d,status:'Vistuð'};
 });
 const invoices=good.map(s=>{
   const d=invDocs.find(x=>x.invoice_number===s.num);if(d)used.add(d.id);
   const annual=s.source!==source&&(saleIds.has(s.id)||!!(d&&ids.has(d.id)));
   return {date:d?.doc_date||s.created_at,title:s.num||'Reikningsdrög',type:annual?'Ársskoðun':s.source===source?'Útkall / aukaverk':'Sérreikningur',doc:d,sale:s,amount:s.samtals,status:s.status==='drog'?'Drög':s.paid_at||d?.stolpi_stada==='greitt'?'Greiddur':s.krafa_sent_at?'Sendur':'Stofnaður',note:s.athugasemdir||''};
 });
 for(const d of invDocs)if(!used.has(d.id))invoices.push({date:d.doc_date||String(d.year||''),title:d.invoice_number||'Reikningur',type:ids.has(d.id)?'Ársskoðun':'Sérreikningur',doc:d,amount:d.amount,status:d.stolpi_stada==='greitt'?'Greiddur':'Vistaður'});
 return [...inspections,...invoices].sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
}
function draw(el,rows,opts){
 const years=[...new Set(rows.map(r=>String(r.date||'').slice(0,4)||'—'))];let n=0,buttons=[];
 const section=years.map((y,i)=>'<details '+(i===0?'open':'')+'><summary><b>'+esc(y)+'</b><span>'+rows.filter(r=>(String(r.date||'').slice(0,4)||'—')===y).length+' skjöl / reikningar</span></summary>'+
 rows.filter(r=>(String(r.date||'').slice(0,4)||'—')===y).map(r=>{const url=r.doc?href(r.doc):'';let link='';
 if(url)link='<a href="'+esc(url)+'" target="_blank" rel="noopener">Opna</a>';
 else if(r.sale&&opts?.openSale){const ix=n++;buttons[ix]=r.sale;link='<button type="button" data-sale-i="'+ix+'">Opna</button>'}
 else if(r.sale?.status==='drog')link='<a href="#krofuyfirlit">Drög</a>';
 return '<div class="ts-row"><div class="ts-kind">'+esc(r.type)+'</div><div class="ts-main"><b>'+esc(r.title)+'</b><small>'+day(r.date)+(r.note?' · '+esc(r.note.slice(0,110)):'')+'</small></div><div class="ts-amount">'+(r.amount==null?'':money(r.amount))+'<small>'+esc(r.status)+'</small></div>'+link+'</div>';
 }).join('')+'</details>').join('');
 el.innerHTML='<header><b>Þjónustusaga · skjöl og reikningar</b><span>'+rows.length+'</span></header>'+(section||'<p>Engin flokkuð skjöl eða reikningar á þessum stað.</p>');
 el.querySelectorAll('[data-sale-i]').forEach(b=>b.onclick=()=>opts.openSale(buttons[+b.dataset.saleI]));
}
async function all(build){const rows=[];for(let at=0;;at+=500){const r=await build().range(at,at+499);if(r.error)throw r.error;const a=r.data||[];rows.push(...a);if(a.length<500)return rows}}
async function mount(el,fid,teg,opts={}){
 if(!el||!Number.isInteger(+fid)||+fid<=0||!['brunakerfi','slokkvitaeki'].includes(teg))return;
 const ticket=String(+fid)+':'+teg+':'+Math.random();el.dataset.ticket=ticket;el.classList.add('ts-history');el.innerHTML='<header><b>Þjónustusaga · skjöl og reikningar</b></header><p>Sæki gögn…</p>';
 try{const sb=SB();if(!sb)throw Error('Engin gagnagrunnstenging');const cat=teg==='brunakerfi'?'brunakerfi':'uttekt';
 const [d,s,p]=await Promise.all([
 all(()=>sb.from('customer_documents').select('id,doc_type,vidskiptategund,year,doc_date,file_name,invoice_number,amount,drive_file_id,storage_path,is_duplicate,stolpi_stada').eq('fyrirtaeki_id',+fid).in('doc_type',[teg==='brunakerfi'?'brunakerfi':'uttektarskyrsla','reikningur']).order('id')),

 all(()=>sb.from('solur').select('id,num,created_at,source,vidskiptategund,status,samtals,paid_at,krafa_sent_at,athugasemdir').eq('customer_id',+fid).or('vidskiptategund.eq.'+cat+',source.eq.utkall-'+teg).in('status',['final','drog']).order('id')),

 all(()=>sb.from('document_pairs').select('service_type,invoice_doc_id,solur_id').eq('fyrirtaeki_id',+fid).eq('service_type',cat).order('id'))]);
 if(!el.isConnected||el.dataset.ticket!==ticket)return;
 draw(el,classify(d,s,p,teg,opts.reports),opts);
 }catch(e){if(el.isConnected&&el.dataset.ticket===ticket)el.innerHTML='<header><b>Þjónustusaga</b></header><p>Ekki tókst að sækja sögu: '+esc(e.message||e)+'</p><button type="button" data-try>Aftur</button>';el.querySelector('[data-try]')?.addEventListener('click',()=>mount(el,fid,teg,opts))}
}
function init(){
 if(!document.getElementById('ts-history-css')){const s=document.createElement('style');s.id='ts-history-css';s.textContent='.ts-history{margin:10px 0;border:1px solid #89919b;border-radius:12px;overflow:hidden;background:#eef1f5;color:#1a2a3b;font:13px system-ui;min-width:0}.ts-history header{background:linear-gradient(#343b46,#1b2029);color:white;padding:12px;display:flex;justify-content:space-between}.ts-history details{padding:4px 8px}.ts-history summary{cursor:pointer;padding:8px;display:flex;justify-content:space-between;background:#dce2e9;border-radius:6px;margin:3px 0}.ts-history summary span,.ts-history small{font-size:11px;color:#657386}.ts-history .ts-row{display:flex;gap:8px;align-items:center;background:#fff;border:1px solid #d5dce4;border-radius:7px;padding:9px;margin:4px 0}.ts-history .ts-main{flex:1;min-width:0;overflow-wrap:anywhere}.ts-history .ts-kind{font-size:10px;font-weight:800;width:100px;flex-shrink:0;color:#355270}.ts-history .ts-amount{text-align:right;white-space:nowrap;font-weight:700}.ts-history small{display:block;font-weight:400}.ts-history a,.ts-history button{border:1px solid #a8b5c2;border-radius:5px;padding:5px 8px;background:#f4f6f8;color:#173b5a;font-size:11px;text-decoration:none}.ts-history p{padding:12px}@media(max-width:650px){.ts-history .ts-row{flex-wrap:wrap}.ts-history .ts-kind{width:auto}.ts-history .ts-main{flex-basis:55%}}';document.head.appendChild(s)}
 let pending=false;
 function sync(){
   pending=false;const main=document.getElementById('companies-main'),m=location.hash.match(/^#company\/(\d+)(?:$|[?&/])/);
   if(!main||!m)return;const col=main.querySelector('.uttekt-col-l:has(.ut-list)');if(!col)return;
   const id=+m[1],marker=main.querySelector('[data-co-id]:not(._cat-section):not(._dyg-section):not(._cpr-section)');
   const current=Number(window._currentCompanyId??window.Companies?.currentId??marker?.getAttribute('data-co-id'));if(!current||current!==id)return;
   let host=col.querySelector(':scope > .ts-slt');if(host?.dataset.fid===String(id))return;if(host)host.remove();
   host=document.createElement('section');host.className='ts-slt';host.dataset.fid=id;col.appendChild(host);mount(host,id,'slokkvitaeki');
 }
 const schedule=()=>{if(!pending){pending=true;setTimeout(sync,100)}};
 const root=document.getElementById('companies-main');if(root)new MutationObserver(schedule).observe(root,{childList:true,subtree:true});else new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true});
 window.addEventListener('hashchange',schedule);schedule();
 document.addEventListener('vidbot-karfa:vistad',()=>{document.querySelector('.ts-slt')?.remove();schedule()});
}
window.ThjonustuSaga={mount};
init();
})();
