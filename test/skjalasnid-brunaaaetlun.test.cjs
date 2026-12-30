// Brunaáætlun (brunaaaetlun/) í Skjalasniðinu (604) — 30.12.2026.
// Skjölin þrjú (Viðbragðs- og rýmingaráætlun, Eigið eldvarnaeftirlit, Flóttaáætlun gesta) prentast í nýja útlitinu með SAMA efni og áður,
// og gamla smíðin stendur óbreytt sem varaleið. Keyrsla: node --test test/skjalasnid-brunaaaetlun.test.cjs
// Öll nöfn, kennitölur og tölur hér eru tilbúin; ekkert fer á netið né í grunn.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROT = path.join(__dirname, '..');
const les = p => fs.readFileSync(path.join(ROT, p), 'utf8');
const s602 = les('js/patches/602-brunavarnasamningur.js'), s604 = les('js/patches/604-skjalasnid.js');
const sTakn = les('brunaaaetlun/takn.js'), sSnid = les('brunaaaetlun/snidmat.js'), sSmidur = les('brunaaaetlun/smidur.js'), sIndex = les('brunaaaetlun/index.html');

// Gluggi sjálfstæðu síðunnar: takn.js + snidmat.js. Sniðið (602 + 604) er hlaðið sér, eins og hleðsluskriftan gerir þegar prentað er.
function gluggi(o) {
  o = o || {};
  const hnutur = () => ({ style: {}, appendChild() {}, setAttribute() {}, remove() {} });
  const document = { getElementById: () => null, createElement: hnutur, addEventListener() {}, head: hnutur(), documentElement: { dataset: {}, appendChild() {} }, body: { classList: { contains: () => false }, appendChild() {} } };
  const vidvaranir = [];
  const window = { addEventListener() {}, location: { origin: 'http://skjal.test' } };
  const ctx = { window, document, console: { log() {}, warn: (...a) => vidvaranir.push(a.join(' ')), error() {} }, setTimeout: () => 0, clearTimeout() {}, Promise, Date, URL, Blob, atob, btoa };
  vm.createContext(ctx);
  vm.runInContext(sTakn, ctx); vm.runInContext(sSnid, ctx);
  if (!o.anSnids) { vm.runInContext(s602, ctx); vm.runInContext(s604, ctx); }
  return { window, vidvaranir, B: window.BaSnid, S: window.Skjalasnid };
}
const G = gluggi(), B = G.B, S = G.S;

const REITIR = { heiti: 'Gistiheimilið Dæmi', heimilisfang: 'Prófgata 1, 000 Prófbær', notkun: 'Gistiheimili', notkunarflokkur: '4', staerd: 'Tvær hæðir, um 400 m².',
  haedir: '1. hæð: móttaka og 6 herbergi\n2. hæð: 8 herbergi', brunahonnun: 'aðaluppdráttum dags. 01.01.2020', brunaholfun: 'Hvert herbergi er sér brunahólf EI60.',
  brunavidvorun: 'Sjálfvirkt kerfi með reykskynjurum í öllum rýmum.', slokkvibunadur: '4 × Léttvatn 6 L.', neydarlysing: 'Útljós og neyðarlýsing á göngum.', flottaleidir: 'Tveir óháðir útgangar af hvorri hæð.',
  eigandi: 'Dæmi ehf.', eigandi_kt: '000000-0000', rekstur: 'Dæmi rekstur ehf.', eldvarnafulltrui: 'Prófari Prófason', eldvarnafulltrui_simi: '000 0000', eldvarnafulltrui_netfang: 'profari@example.is',
  vakt_simi: '000 0001', vaktstod: 'Vaktstöðin Dæmi', thjonusta_simi: '000 0002', rafverktaki: 'Rafdæmi ehf.',
  flottaleidir_haedir: '1. hæð: Um aðalinngang eða bakdyr.\n2. hæð: Um stigahús eða svalir og björgunarop.', sofnunarsvaedi: 'Bílastæði framan við húsið',
  starfsfolk_nott: 'Vaktstöð hringir í vaktsíma og gestir fylgja flóttaáætlun í herbergi.', fyrsta_aefing: '15.02.2027', ryni: 'Rýnir Rýnisson', utgafa: '2', dags: '30.12.2026' };

