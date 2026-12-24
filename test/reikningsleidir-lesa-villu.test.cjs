// Próf: leiðir sem stofna sölu, drög eða kredit lesa `error` úr uppflettingunni á undan (24.12.2026).
// Keyrsla: node --test test/reikningsleidir-lesa-villu.test.cjs
//
// AF HVERJU: supabase-js kastar ekki villu, hún kemur í svarinu ({ data: null, error }). Leið sem les aðeins `data` heldur þá að „ekkert
// sé til" og býr til ANNAN reikning, aðra leiðréttingu eða aðra kreditfærslu. Hér er hver leið keyrð á gervigrunni sem bilar á völdum
// lestri, og líka á grunni sem svarar rétt: þá verður nákvæmlega EIN sala til og engin aukaspurning birtist.
// Regla sem má aldrei bila: vistun á vettvangi (165) er aldrei stöðvuð — aðeins spurt eða sagt frá.
// Kóðinn er tekinn úr skránum sjálfum. Öll gögn eru tilbúin (repóið er opið). Ekkert fer á netið.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const les = (f) => fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8').replace(/\r\n/g, '\n');
const brot = (s, fra, til) => { const i = s.indexOf(fra), j = s.indexOf(til, i + 1); assert.ok(i >= 0 && j > i, 'fann ekki ' + fra); return s.slice(i, j); };
const afrit = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const DAGUR = '2026-12-24';

// Gervigrunnur í stíl supabase-js: kastar aldrei. bilun(kall) → 'villa' (ekkert gerist) eða 'svartynt' (skrifin fara inn, svarið týnist).
function grunnur(toflur) {
  const g = { toflur: Object.assign({ solur: [], fyrirtaeki: [], vidskiptavinir: [], uttaeki: [], verkbeidnir: [], verklidur: [] }, afrit(toflur)), koll: [], bilun: () => null };
  let nr = 900, tif = 0;
  const klukka = () => DAGUR + 'T12:00:' + String(++tif % 60).padStart(2, '0') + 'Z';
  const LIKE = (v) => new RegExp('^' + String(v).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '[\\s\\S]*') + '$');
  g.sb = {
    rpc: async () => ({ data: 'K2612001', error: null }),
    from(tafla) {
      const k = { tafla, ad: 'select', gogn: null, sia: [], ein: false, n: Infinity, reitir: '' }, f = {};
      const sia = (heiti, profun) => (d, v) => { k.sia.push([heiti, d, v]); (k.prof = k.prof || []).push((r) => profun(r[d], v)); return f; };
      Object.assign(f, {
        select: (r) => { k.reitir = r || '*'; return f; }, order: () => f, range: () => f, limit: (n) => { k.n = n; return f; },
        insert: (x) => { k.ad = 'insert'; k.gogn = afrit(x); return f; }, update: (x) => { k.ad = 'update'; k.gogn = afrit(x); return f; },
        eq: sia('eq', (a, b) => String(a) === String(b)), neq: sia('neq', (a, b) => a !== b), is: sia('is', (a, b) => (a == null ? null : a) === b),
        in: sia('in', (a, b) => b.map(String).includes(String(a))), like: sia('like', (a, b) => LIKE(b).test(String(a || ''))), ilike: sia('ilike', (a, b) => LIKE(b).test(String(a || ''))),
        gte: sia('gte', (a, b) => String(a) >= String(b)), lt: sia('lt', (a, b) => String(a) < String(b)),
        single: () => { k.ein = true; return f; }, maybeSingle: () => { k.ein = true; return f; },
        then: (a, b) => Promise.resolve().then(() => {
          g.koll.push(k);
          const bil = g.bilun(k), villa = { data: null, error: { message: 'Failed to fetch' } };
          if (bil === 'villa') return villa;
          const radir = g.toflur[tafla] = g.toflur[tafla] || [];
          let ut;
          if (k.ad === 'insert') { const id = ++nr; const r = Object.assign({ id, num: 'R-000' + id, created_at: klukka(), updated_at: klukka() }, k.gogn); radir.push(r); ut = [r]; }
          else {
            ut = radir.filter((r) => (k.prof || []).every((p) => p(r)));
            if (k.ad === 'update') ut.forEach((r) => Object.assign(r, k.gogn, { updated_at: klukka() }));
          }
          if (bil === 'svartynt') return villa;
          ut = afrit(ut.slice(0, k.n));
          return { data: k.ein ? (ut[0] || null) : ut, error: null };
        }).then(a, b),
      });
      return f;
    },
  };
  g.nyjar = () => g.koll.filter((k) => k.tafla === 'solur' && k.ad === 'insert');
  g.skrif = () => g.koll.filter((k) => k.ad !== 'select');
  return g;
}
const er = (tafla, dalkur) => (k) => k.ad === 'select' && k.tafla === tafla && (!dalkur || k.sia.some((s) => s[1] === dalkur));
const HLJOTT = { log() {}, warn() {}, error() {} };

