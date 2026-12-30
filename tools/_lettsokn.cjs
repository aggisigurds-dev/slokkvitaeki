'use strict';
/* _lettsokn — verðir sem spyrja lifandi grunninn margra spurninga fara í gegnum þetta (24.12.2026).
 *
 * Tilefni: audit-pagination taldi hverja töflu og sýn sem kóðinn nefnir (151 stk.) nákvæmlega og ALLAR Í EINU, í hverri
 * keyrslu, og audit-daudar-siur reiknaði 140 töflur og sýnir til að lesa heiti dálka. Grunnurinn datt niður undan of mörgum
 * fyrirspurnum. Vörður á ekki að valda því sem hann ver gegn.
 *
 *   samhlida(listi, fall)   mest 3 fyrirspurnir í gangi í einu
 *   geymsla(nafn)           niðurstöður geymdar í sólarhring í möppu vélarinnar fyrir tímabundnar skrár, ALDREI í git.
 *                           Aðeins töflu- og dálkaheiti og fjöldi, engin gögn. `--ferskt` eða VERDIR_FERSKT=1 sniðgengur hana.
 */
const fs = require('fs'), os = require('os'), path = require('path');
const MEST = 3, GILDIR_MS = 24 * 3600 * 1000;

async function samhlida(listi, fall, mest = MEST) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(mest, listi.length) }, async () => { while (i < listi.length) await fall(listi[i++]); }));
}

// gildir: sólarhringur nema gögnin breytist ekki eftir á (commit-saga í audit-cache-bump).
function geymsla(nafn, gildir = GILDIR_MS) {
  const mappa = process.env.VERDIR_SKYNDI || path.join(os.tmpdir(), 'slokkvitaeki-verdir');
  const skra = path.join(mappa, nafn + '.json');
  const ferskt = process.argv.includes('--ferskt') || process.env.VERDIR_FERSKT === '1';
  let g = {};
  if (!ferskt) try { g = JSON.parse(fs.readFileSync(skra, 'utf8')) || {}; } catch (_) { g = {}; }
  return {
    lesa(k) { const f = g[k]; const aldur = f ? Date.now() - f.t : -1; return aldur >= 0 && aldur < gildir ? f.v : undefined; },
    setja(k, v) { g[k] = { t: Date.now(), v }; },
    // Mistakist skrifin er næsta keyrsla bara hægari; það má aldrei fella vörð.
    vista() { try { fs.mkdirSync(mappa, { recursive: true }); const b = skra + '.' + process.pid; fs.writeFileSync(b, JSON.stringify(g)); fs.renameSync(b, skra); } catch (_) {} },
  };
}
module.exports = { samhlida, geymsla, MEST, GILDIR_MS };
