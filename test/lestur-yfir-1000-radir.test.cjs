// Listar sem mega aldrei klippast við 1000 raðir né verða tómir þegjandi (578 vörur, 585 hreyfingar, 579 afrit tilboða).
//   node --test test/lestur-yfir-1000-radir.test.cjs
//
// AF HVERJU (24.12.2026): fyrirspurnirnar báðu um .limit(2000) og .limit(3000), en PostgREST skilar aldrei fleiri en 1000 röðum
// og segir ekkert frá því. Samtölur og sérverð hefðu orðið röng án villu. Það sem má aldrei bila: (1) röð 1001 og aftar skila sér,
// hver nákvæmlega einu sinni þótt margar raðir beri sama raðlykil, (2) bregðist lesturinn sést villa, ekki tómur listi.
// Gögnin eru TILBÚIN.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const les = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

// Gervi-PostgREST: klippir við 1000 raðir án villu og raðar jafntefli ÓLÍKT frá einu kalli til annars, eins og Postgres má gera.
function gervi(toflur, villur = {}) {
  const koll = [];
  const from = (t) => {
    const b = { rod: [], fra: 0, til: 999, ein: false };
    const q = {
      select: () => q, eq: () => q, or: () => q, not: () => q, in: () => q,
      order: (d, o) => { b.rod.push([d, o && o.ascending === false ? -1 : 1]); return q; },
      limit: (n) => { b.til = b.fra + n - 1; return q; },
      range: (f, u) => { b.fra = f; b.til = u; return q; },
      maybeSingle: () => { b.ein = true; return q; },
      then: (ok, nei) => {
        const nr = koll.filter((k) => k.t === t).length; koll.push({ t, fra: b.fra, til: b.til });
        const v = villur[t];
        if (v && nr >= (v.fraKalli || 0)) return Promise.resolve({ data: null, error: new Error(v.texti) }).then(ok, nei);
        const l = (toflur[t] || []).map((r, i) => [r, nr % 2 ? -i : i]);
        l.sort((x, y) => { for (const [d, a] of b.rod) { if (x[0][d] < y[0][d]) return -a; if (x[0][d] > y[0][d]) return a; } return x[1] - y[1]; });
        const ut = l.map((x) => x[0]).slice(b.fra, Math.min(b.til + 1, b.fra + 1000));
        return Promise.resolve({ data: b.ein ? ut[0] || null : ut, error: null }).then(ok, nei);
      },
    };
    return q;
  };
  return { sb: { from }, koll };
}
// Raunverulegt DB.fetchAll úr js/db.js, ekki eftirherma.
function hlada(skra, sb, extra) {
  const sagt = [];
  const el = () => ({ style: {}, dataset: {}, innerHTML: '', appendChild() {}, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} });
  const w = Object.assign({ console: { log() {}, warn() {} }, setTimeout: () => 0, File, alert: (m) => sagt.push(m), Toast: { show: (m) => sagt.push(m) },
    document: { addEventListener() {}, getElementById: () => null, createElement: el, head: el(), body: el() } }, extra || {});
  w.window = w; w.self = w;
  vm.createContext(w);
  vm.runInContext(les('js/db.js'), w, { filename: 'db.js' });
  w.DB.sb = sb;
  vm.runInContext(les('js/patches/' + skra), w, { filename: skra });
  return { w, sagt, el };
}
const einu = (l) => new Set(l.map((x) => x.id)).size;

const VORUR = Array.from({ length: 1205 }, (_, i) => ({ id: i + 1, nafn: 'Vara', flokkur: 'X', verd_an_vsk: 100, virkt: true }));
const HOPUR = { rekstrarfelag_afslattur: [{ rekstrarfelag: 'Félag X', discount_tier_id: 1 }], discount_tiers: [{ id: 1, tier_name: 'Prófhópur' }] };

test('578: vara í röð 1001 og aftar er á sérverðslistanum, hver vara einu sinni þótt allar heiti það sama', async () => {
  const { w } = hlada('578-rekstrarfelag-serverd.js', gervi(Object.assign({ vorur: VORUR }, HOPUR)).sb);
  const d = await w.RekfServerd.saekja('Félag X', true);
  assert.equal(d.vorur.length, 1205); assert.equal(einu(d.vorur), 1205);
});
test('578: bregðist lestur á vörum eða á öðrum félögum hópsins er sagt frá því, listinn er ekki sýndur tómur', async () => {
  for (const villur of [{ vorur: { texti: 'prófvilla' } }, { vorur: { texti: 'prófvilla', fraKalli: 1 } }, { rekstrarfelag_afslattur: { texti: 'prófvilla', fraKalli: 1 } }]) {
    const { w, el } = hlada('578-rekstrarfelag-serverd.js', gervi(Object.assign({ vorur: VORUR }, HOPUR), villur).sb);
    const slot = el(); await w.RekfServerd.fylla(slot, 'Félag X');
    assert.match(slot.innerHTML, /Næ ekki í sérverðin núna \(prófvilla\).*Reyna aftur/, JSON.stringify(villur));
  }
});

