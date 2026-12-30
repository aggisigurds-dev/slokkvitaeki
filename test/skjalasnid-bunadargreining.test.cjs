// Búnaðargreiningin og vinnublöðin tvö (474) í nýja skjalasniðinu (604) — 30.12.2026.
// Agnar: „fyndu kanski öll skjöl, skjalagerð í kerfinu og samræmdu útlitið á þeim öllum" · „megi bara keyra í gegn að setja þetta á allt".
// Keyrsla: node --test test/skjalasnid-bunadargreining.test.cjs. Öll nöfn, heimilisföng, tæki og myndir hér eru tilbúin; ekkert fer á netið né í grunn.
//
// Það sem prófin verja:
//   1. EFNIÐ er það sama og í gamla skjalinu: hver textabútur, hver tafla (reit fyrir reit) og hver mynd (sama gagnaslóð, jafn oft).
//      Teikningin er sama myndin og áður, svo merkin (S1, BS1 …) standa á sama stað á henni.
//   2. Engu er bætt við: hvert orð nýja skjalsins stendur í því gamla, nema umgjörð sniðsins.
//   3. Skilyrðin: engin tæki, engar athugasemdir, ekkert brunakerfi, upplýsingalínur án hakreits, útgangar ekki í textalista.
//   4. Vinnublöðin eru á A4 langsniði; langur tækjalisti heldur áfram á næsta blaði og engu tæki er sleppt.
//   5. Neyðarleiðin: vanti sniðið, sé neyðarrofinn á eða bregðist smíðin kemur gamla skjalið óbreytt (og atvikið er skráð).
//   6. Prentglugginn: sami gluggi og áður (skýrslusmiður Turbo les PDF-ið úr honum); komist nýja skjalið ekki á blað fer það gamla í hann.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROT = path.join(__dirname, '..');
const les = p => fs.readFileSync(path.join(ROT, p), 'utf8');
const s602 = les('js/patches/602-brunavarnasamningur.js');
const s604 = les('js/patches/604-skjalasnid.js');
const s474 = les('js/patches/474-bunadargreining.js');

const MYND = n => 'data:image/png;base64,MYND' + n + 'AAAA';

// Gluggi með því sem skrárnar þurfa. window === hnattræna svæðið (474 notar bæði window.X og ber nöfn: DB, TeiknForskodun).
// Langar biðklukkur (15 s varnagli prentunar, vaktir) eru ekki ræstar; stuttar keyra strax svo prentleiðin klárist í prófinu.
function gluggi(o) {
  o = o || {};
  const hnutur = () => ({ style: {}, appendChild() {}, setAttribute() {}, remove() {}, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [],
    width: 1, height: 1, toDataURL: () => MYND('STRIGI') });
  const document = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], createElement: hnutur, addEventListener() {}, head: hnutur(),
    documentElement: Object.assign(hnutur(), { dataset: {}, classList: { add() {}, remove() {} } }), body: Object.assign(hnutur(), { classList: { contains: () => false } }) };
  const G = { vandamal: [], vidvorun: [], snidid: 0, gluggar: [], gogn: o.gogn || {} };
  // letursóknin (602) fær tómt svar: skjalið fer þá út með hlekknum á letrið og ekkert er skráð. o.letur: letrið sem 602 skilar innfelldu.
  const ctx = { document, console: { log() {}, warn() {}, error() {} }, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, Promise, Date, URL, Blob, atob, btoa,
    fetch: () => Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve('') }),
    setTimeout: (f, ms) => (ms > 1000 ? 0 : setTimeout(f, 0)), MutationObserver: class { observe() {} } };
  ctx.window = ctx; ctx.addEventListener = () => {}; ctx.location = { origin: 'https://example.is', href: 'https://example.is/' };
  ctx.logProblem = (k, t) => G.vandamal.push(k + ': ' + t);
  ctx.alert = t => G.vidvorun.push(t);
  ctx.AppSettings = { path: l => (o.stillingar || {})[l] };
  // gagnagrunnurinn: svarar því sem prófið lætur hann hafa, engu öðru
  ctx.DB = { sb: { from: t => { const q = { select: () => q, eq: () => q, is: () => q, in: () => q, order: () => q,
    limit: () => Promise.resolve(G.gogn[t] && G.gogn[t].error ? { data: null, error: G.gogn[t].error } : { data: G.gogn[t] || [], error: null }) }; return q; } } };
  // teiknarinn (456): setur stærð strigans eftir hæðinni, teiknar ekkert
  ctx.TeiknForskodun = { teikna: (h, c) => { c.width = 1000; c.height = Math.round(1000 * (h.profAr || 0.8)); return Promise.resolve(); }, losaStora() {} };
  // prentglugginn: geymir allt sem er skrifað í hann. `of`: nýja skjalið kemst ekki á blað (snida merkir síðu data-of).
  ctx.open = () => {
    if (o.enginnGluggi) return null;
    const w = { skrifad: [], prentad: 0, focus() {}, print() { w.prentad++; }, addEventListener() {} };
    // `mynd`: ein mynd sem er ekki komin (prófið lætur hana skila sér og afkóðast); `leturSeint`: letrið hleðst fyrst eftir fyrstu röðun
    w.mynd = { hlust: {}, komin: false, afkodud: null };
    const mynd = { get complete() { return w.mynd.komin; }, addEventListener(t, f) { w.mynd.hlust[t] = f; }, decode: () => new Promise(res => { w.mynd.afkodud = res; }) };
    let hladid = 0;
    const fonts = { load: () => (o.leturSeint ? new Promise(res => setTimeout(() => { hladid = 4; res([]); }, 5)) : Promise.resolve([])), forEach(f) { for (let i = 0; i < hladid; i++) f({ status: 'loaded' }); } };
    w.document = { open() {}, close() {}, write(t) { w.skrifad.push(t); }, images: o.mynd ? [mynd] : [], readyState: 'complete', fonts, body: {},
      querySelector: s => (o.of && s.includes('data-of') && w.skrifad[w.skrifad.length - 1].includes('class="sida') ? {} : null) };
    G.gluggar.push(w); return w;
  };
  vm.createContext(ctx);
  if (!o.an602) vm.runInContext(s602, ctx);
  if (!o.an604) vm.runInContext(s604, ctx);
  vm.runInContext(s474, ctx);
  if (ctx.Skjalasnid) ctx.Skjalasnid.snida = () => { G.snidid++; return 1; };   // raunverulega sniðið þarf vafra; það er mælt í beislinu
  if (o.letur && ctx.BrunavarnaSamningur) ctx.BrunavarnaSamningur.leturInnfellt = () => Promise.resolve(o.letur);
  if (o.bila && ctx.Skjalasnid) ctx.Skjalasnid.sida = () => { throw new Error(o.bila); };
  G.window = ctx; G.B = ctx.BunadargreiningGluggi; G.skjol = G.B && G.B.skjol; return G;
}

