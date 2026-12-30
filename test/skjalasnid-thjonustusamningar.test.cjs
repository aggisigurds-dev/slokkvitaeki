// Samningur um slökkvitækjaþjónustu / brunakerfisþjónustu (550) í nýja skjalasniðinu (604) — 30.12.2026.
// Agnar: „fyndu kanski öll skjöl, skjalagerð í kerfinu og samræmdu útlitið á þeim öllum" · „megi bara keyra í gegn að setja þetta á allt".
// Keyrsla: node --test test/skjalasnid-thjonustusamningar.test.cjs. Öll nöfn, kennitölur, netföng og upphæðir eru tilbúin; ekkert fer á netið né í grunn.
//
// Það sem prófin verja:
//   1. ORÐIN eru þau sömu og áður, í báðum tegundum (slk, brk): hver textabútur gamla skjalsins stendur í því nýja.
//   2. Valfrjálsa „2. gr. Skoðun og verð" og númer greinanna á eftir; þrjú snið Sérákvæða (frjáls texti, kjarakassar, verðskrá → Viðauki 1 á sér síðu).
//   3. Geymd undirskrift starfsmannsins: sama uppfletting og áður (UttektUndirritun.fyrir), aðeins sem data:-mynd.
//   4. PDF í pósti (SV-07): nýja útlitið um Skjalasnid.pdf; bregðist það fer samningurinn út í gamla útlitinu og atvikið er skráð.
//   5. Skilagildin: html() er HTML-strengur, viðhengið er { filename, content: base64 } eins og áður.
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
const s550 = les('js/patches/550-thjonustusamningar.js');

const BREF = { company_name: 'Prófverktaki ehf', address1: 'Verkgata 2', address2: '000 Prófbæ', phone: '555 0000', email: 'verk@example.is', kennitala: '111111-1119' };
const grp = n => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const MYND = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

// Gluggi með því sem skrárnar þurfa. window === hnattræna svæðið: skrárnar nota bæði window.X og ber nöfn (ReceiptSender, CompanyReportEmail).
function gluggi(o) {
  o = o || {};
  const hnutur = () => ({ style: {}, appendChild() {}, setAttribute() {}, remove() {} });
  const document = { getElementById: () => null, createElement: hnutur, addEventListener() {}, head: hnutur(), documentElement: { dataset: {}, appendChild() {} }, body: { classList: { contains: () => false }, appendChild() {} } };
  const G = { vandamal: [], skrad: {}, prentad: [], gamaltPdf: [], nyttPdf: [], postur: [], vistad: [] };
  const ctx = { document, console: { log() {}, warn() {}, error() {} }, setTimeout: () => 0, clearTimeout() {}, Promise, Date, URL, Blob, atob, btoa };
  ctx.window = ctx; ctx.addEventListener = () => {}; ctx.location = { origin: 'https://example.is' };
  ctx.logProblem = (k, t) => G.vandamal.push(k + ': ' + t);
  ctx.AppSettings = { path: l => (o.stillingar || {})[l] };
  ctx.UttektUndirritun = { fyrir: n => (o.undirskriftir || { 'Anna Prófdóttir': MYND })[n] || '' };
  // póstglugginn: teiknar viðhengið eins og 254 gerir þegar ýtt er á Senda, en sendir ekkert (skilar false)
  ctx.ReceiptSender = { compose: async x => { const v = await x.attachmentChoices[0].build(); G.postur.push({ kodi: x.kodi, to: x.to, subject: x.subject, vidhengi: v }); return false; } };
  ctx.CompanyReportEmail = { htmlToPdfBase64: async (html, skra) => { G.gamaltPdf.push({ html, skra }); return 'R0FNQUxU'; } };
  ctx.TilbodHub = { render() {}, skra: (teg, x) => { G.skrad[teg] = x; }, vf: {
    theme: () => ({ dark: '#101010', primary: '#202020', tint: '#f0f0f0' }), branding: () => BREF, grp, fmtKr: n => grp(n) + ' kr', VSK: 0.24, todayISO: () => '2026-12-30',
    skjalNafn: h => h.filter(Boolean).map(s => String(s).replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim()).filter(Boolean).join(' - '),
    // sama lögun og docShell í 201: titill, efnið og prenthnappurinn (no-print) sem er tekinn út fyrir PDF
    docShell: (merki, dags, kunni, inner, heiti) => '<!DOCTYPE html><html lang="is"><head><title>' + heiti + '</title></head><body><div class="sheet"><div class="sheet-body">' + inner + '<div class="no-print"><button>Prenta / vista PDF</button></div></div></div></body></html>',
    printDoc: t => G.prentad.push(t), toast() {}, getHub: () => [], saveHub: async a => { G.vistad.push(a); return true; }, modal: () => ({ ov: null, close() {} }), footBtns: '' } };
  vm.createContext(ctx);
  if (!o.an602) vm.runInContext(s602, ctx);
  if (!o.an604) vm.runInContext(s604, ctx);
  vm.runInContext(s550, ctx);
  if (o.pdf && ctx.Skjalasnid) ctx.Skjalasnid.pdf = async html => { G.nyttPdf.push(html); return o.pdf(html); };
  G.window = ctx; G.T = ctx.ThjSamningur; return G;
}
const G = gluggi(), T = G.T;
const GAMALT = gluggi({ stillingar: { skjalasnid: { gamalt: true } } }).T;