// Umhverfi vafrans: svör notandans koma úr biðröð (`svor`); spurning sem ekkert svar er til við fellir prófið.
class Vakt { observe() {} disconnect() {} }
function umhverfi(g, auka) {
  const v = { spurt: [], sagt: [], svor: [], villuskra: [], stofnud: 0 };
  const svara = (m) => { v.spurt.push(String(m)); assert.ok(v.svor.length, 'óvænt spurning: ' + m); return v.svor.shift(); };
  const c = Object.assign({ console: HLJOTT, setTimeout() { return 0; }, clearTimeout() {}, setInterval() { return 0; }, Date, JSON, Math, Promise, MutationObserver: Vakt,
    DB: { sb: g.sb, cache: { jobs: [] }, fetchAll: async (q) => { const r = await q(0, 999); if (r.error) throw r.error; return r.data; } },
    alert: (m) => v.sagt.push(String(m)), confirm: svara, Confirm: { show: async (m) => svara(m) }, Toast: { show: (m) => v.sagt.push(String(m)) },
    logProblem: (teg, t) => v.villuskra.push(teg + ': ' + t),
    document: { addEventListener() {}, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], body: { appendChild() {} }, head: { appendChild() {} },
      createElement: (merki) => { v.stofnud++; return { style: {}, classList: { add() {} }, appendChild() {}, set textContent(t) { if (merki !== 'style') v.sagt.push(String(t)); } }; } } }, auka);
  c.window = c; vm.createContext(c); v.c = c;
  return v;
}
const keyra = (v, kodi, nafn) => vm.runInContext(kodi, v.c, { filename: nafn });

