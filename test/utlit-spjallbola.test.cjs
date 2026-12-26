// Spjallbólan (344) má ekki liggja ofan á aðgerðadálkum borðanna á tölvu (24.12.2026): hún á heima í verkfæraröndinni
// neðst í hliðarstikunni, við hlið „Spyrja sérfræðing" (494). Sími og öpp raða henni áfram sjálf (528/524).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const src = fs.readFileSync(path.join(__dirname, '..', 'js/patches/344-adstodarmadur.js'), 'utf8').replace(/\r\n/g, '\n');

function keyra() {
  const byId = {}, baett = [];
  const stak = (tag) => ({ tag, attrs: {}, set id(v) { this._id = v; byId[v] = this; }, get id() { return this._id; },
    setAttribute(k, v) { this.attrs[k] = v; }, addEventListener(e, f) { this['on' + e] = f; } });
  const document = { readyState: 'complete', getElementById: (i) => byId[i] || null, createElement: stak,
    head: { appendChild: (e) => baett.push(e) }, body: { appendChild: (e) => baett.push(e) }, addEventListener() {} };
  const ctx = { document, console: { log() {} }, localStorage: { getItem() { return null; } }, matchMedia: () => ({ matches: false }), setTimeout() {} };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(src, ctx);
  return { css: byId['_ad-css'].textContent, takki: byId['_ad-fab'] };
}

test('bólan er innan 220 × 44 px randarinnar neðst í hliðarstikunni á tölvu', () => {
  const { css } = keyra();
  const m = css.match(/@media \(min-width:901px\)\{html([^{]*) #_ad-fab\{left:(\d+)px;right:auto;bottom:(\d+)px;width:(\d+)px;height:(\d+)px/);
  assert.ok(m, 'tölvureglan vantar');
  const [, sel, l, b, w, h] = m;
  assert.ok(+l >= 163 && +l + +w <= 220, 'á að rúmast milli „Spyrja sérfræðing" (endar í 163) og brúnar stikunnar (220)');
  assert.ok(+b + +h <= 44, 'á ekki að ná upp á notandaplötuna');
  assert.match(sel, /:not\(\[data-viewmode="mobile"\]\)/);   // 980 px símasíðan er líka breiðari en 900 px
  assert.match(sel, /body:not\(\.appmode\)/);
});

test('bólan er áfram til, með heiti og smelli, og falin á Sölu', () => {
  const { css, takki } = keyra();
  assert.equal(typeof takki.onclick, 'function');
  assert.match(takki.attrs['aria-label'], /Aðstoðarmaður/);
  assert.match(css, /html\.syn-sala:not\(#_h\) #_ad-fab\{display:none!important\}/);
});
