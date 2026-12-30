// Skjalasnið (604): eitt útlit á öll skjöl sem kerfið býr til, og úttektarskýrslan (168) í því — 30.12.2026.
// Agnar: „fyndu kanski öll skjöl, skjalagerð í kerfinu og samræmdu útlitið á þeim öllum" · „megi bara keyra í gegn að setja þetta á allt".
// Keyrsla: node --test test/skjalasnid.test.cjs. Öll nöfn, kennitölur og tölur hér eru tilbúin; ekkert fer á netið né í grunn.
//
// Það sem prófin verja:
//   1. Sniðið sjálft: síða, kort, tafla, samtölur, falinn lestexti, og að skjalið stilli sig sjálft (snida fylgir því).
//   2. Úttektarskýrslan ber SAMA efni og áður, í nýja útlitinu.
//   3. TEXTALAG PDF-skjalsins er óbreytt fyrir lesarana: lokaathugun reiknings, Drive-lesarinn og búnaðarlesari Brunahólfs lesa
//      tækjafjölda, mánuð, kennitölu, „Annað", „Fyrir hönd" og „Skoðunaraðili" úr textanum. Brotni það lesa þeir 0 tæki.
//   4. Neyðarleiðin: bregðist nýja PDF-teikningin fer skýrslan út í gamla útlitinu. Hún stoppar aldrei.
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
const s168 = les('js/patches/168-company-inspection-report.js');

