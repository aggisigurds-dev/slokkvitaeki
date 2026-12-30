// Stigleiðsluskýrslan (544) í nýja útlitinu (604 Skjalasnið) — 30.12.2026.
// Agnar: „fyndu kanski öll skjöl, skjalagerð í kerfinu og samræmdu útlitið á þeim öllum" · „megi bara keyra í gegn að setja þetta á allt".
// Keyrsla: node --test test/skjalasnid-stigleidsla.test.cjs. Öll nöfn, heimilisföng, netföng og tölur hér eru tilbúin; ekkert fer á netið né í grunn.
//
// Það sem prófin verja:
//   1. Nýja skjalið ber SAMA efni og gamla PDF-ið (544 teikna): hver strengur er talinn upp hér að neðan.
//   2. Allar útgáfur virka: 5 ára yfirferð með þrýstiprófun, árleg án hennar, með og án úttaka, hver niðurstaða fyrir sig.
//   3. Langt efni (60 úttök, langar nótur) er sett upp í kortum sem síðuskipti geta skipt; ekkert er stytt.
//   4. Neyðarleiðin: án sniðsins (604), með neyðarrofanum, eða bregðist teikningin, fer skýrslan út í gamla útlitinu. Hún stoppar aldrei.
//   5. Skilagildin halda sér: bua → Blob, vista → slóðin í geymslunni.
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
const s543 = les('js/patches/543-stigleidsla-vinnuform.js');
const s544 = les('js/patches/544-stigl-skyrsla-pdf.js');

