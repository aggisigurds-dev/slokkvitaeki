#!/usr/bin/env node
/* audit-pagination — finnur Supabase-fyrirspurnir sem geta lent á 1000-raða þakinu.
 *
 * PostgREST skilar að HÁMARKI 1000 röðum sjálfgefið ("Max rows" í Supabase API
 * stillingum). Fyrirspurn án .range() á töflu með fleiri en 1000 raðir skilar
 * ÞÖGULT bara fyrstu 1000 — engin villa, engin viðvörun, bara gögn sem vantar.
 *
 * Þetta beit okkur 2026-07-20. Dæmi sem fundust og voru lagfærð:
 *   • fyrirtækjalistinn taldi 1000 af 6.385 tækjum (84% vantaði)
 *   • Stjórnstöðin sá 1000 af 3.749 tækjum á gjalddaga (73% vantaði)
 *   • ársskoðunar-árdálkurinn sýndi „vantar" fyrir ~690 fyrirtæki
 *
 * Rétta lausnin er ALDREI að hækka þakið í Supabase — það hægir á öllu og færir
 * bara klettinn. Blaðsíðuflettu í staðinn:
 *     DB.fetchAll((from, to) => <fyrirspurn>.range(from, to))
 *
 * Keyrsla:  node tools/audit-pagination.cjs [mappa]      (sjálfgefið "js")
 * Skilar 0 ef ekkert grunsamlegt finnst, annars 1 (nothæft í CI).
 *
 * ATH: uppfærðu BIG þegar tafla fer yfir ~1000 raðir:
 *   select relname, n_live_tup from pg_stat_user_tables
 *    where schemaname='public' and n_live_tup > 900 order by n_live_tup desc;
 */
'use strict';
const fs = require('fs'), path = require('path');

// Töflur sem eru YFIR 1000 raðir í dag — fyrirspurn án .range() á þær tapar
// gögnum núna. Mælt 10.09.2026: fyrirtaeki 1460 (1311 óeydd) · customers_base 1142.
// 13.09.2026: thjonustubeidni fór yfir þakið — 1026 raðir (821 óeyddar); audit-rodafjoldi varð rauður.
// 14.09.2026: solur sett hér ÁÐUR en hún fer yfir — 832 raðir, +5,5 á dag, 1000 um miðjan október.
// Allar ópöguðu solur-fyrirspurnirnar voru blaðsíðuflettar sama dag, svo BASELINE helst 0.
const BIG = ['email_digest', 'ajour_registrations', 'uttaeki', 'timavera_entries',
             'customer_documents', 'geocode_cache', 'fyrirtaeki', 'customers_base', 'thjonustubeidni', 'solur',
             // 04.12.2026: verkbeidnir 1.046 raðir — audit-rodafjoldi rauður. Átta fyrirspurnir blaðsíðuflettar sama dag.
             'verkbeidnir'];

/* NÆSTU Í RÖÐINNI — mælt 10.09.2026, ALLAR UNDIR ÞAKINU ENN:
 *     thjonustubeidni          854   (146 raðir eftir)
 *     solur                    806   (194 raðir eftir)
 *     arsskodun_report_facts   649   (351 raðir eftir — ein röð á fyrirtæki,
 *                                     svo þakið hennar er fjöldi fyrirtækja: 1311)
 *
 * ÉG SETTI ÞÆR INN Í BIG OG TÓK ÞÆR ÚT AFTUR — og það er þess virði að skrá
 * hvers vegna. Með þeim inni fór talningin úr 4 í 22. Þessar 18 eru ekki villur
 * í dag; töflurnar rúmast allar í einni síðu. Eini kosturinn til að halda þeim
 * inni hefði verið að hækka BASELINE úr 4 í 22 — og þar með að þagga niður
 * nákvæmlega jafn mörg raunveruleg tilvik og hún hefði afhjúpað. Baseline sem er
 * hækkuð til að fá grænt er ekki vörður, hún er slökkvari. (Sbr. audit-invoice-guard
 * sem stóð grænn á BASELINE = 40 yfir 40 tómum sölum.)
 *
 * ÞESSI HLIÐ ER NÚ MÆLD (10.09.2026): tools/audit-rodafjoldi.cjs telur þessar
 * þrjár töflur í hverri netkeyrslu og verður RAUÐUR daginn sem ein fer yfir 1000
 * — áður en fyrsta röðin týnist. Rétta lausnin var ekki að giska í kóða heldur
 * að MÆLA raðafjöldann; sá vörður þarf net og á því heima þar, ekki hér.
 *
 * Þegar tafla fer yfir 1000: færðu hana upp í BIG og lagaðu það sem hún flaggar.
 *   select relname, n_live_tup from pg_stat_user_tables
 *    where schemaname='public' and n_live_tup > 900 order by n_live_tup desc;
 */

