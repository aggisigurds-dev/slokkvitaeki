#!/usr/bin/env node
/* Regression net — canonical skoðunarmánuður (v_stadur_stada / patch 312). Endurskrifaður 29.11.2026.
 *
 * SAGAN: frá 24.08.2026 las 312 CanonStadur `v_stadur_yfirlit` og þessi vörður mældi það view með publishable-lyklinum.
 * Frá ~24.11.2026 les anon-lykillinn ekki lengur kjarnatöflurnar né v_stadur_yfirlit (401) — vörðurinn varð RAUÐUR
 * („0 rows") án þess að kóði hefði bilað, og mældi því ekkert. Frá 29.11.2026 les 312 `v_stadur_stada` (ein röð per
 * lifandi stað, regla handvirkt > blob > skýrsla > reikningur, tæki aldrei) og 153/199 lesa mánuðinn úr henni.
 *
 * ÁHÆTTAN sem vörðurinn ver gegn er sú sama: ef viewið hættir að bera fram mánuð sem skýrsla/reikningur VEIT, eða 312
 * biður um dálka sem viewið hefur ekki (þá kastar _load og kortið tæmist), hverfur fyrirtæki ÞÖGULT úr mánaðar-listanum
 * (89) og skoðun getur gleymst. Þess vegna mælir hann þrennt KYRRSTÆTT, alltaf:
 *   (K1) sql-skráin ber regluna: coalesce-keðjan og aðeins skýrsla/reikningur/blob í `manudur` (tæki eru ekki þar).
 *   (K2) hver dálkur sem 312 biður um í `cols` er skilgreindur í sql-skránni (alias eða dálkanafn) — dálka-rek grípst.
 *   (K3) 153 og 199 treysta canon aðeins fyrir heimild 'skyrsla'/'reikningur' (vír V1, netvörður 29.11.: blobbið í
 *        vafranum ræður handvirku vali strax; 60 s TTL 312 má ekki endurvekja hreinsaðan mánuð).
 * og tvennt LIFANDI, aðeins fái hann 200 (anon er lokaður úti; gefðu `SB_TOKI=<authenticated-JWT>` til að mæla lifandi):
 *   (L1) viewið skilar raðir (> 0) á NÁKVÆMLEGA dálkalista 312.
 *   (L2) BASELINE 0: engin röð með manudur_skyrsla eða manudur_reikningur í 1–12 en manudur NULL.
 * 401 er sagt berum orðum „EKKI MÆLT lifandi" — það er hvorki grænt né rautt. Grænt þýðir það sem var mælt.
 *
 * Stökkbreyting (sannreynd 29.11.2026): bæta ,bull_dalkur við cols í 312 → K2 RAUTT; hengja `|| true` aftan á síuna í 153 → K3 RAUTT;
 * dálkur sem er í cols 312 en ekki í lifandi viewinu → L1 RAUTT (400), líka með anon-lyklinum.
 */
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const SUPA = 'https://osfdzskyvisifcwyjkuk.supabase.co';
const KEY  = 'sb_publishable_YVpznM5EK01qOdevQwOcIg_rMjTkT7f';
const TOKI = process.env.SB_TOKI || KEY;

const red = [];
const say = (s) => console.log(s);

// ── K1–K3: kyrrstætt ─────────────────────────────────────────────────────────
const sqlCandidates = [
  path.join(root, '..', 'brunaholf', 'sql', '2026-11-29_stadur_stada.sql'),
  path.join(root, 'brunaholf', 'sql', '2026-11-29_stadur_stada.sql'),
];
const sqlFile = sqlCandidates.find((p) => fs.existsSync(p));
let sql = '';
if (!sqlFile) {
  red.push('K1: fann ekki brunaholf/sql/2026-11-29_stadur_stada.sql (systur-repóið á að liggja í ../brunaholf — sjá MAELINGAR kafli 20)');
} else {
  sql = fs.readFileSync(sqlFile, 'utf8');
  const viewStart = sql.indexOf('create or replace view public.v_stadur_stada as');
  const viewEnd = sql.indexOf('comment on view public.v_stadur_stada', viewStart);
  const view = viewStart >= 0 && viewEnd > viewStart ? sql.slice(viewStart, viewEnd) : '';
  if (!view) red.push('K1: v_stadur_stada-skilgreininguna vantar í sql-skrána');
  const must = [
    "when m.man and m.bm is not null then 'handvirkt'",
    "when m.bm is not null then 'blob'",
    "when rfm.inspect_month is not null then 'skyrsla'",
    "when ri.inspect_month is not null then 'reikningur'",
    'as manudur,',
    'as manudur_heimild,',
  ];
  must.forEach((m) => { if (!view.includes(m)) red.push(`K1: regluna vantar í viewið: ${m}`); });
  // tæki mega ALDREI vera manudur: heimildarlistinn má ekki nefna tæki
  const heimild = view.slice(view.indexOf('as manudur,'), view.indexOf('as manudur_heimild,'));
  if (/taeki|next_insp|tk\./.test(heimild)) red.push('K1: tæki (next_insp) eru komin inn í manudur_heimild — Agnar: skýrsla og reikningur ráða, aldrei tæki');

  // K2: dálkar 312
  const src312 = fs.readFileSync(path.join(root, 'js/patches/312-canon-stadur.js'), 'utf8');
  const colsM = /var cols = '([^']+)'/.exec(src312);
  if (!colsM) red.push("K2: fann ekki `var cols = '...'` í 312");
  else {
    colsM[1].split(',').forEach((c) => {
      const re = new RegExp(`(as\\s+${c}\\b|\\bf\\.${c}\\b|^\\s*f\\.${c},)`, 'm');
      if (!re.test(view)) red.push(`K2: 312 biður um dálkinn \`${c}\` sem viewið skilgreinir ekki — _load kastar og kortið tæmist`);
    });
    if (!/from\('v_stadur_stada'\)/.test(src312)) red.push('K2: 312 les ekki v_stadur_stada');
  }

  // K3: 153 og 199 — canon aðeins skýrsla/reikningur
  const s153 = fs.readFileSync(path.join(root, 'js/patches/153-arsskodun.js'), 'utf8');
  const lina153 = "if (_cs && !_blobM && !manual.inspect_month_manual && (_cs.manudur_heimild === 'skyrsla' || _cs.manudur_heimild === 'reikningur')) {";
  if (!s153.includes(lina153)) {
    red.push('K3: 153 yfirskrifar mánuðinn með canon án síunnar (blob/handvirkt í vafranum verður að ráða; canon aðeins skýrsla/reikningur)');
  }
  const s199 = fs.readFileSync(path.join(root, 'js/patches/199-doc-year-grid.js'), 'utf8');
  const lina199 = "var treysta = h==='skyrsla' || h==='reikningur' || (!blobLoaded && !!h);";
  if (!s199.includes(lina199) || !/if\(!\(bm0>=1&&bm0<=12\)\)\{/.test(s199)) {
    red.push('K3: 199 loadInspectMonth les canon á undan blobbinu í vafranum eða án heimildarsíu');
  }
}

