'use strict';
// KALDHLEÐSLA þriggja leiða (forsíða · fyrirtækjaprófíll · Ársskoðun): tími þar til hægt er að vinna, beiðnir og KB.
// AÐEINS LESTUR: hver gagnabeiðni sem er ekki GET/HEAD/OPTIONS er svöruð hér og fer aldrei út; sendBeacon og
// keepalive-fetch óvirk (MAELINGAR §17). Hver keyrsla: nýtt samhengi = tómt skyndiminni.
// Keyrsla: HUB_USER=<kaka> [MODE=desktop|phone] [STADA=vanur|nytt] [CPU=2] [RUNS=3] [ROUTES=…] [OUT=/slóð] [DIST=<byggð dist/ — óbirt breyting>]
//          Samanburður óbirts og birts: byggja dist/ í báðum trjám (node build-dist.js), keyra til skiptis með DIST=<hvort> — sömu gögn, sama net.
//          NODE_PATH=../luna-bridge/node_modules node tools/maelingar/kaldhledsla.cjs
//
// Viðmið 16.12.2026 (miðgildi 3 keyrslna, vanur vafri, build f408b21) — „nothæf" = hulan lyft og efni leiðarinnar komið:
//   tölva:            forsíða 4,7 s · prófíll 4,3 s · ársskoðun 6,0 s
//   sími (CPU 2×, 10 Mb/s, 60 ms): forsíða 9,9 s · prófíll 10,2 s · ársskoðun 10,6 s   (CPU 4×, ein keyrsla: 17–21 s)
//   JS: 12 beiðnir, 3,0 MB á neti, 11,1 MB óþjappað — sama á öllum leiðum (allt hleðst alltaf).
// Viðmið 17.12.2026 (verk cc44fd5a, lifandi build c39ba97, vanur vafri, skrif stöðvuð; vorur?select=* komið úr 2,9 MB í 104 KB):
//   tölva: forsíða 4,3–6,5 s (REST-köll fram að nothæfu 65–70, 1,5 MB gögn) · prófíll 2,8 s · ársskoðun 5,3 s (113–116 köll, 2,1 MB)
//   sími (CPU 2×): forsíða 13,9–14,4 s — örgjörvabundið (löng verk 7,9 s, skriftutími 4,5 s), ekki netbundið.
//   Eftir b55-hradi (sama aðferð, DIST): ársskoðun 4,3–4,7 s (96–104 köll); forsíða óbreytt innan skekkju (4,3–5,4 s), 55–56 köll.
//   Utan appsins var aðeins vefur-bh/ þungur — 15,4 MB á hverja heimsókn úr síma (14,4 MB myndskeið); hinir ≤ 2,9 s LCP.
//   Þyngstu gögnin: vorur?select=* (2,9 MB, base64-myndir; forsíða og prófíll), app_settings (0,6 MB, tvisvar á prófíl).
const fs = require('fs');
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'https://slokkvitaeki.netlify.app';
const RUNS = +(process.env.RUNS || 3);
const MODE = process.env.MODE || 'phone';
const STADA = process.env.STADA || 'vanur'; // vanur = tæki sem hefur opnað appið áður (sáningarmerkin til), nytt = tómt localStorage
const OUT = process.env.OUT || require('os').tmpdir(); // úttakið geymir slóðir með gögnum — aldrei í repóið
const LEIDIR = {
  forsida: { slod: '/', tilbuid: `(() => { const a = document.querySelector('[id^="view-"].active'); return !!(a && (a.querySelector('button,table,input') || (a.shadowRoot && a.shadowRoot.querySelector('button,table,input')))); })()` },
  profill: { slod: '/#company/192', tilbuid: `!!(window.Companies && Companies.currentId === 192 && document.querySelector('#companies-main .co-banner') && document.querySelector('#companies-main .ut-list, #companies-main .empty-state, #companies-main table.dtbl tbody tr'))` },
  arsskodun: { slod: '/#arsskodun', tilbuid: `document.querySelectorAll('#view-arsskodun tr._ars-row, #view-arsskodun ._ars-card, #view-arsskodun ._arsm-row').length > 5` },
};
const VELAR = {
  desktop: { ctx: { viewport: { width: 1600, height: 1000 } } },
  phone: { ctx: { viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2.6, userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-S931B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36' },
    cpu: +(process.env.CPU || 4), net: { offline: false, latency: 60, downloadThroughput: 10e6 / 8, uploadThroughput: 5e6 / 8 } },
};
const med = (a) => { const s = a.filter((x) => x != null).sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };

async function einKeyrsla(browser, heiti, leid) {
  const V = VELAR[MODE];
  const ctx = await browser.newContext({ ...V.ctx, serviceWorkers: 'block' });
  if (process.env.HUB_USER) await ctx.addCookies([{ name: 'hub_user', value: process.env.HUB_USER, domain: new URL(BASE).hostname, path: '/', secure: true, sameSite: 'Lax' }]);
  await ctx.addInitScript(({ tilbuid, stada }) => {
    if (stada === 'vanur') { try { ['_pricelist66Seeded', '_pricelist66IconsV8', '_auxProductsSeededV1'].forEach((k) => localStorage.setItem(k, 'maeling')); } catch (_) {} }
    try { Navigator.prototype.sendBeacon = function () { return true; }; } catch (_) {}
    const f = window.fetch; window.fetch = function (u, o) { return (o && o.keepalive) ? Promise.resolve(new Response('lokað')) : f.apply(this, arguments); };
    if (window.top !== window) return;
    const M = window.__m = { lt: [], hula: null, tilbuid: null };
    try { new PerformanceObserver((l) => { for (const e of l.getEntries()) M.lt.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true }); } catch (_) {}
    try { performance.setResourceTimingBufferSize(5000); } catch (_) {}
    const prof = new Function('return ' + tilbuid);
    setInterval(() => {
      const t = performance.now();
      if (M.hula == null) { const v = document.getElementById('boot-veil'); if ((v && v.style.opacity === '0') || (!v && window.__hula)) M.hula = t; }
      if (M.tilbuid == null) { try { if (prof()) M.tilbuid = t; } catch (_) {} }
    }, 50);
  }, { tilbuid: leid.tilbuid, stada: STADA });
  const skrif = [], villur = [];
  // aðeins gagnaslóðir gripnar (þar geta skrif orðið); kyrrar skrár fara beina leið svo nethermunin skekkist ekki
  await ctx.route(/supabase\.co|\/api\/|\/\.netlify\//, (route) => {
    const r = route.request(), m = r.method();
    if (m !== 'GET' && m !== 'HEAD' && m !== 'OPTIONS') { skrif.push(m + ' ' + r.url().split('?')[0].replace(/^https:\/\/[^/]+/, '')); return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '[]' }); }
    return route.continue();
  });
  if (process.env.DIST) {   // óbirt breyting á móti birtri: byggð dist/ (node build-dist.js) borin fram í stað lifandi skráa; gögnin eru áfram lifandi
    const path = require('path');
    const T = { '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.html': 'text/html', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
    const hostur = new URL(BASE).host;
    await ctx.route((u) => u.host === hostur, async (route) => {
      const r = route.request(), u = new URL(r.url());
      if (r.method() !== 'GET' || /^\/(api|\.netlify)\//.test(u.pathname)) return route.fallback();
      const f = path.join(process.env.DIST, u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname));
      if (fs.existsSync(f) && fs.statSync(f).isFile()) return route.fulfill({ status: 200, contentType: (T[path.extname(f)] || 'application/octet-stream') + (/\.(js|css|html|json)$/.test(f) ? '; charset=utf-8' : ''), body: fs.readFileSync(f), headers: { 'cache-control': 'no-store' } });
      return route.fallback();
    });
  }
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Performance.enable');
  if (V.cpu) await cdp.send('Emulation.setCPUThrottlingRate', { rate: V.cpu });
  if (V.net) { await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', V.net); }
  const bidnir = []; let iGangi = 0, sidastNet = Date.now();
  page.on('request', () => { iGangi++; sidastNet = Date.now(); });
  const lok = async (r, mistokst) => {
    iGangi = Math.max(0, iGangi - 1); sidastNet = Date.now();
    const u = r.url(); if (!/^https?:/.test(u)) return;
    const t = r.timing(); let bytes = 0;
    if (!mistokst) { try { const s = await r.sizes(); bytes = s.responseBodySize + s.responseHeadersSize; } catch (_) {} }
    bidnir.push({ u, teg: r.resourceType(), m: r.method(), start: t.startTime, dur: t.responseEnd, bytes, mistokst: !!mistokst });
  };
  page.on('requestfinished', (r) => lok(r, false));
  page.on('requestfailed', (r) => lok(r, true));
  page.on('response', (r) => { if (r.status() >= 400) villur.push(r.status() + ' ' + r.url().split('?')[0].slice(-80)); });
  page.on('pageerror', (e) => villur.push('pageerror ' + String(e.message).slice(0, 160)));
  await page.goto(BASE + leid.slod, { waitUntil: 'commit', timeout: 120000 });
  const t0 = Date.now(); let nothaefMetrics = null;
  while (Date.now() - t0 < 90000) {
    await page.waitForTimeout(250);
    const s = await page.evaluate(() => window.__m && { h: window.__m.hula, t: window.__m.tilbuid }).catch(() => null);
    if (s && s.h != null && s.t != null) {
      if (!nothaefMetrics) nothaefMetrics = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
      if (iGangi === 0 && Date.now() - sidastNet > 2000) break;
      if (Date.now() - t0 > 45000) break;
    }
  }
  const p = await page.evaluate(() => {
    const M = window.__m, nav = performance.getEntriesByType('navigation')[0] || {}, fcp = performance.getEntriesByName('first-contentful-paint')[0];
    const js = performance.getEntriesByType('resource').filter((e) => e.initiatorType === 'script');
    return { origin: performance.timeOrigin, hula: M.hula, tilbuid: M.tilbuid, lt: M.lt, dcl: nav.domContentLoadedEventEnd, load: nav.loadEventEnd, fcp: fcp && fcp.startTime,
      jsOpid: js.reduce((a, e) => a + (e.decodedBodySize || 0), 0), syn: [...document.querySelectorAll('.view.active')].map((v) => v.id).join(','), slod: location.pathname + location.hash };
  });
  const nothaef = p.hula != null && p.tilbuid != null ? Math.max(p.hula, p.tilbuid) : null;
  const rel = bidnir.map((b) => ({ ...b, t: b.start - p.origin }));
  const fyrir = rel.filter((b) => nothaef == null || b.t <= nothaef);
  const sum = (a) => ({ n: a.length, kB: Math.round(a.reduce((x, b) => x + b.bytes, 0) / 1024) });
  const hopur = (a) => ({ allt: sum(a), js: sum(a.filter((b) => b.teg === 'script')), gogn: sum(a.filter((b) => b.teg === 'fetch' || b.teg === 'xhr')), rest: sum(a.filter((b) => /supabase\.co\/rest/.test(b.u))), mynd: sum(a.filter((b) => b.teg === 'image')), letur: sum(a.filter((b) => b.teg === 'font')) });
  const stytt = (b) => b.u.replace(/^https:\/\/[^/]+/, '').replace(/eyJ[\w.-]+/g, '…').slice(0, 130);
  // Tvíteknar sóknir (sama slóð ORÐRÉTT, MAELINGAR §3 — stytt aðeins til birtingar) og köll per töflu, fram að „nothæf".
  const telja = (lyklar) => Object.entries(lyklar.reduce((m, k) => { m[k] = (m[k] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]);
  const gogn = fyrir.filter((b) => b.m === 'GET' && (b.teg === 'fetch' || b.teg === 'xhr'));
  const tvitekin = telja(gogn.map((b) => b.u)).filter(([, n]) => n > 1).map(([u, n]) => {
    const eins = gogn.filter((b) => b.u === u);
    return n + '× ' + Math.round(eins.reduce((a, b) => a + b.bytes, 0) / 1024) + ' kB @' + eins.map((b) => Math.round(b.t)).join(',') + ' ' + stytt({ u });
  });
  const toflur = telja(gogn.map((b) => (b.u.match(/\/rest\/v1\/([^?]+)/) || [])[1]).filter(Boolean)).map(([t, n]) => n + '× ' + t);
  const ut = {
    tvitekin, toflur,
    heiti, mode: MODE, stada: STADA, syn: p.syn, slod: p.slod, fcp: p.fcp && Math.round(p.fcp), dcl: Math.round(p.dcl || 0), hula: p.hula && Math.round(p.hula), efni: p.tilbuid && Math.round(p.tilbuid), nothaef: nothaef && Math.round(nothaef),
    longFyrir: Math.round(p.lt.filter((e) => nothaef == null || e[0] < nothaef).reduce((a, e) => a + e[1], 0)),
    skriftaS: nothaefMetrics && +nothaefMetrics.ScriptDuration.toFixed(2), jsOpidKB: Math.round(p.jsOpid / 1024),
    fyrir: hopur(fyrir), allt: hopur(rel),
    thyngst: fyrir.slice().sort((a, b) => b.bytes - a.bytes).slice(0, 10).map((b) => Math.round(b.bytes / 1024) + ' kB ' + Math.round(b.dur) + ' ms @' + Math.round(b.t) + ' ' + stytt(b)),
    lengst: fyrir.filter((b) => b.teg === 'fetch').sort((a, b) => b.dur - a.dur).slice(0, 8).map((b) => Math.round(b.dur) + ' ms @' + Math.round(b.t) + ' ' + stytt(b)),
    skrift: fyrir.filter((b) => b.teg === 'script').sort((a, b) => b.bytes - a.bytes).map((b) => Math.round(b.bytes / 1024) + ' kB @' + Math.round(b.t) + ' ' + stytt(b)),
    skrif: [...new Set(skrif)], villur: [...new Set(villur)].slice(0, 12), mistokst: rel.filter((b) => b.mistokst).length,
  };
  await ctx.close();
  return ut;
}

(async () => {
  const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
  const allt = [];
  for (const heiti of (process.env.ROUTES || 'forsida,profill,arsskodun').split(',')) {
    const keyrslur = [];
    for (let i = 0; i < RUNS; i++) { const k = await einKeyrsla(browser, heiti, LEIDIR[heiti]); keyrslur.push(k); allt.push(k); console.log(heiti, MODE, '#' + (i + 1), 'nothæf', k.nothaef, 'hula', k.hula, 'efni', k.efni, 'fcp', k.fcp, 'JS', k.fyrir.js.n + '/' + k.fyrir.js.kB + 'kB', 'gögn', k.fyrir.gogn.n + '/' + k.fyrir.gogn.kB + 'kB', 'slóð', k.slod, k.syn); }
    const m = (f) => med(keyrslur.map(f));
    console.log('== MIÐGILDI', heiti, MODE, JSON.stringify({ nothaef: m((k) => k.nothaef), hula: m((k) => k.hula), efni: m((k) => k.efni), fcp: m((k) => k.fcp), dcl: m((k) => k.dcl), longFyrir: m((k) => k.longFyrir), skriftaS: m((k) => k.skriftaS), beidnirFyrir: m((k) => k.fyrir.allt.n), kBFyrir: m((k) => k.fyrir.allt.kB), jsN: m((k) => k.fyrir.js.n), jsKB: m((k) => k.fyrir.js.kB), jsOpidKB: m((k) => k.jsOpidKB), gognN: m((k) => k.fyrir.gogn.n), gognKB: m((k) => k.fyrir.gogn.kB), restN: m((k) => k.fyrir.rest.n), beidnirAlls: m((k) => k.allt.allt.n), kBAlls: m((k) => k.allt.allt.kB) }));
  }
  await browser.close();
  fs.writeFileSync(OUT + '/kaldhledsla-' + MODE + '-' + STADA + (process.env.CPU ? '-cpu' + process.env.CPU : '') + (process.env.TAG || '') + '.json', JSON.stringify(allt, null, 1));
})().catch((e) => { console.error('MÆLING BRAST', e); process.exit(1); });
