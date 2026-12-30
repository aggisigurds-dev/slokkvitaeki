// Próf á „Breyta reikningi" (580, 17.12.2026). Keyrsla: node --test test/breyta-reikningi.test.cjs
//
// AF HVERJU: „Staðfesta breytingu" klárar nýjan reikning, afturkallar gamla í Payday, kreditfærir hann og athugar skýrsluna í EINNI röð.
// Það má aldrei bila (peningar, kröfur í heimabanka kúnna):
//   1. Röðin er klára nýjan → AFTURKALLA í Payday → KREDITFÆRA → skýrsla → lesið til baka. Afturköllun á undan kreditfærslu: krafa sem er enn
//      lifandi er aldrei kreditfærð í bókunum.
//   2. Bili afturköllun stendur ekkert annað breytt (engin kreditfærsla); sendimerki sem standa eftir „OK" stöðva röðina.
//   3. FAIL-CLOSED: Payday-drög, greiddur reikningur, óþekkt staða í speglinum og hlutakredit sem fyrir er → ekkert snert.
//   4. Hvert skref er endurtakanlegt: sama staða lesin úr gögnunum, svo „Staðfesta" eftir bilun heldur áfram þar sem frá var horfið.
//   5. Kerfið sendir ALDREI neitt: hér er ekkert Payday-kall nema action 'cancel'.
// Öll gögn eru tilbúin (engin raunveruleg nöfn, kennitölur né upphæðir — repóið er opið). Ekkert fer á netið.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SKRA = path.join(__dirname, '..', 'js', 'patches', '580-breyta-reikningi.js');
const KODI = fs.readFileSync(SKRA, 'utf8');
const win = { };
vm.runInNewContext(KODI, {
  window: win, console: { log() {}, warn() {}, error() {} },
  document: { addEventListener() {}, createElement() { return {}; }, body: {} }, setTimeout, clearTimeout,
}, { filename: SKRA });
const BR = win.BreytaReikningi;

// ── gögn ─────────────────────────────────────────────────────────────────────────────────
const gamall = (yfir) => Object.assign({
  id: 1, num: 'R-000501', status: 'final', is_credit: false, greitt_med: 'reikningur', source: 'uttekt', customer_nafn: 'Prófunarfélagið ehf.',
  samtals: 3100, upphaed_an_vsk: 2500, vsk_upphaed: 600, linur: [{ desc: 'Yfirferð', qty: 2, unit_price_ex_vat: 1000, vsk_pct: 24 }, { desc: 'Skýrsla', qty: 1, unit_price_ex_vat: 500, vsk_pct: 24 }],
  invoiced_at: '2026-12-01T10:00:00Z', krafa_sent_at: '2026-12-01T10:00:00Z', dk_invoice_id: 'pd-77', paid_at: null, krafa_note: '',
}, yfir || {});
const nyr = (yfir) => Object.assign({
  id: 2, num: 'R-000510', status: 'final', is_credit: false, greitt_med: 'reikningur', source: 'uttekt', samtals: 2480,
  krafa_note: 'Leiðrétting á R-000501 — sami reikningur endurgerður, ekki ný úttekt', invoiced_at: null, krafa_sent_at: null, dk_invoice_id: null, paid_at: null,
}, yfir || {});
const speg = (status) => ({ payday_id: 'pd-77', status });

// ── hrein áætlun ────────────────────────────────────────────────────────────────────────
test('áætlun: sendur reikningur og SENT í Payday → þrjú skref, engar hindranir, röðin rétt', () => {
  const p = BR._aaetlun({ ny: nyr({ status: 'drog' }), gamall: gamall(), kreditar: [], spegill: speg('SENT') });
  assert.strictEqual(p.blockers.length, 0);
  assert.deepStrictEqual(Array.from(p.skref.map((s) => s.id)), ['klara', 'afturkalla', 'kredit', 'skyrsla', 'lesa']);
  assert.deepStrictEqual(Array.from(p.skref.map((s) => s.gert)), [false, false, false, false, false]);
  assert.strictEqual(p.gamliNum, 'R-000501'); assert.strictEqual(p.nyNum, 'R-000510');
  const t = BR._lysing(p, nyr(), gamall());
  assert.match(t, /1\. Klára R-000510/); assert.match(t, /2\. Afturkalla kröfu R-000501 í Payday/); assert.match(t, /3\. Kreditfæra R-000501/);
  assert.match(t, /ÓSENDUR/); assert.match(t, /3\.100 kr {2}→ {2}R-000510: 2\.480 kr/);
});

