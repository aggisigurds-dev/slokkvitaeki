// 30.12.2026: breyting á tæki eða verki á Verkstæði fylgir reikningnum (430, kallað af 78 og 234). Tilbúin gögn.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const P = f => fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', f), 'utf8');
const VORUR = [[6, 'Duft 6 kg. ABC hleðsla', 6782.26], [28, 'Duft 6 kg. ABC yfirferð', 3387.1], [7, 'Duft 12 kg. ABC hleðsla', 9596.77], [32, 'Yfirferð Brunaslanga', 4345.97], [468, 'Léttvatnstæki 3L. hleðsla', 5000], [40, 'CO₂ 100 gr.', 150]]
  .map(([id, nafn, v]) => ({ id, nafn, flokkur: 'Þjónusta', virkt: true, verd_an_vsk: v, vsk_prosenta: 24 }));
const lina = (id, qty) => { const v = VORUR.find(x => x.id === id); return { desc: v.nafn, qty, unit_price_ex_vat: v.verd_an_vsk, vsk_pct: 24, product_id: id, type: 'service' }; };
const samt = l => Math.round(l.reduce((a, x) => a + x.qty * x.unit_price_ex_vat * 1.24, 0));

function heimur({ linur, taeki, sala = {}, svor = [], hafna = '' }) {
  const s = Object.assign({ id: 1, num: 'R-900001', status: 'drog', customer_nafn: 'Prófun', customer_kt: null, customer_id: null, customer_base_id: null, linur, afslattur: 0, samtals: samt(linur), paid_at: null, krafa_sent_at: null, invoiced_at: null, dk_invoice_id: null, is_credit: false }, sala);
  const jobs = taeki.map((t, i) => ({ id: 10 + i, num: t.num || 'R-900001-V' + (i + 1), status: 'inprogress', customer: 'Prófun', phone: '', verd: 100, units: (t.units || [t]).map((u, k) => Object.assign({ id: 100 + i * 10 + k, status: 'received', parts: null }, u)) }));
  const T = { solur: [s], vorur: VORUR, verkbeidnir: jobs.map(j => ({ ...j, units: undefined })), verklidur: jobs.flatMap(j => j.units.map(u => ({ ...u, job_id: j.id }))) };
  const spurt = [], villur = [];
  const sb = { from(t) {
    const f = []; let upd = null, einn = false;
    const q = { select: () => q, order: () => q, in: (k, v) => { f.push(r => v.includes(r[k])); return q; }, or: x => { const m = /krafa_sendir_at\.lt\.(.+)$/.exec(x); if (m) f.push(r => r.krafa_sendir_at == null || r.krafa_sendir_at < m[1]); return q; }, update: b => { upd = b; return q; }, eq: (k, v) => { f.push(r => String(r[k]) === String(v)); return q; }, is: (k, v) => { f.push(r => (r[k] == null ? null : r[k]) === v); return q; }, maybeSingle: () => { einn = true; return q; },
      then(ok, ko) {
        const r = (T[t] || []).filter(x => f.every(g => g(x)));
        if (upd && hafna === t) return Promise.resolve({ error: { message: 'hafnað' }, data: null }).then(ok, ko);
        if (upd) r.forEach(x => Object.assign(x, JSON.parse(JSON.stringify(upd))));
        const d = JSON.parse(JSON.stringify(r));
        return Promise.resolve({ error: null, data: einn ? d[0] || null : d }).then(ok, ko);
      } };
    return q;
  } };
  const w = { console: { log() {}, warn() {} }, setTimeout: () => 0, clearTimeout() {}, CustomEvent: class {}, URL, Date, Promise,
    document: { addEventListener() {}, dispatchEvent() {}, getElementById: () => null, createElement: () => ({ style: {} }), head: { appendChild() {}, append() {} } },
    addEventListener() {}, alert: m => villur.push(m), confirm: () => true,
    Confirm: { show: async (m, o = {}) => {
      spurt.push(m); const sv = svor.length ? svor.shift() : true;
      if (sv === 'aldrei') return new Promise(() => {});
      if (o.auka && sv) { const el = { querySelector: () => ({}) }; o.auka(el); assert.equal(o.athuga(), false, 'val um reikninginn er skylda'); el.onchange({ target: { dataset: { i: 0 }, value: sv === 'stendur' ? 'stendur' : 'taka' } }); assert.equal(o.athuga(), true); }
      return !!sv; } },
    CompanyPricing: { list: id => id === 7 ? [{ name: 'Duft 12 kg. ABC hleðsla', price_ex_vat: 5000, vsk_pct: 24 }] : [] },
    DB: { sb, online: true, cache: { jobs }, getJob: id => jobs.find(j => j.id === +id) || null },
    parseSvcName: n => ({ type: /duft/i.test(n) ? 'Duft ABC' : 'CO₂', size: (/\d+ (kg|gr)/.exec(n) || [''])[0], service: 'hleðsla' }) };
  w.window = w; vm.createContext(w);
  ['518-thj-skipti.js', '597-kutar-midar.js', '430-verkspjald.js'].forEach(f => vm.runInContext(P(f), w, { filename: f }));
  return { w, V: w.Verkspjald, T, s, jobs, spurt, villur, par: (i = 0, k = 0) => ({ j: jobs[i], u: jobs[i].units[k] }) };
}
const duft = { type: 'Duft', size: '6 kg', service: 'Duft 6 kg. ABC hleðsla' };
const bædi = (n = 2) => ({ num: 'R-900001', units: Array.from({ length: n }, (_, i) => ({ type: 'ABC Duft', size: '6 kg', service: 'Hleðsla + Skoðun', uttaeki_id: 5 + i })) });

