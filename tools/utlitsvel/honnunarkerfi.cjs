#!/usr/bin/env node
// Útlitsvél · honnunarkerfi.cjs — tokens.json hönnunarkerfis (Claude Design System) → litaspjald Útlitsvinnustofunnar.
//
//   node tools/utlitsvel/honnunarkerfi.cjs --inn <tokens.json> --id bh2 --nafn "Brunahólf V2"
//
// Bætir kerfinu við (eða uppfærir það í) js/utlitsvel/honnunarkerfi.js. Aðeins heilir litir (hex/rgb), skuggar og horn
// fara inn; hallar og annað er sleppt. tokens.json er sótt úr hönnunarkerfinu með read_file (project/tokens.json).
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const U = require('./_uv.cjs');
const UT = path.join(__dirname, '..', '..', 'js', 'utlitsvel', 'honnunarkerfi.js');

const a = process.argv.slice(2), o = {};
for (let i = 0; i < a.length; i += 2) o[a[i].replace(/^--/, '')] = a[i + 1];
if (!o.inn || !o.id || !o.nafn) { console.error('Notkun: node tools/utlitsvel/honnunarkerfi.cjs --inn tokens.json --id bh2 --nafn "Brunahólf V2"'); process.exit(2); }
const t = JSON.parse(fs.readFileSync(o.inn, 'utf8'));
const listi = (x) => (x && Array.isArray(x.tokens) ? x.tokens : []);
const sed = new Set();
const litir = listi(t.color).filter((c) => U.litur(c.value)).filter((c) => { const k = U.jafna(c.value); if (sed.has(k)) return false; sed.add(k); return true; }).slice(0, 48).map((c) => ({ n: c.name, v: c.value }));
const skuggar = listi(t.shadow).filter((s) => typeof s.value === 'string' && !/var\(/.test(s.value)).slice(0, 8).map((s) => ({ n: s.name, v: s.value }));
const horn = listi(t.radius).filter((r) => /^\d+(\.\d+)?px$/.test(String(r.value))).map((r) => ({ n: r.name, v: r.value }));
let kerfi = [];
if (fs.existsSync(UT)) { const m = fs.readFileSync(UT, 'utf8').match(/window\.UVHonnunarkerfi = (\[[\s\S]*\]);/); if (m) kerfi = JSON.parse(m[1]); }
kerfi = kerfi.filter((k) => k.id !== o.id).concat([{ id: o.id, nafn: o.nafn, litir, skuggar, horn }]);
fs.mkdirSync(path.dirname(UT), { recursive: true });
fs.writeFileSync(UT, '/* Útlitsvinnustofa: litaspjöld hönnunarkerfanna. SMÍÐAÐ af tools/utlitsvel/honnunarkerfi.cjs úr tokens.json hvers kerfis. */\nwindow.UVHonnunarkerfi = ' + JSON.stringify(kerfi, null, 1) + ';\n');
console.log(o.nafn + ': ' + litir.length + ' litir, ' + skuggar.length + ' skuggar, ' + horn.length + ' horn');