test('áætlun: FAIL-CLOSED — Payday-drög, GREITT í speglinum, óþekkt staða, greiddur og hlutakredit stöðva allt', () => {
  const stodvar = (yfir, hluti) => { const p = BR._aaetlun(yfir); assert.ok(p.blockers.length >= 1, 'á að stöðva'); assert.match(p.blockers.join(' '), hluti); };
  stodvar({ ny: nyr(), gamall: gamall(), kreditar: [], spegill: speg('DRAFT') }, /aðeins DRÖG í Payday/);
  stodvar({ ny: nyr(), gamall: gamall(), kreditar: [], spegill: speg('PAID') }, /GREIDDAN/);
  stodvar({ ny: nyr(), gamall: gamall(), kreditar: [], spegill: null }, /óþekkt/);
  stodvar({ ny: nyr(), gamall: gamall(), kreditar: [], spegill: speg('???') }, /óþekkt/);
  stodvar({ ny: nyr(), gamall: gamall({ paid_at: '2026-12-02T10:00:00Z' }), kreditar: [], spegill: speg('PAID') }, /GREIDDUR/);
  stodvar({ ny: nyr(), gamall: gamall(), kreditar: [{ id: 9, num: 'K2612001', samtals: -1000, status: 'final' }], spegill: speg('SENT') }, /hlutakreditfærður/);
  stodvar({ ny: nyr(), gamall: gamall({ status: 'void' }), kreditar: [], spegill: speg('SENT') }, /ógild/);
  stodvar({ ny: nyr(), gamall: gamall({ is_credit: true }), kreditar: [], spegill: speg('SENT') }, /kreditfærsla/);
  stodvar({ ny: nyr({ krafa_sent_at: '2026-12-17T10:00:00Z' }), gamall: gamall(), kreditar: [], spegill: speg('SENT') }, /þegar verið send/);
  stodvar({ ny: nyr({ paid_at: '2026-12-17T10:00:00Z' }), gamall: gamall(), kreditar: [], spegill: speg('SENT') }, /greidd/);
  stodvar({ ny: nyr({ is_credit: true }), gamall: gamall(), kreditar: [], spegill: speg('SENT') }, /kreditfærsla/);
  stodvar({ ny: nyr({ status: 'void' }), gamall: gamall(), kreditar: [], spegill: speg('SENT') }, /ógild/);
  stodvar({ ny: nyr({ krafa_note: '' }), gamall: gamall(), kreditar: [], spegill: speg('SENT') }, /ekki leiðrétting/);
  stodvar({ ny: nyr(), gamall: null, kreditar: [], spegill: null }, /fannst ekki/);
  stodvar({ ny: null, gamall: null, kreditar: [], spegill: null }, /fannst ekki/);
});

test('áætlun: ástand sem má halda áfram úr — Payday þegar afturkallað, engin krafa, fullkreditfærður', () => {
  const a = BR._aaetlun({ ny: nyr(), gamall: gamall(), kreditar: [], spegill: speg('CANCELLED') });
  assert.strictEqual(a.blockers.length, 0); assert.strictEqual(a.skref[1].gert, true, 'Payday segir þegar CANCELLED');
  const b = BR._aaetlun({ ny: nyr(), gamall: gamall({ dk_invoice_id: null, invoiced_at: null }), kreditar: [], spegill: null });
  assert.strictEqual(b.blockers.length, 0); assert.strictEqual(b.skref[1].sleppa, true, 'engin Payday-krafa → ekkert að afturkalla');
  const c = BR._aaetlun({ ny: nyr(), gamall: gamall({ dk_invoice_id: null, invoiced_at: null, krafa_sent_at: null }), kreditar: [{ id: 9, num: 'K2612001', samtals: -3100, status: 'final' }], spegill: null });
  assert.strictEqual(c.blockers.length, 0); assert.strictEqual(c.skref[2].gert, true, 'fullkreditfærður');
  const d = BR._aaetlun({ ny: nyr(), gamall: gamall({ paid_at: '2026-12-02T10:00:00Z' }), kreditar: [{ id: 9, num: 'K2612001', samtals: -3100, status: 'final' }], spegill: speg('PAID') });
  assert.strictEqual(d.blockers.length, 0, 'greiddur en þegar fullkreditfærður: heimilt (payday-push hliðið leyfir það)');
  const e = BR._aaetlun({ ny: nyr(), gamall: gamall(), kreditar: [{ id: 9, num: 'K2612001', samtals: -3100, status: 'void' }], spegill: speg('SENT') });
  assert.strictEqual(e.skref[2].gert, false, 'ógilt kredit telst ekki');
  assert.ok(BR._kreditFull(gamall(), [{ samtals: -3099, status: 'final' }]).fullt, '±2 kr námundun');
  assert.ok(!BR._kreditFull(gamall(), [{ samtals: -3000, status: 'final' }]).fullt);
});

