// Heildarrýni 28.12.2026: villurnar sem fundust og mega ekki koma aftur. Keyrsla: node --test test/ryni-heild-20261228.test.cjs
// Gögnin eru TILBÚIN.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ROT = path.join(__dirname, '..');
const les = (p) => fs.readFileSync(path.join(ROT, p), 'utf8').replace(/\r\n/g, '\n');
const P = 'js/patches/';

test('153: „fela slepptu“ notar reglu sem er til á sama stigi og filteredSorted()', () => {
  const s = les(P + '153-arsskodun.js');
  assert.match(s, /\n  function erIVopid\(c, curYear\)/);
  const f = s.slice(s.indexOf('\n  function filteredSorted('), s.indexOf('\n  function render() {'));
  assert.ok(f.includes('erIVopid(c, curYear)'));
  assert.ok(!/[^\w]_erIVopid\(/.test(f), 'filteredSorted() má ekki kalla á fall sem býr inni í render()');
  const fall = /\n  function erIVopid[\s\S]*?\n  }\n/.exec(s)[0];
  const w = { window: {}, isDoneYear: (c) => !!c.buid }; vm.createContext(w); vm.runInContext(fall + ';this.f=erIVopid', w);
  assert.equal(w.f({ _ars: { field_inspected_year: 2026 } }, 2026), true);
  assert.equal(w.f({ _ars: { field_inspected_year: 2025 } }, 2026), false);
  assert.equal(w.f({ buid: true, _ars: { field_inspected_year: 2026 } }, 2026), false);
});

test('199: samnLabel er á efsta stigi svo Senda-smellurinn nái í það', () => {
  const s = les(P + '199-doc-year-grid.js');
  const fall = /\n  function samnLabel\(s\)\{[\s\S]*?\n  }\n/.exec(s);
  assert.ok(fall, 'samnLabel á að vera á efsta stigi einingarinnar');
  const w = { STAMP_RE: /^drive-multitool/ }; vm.createContext(w); vm.runInContext(fall[0] + ';this.f=samnLabel', w);
  assert.equal(w.f({ src: 'doc', d: { file_name: 'Samningur A.pdf' } }), 'Samningur A');
  assert.equal(w.f({ a: { name: 'Viðhengi' } }), 'Viðhengi');
});

test('368: krefstStillinga er á efsta stigi (stjOpna notar það)', () => {
  const s = les(P + '368-thjonustubord5.js');
  assert.equal((s.match(/const krefstStillinga =/g) || []).length, 1);
  assert.match(s, /\n  const krefstStillinga =/);
});

test('474: 3D-tækin eru reiknuð á undan síulistanum', () => {
  const s = les(P + '474-bunadargreining.js');
  assert.ok(s.indexOf('var bln =') > 0 && s.indexOf('var bln =') < s.indexOf('if (bln) Object.keys(SIA_H)'));
});

test('494: hægt svar frá eldri opnun skiptir ekki um félag í opnu körfunni', async () => {
  const s = les(P + '494-vidbotarreikningur-karfa.js');
  const kafli = s.slice(s.indexOf('  let _opnun = 0;'), s.indexOf('  function loka()'));
  const hnutur = () => ({ textContent: '', innerHTML: '', value: '', classList: { add() {}, contains: () => true } });
  const reitir = {}; const ov = { classList: { add() {}, contains: () => true }, querySelector: (q) => (reitir[q] = reitir[q] || hnutur()) };
  const bid = {};
  const sb = { from: () => ({ select: () => ({ eq: (_, id) => ({ maybeSingle: () => new Promise((r) => { bid[id] = () => r({ data: { id, nafn: 'Félag ' + id, afslattur_pct: 0 } }); }) }) }) }) };
  const w = { ST: {}, ensure: () => ov, SB: () => sb, synaHam() {}, teiknaVerdlista() {}, teiknaKorfu() {}, samtolur() {}, skra() {}, esc: String, fmtPct: String,
    num: (x) => Number(x) || 0, thjonustuListi: () => [], VAT: 24, saekjaVorur: async () => [], _vorurSott: false, _vorurNu: [], Date, Math, Object, String };
  vm.createContext(w); vm.runInContext(kafli + ';this.open=open', w);
  const a = w.open(1, {}), b = w.open(2, {});
  bid[2](); await b; bid[1](); await a;
  assert.equal(w.ST.coId, 2); assert.equal(w.ST.co.id, 2); assert.equal(w.ST.co.nafn, 'Félag 2');
});

