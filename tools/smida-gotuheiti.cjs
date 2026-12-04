#!/usr/bin/env node
/* smida-gotuheiti.cjs — smíðar götuheitaskrána netlify/functions/_gotuheiti.json (02.12.2026).
 *
 * Agnar 02.12.2026: „svo oft að lenda í að það finnst engar teikningar, útaf hvernig nafnið er skrifað eða í hvaða
 * orðfalli/beygingu það er". Landeignaskrá HMS finnur aðeins nákvæmt nefnifall með réttum broddstöfum
 * („Rauðararstigur 27" → ekkert, „Ármúla 32" → ekkert). _heimilisfang-leidretting.cjs leiðréttir götuheitið á móti
 * þessari skrá áður en leitað er.
 *
 * Heimild: Staðfangaskrá HMS (WFS fasteignaskra:VSTADF_ALLT, opinber gögn, enginn lykill), ~140 þús. staðföng →
 * einstök götuheiti með nefnifalli, þágufalli og póstnúmerum. Keyrt sjaldan (ný götuheiti bætast hægt við).
 *
 *   node tools/smida-gotuheiti.cjs
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const WFS = 'https://geo.fasteignaskra.is/ws/geoserver/wfs';
const SIDA = 25000;

(async () => {
  const gotur = new Map();   // nf|tgf → { nf, tgf, pn:Set }
  for (let start = 0; ; start += SIDA) {
    const u = WFS + '?service=WFS&version=1.1.0&request=GetFeature&typename=fasteignaskra:VSTADF_ALLT&outputFormat=application/json' +
      '&propertyName=HEITI_NF,HEITI_TGF,POSTNR&sortBy=HNITNUM&maxFeatures=' + SIDA + '&startIndex=' + start;
    const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0 (Slokkvitaeki/1.0)' }, signal: AbortSignal.timeout(180000) });
    if (!r.ok) throw new Error('WFS ' + r.status);
    const d = await r.json();
    const f = d.features || [];
    for (const x of f) {
      const p = x.properties || {};
      const nf = String(p.HEITI_NF || '').normalize('NFC').replace(/\s+/g, ' ').trim();
      if (!nf) continue;
      const tgf = String(p.HEITI_TGF || nf).normalize('NFC').replace(/\s+/g, ' ').trim();
      const k = nf + '|' + tgf;
      let g = gotur.get(k);
      if (!g) gotur.set(k, (g = { nf, tgf, pn: new Set() }));
      if (p.POSTNR) g.pn.add(Number(p.POSTNR));
    }
    process.stdout.write('\r' + (start + f.length) + ' staðföng, ' + gotur.size + ' götuheiti   ');
    if (f.length < SIDA) break;
  }
  // [nefnifall, þágufall (0 = sama), póstnúmer]
  const ut = [...gotur.values()]
    .sort((a, b) => a.nf.localeCompare(b.nf, 'is'))
    .map((g) => [g.nf, g.tgf === g.nf ? 0 : g.tgf, [...g.pn].sort((a, b) => a - b)]);
  const skra = path.join(__dirname, '..', 'netlify', 'functions', '_gotuheiti.json');
  fs.writeFileSync(skra, JSON.stringify({ smidad: new Date().toISOString().slice(0, 10), heimild: 'Staðfangaskrá HMS (VSTADF_ALLT)', gotur: ut }));
  console.log('\n' + ut.length + ' götuheiti → ' + skra + ' (' + Math.round(fs.statSync(skra).size / 1024) + ' kB)');
})().catch((e) => { console.error(e); process.exit(1); });
