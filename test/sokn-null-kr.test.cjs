// Próf: sala lokast ekki þegjandi á 0 kr við afhendingu (121 Sókn), 29.12.2026.
// Keyrsla: node --test test/sokn-null-kr.test.cjs
// AF HVERJU: 17 sölur (maí–júlí 2026) og ein í nóvember fóru í 0 kr, merktar greiddar, þegar hakið var tekið af öllum tækjum.
// Ein sala án lína sýndi verð verksins en vistaði 0 kr. Gögnin hér eru tilbúin.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '121-pickup-checkout.js'), 'utf8');
const win = { DB: { cache: { jobs: [] } }, SaleEditor: { erIPayday: s => !!s.krafa_sent_at } }; win.window = win;
vm.runInNewContext(SRC, { window: win, DB: win.DB, SaleEditor: win.SaleEditor, document: { querySelector() { return null; }, getElementById() { return null; }, addEventListener() {} },
  console: { log() {}, warn() {}, error() {} }, setTimeout() {}, clearTimeout() {} });
const P = win.PickupCheckout.pricing;
const u = (jobId, id, service) => ({ jobId, unit: { id, service, status: 'done' } });
const summa = l => Math.round(l.reduce((a, x) => a + P.linuTot(x), 0));
const verk = { 1: { num: 'R-1-V1', verd: 10000 }, 2: { num: 'R-1-V2', verd: 5580 }, 3: { num: 'R-1-V3', verd: 0 }, 4: { num: 'R-2', verd: 30000 }, 5: { num: 'R-1-V5', verd: 7440 } };
const V = id => verk[id];
const linur = r => r.por.map(p => p.lina);

test('verk úr Sölu ber einingaverð: þrjú tæki á 10.000 eru 30.000; verk úr móttöku (ekkert -V) ber heildina', () => {
  const t3 = j => [1, 2, 3].map(i => u(j, i, 'Duft 6 kg'));
  assert.equal(summa(linur(P.linurUrVerkum(t3(1), [], V))), 30000);
  assert.equal(summa(linur(P.linurUrVerkum(t3(4), [], V))), 30000);
});

test('grammakútur heldur magni sínu og verð verksins er heildin; tveir kútar deila eftir þyngd', () => {
  const l = linur(P.linurUrVerkum([u(2, 3, 'CO₂ 100 gr. × 30 (samtals)')], [], V));
  assert.equal(l[0].qty, 30); assert.equal(l[0].desc, 'CO₂ 100 gr.'); assert.equal(summa(l), 5580);
  const k = linur(P.linurUrVerkum([u(5, 1, 'CO₂ 100 gr. × 10 (samtals)'), u(5, 2, 'CO₂ 100 gr. × 30 (samtals)')], [], V));
  assert.deepEqual([summa([k[0]]), summa([k[1]])], [1860, 5580]);
});

test('hver lína á sitt tæki: hak tekið af ódýrara tækinu tekur ekki línu hins', () => {
  const c = [u(1, 1, 'Duft 6 kg'), u(2, 2, 'Duft 6 kg')], r = P.linurUrVerkum(c, [], V);
  const st = c.map((x, i) => ({ ...x, checked: i === 0, nafn: null, gLina: r.por[i].lina }));
  assert.equal(summa(win.PickupCheckout._thj.linurAnOafhentra(linur(r), st, [])), 10000);
  st.forEach((x, i) => { x.checked = i === 1; });
  assert.equal(summa(win.PickupCheckout._thj.linurAnOafhentra(linur(r), st, [])), 5580);
});

test('verðlaust verk og ólík þjónusta í einu verki fara í vörulistann; tæki sem er rukkað sem viðbót er ekki tvítalið', () => {
  const r = P.linurUrVerkum([u(3, 1, 'Duft 6 kg'), u(1, 2, 'Duft 6 kg')], [{ _thj: true, _unitId: 2 }], V);
  assert.equal(r.por.length, 0); assert.equal(r.an.length, 1);
  assert.equal(P.linurUrVerkum([u(4, 1, 'Yfirferð'), u(4, 2, 'Hleðsla')], [], V).an.length, 2);
});

test('greidd sala og sala í kröfu fá aldrei nýjar línur', () => {
  assert.equal(P.tomSala(null), true);
  assert.equal(P.tomSala({ id: 1, linur: [] }), true);
  assert.equal(P.tomSala({ id: 1, linur: [{}] }), false);
  assert.equal(P.tomSala({ id: 1, linur: [], paid_at: '2026-07-15' }), false);
  assert.equal(P.tomSala({ id: 1, linur: [], krafa_sent_at: '2026-07-15' }), false);
});

test('0 kr: spurt bæði þegar ekkert er hakað og þegar tæki fer út án verðs', () => {
  assert.match(P.nullAth([{ checked: false }], 0, 5200), /Ekkert tæki er hakað.*5.200 kr falla niður/);
  assert.match(P.nullAth([{ checked: true }], 0, 0), /Eitt tæki fer út en samtalan er 0 kr/);
  assert.equal(P.nullAth([{ checked: true }], 5200, 5200), '');
  assert.equal(P.nullAth([{ checked: false }], 0, 0), '');
  assert.match(P.nullAth([{ checked: false }], 1934, 8608), /Ekkert tæki er hakað en 1.934 kr standa eftir/);
  assert.equal(P.nullAth([{ checked: false, onytt: true }], 8000, 8608), '', 'ónýtt tæki og ný vara í staðinn: engin spurning');
});

test('forskoðun reiknar aðeins af línum og spurningin er á smellinum', () => {
  const ct = SRC.slice(SRC.indexOf('function calcTotals()'), SRC.indexOf('function greidaNu()'));
  assert.doesNotMatch(ct.replace(/\/\/.*$/gm, ''), /job\.verd/, 'verð verksins má ekki sýnast án línu sem vistast');
  assert.match(SRC.slice(SRC.indexOf("querySelector('#_pkc-finalize').addEventListener"), SRC.indexOf('await finalizePickup(')), /nullAth\(/);
});

test('greidd línulaus sala heldur upphæðinni þótt tæki fari ekki út', async () => {
  const sala = { id: 1, num: 'R-1', linur: [], paid_at: '2026-07-15', samtals: 7800, afslattur: 2200 };
  const l = (await P.linurFyrirTomaSolu(sala, [], [])).map(p => p.lina);
  assert.equal(summa(l), 10000);
  const st = [{ ...u(1, 1, 'Duft 6 kg'), checked: false, nafn: null }, { ...u(1, 2, 'Duft 6 kg'), checked: false, onytt: true, nafn: null }];
  assert.equal(summa(win.PickupCheckout._thj.linurAnOafhentra(l, st, [])), 10000);
});