test('550: kjör án prósentutölu prentast sem texti og félagsnafn er ekki kóðað tvisvar', () => {
  const s = les(P + '550-thjonustusamningar.js');
  const fall = /const kjorKassi = [\s\S]*?;\n(?=    const kjorKassar)/.exec(s)[0];
  const w = { t: { dark: '#000' }, esc: (x) => String(x == null ? '' : x) }; vm.createContext(w); vm.runInContext(fall + ';this.f=kjorKassi', w);
  const h = w.f({ tegund: 'pct0', heiti: 'Slöngur', txt: 'enginn afsláttur' });
  assert.ok(h.includes('enginn afsláttur')); assert.ok(!h.includes('%<'));
  assert.ok(w.f({ tegund: 'pct', heiti: 'Yfirferð', pct: '20', extra: '' }).includes('20%'));
  for (const k of [h, w.f({ tegund: 'pct', heiti: 'x', pct: '5' })]) assert.equal((k.match(/<div/g) || []).length, (k.match(/<\/div>/g) || []).length);
  assert.ok(!/samþykktum kjörum ' \+ esc\(/.test(s));
});

test('585: kreditfærður reikningur er ekki ógreiddur, og staðir á sömu kennitölu halda sínu nafni', async () => {
  const solur = [
    { id: 1, num: 'R-1', customer_id: 10, customer_kt: '000000-0000', samtals: 100, greitt_med: 'reikningur', status: 'final' },
    { id: 2, num: 'K-1', customer_id: 10, samtals: -100, is_credit: true, credit_of: 1, status: 'final' },
    { id: 3, num: 'R-2', customer_id: 11, samtals: 50, greitt_med: 'reikningur', status: 'final' }];
  const q = { select: () => q, in: async () => ({ data: [{ id: 10, nafn: 'Staður A', kennitala: '000000-0000' }, { id: 11, nafn: 'Staður B', kennitala: '000000-0000' }] }) };
  const w = { console, DB: { sb: { from: () => q }, fetchAll: async () => solur } }; w.window = w;
  vm.createContext(w); vm.runInContext(les(P + '585-rekstrarfelag-hreyfingar.js'), w);
  const d = await w.RekfHreyfingar.saekja('F', [{ kt: '000000-0000', nafn: 'Staður A' }], true);
  const r = w.RekfHreyfingar.reikna(d, 'allt');
  assert.equal(r.sum.ogreitt, 50); assert.equal(r.sum.kredit, 100);
  assert.deepEqual([...r.byggNofn], ['Staður A', 'Staður B']);
  assert.ok(w.RekfHreyfingar.html(r, { _d: d }).includes('Kreditfært'));
});

test('gatt-slug: óinnskráður fær 401 og ekkert er lesið úr grunninum', () => {
  const s = les('netlify/functions/gatt-slug.cjs');
  const hlid = s.indexOf('await H.krefjastStarfsmanns(event)');
  assert.ok(hlid > 0 && hlid < s.indexOf('P.sbGet('));
});

/* ── Systkini sömu villna (villuleit 28.12.2026) ── */
test('548: seint svar um félag sem var valið á undan lendir ekki á opna reikningnum', async () => {
  const s = les(P + '548-gera-reikning.js');
  const kafli = s.slice(s.indexOf('  let _coNr = 0;'), s.indexOf('  /* ── LÍNUR ──'));
  const bid = {};
  const sb = { from: () => ({ select: () => ({ eq: (_, id) => ({ maybeSingle: () => new Promise((r) => { bid[id] = () => r({ data: { id, nafn: 'Félag ' + id } }); }) }) }) }) };
  const w = { S: { coNofn: {} }, SB: () => sb, toast() {}, breytt() {}, teikna() {} };
  vm.createContext(w); vm.runInContext(kafli + ';this.velja=veljaFyrirtaeki', w);
  const a = w.velja(1), b = w.velja(2);
  bid[2](); await b; bid[1](); await a;
  assert.equal(w.S.co.id, 2);
  for (const f of ['function nullstilla()', 'function hladaIStodu(']) assert.ok(s.slice(s.indexOf(f), s.indexOf(f) + 120).includes('_coNr++'), f + ' á að ógilda eldri leit');
});

test('386: seint svar um eldra kerfi lendir ekki á blaði nýja kerfisins', async () => {
  const s = les(P + '386-slokkvikerfi-skyrsla.js');
  const kafli = s.slice(s.indexOf('  let _velNr = 0;'), s.indexOf('  // ── reikningur (sama ferill og 165'));
  const bid = {};
  const w = { S: { fid: 1 }, window: {}, Companies: { list: [] }, clearTimeout, vista: async () => {}, saekjaSkodun: (k) => new Promise((r) => { bid[k.id] = () => r({ id: 'rod' + k.id }); }),
    saekjaSolu: async () => null, tomtBlad: () => ({ bun: [], auk: [], vok: [], eld: [] }), syna() {} };
  vm.createContext(w); vm.runInContext(kafli + ';this.velja=veljaKerfi', w);
  const a = w.velja({ id: 1 }), b = w.velja({ id: 2 });
  bid[2](); await b; bid[1](); await a;
  assert.equal(w.S.k.id, 2); assert.equal(w.S.rod.id, 'rod2');
});

test('DB.anKreditfaerdra: kreditnóta og kreditfærður reikningur falla út, og brostinn lestur kastar', async () => {
  const s = les('js/db.js');
  const kafli = s.slice(s.indexOf('  anKreditfaerdra: async function'), s.indexOf('  init: function() {'));
  const D = vm.runInNewContext('({' + kafli + '})');
  D.fetchAll = async () => [{ id: 2, credit_of: 1 }];
  assert.deepEqual((await D.anKreditfaerdra([{ id: 1 }, { id: 2 }, { id: 3 }])).map((x) => x.id), [3]);
  D.fetchAll = async () => { throw new Error('401'); };
  await assert.rejects(D.anKreditfaerdra([{ id: 1 }]));
  for (const f of ['00-legacy.js', '20-mark-invoice-paid.js', '48-notifications.js', '82-reikningar-monthly.js', '368-thjonustubord5.js']) assert.ok(les(P + f).includes('anKreditfaerdra('), f);
});

test('153: talningin „af Y“ sleppir ekki félagi með opið verk sem listinn sýnir', () => {
  assert.equal((les(P + '153-arsskodun.js').match(/!isSkippedLastYear\(c, curYear\) \|\| erIVopid\(c, curYear\)/g) || []).length, 3);
  assert.ok(!/skipHidden && isSkippedLastYear\(c, curYear\)\)/.test(les(P + '153-arsskodun.js')), 'samanburðurinn eftir ↻ notar sömu reglu');
});

