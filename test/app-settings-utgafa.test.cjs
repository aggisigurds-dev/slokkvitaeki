// Próf: 85-app-settings.js spyr um útgáfu raðarinnar (xmin + ctid) áður en 3 MB stillingaskrá er sótt aftur (verk 1d802af5, 25.12.2026).
// Keyrsla: node --test test/app-settings-utgafa.test.cjs
// Krafan: vistuð stilling má aldrei tapast og gömul stilling má aldrei birtast sem ný. Vafi = full sókn, eins og áður.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const KODI = fs.readFileSync(path.join(__dirname, '..', 'js/patches/85-app-settings.js'), 'utf8');
const afrit = (o) => JSON.parse(JSON.stringify(o));

// Hermir: ein röð með útgáfu eins og Postgres heldur henni. `skrifa` hækkar xmin/ctid alltaf en updated_at aðeins ef beðið er um það.
function hermir(byrjun) {
  const rod = { settings: afrit(byrjun), xmin: 100, ctid: 1, updated_at: '2026-12-25T10:00:00+00:00' };
  const sokn = [];
  const h = {
    rod, sokn, svar: null, vidUtgafu: null, vidHeila: null, rpcVilla: null,
    heilar: () => sokn.filter((v) => /(^|,)settings(,|$)/.test(v)).length,
    utgafur: () => sokn.filter((v) => !/(^|,)settings(,|$)/.test(v)).length,
    skrifa(breyta, hreyfaStimpil) { breyta(rod.settings); rod.xmin++; rod.ctid++; if (hreyfaStimpil) rod.updated_at = new Date(Date.parse(rod.updated_at) + 1000).toISOString(); },
  };
  const ctx = {
    console: { log() {}, warn() {}, error() {} }, JSON, Object, Array, String, Number, Math, Promise, setTimeout, setInterval: () => 0, clearInterval() {},
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: { readyState: 'complete', visibilityState: 'visible', querySelectorAll: () => [], addEventListener() {}, getElementById: () => null, documentElement: { style: { setProperty() {} } }, title: '' },
    addEventListener() {},
  };
  let nu = Date.parse('2026-12-25T12:00:00Z');
  ctx.Date = class extends Date { constructor(...a) { super(...(a.length ? a : [nu])); } static now() { return nu; } };
  ctx.window = ctx;
  ctx.DB = { sb: {
    from: () => ({ select: (v) => ({ eq: () => ({ maybeSingle: async () => {
      sokn.push(v);
      const heil = /(^|,)settings(,|$)/.test(v);
      const mynd = { data: { ...(heil ? { settings: afrit(rod.settings) } : {}), ...(/xmin/.test(v) ? { v: String(rod.xmin), c: '(0,' + rod.ctid + ')', updated_at: rod.updated_at } : {}) }, error: null, status: 200 };
      if (!heil && h.vidUtgafu) await h.vidUtgafu();
      if (heil && h.vidHeila) await h.vidHeila();
      const annad = h.svar && h.svar(v, heil);
      return annad || mynd;
    } }) }) }),
    rpc: async (_n, a) => {
      if (h.rpcVilla) return { error: { message: h.rpcVilla } };
      h.skrifa((s) => { const sameina = (t, p) => { for (const k of Object.keys(p)) { if (p[k] && typeof p[k] === 'object' && !Array.isArray(p[k])) { t[k] = (t[k] && typeof t[k] === 'object') ? t[k] : {}; sameina(t[k], p[k]); } else t[k] = p[k]; } }; sameina(s, a.p_patch); }, true);
      return { error: null };
    },
  } };
  vm.createContext(ctx);
  vm.runInContext(KODI, ctx, { filename: '85-app-settings.js' });
  h.AS = ctx.AppSettings;
  h.lidur = () => { nu += 60000; };          // út fyrir 2 sek. gluggann þar sem ný sókn telst fersk
  return h;
}
const BYRJUN = { vidmot: { flipar: ['a', 'b', 'c'] }, verd: { hledsla: 4100 } };