// ── röðin með hermdum grunni ────────────────────────────────────────────────────────────
function grunnur(upphaf) {
  const db = { solur: upphaf.solur.map((r) => ({ ...r })), payday_invoices_slokk: (upphaf.spegill || []).map((r) => ({ ...r })) };
  const kallalisti = [];
  class Q {
    constructor(t) { this.t = t; this.sia = []; }
    select() { return this; }
    eq(k, v) { this.sia.push((r) => String(r[k]) === String(v)); return this; }
    like(k, v) { this.sia.push((r) => String(r[k] || '').startsWith(v.replace(/%$/, ''))); return this; }
    rows() { return (db[this.t] || []).filter((r) => this.sia.every((f) => f(r))).map((r) => ({ ...r })); }
    maybeSingle() { const x = this.rows(); return Promise.resolve({ data: x[0] || null, error: null }); }
    then(res, rej) { return Promise.resolve({ data: this.rows(), error: null }).then(res, rej); }
  }
  return { db, kallalisti, SB: { from: (t) => new Q(t) } };
}
function umhverfi(g, o) {
  const O = o || {};
  const fram = [];
  return {
    fram,
    deps: {
      SB: g.SB,
      framvinda: (id, stada, texti) => fram.push({ id, stada, texti }),
      fetchFn: async (url, opt) => {
        const b = JSON.parse(opt.body);
        g.kallalisti.push(['payday', url, b.action, b.sale_id]);
        if (O.afturkollunBregst) return { ok: false, status: 500, json: async () => ({ error: 'Payday svaraði ekki' }) };
        if (!O.merkinStanda) { const r = g.db.solur.find((x) => x.id === b.sale_id); r.invoiced_at = null; r.krafa_sent_at = null; r.dk_invoice_id = null; }
        return { ok: true, status: 200, json: async () => ({ ok: true, cancelled: 'pd-77' }) };
      },
      kreditFullt: async (rod, astaeda) => {
        g.kallalisti.push(['kredit', rod.num, astaeda]);
        if (O.kreditBregst) throw new Error('INSERT hafnað');
        if (!O.kreditHverfur) g.db.solur.push({ id: 90, num: 'K2612001', is_credit: true, credit_of: rod.id, samtals: -rod.samtals, status: 'final' });
        return { num: 'K2612001' };
      },
      skyrsla: async (id) => { g.kallalisti.push(['skyrsla', id]); if (O.skyrslaBregst) throw new Error('168 svarar ekki'); return 'skýrslan stemmir áfram'; },
    },
  };
}
const upphaf = (yfir) => ({ solur: [gamall(), nyr()], spegill: [speg('SENT')], ...(yfir || {}) });
const pantanir = (g) => g.kallalisti.map((k) => k[0]);

test('röð: klára → AFTURKALLA → KREDITFÆRA → skýrsla → lesið til baka; ekkert er sent', async () => {
  const g = grunnur(upphaf()); const u = umhverfi(g);
  const r = await BR.keyra(2, u.deps);
  assert.strictEqual(r.ok, true, JSON.stringify(r.stoppad));
  assert.deepStrictEqual(pantanir(g), ['payday', 'kredit', 'skyrsla'], 'afturköllun á undan kreditfærslu');
  assert.deepStrictEqual(g.kallalisti[0].slice(1), ['/api/payday-push', 'cancel', 1]);
  assert.match(g.kallalisti[1][2], /Leiðrétting — ný útgáfa R-000510/);
  assert.deepStrictEqual(u.fram.filter((f) => f.stada === 'ok').map((f) => f.id), ['klara', 'afturkalla', 'kredit', 'skyrsla', 'lesa']);
  const ny = g.db.solur.find((x) => x.id === 2), gam = g.db.solur.find((x) => x.id === 1);
  assert.strictEqual(ny.status, 'final'); assert.strictEqual(ny.krafa_sent_at, null); assert.strictEqual(ny.dk_invoice_id, null);
  assert.strictEqual(gam.dk_invoice_id, null); assert.strictEqual(r.nyNum, 'R-000510'); assert.strictEqual(r.gamliNum, 'R-000501');
  assert.ok(g.kallalisti.every((k) => k[0] !== 'payday' || k[2] === 'cancel'), 'aðeins cancel — aldrei send/push');
});