function stada(o) {
  o = o || {};
  const merki = o.merki || { h1: [{ t: 'leid', p: [[100, 100], [400, 100]] }, { t: 'ut', x: 420, y: 100, texti: 'ÚT 1', texti2: 'EXIT 1' }, { t: 'slt', x: 200, y: 200, n: 'S1' }],
    h2: [{ t: 'slt', x: 150, y: 150, n: 'S2' }, { t: 'f005', x: 300, y: 150 }] };
  const st = { fyr: { nafn: 'Dæmi ehf.', kennitala: '000000-0000', heimilisfang: 'Prófgata 1, 000 Prófbær' }, haedir: o.haedir || [{ id: 'h1', nafn: '1. hæð' }, { id: 'h2', nafn: '2. hæð' }],
    myndir: o.myndir || {}, efni: Object.assign({ reitir: Object.assign({}, REITIR, o.reitir), textar: {}, aukakaflar: {}, haedir: {} }, o.efni),
    haedarEfni: id => ({ merki: merki[id] || [] }), rammi: () => ({ x: 0, y: 0, w: 1600, h: 1000 }) };
  st.sjalf = B.sjalfgefid({ fyr: st.fyr, taeki: [], skyrsla: null });
  return st;
}
// Sýnilegur texti skjals: án stíla, skrifta, teikninga (SVG) og taga.
const an = h => h.replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<title>[\s\S]*?<\/title>/g, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ');
// Orðasafn: lágstafir, greinarmerki burt. Númer kaflans („1.“) stendur í númerahring í nýja útlitinu, svo punkturinn fylgir ekki.
const ord = h => new Set(an(h).toLowerCase().split(/[^0-9a-záðéíóúýþæö]+/).filter(Boolean));
const vantarOrd = (gamalt, nytt) => { const n = ord(nytt); return [...ord(gamalt)].filter(o => !n.has(o)); };
const fjoldi = (h, re) => (h.match(re) || []).length;
// Auðar línur í töflunni sem fylgir tilteknum texta (eyðublöðin): fjöldi <tr> í <tbody> fyrstu töflunnar á eftir honum.
const audar = (h, eftir) => { const i = h.indexOf(eftir); assert.ok(i >= 0, 'fann ekki „' + eftir + '“'); const t = h.slice(i), a = t.indexOf('<tbody>'), b = t.indexOf('</tbody>'); return fjoldi(t.slice(a, b), /<tr>/g); };

test('snidmat.js flytur út nýju smíðina og gamla smíðin er óbreytt', () => {
  for (const f of ['skjalRymingNytt', 'skjalEftirlitNytt', 'skjalGestirNytt', 'nyttSkjal', 'prentaNytt']) assert.strictEqual(typeof B[f], 'function', f);
  const st = stada(), g = B.skjalRyming(st, true);
  assert.ok(g.includes('<h2>1. Húsið og brunavarnir þess</h2>') && g.includes('@page lard') && g.includes('UPPKAST – TIL YFIRFERÐAR'), 'gamla skjalið er eins og áður');
  assert.ok(!g.includes('class="sida"'), 'gamla skjalið ber ekki nýja útlitið');
  assert.ok(B.skjalEftirlit(st, false).includes('<h2>10. Eftirfylgni, úrbætur og skjalavarsla</h2>'));
  assert.ok(B.skjalGestir(st, false).includes('FLÓTTAÁÆTLUN'));
});

