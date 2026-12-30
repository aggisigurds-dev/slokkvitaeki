/* Setur hús upp á NÝJU borði í TurboPaint, hamnum „Hús og breytingar", úr verklýsingu í metrum (Agnar 25.12.2026).
 *
 *   node setja-bord.cjs <verklýsing.cjs> [https://kjarni.vercel.app] [skrifa]
 *
 * `innretta: true` í lýsingunni ýtir á „Raða upp verkstæði" áður en vistað er og `utlit: { skilti, undirskilti, litur, klaedning }`
 * setur nafn og lit á húsið, svo hlekkurinn opni raunsæja mynd (`&syn=mynd`). Sjá verkferli/mynd-i-turbopaint.md.
 * `laga: (hlutir, { X, Y, ppm }) => hlutir` lagar uppstillinguna að húsinu eins og það er (t.d. raunveruleg afgreiðsla) áður en
 * vistað er. Sjónarhornin fjögur fara sem myndir í möppuna, líka í þurrkeyrslu: skoðaðu þau áður en þú skrifar.
 *
 * Án orðsins „skrifa" er þetta þurrkeyrsla: allt teiknast, myndir fara í möppu verklýsingarinnar, ekkert vistast.
 * Vörnin: aðeins ein röð fer í gegn, á auðkenni sem appið bjó til í þessari keyrslu og er EKKI til í grunninum, ásamt
 * mynd í geymsluna. Öll önnur skrif stöðvast, og borðalistinn er falinn appinu svo það opni aldrei borð sem er til. */
const fs = require("fs"), path = require("path");
const { chromium } = require("../_playwright.cjs");
const smidur = require("./hlutir.cjs");
const [LYSING, BASE = "https://kjarni.vercel.app", HAMUR] = process.argv.slice(2);
if (!LYSING) { console.error("vantar verklýsingu, sjá daemi.cjs"); process.exit(2); }
const skra = path.resolve(LYSING), mappa = path.dirname(skra), L = require(skra), SKRIFA = HAMUR === "skrifa", PPM = 18;

