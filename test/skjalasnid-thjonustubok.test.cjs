// Þjónustubók (584) í útliti Skjalasniðsins (604) — 30.12.2026. Agnar: útlitið á að fara á ÖLL skjöl í kerfinu.
// Keyrsla: node --test test/skjalasnid-thjonustubok.test.cjs. Öll nöfn, kennitölur og tölur hér eru tilbúin; ekkert fer á netið né í grunn.
//
// Það sem prófin verja:
//   1. EFNIÐ er óbreytt: nýja bókin ber hvert orð og hverja tölu sem gamla bókin prentar (forsíða, kerfisupplýsingar, aukakaflar,
//      leiðbeiningar, atvikaskrá, athugasemdir) og ekkert umfram það. Sömu skilyrði gilda: kerfisupplýsingar aðeins þegar hakað er við þær,
//      aukasími aðeins þegar hann er annar en neyðarnúmerið, tómir hópar og tómir kaflar prentast ekki, færsla með dagsetningu einni prentast ekki.
//   2. Langt efni stendur í töflulínum beint undir kortinu, svo sniðið geti skipt því á síðumörkum (ekkert risakort).
//   3. Bæklingurinn raðast á arkir nákvæmlega eins og impose() gerir í gamla smiðnum.
//   4. Varaleiðin: án sniðsins, með neyðarrofanum eða þegar smíðin bregst kemur gamla prentskjalið STAFRÉTT. Prentun stoppar aldrei.
//   5. Gamli smiðurinn (makePages / impose / printHtml) er óbreyttur: úttak hans er fest með tætigildi.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');

const ROT = path.join(__dirname, '..');
const les = p => fs.readFileSync(path.join(ROT, p), 'utf8');
const s602 = les('js/patches/602-brunavarnasamningur.js'), s604 = les('js/patches/604-skjalasnid.js'), s584 = les('js/patches/584-thjonustubok.js');

// Prófkrókar: sama aðferð og tools/audit-thjonustubok.cjs (föllin eru ekki á window í appinu). Nýju föllin eru sótt með typeof svo prófið
// falli á fullyrðingu, ekki á hleðslu, á meðan þau eru ekki til.
const KROKAR = ' window.__profBok={makePages,impose,printHtml,makeState,format,layout,' +
  'nyBok:typeof nyBok==="function"?nyBok:null,bokPrentHtml:typeof bokPrentHtml==="function"?bokPrentHtml:null,bkRod:typeof bkRod==="function"?bkRod:null,bkRada:typeof bkRada==="function"?bkRada:null};';
assert.ok(s584.includes(' entryStyle();'), 'krókurinn í 584 fannst ekki (audit-thjonustubok.cjs notar sama streng)');

