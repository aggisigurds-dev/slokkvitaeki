// 588-eftirlitslinur.js: síun, röðun og „náðist ekki" ≠ 0. Tilbúin gögn, engin raunveruleg nöfn eða númer.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const SKRA = path.join(__dirname, '..', 'js', 'patches', '588-eftirlitslinur.js');
const src = fs.readFileSync(SKRA, 'utf8');
// Repóið er 'type: module', svo skráin er keyrð sem venjuleg skrifta með gervi-module (enginn vafri: aðeins hreinu föllin).
const mod = { exports: {} };
new Function('module', 'window', 'document', src)(mod, undefined, undefined);
const H = mod.exports;

test('félag þekkist á fyrsta staf kennitölu', () => {
  assert.deepStrictEqual(['4', '5', '6', '7'].map(x => H.erFelag(x + '00000-0000')), [true, true, true, true]);
  assert.deepStrictEqual(['0', '1', '2', '3', '8', '9'].map(x => H.erFelag(x + '00000-0000')), [false, false, false, false, false, false]);
  assert.strictEqual(H.erFelag('999999-9999'), false, 'gestakaupandi');
  assert.strictEqual(H.erFelag(''), false); assert.strictEqual(H.erFelag(null), false); assert.strictEqual(H.erFelag('4000'), false);
});

const krafa = (id, kr, x) => Object.assign({ id, num: 'R-' + id, customer_nafn: 'Félag ' + id, samtals: kr, flokkur: 'innheimta' }, x);
test('k1: talið frá eindaga, ekki gjalddaga, og á eindaga í dag er ekki komið fram yfir', () => {
  const krofur = [krafa(1, 100), krafa(2, 200), krafa(3, 300), krafa(4, 400), krafa(5, 500, { flokkur: 'a_bid' })];
  const solur = [1, 2, 3, 4, 5].map(id => ({ id, customer_id: 10 + id, dk_invoice_id: 'p' + id }));
  const spegill = [
    { reference: 'R-1', payday_id: 'p1', due_date: '2026-12-10', final_due_date: '2026-12-13', created_date: '2026-12-03' },
    { reference: 'R-2', payday_id: 'p2', due_date: '2026-12-23', final_due_date: '2026-12-26', created_date: '2026-12-16' },   // gjalddagi liðinn, eindagi ekki
    { reference: 'R-3', payday_id: 'p3', due_date: '2026-12-21', final_due_date: '2026-12-24', created_date: '2026-12-14' },   // eindagi í dag
    { reference: 'R-5', payday_id: 'p5', due_date: '2026-12-01', final_due_date: '2026-12-04', created_date: '2026-11-24' }
  ];
  const y = H.yfirEindaga(krofur, solur, spegill, '2026-12-24T09:00:00Z');
  assert.deepStrictEqual(y.radir.map(x => [x.id, x.dagar, x.coId]), [[1, 11, 11]]);
  assert.deepStrictEqual(y.anEindaga.map(x => x.id), [4], 'krafa án eindaga er sögð sér, ekki þegjandi sleppt');
});

test('k1: mörg eintök í speglinum → röðin sem salan bendir á, annars sú nýjasta', () => {
  const sp = [
    { reference: 'R-1', payday_id: 'gamall', final_due_date: '2026-10-01', created_date: '2026-09-20' },
    { reference: 'R-1', payday_id: 'rettur', final_due_date: '2026-12-20', created_date: '2026-12-10' }
  ];
  assert.strictEqual(H.yfirEindaga([krafa(1, 9)], [{ id: 1, dk_invoice_id: 'gamall' }], sp, '2026-12-24').radir[0].eindagi, '2026-10-01');
  assert.strictEqual(H.yfirEindaga([krafa(1, 9)], [{ id: 1 }], sp, '2026-12-24').radir[0].eindagi, '2026-12-20');
});

