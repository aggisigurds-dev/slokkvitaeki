// Kerfisskoðun í síma (553): lesvilla er ekki autt blað, og vistun skrifar aldrei yfir skýrslu sem var ekki opnuð (24.12.2026).
// Keyrsla: node --test test/kerfisskodun-lesvilla.test.cjs. Kóðinn sjálfur úr 553 og 273 á gervigrunni, ekkert fer á netið.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const les = (f) => fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', f), 'utf8').replace(/\r\n/g, '\n');
const brot = (s, fra, til) => { const i = s.indexOf(fra), j = s.indexOf(til, i); assert.ok(i >= 0 && j > i, 'fann ekki ' + fra); return s.slice(i, j); };
const afrit = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const { deepMerge } = vm.runInNewContext(brot(les('85-app-settings.js'), '  function deepMerge(', '\n  }\n') + '\n  }\n({ deepMerge })');

const K553 = les('553-kerfisskodun-app.js'), K273 = les('273-brunakerfi-skyrsla.js');
const HJALP = brot(K553, '  let _asCache = {}', '  function fmtSidast(');
const BLAD = brot(K553, '    const sb = await waitForSb();\n    const cy = arNu();', '  /* ── 4 FORM-SMÍÐAR');
const DROG = brot(K273, '  function blank(co, nr)', '  // v1-drög') + brot(K273, '  async function stofnaDrog(co)', '  async function openFlow(');
const AR = new Date().getFullYear();

// Gervigrunnur: sami fyrirspurnarstíll og supabase-js, kastar aldrei. `bilun(tafla, adgerd)` → 'villa' (ekkert gerist) eða 'svar' (skrifin fara inn, svarið týnist).
function grunnur(gogn) {
  const g = { toflur: Object.assign({ brunakerfi_skyrslur: [], slokkvikerfi_skodanir: [], slokkvikerfi: [{ id: 5, bunadur: [] }] }, gogn), skrif: [], bilun: () => null, tif: Date.parse(AR + '-06-01T08:00:00Z') };
  let nr = 100;
  const klukka = () => new Date(g.tif += 1000).toISOString().replace('Z', '+00:00');
  g.sb = { from: (tafla) => {
    const q = { ad: 'select', sia: [], n: 1e9 }, f = {};
    const keyra = () => {
      const b = g.bilun(tafla, q.ad), villa = { data: null, error: { message: 'Failed to fetch' } };
      if (b === 'villa') return villa;
      const radir = g.toflur[tafla]; let ut = radir.filter((r) => q.sia.every((s) => s(r)));
      if (q.ad === 'insert') {
        if (tafla === 'slokkvikerfi_skodanir' && radir.some((r) => r.kerfi_id === q.g.kerfi_id && r.ar === q.g.ar && r.umferd === q.g.umferd)) return { data: null, error: { code: '23505', message: 'duplicate key' } };
        const r = Object.assign({ id: ++nr, status: 'draft', created_at: klukka(), updated_at: klukka() }, afrit(q.g)); radir.push(r); ut = [r]; g.skrif.push([tafla, 'insert', r.id]);
      } else if (q.ad === 'update') {
        ut.forEach((r) => { Object.assign(r, afrit(q.g)); if (tafla === 'slokkvikerfi_skodanir') r.updated_at = klukka(); }); if (ut.length) g.skrif.push([tafla, 'update', ut[0].id]);
      }
      if (b === 'svar') return villa;
      ut = afrit(ut).slice(0, q.n);
      return { data: q.ein ? (ut[0] || null) : ut, error: null };
    };
    Object.assign(f, { select: () => f, order: () => f, limit: (n) => { q.n = n; return f; }, insert: (x) => { q.ad = 'insert'; q.g = x; return f; }, update: (x) => { q.ad = 'update'; q.g = x; return f; },
      eq: (d, v) => { q.sia.push((r) => (/_at$/.test(d) ? Date.parse(r[d]) === Date.parse(v) : String(r[d]) === String(v))); return f; }, neq: (d, v) => { q.sia.push((r) => r[d] !== v); return f; },
      maybeSingle: () => { q.ein = true; return f; }, single: () => { q.ein = true; return f; }, then: (a, b) => Promise.resolve().then(keyra).then(a, b) });
    return f;
  } };
  return g;
}
const stak = () => { const h = {}; return { innerHTML: '', value: undefined, textContent: '', disabled: false, classList: { add() {} }, addEventListener: (t, fn) => { h[t] = fn; }, smella: () => (h.click ? h.click() : undefined) }; };

