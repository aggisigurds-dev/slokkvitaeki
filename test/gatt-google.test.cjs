'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict'),crypto=require('node:crypto');
const G=require('../netlify/functions/_gatt-google.cjs');
const env={GATT_GOOGLE_ENABLED:'true',GATT_GOOGLE_CLIENT_ID:'client.apps.googleusercontent.com',GATT_GOOGLE_CLIENT_SECRET:'fake'};
const cfg=G.config(env);
const user={id:17,base_id:22,email:'person@gmail.com',active:true,pass_hash:'hash',hlutverk:'skodandi',eignir:[5]};
const company={base_id:22,active:true,slug:'example',theme:'blar'};
const identity={sub:'google-subject',email:user.email};
const link={portal_uid:'17',base_id:'22',google_sub:identity.sub,linked_email:user.email};
const {privateKey,publicKey}=crypto.generateKeyPairSync('rsa',{modulusLength:2048});
const jwk={...publicKey.export({format:'jwk'}),kid:'k',alg:'RS256',use:'sig'};
function signJWT(c,a,overrides={}){
 const now=Math.floor(Date.now()/1000),p={iss:'https://accounts.google.com',aud:c.id,iat:now,exp:now+3600,nonce:a.nonce,sub:identity.sub,email:identity.email,email_verified:true,...overrides};
 const b=Buffer.from(JSON.stringify({alg:'RS256',kid:'k'})).toString('base64url')+'.'+Buffer.from(JSON.stringify(p)).toString('base64url');
 return b+'.'+crypto.sign('RSA-SHA256',Buffer.from(b),privateKey).toString('base64url');
}
test('dedicated OAuth client, no Drive credential reuse, only identity scopes',()=>{
 assert.equal(G.config({GOOGLE_OAUTH_CLIENT_ID:cfg.id,GOOGLE_OAUTH_CLIENT_SECRET:'fake'}),null);
 const a=G.attempt('link','example',{uid:17,base_id:22});
 assert.equal(a.base_id,undefined);assert.equal(a.linkUid,'17');assert.equal(a.linkBase,'22');
 const u=new URL(G.authURL(cfg,a));assert.equal(u.searchParams.get('scope'),'openid email');assert.equal(u.searchParams.get('nonce'),a.nonce);assert.equal(u.searchParams.get('code_challenge_method'),'S256');
});
test('verify ID token signature, issuer, audience, nonce, expiry and verified email',()=>{
 const a=G.attempt('login','example');assert.deepEqual(G.verifyIdToken(signJWT(cfg,a),[jwk],cfg,a),identity);
 for(const p of [{aud:'wrong'},{iss:'https://other.invalid'},{nonce:'wrong'},{exp:0},{email_verified:false},{sub:''}])assert.equal(G.verifyIdToken(signJWT(cfg,a,p),[jwk],cfg,a),null);
 assert.equal(G.verifyIdToken(signJWT(cfg,a),[],cfg,a),null);
});
test('fresh active membership and explicit linked subject required; no email-only account mapping',()=>{
 assert.equal(G.activeUser(user),true);assert.equal(G.activeUser({...user,active:false}),false);assert.equal(G.activeUser({...user,hlutverk:'unknown'}),false);
 assert.equal(G.activeUser({...user,locked_until:new Date(Date.now()+60000).toISOString()}),false);
 assert.equal(G.matchesLink(link,user,identity),true);
 for(const l of [null,{...link,google_sub:'other'},{...link,portal_uid:'18'},{...link,base_id:'23'},{...link,linked_email:'other@gmail.com'}])assert.equal(G.matchesLink(l,user,identity),false);
 assert.equal(G.matchesLink(link,{...user,email:'old@gmail.com'},identity),false);
});
test('slug cannot select another company and permissions are drawn from current user',()=>{
 assert.equal(G.exactCompany([company],user,'example'),company);
 assert.equal(G.exactCompany([{...company,base_id:25}],user,'example'),null);
 assert.equal(G.exactCompany([company],user,'other'),null);
 assert.equal(G.exactCompany([company,company],user,'example'),null);
 const s=G.sessionPayload(user,company,identity);assert.equal(s.base_id,22);assert.equal(s.hlutverk,'skodandi');assert.deepEqual(s.eignir,[5]);assert.equal(s.google_slug,'example');
 assert.equal(G.sessionPayload({...user,eignir:['junk']},company,identity),null);
});
test('revoked or moved user/removed link cannot use existing Google session; changed property access is live',async()=>{
 const s=G.sessionPayload(user,company,identity),deps={userById:async()=>({...user,eignir:[6]}),linkByUser:async()=>link,companies:async()=>[company]};
 assert.deepEqual((await G.refresh(s,deps,env)).eignir,[6]);
 assert.equal(await G.refresh(s,{...deps,userById:async()=>({...user,active:false})},env),null);
 assert.equal(await G.refresh(s,{...deps,userById:async()=>({...user,base_id:23})},env),null);
 assert.equal(await G.refresh(s,{...deps,linkByUser:async()=>null},env),null);
 assert.equal(await G.refresh(s,deps,{}),null);
 const old={base_id:1};assert.equal(await G.refresh(old,deps,{}),old);
});
test('mocked link requires password and same local named session; subsequent sign-in matches link and slug',async()=>{
 let session={uid:17,base_id:22,staff:false},storedLink=null,attempt=null,failures=0,sessionWrites=0;
 const P={envReady:()=>true,json:(code,b,h)=>({statusCode:code,body:JSON.stringify(b),headers:h||{}}),getSession:()=>session,verifyPassword:p=>p==='correct',
  signToken:(value)=>{if(value.purpose){attempt=value;return 'sealed'}sessionWrites++;assert.equal(value.base_id,22);assert.equal(value.hlutverk,'skodandi');return 'portal-token'},verifyToken:t=>t==='sealed'?attempt:null,
  parseCookies:()=>({[G.COOKIE]:'sealed'}),sessionCookie:t=>'gatt_session='+t};
 const store={userById:async()=>user,companies:async()=>[company],linkByUser:async()=>storedLink,linkBySub:async()=>storedLink,createLink:async row=>{storedLink=row;return row},noteFailed:async()=>{failures++}};
 const e=(method,q={},body,origin=cfg.origin)=>({httpMethod:method,queryStringParameters:q,headers:{host:new URL(cfg.origin).host,origin},body:body&&JSON.stringify(body)});
 const deps={P,store};
 const fetcher=async u=>({ok:true,json:async()=>u.includes('/token')?{id_token:signJWT(cfg,attempt)}:{keys:[jwk]}});
 assert.equal((await G.handle(e('POST',{}, {action:'link',password:'wrong',slug:'example'}),deps,env,fetcher)).statusCode,403);assert.equal(failures,1);
 assert.equal((await G.handle(e('POST',{}, {action:'link',password:'correct',slug:'example'},'https://other.invalid'),deps,env,fetcher)).statusCode,403);
 const start=await G.handle(e('POST',{}, {action:'link',password:'correct',slug:'example'}),deps,env,fetcher);
 assert.equal(start.statusCode,200);assert.match(start.headers['Set-Cookie'],/HttpOnly; Secure; SameSite=Lax/);
 const callback=await G.handle(e('GET',{state:attempt.state,code:'code'}),deps,env,fetcher);
 assert.equal(callback.headers.Location,'/gatt/?c=example');assert.equal(sessionWrites,1);assert.equal(storedLink.google_sub,identity.sub);
 session=null;
 const login=await G.handle(e('GET',{action:'start',c:'example'}),deps,env,fetcher);assert.equal(login.statusCode,303);
 const success=await G.handle(e('GET',{state:attempt.state,code:'code'}),deps,env,fetcher);
 assert.equal(success.headers.Location,'/gatt/?c=example');assert.equal(sessionWrites,2);
 await G.handle(e('GET',{action:'start',c:'other'}),deps,env,fetcher);
 const denied=await G.handle(e('GET',{state:attempt.state,code:'code'}),deps,env,fetcher);assert.match(denied.headers.Location,/google_error/);assert.equal(sessionWrites,2);
 storedLink=null;
 await G.handle(e('GET',{action:'start',c:'example'}),deps,env,fetcher);
 const unknown=await G.handle(e('GET',{state:attempt.state,code:'code'}),deps,env,fetcher);assert.match(unknown.headers.Location,/google_error/);assert.equal(sessionWrites,2);
});
