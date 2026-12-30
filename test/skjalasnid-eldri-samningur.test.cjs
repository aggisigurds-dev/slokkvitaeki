// Þjónustusamningur, eldra pappírsformið (50, ServiceContracts._print) í nýja skjalasniðinu (604) — 30.12.2026.
// Agnar: „fyndu kanski öll skjöl, skjalagerð í kerfinu og samræmdu útlitið á þeim öllum" · „megi bara keyra í gegn að setja þetta á allt".
// Keyrsla: node --test test/skjalasnid-eldri-samningur.test.cjs. Öll nöfn og kennitölur viðskiptavina eru tilbúin; ekkert fer á netið né í grunn.
//
// Það sem prófin verja:
//   1. ORÐIN eru þau sömu og áður: hver textabútur gamla blaðsins stendur á því nýja (uppsagnarfresturinn, síminn, netfangið, vsk-númerið).
//   2. Rauða afbrigðið „Samþykki staðfest með tölvupósti" (email_confirm) virkar áfram, hjá báðum aðilum.
//   3. Hökin tvö og „Annað": hakað = merki sniðsins, óhakað = auður reitur, ófyllt = auð lína.
//   4. Varaleiðin: án sniðsins, með neyðarrofanum eða ef smiðurinn bregst opnast gamla blaðið. Prentun stöðvast aldrei á útlitinu.
//   5. Hegðunin í kring er óbreytt: sprettigluggi, viðvaranirnar tvær, prentun fer sjálf af stað, fallið skilar engu.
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
const s50 = les('js/patches/50-service-contracts.js');

const SAMN = [
  { id: 1, company_nafn: 'Dæmi & synir ehf.', kennitala: '000000-0000', heimilisfang: 'Prófgata 1, 000 Prófbær', starfsmadur: 'Anna Prófdóttir', signed_at: '2026-12-30T12:00:00',
    umsjon_slokkvitaeki: true, umsjon_reykskynjarar: false, umsjon_annad: 'Eldvarnateppi í eldhúsi', email_confirm: false, status: 'virkur' },
  { id: 2, company_nafn: 'Húsfélagið Dæmigötu 2', kennitala: '000000-0000', heimilisfang: 'Dæmigata 2, 000 Prófbær', starfsmadur: 'Anna Prófdóttir', signed_at: '2026-12-30T12:00:00',
    umsjon_slokkvitaeki: true, umsjon_reykskynjarar: true, umsjon_annad: '', email_confirm: true, status: 'virkur' },
  { id: 3, company_nafn: '', kennitala: '', heimilisfang: '', starfsmadur: '', signed_at: '2026-12-30T12:00:00', umsjon_slokkvitaeki: false, umsjon_reykskynjarar: false, umsjon_annad: '', email_confirm: false }
];

