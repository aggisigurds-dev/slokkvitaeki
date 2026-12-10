/* === ÚTLITSVÉL · kjarni.js — SMÍÐAÐ af tools/utlitsvel/pakka.cjs. EKKI breyta hér: breyttu tólunum og keyrðu pakka.cjs. ===
 * Inniheldur _uv.cjs, smida.cjs og bera-saman.cjs óbreytt, svo vafrinn og lotan reikni sama breytingalistann. */
(function () {
'use strict';
var M = {}, C = {};
function req(n) { n = String(n).replace(/^\.\//, ''); if (!M[n]) return {}; if (!C[n]) { C[n] = { exports: {} }; M[n](C[n], C[n].exports, req); } return C[n].exports; }
M['_uv.cjs'] = function (module, exports, require) {
// Útlitsvél — sameiginleg föll fyrir smida.cjs og bera-saman.cjs (docs/UTLITSVEL.md). Engir pakkar: hrein Node.
'use strict';

const r2 = (v) => Math.round(v * 100) / 100;
const px = (v) => r2(v) + 'px';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\{\{/g, '{ {');
const escE = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const afkoda = (s) => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&');

// ── Stíll ─────────────────────────────────────────────────────────────────────────────────────────────────────
// 'a: b; c: d(e;f)' → { a: 'b', c: 'd(e;f)' }. Semíkommur innan sviga og gæsalappa skipta ekki.
function lesaStil(str) {
  const ut = {};
  let dypt = 0, gl = '', bil = '';
  const baeta = (s) => { const i = s.indexOf(':'); if (i > 0) { const k = s.slice(0, i).trim().toLowerCase(), v = s.slice(i + 1).trim(); if (k && v) ut[k] = v; } };
  for (const ch of String(str || '')) {
    if (gl) { if (ch === gl) gl = ''; bil += ch; continue; }
    if (ch === '"' || ch === "'") { gl = ch; bil += ch; continue; }
    if (ch === '(') dypt++;
    if (ch === ')') dypt = Math.max(0, dypt - 1);
    if (ch === ';' && !dypt) { baeta(bil); bil = ''; continue; }
    bil += ch;
  }
  baeta(bil);
  return ut;
}
const stillStrengur = (o) => Object.keys(o).map((k) => k + ': ' + o[k]).join('; ');

const NAFN = { white: [255, 255, 255, 1], black: [0, 0, 0, 1], transparent: [0, 0, 0, 0] };
function litur(s) {
  s = String(s).trim().toLowerCase();
  if (NAFN[s]) return NAFN[s];
  let m = s.match(/^#([0-9a-f]{3,8})$/);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = h.split('').map((c) => c + c).join('');
    if (h.length !== 6 && h.length !== 8) return null;
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), h.length === 8 ? r2(parseInt(h.slice(6, 8), 16) / 255) : 1];
  }
  m = s.match(/^rgba?\(([^)]*)\)$/);
  if (m) {
    const p = m[1].split(/[\s,/]+/).filter(Boolean);
    if (p.length < 3) return null;
    const tala = (x, hamark) => (/%$/.test(x) ? (parseFloat(x) / 100) * hamark : parseFloat(x));
    return [Math.round(tala(p[0], 255)), Math.round(tala(p[1], 255)), Math.round(tala(p[2], 255)), p[3] == null ? 1 : Math.round(tala(p[3], 1) * 1000) / 1000];
  }
  return null;
}
// Jafnar rithátt svo '#FFF', 'rgb(255, 255, 255)' og 'white' teljist sama gildið, og '12.00px' = '12px'.
function jafna(v) {
  let s = String(v == null ? '' : v).trim().toLowerCase().replace(/\s+/g, ' ').replace(/["']/g, '');
  s = s.replace(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/g, (m) => { const c = litur(m); return c ? 'rgba(' + c.join(',') + ')' : m; });
  s = s.replace(/(^|[\s,(])(white|black|transparent)(?=$|[\s,)])/g, (m, a, n) => a + 'rgba(' + NAFN[n].join(',') + ')');
  s = s.replace(/(^|[\s,(/])(-?\d*\.?\d+)(px|em|rem|%|deg|ms|s)?(?=$|[\s,)/])/g, (m, a, n, u) => { const x = r2(parseFloat(n)); return a + (x === 0 && u === 'px' ? '0' : String(x) + (u || '')); });
  return s.replace(/\s*,\s*/g, ',').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')');
}
const pxTala = (v) => { const m = String(v == null ? '' : v).trim().match(/^(-?\d*\.?\d+)(px)?$/); return m ? parseFloat(m[1]) : null; };

// ── HTML ──────────────────────────────────────────────────────────────────────────────────────────────────────
const TOM = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
function lesaEigindi(a) {
  const ut = {};
  const re = /([^\s=/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
  let m;
  while ((m = re.exec(a))) ut[m[1].toLowerCase()] = afkoda(m[2] != null ? m[2] : m[3] != null ? m[3] : m[4] != null ? m[4] : '');
  return ut;
}
// Umburðarlyndur lesari: skilar tré { tag, attrs, born, texti (beinn texti), foreldri, inn/lok (staða innihalds í frumtexta) }.
function lesaHtml(html) {
  const rot = { tag: '#rot', attrs: {}, born: [], texti: '', foreldri: null };
  const lagt = html.toLowerCase();
  let nu = rot, m;
  const re = /<!--[\s\S]*?-->|<!doctype[^>]*>|<\/([A-Za-z][\w:-]*)\s*>|<([A-Za-z][\w:-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>|([^<]+)|</gi;
  while ((m = re.exec(html))) {
    if (m[1]) {
      const t = m[1].toLowerCase();
      let p = nu;
      while (p && p.tag !== t) p = p.foreldri;
      if (p) { p.lok = m.index; nu = p.foreldri || rot; }
    } else if (m[2]) {
      const tag = m[2].toLowerCase();
      let a = m[3] || '';
      const sjalf = /\/\s*$/.test(a);
      if (sjalf) a = a.replace(/\/\s*$/, '');
      const hn = { tag, attrs: lesaEigindi(a), born: [], texti: '', foreldri: nu, inn: re.lastIndex, lok: re.lastIndex };
      nu.born.push(hn);
      if (tag === 'script' || tag === 'style') {
        const i = lagt.indexOf('</' + tag, re.lastIndex);
        hn.lok = i < 0 ? html.length : i;
        re.lastIndex = i < 0 ? html.length : html.indexOf('>', i) + 1;
        continue;
      }
      if (!sjalf && !TOM.has(tag)) nu = hn;
    } else if (m[4]) nu.texti += afkoda(m[4]);
  }
  return rot;
}
const allurTexti = (hn) => hn.texti + hn.born.map(allurTexti).join('');
const hreinsaTexta = (s) => String(s).split('\n').map((l) => l.replace(/[ \t\r]+/g, ' ').trim()).join('\n').replace(/^\n+|\n+$/g, '');

// SVG í föstu formi: ritill strigans endurskrifar <path/> sem <path></path> og má raða eigindum að vild —
// það er ekki breyting á tákninu (mælt á fyrstu raunbreytingu Agnars 10.12.2026: fimm tákn sögð „breytt" að ósekju).
function fastSvg(innra) {
  const ut = (hn) => hn.born.map((b) => '<' + b.tag + Object.keys(b.attrs).sort().map((a) => ' ' + a + '="' + String(b.attrs[a]).replace(/\s+/g, ' ').trim() + '"').join('') + '>' + ut(b) + '</' + b.tag + '>').join('') + hn.texti.replace(/\s+/g, ' ').trim();
  return ut(lesaHtml(innra));
}

// Les ramma úr strigaskrá (.dc.html): hvert stak með data-uv, plús stök sem hafa bæst við án þess.
// Staða (ax, ay) er lögð saman niður tréð úr left/top (og translate) — `oviss` ef einhver hlekkur er ekki í px.
// Stíll ramma = klasareglur úr <helmet><style> (myndbakgrunnur býr þar) með inline-stílnum ofan á: ritillinn færir
// klasagildið stundum inn í inline style þegar hann snertir stak, og það má ekki teljast breyting.
function rammarUrHtml(html) {
  const tre = lesaHtml(html);
  const rammar = [], ny = [];
  const sed = {};
  const reglur = {};
  (function finnaStil(hn) {
    if (hn.tag === 'style') html.slice(hn.inn, hn.lok).replace(/\.([A-Za-z_][\w-]*)\s*\{([^}]*)\}/g, (m, k, b) => { reglur[k] = Object.assign(reglur[k] || {}, lesaStil(b)); return m; });
    hn.born.forEach(finnaStil);
  })(tre);
  const stillStaks = (hn) => Object.assign({}, ...String(hn.attrs.class || '').split(/\s+/).filter(Boolean).map((k) => reglur[k] || {}), lesaStil(hn.attrs.style));
  function ganga(hn, fk, ax, ay, oviss, iSvg, nyrForeldri) {
    if (hn.tag === 'helmet' || hn.tag === 'script' || hn.tag === 'style' || hn.tag === 'head') return;
    const k = hn.attrs['data-uv'];
    let minnFk = fk, mittAx = ax, mittAy = ay, minOviss = oviss, erNytt = nyrForeldri;
    const stak = hn.tag !== '#rot' && hn.tag !== 'html' && hn.tag !== 'body' && hn.tag !== 'x-dc';
    if (stak && !iSvg) {
      const st = stillStaks(hn);
      const l = pxTala(st.left), t = pxTala(st.top);
      let tx = 0, ty = 0;
      const tr = (st.transform || '').match(/translate(?:3d)?\(\s*(-?[\d.]+)px(?:\s*,\s*(-?[\d.]+)px)?/);
      if (tr) { tx = parseFloat(tr[1]) || 0; ty = parseFloat(tr[2]) || 0; }
      const rotin = k === '(strigi)';
      if (!rotin) {
        if (l == null || t == null || !/absolute|fixed/.test(st.position || '')) minOviss = true;
        mittAx = ax + (l || 0) + tx; mittAy = ay + (t || 0) + ty;
      }
      if (k != null) {
        const afrit = !!sed[k];
        sed[k] = 1;
        const r = { k, src: hn.attrs['data-uv-src'] || '', tag: hn.tag, stil: st, fk, ax: r2(mittAx), ay: r2(mittAy), oviss: !!minOviss, afrit, rod: rammar.length,
          texti: hn.tag === 'svg' ? '' : (hn.born.some((b) => b.attrs && b.attrs['data-uv'] != null) ? hreinsaTexta(hn.texti) : hreinsaTexta(allurTexti(hn))),
          eig: Object.keys(hn.attrs).filter((a) => a !== 'style' && a !== 'data-uv' && a !== 'data-uv-src').sort().map((a) => a + '=' + hn.attrs[a]).join(' ') };
        if (hn.tag === 'svg') r.svg = fastSvg(html.slice(hn.inn, hn.lok));
        rammar.push(r);
        minnFk = k; erNytt = false;
      } else if (!nyrForeldri) {
        ny.push({ tag: hn.tag, stil: st, fk, ax: r2(mittAx), ay: r2(mittAy), oviss: !!minOviss, texti: hreinsaTexta(allurTexti(hn)).slice(0, 200), born: hn.born.filter((b) => b.attrs && b.attrs['data-uv'] != null).length, eig: Object.keys(hn.attrs).filter((a) => a !== 'style').map((a) => a + '=' + hn.attrs[a]).join(' ') });
        erNytt = true;
      }
    }
    const svg = iSvg || hn.tag === 'svg';
    hn.born.forEach((b) => ganga(b, minnFk, mittAx, mittAy, minOviss, svg, erNytt && !k ? erNytt : false));
  }
  ganga(tre, '', 0, 0, false, false, false);
  return { rammar, ny };
}

// Flatur listi úr rammatré fanga.js, með algildri stöðu.
function fletja(born, ut, fk) {
  ut = ut || [];
  (born || []).forEach((f) => {
    const r = { k: f.k, g: f.g, src: f.src + (f.si >= 0 ? '[' + f.si + ']' : ''), tag: f.tag, x: f.x, y: f.y, w: f.w, h: f.h, st: f.st || {}, fk: fk || '' };
    if (f.t != null) r.t = f.t;
    if (f.aetl) r.aetl = 1;
    if (f.svg) r.svg = f.svg;
    ut.push(r);
    fletja(f.born, ut, f.k);
  });
  return ut;
}

module.exports = { r2, px, esc, escE, afkoda, lesaStil, stillStrengur, litur, jafna, pxTala, lesaHtml, rammarUrHtml, fletja, hreinsaTexta };

};
M['smida.cjs'] = function (module, exports, require) {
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

};
M['bera-saman.cjs'] = function (module, exports, require) {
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

};
var U = req('_uv.cjs'), S = req('smida.cjs'), B = req('bera-saman.cjs');
window.UVKjarni = { U: U, smida: S.smida, beraHtml: B.beraHtml, beraFanga: B.beraFanga, linurHtml: B.linurHtml };
})();
