// Fylgimyndir á hverri þjónustu + myndstaðfesting (590, 27.12.2026). Keyrsla: node --test test/thjonustu-fylgimyndir.test.cjs
//
// Agnar 27.12.2026: „bæta við fylgiskjali neðst, sem sýnir þá lítið thumbnails" · „þetta verða frekar fylgimyndir" ·
// „Staðfest á mynd. Sem síðan ættu að geta sameinast í eitt fylgiskjal sem myndstaðfesting".
//
// Það sem má aldrei bila:
//   1. aðeins myndir ÞESSARAR þjónustu (kerfi) á ÞESSU félagi birtast; úrelt (leyst_af) og skýrslur/reikningar ekki;
//   2. skráarheiti úr gögnunum eru alltaf afmáð (aldrei HTML) og HTML-strengurinn ber enga slóð (stöðugur → 450 endurteiknar ekki að óþörfu);
//   3. „Sameina" birtist aðeins þegar mynd er til; myndstaðfesting er EKKI mynd (fer ekki aftur inn í næstu sameiningu);
//   4. PDF-rúðunetið: 6 á síðu, enginn reitur utan síðu, engir tveir reitir skarast, hlutföll mynda haldast;
//   5. teikna() skrifar hverja mynd nákvæmlega einu sinni og réttan fjölda síðna, Latin-1-örugg.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SKRA = path.join(__dirname, '..', 'js', 'patches', '590-thjonustu-fylgimyndir.js');
const KODI = fs.readFileSync(SKRA, 'utf8');

function hlada(listi) {
  const win = {
    CompanyAttachments: { list: () => listi || [] },
    console: { log() {}, warn() {} },
    addEventListener() {}, removeEventListener() {}
  };
  const doc = {
    getElementById: () => ({}), createElement: () => ({ style: {}, appendChild() {} }), head: { appendChild() {} },
    addEventListener() {}, querySelectorAll: () => [], body: { appendChild() {} }
  };
  win.window = win; win.document = doc;
  vm.runInNewContext(KODI, Object.assign(win, { document: doc, console: win.console, URL, Date, Math }), { filename: '590' });
  return win.ThjonustuFylgimyndir;
}
const mynd = (id, extra) => Object.assign({ id, name: id + '.jpg', path: 'company_attachments/1/' + id + '.jpg', content_type: 'image/jpeg', uploaded_at: '2026-12-27T10:00:00Z', kerfi: 'neydarlysing', fylgi: 'mynd' }, extra || {});

test('skráin finnst og hleðst', () => { assert.ok(hlada([]), 'ThjonustuFylgimyndir vantar'); });

test('myndir(): aðeins þessi þjónusta, ekki úrelt, ekki skjöl, ekki myndstaðfesting', () => {
  const T = hlada([
    mynd('a'),
    mynd('b', { kerfi: 'utljos' }),                                   // önnur þjónusta
    mynd('c', { leyst_af: 'nýrra' }),                                 // úrelt
    mynd('d', { name: 'skyrsla.pdf', content_type: 'application/pdf' }), // ekki mynd
    mynd('e', { fylgi: 'myndstadfesting', name: 'Myndstadfesting.pdf', content_type: 'application/pdf' }),
    mynd('f', { path: '' }),                                          // skráning án skjals
    { id: 'g', name: 'g.jpg', path: 'p/g.jpg', content_type: 'image/jpeg' } // engin þjónusta
  ]);
  assert.deepEqual(T.myndir(1, 'neydarlysing').map((f) => f.id), ['a']);
  assert.deepEqual(T.stadfestingar(1, 'neydarlysing').map((f) => f.id), ['e']);
  assert.deepEqual(T.myndir(1, 'utljos').map((f) => f.id), ['b']);
});

