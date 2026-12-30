'use strict';
// Kútar og miðar (597): einn miði á hvern raunverulegan kút, og þyngd grammakúts fylgir réttri sölulínu.
// Keyrsla: node --test test/kutar-midar.test.cjs
//
// AF HVERJU (Agnar 29.12.2026): „kemur bara 1 miði úr 2 kútum til áfyllingar 100gr x ZZ". Mælt sama dag: magn 2 á
// „CO₂ 100 gr." er þyngd (0,2 kg) en starfsmaðurinn las það sem tvo kúta, og miðinn bar S-númer sem ekkert tæki átti.
// Öll nöfn og númer hér eru tilbúin (repóið er opið).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const kodi = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '597-kutar-midar.js'), 'utf8');
function hlada() {
  const ctx = { window: {}, document: { addEventListener() {} }, console: { log() {}, warn() {} }, setTimeout };
  ctx.window.window = ctx.window;
  vm.runInNewContext(kodi, ctx);
  return ctx.window.Kutar;
}
const K = hlada();
const eins = (a, b) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b);
const CO2 = 'CO₂ 100 gr.';
const kutur = (id, n) => ({ id, service: CO2 + ' × ' + n + ' (samtals)' });
const lina = (qty, x) => Object.assign({ desc: CO2, qty, unit_price_ex_vat: 150, vsk_pct: 24 }, x);

test('les þyngd af grammakút', () => {
  const g = K.gramm(kutur(1, 22));
  assert.equal(g.n, 22); assert.equal(g.kg, 2.2); assert.equal(g.vigtad, true); assert.equal(K.kgTexti(g.kg), '2,2 kg');
});
test('× 1 er óvigtað, ekki 100 grömm', () => assert.equal(K.gramm(kutur(1, 1)).vigtad, false));
test('önnur tæki eru ekki grammakútar', () => {
  for (const s of ['CO₂ 2 kg. hleðsla', 'Duft 6 kg. ABC yfirferð', 'Léttvatnstæki 6L. yfirferð', '', null]) assert.equal(K.gramm({ id: 1, service: s }), null);
});
test('kútur sem bættist við á verkstæði ber þyngdina í verðinu sínu (parts)', () => {
  const g = K.gramm({ id: 1, service: CO2, parts: [{ nafn: 'Ventill', qty: 3 }, { nafn: CO2, qty: 14 }] });
  assert.equal(g.n, 14); assert.equal(g.hluti, 1);
});
test('grammavara í heiti línu', () => { assert.equal(K.grammVara(CO2), 0.1); assert.equal(K.grammVara('CO₂ 2 kg. hleðsla'), 0); });

test('kg → magn: komma og punktur, rúnnað að 100 g; rugl hafnað', () => {
  assert.equal(K.magnUrKg('2,2', 0.1), 22); assert.equal(K.magnUrKg('5', 0.1), 50); assert.equal(K.magnUrKg('1.25', 0.1), 13);
  for (const x of ['', '0', '-2', 'abc', '61']) assert.equal(K.magnUrKg(x, 0.1), 0, x);
});

test('pörun: einn kútur, ein lína', () => eins(K.finnaLinu([kutur(1, 1)], [lina(1)], 1), 0));
test('pörun: tveir óvigtaðir kútar fá sína línuna hvor', () => {
  const k = [kutur(1, 1), kutur(2, 1)], l = [lina(1), { desc: 'CO₂ byrjunargjald', qty: 1 }, lina(1)];
  assert.equal(K.finnaLinu(k, l, 1), 0); assert.equal(K.finnaLinu(k, l, 2), 2);
});
test('pörun: fyrri vigtaður, seinni óvigtaður — aldrei lína hins', () => {
  const k = [kutur(1, 22), kutur(2, 1)], l = [lina(1), lina(22)];
  assert.equal(K.finnaLinu(k, l, 1), 1); assert.equal(K.finnaLinu(k, l, 2), 0);
});
test('pörun: magni breytt á reikningi eftir á, einn stakur á móti einum', () => {
  assert.equal(K.finnaLinu([kutur(1, 22), kutur(2, 1)], [lina(22), lina(23)], 2), 1);
});
test('pörun: afsláttur bakaður í heiti línunnar truflar ekki', () => {
  assert.equal(K.finnaLinu([kutur(1, 5)], [lina(5, { desc: CO2 + ' · −15% afsl.' })], 1), 0);
});
test('pörun: tvírætt eða vantar línu → −1, ekkert giskað', () => {
  assert.equal(K.finnaLinu([kutur(1, 1), kutur(2, 1)], [lina(2)], 1), -1);
  assert.equal(K.finnaLinu([kutur(1, 3), kutur(2, 4)], [lina(5), lina(6)], 1), -1);
  assert.equal(K.finnaLinu([kutur(1, 3)], [], 1), -1);
});