test('k1: fyrst þeir sem fengu aldrei reikninginn, svo eftir upphæð', () => {
  const r = [{ id: 1, num: 'R-1', kr: 900 }, { id: 2, num: 'R-2', kr: 100 }, { id: 3, num: 'R-3', kr: 300 }, { id: 4, num: 'R-4', kr: 500 }, { id: 5, num: 'R-5', kr: 700 }];
  const stada = { 1: { s: 'sent', at: '2026-12-02T10:00:00Z' }, 2: { s: 'hafnad', postur: false }, 3: { s: 'sleppt' }, 4: { s: 'sleppt' }, 5: { s: 'bidur' } };
  const ut = H.radaKrofum(r, stada, { 4: 'a@b.is' });
  assert.deepStrictEqual(ut.map(x => x.id), [3, 2, 1, 5, 4]);
  assert.deepStrictEqual(ut.map(x => x.afh.aldrei), [true, true, false, false, false]);
  assert.strictEqual(ut[2].afh.texti, 'Fékk reikninginn í pósti 02.12.');
});

test('k1: náist póststaðan ekki er enginn sagður hafa fengið eða misst af reikningi', () => {
  const ut = H.radaKrofum([{ id: 1, num: 'a', kr: 1 }, { id: 2, num: 'b', kr: 2 }], null, {});
  assert.deepStrictEqual(ut.map(x => [x.id, x.afh.aldrei, x.afh.texti]), [[2, false, 'Póststaða náðist ekki'], [1, false, 'Póststaða náðist ekki']]);
});

test('k1: „fékk aldrei" er sama regla og sían Enginn póstur í 166', () => {
  const s166 = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '166-krofu-yfirlit.js'), 'utf8');
  const m = /function enginPosturSala\(s\) \{[\s\S]*?\n  \}\n/.exec(s166);
  assert.ok(m, 'enginPosturSala vantar í 166');
  const stodur = [null, { s: 'sent', postur: true }, { s: 'hafnad', postur: true }, { s: 'hafnad', postur: false }, { s: 'hafnad', postur: null }, { s: 'drog' }, { s: 'sleppt' }, { s: 'bidur' }, { s: 'othekkt' }];
  for (const v of stodur) for (const netfang of ['', 'a@b.is']) {
    const f = new Function('_state', 'afhNetfang', m[0] + 'return enginPosturSala;')({ afh: new Map([['1', v]]) }, () => netfang);
    assert.strictEqual(H.afhending(v, netfang).aldrei, f({ id: 1, krafa_sent_at: 'x' }), JSON.stringify(v) + ' ' + netfang);
  }
});

const sala = (id, x) => Object.assign({ id, num: 'R-' + id, customer_nafn: 'Félag', customer_id: id, customer_kt: '500000-0000', samtals: 1000 * id, greitt_med: 'greitt_sidar', status: 'drog', created_at: '2026-12-01T10:00:00Z', hidden: false }, x);
test('k4: faldar, greiddar, sendar, ógildar og kreditfærðar sölur sjást aldrei', () => {
  const nu = new Date('2026-12-24T09:00:00Z');
  const ut = H.greittSidar([
    sala(1), sala(2), sala(3, { hidden: true }), sala(4, { paid_at: 'x' }), sala(5, { krafa_sent_at: 'x' }), sala(6, { status: 'void' }), sala(7),
    sala(8, { is_credit: true }), sala(9, { samtals: -5 }), sala(10, { dk_invoice_id: 'x' }), sala(11, { invoiced_at: 'x' }), sala(12, { greitt_med: 'kort' })
  ], [7], {}, nu);
  assert.deepStrictEqual(ut.map(x => x.id), [2, 1], 'stærsta upphæð fyrst');
  assert.strictEqual(ut[0].dagar, 23);
});
test('k4: aðeins félög og aðeins eldra en 7 daga; kennitala af staðnum þegar salan ber hana ekki', () => {
  const nu = new Date('2026-12-24T09:00:00Z');
  const ut = H.greittSidar([
    sala(1, { customer_kt: '010190-0000' }), sala(2, { customer_kt: '999999-9999' }), sala(3, { customer_kt: null }), sala(4, { customer_kt: '' }),
    sala(5, { created_at: '2026-12-18T10:00:00Z' }), sala(6, { created_at: '2026-12-17T08:59:00Z' })
  ], [], { 3: '600000-0000' }, nu);
  assert.deepStrictEqual(ut.map(x => x.id), [6, 3]);
});

