// Prófíllinn hoppar ekki þegar gögn berast seint (24.12.2026, regla 5 í „Stöðugt viðmót“).
// Mælt: merki og kassar þjónustanna, Viðskipti og Samskipti bárust 0,5–3 s á eftir hausnum og ýttu öllu niður.
// Þjónustur staðarins eru þegar í minni (312 CanonStadur), svo plássið er tekið frá strax með „Sæki…“.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), vm = require('vm');
const lesa = (f) => fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', f), 'utf8').replace(/\r\n/g, '\n');
const P500 = lesa('500-profill-i.js'), P462 = lesa('462-stodug-opnun.js');

/* klippir fallið `nafn` út úr plástrinum (lokast á „\n  }\n“ í sömu inndrætti); tómt ef það er ekki til */
function fall(nafn) {
  const i = P500.indexOf('\n  function ' + nafn + '(');
  if (i < 0) return '';
  const lina = P500.slice(i + 1, P500.indexOf('\n', i + 1));
  if (/\}\s*$/.test(lina)) return lina + '\n';
  return P500.slice(i + 1, P500.indexOf('\n  }\n', i) + 4) + '\n';
}
const lina = (re) => (re.exec(P500) || [''])[0] + '\n';

function heimur({ thjonustur, tolva = true, fyrir = 100, ifluga = 0 } = {}) {
  const kodi = [
    lina(/^ {2}var MAN = .*$/m), lina(/^ {2}var MAN_STUTT = .*$/m),
    ['esc', 'tugir', 'tv', 'dmy', 'dd', 'fx', 'kr', 'manStada', 'manPilla', 'manBordi', 'bkStada', 'bkMerki', 'udStada', 'udMerki', 'stMerki', 'saekiMerki', 'saekiKassi', 'bidurEnn', 'vaentanlegt', 'kpi'].map(fall).join(''),
    'var BID_MS = 8000, BID_MEST = 25000, _iFlugi = 0, _bidFra = Date.now() - ' + fyrir + ', RestSamnyting = window.RestSamnyting;',
    'uti.kpi = kpi; uti.bkMerki = bkMerki; uti.udMerki = udMerki; uti.vaent = typeof vaentanlegt === "function" ? function (d) { return vaentanlegt(d, 1, Date.now()); } : function () { return {}; };'
  ].join('\n');
  const uti = {};
  const window = { RestSamnyting: { tolur: () => ({ ifluga }) }, _currentCompanyId: 1, CanonStadur: { rowOf: () => ({ reikningur_ar: new Date().getFullYear() }), thjonusturOf: () => thjonustur || [] } };
  const document = { documentElement: { getAttribute: (a) => (a === 'data-thm-preset' && tolva ? 'brunastal' : null), classList: { contains: () => false } }, body: { classList: { contains: () => false } } };
  vm.runInNewContext(kodi, { window, document, uti, Date, Math, Object, Array, String, JSON, console });
  return { ...uti, window };
}
const tomt = () => ({ gerdir: { 'Léttvatn 6 L': 3 }, thj: [], kerfi: [], hreyf: [], skjol: null, sam: null, bkc: null, bk: null, bkSk: null, bkEldra: null, sidast: '', naest: '', skodMan: '', utrunnin: 0, reykTeikn: 0, hreyfAlls: '' });
const heiti = (k) => Array.from(k, (x) => (/class="lb">([^<]+)</.exec(x) || [])[1]);
const AR = new Date().getFullYear();

test('fyrsta teikning ber þegar alla kassana sem gögnin fylla síðar — sami fjöldi, sama röð', () => {
  const h = heimur({ thjonustur: ['slokkvitaeki', 'brunavidvorunarkerfi', 'vatnsudakerfi'] });
  const d = tomt(); d.vaent = h.vaent(d);
  const fyrst = heiti(h.kpi(d));
  const s = tomt();
  s.bkc = { inspect_month: 9, unit_count: 10 }; s.kerfi = [{ heiti: 'Vatnsúðakerfi', hver: 'Okkar', stada: 'í lagi' }];
  s.thj = [{ heiti: 'Brunaslöngukefli', hver: 'Óvitað', stada: 'spyrja' }];
  s.hreyf = [{ teg: 'Slökkvitæki', dags: '01/02/' + AR, nr: 'R-1', upph: 1000, hluti: 0 }];
  s.skjol = { komin: 1, vinnsla: 0, vantar: 0, alls: 1 }; s.sam = { opin: { a: 'Ekkert ósvarað', b: '' }, tala: '3' };
  s.vaent = h.vaent(s);
  assert.deepStrictEqual(fyrst, heiti(h.kpi(s)));
  assert.strictEqual(fyrst.length, 6);
});

