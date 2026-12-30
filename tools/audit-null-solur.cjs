#!/usr/bin/env node
'use strict';
/* SALA SEM LOKAÐIST ÞEGJANDI Á 0 KR VIÐ AFHENDINGU.
 *
 * Af hverju (29.12.2026): sölur stóðu merktar greiddar á 0 kr. Tvær orsakir í 121 (Sótt): hakið var tekið af öllum tækjum og
 * glugginn spurði ekki, eða salan bar engar línur og glugginn sýndi verð verksins en vistaði 0 kr. Nú spyr glugginn og skrifar
 * „0 kr staðfest í glugganum" í athugasemdir. Lokuð 0 kr sala úr Sótt ÁN þeirrar línu fór því framhjá spurningunni.
 * Grunnlína: eldri raðirnar, óbreyttar að ósk Agnars. Hækkaðu hana aldrei til að fá grænt.
 *
 * Keyrsla:  node tools/audit-null-solur.cjs          (--listi sýnir númerin)
 */
const fs = require('fs');
const path = require('path');
const GRUNNLINA = 21;
const cfg = fs.readFileSync(path.join(__dirname, '..', 'js/config.js'), 'utf8');
const URL_ = (cfg.match(/SUPABASE_URL\s*=\s*["']([^"']+)/) || [])[1];
const KEY = (cfg.match(/SUPABASE_KEY\s*=\s*["']([^"']+)/) || [])[1];

async function lesa(q) {
  const r = await fetch(`${URL_}/rest/v1/${q}`, { headers: { apikey: KEY, Authorization: 'Bearer ' + KEY } });
  if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 160)}`);
  return r.json();
}
(async () => {
  // Tómt svar úr RLS liti út eins og „engin slík sala": salan verður að vera læsileg yfirhöfuð.
  if (!(await lesa('solur?select=id&status=eq.final&limit=1')).length) throw new Error('solur svarar tómu (vantar innskráningu)');
  const r = (await lesa('solur?select=num,athugasemdir&status=eq.final&samtals=eq.0&order=id&limit=1000'))
    .filter(s => /\[Sótt /.test(s.athugasemdir || '') && !/0 kr staðfest/.test(s.athugasemdir));
  if (process.argv.includes('--listi')) console.log('   ' + r.map(s => s.num).join(', '));
  if (r.length > GRUNNLINA) {
    console.log('RED: ' + r.length + ' sölur lokuðust á 0 kr við afhendingu án staðfestingar (grunnlína ' + GRUNNLINA + '). Sjá nullAth og linurUrVerkum í js/patches/121-pickup-checkout.js og `--listi`.');
    process.exit(1);
  }
  console.log('✅ GRÆNT null-sölur: ' + r.length + '/' + GRUNNLINA);
})().catch(e => { console.log('RED: gat ekki lesið — ' + e.message); process.exit(1); });
