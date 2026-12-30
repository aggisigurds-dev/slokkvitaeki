// Próf á „Breyta reikningi" beint í glugga lokaðrar sölu (142 + 580, 30.12.2026). Keyrsla: node --test test/breyta-innan-gluggans.test.cjs
//
// AF HVERJU: greidd kort-/reiðufjársala var alveg læst í „Breyta sölu" og „Bakfæra og nýtt" opnaði tvo glugga og missti heildarafsláttinn.
// Það sem má aldrei bila:
//   1. greiddur REIKNINGUR (krafa) er áfram læstur og röðin stöðvast á honum; aðeins kort/reiðufé án Payday má bakfæra greitt;
//   2. heildarafsláttur fer á línurnar AÐEINS ef samtalan verður nákvæmlega sú sama og enginn línuafsláttur er fyrir (engin tvöföldun);
//   3. staðfestingin segir hvað þarf að gera upp í posanum eða kassanum;
//   4. röðin klárar nýju söluna, kreditfærir þá gömlu og kallar aldrei á Payday fyrir staðgreidda sölu.
// Öll gögn eru tilbúin. Ekkert fer á netið.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const hlada = (skra) => {
  const win = {}, S = path.join(__dirname, '..', 'js', 'patches', skra);
  vm.runInNewContext(fs.readFileSync(S, 'utf8'), { window: win, console: { log() {}, warn() {}, error() {} }, setTimeout, clearTimeout,
    document: { addEventListener() {}, removeEventListener() {}, getElementById() { return null; }, querySelector() { return null; }, createElement() { return {}; }, body: {} } }, { filename: S });
  return win;
};
const SE = hlada('142-sale-editor.js').SaleEditor;
const BR = hlada('580-breyta-reikningi.js').BreytaReikningi;

const kort = (y) => Object.assign({ id: 1, num: 'R-000501', status: 'final', is_credit: false, greitt_med: 'kort', paid_at: '2026-01-05T10:00:00Z',
  invoiced_at: null, krafa_sent_at: null, dk_invoice_id: null, samtals: 868, afslattur: 372, krafa_note: '',
  linur: [{ desc: 'Vara A', qty: 4, unit_price_ex_vat: 150, vsk_pct: 24 }, { desc: 'Vara B', qty: 1, unit_price_ex_vat: 400, vsk_pct: 24 }] }, y || {});
const ny = (y) => Object.assign({ id: 2, num: 'R-000510', status: 'final', is_credit: false, greitt_med: 'kort', paid_at: '2026-01-06T10:00:00Z', samtals: 1054,
  krafa_note: 'Leiðrétting á R-000501 — sami reikningur endurgerður, ekki ný úttekt' }, y || {});

test('hvaða lokuðu sölum má breyta beint í glugganum', () => {
  const ma = SE._maBreytaInnan;
  assert.strictEqual(ma(kort()), true, 'greidd kortasala');
  assert.strictEqual(ma(kort({ greitt_med: 'reidufe' })), true, 'greidd reiðufjársala');
  const krafa = { greitt_med: 'reikningur', invoiced_at: 'x', dk_invoice_id: 'pd-1' };
  assert.strictEqual(ma(kort({ ...krafa, paid_at: null })), true, 'send ógreidd krafa');
  assert.strictEqual(ma(kort(krafa)), false, 'greidd krafa er áfram læst');
  assert.strictEqual(ma(kort({ dk_invoice_id: 'pd-1' })), false, 'kortasala sem er líka í Payday');
  assert.strictEqual(ma(kort({ greitt_med: 'greitt_sidar' })), false);
  for (const y of [{ is_credit: true }, { status: 'void' }, { num: '' }, { status: 'drog', paid_at: null }]) assert.strictEqual(ma(kort(y)), false, JSON.stringify(y));
  assert.strictEqual(ma(null), false);
});

