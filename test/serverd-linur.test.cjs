// Línusérverð úr Sérverð-flipa rekstrarfélags: hópurinn ber sérverð einnar línu (tier.extra._serverd) og ALLIR sem verðleggja lesa það.
//   node --test test/serverd-linur.test.cjs
//
// AF HVERJU: Agnar 16.12.2026: „kanski ættu fyrirtækin að lesa úr þessum flipa … ef við þurfum að breyta einhverju er það næstum
// ómögulegt" og „með bestu lausnina". Verð einnar línu hjá félagi bjó í reikningum og skýrslum sem slegin voru inn í höndunum.
// Það sem má aldrei bila: (1) sérverð línu gengur framar prósentu/fasta verði flokksins og gildir aðeins á þá línu, (2) línu sem er
// ekki með sérverð er reiknuð nákvæmlega eins og áður, (3) sérverð á brunakerfislínu (b:) lekur aldrei á vöru með sama heiti í Sölu,
// (4) vistun skrifar aðeins `_serverd`, ber updated_at saman og skráir í audit_log, (5) hópavistun (296) þurrkar sérverðin ekki út,
// (6) afsláttarvörðurinn mælir línuna á móti sérverðinu en ekki hópprósentunni.
// Hópurinn hér er TILBÚINN — engin raunveruleg kjör viðskiptavinar eiga heima í opinberu repói.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ROT = path.join(__dirname, '..');
const les = (p) => fs.readFileSync(path.join(ROT, p), 'utf8');

function hlada() {
  const w = { console: { log() {}, warn() {} } };
  w.window = w; w.self = w;
  vm.createContext(w);
  vm.runInContext(les('js/discount-engine.js'), w, { filename: 'discount-engine.js' });
  vm.runInContext(les('js/patches/554-afslattarvordur.js'), w, { filename: '554.js' });
  vm.runInContext(les('js/patches/578-rekstrarfelag-serverd.js'), w, { filename: '578.js' });
  w.DiscountEngine.setExtraCategories([
    { key: 'brunakerfi', label: 'Brunakerfisþjónusta', kw: 'brunakerf|viðvörunarkerf|vidvorunarkerf', sort: 1 },
    { key: 'akstur_vinna', label: 'Akstur og vinna', kw: 'akstur|vinna|rafvirkjavinn|tímavinn|timavinn|dagvinn|yfirvinn', sort: 9 },
  ]);
  return w;
}
const W = hlada(), E = W.DiscountEngine, V = W.AfslattarVordur, S = W.RekfServerd;

const SV = {
  'v:7': { pct: 40, verd: null, heimild: 'prófun', ts: '2026-12-16T10:00:00Z' },
  'v:8': { pct: null, verd: 2500, heimild: 'prófun' },
  'v:9': { pct: null, verd: 99999, heimild: 'of hátt' },
  'b:skoðun á bjöllum / sírenum': { pct: 35, verd: null, heimild: 'prófun' },
  'b:samantekt og gerð skoðunarskýrslu': { pct: null, verd: 4000, heimild: 'prófun' },
};
const tier = (sv) => ({ id: 5, tier_name: 'Prófhópur', virkt: true, ext_service_pct: '20', ext_refill_pct: '25', general_service_pct: '20', hardware_purchase_pct: '20',
  extra: Object.assign({ brunakerfi: { pct: 20, verd: null } }, sv ? { _serverd: sv } : {}) });
const T = tier(SV);

test('lineOverride: vara á id, brunakerfislína á heiti — og aldrei víxlað', () => {
  assert.equal(E.lineOverride(T, { id: 7, nafn: 'x' }).pct, 40);
  assert.equal(E.lineOverride(T, { id: 8 }).verd, 2500);
  assert.equal(E.lineOverride(T, { nafn: 'Skoðun á  bjöllum / sírenum', kerfi: 'brunakerfi' }).pct, 35);
  assert.equal(E.lineOverride(T, { nafn: 'Skoðun á bjöllum / sírenum' }), null, 'b: lykill þarf kerfi=brunakerfi');
  assert.equal(E.lineOverride(T, { id: 1, nafn: 'Skoðun á bjöllum / sírenum', kerfi: 'brunakerfi' }), null, 'vara með id notar aðeins v: lykil');
  assert.equal(E.lineOverride(Object.assign({}, T, { virkt: false }), { id: 7 }), null);
  assert.equal(E.lineOverride(tier(null), { id: 7 }), null);
});

test('tierPct/tierFast: sérverð línu gengur framar flokknum, án línu er allt óbreytt', () => {
  assert.equal(E.tierPct(T, 'ext_service', { id: 7 }), 40);
  assert.equal(E.tierPct(T, 'ext_service'), 20);
  assert.equal(E.tierPct(T, 'ext_service', { id: 1234 }), 20);
  assert.equal(E.tierFast(T, 'ext_service', { id: 8 }), 2500);
  assert.equal(E.tierFast(T, 'ext_service'), null);
  assert.ok(E.tierHasAny(tier({ 'v:1': { pct: 5 } })));
});

