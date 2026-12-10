#!/usr/bin/env node
// Útlitsvél · smida.cjs — rammatré úr fanga.js → strigaskrá (.dc.html) + grunnlína (.grunnur.json) + forskoðun.
//
//   node tools/utlitsvel/smida.cjs --inn snap.json --nafn Rekstrarfelog-haus --titill "Rekstrarfélög · haus" --ut <mappa>/project
//                                   [--eignir eignir.json] [--forskodun forskodun.html]
//
// --eignir: { "<upprunaleg myndslóð>": "/_blob/<id>" } eftir upload_asset. Án þess prentar tólið hvaða myndir þarf að
// hlaða upp, og myndlagið fellur út úr bakgrunninum á meðan (hallar og litir standa).
//
// HVERS VEGNA SVONA (reglur Design-strigans, SKILL.md tegundarinnar):
//  · inline style er það sem eiginleikaspjald strigans breytir → hver rammi ber ALLT sitt útlit í style.
//  · url(…) má aðeins standa í <helmet><style>, aldrei í inline style, og aldrei data:-slóð → myndbakgrunnur fer í klasa.
//  · börn málaðs kassa liggja INNI í honum (position:absolute) → hnappur dreginn ber táknið og textann með sér.
//  · data-uv = lykill rammans, data-uv-src = slóð staksins í appinu. bera-saman.cjs les breytingar eftir þeim.
//
// Útkoman ber nöfn og kt kúnna: skrifaðu hana í scratchpad eða _vinnuskjol, ALDREI í repó.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const U = require('./_uv.cjs');

const GOOGLE = ['Poppins', 'Inter', 'IBM Plex Sans', 'IBM Plex Mono', 'JetBrains Mono', 'Playfair Display', 'Space Grotesk', 'Space Mono', 'Sora',
  'Saira Semi Condensed', 'Source Sans 3', 'Roboto', 'Open Sans', 'Montserrat', 'Lato', 'Nunito', 'Oswald', 'Rajdhani', 'Orbitron', 'Barlow', 'Barlow Condensed', 'DM Sans', 'Manrope'];