// Gluggi með því sem skrárnar þurfa við hleðslu. o.an604 / o.an602: sniðið vantar · o.stillingar: app_settings.
function gluggi(o) {
  o = o || {};
  const hnutur = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, remove() {}, contains: () => false }, appendChild() {}, setAttribute() {}, remove() {}, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] });
  const document = Object.assign(hnutur(), { getElementById: () => hnutur(), createElement: hnutur, head: hnutur(), documentElement: hnutur(), body: hnutur(), title: '' });
  const vandamal = [], stillingar = Object.assign({}, o.stillingar || {});
  const window = { addEventListener() {}, location: { origin: 'https://example.is', pathname: '/', search: '', hash: '' }, logProblem: (k, t) => vandamal.push(k + ': ' + t), AppSettings: { path: l => stillingar[l] } };
  const ctx = Object.assign(window, { window, document, console: { log() {}, warn() {}, error() {} }, setTimeout: () => 0, clearTimeout() {}, Promise, Date, URL, Blob, atob, btoa, location: window.location, navigator: {},
    MutationObserver: class { observe() {} disconnect() {} }, fetch: async () => { throw new Error('ekkert net í prófi'); } });
  vm.createContext(ctx);
  if (!o.an602) vm.runInContext(s602, ctx);
  if (!o.an604) vm.runInContext(s604, ctx);
  vm.runInContext(s584.replace(' entryStyle();', KROKAR + ' entryStyle();'), ctx);
  return { window, vandamal, T: window.__profBok };
}
const GAMALT = { stillingar: { skjalasnid: { gamalt: true } } };
// sýnilegur texti skjalsins: stílar, skriftur og myndgögn tekin burt
const an = h => h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/data:[^"')]+/g, '').replace(/<[^>]+>/g, ' ')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
const ord = h => new Set(an(h).split(' ').filter(Boolean));
const erNytt = h => typeof h === 'string' && /^<!DOCTYPE html><html lang="is">/.test(h) && h.includes('class="sida"') && /<script>[\s\S]*snida[\s\S]*<\/script><\/body><\/html>$/.test(h);
const erGamalt = h => typeof h === 'string' && h.includes('class="paper') && !h.includes('class="sida"');
const meginmal = h => h.slice(h.indexOf('<main>') + 6, h.indexOf('</main>'));
const kortid = (h, merki) => { const m = meginmal(h), a = m.indexOf('<div class="kort" data-bk="' + merki + '">'); if (a < 0) return ''; const b = m.indexOf('<div class="kort" data-bk="', a + 10); return m.slice(a, b < 0 ? m.length : b); };
const fjoldi = (s, bit) => s.split(bit).length - 1;
const taeta = s => crypto.createHash('sha256').update(s).digest('hex');

const FELAG = { id: 19, nafn: 'Dæmi ehf. <script>alert(1)</script>', kennitala: '000000-0000', heimilisfang: 'Prófgata 1, 000 Prófbær' };
const LEIDB = [
  { stodvargerd: 'Stjórnstöð A', framleidandi: 'Framleiðandi B', virkja_hnappa: 'Sláðu inn kóða og ýttu á Enter.', vidbrogd_eld: '1. Hringdu í 112 ef eldur er laus.\n2. Ýttu á Stöðva bjöllur þegar hætta er liðin hjá.\n3. Ýttu á **Endurstilla kerfi** og síðan Endursetja.',
    vidbrogd_bilun: '• Lestu bilunina af skjánum.\n• Hafðu samband við þjónustuaðila.', heimild: 'Handbók prófunar, útgáfa 3.' },
  { stodvargerd: 'Stjórnstöð C', framleidandi: '', virkja_hnappa: '', vidbrogd_eld: 'Rýmdu húsið strax.', vidbrogd_bilun: '', heimild: 'Leiðbeiningablað prófunar.' }];
const KU = { thjonustuadili: 'Slökkvitæki ehf.', simi1: '565 4080', simi2: '555 0100', fjargaesla: '', stadur_kerfis: 'Prófgata 1, tæknirými',
  stodvar: [{ nr: '1', stjornstod: 'Stjórnstöð A', model: 'gerð 100', slaufur: '2', stadsetning: 'Anddyri á fyrstu hæð' }, { nr: '2', stjornstod: 'Undirstöð', model: '', slaufur: '', stadsetning: 'Kjallari' }],
  annar_bunadur: [{ tegund: 'Reyksogskerfi', fjoldi: '1', ath: 'Stigahús' }, { tegund: 'Slökkvikerfi', fjoldi: '', ath: '' }, { tegund: '', fjoldi: '', ath: '' }, { tegund: 'Spennugjafar', fjoldi: '2', ath: '' }],
  adrar_upplysingar: 'Lyklar að tæknirými eru í afgreiðslu.\nYfirlitsmynd er við hlið stjórnstöðvar.' };
const KAFLAR = [{ title: 'Kerfislýsing', text: 'Kerfið vaktar allar hæðir hússins.\n\n• Handboðar eru við alla útganga.\n• Bjöllur eru á hverri hæð <og> í kjallara.\nÝttu á **Hljóð af** til að þagga.' },
  { title: '', text: '' }, { title: '', text: 'Kafli án heitis fær sjálfgefið heiti.' }];
const FAERSLUR = [{ id: 1, dags: '2026-03-14', lysing: 'Falsboð frá reykskynjara í eldhúsi. Skynjari hreinsaður og kerfið endursett.', kvittun: 'Prófari A' },
  { id: 2, dags: '2026-09-02', lysing: '', kvittun: '' },                                  // dagsetning ein: prentast ekki
  { id: 'ny-1', dags: '', lysing: '', kvittun: '' },                                       // auð ný lína: ekki færsla
  { id: 3, dags: '2026-12-30', lysing: '', kvittun: 'Prófari B' },                          // kvittun ein: prentast
  { id: 4, dags: '2026-12-30', lysing: 'Árleg skoðun. Skýrsla 000: allt í lagi.\nNæsta skoðun að ári.', kvittun: 'Prófari A (skýrsla)' }];
// o: { teg, prent: {size, flip, info, blank}, ku, kaflar, leidb, dalkar, titlar, faerslur }
function stada(T, o) {
  o = o || {};
  const ku = Object.assign({}, KU, o.ku || {}, { _prent: Object.assign({ size: 'a4flat', flip: 'long', info: true, blank: 24 }, o.prent || {}),
    _snid: { titles: o.titlar || {}, columns: o.dalkar || [], sections: o.kaflar || KAFLAR }, _leidbeiningar: o.leidb || LEIDB });
  return T.makeState({ company: FELAG, bok: { id: 'bok-1', fyrirtaeki_id: 19, kerfi: 'profun', updated_at: 'x', athugasemdir: '', kerfisupplysingar: JSON.parse(JSON.stringify(ku)) }, rows: JSON.parse(JSON.stringify(o.faerslur || FAERSLUR)) }, o.teg || 'brunakerfi');
}
const gamla = (T, st) => { const p = T.makePages(st); return T.printHtml(st, p, T.impose(p, st.fmt)); };

const G = gluggi(), T = G.T, S = G.window.Skjalasnid;
const ny = (st, o) => { assert.equal(typeof T.nyBok, 'function', 'nyBok er ekki til í 584'); return T.nyBok(S, st, o); };

test('nýja bókin ber sama efni og sú gamla: hvert orð og hver tala, og ekkert umfram', () => {
  for (const prent of [{ size: 'a4flat' }, { size: 'a5' }, { size: 'a4', flip: 'short' }]) {
    const st = stada(T, { prent }), g = gamla(T, st), h = ny(st, { ork: prent.size === 'a4flat' ? false : 'prent' });
    assert.ok(erNytt(h), prent.size + ': heilt Skjalasniðs-skjal');
    assert.ok(erGamalt(g), 'gamla skjalið er gamla skjalið');
    // númer kortanna (1, 2, 3 …) eru hluti af nýja útlitinu, ekki efni bókarinnar
    const a = ord(g), b = ord(h.replace(/<div class="kh"><i>\d+<\/i>/g, '<div class="kh">'));
    // blaðsíðutal gömlu síðufótanna („3/8“) kemur nú í hausinn þegar skjalið raðast á síður
    const vantar = [...a].filter(x => !b.has(x) && !/^\d+\/\d+$/.test(x)), umfram = [...b].filter(x => !a.has(x));
    assert.deepEqual(vantar, [], prent.size + ': orð úr gömlu bókinni vantar í þá nýju');
    assert.deepEqual(umfram, [], prent.size + ': nýja bókin ber orð sem sú gamla ber ekki');
    assert.ok(h.includes('<title>ÞJÓNUSTUBÓK – Brunaviðvörunarkerfi – Dæmi ehf. &lt;script&gt;alert(1)&lt;/script&gt;</title>'), 'sami titill og áður (nafn PDF-skrárinnar)');
    assert.ok(!h.includes('<script>alert'), 'nafn félagsins er varið');
    assert.ok(!/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u.test(an(h)), 'engin tákn (emoji) í skjalinu');
    assert.ok(!h.includes('toLocaleString'), 'toLocaleString er bannað í skjali');
  }
});

test('haus, forsíðuband og kortin eru eins og á prufusíðunni', () => {
  const h = ny(stada(T, {})), m = meginmal(h);
  assert.ok(h.includes('<div class="pi" data-d=""></div>'), 'engin dagsetning í hausnum (bókin ber enga í dag)');
  assert.ok(h.includes('<div class="ti"><div><div class="eb">ÞJÓNUSTUBÓK</div><h1>Brunaviðvörunarkerfi</h1></div><div class="th"><b>brunaholf.is</b></div></div>'), 'yfirtitill, titill og vefslóð');
  assert.ok(h.includes('data-buid="0"'), 'síðan er ekki lokasíða með undirskrift');
  assert.ok(m.startsWith('<div class="bk-fors" data-bk="cover"><div><span>Heimilisfang</span><b>Prófgata 1, tæknirými</b></div><div><span>Sími Brunahólfs</span><b>565 4080</b></div><div class="bk-ney"><span>Neyðarnúmer</span><b>850 5083</b></div></div>'), 'forsíðubandið fremst');
  // kortin í sömu röð og síðurnar í gömlu bókinni, númeruð frá 1
  const hausar = [...m.matchAll(/<div class="kort" data-bk="([^"]+)"><div class="kh"><i>(\d+)<\/i> <h2>([^<]*)<\/h2>/g)].map(x => x[1] + '|' + x[2] + '|' + x[3]);
  assert.deepEqual(hausar, ['info|1|Kerfisupplýsingar', 'custom-0|2|Kerfislýsing', 'custom-2|3|Kerfislýsing', 'guide|4|Notkunarleiðbeining', 'guide|5|Notkunarleiðbeining', 'log|6|Þjónustu- og atvikaskrá', 'notes|7|Athugasemdir']);
  assert.ok(kortid(h, 'guide').includes('<span class="kx">Stjórnstöð A · Framleiðandi B</span>'), 'gerð og framleiðandi hægra megin í haus leiðbeiningar');
  // staðurinn fellur á heimilisfang félagsins þegar hann er óskráður
  assert.ok(meginmal(ny(stada(T, { ku: { stadur_kerfis: '' } }))).includes('<span>Heimilisfang</span><b>Prófgata 1, 000 Prófbær</b>'));
  // titlar úr sniði bókarinnar
  const t = ny(stada(T, { titlar: { cover: 'VIÐHALDSBÓK', service: 'Brunakerfi hússins', info: 'Um kerfið', log: 'Atvik', notes: 'Minnispunktar', guide: 'Leiðbeining' } }));
  assert.ok(t.includes('<div class="eb">VIÐHALDSBÓK</div><h1>Brunakerfi hússins</h1>'));
  for (const x of ['<h2>Um kerfið</h2>', '<h2>Atvik</h2>', '<h2>Minnispunktar</h2>', '<h2>Leiðbeining</h2>']) assert.ok(t.includes(x), x);
});

test('kerfisupplýsingar: sömu hópar, línur og skilyrði', () => {
  const k = kortid(ny(stada(T, { prent: { size: 'a5' } }), { ork: 'prent' }), 'info');
  // A5: ein tafla beint undir kortinu (skiptist á síðumörkum), hópheiti sem flokkalínur
  assert.match(k, /^<div class="kort" data-bk="info"><div class="kh">[\s\S]*?<\/div><table class="tf tt bk-kv"><tbody>/);
  assert.deepEqual([...k.matchAll(/<tr class="fy"><td colspan="2">([^<]*)<\/td><\/tr>/g)].map(x => x[1]), ['Upplýsingar og þjónusta', 'Stjórnstöðvar / kerfi', 'Annar búnaður', 'Athugasemdir']);
  const linur = [...k.matchAll(/<tr(?: class="[^"]*")?><td>([^<]*)<\/td><td><b>([\s\S]*?)<\/b><\/td><\/tr>/g)].map(x => x[1] + '=' + x[2]);
  assert.deepEqual(linur, ['Fyrirtæki=Dæmi ehf. &lt;script&gt;alert(1)&lt;/script&gt;', 'Kennitala=000000-0000', 'Heimilisfang=Prófgata 1, tæknirými', 'Þjónustuaðili=Slökkvitæki ehf.', 'Sími=565 4080', 'Neyðarsími=850 5083', 'Aukasími=555 0100', 'Fjargæsla=',
    'Stöð 1=Stjórnstöð A · gerð 100', 'Fjöldi slaufa=2', 'Staðsetning=Anddyri á fyrstu hæð', 'Stöð 2=Undirstöð', 'Fjöldi slaufa=', 'Staðsetning=Kjallari',
    'Reyksogskerfi=1 · Stigahús', 'Slökkvikerfi=', 'Spennugjafar=2', 'Aðrar upplýsingar=Lyklar að tæknirými eru í afgreiðslu.', '=Yfirlitsmynd er við hlið stjórnstöðvar.']);
  // A4: tveir dálkar eins og á prufusíðunni þegar efnið er stutt; sömu línur
  const k4 = kortid(ny(stada(T, {})), 'info');
  assert.ok(k4.includes('<div class="bk-2d"><table class="tf tt bk-kv">'), 'tveggja dálka uppsetning á A4');
  assert.ok(k4.includes('<table class="tf tt bk-kv bk-br">'), 'athugasemdir í fullri breidd');
  assert.deepEqual([...k4.matchAll(/<tr(?: class="[^"]*")?><td>([^<]*)<\/td><td><b>([\s\S]*?)<\/b><\/td><\/tr>/g)].map(x => x[1] + '=' + x[2]), linur);
  // langar upplýsingar á A4: ein skiptanleg tafla í stað dálkanna
  const langt = kortid(ny(stada(T, { ku: { stodvar: Array.from({ length: 12 }, (_, i) => ({ nr: String(i + 1), stjornstod: 'Stöð', model: 'gerð ' + i, slaufur: '2', stadsetning: 'Hæð ' + i })) } })), 'info');
  assert.ok(!langt.includes('bk-2d') && /<\/div><table class="tf tt bk-kv"><tbody>/.test(langt), 'löng tafla stendur beint undir kortinu');
  // ekki hakað við kerfisupplýsingar: kortið prentast ekki
  const an_ = ny(stada(T, { prent: { info: false } }));
  assert.equal(kortid(an_, 'info'), ''); assert.ok(!an(an_).includes('Kennitala'));
  // aukasími sem er sá sami og neyðarnúmerið prentast ekki; tómir hópar prentast ekki
  const fatt = kortid(ny(stada(T, { ku: { simi2: '850-5083', stodvar: [], annar_bunadur: [{ tegund: '', fjoldi: '', ath: '' }] } })), 'info');
  assert.ok(!fatt.includes('Aukasími') && !fatt.includes('Stjórnstöðvar / kerfi') && !fatt.includes('Annar búnaður'));
  assert.ok(fatt.includes('Upplýsingar og þjónusta') && fatt.includes('Aðrar upplýsingar'));
  // annað kerfi ber sitt neyðarnúmer og sitt heiti
  const sl = ny(stada(T, { teg: 'slokkvikerfi', leidb: [] }));
  assert.ok(sl.includes('<h1>Slökkvikerfi</h1>') && sl.includes('<span>Neyðarnúmer</span><b>850 1780</b>') && sl.includes('<td>Neyðarsími</td><td><b>850 1780</b></td>'));
  assert.ok(sl.includes('<b>Brunahólf – slökkvikerfisþjónusta</b>'));
});

test('aukakaflar: heiti, áherslur og punktar eins og áður; tómur kafli prentast ekki', () => {
  const h = ny(stada(T, {})), k = kortid(h, 'custom-0');
  assert.match(k, /^<div class="kort" data-bk="custom-0"><div class="kh"><i>2<\/i> <h2>Kerfislýsing<\/h2><\/div><table class="tf bk-tx"><tbody>/);
  assert.deepEqual([...k.matchAll(/<tr(?: class="([^"]*)")?><td(?: class="([^"]*)")?>([\s\S]*?)<\/td><\/tr>/g)].map(x => (x[1] || '') + '|' + (x[2] || '') + '|' + x[3]), [
    '||Kerfið vaktar allar hæðir hússins.',
    'bk-bil|bk-li|<i>•</i>Handboðar eru við alla útganga.',
    '|bk-li|<i>•</i>Bjöllur eru á hverri hæð &lt;og&gt; í kjallara.',
    '||Ýttu á <b>Hljóð af</b> til að þagga.']);
  assert.equal(kortid(h, 'custom-1'), '', 'kafli án heitis og texta prentast ekki');
  assert.ok(kortid(h, 'custom-2').includes('<h2>Kerfislýsing</h2>') && kortid(h, 'custom-2').includes('<td>Kafli án heitis fær sjálfgefið heiti.</td>'));
  // kafli með heiti en engum texta prentast (eins og áður), án töflu
  const tomt = kortid(ny(stada(T, { kaflar: [{ title: 'Aðeins heiti', text: '' }] })), 'custom-0');
  assert.ok(tomt.includes('<h2>Aðeins heiti</h2>') && !tomt.includes('<table'));
  // mjög löng lína fer í fleiri töflulínur með sömu stöfum í sömu röð
  const setning = 'Kerfið er prófað og niðurstaðan skráð í bókina. ', lina = setning.repeat(70).trim();
  const l = kortid(ny(stada(T, { kaflar: [{ title: 'Langt', text: lina }] })), 'custom-0'), radir = [...l.matchAll(/<tr(?: class="[^"]*")?><td>([\s\S]*?)<\/td><\/tr>/g)].map(x => x[1]);
  assert.ok(radir.length >= 3 && radir.every(r => r.length <= 1400), 'löng lína skiptist í línur sem komast á blað');
  assert.equal(radir.join('').replace(/\s/g, ''), lina.replace(/\s/g, ''));
});

test('leiðbeiningar: aðeins kaflar með texta, fyrirsagnir og áherslur eins og áður', () => {
  const st5 = stada(T, { prent: { size: 'a5' } }), h5 = ny(st5, { ork: 'prent' }), m = meginmal(h5);
  const kort = m.split('<div class="kort" data-bk="guide">').slice(1).map(x => x.split('<div class="kort" data-bk="')[0]);
  assert.equal(kort.length, 2);
  // A5: ein tafla beint undir kortinu, fyrirsagnir kaflanna sem flokkalínur (standa aldrei einar neðst á síðu)
  assert.match(kort[0], /^<div class="kh"><i>4<\/i> <h2>Notkunarleiðbeining<\/h2><span class="kx">Stjórnstöð A · Framleiðandi B<\/span><\/div><table class="tf bk-tx bk-lei"><tbody>/);
  assert.deepEqual([...kort[0].matchAll(/<tr class="fy"><td(?: class="([^"]*)")?>([^<]*)<\/td><\/tr>/g)].map(x => (x[1] || '') + '|' + x[2]),
    ['|Virkja hnappa á stöð', 'bk-e|Viðbrögð við eldástandi', 'bk-b|Viðbrögð við bilunarástandi', 'bk-h|Heimild']);
  for (const x of ['<td>Sláðu inn kóða og ýttu á <b>Enter</b>.</td>', '<td class="bk-li"><i>1.</i>Hringdu í <b>112</b> ef eldur er laus.</td>', '<td class="bk-li"><i>2.</i>Ýttu á <b>Stöðva bjöllur</b> þegar hætta er liðin hjá.</td>',
    '<td class="bk-li"><i>3.</i>Ýttu á <b>Endurstilla kerfi</b> og síðan <b>Endursetja</b>.</td>', '<td class="bk-li"><i>•</i>Lestu bilunina af skjánum.</td>', '<td>Handbók prófunar, útgáfa 3.</td>']) assert.ok(kort[0].includes(x), x);
  assert.ok(!kort[0].includes('**'), 'stjörnurnar sjálfar prentast ekki');
  // seinni leiðbeiningin: enginn framleiðandi, aðeins tveir kaflar
  assert.ok(kort[1].includes('<span class="kx">Stjórnstöð C</span>'));
  assert.deepEqual([...kort[1].matchAll(/<tr class="fy"><td(?: class="([^"]*)")?>([^<]*)<\/td><\/tr>/g)].map(x => x[2]), ['Viðbrögð við eldástandi', 'Heimild']);
  // A4 með stuttum texta: fjórir reitir hlið við hlið eins og á prufusíðunni, sömu fyrirsagnir
  const k4 = kortid(ny(stada(T, {})), 'guide');
  assert.ok(k4.includes('<div class="bk-lg"><div><div class="bk-lh">Virkja hnappa á stöð</div>') && k4.includes('<div class="bk-lh bk-e">Viðbrögð við eldástandi</div>') && k4.includes('<div class="bk-lh bk-b">Viðbrögð við bilunarástandi</div>') && k4.includes('<div class="bk-lh bk-h">Heimild</div>'));
  // löng leiðbeining á A4 fer í skiptanlegu töfluna
  const lang = kortid(ny(stada(T, { leidb: [Object.assign({}, LEIDB[0], { vidbrogd_eld: Array.from({ length: 40 }, (_, i) => (i + 1) + '. Skref númer ' + (i + 1) + ' í viðbrögðum við eldi.').join('\n') })] })), 'guide');
  assert.ok(!lang.includes('bk-lg') && lang.includes('<table class="tf bk-tx bk-lei"><tbody>') && fjoldi(lang, '<td class="bk-li">') === 42);
  // engin leiðbeining valin: ekkert kort
  assert.equal(kortid(ny(stada(T, { leidb: [] })), 'guide'), '');
});

test('atvikaskrá: sömu dálkar, sömu færslur og sami fjöldi lína', () => {
  const lesa = (h) => { const k = kortid(h, 'log'); return { k, hausar: [...k.matchAll(/<th>([^<]*)<\/th>/g)].map(x => x[1]), radir: [...k.matchAll(/<tr(?: class="[^"]*")?>((?:<td>[\s\S]*?<\/td>)+)<\/tr>/g)].map(x => [...x[1].matchAll(/<td>([\s\S]*?)<\/td>/g)].map(y => y[1])) }; };
  const a = lesa(ny(stada(T, {})));
  assert.match(a.k, /^<div class="kort" data-bk="log"><div class="kh"><i>6<\/i> <h2>Þjónustu- og atvikaskrá<\/h2><\/div><table class="tf tt bk-log"><colgroup><col style="width:21\.000%"><col style="width:59\.000%"><col style="width:20\.000%"><\/colgroup><thead>/);
  assert.deepEqual(a.hausar, ['Dags.', 'Viðvörun / þjónusta', 'Kvittun']);
  const skrad = a.radir.filter(r => r.join('').replace(/&nbsp;|\u00a0/g, '').trim());
  assert.deepEqual(skrad, [['14.03.2026', 'Falsboð frá reykskynjara í eldhúsi. Skynjari hreinsaður og kerfið endursett.', 'Prófari A'], ['30.12.2026', '', 'Prófari B'],
    ['30.12.2026', 'Árleg skoðun. Skýrsla 000: allt í lagi.<br>Næsta skoðun að ári.', 'Prófari A (skýrsla)']]);
  assert.equal(a.radir.length, 24, 'færslur og auðar línur eru samtals 24 (sjálfgefið)');
  assert.equal(lesa(ny(stada(T, { prent: { blank: 36 } }))).radir.length, 36);
  assert.equal(lesa(ny(stada(T, { prent: { blank: 12 } }))).radir.length, 16, 'A4: aldrei færri en ein full síða af línum (16), eins og áður');
  assert.equal(lesa(ny(stada(T, { prent: { blank: 12, size: 'a5' } }), { ork: 'prent' })).radir.length, 12);
  // fleiri færslur en auðu línurnar: ein auð lína umfram, eins og áður
  const margar = Array.from({ length: 40 }, (_, i) => ({ id: i + 1, dags: '2026-01-' + String(1 + i % 28).padStart(2, '0'), lysing: 'Færsla ' + (i + 1), kvittun: 'Prófari' }));
  assert.equal(lesa(ny(stada(T, { faerslur: margar }))).radir.length, 41);
  // dálkarnir Kl. og Númer skynjara aðeins þegar þeir eru valdir, með heitum úr sniðinu
  const b = lesa(ny(stada(T, { dalkar: [{ key: 'kl', visible: true }, { key: 'skynjari', visible: true, label: 'Skynjari nr.' }, { key: 'lysing', label: 'Atvik' }] })));
  assert.deepEqual(b.hausar, ['Dags.', 'Kl.', 'Atvik', 'Skynjari nr.', 'Kvittun']);
  assert.deepEqual(b.radir[0], ['14.03.2026', '', 'Falsboð frá reykskynjara í eldhúsi. Skynjari hreinsaður og kerfið endursett.', '', 'Prófari A']);
  // mjög löng lýsing (t.d. samantekt úr skýrslu) fer í framhaldslínur svo ein lína verði aldrei hærri en síða
  const lysing = 'Samantekt skoðunar er skráð hér og hún er löng. '.repeat(60).trim();
  const c = lesa(ny(stada(T, { faerslur: [{ id: 1, dags: '2026-05-05', lysing, kvittun: 'Prófari' }] }))), hluti = c.radir.filter(r => r[1]);
  assert.ok(hluti.length >= 4 && hluti.every(r => r[1].length <= 420), 'löng lýsing skiptist í framhaldslínur');
  assert.equal(hluti.map(r => r[1]).join('').replace(/\s/g, ''), lysing.replace(/\s/g, ''));
  assert.deepEqual(hluti.map(r => r[0]).filter(Boolean), ['05.05.2026'], 'dagsetningin stendur aðeins í fyrstu línunni');
});

test('athugasemdir: skriflínur og samband eins og áður', () => {
  const k = kortid(ny(stada(T, {})), 'notes');
  assert.match(k, /^<div class="kort" data-bk="notes"><div class="kh"><i>7<\/i> <h2>Athugasemdir<\/h2><\/div><table class="tf bk-lin"><tbody>(?:<tr><td><\/td><\/tr>){18}<\/tbody><\/table><div class="bk-samb"><b>Brunahólf – brunakerfisþjónusta<\/b><div><span>Sími <strong>565 4080<\/strong><\/span><span>Neyðarnúmer <strong>850 5083<\/strong><\/span><\/div><\/div><\/div>/);
  const k5 = kortid(ny(stada(T, { prent: { size: 'a5' } }), { ork: 'prent' }), 'notes');
  assert.equal(fjoldi(k5.split('</table>')[0], '<tr><td></td></tr>'), 12, 'A5: 12 skriflínur eins og áður');
});

test('prentform: A4 stakar síður, A5-bæklingur á A4 langsniði, A4-bæklingur á A3', () => {
  const flatt = ny(stada(T, {}));
  assert.ok(!flatt.includes('id="bk-fyll"') && !flatt.includes('@page{size:A4 landscape') && !flatt.includes('body{display:grid') && !flatt.includes('148.5mm'), 'stakar A4-síður: engar arkir og engin fyllisíða');
  const a5 = ny(stada(T, { prent: { size: 'a5' } }), { ork: 'prent' });
  assert.ok(a5.includes('.sida{width:148.5mm;height:209.8mm}'), 'A5-síður í réttri stærð');
  assert.ok(a5.includes('@page{size:A4 landscape;margin:0}'), 'tvær A5-síður á A4 langsniði');
  assert.ok(/@media print\{body\{display:grid/.test(a5), 'arkaröðunin gildir aðeins á prenti');
  assert.ok(a5.includes('<template id="bk-fyll"><div class="sida" data-bk-fyll="1"'), 'fyllisíða (athugasemdir) til að fylla í fjórar síður á örk');
  const fyll = a5.slice(a5.indexOf('<template id="bk-fyll">'), a5.indexOf('</template>'));
  assert.ok(fyll.includes('<h2>Athugasemdir</h2>') && fyll.includes('<b>Brunahólf – brunakerfisþjónusta</b>') && fjoldi(fyll, '<tr><td></td></tr>') === 12);
  assert.ok(/\)\(\{"fjogur":true,"ork":true,"snua":true\},function bkRod\(/.test(a5), 'langhliðarsnúningur: bakhliðin snýst');
  const a4 = ny(stada(T, { prent: { size: 'a4', flip: 'short' } }), { ork: 'prent' });
  assert.ok(a4.includes('@page{size:A3 landscape;margin:0}') && !a4.includes('148.5mm'));
  assert.ok(/\)\(\{"fjogur":true,"ork":true,"snua":false\},function bkRod\(/.test(a4), 'skammhliðarsnúningur: ekkert snýst');
  // forskoðun í ritlinum: bókarsíður (fyllisíður með, engar arkir) og prentarkir á skjá (arkir, snúningurinn er á rammanum)
  const bokin = ny(stada(T, { prent: { size: 'a5' } }), { forskodun: true });
  assert.ok(/\)\(\{"fjogur":true,"ork":false,"snua":false\},/.test(bokin) && !bokin.includes('body{display:grid') && bokin.includes('html{overflow:hidden}'));
  const arkir = ny(stada(T, { prent: { size: 'a5' } }), { ork: 'skjar', forskodun: true });
  assert.ok(/\)\(\{"fjogur":true,"ork":true,"snua":false\},/.test(arkir) && !/@media print\{body\{display:grid/.test(arkir) && arkir.includes('body{display:grid;grid-template-columns:repeat(2,max-content)'));
  // skriftan er raunverulegt fall, fellt inn með toString (engin regla skrifuð í streng)
  assert.equal(typeof T.bkRada, 'function'); assert.ok(a5.includes('<script>(' + T.bkRada.toString() + ')('));
});

test('bæklingurinn raðast á arkir nákvæmlega eins og impose() í gamla smiðnum', () => {
  assert.equal(typeof T.bkRod, 'function', 'bkRod er ekki til í 584');
  for (const n of [4, 8, 12, 16, 40]) for (const flip of ['long', 'short']) {
    const sidur = Array.from({ length: n }, (_, i) => ({ nr: i + 1 }));
    // gamla: hver örk er [vinstri, hægri]; örk með rot snýst í heilu lagi um 180° (hægri síðan lendir vinstra megin, báðar á hvolfi)
    const vaent = T.impose(sidur, { size: 'a5', flip }).map(a => { const p = a.items.map(x => x.n); return (a.rot ? p.reverse() : p).map(x => x + (a.rot ? 'h' : '')).join(','); });
    const rod = T.bkRod(n, flip === 'long'), nytt = [];
    rod.map((r, i) => ({ sida: i + 1, o: r[0], snu: r[1] })).sort((a, b) => a.o - b.o).forEach((x, i) => { const k = Math.floor(i / 2); nytt[k] = (nytt[k] ? nytt[k] + ',' : '') + x.sida + (x.snu ? 'h' : ''); });
    assert.deepEqual(JSON.parse(JSON.stringify(nytt)), JSON.parse(JSON.stringify(vaent)), n + ' síður, ' + flip);
    assert.deepEqual(rod.map(r => r[0]).sort((a, b) => a - b), sidur.map((_, i) => i), 'hver síða á sitt sæti');
  }
});

test('varaleiðin: án sniðsins, með neyðarrofanum eða þegar smíðin bregst prentast gamla bókin stafrétt', () => {
  const prenta = (g, st) => { assert.equal(typeof g.T.bokPrentHtml, 'function', 'bokPrentHtml er ekki til í 584'); return g.T.bokPrentHtml(st); };
  for (const prent of [{ size: 'a5' }, { size: 'a4flat' }]) {
    // sniðið virkt: nýja skjalið, arkir aðeins á bæklingi
    const g0 = gluggi(), h0 = prenta(g0, stada(g0.T, { prent }));
    assert.ok(erNytt(h0)); assert.equal(h0.includes('@page{size:A4 landscape;margin:0}'), prent.size === 'a5'); assert.deepEqual(g0.vandamal, []);
    for (const [heiti, o] of [['604 vantar', { an604: true }], ['602 vantar', { an602: true }], ['neyðarrofinn', GAMALT]]) {
      const g = gluggi(o), st = stada(g.T, { prent }), h = prenta(g, st);
      assert.equal(h, gamla(g.T, st), heiti + ': gamla prentskjalið óbreytt'); assert.ok(erGamalt(h)); assert.deepEqual(g.vandamal, [], heiti + ': ekkert skráð sem bilun');
    }
    // smíðin bregst: gamla skjalið og bilunin skráð
    const g = gluggi(), st = stada(g.T, { prent });
    g.window.Skjalasnid.sida = () => { throw new Error('prófunarvilla í smíðinni'); };
    const h = prenta(g, st);
    assert.equal(h, gamla(g.T, st)); assert.deepEqual(g.vandamal, ['skjalasnid_smidi_brast: þjónustubók 19: prófunarvilla í smíðinni']);
  }
});

test('gamli smiðurinn er óbreyttur (makePages / impose / printHtml)', () => {
  // Tætigildin voru reiknuð á grunninum (commit 4acb493a) áður en nýja leiðin var skrifuð. Breytist gamla úttakið er varaleiðin ekki lengur sú sama.
  const g = gluggi({ an604: true });
  assert.equal(taeta(gamla(g.T, stada(g.T, { prent: { size: 'a5' } }))), '62c985e53f21cab05bfada15e784feba0fcdc7f9fe2c52bca83ff0189b6c0532');
  assert.equal(taeta(gamla(g.T, stada(g.T, { prent: { size: 'a4flat' } }))), 'd141dd7840cdffb05ac0cc1a86facc14e3768d9c540eb599021ac07745363e48');
  const st = stada(g.T, { prent: { size: 'a5' } }), p = g.T.makePages(st);
  assert.equal(p.length % 4, 0); assert.equal(p[0].kind, 'cover'); assert.equal(p[p.length - 1].kind, 'notes');
  const h = g.T.printHtml(st, p, g.T.impose(p, st.fmt));
  assert.ok(h.includes('A4 landscape') && h.includes('paper rot') && !h.includes('<script>'));
});