test('Viðbragðs- og rýmingaráætlun: nýja skjalið ber öll orð þess gamla, í nýja útlitinu', () => {
  const st = stada(), gamalt = B.skjalRyming(st, true), nytt = B.skjalRymingNytt(st, true, S);
  assert.ok(nytt.startsWith('<!DOCTYPE html>') && nytt.includes('class="sida"') && nytt.includes('<title>Viðbragðs- og rýmingaráætlun – Gistiheimilið Dæmi</title>'));
  assert.deepStrictEqual(vantarOrd(gamalt, nytt), [], 'orð sem hurfu');
  assert.deepStrictEqual(vantarOrd(nytt, gamalt), ['slökkvitæki', 'ehf'].filter(o => !ord(gamalt).has(o)), 'ekkert nýtt nema merki félagsins í haus');
  // kaflarnir níu: númerið í hringnum, heitið orðrétt
  for (const [nr, heiti] of [[1, 'Húsið og brunavarnir þess'], [3, 'Viðbrögð starfsfólks þegar brunaviðvörun fer í gang'], [9, 'Endurskoðun']]) assert.ok(nytt.includes('<i>' + nr + '</i> <h2>' + heiti + '</h2>'), 'kafli ' + nr);
  assert.strictEqual(fjoldi(nytt, /<div class="kh">/g), 9 + 1, 'níu kaflar og Kynning fyrir nýju starfsfólki');
  assert.ok(nytt.includes('UPPKAST – TIL YFIRFERÐAR') && nytt.includes('<b>112</b>') && nytt.includes('nr. 723/2017 (einkum 5., 12. og 13. gr.)'));
  // rýmingaruppdrættir á langsniði, einn á hæð; skráningarblaðið á eigin síðu á eftir
  assert.strictEqual(fjoldi(nytt, /class="sida ls"/g), 2);
  assert.ok(nytt.includes('Rýmingaruppdráttur 1 – 1. hæð') && nytt.includes('Rýmingaruppdráttur 2 – 2. hæð'));
  assert.ok(nytt.indexOf('Rýmingaruppdráttur 2') < nytt.indexOf('Skráningarblað rýmingaræfingar') && nytt.indexOf('9</i> <h2>Endurskoðun') < nytt.indexOf('Rýmingaruppdráttur 1'), 'sama röð og áður');
  assert.ok(nytt.includes('Lyfta er ekki notuð í eldsvoða. Flóttaleiðir skulu ávallt vera greiðfærar (723/2017, 5. gr.).'));
  // eyðublöðin halda línunum sínum
  assert.strictEqual(audar(nytt, 'Æfa á viðbragðs- og rýmingaráætlun árlega'), 8, 'skráningarblað: 8 auðar línur');
  assert.strictEqual(audar(nytt, '<h2>Kynning fyrir nýju starfsfólki</h2>'), 8, 'kynning: 8 auðar línur');
  // undirskriftirnar þrjár, einu sinni
  assert.strictEqual(fjoldi(nytt, /Eldvarnafulltrúi – dags\. og undirskrift/g), 1);
  assert.ok(!/toLocaleString/.test(nytt));
});

test('rýmingaráætlun: skilyrðin halda sér', () => {
  // ekki uppkast
  const loka = B.skjalRymingNytt(stada({ efni: { uppkast: false } }), false, S);
  assert.ok(!loka.includes('UPPKAST'));
  // „Mál hjá slökkviliði“ aðeins þegar reiturinn er fylltur
  assert.ok(!B.skjalRymingNytt(stada(), true, S).includes('Mál hjá slökkviliði'));
  assert.ok(B.skjalRymingNytt(stada({ reitir: { shs_mal: 'SHS-0000' } }), true, S).includes('Mál hjá slökkviliði') && an(B.skjalRymingNytt(stada({ reitir: { shs_mal: 'SHS-0000' } }), true, S)).includes('SHS-0000'));
  // „|?“-raðir: hverfa tómar, birtast fylltar
  const tomt = B.skjalRymingNytt(stada(), true, S), fyllt = B.skjalRymingNytt(stada({ reitir: { annad: 'Eldvarnateppi í eldhúsi.', skjol: 'Anddyri næsta húss.' } }), true, S);
  assert.ok(!an(tomt).includes('Annar búnaður') && !an(tomt).includes('Skjól'));
  assert.ok(an(fyllt).includes('Annar búnaður Eldvarnateppi í eldhúsi.') && an(fyllt).includes('Skjól Anddyri næsta húss.'));
  // ófylltur reitur er gulur og ber heiti reitsins, eins og áður
  const vantar = B.skjalRymingNytt(stada({ reitir: { vaktstod: '', sofnunarsvaedi: '' } }), true, S);
  assert.ok(vantar.includes('<span class="ba-f">Vaktstöð brunaviðvörunarkerfis</span>') && vantar.includes('<span class="ba-f">Söfnunarsvæði</span>'));
  assert.deepStrictEqual(vantarOrd(B.skjalRyming(stada({ reitir: { vaktstod: '', sofnunarsvaedi: '', heiti: '' } }), true), B.skjalRymingNytt(stada({ reitir: { vaktstod: '', sofnunarsvaedi: '', heiti: '' } }), true, S)), []);
  // hæð án myndar og merkinga fær engan uppdrátt, en númer hinna breytist ekki
  const ein = B.skjalRymingNytt(stada({ merki: { h2: [{ t: 'slt', x: 1, y: 1 }] } }), true, S);
  assert.strictEqual(fjoldi(ein, /class="sida ls"/g), 1);
  assert.ok(ein.includes('Rýmingaruppdráttur 2 – 2. hæð') && !ein.includes('Rýmingaruppdráttur 1'));
  // hæðamynd fer inn sem data:-slóð (PDF-teiknarinn sækir ekkert af netinu)
  const mynd = B.skjalRymingNytt(stada({ myndir: { h1: 'data:image/jpeg;base64,AAAA' } }), true, S);
  assert.ok(mynd.includes('<image href="data:image/jpeg;base64,AAAA"'));
});

