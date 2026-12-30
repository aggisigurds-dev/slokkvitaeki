// Sérverð í útliti Skjalasniðsins (604): formið á Tilboð & samningar (201 serverdHtml) og eldri sérverðssmiðurinn (27 printServerd) — 30.12.2026.
// Agnar: „megi bara keyra í gegn að setja þetta á allt".
// Keyrsla: node --test test/skjalasnid-serverd.test.cjs. Öll nöfn, kennitölur og verð hér eru tilbúin; ekkert fer á netið né í grunn.
//
// Það sem prófin verja:
//   1. EFNIÐ er óbreytt: sömu vörur, sömu verð, sami afsláttur og sömu orð og gamla skjalið ber. Verð er hvergi reiknað upp á nýtt með annarri formúlu.
//   2. Skilagildin halda sér: 201 skilar heilu HTML-skjali; 27 skrifar skjalið í prentgluggann sem kallarinn opnaði og skilar engu.
//   3. Varaleiðin: án sniðsins, með neyðarrofanum eða þegar smíðin bregst kemur gamla skjalið. Prentun stoppar aldrei á útlitinu.
//   4. printQuote (tilboð í reikningsútliti, varin leið) er ósnert.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROT = path.join(__dirname, '..');
const les = p => fs.readFileSync(path.join(ROT, p), 'utf8');
const s602 = les('js/patches/602-brunavarnasamningur.js'), s604 = les('js/patches/604-skjalasnid.js');
const s201 = les('js/patches/201-tilbod-hub.js'), s27 = les('js/patches/27-tilbod-quote.js');
// printServerd er innra fall í 27 (ekki flutt út). Prófið nær í það án þess að breyta skránni: einni línu er bætt við eintakið sem prófið keyrir.
const UTFL = 'window.Tilbod = { open: switchToView, openQuote: openQuoteModal };';
assert.ok(s27.includes(UTFL), 'útflutningslína 27 fannst ekki: prófið nær ekki í printServerd');
const s27prof = s27.replace(UTFL, 'window.__prof27 = { printServerd, printQuote, svComputeLine, svFmtKr }; ' + UTFL);

const BRAND = { company_name: 'Slökkvitæki ehf', kennitala: '600508-0400', address1: 'Helluhrauni 10', address2: '220 Hafnarfirði', phone: '565-4080', email: 'profun@example.is', logo_url: '/img/logo.png' };

