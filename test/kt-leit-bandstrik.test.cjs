// Próf: fjórar dauðar kt-leitir í söluleiðum (110, 121×2, 142) — verkefni 1b8bb874.
//   node --test test/kt-leit-bandstrik.test.cjs
// Kennitölu-dálkarnir geyma BANDSTRIK; leitirnar báru hreinar tölur saman við þá og fundu aldrei neitt.
// Það sem má ALDREI bila eftir að leitin lifnaði:
//   · sala.customer_id (vísar á fyrirtaeki) fær aðeins EINKVÆMAN lifandi stað — aldrei giskað, aldrei id úr vidskiptavinir;
//   · hreinsunartólið (110) eyðir ekki röð sem á sölur.
// Gögnin eru tilbúin (repóið er opið).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const les = (n) => fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', n), 'utf8');
const KT = '000000-1119';

// Gervi-Supabase sem síar í alvöru á eq/is, svo hreinar tölur finna ekkert (eins og á þjóninum).
function hermdur(toflur) {
  const skrif = [];
  const SB = {
    from(tafla) {
      const q = { sia: [], adgerd: null, gogn: null, mork: null, einn: null };
      const k = {
        select() { q.adgerd = q.adgerd || 'select'; return k; },
        insert(g) { q.adgerd = 'insert'; q.gogn = g; return k; },
        update(g) { q.adgerd = 'update'; q.gogn = g; return k; },
        delete() { q.adgerd = 'delete'; return k; },
        eq(a, b) { q.sia.push([a, b]); return k; },
        is(a, b) { q.sia.push([a, b]); return k; },
        in() { return k; }, limit(n) { q.mork = n; return k; }, range() { return k; }, order() { return k; },
        single() { q.einn = 'single'; return k; }, maybeSingle() { q.einn = 'maybe'; return k; },
        then(res, rej) {
          let svar;
          if (q.adgerd !== 'select') {
            skrif.push({ tafla, adgerd: q.adgerd, gogn: q.gogn, sia: q.sia });
            svar = { error: null, data: q.adgerd === 'insert' ? Object.assign({ id: 900 }, q.gogn) : null };
          } else {
            let r = (toflur[tafla] || []).filter((x) => q.sia.every(([a, b]) => (x[a] === undefined ? null : x[a]) === b));
            if (q.mork) r = r.slice(0, q.mork);
            if (q.einn) svar = r.length > 1 ? { data: null, error: { message: 'margar raðir' } } : { data: r[0] || null, error: null };
            else svar = { data: r, error: null };
          }
          return Promise.resolve(svar).then(res, rej);
        },
      };
      return k;
    },
  };
  return { SB, skrif };
}

async function afhending(toflur, kt, nafn, coId = null) {
  const { SB, skrif } = hermdur(toflur);
  const win = { DB: { sb: SB, cache: { jobs: [] } }, SaleEditor: { erIPayday: () => false } };
  win.window = win;
  vm.runInNewContext(les('121-pickup-checkout.js'), { window: win, DB: win.DB, document: { querySelector() { return null; }, getElementById() { return null; }, addEventListener() {} },
    console: { log() {}, warn() {}, error() {} }, setTimeout() {}, clearTimeout() {}, alert() {} });
  const sala = { id: 5, num: 'R-000005', status: 'drog', customer_id: coId, customer_nafn: 'Staðgreitt', linur: [{ desc: 'Yfirferð', qty: 1, unit_price_ex_vat: 1000, vsk_pct: 24 }], athugasemdir: '' };
  await win.PickupCheckout._sendSala.finalizePickup({ num: 'R-000005-V1', customer: 'Staðgreitt' }, sala, [{ checked: true, unit: { id: 1, serial: 'A' } }], [], 'kort', null, { kt, nafn: nafn || '' }, 0, 0, '', false);
  return skrif.find((s) => s.tafla === 'solur' && s.adgerd === 'update').gogn;
}

test('121: einkvæmt fyrirtæki finnst þótt slegið sé án bandstriks — customer_id og nafn', async () => {
  const g = await afhending({ fyrirtaeki: [{ id: 7, nafn: 'Prófun ehf', kennitala: KT, deleted_at: null }] }, '0000001119');
  assert.strictEqual(g.customer_id, 7);
  assert.strictEqual(g.customer_nafn, 'Prófun ehf');
  assert.strictEqual(g.customer_kt, KT);
});