test('rýmingaráætlun: breyttir kaflar, aukakaflar og færðar undirskriftir fylgja', () => {
  const st = stada({ efni: { textar: { ryming: { hreyfi: { titill: '6. Aðstoð við rýmingu', texti: 'Sérregla hússins.\nÖnnur lína.\n\n- Punktur eitt\n- Punktur tvö\n\n### Millifyrirsögn\n1. Fyrst\n2. Svo' } } },
    aukakaflar: { ryming: [{ id: 'x1', titill: 'Viðauki um bílakjallara', texti: 'Hlið opnast sjálfkrafa við brunaboð.\n\n[[undirskriftir]]' }] } } });
  const gamalt = B.skjalRyming(st, true), nytt = B.skjalRymingNytt(st, true, S);
  assert.deepStrictEqual(vantarOrd(gamalt, nytt), []);
  assert.ok(nytt.includes('<i>6</i> <h2>Aðstoð við rýmingu</h2>'));
  assert.ok(nytt.includes('<div class="kh"><h2>Viðauki um bílakjallara</h2></div>'), 'kafli án númers fær engan númerahring');
  assert.ok(/<ol class="ba-ol" start="2"><li>Svo<\/li><\/ol>/.test(nytt), 'tölusettur listi heldur númerum þótt hvert atriði sé sér blokk');
  assert.strictEqual(fjoldi(nytt, /Eigandi – dags\. og undirskrift/g), fjoldi(gamalt, /Eigandi – dags\. og undirskrift/g), 'jafnmargar undirskriftarlínur og áður');
  assert.strictEqual(fjoldi(nytt, /Eigandi – dags\. og undirskrift/g), 2);
});

test('langur kafli skiptist á síður: hver efnisblokk er lína í einni töflu sem er beint barn kortsins', () => {
  const nytt = B.skjalRymingNytt(stada(), true, S);
  // 604 snida skiptir aðeins korti sem á table.tf sem BEINT barn, á línumörkum þeirrar töflu
  const kort = nytt.split('<div class="kort').slice(1).filter(k => k.includes('<div class="kh"><i>'));
  assert.strictEqual(kort.length, 9);
  for (const k of kort) assert.ok(/^[^>]*><div class="kh">.*?<\/div><table class="tf ba-bl"><tbody><tr><td>/.test(k), 'kaflakort: haus, svo blokkataflan: ' + k.slice(0, 120));
  const k3 = kort[2];
  assert.ok(fjoldi(k3.slice(0, k3.indexOf('</tbody></table></div>')), /<ol class="ba-ol[ "]/g) === 9, 'kafli 3: níu skref, hvert í sinni blokk');
});

test('Eigið eldvarnaeftirlit: sama efni, dagbókin með 16 auðar línur', () => {
  const st = stada(), gamalt = B.skjalEftirlit(st, true), nytt = B.skjalEftirlitNytt(st, true, S);
  assert.ok(nytt.includes('class="sida"') && nytt.includes('<title>Eigið eldvarnaeftirlit – Gistiheimilið Dæmi</title>') && !nytt.includes('class="sida ls"'));
  assert.deepStrictEqual(vantarOrd(gamalt, nytt), []);
  assert.deepStrictEqual(vantarOrd(nytt, gamalt), ['slökkvitæki', 'ehf'].filter(o => !ord(gamalt).has(o)));
  assert.ok(nytt.includes('<div class="kh"><h2>Inngangur</h2></div>') && nytt.includes('<i>10</i> <h2>Eftirfylgni, úrbætur og skjalavarsla</h2>'));
  assert.ok(an(nytt).includes('Skrifleg lýsing og handbók um eldvarnir · Gistiheimilið Dæmi'));
  assert.strictEqual(audar(nytt, 'Skrá skal öll brunaboð, falsboð, bilanir, prófanir og viðhald.'), 16);
  // úrbótalistinn: númer, atriði og gult bil þar sem áætlað og staða eru óútfyllt
  assert.ok(/<td class="c">1<\/td><td>Skilti F001 yfir öll slökkvitæki<\/td><td>Slökkvitæki ehf\.<\/td><td><span class="ba-f">&nbsp;&nbsp;&nbsp;&nbsp;<\/span><\/td>/.test(nytt));
  assert.strictEqual(fjoldi(nytt, /Rekstraraðili – dags\. og undirskrift/g), 1);
  assert.ok(nytt.indexOf('Úrbótalisti') < nytt.indexOf('Dagbók brunaviðvörunarkerfis og atvikaskrá'));
});

