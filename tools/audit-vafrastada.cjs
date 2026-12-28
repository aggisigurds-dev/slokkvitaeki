#!/usr/bin/env node
/* VÖRÐUR: vafra-staða (06.09.2026) — „sama villan á ekki að geta gerst nema einu sinni".
 *
 * Rót (Agnar 05.09.2026): „Krafa send"-merkið í Kröfu yfirliti bjó í state.ui.ky_sent_mark
 * (hub_state, sent í heilu lagi) → 4 tölvur í sama rými yfirskrifuðu hver aðra. Reglan sem
 * kom út úr því (CLAUDE.md beggja repóa, „SAMSTILLT MILLI VÉLA"): staða gagna skrifast á
 * þjóninn, aldrei aðeins í localStorage/sessionStorage/state.ui; þau eru fyrir útlit og
 * skyndiminni.
 *
 * Þessi vörður gerir tvennt, á BÁÐUM repóum (systkinamöppur ../slokkvitaeki og ../brunaholf):
 *   1. BANNMYNSTUR — kóðinn sem var lagaður má ekki koma aftur (RAUTT strax).
 *   2. GRUNNLÍNA — listinn yfir leyfða vafra-lykla (localStorage/sessionStorage setItem + state.ui.X =)
 *      er í tools/vafrastada-lyklar.json. Lykill sem er EKKI á listanum er RAUTT og nafngreindur með skrá:línu.
 *      Nýr lykill = meðvituð ákvörðun: annaðhvort er hann skyndiminni/tímabundin staða og fer á listann með
 *      rökstuðningi hér að neðan, eða gögnin fara á þjóninn.
 *
 * GRÆNT (exit 0) þegar enginn lykill er utan listans og engin bannmynstur. RAUTT (exit 1) annars.
 * Keyrist sjálfkrafa í tools/audit-all.cjs. Úttektin sjálf: brunaholf/docs/UTTEKT-VAFRASTADA-20260905.txt
 */
const fs = require('fs');
const path = require('path');

const HER = path.resolve(__dirname, '..');                 // slokkvitaeki
const BH = process.env.BRUNAHOLF_ROOT || path.resolve(__dirname, '..', '..', 'brunaholf');
const skip = /node_modules|[\\/]dist[\\/]|[\\/]_attic[\\/]|graphify-out|\.min\.js|[\\/]backup|[\\/]\.git[\\/]|[\\/]\.next[\\/]|[\\/]tools[\\/]|[\\/]docs[\\/]|[\\/]sql[\\/]|[\\/]\.claude[\\/]worktrees[\\/]/;

