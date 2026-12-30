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
  const T = { solur: [s], vorur: VORUR, verkbeidnir: jobs.map(j => ({ ...j, units: undefined })), verklidur: jobs.flatMap(j => j.units.map(u => ({ ...u }))) };
  const spurt = [], villur = [];
  const sb = { from(t) {
    const f = []; let upd = null, einn = false;
    const q = { select: () => q, order: () => q, update: b => { upd = b; return q; }, eq: (k, v) => { f.push(r => String(r[k]) === String(v)); return q; }, is: (k, v) => { f.push(r => (r[k] == null ? null : r[k]) === v); return q; }, maybeSingle: () => { einn = true; return q; },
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
    Confirm: { show: async m => { spurt.push(m); return svor.length ? svor.shift() : true; } },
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
  const h = heimur({ linur: [lina(6, 2)], taeki: [duft, duft], svor: [true, false] }), f = h.s.samtals;
  assert.equal(await h.V.eydaVerkum([h.jobs[0]]), true);
  assert.equal(h.spurt.length, 2); assert.equal(h.T.verkbeidnir[0].status, 'eytt'); assert.equal(h.T.solur[0].samtals, f); assert.equal(h.T.verklidur[0].parts, null);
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
