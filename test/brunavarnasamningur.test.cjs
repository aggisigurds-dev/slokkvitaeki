// Samningur um brunavarnaþjónustu (602) og valglugginn á undan samningsformunum — 30.12.2026.
// Agnar: „þessi geti tekið yfir flest, en kanski þegar maður ætlar að gera þjónustusamning að komi gluggi með þessum og venjulegum,
// og svona smá tól sem hjálpar manni að gera þjónustusamninginn, og aðlaga eftir þörfum."
// Öll nöfn, kennitölur og upphæðir hér eru tilbúin.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROT = path.join(__dirname, '..');
const les = p => fs.readFileSync(path.join(ROT, p), 'utf8');
const s550 = les('js/patches/550-thjonustusamningar.js');
const s500 = les('js/patches/500-profill-i.js');
const s602 = les('js/patches/602-brunavarnasamningur.js');

function hlada(undirbua) {
  const hnutur = () => ({ style: {}, appendChild() {}, setAttribute() {} });
  const document = { getElementById: () => null, createElement: hnutur, addEventListener() {}, head: hnutur(), documentElement: { dataset: {}, appendChild() {} }, body: { classList: { contains: () => false } } };
  const window = { addEventListener() {}, location: { origin: 'https://example.is' } };
  const ctx = { window, document, console, setTimeout: () => 0, clearTimeout() {}, Promise, Date, URL };
  if (undirbua) undirbua(window);
  vm.createContext(ctx); vm.runInContext(s602, ctx);
  hlada.sidasti = window; return window.BrunavarnaSamningur;
}
const B = hlada();
const GLUGGI_B = hlada.sidasti;   // gluggi þess eintaks sem B kemur úr (síðari próf hlaða nýjum)
const form = (vidbot) => Object.assign({
  id: 'Kbvs-1-x', type: 'bvsamn', kind: 'bvs', fid: 1, date: '2027-02-03',
  customer: { nafn: 'Dæmi ehf.', kennitala: '000000-0000', heimilisfang: 'Prófgata 1, 000 Prófbær', tengilidur: 'Jón Prófsson' },
  verktaki: { nafn: 'Brunahólf Slökkvitæki ehf.', kennitala: '600508-0400', heimilisfang: 'Helluhrauni 10, 220 Hafnarfirði', undirritar: '' },
  lidir: { stj: 1, var: 1, rey: 1, han: 1, slt: 1, slo: 1 }, ord: {}, auka: [], inngangur: '', abyrgd_vt: null, abyrgd_vk: null,
  manudur: null, verd: null, serakvaedi: '', gildir_fra: '2027-02', gildir_til: '', uppsogn: '12 mánuðir'
}, vidbot || {});
const an = h => h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/data:[^"')]+/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('skjalið ber samþykkta textann og aðeins hakaða liði', () => {
  const t = an(B.html(form()));
  for (const x of ['Samningur um brunavarnaþjónustu', '03.02.2027', 'Dæmi ehf.', 'kt. 000000-0000', 'Tengiliður: Jón Prófsson', '1. gr. Þjónusta sem samningurinn nær yfir', 'Brunakerfisþjónusta',
    'Stjórnborð Spenna, rásir, brunaboð og viðvörunarljós prófuð', 'Handslökkvitæki Yfirferð og vottun, hleðsla þegar þarf', '2. gr. Ábyrgð', '3. gr. Gildistími og uppsögn',
    'febrúar 2027', '12 mánuðir', 'slokkvitaeki@brunaholf.is', '565-4080', 'Staðfest undirritun með tölvupósti']) assert.ok(t.includes(x), 'vantar: ' + x);
  for (const x of ['Hitaskynjarar', 'Stigleiðsla', 'Úðakerfi', 'Neyðarlýsing']) assert.ok(!t.includes(x), 'óhakað prentast: ' + x);
});

test('ábyrgð verktaka fylgir því sem er hakað: engin slökkvitæki → engin setning um aldur slökkvitækja', () => {
  const med = an(B.html(form())), an1 = an(B.html(form({ lidir: { sti: 1 } })));
  assert.ok(med.includes('Metur ástand og aldur slökkvitækja')); assert.ok(med.includes('Prófar virkni reykskynjara'));
  assert.ok(!an1.includes('aldur slökkvitækja')); assert.ok(!an1.includes('virkni reykskynjara')); assert.ok(an1.includes('Skilar skýrslu eftir hverja skoðun.'));
});

test('eigin texti ræður: orðalag liðar, viðbótarliður, ábyrgð og setningin í 1. gr.', () => {
  const t = an(B.html(form({ ord: { han: 'Annar hver prófaður' }, auka: [{ fl: 'slk', heiti: 'Prófliður', lysing: 'Eftir samkomulagi' }], abyrgd_vk: ['Aðeins þessi lína.'], inngangur: 'Setning að ósk verkkaupa.' })));
  assert.ok(t.includes('Handboðar Annar hver prófaður')); assert.ok(t.includes('Prófliður Eftir samkomulagi'));
  assert.ok(t.includes('Aðeins þessi lína.')); assert.ok(!t.includes('Veitir aðgang að öllum rýmum')); assert.ok(t.includes('Setning að ósk verkkaupa.'));
});

