#!/usr/bin/env node
/* teikningar-a-supabase.cjs — öll blöð sem hæðir staðanna nota eiga eintak í okkar geymslu (Agnar 24.12.2026: „ég vil bara að
 * teikningar séu geymdar á Supabase").
 *
 * Les slóðirnar úr teikning_bord og ber þær við turbopaint/teikn-spegill/. Það sem vantar er sótt í safnið og geymt undir sama lykli
 * og teikn-pdf / teikn-mynd / Kjarni fetch-plan lesa (netlify/functions/_teikn-spegill.cjs). Engu er breytt í teikning_bord og ekkert
 * er yfirskrifað. Blað skjalasafns Reykjavíkur á tvö eintök: frumritið (PDF/TIF) og 6006 px JPEG-ið sem merkin eru vistuð í.
 *
 *   node tools/teikningar-a-supabase.cjs            # telur: hvað er komið, hvað vantar (útgangskóði 1 ef eitthvað vantar)
 *   node tools/teikningar-a-supabase.cjs --saekja   # sækir það sem vantar (þjónustulykill úr umhverfi eða luna-bridge/.env)
 *   … --hamark 50   --hysill skjalasafn.reykjavik.is   --mest 55   (hámark sekúndna; keyrðu aftur þar til ekkert vantar)
 * Hafnarfjörður svarar aðeins íslenskri tengingu: keyrðu þetta á skrifstofunni eða heimatölvunni.
 */
'use strict';
const fs = require('node:fs'), path = require('node:path');
const S = require('../netlify/functions/_teikn-spegill.cjs');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : (process.argv[i + 1] || true); };
const saekja = process.argv.includes('--saekja'), hamark = Number(arg('hamark', 1e9)), mest = Number(arg('mest', 1e9)) * 1000, adeins = arg('hysill', '');
const cfg = fs.readFileSync(path.join(__dirname, '..', 'js', 'config.js'), 'utf8');
const ANON = (cfg.match(/SUPABASE_KEY\s*=\s*["']([^"']+)/) || [])[1];
if (saekja && !process.env.SUPABASE_SERVICE_ROLE_KEY) {
  for (const p of [process.env.LUNA_BRIDGE, path.join(require('node:os').homedir(), 'luna-bridge')].filter(Boolean)) {
    try { const m = /^\s*SUPABASE_SERVICE_ROLE_KEY\s*=\s*"?([^"\r\n]+)"?/m.exec(fs.readFileSync(path.join(p, '.env'), 'utf8')); if (m) { process.env.SUPABASE_SERVICE_ROLE_KEY = m[1].trim(); break; } } catch (_) {}
  }
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) { console.error('Vantar SUPABASE_SERVICE_ROLE_KEY.'); process.exit(2); }
}
const UA = { 'User-Agent': 'Slokkvitaeki-Teikning/1.0' };
const bida = (ms) => new Promise((r) => setTimeout(r, ms));
const FETCH_PLAN = process.env.KJARNI_FETCH_PLAN || 'https://slokkvitaeki.vercel.app/api/turbopaint/fetch-plan';

async function bord() {
  const ut = [];
  for (let i = 0; ; i += 200) {
    const r = await fetch(S.GEYMSLA + '/rest/v1/teikning_bord?select=company_id,image_url,haedir&order=company_id&limit=200&offset=' + i, { headers: { apikey: ANON, Authorization: 'Bearer ' + ANON } });
    if (!r.ok) throw new Error('teikning_bord svaraði ' + r.status);
    const d = await r.json(); ut.push(...d); if (d.length < 200) return ut;
  }
}
// '/.netlify/functions/teikn-mynd?url=…' → slóð blaðsins; eigin geymsla telst komin
function blad(url) {
  try { const u = new URL(url, 'https://x.invalid'), f = u.searchParams.get('url'); const s = new URL(f || u.href); return s.protocol === 'https:' && !/\.supabase\.co$/.test(s.hostname) && s.hostname !== 'x.invalid' ? s.href : null; } catch (_) { return null; }
}
async function til(lykill) {
  for (let i = 0; i < 4; i++) { const r = await fetch(S.lykilSlod(lykill), { method: 'HEAD', signal: AbortSignal.timeout(12000) }).catch(() => null); if (r && r.status < 500) return r.status === 200; await bida(500 * (i + 1)); }
  throw new Error('geymslan svaraði ekki');
}
async function frumrit(slod) {
  if (!/\.info$/i.test(new URL(slod).pathname)) return fetch(slod, { headers: UA, signal: AbortSignal.timeout(90000) });
  const u = new URL(slod), b = await fetch(u.origin + '/fotoweb/services/renditions', { method: 'POST', signal: AbortSignal.timeout(20000),
    headers: { ...UA, 'content-type': 'application/vnd.fotoware.rendition-request+json', accept: 'application/vnd.fotoware.rendition-response+json' }, body: JSON.stringify({ href: u.pathname + '/__renditions/ORIGINAL' }) });
  let s = b.headers.get('location'); if (!s) s = ((await b.json().catch(() => null)) || {}).href; if (!s) throw new Error('safnið gaf enga slóð (' + b.status + ')');
  for (let i = 0; i < 15; i++) { if (i) await bida(1000); const r = await fetch(new URL(s, u.origin), { headers: UA, signal: AbortSignal.timeout(90000) }); if (r.status === 200 && !/html|json/i.test(r.headers.get('content-type') || '')) return r; try { await r.body.cancel(); } catch (_) {} if (r.status >= 400 && r.status !== 404) throw new Error('safnið svaraði ' + r.status); }
  throw new Error('ekki tilbúið í tæka tíð');
}
async function lidir(n, listi, fall) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < listi.length) await fall(listi[i++]); })); }

