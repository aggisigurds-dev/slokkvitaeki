// Próf: heimildir sendinga (verk 5b5aa467, 16.12.2026). Tilbúin sending: repóið er opinbert.
//   node --test test/innflutningur-heimildir.test.cjs
'use strict';
const { heimur, kallari } = require('./_birgda-gervi.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../netlify/functions/_innflutningur-reikna.cjs');
const F = require('../netlify/functions/innflutningur.cjs');

const ROW = () => ({
  id: 1, tilvisun: 'TP123456', mynt: 'EUR', vorur_isk: 500000,
  athugasemd: 'Proforma ZZ_2030-01_0007. Vörur greiddar (bankafærsla 11). Flutningsreikningur FR900000001; tilboð Q9000001. Mál #12, taxti 8424.1001.',
  kostnadur: [
    { heiti: 'Flutningur (FR900000001)', upphaed: 1000, tegund: 'kostnadur' },
    { heiti: 'Tollafgreiðsla (FR900000001)', upphaed: 2000, tegund: 'kostnadur' },
    { heiti: 'VSK við innflutning (skuldfærsla TP123456)', upphaed: 4000, tegund: 'innskattur' },
    { heiti: 'Tollur', upphaed: 0, tegund: 'kostnadur' },
    { heiti: 'Geymsla (XY700000009)', upphaed: 9, tegund: 'kostnadur' },
  ],
});
const VIDHENGI = [
  { id: 1, filename: 'ZZ_2030-01_0007_copy.pdf', sha256: 'a', received_at: '2030-01-02' },
  { id: 2, filename: 'ZZ_2030-01_0007_copy.pdf', sha256: 'a', received_at: '2030-01-03' },
  { id: 3, filename: 'Sales invoice FR900000001.pdf', sha256: 'b', received_at: '2030-02-01' },
  { id: 4, filename: 'Tollskýrsla TP123456.pdf', sha256: 'c', received_at: '2030-02-02' },
  { id: 5, filename: 'Skuldfærsla TP123456.pdf', sha256: 'd', received_at: '2030-02-02' },
  { id: 6, filename: 'Q9000001.pdf', sha256: 'e', received_at: '2030-01-20' },
  { id: 7, filename: 'Sales invoice FR900000001 (1).pdf', sha256: 'b', received_at: '2030-03-01' },
];
const GAMLAR = [{ id: 11, trans_date: '2030-01-05', amount: -500000, description: 'Vörur' }, { id: 12, trans_date: '2030-02-03', amount: -3000, description: 'Flutningur' }];
const BANKI = R.bankafaerslur(GAMLAR, []);

test('tilvísanir: skjalanúmer og proforma, ekki upphæðir, dagsetningar eða tollskrárnúmer', () => {
  assert.deepEqual(R.tilvisanir(ROW().athugasemd).map((x) => [x.ref, x.proforma]),
    [['ZZ_2030-01_0007', true], ['FR900000001', false], ['Q9000001', false]]);
});

test('okkar pöntunarnúmer er ekki tilvísun í skjal', () => {
  assert.deepEqual(R.tilvisanir('Úr innkaupapöntun PO-2030-0001'), []);
});

test('hver tala fær sína heimild; tvítekið viðhengi einu sinni; vantandi skjal og greiðsla sögð', () => {
  const h = R.heimildir(ROW(), VIDHENGI, BANKI);
  assert.deepEqual(h.skjol.map((d) => d.id), [1, 6, 3, 4, 5]);
  const anSha = R.heimildir(ROW(), VIDHENGI.map((v) => ({ ...v, sha256: undefined, size: 1 })), BANKI);
  assert.ok(!anSha.skjol.some((d) => d.id === 7), '„(1)" er sama skjalið');
  assert.deepEqual(h.vorur, { banki: ['b:11'], skjol: [1] });
  assert.equal(h.skjol.find((d) => d.id === 1).tegund, 'Proforma');
  assert.deepEqual(h.lidir, [[3], [3], [5], [4, 5], []]);
  assert.deepEqual(h.vantar_skjal, ['XY700000009']);
  // Flutningsreikningurinn (1.000 + 2.000) greiddur (færsla 12); skuldfærslan 4.000 ekki í bankagögnum.
  assert.deepEqual(h.vantar_greidslu, [{ ref: 'TP123456', kr: 4000 }]);
});

test('GET ?heimildir= er á bak við innskráningu og les aðeins', async () => {
  const h = heimur({ innflutningur: [ROW()], postur_vidhengi: VIDHENGI.map((v) => ({ ...v })), bank_transactions: GAMLAR.map((b) => ({ ...b })), bok_bankafaerslur: [] });
  const api = kallari(F);
  assert.equal((await api.get({ heimildir: '1' }, {})).status, 401);
  const r = await api.get({ heimildir: '1' });
  assert.equal(r.status, 200);
  assert.equal(r.d.banki_nair_til, '2030-02-03');
  assert.ok(r.d.skjol.length >= 4);
  assert.ok(h.kall.every((k) => k.method === 'GET'));
});