// Gluggi með því sem skráin þarf: samningalistinn kemur úr gervigrunni (aðeins lestur), sprettiglugginn safnar því sem er skrifað í hann.
async function gluggi(o) {
  o = o || {};
  const hnutur = () => ({ style: {}, appendChild() {}, setAttribute() {}, remove() {} });
  const main = { querySelector: () => null, appendChild() {} };
  const document = { getElementById: () => null, querySelector: s => (/ct-main/.test(s) ? main : null), querySelectorAll: () => [], createElement: hnutur, addEventListener() {}, head: hnutur(),
    documentElement: { dataset: {}, appendChild() {} }, body: { classList: { contains: () => false }, appendChild() {} } };
  const G = { vandamal: [], vidvaranir: [], gluggar: [] };
  const ctx = { document, console: { log() {}, warn() {}, error() {} }, setTimeout: () => 0, clearTimeout() {}, Promise, Date, URL, Blob, atob, btoa };
  ctx.window = ctx; ctx.addEventListener = () => {}; ctx.location = { origin: 'https://example.is' };
  ctx.logProblem = (k, t) => G.vandamal.push(k + ': ' + t);
  ctx.AppSettings = { path: l => (o.stillingar || {})[l] };
  ctx.alert = t => G.vidvaranir.push(t);
  ctx.open = (slod, mark) => { if (o.enginnGluggi) return null; const w = { slod, mark, skrifad: [], lokad: 0, document: { write(t) { w.skrifad.push(t); }, close() { w.lokad++; } }, focus() {}, print() {} }; G.gluggar.push(w); return w; };
  ctx.DB = { sb: { from: () => ({ select: () => ({ order: async () => ({ data: SAMN, error: null }) }) }) } };
  vm.createContext(ctx);
  if (!o.an602) vm.runInContext(s602, ctx);
  if (!o.an604) vm.runInContext(s604, ctx);
  vm.runInContext(s50, ctx);
  await ctx.ServiceContracts.load();
  G.window = ctx; G.SC = ctx.ServiceContracts;
  // prentar samning og skilar því sem fór í sprettigluggann
  G.prenta = id => { const n = G.gluggar.length; const skil = G.SC._print(id); const w = G.gluggar[n]; return { skil, w, html: w ? w.skrifad.join('') : '' }; };
  return G;
}

