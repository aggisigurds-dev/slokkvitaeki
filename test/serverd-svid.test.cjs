// Sviðaskiptur afsláttur á prófíl rekstrarfélags (578) og verð í þjónustusamning fyrir ÖLL félög (550). Keyrsla:
//   node --test test/serverd-svid.test.cjs
//
// AF HVERJU: Agnar 28.12.2026: „léttara að stilla afsláttinn fyrir rekstrarfélög, með þá sviðum … svo sé ekki bara endalaust langur listi".
// Það sem má aldrei bila: (1) talan sem er vistuð á sviðið er sú sem reikningavélin les, (2) auður reitur og 0 eru sitt hvor hluturinn,
// (3) „2.500" er 2.500 kr en ekki 2,5 kr, (4) vistun snertir aðeins þá flokka sem breyttust og hættir hafi einhver annar breytt þeim,
// (5) samningur félags á föstum verðum ber verðin og greiðslufrestur eins félags lendir aldrei á samningi annars.
// Hóparnir eru TILBÚNIR — engin raunveruleg kjör í opinberu repói.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const les = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const W = { console: { log() {}, warn() {} } }; W.window = W; W.self = W; vm.createContext(W);
vm.runInContext(les('js/discount-engine.js'), W); vm.runInContext(les('js/patches/578-rekstrarfelag-serverd.js'), W);
const S = W.RekfServerd, E = W.DiscountEngine;
E.setExtraCategories([
  { key: 'brunakerfi', label: 'Brunakerfisþjónusta', kw: 'brunakerf', sort: 1 }, { key: 'sprinkler', label: 'Sprinklerkerfi', kw: 'sprinkl', sort: 2 },
  { key: 'x_neyd_1', label: 'Neyðarlýsing', stutt: 'Neyðarlýsing', kw: 'neyðarlýs', sort: 50 }, { key: 'akstur_vinna', label: 'Akstur', kw: 'akstur', sort: 9 }, { key: 'vinna', label: 'Vinna', kw: 'vinna|tímavinn|dagvinn', sort: 10 }]);
const jafnt = (a, b, m) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b, m);

const PCT = { id: 1, tier_name: 'Prósentur', virkt: true, athugasemd: 'Greiðslufrestur 14 dagar.', ext_service_pct: '20.00', ext_refill_pct: '25.00', hose_service_pct: '30.00', detector_service_pct: null, general_service_pct: null, hardware_purchase_pct: '0', extra: { brunakerfi: { pct: 10, verd: null }, _serverd: { 'v:2': { pct: 50 } } } };
const FAST = { id: 2, tier_name: 'Föst verð', virkt: true, athugasemd: 'Föst verð án vsk.', ext_service_verd: '2000.00', ext_refill_verd: '4000.00', hose_service_verd: '2500.00', hardware_purchase_pct: '10.00', extra: { akstur_vinna: { pct: null, verd: 2200 } } };
const VORUR = [
  { id: 1, nafn: 'Duft 6 kg yfirferð', flokkur: 'Þjónusta', verd_an_vsk: 3000 }, { id: 2, nafn: 'Duft 6 kg hleðsla', flokkur: 'Þjónusta', verd_an_vsk: 6000 },
  { id: 3, nafn: 'Yfirferð Brunaslanga', flokkur: 'Þjónusta', verd_an_vsk: 4000 }, { id: 4, nafn: 'Akstur', flokkur: 'Vinna og akstur', verd_an_vsk: 3500 },
  { id: 7, nafn: 'Vinna pr. Klst.', flokkur: 'Vinna og akstur', verd_an_vsk: 12500 },
  { id: 5, nafn: 'Uppsetning', flokkur: 'Vinna og akstur', verd_an_vsk: 2350 }, { id: 6, nafn: 'Slökkvitæki 6 kg', flokkur: 'Slökkvitæki', verd_an_vsk: 9000 }];
const BR = [{ name: 'Skoðun á handboðum', price: 1000, teg: 'thjonusta' }, { name: 'Akstur', price: 3000, teg: 'thjonusta' }];
const reikna = (tier) => S.reikna({ tier, vorur: VORUR, brunakerfi: BR, E });
const svid = (r, k) => r.svid.find((s) => s.key === k);

