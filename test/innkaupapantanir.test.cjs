// Próf: innkaupapantanir (verk 8eeff6ce, 16.12.2026) — /api/birgdir po_* og hreinu föllin í 575.
//   node --test test/innkaupapantanir.test.cjs
'use strict';
const { heimur, kallari } = require('./_birgda-gervi.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const F = require('../netlify/functions/birgdir.cjs');

const window = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'js/patches/575-innkaupapantanir.js'), 'utf8'), { window, document: {} });
const P = window.Pantanir;

const DB = () => ({
  vorur: [
    { id: 1, nafn: 'Vara A', birgdir: 2, kostnadarverd: 100, kostnadarverd_heimild: null, kostnadarverd_aaetlun: 'meðaltal' },
    { id: 2, nafn: 'Vara B', birgdir: null, kostnadarverd: null, kostnadarverd_heimild: null, kostnadarverd_aaetlun: null },
  ],
  birgdir: [{ id: 5, magn: 1, verd_an_vsk: 10 }],
  vorur_hreyfingar: [],
  innkaupapantanir: [],
});
const LINUR = [{ vara_id: 1, nafn: 'Vara A', magn: 10, verd: 80 }, { vara_id: 2, nafn: 'Vara B', magn: 3, verd: null }, { birgdir_id: 5, nafn: 'Efni', magn: 4, verd: null }];

async function sendPontun(api) {
  const { d } = await api.post({ action: 'po_vista', pontun: { birgi: 'Birgir X', linur: LINUR } });
  const s = await api.post({ action: 'po_stada', id: d.pontun.id, stada: 'send' });
  return s.d.pontun;
}

test('drög fá PO-númer; aðeins drögum breytt; lokað án innskráningar', async () => {
  const h = heimur(DB()); const api = kallari(F);
  assert.equal((await api.post({ action: 'po_vista', pontun: { linur: LINUR } }, {})).status, 401);
  assert.equal(h.db.innkaupapantanir.length, 0);
  const { d } = await api.post({ action: 'po_vista', pontun: { birgi: 'Birgir X', linur: LINUR } });
  assert.match(d.pontun.po_num, /^PO-\d{4}-\d{4}$/);
  assert.equal(d.pontun.status, 'drog');
  await api.post({ action: 'po_stada', id: d.pontun.id, stada: 'send' });
  const r = await api.post({ action: 'po_vista', pontun: { id: d.pontun.id, linur: LINUR } });
  assert.equal(r.status, 409);
  assert.equal((await api.post({ action: 'po_vista', pontun: { linur: [{ vara_id: 1, magn: 0 }] } })).status, 400);
});

test('móttaka að hluta: lager og kaupverð skrifað með sögu, ótalið helst ótalið, verkstæðisefni talið', async () => {
  const h = heimur(DB()); const api = kallari(F);
  const p = await sendPontun(api);
  const r = await api.post({ action: 'po_mottaka', id: p.id, linur: [
    { i: 0, magn: 6, verd: 80, kaupverd: true, mottekid_sed: 0 },
    { i: 1, magn: 3, mottekid_sed: 0 },
    { i: 2, magn: 4, mottekid_sed: 0 },
  ] });
  assert.equal(r.status, 200);
  assert.equal(r.d.pontun.status, 'hluti');
  const [a, b] = h.db.vorur;
  assert.deepEqual([a.birgdir, a.kostnadarverd, a.kostnadarverd_aaetlun, a.kostnadarverd_heimild], [8, 80, null, 'Innkaupapöntun ' + p.po_num]);
  assert.equal(b.birgdir, null, 'ótalið helst ótalið');
  assert.equal(h.db.birgdir[0].magn, 5);
  assert.deepEqual(h.db.vorur_hreyfingar.map((x) => [x.vara_id, x.tegund, x.magn, x.birgdir_fyrir, x.birgdir_eftir, x.tilvisun]),
    [[1, 'innkaup', 6, 2, 8, p.po_num], [2, 'innkaup', 3, null, null, p.po_num]]);
  assert.ok(h.kall.filter((k) => k.method === 'PATCH' && k.tafla === 'vorur').every((k) => k.headers['x-birgdir-skrad'] === '1'));
  // Sama móttaka send aftur (önnur vél sá gömlu stöðuna) → ekkert gerist.
  const aftur = await api.post({ action: 'po_mottaka', id: p.id, linur: [{ i: 0, magn: 4, mottekid_sed: 0 }] });
  assert.equal(aftur.status, 409);
  assert.equal(h.db.vorur[0].birgdir, 8);
});

