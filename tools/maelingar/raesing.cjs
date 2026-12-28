// node raesing.cjs <base> <slóð> <merki> [endurtekningar] [heitt]
const path=require('path'),fs=require('fs');
const {chromium}=require(process.env.PW);
const [,,BASE,SLOD,MERKI,N='2']=process.argv; const KAKA=process.env.HUB_USER; const REMOTE=process.env.REMOTE||'';
const KYRR=+(process.env.KYRR||2000), THAK=+(process.env.THAK||30000);
(async()=>{
 const b=await chromium.launch({headless:true,args:['--disable-site-isolation-trials','--disable-features=IsolateOrigins,site-per-process'],executablePath:process.env.X});
 const c=await b.newContext({viewport:{width:1600,height:1000}});
 const host=new URL(BASE).hostname;
 await c.addCookies([{name:'hub_user',value:KAKA,domain:host,path:'/'}]);
 let skrif=[];
 await c.addInitScript(()=>{ try{Navigator.prototype.sendBeacon=()=>true}catch(_){} {const f=window.fetch;window.fetch=function(u,o){return o&&o.keepalive?Promise.resolve(new Response('[]')):f.apply(this,arguments)}} if(window.top!==window)return; const W=window.__m={cls:0,sh:[],lt:[],lcp:0,lcpEl:'',mut:0,sid:0,mutT:{}};
  const nafn=n=>{if(!n)return '?';if(n.nodeType!==1)n=n.parentElement;if(!n)return'?';let s='',k=0;while(n&&k<3&&n!==document.documentElement){s=(n.id?'#'+n.id:n.tagName.toLowerCase()+(n.classList&&n.classList[0]?'.'+n.classList[0]:''))+(s?'>'+s:'');if(n.id)break;n=n.parentElement;k++}return s};
  W.nafn=nafn; const ti=setInterval(()=>{if(window.__hula){window.__hulaLyft=performance.now();clearInterval(ti)}},30);
  new PerformanceObserver(l=>{for(const e of l.getEntries()){if(e.hadRecentInput)continue;W.cls+=e.value;W.sh.push({t:Math.round(e.startTime),v:+e.value.toFixed(4),s:e.sources.slice(0,5).map(s=>nafn(s.node)+' '+[s.previousRect.x,s.previousRect.y,s.previousRect.width,s.previousRect.height].map(Math.round)+' → '+[s.currentRect.x,s.currentRect.y,s.currentRect.width,s.currentRect.height].map(Math.round))})}}).observe({type:'layout-shift',buffered:true});
  new PerformanceObserver(l=>{for(const e of l.getEntries())W.lt.push([Math.round(e.startTime),Math.round(e.duration)])}).observe({type:'longtask',buffered:true});
  new PerformanceObserver(l=>{for(const e of l.getEntries()){W.lcp=Math.round(e.startTime);W.lcpEl=nafn(e.element)}}).observe({type:'largest-contentful-paint',buffered:true});
  new MutationObserver(ms=>{W.mut+=ms.length;W.sid=performance.now();for(const m of ms){const k=nafn(m.target);W.mutT[k]=(W.mutT[k]||0)+1}}).observe(document,{childList:true,subtree:true,attributes:true,characterData:true});
  if(1){const st=()=>(new Error().stack||'').split('\n').slice(3,9).map(x=>x.trim().replace(/^at /,'').replace(/https?:\/\/[^/]+\//,'')).join(' < ');W.tr=[];
   const d=Object.getOwnPropertyDescriptor(Element.prototype,'innerHTML');Object.defineProperty(Element.prototype,'innerHTML',{configurable:true,get:d.get,set(v){if(/^(pos-products|pos-adrar-grid)$/.test(this.id)||(this.matches&&this.matches('nav.view-nav')))W.tr.push([Math.round(performance.now()),'innerHTML '+(this.id||'nav'),st()]);return d.set.call(this,v)}});
   for(const k of ['insertBefore','appendChild']){const o=Node.prototype[k];Node.prototype[k]=function(a,b){if(this.id==='view-sala')W.tr.push([Math.round(performance.now()),k+' view-sala '+nafn(a),st()]);return o.apply(this,arguments)}}
   for(const k of ['prepend','before','after','insertAdjacentElement','insertAdjacentHTML']){const o=Element.prototype[k];Element.prototype[k]=function(){if(this.id==='view-sala'||(this.parentElement&&this.parentElement.id==='view-sala'))W.tr.push([Math.round(performance.now()),k+' '+nafn(this),st()]);return o.apply(this,arguments)}}
   const f=window.fetch;window.fetch=function(u,o){const s=String(u&&u.url||u);if(/fyrirtaeki\?|v_stadur_stada|paid_at=is.null|rekstrarfelag=not/.test(s))W.tr.push([Math.round(performance.now()),'fetch '+decodeURIComponent(s).split('/').pop().slice(0,60),st()]);return f.apply(this,arguments)}}
 });
 for(let i=0;i<+N;i++){ // fyrsta = kalt, hinar = heitt skyndiminni
  const p=await c.newPage(); const cdp=await c.newCDPSession(p);
  await cdp.send('Fetch.enable',{patterns:['*supabase.co/rest*','*supabase.co/functions*','*supabase.co/auth*','*supabase.co/storage*','*/api/*','*/.netlify/functions/*'].map(urlPattern=>({urlPattern}))});
  cdp.on('Fetch.requestPaused',e=>{const m=e.request.method,u=e.request.url,ok=x=>x.catch(()=>{});
   if(['GET','HEAD','OPTIONS'].includes(m))return ok(cdp.send('Fetch.continueRequest',{requestId:e.requestId}));
   skrif.push(m+' '+u.replace(/https?:\/\/[^/]+/,'').slice(0,90));
   ok(cdp.send('Fetch.fulfillRequest',{requestId:e.requestId,responseCode:200,responseHeaders:[{name:'content-type',value:'application/json'},{name:'access-control-allow-origin',value:'*'}],body:Buffer.from(/\/rpc\//.test(u)?'null':'[]').toString('base64')}))}); const net=[]; let flug=0,sidNet=Date.now(),nav=0; skrif=[]; const vill=[];
  p.on('pageerror',e=>vill.push(String(e).slice(0,160)));
  p.on('framenavigated',f=>{if(f===p.mainFrame())nav++});
  const t0=Date.now();
  p.on('request',r=>{if(/^data:|^blob:/.test(r.url()))return;flug++;sidNet=Date.now();r._t=Date.now()-t0});
  const lok=async(r,ok)=>{if(/^data:|^blob:/.test(r.url()))return;flug--;sidNet=Date.now();const e={u:r.url(),t:r._t,d:Date.now()-t0-r._t,ty:r.resourceType(),m:r.method(),n:0};net.push(e);if(ok){try{const z=await r.sizes();e.n=z.responseBodySize;const s=await r.response();e.st=s.status()}catch(_){}}else e.st='x'};
  p.on('requestfinished',r=>lok(r,1));p.on('requestfailed',r=>lok(r,0));
  await p.goto(BASE+SLOD,{waitUntil:'commit',timeout:60000});
  let kyrr=null; while(Date.now()-t0<THAK){await p.waitForTimeout(150);let s=0;try{s=await p.evaluate(()=>performance.now()-(window.__m?__m.sid:0))}catch(_){}
    if(Date.now()-sidNet>KYRR&&flug<=0){kyrr=sidNet-t0;break}}
  const m=await p.evaluate(()=>{const n=performance.getEntriesByType('navigation')[0],f=performance.getEntriesByName('first-contentful-paint')[0];return{ttfb:Math.round(n.responseStart),dcl:Math.round(n.domContentLoadedEventEnd),load:Math.round(n.loadEventEnd),fcp:f&&Math.round(f.startTime),hula:window.__hula?Math.round(__hula.lyft+0):null,t0h:performance.now(),url:location.href,nodes:document.getElementsByTagName('*').length,...__m}});
  if(/innskraning/.test(m.url)){console.log('INNSKRÁNING — kakan útrunnin');process.exit(2)}
  const hl=await p.evaluate(()=>window.__hulaLyft||0); const clsE=m.sh.filter(s=>s.t>hl).reduce((a,s)=>a+s.v,0); const m0=m.mut; await p.waitForTimeout(3000); const eft=await p.evaluate(()=>({mut:__m.mut,cls:__m.cls}));
  const api=net.filter(e=>/supabase\.co|\/api\/|functions\//.test(e.u)); const kall=net.filter(e=>/\/rest\/|\/api\//.test(e.u)).length; const tv={}; for(const e of api){const k=e.m+' '+e.u.replace(/https?:\/\/[^/]+/,'');(tv[k]=tv[k]||[]).push(e)}
  const kb=a=>Math.round(a.reduce((s,e)=>s+e.n,0)/1024);
  console.log(`\n### ${MERKI} #${i+1} ${i?'heitt':'kalt'} ${m.url.slice(0,80)}\nTTFB ${m.ttfb} FCP ${m.fcp} LCP ${m.lcp} (${m.lcpEl}) DCL ${m.dcl} load ${m.load} net-kyrrt ${kyrr??'ÞAK'} | HULA lyft @${Math.round(hl)} | CLS ${m.cls.toFixed(3)}, SÉST ${clsE.toFixed(3)} | langar ${m.lt.length} Σ${m.lt.reduce((a,x)=>a+x[1],0)}ms max ${Math.max(0,...m.lt.map(x=>x[1]))} | hnútar ${m.nodes} | DOM-br ${m.mut}, kyrrst ${Math.round((eft.mut-m0)/3)}/s | siglingar ${nav} | villur ${vill.length}`);
  console.log(`köll alls ${net.length} (${kb(net)} KB) · REST/api ${kall} · gögn ${api.length} (${kb(api)} KB) · js ${kb(net.filter(e=>e.ty=='script'))} KB/${net.filter(e=>e.ty=='script').length} · css ${kb(net.filter(e=>e.ty=='stylesheet'))} · mynd ${kb(net.filter(e=>e.ty=='image'))}`);
  if(vill.length)console.log(' villur:',[...new Set(vill)].slice(0,5));
  if(i==+N-1||process.env.ALLT){
   console.log('HOPP:');m.sh.sort((a,b)=>b.v-a.v).slice(0,8).forEach(s=>console.log(' ',s.t,s.v,s.s.join(' | ')));
   console.log('TVÍTEKIN GÖGN:');Object.entries(tv).filter(x=>x[1].length>1&&!/storage/.test(x[0])).sort((a,b)=>b[1].length-a[1].length).slice(0,15).forEach(([k,v])=>console.log(' ',v.length+'×',v.map(e=>e.t).join(','),kb(v)+'KB',k.slice(0,170)));
   console.log('ÞYNGST/HÆGUST:');[...api].sort((a,b)=>b.n-a.n).slice(0,8).forEach(e=>console.log(' ',Math.round(e.n/1024)+'KB',e.t+'+'+e.d,e.u.replace(/https?:\/\/[^/]+/,'').slice(0,150)));[...api].sort((a,b)=>b.d-a.d).slice(0,8).forEach(e=>console.log('  hægt',e.d+'ms @'+e.t,e.u.replace(/https?:\/\/[^/]+/,'').slice(0,150)));
   console.log('LANGAR:',m.lt.sort((a,b)=>b[1]-a[1]).slice(0,10).map(x=>x.join('+')).join(' '));
   if(process.env.TR)m.tr.forEach(x=>console.log('  SPOR',x.join(' | ').slice(0,700)));
   console.log('DOM:',Object.entries(m.mutT).sort((a,b)=>b[1]-a[1]).slice(0,8).map(x=>x.join(' ')).join(' ; '));
   console.log('SKRIF hleruð:',[...new Set(skrif)].slice(0,12)); }
  if(process.env.BORD&&i==+N-1){for(const h of process.env.BORD.split(',')){
    const n0=net.length;const v=await p.evaluate(h=>{const v=__m;v.c0=v.cls;v.s0=v.sh.length;v.l0=v.lt.length;v.m0=v.mut;v.t0=performance.now();location.hash=h;return v.t0},h);const w0=Date.now();
    let k=null;while(Date.now()-w0<+(process.env.BTHAK||9000)){await p.waitForTimeout(150);const s=await p.evaluate(()=>performance.now()-__m.sid);if(Date.now()-sidNet>900&&flug<=0&&Date.now()-w0>1200){k=sidNet-w0;break}}
    const r=await p.evaluate(()=>({u:location.hash,cls:__m.cls-__m.c0,sh:__m.sh.slice(__m.s0),lt:__m.lt.slice(__m.l0),mut:__m.mut-__m.m0,t0:__m.t0,n:document.getElementsByTagName('*').length}));
    const l0t=w0-t0;const a=net.slice(n0).filter(e=>/\/rest\/|\/api\//.test(e.u));const t={};a.forEach(e=>{const q=e.m+' '+decodeURIComponent(e.u).replace(/https?:\/\/[^/]+/,'');(t[q]=t[q]||[]).push(e)});
    console.log(`BORÐ ${h} ${r.u!='#'+h?'→'+r.u:''} kyrrt ${k??'ÞAK'} CLS ${r.cls.toFixed(3)} langar ${r.lt.length} Σ${r.lt.reduce((x,y)=>x+y[1],0)} max ${Math.max(0,...r.lt.map(y=>y[1]))} köll ${a.length} (${kb(a)}KB) DOM ${r.mut} hnútar ${r.n}`);
    r.sh.filter(x=>x.v>.003).slice(0,9).forEach(x=>console.log('    hopp @'+Math.round(x.t-r.t0),x.v,x.s.join(' | ')));
    Object.entries(t).filter(x=>x[1].length>1).slice(0,14).forEach(([q,l])=>console.log('    tvítekið',l.length+'×','@'+l.map(e=>e.t-(l0t)).join(',')+' ('+l.map(e=>e.d).join(',')+'ms)',q.slice(0,150)));
    a.sort((x,y)=>y.d-x.d).slice(0,2).forEach(e=>console.log('    hægt',e.d+'ms',Math.round(e.n/1024)+'KB',decodeURIComponent(e.u).replace(/https?:\/\/[^/]+/,'').slice(0,110)));
  }}
  if(process.env.DUMP)fs.writeFileSync(path.join(require('os').tmpdir(),MERKI+'.net.json'),JSON.stringify(net));
  if(process.env.SHOT)await p.screenshot({path:path.join(require('os').tmpdir(),MERKI+'.png')});
  await p.close(); }
 await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
