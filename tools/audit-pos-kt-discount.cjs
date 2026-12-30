#!/usr/bin/env node
/* Regression net — POS applies fyrirtaeki.afslattur_pct (2026-08-25).
 *
 * lookupKt used to .eq('kennitala', digits-only). DB stores hyphenated kts
 * (420187-1499), so the query returned 0 rows, fell through to RSK with 0%,
 * and overwrote the 15% patch 114 had already painted on the customer card.
 *
 * Proves:
 *   (1) SOURCE: lookupKt queries both dash and digits forms, keeps limit(20),
 *       walk-in 999999 still short-circuits, pickBest prefers pinned co_id.
 *   (2) DATA: a known hyphenated company with a discount is found by the
 *       dual-form query (Colas Gullhella 15%).
 *
 * 24.12.2026: Colas fór úr afslattur_pct í afsláttarhóp 09.12.2026 (afslattur_pct = 0, hópurinn ber 15 %). Karfan fær hann
 * þá úr 296 (fetchTierFor → applyCart), ekki úr lookupKt. Vörðurinn krafðist prósentunnar og var rauður á réttum gögnum.
 * Nú gildir ANNAÐHVORT prósenta á félaginu EÐA virkur hópur sem gefur prósentu — og leið hópsins í körfuna er lesin líka,
 * því bresti hún er 15 % farið án þess að afslattur_pct segi frá.
 *
 * Read-only, publishable key. Does not call Payday.
 */
const fs = require('fs');
const path = require('path');

const SUPA = 'https://osfdzskyvisifcwyjkuk.supabase.co';
const KEY  = 'sb_publishable_YVpznM5EK01qOdevQwOcIg_rMjTkT7f';
const SRC = fs.readFileSync(path.join(__dirname, '..', 'js', 'pos.js'), 'utf8');

function fail(msg) {
  console.log('RED: ' + msg);
  process.exit(1);
}

const lookupFn = SRC.slice(SRC.indexOf('function lookupKt'), SRC.indexOf('function invalidateVorur') > 0 ? 0 : SRC.length);
// lookupKt starts after invalidateVorur in the file — grab from function lookupKt to Per-line helpers
const start = SRC.indexOf('function lookupKt');
const end = SRC.indexOf('function lineDiscPct', start);
const lookup = start >= 0 ? SRC.slice(start, end > 0 ? end : start + 8000) : '';

if (!lookup) fail('pos.js lookupKt not found.');
if (!/9999999999/.test(lookup)) fail('lookupKt lost the walk-in 999999-9999 short-circuit.');
if (!/kennitala\.eq\.' \+ dash/.test(lookup)) {
  fail('lookupKt no longer queries hyphenated kennitala — cart discount would fall through to RSK 0%.');
}
if (!/kennitala\.eq\.' \+ kt/.test(lookup)) {
  fail('lookupKt no longer queries digits-only kennitala as well.');
}
if (!/\.limit\(20\)/.test(lookup)) fail('lookupKt dropped .limit(20) — pagination audit would fire.');
if (/\.maybeSingle\(/.test(lookup)) fail('lookupKt uses maybeSingle — multi-site Colas would error and lose the discount.');
if (!/pinnedId/.test(lookup)) fail('lookupKt pickBest no longer prefers the pinned site co_id.');

const ups = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '114-unified-pos-search.js'), 'utf8');
if (!/posState\.discount_pct\s*=\s*\+m\.afslattur_pct/.test(ups)) {
  fail('114 selectCustomer does not copy afslattur_pct into cart discount_pct.');
}

// Hópurinn verður að rata í körfuna: 296 flettir honum upp á báðum rithætti kt og skrifar línuprósentuna.
const hop = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '296-afslattarhopar.js'), 'utf8');
const pat = (hop.match(/function ktPatterns[\s\S]{0,400}?\n  }/) || [''])[0];
if (!/slice\(0, ?6\)[\s\S]*slice\(6\)/.test(pat)) fail('296 ktPatterns no longer builds the hyphenated kennitala — the group lookup would miss every company.');
if (!/from\('fyrirtaeki'\)\.select\('discount_tier_id'\)\.in\('kennitala', pats\)/.test(hop)) fail('296 fetchTierFor no longer reads discount_tier_id by kennitala.');
if (!/l\.disc_pct = pct/.test(hop)) fail('296 applyCart no longer writes the group discount onto cart lines.');

// Eftir fetch: exitCode + return, aldrei process.exit (libuv-hrun á Windows, útkóði 127).
const raudt = (msg) => { console.log('RED: ' + msg); process.exitCode = 1; };
const les = async (slod) => (await fetch(`${SUPA}/rest/v1/${slod}`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } })).json();

(async () => {
  const r = await fetch(
    `${SUPA}/rest/v1/fyrirtaeki?or=(kennitala.eq.420187-1499,kennitala.eq.4201871499)&deleted_at=is.null&select=id,nafn,afslattur_pct,discount_tier_id,kennitala`,
    { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } }
  );
  const rows = await r.json();
  if (!Array.isArray(rows) || !rows.length) return raudt('dual-form query returned 0 Colas rows — hyphenated kt lookup is broken.');
  const gull = rows.find(x => x.id === 218);
  if (!gull) return raudt('Colas Gullhella #218 missing from dual-form result.');
  let hopur = null;
  if (gull.discount_tier_id) {
    const t = await les('discount_tiers?select=tier_name,virkt,ext_service_pct,ext_refill_pct,hardware_purchase_pct&id=eq.' + gull.discount_tier_id);
    hopur = Array.isArray(t) && t[0] && t[0].virkt !== false ? t[0] : null;
  }
  const hopPct = hopur ? Math.max(+hopur.ext_service_pct || 0, +hopur.ext_refill_pct || 0, +hopur.hardware_purchase_pct || 0) : 0;
  if (!(+gull.afslattur_pct > 0) && !(hopPct > 0)) return raudt('Gullhella ber hvorki afslattur_pct né virkan afsláttarhóp — 15 % ná ekki í körfuna.');
  const digitsOnly = await fetch(
    `${SUPA}/rest/v1/fyrirtaeki?kennitala=eq.4201871499&select=id`,
    { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } }
  ).then(x => x.json());
  if (Array.isArray(digitsOnly) && digitsOnly.length > 0) {
    console.log('(info) digits-only kt rows exist; dual-form still required for hyphenated majority.');
  }
  console.log(`Colas sites via dual-form: ${rows.length} · Gullhella #218 = ${hopPct > 0 ? 'hópurinn „' + hopur.tier_name + '" ' + hopPct : gull.afslattur_pct}%`);
  console.log('GREEN: POS lookupKt finds hyphenated kt and the discount (percentage or group) reaches the cart.');
})().catch(e => raudt(String(e && e.message || e)));
