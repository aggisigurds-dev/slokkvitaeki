#!/usr/bin/env node
// Keyrir Slökkvitæki-appið í hausalausum vafra og stýrir því skref fyrir skref. ÖLL SKRIF ERU STÖÐVUÐ
// (POST/PATCH/PUT/DELETE á Supabase, Storage og /api/ — Netlify-föll fyrir teikningalestur undanskilin),
// svo keyrslan breytir engum gögnum. Sjá SKILL.md í sömu möppu.
//
//   HUB_USER='<kaka>' NODE_PATH=/opt/node22/lib/node_modules node .claude/skills/run-slokkvitaeki/driver.cjs [valkostir] [skref…]
//
// Valkostir:  --stadbundid       index.html og js/ úr vinnutrénu (óbirt breyting), annað af lifandi síðu
//             --breidd 390       gluggabreidd (sjálfgefið 1600), --haed 1000
//             --ut <mappa>       hvert myndirnar fara (sjálfgefið $RUN_UT eða /tmp/slokk-run)
// Skref (keyrð í röð):
//             --syn <nafn>       App.switchView('<nafn>') — t.d. sala, counter, companies, brunakerfi, hreyfingarlisti
//             --js "<kóði>"      keyrt í síðunni (async leyft, `return` skilar gildi sem prentast sem JSON)
//             --smella "<css>"   --fylla "<css>=<texti>"   --bida <ms>
//             --draga "x1,y1,x2,y2"  raunverulegur músardráttur (sleðar, færsla) í 12 skrefum
//             --bida-eftir "<js-segð>"  bíður (mest 120 s) þar til segðin er sönn — nota frekar en --bida
//             --mynd <nafn.png>  skjámynd af glugganum
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');

const SITE = 'https://slokkvitaeki.netlify.app';
const REPO = path.resolve(__dirname, '../../..');
const a = process.argv.slice(2);
const opt = { stadbundid: false, breidd: 1600, haed: 1000, ut: process.env.RUN_UT || '/tmp/slokk-run' };
const skref = [];
for (let i = 0; i < a.length; i++) {
  const k = a[i];
  if (k === '--stadbundid') opt.stadbundid = true;
  else if (k === '--breidd') opt.breidd = +a[++i];
  else if (k === '--haed') opt.haed = +a[++i];
  else if (k === '--ut') opt.ut = a[++i];
  else if (['--syn', '--js', '--smella', '--fylla', '--draga', '--bida', '--bida-eftir', '--mynd'].includes(k)) skref.push([k.slice(2), a[++i]]);
  else { console.error('Óþekktur valkostur: ' + k); process.exit(2); }
}
if (!process.env.HUB_USER) { console.error('HUB_USER vantar — myntaðu köku: select kaka from innri.lotu_koku(10, 1);'); process.exit(2); }
fs.mkdirSync(opt.ut, { recursive: true });