async function simi(kerfi, o = {}) {
  const db = o.db || grunnur(), v = { db, toast: [], spurt: [], ja: o.ja !== false, opnanir: 0, sent: [], thjonn: o.thjonn || {}, minn: o.minn || afrit(o.thjonn || {}), samband: true, lesid: o.lesid !== false };
  const AppSettings = { path: (k) => v.minn[k], serverRead: () => v.lesid, load: async () => { if (v.samband) { v.minn = afrit(v.thjonn); v.lesid = true; } },
    save: async (p) => { v.sent.push(afrit(p)); if (!v.samband) return false; deepMerge(v.minn, afrit(p)); deepMerge(v.thjonn, afrit(p)); return true; } };
  const it = { kerfi, fid: 7, kerfi_id: 5, raw: o.raw, co: { id: 7, nafn: 'Prufufélag', kennitala: '' } };
  const ctx = { console, AppSettings, setTimeout, Date, JSON, SB: () => db.sb, waitForSb: async () => db.sb, arNu: () => AR, manNu: () => new Date().getMonth() + 1, idag: () => AR + '-06-01', madur: () => 'Prófari', madurBruna: () => 'Prófari', fmtKt: (x) => x || '', esc: String,
    toast: (m) => v.toast.push(m), renderList() {}, renderBillingCard() {}, commitBillModel() {}, renderBruna: (b, k, st) => { v.st = st; }, renderUda: (b, k, st) => { v.st = st; }, renderStigl: (b, k, st) => { v.st = st; }, renderSlokk: (b, k, st) => { v.st = st; },
    BRUNA_BUN_LABELS: ['Reykskynjarar', 'Handboðar'], BRUNA_HLJOD_LABELS: ['Bjöllur'], BRUNA_CHECK_LABELS: ['Rafhlöður'], SLOKK_BUNADUR: [1, 2], SLOKK_VOKTUN: [1],
    BUN_LABELS: ['Reykskynjarar', 'Handboðar'], HLJOD_LABELS: ['Bjöllur'], CHECK_LABELS: ['Rafhlöður'], defaultBunadurRows: () => [{ label: 'Annað', iLagi: 0, ekki: 0, vantar: 0, nytt: 0, custom: true, key: 'x1' }], nextNr: async () => 'BK-9', _reports: null,
    document: { getElementById: () => null }, confirm: (m) => { v.spurt.push(m); return v.ja; } };
  ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(DROG + '\nthis.BrunakerfiSkyrsla = { stofnaDrog };', ctx);
  ctx.umhverfi = () => { v.opnanir++; v.st = null; const m = {}; const q = (id) => (m[id] = m[id] || stak()); v.el = q; v.lokad = false; const sheet = { querySelector: q, remove: () => { v.lokad = true; } }; return { sheet, bodyEl: Object.assign(stak(), { querySelector: (id) => (/^#_ks-(abend|sam|nota)$/.test(id) ? { value: v.texti || '' } : id === '#_ks-aftur' ? q(id) : null) }), billEl: stak() }; };
  vm.runInContext(HJALP + '\nasync function openSheet(it) { const { sheet, bodyEl, billEl } = umhverfi(); this.bodyEl = bodyEl; const co = it.co, km = {}, collapsed = new Set(), syncFoldBtn = () => {}; let state = { collapsed };\n' + BLAD + '\nthis.opna = openSheet;', ctx);
  v.opna = () => ctx.opna(it); v.villubox = () => ctx.bodyEl.innerHTML;
  v.vista = () => v.el('#_ks-save').smella(); v.vinnsla = () => v.el('#_ks-vinn').smella();
  await v.opna(); return v;
}
const bruna = (d) => ({ id: 1, fyrirtaeki_id: 7, year: AR, status: 'draft', uttekt_nr: 'BK-1', updated_at: AR + '-05-01T10:00:00.123456+00:00', data: Object.assign({ meta: { nr: 'BK-1', madur: 'Annar' }, bunadur: [{ label: 'Reykskynjarar', iLagi: 40, ekki: 2, vantar: 0, nytt: 0 }], aths: [{ lysing: 'skynjari ótengdur' }], verd: { linur: [] } }, d) });
const skodun = (d) => ({ id: 2, kerfi_id: 5, fyrirtaeki_id: 7, ar: AR, umferd: 1, status: 'draft', updated_at: AR + '-05-01T10:00:00+00:00', skodad_at: AR + '-05-01T10:00:00+00:00', data: Object.assign({ haus: { madur: 'Annar' }, annad: 'skrifað á annarri vél' }, d), kostnadur: {} });

test('brunakerfi: bregðist lesturinn við opnun fara engin skrif út, og „Reyna aftur“ opnar drögin sem eru til', async () => {
  const db = grunnur({ brunakerfi_skyrslur: [bruna()] }); db.bilun = (t, a) => (a === 'select' ? 'villa' : null);
  const v = await simi('bruna', { db }); db.bilun = () => null;   // sambandið kemur aftur áður en ýtt er á „Vista drög"
  await v.vista(); await v.vinnsla();
  assert.deepStrictEqual(db.skrif, []); assert.deepStrictEqual(v.sent, []);
  assert.deepStrictEqual(db.toflur.brunakerfi_skyrslur, [bruna()]);
  assert.match(v.villubox(), /Náði ekki að sækja skýrsluna, reyndu aftur/);
  await v.el('#_ks-aftur').smella(); await new Promise((r) => setTimeout(r, 20));
  assert.strictEqual(v.st.d.bunadur[0].iLagi, 40);
});
test('slökkvikerfi: lesvilla á skoðuninni eða kerfinu → engin skrif', async () => {
  for (const tafla of ['slokkvikerfi_skodanir', 'slokkvikerfi']) {
    const db = grunnur({ slokkvikerfi_skodanir: tafla === 'slokkvikerfi' ? [] : [skodun()] }); db.bilun = (t, a) => (t === tafla && a === 'select' ? 'villa' : null);
    const v = await simi('slokk', { db }); db.bilun = () => null; await v.vista();
    assert.deepStrictEqual(db.skrif, [], tafla); assert.match(v.villubox(), /Náði ekki að sækja/);
  }
});
test('úðakerfi og stigleiðsla: stillingar sem náðust aldrei → engin skrif; eintak í tækinu nægir til að halda áfram án sambands', async () => {
  for (const [kerfi, kort] of [['uda', 'vatnsudakerfi_vinnuform'], ['stigl', 'stigleidsla_vinnuform']]) {
    const v = await simi(kerfi, { lesid: false, minn: {}, thjonn: { [kort]: { 7: { skodanir: { [AR]: { nota: 'til' } } } } } });
    await v.vista(); assert.deepStrictEqual(v.sent, [], kerfi); assert.match(v.villubox(), /Náði ekki að sækja/);
    const w = await simi(kerfi, { lesid: false, minn: { [kort]: { 7: { skodanir: { [AR]: { nota: 'til' } } } } } });
    await w.vista(); assert.strictEqual(w.sent.length, 1, kerfi);
  }
});
test('ný skýrsla stofnast áfram þegar engin er til (öll fjögur kerfin)', async () => {
  const b = await simi('bruna'); b.st.d.bunadur[0].iLagi = 12; b.texti = 'allt í lagi'; await b.vista();
  assert.strictEqual(b.db.toflur.brunakerfi_skyrslur.length, 1);
  assert.strictEqual(b.db.toflur.brunakerfi_skyrslur[0].data.bunadur[0].iLagi, 12);
  assert.strictEqual(b.db.toflur.brunakerfi_skyrslur[0].data.meta.nr, 'BK-9');
  await b.vista(); assert.strictEqual(b.db.toflur.brunakerfi_skyrslur.length, 1); assert.match(b.toast[1], /✓/);
  const s = await simi('slokk'); await s.vista(); await s.vista(); assert.strictEqual(s.db.toflur.slokkvikerfi_skodanir.length, 1); assert.match(s.toast[1], /✓/);
  const u = await simi('uda'); await u.vista(); const uv = u.thjonn.vatnsudakerfi_vinnuform[7]; assert.strictEqual(uv.tidni, 4); assert.ok(Object.values(uv.skodanir)[0].vistad);
  const t = await simi('stigl'); await t.vista(); const tv = t.thjonn.stigleidsla_vinnuform[7]; assert.strictEqual(tv.kerfi.tegund, 'thurr'); assert.ok(tv.skodanir[AR].vistad);
});
test('brunakerfi: drög sem urðu til á annarri vél eftir opnun eru ekki yfirskrifuð — notandinn velur', async () => {
  for (const ja of [true, false]) {
    const v = await simi('bruna', { ja }); v.db.toflur.brunakerfi_skyrslur.push(bruna()); v.st.d.bunadur[0].iLagi = 3;
    await v.vista(); await new Promise((r) => setTimeout(r, 20));
    assert.deepStrictEqual(v.db.toflur.brunakerfi_skyrslur, [bruna()]); assert.strictEqual(v.spurt.length, 1);
    assert.strictEqual(v.opnanir, ja ? 2 : 1); assert.strictEqual(v.st.d.bunadur[0].iLagi, ja ? 40 : 3);
  }
});
test('brunakerfi: auð drög frá skrifstofunni („Byrja skoðun“) trufla ekki — haldið er áfram í þeim', async () => {
  const v = await simi('bruna');
  await vm.runInNewContext(DROG + '\nstofnaDrog({ id: 7, nafn: "Prufufélag" })', { SB: () => v.db.sb, fmtKt: String, BUN_LABELS: ['Reykskynjarar'], HLJOD_LABELS: ['Bjöllur'], CHECK_LABELS: ['Rafhlöður'], defaultBunadurRows: () => [{ label: 'Annað', iLagi: 0, custom: true, key: 'x1' }], nextNr: async () => 'BK-5', _reports: null });
  v.st.d.bunadur[0].iLagi = 8; await v.vista();
  assert.strictEqual(v.db.toflur.brunakerfi_skyrslur.length, 1); assert.strictEqual(v.db.toflur.brunakerfi_skyrslur[0].data.bunadur[0].iLagi, 8);
  assert.deepStrictEqual(v.spurt, []);
});
test('skýrslu sem var breytt annars staðar eftir opnun er ekki skrifað yfir', async () => {
  const b = await simi('bruna', { ja: false, db: grunnur({ brunakerfi_skyrslur: [bruna()] }) });
  Object.assign(b.db.toflur.brunakerfi_skyrslur[0], { updated_at: AR + '-06-02T09:00:00+00:00', data: { samantekt: 'nýtt' } });
  await b.vista(); assert.strictEqual(b.db.toflur.brunakerfi_skyrslur[0].data.samantekt, 'nýtt'); assert.strictEqual(b.spurt.length, 1);
  const s = await simi('slokk', { ja: false, db: grunnur({ slokkvikerfi_skodanir: [skodun()] }) });
  Object.assign(s.db.toflur.slokkvikerfi_skodanir[0], { updated_at: AR + '-06-02T09:00:00+00:00', data: { annad: 'nýtt' } });
  await s.vista(); assert.strictEqual(s.db.toflur.slokkvikerfi_skodanir[0].data.annad, 'nýtt'); assert.strictEqual(s.spurt.length, 1);
});
test('slökkvikerfi: skoðun sem önnur vél stofnaði eftir opnun er ekki yfirskrifuð', async () => {
  const v = await simi('slokk', { ja: false }); v.db.toflur.slokkvikerfi_skodanir.push(skodun()); await v.vista();
  assert.deepStrictEqual(v.db.toflur.slokkvikerfi_skodanir, [skodun()]); assert.strictEqual(v.spurt.length, 1);
});
test('sambandið dettur út við vistun: blaðið stendur opið og næsta tilraun fer inn, líka þegar aðeins svarið týndist', async () => {
  for (const [kerfi, tafla] of [['bruna', 'brunakerfi_skyrslur'], ['slokk', 'slokkvikerfi_skodanir']]) for (const bilun of ['villa', 'svar']) for (const til of [true, false]) {
    const db = grunnur(til ? { [tafla]: [kerfi === 'bruna' ? bruna() : skodun()] } : {}), v = await simi(kerfi, { db }), heiti = [kerfi, bilun, til].join(' ');
    db.bilun = (t, a) => (a !== 'select' ? bilun : null); v.texti = 'fyrri'; await v.vista();
    assert.ok(!v.lokad, heiti); assert.ok(!/✓/.test(v.toast[0]), heiti + ': ' + v.toast[0]);
    db.bilun = () => null; v.texti = 'seinni'; await v.vista();
    const r = db.toflur[tafla]; assert.strictEqual(r.length, 1, heiti); assert.strictEqual(kerfi === 'bruna' ? r[0].data.samantekt : r[0].data.annad, 'seinni', heiti);
    assert.deepStrictEqual(v.spurt, [], heiti);
  }
});
test('hafni þjónninn stillingunum er ekki sagt „✓ vistuð“', async () => {
  for (const kerfi of ['uda', 'stigl']) { const v = await simi(kerfi); v.samband = false; await v.vista(); assert.doesNotMatch(v.toast[0], /✓/, kerfi); assert.match(v.toast[0], /reynt aftur sjálfkrafa/); }
  const b = await simi('bruna'); b.samband = false; await b.vinnsla(); assert.match(b.toast[0], /bíður sambands/);
});
test('gamall flipi skrifar hvorki yfir önnur félög né önnur tímabil sem breyttust á annarri vél', async () => {
  for (const [kerfi, kort] of [['uda', 'vatnsudakerfi_vinnuform'], ['stigl', 'stigleidsla_vinnuform']]) {
    const thjonn = { [kort]: { 7: { fra: 'a', kerfi: { inntak: 'x' }, skodanir: { eldra: { nota: 'gömul' } } }, 8: { fra: 'b' } } }, minn = afrit(thjonn);
    thjonn[kort][8].fra = 'breytt'; thjonn[kort][7].skodanir.eldra.nota = 'breytt'; thjonn[kort][7].kerfi.inntak = 'breytt';
    const v = await simi(kerfi, { thjonn, minn }); await v.vista();
    assert.strictEqual(v.thjonn[kort][8].fra, 'breytt', kerfi); assert.strictEqual(v.thjonn[kort][7].skodanir.eldra.nota, 'breytt', kerfi); assert.strictEqual(v.thjonn[kort][7].kerfi.inntak, 'breytt', kerfi);
    assert.strictEqual(Object.values(v.thjonn[kort][7].skodanir).filter((s) => s.vistad).length, 1, kerfi);
  }
  const thjonn = { brunakerfi_customers: { 7: { co_id: 7, inspect_month: 3 }, 8: { inspect_month: 4 } } }, minn = afrit(thjonn);
  thjonn.brunakerfi_customers[8].inspect_month = 9; thjonn.brunakerfi_customers[7].inspect_month = 5;
  const b = await simi('bruna', { thjonn, minn }); await b.vinnsla();
  assert.deepStrictEqual(b.thjonn.brunakerfi_customers, { 7: { co_id: 7, inspect_month: 5, in_progress_year: AR }, 8: { inspect_month: 9 } });
});
test('úðakerfi: tímabil sem aðeins var flett í gegnum vistast ekki sem skoðun', async () => {
  const v = await simi('uda'); const fyrsta = v.st.k; v.st.vf.skodanir.annad = { dags: AR + '-06-01', madur: 'Prófari', atridi: {}, nota: '' }; v.st.k = 'annad'; v.texti = 'skoðað'; await v.vista();
  assert.deepStrictEqual(Object.keys(v.thjonn.vatnsudakerfi_vinnuform[7].skodanir), ['annad'], 'ekki ' + fyrsta);
});
test('tvísmellur („Vista drög“ + „Í vinnslu“) stofnar eina skýrslu og spyr einskis', async () => {
  const v = await simi('bruna'); v.texti = 'x'; await Promise.all([v.vista(), v.vinnsla()]);
  assert.strictEqual(v.db.toflur.brunakerfi_skyrslur.length, 1); assert.deepStrictEqual(v.spurt, []);
});

test('slökkvikerfi: 2. skoðun ársins opnast auð og vistast í sína eigin röð — sú fyrri er ósnert', async () => {
  const fyrri = Object.assign(skodun(), { status: 'final' });
  const s = await simi('slokk', { raw: { umferd: 2 }, db: grunnur({ slokkvikerfi_skodanir: [afrit(fyrri)] }) });
  assert.strictEqual(s.st.row, null, 'fyrri skoðunin opnast ekki');
  await s.vista(); await s.vista();
  const l = s.db.toflur.slokkvikerfi_skodanir;
  assert.deepStrictEqual(l.map((r) => r.umferd), [1, 2]); assert.deepStrictEqual(l[0], fyrri); assert.strictEqual(l[1].status, 'draft');
});

/* ── ÁRAMÓT (30.12.2026): skoðun sem byrjar í desember og klárast í janúar er ein skoðun ── */
const dagarSidan = (n) => new Date(Date.now() - n * 864e5).toISOString().replace('Z', '+00:00');
test('áramót: ólokin drög fyrra árs opnast áfram og vistast á sínu ári', async () => {
  const b = await simi('bruna', { db: grunnur({ brunakerfi_skyrslur: [Object.assign(bruna(), { year: AR - 1, updated_at: dagarSidan(5) })] }) });
  assert.strictEqual(b.st.d.bunadur[0].iLagi, 40); b.st.d.bunadur[0].iLagi = 41; await b.vinnsla();
  const R = b.db.toflur.brunakerfi_skyrslur; assert.strictEqual(R.length, 1); assert.strictEqual(R[0].year, AR - 1); assert.strictEqual(R[0].data.bunadur[0].iLagi, 41);
  assert.strictEqual(b.sent[0].brunakerfi_customers[7].in_progress_year, AR - 1);
  const s = await simi('slokk', { db: grunnur({ slokkvikerfi_skodanir: [Object.assign(skodun(), { ar: AR - 1, umferd: 2, updated_at: dagarSidan(5) })] }) });
  await s.vista(); assert.strictEqual(s.db.toflur.slokkvikerfi_skodanir.length, 1); assert.strictEqual(s.db.toflur.slokkvikerfi_skodanir[0].ar, AR - 1);
  for (const [kerfi, kort, lykill] of [['uda', 'vatnsudakerfi_vinnuform', (AR - 1) + '-Q4'], ['stigl', 'stigleidsla_vinnuform', String(AR - 1)]]) {
    const v = await simi(kerfi, { thjonn: { [kort]: { 7: { tidni: 4, skodanir: { [lykill]: { atridi: { a: 'ok' }, vistad: dagarSidan(5) } } } } } });
    assert.strictEqual(v.st.k, lykill, kerfi); await v.vinnsla();
    assert.deepStrictEqual(Object.keys(v.thjonn[kort][7].skodanir), [lykill], kerfi); assert.strictEqual(v.thjonn[kort][7].in_progress_year, AR - 1, kerfi);
  }
});
test('áramót: lokin skýrsla, gömul drög eða skoðun sem er hafin á árinu → ný skoðun á líðandi ári', async () => {
  for (const br of [{ status: 'final', updated_at: dagarSidan(5) }, { updated_at: dagarSidan(120) }]) {
    const b = await simi('bruna', { db: grunnur({ brunakerfi_skyrslur: [Object.assign(bruna(), { year: AR - 1 }, br)] }) }), adur = afrit(b.db.toflur.brunakerfi_skyrslur[0]);
    assert.strictEqual(b.st.d.bunadur[0].iLagi, 0); await b.vista();
    assert.deepStrictEqual(b.db.toflur.brunakerfi_skyrslur[0], adur); assert.strictEqual(b.db.toflur.brunakerfi_skyrslur.length, 2);
    const s = await simi('slokk', { db: grunnur({ slokkvikerfi_skodanir: [Object.assign(skodun(), { ar: AR - 1 }, br)] }) });
    await s.vista(); assert.deepStrictEqual(s.db.toflur.slokkvikerfi_skodanir.map((r) => r.ar), [AR - 1, AR]);
  }
  const lokid = (AR - 1) + '-Q4';
  for (const skodanir of [{ [lokid]: { doc_id: 9, vistad: dagarSidan(5) } }, { [lokid]: { vistad: dagarSidan(120) } }, { [lokid]: { vistad: dagarSidan(5) }, [AR + '-Q1']: { vistad: dagarSidan(1) } }]) {
    const v = await simi('uda', { thjonn: { vatnsudakerfi_vinnuform: { 7: { tidni: 4, skodanir } } } });
    assert.ok(v.st.k.startsWith(String(AR)), JSON.stringify(skodanir));
  }
});