// ───────── tilbúin greining: tvær hæðir, slökkvibúnaður, útgangur, brunakerfi, tillaga, upplýsingalína, texti ─────────
const LONG = 'Þessi athugasemd er viljandi löng svo hún fari yfir hundrað og sjötíu stafi og standi því aðeins í listanum aftar í skjalinu en ekki í samantektinni fremst, eins og reglan í gamla skjalinu segir til um.';
const R = {
  id: 7, company_id: 7, heimilisfang: 'Dæmigata 1 (kjallari og 1. hæð)', created_at: '2026-12-30T10:00:00Z', af: 'Claude (Arnold) — verkhringrás: prufa', stada: 'yfirfarin',
  heimildir: [{ titill: 'Aðaluppdráttur', dags: '2021-06-15', gildir: true }],
  tki: [
    { audkenni: 'S1', bunadur: 'Handslökkvitæki', haed: 'Kjallari', stadur: 'Við stiga & lyftu', tegund: 'Duft 6 kg' },
    { audkenni: 'BS1', bunadur: 'Brunaslanga', haed: 'Kjallari', stadur: 'Gangur', tegund: 'Slöngukefli 25 m' },
    { audkenni: 'S2', bunadur: 'Handslökkvitæki', haed: '1. hæð', stadur: 'Anddyri', tegund: 'Léttvatn 6 L', heimild: 'Tillaga: ekki á gildandi teikningu' },
    { audkenni: 'S3', bunadur: 'Handslökkvitæki', haed: '1. hæð', stadur: 'Eldhús <austur>', tegund: 'CO₂ 2 kg', upplysingar: true },
    { audkenni: 'ET1', bunadur: 'Eldvarnarteppi', haed: '1. hæð', stadur: 'Kaffistofa', tegund: 'Teppi' },
    { audkenni: 'ÚT1', bunadur: 'Útgangur', flokkur: 'flotti', haed: 'Kjallari', stadur: 'Bakdyr að porti' },
    { audkenni: 'R1', bunadur: 'Reykskynjari', flokkur: 'brunakerfi', haed: 'Kjallari', heimild: 'Talið af brunakerfisteikningu, blað 2.01.' },
    { audkenni: 'R2', bunadur: 'Reykskynjari', flokkur: 'brunakerfi', haed: '1. hæð', heimild: 'Talið af brunakerfisteikningu, blað 2.01.' },
    { audkenni: 'R3', bunadur: 'Reykskynjari', flokkur: 'brunakerfi', haed: '1. hæð', heimild: 'Talið af brunakerfisteikningu, blað 2.01.' },
    { audkenni: 'HB1', bunadur: 'Brunahandboði', flokkur: 'brunakerfi', haed: '1. hæð', heimild: 'Talið af brunakerfisteikningu, blað 2.01.' },
    { audkenni: '!', bunadur: 'Stjórnstöð', flokkur: 'brunakerfi', haed: '1. hæð', stadur: 'Anddyri, við inngang', tegund: 'Brunaviðvörunarkerfi' }
  ],
  athugasemdir: ['Slökkvitæki í eldhúsi á 1. hæð er ekki teiknað á gildandi teikningu.', LONG],
  texti: [{ titill: 'Brunavarnir', heimild: 'Aðaluppdráttur, blað 1.01, samþykktur 15.06.2021.', kaflar: [
    { fyrirsogn: 'Brunahólfun', texti: 'Hver hæð er sér brunahólf.\nStigahús er sér brunahólf með sjálflokandi hurðum.', lykill: true },
    { fyrirsogn: 'Flóttaleiðir', texti: 'Tvær óháðar flóttaleiðir eru af hverri hæð.' }] }]
};
const MYNDIR = [
  { nafn: 'Kjallari', src: MYND(1), ar: 0.8, bk: false, fj: '2 tæki · 1 ÚT · 1 brunakerfi' },
  null,   // hæð sem náðist ekki að teikna: gamla skjalið sleppir henni
  { nafn: '1. hæð', src: MYND(2), ar: 0.5, bk: false, fj: '3 tæki · 4 brunakerfi' },
  { nafn: 'Brunakerfi – 1. hæð', src: MYND(3), ar: 0.7, bk: true, fj: '' }
];
const HUS = MYND('HUS');
// hæðir vinnublaðsins eins og teiknaHaedir skilar þeim: { h, nafn, undir, src, ar, fj }
const taeki = (n, haed) => Array.from({ length: n }, (_, i) => ({ audkenni: 'S' + (i + 1), bunadur: 'Handslökkvitæki', haed, stadur: 'Gangur við herbergi ' + (100 + i), tegund: i % 2 ? 'Duft 6 kg' : 'Léttvatn 6 L' }));
const HAEDIR = [
  { nafn: 'Kjallari', undir: 'geymslur og tæknirými', src: MYND(11), ar: 0.8, fj: '2 tæki · 1 ÚT', h: { nafn: 'Kjallari — geymslur og tæknirými', tki: R.tki.filter(t => t.haed === 'Kjallari') } },
  { nafn: '1. hæð', undir: '', src: MYND(12), ar: 0.28, fj: '3 tæki', h: { nafn: '1. hæð', tki: R.tki.filter(t => t.haed === '1. hæð') } },
  { nafn: '2. hæð', undir: 'ekki hluti greiningarinnar', src: MYND(13), ar: 0.7, fj: '', h: { nafn: '2. hæð', markers: [
    { x: 10, y: 10, unitId: '5', audkenni: 'S9', stadur: 'Stigapallur' }, { x: 20, y: 20, tegund: 'Slöngukefli', stadur: 'Gangur' }, { x: 30, y: 30, sign: 'ut', kind: 'sign' }] } },
  { nafn: 'Ris', undir: '', src: '', ar: 0, fj: '', h: { nafn: 'Ris', markers: [] } }
];
const UNITS = { 5: { id: 5, type: 'Duft 6 kg', status: 'virkt' } };
const SKRAD = 'CO₂ 1 · Duft 2 · Léttvatn 2 · Slöngukefli 3';

