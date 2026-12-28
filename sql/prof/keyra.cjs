#!/usr/bin/env node
/* Setur föll úr SQL-skrá inn í próf (public. → pg_temp.) og prentar SQL-ið sem keyrt er í SQL-ritlinum / execute_sql.
 *   node sql/prof/keyra.cjs sql/2026-12-27_audit_vernd_undirlyklar.sql sql/prof/audit_vernd_undirlyklar.prof.sql */
const fs = require('fs');
const [, , foll, prof] = process.argv;
if (!foll || !prof) { console.error('Vantar: <skrá með föllum> <prófskrá>'); process.exit(2); }
let s = fs.readFileSync(foll, 'utf8');
// Flutningsskrá sem líka breytir lifandi töflum merkir þann hluta sem prófið má keyra; aðeins hann fer inn.
const hluti = s.match(/^--§FOLL-BYRJAR§\r?\n([\s\S]*?)^--§FOLL-ENDAR§/m);
if (hluti) s = hluti[1].replace(/ on public\./g, ' on pg_temp.');
const f = s.replace(/^--.*$/gm, '').replace(/function public\./g, 'function pg_temp.');
if (hluti && /\bpublic\./.test(f)) { console.error('Merkti hlutinn vísar enn í public. — ekkert prentað'); process.exit(2); }
const p = fs.readFileSync(prof, 'utf8');
if (!p.includes('--§FOLL§')) { console.error('Prófskráin ber ekki merkið --§FOLL§'); process.exit(2); }
process.stdout.write(p.split('--§FOLL§').join(f));
