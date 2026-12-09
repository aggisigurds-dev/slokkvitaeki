// Afsláttarvörðurinn (554): hópafsláttur félagsins sést og er sannreyndur áður en reikningur verður til. Keyrsla:
//   node --test test/afslattarvordur.test.cjs
//
// AF HVERJU: Agnar 09.12.2026: „afslátturinn var ekki kominn inn á einhverja staði þegar við vorum að gera skýrslurnar, þetta má
// alls ekki klikka" og „setja einhvern vörð, viðvörun áður en reikningur er gerður". Skýrsluform brunakerfa lásu ekki afsláttarhóp
// rekstrarfélagsins, svo drög urðu til á fullu verði. Það sem má aldrei bila: (1) lína sem á að bera hópafslátt og ber hann ekki
// er talin, (2) akstur og vinna eru aldrei taldar, (3) lestrarbilun er SÖGÐ, (4) vörðurinn skrifar aldrei yfir innslegna tölu,
// (5) formin kalla á hann áður en reikningur verður til.
// Hópurinn hér er TILBÚINN (engin raunveruleg kjör viðskiptavinar eiga heima í opinberu repói).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ROT = path.join(__dirname, '..');
const les = (p) => fs.readFileSync(path.join(ROT, p), 'utf8');

// package.json er "type":"module" → skrárnar eru keyrðar í vm eins og vafrinn hleður þeim
function hlada() {
  const noop = () => {};
  const w = { console: { log: noop, warn: noop } };
  w.window = w; w.self = w;
  vm.createContext(w);
  vm.runInContext(les('js/discount-engine.js'), w, { filename: 'discount-engine.js' });
  vm.runInContext(les('js/patches/554-afslattarvordur.js'), w, { filename: '554-afslattarvordur.js' });
  // sérflokkarnir eins og appið hleður þeim úr app_kv.discount_cats
  w.DiscountEngine.setExtraCategories([
    { key: 'brunakerfi', label: 'Brunakerfisþjónusta', kw: 'brunakerf|viðvörunarkerf|vidvorunarkerf', sort: 1 },
    { key: 'sprinkler', label: 'Sprinklerkerfi', kw: 'sprinkl|úðakerf|udakerf|vatnsúða|vatnsuda', sort: 2 },
    { key: 'akstur_vinna', label: 'Akstur og vinna', kw: 'akstur|vinna|rafvirkjavinn|tímavinn|timavinn|dagvinn|yfirvinn', sort: 9 },
  ]);
  return w;
}
const W = hlada();
const V = W.AfslattarVordur, E = W.DiscountEngine;

const HOPUR = { id: 99, tier_name: 'Prófhópur', virkt: true, ext_service_pct: '12.00', extra: { brunakerfi: { pct: 30, verd: null } } };
const LINUR = () => [
  { name: 'Samantekt og gerð skoðunarskýrslu', qty: '1', price: '5000', afsl: '', teg: 'thjonusta' },
  { name: 'Skoðun á aðalstöð brunaviðvörunarkerfis', qty: '1', price: '10000', afsl: '', teg: 'thjonusta' },
  { name: 'Skoðun á inngangsstýringu fyrir úðakerfi', qty: '2', price: '2000', afsl: '', teg: 'thjonusta' },
  { name: 'Skoðun á handboðum', qty: '8', price: '1000', afsl: '', teg: 'thjonusta' },
  { name: 'Akstur', qty: '1', price: '3000', afsl: '', teg: 'thjonusta' },
  { name: 'Vinna rafvirkja', qty: '2', price: '14000', afsl: '', teg: 'thjonusta' },
  { name: 'Skipt um rafhlöðu', qty: '1', price: '9000', afsl: '', teg: 'vinna' },
  { name: 'Reykskynjari, nýr', qty: '1', price: '7000', afsl: '', teg: 'vara' },
  { name: 'Lína án verðs', qty: '1', price: '', afsl: '', teg: 'thjonusta' },
];
const m = (o) => V.meta(Object.assign({ viss: true, tier: HOPUR, coPct: 0, kerfi: 'brunakerfi', linur: LINUR(), E }, o || {}));

test('línur án hópafsláttar eru taldar — akstur, vinna, vörur og verðlausar línur ekki', () => {
  const r = m();
  assert.equal(r.stada, 'vantar');
  assert.equal(r.pct, 30);
  assert.deepEqual(Array.from(r.vantar), [0, 1, 2, 3]);
  assert.deepEqual(Array.from(r.undan), [4, 5, 6]);
  assert.equal(r.taldar, 4);
  assert.match(r.lina, /Prófhópur/);
  assert.match(r.lina, /4 línur eru án afsláttar/);
});

test('heiti línu ræður ekki prósentunni: úðakerfislína í brunakerfisskýrslu ber brunakerfisafsláttinn', () => {
  const r = m();
  assert.ok(Array.from(r.vantar).includes(2), 'línan „… fyrir úðakerfi“ á að teljast með');
  // slökkvitækjaprósenta hópsins (12) má aldrei verða væntur afsláttur á brunakerfislínu
  assert.equal(r.pct, 30);
});

test('allt í lagi þegar línurnar bera afsláttinn — hærri afsláttur en hópsins er ekki frávik', () => {
  const L = LINUR(); [0, 1, 2].forEach((i) => { L[i].afsl = '30'; }); L[3].afsl = '35';
  const r = m({ linur: L });
  assert.equal(r.stada, 'i-lagi');
  assert.equal(r.vantar.length, 0);
  assert.equal(r.laegri.length, 0);
});

