// Úðakerfisskýrslan (541) í nýja útlitinu (604 Skjalasnið) — 30.12.2026.
// Agnar: „fyndu kanski öll skjöl, skjalagerð í kerfinu og samræmdu útlitið á þeim öllum" · „megi bara keyra í gegn að setja þetta á allt".
// Keyrsla: node --test test/skjalasnid-udakerfi.test.cjs. Öll nöfn, heimilisföng, netföng og tölur hér eru tilbúin; ekkert fer á netið né í grunn.
//
// Það sem prófin verja:
//   1. Nýja skjalið ber SAMA efni og gamla PDF-ið (541 teikna): hver strengur er talinn upp hér að neðan.
//   2. Allar útgáfur virka: ársfjórðungsskýrsla og hinar tíðnirnar, með og án athugasemda, með og án undirskriftarmyndar.
//   3. Ómetinn liður prentast „Ekki metið" og aldrei með haki.
//   4. Neyðarleiðin: án sniðsins (604), með neyðarrofanum, eða bregðist teikningin, fer skýrslan út í gamla útlitinu. Hún stoppar aldrei.
//   5. Skilagildin halda sér: bua → Blob, vista → slóðin í geymslunni; verkfærin (tol) sem 544, 386, 590 og 592 nota eru óbreytt.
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
const s539 = les('js/patches/539-vatnsudakerfi-vinnuform.js');
const s541 = les('js/patches/541-uda-skyrsla-pdf.js');

