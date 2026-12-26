'use strict';
const crypto=require('node:crypto');
const COOKIE='__Host-gatt_google_attempt';
const ROLES=['stjornandi','eldvarnarfulltrui','skodandi','leigutaki'];
const TTL=600;
const random=()=>crypto.randomBytes(32).toString('base64url');
const isID=x=>typeof x==='string'||typeof x==='number' ? /^[a-zA-Z0-9-]{1,80}$/.test(String(x)) : false;
const validBase=x=>Number.isSafeInteger(Number(x))&&Number(x)>0;
const cleanSlug=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(x)?x:'';
const equal=(a,b)=>typeof a==='string'&&typeof b==='string'&&Buffer.byteLength(a)===Buffer.byteLength(b)&&crypto.timingSafeEqual(Buffer.from(a),Buffer.from(b));
const hdr=(event,name)=>Object.entries(event.headers||{}).find(([k])=>k.toLowerCase()===name)?.[1]||'';
function config(env=process.env){
  if(env.GATT_GOOGLE_ENABLED!=='true')return null;
  const id=env.GATT_GOOGLE_CLIENT_ID,secret=env.GATT_GOOGLE_CLIENT_SECRET,origin=env.GATT_GOOGLE_ORIGIN||'https://slokkvitaeki.netlify.app';
  if(!id?.endsWith('.apps.googleusercontent.com')||!secret)return null;
  try{const u=new URL(origin);if(u.protocol!=='https:'||u.origin!==origin)return null;return {id,secret,origin,redirect:origin+'/api/gatt-google'}}catch(_){return null}
}
const hostOK=(event,c)=>hdr(event,'host')===new URL(c.origin).host;
const cookie=v=>COOKIE+'='+v+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+(v?TTL:0);
function target(slug,error=false){const p=new URLSearchParams();if(slug)p.set('c',slug);if(error)p.set('google_error','1');return '/gatt/'+(p.size?'?'+p:'')}
function attempt(mode,slug,session){
  // Do not include base_id in attempt tokens; the existing session verifier must never mistake one for a login.
  return {purpose:'gatt-google-attempt',state:'gtg.'+random(),nonce:random(),verifier:random(),mode,slug:cleanSlug(slug),
    ...(mode==='link'?{linkUid:String(session.uid),linkBase:String(session.base_id)}:{})};
}
function authURL(c,a){
  const p=new URLSearchParams({client_id:c.id,redirect_uri:c.redirect,response_type:'code',scope:'openid email',state:a.state,nonce:a.nonce,code_challenge_method:'S256',code_challenge:crypto.createHash('sha256').update(a.verifier).digest('base64url'),access_type:'online',prompt:'select_account'});
  return 'https://accounts.google.com/o/oauth2/v2/auth?'+p
}
function verifyIdToken(token,keys,c,a,now=Math.floor(Date.now()/1000)){
  try{
    if(typeof token!=='string'||token.length>12000)return null;
    const p=token.split('.');if(p.length!==3)return null;
    const h=JSON.parse(Buffer.from(p[0],'base64url')),body=JSON.parse(Buffer.from(p[1],'base64url'));
    if(h.alg!=='RS256'||typeof h.kid!=='string')return null;
    const k=keys.find(k=>k.kid===h.kid&&k.kty==='RSA'&&(!k.use||k.use==='sig')&&(!k.alg||k.alg==='RS256'));
    if(!k||!crypto.verify('RSA-SHA256',Buffer.from(p[0]+'.'+p[1]),crypto.createPublicKey({key:k,format:'jwk'}),Buffer.from(p[2],'base64url')))return null;
    if(!['accounts.google.com','https://accounts.google.com'].includes(body.iss)||body.aud!==c.id||(body.azp&&body.azp!==c.id)||
      !Number.isFinite(body.exp)||body.exp<=now||!Number.isFinite(body.iat)||body.iat<now-TTL-60||body.iat>now+60||
      !equal(body.nonce,a.nonce)||typeof body.sub!=='string'||!body.sub||body.sub.length>255||body.email_verified!==true||typeof body.email!=='string')return null;
    return {sub:body.sub,email:body.email.toLowerCase()};
  }catch(_){return null}
}
async function exchange(code,c,a,fetcher=fetch){
  if(typeof code!=='string'||!code||code.length>4096)return null;
  const r=await fetcher('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({code,client_id:c.id,client_secret:c.secret,redirect_uri:c.redirect,grant_type:'authorization_code',code_verifier:a.verifier}),signal:AbortSignal.timeout(8000)});
  if(!r.ok)return null;
  const token=await r.json(),keys=await fetcher('https://www.googleapis.com/oauth2/v3/certs',{signal:AbortSignal.timeout(8000)});
  if(!keys.ok)return null;
  const j=await keys.json();return Array.isArray(j.keys)?verifyIdToken(token.id_token,j.keys,c,a):null
}
function activeUser(u,now=Date.now()){
  return !!(u&&isID(u.id)&&validBase(u.base_id)&&u.active===true&&u.pass_hash&&ROLES.includes(u.hlutverk)&&
    typeof u.email==='string'&&u.email.length>0&&(!u.locked_until||Date.parse(u.locked_until)<=now));
}
function matchingSession(s,u){
  return !!(s&&!s.staff&&s.uid&&String(s.uid)===String(u.id)&&String(s.base_id)===String(u.base_id));
}
function matchesLink(l,u,identity){
  return !!(l&&u&&identity&&l.google_sub===identity.sub&&String(l.portal_uid)===String(u.id)&&String(l.base_id)===String(u.base_id)&&
    String(l.linked_email).toLowerCase()===String(u.email).toLowerCase()&&identity.email===String(u.email).toLowerCase());
}
function exactCompany(accounts,u,slug){
  if(!Array.isArray(accounts))return null;
  const valid=accounts.filter(x=>x.active===true&&String(x.base_id)===String(u.base_id)&&(!slug||x.slug===slug));
  return valid.length===1?valid[0]:null
}
function sessionPayload(u,company,identity){
  if(!activeUser(u)||!company||!identity)return null;
  let sites=null;
  if(Array.isArray(u.eignir)&&u.eignir.length){sites=u.eignir.map(Number);if(sites.some(x=>!Number.isSafeInteger(x)||x<1))return null}
  return {base_id:u.base_id,email:u.email,theme:company.theme||'boss',name:u.nafn||company.display_name||'',uid:u.id,hlutverk:u.hlutverk,eignir:sites,auth_provider:'google',google_sub:identity.sub,google_slug:company.slug};
}
const redirect=(location,cookies)=>({statusCode:303,headers:{Location:location,'Cache-Control':'no-store','Referrer-Policy':'no-referrer'},multiValueHeaders:{'Set-Cookie':cookies},body:''});
async function handle(event,deps,env=process.env,fetcher=fetch){
 const P=deps.P,store=deps.store,c=config(env),q=event.queryStringParameters||{};
 if(event.httpMethod==='GET'&&q.action==='config')return P.json(200,{enabled:!!(c&&P.envReady()&&hostOK(event,c))});
 const fail=(slug='')=>redirect(target(cleanSlug(slug),true),[cookie('')]);
 if(!c||!P.envReady()||!hostOK(event,c))return fail();
 try{
   if(event.httpMethod==='GET'&&q.action==='start'){
     const a=attempt('login',q.c);return redirect(authURL(c,a),[cookie(P.signToken(a,TTL))])
   }
   if(event.httpMethod==='POST'){
     if(hdr(event,'origin')!==c.origin||typeof event.body!=='string'||event.body.length>4096)return P.json(403,{error:'Aðgangi hafnað.'});
     const b=JSON.parse(event.body),s=P.getSession(event);
     if(!b||b.action!=='link'||!s?.uid||s.staff||typeof b.password!=='string'||b.password.length>256)return P.json(403,{error:'Tengja þarf virkan, persónulegan gáttarnotanda.'});
     const u=await store.userById(s.uid);
     if(!activeUser(u)||!matchingSession(s,u))return P.json(403,{error:'Aðgangur eða lykilorð ekki staðfest.'});
     if(!P.verifyPassword(b.password,u.pass_hash)){
       await store.noteFailed(u);
       return P.json(403,{error:'Aðgangur eða lykilorð ekki staðfest.'});
     }
     if(!exactCompany(await store.companies(u.base_id),u,cleanSlug(b.slug)))return P.json(403,{error:'Félag ekki staðfest.'});
     const a=attempt('link',b.slug,s);return P.json(200,{url:authURL(c,a)},{'Set-Cookie':cookie(P.signToken(a,TTL))});
   }
   if(event.httpMethod!=='GET')return P.json(405,{error:'Method not allowed'});
   const a=P.verifyToken(P.parseCookies(event)[COOKIE]);
   if(!a||a.purpose!=='gatt-google-attempt'||!equal(a.state,q.state)||!['link','login'].includes(a.mode)||q.error)return fail(a?.slug);
   const id=await exchange(q.code,c,a,fetcher);if(!id)return fail(a.slug);
   let u,l;
   if(a.mode==='link'){
     const s=P.getSession(event);
     if(!s?.uid||s.staff||String(s.uid)!==a.linkUid||String(s.base_id)!==a.linkBase)return fail(a.slug);
     u=await store.userById(s.uid);
     if(!activeUser(u)||!matchingSession(s,u)||id.email!==u.email.toLowerCase())return fail(a.slug);
     if(!exactCompany(await store.companies(u.base_id),u,a.slug))return fail(a.slug);
     const prior=await store.linkByUser(u.id);
     if(prior){if(!matchesLink(prior,u,id))return fail(a.slug)}
     else{
       l=await store.createLink({portal_uid:String(u.id),base_id:String(u.base_id),google_sub:id.sub,linked_email:id.email});
       if(!matchesLink(l,u,id))return fail(a.slug)
     }
   }else{
     l=await store.linkBySub(id.sub);if(!l)return fail(a.slug);
     u=await store.userById(l.portal_uid);
     if(!activeUser(u)||!matchesLink(l,u,id))return fail(a.slug);
   }
   const company=exactCompany(await store.companies(u.base_id),u,a.slug),payload=sessionPayload(u,company,id);
   if(!payload)return fail(a.slug);
   return redirect(target(company.slug),[cookie(''),P.sessionCookie(P.signToken(payload,900))]);
 }catch(_){return fail()}
}
// The two primary portal routes use live membership for Google sessions; no stored token role can widen access.
async function refresh(session,store,env=process.env){
  if(!session||session.auth_provider!=='google')return session;
  if(!config(env)||!session.uid||!session.google_sub)return null;
  try{
    const u=await store.userById(session.uid),l=await store.linkByUser(session.uid);
    const identity={sub:session.google_sub,email:String(session.email||'').toLowerCase()};
    if(!activeUser(u)||!matchingSession(session,u)||!matchesLink(l,u,identity))return null;
    const company=exactCompany(await store.companies(u.base_id),u,cleanSlug(session.google_slug));
    return sessionPayload(u,company,identity);
  }catch(_){return null}
}
module.exports={config,attempt,authURL,verifyIdToken,activeUser,matchingSession,matchesLink,exactCompany,sessionPayload,handle,refresh,COOKIE};