test('merkin í hausnum standa strax með „Sæki…“ og fullyrða ekkert um stöðuna', () => {
  const h = heimur({ thjonustur: ['brunavidvorunarkerfi', 'vatnsudakerfi'] });
  const d = tomt(); d.vaent = h.vaent(d);
  for (const [m, t] of [[h.bkMerki(d), 'BRUNAKERFISÞJÓNUSTA'], [h.udMerki(d), 'VATNSÚÐAKERFISÞJÓNUSTA']]) {
    assert.ok(m.includes(t), t + ' vantar í fyrstu teikningu');
    assert.match(m, /Sæki…/);
    assert.doesNotMatch(m, /Í lagi|Skoðað|óskoðað/);
  }
});

test('staður sem er ekki í þjónustunni fær engan staðgengil, og síminn ekki Skjöl-kassann', () => {
  const h = heimur({ thjonustur: ['slokkvitaeki'], tolva: false });
  const d = tomt(); d.vaent = h.vaent(d);
  assert.strictEqual(h.bkMerki(d), ''); assert.strictEqual(h.udMerki(d), '');
  assert.deepStrictEqual(heiti(h.kpi(d)), ['Slökkvitæki', 'Viðskipti ' + AR, 'Samskipti']);
});

test('það sem berst aldrei hverfur eftir 8 sekúndur — engin eilíf „Sæki…“', () => {
  const h = heimur({ thjonustur: ['slokkvitaeki', 'brunavidvorunarkerfi'], fyrir: 8100 });
  const d = tomt(); d.vaent = h.vaent(d);
  assert.doesNotMatch(h.kpi(d).join('') + h.bkMerki(d), /Sæki|sæki/);
});

test('462: athugasemdirnar (583) teiknast í sama tifi og hausinn, og síðari kaflar fá flipamerkið strax', () => {
  const kall = []; let vakt = null;
  const bordi = {}, main = { querySelector: (s) => (s === ':scope > .co-banner' ? bordi : null) };
  class MO { constructor(f) { vakt = f; } observe() {} disconnect() {} }
  const document = { getElementById: (i) => (i === 'companies-main' ? main : i === 'stodug-462' ? {} : null), addEventListener() {}, createElement: () => ({}), head: { appendChild() {} }, documentElement: {} };
  const window = { MutationObserver: MO, Prof2: { tikk: () => kall.push('500'), merkja: () => kall.push('merkja') }, AthPera583: { tikk: () => kall.push('583') } };
  vm.runInNewContext(P462, { window, document, location: { hash: '#company/1' }, MutationObserver: MO, setInterval() {}, setTimeout() {}, console, Prof2: window.Prof2, AthPera583: window.AthPera583 });
  vakt([]);
  assert.deepStrictEqual(kall, ['500', '583']);
  vakt([]);
  assert.deepStrictEqual(kall, ['500', '583', 'merkja']);
});

test('„Upplýsingar um úttekt“ (129) sést aldrei utan við sinn stað í tækjaflipanum', () => {
  assert.match(P500, /G \+ ' > #_ctc-notes,' \+ G \+ ' > #_ctc-section\{display:none!important\}'/);
});

test('staðgenglar standa lengur en 8 s meðan köll eru í flugi, en aldrei lengur en 25 s', () => {
  const bidur = (fyrir, ifluga) => { const h = heimur({ thjonustur: ['brunavidvorunarkerfi'], fyrir, ifluga }); return h.vaent(tomt()).bk; };
  assert.strictEqual(bidur(9000, 2), true, 'svar á leiðinni → plássið stendur');
  assert.strictEqual(bidur(9000, 0), false, 'ekkert á leiðinni → hverfur eins og áður');
  assert.strictEqual(bidur(26000, 2), false, 'aldrei endalaust „Sæki…“');
});
