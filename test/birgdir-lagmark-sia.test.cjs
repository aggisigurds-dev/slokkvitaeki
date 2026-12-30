// Próf: lág birgðastaða í bjöllunni (48) og á Stjórnstöð (61) — verk 41cdc078, 30.12.2026.
//   node --test test/birgdir-lagmark-sia.test.cjs
//
// PostgREST ber ekki saman tvo dálka í síu: `.filter('magn','lt','lagmark')` ber magn saman við STRENGINN 'lagmark' og
// svarar 400 / 22P02. Mælt gegn lifandi grunni 30.12.2026:
//   400  birgdir?select=id,nafn,magn,lagmark&magn=lt.lagmark   → invalid input syntax for type numeric: "lagmark"
//   200  birgdir?select=id,nafn,flokkur,magn,lagmark,eining&limit=500                    (bjallan, 17 raðir)
//   200  birgdir?select=id,nafn,flokkur,magn,lagmark&order=id.asc&offset=0&limit=1000    (Stjórnstöðin, 17 raðir)
// Villan var í 61 (löguð 10.09.2026, 601dacd3) og 48 (löguð 12.05.2026, 9d36a996): raðirnar eru sóttar og síaðar í kóða.
// Prófið keyrir load() BEGGJA skráa óbreytt (ásamt DB.fetchAll úr js/db.js) á gervi-PostgREST sem smíðar sömu slóð og
// supabase-js og hafnar eins og sá raunverulegi. Ekkert fer á netið.
//
// EIN REGLA um lága birgðastöðu (30.12.2026): erLagt á Birgðasíðunni (36) er fyrirmyndin — við eða undir lágmarki; ótalið
// (magn tómt), ekkert lágmark og „Nýjar vörur" teljast ekki. Bjallan og Stjórnstöðin bera sitt afrit af reglunni og
// prófið fellur víki eitthvert þeirra þriggja frá hinum.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { greina } = require('./_fake-postgrest.cjs');

const ROT = path.join(__dirname, '..');
const les = (f) => fs.readFileSync(path.join(ROT, f), 'utf8');
const K_DB = les('js/db.js'), K48 = les('js/patches/48-notifications.js'), K61 = les('js/patches/61-command-center.js');
const K36 = les('js/patches/36-stock-management.js');

// Dálkar birgdir eins og þeir eru í grunninum (information_schema.columns, lesið 30.12.2026) og hverjir eru tölulegir.
const DALKAR = { birgdir: ['id', 'nafn', 'flokkur', 'eining', 'magn', 'lagmark', 'verd_an_vsk', 'birgi', 'notes', 'created_at'] };
const TOLULEGIR = { birgdir: ['id', 'magn', 'lagmark', 'verd_an_vsk'] };
const TALA = /^-?\d+(\.\d+)?$/;
const afrit = (x) => JSON.parse(JSON.stringify(x));

