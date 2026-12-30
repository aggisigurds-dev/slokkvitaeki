// Próf á --static-flokkun öryggisnetsins (17.11.2026). Keyrsla: node --test test/audit-all-static.test.cjs
//
// AF HVERJU: `--static` (pre-push-hookurinn og blokkerandi CI-þrepið) átti aðeins að keyra verði sem lesa
// KÓÐANN. Sían leit eingöngu eftir `fetch(` og hleypti þannig sjö gagnavörðum inn: einn sækir gögn um
// `node:https`, sex um sameiginlega hjálparann `_grunnlina-syn.cjs`. Gagnadrift (ósend krafa, gleymd skoðun …)
// felldi þá ýtingu kóða sem kom málinu ekkert við. Þetta próf hefði gripið það.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const TOOLS = path.join(__dirname, '..', 'tools');
const { notarNet } = require(path.join(TOOLS, 'audit-all.cjs'));
const til = (f) => fs.existsSync(path.join(TOOLS, f));

test('gagnaverðir um node:https teljast EKKI kóða-verðir', () => {
  if (!til('audit-reikningstexti.cjs')) return;
  assert.strictEqual(notarNet('audit-reikningstexti.cjs'), true);
});

test('gagnaverðir um _grunnlina-syn.cjs (endurkvæmt) teljast EKKI kóða-verðir', () => {
  for (const f of ['audit-krafa-ekki-send.cjs', 'audit-kredit-an-endurgerdar.cjs', 'audit-skeytamidlun-vantar.cjs',
    'audit-skodun-gleymd.cjs', 'audit-taekjatolur-misraemi.cjs', 'audit-verk-an-reiknings.cjs']) {
    if (!til(f)) continue;
    assert.strictEqual(notarNet(f), true, f + ' les lifandi gögn um _grunnlina-syn.cjs');
  }
});

test('gervislóð í textastreng gerir vörð ekki að gagnaverði', () => {
  // Þessir nefna supabase.co eða SUPABASE_* en með gervigildum — þeir eru hreinir kóða-verðir.
  for (const f of ['audit-geocache-hemill.cjs', 'audit-sms-sjalfvirkt.cjs', 'audit-uttekt-afslattarhopur.cjs',
    'audit-vafrastada.cjs', 'audit-ein-heimild-krofur.cjs']) {
    if (!til(f)) continue;
    assert.strictEqual(notarNet(f), false, f + ' er kóða-vörður');
  }
});

