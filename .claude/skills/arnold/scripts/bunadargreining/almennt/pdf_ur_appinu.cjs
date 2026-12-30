const fs = require('fs');
// Nýja skýrslan = „Prenta" Búnaðargreiningar (474) á lifandi síðu, vistuð sem PDF. Öll skrif lokuð.
// node pdf_ur_appinu.cjs <cid> <úttak.pdf> [BASE] [prenta|prenta-haedir]   (prenta = ein síða, prenta-haedir = hver hæð á sér blaði)
const LB = [process.env.LUNA_BRIDGE, 'C:/Users/Slokkvitaeki/luna-bridge', 'C:/projects/luna-bridge'].filter(Boolean).find((p) => fs.existsSync(p + '/node_modules/playwright'));
if (!LB) { console.error('VILLA: luna-bridge/node_modules/playwright fannst ekki — settu LUNA_BRIDGE'); process.exit(1); }
const { chromium } = require(LB + '/node_modules/playwright');
const CID = process.argv[2], UT = process.argv[3], BASE = process.argv[4] || 'https://slokkvitaeki.netlify.app', HAMUR = process.argv[5] || 'prenta', SEL = '#co-bgr [data-a="' + HAMUR + '"]';
(async () => {
  const b = await chromium.launch({ headless: true });
  const ctx = await b.newContext({ viewport: { width: 1500, height: 1050 } });
  // 14.12.2026: gögnin lesast aðeins fyrir innskráðan (RLS) — lotan eða vaktin gefur köku sína í HUB_USER (hvergi geymd).
  const KAKA = process.env.HUB_USER;
  if (KAKA) await ctx.addCookies([{ name: 'hub_user', value: KAKA, url: BASE }]);
  await ctx.route('**/*', (route) => {
    const r = route.request();
    // Innskráningarhliðið sendir hausalausan vafra á innskraning.html og prófíllinn hleðst aldrei (mælt 17.11.2026: #co-bgr fannst
    // aldrei á 90 s, aðeins „Innskráning — Slökkvitæki"). Án köku: 404 á hub-adgangar, sama leið og teikningaprófin nota.
    if (!KAKA && /\/(api|\.netlify\/functions)\/hub-adgangar/.test(r.url())) return route.fulfill({ status: 404, body: '{}', contentType: 'application/json' });
    if (!['GET', 'HEAD', 'OPTIONS'].includes(r.method()) && /supabase\.co\/(rest|storage)/.test(r.url())) return route.fulfill({ status: 403, body: '{"message":"próf"}', contentType: 'application/json' });
    const u = r.url();
    if (BASE.includes('localhost') && u.startsWith(BASE) && /\/(\.netlify\/functions|api)\//.test(new URL(u).pathname)) return route.fetch({ url: u.replace(BASE, 'https://slokkvitaeki.netlify.app') }).then((res) => route.fulfill({ response: res }), () => route.abort());
    return route.continue();
  });
  const p = await ctx.newPage();
  await p.goto(BASE + '/#company/' + CID, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction((s) => document.querySelector(s), SEL, { timeout: 90000 });
  await p.waitForTimeout(3000);
  const [pop] = await Promise.all([ctx.waitForEvent('page', { timeout: 60000 }), p.evaluate((s) => document.querySelector(s).click(), SEL)]);   // JS-smellur: spjaldið getur verid samanbrotid (takkinn 'not visible' 27.10.2026)
  await pop.waitForFunction(() => (document.querySelector('table') || document.querySelector('p.ath')) && [...document.images].every((i) => i.complete), null, { timeout: 180000 });
  await pop.waitForTimeout(1500);
  const uppl = await pop.evaluate(() => ({ titill: document.title, myndir: document.querySelectorAll('.mynd img').length, toflur: document.querySelectorAll('table').length, snid: !!document.querySelector('.sida'), h2: [...document.querySelectorAll('h2')].map((h) => h.textContent).slice(0, 12) }));
  await pop.pdf({ path: UT, preferCSSPageSize: true, printBackground: true, displayHeaderFooter: !uppl.snid, headerTemplate: '<span></span>',   // Skjalasniðið (604) hefur enga spássíu og ber síðutalið í hausnum: fóturinn lagðist yfir efnið (30.12.2026)
    footerTemplate: '<div style="font:7pt Segoe UI,Arial;color:#888;width:100%;padding:0 14mm;display:flex;justify-content:space-between"><span>Slökkvitæki ehf · Búnaðargreining</span><span>bls. <span class="pageNumber"></span>/<span class="totalPages"></span></span></div>' });
  console.log(JSON.stringify(uppl), require('fs').statSync(UT).size);
  await b.close();
})().catch((e) => { console.error('VILLA', e.message); process.exit(1); });
