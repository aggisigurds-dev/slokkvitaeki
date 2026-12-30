// Verkferill (504) í útliti Skjalasniðsins (604) — 30.12.2026. Agnar: útlitið á að fara á ÖLL skjöl í kerfinu.
// Keyrsla: node --test test/skjalasnid-verkferill.test.cjs. Öll nöfn, kennitölur, netföng og tölur hér eru tilbúin; ekkert fer á netið né í grunn.
//
// Það sem prófin verja:
//   1. EFNIÐ er óbreytt: nýja skjalið ber hvert orð og hverja tölu úr texta verkferilsins, í sömu röð, og sömu skilyrði gilda
//      (tölusett lína með „Heiti: lýsing“ er liður, annað er málsgrein, númer byrja aftur á 1 í nýjum lista).
//   2. Skilagildin halda sér: html(skjal) skilar heilu HTML-skjali (printDoc í 201 tekur við því) og textiHtml er STAFRÉTT það sama og áður,
//      því þjónustusamningurinn (201 snVerkRadir) les það staf fyrir staf.
//   3. Varaleiðin: án sniðsins, með neyðarrofanum eða þegar smíðin bregst kemur gamla skjalið óbreytt. Prentun stoppar aldrei.
//   4. Langur texti stendur í töflulínum beint undir kortinu, svo sniðið geti skipt honum á síðumörkum.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROT = path.join(__dirname, '..');
const les = p => fs.readFileSync(path.join(ROT, p), 'utf8');
const s602 = les('js/patches/602-brunavarnasamningur.js'), s604 = les('js/patches/604-skjalasnid.js');
const s201 = les('js/patches/201-tilbod-hub.js'), s504 = les('js/patches/504-verkferlar.js');

const BRAND = { company_name: 'Slökkvitæki ehf', kennitala: '600508-0400', address1: 'Helluhrauni 10', address2: '220 Hafnarfirði', phone: '565-4080', email: 'profun@example.is', logo_url: '/img/logo.png' };

