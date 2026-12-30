#!/usr/bin/env node
// audit-skjalasnid-reikningur — keyrir próf reikningsins í nýja útlitinu (10, 233, 602, 604) sem hluta af öryggisnetinu.
//
// AF HVERJU: 30.12.2026 mældi netvörður að hvorki audit-all né CI keyrðu þessi próf. Víxlað einingaverð og upphæð á PDF-inu sem
// fer til kúnna, tóm PDF-skrá og texti af reikningi í villuskránni gáfu samt „All 92 green". 233 ber enga sjálfsprófun á sýnilega
// skjalinu í keyrslu, svo prófið er eina vörnin gegn tölu í röngum reit. Prófin keyra raunverulega skriftutexta gegn gerviskjali og
// tilbúnum sölum; þau lesa ekkert úr grunninum og sækja ekkert af netinu.
//
// GRÆNT: öll próf standast.  RAUTT: eitt eða fleiri falla (nöfn þeirra prentuð), eða prófin keyrðu ekki.
'use strict';
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const SKRAR = ['test/skjalasnid-reikningur.test.cjs', 'test/skjalasnid.test.cjs'];
let alls = 0; const raud = [];
for (const s of SKRAR) {
  const r = spawnSync(process.execPath, ['--test', '--test-timeout=20000', path.join(__dirname, '..', s)], { encoding: 'utf8', timeout: 50000 });
  const linur = (String(r.stdout || '') + String(r.stderr || '')).split(/\r?\n/);
  // lokalínur prófakeyrslunnar: „ℹ tests 22" (spec) eða „# tests 22" (tap)
  const tala = k => { const m = linur.map(l => l.match(/^[^0-9]*(tests|pass|fail) ([0-9]+)\s*$/)).find(x => x && x[1] === k); return m ? +m[2] : null; };
  const n = tala('tests'), stodust = tala('pass');
  // pass === tests: próf sem rennur út á tíma telst hvorki fallið né staðið (fail 0) og má ekki sleppa í gegn
  if (r.status === 0 && n > 0 && tala('fail') === 0 && stodust === n) { alls += n; continue; }
  raud.push('  ' + s + ': ' + (n == null ? 'keyrði ekki til enda' : stodust + ' af ' + n + ' standast'));
  [...new Set(linur.filter(l => /^\s*(✖|not ok)/.test(l) && !/failing tests/.test(l)).map(l => '    ' + l.trim().slice(0, 200)))].slice(0, 10).forEach(l => raud.push(l));
}
if (!raud.length) { console.log('audit-skjalasnid-reikningur: ' + alls + ' próf standast — GREEN'); process.exit(0); }
console.log('RED: reikningurinn í nýja útlitinu (10/233/602/604). Keyrðu: node --test ' + SKRAR.join(' '));
raud.forEach(l => console.log(l));
process.exit(1);
