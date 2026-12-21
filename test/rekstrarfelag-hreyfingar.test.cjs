// Hreyfingar-flipinn á prófíl rekstrarfélags (585): sama solur-ledger og þjónustugáttin notar fyrir félagið, hér
// samanlagt fyrir ALLAR byggingar félagsins í einu. Keyrsla:
//   node --test test/rekstrarfelag-hreyfingar.test.cjs
//
// AF HVERJU: Agnar (beiðni #224, skjáskot af korti Bílabúð Benna-hópsins): „geturðu líka sett inn hreyfingarlistann
// fyrir heildar rekstrarfélögin, eins og er í þjónustugáttinni hjá rekstrarfélögum". Það sem má aldrei bila:
// (1) staðan á hverri færslu (greitt/ógreitt/kredit/ógilt/drög) fylgir sömu reglu og 167-hreyfingarlisti.js og
// Kröfu yfirlit — drög og ógild teljast aldrei með í upphæðunum, (2) kredit er neikvætt í upphæðardálkinum,
// (3) texti úr grunni er alltaf escape-aður, (4) flipinn er tengdur í 175 og skriftan í index.html.
// Gögnin hér eru TILBÚIN — engin raunveruleg kjör eða sala viðskiptavinar eiga heima í opinberu repói.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ROT = path.join(__dirname, '..');
const les = (p) => fs.readFileSync(path.join(ROT, p), 'utf8');

function hlada() {
  const noop = () => {};
  const w = { console: { log: noop, warn: noop } };
  w.window = w; w.self = w;
  vm.createContext(w);
  vm.runInContext(les('js/patches/585-rekstrarfelag-hreyfingar.js'), w, { filename: '585-rekstrarfelag-hreyfingar.js' });
  return w;
}
const W = hlada(), H = W.RekfHreyfingar;

test('modúllinn er til og ber opna/html/reikna/stadaRow', () => {
  assert.equal(typeof H, 'object');
  assert.equal(typeof H.opna, 'function');
  assert.equal(typeof H.html, 'function');
  assert.equal(typeof H.reikna, 'function');
  assert.equal(typeof H.stadaRow, 'function');
});

test('stadaRow: greitt/ógreitt/kredit/ógilt/drög sömu reglu og 167-hreyfingarlisti.js', () => {
  assert.equal(H.stadaRow({ status: 'final', paid_at: '2026-01-02' }), 'greitt');
  assert.equal(H.stadaRow({ status: 'final', greitt_med: 'reikningur' }), 'ogreitt');
  assert.equal(H.stadaRow({ status: 'final', greitt_med: 'greitt_sidar' }), 'ogreitt');
  assert.equal(H.stadaRow({ status: 'final', is_credit: true, samtals: 1000 }), 'kredit');
  assert.equal(H.stadaRow({ status: 'void' }), 'ogilt');
  assert.equal(H.stadaRow({ status: 'drog', greitt_med: 'kort' }), 'drog');
  // kreditfærsla sem er ekki final (t.d. drög að kreditnótu) telst ekki sem gild kredit
  assert.equal(H.stadaRow({ status: 'drog', is_credit: true }), 'ogilt');
});

test('reikna: samtölur telja aðeins greitt/ógreitt/kredit — drög eru hvorki talin né birt', () => {
  const d = {
    ktNafn: { '1234567890': 'Hús A', '2234567890': 'Hús B' },
    idNafn: { 11: 'Hús A', 22: 'Hús B' },
    rows: [
      { id: 1, num: 'R-1', customer_id: 11, samtals: 10000, status: 'final', paid_at: '2026-01-05', created_at: '2026-01-01' },
      { id: 2, num: 'R-2', customer_id: 22, samtals: 5000, status: 'final', greitt_med: 'reikningur', created_at: '2026-01-02' },
      { id: 3, num: 'R-3', customer_id: 11, samtals: 2000, status: 'final', is_credit: true, created_at: '2026-01-03' },
      { id: 4, num: 'R-4', customer_kt: '223-4567890', samtals: 7000, status: 'drog', greitt_med: 'kort', created_at: '2026-01-04' },
      { id: 5, num: 'R-5', customer_id: 99, samtals: 999, status: 'void', created_at: '2026-01-04' },
    ],
  };
  const r = H.reikna(d, 'allt');
  assert.equal(r.sum.greitt, 10000);
  assert.equal(r.sum.ogreitt, 5000);
  assert.equal(r.sum.kredit, 2000);
  assert.equal(r.sum.n, 3);               // drög (R-4) og ógilt (R-5) teljast ekki með
  // ógilda salan (R-5) er ekki tengd neinni byggingu og lendir undir 'Ótengt' — birtist en telur ekkert í summunni að ofan.
  assert.ok(r.byggNofn.includes('Hús A') && r.byggNofn.includes('Hús B') && r.byggNofn.includes('Ótengt'));
  assert.equal(r.byggNofn.length, 3);
  assert.equal(r.rows.length, 4);          // allt nema drögin (R-4)
});

test('reikna: bygging síuð eftir nafni og kt-tengd sala (enginn customer_id) finnur rétta byggingu', () => {
  const d = {
    ktNafn: { '2234567890': 'Hús B' },
    idNafn: { 11: 'Hús A' },
    rows: [
      { id: 1, num: 'R-1', customer_id: 11, samtals: 1000, status: 'final', paid_at: '2026-01-01', created_at: '2026-01-01' },
      { id: 2, num: 'R-2', customer_kt: '223456-7890', samtals: 3000, status: 'final', paid_at: '2026-01-02', created_at: '2026-01-02' },
    ],
  };
  const allt = H.reikna(d, 'allt');
  assert.equal(allt.rows.length, 2);
  const husB = H.reikna(d, 'Hús B');
  assert.equal(husB.rows.length, 1);
  assert.equal(husB.sum.greitt, 3000);
});

test('html: engar hreyfingar → skýr skilaboð í stað tómrar töflu, og texti er escape-aður', () => {
  const tomt = H.html({ rows: [], byggNofn: [], byggFjoldi: 0, sum: { greitt: 0, ogreitt: 0, kredit: 0, n: 0 } }, {});
  assert.match(tomt, /Engar hreyfingar fundust/);
  const r = {
    rows: [{ num: '<b>R-1</b>', customer_nafn: 'x', created_at: '2026-01-01', status: 'final', paid_at: '2026-01-01', samtals: 1000, greitt_med: 'kort' }],
    byggNofn: ['<script>Hús"&</script>'], byggFjoldi: 1, sum: { greitt: 1000, ogreitt: 0, kredit: 0, n: 1 },
  };
  const h = H.html(r, { sia: 'allt', _d: { idNafn: {}, ktNafn: {} } });
  assert.ok(!h.includes('<script>Hús'));
  assert.ok(h.includes('&lt;script&gt;'));
  assert.ok(!h.includes('<b>R-1</b>'));
});

test('flipinn er tengdur: hnappur, CSS-fela, rauf og kall í 175 + skriftan í index.html', () => {
  const s175 = les('js/patches/175-rekstrarfelog.js');
  assert.match(s175, /data-rft="hreyfingar"/);
  assert.match(s175, /\[data-rftab\]:not\(\[data-rftab="hreyfingar"\]\) \._rf_tab_hreyfingar\{display:none!important\}/);
  assert.match(s175, /_rf_hreyfingar_slot/);
  assert.match(s175, /RekfHreyfingar\.opna\(card,name,blds\)/);
  assert.match(les('index.html'), /js\/patches\/585-rekstrarfelag-hreyfingar\.js\?v=/);
});
