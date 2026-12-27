#!/usr/bin/env node
/* Setur föll úr SQL-skrá inn í próf (public. → pg_temp.) og prentar SQL-ið sem keyrt er í SQL-ritlinum / execute_sql.
 *   node sql/prof/keyra.cjs sql/2026-12-27_audit_vernd_undirlyklar.sql sql/prof/audit_vernd_undirlyklar.prof.sql */
const fs = require('fs');
const [, , foll, prof] = process.argv;
if (!foll || !prof) { console.error('Vantar: <skrá með föllum> <prófskrá>'); process.exit(2); }
const f = fs.readFileSync(foll, 'utf8').replace(/^--.*$/gm, '').replace(/function public\./g, 'function pg_temp.');
const p = fs.readFileSync(prof, 'utf8');
if (!p.includes('--§FOLL§')) { console.error('Prófskráin ber ekki merkið --§FOLL§'); process.exit(2); }
process.stdout.write(p.split('--§FOLL§').join(f));
