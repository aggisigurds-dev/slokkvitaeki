// 24.12.2026: letur sem mældist undir 4,5:1 á skjámyndum (dökkt á dökku, hvítt á ljósu). Litirnir eru lesnir úr kóðanum og
// hlutfallið reiknað á flötinn sem mældist undir þeim — flöturinn er skráður hér, liturinn sóttur í skrána.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const les = (f) => fs.readFileSync(path.join(__dirname, '..', 'js/patches', f), 'utf8').replace(/\r\n/g, '\n');

const rgb = (h) => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map((c) => c + c).join(''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
const lum = (h) => rgb(h).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
const skil = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
function litur(f, re) { const m = les(f).match(re); assert.ok(m, f + ': fann ekki ' + re); return m.slice(1); }
function nog(nafn, a, b, mork) { const s = skil(a, b); assert.ok(s >= (mork || 4.5), nafn + ': ' + a + ' á ' + b + ' = ' + s.toFixed(2) + ':1'); }

test('398: flokkahausinn í Vörum á sinn eigin flöt og bæði heiti og fjöldi sjást á honum', () => {
  const s = les('398-vorur-midar.js');
  const haus = s.match(/div:has\(>span\[style\*="text-transform:uppercase"\]\[style\*="font-weight:800"\]\)\{background:(#[0-9a-f]{6})!important/);
  assert.ok(haus, 'hausinn má ekki vera gagnsær: þá ræður liturinn undir honum hvort letrið sést');
  const [nafn] = litur('398-vorur-midar.js', /V \+ 'span\[style\*="text-transform:uppercase"\]\[style\*="font-weight:800"\]\{[^}]*?;color:(#[0-9a-f]{3,6})!important/);
  const [fjoldi] = litur('398-vorur-midar.js', />span:not\(\[style\*="text-transform:uppercase"\]\)\{[^}]*?;color:(#[0-9a-f]{3,6})!important/);
  nog('heiti', nafn, haus[1]); nog('fjöldi', fjoldi, haus[1]);
});

test('313: skanninn lætur dökka hausinn, ljósu kaflapillurnar og kortapinnana í friði', () => {
  const s = les('313-contrast-clarity.js');
  const skip = s.match(/const SKIP_CLOSEST = '([^']+)'/)[1].split(',');
  for (const v of ['#view-allir-vidsk .page-title', '.tbm-sec', '.vkl-sec', '.bs-pin', '.rfa__head']) assert.ok(skip.includes(v), v);
  assert.doesNotMatch(s, /prefixed\('\.view \.tbm-sec span\.tbm-sec-n'\)/, 'hvít tala á ljósgrárri pillu');
});

test('425 og 418: Hreinsa allt, síutalan og smáletrið í hetjunni', () => {
  const [plata] = litur('425-allir-brunastal.js', /r\('#_av-clear-x', 'height:28px;background:' \+ (SILVER) \+/);
  assert.equal(plata, 'SILVER');
  nog('Hreinsa allt', litur('425-allir-brunastal.js', /r\('#_av-clear-x',.*?;color:(#[0-9a-f]{6});/)[0], '#dfe3ea');
  nog('síutala 425', '#ffffff', litur('425-allir-brunastal.js', /r\('#_av-more b',.*?;background:(#[0-9a-f]{6});color:#fff/)[0]);
  nog('síutala 418', '#ffffff', litur('418-skodun-efri.js', /r\('\.b418-fleiri > button b',.*?;background:(#[0-9a-f]{6});color:#fff/)[0]);
  for (const [f, k] of [['425-allir-brunastal.js', 'b425'], ['418-skodun-efri.js', 'b418'], ['190-thjonustu-verkstaedi.js', 'b190']]) {
    nog(k + '-l small', litur(f, new RegExp("r\\('\\." + k + "-l small', 'color:(#[0-9a-f]{6});"))[0], '#455566');
  }
});

test('núllin í miðanúmerum (R-00) lesast á silfrinu á öllum borðum', () => {
  for (const [f, re] of [['389-tilbuin-midar.js', /\.tbm-num0\{color:(#[0-9a-f]{6})/], ['390-verkstaedi-midar.js', /\.vkm-num0\{color:(#[0-9a-f]{6})/], ['143-drog-list.js', /\.dr2-num i\{font-style:normal;color:(#[0-9a-f]{6})/]]) {
    nog(f, litur(f, re)[0], '#f4f6f9');
  }
});

test('hvítt letur á takka eða plötu: platan er nógu dökk', () => {
  nog('Tilbúið (268)', '#ffffff', litur('268-aksturslisti-vakt.js', /tilbuid:\s+\{ label: 'Tilbúið', col: '(#[0-9a-f]{6})'/)[0]);
  nog('Hlaðið (268)', '#ffffff', litur('268-aksturslisti-vakt.js', /color:#fff;background:(#[0-9a-f]{6});border-radius:99px;padding:3px 10px/)[0]);
  const [a, b] = litur('190-thjonustu-verkstaedi.js', /\.sv-acts \._sv-act\[data-act="buid"\]\{[^}]*?linear-gradient\(150deg,(#[0-9a-f]{6}),(#[0-9a-f]{6})\)/);
  nog('Búið ljósari endi', '#ffffff', a); nog('Búið dekkri endi', '#ffffff', b);
  for (const l of litur('219-bilstjori.js', /\.bt \.pill--pending\{background:linear-gradient\(145deg,(#[0-9a-f]{6}),(#[0-9a-f]{6}) 55%,(#[0-9a-f]{6})\)/)) nog('Þessi mánuður', '#ffffff', l);
});

test('219: ártöl og kortapinnar bílstjóra', () => {
  nog('ártal', litur('219-bilstjori.js', /\.bt \.bs-yr\{[^}]*?color:(#[0-9a-f]{6});/)[0], '#eef1f5');
  const [gr, ra, gu] = litur('219-bilstjori.js', /\.bt \.pin--done\{background:(#[0-9a-f]{6})\}\.bt \.pin--overdue\{background:(#[0-9a-f]{6})\}\.bt \.pin--pending\{background:(#[0-9a-f]{6})\}/);
  nog('grænn pinni', '#ffffff', gr); nog('rauður pinni', '#ffffff', ra);
  nog('gulur pinni', litur('219-bilstjori.js', /\.pin--pending\+b\{color:(#[0-9a-f]{6})\}/)[0], gu);
});

test('538: letur á appelsínugulu í Rekstrarfélögum er dökkt', () => {
  const s = les('538-rekstrarfelog-thema.js');
  const allar = [...s.matchAll(/button\[aria-pressed="true"\]\{background:(#ff6702)(?:!important)?;color:(#[0-9a-f]{3,6})/g)];
  assert.ok(allar.length >= 2);
  allar.forEach((m) => nog('valinn', m[2], m[1]));
  const hnappar = [...s.matchAll(/#?_rf_addb?\{background:' \+ APP4? \+ '!important;color:(#[0-9a-f]{3,6})!important/g)];
  assert.equal(hnappar.length, 4);
  for (const h of hnappar) for (const f of ['#ff8a1f', '#ff6702', '#ec5300']) nog('Nýtt rekstrarfélag', h[1], f, 4.0);
});

test('Fyrirtæki: röðunarörvarnar sjást á ljósa dálkahausnum', () => {
  assert.match(les('313-contrast-clarity.js'), /table thead th \*:where\(:not\(\._cl_arrow\)\)/, '313 má ekki hvíta örina');
  const cl = fs.readFileSync(path.join(__dirname, '..', 'js/companieslist.js'), 'utf8');
  nog('óvirk ör', cl.match(/⇅';arrow\.style\.color='(#[0-9a-f]{6})'/)[1], '#eef1f6');
});

test('Kröfu yfirlit: takkaletur á silfri; Bílstjóri: „Velja nafn" á ljósu stáli', () => {
  for (const h of ['Breyta', 'Bakfæra', 'Afturkalla']) nog(h, litur('166-krofu-yfirlit.js', new RegExp("'" + h + "', '(#[0-9a-f]{6})'"))[0], '#ecedf3');
  nog('Velja nafn', litur('396-bilstjori-spjaldtolva.js', /#_bs-empchip\[style\*="background:transparent"\]\{color:(#[0-9a-f]{6})!important/)[0], '#e6e9ee');
});

// ── 25.12.2026 (bb05f981): skönnun á aðalborðunum í 390, 980 og 1440 px ─────────────────────────────────────────────────────
const vm = require('node:vm');
function v4css() {
  const ctx = { console, document: { getElementById: () => ({}), createElement: () => ({}), head: { appendChild() {} } } };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(les('535-bord-thema-v4.js'), ctx);
  // ber selector (án :host-forskeytis) → allar yfirlýsingar hans, í röð
  const ut = new Map();
  for (const m of ctx.ThbThemaV4.css().matchAll(/([^{}]+)\{([^{}]*)\}/g)) for (const h of m[1].split(/,(?![^(]*\))/)) {
    const k = h.trim().replace(/^:host\((?:\[[^\]]*\])+\)\s*/, '');
    ut.set(k, (ut.get(k) || '') + ';' + m[2]);
  }
  return ut;
}
const eigind = (y, n) => { const m = [...(y || '').matchAll(new RegExp('(?:^|;)' + n + ':([^;]+)', 'g'))]; return m.length ? m[m.length - 1][1].trim() : ''; };

test('V4: enginn flötur sem 368 málar ljósan stendur eftir ljós undir hvítu letri', () => {
  const v4 = v4css(); const eftir = [];
  for (const lina of les('368-thjonustubord5.js').split('\n')) {
    if (!/^\s*'/.test(lina)) continue;
    for (const m of lina.matchAll(/([.#a-z][^{}'"]*(?:\[[^\]]*\][^{}']*)?)\{([^{}]*)\}/g)) {
      const bg = m[2].match(/background(?:-color)?:(#[0-9a-f]{6}|#[0-9a-f]{3})\b/);
      if (!bg || lum(bg[1]) < 0.5) continue;
      for (const s of m[1].split(',').map((x) => x.trim())) {
        if (/ img$/.test(s) || s === '.tag.ok') continue;   // mynd hefur ekkert letur; .tag í V4 er sértækari en .tag.ok
        if (!/background/.test(v4.get(s) || '')) eftir.push(s);
      }
    }
  }
  assert.deepEqual(eftir, []);
});

test('V4: leitarlisti, skýringarreitur, „Merkja á" og villulínan lesast', () => {
  const v4 = v4css(); const pop = eigind(v4.get('.pop'), 'background'), valid = eigind(v4.get('.pitem.on'), 'background');
  for (const [s, bg] of [['.pitem', pop], ['.pitem span', pop], ['.plbl', pop], ['.pnone', pop], ['.pitem', valid], ['.pitem span', valid], ['.skmx', eigind(v4.get('.skmx'), 'background')]]) nog('V4 ' + s, eigind(v4.get(s), 'color'), bg);
  nog('V4 valinn „Merkja á"', eigind(v4.get('.skmp button[aria-checked="true"]'), 'color'), '#cdd8e8');
  for (const s of ['.err', '.skyrrit textarea', '.skmp button']) nog('V4 ' + s, eigind(v4.get(s), 'color'), '#17386a');   // ljósasti flötur undir þeim
});

test('313 lætur flokkahausinn í Vörum og útgáfumerkið í friði, og bæði lesast í sínum eigin litum', () => {
  const skip = les('313-contrast-clarity.js').match(/const SKIP_CLOSEST = '([^']+)'/)[1].split(',');
  for (const v of ['.vorur-flokkahaus', '._build-stamp']) assert.ok(skip.includes(v), v);
  nog('útgáfumerki', litur('391-hlidarstika-midar.js', /' > \._build-stamp\{[^}]*?[;{]color:(#[0-9a-f]{6})/)[0], '#0c0d10');
});

test('399: titillinn á Kröfu yfirliti í síma stendur á dökku málmspjaldi eins og á skjánum', () => {
  const s = les('399-krofu-simi-midar.js');
  assert.match(s, /'html\[data-viewmode="mobile"\] body #view-krofu-yfirlit#view-krofu-yfirlit' \+ P \+ ' \.page-title\{background-image:' \+ STRIPE \+ METAL/);
  // 409 (_s409-nidri) og 166 (appmode) dekkja titilinn þegar hann stendur neðarlega; á dökkri plötu varð hann þá svartur á svörtu.
  assert.match(s, /P \+ ' \.page-title h1\{color:#fff!important;-webkit-text-fill-color:#fff!important\}'/);
  const metal = s.match(/const METAL = '([^']+)'/)[1].match(/#[0-9a-f]{6}/g);
  for (const m of metal) { nog('titill', '#ffffff', m); nog('mánuður', litur('166-krofu-yfirlit.js', /MA \+ '\.ky-month\{color:(#[0-9a-f]{6})/)[0], m); }
});

test('166: haus Kröfu yfirlits á skjá á sína eigin dökku plötu (treystir ekki á hallann undir síðunni)', () => {
  const s = les('166-krofu-yfirlit.js');
  assert.match(s, /'\.kym-head\{display:flex;[^']*background:' \+ METAL \+ ';/);
  const grunnur = s.match(/const METAL = '([^']+)'/)[1].match(/linear-gradient\(180deg[^)]*\)/)[0].match(/#[0-9a-f]{6}/g);
  const [raudur] = litur('166-krofu-yfirlit.js', /'\.kym-kicker\{[^}]*?;color:(#[0-9a-f]{6})/);
  for (const g of grunnur) { nog('Innheimta', raudur, g); nog('undirlína', '#c9d0da', g); }
});
