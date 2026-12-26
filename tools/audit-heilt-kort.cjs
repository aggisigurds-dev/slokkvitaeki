#!/usr/bin/env node
/* VÖRÐUR: heilt kort sent í vistun (24.12.2026).
 *
 * Rót: kort á borð við arsskodun_customers geyma eina færslu per félag og vistunin (85 → app_settings_merge) djúpsameinar.
 * Takki sem afritar ALLT kortið úr flipanum, breytir einu félagi og sendir kortið skrifar þá gamlar tölur yfir það sem aðrar
 * vélar hafa breytt síðan flipinn var opnaður, á hundruðum félaga í einu, og enginn sér það. Þetta var lagað í 153, 147, 111 og
 * víðar en lifði áfram í 157, 158, 534 og 553.
 *
 * RAUTT þegar kort í KORT er sent í AppSettings.save(…) og gildið er
 *   1. afrit af öllu kortinu:  Object.assign({}, …) · { ...x } · path(…) · asPath(…) · getList() — beint eða um breytu
 *   2. (aðeins arsskodun_customers) færsla sett á null: það þurrkar skoðunarmánuð og síðasta skoðunarár félagsins. Úrskráning
 *      fer um FyrirtaekjaThjonusta.setja(id, false, síða) í 157.
 * Rétt:  AppSettings.save({ arsskodun_customers: { [String(id)]: { reitur: gildi } } })
 *
 * Takmörk: gildi sem kemur inn sem fallbreyta eða save(patch) með tilbúnum hlut er ekki rakið (talið sem „órakið").
 * Keyrist sjálfkrafa í tools/audit-all.cjs. Próf: test/fyrirtaekjathjonusta-ein-faersla.test.cjs
 */
'use strict';
const fs = require('fs');
const path = require('path');

const KORT = ['arsskodun_customers', 'brunakerfi_customers', 'ferdathjonusta_customers', 'vatnsudakerfi_vinnuform', 'stigleidsla_vinnuform'];
const AFRIT = /^\(*\s*(?:Object\.assign\(|JSON\.parse\(|structuredClone\()|^\{\s*\.\.\.|\b(?:path|asPath|getList)\s*(?:\)\s*)?\(/;

// Texti frá `i` að samsvarandi lokun (strengir og athugasemdir sleppt).
function klippa(s, i) {
  let d = 0;
  for (let k = i; k < s.length; k++) {
    const c = s[k];
    if (c === "'" || c === '"' || c === '`') { for (k++; k < s.length && s[k] !== c; k++) if (s[k] === '\\') k++; continue; }
    if (c === '/' && s[k + 1] === '/') { k = s.indexOf('\n', k); if (k < 0) return s.slice(i); continue; }
    if (c === '/' && s[k + 1] === '*') { k = s.indexOf('*/', k) + 1; if (k < 1) return s.slice(i); continue; }
    if (c === '(' || c === '{' || c === '[') d++;
    else if (c === ')' || c === '}' || c === ']') { d--; if (d === 0) return s.slice(i, k + 1); }
  }
  return s.slice(i);
}
// Efsta lag hlutar: [lykill, gildi]
function reitir(hlutur) {
  const inn = hlutur.slice(1, -1), ut = []; let d = 0, fra = 0;
  const baeta = (t) => { const m = /^\s*(\[[\s\S]*?\]|'[^']*'|"[^"]*"|\w+)\s*:\s*([\s\S]*)$/.exec(t.replace(/^(\s*\/\/[^\n]*\n)+/, '')); if (m) ut.push([m[1].replace(/^\[|\]$/g, '').replace(/^['"]|['"]$/g, '').trim(), m[2].trim()]); };
  for (let k = 0; k < inn.length; k++) {
    const c = inn[k];
    if (c === '(' || c === '{' || c === '[') { const b = klippa(inn, k); k += b.length - 1; continue; }
    if (c === "'" || c === '"' || c === '`') { for (k++; k < inn.length && inn[k] !== c; k++) if (inn[k] === '\\') k++; continue; }
    if (c === ',' && d === 0) { baeta(inn.slice(fra, k)); fra = k + 1; }
  }
  baeta(inn.slice(fra));
  return ut;
}
// Síðasta úthlutun breytu á undan kallinu.
function skilgreining(s, nafn, adur) {
  const re = new RegExp('(?:const|let|var|,)\\s+' + nafn.replace(/\$/g, '\\$') + '\\s*=\\s*([^;\\n]*)', 'g');
  let m, sidast = null; while ((m = re.exec(s)) && m.index < adur) sidast = m[1];
  return sidast;
}
function finna(kodi, skra) {
  const villur = []; let kall = 0, orakid = 0; const re = /\.save\(/g; let m;
  while ((m = re.exec(kodi))) {
    const arg = klippa(kodi, m.index + 5).slice(1, -1).trim();
    if (arg[0] !== '{') continue;
    for (const [lykill, gildi] of reitir(arg)) {
      const uppl = KORT.includes(lykill) ? lykill : (/^\w+$/.test(lykill) ? (skilgreining(kodi, lykill, m.index) || '') : '');
      const kort = KORT.filter((k) => uppl === k || uppl.includes("'" + k + "'") || uppl.includes('"' + k + '"'));
      if (!kort.length) continue;
      kall++;
      const lina = kodi.slice(0, m.index).split('\n').length;
      let g = gildi;
      if (/^\w+$/.test(g)) { const sk = skilgreining(kodi, g, m.index); if (sk == null) { orakid++; continue; } g = sk.trim(); }
      if (AFRIT.test(g)) villur.push({ skra, lina, hvad: 'allt ' + kort.join('/') + '-kortið er sent', kodi: g.slice(0, 90) });
      else if (g[0] === '{' && kort.includes('arsskodun_customers') && reitir(g).some(([, v]) => v === 'null')) villur.push({ skra, lina, hvad: 'færsla í arsskodun_customers sett á null', kodi: g.slice(0, 90) });
    }
  }
  return { villur, kall, orakid };
}
module.exports = { finna, KORT };

if (require.main === module) {
  const rot = path.resolve(__dirname, '..');
  const skrar = [];
  for (const m of ['js', 'js/patches']) for (const f of fs.readdirSync(path.join(rot, m))) if (f.endsWith('.js')) skrar.push(m + '/' + f);
  let kall = 0, orakid = 0; const villur = [];
  for (const f of skrar) { const r = finna(fs.readFileSync(path.join(rot, f), 'utf8'), f); kall += r.kall; orakid += r.orakid; villur.push(...r.villur); }
  console.log('Heilt kort í vistun: ' + skrar.length + ' skrár · ' + kall + ' vistanir á félagakortum · ' + orakid + ' órakin');
  if (kall < 20) { console.log('❌ RAUTT — vörðurinn fann aðeins ' + kall + ' vistanir (voru yfir 40 24.12.2026); hann les kóðann ekki rétt lengur.'); process.exit(1); }
  if (villur.length) {
    console.log('❌ RAUTT — ' + villur.length + ' vistun(ir) skrifa yfir færslur annarra félaga:');
    villur.forEach((v) => console.log('   ' + v.skra + ':' + v.lina + ' — ' + v.hvad + ' · ' + v.kodi));
    console.log('   Sendu aðeins { [String(id)]: { reitur: gildi } }. Vistunin sameinar sjálf.');
    process.exit(1);
  }
  console.log('✅ GRÆNT — hver vistun sendir aðeins þá færslu sem breyttist.');
}