/* ── 580 Breyta reikningi ─────────────────────────────────────────────────────────────────────────────── */
const GAMALL = { id: 1, num: 'R-000501', status: 'final', is_credit: false, greitt_med: 'reikningur', samtals: 1240, linur: [{ desc: 'Yfirferð', qty: 1, unit_price_ex_vat: 1000, vsk_pct: 24 }], krafa_sent_at: 'x', dk_invoice_id: 'pd-1' };
const NYR = { id: 2, num: 'R-000510', status: 'final', is_credit: false, greitt_med: 'reikningur', samtals: 1240, krafa_note: 'Leiðrétting á R-000501 — sami reikningur endurgerður' };
function breyta(solur) {
  const g = grunnur({ solur, payday_invoices_slokk: [{ payday_id: 'pd-1', status: 'SENT' }] });
  const v = umhverfi(g, {}); const opnad = [];
  v.c.SaleEditor = { erIPayday: (s) => !!s.krafa_sent_at, openByNum: (n) => { opnad.push('num:' + n); }, openById: (id) => { opnad.push('id:' + id); },
    leidrettaById: async (id) => { opnad.push('ny:' + id); return (await g.sb.from('solur').insert({ krafa_note: 'Leiðrétting á R-000501 — ný' }).select('id,num').single()).data; } };
  keyra(v, les('patches/580-breyta-reikningi.js'), '580');
  return { g, v, opnad, BR: v.c.BreytaReikningi };
}
test('580 „Breyta": bregðist leitin að leiðréttingu er spurt — „Hætta við" stofnar ekkert', async () => {
  const { g, v, opnad, BR } = breyta([GAMALL, NYR]); g.bilun = (k) => (er('solur', 'krafa_note')(k) ? 'villa' : null); v.svor = [false];
  await BR.opna('R-000501');
  assert.equal(g.nyjar().length, 0); assert.deepEqual(opnad, []);
  assert.match(v.spurt[0], /Gat ekki athugað hvort leiðrétting á R-000501 er þegar til\. Ekkert var búið til/);
});
test('580 „Breyta": „Reyna aftur" finnur leiðréttinguna sem er til í stað þess að búa til aðra', async () => {
  const { g, v, opnad, BR } = breyta([GAMALL, NYR]); let n = 0; g.bilun = (k) => (er('solur', 'krafa_note')(k) && n++ === 0 ? 'villa' : null); v.svor = [true];
  await BR.opna('R-000501');
  assert.equal(g.nyjar().length, 0); assert.deepEqual(opnad, ['id:2']);
});
test('580 „Breyta": svari grunnurinn rétt og engin leiðrétting er til verður nákvæmlega ein til, án spurningar', async () => {
  const { g, v, opnad, BR } = breyta([GAMALL]);
  await BR.opna('R-000501');
  assert.equal(g.nyjar().length, 1); assert.deepEqual(opnad, ['ny:1']); assert.deepEqual(v.spurt, []);
});
test('580 „Staðfesta": bregðist leitin að kreditfærslum (kredit_a) er EKKERT kreditfært né afturkallað', async () => {
  const kredit = { id: 3, num: 'K2612009', is_credit: true, status: 'final', samtals: -1240, kredit_a: 'R-000501' };   // tengd aðeins með kredit_a
  const { g, BR } = breyta([GAMALL, NYR, kredit]); g.bilun = (k) => (er('solur', 'kredit_a')(k) ? 'villa' : null);
  const gert = [];
  await assert.rejects(() => BR.keyra(2, { fetchFn: async () => { gert.push('afturkollun'); return { ok: true, json: async () => ({ ok: true }) }; }, kreditFullt: async () => { gert.push('kredit'); }, skyrsla: async () => 'ok' }), /Gat ekki lesið kreditfærslur R-000501/);
  assert.deepEqual(gert, []);
  assert.equal(g.skrif().length, 0);
});

