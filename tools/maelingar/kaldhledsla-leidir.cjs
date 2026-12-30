'use strict';
// KALDHLEÐSLA LEIÐA (30.12.2026, verk 708f5b69): Þjónustuborð · fyrirtækjaprófíll · Ársskoðun, í tölvu og síma.
// Systurtól kaldhledsla.cjs (viðmiðin 16.–17.12.2026 standa í haus þess). Munurinn:
//   · NÝR VAFRI í hverri keyrslu (nýtt ferli, nýr prófíll, tómt skyndiminni og tómt localStorage nema STADA=vanur).
//   · Prófíllinn er opnaður með kallinu (_openCompanySafe) um leið og það er til, á prófunarfélaginu (FID, sjálfgefið 1404).
//   · „Nothæf" er mæld á tvo vegu: GAMLA skilgreiningin (hulan lyft OG efni leiðarinnar komið, sama og kaldhledsla.cjs)
//     og STRANGA (… OG ekkert sýnilegt hleðslumerki eftir í virku sýninni: aria-busy eða „Sæki…/Hleð…/Hleður…/Augnablik").
//     Stranga talan er upphaf SÍÐASTA merkjalausa tímabilsins og keyrslan bíður 2,5 s kyrr (net og merki) áður en hún hættir.
// AÐEINS LESTUR: hver beiðni sem er ekki GET/HEAD/OPTIONS er svöruð hér með 200 og tómu svari og fer aldrei út (allir hýslar);
// sendBeacon og keepalive-fetch eru óvirk (MAELINGAR §17). Kyrrar skrár (js/css/myndir/letur) eru ekki hleraðar.
// ÁLAG VÉLAR (mælt 30.12.2026): í power-lotu stóð vélin á 100 % CPU frá öðrum lotum og veggklukkutímar tvöfölduðust. Því skráir hver keyrsla
//   · meðalálag vélarinnar á meðan (os.cpus, allir þræðir, eigin vafri meðtalinn) og laust minni,
//   · ÖRGJÖRVATÍMA teiknarans (renderer, SystemInfo.getProcessInfo) fram að nothæfu: vinnan sjálf, óháð því hvort þráðurinn beið eftir kjarna,
//   · og PRIO=high setur ferli vafrans á háan forgang (os.setPriority) svo önnur vinna á vélinni ýti mælingunni síður til hliðar.
// Lestu álagið með tímanum: tími á mettaðri vél er efri mörk, ekki tími notandans.
// Keyrsla (kakan aðeins í umhverfi sama kalls, aldrei í skrá):
//   HUB_USER=<kaka uid 10> NODE_PATH=<luna-bridge/node_modules> [TAEKI=desktop|phone] [CPU=2] [NET=1] [RUNS=3]
//   [ROUTES=bord,profill,arsskodun] [STADA=nytt|vanur] [FID=1404] [RAS=chromium] [PRIO=high] [OUT=<mappa UTAN repós>] node tools/maelingar/kaldhledsla-leidir.cjs
// Úttakið (JSON í OUT) geymir slóðir með gögnum: aldrei í repóið.
const fs = require('fs');
const os = require('os');
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'https://slokkvitaeki.netlify.app';
const RUNS = +(process.env.RUNS || 3);
const TAEKI = process.env.TAEKI || 'desktop';
const CPU = +(process.env.CPU || 0);
const NET = process.env.NET === '1';
const STADA = process.env.STADA || 'nytt';
const FID = +(process.env.FID || 1404);
const OUT = process.env.OUT || os.tmpdir();
const PRIO = process.env.PRIO === 'high';
if (PRIO) { try { os.setPriority(0, os.constants.priority.PRIORITY_HIGH); } catch (_) {} }   // Node-ferlið líka: það svarar hverri hleraðri gagnabeiðni
const RAS = process.env.RAS || '';   // 'chromium' = fullur Chromium í nýja hausalausa hamnum; tómt = chromium-headless-shell
// ÓPRÓFAÐ: RAS=chromium brást við ræsingu 30.12.2026 (browserType.launch: spawn UNKNOWN, 6 tilraunir). Allar mælingar í docs/KALDHLEDSLA-20261230.md eru með RAS tómt.
const PROFILL = `!!(window.Companies && Companies.currentId === ${FID} && document.querySelector('#companies-main .co-banner') && document.querySelector('#companies-main .ut-list, #companies-main .empty-state, #companies-main table.dtbl tbody tr'))`;
const LEIDIR = {
  bord: { slod: '/#bord', syn: 'view-bord', efni: `(() => { const b = document.getElementById('view-bord'); return !!(b && b.classList.contains('active') && b.shadowRoot && b.shadowRoot.querySelectorAll('button,table,input').length >= 20); })()` },
  profill: { slod: '/', syn: 'view-companies', kall: true, efni: PROFILL },
  'profill-hash': { slod: '/#company/' + FID, syn: 'view-companies', efni: PROFILL },
  arsskodun: { slod: '/#arsskodun', syn: 'view-arsskodun', efni: `document.querySelectorAll('#view-arsskodun tr._ars-row, #view-arsskodun ._ars-card, #view-arsskodun ._arsm-row').length > 5` },
  forsida: { slod: '/', syn: null, efni: `(() => { const a = document.querySelector('[id^="view-"].active'); return !!(a && (a.querySelector('button,table,input') || (a.shadowRoot && a.shadowRoot.querySelector('button,table,input')))); })()` },
};
const VELAR = {
  desktop: { viewport: { width: 1600, height: 1000 } },
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3, userAgent: 'Mozilla/5.0 (Linux; Android 15; SM-S942B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36' },
};
const NETHERMUN = { offline: false, latency: 60, downloadThroughput: 10e6 / 8, uploadThroughput: 5e6 / 8 };
const KYRR = /\.(js|mjs|css|png|jpe?g|webp|gif|svg|ico|woff2?|ttf|map)$/i;
const sofa = (ms) => new Promise((r) => setTimeout(r, ms));
const rodad = (a) => a.filter((x) => x != null).sort((x, y) => x - y);
const velTimar = () => os.cpus().reduce((a, c) => { const t = c.times; a.virkt += t.user + t.sys + t.irq + t.nice; a.allt += t.user + t.sys + t.irq + t.nice + t.idle; return a; }, { virkt: 0, allt: 0 });
const med = (a) => { const s = rodad(a); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };

