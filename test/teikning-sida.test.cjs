// Valin síða PDF-setts (&sida=N á image_url, 374) nær til allra lesara blaðsins — ekki alltaf síða 1 (mál #1466: blaðið
// með táknunum var síða 2 en klippurnar lásu síðu 1).
//   node --test test/teikning-sida.test.cjs
// crops.py-hlutinn þarf python með pymupdf og Pillow; vanti það er honum sleppt.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');

const ROT = path.join(__dirname, '..');
const les = (p) => fs.readFileSync(path.join(ROT, p), 'utf8');
const VERK = path.join(ROT, '.claude/skills/arnold/scripts/bunadargreining/verk');
const PY = process.env.BGR_PY || 'python';
const python = (args) => spawnSync(PY, args, { encoding: 'utf8', env: Object.assign({}, process.env, { PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8' }) });
const HEFUR_PY = python(['-c', 'import pymupdf, PIL']).status === 0;

// pdfSlod úr pappa, keyrður einn og sér
function pdfSlodUr(skra) {
  const src = les(skra).replace(/\r\n/g, '\n');
  const fra = src.indexOf('  const sidaHluti = ');
  const til = src.indexOf('\n  }\n', src.indexOf('  function pdfSlod(h) {', fra)) + 5;
  assert.ok(fra > 0 && til > fra, skra);
  const w = { URL, location: { href: 'https://x.test/' }, Math, parseInt, encodeURIComponent };
  vm.createContext(w);
  vm.runInContext(src.slice(fra, til) + '\nthis.pdfSlod = pdfSlod; this.sidaUr = sidaUr;', w);
  return w;
}
const PDF = 'https://teikningar.example/data/Hus_1.pdf';
const hæð = (sida) => ({ image_url: '/.netlify/functions/teikn-mynd?url=' + encodeURIComponent(PDF) + (sida ? '&sida=' + sida : '') });

for (const skra of ['js/patches/383-teikning-hreinsa-3d.js', 'js/patches/438-teikning-skarpt.js']) {
  test(skra.split('/').pop() + ': PDF-slóð hæðar ber valda síðu og lesarinn opnar hana', () => {
    const W = pdfSlodUr(skra);
    const ein = W.pdfSlod(hæð()), tvo = W.pdfSlod(hæð(2));
    assert.ok(!ein.includes('#'), 'síða 1 er óbreytt slóð');
    assert.equal(tvo, ein + '#sida=2');
    assert.equal(W.sidaUr(ein, { numPages: 3 }), 1);
    assert.equal(W.sidaUr(tvo, { numPages: 3 }), 2);
    assert.equal(W.sidaUr(tvo, { numPages: 1 }), 1, 'aldrei út fyrir skjalið');
    assert.doesNotMatch(les(skra), /getPage\(1\)/);
  });
}

test('crops.py les valda síðu settsins (manifest blod.sida)', { skip: HEFUR_PY ? false : 'python með pymupdf og Pillow vantar' }, () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'bgr-sida-'));
  // síða 1: A4 lóðrétt með 5 orðum · síða 2: A3 lárétt með 80 orðum
  const smida = "import pymupdf,sys\nd=pymupdf.open()\np=d.new_page(width=595,height=842)\n[p.insert_text((50,60+i*20),'EIN') for i in range(5)]\np=d.new_page(width=1191,height=842)\n[p.insert_text((50+(i%10)*60,60+(i//10)*20),'TVO') for i in range(80)]\nd.save(sys.argv[1])";
  assert.equal(python(['-c', smida, path.join(D, 'blad.pdf')]).status, 0);
  const manifest = { haedir: [{ id: 'h1', nafn: '1. hæð', blad: 'blad_s2', merki_a_bordi: 0 }], blod: { blad_s2: { skra: 'blad.pdf', pdf: true, sida: 2 } } };
  fs.writeFileSync(path.join(D, 'manifest.json'), JSON.stringify(manifest));
  const r = python([path.join(VERK, 'crops.py'), D]);
  assert.equal(r.status, 0, r.stderr);
  const m = JSON.parse(fs.readFileSync(path.join(D, 'manifest.json'), 'utf8'));
  assert.equal(m.blod.blad_s2.ord_i_textalagi, 80);
  assert.equal(m.blod.blad_s2.tegund, 'vigur');
  assert.ok(m.haedir[0].frum.b > m.haedir[0].frum.h, 'ramminn er af láréttu síðunni');
  fs.rmSync(D, { recursive: true, force: true });
});