test('hver flokkur lendir í einu sviði og nýr sérflokkur birtist sjálfkrafa undir „Önnur kerfi“', () => {
  const r = reikna(PCT);
  jafnt(r.svid.map((s) => s.key), ['slokk', 'bruna', 'onnur', 'vorur', 'vinna']);
  jafnt(svid(r, 'slokk').flokkar.map((f) => f.key), ['ext_service', 'ext_refill', 'hose_service', 'detector_service']);
  jafnt(svid(r, 'onnur').flokkar.map((f) => f.key), ['sprinkler', 'stigleidsla', 'x_neyd_1']);
  const allir = r.svid.flatMap((s) => s.flokkar.map((f) => f.key));
  assert.equal(new Set(allir).size, allir.length, 'enginn flokkur á tveimur stöðum');
  const linur = r.svid.reduce((n, s) => n + s.linur, 0);
  assert.equal(linur, VORUR.length + BR.length, 'engin lína týnist og engin tvítelst');
  assert.equal(svid(r, 'slokk').serverd, 1);
});

test('auður reitur, 0 og óbreytt gildi: aðeins raunverulegar breytingar vistast', () => {
  const b = (d, t) => JSON.parse(JSON.stringify(S.flokkaBreytingar(t || PCT, d)));
  jafnt(b({ ext_service: { pct: '20', verd: '' } }), { breytingar: [], rangt: [] }, 'sama gildi er engin breyting');
  assert.equal(b({ ext_service: { pct: '', verd: '' } }).breytingar[0].pct, null, 'tæmt = ekkert skráð');
  assert.equal(b({ ext_service: { pct: '0', verd: '' } }).breytingar[0].pct, 0, '0 = enginn afsláttur');
  assert.equal(b({ detector_service: { pct: '12,5', verd: '' } }).breytingar[0].pct, 12.5);
  jafnt(b({ ext_service: { pct: '120', verd: '' }, ext_refill: { pct: 'abc', verd: '' }, hose_service: { pct: '', verd: '0' } }).rangt, ['ext_service', 'ext_refill', 'hose_service']);
});

test('fast akstursverð nær aldrei yfir tímavinnu — hvorki í flipanum, vélinni né á samningi', () => {
  const l = reikna(FAST).hopar.flatMap((g) => g.linur);
  assert.equal(l.find((x) => x.nafn === 'Akstur').verd, 2200);
  assert.equal(l.find((x) => x.nafn === 'Vinna pr. Klst.').verd, 12500);
  assert.equal(E.calculateLineItemPrice({}, VORUR.find((v) => v.id === 7), 12500, { tier: FAST }).final_price, 12500);
});

test('2.500 er tvö þúsund og fimm hundruð krónur', () => {
  assert.equal(S.flokkaBreytingar(FAST, { ext_service: { pct: '', verd: '2.500' } }).breytingar[0].verd, 2500);
  assert.equal(S.flokkaBreytingar(FAST, { ext_service: { pct: '', verd: '12.500,50' } }).breytingar[0].verd, 12500.5);
  assert.equal(S.flokkaBreytingar(FAST, { ext_service: { pct: '', verd: '2.500 kr' } }).breytingar[0].verd, 2500);
  jafnt(S.flokkaBreytingar(FAST, { ext_service: { pct: '', verd: '2.500 stk' } }).rangt, ['ext_service'], 'óskiljanlegt er hafnað, ekki lesið að hluta');
});

function sb(rad) {
  const log = { upd: [], audit: [] };
  return { log, sb: { from: (t) => t === 'audit_log' ? { insert: async (v) => { log.audit.push(v); return {}; } } : {
    select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: rad, error: null }) }) }),
    update: (v) => { log.upd.push(v); const q = { eq: () => q, select: async () => ({ data: [{ id: 1 }], error: null }) }; return q; } } } };
}
test('vistun sviðs: aðeins breyttir dálkar, línusérverð haldast, og vélin les nákvæmlega nýju töluna', async () => {
  const f = sb(PCT); W.DB = { sb: f.sb };
  const fl = S.flokkaBreytingar(PCT, { ext_service: { pct: '', verd: '2.400' }, brunakerfi: { pct: '15', verd: '' } }).breytingar;
  await S.vista(1, 'X', [], 'tilboð', fl);
  const u = f.log.upd[0];
  jafnt(Object.keys(u).sort(), ['ext_service_pct', 'ext_service_verd', 'extra', 'updated_at']);
  assert.equal(u.ext_service_pct, null); assert.equal(u.ext_service_verd, 2400);
  jafnt(u.extra, { brunakerfi: { pct: 15, verd: null }, _serverd: { 'v:2': { pct: 50 } } });
  assert.equal(f.log.audit[0].details.flokkar.length, 2);
  const nyr = Object.assign({}, PCT, u);
  assert.equal(E.calculateLineItemPrice({}, VORUR[0], 3000, { tier: nyr }).final_price, 2400);
  assert.equal(E.calculateLineItemPrice({}, VORUR[1], 6000, { tier: nyr }).final_price, 3000, 'línusérverðið (50 %) stendur');
  assert.equal(reikna(nyr).brunakerfi.linur[0].verd, 850);
});
test('hafi annar breytt flokknum á meðan vistast ekkert', async () => {
  const fl = S.flokkaBreytingar(PCT, { ext_service: { pct: '30', verd: '' } }).breytingar;
  const f = sb(Object.assign({}, PCT, { ext_service_pct: '22.00' })); W.DB = { sb: f.sb };
  await assert.rejects(() => S.vista(1, 'X', [], '', fl), /breytt annars staðar/);
  assert.equal(f.log.upd.length, 0);
});

