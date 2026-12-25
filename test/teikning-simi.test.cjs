// 24.12.2026 (Agnar, úr síma): „Náði ekki í myndina“, „Fann ekki húsið“ og 20+ s bið í Teikning. Hvert próf er ein rót.
//   node --test test/teikning-simi.test.cjs
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), { pathToFileURL } = require('node:url');
const ROT = path.join(__dirname, '..'), F = path.join(ROT, 'netlify', 'functions');
const les = (p) => fs.readFileSync(path.join(ROT, p), 'utf8').replace(/\r\n/g, '\n');

// <img> sem man allar slóðir; onerror er skráður eins og í vafra (staða hlustarans = þegar hann er fyrst settur)
class Mynd extends EventTarget {
  constructor() { super(); this.slodir = []; this._oe = null; this._f = (e) => this._oe && this._oe.call(this, e); }
  get onerror() { return this._oe; }
  set onerror(f) { if (f && !this._oe) this.addEventListener('error', this._f); if (!f && this._oe) this.removeEventListener('error', this._f); this._oe = f; }
  get src() { return this.slodir[this.slodir.length - 1] || ''; }
  set src(v) { this.slodir.push(v); }
  brestur() { this.dispatchEvent(new Event('error', { cancelable: true })); }
  kemur() { this.dispatchEvent(new Event('load')); }
}
function lett() {
  const w = { URL, Event, setTimeout, clearTimeout, console, decodeURIComponent, encodeURIComponent, String, Math, location: { href: 'https://x.test/' }, matchMedia: () => ({ matches: true }),
    navigator: {}, document: { getElementById: () => null }, SUPABASE_URL: 'https://s.test', TeiknGaedi: { bindSrc: (i, u) => { i.src = u; } } };
  w.window = w; vm.createContext(w); vm.runInContext(les('js/patches/558-teikning-lett.js'), w); return w;
}
const JPEG = '/.netlify/functions/teikn-mynd?url=' + encodeURIComponent('https://skjalasafn.reykjavik.is/a/b.tif.info');

for (const rod of ['á undan', 'á eftir']) test('sími án létts eintaks sækir JPEG-ið þótt onerror sé sett ' + rod + ' bindSrc', () => {
  const w = lett(), i = new Mynd(); let villur = 0; const f = () => { villur++; };
  if (rod === 'á undan') i.onerror = f;
  w.TeiknGaedi.bindSrc(i, JPEG);
  if (rod === 'á eftir') i.onerror = f;
  assert.match(i.src, /-l70\.webp$/);
  i.brestur();
  assert.equal(i.src, JPEG); assert.equal(villur, 0, 'varaleiðin er ekki villa');
  i.brestur();
  assert.equal(villur, 1, 'JPEG-ið brást líka → sagt frá einu sinni'); assert.equal(i.slodir.length, 2);
});
test('ný hleðsla á sama <img> tekur ekki við varaleið þeirrar fyrri', () => {
  const w = lett(), i = new Mynd(), b = JPEG.replace('b.tif', 'c.tif'); let villur = 0; i.onerror = () => { villur++; };
  w.TeiknGaedi.bindSrc(i, JPEG); w.TeiknGaedi.bindSrc(i, b);
  i.brestur(); assert.equal(i.src, b); i.brestur(); assert.equal(villur, 1);
});
test('onerror er tengt áður en forskoðunin sækir myndina', () => {
  const s = les('js/patches/374-teikning-saekja.js'), f = s.slice(s.indexOf('async function teiknaStor()'), s.indexOf('function byggjaRond()'));
  assert.ok(f.indexOf('im.onerror =') > 0 && f.indexOf('im.onerror =') < f.indexOf('im.src ='));
});
test('tóm aðalslóð í röðinni: fyrsta hæðin gildir', () => {
  const s = les('js/patches/375-teikning-vistun.js'), a = s.indexOf('  function adalslod(row) {');
  const w = {}; vm.createContext(w); vm.runInContext(s.slice(a, s.indexOf('\n  }\n', a) + 5) + '\nthis.f = adalslod;', w);
  assert.equal(w.f({ image_url: null, haedir: [{ image_url: '/a' }, { image_url: '/b' }] }), '/a');
  // 24.12.2026: hæðin ræður þegar reitirnir stangast á — merkin og skurðurinn tilheyra teikningu hæðarinnar
  assert.equal(w.f({ image_url: '/x', haedir: [{ image_url: '/a' }] }), '/a');
  assert.equal(w.f({ image_url: '/x', haedir: [{ image_url: null }] }), '/x');
  assert.equal(w.f({ image_url: null, haedir: null }), null); assert.equal(w.f(null), null);
  assert.doesNotMatch(s.slice(s.indexOf('function beitaAServer')), /url = row\.image_url/);
});
test('sama hús þekkist þótt gatan sé beygð, en aldrei annað númer, bókstafur eða póstnúmer', () => {
  const s = les('js/patches/374-teikning-saekja.js'), a = s.indexOf('  function husLykill(');
  const w = {}; vm.createContext(w); vm.runInContext(s.slice(a, s.indexOf('\n  }\n', a) + 5) + '\nthis.f = husLykill;', w);
  const k = w.f('Hjallahraun 4, 220 Hafnarfjörður');
  assert.ok(k); assert.equal(w.f('Hjallahrauni 4, 220 Hafnarfirði'), k); assert.equal(w.f('Hjallahraun 4', '220'), k);
  assert.equal(w.f('Norðurhellu 17, 221'), w.f('Norðurhella 17', '221')); assert.equal(w.f('Suðurgötu 72, 220'), w.f('Suðurgata 72, 220'));
  for (const annad of ['Hjallahraun 4a, 220', 'Hjallahraun 14, 220', 'Hjallahraun 4, 210', 'Hjallabraut 4, 220', 'Hjallahraun 4-6, 220']) assert.notEqual(w.f(annad), k, annad);
  assert.equal(w.f('Hjallahraun 4'), '', 'án póstnúmers er ekkert fullyrt'); assert.equal(w.f('Hjallahraun, 220'), '');
});