const G = gluggi(), GAMALT = gluggi({ stillingar: { skjalasnid: { gamalt: true } } });

// ───────── hjálparföll: texti og töflur úr HTML ─────────
const af = h => h.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const hreinsa = h => h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/data:[^"')]+/g, '');
const anTitils = h => hreinsa(h).replace(/<title[\s\S]*?<\/title>/g, '');
// hakreitur nýja skjalsins er teiknaður reitur, í því gamla táknið ☐; auða strikið (____) er teiknað strik
const jafna = h => h.replace(/<i class="bg-bx"><\/i>/g, '☐').replace(/<span class="autt"><\/span>/g, '____________');
const butar = h => jafna(anTitils(h)).split(/<[^>]+>/).map(x => af(x).replace(/\s+/g, ' ').trim()).filter(Boolean);
const texti = h => af(jafna(hreinsa(h)).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const ord = h => texti(h).split(' ').filter(Boolean);
// töflur skjalsins: fylki af röðum, hver röð fylki af reitatexta (haus og bolur eins). Alauðar raðir (skriflínur) taldar sér.
function toflur(h, sia) {
  const ut = []; const re = /<table([^>]*)>([\s\S]*?)<\/table>/g; let m;
  const b = jafna(hreinsa(h));
  while ((m = re.exec(b))) {
    if (sia && !sia(m[1])) continue;
    const radir = (m[2].match(/<tr[\s\S]*?<\/tr>/g) || []).map(r => (r.match(/<t[hd][^>]*>[\s\S]*?<\/t[hd]>/g) || []).map(c => af(c.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()));
    ut.push(radir);
  }
  return ut;
}
const gagna = attr => !/bg-tx|bg-li/.test(attr);   // texta- og athugasemdatöflur nýja skjalsins eru uppsetning, ekki gagnatöflur
const anAudra = t => t.map(radir => radir.filter(r => r.some(Boolean)));
const fjoldi = (h, s) => h.split(s).length - 1;
const sidur = h => fjoldi(h, '<div class="sida');
const langsnid = h => fjoldi(h, '<div class="sida ls"');
// umgjörð sniðsins og orð sem prufusíðan bætir við hausinn; allt annað í nýja skjalinu verður að standa í því gamla
const UMGJORD = new Set(['Slökkvitæki', 'ehf.', 'Brunavarnir', '3', 'hæðir', 'á', 'blaði', '·', '—']);
const erDags = o => /^\d{2}\/\d{2}\/\d{4}\.?$/.test(o);
function ekkertNytt(nytt, gamalt, heiti) {
  const til = new Set(ord(gamalt).concat(ord((gamalt.match(/<title>([\s\S]*?)<\/title>/) || ['', ''])[1])));
  const umfram = ord(nytt).filter(o => !til.has(o) && !UMGJORD.has(o) && !erDags(o));
  assert.deepStrictEqual(umfram, [], heiti + ': orð í nýja skjalinu sem standa ekki í því gamla');
}
function alltMed(nytt, gamalt, heiti, undan) {
  const t = texti(nytt);
  butar(gamalt).forEach(b => { if (undan && undan(b)) return; assert.ok(t.includes(b), heiti + ': „' + b + '“ úr gamla skjalinu vantar í það nýja'); });
}

test('smíðaföllin eru gefin út og skila { html, nytt }; nýja útlitið er sjálfgefið þegar sniðið er hlaðið', () => {
  assert.ok(G.skjol && typeof G.skjol.greining === 'function' && typeof G.skjol.vinnublad === 'function', 'BunadargreiningGluggi.skjol');
  const s = G.skjol.greining(7, R, MYNDIR, HUS, 'ein');
  assert.strictEqual(s.nytt, true); assert.strictEqual(typeof s.html, 'string');
  assert.match(s.html, /^<!DOCTYPE html><html lang="is">/); assert.ok(s.html.includes('<div class="sida"'));
  assert.ok(s.html.includes('<title>Búnaðargreining — Dæmigata 1 (kjallari og 1. hæð)</title>'), 'sami titill og áður');
  const g = GAMALT.skjol.greining(7, R, MYNDIR, HUS, 'ein');
  assert.strictEqual(g.nytt, false); assert.ok(g.html.includes('<section class="fors">') && !g.html.includes('class="sida'));
  assert.deepStrictEqual(G.vandamal, []);
});

test('búnaðargreining á einni síðu: sama efni og í gamla skjalinu, engu sleppt og engu bætt við', () => {
  const nytt = G.skjol.greining(7, R, MYNDIR, HUS, 'ein').html, gamalt = GAMALT.skjol.greining(7, R, MYNDIR, HUS, 'ein').html;
  // hausinn: yfirskrift gamla skjalsins stendur nú í tvennu lagi (yfirskrift og undirlína til hægri)
  alltMed(nytt, gamalt, 'ein síða', b => b === 'Búnaðargreining · brunavarnir og staðsetning búnaðar');
  const t = texti(nytt);
  assert.ok(t.includes('Búnaðargreining') && /brunavarnir og staðsetning búnaðar/i.test(t));
  assert.ok(t.includes('30/12/2026 · Claude · Yfirfarin'), 'dagsetning, höfundur og staða í haus');
  assert.ok(t.includes('Samantekt úr gildandi teikningu (15/06/2021) — lesið úr skjalinu sjálfu · 30/12/2026'));
  assert.ok(t.includes('1 handslökkvitæki eru TILLAGA — ekki teiknuð á gildandi teikningu; staðfesta á staðnum.'));
  assert.ok(t.includes('Skynjarar og handboðar: Talið af brunakerfisteikningu, blað 2.01.'));
  assert.strictEqual(fjoldi(t, LONG), 1, 'löng athugasemd stendur aðeins í listanum, ekki í samantektinni');
  assert.strictEqual(fjoldi(t, R.athugasemdir[0]), 2, 'stutt athugasemd stendur í samantekt og í lista, eins og áður');
  ekkertNytt(nytt, gamalt, 'ein síða');
  // töflurnar fjórar, reit fyrir reit: samantekt, búnaðarlisti, stakir hlutir brunakerfis, skynjarar taldir eftir hæð
  const tg = toflur(gamalt), tn = toflur(nytt, gagna);
  assert.strictEqual(tg.length, 4); assert.deepStrictEqual(tn, tg);
  assert.deepStrictEqual(tn[0][0], ['Búnaður', 'Kjallari', '1. hæð', 'Samtals']);
  assert.deepStrictEqual(tn[0][1], ['Handslökkvitæki', '1', '1', '2'], 'upplýsingalínan S3 er ekki talin');
  assert.deepStrictEqual(tn[0][tn[0].length - 1], ['Slökkvibúnaður (tæki + slöngur)', '2', '1', '3']);
  assert.deepStrictEqual(tn[1][1], ['S1', 'Handslökkvitæki', 'Kjallari', 'Við stiga & lyftu', 'Duft 6 kg', '☐']);
  assert.deepStrictEqual(tn[1].find(r => r[0] === 'S3'), ['S3', 'Handslökkvitæki', '1. hæð', 'Eldhús <austur>', 'CO₂ 2 kg', ''], 'upplýsingalína ber engan hakreit');
  assert.ok(!tn[1].some(r => r[0] === 'ÚT1') && !t.includes('Bakdyr að porti'), 'útgangar eru ekki taldir upp í texta (Agnar 10.12.2026)');
  assert.deepStrictEqual(tn[3].slice(1), [['1. hæð', 'Brunahandboði', '1'], ['1. hæð', 'Reykskynjari', '2'], ['Kjallari', 'Reykskynjari', '1']]);
  // myndirnar: sama gagnaslóð og jafn oft; teikningin er því sama myndin með merkin á sama stað
  [MYND(1), MYND(2), MYND(3), HUS].forEach(m => assert.strictEqual(fjoldi(nytt, 'src="' + m + '"'), fjoldi(gamalt, 'src="' + m + '"'), 'mynd ' + m));
  assert.strictEqual(fjoldi(nytt, 'src="' + MYND(1) + '"'), 1);
  assert.strictEqual(langsnid(nytt), 0, 'ein síða: allt upprétt'); assert.ok(sidur(nytt) >= 2);
  assert.ok(nytt.includes('<table'), 'skýrslusmiður Turbo bíður eftir töflu í glugganum');
  assert.ok(!/toLocaleString/.test(nytt));
});

// Uppröðun teikninganna á forsíðunni. Reitirnir bera fasta hæð (dílar), svo röðunin sést í HTML-inu án vafra; vafrinn mælir hana í beislinu.
test('búnaðargreining, teikningar á forsíðu: há blöð tvö og tvö, breið blöð í fullri breidd, og lækkuð lítillega ef það sparar síðu', () => {
  const haedir = (n, ar) => Array.from({ length: n }, (_, i) => ({ nafn: (i + 1) + '. hæð', src: MYND(i + 1), ar, bk: false, fj: '' }));
  const R0 = Object.assign({}, R, { athugasemdir: [], texti: [] });
  const fors = (m, hus) => { const h = G.skjol.greining(7, R0, m, hus, 'ein').html; return h.slice(h.indexOf('<div class="sida"'), h.indexOf('<div class="sida"', h.indexOf('<div class="sida"') + 5)); };
  const radir = h => (h.match(/<div class="bg-r" style="grid-template-columns:repeat\((\d),minmax\(0,1fr\)\);height:(\d+)px">/g) || []).map(x => /repeat\((\d)/.exec(x)[1] + 'x' + /height:(\d+)px/.exec(x)[1]);
  const stakir = h => (h.match(/<div class="bg-m" style="height:(\d+)px">/g) || []).map(x => +/(\d+)px/.exec(x)[1]);
  const myndir = h => fjoldi(h, '<img src="data:image/png;base64,MYND');

  // fjögur há blöð: tvær raðir með tveimur, ekki fjögur smá í einni röð; húsið við hlið samantektarinnar
  let h = fors(haedir(4, 0.9), HUS);
  assert.deepStrictEqual(radir(h).map(x => x[0]), ['2', '2'], 'tvær myndaraðir með tveimur blöðum: ' + radir(h));
  assert.strictEqual(myndir(h), 5); assert.ok(h.indexOf('alt="Húsið"') < h.indexOf('alt="1. hæð"') && h.includes('bg-m bg-n'), 'húsið við hlið samantektarinnar');
  assert.deepStrictEqual((h.match(/<span class="bg-midi">[^<]*/g) || []).map(x => x.split('>')[1]), ['1. hæð', '2. hæð', '3. hæð', '4. hæð'], 'hver teikning ber heiti hæðarinnar, húsmyndin ekkert');
  // þrjú há blöð og húsmynd: húsið tekur auða sætið við fyrstu hæðina
  h = fors(haedir(3, 0.9), HUS);
  assert.deepStrictEqual(radir(h).map(x => x[0]), ['2', '2']); assert.ok(h.indexOf('alt="Húsið"') < h.indexOf('alt="1. hæð"') && h.indexOf('alt="Húsið"') > h.indexOf('class="tf'), 'húsið í fyrstu myndaröð, á eftir samantektinni');
  // þrjú há blöð án húsmyndar: síðasta blaðið í hálfri breidd eins og hin, ekki teygt yfir alla síðuna
  h = fors(haedir(3, 0.9), '');
  assert.deepStrictEqual(radir(h).map(x => x[0]), ['2', '2']); assert.deepStrictEqual(stakir(h), []); assert.strictEqual(myndir(h), 3);
  // tvö há blöð: hlið við hlið (óbreytt regla); breið blöð: hvert undir öðru í fullri breidd (óbreytt regla)
  assert.deepStrictEqual(radir(fors(haedir(2, 0.9), '')).map(x => x[0]), ['2']);
  h = fors(haedir(3, 0.36), '');
  assert.deepStrictEqual(radir(h), []); assert.strictEqual(stakir(h).length, 3);
  // sex breið blöð komast ekki á eina síðu: lækkuð jafnt, mest um fimmtung, því þá sparast síða (annars stæði eitt blað eitt á auðri síðu)
  const full = stakir(fors(haedir(1, 0.36), ''))[0], sex = stakir(fors(haedir(6, 0.36), ''));
  assert.strictEqual(sex.length, 6); assert.ok(sex.every(x => x === sex[0]), 'öll jafnhá');
  assert.ok(sex[0] < full && sex[0] >= Math.round((full - 14) * 0.8) + 14, 'lækkuð en ekki meira en um fimmtung: ' + sex[0] + ' á móti ' + full);
  // fimm breið blöð: engin lækkun innan marka sparar síðu, svo þau halda fullri stærð
  assert.deepStrictEqual(stakir(fors(haedir(5, 0.36), '')), [full, full, full, full, full], 'full stærð þegar ekkert sparast');
});

test('búnaðargreining, hver hæð á sínu blaði: forsíðan ber engar teikningar og hver hæð fær eitt langsniðsblað', () => {
  const myndir = MYNDIR.filter(m => m && !m.bk);
  const nytt = G.skjol.greining(7, R, myndir, HUS, 'haedir').html, gamalt = GAMALT.skjol.greining(7, R, myndir, HUS, 'haedir').html;
  alltMed(nytt, gamalt, 'hver hæð', b => b === 'Búnaðargreining · brunavarnir og staðsetning búnaðar');
  ekkertNytt(nytt, gamalt, 'hver hæð');
  assert.strictEqual(langsnid(nytt), 2); assert.strictEqual(sidur(nytt), 4, 'forsíða, tvær hæðir, listinn');
  const bl = nytt.split('<div class="sida');
  assert.ok(!bl[1].includes(MYND(1)) && !bl[1].includes(MYND(2)) && bl[1].includes(HUS), 'forsíðan: húsmyndin en engar hæðir');
  assert.ok(bl[2].startsWith(' ls"') && bl[2].includes(MYND(1)) && texti('<div ' + bl[2]).includes('Dæmigata 1 (kjallari og 1. hæð) — Kjallari'));
  assert.ok(texti('<div ' + bl[2]).includes('2 tæki · 1 ÚT · 1 brunakerfi'), 'fjöldinn á hæðinni stendur við heiti hennar');
  assert.ok(bl[3].startsWith(' ls"') && bl[3].includes(MYND(2)));
  [MYND(1), MYND(2), HUS].forEach(m => assert.strictEqual(fjoldi(nytt, 'src="' + m + '"'), 1));
  assert.deepStrictEqual(toflur(nytt, gagna), toflur(gamalt));
});

test('skilyrðin halda sér: engin tæki, engar athugasemdir, ekkert brunakerfi, enginn texti, tillaga í stað yfirferðar', () => {
  const tom = { heimilisfang: 'Prófgata 2', created_at: '2026-12-01T09:00:00Z', af: 'Búnaðargreining (sjálfvirk)', stada: 'tillaga', tki: [] };
  const nytt = G.skjol.greining(8, tom, [], '', 'ein').html, gamalt = GAMALT.skjol.greining(8, tom, [], '', 'ein').html, t = texti(nytt);
  assert.match(nytt, /<p class="[^"]*\bath\b[^"]*">Enginn slökkvibúnaður fannst á teikningunum\.<\/p>/, 'p.ath: skýrslusmiður Turbo bíður eftir töflu EÐA þessari línu');
  assert.ok(!nytt.includes('<table'), 'engin tafla þegar ekkert er að telja');
  ['Athugasemdir', 'Brunaviðvörunarkerfi', 'TILLAGA', 'Skynjarar og handboðar', 'úr gildandi teikningu', 'Merki'].forEach(x => assert.ok(!t.includes(x), x + ' á ekki að standa'));
  assert.ok(t.includes('01/12/2026 · Sjálfvirk greining · Tillaga')); assert.ok(t.includes('Samantekt — lesið úr skjalinu sjálfu · 01/12/2026'));
  assert.ok(t.includes('Staðsetningar lesnar af samþykktum aðaluppdráttum og eru leiðbeinandi; endanlegt samþykki brunavarna er hjá hönnuði og slökkviliði.'));
  alltMed(nytt, gamalt, 'tóm greining', b => b === 'Búnaðargreining · brunavarnir og staðsetning búnaðar'); ekkertNytt(nytt, gamalt, 'tóm greining');
  // ein hæð: engir hæðadálkar í samantekt, aðeins Samtals
  const ein = Object.assign({}, tom, { tki: R.tki.filter(x => x.haed === 'Kjallari' && !x.flokkur) });
  assert.deepStrictEqual(toflur(G.skjol.greining(8, ein, [], '', 'ein').html, gagna)[0][0], ['Búnaður', 'Samtals']);
  // lykilkafli brunavarnatextans er auðkenndur, aðrir ekki
  const full = G.skjol.greining(7, R, MYNDIR, HUS, 'ein').html;
  assert.strictEqual(fjoldi(full, 'class="bg-lyk"'), 2, 'tvær málsgreinar lykilkaflans');
});

test('mjög langur búnaðarlisti og langur texti: hver lína er til staðar og listinn stendur í töflu sem sniðið skiptir á línumörkum', () => {
  const margir = Object.assign({}, R, { tki: taeki(140, '1. hæð').concat(R.tki.filter(x => x.flokkur === 'brunakerfi')),
    athugasemdir: Array.from({ length: 30 }, (_, i) => 'Athugasemd númer ' + (i + 1) + ' um búnað hússins.'),
    texti: [{ titill: 'Brunavarnir', heimild: 'Aðaluppdráttur.', kaflar: Array.from({ length: 40 }, (_, i) => ({ fyrirsogn: 'Kafli ' + (i + 1), texti: 'Málsgrein ' + (i + 1) + ' a.\nMálsgrein ' + (i + 1) + ' b.' })) }] });
  const nytt = G.skjol.greining(7, margir, [], '', 'ein').html, gamalt = GAMALT.skjol.greining(7, margir, [], '', 'ein').html;
  alltMed(nytt, gamalt, 'langur listi', b => b === 'Búnaðargreining · brunavarnir og staðsetning búnaðar');
  const tn = toflur(nytt, gagna); assert.deepStrictEqual(tn, toflur(gamalt)); assert.strictEqual(tn[1].length, 141, 'haus og 140 tæki');
  // löngu kaflarnir standa í kortum með töflu (table.tf beint í .kort), annars getur sniðið ekki skipt þeim milli síðna
  assert.match(nytt, /<div class="kort"><table class="tf tt"/, 'búnaðarlistinn');
  assert.match(nytt, /<table class="tf bg-tx"><tbody><tr class="fy"><td>Kafli 1<\/td><\/tr><tr><td>Málsgrein 1 a\.<\/td><\/tr>/, 'brunavarnatextinn: ein röð á málsgrein, fyrirsögn sem flokkshaus');
  assert.match(nytt, /<table class="tf bg-li"><tbody><tr><td>Athugasemd númer 1 um búnað hússins\.<\/td><\/tr>/, 'athugasemdirnar: ein röð á athugasemd');
});

test('vinnublað, þrjár hæðir á blaði: yfirlit fremst, svo hæðirnar þrjár og þrjár á A4 langsniði', () => {
  const s = G.skjol.vinnublad(7, R, HAEDIR, HUS, SKRAD, UNITS, 3), g = GAMALT.skjol.vinnublad(7, R, HAEDIR, HUS, SKRAD, UNITS, 3);
  assert.strictEqual(s.nytt, true); assert.strictEqual(g.nytt, false);
  const nytt = s.html, gamalt = g.html, t = texti(nytt);
  assert.ok(nytt.includes('<title>Vinnublað — Dæmigata 1</title>'), 'svigi greiningarinnar er ekki í fyrirsögn vinnublaðsins');
  assert.strictEqual(sidur(nytt), 3); assert.strictEqual(langsnid(nytt), 3, 'yfirlit + tvö blöð, öll á langsniði');
  const hausLina = b => /^Dags\. skoðunar:/.test(b);
  alltMed(nytt, gamalt, 'þrjár hæðir', hausLina); ekkertNytt(nytt, gamalt, 'þrjár hæðir');
  ['Dags. skoðunar: ____________ · Skoðað af: ____________', 'blað 1 af 2', 'blað 2 af 2', 'Skráð tæki á staðnum í kerfinu: ' + SKRAD, 'Merkin á teikningunum eru yfirfarin greining — staðfesta á staðnum.',
    'geymslur og tæknirými', 'ekki hluti greiningarinnar', 'Teikningin náðist ekki', 'Annað:'].forEach(x => assert.ok(t.includes(x), x));
  assert.match(t, /Vinnublað prentað \d{2}\/\d{2}\/\d{4}\./);
  assert.deepStrictEqual(toflur(nytt), toflur(gamalt), 'yfirlitstaflan (stytt hæðaheiti) og talningartafla hverrar hæðar');
  assert.deepStrictEqual(toflur(nytt)[0][0], ['Búnaður', 'Kj.', '1.', '2.', 'Ris', 'Samtals'], 'allar hæðir hússins í yfirliti, líka þær sem bera engan búnað');
  [MYND(11), MYND(12), MYND(13), HUS].forEach(m => assert.strictEqual(fjoldi(nytt, 'src="' + m + '"'), 1, 'mynd ' + m));
  assert.strictEqual(fjoldi(t, 'Annað:'), 4, 'ein skriflína á hverja hæð');
  // engin skráð tæki og tillaga
  const t2 = texti(G.skjol.vinnublad(7, Object.assign({}, R, { stada: 'tillaga' }), HAEDIR.slice(0, 1), '', '', UNITS, 3).html);
  assert.ok(t2.includes('Skráð tæki á staðnum í kerfinu: engin')); assert.ok(t2.includes('Merkin á teikningunum eru tillaga úr aðaluppdráttum — staðfesta á staðnum.')); assert.ok(t2.includes('blað 1 af 1'));
});

test('vinnublað, ein hæð á blaði: tækjalisti hæðarinnar með auðum línum, langsnið, og langur listi heldur áfram á næsta blaði', () => {
  const nytt = G.skjol.vinnublad(7, R, HAEDIR, '', SKRAD, UNITS, 1).html, gamalt = GAMALT.skjol.vinnublad(7, R, HAEDIR, '', SKRAD, UNITS, 1).html, t = texti(nytt);
  assert.strictEqual(sidur(nytt), 4); assert.strictEqual(langsnid(nytt), 4, 'ein hæð á hverju langsniðsblaði');
  alltMed(nytt, gamalt, 'ein hæð', b => /^Dags\. skoðunar:/.test(b) || b === 'Athugasemd' || b === 'Ath.'); ekkertNytt(nytt, gamalt, 'ein hæð');
  ['blað 1 af 4', 'blað 4 af 4', 'Dags. skoðunar: ____________ · Skoðað af: ____________', 'Dæmigata 1 · 2 tæki · 1 ÚT', 'Teikningin náðist ekki'].forEach(x => assert.ok(t.includes(x), x));
  assert.strictEqual(fjoldi(t, 'Skráð á staðnum í kerfinu, allar hæðir: ' + SKRAD), 4, 'skráðu tækin standa á hverju blaði');
  // sömu töflur (talning + tækjalisti) þegar auðu skriflínurnar eru teknar frá; hausinn Ath./Athugasemd fylgir uppsetningunni eins og áður
  const tn = anAudra(toflur(nytt)), tg = anAudra(toflur(gamalt));
  assert.strictEqual(tn.length, 8); assert.deepStrictEqual(tn, tg);
  assert.deepStrictEqual(tn[1], [['Nr.', 'Tæki og staður', '✓', 'Ath.'], ['S1', 'Duft 6 kg — Við stiga & lyftu', '', ''], ['BS1', 'Slöngukefli 25 m — Gangur', '', '']]);
  assert.deepStrictEqual(tn[3][0][3], 'Athugasemd', 'breið hæð (hótelgangur): taflan er undir teikningunni og dálkurinn heitir fullu nafni');
  assert.deepStrictEqual(tn[5].slice(1), [['S9', 'Duft 6 kg — Stigapallur', '', ''], ['•', 'Slöngukefli — Gangur', '', '']], 'hæð utan greiningar: merkin á Teikningu, ÚT-skiltið ekki talið');
  toflur(nytt).filter((x, i) => i % 2).forEach(x => assert.ok(x.filter(r => !r.some(Boolean)).length >= 3, 'auðar línur til að skrifa í'));
  assert.ok(!texti(G.skjol.vinnublad(7, R, HAEDIR, '', '', UNITS, 1).html).includes('Skráð á staðnum'), 'án skráðra tækja stendur línan ekki');
  // 90 tæki á einni hæð: listinn heldur áfram á framhaldsblaði, hvert tæki stendur einu sinni
  const stor = [Object.assign({}, HAEDIR[0], { fj: '90 tæki', h: { nafn: 'Kjallari', tki: taeki(90, 'Kjallari') } })];
  const langt = G.skjol.vinnublad(7, R, stor, '', SKRAD, UNITS, 1).html, tl = texti(langt);
  assert.ok(sidur(langt) >= 2 && langsnid(langt) === sidur(langt)); assert.ok(tl.includes('tækjalisti, framhald'));
  for (let i = 0; i < 90; i++) assert.strictEqual(fjoldi(langt, 'Gangur við herbergi ' + (100 + i) + '<'), 1, 'tæki ' + (i + 1));
  alltMed(langt, GAMALT.skjol.vinnublad(7, R, stor, '', SKRAD, UNITS, 1).html, 'langur tækjalisti', b => /^Dags\. skoðunar:/.test(b) || b === 'Athugasemd' || b === 'Ath.');
});

// skilagildið kemur úr öðru keyrslusvæði (vm): borið saman reit fyrir reit
const eins = (s, html, heiti) => { assert.strictEqual(s.nytt, false, heiti); assert.strictEqual(s.html, html, heiti + ': gamla skjalið orðrétt'); assert.deepStrictEqual(Object.keys(s).sort(), ['html', 'nytt'], heiti); };

test('neyðarleiðin: án sniðs, með neyðarrofa eða þegar smíðin bregst kemur gamla skjalið óbreytt', () => {
  const gG = GAMALT.skjol.greining(7, R, MYNDIR, HUS, 'ein').html, gV3 = GAMALT.skjol.vinnublad(7, R, HAEDIR, HUS, SKRAD, UNITS, 3).html, gV1 = GAMALT.skjol.vinnublad(7, R, HAEDIR, '', SKRAD, UNITS, 1).html;
  [['604 vantar', gluggi({ an604: true })], ['602 vantar', gluggi({ an602: true })], ['neyðarrofi', gluggi({ stillingar: { skjalasnid: { gamalt: true } } })]].forEach(([heiti, X]) => {
    eins(X.skjol.greining(7, R, MYNDIR, HUS, 'ein'), gG, heiti);
    eins(X.skjol.vinnublad(7, R, HAEDIR, HUS, SKRAD, UNITS, 3), gV3, heiti);
    eins(X.skjol.vinnublad(7, R, HAEDIR, '', SKRAD, UNITS, 1), gV1, heiti);
    assert.deepStrictEqual(X.vandamal, [], heiti + ': ekkert að skrá, sniðið er einfaldlega ekki í notkun');
  });
  const B = gluggi({ bila: 'bilun í smíði ' + 'x'.repeat(300) });
  eins(B.skjol.greining(7, R, MYNDIR, HUS, 'ein'), gG, 'smíðin bregst');
  eins(B.skjol.vinnublad(7, R, HAEDIR, HUS, SKRAD, UNITS, 3), gV3, 'smíðin bregst');
  eins(B.skjol.vinnublad(7, R, HAEDIR, '', SKRAD, UNITS, 1), gV1, 'smíðin bregst');
  assert.strictEqual(B.vandamal.length, 3);
  assert.match(B.vandamal[0], /^skjalasnid_smidi_brast: búnaðargreining 7: bilun í smíði x+$/); assert.match(B.vandamal[1], /^skjalasnid_smidi_brast: vinnublað 7: bilun/);
  B.vandamal.forEach(v => assert.ok(v.length <= 'skjalasnid_smidi_brast: búnaðargreining 7: '.length + 160, 'villan er stytt í 160 stafi'));
  // gamla skjalið er orðrétt það sem það var: fastir bútar úr gamla smiðnum
  assert.ok(gG.includes('@page{size:A4;margin:14mm}') && gG.includes('<div class="haus"><div class="y">Búnaðargreining · brunavarnir og staðsetning búnaðar</div><h1>Dæmigata 1 (kjallari og 1. hæð)</h1>'));
  assert.ok(gG.includes('<td style="text-align:center">☐</td>') && gG.includes('<div class="mynd"><h2>Brunakerfi – 1. hæð</h2><img src="' + MYND(3) + '"></div>'));
});

// ───────── prentleiðin sjálf: sami gluggi og áður ─────────
const BORD = [{ haedir: [{ nafn: 'Kjallari', image_url: 'https://example.is/kjallari.png', markers: [{ x: 5, y: 5, audkenni: 'S1', tegund: 'Duft 6 kg' }] }, { nafn: '1. hæð', image_url: 'https://example.is/haed1.png', profAr: 0.5, markers: [] }] }];
const GOGN = { teikning_bord: BORD, uttaeki: [{ id: 1, type: 'Duft 6 kg', status: 'virkt' }, { id: 2, type: 'Léttvatn 6 L', status: 'virkt' }, { id: 3, type: 'Duft 6 kg', status: 'úrelt' }] };
const bida = async (skilyrdi, heiti) => { for (let i = 0; i < 400; i++) { if (skilyrdi()) return; await new Promise(r => setTimeout(r, 5)); } assert.fail('beðið árangurslaust: ' + heiti); };
const sidast = w => w.skrifad[w.skrifad.length - 1];

test('prentun: nýja skjalið fer í gluggann sem opnaðist við smellinn, er sniðið og prentað; skilagildið er óbreytt (ekkert)', async () => {
  for (const [kall, merki] of [[X => X.skjol.prenta(7, R, 'ein'), '<div class="sida"'], [X => X.skjol.prenta(7, R, 'haedir'), '<div class="sida ls"'],
    [X => X.skjol.prentaVinnublad(7, R, 1), '<div class="sida ls"'], [X => X.skjol.prentaVinnublad(7, R, 3), '<div class="sida ls"']]) {
    const X = gluggi({ gogn: GOGN });
    assert.strictEqual(kall(X), undefined);
    const w = X.gluggar[0]; assert.ok(w, 'glugginn opnast strax, áður en nokkuð er sótt'); assert.ok(w.skrifad[0].includes('Teikna hæðirnar…'));
    await bida(() => w.prentad, 'prentun ' + merki);
    assert.ok(sidast(w).includes(merki), 'nýja útlitið í glugganum'); assert.strictEqual(w.skrifad.length, 2); assert.ok(X.snidid >= 1, 'sniðið raðar á síður áður en prentað er');
    assert.strictEqual(w.prentad, 1); assert.deepStrictEqual(X.vandamal, []);
  }
});

// Skýrslusmiður Turbo (pdf_ur_appinu.cjs) tekur PDF af glugganum 1,5 sek. eftir að hann sér töflu og allar myndir komnar. Skjalið verður
// því að vera komið á síður ÁÐUR en það skilyrði getur sést: í sama verki og síðasta myndin skilar sér, án þess að bíða eftir afkóðun eða letri.
test('prentun: raðað á síður í sama verki og síðasta myndin skilar sér; afkóðun mynda tefur aðeins prentskipunina', async () => {
  const orverk = async () => { for (let i = 0; i < 50; i++) await null; };   // aðeins örverk (microtasks): engin klukka, ekkert nýtt verk
  for (const [kall, leturSeint, radanir] of [[X => X.skjol.prenta(7, R, 'ein'), false, 1], [X => X.skjol.prentaVinnublad(7, R, 1), false, 1], [X => X.skjol.prenta(7, R, 'haedir'), true, 2]]) {
    const X = gluggi({ gogn: GOGN, mynd: true, leturSeint });
    kall(X); const w = X.gluggar[0];
    await bida(() => w.skrifad.length === 2, 'nýja skjalið skrifað');
    await new Promise(r => setTimeout(r, 20));
    assert.strictEqual(X.snidid, 0, 'ekki raðað fyrr en myndin er komin (stærð hennar ræður uppsetningunni)');
    assert.ok(w.mynd.hlust.load && w.mynd.hlust.error, 'hlustað eftir að myndin skili sér eða bregðist');
    w.mynd.komin = true; w.mynd.hlust.load(); await orverk();
    assert.strictEqual(X.snidid, 1, 'raðað á síður í sama verki og myndin skilaði sér');
    await new Promise(r => setTimeout(r, 20));
    assert.strictEqual(X.snidid, radanir, 'raðað aftur aðeins ef letrið hlóðst eftir fyrstu röðun');
    assert.strictEqual(w.prentad, 0, 'prentskipunin bíður eftir að myndin sé afkóðuð');
    assert.ok(w.mynd.afkodud, 'beðið eftir afkóðun'); w.mynd.afkodud();
    await bida(() => w.prentad, 'prentun eftir afkóðun');
    assert.strictEqual(w.prentad, 1); assert.strictEqual(X.snidid, radanir); assert.strictEqual(w.skrifad.length, 2); assert.deepStrictEqual(X.vandamal, []);
  }
});

test('prentun: komist nýja skjalið ekki á blað fer gamla skjalið í sama glugga og atvikið er skráð', async () => {
  for (const [kall, hvad, gamaltMerki] of [[X => X.skjol.prenta(7, R, 'ein'), 'búnaðargreining 7', '<section class="fors">'], [X => X.skjol.prentaVinnublad(7, R, 1), 'vinnublað 7', '<section class="blad blad1">'],
    [X => X.skjol.prentaVinnublad(7, R, 3), 'vinnublað 7', '<section class="blad">']]) {
    const X = gluggi({ gogn: GOGN, of: true });
    kall(X); const w = X.gluggar[0];
    await bida(() => w.prentad, 'prentun gamla skjalsins: ' + hvad);
    assert.ok(sidast(w).includes(gamaltMerki) && !sidast(w).includes('class="sida'), 'gamla útlitið tók við'); assert.strictEqual(w.skrifad.length, 3);
    assert.strictEqual(w.prentad, 1, 'prentað einu sinni');
    assert.strictEqual(X.vandamal.length, 1); assert.ok(X.vandamal[0].startsWith('skjalasnid_smidi_brast: ' + hvad + ': Efnið kemst ekki á blaðið'), X.vandamal[0]);
  }
});

test('prentun með neyðarrofa eða án sniðs: gamla leiðin óbreytt, ekkert sniðið og ekkert skráð', async () => {
  for (const o of [{ stillingar: { skjalasnid: { gamalt: true } } }, { an604: true }]) {
    const X = gluggi(Object.assign({ gogn: GOGN }, o));
    X.skjol.prenta(7, R, 'ein'); const w = X.gluggar[0];
    await bida(() => w.prentad, 'gamla prentunin');
    assert.ok(sidast(w).includes('<section class="fors">')); assert.strictEqual(w.skrifad.length, 2); assert.strictEqual(X.snidid, 0); assert.deepStrictEqual(X.vandamal, []);
  }
});

test('prentun: lokaður sprettigluggi og villa í gögnum haga sér eins og áður', async () => {
  const L = gluggi({ gogn: GOGN, enginnGluggi: true });
  assert.strictEqual(L.skjol.prenta(7, R, 'ein'), undefined); assert.strictEqual(L.skjol.prentaVinnublad(7, R, 1), undefined);
  assert.deepStrictEqual(L.vidvorun, ['Vafrinn lokaði glugganum — leyfðu sprettiglugga fyrir síðuna.', 'Vafrinn lokaði glugganum — leyfðu sprettiglugga fyrir síðuna.']);
  const V = gluggi({ gogn: { teikning_bord: { error: new Error('nær ekki sambandi') }, uttaeki: [] } });
  V.skjol.prentaVinnublad(7, R, 3); const w = V.gluggar[0];
  await bida(() => w.document.body.textContent, 'villutexti');
  assert.strictEqual(w.document.body.textContent, 'Villa: nær ekki sambandi'); assert.strictEqual(w.prentad, 0);
  const E = gluggi({ gogn: { teikning_bord: [{ haedir: [] }], uttaeki: [] } });
  E.skjol.prentaVinnublad(7, R, 1); await bida(() => E.gluggar[0].document.body.textContent, 'engin teikning');
  assert.strictEqual(E.gluggar[0].document.body.textContent, 'Villa: Engin teikning hlóðst. Reyndu aftur þegar teikningin er tiltæk.');
});

test('takkarnir fjórir kalla prentföllin óbreytt og gamli smiðurinn stendur enn í skránni', () => {
  ["a === 'prenta-1' && S.rod) prentaVinnublad(cid, birt(S.rod), 1);", "a === 'prenta-3' && S.rod) prentaVinnublad(cid, birt(S.rod), 3);", "a === 'prenta' && S.rod) prenta(cid, birt(S.rod), 'ein');",
    "a === 'prenta-haedir' && S.rod) prenta(cid, birt(S.rod), 'haedir');", 'function forsidaHtml(r, myndir, hus, ham, allarH) {', 'function vinnubladHtml(r, haedir, hus, skrad) {',
    'function haedarBlad(x, r, nr, alls, units, skrad) {', 'function vinnublad1Html(r, haedir, hus, skrad, units) {', "var w = window.open('', '_blank');"].forEach(x => assert.ok(s474.includes(x), x));
  assert.ok(!s474.includes('.toLocaleString('), 'toLocaleString er bannað í skjölum (fellur í en-US á sumum vélum)');
});