test('hver vörður sem kallar fetch( beint er gagnavörður', () => {
  for (const f of fs.readdirSync(TOOLS).filter((x) => /^audit-.*\.cjs$/.test(x) && x !== 'audit-all.cjs')) {
    if (/fetch\s*\(/.test(fs.readFileSync(path.join(TOOLS, f), 'utf8'))) assert.strictEqual(notarNet(f), true, f);
  }
});

test('hjálpari án nets smitar ekki', () => {
  // _athugasemdir.cjs les aðeins kóðatexta; vörður sem notar hann (geocache-hemill) má ekki verða gagnavörður.
  if (til('_athugasemdir.cjs')) assert.strictEqual(notarNet('_athugasemdir.cjs'), false);
});

test('tímaút er endurkallað einu sinni og flökt fellir ekki netið', () => {
  // Gervi-öryggisnet í tímabundinni möppu. Hægi vörðurinn HANGIR í fyrstu keyrslu (býr til merkiskrá, bíður svo endalaust)
  // og svarar strax í endurkallinu (merkið er til) — óháð hraða vélarinnar. Fyrsta útgáfa prófsins svaf 1,2 s móti 0,6 s
  // fresti og flökti sjálf undir álagi (ræsing node > 1,8 s), sem er einmitt villan sem endurkallið á að lækna.
  // Áður (fastur 60 s frestur, ekkert endurkall) féll netið á slíku flökti.
  const os = require('node:os');
  const { spawnSync } = require('node:child_process');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'oryggisnet-'));
  const env = { ...process.env, AUDIT_FRESTUR_MS: '8000' };
  const haegur = (merki) => "const fs=require('fs');const m=" + JSON.stringify(merki) + ";" +
    "if(!fs.existsSync(m)){fs.writeFileSync(m,'1');setInterval(()=>{},1e9);}else{console.log('GRÆNT hægur');}";
  try {
    fs.copyFileSync(path.join(TOOLS, 'audit-all.cjs'), path.join(tmp, 'audit-all.cjs'));
    fs.writeFileSync(path.join(tmp, 'audit-haegur.cjs'), haegur(path.join(tmp, 'merki1')));
    fs.writeFileSync(path.join(tmp, 'audit-rautt.cjs'), "console.log('❌ RAUTT prufa');process.exit(1);");
    let r = spawnSync(process.execPath, [path.join(tmp, 'audit-all.cjs'), '--static'], { encoding: 'utf8', env });
    assert.match(r.stdout, /audit-haegur\.cjs\s+✅.*eftir tímaút — endurkallað/, r.stdout);
    assert.match(r.stdout, /audit-rautt\.cjs\s+❌/);
    assert.strictEqual(r.status, 1, 'raunverulegur rauður fellir enn netið');
    fs.unlinkSync(path.join(tmp, 'audit-rautt.cjs'));
    fs.writeFileSync(path.join(tmp, 'audit-haegur.cjs'), haegur(path.join(tmp, 'merki2')));
    r = spawnSync(process.execPath, [path.join(tmp, 'audit-all.cjs'), '--static'], { encoding: 'utf8', env });
    assert.strictEqual(r.status, 0, 'flökt eitt og sér fellir ekki netið: ' + r.stdout);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('RED-línan ræður, ekki síðasta lína (ráðlegging á eftir úrskurði)', () => {
  // 17.11.2026: 7 af 19 gagnarauðum skráðust sem „villa" af því vörðurinn prentaði ráðleggingu á eftir RED-línunni.
  const os = require('node:os');
  const { spawnSync } = require('node:child_process');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'oryggisnet-'));
  try {
    fs.copyFileSync(path.join(TOOLS, 'audit-all.cjs'), path.join(tmp, 'audit-all.cjs'));
    fs.writeFileSync(path.join(tmp, 'audit-rad.cjs'), "console.log('RED: 3 NÝJAR raðir');console.log('Ekki hækka grunnlínuna til að þagga niður í verðinum.');process.exit(1);");
    fs.writeFileSync(path.join(tmp, 'audit-hrun.cjs'), "throw new Error('bilað');");
    const r = spawnSync(process.execPath, [path.join(tmp, 'audit-all.cjs'), '--static'], { encoding: 'utf8' });
    assert.match(r.stdout, /audit-rad\.cjs\s+❌\s+RED: 3 NÝJAR raðir/, r.stdout);
    assert.doesNotMatch(r.stdout, /audit-hrun\.cjs\s+❌\s+RED/);
    assert.strictEqual(r.status, 1);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('flokka(): tímaút og hrun = villa; exit 1 með eða án RED-línu = rautt', () => {
  const { flokka } = require(path.join(TOOLS, 'audit-all.cjs'));
  const e1 = { status: 1 };
  assert.deepStrictEqual(flokka(e1, 'RED: 3 NÝJAR\nEkki hækka grunnlínuna.'), { stada: 'rautt', skilabod: 'RED: 3 NÝJAR' });
  assert.strictEqual(flokka(e1, '❌ RAUTT  1 eydd vara\n  smáatriði').stada, 'rautt');
  assert.strictEqual(flokka(e1, 'ÓSENDAR KRÖFUR (4):\n  id 1 …\nAfgreiddu í Kröfu yfirliti.').stada, 'rautt');
  assert.strictEqual(flokka({ code: 'ETIMEDOUT' }, '').stada, 'villa');
  assert.strictEqual(flokka(e1, "Error: bilað\n    at Object.<anonymous> (/x/audit-x.cjs:1:7)\n    at Module._compile (node:internal/modules/cjs/loader:1:2)").stada, 'villa');
});

test('hægur vörður tefur ekki hina: þrír keyra í einu og línurnar koma samt í stafrófsröð', () => {
  // 30.12.2026: verðirnir keyrðu hver á eftir öðrum, svo einn sem rann út á tíma hélt öllu netinu í allt að 4 mínútur.
  // Vörður a bíður eftir merki frá c: í raðkeyrslu kæmi það aldrei. Óháð hraða vélarinnar.
  const os = require('node:os');
  const { spawnSync } = require('node:child_process');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'oryggisnet-'));
  const merki = JSON.stringify(path.join(tmp, 'merki'));
  try {
    fs.copyFileSync(path.join(TOOLS, 'audit-all.cjs'), path.join(tmp, 'audit-all.cjs'));
    fs.writeFileSync(path.join(tmp, 'audit-a.cjs'), "const fs=require('fs');const t=setInterval(()=>{if(fs.existsSync(" + merki + ")){clearInterval(t);console.log('GRÆNT a');}},50);");
    fs.writeFileSync(path.join(tmp, 'audit-b.cjs'), "console.log('GRÆNT b');");
    fs.writeFileSync(path.join(tmp, 'audit-c.cjs'), "require('fs').writeFileSync(" + merki + ",'1');console.log('GRÆNT c');");
    const r = spawnSync(process.execPath, [path.join(tmp, 'audit-all.cjs'), '--static'], { encoding: 'utf8', env: { ...process.env, AUDIT_SAMHLIDA: '2', AUDIT_FRESTUR_MS: '10000' } });
    assert.strictEqual(r.status, 0, r.stdout);
    assert.doesNotMatch(r.stdout, /eftir tímaút/, 'a þurfti að bíða út frestinn: verðirnir keyra í röð');
    assert.match(r.stdout, /audit-a[\s\S]*audit-b[\s\S]*audit-c/);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('kreditvörður: „ný útgáfa R-…" skýrir kredit meðan nýi reikningurinn stendur', () => {
  const { skyra } = require(path.join(TOOLS, 'audit-kredit-an-endurgerdar.cjs'));
  const grunnur = { status: 'final', hidden: false, customer_id: 1, customer_kt: 'A', samtals: 100, linur: [{ desc: 'Skoðun', qty: 59 }], created_at: '2026-12-17' };
  const g = { ...grunnur, id: 1, num: 'R-1' };
  const n = { ...grunnur, id: 2, num: 'R-2', linur: [{ desc: 'Skoðun', qty: 49 }], created_at: '2026-12-29' };
  const k = { ...grunnur, id: 3, num: 'R-3', is_credit: true, credit_of: 1, athugasemdir: 'Kreditfærsla: Leiðrétting — ný útgáfa R-2' };
  const nyjar = [{ num: 'R-1', kredit_num: 'R-3' }];
  assert.strictEqual(skyra(nyjar, [g, n, k]).get('R-1|R-3'), 'endurgerður sem R-2');
  assert.strictEqual(skyra(nyjar, [g, { ...n, samtals: 10 }, k]).size, 0, 'tíundi hluti upphæðarinnar er ekki endurgerð');
  assert.strictEqual(skyra(nyjar, [{ ...g, customer_kt: null }, { ...n, customer_kt: null }, k]).size, 0, 'tóm kennitala er ekki sama kennitala');
  assert.strictEqual(skyra(nyjar, [g, { ...n, status: 'drog' }, k]).size, 0, 'drög eru ekki reikningur');
  assert.strictEqual(skyra(nyjar, [g, n, k, { ...k, id: 4, num: 'R-4', credit_of: 2 }]).size, 0, 'nýi reikningurinn var líka bakfærður');
});

test('gagnaverðir keyra aldrei tveir í einu (grunnurinn þolir það ekki)', () => {
  const os = require('node:os');
  const { spawnSync } = require('node:child_process');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'oryggisnet-'));
  const las = JSON.stringify(path.join(tmp, 'las'));
  // Hver gagnavörður tekur lás og fellur ef annar heldur honum. `fetch(` í athugasemd gerir hann að gagnaverði.
  const gagna = "const fs=require('fs');/* fetch( */try{fs.mkdirSync(" + las + ");}catch(_){console.log('RED: tveir í einu');process.exit(1);}setTimeout(()=>{fs.rmdirSync(" + las + ");console.log('GRÆNT');},400);";
  try {
    fs.copyFileSync(path.join(TOOLS, 'audit-all.cjs'), path.join(tmp, 'audit-all.cjs'));
    fs.writeFileSync(path.join(tmp, '_sb-preload.cjs'), '');
    for (const n of ['a', 'b', 'c', 'd']) fs.writeFileSync(path.join(tmp, 'audit-' + n + '.cjs'), gagna);
    for (const n of ['e', 'f']) fs.writeFileSync(path.join(tmp, 'audit-' + n + '.cjs'), "console.log('GRÆNT')");
    const r = spawnSync(process.execPath, [path.join(tmp, 'audit-all.cjs')], { encoding: 'utf8', env: { ...process.env, AUDIT_SAMHLIDA: '3' } });
    assert.strictEqual(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /All 6 green/);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