test('óbreytt röð: önnur sókn er aðeins útgáfuspurning og stillingarnar eru þær sömu', async () => {
  const h = hermir(BYRJUN);
  await h.AS.load(); h.lidur();
  let latin = 0; h.AS.onChange(() => latin++);
  const s = await h.AS.load();
  assert.equal(h.heilar(), 1);
  assert.equal(h.utgafur(), 1);
  assert.deepEqual(afrit(s.vidmot), BYRJUN.vidmot);
  assert.equal(s.verd.hledsla, 4100);
  assert.equal(h.AS.serverRead(), true);
  assert.equal(latin, 1, 'hlustendur fá boð eins og við fulla sókn');
});
test('fyrsta sókn er ein full sókn og engin útgáfuspurning', async () => {
  const h = hermir(BYRJUN);
  await h.AS.load();
  assert.deepEqual([h.heilar(), h.utgafur()], [1, 0]);
});
test('önnur vél skrifaði: ný stilling skilar sér', async () => {
  const h = hermir(BYRJUN);
  await h.AS.load(); h.lidur();
  h.skrifa((s) => { s.verd.hledsla = 4500; }, true);
  assert.equal((await h.AS.load()).verd.hledsla, 4500);
  assert.equal(h.heilar(), 2);
});
test('skrif sem hreyfir EKKI updated_at (thjonusta_setja, skodun_samraema, SQL): ný stilling skilar sér samt', async () => {
  const h = hermir(BYRJUN);
  await h.AS.load(); h.lidur();
  const fyrir = h.rod.updated_at;
  h.skrifa((s) => { s.verd.hledsla = 4600; }, false);
  assert.equal(h.rod.updated_at, fyrir);
  assert.equal((await h.AS.load()).verd.hledsla, 4600);
});
test('eigin vistun: næsta load() sækir alla skrána án útgáfuspurningar og vistaða gildið heldur', async () => {
  const h = hermir(BYRJUN);
  await h.AS.load(); h.lidur();
  assert.equal(await h.AS.save({ vidmot: { flipar: ['x'] } }), true);
  h.lidur();
  assert.deepEqual(afrit((await h.AS.load()).vidmot.flipar), ['x']);
  assert.deepEqual([h.heilar(), h.utgafur()], [2, 0]);
  h.lidur();
  assert.deepEqual(afrit((await h.AS.load()).vidmot.flipar), ['x']);
  assert.deepEqual([h.heilar(), h.utgafur()], [2, 1], 'og svo dugar útgáfan aftur');
});
test('vistun lendir á meðan spurt er um útgáfu: gamla frumritið er ekki notað', async () => {
  const h = hermir(BYRJUN);
  await h.AS.load(); h.lidur();
  h.vidUtgafu = async () => { h.vidUtgafu = null; await h.AS.save({ verd: { hledsla: 9999 } }); };   // svarið var þegar lesið úr röðinni
  assert.equal((await h.AS.load()).verd.hledsla, 9999);
  assert.equal(h.AS.path('verd.hledsla'), 9999);
  assert.equal(h.heilar(), 2, 'ein ný full sókn, ekki tvær');
});
test('vistun lendir á meðan fulla sóknin er á lofti: vistaða gildið heldur og frumritið úrelt', async () => {
  const h = hermir(BYRJUN);
  h.vidHeila = async () => { h.vidHeila = null; await h.AS.save({ verd: { hledsla: 7777 } }); };
  assert.equal((await h.AS.load()).verd.hledsla, 7777);
  h.lidur();
  assert.equal((await h.AS.load()).verd.hledsla, 7777);
});
test('óvistuð breyting í minni fellur út við load(), líka inni í fylki', async () => {
  const h = hermir(BYRJUN);
  const s = await h.AS.load(); h.lidur();
  s.verd.hledsla = 1; s.vidmot.flipar.push('óvistað'); s.vidmot.flipar[0] = 'breytt';
  const n = await h.AS.load();
  assert.equal(h.heilar(), 1);
  assert.equal(n.verd.hledsla, 4100);
  assert.deepEqual(afrit(n.vidmot.flipar), ['a', 'b', 'c']);
  n.vidmot.flipar.push('aftur'); h.lidur();
  assert.deepEqual(afrit((await h.AS.load()).vidmot.flipar), ['a', 'b', 'c'], 'frumritið er sjálft ósnert í þriðju umferð');
});
for (const [heiti, svar] of [
  ['villa', { data: null, error: { message: 'timeout' }, status: 500 }],
  ['tómt svar', { data: null, error: null, status: 200 }],
  ['vantar xmin', { data: { c: '(0,1)', updated_at: '2026-12-25T10:00:00+00:00' }, error: null }],
  ['tómir strengir', { data: { v: '', c: '', updated_at: '' }, error: null }],
]) test('útgáfuspurning með „' + heiti + '" → full sókn', async () => {
  const h = hermir(BYRJUN);
  await h.AS.load(); h.lidur();
  h.skrifa((s) => { s.verd.hledsla = 4700; }, true);
  h.svar = (v, heil) => (heil ? null : svar);
  assert.equal((await h.AS.load()).verd.hledsla, 4700);
  assert.equal(h.heilar(), 2);
});
test('þjónn sem skilar aldrei útgáfu: full sókn í hvert sinn, eins og áður', async () => {
  const h = hermir(BYRJUN);
  h.svar = (v, heil) => (heil ? { data: { settings: afrit(h.rod.settings) }, error: null } : { data: {}, error: null });
  await h.AS.load(); h.lidur(); await h.AS.load(); h.lidur(); await h.AS.load();
  assert.deepEqual([h.heilar(), h.utgafur()], [3, 0]);
});
test('þjónn sem hafnar útgáfudálkunum: gamla sóknin tekur við strax og helst út lotuna', async () => {
  const h = hermir(BYRJUN);
  h.svar = (v) => (/xmin/.test(v) ? { data: null, error: { message: 'column does not exist' }, status: 400 } : null);
  assert.equal((await h.AS.load()).verd.hledsla, 4100);
  assert.equal(h.AS.serverRead(), true);
  h.lidur(); await h.AS.load();
  assert.deepEqual(h.sokn, ['settings,v:xmin::text,c:ctid::text,updated_at', 'settings', 'settings']);
});
test('þjónsvilla í fullri sókn: ein beiðni, ekki tvær, og fyrri stillingar standa', async () => {
  const h = hermir(BYRJUN);
  await h.AS.load(); h.lidur();
  h.svar = () => ({ data: null, error: { message: 'statement timeout' }, status: 500 });
  const s = await h.AS.load();
  assert.deepEqual([h.heilar(), h.utgafur()], [2, 1]);
  assert.equal(s.verd.hledsla, 4100);
});
test('misheppnuð vistun hreyfir ekki útgáfuna: load() skilar því sem þjónninn á', async () => {
  const h = hermir(BYRJUN);
  await h.AS.load(); h.lidur();
  h.rpcVilla = 'permission denied';
  assert.equal(await h.AS.save({ verd: { hledsla: 1 } }), false);
  assert.equal((await h.AS.load()).verd.hledsla, 4100);
});
test('kunnaskra.html sækir aðeins lykilinn sem listinn les, ekki alla skrána', () => {
  const s = fs.readFileSync(path.join(__dirname, '..', 'kunnaskra.html'), 'utf8');
  assert.match(s, /from\("app_settings"\)\.select\("ac:settings->arsskodun_customers"\)/);
  assert.doesNotMatch(s, /from\("app_settings"\)\.select\("settings"\)/);
});
test('index.html vísar á nýja útgáfu 85, svo vafrar sæki hana', () => {
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'), /85-app-settings\.js\?v=(?!20261217rynd)/);
});
