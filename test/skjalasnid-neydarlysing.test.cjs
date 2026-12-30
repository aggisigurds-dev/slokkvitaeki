// Skoðunarskýrsla neyðarlýsingar (592) í nýja útlitinu (604 Skjalasnið) — 30.12.2026.
// Keyrsla: node --test test/skjalasnid-neydarlysing.test.cjs. Öll nöfn, númer og tölur eru tilbúin; ekkert fer á netið né í grunn.
//
// Það sem prófin verja:
//   1. Nýja skjalið (NeydarSkyrslaPdf.html) ber ALLT sem efni() skilar og gamla teikningin prentar, með sömu skilyrðum.
//   2. bua() skilar Blob eins og áður og vista() skilar slóðinni; 591 les hvort tveggja.
//   3. Neyðarleiðin: án 604, með neyðarrofanum eða þegar teikningin bregst kemur gamla jsPDF-skýrslan. Vistun stoppar aldrei á útlitinu.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROT = path.join(__dirname, '..');
const les = (p) => fs.readFileSync(path.join(ROT, p), 'utf8');
const s541 = les('js/patches/541-uda-skyrsla-pdf.js'), s602 = les('js/patches/602-brunavarnasamningur.js'), s604 = les('js/patches/604-skjalasnid.js'), s592 = les('js/patches/592-neydar-skyrsla-pdf.js');
const MYND = 'data:image/png;base64,iVBORw0KGgo=', LJOSMYND = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';

// o.an541 / o.an602 / o.an604: skráin ekki hlaðin · o.stillingar: app_settings · o.mynd: skoðunarmaðurinn á undirskriftarmynd
function gluggi(o) {
  o = o || {};
  const noop = () => {};
  const el = () => ({ id: '', textContent: '', innerHTML: '', style: { setProperty: noop }, dataset: {}, classList: { add: noop, remove: noop, toggle: noop, contains: () => false }, appendChild: noop, addEventListener: noop, setAttribute: noop, querySelector: () => el(), querySelectorAll: () => [], remove: noop });
  const textar = [], vandamal = [], upp = [];
  function jsPDF() {
    const d = {};
    ['setFont', 'setFontSize', 'setTextColor', 'setDrawColor', 'setLineWidth', 'setFillColor', 'rect', 'line', 'addImage', 'addPage', 'setPage'].forEach((m) => { d[m] = noop; });
    d.text = (s) => { (Array.isArray(s) ? s : [s]).forEach((x) => textar.push(String(x))); };
    d.splitTextToSize = (s) => [String(s)];
    d.getNumberOfPages = () => 1;
    d.output = () => 'GAMALT-PDF';
    return d;
  }
  const document = { readyState: 'complete', addEventListener: noop, dispatchEvent: noop, getElementById: () => null, createElement: el, head: el(), body: el(), documentElement: { dataset: {}, appendChild: noop } };
  const w = { document, console: { log: noop, warn: noop, error: noop }, setTimeout: () => 0, clearTimeout: noop, addEventListener: noop, fetch: () => Promise.reject(new Error('ekkert net')), jspdf: { jsPDF },
    location: { origin: 'https://example.is' }, logProblem: (k, t) => vandamal.push(k + ': ' + t), AppSettings: { path: (l) => (o.stillingar || {})[l] },
    UttektUndirritun: { fyrir: (n) => (o.mynd && n === 'Prófari' ? MYND : ''), teiknaPdf: () => false },
    DB: { sb: { storage: { from: (b) => ({ upload: async (p, blob, opt) => { upp.push({ b, p, blob, opt }); return { error: null }; } }) } } },
    Promise, Date, URL, Blob, atob, btoa, CustomEvent: function () {}, MutationObserver: function () { this.observe = noop; } };
  w.window = w;
  vm.createContext(w);
  if (!o.an541) vm.runInContext(s541, w, { filename: '541.js' });
  if (!o.an602) vm.runInContext(s602, w, { filename: '602.js' });
  if (!o.an604) vm.runInContext(s604, w, { filename: '604.js' });
  vm.runInContext(s592, w, { filename: '592.js' });
  return { w, NP: w.NeydarSkyrslaPdf, S: w.Skjalasnid, textar, vandamal, upp };
}

