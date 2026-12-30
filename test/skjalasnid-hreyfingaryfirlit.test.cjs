// Hreyfingaryfirlit (hreyfingaryfirlit.html, sjálfstæð síða starfsmanna) í nýja skjalasniðinu (604) við prentun — 30.12.2026.
// Agnar: „fyndu kanski öll skjöl, skjalagerð í kerfinu og samræmdu útlitið á þeim öllum" · „megi bara keyra í gegn að setja þetta á allt".
// Keyrsla: node --test test/skjalasnid-hreyfingaryfirlit.test.cjs. Öll gögn eru tilbúin (Dæmi ehf., kt 000000-0000); ekkert fer á netið.
//
// Það sem prófin verja:
//   1. TÖLURNAR eru peningar: hver einasta tala gamla blaðsins stendur á því nýja, í sömu röð og með sama sniði (punktar í þúsundum,
//      mínus fremst). Prófað með 5, 60 og 600 línum, með og án árslokalína, óstaðfestra lækkana og aukadálka í samantektinni.
//   2. Textinn er sá sami: hver bútur gamla blaðsins stendur á því nýja. Innri reitirnir (Ósent, Athugasemdir) fara ALDREI á blaðið.
//   3. Það sem starfsmaður breytir á skjánum fyrir prentun (viðskiptavinarreiturinn, texti til bókara, „án texta") ræður á nýja blaðinu.
//   4. Varaleiðin: náist sniðið ekki, sé það óvirkt eða kasti prentunin fer gamla window.print() af stað. Prentun stöðvast aldrei á útlitinu.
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
const sida = les('hreyfingaryfirlit.html');
// innfelldu skrifturnar (þær sem bera ekki src): síðan á eina
const skriftur = []; sida.replace(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g, (_, k) => { skriftur.push(k); return ''; });

const iso = (ar, m, d) => ar + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
// Tilbúið yfirlit með n færslum. Staðan er hlaupandi summa svo tölurnar séu misstórar, sumar neikvæðar og sumar yfir milljón.
function gogn(n, o) {
  o = o || {};
  const linur = [{ tegund: 'byrjun', dags: '2025-01-01', stada: o.byrjun == null ? 125400 : o.byrjun }];
  let stada = linur[0].stada, reikn = 0, greitt = 0, vextir = 0, laekkun = 0;
  for (let i = 0; i < n; i++) {
    const ar = i < n / 2 ? 2025 : 2026, dags = iso(ar, 1 + (i % 12), 1 + (i % 27));
    if (o.arslok && ar === 2026 && !linur.some(l => l.tegund === 'arslok')) linur.push({ tegund: 'arslok', dags: '2025-12-31', texti: 'Staða 31.12.2025', stada });
    const gerd = i % 5;
    if (gerd === 0 || gerd === 2) { const u = 18600 + i * 1237 + (i % 7 === 0 ? 1250000 : 0); stada += u; reikn += u; linur.push({ tegund: 'faersla', dags, texti: 'Reikningur', gjalddagi: iso(ar, 1 + ((i + 1) % 12), 15), skyring: i % 4 ? 'Ársskoðun' : null, nr: 4100 + i, upphaed: u, eftirstodvar: i % 3 ? 0 : u, stada }); }
    else if (gerd === 1 || gerd === 3) { const u = -(17400 + i * 911); stada += u; greitt += u; linur.push({ tegund: 'faersla', dags, texti: 'Greiðsla', gjalddagi: '', skyring: 'Innborgun', nr: 4099 + i, upphaed: u, eftirstodvar: null, stada }); }
    else if (o.obekraeft && i % 2 === 0) { const u = -(900 + i); stada += u; laekkun += u; linur.push({ tegund: 'faersla', dags, texti: 'Lækkun kröfu', gjalddagi: '', skyring: '', nr: '', upphaed: u, eftirstodvar: null, stada, obekraeft: true }); }
    else { const u = 295 + (i % 3) * 412; stada += u; vextir += u; linur.push({ tegund: 'faersla', dags, texti: 'Vanskilagjald', gjalddagi: '', skyring: 'Kostnaður & vextir <prófun>', nr: '', upphaed: u, eftirstodvar: u, stada }); }
  }
  linur.push({ tegund: 'lok', dags: '2026-12-30', texti: 'Lokastaða', stada });
  return { haus: { kt: '000000-0000', nafn: 'Dæmi & synir ehf.', nafn_heimild: 'payday', gata: 'Prófgata 1', postnr_baer: '000 Prófbær', fra: '2025-01-01', til: '2026-12-30', dags: '2026-12-30', stolpi: 'opid',
      titill: 'Viðskiptahreyfingar 01.01.2025 - 30.12.2026', utgefandi: { nafn: 'Slökkvitæki ehf.', kennitala: '600508-0400', heimilisfang: 'Helluhrauni 10, 220 Hafnarfirði', simi: '565-4080', netfang: 'profun@example.is', merki: '/img/logo.png' },
      bokari: 'Færslur til 07.05.2026 eru úr bókhaldskerfi fyrri eigenda; síðari færslur úr Payday.' },
    linur, samantekt: { byrjunarstada: linur[0].stada, reikningar: reikn, greidslur: greitt, vextir, laekkun, uppgjor: o.uppgjor || 0, annad: o.annad || 0, lokastada: stada, fjoldi_faerslna: n, stemmir: true,
      stolpi: { opnir_reikningar: [{ reikn_nr: 'INNRI-777', opid: 77777 }], stada_alls: 77777, stada_vid_yfirtoku: 88888, opid_alls: 77777 } },
    arslok: o.arslok ? [{ ar: 2025, dags: '2025-12-31', stada: linur.find(l => l.tegund === 'arslok').stada }] : [],
    osent: [{ num: 'OSENT-999', dags: '2026-12-01', upphaed: 99999, astaeda: 'Innri ástæða sem fer ekki á blað', tenging: 'kt' }], athugasemdir: ['Innri athugasemd sem fer ekki á blað'] };
}

