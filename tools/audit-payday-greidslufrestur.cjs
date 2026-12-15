#!/usr/bin/env node
'use strict';
/* GREIÐSLUFRESTUR KÚNNA RÆÐUR GJALDDAGA OG EINDAGA Á PAYDAY-KRÖFUNNI.
 *
 * Af hverju (15.12.2026, Agnar + Center Hótel): payday-push.cjs reiknaði gjalddaga alltaf útgáfa+7 og eindaga +3 (10 dagar) og las aldrei
 * greiðsluskilmála kúnnans. Center samdi um 22 daga (pósturinn 04.12.2026). Nú ræður skilmálinn „Krafa í banka N dagar":
 * eindagi N dagar, gjalddagi N-3. Enginn fjöldi („Staðgreiðsla"), N < 10 eða N > 90 = óbreytt 7+3. FYRSTI skilmálinn sem hefur texta ræður
 * (staður á undan félagi) og skilmáli staðar/félags gildir aðeins ef kt passar við söluna (PK-skörun fyrirtaeki / customers_base).
 *
 * Mælir (án nets): hleður payday-push.cjs með frystum Date og keyrir greidslufrestDagar() og raunverulegt buildPayload() á dæmum.
 * Og að báðar uppflettingar (fyrirtaeki, customers_base) sæki greidsluskilmali — vanti dálkurinn skilar uppflettingin null og
 * „Vegna:", netfang og accountingCost hverfa af kröfunni án villu.
 * GRUNNLINA 0. Hækkaðu hana aldrei til að fá grænt.
 *
 * Keyrsla:  node tools/audit-payday-greidslufrestur.cjs
 */
const fs = require('fs');
const path = require('path');
const { createRequire } = require('module');

const GRUNNLINA = 0;
const skraSlod = path.join(__dirname, '..', 'netlify/functions/payday-push.cjs');
const src = fs.readFileSync(skraSlod, 'utf8');
const brot = [];

// 1) báðar uppflettingar sækja dálkinn
if (!/rest\/v1\/fyrirtaeki\?[^`]*select=[^`]*greidsluskilmali/.test(src)) brot.push('fetchFyrirtaeki sækir ekki greidsluskilmali');
if (!/rest\/v1\/customers_base\?[^`]*select=[^`]*greidsluskilmali/.test(src)) brot.push('fetchCustomerBase sækir ekki greidsluskilmali');

// 2) hlaða skránni með frystum Date (ekkert net: aðeins buildPayload og hjálparinn eru keyrð)
const FRYST = '2026-12-15T10:00:00Z';
function hlada() {
  const Real = Date;
  class FD extends Real {
    constructor(...a) { if (a.length === 0) super(FRYST); else super(...a); }
    static now() { return new Real(FRYST).getTime(); }
  }
  const req = createRequire(skraSlod);
  const fn = new Function('require', 'module', 'exports', 'process', 'Date',
    src + '\n;return { buildPayload: typeof buildPayload === "function" ? buildPayload : null, greidslufrestDagar: typeof greidslufrestDagar === "function" ? greidslufrestDagar : null };');
  const saved = { SUPABASE_URL: process.env.SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY };
  process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://x.invalid';
  process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'x';
  try { return fn(req, { exports: {} }, {}, process, FD); }
  finally { for (const k of Object.keys(saved)) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; } }
}

let M = null;
try { M = hlada(); } catch (e) { brot.push('payday-push.cjs hleðst ekki: ' + e.message); }

