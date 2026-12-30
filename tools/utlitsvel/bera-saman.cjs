#!/usr/bin/env node
// Útlitsvél · bera-saman.cjs — hvað breyttist? Tveir hamir, sama grunnlína (docs/UTLITSVEL.md).
//
//   A) Breytingar Agnars á striganum → listi sem er SAMNINGURINN um hvað má breytast í kóðanum:
//        node tools/utlitsvel/bera-saman.cjs --grunnur X.grunnur.json --nu X.dc.html [--json]
//   B) Eftir kóðabreytingu: ný skyndimynd (fanga.js) borin við grunnlínuna — sýnir ALLT sem hreyfðist á síðunni,
//      svo sjáist að aðeins það sem beðið var um breyttist:
//        node tools/utlitsvel/bera-saman.cjs --grunnur X.grunnur.json --fanga nytt-snap.json [--vik 1] [--json]
//
// Agnar 10.12.2026, eftir að önnur lota sneri heilli síðu við út af litlu erindi: „wanted to add few numbers in the hero
// box and he is turning the site completely around". Reglan sem þetta tól ber: mockup er ALDREI endurbyggt í kóða —
// aðeins línurnar í þessum lista eru framkvæmdar, og hamur B sannar á eftir að annað stóð kyrrt.
//
// Tólið gerir ekki ráð fyrir því hvernig ritill strigans skrifar breytingu: það ber saman ALLA inline-stíla, texta,
// foreldri, röð, ný stök, eydd og afrituð. Það sem það getur ekki túlkað prentar það hrátt undir „óviss".
'use strict';
const fs = require('node:fs');
const U = require('./_uv.cjs');

const STADA = new Set(['position', 'left', 'top', 'right', 'bottom', 'inset', 'width', 'height']);
// Gildi sem ritill strigans bætir við stak sem hann snertir án þess að útlitið breytist (mælt 10.12.2026: `margin: 0px`
// á ramma sem Agnar færði). Eiginleiki sem VAR ekki til og fær hlutlaust gildi er ekki breyting.
const HLUTLAUST = { margin: ['0'], translate: ['none'], rotate: ['none'], scale: ['none'], transform: ['none'], opacity: ['1'], 'z-index': ['auto'], float: ['none'] };
const hlutlaus = (p, fyrir, eftir) => fyrir == null && HLUTLAUST[p] && HLUTLAUST[p].indexOf(U.jafna(eftir)) >= 0;
const att = (dx, dy) => [dx ? Math.abs(U.r2(dx)) + 'px til ' + (dx > 0 ? 'hægri' : 'vinstri') : '', dy ? Math.abs(U.r2(dy)) + 'px ' + (dy > 0 ? 'niður' : 'upp') : ''].filter(Boolean).join(', ');

function heitaSmidur(g) {
  const born = {};
  (g.rammar || []).forEach((r) => { (born[r.fk] || (born[r.fk] = [])).push(r); });
  const fyrstiTexti = (k, d) => { for (const b of born[k] || []) { if (b.t) return b.t; if (d < 3) { const t = fyrstiTexti(b.k, d + 1); if (t) return t; } } return ''; };
  const eftir = {};
  (g.rammar || []).forEach((r) => {
    const stutt = (s) => { s = String(s).replace(/\s+/g, ' '); return s.length > 38 ? s.slice(0, 37) + '…' : s; };
    if (r.g === 'text') eftir[r.k] = 'texti „' + stutt(r.t) + '“';
    else if (r.g === 'icon') eftir[r.k] = 'tákn';
    else if (r.g === 'img') eftir[r.k] = 'mynd';
    else { const t = fyrstiTexti(r.k, 0); eftir[r.k] = t ? 'kassi utan um „' + stutt(t) + '“' : 'kassi'; }
  });
  eftir['(strigi)'] = 'striginn sjálfur';
  return (k) => eftir[k] || 'rammi';
}

