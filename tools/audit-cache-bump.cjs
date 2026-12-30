#!/usr/bin/env node
/* VÖRÐUR — skrift sem breyttist EFTIR að ?v-merkið hennar var sett (verk b1e59cf4, 16.12.2026).
 *
 * audit-utgafumerki.cjs ber saman DAGSETNINGAR, svo breyting sama dag og merkið var sett sleppur.
 * Hér er borið saman á commit-stigi: var síðasta breyting skrárinnar gerð eftir commitið sem setti
 * merkið sem stendur í index.html? Óvistaðar breytingar í vinnutrénu teljast með.
 *
 *   RAUTT  — skriftan er birt STÖK (build-dist bunkar hana ekki), svo vafrinn heldur gömlu skránni.
 *   GULT   — skriftan lendir í búnti (_bundle-N.<hass>.js); hassið bjargar framleiðslunni, en tól sem
 *            bera skrána fram óbúntaða (ROOT=<repo>) sjá gömlu útgáfuna. Fellir ekki.
 *
 *   node tools/audit-cache-bump.cjs            (allt)
 *   node tools/audit-cache-bump.cjs --listi    (prentar gulu skrárnar líka)
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const MINNI_MS = 30 * 864e5;   // öll sagan lesin upp á nýtt mánaðarlega
const DAGAR = 200;   // eldri merki: breytist skráin innan gluggans er merkið sannarlega á eftir

/* Skriftur index.html í sömu hópun og build-dist.js: samliggjandi staðbundnar, klassískar skriftur með
 * sama defer-gildi fara í eitt búnt; hrina af stærð 1 er send út stök. Athugasemdir eru ógagnsæjar. */
