#!/usr/bin/env node
/* teikn-spegill-vakt.cjs — tæmir speglunarbiðröðina teikn_spegill_bidrod (02.12.2026).
 *
 * teikningar.hafnarfjordur.is svarar ekki erlendum netþjónum (mælt 02.12.2026, sjá netlify/functions/_teikn-spegill.cjs).
 * Þegar teikn-pdf / teikn-blad finna blað sem er ekki í speglinum skrá þau slóðina í biðröðina. Þessi vakt keyrir á
 * ÍSLENSKRI vél (Skrifstofutölvan, DESKTOP-509MN7M — alltaf kveikt) úr Task Scheduler á mínútu fresti
 * („Slokkvitaeki TeiknSpegill", conhost --headless, ekkert nýtt tilvik meðan eldra keyrir) og vinnur í ~55 s:
 * sækir hverja slóð beint frá safninu og hleður í turbopaint/teikn-spegill/<lykill> (sami lykill og föllin nota).
 * Skoðarinn (451) reynir sjálfkrafa aftur á 6–8 s fresti (í ~1,5 mín) og birtir blaðið um leið og það lendir.
 *
 * TAKTUR (24.12.2026): vaktin spurði á 3 s fresti allan sólarhringinn, 25.826 köll á dag, þótt biðröðin sé nær alltaf tóm.
 * Nú 15 s þegar ekkert bíður og 3 s í 2 mín eftir síðasta blað (sá sem flettir teikningum opnar fleiri). Versta bið við
 * skjáinn: 15 s + niðurhal + 8 s í skoðaranum, um 25 s fyrir fyrsta blaðið; næstu blöð eins og áður (~12 s).
 *
 *   node tools/teikn-spegill-vakt.cjs            # ein umferð (~55 s), eins og Task Scheduler keyrir hana
 *   node tools/teikn-spegill-vakt.cjs --einu     # tæmir það sem er í biðröð núna og hættir
 *
 * Service-lykill: SUPABASE_SERVICE_ROLE_KEY í umhverfinu, annars úr C:\Users\Slokkvitaeki\luna-bridge\.env (sama vél).
 * Lykillinn fer ALDREI í þetta repó (það er opinbert).
 */
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const S = require('../netlify/functions/_teikn-spegill.cjs');

function lesaLykil() {
  if (process.env.SUPABASE_SERVICE_ROLE_KEY) return process.env.SUPABASE_SERVICE_ROLE_KEY;
  const env = process.env.LUNA_ENV || 'C:\\Users\\Slokkvitaeki\\luna-bridge\\.env';
  try {
    const m = /^\s*SUPABASE_SERVICE_ROLE_KEY\s*=\s*"?([^"\r\n]+)"?/m.exec(fs.readFileSync(env, 'utf8'));
    return m ? m[1].trim() : '';
  } catch (_) { return ''; }
}
const LYKILL = lesaLykil();
const H = { apikey: LYKILL, Authorization: 'Bearer ' + LYKILL };
const REST = S.GEYMSLA + '/rest/v1/teikn_spegill_bidrod';
const TEG = { pdf: 'application/pdf', tif: 'image/tiff', tiff: 'image/tiff' };
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Slokkvitaeki-Teikning/1.0';
const HAMARK_MS = 55000, HAMARK_TILR = 5;
const HRATT_MS = 3000, KYRRT_MS = 15000, HRATT_EFTIR_VINNU_MS = 2 * 60000;
// Umferðin lifir í ~55 s, svo tíminn á síðasta blaði geymist í skrá milli umferða (aðeins taktur, engin gögn).
const MERKI = path.join(os.tmpdir(), 'teikn-spegill-vinna');
const sidastaVinna = () => { try { return fs.statSync(MERKI).mtimeMs; } catch (_) { return 0; } };
const bidtimi = (nu, vinna) => (nu - vinna < HRATT_EFTIR_VINNU_MS ? HRATT_MS : KYRRT_MS);
// Lokaður teikningavefur svarar 200 með vefsíðu. Hún má aldrei lenda í speglinum sem teikning.
const erVefsida = (tegund, baeti) => /text\/html/i.test(tegund || '') || /^\s*<(!doctype|html)/i.test(baeti.subarray(0, 200).toString('latin1'));
const einu = process.argv.includes('--einu');
const t0 = Date.now();
const bida = (ms) => new Promise((r) => setTimeout(r, ms));
const LOG = path.join(__dirname, '..', '..', 'teikn-spegill-vakt.log');   // utan repós
function skra(t) { const l = new Date().toISOString() + ' ' + t; console.log(l); try { fs.appendFileSync(LOG, l + '\n'); } catch (_) {} }

