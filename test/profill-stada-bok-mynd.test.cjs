// 29.12.2026 — prófílhausinn: „Úr þjónustu" aðeins þegar staðurinn er í engri þjónustu, þjónustubók í ⋯, mynd stækkar.
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const les = (f) => fs.readFileSync(path.join(__dirname, '../js/patches', f), 'utf8');
const s405 = les('405-efsta-rod.js'), s500 = les('500-profill-i.js'), s367 = les('367-bygging-mynd.js');

function plata() {
  const kodi = s405.slice(s405.indexOf('  function adrarThjonustur'), s405.indexOf('  // 30.09.2026 (Agnar, skjámynd með örvum'));
  const pl = { dataset: {}, innerHTML: '' }, main = {}, svc = { dataset: { inservice: '0' } };
  const top = { parentElement: main, querySelector: () => pl };
  const row = { parentElement: top, querySelector: () => svc };
  const w = { _currentCompanyId: 1996, CanonStadur: { thjonusturOf: () => w.t }, t: null };
  const ctx = { window: w, el: () => pl };
  vm.runInNewContext(kodi + '\nthis.keyra = ensurePlate;', ctx);
  return { w, svc, st: () => { ctx.keyra(main, row); return pl.innerHTML.replace(/<[^>]*>/g, ''); } };
}
test('brunakerfisþjónusta ein og sér er „Í þjónustu"', () => { const p = plata(); p.w.t = ['brunavidvorunarkerfi']; assert.equal(p.st(), 'Í þjónustu'); });
test('engin þjónusta er „Úr þjónustu", líka þótt 312 segi enn slökkvitæki', () => {
  const p = plata(); p.w.t = []; assert.equal(p.st(), 'Úr þjónustu'); p.w.t = ['slokkvitaeki']; assert.equal(p.st(), 'Úr þjónustu');
});
test('platan blikkar ekki í rautt meðan 312 hleður aftur, en erfist ekki milli staða', () => {
  const p = plata(); p.w.t = ['brunavidvorunarkerfi']; p.st(); p.w.t = null; assert.equal(p.st(), 'Í þjónustu');
  p.w._currentCompanyId = 5; assert.equal(p.st(), 'Úr þjónustu');
});
test('hætti brunakerfisþjónustan verður platan rauð aftur', () => { const p = plata(); p.w.t = ['brunavidvorunarkerfi']; p.st(); p.w.t = []; assert.equal(p.st(), 'Úr þjónustu'); });
test('þjónustubók er í ⋯-valmyndinni en ekki í hausnum', () => {
  assert.ok(!/bokTakkar\(|bokLink\(|class="p2-bok/.test(s500));
  const v = s500.slice(s500.indexOf('function valmynd('), s500.indexOf('function smellur('));
  assert.match(v, /data-bok=/); assert.match(v, /Thjonustubok\.opna\(/);
});
test('myndin á prófílnum er takki sem opnar stækkunina í 367', () => {
  assert.match(s500, /d\.mynd \? '<button type="button" class="p2-staekka" data-p2="mynd-staekka"/);
  assert.match(s500, /a === 'mynd-staekka'.*ByggingMynd\.opnaLjos/); assert.match(s367, /opnaLjos: opnaLjos/);
});
test('sjálfsókn myndar bíður eftir raunverulegum lestri stillinga svo hún yfirskrifi ekki góða mynd', () => {
  const f = s367.slice(s367.indexOf('async function einUtanMynd'), s367.indexOf('function synaMyndEdaTomt'));
  assert.match(f, /AppSettings\.serverRead\(\)/); assert.ok(!/AppSettings\.isLoaded/.test(f));
  assert.ok(f.indexOf('r.status >= 500') > 0 && f.indexOf('r.status >= 500') < f.indexOf('await vistaEngin('), 'hafnað kall eða þjónsvilla er ekki „engin mynd"');
});
// 30.12.2026
test('samningar eru í ⋯-valmyndinni en ekki undir nafninu', () => {
  assert.ok(!/samningsTakkar|class="p2-samn/.test(s500));
  const v = s500.slice(s500.indexOf('function valmynd('), s500.indexOf('function smellur('));
  assert.match(v, /data-samn=/); assert.match(v, /ThjSamningur\.opna\(/);
});
test('fliparnir standa alltaf neðan við spjöldin og húsið', () => {
  for (const [id, n] of [['p2-kpi', 2], ['p2-glugg', 3], ['p2-flipar', 6]]) assert.ok(s500.includes('#' + id + '{order:' + n + '!important}'), id);
});
