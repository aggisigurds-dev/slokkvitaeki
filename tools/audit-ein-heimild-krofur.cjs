#!/usr/bin/env node
/* Öryggisnet — EIN HEIMILD UM ÞAÐ HVORT KRAFA ER SEND (Agnar, 07.11.2026):
 *   „búinn að þurfa að þurfa að greina svo margt oft sama hlutinn."
 *
 * Þennan dag fann ég út að sama spurningin — „hvaða kröfur eru ósendar?" — var
 * svarað á tvo vegu með ólíkum tölum: ný sýn sagði 9 raðir / 662.759 kr., en
 * Vinnusamantektin (489) sagði 23 / 2,5 m.kr. Báðar voru réttar; þær mældu bara
 * ekki það sama (14 af 23 bera kreditnótu, einn er staðgreiðsla). Munurinn kostar
 * EKKI rangt svar — hann kostar það að Agnar þarf að greina muninn sjálfur í hvert
 * skipti sem hann sér tvær tölur. Það er þreytan sem hann lýsti.
 *
 * Skilyrðið sem skilgreinir „ósend krafa" er samsett úr ÞREMUR merkjum:
 *     greitt_med='reikningur'  ·  krafa_sent_at  ·  dk_invoice_id
 * Hver skrá sem notar öll þrjú er sjálfstæð útfærsla á sömu reglu og getur rekið
 * í sundur við hinar þegar reglan breytist. Við mælingu 07.11.2026 voru þær ELLEFU.
 *
 * Þessi vörður REFACTORAR EKKI þær ellefu — það væri áhættusamt og utan tilefnis.
 * Hann FRYSTIR fjöldann: tólfta útfærslan fer rauð og á að lesa sýnina í staðinn:
 *     v_krafa_ekki_send         — breiða talan, SÖMU skilyrði og 489 (23 · 2,5 m.kr.)
 *     v_krafa_ekki_send_adgerd  — sá hluti sem má raunverulega senda (7 · 618.409 kr.)
 * Báðar bera `comment on view` með gildrunum. Sjá minni feedback_maelingin_er_lika_til.
 *
 * UPPFÆRT 08.11.2026 — aðgerðarsýnin fór úr 9/662.759 í 7/618.409. Ástæðan er ÞRIÐJA
 * heimildin sem engin af útfærslunum ellefu las: `payday_invoices_slokk`. Reikningur sem
 * var sendur og kreditfærður Í PAYDAY ber hvorki `credit_of` né `dk_invoice_id` í `solur`
 * og lítur þar því út eins og ósendur. Sex af þeim 23 eru þannig (fimm CREDIT + ein ⏸ BÍÐA),
 * samtals 221.231 kr. Sýnin ber núna dálkana `payday_stada` og `i_bid`.
 *
 * MÆLT SAMA DAG: af þessum ellefu útfærslum lesa FIMM Payday-spegilinn (166, 190, 368, 369,
 * 420) og SEX gera það ekki (142, 197, 386, 430, 489 og fjarmal-yfirlit). Það er ekki villa
 * í sjálfu sér — 489 á að sýna breiðu töluna og gerir það rétt — en það þýðir að enginn
 * þeirra sex getur sagt hverjar MÁ SENDA. Sú spurning á að fara í `v_krafa_ekki_send_adgerd`.
 *
 * STATÍSKUR: enginn gagnagrunnur, ekkert net. Keyrir á sekúndubroti.
 */
'use strict';
const fs = require('fs');
const path = require('path');

