// Dagbók (581): síureglan — innan síu EÐA, milli sía OG. Keyrt með: node --test test/dagbok-sia.test.cjs
const test = require('node:test');
const assert = require('node:assert');
require('../js/patches/581-dagbok.js');   // án window/document: skráir aðeins window.Dagbok á globalThis
const D = globalThis.Dagbok;

const R = (o) => Object.assign({ flokkur: 'reikningur', notandi_nafn: 'Agnar Sigurðsson', er_lota: false, tafla: 'solur', lysing: 'Reikningur R-1', felag_nafn: 'Félag A', upphaed: null, villa: false, rod_id: '1' }, o);
const rows = [
  R({ flokkur: 'reikningur', notandi_nafn: 'Agnar Sigurðsson', upphaed: 1000 }),
  R({ flokkur: 'krafa', notandi_nafn: 'Agnar Sigurðsson', upphaed: 5000, lysing: 'Krafa send vegna R-2' }),
  R({ flokkur: 'krafa', notandi_nafn: 'Bjarndís', upphaed: 20000, felag_nafn: 'Hótel Laxnes' }),
  R({ flokkur: 'taeki_inn', notandi_nafn: 'Lota (Claude)', er_lota: true, tafla: 'verkbeidnir' }),
  R({ flokkur: 'i_vinnslu', notandi_nafn: 'Kerfi', tafla: 'thjonustubeidni', villa: true }),
];
const s = (o) => Object.assign(D.sjalfgefid(), o);
const nidurstada = (sia) => rows.filter((r) => D.passar(r, sia, '')).length;

test('engar síur: allt sést', () => assert.strictEqual(nidurstada(s({})), 5));
test('tveir flokkar saman = EÐA innan síunnar', () => assert.strictEqual(nidurstada(s({ flokkur: ['reikningur', 'krafa'] })), 3));
test('flokkur + starfsmaður = OG milli sía', () => assert.strictEqual(nidurstada(s({ flokkur: ['krafa'], notandi: ['Agnar Sigurðsson'] })), 1));
test('tveir starfsmenn og einn flokkur', () => assert.strictEqual(nidurstada(s({ flokkur: ['krafa'], notandi: ['Agnar Sigurðsson', 'Bjarndís'] })), 2));
test('tafla er sía líka', () => assert.strictEqual(nidurstada(s({ tafla: ['verkbeidnir', 'thjonustubeidni'] })), 2));
test('Aðeins villur', () => assert.strictEqual(nidurstada(s({ villa: true })), 1));
test('Fela Claude-lotuna og Fela Kerfi', () => {
  assert.strictEqual(nidurstada(s({ felaLotu: true })), 4);
  assert.strictEqual(nidurstada(s({ felaKerfi: true })), 4);
  assert.strictEqual(nidurstada(s({ felaLotu: true, felaKerfi: true })), 3);
});
test('textaleit: öll orð verða að finnast (félag, lýsing)', () => {
  assert.strictEqual(nidurstada(s({ q: 'laxnes' })), 1);
  assert.strictEqual(nidurstada(s({ q: 'krafa r-2' })), 1);
  assert.strictEqual(nidurstada(s({ q: 'krafa laxnes' })), 0);
});
test('upphæð frá–til: röð án upphæðar fellur út þegar síað er', () => {
  assert.strictEqual(nidurstada(s({ upphFra: '2000' })), 2);
  assert.strictEqual(nidurstada(s({ upphFra: '2000', upphTil: '10000' })), 1);
  assert.strictEqual(nidurstada(s({ upphTil: '1.000'.replace('.', '') })), 1);
});
test('teljari síu telur með öllum hinum síunum en ekki sinni eigin (undan)', () => {
  const sia = s({ flokkur: ['krafa'], notandi: ['Agnar Sigurðsson'] });
  // án flokkasíunnar: Agnar á 2 raðir (reikningur + krafa) — það er talan sem flokkaflísarnar sýna
  assert.strictEqual(rows.filter((r) => D.passar(r, sia, 'flokkur')).length, 2);
  // án starfsmannasíunnar: 2 kröfur
  assert.strictEqual(rows.filter((r) => D.passar(r, sia, 'notandi')).length, 2);
});
test('dagsetningarbil: í dag, 7 dagar, frá–til (snýst við ef öfugt)', () => {
  const i = new Date().toISOString().slice(0, 10);
  assert.deepStrictEqual(D.bil(s({ dagar: 'idag' })), [i, i]);
  const b7 = D.bil(s({ dagar: '7' }));
  assert.strictEqual(b7[1], i);
  assert.strictEqual(Math.round((Date.parse(b7[1]) - Date.parse(b7[0])) / 86400000), 6);
  assert.deepStrictEqual(D.bil(s({ dagar: 'sia', fra: '2026-12-10', til: '2026-12-01' })), ['2026-12-01', '2026-12-10']);
});