// ── A: strigi (html) borinn við grunnlínu ───────────────────────────────────────────────────────────────────────
function beraHtml(g, nuHtml) {
  const A = U.rammarUrHtml(g.html), B = U.rammarUrHtml(nuHtml);
  const a = {}, b = {};
  A.rammar.forEach((r) => { if (!a[r.k]) a[r.k] = r; });
  B.rammar.forEach((r) => { if (!r.afrit && !b[r.k]) b[r.k] = r; });
  const heiti = heitaSmidur(g);
  const ut = { breytt: [], eytt: [], ny: [], afrit: [], rod: [], fjoldi: { grunnur: A.rammar.length, nu: B.rammar.length } };

  Object.keys(b).forEach((k) => {
    const x = a[k], y = b[k];
    if (!x) { ut.ny.push({ lysing: 'rammi með óþekktan lykil „' + k + '“', stil: y.stil, texti: y.texti, i: y.fk }); return; }
    const br = { k, src: y.src || x.src, heiti: heiti(k), atridi: [] };
    const samaForeldri = x.fk === y.fk;
    if (!samaForeldri) br.atridi.push({ teg: 'foreldri', fyrir: x.fk, eftir: y.fk, lysing: 'fært í annan ramma: úr „' + (x.fk || 'rót') + '“ í „' + (y.fk || 'rót') + '“' });
    // Staða: innan foreldris ef það er hið sama, annars á striganum öllum.
    const fx = samaForeldri && a[x.fk] ? a[x.fk] : null, fy = samaForeldri && b[y.fk] ? b[y.fk] : null;
    if (!x.oviss && !y.oviss) {
      const dx = (y.ax - (fy ? fy.ax : 0)) - (x.ax - (fx ? fx.ax : 0)), dy = (y.ay - (fy ? fy.ay : 0)) - (x.ay - (fx ? fx.ay : 0));
      if (Math.abs(dx) >= 0.5 || Math.abs(dy) >= 0.5) br.atridi.push({ teg: 'faert', dx: U.r2(dx), dy: U.r2(dy), lysing: 'fært ' + att(Math.abs(dx) >= 0.5 ? dx : 0, Math.abs(dy) >= 0.5 ? dy : 0) });
    } else {
      const hratt = ['position', 'left', 'top', 'right', 'bottom', 'inset', 'transform'].filter((p) => U.jafna(x.stil[p]) !== U.jafna(y.stil[p])).map((p) => p + ': ' + (x.stil[p] || '—') + ' → ' + (y.stil[p] || '—'));
      if (hratt.length || (y.oviss && !x.oviss)) br.atridi.push({ teg: 'oviss', lysing: 'staða óviss (ekki í px — flex/grid eða hópur): ' + (hratt.join('; ') || 'foreldri er ekki lengur staðsett í px') });
    }
    const w0 = U.pxTala(x.stil.width), w1 = U.pxTala(y.stil.width), h0 = U.pxTala(x.stil.height), h1 = U.pxTala(y.stil.height);
    const dw = w0 != null && w1 != null ? w1 - w0 : null, dh = h0 != null && h1 != null ? h1 - h0 : null;
    if ((dw != null && Math.abs(dw) >= 0.5) || (dh != null && Math.abs(dh) >= 0.5)) {
      const s = [];
      if (dw != null && Math.abs(dw) >= 0.5) s.push('breidd ' + w0 + ' → ' + w1 + 'px');
      if (dh != null && Math.abs(dh) >= 0.5) s.push('hæð ' + h0 + ' → ' + h1 + 'px');
      br.atridi.push({ teg: 'staerd', w: [w0, w1], h: [h0, h1], lysing: 'stærð: ' + s.join(', ') });
    }
    ['width', 'height'].forEach((p) => { if ((U.pxTala(x.stil[p]) == null || U.pxTala(y.stil[p]) == null) && U.jafna(x.stil[p]) !== U.jafna(y.stil[p])) br.atridi.push({ teg: 'stil', eig: p, fyrir: x.stil[p] || null, eftir: y.stil[p] || null, lysing: p + ': ' + (x.stil[p] || '—') + ' → ' + (y.stil[p] || '—') }); });
    new Set([...Object.keys(x.stil), ...Object.keys(y.stil)]).forEach((p) => {
      if (STADA.has(p)) return;
      if (hlutlaus(p, x.stil[p], y.stil[p])) return;
      if (p === 'line-height') { const f0 = U.pxTala(x.stil['font-size']), f1 = U.pxTala(y.stil['font-size']), l0 = U.pxTala(x.stil[p]), l1 = U.pxTala(y.stil[p]); if (f0 && f1 && l0 && l1 && f0 !== f1 && Math.abs(l1 / l0 - f1 / f0) < 0.06) return; }
      if (p === 'transform' && !x.oviss && !y.oviss && U.jafna(String(x.stil[p] || '').replace(/translate(3d)?\([^)]*\)/g, '')) === U.jafna(String(y.stil[p] || '').replace(/translate(3d)?\([^)]*\)/g, ''))) return;
      if (U.jafna(x.stil[p]) !== U.jafna(y.stil[p])) br.atridi.push({ teg: 'stil', eig: p, fyrir: x.stil[p] || null, eftir: y.stil[p] || null, lysing: p + ': ' + (x.stil[p] || '—') + ' → ' + (y.stil[p] || '(tekið af)') });
    });
    if (x.texti !== y.texti && x.tag !== 'svg') br.atridi.push({ teg: 'texti', fyrir: x.texti, eftir: y.texti, lysing: 'texti: „' + x.texti + '“ → „' + y.texti + '“' });
    if (x.svg !== y.svg) {
      const LIT = /#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)/g, an = (t) => String(t || '').replace(LIT, '§');
      const l0 = String(x.svg || '').match(LIT) || [], l1 = String(y.svg || '').match(LIT) || [];
      const i = l0.findIndex((c, n) => U.jafna(c) !== U.jafna(l1[n]));
      if (an(x.svg) === an(y.svg) && i >= 0) br.atridi.push({ teg: 'stil', eig: 'litur tákns', fyrir: l0[i], eftir: l1[i], lysing: 'litur tákns: ' + l0[i] + ' → ' + l1[i] });
      else if (an(x.svg) !== an(y.svg)) br.atridi.push({ teg: 'takn', lysing: 'tákninu sjálfu var breytt (innihald SVG)' });
    }
    if (x.eig !== y.eig) br.atridi.push({ teg: 'eigindi', fyrir: x.eig, eftir: y.eig, lysing: 'eigindi: „' + x.eig + '“ → „' + y.eig + '“' });
    if (br.atridi.length) ut.breytt.push(br);
  });

  Object.keys(a).forEach((k) => { if (!b[k]) ut.eytt.push({ k, src: a[k].src, heiti: heiti(k), ifaldir: A.rammar.filter((r) => r.fk === k).length }); });
  // Eytt foreldri tekur börnin með — ekki telja þau upp sér.
  const eyddir = new Set(ut.eytt.map((e) => e.k));
  ut.eytt = ut.eytt.filter((e) => !eyddir.has(a[e.k].fk));
  B.rammar.filter((r) => r.afrit).forEach((r) => { if (!(a[r.fk] && r.fk !== (a[r.k] || {}).fk && B.rammar.some((q) => q.afrit && q.k === r.fk))) ut.afrit.push({ k: r.k, src: r.src, heiti: heiti(r.k), ax: r.ax, ay: r.ay, stil: r.stil, texti: r.texti }); });
  B.ny.forEach((n) => ut.ny.push({ lysing: '<' + n.tag + '>' + (n.texti ? ' „' + n.texti.slice(0, 60) + '“' : '') + (n.born ? ' (utan um ' + n.born + ' ramma — hópur)' : ''), stil: n.stil, texti: n.texti, i: n.fk, ax: n.ax, ay: n.ay, oviss: n.oviss }));

  // Röð innan sama foreldris (hvað liggur ofan á hverju).
  const hopa = (l, kort) => { const o = {}; l.forEach((r) => { if (kort[r.k] === r) (o[r.fk] || (o[r.fk] = [])).push(r.k); }); return o; };
  const ra = hopa(A.rammar, a), rb = hopa(B.rammar, b);
  Object.keys(rb).forEach((fk) => {
    const sam = (rb[fk] || []).filter((k) => a[k] && a[k].fk === fk);
    const gamalt = (ra[fk] || []).filter((k) => sam.indexOf(k) >= 0);
    if (sam.join('|') !== gamalt.join('|')) ut.rod.push({ i: fk || '(strigi)', fyrir: gamalt, eftir: sam });
  });
  return ut;
}

