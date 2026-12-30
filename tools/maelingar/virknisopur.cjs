// VIRKNISÓPUR — opnar hverja síðu appsins og safnar öllu sem bilar: JS-villum, köllum sem falla, auðum skjá, láréttu skruni á síma
// og „Sæki…" sem klárast aldrei. ÖLL skrif eru hleruð (POST/PATCH/PUT/DELETE fá tómt svar og fara aldrei út), nema lestrar-RPC.
// PW=<mappa playwright> X=<chrome-headless-shell> HUB_USER=<kaka uid 10> node tools/maelingar/virknisopur.cjs <port|slóð> <síða,síða,…> [simi]
// Mest TVO strauma í einu: fjórir sprengdu vafrana og fengu 504 frá lifandi föllum (30.12.2026).
// KALT=1: hver síða er opnuð af slóð eins og við endurhleðslu (listinn er þá #-heiti). Þannig fundust 30.12.2026 síður sem
// virkuðu af smelli en hengu á „Sæki…" eða „engin tenging" eftir endurhleðslu.
// HUB=1: Brunahólfs-vefurinn (flipar af #-slóð, stakar síður sem 'nafn.html') og Kjarni (slóðir sem byrja á '/'). Alltaf opnað kalt.
// BREMSA: 30.12.2026 kl. 01:08 fraus gagnagrunnurinn meðan sópurinn keyrði ofan á næturafritið. Fyrir hverja síðu er svartími
// grunnsins mældur; svari hann ekki innan 2,5 s er beðið, og hætt eftir fjórar tilraunir. Ekki keyra kl. 23:05, 01:05 né 05:05 UTC.
const { chromium } = require(process.env.PW);
const GRUNNUR = 'https://osfdzskyvisifcwyjkuk.supabase.co/rest/v1/kerfi?select=*&limit=1';
async function bremsa() {
  for (let i = 0; i < 4; i++) {
    const t = Date.now();
    const ok = await fetch(GRUNNUR, { headers: { apikey: process.env.SB_ANON || '' }, signal: AbortSignal.timeout(2500) }).then(r => r.status < 500, () => false);
    if (ok) return;
    console.log('… grunnurinn svarar hægt (' + (Date.now() - t) + ' ms), bíð'); await new Promise(x => setTimeout(x, 15000));
  }
  throw new Error('HÆTT: grunnurinn er undir álagi');
}
const HUB = !!process.env.HUB;
const [, , B0, LISTI, SIMI] = process.argv;
const B = /^\d+$/.test(B0) ? 'http://127.0.0.1:' + B0 : B0;
(async () => {
  const b = await chromium.launch({ executablePath: process.env.X });
  const c = await b.newContext(SIMI
    ? { viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, serviceWorkers: 'block',
        userAgent: 'Mozilla/5.0 (Linux; Android 15; SM-S942B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36' }
    : { viewport: { width: 1600, height: 900 }, serviceWorkers: 'block' });
  await c.addCookies([{ name: 'hub_user', value: process.env.HUB_USER, domain: new URL(B).hostname, path: '/' }]);
  await c.addInitScript(() => { Navigator.prototype.sendBeacon = () => true; });
  const p = await c.newPage();
  let sida = 'ræsing', villur = {}, fl = 0, sid = Date.now();
  const skra = (t, m) => { const k = t + ' · ' + String(m).replace(/\s+/g, ' ').slice(0, 260); ((villur[sida] = villur[sida] || {})[k] = (villur[sida][k] || 0) + 1); };
  await p.route(u => /supabase\.co\/|\/api\/|\/\.netlify\/functions\/|vercel\.app\//.test(u.href), async r => {
    const q = r.request();
    if (process.env.TEF && /\/api\/hub-adgangar$/.test(q.url())) await new Promise(x => setTimeout(x, +process.env.TEF));   // TEF=ms: hægt innskráningarsvar
    if (['GET', 'HEAD', 'OPTIONS'].includes(q.method()) || /\/auth\/v1\/|\/rpc\/(tv_|charlize_yfirlit|leita|v_|skr_stadreyndir|skr_maelabord)/.test(q.url())) return r.continue();
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '[]' });
  });
  p.on('pageerror', e => skra('JS-VILLA', (e.stack || e.message || e).slice(0, 260)));
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) skra('console', m.text()); });
  p.on('dialog', d => { skra('gluggi', d.message()); d.dismiss().catch(() => {}); });
  p.on('request', () => { fl++; sid = Date.now(); });
  p.on('requestfinished', () => { fl--; sid = Date.now(); });
  p.on('requestfailed', r => { fl--; sid = Date.now(); const f = (r.failure() || {}).errorText || ''; if (!/ABORTED/.test(f)) skra('NÁÐIST EKKI ' + f, r.url().slice(0, 170)); });
  p.on('response', r => { if (r.status() >= 400) skra('HTTP ' + r.status(), decodeURIComponent(r.url()).slice(0, 200)); });
  const kyrrt = async max => { const t = Date.now(); while (Date.now() - t < max) { await p.waitForTimeout(150); if (Date.now() - sid > 900 && fl <= 0 && Date.now() - t > 1800) return; } };
  if (!HUB) { await p.goto(B + '/', { waitUntil: 'commit' }); await kyrrt(20000); }
  for (const s of LISTI.split(',')) {
    sida = s;
    await bremsa();
    try {
      if (HUB) { await p.goto('about:blank'); fl = 0; await p.goto(B + '/' + (/\.html|\//.test(s) ? s.replace(/^\//, '') : '#' + s), { waitUntil: 'commit' }); await kyrrt(12000); }
      else if (process.env.KALT) { await p.goto('about:blank'); fl = 0; await p.goto(B + '/#' + s, { waitUntil: 'commit' }); await kyrrt(15000); }
      else if (/^company\/\d+$/.test(s)) await p.evaluate(id => { _openCompanySafe(id); }, +s.split('/')[1]);
      else await p.evaluate(v => { App.switchView(v); }, s);
    } catch (e) { skra('OPNUN BRÁST', e.message); continue; }
    await kyrrt(9000);
    const lesa = () => p.evaluate(HUB => {
      const v = HUB ? [document.querySelector('main, #main, #content') || document.body] : [...document.querySelectorAll('body > .view, body > [id^="view-"]')].filter(e => getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0);
      const t = v.map(e => (e.shadowRoot ? [...e.shadowRoot.children].filter(x => x.tagName !== 'STYLE').map(x => x.innerText || '').join('\n') : e.innerText || '')).join('\n');
      const saekir = (t.match(/^.*(Sæki|Hleð|Augnablik|Loading)[^\n]*(…|\.\.\.).*$/gmi) || []).slice(0, 3).map(x => x.trim().slice(0, 80));
      const rusl = (t.match(/[^\n]{0,40}\b(undefined|NaN|\[object Object\]|Invalid Date)\b[^\n]{0,40}/g) || []).slice(0, 4);
      const brast = (t.match(/^.*(brást|mistókst|náðist ekki|náði ekki|Villa:|Villa við|tókst ekki|engin[^\n]{0,20}tenging|ekki tilbúin|DB\.sb vantar)[^\n]*$/gmi) || []).slice(0, 3).map(x => x.trim().slice(0, 120));
      return { synir: HUB ? location.pathname + location.hash : v.map(e => e.id).join('+'), stafir: t.trim().length, ut: document.documentElement.scrollWidth - innerWidth, saekir, rusl, brast };
    }, HUB);
    // Grunur um auða eða hangandi síðu er aðeins staðfestur eftir allt að 20 s í viðbót — annars mælir sópurinn hægt net, ekki villu.
    let m = await lesa(); const t0 = Date.now();
    while ((m.stafir < 40 || m.saekir.length) && Date.now() - t0 < (HUB ? 9000 : 20000)) { await p.waitForTimeout(1000); m = await lesa(); }
    if (Date.now() - t0 > 3000) skra('HÆGT', Math.round((Date.now() - t0) / 1000) + ' s umfram kyrrð');
    if (m.stafir < 40) skra('AUÐ SÍÐA', m.synir + ' ' + m.stafir + ' stafir');
    if (SIMI && m.ut > 3) skra('LÁRÉTT SKRUN', m.ut + ' px');
    m.saekir.forEach(x => skra('KLÁRAST EKKI', x)); m.rusl.forEach(x => skra('RUSLTEXTI', x)); m.brast.forEach(x => skra('VILLUTEXTI', x));
    console.log((villur[s] ? '✗ ' : '✓ ') + s + ' [' + m.synir + '] ' + m.stafir);
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '/' + s.replace(/\W/g, '_') + (SIMI ? '-s' : '') + '.png' });
  }
  for (const [s, v] of Object.entries(villur)) { console.log('\n## ' + s); for (const [k, n] of Object.entries(v)) console.log('  ' + (n > 1 ? n + '× ' : '') + k); }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