test('121: margir staðir á sömu kt → ekki giskað; vidskiptavinir-id fer aldrei í customer_id', async () => {
  const margir = { fyrirtaeki: [{ id: 7, nafn: 'Staður A', kennitala: KT, deleted_at: null }, { id: 8, nafn: 'Staður B', kennitala: KT, deleted_at: null }] };
  assert.strictEqual((await afhending(margir, KT)).customer_id, null);
  const adeinsVid = { fyrirtaeki: [], vidskiptavinir: [{ id: 55, nafn: 'Jón Prófsson', kennitala: KT }] };
  const g = await afhending(adeinsVid, KT);
  assert.strictEqual(g.customer_id, null);
  assert.strictEqual(g.customer_nafn, 'Jón Prófsson');
});

test('121: sala sem tengir þegar við stað heldur honum — forfyllta kt-in getur verið greiðandans', async () => {
  const g = await afhending({ fyrirtaeki: [{ id: 7, nafn: 'Greiðandi ehf', kennitala: KT, deleted_at: null }] }, KT, 'Staður', 8);
  assert.strictEqual(g.customer_id, 8);
  assert.strictEqual(g.customer_kt, KT);
});

test('142: sölu-ritillinn tengir einkvæmt fyrirtæki, annars ekkert', async () => {
  const m = /if \(ktClean\.length === 10 && ktClean !== '9999999999' && !_sale\.customer_id\) \{[\s\S]*?\n    \}\n/.exec(les('142-sale-editor.js'));
  assert.ok(m, 'blokkin fannst í 142');
  const keyra = async (rodir, ktClean) => {
    const c = { SB: hermdur({ fyrirtaeki: rodir }).SB, _sale: { customer_id: null }, ktClean };
    await vm.runInNewContext('(async () => {' + m[0] + '})()', c);
    return c._sale.customer_id;
  };
  const einn = [{ id: 7, kennitala: KT, deleted_at: null }, { id: 9, kennitala: KT, deleted_at: '2026-01-01' }];
  assert.strictEqual(await keyra(einn, '0000001119'), 7);
  assert.strictEqual(await keyra([{ id: 7, kennitala: KT, deleted_at: null }, { id: 8, kennitala: KT, deleted_at: null }], '0000001119'), null);
  assert.strictEqual(await keyra([{ id: 7, kennitala: '999999-9999', deleted_at: null }], '9999999999'), null);
});

async function hreinsun(toflur) {
  const { SB, skrif } = hermdur(toflur);
  const win = { DB: { sb: SB, fetchAll: async () => toflur.fyrirtaeki } };
  vm.runInNewContext(les('110-cleanup-pos-walkins.js'), { window: win, DB: win.DB, document: { getElementById() { return null; } }, console: { log() {} }, setInterval() {} });
  return { nidurstada: await win.CleanupPosWalkins.run(), skrif };
}

test('110: viðskiptavinur sem er til er notaður (ekki tvískráður)', async () => {
  const { skrif } = await hreinsun({ fyrirtaeki: [{ id: 7, nafn: 'Staðgreitt', kennitala: KT }], vidskiptavinir: [{ id: 55, kennitala: KT }], solur: [] });
  assert.strictEqual(skrif.filter((s) => s.tafla === 'vidskiptavinir').length, 0);
  assert.deepStrictEqual(skrif.map((s) => s.adgerd + ' ' + s.tafla), ['delete fyrirtaeki']);
});

test('110: ný skráning fær bandstrik; röð með sölur er ekki snert', async () => {
  const ny = await hreinsun({ fyrirtaeki: [{ id: 7, nafn: 'Staðgreitt', kennitala: KT }], vidskiptavinir: [], solur: [] });
  assert.strictEqual(ny.skrif.find((s) => s.tafla === 'vidskiptavinir').gogn.kennitala, KT);
  const medSolu = await hreinsun({ fyrirtaeki: [{ id: 7, nafn: 'Staðgreitt', kennitala: KT }], vidskiptavinir: [], solur: [{ id: 1, customer_id: 7 }] });
  assert.deepStrictEqual(medSolu.skrif, []);
  assert.strictEqual(medSolu.nidurstada.skipped, 1);
});
