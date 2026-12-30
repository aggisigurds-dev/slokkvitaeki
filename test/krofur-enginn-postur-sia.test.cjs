// „✉ Enginn póstur" í Kröfu yfirliti (166, 21.12.2026): hvaða afhendingarstaða telst „fór hvorki rafrænt né í pósti".
// Fallið er sótt ÚR patch-skránni sjálfri (ekki afrit) og keyrt á hverri stöðu sem /api/rafraent-stada skilar.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '166-krofu-yfirlit.js'), 'utf8');
const m = /function enginPosturSala\(s\) \{[\s\S]*?\n  \}\n/.exec(src);

function bua(afh, netfangFyrir) {
  const _state = { afh: new Map(Object.entries(afh)) };
  const afhNetfang = (s) => netfangFyrir[s.id] || '';
  return new Function('_state', 'afhNetfang', m[0] + '\nreturn enginPosturSala;')(_state, afhNetfang);
}
const sala = (id, extra) => Object.assign({ id, krafa_sent_at: '2026-12-01T10:00:00Z' }, extra);

test('fallið finnst í patch-skránni', () => { assert.ok(m, 'enginPosturSala vantar í 166'); });

test('flokkun: aðeins það sem hvorki fór rafrænt né í pósti telst með', () => {
  const f = bua({
    1: { s: 'hafnad', postur: false },   // ⚠ Fór ekki
    2: { s: 'hafnad', postur: null },    // ⚠ Hafnað (óvíst um póst) — talið með
    3: { s: 'hafnad', postur: true },    // ✉ Fór í pósti
    4: { s: 'sent', postur: true },      // ✉ Sent
    5: { s: 'bidur', postur: null },     // ⏳ Óstaðfest — Payday tók við rafræna
    6: { s: 'drog', postur: null },      // drög sem fóru aldrei
    7: { s: 'sleppt', postur: null },    // ekki rafrænt, ekkert netfang
    8: { s: 'sleppt', postur: null },    // ekki rafrænt, netfang skráð → fór í pósti
    9: { s: 'othekkt', postur: null },   // eldra en 14.09 / ekki um Payday — óþekkt
  }, { 8: 'a@b.is' });
  const nidurstada = {};
  for (let id = 1; id <= 9; id++) nidurstada[id] = f(sala(id));
  assert.deepStrictEqual(nidurstada, { 1: true, 2: true, 3: false, 4: false, 5: false, 6: true, 7: true, 8: false, 9: false });
});

test('ósend krafa, óþekkt staða og tómt skyndiminni teljast aldrei með', () => {
  const f = bua({ 1: { s: 'hafnad', postur: false } }, {});
  assert.strictEqual(f({ id: 1 }), false, 'ósend sala (engin krafa_sent_at)');
  assert.strictEqual(f(sala(2)), false, 'engin staða til');
  const tomt = new Function('_state', 'afhNetfang', m[0] + '\nreturn enginPosturSala;')({ afh: null }, () => '');
  assert.strictEqual(tomt(sala(1)), false, 'skyndiminni ekki sótt');
});

test('sían er tengd: hnappur í báðum útlitum, vistast á þjón, sækir allt', () => {
  assert.match(src, /epChipHtml\('kym-ep'\)/, 'hnappur í Miðakerfinu');
  assert.match(src, /epChipHtml\('filter-chip'/, 'hnappur í síma/töflu');
  assert.match(src, /Vidmot\.setja\(EP_V/, 'valið vistast á þjóninn');
  assert.match(src, /afhSaekjaAllt\(\)/, 'sækir stöðu ALLRA sendra krafna, ekki bara teiknaðra');
  assert.match(src, /_state\.afh = null;\s*\n\s*_state\.afhAlltSott = false/, 'ný sókn núllstillir');
  // Gildra (mæld á lifandi síðu 21.12.2026): afhSaekjaAllt kallar render() og render() kallar afhSaekjaAllt — án bið klárast fullt skyndiminni
  // samstillt, innri teikningin sýnir listann og ytri skrifar „Sæki…" yfir hann.
  const f = /async function afhSaekjaAllt\(\) \{[\s\S]*?\n  \}\n/.exec(src);
  assert.ok(f, 'afhSaekjaAllt vantar');
  assert.ok(f[0].indexOf('await Promise.resolve()') > 0 && f[0].indexOf('await Promise.resolve()') < f[0].lastIndexOf('render()'), 'sóknin verður að bíða eitt tif áður en hún getur kallað render()');
});