const Hlid = require(path.join(F, '_starfshlid.cjs')), Spegill = require(path.join(F, '_teikn-spegill.cjs'));
Hlid.vefHlid = async () => null;
const medFetch = async (f, g) => { const a = global.fetch; global.fetch = f; try { return await g(); } finally { global.fetch = a; } };
const js = (o, s) => new Response(JSON.stringify(o), { status: s || 200, headers: { 'content-type': 'application/json' } });
test('lokað teikningasafn: listinn segir það, en þegir ef önnur hús skila teikningum', async () => {
  for (const lokad of [true, false]) {
    const { default: fall } = await import(pathToFileURL(path.join(F, 'teikn-listi.js')).href + '?p=' + lokad);
    const r = await medFetch(async (u) => { u = String((u && u.url) || u); if (/landnr=204728/.test(u)) return js({ results: lokad ? [] : [{ infoUrl: 'https://t/a.pdf' }] }); if (/map\.is/.test(u)) return new Response('', { status: 500 }); return js({ results: [] }); },
      () => fall(new Request('https://x.test/?landnr=120869&heitinr=1028543&svf=1400')));
    const d = await r.json(); assert.equal(d.safnLokad, lokad ? 'Hafnarfjörður' : undefined);
    assert.match(r.headers.get('Netlify-CDN-Cache-Control'), lokad ? /s-maxage=600$/ : /s-maxage=86400/);
  }
});
test('blað frá lokuðum teikningavef: sagt frá strax, ekki lofað innan mínútu', async () => {
  const slod = 'https://teikningar.hafnarfjordur.is/data/x.pdf', f = process.env.SUPABASE_SERVICE_ROLE_KEY; process.env.SUPABASE_SERVICE_ROLE_KEY = 'prof';
  try {
    const b = await medFetch(async () => js([{ villa: 'teikningavefurinn er lokaður (vefsíða í stað skjals)' }], 201), () => Spegill.skraIBidrod(slod));
    assert.equal(b, 'lokad'); assert.match(Spegill.villaTexti(slod, 403, b), /lokaður/);
    assert.equal(await medFetch(async () => js([{ villa: null }], 201), () => Spegill.skraIBidrod(slod)), true);
    assert.equal(await medFetch(async () => js({}, 500), () => Spegill.skraIBidrod(slod)), false);
  } finally { if (f === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY = f; }
});
test('neðri stikan víkur fyrir teikningaglugganum í síma', () => {
  assert.match(les('js/patches/440-kyrrd.js'), /setja\('gluggi-yfir',[^\n]*fp\.classList\.contains\('open'\)/);
});
