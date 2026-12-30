// Tilboð í slökkvitækjaþjónustu og þjónustusamningur, eldra form (201) og tilboðið sem fer í pósti úr körfunni (275) í útliti
// Skjalasniðsins (604) — 30.12.2026. Agnar: „megi bara keyra í gegn að setja þetta á allt".
// Keyrsla: node --test test/skjalasnid-tilbod.test.cjs. Öll nöfn, kennitölur, netföng og tölur hér eru tilbúin; ekkert fer á netið né í grunn.
//
// Það sem prófin verja:
//   1. EFNIÐ er óbreytt: nýja skjalið ber sömu orð, sömu tölur og sömu skilyrði og gamla (reitur sem prentast aðeins fylltur gerir það áfram).
//   2. Skilagildin halda sér: 201 skilar heilu HTML-skjali (printDoc og afritið í 579 taka við því), 275 skilar Blob sem ritillinn (254)
//      opnar í forskoðun og breytir í base64-viðhengi.
//   3. Varaleiðin: án sniðsins, með neyðarrofanum eða þegar smíðin/teikningin bregst kemur gamla skjalið. Prentun og sending stoppa aldrei.
//   4. Langur texti er smíðaður þannig að sniðið geti skipt honum á síðumörkum (töflulínur beint undir kortinu).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROT = path.join(__dirname, '..');
const les = p => fs.readFileSync(path.join(ROT, p), 'utf8');
const s602 = les('js/patches/602-brunavarnasamningur.js'), s604 = les('js/patches/604-skjalasnid.js');
const s201 = les('js/patches/201-tilbod-hub.js'), s275 = les('js/patches/275-sala-tilbod.js'), s504 = les('js/patches/504-verkferlar.js');

const BRAND = { company_name: 'Slökkvitæki ehf', kennitala: '600508-0400', address1: 'Helluhrauni 10', address2: '220 Hafnarfirði', phone: '565-4080', email: 'profun@example.is', logo_url: '/img/logo.png' };

