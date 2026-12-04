// _sb-preload.cjs — hleðst á undan tóli (`node --require ./tools/_sb-preload.cjs tools/x.cjs`, eða NODE_OPTIONS) og
// lætur hvert fetch-kall á *.supabase.co bera starfsmannatákn í stað anon-lykilsins (04.12.2026).
//
// Tólin (yfir 50 verðir og fleiri) lesa anon-lykilinn úr js/config.js og senda hann sem `Authorization: Bearer`.
// Síðan 23.11.2026 skilar það 401. Í stað þess að breyta hverju tóli er hausnum skipt út hér, á einum stað:
// aðeins þegar tólið sendi enga Authorization eða sendi sama gildi og apikey (þ.e. opinbera lykilinn). Tól sem sendir
// sinn eigin lykil (t.d. SUPABASE_SERVICE_ROLE_KEY) fær að halda honum.
//
// Táknið kemur úr _innskraning.cjs. Sé það ekki þegar í umhverfinu (SB_JWT) er það sótt EINU SINNI, samstillt, og
// sett í process.env svo undirferli erfi það án nýrrar sóknar. Ekkert tákn → ekkert gert, tólið hegðar sér eins og áður.
'use strict';
const path = require('path');
const { execFileSync } = require('child_process');

function lesaToki() {
  if (process.env.SB_JWT) return { bearer: process.env.SB_JWT, apikey: process.env.SB_APIKEY || null };
  if (process.env.SB_INNSKRANING_REYND) return null;
  process.env.SB_INNSKRANING_REYND = '1';
  let t = null;
  try {
    const ut = execFileSync(process.execPath, [path.join(__dirname, '_innskraning.cjs'), '--toki'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 45000, env: Object.assign({}, process.env, { NODE_OPTIONS: '' }) });
    t = JSON.parse(ut || 'null');
  } catch (_) { t = null; }
  if (t && t.villa) { process.stderr.write('⚠ innskráning: ' + t.villa + '\n'); return null; }
  if (!t || !t.bearer) return null;
  process.env.SB_JWT = t.bearer;
  if (t.apikey) process.env.SB_APIKEY = t.apikey;
  process.env.SB_UPPRUNI = t.uppruni || '';
  return t;
}

function setja(t) {
  if (!t || typeof globalThis.fetch !== 'function' || globalThis.fetch.__sbInnskrad) return;
  const upphaflegt = globalThis.fetch;
  const nytt = function (input, init) {
    try {
      const url = typeof input === 'string' ? input : (input && input.url) || String(input);
      if (/^https:\/\/[a-z0-9-]+\.supabase\.co\//i.test(url)) {
        const h = new Headers((init && init.headers) || (input && typeof input === 'object' && input.headers) || undefined);
        const auth = h.get('authorization');
        const apikey = h.get('apikey');
        if (!auth || (apikey && auth === 'Bearer ' + apikey)) {
          h.set('authorization', 'Bearer ' + t.bearer);
          if (t.apikey) h.set('apikey', t.apikey);
          if (typeof input === 'object' && input && typeof input.url === 'string' && !(init && init.headers)) {
            return upphaflegt.call(this, new Request(input, { headers: h }), init);
          }
          return upphaflegt.call(this, input, Object.assign({}, init, { headers: h }));
        }
      }
    } catch (_) { /* aldrei fella kallið út af hausnum */ }
    return upphaflegt.call(this, input, init);
  };
  nytt.__sbInnskrad = true;
  globalThis.fetch = nytt;
}

setja(lesaToki());
module.exports = { setja, lesaToki };