test('miðalína: tegund, þyngd og „1 af 2"', () => {
  assert.equal(K.midaLina({ type: 'CO₂', size: '100 gr', service: CO2 + ' × 22 (samtals)' }, 0, 2), 'CO₂ áfylling · 2,2 kg · 1 af 2');
  assert.equal(K.midaLina({ type: 'CO₂', size: '100 gr', service: CO2 + ' × 1 (samtals)' }, 1, 2), 'CO₂ áfylling · ______ kg · 2 af 2');
  assert.equal(K.midaLina({ type: 'Duft ABC', size: '6 kg', service: 'Duft 6 kg. ABC yfirferð' }, 0, 1), 'Duft ABC 6 kg yfirferð');
});
test('röð: V1 á undan V2 og V10, eydd tæki ekki með', () => {
  const v = [{ id: 10, num: 'R-1-V10' }, { id: 2, num: 'R-1-V2' }, { id: 1, num: 'R-1-V1' }];
  const l = [{ id: 5, job_id: 10 }, { id: 4, job_id: 2 }, { id: 3, job_id: 1 }, { id: 6, job_id: 1, status: 'eytt' }, { id: 7, job_id: 1, eytt_at: '2026-12-29' }];
  eins(K.rada(v, l).map(x => x.u.id), [3, 4, 5]);
});

// ── þyngdin skráð: kútur, sölulína, samtölur og verð verksins saman ─────────────────────────────────────────
const V430 = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '430-verkspjald.js'), 'utf8').replace(/\r\n/g, '\n');
const bitur = (fra, til) => { const i = V430.indexOf(fra); return V430.slice(i, V430.indexOf(til, i)); };
const sala430 = vm.runInNewContext('(() => {' + /const heilPrs = .*;/.exec(require('node:fs').readFileSync(require('node:path').join(__dirname, '../js/patches/430-verkspjald.js'), 'utf8'))[0] + bitur('  function samtolurSolu(', '  // Skrifar breyttar línur') + 'return { samtolur: samtolurSolu, laest: salaLaest }; })()');