// ── B: ný skyndimynd borin við grunnlínu ────────────────────────────────────────────────────────────────────────
function beraFanga(g, snap, vik) {
  const nyr = {}, heiti = heitaSmidur(g);
  U.fletja(snap.born).forEach((r) => { nyr[r.k] = r; });
  const ut = { breytt: [], horfid: [], nytt: [], fjoldi: { grunnur: (g.rammar || []).length, nu: Object.keys(nyr).length }, build: [g.build || '', snap.build || ''] };
  const gamlir = {};
  (g.rammar || []).forEach((x) => {
    gamlir[x.k] = 1;
    const y = nyr[x.k];
    if (!y) { ut.horfid.push({ k: x.k, src: x.src, heiti: heiti(x.k) }); return; }
    const atridi = [];
    const dx = y.x - x.x, dy = y.y - x.y, dw = y.w - x.w, dh = y.h - x.h;
    if (Math.abs(dx) > vik || Math.abs(dy) > vik) atridi.push('fært ' + att(Math.abs(dx) > vik ? dx : 0, Math.abs(dy) > vik ? dy : 0));
    if (Math.abs(dw) > vik || Math.abs(dh) > vik) atridi.push('stærð ' + x.w + '×' + x.h + ' → ' + y.w + '×' + y.h);
    new Set([...Object.keys(x.st || {}), ...Object.keys(y.st || {})]).forEach((p) => { if (U.jafna((x.st || {})[p]) !== U.jafna((y.st || {})[p])) atridi.push(p + ': ' + ((x.st || {})[p] || '—') + ' → ' + ((y.st || {})[p] || '—')); });
    if ((x.t || '') !== (y.t || '')) atridi.push('texti: „' + (x.t || '') + '“ → „' + (y.t || '') + '“');
    if ((x.svg || '') !== (y.svg || '')) atridi.push('tákn breytt');
    if (atridi.length) ut.breytt.push({ k: x.k, src: x.src, heiti: heiti(x.k), atridi });
  });
  Object.keys(nyr).forEach((k) => { if (!gamlir[k]) ut.nytt.push({ k, src: nyr[k].src, g: nyr[k].g, t: nyr[k].t || '' }); });
  return ut;
}