(async () => {
  const t0 = Date.now(), blod = new Map();
  for (const r of await bord()) for (const h of (Array.isArray(r.haedir) && r.haedir.length ? r.haedir : [{ image_url: r.image_url }])) {
    const s = blad(h && h.image_url); if (!s || (adeins && new URL(s).hostname !== adeins)) continue;
    if (!blod.has(s)) blod.set(s, new Set()); blod.get(s).add(r.company_id);
  }
  const verk = []; for (const s of blod.keys()) { verk.push({ s, l: S.spegilLykill(s), teg: 'frumrit' }); if (/\.info$/i.test(new URL(s).pathname)) verk.push({ s, l: S.myndLykill(s), teg: 'mynd' }); }
  const vantar = []; await lidir(12, verk, async (v) => { if (!(await til(v.l))) vantar.push(v); });
  const tala = {}; for (const v of verk) { const k = new URL(v.s).hostname + ' ' + v.teg; tala[k] = tala[k] || { alls: 0, vantar: 0 }; tala[k].alls++; if (vantar.includes(v)) tala[k].vantar++; }
  console.table(tala); console.log(blod.size + ' blöð, ' + verk.length + ' eintök, ' + vantar.length + ' vantar');
  if (!saekja) process.exit(vantar.length ? 1 : 0);
  let ok = 0, mb = 0; const brast = {};
  await lidir(5, vantar.slice(0, hamark), async (v) => {
    if (Date.now() - t0 > mest) return;
    try {
      const r = v.teg === 'mynd' ? await fetch(FETCH_PLAN + '?prefer=image&url=' + encodeURIComponent(v.s), { signal: AbortSignal.timeout(90000) }) : await frumrit(v.s);
      if (!r.ok) throw new Error('svar ' + r.status);
      const b = Buffer.from(await r.arrayBuffer()), lengd = r.headers.get('content-encoding') ? 0 : Number(r.headers.get('content-length') || 0);
      const teg = S.heilt(b, lengd || b.length); if (!teg) throw new Error('ekki heilt skjal (' + (r.headers.get('content-type') || '?').slice(0, 30) + ', ' + b.length + ' b)');
      if (v.teg === 'mynd' && (teg !== 'image/jpeg' || (r.headers.get('x-plan-val') || '0') !== '0')) throw new Error('safnið gaf ekki stóru myndina (' + teg + ')');
      if (!(await S.vista(v.l, b, lengd || b.length))) throw new Error('geymslan tók ekki við');
      ok++; mb += b.length / 1048576;
    } catch (e) { const k = new URL(v.s).hostname + ': ' + String(e.message).slice(0, 70); (brast[k] = brast[k] || []).push([...blod.get(v.s)][0]); }
  });
  console.log('geymt núna: ' + ok + ' (' + mb.toFixed(0) + ' MB) á ' + Math.round((Date.now() - t0) / 1000) + ' s · eftir: ' + (vantar.length - ok));
  for (const [k, c] of Object.entries(brast)) console.log('  ✗ ' + c.length + '× ' + k + ' — staðir ' + [...new Set(c)].slice(0, 8).join(','));
  process.exit(vantar.length - ok ? 1 : 0);
})().catch((e) => { console.error(e.message); process.exit(2); });
