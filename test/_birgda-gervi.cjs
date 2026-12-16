// _birgda-gervi.cjs — gervi-fetch fyrir birgdaprófin (netlify/functions/birgdir.cjs). PostgREST-síur lesnar með
// sama greini og _fake-postgrest.cjs. Ekkert fer á netið; öll köll skráð í `kall` svo próf sanni hvað var skrifað.
'use strict';
process.env.SUPABASE_URL = 'http://stub.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'stub';
process.env.SUPABASE_JWT_SECRET = 'stub-jwt-leynd';
delete process.env.HUB_STAFF_PASSWORD;
const { greina } = require('./_fake-postgrest.cjs');
const JWT = require('../netlify/functions/_sb-jwt.cjs');

const INN = () => ({ authorization: 'Bearer ' + JWT.staffJwt({ id: 10, rola: 'Admin' }) });

function heimur(fra) {
  const db = JSON.parse(JSON.stringify(fra || {}));
  const kall = [];
  let nid = 500;
  const svar = (data, status = 200) => ({ ok: status < 400, status, json: async () => data, text: async () => (data == null ? '' : JSON.stringify(data)) });
  global.fetch = async (url, o = {}) => {
    url = String(url);
    const method = o.method || 'GET';
    const body = o.body ? JSON.parse(o.body) : null;
    const qs = url.replace('http://stub.invalid/rest/v1/', '');
    const offset = Number((qs.match(/[?&]offset=(\d+)/) || [])[1] || 0);
    const g = greina(qs.replace(/&offset=\d+/, ''));
    kall.push({ tafla: g.tafla, method, qs, body, headers: o.headers || {} });
    if (g.tafla === 'hub_adgangar_stilling') return svar([{ id: 1, pw_hash: 'x', session_secret: 'y', pw_changed_at: '2026-01-01', krefjast_slokk: true, krefjast: false }]);
    if (g.tafla === 'hub_adgangar') return svar([]);
    const rows = db[g.tafla];
    if (!rows) return svar({ message: 'relation does not exist' }, 404);
    const hit = () => rows.filter((r) => g.sia.every((f) => f(r)));
    if (method === 'GET') {
      let l = hit();
      if (g.order) l = l.slice().sort((a, b) => { for (const [c, d] of g.order) { const x = String(a[c] ?? '').localeCompare(String(b[c] ?? '')); if (x) return x * d; } return 0; });
      if (g.limit != null) l = l.slice(offset, offset + g.limit);
      return svar(JSON.parse(JSON.stringify(l)));
    }
    if (method === 'POST') {
      const nyjar = (Array.isArray(body) ? body : [body]).map((b) => ({ id: ++nid, created_at: new Date().toISOString(), afturkallad_at: null, ...b }));
      rows.push(...nyjar);
      return svar(JSON.parse(JSON.stringify(nyjar)), 201);
    }
    if (method === 'PATCH') {
      const l = hit();
      l.forEach((r) => Object.assign(r, JSON.parse(JSON.stringify(body))));
      return svar(JSON.parse(JSON.stringify(l)));
    }
    throw new Error('óþekkt aðferð ' + method);
  };
  return { db, kall };
}

function kallari(F, headers = INN()) {
  const ut = (r) => ({ status: r.statusCode, d: r.body ? JSON.parse(r.body) : null });
  return {
    post: (b, h = headers) => F.handler({ httpMethod: 'POST', queryStringParameters: {}, headers: h, body: JSON.stringify(b) }).then(ut),
    get: (q, h = headers) => F.handler({ httpMethod: 'GET', queryStringParameters: q || {}, headers: h }).then(ut),
  };
}

module.exports = { heimur, kallari, INN };
