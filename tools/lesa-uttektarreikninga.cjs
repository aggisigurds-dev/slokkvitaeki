#!/usr/bin/env node
/* LES ÓLESNA ÚTTEKTARREIKNINGA Í uttekt_reikningur_facts — tækjatala, númer og dagsetning úr PDF-inu sjálfu.
 *
 * Agnar 17.12.2026 (skjáskot af „Þjónustuskrá (árið)": Reikningur ársins 334, Skýrsla=Reikn=Tæki 82 / 654):
 * „geturðu uppfært þetta, held að það sé búið að bætast helling við". Taflan hafði ekki verið fyllt síðan
 * 07.09.2026 (tools/lesa-reikninga-drive.cjs + skra-reikninga-facts.cjs, keyrt í höndunum) og nýju reikningarnir
 * eru á sniðum sem sá lesari þekkir ekki. Þetta tól les ÖLL þrjú sniðin sem mældust í 545 ólesnum reikningum:
 *
 *   1. Payday (R-000448):   „Yfirferð · CO2 2 kg. yfirferð153.270 kr49.050 kr2"   — fjöldi og einingaverð límd saman
 *      (einingaverð stundum m. vsk, „EININGAV. M.VSK"); dagsetning „Dagsetning:29.06.2026" eða „11/06/2026".
 *   2. Stólpi, límt:        „HleðslaHleðsla Léttvatn 6-9 ltr.1,06.782,012326.782"  og „Kassi"-útgáfan án kommu
 *                           „Yfirferð · CO₂ 5 kg. yfirferd413.270134.0702" (41 × 3.270 = 134.070).
 *   3. Stólpi, línusnið:    lýsing á einni línu, fjöldi á næstu — lesaReikning() úr lesa-reikninga-drive.cjs.
 *
 * Límdu tölurnar eru klofnar með REIKNINGI: skipting er aðeins tekin gild ef fjöldi × einingaverð = upphæð línunnar
 * (eða ÷ 1,24 þegar verðið er m. vsk). Engin ágiskun: lína sem gengur ekki upp telst „óviss" og er ekki talin.
 * Tækjaflokkun er SÚ SAMA og áður (taekiAfLinu), svo nýjar raðir eru sambærilegar við þær sem fyrir eru.
 *
 * Sannreynt 17.12.2026 á móti línum appsins sjálfs (solur.linur): 362 af 369 Payday-reikningum gáfu nákvæmlega sömu
 * tækjatölu. Frávikin: annað eintak sama reiknings (tól heldur því eintaki sem gefur flest tæki), og R-000843 þar sem
 * PDF-ið telur 29 tæki en sölufærslan 24 (reikningurinn ræður).
 *
 * VARÚÐARREGLUR (þær úr skra-reikninga-facts.cjs + tvær nýjar):
 *   * Aðeins ÚTTEKTIR (Akstur eða Skýrslugerð á reikningnum). Kreditnótur (neikvæður fjöldi / „kreditreikning") ekki.
 *   * Reikningsnúmer sem er þegar í töflunni er ALDREI skrifað aftur. Eitt eintak per númer.
 *   * 0 tæki er gloppa, ekki mæling — ekki skrifað.
 *   * Staðurinn kemur úr customer_documents.fyrirtaeki_id (skjalið er þegar tengt réttum stað), EKKI úr kennitölu.
 *     En stangist kennitalan á PDF-inu á við kennitölu staðarins, eða reikningsnúmer PDF-sins á við númerið á
 *     skjalinu, fer reikningurinn til HLIÐAR og er ekki skrifaður — skjal á röngum stað er verri villa en skjal sem vantar.
 *   * inspect_month = mánuður reikningsdagsins — sama regla og upprunalegu 301 raðirnar (heimild reikningur-060,
 *     mælt 17.12.2026: 301 af 301 með sama mánuð). Án hans telst reikningurinn ekki með í Skýrsla=Reikn=Tæki (v_stadur_stada.ri).
 *
 *   node --require ./tools/_sb-preload.cjs tools/lesa-uttektarreikninga.cjs              ÞURRKEYRSLA (skrifar ekkert)
 *   node --require ./tools/_sb-preload.cjs tools/lesa-uttektarreikninga.cjs --keyra      skrifar
 *        [--fra-ari 2025]  [--skyndi <mappa>]  (PDF-texti geymdur þar svo endurkeyrsla sæki ekki aftur)
 * Þarf pdf-parse 1.x:  npm i -g pdf-parse@1.1.1  og NODE_PATH=$(npm root -g)
 * Afturköllun:  delete from uttekt_reikningur_facts where heimild like 'pdf-lestur-<dags>%';
 */
