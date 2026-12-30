'use strict';
// HLEÐSLA VEFSÍÐNA utan appsins: hubbur Brunahólfs, Kjarni og kúnnavefir (verk cc44fd5a). FCP, LCP, hopp (CLS), löng verk,
// JS og heildarflutningur, gagnaköll og köll í kyrrstöðu (polling). AÐEINS LESTUR: skrif svöruð hér og fara aldrei út,
// sendBeacon og keepalive-fetch óvirk (MAELINGAR §17). Ein keyrsla á síðu í einu — ekki keyra samhliða öðrum mælingum.
// Keyrsla: [HUB_USER=<kaka>] [MODE=desktop|phone] [PAGES=nafn,…] [KYRRD=15] [OUT=/slóð] \
//          NODE_PATH=../luna-bridge/node_modules node tools/maelingar/vefir.cjs
// Sími = 412 px, CPU 2×, 10 Mb/s og 60 ms (sama og kaldhledsla.cjs). Kakan fer aðeins á netlify-léni hússins.
//
// Viðmið 16.12.2026 (EIN keyrsla á síðu; tölva / sími, LCP s · CLS · flutningur). Smellsvar (INP) er ekki mælt.
//   hubbur             5,0 / 1,8 · 0,00 / 0,01 · 1,1 MB (index.html 525 KB); tölvutalan er fyrsta, kalda opnunin
//   vefur-bh           2,1 / 1,4 · 0,01 / 0,00 · 15 MB, þar af myndbandið img/hetja-eldur.mp4 14,4 MB, líka í síma
//   vefverslun         2,6 / 7,1 · 0,05 / 0,06 · 1,3 / 0,6 MB
//   gatt               1,5 / 1,6 · 0 / 0      · 0,5 MB
//   kjarni             1,3 / 0,9 · 0,03 / 0   · 0,6 MB
//   kjarni-stjornstod  1,4 / 1,7 · 0,02 / 0   · 1,6 MB
//   3dwork             0,4 / 0,6 · 0 / 0      · 0,5 MB
//   Engin síða sendi beiðnir í kyrrstöðu (8–15 s eftir hleðslu).
const fs = require('fs');
const { chromium } = require('playwright');
const MODE = process.env.MODE || 'desktop';
const KYRRD = +(process.env.KYRRD || 15);
const SL = 'https://slokkvitaeki.netlify.app', BH = 'https://brunaholf.netlify.app';
const SIDUR = {
  hubbur: BH + '/',
  'vefur-bh': BH + '/vefur/',
  vefverslun: SL + '/vefverslun/',
  gatt: SL + '/gatt/',
  kjarni: 'https://kjarni.vercel.app/',
  'kjarni-stjornstod': 'https://kjarni.vercel.app/kjarni',
  '3dwork': 'https://kjarni-3dwork.vercel.app/',
};