test('heildarafsláttur fer á línurnar aðeins þegar samtalan stendur nákvæmlega', () => {
  const f = SE._afslatturAlinur, l = kort().linur;
  assert.deepStrictEqual(Array.from(f(l, 30, 868), x => x.discount_pct), [30, 30]);
  assert.strictEqual(l[0].discount_pct, undefined, 'upprunalegu línurnar breytast ekki');
  assert.strictEqual(f(l, 30, 870), null, 'samtalan stemmir ekki → krónutalan stendur');
  assert.strictEqual(f([{ ...l[0], discount_pct: 10 }, l[1]], 30, 868), null, 'línuafsláttur fyrir → aldrei lagt ofan á');
  assert.strictEqual(f(l, 0, 1240), null); assert.strictEqual(f([], 30, 0), null);
});

test('áætlun: staðgreidd sala má bakfæra, greidd krafa ekki, og ný sala má ekki vera greidd á móti kröfu', () => {
  const p = (n, g) => BR._aaetlun({ ny: n, gamall: g, kreditar: [], spegill: null });
  const a = p(ny(), kort());
  assert.strictEqual(a.blockers.length, 0); assert.strictEqual(a.skref[1].sleppa, true, 'ekkert í Payday');
  assert.strictEqual(p(ny({ greitt_med: 'reikningur', paid_at: null }), kort()).blockers.length, 0, 'kort → á reikning');
  assert.match(p(ny(), kort({ greitt_med: 'reikningur' })).blockers.join(' '), /GREIDDUR/);
  assert.match(p(ny(), kort({ dk_invoice_id: 'pd-1' })).blockers.join(' '), /GREIDDUR/);
  assert.match(p(ny(), kort({ greitt_med: 'reikningur', paid_at: null })).blockers.join(' '), /merkt greidd/);
});

test('staðfestingin segir uppgjörið', () => {
  const t = (n, g) => { g = g || kort(); return BR._lysing(BR._aaetlun({ ny: n, gamall: g, kreditar: [], spegill: null }), n, g); };
  assert.match(t(ny()), /á eftir að greiða 186 kr/);
  assert.match(t(ny({ samtals: 800 })), /á inni 68 kr\. Endurgreiddu það í posanum/);
  assert.match(t(ny({ samtals: 868 })), /ekkert að gera upp/);
  assert.match(t(ny({ greitt_med: 'reidufe', samtals: 868 })), /úr kort í reiðufé/);
  const r = t(ny({ greitt_med: 'reikningur', paid_at: null }));
  assert.match(r, /868 kr voru skráðar greiddar/); assert.match(r, /ÓSENDUR/);
  assert.ok(!/ÓSENDUR/.test(t(ny())), 'greiddur reikningur bíður ekki í Kröfuyfirliti');
});

function umhverfi(solur) {
  const koll = [];
  const SB = { from: (tafla) => { const sia = []; const q = { select: () => q, eq: (k, v) => { sia.push(r => String(r[k]) === String(v)); return q; },
    like: (k, v) => { sia.push(r => String(r[k] || '').startsWith(v.replace(/%$/, ''))); return q; },
    rows: () => (tafla === 'solur' ? solur : []).filter(r => sia.every(f => f(r))).map(r => ({ ...r })),
    maybeSingle: async () => ({ data: q.rows()[0] || null, error: null }), then: (a, b) => Promise.resolve({ data: q.rows(), error: null }).then(a, b) }; return q; } };
  const deps = { SB, fetchFn: async () => { koll.push('payday'); return { ok: true, json: async () => ({ ok: true }) }; }, skyrsla: async () => 'engin',
    kreditFullt: async (r) => { koll.push('kredit ' + r.num); solur.push({ id: 90 + koll.length, num: 'K260100' + koll.length, is_credit: true, credit_of: r.id, samtals: -r.samtals, status: 'final' }); } };
  return { koll, SB, deps };
}
const DROG = { krafa_note: ny().krafa_note, greitt_med: 'kort', paid_at: 'x', samtals: 1, status: 'drog' };

