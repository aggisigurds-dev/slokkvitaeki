// Vörðurinn tools/audit-uttekt-afslattarhopur-gogn.cjs á tilbúnum gögnum (24.12.2026). Hver leið sem afsláttur berst á
// reikning á að vera græn, og sami reikningur án hennar rauður. Engin gögn úr grunninum hér.
const test = require('node:test');
const assert = require('node:assert');
const { daema } = require('../tools/audit-uttekt-afslattarhopur-gogn.cjs');

const HOPAR = [
  { id: 1, tier_name: 'Prósentuhópur', virkt: true, created_at: '2026-09-01T00:00:00+00:00', ext_service_pct: 25, ext_refill_pct: 25, hardware_purchase_pct: 25 },
  { id: 2, tier_name: 'Fastverðshópur', virkt: true, created_at: '2026-09-01T00:00:00+00:00', ext_service_verd: 2000, hardware_purchase_pct: 25 },
  { id: 3, tier_name: 'Aðeins ný tæki', virkt: true, created_at: '2026-09-01T00:00:00+00:00', hardware_purchase_pct: 20 },
];
const felag = (id, x) => Object.assign({ id, nafn: 'Félag ' + id, kennitala: '100000-000' + id, afslattur_pct: 0, discount_tier_id: null, deleted_at: null }, x);
const lina = (desc, verd, x) => Object.assign({ desc, qty: 1, unit_price_ex_vat: verd }, x);
let nr = 0;
const sala = (customer_id, linur, x) => Object.assign({ id: ++nr, num: 'R-T' + nr, customer_id, customer_kt: null, afslattur: 0, linur, is_credit: false, credit_of: null, source: 'uttekt', created_at: '2026-10-01T10:00:00+00:00' }, x);
const YF = 'Yfirferð · Duft 6 kg. ABC yfirferð', NY = 'Nýtt · Duft 6 kg. ABC Slökkvitæki';
const dom = (fy, solur, grunnlina) => daema({ fy, hopar: HOPAR, solur }, grunnlina || {});

test('A: allar fjórar leiðir afsláttar eru gildar', () => {
  const p = [felag(1, { discount_tier_id: 1 })], v = [felag(1, { discount_tier_id: 2 })];
  assert.deepStrictEqual(dom(p, [sala(1, [lina(YF + ' · −25% afsl.', 2540)])]).a, []);
  assert.deepStrictEqual(dom(p, [sala(1, [lina(YF, 3387)], { afslattur: 1000 })]).a, []);
  assert.deepStrictEqual(dom(p, [sala(1, [lina(YF, 3387, { discount_pct: 25 })])]).a, []);
  assert.deepStrictEqual(dom(v, [sala(1, [lina(YF, 2000)])]).a, []);
});

test('A: fullt verð hjá félagi í hópi er rautt — bæði prósentu- og fastverðshópi', () => {
  assert.strictEqual(dom([felag(1, { discount_tier_id: 1 })], [sala(1, [lina(YF, 3387)])]).a.length, 1);
  assert.strictEqual(dom([felag(1, { discount_tier_id: 2 })], [sala(1, [lina(YF, 3387)])]).a.length, 1);
});

test('A: aðeins flokkar sem hópurinn gefur kjör á, aðeins sala eftir stofnun hópsins, aldrei kreditfærð sala', () => {
  const f = [felag(1, { discount_tier_id: 3 })];
  assert.deepStrictEqual(dom(f, [sala(1, [lina(YF, 3387)])]).a, []);
  assert.strictEqual(dom(f, [sala(1, [lina(NY, 10887)])]).a.length, 1);
  assert.deepStrictEqual(dom(f, [sala(1, [lina(NY, 10887)], { created_at: '2026-08-20T00:00:00+00:00' })]).a, []);
  const s = sala(1, [lina(NY, 10887)]);
  assert.deepStrictEqual(dom(f, [s, sala(1, [], { is_credit: true, credit_of: s.id, source: null })]).a, []);
});

test('B1: staður án kjara er rauður hvort sem systirin ber prósentu eða hóp; staður í hópi er ekki „0 %"', () => {
  const kt = { kennitala: '200000-0001' };
  assert.strictEqual(dom([felag(1, { ...kt, afslattur_pct: 15 }), felag(2, kt)], []).b1.length, 1);
  assert.strictEqual(dom([felag(1, { ...kt, discount_tier_id: 1 }), felag(2, kt)], []).b1.length, 1);
  assert.deepStrictEqual(dom([felag(1, { ...kt, afslattur_pct: 15 }), felag(2, { ...kt, discount_tier_id: 1 })], []).b1, []);
  assert.deepStrictEqual(dom([felag(1, { ...kt, afslattur_pct: 15 }), felag(2, { ...kt, deleted_at: '2026-10-01' })], []).b1, []);
});

test('B2: systir á annarri kt í sama hópi telst — reikningur frá því áður en hópurinn varð til hverfur ekki', () => {
  const fy = [felag(1, { discount_tier_id: 1 }), felag(2, { discount_tier_id: 1 })];
  const D = dom(fy, [sala(1, [lina(YF, 3387)], { afslattur: 900, created_at: '2026-08-10T00:00:00+00:00' }), sala(2, [lina(YF, 3387)], { created_at: '2026-08-20T00:00:00+00:00' })]);
  assert.deepStrictEqual([D.a.length, D.b2.length], [0, 1]);
});

test('B2: borið saman eftir tegund — stök afsláttarlína, inneign og önnur tegund eru ekki kjör', () => {
  const kt = { kennitala: '200000-0001' }, fy = [felag(1, kt), felag(2, kt)];
  const x = () => sala(2, [lina(NY, 10887)], { created_at: '2026-10-02T00:00:00+00:00' });
  assert.strictEqual(dom(fy, [sala(1, [lina(NY + ' · −15% afsl.', 9254)]), x()]).b2.length, 1);
  assert.deepStrictEqual(dom(fy, [sala(1, [lina(NY + ' · −50% afsl.', 5443), lina(NY, 10887)]), x()]).b2, []);
  assert.deepStrictEqual(dom(fy, [sala(1, [lina(NY + ' · −100% afsl.', 0)]), x()]).b2, []);
  assert.deepStrictEqual(dom(fy, [sala(1, [lina(YF + ' · −15% afsl.', 2879)]), x()]).b2, []);
});

test('B2: beri staðurinn sjálfur kjör nægir afsláttur systur í annarri tegund; þekkt tilvik sést áfram en fellir ekki', () => {
  const kt = { kennitala: '200000-0001' }, fy = [felag(1, kt), felag(2, { ...kt, afslattur_pct: 15 })];
  const s = [sala(1, [lina('Duft 2 kg. ABC hleðsla', 4193)], { source: 'pos', afslattur: 780 }), sala(2, [lina(YF, 3387)], { created_at: '2026-10-02T00:00:00+00:00' })];
  assert.strictEqual(dom(fy, s).b2.length, 1);
  const D = dom(fy, s, { [s[1].num]: 'bíður' });
  assert.deepStrictEqual([D.b2.length, D.thekkt.length], [0, 1]);
});