function linurHtml(ut, g) {
  const L = [], log = (x) => L.push(x);
  const n = ut.breytt.length + ut.eytt.length + ut.ny.length + ut.afrit.length + ut.rod.length;
  log('ÚTLITSVÉL — breytingar á striganum miðað við skyndimyndina „' + (g.titill || g.nafn) + '“');
  log('Skyndimynd: ' + (g.slod || '?') + ' · ' + String(g.timi || '').slice(0, 16).replace('T', ' ') + ' · þema ' + (g.thema || '—') + ' · gluggi ' + (g.gluggi ? g.gluggi.w + 'px' : '?') + ' · build ' + (g.build || '?'));
  if (!n) { log('\nEngar breytingar: striginn er eins og skyndimyndin (' + ut.fjoldi.nu + ' rammar).'); return L; }
  log('\n' + ut.breytt.length + ' breytt · ' + ut.ny.length + ' ný · ' + ut.afrit.length + ' afrituð · ' + ut.eytt.length + ' eytt · ' + ut.rod.length + ' endurraðað\n');
  let i = 0;
  ut.breytt.forEach((b) => { log(++i + '. ' + b.src + '   [' + b.heiti + ']'); b.atridi.forEach((x) => log('     ' + x.lysing)); });
  ut.eytt.forEach((e) => log(++i + '. EYTT: ' + e.src + '   [' + e.heiti + ']' + (e.ifaldir ? ' ásamt ' + e.ifaldir + ' römmum innan í' : '')));
  ut.afrit.forEach((e) => log(++i + '. AFRITAÐ: ' + e.src + '   [' + e.heiti + '] — afrit stendur á (' + e.ax + ', ' + e.ay + ')' + (e.texti ? ' með textann „' + e.texti + '“' : '')));
  ut.ny.forEach((e) => log(++i + '. NÝTT: ' + e.lysing + (e.i ? '   inni í „' + e.i + '“' : '') + (e.ax != null ? ' á (' + e.ax + ', ' + e.ay + ')' + (e.oviss ? ' (staða óviss)' : '') : '') + '\n     stíll: ' + (U.stillStrengur(e.stil) || '—')));
  ut.rod.forEach((e) => log(++i + '. RÖÐ BREYTT í „' + e.i + '“:\n     fyrir: ' + e.fyrir.join(' · ') + '\n     eftir: ' + e.eftir.join(' · ')));
  log('\nFramkvæmdu AÐEINS þessar línur í kóðanum (þema ' + (g.thema || '—') + '). Sannreyndu svo með ham B (--fanga) að annað hafi staðið kyrrt.');
  return L;
}
function prentaHtml(ut, g) { console.log(linurHtml(ut, g).join('\n')); }
function prentaFanga(ut, g, vik) {
  console.log('ÚTLITSVÉL — ný skyndimynd borin við grunnlínuna „' + (g.titill || g.nafn) + '“ (vik ' + vik + 'px) · build ' + (ut.build[0] || '?') + ' → ' + (ut.build[1] || '?'));
  if (!ut.breytt.length && !ut.horfid.length && !ut.nytt.length) { console.log('\nAllt stendur kyrrt: ' + ut.fjoldi.nu + ' rammar eins og í grunnlínunni.'); return; }
  console.log('\n' + ut.breytt.length + ' rammar breyttir · ' + ut.horfid.length + ' horfnir · ' + ut.nytt.length + ' nýir (af ' + ut.fjoldi.grunnur + ')\n');
  ut.breytt.forEach((b, i) => { console.log((i + 1) + '. ' + b.src + '   [' + b.heiti + ']'); b.atridi.forEach((x) => console.log('     ' + x)); });
  ut.horfid.forEach((e) => console.log('HORFINN: ' + e.src + '   [' + e.heiti + ']'));
  ut.nytt.forEach((e) => console.log('NÝR: ' + e.src + ' (' + e.g + ')' + (e.t ? ' „' + e.t + '“' : '')));
}