async function einKeyrsla(heiti, leid, kostir = {}) {
  const browser = await chromium.launch(RAS ? { channel: RAS } : {});
  try {
    const ctx = await browser.newContext({ ...VELAR[TAEKI], serviceWorkers: 'block' });
    if (process.env.HUB_USER) await ctx.addCookies([{ name: 'hub_user', value: process.env.HUB_USER, domain: new URL(BASE).hostname, path: '/', secure: true, sameSite: 'Lax' }]);
    await ctx.addInitScript(({ efni, stada, kall, fid }) => {
      if (stada === 'vanur') { try { ['_pricelist66Seeded', '_pricelist66IconsV8', '_auxProductsSeededV1'].forEach((k) => localStorage.setItem(k, 'maeling')); } catch (_) {} }
      try { Navigator.prototype.sendBeacon = function () { return true; }; } catch (_) {}
      const f = window.fetch; window.fetch = function (u, o) { return (o && o.keepalive) ? Promise.resolve(new Response('')) : f.apply(this, arguments); };
      if (window.top !== window) return;
      const M = window.__m = { lt: [], hula: null, efni: null, kall: null, hreintFra: null, sidastMerki: null, merkiSed: {}, raf: 0, n250: 0 };
      try { new PerformanceObserver((l) => { for (const e of l.getEntries()) M.lt.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true }); } catch (_) {}
      try { performance.setResourceTimingBufferSize(5000); } catch (_) {}
      const rafL = () => { M.raf++; if (performance.now() < 10000) requestAnimationFrame(rafL); }; requestAnimationFrame(rafL);   // sönnun þess að rAF gangi (252 safnar vöktum í rAF)
      const prof = new Function('return ' + efni);
      const RE = /(Sæki|Hleð|Hleður|Augnablik)(?![A-Za-zÁÐÉÍÓÚÝÞÆÖáðéíóúýþæö])/;
      const synil = (e) => { if (!e || !e.getClientRects || !e.getClientRects().length) return false; const s = getComputedStyle(e); return s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.05; };
      const nafn = (n) => { let s = '', k = 0; while (n && n.nodeType === 1 && k < 2) { s = (n.id ? '#' + n.id : n.tagName.toLowerCase() + (n.classList[0] ? '.' + n.classList[0] : '')) + (s ? '>' + s : ''); if (n.id) break; n = n.parentElement; k++; } return s; };
      const merki = () => {   // sýnileg hleðslumerki í VIRKU sýninni (ljóst tré + skuggatré) og setluhulu prófílsins
        const a = document.querySelector('[id^="view-"].active'); if (!a) return ['(engin virk sýn)'];
        const raetur = []; const safna = (rot) => { raetur.push(rot); rot.querySelectorAll('*').forEach((e) => { if (e.shadowRoot) safna(e.shadowRoot); }); };
        safna(a); if (a.shadowRoot) safna(a.shadowRoot);
        const ut = [];
        for (const rot of raetur) {
          rot.querySelectorAll('[aria-busy="true"]').forEach((e) => { if (synil(e)) ut.push('busy:' + nafn(e)); });
          const w = document.createTreeWalker(rot, NodeFilter.SHOW_TEXT); let n;
          while ((n = w.nextNode())) { const s = n.nodeValue; if (s && s.length < 60 && RE.test(s) && synil(n.parentElement)) ut.push(nafn(n.parentElement) + '«' + s.trim().slice(0, 28) + '»'); }
        }
        const sv = document.getElementById('_co-settle-veil'); if (sv && synil(sv)) ut.push('#_co-settle-veil');
        return ut;
      };
      setInterval(() => {
        const t = performance.now();
        if (kall && M.kall == null) { const fn = window._openCompanySafe || (window.Companies && Companies.open && Companies.open.bind(Companies)); if (fn && window.App && window.Companies && document.getElementById('view-companies')) { M.kall = t; try { fn(fid); } catch (e) { M.kallVilla = String(e).slice(0, 120); } } }
        if (M.hula == null) { const v = document.getElementById('boot-veil'); if ((v && v.style.opacity === '0') || (!v && window.__hula)) M.hula = t; }
        if (M.efni == null) { try { if (prof()) M.efni = t; } catch (_) {} }
      }, 50);
      setInterval(() => {
        const t = performance.now(); M.n250++;
        if (M.hula == null || M.efni == null) return;
        let m; try { m = merki(); } catch (e) { m = ['villa ' + e]; }
        let ok = false; try { ok = !!prof(); } catch (_) {}
        if (m.length || !ok) { M.hreintFra = null; M.sidastMerki = t; m.forEach((x) => { if (!M.merkiSed[x]) M.merkiSed[x] = [Math.round(t), Math.round(t)]; else M.merkiSed[x][1] = Math.round(t); }); }
        else if (M.hreintFra == null) M.hreintFra = t;
      }, 250);
    }, { efni: leid.efni, stada: STADA, kall: !!leid.kall, fid: FID });
    const skrif = [], villur = [];
    await ctx.route((u) => !KYRR.test(u.pathname), (route) => {
      const r = route.request(), m = r.method();
      if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') return route.continue();
      skrif.push(m + ' ' + r.url().split('?')[0].replace(/^https:\/\/[^/]+/, ''));
      return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '' });
    });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    const bcdp = await browser.newBrowserCDPSession();
    const ferli = async () => { try { return (await bcdp.send('SystemInfo.getProcessInfo')).processInfo; } catch (_) { return []; } };
    const forgangur = async () => { if (!PRIO) return; for (const f of await ferli()) { try { os.setPriority(f.id, os.constants.priority.PRIORITY_HIGH); } catch (_) {} } };
    const cpuNu = async () => { const f = await ferli(); return { r: f.filter((x) => x.type === 'renderer').reduce((a, x) => a + x.cpuTime, 0), a: f.reduce((a, x) => a + x.cpuTime, 0) }; };
    await forgangur();
    await cdp.send('Performance.enable');
    if (CPU) await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
    if (NET) { await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', NETHERMUN); }
    // Þekja (thekja-leida.cjs): nákvæm blokkaþekja V8, ræst ÁÐUR en nokkur skrifta þýðist. Hægir á keyrslu: tímar úr slíkri keyrslu eru ekki mæling.
    if (kostir.thekja) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.startPreciseCoverage', { callCount: false, detailed: true }); }
    const bidnir = []; let iGangi = 0, sidastNet = Date.now();
    page.on('request', () => { iGangi++; sidastNet = Date.now(); });
    const lok = async (r, mistokst) => {
      iGangi = Math.max(0, iGangi - 1); sidastNet = Date.now();
      const u = r.url(); if (!/^https?:/.test(u)) return;
      const t = r.timing(); let body = 0, haus = 0;
      if (!mistokst) { try { const s = await r.sizes(); body = s.responseBodySize; haus = s.responseHeadersSize; } catch (_) {} }
      bidnir.push({ u, teg: r.resourceType(), m: r.method(), start: t.startTime, dur: t.responseEnd, bytes: body + haus, body, mistokst: !!mistokst });
    };
    page.on('requestfinished', (r) => lok(r, false));
    page.on('requestfailed', (r) => lok(r, true));
    page.on('response', (r) => { if (r.status() >= 400) villur.push(r.status() + ' ' + r.url().split('?')[0].replace(/^https:\/\/[^/]+/, '').slice(-70)); });
    page.on('pageerror', (e) => villur.push('pageerror ' + String(e.message).slice(0, 140)));
    const vel0 = velTimar(), cpu0 = await cpuNu(), cpuRod = [];
    await page.goto(BASE + leid.slod, { waitUntil: 'commit', timeout: 120000 });
    await forgangur();
    const t0 = Date.now(), THAK = (CPU || NET) ? 120000 : 75000; let vidNothaef = null, thak = false;
    for (;;) {
      await page.waitForTimeout(250);
      const s = await page.evaluate(() => window.__m && { h: window.__m.hula, e: window.__m.efni, hr: window.__m.hreintFra, nu: performance.now() }).catch(() => null);
      if (s) { const c = await cpuNu(); cpuRod.push([s.nu, c.r - cpu0.r, c.a - cpu0.a]); if (cpuRod.length === 3) await forgangur(); }
      if (s && s.h != null && s.e != null && !vidNothaef) vidNothaef = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
      if (s && s.hr != null && s.nu - s.hr > 2500 && iGangi === 0 && Date.now() - sidastNet > 2500) break;
      if (Date.now() - t0 > THAK) { thak = true; break; }
    }
    const p = await page.evaluate(() => {
      const M = window.__m, nav = performance.getEntriesByType('navigation')[0] || {}, fcp = performance.getEntriesByName('first-contentful-paint')[0];
      const js = performance.getEntriesByType('resource').filter((e) => e.initiatorType === 'script');
      return { origin: performance.timeOrigin, nu: performance.now(), hula: M.hula, efni: M.efni, hreintFra: M.hreintFra, kall: M.kall, kallVilla: M.kallVilla || null, lt: M.lt, merkiSed: M.merkiSed, raf: M.raf,
        dcl: nav.domContentLoadedEventEnd, load: nav.loadEventEnd, fcp: fcp && fcp.startTime, synileiki: document.visibilityState,
        jsOpid: js.reduce((a, e) => a + (e.decodedBodySize || 0), 0), syn: [...document.querySelectorAll('[id^="view-"].active')].map((v) => v.id).join(','), slod: location.pathname + location.hash,
        build: (window.BUILD && window.BUILD.commit) || null, fid: (window.Companies && Companies.currentId) || null };
    });
    const vel1 = velTimar(), velAlag = Math.round(100 * (vel1.virkt - vel0.virkt) / Math.max(1, vel1.allt - vel0.allt));
    let thekja = null;
    if (kostir.thekja) { const hostur = new URL(BASE).host; thekja = (await cdp.send('Profiler.takePreciseCoverage')).result.filter((x) => { try { const u = new URL(x.url); return u.host === hostur && /\.js$/.test(u.pathname); } catch (_) { return false; } }).map((x) => ({ url: x.url, functions: x.functions })); await cdp.send('Profiler.stopPreciseCoverage').catch(() => {}); }
    const gamla = p.hula != null && p.efni != null ? Math.max(p.hula, p.efni) : null;
    const strong = gamla != null && p.hreintFra != null ? Math.max(gamla, p.hreintFra) : null;
    const rel = bidnir.map((b) => ({ ...b, t: b.start - p.origin }));
    const fyrir = (mork) => rel.filter((b) => mork == null || b.t <= mork);
    const sum = (a) => ({ n: a.length, kB: +(a.reduce((x, b) => x + b.bytes, 0) / 1024).toFixed(1) });
    const hopur = (a) => ({ allt: sum(a), js: sum(a.filter((b) => b.teg === 'script')), gogn: sum(a.filter((b) => b.teg === 'fetch' || b.teg === 'xhr')), rest: sum(a.filter((b) => /supabase\.co\/rest/.test(b.u))), api: sum(a.filter((b) => /\/api\/|\/\.netlify\//.test(b.u))), css: sum(a.filter((b) => b.teg === 'stylesheet')), mynd: sum(a.filter((b) => b.teg === 'image')), letur: sum(a.filter((b) => b.teg === 'font')) });
    const stytt = (u) => u.replace(/^https:\/\/[^/]+/, '').replace(/eyJ[\w.-]+/g, '…').slice(0, 110);
    const cpuVid = (mork) => { if (mork == null) return null; const x = cpuRod.find((c) => c[0] >= mork) || cpuRod[cpuRod.length - 1]; return x ? { r: +x[1].toFixed(2), a: +x[2].toFixed(2) } : null; };
    const lt = (mork) => Math.round(p.lt.filter((e) => mork == null || e[0] < mork).reduce((a, e) => a + e[1], 0));
    return {
      heiti, taeki: TAEKI, cpu: CPU || 1, net: NET, stada: STADA, ras: RAS || 'headless-shell', build: p.build, syn: p.syn, slod: p.slod, fid: p.fid, rettSyn: !leid.syn || p.syn === leid.syn, thak,
      fcp: p.fcp && Math.round(p.fcp), dcl: Math.round(p.dcl || 0), load: Math.round(p.load || 0), hula: p.hula && Math.round(p.hula), efni: p.efni && Math.round(p.efni), kall: p.kall && Math.round(p.kall), kallVilla: p.kallVilla,
      nothaefGamla: gamla && Math.round(gamla), nothaef: strong && Math.round(strong), fylgst: Math.round(p.nu), raf10s: p.raf, synileiki: p.synileiki,
      velAlag, minniLaustGB: +(os.freemem() / 2 ** 30).toFixed(1), prio: PRIO ? 'high' : 'normal', cpuTeiknari: (cpuVid(strong) || {}).r, cpuTeiknariGamla: (cpuVid(gamla) || {}).r, cpuVafri: (cpuVid(strong) || {}).a,
      longFyrir: lt(strong), longFyrirGamla: lt(gamla), skriftaS: vidNothaef && +vidNothaef.ScriptDuration.toFixed(2), jsOpidKB: Math.round(p.jsOpid / 1024),
      allt: hopur(rel), fyrir: hopur(fyrir(strong)), fyrirGamla: hopur(fyrir(gamla)),
      merki: Object.entries(p.merkiSed).sort((a, b) => b[1][1] - a[1][1]).slice(0, 8).map(([k, v]) => v[0] + '–' + v[1] + ' ' + k),
      skrift: rel.filter((b) => b.teg === 'script').sort((a, b) => b.bytes - a.bytes).map((b) => (b.bytes / 1024).toFixed(1) + ' kB @' + Math.round(b.t) + ' ' + stytt(b.u)),
      thyngst: rel.filter((b) => b.teg !== 'script').sort((a, b) => b.bytes - a.bytes).slice(0, 8).map((b) => Math.round(b.bytes / 1024) + ' kB ' + Math.round(b.dur) + ' ms @' + Math.round(b.t) + ' ' + stytt(b.u)),
      skrif: [...new Set(skrif)], villur: [...new Set(villur)].slice(0, 10), mistokst: rel.filter((b) => b.mistokst).length, thekja,
      jsSkrar: rel.filter((b) => b.teg === 'script').map((b) => ({ u: b.u.split('?')[0], body: b.body, bytes: b.bytes })),
    };
  } finally { await browser.close().catch(() => {}); }
}

module.exports = { einKeyrsla, LEIDIR, BASE, TAEKI, OUT, sofa };

if (require.main === module) (async () => {
  const heitin = (process.env.ROUTES || 'bord,profill,arsskodun').split(',');
  const allt = [];
  for (let i = 0; i < RUNS; i++) {
    for (const heiti of heitin) {   // hringekja: leiðirnar til skiptis svo netflökt dreifist jafnt á þær
      let k = null;
      for (let tilraun = 0; tilraun < 2 && !k; tilraun++) { try { k = await einKeyrsla(heiti, LEIDIR[heiti]); } catch (e) { console.log(heiti, '#' + (i + 1), 'KEYRSLA BRAST (tilraun ' + (tilraun + 1) + '):', String(e.message).split('\n')[0]); await sofa(4000); } }
      if (!k) continue;
      allt.push(k);
      console.log(heiti, TAEKI, 'cpu' + k.cpu + (NET ? '+net' : ''), '#' + (i + 1), 'build', k.build, '| DCL', k.dcl, 'hula', k.hula, 'efni', k.efni, 'nothæf(gamla)', k.nothaefGamla, 'NOTHÆF', k.nothaef, k.thak ? '(ÞAK)' : '', '| beiðnir', k.allt.allt.n, '(fyrir nothæft ' + k.fyrir.allt.n + ')', 'JS', k.allt.js.n + '/' + k.allt.js.kB + ' kB', 'REST', k.allt.rest.n, 'alls', k.allt.allt.kB + ' kB', '| löng', k.longFyrir, 'ms örgj.teiknara', k.cpuTeiknari, 's vél', k.velAlag + ' %', 'laust', k.minniLaustGB, 'GB', k.prio, 'rAF/10s', k.raf10s, k.synileiki, '|', k.slod, k.syn, k.rettSyn ? '' : 'RÖNG SÝN', k.kall != null ? 'kall@' + k.kall : '', '| skrif', k.skrif.length, 'villur', k.villur.length);
      await sofa(2000);
    }
  }
  console.log('\nleið;tæki;mælikvarði;miðgildi;lægst;hæst;keyrslur');
  for (const heiti of heitin) {
    const ks = allt.filter((k) => k.heiti === heiti); if (!ks.length) continue;
    const lina = (nafn, f) => { const v = ks.map(f); console.log([heiti, TAEKI + (CPU ? ' cpu' + CPU : '') + (NET ? '+net' : ''), nafn, med(v), rodad(v)[0], rodad(v).slice(-1)[0], v.join(' ')].join(';')); };
    lina('beiðnir alls', (k) => k.allt.allt.n); lina('beiðnir fram að nothæfu', (k) => k.fyrir.allt.n); lina('JS skrár', (k) => k.allt.js.n); lina('JS flutt kB', (k) => k.allt.js.kB); lina('JS óþjappað kB', (k) => k.jsOpidKB);
    lina('flutt alls kB', (k) => k.allt.allt.kB); lina('REST-köll alls', (k) => k.allt.rest.n); lina('REST fram að nothæfu', (k) => k.fyrir.rest.n); lina('gögn kB (fetch/xhr)', (k) => k.allt.gogn.kB);
    lina('FCP ms', (k) => k.fcp); lina('DCL ms', (k) => k.dcl); lina('hula lyft ms', (k) => k.hula); lina('efni komið ms', (k) => k.efni); lina('nothæf gamla ms', (k) => k.nothaefGamla); lina('NOTHÆF ms', (k) => k.nothaef);
    lina('löng verk fram að nothæfu ms', (k) => k.longFyrir); lina('örgjörvatími teiknara fram að nothæfu s', (k) => k.cpuTeiknari); lina('örgjörvatími teiknara fram að gömlu nothæfu s', (k) => k.cpuTeiknariGamla); lina('álag vélar %', (k) => k.velAlag); lina('skriftutími við gömlu nothæfu s', (k) => k.skriftaS); lina('rAF á fyrstu 10 s', (k) => k.raf10s);
  }
  const skra = OUT + '/kh-leidir-' + TAEKI + (CPU ? '-cpu' + CPU : '') + (NET ? '-net' : '') + '-' + STADA + (RAS ? '-' + RAS : '') + (PRIO ? '-prio' : '') + (process.env.TAG || '') + '.json';
  fs.writeFileSync(skra, JSON.stringify(allt.map((k) => ({ ...k, thekja: undefined })), null, 1));
  console.log('\nskrifað', skra, '· stöðvuð skrif (allar keyrslur):', [...new Set(allt.flatMap((k) => k.skrif))].join(' | ') || 'engin', '· villur:', [...new Set(allt.flatMap((k) => k.villur))].slice(0, 8).join(' | ') || 'engar');
})().catch((e) => { console.error('MÆLING BRAST', e); process.exit(1); });
