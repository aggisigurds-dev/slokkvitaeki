/* Prófar allt ferlið í TurboPaint eins og notandi: autt borð → leiðsögn → innrétting → útlit → raunmynd → vistuð mynd.
 *   UT=<ný mappa> node prof-ferlid.cjs <tolva|simi> [https://kjarni.vercel.app] [bord.json]
 * Öll skrif stöðvast og borðalistinn er falinn. Um mínúta á skjástærð. Gangi allt upp endar listinn á „villur []" (eða aðeins
 * 404 á greiningarskrá Vercel) og „stöðvað" á einni POST-línu, sjálfvirku vistuninni á prófborðinu. */
const fs=require("fs"),path=require("path");
const {chromium}=require("../_playwright.cjs");
const [TAEKI="tolva",BASE="https://kjarni.vercel.app",BORD]=process.argv.slice(2),SIMI=TAEKI==="simi",UT=path.resolve(process.env.UT||path.join(require("os").tmpdir(),"raunmynd-prof"));fs.mkdirSync(UT,{recursive:true});
(async()=>{
  const b=await chromium.launch({args:["--use-angle=d3d11","--enable-gpu","--ignore-gpu-blocklist"]});
  const ctx=await b.newContext(SIMI?{viewport:{width:412,height:860},deviceScaleFactor:2,hasTouch:true,isMobile:true,acceptDownloads:true}:{viewport:{width:1440,height:900},acceptDownloads:true});
  const villur=[],stodvad=new Set();
  await ctx.route("**/*",(route)=>{const r=route.request(),u=new URL(r.url()),les=["GET","HEAD","OPTIONS"].includes(r.method());
    if(u.hostname.endsWith("supabase.co")&&u.pathname.endsWith("/turbopaint_boards")||!les){if(!les)stodvad.add(r.method()+" "+u.hostname+u.pathname);return route.fulfill({status:200,contentType:"application/json",body:"[]"});}
    return route.continue();});
  await ctx.addInitScript(()=>{localStorage.setItem("vb_starfsmadur","ZZ-prof");localStorage.setItem("tp_hamur","husgerd");});
  const p=await ctx.newPage();p.setDefaultTimeout(9000);p.on("pageerror",(e)=>villur.push(e.message));p.on("console",(m)=>m.type()==="error"&&villur.push("console: "+m.text().slice(0,220)));
  let nr=0;const mynd=(n)=>p.screenshot({path:path.join(UT,`${TAEKI}-${String(++nr).padStart(2,"0")}-${n}.png`)});
  const t0=Date.now(),log=(...a)=>console.log(((Date.now()-t0)/1000).toFixed(1)+"s",...a);
  await p.goto(`${BASE}/kjarni/turbopaint?nytt=verkstaedi`,{waitUntil:"domcontentloaded",timeout:90000});
  await p.waitForFunction(()=>window.__tpStore?.getState().hydrated,null,{timeout:25000});log("hlaðið");
  await p.waitForTimeout(700);
  global.p=p;global.log=log;global.mynd=mynd;
  const st=()=>p.evaluate(()=>{const s=window.__tpStore.getState(),f={};for(const o of s.objects)if(o.husgerd){const k=o.husgerd.tegund&&o.husgerd.gerd==="hlutur"?o.husgerd.tegund:o.husgerd.gerd;f[k]=(f[k]||0)+1;}return{ppm:s.pixelsPerMeter,f};});
  const V=(s)=>p.locator(s+":visible").first();
  const opna=async()=>{ // í síma er spjaldið í skúffu
    if(await V("[data-leidsogn]").count())return;
    const m=await p.evaluate(()=>[...document.querySelectorAll("button")].filter(b=>b.offsetParent).map(b=>(b.getAttribute("aria-label")||b.innerText).trim().slice(0,30)));
    log("takkar",JSON.stringify(m));
    for(const h of ["Verkfæri","Stillingar","Lög"]){const t=p.getByRole("button",{name:h}).first();if(await t.count()&&await t.isVisible()){await t.click();await p.waitForTimeout(500);if(await V("[data-leidsogn]").count())return;}}
  };
  await p.waitForTimeout(900);log("nýtt borð",JSON.stringify(await st()));
  await opna();await mynd("tomt");
  if(BORD){
    const doc=JSON.parse(fs.readFileSync(BORD,"utf8"));
    await p.evaluate((doc)=>{const s=window.__tpStore;s.setState({objects:doc.objects.map(o=>({...o,layerId:s.getState().activeLayerId})),pixelsPerMeter:doc.pixelsPerMeter,past:[],future:[],selectedIds:[]});},doc);
  }else{
    await V("[data-skref-an-teikningar]").click();
    for(const[k,v]of Object.entries({lengd:"32",breidd:"15",vegghaed:"5",hurdir:"3"}))await V(`[data-an-teikningar="${k}"]`).fill(v);
    await mynd("mal");await V("[data-an-teikningar-bua]").click();await p.waitForTimeout(400);log("hús",JSON.stringify(await st()),"næsta",await V("[data-leidsogn]").getAttribute("data-leidsogn").catch(()=>"?"));
  }
  await opna();
  const nt=()=>V("[data-leidsogn]").getAttribute("data-leidsogn");
  if(await nt()==="rymi"){await V("[data-skref-allt-husid]").click();await p.waitForTimeout(300);}
  log("næsta",await nt());
  if(await nt()!=="innrett"){await V("[data-innretting-rada]").click();}else await V("[data-skref-rada]").click();
  await p.waitForTimeout(700);log("innréttað",JSON.stringify(await st()),"næsta",await nt());await mynd("innrettad");
  if(await nt()==="utlit"){const s=V('[data-leidsogn] [data-utlit="skilti"]');await s.fill("Prófverkstæðið");await s.blur();await p.waitForTimeout(200);await opna();
    if(await nt()==="mynd")await V('[data-skref="mynd"]').scrollIntoViewIfNeeded();}
  await mynd("utlit");
  await V("[data-raunmynd-opna]").click();
  await p.waitForFunction(()=>window.__tpRaunmynd&&document.querySelector("[data-raunmynd]"),null,{timeout:40000});log("raunmynd opin");
  for(const h of ["yfirlit","framhlid","salur","afgreidsla"]){const t=p.locator(`[data-raunmynd-horn="${h}"]`);if(!await t.count()){log("vantar horn",h);continue;}
    await t.click();await p.waitForTimeout(400);await p.waitForFunction(()=>window.__tpRaunmynd.stada().syni>=40,null,{timeout:40000}).catch(()=>log("hægt",h));log(h,JSON.stringify(await p.evaluate(()=>window.__tpRaunmynd.stada())));await mynd("raun-"+h);}
  const[d]=await Promise.all([p.waitForEvent("download",{timeout:60000}),p.locator("[data-raunmynd-vista]").click()]);
  await d.saveAs(path.join(UT,`${TAEKI}-vistud.jpg`));log("vistuð",d.suggestedFilename(),fs.statSync(path.join(UT,`${TAEKI}-vistud.jpg`)).size);
  await p.getByRole("button",{name:"Loka mynd"}).click();await p.waitForTimeout(300);log("lokað, opnar gluggar:",await p.locator('[role="dialog"]:visible').count());
  await mynd("lok");
  const lett=await p.evaluate(()=>[...document.querySelectorAll("[data-leidsogn] button,[data-innretting] button,[data-innretting] select,[data-leidsogn] input")].filter(e=>e.offsetParent).map(e=>[e.getBoundingClientRect().height|0,(e.innerText||e.getAttribute("aria-label")||"").slice(0,24)]).filter(([h])=>h<44));
  log("undir 44 px:",JSON.stringify(lett));log("villur",JSON.stringify([...new Set(villur)].slice(0,8)),"stöðvað",JSON.stringify([...stodvad]));
  await b.close();
})().catch((e)=>{console.error("FÉLL",e.message.slice(0,700));process.exit(1);});
