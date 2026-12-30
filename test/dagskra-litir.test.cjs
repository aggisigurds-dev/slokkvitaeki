/* === PRÓF · LITAÐAR LÍNUR Í DAGSKRÁ (368 / 507 / 535 / 303) — 23.12.2026 ===
 *
 * Keyrsla: node --test test/dagskra-litir.test.cjs
 *
 * Staðfestir að verkspjöld í Dagskrá (.job) beri --jc litalínu eftir tegund verks á hvítu spjaldi í V2 (507),
 * upplýstri rönd í V4 (535), feitletrað heiti efst + tegund/tíma/starfsmann á undirlínu í 368, ramma utan um Dagnótu
 * og 1-smells litahnappa í skráningarglugganum (303) án þess að rjúfa #vd-type[data-original] (dirty-guard #177).
 */
'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const lesa = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

test('1 · 368: jobHtml setur --jc eftir tegund, feitletrar heiti verks efst og sýnir tegund/tíma/starfsmann undir', () => {
  const s = lesa('js/patches/368-thjonustubord5.js');
  assert.match(s, /const st = '--jc:' \+ litur \+ ';border-left-color:' \+ litur;/, '.job ber --jc og border-left-color');
  assert.match(s, /'<b>' \+ esc\(j\.name \|\| 'Ónefnt verk'\)/, 'heiti verks er feitletrað efst');
  assert.match(s, /<small class="jmeta">/, 'undirlína með tegund, tíma og starfsmanni');
  assert.match(s, /placeholder="Dagnóta…"/, 'Dagnótureitur sýnir Dagnóta…');
  assert.match(s, /\.job::before\{[^}]*width:4px;border-radius:4px;background:var\(--jc,/, 'grunn-CSS teiknar 4 px ávala litalínu');
});

test('2 · 507 (Brunahólf V2): hvít verkspjöld með 4 px --jc litalínu, Dagnótu-ramma og sýnilegri litaskýringu', () => {
  const s = lesa('js/patches/507-bord-thema-bh2.js');
  assert.match(s, /\.job,[^{]*\.today \.job\{[^}]*background:#fff;/, '.job er hvítt spjald í V2 (ekki allt blátt)');
  assert.match(s, /\.job::before\{display:block;content:"";position:absolute;left:4px;top:6px;bottom:6px;width:4px;[^}]*background:var\(--jc,#1d4ed8\)\}/, '4 px lituð lína til vinstri í V2');
  assert.match(s, /\.dnota textarea\{[^}]*border:1px solid #dce4ef;border-radius:7px;background:#fff;/, 'Dagnóta hefur hreinan ramma eins og í frumgerð');
  assert.doesNotMatch(s, /\.legend\{display:none\}/, 'litaskýringin er ekki falin í V2');
});

test('3 · 535 (Brunahólf V4): .job::before fær ljóma úr --jc og allar reglur halda V4-hjúpnum', () => {
  const s = lesa('js/patches/535-bord-thema-v4.js');
  assert.match(s, /\.job::before\{box-shadow:0 0 8px var\(--jc,#5b8ff0\)\}/, 'upplýst litalína í V4');
});

test('4 · 303 (Vikudagskrá): skráningargluggi býður 1-smells litahnappa samstillta við #vd-type[data-original]', () => {
  const s = lesa('js/patches/303-vikudagskra.js');
  assert.match(s, /data-vd="pick-type" data-vd-type="/, '1-smells litahnappar í skráningarglugga');
  assert.match(s, /<select id="vd-type" data-original="/, '#vd-type heldur data-original fyrir #177 dirty-guard');
  assert.match(s, /act === 'pick-type'/, 'smellur á litahnapp uppfærir valið');
});
