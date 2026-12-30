// Sprinkler-samningurinn (503) í nýja skjalasniðinu (604) — 30.12.2026.
// Agnar: „fyndu kanski öll skjöl, skjalagerð í kerfinu og samræmdu útlitið á þeim öllum" · „megi bara keyra í gegn að setja þetta á allt".
// Keyrsla: node --test test/skjalasnid-sprinklersamningur.test.cjs. Öll nöfn, kennitölur og upphæðir eru tilbúin; ekkert fer á netið né í grunn.
//
// Það sem prófin verja:
//   1. ORÐIN eru þau sömu og áður: hver textabútur gamla skjalsins stendur í því nýja (greinar, þóknun, vísitala, uppsagnarfrestur).
//   2. Valfrjálsu línurnar („Starfsleyfi HMS nr.", vísitala, akstur, 5. gr.) prentast aðeins þegar þær prentuðust áður; tómur reitur er auð lína.
//   3. Löng grein skiptist í fleiri kort (snida í 604 færir heil kort en skiptir ekki korti) og enginn texti tapast.
//   4. Varaleiðin: án sniðsins, með neyðarrofanum eða ef nýi smiðurinn bregst kemur gamla útlitið. Prentun stöðvast aldrei á útlitinu.
//   5. Skilagildið er HTML-strengur eins og áður (printDoc í 201, afritið í 579 og listinn í Tilboð & samningar taka við honum).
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
const s503 = les('js/patches/503-sprinkler-samningur.js');

const BREF = { company_name: 'Prófverktaki ehf', address1: 'Verkgata 2', address2: '000 Prófbæ', phone: '555 0000', email: 'verk@example.is', kennitala: '111111-1119' };
const grp = n => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

// Gluggi með því sem skrárnar þurfa. window === hnattræna svæðið: skrárnar nota bæði window.X og ber nöfn.
function gluggi(o) {
  o = o || {};
  const hnutur = () => ({ style: {}, appendChild() {}, setAttribute() {}, remove() {} });
  const document = { getElementById: () => null, createElement: hnutur, addEventListener() {}, head: hnutur(), documentElement: { dataset: {}, appendChild() {} }, body: { classList: { contains: () => false }, appendChild() {} } };
  const vandamal = [], skrad = {}, prentad = [];
  const ctx = { document, console: { log() {}, warn() {}, error() {} }, setTimeout: () => 0, clearTimeout() {}, Promise, Date, URL, Blob, atob, btoa };
  ctx.window = ctx; ctx.addEventListener = () => {}; ctx.location = { origin: 'https://example.is' };
  ctx.logProblem = (k, t) => vandamal.push(k + ': ' + t);
  ctx.AppSettings = { path: l => (o.stillingar || {})[l] };
  ctx.TilbodHub = { render() {}, skra: (teg, x) => { skrad[teg] = x; }, vf: {
    theme: () => ({ dark: '#101010', primary: '#202020', tint: '#f0f0f0' }), branding: () => BREF, grp, fmtKr: n => grp(n) + ' kr', VSK: 0.24, todayISO: () => '2026-12-30',
    skjalNafn: h => h.filter(Boolean).map(s => String(s).replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim()).filter(Boolean).join(' - '),
    // sama lögun og docShell í 201: titill skjalsins, merki, dagsetning, efnið og prenthnappurinn (no-print)
    docShell: (merki, dags, kunni, inner, heiti) => '<!DOCTYPE html><html lang="is"><head><title>' + heiti + '</title></head><body><div class="sheet"><div class="sheet-body">' + inner + '<div class="no-print"><button>Prenta / vista PDF</button></div></div></div></body></html>',
    printDoc: t => prentad.push(t), toast() {}, getHub: () => [], saveHub: async () => true, modal: () => ({ ov: null, close() {} }), footBtns: '' } };
  vm.createContext(ctx);
  if (!o.an602) vm.runInContext(s602, ctx);
  if (!o.an604) vm.runInContext(s604, ctx);
  vm.runInContext(s503, ctx);
  return { window: ctx, vandamal, skrad, prentad };
}
const G = gluggi(), SP = G.window.SprinklerSamningur;
const GAMALT = gluggi({ stillingar: { skjalasnid: { gamalt: true } } }).window.SprinklerSamningur;