const KT = '450905-1430', ANNAD_KT = '500206-0310';
let fjoldi = 0;
if (M && (!M.buildPayload || !M.greidslufrestDagar)) brot.push('buildPayload eða greidslufrestDagar fannst ekki í payday-push.cjs');
else if (M) {
  const f = M.greidslufrestDagar;
  const D = (a, e, ...x) => { fjoldi++; const r = f(...x); if (r !== e) brot.push('greidslufrestDagar(' + JSON.stringify(x) + ') = ' + r + ', átti að vera ' + e + (a ? ' — ' + a : '')); };
  D('Center', 22, 'Krafa í banka 22 dagar');
  D('óbreytt 10 (190 félög)', 10, 'Krafa í banka 10 dagar');
  D('mánaðaruppgjör', 10, 'Krafa í banka 10 dagar - Mánaðaruppgjör');
  D('260 félög', 10, 'Staðgreiðsla');
  D('N < 10 styttir aldrei', 10, 'Krafa í banka 9 dagar');
  D('N > 90 ekki tekið', 10, 'Krafa í banka 91 dagar');
  D('tómt', 10, '');
  D('null', 10, null);
  D('óskilgreint', 10);
  D('texti án fjölda', 10, 'Annað');
  D('fyrsti með texta ræður: staður „Staðgreiðsla" erfir ekki 22 frá félagi', 10, 'Staðgreiðsla', 'Krafa í banka 22 dagar');
  D('tómur staður → félag ræður', 22, '', 'Krafa í banka 22 dagar');
  D('null staður → félag ræður', 22, null, 'Krafa í banka 22 dagar');
  D('staður á undan félagi', 22, 'Krafa í banka 22 dagar', 'Krafa í banka 10 dagar');

  const sala = (kt) => ({ id: 1, linur: [{ nafn: 'X', magn: 1, verd: 1000, vsk: 24 }], customer_kt: kt, customer_nafn: 'Center Hótel - Miðgarður', customer_id: 192, source: 'pos' });
  const fel = (kt, skilmali) => ({ id: 146, nafn: 'Center Hótel', kennitala: kt, netfang: 'a@b.is', heimilisfang: 'X 1', simi: '5551234', greidsluskilmali: skilmali });
  const stadur = (kt, skilmali) => ({ id: 192, nafn: 'Center Hótel - Miðgarður', kennitala: kt, stadur_nr: 1, heimilisfang: 'Y 2', netfang: 'c@d.is', greidsluskilmali: skilmali });
  const dagar = (p) => {
    const d = (s) => Math.round((new Date(s + 'T00:00:00Z') - new Date(p.invoiceDate + 'T00:00:00Z')) / 864e5);
    return [d(p.dueDate), d(p.finalDueDate)];
  };
  const B = (lysing, kt, felag, site, vaent) => {
    fjoldi++;
    let r;
    try { r = dagar(M.buildPayload(JSON.parse(JSON.stringify(sala(kt))), felag, { mode: 'draft', site })); } catch (e) { brot.push('buildPayload kastaði (' + lysing + '): ' + e.message); return; }
    if (r[0] !== vaent[0] || r[1] !== vaent[1]) brot.push('buildPayload (' + lysing + ') gaf gjalddaga/eindaga [' + r + '], átti að vera [' + vaent + ']');
  };
  const SJO = [7, 10], TUTTUGU_OG_TVO = [19, 22];
  B('Center staður 22, kt passar', KT, fel(KT, ''), stadur(KT, 'Krafa í banka 22 dagar'), TUTTUGU_OG_TVO);
  B('Center félag 22, enginn staður', KT, fel(KT, 'Krafa í banka 22 dagar'), null, TUTTUGU_OG_TVO);
  B('Center félag 22, staður án skilmála', KT, fel(KT, 'Krafa í banka 22 dagar'), stadur(KT, null), TUTTUGU_OG_TVO);
  B('staður 10 dagar', KT, fel(KT, ''), stadur(KT, 'Krafa í banka 10 dagar'), SJO);
  B('Staðgreiðsla á félagi', ANNAD_KT, fel(ANNAD_KT, 'Staðgreiðsla'), null, SJO);
  B('enginn skilmáli', ANNAD_KT, fel(ANNAD_KT, null), null, SJO);
  B('staður með RANGRI kt má ekki ráða', KT, fel(KT, ''), stadur(ANNAD_KT, 'Krafa í banka 22 dagar'), SJO);
  B('félag með RANGRI kt (PK-skörun) má ekki ráða', KT, fel(ANNAD_KT, 'Krafa í banka 22 dagar'), null, SJO);
  B('staður og félag með rangri kt', KT, fel(ANNAD_KT, 'Krafa í banka 22 dagar'), stadur(ANNAD_KT, 'Krafa í banka 22 dagar'), SJO);
}

if (brot.length > GRUNNLINA) {
  console.log('❌ RAUTT payday-greiðslufrestur: ' + brot.length + ' brot (grunnlína ' + GRUNNLINA + ')');
  brot.forEach(b => console.log('  - ' + b));
  process.exit(1);
}
console.log('✅ GRÆNT payday-greiðslufrestur: skilmáli kúnna ræður eindaga (Center 22 → [19,22]), allt annað óbreytt 7+3 (' + fjoldi + ' dæmi, kt-hlið á stað og félagi)');