async function merkja(slod, gogn) {
  await fetch(REST + '?slod=eq.' + encodeURIComponent(slod), {
    method: 'PATCH', headers: { ...H, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify(gogn), signal: AbortSignal.timeout(10000),
  }).catch(() => {});
}

async function spegla(rod) {
  const slod = rod.slod;
  // þegar í speglinum? (t.d. spegla-teikningar.cjs náði því á undan)
  try {
    const h = await fetch(S.spegilSlod(slod), { method: 'HEAD', signal: AbortSignal.timeout(8000) });
    if (h.status === 200) { await merkja(slod, { lokid_at: new Date().toISOString(), villa: null }); return 'til'; }
  } catch (_) {}
  const ext = (/\.([A-Za-z0-9]{2,5})$/.exec(new URL(slod).pathname) || [])[1] || '';
  try {
    const r = await fetch(slod, { headers: { 'User-Agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(30000) });
    if (r.status !== 200) throw new Error('safnið svaraði ' + r.status);
    const baeti = Buffer.from(await r.arrayBuffer());
    if (erVefsida(r.headers.get('content-type'), baeti)) {
      // ekki talið sem tilraun: eftir fimm slíkar næðist blaðið aldrei aftur. Næsta opnun setur það aftur í biðröð.
      await merkja(slod, { lokid_at: new Date().toISOString(), villa: 'teikningavefurinn er lokaður (vefsíða í stað skjals)' });
      return 'LOKAÐ: vefsíða í stað skjals';
    }
    if (baeti.length < 200) throw new Error('of lítil skrá (' + baeti.length + ' bæti)');
    const up = await fetch(S.upphalSlod(slod), {
      method: 'POST',
      headers: { ...H, 'Content-Type': TEG[ext.toLowerCase()] || 'application/octet-stream', 'x-upsert': 'true', 'Cache-Control': 'max-age=31536000' },
      body: baeti, signal: AbortSignal.timeout(60000),
    });
    if (!up.ok) throw new Error('upphal ' + up.status + ' ' + (await up.text()).slice(0, 120));
    await merkja(slod, { lokid_at: new Date().toISOString(), villa: null, baeti: baeti.length });
    return 'speglað ' + Math.round(baeti.length / 1024) + ' kB';
  } catch (e) {
    const tilr = (rod.tilraunir || 0) + 1;
    // 5. misheppnaða tilraun: lokið (með villu) svo hún hringsóli ekki — ný beiðni frá teikn-pdf opnar hana aftur
    await merkja(slod, { tilraunir: tilr, villa: String((e && e.message) || e).slice(0, 300), ...(tilr >= HAMARK_TILR ? { lokid_at: new Date().toISOString() } : {}) });
    return 'VILLA (' + tilr + '): ' + ((e && e.message) || e);
  }
}

async function umferd() {
  if (!LYKILL) { console.error('Vantar SUPABASE_SERVICE_ROLE_KEY.'); process.exit(2); }
  let unnid = 0;
  while (Date.now() - t0 < HAMARK_MS) {
    let radir = [];
    try {
      const r = await fetch(REST + '?select=slod,tilraunir&lokid_at=is.null&tilraunir=lt.' + HAMARK_TILR + '&order=bedid_at.desc&limit=8', { headers: H, signal: AbortSignal.timeout(10000) });
      radir = r.ok ? await r.json() : [];
      if (!r.ok) skra('biðröð svaraði ' + r.status);
    } catch (e) { skra('biðröð: ' + ((e && e.message) || e)); }
    if (!radir.length) { if (einu) break; await bida(bidtimi(Date.now(), sidastaVinna())); continue; }
    try { fs.writeFileSync(MERKI, ''); } catch (_) {}
    // nýjustu fyrst (sá sem bíður við skjáinn), 4 í einu
    for (let i = 0; i < radir.length; i += 4) {
      const hluti = radir.slice(i, i + 4);
      const nidur = await Promise.all(hluti.map(spegla));
      hluti.forEach((x, j) => skra(nidur[j] + ' · ' + x.slod));
      unnid += hluti.length;
    }
  }
  if (unnid) skra('umferð lokið: ' + unnid + ' blöð á ' + Math.round((Date.now() - t0) / 1000) + ' s');
}
if (require.main === module) umferd();
module.exports = { bidtimi, erVefsida, spegla, HRATT_MS, KYRRT_MS };