test('prófanir lotu eru faldar nema „Prófun“ sé valin', () => {
  const D = globalThis.Dagbok;
  const r = { flokkur: 'reikningur', notandi_nafn: 'Prófun', tafla: 'solur', lysing: 'x' };
  assert.equal(D.passar(r, D.sjalfgefid(), ''), false);
  assert.equal(D.passar(r, D.sjalfgefid(), 'notandi'), true);
  assert.equal(D.passar(r, Object.assign(D.sjalfgefid(), { notandi: ['Prófun'] }), ''), true);
});

test('samtals í yfirlitinu telur ekki faldar prófanir (nema „Prófun“ sé valin)', () => {
  const D = globalThis.Dagbok;
  const listi = [{ notandi_nafn: 'Bjarndís' }, { notandi_nafn: 'Prófun' }, { notandi_nafn: 'Claude' }];
  assert.equal(D.samtals(listi, D.sjalfgefid()), 2);
  assert.equal(D.samtals(listi, Object.assign(D.sjalfgefid(), { notandi: ['Prófun'] })), 3);
});

// ── 581g (30.12.2026): styttri og íslenskari línur, runur felldar saman. Öll nöfn, númer og upphæðir eru tilbúin dæmi. ──
test('stytta: línan endurtekur ekki flokk, félag né upphæð og notar íslensk stöðuorð', () => {
  const D = globalThis.Dagbok;
  assert.equal(D.stytta({ flokkur: 'reikningur', lysing: 'Reikningur R-000011 stofnaður á Staðgreitt — 3700 kr [pos]', felag_nafn: 'Staðgreitt', upphaed: 3700 }), 'R-000011 stofnaður (búðarsala)');
  assert.equal(D.stytta({ flokkur: 'kredit', lysing: 'Kredit R-000012 stofnaður á Prufufélag ehf. v/Dæmisgata 1 — -200300 kr', felag_nafn: 'Prufufélag ehf. v/Dæmisgata 1', upphaed: -200300 }), 'R-000012 stofnaður');
  assert.equal(D.stytta({ flokkur: 'taeki_inn', lysing: 'Tæki tekið inn: Verkbeiðni R-000013-V1 (Jón) — staða received', felag_nafn: 'Jón', upphaed: null }), 'Verkbeiðni R-000013-V1 — staða móttekið');
  assert.equal(D.stytta({ flokkur: 'taeki_afhent', lysing: 'Verkbeiðni R-000014-V1 (Gunna): ready → collected', felag_nafn: 'Gunna', upphaed: null }), 'Verkbeiðni R-000014-V1: tilbúið → afhent');
  assert.equal(D.stytta({ flokkur: 'krafa', lysing: 'Krafa send vegna Reikningur R-000015 á Dæmi - Prufa ehf. — 70500 kr', felag_nafn: 'Dæmi - Prufa ehf.', upphaed: 70500 }), 'Vegna R-000015');
  assert.equal(D.stytta({ flokkur: 'nytt_mal', lysing: 'Nýtt mál #9001 „Fyrirspurn um verð“ (frá postur-sjalfvirkt)', felag_nafn: 'Prufusveitin', upphaed: null }), '#9001 „Fyrirspurn um verð“ (úr pósti)');
  assert.equal(D.stytta({ flokkur: 'i_vinnslu', lysing: 'Mál #9002 „Titill“: nytt → lokad', felag_nafn: null, upphaed: null }), 'Mál #9002 „Titill“: nýtt → lokað');
  assert.equal(D.stytta({ flokkur: 'tilbod', lysing: 'Tilboð T99001 á Dæmabústaðir gert — 1500200 kr (draft)', felag_nafn: 'Dæmabústaðir', upphaed: 1500200 }), 'T99001 gert (drög)');
});
test('stytta: tala án eigin dálks fær þúsundapunkt og texti sem ekkert á við stendur óbreyttur', () => {
  const D = globalThis.Dagbok;
  assert.equal(D.stytta({ flokkur: 'verd', lysing: 'Verð breytt: Prufuvara 270 → 282 kr án VSK', felag_nafn: null, upphaed: null }), 'Prufuvara 270 → 282 kr án VSK');
  assert.equal(D.stytta({ flokkur: 'krafa', lysing: 'Krafa AFTURKÖLLUÐ vegna Reikningur R-000016 — 200300 kr', felag_nafn: null, upphaed: null }), 'Krafa AFTURKÖLLUÐ vegna R-000016 — 200.300 kr');
  assert.equal(D.stytta({ flokkur: 'lager', lysing: 'Lagerstaða: Prufuvara 750 ml 0 → -1', felag_nafn: null, upphaed: null }), 'Prufuvara 750 ml 0 → -1');
  assert.equal(D.stytta({ flokkur: 'obekkt', lysing: '', felag_nafn: null, upphaed: null }), '');
});
test('heiti: töflur og sjálfvirkar færslur heita íslenskum nöfnum, óþekkt stendur', () => {
  const D = globalThis.Dagbok;
  assert.equal(D.tofluHeiti('solur'), 'Sölur og reikningar');
  assert.equal(D.tofluHeiti('ny_tafla'), 'ny_tafla');
  assert.equal(D.nafnSyna('Kerfi'), 'Sjálfvirkt');
  assert.equal(D.nafnSyna('Starfsmaður A'), 'Starfsmaður A');
});
test('hopa: fjórar eða fleiri færslur sama manns og flokks á sömu mínútu verða ein lína', () => {
  const D = globalThis.Dagbok;
  const r = (id, fl, ts, nafn) => ({ id, flokkur: fl, ts, dagur: ts.slice(0, 10), notandi_nafn: nafn || 'Starfsmaður A', upphaed: fl === 'reikningur' ? 1000 : null });
  const rows = [];
  for (let i = 0; i < 8; i++) { rows.push(r('s' + i, 'reikningur', '2026-01-02T10:22:26Z')); if (i < 3) rows.push(r('l' + i, 'lager', '2026-01-02T10:22:26Z')); }
  rows.push(r('x', 'reikningur', '2026-01-02T10:21:59Z'));
  rows.push(r('y', 'reikningur', '2026-01-02T10:22:10Z', 'Starfsmaður B'));
  const ut = D.hopa(rows, 4);
  assert.equal(ut.length, 6);                       // 1 hópur + 3 lager + 2 stakar
  assert.equal(ut[0].hopur.length, 8);
  assert.equal(ut[0].samtals, 8000);
  assert.ok(ut[0].lykill);
  assert.deepEqual(ut.slice(1).map((x) => x.rad.id), ['l0', 'l1', 'l2', 'x', 'y']);
  assert.equal(D.hopa(rows.slice(0, 3), 4).length, 3);   // undir lágmarki: ekkert fellt saman
});
test('leit finnur líka íslenska orðið sem línan sýnir', () => {
  const D = globalThis.Dagbok;
  const r = { flokkur: 'taeki_inn', notandi_nafn: 'Starfsmaður A', tafla: 'verkbeidnir', lysing: 'Tæki tekið inn: Verkbeiðni R-1 — staða received', felag_nafn: 'Jón', upphaed: null };
  assert.equal(D.passar(r, Object.assign(D.sjalfgefid(), { q: 'móttekið' }), ''), true);
  assert.equal(D.passar(r, Object.assign(D.sjalfgefid(), { q: 'received' }), ''), true);
});
test('stytta: villulína heldur heitinu sínu', () => {
  const D = globalThis.Dagbok;
  assert.equal(D.stytta({ flokkur: 'villa', lysing: 'Villa í appinu (onerror): dæmi', felag_nafn: null, upphaed: null }), 'Villa í appinu (onerror): dæmi');
});

