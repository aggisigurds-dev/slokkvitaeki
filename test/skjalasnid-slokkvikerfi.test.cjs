// Skoðunarskýrsla slökkvikerfis (386) í nýja útlitinu (604 Skjalasnið) — 30.12.2026.
// Agnar: „fyndu kanski öll skjöl, skjalagerð í kerfinu og samræmdu útlitið á þeim öllum" · „megi bara keyra í gegn að setja þetta á allt".
// Keyrsla: node --test test/skjalasnid-slokkvikerfi.test.cjs. Öll nöfn, heimilisföng, netföng og tölur hér eru tilbúin; ekkert fer á netið né í grunn.
//
// Það sem prófin verja:
//   1. Nýja skjalið ber SAMA efni og gamla blaðið (386 prenta / PDF): hver strengur er talinn upp hér að neðan.
//   2. Skilyrðin halda sér: aukalína prentast aðeins útfyllt, „Engar." þegar engin athugasemd er, númer athugasemdar fylgir línunni í töflunni.
//   3. Langt efni er sett upp í kortum sem síðuskipti geta skipt; ekkert er stytt.
//   4. Neyðarleiðin: án sniðsins (604), með neyðarrofanum, eða bregðist smíðin/teikningin, fer skýrslan út í gamla útlitinu.
//      Prentun og vistun stoppa aldrei á útlitinu.
//   5. Skilagildin halda sér: buildPdfBlob → Blob; prenta skrifar skjalið í nýjan glugga og kallar á prentun.
//   6. Innsláttarformið og útreikningarnir (summa, reikna) eru ósnert.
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
const s541 = les('js/patches/541-uda-skyrsla-pdf.js');
const s386 = les('js/patches/386-slokkvikerfi-skyrsla.js');
const BUNADUR = vm.runInNewContext(/const BUNADUR = (\[[^\]]*\]);/.exec(s386)[1]);
const VOKTUN = vm.runInNewContext(/const VOKTUN = (\[[^\]]*\]);/.exec(s386)[1]);