// Aðeins STABLE föll í grunninum (geta ekki skrifað). Önnur RPC teljast skrif: app_settings_merge kallar appið við
// ræsingu, og thjonusta_setja, merge_customers og next_reikningur_num breyta gögnum (17.12.2026).
const LESFOLL = ['audit_settings_endurgera', 'audkenni_afleidingar', 'kerfis_heilsa', 'tv_postar_list'];
function erSkrif(req) {
  const m = req.method(), u = req.url();
  if (['GET', 'HEAD', 'OPTIONS'].includes(m)) return false;
  const rpc = u.match(/supabase\.co\/rest\/v1\/rpc\/([a-z0-9_]+)/);
  if (rpc) return !LESFOLL.includes(rpc[1]);
  if (/supabase\.co\//.test(u)) return true;                              // rest + storage
  if (/netlify\.app\/(api|\.netlify\/functions)\//.test(u)) return !/teikn-|bygging-uppl|hus-upplysingar/.test(u);
  if (/\.vercel\.app\//.test(u)) return true;                             // Kjarni (TurboPaint)
  return false;
}
function tegund(p) { return p.endsWith('.js') ? 'application/javascript' : p.endsWith('.css') ? 'text/css' : p.endsWith('.json') ? 'application/json' : 'text/html'; }

(async () => {
  // Gámurinn á fastan Chromium og proxy; á Windows-vélunum notar Playwright sinn eigin og engan proxy.
  const kostir = {};
  if (fs.existsSync('/opt/pw-browsers/chromium')) kostir.executablePath = '/opt/pw-browsers/chromium';
  if (process.env.HTTPS_PROXY) kostir.proxy = { server: process.env.HTTPS_PROXY };
  const browser = await chromium.launch(kostir);
  const context = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: opt.breidd, height: opt.haed } });
  const stodvad = [], villur = [];
  await context.route('**/*', async (route) => {
    const req = route.request(), u = new URL(req.url());
    if (erSkrif(req)) { stodvad.push(req.method() + ' ' + (u.host + u.pathname).slice(0, 120)); return route.fulfill({ status: 403, contentType: 'application/json', body: '{"message":"skrif stöðvuð (prófun)"}' }); }
    if (opt.stadbundid && u.host === 'slokkvitaeki.netlify.app' && req.method() === 'GET') {
      const p = u.pathname === '/' ? '/index.html' : u.pathname, f = path.join(REPO, decodeURIComponent(p));
      if ((p === '/index.html' || /^\/(js|css)\//.test(p)) && fs.existsSync(f) && fs.statSync(f).isFile())
        return route.fulfill({ status: 200, contentType: tegund(p) + '; charset=utf-8', body: fs.readFileSync(f) });
    }
    for (let i = 0; i < 3; i++) {   // Node sækir allt — vafrinn beint um proxy-inn fær ERR_TOO_MANY_RETRIES / RST
      try { const r = await route.fetch({ timeout: 90000 }); return route.fulfill({ response: r }); }
      catch (e) { if (i === 2) return route.abort(); }
    }
  });
  await context.addCookies([{ name: 'hub_user', value: process.env.HUB_USER, domain: 'slokkvitaeki.netlify.app', path: '/', sameSite: 'Lax' }]);
  const page = await context.newPage();
  page.on('pageerror', (e) => villur.push(e.message.slice(0, 160)));
  await page.goto(SITE + '/', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => window.App && window.DB && window.Companies && (Companies.list || []).length > 100, null, { timeout: 180000 });
  try { await page.mouse.click(5, 5); } catch (_) {}   // ræsihulan (.boot-veil) víkur eftir fyrsta smell
  const build = await page.evaluate(() => fetch('/build.json').then((r) => r.json()).catch(() => null));
  console.log('▶ ' + (opt.stadbundid ? 'staðbundið (vinnutréð)' : 'lifandi') + ' · build ' + (build ? build.commit : '?') + ' · ' + opt.breidd + 'x' + opt.haed);

  for (const [teg, gildi] of skref) {
    if (teg === 'syn') { await page.evaluate((v) => App.switchView(v), gildi); await page.waitForTimeout(4000); console.log('◦ sýn ' + gildi); }
    else if (teg === 'js') { const r = await page.evaluate(`(async () => { ${gildi} })()`).catch((e) => ({ villa: e.message })); console.log('◦ js → ' + JSON.stringify(r)); }
    else if (teg === 'smella') { await page.click(gildi, { timeout: 15000 }); await page.waitForTimeout(800); console.log('◦ smellt ' + gildi); }
    else if (teg === 'fylla') { const i = gildi.indexOf('='); await page.fill(gildi.slice(0, i), gildi.slice(i + 1)); await page.waitForTimeout(800); console.log('◦ fyllt ' + gildi.slice(0, i)); }
    else if (teg === 'draga') {
      const [x1, y1, x2, y2] = gildi.split(',').map(Number);
      await page.mouse.move(x1, y1); await page.mouse.down();
      for (let s = 1; s <= 12; s++) { await page.mouse.move(x1 + (x2 - x1) * s / 12, y1 + (y2 - y1) * s / 12); await page.waitForTimeout(40); }
      await page.mouse.up(); await page.waitForTimeout(600); console.log('◦ dregið ' + gildi);
    }
    else if (teg === 'bida') { await page.waitForTimeout(+gildi); }
    else if (teg === 'bida-eftir') { const t0 = Date.now(); const ok = await page.waitForFunction(gildi, null, { timeout: 120000, polling: 500 }).then(() => true, () => false); console.log('◦ beðið ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s → ' + (ok ? 'satt' : 'RUNNIÐ ÚT (120 s)')); }
    else if (teg === 'mynd') { const f = path.join(opt.ut, gildi); await page.screenshot({ path: f }); console.log('◦ mynd ' + f); }
  }
  console.log('■ stöðvuð skrif: ' + stodvad.length + (stodvad.length ? ' — ' + stodvad.slice(0, 6).join(' | ') : ''));
  console.log('■ JS-villur á síðu: ' + (villur.length ? villur.slice(0, 5).join(' | ') : 'engar'));
  await browser.close();
})().catch((e) => { console.error('VILLA ' + e.message); process.exit(1); });
