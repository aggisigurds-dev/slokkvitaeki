'use strict';
// Kjarni Grunnvaktarinnar (24.12.2026): svarar gagnagrunnurinn, og svara vefirnir tveir? Notaður á tveimur stöðum:
//   netlify/functions/grunnvakt-cron.cjs  — aðalvaktin, á 15 mín. fresti, sendir póst beint (snertir ekki grunninn)
//   tools/grunnvakt.cjs                   — varaleið á GitHub, fyrir það þegar Netlify er sjálft niðri
// Svar úr Postgres sjálfum telst líf, líka „aðgangi hafnað" (42501): þá var grunnurinn spurður. Höfnun í gáttinni sannar ekkert.
function grunnurSvarar(status, meginmal) {
  if (status >= 200 && status < 300) return true;
  return (status === 401 || status === 403) && /"code"\s*:\s*"42501"/.test(meginmal || '');
}
async function saekja(url, hausar, timi) {
  const t0 = Date.now();
  try {
    const r = await fetch(url, { headers: hausar || {}, signal: AbortSignal.timeout(timi || 20000) });
    return { status: r.status, meginmal: (await r.text()).slice(0, 400), ms: Date.now() - t0 };
  } catch (e) { return { status: 0, meginmal: String((e && e.name) || e), ms: Date.now() - t0 }; }
}
async function maela(st, timi) {
  const [g, a, b] = await Promise.all([
    saekja(st.url + '/rest/v1/kerfi?select=*&limit=1', { apikey: st.lykill, authorization: 'Bearer ' + st.lykill }, timi),
    saekja('https://slokkvitaeki.netlify.app/build.json?v=' + Date.now(), null, timi),
    saekja('https://brunaholf.netlify.app/build.json?v=' + Date.now(), null, timi),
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
// Tvær mælingar með hléi. Skilar heitum þess sem svaraði í hvorugri. `maelir` og `sofa` eru sett inn í prófum.
async function tvimaela(st, { timi, bid, maelir = maela, sofa = (ms) => new Promise((r) => setTimeout(r, ms)), segja = () => {} }) {
  const m1 = await maelir(st, timi);
  m1.forEach((m) => segja(lina(m)));
  if (m1.every((m) => m.ok)) return [];
  await sofa(bid);
  const m2 = await maelir(st, timi);
  segja('— önnur mæling');
  m2.forEach((m) => segja(lina(m)));
  return nidriBaedi(m1, m2);
}
module.exports = { grunnurSvarar, saekja, maela, lina, nidriBaedi, tvimaela };