const fs = require('fs');
const path = require('path');
const { taekiAfLinu, lesaReikning } = require('./lesa-reikninga-drive.cjs');

let pdf;
try { pdf = require('pdf-parse'); } catch (_) {
  console.error('Vantar pdf-parse 1.x: npm i -g pdf-parse@1.1.1 og keyra með NODE_PATH=$(npm root -g)'); process.exit(1);
}

const rot = path.join(__dirname, '..');
const cfg = fs.readFileSync(path.join(rot, 'js/config.js'), 'utf8');
const URL_ = (cfg.match(/SUPABASE_URL\s*=\s*["']([^"']+)/) || [])[1];
const KEY = (cfg.match(/SUPABASE_KEY\s*=\s*["']([^"']+)/) || [])[1];
const H = { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' };
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const KEYRA = process.argv.includes('--keyra');
const FRA_ARI = +arg('--fra-ari', '2025');
const SKYNDI = arg('--skyndi', null);
const DAGS = new Date().toISOString().slice(0, 10).replace(/-/g, '');
const HEIMILD = 'pdf-lestur-' + DAGS + ' (lesa-uttektarreikninga.cjs: staður úr customer_documents)';
const SELJANDI_KT = '6005080400';

async function allar(q) {
  let o = [], f = 0;
  for (;;) {
    const r = await fetch(URL_ + '/rest/v1/' + q + '&limit=1000&offset=' + f, { headers: H });
    if (!r.ok) throw new Error(r.status + ' ' + (await r.text()).slice(0, 200));
    const d = await r.json(); o = o.concat(d); if (d.length < 1000) break; f += 1000;
  }
  return o;
}

// ── lestur ─────────────────────────────────────────────────────────────────────────────────────────────
const num = s => +String(s).replace(/\./g, '').replace(',', '.');
const DOT = /^\d{1,3}(\.\d{3})*$/;
const naer = (x, a) => Math.abs(x - a) <= Math.max(1.01, Math.abs(a) * 0.002);
const SLEPPA = /^(kt\b|kt\.|Kt\b|Kt\.|Reikningur|Nr\.|[SR]-\d|Viðskiptan|Bókunard|Helluhrauni|VSK|Hafnarfj|fyrirtæk|húsfélag|Vegna|Dagsetning|Gjalddagi|Eindagi|Til greiðslu|Afsláttur|Samtals|Móttekið|Sala með|Greiðsluskilmáli|\d+ = Sala)/i;
// Lýsing endar aldrei inni í tölu (punktur á eftir tölustaf telst hluti tölunnar).
const STAF = '(?:[^\\d.]|(?<!\\d)\\.)';

// Klýfur límda tölurunu í fjölda | einingaverð (| upphæð) þar sem reikningurinn gengur upp. sk: fremstu tölustafir
// geta tilheyrt lýsingunni („Reykskynjari 2" + 3 stk.).
function skipta(run, upph) {
  for (let sk = 0; sk <= 2; sk++) {
    const r = skipta0(run.slice(sk), upph); if (r) return r;
    if (!/^\d/.test(run.slice(sk + 1))) break;
  }
  return null;
}
function skipta0(run, upph) {
  for (let i = 1; i < run.length && i <= 4; i++) {
    const q = run.slice(0, i); if (!/^\d+$/.test(q)) break; const rest = run.slice(i);
    if (upph != null) { if (DOT.test(rest) && (naer(+q * num(rest), upph) || naer(+q * num(rest) / 1.24, upph))) return { q: +q }; continue; }
    for (let j = 1; j < rest.length; j++) {
      const p = rest.slice(0, j), a = rest.slice(j);
      if (DOT.test(p) && DOT.test(a) && !/^0\d/.test(a) && (naer(+q * num(p), num(a)) || naer(+q * num(p) / 1.24, num(a)))) return { q: +q };
    }
  }
  return null;
}
function linurLimdar(L) {
  const linur = [], ovissar = [];
  L.forEach(l => {
    if (SLEPPA.test(l)) return;
    let m, s = null, desc = null;
    if ((m = l.match(new RegExp('^(.*?' + STAF + ')([\\d.]+) kr(-?[\\d.]+) kr\\d?$')))) { desc = m[1]; s = skipta(m[2], num(m[3])); }
    else if ((m = l.match(new RegExp('^(.*?' + STAF + ')(\\d{1,4}),(\\d)(\\d{1,3}(?:\\.\\d{3})*),(\\d{1,2})(\\d+(?:\\.\\d{3})*)$')))) { desc = m[1]; s = { q: num(m[2] + ',' + m[3]) }; }
    else if ((m = l.match(new RegExp('^(.*?' + STAF + ')([\\d.]{3,})(\\d)$'))) && /[A-Za-zÁ-ö]/.test(m[1])) { desc = m[1]; s = skipta(m[2], null); }
    else return;
    if (!s) { ovissar.push(l); return; }
    linur.push({ lysing: desc.trim(), fjoldi: s.q, tegund: taekiAfLinu(desc) });
  });
  return { linur, ovissar };
}
function greina(t, doc) {
  const flatt = t.replace(/\s+/g, ' ');
  const L = t.split('\n').map(s => s.trim()).filter(Boolean);
  const a = linurLimdar(L);
  const o = lesaReikning(t);
  const b = { linur: o.linur.filter(x => x.tegund || /Sk[ýy]rslugerð|Akstur/i.test(x.lysing)), ovissar: [] };
  const val = a.linur.length >= b.linur.length ? a : b;
  let nr = (t.match(/Reikningur\s*(R-\d{6})/) || t.match(/Nr\.:\s*(R-\d{6})/) || [])[1] || o.nr || null;
  const dm = t.match(/Dag(?:setning|s\.)?:\s*(\d{2})[./](\d{2})[./](\d{4})/);
  let dags = dm ? dm[3] + '-' + dm[2] + '-' + dm[1] : o.dags;
  const dbnr = String((doc && doc.invoice_number) || '').replace(/\D/g, '');
  const nrStemmir = !nr || !dbnr || nr.replace(/\D/g, '').replace(/^0+/, '') === dbnr.replace(/^0+/, '');
  if (!nr && doc && doc.invoice_number) nr = doc.invoice_number;
  if (!dags && doc && doc.doc_date) dags = String(doc.doc_date).slice(0, 10);
  const kt = [...t.matchAll(/(\d{6})-(\d{4})/g)].map(x => x[1] + x[2]).filter(k => k !== SELJANDI_KT)[0] || null;
  const taeki = val.linur.filter(l => l.tegund);
  return {
    kt, nr, dags, nrStemmir,
    uttekt: /Sk[ýy]rslugerð/i.test(flatt) || /\bAkstur\b/i.test(flatt),
    kredit: /kreditreikning|kreditnót/i.test(flatt) || L.some(l => /[A-Za-zá-ö.]-\d{1,4},\d\d/.test(l)),
    ovissar: val.ovissar,
    equipment: taeki.reduce((x, l) => (x[l.tegund] = (x[l.tegund] || 0) + l.fjoldi, x), {}),
    total_devices: taeki.reduce((x, l) => x + l.fjoldi, 0),
  };
}

async function texti(d) {
  const f = SKYNDI && path.join(SKYNDI, d.id + '.json');
  if (f && fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, 'utf8')).t;
  const slodir = [];
  if (d.storage_path) { const s = d.storage_path.replace(/^\/+/, ''); const i = s.indexOf('/'); slodir.push(URL_ + '/storage/v1/object/public/' + s.slice(0, i) + '/' + s.slice(i + 1).split('/').map(encodeURIComponent).join('/')); }
  if (d.drive_file_id && !/^sb:/.test(d.drive_file_id)) slodir.push('https://brunaholf.netlify.app/api/skjal?id=' + encodeURIComponent(d.drive_file_id));
  for (const u of slodir) {
    try {
      const r = await fetch(u); if (!r.ok) continue;
      const b = Buffer.from(await r.arrayBuffer()); if (b.slice(0, 4).toString() !== '%PDF') continue;
      let t = ''; try { t = (await pdf(b)).text; } catch (_) {}
      if (f) fs.writeFileSync(f, JSON.stringify({ id: d.id, t }));
      return t;
    } catch (_) {}
  }
  return null;
}

(async () => {
  if (SKYNDI) fs.mkdirSync(SKYNDI, { recursive: true });
  const [docs, facts, co] = await Promise.all([
    allar('customer_documents?select=id,fyrirtaeki_id,year,doc_date,invoice_number,drive_file_id,storage_path&doc_type=eq.reikningur&vidskiptategund=eq.uttekt&year=gte.' + FRA_ARI + '&fyrirtaeki_id=not.is.null&or=(is_duplicate.is.null,is_duplicate.eq.false)&order=id'),
    allar('uttekt_reikningur_facts?select=doc_id,invoice_number'),
    allar('fyrirtaeki?select=id,kennitala&deleted_at=is.null'),
  ]);
  const fd = new Set(facts.map(x => x.doc_id).filter(Boolean));
  const fn = new Set(facts.map(x => String(x.invoice_number || '').replace(/\D/g, '')));
  const kt = new Map(co.map(c => [c.id, String(c.kennitala || '').replace(/\D/g, '')]));
  const olesin = docs.filter(d => !fd.has(d.id) && !fn.has(String(d.invoice_number || '').replace(/\D/g, '') || '§'));
  console.error('úttektarreikningar frá ' + FRA_ARI + ': ' + docs.length + ' · ólesnir: ' + olesin.length + ' · sæki PDF…');

  const tal = { olesin: olesin.length, skonnud_eda_naest_ekki: 0, ekki_uttekt: 0, kredit: 0, vantar_nr_dags: 0, kt_rongt: 0, nr_rongt: 0, engin_taeki: 0 };
  const best = new Map(), tilhlida = [];
  let k = 0;
  async function vinna() {
    while (k < olesin.length) {
      const d = olesin[k++];
      const t = await texti(d);
      if (!t || t.trim().length < 40) { tal.skonnud_eda_naest_ekki++; tilhlida.push({ doc: d.id, astaeda: 'enginn texti (skönnuð mynd?)' }); continue; }
      const r = greina(t, d);
      if (!r.uttekt) { tal.ekki_uttekt++; continue; }
      if (r.kredit) { tal.kredit++; continue; }
      if (!r.nr || !r.dags) { tal.vantar_nr_dags++; tilhlida.push({ doc: d.id, astaeda: 'vantar númer/dags' }); continue; }
      const ktStadar = kt.get(d.fyrirtaeki_id) || '';
      if (r.kt && ktStadar && r.kt !== ktStadar) { tal.kt_rongt++; tilhlida.push({ doc: d.id, nr: r.nr, astaeda: 'kennitala á PDF ≠ kennitala staðar' }); continue; }
      if (!r.nrStemmir) { tal.nr_rongt++; tilhlida.push({ doc: d.id, nr: r.nr, astaeda: 'númer á PDF ≠ númer á skjali' }); continue; }
      if (!r.total_devices) { tal.engin_taeki++; continue; }
      const lykill = r.nr.replace(/\D/g, '');
      const rad = {
        fyrirtaeki_id: d.fyrirtaeki_id, doc_id: d.id, invoice_number: r.nr, invoice_date: r.dags,
        invoice_year: +r.dags.slice(0, 4), inspect_month: +r.dags.slice(5, 7),
        equipment: r.equipment, total_devices: r.total_devices, heimild: HEIMILD,
      };
      const f = best.get(lykill); if (!f || rad.total_devices > f.total_devices) best.set(lykill, rad);
    }
  }
  await Promise.all(Array.from({ length: 6 }, vinna));
  const radir = [...best.values()].filter(r => !fn.has(r.invoice_number.replace(/\D/g, '')));
  const ar = {}; radir.forEach(r => { ar[r.invoice_year] = (ar[r.invoice_year] || 0) + 1; });

  console.log('\nLESTUR ÚTTEKTARREIKNINGA' + (KEYRA ? '  [KEYRSLA]' : '  [ÞURRKEYRSLA]'));
  Object.entries(tal).forEach(([k2, v]) => console.log('  ' + k2.padEnd(24) + v));
  console.log('  TIL SKRÁNINGAR          ' + radir.length + '  ' + JSON.stringify(ar) + ' · staðir ' + new Set(radir.map(r => r.fyrirtaeki_id)).size);
  if (tilhlida.length) { console.log('\n  Til hliðar (ekki skrifað):'); tilhlida.slice(0, 40).forEach(x => console.log('    doc ' + x.doc + (x.nr ? ' ' + x.nr : '') + ' — ' + x.astaeda)); }
  if (!KEYRA) { console.log('\n  Keyrðu með --keyra til að skrifa.\n'); return; }

  let ok = 0;
  for (let i = 0; i < radir.length; i += 100) {
    const r = await fetch(URL_ + '/rest/v1/uttekt_reikningur_facts', {
      method: 'POST', headers: Object.assign({ Prefer: 'return=representation' }, H), body: JSON.stringify(radir.slice(i, i + 100)),
    });
    if (!r.ok) { console.error('  villa: ' + r.status + ' ' + (await r.text()).slice(0, 200)); process.exit(1); }
    ok += (await r.json()).length;
  }
  console.log('\n  skrifað og staðfest: ' + ok + '   (heimild: ' + HEIMILD + ')\n');
})().catch(e => { console.error('VILLA ' + e.message); process.exit(1); });