// Gluggi með því sem skrárnar þurfa við hleðslu. o.an604 / o.an602: sniðið vantar · o.stillingar: app_settings · o.anVerkferla: 504 ekki hlaðið.
function gluggi(o) {
  o = o || {};
  const hnutur = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, remove() {}, contains: () => false }, appendChild() {}, setAttribute() {}, remove() {}, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] });
  const document = Object.assign(hnutur(), { getElementById: () => null, createElement: hnutur, head: hnutur(), documentElement: hnutur(), body: hnutur(), title: '' });
  // skrifta sem sótt er af netinu (jsPDF í gamla smiðnum) hleðst ekki í prófi: hún bregst strax í stað þess að hanga
  document.head.appendChild = el => { if (el && typeof el.onerror === 'function') Promise.resolve().then(() => el.onerror(new Error('ekkert net í prófi'))); };
  const vandamal = [], stillingar = Object.assign({ branding: BRAND }, o.stillingar || {});
  const window = { addEventListener() {}, location: { origin: 'https://example.is', pathname: '/', search: '', hash: '' }, logProblem: (k, t) => vandamal.push(k + ': ' + t),
    AppSettings: { path: l => stillingar[l] } };
  // FileReader er ekki til í Node: sama úttak og vafrinn gefur (data-slóð með base64).
  class Lesari { readAsDataURL(b) { b.arrayBuffer().then(a => { this.result = 'data:' + b.type + ';base64,' + Buffer.from(a).toString('base64'); if (this.onloadend) this.onloadend(); }, e => this.onerror && this.onerror(e)); } }
  // í vafra er window hnattræni hluturinn sjálfur: skrárnar nota ber nöfn (AppSettings, Toast) jafnt og window.X
  const ctx = Object.assign(window, { window, document, console: { log() {}, warn() {}, error() {} }, setTimeout: () => 0, clearTimeout() {}, Promise, Date, URL, Blob, atob, btoa, location: window.location, navigator: {},
    MutationObserver: class { observe() {} disconnect() {} }, FileReader: Lesari, fetch: async () => { throw new Error('ekkert net í prófi'); } });
  vm.createContext(ctx);
  vm.runInContext(s201, ctx);
  if (!o.an602) vm.runInContext(s602, ctx);
  if (!o.an604) vm.runInContext(s604, ctx);
  if (!o.anVerkferla) vm.runInContext(s504, ctx);
  vm.runInContext(s275, ctx);
  return { window, vandamal };
}
const GAMALT = { stillingar: { skjalasnid: { gamalt: true } } };
// sýnilegur texti skjalsins: stílar, skriftur og myndgögn tekin burt
const an = h => h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/data:[^"')]+/g, '').replace(/<[^>]+>/g, ' ')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
const kronur = h => (an(h).match(/(?:− ?|-)?\d[\d.]* kr/g) || []).sort();
const erNytt = h => /^<!DOCTYPE html><html lang="is">/.test(h) && h.includes('class="sida"') && /<script>[\s\S]*snida[\s\S]*<\/script><\/body><\/html>$/.test(h);
const erGamalt201 = h => h.includes('class="sheet"') && !h.includes('class="sida"');

const KUNNI = { nafn: 'Dæmi & synir ehf.', kennitala: '000000-0000', heimilisfang: 'Prófgata 1, 000 Prófbær' };
const TILBOD = { id: 'S1', type: 'slokkvitaeki', date: '2026-12-30', customer: KUNNI, skyring: 'Miðast við eina ferð.\nNý tæki eru sett upp í sömu ferð.', total_disc: 10,
  lines: [{ lysing: 'Yfirferð slökkvitækja', magn: 12, verd: 2500, afsl: 10 }, { lysing: 'Slökkvitæki duft 6 kg <nýtt>', magn: 2, verd: 12000, afsl: 0 }, { lysing: 'Akstur', magn: 1.5, verd: 3500, afsl: 0 }] };
const VERK = ['Við árlega skoðun eru eftirfarandi verkþættir framkvæmdir:', '', '1. Sjónskoðun: Ástand búnaðar er yfirfarið.', '2. Virkniprófun: Virkni búnaðar er prófuð.', '3) Skráning frávika: Öll frávik eru skráð.', '',
  'Skoðun fer fram með hliðsjón af gildandi reglugerð.', 'Verð utan tilboðs: Tímavinna er 10.000 kr. + vsk. á klukkustund.'].join('\n');
const SAMN = { id: 'M1', type: 'samningur', date: '2026-12-30', customer: KUNNI, skyring: '', thjonusta: 'Árleg skoðun og þjónusta slökkvitækja', tidni: 'Árlega', gildir_fra: '2027-01-01', uppsogn: '3 mánuðir',
  verk: VERK, skilmalar: 'Verktaki annast reglubundna skoðun.\n\nSamningurinn endurnýjast um eitt ár í senn.', verd: 96000, an_vsk: 96000, vsk: 23040, m_vsk: 119040 };

const G = gluggi(), T = G.window.TilbodHub;

// ───────────────────────────── 201 · tilboð í slökkvitækjaþjónustu ─────────────────────────────
test('tilboð (201): heilt skjal í nýja útlitinu með sama titli (skráarnafn prentunar) og sömu orðum og tölum og gamla skjalið', () => {
  const h = T.htmlFor('slokkvitaeki', TILBOD), g = gluggi(GAMALT).window.TilbodHub.htmlFor('slokkvitaeki', TILBOD);
  assert.strictEqual(typeof h, 'string'); assert.ok(erNytt(h), 'heilt skjal úr Skjalasnid.skjal'); assert.ok(erGamalt201(g));
  assert.ok(h.includes('<title>Tilboð - Dæmi &amp; synir ehf. - Slökkvitæki</title>'), 'printDoc lánar titilinn sem skráarnafn');
  assert.ok(h.includes('data-d="30/12/2026"'), 'dagsetningin í pillunni, sama snið og áður');
  assert.ok(h.includes('<div class="eb">Tilboð</div><h1>Slökkvitæki &amp; þjónusta</h1>'));
  const t = an(h), tg = an(g);
  // það sem bæði skjölin bera
  for (const x of ['Helluhrauni 10, 220 Hafnarfirði', 'Sími 565-4080 · profun@example.is', 'kt. 600508-0400', 'Viðskiptavinur', 'Dæmi & synir ehf.', 'kt. 000000-0000', 'Prófgata 1, 000 Prófbær',
    'Tilboð — slökkvitæki & þjónusta', 'Lýsing', 'Magn', 'Einingaverð', 'Afsl', 'Samtals án vsk', 'Yfirferð slökkvitækja', 'Slökkvitæki duft 6 kg <nýtt>', 'Akstur', '2.500 kr', '10%', '27.000 kr', '12.000 kr', '24.000 kr',
    '1.5', '3.500 kr', '5.250 kr', 'Samtals án vsk (fyrir afslátt)', '59.250 kr', 'Afsláttur á línum', '− 3.000 kr', '56.250 kr', 'Heildarafsláttur (10%)', '− 5.625 kr', 'Án vsk eftir afslátt', '50.625 kr',
    'VSK 24%', '12.150 kr', 'Samtals m. vsk', '62.775 kr', 'Tilboð þetta gildir í 30 daga.', 'Miðast við eina ferð.', 'Ný tæki eru sett upp í sömu ferð.']) {
    assert.ok(t.includes(x), 'nýja skjalið: ' + x); assert.ok(tg.includes(x), 'gamla skjalið: ' + x);
  }
  assert.deepStrictEqual(kronur(h), kronur(g), 'nákvæmlega sömu upphæðir og í gamla skjalinu, engri bætt við og engri sleppt');
  for (const x of ['Seljandi', 'Slökkvitæki ehf']) assert.ok(t.includes(x), x);
  assert.ok(h.includes('Slökkvitæki duft 6 kg &lt;nýtt&gt;'), 'texti er alltaf öruggur');
  assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(t), 'engin tákn (emoji) í skjalinu');
});