function gluggi(o) {
  o = o || {};
  const hnutur = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, remove() {}, contains: () => false }, appendChild() {}, setAttribute() {}, remove() {}, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] });
  const document = Object.assign(hnutur(), { getElementById: () => null, createElement: hnutur, head: hnutur(), documentElement: hnutur(), body: hnutur(), title: '' });
  const vandamal = [], bod = [], stillingar = Object.assign({ branding: BRAND }, o.stillingar || {});
  const window = { addEventListener() {}, location: { origin: 'https://example.is', pathname: '/', search: '', hash: '' }, logProblem: (k, t) => vandamal.push(k + ': ' + t),
    AppSettings: { path: l => stillingar[l] }, Toast: { show: t => bod.push(t) }, open: () => (o.gluggi === undefined ? null : o.gluggi) };
  // í vafra er window hnattræni hluturinn sjálfur: skrárnar nota ber nöfn (AppSettings, Toast) jafnt og window.X
  const ctx = Object.assign(window, { window, document, console: { log() {}, warn() {}, error() {} }, setTimeout: () => 0, clearTimeout() {}, Promise, Date, URL, Blob, atob, btoa, location: window.location, navigator: {},
    MutationObserver: class { observe() {} disconnect() {} } });
  vm.createContext(ctx);
  vm.runInContext(s27prof, ctx);
  vm.runInContext(s201, ctx);
  if (!o.an602) vm.runInContext(s602, ctx);
  if (!o.an604) vm.runInContext(s604, ctx);
  return { window, vandamal, bod };
}
const GAMALT = { stillingar: { skjalasnid: { gamalt: true } } };
const an = h => h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/data:[^"')]+/g, '').replace(/<[^>]+>/g, ' ')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
const kronur = h => (an(h).match(/\d[\d.]* kr/g) || []).sort();
const erNytt = h => /^<!DOCTYPE html><html lang="is">/.test(h) && h.includes('class="sida"') && /<script>[\s\S]*snida[\s\S]*<\/script><\/body><\/html>$/.test(h);
// prentgluggi sem geymir það sem skrifað er í hann
const prentgluggi = () => { const g = { ut: [], opnad: 0, lokad: 0, document: { open() { g.opnad++; }, write(h) { g.ut.push(h); }, close() { g.lokad++; } } }; return g; };

const KUNNI = { nafn: 'Dæmi & synir ehf.', kennitala: '000000-0000', heimilisfang: 'Prófgata 1, 000 Prófbær' };
const SERVERD = { id: 'V1', type: 'serverd', date: '2026-12-30', customer: KUNNI, skyring: 'Gildir fyrir allar starfsstöðvar.', m_vsk: 0, lines: [
  { heading: true, h: 'Ný tæki' }, { n: 'Slökkvitæki duft 6 kg', full: 16000, afsl: 15 }, { n: 'Eldvarnarteppi <stórt>', full: 5000, afsl: 0 },
  { heading: true, h: 'Yfirferð og hleðsla' }, { n: 'Yfirferð slökkvitækis', full: 3000, afsl: 20 }] };
const ELDRA = { id: 5, num: 'T-0001', kind: 'serverd', company_nafn: 'Dæmi & synir ehf.', kennitala: '000000-0000', heimilisfang: 'Prófgata 1, 000 Prófbær', simi: '000 0000', netfang: 'kunni@example.is',
  linur: [{ desc: 'Slökkvitæki duft 6 kg', list_m_vsk: 16000, disc_pct: 15 }, { desc: 'Eldvarnarteppi' , list_m_vsk: 5000 }, { desc: 'Reykskynjari <ný gerð>', list_m_vsk: 4000, disc_pct: 0 }] };

const G = gluggi(), T = G.window.TilbodHub, P = G.window.__prof27;

// ───────────────────────────── 201 · sérverð ─────────────────────────────
test('sérverð (201): heilt skjal í nýja útlitinu með sömu vörum, verðum, afslætti og orðum og gamla skjalið', () => {
  const h = T.htmlFor('serverd', SERVERD), g = gluggi(GAMALT).window.TilbodHub.htmlFor('serverd', SERVERD);
  assert.strictEqual(typeof h, 'string'); assert.ok(erNytt(h)); assert.ok(g.includes('class="sheet"') && !g.includes('class="sida"'));
  assert.ok(h.includes('<title>Sérverð - Dæmi &amp; synir ehf. - Slökkvitæki</title>'), 'printDoc lánar titilinn sem skráarnafn');
  assert.ok(h.includes('<div class="eb">Sérverð</div><h1>Sérverð á slökkvitækjum</h1>')); assert.ok(h.includes('data-d="30/12/2026"'));
  const t = an(h), tg = an(g);
  for (const x of ['Sérverð', 'Helluhrauni 10, 220 Hafnarfirði', 'Sími 565-4080 · profun@example.is', 'kt. 600508-0400', 'Viðskiptavinur', 'Dæmi & synir ehf.', 'kt. 000000-0000', 'Prófgata 1, 000 Prófbær',
    'Sérverð á slökkvitækjum — verð m. vsk', 'Tæki / vara', 'Fullt verð', 'Afsláttur', 'Ný tæki', 'Slökkvitæki duft 6 kg', '16.000 kr', '15%', '13.600 kr', 'Eldvarnarteppi <stórt>', '5.000 kr', '—',
    'Yfirferð og hleðsla', 'Yfirferð slökkvitækis', '3.000 kr', '20%', '2.400 kr', 'Verð eru m. vsk og gilda á meðan samningur er í gildi. Ekkert heildarverð — verð per tæki.', 'Gildir fyrir allar starfsstöðvar.']) {
    assert.ok(t.includes(x), 'nýja skjalið: ' + x); assert.ok(tg.includes(x), 'gamla skjalið: ' + x);
  }
  assert.deepStrictEqual(kronur(h), kronur(g), 'nákvæmlega sömu upphæðir og í gamla skjalinu: engin samtala bætist við');
  assert.ok(!/Samtals/.test(t), 'sérverð er verð per tæki, ekkert heildarverð');
  assert.ok(h.includes('Eldvarnarteppi &lt;stórt&gt;'));
});

test('sérverð (201): fyrirsagnir eru flokkslínur, fullt verð er strikað yfir aðeins þegar afsláttur er, og taflan getur skipst á síðumörkum', () => {
  const h = T.htmlFor('serverd', SERVERD);
  assert.match(h, /<div class="kort"><div class="kh"><h2>Sérverð á slökkvitækjum — verð m\. vsk<\/h2><\/div><table class="tf">/, 'taflan beint undir kortinu');
  assert.ok(h.includes('<tr class="fy"><td colspan="4">Ný tæki</td></tr>')); assert.ok(h.includes('<tr class="fy"><td colspan="4">Yfirferð og hleðsla</td></tr>'));
  assert.ok(h.includes('<td>Slökkvitæki duft 6 kg</td><td class="r"><s class="tb-yf">16.000 kr</s></td><td class="c">15%</td><td class="r"><b>13.600 kr</b></td>'));
  assert.ok(h.includes('<td>Eldvarnarteppi &lt;stórt&gt;</td><td class="r">5.000 kr</td><td class="c">—</td><td class="r"><b>5.000 kr</b></td>'), 'án afsláttar: ekkert strik og sama verð');
  assert.ok(h.includes('<div class="at">Verð eru m. vsk og gilda á meðan samningur er í gildi. Ekkert heildarverð — verð per tæki.</div>'));
  // engin nánari skil: ekkert aukakort
  assert.strictEqual((T.htmlFor('serverd', Object.assign({}, SERVERD, { skyring: '' })).match(/<div class="kort">/g) || []).length, 1);
});

test('sérverð (201): án sniðsins, með neyðarrofanum eða þegar smíðin bregst kemur gamla skjalið, og bilunin er skráð', () => {
  for (const o of [{ an604: true }, { an602: true }, GAMALT]) { const h = gluggi(o).window.TilbodHub.htmlFor('serverd', SERVERD); assert.ok(h.includes('class="sheet"') && !h.includes('class="sida"'), JSON.stringify(o)); }
  const b = gluggi(); b.window.Skjalasnid.skjal = () => { throw new Error('Sniðið brást. (próf)'); };
  const h = b.window.TilbodHub.htmlFor('serverd', SERVERD);
  assert.ok(h.includes('class="sheet"')); assert.ok(an(h).includes('13.600 kr'));
  assert.strictEqual(b.vandamal.length, 1); assert.match(b.vandamal[0], /^skjalasnid_pdf_brast: sérverð V1: Sniðið brást\. \(próf\)/);
});

// ───────────────────────────── 27 · eldri sérverðssmiðurinn ─────────────────────────────
test('sérverð (27 printServerd): skrifar nýja skjalið í prentgluggann með sömu línum, upphæðum og samtölum og gamla skjalið', () => {
  const w = prentgluggi(), wg = prentgluggi(), Pg = gluggi(GAMALT).window.__prof27;
  assert.strictEqual(P.printServerd(ELDRA, w), undefined, 'skilar engu, eins og áður'); Pg.printServerd(ELDRA, wg);
  assert.deepStrictEqual([w.opnad, w.ut.length, w.lokad], [1, 1, 1], 'opna, skrifa einu sinni, loka');
  const h = w.ut[0], g = wg.ut[0];
  assert.ok(erNytt(h)); assert.match(g, /^<!doctype html>/); assert.ok(!g.includes('class="sida"'));
  assert.ok(h.includes('<title>Sérverð T-0001</title>'), 'sami titill og áður'); assert.ok(g.includes('<title>Sérverð T-0001</title>'));
  const dags = new Date().toLocaleDateString('is-IS'), t = an(h), tg = an(g);
  for (const x of ['Sérverð', 'Dæmi & synir ehf.', 'kt. 000000-0000', 'Prófgata 1, 000 Prófbær', 'Nr.', 'T-0001', dags, 'Vara', 'Listaverð', 'Afsláttur', 'Verð eftir afslátt', 'Án vsk',
    'Slökkvitæki duft 6 kg', '(15%)', 'Eldvarnarteppi', '(20%)', 'Reykskynjari <ný gerð>', '(0%)', 'Samtals', 'Kær kveðja']) {
    assert.ok(t.includes(x), 'nýja skjalið: ' + x); assert.ok(tg.includes(x), 'gamla skjalið: ' + x);
  }
  assert.deepStrictEqual(kronur(h), kronur(g), 'nákvæmlega sömu upphæðir: listaverð, afsláttur, verð eftir afslátt, án vsk og samtölur');
  assert.strictEqual(kronur(h).length, 3 * 4 + 2);
  // sjálfgefinn afsláttur (20 %) þegar línan ber engan, reiknaður með sama falli og áður
  const c = P.svComputeLine(ELDRA.linur[1]);
  assert.ok(h.includes('<td>Eldvarnarteppi</td><td class="r">' + P.svFmtKr(5000) + '</td><td class="r">' + P.svFmtKr(c.discAmt) + ' <small>(20%)</small></td><td class="r"><b>' + P.svFmtKr(c.after) + '</b></td><td class="r">' + P.svFmtKr(c.afterEx) + '</td>'));
  assert.match(h, /<tr class="al"><td>Samtals<\/td><td class="r"><\/td><td class="r"><\/td><td class="r">[\d.]+ kr<\/td><td class="r">[\d.]+ kr<\/td><\/tr><\/tbody><\/table><\/div>/, 'samtölulínan er síðasta lína töflunnar');
  // sími og netfang eru skráð á sérverðið en prentuðust aldrei: þau gera það ekki heldur núna
  for (const x of ['000 0000', 'kunni@example.is']) { assert.ok(!t.includes(x)); assert.ok(!tg.includes(x)); }
  assert.ok(h.includes('Reykskynjari &lt;ný gerð&gt;'));
});

// Chrome og Edge bera engin íslensk staðfærslugögn (mælt 30.12.2026: supportedLocalesOf(['is-IS']) er tómt): toLocaleString('is-IS')
// skrifar þar „12,800 kr" og dagsetninguna „12/30/2026". Hér er sá vafri hermdur.
test('sérverð (27): íslenskt snið á upphæðum og dagsetningu þótt vafrinn kunni ekki is-IS', () => {
  const g = gluggi();
  // Number.prototype er eigið í vm-samhenginu; Date kemur að utan og er því skipt út fyrir undirklasa svo önnur próf sjái ekkert af þessu
  vm.runInContext('Number.prototype', g.window).toLocaleString = function () { return String(this).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };
  g.window.Date = class extends Date { toLocaleDateString() { return (this.getMonth() + 1) + '/' + this.getDate() + '/' + this.getFullYear(); } };
  assert.strictEqual(g.window.__prof27.svFmtKr(12800), '12,800 kr', 'hermirinn virkar: gamla sniðfallið skrifar kommu');
  const w = prentgluggi(); g.window.__prof27.printServerd(ELDRA, w);
  const h = w.ut[0], t = an(h);
  assert.ok(erNytt(h));
  assert.ok(!/\d,\d{3} kr/.test(t), 'engin upphæð með kommu: ' + (t.match(/\d,\d{3} kr/) || [''])[0]);
  const wn = prentgluggi(); P.printServerd(ELDRA, wn);
  assert.deepStrictEqual(kronur(h), kronur(wn.ut[0]), 'sömu upphæðir og þar sem is-IS er til');
  const d = new Date(), dags = d.getDate() + '.' + (d.getMonth() + 1) + '.' + d.getFullYear();
  assert.ok(h.includes('<div class="pi" data-d="' + dags + '">' + dags + '</div>'), 'dagsetningin er d.m.áááá: ' + (h.match(/<div class="pi"[^>]*>[^<]*/) || [''])[0]);
  assert.strictEqual(wn.ut[0].match(/<div class="pi"[^>]*>([^<]*)/)[1], new Date().toLocaleDateString('is-IS'), 'sama og is-IS skrifar þar sem það er til');
});

test('sérverð (27): prentglugginn heldur tökkunum Prenta og Loka, sem prentast ekki', () => {
  const w = prentgluggi(); P.printServerd(ELDRA, w); const h = w.ut[0];
  assert.match(h, /<body><div class="sv-tk"><button type="button" onclick="window\.print\(\)">Prenta<\/button><button type="button" onclick="window\.close\(\)">Loka<\/button><\/div><div class="sida"/);
  assert.match(h, /@media print\{\.sv-tk\{display:none\}\}/);
  assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(an(h)), 'engin tákn (emoji) í nýja skjalinu');
});

