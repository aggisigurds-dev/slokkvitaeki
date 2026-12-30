// Skjalasniðmátin (94, buildSeedTemplates → prentun / buildFilledPdfBase64) í nýja skjalasniðinu (604) — 30.12.2026.
// Agnar: „fyndu kanski öll skjöl, skjalagerð í kerfinu og samræmdu útlitið á þeim öllum" · „megi bara keyra í gegn að setja þetta á allt".
// Keyrsla: node --test test/skjalasnid-snidmat.test.cjs. Öll nöfn, kennitölur, netföng og upphæðir eru tilbúin; ekkert fer á netið né í grunn.
//
// Það sem prófin verja:
//   1. ORÐIN eru þau sömu: hver textabútur gamla prentblaðsins stendur á því nýja, fyllt og autt. Það sem er umritað er talið upp (UMRITAD)
//      og það sem sniðið bætir við er talið upp (VIDBOT). Ekkert annað má hverfa og ekkert annað bætast við.
//   2. Reitirnir hegða sér eins og í fillTemplate: hakreitir (hakað / auður reitur), faldar raðir (augað), „Samþykki staðfest" hverfur þegar
//      undirskriftarmynd er valin, nafn starfsmanns hverfur með myndinni, ófylltur reitur er auður á prenti en ber [heiti] í forskoðun.
//   3. Sniðmát sem notandinn hefur vistað heldur ÖLLUM sínum orðum og fær haus, kort og letur sniðsins utan um.
//   4. Varaleiðin: án sniðsins, með neyðarrofanum eða ef smíðin/teikningin bregst fer gamla blaðið út og bresturinn er skráður.
//   5. buildFilledPdfBase64 skilar { filename, content } eins og áður (þrír kallarar: 199, 253, 265), nú úr Skjalasnid.pdf.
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
const s94 = les('js/patches/94-document-templates.js');

const NAFN = 'Dæmi & synir ehf.', KT = '000000-0000', HF = 'Prófgata 1, 000 Prófbær', STM = 'Anna Prófdóttir', DAGS = '30/12/2026';
// gerviundirskrift (1 × 1 díll): aðeins til að sjá að myndin rati á línuna
const MYND = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const SEX = ['seed_thjonustusamningur', 'seed_thjonustusamningur_brunakerfi', 'seed_uttektarskyrsla', 'seed_arsskodun_brunakerfa', 'seed_tilbod', 'seed_stadfesting'];

const GILDI = {
  seed_thjonustusamningur: { dagsetning: DAGS, vidskiptavinur_nafn: NAFN, kennitala: KT, heimilisfang: HF, netfang: 'profun@example.is', starfsmadur: STM,
    chk_slokkvitaeki: true, chk_reykskynjarar: true, chk_neydarlysing: true },
  seed_thjonustusamningur_brunakerfi: { dagsetning: DAGS, vidskiptavinur_nafn: NAFN, kennitala: KT, heimilisfang: HF, fnr: '000-0000' },
  seed_uttektarskyrsla: { vidskiptavinur_nafn: NAFN, kennitala: KT, heimilisfang: HF, manudur_ar: 'desember 2026', fj_lettvatn: '6', ok_lettvatn: '6', fj_duft2: '0', ok_duft2: '0',
    fj_duft6_12: '4', ok_duft6_12: '3', fj_co2_2: '2', ok_co2_2: '2', fj_co2_5: '0', ok_co2_5: '0', fj_slongur: '3', ok_slongur: '3', fj_teppi: '1', ok_teppi: '1', fj_reyk: '8', ok_reyk: '8',
    annad: 'Eitt dufttæki tekið á verkstæði til hleðslu.\nSkilað í næstu viku.', athugasemdir: 'Tæki í eldhúsi fært nær útgangi.', starfsmadur: STM },
  seed_arsskodun_brunakerfa: { dagsetning: DAGS, verkkaupi: NAFN, kennitala: KT, simi: '555 0000', tengilidur: 'Björn Prófsson', heimilisfang: 'Prófgata 1', postnr: '000', profunarsvid: 'Allt kerfið',
    tegund_kerfis: 'Rásakerfi', naesta_skodun: 'Desember 2027', chk_a1: true, chk_a2: true, chk_b7n: true, ath_b7: 'Segull á 2. hæð sleppir ekki', rafhl_dags: 'Merktar 03.2025',
    profun_af: STM, athugasemdir: 'Hurðasegull lagaður í næstu heimsókn.', starfsmadur: STM },
  seed_tilbod: { dagsetning: DAGS, tilbod_lysing: 'árlega þjónustu á slökkvibúnaði', vidskiptavinur_nafn: NAFN, heimilisfang_kommu: ', Prófgata 1', vara1: 'Árleg skoðun slökkvitækja', magn1: '12',
    verd1: '1.860', samtals1: '22.320', vara2: 'Hleðsla dufttækis 6 kg', magn2: '3', verd2: '6.900', samtals2: '20.700', heildarverd: '43.020', athugasemdir: 'Tilboðið gildir í 30 daga.' },
  seed_stadfesting: { dagsetning: DAGS, vidskiptavinur_nafn: NAFN, kennitala: KT, lysing: 'Árleg skoðun fór fram 02.12.2026.\nAllur búnaður í lagi.', frekari_upplysingar: 'Næsta skoðun í desember 2027.', starfsmadur: STM }
};