// ── 1. Bannmynstur — nákvæmar leifar af villunum sem voru lagaðar ─────────────
const BANN = [
  { repo: 'brunaholf', skra: 'index.html', re: /toggleSentMark\(/, hvad: 'Krafa send-merkið aftur í state.ui (toggleSentMark)' },
  { repo: 'brunaholf', skra: 'index.html', re: /state\.ui\.ky_sent_mark\s*=\s*SENTMARK/, hvad: 'Krafa send skrifað í state.ui.ky_sent_mark' },
  { repo: 'brunaholf', skra: 'index.html', re: /^\s*state = server;\s*$/m, hvad: 'hub_state skipt út í HEILU lagi (state = server) í stað sameiningar per lykil' },
  { repo: 'brunaholf', skra: 'index.html', re: /localStorage\.getItem\('email_to'\)\|\|to/, hvad: 'netfang bókara lesið úr localStorage í stað ky_settings' },
  { repo: 'brunaholf', skra: 'netlify/functions/app-state.js', re: /const \{ key, value \} = body;/, hvad: 'app-state POST án patch-greinar (hub_state_merge)' },
  { repo: 'brunaholf', skra: 'index.html', re: /body: JSON\.stringify\(\{ key:'hub_state', value: state \}\)/, hvad: 'syncToServer sendir allt state-objectið skilyrðislaust' },
];

// ── 2. Grunnlína — LEYFÐIR vafra-lyklar per repó (talning frá 06.09.2026, nafnalisti frá 24.12.2026) ────────
//    Bættu aðeins við með rökstuðningi hér. Lykill sem hverfur er alltaf í lagi. Færslurnar næst á eftir eru saga
//    talningarinnar („ls 91 -> 92"); hver lykill sem þær rökstyðja er á listanum.
// 27.12.2026: slokkvitaeki `bk593_osent` (593): ÓSEND hök á skynjarateikningu (kjallari án sambands). Hökin eiga heima í töflunni
// brunakerfi_teikn_hak og eru lesin þaðan; röðin hverfur úr vafranum þegar þjónninn hefur staðfest hana.
// 18.09.2026: brunaholf ui 49 -> 50. Nýi lykillinn er `drive_leit_val` úr
// Drive-leitarflipanum (556cdea). Hann geymir { folder: <valin mappa> } — hvaða
// möppu notandinn valdi síðast, þ.e. stilling ÞESSA vafra. Möppulistinn sjálfur
// fer á þjóninn (state.ui.drive_leit_moppur), sem er rétt skipting. Talan er
// hækkuð af því lykillinn stenst regluna, ekki til að fá grænt.
// 06.10.2026: slokkvitaeki ls 149 -> 150. Nýi lykillinn er `teikn3d_utlit` (383): grátt eða litað útlit 3D-sýnarinnar
// í Teikning-glugganum — útlitsval ÞESSA vafra (sama flokkur og sía/þema), engin staða gagna. Hækkað af því lykillinn
// stenst regluna, ekki til að fá grænt.
// 06.10.2026: brunaholf ui 50 -> 51. Nýi lykillinn er `state.ui.gr_vegna` (brunaholf 23e179a, önnur lota):
// „vegna"-texti reiknings per nafn|mánuð, sama mynstur og `gr_date_text` sem var þegar talinn. state.ui fer á
// þjóninn um hub_state_merge, svo þetta er ekki vafra-staða eingöngu. Hækkað af því lykillinn stenst regluna.
// 07.10.2026: slokkvitaeki ls 150 -> 151. Nýi lykillinn er `teikn_designer_utlit` (383): Raunsætt eða Einfalt í
// Designer-3D — útlitsval ÞESSA vafra (sami flokkur og `teikn3d_utlit`), engin staða gagna; myndirnar sjálfar og
// hvaða útlit hver beiðni bar eru á þjóninum (automation_triggers.gogn->>utlit). Hækkað af því lykillinn stenst regluna.
// 08.10.2026 — `samthykkja_rodun` (446): röðunarval Samþykkja-símasíðunnar, útlitsval þessa vafra; málin og svörin sjálf
// eru á þjóninum (thjonustubeidni). Hækkað 151 → 152 af því lykillinn stenst regluna.
// 09.10.2026: slokkvitaeki ls 153 -> 154. Enginn NÝR lykill varð til — `SAMT_ROD_LYKILL` í 368 geymir NÁKVÆMLEGA sama
// streng og `ROD_LYKILL` í 446 (`samthykkja_rodun`), viljandi, svo sími og tölva raði eins. Vörðurinn les hins vegar
// `setItem(BREYTA)` sem fastanafnið `<BREYTA>` og getur ekki séð að tvö nöfn beri sama streng, svo sami lykillinn
// taldist tvisvar. Röðun er útlitsval eins vafra (CLAUDE.md telur hana upp með síu, samanbroti og þema) og málin,
// svörin og tillögurnar sjálfar eru á þjóninum. Hækkað af því lykillinn stenst regluna, ekki til að fá grænt.
// ⚠ Takmörkun vörðarins, skráð hér svo næsti lesandi eyði ekki tíma í hana: hver nýr FASTI sem geymir þegar talinn
// lyklastreng hækkar töluna um einn. Talningin er á nöfnum, ekki strengjum.
// 09.10.2026 — `tolvupostar_sia` (448): hólf · röðun · sía Tölvupósta-hamsins, útlitsval eins vafra; pósturinn, málin og
// svörin eru á þjóninum (email_digest, thjonustubeidni, reikninga_postur_activity). Hækkað 154 → 155 af því lykillinn stenst regluna.
// 11.10.2026 — `spj_mynd_heil_v1` (457, LYKILL_HEIL): „Heil mynd / Fylla ramma" á myndaspjöldum Ársskoðunar og
// skoðunarsíðna — útlitsval ÞESSA vafra (hvernig myndin passar í rammann), engin staða gagna; myndirnar sjálfar eru á
// þjóninum (AppSettings co_bygging_mynd). Spjalda-/listavalið sjálft er hvergi vistað (listi alltaf sjálfgefinn).
// Hækkað 155 → 156 af því lykillinn stenst regluna, ekki til að fá grænt.
// 12.10.2026: slokkvitaeki ls 156 -> 157. Nýi lykillinn er `forsokn_nylega` (441): auðkenni prófíla sem voru opnaðir
// nýlega á ÞESSARI tölvu, svo ⚡ Hlaða (407) hiti þá fyrst. Hann ræður aðeins RÖÐ hitunar í skyndiminni — sami flokkur og
// `forsokn_snid_v2` (lærð slóðamynstur, þegar talinn); engin staða gagna, ekkert sem önnur vél þarf að sjá. Hækkað af
// því lykillinn stenst regluna, ekki til að fá grænt.
// 12.10.2026: slokkvitaeki ls 157 -> 158. Nýi lykillinn er `bh_vefverslun_karfa` (vefverslun/verslun.js, KARFA_LYKILL):
// karfa GESTS í opinberu vefversluninni. Gesturinn á enga auðkenningu á þjóninum fyrr en hann sendir pöntun, svo karfan
// getur ekki verið annars staðar — og hún er staða eins vafra eins og í hverri vefverslun. Það sem fjórar tölvurnar deila
// (textar, myndir, þema, vöruval, virkjun) fer allt á þjóninn í töflunni `vefverslun` gegnum /api/vefverslun.
// Hækkað af því lykillinn stenst regluna, ekki til að fá grænt.
// 15.10.2026: brunaholf ui 51 -> 52. Nyi lykillinn er state.ui.layout_ts (hub 30f8962): timastimpill a utlitsvali
// hlidarstikunnar svo nyjasti smellur radi a ollum fimm velunum (regla Agnars 15.10: engar per-taekis stillingar).
// Byr i hub_state a thjoninum eins og layout sjalft - stenst regluna.
// 15.10.2026 (regla Agnars: engar per-taekis stillingar): brunaholf ls 58 -> 35 (23 lyklar fluttir i state.ui.vidmot),
// ui 52 -> 53 (nyi lykillinn vidmot = { <lykill>: {v, ts} }, nyjasta raedur per undirlykil i _mergeIn).
// 15.10.2026 (regla Agnars): slokkvitaeki ls 158 -> 91 — ~100 vidmotsval flutt i AppSettings vidmot (472) og stillingar.
// 02.11.2026: brunaholf ls 35 -> 36. Nyi lykillinn er `ky_vsi_cache` (brunaholf js/verkstadur.js, a8c2ee6): myndir,
// heimilisfong og teikningar per verkstad i Krofu yfirliti. Hreint skyndiminni - hlada() saekir /api/verkstadur?all=1 vid
// hverja opnun og skrifar yfir thad (,,thjonninn raedur"); engin stada gagna byr adeins i vafranum. Stenst regluna.
// 03.11.2026 (Agnar: ,,ja gerdu thad"): brunaholf ls 36 -> 37. Nyi lykillinn er sessionStorage `bh_passa` (brunaholf eydublod.html,
// 7229f40, sjalfvirk smidi eydublada): flagg sem sett er rett adur en sidan endurhledst og EYTT um leid og thad er lesid
// (passaEinaSidu). Lifir eina siduhledslu, engin stada gagna - timabundin stada skv. reglunni 15.10.2026. Stenst.
// 14.11.2026: brunaholf ls 37 -> 41. Fjórir lyklar nýja vefsins (brunaholf/vefur/, opinber síða fyrir gesti), allir standast regluna:
//   KARFA_LYKILL (vefur/verslun/verslun.js): karfa GESTS í versluninni á nýja vefnum, sama og `bh_vefverslun_karfa` 12.10.2026.
//     Gesturinn á enga auðkenningu á þjóninum fyrr en hann sendir pöntun, svo karfan getur ekki verið annars staðar.
//   `bh_efni_<útgáfa>` (vefur/site/efni.js og ritill.js): skyndiminni af BIRTU efni síðunnar, svo hún birtist rétt strax við næstu
//     heimsókn. Þjónninn (/api/vefur-efni) er sóttur við hverja opnun og skrifar yfir það; drög og birting búa í vefur_efni.
//   SS_PRUFA (sessionStorage, vefur/site/ritill.js): ósend prufudrög þess sem prófar ritilinn ÁN innskráningar. Lifir einn flipa
//     og er eytt við innskráningu; innskráður notandi vistar allt á þjóninn. Tímabundin staða skv. reglunni 15.10.2026.
//   LS_NN (vefur/site/ritill.js): notandanafnið sem síðast skráði sig inn í ritilinn, til að forfylla innskráningarreitinn
//     („hver er við vélina"). Ekkert lykilorð og engin innskráning er geymd í vafranum: hún er cookie-ið hub_user frá þjóninum.
//   adm_drog (js/patches/492-adalmal.js, 17.11.2026 — 91 → 92): ÓSEND drög að texta í reitum Aðalmáls (svar, athugasemd,
//     beiðni til Claude) svo innsláttur tapist ekki við endurteikningu. Svarið sjálft, ákvörðunin og athugasemdin fara á
//     þjóninn (/api/afgreidsla) þegar ýtt er á takkann, og drögunum er þá eytt. Sami flokkur og SS_PRUFA hér að ofan.
//     Lykillinn kom inn 16.11 (8d50e57b) án þess að grunnlínan væri hækkuð — CI-kóðanetið var rautt þaðan í frá.
// 23.11.2026: slokkvitaeki ls 92 -> 93. Nýi lykillinn er `_slokk_gc_stamp` (js/patches/156-geocode-prewarm.js, saekjaBreytt): stimpill á SÍÐUSTU umferð
//   sem sótti breytt hnit úr geocode_cache (updated_at). Hann er bendill í skyndiminni þessarar vélar (_slokk_gc), ekki staða gagna: hnitin sjálf og
//   updated_at búa í töflunni á þjóninum, og tapist stimpillinn sækir vélin aftur frá 2026-11-23 — idempotent. Sami flokkur og `_slokk_gc_synced_v1`.
// 16.12.2026 (verk 840ed3ce): slokkvitaeki ls stóð í 100. Sex viðmótsval sem lifðu aðeins í einu tæki (aðdráttur
//   bílstjóra og kerfisskoðunar, sýn bílstjóra, táknastærð teikninga, aðdráttarpillan) fóru á þjóninn (472 Vidmot).
//   93 -> 95, tveir lyklar sem eiga að vera: `sk_ut_lock_` (hraðreitur; 227 speglar læsinguna milli véla gegnum
//   AppSettings.inspection_trips — talinn nýr aðeins af því nafnið stendur nú beint í kallinu) og
//   `slokk_workshop_shtab` (hvaða dálkur er opinn í þessum flipa, tímabundin staða skv. reglunni 15.10.2026).
// Hækkað af því lyklarnir standast regluna, ekki til að fá grænt.
//
// 24.12.2026: TALA varð að NAFNALISTA. Talan sagði aðeins „98/95" og hvorki hvaða lykill var nýr né að einn hafði vikið
// fyrir öðrum; auk þess taldi hún nöfn fasta (<LS>, <KEY>), svo tveir ólíkir lyklar í fasta með sama nafni voru einn.
// Nú er strengurinn lesinn úr fastanum þegar hann er í sömu skrá. Listinn = það sem var í kóðanum þegar talningin var
// síðast rökstudd (slokkvitaeki 1e4f2e4f 16.12., 95 nöfn · brunaholf 74a1e7a1 14.11., 41 + 53 nöfn) og þetta, lesið í dag:
//   slokkvitaeki adstod_watchlist_pending_v1 (238)  punktar sem þjónninn hefur ekki staðfest; merkið tæmist þegar hann gerir það
//   slokkvitaeki og brunaholf netlaust_endurhlod (sw.js, 25.12.)  lykkjuvörn „Ekkert netsamband“-síðunnar: tímar síðustu endurhleðslna, sessionStorage, gildir í 2 mín.
//   slokkvitaeki sala_posi_haed (552, 28.12.)      skyndiminni: hæð posalínunnar á þessum skjá, mæld upp á nýtt við hverja teikningu
//   slokkvitaeki av554: (554)                       síðasti góði lestur afsláttarhóps, sessionStorage, 12 klst. skyndiminni
//   brunaholf keepit:sync · keepit:eyda · keepit:ui-afrit (keepit-sync)  samstillingarstaða, bið og afrit; sannleikur í app-state bh_keepit
//   brunaholf <k> js/drog.js · <k> js/vistun-taekja.js · bh_vistun_ohreint:  skyndiminni og biðmerki fyrir bh_drog / bh_notandi á þjóni
//   brunaholf bh_skin_v1                            skyndiminni; vidmot.bh_skin á þjóninum ræður
//   brunaholf bh_felag_endurlestur · bh_uttekt_progress  hvert runa var komin (var áður talið sem <PROG_KEY>)
//   brunaholf bh_vv_lifandi_v1 (vefur/verslun)      skyndiminni af vörum, sótt af þjóni við hverja opnun
//   brunaholf state.ui: timavera_sia · hy_year · gg_ar  fara á þjóninn um hub_state_merge
//   slokkvitaeki p2_haedir_v3 (500) · sala_posi_haed (552)  28.12.: hæð í px sem kaflinn endaði í á ÞESSUM skjá, svo plássið sé frátekið við næstu
//     opnun og ekkert hoppi. Hreint skyndiminni sem mælist upp á nýtt við hverja opnun; ekkert val og engin gögn.
//   brunaholf <LS> index.html = bh_plass_v1 (hub/sameiginlegt.js bhPlass)  28.12.: sama frátekna hæð á flipum hubbsins
// EKKI leyft (rautt þar til valið fer á þjóninn, regla 15.10.2026):
//   skodun.…<THETT_VAL> (385 „þétt spjöld") · slokk_workshop_shtab (78, flipinn Verk | Samningshafar) — bæði í lagfæringu 24.12.
//   heimdall.fjarmal.felag (brunaholf heimdall/fjarmal.js, 23.12.) — síðast valda félag í Fjármálum, aðeins í þessu tæki.
const LEYFDIR = JSON.parse(fs.readFileSync(path.join(__dirname, 'vafrastada-lyklar.json'), 'utf8'));

function walk(d, out) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (skip.test(e.isDirectory() ? p + path.sep : p)) continue;
    if (e.isDirectory()) walk(p, out); else if (/\.(html|js)$/.test(e.name)) out.push(p);
  }
  return out;
}
// Heiti lykils sem er skrifaður um FASTA: strengurinn sé hann einn og í sömu skrá, annars <FASTI> og skráin.
function heitiFasta(s, fasti, rel) {
  const gildi = new Set();
  for (const m of s.matchAll(new RegExp('(?<![\\w.$])' + fasti.replace(/\$/g, '\\$') + '\\s*=\\s*([\'"`])((?:(?!\\1)[^\\n])*)\\1(\\s*\\+)?', 'g'))) gildi.add(m[2] + (m[3] ? '…<' + fasti + '>' : ''));
  return gildi.size === 1 ? [...gildi][0] : '<' + fasti + '> ' + rel;
}
// 25.12.2026: hubbinn er klofinn (brunaholf cf048d58), föllin úr index.html búa í hub/*.js. Hér eru þau lesin sem EIN skrá með
// index.html eins og áður: annars yrðu bannmynstrin græn af því að finna ekkert og lyklar sem fastar bera fengju ný nöfn.
// 27.12.2026 — `glosur_drog_v1` (594): ÓSEND DRÖG glósu á meðan þjónninn hefur ekki svarað (netlaus kjallari). Glósan sjálf er í
// fyrirtaeki_glosur; lykillinn hverfur um leið og vistun tekst og fer upp við næstu opnun annars. Sami flokkur og önnur ósend drög.
function lesaKoda(root, f) {
  let t = fs.readFileSync(f, 'utf8'); const hub = path.join(root, 'hub');
  if (path.relative(root, f) === 'index.html' && fs.existsSync(hub)) for (const h of fs.readdirSync(hub).sort()) if (h.endsWith('.js')) t += '\n' + fs.readFileSync(path.join(hub, h), 'utf8');
  return t;
}
function lyklar(dir) {
  const ls = new Map(), ui = new Map();
  for (const f of walk(dir, [])) {
    if (path.relative(dir, f).split(path.sep)[0] === 'hub') continue;   // lesið með index.html
    let s; try { s = lesaKoda(dir, f); } catch { continue; }
    const rel = path.relative(dir, f).split(path.sep).join('/');
    const skra = (kort, k, i) => { if (!kort.has(k)) kort.set(k, rel + ':' + s.slice(0, i).split('\n').length); };
    for (const m of s.matchAll(/(?:localStorage|sessionStorage)\.setItem\(\s*(?:(['"`])((?:(?!\1).)+)\1|([A-Za-z_$][\w$]*))/g)) skra(ls, m[2] || heitiFasta(s, m[3], rel), m.index);
    for (const m of s.matchAll(/state\.ui\.([a-zA-Z_]\w*)\s*(?:=(?!=)|\[[^\]]+\]\s*=(?!=))/g)) skra(ui, m[1], m.index);
  }
  return { ls, ui };
}

let raudt = 0, bann = 0; const linur = [];
for (const b of BANN) {
  const root = b.repo === 'brunaholf' ? BH : HER; const f = path.join(root, b.skra);
  if (!fs.existsSync(f)) continue;
  if (b.re.test(lesaKoda(root, f))) { raudt++; bann++; linur.push('❌ BANNMYNSTUR ' + b.repo + '/' + b.skra + ': ' + b.hvad); }
}
const nidurstodur = [];
for (const [nafn, dir] of [['brunaholf', BH], ['slokkvitaeki', HER]]) {
  if (!fs.existsSync(dir)) { linur.push('⚠ ' + nafn + ' ekki til á þessari vél — sleppt'); continue; }
  const k = lyklar(dir); let nyir = 0, horfnir = 0;
  for (const teg of ['ls', 'ui']) {
    const leyft = new Set(LEYFDIR[nafn][teg]);
    for (const [lykill, stadur] of k[teg]) if (!leyft.has(lykill)) { nyir++; linur.push('⬆ NÝR VAFRA-LYKILL ' + nafn + ': ' + (teg === 'ui' ? 'state.ui.' : '') + lykill + '  (' + stadur + ')'); }
    for (const lykill of leyft) if (!k[teg].has(lykill)) horfnir++;
  }
  if (nyir) raudt++;
  nidurstodur.push(`${nafn} ${k.ls.size} vafra + ${k.ui.size} state.ui, ${nyir} utan listans${horfnir ? ' (' + horfnir + ' á listanum horfnir úr kóðanum)' : ''}${nyir ? ' ⬆ er þetta staða gagna? þá á þjóninn' : ''}`);
}
for (const l of linur) console.log(l);
console.log((raudt ? '❌ RAUTT' : '✅ GRÆNT') + ' vafra-staða: ' + nidurstodur.join(' · ') + ' · bannmynstur ' + bann);   // 17.11.2026: sagði „fundust“ líka þegar aðeins grunnlínan fór yfir
process.exit(raudt ? 1 : 0);