function grunnur(t, bilun = {}) {
  const skrif = [];
  const from = nafn => {
    const k = { op: 'select', sia: [] };
    const r = () => t[nafn].filter(x => k.sia.every(f => f(x)));
    const gildi = v => v == null ? null : typeof v === 'object' ? JSON.stringify(v) : String(v);
    const q = {
      select() { return q; }, update(g) { k.op = 'update'; k.g = g; return q; },
      eq(a, b) { k.sia.push(x => gildi(x[a]) === String(b)); return q; }, is(a, b) { k.sia.push(x => (x[a] == null ? null : x[a]) === b); return q; },
      in(a, b) { k.sia.push(x => b.includes(x[a])); return q; }, like(a, b) { k.sia.push(x => String(x[a]).startsWith(b.replace('%', ''))); return q; }, or(t) { const n = /num\.eq\.([^,]+)/.exec(t)[1]; k.sia.push(x => String(x.num) === n || String(x.num).startsWith(n + '-V')); return q; },
      maybeSingle() { k.ein = true; return q; }, single() { k.ein = true; return q; }, limit() { return q; }, insert(g) { k.op = 'insert'; k.g = g; return q; },
      then(ok, nei) {
        let data = r(), error = null;
        if (k.op === 'update') {
          if (bilun[nafn] && bilun[nafn](k.g)) { data = []; error = { message: 'bilun' }; }
          else { data.forEach(x => Object.assign(x, k.g)); if (data.length) skrif.push([nafn, k.g]); }
        }
        data = JSON.parse(JSON.stringify(data));
        return Promise.resolve({ error, data: k.ein ? (data[0] || null) : data }).then(ok, nei);
      },
    };
    return q;
  };
  return { from, skrif };
}
function svid(o = {}) {
  const t = {
    solur: [Object.assign({ id: 1, num: 'R-9', status: 'drog', updated_at: 'a', afslattur: 0, samtals: 2852, linur: [lina(1, { desc: 'CO₂ byrjunargjald', unit_price_ex_vat: 1000, qty: 2 }), lina(1), lina(1)] }, o.sala)],
    verkbeidnir: [{ id: 10, num: 'R-9-V1', verd: 1426 }, { id: 11, num: 'R-9-V2', verd: 1426 }],
    verklidur: [Object.assign({ job_id: 10 }, kutur(1, 1)), Object.assign({ job_id: 11 }, kutur(2, 1))],
  };
  const sb = grunnur(t, o.bilun), K2 = hlada();
  const w = { sb, getJob: () => null };
  const ctx = { window: { DB: w, Verkspjald: { sala: sala430 }, SaleEditor: { erIPayday: s => !!s.dk_invoice_id } }, document: { addEventListener() {}, dispatchEvent() {} }, CustomEvent: function () {}, console, setTimeout, DB: w };
  ctx.SaleEditor = ctx.window.SaleEditor; ctx.Verkspjald = ctx.window.Verkspjald;
  vm.runInNewContext(kodi, ctx);
  return { t, sb, K: ctx.window.Kutar, skra: (i, n) => ctx.window.Kutar.vistaThyngd({ id: 9 + i, num: 'R-9-V' + i }, Object.assign({}, t.verklidur[i - 1]), n) };
}

