// Verðskrá og Tilboð úr verðlista (502 · prentaVerdlista / prentaTilbod) og Verðskrá brunakerfisþjónustu (410 · prentHtmlBrunakerfi)
// í Skjalasniðinu (604) — 30.12.2026.
// Agnar: „fyndu kanski öll skjöl, skjalagerð í kerfinu og samræmdu útlitið á þeim öllum" · „megi bara keyra í gegn að setja þetta á allt".
// Keyrsla: node --test test/skjalasnid-verdskra.test.cjs. Listar, liðir, nöfn viðskiptavina og verð eru tilbúin.
//
// Það sem prófin verja:
//   1. Nýju skjölin bera SAMA efni og gömlu: haus seljanda, heiti lista, dagsetning, hópar, liðir með athugasemd og einingu, verð án og
//      með vsk úr sömu föllum (verdUtsyn, krN, kr, mvskTala, summa), „frá", „samkv. tilboði", strik þar sem verð vantar, og fóturinn.
//   2. Prentleiðin er sú sama: nýr gluggi, hnappurinn „Prenta / Vista PDF" efst (aðeins á skjá) og skjalið opnar prentgluggann sjálft.
//   3. Varaleiðin: án 604, án 602, með neyðarrofanum, eða bregðist nýi smiðurinn, fer skjalið út í gamla útlitinu. Prentun stoppar aldrei.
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
const s502 = les('js/patches/502-verdlistar.js');
const s410 = les('js/patches/410-thjonustu-tengingar.js');