test('röð: afturköllun bregst → ekkert annað gert, engin kreditfærsla', async () => {
  const g = grunnur(upphaf()); const u = umhverfi(g, { afturkollunBregst: true });
  const r = await BR.keyra(2, u.deps);
  assert.strictEqual(r.ok, false); assert.strictEqual(r.stoppad.skref, 'afturkalla');
  assert.match(r.stoppad.astaeda, /Payday svaraði ekki/); assert.match(r.stoppad.astaeda, /Kreditfærslan var EKKI gerð/); assert.match(r.stoppad.astaeda, /hálfnuð/);
  assert.deepStrictEqual(pantanir(g), ['payday'], 'engin kreditfærsla');
  assert.ok(!g.db.solur.some((x) => x.is_credit), 'ekkert kredit í bókunum');
  assert.strictEqual(g.db.solur.find((x) => x.id === 1).dk_invoice_id, 'pd-77', 'gamli reikningurinn óbreyttur');
});

test('röð: Payday segir OK en sendimerkin standa → röðin stöðvast fyrir kreditfærslu (payday-push gleypir villu í clearSaleInvoiced)', async () => {
  const g = grunnur(upphaf()); const u = umhverfi(g, { merkinStanda: true });
  const r = await BR.keyra(2, u.deps);
  assert.strictEqual(r.ok, false); assert.strictEqual(r.stoppad.skref, 'afturkalla');
  assert.match(r.stoppad.astaeda, /standa enn/); assert.match(r.stoppad.astaeda, /EKKI gerð/);
  assert.deepStrictEqual(pantanir(g), ['payday']);
});

test('röð: kreditfærsla bregst eftir afturköllun → skýr skilaboð og hægt að halda áfram (afturköllun er ekki endurtekin)', async () => {
  const g = grunnur(upphaf()); const u = umhverfi(g, { kreditBregst: true });
  const r = await BR.keyra(2, u.deps);
  assert.strictEqual(r.ok, false); assert.strictEqual(r.stoppad.skref, 'kredit');
  assert.match(r.stoppad.astaeda, /afturkölluð í Payday en R-000501 er EKKI kreditfærður/);
  // áframhald: sama röð aftur, kreditfærslan virkar núna
  const u2 = umhverfi(g, {});
  const r2 = await BR.keyra(2, u2.deps);
  assert.strictEqual(r2.ok, true, JSON.stringify(r2.stoppad));
  assert.deepStrictEqual(pantanir(g).slice(2), ['kredit', 'kredit', 'skyrsla'].slice(1).length ? ['kredit', 'skyrsla'] : [], 'aðeins kredit + skýrsla í seinni keyrslu');
  assert.strictEqual(g.kallalisti.filter((k) => k[0] === 'payday').length, 1, 'afturköllun ekki endurtekin (merkin eru farin)');
  assert.strictEqual(g.db.solur.filter((x) => x.is_credit).length, 1, 'eitt kredit');
});

test('röð: kreditfærsla „tókst" en fannst ekki við lestur → stöðvast (engin tvítekning)', async () => {
  const g = grunnur(upphaf()); const u = umhverfi(g, { kreditHverfur: true });
  const r = await BR.keyra(2, u.deps);
  assert.strictEqual(r.ok, false); assert.strictEqual(r.stoppad.skref, 'kredit'); assert.match(r.stoppad.astaeda, /fannst ekki við lestur/);
});

test('röð: skýrsluathugun má ekki fella röðina — peningaskrefin eru búin, varað er við', async () => {
  const g = grunnur(upphaf()); const u = umhverfi(g, { skyrslaBregst: true });
  const r = await BR.keyra(2, u.deps);
  assert.strictEqual(r.ok, true);
  const v = u.fram.filter((f) => f.id === 'skyrsla').pop();
  assert.strictEqual(v.stada, 'varud'); assert.match(v.texti, /168 svarar ekki/); assert.match(v.texti, /áður en krafan er send/);
});