test('lægri afsláttur en hópsins er sagður en aldrei yfirskrifaður', () => {
  const L = LINUR(); L[0].afsl = '10';
  const r = m({ linur: L });
  assert.equal(r.stada, 'vantar');
  assert.deepEqual(Array.from(r.laegri), [0]);
  const n = V.fylla(L, r);
  assert.equal(n, 3);
  assert.equal(L[0].afsl, '10', 'innslegin tala stendur');
  assert.equal(L[1].afsl, '30');
  assert.equal(L[4].afsl, '', 'akstur fær aldrei hópafslátt');
  assert.equal(L[5].afsl, '', 'vinna fær aldrei hópafslátt');
  assert.equal(L[7].afsl, '', 'vörulína er ósnert');
});

test('fylla gerir ekkert þegar ekkert vantar eða staðan er óviss', () => {
  const L = LINUR();
  assert.equal(V.fylla(L, m({ viss: false, linur: L })), 0);
  assert.equal(V.fylla(L, m({ tier: null, linur: L })), 0);
  assert.ok(L.every((l) => l.afsl === ''));
});

test('lestrarbilun er SÖGÐ, aldrei þögn', () => {
  const r = m({ viss: false });
  assert.equal(r.stada, 'ovist');
  assert.match(r.lina, /ekki sannreyndur/);
});

test('enginn hópur eða óvirkur hópur → ekkert sagt', () => {
  assert.equal(m({ tier: null }).stada, 'enginn');
  assert.equal(m({ tier: Object.assign({}, HOPUR, { virkt: false }) }).stada, 'enginn');
  assert.equal(m({ tier: null }).lina, '');
});

test('hópur sem ber ekkert á kerfinu: hlutlaus lína, engin viðvörun', () => {
  const r = m({ tier: { id: 98, tier_name: 'Annar hópur', virkt: true, ext_service_pct: '15.00', extra: {} } });
  assert.equal(r.stada, 'an-kerfis');
  assert.equal(r.vantar.length, 0);
  assert.match(r.lina, /ber engan afslátt á brunakerfisþjónustu/);
  const f = m({ tier: { id: 97, tier_name: 'Fastverðshópur', virkt: true, extra: { brunakerfi: { pct: null, verd: 2400 } } } });
  assert.equal(f.stada, 'fast-verd');
});

test('almennur afsláttur félagsins OG hópur: sagt frá því', () => {
  const r = m({ coPct: 25 });
  assert.equal(r.tvofalt, true);
  assert.match(r.nanar, /almennan afslátt 25 %/);
});

test('kerfislyklar: heiti kerfis í formunum → lykill sérflokksins', () => {
  assert.equal(V.lykillAf('brunakerfi'), 'brunakerfi');
  assert.equal(V.lykillAf('vatnsudakerfi'), 'sprinkler');
  assert.equal(V.lykillAf('sprinkler'), 'sprinkler');
  assert.equal(V.lykillAf('stigleidsla'), 'stigleidsla');
});

test('vörðurinn virkar þótt vélin sé ekki hlaðin (akstur og vinna samt undanþegin)', () => {
  const r = m({ E: null });
  assert.deepEqual(Array.from(r.undan), [4, 5, 6]);
  assert.deepEqual(Array.from(r.vantar), [0, 1, 2, 3]);
});

test('formin kalla á vörðinn áður en reikningur verður til', () => {
  const index = les('index.html');
  assert.match(index, /\/js\/patches\/554-afslattarvordur\.js\?v=/);
  const P273 = les('js/patches/273-brunakerfi-skyrsla.js'), P274 = les('js/patches/274-brunakerfi-fyrirtaeki.js'),
    P291 = les('js/patches/291-brunakerfi-reikningur.js'), P546 = les('js/patches/546-skyrsla-reikningur.js'), P548 = les('js/patches/548-gera-reikning.js');
  // 273: createInvoice spyr vörðinn ÁÐUR en röðin fer í solur
  const ci = P273.slice(P273.indexOf('async function createInvoice'), P273.indexOf('function wireVerd'));
  assert.ok(ci.indexOf('AfslattarVordur') > -1 && ci.indexOf('AfslattarVordur') < ci.indexOf(".from('solur').insert"), '273 createInvoice');
  assert.match(P273, /AfslattarVordur\.festa\(/);
  // 274: „Klára skoðun — búa til reikning" ber viðvörun varðarins í sameiginlega gluggann og spjaldið ber línuna
  assert.match(P274, /AfslattarVordur\.vidvorun\(/);
  assert.match(P274, /AfslattarVordur\.festa\(/);
  // 291: drög sem verða til án hópafsláttar eru skráð (enginn gluggi á þeirri leið)
  const of = P291.slice(P291.indexOf('async function onFinal'), P291.indexOf('async function uppfaeraDrog'));
  assert.match(of, /AfslattarVordur\.athuga\(/);
  // 546 og 548: sama viðvörun fyrir úðakerfi, stigleiðslu og Gera reikning
  assert.match(P546, /AfslattarVordur\.vidvorun\(/);
  assert.match(P548, /AfslattarVordur\.vidvorun\(/);
});

test('enginn kóði í verðinum skrifar í grunninn', () => {
  const P = les('js/patches/554-afslattarvordur.js');
  assert.ok(!/\.from\([^)]*\)\s*\.(insert|update|upsert|delete)\(/.test(P) && !/\.rpc\(/.test(P), 'vörðurinn les aðeins');
  assert.equal((P.match(/\.from\(/g) || []).length, 2, 'tvær lesfyrirspurnir: fyrirtaeki og discount_tiers');
});
