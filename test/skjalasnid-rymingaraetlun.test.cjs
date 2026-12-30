// Rýmingaráætlun (rymingaraetlun/index.html) í Skjalasniðinu (604) — 30.12.2026.
// Prentun og PDF fara í nýja útlitið með SAMA efni og áður (forsíða + kaflar 1–8); gamla leiðin (window.print() og html2pdf) stendur óbreytt
// sem varaleið. Keyrsla: node --test test/skjalasnid-rymingaraetlun.test.cjs
// Öll nöfn, símanúmer og tölur hér eru tilbúin; ekkert fer á netið né í grunn.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROT = path.join(__dirname, '..');
const les = p => fs.readFileSync(path.join(ROT, p), 'utf8');
const s602 = les('js/patches/602-brunavarnasamningur.js'), s604 = les('js/patches/604-skjalasnid.js'), sIndex = les('rymingaraetlun/index.html');
// Aðalskriftan er síðasta innfellda skriftan á síðunni
const skriftur = [...sIndex.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const sAdal = skriftur[skriftur.length - 1];

// Gluggi síðunnar án vafra: skjalið er gervihnútar, enginn gagnagrunnur (ræsingin stoppar á „Engin tenging“). Föll og fastar síðunnar lifa í samhenginu.
function gluggi(o) {
  o = o || {};
  const hnutur = () => { const h = { style: {}, dataset: {}, classList: { toggle() {}, add() {}, remove() {}, contains: () => false }, appendChild() {}, setAttribute() {}, remove() {}, addEventListener() {}, querySelector: () => hnutur(), querySelectorAll: () => [], focus() {}, click() {}, textContent: '', innerHTML: '', value: '' }; return h; };
  const document = { querySelector: () => hnutur(), querySelectorAll: () => [], getElementById: () => hnutur(), createElement: hnutur, addEventListener() {}, head: hnutur(), body: hnutur(), documentElement: { dataset: {}, appendChild() {} }, title: 'Rýmingaráætlun' };
  const vidvaranir = [], kollud = [];
  const window = { addEventListener() {}, scrollTo() {}, print() { kollud.push('window.print'); }, location: { origin: 'http://skjal.test', href: 'http://skjal.test/rymingaraetlun/?fyrirtaeki=7', search: '?fyrirtaeki=7' } };
  const ctx = { window, document, location: window.location, console: { log() {}, warn: (...a) => vidvaranir.push(a.join(' ')), error() {} }, setTimeout: () => 0, clearTimeout() {}, Promise, Date, URL, URLSearchParams, Blob, atob, btoa,
    localStorage: { getItem: () => null, setItem() {} }, confirm: () => true, prompt: () => '', alert() {}, fetch: () => Promise.reject(new Error('ekkert net í prófi')) };
  ctx.addEventListener = () => {};
  vm.createContext(ctx);
  vm.runInContext(s602, ctx); vm.runInContext(s604, ctx);
  vm.runInContext(sAdal, ctx);
  // Myndir eru ekki sóttar í prófi: tilbúið svar í stað fetch + canvas
  vm.runInContext('myndSem = function (url) { return url.indexOf("brotin") >= 0 ? Promise.reject(new Error("mynd las ekki")) : Promise.resolve({ data: "data:image/jpeg;base64,AAAA", w: url.indexOf("ha.png") >= 0 ? 600 : 1600, h: 1000, fmt: "JPEG" }); };' +
    'if (typeof myndStaerd === "function") myndStaerd = function (url) { return url.indexOf("brotin") >= 0 ? Promise.reject(new Error("mynd las ekki")) : Promise.resolve({ data: url, w: 1600, h: 1000 }); };' +
    'gamlaPdfBase64 = function () { __kollud.push("gamlaPdfBase64"); return Promise.resolve("GAMALT"); };' +
    'gamlaPrenta = function () { __kollud.push("gamlaPrenta"); };', Object.assign(ctx, { __kollud: kollud }));
  const keyra = k => vm.runInContext(k, ctx);
  const setja = efni => { ctx.__efni = JSON.parse(JSON.stringify(efni)); keyra('P = norm(Object.assign(template(), __efni))'); };
  return { window, ctx, vidvaranir, kollud, keyra, setja, S: window.Skjalasnid };
}

const EFNI = { titill: 'Brunavarna- og rýmingaráætlun',
  meta: { heimilisfang: 'Prófgata 1, 000 Prófbær', rekstraradili: 'Dæmi ehf.', abyrgdaradili: 'Prófari Prófason', simi: '000 0000', herbergi: '12', gestir: '24', dags: '30.12.2026', utgafa: '1.0' },
  gogn: [{ t: 'Grunnteikning af hverri hæð', s: 'til', n: 'Uppfærð í desember' }, { t: 'Staðsetning slökkvitækja', s: 'vinnsla', n: '' }, { t: 'Herbergjalisti', s: 'vantar', n: 'Unninn fyrir næstu útgáfu' }],
  vidbrogd: [{ h: 'Hver ræsir viðvörun', a: 'Sá sem verður eldsins var' }, { h: 'Hver hringir í 112', a: 'Vaktstjóri\ní móttöku' }],
  ryming: { regla: 'Gestir fyrst, síðan aðrir.', gestalisti: 'Nafnakall á söfnunarstað', simi: '000 0001' },
  vidhald: [{ t: 'Æfingar og þjálfun starfsfólks', a: 'Rekstraraðili, árlega', s: 'til' }, { t: 'Neyðarlýsing – prófun', a: '', s: 'vantar' }],
  herb: [{ nr: '101', haed: '1. hæð', adal: 'Gangur að aðalinngangi', vara: 'Gluggi að bílastæði' }, { nr: '201', haed: '2. hæð', adal: 'Stigahús', vara: 'Svalir' }],
  herbTexti: 'Aðalflóttaleið er um stigahús.\nVaraflóttaleið er um neyðarútgang.',
  ath: 'Söfnunarstaður er á bílastæði.\nGestalisti er prentaður <daglega> & geymdur.',
  teikn: [{ title: 'Grunnteikning – 1. hæð', img: 'http://skjal.test/prof/h1.png' }, { title: 'Grunnteikning – 2. hæð', img: null }, { title: 'Há teikning', img: 'http://skjal.test/prof/ha.png' }],
  cover: { logo: '/rymingaraetlun/brunaholf-slokkvitaeki-logo.png', photo: null, vinna: 'Brunahólf Slökkvitæki ehf' } };
const MYND = { data: 'data:image/jpeg;base64,AAAA', w: 1600, h: 1000 };
const MYNDIR = { photo: null, logo: null, teikn: [Object.assign({ title: 'Grunnteikning – 1. hæð' }, MYND), { title: 'Há teikning', data: 'data:image/jpeg;base64,BBBB', w: 600, h: 1000 }] };

const an = h => h.replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<title>[\s\S]*?<\/title>/g, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ');
const ord = h => new Set(an(h).toLowerCase().split(/[^0-9a-záðéíóúýþæö]+/).filter(Boolean));
const fjoldi = (h, re) => (h.match(re) || []).length;
const smida = (G, m) => { G.ctx.__m = JSON.parse(JSON.stringify(m || MYNDIR)); return G.keyra('nyttSkjal(window.Skjalasnid, __m)'); };

test('síðan: hleðsluskriftan er til staðar, gamla prentunin og gamla PDF-smíðin standa, póstslóðin er óbreytt', () => {
  const iHlada = sIndex.search(/<script src="\/js\/skjalasnid-hlada\.js\?v=[^"]+"><\/script>/), iAdal = sIndex.lastIndexOf('<script>');
  assert.ok(iHlada > 0 && iHlada < iAdal, 'hleðsluskriftan á að hlaðast á undan aðalskriftunni');
  assert.ok(sAdal.includes("const GMAIL_SEND_API='/api/postur-senda';"), 'póstslóðin er óbreytt (audit-postur-hlid)');
  assert.ok(/function gamlaPrenta\(\)\{[^}]*window\.print\(\)/.test(sAdal), 'gamla prentunin stendur sem gamlaPrenta()');
  assert.ok(/async function gamlaPdfBase64\(stada\)\{/.test(sAdal) && sAdal.includes('window.html2pdf().set('), 'gamla PDF-smíðin stendur sem gamlaPdfBase64()');
  assert.ok(sAdal.includes('function pdfHtml(){') && sAdal.includes('async function teiknaTeikningar(pdf,stada){'), 'pdfHtml og teiknaTeikningar eru óbreytt');
  assert.ok(/a==='print'\)\{prenta\(\)\}/.test(sAdal), 'prenttakkinn fer um prenta()');
  assert.ok(!/toLocaleString/.test(sAdal), 'toLocaleString er bannað í skjölum');
  // kallarar pdfBase64 (Sækja PDF og Senda) eru óbreyttir: sama fall, sama skilagildi (base64)
  assert.strictEqual(fjoldi(sAdal, /await pdfBase64\(stada\)/g), 2);
  assert.ok(sAdal.includes("if(b64.length>5.6e6)throw new Error("), 'stærðarþak sendingar stendur');
});

test('nýja skjalið ber allt efni gamla PDF-skjalsins, í nýja útlitinu', () => {
  const G = gluggi(); G.setja(EFNI);
  const gamalt = G.keyra('pdfHtml()'), nytt = smida(G);
  assert.ok(nytt.startsWith('<!DOCTYPE html>') && nytt.includes('<title>Rýmingaráætlun – Prófgata 1, 000 Prófbær</title>'));
  const n = ord(nytt), vantar = [...ord(gamalt)].filter(o => !n.has(o));
  assert.deepStrictEqual(vantar, [], 'orð úr gamla skjalinu sem vantar í það nýja');
  // ekkert nýtt efni: aðeins bréfhaus sniðsins, heiti prentútgáfunnar („Símanúmer ábyrgðaraðila“, „Almennt um flóttaleiðir“) og heiti teikninga
  // (kafli 8, númer hans og heiti teikninganna voru teiknuð beint í gamla PDF-ið með teiknaTeikningar, ekki í pdfHtml)
  const leyfd = new Set(['slökkvitæki', 'ehf', 'kt', '600508', '0400', 'helluhrauni', '10', '220', 'hafnarfjörður', 'sími', '565', '4080', 'almennt', 'um', 'flóttaleiðir', 'grunnteikning', 'há', 'teikning', '8']);
  const g = ord(gamalt), ny = [...n].filter(o => !g.has(o) && !leyfd.has(o));
  assert.deepStrictEqual(ny, [], 'ný orð sem voru ekki í gamla skjalinu');
  // kaflarnir átta, númeraðir eins og áður
  ['Almennar upplýsingar', 'Teikningar og gögn', 'Viðbrögð við eldsvoða', 'Rýmingarregla hússins', 'Eldvarnir, viðhald og prófanir', 'Herbergjalisti og flóttaleiðir', 'Aðrar athugasemdir', 'Teikningar']
    .forEach((t, i) => assert.ok(nytt.includes('<div class="kh"><i>' + (i + 1) + '</i> <h2>' + t + '</h2></div>'), 'kafli ' + (i + 1) + ': ' + t));
  assert.ok(nytt.includes('<div class="kh"><h2>Efni áætlunar</h2></div>'));
  assert.strictEqual(fjoldi(nytt, /<div class="kh">/g), 9);
  // haus: titill, útgáfa og dagsetning
  assert.ok(nytt.includes('<div class="eb">Brunavarnir · Rýming</div><h1>Brunavarna- og rýmingaráætlun</h1>'));
  assert.ok(nytt.includes('<b>Útgáfa 1.0</b>Dags. 30.12.2026'));
  assert.ok(nytt.includes('.ti>.th{flex:none}'), 'langur titill kreistir ekki útgáfu og dagsetningu');
  assert.ok(nytt.includes('<b>112</b><span>Neyðarnúmer</span><em>Brunahólf · 2026 &nbsp;—&nbsp; Brunaeftirlit og Rýming</em>'));
  assert.ok(nytt.includes('Dags. 30.12.2026 · Útgáfa 1.0 &nbsp;·&nbsp; Unnið af <b'));
  // stöður, línuskil og sértákn
  assert.ok(nytt.includes('<b>Til</b>') && nytt.includes('<b>Í vinnslu</b>') && nytt.includes('<b>Vantar</b>'));
  assert.ok(nytt.includes('Vaktstjóri<br>í móttöku'), 'línuskil í reit halda sér');
  assert.ok(nytt.includes('Gestalisti er prentaður &lt;daglega&gt; &amp; geymdur.'), 'sértákn eru varin');
  assert.ok(!nytt.includes('<daglega>'));
});

test('skilyrðin halda sér: tómir reitir, engin herbergi, teikningar án myndar, húsmynd, annað nafn í „Unnið af“', () => {
  const G = gluggi();
  // teikning án myndar er ekki prentuð; tvær með mynd standa í kafla 8, hvor með sínu heiti
  G.setja(EFNI); let h = smida(G);
  assert.ok(h.includes('Grunnteikning – 1. hæð') && h.includes('Há teikning') && !h.includes('Grunnteikning – 2. hæð'));
  assert.strictEqual(fjoldi(h, /<img [^>]*src="data:image\/jpeg;base64,/g), 2);
  assert.ok(!h.includes('ry-hus"'), 'engin húsmynd nema hún sé til');
  // húsmynd og eigið merki
  h = smida(G, Object.assign({}, MYNDIR, { photo: MYND, logo: { data: 'data:image/jpeg;base64,CCCC', w: 300, h: 100 } }));
  assert.ok(/<div class="[^"]*ry-hus"[^>]*><img [^>]*src="data:image\/jpeg;base64,AAAA"/.test(h), 'húsmyndin er við hlið efnisyfirlitsins');
  assert.ok(/<img class="ry-logo"[^>]*src="data:image\/jpeg;base64,CCCC"/.test(h), 'eigið merki fylgir „Unnið af“');
  // engin teikning með mynd: kafli 8 er ekki prentaður (eins og í gamla PDF-skjalinu); efnisyfirlitið telur hann áfram
  h = smida(G, { photo: null, logo: null, teikn: [] });
  assert.ok(!h.includes('<h2>Teikningar</h2>') && h.includes('<li>Teikningar</li>'));
  // mynd sem náðist ekki í PDF: heitið stendur með athugasemdinni, eins og áður
  h = smida(G, { photo: null, logo: null, teikn: [{ title: 'Grunnteikning – 1. hæð (mynd náðist ekki)', villa: true }] });
  assert.ok(h.includes('Grunnteikning – 1. hæð (mynd náðist ekki)') && fjoldi(h, /<img [^>]*src="data:image\/jpeg/g) === 0 && h.includes('ry-mb ry-mv'));
  // tómir reitir: strik í upplýsingareitum, auðir reitir í töflum
  G.setja(Object.assign({}, EFNI, { meta: Object.assign({}, EFNI.meta, { simi: '', gestir: '' }), ryming: { regla: '', gestalisti: '', simi: '' }, ath: '', herb: [], herbTexti: '' })); h = smida(G);
  assert.ok(h.includes('<span>Hámarksfjöldi gesta</span><b>—</b>') && h.includes('<span>Símanúmer vegna gestalista</span><b>—</b>'));
  assert.ok(h.includes('Sími ábyrgðaraðila: —'));
  assert.ok(h.includes('Engin herbergi skráð.') && !h.includes('Almennt um flóttaleiðir') && !h.includes('Varaflóttaleið'));
  // texti án herbergja: aðeins textinn; herbergi án texta: aðeins taflan
  G.setja(Object.assign({}, EFNI, { herb: [] })); h = smida(G);
  assert.ok(h.includes('Almennt um flóttaleiðir') && h.includes('Aðalflóttaleið er um stigahús.') && !h.includes('Engin herbergi skráð.') && !h.includes('<th>Varaflóttaleið</th>'));
  G.setja(Object.assign({}, EFNI, { herbTexti: '' })); h = smida(G);
  assert.ok(!h.includes('Almennt um flóttaleiðir') && h.includes('<th>Varaflóttaleið</th>') && h.includes('<td>101</td>'));
  // annað nafn í „Unnið af“: okkar kennitala og heimilisfang fylgja því ekki
  G.setja(Object.assign({}, EFNI, { cover: { logo: null, photo: null, vinna: 'Prófstofan sf.' } })); h = smida(G);
  assert.ok(h.includes('<b>Prófstofan sf.</b>') && !h.includes('600508'));
  G.setja(EFNI); h = smida(G);
  assert.ok(h.includes('<div class="eb">Unnið af</div><b>Brunahólf Slökkvitæki ehf</b>') && h.includes('kt. 600508-0400'));
});

test('langir kaflar skiptast á síður: töflur eru bein börn kortsins og hvert kort á mest eina slíka', () => {
  const G = gluggi();
  G.setja(Object.assign({}, EFNI, { herb: Array.from({ length: 60 }, (_, i) => ({ nr: String(101 + i), haed: '1. hæð', adal: 'Gangur', vara: 'Gluggi' })), ath: Array.from({ length: 40 }, (_, i) => 'Lína ' + (i + 1)).join('\n') }));
  const h = smida(G);
  const kort = h.split('<div class="kort').slice(1).map(k => k.slice(0, k.indexOf('</table></div>') > 0 ? k.length : k.length));
  // herbergjalistinn: ein tafla með haus og 60 línur (604 endurtekur hausinn á framhaldssíðu)
  const k6 = kort.find(k => k.includes('<h2>Herbergjalisti og flóttaleiðir</h2>'));
  assert.ok(k6 && fjoldi(k6.slice(0, k6.indexOf('</table>')), /<tr>/g) === 61);
  // athugasemdirnar: hver lína er lína í töflu kortsins
  const k7 = kort.find(k => k.includes('<h2>Aðrar athugasemdir</h2>'));
  assert.ok(k7 && /<\/div><table class="tf ry-bl"><tbody><tr><td>/.test(k7) && fjoldi(k7.slice(0, k7.indexOf('</tbody></table>')), /<tr><td>/g) === 40);
  // teikningar: hver röð teikninga er lína í töflu kortsins
  const k8 = kort.find(k => k.includes('<h2>Teikningar</h2>'));
  assert.ok(k8 && /<\/div><table class="tf ry-bl"><tbody><tr><td>/.test(k8));
  // ekkert kort á tvær töflur sem eru bein börn þess (snida í 604 ræður ekki við það þegar hún keyrir aftur)
  kort.forEach(k => { const beinar = fjoldi(k.replace(/<td>[\s\S]*?<\/td>/g, ''), /<table class="tf/g); assert.ok(beinar <= 1, 'kort með ' + beinar + ' töflur'); });
});

test('PDF: nýja útlitið fyrst, gamla smíðin tekur við þegar sniðið næst ekki eða teikningin bregst; skilagildið er base64 eins og áður', async () => {
  // án hleðsluskriftu
  let G = gluggi(); G.setja(EFNI);
  assert.strictEqual(await G.keyra('pdfBase64(null)'), 'GAMALT');
  // sniðið næst ekki (null)
  G = gluggi(); G.setja(EFNI); G.window.SkjalasnidHlada = () => Promise.resolve(null);
  assert.strictEqual(await G.keyra('pdfBase64(null)'), 'GAMALT');
  assert.deepStrictEqual(G.kollud, ['gamlaPdfBase64']);
  // hleðslan kastar
  G = gluggi(); G.setja(EFNI); G.window.SkjalasnidHlada = () => Promise.reject(new Error('net'));
  assert.strictEqual(await G.keyra('pdfBase64(null)'), 'GAMALT');
  // nýja leiðin: skjalið sem fer í teiknarann ber myndirnar sem data:-slóðir og mynd sem náðist ekki fær athugasemdina
  G = gluggi(); G.setja(Object.assign({}, EFNI, { teikn: EFNI.teikn.concat([{ title: 'Þriðja', img: 'http://skjal.test/prof/brotin.png' }]), cover: Object.assign({}, EFNI.cover, { photo: 'http://skjal.test/prof/hus.jpg' }) }));
  let fekk = null; const stodur = [];
  G.window.SkjalasnidHlada = () => Promise.resolve(Object.assign({}, G.S, { pdf: html => { fekk = html; return Promise.resolve('NYTT'); } }));
  G.ctx.__stada = t => stodur.push(t);
  assert.strictEqual(await G.keyra('pdfBase64(__stada)'), 'NYTT');
  assert.deepStrictEqual(G.kollud, []);
  assert.ok(fekk.includes('class="sida') && fjoldi(fekk, /<img [^>]*src="data:image\/jpeg;base64,/g) === 3 && !/<img [^>]*src="http/.test(fekk), 'myndir í PDF eru data:-slóðir');
  assert.ok(fekk.includes('Þriðja (mynd náðist ekki)'));
  assert.ok(stodur.some(t => /Sæki teikningu 1 af 3/.test(t)), 'staðan er sögð á meðan: ' + stodur.join(' | '));
  // of þungt í póst (þakið er 5.6e6 stafir): teiknað aftur í lægri upplausn þar til það kemst undir; það léttasta fer annars út
  G = gluggi(); G.setja(EFNI); let koll = [];
  G.window.SkjalasnidHlada = () => Promise.resolve(Object.assign({}, G.S, { pdf: (html, o) => { koll.push(o ? o.skali : 'full'); return Promise.resolve('x'.repeat(o && o.skali < 2 ? 4e6 : 7e6)); } }));
  assert.strictEqual((await G.keyra('pdfBase64(null)')).length, 4e6);
  assert.deepStrictEqual(koll, ['full', 1.9]);
  G = gluggi(); G.setja(EFNI); koll = [];
  G.window.SkjalasnidHlada = () => Promise.resolve(Object.assign({}, G.S, { pdf: (html, o) => { koll.push(o ? o.skali : 'full'); return Promise.resolve('x'.repeat(o ? (o.skali < 1.6 ? 6e6 : 6.5e6) : 7e6)); } }));
  assert.strictEqual((await G.keyra('pdfBase64(null)')).length, 6e6);
  assert.deepStrictEqual(koll, ['full', 1.9, 1.5]);
  assert.deepStrictEqual(G.kollud, [], 'eldri smíðin er ekki kölluð þótt skjalið sé þungt');
  // teiknarinn kastar: gamla leiðin + skráð
  G = gluggi(); G.setja(EFNI); G.window.SkjalasnidHlada = () => Promise.resolve(Object.assign({}, G.S, { pdf: () => Promise.reject(new Error('Efnið kemst ekki á blaðið')) }));
  assert.strictEqual(await G.keyra('pdfBase64(null)'), 'GAMALT');
  assert.ok(G.vidvaranir.some(v => v.includes('skjalasnid_pdf_brast') && v.includes('Rýmingaráætlun') && v.includes('Efnið kemst ekki á blaðið')), G.vidvaranir.join(' | '));
  // smíðin kastar: gamla leiðin + skráð í logProblem sé það til
  G = gluggi(); G.setja(EFNI); const skrad = []; G.window.logProblem = (k, t) => skrad.push([k, t]);
  G.window.SkjalasnidHlada = () => Promise.resolve(Object.assign({}, G.S, { sida: () => { throw new Error('smíð brást'); }, pdf: () => Promise.resolve('NYTT') }));
  assert.strictEqual(await G.keyra('pdfBase64(null)'), 'GAMALT');
  assert.ok(skrad.length === 1 && skrad[0][0] === 'skjalasnid_pdf_brast' && /^Rýmingaráætlun: smíð brást/.test(skrad[0][1]), JSON.stringify(skrad));
  // tómt svar úr teiknaranum er ekki skjal
  G = gluggi(); G.setja(EFNI); G.window.SkjalasnidHlada = () => Promise.resolve(Object.assign({}, G.S, { pdf: () => Promise.resolve('') }));
  assert.strictEqual(await G.keyra('pdfBase64(null)'), 'GAMALT');
});

test('prentun: nýja útlitið fyrst, gamla window.print() tekur við þegar sniðið næst ekki eða prentun bregst', async () => {
  // án hleðsluskriftu og með snið óvirkt
  let G = gluggi(); G.setja(EFNI);
  await G.keyra('prenta()'); assert.deepStrictEqual(G.kollud, ['gamlaPrenta']);
  G = gluggi(); G.setja(EFNI); G.window.SkjalasnidHlada = () => Promise.resolve(null);
  await G.keyra('prenta()'); assert.deepStrictEqual(G.kollud, ['gamlaPrenta']);
  // nýja leiðin: prentað er skjalið í nýja útlitinu; myndirnar halda slóðum sínum (prentun þarf ekki data:)
  G = gluggi(); G.setja(EFNI); let fekk = null;
  G.window.SkjalasnidHlada = () => Promise.resolve(Object.assign({}, G.S, { prenta: html => { fekk = html; return Promise.resolve(true); } }));
  await G.keyra('prenta()');
  assert.deepStrictEqual(G.kollud, []);
  assert.ok(fekk.includes('class="sida') && fekk.includes('<img src="http://skjal.test/prof/h1.png"') && fekk.includes('Grunnteikning – 1. hæð'));
  // prentun kastar (t.d. efnið kemst ekki á blað): gamla leiðin + skráð
  G = gluggi(); G.setja(EFNI); G.window.SkjalasnidHlada = () => Promise.resolve(Object.assign({}, G.S, { prenta: () => Promise.reject(new Error('Efnið kemst ekki á blaðið')) }));
  await G.keyra('prenta()');
  assert.deepStrictEqual(G.kollud, ['gamlaPrenta']);
  assert.ok(G.vidvaranir.some(v => v.includes('skjalasnid_smidi_brast') && v.includes('Rýmingaráætlun') && v.includes('Efnið kemst ekki á blaðið')), G.vidvaranir.join(' | '));
  // mynd sem svarar ekki stöðvar ekki prentun: hún fer með slóð sinni
  G = gluggi(); G.setja(Object.assign({}, EFNI, { teikn: [{ title: 'Þriðja', img: 'http://skjal.test/prof/brotin.png' }] })); fekk = null;
  G.window.SkjalasnidHlada = () => Promise.resolve(Object.assign({}, G.S, { prenta: html => { fekk = html; return Promise.resolve(true); } }));
  await G.keyra('prenta()');
  assert.ok(fekk && fekk.includes('<img src="http://skjal.test/prof/brotin.png"') && !fekk.includes('mynd náðist ekki'));
});
