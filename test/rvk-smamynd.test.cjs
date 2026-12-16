// Próf: útrunnar smámyndaslóðir úr skjalasafni Reykjavíkur (verkefni 497f67dd).
//   node --test test/rvk-smamynd.test.cjs
// FotoWeb-cache-slóð deyr á 1–2 dögum. Hún má hvorki fara í <img> né geymast: smámyndin er sótt eftir varanlega
// infoUrl um teikn-mynd. Bæði þjónninn (teikn-listi, hus-upplysingar) og vafrinn (eldri geymd svör) fylgja því.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const S = require('../netlify/functions/_rvk-smamynd.cjs');
const les = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

const INFO = 'https://skjalasafn.reykjavik.is/fotoweb/archives/5000-X/Y/BN000001.pdf.info';
const CACHE = 'https://skjalasafn.reykjavik.is/fotoweb/cache/v2/a/B/Y/BN000001.pdf.lykill.jpg';
const P400 = '/.netlify/functions/teikn-mynd?staerd=400&url=' + encodeURIComponent(INFO);
const P2400 = '/.netlify/functions/teikn-mynd?staerd=2400&url=' + encodeURIComponent(INFO);

// Fallið eins og það keyrir í vafranum (skilgreint í 374).
function vafri() {
  const m = /window\.RvkSmamynd = function \(d\) \{[\s\S]*?\n  \};\n/.exec(les('js/patches/374-teikning-saekja.js'));
  assert.ok(m, '374 skilgreinir RvkSmamynd');
  const c = { window: {}, URL, MYND: '/.netlify/functions/teikn-mynd' };
  vm.runInNewContext(m[0], c);
  return c.window.RvkSmamynd;
}

test('þjónn og vafri: cache-slóð verður teikn-mynd eftir infoUrl; inntakið óbreytt', () => {
  for (const f of [S.blad, vafri()]) {
    const d = { infoUrl: INFO, thumb: CACHE, stor: CACHE, lysing: 'Grunnmynd' };
    const u = f(d);
    assert.strictEqual(u.thumb, P400);
    assert.strictEqual(u.stor, P2400);
    assert.strictEqual(u.lysing, 'Grunnmynd');
    assert.strictEqual(d.thumb, CACHE);
  }
});

test('aðrar slóðir standa; án varanlegs tengils er cache-slóðin aldrei notuð', () => {
  for (const f of [S.blad, vafri()]) {
    const onnur = { infoUrl: 'https://kort.example/x.pdf', thumb: 'data:image/jpeg;base64,AA', stor: null };
    assert.strictEqual(f(onnur), onnur);
    const an = f({ infoUrl: 'https://annad.example/x', thumb: CACHE });
    assert.strictEqual(an.thumb, null);
  }
});

test('hæð í teikning_bord: infoUrl lesið úr image_url (teikn-mynd?url=…)', () => {
  const h = { image_url: '/.netlify/functions/teikn-mynd?url=' + encodeURIComponent(INFO), thumb: CACHE, stor: CACHE };
  const u = vafri()(h);
  assert.strictEqual(u.thumb, P400);
  assert.strictEqual(u.stor, P2400);
  assert.strictEqual(vafri()({ image_url: 'https://geymsla.example/mynd.jpg', thumb: CACHE }).thumb, null);
});

test('þjónn: svar og JSON-texti Kjarna eru hreinsuð; annað fer óbreytt í gegn', () => {
  const svar = { fjoldi: 1, results: [{ infoUrl: INFO, thumb: CACHE, stor: CACHE }] };
  assert.doesNotMatch(JSON.stringify(S.svar(svar)), /fotoweb\/cache/);
  assert.doesNotMatch(S.texti(JSON.stringify(svar)), /fotoweb\/cache/);
  const hreint = '{"results":[{"landnr":1}]}';
  assert.strictEqual(S.texti(hreint), hreint);
  assert.strictEqual(S.texti('ekki json /fotoweb/cache/'), 'ekki json /fotoweb/cache/');
  assert.strictEqual(S.svar(null), null);
});

test('föllin og myndastaðirnir nota hreinsunina', () => {
  assert.match(les('netlify/functions/teikn-listi.js'), /new Response\(Smamynd\.texti\(txt\)/);
  assert.match(les('netlify/functions/hus-upplysingar.js'), /Smamynd\.svar\(geymt\)/);
  assert.match(les('netlify/functions/hus-upplysingar.js'), /Smamynd\.svar\(await husUpplysingar\(/);
  for (const f of ['384-teikninga-forskodun', '451-greining-fasteignar', '456-teikning-forskodun']) assert.match(les('js/patches/' + f + '.js'), /window\.RvkSmamynd\(/, f);
});