// ── GRUNNLÍNA (mæld 07.11.2026) ────────────────────────────────────────────────
// Ellefu skrár sem fyrir eru nota öll þrjú merkin. Þær eru NAFNGREINDAR svo
// vörðurinn sjái muninn á „ný útfærsla bættist við" og „ein var endurnefnd".
const BASELINE_DAGS = '07.11.2026';
const LEYFDAR = [
  'slokkvitaeki/js/patches/142-sale-editor.js',
  'slokkvitaeki/js/patches/166-krofu-yfirlit.js',
  'slokkvitaeki/js/patches/190-thjonustu-verkstaedi.js',
  'slokkvitaeki/js/patches/197-bokhald-yfirferd.js',
  'slokkvitaeki/js/patches/368-thjonustubord5.js',
  'slokkvitaeki/js/patches/369-krofu-vinnugluggi.js',
  'slokkvitaeki/js/patches/386-slokkvikerfi-skyrsla.js',
  'slokkvitaeki/js/patches/420-stjornstod-samstilling.js',
  'slokkvitaeki/js/patches/430-verkspjald.js',
  'slokkvitaeki/js/patches/489-vinnusamantekt.js',
  // 17.12.2026: 580 „Breyta reikningi" spyr um EINA sölu (má hún fara í sendingar-/afturköllunarröðina?), ekki „hvaða kröfur eru ósendar" — hún þarf
  // dk_invoice_id og sendimerkin til að afturkalla rétt og lesa til baka. Ekkert lista- eða talningarmál; sama regla og 142 `erIPayday` + Payday-spegillinn.
  'slokkvitaeki/js/patches/580-breyta-reikningi.js',
  // 24.12.2026: 588 spyr um sölur í „greitt síðar" (gleymdist að rukka eða merkja greitt?), ekki „hvaða kröfur eru ósendar". Báðar v_krafa_ekki_send-sýnirnar
  // lesa aðeins greitt_med='reikningur' og ná ekki yfir þær. Sendimerkin eru þar einungis til að SLEPPA sölu sem er þegar farin; listinn sendir ekkert.
  'slokkvitaeki/js/patches/588-eftirlitslinur.js',
  'brunaholf/netlify/functions/fjarmal-yfirlit.js',
];

// ── LESA AÐEINS DÁLKANA (24.12.2026) ───────────────────────────────────────────
// Bókhaldsskrárnar sem bættust við í Brunahólfi 17.–23.12.2026 voru lesnar línu fyrir línu. Þessar fjórar sækja dálkana
// og SÝNA þá (dagsetning kröfu í lista, uppfletting á dk_invoice_id); engin þeirra svarar „er krafan send?". Þær eru því
// ekki útfærsla á reglunni — en leyfið gildir aðeins á meðan svo er: komi skilyrði á krafa_sent_at í skrána er hún RAUÐ.
const LESA_ADEINS = {
  'brunaholf/netlify/functions/_bok-hragogn.js': 'dálkurinn „krafa send" í Hrágögnum; dk_invoice_id til að finna PDF',
  'brunaholf/netlify/functions/_bok-utgefnir.js': 'claim/issued sýnt í reikningaskrá Heimdall',
  'brunaholf/netlify/functions/bok-hragogn.js': 'sækir dálkana fyrir _bok-hragogn',
  'brunaholf/netlify/functions/rekstrarreikningur.js': 'sækir dálkana fyrir _rekstrarreikningur',
};
// Fimmta skráin, _rekstrarreikningur.js (osendarSlokkvitaeki), ER ný útfærsla og er EKKI leyfð: hún sleppir ekki sölum sem
// eru merktar í bið, svo hún sagði 5 sölur þar sem v_krafa_ekki_send_adgerd sagði 4 (mælt 24.12.2026). Rautt þar til hún les sýnina.
const AKVORDUN = [
  /!\s*\(?\s*[\w$.?[\]]*krafa_sent_at/,                                  // !s.krafa_sent_at
  /krafa_sent_at\s*(?:&&|\?(?![.?]))/,                                    // s.krafa_sent_at && … · s.krafa_sent_at ? …
  /krafa_sent_at\s*(?:\|\||\?\?)\s*(?!null\b|''|""|undefined\b)/,         // || næsta merki (ekki sjálfgefið gildi)
  /krafa_sent_at\s*[!=]==?/,                                             // === null
  /\b(?:if|filter|some|every|find)\s*\([^;\n]*krafa_sent_at/,            // if (… krafa_sent_at …)
  /krafa_sent_at=(?:not\.)?is\./,                                        // PostgREST-sía
];
const akvedur = (t) => t.split('\n').some((l) => l.includes('krafa_sent_at') && AKVORDUN.some((re) => re.test(l)));

const ROT = path.join(__dirname, '..');                 // …/slokkvitaeki
const HEIMA = path.join(ROT, '..');                     // …/ (bæði repóin)
// 17.11.2026 (lota 9): slóðin er reiknuð frá rót HVERS repós, ekki frá …/<repó-nafn>. Áður varð vörðurinn RAUÐUR
// (10 „nýjar" útfærslur) í hverju git-vinnutré sem heitir ekki „slokkvitaeki" (t.d. C:/projects/slokk-lota9) — slóðin
// varð „slokkvitaeki/../slokk-lota9/js/…" og passaði ekki við LEYFDAR. Engin útfærsla hafði bæst við.
const BH = process.env.BRUNAHOLF_ROOT || path.join(HEIMA, 'brunaholf');
const MOPPUR = [
  ['slokkvitaeki', ROT, path.join(ROT, 'js')],
  ['slokkvitaeki', ROT, path.join(ROT, 'gatt')],
  ['brunaholf', BH, path.join(BH, 'js')],
  ['brunaholf', BH, path.join(BH, 'netlify', 'functions')],
];

function skrar(dir) {
  const ut = [];
  if (!fs.existsSync(dir)) return ut;
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, f.name);
    if (f.isDirectory()) ut.push(...skrar(p));
    else if (f.name.endsWith('.js')) ut.push(p);
  }
  return ut;
}