test('röð: Payday-drög / óþekkt staða → ekkert snert (hvorki Payday né kredit)', async () => {
  for (const sp of [[speg('DRAFT')], [], [speg('PAID')]]) {
    const g = grunnur(upphaf({ spegill: sp })); const u = umhverfi(g);
    const r = await BR.keyra(2, u.deps);
    assert.strictEqual(r.ok, false, JSON.stringify(sp)); assert.deepStrictEqual(g.kallalisti, [], 'ekkert kall');
  }
});

test('röð: nýja salan enn í drögum → stöðvast áður en nokkuð er afturkallað', async () => {
  const g = grunnur(upphaf({ solur: [gamall(), nyr({ status: 'drog' })] })); const u = umhverfi(g);
  const r = await BR.keyra(2, u.deps);
  assert.strictEqual(r.ok, false); assert.match(r.stoppad.astaeda, /ekki kláruð/); assert.deepStrictEqual(g.kallalisti, []);
});

test('röð: endurtekin keyrsla og áframhald úr hálfnaðri stöðu', async () => {
  // þegar afturkallað en ekki kreditfært
  const g1 = grunnur(upphaf({ solur: [gamall({ dk_invoice_id: null, invoiced_at: null, krafa_sent_at: null }), nyr()], spegill: [] })); const u1 = umhverfi(g1);
  const r1 = await BR.keyra(2, u1.deps);
  assert.strictEqual(r1.ok, true, JSON.stringify(r1.stoppad)); assert.deepStrictEqual(pantanir(g1), ['kredit', 'skyrsla'], 'engin afturköllun');
  // allt þegar gert → aðeins skýrsla og lestur, ekkert skrifað
  const u2 = umhverfi(g1);
  const r2 = await BR.keyra(2, u2.deps);
  assert.strictEqual(r2.ok, true); assert.deepStrictEqual(pantanir(g1).slice(2), ['skyrsla']);
  assert.strictEqual(g1.db.solur.filter((x) => x.is_credit).length, 1, 'kredit ekki tvítekið');
});

test('röð: lestur til baka grípur ósamræmi (ný sala ber sendimerki í lokin)', async () => {
  const g = grunnur(upphaf()); const u = umhverfi(g);
  const eldri = u.deps.skyrsla;
  u.deps.skyrsla = async (id) => { g.db.solur.find((x) => x.id === 2).krafa_sent_at = '2026-12-17T11:00:00Z'; return eldri(id); };
  const r = await BR.keyra(2, u.deps);
  assert.strictEqual(r.ok, false); assert.strictEqual(r.stoppad.skref, 'lesa'); assert.match(r.stoppad.astaeda, /ber sendimerki/);
});

test('forskoða: sýnir samtölu úr ritlinum, ekki gömlu töluna úr grunninum, og skrifar ekkert', async () => {
  const g = grunnur(upphaf({ solur: [gamall(), nyr({ status: 'drog', samtals: 100 })] }));
  const fo = await BR.forskoda(2, { SB: g.SB, nySamtals: 2480 });
  assert.strictEqual(fo.blockers.length, 0); assert.match(fo.texti, /R-000510: 2\.480 kr/); assert.deepStrictEqual(g.kallalisti, []);
  const bad = await BR.forskoda(2, { SB: grunnur(upphaf({ spegill: [speg('DRAFT')], solur: [gamall(), nyr({ status: 'drog' })] })).SB });
  assert.ok(bad.blockers.length); assert.strictEqual(bad.texti, '');
});

// ── varnir í kóðanum sjálfum ────────────────────────────────────────────────────────────
test('kóði: eina Payday-aðgerðin er cancel og hún er á undan kreditfærslunni; engin sending', () => {
  const adgerdir = [...KODI.matchAll(/action:\s*'([a-z_]+)'/g)].map((m) => m[1]);
  assert.deepStrictEqual([...new Set(adgerdir)], ['cancel']);
  const keyraKodi = KODI.slice(KODI.indexOf('async function keyra('), KODI.indexOf('/* ── FRAMVINDUGLUGGI'));
  assert.ok(keyraKodi.indexOf("action: 'cancel'") > 0 && keyraKodi.indexOf("action: 'cancel'") < keyraKodi.indexOf('await kf(st.gamall'), 'cancel á undan kreditfærslu');
  const an = KODI.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/krafa_sent_at\s*:|invoiced_at\s*:|from\([^)]*\)[\s\S]{0,40}\.(update|insert|delete|upsert)\(/.test(an), '580 skrifar ekkert beint í grunninn — aðeins 26 og payday-push gera það');
});