test('dæmi Agnars: báðir kútar óvigtaðir, báðir skráðir', async () => {
  const s = svid();
  await s.skra(1, 22); await s.skra(2, 26);
  eins(s.t.verklidur.map(u => u.service), [CO2 + ' × 22 (samtals)', CO2 + ' × 26 (samtals)']);
  eins(s.t.solur[0].linur.map(l => l.qty), [2, 22, 26]);
  assert.equal(s.t.solur[0].samtals, Math.round((2000 + 48 * 150) * 1.24));
  assert.equal(s.t.solur[0].upphaed_an_vsk + s.t.solur[0].vsk_upphaed, s.t.solur[0].samtals);
  eins(s.t.verkbeidnir.map(v => v.verd), [1426 + 21 * 186, 1426 + 25 * 186]);
  s.t.solur[0].linur.forEach(l => assert.ok([150, 1000].includes(l.unit_price_ex_vat)));   // einingaverð aldrei snert
});
test('skráð samtímis (Enter milli reita): hvorug þyngdin týnist', async () => {
  const s = svid();
  await Promise.all([s.skra(1, 22), s.skra(2, 26)]);
  eins(s.t.solur[0].linur.map(l => l.qty), [2, 22, 26]);
});
test('22 % söluafsláttur heldur sér sem prósenta', async () => {
  const br = 2852, a = Math.round(br * .22), s = svid({ sala: { afslattur: a, samtals: br - a } });
  await s.skra(1, 22);
  const x = s.t.solur[0], g = Math.round((2000 + 23 * 150) * 1.24);
  assert.equal(x.afslattur, Math.round(g * .22)); assert.equal(x.samtals, g - x.afslattur);
});
for (const [heiti, laes] of [['greidd', { paid_at: 'x' }], ['send í kröfu', { krafa_sent_at: 'x' }], ['í Payday', { dk_invoice_id: '7' }], ['í sendingu', { krafa_sendir_at: new Date().toISOString() }], ['kreditnóta', { is_credit: true }]]) {
  test('sala ' + heiti + ': þyngdin fer á kútinn, salan og verðið standa', async () => {
    const s = svid({ sala: laes }), fyrir = JSON.stringify(s.t.solur[0]);
    const r = await s.skra(1, 22);
    assert.equal(r.astaeda, 'laest'); assert.equal(JSON.stringify(s.t.solur[0]), fyrir);
    assert.equal(s.t.verklidur[0].service, CO2 + ' × 22 (samtals)'); assert.equal(s.t.verkbeidnir[0].verd, 1426);
  });
}
test('salan vistast ekki → kúturinn fer til baka', async () => {
  const s = svid({ bilun: { solur: () => true } });
  await assert.rejects(s.skra(1, 22), /Ekkert breyttist/);
  assert.equal(s.t.verklidur[0].service, CO2 + ' × 1 (samtals)'); assert.equal(s.t.verkbeidnir[0].verd, 1426);
});
test('kútnum var breytt annars staðar → ekkert skrifað', async () => {
  const s = svid();
  await assert.rejects(s.K.vistaThyngd({ id: 10, num: 'R-9-V1' }, kutur(1, 7), 22), /annars staðar/);
  assert.equal(s.sb.skrif.length, 0);
});
test('kútur af verkstæði (parts): magnið í parts, salan ósnert', async () => {
  const s = svid();
  Object.assign(s.t.verklidur[0], { service: CO2, parts: [{ nafn: CO2, qty: 1, verd_an_vsk: 150, vsk_prosenta: 24 }] });
  const fyrir = JSON.stringify(s.t.solur[0]);
  await s.skra(1, 14);
  assert.equal(s.t.verklidur[0].parts[0].qty, 14); assert.equal(JSON.stringify(s.t.solur[0]), fyrir); assert.equal(s.t.verkbeidnir[0].verd, 1426 + 13 * 186);
});
test('fleiri línur en kútar á ólíku verði → −1', () => assert.equal(K.finnaLinu([kutur(1, 1)], [lina(1), lina(1, { unit_price_ex_vat: 100 })], 1), -1));
test('afhending: ónýtur kútur tekur SÍNA línu þótt magni hafi verið breytt í glugganum', () => {
  const ctx = { window: {}, document: { addEventListener() {}, readyState: 'complete', querySelectorAll: () => [], getElementById: () => null, body: {} }, console: { log() {}, warn() {} }, setTimeout() {}, setInterval() {}, MutationObserver: function () { this.observe = () => {}; } };
  ctx.window.window = ctx.window;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '121-pickup-checkout.js'), 'utf8'), ctx);
  const l = [lina(1), lina(1)], us = [kutur(1, 1), kutur(2, 1)].map((unit, i) => ({ unit, checked: i === 0, gLina: l[i] }));
  l[0].qty = 22; l[1].qty = 26;
  eins(ctx.window.PickupCheckout._thj.linurAnOafhentra(l, us, []).map(x => x.qty), [22, 0]);
});