const CO = { nafn: 'Dæmi ehf.', heimilisfang: 'Prófgata 1', postnumer: '000' };
const BR = { felag: 'Prófélagið ehf.', heimili: 'Prófgata 9, 000 Prófbær', simi: '000 0000', netfang: '' };
const rod = (v) => ({ id: 31, doc_date: '2026-12-20', customer_name: 'Dæmi ehf.', skyrsla_vidbot: Object.assign({
  profun: 'sjon', madur: 'Prófari', ljos_alls: 20, kerfi: { tegund: 'stok', teikning: 'E-101', loggilding: 'L-0000' },
  svaedi: [{ st: '1. hæð', fj: 12, kv: 12, m60: null, lux: '1,2', v: 'ok' }, { st: '2. hæð', fj: 8, kv: null, m60: null, lux: '', v: 'ath' }, { st: '', fj: null, v: '' }],
  fravik: [{ nr: 'L-16', st: 'Stigahús', lys: 'Rafhlaða ónýt', lokid: '' }, { nr: 'L-03', st: 'Gangur', lys: 'Pera skipt', lokid: '2026-12-21' }],
  nota: 'Skipta þarf um rafhlöðu í L-16.', nid: 'ath' }, v || {}) });
const ctx = (v) => Object.assign({ co: CO, br: BR }, v || {});
const an = (h) => h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/data:[^"')]+/g, '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/\s+/g, ' ');

test('nýja skjalið ber allt sem skýrslan prentar í dag', () => {
  const { NP } = gluggi();
  assert.equal(typeof NP.html, 'function', 'NeydarSkyrslaPdf.html er til');
  const e = NP.efni(rod(), ctx()), h = NP.html(e), t = an(h);
  assert.match(h, /^<!DOCTYPE html>/);
  assert.match(h, /<title>Skoðunarskýrsla neyðarlýsingar — Dæmi ehf\.<\/title>/);
  assert.equal((h.match(/<div class="sida"/g) || []).length, 1, 'ein síða í smíðinni; sniðið skiptir henni sjálft þegar efnið er langt');
  ['Skoðunarskýrsla', 'Neyðarlýsing', '20/12/2026', 'Sjónræn ástandsyfirferð, samantekt eftir hæðum og svæðum.', 'Byggingarreglugerð 112/2012, gr. 9.4.12.',
    'Fyrirtæki / löggilding', 'Prófélagið ehf. / L-0000', 'Skoðunaraðili: Prófari', 'Heiti byggingar', 'Dæmi ehf.', 'Prófgata 1, 000',
    'Grunnupplýsingar', 'Dagsetning skoðunar', 'Teikninganúmer', 'E-101', 'Tegund kerfis', 'Stök ljós', 'Fjöldi ljósa alls',
    'Viðmið um virkni og birtustig (byggingarreglugerð og ÍST EN 1838)', 'Kveiking: 50 % birta innan 5 sekúndna og full birta innan 60 sekúndna frá straumrofi. Lágmarksending 60 mínútur.',
    'Birta: 1 lux í miðlínu flóttaleiðar, 5 lux í tröppum, stigahúsum og við slökkvibúnað og handboða, 0,5 lux í opnum rýmum yfir 60 m².',
    'Samantekt eftir hæðum og svæðum', 'Hæð / svæði', 'Fjöldi ljósa', 'Kveiking í lagi', '60 mín. í lagi', 'Lægsta birta', 'Staða',
    '1. hæð', '12 / 12', 'ekki prófað', '1,2 lux', 'Í lagi', '2. hæð', 'ekki mælt', 'Frávik', '(ónefnt svæði)', 'Ekki metið', 'Ljós alls',
    'Frávik og bilanir', 'Ljósnúmer', 'Nákvæm staðsetning', 'Lýsing', 'Úrbótum lokið', 'L-16', 'Stigahús', 'Rafhlaða ónýt', 'Ólokið', 'L-03', 'Gangur', 'Pera skipt', '21/12/2026',
    'Almennar athugasemdir', 'Skipta þarf um rafhlöðu í L-16.',
    'Niðurstaða og undirritun', 'Niðurstaða', 'ÞARFNAST ÚRBÓTA',
    'Skoðunin var sjónræn ástandsyfirferð nema þar sem prófun er skráð. „Ekki prófað“ og „ekki mælt“ merkir að próf eða ljósmæling fór ekki fram á svæðinu.',
    'Viðgerðir, varahlutir og rafhlöðuskipti eru ekki innifalin. Skýrslan kemur ekki í stað staðfestingar rafvirkjameistara til slökkviliðs. Hana skal varðveita í öryggis- og viðhaldsbók byggingar ásamt teikningum af neyðarlýsingu.',
    'Undirskrift skoðunaraðila', 'Prófari', 'Móttekið af eiganda / umsjónaraðila',
    'Prófélagið ehf. · Prófgata 9, 000 Prófbær · sími 000 0000'
  ].forEach((s) => assert.ok(t.includes(s), 'vantar: ' + s));
  // öll gildi úr efni(): grunnupplýsingar, svæði, frávik
  e.grunnur.forEach((p) => assert.ok(t.includes(p[1]), 'grunnupplýsingar: ' + p[0] + ' = ' + p[1]));
  e.svaedi.forEach((r) => r.forEach((c) => assert.ok(t.includes(c), 'svæði: ' + c)));
  e.fravik.forEach((r) => r.forEach((c) => assert.ok(t.includes(c), 'frávik: ' + c)));
  assert.match(h, /Ljós alls<\/td><td class="c"><b>20<\/b>/);
  // frávik eru rauð eins og áður: staða svæðis, ólokin úrbót, niðurstaðan
  assert.match(h, /<b class="ek">Frávik<\/b>/); assert.match(h, /<b class="ek">Ólokið<\/b>/); assert.match(h, /<b class="ek">ÞARFNAST ÚRBÓTA<\/b>/);
  assert.ok(!/class="ek">(Í lagi|21\/12\/2026|Ekki metið)</.test(h));
  assert.ok(!t.includes('Myndir'), 'engar myndir → enginn myndakafli');
  assert.ok(!/data-pdf-texti="les"/.test(h), 'enginn lesari les þessa skýrslu: venjulegt textalag');
});

test('skilyrtir textar: tómar töflur, engin nóta, full prófun, óskráð niðurstaða', () => {
  const { NP } = gluggi();
  const tomt = an(NP.html(NP.efni(rod({ svaedi: [], fravik: [], nota: '', nid: '', madur: '', ljos_alls: 0, kerfi: {} }), ctx())));
  ['Engin svæði skráð.', 'Engin frávik skráð.', 'Engar athugasemdir skráðar.', 'EKKI SKRÁÐ', 'óskráð', 'Skoðunaraðili: —', 'Undirskrift skoðunaraðila'].forEach((s) => assert.ok(tomt.includes(s), 'vantar: ' + s));
  ['Ljós alls', 'Hæð / svæði', 'Ljósnúmer', ' / L-0000'].forEach((s) => assert.ok(!tomt.includes(s), 'á ekki að prentast: ' + s));
  const full = NP.html(NP.efni(rod({ profun: 'full', nid: 'ok', fravik: [] }), ctx()));
  assert.ok(an(full).includes('KERFI UPPFYLLIR KRÖFUR')); assert.ok(an(full).includes('Reglubundið eftirlit, samantekt eftir hæðum og svæðum.'));
  assert.ok(!an(full).includes('Skoðunin var sjónræn'), 'fyrirvarinn um sjónskoðun fylgir aðeins sjónskoðun');
  assert.ok(!/class="ek">KERFI/.test(full));
  assert.ok(an(NP.html(NP.efni(rod({ nid: 'ok' }), ctx()))).includes('ENGIN FRÁVIK VIÐ SJÓNSKOÐUN'));
  // fótur án upplýsinga um félagið: engin tóm lína
  assert.ok(!/<div class="at"><\/div>/.test(NP.html(NP.efni(rod(), ctx({ br: { felag: '', heimili: '', simi: '', netfang: '' } })))));
});

test('undirskrift og myndir: data-slóðir, tvær myndir í röð, myndatextinn númeraður', () => {
  const med = gluggi({ mynd: true }), e = med.NP.efni(rod(), ctx({ myndir: [{ url: LJOSMYND, w: 4, h: 3, texti: '1. hæð' }, { url: LJOSMYND, w: 3, h: 4, texti: 'Frávik L-16, Stigahús' }, { url: LJOSMYND, w: 4, h: 3, texti: 'Almenn mynd' }, { url: '', w: 1, h: 1, texti: 'engin slóð' }] }));
  const h = med.NP.html(e), t = an(h);
  assert.equal((h.match(/<img src="data:image\/png;base64,iVBORw0KGgo=" alt="Undirskrift">/g) || []).length, 1, 'undirskriftarmynd skoðunarmanns á línunni');
  ['Myndir', 'Mynd 1: 1. hæð', 'Mynd 2: Frávik L-16, Stigahús', 'Mynd 3: Almenn mynd'].forEach((s) => assert.ok(t.includes(s), 'vantar: ' + s));
  assert.ok(!t.includes('engin slóð'), 'mynd án slóðar fellur út eins og í efni()');
  assert.equal((h.match(/<img src="data:image\/jpeg;base64,\/9j\/4AAQSkZJRg=="/g) || []).length, 3);
  assert.ok(!/<img[^>]+src="(?!data:)/.test(h), 'allar myndir eru data-slóðir (teiknarinn sækir ekkert)');
  // myndirnar eru línur í töflu: þannig skiptir sniðið kaflanum á milli síðna þegar þær eru margar
  assert.equal((h.match(/<tr class="ne-mr">/g) || []).length, 2, 'tvær í röð');
  assert.ok(!/alt="Undirskrift"/.test(gluggi().NP.html(e)), 'án skráðrar myndar stendur nafnið eitt');
});

test('PDF: nýja útlitið þegar sniðið er virkt; bua skilar Blob og vista slóðinni eins og áður', async () => {
  const g = gluggi(); let fekk = '';
  const svar = new Blob(['%PDF-nytt'], { type: 'application/pdf' });
  g.S.pdfBlob = async (html) => { fekk = html; return svar; };
  const e = g.NP.efni(rod(), ctx());
  assert.equal(await g.NP.bua(e), svar, 'Blob teiknarans fer óbreyttur til kallarans');
  assert.equal(fekk, g.NP.html(e));
  assert.equal(g.textar.length, 0, 'gamli smiðurinn var ekki kallaður'); assert.equal(g.vandamal.length, 0);
  const slod = await g.NP.vista(7, rod(), ctx({ k: '2026' }));
  assert.match(slod, /^samningar\/neydarlysing-skyrslur\/7\/2026_[^/]+\.pdf$/);
  assert.equal(g.upp.length, 1); assert.equal(g.upp[0].blob, svar); assert.equal(g.upp[0].b, 'samningar'); assert.equal('samningar/' + g.upp[0].p, slod);
  // nýja leiðin þarf ekki verkfæri 541 til að teikna
  const an541 = gluggi({ an541: true }); an541.S.pdfBlob = async () => svar;
  assert.equal(await an541.NP.bua(an541.NP.efni(rod(), ctx())), svar);
});

test('neyðarleiðin: án 604, með neyðarrofanum eða þegar teikningin bregst kemur gamla skýrslan', async () => {
  for (const [heiti, o] of [['604 vantar', { an604: true }], ['602 vantar', { an602: true }], ['neyðarrofi', { stillingar: { skjalasnid: { gamalt: true } } }]]) {
    const g = gluggi(o);
    assert.equal(await g.NP.bua(g.NP.efni(rod(), ctx())), 'GAMALT-PDF', heiti);
    assert.ok(g.textar.includes('SKOÐUNARSKÝRSLA NEYÐARLÝSINGAR') && g.textar.includes('5. Niðurstaða og undirritun'), heiti + ': gamli smiðurinn teiknaði');
    assert.equal(g.vandamal.length, 0, heiti + ': ekkert atvik, þetta er val');
  }
  const g = gluggi();
  g.S.pdfBlob = async () => { throw new Error('Skjalið teiknaðist autt. ' + 'x'.repeat(400)); };
  assert.match(await g.NP.vista(7, rod(), ctx({ k: '2026' })), /^samningar\/neydarlysing-skyrslur\/7\/2026_/, 'vistunin stoppar ekki');
  assert.equal(g.upp[0].blob, 'GAMALT-PDF');
  assert.equal(g.vandamal.length, 1);
  assert.match(g.vandamal[0], /^skjalasnid_pdf_brast: neyðarlýsingarskýrsla co 7: Skjalið teiknaðist autt\./);
  assert.ok(g.vandamal[0].length < 'skjalasnid_pdf_brast: neyðarlýsingarskýrsla co 7: '.length + 161, 'villan er stytt í 160 stafi');
  // gamla leiðin án verkfæra 541 kastar sömu villu og áður
  await assert.rejects(() => gluggi({ an541: true, an604: true }).NP.bua({}), /PDF-verkfærin \(541\)/);
});

test('efni() og teikna() eru óbreytt og allir útflutningar standa', () => {
  const { NP } = gluggi();
  ['efni', 'teikna', 'myndalisti', 'bua', 'vista', 'eyda', 'slod', 'erOkkarSlod', 'html'].forEach((k) => assert.equal(typeof NP[k], 'function', 'útflutningur stendur: ' + k));
  assert.equal(NP.BUCKET, 'samningar'); assert.equal(NP.FOLDER, 'neydarlysing-skyrslur'); assert.equal(NP.version, '592');
  assert.deepEqual(Object.keys(NP.efni(rod(), ctx())), ['titill', 'undir', 'grunnur', 'vidmid', 'svaedi', 'alls', 'fravik', 'nota', 'nid', 'nidTexti', 'fyrirvari', 'myndir', 'felag', 'madur', 'fotur']);
  assert.match(s592, /function teikna\(doc, e, logo\)/);
});
