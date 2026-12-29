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

// ── 09.12.2026, eftir rýni: það sem fór í loftið ólæst ─────────────────────────────────────────────────────────────────────
// Lesturinn á afsláttarhópnum er netkall. Hann stóð á undan lásnum á hnöppunum sem stofna drög, svo tvísmellur á kalt minni
// stofnaði tvenn drög. Prófin hér keyra RAUNVERULEGAN texta smellihlustaranna gegn hermdu neti (15 ms á kall).
const sofa = (ms) => new Promise((r) => setTimeout(r, ms));
function bolur(src, merki) {
  const i = src.indexOf(merki); assert.ok(i > -1, 'merki fannst ekki: ' + merki.slice(0, 60));
  const s = src.indexOf('{', i + merki.length - 1); let d = 0, j = s;
  for (; j < src.length; j++) { const c = src[j]; if (c === '{') d++; else if (c === '}') { d--; if (!d) break; } }
  return src.slice(s + 1, j);
}
// opts: { tier, hang } — tier: hópurinn sem fyrirtækið ber (null = enginn), hang: lestur á fyrirtaeki svarar aldrei
function umhverfi(opts) {
  opts = opts || {};
  const rec = { rows: [], pdf: 0, lestrar: 0, vandi: [], thak: [] };
  // 29.12.2026: þegar lesturinn HANGIR vinnur þakið alltaf kapphlaupið, svo biðin er stytt tífalt (4 s → 0,4 s) og umbeðna þakið
  // skráð í rec.thak. Svari netið er klukkan óbreytt, annars gæti stutt þak unnið á hlaðinni vél.
  const bida = (f, ms, ...a) => { if (opts.hang && ms >= 1000) { rec.thak.push(ms); ms = ms / 10; } return setTimeout(f, ms, ...a); };
  const el = () => ({ style: {}, set textContent(v) {}, get textContent() { return ''; } });
  const w = { console: { log() {}, warn() {}, info() {} }, setTimeout: bida, clearTimeout, setInterval: () => 0, clearInterval() {}, addEventListener() {}, Date, Math, JSON, Promise,
    document: { getElementById: () => null, createElement: el, body: { appendChild() {} }, addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, head: { appendChild() {} } },
    logProblem(k, t) { rec.vandi.push(k + ' ' + t); } };
  w.window = w; w.self = w;
  const net = (f) => new Promise((r) => setTimeout(() => r(f()), 15));
  w.DB = { sb: { from(table) {
    let ins = null;
    const b = { select() { return b; }, eq() { return b; }, neq() { return b; }, order() { return b; }, limit() { return b; },
      insert(row) { ins = JSON.parse(JSON.stringify(row)); return b; },
      maybeSingle() {
        rec.lestrar++;
        if (opts.hang && table === 'fyrirtaeki') return new Promise(() => {});
        return net(() => ({ error: null, data: table === 'fyrirtaeki' ? { id: 5, afslattur_pct: 0, discount_tier_id: opts.tier ? opts.tier.id : null } : (table === 'discount_tiers' ? (opts.tier || null) : null) }));
      },
      single() { return net(() => { const r = Object.assign({ id: rec.rows.length + 1, num: 'R-T' + (rec.rows.length + 1), status: 'drog' }, ins); rec.rows.push(r); return { data: r, error: null }; }); },
      then(res, rej) { return net(() => ({ data: table === 'solur' ? rec.rows.slice() : [], error: null })).then(res, rej); } };
    return b; } } };
  // 547 hermt: tómur listi → true strax (eins og raunkóðinn); annars gluggi sem notandinn samþykkir eftir 40 ms
  w.Vidvaranir = { spyrja: (k, L) => ((L || []).filter((a) => a && a.t).length ? new Promise((r) => setTimeout(() => r(opts.svar !== false), 40)) : Promise.resolve(true)) };
  vm.createContext(w);
  vm.runInContext(les('js/discount-engine.js'), w);
  vm.runInContext(les('js/patches/554-afslattarvordur.js'), w);
  vm.runInContext(les('js/patches/291-brunakerfi-reikningur.js'), w);
  w.BrunakerfiSkyrsla = { tegAgiskun: () => 'thjonusta', rebuildPdf: async () => { rec.pdf++; await sofa(15); return true; } };
  return { w, rec };
}
const EIN_LINA = () => [{ name: 'Skoðun á aðalstöð', qty: '1', price: '10000', afsl: '', teg: 'thjonusta' }];