// Gluggi þar sem `window` er sjálft hnattrýmið (502 les AppSettings beint). `an602` / `an604`: sniðið vantar. `stillingar`: app_settings.
function gluggi(o) {
  o = o || {};
  const hnutur = () => ({ style: {}, dataset: {}, appendChild() {}, setAttribute() {}, remove() {}, classList: { add() {}, remove() {}, contains: () => false } });
  const vandamal = [];
  const ctx = { console: { log() {}, warn() {}, error() {} }, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, requestAnimationFrame: () => 0, Promise, Date, URL, Blob, atob, btoa,
    document: { hidden: false, getElementById: () => null, createElement: hnutur, addEventListener() {}, head: hnutur(), documentElement: { dataset: {}, appendChild() {} }, body: hnutur(), querySelector: () => null, querySelectorAll: () => [] },
    addEventListener() {}, location: { origin: 'https://example.is' }, logProblem: (k, t) => vandamal.push(k + ': ' + t), AppSettings: { path: l => (o.stillingar || {})[l] } };
  ctx.window = ctx;
  vm.createContext(ctx);
  if (!o.an602) vm.runInContext(s602, ctx);
  if (!o.an604) vm.runInContext(s604, ctx);
  return { window: ctx, ctx, vandamal };
}
const an = h => h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/data:[^"')]+/g, '').replace(/<[^>]+>/g, ' ')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ');
const nu = new Date(), DAGS = nu.getDate() + '.' + (nu.getMonth() + 1) + '.' + nu.getFullYear();   // eins og kóðinn sniðar dagsetninguna
const VARALEIDIR = [{ an604: true }, { an602: true }, { stillingar: { skjalasnid: { gamalt: true } } }];
const SELJANDI = ['Slökkvitæki ehf', 'Helluhraun 10, 220 Hafnarfirði', 'kt. 600508-0400 · vsknr. 98107', 'Sími 565-4080 · slokkvitaeki@brunaholf.is'];
const FOTUR = 'Slökkvitæki ehf · Helluhraun 10, 220 Hafnarfirði · kt. 600508-0400 · Sími 565-4080';

// ───────────────────────────── 502: Verðskrá og Tilboð úr verðlista ─────────────────────────────
function hlada502(o) { const g = gluggi(o); vm.runInContext(s502, g.ctx); return { V: g.window.Verdlistar, vandamal: g.vandamal, window: g.window }; }

// Listi í sömu mynd og kóðinn geymir hann (normListi). Hópur án virkra liða, óvirkur liður, „frá"-verð, „samkv. tilboði", verðlaus liður,
// annað vsk-þrep og verð með tugabroti eru hér til að verja skilyrðin.
const LISTI = () => ({ id: 'profa', nafn: 'Prófalisti', vsk: 24,
  hopar: [{ id: 'h1', heiti: 'Skoðun og prófun' }, { id: 'h2', heiti: 'Vinna og akstur' }, { id: 'h3', heiti: 'Tómur hópur' }],
  lidir: [
    { id: 'a', nafn: 'Árleg prófskoðun', hopur: 'h1', eining: 'skoðun', verd: 30000, vsk: null, ath: 'Lágmarksgjald: 2 klst.', virkt: true, tegund: 'fast' },
    { id: 'b', nafn: 'Skoðun prófljóss', hopur: 'h1', eining: 'stk', verd: 1500, vsk: null, ath: '', virkt: true, tegund: 'fra' },
    { id: 'c', nafn: 'Sérverk & annað', hopur: 'h1', eining: 'verk', verd: null, vsk: null, ath: '', virkt: true, tegund: 'tilbod' },
    { id: 'd', nafn: 'Tímavinna', hopur: 'h2', eining: 'klst', verd: 10000, vsk: 11, ath: '', virkt: true, tegund: 'fast' },
    { id: 'e', nafn: 'Óvirkur liður', hopur: 'h2', eining: 'stk', verd: 900, vsk: null, ath: '', virkt: false, tegund: 'fast' },
    { id: 'f', nafn: 'Verðlaus liður', hopur: 'h2', eining: 'stk', verd: null, vsk: null, ath: '', virkt: true, tegund: 'fast' },
    { id: 'g', nafn: 'Brotaverð', hopur: 'h2', eining: 'm', verd: 1250.5, vsk: null, ath: '', virkt: true, tegund: 'fast' }
  ] });
// Tilboðslínur í sömu mynd og tilbodLinur skilar. 30.000 + 20 × 1.500 × 0,9 + 2,5 × 10.000 = 82.000 án vsk · með vsk 37.200 + 33.480 + 27.750 = 98.430.
const LINUR = L => { const x = id => L.lidir.filter(l => l.id === id)[0]; return [
  { x: x('a'), magn: 1, afsl: 0, vsk: 24, verd: 30000 }, { x: x('b'), magn: 20, afsl: 10, vsk: 24, verd: 1500 },
  { x: x('c'), magn: 1, afsl: 0, vsk: 24, verd: null }, { x: x('d'), magn: 2.5, afsl: 0, vsk: 11, verd: 10000 }]; };

const A = hlada502();

test('502 Verðskrá í nýja útlitinu: sama efni og áður', () => {
  const h = A.V.prentHtml.verdskra(LISTI()), t = an(h);
  assert.ok(h.startsWith('<!DOCTYPE html><html lang="is"><head><meta charset="utf-8"><title>Verðskrá — Slökkvitæki ehf</title>'), h.slice(0, 160));
  assert.match(h, /<div class="sida"[^>]*>/, 'nýja sniðið'); assert.ok(!/font-family:\s*Arial/.test(h), 'gamla útlitið er farið');
  assert.ok(h.includes('<div class="pi" data-d="' + DAGS + '">' + DAGS + '</div>')); assert.ok(h.includes('<div class="eb">Verðskrá</div><h1>Prófalisti</h1>'));
  for (const x of SELJANDI.concat(['Verðlisti', 'Prófalisti', 'Dags.: ' + DAGS, 'Liður', 'Eining', 'Verð án VSK', 'Verð m/VSK', 'Skoðun og prófun', 'Vinna og akstur',
    'Árleg prófskoðun', 'Lágmarksgjald: 2 klst.', 'Skoðun prófljóss', 'Sérverk & annað', 'Tímavinna', 'Verðlaus liður', 'Brotaverð',
    'Öll verð eru í íslenskum krónum. VSK 24 % nema annað sé tekið fram.', FOTUR]))
    assert.ok(t.includes(x), 'vantar: ' + x);
  assert.ok(!/undefined|null|NaN/.test(t), t);
  assert.ok(!t.includes('Óvirkur liður'), 'óvirkur liður prentast ekki'); assert.ok(!t.includes('Tómur hópur'), 'hópur án virkra liða prentast ekki');
  // hópurinn yfir sínum liðum; athugasemd liðar undir heitinu; eining; verð án vsk; verð með vsk feitletrað
  assert.ok(h.includes('<tr class="fy"><td colspan="4">Skoðun og prófun</td></tr><tr><td>Árleg prófskoðun<small class="vl-at">Lágmarksgjald: 2 klst.</small></td><td>skoðun</td><td class="r">30.000 kr</td><td class="r"><b>37.200 kr</b></td></tr>'));
  assert.ok(h.includes('<tr><td>Skoðun prófljóss</td><td>stk</td><td class="r">frá 1.500 kr</td><td class="r"><b>frá 1.860 kr</b></td></tr>'), '„frá"-verð');
  assert.ok(h.includes('<tr><td>Sérverk &amp; annað</td><td>verk</td><td class="r">samkv. tilboði</td><td class="r">samkv. tilboði</td></tr>'), 'aðeins krónutala er feitletruð');
  assert.ok(h.includes('<tr><td>Tímavinna</td><td>klst</td><td class="r">10.000 kr</td><td class="r"><b>11.100 kr</b></td></tr>'), 'vsk-þrep liðarins (11 %) ræður');
  assert.ok(h.includes('<tr><td>Verðlaus liður</td><td>stk</td><td class="r">—</td><td class="r">—</td></tr>'));
  assert.ok(h.includes('<tr><td>Brotaverð</td><td>m</td><td class="r">1.250,5 kr</td><td class="r"><b>1.551 kr</b></td></tr>'), 'einingaverð með tugabroti, samtala rúnnuð');
});

test('502 Verðskrá: listi án virkra liða segir það, og vsk-þrep listans stendur í neðanmálinu', () => {
  const L = LISTI(); L.lidir.forEach(x => { x.virkt = false; }); L.vsk = 11;
  const t = an(A.V.prentHtml.verdskra(L));
  assert.ok(t.includes('Engir virkir liðir í listanum')); assert.ok(t.includes('VSK 11 % nema annað sé tekið fram.')); assert.ok(!t.includes('Skoðun og prófun'));
});

test('502 Tilboð úr verðlista í nýja útlitinu: sama efni og áður', () => {
  const L = LISTI(), h = A.V.prentHtml.tilbod(L, LINUR(L), 'Dæmi & synir ehf.', ''), t = an(h);
  assert.ok(h.startsWith('<!DOCTYPE html><html lang="is"><head><meta charset="utf-8"><title>Tilboð — Slökkvitæki ehf</title>'));
  assert.match(h, /<div class="sida"[^>]*>/); assert.ok(!/font-family:\s*Arial/.test(h)); assert.ok(h.includes('<div class="eb">Tilboð</div><h1>Prófalisti</h1>'));
  for (const x of SELJANDI.concat(['Til', 'Dæmi & synir ehf.', 'Dags.: ' + DAGS, 'Liður', 'Magn', 'Verð án VSK', 'Afsl.', 'VSK', 'Samtals m/VSK', 'Skoðun og prófun', 'Vinna og akstur',
    'Árleg prófskoðun', 'Lágmarksgjald: 2 klst.', 'Samtals án VSK', '82.000 kr', '16.430 kr', 'Samtals með VSK', '98.430 kr', 'Öll verð eru í íslenskum krónum.', FOTUR]))
    assert.ok(t.includes(x), 'vantar: ' + x);
  assert.ok(!/undefined|null|NaN/.test(t), t);
  assert.ok(h.includes('<div class="eb">Til</div><b>Dæmi &amp; synir ehf.</b>'));
  // magn með einingu · einingaverð · afsláttur (tómt ef enginn) · vsk-þrep · samtals með vsk
  assert.ok(h.includes('<tr><td>Árleg prófskoðun<small class="vl-at">Lágmarksgjald: 2 klst.</small></td><td class="r">1 skoðun</td><td class="r">30.000 kr</td><td class="r"></td><td class="r">24 %</td><td class="r"><b>37.200 kr</b></td></tr>'));
  assert.ok(h.includes('<tr><td>Skoðun prófljóss</td><td class="r">20 stk</td><td class="r">1.500 kr</td><td class="r">10 %</td><td class="r">24 %</td><td class="r"><b>33.480 kr</b></td></tr>'));
  assert.ok(h.includes('<tr><td>Sérverk &amp; annað</td><td class="r">1 verk</td><td class="r">samkv. tilboði</td><td class="r"></td><td class="r">24 %</td><td class="r">—</td></tr>'), 'lína án verðs er ekki talin með');
  assert.ok(h.includes('<tr><td>Tímavinna</td><td class="r">2,5 klst</td><td class="r">10.000 kr</td><td class="r"></td><td class="r">11 %</td><td class="r"><b>27.750 kr</b></td></tr>'), 'tugakomma í magni');
  assert.ok(h.includes('<div class="r"><span>Samtals án VSK</span><b>82.000 kr</b></div><div class="r"><span>VSK</span><b>16.430 kr</b></div><div class="r alls"><span>Samtals með VSK</span><b>98.430 kr</b></div>'));
  assert.ok(!t.includes('Brotaverð'), 'liður án magns fer ekki á tilboðið');
});

test('502 Tilboð: „Til" prentast aðeins þegar viðtakandi er skráður, og athugasemdin kemur í stað fasta textans', () => {
  const L = LISTI();
  let h = A.V.prentHtml.tilbod(L, LINUR(L), '', ''), t = an(h);
  assert.ok(!h.includes('<div class="eb">Til</div>')); assert.ok(h.includes('<div class="eb">Verðlisti</div><b>Prófalisti</b>'), 'án viðtakanda ber spjaldið heiti listans og dagsetninguna');
  assert.ok(t.includes('Dags.: ' + DAGS));
  h = A.V.prentHtml.tilbod(L, LINUR(L), 'Dæmi ehf.', 'Gildir til <áramóta>.'); t = an(h);
  assert.ok(t.includes('Gildir til <áramóta>.')); assert.ok(h.includes('Gildir til &lt;áramóta&gt;.')); assert.ok(!t.includes('Öll verð eru í íslenskum krónum.'));
});

test('502: hnappurinn „Prenta / Vista PDF" er efst (aðeins á skjá) og skjalið opnar prentgluggann sjálft, eins og áður', () => {
  const L = LISTI();
  for (const h of [A.V.prentHtml.verdskra(L), A.V.prentHtml.tilbod(L, LINUR(L), '', '')]) {
    assert.match(h, /<body><div class="vl-stika"><button type="button" onclick="window\.print\(\)">Prenta \/ Vista PDF<\/button><\/div><div class="sida"/);
    assert.match(h, /@media print\{\.vl-stika\{display:none/, 'stikan fer ekki á blaðið');
    assert.strictEqual((h.match(/window\.print\(\)/g) || []).length, 2, 'hnappurinn og sjálfvirka prentunin');
    assert.match(h, /addEventListener\("load",function\(\)\{[^<]*window\.print\(\)/, 'prentglugginn opnast þegar skjalið hefur hlaðist');
    assert.ok(h.endsWith('</script></body></html>'));
  }
  assert.match(s502, /w\.document\.open\(\); w\.document\.write\(htmlFall\(\)\); w\.document\.close\(\);/, 'skjalið er skrifað í nýjan glugga eins og áður');
  assert.match(s502, /opnaPrent\(\(\) => verdskraHtml\(L\)\);/); assert.match(s502, /opnaPrent\(\(\) => tilbodHtml\(L, ls, til, ath\)\);/);
});

test('502: án sniðsins, eða með neyðarrofanum, eru bæði skjölin í gamla útlitinu með sama efni', () => {
  for (const o of VARALEIDIR) {
    const g = hlada502(o), L = LISTI();
    const v = g.V.prentHtml.verdskra(L), ti = g.V.prentHtml.tilbod(L, LINUR(L), 'Dæmi ehf.', '');
    for (const h of [v, ti]) { assert.match(h, /font-family:Arial/, JSON.stringify(o)); assert.ok(h.includes('<div class="wrap">')); assert.ok(!h.includes('class="sida')); assert.ok(h.includes('<div class="stika">')); }
    for (const x of ['Verðskrá', 'Prófalisti', 'frá 1.860 kr', '1.250,5 kr', 'Öll verð eru í íslenskum krónum. VSK 24 % nema annað sé tekið fram.']) assert.ok(an(v).includes(x), 'vantar í gömlu verðskrána: ' + x);
    for (const x of ['Tilboð', 'Til: Dæmi ehf.', '2,5 klst', '82.000 kr', '16.430 kr', '98.430 kr']) assert.ok(an(ti).includes(x), 'vantar í gamla tilboðið: ' + x);
    assert.strictEqual(g.vandamal.length, 0);
  }
});

test('502: bregðist nýi smiðurinn fara skjölin út í gamla útlitinu og atvikið er skráð', () => {
  const g = hlada502(), L = LISTI(); g.window.Skjalasnid.skjal = () => { throw new Error('Sniðið brást í prófi.'); };
  assert.match(g.V.prentHtml.verdskra(L), /font-family:Arial/); assert.match(g.V.prentHtml.tilbod(L, LINUR(L), '', ''), /font-family:Arial/);
  assert.deepStrictEqual(g.vandamal, ['skjalasnid_pdf_brast: verðskrá profa: Sniðið brást í prófi.', 'skjalasnid_pdf_brast: tilboð úr verðlista profa: Sniðið brást í prófi.']);
});

test('502: opinbera viðmótið heldur sér, og verð- og vsk-föllin eru ósnert', () => {
  assert.deepStrictEqual(Object.keys(A.V), ['opna', 'nyr', 'hausTakki', 'listi', 'get', 'lidir', 'prentHtml', 'version']);
  assert.match(s502, /const mvskTala = \(an, vsk\) => \(Number\(an\) \|\| 0\) \* \(1 \+ \(Number\(vsk\) \|\| 0\) \/ 100\);/);
  assert.match(s502, /return \{ an: anR, vsk: mvR - anR, mvsk: mvR \};/, 'vsk tekur afgangskrónuna, eins og kassinn');
  assert.match(s502, /function prentSkjal\(titill, undirtitill, meginmal, aths\) \{/, 'gamli smiðurinn stendur sem varaleið');
});

// ───────────────────────────── 410: Verðskrá brunakerfisþjónustu ─────────────────────────────
// prentHtmlBrunakerfi er ekki flutt út; prófið tekur fallið (og það sem stendur með því) orðrétt úr skránni ásamt esc og kr, sem það notar.
function hlada410(o) {
  o = o || {}; const g = gluggi(o);
  const a = s410.indexOf('  function prentHtmlBrunakerfi() {'), b = s410.indexOf('  // ── gluggi 3: slökkvikerfi');
  assert.ok(a > 0 && b > a, 'fann ekki prentHtmlBrunakerfi í 410');
  const hjalp = /\n  function esc\(s\) \{[\s\S]*?\n  \}\n/.exec(s410)[0] + /\n  function kr\(n\) \{[^\n]*\n/.exec(s410)[0];
  if (o.listi) g.window.BrunakerfiSkyrsla = { priceItems: () => o.listi };
  g.ctx.__bk = o.bkListi || null;
  vm.runInContext('(function () { var G = { bkListi: __bk };' + hjalp + s410.slice(a, b) + '\n window.__prent410 = prentHtmlBrunakerfi; })();', g.ctx);
  return { prent: g.window.__prent410, vandamal: g.vandamal, window: g.window };
}
const K = n => Math.round(n).toLocaleString('is-IS') + ' kr';   // sama snið og kr() í 410
const BK = () => [{ name: 'Skoðun á prófskynjara', price: 1000, teg: 'thjonusta' }, { name: 'Akstur & ferð', price: 3000 }, { name: 'Prófskynjari (vara)', price: 5000, teg: 'vara' }];

// Chrome og Edge bera engin íslensk staðfærslugögn (mælt 30.12.2026 í 27): toLocaleString('is-IS') skrifar þar „1,240". Hér er sá vafri
// hermdur og skjalið á samt að bera punkta. Fellur ef kr() í 410 treystir aftur á staðfærslu vafrans.
test('410: krónur bera punkta þótt vafrann vanti íslensk staðfærslugögn', () => {
  const g = hlada410({ listi: [{ name: 'Skoðun á prófskynjara', price: 1000, teg: 'thjonusta' }, { name: 'Stór liður', price: 1250000 }] });
  vm.runInContext('Number', g.window).prototype.toLocaleString = function () { return String(this).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };
  const t = an(g.prent());
  for (const x of ['1.000 kr', '1.240 kr', '1.250.000 kr', '1.550.000 kr']) assert.ok(t.includes(x), 'vantar: ' + x + ' í ' + t.slice(0, 400));
  assert.ok(!/\d,\d{3}/.test(t), 'komma sem þúsundaskil: ' + (t.match(/\S*\d,\d{3}\S*/) || [''])[0]);
});

test('410 Verðskrá brunakerfisþjónustu í nýja útlitinu: sama efni og áður, án dálksins Eining', () => {
  const h = hlada410({ listi: BK() }).prent(), t = an(h);
  assert.ok(h.startsWith('<!DOCTYPE html><html lang="is"><head><meta charset="utf-8"><title>Verðskrá brunakerfisþjónustu — Slökkvitæki ehf</title>'), h.slice(0, 160));
  assert.match(h, /<div class="sida"[^>]*>/, 'nýja sniðið'); assert.ok(!/font-family:\s*Arial/.test(h), 'gamla útlitið er farið');
  assert.ok(h.includes('<div class="pi" data-d="' + DAGS + '">' + DAGS + '</div>')); assert.ok(h.includes('<div class="eb">Verðskrá</div><h1>Þjónusta við brunaviðvörunarkerfi</h1>'));
  for (const x of SELJANDI.concat(['Verðlisti', 'Þjónusta við brunaviðvörunarkerfi', 'Dags.: ' + DAGS, 'Liður', 'Verð án VSK', 'Verð m/VSK', 'Þjónusta', 'Vörur',
    'Skoðun á prófskynjara', 'Akstur & ferð', 'Prófskynjari (vara)', 'Öll verð eru í íslenskum krónum. VSK 24 %.', FOTUR]))
    assert.ok(t.includes(x), 'vantar: ' + x);
  assert.ok(!/undefined|null|NaN/.test(t), t); assert.ok(!t.includes('Eining'));
  assert.ok(h.includes('<tr class="fy"><td colspan="3">Þjónusta</td></tr><tr><td>Skoðun á prófskynjara</td><td class="r">' + K(1000) + '</td><td class="r"><b>' + K(1240) + '</b></td></tr>' +
    '<tr><td>Akstur &amp; ferð</td><td class="r">' + K(3000) + '</td><td class="r"><b>' + K(3720) + '</b></td></tr>' +
    '<tr class="fy"><td colspan="3">Vörur</td></tr><tr><td>Prófskynjari (vara)</td><td class="r">' + K(5000) + '</td><td class="r"><b>' + K(6200) + '</b></td></tr>'), 'liður án tegundar telst þjónusta; vörur í sínum hópi');
  assert.match(h, /<body><div class="tt-stika"><button type="button" onclick="window\.print\(\)">Prenta \/ Vista PDF<\/button><\/div><div class="sida"/);
  assert.match(h, /@media print\{\.tt-stika\{display:none/);
  assert.strictEqual((h.match(/window\.print\(\)/g) || []).length, 2, 'hnappurinn og sjálfvirka prentunin');
});

test('410: listinn kemur úr skýrslunni (273) og annars úr glugganum; tómur listi segir það; hópur án liða prentast ekki', () => {
  let t = an(hlada410({ bkListi: { items: [{ name: 'Liður úr glugganum', price: 2000 }] } }).prent());
  assert.ok(t.includes('Liður úr glugganum')); assert.ok(t.includes(K(2480))); assert.ok(!/ Vörur /.test(t), 'engar vörur: enginn vöruhópur');
  t = an(hlada410().prent());
  assert.ok(t.includes('Enginn verðlisti fannst')); assert.ok(t.includes('Öll verð eru í íslenskum krónum. VSK 24 %.'));
});

test('410: án sniðsins, eða með neyðarrofanum, er verðskráin í gamla útlitinu; bregðist nýi smiðurinn er atvikið skráð', () => {
  for (const o of VARALEIDIR) {
    const g = hlada410(Object.assign({ listi: BK() }, o)), h = g.prent(), t = an(h);
    assert.match(h, /font-family:Arial/, JSON.stringify(o)); assert.ok(h.includes('<div class="wrap">')); assert.ok(!h.includes('class="sida')); assert.ok(h.includes('<div class="stika">'));
    for (const x of ['Verðskrá', 'Þjónusta við brunaviðvörunarkerfi', 'Skoðun á prófskynjara', K(1240), 'Öll verð eru í íslenskum krónum. VSK 24 %.']) assert.ok(t.includes(x), 'vantar í gamla: ' + x);
    assert.strictEqual(g.vandamal.length, 0);
  }
  const g = hlada410({ listi: BK() }); g.window.Skjalasnid.skjal = () => { throw new Error('Sniðið brást í prófi.'); };
  assert.match(g.prent(), /font-family:Arial/);
  assert.deepStrictEqual(g.vandamal, ['skjalasnid_pdf_brast: verðskrá brunakerfisþjónustu: Sniðið brást í prófi.']);
});

test('410: prentleiðin og vsk-fastinn eru óbreytt, og gamli smiðurinn stendur sem varaleið', () => {
  assert.match(s410, /w\.document\.write\(prentHtmlBrunakerfi\(\)\);/, 'skjalið er skrifað í nýjan glugga eins og áður');
  assert.match(s410, /function gamlaPrentHtmlBrunakerfi\(\) \{\n    var VSK = 24;/);
  assert.match(s410, /kr\(n \* \(1 \+ VSK \/ 100\)\)/, 'verð með vsk reiknast eins og áður');
});
