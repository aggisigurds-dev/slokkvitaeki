// Próf: byrjunarstærð Brunahólfs-síðna í ramma appsins (333) — verkefni c2312e3a, Agnar 16.12.2026: „Já, 70 %".
//   node --test test/sidustaerd-brunaholf.test.cjs
//
// Mælt í símahermi fyrir breytingu: óstillt Brunahólfs-síða sýndist í 40–42 % (letur ≈ 5 dp) þegar hún opnaðist inni í
// appinu. Prófið keyrir staerd() úr 333 með raunverulega síðulistanum úr 261: á síma (króm ≥ 1,2) byrjar óstillt
// Brunahólfs-síða í 70 %, vistuð stærð ræður áfram, og tölva, snertisíður og aðrar síður eru óbreyttar.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const les = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const S333 = les('js/patches/333-app-page-zoom.js');
const S261 = les('js/patches/261-app-profiles.js');

const PAGES = (() => {
  const m = /var PAGES = (\[[\s\S]*?\n  \]);\n/.exec(S261);
  assert.ok(m, 'PAGES fannst ekki í 261');
  return vm.runInNewContext('(' + m[1] + ')');
})();

// staerd() og föstin sem hún notar, tekin ÚR 333 og keyrð — ekki afrit.
function hlada({ krom = 2.38, vistad = {}, golf = 0.3 } = {}) {
  const grab = (re, nafn) => { const m = re.exec(S333); assert.ok(m, nafn + ' fannst ekki í 333'); return m[0]; };
  const valfrjalst = (re) => { const m = re.exec(S333); return m ? m[0] : ''; };
  const hlutir = [
    grab(/const LAEST = [^\n]+\n/, 'LAEST'),
    grab(/const GRUNNUR = [^\n]+\n/, 'GRUNNUR'),
    grab(/const BYRJUN = \{[\s\S]*?\n  \};\n/, 'BYRJUN'),
    grab(/const BYRJUN_APP = [^\n]+\n/, 'BYRJUN_APP'),
    valfrjalst(/const BYRJUN_BH = [^\n]+\n/),
    valfrjalst(/function erBrunaholfsRammi\(k\) \{[\s\S]*?\n  \}\n/),
    grab(/function staerd\(k, erGluggi, viewId\) \{[\s\S]*?\n  \}\n/, 'staerd'),
  ].join('\n');
  const AppProfiles = { pageByKey: (k) => PAGES.find((p) => p.k === k) || null };
  const ctx = {
    AppProfiles, window: { AppProfiles }, document: { body: { getAttribute: () => null } },
    r2: (n) => Math.round(n * 100) / 100,
    C: () => krom,
    flokkur: () => (krom > 1 ? 'simi' : 'tolva'),
    stillingar: () => ({ simi: vistad, tolva: {} }),
    klemma: (s) => Math.max(golf, Math.min(1.6, +s)),
    gamla: () => 1,
  };
  vm.runInNewContext('var prufaS = null, lifandi = null;\n' + hlutir + '\nthis.staerd = staerd;', ctx);
  return ctx.staerd;
}

const BH = PAGES.filter((p) => /^https:\/\/brunaholf\.netlify\.app\//.test(p.url || '') && !p.touch);

test('óstillt Brunahólfs-síða í ramma appsins byrjar í 70 % á síma (980 px í tölvuútgáfu og 390 px sími)', () => {
  assert.ok(BH.length >= 20, 'Brunahólfs-síðurnar fundust ekki í síðulistanum');
  for (const krom of [2.38, 2.51]) {          // S26: 980/412 · 390 px sími: 980/390
    const staerd = hlada({ krom });
    for (const p of BH) {
      const r = staerd('f:' + p.k, false);
      assert.equal(r.s, 0.7, p.k + ' @ króm ' + krom + ' → ' + r.s + ' (' + r.uppruni + ')');
      assert.equal(r.uppruni, 'byrjun', p.k);
    }
  }
});

test('vistuð stærð ræður áfram', () => {
  const staerd = hlada({ vistad: { 'f:br-dagurinn': { s: 0.55 }, 'f:br-krofuyfirlit': { s: 0.95 } } });
  assert.deepEqual({ ...staerd('f:br-dagurinn', false) }, { s: 0.55, uppruni: 'vistad' });
  assert.deepEqual({ ...staerd('f:br-krofuyfirlit', false) }, { s: 0.95, uppruni: 'vistad' });
  assert.equal(staerd('f:br-skyrslustod', false).s, 0.7, 'aðrar óstilltar síður fá byrjunarstærðina');
});

test('tölva og sími án krómskala eru óbreytt (70 % minnkaði þau)', () => {
  const staerd = hlada({ krom: 1 });
  for (const p of BH) assert.equal(staerd('f:' + p.k, false).s, 1, p.k);
});

test('snertisíður og síður sem eru ekki Brunahólf fá enga nýja byrjunarstærð', () => {
  const staerd = hlada({ krom: 2.38 });
  const adrar = PAGES.filter((p) => p.url && !BH.includes(p));
  for (const k of ['br-jarvis', 'turbopaint', 'br-thjonustugatt', 'brunaaaetlun']) assert.ok(adrar.some((p) => p.k === k), k + ' á að vera í samanburðinum');
  for (const p of adrar) assert.equal(staerd('f:' + p.k, false).uppruni, 'gamalt', p.k);
  assert.equal(staerd('f:oskrad', false).uppruni, 'gamalt', 'óþekktur lykill');
});

test('útgáfumerki 333 hækkað (annars situr gamla útgáfan í skyndiminni)', () => {
  // 17.12.2026: merkið hækkaði með „Breyta sölu" í app-ramma (_se-dlg bættist við yfirlögin) — dugar að það sé frá 16.12. eða síðar.
  const m = /js\/patches\/333-app-page-zoom\.js\?v=(\d{8})/.exec(les('index.html'));
  assert.ok(m && m[1] >= '20261216', '333 ber gamalt útgáfumerki');
});
