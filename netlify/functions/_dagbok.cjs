// _dagbok.cjs — Netlify-föll skrá hvað starfsmaður gerði í Dagbókina (18.12.2026).
//
// Kveikjur í grunninum (sql/2026-12-18_dagbok*.sql) sjá allt sem fer í töflurnar. ÞETTA er fyrir það sem engin tafla
// geymir: póstur sendur úr kerfinu (postur-senda.cjs). Kallar á rpc dagbok_skra_fall með þjónustulykli.
//
// REGLUR: skráning FELLIR ALDREI aðgerðina — allt er gleypt, tímamörk 2,5 s, skilar alltaf (aldrei kast).
// Aðeins efnislínan er skráð (hver, hvað, hvert) — engin meginmál, engin viðhengi, engir lyklar.

const FRESTUR_MS = 2500;

async function skra(f) {
  try {
    const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key || !f) return false;
    const r = await fetch(url + '/rest/v1/rpc/dagbok_skra_fall', {
      method: 'POST',
      headers: { apikey: key, Authorization: 'Bearer ' + key, 'content-type': 'application/json' },
      body: JSON.stringify({
        p_notandi_id: f.notandi_id == null ? null : f.notandi_id,
        p_notandi_nafn: f.notandi || null,
        p_flokkur: f.flokkur || 'annad',
        p_adgerd: f.adgerd || 'annad',
        p_tafla: f.tafla || null,
        p_rod_id: f.rod_id == null ? null : String(f.rod_id),
        p_fid: f.fid == null ? null : f.fid,
        p_felag: f.felag || null,
        p_lysing: String(f.lysing || '').slice(0, 480),
        p_upphaed: f.upphaed == null ? null : f.upphaed,
        p_villa: !!f.villa,
      }),
      signal: AbortSignal.timeout(FRESTUR_MS),
    });
    return r.ok;
  } catch (_) { return false; }
}

// merkja(tafla, rodId, event) — „þessi röð er í höndum <starfsmanns> næstu 3 mínúturnar". Föll sem skrifa á töflu með þjónustulykli
// (payday-push o.fl.) kalla á þetta ÁÐUR en þau skrifa, svo kveikjan í grunninum skrái nafn starfsmannsins í stað „Kerfi".
// Merkið er bundið við EINA röð og rennur út (dagbok_hver_setja). Gleypir allar villur og tekur aldrei meira en 2,5 s.
async function merkja(tafla, rodId, event) {
  try {
    const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key || !tafla || rodId == null || rodId === '') return false;
    let nafn = null;
    try { const sm = await require('./_starfshlid.cjs').starfsmadur(event); nafn = sm && sm.nafn; } catch (_) { /* nafnið er aukaatriði */ }
    if (!nafn) return false;
    const r = await fetch(url + '/rest/v1/rpc/dagbok_hver_setja', {
      method: 'POST',
      headers: { apikey: key, Authorization: 'Bearer ' + key, 'content-type': 'application/json' },
      body: JSON.stringify({ p_tafla: String(tafla), p_rod_id: String(rodId), p_notandi_id: null, p_notandi_nafn: String(nafn).slice(0, 80), p_sek: 180 }),
      signal: AbortSignal.timeout(FRESTUR_MS),
    });
    return r.ok;
  } catch (_) { return false; }
}

module.exports = { skra, merkja };