const SOLUR = Array.from({ length: 2300 }, (_, i) => ({ id: i + 1, num: 'P-' + i, customer_id: 7, samtals: 10, status: 'final', paid_at: '2026-01-02', created_at: '2026-01-01T00:00:00Z' }));
const HUS = { fyrirtaeki: [{ id: 7, kennitala: '111111-1119' }] }, BLD = [{ kt: '111111-1119', nafn: 'Hús A' }];

test('585: 2.300 sölur með sama tíma skila sér allar, hver einu sinni, og samtalan er rétt', async () => {
  const { w } = hlada('585-rekstrarfelag-hreyfingar.js', gervi(Object.assign({ solur: SOLUR }, HUS)).sb);
  const d = await w.RekfHreyfingar.saekja('Félag X', BLD, true);
  assert.equal(d.rows.length, 2300); assert.equal(einu(d.rows), 2300);
  assert.equal(w.RekfHreyfingar.reikna(d).sum.greitt, 23000);
});
test('585: bregðist lesturinn (líka á síðu 2) eða vanti tengingu sést villa, aldrei „Engar hreyfingar fundust"', async () => {
  const g = Object.assign({ solur: SOLUR }, HUS);
  for (const sb of [gervi(g, { solur: { texti: 'prófvilla' } }).sb, gervi(g, { solur: { texti: 'prófvilla', fraKalli: 1 } }).sb, gervi(g, { fyrirtaeki: { texti: 'prófvilla' } }).sb, null]) {
    const { w, el } = hlada('585-rekstrarfelag-hreyfingar.js', sb);
    const slot = el(); await w.RekfHreyfingar.fylla(slot, 'Félag X', BLD);
    assert.match(slot.innerHTML, /Næ ekki í hreyfingarnar núna \((prófvilla|engin tenging við gagnagrunn)\).*Reyna aftur/);
    assert.doesNotMatch(slot.innerHTML, /Engar hreyfingar/);
  }
});

const TILB = { id: 'T1', date: '2026-12-01', customer: { nafn: 'Félag X', kennitala: '111111-1119' }, lines: [] };
const geymsla = (upp) => ({ CompanyAttachments: { list: () => [], upload: async (k) => { upp.push(k); return { name: k }; } } });
const BILANIR = { 'kt-leit brást': { customers_base: { texti: 'prófvilla' } }, 'félagalisti brást': { customers_base: { texti: 'prófvilla', fraKalli: 1 } }, 'staðaleit brást': { fyrirtaeki: { texti: 'prófvilla' } } };

test('579: bregðist leitin að rekstrarfélagi fer afritið ekki á rangan stað og notandinn fær að vita það', async () => {
  for (const [heiti, v] of [...Object.entries(BILANIR), ['engin tenging', null]]) {
    const upp = [], { w, sagt } = hlada('579-tilbod-afrit.js', v ? gervi({}, v).sb : null, geymsla(upp));
    await assert.rejects(w.TilbodAfrit.lykill(TILB.customer), /prófvilla|engin tenging/, heiti);
    assert.equal(await w.TilbodAfrit.afrita('slokkvitaeki', TILB, ''), null, heiti + ': vistun tilboðsins stöðvast aldrei');
    assert.deepEqual(upp, [], heiti + ': ekkert afrit á röngum lykli');
    assert.equal(sagt.length, 1); assert.match(sagt[0], /Tilboðið er vistað en afrit af því varð ekki til/);
  }
});
test('579: glugginn segir að lesturinn hafi brugðist, ekki „Ekkert afrit er til"', async () => {
  const synt = [], { w, sagt } = hlada('579-tilbod-afrit.js', gervi({}, BILANIR['kt-leit brást']).sb, geymsla([]));
  w.document.body.appendChild = (e) => synt.push(e.innerHTML);
  await w.TilbodAfrit.listaModal(TILB);
  assert.deepEqual(synt, []); assert.match(sagt[0], /Næ ekki í afritin núna \(prófvilla\)/);
});
test('579: finnist ekkert félag (lesturinn tókst) fer afritið áfram á lykil kennitölunnar', async () => {
  const upp = [], { w, sagt } = hlada('579-tilbod-afrit.js', gervi({}).sb, geymsla(upp));
  assert.ok(await w.TilbodAfrit.afrita('slokkvitaeki', TILB, ''));
  assert.deepEqual(upp, ['tilbod:1111111119']); assert.deepEqual(sagt, []);
});