async function smellur291(opts) {
  const { w, rec } = umhverfi(opts);
  const bd = bolur(les('js/patches/291-brunakerfi-reikningur.js'), "span.querySelector('#_bkr-make');\n        if (b) b.addEventListener('click', async () => {");
  const b = { disabled: false, textContent: '＋ Stofna drög' };
  const fn = vm.runInContext('(function(C, finalRep, w, b, optsFromReport, linkSaleToReport, onFinal, decorateProfile){ return async () => {' + bd + '}; })', w);
  const h = fn({ co: { id: 5, nafn: 'Prófun ehf', kennitala: '0000000000' } }, { id: 'r1', data: { verd: { linur: EIN_LINA() } } }, { querySelectorAll: () => [] }, b,
    (co) => ({ co, year: 2026, madur: 'P', linur: EIN_LINA(), autoLinur: [], verdTotal: 12400, quiet: true }), async () => {}, w.BrunakerfiReikningur.onFinal, () => {});
  const smella = () => { if (!b.disabled) h(); };   // óvirkur hnappur sendir engan smell
  smella(); await sofa(5); smella(); await sofa(400);
  return { rec, b };
}
async function smellur274(opts) {
  const { w, rec } = umhverfi(opts);
  const bd = bolur(les('js/patches/274-brunakerfi-fyrirtaeki.js'), "if (klara && repNow) klara.addEventListener('click', async () => {");
  const klara = { disabled: false, textContent: 'Klára' };
  const fn = vm.runInContext('(function(klara, repNow, co, w, athugaBk, vordurTeg, vistaBlad, vistaVerdlinur, toast, reload){ let _vistT = null, _vistBid = {}, _bladT = null, _bladBreytt = false; return async () => {' + bd + '}; })', w);
  const h = fn(klara, { id: 'r1', data: { verd: { linur: EIN_LINA() } } }, { id: 5 }, { querySelectorAll: () => [] }, () => [], () => 'thjonusta', async () => { await sofa(15); }, async () => {}, () => {}, () => {});
  const smella = () => { if (!klara.disabled) h(); };
  smella(); await sofa(5); smella(); await sofa(400);
  return { rec, klara };
}

test('tvísmellur á „＋ Stofna drög" (291) á kalt minni stofnar EIN drög', async () => {
  const { rec } = await smellur291({ tier: null });
  assert.equal(rec.rows.length, 1, 'ein röð í solur');
});
test('tvísmellur á „Klára skoðun" (274) á kalt minni klárar skoðunina EINU SINNI', async () => {
  const { rec } = await smellur274({ tier: null });
  assert.equal(rec.pdf, 1, 'eitt kall á rebuildPdf');
});
test('„Laga fyrst" opnar hnappinn aftur og ekkert verður til (291 og 274)', async () => {
  const a = await smellur291({ tier: HOPUR, svar: false });
  assert.equal(a.rec.rows.length, 0); assert.equal(a.b.disabled, false); assert.equal(a.b.textContent, '＋ Stofna drög');
  const k = await smellur274({ tier: HOPUR, svar: false });
  assert.equal(k.rec.pdf, 0); assert.equal(k.klara.disabled, false);
});

test('lestur sem hangir verður „ekki sannreynt" innan þaksins og sá sem kemur á eftir bíður ekki á honum', async () => {
  const { w, rec } = umhverfi({ hang: true });
  const t0 = Date.now();
  const [a, b] = await Promise.all([w.AfslattarVordur.saekja(5), w.AfslattarVordur.saekja(5)]);
  const dt = Date.now() - t0;
  assert.equal(a.viss, false); assert.equal(b.viss, false);
  assert.ok(dt < 6000, 'þakið hélt (' + dt + ' ms)');
  assert.equal(rec.thak.length, 1, 'eitt þak fyrir bæði köllin'); assert.ok(rec.thak[0] < 6000, 'umbeðna þakið: ' + rec.thak[0] + ' ms');
  const t1 = Date.now();
  const c = await w.AfslattarVordur.saekja(5);                      // brostinn lestur er ekki endursóttur við hvern áslátt
  assert.equal(c.viss, false); assert.ok(Date.now() - t1 < 200, 'svarað úr minni um bilunina');
  const m = await w.AfslattarVordur.vidvorun(5, 'brunakerfi', EIN_LINA(), {});
  assert.equal(m.length, 1, 'viðvörunin segir að hópurinn var ekki sannreyndur');
});