// Gluggi með því sem skrárnar þurfa við hleðslu. `o.an602`: sniðið hlaðið án samningsformsins. `o.stillingar`: app_settings.
function gluggi(o) {
  o = o || {};
  const hnutur = () => ({ style: {}, appendChild() {}, setAttribute() {}, remove() {} });
  const document = { getElementById: () => null, createElement: hnutur, addEventListener() {}, head: hnutur(), documentElement: { dataset: {}, appendChild() {} }, body: { classList: { contains: () => false }, appendChild() {} } };
  const vandamal = [];
  const window = { addEventListener() {}, location: { origin: 'https://example.is' }, logProblem: (k, t) => vandamal.push(k + ': ' + t),
    AppSettings: { path: l => (o.stillingar || {})[l] } };
  const ctx = { window, document, console: { log() {}, warn() {}, error() {} }, setTimeout: () => 0, clearTimeout() {}, Promise, Date, URL, Blob, atob, btoa };
  vm.createContext(ctx);
  if (!o.an602) vm.runInContext(s602, ctx);
  if (!o.an604) vm.runInContext(s604, ctx);
  vm.runInContext(s168, ctx);
  return { window, vandamal };
}
const G = gluggi(), S = G.window.Skjalasnid, R = G.window.CompanyInspectionReport;
const an = h => h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/data:[^"')]+/g, '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const af = h => h.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
// Textalag PDF-skjalsins eins og teiknarinn (602 pdfAfSkjali) býr það til á síðu með data-pdf-texti="les":
// aðeins .les og [data-les], í röð skjalsins, hver lína fyrir sig.
function textalag(html) {
  const ut = []; const re = /<span class="les">([\s\S]*?)<\/span>|<(\w+)[^>]*\sdata-les="1"[^>]*>([\s\S]*?)<\/\2>/g; let m;
  const b = html.replace(/<script[\s\S]*?<\/script>/g, '');
  while ((m = re.exec(b))) ut.push(af((m[1] != null ? m[1] : m[3]).replace(/<[^>]+>/g, '')));
  return ut.join('\n');
}
const samhengi = v => Object.assign({
  co: { id: 7, nafn: 'Dæmi & synir ehf.', kennitala: '000000-0000', heimilisfang: 'Prófgata 1, 000 Prófbær' },
  counts: { lettvatn: 7, duft_small: 0, duft_big: 3, co2_small: 1, co2_big: 1, slang: 1, teppi: 0, reyk: 0 },
  annad: 'Öll 12 slökkvitæki yfirfarin og vottuð í lagi.\nBrunaslanga prófuð á fullum þrýstingi.', athugasemdir: 'Engar athugasemdir',
  skodunaradili: 'Prófari', undirritun: 'Agnar Sigurðsson', undirskrift: '', monthPhrase: 'í Nóvember 2026', ar: 2026, monthIdx: 11
}, v || {});

test('sniðið er virkt þegar samningsformið (602) er hlaðið, og slökkt með einni stillingu', () => {
  assert.strictEqual(S.virkt(), true);
  assert.strictEqual(gluggi({ an602: true }).window.Skjalasnid.virkt(), false, 'án 602 er ekkert útlit til að sækja');
  assert.strictEqual(gluggi({ stillingar: { skjalasnid: { gamalt: true } } }).window.Skjalasnid.virkt(), false, 'neyðarrofinn');
});

test('síða: haus, pilla með dagsetningu, yfirskrift, titill og efni; texti er alltaf öruggur', () => {
  const h = S.sida({ heiti: 'Próf', pilla: '30.12.2026', eb: 'Yfirskrift', titill: 'Titill <b>', haegri: '<b>#12</b>', efni: '<p>efni</p>', k: 0.5 });
  assert.match(h, /^<div class="sida" [^>]*data-k="0.5"/);
  assert.match(h, /<div class="pi" data-d="30\.12\.2026">30\.12\.2026<\/div>/, 'snida les data-d þegar hún bætir síðutali við');
  assert.ok(h.includes('<div class="eb">Yfirskrift</div><h1>Titill &lt;b&gt;</h1>')); assert.ok(h.includes('<div class="th"><b>#12</b></div>'));
  assert.ok(h.includes('<main><p>efni</p></main><footer></footer>')); assert.ok(h.includes('<span>Slökkvitæki ehf.</span>'));
  assert.ok(!S.sida({ felag: 'bh', eb: 'x', titill: 'y', efni: '' }).includes('Slökkvitæki ehf.'), 'Brunahólfsskjal ber aðeins merkið');
  assert.match(S.sida({ eb: 'x', titill: 'y', efni: '', lesTexti: true }), /data-pdf-texti="les"/);
});

test('byggingareiningar: kort eru númeruð frá 1 í hverju skjali, tafla ber hausa og flokka, samtölur enda á stóru línunni', () => {
  S.nytt(); const a = S.kort('Fyrsta', 'x'), b = S.kort('Önnur', 'y', { haegri: 'hægri' }), c = S.kort('Án númers', 'z', { nr: false });
  assert.ok(a.includes('<i>1</i> <h2>Fyrsta</h2>')); assert.ok(b.includes('<i>2</i> <h2>Önnur</h2><span class="kx">hægri</span>')); assert.ok(!/<i>/.test(c));
  S.nytt(); assert.ok(S.kort('Aftur', '').includes('<i>1</i>'));
  S.nytt(); assert.strictEqual(S.kort('', '<p>x</p>'), '<div class="kort"><p>x</p></div>', 'kort án heitis hefur engan haus'); assert.ok(S.kort('Næsta', '').includes('<i>1</i>'), 'og tekur ekkert númer');
  assert.strictEqual(S.athugasemd(['Lína A & B', '', 'Lína C']), '<div class="at">Lína A &amp; B<br>Lína C</div>'); assert.strictEqual(S.athugasemd('Ein'), '<div class="at">Ein</div>');
  assert.match(s604, /if \(h && !\/, framhald\$\/\.test\(h\.textContent\)\) h\.textContent \+= ', framhald'/, '„, framhald“ hleðst ekki upp þegar framhaldskort skiptist aftur');
  const t = S.tafla(['Lýsing', ['Magn', 'r']], [{ fy: 'Efni' }, ['A & B', '2'], { kl: 'al', c: ['Alls', { h: '<b>2</b>' }] }], { breiddir: ['', '80px'], kl: 'tt' });
  assert.ok(t.startsWith('<table class="tf tt"><colgroup><col><col style="width:80px"></colgroup><thead><tr><th>Lýsing</th><th class="r">Magn</th></tr></thead>'));
  assert.ok(t.includes('<tr class="fy"><td colspan="2">Efni</td></tr><tr><td>A &amp; B</td><td class="r">2</td></tr><tr class="al"><td>Alls</td><td class="r"><b>2</b></td></tr>'));
  const s = S.samtolur([['Samtals án vsk', '1.000 kr'], ['Vsk', '240 kr'], ['Til greiðslu', '1.240 kr']]);
  assert.ok(s.endsWith('<div class="r alls"><span>Til greiðslu</span><b>1.240 kr</b></div></div></div>'));
  assert.strictEqual(S.kr(1234567), '1.234.567 kr'); assert.strictEqual(S.kr(-73264), '−73.264 kr'); assert.strictEqual(S.kr(0), '0 kr');
});

test('falinn lestexti: ein lína í senn, í skjalaröð, og sést ekki á blaðinu', () => {
  assert.strictEqual(S.les('A < B'), '<span class="les">A &lt; B</span>');
  assert.strictEqual(S.les(['lína 1', '', 'lína 2']), '<span class="les">lína 1\nlína 2</span>', 'margar línur í einum reit: hver á sinni línu í textalaginu');
  assert.strictEqual(S.les(''), '');
  const regla = (/\.les\{[^}]*\}/.exec(S.css()) || [''])[0];
  assert.match(regla, /position:absolute!important;white-space:pre!important;color:transparent!important;font:400 6px/, 'smátt letur: lengsta línan verður að rúmast á blaðinu');
  assert.ok(/\.ad span\{color:/.test(S.css()), 'forsendan: stílar samningsins lita span í aðilakorti, og lestextinn er span þar');
});

test('heilt skjal: letur, stílar samningsins, og skrifta sem stillir þéttleika og síðuskipti í skjalinu sjálfu', () => {
  const d = S.skjal({ titill: 'Próf — Dæmi ehf.', sidur: [S.sida({ eb: 'a', titill: 'b', efni: 'c' })] });
  assert.ok(d.startsWith('<!DOCTYPE html><html lang="is"><head><meta charset="utf-8"><title>Próf — Dæmi ehf.</title><link href="https://fonts.googleapis.com/css2?family=Poppins'));
  assert.ok(d.includes('.sida{--k:0;--z:1;width:210mm;height:296.8mm'), 'stílar 602 fylgja'); assert.ok(d.includes('.tf{width:100%'), 'viðbótarstílar sniðsins fylgja');
  assert.match(d, /<script>\(function\(\)\{var s=function snida\(d\)/); assert.ok(d.endsWith('</script></body></html>'));
  // Letrið má aldrei stöðva skriftuna. Stílblað á undan skriftu stöðvar hana þar til það er komið: svari letrið seint skiptist skjalið þá ekki
  // á síður og langur listi klippist þegjandi við blaðbrún (sást 30.12.2026 á 43 lína verðskrá í glugga þar sem letrið kom aldrei).
  // media="print" gerir stílblaðið óháð skriftunni og onload kveikir á því á skjá. Hlekkurinn er áfram einn og á sama stað:
  // PDF-leiðin skiptir honum út fyrir innfellda letrið.
  const L = 'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&amp;display=swap';
  assert.ok(d.includes('</title><link href="' + L + '" rel="stylesheet" media="print" onload="this.media=\'all\'"><style>'), 'leturhlekkurinn stöðvar ekki skriftuna');
  assert.strictEqual((d.match(/<link /g) || []).length, 1, 'einn hlekkur'); assert.strictEqual((d.match(/<\/style>/g) || []).length, 1, 'ein stílblokk');
  assert.ok(d.includes('m=function(){s(document)},f=function(){m();try{Promise.all(') && d.includes('.then(m,m)}catch(e){}};f();addEventListener("load",f)})()'), 'mælt strax og aftur þegar letrið er komið; load endurtekur hvort tveggja');
  assert.strictEqual((d.match(/<script>/g) || []).length, 1, 'ein skrifta: PDF-teiknarinn fjarlægir hana með anSkriftu');
  assert.ok(S.skjal({ titill: 'x', sidur: [], css: '.xx-a{color:red}' }).includes('text-transform:none!important}.xx-a{color:red}</style>'), 'aukastílar skjalsins koma á eftir stílum sniðsins');
  assert.ok(!/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(S.skjal({ titill: 'x', sidur: [S.sida({ eb: 'a', titill: 'b', efni: 'lína\u0001\u000Bmeð stýritáknum' })] })), 'stýritákn felldu PDF-teikninguna');
});

test('PDF-leiðin fjarlægir hverja skriftu fyrir sig og heldur efninu á milli þeirra', () => {
  assert.strictEqual(S.anSkrifta('<p>a</p><script>1</script><p>b</p><script type="x">2</script><p>c</p><noscript><style>@import url("x");</style></noscript>'), '<p>a</p><p>b</p><p>c</p>');
  assert.match(s604, /fr\.srcdoc = anSkrifta\(txt\)/, 'iRamma notar eigin hreinsun: anSkriftu í 602 tekur allt frá fyrstu skriftu til þeirrar síðustu');
  const d = S.skjal({ titill: 'x', sidur: [S.sida({ eb: 'a', titill: 'b', efni: 'c' })] }), hreint = S.anSkrifta(d).replace(/<link [^>]*>/, () => '<style>LETUR</style>');
  assert.ok(hreint.includes('</title><style>LETUR</style><style>') && !/<link|<script|<noscript|@import/.test(hreint), 'innfellda letrið kemur í stað hlekksins og ekkert sækir af netinu');
});

test('aðilakortið má standa eitt', () => {
  const a = S.adilar({ eb: 'Viðskiptavinur', nafn: 'Dæmi ehf.', linur: ['kt. 111111-1119'] });
  assert.strictEqual((a.match(/class="eb"/g) || []).length, 1); assert.ok(a.includes('<b>Dæmi ehf.</b>') && a.startsWith('<div class="ad">'));
});

test('úttektarskýrslan í nýja útlitinu ber sama efni og áður', () => {
  const h = R.buildReportHtml(samhengi()), t = an(h);
  assert.ok(h.includes('class="sida buid"') || h.includes('class="sida"'), 'nýja sniðið'); assert.ok(!/font-family:\s*Arial/.test(h), 'gamla útlitið er farið');
  for (const x of ['Úttektarskýrsla', 'Úttekt á slökkvitækjum og brunaslöngum', 'Nóvember 2026', 'Slökkvitæki ehf.', 'kt. 600508-0400', 'Helluhrauni 10, 220 Hafnarfjörður', 'Sími 565 4080',
    'Dæmi & synir ehf.', 'kt. 000000-0000', 'Prófgata 1, 000 Prófbær', 'Skýrsla vegna úttektar á brunaslöngum, slökkvitækjum og öðrum búnaði (ef við á).',
    'Tæki voru yfirfarin af Slökkvitæki ehf í Nóvember 2026.', 'Slökkvitæki léttvatn 6-9 ltr.', 'Slökkvitæki duft 2 kg.', 'Slökkvitæki duft 6-12 kg.', 'Slökkvitæki Co₂ 2 kg.', 'Slökkvitæki Co₂ 5 kg.',
    'Brunaslöngur', 'Eldvarnarteppi', 'Reykskynjarar', 'Annað', 'Öll 12 slökkvitæki yfirfarin og vottuð í lagi.', 'Athugasemdir', 'Engar athugasemdir', 'Fyrir hönd Slökkvitæki ehf', 'Agnar Sigurðsson', 'Skoðunaraðili', 'Prófari'])
    assert.ok(t.includes(x), 'vantar: ' + x);
  assert.ok(!/undefined|null|NaN/.test(t), t);
  assert.match(h, /<tr><td>[^]*?<b>Slökkvitæki léttvatn 6-9 ltr\.<\/b><\/td><td class="c">7<\/td>/, 'talan stendur í sínum dálki');
  assert.match(h, /<tr class="da"><td>[^]*?Slökkvitæki duft 2 kg\.<\/td>/, 'tegund sem er ekki á staðnum er dauf lína');
});

test('undirskriftarmyndin fer á skýrsluna þegar hún er til, og engin þegar hún er það ekki', () => {
  const mynd = 'data:image/png;base64,AAAA';
  assert.ok(R.buildReportHtml(samhengi({ undirskrift: mynd })).includes('<img src="' + mynd + '" alt="Undirskrift">'));
  assert.ok(!/alt="Undirskrift"/.test(R.buildReportHtml(samhengi())));
});

test('textalag PDF-skjalsins er eins og í gamla skjalinu: sömu línur í sömu röð', () => {
  const h = R.buildReportHtml(samhengi());
  assert.match(h, /<div class="sida[^"]*"[^>]*data-pdf-texti="les"/, 'aðeins lestextinn fer í textalagið, annars teldust tækin tvisvar');
  assert.deepStrictEqual(textalag(h).split('\n'), [
    'Helluhrauni 10, 220 Hafnarfjörður', 'Sími: 565 4080, kt. 600508-0400',
    'Skýrsla vegna úttektar á brunaslöngum, slökkvitækjum og öðrum búnaði (ef við á) hjá fyrirtækinu',
    'Dæmi & synir ehf., Prófgata 1, 000 Prófbær  kt: 000000-0000',
    'Tæki voru yfirfarin af Slökkvitæki ehf í Nóvember 2026',
    'Slökkvitæki léttvatn 6-9 ltr. Fjöldi: 7 Í lagi: Já', 'Slökkvitæki duft 2 kg. Fjöldi: x Í lagi: x', 'Slökkvitæki duft 6-12 kg. Fjöldi: 3 Í lagi: Já',
    'Slökkvitæki Co2 2 kg. Fjöldi: 1 Í lagi: Já', 'Slökkvitæki Co2 5 kg. Fjöldi: 1 Í lagi: Já', 'Brunaslöngur Fjöldi: 1 Í lagi: Já', 'Eldvarnarteppi Fjöldi: x Í lagi: x', 'Reykskynjarar Fjöldi: x Í lagi: x',
    'Annað:', 'Öll 12 slökkvitæki yfirfarin og vottuð í lagi.', 'Brunaslanga prófuð á fullum þrýstingi.', 'Athugasemdir:', 'Engar athugasemdir',
    'Fyrir hönd Slökkvitæki ehf', 'Agnar Sigurðsson', 'Skoðunaraðili: Prófari']);
});

test('lesararnir lesa nýju skýrsluna rétt: lokaathugun reiknings, Drive-lesarinn og búnaðarlesari Brunahólfs', () => {
  const t = textalag(R.buildReportHtml(samhengi()));
  // 1) lokaathugun áður en krafa fer út (tools/reikningur-lokaathugun.cjs)
  const L = require('../tools/reikningur-lokaathugun.cjs'), Q = L.lesaSkyrsluTexta(t);
  assert.strictEqual(Q.kts.length, 1, 'kennitala kúnnans ein, ekki okkar: ' + Q.kts); assert.strictEqual(Q.kts[0].replace('-', ''), '0000000000');
  assert.strictEqual(Q.taeki, 13, '7 + 3 + 1 + 1 + 1'); assert.ok(Q.hand.startsWith('Öll 12 slökkvitæki')); assert.ok(Q.undirritun.startsWith('Agnar Sigurðsson'));
  assert.match(t, /Skoðunaraðili:\s*\S/); assert.strictEqual((t.match(/Fyrir hönd[^\n]*\n\s*([^\n]*)/) || [])[1], 'Agnar Sigurðsson');
  const sm = t.match(/yfirfarin af [^\n]*? í ([^\s\d]+)\s+(\d{4})/); assert.deepStrictEqual([sm[1], sm[2]], ['Nóvember', '2026']);
  // 2) Drive-lesarinn (tools/lesa-skyrslur-drive.cjs)
  const D = require('../tools/lesa-skyrslur-drive.cjs'), k = D.kaflar(t);
  assert.strictEqual(k.annad, 'Öll 12 slökkvitæki yfirfarin og vottuð í lagi. Brunaslanga prófuð á fullum þrýstingi.'); assert.strictEqual(k.athugasemdir, null, '„Engar athugasemdir" telst tómt');
  // 3) búnaðarlesari Brunahólfs (netlify/functions/_bunadur.js): mynstrin orðrétt þaðan
  const fj = re => { const m = t.match(re); return m ? (m[1].match(/\d+/g) || []).reduce((a, b) => a + +b, 0) : null; };
  const endi = '[^\\n]*?fj[öo]ldi:?\\s*([^\\n]*?)(?:[íi]\\s*lagi|$)', CO2 = '(?:sl[öo]kkvit[æa]ki[ \\t]+)?(?:c[ \\t]?o[ \\t]?2|kols[ýy]r)[^\\n]*?';
  assert.strictEqual(fj(new RegExp('sl[öo]kkvit[æa]ki\\s+l[ée]ttvatn' + endi, 'i')), 7); assert.strictEqual(fj(new RegExp('sl[öo]kkvit[æa]ki\\s+duft\\s*2' + endi, 'i')), 0);
  assert.strictEqual(fj(new RegExp('sl[öo]kkvit[æa]ki\\s+duft\\s*6' + endi, 'i')), 3); assert.strictEqual(fj(new RegExp(CO2 + '2\\s*kg' + endi, 'i')), 1);
  assert.strictEqual(fj(new RegExp(CO2 + '5\\s*kg' + endi, 'i')), 1); assert.strictEqual(fj(new RegExp('brunasl[öo]ng' + endi, 'i')), 1);
  let slk = 0; const re = /sl[öo]kkvit[æa]ki\b[^\n]*?fj[öo]ldi:?\s*([^\n]*?)(?:[íi]\s*lagi|\n|$)/gi; let m;
  while ((m = re.exec(t))) slk += (m[1].match(/\d+/g) || []).reduce((a, b) => a + +b, 0);
  assert.strictEqual(slk, 12, 'hvert slökkvitæki talið EINU sinni');
});

test('tómt „Annað" prentast sem strik og textalagið segir það sama og áður', () => {
  const h = R.buildReportHtml(samhengi({ annad: '' }));
  assert.match(textalag(h), /\nAnnað:\n—\nAthugasemdir:\n/);
});

test('án sniðsins, eða með neyðarrofanum, er skýrslan í gamla útlitinu', () => {
  for (const o of [{ an604: true }, { an602: true }, { stillingar: { skjalasnid: { gamalt: true } } }]) {
    const h = gluggi(o).window.CompanyInspectionReport.buildReportHtml(samhengi());
    assert.match(h, /font-family:\s*Arial/, JSON.stringify(o)); assert.ok(h.includes('hjá fyrirtækinu')); assert.ok(!h.includes('class="sida'));
  }
});

test('PDF: nýja útlitið þegar teikningin tekst; bregðist hún fer skýrslan út í gamla útlitinu og atvikið er skráð', async () => {
  const teikn = [];
  const fals = { jsPDF: function () { const d = new Proxy({}, { get: (_, n) => n === 'output' ? () => { teikn.push('gamalt'); return 'GAMALT-PDF'; } : n === 'splitTextToSize' ? t => [t] : n === 'then' ? undefined : () => d }); return d; } };
  // 1) teikningin tekst
  const a = gluggi(); a.window.jspdf = fals; a.window.Skjalasnid.pdfBlob = async h => { teikn.push('nytt'); assert.ok(h.includes('class="sida')); return 'NYTT-PDF'; };
  assert.strictEqual(await a.window.CompanyInspectionReport.buildReportPdfBlob(samhengi()), 'NYTT-PDF'); assert.deepStrictEqual(teikn, ['nytt']);
  // 2) teikningin bregst
  teikn.length = 0; const b = gluggi(); b.window.jspdf = fals; b.window.fetch = async () => { throw new Error('ekkert net í prófi'); };
  b.window.Skjalasnid.pdfBlob = async () => { throw new Error('Skjalið teiknaðist autt.'); };
  assert.strictEqual(await b.window.CompanyInspectionReport.buildReportPdfBlob(samhengi()), 'GAMALT-PDF'); assert.deepStrictEqual(teikn, ['gamalt']);
  assert.strictEqual(b.vandamal.length, 1); assert.match(b.vandamal[0], /^skjalasnid_pdf_brast: úttektarskýrsla co 7: Skjalið teiknaðist autt\./);
  // 3) neyðarrofinn: nýja teikningin er ekki einu sinni reynd
  teikn.length = 0; const c = gluggi({ stillingar: { skjalasnid: { gamalt: true } } }); c.window.jspdf = fals; c.window.fetch = async () => { throw new Error('ekkert net'); };
  c.window.Skjalasnid.pdfBlob = async () => { teikn.push('nytt'); return 'x'; };
  assert.strictEqual(await c.window.CompanyInspectionReport.buildReportPdfBlob(samhengi()), 'GAMALT-PDF'); assert.deepStrictEqual(teikn, ['gamalt']);
});

test('PDF-teiknarinn (602) tekur textalagið úr lestextanum þegar síðan biður um það, og sleppir því sem er merkt utan þess', () => {
  const f = s602.slice(s602.indexOf('async function pdfAfSkjali('), s602.indexOf('const skjalNafn'));
  assert.match(f, /getAttribute\('data-pdf-texti'\) === 'les'/); assert.match(f, /closest\('\.les,\[data-les\]'\)/); assert.match(f, /closest\('\[data-pdf="nei"\]'\)/);
  const B = G.window.BrunavarnaSamningur;
  for (const k of ['pdfAfSkjali', 'leturInnfellt', 'jspdfHlada', 'anSkriftu']) assert.strictEqual(typeof B[k], 'function', k);
  for (const k of ['LOGO', 'CSS', 'LETUR', 'HAK']) assert.ok(B.utlit[k], 'útlitið: ' + k);
});

test('efni sem kemst ekki á blaðið klippist aldrei þegjandi: síðan er merkt og PDF-smiðurinn neitar', () => {
  assert.match(s604, /if \(laust\(s\) < 0\) s\.setAttribute\('data-of', '1'\); else s\.removeAttribute\('data-of'\)/);
  assert.match(s604, /snida\(d\);\n\s+if \(d\.querySelector\('\.sida\[data-of\]'\)\) throw new Error\('Efnið kemst ekki á blaðið/);
});

// Gerviskjal fyrir snida: síður sem rúmast (tómt meginmál), haus með dagsetningarpillu, og gluggi með breidd. Nóg til að prófa það sem
// snida gerir EFTIR röðun: pilluna og smækkun á mjóum skjá. Röðunin sjálf (mælingar í vafra) er prófuð í vafraprófunum.
function gerviskjal(pillur, breidd, o) {
  const eig = o => { const a = Object.assign({}, o); return { a, getAttribute: k => (k in a ? a[k] : null), setAttribute: (k, v) => { a[k] = String(v); }, removeAttribute: k => { delete a[k]; } }; };
  const sidur = pillur.map(d0 => { const pi = Object.assign(eig({ 'data-d': d0 }), { textContent: d0 }), main = { children: [] };
    return Object.assign(eig({ 'data-k': '1', 'data-buid': '1' }), { pi, classList: { add() {}, remove() {} }, style: { setProperty() {} }, querySelector: q => (q === 'main' ? main : q === 'header .pi' ? pi : null) }); });
  const body = Object.assign(eig({}), { style: { zoom: '' } });
  const ls = !!(o && o.ls);
  return { body, sidur, defaultView: { innerWidth: breidd, matchMedia: () => ({ matches: true }), getComputedStyle: () => ({ paddingBottom: '0' }) }, querySelectorAll: q => (q === '.sida' ? sidur : []), querySelector: q => (q === '.sida.ls' && ls ? sidur[0] : null), createElement: () => ({}) };
}

test('dagsetning í haus er eins á öllum skjölum: dd.mm.áááá, hvort sem smiðurinn skrifar skástrik eða punkta', () => {
  const eftir = (d0, n) => { const d = gerviskjal(Array.from({ length: n || 1 }, () => d0), 1440); S.snida(d); return d.sidur.map(s => s.pi.textContent); };
  assert.deepStrictEqual(eftir('30/12/2026'), ['30.12.2026']);
  assert.deepStrictEqual(eftir('3/1/2027'), ['03.01.2027']);
  assert.deepStrictEqual(eftir('3.1.2027'), ['03.01.2027']);
  assert.deepStrictEqual(eftir('30.12.2026'), ['30.12.2026']);
  assert.deepStrictEqual(eftir('30/12/2026', 2), ['30.12.2026 · síða 1 af 2', '30.12.2026 · síða 2 af 2']);
  // annað en hrein dagsetning stendur eins og smiðurinn skrifaði það
  for (const x of ['30. desember 2026', 'Dags: 13.05.2026', 'Desember 2026', 'Uppkast', '2026-12-30', '30/12/26']) assert.deepStrictEqual(eftir(x), [x], x);
  assert.deepStrictEqual(eftir('', 2), ['Síða 1 af 2', 'Síða 2 af 2']);
  // HTML-ið sjálft ber dagsetninguna óbreytta: reikningurinn (10) ber nýja skjalið saman við það gamla tölu fyrir tölu áður en það er skrifað
  assert.ok(S.sida({ titill: 'T', eb: 'E', pilla: '30/12/2026', efni: '' }).includes('<div class="pi" data-d="30/12/2026">30/12/2026</div>'));
});

test('símaforskoðun: skjalið smækkar að skjánum og síðan vex frekar en að klippa neðstu línuna; prentun og breiður skjár eru óbreytt', () => {
  const simi = gerviskjal(['30.12.2026'], 390); S.snida(simi);
  assert.strictEqual(simi.body.style.zoom, String(390 / 794)); assert.strictEqual(simi.body.getAttribute('data-zoom'), '1');
  const tolva = gerviskjal(['30.12.2026'], 1440); tolva.body.setAttribute('data-zoom', '1'); tolva.body.style.zoom = '0.5'; S.snida(tolva);
  assert.strictEqual(tolva.body.style.zoom, ''); assert.strictEqual(tolva.body.getAttribute('data-zoom'), null, 'merkið fer af þegar skjalið er sniðið aftur á breiðum skjá');
  // Reglan gildir aðeins á skjá og aðeins á smækkuðu skjali: röðunin er mæld með fastri síðuhæð (merkið er tekið af á undan) og prentun ber fasta hæð.
  const c = S.css();
  assert.ok(c.includes('@media screen{body[data-zoom] .sida{height:auto;min-height:296.8mm;overflow:visible}'), 'regluna vantar');
  assert.ok(/\.sida\{[^}]*height:296\.8mm;[^}]*overflow:hidden/.test(c), 'föst síðuhæð er áfram grunnreglan');
  const sn = String(S.snida);
  assert.ok(sn.indexOf("removeAttribute('data-zoom')") > 0 && sn.indexOf("removeAttribute('data-zoom')") < sn.indexOf('function laust'), 'merkið verður að fara af ÁÐUR en mælt er');
});

test('langsnið: síða á hlið (A4 297 × 210 mm) prentast á hlið, smækkar rétt á skjá og fer á hlið í PDF', () => {
  const l = S.sida({ titill: 'T', eb: 'E', efni: '', ls: true }), v = S.sida({ titill: 'T', eb: 'E', efni: '' });
  assert.match(l, /^<div class="sida ls" /); assert.match(v, /^<div class="sida" /, 'upprétt síða er óbreytt');
  const c = S.css();
  assert.ok(c.includes('@page ls{size:A4 landscape;margin:0}.sida.ls{page:ls;width:297mm;height:209.8mm}'), 'prentreglu langsniðs vantar');
  assert.ok(c.includes('body[data-zoom] .sida.ls{min-height:209.8mm}'), 'smækkuð langsniðssíða heldur sinni hæð');
  // skjár: langsniðsskjal er 1123 px breitt og smækkar þegar glugginn er mjórri; upprétt skjal smækkar undir 780 px eins og áður
  const zoom = (breidd, ls) => { const d = gerviskjal(['30.12.2026'], breidd, { ls }); S.snida(d); return d.body.style.zoom; };
  assert.strictEqual(zoom(1000, true), String(1000 / 1123)); assert.strictEqual(zoom(390, true), String(390 / 1123)); assert.strictEqual(zoom(1200, true), '');
  assert.strictEqual(zoom(1000, false), ''); assert.strictEqual(zoom(390, false), String(390 / 794)); assert.strictEqual(zoom(779, false), String(779 / 794)); assert.strictEqual(zoom(780, false), '');
  // PDF: ramminn sem skjalið er sniðið í er jafnbreiður blaðinu, og teiknarinn (602) setur hverja síðu í sinni stefnu
  assert.match(s604, /const ls = \/class="sida\[\^"\]\*\\bls\\b\/\.test\(txt\);/, 'iRamma les stefnu skjalsins');
  assert.match(s604, /width:' \+ \(ls \? 1123 : 794\) \+ 'px;height:' \+ \(ls \? 794 : 1123\) \+ 'px/);
  assert.match(s602, /const ls = \/\(\^\|\\s\)ls\(\\s\|\$\)\/\.test\(sidur\[i\]\.className\), B = ls \? 1123 : 794, H = ls \? 794 : 1123;/, 'síðustærð ræðst af hverri síðu');
  assert.match(s602, /orientation: sidur\.length && erLs\(sidur\[0\]\) \? 'landscape' : 'portrait'/, 'fyrsta síðan ræður stefnu sinni sjálf: upprétt skjal er aldrei á hlið');
  assert.match(s602, /doc\.addPage\('a4', ls \? 'landscape' : 'portrait'\)/); assert.match(s602, /0, 0, ls \? 297 : 210, ls \? 210 : 297, undefined, 'FAST'\)/);
});

// Gluggi fyrir prentprófin: rammi sem „hleðst" um leið og hann er settur á síðuna, með gerviskjali innan í sér. `atvik` skráir röðina
// (fókus, prentun með titli aðalsíðunnar á þeirri stundu, rammi fjarlægður). o.of: efnið kemst ekki á blað · o.prentBregst: print() kastar.
function prentgluggi(o) {
  o = o || {};
  const atvik = [], timar = [], hlustarar = {}, rammar = [];
  const hlusta = (n, f) => { (hlustarar[n] = hlustarar[n] || []).push(f); };
  const d = gerviskjal(['30.12.2026'], 794, { ls: o.ls }); d.title = 'Þjónustubók Dæmi ehf.'; d.fonts = { load: async () => [] };
  if (o.of) { const fyrri = d.querySelector; d.querySelector = q => (q === '.sida[data-of]' ? d.sidur[0] : fyrri(q)); }
  const document = { title: 'Slökkvitæki', getElementById: () => null, addEventListener() {}, head: { appendChild() {} }, documentElement: { dataset: {}, appendChild() {} },
    createElement: t => { const h = { style: {}, setAttribute() {}, appendChild() {}, remove() { atvik.push('rammi-burt'); } }; if (t === 'iframe') { h.contentDocument = d; h.contentWindow = w; rammar.push(h); } return h; },
    body: { classList: { contains: () => false }, appendChild(h) { if (h.onload) Promise.resolve().then(h.onload); } } };
  const w = { focus() { atvik.push('fokus'); }, print() { atvik.push('prenta:' + document.title); if (o.prentBregst) throw new Error('prentun ekki leyfð'); }, addEventListener: hlusta };
  const window = { addEventListener: hlusta, location: { origin: 'https://example.is' }, AppSettings: { path: () => undefined } };
  const ctx = { window, document, console: { log() {}, warn() {}, error() {} }, setTimeout: (f, ms) => { timar.push({ f, ms }); return timar.length; }, clearTimeout() {}, Promise, Date, URL, Blob, atob, btoa };
  vm.createContext(ctx); vm.runInContext(s602, ctx); vm.runInContext(s604, ctx);
  window.BrunavarnaSamningur.leturInnfellt = async () => '@font-face{font-family:Poppins}';
  const P = window.Skjalasnid;
  return { S: P, B: window.BrunavarnaSamningur, document, atvik, timar, hlustarar, rammar, html: P.skjal({ titill: 'Þjónustubók Dæmi ehf.', sidur: [P.sida({ titill: 'T', eb: 'E', efni: '', ls: o.ls })] }) };
}

test('prentun: skjalið er sniðið í földum ramma og prentað þaðan; titillinn er lánaður á meðan og tekið til þegar prentglugganum er lokað', async () => {
  const p = prentgluggi();
  assert.strictEqual(await p.S.prenta(p.html), true);
  assert.deepStrictEqual(p.atvik, ['fokus', 'prenta:Þjónustubók Dæmi ehf.'], 'prentað úr rammanum undir heiti skjalsins (vafrinn nefnir PDF-skrána eftir því); ramminn lifir enn');
  assert.strictEqual(p.rammar.length, 1); assert.match(p.rammar[0].style.cssText, /left:-9000px/); assert.match(p.rammar[0].style.cssText, /width:794px;height:1123px/);
  assert.ok(!/<script/i.test(p.rammar[0].srcdoc), 'skriftur skjalsins fara ekki í rammann: sniðið er keyrt utan frá');
  assert.ok(p.rammar[0].srcdoc.includes('@font-face{font-family:Poppins}') && !/<link /.test(p.rammar[0].srcdoc), 'letrið er fellt inn svo prentunin bíði ekki netsins');
  p.hlustarar.afterprint.forEach(f => f());   // prentglugganum lokað
  assert.strictEqual(p.document.title, 'Slökkvitæki'); assert.deepStrictEqual(p.atvik.slice(2), ['rammi-burt']);
  p.hlustarar.afterprint.forEach(f => f()); p.timar.forEach(t => t.f());
  assert.strictEqual(p.atvik.filter(a => a === 'rammi-burt').length, 1, 'tiltektin gerist einu sinni');
  // langsnið: ramminn er jafnbreiður blaðinu
  const l = prentgluggi({ ls: true }); await l.S.prenta(l.html); assert.match(l.rammar[0].style.cssText, /width:1123px;height:794px/);
});

test('prentun: vafri sem sendir aldrei afterprint situr ekki uppi með lánaðan titil og falinn ramma', async () => {
  const p = prentgluggi(); await p.S.prenta(p.html);
  assert.strictEqual(p.document.title, 'Þjónustubók Dæmi ehf.');
  const t = p.timar.filter(x => x.ms >= 60000); assert.strictEqual(t.length, 1, 'öryggisklukku vantar: ' + JSON.stringify(p.timar.map(x => x.ms)));
  t[0].f(); assert.strictEqual(p.document.title, 'Slökkvitæki'); assert.deepStrictEqual(p.atvik.slice(2), ['rammi-burt']);
});

test('prentun: efni sem kemst ekki á blað, eða vafri sem neitar, kastar svo kallarinn prenti gamla útlitið; ekkert situr eftir', async () => {
  const a = prentgluggi({ of: true });
  await assert.rejects(a.S.prenta(a.html), /Efnið kemst ekki á blaðið/); assert.deepStrictEqual(a.atvik, ['rammi-burt'], 'ekkert prentað'); assert.strictEqual(a.document.title, 'Slökkvitæki');
  const b = prentgluggi({ prentBregst: true });
  await assert.rejects(b.S.prenta(b.html), /prentun ekki leyfð/); assert.strictEqual(b.document.title, 'Slökkvitæki'); assert.strictEqual(b.atvik[b.atvik.length - 1], 'rammi-burt');
  // PDF-leiðin notar sama ramma og fjarlægir hann alltaf strax
  const c = prentgluggi(); let sed = 0; c.B.jspdfHlada = async () => {}; c.B.pdfAfSkjali = async d => { sed = d.sidur.length; return 'UTKOMA'; };
  assert.strictEqual(await c.S.pdf(c.html), 'UTKOMA'); assert.strictEqual(sed, 1); assert.deepStrictEqual(c.atvik, ['rammi-burt']);
});

test('letursókn sem svarar aldrei heldur ekki skjalinu: eftir 8 sek. er kerfisletur notað, næstu skjöl bíða ekki aftur, og reynt er á ný eftir hlé', async () => {
  const timar = []; let sokn = 0, svar = () => new Promise(() => {}), nu = 1e12;
  class Klukka extends Date { static now() { return nu; } }
  const hnutur = () => ({ style: {}, appendChild() {}, setAttribute() {}, remove() {} });
  const document = { getElementById: () => null, createElement: hnutur, addEventListener() {}, head: hnutur(), documentElement: { dataset: {}, appendChild() {} }, body: { classList: { contains: () => false }, appendChild() {} } };
  const skrad = [], window = { addEventListener() {}, location: { origin: 'https://example.is' }, AppSettings: { path: () => undefined }, logProblem: (k, t) => skrad.push(k + ': ' + t) };
  const strax = p => Promise.race([p, new Promise(r => setImmediate(() => setImmediate(() => r('SKJALIÐ BÍÐUR'))))]);   // fellur í stað þess að hanga
  const ctx = { window, document, console: { log() {}, warn() {}, error() {} }, setTimeout: (f, ms) => { timar.push({ f, ms }); return timar.length; }, clearTimeout() {}, Promise, Date: Klukka, URL, Blob, atob, btoa,
    fetch: () => { sokn++; return svar(); } };
  vm.createContext(ctx); vm.runInContext(s602, ctx);
  const B = window.BrunavarnaSamningur, fyrir = timar.length, p = B.leturInnfellt();
  assert.strictEqual(B.leturInnfellt(), p, 'ein sókn í einu');
  await new Promise(r => setImmediate(r));
  const t = timar.slice(fyrir); assert.deepStrictEqual(t.map(x => x.ms), [8000], 'tímamörk letursóknarinnar');
  t[0].f(); assert.strictEqual(await p, '', 'kerfisletur þegar letrið svarar ekki');
  assert.deepStrictEqual(skrad, ['skjalasnid_letur_brast: tímamörk'], 'skjöl í kerfisletri fara ekki út án þess að það sjáist í villuskránni');
  // sóknin hékk: næstu tvær mínútur bíður ekkert skjal aftur (reikningar sendir í runu biðu annars 8 sek. hver)
  nu += 119000; assert.strictEqual(await strax(B.leturInnfellt()), ''); assert.strictEqual(sokn, 1, 'engin ný sókn í hléinu'); assert.strictEqual(skrad.length, 1, 'skráð einu sinni á hlé'); assert.strictEqual(timar.length, fyrir + 1);
  nu += 2000; const p2 = B.leturInnfellt(); assert.strictEqual(sokn, 2, 'reynt aftur eftir hléið'); timar[timar.length - 1].f(); assert.strictEqual(await p2, '');
  // sókn sem bregst strax kostar enga bið: kerfisletur eins og áður, og næsta skjal reynir strax aftur
  nu += 121000; svar = () => Promise.reject(new Error('ekkert net')); assert.strictEqual(await B.leturInnfellt(), ''); assert.strictEqual(sokn, 3);
  assert.strictEqual(await B.leturInnfellt(), ''); assert.strictEqual(sokn, 4, 'ekkert hlé eftir sókn sem brást strax');
  assert.deepStrictEqual(skrad, ['skjalasnid_letur_brast: tímamörk', 'skjalasnid_letur_brast: tímamörk', 'skjalasnid_letur_brast: villa'], 'brostin sókn skráð líka, einu sinni á tveimur mínútum, án efnis');
});

test('skriftan er hlaðin á eftir samningsforminu og útgáfumerkið fylgir', () => {
  const idx = les('index.html'), a = idx.indexOf('/js/patches/602-brunavarnasamningur.js'), b = idx.indexOf('/js/patches/604-skjalasnid.js');
  assert.ok(a > 0 && b > a, '604 les útlitið úr 602 þegar skjal er smíðað'); assert.match(idx, /604-skjalasnid\.js\?v=\d{8}[a-z]?"/);
});
