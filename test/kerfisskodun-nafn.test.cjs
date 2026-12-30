'use strict';
// Verk 6d43937e (25.12.2026): sjálfgefinn skoðunarmaður í Kerfisskoðun. Keyrir kóðann úr 553 sjálfum, ekki afrit.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const kodi = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '553-kerfisskodun-app.js'), 'utf8');
const a = kodi.indexOf("const FOLK = ["), b = kodi.indexOf('function setMadur(');
assert.ok(a > 0 && b > a, 'kaflinn um nafnið finnst ekki í 553');
async function nafn(user, valid) {
  const window = { __hubNotandiP: Promise.resolve(user ? { authed: true, user } : { authed: false }) };
  const localStorage = { getItem: () => valid || null };
  const document = { getElementById: () => null };
  const madur = new Function('window', 'localStorage', 'document', 'EMP_KEY', kodi.slice(a, b) + '\nreturn madur;')(window, localStorage, document, 'ks_employee');
  await new Promise((r) => setTimeout(r, 5));
  return madur();
}
test('innskráður starfsmaður fær sitt nafn', async () => assert.strictEqual(await nafn({ nafn: 'Hákon Dæmi', rola: 'Starfsmaður' }), 'Hákon'));
test('nafn sem var valið ræður alltaf', async () => assert.strictEqual(await nafn({ nafn: 'Hákon Dæmi', rola: 'Starfsmaður' }, 'Kiddi'), 'Kiddi'));
test('stjórnandi heldur sjálfgefna nafninu', async () => assert.strictEqual(await nafn({ nafn: 'Agnar Dæmi', rola: 'Admin' }), 'Brynjar'));
test('óinnskráð og starfsmaður utan listans: sjálfgefna nafnið', async () => {
  assert.strictEqual(await nafn(null), 'Brynjar');
  assert.strictEqual(await nafn({ nafn: 'Óþekkt Dæmi', rola: 'Starfsmaður' }), 'Brynjar');
});
test('gamla vistaða „Elías“ er aldrei notað', async () => assert.strictEqual(await nafn({ nafn: 'Hákon Dæmi', rola: 'Starfsmaður' }, 'Elías'), 'Hákon'));