test('félag án hóps: sömu svið auð, listaverð, og takkinn segir að hópur verði stofnaður', () => {
  const r = reikna(null), h = S.html(r, { felag: 'X' });
  assert.equal(r.hopurId, null);
  assert.ok(r.svid.every((s) => s.flokkar.every((f) => f.pct === null && f.verd === null)));
  assert.match(h, /Stofna hóp og vista/); assert.match(h, /Enginn afsláttarhópur/);
  assert.doesNotMatch(S.html(r, { felag: 'X', opid: 'slokk' }), /data-rfsv-breyta/, 'stakar línur þurfa hóp fyrst');
});
test('stofnun er staðfest ÁÐUR en hópurinn verður til (175)', () => {
  const s = les('js/patches/175-rekstrarfelog.js');
  const f = s.slice(s.indexOf('async function applyRekfBase('), s.indexOf('window.RekfAfslattur='));
  assert.ok(f.indexOf('window.confirm(msg)') > 0 && f.indexOf('window.confirm(msg)') < f.indexOf('nyr.stofna()'));
  assert.match(f, /if\(nyr && gamli!=null\)/);
});

// ── þjónustusamningurinn (550) ──────────────────────────────────────────────
const s550 = les('js/patches/550-thjonustusamningar.js').replace(/\r\n/g, '\n');
const sneid = (a, b) => s550.slice(s550.indexOf(a), s550.indexOf(b));
const samn = new Function('window', "const iDag=()=>'2026-12-28';" + /const an_heimildar = txt => [^\n]*\n/.exec(s550)[0] + sneid('  function fyrstaLinaIFlokki(', '  // Skrifar samningaskrána. Skilar') + sneid('  function lesaKjor(', '  // Innri „(Heimild:') + 'return { byggja: byggjaSerakvaedi, lesa: lesaKjor };')(W);
const HOK = { slokkvitaeki: true, brunaslongur: true, brunavidvorun: true };
test('samningur: félag á prósentum fær prósentur og sinn eigin greiðslufrest', () => {
  const t = samn.byggja(HOK, '', 'Félag A', reikna(PCT));
  assert.match(t, /Yfirferð: 20% afsláttur/); assert.match(t, /Hleðsla: 25% afsláttur/);
  assert.match(t, /Brunaviðvörunarkerfi, skoðun: 10% afsláttur/);
  assert.match(t, /Brunaslöngur, yfirferð \| 30% afsláttur \| 2\.800 kr/);
  assert.match(t, /Greiðslufrestur 14 dagar/);
  assert.doesNotMatch(t, /Ný tæki/, '0 % er ekki auglýst sem afsláttur');
  assert.equal(samn.lesa(t).kort.length, 3);
});
test('samningur: félag á föstum verðum fær verðin, engan frest sem hópurinn nefnir ekki, og sniðið skilur textann', () => {
  const t = samn.byggja(HOK, '', 'Félag B', reikna(FAST));
  assert.match(t, /Yfirferð \| fast verð \| 2\.000 kr/); assert.match(t, /Hleðsla \| fast verð \| 4\.000 kr/); assert.match(t, /Brunaslöngur, yfirferð \| fast verð \| 2\.500 kr/);
  assert.match(t, /Akstur \| umsamið verð \| 2\.200 kr/);
  assert.match(t, /Fastir liðir \(enginn afsláttur\): .*Uppsetning 2\.350 kr/); assert.match(t, /Vinna pr\. Klst 12\.500 kr/);
  assert.doesNotMatch(t, /Greiðslufrestur/);
  const k = samn.lesa(t);
  assert.ok(k, 'verðlínurnar prentast sem tafla, ekki hrár texti');
  assert.equal(k.rodir.length, 4);
});
