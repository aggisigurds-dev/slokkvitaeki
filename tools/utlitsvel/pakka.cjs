#!/usr/bin/env node
// Útlitsvél · pakka.cjs — býr til vafraútgáfu kjarnans: js/utlitsvel/kjarni.js.
//
//   node tools/utlitsvel/pakka.cjs            skrifar skrána
//   node tools/utlitsvel/pakka.cjs --athuga   fellur (exit 1) ef skráin í repóinu er ekki eins og nýsmíðuð
//
// AF HVERJU: tools/ er ekki birt á vefnum (mælt 10.12.2026: 404), en Útlitsvinnustofan í vafranum á að reikna
// breytingalistann með NÁKVÆMLEGA sama kóða og lotan (bera-saman.cjs) — annars segja síðan og lotan sitt hvora söguna.
// Því er vafraskráin SMÍÐUÐ úr tólunum, ekki handskrifuð, og test/utlitsvel.test.cjs fellur ef hún rekur frá þeim.
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const HER = __dirname;
const UT = path.join(HER, '..', '..', 'js', 'utlitsvel', 'kjarni.js');
const SKRAR = ['_uv.cjs', 'smida.cjs', 'bera-saman.cjs'];

function smida() {
  const hlutar = SKRAR.map((n) => {
    const frum = fs.readFileSync(path.join(HER, n), 'utf8').replace(/^#!.*\n/, '').replace(/\r\n/g, '\n');
    return "M['" + n + "'] = function (module, exports, require) {\n" + frum + '\n};';
  });
  return [
    '/* === ÚTLITSVÉL · kjarni.js — SMÍÐAÐ af tools/utlitsvel/pakka.cjs. EKKI breyta hér: breyttu tólunum og keyrðu pakka.cjs. ===',
    ' * Inniheldur _uv.cjs, smida.cjs og bera-saman.cjs óbreytt, svo vafrinn og lotan reikni sama breytingalistann. */',
    '(function () {',
    "'use strict';",
    'var M = {}, C = {};',
    "function req(n) { n = String(n).replace(/^\\.\\//, ''); if (!M[n]) return {}; if (!C[n]) { C[n] = { exports: {} }; M[n](C[n], C[n].exports, req); } return C[n].exports; }",
    hlutar.join('\n'),
    "var U = req('_uv.cjs'), S = req('smida.cjs'), B = req('bera-saman.cjs');",
    'window.UVKjarni = { U: U, smida: S.smida, beraHtml: B.beraHtml, beraFanga: B.beraFanga, linurHtml: B.linurHtml };',
    '})();',
    ''
  ].join('\n');
}

if (require.main === module) {
  const nytt = smida();
  if (process.argv.includes('--athuga')) {
    const gamalt = fs.existsSync(UT) ? fs.readFileSync(UT, 'utf8').replace(/\r\n/g, '\n') : '';
    if (gamalt !== nytt) { console.error('❌ js/utlitsvel/kjarni.js er ekki í takt við tools/utlitsvel/. Keyrðu: node tools/utlitsvel/pakka.cjs'); process.exit(1); }
    console.log('✅ kjarni.js í takt við tólin');
  } else {
    fs.mkdirSync(path.dirname(UT), { recursive: true });
    fs.writeFileSync(UT, nytt);
    console.log('Skrifað: js/utlitsvel/kjarni.js (' + Math.round(nytt.length / 1024) + ' kB)');
  }
}
module.exports = { smida, UT };
