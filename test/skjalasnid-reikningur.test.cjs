// Reikningur, kreditreikningur og tilboð úr söluborðinu (10) og reiknings-PDF-ið (233) í nýja skjalasniðinu (604) — 30.12.2026.
// Keyrsla: node --test test/skjalasnid-reikningur.test.cjs. Öll nöfn, kennitölur og tölur hér eru tilbúin; ekkert fer á netið né í grunn.
// (Kennitala SELJANDANS er sú sem kóðinn ber sjálfur sem varagildi; lesarinn síar hana frá.)
//
// VARIN LEIÐ (peningar). Það sem prófin verja:
//   1. HVER TALA OG HVER TEXTI ER ÓBREYTTUR. Gamla skjalið og nýja skjalið eru smíðuð úr sömu sölu og borin saman: mengi allra talna er
//      eins, hver textabútur gamla skjalsins finnst í því nýja, og línur, samtölur og reitir standa í sömu röð með sömu gildum.
//      Samanburðurinn er sjálfur prófaður: hann fellur þegar ein tala hverfur eða breytist.
//   2. TEXTALAG PDF-skjalsins (233) ber sömu línur og gamla jsPDF-skjalið skrifar, í sömu röð og sömu mynd, svo lesararnir
//      (tools/reikningur-lokaathugun.cjs `lesaReikningsTexta`, tools/lesa-uttektarreikninga.cjs, Drive-lesarar Brunahólfs) lesi sama
//      númer, sömu kennitölu, sömu upphæð, „vegna"-línuna og starfsmanninn.
//   3. VARALEIÐIN: án sniðsins, með neyðarrofanum (app_settings.skjalasnid.gamalt) eða þegar smíðin/teikningin bregst fer GAMLA skjalið út
//      og `logProblem` skráir það. Reikningur stoppar aldrei á útlitinu. Vörnin gegn tómum reikningi kastar eins og áður.
//   4. Skilagildin halda sér: render/renderFromSale skila true/false og skrifa heilt skjal í gluggann, buildInvoiceBlob skilar Blob.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROT = path.join(__dirname, '..');
const les = p => fs.readFileSync(path.join(ROT, p), 'utf8');
const s602 = les('js/patches/602-brunavarnasamningur.js'), s604 = les('js/patches/604-skjalasnid.js');
const s10 = les('js/patches/10-sala-receipt-redesign.js'), s233 = les('js/patches/233-uttekt-pdf-autosave.js');
const { lesaReikningsTexta, fastirReitir } = require('../tools/reikningur-lokaathugun.cjs');

// ───────────────────────────── umhverfi ─────────────────────────────
// Einn hlutur er bæði `window` og hnattrænt svið, eins og í vafra (233 les `AppSettings` og `SalaInvoice` án `window.`).
// o.an604 / o.an602: sniðið ekki hlaðið · o.stillingar: app_settings · o.logo: merkið hleðst (annars bregst það, eins og án nets).
// Það sem gervi-pdfBlob skilar: Blob-líkur hlutur með raunhæfa stærð (233 hafnar tómu skjali).
const NYTT_PDF = { size: 250 * 1024, type: 'application/pdf' };
function gluggi(o) {
  o = o || {};
  const hnutur = () => ({ style: {}, appendChild() {}, setAttribute() {}, remove() {}, getContext: () => ({ drawImage() {} }), toDataURL: () => 'data:image/png;base64,AAAA' });
  const vandamal = [], skra = { rit: [], sidur: 1, myndir: 0 }, fangad = {};
  class GerviMynd { set src(_) { setImmediate(() => (o.logo ? this.onload && this.onload() : this.onerror && this.onerror())); } get naturalWidth() { return 600; } get naturalHeight() { return 200; } }
  // Gervi-jsPDF: skráir hvern streng með stað, síðu og letri. splitTextToSize brýtur á orðamörkum (um 43 stafir í 76 mm), eins og sú raunverulega.
  class GerviPdf {
    constructor() { this.still = 'normal'; this.st = 16; this.sida = 1; skra.rit = []; skra.sidur = 1; skra.myndir = 0; }
    setFont(f, s) { if (s) this.still = s; return this; }
    setFontSize(n) { this.st = n; return this; }
    setTextColor() { return this; } setDrawColor() { return this; } setLineWidth() { return this; } line() { return this; }
    addImage() { skra.myndir++; return this; }
    addPage() { this.sida++; skra.sidur = this.sida; return this; }
    text(t, x, y, op) { skra.rit.push({ t, x, y, h: !!(op && op.align === 'right'), sida: this.sida, still: this.still, st: this.st }); return this; }
    splitTextToSize(t, w) {
      const hamark = Math.max(8, Math.floor(w / 1.75)), ut = [];
      String(t).split('\n').forEach(mgr => { let l = ''; mgr.split(' ').forEach(ord => { if (l && (l + ' ' + ord).length > hamark) { ut.push(l); l = ord; } else l = l ? l + ' ' + ord : ord; }); ut.push(l); });
      return ut;
    }
    output() { return 'GAMALT-PDF'; }
  }
  const st = o.stillingar || {};
  const w = {
    addEventListener() {}, location: { origin: 'https://example.is' }, logProblem: (k, t) => vandamal.push(k + ': ' + t),
    AppSettings: { path: l => String(l).split('.').reduce((a, k) => (a == null ? a : a[k]), st) },
    Companies: { list: o.felog || [] }, POS: { getState: () => null }, jspdf: { jsPDF: GerviPdf }, Image: GerviMynd,
    document: { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], createElement: hnutur, addEventListener() {}, dispatchEvent() {}, head: hnutur(),
      documentElement: { dataset: {}, appendChild() {} }, body: { classList: { contains: () => false }, appendChild() {} } },
    console: { log() {}, warn() {}, error() {} }, setTimeout: () => 0, clearTimeout() {}, Promise, Date, URL, Blob, atob, btoa, CustomEvent: function () {},
    fetch: () => Promise.reject(new Error('ekkert net í prófi')),
  };
  w.window = w;
  vm.createContext(w);
  if (!o.an602) vm.runInContext(s602, w);
  if (!o.an604) vm.runInContext(s604, w);
  vm.runInContext(s10, w);
  vm.runInContext(s233, w);
  if (w.Skjalasnid && !o.alvoruPdf) w.Skjalasnid.pdfBlob = async (html, op) => { fangad.html = html; fangad.o = op; fangad.kall = (fangad.kall || 0) + 1; if (o.pdfVilla) throw new Error(o.pdfVilla); return NYTT_PDF; };
  return { w, vandamal, skra, fangad };
}
const GAMALT = { stillingar: { skjalasnid: { gamalt: true } } };
const med = (a, b) => { const o = Object.assign({}, a, b); o.stillingar = Object.assign({}, (a || {}).stillingar, (b || {}).stillingar); return o; };