const af = h => h.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const hreinsa = h => h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<title[\s\S]*?<\/title>/g, '');
const an = h => af(hreinsa(h).replace(/data:[^"')]+/g, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const butar = h => hreinsa(h).split(/<[^>]+>/).map(x => af(x).replace(/\s+/g, ' ').trim()).filter(Boolean);
// Þrennt úr gamla blaðinu er ekki TEXTI á því nýja, og hvert á sér skýringu:
//   „✕" í hakreit → teiknað hak sniðsins · „🔥 Slökkvitæki ehf" → merkið í hausnum og „Slökkvitæki ehf" (engin tákn í skjalatexta) ·
//   reitarheitið „Nafn:" → nafnið stendur feitletrað í aðilakortinu og í samningstextanum (eins og á samþykktu prufusíðunni).
const UMRITAD = { '✕': null, 'Nafn:': null, '🔥 Slökkvitæki ehf': 'Slökkvitæki ehf', '30/12/2026': '30.12.2026' };

test('blaðið opnast í sniðinu þegar það er virkt: sprettigluggi, heilt skjal, titill og dagsetning eins og áður, og prentun fer sjálf af stað', async () => {
  const G = await gluggi(), r = G.prenta(1), h = r.html;
  assert.strictEqual(r.skil, undefined, '_print skilar engu, eins og áður');
  assert.strictEqual(G.gluggar.length, 1); assert.deepStrictEqual([r.w.slod, r.w.mark], ['', '_blank']);
  assert.strictEqual(r.w.skrifad.length, 1); assert.strictEqual(r.w.lokad, 1, 'skjalinu er lokað svo vafrinn ljúki hleðslu');
  assert.match(h, /^<!DOCTYPE html><html lang="is">/);
  assert.ok(h.includes('<div class="sida"') && !h.includes('class="paper"'), 'nýja útlitið');
  assert.match(h, /<title>Þjónustusamningur Dæmi &amp; synir ehf\.<\/title>/);
  assert.ok(h.includes('<div class="eb">Hleðsla – Sala – Þjónusta</div><h1>Þjónustusamningur</h1>'));
  // Sama dagsetning og áður og orðið „Dags:" stendur áfram; hún er skrifuð með punktum eins og sniðið (604) skrifar dagsetningar á öllum skjölum.
  assert.match(h, /<div class="pi" data-d="Dags: 30\.12\.2026">Dags: 30\.12\.2026<\/div>/, 'sama dagsetning, í sniði skjalanna');
  assert.ok(h.includes('function snida(d)'), 'skjalið stillir sig sjálft');
  // Prentskriftan stendur Á UNDAN leturhlekknum, hvar sem sniðið hefur hann: skrifta á eftir stílblaði keyrir ekki fyrr en það hefur svarað, og
  // svari leturþjónninn seint eða aldrei færi prentunin þá ekki af stað. Mælt 30.12.2026 í raunverulegum sprettiglugga: prentað 0,8–0,9 s eftir
  // opnun þegar letrið svarar; með leturbeiðnina stöðvaða prentaðist ekkert með skriftuna á eftir hlekknum, en eftir 6 s með hana á undan.
  assert.match(h, /<script>[^<]*print\(\)[^<]*<\/script><link [^>]*fonts\.googleapis[^>]*>/, 'prentglugginn opnast sjálfur, eins og á gamla blaðinu');
  assert.strictEqual((h.match(/<link /g) || []).length, 1); assert.ok(h.indexOf('print()') < h.indexOf('<link '), 'prentskriftan er á undan leturhlekknum');
  // Þyngdirnar fjórar eru sóttar beint, eins og snida gerir: leturstílblað sniðsins stöðvar ekki hleðslu (media="print" + onload), svo fonts.ready
  // eitt og sér gæti verið uppfyllt áður en letrið er farið að sækjast.
  assert.match(h, /addEventListener\("load",function\(\)\{try\{Promise\.all\(\["400","500","600","700"\]\.map\(function\(w\)\{return document\.fonts\.load\(w\+" 12px Poppins","Þjónusta"\)\}\)\)\.then\(function\(\)\{return document\.fonts\.ready\}\)\.then\(p,p\)\}catch\(e\)\{p\(\)\}\}\)/, 'beðið eftir letrinu áður en prentað er');
  assert.match(h, /setTimeout\(p,6000\)/, 'öryggisnet: prentað eftir 6 sekúndur þótt letrið komi aldrei');
  assert.strictEqual((h.match(/<script>/g) || []).length, 2, 'snida sniðsins og prentskriftan, ekkert annað');
  // Hvar hlekkurinn stendur (í haus eða aftast) ræður sniðið; prófið stenst hvort tveggja.
  assert.ok(h.endsWith('</body></html>'), 'skjalið er heilt');
  assert.ok(!/<img[^>]+src="https?:/.test(h), 'engin mynd er sótt af netinu');
  assert.ok(!/[\u{1F300}-\u{1FAFF}\u2700-\u27BF]/u.test(an(h)), 'engin tákn (emoji) í skjalatexta');
  assert.strictEqual(G.vidvaranir.length, 0); assert.strictEqual(G.vandamal.length, 0);
});

test('orðin eru þau sömu og áður: hver textabútur gamla blaðsins stendur á því nýja', async () => {
  const N = await gluggi(), O = await gluggi({ stillingar: { skjalasnid: { gamalt: true } } });
  for (const id of [1, 2, 3]) {
    const nytt = an(N.prenta(id).html), gamalt = butar(O.prenta(id).html);
    assert.ok(gamalt.length > 15, 'gamla blaðið var lesið');
    for (const b of gamalt) { const leit = b in UMRITAD ? UMRITAD[b] : b; if (leit) assert.ok(nytt.includes(leit), 'samningur ' + id + ': vantar á nýja blaðið: „' + b + '“'); }
  }
});

test('upptalið: aðilar, samningstextinn, uppsögn, umsjón, undirritun og fótur', async () => {
  const G = await gluggi(), h = G.prenta(1).html, t = an(h);
  for (const x of [
    'Dags: 30.12.2026', 'Hleðsla – Sala – Þjónusta', 'Þjónustusamningur',
    'Slökkvitæki ehf', 'kt: 600508-0400', 'Helluhrauni 10, 220 Hafnarfirði', 'Sími: 565-4080',
    'Dæmi & synir ehf.', 'kt: 000000-0000', 'Heimilisfang: Prófgata 1, 000 Prófbær',
    'Hér með gera Slökkvitæki ehf kt: 600508-0400 og Dæmi & synir ehf. kt: 000000-0000, Prófgata 1, 000 Prófbær, með sér þjónustusamning þess efnis að Slökkvitæki ehf muni sjá um árlega þjónustu slökkvitækja og tengdum búnaði.',
    'Samningi þessum skal segja upp með minnst tveggja mánaða fyrirvara í síma 565-4080 eða á e-mailinu slokkvitaeki@brunaholf.is',
    'Umsjón með:', 'Slökkvitækjum', 'Reykskynjurum', 'Annað: Eldvarnateppi í eldhúsi',
    'Fyrir hönd Slökkvitæki ehf: Anna Prófdóttir', 'Fyrir hönd fyrirtækis/húsfélags:',
    'Slökkvitæki ehf leggja áherslu á persónulega og vandaða þjónustu.', 'Slökkvitæki ehf, Helluhrauni 10, 220 Hafnarfirði, vsknr.: 98107', 'Netfang: slokkvitaeki@brunaholf.is · Sími 565-4080'
  ]) assert.ok(t.includes(x), 'vantar: ' + x);
  assert.ok(h.includes('<div class="un"><div class="l">'), 'undirskriftarlínur sniðsins');
  assert.ok(t.indexOf('Umsjón með:') < t.indexOf('Fyrir hönd Slökkvitæki ehf:') && t.indexOf('Fyrir hönd fyrirtækis/húsfélags:') < t.indexOf('vsknr.: 98107'), 'röðin: umsjón, undirritun, fótur');
  assert.ok(!t.includes('Samþykki staðfest með tölvupósti'), 'venjulegt blað ber ekki rauðu línuna');
});

test('hökin og „Annað": hakað er merki sniðsins, óhakað auður reitur, ófyllt auð lína', async () => {
  const G = await gluggi();
  const umsjon = id => { const h = G.prenta(id).html; return h.slice(h.indexOf('Umsjón með:'), h.indexOf('<div class="un')); };
  const a = umsjon(1), b = umsjon(2), c = umsjon(3);
  assert.match(a, /<svg class="hak"[^>]*>(?:(?!<\/div>)[\s\S])*Slökkvitækjum/); assert.match(a, /<i><\/i>Reykskynjurum/);
  assert.strictEqual((a.match(/<svg class="hak"/g) || []).length, 1);
  assert.strictEqual((b.match(/<svg class="hak"/g) || []).length, 2); assert.ok(!/<i><\/i>/.test(b));
  assert.strictEqual((c.match(/<svg class="hak"/g) || []).length, 0); assert.strictEqual((c.match(/<i><\/i>/g) || []).length, 2);
  assert.ok(a.includes('Annað: Eldvarnateppi í eldhúsi') && !/Annað: <span class="autt"/.test(a));
  assert.match(b, /Annað: <span class="autt"/, 'ekkert skráð → lína til að skrifa á');
  // ófyllt blað (samningur 3): nafn, kennitala og heimilisfang eru auðar línur, ekki orðið „undefined" né tóm kommusetning
  const h3 = G.prenta(3).html, t3 = an(h3);
  assert.ok((h3.match(/class="autt"/g) || []).length >= 6); assert.ok(!/undefined|null/.test(t3));
  assert.ok(t3.includes('Fyrir hönd Slökkvitæki ehf:') && t3.includes('Fyrir hönd fyrirtækis/húsfélags:'));
});

test('rauða afbrigðið: „Samþykki staðfest með tölvupósti" stendur hjá báðum aðilum, í rauðu, og aðeins þegar email_confirm er satt', async () => {
  const G = await gluggi(), h = G.prenta(2).html, t = an(h);
  assert.strictEqual((t.match(/Samþykki staðfest með tölvupósti/g) || []).length, 2);
  const un = h.slice(h.indexOf('<div class="un'));
  assert.strictEqual((un.match(/<span class="sc-ek">Samþykki staðfest með tölvupósti<\/span>/g) || []).length, 2);
  assert.ok(un.indexOf('sc-ek') < un.indexOf('Fyrir hönd Slökkvitæki ehf:') && un.lastIndexOf('sc-ek') > un.indexOf('Fyrir hönd Slökkvitæki ehf:') && un.lastIndexOf('sc-ek') < un.indexOf('Fyrir hönd fyrirtækis/húsfélags:'), 'ein lína hjá hvorum');
  assert.ok(t.includes('Fyrir hönd Slökkvitæki ehf: Anna Prófdóttir'), 'starfsmaðurinn stendur áfram');
  assert.match(h, /\.sc-ek\{[^}]*color:#c62828/, 'rauður litur');
  assert.ok(!G.prenta(1).html.includes('class="sc-ek"'));
});

test('varaleiðin: án sniðsins, með neyðarrofanum eða ef smiðurinn bregst opnast gamla blaðið og prentast', async () => {
  const gamalt = h => {
    assert.ok(h.includes('class="paper"') && !h.includes('class="sida"'), 'gamla útlitið');
    assert.ok(h.includes('<script>setTimeout(()=>window.print(),500);</script>'), 'gamla blaðið prentar sig sjálft');
    assert.ok(an(h).includes('Samningi þessum skal segja upp með minnst tveggja mánaða fyrirvara'));
  };
  const a = await gluggi({ an604: true }); gamalt(a.prenta(1).html); assert.strictEqual(a.vandamal.length, 0);
  const a2 = await gluggi({ an602: true }); gamalt(a2.prenta(1).html);
  const b = await gluggi({ stillingar: { skjalasnid: { gamalt: true } } }); gamalt(b.prenta(2).html); assert.strictEqual(b.vandamal.length, 0);
  assert.strictEqual((an(b.prenta(2).html).match(/Samþykki staðfest með tölvupósti/g) || []).length, 2, 'rauða afbrigðið er óbreytt á gamla blaðinu');
  const c = await gluggi(); c.window.Skjalasnid.sida = () => { throw new Error('prófvilla í sniði'); };
  const r = c.prenta(1); gamalt(r.html); assert.strictEqual(r.w.lokad, 1);
  assert.deepStrictEqual(c.vandamal, ['skjalasnid_smidi_brast: eldri þjónustusamningur 1: prófvilla í sniði']);
});

test('hegðunin í kring er óbreytt: viðvaranirnar tvær, kallararnir og gamli smiðurinn sem varaleið', async () => {
  const G = await gluggi();
  assert.strictEqual(G.SC._print(999), undefined); assert.deepStrictEqual(G.vidvaranir, ['Vistaðu fyrst']); assert.strictEqual(G.gluggar.length, 0, 'óvistaður samningur opnar engan glugga');
  const L = await gluggi({ enginnGluggi: true });
  assert.strictEqual(L.SC._print(1), undefined); assert.deepStrictEqual(L.vidvaranir, ['Leyfðu sprettiglugga til að prenta']);
  assert.match(s50, /onclick="ServiceContracts\._print\(\$\{id\}\)"/, 'hnappurinn „Prenta" í forminu kallar á sama fall');
  assert.match(s50, /if \(!id && !isLegacy && saved\) _print\(saved\.id\);/, 'nýr samningur prentast strax eftir vistun eins og áður');
  assert.match(s50, /window\.ServiceContracts = \{ load, _open, _save, _bill, _delete, _print, _search, _photoChosen, _logo, _toggleList \};/);
  assert.match(s50, /function gamlaPrentHtml\(c\) \{/, 'gamli smiðurinn stendur óbreyttur sem varaleið');
  assert.ok(s50.includes("<div class=\"brand\">🔥 ${COMPANY.nafn}</div>") && s50.includes('<script>setTimeout(()=>window.print(),500);<\\/script>'), 'gamla blaðið er orðrétt það sama');
});