// ── 581j (30.12.2026): síur í slóð, tímamörk í orðum, engin emoji, fleiri íslensk orð. Tilbúin dæmi. ──
test('slóð: engar síur = hrein slóð; síur fara í undirslóð án „=“ (218 og 154 lesa „=“ sem annað)', () => {
  assert.equal(D.slod(D.sjalfgefid()), '#dagbok');
  const sia = s({ flokkur: ['krafa', 'greidsla'], notandi: ['Starfsmaður A'], dagar: '30', villa: true });
  const h = D.slod(sia);
  assert.equal(h, '#dagbok/flokkur:krafa,greidsla/hver:Starfsma%C3%B0ur%20A/dagar:30/villur');
  assert.ok(h.indexOf('=') < 0);
});
test('slóð: lesin til baka gefur sömu síur', () => {
  const sia = s({ flokkur: ['krafa'], notandi: ['Starfsmaður A', 'Starfsmaður B'], tafla: ['solur'], oklarad: ['tilbod'], dagar: 'sia', fra: '2026-12-01', til: '2026-12-24',
    q: 'prufa 1/2: a,b', upphFra: '1000', upphTil: '', felaLotu: true, felaKerfi: true });
  const aftur = D.lesaSlod(D.slod(sia));
  ['flokkur', 'notandi', 'tafla', 'oklarad', 'dagar', 'fra', 'til', 'q', 'upphFra', 'upphTil', 'villa', 'felaLotu', 'felaKerfi'].forEach((k) => assert.deepEqual(aftur[k], sia[k], k));
});
test('slóð: hrein slóð og aðrar síður gefa null (vistaða valið stendur þá)', () => {
  assert.equal(D.lesaSlod('#dagbok'), null);
  assert.equal(D.lesaSlod('#dagbok/'), null);
  assert.equal(D.lesaSlod('#sala'), null);
  assert.equal(D.lesaSlod('#dagbokin/flokkur:krafa'), null);
});
test('slóð: óþekktur liður og gallað gildi fella ekki lesturinn', () => {
  const a = D.lesaSlod('#dagbok/flokkur:krafa/bull:x/dagar:999/hver:%E0%A4%A');
  assert.deepEqual(a.flokkur, ['krafa']);
  assert.equal(a.dagar, D.sjalfgefid().dagar);
  assert.deepEqual(a.notandi, []);
});
test('tímamörk í orðum', () => {
  assert.equal(D.throskTexti(7), 'eldra en 7 daga');
  assert.equal(D.throskTexti(1), 'eldra en 1 dags');
  assert.equal(D.throskTexti(0), 'dagsetning liðin');
  assert.equal(D.throskTexti(null), '');
});
test('flokkar: engin emoji (Brunastál C), hver flokkur hefur heiti', () => {
  Object.keys(D.flokkar).forEach((k) => {
    assert.ok(D.flokkar[k].t, k);
    assert.equal(D.flokkar[k].e, undefined, k);
    assert.ok(['', 'g', 'gu', 'r'].indexOf(D.flokkar[k].l) >= 0, k);
  });
});
test('stytta: „beidni“ og „fyrirtaeki 12“ á íslensku', () => {
  assert.equal(D.stytta({ flokkur: 'dagskra', lysing: 'Dagskrá 2026-08-10: Prufufélag ehf. er enn „beidni“', felag_nafn: null, upphaed: null }), 'Dagskrá 2026-08-10: Prufufélag ehf. er enn „beiðni“');
  assert.equal(D.stytta({ flokkur: 'villa', lysing: 'Villa í appinu (daemi-brast): fyrirtaeki 12: náðist ekki', felag_nafn: null, upphaed: null }), 'Villa í appinu (daemi-brast): fyrirtæki 12: náðist ekki');
});
