#!/usr/bin/env node
/* teikningar-myndir.cjs — myndin sem teikningaglugginn sýnir og smámynd hverrar hæðar eiga að liggja tilbúnar á Supabase
 * (Agnar 28.12.2026: „vistaðu þetta á Supabase, hættu að láta mig alltaf sækja upp á nýtt").
 *
 * Hrein PDF (Hafnarfjörður, Kópavogur, Garðabær …) teiknaði vafrinn við fyrstu opnun á hverju blaði, 5–15 s. Hér er það gert fyrir fram með
 * SAMA kóða og glugginn notar (435 TeiknGaedi.rasterPdf, 6000 px, JPEG 0,92) svo merki og skurðir passi upp á díl. Smámyndaslóðin er 555.
 * Ekkert er yfirskrifað (x-upsert: false) og engu breytt í teikning_bord. Frumritin sjálf: tools/teikningar-a-supabase.cjs.
 *
 *   node tools/teikningar-myndir.cjs                      # telur hvað vantar (útgangskóði 1 ef eitthvað vantar)
 *   HUB_USER=<kaka> node tools/teikningar-myndir.cjs --vista [--hamark 20] [--mest 540] [--samhlida 3] [--stadur 449]
 */
'use strict';
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : Number(process.argv[i + 1]); };
const VISTA = process.argv.includes('--vista'), HAMARK = arg('hamark', 1e9), MEST = arg('mest', 540) * 1000, SAMHL = arg('samhlida', 3), STADUR = arg('stadur', 0);
const ROT = path.join(__dirname, '..'), SITE = 'https://slokkvitaeki.netlify.app';
const cfg = fs.readFileSync(path.join(ROT, 'js', 'config.js'), 'utf8');
const KEY = (cfg.match(/SUPABASE_KEY\s*=\s*["']([^"']+)/) || [])[1], SB = 'https://osfdzskyvisifcwyjkuk.supabase.co';
const les = (p) => SB + '/storage/v1/object/public/turbopaint/' + p;
const S = require('../netlify/functions/_teikn-spegill.cjs');

// slóðareglur gluggans lesnar úr plástrunum sjálfum, svo þær geti ekki rekið í sundur
function regla(skra, fra, til, nafn, auka) {
  const k = fs.readFileSync(path.join(ROT, 'js/patches', skra), 'utf8').replace(/\r\n/g, '\n'), a = k.indexOf(fra), b = k.indexOf(til, a);
  if (a < 0 || b < 0) throw new Error('fann ekki ' + nafn + ' í ' + skra);
  return new Function('window', 'location', auka + k.slice(a, b) + '\nreturn ' + nafn + ';')({ SUPABASE_URL: SB }, { href: SITE + '/' });
}
const thumbPath = regla('555-teikn-thumb.js', '  function hreinsaNafn(', '  var lesUrl', 'thumbPath', "var PREFIX='teikn-thumb/',HLID=480;");
const myndPath = regla('435-teikning-gaedi.js', '  function geymslaSlod(', '  const geymslaUrl', 'geymslaSlod', 'const PDF_HLID=6000;');
const erPdf = regla('435-teikning-gaedi.js', '  function erHreintPdf(', '  // 02.11.2026', 'erHreintPdf', '');

async function lidir(n, l, f) { let i = 0; await Promise.all(Array.from({ length: n }, async (_, k) => { while (i < l.length) await f(l[i++], k); })); }
async function til(p) {
  for (let i = 0; i < 4; i++) { const r = await fetch(les(p), { method: 'HEAD', signal: AbortSignal.timeout(12000) }).catch(() => null); if (r && r.status < 500) return r.ok; await new Promise((x) => setTimeout(x, 500 * (i + 1))); }
  throw new Error('geymslan svaraði ekki');
}

(async () => {
  const t0 = Date.now(), blod = new Map();
  for (let i = 0; ; i += 200) {
    const r = await fetch(SB + '/rest/v1/teikning_bord?select=company_id,haedir&order=company_id&limit=200&offset=' + i, { headers: { apikey: KEY, Authorization: 'Bearer ' + KEY } });
    if (!r.ok) throw new Error('teikning_bord svaraði ' + r.status);
    const d = await r.json();
    for (const b of d) for (const h of b.haedir || []) {
      if (!h || !h.image_url || (STADUR && b.company_id !== STADUR)) continue;
      const tp = thumbPath(h); if (!tp) continue;
      if (!blod.has(h.image_url)) blod.set(h.image_url, { url: h.image_url, cid: b.company_id, thumb: new Map() });
      blod.get(h.image_url).thumb.set(tp, { frum: h.frum || null, sk: h.skurdur || null });
    }
    if (d.length < 200) break;
  }
  const listi = [...blod.values()]; let nT = 0, vT = 0, nM = 0, vM = 0;
  await lidir(16, listi, async (b) => {
    if (erPdf(b.url)) { nM++; b.mynd = myndPath(b.url); b.vantarMynd = !(await til(b.mynd)); if (b.vantarMynd) vM++; b.src = les(b.mynd); }
    else if (/teikn-mynd/.test(b.url)) b.src = les(S.myndLykill(new URL(b.url, SITE).searchParams.get('url')));
    else b.src = new URL(b.url, SITE).href;
    for (const p of [...b.thumb.keys()]) { nT++; if (await til(p)) b.thumb.delete(p); else vT++; }
  });
  console.log('myndir úr PDF: ' + nM + ', vantar ' + vM + ' · smámyndir: ' + nT + ', vantar ' + vT + ' (' + Math.round((Date.now() - t0) / 1000) + ' s)');
  const verk = listi.filter((b) => b.vantarMynd || b.thumb.size).sort((a, b) => (b.vantarMynd ? 1 : 0) - (a.vantarMynd ? 1 : 0)).slice(0, HAMARK);
  if (!VISTA) process.exit(verk.length ? 1 : 0);
  if (!process.env.HUB_USER) throw new Error('Vantar HUB_USER (kaka lotunnar)');
  let pw; try { pw = require('playwright'); } catch (_) { pw = require(path.join(os.homedir(), 'luna-bridge/node_modules/playwright')); }
  const opna = async () => {
    const v = await pw.chromium.launch({ headless: true, channel: 'chrome' }), cx = await v.newContext();
    await cx.addCookies([{ name: 'hub_user', value: process.env.HUB_USER, domain: 'slokkvitaeki.netlify.app', path: '/', sameSite: 'Lax' }]);
    const s = await cx.newPage(); await s.goto(SITE + '/build.json');
    await s.evaluate(([u, k]) => { window.SUPABASE_URL = u; window.SUPABASE_KEY = k; }, [SB, KEY]);
    await s.addScriptTag({ content: fs.readFileSync(path.join(ROT, 'js/patches/435-teikning-gaedi.js'), 'utf8') });
    return { v, s };
  };
  const vafrar = await Promise.all(Array.from({ length: Math.min(SAMHL, verk.length || 1) }, opna));
  // 28.12.2026: eitt nethik og öll köllin biðu endalaust (keyrslan stóð í 8 mín. á 0 % vinnslu). Hvert blað fær tímamörk, nýjan vafra og eina endurtekningu.
  const BLAD_MS = 120000;
  async function medMorkum(k, f) {
    let t; const bid = new Promise((_, h) => { t = setTimeout(() => h(new Error('TIMAMORK')), BLAD_MS); });
    try { return await Promise.race([f(vafrar[k].s), bid]); } finally { clearTimeout(t); }
  }
  async function endurraesa(k) { const g = vafrar[k]; await Promise.race([g.v.close().catch(() => 0), new Promise((x) => setTimeout(x, 8000))]); vafrar[k] = await opna(); }
  let m = 0, sm = 0, bunir = 0; const brast = [];
  await lidir(vafrar.length, verk, async (b, k) => {
    if (Date.now() - t0 > MEST) return;
    for (let tilraun = 1; tilraun <= 2; tilraun++) try {
      const r = await medMorkum(k, (sida) => sida.evaluate(async ({ url, src, mynd, thumb }) => {
        const jpg = (c, q) => new Promise((o) => c.toBlob(o, 'image/jpeg', q));
        const upp = async (p, b) => {
          const r = await fetch(SUPABASE_URL + '/storage/v1/object/turbopaint/' + p, { method: 'POST', headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY, 'Content-Type': 'image/jpeg', 'x-upsert': 'false' }, body: b });
          if (r.ok) return 1; const t = await r.text(); if (/Duplicate|already exists/i.test(t)) return 0; throw new Error('upphleðsla ' + r.status + ' ' + t.slice(0, 80));
        };
        let img, m = 0, sm = 0;
        if (mynd) {
          img = await TeiknGaedi.rasterPdf(TeiknGaedi.pdfSlodUrMynd(url), 6000, null, null, parseInt(new URL(url, location.href).searchParams.get('sida'), 10) || 1);
          const bl = await jpg(img, 0.92); if (!bl || bl.size < 20000) throw new Error('auð mynd');
          m = await upp(mynd, bl);
        } else {
          const r = await fetch(src); if (!r.ok) throw new Error('mynd ' + r.status);
          img = await createImageBitmap(await r.blob());
        }
        const nb = img.width, nh = img.height;
        for (const [p, h] of thumb) {   // sama skurðarreikningur og 555 teiknaNidur
          const f = h.frum && h.frum.b > 0 ? nb / h.frum.b : 1, sk = h.sk && h.sk.w > 8 && h.sk.h > 8 ? h.sk : { x: 0, y: 0, w: nb / f, h: nh / f };
          const sx = Math.max(0, Math.min(nb - 2, sk.x * f)), sy = Math.max(0, Math.min(nh - 2, sk.y * f)), sw = Math.max(1, Math.min(nb - sx, sk.w * f)), sh = Math.max(1, Math.min(nh - sy, sk.h * f));
          const s = Math.min(1, 480 / Math.max(sw, sh)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(sw * s)); c.height = Math.max(1, Math.round(sh * s));
          const lit = await createImageBitmap(img, Math.round(sx), Math.round(sy), Math.max(1, Math.floor(sw)), Math.max(1, Math.floor(sh)), { resizeWidth: c.width, resizeHeight: c.height, resizeQuality: 'high' });
          const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(lit, 0, 0); lit.close();
          sm += await upp(p, await jpg(c, 0.8));
        }
        if (img.close) img.close(); else { img.width = 0; img.height = 0; }
        return { m, sm };
      }, { url: b.url, src: b.src, mynd: b.vantarMynd ? b.mynd : '', thumb: [...b.thumb] }));
      m += r.m; sm += r.sm; bunir++;
      if (bunir % 50 === 0) console.log('  ' + bunir + '/' + verk.length + ' blöð · ' + Math.round((Date.now() - t0) / 1000) + ' s');
      return;
    } catch (e) {
      if (/TIMAMORK|Failed to fetch|crash|closed/i.test(e.message)) { await endurraesa(k); if (tilraun === 1) continue; }
      brast.push(b.cid + ' ' + (b.mynd || b.src).split('/').slice(-2).join('/') + ': ' + String(e.message).replace(/\s+/g, ' ').slice(0, 130)); return;
    }
  });
  await Promise.all(vafrar.map((x) => x.v.close()));
  console.log('vistað: ' + m + ' myndir, ' + sm + ' smámyndir · blöð eftir ' + (verk.length - bunir) + ' · ' + Math.round((Date.now() - t0) / 1000) + ' s');
  for (const x of brast.slice(0, 40)) console.log('  ✗ staður ' + x);
  process.exit(verk.length - bunir ? 1 : 0);
})().catch((e) => { console.error(e.message); process.exit(2); });
