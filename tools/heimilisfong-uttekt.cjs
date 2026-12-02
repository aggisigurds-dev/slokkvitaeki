#!/usr/bin/env node
/* heimilisfong-uttekt.cjs — hvaða félög eru EKKI rétt tengd við staðfang í HMS? (02.12.2026)
 *
 * Agnar 02.12.2026: „láta birtast Checkmark ef það finnur það, þá kanski auðveldara að finna fyrirtækin sem eru ekki
 * rétt tengd". Sama mæling og ✓/⚠/✕ í fyrirtækjaglugganum og á prófílnum (533 skoda()): landnr?greina=1 á hvert
 * heimilisfang í fyrirtaeki. LES AÐEINS — ekkert er skrifað í grunninn.
 *
 *   K=<kaka> node tools/heimilisfong-uttekt.cjs [utskra.md]
 *
 * Úttakið inniheldur nöfn og heimilisföng félaga → fer í _vinnuskjol, ALDREI í repóið (opinbert).
 */
'use strict';
const fs = require('node:fs');
const K = process.env.K;
if (!K) { console.error('Vantar K=<kaka>'); process.exit(2); }
const BASE = (process.env.BASE || 'https://slokkvitaeki.netlify.app').replace(/\/$/, '') + '/.netlify/functions/';
const UT = process.argv[2] || 'C:\\Users\\Slokkvitaeki\\_vinnuskjol\\heimilisfong-uttekt.md';
const env = fs.readFileSync('C:\\Users\\Slokkvitaeki\\luna-bridge\\.env', 'utf8');
const SK = (/^\s*SUPABASE_SERVICE_ROLE_KEY\s*=\s*"?([^"\r\n]+)"?/m.exec(env) || [])[1];
const SB = 'https://osfdzskyvisifcwyjkuk.supabase.co/rest/v1/';