test('tilboð (201): reitir sem prentast aðeins þegar þeir eru fylltir gera það áfram', () => {
  const an2 = o => an(T.htmlFor('slokkvitaeki', Object.assign({}, TILBOD, o)));
  // enginn afsláttur: hvorki línuafsláttur, heildarafsláttur né „eftir afslátt"
  let t = an2({ total_disc: 0, lines: TILBOD.lines.map(l => Object.assign({}, l, { afsl: 0 })) });
  for (const x of ['(fyrir afslátt)', 'Afsláttur á línum', 'Heildarafsláttur', 'Án vsk eftir afslátt', '−']) assert.ok(!t.includes(x), 'á ekki að sjást: ' + x);
  assert.ok(t.includes('Samtals án vsk 59.250 kr')); assert.ok(t.includes('VSK 24% 14.220 kr')); assert.ok(t.includes('Samtals m. vsk 73.470 kr'));
  // engin nánari skil: ekkert aukakort
  const h = T.htmlFor('slokkvitaeki', Object.assign({}, TILBOD, { skyring: '' }));
  assert.strictEqual((h.match(/<div class="kort">/g) || []).length, 1, 'aðeins tilboðskortið');
  assert.strictEqual((T.htmlFor('slokkvitaeki', TILBOD).match(/<div class="kort">/g) || []).length, 2, 'nánari skil fá sitt kort');
  // viðskiptavinur án kennitölu og heimilisfangs, nafnlaus fær strik
  const k = T.htmlFor('slokkvitaeki', Object.assign({}, TILBOD, { customer: { nafn: '' } })), vk = k.slice(k.indexOf('<div class="eb">Viðskiptavinur</div>'), k.indexOf('</div></div>', k.indexOf('<div class="eb">Viðskiptavinur</div>')));
  assert.ok(vk.includes('<b>—</b><span></span>'), 'nafnlaus viðskiptavinur fær strik og engar línur: ' + vk);
  // seljandinn: aðeins reitir sem eru fylltir í stillingum (branding)
  const b = gluggi({ stillingar: { branding: { company_name: 'Slökkvitæki ehf', phone: '565-4080' } } }).window.TilbodHub.htmlFor('slokkvitaeki', TILBOD);
  assert.ok(b.includes('<div class="eb">Seljandi</div><b>Slökkvitæki ehf</b><span>Sími 565-4080</span>'), 'engin kennitala, ekkert heimilisfang, ekkert netfang og enginn punktur á milli');
});

