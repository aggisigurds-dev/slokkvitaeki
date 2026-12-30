// Skjalasnið á sjálfstæðum síðum (js/skjalasnid-hlada.js) — 30.12.2026.
// Þjónustugáttin, rýmingaráætlun, brunaáætlun og hreyfingaryfirlit eru síður utan appsins: þær sækja sniðið (602 + 604) þegar skjal
// er prentað í fyrsta sinn. Keyrsla: node --test test/skjalasnid-hlada.test.cjs
//
// Það sem prófin verja:
//   1. Skrárnar eru sóttar í réttri röð (602 á undan 604) með útgáfumerki úr /build.json, svo síðan fær nýjar skrár eftir hverja birtingu.
//   2. Bregðist eitthvað (skrifta finnst ekki, sniðið óvirkt, of löng bið) er svarið null: síðan prentar þá gamla útlitið. Prentun stoppar aldrei.
//   3. Sótt er einu sinni; eftir bilun má reyna aftur.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SKRA = path.join(__dirname, '..', 'js', 'skjalasnid-hlada.js');
const kodi = () => fs.readFileSync(SKRA, 'utf8');

// Gervisíða: skriftur „hlaðast" í næsta tifi. o.bila = slóðarbútur sem bregst; o.snid = hvað 604 skilur eftir á window; o.hangir = skrifta sem svarar aldrei.
function sida(o) {
  o = o || {};
  const sott = [], fetchKoll = [], timar = [];
  const w = { console: { warn() {}, log() {} }, Promise, encodeURIComponent, String,
    setTimeout: (f, ms) => { timar.push({ f, ms }); return timar.length; }, clearTimeout() {},
    fetch: async (u, st) => { fetchKoll.push({ u, st }); if (o.buildBilar) throw new Error('net'); return { ok: !o.build404, json: async () => (o.build === undefined ? { commit: 'abc1234', time: '2026-12-30 19:06' } : o.build) }; },
    document: { head: { appendChild(s) { sott.push(s.src);
      if (o.hangir && s.src.includes(o.hangir)) return;
      Promise.resolve().then(() => { if (o.bila && s.src.includes(o.bila)) return s.onerror && s.onerror(new Error('404'));
        if (s.src.includes('604-skjalasnid')) w.Skjalasnid = o.snid === undefined ? { virkt: () => true, heiti: 'snid' } : o.snid;
        s.onload && s.onload(); }); } }, createElement: () => ({}) } };
  w.window = w; vm.createContext(w); vm.runInContext(kodi(), w, { filename: 'skjalasnid-hlada.js' });
  return { w, sott, fetchKoll, timar };
}

test('sækir 602 og svo 604 með útgáfumerki birtingarinnar og skilar sniðinu', async () => {
  const s = sida(), S = await s.w.SkjalasnidHlada();
  assert.strictEqual(S.heiti, 'snid');
  assert.deepStrictEqual(s.sott, ['/js/patches/602-brunavarnasamningur.js?v=abc1234', '/js/patches/604-skjalasnid.js?v=abc1234'], '602 ber útlitið og PDF-teiknarann, 604 les það við hleðslu');
  assert.strictEqual(s.fetchKoll.length, 1); assert.strictEqual(s.fetchKoll[0].u, '/build.json'); assert.strictEqual(s.fetchKoll[0].st.cache, 'no-store');
});

test('sótt er einu sinni: annað kall bíður sama svars og kall eftir hleðslu svarar strax', async () => {
  const s = sida(), [a, b] = await Promise.all([s.w.SkjalasnidHlada(), s.w.SkjalasnidHlada()]);
  assert.strictEqual(a, b); assert.strictEqual(s.sott.length, 2);
  assert.strictEqual(await s.w.SkjalasnidHlada(), a); assert.strictEqual(s.sott.length, 2); assert.strictEqual(s.fetchKoll.length, 1);
});

test('sniðið þegar hlaðið á síðunni (appið sjálft): ekkert sótt', async () => {
  const s = sida(); s.w.Skjalasnid = { virkt: () => true, heiti: 'fyrir' };
  assert.strictEqual((await s.w.SkjalasnidHlada()).heiti, 'fyrir'); assert.strictEqual(s.sott.length, 0); assert.strictEqual(s.fetchKoll.length, 0);
});

test('build.json næst ekki: skrárnar eru samt sóttar (merkið fellur á dagsetningu dagsins er ekki hægt, svo fast varamerki)', async () => {
  for (const o of [{ buildBilar: true }, { build404: true }, { build: {} }, { build: null }]) {
    const s = sida(o), S = await s.w.SkjalasnidHlada();
    assert.ok(S, JSON.stringify(o)); assert.deepStrictEqual(s.sott, ['/js/patches/602-brunavarnasamningur.js?v=x', '/js/patches/604-skjalasnid.js?v=x']);
  }
});

test('bilun skilar null (síðan prentar gamla útlitið) og næsta kall reynir aftur', async () => {
  const a = sida({ bila: '602-' }); assert.strictEqual(await a.w.SkjalasnidHlada(), null); assert.strictEqual(a.sott.length, 1, '604 er ekki sótt án 602');
  assert.strictEqual(await a.w.SkjalasnidHlada(), null); assert.strictEqual(a.sott.length, 2, 'reynt aftur eftir bilun');
  const b = sida({ bila: '604-' }); assert.strictEqual(await b.w.SkjalasnidHlada(), null);
  // sniðið hlóðst en er óvirkt (neyðarrofi eða 602 vantar): null, ekki hálft snið
  for (const snid of [null, {}, { virkt: () => false }, { virkt: () => { throw new Error('x'); } }]) assert.strictEqual(await sida({ snid }).w.SkjalasnidHlada(), null);
});

test('skrifta sem svarar aldrei stöðvar ekki prentun: eftir tímamörkin er svarið null', async () => {
  const s = sida({ hangir: '602-' }), lof = s.w.SkjalasnidHlada();
  await new Promise(r => setImmediate(r));
  const t = s.timar.find(x => x.ms >= 5000 && x.ms <= 15000); assert.ok(t, 'tímamörk vantar: ' + JSON.stringify(s.timar.map(x => x.ms)));
  t.f(); assert.strictEqual(await lof, null);
});

test('rót má gefa (síða á öðru léni) og skráin er sjálfstæð: engin háð öðrum skriftum appsins', async () => {
  const s = sida(); await s.w.SkjalasnidHlada({ rot: 'https://example.is' });
  assert.deepStrictEqual(s.sott, ['https://example.is/js/patches/602-brunavarnasamningur.js?v=abc1234', 'https://example.is/js/patches/604-skjalasnid.js?v=abc1234']);
  assert.strictEqual(s.fetchKoll[0].u, 'https://example.is/build.json');
  assert.ok(!/\b(DB|App|AppSettings|Companies)\./.test(kodi()), 'skráin má ekki treysta á appið');
});