// Gervi-PostgREST með sama fyrirspurnarstíl og supabase-js. Hver kall er skráð í `kall` með slóðinni sem hefði farið út.
// Kastar aldrei: villa kemur sem { data: null, error } eins og hjá supabase-js. `bilun(tafla)` hermir eftir sambandsleysi.
// Svarið ber AÐEINS dálkana í select (eins og raunverulegt PostgREST): regla sem les dálk sem var ekki sóttur fær undefined.
function gerviGrunnur(toflur, o = {}) {
  const kall = [];
  function svara(tafla, lidir, val) {
    const k = { tafla, qs: tafla + (lidir.length ? '?' + lidir.join('&') : ''), status: 200 };
    kall.push(k);
    if (o.bilun && o.bilun(tafla)) { k.status = 0; return { data: null, count: null, status: 0, error: { message: 'TypeError: Failed to fetch' } }; }
    const radir = toflur[tafla];
    if (!radir) return { data: val.head ? null : [], count: val.count ? 0 : null, status: 200, error: null };
    for (const l of lidir) {
      const m = l.match(/^(\w+)=(?:not\.)?(eq|neq|gt|gte|lt|lte)\.(.*)$/);
      if (m && (TOLULEGIR[tafla] || []).includes(m[1]) && !TALA.test(m[3])) {
        k.status = 400;
        return { data: null, count: null, status: 400, error: { code: '22P02', details: null, hint: null, message: 'invalid input syntax for type numeric: "' + m[3] + '"' } };
      }
    }
    const offset = Number((lidir.find((l) => l.startsWith('offset=')) || 'offset=0').slice(7));
    const g = greina(tafla + '?' + lidir.filter((l) => !l.startsWith('offset=')).join('&'));
    let l = radir.filter((r) => g.sia.every((f) => f(r)));
    if (g.order) l = l.slice().sort((a, b) => { for (const [d, att] of g.order) { const x = a[d] < b[d] ? -1 : a[d] > b[d] ? 1 : 0; if (x) return x * att; } return 0; });
    l = l.slice(offset, g.limit == null ? undefined : offset + g.limit);
    const sel = (lidir.find((x) => x.startsWith('select=')) || 'select=*').slice(7);
    if (sel !== '*') {
      const d = sel.split(',');
      const okunnur = d.find((x) => !(DALKAR[tafla] || d).includes(x));
      if (okunnur) { k.status = 400; return { data: null, count: null, status: 400, error: { code: '42703', details: null, hint: null, message: 'column ' + tafla + '.' + okunnur + ' does not exist' } }; }
      l = l.map((r) => Object.fromEntries(d.map((x) => [x, r[x] === undefined ? null : r[x]])));
    }
    return { data: afrit(l), count: val.count ? l.length : null, status: 200, error: null };
  }
  const sb = { from(tafla) {
    const lidir = [], val = {};
    const b = {
      select(d = '*', v = {}) { lidir.push('select=' + String(d).replace(/\s+/g, '')); Object.assign(val, v); return b; },
      filter(d, virki, v) { lidir.push(d + '=' + virki + '.' + v); return b; },
      not(d, virki, v) { lidir.push(d + '=not.' + virki + '.' + v); return b; },
      or(s) { lidir.push('or=(' + s + ')'); return b; },
      in(d, l) { lidir.push(d + '=in.(' + l.join(',') + ')'); return b; },
      is(d, v) { lidir.push(d + '=is.' + v); return b; },
      order(d, v = {}) { const s = d + '.' + (v.ascending === false ? 'desc' : 'asc'), i = lidir.findIndex((x) => x.startsWith('order=')); if (i >= 0) lidir[i] += ',' + s; else lidir.push('order=' + s); return b; },
      range(a, z) { lidir.push('offset=' + a, 'limit=' + (z - a + 1)); return b; },
      limit(n) { lidir.push('limit=' + n); return b; },
      then(a, c) { return Promise.resolve().then(() => svara(tafla, lidir, val)).then(a, c); },
    };
    for (const virki of ['eq', 'neq', 'gt', 'gte', 'lt', 'lte']) b[virki] = (d, v) => b.filter(d, virki, v);
    return b;
  } };
  return { sb, kall, birgdaKoll: () => kall.filter((k) => k.tafla === 'birgdir') };
}