// ── Bókhaldsfærslurnar (bok_bankafaerslur): bank_transactions hætti 15.06.2026 (villa prófara 16.12.2026) ─────────
const SEINNI = () => ({ id: 2, tilvisun: 'TP123456', birgir: 'Smiðjan hf.', dags: '2030-07-30', vorur_isk: 500000, athugasemd: 'Reikningur Flutningafélagsins FR900000001.',
  kostnadur: [
    { heiti: 'Flutningur (reikningur Flutningafélagsins FR900000001)', upphaed: 650000, tegund: 'kostnadur' },
    { heiti: 'VSK við innflutning (skuldfærsla TP123456)', upphaed: 680000, tegund: 'innskattur' },
  ] });
const SKJOL2 = [{ id: 3, filename: 'Sales invoice FR900000001.pdf', sha256: 'b', received_at: '2030-07-27' }, { id: 5, filename: 'Skuldfærsla TP123456.pdf', sha256: 'd', received_at: '2030-08-05' }];
const BOK = [
  { id: 1, bokunardagur: '2030-07-20', upphaed: -650250, motadili: 'Flutningafélagið hf.', skyring: 'Reikningur' },
  { id: 2, bokunardagur: '2030-09-14', upphaed: -692000, motadili: 'Ríkissjóðsinnheimtur', skyring: 'Gr.frestur aðflutningsgjalda' },
  { id: 3, bokunardagur: '2030-07-21', upphaed: -650900, motadili: 'Óskyldur aðili', skyring: 'Annað' },
];

test('greiðsla sem stemmir ekki upp á krónu er „líkleg, óstaðfest" með mismun — aldrei staðfest', () => {
  const h = R.heimildir(SEINNI(), SKJOL2, R.bankafaerslur([], BOK));
  assert.deepEqual(h.banki, [], 'ekkert staðfest');
  assert.deepEqual(h.liklegar.map((l) => [l.ref, l.kr, l.faersla.id, l.mismunur]).sort(), [['FR900000001', 650000, 'k:1', 250], ['TP123456', 680000, 'k:2', 12000]]);
  assert.deepEqual(h.vantar_greidslu, [{ ref: 'vörur', kr: 500000 }]);
});

test('nákvæm upphæð í bókhaldinu tengist; sama greiðsla í báðum töflum telst einu sinni', () => {
  const bok = BOK.concat([{ id: 4, bokunardagur: '2030-07-19', upphaed: -650000, motadili: 'Flutningafélagið hf.' }, { id: 5, bokunardagur: '2030-06-01', upphaed: -500000, motadili: 'Smiðjan hf.' }]);
  const allar = R.bankafaerslur([{ id: 908, trans_date: '2030-06-01', amount: -500000, text: 'SMIÐJAN' }], bok);
  assert.ok(!allar.some((f) => f.id === 'k:5'), 'tvítekin færsla felld');
  const h = R.heimildir(SEINNI(), SKJOL2, allar);
  assert.deepEqual(h.banki.map((b) => b.id).sort(), ['b:908', 'k:4']);
  assert.deepEqual(h.vorur.banki, ['b:908']);
  assert.deepEqual(h.liklegar.map((l) => l.ref), ['TP123456']);
  assert.deepEqual(h.vantar_greidslu, []);
});

test('fjarlæg upphæð, óskyldur mótaðili eða rangt tímabil er hvorki staðfest né líklegt', () => {
  const bok = [
    { id: 6, bokunardagur: '2029-07-20', upphaed: -650250, motadili: 'Flutningafélagið hf.' },
    { id: 7, bokunardagur: '2030-07-20', upphaed: -700000, motadili: 'Flutningafélagið hf.' },
    { id: 8, bokunardagur: '2030-07-21', upphaed: -651500, motadili: 'Óskyldur aðili' },
    { id: 9, bokunardagur: '2030-07-22', upphaed: 650250, motadili: 'Flutningafélagið hf.' },
  ];
  const h = R.heimildir(SEINNI(), SKJOL2, R.bankafaerslur([], bok));
  assert.deepEqual(h.liklegar, []);
  assert.deepEqual(h.vantar_greidslu.map((v) => v.ref).sort(), ['FR900000001', 'TP123456', 'vörur']);
});

test('GET ?heimildir= leitar í báðum bankatöflum', async () => {
  const h = heimur({ innflutningur: [SEINNI()], postur_vidhengi: SKJOL2.map((v) => ({ ...v })), bank_transactions: [{ id: 1, trans_date: '2030-06-15', amount: -1 }], bok_bankafaerslur: BOK.map((b) => ({ ...b })) });
  const r = await kallari(F).get({ heimildir: '2' });
  assert.equal(r.status, 200);
  assert.deepEqual(r.d.liklegar.map((l) => l.ref).sort(), ['FR900000001', 'TP123456']);
  assert.equal(r.d.banki_nair_til, '2030-09-14');
  assert.ok(h.kall.some((k) => k.tafla === 'bok_bankafaerslur') && h.kall.every((k) => k.method === 'GET'));
});
