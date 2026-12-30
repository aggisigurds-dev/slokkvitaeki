// Sáningin (66) má ekki sækja ljósmyndirnar (base64 í töflunni, um 3 MB) og má ALDREI yfirskrifa þær.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const KODI = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '66-pricelist-seed.js'), 'utf8');

async function keyra({ litanlegarVilla = false } = {}) {
  const lesid = [], uppfaert = [], minni = { _pricelist66Seeded: '1' };
  const vorur = [
    { id: 1, nafn: 'Yfirferð Duft', mynd: 'data:image/jpeg;base64,LJOSMYND' },
    { id: 2, nafn: 'Hleðsla Duft', mynd: '' },
    { id: 3, nafn: 'Hleðsla Léttvatn', mynd: 'data:image/svg+xml;base64,GAMALT' },
  ];
  const svar = (data, error) => ({ then: (ok) => ok({ data: error ? null : data, error: error || null }) });
  const from = (tafla) => ({
    select(dalkar) {
      lesid.push(tafla + ':' + dalkar);
      if (tafla !== 'vorur') return { eq: () => ({ maybeSingle: () => svar({ dpn: [] }) }) };
      const rod = (r) => Object.fromEntries(dalkar.split(',').map((d) => [d, r[d]]));
      const q = svar(vorur.map(rod));
      q.or = () => svar(vorur.filter((r) => !r.mynd || r.mynd.startsWith('data:image/svg+xml;base64,')).map(rod), litanlegarVilla ? { message: 'net' } : null);
      return q;
    },
    update: (gildi) => ({ eq: (_, id) => { uppfaert.push({ id, mynd: gildi.mynd }); return svar(null); } }),
    insert: () => { throw new Error('engin innsetning þegar sáningarmerkið er til'); },
  });
  const timar = [];
  const ctx = {
    console: { log() {}, warn() {} }, btoa, unescape, encodeURIComponent,
    localStorage: { getItem: (k) => (k in minni ? minni[k] : null), setItem: (k, v) => { minni[k] = String(v); } },
    document: { getElementById: () => null, createElement: () => ({ style: {}, remove() {} }), body: { appendChild() {} } },
    setTimeout: (f) => { timar.push(f); return timar.length; },
    DB: { sb: { from } },
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(KODI, ctx);
  await timar[0]();
  return { lesid, uppfaert, minni };
}

test('ljósmyndir eru hvorki sóttar með heitunum né yfirskrifaðar; tómt og gamalt tákn er litað', async () => {
  const { lesid, uppfaert, minni } = await keyra();
  assert.ok(lesid.includes('vorur:id,nafn'), 'heitin ein');
  assert.ok(!lesid.includes('vorur:id,nafn,mynd'), 'ekki allar myndirnar');
  assert.deepStrictEqual(uppfaert.map((u) => u.id).sort(), [2, 3]);
  assert.ok(uppfaert.every((u) => u.mynd.startsWith('data:image/svg+xml;base64,') && u.mynd !== 'data:image/svg+xml;base64,GAMALT'));
  assert.ok(minni._pricelist66IconsV8);
});

test('bregðist táknalesturinn er ekkert skrifað og reynt aftur síðar', async () => {
  const { uppfaert, minni } = await keyra({ litanlegarVilla: true });
  assert.strictEqual(uppfaert.length, 0);
  assert.strictEqual(minni._pricelist66IconsV8, undefined);
});