test('sérverð (27): reitir sem prentast aðeins fylltir; engar línur og ekkert númer fella ekki skjalið', () => {
  const w = prentgluggi(); P.printServerd({ kind: 'serverd', company_nafn: 'Dæmi ehf.', linur: null }, w);
  const h = w.ut[0], t = an(h);
  assert.ok(erNytt(h)); assert.ok(!t.includes('kt.')); assert.ok(t.includes('Dæmi ehf.')); assert.ok(t.includes('Samtals'));
  assert.ok(h.includes('<div class="eb">Viðskiptavinur</div><b>Dæmi ehf.</b><span></span>'), 'hvorki kennitala né heimilisfang');
});

test('sérverð (27): án sniðsins, með neyðarrofanum eða þegar smíðin bregst er gamla skjalið skrifað í gluggann', () => {
  for (const o of [{ an604: true }, { an602: true }, GAMALT]) {
    const w = prentgluggi(); gluggi(o).window.__prof27.printServerd(ELDRA, w);
    assert.strictEqual(w.ut.length, 1, JSON.stringify(o)); assert.match(w.ut[0], /^<!doctype html>/); assert.ok(w.ut[0].includes('<h1>Sérverð</h1>')); assert.ok(w.ut[0].includes('Kær kveðja'));
  }
  const b = gluggi(), w = prentgluggi(); b.window.Skjalasnid.skjal = () => { throw new Error('Sniðið brást. (próf)'); };
  b.window.__prof27.printServerd(ELDRA, w);
  assert.strictEqual(w.ut.length, 1); assert.match(w.ut[0], /^<!doctype html>/); assert.ok(w.ut[0].includes('<h1>Sérverð</h1>'));
  assert.strictEqual(b.vandamal.length, 1); assert.match(b.vandamal[0], /^skjalasnid_pdf_brast: sérverð T-0001: Sniðið brást\. \(próf\)/);
});

test('sérverð (27): lokaður sprettigluggi stöðvar prentun með sömu boðum og áður; opinn gluggi kallarans er notaður', () => {
  const a = gluggi();   // window.open skilar null
  assert.strictEqual(a.window.__prof27.printServerd(ELDRA), undefined);
  assert.deepStrictEqual(a.bod, ['Leyfðu sprettiglugga (popups) til að prenta']);
  const w = prentgluggi(), b = gluggi({ gluggi: w }); b.window.__prof27.printServerd(ELDRA);
  assert.strictEqual(w.ut.length, 1); assert.ok(erNytt(w.ut[0]));
});

test('27: printQuote (tilboð í reikningsútliti, varin leið) er ósnert af þessari breytingu', () => {
  const f = s27.slice(s27.indexOf('  function printQuote(q, win) {'), s27.indexOf('  function buildModal() {'));
  assert.ok(f.length > 500, 'printQuote fannst'); assert.ok(!/Skjalasnid/.test(f), 'printQuote notar ekki sniðið'); assert.match(f, /SalaInvoice|renderInvoice|buildInvoice/i, 'teiknar áfram með reikningssmiðnum');
});
