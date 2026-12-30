// Útlitslota 24.12.2026: „Fleira" í síma (587), vistuð breidd á spjaldtölvu (382), gyllta merkið í Tilboðum (201/550)
// og takkarnir ofan á söluverðinu í Birgðum (36). Kóðinn er lesinn úr pöppunum og keyrður með lágmarks-DOM.
//   node --test test/simi-fleira.test.cjs
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const lesa = (s) => { try { return fs.readFileSync(path.join(__dirname, '..', s), 'utf8').replace(/\r\n/g, '\n'); } catch (_) { return ''; } };
const P = 'js/patches/';

// ── 587: hjálparinn sjálfur ──────────────────────────────────────────
function hermir() {
  const src = lesa(P + '587-simi-fleira.js');
  assert.ok(src, '587-simi-fleira.js vantar');
  const hl = {}, stillt = [], stilar = [];
  let gildi = {};
  const senda = (nafn, detail) => (hl[nafn] || []).forEach((f) => f({ detail }));
  const hnutur = (attr, synilegur) => ({ attr, dataset: { fleira: attr['data-fleira'] }, getClientRects: () => (synilegur ? [1] : []), getAttribute: (k) => attr[k],
    setAttribute(k, v) { attr[k] = v; }, querySelectorAll() { return this.born || []; }, closest(s) { return s === '[data-fleira]' && attr['data-fleira'] ? this : null; } });
  const takki = hnutur({ 'data-fleira': 'birgdir', 'aria-expanded': 'false' }, true);
  const rot = hnutur({ 'data-fl-rot': 'birgdir', 'data-fl': '0' }, true); rot.born = [takki];
  const ctx = {
    console, String, document: { addEventListener: (n, f) => (hl[n] = hl[n] || []).push(f), querySelectorAll: (s) => (s === '[data-fl-rot="birgdir"]' ? [rot] : []), createElement: () => ({}), head: { appendChild: (s) => stilar.push(s) } },
  };
  ctx.Vidmot = { lesaTaeki: (k, d) => (k in gildi ? gildi[k] : d), setjaTaeki: (k, v) => { gildi[k] = v; stillt.push([k, v]); senda('vidmot-breytt', { lykill: k + '@simi', gildi: v, heima: true }); } };
  ctx.window = ctx;
  vm.runInNewContext(src, ctx);
  return { SF: ctx.SimiFleira, takki, rot, stillt, css: stilar[0].textContent, smella: () => hl.click.forEach((f) => f({ target: takki })), annadTaeki: (v) => { gildi['fleira.birgdir'] = v; senda('vidmot-breytt', { lykill: 'fleira.birgdir@simi', gildi: v, heima: false }); } };
}

test('587: smellur opnar og lokar án endurteikningar og vistar í Vidmot, ekki í localStorage', () => {
  const h = hermir();
  assert.equal(h.SF.opid('birgdir'), false, 'lokað þar til opnað er');
  h.smella();
  assert.deepEqual(h.stillt, [['fleira.birgdir', true]]);
  assert.equal(h.rot.attr['data-fl'], '1');
  assert.equal(h.takki.attr['aria-expanded'], 'true');
  assert.match(h.SF.rot('birgdir'), /data-fl="1"/);
  h.smella();
  assert.equal(h.rot.attr['data-fl'], '0');
  assert.ok(!/localStorage/.test(lesa(P + '587-simi-fleira.js')));
});

test('587: val frá öðru tæki lætur opna síðu ekki hoppa', () => {
  const h = hermir();
  h.annadTaeki(true);
  assert.equal(h.rot.attr['data-fl'], '0', 'sýnileg síða stendur kyrr');
  assert.match(h.SF.rot('birgdir'), /data-fl="1"/, 'næsta teikning les nýja valið');
});

