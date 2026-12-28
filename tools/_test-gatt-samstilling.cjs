'use strict';
const assert=require('node:assert/strict');
const S=require('../netlify/functions/_gatt-samstilling.cjs');
const account={base_id:7},syn={serkjor:true};
const group={ids:[7,8],merki:'Félag',nofn:{7:'Félag ehf.',8:'Félag tvö'}};
const sites=[{id:11,discount_tier_id:4,heimilisfang:'Gata 1'}];
let tier={id:4,virkt:true,ext_service_pct:20};
const fixture={
  rekstrarfelag_afslattur:[{discount_tier_id:4}],discount_tiers:[tier],app_kv:[{value:[]}],
  portal_notendur:[{hlutverk:'skodandi',eignir:[11]}],fyrirtaeki:sites,
  v_thjonusta_stada:[{fyrirtaeki_id:11,kerfi:'vatnsudakerfi'},{fyrirtaeki_id:11,kerfi:'slokkvitaeki'}]
};
const P={baseHopur:async()=>group,sbGet:async url=>({ok:true,json:async()=>fixture[url.split('?')[0]]})};
(async()=>{
  assert.equal(S.head(group,7),true);
  assert.equal(await S.tierFor(P,group,8),null);
  assert.equal(S.allowed(null,account,syn),false);
  assert.equal(S.allowed(account,account,syn),true);
  for(const user of [{eignir:[11]},{hlutverk:'leigutaki'},{hlutverk:'eldvarnarfulltrui'}])assert.equal(S.allowed({...account,...user},account,syn),false);
  assert.equal(S.allowed(account,account,{}),false);
  const u={uid:2,base_id:7,hlutverk:'skodandi',eignir:[11]};
  assert(await S.validUser(P,u));
  assert(!await S.validUser(P,{...u,eignir:[]}));
  assert(!await S.validUser(P,{...u,hlutverk:'stjornandi'}));
  const mail={source:'email',created_at:'2026-11-05',status:'nytt',svarad_at:'2026-11-27'};
  assert(S.history(mail));
  assert(!S.history({...mail,updated_at:'2026-12-26'}));
  assert(!S.history({...mail,source:'gatt'}));
  assert(S.history({tags:['saga-eftir-a']}));
  const v={id:27,nafn:'Léttvatnstæki 6L. yfirferð',verd_an_vsk:3000,flokkur:'Þjónusta'};
  const price=()=>S.pricing(P,group,7,{},sites);
  assert.equal((await price())(v,'yfirferd',{yfirferd:11}),2400);
  tier.ext_service_pct=25;
  assert.equal((await price())(v,'yfirferd',{}),2250);
  tier.extra={_serverd:{'v:27':{verd:1600}}};
  assert.equal((await price())(v,'yfirferd',{}),1600);
  const visit={id:148,nafn:'Skýrslugerð',verd_an_vsk:4600,flokkur:'Vinna og akstur'};
  assert.equal((await price())(visit,'skyrsla',{skyrsla:0}),0);
  tier.extra._serverd['v:148']={verd:1250};
  assert.equal((await price())(visit,'skyrsla',{skyrsla:0}),1250);
  const audit=await S.audit(P,account);
  assert.equal(audit.starting,1);
  assert.equal(audit.missing,1);
  assert.equal(audit.attention.length,1);
  sites[0].discount_tier_id=5;
  await assert.rejects(price);
  assert.deepEqual((await S.audit(P,account)).conflicts,['Gata 1']);
  console.log('Portal pricing, membership, history and monitoring passed');
})();