test('Flóttaáætlun gesta: ein síða á hæð, eða ein á hvert merkt herbergi', () => {
  const st = stada(), gamalt = B.skjalGestir(st, true), nytt = B.skjalGestirNytt(st, true, S);
  assert.strictEqual(fjoldi(nytt, /class="sida"/g), 2);
  assert.deepStrictEqual(vantarOrd(gamalt, nytt), []);
  assert.deepStrictEqual(vantarOrd(nytt, gamalt), ['slökkvitæki', 'ehf'].filter(o => !ord(gamalt).has(o)));
  assert.ok(an(nytt).includes('Ef eldur kemur upp') && an(nytt).includes('In case of fire') && an(nytt).includes('Shout “FIRE!” and alert others.'));
  assert.ok(!an(nytt).toLowerCase().includes('yfirlitsmynd'), 'yfirlitsmynd aðeins þegar söfnunarsvæði er merkt');
  assert.ok(nytt.includes('UPPKAST') && !B.skjalGestirNytt(st, false, S).includes('UPPKAST'));
  // herbergi: ein síða á hvert, með herbergisnúmeri; söfnunarsvæði gefur yfirlitsmynd; kjallari heitir Basement
  const h = stada({ haedir: [{ id: 'k', nafn: 'Kjallari' }, { id: 'h1', nafn: '3. hæð' }],
    merki: { k: [{ t: 'e007', x: 50, y: 50 }], h1: [{ t: 'herb', x: 10, y: 10, nr: '301' }, { t: 'herb', x: 90, y: 10, nr: '302' }, { t: 'ut', x: 5, y: 5, texti: 'ÚT 1', texti2: 'EXIT 1' }] } });
  const g2 = B.skjalGestir(h, false), n2 = B.skjalGestirNytt(h, false, S);
  assert.strictEqual(fjoldi(n2, /class="sida"/g), 3);
  assert.deepStrictEqual(vantarOrd(g2, n2), []);
  assert.ok(an(n2).includes('Herbergi / Room 301') && an(n2).includes('Herbergi / Room 302') && /basement/i.test(an(n2)) && /3rd floor/i.test(an(n2)));
  assert.strictEqual(fjoldi(n2.toLowerCase(), /<h2>yfirlitsmynd<\/h2>/g), 3);
  assert.strictEqual(fjoldi(B.skjalGestirNytt(h, false, S, 'k'), /class="sida"/g), 1, 'aðeins ein hæð þegar beðið er um hana');
  // ekkert til að sýna
  const tomt = B.skjalGestirNytt(stada({ merki: {} }), true, S);
  assert.ok(an(tomt).includes('Engin hæð er með teikningu eða merkingum enn.') && fjoldi(tomt, /class="sida"/g) === 1);
});