test('587: aðeins í mjóum síma — takkinn er falinn annars staðar og ekkert felst þar', () => {
  const css = hermir().css, i = css.indexOf('@media (max-width:760px){');
  assert.ok(i > 0);
  assert.match(css.slice(0, i), /\.fl-takki[^{]*\{display:none!important\}/);
  assert.ok(!/fl-falid/.test(css.slice(0, i)), 'fl-falid má ekki fela neitt utan símans');
  assert.match(css.slice(i), /\[data-fl="0"\] \.fl-falid[^{]*\{display:none!important\}/);
  assert.match(css.slice(i), /min-height:44px/);
});

test('587 hleðst í index.html á eftir Vidmot', () => {
  const h = lesa('index.html');
  assert.ok(h.indexOf('587-simi-fleira.js') > h.indexOf('472-vidmot.js'));
});

// ── Síðurnar: ekkert fjarlægt, virk sía eða flipi felst aldrei ────────
test('Birgðir: aukaflipar og aukatakkar eru undir „Fleira", virki flipinn aldrei', () => {
  const s = lesa(P + '36-stock-management.js');
  assert.match(s, /const fal = virk => virk \? '' : ' fl-falid';/);
  for (const v of ['iPant', '_giskFilter', 'iInnfl', 'iSamk']) assert.ok(s.includes('stk-hamar${fal(' + v + ')}'), v);
  for (const k of ['Stock.exportCsv()', 'Stock._lagmarkTillaga()']) assert.match(s, new RegExp('fl-falid" onclick="' + k.replace(/[.()]/g, '\\$&')), k + ' vantar');
  assert.ok(!/fl-falid" onclick="Stock\.openNew/.test(s), '„+ Ný" á alltaf að sjást');
  assert.ok(!/fl-falid" onclick="Vorutalning/.test(s), 'Talning er símaverk og á alltaf að sjást');
});

test('Tilboð: aukaform og verkfæri eru undir „Fleiri form og verkfæri", föstu takkarnir fjórir og aðalformið sjást', () => {
  const s = lesa(P + '201-tilbod-hub.js');
  assert.match(s, /aukaLyklar\(false\)\.map\(k => ny\('_th-new-x-' \+ k, [^\n]*, true\)\)/);
  // 30.12.2026: form skráð með `fremst` (heildarsamningurinn, 602) er aðalform og felst ekki í síma.
  assert.match(s, /aukaLyklar\(true\)\.map\(k => ny\('_th-new-x-' \+ k, [^\n]*AUKA\[k\]\.titill\)\)/);
  assert.match(s, /<div class="th-tolhop fl-falid">/);
  for (const id of ['bk', 'sl', 'sv', 'mn']) { const l = s.split('\n').find((x) => x.includes("ny('_th-new-" + id + "'")); assert.ok(l && !/, true\)/.test(l), id); }
});

test('Hreyfingarlisti: upprunasían felst aldrei á meðan hún er virk; tveir dálkar í síma', () => {
  const s = lesa(P + '167-hreyfingarlisti.js');
  assert.ok(s.includes("<div class=\"hl2-uppr${_state.uppr ? '' : ' fl-falid'}\">"));
  assert.match(s, /_hr-csv hl2-malm fl-falid/);
  const m = s.slice(s.indexOf("'@media (max-width:760px){'"));
  assert.match(m, /hl2-uppr\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
});

test('Leiðsögn: valdar síur og staðir án hnita standa í síulínunni', () => {
  const s = lesa(P + '161-leidsogn.js');
  const i = s.indexOf('  function siurTexti() {'); assert.ok(i > 0, 'siurTexti vantar');
  const kodi = s.slice(i, s.indexOf('\n  }\n', i) + 4);
  const f = (state, an) => vm.runInNewContext('const MONTHS_IS_SHORT=["Jan","Feb","Mar","Apr"];' + kodi + ';siurTexti()', { _state: state, _anHnita: an });
  assert.equal(f({ year: 'all', flokkur: 'all', months: [] }, 0), 'Allt');
  assert.equal(f({ year: '2026', flokkur: 'aridandi', months: [3, 1] }, 2), '2026 · Áríðandi · Jan, Mar · 2 án hnita');
  for (const r of ['chip', 'month', 'city', 'akstur']) assert.ok(s.includes('id="_lds-' + r + '-row" class="fl-falid"'), r);
});

test('Fyrirtæki í þjónustu: „Sýna meira" gildir líka í venjulegum síma og valið fer í Vidmot', () => {
  const s = lesa(P + '563-simi-toflur.js');
  assert.match(s, /'@media \(max-width:760px\)\{' \+ efriFelld\(M\)\.join\(''\)/);
  assert.match(s, /\.\.\.efriFelld\(S\)/);
  assert.match(lesa(P + '414-ars-efri-a.js'), /Vidmot\.setjaTaeki\('ars\.efriOpid'/);
});

// ── 382: vistuð tölvubreidd á spjaldtölvu ────────────────────────────
test('382: vistuð breidd er takmörkuð við foreldrið í spjaldtölvu og snertir ekki tölvuglugga', () => {
  const s = lesa(P + '382-ars-simi-samraemi.js');
  const i = s.indexOf('    // 4 — '), a = s.indexOf('try {', i), b = s.indexOf('} catch (_) {}', a);
  const max = (s.match(/const SPJALD_MAX = (\d+);/) || [])[1];
  assert.ok(+max >= 1112 && +max < 1280, 'mörkin eiga að ná iPad á hlið en ekki tölvuglugga: ' + max);
  const stil = (o) => ({ getPropertyValue: (p) => o[p] || '' });
  const pe = { sheet: { cssRules: [{ selectorText: '#view-tilbodhub div.th-wrap', style: stil({ width: '1370px' }) }, { selectorText: '#view-x .litid', style: stil({ width: '200px' }) }] } };
  const ut = vm.runInNewContext('let ut="";const SPJALD_MAX=' + max + ';' + s.slice(a, b) + '} catch (e) { throw e }; ut', { pe });
  assert.ok(ut.includes('@media (max-width:' + max + 'px){html:root #view-tilbodhub div.th-wrap{width:min(1370px,100%) !important}}'), ut);
  assert.ok(!ut.includes('.litid'));
});

// ── 201 + 550: merkið í listanum ─────────────────────────────────────
test('Tilboð: stutt merki í listanum, fullt heiti í title, dálkur sem ber það', () => {
  const s = lesa(P + '201-tilbod-hub.js'), k = lesa(P + '550-thjonustusamningar.js');
  assert.ok(s.includes('title="${esc(tm.label)}">${esc(tm.merki || tm.label)}'));
  const merki = [...k.matchAll(/merki: '([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(merki.sort(), ['Brunakerfissamningur', 'Slökkvitækjasamningur']);
  assert.match(k, /label: K\.heiti, merki: K\.merki/);
  assert.match(s, /grid-template-columns:170px minmax\(0,1fr\) auto auto/);
});

// ── 36: takkarnir ofan á söluverðinu ─────────────────────────────────
test('Birgðir: birgjadálkurinn víkur þegar taflan er þrengri en 1.500 px, svo takkarnir liggi ekki yfir verðreitum', () => {
  const s = lesa(P + '36-stock-management.js');
  assert.match(s, /container-type:inline-size;container-name:stk/);
  assert.match(s, /@container stk \(max-width:1500px\)/);
  assert.match(s, /class="stk-birgir-undir"/);
});