test('Breyta tegund: tæki, sölulína og samtala fara saman', async () => {
  const h = heimur({ linur: [lina(6, 2)], taeki: [duft, duft] });
  const r = await h.V.skiptaVoru([h.par()], VORUR[2]);
  assert.equal(r.villa, ''); assert.equal(h.T.verklidur[0].service, 'Duft 12 kg. ABC hleðsla'); assert.equal(h.T.verklidur[0].size, '12 kg');
  assert.equal(h.T.solur[0].samtals, samt([lina(6, 1), lina(7, 1)])); assert.equal(r.sala.eftir, h.T.solur[0].samtals);
});
test('Breyta tegund á greiddri sölu: tækið breytist, reikningurinn stendur', async () => {
  const h = heimur({ linur: [lina(6, 2)], taeki: [duft, duft], sala: { status: 'final', paid_at: '2026-12-28' } }), f = h.s.samtals;
  const r = await h.V.skiptaVoru([h.par()], VORUR[2]);
  assert.equal(r.laest.length, 1); assert.equal(h.T.solur[0].samtals, f); assert.equal(h.T.verklidur[0].size, '12 kg');
});
test('Sala vistast ekki: tækið fer til baka, líka tegund og stærð', async () => {
  const h = heimur({ linur: [lina(6, 2)], taeki: [duft, duft], hafna: 'solur' });
  const r = await h.V.skiptaVoru([h.par()], VORUR[2]);
  assert.match(r.villa, /vistaðist ekki/); assert.equal(h.T.verklidur[0].size, '6 kg'); assert.equal(h.T.verklidur[0].service, duft.service);
});
test('Tæki úr fyrirtæki (bert R-númer): eyðing tekur BÁÐAR línurnar og verðið fylgir tækinu', async () => {
  const h = heimur({ linur: [lina(6, 2), lina(28, 2)], taeki: [bædi()] });
  assert.equal(await h.V.eydaTaekjum([h.par()]), true);
  assert.equal(h.T.solur[0].samtals, samt([lina(6, 1), lina(28, 1)])); assert.equal(h.T.verklidur[0].status, 'eytt'); assert.equal(h.T.verklidur[0].parts.length, 2);
});
test('Hleðsla + Skoðun → yfirferð: ekki tvær yfirferðir á sama tæki', async () => {
  const h = heimur({ linur: [lina(6, 2), lina(28, 2)], taeki: [bædi()] });
  await h.V.skiptaVoru([h.par()], 'yfirferð');
  assert.equal(h.T.solur[0].samtals, samt([lina(6, 1), lina(28, 2)]));
});
test('CO₂ eftir þyngd: öll þyngdin fer með kútnum', async () => {
  const kutur = n => ({ type: 'CO₂', size: '100 gr', service: 'CO₂ 100 gr. × ' + n + ' (samtals)' });
  const h = heimur({ linur: [lina(40, 22), lina(40, 20)], taeki: [kutur(22), kutur(20)] });
  await h.V.eydaTaekjum([h.par()]);
  assert.deepEqual(Array.from(h.T.solur[0].linur, l => l.qty), [20]); assert.equal(h.T.verklidur[0].parts[0].qty, 22);
});
test('Verki eytt: spurt um reikninginn, „Láta standa" breytir honum ekki', async () => {
  const h = heimur({ linur: [lina(6, 2)], taeki: [duft, duft], svor: ['stendur'] }), f = h.s.samtals;
  assert.equal(await h.V.eydaVerkum([h.jobs[0]]), true);
  assert.equal(h.spurt.length, 1); assert.equal(h.T.verkbeidnir[0].status, 'eytt'); assert.equal(h.T.solur[0].samtals, f); assert.equal(h.T.verklidur[0].parts, null);
});
test('Verki eytt: „Taka af reikningnum" lækkar hann; hætt við gerir ekkert', async () => {
  const h = heimur({ linur: [lina(6, 2)], taeki: [duft, duft] });
  await h.V.eydaVerkum([h.jobs[0]]); assert.equal(h.T.solur[0].samtals, samt([lina(6, 1)]));
  const k = heimur({ linur: [lina(6, 2)], taeki: [duft, duft], svor: [false] });
  assert.equal(await k.V.eydaVerkum(k.jobs), false); assert.equal(k.T.verkbeidnir[0].status, 'inprogress');
});
test('Verki eytt en salan vistast ekki: allt til baka', async () => {
  const h = heimur({ linur: [lina(6, 2)], taeki: [duft, duft], hafna: 'solur' });
  assert.equal(await h.V.eydaVerkum(h.jobs), false); assert.equal(h.T.verkbeidnir[0].status, 'inprogress'); assert.equal(h.T.verklidur[0].parts, null); assert.equal(h.villur.length, 1);
});
test('Nafn: fylgir á ósendan reikning staðgreiðslukúnna, aldrei á kennitölu eða greidda sölu', async () => {
  for (const [sala, nafn] of [[{}, 'Nýtt'], [{ customer_kt: '9999999999' }, 'Nýtt'], [{ customer_kt: '1111111119' }, 'Prófun'], [{ customer_id: 7 }, 'Prófun'], [{ paid_at: '2026-12-28' }, 'Prófun']]) {
    const h = heimur({ linur: [lina(6, 1)], taeki: [duft], sala });
    await h.V.vistaKaupanda(h.jobs, { customer: 'Nýtt', phone: '5550000' });
    assert.equal(h.T.verkbeidnir[0].customer, 'Nýtt'); assert.equal(h.T.solur[0].customer_nafn, nafn);
  }
});
test('Móttaka úr fyrirtæki (122): slanga fær aldrei hleðslu, óþekkt tegund aldrei fyrstu vöruna', () => {
  const src = P('122-samningshafar-receive.js'), a = src.indexOf('  function typeKeyword'), b = src.indexOf('  // Look up company-specific');
  const f = vm.runInNewContext('(()=>{' + src.slice(a, b) + ';return { typeKeyword, bestMatch }; })()');
  assert.equal(f.bestMatch(VORUR, 'hleðsla', f.typeKeyword('Reykskynjari'), ''), null);
  assert.equal(f.bestMatch(VORUR, 'yfirferð', f.typeKeyword('Brunaslanga'), '').id, 32);
  assert.equal(f.bestMatch(VORUR, 'hleðsla', 'duft', '2'), null);   // „2" er ekki „12"
});

