// Prófíllinn í síma sagði „Í lagi" um stað með útrunnin tæki (28.12.2026).
// 500 las næstu skoðun og skoðunarmánuð úr tölvuuppröðuninni (404/403), sem keyrir viljandi ekki í síma.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), vm = require('vm');
const P500 = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '500-profill-i.js'), 'utf8').replace(/\r\n/g, '\n');
const lina = (re) => (re.exec(P500) || [''])[0] + '\n';
function fall(nafn) {
  const i = P500.indexOf('\n  function ' + nafn + '(');
  assert.ok(i >= 0, nafn + ' vantar í 500');
  const l = P500.slice(i + 1, P500.indexOf('\n', i + 1));
  return /\}\s*$/.test(l) ? l + '\n' : P500.slice(i + 1, P500.indexOf('\n  }\n', i) + 4) + '\n';
}
const uti = {};
vm.runInNewContext(lina(/^ {2}var MAN = .*$/m) + lina(/^ {2}var MAN_STUTT = .*$/m) + fall('dagurUrTexta') + fall('manudurUrTexta') +
  'uti.dagur = dagurUrTexta; uti.man = manudurUrTexta; uti.MAN = MAN;', { uti, Date });
const iso = (d) => d && [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-');

test('næsta skoðun les bæði tölvusniðið (404) og hráu línuna í síma (224)', () => {
  assert.strictEqual(iso(uti.dagur('næsta 01/12/2026')), '2026-12-1');
  assert.strictEqual(iso(uti.dagur('AE20260908-0019 · næsta 23. des 2027')), '2027-12-23');
  assert.strictEqual(iso(uti.dagur('AE20260820-00080 · næsta 1. mar 2027')), '2027-3-1');
});
test('allir tólf mánuðir úr U.fd þekkjast', () => {
  ['jan', 'feb', 'mar', 'apr', 'maí', 'jún', 'júl', 'ágú', 'sep', 'okt', 'nóv', 'des'].forEach((m, i) =>
    assert.strictEqual(iso(uti.dagur('S0001 · næsta 5. ' + m + ' 2027')), '2027-' + (i + 1) + '-5', m));
});
test('raðnúmer eða tómur texti verður aldrei dagsetning', () => {
  for (const t of ['', 'AE20260908-0019', 'S0001 1. des 2026']) assert.strictEqual(uti.dagur(t), null, t);
});
test('skoðunarmánuður les bæði „Skoðun Desember" (403) og „📅 Des" (199 í síma)', () => {
  assert.strictEqual(uti.man('Skoðundesember'), 12);
  assert.strictEqual(uti.man('Skoðun Apríl'), 4);
  assert.strictEqual(uti.man('📅 Des'), 12);
  assert.strictEqual(uti.man('📅 Maí'), 5);
  assert.strictEqual(uti.man('📅 mánuður?'), 0);
  assert.strictEqual(uti.man('Skoðunmánuður?'), 0);
  assert.strictEqual(uti.man(''), 0);
});
test('mánaðarpilla brunakerfis (470) ræður aldrei mánuði slökkvitækja', () => {
  assert.match(P500, /sel\(m, '\.sk-month-pill:not\(\.b470-bk\)'\)/);
});