const stadur = (id, manudur, taeki, x) => Object.assign({ fyrirtaeki_id: id, nafn: 'Staður ' + id, manudur, taeki_lifandi: taeki, skyrsla_ar: 2025, par_klarad_ar: 2025 }, x);
test('k3: aðeins liðnir mánuðir, flest tæki fyrst, plan_note fylgir', () => {
  const ut = H.ekkertSkrad([stadur(1, 3, 5), stadur(2, 11, 40), stadur(3, 12, 90), stadur(4, null, 6), stadur(5, 1, 5)], [], [{ id: 2, plan_note: ' hringja fyrst ', heimilisfang: 'Gata 1' }], 2026, 12);
  assert.deepStrictEqual(ut.radir.map(x => x.coId), [2, 5, 1]);
  assert.strictEqual(ut.radir[0].nota, 'hringja fyrst');
  assert.strictEqual(ut.anManadar, 1);
});
test('k3: skýrsla eða úttektarreikningur ársins tekur staðinn út, búðarsala og eldra skjal ekki', () => {
  const skjol = [
    { fyrirtaeki_id: 1, doc_type: 'reikningur', vidskiptategund: 'uttekt', year: 2026 }, { fyrirtaeki_id: 2, doc_type: 'reikningur', vidskiptategund: 'bud', year: 2026 },
    { fyrirtaeki_id: 3, doc_type: 'skyrsla', vidskiptategund: null, year: 2026 }, { fyrirtaeki_id: 4, doc_type: 'reikningur', vidskiptategund: 'uttekt', year: 2025 }
  ];
  const ut = H.ekkertSkrad([stadur(1, 3, 9), stadur(2, 3, 8), stadur(3, 3, 7), stadur(4, 3, 6), stadur(5, 3, 5, { skyrsla_ar: 2026 })], skjol, [], 2026, 12);
  assert.deepStrictEqual(ut.radir.map(x => [x.coId, x.bud]), [[2, true], [4, false]]);
});
test('k3: árið og mánuðurinn eru breytur; í janúar er enginn mánuður liðinn', () => {
  assert.strictEqual(H.manadabil(12), 'Áttu skoðun janúar til nóvember');
  assert.strictEqual(H.manadabil(2), 'Áttu skoðun í janúar');
  assert.strictEqual(H.manadabil(1), 'Enginn mánuður liðinn á árinu');
  assert.strictEqual(H.ekkertSkrad([stadur(1, 1, 5), stadur(2, 12, 5)], [], [], 2027, 1).radir.length, 0);
  assert.ok(!/(?:year|ar|ár)['"\s,:=(]+202\d/i.test(src.replace(/\/\*[\s\S]*?\*\//, '')), 'fast ártal í kóðanum');
  assert.match(src, /window\.Ar\.nu\(\)/);
});

test('villa í lestri er aldrei tala, og tómur listi er ekki villa', () => {
  const v = H.talaLinu('villa', '0 kr', '0 kröfur');
  assert.strictEqual(v.stor, 'náðist ekki'); assert.ok(!/\d/.test(v.stor + v.litil));
  assert.ok(!/\d/.test(Object.values(H.talaLinu('saeki', '0 kr', '0 kröfur')).join('')));
  assert.deepStrictEqual(H.talaLinu('ok', '0 kr', '0 kröfur'), { stor: '0 kr', litil: '0 kröfur', villa: false });
});
test('eintala og fleirtala', () => {
  assert.deepStrictEqual([0, 1, 11, 21, 57].map(n => H.fjoldi(n, 'krafa', 'kröfur')), ['0 kröfur', '1 krafa', '11 kröfur', '21 krafa', '57 kröfur']);
});

test('aðeins lestur: engin skrif, engin vafrageymsla, ekkert emoji, og skriftulínan er í index.html á eftir 153 og 166', () => {
  assert.ok(!/\.(insert|update|upsert|delete|rpc)\(/.test(src) && !/method\s*:/.test(src));
  assert.ok(!/localStorage|sessionStorage|Vidmot|AppSettings|MutationObserver/.test(src));
  assert.ok(!/\p{Extended_Pictographic}/u.test(src));
  const h = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const i = h.indexOf('588-eftirlitslinur.js');
  assert.ok(i > h.indexOf('/153-arsskodun.js') && i > h.indexOf('/166-krofu-yfirlit.js') && i > h.indexOf('/is-snid.js'));
});
