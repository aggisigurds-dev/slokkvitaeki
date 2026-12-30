// Saga stillinga (300) les bæði gamla sniðið (allur lykillinn í `settings`) og sniðið frá 27.12.2026
// (`undirlyklar`: aðeins færslan sem breyttist inni í lyklinum). SQL: sql/2026-12-27_audit_vernd_undirlyklar.sql
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const KODI = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '300-stillingasaga.js'), 'utf8');

function raesa(radir) {
  const kall = { select: null };
  const q = { select(s) { kall.select = s; return q; }, eq() { return q; }, order() { return q; },
    limit() { return Promise.resolve({ data: radir, error: null }); } };
  let kafli = null;
  const w = { DB: { sb: { from: () => q } }, SettingsUI: { registerSection(k) { kafli = k; return true; } } };
  const spurt = []; let smellur = null;
  const ctx = { window: w, DB: w.DB, SettingsUI: w.SettingsUI, console: { log() {}, warn() {} }, confirm(t) { spurt.push(t); return false; },
    document: { getElementById: () => null, querySelector: () => null, addEventListener(t, f) { if (t === 'click') smellur = f; } },
    setTimeout() {}, setInterval() {}, clearInterval() {}, clearTimeout() {}, MutationObserver: class { observe() {} } };
  vm.runInNewContext(KODI, ctx);
  const smella = async (id, key) => { await smellur({ target: { closest: (v) => (v === '._ss-back' ? { dataset: { id, key } } : null) } }); return spurt.pop(); };
  return { saga: w.Stillingasaga, kafli: () => kafli, kall, smella };
}
const html = async (r) => { const body = { innerHTML: '' }; await r.kafli().render(body); return body.innerHTML; };

test('nýja sniðið: lykillinn sést þótt aðeins ein færsla inni í honum sé skráð', async () => {
  const r = raesa([{ id: 9, changed_at: '2026-12-27T10:00:00Z', old_row: { audit_form: 'breyttir_lyklar', settings: {}, fjarlaegja: [],
    undirlyklar: { company_attachments: { gamalt: { 238: [{ n: 'a.pdf' }] }, fjarlaegja: [] } } } }]);
  const h = await html(r);
  assert.match(h, /Viðhengi fyrirtækja/);
  assert.match(h, /1 færsla breyttist/);
  assert.match(h, /238/);
  assert.match(h, /data-id="9" data-key="company_attachments"/, 'Taka til baka vantar');
});

test('nýja sniðið: færsla sem var ekki til áður telst með og er sögð ný', async () => {
  const r = raesa([{ id: 10, changed_at: '2026-12-27T10:00:00Z', old_row: { audit_form: 'breyttir_lyklar', settings: { sala: 'x' }, fjarlaegja: [],
    undirlyklar: { inspection_trips: { gamalt: { 5: {}, 6: {} }, fjarlaegja: ['777'] } } } }]);
  const h = await html(r);
  assert.match(h, /3 færslur breyttust/);
  assert.match(h, /1 ný/);
  assert.match(h, /2 lyklar breyttust/, 'sala og inspection_trips eiga bæði að teljast');
});

test('margar færslur: aðeins þær fyrstu taldar upp með nafni', async () => {
  const gamalt = {}; for (let i = 1; i <= 30; i++) gamalt['f' + i] = i;
  const h = await html(raesa([{ id: 11, changed_at: '2026-12-27T10:00:00Z', old_row: { audit_form: 'breyttir_lyklar', settings: {},
    undirlyklar: { arsskodun_customers: { gamalt, fjarlaegja: [] } } } }]));
  assert.match(h, /30 færslur breyttust/);
  assert.ok(!/f12/.test(h), 'langur listi á ekki að flæða út');
});

test('„Taka til baka" segir hvað fer til baka: aðeins færslurnar í línunni, eða allur lykillinn í eldra sniði', async () => {
  const r = raesa([{ id: 9, changed_at: '2026-12-27T10:00:00Z', old_row: { audit_form: 'breyttir_lyklar', settings: { sala: 'x' },
    undirlyklar: { company_attachments: { gamalt: { 238: 1 }, fjarlaegja: ['239'] } } } }]);
  await html(r);
  const undir = await r.smella('9', 'company_attachments'), allt = await r.smella('9', 'sala');
  assert.match(undir, /2 færslur/); assert.match(undir, /238, 239/); assert.match(undir, /aðrar færslur haldast/i);
  assert.match(allt, /Setja „.+" aftur eins og hann var/); assert.ok(!/færsl/.test(allt));
});

test('gamla sniðið er óbreytt', async () => {
  const h = await html(raesa([{ id: 12, changed_at: '2026-12-20T10:00:00Z', old_row: { audit_form: 'breyttir_lyklar', fjarlaegja: [],
    settings: { company_attachments: { a: 1, b: 2 }, sala: null } } },
  { id: 13, changed_at: '2026-07-20T10:00:00Z', old_row: { settings: { a: 1 } } }]));
  assert.match(h, /áður: 2 lyklar/);
  assert.match(h, /áður: var ekki til/);
  assert.match(h, /heilt afrit af öllum stillingum/);
});

test('heiti færslu úr gögnum er varið í HTML', async () => {
  const h = await html(raesa([{ id: 14, changed_at: '2026-12-27T10:00:00Z', old_row: { audit_form: 'breyttir_lyklar', settings: {},
    undirlyklar: { vidmot: { gamalt: { '<img src=x>': 1 }, fjarlaegja: [] } } } }]));
  assert.ok(!h.includes('<img src=x>'));
});
