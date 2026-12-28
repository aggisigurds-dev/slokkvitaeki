'use strict';
// Read-only. Only the head company's unrestricted, authenticated portal may
// display the group's prices. Never send the source tier, notes or rules.
function head(group,id){
  const key=s=>String(s||'').toLowerCase().trim().replace(/\s+/g,' ').replace(/\s+(ehf|hf|slf|sf)\.?$/,'');
  return !!key(group.merki) && key(group.nofn?.[id])===key(group.merki);
}
function allowed(session,acct,syn){
  return !!(session && acct && syn.serkjor && !(session.eignir?.length) &&
    ['stjornandi','skodandi'].includes(session.hlutverk||'stjornandi'));
}
async function rows(P,url){
  const r=await P.sbGet(url);
  if(!r.ok) throw Error('Gögn um samstillingu bárust ekki');
  const a=await r.json();
  if(!Array.isArray(a))throw Error('Ógild gögn');
  return a;
}
async function tierFor(P,group,id){
  if(!head(group,id))return null;
  const a=await rows(P,'rekstrarfelag_afslattur?rekstrarfelag=eq.'+encodeURIComponent(group.merki)+'&select=discount_tier_id&limit=2');
  if(a.length>1)throw Error('Fleiri en ein verðskrá');
  const t=Number(a[0]?.discount_tier_id);
  if(!Number.isSafeInteger(t)||t<1)return null;
  const [tier]=await rows(P,'discount_tiers?id=eq.'+t+'&virkt=is.true&select=*&limit=1');
  if(!tier||tier.id!=t)throw Error('Verðskrá óvirk');
  return tier;
}
async function pricing(P,group,id,overrides,sites,knownTier){
  const tier=knownTier||await tierFor(P,group,id);
  if(!tier)return null;
  if(!sites?.length||sites.some(s=>Number(s.discount_tier_id)!==Number(tier.id))) throw Error('Athuga þarf tengingu eigna');
  if(!overrides) throw Error('Vöruflokkar óstaðfestir');
  const [cats]=await rows(P,'app_settings?id=eq.1&select=value:settings->discount_cats&limit=1');
  if(!Array.isArray(cats?.value))throw Error('Afsláttarflokkar óstaðfestir');
  // The UMD file is also used by Rekstrarfélög. In a type:module project
  // it registers on globalThis, in a CommonJS bundle it exports the same API.
  let E;
  try{ E=require('./_gatt-engine.cjs'); }
  catch(err){
    if(err.code!=='MODULE_NOT_FOUND')throw err;
    // Local tests may run before build-dist.js.
    const engine=await import('../../js/discount-engine.js');
    E=engine.default?.calculateLineItemPrice?engine.default:globalThis.DiscountEngine;
  }
  return function(v,kind,cfg){
    E.setExtraCategories(cats.value);
    const r=E.calculateLineItemPrice({},v,v.verd_an_vsk,{tier,overrides});
    // Existing independent visit agreements (including free reporting) apply
    // only where no price has been set on the line or its group category.
    const fixed=cfg?.[kind];
    if(['akstur','skyrsla'].includes(kind) && r.discount_source==='none' &&
       fixed!=null && fixed!=='' && Number.isFinite(+fixed) && +fixed>=0)return +fixed;
    return r.final_price;
  };
}
// Before the initial rollout there were imported messages without a history tag.
// Preserve the status, including ongoing correspondence and completed tickets.
function history(r){
  return !!r.tags?.includes('saga-eftir-a') || (r.source==='email' && r.status==='nytt' &&
    !!r.created_at && String(r.updated_at||r.created_at).slice(0,10)<='2026-12-23');
}
async function audit(P,u){
  const group=await P.baseHopur(u.base_id);
  const [tier,sites]=await Promise.all([tierFor(P,group,u.base_id),rows(P,
    'fyrirtaeki?customer_base_id=in.('+group.ids.join(',')+')&deleted_at=is.null&select=id,status,heimilisfang,er_i_thjonustu,discount_tier_id&limit=1000')]);
  if(sites.length>=1000)throw Error('Ófullkomin eignaskrá');
  const hidden=new Set((u.stillingar?.faldar_eignir||[]).map(Number));
  const visible=sites.filter(s=>!hidden.has(+s.id));
  const plans=visible.length?await rows(P,'v_thjonusta_stada?fyrirtaeki_id=in.('+visible.map(s=>s.id).join(',')+
    ')&i_thjonustu=is.true&select=fyrirtaeki_id,kerfi,sidasta_skodun,naesta_skodun&limit=1000'):[];
  if(plans.length>=1000)throw Error('Ófullkomin þjónustuskrá');
  const enrolled=new Set(plans.map(p=>+p.fyrirtaeki_id));
  const active=visible.filter(s=>enrolled.has(+s.id)||(s.er_i_thjonustu!==false&&!/^(óvirkur|ovirkur|inactive)$/i.test(s.status||'')));
  const conflicts=tier?active.filter(s=>+s.discount_tier_id!==+tier.id):[];
  const now=new Date().toISOString().slice(0,7);
  // Sama regla og gatt/skodanir.js: óskoðað kerfi er „að hefjast" þegar fyrsta skoðun er framundan, eða úðakerfi án dagsetningar.
  const starting=p=>!p.sidasta_skodun&&p.kerfi!=='slokkvitaeki'&&(p.naesta_skodun?p.naesta_skodun.slice(0,7)>now:p.kerfi==='vatnsudakerfi');
  const attention=plans.filter(p=>!starting(p)&&(!p.naesta_skodun||p.naesta_skodun.slice(0,7)<now)).map(p=>({
    address:visible.find(s=>+s.id===+p.fyrirtaeki_id)?.heimilisfang||'#'+p.fyrirtaeki_id,
    service:p.kerfi,month:p.naesta_skodun?.slice(0,7)||null}));
  const missing=plans.filter(p=>!p.naesta_skodun&&!starting(p)).length;
  let visits=null,visitStep='';
  if(tier&&active.length&&!conflicts.length&&u.syn?.serkjor!==false){
    try{
      visitStep='Gögn verðskrár';
      const [[app],products]=await Promise.all([
        rows(P,'app_settings?id=eq.1&select=settings->slokk_visit_defaults,settings->afslattarflokkar_vorur&limit=1'),
        rows(P,'vorur?or=(virkt.is.true,virkt.is.null)&flokkur=eq.'+encodeURIComponent('Vinna og akstur')+'&select=id,nafn,verd_an_vsk,flokkur,rodun&order=rodun.asc.nullslast,nafn.asc')
      ]);
      visitStep='Afsláttarflokkar';
      const price=await pricing(P,group,u.base_id,app.afslattarflokkar_vorur||{},active,tier);
      visitStep='Útreikningur';
      visits=require('./_gatt-serkjor.cjs').aksturSkyrsla(app.slokk_visit_defaults,products).map(({v,flokkur})=>({
        label:v.nafn,standard:v.verd_an_vsk,net:price(v,flokkur,u.stillingar?.serkjor)
      }));
    }catch(_){visits=null;}
  }
  return {visits,visitStep:visits?'':visitStep,attention,active:active.length,total:sites.length,hidden:sites.length-visible.length,plans:plans.length,
    unplanned:active.filter(s=>!enrolled.has(+s.id)).length,missing,
    late:plans.filter(p=>p.naesta_skodun&&p.naesta_skodun.slice(0,7)<now).length,
    starting:plans.filter(starting).length,
    linked:!!tier,conflicts:conflicts.map(s=>s.heimilisfang||'#'+s.id),
    freeReport:u.stillingar?.serkjor?.skyrsla===0&&visits?.[0]?.net===0,enabled:u.syn?.serkjor!==false};
}
async function validUser(P,session){
  if(!session?.uid)return true;
  const [actual]=await rows(P,'portal_notendur?active=eq.true&base_id=eq.'+Number(session.base_id)+
    '&id=eq.'+encodeURIComponent(session.uid)+'&select=hlutverk,eignir&limit=1');
  const ids=x=>Array.isArray(x)?x.map(Number).sort().join(','):'';
  return !!actual && actual.hlutverk===session.hlutverk && ids(actual.eignir)===ids(session.eignir);
}
// Join only unambiguous invoices from the account's filtered sales, after credits.
function financials(invoices,sales,normalize){
  const byNum=new Map();
  for(const r of sales){
    const n=normalize(r.num);
    if(n)byNum.set(n,byNum.has(n)?null:r);
  }
  for(const i of invoices){
    const r=byNum.get(normalize(i.nr));
    if(!r||r.is_credit||i.kreditad_ad_hluta||i.upphaed==null||+i.upphaed!==+r.samtals||
       (r.customer_id!=null && +i.fid!==+r.customer_id))continue;
    const net=+r.upphaed_an_vsk,tax=+r.vsk_upphaed;
    if(r.upphaed_an_vsk==null||r.vsk_upphaed==null||![net,tax,+r.samtals].every(Number.isFinite)||
       Math.abs(net+tax-Number(r.samtals))>1)continue;
    i.net=net;
    if(!Array.isArray(r.linur)||!r.linur.length)continue;
    let total=0,saved=0,explicit=false;
    for(const l of r.linur){
      const pct=Number(l?.discount_pct??0);
      if(!l||l.qty==null||l.unit_price_ex_vat==null||!(l.qty>0)||!(l.unit_price_ex_vat>=0)||!(pct>=0&&pct<=100)){total=NaN;break;}
      const gross=l.qty*l.unit_price_ex_vat;
      total+=gross*(1-pct/100);saved+=gross*pct/100;
      if(l.discount_pct!=null)explicit=true;
    }
    if(explicit&&Math.abs(total-net)<=1)i.saved=Math.round(saved);
  }
}
module.exports={financials,validUser,head,allowed,tierFor,pricing,history,audit};
