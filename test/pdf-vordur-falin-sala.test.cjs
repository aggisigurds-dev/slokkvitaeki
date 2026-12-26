// Próf: reikninga-PDF vörðurinn (482) býr ekki til skjal fyrir falda sölu (24.12.2026).
//   node --test test/pdf-vordur-falin-sala.test.cjs
//
// AF HVERJU: skjali falinnar prófunarsölu var eytt, en vörðurinn sá „sölu án PDF" og bjó skjalaröðina til aftur sama dag.
// Það sem má ALDREI gerast: falin sala fái nýtt afrit; sýnileg sala án afrits sleppi í gegn.
// Öll gögn eru tilbúin (repóið er opinbert).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'js/patches/482-reikninga-pdf-vordur.js'), 'utf8');

test('falin sala er ekki talin vanta PDF, sýnileg sala er það', async () => {
  const solur = [
    { id: 1, num: 'R-1', customer_id: 11, hidden: false, status: 'final', greitt_med: 'reikningur' },
    { id: 2, num: 'R-2', customer_id: 12, hidden: true, status: 'final', greitt_med: 'reikningur' },
    { id: 3, num: 'R-3', customer_id: 13, status: 'final', greitt_med: 'reikningur' },
  ];
  const q = (data) => { const o = {}; ['select', 'eq', 'or', 'not', 'order', 'limit', 'gte', 'in'].forEach((k) => { o[k] = () => o; }); o.then = (a, b) => Promise.resolve({ data }).then(a, b); return o; };
  const win = { DB: { sb: { from: (t) => q(t === 'solur' ? solur : []) } }, CompanyAttachments: { list: () => [] } };
  vm.runInNewContext(SRC, { window: win, DB: win.DB, CompanyAttachments: win.CompanyAttachments, console, setTimeout: () => {}, Date, Promise,
    document: { readyState: 'loading', addEventListener() {}, getElementById: () => null } });
  const f = await win.ReikningaPdfVordur.finna();
  assert.deepEqual([...f.vantar.map((s) => s.num)], ['R-1', 'R-3']);
});
