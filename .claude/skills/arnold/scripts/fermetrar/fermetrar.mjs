#!/usr/bin/env node
// Skráðir fermetrar eftir eignarhlutum (Reykjavík). Opin gögn Borgarvefsjár, les aðeins; enginn lykill.
//   node fermetrar.mjs "Skútuvogur" 6        nefnifall götu, húsnúmer með bókstaf ef við á („10c")
// Notar fetch en ekki curl: Git Bash skemmir íslenska stafi í curl-breytum og svarið verður tómt án villu.
const [gata, nr] = process.argv.slice(2);
if (!gata || !nr) { console.error('Notkun: node fermetrar.mjs "<gata í nefnifalli>" <húsnúmer>'); process.exit(2); }
const SLOD = 'https://borgarvefsja.reykjavik.is/arcgis/rest/services/Borgarvefsja/Leit/MapServer/3/query';
const reitir = 'LANDNR,MHLNR,HEITI,HNR,HAED,EIN,FASTANUMER,NOTKTEXTI,EINFLM,RUMMAL,BYGGAR';
const r = await fetch(SLOD + '?' + new URLSearchParams({ where: `HEITI='${gata.replace(/'/g, "''")}'`, outFields: reitir, returnGeometry: 'false', f: 'json' }), { signal: AbortSignal.timeout(30000) });
const j = await r.json();
if (j.error) { console.error('Borgarvefsjá:', j.error.message); process.exit(1); }
const raðir = (j.features || []).map((f) => f.attributes).filter((a) => String(a.HNR).trim().toLowerCase() === nr.toLowerCase())
  .sort((a, b) => (a.MHLNR + a.HAED + a.EIN).localeCompare(b.MHLNR + b.HAED + b.EIN));
if (j.exceededTransferLimit) console.error('Viðvörun: listinn er skorinn, sumt gæti vantað.');
if (!raðir.length) { console.log(`Ekkert skráð á ${gata} ${nr} (${(j.features || []).length} raðir á götunni). Nýbyggingar vantar stundum; lestu þá skráningartöfluna á teikningu.`); process.exit(0); }
console.log(`${gata} ${nr} · landnúmer ${[...new Set(raðir.map((a) => a.LANDNR))].join(', ')}`);
for (const a of raðir) console.log([`mhl ${a.MHLNR}`, a.HAED + a.EIN, String(a.EINFLM).replace('.', ',').padStart(8) + ' m²', `${a.RUMMAL} m³`, `byggt ${a.BYGGAR}`, a.NOTKTEXTI].join(' · '));
console.log('Samtals ' + raðir.reduce((s, a) => s + (a.EINFLM || 0), 0).toFixed(1).replace('.', ',') + ' m² (brúttó, loft og millipallar eignarhlutans meðtalin)');
