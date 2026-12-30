// Úttektarskýrsla úr sölu (123) í nýja skjalasniðinu (604) — 30.12.2026.
// Keyrsla: node --test test/skjalasnid-uttekt-sala.test.cjs. Öll nöfn, kennitölur og tölur hér eru tilbúin; ekkert fer á netið né í grunn.
//
// Það sem prófin verja:
//   1. Nýja skjalið ber SAMA efni og það gamla: haus félagsins úr branding, viðskiptavinur, tækjatafla (sex dálkar, ENGINN verðdálkur),
//      samtölur úr sölunni, undirskriftir og fótur. Reitur sem prentast aðeins þegar hann er fylltur gerir það áfram.
//   2. Afslátturinn reiknast nákvæmlega eins: sama formúla, sömu tölur, línan „Afsláttur (p%)" aðeins þegar p > 0.
//   3. Varaleiðin: án 604, með neyðarrofanum eða þegar smíðin bregst kemur gamla skjalið. Prentglugginn opnast alltaf.
//   4. Skilagildi og útflutningur: buildReportHtml skilar heilu HTML-skjali, UttektarSkyrsla.print er til.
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
const s123 = les('js/patches/123-uttektarskyrsla.js');

// Gluggi með því sem skrárnar þurfa við hleðslu. Hnútar muna það sem er sett á þá, svo prófið sjái hvað fór í rammann.
function gluggi(o) {
  o = o || {};
  const bunir = [];
  const hnutur = () => { const born = {}; const h = { style: {}, dataset: {}, appendChild() {}, setAttribute() {}, remove() {}, addEventListener() {}, querySelectorAll: () => [], querySelector: s => born[s] || (born[s] = hnutur()) }; return h; };
  const document = { getElementById: () => null, createElement: t => { const h = hnutur(); h.tagName = t; bunir.push(h); return h; }, addEventListener() {}, removeEventListener() {}, head: hnutur(),
    documentElement: { dataset: {}, appendChild() {} }, body: Object.assign(hnutur(), { classList: { contains: () => false } }) };
  const vandamal = [], vidvaranir = [];
  const window = { addEventListener() {}, location: { origin: 'https://example.is' }, logProblem: (k, t) => vandamal.push(k + ': ' + t),
    AppSettings: { path: l => (o.stillingar || {})[l] } };
  const ctx = { window, document, console: { log() {}, warn() {}, error() {} }, setTimeout: () => 0, clearTimeout() {}, Promise, Date, URL, Blob, atob, btoa,
    MutationObserver: function () { return { observe() {}, disconnect() {} }; }, alert: t => vidvaranir.push(String(t)) };
  vm.createContext(ctx);
  if (!o.an602) vm.runInContext(s602, ctx);
  if (!o.an604) vm.runInContext(s604, ctx);
  vm.runInContext(s123, ctx);
  return { window, vandamal, vidvaranir, bunir, U: window.UttektarSkyrsla };
}
const G = gluggi(), U = G.U;
const an = h => h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/data:[^"')]+/g, '').replace(/<[^>]+>/g, ' ')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ');
const dmy = iso => { const d = new Date(iso); return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(); };

const BRANDING = { company_name: 'Dæmi þjónusta ehf.', tagline: 'Skoðun og þjónusta', address1: 'Prófgata 2', address2: '000 Prófbær', phone: '555 0000', email: 'profun@example.is', kennitala: '000000-0000', vsk_nr: '00000', primary_color: '#123456' };
const samhengi = v => Object.assign({
  sale: { id: 5, num: 'R-000000', created_at: '2026-12-30T12:00:00Z', starfsmadur: 'Prófari', customer_nafn: 'Dæmi ehf.', samtals: 31372, upphaed_an_vsk: 25300, vsk_upphaed: 6072 },
  lines: [
    { serial: 'S0001', type: 'Léttvatn', size: '6 L', service: 'Yfirferð', status: 'done', uttaeki_id: 1 },
    { serial: 'S0002', type: 'Duft', size: '6 kg', service: 'Hleðsla', status: 'broken', uttaeki_id: 2 },
    { serial: '', type: '', size: '', service: '', status: 'pending', uttaeki_id: null }
  ],
  uttaekiById: { 1: { pressure: 15, location: 'Anddyri, 1. hæð', next_insp: '2027-12-30T12:00:00Z' }, 2: { location: 'Lager' } },
  customer: { nafn: 'Dæmi ehf.', kennitala: '000000-0000', simi: '555 0001', netfang: 'kunni@example.is', heimilisfang: 'Prófgata 1, 000 Prófbær' },
  branding: BRANDING
}, v || {});

test('skráin hleðst; prentfallið og smiðirnir eru fluttir út', () => {
  assert.strictEqual(typeof U.print, 'function');
  for (const k of ['buildReportHtml', 'nyttHtml', 'gamlaHtml']) assert.strictEqual(typeof U[k], 'function', k);
});

test('nýja útlitið ber allt efni gamla skjalsins, orð fyrir orð', () => {
  const ctx = samhengi(), h = U.buildReportHtml(ctx), t = an(h), g = an(U.gamlaHtml(ctx));
  assert.match(h, /^<!DOCTYPE html>/); assert.ok(h.includes('class="sida"'), 'skjalið er í sniðinu');
  assert.ok(h.includes('<title>Úttektarskýrsla — R-000000</title>'));
  assert.ok(h.includes('<div class="eb">Úttektarskýrsla</div><h1>R-000000</h1>'), 'yfirskrift og sölunúmer sem titill');
  assert.ok(h.includes('Starfsmaður: <b>Prófari</b>'));
  assert.ok(h.includes('data-d="' + dmy('2026-12-30T12:00:00Z') + '"'), 'dagsetning sölunnar í pillunni');
  // þessi orð standa í BÁÐUM skjölunum
  for (const s of ['Dæmi þjónusta ehf.', 'Skoðun og þjónusta', 'Prófgata 2, 000 Prófbær', 'Sími 555 0000 · profun@example.is', 'kt. 000000-0000 · vsk-nr. 00000',
    'R-000000', dmy('2026-12-30T12:00:00Z'), 'Viðskiptavinur', 'Dæmi ehf.', 'kt. 000000-0000 · sími 555 0001', 'kunni@example.is', 'Prófgata 1, 000 Prófbær',
    'Tæki sem voru þjónustuð (3)', '1 í lagi', '1 ónýtt', '1 ófullnað', 'Raðnúmer', 'Tegund / staðsetning', 'Þjónusta', 'Staða', 'Þrýstingur', 'Næsta skoðun',
    'S0001', 'Léttvatn 6 L', 'Anddyri, 1. hæð', 'Yfirferð', 'Í lagi', '15 bar', dmy('2027-12-30T12:00:00Z'), 'S0002', 'Duft 6 kg', 'Lager', 'Hleðsla', 'Ónýtt', '— Beið',
    'Reikningur', 'Án VSK', '25.300 kr', 'VSK', '6.072 kr', 'Samtals', '31.372 kr', 'Undirskrift starfsmanns', 'Undirskrift viðskiptavinar (móttekið)',
    'Dæmi þjónusta ehf. · 555 0000 · profun@example.is · Úttektarskýrsla prentuð ' + dmy(new Date().toISOString())]) {
    assert.ok(t.includes(s), 'nýja skjalið vantar: ' + s); assert.ok(g.includes(s), 'gamla skjalið bar ekki: ' + s);
  }
});

test('taflan hefur sex dálka og engan verðdálk; línur án gilda fá strik eins og áður', () => {
  const h = U.buildReportHtml(samhengi());
  const hausar = (/<thead><tr>([\s\S]*?)<\/tr><\/thead>/.exec(h)[1].match(/<th[^>]*>[^<]*<\/th>/g) || []).map(x => x.replace(/<[^>]+>/g, ''));
  assert.deepStrictEqual(hausar, ['Raðnúmer', 'Tegund / staðsetning', 'Þjónusta', 'Staða', 'Þrýstingur', 'Næsta skoðun']);
  assert.ok(!/Verð|Upphæð|Einingaverð/.test(an(h).replace(/Úttektarskýrsla/g, '')), 'frumritið hefur engan verðdálk');
  const radir = /<tbody>([\s\S]*?)<\/tbody>/.exec(h)[1].split('</tr>').filter(Boolean);
  assert.strictEqual(radir.length, 3);
  const r3 = radir[2].replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');
  assert.strictEqual(r3, '|—|—|—|— Beið|—|—|', 'tóm lína: raðnúmer, tegund, þjónusta, þrýstingur og næsta skoðun eru strik');
  assert.ok(/<td[^>]*>S0002<\/td>[\s\S]*?—<\/td><td[^>]*>—<\/td>$/.test(radir[1]), 'tæki án þrýstings og án næstu skoðunar');
});

test('reitir sem prentast aðeins þegar þeir eru fylltir', () => {
  const h = U.buildReportHtml(samhengi({ sale: { num: 'R-000001', created_at: '2026-12-30T12:00:00Z', samtals: 1240, upphaed_an_vsk: 1000, vsk_upphaed: 240 }, customer: {}, branding: {},
    lines: [{ serial: 'S1', type: 'Duft', size: '', service: 'Yfirferð', status: 'done' }], uttaekiById: {} })), t = an(h);
  assert.ok(!t.includes('Starfsmaður'), 'enginn starfsmaður skráður');
  assert.ok(t.includes('Slökkvitæki ehf'), 'sjálfgefið nafn félagsins þegar branding er tómt');
  for (const s of ['Sími', 'kt.', 'vsk-nr.', 'sími', 'ónýtt', 'ófullnað']) assert.ok(!t.includes(s), 'á ekki að prentast: ' + s);
  assert.ok(t.includes('Viðskiptavinur —'), 'nafnlaus viðskiptavinur er strik, eins og áður');
  assert.ok(t.includes('1 í lagi') && t.includes('Tæki sem voru þjónustuð (1)'));
  assert.ok(t.includes('Slökkvitæki ehf · Úttektarskýrsla prentuð '), 'fótur án síma og netfangs');
  assert.ok(!/<small>/.test(/<tbody>([\s\S]*?)<\/tbody>/.exec(h)[1]), 'engin staðsetning: engin smálína');
});

test('engin tæki á sölunni: sami texti og áður', () => {
  const ctx = samhengi({ lines: [] }), t = an(U.buildReportHtml(ctx));
  assert.ok(t.includes('Tæki sem voru þjónustuð (0)') && t.includes('Engin tæki á þessari sölu'));
  assert.ok(an(U.gamlaHtml(ctx)).includes('Engin tæki á þessari sölu'));
  for (const s of ['í lagi', 'ónýtt', 'ófullnað']) assert.ok(!t.includes(s));
});

// Afsláttarskriftan keyrð í gervi-skjali: sama innsláttur, sömu tölur út.
function afslattur(html, p) {
  const m = /<script>(\(function\(\)\{var rEx=[\s\S]*?)<\/script>/.exec(html); assert.ok(m, 'afsláttarskriftan fannst ekki');
  const el = {}, fa = id => el[id] || (el[id] = { id, style: {}, textContent: '', value: '0', addEventListener(t, f) { (this.h = this.h || {})[t] = f; } });
  // Gervigluggi sem hagar sér eins og vafrinn: sniðið (load) má aldrei keyra ofan í sjálft sig, og reitur með bendil og óvistað gildi sem
  // sniðið færir milli síðna missir bendilinn og sendir change Í MIÐJU sniði. Tímastillingar bíða þar til tifa() hleypir þeim af.
  const gluggi = {}, snid = [], bid = [], tifa = () => { let n = 0; while (bid.length) { if (++n > 20) throw new Error('endalaus endursnið'); bid.shift()(); } };
  const ctx = { document: { getElementById: fa, activeElement: null }, addEventListener(t, f) { gluggi[t] = f; }, Event: function (t) { this.type = t; }, setTimeout: f => { bid.push(f); return 0; }, clearTimeout() {},
    dispatchEvent(a) { if (!a || a.type !== 'load') return; if (ctx.iSnidi) throw new Error('snið ofan í snið'); ctx.iSnidi = true; ctx.endursnid = (ctx.endursnid || 0) + 1;
      if (ctx.bendill) { ctx.bendill = false; const c = fa('_disc').h.change; if (c) c.call(fa('_disc')); }
      ctx.iSnidi = false; } };
  ctx.window = ctx; vm.runInNewContext(m[1], ctx);
  const fjoldi = () => ctx.endursnid || 0;
  fa('_disc').value = String(p); fa('_disc').h.input.call(fa('_disc')); tifa(); snid.push(fjoldi());             // við hvern staf: ekkert endursnið
  if (fa('_disc').h.change) fa('_disc').h.change.call(fa('_disc')); const samstundis = fjoldi(); tifa(); snid.push(fjoldi());   // innslætti lokið: endursnið í næsta tifi
  ctx.bendill = true; if (gluggi.beforeprint) gluggi.beforeprint(); snid.push(fjoldi()); tifa();                 // rétt fyrir prentun, bendillinn enn í reitnum: strax
  return { ex: fa('_ex').textContent, vsk: fa('_vsk').textContent, tot: fa('_tot').textContent, rod: fa('_disc-row').style.display, heiti: fa('_disc-lbl').textContent, upph: fa('_disc-amt').textContent, snid, samstundis };
}

test('afslátturinn: sömu tölur og gamla skjalið reiknar, línan aðeins þegar afsláttur er yfir 0', () => {
  const ctx = samhengi(), nytt = U.buildReportHtml(ctx), gamalt = U.gamlaHtml(ctx);
  assert.match(nytt, /<input id="_disc" type="number" min="0" max="100" step="1" value="0"/, 'sami innsláttarreitur');
  assert.match(nytt, /class="[^"]*no-print[^"]*"[^>]*>[\s\S]{0,200}<input id="_disc"/, 'reiturinn prentast ekki');
  assert.match(nytt, /id="_disc-row"[^>]*style="display:none"/, 'afsláttarlínan er falin þar til afsláttur er sleginn inn');
  assert.match(nytt, /var rEx=25300,rVsk=6072,rTot=31372;/, 'tölurnar koma úr sölunni, óbreyttar');
  for (const p of [10, 12.5, 100, 33]) {
    const a = afslattur(nytt, p), b = afslattur(gamalt, p);
    for (const k of ['ex', 'vsk', 'tot', 'rod', 'heiti', 'upph']) assert.strictEqual(a[k], b[k], 'afsláttur ' + p + ' %: ' + k);
    assert.strictEqual(a.rod, 'flex'); assert.strictEqual(a.heiti, 'Afsláttur (' + p + '%)');
  }
  const tiu = afslattur(nytt, 10);
  assert.deepStrictEqual([tiu.ex, tiu.vsk, tiu.tot, tiu.upph], ['22.770 kr', '5.465 kr', '28.235 kr', '−3.137 kr']);
  const null0 = afslattur(nytt, 0);
  assert.strictEqual(null0.rod, 'none', 'enginn afsláttur: engin lína'); assert.strictEqual(null0.tot, '31.372 kr');
  assert.strictEqual(afslattur(nytt, 250).tot, afslattur(gamalt, 250).tot, 'yfir 100 % er klippt í 100 eins og áður');
  // línan hækkar kortið: síðan er sniðin aftur þegar innslætti lýkur og fyrir prentun, en EKKI við hvern staf (reiturinn missti þá bendilinn)
  // (gerviglugginn sendir change í miðju sniði, eins og vafrinn gerir þegar reiturinn missir bendilinn við færsluna, og kastar villu á snið ofan í snið)
  assert.deepStrictEqual(tiu.snid, [0, 1, 2]);
  // change biður um endursnið í NÆSTA tifi, aldrei samstundis: change getur borist í miðju sniði sem 604 keyrir sjálft (þegar letrið lendir)
  assert.strictEqual(tiu.samstundis, 0, 'change má ekki sníða samstundis');
  assert.deepStrictEqual(afslattur(gamalt, 10).snid, [0, 0, 0], 'gamla skjalið er óbreytt');
  // sniðið (604) verður að hlusta á load: þannig biður afsláttarskriftan um endursnið
  assert.match(G.window.Skjalasnid.skjal({ titill: 'x', sidur: [] }), /addEventListener\("load",f\)/);
});

test('texti úr gögnunum er alltaf afmáður', () => {
  const h = U.buildReportHtml(samhengi({ sale: { num: 'R-<b>1', customer_nafn: '<script>alert(1)</script>', starfsmadur: '<i>x</i>', created_at: '2026-12-30T12:00:00Z', samtals: 0, upphaed_an_vsk: 0, vsk_upphaed: 0 },
    lines: [{ serial: '<u>s</u>', type: '<img src=x>', size: '"', service: '<a>', status: 'done', uttaeki_id: 1 }], uttaekiById: { 1: { pressure: '<b>15</b>', location: '<p>', next_insp: '' } } }));
  assert.ok(!/<script>alert|<u>s<\/u>|<img src=x>|<i>x<\/i>|<b>15<\/b>|<p>|<a>/.test(h));
  assert.ok(h.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
});

test('án sniðsins, eða með neyðarrofanum, er skýrslan í gamla útlitinu', () => {
  for (const o of [{ an604: true }, { an602: true }, { stillingar: { skjalasnid: { gamalt: true } } }]) {
    const g = gluggi(o), h = g.U.buildReportHtml(samhengi());
    assert.match(h, /^<!DOCTYPE html>/); assert.match(h, /font-family:\s*Arial/, JSON.stringify(o)); assert.ok(!h.includes('class="sida'));
    assert.ok(h.includes('✓ Í lagi') && h.includes('border-bottom:3px solid #123456'), 'gamla skjalið óbreytt');
    assert.strictEqual(g.vandamal.length, 0);
  }
});

test('bregðist smíðin í nýja útlitinu kemur gamla skjalið og atvikið er skráð', () => {
  const g = gluggi(); g.window.Skjalasnid.skjal = () => { throw new Error('bilun í sniði ' + 'x'.repeat(300)); };
  const h = g.U.buildReportHtml(samhengi());
  assert.match(h, /font-family:\s*Arial/); assert.ok(!h.includes('class="sida')); assert.ok(h.includes('R-000000'));
  assert.strictEqual(g.vandamal.length, 1); assert.match(g.vandamal[0], /^skjalasnid_pdf_brast: úttektarskýrsla úr sölu R-000000: bilun í sniði/);
  assert.ok(g.vandamal[0].length <= 'skjalasnid_pdf_brast: úttektarskýrsla úr sölu R-000000: '.length + 160);
});

// Gervigrunnur: sama keðja og printReport notar (select / eq / like / in / single / maybeSingle).
function grunnur(gogn) {
  const from = t => { const sia = []; const radir = () => (gogn[t] || []).filter(r => sia.every(f => f(r)));
    const s = { select: () => s, eq: (k, v) => { sia.push(r => String(r[k]) === String(v)); return s; }, like: (k, v) => { const p = String(v).replace(/%$/, ''); sia.push(r => String(r[k] || '').startsWith(p)); return s; },
      in: (k, l) => { sia.push(r => l.includes(r[k])); return s; }, single: async () => { const r = radir(); return { data: r[0] || null, error: r[0] ? null : { message: 'fannst ekki' } }; },
      maybeSingle: async () => ({ data: radir()[0] || null }), then: (ok, nei) => Promise.resolve({ data: radir() }).then(ok, nei) };
    return s; };
  return { sb: { from } };
}
const GOGN = {
  solur: [{ id: 5, num: 'R-000044', created_at: '2026-12-30T12:00:00Z', starfsmadur: 'Prófari', customer_nafn: 'Dæmi ehf.', customer_id: 9, samtals: 12400, upphaed_an_vsk: 10000, vsk_upphaed: 2400, linur: [{ desc: 'Yfirferð slökkvitækis', qty: 2, unit_price_ex_vat: 5000 }] },
    { id: 6, num: 'R-000045', created_at: '2026-12-30T12:00:00Z', customer_nafn: 'Dæmi ehf.', customer_id: 9, samtals: 12400, upphaed_an_vsk: 10000, vsk_upphaed: 2400, linur: [{ desc: 'Yfirferð slökkvitækis', qty: 2, unit_price_ex_vat: 5000 }] }],
  verkbeidnir: [{ id: 70, num: 'R-000044-V1' }], verklidur: [{ id: 1, job_id: 70, serial: 'S0007', type: 'Léttvatn', size: '9 L', service: 'Yfirferð', status: 'done', uttaeki_id: 300 }],
  uttaeki: [{ id: 300, pressure: 15, location: 'Kaffistofa', next_insp: '2027-12-30T12:00:00Z' }],
  fyrirtaeki: [{ id: 9, nafn: 'Dæmi ehf.', kennitala: '000000-0000', simi: '555 0001', netfang: 'kunni@example.is', heimilisfang: 'Prófgata 1' }], vidskiptavinir: []
};

test('print(): sama gagnasókn og áður, og skjalið sem fer í prentgluggann er í nýja útlitinu', async () => {
  const g = gluggi({ stillingar: { branding: BRANDING } }); g.window.DB = grunnur(GOGN);
  assert.strictEqual(await g.U.print(5), undefined, 'skilagildið er óbreytt');
  const gl = g.bunir.filter(b => b.id === '_us-modal'); assert.strictEqual(gl.length, 1, 'einn gluggi opnaður');
  const skjal = gl[0].querySelector('#_us-frame').srcdoc;
  assert.ok(skjal.includes('class="sida"') && skjal.includes('<h1>R-000044</h1>'));
  const t = an(skjal);
  for (const s of ['S0007', 'Léttvatn 9 L', 'Kaffistofa', '15 bar', 'Dæmi ehf.', 'kt. 000000-0000 · sími 555 0001', 'Prófgata 1', 'Dæmi þjónusta ehf.', '12.400 kr', 'Starfsmaður: Prófari']) assert.ok(t.includes(s), 'vantar: ' + s);
  assert.match(gl[0].innerHTML, /id="_us-print"[\s\S]*id="_us-close"[\s\S]*<iframe id="_us-frame"[^>]*sandbox="allow-same-origin allow-modals allow-scripts"/, 'glugginn sjálfur er óbreyttur');
});

test('print(): sala án verkliða fær línurnar úr sölunni eins og áður; með neyðarrofanum opnast gamla skjalið', async () => {
  const g = gluggi({ stillingar: { branding: BRANDING } }); g.window.DB = grunnur(GOGN);
  await g.U.print(6);
  const t = an(g.bunir.filter(b => b.id === '_us-modal')[0].querySelector('#_us-frame').srcdoc);
  assert.ok(t.includes('Yfirferð slökkvitækis') && /2× á 5[.,]000 kr/.test(t) && t.includes('Tæki sem voru þjónustuð (1)'));
  const n = gluggi({ stillingar: { branding: BRANDING, skjalasnid: { gamalt: true } } }); n.window.DB = grunnur(GOGN);
  await n.U.print(5);
  const gamalt = n.bunir.filter(b => b.id === '_us-modal')[0].querySelector('#_us-frame').srcdoc;
  assert.match(gamalt, /font-family:\s*Arial/); assert.ok(gamalt.includes('S0007') && !gamalt.includes('class="sida'));
});

test('print(): sala sem finnst ekki segir það og opnar engan glugga (óbreytt)', async () => {
  const g = gluggi(); g.window.DB = grunnur(GOGN);
  await g.U.print(999);
  assert.strictEqual(g.bunir.filter(b => b.id === '_us-modal').length, 0); assert.match(g.vidvaranir[0], /^Sala fannst ekki/);
});