test('calculateLineItemPrice: sérverð skráist sem tier_line; of hátt fast verð er hunsað (hópur hækkar aldrei verð)', () => {
  const a = E.calculateLineItemPrice({}, { id: 7, nafn: '6L yfirferð', flokkur: 'Þjónusta' }, 4000, { tier: T });
  assert.equal(a.final_price, 2400);
  assert.equal(a.discount_source, 'tier_line');
  const b = E.calculateLineItemPrice({}, { id: 8, nafn: '6L hleðsla', flokkur: 'Þjónusta' }, 6000, { tier: T });
  assert.equal(b.final_price, 2500);
  assert.equal(b.discount_source, 'tier_line');
  const c = E.calculateLineItemPrice({}, { id: 9, nafn: '3L yfirferð', flokkur: 'Þjónusta' }, 3000, { tier: T });
  assert.equal(c.final_price, 2400, 'verð 99999 > grunnverð → hópurinn (−20 %) gildir');
  assert.equal(c.discount_source, 'tier');
  const d = E.calculateLineItemPrice({}, { id: 4, nafn: '6L yfirferð', flokkur: 'Þjónusta' }, 4000, { tier: T });
  assert.equal(d.final_price, 3200, 'lína án sérverðs reiknast eins og áður');
});

const LINUR = () => [
  { name: 'Skoðun á bjöllum / sírenum', qty: '10', price: '1210', afsl: '20', teg: 'thjonusta' },
  { name: 'Skoðun á handboðum', qty: '5', price: '1210', afsl: '20', teg: 'thjonusta' },
  { name: 'Samantekt og gerð skoðunarskýrslu', qty: '1', price: '4990', afsl: '', teg: 'thjonusta' },
  { name: 'Akstur', qty: '1', price: '3000', afsl: '', teg: 'thjonusta' },
];
const m = (t, l) => V.meta({ viss: true, tier: t, coPct: 0, kerfi: 'brunakerfi', linur: l || LINUR(), E });

test('afsláttarvörðurinn mælir á móti sérverðinu: bjöllur á 20 % þegar sérverð segir 35 % → „lægri"; fast verð á línu → „annað verð"', () => {
  const r = m(T);
  assert.equal(r.stada, 'vantar');
  assert.deepEqual(Array.from(r.laegri), [0]);
  assert.deepEqual(Array.from(r.verdAnnad), [2]);
  assert.equal(r.vantar.length, 0);
  assert.equal(r.serverd, 2);
  assert.match(r.nanar, /sérverð/);
});

test('fylla: línu-prósenta úr sérverði og verð úr fasta sérverðinu — aðeins á línurnar sem þarf', () => {
  const l = LINUR(); l[0].afsl = '';
  const r = m(T, l);
  assert.equal(r.stada, 'vantar');
  const n = V.fylla(l, r);
  assert.equal(l[0].afsl, '35', 'bjöllur fá 35 en ekki 20');
  assert.equal(l[1].afsl, '20', 'lína án sérverðs er ósnert');
  assert.equal(l[2].price, '4000');
  assert.equal(n, 2);
});

test('án sérverðs er vörðurinn óbreyttur: allar línur 20 % → í lagi', () => {
  const l = LINUR(); l[2].afsl = '20';
  const r = m(tier(null), l);
  assert.equal(r.stada, 'i-lagi');
  assert.equal(r.serverd, 0);
});

test('578 reikna: sérverð og grunngildi hópsins sitt hvoru megin — merkt, með lykli', () => {
  const x = S.reikna({ tier: T, E, vorur: [{ id: 7, nafn: '6L yfirferð', flokkur: 'Þjónusta', verd_an_vsk: 4000, virkt: true }],
    brunakerfi: [{ name: 'Skoðun á bjöllum / sírenum', price: 1210, teg: 'thjonusta' }, { name: 'Skoðun á handboðum', price: 1210, teg: 'thjonusta' }] });
  const bj = x.brunakerfi.linur.find((l) => /bjöllum/.test(l.nafn));
  assert.equal(bj.lykill, 'b:skoðun á bjöllum / sírenum');
  assert.equal(bj.pct, 35);
  assert.equal(bj.grunnPct, 20);
  assert.ok(Math.abs(bj.verd - 786.5) < 0.01);
  assert.ok(Math.abs(bj.grunnVerd - 968) < 0.01);
  assert.ok(bj.sv);
  const hb = x.brunakerfi.linur.find((l) => /handboðum/.test(l.nafn));
  assert.equal(hb.pct, 20); assert.equal(hb.sv, null);
  const vara = x.hopar.flatMap((g) => g.linur).find((l) => l.nafn === '6L yfirferð');
  assert.equal(vara.verd, 2400); assert.equal(vara.grunnVerd, 3200); assert.equal(vara.lykill, 'v:7');
  assert.equal(x.serverdAlls, 2);
});