test('afturköllun: lager lækkar um það sem kom (sala á eftir stendur), kaupverð til baka, hreyfing merkt', async () => {
  const h = heimur(DB()); const api = kallari(F);
  const p = await sendPontun(api);
  const r = await api.post({ action: 'po_mottaka', id: p.id, linur: [{ i: 0, magn: 6, verd: 80, kaupverd: true, mottekid_sed: 0 }] });
  h.db.vorur[0].birgdir = 7;   // ein seld eftir móttöku
  const m = r.d.pontun.lines[0].mottokur[0];
  const a = await api.post({ action: 'po_afturkalla', id: p.id, i: 0, mottaka_id: m.id });
  assert.equal(a.status, 200);
  assert.deepEqual([h.db.vorur[0].birgdir, h.db.vorur[0].kostnadarverd, h.db.vorur[0].kostnadarverd_aaetlun], [1, 100, 'meðaltal']);
  assert.ok(h.db.vorur_hreyfingar[0].afturkallad_at);
  assert.equal(a.d.pontun.lines[0].mottekid, 0);
  assert.equal(a.d.pontun.status, 'send');
  assert.equal((await api.post({ action: 'po_afturkalla', id: p.id, i: 0, mottaka_id: m.id })).status, 404);
});

test('allt móttekið → mottekin; hætt við eyðir engu', async () => {
  const h = heimur(DB()); const api = kallari(F);
  const p = await sendPontun(api);
  const r = await api.post({ action: 'po_mottaka', id: p.id, linur: [{ i: 0, magn: 10 }, { i: 1, magn: 3 }, { i: 2, magn: 4 }] });
  assert.equal(r.d.pontun.status, 'mottekin');
  assert.equal(h.db.vorur[0].kostnadarverd, 100, 'kaupverð óbreytt nema hakað');
  assert.equal((await api.post({ action: 'po_stada', id: p.id, stada: 'haett' })).status, 409);
  const { d } = await api.post({ action: 'po_vista', pontun: { linur: LINUR } });
  assert.equal((await api.post({ action: 'po_stada', id: d.pontun.id, stada: 'haett' })).d.pontun.status, 'haett');
  assert.equal(h.db.innkaupapantanir.length, 2);
});

test('★-listinn flokkast eftir birgja; það sem er á pöntun er ekki lagt til aftur; textinn án verða', () => {
  const listi = [
    { k: 'v:1', nafn: 'A', birgi: 'X', magn: 1, lagmark: 5 },
    { k: 'v:2', nafn: 'B', birgi: '', magn: 0, lagmark: null },
    { k: 'v:3', nafn: 'C', birgi: 'X', magn: 0, lagmark: 2 },
  ];
  const h = P.hopar(listi, [{ po_num: 'PO-1', status: 'send', lines: [{ vara_id: 3, magn: 4, mottekid: 0 }] }]);
  assert.deepEqual([...h.map((x) => x.birgi)], ['Birgir óskráður', 'X']);
  const x = h.find((y) => y.birgi === 'X');
  assert.equal(x.nyjar.length, 1);
  assert.equal(x.nyjar[0].tillaga, 9);
  assert.equal(x.pantad[0].po, 'PO-1');
  const t = P.pontunarTexti({ po_num: 'PO-1', birgi: 'X', lines: [{ nafn: 'A', magn: 4, mottekid: 1, verd: 999 }] });
  assert.match(t, /- 3 × A/);
  assert.doesNotMatch(t, /999/);
});

// „Í Innflutning" sleppti verkstæðislínum þegjandi (villa prófara 16.12.2026).
const R = require('../netlify/functions/_innflutningur-reikna.cjs');
const PONTUN = () => ({ po_num: 'PO-2030-0007', birgi: 'Birgir X', lines: [
  { vara_id: 1, nafn: 'Vara A', magn: 10 }, { birgdir_id: 5, nafn: 'Efni', magn: 4 }, { birgdir_id: 6, nafn: 'Fitting', magn: 2 },
] });

test('Í Innflutning: allar línur fylgja sendingunni og varað er við verkstæðislínum með nafni og magni', () => {
  const x = P.innflSending(PONTUN());
  assert.equal(x.sending.linur.length, 3);
  assert.deepEqual([...R.hreinsa(x.sending).linur].map((l) => [l.vara_id, l.magn]), [[1, 10], [null, 4], [null, 2]], 'þjónninn heldur öllum línunum');
  assert.match(x.sending.linur[1].heiti, /Efni \(verkstæðisefni\)/);
  assert.match(x.spurning, /FARA EKKI Á LAGER/);
  assert.match(x.spurning, /• Efni × 4/);
  assert.match(x.spurning, /• Fitting × 2/);
  assert.match(x.spurning, /Innflutningur færir aðeins söluvörur/);
  assert.match(x.sending.athugasemd, /Efni × 4, Fitting × 2/);
});

test('Í Innflutning: engin viðvörun án verkstæðislína; eintómt verkstæðisefni er stöðvað með ástæðu', () => {
  const x = P.innflSending({ ...PONTUN(), lines: [{ vara_id: 1, nafn: 'Vara A', magn: 10 }] });
  assert.doesNotMatch(x.spurning, /EKKI/);
  assert.equal(x.sending.athugasemd, 'Úr innkaupapöntun PO-2030-0007');
  assert.match(P.innflSending({ ...PONTUN(), lines: [{ birgdir_id: 5, nafn: 'Efni', magn: 4 }] }).villa, /Móttaka/);
});