/* ── 165 Klára heimsókn ───────────────────────────────────────────────────────────────────────────────── */
const K165 = les('patches/165-visit-workflow.js');
const FELAG = { id: 7, nafn: 'Prófunarfélagið ehf.', kennitala: '000000-0000', customer_base_id: 70 };
function heimsokn(solur) {
  const g = grunnur({ solur: solur || [], fyrirtaeki: [FELAG], uttaeki: [{ id: 11 }] });
  const v = umhverfi(g, { totalsFromLinur: () => ({ subEx: 1000, vsk: 240, total: 1240, afslattur: 0 }), vegnaSkodunar: () => 'ársskoðunar', loadTrip: () => ({}), saveTrip() {}, syndTala: () => null,
    afritEftirUttekt: async () => {}, visitInvoiceOpts: () => ({}), open: () => null });
  keyra(v, brot(K165, '  async function finalizeVisit(', '  // 19.11.2026 (Agnar: „má ekki senda skýrslurnar út') + '\nthis.klara = finalizeVisit;', '165');
  v.klara = () => v.c.klara({ coId: 7, coNafn: FELAG.nafn, visit: { units: [{ id: 11 }], servicedIds: [11] }, linur: [], today: DAGUR, sidast: DAGUR, next: '2027-12-24', sb: g.sb, starfsmadur: 'Prófari', vd: null });
  return { g, v };
}
const DAGSINS = { id: 5, num: 'R-000005', customer_nafn: FELAG.nafn, source: 'uttekt', status: 'final', created_at: DAGUR + 'T09:00:00Z' };
test('165: bregðist leitin að reikningi dagsins er spurt — „Hætta við" breytir engu, hvorki sölu né tækjum', async () => {
  const { g, v } = heimsokn([DAGSINS]); g.bilun = (k) => (er('solur', 'source')(k) ? 'villa' : null); v.svor = [false];
  await v.klara();
  assert.match(v.spurt[0], /Gat ekki athugað hvort reikningur dagsins er til/); assert.match(v.spurt[0], /Halda áfram\?/);
  assert.equal(g.skrif().length, 0);
});
test('165: vistun á vettvangi stöðvast ALDREI — „Í lagi" vistar þótt leitin hafi brugðist', async () => {
  const { g, v } = heimsokn(); g.bilun = (k) => (er('solur', 'source')(k) ? 'villa' : null); v.svor = [true];
  const ut = await v.klara();
  assert.equal(g.nyjar().length, 1); assert.ok(ut.saleId); assert.equal(v.spurt.length, 1);
});
test('165: bregðist lesturinn á félaginu einu sinni er reynt aftur og salan ber kennitöluna', async () => {
  const { g, v } = heimsokn(); let n = 0; g.bilun = (k) => (er('fyrirtaeki')(k) && n++ === 0 ? 'villa' : null);
  await v.klara();
  assert.equal(g.nyjar().length, 1); assert.equal(g.nyjar()[0].gogn.customer_kt, '000000-0000'); assert.equal(g.nyjar()[0].gogn.customer_base_id, 70);
  assert.deepEqual(v.sagt, []);
});
test('165: náist félagið alls ekki vistast salan samt og það er SAGT að kennitöluna vanti', async () => {
  const { g, v } = heimsokn(); g.bilun = (k) => (er('fyrirtaeki')(k) ? 'villa' : null);
  const ut = await v.klara();
  assert.equal(g.nyjar().length, 1); assert.equal(g.nyjar()[0].gogn.customer_kt, null); assert.equal(g.nyjar()[0].gogn.customer_id, 7); assert.ok(ut.saleId);
  assert.equal(g.koll.filter(er('fyrirtaeki')).length, 2, 'reynt nákvæmlega einu sinni aftur');
  assert.equal(v.sagt.length, 1); assert.match(v.sagt[0], new RegExp(ut.saleNum + ' vistaðist ÁN KENNITÖLU'));
});
test('165: venjuleg heimsókn stofnar nákvæmlega eina sölu, án spurningar og án viðvörunar; félagið lesið einu sinni', async () => {
  const { g, v } = heimsokn();
  await v.klara();
  assert.equal(g.nyjar().length, 1); assert.equal(g.nyjar()[0].gogn.customer_kt, '000000-0000'); assert.deepEqual(v.spurt, []); assert.deepEqual(v.sagt, []);
  assert.equal(g.koll.filter(er('fyrirtaeki')).length, 1);
});
test('165: sé reikningur dagsins til er áfram spurt um hann, eins og áður', async () => {
  const { g, v } = heimsokn([DAGSINS]); v.svor = [false];
  await v.klara();
  assert.match(v.spurt[0], /ÞEGAR til[\s\S]*R-000005/); assert.equal(g.nyjar().length, 0);
});

/* ── 121 Sótt ✓ ───────────────────────────────────────────────────────────────────────────────────────── */
const SEND = { id: 41, num: 'R-000041', status: 'final', krafa_sent_at: '2026-11-01T10:00:00Z', customer_nafn: 'Prófun ehf', customer_id: 7, samtals: 2480, athugasemdir: 'upphafleg',
  linur: [{ desc: 'Yfirferð', qty: 2, unit_price_ex_vat: 1000, vsk_pct: 24 }], updated_at: '2026-11-01T10:00:00Z' };
