'use strict';
// Grunnvaktin (24.12.2026). Svarar gagnagrunnurinn, og svara vefirnir tveir? Keyrð af GitHub (.github/workflows/grunnvakt.yml), þ.e. UTAN
// Supabase og Netlify: heilsupósturinn (daily-health) les Gmail-lykilinn úr sama grunni og þegir því einmitt þegar grunnurinn dettur út.
// Falli keyrslan sendir GitHub eiganda repósins póst. Engin leyndarmál: opinberi lykillinn er lesinn úr js/config.js.
//   node tools/grunnvakt.cjs           → 0 = allt svarar · 1 = eitthvað er niðri (tvær mælingar í röð)
const fs = require('fs'), path = require('path');
const BID_MS = Number(process.env.GRUNNVAKT_BID_MS || 60000), TIMI_MS = 20000;

function stillingar(texti) {
  const url = /SUPABASE_URL\s*=\s*['"]([^'"]+)/.exec(texti), lykill = /SUPABASE_KEY\s*=\s*['"]([^'"]+)/.exec(texti);
  if (!url || !lykill) throw new Error('js/config.js: SUPABASE_URL eða SUPABASE_KEY fannst ekki');
  return { url: url[1], lykill: lykill[1] };
}
// Svar úr Postgres sjálfum telst líf, líka „aðgangi hafnað" (42501): þá var grunnurinn spurður. Höfnun í gáttinni sannar ekkert.
function grunnurSvarar(status, meginmal) {
  if (status >= 200 && status < 300) return true;
  return (status === 401 || status === 403) && /"code"\s*:\s*"42501"/.test(meginmal || '');
}
async function saekja(url, hausar) {
  const t0 = Date.now();
  try {
    const r = await fetch(url, { headers: hausar || {}, signal: AbortSignal.timeout(TIMI_MS) });
    return { status: r.status, meginmal: (await r.text()).slice(0, 400), ms: Date.now() - t0 };
  } catch (e) { return { status: 0, meginmal: String((e && e.name) || e), ms: Date.now() - t0 }; }
}
async function maela(st) {
  const [g, a, b] = await Promise.all([
    saekja(st.url + '/rest/v1/kerfi?select=*&limit=1', { apikey: st.lykill, authorization: 'Bearer ' + st.lykill }),
    saekja('https://slokkvitaeki.netlify.app/build.json?v=' + Date.now()),
    saekja('https://brunaholf.netlify.app/build.json?v=' + Date.now()),
  ]);
  return [
    { hvad: 'Gagnagrunnurinn', ok: grunnurSvarar(g.status, g.meginmal), status: g.status, ms: g.ms },
    { hvad: 'Vefur Slökkvitækis', ok: a.status === 200, status: a.status, ms: a.ms },
    { hvad: 'Vefur Brunahólfs', ok: b.status === 200, status: b.status, ms: b.ms },
  ];
}
const lina = (m) => `${m.ok ? 'svarar' : 'SVARAR EKKI'} · ${m.hvad} · ${m.status || 'ekkert svar'} · ${m.ms} ms`;
// Niðri = sami hluti svarar ekki í BÁÐUM mælingum. Eitt hikst er ekki útfall.
const nidriBaedi = (m1, m2) => m2.filter((x) => !x.ok && m1.some((y) => y.hvad === x.hvad && !y.ok)).map((x) => x.hvad);

async function main() {
  const st = stillingar(fs.readFileSync(path.join(__dirname, '..', 'js', 'config.js'), 'utf8'));
  if (process.env.GRUNNVAKT_URL) st.url = process.env.GRUNNVAKT_URL; // prófun
  const m1 = await maela(st);
  m1.forEach((m) => console.log(lina(m)));
  if (m1.every((m) => m.ok)) return 0;
  await new Promise((r) => setTimeout(r, BID_MS));
  const m2 = await maela(st);
  console.log('— önnur mæling');
  m2.forEach((m) => console.log(lina(m)));
  const nidri = nidriBaedi(m1, m2);
  if (!nidri.length) return 0;
  console.log(`::error title=${nidri.join(' og ')} svarar ekki::Tvær mælingar í röð. Staðan: https://status.supabase.com og https://www.netlifystatus.com`);
  return 1;
}
module.exports = { stillingar, grunnurSvarar, nidriBaedi };
if (require.main === module) main().then((k) => { process.exitCode = k; }, (e) => { console.error(e); process.exitCode = 1; });