const BRANDING = { company_name: 'Prófþjónustan ehf.', address1: 'Þjónustugata 2', address2: '000 Prófbær', phone: '555 0000', email: 'prof@example.is' };
// Gluggi þar sem `window` er sjálft yfirsviðið. `o.an604`: sniðið vantar. `o.an541`: branding-verkfærin vantar. `o.stillingar`: app_settings.
function gluggi(o) {
  o = o || {};
  const noop = () => {};
  const el = () => ({ id: '', textContent: '', innerHTML: '', style: {}, dataset: {}, classList: { contains: () => false, add: noop, remove: noop, toggle: noop }, appendChild: noop, insertBefore: noop, addEventListener: noop, setAttribute: noop, querySelector: () => null, querySelectorAll: () => [], remove: noop, contains: () => false, firstChild: null, parentNode: null });
  const document = { readyState: 'complete', addEventListener: noop, dispatchEvent: noop, getElementById: () => null, createElement: el, head: el(), documentElement: el(), body: el(), activeElement: null };
  const vandamal = [], tilkynnt = [], gluggar = [];
  const stillingar = Object.assign({ branding: BRANDING }, o.stillingar || {});
  const w = { document, console: { log: noop, warn: noop, error: noop }, setTimeout: () => 0, setInterval: () => 0, clearTimeout: noop, Date, Math, JSON, Object, Array, String, Number, RegExp, Map, Set, WeakSet, Promise, Uint8Array, parseInt, parseFloat, isFinite, Error,
    URL, Blob, atob, btoa, CustomEvent: function () {}, MutationObserver: function () { this.observe = noop; }, addEventListener: noop, location: { origin: 'https://example.is' }, SUPABASE_URL: 'https://x.supabase.co',
    logProblem: (k, t) => vandamal.push(k + ': ' + t), Toast: { show: m => tilkynnt.push(m) }, AppSettings: { path: l => stillingar[l] }, fetch: async () => { throw new Error('ekkert net í prófi'); } };
  // prentglugginn: það sem skrifað er í hann safnast í `gluggar`
  w.open = () => { if (o.enginnGluggi) return null; const g = { skrifad: '', lokad: false, document: { write(s) { g.skrifad += s; }, close() { g.lokad = true; } } }; gluggar.push(g); return g; };
  w.window = w;
  vm.createContext(w);
  vm.runInContext(s602, w, { filename: '602.js' });
  if (!o.an604) vm.runInContext(s604, w, { filename: '604.js' });
  vm.runInContext(s386, w, { filename: '386.js' });   // sama röð og í index.html: 386 á undan 541
  if (!o.an541) vm.runInContext(s541, w, { filename: '541.js' });
  return { w, vandamal, tilkynnt, gluggar, SS: w.SlokkvikerfiSkyrsla };
}
const G = gluggi(), SS = G.SS;
const af = h => h.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const an = h => af(h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/data:[^"')]+/g, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
const linur = h => (h.replace(/<script[\s\S]*?<\/script>/g, '').match(/<tr[\s\S]*?<\/tr>/g) || []).map(r => (r.match(/<t[dh][\s\S]*?<\/t[dh]>/g) || []).map(c => af(c.replace(/<svg[\s\S]*?<\/svg>/g, '[hak] ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()));
const kortin = h => [...h.matchAll(/<div class="kh"><i>(\d+)<\/i> <h2>([^<]*)<\/h2>/g)].map(m => [+m[1], af(m[2])]).sort((a, b) => a[0] - b[0]);
const efni = h => h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '');

// Skoðun eins og blaðið geymir hana (S.data í 386): haus, 17 búnaðarlínur, aukalínur, vöktun, eldhústæki, annað.
function blad(o) {
  const bun = BUNADUR.map((_, i) => i === 0 ? { teg: 'Vökvi', stk: '1', il: 'x' } : i === 1 ? { teg: '9 L', stk: '1', il: '1' } : i === 2 ? { teg: '2022' } : i === 6 ? { stk: '6', il: '5', ek: '1', ath: true, athTxt: 'Hlíf vantar á einn dreifistút yfir steikarpönnu.' } : i < 12 ? { il: 'x' } : {});
  return Object.assign({
    haus: { samn: 'S-0000', vidsk: 'Dæmi ehf.', tengil: 'Tengill Tengilsson', heim: 'Dæmigata 1', postnr: '000 Prófbær', simi: '555 0100', dags: '2026-12-30', dagsurb: '', madur: 'Prófari Prófsson', thjon: 'Prófþjónustan ehf.', fjarg: '', upps: 'Uppsetning ehf.', stadur: 'Prófbær' },
    bun, auk: [{ heiti: 'Aukabúnaður A', teg: 'T1', stk: '2', il: 'x' }, {}, { teg: 'aðeins tegund' }],
    vok: [{ ek: 'x', ath: true, athTxt: 'Þjónustubók fannst ekki í vasa við stjórnstöð.' }, { il: 'x' }, { il: 'x' }, { il: 'x' }, {}],
    eld: [{ heiti: 'Djúpsteikingarpottur', il: 'x' }, { heiti: 'Steikarpanna', il: 'x' }, {}, {}],
    annad: 'Farið var yfir notkun handboða með starfsfólki í eldhúsi.' }, o || {});
}

test('nýja skjalið er til og ber allt efni gamla blaðsins', () => {
  assert.strictEqual(typeof SS.html, 'function', 'SlokkvikerfiSkyrsla.html vantar');
  const d = blad(), h = SS.html(d), t = an(h), L = linur(h);
  assert.ok(h.startsWith('<!DOCTYPE html>') && h.includes('class="sida"'), 'heilt skjal í sniðinu');
  assert.ok(h.includes('<title>Skoðunarskýrsla slökkvikerfis — Dæmi ehf. — 30.12.2026</title>'), 'titill glugga og skráar er sá sami og áður');
  // haus
  for (const s of ['Skoðunarskýrsla', 'Slökkvikerfi', 'Samn. nr', 'S-0000']) assert.ok(t.includes(s), 'vantar í haus: ' + s);
  // þjónustuaðili: það sem stóð í fæti gamla blaðsins
  for (const s of ['Þjónustuaðili', 'Prófþjónustan ehf.', 'Þjónustugata 2, 000 Prófbær', 'prof@example.is']) assert.ok(t.includes(s), 'vantar hjá þjónustuaðila: ' + s);
  assert.match(t, /sími 555 0000/i);
  // viðskiptavinur: nafn, tengiliður, heimilisfang, póstnúmer og sími eins og í gamla kassanum
  for (const s of ['Viðskiptavinur', 'Dæmi ehf.', 'Tengill Tengilsson', 'Dæmigata 1', '000 Prófbær', '555 0100']) assert.ok(t.includes(s), 'vantar hjá viðskiptavini: ' + s);
  // upplýsingareitirnir sex
  for (const s of ['Dags. skoðunar', '30/12/2026', 'Dags. viðgerða / úrbóta', 'Nafn skoðunarmanns', 'Prófari Prófsson', 'Nafn þjónustuaðila', 'Nafn fjargæsluaðila', 'Nafn uppsetningaraðila', 'Uppsetning ehf.']) assert.ok(t.includes(s), 'vantar: ' + s);
  // töflurnar: hausar og hver lína
  assert.ok(L.some(x => x.join('|') === 'Búnaður|Tegund|Stk.|Í lagi|Ekki í lagi|Sjá ath.'));
  assert.ok(L.some(x => x.join('|') === 'Vöktun og fl.|Í lagi|Ekki í lagi|Sjá ath.'));
  assert.ok(L.some(x => x.join('|') === 'Eldhústæki|Í lagi|Ekki í lagi|Sjá ath.'));
  BUNADUR.forEach(n => assert.ok(L.some(x => x.length === 6 && x[0] === n), 'vantar búnaðarlínu: ' + n));
  assert.deepStrictEqual(L.find(x => x[0] === BUNADUR[0]), [BUNADUR[0], 'Vökvi', '1', '[hak] x', '', ''], 'x í „Í lagi" verður hak, og x stendur áfram í textanum');
  assert.deepStrictEqual(L.find(x => x[0] === 'Hylki'), ['Hylki', '9 L', '1', '1', '', ''], 'fjöldi í „Í lagi" prentast sem tala');
  assert.deepStrictEqual(L.find(x => x[0] === BUNADUR[2]), [BUNADUR[2], '2022', '', '', '', '']);
  assert.deepStrictEqual(L.find(x => x[0] === 'Dreifistútar'), ['Dreifistútar', '', '6', '5', '1', '1'], 'athugasemd nr. 1');
  assert.deepStrictEqual(L.find(x => x[0] === BUNADUR[16]), [BUNADUR[16], '', '', '', '', ''], 'ómerkt lína prentast tóm eins og áður');
  // aukalínur: aðeins útfylltar (heiti, í lagi, ekki í lagi eða tegund), sú tóma ekki
  assert.deepStrictEqual(L.find(x => x[0] === 'Aukabúnaður A'), ['Aukabúnaður A', 'T1', '2', '[hak] x', '', '']);
  assert.ok(L.some(x => x.join('|') === '|aðeins tegund||||'), 'aukalína með tegund eina prentast (eins og í PDF-skjalinu)');
  assert.strictEqual(L.filter(x => x.length === 6 && x[0] !== 'Búnaður').length, 17 + 2);
  // vöktun: allar fimm; eldhústæki: allar línur blaðsins, líka þær auðu
  VOKTUN.forEach(n => assert.ok(L.some(x => x.length === 4 && x[0] === n), 'vantar vöktunarlínu: ' + n));
  assert.deepStrictEqual(L.find(x => x[0] === VOKTUN[0]), [VOKTUN[0], '', 'x', '2'], 'athugasemd nr. 2');
  assert.deepStrictEqual(L.find(x => x[0] === VOKTUN[1]), [VOKTUN[1], '[hak] x', '', '']);
  assert.deepStrictEqual(L.find(x => x[0] === 'Djúpsteikingarpottur'), ['Djúpsteikingarpottur', '[hak] x', '', '']);
  assert.strictEqual(L.filter(x => x.length === 4 && !/^(Vöktun og fl\.|Eldhústæki)$/.test(x[0])).length, 5 + 4);
  assert.match(efni(h), /<span class="ek">x<\/span>/, '„Ekki í lagi" er rautt');
  // athugasemdir: númeraðar í sömu röð og númerin í töflunum, og „Annað"
  for (const s of ['Athugasemdir / úrbætur', 'Athugasemdir:', 'Hlíf vantar á einn dreifistút yfir steikarpönnu.', 'Þjónustubók fannst ekki í vasa við stjórnstöð.', 'Annað:', 'Farið var yfir notkun handboða með starfsfólki í eldhúsi.']) assert.ok(t.includes(s), 'vantar: ' + s);
  assert.match(t, /1\. Hlíf vantar á einn dreifistút yfir steikarpönnu\. 2\. Þjónustubók fannst ekki í vasa við stjórnstöð\./);
  assert.ok(!t.includes('Engar.'));
  // fyrirvari, undirskrift og „F.h."
  for (const s of ['Afrit af skoðunarskýrslunni verður sent eldvarnareftirliti slökkviliðs ef kallað er eftir því.', 'Staður', 'Prófbær', 'Dagsetning', 'Nafn skoðunarmanns — starfsmannsnúmer', 'F.h. Brunahólf slökkvitæki ehf']) assert.ok(t.includes(s), 'vantar: ' + s);
  assert.ok((t.match(/30\/12\/2026/g) || []).length >= 2, 'dagsetningin stendur líka á undirskriftarlínunni');
  assert.deepStrictEqual(kortin(h), [[1, 'Prófanir'], [2, 'Prófanir'], [3, 'Uppsetning eldhústækja miðað við dreifistúta'], [4, 'Athugasemdir / úrbætur']]);
  assert.ok(!/\d{6}-\d{4}/.test(t), 'engin kennitala í skýrslunni');
});

test('skilyrðin: engin athugasemd → „Engar."; auð gildi; engar aukalínur; ekkert eldhústæki skráð; gamli fóturinn ef stillingin næst ekki', () => {
  const d = blad({ auk: [{}, {}], eld: [], annad: '' }); d.bun.forEach(r => { delete r.ath; delete r.athTxt; }); d.vok.forEach(r => { delete r.ath; delete r.athTxt; });
  Object.assign(d.haus, { samn: '', tengil: '', simi: '', dagsurb: '2027-01-15', fjarg: 'Vaktin ehf.' });
  const h = SS.html(d), t = an(h), L = linur(h);
  assert.ok(t.includes('Athugasemdir:') && t.includes('Engar.') && t.includes('Annað:'), '„Annað:" stendur alltaf, líka autt');
  assert.ok(t.includes('Samn. nr') && !t.includes('S-0000'));
  assert.ok(!t.includes('Tengill Tengilsson') && !t.includes('555 0100'), 'auðar línur viðskiptavinar prentast ekki');
  for (const s of ['15/01/2027', 'Vaktin ehf.']) assert.ok(t.includes(s), 'vantar: ' + s);
  assert.strictEqual(L.filter(x => x.length === 6 && x[0] !== 'Búnaður').length, 17, 'engin aukalína');
  assert.strictEqual(L.filter(x => x.length === 4 && !/^(Vöktun og fl\.|Eldhústæki)$/.test(x[0])).length, 5 + 1, 'engin eldhústæki → ein auð lína eins og í PDF-skjalinu');
  // athugasemd án texta heldur númerinu (númerin í töflunum mega ekki hliðrast)
  const d2 = blad(); d2.bun[3] = { il: 'x', ath: true, athTxt: '' };
  const t2 = an(SS.html(d2)); assert.match(t2, /1\. 2\. Hlíf vantar[^]*3\. Þjónustubók/);
  // branding næst ekki (541 óhlaðið): gamli fóturinn stendur eins og áður
  const a = gluggi({ an541: true }), ta = an(a.SS.html(blad()));
  assert.ok(ta.includes('Brunahólf slökkvitæki ehf') && ta.includes('Hlíðasmári 10, 201 Kópavogur'));
});

test('langt efni: margar athugasemdir, löng „Annað"-nóta og margar línur eru í töflum sem síðuskipti geta skipt, og ekkert er stytt', () => {
  const d = blad({ annad: Array.from({ length: 60 }, (_, i) => 'Setning númer ' + (i + 1) + ' um kerfið og eldhúsið.').join(' ') + '\nNý málsgrein í lokin.' });
  d.bun.forEach((r, i) => { r.ath = true; r.athTxt = 'Athugasemd við línu ' + (i + 1) + '. ' + 'Þarf að laga og yfirfara aftur. '.repeat(6).trim(); });
  d.auk = Array.from({ length: 9 }, (_, i) => ({ heiti: 'Aukabúnaður ' + (i + 1), teg: 'T', stk: '1', il: 'x' }));
  d.eld = Array.from({ length: 14 }, (_, i) => ({ heiti: 'Eldhústæki ' + (i + 1), il: 'x' }));
  const h = SS.html(d), t = an(h), L = linur(h), b = efni(h);
  d.bun.forEach((r, i) => assert.ok(t.includes((i + 1) + '. ' + r.athTxt), 'vantar athugasemd ' + (i + 1)));
  const bitar = L.filter(x => x.length === 1 && /Setning númer|Ný málsgrein/.test(x[0]));
  assert.ok(bitar.length >= 4, 'nótan skiptist í línur (' + bitar.length + ')');
  assert.strictEqual(bitar.map(x => x[0]).join(' ').replace(/^Annað: /, '').replace(/\s+/g, ' '), d.annad.replace(/\s+/g, ' '), 'öll nótan, í sömu röð');
  assert.strictEqual(L.filter(x => x.length === 6 && x[0] !== 'Búnaður').length, 17 + 9);
  assert.strictEqual(L.filter(x => x.length === 4 && /^Eldhústæki \d+$/.test(x[0])).length, 14);
  // löngu kaflarnir standa sem sjálfstæð kort með töfluna beint undir hausnum (604 skiptir aðeins slíkum kortum)
  assert.match(b, /<\/div><div class="kort"><div class="kh"><i>1<\/i> <h2>Prófanir<\/h2><\/div><table class="tf /);
  assert.match(b, /<\/div><div class="kort"><div class="kh"><i>4<\/i> <h2>Athugasemdir \/ úrbætur<\/h2><\/div><table class="tf /);
  assert.ok(!/<div class="tvo"/.test(b), 'ekkert í tveggja dálka röðun þegar efnið er langt');
  // venjulegt efni heldur röðun prufusíðunnar: búnaðartaflan við hlið upplýsinga og athugasemda, vöktun við hlið eldhústækja
  assert.strictEqual((efni(SS.html(blad())).match(/<div class="tvo"/g) || []).length, 2);
});

test('texti frá notanda er alltaf öruggur', () => {
  const d = blad({ annad: 'Panna <b>3</b> & „ryð"' }); d.haus.vidsk = 'Dæmi <script>x</script> & synir'; d.eld[0].heiti = '<img src=x>'; d.bun[6].athTxt = 'a<b';
  const h = SS.html(d);
  assert.ok(!/<script>x<\/script>/.test(h) && !/<img src=x>/.test(h));
  assert.ok(h.includes('Dæmi &lt;script&gt;x&lt;/script&gt; &amp; synir') && h.includes('Panna &lt;b&gt;3&lt;/b&gt; &amp; „ryð&quot;') && h.includes('&lt;img src=x&gt;') && h.includes('a&lt;b'));
  assert.strictEqual((h.match(/<script>/g) || []).length, 1, 'aðeins sniðskriftan: 602 fjarlægir eina skriftu fyrir PDF-teikninguna');
});

const MYND = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
test('undirskriftarmynd skoðunarmanns: með mynd stendur „Skoðunarmaður:" undir línunni, án hennar „Nafn skoðunarmanns — starfsmannsnúmer"', () => {
  const a = gluggi(); a.w.UttektUndirritun = { fyrir: n => (n === 'Prófari Prófsson' ? MYND : '') };
  const h = a.SS.html(blad()), t = an(h);
  assert.ok(h.includes('<img src="' + MYND + '" alt="Undirskrift">'));
  assert.match(h, /<div class="[^"]*\bus\b[^"]*">\s*<img /);
  assert.ok(t.includes('Skoðunarmaður:') && t.includes('Prófari Prófsson') && t.includes('F.h. Brunahólf slökkvitæki ehf'));
  assert.ok(!t.includes('Nafn skoðunarmanns — starfsmannsnúmer'));
  const myndir = s => (s.match(/<img [^>]*>/g) || []).filter(x => !/alt="Brunahólf"/.test(x));
  assert.strictEqual(myndir(SS.html(blad())).length, 0, 'engin mynd á skrá → engin mynd');
  const b = gluggi(); b.w.UttektUndirritun = { fyrir: () => 'https://example.is/undirskrift.png' };
  const hb = b.SS.html(blad()); assert.strictEqual(myndir(hb).length, 0, 'aðeins data:-myndir teiknast í PDF'); assert.ok(an(hb).includes('Nafn skoðunarmanns — starfsmannsnúmer'));
  const c = gluggi(); c.w.UttektUndirritun = { fyrir: () => { throw new Error('bilað'); } }; assert.doesNotThrow(() => c.SS.html(blad()));
  (h.match(/<img [^>]*>/g) || []).forEach(x => assert.match(x, /src="data:image\//));
});

// Gervi-jsPDF fyrir gömlu leiðina: hvert kall skilar sama hlut, output skilar merki.
const fals = teikn => ({ jsPDF: function () { const d = new Proxy({}, { get: (_, n) => n === 'output' ? () => { teikn.push('gamalt'); return 'GAMALT-PDF'; } : n === 'splitTextToSize' ? t => [String(t)] : n === 'getTextWidth' ? () => 10 : n === 'then' ? undefined : () => d }); return d; } });

test('PDF: nýja útlitið þegar teikningin tekst; án sniðs, með neyðarrofa eða bregðist teikningin fer gamla skjalið út og atvikið er skráð', async () => {
  const teikn = [];
  // 1) teikningin tekst
  const a = gluggi(); a.w.jspdf = fals(teikn); a.w.Skjalasnid.pdfBlob = async h => { teikn.push('nytt'); assert.ok(h.includes('class="sida') && h.includes('Dæmi ehf.')); assert.strictEqual((h.match(/<script>/g) || []).length, 1); return 'NYTT-PDF'; };
  assert.strictEqual(await a.SS.buildPdfBlob(blad()), 'NYTT-PDF'); assert.deepStrictEqual(teikn, ['nytt']); assert.strictEqual(a.vandamal.length, 0);
  // 2) sniðið (604) vantar
  teikn.length = 0; const b = gluggi({ an604: true }); b.w.jspdf = fals(teikn);
  assert.strictEqual(await b.SS.buildPdfBlob(blad()), 'GAMALT-PDF'); assert.deepStrictEqual(teikn, ['gamalt']); assert.strictEqual(b.vandamal.length, 0, 'ekkert atvik: gamla leiðin er þá sú rétta');
  // 3) neyðarrofinn: nýja teikningin er ekki einu sinni reynd
  teikn.length = 0; const c = gluggi({ stillingar: { skjalasnid: { gamalt: true } } }); c.w.jspdf = fals(teikn); c.w.Skjalasnid.pdfBlob = async () => { teikn.push('nytt'); return 'x'; };
  assert.strictEqual(await c.SS.buildPdfBlob(blad()), 'GAMALT-PDF'); assert.deepStrictEqual(teikn, ['gamalt']); assert.strictEqual(c.vandamal.length, 0);
  // 4) teikningin bregst: gamla skjalið fer út og atvikið er skráð, mest 160 stafir af villunni
  teikn.length = 0; const d = gluggi(); d.w.jspdf = fals(teikn); d.w.Skjalasnid.pdfBlob = async () => { throw new Error('Skjalið teiknaðist autt. ' + 'x'.repeat(400)); };
  assert.strictEqual(await d.SS.buildPdfBlob(blad()), 'GAMALT-PDF'); assert.deepStrictEqual(teikn, ['gamalt']);
  assert.strictEqual(d.vandamal.length, 1); assert.match(d.vandamal[0], /^skjalasnid_pdf_brast: slökkvikerfisskýrsla [^:]*: Skjalið teiknaðist autt\. x+$/);
  assert.ok(d.vandamal[0].split(': ').slice(2).join(': ').length <= 160, 'villutextinn er styttur');
  // 5) smíði nýja skjalsins sjálfs bregst: sama neyðarleið
  teikn.length = 0; const f = gluggi(); f.w.jspdf = fals(teikn); f.w.Skjalasnid.skjal = () => { throw new Error('smíðin brást'); };
  assert.strictEqual(await f.SS.buildPdfBlob(blad()), 'GAMALT-PDF'); assert.strictEqual(f.vandamal.length, 1);
});

test('prentun: nýja skjalið fer í prentgluggann og prentun er ræst; neyðarleiðirnar skrifa gamla blaðið; prentun stoppar aldrei', () => {
  // 1) nýja útlitið
  const a = gluggi(); assert.strictEqual(a.SS.prenta(blad()), undefined);
  assert.strictEqual(a.gluggar.length, 1); const ha = a.gluggar[0].skrifad;
  assert.ok(a.gluggar[0].lokad, 'skjalinu er lokað svo vafrinn ljúki hleðslu');
  assert.ok(ha.includes('class="sida"') && ha.includes('Dæmi ehf.') && an(ha).includes('Uppsetning eldhústækja miðað við dreifistúta'));
  assert.match(ha, /print\(\)/, 'prentun er ræst í glugganum eins og áður');
  assert.ok(ha.includes('<title>Skoðunarskýrsla slökkvikerfis — Dæmi ehf. — 30.12.2026</title>'));
  assert.strictEqual(a.vandamal.length, 0);
  // 2) sniðið vantar → gamla blaðið, óbreytt
  const b = gluggi({ an604: true }); b.SS.prenta(blad()); const hb = b.gluggar[0].skrifad;
  assert.ok(!hb.includes('class="sida"') && hb.includes('class="athbox"') && hb.includes('window.print()') && hb.includes('Skoðunarskýrsla<br>slökkvikerfis') && hb.includes('Dæmi ehf.'));
  assert.strictEqual(b.vandamal.length, 0);
  // 3) neyðarrofinn → gamla blaðið
  const c = gluggi({ stillingar: { skjalasnid: { gamalt: true } } }); c.SS.prenta(blad());
  assert.ok(c.gluggar[0].skrifad.includes('class="athbox"') && !c.gluggar[0].skrifad.includes('class="sida"')); assert.strictEqual(c.vandamal.length, 0);
  // 4) smíði nýja skjalsins bregst → gamla blaðið og atvikið skráð
  const d = gluggi(); d.w.Skjalasnid.skjal = () => { throw new Error('smíðin brást'); }; assert.doesNotThrow(() => d.SS.prenta(blad()));
  assert.ok(d.gluggar[0].skrifad.includes('class="athbox"') && d.gluggar[0].lokad);
  assert.strictEqual(d.vandamal.length, 1); assert.match(d.vandamal[0], /^skjalasnid_pdf_brast: slökkvikerfisskýrsla [^:]*: prentun: smíðin brást$/);
  // 5) sprettigluggi bannaður → sama tilkynning og áður, ekkert kast
  const f = gluggi({ enginnGluggi: true }); assert.doesNotThrow(() => f.SS.prenta(blad()));
  assert.deepStrictEqual(f.tilkynnt, ['Leyfðu sprettiglugga til að prenta.']);
});

test('formið og útreikningarnir eru ósnert: opinberu föllin eru þau sömu og summa/reikna skila sömu tölum', () => {
  for (const n of ['mount', 'prenta', 'summa', 'reikna', 'buildPdfBlob', 'endurlesa', 'veljaFlipa']) assert.strictEqual(typeof SS[n], 'function', n);
  const r = SS.reikna({ skodun: { verd: '25.000', magn: '2', afsl: '10' }, vinna: { verd: '10000', magn: '1,5' }, akstur: { verd: '5.000' }, afslattur: '0' });
  assert.strictEqual(r.brutto, 45000 + 15000 + 5000); assert.strictEqual(r.anVsk, 65000); assert.strictEqual(Math.round(r.vsk), 15600); assert.strictEqual(SS.summa({ skodun: { verd: '1.000' } }), 1000);
  assert.strictEqual(SS.summa({}), null, 'tómt verð er ekki 0 kr');
  // gamla blaðið og gamli PDF-smiðurinn standa í skránni sem varaleið
  assert.match(s386, /class="athbox"/); assert.match(s386, /doc\.output\('blob'\)/);
});
