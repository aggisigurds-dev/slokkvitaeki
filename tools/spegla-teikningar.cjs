#!/usr/bin/env node
/* spegla-teikningar.cjs — speglar teikningar úr söfnum sem hleypa ekki erlendum netþjónum að (02.12.2026).
 *
 * teikningar.hafnarfjordur.is svarar Netlify/Vercel ekki (mælt 02.12.2026, sjá netlify/functions/_teikn-spegill.cjs), en
 * svarar íslenskri tengingu á ~50 ms. Þetta tól keyrir því á ÍSLENSKRI vél (skrifstofan / heimatölva): flettir upp blöðum
 * hússins um teikn-listi, sækir hverja skrá beint frá safninu og hleður henni í opinberu geymsluna
 * turbopaint/teikn-spegill/<hýsill>/<lykill>. teikn-pdf og teikn-blad sækja þaðan. Lykillinn kemur úr _teikn-spegill.cjs
 * (sama fall og föllin nota). Skrá sem er þegar í speglinum er ekki sótt aftur. Ekkert er yfirskrifað nema með --aftur.
 *
 *   K=<kaka> node tools/spegla-teikningar.cjs "Móberg 8" "Miðhella 4"
 *   K=<kaka> node tools/spegla-teikningar.cjs --skra heimilisfong.txt      # eitt heimilisfang í línu
 *   K=<kaka> node tools/spegla-teikningar.cjs --thurrt "Móberg 8"           # telur aðeins, hleður engu upp
 * Kakan (mynta: select kaka from innri.lotu_koku(10, 1);) fer ALDREI í skrá.
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const S = require('../netlify/functions/_teikn-spegill.cjs');

const K = process.env.K;
if (!K) { console.error('Vantar kökuna í K.'); process.exit(2); }
const BASE = (process.env.BASE || 'https://slokkvitaeki.netlify.app').replace(/\/$/, '') + '/.netlify/functions/';
const cfg = fs.readFileSync(path.join(__dirname, '..', 'js', 'config.js'), 'utf8');
const LYKILL = process.env.SUPABASE_SERVICE_ROLE_KEY || (cfg.match(/SUPABASE_KEY\s*=\s*["']([^"']+)/) || [])[1];
const args = process.argv.slice(2);
const thurrt = args.includes('--thurrt'), aftur = args.includes('--aftur');
let hus = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--skra');
const si = args.indexOf('--skra');
if (si >= 0) hus = hus.concat(fs.readFileSync(args[si + 1], 'utf8').split(/\r?\n/).map(s => s.trim()).filter(Boolean));
if (!hus.length) { console.error('Nefndu a.m.k. eitt heimilisfang.'); process.exit(2); }

const jget = async (u) => { const r = await fetch(u, { headers: { Cookie: 'hub_user=' + K }, signal: AbortSignal.timeout(40000) }); return { status: r.status, d: await r.json().catch(() => null) }; };
const TEG = { pdf: 'application/pdf', tif: 'image/tiff', tiff: 'image/tiff' };

async function blodHuss(adr) {
  let a = await jget(BASE + 'teikn-listi?heimilisfang=' + encodeURIComponent(adr));
  let rs = (a.d && a.d.results) || [];
  // 02.12.2026: heimilisföng félaga eru oft í þágufalli („Álfabergi 20, 221") sem Landeignaskrá finnur ekki
  // (97 af 218 Hfj-föngum). hus-upplysingar kann bæði föllin og skilar nefnifallinu — sama leið og 374 notar.
  if (!rs.length) {
    const hu = await jget(BASE.replace(/api\/$/, '.netlify/functions/') + 'hus-upplysingar?heimilisfang=' + encodeURIComponent(adr)).catch(() => ({}));
    const nf = hu.d && hu.d.eign && !hu.d.eign.oviss && hu.d.eign.label;
    if (nf) { adr = nf; a = await jget(BASE + 'teikn-listi?heimilisfang=' + encodeURIComponent(nf)); rs = (a.d && a.d.results) || []; }
  }
  const g = adr.toLowerCase();
  const e = rs.find(x => (x.label || '').toLowerCase().startsWith(g + ' ')) || rs[0];
  if (!e || !e.landnr) return { villa: 'staðfang fannst ekki (' + a.status + ')' };
  const l = await jget(BASE + 'teikn-listi?landnr=' + e.landnr + (e.svf ? '&heitinr=' + (e.heitinr || 0) + '&svf=' + e.svf : ''));
  return { label: e.label, rows: (l.d && l.d.results) || [] };
}

(async () => {
  let alls = 0, nytt = 0, til = 0, villur = 0;
  for (const adr of hus) {
    const b = await blodHuss(adr);
    if (b.villa) { console.log('✗', adr, '—', b.villa); villur++; continue; }
    const blod = b.rows.filter(x => { try { return S.LOKAR_ERLENDUM.has(new URL(x.infoUrl).hostname); } catch (_) { return false; } });
    console.log('•', b.label, '—', b.rows.length, 'blöð,', blod.length, 'úr lokuðu safni');
    for (const x of blod) {
      alls++;
      const pub = S.spegilSlod(x.infoUrl);
      if (!aftur) { const h = await fetch(pub, { method: 'HEAD' }).catch(() => null); if (h && h.status === 200) { til++; continue; } }
      if (thurrt) { console.log('   vantar', x.filename); continue; }
      const t0 = Date.now();
      const r = await fetch(x.infoUrl, { headers: { 'User-Agent': 'Slokkvitaeki-Teikning/1.0' }, signal: AbortSignal.timeout(60000) }).catch(e => ({ status: 0, villa: e.message }));
      if (r.status !== 200) { console.log('   ✗', x.filename, 'safnið svaraði', r.status, r.villa || '', '— er vélin á íslenskri tengingu?'); villur++; continue; }
      const baeti = Buffer.from(await r.arrayBuffer());
      const ext = (/\.([a-z]+)$/i.exec(x.filename || '') || [])[1] || 'pdf';
      const up = await fetch(S.upphalSlod(x.infoUrl), {
        method: 'POST',
        headers: { apikey: LYKILL, Authorization: 'Bearer ' + LYKILL, 'Content-Type': TEG[ext.toLowerCase()] || 'application/octet-stream', 'x-upsert': aftur ? 'true' : 'false', 'Cache-Control': 'max-age=31536000' },
        body: baeti,
      });
      if (!up.ok) { console.log('   ✗', x.filename, 'upphal', up.status, (await up.text()).slice(0, 140)); villur++; continue; }
      nytt++;
      console.log('   ✓', x.filename, (baeti.length / 1024).toFixed(0) + ' kB', (Date.now() - t0) + ' ms');
    }
  }
  console.log('\nAlls ' + alls + ' blöð úr lokuðum söfnum: ' + nytt + ' speglað núna, ' + til + ' þegar í speglinum, ' + villur + ' villur.');
  process.exit(villur ? 1 : 0);
})();
