#!/usr/bin/env node
// audit-afslattarvordur — keyrir próf afsláttarvarðarins (554) sem hluta af öryggisnetinu.
//
// AF HVERJU: 09.12.2026 fór vörðurinn í loftið með netlestur Á UNDAN lásnum á tveimur hnöppum sem stofna reikningsdrög
// (291 „＋ Stofna drög" og 274 „Klára skoðun"), svo tvísmellur á kalt minni stofnaði tvenn drög. Prófið var til en ekkert
// sjálfvirkt keyrði það: hvorki audit-all né CI keyra test/*.test.cjs. Þessi vörður gerir það, svo sami galli komist ekki
// aftur út ómældur. Prófið keyrir RAUNVERULEGAN texta smellihlustaranna gegn hermdu neti — það les ekkert úr grunninum.
//
// GRÆNT: öll próf standast.  RAUTT: eitt eða fleiri falla (nöfn þeirra prentuð).
'use strict';
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const skra = path.join(__dirname, '..', 'test', 'afslattarvordur.test.cjs');
const r = spawnSync(process.execPath, ['--test', '--test-timeout=30000', skra], { encoding: 'utf8', timeout: 120000 });
const linur = (String(r.stdout || '') + String(r.stderr || '')).split(/\r?\n/);
// lokalínur prófakeyrslunnar: „ℹ tests 22" (spec) eða „# tests 22" (tap)
const tala = (k) => { const m = linur.map((l) => l.match(/^[^0-9]*(tests|pass|fail) ([0-9]+)\s*$/)).find((x) => x && x[1] === k); return m ? +m[2] : null; };
const alls = tala('tests'), stodust = tala('pass'), fellu = tala('fail');
if (r.status === 0 && fellu === 0 && alls > 0) {
  console.log('audit-afslattarvordur: ' + stodust + ' af ' + alls + ' prófum standast — GREEN');
  process.exit(0);
}
console.log('RED: afsláttarvörðurinn (554) — ' + (fellu == null ? 'prófið keyrði ekki til enda' : fellu + ' af ' + alls + ' prófum falla') + '. Keyrðu: node --test test/afslattarvordur.test.cjs');
linur.filter((l) => /^\s*(✖|not ok)/.test(l)).slice(0, 12).forEach((l) => console.log('  ' + l.trim()));
process.exit(1);