test('291 onFinal sannreynir SÖMU línur og drögin nota: verðlausar skýrslulínur → reiknuðu línurnar', async () => {
  const { w, rec } = umhverfi({ tier: HOPUR });
  const row = await w.BrunakerfiReikningur.onFinal({ co: { id: 5, nafn: 'Prófun ehf', kennitala: '0000000000' }, year: 2026, madur: 'P', quiet: true,
    linur: [{ name: 'Skoðun á aðalstöð', qty: '1', price: '', afsl: '' }], verdTotal: 0,
    autoLinur: [{ name: 'Skoðun á aðalstöð', qty: '2', price: '10000', afsl: '' }] });
  assert.ok(row, 'drögin stofnast samt (ALLTAF LEYFA VISTUN)');
  assert.ok(rec.vandi.some((v) => v.indexOf('afslattarhopur-vantar-a-drog') === 0), 'drög á fullu verði eru sögð og skráð: ' + JSON.stringify(rec.vandi));
});

test('lína án `teg`: varahlutir og efni eru utan varðarins, vinna og akstur líka (546 og 548)', () => {
  const P546 = les('js/patches/546-skyrsla-reikningur.js'), P548 = les('js/patches/548-gera-reikning.js');
  const w = { Verdlistar: { get: () => ({ hopar: [{ id: 'skodun', heiti: 'Skoðun' }, { id: 'vinna', heiti: 'Vinna og akstur' }, { id: 'efni', heiti: 'Varahlutir og efni' }, { id: 'h9', heiti: 'Varahlutir' }],
    lidir: [{ id: 'a', nafn: 'Skoðun á dælu', hopur: 'skodun' }, { id: 'b', nafn: 'Úðastútur', hopur: 'efni' }, { id: 'c', nafn: 'Tímavinna tæknimanns', hopur: 'vinna' }, { id: 'd', nafn: 'Loki', hopur: 'h9' }] }) } };
  w.window = w; vm.createContext(w);
  const i0 = P546.indexOf('function tegAfHop'), i1 = P546.indexOf('}', P546.indexOf('return (l) =>', i0)) + 1;
  const tegFall = vm.runInContext('(function(){' + P546.slice(i0, i1) + '; return tegFall; })()', w)('x');
  assert.equal(tegFall({ lid: 'a', name: 'Skoðun á dælu' }), 'thjonusta');
  assert.equal(tegFall({ lid: 'b', name: 'Úðastútur' }), 'vara');
  assert.equal(tegFall({ lid: '', name: 'úðastútur ' }), 'vara', 'lína úr „Úr verðlista" ber engan lið — flett upp á heiti');
  assert.equal(tegFall({ lid: '', name: 'Loki' }), 'vara', 'hópur sem var búinn til í viðmótinu þekkist á heitinu');
  assert.equal(tegFall({ lid: 'c', name: 'Tímavinna tæknimanns' }), 'vinna');
  assert.equal(tegFall({ lid: '', name: 'Eitthvað handslegið' }), 'thjonusta');
  // vörðurinn telur þá aðeins skoðunarlínuna
  const linur = [{ lid: 'a', name: 'Skoðun á dælu', qty: '1', price: '10000', afsl: '' }, { lid: 'b', name: 'Úðastútur', qty: '4', price: '2000', afsl: '' }, { lid: 'c', name: 'Tímavinna tæknimanns', qty: '2', price: '14500', afsl: '' }];
  const m = V.meta({ viss: true, tier: HOPUR, kerfi: 'brunakerfi', linur: linur, teg: tegFall, E: E });
  assert.deepEqual(Array.from(m.vantar), [0]);
  assert.equal(V.fylla(linur, m), 1); assert.equal(linur[1].afsl, '', 'varahlutur fær ekki hópafslátt'); assert.equal(linur[2].afsl, '');
  // formin senda tegundina með
  assert.match(P546, /AfslattarVordur\.festa\(n, \{[^\n]*teg: tegFall\(/);
  assert.match(P546, /AfslattarVordur\.vidvorun\([^\n]*teg: tegFall\(/);
  assert.match(P548, /AfslattarVordur\.vidvorun\([^\n]*teg: tegAfLinu/);
  assert.match(P548, /S\.teg !== 'bud'[^\n]*AfslattarVordur\.vidvorun\(/, 'búðarsala er utan varðarins');
});

test('ramminn í 548 fer á afsláttarreiti línanna, ekki á hakið „Afsláttur félagsins"', () => {
  const P548 = les('js/patches/548-gera-reikning.js');
  const kall = P548.slice(P548.indexOf('AfslattarVordur.vidvorun('), P548.indexOf('\n', P548.indexOf('AfslattarVordur.vidvorun(')));
  assert.ok(kall.indexOf('[data-gr-f="afsl"]') > -1, 'línureitirnir');
  assert.ok(kall.indexOf('[data-gr="afsl"]') < 0, 'ekki hakreiturinn');
});

test('273: bæði „Búa til reikning" og lokahnappur formsins spyrja vörðinn áður en nokkuð verður til', () => {
  const P273 = les('js/patches/273-brunakerfi-skyrsla.js');
  const ci = P273.slice(P273.indexOf('async function createInvoice'), P273.indexOf('function wireVerd'));
  assert.ok(ci.indexOf('AfslattarVordur.vidvorun(') > -1 && ci.indexOf('AfslattarVordur.vidvorun(') < ci.indexOf(".from('solur').insert"), 'createInvoice kallar vidvorun á undan insert');
  const fi = P273.slice(P273.indexOf("if (act === 'final') {"), P273.indexOf("window.addEventListener('beforeunload'"));
  assert.ok(fi.indexOf('b.disabled = true') > -1 && fi.indexOf('b.disabled = true') < fi.indexOf('await AfslattarVordur.vidvorun('), 'lásinn er tekinn á undan lestrinum');
  assert.ok(fi.indexOf('AfslattarVordur.vidvorun(') < fi.indexOf('finalize(b)'), 'spurt áður en skýrslunni er lokið');
});

test('274: skýrsla með stofnaðan, sendan eða greiddan reikning fær hvorki borða né fyllitakka', () => {
  const P274 = les('js/patches/274-brunakerfi-fyrirtaeki.js');
  const i0 = P274.indexOf('const reiknLaest = ');
  const reiknLaest = vm.runInNewContext('(' + P274.slice(P274.indexOf('(i) =>', i0), P274.indexOf(';', i0)) + ')');
  assert.equal(reiknLaest(null), false, 'enginn reikningur');
  assert.equal(reiknLaest({ status: 'drog' }), false, 'ósend drög');
  assert.equal(reiknLaest({ status: 'drog', krafa_sent_at: '2026-10-01' }), true);
  assert.equal(reiknLaest({ status: 'final' }), true);
  assert.equal(reiknLaest({ status: 'drog', paid_at: '2026-10-09' }), true);
  assert.match(P274, /if \(!vordurEl \|\| !vordurVirkur\) return;/);
});

// 16.12.2026 (Agnar: „samt appelsínugulur á alla reitina, úr Center Hotels"): EINN lestur fór yfir þakið og varðan merkti alla reiti.
test('lestur sem brestur eftir góðan lestur notar síðasta góða lestur (ekki „óvíst")', async () => {
  const o = { tier: HOPUR };
  const { w } = umhverfi(o);
  const a = await w.AfslattarVordur.saekja(5);
  assert.equal(a.viss, true, 'fyrsti lestur tókst');
  o.hang = true;                                                    // næsti lestur hangir
  const g = await w.AfslattarVordur.saekja(5, { nytt: true });
  assert.equal(g.viss, true, 'síðasti góði lestur notaður');
  assert.equal(g.gamalt, true, 'merktur sem gamall lestur');
  assert.ok(g.tier, 'hópurinn er til staðar');
  const m = await w.AfslattarVordur.vidvorun(5, 'brunakerfi', EIN_LINA(), {});
  assert.equal(m.length, 1); assert.ok(!/ekki sannreyndur/.test(m[0].t), 'viðvörunin er um afsláttinn sem vantar, ekki „óvíst"');
});
test('„óvíst" merkir enga afsláttarreiti (ekkert er vitað rangt)', async () => {
  const { w } = umhverfi({ hang: true });
  const el = () => [];
  const m = await w.AfslattarVordur.vidvorun(5, 'brunakerfi', EIN_LINA(), { el });
  assert.equal(m.length, 1); assert.ok(/ekki sannreyndur/.test(m[0].t));
  assert.equal(m[0].el, undefined, 'engin el-kall → enginn rammi á reitunum');
});
