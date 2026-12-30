// Móttaka tækis í sölunni (01) má ekki falla þótt tegund vanti: uttaeki.type er skylda í grunninum (mælt 27.12.2026: 23502).
// Tækið er þá skráð „Óþekkt", eins og geymslan gerir. Tegund tækis sem er þegar til er aldrei þurrkuð út.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const KODI = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '01-sala-suite.js'), 'utf8').replace(/\r\n/g, '\n');
const a = KODI.indexOf('  async function createIntake('), b = KODI.indexOf('\n  }\n', a) + 5;
const fall = KODI.slice(a, b);

function keyra(items) {
  const skrif = [];
  const c = { from: (t) => ({
    insert: (r) => { skrif.push({ t, op: 'insert', r }); const p = Promise.resolve({ data: { id: 1 }, error: null });
      return { select: () => ({ single: () => p, then: (x, y) => Promise.resolve({ data: [{ id: 1 }], error: null }).then(x, y) }), then: (x, y) => p.then(x, y) }; },
    update: (r) => ({ eq: () => { skrif.push({ t, op: 'update', r }); return Promise.resolve({ error: null }); } }) }) };
  const ctx = { sb: () => c, todayISO: () => '2026-12-27', nextVerkNum: async () => 5, console, Number, Error };
  vm.runInNewContext(fall + ';this.f = createIntake;', ctx);
  return ctx.f({ customer: { nafn: 'Próf' }, items, mode: 'one' }).then(() => skrif.filter((s) => s.t === 'uttaeki'));
}
const TAEKI = { serial: 'X1', type: '', size: '', notes: '' };

test('nýtt tæki án tegundar er skráð sem Óþekkt', async () => {
  const s = await keyra([{ ...TAEKI, existingId: null }]);
  assert.equal(s[0].op, 'insert'); assert.equal(s[0].r.type, 'Óþekkt');
});
test('tæki sem er til heldur sinni tegund þótt reiturinn sé tómur', async () => {
  const s = await keyra([{ ...TAEKI, existingId: 7 }]);
  assert.equal(s[0].op, 'update'); assert.ok(!('type' in s[0].r), 'type má ekki fara með');
});
test('skráð tegund fer óbreytt í báðum tilvikum', async () => {
  const s = await keyra([{ ...TAEKI, type: 'CO2', existingId: null }, { ...TAEKI, type: 'CO2', existingId: 7 }]);
  assert.equal(s.map((x) => x.r.type).join(), 'CO2,CO2');
});
