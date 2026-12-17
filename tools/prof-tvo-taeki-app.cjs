#!/usr/bin/env node
/* prof-tvo-taeki-app.cjs — raunpróf í vafra á Slökkvitæki-appinu: vistast það sem maður gerir og fylgir það milli tveggja tækja?
 * (verk 840ed3ce, 17.12.2026.) Tvö aðskilin vafrasamhengi (tölva og sími, hvort með sitt tóma localStorage) gegn lifandi appinu.
 *
 *   HUB_USER=<kaka lotunnar> NODE_PATH=../luna-bridge/node_modules node tools/prof-tvo-taeki-app.cjs [https://slokkvitaeki.netlify.app]
 *   --stadbundid   index.html, js/ og css/ úr vinnutrénu (óbirt breyting) í stað lifandi skráa
 *
 * ENGIN skrif fara til gagnagrunnsins: app_settings er HERMT í minni (RPC app_settings_merge sameinast í minniseintak og GET á röðina
 * skilar því), öll önnur skrif eru stöðvuð. Lestur fer um lifandi grunn — þrjár ræsingar. Prófar: vaktlista aðstoðarmanns (238):
 * punktur skráður í tölvu sést í síma, eyðing í síma sést í nýrri tölvu. Prófið FELLUR á kóða sem geymir aðeins í localStorage.
 * Bætið nýjum liðum við SKREF neðst þegar nýr staður fær samstillingu.
 */
'use strict';
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const SITE = process.argv.find((a) => /^https?:/.test(a)) || 'https://slokkvitaeki.netlify.app';
const STADBUNDID = process.argv.includes('--stadbundid');
const REPO = path.resolve(__dirname, '..');
if (!process.env.HUB_USER) { console.error('HUB_USER vantar (kaka lotunnar, uid 10)'); process.exit(2); }