function skriftur(html) {
  const komment = [];
  { const kre = /<!--[\s\S]*?-->/g; let k; while ((k = kre.exec(html))) komment.push([k.index, k.index + k[0].length]); }
  const iKommenti = (i) => komment.some(([a, b]) => i >= a && i < b);
  const tagRe = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  const hlutar = []; let sidast = 0, m;
  while ((m = tagRe.exec(html))) {
    if (iKommenti(m.index)) continue;
    if (m.index > sidast) hlutar.push({ t: 'html', s: html.slice(sidast, m.index) });
    const attrs = m[1] || '', body = m[2] || '';
    const sm = /\bsrc\s*=\s*["']([^"']+)["']/i.exec(attrs);
    const src = sm ? sm[1] : null;
    const local = !!src && !/^(https?:)?\/\//i.test(src);
    const serstok = /\basync\b/i.test(attrs) || /type\s*=\s*["']module["']/i.test(attrs);
    hlutar.push({ t: 'script', src, local, bundleable: local && !serstok && body.trim() === '', defer: /\bdefer\b/i.test(attrs) });
    sidast = tagRe.lastIndex;
  }
  if (sidast < html.length) hlutar.push({ t: 'html', s: html.slice(sidast) });

  const ut = []; let hrina = [];
  const loka = () => { hrina.forEach((h) => ut.push({ src: h.src, stok: hrina.length < 2 })); hrina = []; };
  for (let i = 0; i < hlutar.length; i++) {
    const p = hlutar[i];
    if (p.t === 'script' && p.bundleable) {
      if (hrina.length && hrina[0].defer !== p.defer) loka();
      hrina.push(p); continue;
    }
    if (p.t === 'html' && p.s.replace(/<!--[\s\S]*?-->/g, '').trim() === '' && hrina.length) {
      const n = hlutar[i + 1];
      if (n && n.t === 'script' && n.bundleable && n.defer === hrina[0].defer) continue;
    }
    loka();
    if (p.t === 'script' && p.local) ut.push({ src: p.src, stok: true });
  }
  loka();
  return ut.map((s) => {
    const x = /^\/?(js\/[^?]+\.js)\?v=([^&]+)/.exec(s.src);
    return x ? { skra: x[1], merki: x[2], stok: s.stok } : null;
  }).filter(Boolean);
}

/* 29.12.2026 — MINNI. Sagan breytist ekki, en `git log -p` yfir 200 daga af index.html var lesin upp á nýtt í hverri keyrslu
 * (57 s á hlaðinni vél). Nú er niðurstaðan geymd utan git (_lettsokn.cjs) með commitinu sem hún nær til og aðeins það sem
 * bættist við er lesið. Öll sagan er lesin þegar minnið vantar, er eldra en mánuður, HEAD er ekki framhald af því (rebase),
 * með --ferskt — og ALLTAF áður en vörðurinn segir RAUTT. CI á ekkert minni og les því alltaf allt. */
function maela(rot, minni) {
  const r = maelaEinu(rot, minni);
  return minni && r.urMinni && r.raud.length ? maelaEinu(rot, minni, true) : r;
}
function maelaEinu(rot, minni, ferskt) {
  const git = (args) => execFileSync('git', args, { cwd: rot, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
  if (git(['rev-parse', '--is-shallow-repository']).trim() === 'true') return { slepp: 'grunnur klón (depth 1) — engin saga' };
  const listi = skriftur(fs.readFileSync(path.join(rot, 'index.html'), 'utf8'));
  const sidan = new Date(Date.now() - DAGAR * 864e5).toISOString().slice(0, 10);

  const haus = git(['rev-parse', 'HEAD']).trim();
  const g = minni ? require('./_lettsokn.cjs').geymsla('cache-bump', MINNI_MS) : null;
  let gamalt = g && !ferskt ? g.lesa(rot) : null;
  if (gamalt && Date.now() - gamalt.fra > MINNI_MS) gamalt = null;
  if (gamalt && gamalt.haus !== haus) { try { git(['merge-base', '--is-ancestor', gamalt.haus, haus]); } catch (_) { gamalt = null; } }
  const svid = gamalt ? [gamalt.haus + '..' + haus] : ['--since=' + sidan];

  // Síðasta commit hverrar skrár (ein git-keyrsla).
  const sidastaSkra = {};
  let sha = null;
  for (const lina of git(['log', ...svid, '--name-only', '--format=%x00%H', '--', 'js']).split('\n')) {
    if (lina.startsWith('\u0000')) { sha = lina.slice(1).trim(); continue; }
    const s = lina.trim();
    if (s && sha && !sidastaSkra[s]) sidastaSkra[s] = sha;
  }
  // Commitið sem setti hvert (skrá, merki)-par. Lína sem er bara FÆRÐ (bæði − og +) telst ekki ný.
  const merkiSett = {};
  const par = /src="\/(js\/[^"?]+\.js)\?v=([^"&]+)/g;
  for (const bloð of git(['log', ...svid, '-p', '-U0', '--no-color', '--format=%x00%H', '--', 'index.html']).split('\u0000')) {
    const linur = bloð.split('\n');
    const h = (linur[0] || '').trim();
    if (!h) continue;
    const plus = new Set(), minus = new Set();
    for (const l of linur) {
      const set = l[0] === '+' ? plus : l[0] === '-' ? minus : null;
      if (!set) continue;
      let x; par.lastIndex = 0;
      while ((x = par.exec(l))) set.add(x[1] + '?v=' + x[2]);
    }
    for (const k of plus) if (!minus.has(k) && !merkiSett[k]) merkiSett[k] = h;
  }
  if (gamalt) {   // nýju commitin ganga fyrir, minnið fyllir í restina
    for (const k in gamalt.skra) if (!sidastaSkra[k]) sidastaSkra[k] = gamalt.skra[k];
    for (const k in gamalt.merki) if (!merkiSett[k]) merkiSett[k] = gamalt.merki[k];
  }
  if (g) { g.setja(rot, { haus, fra: gamalt ? gamalt.fra : Date.now(), skra: sidastaSkra, merki: merkiSett }); g.vista(); }
  // Óvistaðar breytingar: skrá breytt í vinnutrénu án þess að merkið hafi líka breyst þar.
  const ovistad = new Set(git(['status', '--porcelain', '--untracked-files=no', '--', 'js']).split('\n').map((l) => l.slice(3).trim()).filter(Boolean));
  let headHtml = '';
  try { headHtml = git(['show', 'HEAD:index.html']); } catch (_) {}

  // 29.12.2026 — HRAÐI. Áður eitt `git merge-base --is-ancestor` á hverja skrift (hundruð ræsinga, féll á tímamörkum á
  // hlaðinni vél). Nú er ættartréð lesið í einu kalli, aðeins þegar þess þarf, og gengið í minni. Sama svar.
  let foreldrar = null;
  const forfedur = new Map();
  const erForfadir = (a, b) => {
    if (!foreldrar) {
      foreldrar = new Map();
      for (const l of git(['rev-list', '--parents', 'HEAD']).split('\n')) { const p = l.trim().split(' '); if (p[0]) foreldrar.set(p[0], p.slice(1)); }
    }
    let s = forfedur.get(b);
    if (!s) {
      s = new Set(); const bidur = [b];
      while (bidur.length) { const x = bidur.pop(); if (s.has(x)) continue; s.add(x); for (const f of foreldrar.get(x) || []) bidur.push(f); }
      forfedur.set(b, s);
    }
    return s.has(a);
  };
  const raud = [], gul = [];
  let skodad = 0;
  for (const s of listi) {
    if (!fs.existsSync(path.join(rot, s.skra))) continue;
    skodad++;
    const k = s.skra + '?v=' + s.merki;
    let aEftir = null;
    if (ovistad.has(s.skra)) {
      if (headHtml.includes('/' + k + '"')) aEftir = 'óvistuð breyting, merkið óbreytt';
    } else if (headHtml.includes('/' + k + '"')) {   // nýtt óvistað merki → í lagi
      const fc = sidastaSkra[s.skra], mc = merkiSett[k];
      if (fc && (!mc || (fc !== mc && !erForfadir(fc, mc)))) aEftir = 'breytt í ' + fc.slice(0, 8) + ' eftir að merkið var sett';
    }
    if (aEftir) (s.stok ? raud : gul).push(s.skra + '  ?v=' + s.merki + ' — ' + aEftir);
  }
  return { skodad, raud, gul, urMinni: !!gamalt };
}

module.exports = { skriftur, maela };
if (require.main !== module) return;

let r;
try { r = maela(path.join(__dirname, '..'), true); }
catch (e) { console.log('ℹ️  git svarar ekki hér — vörðurinn sleppir samanburði (' + String(e.message || e).split('\n')[0] + ').'); process.exit(0); }
if (r.slepp) { console.log('⚠ Sleppt: ' + r.slepp); process.exit(0); }

if (r.gul.length && process.argv.includes('--listi')) r.gul.forEach((g) => console.log('   gult  ' + g));
if (r.raud.length) {
  console.log('❌ RAUTT cache-bump — ' + r.raud.length + ' stök skrifta breytt án nýs ?v-merkis:');
  r.raud.forEach((x) => console.log('   ' + x));
  process.exit(1);
}
console.log((r.gul.length ? '⚠ GULT' : '✅ GRÆNT') + ' cache-bump: ' + r.skodad + ' skriftur, engin stök með úrelt merki' +
  (r.gul.length ? ' · ' + r.gul.length + ' búntaðar breyttar eftir merki (--listi)' : '') + '.');