test('verð, skoðunarmánuður og sérákvæði prentast aðeins þegar þau eru fyllt út', () => {
  const autt = an(B.html(form()));
  assert.ok(!/Árlegt verð|Skoðun fer fram|Verð og sérákvæði|null|undefined|NaN/.test(autt), autt);
  const t = an(B.html(form({ verd: 100000, manudur: 3, serakvaedi: 'Þjónusta á virkum dögum.\n(Heimild: innri tilvísun)' })));
  assert.ok(/100\.000 kr/.test(t)); assert.ok(t.includes('í mars')); assert.ok(t.includes('Þjónusta á virkum dögum.'));
  assert.ok(!t.includes('innri tilvísun'), 'innri heimild á aldrei erindi á skjalið');
  assert.ok(t.includes('3. gr. Verð og sérákvæði') && t.includes('4. gr. Gildistími og uppsögn'), 'greinarnar færast til');
});

test('texti úr reitum er alltaf óvirkur í skjalinu', () => {
  const h = B.html(form({ customer: { nafn: '<img src=x onerror=1>', kennitala: '"><b>', heimilisfang: '</script><script>1' }, inngangur: '<script>2</script>', auka: [{ fl: 'brk', heiti: '<i>a', lysing: '<u>b' }] }));
  assert.ok(!/<img src=x|<script>[12]|<i>a|<u>b|"><b>/.test(h));
});

test('búnaður lesinn úr brunakerfisskýrslu: aðeins það sem var talið', () => {
  const r = B.urSkyrslu({ reyklosun: 'ok', bunadur: [{ label: 'Stjórnstöð', iLagi: 1 }, { label: 'Boðbúnaður', iLagi: 0, ekki: 1 }, { label: 'Reykskynjarar', iLagi: 40 }, { label: 'Hitaskynjarar', iLagi: 0, ekki: 0 },
    { label: 'Handboðar', iLagi: '5' }, { label: 'Bjöllur / Sírenur', iLagi: 9 }, { label: 'Rafhlöður', iLagi: 2 }, { label: 'Skoðun á segullæsingu', iLagi: 3 }, { label: 'Skoðun á stýrieiningum fyrir inn- og útgangsmerki', iLagi: 1 },
    { label: 'Skoðun á útgangsstýringu fyrir hurðaaflæsingar', iLagi: 1 }, { label: 'Skoðun á reyksogsstöð', iLagi: 1 }, { label: 'Skoðun á stokkaskynjara', iLagi: 1, hidden: true }, { label: 'Skoðun á yfirlitsmynd og þjónustubók', iLagi: 1 }] });
  assert.deepStrictEqual(Object.keys(r).sort(), ['afl', 'bjo', 'bod', 'han', 'los', 'rey', 'seg', 'sog', 'stj', 'sty', 'var'].sort());
  assert.deepStrictEqual(Object.keys(B.urSkyrslu(null)), []); assert.deepStrictEqual(Object.keys(B.urSkyrslu({ bunadur: 'x', reyklosun: 'na' })), []);
});

test('búnaður lesinn úr tækjaskrá eftir tegund', () => {
  const r = B.urTaekjum([{ type: 'Léttvatn' }, { type: 'CO₂' }, { type: 'ABC Duft' }, { type: 'Brunaslanga' }, { type: 'Reykskynjari' }, { type: 'Eldvarnarteppi' }, { type: 'Óþekkt' }, { type: null }]);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(r)), { slt: 3, slo: 1, rsk: 1, tep: 1 });
});

test('samningaskráin fær rétta merkingu og flokkast á báðar þjónustur', () => {
  const d = B.skraning(form());
  assert.strictEqual(d.thjonusta, 'Brunavarnir'); assert.strictEqual(d.umsjon_slokkvitaeki, true); assert.match(d.umsjon_annad, /Brunaviðvörunarkerfi/); assert.match(d.umsjon_annad, /Brunaslöngur/);
  assert.deepStrictEqual([...B.tegundir(form())].sort(), ['brk', 'slk']); assert.deepStrictEqual([...B.tegundir(form({ lidir: { stj: 1 } }))], ['brk']);
  assert.strictEqual(B.skraning(form({ lidir: { uda: 1 } })).umsjon_slokkvitaeki, false);
});

