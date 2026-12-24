// Síðuskipta- og dálkavörðurinn spyrja lifandi grunninn létt (24.12.2026) og finna samt sömu frávik. Allt á gervi-fetch.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { spawnSync } = require('node:child_process');

const mappa = fs.mkdtempSync(path.join(os.tmpdir(), 'lettsokn-'));
test.after(() => fs.rmSync(mappa, { recursive: true, force: true }));
const gervi = path.join(mappa, 'gervi.cjs');
// G.tala: raðafjöldi per töflu (annars 5) · G.vantar: dálkur sem er ekki til. Kallaskráin prentast í lokin.
fs.writeFileSync(gervi, `const G=JSON.parse(process.env.GERVI);const k=[];let m=0,mx=0;
globalThis.fetch=async(u,o)=>{u=decodeURIComponent(String(u));const t=u.match(/rest\\/v1\\/([a-z_0-9]+)/)[1];k.push({t,u,prefer:o.headers.Prefer||''});mx=Math.max(mx,++m);
await new Promise(r=>setTimeout(r,3));m--;const vantar=G.vantar&&u.split('select=')[1].split('&')[0].split(',').includes(G.vantar);
const n=G.allt!=null?G.allt:(G.tala||{})[t]??5;
return{ok:!vantar,status:vantar?400:200,headers:{get:()=>'*/'+n},text:async()=>vantar?'{"code":"42703"}':'[]'}};
process.on('exit',()=>console.log('KOLL '+JSON.stringify({k,mx})));`);

function keyra(tol, g, skyndi, args = []) {
  const r = spawnSync(process.execPath, ['--require', gervi, path.join(__dirname, '../tools', tol), ...args],
    { encoding: 'utf8', env: Object.assign({}, process.env, { NODE_OPTIONS: '', GERVI: JSON.stringify(g), VERDIR_SKYNDI: path.join(mappa, skyndi) }) });
  const i = r.stdout.lastIndexOf('KOLL ');
  return { kodi: r.status, texti: r.stdout.slice(0, i), ...JSON.parse(r.stdout.slice(i + 5)) };
}
const kodi = path.join(mappa, 'js');
fs.mkdirSync(kodi);
const skrifa = (l) => fs.writeFileSync(path.join(kodi, 'a.js'), l.join('\n'));

test('síðuskipti: stór tafla finnst, lítil ekki; talið með áætlun, mest 3 í einu, sýnir aldrei', () => {
  skrifa(['stor', 'litil', 'c', 'd', 'e', 'f', 'g'].map(t => `await SB.from('${t}').select('id');`)
    .concat("await SB.from('v_ny_syn').select('id');", "await SB.from('v_vorur_selt').select('id');", "SB.from('opagad_ekki').select('id').range(0, 9);", "SB.storage.from('fata').list();"));
  const g = { tala: { stor: 900 } }, r = keyra('audit-pagination.cjs', g, 's1', [kodi]);
  assert.match(r.texti, /stor +.*a\.js:1/);
  assert.match(r.texti, /v_ny_syn +.*a\.js:8/, 'ómæld sýn er vöktuð');
  assert.doesNotMatch(r.texti, /litil|v_vorur_selt/);
  assert.deepStrictEqual(r.k.map(x => x.t).sort(), ['c', 'd', 'e', 'f', 'g', 'litil', 'stor']);
  assert.ok(r.k.every(x => x.prefer === 'count=estimated' && /limit=0/.test(x.u)));
  assert.ok(r.mx <= 3);
  const r2 = keyra('audit-pagination.cjs', g, 's1', [kodi]);
  assert.strictEqual(r2.k.length, 0, 'seinni keyrsla les geymsluna');
  assert.strictEqual(r2.texti, r.texti);
  assert.strictEqual(keyra('audit-pagination.cjs', g, 's1', [kodi, '--ferskt']).k.length, 7);
});
test('síðuskipti: læstar töflur (allt 0) teljast ómældar og eru ekki geymdar', () => {
  skrifa(["await SB.from('stor').select('id');"]);
  assert.match(keyra('audit-pagination.cjs', { allt: 0 }, 's2', [kodi]).texti, /raðatalning brást/);
  assert.match(keyra('audit-pagination.cjs', { tala: { stor: 900 } }, 's2', [kodi]).texti, /stor +.*a\.js:1/);
});
test('síðuskipti: 21 ópöguð fyrirspurn eða .limit yfir 1000 fellir vörðinn, 20 ekki', () => {
  const n = (i) => Array(i).fill("await SB.from('solur').select('id');");
  skrifa(n(20)); assert.strictEqual(keyra('audit-pagination.cjs', {}, 's3', [kodi]).kodi, 0);
  skrifa(n(21)); assert.strictEqual(keyra('audit-pagination.cjs', {}, 's3', [kodi]).kodi, 1);
  skrifa(["await SB.from('solur').select('id').limit(3000);"]); assert.strictEqual(keyra('audit-pagination.cjs', {}, 's3', [kodi]).kodi, 1);
});
test('dauðar síur: dálkur sem hverfur fellir vörðinn og er aldrei geymdur; engar raðir sóttar, mest 3 í einu', () => {
  const brot = keyra('audit-daudar-siur.cjs', { vantar: 'stadur_nr' }, 's4');
  assert.strictEqual(brot.kodi, 1);
  assert.match(brot.texti, /fyrirtaeki\.stadur_nr/);
  assert.ok(brot.k.every(x => /limit=0/.test(x.u)) && brot.mx <= 3);
  const lagad = keyra('audit-daudar-siur.cjs', {}, 's4');
  assert.strictEqual(lagad.kodi, 0);
  assert.ok(lagad.k.length > 0 && lagad.k.length < 40, 'aðeins töflur með dálkinn sem vantaði: ' + lagad.k.length);
  assert.strictEqual(keyra('audit-daudar-siur.cjs', {}, 's4').k.length, 0);
});