// Vafrinn: aðeins það sem 48 og 61 snerta. Hvert stak geymir innerHTML svo prófið lesi það sem notandinn sæi.
function heimur(radir, o) {
  const g = gerviGrunnur({ birgdir: radir }, o);
  const stok = {};
  const stak = () => ({ innerHTML: '', textContent: '', style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, appendChild() {}, addEventListener() {}, querySelectorAll: () => [] });
  const finna = (lykill) => (stok[lykill] = stok[lykill] || stak());
  const ctx = { console: { log() {}, warn() {}, error() {} }, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0,
    document: { getElementById: finna, querySelector: finna, querySelectorAll: () => [], createElement: stak, addEventListener() {}, head: stak(), body: stak() } };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(K_DB, ctx, { filename: 'js/db.js' });
  ctx.DB.sb = g.sb;
  vm.runInContext(K48, ctx, { filename: '48-notifications.js' });
  vm.runInContext(K61, ctx, { filename: '61-command-center.js' });
  return Object.assign(g, {
    // Bjallan: nöfn og undirlína í hópnum „Lág-birgðir" og talan í fyrirsögn hans (null = hópurinn birtist ekki).
    async bjalla() {
      await ctx.Notifications.load();
      const h = stok['notif-panel'].innerHTML;
      const fj = h.match(/Lág-birgðir <span[^>]*>\((\d+)\)<\/span>/);
      const linur = [...h.matchAll(/data-g="stock" data-i="\d+">\s*<div>([^<]*)<\/div>\s*<div class="meta">([^<]*)<\/div>/g)].map((m) => ({ nafn: m[1], undir: m[2] }));
      return { fjoldi: fj ? Number(fj[1]) : null, nofn: linur.map((l) => l.nafn), linur };
    },
    // Stjórnstöðin: talan og undirtextinn á spjaldinu „Lág-birgðir" og nöfnin í listanum fyrir neðan.
    async stjornstod() {
      await ctx.CommandCenter.load();
      const h = stok['#view-stjornstod #cc-main'].innerHTML;
      const sp = h.match(/>Lág-birgðir<\/div>\s*<\/div>\s*<div style="font-size:24px[^>]*>([^<]*)<\/div>\s*(?:<div style="font-size:11px[^>]*>([^<]*)<\/div>)?/);
      assert.ok(sp, 'spjaldið Lág-birgðir fannst ekki í Stjórnstöðinni');
      const kafli = h.slice(h.indexOf('<h3>📦 Lág-birgðir</h3>'), h.indexOf('Birgðir →'));
      return { tala: sp[1], undir: sp[2] || '', nofn: [...kafli.matchAll(/<strong>([^<]*)<\/strong>/g)].map((m) => m[1]), kafli };
    },
  });
}

const rod = (id, nafn, magn, lagmark, flokkur = 'almennt') => ({ id, nafn, flokkur, eining: 'stk', magn, lagmark });
// Raðirnar eins og PostgREST skilar þeim (numeric = JSON-tala eða null; mælt 30.12.2026). Tvær eru lögunin sem er í
// grunninum í dag: verkstæðisefni með 0 af lágmarki 5 (2 raðir) og „Nýjar vörur" án magns og lágmarks (15 raðir).
// Hinar eru mörkin sem reglurnar þrjár greindi á um fyrir 30.12.2026 (merkt *).
const RADIR = [
  rod(1, 'Undir lágmarki', 2, 5),
  rod(2, 'Ekkert til', 0, 5),
  rod(3, 'Jafnt lágmarki', 5, 5),                             // * 48 og 61 töldu aðeins „undir"
  rod(4, 'Yfir lágmarki', 6, 5),
  rod(5, 'Lágmark tómt', 3, null),
  rod(6, 'Hugmynd án talna', null, null, 'Nýjar vörur'),
  rod(7, 'Ótalið með lágmark', null, 5),                      // * 48 og 61 lásu tómt magn sem 0
  rod(8, 'Lágmark tómt, magn neikvætt', -1, null),            // * 48 las tómt lágmark sem 0
  rod(9, 'Hugmynd með tölum', 0, 5, 'Nýjar vörur'),           // * hugmyndir eru ekki lager
  rod(10, 'Lágmark núll, ekkert til', 0, 0),
];
const LAGT = ['Undir lágmarki', 'Ekkert til', 'Jafnt lágmarki', 'Lágmark núll, ekkert til'];
// Fyrirmyndin, orðrétt úr 36 (sama úrtak og test/lagmark-tillaga.test.cjs notar).
const erLagt36 = vm.runInNewContext('const NYJAR = "Nýjar vörur"; ' + K36.match(/const erLagt = i => [^\n]+/)[0] + ' erLagt');