test('valglugginn: ⋯ á prófílnum opnar valið, vistað form opnast beint, gamla formið er óbreytt', () => {
  assert.match(s550, /window\.ThjSamningur = \{ opna: velja, opnaVenjulegt: opna/);
  assert.match(s550, /BrunavarnaSamningur\.velja\(/);
  assert.match(s550, /opna: f => \{ if \(f && f\.fid\) return opna\(f\.fid, k, f\.id\)/, 'vistað form fer aldrei í gegnum valið');
  const v = s500.slice(s500.indexOf('function valmynd('), s500.indexOf('function smellur('));
  assert.match(v, /ThjSamningur\.opna\(/);
});

test('gamla formið skrifar aldrei yfir röð nýja samningsins í samningaskránni', () => {
  const f = s550.slice(s550.indexOf('async function skraSamning('), s550.indexOf('async function vistaForm('));
  assert.match(f, /x\.thjonusta !== NYTT_SNID/);
  const n = s550.slice(s550.indexOf('async function nyttForm('), s550.indexOf('var _rfCache'));
  assert.match(n, /x\.thjonusta !== NYTT_SNID/);
});

test('nýi samningurinn uppfærir aðeins sína eigin röð og sendir ekkert sjálfur', () => {
  const f = s602.slice(s602.indexOf('async function skra('), s602.indexOf('async function vista('));
  assert.match(f, /\.eq\('id', o\.rodId\)\.eq\('thjonusta', TAFLA\)/);
  assert.ok(!/email-send|\/api\/|fetch\([^)]*email/.test(s602), '602 sendir ekki sjálft — póstglugginn (SV-07) gerir það');
});

test('PDF-smiðurinn og forskoðunin keyra aldrei skriftu skjalsins (kaflar hurfu af síðu 2, 30.12.2026) og tóm síða stöðvar PDF', () => {
  const f = s602.slice(s602.indexOf('async function iRamma('), s602.indexOf('const skjalNafn'));
  assert.match(f, /fr\.srcdoc = anSkriftu\(txt\)/); assert.match(f, /Síða í samningnum er tóm/);
  assert.strictEqual((s602.match(/anSkriftu\(html\(smida\(\)\)\)/g) || []).length, 2);
  assert.strictEqual((B.html(form()).match(/<script>/g) || []).length, 1);
});

test('texti sem klippist af blaðinu stöðvar PDF, sendingu og prentun', () => {
  const f = s602.slice(s602.indexOf('async function iRamma('), s602.indexOf('async function pdfAfSkjali('));
  assert.match(f, /const kl = klippt\(d\); if \(kl\.length\) throw/); assert.match(f, /return iRamma\(txt, letur, pdfAfSkjali\)/);
  assert.match(s602, /await iRamma\(t, await leturInnfellt\(\)\); h\.printDoc\(t\)/, 'prentun mælir skjalið fyrst');
});

test('langar línur mega brotna, stutt gildi og netfangið okkar brotna ekki', () => {
  const h = B.html(form({ manudur: 9, gildir_fra: '2027-09', gildir_til: '2030-09', uppsogn: '3 mánuðir miðað við mánaðamót' })), css = /<style>([\s\S]*?)<\/style>/.exec(h)[1];
  assert.ok(!/\.gi b\{[^}]*nowrap/.test(css)); assert.ok(!/\.vr b\{[^}]*nowrap/.test(css));
  assert.ok(h.includes('september\u00a02027\u00a0– september\u00a02030')); assert.ok(h.includes('<b class="fs">slokkvitaeki@brunaholf.is</b>')); assert.ok(h.includes('3 mánuðir miðað við mánaðamót'));
});

test('stýritákn úr Word og innri heimild inni í línu fara aldrei í skjalið', () => {
  const h = B.html(form({ serakvaedi: 'Lína eitt\u000blína tvö (Heimild: innri tilvísun)\n(Heimild: annað)\nLína þrjú 🔥' }));
  assert.ok(!/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(h)); const t = an(h); assert.ok(t.includes('Lína eitt lína tvö')); assert.ok(t.includes('Lína þrjú 🔥')); assert.ok(!/Heimild/.test(t));
});

// Uppgerður grunnur: samningaskráin í minni og formvistun sem má láta bregðast.
function grunnur() {
  const radir = [], hub = [], astand = { bilar: 0 }; let nr = 0;
  const fra = () => { let op = null, gogn = null; const sia = [], q = {
    update(d) { op = 'u'; gogn = d; return q; }, insert(d) { op = 'i'; gogn = d; return q; }, eq(k, v) { sia.push([k, v]); return q; }, select() { return q; }, single() { return q.maybeSingle(); },
    async maybeSingle() { if (op === 'i') { const r = Object.assign({ id: ++nr }, gogn); radir.push(r); return { data: { id: r.id }, error: null }; }
      const r = radir.find(x => sia.every(s => x[s[0]] === s[1])); if (r) Object.assign(r, gogn); return { data: r ? { id: r.id } : null, error: null }; } }; return q; };
  const W = hlada.sidasti; W.DB = { sb: { from: fra } }; W.TilbodHub = { vf: { getHub: () => hub.slice() } };
  W.TilbodAfrit = { annarKunni: (a, b) => a.nafn !== b.nafn && a.kennitala !== b.kennitala };
  W.ThjSamningur = { adstod: { vistaForm: async f => { if (astand.bilar > 0) { astand.bilar--; return false; } const i = hub.findIndex(x => x.id === f.id); const c = JSON.parse(JSON.stringify(f)); if (i >= 0) hub[i] = c; else hub.unshift(c); return true; } } };
  return { radir, hub, astand };
}

test('bregðist formvistunin notar næsta tilraun sömu röð: aldrei tveir virkir samningar', async () => {
  const B2 = hlada(), G = grunnur(), o = form(); G.astand.bilar = 2; const smida = v => Object.assign(form(v), { id: o.id, rodId: o.rodId || null });
  await assert.rejects(B2.vista(smida({ undirritadur: true, undirritad_dags: '2027-02-03' }), o)); await assert.rejects(B2.vista(smida({ undirritadur: true, undirritad_dags: '2027-02-03' }), o));
  await B2.vista(smida({ undirritadur: true, undirritad_dags: '2027-02-03' }), o);
  assert.deepStrictEqual(G.radir.map(r => [r.id, r.status]), [[1, 'virkur']]); assert.strictEqual(G.hub.length, 1); assert.strictEqual(G.hub[0].rodId, 1);
  await B2.vista(smida({ undirritadur: false }), o); assert.deepStrictEqual(G.radir.map(r => [r.status, r.signed_at]), [['drög', null]]);
});

test('vistaður samningur annars staðar er aldrei yfirskrifaður; leiðrétt nafn á sama stað er sami samningurinn', async () => {
  const B2 = hlada(), G = grunnur(), o = form(); await B2.vista(o, o);
  const f = Object.assign(form(), { rodId: o.rodId, fid: 2, customer: { nafn: 'Annað ehf.', kennitala: '111111-1111', heimilisfang: '' } }); await B2.vista(f, Object.assign({}, o));
  assert.deepStrictEqual(G.radir.map(r => r.company_nafn), ['Dæmi ehf.', 'Annað ehf.']); assert.deepStrictEqual(G.hub.map(x => x.customer.nafn).sort(), ['Annað ehf.', 'Dæmi ehf.']);
  const H = grunnur(), p = form({ undirritadur: true, undirritad_dags: '2027-02-03', customer: { nafn: 'Húsfélagið Próf', kennitala: '', heimilisfang: '' } }); await B2.vista(p, p);
  const q = Object.assign(JSON.parse(JSON.stringify(p)), { customer: { nafn: 'Húsfélagið Próf 4', kennitala: '', heimilisfang: '' } }); await B2.vista(q, p);
  assert.deepStrictEqual(H.radir.map(r => [r.company_nafn, r.status]), [['Húsfélagið Próf 4', 'virkur']]); assert.strictEqual(H.hub.length, 1);
});

test('nýtt félag í opnu formi byrjar nýjan samning, og allt sem vistar, prentar eða sendir bíður eftir því', () => {
  const f = s602.slice(s602.indexOf('async function skipta('), s602.indexOf("g('_th-print').onclick"));
  assert.match(f, /const n = await nyttForm\(nyr\)/); assert.match(f, /m\.close\(\); teikna\(n,/);
  assert.deepStrictEqual((f.match(/n\.\w+ = eldra\.\w+/g) || []), ['n.date = eldra.date', 'n.verktaki = eldra.verktaki'], 'aðeins okkar hlið flyst á milli félaga');
  assert.match(f, /\.is\('deleted_at', null\)|breyttist\(nu\)/); assert.match(s602, /\.eq\('nafn', nafn\)\.is\('deleted_at', null\)/);
  assert.match(s602, /let upptekid = false;[\s\S]{0,80}async function medan\(b, fn\) \{\s*if \(upptekid\) return;/);
  for (const x of [/pdf: async \(\) => \{ if \(!\(await samaFelag\(\)\)\) return;/, /if \(!\(await samaFelag\(\)\)\) return; const f = smida\(\); if \(!gild\(f\) \|\| !utHaeft\(f\)\) return; if \(!f\.fid\)/, /async function vistaNu\(\) \{\s*if \(!\(await samaFelag\(\)\)\) return null;/, /medan\(g\('_th-print'\), async \(\) => \{ if \(!\(await samaFelag\(\)\)\) return;/]) assert.match(s602, x);
  assert.match(les('js/patches/377-fyrirtaekjaleit.js'), /new CustomEvent\('fl:valinn'/); assert.match(s550, /addEventListener\('fl:valinn'/);
});

test('samningurinn ber með sér hvaða kort hann á á prófílnum, og er ekki í gildi fyrr en hann er staðfestur (199)', () => {
  assert.match(s602, /extra: \{ samningsform: f\.id, samn_tegundir: tegundir\(f\)/); const s199 = les('js/patches/199-doc-year-grid.js');
  assert.match(s199, /s\.a\.samn_tegundir/); assert.match(s199, /items\.every\(bidurSamn\)[^\n]*ÓSTAÐFESTUR/);
});

test('skráin er hlaðin í index.html á eftir 550', () => {
  const i = les('index.html'); const a = i.indexOf('/js/patches/550-thjonustusamningar.js'), b = i.indexOf('/js/patches/602-brunavarnasamningur.js');
  assert.ok(a > 0 && b > a);
});

// ───────────── allar gerðir samninga og tilbúið efni (30.12.2026) ─────────────
// Agnar: „hvort það sé hægt að notast við þetta við allar gerðir af samningum,, og gera eitthvað tilbúið til að bæta innaní."
const s503 = les('js/patches/503-sprinkler-samningur.js');
const s553 = les('js/patches/553-kerfisskodun-app.js');
const allirLidir = () => B.flokkar.reduce((a, F) => a.concat(F.lidir, F.tilb || []), []);

test('hvert hak venjulega samningsins (550) á sér lið í nýja samningnum', () => {
  const hok = eval(s550.slice(s550.indexOf('const HOK = ') + 12, s550.indexOf('];', s550.indexOf('const HOK = ')) + 1)).map(x => x[0]);
  assert.ok(hok.length >= 11);
  const til = new Set(allirLidir().map(l => l[0]));
  for (const k of hok) { assert.ok(B.venj[k] && B.venj[k].length, 'vantar vörpun: ' + k); for (const id of B.venj[k]) assert.ok(til.has(id), k + ' → ' + id + ' er ekki liður'); }
  assert.deepStrictEqual(JSON.parse(JSON.stringify(B.hokUr({ los: 1 }))).reyklugur, true);
  assert.strictEqual(B.hokUr({ los: 1 }).brunavidvorun, false, 'reyklosun ein og sér er ekki brunaviðvörunarkerfi í sérverðinu');
  assert.strictEqual(B.hokUr({ stj: 1 }).brunavidvorun, true);
  assert.strictEqual(B.hokUr({ u_dae: 1 }).udakerfi, true, 'sundurliðaður liður telst til kerfisins');
});

test('tíðni þjónustu prentast með skoðunarmánuðinum, og aðeins þegar hún er valin', () => {
  assert.ok(!an(B.html(form())).includes('Skoðun fer fram'));
  assert.ok(an(B.html(form({ manudur: 3 }))).includes('Skoðun fer fram í mars'));
  assert.ok(an(B.html(form({ tidni: 'Tvisvar á ári' }))).includes('Skoðun fer fram tvisvar á ári'));
  assert.ok(an(B.html(form({ tidni: 'Árlega', manudur: 3 }))).includes('Skoðun fer fram árlega, í mars'));
  assert.ok(B.tidnir.indexOf('Ársfjórðungslega') >= 0);
  assert.ok(!/tidni_man: (?!12)/.test(s602), 'tíðnin er texti á samningnum; samningaskráin (tekjuáætlun) er óbreytt');
});

test('sundurliðun: tilbúnir liðir fyrir úðakerfi, stigleiðslu og slökkvikerfi prentast þegar þeir eru hakaðir', () => {
  const F = id => B.flokkar.find(x => x.id === id);
  assert.strictEqual(F('uda').tilb.length, 9); assert.ok(F('sti').tilb.length >= 3); assert.ok(F('skv').tilb.length >= 4);
  // Úðakerfið: sömu orð og í skoðunarforminu (553), svo samningur og skýrsla tali sama mál.
  const uda553 = s553.slice(s553.indexOf('const UDA_ATRIDI'), s553.indexOf('const STIGL_ATRIDI'));
  for (const l of F('uda').tilb) assert.ok(uda553.includes(l[2]) || uda553.includes(l[2].charAt(0).toLowerCase() + l[2].slice(1)), 'ekki í skoðunarforminu: ' + l[2]);
  const idar = allirLidir().map(l => l[0]); assert.strictEqual(new Set(idar).size, idar.length, 'auðkenni liða eru einkvæm');
  const t = an(B.html(form({ lidir: { u_dae: 1, u_lok: 1 } })));
  assert.ok(t.includes('Úðakerfi (sprinkler)') && t.includes('Dæla Ræsing, flæði og þrýstingur') && t.includes('Lokar Aðallokar opnir, læstir eða vaktaðir'));
  assert.ok(!t.includes('Úðastútar') && !t.includes('Eftirlit og viðhald'), 'óhakað prentast ekki');
  assert.ok(B.skraning(form({ lidir: { u_dae: 1 } })).umsjon_annad.includes('Úðakerfi'));
});

const samhengi = v => Object.assign({ customer: form().customer, lidir: {}, date: '2027-02-03', verd: () => null, visitala: null }, v || {});
test('tilbúin ákvæði: orðalag úr eldri samningum, verð aðeins úr verðlista, annars hornklofi til að fylla út', () => {
  const idar = B.akvaedi.map(a => a.id);
  for (const id of ['skodanir', 'akstur', 'visitala', 'reikn', 'lagf', 'frestur']) assert.ok(idar.indexOf(id) >= 0, 'vantar ákvæði: ' + id);
  for (const a of B.akvaedi) assert.ok(a.heiti && typeof B.akvaediTexti(a.id, samhengi()) === 'string' && B.akvaediTexti(a.id, samhengi()).trim());
  const an_verds = B.akvaediTexti('skodanir', samhengi());
  assert.ok(an_verds.includes('Ársfjórðungsskoðun, fjórum sinnum á ári. Þóknun [upphæð] kr. án vsk. hver skoðun.'));
  assert.ok(an_verds.includes('Framkvæmd af húseiganda.'));
  const med = B.akvaediTexti('skodanir', samhengi({ verd: id => ({ 'sp-q': 11111, 'sp-a': 22222 }[id] || null) }));
  assert.ok(med.includes('Þóknun 11.111 kr. án vsk. hver skoðun.') && med.includes('Þóknun 22.222 kr. án vsk.') && !med.includes('['));
  assert.ok(B.akvaediTexti('akstur', samhengi()).includes('[upphæð]'), 'akstur fær aldrei verð úr úðakerfislistanum nema úðakerfi sé á samningnum');
  assert.ok(B.akvaediTexti('akstur', samhengi({ lidir: { uda: 1 }, verd: id => (id === 'sp-akstur' ? 3333 : null) })).includes('3.333 kr.'));
  assert.strictEqual(B.akvaediTexti('visitala', samhengi({ visitala: { texti: '130,4', manudur: 'október 2026' } })),
    'Þóknun er uppfærð miðað við byggingarvísitölu dags. 03.02.2027. Byggingarvísitala við undirskrift er 130,4 stig (október 2026, grunnur 2021 = 100).');
  assert.ok(B.akvaediTexti('visitala', samhengi()).includes('[gildi]'), 'náist ekki í Hagstofuna er aldrei sett inn tala');
  assert.strictEqual(B.akvaediTexti('reikn', samhengi()), 'Reikningar skulu sendir á: Dæmi ehf., Prófgata 1, 000 Prófbær.');
  // Lagfæringar: sama setning og í sprinkler-samningnum (503); setningin um gagnagrunn slökkviliðsins fylgir aðeins úðakerfi.
  const gr3 = /const SJ_GR3 = '([^']+)'/.exec(s503)[1];
  assert.strictEqual(B.akvaediTexti('lagf', samhengi({ lidir: { uda: 1 } })), gr3);
  assert.ok(gr3.startsWith(B.akvaediTexti('lagf', samhengi())) && !B.akvaediTexti('lagf', samhengi()).includes('Slökkviliðs'));
  assert.match(s503, /visitala: saekjaVisitolu, verd: verdUrLista/, '602 les vísitölu og verðlista um sömu föll og 503');
});

test('ákvæði bætist aftast í Sérákvæði og aldrei tvisvar', () => {
  assert.strictEqual(B.baetaVid('', 'A.'), 'A.');
  assert.strictEqual(B.baetaVid('Fyrir.\n', 'A.'), 'Fyrir.\nA.');
  assert.strictEqual(B.baetaVid('Fyrir.\nA.', 'A.'), 'Fyrir.\nA.');
  const t = an(B.html(form({ serakvaedi: B.baetaVid('Eigin lína.', B.akvaediTexti('reikn', samhengi())) })));
  assert.ok(t.includes('Eigin lína.') && t.includes('Reikningar skulu sendir á: Dæmi ehf.'));
});

test('ófylltur hornklofi stöðvar það sem fer út úr húsi (PDF, prentun, prófíl, sendingu) en aldrei Vista', () => {
  assert.deepStrictEqual(Array.from(B.ofyllt(form())), []);
  assert.deepStrictEqual(Array.from(B.ofyllt(form({ serakvaedi: 'Þóknun [upphæð] kr. og [upphæð] kr.\nGreiðslufrestur [fjöldi] dagar.' }))), ['[upphæð]', '[fjöldi]']);
  assert.deepStrictEqual(Array.from(B.ofyllt(form({ auka: [{ fl: 'slk', heiti: 'Skápar', lysing: '[lýsing]' }], abyrgd_vt: ['Gerir [hvað]'] }))), ['[hvað]', '[lýsing]']);
  const tol = s602.slice(s602.indexOf('const TOL = {'), s602.indexOf('let upptekid'));
  assert.match(tol, /pdf: async[^\n]*!utHaeft\(f\)/); assert.match(tol, /if \(!gild\(f\) \|\| !utHaeft\(f\)\) return; if \(!f\.fid\)/);
  assert.match(s602, /g\('_th-print'\)\.onclick[^\n]*!utHaeft\(f\)/);
  const senda = s602.slice(s602.indexOf("g('_bv-send').onclick"), s602.indexOf('tengt við Tilboð & samningar'));
  assert.ok(senda.indexOf('utHaeft(') > 0 && senda.indexOf('utHaeft(') < senda.indexOf('A().senda('), 'athugað áður en póstglugginn opnast');
  const vistaNu = s602.slice(s602.indexOf('async function vistaNu('), s602.indexOf("g('_th-save').onclick"));
  assert.ok(!/utHaeft|ofyllt/.test(vistaNu), 'Vista er aldrei stöðvuð');
});

test('hausinn situr efst í glugganum þegar skrunað er: ekkert efni sést í röndinni ofan við hann', () => {
  // Mælt 30.12.2026 í 1440 px: yfirlagið ber 24 px fyllingu að ofan og hausinn (sticky, top:0) festist NEÐAN við hana, svo hök sáust skruna yfir hann.
  const mork = s550.slice(s550.indexOf('function mork(ov)'), s550.indexOf('function teikna('));
  assert.match(mork, /ov\.classList\.add\('_sm-ov'\)/);
  assert.match(s550, /#_th-modal\._sm-ov>div>div:first-child\{top:-24px!important\}/);
  assert.match(les('js/patches/201-tilbod-hub.js'), /overflow:auto;padding:24px 12px/, 'fyllingin sem reglan vegur upp er enn 24 px');
});

test('1. gr. skiptist milli síðna á flokkamörkum í stað þess að skilja fyrstu síðuna eftir auða eða klippast', () => {
  // Mælt 30.12.2026 með öllu hökuðu (42 liðir): greinin færðist öll á síðu 2, síða 1 stóð nær auð og neðsti liðurinn klipptist.
  const f = s602.slice(s602.indexOf('function snida(d)'), s602.indexOf('const hefur = '));
  assert.match(f, /function skipta\(s, k, nm\)/); assert.match(f, /if \(skipta\(s, m\.lastElementChild, nm\)\) break;/);
  assert.match(f, /querySelectorAll\('\.kort\.frh'\)/, 'framhaldsgreinin er sameinuð aftur áður en skjalið er sniðið á ný');
  assert.match(f, /h\.textContent \+= ', framhald'/);
  assert.ok(!/[^.\w](?:FLOKKAR|esc|MAN|hefur)\(/.test(f), 'snida() keyrir líka inni í skjalinu sjálfu og má ekki nota neitt utan sín');
});

// ───────────── gallar úr óháðum yfirlestri 30.12.2026 ─────────────
const s201 = les('js/patches/201-tilbod-hub.js');
test('hornklofi kemst ekki út um listann í Tilboð & samningar: Prenta PDF spyr formið, og skjalið sjálft er merkt sem drög', () => {
  // Yfirlestur: Vista með [upphæð] → Tilboð & samningar → „Prenta PDF" opnaði prentglugga án viðvörunar; afritið (579) bar sama skjal.
  const vidv = []; GLUGGI_B.alert = t => vidv.push(t);
  const src = s201.slice(s201.indexOf('function printForm(f)'), s201.indexOf('async function delForm('));
  const prentad = [], ofylltF = form({ serakvaedi: 'Þóknun [upphæð] kr. án vsk.' }), fylltF = form({ serakvaedi: 'Þóknun 1.000 kr. án vsk.' });
  const skra = { html: B.html, maUt: B.maUt };
  vm.runInNewContext(src + '\nprintForm(a); printForm(b);', { AUKA: { bvsamn: skra }, printDoc: h => prentad.push(h), window: {}, a: ofylltF, b: fylltF });
  assert.strictEqual(prentad.length, 1, 'aðeins útfyllti samningurinn prentast'); assert.ok(an(prentad[0]).includes('Þóknun 1.000 kr.'));
  assert.strictEqual(vidv.length, 1); assert.ok(vidv[0].includes('[upphæð]'));
  assert.match(s602, /T\.skra\(TEG, \{[\s\S]{0,400}maUt: maUt/, 'formið skráir vörnina hjá Tilboð & samningar');
  // Hver önnur leið sem kallar html() (afrit 579, forskoðun) fær skjal sem segir sjálft að það sé ófyllt.
  const t = an(B.html(ofylltF)); assert.ok(/Drög\. Eftir að fylla út: \[upphæð\]/.test(t), t.slice(0, 200));
  assert.ok(!B.html(fylltF).includes('class="drog"') && !B.html(form()).includes('class="drog"'));
});

test('hornklofar: tómir klofar stöðva líka, og viðvörunin segir að klofarnir sjálfir eigi að fara', () => {
  assert.deepStrictEqual(Array.from(B.ofyllt(form({ serakvaedi: 'Greiðslufrestur [] dagar.' }))), ['[]']);
  const vidv = []; GLUGGI_B.alert = t => vidv.push(t);
  assert.strictEqual(B.maUt(form({ serakvaedi: 'Greiðslufrestur [20] dagar.' })), false);
  assert.ok(/klofarnir/.test(vidv[0]), vidv[0]);
  assert.strictEqual(B.maUt(form()), true);
});

test('„Sækja sérverð félagsins" skiptir aðeins út sínum eigin bálki: ákvæði og annar texti standa', () => {
  // Yfirlestur: sérverð → Lagfæringar + Reikningar → sérverð aftur eyddi báðum ákvæðunum þegjandi (9 línur → 7).
  const balkur = n => 'Verð — skv. samþykktum kjörum Dæmi ehf., af gildandi verðskrá Brunahólfs Slökkvitækis ehf.:\nYfirferð: ' + n + '% afsláttur\nVerð án vsk nema annað sé tekið fram.\n(Heimild: sérverð rekstrarfélags, sótt sjálfkrafa 2027-02-03.)';
  const akv = 'Reikningar skulu sendir á: Dæmi ehf.\nEf þörf er á lagfæringum skal verktaki senda verkkaupa skýrslu yfir það sem þarfnast viðgerðar.';
  assert.strictEqual(B.setjaServerd('', balkur(10)), balkur(10));
  assert.strictEqual(B.setjaServerd(balkur(10) + '\n' + akv, balkur(15)), balkur(15) + '\n' + akv, 'bálkinum skipt út, ákvæðin standa');
  assert.strictEqual(B.setjaServerd('Eigin lína.\n' + balkur(10) + '\n' + akv, balkur(15)), 'Eigin lína.\n' + balkur(15) + '\n' + akv);
  assert.strictEqual(B.setjaServerd(akv, balkur(15)), balkur(15) + '\n' + akv, 'enginn eldri bálkur: sérverðið fer fremst, engu er eytt');
  assert.strictEqual(B.setjaServerd(balkur(10), balkur(10)), balkur(10));
  const f = s602.slice(s602.indexOf('async function serverd()'), s602.indexOf('async function akv('));
  assert.match(f, /ser\.value = setjaServerd\(ser\.value, t\)/); assert.ok(!/ser\.value = t;/.test(f));
});

test('framhaldsgrein: heitið fær viðskeytið einu sinni, grein án inngangslínu má líka skiptast, og Hagstofan fær mest 5 sekúndur', () => {
  const f = s602.slice(s602.indexOf('function skipta(s, k, nm)'), s602.indexOf('var allar = [fyrsta];'));
  assert.match(f, /if \(h && !\/, framhald\$\/\.test\(h\.textContent\)\) h\.textContent \+= ', framhald'/);
  assert.match(f, /tagName === 'P' \? 2 : 1/);
  const a = s602.slice(s602.indexOf('async function akv('), s602.indexOf('function utHaeft('));
  assert.match(a, /Promise\.race\(\[S\.visitala\(\), new Promise\(ok => setTimeout\(\(\) => ok\(null\), 5000\)\)\]\)/, 'takkarnir læsast ekki þótt Hagstofan svari ekki');
});

test('mælingin á klipptum texta þolir „Drög"-borðann (hann stendur utan allra korta)', () => {
  // Mælt í vafra 30.12.2026: klippt() féll með TypeError um leið og borðinn var í skjalinu, og forskoðunin hætti að segja til um síðufjölda.
  const f = s602.slice(s602.indexOf('function klippt(d)'), s602.indexOf('const OF_LANGT'));
  assert.match(f, /closest\('\.fl,\.kort,\.un,\.ad>div,\.drog'\) \|\| s\)/);
});

test('formið er heildarsamningurinn: heitið í valglugga, á listanum og fremst í takkaröðinni; prentaði titillinn stendur', async () => {
  // Agnar 30.12.2026: „Þetta er samt frekar í raun bara heildarsamningsform, á við um allt"
  let skrad = null, gluggi = null;
  const B3 = hlada(w => { w.TilbodHub = { vf: {}, skra: (t, o) => { skrad = Object.assign({ teg: t }, o); } }; }), W = hlada.sidasti;
  assert.strictEqual(B3.nafn, 'Heildarsamningur');
  assert.ok(skrad && skrad.teg === 'bvsamn', 'formið skráir sig hjá Tilboð & samningar');
  assert.strictEqual(skrad.takki, 'Heildarsamningur'); assert.strictEqual(skrad.merki, 'Heildarsamningur'); assert.strictEqual(skrad.fremst, true);
  assert.ok(skrad.titill.includes('Samningur um brunavarnaþjónustu') && /alla þjónustu/.test(skrad.titill), skrad.titill);
  // Valglugginn á prófílnum
  W.ThjSamningur = { adstod: {} };
  W.TilbodHub.vf = { getHub: () => [Object.assign(form(), { fid: 7 })], modal: (t, b) => { gluggi = { t, b }; return { ov: { firstElementChild: { classList: { add() {} } }, addEventListener() {} }, close() {} }; } };
  await B3.velja(7);
  const kort = gluggi.b.slice(gluggi.b.indexOf('_bv-nyr'), gluggi.b.indexOf('Venjulegur samningur'));
  assert.match(kort, /<h3>Heildarsamningur<\/h3>/);
  for (const x of ['Samningur um brunavarnaþjónustu', 'alla þjónustu', 'brunakerfi', 'slökkvitæki', 'stigleiðslur', 'úðakerfi', 'slökkvikerfi', 'neyðarlýsingu', 'eldvarnaeftirlit']) assert.ok(kort.includes(x), x);
  assert.ok(!/tíðni, verði og sérákvæðum/.test(gluggi.b), 'heildarsamningurinn ber líka tíðni, verð og sérákvæði: það greinir formin ekki lengur að');
  assert.ok(an(gluggi.b).includes('Heildarsamningur 03.02.2027'), 'vistaður samningur ber sama heiti í listanum');
  // Hver flokkur formsins er nefndur á kortinu: bætist flokkur við þarf kortið að segja frá honum
  assert.strictEqual(B3.flokkar.length, 7, 'nýr flokkur: bættu honum við textann á kortinu í velja() og hér');
  // Tilboð & samningar: aðalform stendur með aðaltökkunum (líka í síma), hin undir „Fleira"
  const lina = s201.match(/const aukaLyklar = [^\n]*;/)[0];
  const rod = vm.runInNewContext(lina + '\n[aukaLyklar(true), aukaLyklar(false)]', { AUKA: { sprsamn: {}, slksamn: {}, bvsamn: { fremst: true } } });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(rod)), [['bvsamn'], ['sprsamn', 'slksamn']]);
  const byrjun = s201.indexOf("ny('_th-new-sv'"), plata = s201.slice(byrjun, s201.indexOf('th-tolhop', byrjun));
  const i1 = plata.indexOf('aukaLyklar(true)'), i2 = plata.indexOf("'_th-new-mn'"), i3 = plata.indexOf('aukaLyklar(false)');
  assert.ok(i1 > 0 && i1 < i2 && i2 < i3, 'röðin: Sérverð, aðalform, Þjónustusamningur, Fleira, hin formin');
  assert.match(plata, /aukaLyklar\(true\)\.map\(k => ny\('_th-new-x-' \+ k, esc\(AUKA\[k\]\.takki \|\| AUKA\[k\]\.label\), AUKA\[k\]\.titill\)\)/, 'aðalformið er ekki falið í síma');
  // Skjalið sjálft heitir áfram það sem samningarnir sem þegar eru farnir út heita
  assert.ok(an(B.html(form())).includes('Samningur um brunavarnaþjónustu')); assert.ok(!B.html(form()).includes('Heildarsamningur'));
});