// Gluggi þar sem `window` er sjálft yfirsviðið (eins og í vafra). `o.an604`: sniðið vantar. `o.stillingar`: app_settings.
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
  vm.runInContext(s539, w, { filename: '539.js' });
  vm.runInContext(s541, w, { filename: '541.js' });
  return { w, vandamal, UV: w.UdaVinnuform, UP: w.UdaSkyrslaPdf };
}
const G = gluggi(), UV = G.UV, UP = G.UP;
const af = h => h.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
// sýnilegi textinn: án stíla, skrifta og mynda
const an = h => af(h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/data:[^"')]+/g, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
// töflulínur skjalsins: [[reitur, reitur …], …] — hak (svg) verður að „[hak]"
const linur = h => (h.replace(/<script[\s\S]*?<\/script>/g, '').match(/<tr[\s\S]*?<\/tr>/g) || []).map(r => (r.match(/<t[dh][\s\S]*?<\/t[dh]>/g) || []).map(c => af(c.replace(/<svg[\s\S]*?<\/svg>/g, '[hak] ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()));

const CO = { id: 1404, nafn: 'Dæmi ehf.', customer_base_id: 921, heimilisfang: 'Prófgata 1', postnumer: '000 Prófbær' };
const BR = { felag: 'Prófþjónustan ehf.', heimili: 'Þjónustugata 2, 000 Prófbær', simi: '555 0000', netfang: 'prof@example.is' };
// 7 í lagi · 1 athugasemd · 1 ómetið (sama uppsetning og í test/uda-skyrsla-pdf.test.cjs)
function rodin(tidni, einingar, nota, o) {
  o = o || {};
  const vf = UV.vfUr({ tidni, einingar, fra: '2026-01-01' }, null);
  const atridi = {}; UV.ATRIDI.forEach((a, i) => { atridi[a[0]] = o.alltILagi ? 'ok' : (i < 7 ? 'ok' : (i === 7 ? 'ath' : '')); });
  const k = tidni === 4 ? '2026-Q4' : tidni === 2 ? '2026-H2' : tidni === 12 ? '2026-M11' : '2026';
  const rod = UV.skjalRod(1404, o.co || CO, vf, k, { dags: '2026-11-15', madur: o.madur == null ? 'Prófari Prófsson' : o.madur, atridi, nota: nota == null ? 'Dæla ræst og allt í lagi. Þrýstingur 6,2 bar.' : nota });
  const tb = UV.timabil(2026, tidni).find(t => t.k === k);
  return { rod, ctx: { co: o.co || CO, k, tb, atridi: UV.ATRIDI, kerfi: o.kerfi == null ? 'Sprinkler í lager og verslun' : o.kerfi, br: BR } };
}
const efni = (tidni, einingar, nota, o) => { const r = rodin(tidni, einingar, nota, o); return UP.efni(r.rod, r.ctx); };

test('nýja skjalið er til og ber allt efni gamla PDF-skjalsins (ársfjórðungsskýrsla)', () => {
  assert.strictEqual(typeof UP.html, 'function', 'UdaSkyrslaPdf.html vantar');
  const e = efni(4, 120), h = UP.html(e), t = an(h);
  assert.ok(h.startsWith('<!DOCTYPE html>') && h.includes('class="sida"'), 'heilt skjal í sniðinu');
  // haus: yfirskrift, titill og tímabil
  for (const s of ['Ársfjórðungsskýrsla', 'Úðaslökkvikerfi', 'Tímabil', '4. ársfjórðungur 2026', 'okt–des 2026']) assert.ok(t.includes(s), 'vantar í haus: ' + s);
  // þjónustuaðili: heiti og það sem stóð í fæti gamla skjalsins (heimilisfang, sími, netfang)
  for (const s of ['Þjónustuaðili', 'Prófþjónustan ehf.', 'Þjónustugata 2, 000 Prófbær', '555 0000', 'prof@example.is']) assert.ok(t.includes(s), 'vantar hjá þjónustuaðila: ' + s);
  assert.match(t, /sími 555 0000/i, 'síminn ber heitið „sími" eins og í fætinum');
  // viðskiptavinur: sömu reitir og vinstri kassinn
  for (const s of ['Viðskiptavinur', 'Dæmi ehf.', 'Prófgata 1', '000 Prófbær', 'Kerfi: Sprinkler í lager og verslun']) assert.ok(t.includes(s), 'vantar hjá viðskiptavini: ' + s);
  // lykiltölur skoðunarinnar: hvert heiti og gildi úr hægri kassanum
  e.haegri.forEach(r => { assert.ok(t.includes(r[0]), 'vantar heiti: ' + r[0]); assert.ok(t.includes(r[1]), 'vantar gildi: ' + r[1]); });
  for (const s of ['Dags. skoðunar', '15/11/2026', 'Skoðunarmaður', 'Prófari Prófsson', 'Tíðni skoðana', 'ársfjórðungslega (4 × á ári)', 'Einingar (úðastútar)', '120']) assert.ok(t.includes(s), 'vantar: ' + s);
  // gátlistinn: fyrirsögn, dálkahausar, hver liður með númeri og niðurstöðu
  for (const s of ['Skoðunaratriði', 'Atriði', 'Niðurstaða']) assert.ok(t.includes(s), 'vantar: ' + s);
  const L = linur(h);
  UV.ATRIDI.forEach((a, i) => { const r = L.find(x => x[0] === (i + 1) + '. ' + a[1]); assert.ok(r, 'vantar lið ' + (i + 1) + ': ' + a[1]); assert.strictEqual(r[1].replace('[hak]', '').trim(), e.lidir[i].texti); });
  const nid = UV.ATRIDI.map((a, i) => L.find(x => x[0] === (i + 1) + '. ' + a[1])[1]);
  assert.strictEqual(nid.filter(x => x === '[hak] Í lagi').length, 7); assert.strictEqual(nid.filter(x => x === 'Athugasemd').length, 1); assert.strictEqual(nid.filter(x => x === 'Ekki metið').length, 1);
  assert.ok(t.includes('7 af 9 atriðum í lagi · 1 með athugasemd · 1 ekki metið'), 'samantektin');
  // athugasemdir
  for (const s of ['Athugasemdir / úrbætur', 'Athugasemd við:', UV.ATRIDI[7][1], 'Nóta skoðunarmanns:', 'Dæla ræst og allt í lagi. Þrýstingur 6,2 bar.']) assert.ok(t.includes(s), 'vantar: ' + s);
  assert.ok(!t.includes('Engar athugasemdir skráðar.'));
  // fyrirvari, undirskrift og „F.h."
  assert.ok(t.includes(e.fyrirvari), 'fyrirvarinn orðrétt');
  for (const s of ['Staður', 'Dagsetning', 'F.h. Prófþjónustan ehf.']) assert.ok(t.includes(s), 'vantar: ' + s);
  assert.ok((t.match(/15\/11\/2026/g) || []).length >= 2, 'dagsetningin stendur líka á undirskriftarlínunni');
  // það sem á EKKI að vera: kennitala, base-id og orðalag sem ekki er í gamla skjalinu
  assert.ok(!/\d{6}-\d{4}/.test(t) && !t.includes('921'), 'engin kennitala eða base-id í skýrslunni');
});

test('ómetinn liður fær aldrei hak og telst ekki í lagi; allt ómetið prentast þannig', () => {
  const vf = UV.vfUr({ tidni: 4 }, null), r0 = UV.skjalRod(1, CO, vf, '2026-Q4', { dags: '2026-11-15', atridi: {} });
  const e = UP.efni(r0, { atridi: UV.ATRIDI, tb: null, br: BR }), h = UP.html(e), L = linur(h).filter(x => /^\d+\. /.test(x[0]));
  assert.strictEqual(L.length, 9); L.forEach(x => assert.strictEqual(x[1], 'Ekki metið'));
  assert.ok(an(h).includes('0 af 9 atriðum í lagi · 9 ekki metið'));
  assert.ok(an(h).includes('Engar athugasemdir skráðar.'), 'engin athugasemd og engin nóta');
  assert.ok(!an(h).includes('Athugasemd við:') && !an(h).includes('Nóta skoðunarmanns:'));
});

test('aðrar tíðnir: almennur titill, rétt tímabil, „óskráð" einingar; póstnúmer ekki tvítekið', () => {
  const h2 = UP.html(efni(2, null, '')), t2 = an(h2);
  for (const s of ['Skoðunarskýrsla', 'Úðaslökkvikerfi', '2. hálfár 2026', 'júl–des 2026', 'hálfsárslega (2 × á ári)', 'óskráð', 'Athugasemd við:']) assert.ok(t2.includes(s), 'hálfsárs: vantar ' + s);
  assert.ok(!t2.includes('Ársfjórðungsskýrsla') && !t2.includes('Nóta skoðunarmanns:'), 'engin nóta → engin nótufyrirsögn');
  const t1 = an(UP.html(efni(1, 40, 'x'))); for (const s of ['Skoðunarskýrsla', 'Ársskoðun 2026', 'árlega (1 × á ári)']) assert.ok(t1.includes(s), 'árleg: vantar ' + s);
  const t12 = an(UP.html(efni(12, 40, 'x'))); for (const s of ['Skoðunarskýrsla', 'nóv 2026', 'mánaðarlega (12 × á ári)']) assert.ok(t12.includes(s), 'mánaðarleg: vantar ' + s);
  // allt í lagi og engin nóta
  const t0 = an(UP.html(efni(4, 120, '', { alltILagi: true }))); assert.ok(t0.includes('9 af 9 atriðum í lagi') && t0.includes('Engar athugasemdir skráðar.'));
  // póstnúmer sem er þegar í heimilisfanginu er ekki endurtekið; sjálfgefið kerfisheiti þegar ekkert er skráð
  const tp = an(UP.html(efni(4, 120, '', { co: { nafn: 'Dæmi ehf.', heimilisfang: 'Prófgata 22a, 000 Prófbær', postnumer: '000' }, kerfi: '' })));
  assert.strictEqual((tp.match(/Prófgata 22a, 000 Prófbær/g) || []).length, 1); assert.ok(tp.includes('Kerfi: Vatnsúðakerfi (úðaslökkvikerfi)'));
});

test('texti frá notanda er alltaf öruggur og löng nóta er í bitum sem síðuskipti geta fallið á milli', () => {
  const h = UP.html(efni(4, 120, 'Stútur <b>3</b> & „ryð"', { co: { nafn: 'Dæmi <script>x</script> & synir', heimilisfang: 'Prófgata 1' } }));
  assert.ok(!/<script>x<\/script>/.test(h) && h.includes('Dæmi &lt;script&gt;x&lt;/script&gt; &amp; synir') && h.includes('Stútur &lt;b&gt;3&lt;/b&gt; &amp; „ryð&quot;'));
  assert.strictEqual((h.match(/<script>/g) || []).length, 1, 'aðeins sniðskriftan: 602 fjarlægir eina skriftu fyrir PDF-teikninguna');
  // löng nóta: fleiri en ein lína í athugasemdatöflunni og ekkert orð tapast
  const nota = Array.from({ length: 120 }, (_, i) => 'Setning númer ' + (i + 1) + ' um dælu og loka.').join(' ') + '\nNý málsgrein í lokin.';
  const hl = UP.html(efni(4, 120, nota)), bitar = linur(hl).filter(x => x.length === 1 && /Setning númer|Ný málsgrein/.test(x[0]));
  assert.ok(bitar.length >= 5, 'nótan skiptist í línur (' + bitar.length + ')');
  assert.strictEqual(bitar.map(x => x[0]).join(' ').replace(/\s+/g, ' '), nota.replace(/\s+/g, ' '), 'öll nótan, í sömu röð');
  bitar.forEach(x => assert.ok(x[0].length <= 700, 'enginn biti er hærri en hluti úr síðu'));
  // athugasemdatöflunni er skipt af 604: hún verður að vera beint barn kortsins
  assert.match(hl, /<h2>Athugasemdir \/ úrbætur<\/h2><\/div><table class="tf /);
});

test('undirskriftarmynd skoðunarmanns fer á línuna sem data:-mynd þegar hún er til, og engin annars', () => {
  const mynd = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
  const a = gluggi(); a.w.UttektUndirritun = { fyrir: n => (n === 'Prófari Prófsson' ? mynd : '') };
  const r = rodin(4, 120), h = a.UP.html(a.UP.efni(r.rod, r.ctx));
  assert.ok(h.includes('<img src="' + mynd + '" alt="Undirskrift">'), 'myndin er á línu skoðunarmanns');
  assert.match(h, /<div class="[^"]*\bus\b[^"]*">\s*<img /, 'línan er merkt svo myndin sitji ofan á strikinu');
  assert.ok(an(h).includes('Skoðunarmaður') && an(h).includes('Prófari Prófsson'), 'heitið og nafnið standa áfram undir línunni');
  // engin mynd á skrá, annað nafn, eða gildi sem er ekki data:-mynd → engin mynd
  const myndir = s => (s.match(/<img [^>]*>/g) || []).filter(x => !/alt="Brunahólf"/.test(x));
  assert.strictEqual(myndir(UP.html(efni(4, 120))).length, 0);
  const r2 = rodin(4, 120, null, { madur: 'Annar Maður' }); assert.strictEqual(myndir(a.UP.html(a.UP.efni(r2.rod, r2.ctx))).length, 0);
  const b = gluggi(); b.w.UttektUndirritun = { fyrir: () => 'https://example.is/undirskrift.png' }; assert.strictEqual(myndir(b.UP.html(b.UP.efni(r.rod, r.ctx))).length, 0, 'aðeins data:-myndir teiknast í PDF');
  const c = gluggi(); c.w.UttektUndirritun = { fyrir: () => { throw new Error('bilað'); } }; assert.doesNotThrow(() => c.UP.html(c.UP.efni(r.rod, r.ctx)));
  // allar myndir skjalsins eru data: (SVG-teikningin sækir ekkert af netinu)
  (h.match(/<img [^>]*>/g) || []).forEach(x => assert.match(x, /src="data:image\//));
});

// Gervi-jsPDF fyrir gömlu leiðina: hvert kall skilar sama hlut, output skilar merki.
const fals = teikn => ({ jsPDF: function () { const d = new Proxy({}, { get: (_, n) => n === 'output' ? () => { teikn.push('gamalt'); return 'GAMALT-PDF'; } : n === 'splitTextToSize' ? t => [String(t)] : n === 'getTextWidth' ? () => 10 : n === 'then' ? undefined : () => d }); return d; } });

test('PDF: nýja útlitið þegar teikningin tekst; án sniðs, með neyðarrofa eða bregðist teikningin fer gamla skjalið út og atvikið er skráð', async () => {
  const teikn = [], r = rodin(4, 120);
  // 1) teikningin tekst
  const a = gluggi(); a.w.jspdf = fals(teikn); a.w.Skjalasnid.pdfBlob = async h => { teikn.push('nytt'); assert.ok(h.includes('class="sida') && h.includes('Dæmi ehf.')); return 'NYTT-PDF'; };
  assert.strictEqual(await a.UP.bua(a.UP.efni(r.rod, r.ctx)), 'NYTT-PDF'); assert.deepStrictEqual(teikn, ['nytt']); assert.strictEqual(a.vandamal.length, 0);
  // 2) sniðið (604) vantar
  teikn.length = 0; const b = gluggi({ an604: true }); b.w.jspdf = fals(teikn);
  assert.strictEqual(await b.UP.bua(b.UP.efni(r.rod, r.ctx)), 'GAMALT-PDF'); assert.deepStrictEqual(teikn, ['gamalt']); assert.strictEqual(b.vandamal.length, 0, 'ekkert atvik: gamla leiðin er þá sú rétta');
  // 3) neyðarrofinn: nýja teikningin er ekki einu sinni reynd
  teikn.length = 0; const c = gluggi({ stillingar: { skjalasnid: { gamalt: true } } }); c.w.jspdf = fals(teikn); c.w.Skjalasnid.pdfBlob = async () => { teikn.push('nytt'); return 'x'; };
  assert.strictEqual(await c.UP.bua(c.UP.efni(r.rod, r.ctx)), 'GAMALT-PDF'); assert.deepStrictEqual(teikn, ['gamalt']); assert.strictEqual(c.vandamal.length, 0);
  // 4) teikningin bregst: gamla skjalið fer út og atvikið er skráð, mest 160 stafir af villunni
  teikn.length = 0; const d = gluggi(); d.w.jspdf = fals(teikn); d.w.Skjalasnid.pdfBlob = async () => { throw new Error('Skjalið teiknaðist autt. ' + 'x'.repeat(400)); };
  assert.strictEqual(await d.UP.bua(d.UP.efni(r.rod, r.ctx)), 'GAMALT-PDF'); assert.deepStrictEqual(teikn, ['gamalt']);
  assert.strictEqual(d.vandamal.length, 1); assert.match(d.vandamal[0], /^skjalasnid_pdf_brast: úðakerfisskýrsla [^:]*: Skjalið teiknaðist autt\. x+$/);
  assert.ok(d.vandamal[0].split(': ').slice(2).join(': ').length <= 160, 'villutextinn er styttur');
  // 5) smíði nýja skjalsins sjálfs bregst (gallað efni): sama neyðarleið
  teikn.length = 0; const f = gluggi(); f.w.jspdf = fals(teikn); f.w.Skjalasnid.skjal = () => { throw new Error('smíðin brást'); };
  assert.strictEqual(await f.UP.bua(f.UP.efni(r.rod, r.ctx)), 'GAMALT-PDF'); assert.strictEqual(f.vandamal.length, 1);
});

test('vista skilar slóðinni í geymslunni eins og áður, hvort sem nýja eða gamla skjalið fór upp, og atvikið nefnir staðinn', async () => {
  const r = rodin(4, 120);
  const geymsla = (w, upp) => { w.DB = { sb: { storage: { from: f => ({ upload: async (p, blob, o) => { upp.push({ f, p, blob, o }); return { error: null }; } }) } } }; };
  const a = gluggi(), uppA = []; geymsla(a.w, uppA); a.w.jspdf = fals([]); a.w.Skjalasnid.pdfBlob = async () => 'NYTT-PDF';
  const sp = await a.UP.vista(1404, r.rod, r.ctx);
  assert.match(sp, /^samningar\/udakerfi-skyrslur\/1404\/2026-Q4_[0-9a-f]{16}\.pdf$/); assert.strictEqual(uppA.length, 1);
  assert.strictEqual(uppA[0].blob, 'NYTT-PDF'); assert.strictEqual(uppA[0].f, 'samningar'); assert.strictEqual('samningar/' + uppA[0].p, sp); assert.strictEqual(uppA[0].o.contentType, 'application/pdf'); assert.strictEqual(uppA[0].o.upsert, false);
  const b = gluggi(), uppB = []; geymsla(b.w, uppB); b.w.jspdf = fals([]); b.w.Skjalasnid.pdfBlob = async () => { throw new Error('Efnið kemst ekki á blaðið: eitt kort er stærra en heil síða.'); };
  assert.match(await b.UP.vista(1404, r.rod, r.ctx), /^samningar\/udakerfi-skyrslur\/1404\/2026-Q4_[0-9a-f]{16}\.pdf$/); assert.strictEqual(uppB[0].blob, 'GAMALT-PDF');
  assert.match(b.vandamal[0], /^skjalasnid_pdf_brast: úðakerfisskýrsla fid 1404 2026-Q4: Efnið kemst ekki á blaðið/);
});

test('það sem aðrar skrár nota er óbreytt: efni, teikna, tol (544, 386, 590, 592) og geymsluföllin', () => {
  for (const n of ['efni', 'teikna', 'bua', 'vista', 'eyda', 'slod', 'erOkkarSlod']) assert.strictEqual(typeof UP[n], 'function', n);
  for (const n of ['ensureJsPdf', 'logoData', 'txt', 'branding', 'slembi', 'dmy', 'hefurUndirskrift', 'teiknaUndirskrift']) assert.strictEqual(typeof UP.tol[n], 'function', 'tol.' + n);
  assert.strictEqual(UP.BUCKET, 'samningar'); assert.strictEqual(UP.FOLDER, 'udakerfi-skyrslur'); assert.strictEqual(UP.version, '541');
  // gamli teiknarinn stendur: sama efnishlutur, sömu strengir
  const d = { texts: [] }; ['setFont', 'setFontSize', 'setTextColor', 'setDrawColor', 'setLineWidth', 'setFillColor', 'rect', 'line', 'addImage', 'addPage'].forEach(m => { d[m] = () => {}; });
  d.text = s => { (Array.isArray(s) ? s : [s]).forEach(x => d.texts.push(String(x))); }; d.getTextWidth = s => String(s).length * 4.2; d.splitTextToSize = s => [String(s)];
  UP.teikna(d, efni(4, 120), null);
  for (const s of ['ÁRSFJÓRÐUNGSSKÝRSLA', 'ÚÐASLÖKKVIKERFIS', 'Skoðunaratriði', 'F.h. Prófþjónustan ehf.']) assert.ok(d.texts.join('\n').includes(s), 'gamli teiknarinn: ' + s);
});