const af = h => h.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const hreinsa = h => h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<title[\s\S]*?<\/title>/g, '').replace(/<div class="no-print"[\s\S]*?<\/div>/g, '');
const an = h => af(hreinsa(h).replace(/data:[^"')]+/g, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const butar = h => hreinsa(h).split(/<[^>]+>/).map(x => af(x).replace(/\s+/g, ' ').trim()).filter(Boolean);
const sidur = h => hreinsa(h).split('<div class="sida"').slice(1);
const hrein = x => JSON.parse(JSON.stringify(x));
// Hakið í gamla skjalinu var stafurinn „✓"; í nýja er það teiknað merki sniðsins (svg), svo stafurinn sjálfur er ekki texti lengur.
const UNDANSKILID = new Set(['✓']);
const samaEfni = (f, merki) => {
  const nytt = an(T.html(f)), gamalt = butar(GAMALT.html(f)).filter(b => !UNDANSKILID.has(b));
  assert.ok(gamalt.length > 20, 'gamla skjalið var lesið');
  for (const b of gamalt) assert.ok(nytt.includes(b), (merki || '') + ' vantar í nýja skjalið: „' + b + '“');
};

const form = v => Object.assign({
  id: 'Kslk-7-x', type: 'slksamn', kind: 'slk', fid: 7, date: '2026-12-30',
  customer: { nafn: 'Dæmi & synir ehf.', kennitala: '000000-0000', heimilisfang: 'Prófgata 1, 000 Prófbær', netfang: 'daemi@example.is', tengilidur: 'Jón Prófsson', fnr: 'F0000000', undirritar: 'Jón Prófsson' },
  verktaki: { nafn: 'Brunahólf Slökkvitæki ehf.', kennitala: '111111-1119', heimilisfang: 'Verkgata 2, 000 Prófbæ', undirritar: 'Anna Prófdóttir' },
  umfang: '', stadur: 'Prófgata 1, 000 Prófbær', hok: { slokkvitaeki: true, reykskynjarar: true, brunaslongur: true }, annad: 'Eldvarnateppi í eldhúsi',
  an_2gr: false, tidni: 'Árlega', manudur: 5, verd: 45000,
  gildir_fra: '2027-01', gildir_til: '2027-12', uppsogn: 'tveggja mánaða', serakvaedi: 'Þjónusta er veitt á virkum dögum.\nÚtkall utan dagvinnu er rukkað sérstaklega.\n(Heimild: innri tilvísun 12.)',
  stadur_undir: 'Prófbæ', undirritadur: false, undirritad_dags: ''
}, v || {});
// Sérákvæði á verðskrárformi (lesaVerdskra): prentast sem samantekt í samningnum og Viðauki 1 á sér síðu
const VERDSKRA = [
  'Verð — skv. samþykktum kjörum Dæmis og sona (staðfest 01.12.2026), af gildandi verðskrá:', '',
  'Fastir liðir (enginn afsláttur):', '• Akstur — 3.500 kr', '• Skýrslugerð og vottun — 3.400 kr', '',
  'Yfirferð (20% afsláttur):', '• CO2 2 kg — 2.616 kr', '• Duft 6 kg ABC — 2.710 kr', '• Léttvatn 6 L — 2.520 kr', '',
  'Hleðsla (25% afsláttur):', '• Duft 6 kg ABC — 5.087 kr', '• Léttvatn 9 L — 5.716 kr', '',
  'Brunaslöngur, yfirferð (35% afsláttur) — 2.825 kr', 'Ný tæki — 20% afsláttur af listaverði', '',
  'Verð án vsk. Greiðslufrestur 22 dagar.', '(Heimild: innri tilvísun 12.)'
].join('\n');
// Þétta sniðið (lesaKjor): fastir liðir, kjarakassar, tímavinna og verðlínur
const KJOR = ['Verð — skv. samþykktum kjörum Dæmis og sona, af gildandi verðskrá:', 'Yfirferð: 20% afsláttur', 'Hleðsla: 25% afsláttur', 'Ný tæki: 15% afsláttur af listaverði',
  'Slöngur: enginn afsláttur', 'Fastir liðir (enginn afsláttur): Akstur 3.500 kr, Uppsetning 2.350 kr',
  'Brunakerfi: tímavinna utan afsláttar — dagvinna 14.900 kr, yfirvinna 22.350 kr, akstur 5.900 kr', 'Ársskoðun stigleiðslu | fast verð | 45.000 kr', 'Brunaslöngur, yfirferð | 10% afsláttur | 4.500 kr',
  'Verð án vsk nema annað sé tekið fram.', '(Heimild: innri tilvísun 12.)'].join('\n');

test('skjalið er í sniðinu þegar það er virkt: heilt skjal sem stillir sig sjálft, titill og dagsetning eins og áður', () => {
  const h = T.html(form());
  assert.strictEqual(typeof h, 'string');
  assert.match(h, /^<!DOCTYPE html><html lang="is">/);
  assert.ok(h.includes('<div class="sida"') && !h.includes('class="sheet"'));
  assert.strictEqual((h.match(/<script>/g) || []).length, 1, 'ein skrifta: snida, sem fylgir skjalinu');
  assert.match(h, /<title>Samningur um slökkvitækjaþjónustu - Dæmi &amp; synir ehf\.<\/title>/, 'skráarnafnið kemur úr titlinum eins og áður');
  assert.match(h, /<div class="pi" data-d="30\.12\.2026">30\.12\.2026<\/div>/);
  assert.ok(h.includes('<div class="eb">Þjónustusamningur</div><h1>Samningur um slökkvitækjaþjónustu</h1>'));
  assert.ok(T.html(form({ kind: 'brk' })).includes('<h1>Samningur um brunakerfisþjónustu</h1>'));
  assert.ok(!/<img[^>]+src="https?:/.test(h), 'engin mynd er sótt af netinu (PDF-teiknarinn sækir ekkert)');
  assert.ok(!/[\u{1F300}-\u{1FAFF}\u2700-\u27BF]/u.test(an(h)), 'engin tákn (emoji) í skjalatexta');
  assert.ok(!h.includes('Prenta / vista PDF'), 'enginn prenthnappur inni í skjalinu');
});

test('orðin eru þau sömu og áður: hver textabútur gamla skjalsins stendur í því nýja, í báðum tegundum og öllum sniðum sérákvæða', () => {
  samaEfni(form(), 'slk');
  samaEfni(form({ kind: 'brk', type: 'brksamn', verktaki: { nafn: 'Prófverktaki ehf', kennitala: '111111-1119', heimilisfang: '', undirritar: '' }, hok: { brunavidvorun: true }, annad: '', stadur: '' }), 'brk');
  samaEfni(form({ an_2gr: true, serakvaedi: KJOR }), 'kjör');
  samaEfni(form({ an_2gr: true, serakvaedi: VERDSKRA }), 'verðskrá');
  samaEfni(form({ serakvaedi: VERDSKRA, undirritadur: true, undirritad_dags: '2027-01-04' }), 'verðskrá með 2. gr.');
  samaEfni(form({ serakvaedi: '', verd: null, tidni: '', manudur: 0, gildir_fra: '', gildir_til: '', uppsogn: '', customer: { nafn: '', kennitala: '', heimilisfang: '' }, verktaki: { nafn: '', kennitala: '' }, stadur_undir: '' }), 'ófyllt');
});

test('upptalið (slk): aðilar, umfang, hök, skoðun og verð, gildistími, uppsögn, sérákvæði og undirritun', () => {
  const h = T.html(form()), t = an(h);
  for (const x of [
    'Verktaki', 'Brunahólf Slökkvitæki ehf.', 'kt. 111111-1119', 'Verkgata 2, 000 Prófbæ',
    'Verkkaupi', 'Dæmi & synir ehf.', 'kt. 000000-0000', 'Prófgata 1, 000 Prófbær', 'daemi@example.is', 'Tengiliður: Jón Prófsson', 'Fnr. F0000000',
    '1. gr. Umfang',
    'Brunahólf Slökkvitæki ehf. og Dæmi & synir ehf. gera með sér þjónustusamning þess efnis að verktaki annist reglubundna þjónustu, eftirlit og viðhald á þeim brunavarna- og öryggisbúnaði sem samningur þessi tekur til. Þjónustustaður: Prófgata 1, 000 Prófbær .',
    'Umsjón með:', 'Handslökkvitæki', 'Reykskynjarar', 'Brunaslöngur', 'Brunaviðvörunarkerfi', 'Slökkvikerfi', 'Stigleiðslur', 'Úðakerfi', 'Neyðarlýsing', 'Brunakerfi / reyklúgur', 'Útljós / leiðamerkingar', 'Eldvarnaeftirlit',
    'Annað: Eldvarnateppi í eldhúsi',
    '2. gr. Skoðun og verð', 'Tíðni þjónustu', 'Árlega', 'Skoðunarmánuður', 'maí', 'Árlegt verð án vsk', '45.000 kr', 'Árlegt verð með 24% vsk', '55.800 kr',
    '3. gr. Gildistími samnings og uppsögn',
    'Gildistími samnings: frá janúar 2027 til og með desember 2027 . Samningi þessum skal segja upp með minnst tveggja mánaða fyrirvara á netfangið slokkvitaeki@brunaholf.is eða í síma 555 0000.',
    '4. gr. Sérákvæði', 'Þjónusta er veitt á virkum dögum.', 'Útkall utan dagvinnu er rukkað sérstaklega.',
    'Prófbæ, 30.12.2026', 'F.h. Brunahólf Slökkvitæki ehf.', 'Anna Prófdóttir', 'F.h. Dæmi & synir ehf.', 'Jón Prófsson',
    'Staðfest undirritun með tölvupósti (slokkvitaeki@brunaholf.is)', 'Við leggjum áherslu á persónulega og vandaða þjónustu.'
  ]) assert.ok(t.includes(x), 'vantar: ' + x);
  assert.ok(!t.includes('Heimild'), 'innri „(Heimild: …)" prentast aldrei á samning til viðskiptavinar');
  // hökin: þrjú hökuð með merki sniðsins, átta auðir reitir; ekkert er fellt út
  const hok = h.slice(h.indexOf('Umsjón með:'), h.indexOf('Annað: '));
  assert.strictEqual((hok.match(/<svg class="hak"/g) || []).length, 3); assert.strictEqual((hok.match(/<i><\/i>/g) || []).length, 8);
  assert.ok(/<svg class="hak"[^>]*>(?:(?!<\/div>)[\s\S])*Handslökkvitæki/.test(hok) && /<i><\/i>Stigleiðslur/.test(hok));
  // óstaðfest: auður reitur við „Staðfest undirritun"; staðfest: hak og dagsetning
  assert.ok(/<div class="st"><i><\/i>/.test(h));
  const st = T.html(form({ undirritadur: true, undirritad_dags: '2027-01-04' }));
  assert.ok(/<div class="st"><svg class="hak"/.test(st)); assert.ok(an(st).includes('Staðfest undirritun með tölvupósti (slokkvitaeki@brunaholf.is) · 04.01.2027'));
});

test('brunakerfissamningur (brk): sjálfgefið umfang og verktaki tegundarinnar', () => {
  const t = an(T.html(form({ kind: 'brk', type: 'brksamn', verktaki: { nafn: '', kennitala: '111111-1119' }, stadur: '' })));
  assert.ok(t.includes('Slökkvitæki ehf og Dæmi & synir ehf. gera með sér þjónustusamning þess efnis að verktaki muni sjá um árlega þjónustu á brunaviðvörunarkerfum og tengdum búnaði.'), t.slice(0, 600));
  assert.ok(!t.includes('Þjónustustaður'), 'enginn þjónustustaður skráður → engin setning');
});

test('„2. gr. Skoðun og verð" er valfrjáls: án hennar færast greinarnar upp um eitt númer', () => {
  const med = T.html(form()), an2 = T.html(form({ an_2gr: true }));
  const greinar = h => [...h.matchAll(/<i>(\d)\. gr\.<\/i> <h2>([^<]+)<\/h2>/g)].map(m => m[1] + ' ' + m[2]);
  assert.deepStrictEqual(greinar(med), ['1 Umfang', '2 Skoðun og verð', '3 Gildistími samnings og uppsögn', '4 Sérákvæði']);
  assert.deepStrictEqual(greinar(an2), ['1 Umfang', '2 Gildistími samnings og uppsögn', '3 Sérákvæði']);
  assert.ok(!an(an2).includes('Árlegt verð'), 'verðið er ekki hluti samningsins án 2. gr.');
  // verð vantar: „kr." og auð lína, og línan með vsk prentast ekki (eins og áður)
  const tomt = T.html(form({ verd: null, tidni: '', manudur: 0 })), tt = an(tomt);
  assert.ok(tomt.includes('kr. <span class="autt"')); assert.ok(!tt.includes('Árlegt verð með 24% vsk'));
  assert.deepStrictEqual(greinar(T.html(form({ serakvaedi: '' }))), ['1 Umfang', '2 Skoðun og verð', '3 Gildistími samnings og uppsögn'], 'engin sérákvæði → engin grein');
});

test('sérákvæði á kjarasniði: fastir liðir, kjarakassar, tímavinna, verðlínur og skilmálar, öll verð óbreytt', () => {
  const h = T.html(form({ an_2gr: true, serakvaedi: KJOR })), t = an(h);
  for (const x of ['3. gr. Sérákvæði og verðskrá', 'Verð — skv. samþykktum kjörum Dæmis og sona, af gildandi verðskrá.', 'Fastir liðir', 'enginn afsláttur', 'Akstur', '3.500 kr.', 'Uppsetning', '2.350 kr.',
    'Yfirferð', '20%', 'Hleðsla', '25%', 'Ný tæki', '15%', 'afsláttur af listaverði', 'Slöngur',
    'Brunakerfi', 'Dagvinna 14.900 kr · Yfirvinna 22.350 kr · Akstur 5.900 kr', 'tímavinna, ekki í afsláttarhópi',
    'Ársskoðun stigleiðslu', 'fast verð', '45.000 kr.', 'Brunaslöngur, yfirferð', '10% afsláttur', '4.500 kr.', 'Verð án vsk nema annað sé tekið fram.'
  ]) assert.ok(t.includes(x), 'vantar: ' + x);
  assert.strictEqual(sidur(h).length, 1, 'kjarasniðið er á samningnum sjálfum, enginn viðauki');
  assert.ok(!t.includes('Viðauki'));
  // verðlínurnar eru tafla beint í kortinu: snida (604) skiptir henni á línumörkum ef hún nær ekki á síðuna
  assert.match(h, /<\/div><table class="tf [^"]*"><tbody><tr>/);
});

test('sérákvæði á verðskrárformi: samantekt á kjörum í samningnum og Viðauki 1 · Verðskrá á sér síðu', () => {
  const f = form({ an_2gr: true, serakvaedi: VERDSKRA }), h = T.html(f), s = sidur(h);
  assert.strictEqual(s.length, 2, 'samningur + viðauki');
  const a = an(s[0]), b = an(s[1]);
  for (const x of ['3. gr. Verð og kjör', 'Verð — skv. samþykktum kjörum Dæmis og sona (staðfest 01.12.2026), af gildandi verðskrá.',
    'Fastir liðir · enginn afsláttur', 'Yfirferð −20%', 'Hleðsla −25%', 'Brunaslöngur, yfirferð −35%', 'Ný tæki −20%',
    'Verð einstakra tækja og þjónustuliða er í Viðauka 1 á síðu 2 og er hluti af samningnum. Verð án vsk. Greiðslufrestur 22 dagar.',
    'F.h. Brunahólf Slökkvitæki ehf.', 'Við leggjum áherslu á persónulega og vandaða þjónustu.']) assert.ok(a.includes(x), 'síða 1 vantar: ' + x);
  assert.ok(!a.includes('2.616'), 'tækjaverðin eru í viðaukanum, ekki í samningnum sjálfum');
  for (const x of ['Viðauki 1 · Verðskrá', 'Dæmi & synir ehf.', 'Verð — skv. samþykktum kjörum Dæmis og sona (staðfest 01.12.2026), af gildandi verðskrá.',
    'Fastir liðir', 'enginn afsláttur', 'Akstur', '3.500 kr.', 'Skýrslugerð og vottun', '3.400 kr.',
    'Yfirferð', '20% afsláttur', 'CO2 2 kg', '2.616 kr.', 'Duft 6 kg ABC', '2.710 kr.', 'Léttvatn 6 L', '2.520 kr.',
    'Hleðsla', '25% afsláttur', '5.087 kr.', 'Léttvatn 9 L', '5.716 kr.',
    'Brunaslöngur, yfirferð', '35% afsláttur', '2.825 kr.', 'Ný tæki', '20% afsláttur af listaverði', 'Verð án vsk. Greiðslufrestur 22 dagar.',
    'Viðauki 1 með samningur um slökkvitækjaþjónustu milli Brunahólf Slökkvitæki ehf. og Dæmi & synir ehf. · 30.12.2026']) assert.ok(b.includes(x), 'viðauki vantar: ' + x);
  assert.ok(!b.includes('F.h.'), 'undirritunin er á samningnum, ekki á viðaukanum');
  assert.ok(!an(h).includes('Heimild'));
  // öll verð textans standa í skjalinu, ekkert er fundið upp og ekkert fellur út
  for (const v of VERDSKRA.match(/\d\.\d{3} kr/g)) assert.ok(b.includes(v + '.'), 'verð vantar í viðauka: ' + v);
  // verðtöflurnar eru töflur beint í kortum: löng verðskrá skiptist á línumörkum milli síðna (snida í 604)
  assert.ok((s[1].match(/<table class="tf/g) || []).length >= 3);
});

test('löng sérákvæði skiptast í fleiri kort og löng verðskrá er óklippt: enginn texti tapast', () => {
  const langt = Array.from({ length: 70 }, (_, i) => 'Ákvæði ' + (i + 1) + ': verktaki yfirfer búnað á hverri hæð, skráir niðurstöðu, merkir tæki og sendir verkkaupa skýrslu innan fimm virkra daga frá skoðun.').join('\n');
  const h = T.html(form({ serakvaedi: langt })), eitt = x => x.replace(/\s+/g, ' ').trim();
  const kort = h.split('<div class="kort">').slice(1).filter(k => /<i>4\. gr\.<\/i> <h2>Sérákvæði(, framhald)?<\/h2>/.test(k)).map(k => an(k.split('<div class="un')[0]).replace(/^4\. gr\. Sérákvæði(, framhald)? ?/, ''));
  assert.ok(kort.length >= 4, 'greinin varð að fleiri kortum: ' + kort.length);
  assert.strictEqual(kort.join(' '), eitt(langt), 'sami texti, orð fyrir orð');
  assert.ok(Math.max(...kort.map(k => k.length)) < 2600, 'ekkert kort er lengra en um þriðjungur síðu');
  // 120 verðlínur í einum hópi: allar í skjalinu
  const linur = Array.from({ length: 120 }, (_, i) => '• Tæki nr. ' + (i + 1) + ' — ' + (2 + (i % 7)) + '.' + String(100 + i).slice(-3) + ' kr');
  const vs = an(T.html(form({ serakvaedi: ['Verð — skv. samþykktum kjörum:', 'Fastir liðir (enginn afsláttur):', '• Akstur — 3.500 kr', 'Yfirferð (20% afsláttur):'].concat(linur).join('\n') })));
  for (let i = 0; i < 120; i += 7) assert.ok(vs.includes('Tæki nr. ' + (i + 1) + ' ' + (2 + (i % 7)) + '.' + String(100 + i).slice(-3) + ' kr.'), 'vantar línu ' + (i + 1));
});

// Símaforskoðun: snida (604) raðar á síðuna og setur SVO body.zoom á skjá undir 780 px. Þá námundast 1 px rammar upp í heilan skjápunkt og efnið
// hækkar. Mælt í raunverulegum vafra 30.12.2026 (358 px, 37 verðlínur á síðu): 25 px umfram og neðsta verðlínan hvarf undir fótinn.
test('símaforskoðun: verðlínur eru teiknaðar með skugga í stað ramma á mjóum skjá, og aðeins þar', () => {
  const h = T.html(form({ serakvaedi: VERDSKRA }));
  const m = /@media screen and \(max-width:779px\)\{((?:[^{}]*\{[^{}]*\})+)\}/.exec(h);
  assert.ok(m, 'reglan gildir aðeins á skjá undir 780 px: prentun og PDF (794 px rammi) nota óbreyttar reglur sniðsins');
  assert.match(m[1], /\.tf td\{border-bottom:0;padding-bottom:calc\(4\.6px \+ 3\.4px\*var\(--k\)\);box-shadow:inset 0 -1px 0 #e3ebf6\}/, 'sama hæð (1 px rammi verður 1 px fylling) og sama lína');
  assert.match(m[1], /\.tf tbody tr:last-child td\{padding-bottom:calc\(3\.6px \+ 3\.4px\*var\(--k\)\);box-shadow:none\}/, 'síðasta línan er án línu eins og í sniðinu');
  // 10 px: mælt 30.12.2026 á þéttustu síðunni (358 px) stóð neðri brún línunnar 1,6 skjápunkta undir fætinum með 4 px, 1 punkt ofan við hann með 10 px.
  assert.match(m[1], /main>\.at\{padding-bottom:10px\}/, 'neðanmálslínan fær borð svo hún fari ekki undir fótinn');
  const utan = h.replace(m[0], '');
  assert.ok(!utan.includes('.tf td{border-bottom:0') && utan.includes('.tf td{padding:calc(3.6px + 3.4px*var(--k)) 16px;border-bottom:1px solid #e3ebf6'), 'utan mjóa skjásins er línan rammi sniðsins, óbreyttur');
});

test('geymd undirskrift starfsmannsins: sama uppfletting og áður, aðeins data:-mynd, aðeins hjá verktaka', () => {
  const h = T.html(form());
  assert.ok(h.includes('<div class="us"><img src="' + MYND + '" alt="Undirskrift">'), 'myndin stendur á undirskriftarlínu verktaka');
  assert.strictEqual((h.match(/alt="Undirskrift"/g) || []).length, 1, 'verkkaupi skrifar sjálfur undir');
  assert.ok(!T.html(form({ verktaki: { nafn: 'Prófverktaki ehf', kennitala: '111111-1119', undirritar: 'Óþekktur Prófsson' } })).includes('alt="Undirskrift"'), 'engin mynd geymd → engin mynd');
  const net = gluggi({ undirskriftir: { 'Anna Prófdóttir': 'https://example.is/undirskrift.png' } }).T.html(form());
  assert.ok(!net.includes('alt="Undirskrift"') && !net.includes('example.is/undirskrift'), 'slóð á netinu er ekki teiknuð: PDF-teiknarinn sækir ekkert');
  assert.match(s550, /UttektUndirritun\.fyrir\(n\)/, 'uppflettingin er sú sama og áður');
});

test('PDF í pósti: nýja útlitið fer um Skjalasnid.pdf og viðhengið er { filename, content } eins og áður', async () => {
  const A = gluggi({ pdf: () => 'TllUVA==' });
  await A.T.adstod.senda(form());
  assert.strictEqual(A.postur.length, 1); assert.strictEqual(A.postur[0].kodi, 'SV-07');
  assert.deepStrictEqual(hrein(A.postur[0].vidhengi), { filename: 'Samningur um slökkvitækjaþjónustu - Dæmi & synir ehf..pdf', content: 'TllUVA==' });
  assert.strictEqual(A.nyttPdf.length, 1); assert.ok(A.nyttPdf[0].includes('<div class="sida"') && an(A.nyttPdf[0]).includes('1. gr. Umfang'));
  assert.strictEqual(A.gamaltPdf.length, 0, 'gamli teiknarinn er ekki ræstur þegar sá nýi tekst');
  assert.strictEqual(A.vandamal.length, 0); assert.strictEqual(A.vistad.length, 0, 'ekkert er vistað þegar ekki er sent');
});

test('PDF í pósti, varaleiðin í þremur tilvikum: án sniðsins, með neyðarrofanum og þegar teikningin bregst', async () => {
  const gamalt = (X, merki) => {
    assert.strictEqual(X.gamaltPdf.length, 1, merki + ': gamli teiknarinn (html2pdf í 176) tók við');
    assert.ok(X.gamaltPdf[0].html.includes('class="sheet"') && !X.gamaltPdf[0].html.includes('class="sida"'), merki + ': gamla útlitið');
    assert.ok(!X.gamaltPdf[0].html.includes('no-print'), merki + ': prenthnappurinn er tekinn út eins og áður');
    assert.strictEqual(X.gamaltPdf[0].skra, 'Samningur um slökkvitækjaþjónustu - Dæmi & synir ehf..pdf');
    assert.deepStrictEqual(hrein(X.postur[0].vidhengi), { filename: 'Samningur um slökkvitækjaþjónustu - Dæmi & synir ehf..pdf', content: 'R0FNQUxU' }, merki + ': samningurinn fer samt út');
  };
  const a = gluggi({ an604: true }); await a.T.adstod.senda(form()); gamalt(a, 'án 604'); assert.strictEqual(a.vandamal.length, 0);
  const b = gluggi({ stillingar: { skjalasnid: { gamalt: true } }, pdf: () => 'TllUVA==' }); await b.T.adstod.senda(form()); gamalt(b, 'neyðarrofi'); assert.strictEqual(b.nyttPdf.length, 0); assert.strictEqual(b.vandamal.length, 0);
  const c = gluggi({ pdf: () => { throw new Error('Skjalið teiknaðist autt. (próf)'); } }); await c.T.adstod.senda(form()); gamalt(c, 'teikning brást');
  assert.strictEqual(c.nyttPdf.length, 1, 'nýja leiðin var reynd fyrst');
  assert.deepStrictEqual(hrein(c.vandamal), ['skjalasnid_pdf_brast: þjónustusamningur Kslk-7-x: Skjalið teiknaðist autt. (próf)']);
  const d = gluggi({ pdf: () => { throw new Error('x'.repeat(400)); } }); await d.T.adstod.senda(form());
  assert.ok(d.vandamal[0].length <= 'skjalasnid_pdf_brast: þjónustusamningur Kslk-7-x: '.length + 160, 'villutextinn er mest 160 stafir');
});

test('Heildarsamningurinn (602) sendir áfram sitt eigið PDF um sama póstglugga: sú leið er óbreytt', async () => {
  const A = gluggi({ pdf: () => 'TllUVA==' });
  await A.T.adstod.senda(form(), { heiti: 'Samningur um brunavarnaþjónustu', skra: 'Heild.pdf', til: 'daemi@example.is', pdf: async () => 'NjAy' });
  assert.deepStrictEqual(hrein(A.postur[0].vidhengi), { filename: 'Heild.pdf', content: 'NjAy' });
  assert.strictEqual(A.nyttPdf.length + A.gamaltPdf.length, 0);
});

test('varaleið skjalsins sjálfs og kallarar: án sniðsins, með neyðarrofanum eða ef smiðurinn bregst kemur gamla útlitið', () => {
  const gamalt = h => { assert.ok(h.includes('class="sheet"') && !h.includes('class="sida"')); assert.ok(an(h).includes('Umsjón með:')); };
  gamalt(gluggi({ an604: true }).T.html(form())); gamalt(gluggi({ an602: true }).T.html(form())); gamalt(GAMALT.html(form()));
  const B = gluggi(); B.window.Skjalasnid.sida = () => { throw new Error('prófvilla í sniði'); };
  gamalt(B.T.html(form()));
  assert.deepStrictEqual(hrein(B.vandamal), ['skjalasnid_smidi_brast: þjónustusamningur Kslk-7-x: prófvilla í sniði']);
  // sama fall er skráð fyrir báðar tegundir í Tilboð & samningar (prentun vistaðs forms og afritið í 579 kalla á það)
  assert.strictEqual(G.skrad.slksamn.html, T.html); assert.strictEqual(G.skrad.brksamn.html, T.html);
  assert.match(s550, /g\('_th-print'\)\.onclick = \(\) => h\.printDoc\(html\(smida\(\)\)\)/, 'prentun formsins fer áfram um printDoc með HTML-streng');
  const C = gluggi(); C.window.TilbodHub = null;
  assert.strictEqual(C.T.html(form()), '', 'án Tilboð & samningar er skjalið tómur strengur eins og áður');
  assert.match(s550, /function gamlaHtml\(o\) \{/, 'gamli smiðurinn stendur óbreyttur sem varaleið');
});
