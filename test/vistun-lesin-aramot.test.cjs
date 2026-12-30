// Vistun sem er hafnað má ekki líta út fyrir að hafa tekist, og Þjónustuborðið gleymir ekki verki fyrra árs (30.12.2026).
// Keyrsla: node --test test/vistun-lesin-aramot.test.cjs. Kóðinn sjálfur úr skránum, ekkert fer á netið.
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const les = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const brot = (s, fra, til) => { const i = s.indexOf(fra), j = s.indexOf(til, i + 1); assert.ok(i >= 0 && j > i, 'fann ekki ' + fra); return s.slice(i, j); };
const klukka = (nu) => class extends Date { constructor(...a) { super(...(a.length ? a : [nu])); } static now() { return Date.parse(nu); } };

function gagn(villa) {
  const ctx = { console: { warn() {} }, toast: [], teiknad: 0, Date };
  ctx.window = ctx; ctx.Toast = { show: (t) => ctx.toast.push(t) }; ctx.App = { refreshAll: () => { ctx.teiknad++; } };
  const f = { update: () => f, insert: () => f, select: () => f, single: () => f, eq: () => f, then: (a) => Promise.resolve(villa ? { data: null, error: { message: 'nei' } } : { data: { id: 5 }, error: null }).then(a) };
  ctx.sb = { from: () => f }; vm.createContext(ctx);
  const S = les('js/db.js'), hluti = brot(S, '  updateJobStatus: async function', '\n  _stadaVistud') + '\n' + brot(S, '  _stadaVistud: async function', '\n  },') + '\n  },\n' + brot(S, '  updateUnitStatus: async function', '\n  },') + '\n  }';
  ctx.DB = vm.runInContext('({' + hluti + '})', ctx);
  Object.assign(ctx.DB, { getJob: (id) => ctx.DB.cache.jobs.find((j) => j.id === id), online: true, sb: ctx.sb, cache: { jobs: [{ id: 1, status: 'received', units: [{ id: 2, status: 'received' }, { id: 3, status: 'received' }] }], units: [] } });
  return ctx;
}
test('verkstæði: hafnað skrif breytir engu á skjánum, skilar false og lætur vita', async () => {
  const c = gagn(true);
  assert.strictEqual(await c.DB.updateJobStatus(1, 'ready'), false); assert.strictEqual(await c.DB.updateUnitStatus(1, 2, 'done'), false);
  assert.strictEqual(c.DB.cache.jobs[0].status, 'received'); assert.strictEqual(c.DB.cache.jobs[0].units[0].status, 'received');
  assert.strictEqual(c.toast.length, 2); assert.strictEqual(c.teiknad, 0);
});
test('verkstæði: skrif sem tókst færir verkið', async () => {
  const c = gagn(false); assert.strictEqual(await c.DB.updateJobStatus(1, 'ready'), true); assert.strictEqual(c.DB.cache.jobs[0].status, 'ready'); assert.deepStrictEqual(c.toast, []);
});