test('html(): reitur með haus, takka, smámyndum; afmáður texti; engin slóð í strengnum', () => {
  const T = hlada([mynd('a', { name: '<img src=x onerror=alert(1)>.jpg' }), mynd('b')]);
  const h = T.html(1, 'neydarlysing');
  assert.match(h, /data-tfs-blokk data-fid="1" data-kerfi="neydarlysing"/);
  assert.match(h, /Fylgimyndir/);
  assert.match(h, /\+ Bæta við mynd/);
  assert.match(h, /Sameina í myndstaðfestingu/);
  assert.equal((h.match(/kt-fylgi-mynd"/g) || []).length, 2, 'ein smámynd á mynd');
  assert.ok(!/<img src=x/.test(h), 'skráarheiti má aldrei verða HTML');
  assert.ok(/&lt;img src=x onerror=alert\(1\)&gt;/.test(h));
  // aðeins sjálf eigindin skoðuð (gildi í gæsalöppum sleppt) — skráarheitið má innihalda orðið „src=" afmáð
  assert.ok(!/<img\b(?:[^>"]|"[^"]*")*\ssrc=/.test(h), 'strengurinn ber enga slóð — hydrate() setur hana eftir á');
  assert.match(h, /<img data-tfs-slod="company_attachments\/1\/a\.jpg"/, 'slóðin í geymslunni er aðeins í data-eigind');
  assert.equal(h, T.html(1, 'neydarlysing'), 'sami listi → sami strengur');
});

test('html(): „Sameina" birtist aðeins þegar mynd er til; tómt ástand er lítið', () => {
  const tom = hlada([]).html(7, 'reyklosun');
  assert.ok(!/Sameina/.test(tom) && !/kt-fylgi-rod/.test(tom));
  assert.match(tom, /\+ Bæta við mynd/);
  assert.equal(hlada([]).html(0, 'x'), '', 'ógilt félag → ekkert');
});

test('html(): myndstaðfesting birtist sem skjal með dagsetningu og fjölda, ekki sem smámynd', () => {
  const T = hlada([mynd('a'), mynd('e', { fylgi: 'myndstadfesting', name: 'Myndstadfesting.pdf', content_type: 'application/pdf', mynda_fjoldi: 3, uploaded_at: '2026-12-27T11:00:00Z' })]);
  const h = T.html(1, 'neydarlysing');
  assert.match(h, /Myndstaðfesting · 27\/12\/2026 · 3 myndir/);
  assert.equal((h.match(/kt-fylgi-mynd"/g) || []).length, 1);
});

test('rutnet(): 6 á síðu, 2 síður fyrir 7, allt innan síðu og ekkert skarast', () => {
  const T = hlada([]), S = T.SIDA;
  const r = T.rutnet(7);
  assert.equal(r.length, 7);
  assert.deepEqual([...new Set(r.map((x) => x.sida))], [0, 1]);
  assert.equal(r.filter((x) => x.sida === 0).length, 6);
  r.forEach((x) => {
    assert.ok(x.x >= S.M - 0.01 && x.x + x.w <= S.W - S.M + 0.01, 'innan hliðarbrúna');
    assert.ok(x.y >= (x.sida === 0 ? S.TOPP1 : S.TOPP2) - 0.01 && x.y + x.h + S.TEXTI <= S.H - S.FOT + 0.01, 'innan síðu ofan við fót');
    assert.ok(x.w > 100 && x.h > 100, 'nothæf stærð');
  });
  for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) {
    if (r[i].sida !== r[j].sida) continue;
    const a = r[i], b = r[j];
    assert.ok(a.x + a.w <= b.x + 0.01 || b.x + b.w <= a.x + 0.01 || a.y + a.h + S.TEXTI <= b.y + 0.01 || b.y + b.h + S.TEXTI <= a.y + 0.01, 'reitir ' + i + ' og ' + j + ' skarast');
  }
});

test('passa(): hlutföll haldast og myndin er miðjuð í reitnum', () => {
  const T = hlada([]);
  const reitur = { x: 100, y: 200, w: 250, h: 200 };
  [[4000, 3000], [3000, 4000], [500, 500], [1400, 200]].forEach(([w, h]) => {
    const p = T.passa(w, h, reitur);
    assert.ok(Math.abs(p.w / p.h - w / h) < 1e-9, 'hlutfall ' + w + '×' + h);
    assert.ok(p.x >= reitur.x - 1e-9 && p.x + p.w <= reitur.x + reitur.w + 1e-9 && p.y >= reitur.y - 1e-9 && p.y + p.h <= reitur.y + reitur.h + 1e-9, 'innan reits');
    assert.ok(Math.abs((p.x + p.w / 2) - (reitur.x + reitur.w / 2)) < 1e-9 && Math.abs((p.y + p.h / 2) - (reitur.y + reitur.h / 2)) < 1e-9, 'miðjuð');
  });
});

function gervidoc() {
  const k = { sidur: 1, myndir: [], texti: [], addPage: 0 };
  return {
    k,
    setFillColor() {}, setDrawColor() {}, setLineWidth() {}, setFont() {}, setFontSize() {}, setTextColor() {}, rect() {}, line() {},
    addPage() { k.sidur++; k.addPage++; },
    text(t, x, y) { k.texti.push({ t: String(t), sida: k.sidur, x, y }); },
    addImage(url, snid, x, y, w, h) { k.myndir.push({ url, snid, x, y, w, h, sida: k.sidur }); }
  };
}
const efni = (n) => ({ felag: 'Brunahólf Slökkvitæki ehf.', simi: '555 0000', netfang: 'x@y.is', titill: 'Neyðarlýsing og útljós', stadur: 'Prufufélag ehf., Prufugata 1', dags: '27/12/2026',
  myndir: Array.from({ length: n }, (_, i) => ({ url: 'data:image/jpeg;base64,' + i, w: i % 2 ? 1400 : 1050, h: i % 2 ? 1050 : 1400, texti: 'IMG_' + i + '.jpg  27/12/2026' })) });

test('teikna(): hver mynd einu sinni, réttur fjöldi síðna, texti og fótur', () => {
  const T = hlada([]), S = T.SIDA;
  [1, 6, 7, 13].forEach((n) => {
    const d = gervidoc();
    T.teikna(d, efni(n));
    const sidur = Math.max(1, Math.ceil(n / 6));
    assert.equal(d.k.myndir.length, n, n + ' myndir → ' + n + ' addImage');
    assert.equal(d.k.addPage, sidur - 1, 'síður fyrir ' + n);
    assert.equal(new Set(d.k.myndir.map((m) => m.url)).size, n, 'engin mynd tvítekin');
    d.k.myndir.forEach((m) => {
      assert.equal(m.snid, 'JPEG');
      assert.ok(m.x >= S.M - 0.01 && m.x + m.w <= S.W - S.M + 0.01 && m.y >= 0 && m.y + m.h <= S.H - S.FOT + 0.01, 'mynd innan síðu');
    });
    assert.ok(d.k.texti.some((x) => x.t === 'Myndstaðfesting' || /^Myndsta/.test(x.t)), 'haus');
    assert.ok(d.k.texti.some((x) => new RegExp('^Síða 1 af ' + sidur + '  ·').test(x.t)), 'fótur síðu 1 segir „af ' + sidur + '"');
    assert.ok(d.k.texti.some((x) => x.t.startsWith('1. IMG_0')), 'myndatexti nr. 1');
  });
});

test('teikna(): enginn strengur með tákn utan Latin-1 fer í PDF-ið', () => {
  const T = hlada([]);
  const e = efni(2);
  e.titill = 'Neyðarlýsing — CO₂ „próf“ ≥ 2';
  const d = gervidoc();
  T.teikna(d, e);
  d.k.texti.forEach((x) => assert.ok(!/[^\n\x20-\xff]/.test(x.t), 'tákn utan Latin-1 í: ' + x.t));
});

test('html(): bili viðhengjalistinn skilar fallið tómu — spjald þjónustunnar (450) teiknast áfram', () => {
  const T = hlada([]);
  // sami hlaðari, en listinn kastar villu
  const win = { CompanyAttachments: { list: () => { throw new Error('AppSettings ekki tilbúið'); } }, console: { log() {}, warn() {} }, addEventListener() {}, removeEventListener() {} };
  const doc = { getElementById: () => ({}), createElement: () => ({ style: {} }), head: { appendChild() {} }, addEventListener() {}, querySelectorAll: () => [], body: { appendChild() {} } };
  win.window = win; win.document = doc;
  vm.runInNewContext(KODI, Object.assign(win, { document: doc, URL, Date, Math }), { filename: '590-villa' });
  assert.equal(win.ThjonustuFylgimyndir.html(1, 'neydarlysing'), '');
  assert.ok(T.html(1, 'neydarlysing').length > 0, 'heilbrigður hlaðari sýnir reitinn');
});

test('snidFyrir(): háar símamyndir fá háa reiti (3 × 2) og stærri myndir; breiðar 2 × 3 — alltaf 6 á síðu', () => {
  const T = hlada([]);
  const ha = { w: 899, h: 1599 }, breid = { w: 1600, h: 1200 };
  const S = T.snidFyrir([ha, ha, ha, ha, ha]);
  assert.equal(S.DALKAR + 'x' + S.RODD, '3x2');
  assert.equal(T.snidFyrir([breid, breid, ha]).DALKAR, 2);
  assert.equal(T.snidFyrir([breid, ha]).DALKAR, 2, 'jafnt → óbreytt snið');
  assert.equal(T.snidFyrir([]).DALKAR, 2);
  const r = T.rutnet(7, S);
  assert.equal(r.filter((q) => q.sida === 0).length, 6);
  r.forEach((q) => assert.ok(q.x + q.w <= S.W - S.M + 0.01 && q.y + q.h + S.TEXTI <= S.H - S.FOT + 0.01, 'innan síðu'));
  const flatarmal = (snid) => { const p = T.passa(ha.w, ha.h, T.rutnet(1, snid)[0]); return p.w * p.h; };
  assert.ok(flatarmal(S) > 1.8 * flatarmal(T.SIDA), 'há mynd nær tvöfalt stærri en í breiðum reit');
  const d = gervidoc(), e = efni(5);
  e.myndir.forEach((m) => { m.w = 899; m.h = 1599; m.texti = 'Mjög langt heiti á mynd sem kæmist aldrei fyrir í mjóum dálki  27/12/2026'; });
  T.teikna(d, e);
  d.k.texti.filter((q) => /^\d\. /.test(q.t)).forEach((q) => assert.ok(q.t.length <= 41, 'myndatexti fer ekki yfir í næsta dálk: ' + q.t.length));
});
