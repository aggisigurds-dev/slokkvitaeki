'use strict';
// Plaza 27.12.2026: smíði vinnumyndar frysti gluggann í ~31 s á hæð og faldi teikninguna. 2D sést strax, smíðin bíður kyrrðar.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const kodi = fs.readFileSync(path.join(__dirname, '..', 'js/patches/445-teikning-vinnumynd.js'), 'utf8').replace(/\r\n/g, '\n');
const a = kodi.indexOf('  const KYRRT = '), b = kodi.indexOf('  /* ── stýring: hvaða sýn');
function heimur(o) {
  o = o || {}; const hl = {}, smidad = [];
  const w = { nu: 100000, Math, Object, performance: { now: () => w.nu }, window: { addEventListener: (t, f) => { hl[t] = f; } }, SMIDA_TXT: 'smíða',
    V: { smidar: {}, sjalfReynt: {}, villa: {}, myndir: {}, brotin: {}, sokn: {}, lykill: 'k', opnad: 100000, festir: false },
    vmFyrir: (h) => h.vm || null, vmLykill: (v) => v.l, tilbuin: () => true, TB: () => ({ rodKomin: () => 1 }), FP: () => ({ companyId: 1 }), saekja: () => {},
    modalOpid: () => ({ classList: { contains: (c) => c === 'fp-simi' && !!o.simi } }), smida: (h) => { smidad.push(h.id); w.V.smidar[h.id] = true; } };
  vm.createContext(w); vm.runInContext(kodi.slice(a, b).split('  function modalOpid')[0], w); return { w, hl, smidad };
}
test('hæð án myndar: 2D strax og engin smíði meðan unnið er', () => {
  const { w, hl, smidad } = heimur(); assert.equal(w.tryggjaMynd({ id: 'a' }), null); assert.equal(w.V.bida, true); assert.deepEqual(smidad, []);
  w.nu += 80000; hl.pointermove(); w.nu += 80000; w.tryggjaMynd({ id: 'a' }); assert.deepEqual(smidad, []);
  w.nu += 20000; w.tryggjaMynd({ id: 'a' }); assert.deepEqual(smidad, ['a']); w.tryggjaMynd({ id: 'a' }); assert.equal(w.V.bida, true); assert.equal(smidad.length, 1);
});
test('sími smíðar aldrei sjálfkrafa', () => { const { w, smidad } = heimur({ simi: true }); w.nu += 1e6; w.tryggjaMynd({ id: 'a' }); assert.deepEqual(smidad, []); assert.equal(w.V.bida, true); });
test('beðið um Vinnumynd með takkanum: smíðuð strax og stöðutextinn sést', () => {
  const { w, smidad } = heimur(); w.V.bedid = 'a|k'; w.tryggjaMynd({ id: 'a' }); assert.deepEqual(smidad, ['a']); w.tryggjaMynd({ id: 'a' }); assert.equal(w.V.bida, false); assert.equal(w.V.stadaTexti, 'smíða');
});
test('hæð með vistaða mynd opnast á henni, óbreytt', () => { const { w } = heimur(), m = {}; w.V.myndir.v1 = m; assert.equal(w.tryggjaMynd({ id: 'a', vm: { l: 'v1', lykill: 'k', url: 'x' } }), m); assert.equal(w.V.bida, false); });