const B = les('js/patches/368-thjonustubord5.js');
function bord(nu) {
  const ctx = { Date: klukka(nu), MAN: ['jan', 'feb', 'mar', 'apr', 'maí', 'jún', 'júl', 'ágú', 'sep', 'okt', 'nóv', 'des'], tStamp: (d) => Date.parse(d) || 0 };
  return vm.runInNewContext([['  function hafidAr(a, AR)', '\n  async function saekjaSkyrslur'], ['  function blodDags(', '\n  function sonnun('], ['  function sonnun(', '\n  const vbListi'], ['  function butaStada(', '\n  function butarHtml(']]
    .map(([a, b]) => brot(B, a, b)).join('\n') + '\n({ hafidAr, blodDags, sonnun, butaStada })', ctx);
}
test('Þjónustuborð: úttekt hafin í fyrra og ólokin telst enn í janúar, lokin ekki', () => {
  const F = bord('2027-01-05T09:00:00Z');
  assert.strictEqual(F.hafidAr({ field_inspected_year: 2026, last_year_inspected: 2025 }, 2027), 2026);
  assert.strictEqual(F.hafidAr({ field_inspected_year: 2026, last_year_inspected: 2026 }, 2027), 0);
  assert.strictEqual(F.hafidAr({ field_inspected_year: 2027 }, 2027), 2027);
  assert.strictEqual(F.hafidAr({ field_inspected_year: 2027, last_year_inspected: 2027 }, 2027), 0);
  assert.strictEqual(F.hafidAr({ field_inspected_year: 2025 }, 2027), 0); assert.strictEqual(F.hafidAr(undefined, 2027), 0);
});
test('vinnublað merkt „desember“ er desember í fyrra þegar lesið er í janúar, og finnur skýrslu og reikning þess mánaðar', () => {
  const F = bord('2027-01-05T09:00:00Z'), fra = F.blodDags({ manudur: 'desember' }, 2027);
  assert.strictEqual(new Date(fra).getFullYear(), 2026);
  assert.strictEqual(new Date(bord('2026-12-30T09:00:00Z').blodDags({ manudur: 'desember' }, 2026)).getFullYear(), 2026);
  const D = { AR: 2027, fyr: [{ id: 7, customer_base_id: 3 }], systkin: { 3: 1 }, stadir: {}, skjol: [{ fyrirtaeki_id: 7, year: 2026, doc_date: '2026-12-20' }], solur: [{ customer_base_id: 3, customer_id: 7, created_at: '2026-12-21' }] };
  const x = F.sonnun(7, fra, D); assert.ok(x.sk && x.rk);
  const y = F.sonnun(7, 0, D); assert.ok(!y.sk && !y.rk);   // óþekkt dagsetning: aðeins líðandi ár
});
test('bútur fyrra árs: reikningur 2026 dugar honum, bútur 2027 þarf reikning 2027', () => {
  const F = bord('2027-01-05T09:00:00Z'), D = { solur: [{ id: 1, num: 'R-1', customer_id: 7, created_at: '2026-12-21', krafa_sent_at: 'x' }], skyrslur: [{ fyrirtaeki_id: 7, year: 2026 }] };
  assert.strictEqual(F.butaStada({ fyrirtaeki_id: 7, ar: 2026 }, D).eftir, false);
  assert.strictEqual(F.butaStada({ fyrirtaeki_id: 7, ar: 2027 }, D).t, 'Enginn reikningur 2027 · skýrslu vantar');
});
test('Ar.iVinnslu: desembermerking gildir út mars sé árinu ólokið', () => {
  const ar = (nu) => { const w = {}; vm.runInNewContext(les('js/is-snid.js'), { window: w, Date: klukka(nu) }); return w.Ar.iVinnslu; };
  const j = ar('2027-01-05T09:00:00Z'); assert.ok(j(2026, 2025)); assert.ok(j(2027, 2026)); assert.ok(!j(2026, 2026)); assert.ok(!j(-1, 0)); assert.ok(!j(undefined, 0));
  assert.ok(!ar('2027-04-01T09:00:00Z')(2026, 2025));
});
test('„Ný skoðunarskýrsla“ í janúar býður ólokin desemberdrög, en ekki lokna, gamla eða þegar nýja árið er hafið', () => {
  const S = les('js/patches/274-brunakerfi-fyrirtaeki.js'), eldri = vm.runInNewContext(brot(S, '  function eldriDrog(', '\n  async function reload') + '\neldriDrog', { Date: klukka('2027-01-05T09:00:00Z') });
  const d = { id: 'a', year: 2026, status: 'draft', updated_at: '2026-12-20T10:00:00Z' };
  assert.strictEqual(eldri([d], 2027).id, 'a');
  assert.strictEqual(eldri([d, { year: 2026, status: 'final', updated_at: '2026-12-28T10:00:00Z' }], 2027), null);
  assert.strictEqual(eldri([d, { year: 2027, status: 'draft' }], 2027), null);
  assert.strictEqual(eldri([Object.assign({}, d, { updated_at: '2026-09-01T10:00:00Z' })], 2027), null); assert.strictEqual(eldri([], 2027), null);
});