async function maela(browser, nafn, slod) {
  const simi = MODE === 'phone';
  const ctx = await browser.newContext(simi
    ? { serviceWorkers: 'block', viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2.6, userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-S931B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36' }
    : { serviceWorkers: 'block', viewport: { width: 1600, height: 1000 } });
  if (process.env.HUB_USER) for (const u of [SL, BH]) await ctx.addCookies([{ name: 'hub_user', value: process.env.HUB_USER, domain: new URL(u).hostname, path: '/', secure: true, sameSite: 'Lax' }]);
  await ctx.addInitScript(() => {
    try { Navigator.prototype.sendBeacon = function () { return true; }; } catch (_) {}
    const f = window.fetch; window.fetch = function (u, o) { return (o && o.keepalive) ? Promise.resolve(new Response('lokað')) : f.apply(this, arguments); };
    if (window.top !== window) return;
    const M = window.__v = { lcp: 0, cls: 0, lt: 0 };
    const hlusta = (type, f2) => { try { new PerformanceObserver((l) => l.getEntries().forEach(f2)).observe({ type, buffered: true }); } catch (_) {} };
    hlusta('largest-contentful-paint', (e) => { M.lcp = e.startTime; });
    hlusta('layout-shift', (e) => { if (!e.hadRecentInput) M.cls += e.value; });
    hlusta('longtask', (e) => { M.lt += Math.max(0, e.duration - 50); });
  });
  const skrif = [];
  await ctx.route(/supabase\.co|\/api\/|\/\.netlify\//, (route) => {
    const r = route.request(), m = r.method();
    if (!['GET', 'HEAD', 'OPTIONS'].includes(m)) { skrif.push(m); return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '[]' }); }
    return route.continue();
  });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  if (simi) {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 2 });
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 60, downloadThroughput: 10e6 / 8, uploadThroughput: 5e6 / 8 });
  }
  const bidnir = []; let sidast = Date.now(), iGangi = 0;
  page.on('request', () => { iGangi++; sidast = Date.now(); });
  const lok = async (r) => {
    iGangi = Math.max(0, iGangi - 1); sidast = Date.now();
    if (!/^https?:/.test(r.url())) return;
    let b = 0; try { const s = await r.sizes(); b = s.responseBodySize + s.responseHeadersSize; } catch (_) {}
    bidnir.push({ u: r.url(), teg: r.resourceType(), b, t: Date.now() });
  };
  page.on('requestfinished', lok); page.on('requestfailed', lok);
  let stada = 0;
  const t0 = Date.now();
  try { const res = await page.goto(slod, { waitUntil: 'load', timeout: 60000 }); stada = res ? res.status() : 0; } catch (e) { await ctx.close(); return { nafn, villa: String(e.message).slice(0, 80) }; }
  while (Date.now() - t0 < 45000 && !(iGangi === 0 && Date.now() - sidast > 3000)) await page.waitForTimeout(250);
  const nothaeft = Date.now();
  const m = await page.evaluate(() => Object.assign({}, window.__v, { fcp: (performance.getEntriesByName('first-contentful-paint')[0] || {}).startTime, lend: location.pathname }));
  const fyrir = bidnir.filter((x) => x.t <= nothaeft);
  await page.waitForTimeout(KYRRD * 1000);
  const eftir = bidnir.filter((x) => x.t > nothaeft);
  const cls = await page.evaluate(() => window.__v.cls);
  const kB = (a) => Math.round(a.reduce((s, x) => s + x.b, 0) / 1024);
  const gogn = (a) => a.filter((x) => x.teg === 'fetch' || x.teg === 'xhr');
  await ctx.close();
  return { nafn, mode: MODE, stada, lend: m.lend, fcp: Math.round(m.fcp || 0), lcp: Math.round(m.lcp), cls: +cls.toFixed(3), tbt: Math.round(m.lt),
    beidnir: fyrir.length, kB: kB(fyrir), jsKB: kB(fyrir.filter((x) => x.teg === 'script')), gognN: gogn(fyrir).length, gognKB: kB(gogn(fyrir)),
    kyrrdBeidnir: eftir.length, skrif: skrif.length,
    thyngst: fyrir.slice().sort((a, b) => b.b - a.b).slice(0, 3).map((x) => Math.round(x.b / 1024) + ' kB ' + x.u.split('?')[0].replace(/^https:\/\//, '').slice(0, 90)) };
}

(async () => {
  const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
  const ut = [];
  for (const nafn of (process.env.PAGES || Object.keys(SIDUR).join(',')).split(',')) {
    const r = await maela(browser, nafn, SIDUR[nafn] || nafn);
    ut.push(r); console.log(JSON.stringify(r));
  }
  await browser.close();
  if (process.env.OUT) fs.writeFileSync(process.env.OUT + '/vefir-' + MODE + '.json', JSON.stringify(ut, null, 1));
})().catch((e) => { console.error('MÆLING BRAST', e.message); process.exit(1); });
