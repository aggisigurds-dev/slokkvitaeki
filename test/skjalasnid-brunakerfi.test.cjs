// Skoðunarskýrsla brunaviðvörunarkerfis (273) í nýja útlitinu (604 Skjalasnið) — 30.12.2026.
// Keyrsla: node --test test/skjalasnid-brunakerfi.test.cjs. Öll nöfn, kennitölur og tölur eru tilbúin; ekkert fer á netið né í grunn.
//
// Það sem prófin verja:
//   1. Nýja skjalið ber ALLT sem skýrslan prentar í dag, með sömu skilyrðum (reitur sem prentast aðeins útfylltur gerir það áfram).
//   2. Bls. 2 „Athugasemdir og ábendingar" verður aðeins til þegar athugasemd eða ábending er skráð.
//   3. Textalag PDF-skjalsins ber gömlu línurnar: tools/skyrsla-texti.cjs les ábendingarnar úr því fyrir gáttina.
//   4. Neyðarleiðin: án 604, með neyðarrofanum eða þegar teikningin bregst kemur gamla jsPDF-skýrslan. Vistun stoppar aldrei.
//   5. Blaðið sem 274 gerir smellanlegt (renderSheet) er óbreytt: það er innsláttarform, ekki skjal.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROT = path.join(__dirname, '..');
const les = (p) => fs.readFileSync(path.join(ROT, p), 'utf8');
const s602 = les('js/patches/602-brunavarnasamningur.js'), s604 = les('js/patches/604-skjalasnid.js'), s273 = les('js/patches/273-brunakerfi-skyrsla.js');
const MYND = 'data:image/png;base64,iVBORw0KGgo=';

// o.an602 / o.an604: sniðið ekki hlaðið · o.stillingar: app_settings · o.mynd: skoðunarmaðurinn á undirskriftarmynd
function gluggi(o) {
  o = o || {};
  const noop = () => {};
  const el = () => ({ id: '', textContent: '', innerHTML: '', style: { setProperty: noop }, dataset: {}, classList: { add: noop, remove: noop, toggle: noop, contains: () => false }, appendChild: noop, addEventListener: noop, setAttribute: noop, querySelector: () => el(), querySelectorAll: () => [], remove: noop });
  const textar = [], vandamal = [];
  function jsPDF() {
    const d = {};
    ['setFont', 'setFontSize', 'setTextColor', 'setDrawColor', 'setLineWidth', 'setFillColor', 'rect', 'line', 'addImage', 'addPage', 'setPage'].forEach((m) => { d[m] = noop; });
    d.text = (s) => { (Array.isArray(s) ? s : [s]).forEach((x) => textar.push(String(x))); };
    d.splitTextToSize = (s) => [String(s)];
    d.getNumberOfPages = () => 1;
    d.output = () => 'GAMALT-PDF';
    return d;
  }
  const document = { readyState: 'complete', addEventListener: noop, getElementById: () => null, createElement: el, head: el(), body: el(), documentElement: { dataset: {}, appendChild: noop } };
  const w = { document, console: { log: noop, warn: noop, error: noop }, setTimeout: () => 0, clearTimeout: noop, addEventListener: noop, fetch: () => Promise.reject(new Error('ekkert net')), jspdf: { jsPDF },
    location: { origin: 'https://example.is' }, logProblem: (k, t) => vandamal.push(k + ': ' + t), AppSettings: { path: (l) => (o.stillingar || {})[l] },
    UttektUndirritun: { fyrir: (n) => (o.mynd && n === 'Prófari' ? MYND : ''), teiknaPdf: () => false }, Promise, Date, URL, Blob, atob, btoa };
  w.window = w;
  vm.createContext(w);
  if (!o.an602) vm.runInContext(s602, w, { filename: '602.js' });
  if (!o.an604) vm.runInContext(s604, w, { filename: '604.js' });
  vm.runInContext(s273, w, { filename: '273.js' });
  return { w, B: w.BrunakerfiSkyrsla, S: w.Skjalasnid, textar, vandamal };
}

