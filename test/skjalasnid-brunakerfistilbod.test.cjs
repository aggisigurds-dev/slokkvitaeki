// Tilboð í brunakerfisþjónustu (200 · offerHtml) í Skjalasniðinu (604) — 30.12.2026.
// Agnar: „fyndu kanski öll skjöl, skjalagerð í kerfinu og samræmdu útlitið á þeim öllum" · „megi bara keyra í gegn að setja þetta á allt".
// Keyrsla: node --test test/skjalasnid-brunakerfistilbod.test.cjs. Öll nöfn, kennitölur, símanúmer og tölur hér eru tilbúin.
//
// Það sem prófin verja:
//   1. Nýja skjalið ber SAMA efni og gamla: sömu orð, sömu tölur (úr compute), sömu skilyrði á hverri línu.
//   2. Skilagildið er áfram heilt HTML-skjal í streng: printOffer setur það í srcdoc, 579 geymir það orðrétt í afriti, 201 les það um .html.
//   3. Varaleiðin: án 604, án 602, með neyðarrofanum, eða bregðist nýi smiðurinn, fer tilboðið út í gamla útlitinu. Prentun stoppar aldrei.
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
const s200 = les('js/patches/200-brunakerfi-tilbod.js');

const MERKI = { company_name: 'Prófsala ehf', address1: 'Dæmistræti 2', address2: '000 Prófbær', phone: '000 0000', email: 'prof@example.is', kennitala: '111111-1111' };