(async () => {
  const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const log = new Set(), villur = []; let nytt = null;
  const tomt = (route) => route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
  await ctx.route("**/*", async (route) => {
    const r = route.request(), u = new URL(r.url()), les = ["GET", "HEAD", "OPTIONS"].includes(r.method());
    if (!u.hostname.endsWith("supabase.co")) return les ? route.continue() : tomt(route);
    const bord = u.pathname.endsWith("/rest/v1/turbopaint_boards");
    if (les) return bord && r.method() === "GET" ? tomt(route) : route.continue();
    let ma = false, hvad = "";
    if (bord && r.method() === "POST") {
      const d = r.postDataJSON(), rod = Array.isArray(d) ? d[0] : d; hvad = `${rod.id} „${rod.name}“ ${rod.doc?.objects?.length} hlutir`;
      ma = rod.name === L.nafn && (!nytt || nytt === rod.id);
      if (ma && !nytt) { // er auðkennið örugglega laust?
        const h = r.headers(), svar = await fetch(`${u.origin}/rest/v1/turbopaint_boards?select=id&id=eq.${rod.id}`, { headers: { apikey: h.apikey, authorization: h.authorization } });
        ma = svar.ok && (await svar.json()).length === 0; if (ma) nytt = rod.id;
      }
    } else if (r.method() === "POST" && /\/storage\/v1\/object\/turbopaint\/h[0-9a-f]{32}\.png$/.test(u.pathname)) { ma = true; hvad = "mynd"; }
    log.add([ma ? (SKRIFA ? "SENT" : "þurrkeyrsla") : "STÖÐVAÐ", r.method(), u.pathname.split("/").slice(-2).join("/"), hvad].join(" "));
    return ma && SKRIFA ? route.continue() : tomt(route);
  });
  await ctx.addInitScript(() => { localStorage.setItem("vb_starfsmadur", "ZZ-prof"); localStorage.setItem("tp_hamur", "husgerd"); });
  const page = await ctx.newPage(); page.on("pageerror", (e) => villur.push(e.message));
  const stada = () => page.evaluate(() => { const s = window.__tpStore.getState(); return { nafn: s.name, hlutir: s.objects.length, sky: s.syncState }; });
  await page.goto(`${BASE}/kjarni/turbopaint`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForFunction(() => window.__tpStore?.getState().hydrated, null, { timeout: 60000 });
  await page.locator('[aria-haspopup="menu"]').first().click();
  await page.getByRole("menuitem", { name: /Nýtt borð/ }).click(); await page.waitForTimeout(800);
  if ((await stada()).hlutir) throw new Error("nýja borðið er ekki autt, hætti við");
  await page.evaluate((nafn) => window.__tpStore.setState({ name: nafn }), L.nafn);
  let mynd = null;
  if (L.mynd) {
    await page.locator('input[type="file"]').first().setInputFiles(path.resolve(mappa, L.mynd));
    await page.waitForFunction(() => { const s = window.__tpStore.getState(); return !s.importProgress && s.objects.some((o) => o.type === "image"); }, null, { timeout: 60000 });
    const px = await page.evaluate(async (src) => { const i = new Image(); i.src = src; await i.decode(); return [i.naturalWidth, i.naturalHeight]; }, `data:image/png;base64,${fs.readFileSync(path.resolve(mappa, L.mynd)).toString("base64")}`);
    mynd = { x: 0, y: 0, width: (px[0] / L.pxPrMetra.x) * PPM, height: (px[1] / L.pxPrMetra.y) * PPM };
  }
  const hlutir = L.hlutir(smidur({ ppm: PPM, x0: (L.nullpunktur.x / L.pxPrMetra.x) * PPM, y0: (L.nullpunktur.y / L.pxPrMetra.y) * PPM }));
  if (L.utlit) { const hus = hlutir.find((o) => o.husgerd?.gerd === "hus"); hus.husgerd = { ...hus.husgerd, utlit: L.utlit }; } // skilti, undirskilti, litur, klaedning
  await page.evaluate(([hlutir, mynd, PPM]) => {
    const st = window.__tpStore, s = st.getState(), plan = s.objects.find((o) => o.type === "image"), lag = plan?.layerId ?? s.activeLayerId;
    const hus = hlutir.find((o) => o.husgerd?.gerd === "hus"), r = mynd ?? { x: hus.x - 60, y: hus.y - 60, width: hus.width + 120, height: hus.height + 120 };
    const sv = document.querySelector(".tp-drawing-surface").getBoundingClientRect(), k = Math.min(sv.width / r.width, sv.height / r.height) * 0.98;
    st.setState({ objects: [...(plan ? [{ ...plan, ...mynd, name: "Grunnmynd", locked: true }] : []), ...hlutir.map((o) => ({ ...o, layerId: lag }))], past: [], future: [], selectedIds: [], pixelsPerMeter: PPM,
      camera: { scale: k, x: (sv.width - r.width * k) / 2 - r.x * k, y: (sv.height - r.height * k) / 2 - r.y * k } });
  }, [hlutir, mynd, PPM]);
  await page.waitForTimeout(500);
  for (const t of L.bilar ?? []) { // bíllinn lendir sjálfur inn af næstu lausu hurð
    await page.evaluate(() => window.__tpStore.getState().setSelected([]));
    await page.locator(`[data-husgerd-bill="${t}"]:visible`).first().click(); await page.waitForTimeout(150);
  }
  await page.evaluate(() => window.__tpStore.getState().setSelected([]));
  if (L.innretta) { // „Raða upp verkstæði“: lyftur undir bílana, vélar, rekkar, afgreiðsla og kaffistofa
    await page.locator("[data-innretting-rada]:visible").first().click(); await page.waitForTimeout(800);
    console.log("innréttað", await page.evaluate(() => { const t = {}; for (const o of window.__tpStore.getState().objects) if (o.husgerd?.gerd === "hlutur" || o.husgerd?.gerd === "herbergi") { const k = o.husgerd.tegund ?? o.husgerd.hlutverk; t[k] = (t[k] || 0) + 1; } return JSON.stringify(t); }));
  }
  if (L.laga) {
    const x0 = (L.nullpunktur.x / L.pxPrMetra.x) * PPM, y0 = (L.nullpunktur.y / L.pxPrMetra.y) * PPM;
    const ny = L.laga(await page.evaluate(() => window.__tpStore.getState().objects), { X: (x) => x0 + x * PPM, Y: (d) => y0 - d * PPM, ppm: PPM });
    await page.evaluate((objects) => window.__tpStore.setState({ objects }), ny);
  }
  await page.waitForTimeout(6000);
  await page.waitForFunction(() => window.__tpStore.getState().syncState === "synced", null, { timeout: 45000 }).catch(() => {});
  await page.screenshot({ path: path.join(mappa, "bord.png") });
  if (L.innretta) {
    await page.locator("[data-raunmynd-opna]:visible").first().click();
    await page.waitForFunction(() => window.__tpRaunmynd && document.querySelector("[data-raunmynd]"), null, { timeout: 40000 });
    for (const h of ["yfirlit", "framhlid", "salur", "afgreidsla"]) {
      const t = page.locator(`[data-raunmynd-horn="${h}"]`); if (!(await t.count())) { console.log("vantar sjónarhorn", h); continue; }
      await t.click(); await page.waitForTimeout(400);
      await page.waitForFunction(() => window.__tpRaunmynd.stada().syni >= 40, null, { timeout: 40000 }).catch(() => console.log("hægt", h));
      await page.screenshot({ path: path.join(mappa, `syn-${h}.png`) });
    }
  }
  const e = await stada(); console.log(SKRIFA ? "VISTAÐ" : "ÞURRKEYRSLA", JSON.stringify(e), "villur", villur.length); console.log([...log].join("\n"));
  if (nytt) console.log(`${BASE}/kjarni/turbopaint?bord=${nytt}&ham=husgerd${L.innretta ? "&syn=mynd" : ""}`);
  await b.close(); if (villur.length || e.sky !== "synced") process.exit(1);
})().catch((e) => { console.error(e.message); process.exit(1); });