const JOB = { id: 1, num: 'R-000041-V1', customer: 'Prófun ehf', units: [] };
const TAEKI = [{ checked: true, unit: { id: 1, serial: 'A1' } }];
const VIDBOT = [{ name: 'Nýtt tæki', qty: 1, unit_price_ex_vat: 10000, vsk_pct: 24 }];
function sott(solur) {
  const g = grunnur({ solur }); const v = umhverfi(g, { SaleEditor: { erIPayday: (s) => !!s.krafa_sent_at } });
  v.c.DB.getJob = () => JOB;
  keyra(v, les('patches/121-pickup-checkout.js'), '121');
  v.klara = (sala, vidbot, borgun) => v.c.PickupCheckout._sendSala.finalizePickup(JOB, sala, TAEKI, vidbot || VIDBOT, borgun || 'kort', null, null, 0, 0, '', false);
  v.gamla = () => g.toflur.solur.find((s) => s.id === 41);
  return { g, v };
}
test('121: viðbótin er stofnuð Á UNDAN athugasemdinni, sem ber númer nýju sölunnar — nákvæmlega ein ný sala', async () => {
  const { g, v } = sott([SEND]);
  const ut = await v.klara(SEND);
  assert.deepEqual(g.skrif().filter((k) => k.tafla === 'solur').map((k) => k.ad), ['insert', 'update']);
  assert.equal(g.nyjar().length, 1); assert.deepEqual(v.spurt, []); assert.deepEqual(v.sagt, []);
  assert.ok(v.gamla().athugasemdir.endsWith('; viðbótin fór á nýja sölu ' + ut.vidbot.num));
});
test('121: mistakist stofnun viðbótarinnar segir gamla salan ekki að hún hafi farið á nýja sölu', async () => {
  const { g, v } = sott([SEND]); g.bilun = (k) => (k.tafla === 'solur' && k.ad === 'insert' ? 'villa' : null);
  await assert.rejects(() => v.klara(SEND));
  assert.equal(v.gamla().athugasemdir, 'upphafleg');
});
test('121: mistakist athugasemdin eftir á er ekki kastað (engin önnur sala við næstu tilraun) heldur sagt frá', async () => {
  const { g, v } = sott([SEND]); g.bilun = (k) => (k.tafla === 'solur' && k.ad === 'update' ? 'villa' : null);
  const ut = await v.klara(SEND);
  assert.equal(g.toflur.solur.length, 2); assert.equal(ut.vidbot.samtals, 12400);
  assert.equal(v.sagt.length, 1); assert.match(v.sagt[0], /Salan vistaðist, EN 1 staða/); assert.ok(v.sagt[0].includes('athugasemd um viðbótina (' + ut.vidbot.num + ') fór EKKI á R-000041'));
  assert.match(v.sagt[0], /Ekki endurtaka „Sótt"/);
});
test('121: týnist svarið við stofnuninni finnur næsta tilraun söluna; „Hætta við" notar hana og bætir athugasemdinni við einu sinni', async () => {
  const { g, v } = sott([SEND]); let n = 0; g.bilun = (k) => (k.tafla === 'solur' && k.ad === 'insert' && n++ === 0 ? 'svartynt' : null);
  await assert.rejects(() => v.klara(SEND));
  v.svor = [false];
  const ut = await v.klara(SEND);
  assert.equal(g.toflur.solur.length, 2, 'aðeins ein viðbótarsala'); assert.match(v.spurt[0], new RegExp('ÞEGAR á sölu ' + ut.vidbot.num));
  assert.equal(v.gamla().athugasemdir.split('nýja sölu ' + ut.vidbot.num).length, 2);
  v.svor = [false]; await v.klara(SEND);   // þriðja tilraun: athugasemdin stendur þegar
  assert.equal(g.toflur.solur.length, 2); assert.equal(v.gamla().athugasemdir.split('nýja sölu ' + ut.vidbot.num).length, 2);
  v.svor = [true]; await v.klara(SEND);    // „Í lagi": raunveruleg önnur eins viðbót er áfram leyfð
  assert.equal(g.toflur.solur.length, 3);
});
test('121: önnur viðbót (aðrar línur) við sömu sölu spyr einskis', async () => {
  const { g, v } = sott([SEND]);
  await v.klara(SEND); await v.klara(SEND, [{ name: 'Skilti', qty: 2, unit_price_ex_vat: 500, vsk_pct: 24 }]);
  assert.equal(g.nyjar().length, 2); assert.deepEqual(v.spurt, []);
});
test('121: bregðist leitin að fyrri viðbót er ekkert skrifað', async () => {
  const { g, v } = sott([SEND]); g.bilun = (k) => (er('solur', 'source')(k) ? 'villa' : null);
  await assert.rejects(() => v.klara(SEND), /Náði ekki að athuga hvort viðbótin er þegar til[\s\S]*ekkert var vistað/);
  assert.equal(g.skrif().length, 0);
});
test('121: náist salan ekki við opnun opnast glugginn EKKI tómur (stofnaði áður aðra sölu á sama R-númeri)', async () => {
  const { g, v } = sott([SEND]); g.bilun = (k) => (er('solur', 'num')(k) ? 'villa' : null);
  v.c.PickupCheckout.open(1); await new Promise((r) => setTimeout(r, 20));
  assert.equal(v.stofnud, 0, 'enginn gluggi'); assert.equal(v.sagt.length, 1); assert.match(v.sagt[0], /Náði ekki að sækja söluna R-000041[\s\S]*Ekkert var vistað/);
  g.bilun = () => null; v.c.PickupCheckout.open(1); await new Promise((r) => setTimeout(r, 20));
  assert.ok(v.stofnud > 0, 'næsta tilraun opnar gluggann');
});
test('121 leið B: engin sala til → nákvæmlega ein stofnuð; sé hún orðin til eða leitin brestur er ekkert stofnað', async () => {
  const a = sott([]); await a.v.klara(null); assert.equal(a.g.nyjar().length, 1); assert.equal(a.g.nyjar()[0].gogn.num, 'R-000041');
  await assert.rejects(() => a.v.klara(null), /R-000041 er þegar til[\s\S]*Ekkert var vistað/); assert.equal(a.g.nyjar().length, 1);
  const b = sott([]); b.g.bilun = (k) => (er('solur', 'num')(k) ? 'villa' : null);
  await assert.rejects(() => b.v.klara(null), /Náði ekki að athuga hvort salan R-000041 er þegar til/); assert.equal(b.g.skrif().length, 0);
});

/* ── Systkini ─────────────────────────────────────────────────────────────────────────────────────────── */
function brunakerfi(solur) {
  const g = grunnur({ solur, fyrirtaeki: [FELAG] }); const v = umhverfi(g, {});
  keyra(v, les('patches/291-brunakerfi-reikningur.js'), '291');
  v.klara = (saleId) => v.c.BrunakerfiReikningur.onFinal({ co: FELAG, year: 2026, linur: [{ name: 'Skoðun', qty: 1, price: 1000 }], verdTotal: 1240, verdGross: 1240, saleId: saleId || null });
  return { g, v };
}
const BK = { id: 8, num: 'R-000008', source: 'brunakerfi', customer_id: 7, status: 'drog', created_at: '2026-05-01T10:00:00Z', samtals: 1240 };
test('291 brunakerfi við LOKIÐ: brostin leit stofnar engin drög og segir frá; annars ein drög, og engin sé reikningur til', async () => {
  const a = brunakerfi([BK]); a.g.bilun = (k) => (er('solur')(k) ? 'villa' : null);
  assert.equal(await a.v.klara(), null); assert.equal(await a.v.klara(8), null);
  assert.equal(a.g.nyjar().length, 0); assert.match(a.v.sagt[0], /Náði ekki að athuga hvort reikningur er þegar til/);
  assert.equal(await a.v.c.BrunakerfiReikningur.findInvoice(7, 2026, null), null, 'findInvoice skilar áfram röð eða null');
  const b = brunakerfi([]); assert.ok(await b.v.klara()); assert.equal(b.g.nyjar().length, 1);
  const c = brunakerfi([BK]); assert.equal((await c.v.klara()).id, 8); assert.equal(c.g.nyjar().length, 0);
});
async function brunareikningur(solur, bilun, svor) {
  const g = grunnur({ solur }); g.bilun = bilun || (() => null);
  const v = umhverfi(g, { SB: () => g.sb, S: { co: FELAG, data: { meta: {}, verd: { linur: [] } } }, model: () => ({ linur: [{ name: 'Skoðun', qty: 1, price: 1000 }], verdTotal: 1240, verdGross: 1240 }), num: Number, fmtKr: String, VAT_PCT: 24,
    linuHeiti: (l) => l.name, linuNettoVerd: (l) => l.price, markDirty() {}, saveDraft: async () => {}, toast() {} });
  v.svor = svor; keyra(v, brot(les('patches/273-brunakerfi-skyrsla.js'), '  async function createInvoice(', '  function wireVerd(') + '\nthis.klara = createInvoice;', '273');
  await v.c.klara(() => {}); return { g, v };
}
test('273 brunakerfi „Búa til reikning": brostin tvítakaleit er sögð í staðfestingunni; venjuleg leið óbreytt', async () => {
  const a = await brunareikningur([], (k) => (er('solur', 'source')(k) ? 'villa' : null), [false]);
  assert.match(a.v.spurt[0], /Gat ekki athugað hvort eins reikningur er þegar til/); assert.equal(a.g.nyjar().length, 0);
  const b = await brunareikningur([], null, [true]);
  assert.match(b.v.spurt[0], /^Búa til reikning upp á/); assert.equal(b.g.nyjar().length, 1);
});
test('548 Gera reikning: brostin leit að eins drögum er sögð í viðvörunarglugganum', async () => {
  const kodi = brot(les('patches/548-gera-reikning.js'), '    try {\n      const fra = new Date(Date.now() - 180000)', '    if (vv.length && window.Vidvaranir');
  for (const [bilar, fjoldi] of [[true, 1], [false, 0]]) {
    const g = grunnur(); g.bilun = () => (bilar ? 'villa' : null); const v = umhverfi(g, { sb: g.sb, S: { co: { id: 7 } }, r: { to: 1240 }, vv: [] });
    await keyra(v, '(async () => {\n' + kodi + '\n})()', '548');
    assert.equal(v.c.vv.length, fjoldi); if (fjoldi) assert.match(v.c.vv[0].t, /Gat ekki athugað hvort eins drög/);
  }
});
test('26 kredit: náist móðursalan ekki og engin kennitala barst verður engin kreditfærsla til; annars nákvæmlega ein með kennitölu', async () => {
  const MODIR = { id: 1, num: 'R-000501', customer_id: 7, customer_kt: '000000-0000', customer_base_id: 70, samtals: 1240, upphaed_an_vsk: 1000, vsk_upphaed: 240, linur: GAMALL.linur };
  const an = Object.assign({}, MODIR, { customer_kt: null });
  const hlada = (bilun) => { const g = grunnur({ solur: [MODIR] }); g.bilun = bilun; const v = umhverfi(g, {}); keyra(v, les('patches/26-credit-invoice.js'), '26'); return { g, v, kredit: (r) => v.c.CreditInvoice.kreditFullt(r, 'próf') }; };
  const erModir = (k) => er('solur', 'id')(k) && /customer_kt/.test(k.reitir);
  const a = hlada((k) => (erModir(k) ? 'villa' : null)); await assert.rejects(() => a.kredit(an), /engin kreditfærsla varð til/); assert.equal(a.g.nyjar().length, 0);
  let n = 0; const b = hlada((k) => (erModir(k) && n++ === 0 ? 'villa' : null)); await b.kredit(an); assert.equal(b.g.nyjar().length, 1); assert.equal(b.g.nyjar()[0].gogn.customer_kt, '000000-0000');
  const c = hlada(() => null); await c.kredit(an); assert.equal(c.g.nyjar().length, 1); assert.deepEqual(c.v.sagt, []); assert.equal(c.g.koll.filter(erModir).length, 1);
  const d = hlada((k) => (er('solur', 'id')(k) && /dk_invoice_id/.test(k.reitir) ? 'villa' : null)); await d.kredit(MODIR);
  assert.equal(d.g.nyjar().length, 1); assert.match(d.v.sagt.join(' '), /ekki tókst að athuga hvort krafan er í Payday/);
});
test('92 Kreditfæra eftir númeri: brostin leit að fyrri kreditfærslu spyr; venjuleg leið opnar gluggann beint', async () => {
  const kodi = brot(les('patches/92-credit-by-num.js'), '  function normalizeNum(', '  // ── Lookup dialog') + '\nthis.klara = openCreditByNum;';
  for (const [bilar, svor, opnar] of [[true, [false], 0], [true, [true], 1], [false, [], 1]]) {
    const g = grunnur({ solur: [GAMALL] }); g.bilun = (k) => (bilar && er('solur', 'credit_of')(k) ? 'villa' : null); let opnad = 0;
    const v = umhverfi(g, { getSB: () => g.sb, CreditInvoice: { open: () => { opnad++; } } }); v.svor = svor.slice(); keyra(v, kodi, '92');
    await v.c.klara('501'); assert.equal(opnad, opnar); if (bilar) assert.match(v.spurt[0], /Gat ekki athugað hvort reikningur R-000501 hefur þegar verið kreditfærður/);
  }
});
test('546 Skýrsla og reikningur: náist félagið ekki verða engin drög til (kt og afsláttur), næsta tilraun les aftur og stofnar ein', async () => {
  const g = grunnur({ fyrirtaeki: [Object.assign({ afslattur_pct: 10, discount_tier_id: null }, FELAG)] });
  const c = { kerfi: 'udakerfi', fid: 7, k: '2026', heiti: 'skoðun', madur: 'Prófari', vista: async () => {} };
  const v = umhverfi(g, { SB: () => g.sb, toast: (m) => v.sagt.push(m), endurteikna() {}, tilVistunar: (w) => w, num: Number, fmtKr: String, lykill: () => 'x', _s: new Map(), osend: () => false,
    reikna: (w, pct) => { v.pct = pct; return { linur: [{ desc: 'Skoðun', qty: 1, unit_price_ex_vat: 1000 }], se: 900, vs: 216, to: 1116, afsl: 124 }; } });
  keyra(v, brot(les('patches/546-skyrsla-reikningur.js'), '  const INV_REITIR =', '  async function eydaDrogum(') + '\nthis.klara = buaTil;', '546');
  const st = { cfg: c, w: { linur: [], u: 'x' }, coLesid: false, coPct: 0 };
  g.bilun = (k) => (er('fyrirtaeki')(k) ? 'villa' : null); await v.c.klara(st);
  assert.equal(g.nyjar().length, 0); assert.match(v.sagt.join(' '), /Náði ekki að lesa félagið/);
  g.bilun = () => null; await v.c.klara(st);
  assert.equal(g.nyjar().length, 1); assert.equal(g.nyjar()[0].gogn.customer_kt, '0000000000'); assert.equal(v.pct, 10);
});
test('Sala (pos): kennitala kúnnans lesin aftur einu sinni; náist hún ekki er það sagt og kt af óskyldum kúnna er aldrei notuð', async () => {
  const K = les('pos.js'), kodi = brot(K, '      var custKt', '      // Ef kt var dregin úr nafninu'), eftir = brot(K, '      var num = sr.data && sr.data.num', "      window._pendingReikningurNum = '';");
  const sala = async (bilun, toflur) => {
    const g = grunnur(Object.assign({ fyrirtaeki: [FELAG] }, toflur)); g.bilun = bilun; const v = umhverfi(g, { state: { customer: { co_id: 7, nafn: FELAG.nafn, kt: '' } }, sr: { data: { id: 1, num: 'R-000099' } }, preNum: null });
    v.kt = await keyra(v, '(async () => {\n' + kodi + eftir + '\nreturn custKt; })()', 'pos'); v.lestrar = g.koll.length; return v;
  };
  const rett = await sala(() => null); assert.equal(rett.kt, '000000-0000'); assert.deepEqual(rett.sagt, []); assert.equal(rett.lestrar, 2);
  let n = 0; const aftur = await sala((k) => (er('fyrirtaeki')(k) && n++ === 0 ? 'villa' : null)); assert.equal(aftur.kt, '000000-0000'); assert.deepEqual(aftur.sagt, []);
  const brast = await sala((k) => (er('fyrirtaeki')(k) ? 'villa' : null), { vidskiptavinir: [{ id: 7, nafn: 'Óskyldur', kennitala: '111111-1111' }] });
  assert.equal(brast.kt, '999999-9999'); assert.equal(brast.sagt.length, 1); assert.match(brast.sagt[0], /R-000099 vistaðist ÁN kennitölu/);
});