const af = h => h.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
// sýnilegur texti skjalsins: án stíla, skrifta og mynda
const an = h => af(h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<title[\s\S]*?<\/title>/g, '').replace(/data:[^"')]+/g, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
// textabútar (textahnútar) skjals, hver fyrir sig
const butar = h => h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<title[\s\S]*?<\/title>/g, '').replace(/<div class="no-print"[\s\S]*?<\/div>/g, '')
  .split(/<[^>]+>/).map(x => af(x).replace(/\s+/g, ' ').trim()).filter(Boolean);
// texti einnar greinar: öll kort hennar (líka framhaldskort) í röð, án númeraflögunnar
const greinTexti = (h, n) => h.split('<div class="kort">').slice(1).map(k => k.split('<div class="un')[0]).filter(k => new RegExp('<i>' + n + '\\. gr\\.( frh\\.)?</i>').test(k))
  .map(k => an(k).replace(new RegExp('^' + n + '\\. gr\\.( frh\\.)? ?'), '')).join(' ');

const SJ_REGLUR = /const SJ_REGLUR = '([^']+)'/.exec(s503)[1], SJ_GR3 = /const SJ_GR3 = '([^']+)'/.exec(s503)[1];
const form = v => Object.assign({
  id: 'sp-1', type: 'sprinklersamn', date: '2026-12-30',
  customer: { nafn: 'Dæmi & synir ehf.', kennitala: '000000-0000', heimilisfang: 'Prófgata 1, 000 Prófbær' },
  verktaki: { nafn: 'Prófverktaki ehf', kennitala: '111111-1119', leyfi: '000-0000' },
  kerfi: 'vatnsúðakerfum', stadur: '', reglur: SJ_REGLUR,
  skodanir: [
    { heiti: 'Mánaðarleg skoðun í samræmi við reglur HMS', fjoldi: 8, af: 'eigandi', verd: null },
    { heiti: 'Ársfjórðungsskoðun', fjoldi: 4, af: 'verktaki', verd: 25000 },
    { heiti: 'Ársskoðun', fjoldi: 1, af: 'verktaki', verd: 32000 }
  ],
  akstur_a: true, akstur: 3500, visitala_a: true, visitala_dags: '2026-12-30', visitala_gildi: '125,0', visitala_man: 'desember 2026',
  reikn: '', gr3: SJ_GR3, gildir_fra: '2027-01-01', uppsogn: 'þriggja mánaða', serakvaedi: 'Skoðun fer fram á dagvinnutíma.\nVerkkaupi tryggir aðgengi að dælurými.',
  undir: { stadur: 'Prófbæ', kaupi: 'Jón Prófsson', taki: 'Anna Prófdóttir' }
}, v || {});

test('fyrir breytinguna var skjalið í gamla útlitinu; nú er það í sniðinu þegar það er virkt', () => {
  const h = SP.html(form());
  assert.strictEqual(typeof h, 'string');
  assert.match(h, /^<!DOCTYPE html><html lang="is">/);
  assert.ok(h.includes('<div class="sida"'), 'nýja útlitið: síða úr Skjalasniði');
  assert.ok(!h.includes('class="sheet"'), 'gamla skelin (docShell) er ekki í nýja skjalinu');
  assert.strictEqual((h.match(/<script>/g) || []).length, 1, 'ein skrifta: snida, sem fylgir skjalinu');
  assert.ok(h.includes('function snida(d)'));
  assert.match(h, /<title>Þjónustusamningur - Dæmi &amp; synir ehf\. - Vatnsúðakerfi<\/title>/, 'skráarnafnið kemur úr titlinum eins og áður');
  assert.match(h, /<div class="pi" data-d="30\.12\.2026">30\.12\.2026<\/div>/);
  assert.ok(h.includes('<div class="eb">Þjónustusamningur</div><h1>Þjónustueftirlit með vatnsúðakerfum</h1>'));
  assert.ok(!/<img[^>]+src="https?:/.test(h), 'engin mynd er sótt af netinu (PDF-teiknarinn sækir ekkert)');
  assert.ok(!/[\u{1F300}-\u{1FAFF}\u2700-\u27BF]/u.test(an(h)), 'engin tákn (emoji) í skjalatexta');
});

test('orðin eru þau sömu og áður: hver textabútur gamla skjalsins stendur í því nýja', () => {
  for (const f of [form(), form({ stadur: 'Dælugata 9, 000 Prófbær', reikn: 'bokhald hjá Dæmi & sonum' }), form({ verktaki: { nafn: 'Prófverktaki ehf', kennitala: '111111-1119', leyfi: '' }, serakvaedi: '', visitala_a: false, akstur_a: false })]) {
    const nytt = an(SP.html(f)), gamalt = butar(GAMALT.html(f));
    assert.ok(gamalt.length > 15, 'gamla skjalið var lesið');
    for (const b of gamalt) assert.ok(nytt.includes(b), 'vantar í nýja skjalið: „' + b + '“');
  }
});

test('upptalið: aðilar, inngangur, greinar 1–5, þóknun, vísitala, uppsagnarfrestur og undirritun', () => {
  const t = an(SP.html(form()));
  for (const x of [
    'Starfsleyfi HMS nr. 000-0000',
    'Verktaki', 'Prófverktaki ehf', 'kt. 111111-1119', 'Verkkaupi', 'Dæmi & synir ehf.', 'kt. 000000-0000', 'Prófgata 1, 000 Prófbær',
    // bréfhaus gamla skjalsins (docShell): heimilisfang, sími og netfang okkar standa nú í korti verktaka
    'Verkgata 2, 000 Prófbæ', 'Sími 555 0000', 'verk@example.is',
    'Undirritaðir aðilar, Dæmi & synir ehf. , kt. 000000-0000, Prófgata 1, 000 Prófbær, í samningi þessum nefndur verkkaupi, og Prófverktaki ehf , kt. 111111-1119, í samningi þessum nefndur verktaki, gera með sér eftirfarandi þjónustusamning.',
    '1. gr.', 'Verktaki tekur að sér þjónustueftirlit með vatnsúðakerfum á eftirfarandi stað: Prófgata 1, 000 Prófbær . ' + SJ_REGLUR,
    '2. gr.', 'Þjónustan innifelur eftirfarandi:',
    'Mánaðarleg skoðun í samræmi við reglur HMS , átta sinnum á ári. Framkvæmd af húseiganda.',
    'Ársfjórðungsskoðun , fjórum sinnum á ári. Þóknun kr. 25.000 án vsk. hver skoðun, samtals kr. 100.000 án vsk. á ári.',
    'Ársskoðun , einu sinni á ári. Þóknun kr. 32.000 án vsk.',
    'Akstur við skoðun og prófun, í hvert skipti kr. 3.500 án vsk.',
    'Þóknun er uppfærð miðað við byggingarvísitölu dags. 30.12.2026. Byggingarvísitala við undirskrift er 125,0 stig (desember 2026, grunnur 2021 = 100).',
    'Reikningar sem eru í samræmi við ofangreint skulu sendir á: Dæmi & synir ehf., Prófgata 1, 000 Prófbær.',
    '3. gr.', SJ_GR3,
    '4. gr.', 'Samningur þessi er gerður í tvíriti, sitt fyrir hvorn aðila. Samningur gildir frá og með 01.01.2027 og er með gagnkvæmum þriggja mánaða uppsagnarfresti.',
    '5. gr.', 'Skoðun fer fram á dagvinnutíma.', 'Verkkaupi tryggir aðgengi að dælurými.',
    'Prófbæ 30.12.2026', 'F.h. verkkaupa', 'Jón Prófsson', 'F.h. verktaka', 'Anna Prófdóttir'
  ]) assert.ok(t.includes(x), 'vantar: ' + x);
  // greinarnar standa í röð, hver í sínu korti með númeraflögu
  const h = SP.html(form()), nr = [...h.matchAll(/<i>(\d)\. gr\.<\/i>/g)].map(m => +m[1]);
  assert.deepStrictEqual(nr, [1, 2, 3, 4, 5]);
  assert.ok(h.includes('<div class="un"><div class="l">'), 'undirskriftarlínur sniðsins neðst');
  assert.ok(t.indexOf('5. gr.') < t.indexOf('F.h. verkkaupa'));
});

test('valfrjálsar línur prentast aðeins þegar þær prentuðust áður, og tómur reitur er auð lína til að fylla út', () => {
  const f = form({ customer: { nafn: '', kennitala: '', heimilisfang: '' }, verktaki: { nafn: '', kennitala: '', leyfi: '' }, serakvaedi: '  ', visitala_a: false, akstur_a: false,
    skodanir: [{ heiti: 'Ársskoðun', fjoldi: 2, af: 'verktaki', verd: null }, { heiti: '  ', fjoldi: 1, af: 'verktaki', verd: 1 }], gildir_fra: '', uppsogn: '', undir: { stadur: '', kaupi: '', taki: '' } });
  const h = SP.html(f), t = an(h);
  assert.ok(!t.includes('Starfsleyfi'), 'ekkert leyfisnúmer → engin lína');
  assert.ok(!t.includes('5. gr.'), 'tóm sérákvæði → engin 5. grein');
  assert.ok(!t.includes('byggingarvísitölu')); assert.ok(!t.includes('Akstur'));
  assert.ok(t.includes('Ársskoðun , tvisvar á ári. Þóknun kr. án vsk. hver skoðun.'), 'verð vantar → „kr." og auð lína, aldrei tala: ' + t);
  assert.ok(h.includes('Þóknun kr. <span class="autt"'), 'auða línan er strik sniðsins');
  assert.ok((h.match(/class="autt"/g) || []).length >= 8, 'nafn, kennitölur, staður, reikningsviðtakandi, gildistaka og uppsagnarfrestur eru auðar línur');
  assert.strictEqual((h.match(/<li>/g) || []).length, 1, 'lína án heitis prentast ekki');
  // 5. gr. birtist með texta og vísitala án mánaðar sleppir sviganum eins og áður
  const t2 = an(SP.html(form({ visitala_man: '' })));
  assert.ok(t2.includes('Byggingarvísitala við undirskrift er 125,0.')); assert.ok(!t2.includes('grunnur 2021'));
});

test('löng grein skiptist í fleiri kort og enginn texti tapast', () => {
  const malsgr = n => Array.from({ length: n }, (_, i) => 'Málsgrein ' + (i + 1) + ': verktaki yfirfer lokahús, flæðirofa, þrýstimæla og dælu, skráir niðurstöðu og sendir verkkaupa skýrslu innan fimm virkra daga frá skoðun.').join('\n');
  const f = form({ gr3: malsgr(60), serakvaedi: malsgr(45), reglur: Array.from({ length: 70 }, (_, i) => 'Regla ' + (i + 1) + ' gildir um eftirlit og viðhald kerfisins samkvæmt gildandi stöðlum.').join(' ') });
  const h = SP.html(f), eitt = x => x.replace(/\s+/g, ' ').trim();
  assert.strictEqual(greinTexti(h, 3), eitt(f.gr3), '3. gr.: sami texti, orð fyrir orð');
  assert.strictEqual(greinTexti(h, 5), eitt(f.serakvaedi), '5. gr.: sami texti, orð fyrir orð');
  assert.ok(greinTexti(h, 1).endsWith('á eftirfarandi stað: Prófgata 1, 000 Prófbær . ' + eitt(f.reglur)), '1. gr.: sami texti, orð fyrir orð');
  const kort = h.split('<div class="kort">').slice(1).map(k => an(k.split('<div class="un')[0]).length);
  assert.ok(kort.length > 8, 'greinarnar urðu að fleiri kortum: ' + kort.length);
  assert.ok(Math.max(...kort) < 2600, 'ekkert kort er lengra en um þriðjungur síðu: ' + Math.max(...kort));
  assert.ok(h.includes('<i>3. gr. frh.</i>'), 'framhaldskort ber númer greinarinnar');
  // venjulegur samningur er óskiptur: fimm greinar, fimm kort (auk inngangsins)
  assert.strictEqual(SP.html(form()).split('<div class="kort">').length - 1, 6);
});

test('varaleiðin: án sniðsins, með neyðarrofanum eða ef smiðurinn bregst kemur gamla útlitið', () => {
  const gamalt = h => { assert.ok(h.includes('class="sheet"'), 'gamla skelin'); assert.ok(!h.includes('class="sida"')); assert.ok(an(h).includes('Þjónustan innifelur eftirfarandi:')); };
  gamalt(gluggi({ an604: true }).window.SprinklerSamningur.html(form()));
  gamalt(gluggi({ an602: true }).window.SprinklerSamningur.html(form()));
  gamalt(GAMALT.html(form()));
  const B = gluggi(); B.window.Skjalasnid.sida = () => { throw new Error('prófvilla í sniði'); };
  gamalt(B.window.SprinklerSamningur.html(form()));
  assert.strictEqual(B.vandamal.length, 1); assert.match(B.vandamal[0], /^skjalasnid_smidi_brast: sprinkler-samningur sp-1: prófvilla í sniði/);
  assert.strictEqual(G.vandamal.length, 0, 'ekkert er skráð þegar allt gengur');
});

test('skilagildi og kallarar: sama fall er skráð í Tilboð & samningar, og án TilbodHub er skjalið tómur strengur eins og áður', () => {
  assert.strictEqual(G.skrad.sprinklersamn.html, SP.html, 'listinn, prentun vistaðs forms og afritið (579) kalla á sama fall');
  assert.strictEqual(typeof G.skrad.sprinklersamn.opna, 'function');
  assert.match(s503, /g\('_th-print'\)\.onclick = \(\) => h\.printDoc\(html\(smida\(\)\)\)/, 'prentun formsins fer áfram um printDoc með HTML-streng');
  assert.match(s503, /window\.SprinklerSamningur = \{ opna: opna, html: html, tegund: TEG, visitala: saekjaVisitolu, verd: verdUrLista \}/);
  const A = gluggi(); A.window.TilbodHub = null;
  assert.strictEqual(A.window.SprinklerSamningur.html(form()), '');
  assert.match(s503, /function gamlaHtml\(o\) \{/, 'gamli smiðurinn stendur óbreyttur sem varaleið');
});
