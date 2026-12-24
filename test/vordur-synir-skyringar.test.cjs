// Skýringar kredit- og verkvarðanna (24.12.2026) á tilbúnum gögnum: aðeins sönnun í gögnunum þaggar tilvik, og það verður
// rautt aftur hverfi hún. Síðasta prófið keyrir vörðinn sjálfan með gervi-fetch og les útkóðann.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { spawnSync } = require('node:child_process');
const kredit = require('../tools/audit-kredit-an-endurgerdar.cjs');
const verk = require('../tools/audit-verk-an-reiknings.cjs');

const LINUR = [{ desc: 'Yfirferð · Duft 6 kg. ABC yfirferð', qty: 2 }, { desc: 'Akstur', qty: 1 }];
const sala = (id, x) => Object.assign({ id, num: 'R-T' + id, customer_id: 7, customer_nafn: 'Félag', linur: LINUR, status: 'final', is_credit: false, credit_of: null, hidden: false, created_at: '2026-11-10T10:00:00Z' }, x);
const nota = (id, af, x) => sala(id, Object.assign({ is_credit: true, credit_of: af, linur: LINUR.map(l => ({ ...l, qty: -l.qty })) }, x));
const rod = [{ num: 'R-T1', kredit_num: 'R-T2' }];
const kr = (...solur) => [...kredit.skyra(rod, solur).values()];

test('kredit: kreditfært verk sem stendur hvergi annars staðar er ÓSKÝRT', () => {
  assert.deepStrictEqual(kr(sala(1), nota(2, 1)), []);
});
test('kredit: sama verk á öðrum gildum reikningi sama staðar skýrir — líka með afsláttarmerki og viðbótarlínum', () => {
  assert.strictEqual(kr(sala(1), nota(2, 1), sala(3)).length, 1);
  assert.strictEqual(kr(sala(1), nota(2, 1), sala(3, { linur: [{ desc: 'Yfirferð · Duft 6 kg. ABC yfirferð · −15% afsl.', qty: 2 }, { desc: 'Nýtt · Teppi', qty: 1 }] })).length, 1);
});
test('kredit: endurgerðin skýrir EKKI sé hún kreditfærð, ógilt, drög, falin, á öðrum stað, með færri tækjum eða löngu síðar', () => {
  const o = [sala(1), nota(2, 1)];
  assert.deepStrictEqual(kr(...o, sala(3), nota(4, 3)), []);
  for (const x of [{ status: 'void' }, { status: 'drog' }, { hidden: true }, { customer_id: 8 }, { linur: [{ desc: LINUR[0].desc, qty: 1 }] }, { created_at: '2027-02-10T10:00:00Z' }])
    assert.deepStrictEqual(kr(...o, sala(3, x)), [], JSON.stringify(x));
});
test('kredit: ógilt nóta skýrir; prófunarreikningur aðeins sé hann falinn', () => {
  assert.strictEqual(kr(sala(1), nota(2, 1, { status: 'void' })).length, 1);
  const p = { customer_nafn: 'PRÓFUN A - Félag', customer_id: null };
  assert.strictEqual(kr(sala(1, { ...p, hidden: true }), nota(2, 1, { ...p, hidden: true })).length, 1);
  assert.deepStrictEqual(kr(sala(1, p), nota(2, 1, p)), []);
});
test('verk: par með gildri sölu skýrir; par án hennar, annað ár eða kreditfærð sala ekki', () => {
  const ny = [{ fyrirtaeki_id: 7, ar: 2026, manudur: 7 }], par = x => [Object.assign({ fyrirtaeki_id: 7, year: 2026, status: 'klarad', solur_id: 1 }, x)];
  assert.strictEqual(verk.skyra(ny, par(), [sala(1)]).size, 1);
  assert.strictEqual(verk.skyra(ny, par({ year: 2025 }), [sala(1)]).size, 0);
  assert.strictEqual(verk.skyra(ny, par({ status: 'vantar_reikning' }), [sala(1)]).size, 0);
  assert.strictEqual(verk.skyra(ny, par(), []).size, 0);
  assert.strictEqual(verk.skyra(ny, par(), [sala(1), nota(2, 1)]).size, 0);
  assert.strictEqual(verk.skyra(ny, par(), [sala(1, { status: 'void' })]).size, 0);
});
test('vörðurinn sjálfur: óskýrt fellir (1), skýrt ekki (0), brostin uppfletting fellir (1)', () => {
  const mappa = fs.mkdtempSync(path.join(os.tmpdir(), 'vordur-'));
  const gervi = path.join(mappa, 'g.cjs');
  fs.writeFileSync(gervi, `const G=JSON.parse(process.env.GERVI);globalThis.fetch=async u=>{u=String(u);const syn=u.includes('/v_kredit');
    if(!syn&&!G.solur)return{ok:false,status:500};return{ok:true,status:200,json:async()=>syn?G.syn:G.solur}};`);
  const keyra = (solur) => spawnSync(process.execPath, ['--require', gervi, path.join(__dirname, '../tools/audit-kredit-an-endurgerdar.cjs')],
    { encoding: 'utf8', env: Object.assign({}, process.env, { NODE_OPTIONS: '', GERVI: JSON.stringify({ syn: rod, solur }) }) });
  try {
    assert.strictEqual(keyra([sala(1), nota(2, 1)]).status, 1);
    assert.strictEqual(keyra([sala(1), nota(2, 1), sala(3)]).status, 0);
    assert.strictEqual(keyra(null).status, 1);
  } finally { fs.rmSync(mappa, { recursive: true, force: true }); }
});