// Gluggi með því sem skrárnar þurfa við hleðslu. o.an604 / o.an602: sniðið vantar · o.an201: skelin vantar · o.stillingar: app_settings.
function gluggi(o) {
  o = o || {};
  const hnutur = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, remove() {}, contains: () => false }, appendChild() {}, setAttribute() {}, remove() {}, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] });
  const document = Object.assign(hnutur(), { getElementById: () => null, createElement: hnutur, head: hnutur(), documentElement: hnutur(), body: hnutur(), title: '' });
  const vandamal = [], stillingar = Object.assign({ branding: BRAND }, o.stillingar || {});
  const window = { addEventListener() {}, location: { origin: 'https://example.is', pathname: '/', search: '', hash: '' }, logProblem: (k, t) => vandamal.push(k + ': ' + t),
    AppSettings: { path: l => stillingar[l] } };
  const ctx = Object.assign(window, { window, document, console: { log() {}, warn() {}, error() {} }, setTimeout: () => 0, clearTimeout() {}, Promise, Date, URL, Blob, atob, btoa, location: window.location, navigator: {},
    MutationObserver: class { observe() {} disconnect() {} }, fetch: async () => { throw new Error('ekkert net í prófi'); } });
  vm.createContext(ctx);
  if (!o.an201) vm.runInContext(s201, ctx);
  if (!o.an602) vm.runInContext(s602, ctx);
  if (!o.an604) vm.runInContext(s604, ctx);
  vm.runInContext(s504, ctx);
  return { window, vandamal };
}
const GAMALT = { stillingar: { skjalasnid: { gamalt: true } } };
// sýnilegur texti skjalsins: stílar, skriftur og myndgögn tekin burt
const an = h => h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/data:[^"')]+/g, '').replace(/<[^>]+>/g, ' ')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
const kronur = h => (an(h).match(/\d[\d.]* kr/g) || []).sort();
const erNytt = h => /^<!DOCTYPE html><html lang="is">/.test(h) && h.includes('class="sida"') && /<script>[\s\S]*snida[\s\S]*<\/script><\/body><\/html>$/.test(h);
const erGamalt = h => h.includes('class="sheet"') && !h.includes('class="sida"');
// meginmál nýja skjalsins (á milli <main> og </main>)
const meginmal = h => h.slice(h.indexOf('<main>') + 6, h.indexOf('</main>'));

const G = gluggi(), V = G.window.Verkferlar;

// Tilbúið skjal sem reynir á hvert skilyrði: inngangur, liðir með og án heitis, nýr listi sem byrjar aftur á 1, málsgreinar með og án heitis.
const SKJAL = { id: 'profun', nafn: 'Prófunarkerfi', titill: 'Verkferill – Árleg skoðun prófunarkerfa', texti: [
  'Við árlega skoðun eru eftirfarandi verkþættir framkvæmdir:', '',
  '1. Sjónskoðun: Ástand búnaðar er yfirfarið.', '2. Virkniprófun: Virkni búnaðar er prófuð.', '3) Skráning frávika: Öll frávik eru skráð.', '',
  'Að auki, eftir því sem við á:',
  '1. Mæling: Spenna er mæld <tvisvar> & skráð.', '2. Hreinsað er ryk af skynjurum.', '',
  'Skoðun fer fram með hliðsjón af gildandi reglugerð.', 'Verð utan tilboðs: Tímavinna er 10.000 kr. + vsk. (12.400 kr. með vsk.) á klukkustund.', 'Athugið: Varahlutir eru ekki innifaldir.'].join('\n') };

test('verkferill (504): stofnskjölin tvö koma í nýja útlitinu með hverju orði textans, í sömu röð', () => {
  for (const id of ['neydarljos', 'brunakerfi']) {
    const d = V.get(id), h = V.html(d), g = gluggi(GAMALT).window.Verkferlar.html(d);
    assert.ok(erNytt(h), id + ': nýtt skjal'); assert.ok(erGamalt(g), id + ': gamla skjalið með neyðarrofanum');
    assert.ok(h.includes('<title>' + d.titill + '</title>'), 'titill skjalsins (skráarnafn við prentun) er sá sami og í gamla skjalinu');
    assert.ok(g.includes('<title>' + d.titill + '</title>'));
    assert.ok(h.includes('<div class="eb">Verkferill</div><h1>' + d.titill.replace('Verkferill – ', '') + '</h1>'), 'yfirskrift og heiti');
    const t = an(meginmal(h)), tg = an(g);
    let fra = 0;
    d.texti.split('\n').filter(l => l.trim()).forEach(l => {
      // tölusettur liður: númerið stendur í merkinu, heitið í fyrirsögn kortsins og lýsingin undir
      const m = /^(\d+)[.)]\s+([^:]{2,34}):\s+(.+)$/.exec(l), bitar = m ? [m[1], m[2], m[3]] : [l];
      bitar.forEach(b => { const i = t.indexOf(b, fra); assert.ok(i >= 0, id + ': vantar eða í rangri röð: ' + b); fra = i + b.length; });
      (m ? [m[2] + ':', m[3]] : [l]).forEach(b => assert.ok(tg.includes(b), id + ': gamla skjalið ber sama texta: ' + b));
    });
    assert.deepStrictEqual(kronur(h), kronur(g), id + ': nákvæmlega sömu upphæðir og í gamla skjalinu');
    assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(an(h)), 'engin tákn (emoji) í nýja skjalinu');
  }
  const h = V.html(V.get('brunakerfi'));
  assert.strictEqual((h.match(/<div class="kh"><i>\d+<\/i> <h2>/g) || []).length, 8, 'átta tölusettir liðir, hver í sínu korti');
  assert.ok(h.includes('<div class="kh"><i>7</i> <h2>Úrbætur og viðgerðir</h2></div>'));
  assert.ok(h.includes('<b>Verð utan tilboðs:</b> Tímavinna er 14.500 kr. + vsk. (17.980 kr. með vsk.) á klukkustund.'));
});

