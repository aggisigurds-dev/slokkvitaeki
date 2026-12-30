// Stöðulína reyklúga á brunakerfisskýrslunni (mál #1249): blaðið (273), PDF-ið og vistunin úr aflæsta blaðinu (274).
//   node --test test/brunakerfi-reyklosun.test.cjs
// Patchinn er keyrður í vm með gervi-DOM og gervi-jsPDF. Engin tenging, öll gögn tilbúin.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROT = path.join(__dirname, '..');
const les = (p) => fs.readFileSync(path.join(ROT, p), 'utf8');

function vafri() {
  const noop = () => {};
  const el = () => ({ id: '', textContent: '', innerHTML: '', style: {}, dataset: {}, classList: { add: noop, remove: noop, toggle: noop }, appendChild: noop, addEventListener: noop, setAttribute: noop, querySelector: () => el(), querySelectorAll: () => [], remove: noop });
  const textar = [];
  function jsPDF() {
    const d = {};
    ['setFont', 'setFontSize', 'setTextColor', 'setDrawColor', 'setLineWidth', 'setFillColor', 'rect', 'line', 'addImage', 'addPage', 'setPage'].forEach((m) => { d[m] = noop; });
    d.text = (s) => { (Array.isArray(s) ? s : [s]).forEach((x) => textar.push(String(x))); };
    d.splitTextToSize = (s) => [String(s)];
    d.getNumberOfPages = () => 1;
    d.output = () => 'blob';
    return d;
  }
  const document = { readyState: 'complete', addEventListener: noop, getElementById: () => null, createElement: el, head: el(), body: el() };
  const w = { document, console: { log: noop, warn: noop }, setTimeout: () => 0, clearTimeout: noop, addEventListener: noop, fetch: () => Promise.reject(new Error('ekkert net')), jspdf: { jsPDF } };
  w.window = w;
  vm.createContext(w);
  vm.runInContext(les('js/patches/273-brunakerfi-skyrsla.js'), w, { filename: '273.js' });
  return { B: w.BrunakerfiSkyrsla, textar };
}

const CO = { id: 1, nafn: 'Próf ehf', heimilisfang: 'Prófgata 1' };
const rod = (reyklosun) => ({ id: 7, status: 'draft', data: { meta: { nr: '1', dags: '2026-12-16', stadur: 'Hafnarfjörður', madur: 'Prófari' }, customer: { nafn: 'Próf ehf' }, bunadur: [], hljod: [], stod: { gerd: 'Rása', checks: [] }, raf: {}, aths: [], abend: '', samantekt: '', verd: { linur: [] }, ...(reyklosun === undefined ? {} : { reyklosun }) } });
const hak = (html, v) => new RegExp('<td class="_num" data-rv="' + v + '"[^>]*><span[^>]*>x</span></td>').test(html);

test('blaðið: línan sést með hakinu á völdu stöðunni', () => {
  const { B } = vafri();
  for (const v of ['ok', 'fail', 'na']) {
    const h = B.renderSheet(CO, rod(v));
    assert.match(h, /REYKLÚGUR \/ REYKLOSUN/);
    assert.match(h, /Í LAGI<\/th>[\s\S]*Í ÓLAGI<\/th>[\s\S]*Á EKKI VIÐ<\/th>/);
    for (const o of ['ok', 'fail', 'na']) assert.equal(hak(h, o), o === v, v + ' → ' + o);
  }
});

test('blaðið (274): óvalin lína sést auð svo hægt sé að haka — eldri skýrsla án reitsins líka', () => {
  const { B } = vafri();
  const h = B.renderSheet(CO, rod(undefined));
  assert.match(h, /data-rv="na"/);
  for (const o of ['ok', 'fail', 'na']) assert.equal(hak(h, o), false);
});

test('PDF: valin staða prentast, óvalin eða eldri skýrsla prentar enga línu', async () => {
  const a = vafri();
  await a.B.pdfBlob(CO, rod('na'));
  const i = a.textar.indexOf('REYKLÚGUR / REYKLOSUN');
  assert.ok(i >= 0, 'haus línunnar');
  assert.deepEqual(a.textar.slice(i, i + 4), ['REYKLÚGUR / REYKLOSUN', 'Í LAGI', 'Í ÓLAGI', 'Á EKKI VIÐ']);
  assert.deepEqual(a.textar.slice(i + 4, i + 8), ['Staða', '', '', 'x']);
  for (const tomt of ['', undefined]) {
    const b = vafri();
    await b.B.pdfBlob(CO, rod(tomt));
    assert.ok(b.textar.length > 20, 'PDF-ið teiknaðist');
    assert.ok(!b.textar.includes('REYKLÚGUR / REYKLOSUN'));
  }
});

test('274: hak á aflæstu blaði vistast (lykillinn reyklosun fer með í skriftina)', () => {
  const p274 = les('js/patches/274-brunakerfi-fyrirtaeki.js');
  assert.match(p274, /if \(br\.reyklosun\) d\.reyklosun = rep\.data\.reyklosun \|\| '';/);
  assert.match(p274, /merkjaLykil\('reyklosun'\); vistaBladSidar\(repNow\)/);
});
