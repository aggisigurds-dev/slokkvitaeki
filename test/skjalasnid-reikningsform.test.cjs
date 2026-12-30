// Reikningsform brunakerfis (150 · buildPrintHTML) í Skjalasniðinu (604) — 30.12.2026.
// Agnar: „fyndu kanski öll skjöl, skjalagerð í kerfinu og samræmdu útlitið á þeim öllum" · „megi bara keyra í gegn að setja þetta á allt".
// Keyrsla: node --test test/skjalasnid-reikningsform.test.cjs. Nöfn viðskiptavina, kennitölur þeirra, símanúmer og tölur eru tilbúin.
//
// Það sem prófin verja:
//   1. Nýja skjalið ber SAMA efni og gamla: haus seljanda, alla sex reiti verkkaupa (strik ef tómt), hópa og línur, samtölurnar þrjár
//      (úr totalsFor, vsk 24 %), athugasemd aðeins ef skráð, undirskriftarlínurnar tvær og fótinn.
//   2. Prentleiðin er sú sama: Prenta-takkinn skrifar skjalið í nýjan glugga og skjalið opnar prentgluggann sjálft.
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
const s150 = les('js/patches/150-brunakerfi-pricelist.js');

function gluggi(o) {
  o = o || {};
  const hnutur = () => ({ style: {}, appendChild() {}, setAttribute() {}, remove() {} });
  const document = { getElementById: () => null, createElement: hnutur, addEventListener() {}, head: hnutur(), documentElement: { dataset: {}, appendChild() {} }, body: { classList: { contains: () => false }, appendChild() {} } };
  const vandamal = [];
  const window = { addEventListener() {}, location: { origin: 'https://example.is' }, logProblem: (k, t) => vandamal.push(k + ': ' + t), AppSettings: { path: l => (o.stillingar || {})[l] } };
  const ctx = { window, document, console: { log() {}, warn() {}, error() {} }, setTimeout: () => 0, clearTimeout() {}, Promise, Date, URL, Blob, atob, btoa };
  vm.createContext(ctx);
  if (!o.an602) vm.runInContext(s602, ctx);
  if (!o.an604) vm.runInContext(s604, ctx);
  vm.runInContext(s150, ctx);
  return { window, vandamal };
}
const an = h => h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/data:[^"')]+/g, '').replace(/<[^>]+>/g, ' ')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ');

// Sléttar, tilbúnar tölur: 10 × 1.000 + 1 × 5.000 + 2 × 2.500 = 20.000 · vsk 24 % = 4.800 · 24.800.
const gildi = v => Object.assign({
  items: [
    { group: 'Brunaviðvörunarkerfi — Skoðun', name: 'Skoðun á prófskynjara', qty: 10, price: 1000 },
    { group: 'Brunaviðvörunarkerfi — Skoðun', name: 'Skoðun á prófstöð', qty: 1, price: 5000 },
    { group: 'Brunaviðvörunarkerfi — Vörur', name: 'Prófskynjari (vara)', qty: 2, price: 2500 }
  ],
  customer_nafn: 'Dæmi & synir ehf.', customer_kt: '000000-0000', customer_simi: '000 0000', customer_heimilisfang: 'Prófgata 1, 000 Prófbær',
  customer_netfang: 'prof@example.is', customer_tengilidur: 'Prófari Prófsson',
  dagsetning: '30/12/2026', verknr: 'BK-0000-0001', title: 'Reikningur — Brunaviðvörunarkerfi', athugasemd: 'Árleg skoðun brunaviðvörunarkerfis.\nSkoðunarskýrsla fylgir.'
}, v || {});

const G = gluggi(), F = G.window.BrunakerfiPriceForm;

test('reikningsformið er í nýja útlitinu: heilt HTML-skjal í streng, titillinn eins og áður', () => {
  const h = F.prentHtml(gildi());
  assert.strictEqual(typeof h, 'string');
  assert.ok(h.startsWith('<!DOCTYPE html><html lang="is"><head><meta charset="utf-8"><title>Reikningur — Brunaviðvörunarkerfi — Dæmi &amp; synir ehf.</title>'), h.slice(0, 200));
  assert.match(h, /<div class="sida"[^>]*>/, 'nýja sniðið'); assert.ok(!/font-family:\s*Arial/.test(h), 'gamla útlitið er farið');
  assert.ok(h.endsWith('</script></body></html>'));
  assert.ok(h.includes('<div class="pi" data-d="30/12/2026">30/12/2026</div>'), 'dagsetningin eins og hún er slegin í formið');
  assert.ok(h.includes('<div class="eb">Reikningur</div><h1>Brunaviðvörunarkerfi</h1>'), 'heiti skjalsins skiptist á „ — “ í yfirskrift og titil');
  assert.ok(h.includes('<div class="th">Verk nr.: <b>BK-0000-0001</b></div>'));
});

test('sama efni og áður: seljandi, verkkaupi með alla reiti, hópar, línur, samtölur, athugasemd, undirskriftir og fótur', () => {
  const h = F.prentHtml(gildi()), t = an(h);
  for (const x of ['Slökkvitæki ehf', 'Helluhraun 10, 220 Hafnarfirði', 'kt. 600508-0400 · vsknr. 98107', 'Sími 565-4080 · slokkvitaeki@brunaholf.is',
    'Verkkaupi', 'Dæmi & synir ehf.', 'Kennitala: 000000-0000', 'Heimilisfang: Prófgata 1, 000 Prófbær', 'Sími: 000 0000', 'Netfang: prof@example.is', 'Tengiliður: Prófari Prófsson',
    'Lýsing', 'Magn', 'Verð án VSK', 'Samtals án VSK', 'Brunaviðvörunarkerfi — Skoðun', 'Brunaviðvörunarkerfi — Vörur',
    'Skoðun á prófskynjara', 'Skoðun á prófstöð', 'Prófskynjari (vara)', '20.000 kr', 'VSK (24%)', '4.800 kr', 'Samtals m/VSK', '24.800 kr',
    'Árleg skoðun brunaviðvörunarkerfis.', 'Skoðunarskýrsla fylgir.', 'F.h. Slökkvitæki ehf', 'F.h. verkkaupa',
    'Slökkvitæki ehf · Helluhraun 10, 220 Hafnarfirði · kt. 600508-0400 · Sími 565-4080'])
    assert.ok(t.includes(x), 'vantar: ' + x);
  assert.ok(!/undefined|null|NaN/.test(t), t);
  // hópurinn stendur yfir sínum línum og hver tala í sínum dálki: magn · verð · línusamtala
  assert.ok(h.includes('<tr class="fy"><td colspan="4">Brunaviðvörunarkerfi — Skoðun</td></tr><tr><td>Skoðun á prófskynjara</td><td class="r">10</td><td class="r">1.000 kr</td><td class="r"><b>10.000 kr</b></td></tr>'));
  assert.ok(h.includes('<tr class="fy"><td colspan="4">Brunaviðvörunarkerfi — Vörur</td></tr><tr><td>Prófskynjari (vara)</td><td class="r">2</td><td class="r">2.500 kr</td><td class="r"><b>5.000 kr</b></td></tr>'));
  assert.ok(h.includes('<div class="r"><span>Samtals án VSK</span><b>20.000 kr</b></div><div class="r"><span>VSK (24%)</span><b>4.800 kr</b></div><div class="r alls"><span>Samtals m/VSK</span><b>24.800 kr</b></div>'));
  assert.ok(h.includes('<div class="tx">Árleg skoðun brunaviðvörunarkerfis.\nSkoðunarskýrsla fylgir.</div>'), 'línuskil í athugasemd halda sér');
  assert.ok(h.includes('<div class="un"><div class="l"><div>F.h. Slökkvitæki ehf</div><div>F.h. verkkaupa</div></div></div>'));
});

test('tómir reitir verkkaupa prentast sem strik; verknúmer og athugasemd aðeins ef skráð; engir liðir segja það', () => {
  const h = F.prentHtml(gildi({ items: [], customer_nafn: '', customer_kt: '', customer_simi: '', customer_heimilisfang: '', customer_netfang: '', customer_tengilidur: '', verknr: '', athugasemd: '' })), t = an(h);
  for (const x of ['Verkkaupi —', 'Kennitala: —', 'Heimilisfang: —', 'Sími: — · Netfang: —', 'Tengiliður: —', 'Engir liðir valdir', 'F.h. verkkaupa']) assert.ok(t.includes(x), 'vantar: ' + x + ' í ' + t);
  assert.ok(!t.includes('Verk nr.')); assert.ok(!h.includes('class="th"')); assert.ok(!h.includes('class="tx"'), 'engin athugasemd: ekkert spjald');
  assert.ok(h.includes('<span>Samtals án VSK</span><b>0 kr</b>')); assert.ok(h.includes('<span>Samtals m/VSK</span><b>0 kr</b>'));
});

test('heiti skjalsins: án „ — “ stendur það heilt sem titill, og „Reikningur“ ef það vantar', () => {
  let h = F.prentHtml(gildi({ title: 'Skoðunarreikningur 2026' }));
  assert.ok(h.includes('<div class="eb">Slökkvitæki ehf · Brunaviðvörunarkerfi</div><h1>Skoðunarreikningur 2026</h1>'));
  assert.ok(h.includes('<title>Skoðunarreikningur 2026 — Dæmi &amp; synir ehf.</title>'));
  h = F.prentHtml(gildi({ title: '' }));
  assert.ok(h.includes('<h1>Reikningur</h1>')); assert.ok(h.includes('<title>Reikningur — Dæmi &amp; synir ehf.</title>'));
});

test('texti frá notanda er alltaf öruggur', () => {
  const h = F.prentHtml(gildi({ customer_nafn: 'A <b>B</b>', verknr: '<i>1</i>', athugasemd: '<script>alert(1)</script>', items: [{ group: '<u>Hópur</u>', name: '<i>Liður</i>', qty: 1, price: 1000 }] }));
  for (const x of ['A &lt;b&gt;B&lt;/b&gt;', 'Verk nr.: <b>&lt;i&gt;1&lt;/i&gt;</b>', '&lt;script&gt;alert(1)&lt;/script&gt;', '&lt;u&gt;Hópur&lt;/u&gt;', '<td>&lt;i&gt;Liður&lt;/i&gt;</td>']) assert.ok(h.includes(x), 'vantar: ' + x);
  assert.ok(!h.includes('<script>alert(1)'));
});

test('skjalið opnar prentgluggann sjálft eins og áður, og ber engan nýjan hnapp', () => {
  const h = F.prentHtml(gildi());
  assert.strictEqual((h.match(/window\.print\(\)/g) || []).length, 1, 'ein sjálfvirk prentun');
  assert.ok(!/<button/.test(h), 'gamla skjalið bar engan hnapp');
  assert.match(s150, /w\.document\.write\(buildPrintHTML\(values\)\);/, 'Prenta-takkinn skrifar skjalið í nýjan glugga eins og áður');
});

test('án sniðsins, eða með neyðarrofanum, er skjalið í gamla útlitinu með sama efni', () => {
  for (const o of [{ an604: true }, { an602: true }, { stillingar: { skjalasnid: { gamalt: true } } }]) {
    const g = gluggi(o), h = g.window.BrunakerfiPriceForm.prentHtml(gildi()), t = an(h);
    assert.match(h, /font-family: Arial/, JSON.stringify(o)); assert.ok(h.includes('<div class="wrap">')); assert.ok(!h.includes('class="sida'));
    for (const x of ['Dæmi & synir ehf.', 'Skoðun á prófskynjara', '24.800 kr', 'F.h. verkkaupa', 'Verk nr.:']) assert.ok(t.includes(x), 'vantar í gamla: ' + x);
    assert.strictEqual(g.vandamal.length, 0);
  }
  // án window.Skjalasnid og án AppSettings (eins og test/bk-verdskra-form.test.cjs hleður skrána)
  const w = { location: { origin: 'https://example.is' } }; vm.runInNewContext(s150, { window: w, console: { log() {} }, Set, Array, String, Number, Math, Date });
  assert.match(w.BrunakerfiPriceForm.prentHtml(gildi()), /font-family: Arial/);
});

test('bregðist nýi smiðurinn fer skjalið út í gamla útlitinu og atvikið er skráð', () => {
  const g = gluggi(); g.window.Skjalasnid.skjal = () => { throw new Error('Sniðið brást í prófi.'); };
  const h = g.window.BrunakerfiPriceForm.prentHtml(gildi());
  assert.match(h, /font-family: Arial/); assert.ok(an(h).includes('24.800 kr'));
  assert.strictEqual(g.vandamal.length, 1); assert.match(g.vandamal[0], /^skjalasnid_pdf_brast: reikningsform brunakerfis BK-0000-0001: Sniðið brást í prófi\./);
});

test('opinbera viðmótið heldur sér og gamli smiðurinn stendur sem varaleið', () => {
  assert.deepStrictEqual(Object.keys(F), ['open', 'PRICELIST', 'linur', 'prentHtml']);
  assert.match(s150, /function gamlaPrintHTML\(values\) \{/);
  assert.match(s150, /const vat = ex \* VAT_PCT \/ 100;/, 'vsk-reikningurinn er óbreyttur og á einum stað');
  assert.strictEqual((s150.match(/VAT_PCT \/ 100/g) || []).length, 2, 'formið (recalcTotals) og prentunin (totalsFor): engin þriðja útgáfa');
});