test('verkferill (504): sömu skilyrði og í gamla skjalinu ráða því hvað er liður, hvað er málsgrein og hvaða númer liður ber', () => {
  const h = V.html(SKJAL), m = meginmal(h);
  // „N. Heiti: lýsing“ → tölusett kort; númerið er sæti liðarins í listanum, eins og <ol> gamla skjalsins telur
  assert.ok(m.includes('<div class="kort"><div class="kh"><i>1</i> <h2>Sjónskoðun</h2></div><table class="tf vf-tx"><tbody><tr><td>Ástand búnaðar er yfirfarið.</td></tr></tbody></table></div>'));
  assert.ok(m.includes('<i>3</i> <h2>Skráning frávika</h2>'), 'svigi á eftir númeri telst líka liður');
  assert.ok(m.includes('<i>1</i> <h2>Mæling</h2></div><table class="tf vf-tx"><tbody><tr><td>Spenna er mæld &lt;tvisvar&gt; &amp; skráð.</td></tr>'), 'nýr listi byrjar aftur á 1 og textinn er alltaf öruggur');
  // tölusettur liður án heitis er textalína með númerinu fremst
  assert.ok(m.includes('<div class="kort"><table class="tf vf-tx"><tbody><tr><td><b>2.</b> Hreinsað er ryk af skynjurum.</td></tr></tbody></table></div>'), 'og stendur í eigin korti, aðskilin frá málsgreinunum á eftir');
  // málsgreinar: „Heiti: texti“ ber feitletrað heiti, aðrar standa óbreyttar; samliggjandi málsgreinar deila korti
  assert.ok(m.startsWith('<div class="kort"><table class="tf vf-tx vf-vs"><tbody><tr><td>Við árlega skoðun eru eftirfarandi verkþættir framkvæmdir:</td></tr></tbody></table></div>'), 'inngangurinn stendur fremstur í korti án hauss');
  assert.ok(m.includes('<tr><td>Skoðun fer fram með hliðsjón af gildandi reglugerð.</td></tr><tr><td><b>Verð utan tilboðs:</b> Tímavinna er 10.000 kr. + vsk. (12.400 kr. með vsk.) á klukkustund.</td></tr><tr><td><b>Athugið:</b> Varahlutir eru ekki innifaldir.</td></tr>'));
  assert.ok(!/style="/.test(m), 'innfelldir stílar gamla skjalsins fylgja ekki');
  // sami sýnilegi texti og textiHtml gefur gamla skjalinu: númerin teiknaði <ol> sjálft, og tvípunkturinn á eftir heiti liðar er nú skilin milli fyrirsagnar og texta
  const ber = s => an(s).replace(/[\s:]/g, '');
  assert.strictEqual(ber(m.replace(/<div class="at">[\s\S]*$/, '').replace(/<i>\d+<\/i>/g, '').replace(/<b>\d+\.<\/b>/g, '')), ber(V.textiHtml(SKJAL.texti)), 'ekkert orð bætist við og ekkert fellur út');
});

test('verkferill (504): heiti skjalsins, þegar titil vantar og þegar hann byrjar ekki á „Verkferill“', () => {
  const h1 = h => /<h1>([^<]*)<\/h1>/.exec(h)[1], titill = h => /<title>([^<]*)<\/title>/.exec(h)[1];
  let h = V.html({ id: 'a', titill: 'Leiðbeiningar um <prófun>', nafn: 'Annað', texti: 'Texti.' });
  assert.strictEqual(h1(h), 'Leiðbeiningar um &lt;prófun&gt;'); assert.strictEqual(titill(h), 'Leiðbeiningar um -prófun-', 'skráarnafnið er hreinsað eins og áður (skjalNafn í 201)');
  h = V.html({ id: 'b', titill: '', nafn: 'Slökkvikerfi', texti: 'Texti.' });
  assert.strictEqual(h1(h), 'Slökkvikerfi', 'án titils ræður nafnið'); assert.strictEqual(titill(h), 'Slökkvikerfi');
  h = V.html({ id: 'c', texti: '' });
  assert.strictEqual(h1(h), 'Verkferill', 'án titils og nafns stendur „Verkferill“'); assert.ok(erNytt(h), 'tómt skjal er líka heilt skjal');
  assert.ok(!meginmal(h).includes('class="kort"'), 'enginn texti, ekkert kort');
  h = V.html({ id: 'd', titill: 'verkferill - Úðakerfi', texti: 'Texti.' });
  assert.strictEqual(h1(h), 'Úðakerfi', 'forskeytið stendur í yfirskriftinni og er ekki endurtekið í heitinu'); assert.strictEqual(titill(h), 'verkferill - Úðakerfi');
  h = V.html({ id: 'e', titill: 'Verkferill', texti: 'Texti.' });
  assert.strictEqual(h1(h), 'Verkferill');
});

test('verkferill (504): fyrirtækið stendur neðst, aðeins reitir sem eru fylltir í stillingum (branding), eins og í gömlu skelinni', () => {
  const h = V.html(SKJAL);
  assert.ok(h.includes('<div class="at">Slökkvitæki ehf · kt. 600508-0400 · Helluhrauni 10, 220 Hafnarfirði · Sími 565-4080 · profun@example.is</div></main>'), 'neðanmálslínan stendur síðust');
  const g = gluggi(GAMALT).window.Verkferlar.html(SKJAL);
  for (const x of ['Helluhrauni 10, 220 Hafnarfirði', 'Sími 565-4080', 'profun@example.is', 'kt. 600508-0400']) assert.ok(an(g).includes(x), 'gamla skjalið ber sama reit: ' + x);
  const b = gluggi({ stillingar: { branding: { company_name: 'Slökkvitæki ehf', phone: '565-4080' } } }).window.Verkferlar.html(SKJAL);
  assert.ok(b.includes('<div class="at">Slökkvitæki ehf · Sími 565-4080</div>'), 'engin kennitala, ekkert heimilisfang og ekkert netfang');
  // dagsetning: gamla skjalið ber enga, og það nýja ekki heldur (pillan sýnir þá aðeins síðutal þegar síðurnar eru fleiri en ein)
  assert.ok(h.includes('<div class="pi" data-d=""></div>'));
});

test('verkferill (504): langur texti stendur í töflulínum beint undir kortinu svo sniðið geti skipt honum á síðumörkum', () => {
  const setning = 'Þetta er löng setning um skoðun og prófun búnaðar sem endurtekur sig. ';
  const langt = { id: 'langt', titill: 'Verkferill – Langur', texti: ['Inngangur.', ''].concat(Array.from({ length: 60 }, (_, i) => (i + 1) + '. Liður ' + (i + 1) + ': ' + setning.repeat(3).trim()))
    .concat(['', setning.repeat(40).trim(), 'Athugið: ' + setning.repeat(30).trim()]).join('\n') };
  const h = V.html(langt), m = meginmal(h);
  assert.strictEqual((m.match(/<div class="kort">/g) || []).length, 62, 'inngangur, 60 liðir og lokakort');
  assert.strictEqual((m.match(/<div class="kort">(?:<div class="kh">[\s\S]*?<\/div>)?<table class="tf vf-tx/g) || []).length, 62, 'taflan stendur beint undir hverju korti');
  assert.ok(m.includes('<i>60</i> <h2>Liður 60</h2>'));
  // lína lengri en um þriðjungur síðu er brotin á setningaskilum: sömu stafir í sömu röð, í fleiri línum
  const lok = m.slice(m.lastIndexOf('<div class="kort">'), m.indexOf('<div class="at">')), radir = lok.match(/<tr(?: class="vf-fr")?><td>[\s\S]*?<\/td><\/tr>/g);
  assert.ok(radir.length >= 4, 'tvær langar málsgreinar verða að minnsta kosti fjórar línur: ' + radir.length);
  radir.forEach(r => assert.ok(an(r).length <= 1420, 'engin lína lengri en 1.400 stafir'));
  assert.strictEqual(an(lok).replace(/\s/g, ''), (setning.repeat(40) + 'Athugið: ' + setning.repeat(30)).replace(/\s/g, ''), 'sömu stafir í sömu röð');
  assert.strictEqual((lok.match(/<b>Athugið:<\/b>/g) || []).length, 1, 'heitið stendur einu sinni, fremst í fyrstu línu málsgreinarinnar');
});

test('verkferill (504): varaleiðin — án sniðsins, með neyðarrofanum og þegar smíðin bregst kemur gamla skjalið stafrétt', () => {
  // gamla skjalið eins og það hefur alltaf verið smíðað: skelin í 201 utan um titil og textiHtml
  const vf = G.window.TilbodHub.vf;
  const gamalt = d => vf.docShell('Verkferill', '', '', '<div style="font-size:19px;font-weight:800;margin:2px 0 14px;color:#0f172a">' + d.titill.replace(/&/g, '&amp;') + '</div>' + V.textiHtml(d.texti), vf.skjalNafn([d.titill]), '');
  const vaent = gamalt(SKJAL);
  assert.ok(erGamalt(vaent));
  for (const [heiti, o] of [['604 vantar', { an604: true }], ['602 vantar', { an602: true }], ['neyðarrofinn', GAMALT]]) {
    const g = gluggi(o);
    assert.strictEqual(g.window.Verkferlar.html(SKJAL), vaent, heiti + ': gamla skjalið óbreytt');
    assert.deepStrictEqual(g.vandamal, [], heiti + ': engin villa skráð, þetta er valin leið');
  }
  const g = gluggi();
  g.window.Skjalasnid.sida = () => { throw new Error('prófunarvilla í smíðinni'); };
  assert.strictEqual(g.window.Verkferlar.html(SKJAL), vaent, 'smíðin bregst: gamla skjalið tekur við');
  assert.deepStrictEqual(g.vandamal, ['skjalasnid_smidi_brast: verkferill profun: prófunarvilla í smíðinni']);
  // án skeljarinnar (201 ekki hlaðið) og án sniðsins: bera skjalið sem alltaf hefur verið
  const ber = gluggi({ an201: true, an604: true }).window.Verkferlar.html(SKJAL);
  assert.ok(ber.startsWith('<!DOCTYPE html><html lang="is"><head><meta charset="utf-8"><title>Verkferill – Árleg skoðun prófunarkerfa</title></head><body style="font-family:Arial,sans-serif;max-width:760px;margin:24px auto;padding:0 16px">'));
  assert.ok(ber.includes(V.textiHtml(SKJAL.texti)));
  // án skeljarinnar en með sniðinu: nýja skjalið, án fyrirtækjalínunnar (hún kemur úr stillingum skeljarinnar)
  const an201 = gluggi({ an201: true }).window.Verkferlar.html(SKJAL);
  assert.ok(erNytt(an201)); assert.ok(!an201.includes('class="at"')); assert.ok(an201.includes('<title>Verkferill – Árleg skoðun prófunarkerfa</title>'));
});

test('verkferill (504): textiHtml er stafrétt það sama og áður (þjónustusamningurinn í 201 les það staf fyrir staf)', () => {
  assert.strictEqual(V.textiHtml('Inngangur.\n\n1. Sjónskoðun: Ástand er yfirfarið.\n2) Án heitis <b>\n\nVerð: 10.000 kr. & vsk.'),
    '<div style="font-size:12.5px;line-height:1.6;color:#0f172a"><p style="margin:0 0 9px">Inngangur.</p>' +
    '<ol style="margin:0 0 10px;padding-left:22px"><li style="margin-bottom:5px"><b>Sjónskoðun:</b> Ástand er yfirfarið.</li><li style="margin-bottom:5px">Án heitis &lt;b&gt;</li></ol>' +
    '<p style="margin:0 0 9px"><b>Verð:</b> 10.000 kr. &amp; vsk.</p></div>');
  assert.strictEqual(V.textiHtml(''), '<div style="font-size:12.5px;line-height:1.6;color:#0f172a"></div>');
  // og samningurinn í 201 tekur enn við því: verkþættirnir standa í samningnum
  const samn = G.window.TilbodHub.htmlFor('samningur', { id: 'A1', type: 'samningur', date: '2026-12-30', customer: { nafn: 'Dæmi ehf.', kennitala: '000000-0000' }, thjonusta: 'Árleg skoðun', verd: 1000, verk: SKJAL.texti, skilmalar: 'Skilmáli.' });
  assert.ok(samn.includes('<b>Sjónskoðun:</b> Ástand búnaðar er yfirfarið.'), 'samningurinn ber verkþættina');
  assert.deepStrictEqual(G.vandamal, [], 'og engin villa skráðist við smíðina');
});

test('verkferill (504): prentun fer um forskoðun skeljarinnar (printDoc í 201) með nýja skjalinu; án sniðsins með því gamla', () => {
  const prentad = [], g = gluggi();
  g.window.TilbodHub.vf.printDoc = h => prentad.push(h);
  assert.strictEqual(g.window.Verkferlar.prenta('brunakerfi'), undefined, 'skilagildið er óbreytt');
  assert.strictEqual(prentad.length, 1); assert.ok(erNytt(prentad[0])); assert.ok(prentad[0].includes('<h1>Árleg skoðun og þjónusta brunaviðvörunarkerfa</h1>'));
  const g2 = gluggi(GAMALT); g2.window.TilbodHub.vf.printDoc = h => prentad.push(h);
  g2.window.Verkferlar.prenta('brunakerfi');
  assert.strictEqual(prentad.length, 2); assert.ok(erGamalt(prentad[1]));
  g.window.Verkferlar.prenta('er-ekki-til');
  assert.strictEqual(prentad.length, 2, 'skjal sem er ekki til prentast ekki');
});

test('verkferill (504): án skeljarinnar prentar sniðið sjálft; bregðist það opnast gamli prentglugginn með gamla skjalinu', async () => {
  const gluggar = [];
  const opna = g => { g.window.open = () => { const w = { skrifad: '', document: { write(t) { w.skrifad += t; }, close() {} } }; gluggar.push(w); return w; }; };
  // sniðið prentar
  let g = gluggi({ an201: true }); opna(g);
  const sent = []; g.window.Skjalasnid.prenta = async h => { sent.push(h); return true; };
  g.window.Verkferlar.prenta('brunakerfi'); await new Promise(r => setImmediate(r));
  assert.strictEqual(sent.length, 1); assert.ok(erNytt(sent[0])); assert.strictEqual(gluggar.length, 0, 'enginn gamall gluggi þegar sniðið prentar');
  // sniðið bregst: gamla leiðin óbreytt, villan skráð
  g = gluggi({ an201: true }); opna(g);
  g.window.Skjalasnid.prenta = async () => { throw new Error('Skjalið hlóðst ekki.'); };
  g.window.Verkferlar.prenta('brunakerfi'); await new Promise(r => setImmediate(r));
  assert.strictEqual(gluggar.length, 1);
  assert.ok(gluggar[0].skrifad.startsWith('<!DOCTYPE html><html lang="is"><head><meta charset="utf-8"><title>Verkferill – Árleg skoðun og þjónusta brunaviðvörunarkerfa</title></head><body style='), 'gamla bera skjalið');
  assert.deepStrictEqual(g.vandamal, ['skjalasnid_smidi_brast: verkferill brunakerfi: Skjalið hlóðst ekki.']);
  // ekkert snið: gamli glugginn eins og áður
  g = gluggi({ an201: true, an604: true }); opna(g);
  g.window.Verkferlar.prenta('neydarljos');
  assert.strictEqual(gluggar.length, 2); assert.ok(gluggar[1].skrifad.includes('Árleg skoðun neyðar- og útgöngulýsingar')); assert.deepStrictEqual(g.vandamal, []);
});