function deepMerge(a, b) {
  if (b === null || typeof b !== 'object' || Array.isArray(b)) return b;
  const o = Object.assign({}, a && typeof a === 'object' && !Array.isArray(a) ? a : {});
  for (const k of Object.keys(b)) o[k] = deepMerge(o[k], b[k]);
  return o;
}
let srv = null;   // eintak okkar af app_settings.settings — sótt einu sinni af lifandi grunni, aldrei skrifað til baka
const tegund = (p) => (p.endsWith('.js') ? 'application/javascript' : p.endsWith('.css') ? 'text/css' : p.endsWith('.json') ? 'application/json' : 'text/html');
const LESFOLL = ['audit_settings_endurgera', 'audkenni_afleidingar', 'kerfis_heilsa', 'tv_postar_list'];
const erSkrif = (m, u) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(m)) return false;
  const rpc = u.match(/supabase\.co\/rest\/v1\/rpc\/([a-z0-9_]+)/);
  if (rpc) return !LESFOLL.includes(rpc[1]);
  return /supabase\.co\/|netlify\.app\/(api|\.netlify\/functions)\/|\.vercel\.app\//.test(u);
};
async function taeki(browser, simi) {
  const ctx = await browser.newContext(simi ? { viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2.6 } : { viewport: { width: 1280, height: 900 } });
  await ctx.addCookies([{ name: 'hub_user', value: process.env.HUB_USER, domain: new URL(SITE).hostname, path: '/', secure: true, sameSite: 'Lax' }]);
  await ctx.addInitScript(() => {
    try { Navigator.prototype.sendBeacon = function () { return true; }; } catch (_) {}
    const f = window.fetch; window.fetch = function (u, o) { return (o && o.keepalive) ? Promise.resolve(new Response('lokað', { status: 403 })) : f.apply(this, arguments); };
    try { ['_pricelist66Seeded', '_pricelist66IconsV8', '_auxProductsSeededV1'].forEach((k) => localStorage.setItem(k, 'prof')); } catch (_) {}   // tæki sem hefur opnað appið áður
  });
  await ctx.route('**/*', async (route) => {
    const r = route.request(), u = r.url(), m = r.method();
    if (m === 'POST' && /rest\/v1\/rpc\/app_settings_merge/.test(u)) {
      srv = deepMerge(srv || {}, (JSON.parse(r.postData() || '{}').p_patch) || {});
      return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: 'null' });
    }
    if (m === 'GET' && /rest\/v1\/app_settings\?select=settings&id=eq\.1$/.test(u)) {
      if (!srv) { const x = await route.fetch(); try { srv = ((await x.json())[0] || {}).settings || {}; } catch (_) { srv = {}; } }
      return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify([{ settings: srv }]) });
    }
    if (erSkrif(m, u)) return route.fulfill({ status: 403, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"message":"skrif stöðvuð (prófun)"}' });
    if (STADBUNDID && new URL(u).host === new URL(SITE).host && m === 'GET') {
      const p = new URL(u).pathname === '/' ? '/index.html' : new URL(u).pathname, f = path.join(REPO, decodeURIComponent(p));
      if ((p === '/index.html' || /^\/(js|css)\//.test(p)) && fs.existsSync(f) && fs.statSync(f).isFile()) return route.fulfill({ status: 200, contentType: tegund(p) + '; charset=utf-8', body: fs.readFileSync(f) });
    }
    return route.continue();
  });
  const page = await ctx.newPage();
  await page.goto(SITE + '/', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => window.App && window.AppSettings && AppSettings.isLoaded() && document.getElementById('_ad-aibtn'), null, { timeout: 150000 });
  await page.mouse.click(5, 5).catch(() => {});
  await page.waitForTimeout(1500);
  return { page, ctx };
}
let fallid = 0;
const athuga = (t, ok, meira) => { if (!ok) fallid++; console.log((ok ? '  ✓ ' : '  ✗ ') + t + (ok || meira === undefined ? '' : '   ← ' + meira)); };
const opnaSpjald = async (p) => { await p.evaluate(() => document.getElementById('_ad-aibtn').click()); await p.waitForSelector('#_ad-panel', { timeout: 10000 }); await p.waitForTimeout(400); };
const radir = (p) => p.evaluate(() => [...document.querySelectorAll('#_ad-panel .ad-row .ad-title')].map((x) => x.textContent.trim()));
const NAFN = 'Prófpunktur milli tækja ' + Date.now();

(async () => {
  const browser = await chromium.launch();
  console.log('Vaktlisti aðstoðarmanns (238)');
  const A = await taeki(browser, false);
  await opnaSpjald(A.page);
  await A.page.click('#_ad-open-form'); await A.page.fill('#_ad-title', NAFN); await A.page.click('#_ad-save'); await A.page.waitForTimeout(1500);
  athuga('punktur skráður í tölvunni sést þar', (await radir(A.page)).includes(NAFN));
  const id = Object.keys((srv && srv.adstod_watchlist) || {}).find((k) => srv.adstod_watchlist[k] && srv.adstod_watchlist[k].title === NAFN);
  athuga('hann fór á þjóninn', !!id);
  await A.ctx.close();
  const B = await taeki(browser, true);
  await opnaSpjald(B.page);
  athuga('og sést í símanum (tómt localStorage)', (await radir(B.page)).includes(NAFN), JSON.stringify(await radir(B.page)).slice(0, 160));
  await B.page.click('#_ad-panel .ad-del'); await B.page.waitForTimeout(1500);
  athuga('eyðing í símanum fór á þjóninn', !!id && srv.adstod_watchlist[id] === null);
  await B.ctx.close();
  const A2 = await taeki(browser, false);
  await opnaSpjald(A2.page);
  athuga('eyddi punkturinn lifnar ekki við í nýrri tölvu', !(await radir(A2.page)).includes(NAFN));
  await A2.ctx.close();
  await browser.close();
  console.log(fallid ? '\n' + fallid + ' FÉLLU' : '\nALLT STÓÐST');
  process.exit(fallid ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