// Gluggi þar sem `window` er sjálft yfirsviðið (eins og í vafra). `o.an604`: sniðið vantar. `o.an541`: verkfærin vantar. `o.stillingar`: app_settings.
function gluggi(o) {
  o = o || {};
  const noop = () => {};
  const el = () => ({ id: '', textContent: '', innerHTML: '', style: {}, dataset: {}, classList: { contains: () => false, add: noop, remove: noop, toggle: noop }, appendChild: noop, insertBefore: noop, addEventListener: noop, setAttribute: noop, querySelector: () => null, querySelectorAll: () => [], remove: noop, contains: () => false, firstChild: null, parentNode: null });
  const document = { readyState: 'complete', addEventListener: noop, dispatchEvent: noop, getElementById: () => null, createElement: el, head: el(), documentElement: el(), body: el(), activeElement: null };
  const vandamal = [];
  const w = { document, console: { log: noop, warn: noop, error: noop }, setTimeout: () => 0, setInterval: () => 0, clearTimeout: noop, Date, Math, JSON, Object, Array, String, Number, RegExp, Map, Set, WeakSet, Promise, Uint8Array, parseInt, parseFloat, isFinite, Error,
    URL, Blob, atob, btoa, CustomEvent: function () {}, MutationObserver: function () { this.observe = noop; }, addEventListener: noop, location: { origin: 'https://example.is' }, SUPABASE_URL: 'https://x.supabase.co',
    logProblem: (k, t) => vandamal.push(k + ': ' + t), AppSettings: { path: l => (o.stillingar || {})[l] }, fetch: async () => { throw new Error('ekkert net í prófi'); } };
  w.window = w;
  vm.createContext(w);
  vm.runInContext(s602, w, { filename: '602.js' });
  if (!o.an604) vm.runInContext(s604, w, { filename: '604.js' });
  // sama röð og í index.html: 543, 544 og SÍÐAST 541 (544 sækir verkfærin þegar á þau reynir, ekki við hleðslu)
  vm.runInContext(s543, w, { filename: '543.js' });
  vm.runInContext(s544, w, { filename: '544.js' });
  if (!o.an541) vm.runInContext(s541, w, { filename: '541.js' });
  return { w, vandamal, SV: w.StiglVinnuform, SP: w.StiglSkyrslaPdf };
}
const G = gluggi(), SV = G.SV, SP = G.SP;
const af = h => h.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const an = h => af(h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/data:[^"')]+/g, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
const linur = h => (h.replace(/<script[\s\S]*?<\/script>/g, '').match(/<tr[\s\S]*?<\/tr>/g) || []).map(r => (r.match(/<t[dh][\s\S]*?<\/t[dh]>/g) || []).map(c => af(c.replace(/<svg[\s\S]*?<\/svg>/g, '[hak] ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()));
// kortin í röð: [[númer, heiti], …]
const kortin = h => [...h.matchAll(/<div class="kh"><i>(\d+)<\/i> <h2>([^<]*)<\/h2>/g)].map(m => [+m[1], af(m[2])]);
const efni = h => h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '');

const CO = { id: 195, nafn: 'Dæmi ehf.', customer_base_id: 146, heimilisfang: 'Prófstræti 1', postnumer: '000 Prófbær' };
const BR = { felag: 'Prófþjónustan ehf.', heimili: 'Þjónustugata 2, 000 Prófbær', simi: '555 0000', netfang: 'prof@example.is' };
const VF = () => SV.vfUr({ kerfi: { tegund: 'thurr', fjoldi: 2, inntak: 'Við aðalinngang, tæming í kjallara', tengi: 'DN 80 / Storz B', thrystingur: '10', sidasta_prof: '2022-05-10' } });
// 8 í lagi · 1 athugasemd · 1 á ekki við · 2 ómetin (sama uppsetning og í test/stigl-skyrsla.test.cjs)
function yfirferd(teg, o) {
  const atridi = {}; SV.ATRIDI.forEach((a, i) => { atridi[a[0]] = i < 8 ? 'ok' : (i === 8 ? 'ath' : (i === 9 ? 'na' : '')); });
  return Object.assign({ dags: '2026-12-03', madur: 'Prófari Prófsson', teg, atridi,
    uttok: [{ st: 'Jarðhæð', v: 'ok', nota: '' }, { st: '2. hæð', v: 'ath', nota: 'Lok vantar' }, { st: '3. hæð', v: '', nota: '' }],
    prof: { thr: '12,5', timi: '2', upphaf: '12,5', lok: '12,4', leki: 'nei', hvar: '', pipari: 'Pípari Pípuson' },
    nid: 'ath', urbot: '2027-01-15', afrit: true, nota: 'Skipta um lok á 2. hæð.' }, o || {});
}
const CTX = () => ({ co: CO, k: '2026', atridi: SV.ATRIDI, manudur: 12, br: BR });
const E = (teg, o, sp) => (sp || SP).efni(SV.skjalRod(195, CO, VF(), 2026, yfirferd(teg, o)), CTX());

test('nýja skjalið er til og ber allt efni gamla PDF-skjalsins (5 ára yfirferð með þrýstiprófun)', () => {
  assert.strictEqual(typeof SP.html, 'function', 'StiglSkyrslaPdf.html vantar');
  const e = E('5ara'), h = SP.html(e), t = an(h);
  assert.ok(h.startsWith('<!DOCTYPE html>') && h.includes('class="sida"'), 'heilt skjal í sniðinu');
  // haus: yfirskrift, titill, ár og tegund
  for (const s of ['5 ára yfirferð með þrýstiprófun', 'Yfirferð stigleiðslu', 'Yfirferð 2026', '5 ára yfirferð']) assert.ok(t.includes(s), 'vantar í haus: ' + s);
  // þjónustuaðili: það sem stóð í fæti gamla skjalsins
  for (const s of ['Þjónustuaðili', 'Prófþjónustan ehf.', 'Þjónustugata 2, 000 Prófbær', 'prof@example.is']) assert.ok(t.includes(s), 'vantar hjá þjónustuaðila: ' + s);
  assert.match(t, /sími 555 0000/i);
  // viðskiptavinur: sömu reitir og vinstri kassinn
  for (const s of ['Viðskiptavinur', 'Dæmi ehf.', 'Prófstræti 1, 000 Prófbær', 'Stigleiðsla: Þurr stigleiðsla · 2 stk · tengi DN 80 / Storz B', 'Inntak og tæming: Við aðalinngang, tæming í kjallara']) assert.ok(t.includes(s), 'vantar hjá viðskiptavini: ' + s);
  // lykilatriðin: hvert heiti og gildi úr hægri kassanum
  e.haegri.forEach(r => { assert.ok(t.includes(r[0]), 'vantar heiti: ' + r[0]); assert.ok(t.includes(r[1]), 'vantar gildi: ' + r[1]); });
  for (const s of ['Dags. yfirferðar', '03/12/2026', 'Skoðunarmaður', 'Prófari Prófsson', 'Þrýstingur á skilti', '10 bör', 'Síðasta þrýstiprófun', '10/05/2022', 'Næsta yfirferð', 'desember 2027']) assert.ok(t.includes(s), 'vantar: ' + s);
  // gátlistinn: flokkur, númeraður liður og niðurstaða í hverri línu
  const L = linur(h);
  SV.ATRIDI.forEach((a, i) => { const r = L.find(x => x[1] === (i + 1) + '. ' + a[2]); assert.ok(r, 'vantar lið ' + (i + 1) + ': ' + a[2]); assert.strictEqual(r[0], a[1], 'flokkurinn fylgir hverri línu'); assert.strictEqual(r[2].replace('[hak] ', ''), e.lidir[i].texti); });
  const nid = SV.ATRIDI.map((a, i) => L.find(x => x[1] === (i + 1) + '. ' + a[2])[2]);
  assert.deepStrictEqual([nid.filter(x => x === '[hak] Í lagi').length, nid.filter(x => x === 'Athugasemd').length, nid.filter(x => x === 'Á ekki við').length, nid.filter(x => x === 'Ekki metið').length], [8, 1, 1, 2]);
  assert.strictEqual((efni(h).match(/<tr class="ks-f1">/g) || []).length, new Set(SV.ATRIDI.map(a => a[1])).size, 'fyrsta lína hvers flokks er merkt: þar stendur flokksheitið');
  assert.ok(!/rowspan/.test(efni(h)), 'engin samfelld hólf: þau slitna þegar tafla skiptist milli síðna');
  assert.ok(t.includes(e.samantekt) && e.samantekt.includes('8 af 12 atriðum í lagi'), 'samantektin');
  // úttök á hæðum
  for (const s of ['Úttök á hæðum', 'Hæð / stigahús', 'Athugasemd', 'Metið á hverju úttaki: til staðar og aðgengilegt, slöngutengi og pakkning, loki lokaður og liðugur, lok með keðju, merking, skápur og lás.']) assert.ok(t.includes(s), 'vantar: ' + s);
  assert.deepStrictEqual(L.find(x => x[0] === 'Jarðhæð'), ['Jarðhæð', '[hak] Í lagi', '']);
  assert.deepStrictEqual(L.find(x => x[0] === '2. hæð'), ['2. hæð', 'Athugasemd', 'Lok vantar']);
  assert.deepStrictEqual(L.find(x => x[0] === '3. hæð'), ['3. hæð', 'Ekki metið', '']);
  // þrýstiprófun: hvert heiti og gildi
  e.prof.forEach(r => { assert.ok(t.includes(r[0]), 'vantar heiti: ' + r[0]); assert.ok(t.includes(r[1]), 'vantar gildi: ' + r[1]); });
  for (const s of ['Prófunarþrýstingur', '12,5 bör', 'Tími', '2 klst.', 'Þrýstingur í lok', '12,4 bör', 'Leki á samskeytum', 'Nei', 'Pípulagningameistari', 'Pípari Pípuson']) assert.ok(t.includes(s), 'vantar: ' + s);
  // niðurstaða
  for (const s of ['Niðurstaða yfirferðar', 'ATHUGASEMDIR - ÚRBÓTA ÞÖRF', 'Úrbótum lokið fyrir: 15/01/2027', 'Afrit sent slökkviliði']) assert.ok(t.includes(s), 'vantar: ' + s);
  // athugasemdir
  for (const s of ['Athugasemdir og úrbætur', 'Athugasemd við:', SV.ATRIDI[8][2], 'Úttak 2. hæð: Lok vantar', 'Nóta skoðunarmanns:', 'Skipta um lok á 2. hæð.']) assert.ok(t.includes(s), 'vantar: ' + s);
  // fyrirvari, undirskriftir og „F.h."
  assert.ok(t.includes(e.fyrirvari), 'fyrirvarinn orðrétt');
  for (const s of ['Móttekið af hálfu eiganda', 'Dagsetning', 'F.h. Prófþjónustan ehf.']) assert.ok(t.includes(s), 'vantar: ' + s);
  assert.ok((t.match(/03\/12\/2026/g) || []).length >= 2, 'dagsetningin stendur líka á undirskriftarlínunni');
  // kortin númeruð í röð
  assert.deepStrictEqual(kortin(h), [[1, 'Skoðunaratriði'], [2, 'Úttök á hæðum'], [3, 'Þrýstiprófun'], [4, 'Niðurstaða yfirferðar'], [5, 'Athugasemdir og úrbætur']]);
  assert.ok(!/\d{6}-\d{4}/.test(t) && !t.includes('146'), 'engin kennitala eða base-id í skýrslunni');
});

test('árleg yfirferð: annar undirtitill og engin þrýstiprófun; án úttaka hverfur sá kafli', () => {
  const e = E('arleg'), h = SP.html(e), t = an(h);
  for (const s of ['Árleg yfirferð og þjónusta', 'Yfirferð stigleiðslu', 'Yfirferð 2026', 'Árleg yfirferð', 'Úttök á hæðum']) assert.ok(t.includes(s), 'vantar: ' + s);
  assert.ok(!t.includes('5 ára') && !/<h2>Þrýstiprófun/.test(h) && !t.includes('Prófunarþrýstingur') && !t.includes('Pípulagningameistari'), 'engin þrýstiprófun í árlegri yfirferð');
  assert.deepStrictEqual(kortin(h), [[1, 'Skoðunaratriði'], [2, 'Úttök á hæðum'], [3, 'Niðurstaða yfirferðar'], [4, 'Athugasemdir og úrbætur']]);
  // engin úttök: hvorki taflan né skýringin; 5 ára án úttaka heldur þrýstiprófuninni
  const h0 = SP.html(E('arleg', { uttok: [] })), t0 = an(h0);
  assert.ok(!t0.includes('Úttök á hæðum') && !t0.includes('Metið á hverju úttaki') && !t0.includes('Hæð / stigahús'));
  assert.deepStrictEqual(kortin(h0), [[1, 'Skoðunaratriði'], [2, 'Niðurstaða yfirferðar'], [3, 'Athugasemdir og úrbætur']]);
  assert.deepStrictEqual(kortin(SP.html(E('5ara', { uttok: [] }))), [[1, 'Skoðunaratriði'], [2, 'Þrýstiprófun'], [3, 'Niðurstaða yfirferðar'], [4, 'Athugasemdir og úrbætur']]);
});

test('niðurstaðan: í lagi er ekki rauð, hinar eru það; úrbótadagur og afrit prentast aðeins þegar þau eru skráð', () => {
  const ok = SP.html(E('arleg', { nid: 'ok', urbot: '', afrit: false, nota: '', uttok: [], atridi: Object.fromEntries(SV.ATRIDI.map(a => [a[0], 'ok'])) })), tok = an(ok);
  assert.ok(tok.includes('Í LAGI') && !/class="ek"[^>]*>\s*Í LAGI/.test(ok), 'í lagi er ekki rautt');
  assert.ok(!tok.includes('Úrbótum lokið fyrir') && !tok.includes('Afrit sent slökkviliði'));
  assert.ok(tok.includes('Engar athugasemdir skráðar.') && !tok.includes('Athugasemd við:') && !tok.includes('Nóta skoðunarmanns:'));
  assert.ok(tok.includes('12 af 12 atriðum í lagi'));
  const on = SP.html(E('arleg', { nid: 'onothaef' })); assert.match(on, /class="ek"[^>]*>ÓNOTHÆF/);
  const ath = SP.html(E('arleg')); assert.match(ath, /class="ek"[^>]*>ATHUGASEMDIR - ÚRBÓTA ÞÖRF/);
  const eng = SP.html(E('arleg', { nid: '' })), teng = an(eng); assert.ok(teng.includes('EKKI SKRÁÐ') && !/class="ek"[^>]*>EKKI SKRÁÐ/.test(eng));
  // óskráð kerfi og enginn skoðunarmaður: sömu staðgenglar og í gamla skjalinu
  const tomt = G.SP.efni(SV.skjalRod(195, { nafn: 'Dæmi ehf.' }, SV.vfUr({}), 2026, { dags: '2026-12-03', teg: 'arleg', atridi: {} }), { atridi: SV.ATRIDI, br: BR });
  const tt = an(SP.html(tomt));
  for (const s of ['Stigleiðsla: óskráð', 'Inntak og tæming: —', 'óskráð', 'EKKI SKRÁÐ', '0 af 12 atriðum í lagi · 12 ekki metið', 'Engar athugasemdir skráðar.']) assert.ok(tt.includes(s), 'vantar: ' + s);
});

test('langt efni: 60 úttök með nótum og löng nóta eru í töflum sem síðuskipti geta skipt, og ekkert er stytt', () => {
  const uttok = Array.from({ length: 60 }, (_, i) => ({ st: (i + 1) + '. hæð, stigahús ' + 'ABC'[i % 3], v: i % 4 === 0 ? 'ath' : 'ok', nota: i % 4 === 0 ? 'Lok vantar á úttak og keðjan er slitin, númer ' + (i + 1) + '. ' + 'Þarf að skipta um pakkningu. '.repeat(5).trim() : '' }));
  const nota = Array.from({ length: 40 }, (_, i) => 'Setning númer ' + (i + 1) + ' um lögnina og inntakið.').join(' ');
  const e = E('5ara', { uttok, nota }), h = SP.html(e), t = an(h), L = linur(h);
  assert.strictEqual(e.uttok.length, 60);
  e.uttok.forEach(u => { const r = L.find(x => x[0] === u.stadur); assert.ok(r, 'vantar úttak ' + u.stadur); assert.strictEqual(r[2], u.nota, 'nótan óstytt'); });
  e.ath.forEach(a => assert.ok(t.includes(a), 'vantar athugasemd: ' + a.slice(0, 40)));
  assert.ok(t.includes(nota.slice(0, 200)) || nota.split('. ').every(s => t.includes(s.replace(/\.$/, ''))), 'öll nótan');
  // löngu kaflarnir standa sem sjálfstæð kort með töfluna beint undir hausnum (604 skiptir aðeins slíkum kortum), ekki hlið við hlið
  const b = efni(h);
  assert.match(b, /<\/div><div class="kort"><div class="kh"><i>2<\/i> <h2>Úttök á hæðum<\/h2><\/div><table class="tf /, 'úttakataflan er skiptanleg');
  assert.match(b, /<div class="kort"><div class="kh"><i>5<\/i> <h2>Athugasemdir og úrbætur<\/h2><\/div><table class="tf /, 'athugasemdakortið er skiptanlegt');
  const tvo = b.match(/<div class="tvo"[\s\S]*$/); assert.ok(!tvo || !/Úttök á hæðum|Athugasemdir og úrbætur/.test(tvo[0]), 'langir kaflar eru ekki í tveggja dálka röðun');
  // stutt efni heldur röðun prufusíðunnar: úttök og þrýstiprófun hlið við hlið, niðurstaða og athugasemdir hlið við hlið
  const st = efni(SP.html(E('5ara')));
  assert.strictEqual((st.match(/<div class="tvo"/g) || []).length, 2);
});

test('texti frá notanda er alltaf öruggur', () => {
  const h = SP.html(E('5ara', { madur: 'Prófari <b>P</b>', nota: 'Stútur <i>3</i> & „ryð"', uttok: [{ st: '<script>x</script>', v: 'ath', nota: 'a<b' }] }));
  assert.ok(!/<script>x<\/script>/.test(h) && h.includes('&lt;script&gt;x&lt;/script&gt;') && h.includes('Stútur &lt;i&gt;3&lt;/i&gt; &amp; „ryð&quot;') && h.includes('Prófari &lt;b&gt;P&lt;/b&gt;'));
  assert.strictEqual((h.match(/<script>/g) || []).length, 1, 'aðeins sniðskriftan: 602 fjarlægir eina skriftu fyrir PDF-teikninguna');
});

test('undirskriftarmynd skoðunarmanns fer á línuna sem data:-mynd þegar hún er til, og engin annars', () => {
  const mynd = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
  const a = gluggi(); a.w.UttektUndirritun = { fyrir: n => (n === 'Prófari Prófsson' ? mynd : '') };
  const h = a.SP.html(E('5ara', null, a.SP));
  assert.ok(h.includes('<img src="' + mynd + '" alt="Undirskrift">'));
  assert.match(h, /<div class="[^"]*\bus\b[^"]*">\s*<img /);
  assert.ok(an(h).includes('Skoðunarmaður') && an(h).includes('Prófari Prófsson') && an(h).includes('Móttekið af hálfu eiganda'));
  const myndir = s => (s.match(/<img [^>]*>/g) || []).filter(x => !/alt="Brunahólf"/.test(x));
  assert.strictEqual(myndir(SP.html(E('5ara'))).length, 0, 'engin mynd á skrá → engin mynd');
  assert.strictEqual(myndir(a.SP.html(E('5ara', { madur: 'Annar Maður' }, a.SP))).length, 0);
  const b = gluggi(); b.w.UttektUndirritun = { fyrir: () => 'https://example.is/undirskrift.png' }; assert.strictEqual(myndir(b.SP.html(E('5ara', null, b.SP))).length, 0, 'aðeins data:-myndir teiknast í PDF');
  (h.match(/<img [^>]*>/g) || []).forEach(x => assert.match(x, /src="data:image\//));
});

// Gervi-jsPDF fyrir gömlu leiðina: hvert kall skilar sama hlut, output skilar merki.
const fals = teikn => ({ jsPDF: function () { const d = new Proxy({}, { get: (_, n) => n === 'output' ? () => { teikn.push('gamalt'); return 'GAMALT-PDF'; } : n === 'splitTextToSize' ? t => [String(t)] : n === 'getTextWidth' ? () => 10 : n === 'then' ? undefined : () => d }); return d; } });

test('PDF: nýja útlitið þegar teikningin tekst; án sniðs, með neyðarrofa eða bregðist teikningin fer gamla skjalið út og atvikið er skráð', async () => {
  const teikn = [];
  // 1) teikningin tekst
  const a = gluggi(); a.w.jspdf = fals(teikn); a.w.Skjalasnid.pdfBlob = async h => { teikn.push('nytt'); assert.ok(h.includes('class="sida') && h.includes('Dæmi ehf.')); return 'NYTT-PDF'; };
  assert.strictEqual(await a.SP.bua(E('5ara', null, a.SP)), 'NYTT-PDF'); assert.deepStrictEqual(teikn, ['nytt']); assert.strictEqual(a.vandamal.length, 0);
  // 2) sniðið (604) vantar
  teikn.length = 0; const b = gluggi({ an604: true }); b.w.jspdf = fals(teikn);
  assert.strictEqual(await b.SP.bua(E('5ara', null, b.SP)), 'GAMALT-PDF'); assert.deepStrictEqual(teikn, ['gamalt']); assert.strictEqual(b.vandamal.length, 0, 'ekkert atvik: gamla leiðin er þá sú rétta');
  // 3) neyðarrofinn: nýja teikningin er ekki einu sinni reynd
  teikn.length = 0; const c = gluggi({ stillingar: { skjalasnid: { gamalt: true } } }); c.w.jspdf = fals(teikn); c.w.Skjalasnid.pdfBlob = async () => { teikn.push('nytt'); return 'x'; };
  assert.strictEqual(await c.SP.bua(E('5ara', null, c.SP)), 'GAMALT-PDF'); assert.deepStrictEqual(teikn, ['gamalt']); assert.strictEqual(c.vandamal.length, 0);
  // 4) teikningin bregst: gamla skjalið fer út og atvikið er skráð, mest 160 stafir af villunni
  teikn.length = 0; const d = gluggi(); d.w.jspdf = fals(teikn); d.w.Skjalasnid.pdfBlob = async () => { throw new Error('Skjalið teiknaðist autt. ' + 'x'.repeat(400)); };
  assert.strictEqual(await d.SP.bua(E('arleg', null, d.SP)), 'GAMALT-PDF'); assert.deepStrictEqual(teikn, ['gamalt']);
  assert.strictEqual(d.vandamal.length, 1); assert.match(d.vandamal[0], /^skjalasnid_pdf_brast: stigleiðsluskýrsla [^:]*: Skjalið teiknaðist autt\. x+$/);
  assert.ok(d.vandamal[0].split(': ').slice(2).join(': ').length <= 160, 'villutextinn er styttur');
  // 5) smíði nýja skjalsins sjálfs bregst: sama neyðarleið
  teikn.length = 0; const f = gluggi(); f.w.jspdf = fals(teikn); f.w.Skjalasnid.skjal = () => { throw new Error('smíðin brást'); };
  assert.strictEqual(await f.SP.bua(E('5ara', null, f.SP)), 'GAMALT-PDF'); assert.strictEqual(f.vandamal.length, 1);
  // 6) verkfærin (541) vantar: sama villa og áður, skýr og kastað (543 vistar þá röðina án slóðar)
  const g = gluggi({ an541: true }); await assert.rejects(() => g.SP.bua(E('5ara', null, g.SP)), /PDF-verkfærin \(541\) eru ekki hlaðin/);
});

test('vista skilar slóðinni í geymslunni eins og áður, hvort sem nýja eða gamla skjalið fór upp, og atvikið nefnir staðinn', async () => {
  const rod = SV.skjalRod(195, CO, VF(), 2026, yfirferd('5ara'));
  const geymsla = (w, upp) => { w.DB = { sb: { storage: { from: f => ({ upload: async (p, blob, o) => { upp.push({ f, p, blob, o }); return { error: null }; } }) } } }; };
  const a = gluggi(), uppA = []; geymsla(a.w, uppA); a.w.jspdf = fals([]); a.w.Skjalasnid.pdfBlob = async () => 'NYTT-PDF';
  const sp = await a.SP.vista(195, rod, CTX());
  assert.match(sp, /^samningar\/stigleidsla-skyrslur\/195\/2026_[0-9a-f]{16}\.pdf$/); assert.strictEqual(uppA.length, 1);
  assert.strictEqual(uppA[0].blob, 'NYTT-PDF'); assert.strictEqual('samningar/' + uppA[0].p, sp); assert.strictEqual(uppA[0].o.contentType, 'application/pdf'); assert.strictEqual(uppA[0].o.upsert, false);
  const b = gluggi(), uppB = []; geymsla(b.w, uppB); b.w.jspdf = fals([]); b.w.Skjalasnid.pdfBlob = async () => { throw new Error('Efnið kemst ekki á blaðið: eitt kort er stærra en heil síða.'); };
  assert.match(await b.SP.vista(195, rod, CTX()), /^samningar\/stigleidsla-skyrslur\/195\/2026_[0-9a-f]{16}\.pdf$/); assert.strictEqual(uppB[0].blob, 'GAMALT-PDF');
  assert.match(b.vandamal[0], /^skjalasnid_pdf_brast: stigleiðsluskýrsla fid 195 2026: Efnið kemst ekki á blaðið/);
});

test('það sem aðrar skrár nota er óbreytt: efni, teikna og geymsluföllin; gamli teiknarinn ber sömu strengi', () => {
  for (const n of ['efni', 'teikna', 'bua', 'vista', 'eyda', 'slod', 'erOkkarSlod']) assert.strictEqual(typeof SP[n], 'function', n);
  assert.strictEqual(SP.BUCKET, 'samningar'); assert.strictEqual(SP.FOLDER, 'stigleidsla-skyrslur'); assert.strictEqual(SP.version, '544');
  const d = { texts: [] }; ['setFont', 'setFontSize', 'setTextColor', 'setDrawColor', 'setLineWidth', 'setFillColor', 'rect', 'line', 'addImage', 'addPage'].forEach(m => { d[m] = () => {}; });
  d.text = s => { (Array.isArray(s) ? s : [s]).forEach(x => d.texts.push(String(x))); }; d.getTextWidth = s => String(s).length * 4.2; d.splitTextToSize = s => [String(s)];
  SP.teikna(d, E('5ara'), null);
  for (const s of ['YFIRFERÐ STIGLEIÐSLU', '5 ÁRA YFIRFERÐ MEÐ ÞRÝSTIPRÓFUN', 'Skoðunaratriði', 'NIÐURSTAÐA YFIRFERÐAR', 'F.h. Prófþjónustan ehf.']) assert.ok(d.texts.join('\n').includes(s), 'gamli teiknarinn: ' + s);
});