/* ── Rýni á vinnu hinna lotanna 28.12.2026 ── */
test('578: takist vistun en ekki sóknin á eftir segir flipinn „Vistað“, ekki „ekkert var vistað“', async () => {
  const s = les(P + '578-rekstrarfelag-serverd.js');
  const kafli = s.slice(s.indexOf('  async function vistaUrVidmoti('), s.indexOf('  function bilun('));
  const sagt = [];
  const w = { console: { warn() {} }, window: { confirm: () => true }, stada: (x) => x.st, flokkaBreytingar: () => ({ rangt: [], breytingar: [{ key: 'ext_service' }] }), flokkurTxt: () => 'Yfirferð 20 %',
    vista: async () => { sagt.push('vistað'); }, saekja: async () => { throw new Error('net'); }, reiknaUr() {}, teikna() { sagt.push('teiknað'); }, uppfaeraHaus() {}, bilun: (_, __, t) => sagt.push(t), alert: (t) => sagt.push('ALERT ' + t) };
  vm.createContext(w); vm.runInContext(kafli + ';this.f=vistaUrVidmoti', w);
  await w.f({ st: { drog: {}, heimild: '' }, __r: { hopurId: 1, deilt: [] }, __d: { tier: {} }, dataset: {} }, 'Félag');
  assert.equal(sagt.length, 2); assert.match(sagt[1], /^✓ Vistað: Yfirferð 20 %/);
});

test('gátt: hlutakredit dregst frá kostnaði og upphæðir bera íslenskt snið í öllum vöfrum', () => {
  const s = les('gatt/yfirsyn.js'), m = {};
  vm.runInNewContext(s, { module: m });
  const g = m.exports.summary([{ dags: '2026-05-01', upphaed: 29047, kredit: 16820, tegund: 'a', bygging: 'x' }, { dags: '2026-06-01', upphaed: 1000, kredit: 0, tegund: 'a', bygging: 'x' }], 2026, false);
  assert.equal(g.total, 13227); assert.equal(g.types[0][1], 13227); assert.equal(g.sites[0][1], 13227);
  assert.ok(!/toLocale\w*String\((?!.*fellur)/.test(s.replace(/\/\/.*$/gm, '')));
  const money = vm.runInNewContext('(' + /const money=(.+);/.exec(s)[1] + ')');
  assert.equal(money(1229047), '1.229.047 kr.'); assert.equal(money(-900), '-900 kr.');
  assert.match(les('gatt/portal.js'), /kredit: kh \? Number\(kh\.upphaed\)/);
});
