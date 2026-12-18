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

module.exports = { skra };
