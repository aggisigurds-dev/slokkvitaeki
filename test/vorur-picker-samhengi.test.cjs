// Vöruvalið (117) í síma — samhengi, einingar og hvaða köll fá samhengi (17.12.2026, verk „Einfalda Verkspjald og vöruval í síma").
//   · Úttekt: Skilti · Slökkvitæki · Uppáhald · Allt.   Verkstæði (tæki): Varahlutir · Þjónusta · Allt.
//   · Samhengislaus köll (sala, verðlistar, afsláttarhópar …) halda gömlu hegðuninni: valglugginn lokast fyrst, svo kemur kallið.
//   · Verkstæðis- og úttektarköllin senda samhengi (annars fá þau ekki flýtisíurnar og „Vistun heppnaðist" bið).
// Kóðinn er lesinn úr pöppunum sjálfum; öll gögn eru tilbúin.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const lesa = (s) => fs.readFileSync(path.join(__dirname, '..', s), 'utf8').replace(/\r\n/g, '\n');

function hladaVali() {
  const ctx = { console, URL, location: { href: 'https://slokkvitaeki.netlify.app/' }, localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} } };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(lesa('js/patches/117-vorur-picker.js'), ctx);
  return ctx.window.VorurPicker;
}

test('117: eining verðsins er lesin úr heitinu, annars stykki', () => {
  const V = hladaVali();
  assert.equal(V.unitOf({ nafn: 'Vinna pr. Klst.' }), 'klst');
  assert.equal(V.unitOf({ nafn: 'Double tape pr. M.' }), 'm');
  assert.equal(V.unitOf({ nafn: 'Leiga — Kolsýrutæki CO₂ 5 kg, á dag' }), 'dag');
  assert.equal(V.unitOf({ nafn: 'Akstur' }), 'ferð');
  assert.equal(V.unitOf({ nafn: 'Þrýstimælir' }), 'stk');
  assert.equal(V.unitOf({ nafn: 'Duft 6 kg. ABC hleðsla' }), 'stk');
});

test('117: flýtisíur eftir samhengi — úttekt og verkstæði', () => {
  const S = hladaVali().samhengi();
  assert.deepEqual(Array.from(S.inspection.chips, (c) => c[0]), ['sign', 'ext', 'fav']);
  assert.deepEqual(Array.from(S.workshop.chips, (c) => c[0]), ['parts', 'service']);
  // fyrstu flokkarnir í yfirlitinu eru þeir sem eiga við — heitin eru þau sem eru í vorur.flokkur
  assert.equal(S.workshop.cats[0], 'Varahlutir');
  assert.equal(S.workshop.cats[1], 'Þjónusta');
  assert.equal(S.inspection.cats[0], 'Skilti, ljós og miðar');
  assert.equal(S.inspection.cats[1], 'Slökkvitæki');
});

test('117: Enter á síma felur lyklaborðið en bætir engu við; flokkar og Loka-takki eru til', () => {
  const src = lesa('js/patches/117-vorur-picker.js');
  assert.match(src, /dlg\.hasAttribute\('data-phone'\)\) \{ search\.blur\(\); return; \}/, 'Enter á síma á að fella lyklaborðið');
  assert.match(src, /class="vp-close"[^>]*>.*Loka<\/button>/, 'Loka-takkinn ber texta, ekki bara ×');
  assert.match(src, /data-cat=/, 'flokkarnir eru samandregnir í yfirlitinu');
});

test('köll úr úttekt og verkstæði senda samhengi inn í sameiginlega valgluggann', () => {
  assert.match(lesa('js/patches/78-counter-workshop-redesign.js'), /context: 'workshop', label/);
  assert.match(lesa('js/patches/269-verkstaedi-loaned.js'), /context: 'workshop', label/);
  assert.match(lesa('js/patches/129-company-total-cost.js'), /context: 'inspection'/);
});

test('0 % VSK helst á línunni sem verkstæðið skráir (ekki sjálfkrafa 24 %)', () => {
  assert.doesNotMatch(lesa('js/patches/269-verkstaedi-loaned.js'), /Number\(prod\.vsk_prosenta\) \|\| 24/);
});

test('430: „N tæki eftir" og „Senda í afgreiðslu" fyrir neðan síma-dálkinn', () => {
  const src = lesa('js/patches/430-verkspjald.js');
  assert.match(src, /const eftirTexti = n => n \+ ' tæki eftir'/);
  assert.match(src, /class="vsp-bar"/);
  // röndin er aðeins til á verkstæðisskrefinu (sk === 1) og aðeins sýnd á síma
  assert.match(src, /\(sk === 1 \? barHtml\(t\) : ''\)/);
  assert.match(src, /\.ph,\.vsp-bar\{display:none\}/);
  assert.match(src, /\.ov\[data-phone\] \.vsp-bar\{display:flex/);
});
