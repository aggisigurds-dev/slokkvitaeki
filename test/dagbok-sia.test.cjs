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
