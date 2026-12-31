const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const aud = '1234-test.apps.googleusercontent.com';
process.env.GATT_GOOGLE_CLIENT_ID = aud;
process.env.SUPABASE_URL = 'https://example.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'local-fixture';
process.env.PORTAL_JWT_SECRET = crypto.randomBytes(32).toString('hex');
const {handler} = require('../functions/gatt-login.cjs');
const P = require('../functions/_portal.cjs');
const headers = {origin:'https://slokkvitaeki.netlify.app','content-type':'application/json','x-gatt-google':'1'};
const post = (body, more={}) => handler({httpMethod:'POST',headers:{...headers,...more},body:JSON.stringify(body)});
const read = res => JSON.parse(res.body);
const session = res => P.getSession({headers:{cookie:res.headers['Set-Cookie']}});
const google = {action:'google'};
const {publicKey, privateKey} = crypto.generateKeyPairSync('rsa',{modulusLength:2048});
const jwk = {...publicKey.export({format:'jwk'}),alg:'RS256',kid:'fixture',use:'sig'};
const json = rows => new Response(JSON.stringify(rows),{headers:{'cache-control':'max-age=120'}});
const email = 'test@example.invalid';
const password = 'local-fixture';
const hash = P.hashPassword(password);
let user, company, links;
function credential(overrides={}) {
  const now = Math.floor(Date.now()/1000);
  const b64 = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const claims = {aud,sub:'user1',iss:'https://accounts.google.com',iat:now,exp:now+300,
    email,email_verified:true,nonce:google.nonce,...overrides};
  const data = b64({kid:'fixture',alg:'RS256'})+'.'+b64(claims);
  return data+'.'+crypto.sign('RSA-SHA256',Buffer.from(data),privateKey).toString('base64url');
}
test.beforeEach(async () => {
  user = {id:'individual',email,base_id:8,nafn:'Test',active:true,pass_hash:hash,hlutverk:'skodandi',eignir:[32]};
  company = {id:'company',base_id:8,slug:'company',email:'office@example.invalid',active:true,pass_hash:hash};
  links=[];
  global.fetch = async url => {
    assert.equal(url,'https://www.googleapis.com/oauth2/v3/certs');
    return json({keys:[jwk]});
  };
  P.sbGet = async path => {
    const [table,query] = path.split('?');
    const q=new URLSearchParams(query);
    return json(({portal_notendur:[user],portal_users:[company],portal_google:links})[table]
      .filter(row=>Array.from(q).every(([k,v])=>!v.startsWith('eq.')||v==='eq.'+row[k])));
  };
  P.sbPost = async (table,row) => {assert.equal(table,'portal_google');links.push(row);return json([row]);};
  P.sbPatch = async (path,patch) => {
    const table=path.split('?')[0];
    const row=table==='portal_notendur'?user:table==='portal_users'?company:links[0];
    Object.assign(row,patch);
    return json([row]);
  };
  const res=await post({action:'google-init'});
  headers.cookie=res.headers['Set-Cookie'].split(';')[0];
  google.nonce=read(res).nonce;
  google.credential=credential();
});
test('first connection needs password and explicit confirmation, next login retains current role and property scope', async () => {
  assert.equal(read(await post(google)).needsPassword,true);
  assert.equal(read(await post({...google,password})).needsPassword,true);
  assert.equal((await post({...google,password:'wrong',link:true})).statusCode,401);
  assert.equal(user.failed_attempts,1);
  assert.equal(links.length,0);
  const linked=await post({...google,password,link:true});
  assert.equal(session(linked).uid,user.id);
  assert.equal(links.length,1);
  assert.equal(links[0].notandi_id,user.id);
  user.eignir=[61];
  const later=session(await post({...google,credential:credential(),email:company.email,slug:'company',base_id:99}));
  assert.deepEqual([later.base_id,later.hlutverk,later.eignir],[8,'skodandi',[61]]);
  assert.equal(read(await post({...google,credential:credential({sub:'user2'})})).needsPassword,true);
  user.pass_hash=P.hashPassword('changed');
  assert.equal(read(await post(google)).needsPassword,true);
});
test('company account remains scoped and password still works',async()=>{
  const res=await post({...google,credential:credential({email:company.email}),password,link:true});
  assert.equal(session(res).hlutverk,'stjornandi');
  assert.equal(links[0].felag_id,company.id);
  assert.equal(session(await post({email,password})).uid,user.id);
  assert.equal((await post({email,password,slug:'other'})).statusCode,403);
  assert.match((await post({action:'logout'})).headers['Set-Cookie'],/Max-Age=0/);
});
test('registration, role escalation, lockout, deactivated accounts and wrong company are not allowed',async()=>{
  assert.equal((await post({...google,credential:credential({email:'new@example.invalid'})})).statusCode,403);
  assert.equal((await post({...google,slug:'another'})).statusCode,403);
  user.active=false; assert.equal((await post(google)).statusCode,403);
  user.active=true;company.active=false; assert.equal((await post(google)).statusCode,403);
  company.active=true;user.locked_until = new Date(Date.now()+60000);
  assert.equal((await post(google)).statusCode,429);
  assert.equal(links.length,0);
});
test('only signed, unexpired tokens for this client and browser may reach linking',async()=>{
  for(const change of [{aud:'other'},{iss:'other'},{email_verified:false},{exp:0},{nonce:'different'},{azp:'other'}]){
    assert.equal((await post({...google,credential:credential(change)})).statusCode,401);
  }
  assert.equal((await post({...google,credential:google.credential.slice(0,-9)})).statusCode,401);
  assert.equal((await post(google,{cookie:''})).statusCode,401);
  assert.equal(read(await post({action:'google-init'},{origin:'https://example.invalid'})).enabled,false);
  assert.equal((await post(google,{'x-gatt-google':''})).statusCode,503);
  assert.equal(links.length,0);
});
