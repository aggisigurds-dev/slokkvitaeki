// Félag sett í eða tekið úr þjónustu (157 listinn, 158 prófíllinn, 534 merkin í hausnum) — 24.12.2026.
// Keyrsla: node --test test/fyrirtaekjathjonusta-ein-faersla.test.cjs. Gervigögn eingöngu, ekkert fer á netið.
//
// Áður: (1) úrskráning setti alla færsluna á null, svo skoðunarmánuður og síðasta skoðunarár hurfu en félagið sat áfram í
// þjónustu, (2) allt kortið úr flipanum var sent, svo gamall flipi skrifaði yfir önnur félög sem höfðu breyst á öðrum vélum.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const les = (f) => fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', f), 'utf8').replace(/\r\n/g, '\n');
const brot = (s, fra, til) => { const a = fra.map((f) => s.indexOf(f)).filter((i) => i >= 0), i = Math.min(...a), j = s.indexOf(til, i); assert.ok(a.length && j > i, 'fann ekki ' + fra); return s.slice(i, j); };
const afrit = (x) => JSON.parse(JSON.stringify(x));

// Sameiningin sjálf úr 85 — sama regla og jsonb_deep_merge á þjóninum: lykill sem vantar er ósnertur, null skrifast.
const { deepMerge } = vm.runInNewContext(brot(les('85-app-settings.js'), ['  function deepMerge('], '\n  }\n') + '\n  }\n({ deepMerge })');

const K157 = brot(les('157-allir-vidskiptavinir.js'), ['  async function setjaThjonustu(', '  async function toggleService('], '  // ── Open the unified customer detail page');
const K158 = brot(les('158-vidsk-detail.js'), ['  async function toggleService(svc, action)'], '  // ── Month picker (2026-08-10)');
const K534 = brot(les('534-thjonustu-takkar.js'), ['  async function toggle(fid, svc, add)'], '  /* ── CSS ─');

const GRUNNUR = () => ({
  arsskodun_customers: { 1: { inspect_month: 3, subscribed: true }, 2: { inspect_month: 5, inspect_month_manual: true, last_year_inspected: 2025, subscribed: true, equipment: { lettvatn: 4 }, notes: 'á að lifa' } },
  brunakerfi_customers: { 1: { co_id: 1, unit_count: 40, inspect_month: 9 }, 2: { co_id: 2, unit_count: 12, inspect_month: 6 } },
  ferdathjonusta_customers: { 1: { co_id: 1, flexible: true, marked_at: '2026-01-01' } },
});
// Vafri B með eintak af stillingunum eins og þær voru þegar flipinn var opnaður; þjónninn hefur breyst síðan.
function vafri(o = {}) {
  const thjonn = o.thjonn || GRUNNUR(), minn = GRUNNUR(), skrif = [], log = [], alert = [], sent = [];
  const listi = [{ id: 1, nafn: 'Félag eitt', er_i_thjonustu: true }, { id: 2, nafn: 'Félag tvö', er_i_thjonustu: o.i !== false }];
  const AppSettings = { path: (k) => minn[k], save: async (p) => { sent.push(afrit(p)); deepMerge(minn, afrit(p)); if (o.bid) return false; deepMerge(thjonn, afrit(p)); return true; } };
  const sb = { from: (tafla) => ({
    update: (g) => { const f = { eq: (d, id) => { f.id = id; return f; }, select: () => f, then: (r, x) => Promise.resolve(o.villa ? { data: null, error: { message: 'canceling statement' } } : (skrif.push([tafla, g, +f.id]), { data: [{ id: f.id }], error: null })).then(r, x) }; return f; },
    insert: async (r) => { log.push([tafla, r]); return { error: null }; },
  }) };
  const win = { AppSettings, DB: { sb }, Companies: { list: listi }, logProblem() {} }; win.window = win;
  const ctx = Object.assign({ console: { log() {}, warn() {}, error() {} }, confirm: () => true, alert: (m) => alert.push(m), document: { getElementById: () => null, dispatchEvent() {} }, render() {}, KT: {}, AS: () => AppSettings,
    company: (id) => listi.find((c) => c.id === +id), getCompany: (id) => listi.find((c) => c.id === +id), _currentId: 2 }, win);
  vm.createContext(ctx);
  vm.runInContext(K157 + '\nthis.T157 = toggleService;', ctx);
  vm.runInContext('{' + K158 + '\nthis.T158 = toggleService; }', ctx);
  vm.runInContext('{' + K534 + '\nthis.T534 = toggle; }', ctx);
  const leidir = { 157: (svc, add) => ctx.T157(2, svc, add ? 'add' : 'remove'), 158: (svc, add) => ctx.T158(svc, add ? 'add' : 'remove'), 534: (svc, add) => ctx.T534(2, svc === 'bru' ? 'bk' : svc, add) };
  return { thjonn, minn, skrif, log, alert, sent, listi, leidir };
}
const idag = () => new Date().toISOString().slice(0, 10);

