// Rekstrarfélög (175) og Staða-yfirlitið (185) sýna SÖMU tækjatölu og Ársskoðun (16.12.2026, K3).
// Keyrsla: node --test test/rekstrarfelog-taekjatala.test.cjs
//
// Regla Ársskoðunar (153): handvirk yfirskrift ræður, annars tækin á prófílnum — ekki skýrslutalan. Gervigögn.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const les = (f) => fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', f), 'utf8').replace(/\r\n/g, '\n');
function blokk(s, fra, til) { const i = s.indexOf(fra), j = s.indexOf(til, i); assert.ok(i >= 0 && j > i, 'fann ekki ' + fra); return s.slice(i, j); }

function hermir(blob = {}) {
  const win = { AppSettings: { path: () => blob }, CanonStadur: { rowOf: () => ({ taeki_count: 9 }), countOf: () => 9, nextDateOf: () => '2027-03-01' } };
  win.window = win;
  const ctx = { window: win, AppSettings: win.AppSettings, CanonStadur: win.CanonStadur, _blank: () => ({ units: 0, next: null }) };
  vm.createContext(ctx);
  vm.runInContext(blokk(les('175-rekstrarfelog.js'), '  function arsTaekiTala(', '  function _todayStr(') + ';this.bld=bldEquipSt;', ctx);
  vm.runInContext(blokk(les('185-inservice-yfirlit.js'), '  function coEquipSt(', '  // 2026-09-17: þögnin er RÉTT') + ';this.co=coEquipSt;', ctx);
  return ctx;
}
// skýrslan segir 9, prófíllinn 4
const equip = (profil, rollupOk = true) => ({ match: () => null, wsOf: () => null, factOf: () => ({ total_devices: 9 }), canonOf: () => ({ taeki_count: 9 }),
  grpOf: () => profil == null ? null : { units: profil }, rollupOk });

test('talan er tölan á prófílnum, ekki skýrslutalan — í báðum sýnum; mánuðurinn stendur', () => {
  const H = hermir();
  for (const st of [H.bld(equip(4), { nafn: 'Prufa' }, { id: 7 }), H.co(equip(4), { id: 7, nafn: 'Prufa' })]) {
    assert.strictEqual(st.units, 4);
    assert.strictEqual(st.next, '2027-03-01');
  }
});

test('tómur prófíll er 0 eins og á Ársskoðun', () => {
  const H = hermir();
  assert.strictEqual(H.bld(equip(null), { nafn: 'Prufa' }, { id: 7 }).units, 0);
  assert.strictEqual(H.co(equip(null), { id: 7, nafn: 'Prufa' }).units, 0);
});

test('handvirk yfirskrift ræður; án hennar telur blobbið ekkert', () => {
  const H = hermir({ 7: { equipment_manual: true, equipment: { duft6_12: 2, co2_5: 1 } }, 8: { equipment: { duft6_12: 30 } } });
  assert.strictEqual(H.bld(equip(4), { nafn: 'Prufa' }, { id: 7 }).units, 3);
  assert.strictEqual(H.co(equip(4), { id: 8, nafn: 'Prufa' }).units, 4);
});

test('talningin hlóðst ekki → fyrra gisk stendur (aldrei falsað 0)', () => {
  const H = hermir();
  assert.strictEqual(H.bld(equip(null, false), { nafn: 'Prufa' }, { id: 7 }).units, 9);
  assert.strictEqual(H.co(equip(null, false), { id: 7, nafn: 'Prufa' }).units, 9);
});