// ── yfirlestur 29.12.2026: kútur og lína bera ekki sama magn ────────────────────────────────────────────────
test('kúturinn er 22 en línan 1: sama þyngd skráð aftur lagar línuna, verð verksins stendur', async () => {
  const s = svid();
  s.t.verklidur[0].service = CO2 + ' × 22 (samtals)';
  const verd = s.t.verkbeidnir[0].verd;
  await s.skra(1, 22);
  eins(s.t.solur[0].linur.map(l => l.qty).sort((a, b) => a - b), [1, 2, 22]);   // línurnar eru eins: hvor þeirra sem er má bera 22
  assert.equal(s.t.verkbeidnir[0].verd, verd);
});
function sokn(kutarGlobal) {
  const ctx = { window: { Kutar: kutarGlobal }, document: { addEventListener() {}, readyState: 'complete', querySelectorAll: () => [], getElementById: () => null, body: {} }, console: { log() {}, warn() {} }, setTimeout() {}, setInterval() {}, MutationObserver: function () { this.observe = () => {}; } };
  ctx.window.window = ctx.window; ctx.Kutar = kutarGlobal;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '121-pickup-checkout.js'), 'utf8'), ctx);
  Object.assign(ctx, { alert() {}, clearTimeout() {}, CustomEvent: function () {} }); ctx.document.dispatchEvent = () => {}; ctx.document.querySelector = () => null;
  Object.defineProperty(ctx, 'DB', { get: () => ctx.window.DB }); Object.defineProperty(ctx, 'SaleEditor', { get: () => ctx.window.SaleEditor });
  return Object.assign(ctx.window.PickupCheckout, { _profGluggi: ctx.window });
}
test('Sókn: úrelt tæki í minni vafrans uppfærast af þjóninum áður en parað er', async () => {
  const P = sokn(K), jobs = [{ id: 10, units: [kutur(1, 1)] }, { id: 11, units: [kutur(2, 1), kutur(3, 5)] }];
  const sb = grunnur({ verklidur: [Object.assign({ job_id: 10 }, kutur(1, 22)), Object.assign({ job_id: 11 }, kutur(2, 26)), Object.assign({ job_id: 11 }, kutur(3, 5), { status: 'eytt' }), Object.assign({ job_id: 11 }, kutur(4, 7))] });
  await P._ferskTaeki(sb, jobs);
  eins(jobs[0].units.map(u => u.service), [CO2 + ' × 22 (samtals)']);
  eins(jobs[1].units.map(u => u.id + ':' + u.status), jobs[1].units.map(u => u.id + ':' + (u.id === 3 ? 'eytt' : kutur(2, 1).status)));
  eins(jobs[1].units.map(u => u.id), [2, 3, 4]);
});
test('Sókn varar við óvigtuðum kút sem kom í gegnum parts og við ópöruðum kút', () => {
  const P = sokn(K), hluti = Object.assign(kutur(1, 1), { service: CO2, parts: [{ nafn: CO2, qty: 1, verd_an_vsk: 150 }] });
  assert.match(P._ath([{ unit: hluti, checked: true, gLina: null, jobId: 1 }], false, []), /óvigtaður/);
  assert.match(P._ath([{ unit: kutur(1, 1), checked: true, gLina: null, jobId: 1 }], false, []), /óvigtaður/);
  assert.equal(P._ath([{ unit: hluti, checked: true, gLina: null, jobId: 1 }], false, [{ _unitId: 1, _thj: true, qty: 22 }]), '');
  assert.equal(P._ath([{ unit: kutur(1, 22), checked: true, gLina: null, jobId: 1 }], false, []), '');
});
const V142 = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '142-sale-editor.js'), 'utf8').replace(/\r\n/g, '\n');
async function samstilla(opnun, nu, service) {
  const i = V142.indexOf('  const anAfslattar ='), a = i < 0 ? V142.indexOf('  async function samstillaGrammMagn(') : i;
  const kodi142 = V142.slice(a, V142.indexOf('  // ── Wire events ──', a));
  const t = { verklidur: [Object.assign({ job_id: 10 }, kutur(1, 10), { service })], verkbeidnir: [{ id: 10, num: 'R-9-V1', verd: 1860 }] };
  const f = vm.runInNewContext('((window,_sale,_linurVidOpnun,_linurFjoldiBreytt)=>{' + kodi142 + 'return samstillaGrammMagn})')({ Kutar: K }, { linur: nu }, opnun, false);
  await f([{ id: 10, num: 'R-9-V1', verd: 1860 }], grunnur(t));
  return t;
}
test('söluritill: línuafsláttur bakaður í heitið stöðvar ekki þyngdina, verðmunurinn er án afsláttar', async () => {
  const t = await samstilla([lina(10)], [lina(22, { desc: CO2 + ' · −15% afsl.', unit_price_ex_vat: 127.5 })], CO2 + ' × 10 (samtals)');
  assert.equal(t.verklidur[0].service, CO2 + ' × 22 (samtals)');
  assert.equal(t.verkbeidnir[0].verd, 1860 + 12 * 186);
});
test('söluritill: önnur vara komin í línuna → kúturinn ósnertur', async () => {
  const t = await samstilla([lina(10)], [lina(22, { desc: 'Annað' })], CO2 + ' × 10 (samtals)');
  assert.equal(t.verklidur[0].service, CO2 + ' × 10 (samtals)');
});

