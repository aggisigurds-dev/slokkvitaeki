// _teikn-listi-geymsla.cjs — síðasti teikningalisti hvers húss á Supabase (Agnar 28.12.2026: „vistaðu þetta á Supabase, hættu að láta mig
// alltaf sækja upp á nýtt"). Blöðin sjálf voru komin í spegilinn, en listinn yfir þau var aðeins til hjá bænum: þegar Hafnarfjörður lokaði
// yfir jólin var hvergi hægt að velja blað. teikn-listi vistar nú hvert svar með blöðum og skilar því þegar safnið er lokað.
'use strict';
const { GEYMSLA, FATA } = require('./_teikn-spegill.cjs');
const tala = (x) => String(x || '').replace(/\D/g, '') || '0';
const slod = (svf, landnr, heitinr) => 'teikn-listi/' + tala(svf) + '-' + tala(landnr) + '-' + tala(heitinr) + '.json';

async function vista(svf, landnr, heitinr, d) {
  const k = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!k || !d || d.geymt || !Array.isArray(d.results) || !d.results.length) return false;   // tómt svar yfirskrifar aldrei góðan lista
  try {
    const r = await fetch(GEYMSLA + '/storage/v1/object/' + FATA + '/' + slod(svf, landnr, heitinr), {
      method: 'POST', signal: AbortSignal.timeout(8000), body: JSON.stringify(d),
      headers: { apikey: k, Authorization: 'Bearer ' + k, 'Content-Type': 'application/json', 'x-upsert': 'true', 'Cache-Control': 'max-age=60' },
    });
    return r.ok;
  } catch (_) { return false; }
}
// safnLokad fylgir svarinu svo glugginn geti sagt hvaðan listinn kemur; null ef húsið hefur aldrei verið sótt
async function lesa(svf, landnr, heitinr, safnLokad) {
  try {
    const r = await fetch(GEYMSLA + '/storage/v1/object/public/' + FATA + '/' + slod(svf, landnr, heitinr), { signal: AbortSignal.timeout(6000) });
    const d = r.ok ? await r.json() : null;
    return d && Array.isArray(d.results) && d.results.length ? Object.assign(d, { geymt: true, safnLokad }) : null;
  } catch (_) { return null; }
}
module.exports = { slod, vista, lesa };