for (const leid of ['157', '158', '534']) {
  test(leid + ': úr þjónustu — merkið fer af, mánuður, skoðunarár, tæki og nótur standa, sagan er skráð', async () => {
    const v = vafri(); await v.leidir[leid]('ars', false);
    assert.deepStrictEqual(afrit(v.skrif), [['fyrirtaeki', { er_i_thjonustu: false }, 2]]);
    assert.strictEqual(v.listi[1].er_i_thjonustu, false);
    assert.deepStrictEqual(afrit(v.thjonn.arsskodun_customers[2]), Object.assign(GRUNNUR().arsskodun_customers[2], { subscribed: false, removed_from_service_at: idag() }));
    const [t, r] = v.log[0] || []; assert.strictEqual(t, 'override_log');
    assert.deepStrictEqual([r.co_id, r.field, r.old_value, r.new_value], [2, 'er_i_thjonustu', 'true', 'false']);
    assert.deepStrictEqual(v.alert, []);
  });
  test(leid + ': aftur í þjónustu — mánuðurinn er enn til og afskráningin hreinsuð', async () => {
    const th = GRUNNUR(); Object.assign(th.arsskodun_customers[2], { subscribed: false, removed_from_service_at: '2026-12-01' });
    const v = vafri({ thjonn: th, i: false }); await v.leidir[leid]('ars', true);
    assert.deepStrictEqual(afrit(v.skrif), [['fyrirtaeki', { er_i_thjonustu: true }, 2]]);
    assert.deepStrictEqual(afrit(v.thjonn.arsskodun_customers[2]), Object.assign(GRUNNUR().arsskodun_customers[2], { subscribed: true, removed_from_service_at: null }));
  });
  test(leid + ': gamall flipi skrifar ekki yfir önnur félög sem breyttust á annarri vél', async () => {
    for (const [svc, kort] of [['ars', 'arsskodun_customers'], ['bru', 'brunakerfi_customers']]) for (const add of [true, false]) {
      const th = GRUNNUR(); th[kort][1].inspect_month = 11; th[kort][1].last_inspected = '2026-12-23';   // vél A eftir að flipi B opnaðist
      const v = vafri({ thjonn: th }); await v.leidir[leid](svc, add);
      assert.strictEqual(v.thjonn[kort][1].inspect_month, 11, svc + (add ? ' +' : ' −') + ': félag 1 fékk gamla mánuðinn aftur');
      v.sent.forEach((p) => assert.deepStrictEqual(Object.keys(p[kort]), ['2'], 'aðeins félagið sem breyttist fer upp'));
    }
  });
  test(leid + ': hafni gagnagrunnurinn merkinu fer engin nóta upp og ekkert er sagt takast', async () => {
    const v = vafri({ villa: true }); const r = await v.leidir[leid]('ars', false);
    assert.deepStrictEqual(v.sent, []); assert.strictEqual(v.listi[1].er_i_thjonustu, true);
    if (leid === '534') assert.strictEqual(r, false); else assert.match(v.alert[0], /canceling statement/);
  });
  test(leid + ': brunakerfi — null fjarlægir áfram, og skráning núllar hvorki einingar né mánuð sem önnur vél skráði', async () => {
    const v = vafri(); await v.leidir[leid]('bru', false);
    assert.strictEqual(v.thjonn.brunakerfi_customers[2], null);
    const v2 = vafri(); v2.minn.brunakerfi_customers[2] = null; await v2.leidir[leid]('bru', true);
    assert.deepStrictEqual(afrit(v2.thjonn.brunakerfi_customers[2]), GRUNNUR().brunakerfi_customers[2]);
  });
}
test('nóta sem situr í vistunarbiðröð er sögð vera þar, og félagið er samt úr þjónustu', async () => {
  for (const leid of [157, 158, 534]) {
    const v = vafri({ bid: true }); const r = await v.leidir[leid]('ars', false);
    assert.match(v.alert[0], /biðröð/); assert.strictEqual(v.listi[1].er_i_thjonustu, false);
    if (leid === 534) assert.strictEqual(r, true, 'hakið á ekki að hoppa til baka: merkið vistaðist');
  }
});
test('158: félag sem var tekið úr þjónustu sést ekki áfram sem skráð þótt tækin standi í nótunni', () => {
  const k = brot(les('158-vidsk-detail.js'), ['    const afskrad = ', '    const hasArs = '], '    const hasBru');
  const reikna = (c, ars, units) => vm.runInNewContext('(function (c, ars, units) {' + k + ' return hasArs; })')(c, ars, units);
  const taeki = { equipment: { lettvatn: 4 } };
  assert.strictEqual(reikna({ er_i_thjonustu: false }, Object.assign({ subscribed: false, removed_from_service_at: '2026-12-24' }, taeki), [1]), false);
  assert.strictEqual(reikna({ er_i_thjonustu: true }, { subscribed: false }, []), true);
  assert.strictEqual(reikna({ er_i_thjonustu: false }, taeki, []), true);
  assert.strictEqual(reikna({}, null, [1]), true);
  assert.strictEqual(reikna({}, null, []), false);
});
test('157: ferðaþjónusta sendir aðeins sitt félag og heldur fyrri merkingardegi', async () => {
  const v = vafri(); v.minn.ferdathjonusta_customers[2] = { marked_at: '2026-02-02' }; await v.leidir[157]('ferda', true);
  assert.deepStrictEqual(v.sent, [{ ferdathjonusta_customers: { 2: { co_id: 2, flexible: true, marked_at: '2026-02-02' } } }]);
  await v.leidir[157]('ferda', false); assert.deepStrictEqual(v.sent[1], { ferdathjonusta_customers: { 2: null } });
});
test('158: „Taka úr Fyrirtækjaþjónustu“ í eyðingartakkanum fer sömu leið', () => {
  const k = les('158-vidsk-detail.js'), b = k.slice(k.indexOf("'Taka „' + nafn"), k.indexOf("'Eyða viðskiptavininum „'"));
  assert.match(b, /FyrirtaekjaThjonusta\.setja\(_currentId, false/); assert.ok(!/from\('fyrirtaeki'\)/.test(b));
});

// ── vörðurinn ──
const { finna } = require('../tools/audit-heilt-kort.cjs');
test('vörður: heilt kort er rautt, ein færsla er græn', () => {
  const rautt = (k) => finna(k, 'x.js').villur.length;
  assert.strictEqual(rautt("const K = 'arsskodun_customers';\nconst map = Object.assign({}, AppSettings.path(K) || {});\nmap[id] = 1;\nawait AppSettings.save({ [K]: map });"), 1);
  assert.strictEqual(rautt("const KEY = svc === 'ars' ? 'arsskodun_customers' : 'brunakerfi_customers';\nconst map = Object.assign({}, (AS().path && AS().path(KEY)) || {});\nAS().save({ [KEY]: map });"), 1);
  assert.strictEqual(rautt("AppSettings.save({ arsskodun_customers: { ...cur, [id]: { a: 1 } } });"), 1);
  assert.strictEqual(rautt("AppSettings.save({ arsskodun_customers: AppSettings.path('arsskodun_customers') });"), 1);
  assert.strictEqual(rautt("const all = AppSettings.path('arsskodun_customers') || {};\nall[id].x = 1;\nAppSettings.save({ arsskodun_customers: all });"), 1);
  assert.strictEqual(rautt("AppSettings.save({ arsskodun_customers: { [String(id)]: null } });"), 1);
  assert.strictEqual(rautt("AppSettings.save({ arsskodun_customers: { [String(id)]: { subscribed: false, akstur: null } } });"), 0);
  assert.strictEqual(rautt("const map = {};\nmap[id] = { a: 1 };\nAppSettings.save({ arsskodun_customers: map });"), 0);
  assert.strictEqual(rautt("AppSettings.save({ brunakerfi_customers: { [String(id)]: null } });"), 0);
});
test('vörður: enginn plástur sendir heilt félagakort', () => {
  const m = path.join(__dirname, '..', 'js', 'patches'); const villur = [];
  for (const f of fs.readdirSync(m)) if (f.endsWith('.js')) villur.push(...finna(fs.readFileSync(path.join(m, f), 'utf8'), f).villur);
  assert.deepStrictEqual(villur, []);
});
