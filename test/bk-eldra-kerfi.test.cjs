// Brunakerfi: skoðun ársins sem er til úr ELDRA kerfi (skýrsluskjal + Stólpa-reikningur) má ekki sýnast sem óskoðað. Keyrsla:
//   node --test test/bk-eldra-kerfi.test.cjs
//
// AF HVERJU: Agnar 30.11.2026 (Center Hótel – Grandi): „fyrirtæki sem voru skoðuð fyrr á árinu í gamla kerfinu, þá kemur inn á
// brunakerfisþjónustusíðunni okkar eins og það sé eftir að skoða, en mætti uppfæra stöðuna þarna, svo það verði ekki ruglingur".
// Mælt sama dag: skýrsluskjal 2026 og reikningur R-108001 (579.424 kr, Stólpi, greitt) í customer_documents, engin röð í
// brunakerfi_skyrslur — vinnusíðan (274) sagði „Skýrsla 2026 vantar · enginn reikningur · Byrja skoðun 2026" og hetjuboxið (500)
// „Engin skýrsla 2026 enn · Velta 2026 0 kr". Fimm staðir voru í þessari stöðu. Hegðunin sjálf er prófuð í vafra; þetta festir reglurnar.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const les = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const P274 = les('js/patches/274-brunakerfi-fyrirtaeki.js'), P500 = les('js/patches/500-profill-i.js');

test('274: app-skýrsla ársins gengur alltaf fyrir; eldra kerfi telst aðeins þegar engin slík er til', () => {
  assert.match(P274, /const eldra = \(function \(\) \{\s+if \(C\.reports\.some\(r => \+r\.year === NOW\)\) return null;/);
  assert.match(P274, /skjol: docs, skjalInv: invSkjol \};/, 'árið ber skjölin sín áfram');
  assert.match(P274, /hasInv: !!inv, hefur:/, 'hasInv er óbreytt — 291 les það sem „hetjan teiknaði reikningsröð"');
  assert.match(P274, /is_duplicate,amount,stolpi_stada'\)/, 'upphæð og Stólpa-staða lesin með skjölunum');
});

test('274: plötur, blað, takkar og fótur segja sömu sögu og hausinn', () => {
  assert.match(P274, /\(eldra && eldra\.sk \? 'Skýrsla ' \+ NOW \+ ' · eldra kerfi' : 'Skýrsla ' \+ NOW \+ ' vantar'\)/);
  assert.match(P274, /const skyrslaPc = repNow \? .* : \(eldra && eldra\.sk \? 'ok' : 'vantar'\);/);
  assert.match(P274, /\(eldra && eldra\.invTxt \? eldra\.invTxt : \(hetja && hetja\.hasInv \? 'reikningsskjal tengt' : 'enginn reikningur'\)\)/);
  assert.match(P274, /<b>Skoðað ' \+ NOW \+ .* í eldra kerfi\.<\/b> Skýrslan er í skjölum/);
  assert.match(P274, /data-repview="' \+ esc\(eldra\.url\) \+ '"/, 'skýrslan opnast í skjalaglugganum — ekki dregin inn í rammann (ákvörðun 30.09.2026)');
  assert.ok(!/eldra\.url[^\n]{0,200}<iframe/.test(P274), 'enginn rammi með gamla skjalinu');
  assert.match(P274, /\(eldra && eldra\.sk \? '' : '<button type="button" class="_bkc-act b274-graenn b274-stong" id="_bkc-nyfotur">/, 'græni „Búa til úttektarskýrslu" hverfur þegar árið er afgreitt');
  assert.match(P274, /id="_bkc-new">/, '„＋ Önnur skoðunarskýrsla" stendur alltaf eftir — ný skýrsla er áfram möguleg');
});

test('274: tóma staðan er óbreytt þegar ekkert er til fyrir árið', () => {
  assert.match(P274, /Tóm skoðunarskýrsla bíður — búnaðaryfirlit, mælingar og kostnaðarliðir\./);
  assert.match(P274, /id="_bkc-repny">＋ Byrja skoðun ' \+ NOW/);
  assert.match(P274, /📄 Búa til úttektarskýrslu<span class="b274-p">· ' \+ NOW \+ ' vantar<\/span>/);
});

test('500: skýrsla ársins kemur úr sameiginlegu stöðusýninni; veltan aðeins úr reikningum MERKTUM brunakerfi', () => {
  assert.match(P500, /function bkEldra\(fid\)/);
  assert.match(P500, /from\('v_thjonusta_stada'\)\.select\('skyrsla_ar,reikningur_ar,stada_ars,sidasta_skodun'\)\.eq\('fyrirtaeki_id', \+fid\)\.eq\('kerfi', 'brunavidvorunarkerfi'\)/, 'sama heimild og Rekstrarfélög og gáttin (R6)');
  assert.match(P500, /if \(sk && sk\.status === 'final' && sk\.dags\) nyrra\(sk\.dags\); else if \(el && el\.sidast\) nyrra\(el\.sidast\);/, '„Síðast": lokin skýrsla ber sinn dag; annars það nýrra af korti og stöðusýn');
  assert.match(P500, /skyrsla: !!\(v && \+v\.skyrsla_ar === Y\)/);
  assert.match(P500, /\.eq\('doc_type', 'reikningur'\)\.eq\('vidskiptategund', 'brunakerfi'\)/, 'ómerktur eða annarrar þjónustu reikningur er aldrei brunakerfisvelta');
  assert.match(P500, /filter\(function \(q\) \{ return !q\.is_duplicate; \}\)/, 'tvítök ekki talin');
  assert.match(P500, /var eldraSk = !!\(el && el\.skyrsla && !\(sk && sk\.ar === Y\)\);/, 'app-skýrsla ársins gengur fyrir í textanum');
  assert.match(P500, /velta: \(c \? \+c\['revenue_' \+ Y\] \|\| 0 : 0\) \|\| \(el \? el\.velta : 0\)/, 'áskriftarkortið gengur fyrir; skjölin aðeins þegar það er 0 (engin tvítalning)');
  assert.match(P500, /b\.eldraSk \? 'Skýrsla ' \+ b\.Y \+ ': í skjölum · eldra kerfi'/);
  assert.match(P500, /d\.bkEldra = _fid \? bkEldra\(_fid\) : null;/);
});