const CO = { id: 7, nafn: 'Dæmi ehf.', kennitala: '0000000000', heimilisfang: 'Prófgata 1, 000 Prófbær' };
const gogn = (v) => Object.assign({
  meta: { nr: '26-0001', dags: '2026-12-16', stadur: 'Prófbær', madur: 'Prófari' },
  customer: { nafn: 'Dæmi ehf.', kt: '000000-0000', heimili: 'Prófgata 1, 000 Prófbær', umbedid: 'Húsfélagið Prófgötu', tengi: 'Jóna Prófdóttir' },
  bunadur: [{ label: 'Stjórnstöð', iLagi: 1, ekki: 0, vantar: 0, nytt: 0 }, { label: 'Reykskynjarar', iLagi: 40, ekki: 2, vantar: 3, nytt: 4 }, { label: 'Falinn liður', iLagi: 9, ekki: 0, vantar: 0, nytt: 0, hidden: true }],
  hljod: [{ label: 'Mesti umhverfishávaði', db: '62', st: 'ok' }, { label: 'Hljóðst. í svefnherbergi', db: '', st: 'fail' }],
  stod: { gerd: 'Slaufu', fjoldi: '3', fjargaesla: 'Vaktin ehf.', tegund: 'Prófstöð X1', teiknud: 'Teiknistofan Próf', checks: [{ label: 'Spenna: 24V', st: 'ok' }, { label: 'Lampaprófun', st: 'fail' }] },
  raf: { staerd: '24', rymd: '14', pct: '100', argerd: '2023', spenna: '26', i1: '215', i2: '578', ending: '12' },
  aths: [{ fl: 'Reykskynjarar', numer: '1.14', svaedi: '2', teg: 'Skemmdur / óhreinn', lysing: 'Skynjari í geymslu er óhreinn.' },
    { fl: 'Hljóðstyrksmælingar', numer: '58', svaedi: '', teg: 'Hljóðstyrksmæling', lysing: 'Mælt í fundarherbergi með lokaðar dyr.' },
    { fl: 'Yfirlitsmynd', numer: '', svaedi: '4', teg: 'Vantar á yfirlitsmynd', lysing: 'Handboði er ekki á myndinni.' }],
  abend: 'Uppfæra yfirlitsmynd eftir breytingar.\n\nKynna stjórnstöð fyrir starfsfólki.',
  samantekt: 'Kerfið var prófað í heild.\nAllt virkaði nema tvennt.',
  reyklosun: 'fail',
  verd: { linur: [] }
}, v || {});
const rod = (v) => ({ id: 7, status: 'draft', data: gogn(v) });
const TOMT = { aths: [], abend: '', samantekt: '', reyklosun: '', customer: { nafn: 'Dæmi ehf.', kt: '', heimili: '', umbedid: '', tengi: '' } };