const norm = (s) => String(s || '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
const fella = (s) => String(s || '').normalize('NFC').toLowerCase().replace(/ð/g, 'd').replace(/þ/g, 'th').replace(/æ/g, 'ae')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
// Sama póstnúmeraskrá og 533 notar (lesin úr patchinum svo þær séu alltaf eins)
const POSTNR = (0, eval)('(' + /const POSTNR = (\{[\s\S]*?\});/.exec(fs.readFileSync(require('node:path').join(__dirname, '..', 'js', 'patches', '533-heimilisfang-val.js'), 'utf8'))[1] + ')');
const stadurAf = (pn) => POSTNR[Number(pn)] || '';
function stadarFoll(nf) {
  const s = String(nf || ''), f = [s];
  if (/bær$/.test(s)) f.push(s.replace(/bær$/, 'bæ'));
  else if (/fjörður$/.test(s)) f.push(s.replace(/fjörður$/, 'firði'));
  else if (/staðir$/.test(s)) f.push(s.replace(/staðir$/, 'stöðum'));
  else if (/ar$/.test(s)) f.push(s.replace(/ar$/, 'um'));
  else if (/ur$/.test(s)) f.push(s.replace(/ur$/, 'i'));
  else if (/(nes|foss|vatn|holt)$/.test(s)) f.push(s + 'i');
  return f.map(fella);
}
function thattaLabel(label) {
  const m = /^(.*?)\s*\((\d{3})\)/.exec(label || '');
  const gataNr = (m ? m[1] : String(label || '').replace(/\s*-\s*L\s*\d+\s*$/i, '')).replace(/\s+/g, ' ').trim();
  return { gataNr, postnr: m ? m[2] : '', stadur: m ? stadurAf(+m[2]) : '' };
}

function passar(gataNr, g) {
  if (g.husnr == null) return fella(String(gataNr).replace(/\s+\d.*$/, '')) === fella(g.nf || '');
  const m = /^(.*?)\s+(\d{1,4})\s*([^\d\s\-–])?(?:\s*[-–]\s*(\d{1,4}))?/.exec(String(gataNr));
  if (!m || fella(m[1]) !== fella(g.nf || '')) return false;
  const fra = +m[2], til = m[4] ? +m[4] : fra;
  if (fra === til) return fra === g.husnr && String(m[3] || '').toUpperCase() === String(g.bokst || '').toUpperCase();
  return g.husnr >= fra && g.husnr <= til;
}

async function meta(q) {
  const r = await fetch(BASE + 'landnr?greina=1&leit=' + encodeURIComponent(q), { headers: { Cookie: 'hub_user=' + K }, signal: AbortSignal.timeout(30000) });
  const d = await r.json();
  const g = d.greining || {};
  // Staðfangaskrá fyrst — sama röksemd og 533 skoda()
  const sf = Array.isArray(g.stadfong) ? g.stadfong : [];
  if (sf.length) {
    const bok = String(g.bokst || '').toUpperCase();
    const s = g.husnr2 ? sf : sf.filter((p) => +p.husnr === +g.husnr && String(p.bokst || '') === bok);
    if (s.length) {
      const iPn = g.postnr ? s.filter((p) => +p.postnr === +g.postnr) : s;
      const b = (iPn.length ? iPn : s)[0];
      const baer = stadurAf(b.postnr);
      const nrT = g.husnr2 ? g.husnr + (bok || '') + '-' + g.husnr2 : b.husnr + (b.bokst || '');
      const tillaga = b.gata + ' ' + nrT + (b.postnr ? ', ' + b.postnr + (baer ? ' ' + baer : '') : '');
      const fall = g.form === 'nf' || g.form === 'tgf';
      const pnOk = !g.postnr || iPn.length > 0;
      const stOk = !g.stadur || !baer || stadarFoll(baer).includes(fella(g.stadur));
      if (fall && pnOk && stOk) return { stada: 'ok', landnr: b.landnr };
      const af = [];
      if (g.form === 'stafsetning') af.push('stafsetning götu');
      else if (g.form === 'villa') af.push('götuheiti ' + g.gata + ' → ' + g.nf);
      if (!pnOk) af.push('póstnr ' + g.postnr + ' → ' + b.postnr);
      if (!stOk) af.push('staður „' + g.stadur + '" → ' + baer);
      return { stada: 'laga', tillaga, landnr: b.landnr, astaeda: af.join(', ') || 'óljóst',
        gogn: { form: g.form, gata: g.gata, nf: g.nf, postnr: g.postnr, stadur: g.stadur, pnOk, stOk, sama: s.length, hmsGataNr: b.gata + ' ' + nrT, hmsPostnr: b.postnr, heimild: 'stadfangaskra' } };
    }
    const til = sf.filter((p) => +p.husnr === +g.husnr).map((p) => p.husnr + p.bokst);
    if (til.length) return { stada: 'laga', tillaga: '', astaeda: 'húsnúmer ' + g.husnr + bok + ' ekki sérstakt staðfang; til eru ' + til.slice(0, 6).join(', '),
      gogn: { form: g.form, gata: g.gata, nf: g.nf, postnr: g.postnr, stadur: g.stadur, sama: 0, bokstafir: til } };
  }
  const rows = (d.results || []).map((x) => Object.assign(thattaLabel(x.label), { landnr: x.landnr }));
  if (!rows.length) return { stada: 'finnst', astaeda: 'finnst ekki í HMS' + (g.nf ? ' (nálægasta gata: ' + g.nf + ')' : '') };
  const nrStr = g.husnr != null ? g.husnr + (g.bokst || '') : '';
  const iPn = g.postnr ? rows.filter((p) => +p.postnr === +g.postnr) : rows;
  const sama = (iPn.length ? iPn : rows).filter((p) => passar(p.gataNr, g));
  const best = sama[0] || (iPn.length ? iPn : rows)[0];
  const fall = g.form === 'nf' || g.form === 'tgf';
  const pnOk = !g.postnr || +best.postnr === +g.postnr;
  const stOk = !g.stadur || !best.stadur || stadarFoll(best.stadur).includes(fella(g.stadur));
  const tillaga = best.gataNr + (best.postnr ? ', ' + best.postnr + (best.stadur ? ' ' + best.stadur : '') : '');
  if (fall && pnOk && stOk && sama.length) return { stada: 'ok', landnr: best.landnr };
  const af = [];
  if (g.form === 'stafsetning') af.push('stafsetning götu');
  else if (g.form === 'villa') af.push('götuheiti ' + g.gata + ' → ' + g.nf);
  if (!pnOk) af.push('póstnr ' + g.postnr + ' → ' + best.postnr);
  if (!stOk) af.push('staður „' + g.stadur + '" → ' + best.stadur);
  if (!sama.length) af.push('húsnúmer ' + nrStr + ' ekki sérstakt staðfang');
  return { stada: 'laga', tillaga, landnr: best.landnr, astaeda: af.join(', ') || 'óljóst',
    gogn: { form: g.form, gata: g.gata, nf: g.nf, postnr: g.postnr, stadur: g.stadur, pnOk, stOk, sama: sama.length, hmsGataNr: best.gataNr, hmsPostnr: best.postnr } };
}

(async () => {
  // PostgREST skilar mest 1000 röðum í einu → síður
  let hrar = [], r = { ok: true };
  for (let off = 0; ; off += 1000) {
    r = await fetch(SB + 'fyrirtaeki?select=id,nafn,heimilisfang&deleted_at=is.null&order=id&limit=1000&offset=' + off, { headers: { apikey: SK, Authorization: 'Bearer ' + SK } });
    const s = await r.json();
    hrar = hrar.concat(s);
    if (s.length < 1000) break;
  }
  const allir = hrar.filter((c) => String(c.heimilisfang || '').trim().length >= 3);
  const nidur = [];
  let i = 0;
  async function vinna() {
    while (i < allir.length) {
      const c = allir[i++];
      try { nidur.push(Object.assign({ c }, await meta(c.heimilisfang.trim()))); }
      catch (e) { nidur.push({ c, stada: 'villa', astaeda: String(e.message || e) }); }
      if (nidur.length % 100 === 0) process.stdout.write('\r' + nidur.length + '/' + allir.length + '   ');
    }
  }
  await Promise.all(Array.from({ length: 6 }, vinna));
  const tal = (s) => nidur.filter((x) => x.stada === s).length;
  const lina = (x) => '| ' + x.c.id + ' | ' + x.c.nafn.replace(/\|/g, '/') + ' | ' + x.c.heimilisfang.replace(/\|/g, '/') + ' | ' + (x.tillaga || '') + ' | ' + (x.astaeda || '') + ' |';
  const radad = (s) => nidur.filter((x) => x.stada === s).sort((a, b) => a.c.nafn.localeCompare(b.c.nafn, 'is'));
  const md = ['# Heimilisföng félaga á móti Staðfangaskrá HMS — ' + new Date().toISOString().slice(0, 16).replace('T', ' '), '',
    'Mælt með landnr?greina=1 (sama og ✓/⚠/✕ í fyrirtækjaglugganum). Ekkert skrifað í grunninn.', '',
    '- ✓ rétt tengd: **' + tal('ok') + '**', '- ⚠ finnst, en heitið þarf lagfæringu: **' + tal('laga') + '**', '- ✕ finnst ekki í HMS: **' + tal('finnst') + '**',
    '- villa í mælingu: ' + tal('villa') + '', '- án heimilisfangs (ekki mælt): ' + (r.ok ? '' : '?'), '',
    '## ⚠ Laga (tillaga úr HMS)', '', '| id | Félag | Skráð | Rétt í HMS | Ástæða |', '|---|---|---|---|---|', ...radad('laga').map(lina), '',
    '## ✕ Finnst ekki', '', '| id | Félag | Skráð | | Ástæða |', '|---|---|---|---|---|', ...radad('finnst').map(lina), '',
    ...(tal('villa') ? ['## Villur', '', '| id | Félag | Skráð | | Villa |', '|---|---|---|---|---|', ...radad('villa').map(lina)] : [])];
  fs.writeFileSync(UT, md.join('\n'), 'utf8');
  fs.writeFileSync(UT.replace(/\.md$/, '.json'), JSON.stringify(nidur.map((x) => ({ id: x.c.id, nafn: x.c.nafn, heimilisfang: x.c.heimilisfang, stada: x.stada, tillaga: x.tillaga, astaeda: x.astaeda, gogn: x.gogn }))), 'utf8');
  console.log('\nok ' + tal('ok') + ' · laga ' + tal('laga') + ' · finnst ekki ' + tal('finnst') + ' · villur ' + tal('villa') + ' → ' + UT);
})().catch((e) => { console.error(e); process.exit(1); });