test('gervið hafnar eins og lifandi PostgREST: gamla sían (magn borið saman við dálkheitið) svarar 400 / 22P02', async () => {
  const g = gerviGrunnur({ birgdir: RADIR });
  const r = await g.sb.from('birgdir').select('id,nafn,magn,lagmark').filter('magn', 'lt', 'lagmark');
  assert.equal(g.kall[0].qs, 'birgdir?select=id,nafn,magn,lagmark&magn=lt.lagmark');
  assert.equal(r.status, 400);
  assert.equal(r.error.code, '22P02');
  assert.equal(r.error.message, 'invalid input syntax for type numeric: "lagmark"');
  assert.equal(r.data, null);
  // Tala á móti tölulegum dálki er gild sía: magn < 5 (óháð lágmarki raðarinnar).
  const ok = await g.sb.from('birgdir').select('id,nafn,magn,lagmark').lt('magn', 5);
  assert.equal(ok.status, 200);
  assert.deepEqual(ok.data.map((x) => x.id), [1, 2, 5, 8, 9, 10]);
  assert.deepEqual(Object.keys(ok.data[0]), ['id', 'nafn', 'magn', 'lagmark'], 'svarið ber aðeins dálkana í select');
  const rangt = await g.sb.from('birgdir').select('id,lagmagn');
  assert.equal(rangt.status, 400);
  assert.equal(rangt.error.code, '42703');
});

test('48 og 61 sækja birgdir án síu á magn eða lágmark og fá aldrei 400', async () => {
  const h = heimur(RADIR);
  await h.bjalla();
  await h.stjornstod();
  const k = h.birgdaKoll();
  // Nákvæmlega slóðirnar sem voru keyrðar gegn lifandi grunni 30.12.2026 (báðar 200). Breytist select hér þarf að mæla aftur.
  assert.deepEqual(k.map((x) => x.qs), [
    'birgdir?select=id,nafn,flokkur,magn,lagmark,eining&limit=500',
    'birgdir?select=id,nafn,flokkur,magn,lagmark&order=id.asc&offset=0&limit=1000',
  ]);
  for (const x of k) {
    assert.equal(x.status, 200, x.qs);
    assert.match(x.qs, /^birgdir\?select=[\w,]+(&order=[\w.,]+)?(&offset=\d+)?(&limit=\d+)?$/, 'aðeins select, order, offset og limit: ' + x.qs);
    assert.doesNotMatch(x.qs, /[?&](magn|lagmark)=/, x.qs);
  }
  assert.equal(h.kall.filter((x) => x.status >= 400).length, 0);
});

test('ein regla: Birgðasíðan (36), bjallan (48) og Stjórnstöðin (61) eru sammála um hverja röð', async () => {
  assert.deepEqual(RADIR.filter(erLagt36).map((r) => r.nafn), LAGT, 'fyrirmyndin í 36 breyttist: uppfærðu 48 og 61 með henni');
  const h = heimur(RADIR);
  assert.deepEqual((await h.bjalla()).nofn, LAGT, 'bjallan (48) víkur frá Birgðasíðunni');
  assert.deepEqual((await h.stjornstod()).nofn, LAGT, 'Stjórnstöðin (61) víkur frá Birgðasíðunni');
  // Hver röð ein og sér, svo fall segi hvaða mörk brugðust.
  for (const r of RADIR) {
    const e = heimur([r]);
    const vaent = erLagt36(r);
    assert.equal((await e.bjalla()).nofn.length === 1, vaent, 'bjallan: ' + r.nafn);
    assert.equal((await e.stjornstod()).nofn.length === 1, vaent, 'Stjórnstöðin: ' + r.nafn);
  }
});

test('bjallan (48): undir og jafnt lágmarki birtist; yfir, tómt lágmark, ótalið og hugmyndir ekki', async () => {
  const b = await heimur(RADIR).bjalla();
  assert.deepEqual(b.nofn, LAGT);
  assert.equal(b.fjoldi, LAGT.length);
  assert.deepEqual(b.linur.map((l) => l.undir), ['2 stk (lágmark 5)', '0 stk (lágmark 5)', '5 stk (lágmark 5)', '0 stk (lágmark 0)']);
});

test('Stjórnstöðin (61): sama mengi, talan á spjaldinu og listinn stemma', async () => {
  const s = await heimur(RADIR).stjornstod();
  assert.deepEqual(s.nofn, LAGT);
  assert.equal(s.tala, String(LAGT.length));
  assert.equal(s.undir, 'Þarf að panta');
  assert.deepEqual([...s.kafli.matchAll(/>(-?\d+) \(lágmark (\d+)\)</g)].map((m) => m[1] + '/' + m[2]), ['2/5', '0/5', '5/5', '0/0']);
});