// Gluggi með því sem skráin þarf. o: an602 · an604 · stillingar (app_settings) · undirskriftir { nafn: mynd } · anPosts (CompanyReportEmail vantar)
function gluggi(o) {
  o = o || {};
  const hnutur = () => ({ style: {}, dataset: {}, appendChild() {}, setAttribute() {}, remove() {}, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], classList: { add() {}, remove() {}, contains: () => false } });
  const document = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], createElement: hnutur, addEventListener() {}, head: hnutur(), body: hnutur(), documentElement: hnutur() };
  const G = { vandamal: [], vidvaranir: [], gluggar: [], gamaltPdf: [], prentad: [], pdfad: [] };
  const ctx = { document, console: { log() {}, warn() {}, error() {} }, setTimeout: (f, ms) => (ms && ms > 1000 ? 0 : setTimeout(f, 0)), clearTimeout() {}, setInterval: () => 0, clearInterval() {}, Promise, Date, URL, Blob, atob, btoa };
  ctx.window = ctx; ctx.addEventListener = () => {}; ctx.location = { origin: 'https://example.is' };
  ctx.logProblem = (k, t) => G.vandamal.push(k + ': ' + t);
  ctx.AppSettings = { path: l => (o.stillingar || {})[l], save: async () => { throw new Error('prófið má ekki vista'); } };
  ctx.alert = t => G.vidvaranir.push(t);
  ctx.open = (slod, mark) => { const w = { slod, mark, skrifad: [], lokad: 0, document: { write(t) { w.skrifad.push(t); }, close() { w.lokad++; } }, focus() {}, print() {} }; G.gluggar.push(w); return w; };
  if (o.undirskriftir) ctx.UttektUndirritun = { mynd: n => o.undirskriftir[n] || '', listi: Object.keys(o.undirskriftir) };
  if (!o.anPosts) ctx.CompanyReportEmail = { htmlToPdfBase64: async (html, nafn) => { G.gamaltPdf.push({ html, nafn }); return 'R0FNQUxU'; } };
  vm.createContext(ctx);
  if (!o.an602) vm.runInContext(s602, ctx);
  if (!o.an604) vm.runInContext(s604, ctx);
  vm.runInContext(s94, ctx);
  // PDF-teikningin og prentunin þurfa raunverulegan vafra: hér eru þær hleraðar og skila því sem þær fengu (vélarprófið í alvöru vafra teiknar).
  if (ctx.Skjalasnid) {
    ctx.Skjalasnid.pdf = async html => { G.pdfad.push(html); if (o.pdfKastar) throw new Error(o.pdfKastar); return o.pdfTomt ? '' : 'TllUVA=='; };
    ctx.Skjalasnid.prenta = async html => { G.prentad.push(html); if (o.prentKastar) throw new Error(o.prentKastar); return true; };
  }
  G.window = ctx; G.DT = ctx.DocTemplates; G.snid = ctx.DocTemplates && ctx.DocTemplates._snid;
  return G;
}