test('tilboð (201): löng tafla og langur texti standa þannig að sniðið getur skipt þeim á síðumörkum', () => {
  const h = T.htmlFor('slokkvitaeki', TILBOD);
  assert.match(h, /<div class="kort"><div class="kh"><h2>Tilboð — slökkvitæki &amp; þjónusta<\/h2><\/div><table class="tf">/, 'taflan beint undir kortinu');
  assert.match(h, /<\/table><div class="sa">/, 'samtölurnar standa undir töflunni og fylgja síðustu línunum');
  assert.match(h, /<div class="kort"><table class="tf tb-tx"><tbody><tr><td>Miðast við eina ferð\.<\/td><\/tr><tr><td>Ný tæki eru sett upp í sömu ferð\.<\/td><\/tr><\/tbody><\/table><\/div><div class="at">Tilboð þetta gildir í 30 daga\.<\/div>/);
});

// ───────────────────────────── 201 · þjónustusamningur, eldra form ─────────────────────────────
test('þjónustusamningur (201): sömu samningsatriði, verkþættir, skilmálar og undirskriftarlínur og í gamla skjalinu', () => {
  const h = T.htmlFor('samningur', SAMN), g = gluggi(GAMALT).window.TilbodHub.htmlFor('samningur', SAMN);
  assert.ok(erNytt(h)); assert.ok(erGamalt201(g));
  assert.ok(h.includes('<title>Þjónustusamningur - Dæmi &amp; synir ehf. - Slökkvitæki</title>'));
  assert.ok(h.includes('<div class="eb">Samningur</div><h1>Þjónustusamningur</h1>')); assert.ok(h.includes('data-d="30/12/2026"'));
  const t = an(h), tg = an(g);
  for (const x of ['Þjónustusamningur', 'kt. 600508-0400', 'Helluhrauni 10, 220 Hafnarfirði', 'Viðskiptavinur', 'Dæmi & synir ehf.', 'kt. 000000-0000', 'Prófgata 1, 000 Prófbær',
    'Þjónusta', 'Árleg skoðun og þjónusta slökkvitækja', 'Tíðni', 'Árlega', 'Gildir frá', '01/01/2027', 'Uppsagnarfrestur', '3 mánuðir', 'Verð án vsk / ár', '96.000 kr', 'VSK 24%', '23.040 kr', 'Samtals m. vsk / ár', '119.040 kr',
    'Verkþættir', 'Sjónskoðun: Ástand búnaðar er yfirfarið.', 'Skráning frávika: Öll frávik eru skráð.', 'Verð utan tilboðs: Tímavinna er 10.000 kr. + vsk. á klukkustund.',
    'Skilmálar', 'Verktaki annast reglubundna skoðun.', 'Samningurinn endurnýjast um eitt ár í senn.', 'Verktaki']) {
    assert.ok(t.includes(x), 'nýja skjalið: ' + x); assert.ok(tg.includes(x), 'gamla skjalið: ' + x);
  }
  assert.deepStrictEqual(kronur(h), kronur(g));
  assert.ok(h.includes('<div class="eb">Verktaki</div><b>Slökkvitæki ehf</b>'), 'við erum verktakinn á samningi');
  assert.match(h, /<div class="un"><div class="l"><div>Verktaki<\/div><div>Viðskiptavinur<\/div><\/div><\/div><\/main>/, 'undirskriftarlínurnar tvær standa síðastar');
});