const fundnar = [], adeinsLestur = [];
for (const [repo, rot, dir] of MOPPUR) {
  for (const p of skrar(dir)) {
    const t = fs.readFileSync(p, 'utf8');
    if (t.includes('krafa_sent_at') && t.includes('dk_invoice_id') && t.includes('greitt_med')) {
      const nafn = repo + '/' + path.relative(rot, p).split(path.sep).join('/');
      (LESA_ADEINS[nafn] && !akvedur(t) ? adeinsLestur : fundnar).push(nafn);
    }
  }
}
fundnar.sort();

const nyjar = fundnar.filter((f) => !LEYFDAR.includes(f));
const horfnar = LEYFDAR.filter((f) => !fundnar.includes(f));

if (nyjar.length) {
  console.log('RED: ' + nyjar.length + ' NÝ sjálfstæð útfærsla á „er krafan send?" frá ' + BASELINE_DAGS
    + ' (grunnlína ' + LEYFDAR.length + ', nú ' + fundnar.length + ')');
  nyjar.forEach((f) => console.log('   • ' + f + (LESA_ADEINS[f] ? '   (las áður aðeins dálkana, en ber nú skilyrði á krafa_sent_at)' : '')));
  console.log('HVAÐ Á AÐ GERA: lestu sýnina í stað þess að endurreikna regluna —');
  console.log('   v_krafa_ekki_send (breiða talan, sömu skilyrði og 489) eða');
  console.log('   v_krafa_ekki_send_adgerd (það sem má raunverulega senda).');
  console.log('   Sé ný útfærsla óhjákvæmileg: bættu skránni í LEYFDAR hér og segðu AF HVERJU.');
  process.exitCode = 1;
} else {
  console.log('OK — ' + fundnar.length + ' þekktar útfærslur á „er krafan send?" (grunnlína '
    + LEYFDAR.length + ' frá ' + BASELINE_DAGS + '); engin ný'
    + (adeinsLestur.length ? ' · ' + adeinsLestur.length + ' lesa aðeins dálkana' : '') + '.'
    + (fs.existsSync(BH) ? '' : ' ⚠ Brunahólf ekki við hliðina — aðeins þetta repó lesið.')
    + (horfnar.length && fs.existsSync(BH) ? ' ATH: ' + horfnar.length + ' úr grunnlínunni finnast ekki lengur ('
      + horfnar.join(', ') + ') — uppfærðu LEYFDAR.' : ''));
}
