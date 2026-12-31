// Google Identity Services for the customer portal. The Google account must be
// linked with a valid portal password before it can replace that password.
const {createPublicKey, verify, randomBytes, createHash, createHmac} = require('node:crypto');
const P = require('./_portal.cjs');
const ORIGIN = 'https://slokkvitaeki.netlify.app';
const COOKIE = '__Host-gatt-google';
const client = (process.env.GATT_GOOGLE_CLIENT_ID || '').trim();
const enabled = /^\d+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(client);
const ttl = 600;
const digest = value => createHash('sha256').update(value).digest('base64url');
const unavailable = () => P.json(503, {unavailable:true,error:'Google-innskráning er ekki tiltæk. Notaðu netfang og lykilorð.'});
const invalid = () => P.json(401, {restart:true,error:'Ekki tókst að staðfesta Google-aðgang. Reyndu aftur eða notaðu lykilorð.'});

function accepts(event) {
  const h = event.headers || {};
  return enabled && P.envReady() && (h.origin || h.Origin) === ORIGIN &&
    /^application\/json(?:;|$)/i.test(h['content-type'] || h['Content-Type'] || '') &&
    h['x-gatt-google'] === '1';
}
function init(event) {
  if (!accepts(event)) return P.json(200,{enabled:false});
  const challenge = P.signToken({ purpose:'gatt-google', seed:randomBytes(24).toString('hex') }, ttl);
  return P.json(200,{enabled:true,clientId:client,nonce:digest(challenge)},{
    'Set-Cookie': COOKIE+'='+challenge+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+ttl
  });
}

// Fixed issuer and key source. Cache Google's signing keys for at most max-age.
let cache, loading;
async function keys() {
  if (cache && cache.until > Date.now()) return cache.keys;
  if (!loading) loading = (async () => {
    const res = await fetch('https://www.googleapis.com/oauth2/v3/certs', {
      redirect:'error', signal:AbortSignal.timeout(4500)
    });
    if (!res.ok) throw new Error('Google keys unavailable');
    const list = (await res.json()).keys;
    const maxAge = Number((/max-age=(\d+)/i.exec(res.headers.get('cache-control') || '') || [0,0])[1]);
    const age = Number(res.headers.get('age') || 0);
    const valid = list.filter(k => k.kty === 'RSA' && k.alg === 'RS256' && k.use === 'sig');
    if (!valid.length) throw new Error('Missing signing keys');
    cache = { keys:valid, until:Date.now()+Math.min(3600,Math.max(0,maxAge-age))*1000 };
    return valid;
  })().finally(() => { loading = null; });
  return loading;
}

async function identify(event, credential) {
  if (!accepts(event)) return {error:unavailable()};
  try {
    const cookie = P.parseCookies(event)[COOKIE];
    const challenge = P.verifyToken(cookie);
    if (!challenge || challenge.purpose !== 'gatt-google' || !challenge.seed ||
        typeof credential !== 'string' || credential.length > 8192 ||
        !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(credential)) return {error:invalid()};
    const [a,b,c] = credential.split('.');
    const decode = part => JSON.parse(Buffer.from(part,'base64url').toString('utf8'));
    const head = decode(a);
    if (head.alg !== 'RS256' || head.crit || typeof head.kid !== 'string') return {error:invalid()};
    const jwk = (await keys()).find(k => k.kid === head.kid);
    if (!jwk || !verify('RSA-SHA256',Buffer.from(a+'.'+b),
      createPublicKey({key:jwk,format:'jwk'}),Buffer.from(c,'base64url'))) return {error:invalid()};
    const claims = decode(b);
    const now = Math.floor(Date.now()/1000);
    if (!['accounts.google.com','https://accounts.google.com'].includes(claims.iss) ||
        claims.aud !== client || (claims.azp !== undefined && claims.azp !== client) ||
        !Number.isInteger(claims.exp) || claims.exp <= now ||
        !Number.isInteger(claims.iat) || claims.iat > now+60 || claims.iat < challenge.iat-60 ||
        (claims.nbf !== undefined && (!Number.isInteger(claims.nbf) || claims.nbf > now+60)) ||
        claims.nonce !== digest(cookie) || claims.email_verified !== true ||
        typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 255 ||
        typeof claims.email !== 'string' || !/^[^@\s]+@[^@\s]+$/.test(claims.email)) return {error:invalid()};
    return {sub:claims.sub,email:claims.email.toLowerCase()};
  } catch { return {error:invalid()}; }
}

// Changing password, email, company, or Google subject requires re-linking.
// No secret, plaintext subject, Google token or email goes in the link table.
async function link(identity, user, individual) {
  const owner = individual ? 'notandi_id' : 'felag_id';
  const filter = owner+'=eq.'+encodeURIComponent(user.id);
  const binding = createHmac('sha256', process.env.PORTAL_JWT_SECRET)
    .update(JSON.stringify(['gatt:google:v1',client,identity.sub,identity.email,owner,user.id,user.base_id,user.pass_hash]))
    .digest('hex');
  const res = await P.sbGet('portal_google?'+filter+'&select=binding');
  if (!res.ok) throw new Error('Google link lookup failed');
  const row = (await res.json())[0];
  return {
    matches:row?.binding === binding,
    async save() {
      const result = row
        ? await P.sbPatch('portal_google?'+filter+'&binding=eq.'+row.binding, {binding, linked_at:new Date().toISOString()})
        : await P.sbPost('portal_google', {[owner]:user.id,binding});
      if (!result.ok || (await result.json()).length !== 1) throw new Error('Google link failed');
    }
  };
}

module.exports = {init,identify,link,unavailable};