test('þjónustusamningur (201): verkþættir eru orðrétt það sem Verkferlar (504) skila, ein töflulína á hverja málsgrein og hvern lið', () => {
  const h = T.htmlFor('samningur', SAMN), fra = h.indexOf('<h2>Verkþættir</h2>'), til = h.indexOf('<h2>Skilmálar</h2>');
  assert.ok(fra > 0 && til > fra, 'verkþættir prentast á undan skilmálum');
  const kort = h.slice(fra, til), frumrit = G.window.Verkferlar.textiHtml(VERK);
  assert.strictEqual(an(kort).replace('Verkþættir', '').trim(), an(frumrit).trim(), 'sami texti í sömu röð');
  assert.match(kort, /^<h2>Verkþættir<\/h2><\/div><table class="tf tb-tx"><tbody><tr><td><p>Við árlega skoðun/);
  assert.ok(kort.includes('<tr><td><ol start="1"><li><b>Sjónskoðun:</b> Ástand búnaðar er yfirfarið.</li></ol></td></tr>'));
  assert.ok(kort.includes('<ol start="3" class="tb-si"><li><b>Skráning frávika:</b>'), 'númerin halda sér þótt liðirnir standi hver í sinni línu');
  assert.ok(kort.includes('<p><b>Verð utan tilboðs:</b> Tímavinna er 10.000 kr. + vsk. á klukkustund.</p>'));
  assert.ok(!/style="/.test(kort), 'innfelldir stílar gamla skjalsins fylgja ekki');
  // án Verkferla (504 ekki hlaðið) prentast textinn óbreyttur, eins og áður
  const u = gluggi({ anVerkferla: true }).window.TilbodHub.htmlFor('samningur', SAMN);
  assert.ok(u.includes('<tr><td>1. Sjónskoðun: Ástand búnaðar er yfirfarið.</td></tr>')); assert.ok(!u.includes('<ol'));
  // engir verkþættir: ekkert kort
  assert.ok(!T.htmlFor('samningur', Object.assign({}, SAMN, { verk: '' })).includes('Verkþættir'));
});

test('þjónustusamningur (201): skilmálar halda línuskilum, nánari skil standa á undan undirskrift', () => {
  const h = T.htmlFor('samningur', Object.assign({}, SAMN, { skyring: 'Gildir með fyrirvara um samþykki stjórnar.' }));
  assert.match(h, /<h2>Skilmálar<\/h2><\/div><table class="tf tb-tx"><tbody><tr><td>Verktaki annast reglubundna skoðun\.<\/td><\/tr><tr class="tb-bil"><td><\/td><\/tr><tr><td>Samningurinn endurnýjast um eitt ár í senn\.<\/td><\/tr><\/tbody><\/table><\/div>/);
  assert.ok(h.indexOf('Gildir með fyrirvara um samþykki stjórnar.') > h.indexOf('<h2>Skilmálar</h2>')); assert.ok(h.indexOf('Gildir með fyrirvara um samþykki stjórnar.') < h.indexOf('<div class="un">'));
  // tómir skilmálar: kortið prentast samt, eins og fyrirsögnin gerði áður
  assert.ok(T.htmlFor('samningur', Object.assign({}, SAMN, { skilmalar: '' })).includes('<h2>Skilmálar</h2>'));
});

// ───────────────────────────── 201 · varaleiðin og það sem má ekki breytast ─────────────────────────────
test('201: án sniðsins, með neyðarrofanum eða þegar smíðin bregst kemur gamla skjalið, og bilunin er skráð', () => {
  for (const o of [{ an604: true }, { an602: true }, GAMALT]) {
    const W = gluggi(o).window.TilbodHub;
    for (const [teg, f] of [['slokkvitaeki', TILBOD], ['samningur', SAMN]]) { const h = W.htmlFor(teg, f); assert.ok(erGamalt201(h), teg + ' ' + JSON.stringify(o)); assert.ok(h.includes('Prenta / vista PDF')); }
  }
  const b = gluggi(); b.window.Skjalasnid.skjal = () => { throw new Error('Sniðið brást. (próf)'); };
  const h = b.window.TilbodHub.htmlFor('slokkvitaeki', TILBOD);
  assert.ok(erGamalt201(h), 'gamla skjalið tekur við'); assert.ok(an(h).includes('62.775 kr'));
  assert.strictEqual(b.vandamal.length, 1); assert.match(b.vandamal[0], /^skjalasnid_pdf_brast: tilboð S1: Sniðið brást\. \(próf\)/);
  assert.ok(erGamalt201(b.window.TilbodHub.htmlFor('samningur', SAMN))); assert.match(b.vandamal[1], /^skjalasnid_pdf_brast: þjónustusamningur M1: /);
});

test('201: docShell og printDoc eru sameiginleg öðrum formum og standa óbreytt', () => {
  const vf = T.vf;
  assert.strictEqual(vf.docShell.length, 7); assert.strictEqual(vf.printDoc.length, 1);
  const h = vf.docShell('Merki', '30/12/2026', '<p>kúnni</p>', '<p>efni</p>', 'Skráarheiti', 'Skýring');
  assert.ok(erGamalt201(h), 'docShell teiknar áfram gömlu skelina, líka þegar sniðið er virkt'); assert.ok(h.includes('<title>Skráarheiti</title>')); assert.ok(h.includes('Prenta / vista PDF'));
  const p = String(vf.printDoc);
  for (const x of ["ov.id = '_th-print-modal'", 'sandbox="allow-same-origin allow-modals allow-scripts"', 'frame.srcdoc = html', 'frame.contentWindow.print()']) assert.ok(p.includes(x), x);
});

// ───────────────────────────── 275 · tilboð úr körfunni, sent í pósti ─────────────────────────────
const SNAP = () => ({ lines: [{ desc: 'Slökkvitæki CO₂ 5 kg', qty: 2, unit: 20000, vsk: 24 }, { desc: 'Yfirferð slökkvitækis <árleg>', qty: 10, unit: 2500, vsk: 24 }], discount_pct: 10,
  totals: { raw_ex: 65000, saved: 6500, ex: 58500, vsk: 14040, total: 72540 }, customer: { nafn: 'Dæmi ehf.', kt: '0000000000', co_id: 7 } });
const idag = () => { const d = new Date(); return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(); };
// gervi-jsPDF sem skráir allan texta sem gamli smiðurinn teiknar
const falsJspdf = skra => ({ jsPDF: function () { const d = new Proxy({}, { get: (_, n) => n === 'output' ? () => 'GAMALT-PDF' : n === 'splitTextToSize' ? t => [t] : n === 'text' ? t => { skra.push(String(t)); return d; } : n === 'then' ? undefined : () => d }); return d; } });

test('tilboð úr körfu (275): PDF er teiknað úr nýja skjalinu og ber allt sem gamla jsPDF-skjalið teiknaði', async () => {
  const a = gluggi(); let html = '';
  a.window.Skjalasnid.pdfBlob = async h => { html = h; return new Blob(['%PDF-nytt'], { type: 'application/pdf' }); };
  const blob = await a.window.SalaTilbod.buildPdf(SNAP());
  assert.ok(blob instanceof Blob, 'forskoðun ritilsins (254) opnar Blob'); assert.strictEqual(blob.type, 'application/pdf'); assert.strictEqual(await blob.text(), '%PDF-nytt');
  assert.ok(erNytt(html)); assert.ok(html.includes('data-d="' + idag() + '"')); assert.ok(html.includes('<div class="eb">Tilboð</div>'));
  assert.ok(!html.includes('data-pdf-texti'), 'enginn lesari les þetta skjal: venjulegt textalag');
  const t = an(html);
  for (const x of ['Seljandi', 'Brunahólf slökkvitæki ehf.', 'kt. 600508-0400', 'Helluhrauni 10, 220 Hafnarfirði', 'Sími 565-4080', 'Viðskiptavinur', 'Dæmi ehf.', 'kt. 000000-0000', 'Liður', 'Magn', 'Einingaverð', 'Afsl.',
    'Slökkvitæki CO₂ 5 kg', 'Yfirferð slökkvitækis <árleg>', '20.000 kr', '40.000 kr', '2.500 kr', '25.000 kr', '10%', 'Samtals án vsk 65.000 kr', 'Afsláttur (10%) −6.500 kr', 'Án vsk 58.500 kr', 'VSK 14.040 kr', 'Samtals m. vsk 72.540 kr',
    'Tilboð þetta gildir í 30 daga. Verð eru með fyrirvara um breytingar á umfangi verks.', 'Brunahólf slökkvitæki ehf. · Helluhrauni 10, 220 Hafnarfjörður · kt. 600508-0400 · Sími 565-4080']) assert.ok(t.includes(x), x);
  // gamla skjalið (neyðarrofinn) teiknað í gervi-jsPDF: hver texti þess er líka í nýja skjalinu
  const g = gluggi(GAMALT), skra = []; g.window.jspdf = falsJspdf(skra);
  assert.strictEqual(await g.window.SalaTilbod.buildPdf(SNAP()), 'GAMALT-PDF'); assert.ok(skra.length > 20, 'gamli smiðurinn teiknaði');
  // gamla letrið átti hvorki ₂ né týpógrafískan mínus; nýja skjalið ber réttu táknin. Borið saman án þeirra og án há-/lágstafa.
  const jafna = s => s.replace(/[₀-₉]/g, d => String.fromCharCode(48 + d.charCodeAt(0) - 0x2080)).replace(/−/g, '-').toLowerCase().replace(/\s+/g, ' '), tj = jafna(t);
  for (const x of skra) for (const hluti of x.split('   ·   ')) assert.ok(tj.includes(jafna(hluti)), 'gamla skjalið bar „' + hluti + '" en það nýja ekki');
});

test('tilboð úr körfu (275): afsláttarlínur aðeins þegar afsláttur er; kennitala aðeins þegar hún er skráð', async () => {
  const a = gluggi(); let html = ''; a.window.Skjalasnid.pdfBlob = async h => { html = h; return new Blob(['x'], { type: 'application/pdf' }); };
  const s = SNAP(); s.discount_pct = 0; s.totals = { raw_ex: 65000, saved: 0, ex: 65000, vsk: 15600, total: 80600 }; s.customer = { nafn: '' };
  await a.window.SalaTilbod.buildPdf(s);
  const t = an(html);
  assert.ok(!t.includes('Afsláttur')); assert.ok(!t.includes('%')); assert.ok(t.includes('Án vsk 65.000 kr')); assert.ok(t.includes('Samtals m. vsk 80.600 kr'));
  assert.ok(html.includes('<div class="eb">Viðskiptavinur</div><b>—</b><span></span>'), 'nafnlaus kúnni fær strik, engin kennitölulína');
  assert.strictEqual((t.match(/Samtals án vsk/g) || []).length, 1, 'aðeins dálkheitið: samtalan fyrir afslátt prentast ekki þegar enginn afsláttur er');
});

test('tilboð úr körfu (275): bregðist nýja teikningin fer gamla jsPDF-skjalið út og atvikið er skráð; rofinn sleppir nýju leiðinni alveg', async () => {
  const b = gluggi(), skra = []; b.window.jspdf = falsJspdf(skra);
  b.window.Skjalasnid.pdfBlob = async () => { throw new Error('Skjalið teiknaðist autt.'); };
  assert.strictEqual(await b.window.SalaTilbod.buildPdf(SNAP()), 'GAMALT-PDF'); assert.ok(skra.includes('TILBOÐ'));
  assert.strictEqual(b.vandamal.length, 1); assert.match(b.vandamal[0], /^skjalasnid_pdf_brast: tilboð úr körfu co 7: Skjalið teiknaðist autt\./);
  for (const o of [{ an604: true }, { an602: true }, GAMALT]) {
    const c = gluggi(o), reynt = []; c.window.jspdf = falsJspdf([]);
    if (c.window.Skjalasnid) c.window.Skjalasnid.pdfBlob = async () => { reynt.push(1); return 'x'; };
    assert.strictEqual(await c.window.SalaTilbod.buildPdf(SNAP()), 'GAMALT-PDF', JSON.stringify(o)); assert.strictEqual(reynt.length, 0); assert.strictEqual(c.vandamal.length, 0);
  }
});

// Ritillinn kallar tvisvar á buildPdf með sama afriti körfunnar (forskoðun og viðhengi): það sem Agnar skoðar er það sem fer.
test('tilboð úr körfu (275): sama afrit er teiknað einu sinni; bregðist teikningin er gamla skjalið notað í bæði skiptin og skráð einu sinni', async () => {
  const a = gluggi(), kall = []; a.window.Skjalasnid.pdfBlob = async () => { kall.push(1); return new Blob(['%PDF-' + kall.length], { type: 'application/pdf' }); };
  const sn = SNAP(), fyrra = await a.window.SalaTilbod.buildPdf(sn), seinna = await a.window.SalaTilbod.buildPdf(sn);
  assert.strictEqual(fyrra, seinna, 'sami Blob í forskoðun og viðhengi'); assert.strictEqual(kall.length, 1);
  await a.window.SalaTilbod.buildPdf(SNAP()); assert.strictEqual(kall.length, 2, 'nýtt afrit er teiknað upp á nýtt');
  const b = gluggi(), reynt = []; b.window.jspdf = falsJspdf([]);
  b.window.Skjalasnid.pdfBlob = async () => { reynt.push(1); throw new Error('Skjalið teiknaðist autt.'); };
  const sb = SNAP();
  assert.strictEqual(await b.window.SalaTilbod.buildPdf(sb), 'GAMALT-PDF'); assert.strictEqual(await b.window.SalaTilbod.buildPdf(sb), 'GAMALT-PDF');
  assert.strictEqual(reynt.length, 1, 'ekki reynt aftur á sama afriti: forskoðun og viðhengi verða sama skjalið'); assert.strictEqual(b.vandamal.length, 1);
});

test('tilboð úr körfu (275): ritillinn fær sama snið og áður, Blob í forskoðun og base64 í viðhengi, og ekkert er sent', async () => {
  const a = gluggi(); let o = null;
  a.window.Skjalasnid.pdfBlob = async () => new Blob(['%PDF-nytt'], { type: 'application/pdf' });
  a.window.POS = { getState: () => ({ lines: [{ desc: 'Yfirferð', qty: 1, unit_price_ex_vat: 2500, vsk_pct: 24 }], discount_pct: 0, customer: { nafn: 'Dæmi ehf.', kt: '0000000000' } }), totals: () => ({ ex: 2500, vsk: 600, total: 3100, raw_ex: 2500, saved: 0 }) };
  a.window.ReceiptSender = { compose: x => { o = x; return true; } };
  assert.strictEqual(await a.window.SalaTilbod.open(), true);
  assert.strictEqual(o.kodi, 'SV-11'); assert.match(o.attachmentName, /^Tilboð - Dæmi ehf\. - \d{2}-\d{2}-\d{4}\.pdf$/);
  assert.ok((await o.preview()) instanceof Blob);
  const v = await o.buildAttachments();
  assert.strictEqual(v.length, 1); assert.strictEqual(v[0].filename, o.attachmentName); assert.strictEqual(Buffer.from(v[0].content, 'base64').toString(), '%PDF-nytt');
});