test('röðin: staðgreidd sala er bakfærð án Payday-kalls og lesin til baka', async () => {
  const { koll, SB, deps } = umhverfi([kort(), ny()]);
  const r = await BR.keyra(2, deps);
  assert.strictEqual(r.ok, true, JSON.stringify(r.stoppad)); assert.strictEqual(r.stadgr, true);
  assert.deepStrictEqual(koll, ['kredit R-000501']);
  const aftur = await BR.keyra(2, deps);
  assert.strictEqual(aftur.ok, true); assert.strictEqual(koll.length, 1, 'endurtekin keyrsla kreditfærir ekki aftur');
  const f = await BR.forskodaNyjan(DROG, 'R-000501', { SB });
  assert.match(f.blockers.join(' '), /þegar bakfærður/);
});

test('tvær vélar: önnur kláruð leiðrétting á sama reikningi stöðvar röðina, líka þótt búið sé að kreditfæra', async () => {
  const { koll, deps } = umhverfi([kort(), ny(), ny({ id: 3, num: 'R-000511' }), { id: 9, num: 'K2601001', is_credit: true, credit_of: 1, samtals: -868, status: 'final' }]);
  const r = await BR.keyra(3, deps);
  assert.strictEqual(r.ok, false); assert.match(r.stoppad.astaeda, /ÞEGAR kláraða leiðréttingu: R-000510/); assert.deepStrictEqual(koll, []);
  const kred = umhverfi([kort(), ny(), ny({ id: 3, num: 'R-000511' }), { id: 9, num: 'K2601009', is_credit: true, credit_of: 2, samtals: -ny().samtals, status: 'final' }]);
  assert.strictEqual((await BR.keyra(3, kred.deps)).ok, true, 'sjálf bakfærð leiðrétting telst ekki');
  const ogild = umhverfi([kort(), ny(), ny({ id: 3, num: 'R-000511', status: 'void' })]);
  assert.strictEqual((await BR.keyra(2, ogild.deps)).ok, true, 'ógild leiðrétting telst ekki');
});

test('hálfnuð röð: nýju söluna má ekki bakfæra fyrr en sú gamla er bakfærð, og röðin klárast úr gögnunum', async () => {
  const { koll, SB, deps } = umhverfi([kort(), ny()]);
  const f = await BR.forskodaNyjan({ ...DROG, krafa_note: 'Leiðrétting á R-000510 — sami' }, 'R-000510', { SB });
  assert.match(f.blockers.join(' '), /R-000501 er enn óbakfærður/);
  assert.strictEqual((await BR.keyra(2, deps)).ok, true); assert.deepStrictEqual(koll, ['kredit R-000501']);
  const g = await BR.forskodaNyjan({ ...DROG, krafa_note: 'Leiðrétting á R-000510 — sami' }, 'R-000510', { SB });
  assert.strictEqual(g.blockers.length, 0, 'keðja leiðréttinga er heimil þegar sú fyrri er kláruð: ' + g.blockers.join(' '));
});

test('0 kr sala er ekki bakfæranleg í glugganum', () => {
  assert.strictEqual(SE._maBreytaInnan(kort({ samtals: 0 })), false);
});

test('142: forskoðað og staðfest ÁÐUR en nokkuð er skrifað; 167: einn takki í stað tveggja glugga', () => {
  const k = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '142-sale-editor.js'), 'utf8');
  const f = k.slice(k.indexOf('async function bakfaeraOgGeraNyjan'), k.indexOf('// ── Footer + actions'));
  const r = ['leidrettingSemErTil(', 'BR.forskodaNyjan(', 'breyttirReitir(', "okText: 'Bakfæra og gera nýjan'", 'kort.inert = true', 'til2 = await leidrettingSemErTil(', '.insert(rod)', 'commit({ finalize: true, breyting: true })', 'BR.keyraMedGlugga(nyId)'].map(x => f.indexOf(x));
  assert.ok(r.every((x, i) => x > 0 && (i === 0 || x > r[i - 1])), 'röðin í kóðanum: ' + r.join(','));
  assert.ok(!/bakfaeraOgNytt|_hr-bakfaera-nyjan/.test(fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '167-hreyfingarlisti.js'), 'utf8')));
});