function smida(snap, o) {
  const eignir = o.eignir || {};
  const vantar = new Set();
  // Skilar { artboard, forskodun } — sama tré, tvær myndslóðaþýðingar (blob á striga, upprunaslóð í forskoðun).
  function gera(thyda) {
    const reglur = [];
    let nrKlasi = 0;
    const lina = [];
    function bakgrunnur(st, eig) {
      const bi = st['background-image'];
      if (!bi || !/url\(/.test(bi)) return;
      let allt = true;
      const nytt = bi.replace(/url\(\s*["']?([^"')]+)["']?\s*\)/g, (m, u) => { const t = thyda(u); if (!t) { allt = false; vantar.add(u); return 'none'; } return 'url(' + t + ')'; });
      delete st['background-image'];
      const kl = 'uvb-' + (++nrKlasi);
      // Vanti mynd: lagið verður „none" (gilt í lagalista) svo hallarnir ofan á halda sér.
      reglur.push('.' + kl + '{background-image:' + nytt + '}');
      eig.push('class="' + kl + '"');
      void allt;
    }
    function rammi(f, ox, oy, inndr) {
      const st = { position: 'absolute', left: U.px(f.x - ox), top: U.px(f.y - oy) };
      const eig = ['data-uv="' + U.escE(f.k) + '"', 'data-uv-src="' + U.escE(f.src + (f.si >= 0 ? '[' + f.si + ']' : '')) + '"'];
      const p = ' '.repeat(inndr);
      if (f.g === 'text') {
        if (f.klippt) st.width = U.px(f.w);
        Object.assign(st, f.st);
        lina.push(p + '<div ' + eig.join(' ') + ' style="' + U.escE(U.stillStrengur(st)) + '">' + U.esc(f.t || '') + '</div>');
        return;
      }
      st.width = U.px(f.w); st.height = U.px(f.h);
      if (f.g === 'icon') {
        st.overflow = 'visible';
        Object.assign(st, f.st);
        lina.push(p + String(f.svg).replace(/^<svg\b/, '<svg ' + eig.join(' ') + ' style="' + U.escE(U.stillStrengur(st)) + '"'));
        return;
      }
      if (f.g === 'img') {
        const t = f.url ? thyda(f.url) : '';
        const s2 = Object.assign({}, f.st);
        bakgrunnur(s2, eig);
        if (t) { Object.assign(st, s2); lina.push(p + '<img ' + eig.join(' ') + ' src="' + U.escE(t) + '" alt="' + U.escE(f.alt || '') + '" style="' + U.escE(U.stillStrengur(st)) + '">'); }
        else {
          if (f.url) vantar.add(f.url);
          Object.assign(st, s2, { 'box-sizing': 'border-box', 'background-color': 'rgba(120, 140, 170, 0.25)', display: 'flex', 'align-items': 'center', 'justify-content': 'center', 'font-size': '11px', color: 'rgb(90, 104, 130)', overflow: 'hidden' });
          lina.push(p + '<div ' + eig.join(' ') + ' data-picture-slot style="' + U.escE(U.stillStrengur(st)) + '">' + U.esc(f.alt || 'mynd') + '</div>');
        }
        return;
      }
      st['box-sizing'] = 'border-box';
      const s3 = Object.assign({}, f.st);
      bakgrunnur(s3, eig);
      Object.assign(st, s3);
      const born = f.born || [];
      if (!born.length) { lina.push(p + '<div ' + eig.join(' ') + ' style="' + U.escE(U.stillStrengur(st)) + '"></div>'); return; }
      lina.push(p + '<div ' + eig.join(' ') + ' style="' + U.escE(U.stillStrengur(st)) + '">');
      born.forEach((b) => rammi(b, f.x + (f.bl || 0), f.y + (f.bt || 0), inndr + 1));
      lina.push(p + '</div>');
    }
    const rotStill = { position: 'relative', width: U.px(snap.w), height: U.px(snap.h), overflow: 'hidden', 'background-color': snap.bakgrunnur || 'rgb(255, 255, 255)' };
    lina.push('<div data-uv="(strigi)" style="' + U.escE(U.stillStrengur(rotStill)) + '">');
    (snap.born || []).forEach((b) => rammi(b, 0, 0, 1));
    lina.push('</div>');
    return { markup: lina.join('\n'), reglur };
  }

  const letur = (snap.letur || []).filter((l) => GOOGLE.indexOf(l.nafn) >= 0);
  const leturSlod = letur.length
    ? 'https://fonts.googleapis.com/css2?' + letur.map((l) => 'family=' + l.nafn.replace(/ /g, '+') + ':wght@' + l.thyngdir.map(Number).filter((n) => n >= 100).sort((a, b) => a - b).join(';')).join('&') + '&display=swap'
    : '';
  const oleyst = (snap.letur || []).filter((l) => GOOGLE.indexOf(l.nafn) < 0 && !/^(system-ui|-apple-system|sans-serif|serif|monospace|Segoe UI|Arial|Helvetica)$/i.test(l.nafn)).map((l) => l.nafn);

  const a = gera((u) => eignir[u] || '');
  const W = Math.round(snap.w), H = Math.round(snap.h);
  const artboard = [
    '<!doctype html>', '<html lang="is">', '<head>', '<meta charset="utf-8">', '<title>' + U.esc(o.titill || o.nafn) + '</title>', '<script src="./support.js"></script>', '</head>', '<body>', '<x-dc>', '<helmet>',
    leturSlod ? '<link rel="stylesheet" href="' + U.escE(leturSlod) + '">' : '',
    '<style>', 'body{margin:0}', a.reglur.join('\n'), '</style>', '</helmet>',
    a.markup,
    '</x-dc>',
    '<script type="text/x-dc" data-dc-script data-props=\'{"$preview":{"width":' + W + ',"height":' + H + '}}\'>',
    'class Component extends DCLogic {', 'renderVals() {', 'return {};', '}', '}', '</script>', '</body>', '</html>', ''
  ].filter((l) => l !== '').join('\n') + '\n';

  const f = gera((u) => u);
  const forskodun = '<!doctype html><html lang="is"><head><meta charset="utf-8"><title>forskoðun</title>' + (leturSlod ? '<link rel="stylesheet" href="' + U.escE(leturSlod) + '">' : '') +
    '<style>body{margin:0;background:#777}\n' + f.reglur.join('\n') + '</style></head><body>\n' + f.markup + '\n</body></html>\n';

  const grunnur = {
    utgafa: 1, nafn: o.nafn, titill: o.titill || o.nafn, slod: snap.slod, timi: snap.timi, gluggi: snap.gluggi, thema: snap.thema, build: snap.build, raetur: snap.raetur,
    w: snap.w, h: snap.h, rammar: U.fletja(snap.born), html: artboard
  };
  // stig: sama rammatré sem hrátt markup með upprunaslóðum mynda — Útlitsvinnustofan (js/utlitsvel/vinnustofa.js) teiknar það beint.
  return { artboard, forskodun, grunnur, vantar: [...vantar], oleyst, W, H, stig: { markup: f.markup, reglur: f.reglur }, leturSlod };
}

function main() {
  const a = process.argv.slice(2), o = {};
  for (let i = 0; i < a.length; i += 2) o[a[i].replace(/^--/, '')] = a[i + 1];
  if (!o.inn || !o.nafn || !o.ut) { console.error('Notkun: node tools/utlitsvel/smida.cjs --inn snap.json --nafn Nafn --ut <mappa>/project [--titill "…"] [--eignir eignir.json] [--forskodun skra.html]'); process.exit(2); }
  if (!/^[A-Za-z0-9_][A-Za-z0-9_.-]*$/.test(o.nafn)) { console.error('Nafn má aðeins bera bókstafi (a–z), tölur, _ . - (regla strigans um skráarheiti).'); process.exit(2); }
  let snap = JSON.parse(fs.readFileSync(o.inn, 'utf8'));
  if (snap && snap.result) snap = snap.result;   // browser_evaluate vefur stundum svarið
  const eignir = o.eignir && fs.existsSync(o.eignir) ? JSON.parse(fs.readFileSync(o.eignir, 'utf8')) : {};
  const ut = smida(snap, { nafn: o.nafn, titill: o.titill, eignir });
  fs.mkdirSync(path.join(o.ut, 'uv'), { recursive: true });
  fs.writeFileSync(path.join(o.ut, o.nafn + '.dc.html'), ut.artboard);
  fs.writeFileSync(path.join(o.ut, 'uv', o.nafn + '.grunnur.json'), JSON.stringify(ut.grunnur));
  if (o.forskodun) fs.writeFileSync(o.forskodun, ut.forskodun);
  console.log('Strigi: ' + path.join(o.ut, o.nafn + '.dc.html') + '  (' + ut.W + '×' + ut.H + ', ' + ut.grunnur.rammar.length + ' rammar, ' + Math.round(ut.artboard.length / 1024) + ' kB)');
  console.log('Grunnlína: ' + path.join(o.ut, 'uv', o.nafn + '.grunnur.json'));
  console.log('canvas.json → boards: "' + o.nafn + '.dc.html": {"x":…,"y":…,"w":' + ut.W + ',"h":' + ut.H + ',"title":"' + (o.titill || o.nafn) + '"}');
  if (ut.vantar.length) { console.log('\nMYNDIR SEM ÞARF AÐ HLAÐA UPP (upload_asset) og skrá í --eignir:'); ut.vantar.forEach((u) => console.log('  ' + u)); }
  if (ut.oleyst.length) console.log('\nLetur sem er ekki á Google Fonts (fellur á varaletur á striganum): ' + ut.oleyst.join(', '));
  if ((snap.ath || []).length) { console.log('\nAthugasemdir úr fanga.js:'); snap.ath.forEach((x) => console.log('  ' + x)); }
}

if (require.main === module) main();
module.exports = { smida };
