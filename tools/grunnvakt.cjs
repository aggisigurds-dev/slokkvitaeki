'use strict';
// Grunnvaktin, varaleiðin (24.12.2026). Aðalvaktin er netlify/functions/grunnvakt-cron.cjs. Þessi er keyrð af GitHub
// (.github/workflows/grunnvakt.yml), þ.e. UTAN Supabase og Netlify, og nær því líka útfalli á Netlify. GitHub keyrir áætlanir seint og
// óreglulega (mælt 18.–23.12: áætlun kl. 06:10 fór af stað kl. 11:53 til 14:56). Falli keyrslan sendir GitHub eiganda repósins póst. Engin leyndarmál: opinberi lykillinn er lesinn úr js/config.js.
//   node tools/grunnvakt.cjs           → 0 = allt svarar · 1 = eitthvað er niðri (tvær mælingar í röð)
const fs = require('fs'), path = require('path');
const { grunnurSvarar, nidriBaedi, tvimaela } = require('../netlify/functions/_grunnvakt.cjs');
const BID_MS = Number(process.env.GRUNNVAKT_BID_MS || 60000), TIMI_MS = 20000;

function stillingar(texti) {
  const url = /SUPABASE_URL\s*=\s*['"]([^'"]+)/.exec(texti), lykill = /SUPABASE_KEY\s*=\s*['"]([^'"]+)/.exec(texti);
  if (!url || !lykill) throw new Error('js/config.js: SUPABASE_URL eða SUPABASE_KEY fannst ekki');
  return { url: url[1], lykill: lykill[1] };
}

async function main() {
  const st = stillingar(fs.readFileSync(path.join(__dirname, '..', 'js', 'config.js'), 'utf8'));
  if (process.env.GRUNNVAKT_URL) st.url = process.env.GRUNNVAKT_URL; // prófun
  const nidri = await tvimaela(st, { timi: TIMI_MS, bid: BID_MS, segja: (l) => console.log(l) });
  if (!nidri.length) return 0;
  console.log(`::error title=${nidri.join(' og ')} svarar ekki::Tvær mælingar í röð. Staðan: https://status.supabase.com og https://www.netlifystatus.com`);
  return 1;
}
module.exports = { stillingar, grunnurSvarar, nidriBaedi };
if (require.main === module) main().then((k) => { process.exitCode = k; }, (e) => { console.error(e); process.exitCode = 1; });