// Gervisíða: reitirnir sem skriftan snertir, svar /api/hreyfingaryfirlit úr minni, sniðið (602 + 604) hlaðið eða ekki.
// o: gogn · hlada ('snid' | 'null' | 'kastar' | 'vantar' | 'ovirkt') · prentKastar · breyttur (línur viðskiptavinarreits eftir breytingu á skjánum) · svar404 · geymsla (localStorage)
async function opna(o) {
  o = o || {};
  const G = { prentGamla: 0, prentad: [], vidvaranir: [], hlustarar: {}, reitir: {} };
  const reitur = id => G.reitir[id] || (G.reitir[id] = { id, value: '', hidden: false, checked: false, disabled: false, textContent: '', innerHTML: '', focus() {},
    setAttribute() {}, getAttribute: () => null, classList: { toggle() {}, add() {}, remove() {} }, addEventListener(t, f) { (G.hlustarar[id + ':' + t] = G.hlustarar[id + ':' + t] || []).push(f); } });
  const document = { title: 'Hreyfingaryfirlit — Slökkvitæki ehf.', getElementById: reitur, querySelectorAll: () => [], documentElement: { classList: { toggle() {} } },
    // viðskiptavinarreiturinn eins og hann stendur á skjánum: aðeins til þegar prófið hermir breytingu, annars null (þá ráða gögnin)
    querySelector: s => (o.breyttur && /vidskm/.test(s) ? { innerText: o.breyttur.join('\n'), textContent: o.breyttur.join('') } : null) };
  const ctx = { document, console: { log() {}, error() {}, warn: (...a) => G.vidvaranir.push(a.join(' ')) }, setTimeout, clearTimeout, Promise, Date, URLSearchParams, encodeURIComponent, String, Number, Math,
    location: { search: '?kt=000000-0000&fra=2025-01-01&til=2026-12-30', pathname: '/hreyfingaryfirlit.html', hash: '', href: '' }, history: { replaceState() {} },
    localStorage: { getItem: k => (o.geymsla || {})[k] || null, setItem() {} }, print: () => { G.prentGamla++; },
    fetch: async url => { G.slod = url; const g = o.gogn || gogn(5); return o.svar404 ? { status: 500, ok: false, json: async () => ({ error: 'prófvilla' }), clone() { return this; } } : { status: 200, ok: true, json: async () => g, clone() { return this; } }; } };
  ctx.window = ctx; ctx.addEventListener = () => {};
  vm.createContext(ctx);
  const hlada = o.hlada || 'snid';
  if (hlada !== 'vantar') ctx.SkjalasnidHlada = async () => {
    if (hlada === 'kastar') throw new Error('net');
    if (hlada === 'null') return null;
    if (!ctx.Skjalasnid) { ctx.AppSettings = { path: l => (hlada === 'ovirkt' && l === 'skjalasnid' ? { gamalt: true } : undefined) }; vm.runInContext(s602, ctx); vm.runInContext(s604, ctx);
      ctx.Skjalasnid.prenta = async html => { G.prentad.push(html); if (o.prentKastar) throw new Error(o.prentKastar); return true; }; }
    return ctx.Skjalasnid;
  };
  for (const k of skriftur) vm.runInContext(k, ctx, { filename: 'hreyfingaryfirlit.html' });
  for (let i = 0; i < 20; i++) await new Promise(r => setImmediate(r));   // sóknin og teikningin klárast
  G.window = ctx; G.gamalt = reitur('blad').innerHTML; G.titill = () => document.title;
  // smellur á „Prenta" og bið þar til prentunin (ný eða gömul) er farin af stað
  G.prenta = async () => { for (const f of G.hlustarar['prenta:click'] || []) f.call(reitur('prenta'), {}); for (let i = 0; i < 40; i++) await new Promise(r => setImmediate(r)); };
  return G;
}

