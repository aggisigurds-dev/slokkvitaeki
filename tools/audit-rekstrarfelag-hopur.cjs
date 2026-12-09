#!/usr/bin/env node
/*
 * audit-rekstrarfelag-hopur.cjs — hver eign undir rekstrarfélagi sem ber afsláttarhóp ber SAMA hóp (gagnavörður).
 *
 * 09.12.2026. Afsláttarhópur er skráður á rekstrarfélag í `rekstrarfelag_afslattur`, en verðleiðirnar lesa
 * `fyrirtaeki.discount_tier_id` á HVERRI eign. Erfðakveikjurnar (fyrirtaeki_tier_erfa, customers_base_tier_erfa) eru
 * fyllingar-aðeins og keyra bara við nýja eign eða nýja tengingu — eign sem var til fyrir, eða var tengd framhjá
 * þeim, situr eftir án hóps og fær fullt verð þegjandi. Það gerðist tvisvar (mælt 09.12.2026): ein eign af ellefu
 * í einu félagi og allar eignir annars. Agnar sama dag: „þetta má alls ekki klikka nokkurntíman“.
 *
 * RAUTT ef:
 *   A  lifandi eign (deleted_at tómt) undir rekstrarfélagi með hóp ber annan hóp eða engan
 *   B  rekstrarfélag vísar á hóp sem er ekki til eða er óvirkur
 *   C  lesturinn skilar engu rekstrarfélagi með hóp, eða engri eign undir þeim (tómt svar úr RLS er ALDREI grænt)
 * GRUNNLÍNA 0 frávik (mælt 09.12.2026: þrjú rekstrarfélög með hóp, 42 eignir, 0 frávik).
 *
 * Read-only. Notar publishable-lykilinn eins og hinir gagnaverðirnir; audit-all skiptir honum út fyrir
 * starfsmannatákn (_sb-preload.cjs). Engar kúnnatölur hér — aðeins auðkenni raða.
 */
'use strict';
const SUPA = 'https://osfdzskyvisifcwyjkuk.supabase.co';
const KEY = 'sb_publishable_YVpznM5EK01qOdevQwOcIg_rMjTkT7f';

async function get(slod) {
  const r = await fetch(`${SUPA}/rest/v1/${slod}`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } });
  if (!r.ok) throw new Error(slod.split('?')[0] + ' HTTP ' + r.status);
  return r.json();
}
async function allar(slod) {
  let out = [];
  for (let fra = 0; ; fra += 1000) {
    const d = await get(slod + '&offset=' + fra + '&limit=1000');
    if (!Array.isArray(d)) throw new Error(slod.split('?')[0] + ' skilaði ekki fylki');
    out = out.concat(d);
    if (d.length < 1000) break;
  }
  return out;
}

// Hreint fall svo prófið geti keyrt það án nets. Skilar { raud: [...], yfirlit: [...] }.
function meta({ hopar, tiers, baser, eignir }) {
  const raud = [];
  const yfirlit = [];
  if (!Array.isArray(hopar) || !hopar.length) { raud.push('C: ekkert rekstrarfélag með afsláttarhóp fannst — tómt svar er ekki grænt'); return { raud, yfirlit }; }
  const tierMap = new Map((tiers || []).map((t) => [String(t.id), t]));
  const rfAfBase = new Map((baser || []).filter((b) => b.rekstrarfelag).map((b) => [String(b.id), b.rekstrarfelag]));
  let eignirAlls = 0;
  hopar.forEach((h) => {
    const t = tierMap.get(String(h.discount_tier_id));
    if (!t) raud.push(`B: rekstrarfélagið „${h.rekstrarfelag}“ vísar á hóp ${h.discount_tier_id} sem er ekki til`);
    else if (t.virkt === false) raud.push(`B: rekstrarfélagið „${h.rekstrarfelag}“ vísar á óvirkan hóp ${h.discount_tier_id}`);
    const minar = (eignir || []).filter((e) => !e.deleted_at && rfAfBase.get(String(e.customer_base_id)) === h.rekstrarfelag);
    const fravik = minar.filter((e) => String(e.discount_tier_id == null ? '' : e.discount_tier_id) !== String(h.discount_tier_id));
    eignirAlls += minar.length;
    yfirlit.push(`${h.rekstrarfelag}: ${minar.length - fravik.length}/${minar.length} eignir bera hóp ${h.discount_tier_id}`);
    fravik.forEach((e) => raud.push(`A: eign ${e.id} undir „${h.rekstrarfelag}“ ber ${e.discount_tier_id == null ? 'engan hóp' : 'hóp ' + e.discount_tier_id}, á að bera hóp ${h.discount_tier_id}`));
  });
  if (!eignirAlls) raud.push('C: engin eign fannst undir rekstrarfélögum með hóp — tómt svar er ekki grænt');
  return { raud, yfirlit };
}

async function main() {
  const hopar = await allar('rekstrarfelag_afslattur?select=rekstrarfelag,discount_tier_id&order=rekstrarfelag');
  const tiers = await allar('discount_tiers?select=id,virkt&order=id');
  const baser = await allar('customers_base?select=id,rekstrarfelag&rekstrarfelag=not.is.null&order=id');
  const eignir = await allar('fyrirtaeki?select=id,customer_base_id,discount_tier_id,deleted_at&customer_base_id=not.is.null&order=id');
  const { raud, yfirlit } = meta({ hopar, tiers, baser, eignir });
  yfirlit.forEach((l) => console.log('   ' + l));
  if (raud.length) {
    console.log(`RED: ${raud.length} frávik — eign undir rekstrarfélagi ber ekki hóp félagsins:`);
    raud.slice(0, 40).forEach((l) => console.log('   ' + l));
    console.log('   Lagfæring: Rekstrarfélög → afsláttarhópur → vista aftur (175 applyRekfBase bakfyllir eignirnar).');
    process.exit(1);
  }
  console.log(`GREEN: ${hopar.length} rekstrarfélög með hóp, allar eignir bera hóp félagsins.`);
}

if (require.main === module) main().catch((e) => { console.log('RED: lestur brást — ' + (e && e.message)); process.exit(1); });
module.exports = { meta };