// ── netvörður 29.12.2026 ────────────────────────────────────────────────────────────────────────────────────
async function sott(sala, u, breyta) {
  const t = { solur: [Object.assign({ id: 1, num: 'R-9', status: 'final', samtals: 186, afslattur: 0, linur: [lina(1)] }, sala)], verkbeidnir: [{ id: 10, num: 'R-9-V1', status: 'ready', verd: 1426 }], verklidur: [Object.assign({ job_id: 10 }, u)] };
  const P = sokn(K), s = grunnur(t), jobs = [Object.assign({}, t.verkbeidnir[0], { units: [Object.assign({}, t.verklidur[0])] })];
  const w = P._profGluggi; w.DB = { sb: s, cache: { jobs }, getJob: i => jobs.find(j => j.id === i) }; w.SaleEditor = { erIPayday: x => !!x.dk_invoice_id };
  const sale = JSON.parse(JSON.stringify(t.solur[0])), l = sale.linur[0], us = [{ unit: jobs[0].units[0], jobId: 10, checked: true, nafn: null, gLina: l, gMagn: l.qty }];
  if (breyta) l.qty = breyta;
  try { await P._sendSala.finalizePickup(jobs[0], sale, us, [], 'kort', {}, { nafn: 'x', kt: '', simi: '' }, 0, 0, '', false); } catch (e) { t.villa = e; }
  return t;
}
test('Sótt á greiddri sölu: þyngd sem var vigtuð eftir greiðslu og verð verksins standa', async () => {
  const t = await sott({ paid_at: '2026-12-29' }, kutur(1, 22));
  assert.equal(t.verkbeidnir[0].status, 'collected', String(t.villa));
  assert.equal(t.verklidur[0].service, CO2 + ' × 22 (samtals)'); assert.equal(t.verkbeidnir[0].verd, 1426);
});
test('Sótt á ógreiddri sölu: óbreytt lína skrifar ekki yfir kútinn, breytt lína gerir það', async () => {
  let t = await sott({}, kutur(1, 22));
  assert.equal(t.verkbeidnir[0].status, 'collected', String(t.villa));
  assert.equal(t.verklidur[0].service, CO2 + ' × 22 (samtals)'); assert.equal(t.verkbeidnir[0].verd, 1426);
  t = await sott({}, kutur(1, 1), 26);
  assert.equal(t.verklidur[0].service, CO2 + ' × 26 (samtals)'); assert.equal(t.verkbeidnir[0].verd, 1426 + 25 * 186);
});
test('Sótt segir frá þegar þyngd og rukkað magn stangast á, líka á greiddri sölu', () => {
  const l = lina(1), s = { unit: kutur(1, 22), checked: true, gLina: l, gMagn: 1, jobId: 1 };
  assert.match(sokn(K)._ath([s], true, []), /2,2 kg en rukkaður sem 0,1 kg/);
  l.qty = 26; assert.equal(sokn(K)._ath([s], false, []), '');
});
test('aflýst verk telst hvorki með í pörun né miðum', async () => {
  const s = svid({ sala: { linur: [lina(1)], samtals: 186 } });
  s.t.verkbeidnir[0].status = 'cancelled';
  const r = await s.skra(2, 22);
  assert.equal(r.astaeda, ''); assert.equal(s.t.solur[0].linur[0].qty, 22); assert.equal((await s.K.taekiSolu('R-9')).length, 1);
});
test('línuafsláttur: verð verksins hækkar á fullu verði, eins og við móttöku', async () => {
  const s = svid({ sala: { linur: [lina(1, { desc: CO2 + ' · −15% afsl.', unit_price_ex_vat: 127.5, unit_price_before_discount_ex_vat: 150 })], samtals: 158 } });
  s.t.verkbeidnir[0].status = 'cancelled';
  await s.skra(2, 22);
  assert.equal(s.t.verkbeidnir[1].verd, 1426 + 21 * 186);
});