// Gluggi með því sem skrárnar þurfa við hleðslu. `an602` / `an604`: sniðið vantar. `stillingar`: app_settings (branding, skjalasnid).
function gluggi(o) {
  o = o || {};
  const hnutur = () => ({ style: {}, appendChild() {}, setAttribute() {}, remove() {}, classList: { add() {}, remove() {}, contains: () => false } });
  const document = { getElementById: () => null, createElement: hnutur, addEventListener() {}, head: hnutur(), documentElement: { dataset: {}, appendChild() {} }, body: hnutur(), querySelector: () => null, querySelectorAll: () => [] };
  const vandamal = [];
  const stillingar = Object.assign({ branding: MERKI }, o.stillingar || {});
  const location = { origin: 'https://example.is', search: '', pathname: '/' };
  const window = { addEventListener() {}, location, logProblem: (k, t) => vandamal.push(k + ': ' + t), AppSettings: { path: l => stillingar[l] } };
  const ctx = { window, document, location, console: { log() {}, warn() {}, error() {} }, setTimeout: () => 0, clearTimeout() {}, Promise, Date, URL, Blob, atob, btoa };
  vm.createContext(ctx);
  if (!o.an602) vm.runInContext(s602, ctx);
  if (!o.an604) vm.runInContext(s604, ctx);
  vm.runInContext(s200, ctx);
  return { window, vandamal };
}
const an = h => h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/data:[^"')]+/g, '').replace(/<[^>]+>/g, ' ')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ');

// Sléttar, tilbúnar tölur: brúttó 13.000 · línuafsláttur 1.000 · án vsk 12.000 · heildarafsláttur 5 % = 600 · 11.400 · vsk 2.736 · 14.136.
const tilbod = v => Object.assign({
  id: 'T1', date: '2026-12-30',
  customer: { nafn: 'Dæmi & synir ehf.', kennitala: '000000-0000', heimilisfang: 'Prófgata 1, 000 Prófbær' },
  lines: [
    { n: 'Akstur', magn: 1, verd: 3000, afsl: 0 },
    { n: 'Skoðun á prófskynjara', magn: 10, verd: 1000, afsl: 10 },
    { n: 'Skoðun á prófstöð', magn: 0, verd: 2000, afsl: 50, stakt: true },
    { n: 'Skoðun á prófbjöllu', magn: 0, verd: 500, afsl: 0, stakt: true }
  ],
  total_disc: 5, skyring: 'Miðast við árlega skoðun.\nNý tæki eru ekki innifalin.'
}, v || {});

const G = gluggi(), T = G.window.BrunakerfiTilbod;

test('tilboðið er í nýja útlitinu: heilt HTML-skjal í streng, með skráarnafnið í titlinum', () => {
  const h = T.html(tilbod());
  assert.strictEqual(typeof h, 'string');
  assert.ok(h.startsWith('<!DOCTYPE html><html lang="is"><head><meta charset="utf-8"><title>Tilboð - Dæmi &amp; synir ehf. - Brunaviðvörunarkerfi</title>'), 'Chrome tekur skráarnafnið úr titlinum');
  assert.match(h, /<div class="sida"[^>]*>/, 'nýja sniðið'); assert.ok(!/font-family:\s*Arial/.test(h), 'gamla útlitið er farið');
  assert.ok(h.endsWith('</script></body></html>'), 'skjalið stillir sig sjálft (snida fylgir því)');
  assert.ok(h.includes('<div class="pi" data-d="30/12/2026">30/12/2026</div>'), 'dagsetningin eins og kóðinn sniðar hana í dag');
  assert.ok(h.includes('<div class="eb">Tilboð</div><h1>Brunaviðvörunarkerfi</h1>'));
});

test('sama efni og áður: seljandi úr branding, viðskiptavinur, báðar töflur, allar samtölur, skýring og fyrirvari', () => {
  const h = T.html(tilbod()), t = an(h);
  for (const x of ['Tilboð', '30/12/2026', 'Prófsala ehf', 'Dæmistræti 2, 000 Prófbær', 'Sími 000 0000 · prof@example.is', 'kt. 111111-1111',
    'Viðskiptavinur', 'Dæmi & synir ehf.', 'kt. 000000-0000', 'Prófgata 1, 000 Prófbær',
    'Brunaviðvörunarkerfi — árleg skoðun', 'Liður', 'Magn', 'Einingaverð', 'Afsl', 'Samtals án vsk',
    'Akstur', 'Skoðun á prófskynjara',
    'Samtals án vsk (fyrir afslátt)', '13.000 kr', 'Afsláttur á línum', '− 1.000 kr', '12.000 kr', 'Heildarafsláttur (5%)', '− 600 kr', 'Án vsk eftir afslátt', '11.400 kr',
    'VSK 24%', '2.736 kr', 'Samtals m. vsk', '14.136 kr',
    'Brunaviðvörunarkerfi — einingarverð', 'Verð án vsk', 'Verð án vsk m/afsl.', 'Skoðun á prófstöð', 'Skoðun á prófbjöllu',
    'Einingarverð eru án vsk (24%) og reiknast á hverja einingu sem er skoðuð.',
    'Miðast við árlega skoðun.', 'Ný tæki eru ekki innifalin.',
    'Tilboð þetta gildir í 30 daga. Verð eru með fyrirvara um breytingar á umfangi kerfis.'])
    assert.ok(t.includes(x), 'vantar: ' + x);
  assert.ok(!/undefined|null|NaN/.test(t), t);
  // hver tala í sínum dálki: magn · einingaverð · afsláttur · línusamtala
  assert.ok(h.includes('<tr><td>Akstur</td><td class="r">1</td><td class="r">3.000 kr</td><td class="c">—</td><td class="r"><b>3.000 kr</b></td></tr>'));
  assert.ok(h.includes('<tr><td>Skoðun á prófskynjara</td><td class="r">10</td><td class="r">1.000 kr</td><td class="c">10%</td><td class="r"><b>9.000 kr</b></td></tr>'));
  // stök verð: verð · afsláttur · verð með afslætti, engin samtala
  assert.ok(h.includes('<tr><td>Skoðun á prófstöð</td><td class="r">2.000 kr</td><td class="c">50%</td><td class="r"><b>1.000 kr</b></td></tr>'));
  assert.ok(h.includes('<tr><td>Skoðun á prófbjöllu</td><td class="r">500 kr</td><td class="c">—</td><td class="r"><b>500 kr</b></td></tr>'));
  assert.ok(h.includes('<div class="r alls"><span>Samtals m. vsk</span><b>14.136 kr</b></div>'), 'stóra línan er samtalan með vsk');
  assert.ok(h.includes('<div class="tx">Miðast við árlega skoðun.\nNý tæki eru ekki innifalin.</div>'), 'línuskil í skýringunni halda sér (pre-line)');
});

test('línur sem prentast aðeins þegar við á prentast áfram aðeins þá', () => {
  // enginn afsláttur neins staðar: hvorki brúttólína, línuafsláttur né heildarafsláttur
  let t = an(T.html(tilbod({ lines: [{ n: 'Akstur', magn: 2, verd: 3000, afsl: 0 }], total_disc: 0, skyring: '' })));
  for (const x of ['Samtals án vsk (fyrir afslátt)', 'Afsláttur á línum', 'Heildarafsláttur', 'Án vsk eftir afslátt', 'einingarverð', 'Einingarverð eru án vsk'])
    assert.ok(!t.includes(x), 'á ekki að prentast: ' + x);
  for (const x of ['Samtals án vsk', '6.000 kr', 'VSK 24%', '1.440 kr', 'Samtals m. vsk', '7.440 kr']) assert.ok(t.includes(x), 'vantar: ' + x);
  assert.ok(!T.html(tilbod({ skyring: '' })).includes('class="tx"'), 'tóm skýring: ekkert spjald');
  // aðeins stök verð: engin magntafla og engar samtölur
  const h = T.html(tilbod({ lines: [{ n: 'Skoðun á prófstöð', magn: 0, verd: 2000, afsl: 0, stakt: true }], total_disc: 0 })); t = an(h);
  assert.ok(!t.includes('árleg skoðun')); assert.ok(!t.includes('Samtals m. vsk')); assert.ok(!h.includes('class="sa"')); assert.ok(t.includes('Brunaviðvörunarkerfi — einingarverð'));
  // lína án magns og án haks fer hvergi (eins og áður)
  assert.ok(!an(T.html(tilbod({ lines: [{ n: 'Akstur', magn: 1, verd: 3000, afsl: 0 }, { n: 'Ómerkt lína', magn: 0, verd: 900, afsl: 0 }] }))).includes('Ómerkt lína'));
  // viðskiptavinur: strik ef nafn vantar; kennitala og heimilisfang aðeins ef skráð
  t = an(T.html(tilbod({ customer: { nafn: '', kennitala: '', heimilisfang: '' } })));
  assert.match(t, /Viðskiptavinur — /); assert.ok(!t.includes('kt. 000000-0000')); assert.ok(!t.includes('Prófgata'));
});

test('seljandinn: aðeins það sem er skráð í branding, og sjálfgefna nafnið ef ekkert er skráð', () => {
  const t = an(gluggi({ stillingar: { branding: undefined } }).window.BrunakerfiTilbod.html(tilbod()));
  assert.ok(t.includes('Seljandi Slökkvitæki ehf '), t.slice(0, 300));
  assert.ok(!/Seljandi Slökkvitæki ehf\s+(Sími|kt\.)/.test(t), 'engin lína búin til úr engu');
  const u = an(gluggi({ stillingar: { branding: { company_name: 'Prófsala ehf', phone: '000 0000' } } }).window.BrunakerfiTilbod.html(tilbod()));
  assert.ok(u.includes('Prófsala ehf Sími 000 0000 Viðskiptavinur'), 'sími einn, ekkert „·“ og engin kennitala: ' + u.slice(0, 300));
});

test('texti frá notanda er alltaf öruggur', () => {
  const h = T.html(tilbod({ customer: { nafn: 'A <b>B</b> & "C"', kennitala: '', heimilisfang: '' }, skyring: '<script>alert(1)</script>', lines: [{ n: '<i>Liður</i>', magn: 1, verd: 1000, afsl: 0 }] }));
  assert.ok(h.includes('A &lt;b&gt;B&lt;/b&gt; &amp; &quot;C&quot;')); assert.ok(h.includes('&lt;script&gt;alert(1)&lt;/script&gt;')); assert.ok(h.includes('<td>&lt;i&gt;Liður&lt;/i&gt;</td>'));
  assert.ok(!h.includes('<script>alert(1)'));
});

test('prenthnappurinn í skjalinu er áfram til (aðeins á skjá), án tákna í texta', () => {
  const h = T.html(tilbod());
  assert.match(h, /<button type="button" onclick="window\.print\(\)">Prenta \/ vista PDF<\/button>/);
  assert.match(h, /@media print\{\.bt-prenta\{display:none/, 'hnappurinn fer ekki á blaðið');
  assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(an(h)), 'engin tákn (emoji) í texta nýja skjalsins');
});

test('án sniðsins, eða með neyðarrofanum, er tilboðið í gamla útlitinu með sama efni', () => {
  for (const o of [{ an604: true }, { an602: true }, { stillingar: { skjalasnid: { gamalt: true } } }]) {
    const g = gluggi(o), h = g.window.BrunakerfiTilbod.html(tilbod()), t = an(h);
    assert.match(h, /font-family:Arial/, JSON.stringify(o)); assert.ok(h.includes('<div class="sheet">')); assert.ok(!h.includes('class="sida'));
    for (const x of ['Prófsala ehf', 'Dæmi & synir ehf.', 'Samtals m. vsk', '14.136 kr', '− 1.000 kr', 'Tilboð þetta gildir í 30 daga.']) assert.ok(t.includes(x), 'vantar í gamla: ' + x);
    assert.strictEqual(g.vandamal.length, 0, 'varaleið sem er valin er ekki bilun');
  }
});

test('bregðist nýi smiðurinn fer tilboðið út í gamla útlitinu og atvikið er skráð', () => {
  const g = gluggi(); g.window.Skjalasnid.skjal = () => { throw new Error('Sniðið brást í prófi.'); };
  const h = g.window.BrunakerfiTilbod.html(tilbod());
  assert.match(h, /font-family:Arial/); assert.ok(h.includes('<div class="sheet">')); assert.ok(an(h).includes('14.136 kr'));
  assert.strictEqual(g.vandamal.length, 1); assert.match(g.vandamal[0], /^skjalasnid_pdf_brast: brunakerfistilboð T1: Sniðið brást í prófi\./);
});

test('kallararnir fá það sama og áður: printOffer (srcdoc), afritið (579) og tilboðamiðstöðin (201)', () => {
  assert.deepStrictEqual(Object.keys(T), ['open', 'mount', 'refreshSaved', 'sendLink', 'printOffer', 'html']);
  assert.match(s200, /frame\.srcdoc = offerHtml\(o\);/, 'prentglugginn setur skjalið í ramma og prentar það þaðan');
  assert.match(s200, /TilbodAfrit\.eftirVistun\('brunakerfi', v, \(t, o\) => offerHtml\(o\)\)/, 'afritið geymir sama skjal og er prentað');
  assert.match(s200, /html: offerHtml \};/);
  assert.match(s200, /function gamlaOfferHtml\(o\) \{/, 'gamli smiðurinn stendur sem varaleið');
});
