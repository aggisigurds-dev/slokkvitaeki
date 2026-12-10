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