test('varaleiðin: án sniðs, með snið óvirkt og þegar prentun eða smíði bregst tekur gamla leiðin við', async () => {
  const st = stada();
  // 1) hleðsluskriftan er ekki á síðunni → null (gamla útlitið)
  const a = gluggi({ anSnids: true });
  assert.strictEqual(await a.B.nyttSkjal(st, 'ryming', true), null);
  assert.strictEqual(await a.B.prentaNytt(st, 'ryming', true), false);
  // 2) SkjalasnidHlada() skilar null (bið of löng, skrifta fannst ekki, snið óvirkt)
  const b = gluggi(); b.window.SkjalasnidHlada = async () => null;
  assert.strictEqual(await b.B.nyttSkjal(st, 'eftirlit', true), null);
  assert.strictEqual(await b.B.prentaNytt(st, 'eftirlit', true), false);
  // 2b) hleðslan kastar
  const b2 = gluggi(); b2.window.SkjalasnidHlada = async () => { throw new Error('net'); };
  assert.strictEqual(await b2.B.prentaNytt(st, 'gestur', true), false);
  // 3) sniðið til: nýja skjalið fer í prentun og forskoðun
  const c = gluggi(); let prentad = null; c.S.prenta = async h => { prentad = h; return true; }; c.window.SkjalasnidHlada = async () => c.S;
  assert.strictEqual(await c.B.prentaNytt(st, 'ryming', true), true);
  assert.ok(prentad.includes('class="sida"') && prentad.includes('Rýmingaruppdráttur 1'));
  const f = await c.B.nyttSkjal(st, 'gestur', false);
  assert.ok(f.includes('class="sida"') && f.includes('Flóttaáætlun'));
  // 4) prentun kastar (efnið kemst ekki á blað, vafrinn neitar) → false og skráð
  const d = gluggi(); d.S.prenta = async () => { throw new Error('Efnið kemst ekki á blaðið: eitt kort er stærra en heil síða.'); }; d.window.SkjalasnidHlada = async () => d.S;
  assert.strictEqual(await d.B.prentaNytt(st, 'eftirlit', true), false);
  assert.ok(d.vidvaranir.some(v => v.includes('skjalasnid_smidi_brast') && v.includes('Eigið eldvarnaeftirlit') && v.includes('kemst ekki á blaðið')), d.vidvaranir.join(' | '));
  // 5) smíðin sjálf kastar → null / false og skráð
  const e = gluggi(); e.window.SkjalasnidHlada = async () => e.S; e.S.sida = () => { throw new Error('bilað'); };
  assert.strictEqual(await e.B.nyttSkjal(st, 'ryming', true), null);
  assert.strictEqual(await e.B.prentaNytt(st, 'ryming', true), false);
  assert.ok(e.vidvaranir.some(v => v.includes('skjalasnid_smidi_brast') && v.includes('bilað')));
  // 6) logProblem er notað þar sem það er til
  const g = gluggi(), skrad = []; g.window.logProblem = (k, t) => skrad.push(k + ': ' + t); g.window.SkjalasnidHlada = async () => g.S; g.S.prenta = async () => { throw new Error('x'); };
  await g.B.prentaNytt(st, 'ryming', true);
  assert.ok(skrad.length === 1 && skrad[0].startsWith('skjalasnid_smidi_brast: Viðbragðs- og rýmingaráætlun'));
});

test('smidur.js og index.html: nýja leiðin fyrst, gamla prentunin stendur, hleðsluskriftan er á síðunni', () => {
  assert.ok(/S\.prentaNytt\(st, s, [^)]*\)/.test(sSmidur) && /S\.nyttSkjal\(st, s, [^)]*\)/.test(sSmidur), 'prentun og forskoðun reyna nýja útlitið');
  assert.ok(/function gamlaPrenta\(s\)/.test(sSmidur) && sSmidur.includes("f.srcdoc = skjalHtml(s)") && sSmidur.includes('f.contentWindow.print()'), 'gamla prentunin er óbreytt varaleið');
  assert.ok(/function skjalHtml\(s\) \{[^}]*S\.skjalRyming\(st, u\)[^}]*S\.skjalEftirlit\(st, u\)[^}]*S\.skjalGestir\(st, u\)/.test(sSmidur), 'gamla smíðin er kölluð óbreytt');
  assert.ok(/<script src="\/js\/skjalasnid-hlada\.js\?v=[^"]+"><\/script>/.test(sIndex));
  assert.ok(sIndex.indexOf('skjalasnid-hlada.js') < sIndex.indexOf('smidur.js'), 'hleðsluskriftan á undan smiðnum');
  assert.ok(/snidmat\.js\?v=2026123\d\w*"/.test(sIndex) && /smidur\.js\?v=2026123\d\w*"/.test(sIndex), '?v= hækkað svo vafrar sæki nýju skrárnar');
  for (const [nafn, s] of [['snidmat.js', sSnid], ['smidur.js', sSmidur]]) assert.ok(!/toLocaleString/.test(s), nafn + ': toLocaleString er bannað í skjölum');
  assert.ok(!/<script>[^<]*window\.print/.test(B.skjalRymingNytt(stada(), true, S)), 'nýja skjalið prentar sig ekki sjálft');
});