const an = (h) => h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<span class="les">[\s\S]*?<\/span>/g, '').replace(/data:[^"')]+/g, '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const af = (h) => h.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
// Textalag PDF-skjalsins eins og teiknarinn (602 pdfAfSkjali) býr það til á síðu með data-pdf-texti="les": aðeins .les og [data-les].
function textalag(html) {
  const ut = [], re = /<span class="les">([\s\S]*?)<\/span>|<(\w+)[^>]*\sdata-les="1"[^>]*>([\s\S]*?)<\/\2>/g;
  const b = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '');
  // hver blokk (röð í töflu, lína í reitagrind, lína í neðanmáli) er ein lína í textalaginu
  b.split(/<\/?(?:tr|div|table|thead|tbody|main|header|footer|br)\b[^>]*>/).forEach((bl) => {
    let lina = [], m; re.lastIndex = 0;
    while ((m = re.exec(bl))) {
      if (m[1] != null) { if (lina.length) { ut.push(lina.join(' ')); lina = []; } af(m[1]).split('\n').forEach((l) => ut.push(l)); }
      else { const x = af(m[3].replace(/<[^>]+>/g, '')).trim(); if (x) lina.push(x); }
    }
    if (lina.length) ut.push(lina.join(' '));
  });
  return ut.join('\n');
}
// Lesarinn sjálfur (tools/skyrsla-texti.cjs · draga): tekinn úr skránni án þess að keyra sóknina neðst í henni.
const draga = (() => {
  const t = les('tools/skyrsla-texti.cjs'), a = t.indexOf('const ENGAR'), b = t.indexOf('(async () => {');
  assert.ok(a > 0 && b > a, 'lesarinn fannst í tools/skyrsla-texti.cjs');
  return vm.runInNewContext(t.slice(a, b) + '; draga', {});
})();
const sidur = (h) => (h.match(/<div class="sida"/g) || []).length;

test('nýja skjalið: haus, aðilar og allt á bls. 1 sem skýrslan prentar í dag', () => {
  const { B } = gluggi();
  assert.equal(typeof B.skjalHtml, 'function', 'BrunakerfiSkyrsla.skjalHtml er til');
  const h = B.skjalHtml(CO, rod()), t = an(h);
  assert.match(h, /^<!DOCTYPE html>/);
  assert.match(h, /<title>Skoðunarskýrsla brunaviðvörunarkerfis — Dæmi ehf\.<\/title>/);
  ['Skoðunarskýrsla', 'Brunaviðvörunarkerfi', 'Úttekt nr. 26-0001', '16/12/2026',
    'Þjónustuaðili', 'Brunahólf slökkvitæki ehf.', 'kt. 600508-0400', 'Helluhrauni 10, 220 Hafnarfjörður', 'Sími 565 4080',
    'Viðskiptavinur', 'Dæmi ehf.', 'kt. 000000-0000', 'Prófgata 1, 000 Prófbær', 'Umbeðið af: Húsfélagið Prófgötu', 'Tengiliður á verkstað: Jóna Prófdóttir',
    'Dags. skoðunar 16/12/2026', 'Búnaður', 'Samtals', 'Þar af nýtt', 'Í lagi', 'Ekki í lagi', 'Vantar', 'Stjórnstöð', 'Reykskynjarar',
    'Hljóðstyrksmælingar', 'Mæling', 'Hljóðst. (dB)', 'Mesti umhverfishávaði', '62', 'Hljóðst. í svefnherbergi',
    'Aðalstöð: slaufu', 'Fjöldi rása/slaufa', 'Spenna: 24V', 'Lampaprófun',
    'Rafhlöðumælingar', 'Stærð rafhlaðna', 'Ástimpluð rýmd rafhlaðna', '14 Ah', 'Mæld rýmd rafhlaðna', '100 % — 14.0 Ah', 'Árgerð rafhlaðna', '— 2023', 'Spenna eftir prófun', '26 Volt',
    'Straumdráttur í rafmagnsleysi (i1)', '215 mA', 'Straumdráttur í útkalli (i2)', '578 mA', 'Lágmarks ending', '12 klst', 'Áætluð ending', '65.12 klst', 'Lágmarks rýmd rafhlaðna', '3.51 Ah',
    'Heiti fjargæsluaðila', 'Vaktin ehf.', 'Tegund búnaðar', 'Prófstöð X1', 'Yfirlitsmynd teiknuð af', 'Teiknistofan Próf',
    'Reyklúgur / reyklosun', 'Staða', 'Í ólagi', 'Á ekki við',
    'Samantekt skoðunar', 'Kerfið var prófað í heild.', 'Allt virkaði nema tvennt.',
    'Athugasemdir og ábendingar á næstu síðu',
    'Staður', 'Prófbær', 'Dags.', 'F.h. Brunahólf slökkvitæki ehf.', 'Prófari',
    'Afrit af skoðunarskýrslunni verður sent eldvarnareftirliti slökkviliðs ef kallað er eftir því.',
    'Skoðað er samkvæmt nýjustu leiðbeiningum um sjálfvirka brunaviðvörun útg. af HMS 6.038.'
  ].forEach((s) => assert.ok(t.includes(s), 'vantar: ' + s));
  // búnaðarlínan: samtals = í lagi + ekki í lagi; frávik og vöntun rauðmerkt; falinn liður prentast ekki
  assert.match(h, /<b[^>]*>Reykskynjarar<\/b><\/td><td class="c"><b[^>]*>42<\/b><\/td><td class="c"><b[^>]*>4<\/b><\/td><td class="c">(<span[^>]*>)?40(<\/span>)?<\/td><td class="c"><span class="ek"[^>]*>2<\/span><\/td><td class="c"><span class="ek"[^>]*>3<\/span><\/td>/);
  assert.ok(!t.includes('Falinn liður'), 'falinn búnaðarliður er ekki á skýrslunni');
  // ómæld hljóðmæling er strik og „ekki í lagi" er rautt x í réttum dálki
  assert.match(h, /Hljóðst\. í svefnherbergi(<\/span>)?<\/td><td class="c">(<span[^>]*>)?—(<\/span>)?<\/td><td class="c"><\/td><td class="c"><span class="ek"[^>]*>x<\/span><\/td>/);
  assert.match(h, /Mesti umhverfishávaði(<\/span>)?<\/td><td class="c">(<span[^>]*>)?62(<\/span>)?<\/td><td class="c"><svg[^>]*class="hak"/, 'í lagi er hak');
  // reyklúgur: x í dálkinum sem var valinn (Í ólagi), hinir tómir
  assert.match(h, /Staða(<\/span>)?<\/td><td class="c"><\/td><td class="c"><span class="ek"[^>]*>x<\/span><\/td><td class="c"><\/td>/);
});

test('reitir sem prentast aðeins útfylltir gera það áfram; engin athugasemd → ein síða og engin tilvísun á næstu síðu', () => {
  const { B } = gluggi();
  const h = B.skjalHtml(CO, rod(TOMT)), t = an(h);
  assert.equal(sidur(h), 1);
  ['Umbeðið af', 'Tengiliður á verkstað', 'kt. 000000-0000', 'Reyklúgur', 'Samantekt skoðunar', 'Athugasemdir og ábendingar', 'Ábendingar'].forEach((s) => assert.ok(!t.includes(s), 'á ekki að prentast: ' + s));
  ['Dæmi ehf.', 'Búnaður', 'Rafhlöðumælingar', 'Heiti fjargæsluaðila', 'F.h. Brunahólf slökkvitæki ehf.'].forEach((s) => assert.ok(t.includes(s), 'vantar: ' + s));
  // tómir reitir stöðvarinnar eru strik, eins og áður
  const tom = an(B.skjalHtml(CO, rod(Object.assign({}, TOMT, { stod: { gerd: '', fjoldi: '', fjargaesla: '', tegund: '', teiknud: '', checks: [] } }))));
  assert.ok(tom.includes('Aðalstöð: rása'), 'kerfisgerð vantar → Rása'); assert.ok(tom.includes('Fjöldi rása/slaufa —')); assert.ok(tom.includes('Heiti fjargæsluaðila —'));
  // reyklúgur: í lagi og á ekki við fá hak í sínum dálki
  assert.match(B.skjalHtml(CO, rod({ reyklosun: 'ok' })), /Staða(<\/span>)?<\/td><td class="c"><svg[^>]*class="hak"[^>]*>[\s\S]*?<\/svg>(<span[^>]*>x<\/span>)?<\/td><td class="c"><\/td><td class="c"><\/td>/);
  assert.match(B.skjalHtml(CO, rod({ reyklosun: 'na' })), /Staða(<\/span>)?<\/td><td class="c"><\/td><td class="c"><\/td><td class="c"><svg[^>]*class="hak"/);
  // rafhlöður undir lágmarksrýmd: lágmarkið er rautt
  assert.match(B.skjalHtml(CO, rod({ raf: { staerd: '24', rymd: '2', pct: '100', argerd: '', spenna: '', i1: '215', i2: '578', ending: '12' } })), /Lágmarks rýmd rafhlaðna<\/span><b class="ek"[^>]*>3\.51 Ah<\/b>/);
  assert.match(B.skjalHtml(CO, rod()), /Lágmarks rýmd rafhlaðna<\/span><b(?! class="ek")[^>]*>3\.51 Ah<\/b>/);
});

test('bls. 2: athugasemdir í flokkum í röð skýrslunnar, hljóðstyrksmælingar með sína dálka, ábendingar sem listi', () => {
  const { B } = gluggi();
  const h = B.skjalHtml(CO, rod()), t = an(h);
  assert.equal(sidur(h), 2);
  const s2 = an(h.slice(h.lastIndexOf('<div class="sida"')));
  ['Skoðunarskýrsla', 'Brunaviðvörunarkerfi', 'Úttekt nr. 26-0001', 'Athugasemdir og ábendingar', 'Númer', 'Svæði', 'Athugasemd', 'Lýsing', 'Reykskynjarar', '1.14', 'Skemmdur / óhreinn', 'Skynjari í geymslu er óhreinn.',
    'Hljóðstyrksmælingar', 'Tegund mælingar', 'Hljóðst. (dB)', 'Hljóðstyrksmæling', '58', 'Mælt í fundarherbergi með lokaðar dyr.',
    'Yfirlitsmynd', 'Vantar á yfirlitsmynd', 'Handboði er ekki á myndinni.',
    'Ábendingar', 'Uppfæra yfirlitsmynd eftir breytingar.', 'Kynna stjórnstöð fyrir starfsfólki.',
    'Staður', 'Prófbær', 'Dags.', '16/12/2026', 'F.h. Brunahólf slökkvitæki ehf.', 'Prófari',
    'Afrit af skoðunarskýrslunni verður sent eldvarnareftirliti slökkviliðs ef kallað er eftir því.',
    'Brunahólf slökkvitæki ehf. · Helluhrauni 10, 220 Hafnarfjörður · kt. 600508-0400 · Sími 565 4080'
  ].forEach((s) => assert.ok(s2.includes(s), 'vantar á bls. 2: ' + s));
  // röð flokkanna er röð skýrslunnar (FL_ORDER): Reykskynjarar · Hljóðstyrksmælingar · Yfirlitsmynd · Ábendingar
  const ix = ['Skemmdur / óhreinn', 'Mælt í fundarherbergi', 'Vantar á yfirlitsmynd', 'Uppfæra yfirlitsmynd'].map((s) => s2.indexOf(s));
  assert.ok(ix.every((x) => x >= 0));
  assert.deepEqual(ix.slice().sort((a, b) => a - b), ix);
  assert.equal((h.match(/<tr class="bk-ab"/g) || []).length, 2, 'tóm lína í ábendingum verður ekki að lið');
  // ein tafla í einu korti: þannig skiptir sniðið henni á línumörkum þegar athugasemdirnar fylla meira en síðu
  assert.equal((h.slice(h.lastIndexOf('<div class="sida"')).match(/<table class="tf/g) || []).length, 1);
  // samantektin fylgir athugasemdunum á bls. 2 þegar hún er til (bls. 1 er full af mælingum); röðin er sú sama og áður
  assert.ok(s2.includes('Samantekt skoðunar') && s2.indexOf('Kerfið var prófað í heild.') < s2.indexOf('Skemmdur / óhreinn'), 'samantekt á undan athugasemdum á bls. 2');
  assert.ok(!an(h.slice(0, h.lastIndexOf('<div class="sida"'))).includes('Samantekt skoðunar'));
  assert.ok(an(B.skjalHtml(CO, rod({ aths: [], abend: '' }))).includes('Kerfið var prófað í heild.'), 'án bls. 2 stendur samantektin á bls. 1');
  // spjöldin eru númeruð áfram af bls. 1 (1–4 + samantekt = 5)
  assert.match(h, /<i>6<\/i> <h2>Athugasemdir og ábendingar<\/h2>/);
  assert.match(B.skjalHtml(CO, rod({ samantekt: '' })), /<i>5<\/i> <h2>Athugasemdir og ábendingar<\/h2>/);
  // aðeins ábending, engin athugasemd: síðan verður samt til
  const ab = B.skjalHtml(CO, rod({ aths: [] }));
  assert.equal(sidur(ab), 2); assert.ok(an(ab).includes('Kynna stjórnstöð fyrir starfsfólki.')); assert.ok(!an(ab).includes('Númer'));
  assert.ok(t.includes('Athugasemdir og ábendingar á næstu síðu'));
});

test('undirskrift: mynd skoðunarmanns fer á línuna sem data-slóð; án myndar stendur nafnið eitt', () => {
  const med = gluggi({ mynd: true }).B.skjalHtml(CO, rod()), an_ = gluggi().B.skjalHtml(CO, rod());
  assert.equal((med.match(/<img src="data:image\/png;base64,iVBORw0KGgo=" alt="Undirskrift">/g) || []).length, 2, 'á báðum síðum');
  assert.ok(!/alt="Undirskrift"/.test(an_));
  assert.ok(an(med).includes('F.h. Brunahólf slökkvitæki ehf. Prófari'));
  assert.ok(!/<img[^>]+src="(?!data:)/.test(med), 'allar myndir eru data-slóðir (teiknarinn sækir ekkert)');
});

test('textalag PDF-skjalsins ber gömlu línurnar og lesari gáttarinnar finnur ábendingarnar', () => {
  const { B } = gluggi();
  const h = B.skjalHtml(CO, rod()), tl = textalag(h);
  assert.equal((h.match(/data-pdf-texti="les"/g) || []).length, 2, 'báðar síður bera aðeins lestexta í textalaginu');
  ['ÚTTEKT NR. 26-0001', 'SKOÐUNARSKÝRSLA', 'BRUNAVIÐVÖRUNARKERFIS', 'Viðskiptavinur: Dæmi ehf. — kt. 000000-0000', 'Umbeðið af: Húsfélagið Prófgötu', 'Tengiliður á verkstað: Jóna Prófdóttir',
    'Aðsetur: Prófgata 1, 000 Prófbær', 'Dags. skoðunar: 16/12/2026', 'BÚNAÐUR SAMTALS ÞAR AF NÝTT Í LAGI EKKI Í LAGI VANTAR', 'Stjórnstöð', 'Reykskynjarar', 'HLJÓÐSTYRKSMÆLINGAR', 'AÐALSTÖÐ: SLAUFU',
    'RAFHLÖÐUMÆLINGAR', 'REYKLÚGUR / REYKLOSUN', 'SAMANTEKT SKOÐUNAR', 'Athugasemdir og ábendingar á næstu síðu', 'ATHUGASEMDIR OG ÁBENDINGAR', 'NÚMER SVÆÐI ATHUGASEMD LÝSING', 'TEGUND MÆLINGAR HLJÓÐST. (dB) LÝSING',
    '• Uppfæra yfirlitsmynd eftir breytingar.', '• Kynna stjórnstöð fyrir starfsfólki.', 'Prófbær', '16/12/2026', 'F.h. Brunahólf slökkvitæki ehf.',
    'Brunahólf slökkvitæki ehf. · Helluhrauni 10, 220 Hafnarfjörður · kt. 600508-0400 · Sími 565 4080'
  ].forEach((s) => assert.ok(tl.includes(s), 'textalagið vantar: ' + s));
  assert.equal(draga(tl), 'Uppfæra yfirlitsmynd eftir breytingar. · Kynna stjórnstöð fyrir starfsfólki.');
  // lestexti korts stendur í hausræmu þess: ofan í öðrum texta textalagsins fléttaði pdftotext stafina saman (mælt í vafra 30.12.2026)
  assert.ok(h.includes('.kort{position:relative}.kort>.les{top:5px;left:16px}'), 'lestexti korts er færður í hausræmuna');
  assert.equal(draga(textalag(B.skjalHtml(CO, rod({ abend: '' })))), 'Engar athugasemdir.', 'athugasemdir án ábendinga: sama svar og gamla PDF-ið gaf');
  assert.equal(draga(textalag(B.skjalHtml(CO, rod(TOMT)))), 'Án athugasemda.', 'engin bls. 2: lesarinn þekkir skýrsluna á hástafa-heitinu');
  // Undirskriftin stendur í textalaginu eins og gamla PDF-ið skrifaði hana: gildið á undan heitinu. brunakerfi-gather (Brunahólf) les
  // dagsetningu með reglunni hér að neðan og fann enga í gömlu skýrslunni; „Dags." á undan dagsetningunni gæfi því annað svar en áður.
  assert.ok(tl.includes('Prófbær\nStaður\n16/12/2026\nDags.\nPrófari\nF.h. Brunahólf slökkvitæki ehf.'), 'undirskrift: gildi á undan heiti');
  assert.equal(tl.split('Prófbær\nStaður\n16/12/2026\nDags.\nPrófari\nF.h. Brunahólf slökkvitæki ehf.').length, 3, 'á báðum síðum');
  assert.ok(!/\bdags\.?\s*:?\s*(\d{1,2})[.\/](\d{1,2})[.\/](\d{2,4})/i.test(tl), 'dagsetningarregla gather finnur ekkert, eins og í gamla PDF-inu');
  const medMynd = textalag(gluggi({ mynd: true }).B.skjalHtml(CO, rod()));
  assert.ok(medMynd.includes('Prófbær\nStaður\n16/12/2026\nDags.\nPrófari · F.h. Brunahólf slökkvitæki ehf.'), 'með undirskriftarmynd: nafnið í línu heitisins, eins og áður');
  // ekkert í textalaginu byrjar á punkti eða striki nema ábendingarnar (lesarinn tekur slíkar línur sem ábendingar)
  assert.equal(tl.split('\n').filter((l) => /^\s*[•\-–]/.test(l)).length, 2);
});

test('PDF: nýja útlitið þegar sniðið er virkt, og sama skilagildi og teiknarinn gefur', async () => {
  const g = gluggi(); let fekk = '';
  const svar = new Blob(['%PDF-nytt'], { type: 'application/pdf' });
  g.S.pdfBlob = async (html) => { fekk = html; return svar; };
  const ut = await g.B.pdfBlob(CO, rod());
  assert.equal(ut, svar, 'Blob teiknarans fer óbreyttur til kallarans');
  assert.equal(fekk, g.B.skjalHtml(CO, rod()), 'teiknarinn fær sama skjal og forskoðunin sýnir');
  assert.equal(g.textar.length, 0, 'gamli smiðurinn var ekki kallaður'); assert.equal(g.vandamal.length, 0);
});

test('neyðarleiðin: án 604, með neyðarrofanum eða þegar teikningin bregst kemur gamla skýrslan', async () => {
  for (const [heiti, o] of [['604 vantar', { an604: true }], ['602 vantar', { an602: true }], ['neyðarrofi', { stillingar: { skjalasnid: { gamalt: true } } }]]) {
    const g = gluggi(o);
    assert.equal(g.B.skjalHtml(CO, rod()), '', heiti + ': ekkert nýtt skjal');
    assert.equal(await g.B.pdfBlob(CO, rod()), 'GAMALT-PDF', heiti);
    assert.ok(g.textar.includes('BRUNAVIÐVÖRUNARKERFIS') && g.textar.includes('ATHUGASEMDIR OG ÁBENDINGAR'), heiti + ': gamli smiðurinn teiknaði');
    assert.equal(g.vandamal.length, 0, heiti + ': ekkert atvik, þetta er val');
  }
  const g = gluggi();
  g.S.pdfBlob = async () => { throw new Error('Skjalið teiknaðist autt. ' + 'x'.repeat(400)); };
  assert.equal(await g.B.pdfBlob(CO, rod()), 'GAMALT-PDF');
  assert.equal(g.vandamal.length, 1);
  assert.match(g.vandamal[0], /^skjalasnid_pdf_brast: brunakerfisskýrsla 26-0001 \(co 7\): Skjalið teiknaðist autt\./);
  assert.ok(g.vandamal[0].length < 'skjalasnid_pdf_brast: brunakerfisskýrsla 26-0001 (co 7): '.length + 161, 'villan er stytt í 160 stafi');
});

test('blaðið sem 274 gerir smellanlegt er óbreytt þótt sniðið sé virkt', () => {
  const nytt = gluggi().B.renderSheet(CO, rod()), gamalt = gluggi({ an604: true }).B.renderSheet(CO, rod());
  assert.equal(nytt, gamalt);
  assert.match(nytt, /^<div class="_bksr">/); assert.match(nytt, /data-bi="1"/); assert.match(nytt, /data-rv="fail"/); assert.match(nytt, /BRUNAVIÐVÖRUNARKERFIS/);
});

test('forskoðun og prentun í yfirlaginu: nýja skjalið í ramma, gamla leiðin til vara, formið ósnert', () => {
  assert.match(s273, /function buildPdfBlob\(\)/); assert.match(s273, /function gamlaPdfBlob\(\)/);
  assert.match(s273, /window\.print\(\)/, 'gamla prentleiðin stendur til vara');
  assert.match(s273, /srcdoc/, 'nýja skjalið er í eigin ramma með eigin stíla, formið deilir engu með því');
  assert.match(s273, /if \(!work\) /, 'vinnusvæðið er ekki endurteiknað þegar skipt er yfir í skýrsluna');
  // verð, drög og reikningar eru ósnert: sömu útflutningar og áður
  const B = gluggi().B;
  ['adstod', 'linuMunur', 'linuStada', 'openFlow', 'openForm', 'stofnaDrog', 'endurreikna', 'openPriceEditor', 'renderSheet', 'rebuildPdf', 'pdfBlob', 'verdlistiMedTegund', 'nyttLinur', 'tegAgiskun', 'samraemaNytt', 'merkjaSleppt', 'radaLinum', 'priceItems', 'savePriceItems']
    .forEach((k) => assert.equal(typeof B[k], 'function', 'útflutningur stendur: ' + k));
});
