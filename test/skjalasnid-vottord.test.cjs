// Þjónustuvottorð (35) í nýja skjalasniðinu (604) — 30.12.2026.
// Keyrsla: node --test test/skjalasnid-vottord.test.cjs. Öll nöfn, númer og tölur hér eru tilbúin; ekkert fer á netið né í grunn.
//
// Það sem prófin verja:
//   1. Nýja skjalið ber SAMA efni og það gamla: númer, viðskiptavinur, þjónustudagur, tæknimaður, tækjafjöldi, tækjatafla (sjö dálkar),
//      athugasemdir aðeins þegar þær eru skráðar, undirskrift, stimpill og fótur.
//   2. Skjalið er sýnt og prentað sem HEILT skjal í eigin ramma (eigin stílar), ekki með @media print á aðalsíðunni.
//   3. Varaleiðin: án 604, með neyðarrofanum eða þegar smíðin bregst opnast gamla vottorðið og prentast eins og áður.
//   4. Takkinn sem kallar á vottorðið og útflutningurinn (show, openForCompany, openForUnits) standa óbreytt.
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
const s35 = les('js/patches/35-service-certificate.js');

// Gluggi með litlu gervi-DOM: hnútar muna börn, innerHTML og onclick, og getElementById finnur það sem var hengt á body.
function gluggi(o) {
  o = o || {};
  const bunir = [], teljari = { gluggaprent: 0, rammaprent: 0 };
  const hnutur = t => { const h = { tagName: t || '', style: {}, dataset: {}, born: [], appendChild(c) { h.born.push(c); c._tengt = true; return c; }, setAttribute(k, v) { (h.eig = h.eig || {})[k] = v; }, remove() {}, addEventListener(k, fn) { (h.hlustarar = h.hlustarar || {})[k] = fn; },
    querySelector: () => null, querySelectorAll: () => [] };
    if (t === 'iframe') h.contentWindow = { focus() {}, print() { teljari.rammaprent++; } };
    return h; };
  const body = Object.assign(hnutur('body'), { classList: { contains: () => false } });
  const document = { getElementById: id => bunir.find(b => b.id === id && b._tengt) || null, createElement: t => { const h = hnutur(t); bunir.push(h); return h; }, addEventListener() {}, head: hnutur('head'),
    querySelectorAll: () => [], documentElement: { dataset: {}, appendChild() {} }, body };
  const vandamal = [];
  const window = { addEventListener() {}, location: { origin: 'https://example.is' }, logProblem: (k, t) => vandamal.push(k + ': ' + t), print() { teljari.gluggaprent++; },
    AppSettings: { path: l => (o.stillingar || {})[l] } };
  const ctx = { window, document, console: { log() {}, warn() {}, error() {} }, setTimeout: (fn, ms) => { if (ms === 50) Promise.resolve().then(fn); return 0; }, clearTimeout() {}, Promise, Date, URL, Blob, atob, btoa, Math,
    MutationObserver: function () { return { observe() {}, disconnect() {} }; }, alert() {} };
  vm.createContext(ctx);
  if (!o.an602) vm.runInContext(s602, ctx);
  if (!o.an604) vm.runInContext(s604, ctx);
  vm.runInContext(s35, ctx);
  return { window, document, vandamal, bunir, teljari, C: window.ServiceCert };
}
const G = gluggi(), C = G.C;
const an = h => h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/data:[^"')]+/g, '').replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ');
const MAN = ['janúar', 'febrúar', 'mars', 'apríl', 'maí', 'júní', 'júlí', 'ágúst', 'september', 'október', 'nóvember', 'desember'];
const langt = iso => { const d = iso ? new Date(iso) : new Date(); return d.getDate() + '. ' + MAN[d.getMonth()] + ' ' + d.getFullYear(); };

const TAEKI = [
  { serial: 'S0001', type: 'Léttvatn', size: '6 L', pressure: 15, next_insp: '2027-12-30T12:00:00Z' },
  { serial: 'S0002', tegund: 'Duft', sterd: '6 kg', weight_ok: false, result: 'Fail: þrýstingur' },
  { serial: 'S0003', type: 'CO2', size: '2 kg', nidurstada: 'Í lagi eftir hleðslu' }
];
const efni = v => Object.assign({ certNum: 'V-2026-0000', customer: 'Dæmi ehf.', address: 'Prófgata 1, 000 Prófbær', units: TAEKI, technician: 'Prófari',
  notes: 'Öll tæki yfirfarin.\nNæst að ári.', serviceDate: '2026-12-30T12:00:00Z', nextInsp: '2027-06-30T12:00:00Z' }, v || {});

test('skráin hleðst; útflutningurinn er óbreyttur og smiðirnir prófanlegir', () => {
  for (const k of ['show', 'openForCompany', 'openForUnits']) assert.strictEqual(typeof C[k], 'function', k);
  for (const k of ['nyttHtml', 'gamlaHtml']) assert.strictEqual(typeof C[k], 'function', k);
});

test('nýja útlitið ber allt efni gamla vottorðsins', () => {
  const e = efni(), h = C.nyttHtml(e), t = an(h), g = an(C.gamlaHtml(e));
  assert.match(h, /^<!DOCTYPE html>/); assert.ok(h.includes('class="sida"'), 'skjalið er í sniðinu');
  assert.ok(h.includes('<div class="eb">Brunakerfi · Skoðun og þjónusta</div><h1>Þjónustuvottorð</h1>'));
  assert.ok(h.includes('Nr. <b>V-2026-0000</b>'));
  for (const s of ['Slökkvitæki ehf', 'Brunakerfi · Skoðun og þjónusta', 'Þjónustuvottorð', 'Nr. V-2026-0000', 'Viðskiptavinur', 'Dæmi ehf.', 'Prófgata 1, 000 Prófbær',
    'Þjónusta', 'Þjónustudagur ' + langt('2026-12-30T12:00:00Z'), 'Tæknimaður Prófari', 'Tæki skoðuð 3 stk.',
    'Raðnúmer', 'Tegund', 'Stærð', 'Þrýstingur', 'Þyngd', 'Niðurstaða', 'Næsta skoðun',
    'S0001', 'Léttvatn', '6 L', '15 bar', 'Í lagi', langt('2027-12-30T12:00:00Z'), 'S0002', 'Duft', '6 kg', 'Fail: þrýstingur', langt('2027-06-30T12:00:00Z'), 'S0003', 'CO2', '2 kg', 'Í lagi eftir hleðslu',
    'Athugasemdir', 'Öll tæki yfirfarin.', 'Næst að ári.', 'Undirskrift tæknimanns', 'Stimpill', 'Slökkvitæki ehf · Útgefið ' + langt(), 'Vottorð nr. V-2026-0000']) {
    assert.ok(t.includes(s), 'nýja skjalið vantar: ' + s); assert.ok(g.includes(s), 'gamla skjalið bar ekki: ' + s);
  }
  // pillan í hausnum ber útgáfudaginn, sama dag og fótlínan (sniðið bætir „síða N af M“ við hana á margra síðna vottorði)
  assert.ok(h.includes('<div class="pi" data-d="' + langt() + '">' + langt() + '</div>'), 'útgáfudagur í pillunni');
});

test('taflan: sjö dálkar, þyngd sem hak eða rautt merki, fall í niðurstöðu er rautt, næsta skoðun af tækinu eða sameiginleg', () => {
  const h = C.nyttHtml(efni());
  const hausar = (/<thead><tr>([\s\S]*?)<\/tr><\/thead>/.exec(h)[1].match(/<th[^>]*>[^<]*<\/th>/g) || []).map(x => x.replace(/<[^>]+>/g, ''));
  assert.deepStrictEqual(hausar, ['Raðnúmer', 'Tegund', 'Stærð', 'Þrýstingur', 'Þyngd', 'Niðurstaða', 'Næsta skoðun']);
  const radir = /<tbody>([\s\S]*?)<\/tbody>/.exec(h)[1].split('</tr>').filter(Boolean), reitir = r => r.split('</td>').filter(x => /<td/.test(x));
  assert.strictEqual(radir.length, 3); radir.forEach(r => assert.strictEqual(reitir(r).length, 7));
  const [a, b, c] = radir.map(reitir);
  assert.ok(/<svg class="hak"/.test(a[4]) && !/class="ek"/.test(a[4]), 'þyngd í lagi: hak');
  assert.ok(/class="ek"/.test(b[4]) && !/<svg/.test(b[4]), 'þyngd ekki í lagi: rautt merki');
  assert.ok(/class="ek"/.test(b[5]) && /Fail: þrýstingur/.test(b[5]), 'niðurstaða sem ber „fail" er rauð');
  assert.ok(!/class="ek"/.test(a[5]) && /Í lagi/.test(a[5]) && !/class="ek"/.test(c[5]));
  assert.ok(/>—$/.test(b[3]) && />—$/.test(c[3]) && />15 bar$/.test(a[3]), 'þrýstingur: gildi + bar, annars strik');
  assert.ok(a[6].endsWith(langt('2027-12-30T12:00:00Z')) && b[6].endsWith(langt('2027-06-30T12:00:00Z')), 'dagsetning tækisins gengur fyrir þeirri sameiginlegu');
  assert.ok(/<td[^>]*>$/.test(reitir(/<tbody>([\s\S]*?)<\/tbody>/.exec(C.nyttHtml(efni({ nextInsp: '' })))[1].split('</tr>')[1])[6]), 'hvorug til: auður reitur');
});

test('reitir sem prentast aðeins þegar þeir eru fylltir', () => {
  const h = C.nyttHtml(efni({ certNum: '', customer: '', address: '', units: [], technician: '', notes: '', serviceDate: '' })), t = an(h);
  assert.ok(h.includes('Nr. <b>—</b>') && t.includes('Vottorð nr. —'));
  assert.ok(t.includes('Viðskiptavinur —') && !t.includes('Prófgata'));
  assert.ok(t.includes('Þjónustudagur ' + langt()), 'þjónustudagur er dagurinn í dag þegar hann er ekki gefinn');
  assert.ok(t.includes('Tæknimaður —') && t.includes('Tæki skoðuð 0 stk.') && t.includes('Engin tæki skráð'));
  assert.ok(!t.includes('Athugasemdir'), 'athugasemdakortið prentast aðeins þegar athugasemd er skráð');
  assert.ok(an(C.gamlaHtml(efni({ units: [] }))).includes('Engin tæki skráð'));
});

test('texti úr gögnunum er alltaf afmáður', () => {
  const h = C.nyttHtml(efni({ customer: '<script>alert(1)</script>', address: '<b>x</b>', technician: '<i>t</i>', notes: '<u>n</u>', certNum: 'V-<1>',
    units: [{ serial: '<a>', type: '<img src=x>', size: '<p>', pressure: '<s>1</s>', result: '<em>fail</em>' }] }));
  assert.ok(!/<script>alert|<b>x<\/b>|<i>t<\/i>|<u>n<\/u>|<a>|<img src=x>|<p>|<s>1<\/s>|<em>/.test(h));
  assert.ok(h.includes('&lt;script&gt;alert(1)&lt;/script&gt;') && h.includes('&lt;s&gt;1&lt;/s&gt; bar'));
  assert.strictEqual((h.match(/<script>/g) || []).length, 1, 'aðeins snið-skriftan');
});

const rammi = g => g.document.getElementById('cert-print-frame');

test('show(): vottorðið opnast sem heilt skjal í eigin ramma og prentast þaðan', () => {
  const g = gluggi();
  assert.strictEqual(g.C.show(efni({ certNum: undefined })), undefined, 'skilagildið er óbreytt');
  const f = rammi(g); assert.ok(f, 'yfirlagið er til'); assert.strictEqual(f.style.display, 'block');
  const fr = f.born.find(b => b.tagName === 'iframe'); assert.ok(fr, 'skjalið er í ramma');
  assert.match(fr.srcdoc, /^<!DOCTYPE html>/); assert.ok(fr.srcdoc.includes('class="sida"') && fr.srcdoc.includes('<h1>Þjónustuvottorð</h1>'));
  const nr = /Nr\. <b>(V-\d{4}-\d{4})<\/b>/.exec(fr.srcdoc); assert.ok(nr, 'vottorðsnúmer: V-ár-fjórir tölustafir, eins og áður');
  assert.ok(an(fr.srcdoc).includes('Vottorð nr. ' + nr[1]), 'sama númer í haus og fæti');
  const takkar = f.born.find(b => b.className === 'cert-print-actions'); assert.ok(takkar, 'takkarnir eru á sínum stað');
  assert.strictEqual(takkar.born.length, 2); assert.strictEqual(takkar.born[0].textContent, '🖨 Prenta / Vista PDF'); assert.strictEqual(takkar.born[1].textContent, '✕ Loka');
  takkar.born[0].onclick();
  assert.deepStrictEqual(g.teljari, { gluggaprent: 0, rammaprent: 1 }, 'prentað úr rammanum, ekki aðalsíðunni');
  takkar.born[1].onclick(); assert.strictEqual(f.style.display, 'none');
  assert.strictEqual(g.vandamal.length, 0);
});

test('show(): án sniðsins eða með neyðarrofanum opnast gamla vottorðið og prentast eins og áður', () => {
  for (const o of [{ an604: true }, { an602: true }, { stillingar: { skjalasnid: { gamalt: true } } }]) {
    const g = gluggi(o); g.C.show(efni());
    const f = rammi(g); assert.ok(f, JSON.stringify(o));
    assert.ok(f.innerHTML.includes('class="cert-page"') && f.innerHTML.includes('Dæmi ehf.') && !f.innerHTML.includes('class="sida'), JSON.stringify(o));
    assert.ok(!f.born.some(b => b.tagName === 'iframe'), 'enginn rammi í gömlu leiðinni');
    const takkar = f.born.find(b => b.className === 'cert-print-actions');
    assert.match(takkar.innerHTML, /<button onclick="window\.print\(\)"[^>]*>🖨 Prenta \/ Vista PDF<\/button>/);
    assert.strictEqual(g.vandamal.length, 0);
  }
});

test('show(): bregðist smíðin í nýja útlitinu opnast gamla vottorðið og atvikið er skráð', () => {
  const g = gluggi(); g.window.Skjalasnid.skjal = () => { throw new Error('bilun í sniði ' + 'x'.repeat(300)); };
  g.C.show(efni());
  const f = rammi(g);
  assert.ok(f.innerHTML.includes('class="cert-page"') && !f.born.some(b => b.tagName === 'iframe'));
  assert.strictEqual(g.vandamal.length, 1); assert.match(g.vandamal[0], /^skjalasnid_pdf_brast: þjónustuvottorð V-\d{4}-\d{4}: bilun í sniði/);
  assert.ok(g.vandamal[0].length <= 'skjalasnid_pdf_brast: þjónustuvottorð V-2026-0000: '.length + 160);
});

test('show(): kemst efnið ekki á blaðið (kort stærra en heil síða) tekur gamla vottorðið við og atvikið er skráð', async () => {
  // Sniðið í rammanum merkir síðu sem flæðir yfir með data-of. Þá klipptist texti af prentuðu vottorði: gamla skjalið flæðir sjálft á fleiri blöð.
  const opna = yfir => { const g = gluggi(); g.C.show(efni()); const f = rammi(g), fr = f.born.find(b => b.tagName === 'iframe');
    fr.contentDocument = { fonts: { ready: Promise.resolve() }, querySelector: s => (yfir && s === '.sida[data-of]' ? {} : null) }; return { g, f, fr }; };
  const bida = () => new Promise(r => setImmediate(r));
  let a = opna(true); assert.strictEqual(typeof (a.fr.hlustarar || {}).load, 'function', 'ramminn er skoðaður þegar hann hefur hlaðist');
  a.fr.hlustarar.load();
  assert.ok(String(a.f.innerHTML).includes('class="cert-page"'), 'gamla vottorðið tekur við strax við hleðslu'); assert.strictEqual(a.f.style.display, 'block'); await bida();
  assert.strictEqual(a.g.vandamal.length, 1); assert.match(a.g.vandamal[0], /^skjalasnid_pdf_brast: þjónustuvottorð V-\d{4}-\d{4}: /);
  // yfirflæði sem kemur fyrst í ljós þegar letrið lendir (sniðið í skjalinu mælir þá aftur): athugað aftur skömmu síðar
  a = opna(false); let komid = false; a.fr.contentDocument.querySelector = s => (komid && s === '.sida[data-of]' ? {} : null);
  a.fr.hlustarar.load(); assert.ok(!String(a.f.innerHTML || '').includes('cert-page'), 'ekkert yfirflæði við hleðslu'); komid = true; await bida();
  assert.ok(String(a.f.innerHTML).includes('class="cert-page"'), 'gamla vottorðið tekur við eftir að letrið lenti'); assert.strictEqual(a.g.vandamal.length, 1);
  // komist allt fyrir gerist ekkert
  a = opna(false); a.fr.hlustarar.load(); await bida();
  assert.ok(!String(a.f.innerHTML || '').includes('cert-page')); assert.strictEqual(a.g.vandamal.length, 0);
  // hafi glugganum verið lokað á meðan er hann ekki opnaður aftur
  a = opna(true); a.f.born.find(b => b.className === 'cert-print-actions').born[1].onclick(); a.fr.hlustarar.load(); await bida();
  assert.strictEqual(a.f.style.display, 'none'); assert.ok(!String(a.f.innerHTML || '').includes('cert-page')); assert.strictEqual(a.g.vandamal.length, 0);
  // og eldri rammi sem lýkur hleðslu eftir að nýtt vottorð var opnað hróflar ekki við því nýja
  a = opna(true); const gamli = a.fr; a.g.C.show(efni()); const nyi = a.f.born.filter(b => b.tagName === 'iframe').pop(); assert.notStrictEqual(nyi, gamli);
  gamli.hlustarar.load(); await bida();
  assert.ok(!String(a.f.innerHTML || '').includes('cert-page')); assert.strictEqual(a.g.vandamal.length, 0);
});

test('show(): gamla leiðin á eftir þeirri nýju skilur engan ramma eftir (sama yfirlag er notað aftur)', () => {
  const g = gluggi(); g.C.show(efni());
  assert.ok(rammi(g).born.some(b => b.tagName === 'iframe'));
  assert.match(s35, /frame\.innerHTML = buildCert\(/, 'gamla leiðin yfirskrifar innihald yfirlagsins');
  assert.match(s35, /frame\.innerHTML = '';/, 'nýja leiðin tæmir yfirlagið áður en ramminn fer inn');
});

test('openForUnits og openForCompany senda sama efni áfram og áður', async () => {
  const g = gluggi(); g.C.openForUnits(TAEKI, 'Dæmi ehf.', 'Prófgata 1', 'Prófari', 'Ath.');
  let t = an(rammi(g).born.find(b => b.tagName === 'iframe').srcdoc);
  for (const s of ['Dæmi ehf.', 'Prófgata 1', 'Tæknimaður Prófari', 'S0003', 'Ath.']) assert.ok(t.includes(s), s);
  const kall = [];
  g.window.DB = { sb: { from: tafla => ({ select: d => ({ eq: (k, v) => ({ order: async r => { kall.push([tafla, d, k, v, r]); return { data: [{ serial: 'S0009', type: 'Duft', size: '2 kg', pressure: 12, next_insp: '2027-01-15T12:00:00Z' }] }; } }) }) }) } };
  assert.strictEqual(await g.C.openForCompany('Dæmi ehf.', 'Prófgata 1', 'Prófari'), undefined);
  assert.deepStrictEqual(kall, [['uttaeki', 'serial,type,size,pressure,next_insp,last_insp,notes', 'client', 'Dæmi ehf.', 'serial']], 'sama fyrirspurn og áður');
  t = an(rammi(g).born.filter(b => b.tagName === 'iframe').pop().srcdoc);
  for (const s of ['S0009', 'Duft', '2 kg', '12 bar', langt('2027-01-15T12:00:00Z'), 'Tæki skoðuð 1 stk.']) assert.ok(t.includes(s), s);
});

test('takkinn sem kallar á vottorðið er ósnertur', () => {
  const f = s35.slice(s35.indexOf('// ── Inject cert button into company detail panels'), s35.indexOf('window.ServiceCert ='));
  assert.ok(f.includes("nyirHnutar(skr, '.company-detail-panel, [data-company-id], [data-co-id][data-company-nafn], [data-co-id][data-nafn]').forEach(panel => {"));
  assert.ok(f.includes("btn.className = 'cert-inject-btn btn btn-outline btn-sm';") && f.includes("btn.innerHTML = '🖨 Þjónustuvottorð';"));
  assert.ok(f.includes("btn.onclick = () => openForCompany(name, panel.dataset.address||'', '');"));
  assert.ok(f.includes("const actions = panel.querySelector('.panel-actions, .detail-actions, .btn-row');") && f.includes('obs.observe(document.body, { childList: true, subtree: true });'));
  assert.ok(s35.includes('body > *:not(#cert-print-frame) { display: none !important; }'), 'prentstílar gömlu leiðarinnar standa');
});