const kutur = n => ({ type: 'CO₂', size: '100 gr', service: 'CO₂ 100 gr. × ' + n + ' (samtals)' });
test('Endurheimtur kútur og tæki með tvær þjónustur bera verðið einu sinni', async () => {
  const h = heimur({ linur: [lina(40, 22)], taeki: [kutur(22)] });
  await h.V.eydaTaekjum([h.par()]);
  const u = h.T.verklidur[0]; assert.equal(u.service, 'CO₂ 100 gr.'); assert.equal(h.w.Kutar.gramm(u).n, 22); assert.equal(h.w.Kutar.gramm(u).hluti, 0);
  const k = heimur({ linur: [lina(6, 1), lina(28, 1)], taeki: [bædi(1)] });
  await k.V.eydaTaekjum([k.par()]); k.par().u.status = 'received';
  await k.V.skiptaVoru([k.par()], 'yfirferð');
  assert.deepEqual(k.T.verklidur[0].parts.map(p => p.nafn), ['Duft 6 kg. ABC yfirferð']);
});
test('Sala í sendingu breytist ekki', async () => {
  const nu = new Date().toISOString();
  const h = heimur({ linur: [lina(6, 2)], taeki: [duft, duft], sala: { krafa_sendir_at: nu } }), f = h.s.samtals;
  await h.V.eydaVerkum([h.jobs[0]]); assert.equal(h.T.solur[0].samtals, f);
  // Sendingin hefst á meðan spurningin er opin.
  const k = heimur({ linur: [lina(6, 2)], taeki: [duft, duft] }), sh = k.w.Confirm.show; k.w.Confirm.show = async (m, o) => { k.T.solur[0].krafa_sendir_at = nu; return sh(m, o); };
  assert.equal(await k.V.eydaTaekjum([k.par()]), false); assert.equal(k.T.solur[0].samtals, f); assert.equal(k.T.verklidur[0].status, 'received');
});
test('Skoðun, brunaslanga og stærð án einingar finna línuna sína', async () => {
  for (const [t, id] of [[{ type: 'ABC Duft', size: '6 kg', service: 'Skoðun' }, 28], [{ type: 'Brunaslanga', size: '', service: 'Hleðsla + Skoðun' }, 32], [{ type: 'Brunaslanga', size: '', service: 'Hleðsla' }, 32], [{ type: 'Duft', size: '6', service: 'Hleðsla' }, 6]]) {
    const h = heimur({ linur: [lina(id, 2)], taeki: [Object.assign({ num: 'R-900001' }, t)] });
    await h.V.eydaTaekjum([h.par()]); assert.equal(h.T.solur[0].samtals, samt([lina(id, 1)]), t.service);
  }
});
test('Vigtun á kúti með beru R-númeri uppfærir reikninginn', async () => {
  const h = heimur({ linur: [lina(40, 1)], taeki: [Object.assign({ num: 'R-900001' }, kutur(1))] }), { j, u } = h.par();
  h.w.SaleEditor = { erIPayday: () => false };
  const r = await h.w.Kutar.vistaThyngd(j, u, 22); assert.equal(r.astaeda, ''); assert.equal(h.T.solur[0].linur[0].qty, 22);
});
test('Tilboðsverð félagsins ræður á nýju vörunni', async () => {
  const h = heimur({ linur: [Object.assign(lina(6, 1), { isOverride: true })], taeki: [duft], sala: { customer_id: 7 } });
  await h.V.skiptaVoru([h.par()], VORUR[2]); assert.equal(h.T.solur[0].linur[0].unit_price_ex_vat, 5000);
  const k = heimur({ linur: [Object.assign(lina(6, 1), { isOverride: true })], taeki: [duft] });
  await k.V.skiptaVoru([k.par()], VORUR[2]); assert.equal(k.T.solur[0].linur[0].isOverride, false);
});
test('Spurning sem fær aldrei svar læsir ekki eyðingu; sama vara núllar ekki þyngd', async () => {
  const h = heimur({ linur: [lina(6, 2)], taeki: [duft, duft], svor: ['aldrei'] });
  h.V.eydaTaekjum([h.par()]); await new Promise(r => setTimeout(r, 20));
  assert.equal(await h.V.eydaTaekjum([h.par()]), true);
  const k = heimur({ linur: [lina(40, 22)], taeki: [kutur(22)] }), f = k.s.samtals;
  await k.V.skiptaVoru([k.par()], VORUR[5]); assert.equal(k.T.solur[0].samtals, f);
});

test('Móttaka úr fyrirtæki (122): ein þjónusta á tæki, kennitala og afsláttur félagsins fylgja', () => {
  const src = P('122-samningshafar-receive.js'), bt = (a, b) => src.slice(src.indexOf(a), src.indexOf(b));
  const c = vm.createContext({});
  vm.runInContext(bt('  function typeKeyword', '  function sizeKeyword') + bt('  function ktFelags', '  // ── Render ──') + ';this.d = defaultServiceFor; this.k = ktFelags;', c);
  for (const next_insp of [null, '2020-01-01', '2999-01-01']) assert.equal(c.d({ type: 'Léttvatn', next_insp }), 'Hleðsla');
  assert.equal(c.d({ type: 'Brunaslanga' }), 'Skoðun');
  assert.equal(c.k('1111111119'), '111111-1119'); assert.equal(c.k('999999-9999'), null); assert.equal(c.k(''), null);
  assert.match(src, /select\('id,nafn,kennitala,[^']*afslattur_pct/);
  assert.match(bt('const draftSale = {', 'let saleRes'), /customer_kt: ktFelags\(/);
});
