// Staðfestingarskýrsla og athugasemdaskýrsla með myndum (590) í nýja skjalasniðinu (604) — 30.12.2026.
// Keyrsla: node --test test/skjalasnid-fylgimyndir.test.cjs. Öll nöfn, númer og myndir hér eru tilbúin; ekkert fer á netið né í grunn.
//
// Það sem prófin verja:
//   1. Nýja skjalið ber SAMA efni og gamla jsPDF-skjalið: félag, sími, netfang, þjónusta, staður, dagsetning, fjöldi, fyrirvari,
//      númeraður myndatexti, „Í lagi" og texti við mynd, „Engin skýring skráð." og „Skráð <dags>".
//   2. Hver mynd fer inn EINU sinni sem data:-slóð (PDF-teiknarinn sækir ekkert af netinu).
//   3. Varaleiðin: án 604, með neyðarrofanum eða þegar PDF-teikningin bregst fer skjalið út úr gamla smiðnum (teikna / teiknaAth)
//      og atvikið er skráð. Vistunin stoppar aldrei á útlitinu.
//   4. Gömlu föllin og útflutningurinn standa óbreytt.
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
const s590 = les('js/patches/590-thjonustu-fylgimyndir.js');

// Gluggi með því sem skrárnar þurfa við hleðslu. `o.an602` / `o.an604`: sniðið vantar. `o.stillingar`: app_settings.
function gluggi(o) {
  o = o || {};
  const hnutur = () => ({ style: {}, appendChild() {}, setAttribute() {}, remove() {} });
  const prof = { slodir: [], teiknad: 0 };
  const strigi = () => Object.assign(hnutur(), { getContext: () => ({ drawImage() { prof.teiknad++; }, getImageData: (x, y, b, h) => { if (o.svgMynd === 'lokad') throw new Error('SecurityError');
    const d = new Uint8ClampedArray(b * h * 4), lit = o.svgMynd === false ? [255, 0, 255, 255] : [40, 90, 150, 255]; for (let i = 0; i < d.length; i++) d[i] = lit[i % 4]; return { data: d }; } }) });
  function Image() { const m = this; Object.defineProperty(m, 'src', { set(v) { prof.slodir.push(v); } }); m.decode = () => (o.svgMynd === 'villa' ? Promise.reject(new Error('EncodingError')) : Promise.resolve()); }
  const document = { getElementById: () => null, createElement: t => (t === 'canvas' ? strigi() : hnutur()), addEventListener() {}, querySelectorAll: () => [], head: hnutur(), documentElement: { dataset: {}, appendChild() {} }, body: { classList: { contains: () => false }, appendChild() {} } };
  const vandamal = [];
  const window = { addEventListener() {}, removeEventListener() {}, location: { origin: 'https://example.is' }, logProblem: (k, t) => vandamal.push(k + ': ' + t),
    AppSettings: { path: l => (o.stillingar || {})[l] } };
  const ctx = { window, document, Image, console: { log() {}, warn() {}, error() {} }, setTimeout: (fn, ms) => { if (ms === 120) Promise.resolve().then(fn); return 0; }, clearTimeout() {}, Promise, Date, URL, Blob, atob, btoa, encodeURIComponent };
  vm.createContext(ctx);
  if (!o.an602) vm.runInContext(s602, ctx);
  if (!o.an604) vm.runInContext(s604, ctx);
  vm.runInContext(s590, ctx);
  return { window, vandamal, prof, T: window.ThjonustuFylgimyndir };
}
const G = gluggi(), T = G.T;
const an = h => h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/data:[^"')]+/g, '').replace(/<[^>]+>/g, ' ')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ');
const stilar = h => (h.match(/<style[\s\S]*?<\/style>/g) || []).join('\n');

// Efnið eins og skyrsla() smíðar það: myndirnar koma úr undirbuaMynd() sem data:-slóðir.
const mynd = (i, v) => Object.assign({ url: 'data:image/jpeg;base64,MYND' + i + 'x', w: 1400, h: 1050, texti: 'Ljós ' + (i + 1), undir: '', ath: '', dags: '' }, v || {});
const efni = (n, v, m) => Object.assign({ felag: 'Dæmi þjónusta ehf.', simi: '555 0000', netfang: 'profun@example.is', titill: 'Neyðarlýsing og útljós',
  stadur: 'Dæmi ehf., Prófgata 1, 000 Prófbær', kunni: { nafn: 'Dæmi ehf.', heimilisfang: 'Prófgata 1, 000 Prófbær' }, dags: '30/12/2026', fyrirvari: '',
  myndir: Array.from({ length: n }, (_, i) => mynd(i, m ? m(i) : null)) }, v || {});

test('skráin hleðst og gömlu föllin eru öll enn flutt út', () => {
  assert.ok(T, 'ThjonustuFylgimyndir vantar');
  for (const k of ['html', 'hydrate', 'myndir', 'stadfestingar', 'rutnet', 'snidFyrir', 'passa', 'teikna', 'teiknaAth', 'velja']) assert.strictEqual(typeof T[k], 'function', k);
  assert.ok(T.efni && T.SIDA && T.version === '590');
  assert.strictEqual(typeof T.nyttHtml, 'function', 'nýi smiðurinn er fluttur út (prófanlegur)');
  assert.strictEqual(typeof T.pdfSkjal, 'function', 'PDF-leiðin með varaleið er flutt út (prófanleg)');
});

test('staðfestingarskýrsla: nýja útlitið ber allt efni gamla skjalsins', () => {
  const e = efni(4, { fyrirvari: '2 myndir eru merktar með athugasemd og eru ekki hér. Sjá athugasemdaskýrslu.' }, i => i === 1 ? { undir: 'Í lagi. Prófað með straumrofi.' } : i === 2 ? { undir: 'Í lagi' } : null);
  const h = T.nyttHtml(e, 'myndstadfesting'), t = an(h);
  assert.match(h, /^<!DOCTYPE html>/); assert.ok(h.includes('class="sida"'), 'skjalið er í sniðinu');
  assert.ok(h.includes('<div class="eb">Staðfestingarskýrsla</div><h1>Neyðarlýsing og útljós</h1>'), 'yfirskrift og þjónustan sem titill');
  assert.ok(h.includes('<b>4 myndir</b>Dags. 30/12/2026'), 'fjöldi og dagsetning hægra megin við titilinn');
  assert.match(h, /<div class="pi" data-d="30\/12\/2026">/, 'dagsetningin í pillunni: snida bætir „síða N af M" við hana');
  for (const s of ['Dæmi þjónusta ehf.', '555 0000', 'profun@example.is', 'Dæmi ehf.', 'Prófgata 1, 000 Prófbær', e.fyrirvari,
    '1. Ljós 1', '2. Ljós 2', '3. Ljós 3', '4. Ljós 4', 'Í lagi. Prófað með straumrofi.']) assert.ok(t.includes(s), 'vantar: ' + s);
  assert.strictEqual((t.match(/Í lagi/g) || []).length, 2, '„Í lagi" stendur aðeins við merktu myndirnar');
  // framhaldssíður bera sömu línu og gamla skjalið: tegund · þjónusta · staður
  assert.ok(stilar(h).includes('Staðfestingarskýrsla · Neyðarlýsing og útljós · Dæmi ehf., Prófgata 1, 000 Prófbær'), 'haus framhaldssíðna');
  assert.ok(!/Athugasemdaskýrsla ·/.test(stilar(h)));
  // fóturinn sem stóð á hverri síðu gamla skjalsins (félag · sími · netfang) stendur á hverri síðu; síðutalið setur sniðið í hausinn
  assert.ok(stilar(h).includes('.sida main::after{content:"Dæmi þjónusta ehf. · 555 0000 · profun@example.is"}'), 'fótur á hverri síðu');
  assert.match(stilar(h), /\.sida main\{position:relative;padding-bottom:\d+px\}/, 'plássið undir fótinn er tekið frá í <main>, svo síðuskiptin telja það ekki laust');
});

test('hver mynd fer inn einu sinni, sem data:-slóð, í réttri röð', () => {
  const h = T.nyttHtml(efni(7), 'myndstadfesting');
  const m = h.match(/<img src="data:image\/jpeg;base64,MYND\dx"/g) || [];
  assert.deepStrictEqual(m.map(x => +/MYND(\d)x/.exec(x)[1]), [0, 1, 2, 3, 4, 5, 6]);
  assert.ok(!/<img[^>]+src="(?!data:)/.test(h.replace(/<header>[\s\S]*?<\/header>/g, '')), 'engin mynd með netslóð: teiknarinn sækir ekkert');
});

test('eintala, enginn fyrirvari og enginn staður: ekkert er prentað sem ekki er til', () => {
  const h = T.nyttHtml(efni(1, { stadur: '', kunni: null, simi: '', netfang: '' }), 'myndstadfesting'), t = an(h);
  assert.ok(h.includes('<b>1 mynd</b>Dags. 30/12/2026'));
  assert.ok(stilar(h).includes('.sida main::after{content:"Dæmi þjónusta ehf."}'), 'fóturinn ber aðeins það sem er skráð (enginn sími, ekkert netfang)');
  assert.ok(!h.includes('class="fm-fv"'), 'fyrirvarinn prentast aðeins þegar myndir eru merktar athugasemd');
  assert.ok(!t.includes('Viðskiptavinur'), 'án staðar er ekkert viðskiptavinaspjald');
  assert.ok(t.includes('Dæmi þjónusta ehf.'));
  assert.ok(stilar(h).includes('Staðfestingarskýrsla · Neyðarlýsing og útljós'), 'haus framhaldssíðna án staðar');
});

test('staður án sundurliðunar (eldra efni) fer heill í viðskiptavinaspjaldið', () => {
  const t = an(T.nyttHtml(efni(2, { kunni: undefined }), 'myndstadfesting'));
  assert.ok(t.includes('Viðskiptavinur') && t.includes('Dæmi ehf., Prófgata 1, 000 Prófbær'));
});

test('háar símamyndir fá þrjá dálka, breiðar tvo (sama regla og snidFyrir í gamla skjalinu)', () => {
  const rodd = h => (h.match(/class="fm-rod[^"]*"/g) || []);
  const breidar = rodd(T.nyttHtml(efni(6), 'myndstadfesting'));
  assert.strictEqual(breidar.length, 3); assert.ok(breidar.every(r => !/fm-3/.test(r)), 'tvær í röð');
  const hair = rodd(T.nyttHtml(efni(6, null, () => ({ w: 899, h: 1599 })), 'myndstadfesting'));
  assert.strictEqual(hair.length, 2); assert.ok(hair.every(r => /fm-3/.test(r)), 'þrjár í röð');
  assert.strictEqual(rodd(T.nyttHtml(efni(7), 'myndstadfesting')).length, 4, 'stök mynd í síðustu röð');
});

test('athugasemdaskýrsla: texti við hverja mynd, tóm skýring segir það, skráningardagur aðeins þegar hann er til', () => {
  const e = efni(3, null, i => ({ texti: i === 2 ? '' : 'Útljós ' + (i + 1), ath: i === 0 ? 'Ljósið kviknar ekki við straumrof.\nSkipta þarf um rafhlöðu.' : '', dags: i === 1 ? '' : '29/12/2026' }));
  const h = T.nyttHtml(e, 'athugasemdir'), t = an(h);
  assert.ok(h.includes('<div class="eb">Athugasemdaskýrsla</div><h1>Neyðarlýsing og útljós</h1>'));
  assert.ok(h.includes('<b>3 athugasemdir</b>Dags. 30/12/2026'));
  for (const s of ['1. Útljós 1', '2. Útljós 2', '3. Mynd', 'Ljósið kviknar ekki við straumrof.', 'Skipta þarf um rafhlöðu.', 'Dæmi þjónusta ehf.', '555 0000', 'profun@example.is', 'Dæmi ehf.', 'Prófgata 1, 000 Prófbær']) assert.ok(t.includes(s), 'vantar: ' + s);
  assert.strictEqual((t.match(/Engin skýring skráð\./g) || []).length, 2, 'mynd án texta er ekki látin líta út fyrir að vera útskýrð');
  assert.strictEqual((t.match(/Skráð 29\/12\/2026/g) || []).length, 2); assert.ok(!/Skráð\s*</.test(h));
  assert.strictEqual((h.match(/class="fm-a"/g) || []).length, 3, 'eitt spjald á hverja athugasemd');
  assert.ok(stilar(h).includes('Athugasemdaskýrsla · Neyðarlýsing og útljós · Dæmi ehf., Prófgata 1, 000 Prófbær'));
  assert.ok(T.nyttHtml(efni(1), 'athugasemdir').includes('<b>1 athugasemd</b>'));
  assert.ok(!h.includes('class="fm-fv"'));
});

test('texti úr gögnunum er alltaf afmáður, líka í stílunum (haus framhaldssíðna)', () => {
  const e = efni(1, { titill: 'A </style><script>alert(1)</script> "x" \\ y', stadur: 'B <b>&', kunni: { nafn: 'B <b>&', heimilisfang: '' }, felag: 'C <i>' }, () => ({ texti: '<img src=x onerror=alert(1)>', undir: '<u>u</u>' }));
  const h = T.nyttHtml(e, 'myndstadfesting');
  assert.ok(!/<script>alert/.test(h) && !/<img src=x/.test(h) && !/<u>u<\/u>/.test(h) && !/<i>/.test(h.replace(/<i>\d+<\/i>/g, '')));
  assert.strictEqual((h.replace(/<noscript>[\s\S]*?<\/noscript>/g, '').match(/<\/style>/g) || []).length, 1, 'stílblokkin lokast aðeins einu sinni');
  assert.strictEqual((h.match(/<script>/g) || []).length, 1, 'aðeins snið-skriftan');
  assert.ok(h.includes('&lt;img src=x onerror=alert(1)&gt;'));
});

test('mynd sem er ekki innfelld stöðvar nýja smiðinn (hann má ekki skila skjali með auðum reit)', () => {
  assert.throws(() => T.nyttHtml(efni(2, null, i => i ? { url: 'https://example.is/mynd.jpg' } : null), 'myndstadfesting'), /ekki innfelld/);
});

// ── Varaleiðin ──
function fals(teikn) {
  return { jsPDF: function () { const k = []; const d = new Proxy({}, { get: (_, n) => n === 'output' ? () => { teikn.push('gamalt:' + k.filter(x => x === 'Staðfestingarskýrsla' || x === 'Athugasemdaskýrsla').join('')); return 'GAMALT-PDF'; }
    : n === 'splitTextToSize' ? t => [t] : n === 'text' ? t => { k.push(String(t)); return d; } : n === 'then' ? undefined : () => d }); return d; } };
}

test('PDF: nýja útlitið þegar teikningin tekst, og gamli smiðurinn er ekki snertur', async () => {
  const teikn = [], a = gluggi(); a.window.jspdf = fals(teikn);
  a.window.Skjalasnid.pdfBlob = async h => { teikn.push('nytt'); assert.ok(h.includes('class="sida') && h.includes('Staðfestingarskýrsla')); return 'NYTT-PDF'; };
  assert.strictEqual(await a.T.pdfSkjal(efni(3), 'myndstadfesting', 'fid 7 neydarlysing'), 'NYTT-PDF');
  assert.deepStrictEqual(teikn, ['nytt']); assert.strictEqual(a.vandamal.length, 0);
  // áður en teiknað er: fyrsta mynd skjalsins er teiknuð inni í SVG-mynd (eins og teiknarinn gerir) til að sjá að vafrinn sýni hana
  assert.strictEqual(a.prof.slodir.length, 1); assert.match(a.prof.slodir[0], /^data:image\/svg\+xml;charset=utf-8,/);
  assert.ok(decodeURIComponent(a.prof.slodir[0]).includes('<img src="data:image/jpeg;base64,MYND0x"'), 'fyrsta mynd skjalsins er sú sem er prófuð'); assert.strictEqual(a.prof.teiknad, 1);
});

test('PDF: teikni vafrinn ekki ljósmynd inni í SVG-síðu fer gamla skýrslan út (aldrei skýrsla með auðum myndreitum)', async () => {
  // false: grunnliturinn sést en ekki myndin (þekkt í WebKit) · lokad: striginn neitar lestri · villa: SVG-myndin hleðst ekki
  for (const svgMynd of [false, 'lokad', 'villa']) {
    const teikn = [], g = gluggi({ svgMynd }); g.window.jspdf = fals(teikn);
    g.window.Skjalasnid.pdfBlob = async () => { teikn.push('nytt'); return 'NYTT-PDF'; };
    assert.strictEqual(await g.T.pdfSkjal(efni(3), 'myndstadfesting', 'fid 7 neydarlysing'), 'GAMALT-PDF', String(svgMynd));
    assert.deepStrictEqual(teikn, ['gamalt:Staðfestingarskýrsla'], 'nýja teikningin er ekki reynd: ' + svgMynd);
    assert.strictEqual(g.vandamal.length, 1); assert.match(g.vandamal[0], /^skjalasnid_pdf_brast: staðfestingarskýrsla fid 7 neydarlysing: Vafrinn teiknar ekki ljósmyndir/);
  }
});

test('PDF: bregðist teikningin fer skjalið út úr gamla smiðnum og atvikið er skráð', async () => {
  const teikn = [], b = gluggi(); b.window.jspdf = fals(teikn);
  b.window.Skjalasnid.pdfBlob = async () => { throw new Error('Skjalið teiknaðist autt. ' + 'x'.repeat(300)); };
  assert.strictEqual(await b.T.pdfSkjal(efni(3), 'myndstadfesting', 'fid 7 neydarlysing'), 'GAMALT-PDF');
  assert.deepStrictEqual(teikn, ['gamalt:Staðfestingarskýrsla']);
  assert.strictEqual(b.vandamal.length, 1); assert.match(b.vandamal[0], /^skjalasnid_pdf_brast: staðfestingarskýrsla fid 7 neydarlysing: Skjalið teiknaðist autt\./);
  assert.ok(b.vandamal[0].length <= 'skjalasnid_pdf_brast: staðfestingarskýrsla fid 7 neydarlysing: '.length + 160, 'villan er stytt í 160 stafi');
  // athugasemdaskýrslan fer í SINN gamla smið
  teikn.length = 0; b.vandamal.length = 0;
  assert.strictEqual(await b.T.pdfSkjal(efni(2), 'athugasemdir', 'fid 7 neydarlysing'), 'GAMALT-PDF');
  assert.deepStrictEqual(teikn, ['gamalt:Athugasemdaskýrsla']); assert.match(b.vandamal[0], /^skjalasnid_pdf_brast: athugasemdaskýrsla fid 7 neydarlysing: /);
  // mynd sem er ekki innfelld: sama varaleið
  teikn.length = 0; b.vandamal.length = 0;
  assert.strictEqual(await b.T.pdfSkjal(efni(1, null, () => ({ url: 'https://example.is/m.jpg' })), 'myndstadfesting', 'fid 7 x'), 'GAMALT-PDF');
  assert.strictEqual(b.vandamal.length, 1); assert.match(b.vandamal[0], /ekki innfelld/);
});

test('PDF: án sniðsins (604 eða 602 vantar) og með neyðarrofanum er nýja teikningin ekki einu sinni reynd', async () => {
  for (const o of [{ an604: true }, { an602: true }, { stillingar: { skjalasnid: { gamalt: true } } }]) {
    const teikn = [], c = gluggi(o); c.window.jspdf = fals(teikn);
    if (c.window.Skjalasnid) c.window.Skjalasnid.pdfBlob = async () => { teikn.push('nytt'); return 'x'; };
    assert.strictEqual(await c.T.pdfSkjal(efni(2), 'myndstadfesting', 'fid 7 neydarlysing'), 'GAMALT-PDF', JSON.stringify(o));
    assert.deepStrictEqual(teikn, ['gamalt:Staðfestingarskýrsla'], JSON.stringify(o)); assert.strictEqual(c.vandamal.length, 0, 'ekkert bilaði: ekkert skráð');
  }
});

test('skyrsla(): sama vistun og áður (sama lýsigögn á viðhenginu), PDF-ið kemur úr pdfSkjal()', () => {
  const f = s590.slice(s590.indexOf('async function skyrsla('), s590.indexOf('/* ── ATBURÐIR'));
  assert.match(f, /await pdfSkjal\(e, tegund, 'fid ' \+ fid \+ ' ' \+ kodi\)/);
  assert.match(f, /ca\.upload\(fid, new File\(\[blob\], nafn, \{ type: 'application\/pdf' \}\), \{ kind: 'annad', extra: \{ kerfi: kodi, fylgi: tegund, mynda_fjoldi: tilbunar\.length, myndir_id: valdar\.map\(\(f\) => f\.id\) \} \}\)/);
  assert.match(f, /await ensureJsPdf\(\)/, 'jsPDF er sótt eins og áður: varaleiðin þarf það');
  assert.match(f, /kunni:/, 'nafn og heimilisfang staðarins fara sundurliðuð í nýja skjalið');
});

test('gamla skjalið teiknast enn eins (teikna fær sama efni)', () => {
  const k = [], d = new Proxy({}, { get: (_, n) => n === 'splitTextToSize' ? t => [t] : n === 'text' ? t => { k.push(String(t)); return d; } : n === 'then' ? undefined : () => d });
  T.teikna(d, efni(2, { fyrirvari: 'F' }));
  assert.ok(k.includes('Staðfestingarskýrsla') && k.includes('Dæmi þjónusta ehf.') && k.includes('F'));
  assert.ok(k.some(x => /^Síða 1 af 1  ·  Dæmi þjónusta ehf\.  ·  555 0000  ·  profun@example\.is$/.test(x)));
});