// Mældar undanþágur — fyrirspurnir sem skila örugglega vel undir 1000 röðum.
// Hver færsla ber ástæðu svo hægt sé að endurmeta þegar gögnin vaxa.
const ALLOW = [
  [/status['"]\s*,\s*['"]geymsla/,            'geymsla = 7 raðir'],
  [/is_bank_only/,                            'is_bank_only = 218 raðir'],
  [/gte\(\s*['"]next_insp/,                   'dagsetningargluggi (~408 raðir)'],
  [/gte\(\s*['"]last_insp/,                   'dagsetningargluggi (vikuskýrsla)'],
  [/gte\(\s*['"]created_at/,                  'aðeins nýlegar raðir'],
  [/eq\(\s*['"]year['"]/,                     'eitt ár (~547 raðir)'],
  [/like\(\s*['"]serial['"]/,                 'eitt raðnúmera-forskeyti'],
  [/ilike\(\s*['"]client['"]|client\.ilike|client\.eq/, 'eitt fyrirtæki'],
  [/eq\(\s*['"]client['"]/,                   'tæki EINS fyrirtækis'],
  [/ilike\(\s*['"]nafn['"]/,                  'nafnaleit (fá svör)'],
  [/custFilter/,                              'leitarsía notanda'],
  [/report_doc_id\.eq\.['"]\s*\+\s*did\s*\+\s*['"],invoice_doc_id\.eq\.['"]\s*\+\s*did/, 'pör EINS skjals við aftengingu (199, 274) — mest 2 raðir'],
  [/orParts|ors\.join/,                       'afmarkað við sýnileg fyrirtæki'],
  // 10.09.2026 — síðustu fjórar „þekktu" fyrirspurnirnar, hver MÆLD. Þær stóðu á
  // BASELINE = 4: vörðurinn þagði um þessi fjögur tilvik og hefði þagað um fjögur
  // NÝ til viðbótar. Hver fær nú sína mældu ástæðu, og BASELINE fer í 0.
  // Kennitölu-færslan grípur AÐEINS nákvæmlega tvær kennitala.eq-greinar og ekkert
  // annað: .or('kennitala.eq.X,nafn.ilike.*Y*') er ekki afmarkað og sleppur ekki hér.
  [/\.or\(\s*['"]kennitala\.eq\.['"]\s*\+\s*[\w.$]+\s*\+\s*['"],kennitala\.eq\.['"]\s*\+\s*[\w.$]+\s*\)/,
                                              'ein kennitala í tveimur stafsetningum — mest 11 fyrirtæki á kt (175, 226)'],
  [/eq\(\s*['"]rekstrarfelag['"]/,            'eitt rekstrarfélag — stærsti hópur 65 raðir í customers_base (285)'],
  [/eq\(\s*['"]doc_type['"]\s*,\s*['"]samningur['"]/, 'samningar — 360 raðir ALLS í customer_documents (274); VEX — mælt í hverri keyrslu í audit-rodafjoldi'],
  // 30.12.2026 — hver MÆLD sama dag; vörðurinn stóð í 42 af því þessar 32 eru afmarkaðar á annan hátt en hann þekkti.
  [/\.eq\(\s*['"](num|invoice_number|reikningur_nr|credit_of|kredit_a)['"]/, 'einn reikningur eða kreditnótur hans'],
  [/\.or\(\s*['"]num\.eq\.['"]\s*\+\s*[\w.$]+\s*\+\s*['"],num\.like\.['"]\s*\+\s*[\w.$]+\s*\+\s*['"]-V%['"]\s*\)|\.or\(\s*['"]kredit_a\.eq\.['"]\s*\+\s*\w+\s*\+\s*\(s \? ['"],credit_of\.eq\.['"]/, 'einn reikningur eða verkbeiðni og viðbætur hennar'],
  [/\.like\(\s*['"](num|krafa_note)['"]\s*,\s*(parentNum|upphaf|['"]Leiðrétting á )/, 'framhald EINNAR sölu eða beiðni'],
  [/^\.from\(\s*['"]verkbeidnir['"][\s\S]*\.eq\(\s*['"](customer|dropoff)['"]/, 'verkbeiðnir eins viðskiptavinar eða dags — mest 65 raðir'],
  [/^\.from\(\s*['"](teikning_takn|year_factcheck|verklidur)['"][\s\S]*\.eq\(\s*['"](company_id|co_id|job_id)['"]/, 'einn staður eða eitt verk — mest 50 raðir'],
  [/^\.from\(\s*['"]verkbeidnir['"][\s\S]*\.eq\(\s*['"]status['"]\s*,\s*['"]ready['"]/, 'verk sem bíða afhendingar = 29 raðir'],
  [/lysing\.ilike\.%brunakerf/,               'reikningslínur um brunakerfi = 49 raðir'],
  [/\.in\(\s*['"]id['"]\s*,\s*\[/,           'talin auðkenni'],
  [/\.in\(\s*['"]kennitala['"]\s*,\s*\[\.\.\.new Set/, 'kennitölur eins skannaðs miða'],
];

// ── 30.09.2026 — BIG ER NÚ MÆLT, EKKI SKRIFAÐ ────────────────────────────────
// Agnar: „þessi 1000 villa er oft eitthvað að trufla."
//
// Vörðurinn bar AÐEINS saman við handskrifaðan lista yfir töflur sem eru yfir
// þakinu Í DAG. Hann greip því vandamál dagsins en ekki morgundagsins: mælt
// 30.09 voru þrjár ópagaðar fyrirspurnir á `verkbeidnir` (802 raðir) og
// `vidskiptavinir` (479) — hvorug á listanum, svo hann sagði „ekkert
// grunsamlegt". Vörður með gat er verri en enginn, því hann gefur falskt öryggi.
//
// Hver keyrsla telur nú raðirnar sjálf og tekur með allar töflur sem eru komnar
// að þakinu. NÁLÆGÐARÞAKIÐ er 700, ekki 1000: tafla sem er byrjuð að nálgast á
// að lagast ÁÐUR en hún fer yfir og byrjar að tapa gögnum þegjandi.
// Bregðist mælingin (ekkert net í CI) fellur hann á fasta listann og SEGIR FRÁ
// — hann má aldrei verða rauður né grænn af því að netið brást.
const SUPA = 'https://osfdzskyvisifcwyjkuk.supabase.co';
const KEY = 'sb_publishable_YVpznM5EK01qOdevQwOcIg_rMjTkT7f';
const NALAEGD = 700;

// ── 24.12.2026 — LÉTT TALNING ────────────────────────────────────────────────
// Áður: count=exact á ALLAR 151 töflur og sýnir, allar í einu, í hverri keyrslu. Nú:
//   • Aðeins töflur sem eiga ópagaða fyrirspurn eru taldar; hinar geta ekki breytt niðurstöðunni.
//   • count=estimated: PostgREST telur nákvæmlega upp að þakinu (1000) og notar áætlun skipuleggjandans þar fyrir ofan.
//     Talan er því nákvæm einmitt þar sem hún skiptir máli, og limit=0 sækir engar raðir.
//   • Mest 3 í einu, niðurstaðan geymd í sólarhring utan git (_lettsokn.cjs). `--ferskt` telur upp á nýtt.
//   • Sýnir (v_…) eru ALDREI taldar: talning á sýn reiknar hana alla. Sjá SYNIR hér að neðan.
const { samhlida, geymsla } = require('./_lettsokn.cjs');
const { anAthugasemdaJs: anAthugasemda } = require('./_athugasemdir.cjs');
async function teljaRadir(toflur) {
  const ut = {}, g = geymsla('radafjoldi');
  let sott = 0;
  await samhlida(toflur, async (t) => {
    const n0 = g.lesa(t);
    if (n0 !== undefined) { ut[t] = n0; return; }
    try {
      const r = await fetch(`${SUPA}/rest/v1/${t}?select=*&limit=0`, {
        method: 'HEAD',
        headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, Prefer: 'count=estimated' },
        signal: AbortSignal.timeout(8000),
      });
      const n = r.ok ? parseInt(String(r.headers.get('content-range') || '').split('/')[1], 10) : NaN;
      if (Number.isFinite(n)) { ut[t] = n; sott++; g.setja(t, n); }
    } catch (_) { /* ótalin tafla: sagt frá því að neðan */ }
  });
  // Óinnskráð keyrsla les 0 raðir úr læstum töflum (RLS). Það er ekki mæling: ekkert er þá notað né geymt.
  if (sott && Object.values(ut).every((n) => n === 0)) return {};
  if (sott) g.vista();
  return ut;
}

/* SÝNIR sem kóðinn les án blaðsíðuflettingar, hver mæld einu sinni. Sýn sem er ekki hér er vöktuð eins og hún væri yfir
 * þakinu: ný ópöguð sýnarfyrirspurn er því rauð þar til hún er blaðsíðuflett eða mæld og skráð með dagsetningu. */
const SYNIR = {
  // Mælt 24.12.2026, ein talning á hverja:
  v_krofu_forskodun: 25, v_bakendi_missing_kt: 141, v_bakendi_rf_docs: 17, v_vorur_selt: 80,
  v_taeki_tegundir: 24, v_bgr_yfirlit: 156, v_gleymt_ad_rukka_uttekt: 7,
  // Mælt 30.12.2026:
  v_krafa_ekki_send_adgerd: 8, v_slokkvikerfi_yfirlit: 2,
};

const root = process.argv[2] || 'js';
const files = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (!/node_modules|\.git|dist/.test(p)) walk(p); }
    else if (e.name.endsWith('.js')) files.push(p);
  }
})(root);

// Öll töflunöfn sem kóðinn snertir — þau eru mæld.
const oll = new Set();
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  const re0 = /\.from\(\s*['"]([a-z_]+)['"]\s*\)/g;
  let m0; while ((m0 = re0.exec(src))) oll.add(m0[1]);
}

(async () => {
const erSyn = (t) => /^v_/.test(t);
const allar = opagadar();   // allar ópagaðar fyrirspurnir, óháð stærð töflu
const vafi = [...new Set(allar.map((h) => h.tbl))].filter((t) => !erSyn(t) && !BIG.includes(t));
const taldar = await teljaRadir(vafi);
const maeltOk = Object.keys(taldar).length > 0;
const NALAEGAR = Object.entries(taldar).filter(([, n]) => n >= NALAEGD).map(([t]) => t);
const VAKTADAR = [...new Set(BIG.concat(NALAEGAR, [...oll].filter((t) => erSyn(t) && !(SYNIR[t] < NALAEGD))))];
if (maeltOk) {
  const nyjar = NALAEGAR.filter((t) => !BIG.includes(t));
  const otaldar = vafi.filter((t) => !(t in taldar));
  if (otaldar.length) console.log('   (ótaldar, svöruðu ekki: ' + otaldar.join(', ') + ')');
  console.log('   mælt: ' + Object.keys(taldar).length + ' töflur með ópagaða fyrirspurn · ' + VAKTADAR.length + ' vaktaðar (>=' + NALAEGD + ' raðir eða á föstum lista)' +
    (nyjar.length ? ' · NÝJAR NÁLÆGT ÞAKINU: ' + nyjar.map((t) => t + ' ' + taldar[t]).join(', ') : ''));
} else {
  console.log('   ⚠ raðatalning brást (ekkert net?) — fell á fasta listann, ' + BIG.length + ' töflur.');
}

const risky = allar.filter((h) => VAKTADAR.includes(h.tbl));

function opagadar() {
const risky = [];
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  const re = /\.from\(\s*['"]([a-z_]+)['"]\s*\)/g;
  const kodi = anAthugasemda(src);   // sömu staðsetningar; dæmi í athugasemd er ekki fyrirspurn
  let m;
  while ((m = re.exec(src))) {
    if (!kodi.startsWith('.from', m.index)) continue;
    const tbl = m[1];
    // Horfum líka aðeins AFTUR fyrir — fyrirspurnin gæti verið vafin í fetchAll(...)
    const pre = src.slice(Math.max(0, m.index - 120), m.index);
    if (/\.storage\s*$/.test(pre)) continue;   // .storage.from(…) er geymslufata, ekki tafla
    // 14.09.2026: segmentið endar líka við næsta .from( — fyrirspurnir í sama Promise.all-fylki
    // földu hver aðra (.range/.in í SEINNI fyrirspurn lét þá fyrri líta út fyrir að vera afmörkuð).
    let seg = src.slice(m.index, m.index + 700).split(/;\s*\n/)[0];
    { const k = seg.slice(6).search(/\.from\(\s*['"]/); if (k >= 0) seg = seg.slice(0, 6 + k); }
    const ctx = pre + seg;
    if (/\.(insert|update|upsert|delete)\(/.test(seg)) continue;             // skriftir
    if (/\.range\(|\.limit\(|maybeSingle\(|\.single\(/.test(ctx)) continue;  // afmarkað — .limit(N>1000) grípur FAST-reglan neðar
    if (/\ball\(\(\)=>sb$/.test(pre) && /async function all\(build\)\{[^\n]*build\(\)\.range\(/.test(src)) continue; // eigin síðuskiptir (thjonustusaga-profile)
    if (/fetchAll\s*\(/.test(pre)) continue;                                 // vafið í fetchAll
    // Handvirk undanþága: settu  // audit-pagination:ok — <ástæða>  beint fyrir ofan
    // fyrirspurn sem er afmörkuð í ÖÐRU skrefi (t.d. q = q.eq(...) síðar).
    if (/audit-pagination:ok/.test(pre) || /audit-pagination:ok/.test(seg)) continue;
    if (/count:\s*['"]exact['"]/.test(seg) && /head:\s*true/.test(seg)) continue; // bara talning
    if (/\.eq\(\s*['"](id|kennitala|kt|customer_base_id|fyrirtaeki_id|serial)['"]/.test(seg)) continue;
    // .in(dálkur, breyta) afmarkar (t.d. id-listi); .in(dálkur, ['föst', 'gildi']) gerir það EKKI.
    // 14.09.2026: .in('greitt_med', ['kort', 'reidufe']) hafði falið ópöguð svör í 01, 23, 48, 61, 368 og 369.
    if (/\.in\(\s*['"][^'"]+['"]\s*,\s*[^\s\[]/.test(seg)) continue;
    if (ALLOW.some(([re2]) => re2.test(seg))) continue;
    risky.push({ file: f.split(path.sep).join('/'), line: src.slice(0, m.index).split('\n').length,
                 tbl, seg: seg.replace(/\s+/g, ' ').slice(0, 140) });
  }
}

return risky;
}

/* ── FASTUR GLUGGI STÆRRI EN ÞAKIÐ ───────────────────────────────────────────
 * Gatið sem hleypti villunni í loftið 10.09.2026.
 *
 * Fyrri útgáfa taldi HVAÐA `.range(` sem er sem blaðsíðuflettingu (lína ~76) og
 * hleypti því `.range(0, 2999)` beint í gegn. Það kall lítur út eins og vörn en
 * er það ekki: PostgREST sker í 1000 óháð því hvað beðið er um, skilar status
 * 200 og `content-range: 0-999/*`. Mælt á lifandi grunni sama dag —
 * `Range: 0-2999` á `fyrirtaeki` (1460 raðir) skilaði nákvæmlega 1000. Engin
 * villa. Þögult tap á 460 fyrirtækjum.
 *
 * Afleiðingin í reynd: Þjónustuborðið skrifaði `fyrirtaeki_id = null` fyrir
 * hvert fyrirtæki sem lenti utan fyrstu 1000 — „✏️ Tengja" virtist virka og
 * tengingin varð aldrei til. Fyrirtæki INNAN sneiðarinnar virkuðu, sem er
 * ástæðan fyrir að þetta leit út eins og duttlungar.
 *
 * REGLAN: fastur `.range(a, b)` þar sem b-a+1 > 1000 er ALLTAF rangur, óháð
 * töflu. Talan sjálf er yfirlýsing höfundarins um að hann búist við fleiri en
 * 1000 röðum — og hann fær þær aldrei. Annaðhvort skilar fyrirspurnin færri en
 * 1000 (þá er talan óþörf lygi) eða nákvæmlega 1000 (þá vantar gögn). Í báðum
 * tilvikum á að blaðsíðufletta. Engin ALLOW-undanþága á við hér, og þess vegna
 * er engin grunnlína á þessari reglu — hún er RAUÐ frá fyrsta broti.
 */
const FAST = /\.range\(\s*(\d+)\s*,\s*(\d+)\s*\)/g;
/* ── .limit(N) MEÐ N > 1000 — SAMA GILDRAN (14.09.2026) ───────────────────────
 * Aðalreglan að ofan telur hvert `.limit(` sem afmörkun og hleypti því
 * `.limit(5000)` í gegn. PostgREST sker þar líka í 1000, skilar 200 og segir
 * ekkert. Mælt á lifandi grunni 14.09.2026: 20 slík köll í js/, og fjögur voru
 * þegar að tapa röðum —
 *   • 153 v_skodunar_manudur .limit(3000): 1000 af 1.250 — allir staðir eftir
 *     id 1544 duttu úr uppflettingunni, og gatið stækkar með hverjum nýjum stað
 *   • 236 customers_base .limit(5000): 1000 af 1.152 — Sameining sá ekki 152
 *     grunna og bauð „🆕 Ný base" þar sem grunnur var þegar til
 *   • 27 fyrirtaeki .limit(2000) ×2: 1000 af 1.250 / 1.180 — nafnalistar Tilboðs
 *     og Sérverðs enduðu í „S"
 * Talan N > 1000 er sjálf yfirlýsing um að fleiri raðir séu væntanlegar, óháð
 * BIG-listanum. Sama regla og um fastan glugga: RAUTT frá fyrsta broti, engin
 * grunnlína, engin ALLOW. `.limit(N ≤ 1000)` er áfram lögmæt afmörkun.
 */
const FAST_LIMIT = /\.limit\(\s*(\d+)\s*\)/g;
const ofstor = [];
// Athugasemd sem LÝSIR villunni er ekki villan. Fyrsta útgáfa þessarar reglu
// flaggaði skýringarnar sem voru skrifaðar við hliðina á lagfæringunum í
// 231/358 — vörður sem gelgir að ósekju verður þaggaður. Því eru blokkar- og
// línuathugasemdir fjarlægðar fyrst, en línunúmerin varðveitt með því að skipta
// þeim út fyrir jafnmörg bil. Hreinsirinn les strengi, sniðmát og regex og er
// sameiginlegur fjórum vörðum — sjá haus tools/_athugasemdir.cjs (14.09.2026).
for (const f of files) {
  const src = anAthugasemda(fs.readFileSync(f, 'utf8'));
  const skra = (idx, bad, form) => {
    const fyrir = src.slice(Math.max(0, idx - 900), idx);
    const t = [...fyrir.matchAll(/\.from\(\s*['"]([a-z_0-9]+)['"]\s*\)/g)].pop();
    ofstor.push({ file: f.split(path.sep).join('/'),
                  line: src.slice(0, idx).split('\n').length,
                  tbl: t ? t[1] : '(óþekkt)', bad, form });
  };
  let mm;
  FAST.lastIndex = 0;
  while ((mm = FAST.exec(src)) !== null) {
    const bad = (+mm[2]) - (+mm[1]) + 1;
    if (bad > 1000) skra(mm.index, bad, '.range(' + mm[1] + ', ' + mm[2] + ')');
  }
  FAST_LIMIT.lastIndex = 0;
  while ((mm = FAST_LIMIT.exec(src)) !== null) {
    if (+mm[1] > 1000) skra(mm.index, +mm[1], '.limit(' + mm[1] + ')');
  }
}
if (ofstor.length) {
  console.log('❌ audit-pagination: ' + ofstor.length +
    ' fyrirspurn(ir) biðja um FLEIRI en 1000 raðir í einu kalli — og fá 1000:\n');
  ofstor.sort((a, b) => b.bad - a.bad).forEach(h =>
    console.log('  bað um ' + String(h.bad).padStart(5) + '  ' + h.tbl.padEnd(24) +
                (h.file + ':' + h.line).padEnd(48) + h.form));
  console.log('\nPostgREST sker í 1000 og segir EKKI frá — hvorki við .range() né .limit(). Blaðsíðuflettu í staðinn:');
  console.log('    DB.fetchAll((from, to) => <fyrirspurn>.order(<einkvæmur dálkur>).range(from, to))');
  console.log('RED: fastur gluggi eða .limit() yfir 1000 er alltaf rangur — engin grunnlína á þessari reglu.');
  process.exitCode = 1; return;
}

// BASELINE 0 frá 10.09.2026. Stóð á 4 frá 20.08 og þaggaði fjórar þekktar
// fyrirspurnir í einu lagi — og hefði þaggað HVERJAR fjórar sem er, líka nýjar.
// Hver var mæld og fékk eigin ALLOW-færslu að ofan (175, 226, 285, 274); sú eina
// sem vex með rekstrinum (samningar) er mæld í hverri keyrslu í audit-rodafjoldi.
// Ný ópöguð fyrirspurn á BIG-töflu er nú RAUÐ frá fyrstu línu. Hækkaðu þetta
// ALDREI til að fá grænt: lagaðu fyrirspurnina, eða MÆLDU hana inn í ALLOW.
// 30.09.2026 — BASELINE FÓR ÚR 0 Í 20, OG ÞAÐ ER EKKI SLÖKUN.
// Fram að þessu bar vörðurinn aðeins saman við handskrifaðan lista yfir töflur
// sem voru YFIR þakinu þann daginn. Þegar hann fór að MÆLA raðafjöldann sjálfur
// (og vakta allt yfir 700) birtust tuttugu fyrirspurnir sem hann hafði aldrei
// séð. Þær voru þarna allan tímann — vörðurinn var blindur á þær, ekki þær nýjar.
//
// Þær eru EFTIRSTÖÐULISTI, ekki samþykki. Að laga tuttugu fyrirspurnir í
// fimmtán skrám í einu lagi er breyting sem á að gerast vakandi, ekki um nótt.
// Verstu eru á `verkbeidnir` — 802 raðir, ~200 frá þakinu:
//   01-sala-suite ×4 · 142-sale-editor ×2 · 11-bokhalds-yfirlit · 105-sala-line-units
//   123-uttektarskyrsla · 197-bokhald-yfirferd · 33-sms-reminder · v9.js · vidskiptavinir.js
// Hinar: document_pairs ×3 (199, 274, 311) · customer_doc_status ×2 (03, 157)
//        year_factcheck (199) · verklidur (settigeymslu)
//
// LÆKKAÐU ÞESSA TÖLU þegar hver og ein er blaðsíðuflett. Hækkaðu hana ALDREI.
const BASELINE = 4;   // 30.12.2026: 20 → 4 (38 afmarkaðar mældar inn í ALLOW, tvær í 153 blaðsíðuflettar)
if (!risky.length) {
  console.log('✅ audit-pagination: ekkert grunsamlegt (' + files.length + ' skrár skoðaðar).');
  process.exitCode = 0; return;
}
console.log((risky.length > BASELINE ? '❌' : '⚠️ ') + ' audit-pagination: ' + risky.length + ' fyrirspurn(ir) gætu lent á 1000-raða þakinu:\n');
risky.forEach(h => console.log('  ' + h.tbl.padEnd(20) + h.file + ':' + h.line + '\n      ' + h.seg + '\n'));
console.log('Lagfæring:  DB.fetchAll((from, to) => <fyrirspurn>.range(from, to))');
if (risky.length > BASELINE) {
  console.log('RED: ' + risky.length + ' > baseline ' + BASELINE + ' — NÝ ópöguð fyrirspurn bættist við. Lagaðu hana (eða ALLOW ef örugglega <1000).');
  process.exitCode = 1; return;
}
console.log('OK — ' + risky.length + ' þekktar (<= baseline ' + BASELINE + '); engin NÝ ópöguð fyrirspurn.');
process.exitCode = 0; return;
})().catch((e) => { console.log('RED: audit-pagination féll — ' + (e && e.message || e)); process.exitCode = 1; });