function main() {
  const arg = process.argv.slice(2), o = {};
  for (let i = 0; i < arg.length; i++) { if (arg[i] === '--json') o.json = true; else { o[arg[i].replace(/^--/, '')] = arg[i + 1]; i++; } }
  if (!o.grunnur || (!o.nu && !o.fanga)) { console.error('Notkun:\n  node tools/utlitsvel/bera-saman.cjs --grunnur X.grunnur.json --nu X.dc.html [--json]\n  node tools/utlitsvel/bera-saman.cjs --grunnur X.grunnur.json --fanga nytt-snap.json [--vik 1] [--json]'); process.exit(2); }
  const g = JSON.parse(fs.readFileSync(o.grunnur, 'utf8'));
  if (o.nu) {
    const ut = beraHtml(g, fs.readFileSync(o.nu, 'utf8'));
    if (o.json) console.log(JSON.stringify(ut, null, 1)); else prentaHtml(ut, g);
  } else {
    let snap = JSON.parse(fs.readFileSync(o.fanga, 'utf8'));
    if (snap && snap.result) snap = snap.result;
    const vik = o.vik != null ? parseFloat(o.vik) : 1;
    const ut = beraFanga(g, snap, vik);
    if (o.json) console.log(JSON.stringify(ut, null, 1)); else prentaFanga(ut, g, vik);
  }
}

if (require.main === module) main();
module.exports = { beraHtml, beraFanga, linurHtml };