test('578 html: línur án inntaksreita þar til „Breyta stökum línum“; reitir, heimild og vistun í breytiham; sérverð merkt', () => {
  const x = S.reikna({ tier: T, E, vorur: [], brunakerfi: [{ name: 'Skoðun á bjöllum / sírenum', price: 1210, teg: 'thjonusta' }], deilt: ['A', 'B'] });
  const sy = S.html(x, { felag: 'A', opid: 'bruna' });
  assert.match(sy, /data-rfsv-breyta/);
  assert.doesNotMatch(sy, /data-f="/);
  assert.match(sy, /data-rfsv-vista disabled/);
  assert.match(sy, /_rfsv_pilla/);
  assert.match(sy, /líka notaður af: B/);
  const br = S.html(x, { felag: 'A', breyta: true, opid: 'bruna' });
  assert.match(br, /data-f="pct"/);
  assert.match(br, /data-rfsv-vista/);
  assert.match(br, /data-rfsv-heimild/);
  assert.match(br, /data-rfsv-hreinsa/);
});

// ── vistunin ────────────────────────────────────────────────────────────────
function falskurSB(rad, uppfaersla) {
  const log = { updates: [], eqs: [], audit: [] };
  return { log, sb: { from: (t) => {
    if (t === 'discount_tiers') return {
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: rad, error: null }) }) }),
      update: (v) => { log.updates.push(v); const q = { eq: (c, val) => { log.eqs.push([c, val]); return q; }, select: async () => ({ data: uppfaersla, error: null }) }; return q; },
    };
    if (t === 'audit_log') return { insert: async (v) => { log.audit.push(v); return { error: null }; } };
    throw new Error('óvænt tafla ' + t);
  } } };
}
test('vista: les ferskt, skrifar AÐEINS _serverd, ber updated_at saman og skráir í audit_log', async () => {
  const rad = { extra: { brunakerfi: { pct: 20, verd: null }, _serverd: { 'v:1': { pct: 5 } } }, updated_at: '2026-12-15T10:00:00+00:00' };
  const { log, sb } = falskurSB(rad, [{ id: 5 }]);
  W.DB = { sb };
  const r = await S.vista(5, 'PrófféLag', [{ lykill: 'b:x', pct: 35 }, { lykill: 'v:1', eyda: true }], 'tilboð');
  assert.equal(r.n, 2);
  const ex = log.updates[0].extra;
  assert.deepEqual(ex.brunakerfi, { pct: 20, verd: null }, 'aðrir reitir ósnertir');
  assert.equal(ex._serverd['b:x'].pct, 35);
  assert.equal(ex._serverd['b:x'].heimild, 'tilboð');
  assert.equal(ex._serverd['v:1'], undefined);
  assert.deepEqual(log.eqs.find((e) => e[0] === 'updated_at'), ['updated_at', '2026-12-15T10:00:00+00:00']);
  assert.equal(log.audit.length, 1);
  assert.equal(log.audit[0].action, 'serverd_breyting');
});
test('vista: hafi hópnum verið breytt á meðan (0 raðir uppfærðar) er EKKERT vistað og villa kastast', async () => {
  const { sb } = falskurSB({ extra: {}, updated_at: 'x' }, []);
  W.DB = { sb };
  await assert.rejects(() => S.vista(5, 'F', [{ lykill: 'b:x', pct: 10 }], ''), /breytt annars staðar/);
});
test('vista: síðasta sérverðið fjarlægt → lykillinn hverfur úr extra', async () => {
  const { log, sb } = falskurSB({ extra: { _serverd: { 'v:1': { pct: 5 } } }, updated_at: 'x' }, [{ id: 5 }]);
  W.DB = { sb };
  await S.vista(5, 'F', [{ lykill: 'v:1', eyda: true }], '');
  assert.equal('_serverd' in log.updates[0].extra, false);
});

test('tengingar: 296 heldur _serverd við vistun hópsins, 129 og 296 senda línuna til vélarinnar', () => {
  const s296 = les('js/patches/296-afslattarhopar.js');
  assert.match(s296, /_extra\._serverd = sv/);
  assert.match(s296, /tierPct\(tier, cat, it\)/);
  assert.match(s296, /tierFast\(tier, cat, it\)/);
  const s129 = les('js/patches/129-company-total-cost.js');
  assert.match(s129, /tierFast\(tier, cat, \{ id: product\.id, nafn/);
  assert.match(s129, /tierPct\(tier, cat, \{ id: product\.id, nafn/);
});
