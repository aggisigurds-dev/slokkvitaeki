#!/usr/bin/env node
'use strict';
/* SJÁLFVIRKI ÚTTEKTARTEXTINN (patch 294) SEGIR HVE MÖRG TÆKI VORU YFIRFARIN, HLAÐIN OG NÝ.
 *
 * Ósk Agnars 29.10.2026: „hve mörg voru yfirfarin, mörg hlaðin og ný" og „hlaðin (skipt um innihald)".
 * Mælir smida() úr patch 294 án nets (innsetning með gervi-umhverfi) á föstum tilvikum. Heildin = yfirferð + hleðsla
 * (hlaðið tæki er líka yfirfarið), ný tæki eru ekki í heildinni, slöngur/skynjarar eiga sínar línur.
 * Keyrsla:  node tools/audit-uttektartexti.cjs
 */
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'js/patches/294-uttektartexti.js'), 'utf8');

function run(units, choices, extras) {
  const store = {};
  if (extras) store['slokk_trip_1'] = JSON.stringify({ extras });
  const sb = {
    window: {}, console: { log() {} }, setTimeout: () => 0, clearTimeout() {},
    localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } },
    document: { addEventListener() {}, getElementById() { return null; }, querySelector() { return null; } },
    MutationObserver: function () { this.observe = () => {}; }, Event: function () {}, alert() {}, confirm() { return true; },
  };
  sb.window.Companies = { list: [{ id: 1, nafn: 'X' }] };
  // Tæki er annaðhvort tegundarheiti ('Léttvatn') eða [tegund, stærð] (['CO₂', '5 kg']).
  sb.window.DB = { cache: { units: units.map((t, i) => (t && typeof t === 'object' && !Array.isArray(t)) ? Object.assign({ id: i + 1, client: 'X', type: 'ABC Duft' }, t) : Array.isArray(t)
    ? { id: i + 1, client: 'X', type: t[0], size: t[1] }
    : { id: i + 1, client: 'X', type: t }) } };
  sb.window.UnitServicePicker = { getChoice: (co, id) => choices[id - 1] };
  sb.DB = sb.window.DB; sb.Companies = sb.window.Companies; sb.UnitServicePicker = sb.window.UnitServicePicker;
  new Function(...Object.keys(sb), src).apply(null, Object.values(sb));
  return sb.window.Uttektartexti.forskoda(1);
}
const L = 'Léttvatn', D = 'Duft', S = 'Brunaslanga';
const rep = (t, n) => Array(n).fill(t);
const TILVIK = [
  ['14 yfirferð', rep(L, 14), rep('yfirferd', 14), 'Öll 14 slökkvitæki yfirfarin og vottuð í lagi.'],
  ['2 yfirferð + 12 hlaðin', [...rep(L, 2), ...rep(L, 12)], [...rep('yfirferd', 2), ...rep('hledsla', 12)],
    'Öll 14 slökkvitæki yfirfarin og vottuð í lagi. 12 þeirra endurhlaðin (skipt um innihald) og vottuð í lagi.'],
  ['allt hlaðið', rep(D, 4), rep('hledsla', 4), 'Öll 4 slökkvitæki yfirfarin, endurhlaðin (skipt um innihald) og vottuð í lagi.'],
  ['eitt tæki', [L], ['yfirferd'], 'Eitt slökkvitæki yfirfarið og vottað í lagi.'],
  ['eitt hlaðið', [D], ['hledsla'], 'Eitt slökkvitæki yfirfarið, endurhlaðið (skipt um innihald) og vottað í lagi.'],
  ['blanda: yfirferð, hleðsla, ný, slöngur, ónýtt', [...rep(L, 10), D, ...rep(L, 3), ...rep(S, 6), L],
    [...rep('yfirferd', 10), 'hledsla', ...rep('nyitt', 3), ...rep('yfirferd', 6), 'onytt'],
    'Öll 11 slökkvitæki yfirfarin og vottuð í lagi nema eitt sem var dæmt ónýtt. Eitt þeirra endurhlaðið (skipt um innihald) og vottað í lagi. 3 nýjum léttvatnstækjum bætt við.\nBrunaslöngur prófaðar á fullum þrýstingi.'],
  // 16.11.2026 (Agnar, Birkimelur fid 1934): ný tæki eru nefnd eftir tegund og stærð, og NÝIR reykskynjarar
  // fá ekki „hljóðprófaðir og skipt um rafhlöður" — þeir voru settir upp, ekki þjónustaðir.
  ['bara ný', rep(L, 3), rep('nyitt', 3), '3 nýjum léttvatnstækjum bætt við.'],
  ['eitt nýtt, óþekkt tegund', ['Annað'], ['nyitt'], 'Einu nýju slökkvitæki bætt við.'],
  ['eitt nýtt duft 6 kg', [['ABC Duft', '6 kg']], ['nyitt'], 'Einu nýju 6 kg dufttæki bætt við.'],
  ['Birkimelur: allt nýtt', [...rep(['Léttvatn', '6 L'], 18), ...rep(['CO₂', '5 kg'], 3), ...rep(['Reykskynjari', 'Samtengjanlegir'], 21)],
    rep('nyitt', 42),
    '18 nýjum 6 L léttvatnstækjum og 3 nýjum 5 kg CO₂ slökkvitækjum bætt við. 21 nýjum samtengjanlegum reykskynjurum bætt við.'],
  ['þrjár nýjar tegundir', [['CO2', '2 kg'], ...rep(['Léttvatn', '6 L'], 2), ['Eldvarnarteppi', '100x100']], rep('nyitt', 4),
    '2 nýjum 6 L léttvatnstækjum, einu nýju 2 kg CO₂ slökkvitæki og einu nýju eldvarnarteppi bætt við.'],
  ['þjónustaðir skynjarar + einn nýr', [L, ...rep('Reykskynjari', 3)], ['yfirferd', 'yfirferd', 'yfirferd', 'nyitt'],
    'Eitt slökkvitæki yfirfarið og vottað í lagi. Reykskynjarar hljóðprófaðir og skipt um rafhlöður. Einum nýjum reykskynjara bætt við.'],
  ['aðeins þjónustaðir skynjarar', [L, ...rep('Reykskynjari', 2)], rep('yfirferd', 3),
    'Eitt slökkvitæki yfirfarið og vottað í lagi. Reykskynjarar hljóðprófaðir og skipt um rafhlöður.'],
];
// 16.12.2026 (Agnar, Tannlæknastofan Smárinn + „Merkingar" á blaði): ónýtt OG nýtt af sömu tegund fær sér setningu
// „reyndust ónýt en ný sett í staðinn"; V-merking á reikningnum gefur „Slökkvitækja V skilti fest upp …" sjálfkrafa.
const VM = [{ name: 'V-merking slökkvitæki', qty: 2 }];
TILVIK.push(
  ['Smárinn: 3 ónýt + 3 ný í staðinn', [...rep(['CO₂', '2 kg'], 3), ...rep(L, 3), ...rep(L, 3), S],
    [...rep('yfirferd', 3), ...rep('onytt', 3), ...rep('nyitt', 3), 'yfirferd'],
    'Öll 3 slökkvitæki yfirfarin og vottuð í lagi. 3 léttvatnstæki reyndust ónýt en 3 ný léttvatnstæki sett í staðinn.\nBrunaslanga prófuð á fullum þrýstingi.'],
  ['eitt ónýtt og eitt nýtt í staðinn', [L, L, L], ['yfirferd', 'onytt', 'nyitt'],
    'Eitt slökkvitæki yfirfarið og vottað í lagi. Eitt léttvatnstæki reyndist ónýtt en eitt nýtt léttvatnstæki sett í staðinn.'],
  ['ónýtt léttvatn, nýtt CO₂ — ekki „í staðinn"', [L, L, ['CO₂', '5 kg']], ['yfirferd', 'onytt', 'nyitt'],
    'Eitt slökkvitæki yfirfarið og vottað í lagi nema eitt sem var dæmt ónýtt. Einu nýju 5 kg CO₂ slökkvitæki bætt við.'],
  ['2 ónýt, 3 ný af sömu tegund — fjöldinn stemmir ekki, ekki fullyrt í staðinn', rep(L, 6), ['yfirferd', 'onytt', 'onytt', 'nyitt', 'nyitt', 'nyitt'],
    'Eitt slökkvitæki yfirfarið og vottað í lagi nema tvö sem voru dæmd ónýt. 3 nýjum léttvatnstækjum bætt við.'],
  ['V-skilti á reikningi, engin tæki', [], [], 'Slökkvitækja V skilti fest upp fyrir ofan slökkvitæki.', VM],
  ['V-skilti með tæki og slöngu (á undan slöngulínu)', [L, S], ['yfirferd', 'yfirferd'],
    'Eitt slökkvitæki yfirfarið og vottað í lagi. Slökkvitækja V skilti fest upp fyrir ofan slökkvitæki.\nBrunaslanga prófuð á fullum þrýstingi.', VM],
  ['raunverulega vöruheitið í vorur: V-merki slökkvitæki 15x15', [L], ['yfirferd'],
    'Eitt slökkvitæki yfirfarið og vottað í lagi. Slökkvitækja V skilti fest upp fyrir ofan slökkvitæki.', [{ name: 'V-merki slökkvitæki 15x15', qty: 2 }]],
  ['almenn merking telst EKKI V-skilti', [L], ['yfirferd'], 'Eitt slökkvitæki yfirfarið og vottað í lagi.', [{ name: 'Merking flóttaleiðar', qty: 1 }]],
  ['„Merkingar Slökkvitæki" eins og á blaðinu', [L], ['yfirferd'],
    'Eitt slökkvitæki yfirfarið og vottað í lagi. Slökkvitækja V skilti fest upp fyrir ofan slökkvitæki.', [{ name: 'V-Merkingar Slökkvitæki', qty: 1 }]],
);
const brot = [];
// 25.12.2026: textinn telur SÖMU tæki og reikningurinn (129) — auðkenni staðarins ræður og úrelt/ónýtt/geymsla/í vinnslu er ekki með.
TILVIK.push(['úrelt, ónýtt, geymsla og í vinnslu teljast ekki', [{ status: 'active' }, { status: 'ok' }, { status: 'urelt' }, { status: 'onytt' }, { status: 'geymsla' }, { status: 'i_vinnslu' }], ['yfirferd', 'yfirferd', 'yfirferd', 'yfirferd', 'yfirferd', 'yfirferd'], 'Öll 2 slökkvitæki yfirfarin og vottuð í lagi.']);
TILVIK.push(['nafni staðurinn á annarri skráningu telst ekki; tæki með gamalt nafn en rétt auðkenni telst', [{ fyrirtaeki_id: 1, client: 'Gamla heitið' }, { fyrirtaeki_id: 1 }, { fyrirtaeki_id: 9 }, { fyrirtaeki_id: 9 }, {}], ['yfirferd', 'yfirferd', 'yfirferd', 'yfirferd', 'yfirferd'], 'Öll 3 slökkvitæki yfirfarin og vottuð í lagi.']);
for (const [nafn, u, c, vaent, ex] of TILVIK) {
  const ut = run(u, c, ex);
  if (ut !== vaent) brot.push(nafn + ':\n    fékk   ' + JSON.stringify(ut) + '\n    átti að vera ' + JSON.stringify(vaent));
}
if (brot.length) { console.log('❌ RAUTT úttektartexti: ' + brot.length + ' brot'); brot.forEach(b => console.log('  - ' + b)); process.exit(1); }
console.log('✅ GRÆNT úttektartexti: fjöldi yfirfarinna, hlaðinna („skipt um innihald") og nýrra tækja stendur í textanum (' + TILVIK.length + ' tilvik)');
process.exit(0);