// ── L1–L2: lifandi, aðeins með 200 ───────────────────────────────────────────
async function pageAll(pathAndQuery) {
  const out = [];
  let status = 0;
  for (let from = 0; ; from += 1000) {
    const r = await fetch(`${SUPA}/rest/v1/${pathAndQuery}`, {
      headers: { apikey: KEY, Authorization: `Bearer ${TOKI}`, Range: `${from}-${from + 999}` },
    });
    status = r.status;
    if (status === 401 || status === 403) return { status, rows: null };
    const b = await r.json();
    if (!Array.isArray(b)) return { status: status || 500, rows: null, body: b };
    out.push(...b);
    if (b.length < 1000) break;
  }
  return { status, rows: out };
}
const inRange = (m) => Number.isInteger(+m) && +m >= 1 && +m <= 12;

(async () => {
  const src312 = fs.readFileSync(path.join(root, 'js/patches/312-canon-stadur.js'), 'utf8');
  const cols = (/var cols = '([^']+)'/.exec(src312) || [])[1] || 'fyrirtaeki_id,manudur';
  const sel = Array.from(new Set((cols + ',manudur_skyrsla,manudur_reikningur').split(','))).join(',');
  let lifandi = 'EKKI MÆLT lifandi';
  try {
    const r = await pageAll(`v_stadur_stada?select=${sel}&order=fyrirtaeki_id.asc`);
    if (r.rows === null && r.status === 400) {
      // PostgREST metur dálkana á undan heimildinni: 400 með anon þýðir að dálkur í cols 312 er EKKI í lifandi viewinu
      // (flutningur ekki keyrður, eða dálkur felldur) — nákvæmlega bilunin sem tæmir kortið. Mælanlegt án tóka.
      red.push(`L1: lifandi v_stadur_stada svarar 400 á dálkalista 312 — dálk vantar í viewið (${JSON.stringify(r.body || {}).slice(0, 140)})`);
      lifandi = 'L1 RAUTT (400: dálkur vantar í lifandi viewið)';
    } else if (r.rows === null) {
      lifandi = `EKKI MÆLT lifandi (HTTP ${r.status}${r.status === 401 ? ' — anon lokaður úti síðan ~24.11.2026; gefðu SB_TOKI' : ''})`;
    } else if (!r.rows.length) {
      red.push('L1: v_stadur_stada skilaði 0 röðum með 200 — mánaðar-listinn (89) væri tómur');
      lifandi = 'L1 RAUTT (0 raðir)';
    } else {
      const brot = r.rows.filter((v) => (inRange(v.manudur_skyrsla) || inRange(v.manudur_reikningur)) && v.manudur == null);
      const inSvc = r.rows.filter((v) => v.er_i_thjonustu === true);
      const inSvcM = inSvc.filter((v) => v.manudur != null).length;
      lifandi = `MÆLT lifandi: ${r.rows.length} raðir · í þjónustu ${inSvc.length} · með mánuð ${inSvcM} · án ${inSvc.length - inSvcM} · þekktur mánuður týndur: ${brot.length}`;
      if (brot.length) {
        red.push(`L2: ${brot.length} staðir eiga skýrslu-/reikningsmánuð en manudur er NULL`);
        brot.slice(0, 20).forEach((v) => say(`    #${v.fyrirtaeki_id} skýrsla=${v.manudur_skyrsla ?? '—'} reikningur=${v.manudur_reikningur ?? '—'} → manudur NULL`));
      }
    }
  } catch (e) {
    lifandi = `EKKI MÆLT lifandi (netvilla: ${String(e && e.message || e).slice(0, 80)})`;
  }

  say(`canon-stadur: K1 regla í sql · K2 dálkar 312 (${cols.split(',').length}) · K3 síur 153/199 · ${lifandi}`);
  if (red.length) {
    say(`RED: ${red.length} brot — canonical skoðunarmánuður getur tæmst eða lesarar rekið í sundur:`);
    red.forEach((x) => say('  - ' + x));
    process.exit(1);
  }
  say('✅ GRÆNT canon-stadur: reglan stendur í viewinu, 312 biður um dálka sem eru til, 153/199 treysta canon aðeins fyrir skýrslu/reikning' + (lifandi.startsWith('MÆLT') ? ', og lifandi viewið týnir engum þekktum mánuði.' : '. (Lifandi hlutinn var ekki mældur — sjá línuna að ofan.)'));
})();