test('ekkert undir lágmarki: hópurinn hverfur úr bjöllunni og Stjórnstöðin segir „Allt í lagi"', async () => {
  const h = heimur(RADIR.filter((r) => !LAGT.includes(r.nafn)));
  assert.equal((await h.bjalla()).fjoldi, null);
  const s = await h.stjornstod();
  assert.equal(s.tala, '0');
  assert.equal(s.undir, 'Allt í lagi');
  assert.deepEqual(s.nofn, []);
});

test('lesvilla á birgdir er ekki „0 · Allt í lagi": spjaldið á Stjórnstöð sýnir ? og segir að lesturinn hafi brugðist', async () => {
  const h = heimur(RADIR, { bilun: (t) => t === 'birgdir' });
  const s = await h.stjornstod();
  assert.equal(s.tala, '?');
  assert.match(s.undir, /Náði ekki að lesa/);
  // Listinn undir spjaldinu sagði áfram „✓ Engar lág-birgðir" þótt lesturinn hefði brugðist (lagað 30.12.2026).
  assert.match(s.kafli, /Náði ekki að lesa/);
  assert.doesNotMatch(s.kafli, /Engar lág-birgðir/);
  assert.equal((await h.bjalla()).fjoldi, null);
});

test('vörður: engin fyrirspurn í js/ eða netlify/functions/ ber magn saman við lágmark í PostgREST-síu', () => {
  const BANN = [
    /\.(?:filter|not)\(\s*['"`](?:magn|lagmark)['"`]\s*,\s*['"`](?:eq|neq|gt|gte|lt|lte)['"`]\s*,\s*['"`](?:magn|lagmark)['"`]/,
    /\.(?:eq|neq|gt|gte|lt|lte)\(\s*['"`](?:magn|lagmark)['"`]\s*,\s*['"`](?:magn|lagmark)['"`]/,
    /\b(?:magn|lagmark)=(?:not\.)?(?:eq|neq|gt|gte|lt|lte)\.(?:magn|lagmark)\b/,
    /\b(?:magn|lagmark)\.(?:eq|neq|gt|gte|lt|lte)\.(?:magn|lagmark)\b/,
  ];
  const skrar = [];
  const ganga = (m) => { for (const e of fs.readdirSync(m, { withFileTypes: true })) { const p = path.join(m, e.name); if (e.isDirectory()) ganga(p); else if (/\.(c|m)?js$/.test(e.name)) skrar.push(p); } };
  ganga(path.join(ROT, 'js')); ganga(path.join(ROT, 'netlify', 'functions'));
  assert.ok(skrar.length > 300, 'vörðurinn fann aðeins ' + skrar.length + ' skrár');
  const brot = [];
  let lesnar = 0;
  for (const p of skrar) {
    const s = fs.readFileSync(p, 'utf8');
    if (!s.includes('lagmark')) continue;
    lesnar++;
    s.split('\n').forEach((lina, i) => {
      if (/^\s*(\/\/|\/\*|\*)/.test(lina)) return;   // athugasemdir segja söguna, þær keyra ekki
      if (BANN.some((b) => b.test(lina))) brot.push(path.relative(ROT, p).replace(/\\/g, '/') + ':' + (i + 1));
    });
  }
  assert.ok(lesnar >= 3, 'vörðurinn las aðeins ' + lesnar + ' skrár með „lagmark"');
  assert.deepEqual(brot, []);
  // Vörðurinn grípur gamla kóðann orðrétt (61 fyrir 10.09.2026 og 48 fyrir 12.05.2026).
  for (const gamalt of ["safe(SB.from('birgdir').select('id,nafn,magn,lagmark').filter('magn','lt','lagmark')),", "SB.from('birgdir').select('id').lt('magn', 'lagmark')", "fetch(URL + '/rest/v1/birgdir?select=id&magn=lt.lagmark')", "SB.from('birgdir').select('id').or('magn.lt.lagmark')"])
    assert.ok(BANN.some((b) => b.test(gamalt)), 'vörðurinn sleppti: ' + gamalt);
});