test('142: breytingahamur — ósendur reikningur og leiðrétting, aldrei sendur lokaður reikningur eða kredit', () => {
  const w = {};
  const K142 = path.join(__dirname, '..', 'js', 'patches', '142-sale-editor.js');
  vm.runInNewContext(fs.readFileSync(K142, 'utf8'), { window: w, console: { log() {}, warn() {}, error() {} },
    document: { addEventListener() {}, removeEventListener() {}, getElementById() { return null; }, querySelector() { return null; } }, setTimeout, clearTimeout }, { filename: K142 });
  const H = w.SaleEditor._breytingaHamur;
  const osendur = { status: 'final', is_credit: false, paid_at: null, invoiced_at: null, krafa_sent_at: null, dk_invoice_id: null, krafa_note: '' };
  assert.strictEqual(H(osendur), true, 'ósendur klár reikningur');
  assert.strictEqual(H({ ...osendur, status: 'drog', krafa_note: 'Leiðrétting á R-000501 — x' }), true, 'leiðréttingardrög');
  assert.strictEqual(H({ ...osendur, krafa_note: 'Leiðrétting á R-000501 — x' }), true, 'leiðrétting kláruð, enn ósend');
  assert.strictEqual(H({ ...osendur, status: 'drog' }), false, 'venjuleg drög eru ekki breytingahamur');
  assert.strictEqual(H({ ...osendur, krafa_sent_at: '2026-12-01T10:00:00Z' }), false, 'sendur reikningur er læstur (Breyta býr til leiðréttingu)');
  assert.strictEqual(H({ ...osendur, is_credit: true }), false);
  assert.strictEqual(H(null), false);
});

// ── eftir netvörð (17.12.2026) ──────────────────────────────────────────────────────────
test('merktur sendur en án Payday-númers: kreditfært án afturköllunar, röðin klárast og segir það skýrt', async () => {
  const g = grunnur({ solur: [gamall({ dk_invoice_id: null }), nyr()], spegill: [] }); const u = umhverfi(g);
  const p = BR._aaetlun({ ny: nyr(), gamall: gamall({ dk_invoice_id: null }), kreditar: [], spegill: null });
  assert.strictEqual(p.blockers.length, 0); assert.strictEqual(p.skref[1].sleppa, true); assert.match(p.skref[1].ath, /merktur sendur en á ekkert Payday-númer/);
  const r = await BR.keyra(2, u.deps);
  assert.strictEqual(r.ok, true, JSON.stringify(r.stoppad)); assert.deepStrictEqual(Array.from(pantanir(g)), ['kredit', 'skyrsla'], 'engin afturköllun — ekkert til að afturkalla');
  assert.ok(g.db.solur.some((x) => x.is_credit), 'kreditfært');
});

test('lifandi Payday-krafa á gamla eftir kreditfærslu fellir lesturinn (kredit án afturköllunar má aldrei standa óséð)', async () => {
  const g = grunnur(upphaf()); const u = umhverfi(g);
  // afturköllun „tekst" en spegillinn segir áfram SENT og dk_invoice_id stendur (merkinStanda) → stöðvast áður en kredit er gert
  const r = await BR.keyra(2, umhverfi(g, { merkinStanda: true }).deps);
  assert.strictEqual(r.ok, false); assert.ok(!g.db.solur.some((x) => x.is_credit));
});

test('villuskrá: stöðvun er skráð (logProblem) án kennitalna', async () => {
  const skraid = []; win.logProblem = (k, m) => skraid.push([k, m]);
  try {
    const g = grunnur(upphaf()); const u = umhverfi(g, { afturkollunBregst: true });
    await BR.keyra(2, u.deps);
    assert.strictEqual(skraid.length, 1); assert.strictEqual(skraid[0][0], 'breyta_reikningi_stoppad'); assert.match(skraid[0][1], /skref afturkalla/);
    const k = grunnur(upphaf({ solur: [gamall(), nyr({ krafa_note: 'Leiðrétting á R-000501' })] }));
    skraid.length = 0;
    const u2 = umhverfi(k, {}); u2.deps.fetchFn = async () => ({ ok: false, status: 500, json: async () => ({ error: 'kt 0101010101 hafnað 010101-0101' }) });
    await BR.keyra(2, u2.deps);
    assert.ok(skraid.length === 1 && !/\d{6}-?\d{4}/.test(skraid[0][1]), 'engin kennitala í villuskránni: ' + skraid[0][1]);
  } finally { delete win.logProblem; }
});