// ───────────────────────────── lestur úr HTML ─────────────────────────────
const af = h => String(h).replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const slett = t => af(String(t).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const beint = h => String(h).replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/data:[^"')]+/g, '');
const anLes = h => String(h).replace(/<span class="les">[\s\S]*?<\/span>/g, '');
const butar = h => beint(h).split(/<[^>]+>/).map(x => af(x).replace(/\s+/g, ' ').trim()).filter(Boolean);
const tolur = t => String(t).match(/[−-]?\d+(?:[.,]\d+)*/g) || [];
const telja = l => l.reduce((o, x) => (o[x] = (o[x] || 0) + 1, o), {});
const oll = (h, re) => { const ut = []; let m; while ((m = re.exec(h))) ut.push(m); return ut; };
const bolur = h => { const i = h.indexOf('<body>'); return i < 0 ? h : h.slice(i); };
const blad = h => { const i = h.indexOf('<div class="sheet">'); assert.ok(i >= 0, 'gamla skjalið ber .sheet'); return h.slice(i); };

// Almenni samanburðurinn (bæði skjölin): gamlir textabútar → nýr sýnilegur texti. Skilar lista af frávikum; tómur = allt stemmir.
function beraSaman(gamlirButar, nyttHtml) {
  const fravik = [], nt = slett(beint(anLes(bolur(nyttHtml))));
  gamlirButar.forEach(b => { if (!nt.includes(b)) fravik.push('texta vantar: ' + b.slice(0, 70)); });
  const g = telja(tolur(gamlirButar.join(' '))), n = telja(tolur(nt));
  Object.keys(g).forEach(k => { if ((n[k] || 0) < g[k]) fravik.push('tölu vantar: ' + k + ' (' + g[k] + ' í gamla, ' + (n[k] || 0) + ' í nýja)'); });
  Object.keys(n).forEach(k => { if (!g[k]) fravik.push('ný tala: ' + k); });
  return fravik;
}

// ───────────────────────────── gervisölur ─────────────────────────────
const KT = '000000-0000';
const lina = o => Object.assign({ qty: 1, desc: 'Yfirferð · Léttvatnstæki 6L. yfirferð', unit_price_ex_vat: 3000, vsk_pct: 24 }, o);
const m_vsk = linur => linur.reduce((a, l) => a + l.qty * l.unit_price_ex_vat * (1 - (l.discount_pct || 0) / 100) * (1 + (l.vsk_pct == null ? 24 : l.vsk_pct) / 100), 0);
const sala = o => { const s = Object.assign({ id: 1, num: 'R-000123', customer_id: 7, customer_nafn: 'Dæmi ehf.', customer_kt: KT, greitt_med: 'reikningur', starfsmadur: 'Prófari Prófsson',
  created_at: '2026-11-10T10:00:00Z', athugasemdir: '', afslattur: 0, linur: [lina({ qty: 2 }), lina({ desc: 'Skýrslugerð', unit_price_ex_vat: 4600 }), lina({ desc: 'Akstur', unit_price_ex_vat: 3600 })] }, o);
  if (s.samtals == null) s.samtals = Math.round(m_vsk(s.linur) - (s.afslattur || 0)); return s; };
const CO = { id: 7, nafn: 'Dæmi ehf.', kennitala: KT, heimilisfang: 'Prófgata 1, 000 Prófbær' };
const LONG = 'Slökkvikerfi í eldhúsi: árleg yfirferð á úðastútum, bræðivörum og handútleysingu <samkvæmt leiðbeiningum framleiðanda> & prófun á gaslokun, "með vottorði" og merkingu; ' +
  'þrýstihylki vigtað, leiðslur blásnar og kerfið innsiglað að nýju eftir prófun í viðurvist umsjónarmanns hússins.';
const margar = n => Array.from({ length: n }, (_, i) => lina({ ref: i % 7 === 0 ? 'V' + (100 + i) : '', desc: 'Yfirferð · tæki nr. ' + (i + 1) + (i % 9 === 4 ? ' á ' + (i % 3 + 1) + '. hæð, innsiglað og vottað í lagi með nýrri merkingu' : ''), qty: i % 4 + 1, unit_price_ex_vat: 1000 + i * 10 }));

// Sölurnar sem bæði skjölin eru prófuð á. `co`: staðurinn (233) / uppflettingin (10) · `xo`: aukaval renderFromSale.
const SOLUR = {
  'einfaldur reikningur': { s: sala(), co: CO },
  'línuafsláttur á einni línu': { s: sala({ linur: [lina({ qty: 4, discount_pct: 15 }), lina({ desc: 'Skýrslugerð', unit_price_ex_vat: 4600 })] }), co: CO },
  'sami línuafsláttur á öllum línum': { s: sala({ linur: [lina({ qty: 3, discount_pct: 20 }), lina({ desc: 'Hleðsla · Dufttæki 6 kg', unit_price_ex_vat: 5200, discount_pct: 20 })] }), co: CO },
  'heildarafsláttur í krónum': { s: sala({ afslattur: 2000 }), co: CO },
  'tvö vsk-þrep': { s: sala({ linur: [lina({ qty: 2 }), lina({ desc: 'Handbók um eldvarnir', unit_price_ex_vat: 2500, vsk_pct: 11, qty: 3 })] }), co: CO },
  'kreditreikningur með neikvæðum tölum': { s: sala({ num: 'R-000124', linur: [lina({ qty: -2 }), lina({ desc: 'Skýrslugerð', unit_price_ex_vat: 4600, qty: -1 })], athugasemdir: 'Kreditfærsla reiknings R-000123' }), co: CO, xo: { isCredit: true, creditOf: 'R-000123' } },
  'einstaklingur án kennitölu': { s: sala({ customer_id: null, customer_nafn: 'Jóna Dæmisdóttir', customer_kt: '', greitt_med: 'kort', linur: [lina({ desc: 'Eldvarnateppi 120 × 120', unit_price_ex_vat: 4032, ref: 'T120' })] }), co: null },
  '„vegna"-lína': { s: sala({ athugasemdir: 'ársskoðunar á slökkvitækjum í nóvember 2026' }), co: CO },
  'heimsókn með dagsetningu': { s: sala({ athugasemdir: 'Heimsókn 2026-11-10 — ársskoðun' }), co: CO, xo: { vegnaRaw: 'Vegna heimsókn 10/11/2026' } },
  'löng lýsing': { s: sala({ linur: [lina({ desc: LONG, unit_price_ex_vat: 48500, ref: 'SK-01' }), lina({ desc: 'Akstur', unit_price_ex_vat: 3600 })] }), co: CO },
  '40 línur': { s: sala({ linur: margar(40) }), co: CO },
};

// ═════════════════════════════ 10: reikningurinn í glugganum ═════════════════════════════
function prenta10(g, tilvik, kall) {
  let html = ''; const doc = { open() {}, close() {}, write(h) { html += h; }, title: '' };
  const win = { closed: false, document: doc };
  const ok = kall ? kall(g.w.SalaInvoice, win) : g.w.SalaInvoice.renderFromSale(win, tilvik.s, tilvik.co, tilvik.xo);
  return { ok, html, titill: doc.title };
}
// Gamla skjalið lesið í bútum (sömu klasar og buildHTML skrifar).
function gamalt10(h) {
  const b = blad(h), milli = (a, z) => { const i = b.indexOf(a), j = b.indexOf(z, i + a.length); assert.ok(i >= 0 && j > i, 'kafli ' + a); return b.slice(i + a.length, j); };
  return {
    radir: oll(milli('<tbody>', '</tbody>'), /<tr>([\s\S]*?)<\/tr>/g).map(r => oll(r[1], /<td class="[^"]*">([\s\S]*?)<\/td>/g).map(c => slett(c[1]))),
    hausar: oll(milli('<thead>', '</thead>'), /<th class="[^"]*">([\s\S]*?)<\/th>/g).map(c => slett(c[1])),
    samtolur: oll(milli('<div class="totals-block">', '<div class="footer">'), /<span class="lbl">([\s\S]*?)<\/span>\s*<span class="amt">([\s\S]*?)<\/span>/g).map(x => [slett(x[1]), slett(x[2])]),
    meta: oll(milli('<div class="inv-meta-grid">', '<table class="items">'), /<div class="lbl">([\s\S]*?)<\/div>\s*<div class="val">([\s\S]*?)<\/div>/g).map(x => [slett(x[1]), slett(x[2])]),
    ord: slett((/<em>([\s\S]*?)<\/em>/.exec(b) || [])[1] || ''), nr: slett((/<span class="inv-num">([\s\S]*?)<\/span>/.exec(b) || [])[1] || ''),
  };
}
// Nýja skjalið lesið í bútum (einingar 604).
function nytt604(h) {
  const b = anLes(bolur(h));
  return {
    radir: oll((/<tbody>([\s\S]*?)<\/tbody>/.exec(b) || [, ''])[1], /<tr[^>]*>([\s\S]*?)<\/tr>/g).map(r => oll(r[1], /<td[^>]*>([\s\S]*?)<\/td>/g).map(c => slett(c[1]))),
    hausar: oll((/<thead>([\s\S]*?)<\/thead>/.exec(b) || [, ''])[1], /<th[^>]*>([\s\S]*?)<\/th>/g).map(c => slett(c[1])),
    samtolur: oll((/<div class="sa">([\s\S]*?)<\/div><\/div><\/div>/.exec(b) || [, ''])[1] + '</div>', /<div class="r[^"]*"><span>([\s\S]*?)<\/span><b>([\s\S]*?)<\/b><\/div>/g).map(x => [slett(x[1]), slett(x[2])]),
    reitir: oll((/<div class="gr[^"]*">([\s\S]*?)<\/div><\/div>/.exec(b) || [, ''])[1] + '</div>', /<div><span>([\s\S]*?)<\/span><b>([\s\S]*?)<\/b><\/div>/g).map(x => [slett(x[1]), slett(x[2])]),
    eb: slett((/<div class="ti"><div><div class="eb">([\s\S]*?)<\/div>/.exec(b) || [])[1] || ''), titill: slett((/<h1>([\s\S]*?)<\/h1>/.exec(b) || [])[1] || ''),
  };
}
function fravik10(gamalt, nytt) {
  const f = beraSaman(butar(blad(gamalt)), nytt), g = gamalt10(gamalt), n = nytt604(nytt);
  const eins = (a, b, hvad) => { try { assert.deepStrictEqual(a, b); } catch (_) { f.push(hvad + ' stemma ekki: ' + JSON.stringify(a).slice(0, 160) + ' ≠ ' + JSON.stringify(b).slice(0, 160)); } };
  eins(n.hausar, g.hausar, 'dálkhausar'); eins(n.radir, g.radir, 'línur'); eins(n.samtolur, g.samtolur, 'samtölur');
  eins(n.reitir, [[g.ord, g.nr]].concat(g.meta), 'reitir'); eins([n.eb, n.titill], [g.ord, g.nr], 'heiti og númer');
  return f;
}

test('10: án sniðsins og með neyðarrofanum kemur gamla skjalið, orðrétt eins og áður', () => {
  const an = prenta10(gluggi({ an604: true }), SOLUR['einfaldur reikningur']), rofi = prenta10(gluggi(GAMALT), SOLUR['einfaldur reikningur']);
  assert.strictEqual(an.ok, true); assert.strictEqual(rofi.ok, true);
  assert.ok(an.html.includes('<div class="sheet">') && an.html.includes('class="no-print"'), 'gamla skjalið');
  assert.strictEqual(rofi.html, an.html, 'neyðarrofinn skilar sama skjali og þegar sniðið er ekki til');
  assert.ok(!/class="sida"/.test(an.html));
});

test('10: nýja skjalið er í Skjalasniðinu, með sama titli, og skilagildið er true', () => {
  const g = prenta10(gluggi(GAMALT), SOLUR['einfaldur reikningur']), n = prenta10(gluggi(), SOLUR['einfaldur reikningur']);
  assert.strictEqual(n.ok, true);
  assert.match(n.html, /^<!DOCTYPE html><html lang="is">/); assert.match(n.html, /<div class="sida" /); assert.ok(!n.html.includes('<div class="sheet">'));
  assert.strictEqual((/<title>([\s\S]*?)<\/title>/.exec(n.html) || [])[1], (/<title>([\s\S]*?)<\/title>/.exec(g.html) || [])[1], 'titillinn er sjálfgefna skráarheitið í „Save as"');
  assert.strictEqual(n.titill, g.titill); assert.strictEqual(n.titill, 'Dæmi ehf. - Prófgata 1 - 000000-0000 - R-000123');
  assert.ok(n.html.includes('addEventListener("load",f)'), 'skjalið stillir sig sjálft (snida fylgir því)');
  // Sundurliðunin skiptist á síður: taflan stendur beint undir kortinu og samtölurnar strax á eftir henni.
  assert.match(n.html, /<div class="kort"><div class="kh"><h2>Sundurliðun<\/h2><\/div><table class="tf tt">/);
  assert.match(n.html, /<\/table><div class="sa">/);
  // Prentaður reikningur úr glugganum ber sýnilega textann sem textalag: enginn falinn lestexti, annars teldist allt tvisvar.
  assert.ok(!/class="les"|data-pdf-texti|data-les/.test(bolur(n.html)));
});

for (const [heiti, tilvik] of Object.entries(SOLUR)) {
  test('10: ' + heiti + ' — hver tala og hver texti gamla skjalsins er í því nýja', () => {
    const g = prenta10(gluggi(GAMALT), tilvik), n = prenta10(gluggi(), tilvik);
    assert.strictEqual(g.ok, true); assert.strictEqual(n.ok, true);
    assert.match(n.html, /<div class="sida" /, 'nýja sniðið var notað');
    assert.deepStrictEqual(fravik10(g.html, n.html), []);
    assert.ok(gamalt10(g.html).radir.length === tilvik.s.linur.length, 'allar línur sölunnar');
  });
}

test('10: samanburðurinn fellur þegar ein tala hverfur eða breytist', () => {
  const t = SOLUR['heildarafsláttur í krónum'], g = prenta10(gluggi(GAMALT), t).html, n = prenta10(gluggi(), t).html;
  assert.deepStrictEqual(fravik10(g, n), []);
  const til = gamalt10(g).samtolur.slice(-1)[0][1], i = n.lastIndexOf('<b>' + til + '</b>');
  assert.ok(i > 0, '„Til greiðslu" fannst í nýja skjalinu');
  const breytt = n.slice(0, i) + '<b>' + til.replace(/\d$/, d => (+d + 1) % 10) + '</b>' + n.slice(i + til.length + 7);
  assert.ok(fravik10(g, breytt).length > 0, 'breytt upphæð finnst');
  const horfin = n.replace(/<tr><td[^>]*>(?:(?!<\/tr>)[\s\S])*Akstur[\s\S]*?<\/tr>/, '');
  assert.notStrictEqual(horfin, n); assert.ok(fravik10(g, horfin).some(x => /línur stemma ekki|tölu vantar/.test(x)), 'horfin lína finnst');
  const afsl = n.replace(/<div class="r"><span>Afsláttur[\s\S]*?<\/div>/, '');
  assert.notStrictEqual(afsl, n); assert.ok(fravik10(g, afsl).length > 0, 'horfin afsláttarlína finnst');
});

test('10: kreditreikningur ber heitið, „Vegna reiknings" og neikvæðu tölurnar; tilboð ber „Gildir til" og sinn fót', () => {
  const k = prenta10(gluggi(), SOLUR['kreditreikningur með neikvæðum tölum']), kt = slett(beint(bolur(k.html)));
  assert.ok(kt.includes('KREDITREIKNINGUR')); assert.ok(kt.includes('Vegna reiknings:') && kt.includes('R-000123')); assert.ok(kt.includes('Til greiðslu :'));
  assert.ok(kt.includes('-6.000') && kt.includes('-13.144'), 'neikvæðar tölur standa');
  assert.strictEqual(k.titill, 'Kreditreikningur R-000124');
  const linur = [{ desc: 'Yfirferð · Léttvatnstæki 6L. yfirferð', qty: 12, unit_price_ex_vat: 3000, vsk_pct: 24 }, { desc: 'Skýrslugerð', qty: 1, unit_price_ex_vat: 4600, vsk_pct: 24 }];
  const tilbod = (S, win) => S.render(win, { isTilbod: true, invoiceNum: 'T-000045', customer: 'Dæmi ehf.', customerName: 'Dæmi ehf.', customerKt: KT, customerHeimilisfang: 'Prófgata 1, 000 Prófbær',
    lines: linur, discount_pct: 10, discount: 0, discount_gross: true, notes: 'slökkvitækjaþjónustu 2027', validUntil: '31/01/2027', dateStr: '30/12/2026' });
  const g = prenta10(gluggi(GAMALT), null, tilbod), n = prenta10(gluggi(), null, tilbod), nt = slett(beint(bolur(n.html)));
  assert.strictEqual(n.ok, true); assert.deepStrictEqual(fravik10(g.html, n.html), []);
  for (const t of ['TILBOÐ', 'T-000045', 'Gildir til:', '31/01/2027', 'Samtals m. VSK :', 'Tilboð — verð eru með VSK. Gildir til 31/01/2027.', 'Prenta tilboð', 'vegna slökkvitækjaþjónustu 2027', 'Afsláttur (10%) (m. vsk):']) assert.ok(nt.includes(t), t);
  assert.ok(!nt.includes('Greiðsl.skilm.:') && !nt.includes('505/2013'), 'tilboð ber hvorki greiðsluskilmála né reikningsfótinn, eins og áður');
  assert.strictEqual(n.titill, 'Tilboð T-000045');
});

test('10: reitur sem prentast aðeins fylltur gerir það áfram; stillingar kvittunar fylgja', () => {
  const an = slett(beint(bolur(prenta10(gluggi(), SOLUR['einstaklingur án kennitölu']).html)));
  assert.ok(an.includes('Jóna Dæmisdóttir')); assert.ok(!/vegna |Sótt:|Vegna reiknings:|Gildir til:/.test(an), 'ekkert bætist við');
  assert.ok(!an.includes(KT), 'engin kennitala þar sem salan ber enga');
  const sott = { s: sala({ customer_kt: '', athugasemdir: 'Kt: ' + KT + ' [Sótt 2026-11-10] Afsláttur: 20% (-1040 kr) Greiðsla: kort' }), co: null };
  const st = slett(beint(bolur(prenta10(gluggi(), sott).html)));
  assert.ok(st.includes('Sótt: 10/11/2026') && st.includes(KT) && !st.includes('Greiðsla:'), 'pikkuð lína úr athugasemd stendur eins og áður');
  const kv = { stillingar: { kvittun: { show_logo: false, reikningur_message: 'Krafa birtist í heimabanka.', footer_text: 'Takk fyrir viðskiptin.' }, branding: { tagline: 'Prófmerki' } } };
  const g = prenta10(gluggi(med(GAMALT, kv)), SOLUR['einfaldur reikningur']), n = prenta10(gluggi(kv), SOLUR['einfaldur reikningur']), nt = slett(beint(bolur(n.html)));
  assert.deepStrictEqual(fravik10(g.html, n.html), []);
  for (const t of ['Takk fyrir viðskiptin.', 'Slökkvitæki', 'Prófmerki', 'Kt. 600508-0400', 'Þessi reikningur er rafrænt ytra frumgagn skv. reglugerð nr. 505/2013.']) assert.ok(nt.includes(t), t);
  assert.match(n.html, /<div class="th"><b>Slökkvitæki<\/b>Prófmerki<br>Kt\. 600508-0400<\/div>/, 'án merkis stendur nafn, undirtitill og kennitala í hausnum, eins og áður');
  assert.match(n.html, /<div class="at rk-n"><div>Takk fyrir viðskiptin\.<br>Þessi reikningur er rafrænt ytra frumgagn skv\. reglugerð nr\. 505\/2013\.<\/div><\/div><\/main>/, 'fóturinn er EINN reitur neðst');
  assert.match(n.html, /main\{position:relative\}\.sida main>\.at\.rk-n\{height:0;margin-top:calc\(-7px - 7px\*var\(--k\)\)\}\.rk-n>div\{position:absolute;left:40px;right:40px;top:calc\(100% - 5px\)\}/, 'fóturinn stendur aldrei einn á síðu');
  assert.match(n.html, /main\{margin-bottom:var\(--rk-n,36px\)\}<\/style>/, 'tvær línur fráteknar neðst á hverri síðu');
  // Skilaboð reiknings (Stillingar → Kvittun) prentast aðeins þegar greiðsluskilmálarnir nefna reikning. Þannig er það í gamla skjalinu
  // (ctx.paymentMethod er aldrei sett) og þannig er það áfram: nýja skjalið bætir engu við.
  assert.strictEqual(nt.includes('Krafa birtist í heimabanka.'), slett(beint(blad(g.html))).includes('Krafa birtist í heimabanka.'));
  const bein = (S, win) => S.render(win, { invoiceNum: 'R-000200', customerName: 'Dæmi ehf.', customerKt: KT, paymentTerms: 'Í reikning, 15 dagar', dateStr: '30/12/2026', employee: 'Prófari Prófsson',
    tilvisun: 'Beiðni 77', radnr: 'S0042', lines: [{ desc: 'Yfirferð · Dufttæki 6 kg', qty: 2, unit_price_ex_vat: 3000, vsk_pct: 24 }] });
  const bg = prenta10(gluggi(med(GAMALT, kv)), null, bein), bn = prenta10(gluggi(kv), null, bein), bt = slett(beint(bolur(bn.html)));
  assert.strictEqual(bn.ok, true); assert.deepStrictEqual(fravik10(bg.html, bn.html), []);
  assert.ok(slett(beint(blad(bg.html))).includes('Krafa birtist í heimabanka.'), 'gamla skjalið ber skilaboðin hér');
  for (const t of ['Krafa birtist í heimabanka.', 'Í reikning, 15 dagar', 'Beiðni 77', 'S0042', 'Tilvísun:', 'Raðnr.:', 'Afh.skilm.:', 'Skilmáli1']) assert.ok(bt.includes(t), t);
  assert.match(bn.html, /<div class="rk-bod">Krafa birtist í heimabanka\.<\/div><\/div><div class="at rk-n">/, 'skilaboðin fylgja samtölunum í kortinu, fóturinn stendur neðst');
});

test('10: takkarnir fylgja (prenta, breyta texta, loka), fara ekki á blaðið, og nýja skjalið ber engin tákn (emoji)', () => {
  const n = prenta10(gluggi(), SOLUR['einfaldur reikningur']).html, b = bolur(n);
  const tk = (/<div class="rk-tk">([\s\S]*?)<\/div>/.exec(b) || [])[1] || '';
  assert.match(tk, /onclick="window\.print\(\)"[^>]*>Prenta reikning</); assert.match(tk, />Breyta texta</); assert.match(tk, /Búið að breyta/); assert.match(tk, /onclick="window\.close\(\)"[^>]*>Loka</);
  assert.match(tk, /contenteditable/, '„Breyta texta" gerir blaðið ritanlegt');
  assert.match(n, /@media print\{[^}]*\.rk-tk\{display:none!important\}/, 'takkarnir prentast ekki');
  assert.ok(b.indexOf('class="rk-tk"') < b.indexOf('class="sida"'), 'takkarnir standa ofan við blaðið eins og áður');
  assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(beint(b).replace(/<[^>]+>/g, ' ')), 'engin tákn í texta nýja skjalsins');
});

test('10: bregðist smíðin eða vanti efni í nýja skjalið fer gamla skjalið í gluggann og það er skráð', () => {
  const vantar = gluggi(); vantar.w.Skjalasnid.samtolur = () => '';                       // samtölurnar hyrfu: sjálfsprófun smiðsins grípur það
  const a = prenta10(vantar, SOLUR['einfaldur reikningur']);
  assert.strictEqual(a.ok, true); assert.ok(a.html.includes('<div class="sheet">') && !/class="sida"/.test(a.html));
  assert.strictEqual(vantar.vandamal.length, 1); assert.match(vantar.vandamal[0], /^skjalasnid_smidi_brast: reikningur R-000123: /);
  const kast = gluggi(); kast.w.Skjalasnid.sida = () => { throw new Error('Sniðið brást. (próf) ' + 'x'.repeat(400)); };
  const b = prenta10(kast, SOLUR['kreditreikningur með neikvæðum tölum']);
  assert.strictEqual(b.ok, true); assert.ok(b.html.includes('<div class="sheet">'));
  assert.strictEqual(kast.vandamal.length, 1); assert.match(kast.vandamal[0], /^skjalasnid_smidi_brast: kreditreikningur R-000124: Sniðið brást\. \(próf\)/);
  assert.ok(kast.vandamal[0].length <= 'skjalasnid_smidi_brast: kreditreikningur R-000124: '.length + 160, 'villan er stytt í 160 stafi');
  assert.strictEqual(b.html, prenta10(gluggi(GAMALT), SOLUR['kreditreikningur með neikvæðum tölum']).html, 'varaskjalið er gamla skjalið óbreytt');
});

test('10: engar línur eða lokaður gluggi → false og ekkert skrifað, eins og áður', () => {
  for (const o of [{}, GAMALT]) {
    const g = gluggi(o), tom = prenta10(g, { s: sala({ linur: [] }), co: CO });
    assert.strictEqual(tom.ok, false); assert.strictEqual(tom.html, '');
    assert.strictEqual(g.w.SalaInvoice.renderFromSale({ closed: true }, sala(), CO), false); assert.strictEqual(g.w.SalaInvoice.renderFromSale(null, sala(), CO), false);
    assert.strictEqual(g.vandamal.length, 0);
  }
});

// ═════════════════════════════ 233: reiknings-PDF-ið ═════════════════════════════
const hreinn = t => String(t).replace(/\s+/g, ' ').trim();
// Línur gamla jsPDF-skjalsins eins og pdf-parse sér þær, án undantekninga: nýtt y (eða ný síða) = ný lína, stök í röð á sama y eru sama lína.
// (Heitið „Reikningur" stendur á sama y og nafn kaupandans: kaupandi án heimilisfangs og kennitölu límist því við það, líka í nýja skjalinu.)
function gamlarLinur(rit) {
  const L = []; let fyrri = null, n = 0;
  const r = rit.slice(rit[0] && !rit[0].h && rit[1] && rit[1].h ? 1 : 0);   // nafn seljanda í stað merkis, þegar merkið hlóðst ekki: nýja sniðið ber merkið alltaf
  r.forEach(x => (Array.isArray(x.t) ? x.t : [x.t]).forEach((t, j) => {
    const lykill = j ? 'frh' + (++n) : x.sida + ':' + x.y;
    if (lykill !== fyrri) L.push([]);
    fyrri = lykill; if (hreinn(t)) L[L.length - 1].push(hreinn(t));
  }));
  return L.filter(l => l.length);
}
// Textalag nýja skjalsins eins og teiknari 602 býr það til á síðu með data-pdf-texti="les": aðeins .les, í röð skjalsins;
// hver lína lestextans er ein lína og hvert <i> er sér textabútur á henni.
function nyjarLinur(html) {
  const L = [];
  oll(bolur(html), /<span class="les">([\s\S]*?)<\/span>/g).forEach(m => m[1].split('\n').forEach(l => {
    assert.strictEqual(slett(l.replace(/<i class="rk-i">[\s\S]*?<\/i>/g, '')), '', 'allur lestexti stendur í stökum');
    const stok = oll(l, /<i class="rk-i">([\s\S]*?)<\/i>/g).map(s => hreinn(af(s[1]))); if (stok.length) L.push(stok);
  }));
  return L;
}
// Strengirnir sem gamla skjalið skrifar, eins og þeir standa í því nýja: lýsing og „vegna" sem brotnuðu í línur eru ein málsgrein, og
// „Nafn    VSK nr. N" (ein lína í gamla hausnum) er nafn og lína í seljandakortinu.
function gamlirButar233(rit) {
  const ut = [], vegna = [];
  rit.forEach(x => {
    if (x.still === 'italic' && x.x === 18) { vegna.push(hreinn(x.t)); return; }
    (Array.isArray(x.t) ? x.t.join(' ') : String(x.t)).split(/ {2,}/).map(hreinn).filter(Boolean).forEach(b => ut.push(b));
  });
  if (vegna.length) ut.push(vegna.join(' '));
  return ut;
}
// Sýnilega 233-skjalið borið við gamla skjalið EFTIR STAÐ, ekki sem poki af tölum: hver reitur töflunnar á móti sama dálki (x-hniti) gamla
// skjalsins, samtölur og reitir í sömu röð. Pokinn (beraSaman) sér ekki víxlun: einingaverð og upphæð í skiptum dálkum bera sömu tölurnar.
const DX233 = [18, 34, 116, 146, 178, 192];
function gamalt233(rit) {
  const r = rit, eins = i => DX233.every((x, j) => r[i + j] && r[i + j].x === x);
  const h0 = r.findIndex((_, i) => eins(i) && DX233.every((_, j) => !Array.isArray(r[i + j].t)));
  assert.ok(h0 > 0, 'dálkhausar gamla skjalsins fundust ekki');
  const ut = { hausar: DX233.map((_, j) => hreinn(r[h0 + j].t)), radir: [], samtolur: [], reitir: [] };
  let i = h0 + 6;
  for (; eins(i); i += 6) ut.radir.push(DX233.map((_, j) => hreinn([].concat(r[i + j].t).join(' '))));
  for (; r[i] && r[i].x === 150 && r[i + 1] && r[i + 1].x === 192; i += 2) ut.samtolur.push([hreinn(r[i].t), hreinn(r[i + 1].t)]);
  for (let j = h0 - 2; j > 0 && r[j].x === 120 && !r[j].h && r[j + 1].x === 192 && r[j + 1].h; j -= 2) ut.reitir.unshift([hreinn(r[j].t), hreinn(r[j + 1].t)]);
  return ut;
}
function fravik233(rit, html) {
  const g = gamalt233(rit), n = nytt604(html), f = [];
  const eins = (a, b, hvad) => { try { assert.deepStrictEqual(a, b); } catch (_) { f.push(hvad + ' stemma ekki: ' + JSON.stringify(a).slice(0, 200) + ' ≠ ' + JSON.stringify(b).slice(0, 200)); } };
  eins(n.hausar, g.hausar, 'dálkhausar'); eins(n.radir, g.radir, 'línur'); eins(n.samtolur, g.samtolur, 'samtölur'); eins(n.reitir, g.reitir, 'reitir');
  return f;
}
const limt = L => L.map(l => l.join('')).join('\n');        // pdf-parse: stök á sama y límd saman án bils
const medBili = L => L.map(l => l.join(' ')).join('\n');   // pdftotext -raw: bil á milli stakra
async function pdf233(o, tilvik) {
  const g = gluggi(o); let ut, villa = null;
  try { ut = await g.w.UttektInvoicePdf.buildInvoiceBlob(tilvik.s, tilvik.co); } catch (e) { villa = e; }
  return Object.assign(g, { ut, villa });
}
const PDF_SOLUR = Object.assign({}, SOLUR, {
  'kreditreikningur með neikvæðum tölum': { s: Object.assign({}, SOLUR['kreditreikningur með neikvæðum tölum'].s, { is_credit: true }), co: CO },
  '60 línur': { s: sala({ linur: margar(60) }), co: CO }, '150 línur': { s: sala({ linur: margar(150) }), co: CO },
  'stafir utan Latin-1': { s: sala({ customer_nafn: 'Prófun ehf. − Żółta', linur: [lina({ desc: 'Hleðsla · CO₂ 5 kg · −20% afsl. höfn↔bær', ref: 'A↔1' })] }), co: { id: 7, nafn: 'Prófun ehf. − Żółta', kennitala: KT, heimilisfang: 'Gata 3 ≥ 4, 000 Bær' } },
});

test('233: án sniðsins og með neyðarrofanum fer gamla PDF-ið út og ekkert er skráð', async () => {
  for (const o of [{ an604: true }, { an602: true }, GAMALT]) {
    const r = await pdf233(o, SOLUR['einfaldur reikningur']);
    assert.strictEqual(r.villa, null); assert.strictEqual(r.ut, 'GAMALT-PDF'); assert.strictEqual(r.fangad.kall, undefined); assert.deepStrictEqual(r.vandamal, []);
    assert.ok(r.skra.rit.length > 20, 'gamli teiknarinn teiknaði');
  }
});

test('233: nýja PDF-ið kemur úr Skjalasniðinu; gamli teiknarinn keyrir samt til enda og er til vara', async () => {
  const r = await pdf233({}, SOLUR['einfaldur reikningur']);
  assert.strictEqual(r.villa, null); assert.strictEqual(r.ut, NYTT_PDF, 'skilagildið er það sem Skjalasnid.pdfBlob skilar (Blob)');
  assert.strictEqual(r.fangad.kall, 1); assert.deepStrictEqual(r.vandamal, []);
  assert.strictEqual(r.fangad.o.hvad, 'Reikningurinn');
  const h = r.fangad.html;
  assert.match(h, /<div class="sida" [^>]*data-pdf-texti="les"/, 'aðeins lestextinn fer í textalagið');
  assert.match(h, /<div class="eb">Reikningur<\/div><h1>R-000123<\/h1>/); assert.match(h, /<div class="pi" data-d="10\/11\/2026">/);
  // skipting á síður: lestexti dálkhausanna stendur á undan töflunni (thead er afritaður á framhaldssíður), samtölurnar á eftir henni
  assert.match(h, /<div class="kort"><div class="kh"><h2>Sundurliðun<\/h2><\/div><span class="les">[^\n]*<\/span><table class="tf tt">/);
  assert.match(h, /<\/table><span class="les">[\s\S]*?<\/span><div class="sa">/);
  assert.match(h, /<div class="at rk-n"><span class="les">[\s\S]*?<\/span><div>Þessi reikningur er rafrænt ytra frumgagn skv\. reglugerð nr\. 505\/2013\.<\/div><\/div><\/main>/);
  // fóturinn tekur ekkert pláss í flæðinu (snida færir hann þá aldrei einan á síðu: samtölurnar fylgja honum) og ein lína er frátekin neðst á hverri síðu
  assert.match(h, /main\{position:relative\}\.sida main>\.at\.rk-n\{height:0;margin-top:calc\(-7px - 7px\*var\(--k\)\)\}\.rk-n>div\{position:absolute;left:40px;right:40px;top:calc\(100% - 5px\)\}/);
  assert.match(h, /main\{margin-bottom:20px\}<\/style>/, 'ein lína frátekin (16 px) og 4 px loft');
  assert.ok(!/<main><span class="les">|<\/div><span class="les">[\s\S]{0,400}?<\/span><div class="kort">/.test(h), 'enginn lestexti stendur laus í <main> (snida telur börn þess)');
  assert.ok(!/<thead>[\s\S]*?class="les"[\s\S]*?<\/thead>/.test(h), 'enginn lestexti í töfluhaus');
});

for (const [heiti, tilvik] of Object.entries(PDF_SOLUR)) {
  test('233: ' + heiti + ' — textalagið ber línur gamla skjalsins og sýnilega skjalið ber hvern texta og hverja tölu', async () => {
    const gamalt = await pdf233({ an604: true }, tilvik), nytt = await pdf233({}, tilvik);
    assert.strictEqual(nytt.villa, null); assert.strictEqual(nytt.ut, NYTT_PDF); assert.deepStrictEqual(nytt.vandamal, []);
    const G = gamlarLinur(gamalt.skra.rit), N = nyjarLinur(nytt.fangad.html);
    assert.deepStrictEqual(nytt.skra.rit, gamalt.skra.rit, 'gamli teiknarinn teiknar það sama undir hleruninni');
    assert.deepStrictEqual(N, G, 'textalagið: sömu línur í sömu röð');
    // sýnilega skjalið: hver strengur og hver tala sem gamla skjalið skrifar
    assert.deepStrictEqual(beraSaman(gamlirButar233(gamalt.skra.rit), nytt.fangad.html), []);
    // og hver reitur á sínum stað: dálkur fyrir dálk, lína fyrir línu
    assert.deepStrictEqual(fravik233(gamalt.skra.rit, nytt.fangad.html), []);
    // lesarinn í lokaathuguninni, á báðum myndum textans (pdftotext -raw og pdf-parse)
    const til = gamalt.skra.rit[gamalt.skra.rit.findIndex(x => x.t === 'Til greiðslu :') + 1].t;
    for (const t of [medBili(N), limt(N)]) {
      const P = lesaReikningsTexta(t);
      assert.strictEqual(P.rnum, tilvik.s.num);
      assert.deepStrictEqual(P.kts, tilvik.s.customer_kt ? [KT.replace('-', '')] : [], 'ein kennitala kaupanda, seljandinn síaður frá');
      assert.strictEqual(P.til_greidslu, Number(til.replace(/[^\d-]/g, '')), '„Til greiðslu" eins og gamla skjalið skrifar hana');
      assert.ok(t.includes(tilvik.s.starfsmadur), 'starfsmaðurinn');
      assert.match(t, /Dagsetning:\s*10\/11\/2026/); assert.match(t, /VSK nr\. 98107/);
      assert.ok(t.indexOf('VSK nr. 98107') < t.indexOf('Reikningur') && t.indexOf('Reikningur') < t.indexOf('Til greiðslu') && t.indexOf('Til greiðslu') < t.indexOf('505/2013'), 'röðin: seljandi, kaupandi, haus, línur, samtölur, fótur');
    }
    // hver sölulína er í textalaginu: línan sem endar á einingaverði, upphæð og vsk-kóða
    assert.strictEqual(limt(N).split('\n').filter(l => /\d kr-?[\d.]+ kr\d$/.test(l)).length, tilvik.s.linur.length, 'engin lína hverfur');
  });
}

test('233: tölurnar sjálfar — einfaldur reikningur les rétta upphæð, kennitölu og númer; „vegna" og starfsmaður standast fasta reiti', async () => {
  const t = SOLUR['„vegna"-lína'], r = await pdf233({}, t), N = nyjarLinur(r.fangad.html), P = lesaReikningsTexta(medBili(N));
  assert.strictEqual(P.rnum, 'R-000123'); assert.deepStrictEqual(P.kts, ['0000000000']); assert.strictEqual(P.til_greidslu, 17608);
  assert.deepStrictEqual(fastirReitir(t.s, P, null), [], 'lokaathugunin finnur „vegna"-línuna og starfsmanninn í PDF-textanum');
  assert.ok(N.some(l => l.length === 1 && l[0] === 'vegna ársskoðunar á slökkvitækjum í nóvember 2026'));
  assert.deepStrictEqual(N.slice(0, 4), [['Slökkvitæki ehf VSK nr. 98107'], ['Kt. 600508-0400'], ['Helluhrauni 10'], ['220 Hafnarfjörður']], 'seljandinn fremst, eins og áður');
  assert.deepStrictEqual(N.slice(4, 8), [['Dæmi ehf.'], ['Prófgata 1'], ['000 Prófbær'], ['kt. ' + KT]]);
  assert.ok(N.some(l => l.join('|') === 'Reikningur|R-000123')); assert.ok(N.some(l => l.join('|') === 'Greiðsl.skilm.:|Krafa í banka 10 dagar'));
  assert.ok(N.some(l => l.join('|') === 'VÖRUNR.|LÝSING|FJÖLDI|EININGAV. M.VSK|UPPHÆÐ|VSK'));
  assert.ok(N.some(l => l.join('|') === 'Yfirferð · Léttvatnstæki 6L. yfirferð|2|3.720 kr|6.000 kr|2'), 'lína á einu y: lýsing, fjöldi, einingaverð m. vsk, upphæð, vsk-kóði');
  assert.ok(N.some(l => l.join('|') === 'Samtals fyrir Vsk.:|14.200 kr') && N.some(l => l.join('|') === '2 = Sala með 24% Vsk: 14.200 kr|3.408 kr') && N.some(l => l.join('|') === 'Til greiðslu :|17.608 kr'));
  const heims = nyjarLinur((await pdf233({}, SOLUR['heimsókn með dagsetningu'])).fangad.html);
  assert.ok(heims.some(l => l[0] === 'Vegna heimsókn 10/11/2026'));
});

test('233: lesari úttektarreikninga (tools/lesa-uttektarreikninga.cjs) þekkir línurnar í límdu myndinni', async () => {
  const kodi = les('tools/lesa-uttektarreikninga.cjs');
  const sleppa = (/const SLEPPA = (\/.*\/i);/.exec(kodi) || [])[1], staf = (/const STAF = ('.*');/.exec(kodi) || [])[1];
  assert.ok(sleppa && staf, 'SLEPPA og STAF fundust í lesaranum (breytist hann þarf þetta próf að fylgja)');
  const SLEPPA = vm.runInNewContext(sleppa), STAF = vm.runInNewContext(staf), APP = new RegExp('^(.*?' + STAF + ')([\\d.]+) kr(-?[\\d.]+) kr\\d?$');
  const N = limt(nyjarLinur((await pdf233({}, SOLUR['einfaldur reikningur'])).fangad.html)).split('\n');
  const linur = N.filter(l => !SLEPPA.test(l) && APP.test(l));
  assert.deepStrictEqual(linur, ['Yfirferð · Léttvatnstæki 6L. yfirferð23.720 kr6.000 kr2', 'Skýrslugerð15.704 kr4.600 kr2', 'Akstur14.464 kr3.600 kr2']);
  assert.match(N.join('\n'), /Reikningur\s*(R-\d{6})/); assert.match(N.join('\n'), /Dag(?:setning|s\.)?:\s*(\d{2})[./](\d{2})[./](\d{4})/);
  assert.deepStrictEqual([...N.join('\n').matchAll(/(\d{6})-(\d{4})/g)].map(x => x[1] + x[2]).filter(k => k !== '6005080400'), ['0000000000'], 'fyrsta kennitalan sem er ekki seljandans er kaupandinn');
});

test('233: löng lýsing brotnar í línur eins og áður og margar línur fara á fleiri síður í gamla skjalinu; ekkert týnist í því nýja', async () => {
  const l = await pdf233({}, SOLUR['löng lýsing']), N = nyjarLinur(l.fangad.html);
  const i = N.findIndex(x => x[0] === 'SK-01');
  assert.ok(i > 0 && N[i].length === 2, 'vörunúmer og fyrsta lína lýsingar'); assert.ok(N[i + 1].length === 1, 'framhald lýsingar á eigin línu');
  const j = N.findIndex((x, k) => k > i && x.length === 4);
  assert.deepStrictEqual(N[j], ['1', '60.140 kr', '48.500 kr', '2'], 'tölur línunnar standa saman á eftir lýsingunni, eins og jsPDF skrifaði þær');
  assert.ok(slett(beint(anLes(bolur(l.fangad.html)))).includes(hreinn(LONG)), 'sýnilega lýsingin er heil');
  assert.ok(!l.fangad.html.includes('<samkvæmt'), 'texti er alltaf öruggur');
  const m = await pdf233({}, PDF_SOLUR['150 línur']);
  assert.ok(m.skra.sidur >= 4, 'gamla skjalið skiptir á síður'); assert.strictEqual(m.ut, NYTT_PDF);
  assert.strictEqual((m.fangad.html.match(/<tr>/g) || []).length, 151, 'haus + 150 línur í einni töflu sem snida skiptir');
});

test('233: bregðist teikningin eða smíðin fer gamla PDF-ið út og það er skráð; reikningur stoppar aldrei á útlitinu', async () => {
  const a = await pdf233({ pdfVilla: 'Reikningurinn teiknaðist autt. Endurhladdu síðuna og reyndu aftur.' }, SOLUR['einfaldur reikningur']);
  assert.strictEqual(a.villa, null); assert.strictEqual(a.ut, 'GAMALT-PDF'); assert.strictEqual(a.fangad.kall, 1);
  assert.deepStrictEqual(a.vandamal, ['skjalasnid_pdf_brast: reikningur R-000123: Reikningurinn teiknaðist autt. Endurhladdu síðuna og reyndu aftur.']);
  const b = await pdf233({ pdfVilla: 'x'.repeat(400) }, SOLUR['einfaldur reikningur']);
  assert.strictEqual(b.ut, 'GAMALT-PDF'); assert.strictEqual(b.vandamal[0].length, 'skjalasnid_pdf_brast: reikningur R-000123: '.length + 160, 'villan er stytt í 160 stafi');
  const g = gluggi(); g.w.Skjalasnid.tafla = () => { throw new Error('Sniðið brást. (próf)'); };
  assert.strictEqual(await g.w.UttektInvoicePdf.buildInvoiceBlob(sala(), CO), 'GAMALT-PDF');
  assert.deepStrictEqual(g.vandamal, ['skjalasnid_pdf_brast: reikningur R-000123: Sniðið brást. (próf)']); assert.strictEqual(g.fangad.kall, undefined);
});

test('233: nýtt PDF yfir 3 MB (mjög langur reikningur) fer ekki út: gamla PDF-ið fer í staðinn og það er skráð', async () => {
  // Reikningurinn fer sem base64-viðhengi í beiðni til Netlify-falls; síðumyndir nýja sniðsins eru um 0,45 MB á síðu.
  const stor = gluggi(); stor.w.Skjalasnid.pdfBlob = async () => ({ size: 3 * 1024 * 1024 + 1, type: 'application/pdf' });
  assert.strictEqual(await stor.w.UttektInvoicePdf.buildInvoiceBlob(sala(), CO), 'GAMALT-PDF');
  assert.deepStrictEqual(stor.vandamal, ['skjalasnid_pdf_brast: reikningur R-000123: Nýja PDF-ið er 3,0 MB, yfir 3 MB þakinu fyrir viðhengi í pósti.']);
  const litil = gluggi(), blob = { size: 3 * 1024 * 1024, type: 'application/pdf' }; litil.w.Skjalasnid.pdfBlob = async () => blob;
  assert.strictEqual(await litil.w.UttektInvoicePdf.buildInvoiceBlob(sala(), CO), blob); assert.deepStrictEqual(litil.vandamal, []);
});

test('233: tóm sala kastar eins og áður, skráð einu sinni, og nýja sniðið er aldrei kallað', async () => {
  for (const o of [{}, { an604: true }]) {
    const r = await pdf233(o, { s: sala({ linur: [] }), co: CO });
    assert.ok(r.villa); assert.match(r.villa.message, /^Reikningur er tómur — engar línur \(R-000123\)\. Sendi ekki\.$/);
    assert.strictEqual(r.vandamal.length, 1); assert.match(r.vandamal[0], /^blank_invoice_source: buildInvoiceBlob: tóm sala R-000123/);
    assert.strictEqual(r.fangad.kall, undefined);
  }
});

test('233: merkið hlaðið eða ekki breytir engu í nýja skjalinu (það ber merkið sjálft); kaupandi án nafns fær strikið eins og áður', async () => {
  const an = await pdf233({}, SOLUR['einfaldur reikningur']), med_ = await pdf233({ logo: true }, SOLUR['einfaldur reikningur']);
  assert.strictEqual(med_.skra.myndir, 1); assert.strictEqual(an.skra.myndir, 0);
  assert.strictEqual(med_.fangad.html, an.fangad.html);
  const nafnlaus = await pdf233({}, { s: sala({ customer_nafn: '', customer_kt: '', customer_id: null }), co: null });
  // strikið er eina lína kaupandans: heitið og númerið standa þá á sömu línu í PDF-textanum, eins og í gamla skjalinu (sama y)
  assert.strictEqual(nafnlaus.ut, NYTT_PDF); assert.deepStrictEqual(nyjarLinur(nafnlaus.fangad.html)[4], ['-', 'Reikningur', 'R-000123']);
  assert.deepStrictEqual(nyjarLinur(nafnlaus.fangad.html), gamlarLinur(nafnlaus.skra.rit));
});

test('233: kaupandi með nafnið eitt (einstaklingur): „Nafn Reikningur R-númer" er ein lína í PDF-textanum eins og í gamla skjalinu; annars sér lína', async () => {
  const e = await pdf233({}, SOLUR['einstaklingur án kennitölu']), N = nyjarLinur(e.fangad.html);
  assert.deepStrictEqual(N[4], ['Jóna Dæmisdóttir', 'Reikningur', 'R-000123']); assert.deepStrictEqual(N[5], ['Dagsetning:', '10/11/2026']);
  assert.strictEqual(limt(N).split('\n')[4], 'Jóna Dæmisdóttir' + 'ReikningurR-000123', 'pdf-parse límir stök á sama y');
  assert.strictEqual(lesaReikningsTexta(limt(N)).rnum, 'R-000123'); assert.strictEqual(lesaReikningsTexta(medBili(N)).rnum, 'R-000123');
  // sýnilega skjalið: nafnið í kaupandakortinu, heitið og númerið í upplýsingakortinu
  assert.match(e.fangad.html, /<div class="eb">Kaupandi<\/div><b>[^<]+<\/b><span><\/span><\/div><\/div><div class="kort"><div class="kh"><h2>Reikningsupplýsingar<\/h2><\/div><span class="les"><i class="rk-i">Dagsetning:<\/i>/);
  const f = await pdf233({}, SOLUR['einfaldur reikningur']), F = nyjarLinur(f.fangad.html);
  assert.deepStrictEqual(F.find(l => l[0] === 'Reikningur'), ['Reikningur', 'R-000123'], 'kaupandi með heimilisfang eða kennitölu: heitið byrjar línu');
});

test('233: prófið fellur ef tala breytist, lína hverfur eða lestextinn er annar en gamla skjalið (stökkbreytingar)', async () => {
  const t = PDF_SOLUR['tvö vsk-þrep'] || PDF_SOLUR['einfaldur reikningur'], g = await pdf233({ an604: true }, t), n = await pdf233({}, t);
  const G = gamlarLinur(g.skra.rit), butar = gamlirButar233(g.skra.rit), h = n.fangad.html;
  assert.deepStrictEqual(beraSaman(butar, h), []); assert.deepStrictEqual(nyjarLinur(h), G);
  const til = g.skra.rit[g.skra.rit.findIndex(x => x.t === 'Til greiðslu :') + 1].t, annad = til.replace(/\d(?=\D*$)/, d => String((Number(d) + 1) % 10));
  assert.notStrictEqual(annad, til);
  // (a) upphæð breytt í sýnilega skjalinu og í lestextanum
  const breytt = h.split(af(til)).join(af(annad));
  assert.notStrictEqual(breytt, h); assert.ok(beraSaman(butar, breytt).length > 0, 'breytt „Til greiðslu" finnst í sýnilega skjalinu');
  assert.notDeepStrictEqual(nyjarLinur(breytt), G, 'breytt „Til greiðslu" finnst í lestextanum');
  assert.notStrictEqual(lesaReikningsTexta(limt(nyjarLinur(breytt))).til_greidslu, lesaReikningsTexta(limt(G)).til_greidslu);
  // (b) ein sölulína felld úr töflunni (með lestextanum sínum)
  const an = h.replace(/<tr><td>[\s\S]*?<\/tr>/, '');
  assert.notStrictEqual(an, h); assert.ok(beraSaman(butar, an).length > 0, 'horfin lína finnst í sýnilega skjalinu'); assert.notDeepStrictEqual(nyjarLinur(an), G, 'horfin lína finnst í lestextanum');
  // (c) lestexti samtalnanna felldur út: sýnilega skjalið er heilt en textalagið ekki
  const anLesS = h.replace(/(<\/table>)<span class="les">[\s\S]*?<\/span>(<div class="sa">)/, '$1$2');
  assert.notStrictEqual(anLesS, h); assert.deepStrictEqual(beraSaman(butar, anLesS), []); assert.notDeepStrictEqual(nyjarLinur(anLesS), G);
  assert.strictEqual(lesaReikningsTexta(limt(nyjarLinur(anLesS))).til_greidslu, null, 'lesarinn fær enga upphæð án lestextans');
  // (d) ný tala sem gamla skjalið ber ekki
  assert.ok(beraSaman(butar, h.replace('<div class="sa">', '<div class="sa"><div><div class="r"><span>Aukagjald</span><b>987.654 kr</b></div></div>')).length > 0, 'ný tala finnst');
});

test('233: víxlun í sýnilega skjalinu finnst: einingaverð og upphæð í skiptum dálkum, og upphæð næstu línu á hverri línu (pokinn sér hvorugt)', async () => {
  const t = { s: sala({ linur: [lina({ qty: 2 }), lina({ desc: 'Hleðsla · Dufttæki 6 kg', unit_price_ex_vat: 5200, qty: 3 }), lina({ desc: 'Akstur', unit_price_ex_vat: 3600, qty: 4 })] }), co: CO };
  const g = await pdf233({ an604: true }, t), n = await pdf233({}, t), h = n.fangad.html, rit = g.skra.rit, G = gamalt233(rit), butar = gamlirButar233(rit);
  assert.deepStrictEqual(fravik233(rit, h), []); assert.strictEqual(G.radir.length, 3);
  assert.ok(G.radir.every(r => r[3] !== r[4]) && new Set(G.radir.map(r => r[4])).size === 3, 'dæmið ber ólíkt einingaverð og upphæð á hverri línu');
  // (a) einingaverð og upphæð fyrstu línu í skiptum dálkum
  const [, , , verd, upph] = G.radir[0];
  const vixlad = h.replace('<td class="r">' + verd + '</td><td class="r"><b>' + upph + '</b></td>', '<td class="r">' + upph + '</td><td class="r"><b>' + verd + '</b></td>');
  assert.notStrictEqual(vixlad, h, 'stökkbreytingin náði ekki til töflunnar');
  assert.deepStrictEqual(beraSaman(butar, vixlad), [], 'pokinn af tölum sér ekki víxlunina'); assert.ok(fravik233(rit, vixlad).some(x => /^línur stemma ekki/.test(x)), 'víxlaðir dálkar finnast');
  // (b) hver lína ber upphæð næstu línu
  let snuid = h; G.radir.forEach((r, i) => { const a0 = snuid; snuid = snuid.replace('<b>' + r[4] + '</b></td>', '<b>§' + i + '§</b></td>'); assert.notStrictEqual(snuid, a0); });
  G.radir.forEach((r, i) => { snuid = snuid.replace('§' + i + '§', G.radir[(i + 1) % G.radir.length][4]); });
  assert.deepStrictEqual(beraSaman(butar, snuid), [], 'pokinn af tölum sér ekki hliðrunina'); assert.ok(fravik233(rit, snuid).some(x => /^línur stemma ekki/.test(x)), 'hliðraðar upphæðir finnast');
  // (c) samtölur í annarri röð, og reitur með gildi annars reits
  const sa = /<div class="sa"><div>([\s\S]*?)<\/div><\/div><\/div>/.exec(h), rd = oll(sa[1], /<div class="r"><span>[\s\S]*?<\/span><b>[\s\S]*?<\/b><\/div>/g).map(m => m[0]);
  assert.ok(rd.length >= 2, 'samtölurnar bera a.m.k. tvær línur ofan við lokalínuna');
  const samt = h.replace(rd[0] + rd[1], rd[1] + rd[0]);
  assert.notStrictEqual(samt, h); assert.deepStrictEqual(beraSaman(butar, samt), []); assert.ok(fravik233(rit, samt).some(x => /^samtölur stemma ekki/.test(x)), 'samtölur í rangri röð finnast');
});

test('233: skili nýja teikningin engu eða tómu skjali fer gamla PDF-ið út og það er skráð', async () => {
  for (const [skil, lysing] of [[null, 'ekkert'], [undefined, 'ekkert'], ['', 'ekkert'], [{ size: 0, type: 'application/pdf' }, '0 bæti'], [{ size: 1023, type: 'application/pdf' }, '1023 bæti'], [{ type: 'application/pdf' }, 'óþekkt stærð']]) {
    const g = gluggi(); g.w.Skjalasnid.pdfBlob = async () => skil;
    assert.strictEqual(await g.w.UttektInvoicePdf.buildInvoiceBlob(sala(), CO), 'GAMALT-PDF', lysing);
    assert.deepStrictEqual(g.vandamal, ['skjalasnid_pdf_brast: reikningur R-000123: Nýja PDF-ið er tómt (' + lysing + ').']);
  }
  const g = gluggi(), blob = { size: 1024, type: 'application/pdf' }; g.w.Skjalasnid.pdfBlob = async () => blob;
  assert.strictEqual(await g.w.UttektInvoicePdf.buildInvoiceBlob(sala(), CO), blob); assert.deepStrictEqual(g.vandamal, []);
});

test('10: frávik í sjálfsprófuninni skráir tegund og lengd, aldrei texta af reikningnum (nafn, lýsingu, kennitölu, upphæð)', () => {
  const NAFN = 'Leyninafn Kaupandans ehf.', KT2 = '111111-1119', LYS = 'Leynileg lýsing á línu', GATA = 'Leynigata 9';
  const linur = [lina({ desc: LYS, unit_price_ex_vat: 7777 }), lina({ desc: LYS, unit_price_ex_vat: 7777 })];
  const tilvik = { s: sala({ customer_nafn: NAFN, customer_kt: KT2, linur }), co: { id: 7, nafn: NAFN, kennitala: KT2, heimilisfang: GATA + ', 000 Prófbær' } };
  const gamalt = prenta10(gluggi(GAMALT), tilvik).html;
  for (const x of [NAFN, KT2, LYS, GATA]) assert.ok(gamalt.includes(x), 'dæmið ber „' + x + '" á reikningnum');
  const upphaedir = tolur(slett(beint(blad(gamalt)))).filter(x => x.replace(/\D/g, '').length >= 4);
  const keyra = (breyta, snid) => {
    const g = gluggi(); breyta(g.w.Skjalasnid); const r = prenta10(g, tilvik);
    assert.strictEqual(r.ok, true); assert.strictEqual(r.html, gamalt, 'gamla skjalið fer í gluggann');
    assert.strictEqual(g.vandamal.length, 1); const v = g.vandamal[0];
    assert.match(v, snid);
    const efni = v.slice('skjalasnid_smidi_brast: reikningur R-000123: '.length);
    for (const x of [NAFN, 'Leyninafn', 'Kaupandans', KT2, KT2.replace('-', ''), LYS, 'Leynileg', GATA, '987.654'].concat(upphaedir)) assert.ok(!efni.includes(x), 'villuskráin ber „' + x + '" af reikningnum: ' + v);
  };
  // (a) textabút vantar: nafn kaupandans hverfur úr nýja skjalinu
  keyra(S => { const f = S.esc; S.esc = t => (String(t).includes('Leyninafn') ? '' : f(t)); }, /^skjalasnid_smidi_brast: reikningur R-000123: Nýja skjalið stemmir ekki við það gamla \(textabút vantar: bútur \d+ af \d+, \d+ stafir\)\.$/);
  // (b) tölu vantar: önnur af tveimur eins línum hverfur (hver textabútur stendur enn, en tölurnar eru færri)
  keyra(S => { const f = S.tafla; S.tafla = (h, r, o) => f(h, r.slice(0, 1), o); }, /^skjalasnid_smidi_brast: reikningur R-000123: Nýja skjalið stemmir ekki við það gamla \(tölu vantar: \d+ stafa tala, \d+ af \d+\)\.$/);
  // (c) ný tala sem gamla skjalið ber ekki
  keyra(S => { const f = S.samtolur; S.samtolur = l => f(l) + '<div>Aukagjald 987.654 kr</div>'; }, /^skjalasnid_smidi_brast: reikningur R-000123: Nýja skjalið stemmir ekki við það gamla \(ný tala: \d+ stafa\)\.$/);
});

test('233: gamli teiknarinn stendur orðréttur og óháður nýja sniðinu; skrárnar bera enga git-, net- eða grunnskrif vegna útlitsins', () => {
  const i = s233.indexOf('async function gamlaTeikna(doc, sale, co)'), j = s233.indexOf("return doc.output('blob')");
  assert.ok(i > 0 && j > i, 'gamli teiknarinn heitir gamlaTeikna og endar á gamla skilagildinu');
  const gamli = s233.slice(i, j);
  assert.ok(!/Skjalasnid/.test(gamli), 'gamli teiknarinn veit ekki af nýja sniðinu');
  for (const t of ["doc.text('Reikningur', labelX, rightY)", "metaRow('Greiðsl.skilm.:', paymentTermsFor(sale.greitt_med))", "totRow('Til greiðslu :', fmtKr(total), { bold: true, big: true })", "throw new Error('Reikningur er tómur — engar línur ('"]) assert.ok(gamli.includes(t), t);
  assert.match(s10, /function buildHTML\(ctx\) \{\n    const t = ctx\.totals;/); assert.ok(s10.includes('<div class="sheet">') && s10.includes("window.SalaInvoice = { render, renderFromSale, paymentTermsFor, version: 'v8' };"));
});