const af = h => h.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const hreinsa = h => h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<title[\s\S]*?<\/title>/g, '');
const an = h => af(hreinsa(h).replace(/data:[^"')]+/g, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const butar = h => hreinsa(h).split(/<[^>]+>/).map(x => af(x).replace(/\s+/g, ' ').trim()).filter(Boolean);
// Tala á blaðinu: heil tala með punktum í þúsundum og mínus fremst (sniðið úr kr() síðunnar). Dagsetningar og reikningsnúmer falla ekki undir þetta.
const erTala = t => /^-?\d{1,3}(\.\d{3})*$/.test(t);
const tolur = h => butar(h).filter(erTala);
// síður nýja skjalsins og fjöldi töflulína á hverri
const sidurnar = h => hreinsa(h).split('<div class="sida').slice(1).map(x => '<div class="sida' + x);
const linurASidu = h => sidurnar(h).map(s => ((s.match(/<tbody>[\s\S]*?<\/tbody>/) || [''])[0].match(/<tr/g) || []).length);

test('síðan hleður sniðinu með hleðsluskriftunni og innfellda skriftan er heil', () => {
  assert.ok(sida.includes('<script src="/js/skjalasnid-hlada.js?v=20261230a"></script>'), 'hleðsluskriftan með útgáfumerki');
  assert.strictEqual(skriftur.length, 1, 'ein innfelld skrifta');
  assert.doesNotThrow(() => new vm.Script(skriftur[0]), 'málfræði');
  assert.ok(!sida.includes('toLocaleString'), 'toLocaleString er bannað í skjölum');
  assert.ok(!/patches\/60[24]/.test(sida), 'sniðið er sótt við prentun, ekki við hleðslu síðunnar');
});

for (const [n, o] of [[5, {}], [60, { arslok: true, obekraeft: true, uppgjor: -45000, annad: 1200 }], [600, { arslok: true, obekraeft: true, byrjun: -3250100 }]]) {
  test(n + ' línur: hver tala gamla blaðsins stendur á því nýja, í sömu röð og með sama sniði', async () => {
    const d = gogn(n, o), G = await opna({ gogn: d });
    assert.ok(G.gamalt.includes('<table class="yf">'), 'gamla blaðið teiknaðist á skjáinn');
    await G.prenta();
    assert.strictEqual(G.prentad.length, 1, 'nýja skjalið fór í prentun sniðsins'); assert.strictEqual(G.prentGamla, 0);
    const nytt = G.prentad[0], a = tolur(G.gamalt), b = tolur(nytt);
    assert.ok(a.length >= d.linur.length + 4, 'gamla blaðið ber tölur: ' + a.length);
    assert.deepStrictEqual(b, a, 'talnaröðin er sú sama');
    assert.ok(a.some(t => t.charAt(0) === '-') && a.some(t => t.split('.').length >= 3), 'prófgögnin bera mínustölur og milljónir');
    assert.ok(!/\u2212/.test(an(nytt)), 'mínusinn er sami stafur og á gamla blaðinu (bandstrik), ekki stærðfræðimínus');
    assert.ok(!/\d kr\b/.test(an(nytt)), 'engin „kr" bætist aftan við tölur: gamla blaðið ber þær án einingar');
    // lokastaðan: síðasta lína töflunnar og síðasti reitur samantektarinnar bera sömu tölu og samantekt gagnanna
    const lok = a[a.length - 1]; assert.strictEqual(b[b.length - 1], lok);
    const sidasta = nytt.slice(nytt.lastIndexOf('<tr'), nytt.lastIndexOf('</tbody>'));
    assert.ok(sidasta.startsWith('<tr class="al">') && sidasta.includes('>Lokastaða</td>') && sidasta.endsWith('<td class="r"><span class="sx">' + lok + '</span></td></tr>'), 'Lokastaða er síðasta lína töflunnar: ' + sidasta);
    // textinn: hver bútur gamla blaðsins (dagsetningar, færslutextar, skýringar, númer, hausar) stendur á því nýja
    const t = an(nytt), vantar = [...new Set(butar(G.gamalt))].filter(x => !t.includes(x));
    assert.deepStrictEqual(vantar, [], 'þetta af gamla blaðinu vantar');
    assert.strictEqual(linurASidu(nytt).reduce((x, y) => x + y, 0), d.linur.length, 'ein töflulína á hverja línu yfirlitsins');
  });
}

// Síðuskiptingin (30.12.2026): færslunum er skipt í síður fyrir fram, því sniðið færir eina línu í einu þegar það skiptir töflu sjálft
// (600 færslur: 38 sek. í Chromium, mælt). Röð línanna og tölurnar eru óbreyttar (prófin hér að ofan); hér er lögunin prófuð.
for (const [n, vaent] of [[5, [7]], [9, [11]], [10, [9, 3]], [32, [16, 18]], [33, [16, 16, 3]], [60, [16, 22, 22, 3]], [600, [16].concat(Array(25).fill(22), [22, 15])], [1200, null]]) {
  test(n + ' færslur: síðurnar bera línurnar í réttum skömmtum, samantektin stendur með síðustu línunum', async () => {
    const d = gogn(n, { arslok: n >= 60 }), G = await opna({ gogn: d }); await G.prenta();
    const h = G.prentad[0], sidur = sidurnar(h), lin = linurASidu(h);
    assert.strictEqual(lin.reduce((x, y) => x + y, 0), d.linur.length, 'engin lína týnist og engin er tvítekin');
    if (vaent) assert.deepStrictEqual(lin, vaent);
    assert.ok(lin[0] <= 16 && lin.slice(1).every(x => x <= 22), 'engin síða ber fleiri línur en komast fyrir: ' + lin.join(','));
    if (lin.length > 1) assert.ok(lin[lin.length - 1] >= 3 && lin[lin.length - 1] <= 18, 'síðasta síðan ber samantektina og minnst þrjár línur: ' + lin[lin.length - 1]);
    sidur.forEach((s, i) => {
      const sidust = i === sidur.length - 1;
      assert.ok(s.startsWith(i ? '<div class="sida ls hy-frh"' : '<div class="sida ls"'), 'síða ' + (i + 1) + ' er í langsniði' + (i ? ' og ber ekki titilreitinn' : ''));
      assert.ok(s.includes('data-buid="' + (sidust ? 1 : 0) + '"'), 'aðeins síðasta síðan er lokasíða');
      assert.ok(s.includes(i ? '<h2>Hreyfingar, framhald</h2>' : '<h2>Hreyfingar</h2>'), 'kortið heitir rétt á síðu ' + (i + 1));
      assert.strictEqual((s.match(/<thead>/g) || []).length, 1, 'töfluhausinn stendur á hverri síðu');
      assert.strictEqual((s.match(/Dags: 30\.12\.2026/g) || []).length, 1, 'dagsetningin stendur í haus kortsins á hverri síðu');
      assert.strictEqual(s.includes('class="gi hy-gi"'), sidust, 'samantektin aðeins á síðustu síðu');
      assert.strictEqual(s.includes('Upplýsingar til bókara'), sidust, 'textinn til bókara aðeins á síðustu síðu');
      assert.strictEqual(s.includes('class="ad"'), i === 0, 'aðilakortin aðeins á fyrstu síðu');
    });
    assert.ok(h.includes('.hy-frh .ti{display:none}'), 'titilreiturinn er falinn á framhaldssíðum');
    const sidasta = sidur[sidur.length - 1];
    assert.ok(sidasta.indexOf('>Lokastaða</td>') < sidasta.indexOf('class="gi hy-gi"'), 'lokastöðulínan stendur ofan við samantektina, á sömu síðu');
  });
}

test('nýja blaðið: langsnið, titill skjalsins er skráarheitið, kennitala og dagsetning standa, innri reitir fara aldrei á blað', async () => {
  const G = await opna({ gogn: gogn(60, { arslok: true, obekraeft: true }) }); await G.prenta();
  const h = G.prentad[0], t = an(h);
  assert.match(h, /^<!DOCTYPE html><html lang="is">/); assert.match(h, /<div class="sida ls"/, 'A4 á hlið');
  assert.match(h, /<title>Dæmi &amp; synir ehf\. - 000000-0000 - hreyfingaryfirlit - 01\.01\.2025-30\.12\.2026<\/title>/, 'vafrinn nefnir PDF-ið eftir titlinum, eins og áður');
  assert.ok(h.includes('<h1>Viðskiptahreyfingar 01.01.2025 - 30.12.2026</h1>'));
  for (const s of ['Dags: 30.12.2026', 'Kennitala: 000000-0000', 'Dæmi & synir ehf.', 'Prófgata 1', '000 Prófbær', 'Slökkvitæki ehf.', 'Upplýsingar til bókara –', '* Óstaðfest lækkun kröfu.', 'Staða 31.12.2025', 'Lokastaða 30.12.2026']) assert.ok(t.includes(s), s);
  for (const s of ['OSENT-999', '99.999', 'Innri ástæða', 'Innri athugasemd', 'INNRI-777', '77.777', '88.888', 'Ósent', 'payday']) assert.ok(!t.includes(s), 'innra efni á blaði: ' + s);
  assert.ok(t.includes('Kostnaður & vextir <prófun>') && !h.includes('<prófun>'), 'tákn í færslutexta eru varin');
  // óstaðfest lækkun: stjarnan fylgir færslutextanum
  assert.ok((h.match(/Lækkun kröfu \*<\/td>/g) || []).length >= 1);
  // hausar töflunnar eru þeir sömu og í sömu röð
  assert.deepStrictEqual((h.match(/<thead>[\s\S]*?<\/thead>/)[0].match(/<th(?: [^>]*)?>[^<]*/g) || []).map(x => x.replace(/<th(?: [^>]*)?>/, '')), ['Færsludagur', 'Færslutexti', 'Gjalddagi', 'Skýring', 'Reikningsnúmer', 'Færsluupphæð', 'Eftirstöðvar', 'Staða']);
});

test('samantektin: aukadálkar birtast aðeins þegar upphæðin er ekki núll, eins og á gamla blaðinu', async () => {
  const heiti = h => (h.match(/<div class="gi[^"]*"[^>]*>[\s\S]*?<\/div><\/div>/)[0].match(/<span>[^<]*/g) || []).map(x => af(x.slice(6)));
  const a = await opna({ gogn: gogn(5) }); await a.prenta();
  assert.deepStrictEqual(heiti(a.prentad[0]), ['Byrjunarstaða', 'Reikningar tímabils', 'Greiðslur tímabils', 'Vextir / vanskilagjöld tímabils', 'Lokastaða 30.12.2026']);
  const b = await opna({ gogn: gogn(60, { arslok: true, obekraeft: true, uppgjor: -45000, annad: 1200 }) }); await b.prenta();
  assert.deepStrictEqual(heiti(b.prentad[0]), ['Byrjunarstaða', 'Reikningar tímabils', 'Greiðslur tímabils', 'Vextir / vanskilagjöld tímabils', 'Lækkun krafna (óstaðfest)', 'Uppgjör við fyrri eigendur', 'Aðrar færslur', 'Staða 31.12.2025', 'Lokastaða 30.12.2026']);
});

test('breytingar á skjánum fyrir prentun ráða: viðskiptavinarreiturinn, texti til bókara og „án texta"', async () => {
  const d = gogn(5, { obekraeft: true }); d.linur.splice(1, 0, { tegund: 'faersla', dags: '2025-01-02', texti: 'Lækkun kröfu', gjalddagi: '', skyring: '', nr: '', upphaed: -500, eftirstodvar: null, stada: d.linur[0].stada - 500, obekraeft: true });
  const G = await opna({ gogn: d, breyttur: ['Dæmi ehf. (móttaka)', 'b.t. bókhalds', 'Nýgata 5', '000 Prófbær'] });
  // texti til bókara er breytanlegur á skjánum: síðan geymir það sem er skrifað (input-hlustarinn á #bokaritexti)
  for (const f of G.hlustarar['bokaritexti:input'] || []) f.call({ textContent: 'Sérstök skilaboð til bókara.' });
  await G.prenta();
  const t = an(G.prentad[0]);
  for (const s of ['Dæmi ehf. (móttaka)', 'b.t. bókhalds', 'Nýgata 5', '000 Prófbær', 'Kennitala: 000000-0000', 'Sérstök skilaboð til bókara.']) assert.ok(t.includes(s), s);
  assert.ok(!t.includes('Prófgata 1') && !t.includes('Færslur til 07.05.2026'), 'upprunalegi textinn vék fyrir því sem stendur á skjánum');
  // „án texta": bókaratextinn fer ekki á blaðið en stjörnuskýringin fylgir (eins og prentstíllinn gerði)
  const A = await opna({ gogn: d, geymsla: { hy_an_texta: '1' } }); await A.prenta();   // hakið „án texta" er lesið úr vafranum við hleðslu
  const ta = an(A.prentad[0]);
  assert.ok(!ta.includes('Upplýsingar til bókara') && !ta.includes('Færslur til 07.05.2026'), 'án texta');
  assert.ok(ta.includes('* Óstaðfest lækkun kröfu.'), 'stjörnuskýringin fylgir samt');
  assert.deepStrictEqual(tolur(A.prentad[0]), tolur(A.gamalt), 'tölurnar eru óháðar textavalinu');
});

test('varaleið: hleðsluskriftan vantar · skilar null · kastar · sniðið óvirkt · prentun sniðsins kastar → gamla window.print()', async () => {
  for (const hlada of ['vantar', 'null', 'kastar', 'ovirkt']) {
    const G = await opna({ hlada }); await G.prenta();
    assert.strictEqual(G.prentGamla, 1, hlada + ': gamla prentunin fór af stað'); assert.strictEqual(G.prentad.length, 0, hlada);
  }
  const G = await opna({ prentKastar: 'Efnið kemst ekki á blaðið: eitt kort er stærra en heil síða.' }); await G.prenta();
  assert.strictEqual(G.prentad.length, 1); assert.strictEqual(G.prentGamla, 1, 'gamla prentunin tekur við');
  assert.ok(G.vidvaranir.some(v => v.includes('skjalasnid_smidi_brast') && v.includes('hreyfingaryfirlit: Efnið kemst ekki á blaðið')), 'bresturinn er skráður: ' + JSON.stringify(G.vidvaranir));
  // tvær prentanir í röð: báðar fara út (engin læsing situr eftir)
  const T = await opna(); await T.prenta(); await T.prenta(); assert.strictEqual(T.prentad.length, 2);
});

test('ekkert yfirlit á skjánum (sóknin brást): gamla prentunin, sniðið er ekki sótt', async () => {
  const G = await opna({ svar404: true }); await G.prenta();
  assert.strictEqual(G.prentGamla, 1); assert.strictEqual(G.prentad.length, 0); assert.strictEqual(G.window.Skjalasnid, undefined);
});

test('gamla blaðið á skjánum er óbreytt: sömu föll teikna það og áður', async () => {
  const G = await opna({ gogn: gogn(5) });
  assert.ok(G.slod.startsWith('/api/hreyfingaryfirlit?kt=000000-0000&fra=2025-01-01&til=2026-12-30&stolpi=opid'), 'sama sókn og áður: ' + G.slod);
  assert.ok(G.gamalt.includes('<div class="vidskm" contenteditable="true"') && G.gamalt.includes('<div class="fotur"><table>') && G.gamalt.includes('id="bokaritexti" contenteditable="true"'));
  assert.strictEqual(G.titill(), 'Dæmi & synir ehf. - 000000-0000 - hreyfingaryfirlit - 01.01.2025-30.12.2026');
  assert.ok(G.reitir.osent.innerHTML.includes('OSENT-999'), 'innri reiturinn Ósent er áfram á skjánum');
});