const af = h => h.replace(/&nbsp;/g, ' ').replace(/\u00a0/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const hreinsa = h => h.replace(/<!--[\s\S]*?-->/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<title[\s\S]*?<\/title>/g, '');
const an = h => af(hreinsa(h).replace(/data:[^"')]+/g, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const butar = h => hreinsa(h).split(/<[^>]+>/).map(x => af(x).replace(/\s+/g, ' ').trim()).filter(Boolean);
const anPunkta = t => t.replace(/·/g, ' ').replace(/\s+/g, ' ').trim();

// ── Það sem er UMRITAÐ: gamall bútur → það sem stendur í staðinn (null = stendur ekki sem texti, skýringin fylgir) ──
//   ☐ / ☒           → teiknaður reitur / hak sniðsins (talið sér í prófunum)
//   „Nafn:"          → nafnið stendur feitletrað í aðilakortinu (og í samningstextanum), eins og á samþykktu prufusíðunni
//   merki með „:"    → fyrirsögn korts eða dálks án tvípunkts (Umsjón með, Annað, Athugasemdir, Fjöldi, Í lagi, Prófun …)
//   ein lína með „·" → sömu atriði hvert á sinni línu í aðilakortinu
const TVIPUNKTUR = ['Umsjón með:', 'Annað:', 'Athugasemdir:', 'Fjöldi:', 'Í lagi:', 'Frekari upplýsingar:', 'Verkkaupi:', 'Prófun:', 'Tegund kerfis:', 'Næsta skoðun:', 'Prófun framkvæmd af:'];
const UMRITAD = {
  seed_thjonustusamningur: { 'Nafn:': null },
  seed_thjonustusamningur_brunakerfi: { 'Nafn:': 'Nafn', 'Heimilisfang:': 'Heimilisfang', 'Fnr.:': 'Fnr.' },
  seed_uttektarskyrsla: { 'Helluhrauni 10, 220 Hafnarfjörður · Sími: 565 4080 · kt. 600508-0400': ['Helluhrauni 10, 220 Hafnarfjörður', 'Sími 565 4080', 'kt. 600508-0400'] },
  seed_arsskodun_brunakerfa: { 'Viðtökupróf / Árleg prófun · Brunaviðvörunarkerfi': ['Viðtökupróf / Árleg prófun', 'Brunaviðvörunarkerfi'] },
  seed_tilbod: {},
  seed_stadfesting: { 'Helluhrauni 10, 220 Hafnarfirði · sími 565-4080': ['Helluhrauni 10, 220 Hafnarfirði', 'sími 565-4080'] }
};
// Hvað á að standa á nýja skjalinu fyrir einn bút úr því gamla.
function vaent(id, butur) {
  if (butur === '☐' || butur === '☒') return [];
  const u = UMRITAD[id] || {};
  if (Object.prototype.hasOwnProperty.call(u, butur)) return u[butur] === null ? [] : [].concat(u[butur]);
  if (TVIPUNKTUR.includes(butur)) return [butur.slice(0, -1)];
  // úttektarskýrslan: „<búnaður>  Fjöldi:" var ein lína; nú er búnaðurinn í fyrsta dálki og „Fjöldi" í haus töflunnar
  if (id === 'seed_uttektarskyrsla' && butur.endsWith(' Fjöldi:')) return [butur.slice(0, -' Fjöldi:'.length), 'Fjöldi'];
  // staðfestingin: „F.h. Slökkvitæki ehf · <nafn>" → textinn undir línunni og nafnið feitletrað
  if (id === 'seed_stadfesting' && butur.startsWith('F.h. Slökkvitæki ehf ·')) return ['F.h. Slökkvitæki ehf'].concat(butur.slice('F.h. Slökkvitæki ehf ·'.length).trim() || []);
  return [butur];
}
// ── Það sem SNIÐIÐ bætir við (stóð ekki á gamla blaðinu): hausinn, yfirskriftir kortanna og aðilakort þjónustuaðilans, eins og á prufusíðunni ──
const VIDBOT_ALLS = ['Slökkvitæki ehf.', 'Þjónustuaðili', 'Viðskiptavinur', 'kt. 600508-0400', 'Helluhrauni 10, 220 Hafnarfjörður', 'Sími 565 4080'];
const VIDBOT = {
  seed_thjonustusamningur: ['Þjónustusamningur', ', kt.: ' + KT + ', ' + HF],   // viðskiptavinurinn stendur líka í samningstextanum (prufusíða 7a)
  seed_thjonustusamningur_brunakerfi: [],
  seed_uttektarskyrsla: ['Úttektarskýrsla', 'Búnaður', 'kt. ' + KT],
  seed_arsskodun_brunakerfa: ['Heimilisf.: Prófgata 1 Póstnr.: 000', '✕'],   // ✕ = hakað „Ólagi" (rautt merki í stað ☒, eins og á prufusíðunni)
  seed_tilbod: [],
  seed_stadfesting: []
};

test('sex innbyggðu sniðmátin, fyllt: hver bútur gamla prentblaðsins stendur á því nýja og ekkert bætist við nema það sem sniðið á', () => {
  const G = gluggi();
  assert.ok(G.snid, 'DocTemplates._snid vantar (prófkrókar nýja útlitsins)');
  for (const id of SEX) {
    const gamalt = G.snid.gamlaPrentHtml(id, GILDI[id]), nytt = G.snid.nyttSkjalHtml(id, GILDI[id], { forPrint: true });
    assert.match(nytt, /^<!DOCTYPE html><html lang="is">/, id + ': heilt skjal úr sniðinu');
    assert.ok(nytt.includes('<div class="sida"'), id + ': síða sniðsins');
    assert.ok(!/\{\{|undefined|\[object/.test(an(nytt)), id + ': enginn ófylltur staðgengill');
    const t = an(nytt), vantar = [];
    for (const b of butar(gamalt)) for (const v of vaent(id, b)) if (!t.includes(v)) vantar.push(b + ' → ' + v);
    assert.deepStrictEqual(vantar, [], id + ': þetta af gamla blaðinu vantar á það nýja');
    const g = anPunkta(an(gamalt)), leyft = VIDBOT_ALLS.concat(VIDBOT[id]), nyttEfni = [];
    for (const b of butar(nytt)) { const x = anPunkta(b); if (x && !g.includes(x) && !leyft.includes(b) && !leyft.includes(x)) nyttEfni.push(b); }
    assert.deepStrictEqual(nyttEfni, [], id + ': þetta stendur á nýja skjalinu en hvorki á því gamla né á lista sniðsins');
  }
});

test('sex innbyggðu sniðmátin, auð: heiti reitanna standa (eyðublaðið má fylla með penna), ekkert [heiti] á prenti og enginn texti hverfur', () => {
  const G = gluggi();
  for (const id of SEX) {
    const gamalt = G.snid.gamlaPrentHtml(id, {}), nytt = G.snid.nyttSkjalHtml(id, {}, { forPrint: true }), t = an(nytt), vantar = [];
    for (const b of butar(gamalt)) for (const v of vaent(id, b)) if (!t.includes(v)) vantar.push(b + ' → ' + v);
    assert.deepStrictEqual(vantar, [], id + ': þetta af auða blaðinu vantar');
    assert.ok(!/\[[^\]]+\]/.test(t), id + ': hjálpartextinn [heiti] fer aldrei á prent: ' + (t.match(/\[[^\]]+\]/) || [''])[0]);
    assert.ok(!nytt.includes('class="_dt-chk"'), id + ': enginn smellanlegur hakreitur á prenti');
  }
});

test('forskoðun: ófylltur reitur ber [heiti] eins og áður og hver hakreitur er smellanlegur með sama lykli', () => {
  const G = gluggi();
  for (const id of SEX) {
    const gamalt = G.snid.gamlaForskodun(id, {}), nytt = G.snid.nyttSkjalHtml(id, {}, { forPrint: false });
    const heiti = [...new Set((gamalt.match(/\[[^\]<]+\]/g) || []).map(af))];
    assert.ok(heiti.length > 0, id + ': gamla forskoðunin ber hjálpartexta');
    const t = an(nytt), vantar = heiti.filter(h => !t.includes(h));
    assert.deepStrictEqual(vantar, [], id + ': þessi [heiti] vantar í nýju forskoðunina');
    const lyklar = h => (h.match(/data-chk-field="[^"]+"/g) || []);
    assert.deepStrictEqual(lyklar(nytt), lyklar(gamalt), id + ': sömu hakreitir í sömu röð');
    for (const m of nytt.match(/<span class="_dt-chk"[^>]*>/g) || []) assert.match(m, /role="checkbox" aria-checked="(true|false)" tabindex="0"/, id + ': hakreitur ber hlutverk og stöðu');
  }
});

test('þjónustusamningur: hakað er hak sniðsins, óhakað auður reitur, og raðirnar sex sem augað felur birtast aðeins hakaðar eða opnaðar', () => {
  const G = gluggi(), id = 'seed_thjonustusamningur';
  const rod = h => { const m = h.match(/<div class="sn-hk">([\s\S]*?)<\/div><\/div>/); assert.ok(m, 'haklistinn fannst ekki'); return m[1].split('</div>').filter(Boolean).map(x => ({ hakad: /<svg class="hak"/.test(x), autt: /class="sn-bx"/.test(x), heiti: an(x) })); };
  const a = rod(G.snid.nyttSkjalHtml(id, GILDI[id], { forPrint: true }));
  assert.deepStrictEqual(a.map(x => x.heiti), ['Handslökkvitæki', 'Reykskynjarar', 'Brunaslöngur', 'Brunaviðvörunarkerfi', 'Slökkvikerfi', 'Neyðarlýsing'], 'eldri fimm sjást alltaf, Neyðarlýsing af því að hakað er við hana');
  assert.deepStrictEqual(a.map(x => x.hakad), [true, true, false, false, false, true]);
  assert.ok(a.every(x => x.hakad !== x.autt), 'hver röð ber annaðhvort hak eða auðan reit');
  const b = rod(G.snid.nyttSkjalHtml(id, Object.assign({}, GILDI[id], { syna_chk_udakerfi: true, syna_chk_brunaslongur: false }), { forPrint: true }));
  assert.deepStrictEqual(b.map(x => x.heiti), ['Handslökkvitæki', 'Reykskynjarar', 'Brunaviðvörunarkerfi', 'Slökkvikerfi', 'Úðakerfi', 'Neyðarlýsing'], 'augað opnar Úðakerfi og lokar Brunaslöngum');
  // sama röð og gamla blaðið prentar
  const gomul = butar(G.snid.gamlaPrentHtml(id, GILDI[id])); let i = -1;
  for (const x of a) { const j = gomul.indexOf(x.heiti); assert.ok(j > i, x.heiti + ' er á sama stað í lesröð'); i = j; }
});

test('þjónustusamningur: „Samþykki staðfest með tölvupósti" hjá okkur hverfur þegar undirskriftarmynd er valin, og nafnið stendur ekki aftan við myndina', () => {
  const id = 'seed_thjonustusamningur', telja = (h, s) => an(h).split(s).length - 1;
  const an_myndar = gluggi().snid.nyttSkjalHtml(id, GILDI[id], { forPrint: true });
  assert.strictEqual(telja(an_myndar, 'Samþykki staðfest með tölvupósti'), 2, 'báðir aðilar staðfesta með tölvupósti');
  assert.ok(an(an_myndar).includes('slokkvitaeki@brunaholf.is') && an(an_myndar).includes('profun@example.is') && an(an_myndar).includes(STM));
  assert.ok(!/<img[^>]+alt="Undirskrift"/.test(an_myndar));
  // nafn valið úr starfsmannalistanum og það á vistaða mynd
  const G = gluggi({ undirskriftir: { [STM]: MYND } }), gildi = Object.assign({}, GILDI[id], { sig_slokkvitaeki: STM });
  const med = G.snid.nyttSkjalHtml(id, gildi, { forPrint: true }), gamalt = G.snid.gamlaPrentHtml(id, gildi);
  assert.strictEqual(telja(gamalt, 'Samþykki staðfest með tölvupósti'), 1, 'gamla blaðið: aðeins viðskiptavinurinn');
  assert.strictEqual(telja(med, 'Samþykki staðfest með tölvupósti'), 1, 'nýja blaðið: aðeins viðskiptavinurinn');
  assert.ok(med.includes('<img src="' + MYND + '" alt="Undirskrift">'), 'myndin stendur á undirskriftarlínunni');
  assert.ok(!an(med).includes(STM) && !an(gamalt).includes(STM), 'nafn starfsmanns víkur fyrir myndinni, eins og áður');
  assert.ok(an(med).includes('profun@example.is'), 'netfang viðskiptavinar stendur áfram');
  // teiknuð undirskrift viðskiptavinar (data:image) fer á hans línu
  const teikn = G.snid.nyttSkjalHtml(id, Object.assign({}, GILDI[id], { sig_vidskiptavinur: MYND }), { forPrint: true });
  assert.strictEqual((teikn.match(/alt="Undirskrift"/g) || []).length, 1);
  assert.ok(teikn.indexOf('alt="Undirskrift"') > teikn.indexOf('Fyrir hönd Brunahólf'), 'myndin er á línu viðskiptavinarins, ekki okkar');
});

test('undirskrift án myndar: nafnið stendur feitletrað nema það standi þegar sem starfsmaður (sama regla og fillTemplate)', () => {
  const G = gluggi(), id = 'seed_thjonustusamningur', telja = (h, s) => an(h).split(s).length - 1;
  const annad = Object.assign({}, GILDI[id], { sig_slokkvitaeki: 'Björn Prófsson' });
  for (const [h, hvad] of [[G.snid.gamlaPrentHtml(id, annad), 'gamla'], [G.snid.nyttSkjalHtml(id, annad, { forPrint: true }), 'nýja']]) { assert.strictEqual(telja(h, 'Björn Prófsson'), 1, hvad); assert.strictEqual(telja(h, STM), 1, hvad); }
  const sama = Object.assign({}, GILDI[id], { sig_slokkvitaeki: STM });
  for (const [h, hvad] of [[G.snid.gamlaPrentHtml(id, sama), 'gamla'], [G.snid.nyttSkjalHtml(id, sama, { forPrint: true }), 'nýja']]) assert.strictEqual(telja(h, STM), 1, hvad + ': nafnið stendur einu sinni');
});

test('ársskoðun brunakerfa: 26 atriði í fjórum flokkum, hakað í lagi = hak, hakað ólagi = rautt merki, annað auðir reitir', () => {
  const G = gluggi(), id = 'seed_arsskodun_brunakerfa', h = G.snid.nyttSkjalHtml(id, GILDI[id], { forPrint: true });
  const tafla = h.match(/<table class="tf[^"]*sn-thett[^"]*">[\s\S]*?<\/table>/); assert.ok(tafla, 'gátlistinn er tafla sniðsins');
  const radir = tafla[0].split('<tr').slice(2);   // [0] = á undan töflu, [1] = hausinn
  assert.strictEqual(radir.filter(r => /^ class="fy"/.test(r)).length, 4, 'fjórir flokkar');
  const atridi = radir.filter(r => !/^ class="fy"/.test(r)); assert.strictEqual(atridi.length, 26);
  assert.strictEqual((tafla[0].match(/<svg class="hak"/g) || []).length, 2, 'a1 og a2 í lagi');
  assert.strictEqual((tafla[0].match(/class="ek"/g) || []).length, 1, 'b7 ólagi');
  assert.strictEqual((tafla[0].match(/class="sn-bx"/g) || []).length, 52 - 3, 'aðrir reitir auðir');
  const b7 = atridi.find(r => r.includes('Hurðaseglar')); assert.ok(b7.includes('class="ek"') && b7.includes('Segull á 2. hæð sleppir ekki'));
  assert.ok(atridi.find(r => r.includes('Rafhlöður (merking/dagsetning)')).includes('Merktar 03.2025'), 'dagsetning rafhlaðna stendur í athugasemdadálkinum eins og áður');
});

test('samningur um brunakerfisþjónustu: fastar línur undir undirskrift okkar eru lesnar úr sniðmátinu sjálfu, ekki skrifaðar aftur', () => {
  const G = gluggi(), id = 'seed_thjonustusamningur_brunakerfi', gamalt = G.snid.gamlaPrentHtml(id, GILDI[id]);
  const m = gamalt.match(/Fyrir hönd Slökkvitækja ehf:<\/div>\s*<div[^>]*>[^<]*<\/div>\s*<div[^>]*>([^<]+)<\/div>\s*<div[^>]*>([^<]+)<\/div>/);
  assert.ok(m, 'línurnar tvær fundust í gamla blaðinu');
  const t = an(G.snid.nyttSkjalHtml(id, GILDI[id], { forPrint: true }));
  assert.ok(t.includes(af(m[1]).trim()) && t.includes(af(m[2]).trim()), 'báðar línurnar standa á nýja blaðinu');
  const kodi = s94.slice(s94.indexOf('NÝJA ÚTLITIÐ'));
  assert.ok(kodi.length > 500 && !kodi.includes(af(m[1]).trim()), 'nýi kóðinn ber ekki nafnið sjálfur');
});

test('tilboð: fimm línur standa alltaf (líka auðar), tölurnar eru þær sem slegnar voru inn og heildarverðið stendur í samtölunni', () => {
  const G = gluggi(), id = 'seed_tilbod', h = G.snid.nyttSkjalHtml(id, GILDI[id], { forPrint: true });
  const tafla = h.match(/<table class="tf[^"]*">[\s\S]*?<\/table>/)[0];
  assert.strictEqual(tafla.split('<tr').length - 2, 5, 'fimm vörulínur');
  for (const tala of ['1.860', '22.320', '6.900', '20.700', '43.020', '12', '3']) assert.ok(an(h).includes(tala), tala);
  assert.match(h, /<div class="r alls"><span>Heildarverð m\/VSK<\/span><b>43\.020<\/b><\/div>/);
  assert.ok(an(h).includes('eftirfarandi tilboð í árlega þjónustu á slökkvibúnaði fyrir ' + NAFN + ' , Prófgata 1') || an(h).includes('fyrir ' + NAFN + ', Prófgata 1'), 'heimilisfangið fylgir nafninu eins og það var slegið inn');
});

test('tákn í innslætti eru varin: nafn með < og & kemst heilt á blaðið og brýtur ekki skjalið', () => {
  const G = gluggi(), illt = '<b>Dæmi</b> & "synir" <script>x</script>';
  for (const id of SEX) {
    const lykill = id === 'seed_arsskodun_brunakerfa' ? 'verkkaupi' : 'vidskiptavinur_nafn';
    const h = G.snid.nyttSkjalHtml(id, Object.assign({}, GILDI[id], { [lykill]: illt, athugasemdir: illt, lysing: illt }), { forPrint: true });
    assert.ok(h.includes('&lt;b&gt;Dæmi&lt;/b&gt; &amp; &quot;synir&quot; &lt;script&gt;x&lt;/script&gt;'), id);
    assert.ok(!h.includes('<script>x</script>'), id + ': engin skrifta úr innslætti');
  }
});

// ── Vistuð sniðmát notandans ──
const EIGID = { id: 'user_1_abc', name: 'Móttökukvittun', type: 'eigid', created_at: '2026-12-30T10:00:00Z',
  html: '<style>@media print { @page { size: A4; margin: 8mm 10mm } } .mk b{color:#123}</style>\n<div class="mk" style="font-family:Arial;max-width:780px;margin:0 auto;padding:24px;border:2px solid #0f172a">\n' +
    '  <div style="font-size:24px;font-weight:800">Móttökukvittun Dæmis</div>\n  <div><strong>Dagsetning:</strong> {{dagsetning}}</div>\n  <div>Móttekið frá <b>{{vidskiptavinur_nafn}}</b>: {{lysing}}</div>\n' +
    '  <div>{{chk_greitt}} Greitt á staðnum</div>\n  <div>{{sig_starfsmanns}}</div>\n  <div>F.h. Dæmis · {{starfsmadur}}</div>\n</div>' };

test('vistað sniðmát notandans: öll hans orð standa óbreytt og hausinn, kortið og letrið koma utan um', () => {
  const G = gluggi({ stillingar: { skjalasnidmat: [EIGID] } });
  const gildi = { dagsetning: DAGS, vidskiptavinur_nafn: NAFN, lysing: 'Þrjú slökkvitæki til hleðslu', chk_greitt: true, starfsmadur: STM, sig_starfsmanns: MYND };
  const gamalt = G.snid.gamlaPrentHtml(EIGID.id, gildi), nytt = G.snid.nyttSkjalHtml(EIGID.id, gildi, { forPrint: true });
  assert.match(nytt, /^<!DOCTYPE html><html lang="is">/); assert.match(nytt, /<title>Móttökukvittun<\/title>/);
  assert.ok(/<div class="sida sn-eig"/.test(nytt) && nytt.includes('<header>') && nytt.includes('<div class="kort"><div class="sn-eigid">'), 'haus og kort sniðsins');
  // efni notandans stendur orðrétt inni í kortinu (aðeins prentspássían hans víkur: síðan er nú síða sniðsins)
  const efni = gamalt.replace(/@page\s*\{[^}]*\}/g, '');
  assert.ok(nytt.includes('<div class="sn-eigid">' + efni + '</div>'), 'fyllta sniðmátið er óbreytt inni í kortinu');
  assert.ok(!/@page\s*\{\s*size:\s*A4;\s*margin:\s*8mm/.test(nytt), 'spássía notandans keppir ekki við síðu sniðsins');
  assert.ok(nytt.includes('☒') && nytt.includes('<img src="' + MYND + '" alt="undirritun"'), 'hakið og undirskriftin eins og fillTemplate skilar þeim');
  const t = an(nytt); for (const b of butar(gamalt)) assert.ok(t.includes(b), 'vantar: ' + b);
  // ekkert bætist við nema merki sniðsins í hausnum
  const g = an(gamalt); assert.deepStrictEqual(butar(nytt).filter(b => !g.includes(b)), ['Slökkvitæki ehf.']);
  // forskoðunin ber hjálpartexta og smellanlegan hakreit eins og áður
  const fs0 = G.snid.nyttSkjalHtml(EIGID.id, {}, { forPrint: false });
  assert.ok(fs0.includes('data-chk-field="chk_greitt"') && an(fs0).includes('['), 'forskoðun notandasniðmáts');
});

test('afrit af innbyggðu sniðmáti: óbreytt afrit fær smið fyrirmyndarinnar, breytt afrit heldur sínum orðum í kortinu', () => {
  const G0 = gluggi(), fyrirmynd = G0.DT.list().find(t => t.id === 'seed_stadfesting');
  const obreytt = { id: 'user_2_def', name: 'Almenn staðfesting (afrit)', type: 'stadfesting', cloned_from: 'seed_stadfesting', html: fyrirmynd.html };
  const breytt = { id: 'user_3_ghi', name: 'Staðfesting á hleðslu', type: 'stadfesting', cloned_from: 'seed_stadfesting', html: fyrirmynd.html.replace('hefur fengið þjónustu hjá Slökkvitæki ehf', 'hefur fengið hleðsluþjónustu hjá okkur') };
  const G = gluggi({ stillingar: { skjalasnidmat: [obreytt, breytt] } }), gildi = GILDI.seed_stadfesting;
  const a = G.snid.nyttSkjalHtml(obreytt.id, gildi, { forPrint: true });
  assert.ok(a.includes('<h1>Staðfesting</h1>') && !a.includes('class="sn-eigid"'), 'óbreytt afrit: sama skjal og innbyggða sniðmátið');
  assert.match(a, /<title>Almenn staðfesting \(afrit\)<\/title>/, 'heitið er afritsins');
  const b = G.snid.nyttSkjalHtml(breytt.id, gildi, { forPrint: true });
  assert.ok(b.includes('class="sn-eigid"') && an(b).includes('hefur fengið hleðsluþjónustu hjá okkur eins og lýst er hér að neðan:'), 'breytt afrit: orð notandans');
  assert.ok(!an(b).includes('hefur fengið þjónustu hjá Slökkvitæki ehf'));
});

test('skipaeyðublað Samgöngustofu er ekki í hópnum sex: það heldur gamla blaðinu óbreyttu', async () => {
  const G = gluggi(), id = 'seed_skipasamningur';
  assert.ok(G.DT.list().find(t => t.id === id), 'sniðmátið er til');
  assert.strictEqual(G.snid.nyttSkjalHtml(id, {}, { forPrint: true }), '');
  assert.strictEqual(await G.snid.prenta(id, { nafn_skips: 'Dæmi RE 000' }), 'gamalt');
  assert.strictEqual(G.prentad.length, 0); assert.strictEqual(G.gluggar.length, 1); assert.deepStrictEqual(G.vandamal, [], 'ekki skráð sem brestur');
  // afrit af opinbera eyðublaðinu heldur gamla blaðinu, hvort sem notandinn hefur breytt því eða ekki: það er enn sama eyðublaðið
  const skip = G.DT.list().find(t => t.id === id);
  const obreytt = { id: 'user_s1', name: 'Skipaskoðun (afrit)', type: 'skipaskodun', cloned_from: id, html: skip.html };
  const breytt = { id: 'user_s2', name: 'Skipaskoðun Dæmis', type: 'skipaskodun', cloned_from: id, html: skip.html.replace('</div>', ' (Dæmi)</div>') };
  const H = gluggi({ stillingar: { skjalasnidmat: [obreytt, breytt] } });
  assert.strictEqual(H.snid.nyttSkjalHtml(obreytt.id, {}, { forPrint: true }), '');
  assert.strictEqual(H.snid.nyttSkjalHtml(breytt.id, {}, { forPrint: true }), '');
  assert.strictEqual(H.snid.nyttSkjalHtml(breytt.id, {}, { forPrint: false }), '', 'forskoðunin líka');
});

test('úttektarskýrsla: „Í lagi" sem er önnur tala en fjöldinn er rauð, talan sjálf óbreytt; lína með fjöldann 0 er dauf', () => {
  const G = gluggi(), id = 'seed_uttektarskyrsla', h = G.snid.nyttSkjalHtml(id, GILDI[id], { forPrint: true });
  assert.ok(h.includes('<td class="c">4</td><td class="c"><span class="ek">3</span></td>'), 'duft 6-12 kg: 4 tæki, 3 í lagi');
  assert.strictEqual((h.match(/class="ek"/g) || []).length, 1, 'aðeins sú lína');
  assert.strictEqual((h.match(/<tr class="da">/g) || []).length, 2, 'duft 2 kg og Co2 5 kg');
  assert.ok(h.includes('<tr class="da"><td>Slökkvitæki duft 2 kg.</td><td class="c">0</td><td class="c">0</td></tr>'), 'núllið stendur eins og það var slegið inn');
  // texti í stað tölu breytir engu: hann stendur eins og hann var sleginn inn
  const t = G.snid.nyttSkjalHtml(id, Object.assign({}, GILDI[id], { ok_duft6_12: 'þrjú' }), { forPrint: true });
  assert.ok(t.includes('<td class="c">þrjú</td>') && !t.includes('class="ek"'));
});

// ── Prentun ──
test('prentun: nýja skjalið fer í prentun sniðsins (enginn sprettigluggi), með heiti sniðmátsins sem titil', async () => {
  const G = gluggi(), id = 'seed_tilbod';
  assert.strictEqual(await G.snid.prenta(id, GILDI[id]), 'nytt');
  assert.strictEqual(G.prentad.length, 1); assert.strictEqual(G.gluggar.length, 0);
  assert.match(G.prentad[0], /<title>Tilboð í þjónustu<\/title>/);
  assert.strictEqual(G.prentad[0], G.snid.nyttSkjalHtml(id, GILDI[id], { forPrint: true }), 'sama skjal og smiðurinn skilar');
});

test('prentun, varaleið í þremur tilvikum: sniðið vantar · neyðarrofinn á · prentun sniðsins kastar → gamli sprettiglugginn óbreyttur', async () => {
  const id = 'seed_thjonustusamningur', gildi = GILDI[id];
  const gamli = G => { assert.strictEqual(G.gluggar.length, 1); const w = G.gluggar[0]; assert.deepStrictEqual([w.slod, w.mark], ['', 'doc-print']); assert.strictEqual(w.lokad, 1);
    const h = w.skrifad.join(''); assert.ok(h.includes('<title>Samningur um slökkvitækjaþjónustu</title>') && h.includes(G.snid.gamlaPrentHtml(id, gildi)) && h.includes('window.print()'), 'gamla blaðið og sjálfvirka prentunin'); };
  for (const o of [{ an604: true }, { an602: true }, { stillingar: { skjalasnid: { gamalt: true } } }]) {
    const G = gluggi(o); assert.strictEqual(G.snid.nyttSkjalHtml(id, gildi, { forPrint: true }), '', JSON.stringify(o));
    assert.strictEqual(await G.snid.prenta(id, gildi), 'gamalt'); gamli(G); assert.strictEqual(G.prentad.length, 0); assert.deepStrictEqual(G.vandamal, [], 'óvirkt snið er ekki brestur');
  }
  const G = gluggi({ prentKastar: 'Efnið kemst ekki á blaðið: eitt kort er stærra en heil síða.' });
  assert.strictEqual(await G.snid.prenta(id, gildi), 'gamalt'); gamli(G); assert.strictEqual(G.prentad.length, 1);
  assert.deepStrictEqual(G.vandamal, ['skjalasnid_smidi_brast: Samningur um slökkvitækjaþjónustu: Efnið kemst ekki á blaðið: eitt kort er stærra en heil síða.']);
});

// ── PDF (buildFilledPdfBase64: 199 skjalaspjald, 253 Fyrri viðskipti, 265 Vistaðar skýrslur — allir senda { filename, content } sem viðhengi) ──
const VISTAD = [
  { id: 'filled_1', template_id: 'seed_uttektarskyrsla', template_name: 'Úttektarskýrsla (slökkvitæki + slöngur)', name: 'Úttekt: Dæmi / synir 12:2026?', customer: NAFN, kennitala: KT, values: GILDI.seed_uttektarskyrsla },
  { id: 'filled_2', template_id: 'user_1_abc', template_name: 'Móttökukvittun', name: '', values: { vidskiptavinur_nafn: NAFN } },
  { id: 'filled_3', template_id: 'horfid', name: 'Munaðarlaust' }
];

test('PDF: skilar { filename, content } úr Skjalasnid.pdf, með sama skráarheiti og áður, og þarf ekki gamla teiknarann', async () => {
  for (const anPosts of [false, true]) {
    const G = gluggi({ stillingar: { skjalasnidmat: [EIGID], skjalasnidmat_filled: VISTAD }, anPosts });
    const r = await G.DT.buildFilledPdfBase64('filled_1');
    assert.deepStrictEqual(JSON.parse(JSON.stringify(r)), { filename: 'Úttekt_ Dæmi _ synir 12_2026_.pdf', content: 'TllUVA==' }, 'sama lögun og áður');
    assert.strictEqual(G.pdfad.length, 1); assert.strictEqual(G.gamaltPdf.length, 0);
    assert.strictEqual(G.pdfad[0], G.snid.nyttSkjalHtml('seed_uttektarskyrsla', GILDI.seed_uttektarskyrsla, { forPrint: true }), 'sama skjal og prentað er');
    const e = await G.DT.buildFilledPdfBase64('filled_2');
    assert.strictEqual(e.filename, 'Móttökukvittun.pdf'); assert.strictEqual(e.content, 'TllUVA=='); assert.ok(G.pdfad[1].includes('class="sn-eigid"'), 'vistað sniðmát notandans fer líka í sniðið');
    assert.strictEqual(await G.DT.buildFilledPdfBase64('finnst-ekki'), null); assert.strictEqual(await G.DT.buildFilledPdfBase64('filled_3'), null, 'sniðmátið horfið: null eins og áður');
    assert.deepStrictEqual(G.vandamal, []);
  }
});

test('PDF, varaleið í þremur tilvikum: sniðið vantar · neyðarrofinn á · teikningin kastar eða kemur tóm → gamla PDF-ið og bresturinn skráður', async () => {
  const st = { skjalasnidmat_filled: VISTAD }, gamaltHtml = G => G.snid.gamlaPrentHtml('seed_uttektarskyrsla', GILDI.seed_uttektarskyrsla);
  for (const o of [{ an604: true }, { an602: true }, { stillingar: Object.assign({ skjalasnid: { gamalt: true } }, st) }]) {
    const G = gluggi(Object.assign({ stillingar: st }, o)), r = await G.DT.buildFilledPdfBase64('filled_1');
    assert.deepStrictEqual(JSON.parse(JSON.stringify(r)), { filename: 'Úttekt_ Dæmi _ synir 12_2026_.pdf', content: 'R0FNQUxU' }, JSON.stringify(Object.keys(o)));
    assert.strictEqual(G.gamaltPdf.length, 1); assert.strictEqual(G.gamaltPdf[0].html, gamaltHtml(G)); assert.strictEqual(G.gamaltPdf[0].nafn, r.filename);
    assert.strictEqual(G.pdfad.length, 0); assert.deepStrictEqual(G.vandamal, [], 'óvirkt snið er ekki brestur');
  }
  const langt = 'Skjalið teiknaðist autt. ' + 'x'.repeat(300);
  for (const o of [{ pdfKastar: langt }, { pdfTomt: true }]) {
    const G = gluggi(Object.assign({ stillingar: st }, o)), r = await G.DT.buildFilledPdfBase64('filled_1');
    assert.strictEqual(r.content, 'R0FNQUxU', 'gamla PDF-ið tekur við'); assert.strictEqual(r.filename, 'Úttekt_ Dæmi _ synir 12_2026_.pdf');
    assert.strictEqual(G.pdfad.length, 1); assert.strictEqual(G.gamaltPdf.length, 1); assert.strictEqual(G.vandamal.length, 1);
    assert.match(G.vandamal[0], /^skjalasnid_pdf_brast: Úttektarskýrsla \(slökkvitæki \+ slöngur\) filled_1: /);
    assert.ok(G.vandamal[0].length <= 'skjalasnid_pdf_brast: Úttektarskýrsla (slökkvitæki + slöngur) filled_1: '.length + 160, 'villan er stytt í 160 stafi');
  }
  // hvorki sniðið né gamli teiknarinn: null eins og áður (kallararnir þrír segja þá „Gat ekki teiknað PDF")
  assert.strictEqual(await gluggi({ stillingar: st, an604: true, anPosts: true }).DT.buildFilledPdfBase64('filled_1'), null);
  const G = gluggi({ stillingar: st, pdfKastar: 'x', anPosts: true }); assert.strictEqual(await G.DT.buildFilledPdfBase64('filled_1'), null); assert.strictEqual(G.vandamal.length, 1);
});

test('gamla leiðin stendur óhreyfð og nýi kóðinn fylgir húsreglum sniðsins', () => {
  const G = gluggi({ an604: true });
  assert.deepStrictEqual(Array.from(G.DT.list().map(t => t.id)), ['seed_thjonustusamningur', 'seed_thjonustusamningur_brunakerfi', 'seed_uttektarskyrsla', 'seed_arsskodun_brunakerfa', 'seed_tilbod', 'seed_skipasamningur', 'seed_stadfesting'], 'sjö innbyggð sniðmát, óbreytt röð');
  const a = G.snid.gamlaPrentHtml('seed_thjonustusamningur', GILDI.seed_thjonustusamningur);
  assert.ok(a.includes('☒') && a.includes('Samningur um slökkvitækjaþjónustu') && a.includes('data-dt-row="chk_slokkvitaeki"') && !a.includes('class="sida"'), 'gamla blaðið er gamla blaðið');
  for (const fall of ['open', 'openForCompany', 'openFilled', 'buildFilledPdfBase64', 'listFilled', 'edit', 'cloneSeed', 'list', 'refresh', 'isHidden', 'setHidden']) assert.strictEqual(typeof G.DT[fall], 'function', fall);
  const nyr = s94.slice(s94.indexOf('NÝJA ÚTLITIÐ'), s94.indexOf('LOK NÝJA ÚTLITSINS'));
  assert.ok(nyr.length > 2000, 'nýi kaflinn er afmarkaður');
  assert.ok(!nyr.includes('toLocaleString'), 'toLocaleString er bannað í skjölum');
  assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(nyr), 'engin tákn (emoji) í nýjum skjalatexta');
});
